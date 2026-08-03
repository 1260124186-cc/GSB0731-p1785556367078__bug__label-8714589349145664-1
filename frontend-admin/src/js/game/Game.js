/**
 * Game 游戏主控制器
 * 管理游戏的核心逻辑和状态
 *
 * 关键设计：
 * - _sessionId（输入会话纪元）：每次 start/gameOver/backToHome 递增，
 *   游戏循环和异步回调通过校验 sessionId 防止旧会话污染新状态。
 * - resize 按新旧缩放比重标定存量平台位置/宽度、玩家坐标、相机，
 *   保证窗口变化后所有游戏对象同步缩放，不会出现旧尺寸残留。
 */

import { GameConfig, adjustConfig, getScale } from '../config.js';
import { Platform, createNextPlatform } from './Platform.js';
import { Player, PlayerState } from './Player.js';
import { checkPlayerFallen, calculateCameraX } from './Physics.js';
import { $id, addClass, removeClass, setText } from '../utils/dom.js';
import { debounce } from '../utils/helpers.js';
import toast from '../ui/Toast.js';
import { score } from '../ui/Score.js';

export const GameState = {
    IDLE: 'idle',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameover'
};

export class Game {
    constructor(canvasId) {
        this.canvas = $id(canvasId);
        this.ctx = this.canvas.getContext('2d');

        this.state = GameState.IDLE;

        this.player = null;
        this.platforms = [];
        this.currentPlatformIndex = 0;

        this.cameraX = 0;
        this.targetCameraX = 0;

        this.groundY = 0;

        this.lastTime = 0;
        this.animationId = null;

        this.startOverlay = $id('startOverlay');
        this.gameOverOverlay = $id('gameOverOverlay');
        this.powerBarContainer = $id('powerBarContainer');
        this.powerBarFill = $id('powerBarFill');
        this.gameStatusBadge = $id('gameStatus');

        this.isPointerDown = false;
        this._activePointerSession = -1;
        this.debugEnabled = this._detectDebug();
        this.debugEl = null;

        this._sessionId = 0;
        this._lastScale = 1;
        this._bound = {};
        this._pauseOverlay = null;

        this._init();
    }

    _detectDebug() {
        try {
            if (GameConfig.debug) return true;
            const params = new URLSearchParams(window.location.search);
            return params.has('debug') || params.get('debug') === '1';
        } catch (e) {
            return false;
        }
    }

    _init() {
        this._resizeCanvas();
        this._bindInputEvents();
        this._createPauseOverlay();
        this._updateStatusBadge('等待开始');
        this._drawBackground();

        if (this.debugEnabled) {
            this._createDebugOverlay();
        }
    }

    _createPauseOverlay() {
        this._pauseOverlay = document.createElement('div');
        this._pauseOverlay.className = 'game-overlay game-overlay--hidden';
        this._pauseOverlay.innerHTML =
            '<div class="overlay-content">' +
            '<h1 class="game-title">已暂停</h1>' +
            '<p class="game-subtitle">按 ESC 或点击继续</p>' +
            '<button class="el-button el-button--primary el-button--large" id="resumeBtn">' +
            '<span>继续游戏</span></button>' +
            '</div>';
        this.canvas.parentElement.appendChild(this._pauseOverlay);

        const resumeBtn = this._pauseOverlay.querySelector('#resumeBtn');
        if (resumeBtn) {
            resumeBtn.addEventListener('click', () => this.resume());
        }
    }

    _createDebugOverlay() {
        this.debugEl = document.createElement('div');
        this.debugEl.style.cssText = [
            'position:absolute', 'top:8px', 'left:8px', 'z-index:20',
            'padding:6px 10px', 'font:12px/1.5 monospace',
            'background:rgba(0,0,0,0.65)', 'color:#67c23a',
            'border-radius:6px', 'pointer-events:none', 'white-space:pre'
        ].join(';');
        this.canvas.parentElement.appendChild(this.debugEl);
    }

    _resizeCanvas() {
        const wrapper = this.canvas.parentElement;
        const rect = wrapper.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;

        this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.scale(dpr, dpr);

        this.width = rect.width;
        this.height = rect.height;

        const oldScale = this._lastScale;
        const oldGroundY = this.groundY;
        adjustConfig(this.width, this.height);
        const newScale = getScale();
        this._lastScale = newScale;

        this.groundY = this.height * GameConfig.game.groundY;

        const scaleRatio = oldScale > 0 ? newScale / oldScale : 1;
        const hasGameObjects = this.platforms.length > 0;

        if (hasGameObjects) {
            for (const p of this.platforms) {
                if (scaleRatio !== 1) {
                    p.x *= scaleRatio;
                    p.width *= scaleRatio;
                }
                p.y = this.groundY;
            }

            if (this.player) {
                const pl = this.player;

                if (scaleRatio !== 1) {
                    pl._x *= scaleRatio;
                    pl.prevX *= scaleRatio;

                    const onPlatform = pl.state === PlayerState.IDLE
                        || pl.state === PlayerState.LANDED
                        || pl.state === PlayerState.DEAD;

                    if (onPlatform) {
                        const curPlat = this.platforms[this.currentPlatformIndex];
                        if (curPlat) {
                            pl._y = curPlat.top;
                            pl.prevBottom = curPlat.top;
                        }
                    } else {
                        const heightAbove = oldGroundY - pl._y;
                        const newHeightAbove = heightAbove * scaleRatio;
                        pl._y = this.groundY - newHeightAbove;

                        const prevHeightAbove = oldGroundY - pl.prevBottom;
                        const newPrevHeightAbove = prevHeightAbove * scaleRatio;
                        pl.prevBottom = this.groundY - newPrevHeightAbove;

                        pl.velocityX *= scaleRatio;
                        pl.velocityY *= scaleRatio;
                    }
                }

                pl.refreshSize();
            }

            if (scaleRatio !== 1) {
                this.cameraX *= scaleRatio;
                this.targetCameraX *= scaleRatio;
            }
        }

        this.platforms.forEach(p => p.refreshSize());

        if (this.state !== GameState.IDLE) {
            this._draw();
        } else {
            this._drawBackground();
        }
    }

    _bindInputEvents() {
        this._bound.onMouseDown = (e) => this._onPointerDown(e);
        this._bound.onMouseUp = (e) => this._onPointerUp(e);
        this._bound.onTouchStart = (e) => { e.preventDefault(); this._onPointerDown(e); };
        this._bound.onTouchEnd = (e) => { e.preventDefault(); this._onPointerUp(e); };
        this._bound.onTouchCancel = (e) => { e.preventDefault(); this._onPointerCancel(e); };
        this._bound.onWindowMouseUp = (e) => this._onPointerUp(e);
        this._bound.onVisibilityChange = () => this._onVisibilityChange();
        this._bound.onContextMenu = (e) => { e.preventDefault(); };
        this._bound.onResize = debounce(() => this._resizeCanvas(), 150);

        this.canvas.addEventListener('mousedown', this._bound.onMouseDown);
        this.canvas.addEventListener('mouseup', this._bound.onMouseUp);
        this.canvas.addEventListener('touchstart', this._bound.onTouchStart, { passive: false });
        this.canvas.addEventListener('touchend', this._bound.onTouchEnd, { passive: false });
        this.canvas.addEventListener('touchcancel', this._bound.onTouchCancel, { passive: false });
        this.canvas.addEventListener('contextmenu', this._bound.onContextMenu);

        window.addEventListener('mouseup', this._bound.onWindowMouseUp);
        window.addEventListener('blur', this._bound.onVisibilityChange);
        document.addEventListener('visibilitychange', this._bound.onVisibilityChange);
        window.addEventListener('resize', this._bound.onResize);
    }

    _onPointerDown(e) {
        if (this.state !== GameState.PLAYING) return;
        if (!this.player) return;
        if (this.player.state !== PlayerState.IDLE && this.player.state !== PlayerState.LANDED) return;

        this.isPointerDown = true;
        this._activePointerSession = this._sessionId;
        this.player.startCharging();
        addClass(this.powerBarContainer, 'power-bar-container--visible');
    }

    _onPointerUp(e) {
        if (!this.isPointerDown) return;
        if (this._activePointerSession !== this._sessionId) {
            this.isPointerDown = false;
            this._activePointerSession = -1;
            return;
        }
        this.isPointerDown = false;
        this._activePointerSession = -1;

        if (this.state !== GameState.PLAYING) {
            this._cancelChargingUI();
            return;
        }

        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.jump();
        }

        this._hidePowerBar();
    }

    _onPointerCancel(e) {
        if (!this.isPointerDown) return;
        if (this._activePointerSession !== this._sessionId) {
            this.isPointerDown = false;
            this._activePointerSession = -1;
            return;
        }
        this.isPointerDown = false;
        this._activePointerSession = -1;

        if (this.state === GameState.PLAYING && this.player &&
            this.player.state === PlayerState.CHARGING) {
            const minP = GameConfig.power.minPower;
            if (this.player.power >= minP * 0.5) {
                this.player.jump();
            } else {
                this.player.cancelCharging();
            }
        } else {
            if (this.player) this.player.cancelCharging();
        }
        this._hidePowerBar();
    }

    _onVisibilityChange() {
        if (document.hidden || !document.hasFocus()) {
            if (this.state === GameState.PLAYING) {
                if (this.isPointerDown) {
                    this.isPointerDown = false;
                    if (this.player && this.player.state === PlayerState.CHARGING) {
                        this.player.cancelCharging();
                    }
                    this._hidePowerBar();
                }
                this.pause();
            }
        }
    }

    _cancelChargingUI() {
        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
        }
        this._hidePowerBar();
    }

    _hidePowerBar() {
        removeClass(this.powerBarContainer, 'power-bar-container--visible');
        if (this.powerBarFill) {
            this.powerBarFill.style.width = '0%';
        }
    }

    /**
     * 开始游戏 / 重新开始
     * 递增 sessionId 使所有旧循环/回调失效。
     */
    start() {
        this._sessionId++;
        const mySession = this._sessionId;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        this._resetGame();

        addClass(this.startOverlay, 'game-overlay--hidden');
        addClass(this.gameOverOverlay, 'game-overlay--hidden');
        if (this._pauseOverlay) addClass(this._pauseOverlay, 'game-overlay--hidden');

        this.state = GameState.PLAYING;
        this.isPointerDown = false;
        this._updateStatusBadge('游戏中', 'playing');

        this.lastTime = performance.now();
        this._gameLoop(mySession);
    }

    _resetGame() {
        this.isPointerDown = false;
        this._activePointerSession = -1;
        this._hidePowerBar();

        score.reset();

        this.cameraX = 0;
        this.targetCameraX = 0;

        this.platforms = [];
        this.currentPlatformIndex = 0;

        const firstWidth = GameConfig.platform.maxWidth;
        const firstPlatform = new Platform(100, this.groundY, firstWidth);
        this.platforms.push(firstPlatform);

        const secondPlatform = createNextPlatform(firstPlatform, this.groundY);
        secondPlatform.setHighlighted(true);
        this.platforms.push(secondPlatform);

        this.player = new Player(firstPlatform.centerX, firstPlatform.top);
    }

    _gameLoop(sessionId) {
        if (this.state !== GameState.PLAYING) return;
        if (sessionId !== this._sessionId) return;

        const currentTime = performance.now();
        const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.05);
        this.lastTime = currentTime;

        this._update(deltaTime);
        this._draw();

        this.animationId = requestAnimationFrame(() => this._gameLoop(sessionId));
    }

    _update(deltaTime) {
        this._updatePlayer(deltaTime);
        this._updateCamera(deltaTime);
        this._updatePowerBar();
        this._checkGameOver();
        if (this.debugEnabled) this._updateDebug();
    }

    _updatePlayer(deltaTime) {
        if (!this.player) return;

        this.player.update(deltaTime);

        if (this.player.state === PlayerState.CHARGING) {
            this.player.updateCharging(deltaTime);
        }

        if (this.player.state === PlayerState.JUMPING || this.player.state === PlayerState.FALLING) {
            this.player.updatePhysics(deltaTime, this.groundY);
            this._checkLanding();
        }
    }

    _checkLanding() {
        if (!this.player || this.player.state !== PlayerState.FALLING) return;

        const targetPlatform = this.platforms[this.currentPlatformIndex + 1];
        if (!targetPlatform) return;

        if (this.player.canLandOnPlatform(targetPlatform)) {
            this.player.land(targetPlatform.top);
            this._onSuccessfulLanding(targetPlatform);
        }
    }

    _onSuccessfulLanding(platform) {
        score.add(GameConfig.game.scorePerJump);
        this.currentPlatformIndex++;
        platform.setHighlighted(false);

        const newPlatform = createNextPlatform(platform, this.groundY);
        newPlatform.setHighlighted(true);
        this.platforms.push(newPlatform);

        const padding = GameConfig.game.cleanupPadding;
        while (this.platforms.length > 2 &&
               this.platforms[0].right < this.cameraX - padding) {
            this.platforms.shift();
            this.currentPlatformIndex--;
        }
    }

    _checkGameOver() {
        if (!this.player) return;
        if (this.player.state === PlayerState.FALLING &&
            checkPlayerFallen(this.player, this.groundY, this.height)) {
            this._gameOver();
        }
    }

    _gameOver() {
        this._sessionId++;
        this.state = GameState.GAME_OVER;
        this.isPointerDown = false;
        this._activePointerSession = -1;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this._hidePowerBar();

        if (this.player) {
            this.player.die();
        }

        const isNewRecord = score.updateFinalScore();

        removeClass(this.gameOverOverlay, 'game-overlay--hidden');
        this._updateStatusBadge('游戏结束', 'gameover');

        if (isNewRecord) {
            toast.success('新纪录！太棒了！', 3000);
        } else {
            toast.error('游戏结束', 2000);
        }

        if (this.debugEnabled) this._updateDebug();
    }

    _updateCamera(deltaTime) {
        if (!this.player) return;
        this.targetCameraX = calculateCameraX(
            this.cameraX,
            this.player.x,
            this.width,
            GameConfig.game.cameraSpeed,
            GameConfig.game.cameraLookRatio
        );
        const followFactor = 1 - Math.pow(1 - GameConfig.game.cameraSpeed, deltaTime * 60);
        this.cameraX += (this.targetCameraX - this.cameraX) * followFactor;
    }

    _updatePowerBar() {
        if (!this.player) return;
        if (this.player.state === PlayerState.CHARGING) {
            const percent = this.player.getPowerPercent();
            if (this.powerBarFill) {
                this.powerBarFill.style.width = percent + '%';
            }
        }
    }

    _draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);
        this._drawBackground();

        this.platforms.forEach(platform => {
            platform.draw(this.ctx, this.cameraX);
        });

        if (this.player) {
            this.player.draw(this.ctx, this.cameraX);
        }
    }

    _drawBackground() {
        const gradient = this.ctx.createLinearGradient(0, 0, this.width, this.height);
        gradient.addColorStop(0, GameConfig.canvas.backgroundGradient.start);
        gradient.addColorStop(1, GameConfig.canvas.backgroundGradient.end);
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.width, this.height);
        this._drawClouds();
    }

    _drawClouds() {
        const stars = [
            { x: 50, y: 40, r: 2, alpha: 0.8 }, { x: 120, y: 80, r: 1.5, alpha: 0.6 },
            { x: 200, y: 30, r: 2.5, alpha: 0.9 }, { x: 280, y: 100, r: 1, alpha: 0.5 },
            { x: 350, y: 50, r: 2, alpha: 0.7 }, { x: 420, y: 120, r: 1.5, alpha: 0.6 },
            { x: 500, y: 35, r: 2, alpha: 0.8 }, { x: 580, y: 90, r: 1, alpha: 0.5 },
            { x: 650, y: 60, r: 2.5, alpha: 0.9 }, { x: 720, y: 110, r: 1.5, alpha: 0.6 },
            { x: 800, y: 45, r: 2, alpha: 0.7 }, { x: 880, y: 85, r: 1, alpha: 0.5 }
        ];
        stars.forEach(star => {
            const span = this.width + 200;
            const offsetX = ((star.x - this.cameraX * 0.05) % span + span) % span - 100;
            this.ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
            this.ctx.beginPath();
            this.ctx.arc(offsetX, star.y, star.r, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    _updateDebug() {
        if (!this.debugEl || !this.player) return;
        const dbg = this.player.getDebugInfo();
        const target = this.platforms[this.currentPlatformIndex + 1];
        const targetInfo = target
            ? `idx=${this.currentPlatformIndex + 1} range=[${target.left.toFixed(0)},${target.right.toFixed(0)}]`
            : 'none';
        const lr = this.player.landingResult;
        const lrStr = lr ? ` overlap=${lr.overlap}` : '';
        this.debugEl.textContent =
            `state=${this.state} sess=${this._sessionId}\n` +
            `player=${dbg.state} pos=(${dbg.x},${dbg.y}) v=(${dbg.vx},${dbg.vy})\n` +
            `power=${dbg.power}(${dbg.powerPct}) charge=${dbg.chargeDur}\n` +
            `lastJump vx=${dbg.lastJumpVx} vy=${dbg.lastJumpVy}\n` +
            `cameraX=${this.cameraX.toFixed(1)} target=${targetInfo}${lrStr}\n` +
            `platforms=${this.platforms.length} score=${score.score} best=${score.bestScore}`;
    }

    _updateStatusBadge(text, type = '') {
        if (!this.gameStatusBadge) return;
        setText(this.gameStatusBadge, text);
        removeClass(this.gameStatusBadge, 'status-badge--playing', 'status-badge--gameover');
        if (type) {
            addClass(this.gameStatusBadge, `status-badge--${type}`);
        }
    }

    backToHome() {
        this._sessionId++;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.isPointerDown = false;
        this._activePointerSession = -1;
        this._hidePowerBar();
        if (this.player) this.player.cancelCharging();

        this.state = GameState.IDLE;
        this._updateStatusBadge('等待开始');
        removeClass(this.startOverlay, 'game-overlay--hidden');
        addClass(this.gameOverOverlay, 'game-overlay--hidden');
        if (this._pauseOverlay) addClass(this._pauseOverlay, 'game-overlay--hidden');
        score.reset();
        this._drawBackground();
    }

    pause() {
        if (this.state !== GameState.PLAYING) return;

        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
            this.isPointerDown = false;
            this._activePointerSession = -1;
        }
        this._hidePowerBar();

        this.state = GameState.PAUSED;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this._updateStatusBadge('已暂停');
        if (this._pauseOverlay) removeClass(this._pauseOverlay, 'game-overlay--hidden');
        if (this.debugEnabled) this._updateDebug();
    }

    resume() {
        if (this.state !== GameState.PAUSED) return;

        if (this._pauseOverlay) addClass(this._pauseOverlay, 'game-overlay--hidden');

        this.state = GameState.PLAYING;
        this._updateStatusBadge('游戏中', 'playing');
        this.lastTime = performance.now();

        const mySession = this._sessionId;
        this._gameLoop(mySession);
    }

    destroy() {
        this._sessionId++;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        this.canvas.removeEventListener('mousedown', this._bound.onMouseDown);
        this.canvas.removeEventListener('mouseup', this._bound.onMouseUp);
        this.canvas.removeEventListener('touchstart', this._bound.onTouchStart);
        this.canvas.removeEventListener('touchend', this._bound.onTouchEnd);
        this.canvas.removeEventListener('touchcancel', this._bound.onTouchCancel);
        this.canvas.removeEventListener('contextmenu', this._bound.onContextMenu);
        window.removeEventListener('mouseup', this._bound.onWindowMouseUp);
        window.removeEventListener('blur', this._bound.onVisibilityChange);
        document.removeEventListener('visibilitychange', this._bound.onVisibilityChange);
        window.removeEventListener('resize', this._bound.onResize);

        if (this.debugEl && this.debugEl.parentNode) {
            this.debugEl.parentNode.removeChild(this.debugEl);
        }
        if (this._pauseOverlay && this._pauseOverlay.parentNode) {
            this._pauseOverlay.parentNode.removeChild(this._pauseOverlay);
        }
    }
}

export default Game;

/**
 * Game 游戏主控制器
 * 管理游戏的核心逻辑和状态
 */

import { GameConfig, adjustConfig } from '../config.js';
import { Platform, createNextPlatform } from './Platform.js';
import { Player, PlayerState } from './Player.js';
import { checkLandingOnPlatform, checkPlayerFallen, calculateCameraX } from './Physics.js';
import { $id, addClass, removeClass, setText } from '../utils/dom.js';
import { debounce } from '../utils/helpers.js';
import toast from '../ui/Toast.js';
import { score } from '../ui/Score.js';

// 游戏状态枚举
export const GameState = {
    IDLE: 'idle',         // 等待开始
    PLAYING: 'playing',   // 游戏中
    PAUSED: 'paused',     // 暂停
    GAME_OVER: 'gameover' // 游戏结束
};

export class Game {
    constructor(canvasId) {
        // 获取 Canvas
        this.canvas = $id(canvasId);
        this.ctx = this.canvas.getContext('2d');

        // 游戏状态
        this.state = GameState.IDLE;

        // 游戏对象
        this.player = null;
        this.platforms = [];
        this.currentPlatformIndex = 0;

        // 相机
        this.cameraX = 0;
        this.targetCameraX = 0;

        // 地面位置
        this.groundY = 0;

        // 时间
        this.lastTime = 0;
        this.animationId = null;

        // UI 元素
        this.startOverlay = $id('startOverlay');
        this.gameOverOverlay = $id('gameOverOverlay');
        this.powerBarContainer = $id('powerBarContainer');
        this.powerBarFill = $id('powerBarFill');
        this.gameStatusBadge = $id('gameStatus');

        // 输入状态
        this.isPointerDown = false;

        // 初始化
        this._init();
    }

    /**
     * 初始化游戏
     * @private
     */
    _init() {
        // 设置 Canvas 尺寸
        this._resizeCanvas();

        // 监听窗口大小变化
        window.addEventListener('resize', debounce(() => this._resizeCanvas(), 200));

        // 绑定输入事件
        this._bindInputEvents();

        // 初始化UI状态
        this._updateStatusBadge('等待开始');

        // 绘制初始背景
        this._drawBackground();
    }

    /**
     * 调整 Canvas 尺寸
     * @private
     */
    _resizeCanvas() {
        const wrapper = this.canvas.parentElement;
        const rect = wrapper.getBoundingClientRect();

        // 设置 Canvas 实际尺寸
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;

        // 设置 CSS 尺寸
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        // 缩放上下文以匹配设备像素比
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

        // 保存实际绘制尺寸
        this.width = rect.width;
        this.height = rect.height;

        // 计算地面位置
        this.groundY = this.height * GameConfig.game.groundY;

        // 调整游戏配置
        adjustConfig(this.width, this.height);

        // 如果游戏已开始，重新绘制
        if (this.state !== GameState.IDLE) {
            this._draw();
        } else {
            this._drawBackground();
        }
    }

    /**
     * 绑定输入事件
     * @private
     */
    _bindInputEvents() {
        // 鼠标事件
        this.canvas.addEventListener('mousedown', (e) => this._onPointerDown(e));
        this.canvas.addEventListener('mouseup', (e) => this._onPointerUp(e));
        this.canvas.addEventListener('mouseleave', (e) => this._onPointerUp(e));

        // 触摸事件
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this._onPointerDown(e);
        }, { passive: false });

        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this._onPointerUp(e);
        }, { passive: false });

        this.canvas.addEventListener('touchcancel', (e) => this._onPointerUp(e));
    }

    /**
     * 指针按下
     * @private
     */
    _onPointerDown(e) {
        if (this.state !== GameState.PLAYING) return;
        if (this.player.state !== PlayerState.IDLE && this.player.state !== PlayerState.LANDED) return;

        this.isPointerDown = true;
        this.player.startCharging();

        // 显示蓄力条
        addClass(this.powerBarContainer, 'power-bar-container--visible');
    }

    /**
     * 指针抬起
     * @private
     */
    _onPointerUp(e) {
        if (!this.isPointerDown) return;
        if (this.state !== GameState.PLAYING) return;

        this.isPointerDown = false;

        if (this.player.state === PlayerState.CHARGING) {
            this.player.jump();
            toast.info('起跳!', 1000);
        }

        // 隐藏蓄力条
        removeClass(this.powerBarContainer, 'power-bar-container--visible');
        if (this.powerBarFill) {
            this.powerBarFill.style.width = '0%';
        }
    }

    /**
     * 开始游戏
     */
    start() {
        // 重置游戏状态
        this._resetGame();

        // 隐藏覆盖层
        addClass(this.startOverlay, 'game-overlay--hidden');
        addClass(this.gameOverOverlay, 'game-overlay--hidden');

        // 设置游戏状态
        this.state = GameState.PLAYING;
        this._updateStatusBadge('游戏中', 'playing');

        // 开始游戏循环
        this.lastTime = performance.now();
        this._gameLoop();

        toast.success('游戏开始！按住蓄力，松开跳跃', 2000);
    }

    /**
     * 重置游戏
     * @private
     */
    _resetGame() {
        // 重置分数
        score.reset();

        // 重置相机
        this.cameraX = 0;
        this.targetCameraX = 0;

        // 创建平台
        this.platforms = [];
        this.currentPlatformIndex = 0;

        // 第一个平台（初始平台）
        const firstPlatform = new Platform(
            100,
            this.groundY,
            GameConfig.platform.maxWidth
        );
        this.platforms.push(firstPlatform);

        // 第二个平台
        const secondPlatform = createNextPlatform(firstPlatform, this.groundY);
        secondPlatform.setHighlighted(true);
        this.platforms.push(secondPlatform);

        // 创建玩家
        this.player = new Player(
            firstPlatform.centerX,
            firstPlatform.top
        );
    }

    /**
     * 游戏主循环
     * @private
     */
    _gameLoop() {
        if (this.state !== GameState.PLAYING) return;

        const currentTime = performance.now();
        const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.05); // 限制最大deltaTime
        this.lastTime = currentTime;

        // 更新
        this._update(deltaTime);

        // 绘制
        this._draw();

        // 继续循环
        this.animationId = requestAnimationFrame(() => this._gameLoop());
    }

    /**
     * 更新游戏状态
     * @private
     */
    _update(deltaTime) {
        // 更新玩家
        this._updatePlayer(deltaTime);

        // 更新相机
        this._updateCamera(deltaTime);

        // 更新蓄力条
        this._updatePowerBar();

        // 检测游戏结束
        this._checkGameOver();
    }

    /**
     * 更新玩家
     * @private
     */
    _updatePlayer(deltaTime) {
        // 更新蓄力
        if (this.player.state === PlayerState.CHARGING) {
            this.player.updateCharging(deltaTime);
        }

        // 更新物理
        if (this.player.state === PlayerState.JUMPING || this.player.state === PlayerState.FALLING) {
            this.player.updatePhysics(deltaTime, this.groundY);

            // 检测落地
            this._checkLanding();
        }
    }

    /**
     * 检测落地
     * @private
     */
    _checkLanding() {
        if (this.player.state !== PlayerState.FALLING) return;

        // 获取目标平台（下一个平台）
        const targetPlatform = this.platforms[this.currentPlatformIndex + 1];

        if (!targetPlatform) return;

        // 使用玩家自身的落地检测方法（包含状态机逻辑）
        if (this.player.canLandOnPlatform(targetPlatform)) {
            // 成功落地
            this.player.land(targetPlatform.top);
            this._onSuccessfulLanding(targetPlatform);
        }
    }

    /**
     * 成功落地处理
     * @private
     */
    _onSuccessfulLanding(platform) {
        // 增加分数
        score.add(GameConfig.game.scorePerJump);

        // 更新当前平台索引
        this.currentPlatformIndex++;

        // 取消当前平台高亮
        platform.setHighlighted(false);

        // 生成新平台
        const newPlatform = createNextPlatform(platform, this.groundY);
        newPlatform.setHighlighted(true);
        this.platforms.push(newPlatform);

        // 移除过远的旧平台
        while (this.platforms.length > 0 &&
               this.platforms[0].right < this.cameraX - 100) {
            this.platforms.shift();
            this.currentPlatformIndex--;
        }

        // 显示得分提示
        toast.success(`+${GameConfig.game.scorePerJump} 分！`, 1000);
    }

    /**
     * 检测游戏结束
     * @private
     */
    _checkGameOver() {
        // 检测是否掉落
        if (this.player.state === PlayerState.FALLING &&
            checkPlayerFallen(this.player, this.groundY, this.height)) {
            this._gameOver();
        }
    }

    /**
     * 游戏结束
     * @private
     */
    _gameOver() {
        // 停止游戏循环
        this.state = GameState.GAME_OVER;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        // 更新最终得分
        const isNewRecord = score.updateFinalScore();

        // 显示游戏结束界面
        removeClass(this.gameOverOverlay, 'game-overlay--hidden');

        // 更新状态徽章
        this._updateStatusBadge('游戏结束', 'gameover');

        // 提示
        if (isNewRecord) {
            toast.success('新纪录！太棒了！', 3000);
        } else {
            toast.error('游戏结束', 2000);
        }
    }

    /**
     * 更新相机位置
     * @private
     */
    _updateCamera(deltaTime) {
        // 相机跟随玩家
        this.targetCameraX = calculateCameraX(
            this.cameraX,
            this.player.x,
            this.width,
            GameConfig.game.cameraSpeed
        );

        // 平滑移动相机
        this.cameraX += (this.targetCameraX - this.cameraX) * 0.1;
    }

    /**
     * 更新蓄力条
     * @private
     */
    _updatePowerBar() {
        if (this.player.state === PlayerState.CHARGING) {
            const percent = this.player.getPowerPercent();
            if (this.powerBarFill) {
                this.powerBarFill.style.width = percent + '%';
            }
        }
    }

    /**
     * 绘制游戏画面
     * @private
     */
    _draw() {
        // 清空画布
        this.ctx.clearRect(0, 0, this.width, this.height);

        // 绘制背景
        this._drawBackground();

        // 绘制平台
        this.platforms.forEach(platform => {
            platform.draw(this.ctx, this.cameraX);
        });

        // 绘制玩家
        if (this.player) {
            this.player.draw(this.ctx, this.cameraX);
        }
    }

    /**
     * 绘制背景
     * @private
     */
    _drawBackground() {
        // 创建渐变
        const gradient = this.ctx.createLinearGradient(0, 0, this.width, this.height);
        gradient.addColorStop(0, GameConfig.canvas.backgroundGradient.start);
        gradient.addColorStop(1, GameConfig.canvas.backgroundGradient.end);

        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.width, this.height);

        // 绘制装饰性云朵
        this._drawClouds();
    }

    /**
     * 绘制星星装饰
     * @private
     */
    _drawClouds() {
        // 绘制星星
        const stars = [
            { x: 50, y: 40, r: 2, alpha: 0.8 },
            { x: 120, y: 80, r: 1.5, alpha: 0.6 },
            { x: 200, y: 30, r: 2.5, alpha: 0.9 },
            { x: 280, y: 100, r: 1, alpha: 0.5 },
            { x: 350, y: 50, r: 2, alpha: 0.7 },
            { x: 420, y: 120, r: 1.5, alpha: 0.6 },
            { x: 500, y: 35, r: 2, alpha: 0.8 },
            { x: 580, y: 90, r: 1, alpha: 0.5 },
            { x: 650, y: 60, r: 2.5, alpha: 0.9 },
            { x: 720, y: 110, r: 1.5, alpha: 0.6 },
            { x: 800, y: 45, r: 2, alpha: 0.7 },
            { x: 880, y: 85, r: 1, alpha: 0.5 },
        ];

        stars.forEach(star => {
            const offsetX = ((star.x - this.cameraX * 0.05) % (this.width + 200) + this.width + 200) % (this.width + 200) - 100;
            this.ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
            this.ctx.beginPath();
            this.ctx.arc(offsetX, star.y, star.r, 0, Math.PI * 2);
            this.ctx.fill();
        });
    }

    /**
     * 更新状态徽章
     * @private
     */
    _updateStatusBadge(text, type = '') {
        if (!this.gameStatusBadge) return;

        setText(this.gameStatusBadge, text);

        // 移除所有状态类
        removeClass(this.gameStatusBadge, 'status-badge--playing', 'status-badge--gameover');

        // 添加对应状态类
        if (type) {
            addClass(this.gameStatusBadge, `status-badge--${type}`);
        }
    }

    /**
     * 返回首页
     */
    backToHome() {
        // 停止游戏
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        // 重置状态
        this.state = GameState.IDLE;
        this._updateStatusBadge('等待开始');

        // 显示开始界面
        removeClass(this.startOverlay, 'game-overlay--hidden');
        addClass(this.gameOverOverlay, 'game-overlay--hidden');

        // 重置分数显示
        score.reset();

        // 清空画布
        this._drawBackground();
    }

    /**
     * 暂停游戏
     */
    pause() {
        if (this.state !== GameState.PLAYING) return;

        this.state = GameState.PAUSED;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        this._updateStatusBadge('已暂停');
        toast.info('游戏已暂停', 1500);
    }

    /**
     * 继续游戏
     */
    resume() {
        if (this.state !== GameState.PAUSED) return;

        this.state = GameState.PLAYING;
        this._updateStatusBadge('游戏中', 'playing');
        this.lastTime = performance.now();
        this._gameLoop();

        toast.info('游戏继续', 1000);
    }

    /**
     * 销毁游戏实例
     */
    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }

        // 移除事件监听器
        window.removeEventListener('resize', this._resizeCanvas);
    }
}

export default Game;

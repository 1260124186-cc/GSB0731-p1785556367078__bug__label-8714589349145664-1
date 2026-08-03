/**
 * Game 游戏主控制器
 * 管理游戏的核心逻辑和状态
 */

import { GameConfig } from '../config.js';
import { Platform, createNextPlatform } from './Platform.js';
import { Player, PlayerState } from './Player.js';
import { checkPlayerFallen } from './Physics.js';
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
        // 当前发起蓄力的指针标识（'mouse' 或 'touch:{identifier}'），
        // 只有同一指针的抬起/取消才会结束蓄力，避免多指/混按互相干扰
        this._activePointer = null;

        // 窗口尺寸变化监听（保存引用以便销毁时正确解绑）
        this._onResize = debounce(() => this._resizeCanvas(), 200);
        // 窗口失焦时取消蓄力，避免松开事件丢失后输入卡死
        this._onBlur = () => this._cancelCharging();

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
        window.addEventListener('resize', this._onResize);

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
        const dpr = window.devicePixelRatio || 1;

        // 设置 Canvas 实际尺寸
        this.canvas.width = Math.round(rect.width * dpr);
        this.canvas.height = Math.round(rect.height * dpr);

        // 设置 CSS 尺寸
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        // 重置并设置变换矩阵（不能用 scale 累乘，否则每次 resize 坐标系都会叠加错乱）
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 保存实际绘制尺寸
        this.width = rect.width;
        this.height = rect.height;

        // 计算地面位置（世界几何固定不随画布缩放，画布只影响视口与纵向布局）
        this.groundY = this.height * GameConfig.game.groundY;

        // 尺寸变化后，把已有的平台和角色重新锚定到新的地面线，保持画面与物理一致
        this.platforms.forEach(platform => {
            platform.y = this.groundY;
            platform.height = GameConfig.platform.height;
        });

        if (this.player) {
            this.player.width = GameConfig.player.width;
            this.player.height = GameConfig.player.height;
            // 站在平台上的状态直接贴回地面；空中状态保持当前高度由物理继续
            if (this.player.state !== PlayerState.JUMPING && this.player.state !== PlayerState.FALLING) {
                this.player.y = this.groundY;
            }
            // 视口宽度变化后重新计算相机目标，避免角色偏离屏左 1/3 位置
            this.targetCameraX = Math.max(0, this.player.x - this.width / 3);
        }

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
        // 鼠标事件（移出画布视为取消蓄力，而不是松开起跳）
        this.canvas.addEventListener('mousedown', (e) => this._onPointerDown(e));
        this.canvas.addEventListener('mouseup', (e) => this._onPointerUp(e));
        this.canvas.addEventListener('mouseleave', (e) => this._onPointerCancel(e));

        // 触摸事件
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this._onPointerDown(e);
        }, { passive: false });

        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this._onPointerUp(e);
        }, { passive: false });

        this.canvas.addEventListener('touchcancel', (e) => this._onPointerCancel(e));

        // 窗口失焦（切后台/切标签页）取消蓄力
        window.addEventListener('blur', this._onBlur);
    }

    /**
     * 获取事件对应的指针标识
     * @private
     */
    _getPointerId(e) {
        if (e.type.indexOf('touch') === 0 && e.changedTouches && e.changedTouches.length > 0) {
            return 'touch:' + e.changedTouches[0].identifier;
        }
        return 'mouse';
    }

    /**
     * 指针按下
     * @private
     */
    _onPointerDown(e) {
        if (this.state !== GameState.PLAYING) return;
        if (this.isPointerDown) return; // 忽略重复按下（多点触控/重复触发）
        if (this.player.state !== PlayerState.IDLE && this.player.state !== PlayerState.LANDED) return;

        this.isPointerDown = true;
        this._activePointer = this._getPointerId(e);
        this.player.startCharging();

        // 显示蓄力条
        addClass(this.powerBarContainer, 'power-bar-container--visible');

        if (GameConfig.debug) {
            console.log('[Game] Charge start');
        }
    }

    /**
     * 指针抬起
     * @private
     */
    _onPointerUp(e) {
        if (!this.isPointerDown) return;
        if (this._getPointerId(e) !== this._activePointer) return; // 只响应发起蓄力的指针

        if (this.state !== GameState.PLAYING) {
            // 状态已切换（暂停/结束），按取消处理，避免响应旧输入
            this._cancelCharging();
            return;
        }

        this.isPointerDown = false;
        this._activePointer = null;

        if (this.player.state === PlayerState.CHARGING) {
            if (GameConfig.debug) {
                console.log(`[Game] Charge released: power=${this.player.power.toFixed(2)}`);
            }
            this.player.jump();
            toast.info('起跳!', 1000);
        }

        // 隐藏蓄力条
        this._hidePowerBar();
    }

    /**
     * 指针取消（鼠标移出画布、触摸被取消）：取消蓄力，不起跳
     * @private
     */
    _onPointerCancel(e) {
        if (!this.isPointerDown) return;
        if (this._getPointerId(e) !== this._activePointer) return; // 只响应发起蓄力的指针

        if (GameConfig.debug) {
            console.log('[Game] Charge cancelled by pointer cancel/leave');
        }
        this._cancelCharging();
    }

    /**
     * 取消当前蓄力并复位相关 UI/输入状态
     * @private
     */
    _cancelCharging() {
        this.isPointerDown = false;
        this._activePointer = null;

        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
        }

        this._hidePowerBar();
    }

    /**
     * 隐藏蓄力条并清零
     * @private
     */
    _hidePowerBar() {
        removeClass(this.powerBarContainer, 'power-bar-container--visible');
        if (this.powerBarFill) {
            this.powerBarFill.style.width = '0%';
        }
    }

    /**
     * 开始游戏
     */
    start() {
        // 防止重复调用导致多个游戏循环并行（物理加速）
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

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

        // 复位输入与蓄力 UI
        this.isPointerDown = false;
        this._hidePowerBar();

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

        // 落地后才移动相机目标：玩家保持在屏幕左侧 1/3（与 Cocos 版一致）
        this.targetCameraX = Math.max(0, this.player.x - this.width / 3);

        // 移除过远的旧平台
        while (this.platforms.length > 0 &&
               this.platforms[0].right < this.cameraX - 100) {
            this.platforms.shift();
            this.currentPlatformIndex--;
        }

        if (GameConfig.debug) {
            console.log(`[Game] Landed: score=${score.score}, platformIndex=${this.currentPlatformIndex}, targetCameraX=${this.targetCameraX.toFixed(0)}`);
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

        // 复位输入与蓄力 UI，避免蓄力条残留
        this._cancelCharging();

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
        // 目标位置在落地时更新（见 _onSuccessfulLanding），这里只做按帧率无关的平滑跟随
        const t = Math.min(1, deltaTime * GameConfig.game.cameraSpeed);
        this.cameraX += (this.targetCameraX - this.cameraX) * t;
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

        // 复位输入与蓄力 UI
        this._cancelCharging();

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

        // 暂停时取消未完成的蓄力，避免继续后响应旧输入或蓄力条残留
        this._cancelCharging();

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
            this.animationId = null;
        }

        // 移除事件监听器（与 _init 中绑定的是同一引用）
        window.removeEventListener('resize', this._onResize);
        window.removeEventListener('blur', this._onBlur);
    }
}

export default Game;

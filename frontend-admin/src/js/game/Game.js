/**
 * Game 游戏主控制器
 * 管理游戏的核心逻辑和状态
 */

import { GameConfig, adjustConfig } from '../config.js';
import { Platform, createNextPlatform } from './Platform.js';
import { Player, PlayerState, LandingCheckState } from './Player.js';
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

        // 空中期间累积的地面高度变化，落地后一次性补偿，避免空中平移平台/角色
        this._pendingGroundShift = 0;

        // 轻量诊断：?debug=1 或按 D 键开启，叠加显示关键运行数据
        this.debug = /[?&]debug=1\b/.test(window.location.search);
        this.diag = {
            chargeStartTime: 0,   // 本次蓄力开始时间戳
            lastChargeMs: 0,      // 上次蓄力时长（ms）
            lastJumpVx: 0,        // 上次起跳水平速度
            lastJumpVy: 0,        // 上次起跳垂直速度
            lastResult: '-',      // 上次落地判定结果
            lastLandDx: 0         // 上次落点相对目标平台中心的偏移
        };

        // 初始化
        this._init();
    }

    /**
     * 切换诊断浮层显示
     */
    toggleDebug() {
        this.debug = !this.debug;
        // 非运行态时手动重绘一次，让浮层即时显示/消失
        if (this.state === GameState.IDLE) {
            this._drawBackground();
        } else if (this.state !== GameState.PLAYING) {
            this._draw();
        }
    }

    /**
     * 初始化游戏
     * @private
     */
    _init() {
        // 保存 resize 处理器引用，便于销毁时移除（debounce 包装必须持有同一引用）
        this._resizeHandler = debounce(() => this._resizeCanvas(), 200);

        // 设置 Canvas 尺寸
        this._resizeCanvas();

        // 监听窗口大小变化
        window.addEventListener('resize', this._resizeHandler);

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

        // 宽高为 0 时（如容器隐藏）跳过，避免除零与错误缩放
        if (rect.width === 0 || rect.height === 0) return;

        const dpr = window.devicePixelRatio || 1;

        // 设置 Canvas 实际像素尺寸
        this.canvas.width = Math.round(rect.width * dpr);
        this.canvas.height = Math.round(rect.height * dpr);

        // 设置 CSS 尺寸
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        // 用 setTransform 而非 scale，避免多次 resize 时缩放矩阵累积叠加
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 保存实际绘制尺寸（CSS 像素）
        const prevGroundY = this.groundY;
        this.width = rect.width;
        this.height = rect.height;

        // 计算地面位置
        this.groundY = this.height * GameConfig.game.groundY;

        // 调整游戏配置（仅影响后续新生成的平台/玩家尺寸，不改动已存在对象）
        adjustConfig(this.width, this.height);

        // 若游戏进行中地面高度发生变化，同步已存在的平台与玩家 y，保持物理与画面一致
        if (this.state !== GameState.IDLE && prevGroundY && this.groundY !== prevGroundY) {
            this._applyGroundYShift(this.groundY - prevGroundY);
        }

        // 如果游戏已开始，重新绘制
        if (this.state !== GameState.IDLE) {
            this._draw();
        } else {
            this._drawBackground();
        }
    }

    /**
     * 地面高度变化时同步场景 y 坐标，避免尺寸变化后物理与画面脱节。
     * 关键：玩家处于空中（跳跃/下落）时，平台与玩家都不平移，
     * 而是把地面变化量累积到 _pendingGroundShift，待落地后由 _flushPendingGroundShift 一次性补偿。
     * 这样空中期间平台和角色的相对关系完全不变，跳跃轨迹与落点判定不被 resize 打断。
     * @private
     */
    _applyGroundYShift(deltaY) {
        const airborne = this.player &&
            (this.player.state === PlayerState.JUMPING || this.player.state === PlayerState.FALLING);

        if (airborne) {
            // 空中：延迟到落地再统一对齐地面，期间不动平台/角色
            this._pendingGroundShift += deltaY;
            return;
        }

        // 站立态：平台与玩家一起跟随地面
        this.platforms.forEach(p => { p.y += deltaY; });
        if (this.player) {
            this.player.y += deltaY;
        }
    }

    /**
     * 落地后补偿空中期间累积的地面高度变化：一次性把平台与玩家对齐到新地面。
     * @private
     */
    _flushPendingGroundShift() {
        if (!this._pendingGroundShift) return;

        const deltaY = this._pendingGroundShift;
        this._pendingGroundShift = 0;

        this.platforms.forEach(p => { p.y += deltaY; });
        if (this.player) {
            this.player.y += deltaY;
        }
    }

    /**
     * 绑定输入事件
     * @private
     */
    _bindInputEvents() {
        // 使用绑定引用，便于 destroy 时移除，避免监听泄漏
        this._handlers = {
            mousedown: (e) => this._onPointerDown(e),
            mouseup: (e) => this._onPointerUp(e),
            // 鼠标移出画布视为“取消蓄力”，而非松开起跳
            mouseleave: (e) => this._onPointerCancel(e),
            touchstart: (e) => { e.preventDefault(); this._onPointerDown(e); },
            touchend: (e) => { e.preventDefault(); this._onPointerUp(e); },
            // 触摸取消（来电、系统手势等）视为取消蓄力
            touchcancel: (e) => this._onPointerCancel(e),
            // 窗口失焦（切标签、alt-tab）取消蓄力，避免回到画面时蓄力条残留
            blur: () => this._onPointerCancel(),
            visibilitychange: () => { if (document.hidden) this._onPointerCancel(); }
        };

        this.canvas.addEventListener('mousedown', this._handlers.mousedown);
        this.canvas.addEventListener('mouseup', this._handlers.mouseup);
        this.canvas.addEventListener('mouseleave', this._handlers.mouseleave);
        this.canvas.addEventListener('touchstart', this._handlers.touchstart, { passive: false });
        this.canvas.addEventListener('touchend', this._handlers.touchend, { passive: false });
        this.canvas.addEventListener('touchcancel', this._handlers.touchcancel);
        window.addEventListener('blur', this._handlers.blur);
        document.addEventListener('visibilitychange', this._handlers.visibilitychange);
    }

    /**
     * 移除输入事件监听
     * @private
     */
    _unbindInputEvents() {
        if (!this._handlers) return;
        this.canvas.removeEventListener('mousedown', this._handlers.mousedown);
        this.canvas.removeEventListener('mouseup', this._handlers.mouseup);
        this.canvas.removeEventListener('mouseleave', this._handlers.mouseleave);
        this.canvas.removeEventListener('touchstart', this._handlers.touchstart);
        this.canvas.removeEventListener('touchend', this._handlers.touchend);
        this.canvas.removeEventListener('touchcancel', this._handlers.touchcancel);
        window.removeEventListener('blur', this._handlers.blur);
        document.removeEventListener('visibilitychange', this._handlers.visibilitychange);
        this._handlers = null;
    }

    /**
     * 显示/隐藏蓄力条（集中管理，避免残留）
     * @private
     */
    _setPowerBarVisible(visible) {
        if (visible) {
            addClass(this.powerBarContainer, 'power-bar-container--visible');
        } else {
            removeClass(this.powerBarContainer, 'power-bar-container--visible');
            if (this.powerBarFill) {
                this.powerBarFill.style.width = '0%';
            }
        }
    }

    /**
     * 指针按下
     * @private
     */
    _onPointerDown(e) {
        if (this.state !== GameState.PLAYING) return;
        if (!this.player) return;
        // 仅在可蓄力的静止状态响应，空中/落地恢复中忽略旧输入
        if (this.player.state !== PlayerState.IDLE && this.player.state !== PlayerState.LANDED) return;

        this.isPointerDown = true;
        this.player.startCharging();
        this.diag.chargeStartTime = performance.now();

        // 显示蓄力条
        this._setPowerBarVisible(true);
    }

    /**
     * 指针抬起（松开 = 起跳）
     * @private
     */
    _onPointerUp(e) {
        if (!this.isPointerDown) return;
        this.isPointerDown = false;

        // 隐藏蓄力条（无论如何都要清理，避免残留）
        this._setPowerBarVisible(false);

        if (this.state !== GameState.PLAYING || !this.player) return;

        if (this.player.state === PlayerState.CHARGING) {
            this.player.jump();
            // 记录诊断数据：蓄力时长与起跳速度
            this.diag.lastChargeMs = performance.now() - this.diag.chargeStartTime;
            this.diag.lastJumpVx = this.player.velocityX;
            this.diag.lastJumpVy = this.player.velocityY;
            toast.info('起跳!', 1000);
        }
    }

    /**
     * 指针取消（移出画布 / 触摸取消 / 失焦）= 中止蓄力，不起跳
     * @private
     */
    _onPointerCancel(e) {
        if (!this.isPointerDown) return;
        this.isPointerDown = false;

        // 隐藏蓄力条
        this._setPowerBarVisible(false);

        // 中止蓄力，回到可再次蓄力的静止状态
        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
        }
    }

    /**
     * 开始游戏
     */
    start() {
        // 停止可能残留的上一轮循环（连开多局/游戏结束立即重开时避免双循环）
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        // 清理输入残留
        this.isPointerDown = false;
        this._setPowerBarVisible(false);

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

        // 清空空中地面补偿累积，避免上一局残留影响新局
        this._pendingGroundShift = 0;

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
        if (!this.player) return;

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

        // 落地压缩恢复（由循环时间驱动，替代 setTimeout）
        this.player.updateLandRecover(deltaTime);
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
            this.diag.lastResult = '成功';
            this.diag.lastLandDx = this.player.x - targetPlatform.centerX;
            this.player.land(targetPlatform.top);
            this._onSuccessfulLanding(targetPlatform);
        } else if (this.player.landingCheckState === LandingCheckState.MISSED) {
            // 已判定错过（诊断用）
            this.diag.lastResult = '错过';
            this.diag.lastLandDx = this.player.x - targetPlatform.centerX;
        }
    }

    /**
     * 成功落地处理
     * @private
     */
    _onSuccessfulLanding(platform) {
        // 先补偿空中期间累积的地面高度变化，让已落地的平台与玩家对齐到新地面，
        // 再基于当前 groundY 生成新平台，保证整场景 y 一致。
        this._flushPendingGroundShift();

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

        // 移除过远的旧平台。
        // 仅回收当前所站平台之前（index < currentPlatformIndex）的平台，
        // 绝不回收当前平台与目标平台，避免目标高亮/落地判定错位。
        while (this.platforms.length > 0 &&
               this.currentPlatformIndex > 0 &&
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
        if (this.player &&
            this.player.state === PlayerState.FALLING &&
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

        // 清理输入残留，避免结束后仍响应旧输入或蓄力条残留
        this.isPointerDown = false;
        this._setPowerBarVisible(false);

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
        if (!this.player) return;

        // 相机跟随玩家（calculateCameraX 内部已做一次 lerp，此处不再二次阻尼，避免跟随迟滞）
        this.cameraX = calculateCameraX(
            this.cameraX,
            this.player.x,
            this.width,
            GameConfig.game.cameraSpeed
        );
        this.targetCameraX = this.cameraX;
    }

    /**
     * 更新蓄力条
     * @private
     */
    _updatePowerBar() {
        if (this.player && this.player.state === PlayerState.CHARGING) {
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

        // 诊断浮层
        if (this.debug) {
            this._drawDebugOverlay();
        }
    }

    /**
     * 绘制轻量诊断浮层
     * @private
     */
    _drawDebugOverlay() {
        const p = this.player;
        const lines = [
            `状态: ${this.state}${p ? ' / ' + p.state : ''}`,
            `平台索引: ${this.currentPlatformIndex}  平台数: ${this.platforms.length}`,
            `蓄力时长: ${this.diag.lastChargeMs.toFixed(0)} ms`,
            `起跳速度: vx=${this.diag.lastJumpVx.toFixed(0)} vy=${this.diag.lastJumpVy.toFixed(0)}`,
            `上次落地: ${this.diag.lastResult}  落点偏移: ${this.diag.lastLandDx.toFixed(0)} px`,
            `相机X: ${this.cameraX.toFixed(0)}  DPR: ${(window.devicePixelRatio || 1).toFixed(2)}`,
            p ? `角色: x=${p.x.toFixed(0)} y=${p.y.toFixed(0)}` : '角色: -'
        ];

        this.ctx.save();
        this.ctx.font = '12px Menlo, Consolas, monospace';
        this.ctx.textBaseline = 'top';

        const pad = 8;
        const lineH = 16;
        let maxW = 0;
        lines.forEach(t => { maxW = Math.max(maxW, this.ctx.measureText(t).width); });

        // 半透明背景板
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        this.ctx.fillRect(8, 8, maxW + pad * 2, lines.length * lineH + pad * 2);

        // 文本
        this.ctx.fillStyle = '#67c23a';
        lines.forEach((t, i) => {
            this.ctx.fillText(t, 8 + pad, 8 + pad + i * lineH);
        });

        this.ctx.restore();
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

        // 清理输入残留
        this.isPointerDown = false;
        this._setPowerBarVisible(false);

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

        // 暂停时中止蓄力并清理输入，避免继续后蓄力条残留或误起跳
        this.isPointerDown = false;
        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
        }
        this._setPowerBarVisible(false);

        this._updateStatusBadge('已暂停');
        toast.info('游戏已暂停', 1500);
    }

    /**
     * 继续游戏
     */
    resume() {
        if (this.state !== GameState.PAUSED) return;

        // 防御：避免残留循环导致继续后双循环
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        this.state = GameState.PLAYING;
        this._updateStatusBadge('游戏中', 'playing');
        // 重置计时基准，避免暂停期间累积的大 deltaTime 造成跳变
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

        // 移除窗口 resize 监听（使用保存的同一引用才能成功移除）
        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }

        // 移除输入监听
        this._unbindInputEvents();
    }
}

export default Game;

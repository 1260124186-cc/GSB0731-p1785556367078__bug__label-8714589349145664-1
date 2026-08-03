/**
 * Game 游戏主控制器
 * 管理游戏的核心逻辑和状态
 */

import { GameConfig, adjustConfig } from '../config.js';
import { Platform, createNextPlatform } from './Platform.js';
import { Player, PlayerState } from './Player.js';
import { checkPlayerFallen } from './Physics.js';
import { $id, addClass, removeClass, setText } from '../utils/dom.js';
import { debounce, clamp } from '../utils/helpers.js';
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

        // 监听窗口大小变化（缓存引用，便于 destroy 时解绑）
        this._resizeHandler = debounce(() => this._resizeCanvas(), 200);
        window.addEventListener('resize', this._resizeHandler);

        // 绑定输入事件
        this._bindInputEvents();

        // 初始化调试开关（支持 URL ?debug=1）
        this._initDebug();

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

        // 记录旧的地面位置，用于按比例重定位已有对象
        const oldGroundY = this.groundY;

        const dpr = window.devicePixelRatio || 1;

        // 设置 Canvas 实际尺寸
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;

        // 设置 CSS 尺寸
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        // 使用 setTransform 直接设置缩放，避免多次 resize 时 scale 累积叠加
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // 保存实际绘制尺寸
        this.width = rect.width;
        this.height = rect.height;

        // 计算地面位置
        this.groundY = this.height * GameConfig.game.groundY;

        // 调整游戏配置（会更新 GameConfig._scale）
        const oldScale = GameConfig._scale || 1;
        adjustConfig(this.width, this.height);
        const newScale = GameConfig._scale || 1;

        // 若游戏进行中，按新尺寸整体同步玩家/平台/相机/目标提示，
        // 保证画面、物理与判定一起更新，而不是只挪动地面
        if (this.state !== GameState.IDLE) {
            this._resyncAfterResize(oldGroundY, this.groundY, oldScale, newScale);
        }

        // 如果游戏已开始，重新绘制
        if (this.state !== GameState.IDLE) {
            this._draw();
        } else {
            this._drawBackground();
        }
    }

    /**
     * 尺寸变化后，按新缩放整体同步已有对象（玩家、平台、相机、目标提示、判定口径）
     * 做法：以水平比例 ratio 缩放所有 X 坐标与平台宽度（围绕世界原点），
     * 再把所有平台贴到新地面、玩家贴到当前平台顶部或按比例平移，
     * 让距离/间距/尺寸比例在新尺寸下保持一致。
     * @param {number} oldGroundY 旧地面Y
     * @param {number} newGroundY 新地面Y
     * @param {number} oldScale 旧缩放
     * @param {number} newScale 新缩放
     * @private
     */
    _resyncAfterResize(oldGroundY, newGroundY, oldScale, newScale) {
        const ratio = (oldScale && oldScale > 0) ? (newScale / oldScale) : 1;

        // 平台：X 与宽度按比例缩放，Y 贴合新地面
        this.platforms.forEach(platform => {
            platform.x *= ratio;
            platform.width *= ratio;
            platform.height = GameConfig.platform.height;
            platform.y = newGroundY;
        });

        // 相机按比例缩放，保持与平台的相对关系
        this.cameraX *= ratio;
        this.targetCameraX *= ratio;

        // 玩家：先刷新缓存尺寸/速度（按比例），再放到正确高度
        if (this.player) {
            // X 按比例缩放：由于平台 x/width 同比缩放，角色相对落点会自然保留
            this.player.x *= ratio;
            this.player.refreshConfig(ratio);

            if (this.player.state === PlayerState.IDLE ||
                this.player.state === PlayerState.LANDED ||
                this.player.state === PlayerState.CHARGING) {
                // 站立态：保留角色在当前平台上的相对落点，只贴合平台顶部高度，
                // 不再吸回平台中心。必要时把落点夹在平台判定范围内，避免越界。
                const current = this.platforms[this.currentPlatformIndex];
                if (current) {
                    const halfW = this.player.width / 2;
                    const minX = current.left + halfW;
                    const maxX = current.right - halfW;
                    if (minX <= maxX) {
                        this.player.x = clamp(this.player.x, minX, maxX);
                    }
                    this.player.y = current.top;
                }
            } else {
                // 空中态：Y 也按比例缩放到新坐标系，保持相对弧线
                this.player.y = newGroundY - (oldGroundY - this.player.y) * ratio;
            }
        }
    }

    /**
     * 绑定输入事件
     * @private
     */
    _bindInputEvents() {
        // 缓存绑定后的处理函数引用，便于 destroy 时解绑
        this._onPointerDownHandler = (e) => this._onPointerDown(e);
        this._onPointerUpHandler = (e) => this._onPointerUp(e);
        this._onPointerCancelHandler = (e) => this._onPointerCancel(e);

        // 鼠标事件
        this.canvas.addEventListener('mousedown', this._onPointerDownHandler);
        this.canvas.addEventListener('mouseup', this._onPointerUpHandler);
        // 鼠标移出画布视为「取消蓄力」，而不是起跳
        this.canvas.addEventListener('mouseleave', this._onPointerCancelHandler);

        // 触摸事件
        this._onTouchStartHandler = (e) => {
            e.preventDefault();
            this._onPointerDown(e);
        };
        this._onTouchEndHandler = (e) => {
            e.preventDefault();
            this._onPointerUp(e);
        };
        this._onTouchCancelHandler = (e) => this._onPointerCancel(e);

        this.canvas.addEventListener('touchstart', this._onTouchStartHandler, { passive: false });
        this.canvas.addEventListener('touchend', this._onTouchEndHandler, { passive: false });
        // 触摸取消（系统打断）视为「取消蓄力」，而不是起跳
        this.canvas.addEventListener('touchcancel', this._onTouchCancelHandler);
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
     * 指针抬起（正常松手 → 起跳）
     * @private
     */
    _onPointerUp(e) {
        if (!this.isPointerDown) return;
        if (this.state !== GameState.PLAYING) {
            // 状态已切换（暂停/结束等），仅归位输入标志
            this.isPointerDown = false;
            this._hidePowerBar();
            return;
        }

        this.isPointerDown = false;

        if (this.player.state === PlayerState.CHARGING) {
            this.player.jump();
            if (GameConfig.debug.enabled) {
                this._logDebug('jump');
            }
            toast.info('起跳!', 1000);
        }

        // 隐藏蓄力条
        this._hidePowerBar();
    }

    /**
     * 指针取消（鼠标移出画布 / 触摸取消）→ 取消蓄力，不起跳
     * @private
     */
    _onPointerCancel(e) {
        if (!this.isPointerDown) return;

        this.isPointerDown = false;

        // 仅在蓄力中时取消，不触发起跳
        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
        }

        this._hidePowerBar();
    }

    /**
     * 隐藏并重置蓄力条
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
        // 取消可能残留的游戏循环，避免快速重开时出现两个循环并行
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        // 归位输入与蓄力条，清除上一局的残留
        this.isPointerDown = false;
        this._hidePowerBar();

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

        // 归位输入与蓄力条，避免游戏结束后仍响应旧输入 / 蓄力条残留
        this.isPointerDown = false;
        this._hidePowerBar();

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
        // 目标相机位置：让玩家保持在屏幕左侧 1/3 处（不做二次插值）
        const targetCameraX = Math.max(0, this.player.x - this.width / 3);

        // 单次平滑跟随，避免双重 lerp 造成的迟滞
        this.cameraX += (targetCameraX - this.cameraX) * GameConfig.game.cameraSpeed;
        this.targetCameraX = targetCameraX;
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

        // 绘制调试信息（轻量诊断叠层）
        if (GameConfig.debug.enabled) {
            this._drawDebugOverlay();
        }
    }

    /**
     * 初始化调试开关
     * 支持 URL ?debug=1 开启，或运行时调用 window.__toggleDebug()
     * @private
     */
    _initDebug() {
        try {
            const params = new URLSearchParams(window.location.search);
            if (params.get('debug') === '1') {
                GameConfig.debug.enabled = true;
            }
        } catch (e) {
            // 忽略非浏览器环境的解析错误
        }

        // 暴露一个全局开关，便于现场复现问题时开启诊断
        window.__toggleDebug = () => {
            GameConfig.debug.enabled = !GameConfig.debug.enabled;
            console.log(`[Debug] ${GameConfig.debug.enabled ? '已开启' : '已关闭'}诊断信息`);
            if (this.state !== GameState.PLAYING) {
                // 非运行态时手动重绘一次，立刻反映开关变化
                this.state === GameState.IDLE ? this._drawBackground() : this._draw();
            }
            return GameConfig.debug.enabled;
        };
    }

    /**
     * 输出关键诊断日志（长按时长、起跳速度、落点等）
     * @param {string} event 事件名
     * @private
     */
    _logDebug(event) {
        if (!this.player) return;
        const p = this.player;
        console.log(`[Debug][${event}] state=${p.state} power=${p.power.toFixed(0)} ` +
            `vx=${p.velocityX.toFixed(0)} vy=${p.velocityY.toFixed(0)} ` +
            `x=${p.x.toFixed(0)} y=${p.y.toFixed(0)} platformIndex=${this.currentPlatformIndex}`);
    }

    /**
     * 绘制诊断叠层：当前状态、蓄力、速度、平台索引与目标平台范围
     * @private
     */
    _drawDebugOverlay() {
        const ctx = this.ctx;
        const p = this.player;
        const target = this.platforms[this.currentPlatformIndex + 1];

        const lines = [
            `state: ${this.state} / player: ${p ? p.state : '-'}`,
            `power: ${p ? p.power.toFixed(0) : '-'} (${p ? p.getPowerPercent().toFixed(0) : '-'}%)`,
            `vx: ${p ? p.velocityX.toFixed(0) : '-'}  vy: ${p ? p.velocityY.toFixed(0) : '-'}`,
            `pos: ${p ? p.x.toFixed(0) : '-'}, ${p ? p.y.toFixed(0) : '-'}`,
            `platformIndex: ${this.currentPlatformIndex}  platforms: ${this.platforms.length}`,
            `target: ${target ? `[${target.left.toFixed(0)}, ${target.right.toFixed(0)}]` : '-'}`,
            `cameraX: ${this.cameraX.toFixed(0)}  dpr: ${(window.devicePixelRatio || 1).toFixed(2)}`
        ];

        ctx.save();
        ctx.font = '12px monospace';
        ctx.textBaseline = 'top';

        const padding = 6;
        const lineHeight = 15;
        const boxWidth = 260;
        const boxHeight = lines.length * lineHeight + padding * 2;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(8, 8, boxWidth, boxHeight);

        ctx.fillStyle = '#7CFC00';
        lines.forEach((line, i) => {
            ctx.fillText(line, 8 + padding, 8 + padding + i * lineHeight);
        });

        // 高亮目标平台的落地判定范围
        if (target) {
            const drawX = target.left - this.cameraX;
            ctx.strokeStyle = 'rgba(255, 235, 59, 0.9)';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(drawX, target.top - 40, target.width, 40);
            ctx.setLineDash([]);
        }

        ctx.restore();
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

        // 归位输入与蓄力条，避免残留
        this.isPointerDown = false;
        this._hidePowerBar();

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

        // 暂停时若正在蓄力，取消蓄力并隐藏蓄力条，避免恢复后蓄力残留/响应旧输入
        this.isPointerDown = false;
        if (this.player && this.player.state === PlayerState.CHARGING) {
            this.player.cancelCharging();
        }
        this._hidePowerBar();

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

        // 移除窗口 resize 监听（使用与绑定时相同的引用）
        if (this._resizeHandler) {
            window.removeEventListener('resize', this._resizeHandler);
            this._resizeHandler = null;
        }

        // 移除画布上的输入事件监听
        if (this.canvas) {
            this.canvas.removeEventListener('mousedown', this._onPointerDownHandler);
            this.canvas.removeEventListener('mouseup', this._onPointerUpHandler);
            this.canvas.removeEventListener('mouseleave', this._onPointerCancelHandler);
            this.canvas.removeEventListener('touchstart', this._onTouchStartHandler);
            this.canvas.removeEventListener('touchend', this._onTouchEndHandler);
            this.canvas.removeEventListener('touchcancel', this._onTouchCancelHandler);
        }
    }
}

export default Game;

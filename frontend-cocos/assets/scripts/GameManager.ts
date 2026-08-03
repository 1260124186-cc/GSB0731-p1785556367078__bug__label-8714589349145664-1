/**
 * 游戏管理器
 * Game Manager
 *
 * @author Jump Game Team
 * @description 游戏核心逻辑管理
 */

import {
    _decorator,
    Component,
    Node,
    UITransform,
    Sprite,
    sys,
    EventTouch,
    Color,
    Graphics,
    input,
    Input,
    EventKeyboard,
    KeyCode
} from 'cc';
import { GameState, GameSettings, PlatformConfig, PlayerConfig, StorageKeys } from './GameConfig';
import { Platform, PlatformFactory } from './Platform';
import { Player } from './Player';
import { UIManager } from './UIManager';
import { createLogger, LogModule } from './Logger';

const { ccclass, property } = _decorator;

// 创建日志器
const logger = createLogger(LogModule.GAME);

/**
 * 游戏管理器组件
 * 负责协调游戏各模块，处理游戏流程
 */
@ccclass('GameManager')
export class GameManager extends Component {
    // 层级节点
    private gameLayer: Node | null = null;
    private uiLayer: Node | null = null;

    // 管理器
    private uiManager: UIManager | null = null;

    // 游戏数据
    private state: GameState = GameState.IDLE;
    private score: number = 0;
    private bestScore: number = 0;
    private platforms: Platform[] = [];
    private player: Player | null = null;
    private currentPlatformIndex: number = 0;
    private cameraX: number = 0;
    // 暂停前的状态，用于恢复
    private stateBeforePause: GameState = GameState.PLAYING;

    // 相机跟随速度（每帧插值系数，与 Web cameraSpeed 对齐）
    private readonly cameraFollowSpeed: number = 0.1;

    // 轻量诊断：?debug=1 或按 D 键开启
    private debugEnabled: boolean = false;
    // window 失焦/可见性事件处理器引用（Web 平台），用于绑定与移除
    private onWindowBlur: (() => void) | null = null;
    private onVisibilityChange: (() => void) | null = null;
    private diag = {
        chargeStartMs: 0,   // 本次蓄力开始时间戳
        lastChargeMs: 0,    // 上次蓄力时长
        lastJumpVx: 0,      // 上次起跳水平速度
        lastJumpVy: 0,      // 上次起跳垂直速度
        lastResult: '-',    // 上次落地判定结果
        lastLandDx: 0       // 上次落点相对目标平台中心的偏移
    };

    // 常量
    private readonly canvasOffsetY: number = GameSettings.canvasHeight / 2;

    onLoad(): void {
        logger.info('GameManager initializing...');

        // 加载最高分
        this.loadBestScore();

        // 检测 URL 调试参数（Web 平台）
        this.detectDebugFlag();

        // 构建场景
        this.buildScene();

        // 绑定输入事件
        this.bindInputEvents();

        logger.info('GameManager initialized successfully');
    }

    onDestroy(): void {
        // 移除输入监听，避免泄漏
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);

        // 移除 window 失焦/可见性监听
        try {
            if (typeof window !== 'undefined' && window.removeEventListener) {
                if (this.onWindowBlur) {
                    window.removeEventListener('blur', this.onWindowBlur);
                    this.onWindowBlur = null;
                }
                if (this.onVisibilityChange) {
                    document.removeEventListener('visibilitychange', this.onVisibilityChange);
                    this.onVisibilityChange = null;
                }
            }
        } catch (e) {
            // 非 Web 平台忽略
        }
    }

    /**
     * 检测 ?debug=1 URL 参数
     */
    private detectDebugFlag(): void {
        try {
            if (typeof window !== 'undefined' && window.location) {
                this.debugEnabled = /[?&]debug=1\b/.test(window.location.search);
            }
        } catch (e) {
            // 非 Web 平台忽略
        }
    }

    /**
     * 键盘事件（D 键切换诊断浮层；ESC/P 暂停或继续）
     */
    private onKeyDown(event: EventKeyboard): void {
        if (event.keyCode === KeyCode.KEY_D) {
            this.debugEnabled = !this.debugEnabled;
            if (!this.debugEnabled) {
                this.uiManager?.setDebugInfo(false);
            }
            logger.info(`Debug overlay: ${this.debugEnabled ? 'ON' : 'OFF'}`);
        } else if (event.keyCode === KeyCode.ESCAPE || event.keyCode === KeyCode.KEY_P) {
            // 暂停 / 继续切换
            if (this.state === GameState.PAUSED) {
                this.resumeGame();
            } else {
                this.pauseGame();
            }
        }
    }

    /**
     * 加载最高分
     */
    private loadBestScore(): void {
        const saved = sys.localStorage.getItem(StorageKeys.bestScore);
        this.bestScore = saved ? parseInt(saved, 10) : 0;
        logger.info(`Best score loaded: ${this.bestScore}`);
    }

    /**
     * 保存最高分
     */
    private saveBestScore(): void {
        sys.localStorage.setItem(StorageKeys.bestScore, this.bestScore.toString());
        logger.info(`Best score saved: ${this.bestScore}`);
    }

    /**
     * 构建场景
     */
    private buildScene(): void {
        logger.debug('Building scene...');

        // 设置Canvas尺寸
        const uiTransform = this.node.getComponent(UITransform);
        if (uiTransform) {
            uiTransform.setContentSize(GameSettings.canvasWidth, GameSettings.canvasHeight);
            logger.debug(`Canvas size set to: ${GameSettings.canvasWidth}x${GameSettings.canvasHeight}`);
        }

        // 创建游戏层
        this.gameLayer = this.createLayer('GameLayer');
        logger.debug('GameLayer created');

        // 创建UI层
        this.uiLayer = this.createLayer('UILayer');
        logger.debug('UILayer created');

        // 初始化UI管理器
        this.uiManager = new UIManager(this.uiLayer, () => this.startGame());
        this.uiManager.initialize();

        // 显示开始界面
        this.uiManager.showStartPanel();
        logger.debug('Scene built successfully');
    }

    /**
     * 创建层级节点
     */
    private createLayer(name: string): Node {
        const node = new Node(name);
        this.node.addChild(node);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(GameSettings.canvasWidth, GameSettings.canvasHeight);

        return node;
    }

    /**
     * 绑定输入事件
     */
    private bindInputEvents(): void {
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        // 触摸取消（移出、系统打断）视为中止蓄力，不起跳
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
        // 键盘（D 键切换诊断浮层，ESC/P 暂停继续）
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);

        // Web 平台：窗口失焦/切后台时中止蓄力（暂停/继续由 ESC/P 键控制）
        try {
            if (typeof window !== 'undefined' && window.addEventListener) {
                this.onWindowBlur = () => this.handleFocusLost();
                this.onVisibilityChange = () => {
                    if (document.hidden) {
                        this.handleFocusLost();
                    }
                };
                window.addEventListener('blur', this.onWindowBlur);
                document.addEventListener('visibilitychange', this.onVisibilityChange);
            }
        } catch (e) {
            // 非 Web 平台忽略
        }

        logger.debug('Input events binded');
    }

    /**
     * 失焦/切后台处理：仅中止蓄力（不起跳、不暂停整局），与 Web 版 blur 口径一致。
     * 暂停/继续由 ESC/P 键统一控制。切后台时引擎自然停帧 + update 的 deltaTime 上限已兜底跳变。
     */
    private handleFocusLost(): void {
        if (this.state !== GameState.CHARGING) return;

        // 中止蓄力，回到进行中状态，可再次蓄力
        if (this.player) {
            this.player.cancelCharging();
        }
        this.uiManager?.hidePowerBar();
        this.state = GameState.PLAYING;
        logger.debug('Charging canceled due to focus lost');
    }

    /**
     * 触摸开始
     */
    private onTouchStart(event: EventTouch): void {
        // 仅在游戏进行中（未蓄力、未跳跃、未暂停）响应
        if (this.state !== GameState.PLAYING) return;

        logger.event('TOUCH_START', { state: this.state });

        this.state = GameState.CHARGING;
        if (this.player) {
            this.player.resetCharging();
        }
        this.diag.chargeStartMs = Date.now();

        // 显示蓄力条
        this.uiManager?.showPowerBar();
        logger.debug('Started charging');
    }

    /**
     * 触摸结束（松开 = 起跳）
     */
    private onTouchEnd(event: EventTouch): void {
        // 隐藏蓄力条（无论如何都清理，避免残留）
        this.uiManager?.hidePowerBar();

        if (this.state !== GameState.CHARGING) return;

        const power = this.player?.power || 0;
        logger.event('TOUCH_END', { power: power.toFixed(2) });

        this.state = GameState.JUMPING;

        if (this.player) {
            this.player.jump();
            this.diag.lastChargeMs = Date.now() - this.diag.chargeStartMs;
            this.diag.lastJumpVx = this.player.vx;
            this.diag.lastJumpVy = this.player.vy;
            logger.info(`Player jumped with power: ${power.toFixed(2)}`);
        }
    }

    /**
     * 触摸取消（移出画布 / 系统打断）= 中止蓄力，不起跳
     */
    private onTouchCancel(event: EventTouch): void {
        // 隐藏蓄力条
        this.uiManager?.hidePowerBar();

        if (this.state !== GameState.CHARGING) return;

        logger.event('TOUCH_CANCEL', { state: this.state });

        // 中止蓄力，回到进行中状态，可再次蓄力
        if (this.player) {
            this.player.cancelCharging();
        }
        this.state = GameState.PLAYING;
    }

    /**
     * 开始游戏
     */
    private startGame(): void {
        logger.event('GAME_START', { previousScore: this.score, bestScore: this.bestScore });

        // 重置状态
        this.state = GameState.PLAYING;
        this.score = 0;
        this.currentPlatformIndex = 0;
        this.cameraX = 0;

        // 更新UI
        this.uiManager?.updateScore(0);
        this.uiManager?.hideStartPanel();
        this.uiManager?.hideGameOverPanel();
        // 清理蓄力条残留（游戏结束立即重开时）
        this.uiManager?.hidePowerBar();

        // 清除旧数据
        this.clearGame();

        // 创建初始平台
        const firstPlatform = this.createPlatform(150, GameSettings.groundY);
        logger.debug(`First platform created at x: ${firstPlatform.x}, width: ${firstPlatform.width}`);

        const secondPlatform = this.createNextPlatform();
        if (secondPlatform) {
            logger.debug(`Second platform created at x: ${secondPlatform.x}, width: ${secondPlatform.width}`);
        }

        // 设置目标平台
        if (this.platforms.length > 1) {
            this.platforms[1].setTarget(true);
            logger.debug('Target platform set');
        }

        // 创建玩家
        this.createPlayer();
        logger.info('Game started successfully');
    }

    /**
     * 清除游戏数据
     */
    private clearGame(): void {
        logger.debug(`Clearing game data: ${this.platforms.length} platforms`);

        // 清除平台
        for (const platform of this.platforms) {
            platform.destroy();
        }
        this.platforms = [];

        // 重置平台计数器
        PlatformFactory.resetCounter();

        // 清除玩家
        if (this.player) {
            this.player.destroy();
            this.player = null;
        }

        logger.debug('Game data cleared');
    }

    /**
     * 创建平台
     */
    private createPlatform(x: number, y: number, width?: number): Platform {
        const w = width || PlatformFactory.randomWidth();

        const node = this.createSprite('Platform', this.gameLayer!, PlatformConfig.color, w, PlatformConfig.height);
        node.setPosition(x - this.cameraX, y - this.canvasOffsetY);

        const platform = new Platform(node, w, x, y);
        this.platforms.push(platform);

        logger.debug(`Platform created: index=${this.platforms.length - 1}, x=${x.toFixed(0)}, width=${w.toFixed(0)}`);
        return platform;
    }

    /**
     * 创建下一个平台
     */
    private createNextPlatform(): Platform | null {
        const lastPlatform = this.platforms[this.platforms.length - 1];
        if (!lastPlatform) return null;

        const width = PlatformFactory.randomWidth();
        const x = PlatformFactory.calculateNextX(lastPlatform, width);

        return this.createPlatform(x, GameSettings.groundY, width);
    }

    /**
     * 创建玩家
     */
    private createPlayer(): void {
        const firstPlatform = this.platforms[0];
        if (!firstPlatform) return;

        const x = firstPlatform.x;
        const y = firstPlatform.y + PlatformConfig.height / 2 + PlayerConfig.height / 2;

        const node = this.createSprite('Player', this.gameLayer!, PlayerConfig.color, PlayerConfig.width, PlayerConfig.height);
        node.setPosition(x - this.cameraX, y - this.canvasOffsetY);

        // 添加眼睛装饰
        this.addPlayerEyes(node);

        this.player = new Player(node, x, y);
        logger.info(`Player created at position: (${x.toFixed(0)}, ${y.toFixed(0)})`);
    }

    /**
     * 添加玩家眼睛
     */
    private addPlayerEyes(playerNode: Node): void {
        const eyeColor = new Color(255, 255, 255, 255);

        const leftEye = this.createSprite('LeftEye', playerNode, eyeColor, 8, 8);
        leftEye.setPosition(-8, 15);

        const rightEye = this.createSprite('RightEye', playerNode, eyeColor, 8, 8);
        rightEye.setPosition(8, 15);
    }

    /**
     * 创建精灵节点（使用 Graphics 绘制纯色矩形）
     */
    private createSprite(name: string, parent: Node, color: Color, width: number, height: number): Node {
        const node = new Node(name);
        parent.addChild(node);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const graphics = node.addComponent(Graphics);
        graphics.fillColor = color;
        graphics.rect(-width / 2, -height / 2, width, height);
        graphics.fill();

        return node;
    }

    update(deltaTime: number): void {
        // 空闲、暂停、结束状态不推进物理
        if (this.state === GameState.IDLE ||
            this.state === GameState.PAUSED ||
            this.state === GameState.GAME_OVER) {
            return;
        }

        // 限制最大 deltaTime，避免掉帧/切后台恢复时的大步长导致穿台或跳变（与 Web 对齐）
        const dt = Math.min(deltaTime, 0.05);

        // 蓄力状态更新
        if (this.state === GameState.CHARGING && this.player) {
            const powerRatio = this.player.updateCharging(dt);
            this.uiManager?.updatePowerBar(powerRatio);
        }

        // 跳跃状态更新
        if (this.state === GameState.JUMPING && this.player) {
            this.updateJumping(dt);
        }

        // 相机平滑跟随玩家（与 Web 一致，避免瞬移造成的目标平台/角色错位观感）
        if (this.player) {
            this.updateCamera();
        }

        // 更新显示位置
        this.updateDisplayPositions();

        // 刷新诊断浮层
        this.updateDebugOverlay();
    }

    /**
     * 刷新诊断浮层内容
     */
    private updateDebugOverlay(): void {
        if (!this.debugEnabled) {
            this.uiManager?.setDebugInfo(false);
            return;
        }
        const p = this.player;
        const lines = [
            `状态: ${this.state}`,
            `平台索引: ${this.currentPlatformIndex}  平台数: ${this.platforms.length}`,
            `蓄力时长: ${this.diag.lastChargeMs.toFixed(0)} ms`,
            `起跳速度: vx=${this.diag.lastJumpVx.toFixed(0)} vy=${this.diag.lastJumpVy.toFixed(0)}`,
            `上次落地: ${this.diag.lastResult}  落点偏移: ${this.diag.lastLandDx.toFixed(0)} px`,
            `相机X: ${this.cameraX.toFixed(0)}`,
            p ? `角色: x=${p.x.toFixed(0)} y=${p.y.toFixed(0)}` : '角色: -'
        ];
        this.uiManager?.setDebugInfo(true, lines.join('\n'));
    }

    /**
     * 相机平滑跟随：让玩家保持在视口左侧约 1/3 处
     */
    private updateCamera(): void {
        if (!this.player) return;
        const targetCameraX = Math.max(0, this.player.x - GameSettings.cameraOffsetX);
        this.cameraX += (targetCameraX - this.cameraX) * this.cameraFollowSpeed;
    }

    /**
     * 更新跳跃逻辑
     */
    private updateJumping(deltaTime: number): void {
        if (!this.player) return;

        // 更新物理
        this.player.updateJumpPhysics(deltaTime);

        // 检测落地
        this.checkLanding();

        // 检测掉落
        if (this.player.isFallen()) {
            this.diag.lastResult = '掉落';
            logger.warning(`Player fallen at position: (${this.player.x.toFixed(0)}, ${this.player.y.toFixed(0)})`);
            this.gameOver();
        }
    }

    /**
     * 检测落地
     */
    private checkLanding(): void {
        if (!this.player) return;

        const targetPlatform = this.platforms[this.currentPlatformIndex + 1];
        if (!targetPlatform) return;

        if (this.player.canLandOn(targetPlatform)) {
            this.diag.lastResult = '成功';
            this.diag.lastLandDx = this.player.x - targetPlatform.x;
            this.player.land(targetPlatform);
            logger.debug(`Player landed on platform ${this.currentPlatformIndex + 1}`);
            this.onSuccessfulLanding(targetPlatform);
        }
    }

    /**
     * 成功落地处理
     */
    private onSuccessfulLanding(platform: Platform): void {
        // 增加分数
        const previousScore = this.score;
        this.score += GameSettings.scorePerJump;
        this.uiManager?.updateScore(this.score);

        logger.event('SCORE_UPDATE', {
            previousScore,
            newScore: this.score,
            platformIndex: this.currentPlatformIndex + 1
        });

        // 更新平台索引
        this.currentPlatformIndex++;

        // 取消当前平台高亮
        platform.setTarget(false);

        // 创建新平台
        this.createNextPlatform();

        // 设置新目标平台
        const newTarget = this.platforms[this.currentPlatformIndex + 1];
        if (newTarget) {
            newTarget.setTarget(true);
        }

        // 相机由 updateCamera 平滑跟随，此处不再瞬移

        // 恢复游戏状态
        this.state = GameState.PLAYING;

        // 清理旧平台
        this.cleanupOldPlatforms();
    }

    /**
     * 清理旧平台
     *
     * 仅回收当前所站平台之前（index > 0）的平台，绝不回收当前平台与目标平台，
     * 避免目标高亮/落地判定错位。
     */
    private cleanupOldPlatforms(): void {
        let cleanedCount = 0;
        while (this.platforms.length > 0 &&
               this.currentPlatformIndex > 0 &&
               this.platforms[0].right < this.cameraX - GameSettings.platformCleanupThreshold) {
            const oldPlatform = this.platforms.shift();
            if (oldPlatform) {
                oldPlatform.destroy();
                cleanedCount++;
            }
            this.currentPlatformIndex--;
        }

        if (cleanedCount > 0) {
            logger.debug(`Cleaned up ${cleanedCount} old platform(s), remaining: ${this.platforms.length}`);
        }
    }

    /**
     * 更新显示位置
     */
    private updateDisplayPositions(): void {
        // 更新平台位置
        for (const platform of this.platforms) {
            platform.updateDisplayPosition(this.cameraX, this.canvasOffsetY);
        }

        // 更新玩家位置
        if (this.player) {
            this.player.updateDisplayPosition(this.cameraX, this.canvasOffsetY);
        }
    }

    /**
     * 游戏结束
     */
    private gameOver(): void {
        this.state = GameState.GAME_OVER;

        // 清理输入残留：隐藏蓄力条、中止可能的蓄力
        this.uiManager?.hidePowerBar();
        if (this.player) {
            this.player.cancelCharging();
        }

        const isNewRecord = this.score > this.bestScore;

        // 更新最高分
        if (isNewRecord) {
            this.bestScore = this.score;
            this.saveBestScore();
        }

        logger.event('GAME_OVER', {
            finalScore: this.score,
            bestScore: this.bestScore,
            isNewRecord,
            totalPlatforms: this.currentPlatformIndex + 1
        });

        // 显示游戏结束面板（传入准确的新纪录标志）
        this.uiManager?.showGameOverPanel(this.score, this.bestScore, isNewRecord);
    }

    /**
     * 暂停游戏（切后台/失焦时可调用）
     */
    public pauseGame(): void {
        if (this.state !== GameState.PLAYING &&
            this.state !== GameState.CHARGING &&
            this.state !== GameState.JUMPING) {
            return;
        }

        // 若正在蓄力，中止蓄力并清理蓄力条，避免继续后残留
        if (this.state === GameState.CHARGING && this.player) {
            this.player.cancelCharging();
            this.uiManager?.hidePowerBar();
        }

        this.stateBeforePause = this.state === GameState.CHARGING ? GameState.PLAYING : this.state;
        this.state = GameState.PAUSED;
        logger.info('Game paused');
    }

    /**
     * 继续游戏
     */
    public resumeGame(): void {
        if (this.state !== GameState.PAUSED) return;
        this.state = this.stateBeforePause;
        logger.info('Game resumed');
    }
}

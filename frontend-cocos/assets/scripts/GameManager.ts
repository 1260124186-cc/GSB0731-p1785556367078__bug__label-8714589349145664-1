/**
 * 游戏管理器
 * Game Manager
 *
 * 负责协调玩家、平台、相机、UI 和输入。
 *
 * 会话隔离设计（与 Web 版同口径）：
 * - _sessionId 在每次 startGame/gameOver/destroy 时递增。
 * - 每次 TOUCH_START 记录所属会话 _activeTouchSession；
 *   TOUCH_END/TOUCH_CANCEL 必须匹配该会话才处理，否则丢弃。
 * - visibilitychange/blur 回调捕获当前会话，回调执行时校验。
 * - startGame/resumeGame 按钮回调通过闭包捕获调用时的会话，
 *   执行时校验，防止旧面板的延迟点击污染新会话。
 * - update() 开头记录帧会话，内部如果触发了 gameOver/startGame
 *   导致会话变化，后续逻辑通过帧快照提前退出。
 */

import {
    _decorator,
    Component,
    Node,
    UITransform,
    sys,
    EventTouch,
    Color,
    Graphics,
    Label
} from 'cc';
import { GameState, GameSettings, PlatformConfig, PlayerConfig, StorageKeys } from './GameConfig';
import { Platform, PlatformFactory } from './Platform';
import { Player, PlayerState } from './Player';
import { UIManager } from './UIManager';
import { createLogger, LogModule } from './Logger';

const { ccclass } = _decorator;

const logger = createLogger(LogModule.GAME);

@ccclass('GameManager')
export class GameManager extends Component {
    private gameLayer: Node | null = null;
    private uiLayer: Node | null = null;
    private uiManager: UIManager | null = null;

    private state: GameState = GameState.IDLE;
    private score: number = 0;
    private bestScore: number = 0;
    private platforms: Platform[] = [];
    private player: Player | null = null;
    private currentPlatformIndex: number = 0;

    private cameraX: number = 0;
    private targetCameraX: number = 0;

    private readonly canvasOffsetY: number = GameSettings.canvasHeight / 2;

    private debugEnabled: boolean = false;
    private debugLabel: Label | null = null;

    private _sessionId: number = 0;
    private _activeTouchSession: number = -1;
    private _activeTouchId: number = -1;

    onLoad(): void {
        logger.info('GameManager initializing...');

        this.loadBestScore();
        this.buildScene();
        this.bindInputEvents();
        this.bindVisibilityEvents();

        this.debugEnabled = this.detectDebug();
        if (this.debugEnabled) {
            this.createDebugLabel();
        }

        logger.info('GameManager initialized');
    }

    private detectDebug(): boolean {
        try {
            if (typeof window !== 'undefined' && window.location) {
                const params = new URLSearchParams(window.location.search);
                return params.has('debug') || params.get('debug') === '1';
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    private loadBestScore(): void {
        try {
            const saved = sys.localStorage.getItem(StorageKeys.bestScore);
            const parsed = saved ? parseInt(saved, 10) : 0;
            this.bestScore = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
        } catch (e) {
            this.bestScore = 0;
        }
        logger.info(`Best score loaded: ${this.bestScore}`);
    }

    private saveBestScore(): void {
        try {
            sys.localStorage.setItem(StorageKeys.bestScore, String(this.bestScore));
        } catch (e) {
            logger.warning('Failed to save best score');
        }
    }

    private buildScene(): void {
        const uiTransform = this.node.getComponent(UITransform);
        if (uiTransform) {
            uiTransform.setContentSize(GameSettings.canvasWidth, GameSettings.canvasHeight);
        }

        this.gameLayer = this.createLayer('GameLayer');
        this.uiLayer = this.createLayer('UILayer');

        this.uiManager = new UIManager(
            this.uiLayer,
            (panelSession: number) => this.handleStartRequest(panelSession),
            (panelSession: number) => this.handleResumeRequest(panelSession)
        );
        this.uiManager.initialize();
        this.uiManager.showStartPanel(this._sessionId);
    }

    private createLayer(name: string): Node {
        const node = new Node(name);
        this.node.addChild(node);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(GameSettings.canvasWidth, GameSettings.canvasHeight);
        return node;
    }

    private bindInputEvents(): void {
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    private bindVisibilityEvents(): void {
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', this.onVisibilityChange);
        }
        if (typeof window !== 'undefined') {
            window.addEventListener('blur', this.onVisibilityChange);
        }
    }

    /**
     * visibilitychange/blur 回调：捕获注册时的会话，执行时校验。
     * 如果会话已变（比如失焦期间发生了重开），直接丢弃。
     */
    private onVisibilityChange = (): void => {
        const mySession = this._sessionId;
        if (this.state !== GameState.CHARGING && this.state !== GameState.PLAYING) return;
        // 会话在事件排队期间发生了变化，丢弃
        if (mySession !== this._sessionId) return;

        if (this.state === GameState.CHARGING && this.player) {
            this.player.cancelCharging();
            this.uiManager?.hidePowerBar();
        }
        this._activeTouchSession = -1;
        this._activeTouchId = -1;
        this.pauseGame();
    };

    // ===== 输入事件（带会话校验） =====

    private onTouchStart(event: EventTouch): void {
        if (this.state !== GameState.PLAYING) return;
        if (!this.player) return;
        if (this.player.state !== PlayerState.IDLE && this.player.state !== PlayerState.LANDED) return;

        this._activeTouchSession = this._sessionId;
        this._activeTouchId = event.getID();

        this.state = GameState.CHARGING;
        this.player.startCharging();
        this.uiManager?.showPowerBar();
    }

    private onTouchEnd(event: EventTouch): void {
        // 会话校验：如果触摸开始后发生了重开/结束，丢弃
        if (this._activeTouchSession !== this._sessionId) {
            this._activeTouchSession = -1;
            this._activeTouchId = -1;
            return;
        }
        if (this._activeTouchId !== event.getID() && this._activeTouchId !== -1) return;
        if (this.state !== GameState.CHARGING) return;

        this._activeTouchSession = -1;
        this._activeTouchId = -1;
        this.releaseJump();
    }

    private onTouchCancel(event: EventTouch): void {
        if (this._activeTouchSession !== this._sessionId) {
            this._activeTouchSession = -1;
            this._activeTouchId = -1;
            return;
        }
        if (this._activeTouchId !== event.getID() && this._activeTouchId !== -1) return;
        if (this.state !== GameState.CHARGING) return;

        this._activeTouchSession = -1;
        this._activeTouchId = -1;

        if (this.player && this.player.power >= PlayerConfig.minPower * 0.5) {
            this.releaseJump();
        } else {
            this.cancelCharging();
        }
    }

    private releaseJump(): void {
        if (this.player) {
            this.player.jump();
        }
        this.state = GameState.JUMPING;
        this.uiManager?.hidePowerBar();
    }

    private cancelCharging(): void {
        if (this.player) {
            this.player.cancelCharging();
        }
        this.state = GameState.PLAYING;
        this.uiManager?.hidePowerBar();
    }

    // ===== 按钮回调（带面板会话校验） =====

    /**
     * "开始游戏"/"再玩一局"按钮入口。
     * panelSession 是面板显示时记录的会话；如果点击时会话已变
     * （比如期间已通过其他途径重开），丢弃此次点击。
     */
    private handleStartRequest(panelSession: number): void {
        if (panelSession !== this._sessionId) {
            logger.warning('Start request ignored: stale panel session', {
                panelSession, currentSession: this._sessionId
            });
            return;
        }
        this.startGame();
    }

    /**
     * "继续游戏"按钮入口，同样校验面板会话。
     */
    private handleResumeRequest(panelSession: number): void {
        if (panelSession !== this._sessionId) {
            logger.warning('Resume request ignored: stale panel session', {
                panelSession, currentSession: this._sessionId
            });
            return;
        }
        this.resumeGame();
    }

    // ===== 游戏生命周期 =====

    /**
     * 开始游戏 / 重新开始。
     * 递增 sessionId，使所有旧触摸、旧回调失效。
     */
    private startGame(): void {
        this._sessionId++;
        const mySession = this._sessionId;

        logger.event('GAME_START', { session: mySession });

        if (this.state === GameState.PAUSED) {
            this.resumeGame();
            return;
        }

        // 使任何进行中的触摸失效
        this._activeTouchSession = -1;
        this._activeTouchId = -1;

        this.state = GameState.PLAYING;
        this.score = 0;
        this.currentPlatformIndex = 0;
        this.cameraX = 0;
        this.targetCameraX = 0;

        this.uiManager?.updateScore(0);
        this.uiManager?.hideStartPanel();
        this.uiManager?.hideGameOverPanel();
        this.uiManager?.hidePausePanel();
        this.uiManager?.hidePowerBar();

        this.clearGame();

        const firstPlatform = this.createPlatform(150, GameSettings.groundY, PlatformConfig.maxWidth);
        this.createNextPlatform();

        if (this.platforms.length > 1) {
            this.platforms[1].setTarget(true);
        }

        this.createPlayer();

        // 会话安全检查：如果在初始化过程中会话被改变则中止
        if (mySession !== this._sessionId) return;
    }

    private clearGame(): void {
        for (const platform of this.platforms) {
            platform.destroy();
        }
        this.platforms = [];
        PlatformFactory.resetCounter();

        if (this.player) {
            this.player.destroy();
            this.player = null;
        }
    }

    private createPlatform(x: number, y: number, width?: number): Platform {
        const w = width || PlatformFactory.randomWidth();
        const node = this.createSprite('Platform', this.gameLayer!, PlatformConfig.color, w, PlatformConfig.height);
        node.setPosition(x - this.cameraX, y - this.canvasOffsetY);

        const platform = new Platform(node, w, x, y);
        platform.updateColor();
        this.platforms.push(platform);
        return platform;
    }

    private createNextPlatform(): Platform | null {
        const lastPlatform = this.platforms[this.platforms.length - 1];
        if (!lastPlatform) return null;

        const width = PlatformFactory.randomWidth();
        const x = PlatformFactory.calculateNextX(lastPlatform, width);
        return this.createPlatform(x, GameSettings.groundY, width);
    }

    private createPlayer(): void {
        const firstPlatform = this.platforms[0];
        if (!firstPlatform) return;

        const x = firstPlatform.x;
        const y = firstPlatform.y + PlatformConfig.height / 2 + PlayerConfig.height / 2;

        const node = this.createSprite('Player', this.gameLayer!, PlayerConfig.color, PlayerConfig.width, PlayerConfig.height);
        node.setPosition(x - this.cameraX, y - this.canvasOffsetY);
        this.addPlayerEyes(node);

        this.player = new Player(node, x, y);
    }

    private addPlayerEyes(playerNode: Node): void {
        const eyeColor = new Color(255, 255, 255, 255);
        const leftEye = this.createSprite('LeftEye', playerNode, eyeColor, 8, 8);
        leftEye.setPosition(-8, 15);
        const rightEye = this.createSprite('RightEye', playerNode, eyeColor, 8, 8);
        rightEye.setPosition(8, 15);
    }

    private createSprite(name: string, parent: Node, color: Color, width: number, height: number): Node {
        const node = new Node(name);
        parent.addChild(node);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const graphics = node.addComponent(Graphics);
        graphics.fillColor = color;
        graphics.roundRect(-width / 2, -height / 2, width, height, 8);
        graphics.fill();

        return node;
    }

    // ===== 主循环 =====

    update(deltaTime: number): void {
        if (this.state === GameState.IDLE
            || this.state === GameState.GAME_OVER
            || this.state === GameState.PAUSED) {
            return;
        }

        const frameSession = this._sessionId;

        if (this.player) {
            this.player.update(deltaTime);
        }

        if (this.state === GameState.CHARGING && this.player) {
            const ratio = this.player.updateCharging(deltaTime);
            this.uiManager?.updatePowerBar(ratio);
        }

        if (this.state === GameState.JUMPING && this.player) {
            this.updateJumping(deltaTime);
        }

        // 如果 updateJumping 触发了 gameOver，会话已经递增，停止后续更新
        if (frameSession !== this._sessionId) return;

        this.updateCamera(deltaTime);
        this.updateDisplayPositions();

        if (this.debugEnabled) {
            this.updateDebugLabel();
        }
    }

    private updateJumping(deltaTime: number): void {
        if (!this.player) return;

        this.player.updateJumpPhysics(deltaTime);
        this.checkLanding();

        if (this.player.isFallen()) {
            this.gameOver();
        }
    }

    private checkLanding(): void {
        if (!this.player) return;

        const targetPlatform = this.platforms[this.currentPlatformIndex + 1];
        if (!targetPlatform) return;

        if (this.player.canLandOn(targetPlatform)) {
            this.player.land(targetPlatform);
            this.onSuccessfulLanding(targetPlatform);
        }
    }

    private onSuccessfulLanding(platform: Platform): void {
        this.score += GameSettings.scorePerJump;
        this.uiManager?.updateScore(this.score);

        this.currentPlatformIndex++;
        platform.setTarget(false);

        this.createNextPlatform();

        const newTarget = this.platforms[this.currentPlatformIndex + 1];
        if (newTarget) {
            newTarget.setTarget(true);
        }

        this.state = GameState.PLAYING;
        this.cleanupOldPlatforms();
    }

    private cleanupOldPlatforms(): void {
        while (this.platforms.length > 2 &&
               this.platforms[0].right < this.cameraX - GameSettings.platformCleanupThreshold) {
            const old = this.platforms.shift();
            if (old) old.destroy();
            this.currentPlatformIndex--;
        }
    }

    private updateCamera(deltaTime: number): void {
        if (!this.player) return;

        const lookAt = this.player.x - GameSettings.canvasWidth * GameSettings.cameraLookRatio;
        this.targetCameraX = Math.max(0, lookAt);

        const followFactor = 1 - Math.pow(1 - GameSettings.cameraSmoothSpeed, deltaTime * 60);
        this.cameraX += (this.targetCameraX - this.cameraX) * followFactor;
    }

    private updateDisplayPositions(): void {
        for (const platform of this.platforms) {
            platform.updateDisplayPosition(this.cameraX, this.canvasOffsetY);
        }
        if (this.player) {
            this.player.updateDisplayPosition(this.cameraX, this.canvasOffsetY);
        }
    }

    // ===== 暂停/继续 =====

    private pauseGame(): void {
        if (this.state !== GameState.PLAYING && this.state !== GameState.CHARGING) return;
        this.state = GameState.PAUSED;
        this._activeTouchSession = -1;
        this._activeTouchId = -1;
        this.uiManager?.showPausePanel(this._sessionId);
        this.uiManager?.hidePowerBar();
        logger.info('Game paused');
    }

    private resumeGame(): void {
        if (this.state !== GameState.PAUSED) return;
        this.state = GameState.PLAYING;
        this._activeTouchSession = -1;
        this._activeTouchId = -1;
        this.uiManager?.hidePausePanel();
        logger.info('Game resumed');
    }

    // ===== 游戏结束 =====

    private gameOver(): void {
        this._sessionId++;

        this.state = GameState.GAME_OVER;
        this._activeTouchSession = -1;
        this._activeTouchId = -1;
        this.uiManager?.hidePowerBar();

        const isNewRecord = this.score > this.bestScore;
        if (isNewRecord) {
            this.bestScore = this.score;
            this.saveBestScore();
        }

        logger.event('GAME_OVER', {
            finalScore: this.score,
            bestScore: this.bestScore,
            isNewRecord,
            session: this._sessionId
        });

        this.uiManager?.showGameOverPanel(this.score, this.bestScore, isNewRecord, this._sessionId);
    }

    // ===== 调试 =====

    private createDebugLabel(): void {
        if (!this.uiLayer) return;
        const node = new Node('DebugLabel');
        this.uiLayer.addChild(node);
        node.setPosition(-GameSettings.canvasWidth / 2 + 10, GameSettings.canvasHeight / 2 - 10);

        const transform = node.addComponent(UITransform);
        transform.setAnchorPoint(0, 1);
        transform.setContentSize(400, 200);

        this.debugLabel = node.addComponent(Label);
        this.debugLabel.fontSize = 14;
        this.debugLabel.lineHeight = 18;
        this.debugLabel.color = new Color(103, 194, 58, 255);
        this.debugLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        this.debugLabel.verticalAlign = Label.VerticalAlign.TOP;
        this.debugLabel.string = '';
    }

    private updateDebugLabel(): void {
        if (!this.debugLabel || !this.player) return;
        const dbg = this.player.getDebugInfo();
        const target = this.platforms[this.currentPlatformIndex + 1];
        const targetInfo = target
            ? `idx=${this.currentPlatformIndex + 1} [${target.left.toFixed(0)},${target.right.toFixed(0)}]`
            : 'none';
        const lr = this.player.landingResult;
        const lrStr = lr ? ` overlap=${lr.overlap}` : '';
        this.debugLabel.string =
            `state=${this.state} sess=${this._sessionId} touch=${this._activeTouchSession}\n` +
            `player=${dbg.state} pos=(${dbg.x},${dbg.y}) v=(${dbg.vx},${dbg.vy})\n` +
            `power=${dbg.power} charge=${dbg.chargeDur}\n` +
            `cameraX=${this.cameraX.toFixed(1)} target=${targetInfo}${lrStr}\n` +
            `platforms=${this.platforms.length} score=${this.score} best=${this.bestScore}`;
    }

    onDestroy(): void {
        this._sessionId++;
        this._activeTouchSession = -1;
        this._activeTouchId = -1;

        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);

        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this.onVisibilityChange);
        }
        if (typeof window !== 'undefined') {
            window.removeEventListener('blur', this.onVisibilityChange);
        }
    }
}

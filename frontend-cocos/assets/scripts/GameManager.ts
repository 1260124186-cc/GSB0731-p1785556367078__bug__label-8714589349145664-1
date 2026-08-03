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
    Graphics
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

    // 常量
    private readonly canvasOffsetY: number = GameSettings.canvasHeight / 2;

    onLoad(): void {
        logger.info('GameManager initializing...');

        // 加载最高分
        this.loadBestScore();

        // 构建场景
        this.buildScene();

        // 绑定输入事件
        this.bindInputEvents();

        logger.info('GameManager initialized successfully');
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
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        logger.debug('Input events binded�');
    }

    /**
     * 触摸开始
     */
    private onTouchStart(event: EventTouch): void {
        if (this.state !== GameState.PLAYING) return;

        logger.event('TOUCH_START', { state: this.state });

        this.state = GameState.CHARGING;
        if (this.player) {
            this.player.resetCharging();
        }

        // 显示蓄力条
        this.uiManager?.showPowerBar();
        logger.debug('Started charging');
    }

    /**
     * 触摸结束
     */
    private onTouchEnd(event: EventTouch): void {
        if (this.state !== GameState.CHARGING) return;

        const power = this.player?.power || 0;
        logger.event('TOUCH_END', { power: power.toFixed(2) });

        this.state = GameState.JUMPING;

        if (this.player) {
            this.player.jump();
            logger.info(`Player jumped with power: ${power.toFixed(2)}`);
        }

        // 隐藏蓄力条
        this.uiManager?.hidePowerBar();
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
        if (this.state === GameState.IDLE || this.state === GameState.GAME_OVER) {
            return;
        }

        // 蓄力状态更新
        if (this.state === GameState.CHARGING && this.player) {
            const powerRatio = this.player.updateCharging(deltaTime);
            this.uiManager?.updatePowerBar(powerRatio);
        }

        // 跳跃状态更新
        if (this.state === GameState.JUMPING && this.player) {
            this.updateJumping(deltaTime);
        }

        // 更新显示位置
        this.updateDisplayPositions();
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

        // 移动相机
        this.cameraX = this.player!.x - GameSettings.cameraOffsetX;
        logger.debug(`Camera moved to x: ${this.cameraX.toFixed(0)}`);

        // 恢复游戏状态
        this.state = GameState.PLAYING;

        // 清理旧平台
        this.cleanupOldPlatforms();
    }

    /**
     * 清理旧平台
     */
    private cleanupOldPlatforms(): void {
        let cleanedCount = 0;
        while (this.platforms.length > 0 &&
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

        // 显示游戏结束面板
        this.uiManager?.showGameOverPanel(this.score, this.bestScore);
    }
}

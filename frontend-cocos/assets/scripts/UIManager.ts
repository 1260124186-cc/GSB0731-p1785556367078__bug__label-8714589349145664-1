/**
 * UI 管理器
 * UI Manager
 *
 * @author Jump Game Team
 * @description 管理游戏中所有UI元素的创建和更新
 */

import {
    Node,
    UITransform,
    Widget,
    Label,
    Button,
    Sprite,
    Color,
    Size,
    Graphics
} from 'cc';
import { UIConfig, GameSettings, PlayerConfig } from './GameConfig';
import { createLogger, LogModule } from './Logger';

// 创建日志器
const logger = createLogger(LogModule.UI);

/**
 * UI 节点引用接口
 */
export interface UIElements {
    /** 开始面板 */
    startPanel: Node | null;
    /** 游戏中分数标签 */
    scoreLabel: Label | null;
    /** 蓄力条背景 */
    powerBarBg: Node | null;
    /** 蓄力条填充 */
    powerBarFill: Node | null;
    /** 游戏结束面板 */
    gameOverPanel: Node | null;
    /** 最终得分标签 */
    finalScoreLabel: Label | null;
    /** 最高分标签 */
    bestScoreLabel: Label | null;
    /** 新纪录提示 */
    newRecordLabel: Label | null;
    /** 诊断信息标签 */
    debugLabel: Label | null;
}

/**
 * UI 管理器类
 */
export class UIManager {
    /** UI 层节点 */
    private uiLayer: Node;
    /** UI 元素引用 */
    private elements: UIElements;
    /** 按钮点击回调 */
    private onStartGame: () => void;

    /**
     * 构造函数
     * @param uiLayer UI层节点
     * @param onStartGame 开始游戏回调
     */
    constructor(uiLayer: Node, onStartGame: () => void) {
        this.uiLayer = uiLayer;
        this.onStartGame = onStartGame;
        this.elements = {
            startPanel: null,
            scoreLabel: null,
            powerBarBg: null,
            powerBarFill: null,
            gameOverPanel: null,
            finalScoreLabel: null,
            bestScoreLabel: null,
            newRecordLabel: null,
            debugLabel: null
        };
        logger.debug('UIManager instance created');
    }

    /**
     * 初始化所有UI
     */
    initialize(): void {
        logger.info('Initializing UI...');

        this.buildStartPanel();
        logger.debug('Start panel built');

        this.buildGameUI();
        logger.debug('Game UI built');

        this.buildGameOverPanel();
        logger.debug('Game over panel built');

        logger.info('UI initialization complete');
    }

    /**
     * 创建基础节点
     */
    private createNode(name: string, parent: Node): Node {
        const node = new Node(name);
        parent.addChild(node);
        return node;
    }

    /**
     * 设置节点填充父节点
     */
    private setupFullSize(node: Node): void {
        let transform = node.getComponent(UITransform);
        if (!transform) {
            transform = node.addComponent(UITransform);
        }
        transform.setContentSize(GameSettings.canvasWidth, GameSettings.canvasHeight);

        let widget = node.getComponent(Widget);
        if (!widget) {
            widget = node.addComponent(Widget);
        }
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.top = 0;
        widget.bottom = 0;
        widget.left = 0;
        widget.right = 0;
    }

    /**
     * 创建精灵节点（使用 Graphics 绘制纯色矩形）
     */
    private createSprite(name: string, parent: Node, color: Color, width: number, height: number): Node {
        const node = this.createNode(name, parent);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const graphics = node.addComponent(Graphics);
        graphics.fillColor = color;
        graphics.rect(-width / 2, -height / 2, width, height);
        graphics.fill();

        return node;
    }

    /**
     * 创建Label
     */
    private createLabel(name: string, parent: Node, text: string, fontSize: number, color: Color): Label {
        const node = this.createNode(name, parent);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(300, fontSize + 10);

        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = fontSize;
        label.color = color;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        return label;
    }

    /**
     * 创建按钮
     */
    private createButton(name: string, parent: Node, text: string, width: number, height: number, callback: () => void): Node {
        const node = this.createNode(name, parent);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const sprite = node.addComponent(Sprite);
        sprite.color = UIConfig.primaryColor;
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;

        const button = node.addComponent(Button);
        button.transition = Button.Transition.SCALE;

        // 按钮文字
        const labelNode = this.createNode('Label', node);
        const labelTransform = labelNode.addComponent(UITransform);
        labelTransform.setContentSize(width, height);

        const label = labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = 24;
        label.color = UIConfig.whiteColor;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        // 绑定点击事件
        node.on(Button.EventType.CLICK, () => {
            logger.event('BUTTON_CLICK', { buttonName: name });
            callback();
        }, this);

        logger.debug(`Button created: ${name}`);
        return node;
    }

    /**
     * 构建开始面板
     */
    private buildStartPanel(): void {
        this.elements.startPanel = this.createNode('StartPanel', this.uiLayer);
        this.setupFullSize(this.elements.startPanel);

        // 半透明背景
        this.createSprite('Background', this.elements.startPanel, UIConfig.overlayColor,
            GameSettings.canvasWidth, GameSettings.canvasHeight);

        // 标题
        const title = this.createLabel('Title', this.elements.startPanel, '跳一跳', 64, UIConfig.primaryColor);
        title.node.setPosition(0, 150);

        // 副标题
        const subtitle = this.createLabel('Subtitle', this.elements.startPanel, 'Jump Jump Game', 24, UIConfig.lightGrayColor);
        subtitle.node.setPosition(0, 80);

        // 开始按钮
        const startButton = this.createButton('StartButton', this.elements.startPanel, '开始游戏', 200, 60, this.onStartGame);
        startButton.setPosition(0, -20);

        // 提示文字
        const tip = this.createLabel('Tip', this.elements.startPanel, '按住屏幕蓄力，松开跳跃', 18, UIConfig.grayTextColor);
        tip.node.setPosition(0, -100);
    }

    /**
     * 构建游戏中UI
     */
    private buildGameUI(): void {
        // 分数显示
        const scoreNode = this.createNode('ScoreNode', this.uiLayer);
        scoreNode.setPosition(0, 280);

        this.elements.scoreLabel = this.createLabel('ScoreLabel', scoreNode, '0', 48, UIConfig.whiteColor);

        // 蓄力条背景
        this.elements.powerBarBg = this.createSprite('PowerBarBg', this.uiLayer, UIConfig.darkBgColor, 200, 20);
        this.elements.powerBarBg.setPosition(0, -250);
        this.elements.powerBarBg.active = false;

        // 蓄力条填充（初始宽度为0，不绘制内容）
        this.elements.powerBarFill = this.createNode('PowerBarFill', this.elements.powerBarBg);
        this.elements.powerBarFill.setPosition(-98, 0);  // 留出2像素边距

        const fillTransform = this.elements.powerBarFill.addComponent(UITransform);
        fillTransform.setContentSize(0, 16);
        fillTransform.anchorX = 0;
        fillTransform.anchorY = 0.5;

        // 添加 Graphics 组件用于绘制蓄力条
        this.elements.powerBarFill.addComponent(Graphics);

        // 诊断信息标签（默认隐藏，左上角，多行）
        const debugNode = this.createNode('DebugLabel', this.uiLayer);
        const debugTransform = debugNode.addComponent(UITransform);
        debugTransform.setContentSize(460, 200);
        debugTransform.anchorX = 0;
        debugTransform.anchorY = 1;
        // 放到画布左上角（世界坐标原点在中心）
        debugNode.setPosition(-GameSettings.canvasWidth / 2 + 10, GameSettings.canvasHeight / 2 - 10);

        const debugLabel = debugNode.addComponent(Label);
        debugLabel.string = '';
        debugLabel.fontSize = 16;
        debugLabel.lineHeight = 20;
        debugLabel.color = UIConfig.successColor;
        debugLabel.horizontalAlign = Label.HorizontalAlign.LEFT;
        debugLabel.verticalAlign = Label.VerticalAlign.TOP;
        debugNode.active = false;
        this.elements.debugLabel = debugLabel;
    }

    /**
     * 设置诊断信息显示（内容为空或不显示时隐藏）
     * @param visible 是否显示
     * @param text 诊断文本（多行）
     */
    setDebugInfo(visible: boolean, text: string = ''): void {
        if (!this.elements.debugLabel) return;
        this.elements.debugLabel.node.active = visible;
        if (visible) {
            this.elements.debugLabel.string = text;
        }
    }

    /**
     * 构建游戏结束面板
     */
    private buildGameOverPanel(): void {
        this.elements.gameOverPanel = this.createNode('GameOverPanel', this.uiLayer);
        this.setupFullSize(this.elements.gameOverPanel);
        this.elements.gameOverPanel.active = false;

        // 半透明背景
        this.createSprite('Background', this.elements.gameOverPanel, UIConfig.darkOverlayColor,
            GameSettings.canvasWidth, GameSettings.canvasHeight);

        // 游戏结束标题
        const title = this.createLabel('Title', this.elements.gameOverPanel, '游戏结束', 48, UIConfig.dangerColor);
        title.node.setPosition(0, 180);

        // 本次得分卡片
        const scoreCard = this.createSprite('ScoreCard', this.elements.gameOverPanel, UIConfig.cardBgColor, 150, 120);
        scoreCard.setPosition(-90, 50);

        const scoreTitle = this.createLabel('ScoreTitle', scoreCard, '本次得分', 14, UIConfig.lightGrayColor);
        scoreTitle.node.setPosition(0, 40);

        this.elements.finalScoreLabel = this.createLabel('FinalScore', scoreCard, '0', 42, UIConfig.primaryColor);
        this.elements.finalScoreLabel.node.setPosition(0, 0);

        // 最高记录卡片
        const bestCard = this.createSprite('BestCard', this.elements.gameOverPanel, UIConfig.warningCardBgColor, 150, 120);
        bestCard.setPosition(90, 50);

        const bestTitle = this.createLabel('BestTitle', bestCard, '最高记录', 14, UIConfig.lightGrayColor);
        bestTitle.node.setPosition(0, 40);

        this.elements.bestScoreLabel = this.createLabel('BestScore', bestCard, '0', 42, UIConfig.warningColor);
        this.elements.bestScoreLabel.node.setPosition(0, 0);

        // 新纪录提示（默认隐藏）
        this.elements.newRecordLabel = this.createLabel('NewRecord', this.elements.gameOverPanel, '🎉 新纪录！', 22, UIConfig.warningColor);
        this.elements.newRecordLabel.node.setPosition(0, -40);
        this.elements.newRecordLabel.node.active = false;

        // 再玩一局按钮
        const restartButton = this.createButton('RestartButton', this.elements.gameOverPanel, '再玩一局', 200, 60, this.onStartGame);
        restartButton.setPosition(0, -100);
    }

    /**
     * 显示开始面板
     */
    showStartPanel(): void {
        if (this.elements.startPanel) {
            this.elements.startPanel.active = true;
            logger.info('Start panel shown');
        }
        if (this.elements.gameOverPanel) {
            this.elements.gameOverPanel.active = false;
        }
    }

    /**
     * 隐藏开始面板
     */
    hideStartPanel(): void {
        if (this.elements.startPanel) {
            this.elements.startPanel.active = false;
            logger.debug('Start panel hidden');
        }
    }

    /**
     * 显示游戏结束面板
     * @param score 最终得分
     * @param bestScore 最高分
     * @param isNewRecord 是否创造新纪录（由 GameManager 传入，口径统一为 score > bestScore）
     */
    showGameOverPanel(score: number, bestScore: number, isNewRecord: boolean = false): void {
        if (this.elements.finalScoreLabel) {
            this.elements.finalScoreLabel.string = score.toString();
        }
        if (this.elements.bestScoreLabel) {
            this.elements.bestScoreLabel.string = bestScore.toString();
        }
        if (this.elements.newRecordLabel) {
            this.elements.newRecordLabel.node.active = isNewRecord;
        }
        if (this.elements.gameOverPanel) {
            this.elements.gameOverPanel.active = true;
        }

        logger.event('SHOW_GAME_OVER', { score, bestScore, isNewRecord });
    }

    /**
     * 隐藏游戏结束面板
     */
    hideGameOverPanel(): void {
        if (this.elements.gameOverPanel) {
            this.elements.gameOverPanel.active = false;
            logger.debug('Game over panel hidden');
        }
    }

    /**
     * 更新分数显示
     * @param score 当前分数
     */
    updateScore(score: number): void {
        if (this.elements.scoreLabel) {
            this.elements.scoreLabel.string = score.toString();
            logger.debug(`Score display updated: ${score}`);
        }
    }

    /**
     * 显示蓄力条
     */
    showPowerBar(): void {
        if (this.elements.powerBarBg) {
            this.elements.powerBarBg.active = true;
            logger.debug('Power bar shown');
        }
    }

    /**
     * 隐藏蓄力条
     */
    hidePowerBar(): void {
        if (this.elements.powerBarBg) {
            this.elements.powerBarBg.active = false;
            // 重置蓄力条
            if (this.elements.powerBarFill) {
                const fillTransform = this.elements.powerBarFill.getComponent(UITransform);
                if (fillTransform) {
                    fillTransform.setContentSize(0, 16);
                }
                // 清除 Graphics 绘制内容
                const graphics = this.elements.powerBarFill.getComponent(Graphics);
                if (graphics) {
                    graphics.clear();
                }
            }
            logger.debug('Power bar hidden');
        }
    }

    /**
     * 更新蓄力条
     * @param ratio 蓄力比例 (0-1)
     */
    updatePowerBar(ratio: number): void {
        if (this.elements.powerBarFill) {
            const maxWidth = 196;  // 蓄力条最大宽度（背景200 - 边距4）
            const width = maxWidth * ratio;
            const height = 16;

            // 更新 UITransform 尺寸
            const fillTransform = this.elements.powerBarFill.getComponent(UITransform);
            if (fillTransform) {
                fillTransform.setContentSize(width, height);
            }

            // 重新绘制 Graphics
            const graphics = this.elements.powerBarFill.getComponent(Graphics);
            if (graphics) {
                graphics.clear();
                if (width > 0) {
                    graphics.fillColor = UIConfig.successColor;
                    // 由于 anchorX=0, anchorY=0.5，从原点向右绘制
                    graphics.rect(0, -height / 2, width, height);
                    graphics.fill();
                }
            }
        }
    }
}

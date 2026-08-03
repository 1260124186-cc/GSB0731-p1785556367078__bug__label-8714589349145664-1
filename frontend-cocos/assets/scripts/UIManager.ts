/**
 * UI 管理器
 * UI Manager
 *
 * 会话隔离：
 * - 每个面板（开始/暂停/结束）在显示时记录所属会话 panelSession。
 * - 面板内按钮点击时把该 panelSession 回传给 GameManager。
 * - GameManager 校验 panelSession === 当前会话，不匹配则丢弃，
 *   防止旧面板的延迟/重复点击串入新局。
 */

import {
    Node,
    UITransform,
    Widget,
    Label,
    Button,
    Sprite,
    Color,
    Graphics
} from 'cc';
import { UIConfig, GameSettings } from './GameConfig';
import { createLogger, LogModule } from './Logger';

const logger = createLogger(LogModule.UI);

export interface UIElements {
    startPanel: Node | null;
    scoreLabel: Label | null;
    powerBarBg: Node | null;
    powerBarFill: Node | null;
    gameOverPanel: Node | null;
    finalScoreLabel: Label | null;
    bestScoreLabel: Label | null;
    newRecordLabel: Label | null;
    pausePanel: Node | null;
}

type PanelCallback = (panelSession: number) => void;

export class UIManager {
    private uiLayer: Node;
    private elements: UIElements;
    private onStartGame: PanelCallback;
    private onResumeGame: PanelCallback;

    private startPanelSession: number = -1;
    private gameOverPanelSession: number = -1;
    private pausePanelSession: number = -1;

    constructor(uiLayer: Node, onStartGame: PanelCallback, onResumeGame: PanelCallback) {
        this.uiLayer = uiLayer;
        this.onStartGame = onStartGame;
        this.onResumeGame = onResumeGame;
        this.elements = {
            startPanel: null,
            scoreLabel: null,
            powerBarBg: null,
            powerBarFill: null,
            gameOverPanel: null,
            finalScoreLabel: null,
            bestScoreLabel: null,
            newRecordLabel: null,
            pausePanel: null
        };
        logger.debug('UIManager instance created');
    }

    initialize(): void {
        logger.info('Initializing UI...');

        this.buildStartPanel();
        this.buildGameUI();
        this.buildGameOverPanel();
        this.buildPausePanel();

        logger.info('UI initialization complete');
    }

    private createNode(name: string, parent: Node): Node {
        const node = new Node(name);
        parent.addChild(node);
        return node;
    }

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

    private createSprite(name: string, parent: Node, color: Color, width: number, height: number): Node {
        const node = this.createNode(name, parent);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const graphics = node.addComponent(Graphics);
        graphics.fillColor = color;
        graphics.roundRect(-width / 2, -height / 2, width, height, 8);
        graphics.fill();

        return node;
    }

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
     * 创建按钮，点击时调用 callback(panelSessionGetter())。
     * panelSessionGetter 在点击瞬间读取，保证拿到面板显示时记录的会话。
     */
    private createButton(
        name: string,
        parent: Node,
        text: string,
        width: number,
        height: number,
        callback: PanelCallback,
        sessionGetter: () => number
    ): Node {
        const node = this.createNode(name, parent);

        const transform = node.addComponent(UITransform);
        transform.setContentSize(width, height);

        const sprite = node.addComponent(Sprite);
        sprite.color = UIConfig.primaryColor;
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;

        const button = node.addComponent(Button);
        button.transition = Button.Transition.SCALE;

        const labelNode = this.createNode('Label', node);
        const labelTransform = labelNode.addComponent(UITransform);
        labelTransform.setContentSize(width, height);

        const label = labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = 24;
        label.color = UIConfig.whiteColor;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;

        node.on(Button.EventType.CLICK, () => {
            const sessionAtClick = sessionGetter();
            logger.event('BUTTON_CLICK', { buttonName: name, panelSession: sessionAtClick });
            callback(sessionAtClick);
        }, this);

        logger.debug(`Button created: ${name}`);
        return node;
    }

    private buildStartPanel(): void {
        this.elements.startPanel = this.createNode('StartPanel', this.uiLayer);
        this.setupFullSize(this.elements.startPanel);

        this.createSprite('Background', this.elements.startPanel, UIConfig.overlayColor,
            GameSettings.canvasWidth, GameSettings.canvasHeight);

        const title = this.createLabel('Title', this.elements.startPanel, '跳一跳', 64, UIConfig.primaryColor);
        title.node.setPosition(0, 150);

        const subtitle = this.createLabel('Subtitle', this.elements.startPanel, 'Jump Jump Game', 24, UIConfig.lightGrayColor);
        subtitle.node.setPosition(0, 80);

        const startButton = this.createButton(
            'StartButton', this.elements.startPanel, '开始游戏', 200, 60,
            this.onStartGame, () => this.startPanelSession
        );
        startButton.setPosition(0, -20);

        const tip = this.createLabel('Tip', this.elements.startPanel, '按住屏幕蓄力，松开跳跃', 18, UIConfig.grayTextColor);
        tip.node.setPosition(0, -100);
    }

    private buildGameUI(): void {
        const scoreNode = this.createNode('ScoreNode', this.uiLayer);
        scoreNode.setPosition(0, 280);

        this.elements.scoreLabel = this.createLabel('ScoreLabel', scoreNode, '0', 48, UIConfig.whiteColor);

        this.elements.powerBarBg = this.createSprite('PowerBarBg', this.uiLayer, UIConfig.darkBgColor, 200, 20);
        this.elements.powerBarBg.setPosition(0, -250);
        this.elements.powerBarBg.active = false;

        this.elements.powerBarFill = this.createNode('PowerBarFill', this.elements.powerBarBg);
        this.elements.powerBarFill.setPosition(-98, 0);

        const fillTransform = this.elements.powerBarFill.addComponent(UITransform);
        fillTransform.setContentSize(0, 16);
        fillTransform.anchorX = 0;
        fillTransform.anchorY = 0.5;

        this.elements.powerBarFill.addComponent(Graphics);
    }

    private buildGameOverPanel(): void {
        this.elements.gameOverPanel = this.createNode('GameOverPanel', this.uiLayer);
        this.setupFullSize(this.elements.gameOverPanel);
        this.elements.gameOverPanel.active = false;

        this.createSprite('Background', this.elements.gameOverPanel, UIConfig.darkOverlayColor,
            GameSettings.canvasWidth, GameSettings.canvasHeight);

        const title = this.createLabel('Title', this.elements.gameOverPanel, '游戏结束', 48, UIConfig.dangerColor);
        title.node.setPosition(0, 180);

        const scoreCard = this.createSprite('ScoreCard', this.elements.gameOverPanel, UIConfig.cardBgColor, 150, 120);
        scoreCard.setPosition(-90, 50);

        const scoreTitle = this.createLabel('ScoreTitle', scoreCard, '本次得分', 14, UIConfig.lightGrayColor);
        scoreTitle.node.setPosition(0, 40);

        this.elements.finalScoreLabel = this.createLabel('FinalScore', scoreCard, '0', 42, UIConfig.primaryColor);
        this.elements.finalScoreLabel.node.setPosition(0, 0);

        const bestCard = this.createSprite('BestCard', this.elements.gameOverPanel, UIConfig.warningCardBgColor, 150, 120);
        bestCard.setPosition(90, 50);

        const bestTitle = this.createLabel('BestTitle', bestCard, '最高记录', 14, UIConfig.lightGrayColor);
        bestTitle.node.setPosition(0, 40);

        this.elements.bestScoreLabel = this.createLabel('BestScore', bestCard, '0', 42, UIConfig.warningColor);
        this.elements.bestScoreLabel.node.setPosition(0, 0);

        const restartButton = this.createButton(
            'RestartButton', this.elements.gameOverPanel, '再玩一局', 200, 60,
            this.onStartGame, () => this.gameOverPanelSession
        );
        restartButton.setPosition(0, -100);

        this.elements.newRecordLabel = this.createLabel(
            'NewRecordTip', this.elements.gameOverPanel,
            '🎉 恭喜！创造新纪录！', 22, UIConfig.successColor
        );
        this.elements.newRecordLabel.node.setPosition(0, -170);
        this.elements.newRecordLabel.node.active = false;
    }

    private buildPausePanel(): void {
        this.elements.pausePanel = this.createNode('PausePanel', this.uiLayer);
        this.setupFullSize(this.elements.pausePanel);
        this.elements.pausePanel.active = false;

        this.createSprite('Background', this.elements.pausePanel, UIConfig.overlayColor,
            GameSettings.canvasWidth, GameSettings.canvasHeight);

        const title = this.createLabel('PauseTitle', this.elements.pausePanel, '已暂停', 48, UIConfig.whiteColor);
        title.node.setPosition(0, 100);

        const tip = this.createLabel('PauseTip', this.elements.pausePanel, '点击继续游戏', 20, UIConfig.lightGrayColor);
        tip.node.setPosition(0, 40);

        const resumeBtn = this.createButton(
            'ResumeButton', this.elements.pausePanel, '继续游戏', 200, 60,
            this.onResumeGame, () => this.pausePanelSession
        );
        resumeBtn.setPosition(0, -40);
    }

    // ===== 面板显示/隐藏（带会话记录） =====

    showStartPanel(session: number): void {
        this.startPanelSession = session;
        if (this.elements.startPanel) {
            this.elements.startPanel.active = true;
        }
        if (this.elements.gameOverPanel) {
            this.elements.gameOverPanel.active = false;
        }
        if (this.elements.pausePanel) {
            this.elements.pausePanel.active = false;
        }
    }

    hideStartPanel(): void {
        if (this.elements.startPanel) {
            this.elements.startPanel.active = false;
        }
    }

    showPausePanel(session: number): void {
        this.pausePanelSession = session;
        if (this.elements.pausePanel) {
            this.elements.pausePanel.active = true;
        }
        this.hidePowerBar();
    }

    hidePausePanel(): void {
        if (this.elements.pausePanel) {
            this.elements.pausePanel.active = false;
        }
    }

    showGameOverPanel(score: number, bestScore: number, isNewRecord: boolean, session: number): void {
        this.gameOverPanelSession = session;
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

        logger.event('SHOW_GAME_OVER', { score, bestScore, isNewRecord, session });
    }

    hideGameOverPanel(): void {
        if (this.elements.gameOverPanel) {
            this.elements.gameOverPanel.active = false;
        }
    }

    updateScore(score: number): void {
        if (this.elements.scoreLabel) {
            this.elements.scoreLabel.string = score.toString();
        }
    }

    showPowerBar(): void {
        if (this.elements.powerBarBg) {
            this.elements.powerBarBg.active = true;
        }
    }

    hidePowerBar(): void {
        if (this.elements.powerBarBg) {
            this.elements.powerBarBg.active = false;
            if (this.elements.powerBarFill) {
                const fillTransform = this.elements.powerBarFill.getComponent(UITransform);
                if (fillTransform) {
                    fillTransform.setContentSize(0, 16);
                }
                const graphics = this.elements.powerBarFill.getComponent(Graphics);
                if (graphics) {
                    graphics.clear();
                }
            }
        }
    }

    updatePowerBar(ratio: number): void {
        if (this.elements.powerBarFill) {
            const maxWidth = 196;
            const width = maxWidth * ratio;
            const height = 16;

            const fillTransform = this.elements.powerBarFill.getComponent(UITransform);
            if (fillTransform) {
                fillTransform.setContentSize(width, height);
            }

            const graphics = this.elements.powerBarFill.getComponent(Graphics);
            if (graphics) {
                graphics.clear();
                if (width > 0) {
                    graphics.fillColor = UIConfig.successColor;
                    graphics.rect(0, -height / 2, width, height);
                    graphics.fill();
                }
            }
        }
    }
}

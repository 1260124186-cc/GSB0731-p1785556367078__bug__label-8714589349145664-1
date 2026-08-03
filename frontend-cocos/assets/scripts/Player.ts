/**
 * 玩家类
 * Player Class
 *
 * 状态机与物理模型与 Web 版保持一致：
 * - IDLE / CHARGING / JUMPING / FALLING / LANDED / DEAD
 * - 固定向上初速度 jumpSpeed，水平速度由蓄力决定
 * - 落地采用「穿过平台顶面那一刻」的扫描式判定，并带有水平容差
 */

import { Node } from 'cc';
import { PlayerConfig, PlatformConfig, GameSettings } from './GameConfig';
import { Platform } from './Platform';
import { createLogger, LogModule } from './Logger';

const logger = createLogger(LogModule.PLAYER);

enum LandingState {
    PENDING,
    CAN_LAND,
    MISSED
}

export enum PlayerState {
    IDLE = 'idle',
    CHARGING = 'charging',
    JUMPING = 'jumping',
    FALLING = 'falling',
    LANDED = 'landed',
    DEAD = 'dead'
}

export class Player {
    public node: Node;
    public x: number;
    public y: number;
    public vx: number = 0;
    public vy: number = 0;
    public readonly width: number = PlayerConfig.width;
    public readonly height: number = PlayerConfig.height;
    public power: number = 0;
    public state: PlayerState = PlayerState.IDLE;

    private landingState: LandingState = LandingState.PENDING;
    private hasCrossedPlatformLevel: boolean = false;
    private prevBottom: number;
    private prevX: number;
    private originalScaleY: number = 1;
    private landRecoverTimer: number = 0;

    public chargeDuration: number = 0;
    private chargeStartTime: number = 0;
    public lastJumpPower: number = 0;
    public lastJumpVx: number = 0;
    public lastJumpVy: number = 0;
    public landingResult: { x: number; ok: boolean; overlap: string } | null = null;

    constructor(node: Node, x: number, y: number) {
        this.node = node;
        this.x = x;
        this.y = y;
        this.prevBottom = this.bottom;
        this.prevX = x;
        logger.debug(`Player instance created at (${x.toFixed(0)}, ${y.toFixed(0)})`);
    }

    get left(): number { return this.x - this.width / 2; }
    get right(): number { return this.x + this.width / 2; }
    get bottom(): number { return this.y - this.height / 2; }
    get top(): number { return this.y + this.height / 2; }
    get centerX(): number { return this.x; }

    /**
     * 开始蓄力
     */
    startCharging(): boolean {
        if (this.state !== PlayerState.IDLE && this.state !== PlayerState.LANDED) return false;
        this.state = PlayerState.CHARGING;
        this.power = 0;
        this.originalScaleY = this.node.scale.y;
        this.chargeStartTime = performance.now();
        this.node.setScale(1, this.originalScaleY, 1);
        return true;
    }

    /**
     * 取消蓄力（暂停、失焦等情况）
     */
    cancelCharging(): void {
        if (this.state !== PlayerState.CHARGING) return;
        this.state = PlayerState.IDLE;
        this.power = 0;
        this.node.setScale(1, this.originalScaleY, 1);
    }

    /**
     * 更新蓄力（与 Web 同口径：power 从 0 累积到 maxPower）
     */
    updateCharging(deltaTime: number): number {
        if (this.state !== PlayerState.CHARGING) return 0;

        this.power = Math.min(this.power + PlayerConfig.chargeSpeed * deltaTime, PlayerConfig.maxPower);

        const powerRatio = PlayerConfig.maxPower > 0 ? this.power / PlayerConfig.maxPower : 0;
        const squashRatio = powerRatio * PlayerConfig.squashFactor;
        const newScaleY = this.originalScaleY * (1 - squashRatio);
        this.node.setScale(1 + squashRatio * 0.3, newScaleY, 1);

        return powerRatio;
    }

    /**
     * 释放跳跃（与 Web 同口径：effectivePower = max(power, minPower)）
     */
    jump(): boolean {
        if (this.state !== PlayerState.CHARGING) return false;

        const effectivePower = Math.max(this.power, PlayerConfig.minPower);

        this.vx = effectivePower * PlayerConfig.jumpMultiplier;
        this.vy = PlayerConfig.jumpSpeed;

        this.lastJumpPower = effectivePower;
        this.lastJumpVx = this.vx;
        this.lastJumpVy = this.vy;
        this.chargeDuration = (performance.now() - this.chargeStartTime) / 1000;
        this.landingResult = null;

        this.state = PlayerState.JUMPING;
        this.landingState = LandingState.PENDING;
        this.hasCrossedPlatformLevel = false;

        this.node.setScale(1, this.originalScaleY, 1);
        this.power = 0;

        logger.event('JUMP', {
            power: effectivePower.toFixed(2),
            vx: this.vx.toFixed(2),
            vy: this.vy.toFixed(2)
        });
        return true;
    }

    /**
     * 更新物理（Y 轴向上为正）
     */
    updateJumpPhysics(deltaTime: number): void {
        if (this.state !== PlayerState.JUMPING && this.state !== PlayerState.FALLING) return;

        this.prevBottom = this.bottom;
        this.prevX = this.x;

        this.vy += PlayerConfig.gravity * deltaTime;
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;

        const euler = this.node.eulerAngles;
        this.node.setRotationFromEuler(0, 0, euler.z - 360 * deltaTime);

        if (this.state === PlayerState.JUMPING && this.vy < 0) {
            this.state = PlayerState.FALLING;
        }
    }

    /**
     * 每帧更新（用于落地恢复计时等）
     */
    update(deltaTime: number): void {
        if (this.state === PlayerState.LANDED && this.landRecoverTimer > 0) {
            this.landRecoverTimer -= deltaTime;
            if (this.landRecoverTimer <= 0) {
                this.landRecoverTimer = 0;
                this.node.setScale(1, this.originalScaleY, 1);
                this.state = PlayerState.IDLE;
            }
        }
    }

    /**
     * 落地处理
     */
    land(platform: Platform): void {
        const platformTop = platform.y + PlatformConfig.height / 2;
        this.y = platformTop + this.height / 2;
        this.prevBottom = this.bottom;
        this.prevX = this.x;
        this.vx = 0;
        this.vy = 0;
        this.state = PlayerState.LANDED;
        this.landRecoverTimer = PlayerConfig.landRecoverTime;

        this.landingState = LandingState.PENDING;
        this.hasCrossedPlatformLevel = false;
        this.node.setRotationFromEuler(0, 0, 0);
        this.node.setScale(1, this.originalScaleY * PlayerConfig.landSquash, 1);

        logger.event('LAND', {
            platformX: platform.x.toFixed(0),
            playerX: this.x.toFixed(0)
        });
    }

    /**
     * 扫描式 + 真实重叠落地检测，与 Web 版同口径：
     * 1. 在玩家底部穿过平台顶面时插值计算穿越点 X
     * 2. 计算玩家身体与平台的水平重叠量
     * 3. 重叠量 >= 玩家宽度 * minOverlapRatio 才算成功
     * 4. 平台边缘有 edgeGrace 像素宽容
     */
    canLandOn(platform: Platform): boolean {
        if (this.landingState === LandingState.MISSED) return false;
        if (this.landingState === LandingState.CAN_LAND) return true;

        if (this.vy >= 0) return false;

        const platformTop = platform.y + PlatformConfig.height / 2;
        const playerBottom = this.bottom;
        const grace = GameSettings.landingEdgeGrace;
        const minRatio = GameSettings.landingMinOverlapRatio;

        const crossed = this.prevBottom > platformTop && playerBottom <= platformTop;

        if (!crossed && playerBottom > platformTop) return false;

        if (!this.hasCrossedPlatformLevel) {
            this.hasCrossedPlatformLevel = true;

            let testX = this.x;
            const deltaY = this.prevBottom - playerBottom;
            if (crossed && deltaY > 0) {
                const t = (this.prevBottom - platformTop) / deltaY;
                const clampedT = Math.max(0, Math.min(1, t));
                testX = this.prevX + (this.x - this.prevX) * clampedT;
            }

            const pLeft = platform.left - grace;
            const pRight = platform.right + grace;
            const playerLeft = testX - this.width / 2;
            const playerRight = testX + this.width / 2;

            const overlapLeft = Math.max(playerLeft, pLeft);
            const overlapRight = Math.min(playerRight, pRight);
            const overlap = Math.max(0, overlapRight - overlapLeft);
            const minOverlap = this.width * minRatio;

            if (overlap >= minOverlap) {
                this.landingState = LandingState.CAN_LAND;
                this.landingResult = { x: testX, ok: true, overlap: overlap.toFixed(1) };
                logger.debug(`Landing approved: x=${testX.toFixed(0)}, overlap=${overlap.toFixed(1)}/${minOverlap.toFixed(1)}`);
                return true;
            } else {
                this.landingState = LandingState.MISSED;
                this.landingResult = { x: testX, ok: false, overlap: overlap.toFixed(1) };
                logger.debug(`Landing denied: x=${testX.toFixed(0)}, overlap=${overlap.toFixed(1)}/${minOverlap.toFixed(1)}`);
                return false;
            }
        }
        return false;
    }

    isFallen(): boolean {
        return this.y < -100;
    }

    updateDisplayPosition(cameraX: number, canvasOffsetY: number): void {
        this.node.setPosition(this.x - cameraX, this.y - canvasOffsetY);
    }

    getDebugInfo(): Record<string, string> {
        return {
            state: this.state,
            x: this.x.toFixed(1),
            y: this.y.toFixed(1),
            vx: this.vx.toFixed(1),
            vy: this.vy.toFixed(1),
            power: this.power.toFixed(1),
            chargeDur: this.chargeDuration ? this.chargeDuration.toFixed(3) + 's' : '-'
        };
    }

    destroy(): void {
        if (this.node && this.node.isValid) {
            this.node.destroy();
        }
    }
}

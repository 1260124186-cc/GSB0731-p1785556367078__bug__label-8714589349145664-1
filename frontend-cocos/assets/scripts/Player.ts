/**
 * 玩家类
 * Player Class
 *
 * @author Jump Game Team
 * @description 管理玩家数据、状态和显示
 */

import { Node, Vec3 } from 'cc';
import { PlayerConfig, PlatformConfig, GameSettings } from './GameConfig';
import { Platform } from './Platform';
import { createLogger, LogModule } from './Logger';

// 创建日志器
const logger = createLogger(LogModule.PLAYER);

/**
 * 碰撞检测状态
 */
enum LandingState {
    /** 还在空中，未到达平台高度 */
    IN_AIR,
    /** 已经判定为可以落地 */
    CAN_LAND,
    /** 已经判定为错过平台（掉落） */
    MISSED
}

/**
 * 玩家数据类
 */
export class Player {
    /** 玩家节点 */
    public node: Node;
    /** 玩家X坐标（世界坐标） */
    public x: number;
    /** 玩家Y坐标（世界坐标） */
    public y: number;
    /** X方向速度 */
    public vx: number = 0;
    /** Y方向速度 */
    public vy: number = 0;
    /** 玩家宽度 */
    public readonly width: number = PlayerConfig.width;
    /** 玩家高度 */
    public readonly height: number = PlayerConfig.height;
    /** 蓄力值 */
    public power: number = 0;
    /** 是否正在跳跃 */
    public isJumping: boolean = false;
    /** 原始Y轴缩放（蓄力压缩恢复用） */
    public originalScaleY: number = 1;
    /** 落地状态 */
    private landingState: LandingState = LandingState.IN_AIR;
    /** 记录穿过平台高度时是否在平台范围内 */
    private wasInPlatformRangeAtCrossing: boolean = false;
    /** 是否已经检测过平台高度穿越 */
    private hasCrossedPlatformLevel: boolean = false;

    /**
     * 构造函数
     * @param node 玩家节点
     * @param x X坐标
     * @param y Y坐标
     */
    constructor(node: Node, x: number, y: number) {
        this.node = node;
        this.x = x;
        this.y = y;
        logger.debug(`Player instance created at (${x.toFixed(0)}, ${y.toFixed(0)})`);
    }

    /**
     * 获取玩家左边缘X坐标
     */
    get left(): number {
        return this.x - this.width / 2;
    }

    /**
     * 获取玩家右边缘X坐标
     */
    get right(): number {
        return this.x + this.width / 2;
    }

    /**
     * 获取玩家底部Y坐标
     */
    get bottom(): number {
        return this.y - this.height / 2;
    }

    /**
     * 获取玩家顶部Y坐标
     */
    get top(): number {
        return this.y + this.height / 2;
    }

    /**
     * 获取玩家中心X坐标
     */
    get centerX(): number {
        return this.x;
    }

    /**
     * 更新蓄力状态
     * @param deltaTime 时间增量
     * @returns 当前蓄力比例 (0-1)
     */
    updateCharging(deltaTime: number): number {
        const maxPower = PlayerConfig.maxPower;
        const previousPower = this.power;
        this.power = Math.min(this.power + PlayerConfig.chargeSpeed * deltaTime, maxPower);

        // 计算压缩效果
        const powerRatio = this.power / maxPower;
        const squashRatio = powerRatio * 0.3;
        const newScaleY = this.originalScaleY * (1 - squashRatio);
        this.node.setScale(1 + squashRatio * 0.3, newScaleY, 1);

        // 每达到25%记录一次日志
        const prevPercent = Math.floor((previousPower / maxPower) * 4);
        const currPercent = Math.floor(powerRatio * 4);
        if (currPercent > prevPercent) {
            logger.debug(`Charging: ${(powerRatio * 100).toFixed(0)}%`);
        }

        return powerRatio;
    }

    /**
     * 取消蓄力（未起跳，直接归位）
     * 用于触摸取消（系统打断）、暂停等场景，避免蓄力状态与压缩效果残留
     */
    cancelCharging(): void {
        this.power = 0;
        // 恢复缩放到原始状态
        this.node.setScale(1, this.originalScaleY, 1);
        logger.debug('Charging cancelled');
    }

    /**
     * 开始跳跃
     */
    jump(): void {
        // 统一的蓄力→起跳曲线（与 Web 同构）：距离随蓄力比例线性、弧高固定
        const chargeRatio = Math.min(Math.max(this.power / PlayerConfig.maxPower, 0), 1);
        const effRatio = Math.max(chargeRatio, PlayerConfig.minChargeRatio);

        // 水平速度随蓄力比例线性增长；垂直速度固定（弧高恒定）
        this.vx = effRatio * PlayerConfig.maxJumpDistanceSpeed;
        this.vy = PlayerConfig.jumpSpeed;
        this.isJumping = true;

        // 重置落地检测状态
        this.landingState = LandingState.IN_AIR;
        this.wasInPlatformRangeAtCrossing = false;
        this.hasCrossedPlatformLevel = false;

        logger.event('JUMP', {
            ratio: effRatio.toFixed(2),
            vx: this.vx.toFixed(2),
            vy: this.vy.toFixed(2)
        });

        // 恢复缩放
        this.node.setScale(1, this.originalScaleY, 1);
        this.power = 0;
    }

    /**
     * 更新跳跃物理
     * @param deltaTime 时间增量
     */
    updateJumpPhysics(deltaTime: number): void {
        // 应用重力
        this.vy += PlayerConfig.gravity * deltaTime;

        // 更新位置
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;

        // 旋转效果
        const rotation = this.node.eulerAngles;
        this.node.setRotationFromEuler(0, 0, rotation.z - 360 * deltaTime);
    }

    /**
     * 落地处理
     * @param platform 落地的平台
     */
    land(platform: Platform): void {
        const platformTop = platform.y + PlatformConfig.height / 2;
        this.y = platformTop + this.height / 2;
        this.vx = 0;
        this.vy = 0;
        this.isJumping = false;
        this.landingState = LandingState.IN_AIR;
        this.hasCrossedPlatformLevel = false;
        this.wasInPlatformRangeAtCrossing = false;
        this.node.setRotationFromEuler(0, 0, 0);

        logger.event('LAND', {
            platformX: platform.x.toFixed(0),
            platformWidth: platform.width.toFixed(0),
            playerX: this.x.toFixed(0)
        });
    }

    /**
     * 检测是否可以落在平台上
     *
     * 核心逻辑：
     * 1. 只在玩家下落过程中检测
     * 2. 当玩家底部首次到达或穿过平台顶部高度时，检查水平位置
     * 3. 如果此时水平位置在平台范围内，允许落地
     * 4. 如果此时水平位置不在平台范围内，标记为错过，永不允许落地
     *
     * @param platform 目标平台
     * @returns 是否可以落地
     */
    canLandOn(platform: Platform): boolean {
        // 如果已经判定为错过，直接返回false
        if (this.landingState === LandingState.MISSED) {
            return false;
        }

        // 如果已经判定为可以落地，返回true
        if (this.landingState === LandingState.CAN_LAND) {
            return true;
        }

        // 只有下落时才检测（vy < 0 表示向下运动）
        if (this.vy > 0) {
            return false;
        }

        const platformTop = platform.y + PlatformConfig.height / 2;
        const playerBottom = this.bottom;

        // 检查玩家底部是否已经到达或低于平台顶部
        if (playerBottom <= platformTop) {
            // 首次到达平台高度，进行关键判定
            if (!this.hasCrossedPlatformLevel) {
                this.hasCrossedPlatformLevel = true;

                // 使用「水平重叠比例」判定是否在平台上，口径与 Web 版一致：
                // 玩家与平台的水平重叠达到玩家宽度的 landingOverlapRatio 即算落地
                const overlapLeft = Math.max(this.left, platform.left);
                const overlapRight = Math.min(this.right, platform.right);
                const overlap = overlapRight - overlapLeft;
                const isInRange = overlap >= this.width * GameSettings.landingOverlapRatio;

                if (isInRange) {
                    // 在平台范围内，可以落地
                    this.landingState = LandingState.CAN_LAND;
                    this.wasInPlatformRangeAtCrossing = true;
                    logger.debug(`Landing approved: playerX=${this.centerX.toFixed(0)}, overlap=${overlap.toFixed(0)}, range=[${platform.left.toFixed(0)}, ${platform.right.toFixed(0)}]`);
                    return true;
                } else {
                    // 不在平台范围内，标记为错过
                    this.landingState = LandingState.MISSED;
                    this.wasInPlatformRangeAtCrossing = false;
                    logger.debug(`Landing denied (missed): playerX=${this.centerX.toFixed(0)}, overlap=${overlap.toFixed(0)}, range=[${platform.left.toFixed(0)}, ${platform.right.toFixed(0)}]`);
                    return false;
                }
            }
        }

        return false;
    }

    /**
     * 检测是否掉落出屏幕
     * @returns 是否掉落
     */
    isFallen(): boolean {
        const fallen = this.y < 0;
        if (fallen) {
            logger.warning(`Player fallen! Position: (${this.x.toFixed(0)}, ${this.y.toFixed(0)}), Velocity: (${this.vx.toFixed(0)}, ${this.vy.toFixed(0)})`);
        }
        return fallen;
    }

    /**
     * 更新显示位置（根据相机偏移）
     * @param cameraX 相机X坐标
     * @param canvasOffsetY 画布Y偏移
     */
    updateDisplayPosition(cameraX: number, canvasOffsetY: number): void {
        this.node.setPosition(this.x - cameraX, this.y - canvasOffsetY);
    }

    /**
     * 重置蓄力状态
     */
    resetCharging(): void {
        this.power = 0;
        this.originalScaleY = this.node.scale.y;
        logger.debug('Charging reset');
    }

    /**
     * 销毁玩家
     */
    destroy(): void {
        if (this.node && this.node.isValid) {
            this.node.destroy();
            logger.debug('Player destroyed');
        }
    }
}

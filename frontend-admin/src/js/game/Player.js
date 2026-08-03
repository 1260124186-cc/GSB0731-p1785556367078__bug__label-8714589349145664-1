/**
 * Player 玩家类
 * 管理玩家角色的状态和绘制
 */

import { GameConfig } from '../config.js';
import { clamp, lerp, easeOutQuad } from '../utils/helpers.js';

// 玩家状态枚举
export const PlayerState = {
    IDLE: 'idle',
    CHARGING: 'charging',
    JUMPING: 'jumping',
    FALLING: 'falling',
    LANDED: 'landed',
    DEAD: 'dead'
};

// 落地检测状态枚举
export const LandingCheckState = {
    PENDING: 'pending',     // 还未到达平台高度
    CAN_LAND: 'can_land',   // 可以落地
    MISSED: 'missed'        // 已错过平台
};

export class Player {
    /**
     * @param {number} x X坐标
     * @param {number} y Y坐标（脚底位置）
     */
    constructor(x, y) {
        // 位置（脚底中心点）
        this.x = x;
        this.y = y;

        // 尺寸
        this.width = GameConfig.player.width;
        this.height = GameConfig.player.height;

        // 速度
        this.velocityX = 0;
        this.velocityY = 0;

        // 状态
        this.state = PlayerState.IDLE;

        // 落地检测状态
        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;

        // 蓄力相关
        this.power = 0;
        this.maxPower = GameConfig.power.maxPower;
        this.chargeSpeed = GameConfig.power.chargeSpeed;

        // 视觉效果
        this.squash = 1; // 压缩比例（1为正常，<1为压缩）
        this.rotation = 0; // 旋转角度
        this.scale = 1; // 缩放

        // 样式
        this.color = GameConfig.player.color;
        this.borderColor = GameConfig.player.borderColor;
        this.eyeColor = GameConfig.player.eyeColor;
        this.pupilColor = GameConfig.player.pupilColor;

        // 阴影
        this.shadowColor = GameConfig.player.shadowColor;
        this.shadowBlur = GameConfig.player.shadowBlur;
        this.shadowOffsetY = GameConfig.player.shadowOffsetY;

        // 动画时间
        this.animationTime = 0;

        // 落地压缩恢复计时器（秒），由游戏循环驱动，避免 setTimeout 在重开/销毁后污染新局
        this.landRecoverTimer = 0;
    }

    /**
     * 获取头部Y坐标
     * @returns {number}
     */
    get top() {
        return this.y - this.height * this.squash;
    }

    /**
     * 获取左边界
     * @returns {number}
     */
    get left() {
        return this.x - this.width / 2;
    }

    /**
     * 获取右边界
     * @returns {number}
     */
    get right() {
        return this.x + this.width / 2;
    }

    /**
     * 获取底部Y坐标
     * @returns {number}
     */
    get bottom() {
        return this.y;
    }

    /**
     * 获取中心Y坐标
     * @returns {number}
     */
    get centerY() {
        return this.y - (this.height * this.squash) / 2;
    }

    /**
     * 开始蓄力
     */
    startCharging() {
        if (this.state !== PlayerState.IDLE && this.state !== PlayerState.LANDED) return;

        this.state = PlayerState.CHARGING;
        this.power = 0;
    }

    /**
     * 更新蓄力
     * @param {number} deltaTime 时间增量（秒）
     */
    updateCharging(deltaTime) {
        if (this.state !== PlayerState.CHARGING) return;

        this.power = clamp(this.power + this.chargeSpeed * deltaTime, 0, this.maxPower);

        // 蓄力压缩效果
        const powerRatio = this.power / this.maxPower;
        this.squash = 1 - powerRatio * GameConfig.player.squashFactor;
    }

    /**
     * 中止蓄力（移出画布 / 触摸取消 / 失焦），回到静止状态，不起跳
     */
    cancelCharging() {
        if (this.state !== PlayerState.CHARGING) return;
        this.state = PlayerState.IDLE;
        this.power = 0;
        this.squash = 1;
    }

    /**
     * 释放跳跃
     */
    jump() {
        if (this.state !== PlayerState.CHARGING) return;

        this.state = PlayerState.JUMPING;

        // 重置落地检测状态
        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;

        // 根据蓄力计算跳跃速度
        const minPower = GameConfig.power.minPower;
        const effectivePower = Math.max(this.power, minPower);

        // 水平速度
        this.velocityX = effectivePower * GameConfig.power.jumpMultiplier;

        // 垂直速度（负值向上）
        this.velocityY = -GameConfig.physics.jumpSpeed;

        // 重置视觉效果
        this.squash = 1;
        this.power = 0;

        console.log(`[Player] Jump started: vx=${this.velocityX.toFixed(2)}, vy=${this.velocityY.toFixed(2)}`);
    }

    /**
     * 更新物理
     * @param {number} deltaTime 时间增量（秒）
     * @param {number} groundY 地面Y坐标
     */
    updatePhysics(deltaTime, groundY) {
        if (this.state !== PlayerState.JUMPING && this.state !== PlayerState.FALLING) return;

        // 重力加速度
        this.velocityY += GameConfig.physics.gravity * deltaTime;

        // 更新位置
        this.x += this.velocityX * deltaTime;
        this.y += this.velocityY * deltaTime;

        // 跳跃时旋转效果
        if (this.state === PlayerState.JUMPING || this.state === PlayerState.FALLING) {
            this.rotation += deltaTime * 5;
        }

        // 检测是否开始下落
        if (this.state === PlayerState.JUMPING && this.velocityY > 0) {
            this.state = PlayerState.FALLING;
        }
    }

    /**
     * 检查是否可以落在指定平台上
     * 核心逻辑：只在首次到达平台高度时判定，之后状态不可逆
     * @param {Platform} platform 目标平台
     * @returns {boolean} 是否可以落地
     */
    canLandOnPlatform(platform) {
        // 如果已经判定为错过，直接返回false
        if (this.landingCheckState === LandingCheckState.MISSED) {
            return false;
        }

        // 如果已经判定为可以落地，返回true
        if (this.landingCheckState === LandingCheckState.CAN_LAND) {
            return true;
        }

        // 只有下落时才检测
        if (this.velocityY <= 0) {
            return false;
        }

        // 检查玩家底部是否已经到达或超过平台顶部
        if (this.bottom >= platform.top) {
            // 首次到达平台高度，进行关键判定
            if (!this.hasReachedPlatformLevel) {
                this.hasReachedPlatformLevel = true;

                // 检查当前水平位置是否在平台范围内
                const isInRange = this.x >= platform.left && this.x <= platform.right;

                if (isInRange) {
                    // 在平台范围内，可以落地
                    this.landingCheckState = LandingCheckState.CAN_LAND;
                    console.log(`[Player] Landing approved: x=${this.x.toFixed(0)}, platform=[${platform.left.toFixed(0)}, ${platform.right.toFixed(0)}]`);
                    return true;
                } else {
                    // 不在平台范围内，标记为错过
                    this.landingCheckState = LandingCheckState.MISSED;
                    console.log(`[Player] Landing denied (missed): x=${this.x.toFixed(0)}, platform=[${platform.left.toFixed(0)}, ${platform.right.toFixed(0)}]`);
                    return false;
                }
            }
        }

        return false;
    }

    /**
     * 落地
     * @param {number} groundY 落地Y坐标
     */
    land(groundY) {
        this.y = groundY;
        this.velocityX = 0;
        this.velocityY = 0;
        this.state = PlayerState.LANDED;
        this.rotation = 0;

        // 重置落地检测状态
        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;

        console.log(`[Player] Landed at y=${groundY.toFixed(0)}`);

        // 落地压缩效果，恢复由游戏循环驱动（见 updateLandRecover），避免游离的 setTimeout
        this.squash = 0.8;
        this.landRecoverTimer = 0.15;
    }

    /**
     * 更新落地压缩恢复（由游戏循环调用）
     * @param {number} deltaTime 时间增量（秒）
     */
    updateLandRecover(deltaTime) {
        if (this.state !== PlayerState.LANDED) return;

        this.landRecoverTimer -= deltaTime;
        if (this.landRecoverTimer <= 0) {
            this.landRecoverTimer = 0;
            this.squash = 1;
            this.state = PlayerState.IDLE;
        }
    }

    /**
     * 死亡
     */
    die() {
        this.state = PlayerState.DEAD;
        console.log(`[Player] Died at position (${this.x.toFixed(0)}, ${this.y.toFixed(0)})`);
    }

    /**
     * 重置玩家
     * @param {number} x X坐标
     * @param {number} y Y坐标
     */
    reset(x, y) {
        this.x = x;
        this.y = y;
        this.velocityX = 0;
        this.velocityY = 0;
        this.state = PlayerState.IDLE;
        this.power = 0;
        this.squash = 1;
        this.rotation = 0;
        this.scale = 1;
        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;
        this.landRecoverTimer = 0;
    }

    /**
     * 获取蓄力百分比
     * @returns {number}
     */
    getPowerPercent() {
        return (this.power / this.maxPower) * 100;
    }

    /**
     * 绘制玩家
     * @param {CanvasRenderingContext2D} ctx Canvas 上下文
     * @param {number} offsetX 相机偏移X
     */
    draw(ctx, offsetX = 0) {
        const drawX = this.x - offsetX;
        const drawY = this.y;
        const squashedHeight = this.height * this.squash;

        ctx.save();

        // 移动到玩家中心点并旋转
        ctx.translate(drawX, drawY - squashedHeight / 2);
        ctx.rotate(this.rotation);
        ctx.scale(this.scale, this.scale);

        // 绘制阴影
        ctx.shadowColor = this.shadowColor;
        ctx.shadowBlur = this.shadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = this.shadowOffsetY;

        // 绘制身体（圆角矩形）
        const bodyWidth = this.width;
        const bodyHeight = squashedHeight;
        const cornerRadius = 8;

        ctx.fillStyle = this.color;
        this._drawRoundedRect(ctx, -bodyWidth / 2, -bodyHeight / 2, bodyWidth, bodyHeight, cornerRadius);
        ctx.fill();

        // 清除阴影
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        // 绘制边框
        ctx.strokeStyle = this.borderColor;
        ctx.lineWidth = 2;
        this._drawRoundedRect(ctx, -bodyWidth / 2, -bodyHeight / 2, bodyWidth, bodyHeight, cornerRadius);
        ctx.stroke();

        // 绘制眼睛
        const eyeY = -bodyHeight / 4;
        const eyeRadius = 5;
        const eyeSpacing = 8;

        // 左眼
        ctx.fillStyle = this.eyeColor;
        ctx.beginPath();
        ctx.arc(-eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        // 右眼
        ctx.beginPath();
        ctx.arc(eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        // 眼珠
        const pupilRadius = 2;
        const pupilOffsetX = this.velocityX > 0 ? 1 : (this.velocityX < 0 ? -1 : 0);

        ctx.fillStyle = this.pupilColor;
        ctx.beginPath();
        ctx.arc(-eyeSpacing + pupilOffsetX, eyeY, pupilRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(eyeSpacing + pupilOffsetX, eyeY, pupilRadius, 0, Math.PI * 2);
        ctx.fill();

        // 绘制笑脸（状态为IDLE或LANDED时）
        if (this.state === PlayerState.IDLE || this.state === PlayerState.LANDED) {
            ctx.strokeStyle = this.pupilColor;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, bodyHeight / 8, 6, 0.1 * Math.PI, 0.9 * Math.PI);
            ctx.stroke();
        }

        // 蓄力时绘制汗珠效果
        if (this.state === PlayerState.CHARGING && this.power > this.maxPower * 0.5) {
            ctx.fillStyle = 'rgba(64, 158, 255, 0.6)';
            ctx.beginPath();
            ctx.arc(bodyWidth / 2 + 4, -bodyHeight / 4, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    /**
     * 绘制圆角矩形
     * @private
     */
    _drawRoundedRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    /**
     * 获取玩家边界框
     * @returns {Object}
     */
    getBounds() {
        return {
            x: this.left,
            y: this.top,
            width: this.width,
            height: this.height * this.squash
        };
    }
}

export default Player;

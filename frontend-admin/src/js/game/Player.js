/**
 * Player 玩家类
 * 管理玩家角色的状态和绘制
 */

import { GameConfig } from '../config.js';
import { clamp } from '../utils/helpers.js';

export const PlayerState = {
    IDLE: 'idle',
    CHARGING: 'charging',
    JUMPING: 'jumping',
    FALLING: 'falling',
    LANDED: 'landed',
    DEAD: 'dead'
};

const LandingCheckState = {
    PENDING: 'pending',
    CAN_LAND: 'can_land',
    MISSED: 'missed'
};

export class Player {
    /**
     * @param {number} x X坐标（中心点）
     * @param {number} y Y坐标（脚底位置）
     */
    constructor(x, y) {
        this._x = x;
        this._y = y;

        this.width = GameConfig.player.width;
        this.height = GameConfig.player.height;

        this.velocityX = 0;
        this.velocityY = 0;

        this.state = PlayerState.IDLE;

        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;
        this.prevBottom = y;
        this.prevX = x;

        this.power = 0;
        this.maxPower = GameConfig.power.maxPower;
        this.chargeSpeed = GameConfig.power.chargeSpeed;

        this.squash = 1;
        this.rotation = 0;
        this.scale = 1;

        this.landRecoverTimer = 0;

        this.color = GameConfig.player.color;
        this.borderColor = GameConfig.player.borderColor;
        this.eyeColor = GameConfig.player.eyeColor;
        this.pupilColor = GameConfig.player.pupilColor;
        this.shadowColor = GameConfig.player.shadowColor;
        this.shadowBlur = GameConfig.player.shadowBlur;
        this.shadowOffsetY = GameConfig.player.shadowOffsetY;

        this.chargeStartTime = 0;
        this.lastJumpPower = 0;
        this.lastJumpVx = 0;
        this.lastJumpVy = 0;
        this.landingResult = null;
    }

    get x() { return this._x; }
    set x(v) { this._x = v; }

    get y() { return this._y; }
    set y(v) {
        this.prevBottom = this._y;
        this._y = v;
    }

    get top() { return this._y - this.height * this.squash; }
    get left() { return this._x - this.width / 2; }
    get right() { return this._x + this.width / 2; }
    get bottom() { return this._y; }
    get centerY() { return this._y - (this.height * this.squash) / 2; }

    refreshSize() {
        this.width = GameConfig.player.width;
        this.height = GameConfig.player.height;
        this.maxPower = GameConfig.power.maxPower;
        this.chargeSpeed = GameConfig.power.chargeSpeed;
    }

    startCharging() {
        if (this.state !== PlayerState.IDLE && this.state !== PlayerState.LANDED) return false;
        this.state = PlayerState.CHARGING;
        this.power = 0;
        this.squash = 1;
        this.chargeStartTime = performance.now();
        return true;
    }

    cancelCharging() {
        if (this.state !== PlayerState.CHARGING) return;
        this.state = PlayerState.IDLE;
        this.power = 0;
        this.squash = 1;
    }

    updateCharging(deltaTime) {
        if (this.state !== PlayerState.CHARGING) return;
        this.power = clamp(this.power + this.chargeSpeed * deltaTime, 0, this.maxPower);
        const powerRatio = this.power / this.maxPower;
        this.squash = 1 - powerRatio * GameConfig.player.squashFactor;
    }

    jump() {
        if (this.state !== PlayerState.CHARGING) return false;

        this.state = PlayerState.JUMPING;
        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;

        const minPower = GameConfig.power.minPower;
        const effectivePower = Math.max(this.power, minPower);

        this.velocityX = effectivePower * GameConfig.power.jumpMultiplier;
        this.velocityY = -GameConfig.physics.jumpSpeed;

        this.lastJumpPower = effectivePower;
        this.lastJumpVx = this.velocityX;
        this.lastJumpVy = this.velocityY;
        this.chargeDuration = (performance.now() - this.chargeStartTime) / 1000;
        this.landingResult = null;

        this.squash = 1;
        this.power = 0;

        return true;
    }

    updatePhysics(deltaTime, groundY) {
        if (this.state !== PlayerState.JUMPING && this.state !== PlayerState.FALLING) return;

        this.prevBottom = this._y;
        this.prevX = this._x;

        this.velocityY += GameConfig.physics.gravity * deltaTime;
        this._x += this.velocityX * deltaTime;
        this._y += this.velocityY * deltaTime;

        if (this.state === PlayerState.JUMPING || this.state === PlayerState.FALLING) {
            this.rotation += deltaTime * 5;
        }

        if (this.state === PlayerState.JUMPING && this.velocityY > 0) {
            this.state = PlayerState.FALLING;
        }
    }

    /**
     * 落地检测（扫描式 + 真实重叠）：
     * 1. 记录上一帧 prevX/prevBottom，检测本帧是否穿过平台顶面
     * 2. 在穿越点插值计算玩家中心 X
     * 3. 计算玩家身体 [left,right] 与平台 [left,right] 的重叠量
     * 4. 重叠量 >= 玩家宽度 * minOverlapRatio 才算成功
     * 5. 平台边缘有 edgeGrace 像素的宽容
     */
    canLandOnPlatform(platform) {
        if (this.landingCheckState === LandingCheckState.MISSED) return false;
        if (this.landingCheckState === LandingCheckState.CAN_LAND) return true;
        if (this.velocityY <= 0) return false;

        const pTop = platform.top;
        const crossed = this.prevBottom < pTop && this._y >= pTop;

        if (!crossed && this._y < pTop) return false;

        if (!this.hasReachedPlatformLevel) {
            this.hasReachedPlatformLevel = true;

            let testX = this._x;
            const deltaY = this._y - this.prevBottom;
            if (crossed && deltaY > 0) {
                const t = (pTop - this.prevBottom) / deltaY;
                const clampedT = Math.max(0, Math.min(1, t));
                testX = this.prevX + (this._x - this.prevX) * clampedT;
            }

            const grace = GameConfig.game.landingEdgeGrace;
            const minRatio = GameConfig.game.landingMinOverlapRatio;

            const pLeft = platform.left - grace;
            const pRight = platform.right + grace;
            const playerLeft = testX - this.width / 2;
            const playerRight = testX + this.width / 2;

            const overlapLeft = Math.max(playerLeft, pLeft);
            const overlapRight = Math.min(playerRight, pRight);
            const overlap = Math.max(0, overlapRight - overlapLeft);
            const minOverlap = this.width * minRatio;

            if (overlap >= minOverlap) {
                this.landingCheckState = LandingCheckState.CAN_LAND;
                this.landingResult = { x: testX, platform, ok: true, overlap: overlap.toFixed(1) };
                return true;
            } else {
                this.landingCheckState = LandingCheckState.MISSED;
                this.landingResult = { x: testX, platform, ok: false, overlap: overlap.toFixed(1) };
                return false;
            }
        }
        return false;
    }

    land(groundY) {
        this._y = groundY;
        this.prevBottom = groundY;
        this.prevX = this._x;
        this.velocityX = 0;
        this.velocityY = 0;
        this.state = PlayerState.LANDED;
        this.rotation = 0;
        this.landingCheckState = LandingCheckState.PENDING;
        this.hasReachedPlatformLevel = false;
        this.squash = GameConfig.player.landSquash;
        this.landRecoverTimer = GameConfig.animation.landRecover / 1000;
    }

    update(deltaTime) {
        if (this.state === PlayerState.LANDED && this.landRecoverTimer > 0) {
            this.landRecoverTimer -= deltaTime;
            if (this.landRecoverTimer <= 0) {
                this.landRecoverTimer = 0;
                this.squash = 1;
                this.state = PlayerState.IDLE;
            }
        }
    }

    die() {
        this.state = PlayerState.DEAD;
        this.velocityX = 0;
        this.velocityY = 0;
    }

    reset(x, y) {
        this._x = x;
        this._y = y;
        this.prevBottom = y;
        this.prevX = x;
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
        this.landingResult = null;
    }

    getPowerPercent() {
        return (this.power / this.maxPower) * 100;
    }

    getDebugInfo() {
        return {
            state: this.state,
            x: this._x.toFixed(1),
            y: this._y.toFixed(1),
            vx: this.velocityX.toFixed(1),
            vy: this.velocityY.toFixed(1),
            power: this.power.toFixed(1),
            powerPct: this.getPowerPercent().toFixed(0) + '%',
            lastJumpVx: this.lastJumpVx.toFixed(1),
            lastJumpVy: this.lastJumpVy.toFixed(1),
            chargeDur: this.chargeDuration != null ? this.chargeDuration.toFixed(3) + 's' : '-'
        };
    }

    draw(ctx, offsetX = 0) {
        const drawX = this._x - offsetX;
        const drawY = this._y;
        const squashedHeight = this.height * this.squash;

        ctx.save();
        ctx.translate(drawX, drawY - squashedHeight / 2);
        ctx.rotate(this.rotation);
        ctx.scale(this.scale, this.scale);

        ctx.shadowColor = this.shadowColor;
        ctx.shadowBlur = this.shadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = this.shadowOffsetY;

        const bodyWidth = this.width;
        const bodyHeight = squashedHeight;
        const cornerRadius = 8;

        ctx.fillStyle = this.color;
        this._drawRoundedRect(ctx, -bodyWidth / 2, -bodyHeight / 2, bodyWidth, bodyHeight, cornerRadius);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;

        ctx.strokeStyle = this.borderColor;
        ctx.lineWidth = 2;
        this._drawRoundedRect(ctx, -bodyWidth / 2, -bodyHeight / 2, bodyWidth, bodyHeight, cornerRadius);
        ctx.stroke();

        const eyeY = -bodyHeight / 4;
        const eyeRadius = 5;
        const eyeSpacing = 8;

        ctx.fillStyle = this.eyeColor;
        ctx.beginPath();
        ctx.arc(-eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fill();

        const pupilRadius = 2;
        const pupilOffsetX = this.velocityX > 0 ? 1 : (this.velocityX < 0 ? -1 : 0);

        ctx.fillStyle = this.pupilColor;
        ctx.beginPath();
        ctx.arc(-eyeSpacing + pupilOffsetX, eyeY, pupilRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeSpacing + pupilOffsetX, eyeY, pupilRadius, 0, Math.PI * 2);
        ctx.fill();

        if (this.state === PlayerState.IDLE || this.state === PlayerState.LANDED) {
            ctx.strokeStyle = this.pupilColor;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, bodyHeight / 8, 6, 0.1 * Math.PI, 0.9 * Math.PI);
            ctx.stroke();
        }

        if (this.state === PlayerState.CHARGING && this.power > this.maxPower * 0.5) {
            ctx.fillStyle = 'rgba(64, 158, 255, 0.6)';
            ctx.beginPath();
            ctx.arc(bodyWidth / 2 + 4, -bodyHeight / 4, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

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

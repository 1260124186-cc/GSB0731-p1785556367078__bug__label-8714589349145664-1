/**
 * Platform 平台类
 * 管理游戏中的平台
 */

import { GameConfig } from '../config.js';
import { randomInt } from '../utils/helpers.js';

export class Platform {
    /**
     * @param {number} x X坐标（左边缘）
     * @param {number} y Y坐标（顶部）
     * @param {number} width 宽度
     */
    constructor(x, y, width = null) {
        this.x = x;
        this.y = y;
        this.width = width || randomInt(GameConfig.platform.minWidth, GameConfig.platform.maxWidth);
        this.height = GameConfig.platform.height;

        this.color = GameConfig.platform.color;
        this.borderColor = GameConfig.platform.borderColor;
        this.borderWidth = GameConfig.platform.borderWidth;
        this.cornerRadius = GameConfig.platform.cornerRadius;

        this.shadowColor = GameConfig.platform.shadowColor;
        this.shadowBlur = GameConfig.platform.shadowBlur;
        this.shadowOffsetY = GameConfig.platform.shadowOffsetY;

        this.highlighted = false;
        this.highlightColor = '#79bbff';
    }

    get centerX() { return this.x + this.width / 2; }
    get top() { return this.y; }
    get left() { return this.x; }
    get right() { return this.x + this.width; }
    get bottom() { return this.y + this.height; }

    refreshSize() {
        this.height = GameConfig.platform.height;
        this.cornerRadius = GameConfig.platform.cornerRadius;
    }

    containsPoint(px, py) {
        return px >= this.left && px <= this.right && py >= this.top && py <= this.bottom;
    }

    setHighlighted(highlighted) {
        this.highlighted = highlighted;
    }

    draw(ctx, offsetX = 0) {
        const drawX = this.x - offsetX;

        ctx.save();

        ctx.shadowColor = this.shadowColor;
        ctx.shadowBlur = this.shadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = this.shadowOffsetY;

        ctx.fillStyle = this.highlighted ? this.highlightColor : this.color;
        this._drawRoundedRect(ctx, drawX, this.y, this.width, this.height, this.cornerRadius);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        ctx.strokeStyle = this.borderColor;
        ctx.lineWidth = this.borderWidth;
        this._drawRoundedRect(ctx, drawX, this.y, this.width, this.height, this.cornerRadius);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this._drawRoundedRect(ctx, drawX + 2, this.y + 2, this.width - 4, 4, 2);
        ctx.fill();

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

    move(deltaX, deltaY = 0) {
        this.x += deltaX;
        this.y += deltaY;
    }

    getBounds() {
        return { x: this.x, y: this.y, width: this.width, height: this.height };
    }
}

/**
 * 平台工厂 - 生成下一个平台
 * 间距定义为「当前平台右边缘」到「下一平台左边缘」的距离。
 */
export function createNextPlatform(currentPlatform, groundY) {
    const gap = randomInt(GameConfig.platform.minGap, GameConfig.platform.maxGap);
    const width = randomInt(GameConfig.platform.minWidth, GameConfig.platform.maxWidth);
    const x = currentPlatform.right + gap;
    const y = groundY;
    return new Platform(x, y, width);
}

export default Platform;

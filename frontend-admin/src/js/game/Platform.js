/**
 * Platform 平台类
 * 管理游戏中的平台
 */

import { GameConfig } from '../config.js';
import { randomInt } from '../utils/helpers.js';

export class Platform {
    /**
     * @param {number} x X坐标
     * @param {number} y Y坐标
     * @param {number} width 宽度
     */
    constructor(x, y, width = null) {
        this.x = x;
        this.y = y;
        this.width = width || randomInt(GameConfig.platform.minWidth, GameConfig.platform.maxWidth);
        this.height = GameConfig.platform.height;
        
        // 平台样式
        this.color = GameConfig.platform.color;
        this.borderColor = GameConfig.platform.borderColor;
        this.borderWidth = GameConfig.platform.borderWidth;
        this.cornerRadius = GameConfig.platform.cornerRadius;
        
        // 阴影效果
        this.shadowColor = GameConfig.platform.shadowColor;
        this.shadowBlur = GameConfig.platform.shadowBlur;
        this.shadowOffsetY = GameConfig.platform.shadowOffsetY;
        
        // 高亮效果（用于指示下一个目标平台）
        this.highlighted = false;
        this.highlightColor = '#79bbff';
    }

    /**
     * 获取平台中心X坐标
     * @returns {number}
     */
    get centerX() {
        return this.x + this.width / 2;
    }

    /**
     * 获取平台顶部Y坐标
     * @returns {number}
     */
    get top() {
        return this.y;
    }

    /**
     * 获取平台左边界
     * @returns {number}
     */
    get left() {
        return this.x;
    }

    /**
     * 获取平台右边界
     * @returns {number}
     */
    get right() {
        return this.x + this.width;
    }

    /**
     * 获取平台底部
     * @returns {number}
     */
    get bottom() {
        return this.y + this.height;
    }

    /**
     * 检测点是否在平台上
     * @param {number} px X坐标
     * @param {number} py Y坐标
     * @returns {boolean}
     */
    containsPoint(px, py) {
        return px >= this.left && 
               px <= this.right && 
               py >= this.top && 
               py <= this.bottom;
    }

    /**
     * 检测是否落在平台上（只检测X轴范围）
     * @param {number} x X坐标
     * @param {number} objectWidth 物体宽度
     * @returns {boolean}
     */
    isLandedOn(x, objectWidth) {
        const objectLeft = x - objectWidth / 2;
        const objectRight = x + objectWidth / 2;
        
        // 判断物体至少有一半在平台上
        const overlapLeft = Math.max(this.left, objectLeft);
        const overlapRight = Math.min(this.right, objectRight);
        const overlap = overlapRight - overlapLeft;
        
        return overlap >= objectWidth * 0.3; // 至少30%在平台上
    }

    /**
     * 设置高亮状态
     * @param {boolean} highlighted 是否高亮
     */
    setHighlighted(highlighted) {
        this.highlighted = highlighted;
    }

    /**
     * 绘制平台
     * @param {CanvasRenderingContext2D} ctx Canvas 上下文
     * @param {number} offsetX 相机偏移X
     */
    draw(ctx, offsetX = 0) {
        const drawX = this.x - offsetX;
        
        ctx.save();
        
        // 绘制阴影
        ctx.shadowColor = this.shadowColor;
        ctx.shadowBlur = this.shadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = this.shadowOffsetY;
        
        // 绘制平台主体
        ctx.fillStyle = this.highlighted ? this.highlightColor : this.color;
        this._drawRoundedRect(ctx, drawX, this.y, this.width, this.height, this.cornerRadius);
        ctx.fill();
        
        // 清除阴影
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        
        // 绘制边框
        ctx.strokeStyle = this.borderColor;
        ctx.lineWidth = this.borderWidth;
        this._drawRoundedRect(ctx, drawX, this.y, this.width, this.height, this.cornerRadius);
        ctx.stroke();
        
        // 绘制顶部高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this._drawRoundedRect(ctx, drawX + 2, this.y + 2, this.width - 4, 4, 2);
        ctx.fill();
        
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
     * 更新平台位置
     * @param {number} deltaX X轴移动量
     * @param {number} deltaY Y轴移动量
     */
    move(deltaX, deltaY = 0) {
        this.x += deltaX;
        this.y += deltaY;
    }

    /**
     * 获取平台的边界框
     * @returns {Object}
     */
    getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }
}

/**
 * 平台工厂 - 生成下一个平台
 * @param {Platform} currentPlatform 当前平台
 * @param {number} groundY 地面Y坐标
 * @returns {Platform}
 */
export function createNextPlatform(currentPlatform, groundY) {
    const gap = randomInt(GameConfig.platform.minGap, GameConfig.platform.maxGap);
    const width = randomInt(GameConfig.platform.minWidth, GameConfig.platform.maxWidth);
    
    const x = currentPlatform.right + gap;
    const y = groundY;
    
    return new Platform(x, y, width);
}

export default Platform;

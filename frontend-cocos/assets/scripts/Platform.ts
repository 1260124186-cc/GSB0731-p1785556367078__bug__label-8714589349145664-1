/**
 * 平台类
 * Platform Class
 *
 * @author Jump Game Team
 * @description 管理平台数据和显示
 */

import { Node, Sprite, UITransform, Color, Graphics } from 'cc';
import { PlatformConfig } from './GameConfig';
import { createLogger, LogModule } from './Logger';

// 创建日志器
const logger = createLogger(LogModule.PLATFORM);

// 平台计数器（用于调试）
let platformCounter = 0;

/**
 * 平台数据类
 */
export class Platform {
    /** 平台唯一ID */
    public readonly id: number;
    /** 平台节点 */
    public node: Node;
    /** 平台宽度 */
    public width: number;
    /** 平台X坐标（世界坐标） */
    public x: number;
    /** 平台Y坐标（世界坐标） */
    public y: number;
    /** 是否为目标平台 */
    public isTarget: boolean = false;

    /**
     * 构造函数
     * @param node 平台节点
     * @param width 平台宽度
     * @param x X坐标
     * @param y Y坐标
     */
    constructor(node: Node, width: number, x: number, y: number) {
        this.id = ++platformCounter;
        this.node = node;
        this.width = width;
        this.x = x;
        this.y = y;

        logger.debug(`Platform #${this.id} created: x=${x.toFixed(0)}, width=${width.toFixed(0)}, range=[${this.left.toFixed(0)}, ${this.right.toFixed(0)}]`);
    }

    /**
     * 获取平台左边缘X坐标
     */
    get left(): number {
        return this.x - this.width / 2;
    }

    /**
     * 获取平台右边缘X坐标
     */
    get right(): number {
        return this.x + this.width / 2;
    }

    /**
     * 获取平台顶部Y坐标
     */
    get top(): number {
        return this.y + PlatformConfig.height / 2;
    }

    /**
     * 获取平台底部Y坐标
     */
    get bottom(): number {
        return this.y - PlatformConfig.height / 2;
    }

    /**
     * 更新平台显示位置（根据相机偏移）
     * @param cameraX 相机X坐标
     * @param canvasOffsetY 画布Y偏移
     */
    updateDisplayPosition(cameraX: number, canvasOffsetY: number): void {
        this.node.setPosition(this.x - cameraX, this.y - canvasOffsetY);
    }

    /**
     * 更新平台颜色
     */
    updateColor(): void {
        const graphics = this.node.getComponent(Graphics);
        if (graphics) {
            const color = this.isTarget
                ? PlatformConfig.highlightColor
                : PlatformConfig.color;

            // 重新绘制平台
            graphics.clear();
            graphics.fillColor = color;
            graphics.rect(-this.width / 2, -PlatformConfig.height / 2, this.width, PlatformConfig.height);
            graphics.fill();
        }
    }

    /**
     * 设置为目标平台
     * @param isTarget 是否为目标
     */
    setTarget(isTarget: boolean): void {
        const wasTarget = this.isTarget;
        this.isTarget = isTarget;
        this.updateColor();

        if (isTarget && !wasTarget) {
            logger.debug(`Platform #${this.id} set as target`);
        } else if (!isTarget && wasTarget) {
            logger.debug(`Platform #${this.id} no longer target`);
        }
    }

    /**
     * 检测点是否在平台范围内
     * @param x 点的X坐标
     * @returns 是否在范围内
     */
    containsX(x: number): boolean {
        return x >= this.left && x <= this.right;
    }

    /**
     * 销毁平台
     */
    destroy(): void {
        if (this.node && this.node.isValid) {
            this.node.destroy();
            logger.debug(`Platform #${this.id} destroyed`);
        }
    }
}

/**
 * 平台工厂类
 */
export class PlatformFactory {
    /**
     * 生成随机宽度
     * @returns 随机平台宽度
     */
    static randomWidth(): number {
        const width = Math.random() * (PlatformConfig.maxWidth - PlatformConfig.minWidth) + PlatformConfig.minWidth;
        logger.debug(`Generated random width: ${width.toFixed(0)}`);
        return width;
    }

    /**
     * 生成随机间距
     * @returns 随机平台间距
     */
    static randomGap(): number {
        const gap = Math.random() * (PlatformConfig.maxGap - PlatformConfig.minGap) + PlatformConfig.minGap;
        logger.debug(`Generated random gap: ${gap.toFixed(0)}`);
        return gap;
    }

    /**
     * 计算下一个平台的X坐标
     * @param lastPlatform 上一个平台
     * @param newWidth 新平台宽度
     * @returns 新平台X坐标
     */
    static calculateNextX(lastPlatform: Platform, newWidth: number): number {
        const gap = this.randomGap();
        const nextX = lastPlatform.x + lastPlatform.width / 2 + gap + newWidth / 2;
        logger.debug(`Calculated next platform X: ${nextX.toFixed(0)} (gap=${gap.toFixed(0)})`);
        return nextX;
    }

    /**
     * 重置平台计数器（游戏重新开始时调用）
     */
    static resetCounter(): void {
        platformCounter = 0;
        logger.debug('Platform counter reset');
    }
}

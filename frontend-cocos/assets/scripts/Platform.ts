/**
 * 平台类
 * Platform Class
 *
 * 坐标约定（Cocos 中心原点）：
 * - x/y 表示平台中心的世界坐标
 * - left/right/top/bottom 为边缘世界坐标
 * - 平台间距定义为「上一个平台右边缘」到「下一个平台左边缘」的距离
 *   与 Web 版保持一致
 */

import { Node, Color, Graphics } from 'cc';
import { PlatformConfig } from './GameConfig';
import { createLogger, LogModule } from './Logger';

const logger = createLogger(LogModule.PLATFORM);

let platformCounter = 0;

export class Platform {
    public readonly id: number;
    public node: Node;
    public width: number;
    public x: number;
    public y: number;
    public isTarget: boolean = false;

    constructor(node: Node, width: number, x: number, y: number) {
        this.id = ++platformCounter;
        this.node = node;
        this.width = width;
        this.x = x;
        this.y = y;

        logger.debug(`Platform #${this.id} created: x=${x.toFixed(0)}, width=${width.toFixed(0)}`);
    }

    get left(): number { return this.x - this.width / 2; }
    get right(): number { return this.x + this.width / 2; }
    get top(): number { return this.y + PlatformConfig.height / 2; }
    get bottom(): number { return this.y - PlatformConfig.height / 2; }

    updateDisplayPosition(cameraX: number, canvasOffsetY: number): void {
        this.node.setPosition(this.x - cameraX, this.y - canvasOffsetY);
    }

    updateColor(): void {
        const graphics = this.node.getComponent(Graphics);
        if (graphics) {
            const color = this.isTarget
                ? PlatformConfig.highlightColor
                : PlatformConfig.color;

            graphics.clear();
            graphics.fillColor = color;
            graphics.roundRect(-this.width / 2, -PlatformConfig.height / 2, this.width, PlatformConfig.height, 6);
            graphics.fill();

            graphics.fillColor = new Color(255, 255, 255, 77);
            graphics.roundRect(-this.width / 2 + 2, PlatformConfig.height / 2 - 6, this.width - 4, 4, 2);
            graphics.fill();
        }
    }

    setTarget(isTarget: boolean): void {
        const wasTarget = this.isTarget;
        this.isTarget = isTarget;
        this.updateColor();
        if (isTarget && !wasTarget) {
            logger.debug(`Platform #${this.id} set as target`);
        }
    }

    containsX(x: number): boolean {
        return x >= this.left && x <= this.right;
    }

    destroy(): void {
        if (this.node && this.node.isValid) {
            this.node.destroy();
            logger.debug(`Platform #${this.id} destroyed`);
        }
    }
}

export class PlatformFactory {
    static randomWidth(): number {
        return Math.random() * (PlatformConfig.maxWidth - PlatformConfig.minWidth) + PlatformConfig.minWidth;
    }

    static randomGap(): number {
        return Math.random() * (PlatformConfig.maxGap - PlatformConfig.minGap) + PlatformConfig.minGap;
    }

    /**
     * 计算下一个平台中心 X 坐标。
     * gap 为上一平台右边缘到下一平台左边缘的距离。
     */
    static calculateNextX(lastPlatform: Platform, newWidth: number): number {
        const gap = this.randomGap();
        const nextX = lastPlatform.right + gap + newWidth / 2;
        logger.debug(`Next platform X: ${nextX.toFixed(0)} (gap=${gap.toFixed(0)})`);
        return nextX;
    }

    static resetCounter(): void {
        platformCounter = 0;
    }
}

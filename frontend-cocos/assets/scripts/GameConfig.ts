/**
 * 游戏配置
 * Game Configuration
 *
 * @author Jump Game Team
 * @description 集中管理游戏的所有配置参数
 */

import { Color } from 'cc';

/**
 * 平台配置
 */
export const PlatformConfig = {
    /** 平台最小宽度（Web 60 × 画布宽比 1.2） */
    minWidth: 72,
    /** 平台最大宽度（Web 120 × 1.2） */
    maxWidth: 144,
    /** 平台高度 */
    height: 20,
    /** 平台之间最小间距（Web 80 × 1.2） */
    minGap: 96,
    /** 平台之间最大间距（Web 200 × 1.2） */
    maxGap: 240,
    /** 平台默认颜色 */
    color: new Color(103, 194, 58, 255),
    /** 平台高亮颜色（目标平台） */
    highlightColor: new Color(121, 187, 255, 255)
};

/**
 * 玩家配置
 *
 * 手感与 Web 版基线严格对齐（同一组规格换算到 Cocos 坐标，画布 960×640）：
 * - 蓄满时长 1.5s；飞行时间 0.8s；弧顶高 120×(640/450)=170.7；
 * - 跳距 = vx·0.8s，最小 48×1.2=57.6、最大 288×1.2=345.6（px）；
 * - 只有水平速度随蓄力线性变化，垂直速度固定，避免二次方曲线过激进。
 */
export const PlayerConfig = {
    /** 玩家宽度 */
    width: 40,
    /** 玩家高度 */
    height: 60,
    /** 玩家颜色 */
    color: new Color(64, 158, 255, 255),
    /** 最小水平力度：minVx/hScale = (57.6/0.8)/0.8 = 90 */
    minJumpForce: 90,
    /** 最大水平力度：maxVx/hScale = (345.6/0.8)/0.8 = 540 */
    maxJumpForce: 540,
    /** 蓄力速度（力度/秒）：力度区间 450 ÷ 蓄满 1.5s = 300 */
    chargeSpeed: 300,
    /** 水平速度系数（力度 → vx） */
    horizontalScale: 0.8,
    /** 固定垂直起跳速度（向上）：4·apex/t = 4·170.7/0.8 = 853.3，弧顶与 Web 等比 */
    jumpVerticalSpeed: 853.3,
    /** 重力加速度（向下为负）：2·vy/t = 2·853.3/0.8 = 2133.3 */
    gravity: -2133.3
};

/**
 * 游戏全局配置
 */
export const GameSettings = {
    /** 地面Y坐标（世界坐标） */
    groundY: 400,
    /** 每次成功跳跃得分 */
    scorePerJump: 1,
    /** 画布宽度 */
    canvasWidth: 960,
    /** 画布高度 */
    canvasHeight: 640,
    /** 相机初始X偏移 */
    cameraOffsetX: 200,
    /** 平台清理阈值（相机左侧多少像素外清理） */
    platformCleanupThreshold: 100
};

/**
 * UI 配置
 */
export const UIConfig = {
    /** 主色调 */
    primaryColor: new Color(64, 158, 255, 255),
    /** 成功色 */
    successColor: new Color(103, 194, 58, 255),
    /** 警告色 */
    warningColor: new Color(230, 162, 60, 255),
    /** 危险色 */
    dangerColor: new Color(245, 108, 108, 255),
    /** 背景遮罩色 */
    overlayColor: new Color(0, 0, 0, 180),
    /** 深色遮罩 */
    darkOverlayColor: new Color(0, 0, 0, 200),
    /** 白色 */
    whiteColor: new Color(255, 255, 255, 255),
    /** 灰色文字 */
    grayTextColor: new Color(150, 150, 150, 255),
    /** 浅灰色文字 */
    lightGrayColor: new Color(200, 200, 200, 255),
    /** 卡片背景色 */
    cardBgColor: new Color(64, 158, 255, 50),
    /** 警告卡片背景色 */
    warningCardBgColor: new Color(230, 162, 60, 50),
    /** 深色背景 */
    darkBgColor: new Color(50, 50, 50, 200)
};

/**
 * 游戏状态枚举
 */
export enum GameState {
    /** 空闲状态（开始界面） */
    IDLE = 'idle',
    /** 游戏进行中 */
    PLAYING = 'playing',
    /** 蓄力中 */
    CHARGING = 'charging',
    /** 跳跃中 */
    JUMPING = 'jumping',
    /** 暂停 */
    PAUSED = 'paused',
    /** 游戏结束 */
    GAME_OVER = 'gameover'
}

/**
 * 本地存储键名
 */
export const StorageKeys = {
    /** 最高分存储键 */
    bestScore: 'jumpGame_bestScore'
};

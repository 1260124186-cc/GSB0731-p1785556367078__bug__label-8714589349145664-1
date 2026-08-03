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
 * 数值口径 = Web 基准 ×1.2（Cocos 画布 960 = Web 基准 800 ×1.2），
 * 使「宽度/画布、间距/画布」等比例与 Web 完全一致。
 */
export const PlatformConfig = {
    /** 平台最小宽度（Web 60 ×1.2） */
    minWidth: 72,
    /** 平台最大宽度（Web 120 ×1.2） */
    maxWidth: 144,
    /** 平台高度（Web 20 ×1.2） */
    height: 24,
    /** 平台之间最小间距（Web 80 ×1.2） */
    minGap: 96,
    /** 平台之间最大间距（Web 200 ×1.2） */
    maxGap: 240,
    /** 平台默认颜色 */
    color: new Color(103, 194, 58, 255),
    /** 平台高亮颜色（目标平台） */
    highlightColor: new Color(121, 187, 255, 255)
};

/**
 * 玩家配置
 * 蓄力→起跳曲线与 Web 完全同构：固定弧高 + 水平速度随蓄力比例线性。
 * 飞行时间 = 2*jumpSpeed/|gravity| = 2*720/1800 = 0.8s（与 Web 一致）。
 * 满蓄力水平距离 = maxJumpDistanceSpeed*0.8 = 345.6，distance/maxGap = 1.44（与 Web 一致）。
 */
export const PlayerConfig = {
    /** 玩家宽度（Web 30 ×1.2） */
    width: 36,
    /** 玩家高度（Web 40 ×1.2） */
    height: 48,
    /** 玩家颜色 */
    color: new Color(64, 158, 255, 255),
    /** 快速点按的最小起跳比例（约 12%，与 Web 一致） */
    minChargeRatio: 0.12,
    /** 从 0 蓄满所需时间（秒），与 Web 一致 */
    chargeTimeToFull: 1.2,
    /** 蓄力最大值（Web 300 ×1.2） */
    maxPower: 360,
    /** 蓄力速度 = maxPower / chargeTimeToFull = 300 */
    chargeSpeed: 300,
    /** 满蓄力时的水平速度（Web 360 ×1.2 = 432） */
    maxJumpDistanceSpeed: 432,
    /** 起跳垂直速度（向上为正，Web 600 ×1.2 = 720） */
    jumpSpeed: 720,
    /** 重力加速度（向下为负，Web 1500 ×1.2 = 1800） */
    gravity: -1800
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
    /** 相机初始X偏移（玩家保持在屏幕左侧该偏移处） */
    cameraOffsetX: 320,
    /** 相机平滑跟随系数（与 Web 版口径一致，0.1） */
    cameraSpeed: 0.1,
    /** 平台清理阈值（相机左侧多少像素外清理） */
    platformCleanupThreshold: 100,
    /**
     * 落地判定容差：玩家与平台的水平重叠达到玩家宽度的该比例即算落地。
     * 与 Web 版保持一致，确保两端边缘落台松紧口径统一。
     */
    landingOverlapRatio: 0.3
};

/**
 * 调试配置（轻量诊断，不做完整开发者面板）
 */
export const DebugConfig = {
    /** 是否输出关键诊断日志（长按时长、起跳速度、落点、平台索引、状态等） */
    enabled: false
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
    /** 已暂停 */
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

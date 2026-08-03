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
    /** 平台最小宽度 */
    minWidth: 80,
    /** 平台最大宽度 */
    maxWidth: 150,
    /** 平台高度 */
    height: 20,
    /** 平台之间最小间距 */
    minGap: 100,
    /** 平台之间最大间距 */
    maxGap: 200,
    /** 平台默认颜色 */
    color: new Color(103, 194, 58, 255),
    /** 平台高亮颜色（目标平台） */
    highlightColor: new Color(121, 187, 255, 255)
};

/**
 * 玩家配置
 */
export const PlayerConfig = {
    /** 玩家宽度 */
    width: 40,
    /** 玩家高度 */
    height: 60,
    /** 玩家颜色 */
    color: new Color(64, 158, 255, 255),
    /** 竖直起跳速度（固定，与 Web 版一致 -> 飞行时间与弧高固定） */
    jumpSpeed: 600,
    /** 蓄满所需时间（秒，与 Web 版一致） */
    chargeTime: 1.2,
    /** 轻点时的最小跳跃距离 */
    minJumpDistance: 60,
    /** 蓄满时的最大跳跃距离 */
    maxJumpDistance: 350,
    /** 重力加速度 */
    gravity: -1500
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
    /** 相机偏移（玩家位于屏幕左侧 1/3，与 Web 版一致） */
    cameraOffsetX: 320,
    /** 相机跟随速度（每秒插值倍数，与 Web 版一致） */
    cameraFollowSpeed: 6,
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

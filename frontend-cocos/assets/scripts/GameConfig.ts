/**
 * 游戏配置
 * Game Configuration
 *
 * 所有玩法数值与 Web 版（frontend-admin）基准值完全相同：
 * - minPower=50, maxPower=300, chargeSpeed=200
 * - jumpSpeed=600, gravity=-1500（Cocos Y轴向上为正）
 * - jumpMultiplier=1.2
 * - 平台宽度 60-120，间距 80-200
 * - 落地边缘容差 4px，最小重叠比例 0.25
 * 坐标系差异（Web 左上角原点 / Cocos 中心原点）不影响数值口径。
 */

import { Color } from 'cc';

/**
 * 平台配置（与 Web 基准值完全一致）
 */
export const PlatformConfig = {
    minWidth: 60,
    maxWidth: 120,
    height: 20,
    minGap: 80,
    maxGap: 200,
    color: new Color(103, 194, 58, 255),
    highlightColor: new Color(121, 187, 255, 255)
};

/**
 * 玩家配置（与 Web 基准值完全一致）
 */
export const PlayerConfig = {
    width: 30,
    height: 40,
    color: new Color(64, 158, 255, 255),
    minPower: 50,
    maxPower: 300,
    chargeSpeed: 200,
    jumpMultiplier: 1.2,
    jumpSpeed: 600,
    gravity: -1500,
    squashFactor: 0.3,
    landSquash: 0.8,
    landRecoverTime: 0.15
};

/**
 * 游戏全局配置
 */
export const GameSettings = {
    groundY: 400,
    scorePerJump: 1,
    canvasWidth: 960,
    canvasHeight: 640,
    cameraLookRatio: 1 / 3,
    cameraOffsetX: 960 / 3,
    cameraSmoothSpeed: 0.1,
    platformCleanupThreshold: 100,
    landingMinOverlapRatio: 0.25,
    landingEdgeGrace: 4
};

/**
 * UI 配置
 */
export const UIConfig = {
    primaryColor: new Color(64, 158, 255, 255),
    successColor: new Color(103, 194, 58, 255),
    warningColor: new Color(230, 162, 60, 255),
    dangerColor: new Color(245, 108, 108, 255),
    overlayColor: new Color(0, 0, 0, 180),
    darkOverlayColor: new Color(0, 0, 0, 200),
    whiteColor: new Color(255, 255, 255, 255),
    grayTextColor: new Color(150, 150, 150, 255),
    lightGrayColor: new Color(200, 200, 200, 255),
    cardBgColor: new Color(64, 158, 255, 50),
    warningCardBgColor: new Color(230, 162, 60, 50),
    darkBgColor: new Color(50, 50, 50, 200)
};

export enum GameState {
    IDLE = 'idle',
    PLAYING = 'playing',
    CHARGING = 'charging',
    JUMPING = 'jumping',
    PAUSED = 'paused',
    GAME_OVER = 'gameover'
}

export const StorageKeys = {
    bestScore: 'jumpGame_bestScore'
};

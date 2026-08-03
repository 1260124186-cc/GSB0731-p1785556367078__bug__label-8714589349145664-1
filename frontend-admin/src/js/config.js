/**
 * 游戏配置文件
 * 包含所有可调整的游戏参数
 */

export const GameConfig = {
    // 画布设置
    canvas: {
        backgroundColor: '#1a1a2e',
        backgroundGradient: {
            start: '#1a1a2e',
            end: '#0f3460'
        }
    },

    // 平台设置
    platform: {
        minWidth: 60,       // 最小宽度
        maxWidth: 120,      // 最大宽度
        height: 20,         // 高度
        minGap: 80,         // 最小间距
        maxGap: 200,        // 最大间距
        color: '#67c23a',   // 平台颜色
        borderColor: '#5daf34', // 边框颜色
        borderWidth: 2,     // 边框宽度
        cornerRadius: 6,    // 圆角
        shadowColor: 'rgba(0, 0, 0, 0.3)',
        shadowBlur: 8,
        shadowOffsetY: 4
    },

    // 玩家设置
    player: {
        width: 30,          // 宽度
        height: 40,         // 高度
        color: '#409eff',   // 颜色
        borderColor: '#337ecc',
        eyeColor: '#ffffff',
        pupilColor: '#303133',
        shadowColor: 'rgba(0, 0, 0, 0.3)',
        shadowBlur: 6,
        shadowOffsetY: 3,
        squashFactor: 0.3,  // 蓄力时的压缩比例
        jumpHeight: 150     // 跳跃高度
    },

    // 蓄力设置
    // 统一的「蓄力→起跳」曲线（Web 为基准，Cocos 按同一口径 ×1.2 表达）：
    // 模型 = 固定弧高 + 水平速度随蓄力比例线性增长（距离线性、弧高恒定）
    power: {
        minPower: 50,       // 最小蓄力值（保留兼容）
        maxPower: 300,      // 最大蓄力值（base，adjustConfig 按 scale 缩放）
        chargeSpeed: 250,   // 蓄力速度（单位/秒）= maxPower / chargeTimeToFull
        jumpMultiplier: 1.2,// 跳跃距离倍数（保留兼容）
        minChargeRatio: 0.12,       // 快速点按的最小起跳比例（约 12%）
        chargeTimeToFull: 1.2,      // 从 0 蓄满所需时间（秒），两版一致
        maxJumpDistanceSpeed: 360   // 满蓄力时的水平速度（base）= maxPower * jumpMultiplier
    },

    // 物理设置
    physics: {
        gravity: 1500,      // 重力加速度
        jumpSpeed: 600,     // 跳跃初速度
        animationSpeed: 1   // 动画速度倍数
    },

    // 游戏设置
    game: {
        groundY: 0.7,       // 地面位置（相对于画布高度）
        cameraSpeed: 0.1,   // 相机跟随速度
        scorePerJump: 1,    // 每次成功跳跃得分
        perfectBonus: 2,    // 完美落地额外得分
        // 落地判定容差：玩家与平台的水平重叠达到玩家宽度的该比例即算落地
        // 两个版本（Web / Cocos）保持一致，确保边缘落台松紧口径统一
        landingOverlapRatio: 0.3
    },

    // 调试设置（轻量诊断，不做完整开发者面板）
    debug: {
        enabled: false      // 可通过 URL ?debug=1 或 window.__toggleDebug() 开启
    },

    // 颜色主题
    colors: {
        primary: '#409eff',
        success: '#67c23a',
        warning: '#e6a23c',
        danger: '#f56c6c',
        info: '#909399'
    },

    // 动画时长（毫秒）
    animation: {
        jump: 600,
        fall: 400,
        cameraMove: 500,
        fadeIn: 300,
        fadeOut: 200
    },

    // 存储键名
    storage: {
        bestScore: 'jumpGame_bestScore'
    }
};

/**
 * 根据画布尺寸调整配置
 * 关键：平台/玩家尺寸、间距、蓄力速度、起跳水平速度、起跳垂直速度、重力
 * 全部随同一 scale 缩放，从而保证：
 *  - 蓄满时间恒定（chargeSpeed 与 maxPower 同比）
 *  - 飞行时间恒定（jumpSpeed 与 gravity 同比）
 *  - 跳跃距离/间距、弧高/间距等所有比例在任意尺寸下一致
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 */
export function adjustConfig(canvasWidth, canvasHeight) {
    const scale = Math.min(canvasWidth / 800, canvasHeight / 450);

    // 调整平台大小
    GameConfig.platform.minWidth = Math.round(60 * scale);
    GameConfig.platform.maxWidth = Math.round(120 * scale);
    GameConfig.platform.height = Math.round(20 * scale);
    GameConfig.platform.minGap = Math.round(80 * scale);
    GameConfig.platform.maxGap = Math.round(200 * scale);

    // 调整玩家大小
    GameConfig.player.width = Math.round(30 * scale);
    GameConfig.player.height = Math.round(40 * scale);
    GameConfig.player.jumpHeight = Math.round(150 * scale);

    // 调整蓄力参数（保持蓄满时间恒定）
    GameConfig.power.minPower = Math.round(50 * scale);
    GameConfig.power.maxPower = Math.round(300 * scale);
    GameConfig.power.chargeSpeed = Math.round(250 * scale);
    GameConfig.power.maxJumpDistanceSpeed = Math.round(360 * scale);

    // 调整物理参数（保持飞行时间恒定，弧高随 scale 同步）
    GameConfig.physics.jumpSpeed = Math.round(600 * scale);
    GameConfig.physics.gravity = Math.round(1500 * scale);

    // 记录当前缩放，供 resize 时按比例同步已有对象
    GameConfig._scale = scale;

    return GameConfig;
}

export default GameConfig;

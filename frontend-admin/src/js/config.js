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
    power: {
        minPower: 50,       // 最小蓄力值
        maxPower: 300,      // 最大蓄力值
        chargeSpeed: 200,   // 蓄力速度（单位/秒）
        jumpMultiplier: 1.2 // 跳跃距离倍数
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
        perfectBonus: 2     // 完美落地额外得分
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
    
    // 调整蓄力参数
    GameConfig.power.minPower = Math.round(50 * scale);
    GameConfig.power.maxPower = Math.round(300 * scale);
    
    return GameConfig;
}

export default GameConfig;

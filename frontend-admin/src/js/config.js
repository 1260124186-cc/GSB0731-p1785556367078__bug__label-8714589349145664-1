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

    // 平台设置（与 Cocos 版同一组基准值：世界几何固定，不随画布缩放）
    platform: {
        minWidth: 80,       // 最小宽度
        maxWidth: 150,      // 最大宽度
        height: 20,         // 高度
        minGap: 100,        // 最小间距
        maxGap: 200,        // 最大间距
        color: '#67c23a',   // 平台颜色
        borderColor: '#5daf34', // 边框颜色
        borderWidth: 2,     // 边框宽度
        cornerRadius: 6,    // 圆角
        shadowColor: 'rgba(0, 0, 0, 0.3)',
        shadowBlur: 8,
        shadowOffsetY: 4
    },

    // 玩家设置（与 Cocos 版同一组基准值）
    player: {
        width: 40,          // 宽度
        height: 60,         // 高度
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

    // 蓄力设置（与 Cocos 版同一组基准值：固定竖直初速度，水平距离随蓄力比例线性增长）
    power: {
        chargeTime: 1.2,        // 蓄满所需时间（秒）
        minJumpDistance: 60,    // 轻点时的最小跳跃距离
        maxJumpDistance: 350    // 蓄满时的最大跳跃距离（恰好够到最远平台中心）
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
        cameraSpeed: 6,     // 相机跟随速度（每秒插值倍数，与 Cocos 版一致）
        scorePerJump: 1,    // 每次成功跳跃得分
        perfectBonus: 2     // 完美落地额外得分
    },

    // 调试开关：URL 加 ?debug=1 开启，输出蓄力/起跳/落地/状态等诊断日志
    debug: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'),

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

export default GameConfig;

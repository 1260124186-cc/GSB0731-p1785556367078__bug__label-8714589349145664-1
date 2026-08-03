/**
 * 游戏配置文件
 * 包含所有可调整的游戏参数
 *
 * 设计说明：
 * - BASE_* 为基准分辨率（800x450）下的原始数值，永不修改
 * - scale 为当前缩放比例，由画布尺寸决定
 * - 导出的 GameConfig 是一个通过 getter 动态计算的代理对象
 *   这样既保证 adjustConfig 不破坏基准值，又能让其他模块以
 *   GameConfig.platform.minWidth 的形式直接读取缩放后的值。
 */

const BASE_WIDTH = 800;
const BASE_HEIGHT = 450;

const BASE = {
    canvas: {
        backgroundColor: '#1a1a2e',
        backgroundGradient: {
            start: '#1a1a2e',
            end: '#0f3460'
        }
    },

    platform: {
        minWidth: 60,
        maxWidth: 120,
        height: 20,
        minGap: 80,
        maxGap: 200,
        color: '#67c23a',
        borderColor: '#5daf34',
        borderWidth: 2,
        cornerRadius: 6,
        shadowColor: 'rgba(0, 0, 0, 0.3)',
        shadowBlur: 8,
        shadowOffsetY: 4
    },

    player: {
        width: 30,
        height: 40,
        color: '#409eff',
        borderColor: '#337ecc',
        eyeColor: '#ffffff',
        pupilColor: '#303133',
        shadowColor: 'rgba(0, 0, 0, 0.3)',
        shadowBlur: 6,
        shadowOffsetY: 3,
        squashFactor: 0.3,
        landSquash: 0.8,
        jumpHeight: 150
    },

    power: {
        minPower: 50,
        maxPower: 300,
        chargeSpeed: 200,
        jumpMultiplier: 1.2
    },

    physics: {
        gravity: 1500,
        jumpSpeed: 600,
        animationSpeed: 1
    },

    game: {
        groundY: 0.7,
        cameraSpeed: 0.1,
        cameraLookRatio: 1 / 3,
        scorePerJump: 1,
        perfectBonus: 2,
        landingMinOverlapRatio: 0.25,
        landingEdgeGrace: 4,
        cleanupPadding: 100
    },

    colors: {
        primary: '#409eff',
        success: '#67c23a',
        warning: '#e6a23c',
        danger: '#f56c6c',
        info: '#909399'
    },

    animation: {
        jump: 600,
        fall: 400,
        cameraMove: 500,
        fadeIn: 300,
        fadeOut: 200,
        landRecover: 150
    },

    storage: {
        bestScore: 'jumpGame_bestScore'
    },

    debug: false
};

function scaleValue(base, scale) {
    if (typeof base === 'number') {
        return Math.round(base * scale);
    }
    return base;
}

function createScaledConfig(scale) {
    const s = scale;
    return {
        canvas: { ...BASE.canvas },
        platform: {
            ...BASE.platform,
            minWidth: scaleValue(BASE.platform.minWidth, s),
            maxWidth: scaleValue(BASE.platform.maxWidth, s),
            height: scaleValue(BASE.platform.height, s),
            minGap: scaleValue(BASE.platform.minGap, s),
            maxGap: scaleValue(BASE.platform.maxGap, s),
            cornerRadius: scaleValue(BASE.platform.cornerRadius, s),
            shadowBlur: scaleValue(BASE.platform.shadowBlur, s),
            shadowOffsetY: scaleValue(BASE.platform.shadowOffsetY, s)
        },
        player: {
            ...BASE.player,
            width: scaleValue(BASE.player.width, s),
            height: scaleValue(BASE.player.height, s),
            jumpHeight: scaleValue(BASE.player.jumpHeight, s)
        },
        power: {
            ...BASE.power,
            minPower: scaleValue(BASE.power.minPower, s),
            maxPower: scaleValue(BASE.power.maxPower, s),
            chargeSpeed: Math.round(BASE.power.chargeSpeed * s)
        },
        physics: {
            ...BASE.physics,
            gravity: Math.round(BASE.physics.gravity * s),
            jumpSpeed: Math.round(BASE.physics.jumpSpeed * s)
        },
        game: {
            ...BASE.game,
            landingEdgeGrace: scaleValue(BASE.game.landingEdgeGrace, s)
        },
        colors: { ...BASE.colors },
        animation: { ...BASE.animation },
        storage: { ...BASE.storage },
        debug: BASE.debug
    };
}

let currentScale = 1;
let GameConfig = createScaledConfig(currentScale);

export function adjustConfig(canvasWidth, canvasHeight) {
    currentScale = Math.min(canvasWidth / BASE_WIDTH, canvasHeight / BASE_HEIGHT);
    GameConfig = createScaledConfig(currentScale);
    return GameConfig;
}

export function getScale() {
    return currentScale;
}

export { GameConfig };
export default GameConfig;

/**
 * Physics 物理引擎模块
 * 处理游戏中的物理计算
 */

import { GameConfig } from '../config.js';

/**
 * 检测玩家是否落在平台上
 * @param {Player} player 玩家对象
 * @param {Platform} platform 平台对象
 * @returns {boolean}
 */
export function checkLandingOnPlatform(player, platform) {
    // 检查玩家底部是否接触或超过平台顶部
    if (player.bottom < platform.top) return false;
    
    // 检查玩家X坐标是否在平台范围内
    return platform.isLandedOn(player.x, player.width);
}

/**
 * 检测玩家是否掉落
 * @param {Player} player 玩家对象
 * @param {number} groundY 地面Y坐标
 * @param {number} screenHeight 屏幕高度
 * @returns {boolean}
 */
export function checkPlayerFallen(player, groundY, screenHeight) {
    // 如果玩家Y坐标超过屏幕底部，视为掉落
    return player.y > screenHeight + 50;
}

/**
 * 计算抛物线轨迹
 * @param {number} startX 起始X
 * @param {number} startY 起始Y
 * @param {number} velocityX X速度
 * @param {number} velocityY Y速度
 * @param {number} gravity 重力
 * @param {number} steps 步数
 * @returns {Array<{x: number, y: number}>}
 */
export function calculateTrajectory(startX, startY, velocityX, velocityY, gravity, steps = 50) {
    const points = [];
    const dt = 0.02; // 时间步长
    
    let x = startX;
    let y = startY;
    let vy = velocityY;
    
    for (let i = 0; i < steps; i++) {
        points.push({ x, y });
        
        x += velocityX * dt;
        vy += gravity * dt;
        y += vy * dt;
        
        // 如果轨迹已经低于起始点很多，停止计算
        if (y > startY + 200) break;
    }
    
    return points;
}

/**
 * 计算跳跃落点X坐标
 * @param {number} startX 起始X
 * @param {number} startY 起始Y
 * @param {number} velocityX X速度
 * @param {number} velocityY Y速度
 * @param {number} targetY 目标Y坐标
 * @param {number} gravity 重力
 * @returns {number|null}
 */
export function calculateLandingX(startX, startY, velocityX, velocityY, targetY, gravity) {
    // 使用运动学公式计算落地时间
    // y = y0 + v0*t + 0.5*g*t^2
    // targetY = startY + velocityY*t + 0.5*gravity*t^2
    
    const a = 0.5 * gravity;
    const b = velocityY;
    const c = startY - targetY;
    
    const discriminant = b * b - 4 * a * c;
    
    if (discriminant < 0) return null;
    
    // 取较大的t值（落地时间）
    const t1 = (-b + Math.sqrt(discriminant)) / (2 * a);
    const t2 = (-b - Math.sqrt(discriminant)) / (2 * a);
    const t = Math.max(t1, t2);
    
    if (t < 0) return null;
    
    return startX + velocityX * t;
}

/**
 * 预测跳跃距离
 * @param {number} power 蓄力值
 * @returns {number} 预测距离
 */
export function predictJumpDistance(power) {
    const minPower = GameConfig.power.minPower;
    const effectivePower = Math.max(power, minPower);
    
    const velocityX = effectivePower * GameConfig.power.jumpMultiplier;
    const velocityY = -GameConfig.physics.jumpSpeed;
    const gravity = GameConfig.physics.gravity;
    
    // 计算总飞行时间（到达同一高度）
    const flightTime = -2 * velocityY / gravity;
    
    return velocityX * flightTime;
}

/**
 * 检测碰撞
 * @param {Object} rect1 矩形1 {x, y, width, height}
 * @param {Object} rect2 矩形2 {x, y, width, height}
 * @returns {boolean}
 */
export function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

/**
 * 线性插值位置
 * @param {number} current 当前值
 * @param {number} target 目标值
 * @param {number} speed 速度因子 (0-1)
 * @returns {number}
 */
export function lerpPosition(current, target, speed) {
    return current + (target - current) * speed;
}

/**
 * 相机跟随计算
 * @param {number} cameraX 当前相机X
 * @param {number} targetX 目标X
 * @param {number} viewportWidth 视口宽度
 * @param {number} followSpeed 跟随速度
 * @returns {number}
 */
export function calculateCameraX(cameraX, targetX, viewportWidth, followSpeed) {
    // 玩家在屏幕左侧1/3位置
    const targetCameraX = targetX - viewportWidth / 3;
    
    return lerpPosition(cameraX, Math.max(0, targetCameraX), followSpeed);
}

export default {
    checkLandingOnPlatform,
    checkPlayerFallen,
    calculateTrajectory,
    calculateLandingX,
    predictJumpDistance,
    checkCollision,
    lerpPosition,
    calculateCameraX
};

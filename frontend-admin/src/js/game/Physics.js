/**
 * Physics 物理引擎模块
 * 处理游戏中的物理计算
 */

import { GameConfig } from '../config.js';

export function checkLandingOnPlatform(player, platform) {
    if (player.bottom < platform.top) return false;
    const grace = GameConfig.game.landingEdgeGrace;
    const minRatio = GameConfig.game.landingMinOverlapRatio;
    const pLeft = platform.left - grace;
    const pRight = platform.right + grace;
    const playerLeft = player.x - player.width / 2;
    const playerRight = player.x + player.width / 2;
    const overlap = Math.max(0, Math.min(playerRight, pRight) - Math.max(playerLeft, pLeft));
    return overlap >= player.width * minRatio;
}

export function checkPlayerFallen(player, groundY, screenHeight) {
    return player.y > screenHeight + 50;
}

export function calculateTrajectory(startX, startY, velocityX, velocityY, gravity, steps = 50) {
    const points = [];
    const dt = 0.02;
    let x = startX;
    let y = startY;
    let vy = velocityY;

    for (let i = 0; i < steps; i++) {
        points.push({ x, y });
        x += velocityX * dt;
        vy += gravity * dt;
        y += vy * dt;
        if (y > startY + 200) break;
    }
    return points;
}

export function calculateLandingX(startX, startY, velocityX, velocityY, targetY, gravity) {
    const a = 0.5 * gravity;
    const b = velocityY;
    const c = startY - targetY;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;
    const t1 = (-b + Math.sqrt(discriminant)) / (2 * a);
    const t2 = (-b - Math.sqrt(discriminant)) / (2 * a);
    const t = Math.max(t1, t2);
    if (t < 0) return null;
    return startX + velocityX * t;
}

export function predictJumpDistance(power) {
    const minPower = GameConfig.power.minPower;
    const effectivePower = Math.max(power, minPower);
    const velocityX = effectivePower * GameConfig.power.jumpMultiplier;
    const velocityY = -GameConfig.physics.jumpSpeed;
    const gravity = GameConfig.physics.gravity;
    const flightTime = -2 * velocityY / gravity;
    return velocityX * flightTime;
}

export function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

export function lerpPosition(current, target, speed) {
    return current + (target - current) * speed;
}

/**
 * 相机跟随计算
 * @param {number} cameraX 当前相机X
 * @param {number} targetX 目标X（玩家X）
 * @param {number} viewportWidth 视口宽度
 * @param {number} followSpeed 跟随速度
 * @param {number} lookRatio 玩家在屏幕上的水平位置比例（默认 1/3）
 * @returns {number}
 */
export function calculateCameraX(cameraX, targetX, viewportWidth, followSpeed, lookRatio = 1 / 3) {
    const targetCameraX = targetX - viewportWidth * lookRatio;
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

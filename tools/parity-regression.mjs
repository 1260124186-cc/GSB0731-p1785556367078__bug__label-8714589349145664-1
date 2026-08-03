#!/usr/bin/env node
/**
 * 跳一跳 — Web / Cocos 手感一致性回归（最小可执行）
 *
 * 目的：不依赖浏览器与 Cocos 编辑器，直接从两套实现的“真实配置值”
 *       复算物理模型，断言两版在“画布归一化”口径下手感一致：
 *       蓄满时长、起跳速度曲线、最小/最大跳距、平台间距/宽度、落点边界。
 *
 * 运行：node tools/parity-regression.mjs
 * 退出码：0=全部通过，1=有断言失败（可接入 CI / 提交前自检）。
 *
 * 注意：本脚本内的配置值需与下列文件保持同步（若改参数请一并更新）：
 *   - frontend-admin/src/js/config.js
 *   - frontend-cocos/assets/scripts/GameConfig.ts
 */

// ---- Web 版配置（config.js 基准画布 800×450）----
const WEB = {
    canvasW: 800, canvasH: 450,
    minPower: 50, maxPower: 300, chargeSpeed: 200, jumpMultiplier: 1.2,
    jumpSpeed: 600, gravity: 1500,
    minGap: 80, maxGap: 200, minWidth: 60, maxWidth: 120,
};

// ---- Cocos 版配置（GameConfig.ts 画布 960×640）----
const COCOS = {
    canvasW: 960, canvasH: 640,
    minJumpForce: 90, maxJumpForce: 540, chargeSpeed: 300,
    horizontalScale: 0.8, jumpVerticalSpeed: 853.3, gravity: 2133.3, // gravity 取正值参与公式
    minGap: 96, maxGap: 240, minWidth: 72, maxWidth: 144,
};

// ---- 物理模型（两版同为：垂直速度固定、水平速度随蓄力线性）----
function webModel() {
    const flightTime = (2 * WEB.jumpSpeed) / WEB.gravity;
    const apex = (WEB.jumpSpeed ** 2) / (2 * WEB.gravity);
    const minVx = WEB.minPower * WEB.jumpMultiplier;
    const maxVx = WEB.maxPower * WEB.jumpMultiplier;
    const chargeFull = (WEB.maxPower - WEB.minPower) / WEB.chargeSpeed; // 从 min 蓄到 max 所需秒
    // Web 蓄力从 0 计，蓄满(达到 maxPower)时长：
    const chargeFullFromZero = WEB.maxPower / WEB.chargeSpeed;
    return {
        flightTime, apex,
        minDist: minVx * flightTime, maxDist: maxVx * flightTime,
        chargeFullFromZero,
        minGap: WEB.minGap, maxGap: WEB.maxGap, minWidth: WEB.minWidth, maxWidth: WEB.maxWidth,
        canvasW: WEB.canvasW, canvasH: WEB.canvasH,
    };
}

function cocosModel() {
    const flightTime = (2 * COCOS.jumpVerticalSpeed) / COCOS.gravity;
    const apex = (COCOS.jumpVerticalSpeed ** 2) / (2 * COCOS.gravity);
    const powerRange = COCOS.maxJumpForce - COCOS.minJumpForce;
    const minVx = COCOS.minJumpForce * COCOS.horizontalScale; // power=0 时 force=minJumpForce
    const maxVx = COCOS.maxJumpForce * COCOS.horizontalScale;
    const chargeFullFromZero = powerRange / COCOS.chargeSpeed;
    return {
        flightTime, apex,
        minDist: minVx * flightTime, maxDist: maxVx * flightTime,
        chargeFullFromZero,
        minGap: COCOS.minGap, maxGap: COCOS.maxGap, minWidth: COCOS.minWidth, maxWidth: COCOS.maxWidth,
        canvasW: COCOS.canvasW, canvasH: COCOS.canvasH,
    };
}

// ---- 断言工具 ----
let failures = 0;
function approx(name, a, b, tolPct = 3) {
    const diff = Math.abs(a - b);
    const denom = Math.max(Math.abs(a), Math.abs(b), 1e-9);
    const pct = (diff / denom) * 100;
    const ok = pct <= tolPct;
    if (!ok) failures++;
    console.log(`${ok ? '✓' : '✗'} ${name}: web=${a.toFixed(2)} cocos=${b.toFixed(2)} 差=${pct.toFixed(2)}% (容差${tolPct}%)`);
}
function assert(name, cond, detail = '') {
    if (!cond) failures++;
    console.log(`${cond ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
}

const w = webModel();
const c = cocosModel();

console.log('=== 1. 绝对口径（时长与飞行时间应完全一致）===');
approx('蓄满时长(s)', w.chargeFullFromZero, c.chargeFullFromZero, 1);
approx('飞行时间(s)', w.flightTime, c.flightTime, 1);

console.log('\n=== 2. 画布归一化口径（距离/间距/弧顶按各自画布比例应一致）===');
// 归一化：水平量 ÷ 画布宽，垂直量 ÷ 画布高
const norm = (val, base) => val / base;
approx('最小跳距/画布宽', norm(w.minDist, w.canvasW), norm(c.minDist, c.canvasW));
approx('最大跳距/画布宽', norm(w.maxDist, w.canvasW), norm(c.maxDist, c.canvasW));
approx('弧顶高/画布高', norm(w.apex, w.canvasH), norm(c.apex, c.canvasH));
approx('最小间距/画布宽', norm(w.minGap, w.canvasW), norm(c.minGap, c.canvasW));
approx('最大间距/画布宽', norm(w.maxGap, w.canvasW), norm(c.maxGap, c.canvasW));
approx('最小平台宽/画布宽', norm(w.minWidth, w.canvasW), norm(c.minWidth, c.canvasW));
approx('最大平台宽/画布宽', norm(w.maxWidth, w.canvasW), norm(c.maxWidth, c.canvasW));

console.log('\n=== 3. 可达性（最大跳距须够到最远目标；命中口径=中心点落在平台内）===');
// 起跳平台中心 -> 目标平台，最坏为“最大间距 + 两平台皆最宽”。
// 中心距(最坏) = maxGap + 起跳半宽 + 目标半宽 = maxGap + maxWidth（w1=w2=maxWidth）。
// 命中条件（中心点口径）：落点 >= 目标平台左边缘 = 目标中心 - maxWidth/2。
// 故可达判据：maxDist >= (maxGap + maxWidth) - maxWidth/2 = maxGap + maxWidth/2。
const webReach = w.maxGap + w.maxWidth / 2;
const cocosReach = c.maxGap + c.maxWidth / 2;
assert('Web 最大跳距可达最远目标', w.maxDist >= webReach,
    `maxDist=${w.maxDist.toFixed(0)} >= need=${webReach}`);
assert('Cocos 最大跳距可达最远目标', c.maxDist >= cocosReach,
    `maxDist=${c.maxDist.toFixed(0)} >= need=${cocosReach}`);
// 且两版安全余量（归一化）应一致，确保“难度上限”体感相同
approx('可达安全余量/画布宽', norm(w.maxDist - webReach, w.canvasW), norm(c.maxDist - cocosReach, c.canvasW));

console.log('\n=== 4. 落点边界口径（两版统一为“玩家中心点在平台范围内即成功”）===');
// 这是代码结构层面的约定；此处以模型断言：命中判据为中心点，容差=平台半宽
// 用最小平台宽验证：中心点偏移在 ±halfWidth 内判成功
const webHalf = w.minWidth / 2, cocosHalf = c.minWidth / 2;
approx('落点半容差/画布宽', norm(webHalf, w.canvasW), norm(cocosHalf, c.canvasW));

console.log('\n=====================================');
if (failures === 0) {
    console.log('✅ 全部通过：两版手感规格已统一');
    process.exit(0);
} else {
    console.log(`❌ ${failures} 项未通过`);
    process.exit(1);
}

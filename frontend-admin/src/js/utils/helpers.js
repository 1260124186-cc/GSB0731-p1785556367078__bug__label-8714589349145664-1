/**
 * 辅助函数模块
 * 包含各种通用工具函数
 */

/**
 * 生成指定范围内的随机整数
 * @param {number} min 最小值（包含）
 * @param {number} max 最大值（包含）
 * @returns {number}
 */
export function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 生成指定范围内的随机浮点数
 * @param {number} min 最小值
 * @param {number} max 最大值
 * @returns {number}
 */
export function randomFloat(min, max) {
    return Math.random() * (max - min) + min;
}

/**
 * 限制数值在指定范围内
 * @param {number} value 值
 * @param {number} min 最小值
 * @param {number} max 最大值
 * @returns {number}
 */
export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

/**
 * 线性插值
 * @param {number} start 起始值
 * @param {number} end 结束值
 * @param {number} t 插值因子 (0-1)
 * @returns {number}
 */
export function lerp(start, end, t) {
    return start + (end - start) * clamp(t, 0, 1);
}

/**
 * 缓动函数 - 缓入缓出
 * @param {number} t 时间因子 (0-1)
 * @returns {number}
 */
export function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * 缓动函数 - 缓出
 * @param {number} t 时间因子 (0-1)
 * @returns {number}
 */
export function easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
}

/**
 * 缓动函数 - 缓出弹性
 * @param {number} t 时间因子 (0-1)
 * @returns {number}
 */
export function easeOutElastic(t) {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
}

/**
 * 缓动函数 - 缓出弹跳
 * @param {number} t 时间因子 (0-1)
 * @returns {number}
 */
export function easeOutBounce(t) {
    const n1 = 7.5625;
    const d1 = 2.75;

    if (t < 1 / d1) {
        return n1 * t * t;
    } else if (t < 2 / d1) {
        return n1 * (t -= 1.5 / d1) * t + 0.75;
    } else if (t < 2.5 / d1) {
        return n1 * (t -= 2.25 / d1) * t + 0.9375;
    } else {
        return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
}

/**
 * 检测两个矩形是否相交
 * @param {Object} rect1 矩形1 {x, y, width, height}
 * @param {Object} rect2 矩形2 {x, y, width, height}
 * @returns {boolean}
 */
export function rectIntersects(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

/**
 * 检测点是否在矩形内
 * @param {number} px 点的X坐标
 * @param {number} py 点的Y坐标
 * @param {Object} rect 矩形 {x, y, width, height}
 * @returns {boolean}
 */
export function pointInRect(px, py, rect) {
    return px >= rect.x && 
           px <= rect.x + rect.width && 
           py >= rect.y && 
           py <= rect.y + rect.height;
}

/**
 * 计算两点之间的距离
 * @param {number} x1 
 * @param {number} y1 
 * @param {number} x2 
 * @param {number} y2 
 * @returns {number}
 */
export function distance(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

/**
 * 角度转弧度
 * @param {number} degrees 
 * @returns {number}
 */
export function degreesToRadians(degrees) {
    return degrees * (Math.PI / 180);
}

/**
 * 弧度转角度
 * @param {number} radians 
 * @returns {number}
 */
export function radiansToDegrees(radians) {
    return radians * (180 / Math.PI);
}

/**
 * 防抖函数
 * @param {Function} func 函数
 * @param {number} wait 等待时间（毫秒）
 * @returns {Function}
 */
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * 节流函数
 * @param {Function} func 函数
 * @param {number} limit 时间限制（毫秒）
 * @returns {Function}
 */
export function throttle(func, limit) {
    let inThrottle;
    return function executedFunction(...args) {
        if (!inThrottle) {
            func(...args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

/**
 * 格式化数字，添加千位分隔符
 * @param {number} num 
 * @returns {string}
 */
export function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * 从本地存储获取数据
 * @param {string} key 键名
 * @param {*} defaultValue 默认值
 * @returns {*}
 */
export function getFromStorage(key, defaultValue = null) {
    try {
        const value = localStorage.getItem(key);
        return value !== null ? JSON.parse(value) : defaultValue;
    } catch (e) {
        console.warn('Error reading from localStorage:', e);
        return defaultValue;
    }
}

/**
 * 保存数据到本地存储
 * @param {string} key 键名
 * @param {*} value 值
 */
export function saveToStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.warn('Error saving to localStorage:', e);
    }
}

/**
 * 生成唯一ID
 * @returns {string}
 */
export function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * DOM 操作工具模块
 * 封装常用的 DOM 操作
 */

/**
 * 获取单个元素
 * @param {string} selector 选择器
 * @param {Element} parent 父元素
 * @returns {Element|null}
 */
export function $(selector, parent = document) {
    return parent.querySelector(selector);
}

/**
 * 获取多个元素
 * @param {string} selector 选择器
 * @param {Element} parent 父元素
 * @returns {NodeList}
 */
export function $$(selector, parent = document) {
    return parent.querySelectorAll(selector);
}

/**
 * 通过 ID 获取元素
 * @param {string} id 元素ID
 * @returns {Element|null}
 */
export function $id(id) {
    return document.getElementById(id);
}

/**
 * 创建元素
 * @param {string} tag 标签名
 * @param {Object} attrs 属性对象
 * @param {string|Element|Array} children 子元素
 * @returns {Element}
 */
export function createElement(tag, attrs = {}, children = null) {
    const element = document.createElement(tag);
    
    // 设置属性
    Object.entries(attrs).forEach(([key, value]) => {
        if (key === 'className') {
            element.className = value;
        } else if (key === 'style' && typeof value === 'object') {
            Object.assign(element.style, value);
        } else if (key.startsWith('on') && typeof value === 'function') {
            const event = key.slice(2).toLowerCase();
            element.addEventListener(event, value);
        } else if (key === 'dataset' && typeof value === 'object') {
            Object.entries(value).forEach(([dataKey, dataValue]) => {
                element.dataset[dataKey] = dataValue;
            });
        } else {
            element.setAttribute(key, value);
        }
    });
    
    // 添加子元素
    if (children) {
        if (typeof children === 'string') {
            element.textContent = children;
        } else if (children instanceof Element) {
            element.appendChild(children);
        } else if (Array.isArray(children)) {
            children.forEach(child => {
                if (typeof child === 'string') {
                    element.appendChild(document.createTextNode(child));
                } else if (child instanceof Element) {
                    element.appendChild(child);
                }
            });
        }
    }
    
    return element;
}

/**
 * 添加类名
 * @param {Element} element 元素
 * @param {...string} classNames 类名
 */
export function addClass(element, ...classNames) {
    element.classList.add(...classNames);
}

/**
 * 移除类名
 * @param {Element} element 元素
 * @param {...string} classNames 类名
 */
export function removeClass(element, ...classNames) {
    element.classList.remove(...classNames);
}

/**
 * 切换类名
 * @param {Element} element 元素
 * @param {string} className 类名
 * @param {boolean} force 强制添加或移除
 */
export function toggleClass(element, className, force) {
    element.classList.toggle(className, force);
}

/**
 * 检查是否有类名
 * @param {Element} element 元素
 * @param {string} className 类名
 * @returns {boolean}
 */
export function hasClass(element, className) {
    return element.classList.contains(className);
}

/**
 * 设置样式
 * @param {Element} element 元素
 * @param {Object} styles 样式对象
 */
export function setStyle(element, styles) {
    Object.assign(element.style, styles);
}

/**
 * 显示元素
 * @param {Element} element 元素
 * @param {string} display 显示方式
 */
export function show(element, display = 'block') {
    element.style.display = display;
}

/**
 * 隐藏元素
 * @param {Element} element 元素
 */
export function hide(element) {
    element.style.display = 'none';
}

/**
 * 切换元素显示/隐藏
 * @param {Element} element 元素
 * @param {string} display 显示方式
 */
export function toggle(element, display = 'block') {
    if (element.style.display === 'none') {
        element.style.display = display;
    } else {
        element.style.display = 'none';
    }
}

/**
 * 绑定事件
 * @param {Element} element 元素
 * @param {string} event 事件名
 * @param {Function} handler 处理函数
 * @param {Object} options 选项
 */
export function on(element, event, handler, options = {}) {
    element.addEventListener(event, handler, options);
}

/**
 * 解绑事件
 * @param {Element} element 元素
 * @param {string} event 事件名
 * @param {Function} handler 处理函数
 */
export function off(element, event, handler) {
    element.removeEventListener(event, handler);
}

/**
 * 一次性事件
 * @param {Element} element 元素
 * @param {string} event 事件名
 * @param {Function} handler 处理函数
 */
export function once(element, event, handler) {
    element.addEventListener(event, handler, { once: true });
}

/**
 * 获取元素位置和尺寸
 * @param {Element} element 元素
 * @returns {DOMRect}
 */
export function getRect(element) {
    return element.getBoundingClientRect();
}

/**
 * 清空元素内容
 * @param {Element} element 元素
 */
export function empty(element) {
    element.innerHTML = '';
}

/**
 * 设置元素文本
 * @param {Element} element 元素
 * @param {string} text 文本
 */
export function setText(element, text) {
    element.textContent = text;
}

/**
 * 设置元素 HTML
 * @param {Element} element 元素
 * @param {string} html HTML 内容
 */
export function setHTML(element, html) {
    element.innerHTML = html;
}

/**
 * 等待 DOM 加载完成
 * @param {Function} callback 回调函数
 */
export function ready(callback) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', callback);
    } else {
        callback();
    }
}

/**
 * 请求动画帧
 * @param {Function} callback 回调函数
 * @returns {number} 动画帧 ID
 */
export function raf(callback) {
    return requestAnimationFrame(callback);
}

/**
 * 取消动画帧
 * @param {number} id 动画帧 ID
 */
export function cancelRaf(id) {
    cancelAnimationFrame(id);
}

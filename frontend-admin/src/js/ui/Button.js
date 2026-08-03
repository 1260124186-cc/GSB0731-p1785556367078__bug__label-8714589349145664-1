/**
 * Button 按钮组件
 * 仿 Element Plus Button 组件
 */

import { addClass, removeClass, hasClass } from '../utils/dom.js';

class Button {
    /**
     * @param {HTMLButtonElement} element 按钮元素
     */
    constructor(element) {
        this.element = element;
        this.originalContent = element.innerHTML;
        this._loading = false;
        this._disabled = false;
    }

    /**
     * 设置加载状态
     * @param {boolean} loading 是否加载中
     */
    setLoading(loading) {
        this._loading = loading;
        
        if (loading) {
            addClass(this.element, 'el-button--loading');
            this.element.disabled = true;
            
            // 添加加载图标
            const icon = this.element.querySelector('.el-button__icon');
            if (icon) {
                icon.innerHTML = `
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                        <path d="M12 4V2A10 10 0 0 0 2 12h2a8 8 0 0 1 8-8z"/>
                    </svg>
                `;
            }
        } else {
            removeClass(this.element, 'el-button--loading');
            if (!this._disabled) {
                this.element.disabled = false;
            }
            
            // 恢复原始内容
            this.element.innerHTML = this.originalContent;
        }
    }

    /**
     * 获取加载状态
     * @returns {boolean}
     */
    isLoading() {
        return this._loading;
    }

    /**
     * 设置禁用状态
     * @param {boolean} disabled 是否禁用
     */
    setDisabled(disabled) {
        this._disabled = disabled;
        this.element.disabled = disabled || this._loading;
        
        if (disabled) {
            addClass(this.element, 'el-button--disabled');
        } else {
            removeClass(this.element, 'el-button--disabled');
        }
    }

    /**
     * 获取禁用状态
     * @returns {boolean}
     */
    isDisabled() {
        return this._disabled;
    }

    /**
     * 设置按钮文本
     * @param {string} text 文本内容
     */
    setText(text) {
        const textSpan = this.element.querySelector('span:not(.el-button__icon)');
        if (textSpan) {
            textSpan.textContent = text;
        }
    }

    /**
     * 添加点击事件
     * @param {Function} handler 事件处理函数
     */
    onClick(handler) {
        this.element.addEventListener('click', (e) => {
            if (!this._loading && !this._disabled) {
                handler(e);
            }
        });
    }

    /**
     * 触发点击
     */
    click() {
        if (!this._loading && !this._disabled) {
            this.element.click();
        }
    }

    /**
     * 获取按钮元素
     * @returns {HTMLButtonElement}
     */
    getElement() {
        return this.element;
    }
}

/**
 * 创建按钮实例
 * @param {string|HTMLButtonElement} selector 选择器或元素
 * @returns {Button}
 */
export function createButton(selector) {
    const element = typeof selector === 'string' 
        ? document.querySelector(selector) 
        : selector;
    
    if (!element) {
        throw new Error('Button element not found');
    }
    
    return new Button(element);
}

export default Button;

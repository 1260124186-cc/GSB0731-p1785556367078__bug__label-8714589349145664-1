/**
 * Toast 消息提示组件
 * 仿 Element Plus Message 组件
 */

import { $id, createElement, addClass, removeClass } from '../utils/dom.js';

class Toast {
    constructor() {
        this.container = $id('toastContainer');
        this.queue = [];
        this.maxVisible = 5;
    }

    /**
     * 显示消息
     * @param {Object} options 配置选项
     * @param {string} options.message 消息内容
     * @param {string} options.type 消息类型 (success/warning/error/info)
     * @param {number} options.duration 显示时长（毫秒）
     * @param {boolean} options.showIcon 是否显示图标
     */
    show(options) {
        const {
            message = '',
            type = 'info',
            duration = 3000,
            showIcon = true
        } = options;

        // 创建 Toast 元素
        const toast = this._createToastElement(message, type, showIcon);
        
        // 添加到容器
        this.container.appendChild(toast);
        this.queue.push(toast);

        // 控制最大显示数量
        if (this.queue.length > this.maxVisible) {
            this._removeToast(this.queue[0]);
        }

        // 自动关闭
        if (duration > 0) {
            setTimeout(() => {
                this._removeToast(toast);
            }, duration);
        }

        return toast;
    }

    /**
     * 创建 Toast 元素
     * @private
     */
    _createToastElement(message, type, showIcon) {
        const iconMap = {
            success: '✓',
            warning: '⚠',
            error: '✕',
            info: 'ℹ'
        };

        const toast = createElement('div', {
            className: `el-toast el-toast--${type}`
        });

        if (showIcon) {
            const icon = createElement('span', {
                className: 'el-toast__icon'
            }, iconMap[type] || iconMap.info);
            toast.appendChild(icon);
        }

        const content = createElement('span', {
            className: 'el-toast__content'
        }, message);
        toast.appendChild(content);

        return toast;
    }

    /**
     * 移除 Toast
     * @private
     */
    _removeToast(toast) {
        if (!toast || !toast.parentNode) return;

        addClass(toast, 'el-toast--fade-out');
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
            const index = this.queue.indexOf(toast);
            if (index > -1) {
                this.queue.splice(index, 1);
            }
        }, 300);
    }

    /**
     * 成功消息
     * @param {string} message 消息内容
     * @param {number} duration 显示时长
     */
    success(message, duration = 3000) {
        return this.show({ message, type: 'success', duration });
    }

    /**
     * 警告消息
     * @param {string} message 消息内容
     * @param {number} duration 显示时长
     */
    warning(message, duration = 3000) {
        return this.show({ message, type: 'warning', duration });
    }

    /**
     * 错误消息
     * @param {string} message 消息内容
     * @param {number} duration 显示时长
     */
    error(message, duration = 3000) {
        return this.show({ message, type: 'error', duration });
    }

    /**
     * 信息消息
     * @param {string} message 消息内容
     * @param {number} duration 显示时长
     */
    info(message, duration = 3000) {
        return this.show({ message, type: 'info', duration });
    }

    /**
     * 清除所有消息
     */
    clearAll() {
        this.queue.forEach(toast => this._removeToast(toast));
    }
}

// 导出单例
export const toast = new Toast();
export default toast;

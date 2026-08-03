/**
 * Modal 模态框组件
 * 仿 Element Plus Dialog 组件
 */

import { $id, createElement, addClass, removeClass, on, off } from '../utils/dom.js';

class Modal {
    constructor() {
        this.container = $id('modalContainer');
        this.currentModal = null;
        this._onEscapeKeyDown = this._handleEscapeKey.bind(this);
    }

    /**
     * 显示模态框
     * @param {Object} options 配置选项
     */
    show(options) {
        const {
            title = '',
            content = '',
            showClose = true,
            closeOnClickOverlay = true,
            closeOnEscape = true,
            footer = null,
            onClose = null,
            width = '500px'
        } = options;

        // 关闭已有的模态框
        if (this.currentModal) {
            this.close();
        }

        // 创建模态框
        const modal = this._createModal({
            title,
            content,
            showClose,
            footer,
            width
        });

        // 保存当前模态框信息
        this.currentModal = {
            element: modal,
            onClose,
            closeOnEscape
        };

        // 添加到容器
        this.container.innerHTML = '';
        this.container.appendChild(this._createOverlay(closeOnClickOverlay));
        this.container.appendChild(modal);
        addClass(this.container, 'modal-container--visible');

        // 绑定键盘事件
        if (closeOnEscape) {
            on(document, 'keydown', this._onEscapeKeyDown);
        }

        // 禁止背景滚动
        document.body.style.overflow = 'hidden';

        return this;
    }

    /**
     * 创建遮罩层
     * @private
     */
    _createOverlay(closeOnClick) {
        const overlay = createElement('div', {
            className: 'modal-overlay'
        });

        if (closeOnClick) {
            on(overlay, 'click', () => this.close());
        }

        return overlay;
    }

    /**
     * 创建模态框
     * @private
     */
    _createModal(options) {
        const { title, content, showClose, footer, width } = options;

        const modal = createElement('div', {
            className: 'el-modal',
            style: { width }
        });

        // 头部
        if (title || showClose) {
            const header = createElement('div', { className: 'el-modal__header' });
            
            if (title) {
                const titleEl = createElement('h3', { className: 'el-modal__title' }, title);
                header.appendChild(titleEl);
            }
            
            if (showClose) {
                const closeBtn = createElement('button', {
                    className: 'el-modal__close',
                    onClick: () => this.close()
                });
                closeBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                        <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                    </svg>
                `;
                header.appendChild(closeBtn);
            }
            
            modal.appendChild(header);
        }

        // 内容
        const body = createElement('div', { className: 'el-modal__body' });
        if (typeof content === 'string') {
            body.innerHTML = content;
        } else if (content instanceof Element) {
            body.appendChild(content);
        }
        modal.appendChild(body);

        // 底部
        if (footer) {
            const footerEl = createElement('div', { className: 'el-modal__footer' });
            if (typeof footer === 'string') {
                footerEl.innerHTML = footer;
            } else if (footer instanceof Element) {
                footerEl.appendChild(footer);
            } else if (Array.isArray(footer)) {
                footer.forEach(item => {
                    if (item instanceof Element) {
                        footerEl.appendChild(item);
                    }
                });
            }
            modal.appendChild(footerEl);
        }

        return modal;
    }

    /**
     * 处理 Escape 键
     * @private
     */
    _handleEscapeKey(e) {
        if (e.key === 'Escape' && this.currentModal && this.currentModal.closeOnEscape) {
            this.close();
        }
    }

    /**
     * 关闭模态框
     */
    close() {
        if (!this.currentModal) return;

        // 执行关闭回调
        if (this.currentModal.onClose) {
            this.currentModal.onClose();
        }

        // 移除键盘事件
        off(document, 'keydown', this._onEscapeKeyDown);

        // 移除模态框
        removeClass(this.container, 'modal-container--visible');
        this.container.innerHTML = '';
        this.currentModal = null;

        // 恢复背景滚动
        document.body.style.overflow = '';
    }

    /**
     * 确认框
     * @param {Object} options 配置选项
     */
    confirm(options) {
        const {
            title = '提示',
            content = '',
            confirmText = '确定',
            cancelText = '取消',
            onConfirm = null,
            onCancel = null
        } = options;

        // 创建按钮
        const cancelBtn = createElement('button', {
            className: 'el-button el-button--default',
            onClick: () => {
                this.close();
                if (onCancel) onCancel();
            }
        }, cancelText);

        const confirmBtn = createElement('button', {
            className: 'el-button el-button--primary',
            onClick: () => {
                this.close();
                if (onConfirm) onConfirm();
            }
        }, confirmText);

        return this.show({
            title,
            content,
            footer: [cancelBtn, confirmBtn],
            closeOnClickOverlay: false,
            onClose: onCancel
        });
    }

    /**
     * 提示框
     * @param {Object} options 配置选项
     */
    alert(options) {
        const {
            title = '提示',
            content = '',
            confirmText = '确定',
            onConfirm = null
        } = options;

        const confirmBtn = createElement('button', {
            className: 'el-button el-button--primary',
            onClick: () => {
                this.close();
                if (onConfirm) onConfirm();
            }
        }, confirmText);

        return this.show({
            title,
            content,
            footer: [confirmBtn],
            closeOnClickOverlay: false
        });
    }
}

// 导出单例
export const modal = new Modal();
export default modal;

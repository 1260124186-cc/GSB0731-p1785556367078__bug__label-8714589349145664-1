/**
 * Score 分数显示组件
 * 管理分数的显示和动画
 */

import { $id, addClass, removeClass } from '../utils/dom.js';
import { formatNumber, getFromStorage, saveToStorage } from '../utils/helpers.js';
import { GameConfig } from '../config.js';

class Score {
    constructor() {
        // 分数显示元素
        this.currentScoreEl = $id('currentScore');
        this.statusScoreEl = $id('statusScore');
        this.statusBestScoreEl = $id('statusBestScore');
        this.finalScoreEl = $id('finalScore');
        this.bestScoreEl = $id('bestScore');
        this.scoreCommentEl = $id('scoreComment');
        this.newRecordTipEl = $id('newRecordTip');
        
        // 分数状态
        this._score = 0;
        this._bestScore = this._loadBestScore();
        
        // 初始化显示
        this._updateDisplay();
    }

    /**
     * 获取当前分数
     * @returns {number}
     */
    get score() {
        return this._score;
    }

    /**
     * 设置当前分数
     * @param {number} value 分数值
     */
    set score(value) {
        this._score = Math.max(0, value);
        this._updateDisplay();
        this._animateScoreChange();
    }

    /**
     * 获取最高分
     * @returns {number}
     */
    get bestScore() {
        return this._bestScore;
    }

    /**
     * 增加分数
     * @param {number} points 增加的分数
     */
    add(points = 1) {
        this.score = this._score + points;
    }

    /**
     * 重置分数
     */
    reset() {
        this._score = 0;
        this._updateDisplay();
    }

    /**
     * 检查并更新最高分
     * @returns {boolean} 是否创造新记录
     */
    checkBestScore() {
        if (this._score > this._bestScore) {
            this._bestScore = this._score;
            this._saveBestScore();
            this._updateDisplay();
            return true;
        }
        return false;
    }

    /**
     * 更新最终得分显示
     */
    updateFinalScore() {
        const isNewRecord = this.checkBestScore();
        
        if (this.finalScoreEl) {
            this.finalScoreEl.textContent = formatNumber(this._score);
            // 添加动画效果
            this.finalScoreEl.style.transform = 'scale(0)';
            setTimeout(() => {
                this.finalScoreEl.style.transition = 'transform 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)';
                this.finalScoreEl.style.transform = 'scale(1)';
            }, 100);
        }
        
        if (this.bestScoreEl) {
            this.bestScoreEl.textContent = formatNumber(this._bestScore);
        }
        
        // 更新得分评价
        if (this.scoreCommentEl) {
            this.scoreCommentEl.textContent = this._getScoreComment(this._score);
        }
        
        // 显示/隐藏新纪录提示
        if (this.newRecordTipEl) {
            if (isNewRecord) {
                addClass(this.newRecordTipEl, 'show');
            } else {
                removeClass(this.newRecordTipEl, 'show');
            }
        }
        
        return isNewRecord;
    }
    
    /**
     * 根据分数获取评价
     * @private
     */
    _getScoreComment(score) {
        if (score === 0) return '下次加油！';
        if (score < 5) return '继续努力！';
        if (score < 10) return '表现不错！';
        if (score < 20) return '很厉害！';
        if (score < 30) return '超级棒！';
        if (score < 50) return '大神级别！';
        return '无敌了！';
    }

    /**
     * 更新所有显示
     * @private
     */
    _updateDisplay() {
        const scoreText = formatNumber(this._score);
        const bestText = formatNumber(this._bestScore);
        
        if (this.currentScoreEl) {
            this.currentScoreEl.textContent = scoreText;
        }
        
        if (this.statusScoreEl) {
            this.statusScoreEl.textContent = scoreText;
        }
        
        if (this.statusBestScoreEl) {
            this.statusBestScoreEl.textContent = bestText;
        }
    }

    /**
     * 分数变化动画
     * @private
     */
    _animateScoreChange() {
        // 头部分数动画
        if (this.currentScoreEl) {
            addClass(this.currentScoreEl, 'animate-bounce');
            setTimeout(() => {
                removeClass(this.currentScoreEl, 'animate-bounce');
            }, 500);
        }
        
        // 状态栏分数动画
        if (this.statusScoreEl) {
            addClass(this.statusScoreEl, 'animate-bounce');
            setTimeout(() => {
                removeClass(this.statusScoreEl, 'animate-bounce');
            }, 500);
        }
    }

    /**
     * 加载最高分
     * @private
     */
    _loadBestScore() {
        const value = getFromStorage(GameConfig.storage.bestScore, 0);
        // 防止存储内容被污染后出现 NaN/非法值
        return (typeof value === 'number' && Number.isFinite(value) && value > 0)
            ? Math.floor(value)
            : 0;
    }

    /**
     * 保存最高分
     * @private
     */
    _saveBestScore() {
        saveToStorage(GameConfig.storage.bestScore, this._bestScore);
    }

    /**
     * 清除最高分记录
     */
    clearBestScore() {
        this._bestScore = 0;
        this._saveBestScore();
        this._updateDisplay();
    }
}

// 导出单例
export const score = new Score();
export default score;

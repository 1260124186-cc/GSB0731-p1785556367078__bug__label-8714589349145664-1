/**
 * Score 分数显示组件
 * 管理分数的显示和动画
 */

import { $id, addClass, removeClass } from '../utils/dom.js';
import { formatNumber, getFromStorage, saveToStorage } from '../utils/helpers.js';
import { GameConfig } from '../config.js';

class Score {
    constructor() {
        this.currentScoreEl = $id('currentScore');
        this.statusScoreEl = $id('statusScore');
        this.statusBestScoreEl = $id('statusBestScore');
        this.finalScoreEl = $id('finalScore');
        this.bestScoreEl = $id('bestScore');
        this.scoreCommentEl = $id('scoreComment');
        this.newRecordTipEl = $id('newRecordTip');

        this._score = 0;
        this._bestScore = this._loadBestScore();

        this._animTimers = [];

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
        this._clearAnimTimers();
        this._score = 0;
        this._updateDisplay();
        if (this.newRecordTipEl) {
            removeClass(this.newRecordTipEl, 'show');
        }
        if (this.finalScoreEl) {
            this.finalScoreEl.style.transition = '';
            this.finalScoreEl.style.transform = '';
        }
        if (this.currentScoreEl) {
            removeClass(this.currentScoreEl, 'animate-bounce');
        }
        if (this.statusScoreEl) {
            removeClass(this.statusScoreEl, 'animate-bounce');
        }
    }

    _clearAnimTimers() {
        for (const t of this._animTimers) {
            clearTimeout(t);
        }
        this._animTimers = [];
    }

    _trackTimer(fn, delay) {
        const id = setTimeout(() => {
            this._animTimers = this._animTimers.filter(t => t !== id);
            fn();
        }, delay);
        this._animTimers.push(id);
        return id;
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
            this.finalScoreEl.style.transition = '';
            this.finalScoreEl.style.transform = 'scale(0)';
            this._trackTimer(() => {
                if (this.finalScoreEl) {
                    this.finalScoreEl.style.transition = 'transform 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)';
                    this.finalScoreEl.style.transform = 'scale(1)';
                }
            }, 50);
        }

        if (this.bestScoreEl) {
            this.bestScoreEl.textContent = formatNumber(this._bestScore);
        }

        if (this.scoreCommentEl) {
            this.scoreCommentEl.textContent = this._getScoreComment(this._score);
        }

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
        if (this.currentScoreEl) {
            addClass(this.currentScoreEl, 'animate-bounce');
            this._trackTimer(() => {
                removeClass(this.currentScoreEl, 'animate-bounce');
            }, 500);
        }

        if (this.statusScoreEl) {
            addClass(this.statusScoreEl, 'animate-bounce');
            this._trackTimer(() => {
                removeClass(this.statusScoreEl, 'animate-bounce');
            }, 500);
        }
    }

    /**
     * 加载最高分
     * @private
     */
    _loadBestScore() {
        try {
            const raw = localStorage.getItem(GameConfig.storage.bestScore);
            if (raw === null) return 0;
            const parsed = Number(raw);
            if (!Number.isFinite(parsed) || parsed < 0) return 0;
            return Math.floor(parsed);
        } catch (e) {
            console.warn('Error reading best score:', e);
            return 0;
        }
    }

    _saveBestScore() {
        try {
            localStorage.setItem(GameConfig.storage.bestScore, String(this._bestScore));
        } catch (e) {
            console.warn('Error saving best score:', e);
        }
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

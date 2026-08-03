/**
 * 跳一跳游戏 - 主入口
 * Jump Jump Game - Main Entry
 */

import { Game } from './game/Game.js';
import { createButton } from './ui/Button.js';
import toast from './ui/Toast.js';
import { $id, ready } from './utils/dom.js';

// 游戏实例
let game = null;

/**
 * 初始化游戏
 */
function initGame() {
    // 创建游戏实例
    game = new Game('gameCanvas');
    
    // 获取按钮元素
    const startBtn = $id('startBtn');
    const restartBtn = $id('restartBtn');
    
    // 绑定开始按钮
    if (startBtn) {
        const startButton = createButton(startBtn);
        startButton.onClick(() => {
            startButton.setLoading(true);
            
            // 模拟加载效果
            setTimeout(() => {
                startButton.setLoading(false);
                game.start();
            }, 300);
        });
    }
    
    // 绑定再玩一局按钮
    if (restartBtn) {
        const restartButton = createButton(restartBtn);
        restartButton.onClick(() => {
            restartButton.setLoading(true);
            
            setTimeout(() => {
                restartButton.setLoading(false);
                game.start();
            }, 300);
        });
    }
    
    // 绑定键盘快捷键
    document.addEventListener('keydown', handleKeyDown);
    
    // 显示欢迎提示
    setTimeout(() => {
        toast.info('欢迎来到跳一跳游戏！', 2000);
    }, 500);
    
    console.log('🎮 跳一跳游戏已初始化');
}

/**
 * 处理键盘事件
 */
function handleKeyDown(e) {
    if (!game) return;
    
    switch (e.key) {
        case 'Enter':
        case ' ':
            // 空格或回车开始游戏
            if (game.state === 'idle') {
                game.start();
            }
            break;
            
        case 'r':
        case 'R':
            // R 键重新开始
            if (game.state === 'gameover') {
                game.start();
            }
            break;
            
        case 'Escape':
        case 'p':
        case 'P':
            // ESC / P 键暂停/继续（与 Cocos 版口径一致）
            if (game.state === 'playing') {
                game.pause();
            } else if (game.state === 'paused') {
                game.resume();
            }
            break;
            
        case 'h':
        case 'H':
            // H 键返回首页
            if (game.state === 'gameover' || game.state === 'paused') {
                game.backToHome();
            }
            break;

        case 'd':
        case 'D':
            // D 键切换轻量诊断浮层
            game.toggleDebug();
            break;
    }
}

/**
 * 页面卸载时清理
 */
function cleanup() {
    if (game) {
        game.destroy();
        game = null;
    }
    
    document.removeEventListener('keydown', handleKeyDown);
}

// DOM 加载完成后初始化
ready(() => {
    initGame();
});

// 页面卸载时清理
window.addEventListener('beforeunload', cleanup);

// 导出游戏实例（用于调试）
window.__game = () => game;

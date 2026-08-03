/**
 * 跳一跳游戏 - 主入口
 * Jump Jump Game - Main Entry
 */

import { Game } from './game/Game.js';
import { createButton } from './ui/Button.js';
import toast from './ui/Toast.js';
import { $id, ready } from './utils/dom.js';

let game = null;
let welcomeToastShown = false;

function initGame() {
    game = new Game('gameCanvas');

    const startBtn = $id('startBtn');
    const restartBtn = $id('restartBtn');

    if (startBtn) {
        const startButton = createButton(startBtn);
        startButton.onClick(() => {
            game.start();
        });
    }

    if (restartBtn) {
        const restartButton = createButton(restartBtn);
        restartButton.onClick(() => {
            game.start();
        });
    }

    document.addEventListener('keydown', handleKeyDown);

    if (!welcomeToastShown) {
        welcomeToastShown = true;
        setTimeout(() => {
            toast.info('欢迎来到跳一跳游戏！', 2000);
        }, 500);
    }

    console.log('🎮 跳一跳游戏已初始化');
}

function handleKeyDown(e) {
    if (!game) return;

    switch (e.key) {
        case 'Enter':
        case ' ':
            e.preventDefault();
            if (game.state === 'idle') {
                game.start();
            }
            break;

        case 'r':
        case 'R':
            if (game.state === 'gameover') {
                game.start();
            }
            break;

        case 'Escape':
            if (game.state === 'playing') {
                game.pause();
            } else if (game.state === 'paused') {
                game.resume();
            }
            break;

        case 'h':
        case 'H':
            if (game.state === 'gameover' || game.state === 'paused') {
                game.backToHome();
            }
            break;
    }
}

function cleanup() {
    if (game) {
        game.destroy();
        game = null;
    }
    document.removeEventListener('keydown', handleKeyDown);
}

ready(() => {
    initGame();
});

window.addEventListener('beforeunload', cleanup);

window.__game = () => game;

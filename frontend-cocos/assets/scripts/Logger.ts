/**
 * 日志管理器
 * Logger Manager
 *
 * @author Jump Game Team
 * @description 统一的日志输出管理，支持不同级别和模块标识
 */

import { log, warn, error, debug } from 'cc';

/**
 * 日志级别枚举
 */
export enum LogLevel {
    DEBUG = 0,
    INFO = 1,
    WARN = 2,
    ERROR = 3,
    NONE = 4
}

/**
 * 日志模块标识
 */
export enum LogModule {
    GAME = 'Game',
    PLAYER = 'Player',
    PLATFORM = 'Platform',
    UI = 'UI',
    INPUT = 'Input',
    PHYSICS = 'Physics',
    STORAGE = 'Storage'
}

/**
 * 日志配置
 */
const LogConfig = {
    /** 当前日志级别（低于此级别的日志不输出） */
    level: LogLevel.DEBUG,
    /** 是否显示时间戳 */
    showTimestamp: true,
    /** 是否显示模块名 */
    showModule: true,
    /** 是否在生产环境禁用日志 */
    disableInProduction: false
};

/**
 * 日志管理器类
 */
export class Logger {
    private module: LogModule;

    /**
     * 构造函数
     * @param module 模块标识
     */
    constructor(module: LogModule) {
        this.module = module;
    }

    /**
     * 格式化日志前缀
     */
    private formatPrefix(level: string): string {
        const parts: string[] = [];

        if (LogConfig.showTimestamp) {
            const now = new Date();
            const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}.${now.getMilliseconds().toString().padStart(3, '0')}`;
            parts.push(`[${time}]`);
        }

        parts.push(`[${level}]`);

        if (LogConfig.showModule) {
            parts.push(`[${this.module}]`);
        }

        return parts.join(' ');
    }

    /**
     * 检查是否应该输出日志
     */
    private shouldLog(level: LogLevel): boolean {
        if (LogConfig.disableInProduction) {
            // 可以在这里添加生产环境检测逻辑
            return false;
        }
        return level >= LogConfig.level;
    }

    /**
     * 调试日志
     * @param message 日志消息
     * @param data 附加数据
     */
    debug(message: string, data?: any): void {
        if (!this.shouldLog(LogLevel.DEBUG)) return;

        const prefix = this.formatPrefix('DEBUG');
        if (data !== undefined) {
            debug(`${prefix} ${message}`, data);
        } else {
            debug(`${prefix} ${message}`);
        }
    }

    /**
     * 信息日志
     * @param message 日志消息
     * @param data 附加数据
     */
    info(message: string, data?: any): void {
        if (!this.shouldLog(LogLevel.INFO)) return;

        const prefix = this.formatPrefix('INFO');
        if (data !== undefined) {
            log(`${prefix} ${message}`, data);
        } else {
            log(`${prefix} ${message}`);
        }
    }

    /**
     * 警告日志
     * @param message 日志消息
     * @param data 附加数据
     */
    warning(message: string, data?: any): void {
        if (!this.shouldLog(LogLevel.WARN)) return;

        const prefix = this.formatPrefix('WARN');
        if (data !== undefined) {
            warn(`${prefix} ${message}`, data);
        } else {
            warn(`${prefix} ${message}`);
        }
    }

    /**
     * 错误日志
     * @param message 日志消息
     * @param data 附加数据
     */
    error(message: string, data?: any): void {
        if (!this.shouldLog(LogLevel.ERROR)) return;

        const prefix = this.formatPrefix('ERROR');
        if (data !== undefined) {
            error(`${prefix} ${message}`, data);
        } else {
            error(`${prefix} ${message}`);
        }
    }

    /**
     * 游戏事件日志（特殊格式，用于关键游戏事件）
     * @param event 事件名称
     * @param details 事件详情
     */
    event(event: string, details?: Record<string, any>): void {
        if (!this.shouldLog(LogLevel.INFO)) return;

        const prefix = this.formatPrefix('EVENT');
        const detailStr = details ? ` | ${JSON.stringify(details)}` : '';
        log(`${prefix} ★ ${event}${detailStr}`);
    }

    /**
     * 性能日志
     * @param operation 操作名称
     * @param duration 耗时（毫秒）
     */
    perf(operation: string, duration: number): void {
        if (!this.shouldLog(LogLevel.DEBUG)) return;

        const prefix = this.formatPrefix('PERF');
        log(`${prefix} ${operation}: ${duration.toFixed(2)}ms`);
    }
}

/**
 * 创建模块日志器
 * @param module 模块标识
 * @returns Logger实例
 */
export function createLogger(module: LogModule): Logger {
    return new Logger(module);
}

/**
 * 设置全局日志级别
 * @param level 日志级别
 */
export function setLogLevel(level: LogLevel): void {
    LogConfig.level = level;
    log(`[Logger] Log level set to: ${LogLevel[level]}`);
}

/**
 * 禁用所有日志
 */
export function disableLogging(): void {
    LogConfig.level = LogLevel.NONE;
}

/**
 * 启用调试模式（输出所有日志）
 */
export function enableDebugMode(): void {
    LogConfig.level = LogLevel.DEBUG;
    log('[Logger] Debug mode enabled');
}

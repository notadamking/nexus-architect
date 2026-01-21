import { mkdir, appendFile } from 'fs/promises';
import { join } from 'path';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  ts: string;
  level: LogLevel;
  message: string;
  context?: Record<string, unknown>;
}

export class Logger {
  private cacheDir: string;
  private logFile: string;
  private initialized = false;

  constructor(nexusDir: string) {
    this.cacheDir = join(nexusDir, 'cache');
    this.logFile = join(this.cacheDir, 'engine.log');
  }

  async initialize(): Promise<void> {
    await mkdir(this.cacheDir, { recursive: true });
    this.initialized = true;
  }

  async log(level: LogLevel, message: string, context?: Record<string, unknown>): Promise<void> {
    const entry: LogEntry = {
      ts: new Date().toISOString(),
      level,
      message,
      context,
    };

    // Log to stdout
    const prefix = this.getLevelPrefix(level);
    const contextStr = context ? ` ${JSON.stringify(context)}` : '';
    console.log(`${entry.ts} ${prefix} ${message}${contextStr}`);

    // Write to file if initialized
    if (this.initialized) {
      try {
        await appendFile(this.logFile, JSON.stringify(entry) + '\n');
      } catch {
        // Silently fail file writes to avoid cascading errors
      }
    }
  }

  async debug(message: string, context?: Record<string, unknown>): Promise<void> {
    await this.log('debug', message, context);
  }

  async info(message: string, context?: Record<string, unknown>): Promise<void> {
    await this.log('info', message, context);
  }

  async warn(message: string, context?: Record<string, unknown>): Promise<void> {
    await this.log('warn', message, context);
  }

  async error(message: string, context?: Record<string, unknown>): Promise<void> {
    await this.log('error', message, context);
  }

  private getLevelPrefix(level: LogLevel): string {
    switch (level) {
      case 'debug': return '[DEBUG]';
      case 'info':  return '[INFO] ';
      case 'warn':  return '[WARN] ';
      case 'error': return '[ERROR]';
    }
  }
}

// Global logger instance - must be set via setGlobalLogger
let globalLogger: Logger | null = null;

export function setGlobalLogger(logger: Logger): void {
  globalLogger = logger;
}

export function getLogger(): Logger | null {
  return globalLogger;
}

// Convenience functions that use the global logger
export async function log(level: LogLevel, message: string, context?: Record<string, unknown>): Promise<void> {
  if (globalLogger) {
    await globalLogger.log(level, message, context);
  } else {
    // Fallback to console
    console.log(`${new Date().toISOString()} [${level.toUpperCase()}] ${message}`);
  }
}

export async function logInfo(message: string, context?: Record<string, unknown>): Promise<void> {
  await log('info', message, context);
}

export async function logDebug(message: string, context?: Record<string, unknown>): Promise<void> {
  await log('debug', message, context);
}

export async function logWarn(message: string, context?: Record<string, unknown>): Promise<void> {
  await log('warn', message, context);
}

export async function logError(message: string, context?: Record<string, unknown>): Promise<void> {
  await log('error', message, context);
}

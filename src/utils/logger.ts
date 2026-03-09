export type LogLevel = 'info' | 'warn' | 'error' | 'debug'

export interface Logger {
  info(message: string, extra?: Record<string, any>): void
  warn(message: string, extra?: Record<string, any>): void
  error(message: string, extra?: Record<string, any>): void
  debug(message: string, extra?: Record<string, any>): void
}

export class ConsoleLogger implements Logger {
  private service = 'qq-notify'

  private log(level: LogLevel, message: string, extra?: Record<string, any>): void {
    const timestamp = new Date().toISOString()
    const extraStr = extra ? ` ${JSON.stringify(extra)}` : ''
    const logMessage = `[${timestamp}] [${this.service}] [${level.toUpperCase()}] ${message}${extraStr}`
    
    // 多种输出方式确保能看到
    console.log(logMessage)
    console.error(logMessage)  // 也输出到 stderr
    console.warn(logMessage)   // 也输出到 warn
  }

  info(message: string, extra?: Record<string, any>): void {
    this.log('info', message, extra)
  }

  warn(message: string, extra?: Record<string, any>): void {
    this.log('warn', message, extra)
  }

  error(message: string, extra?: Record<string, any>): void {
    this.log('error', message, extra)
  }

  debug(message: string, extra?: Record<string, any>): void {
    this.log('debug', message, extra)
  }
}

import { writeFileSync, appendFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import type { Logger } from './logger.js'

export class FileLogger implements Logger {
  private logFile: string
  private service = 'qq-notify'

  constructor(
    private logDir: string = 'logs',
    private openCodeClient?: any
  ) {
    // 确保日志目录存在
    if (!existsSync(this.logDir)) {
      mkdirSync(this.logDir, { recursive: true })
    }
    
    // 创建日志文件（按日期）
    const date = new Date().toISOString().split('T')[0]
    this.logFile = join(this.logDir, `qq-notify-${date}.log`)
    
    // 写入日志头部
    this.writeLog('=== QQ Notify Plugin 日志启动 ===')
    this.writeLog(`日志文件: ${this.logFile}`)
    this.writeLog(`启动时间: ${new Date().toLocaleString('zh-CN')}`)
    this.writeLog('')
  }

  private writeLog(message: string): void {
    const logLine = `${message}\n`
    try {
      appendFileSync(this.logFile, logLine, 'utf-8')
    } catch (error) {
      // 如果文件写入失败，至少输出到控制台
      console.error(`[FileLogger Error] 无法写入日志: ${error}`)
      console.log(message)
    }
  }

  private formatLog(level: string, message: string, extra?: Record<string, any>): string {
    const timestamp = new Date().toISOString()
    const extraStr = extra ? ` ${JSON.stringify(extra)}` : ''
    return `[${timestamp}] [${this.service}] [${level.toUpperCase()}] ${message}${extraStr}`
  }

  private async logToOpenCode(level: string, message: string, extra?: Record<string, any>): Promise<void> {
    if (this.openCodeClient) {
      try {
        await this.openCodeClient.app.log({
          body: {
            service: this.service,
            level,
            message,
            ...(extra && { extra })
          }
        })
      } catch (error) {
        // 如果 OpenCode 日志失败，不影响文件日志
        console.error('[OpenCode Log Error]', error)
      }
    }
  }

  info(message: string, extra?: Record<string, any>): void {
    const logLine = this.formatLog('info', message, extra)
    this.writeLog(logLine)
    // 异步发送到 OpenCode，不阻塞
    this.logToOpenCode('info', message, extra).catch(() => {})
    // 同时输出到控制台（方便调试）
    console.log(logLine)
  }

  warn(message: string, extra?: Record<string, any>): void {
    const logLine = this.formatLog('warn', message, extra)
    this.writeLog(logLine)
    this.logToOpenCode('warn', message, extra).catch(() => {})
    console.warn(logLine)
  }

  error(message: string, extra?: Record<string, any>): void {
    const logLine = this.formatLog('error', message, extra)
    this.writeLog(logLine)
    this.logToOpenCode('error', message, extra).catch(() => {})
    console.error(logLine)
  }

  debug(message: string, extra?: Record<string, any>): void {
    const logLine = this.formatLog('debug', message, extra)
    this.writeLog(logLine)
    this.logToOpenCode('debug', message, extra).catch(() => {})
    console.debug(logLine)
  }

  // 获取日志文件路径
  getLogFilePath(): string {
    return this.logFile
  }
}

// 实时日志监控
export function watchLogFile(logFile: string, callback: (line: string) => void) {
  const fs = require('fs')
  const readline = require('readline')

  if (!existsSync(logFile)) {
    console.log('日志文件不存在:', logFile)
    return
  }

  const stream = fs.createReadStream(logFile, { encoding: 'utf-8' })
  const rl = readline.createInterface({
    input: stream,
    crlfDelay: Infinity
  })

  rl.on('line', (line: any) => {
    if (line.trim()) {
      callback(line)
    }
  })

  rl.on('close', () => {
    console.log('日志文件读取完成')
  })

  return rl
}

// 尾部日志查看（类似 tail -f）
export async function tailLogFile(logFile: string, lines: number = 20): Promise<string[]> {
  const fs = require('fs').promises
  
  try {
    const content = await fs.readFile(logFile, 'utf-8')
    const allLines = content.split('\n').filter((line: string) => line.trim())
    return allLines.slice(-lines)
  } catch (error) {
    console.error('读取日志文件失败:', error)
    return []
  }
}

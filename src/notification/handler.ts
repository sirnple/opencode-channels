import type { OpenCodeBridge } from '../bridge/opencode.js'
import type { ConfigManager } from '../config/manager.js'
import type { Logger } from '../utils/logger.js'
import { splitMessage } from '../utils/message-split.js'

export class NotificationHandler {
  constructor(
    private bridge: OpenCodeBridge,
    private config: ConfigManager,
    private logger: Logger
  ) {}

  async onSessionComplete(sessionId: string): Promise<void> {
    const config = this.config.get()
    
    if (!config.notification.onComplete) {
      return
    }

    const message = '✅ OpenCode 任务完成'
    await this.sendNotification(sessionId, message)
  }

  async onSessionError(sessionId: string, error: Error): Promise<void> {
    const config = this.config.get()
    
    if (!config.notification.onError) {
      return
    }

    const message = `❌ OpenCode 错误: ${error.message}`
    await this.sendNotification(sessionId, message)
  }

  async onToolExecute(sessionId: string, toolName: string): Promise<void> {
    const config = this.config.get()
    
    if (!config.notification.onTool) {
      return
    }

    const message = `🔧 执行工具: ${toolName}`
    await this.sendNotification(sessionId, message)
  }

  private async sendNotification(sessionId: string, message: string): Promise<void> {
    try {
      const config = this.config.get()
      
      const parts = splitMessage(message, {
        maxLength: config.message.maxMessageLength,
        splitOnSentence: true,
        includePartNumber: true
      })

      const qqId = this.extractQQId(sessionId)
      const qqType = this.extractQQType(sessionId)

      if (qqType === 'user' && qqId) {
        for (const part of parts) {
          await this.bridge.notifyUser(qqId, part)
        }
      } else if (qqType === 'group' && qqId) {
        for (const part of parts) {
          await this.bridge.notifyGroup(qqId, part)
        }
      }
    } catch (error) {
      this.logger.error('Failed to send notification', {
        error: error instanceof Error ? error.message : String(error),
        sessionId
      })
    }
  }

  private extractQQId(sessionId: string): number | null {
    const match = sessionId.match(/qq-notify-(?:user|group)-(\d+)/)
    return match ? parseInt(match[1], 10) : null
  }

  private extractQQType(sessionId: string): 'user' | 'group' | null {
    if (sessionId.includes('-user-')) return 'user'
    if (sessionId.includes('-group-')) return 'group'
    return null
  }
}

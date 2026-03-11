import type { QQAdapter } from '../adapter/base.js'
import type { ConfigManager } from '../config/manager.js'
import type { Logger } from '../utils/logger.js'
import type { OpenCodeClient } from '../types/opencode.js'

export class OpenCodeBridge {
  constructor(
    private client: OpenCodeClient,
    private adapter: QQAdapter,
    private config: ConfigManager,
    private logger: Logger
  ) {}

  async sendToSession(sessionId: string, prompt: string): Promise<string> {
    this.logger.info('Sending to OpenCode session', { sessionId, prompt })

    try {
      // 尝试不同的调用方式
      let response
      
      // 方式1: 标准调用
      try {
        response = await this.client.session.prompt({
          id: sessionId,
          prompt
        })
      } catch (err) {
        this.logger.error('client.session.prompt failed', { 
          error: err instanceof Error ? err.message : String(err) 
        })
        throw err
      }

      this.logger.info('Received response from OpenCode', { 
        sessionId, 
        responseType: typeof response,
        responseKeys: response ? Object.keys(response) : 'null',
        response: response?.toString?.().substring(0, 100) || 'empty'
      })

      // 处理可能的响应格式
      if (typeof response === 'string') {
        return response
      } else if (typeof response === 'object' && response !== null) {
        // 尝试多种可能的响应字段
        if (response.message) return response.message
        if (response.text) return response.text  
        if (response.content) return response.content
        if (response.data) return response.data
        if (response.response) return response.response
        
        // 如果是 RequestResult 对象
        if (response.data?.message) return response.data.message
        if (response.data?.text) return response.data.text
        
        this.logger.warn('Unexpected response object format', { response })
        return JSON.stringify(response)
      } else {
        this.logger.warn('Unexpected response type', { responseType: typeof response, response })
        return `收到消息，但响应格式无法识别 (类型: ${typeof response})`
      }
    } catch (error) {
      this.logger.error('Failed to send to OpenCode session', { 
        sessionId, 
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      })
      throw error
    }
  }

  getSessionId(qqId: number, qqType: 'user' | 'group'): string {
    const config = this.config.get()
    const prefix = config.opencode.sessionPrefix
    return `${prefix}-${qqType}-${qqId}`
  }

  async ensureSession(sessionId: string): Promise<void> {
    try {
      await this.client.session.get({ id: sessionId })
      this.logger.info('Session exists', { sessionId })
    } catch (error) {
      this.logger.info('Creating new session', { sessionId })
      try {
        await this.client.session.create({ id: sessionId })
        this.logger.info('Session created successfully', { sessionId })
      } catch (createError) {
        this.logger.error('Failed to create session', {
          sessionId,
          error: createError instanceof Error ? createError.message : String(createError)
        })
        // 继续执行，可能session已经存在
      }
    }
  }

  async notifyUser(userId: string | number, message: string): Promise<void> {
    await this.adapter.sendPrivateMessage({
      user_id: userId,
      message
    })
  }

  async notifyGroup(groupId: string | number, message: string): Promise<void> {
    await this.adapter.sendGroupMessage({
      group_id: groupId,
      message
    })
  }

  async broadcast(message: string): Promise<void> {
    const config = this.config.get()
    const promises: Promise<void>[] = []

    for (const userId of config.qq.allowedUsers) {
      promises.push(this.notifyUser(userId, message))
    }

    for (const groupId of config.qq.allowedGroups) {
      promises.push(this.notifyGroup(groupId, message))
    }

    await Promise.allSettled(promises)
  }

  registerMessageHandler(handler: (message: string, sessionId: string) => void): void {
    this.client.event.on('message.updated', (data: any) => {
      handler(data.message, '')
    })
  }
}

import WebSocket from 'ws'
import type {
  QQBotEventUnion,
  OfficialBotConfig,
  SendPrivateMsgParams,
  SendGroupMsgParams,
  SendMsgResponse,
  MessageSegment
} from './types.js'

export type EventHandler = (event: QQBotEventUnion) => void | Promise<void>

export class OfficialBotAdapter {
  private ws: WebSocket | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectAttempts = 0
  private eventHandlers: EventHandler[] = []
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private accessToken: string | null = null
  private tokenExpireTime: number | null = null

  constructor(private config: OfficialBotConfig) {}

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const baseUrl = this.config.sandbox 
          ? 'sandbox.api.sgroup.qq.com'
          : 'api.sgroup.qq.com'

        const wsUrl = `wss://${baseUrl}/websocket`

        this.ws = new WebSocket(wsUrl, {
          headers: {
            'Authorization': `Bot ${this.config.appId}.${this.config.appSecret}`
          }
        })

        this.ws.on('open', async () => {
          this.log('info', 'Official Bot WebSocket connected successfully')
          this.reconnectAttempts = 0
          this.startHeartbeat()
          try {
            await this.ensureValidToken()
          } catch (error) {
            this.log('error', `Failed to get access token: ${error}`)
          }
          resolve()
        })

        this.ws.on('message', async (data: Buffer) => {
          try {
            const rawMessage = data.toString()
            
            if (rawMessage === 'pong') {
              this.log('debug', 'Received pong')
              return
            }

            const event = JSON.parse(rawMessage) as QQBotEventUnion
            await this.handleEvent(event)
          } catch (error) {
            this.log('error', `Failed to parse message: ${error}`)
          }
        })

        this.ws.on('error', (error) => {
          this.log('error', `WebSocket error: ${error.message}`)
          reject(error)
        })

        this.ws.on('close', () => {
          this.log('warn', 'WebSocket connection closed, scheduling reconnect...')
          this.stopHeartbeat()
          this.scheduleReconnect()
        })

        setTimeout(() => {
          if (this.ws && this.ws.readyState !== WebSocket.OPEN) {
            reject(new Error('WebSocket connection timeout'))
          }
        }, 10000)
        
      } catch (error) {
        reject(error)
      }
    })
  }

  disconnect(): void {
    this.stopHeartbeat()
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  private scheduleReconnect(): void {
    const maxAttempts = this.config.maxReconnectAttempts || 10
    if (this.reconnectAttempts >= maxAttempts) {
      this.log('error', '达到最大重连次数，停止重连')
      return
    }

    this.reconnectAttempts++
    const interval = this.config.reconnectInterval || 5000
    const delay = interval * Math.pow(2, this.reconnectAttempts - 1)

    this.log('info', `${delay}ms 后进行第 ${this.reconnectAttempts} 次重连...`)

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch((error) => {
        this.log('error', `重连失败: ${error.message}`)
      })
    }, delay)
  }

  onEvent(handler: EventHandler): void {
    this.eventHandlers.push(handler)
  }

  private async handleEvent(event: QQBotEventUnion): Promise<void> {
    for (const handler of this.eventHandlers) {
      try {
        await handler(event)
      } catch (error) {
        this.log('error', `Event handler error: ${error}`)
      }
    }
  }

  async sendPrivateMessage(params: SendPrivateMsgParams): Promise<SendMsgResponse> {
    await this.ensureValidToken()
    
    const dmsApi = this.config.sandbox 
      ? 'https://sandbox.api.sgroup.qq.com'
      : 'https://api.sgroup.qq.com'

    const url = `${dmsApi}/v2/users/${params.user_id}/dms`

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `QQBot ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          msg_type: 0,
          content: this.formatMessage(params.message),
          msg_id: params.user_id
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json() as any
      return {
        status: 'ok',
        retcode: 0,
        data: { message_id: data.id || '' }
      }
    } catch (error) {
      this.log('error', `Send private message failed: ${error}`)
      throw error
    }
  }

  async sendGroupMessage(params: SendGroupMsgParams): Promise<SendMsgResponse> {
    await this.ensureValidToken()
    
    const apiUrl = this.config.sandbox 
      ? 'https://sandbox.api.sgroup.qq.com'
      : 'https://api.sgroup.qq.com'

    let url: string
    
    if (this.config.type === 'guild') {
      url = `${apiUrl}/v2/channels/${params.group_id}/messages`
    } else {
      url = `${apiUrl}/v2/groups/${params.group_id}/messages`
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `QQBot ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          msg_type: 0,
          content: this.formatMessage(params.message)
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json() as any
      return {
        status: 'ok',
        retcode: 0,
        data: { message_id: data.id || '' }
      }
    } catch (error) {
      this.log('error', `Send group message failed: ${error}`)
      throw error
    }
  }

  private formatMessage(message: MessageSegment[] | string): string {
    if (typeof message === 'string') {
      return message
    }

    return message
      .map(segment => {
        if (segment.type === 'text') {
          return segment.data.text
        } else if (segment.type === 'at') {
          return `<@${segment.data.qq}>`
        } else if (segment.type === 'image') {
          return segment.data.url
        }
        return ''
      })
      .join('')
  }

  private startHeartbeat(): void {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send('ping')
        this.log('debug', 'Heartbeat ping sent')
      }
    }, 30000)
    this.log('info', 'Heartbeat started (30s interval)')
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
      this.log('info', 'Heartbeat stopped')
    }
  }

  private async refreshAccessToken(): Promise<void> {
    const tokenUrl = 'https://bots.qq.com/app/getAppAccessToken'
    
    try {
      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          appId: this.config.appId,
          clientSecret: this.config.appSecret
        })
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json() as any
      
      if (data.access_token) {
        this.accessToken = data.access_token
        const expiresIn = data.expires_in || 7200
        this.tokenExpireTime = Date.now() + (expiresIn * 1000)
        this.log('info', `Access token refreshed, expires at ${new Date(this.tokenExpireTime).toISOString()}`)
      } else {
        throw new Error('No access_token in response')
      }
    } catch (error) {
      this.log('error', `Failed to refresh access token: ${error}`)
      throw error
    }
  }

  private async ensureValidToken(): Promise<void> {
    const now = Date.now()
    const bufferTime = 60000
    
    if (!this.accessToken || !this.tokenExpireTime || now >= (this.tokenExpireTime - bufferTime)) {
      await this.refreshAccessToken()
    }
  }

  private log(level: 'info' | 'warn' | 'error' | 'debug', message: string): void {
    const timestamp = new Date().toISOString()
    console.log(`[${timestamp}] [OfficialBotAdapter] [${level.toUpperCase()}] ${message}`)
  }
}

import WebSocket from 'ws'
import type {
  OneBotEventUnion,
  SendPrivateMsgParams,
  SendGroupMsgParams,
  SetInputStatusParams,
  SetGroupInputStatusParams,
  SendMsgResponse,
  NapCatConfig
} from './types.js'

export type EventHandler = (event: OneBotEventUnion) => void | Promise<void>

export class NapCatAdapter {
  private ws: WebSocket | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectAttempts = 0
  private eventHandlers: EventHandler[] = []
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null

  constructor(private config: NapCatConfig) {}

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const headers: Record<string, string> = {}
        if (this.config.websocketAccessToken) {
          headers['Authorization'] = `Bearer ${this.config.websocketAccessToken}`
        }

        this.ws = new WebSocket(this.config.websocketUrl, { headers })

        this.ws.on('open', () => {
          this.log('info', 'WebSocket connected successfully')
          this.reconnectAttempts = 0
          this.startHeartbeat()
          resolve()
        })

        this.ws.on('message', async (data: Buffer) => {
          try {
            const rawMessage = data.toString()
            const event = JSON.parse(rawMessage) as OneBotEventUnion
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

        // Connection timeout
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
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      this.log('error', '达到最大重连次数，停止重连')
      return
    }

    this.reconnectAttempts++
    const delay = this.config.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1)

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

  private async handleEvent(event: OneBotEventUnion): Promise<void> {
    for (const handler of this.eventHandlers) {
      try {
        await handler(event)
      } catch (error) {
        this.log('error', `Event handler error: ${error}`)
      }
    }
  }

  async sendPrivateMessage(params: SendPrivateMsgParams): Promise<SendMsgResponse> {
    return this.httpRequest<SendMsgResponse>('/send_private_msg', params)
  }

  async sendGroupMessage(params: SendGroupMsgParams): Promise<SendMsgResponse> {
    return this.httpRequest<SendMsgResponse>('/send_group_msg', params)
  }

  async setPrivateInputStatus(params: SetInputStatusParams): Promise<void> {
    await this.httpRequest<void>('/set_input_status_private', params)
  }

  async setGroupInputStatus(params: SetGroupInputStatusParams): Promise<void> {
    await this.httpRequest<void>('/set_input_status_group', params)
  }

  private async httpRequest<T>(path: string, data: any): Promise<T> {
    const url = new URL(path, this.config.httpUrl)

    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    }

    if (this.config.httpAccessToken) {
      headers['Authorization'] = `Bearer ${this.config.httpAccessToken}`
    }

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify(data)
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    return (await response.json()) as T
  }

  private log(level: 'info' | 'warn' | 'error' | 'debug', message: string): void {
    const timestamp = new Date().toISOString()
    console.log(`[${timestamp}] [NapCatAdapter] [${level.toUpperCase()}] ${message}`)
  }

  private startHeartbeat(): void {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.ping()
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
}

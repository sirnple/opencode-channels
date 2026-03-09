import { readFileSync, existsSync } from 'fs'
import { join } from 'path'

export interface PluginConfig {
  napcat: {
    websocketUrl: string
    httpUrl: string
    websocketAccessToken?: string
    httpAccessToken?: string
    reconnectInterval: number
    maxReconnectAttempts: number
  }
  opencode: {
    defaultSession: string | null
    sessionPrefix: string
    preferredModel: string | null
  }
  qq: {
    allowedUsers: number[]
    allowedGroups: number[]
    adminUsers: number[]
    enableWhitelist: boolean
  }
  message: {
    commandPrefix: string
    maxMessageLength: number
    splitMessage: boolean
  }
  notification: {
    onComplete: boolean
    onError: boolean
    onTool: boolean
  }
}

export class ConfigManager {
  private config: PluginConfig | null = null

  constructor(private configPath: string) {}

  load(): PluginConfig {
    if (!existsSync(this.configPath)) {
      throw new Error(`Config file not found: ${this.configPath}`)
    }

    try {
      const content = readFileSync(this.configPath, 'utf-8')
      this.config = JSON.parse(content)
      this.validate()
      return this.config!
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`Invalid JSON in config file: ${error.message}`)
      }
      throw error
    }
  }

  get(): PluginConfig {
    if (!this.config) {
      throw new Error('Config not loaded. Call load() first.')
    }
    return this.config
  }

  private validate(): void {
    if (!this.config) {
      throw new Error('No config to validate')
    }

    const { napcat, qq, message } = this.config

    if (!napcat.websocketUrl || !napcat.httpUrl) {
      throw new Error('Missing required napcat URLs')
    }

    if (qq.enableWhitelist && qq.allowedUsers.length === 0 && qq.allowedGroups.length === 0) {
      throw new Error('Whitelist enabled but no users or groups allowed')
    }

    if (message.maxMessageLength < 100 || message.maxMessageLength > 10000) {
      throw new Error('maxMessageLength must be between 100 and 10000')
    }
  }

  isUserAllowed(userId: number): boolean {
    const config = this.get()
    if (!config.qq.enableWhitelist) {
      return true
    }
    return config.qq.allowedUsers.includes(userId)
  }

  isGroupAllowed(groupId: number): boolean {
    const config = this.get()
    if (!config.qq.enableWhitelist) {
      return true
    }
    return config.qq.allowedGroups.includes(groupId)
  }

  isAdmin(userId: number): boolean {
    const config = this.get()
    return config.qq.adminUsers.includes(userId)
  }
}

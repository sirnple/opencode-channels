import type { OneBotMessageEvent } from '../adapter/types.js'
import type { ConfigManager } from '../config/manager.js'
import { parseCommand } from './command.js'
import { checkPermission } from './permission.js'
import type { Logger } from '../utils/logger.js'

export interface RouteContext {
  event: OneBotMessageEvent
  command: ReturnType<typeof parseCommand>
  permission: ReturnType<typeof checkPermission>
  sessionId: string
}

export type RouteHandler = (context: RouteContext) => void | Promise<void>

export class MessageRouter {
  private handlers: Map<string, RouteHandler[]> = new Map()

  constructor(
    private config: ConfigManager,
    private logger: Logger
  ) {}

  on(commandType: string, handler: RouteHandler): void {
    if (!this.handlers.has(commandType)) {
      this.handlers.set(commandType, [])
    }
    this.handlers.get(commandType)!.push(handler)
  }

  async route(event: OneBotMessageEvent, sessionId: string): Promise<void> {
    const config = this.config.get()
    const command = parseCommand(event.raw_message, config.message.commandPrefix)
    const permission = checkPermission(this.config, event.user_id, event.group_id)

    console.log('🔀 路由消息:', {
      commandType: command.type,
      userId: event.user_id,
      rawMessage: event.raw_message,
      isAllowed: permission.isAllowed,
      handlerCount: this.handlers.get(command.type)?.length || 0
    })

    if (!permission.isAllowed) {
      console.log('❌ 权限不足')
      this.logger.warn('Unauthorized message attempt', {
        userId: event.user_id,
        groupId: event.group_id
      })
      return
    }

    const context: RouteContext = {
      event,
      command,
      permission,
      sessionId
    }

    const handlers = this.handlers.get(command.type) || []
    console.log(`🎯 执行 ${handlers.length} 个处理器 (类型: ${command.type})`)
    
    for (const handler of handlers) {
      try {
        console.log(`⚡ 调用处理器...`)
        await handler(context)
        console.log(`✅ 处理器执行完成`)
      } catch (error) {
        console.error('❌ 处理器错误:', error)
        this.logger.error(`Handler error for command type ${command.type}`, {
          error: error instanceof Error ? error.message : String(error)
        })
      }
    }
    
    console.log('🏁 路由完成')
  }
}

import type { NapCatAdapter } from '../adapter/napcat.js'
import type { ConfigManager } from '../config/manager.js'
import type { Tool } from '../types/opencode.js'

export function createQQTools(
  adapter: NapCatAdapter,
  config: ConfigManager
): Record<string, Tool> {
  const sendMessageTool: Tool = {
    description: 'Send a private message to a QQ user',
    inputSchema: {
      type: 'object',
      properties: {
        userId: { type: 'number' },
        message: { type: 'string' }
      },
      required: ['userId', 'message']
    },
    async execute(params: any) {
      try {
        await adapter.sendPrivateMessage({
          user_id: params.userId,
          message: params.message
        })
        return { success: true, userId: params.userId, message: params.message }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        }
      }
    }
  }

  const sendGroupTool: Tool = {
    description: 'Send a message to a QQ group',
    inputSchema: {
      type: 'object',
      properties: {
        groupId: { type: 'number' },
        message: { type: 'string' }
      },
      required: ['groupId', 'message']
    },
    async execute(params: any) {
      try {
        await adapter.sendGroupMessage({
          group_id: params.groupId,
          message: params.message
        })
        return { success: true, groupId: params.groupId, message: params.message }
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        }
      }
    }
  }

  return {
    qq_send_message: sendMessageTool,
    qq_send_group: sendGroupTool
  }
}

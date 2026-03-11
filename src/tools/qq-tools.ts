import type { QQAdapter } from '../adapter/base.js'
import type { ConfigManager } from '../config/manager.js'
import type { Tool } from '../types/opencode.js'
import type { MessageSegment } from '../adapter/types.js'

export function createQQTools(
  adapter: QQAdapter,
  config: ConfigManager
): Record<string, Tool> {
  const sendMessageTool: Tool = {
    description: 'Send a private message to a QQ user. Supports both plain text and rich media messages (images, at mentions, etc.). For rich media, use the segments parameter with message segments.',
    inputSchema: {
      type: 'object',
      properties: {
        userId: { 
          oneOf: [{ type: 'string' }, { type: 'number' }],
          description: 'QQ user ID to send message to'
        },
        message: { 
          type: 'string',
          description: 'Plain text message (use this OR segments, not both)'
        },
        segments: { 
          type: 'array',
          description: 'Rich media message segments (use this OR message, not both). Each segment has a "type" field and "data" object.',
          items: {
            type: 'object',
            properties: {
              type: { 
                type: 'string',
                enum: ['text', 'image', 'at', 'face', 'record', 'video', 'reply'],
                description: 'Message segment type: text, image, at, face, record, video, reply'
              },
              data: { 
                type: 'object',
                description: 'Segment data (e.g., {text: "hello"} for text, {file: "url"} for image, {qq: number} for at)'
              }
            },
            required: ['type', 'data']
          }
        }
      },
      required: ['userId']
    },
    async execute(params: any) {
      try {
        console.log('🔧 qq_send_message called with params:', JSON.stringify(params, null, 2))
        
        const messageContent = params.segments || params.message
        
        if (!messageContent) {
          console.log('❌ No message content provided')
          return {
            success: false,
            error: 'Either message or segments parameter is required'
          }
        }

        console.log('📤 Sending message content:', typeof messageContent === 'string' ? messageContent : JSON.stringify(messageContent))
        
        await adapter.sendPrivateMessage({
          user_id: String(params.userId),
          message: messageContent
        })
        
        console.log('✅ Message sent successfully')
        
        return { 
          success: true, 
          userId: String(params.userId), 
          message: params.message,
          segments: params.segments
        }
      } catch (error) {
        console.error('❌ qq_send_message failed:', error)
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error)
        }
      }
    }
  }

  const sendGroupTool: Tool = {
    description: 'Send a message to a QQ group. Supports both plain text and rich media messages (images, at mentions, etc.). For rich media, use the segments parameter with message segments.',
    inputSchema: {
      type: 'object',
      properties: {
        groupId: { 
          type: 'number',
          description: 'QQ group ID to send message to'
        },
        message: { 
          type: 'string',
          description: 'Plain text message (use this OR segments, not both)'
        },
        segments: { 
          type: 'array',
          description: 'Rich media message segments (use this OR message, not both). Each segment has a "type" field and "data" object.',
          items: {
            type: 'object',
            properties: {
              type: { 
                type: 'string',
                enum: ['text', 'image', 'at', 'face', 'record', 'video', 'reply'],
                description: 'Message segment type: text, image, at, face, record, video, reply'
              },
              data: { 
                type: 'object',
                description: 'Segment data (e.g., {text: "hello"} for text, {file: "url"} for image, {qq: number} for at)'
              }
            },
            required: ['type', 'data']
          }
        }
      },
      required: ['groupId']
    },
    async execute(params: any) {
      try {
        console.log('🔧 qq_send_group called with params:', JSON.stringify(params, null, 2))
        
        const messageContent = params.segments || params.message
        
        if (!messageContent) {
          console.log('❌ No message content provided')
          return {
            success: false,
            error: 'Either message or segments parameter is required'
          }
        }

        console.log('📤 Sending group message content:', typeof messageContent === 'string' ? messageContent : JSON.stringify(messageContent))
        
        await adapter.sendGroupMessage({
          group_id: params.groupId,
          message: messageContent
        })
        
        console.log('✅ Group message sent successfully')
        
        return { 
          success: true, 
          groupId: params.groupId, 
          message: params.message,
          segments: params.segments
        }
      } catch (error) {
        console.error('❌ qq_send_group failed:', error)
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

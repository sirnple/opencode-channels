import type { OneBotEventUnion, OneBotMessageEvent } from '../adapter/types.js'
import type { QQAdapter } from '../adapter/base.js'
import type { PluginInput } from '@opencode-ai/plugin'
import type { PluginConfig } from '../config/manager.js'
import { ModelManager } from './model-manager.js'

export class QQMessageHandler {
  private processedMessages = new Set<string>()
  private lastQQUser: string | number | null = null
  private lastMessageType: 'private' | 'group' | null = null
  private lastGroupId: string | number | null = null
  private currentSessionId: string | null = null
  private modelManager: ModelManager

  constructor(
    private adapter: QQAdapter,
    private allowedUsers: string[],
    private client: PluginInput['client'],
    private config: PluginConfig
  ) {
    this.modelManager = new ModelManager(client)
  }

  async initialize(): Promise<void> {
    await this.modelManager.initialize()

    // 如果配置中有首选模型，尝试使用它
    if (this.config.opencode.preferredModel) {
      const preferredModel = await this.modelManager.getModelByName(this.config.opencode.preferredModel)
      if (preferredModel) {
        this.modelManager.setCurrentModel(preferredModel)
      }
    }
  }

  async handleQQMessage(event: OneBotEventUnion): Promise<void> {
    if (event.post_type !== 'message') {
      return
    }

    const messageEvent = event as OneBotMessageEvent

    // 检查用户权限
    if (!this.allowedUsers.includes(String(messageEvent.user_id))) {
      // 向未授权用户发送提示
      const denyMessage = '⚠️ 你没有权限使用此机器人\n\n请联系管理员添加你的QQ号到白名单'
      try {
        if (messageEvent.message_type === 'private') {
          await this.adapter.sendPrivateMessage({
            user_id: messageEvent.user_id,
            message: denyMessage
          })
        } else if (messageEvent.message_type === 'group') {
          await this.adapter.sendGroupMessage({
            group_id: messageEvent.group_id!,
            message: denyMessage
          })
        }
      } catch (error) {
        console.error('发送权限拒绝消息失败:', error)
      }
      return
    }

    // 避免重复处理
    const messageKey = `${messageEvent.message_id || `${messageEvent.time}-${messageEvent.user_id}`}`
    if (this.processedMessages.has(messageKey)) {
      return
    }
    this.processedMessages.add(messageKey)

    // 保存最近的消息发送者信息，用于AI回复
    this.lastQQUser = messageEvent.user_id
    this.lastMessageType = messageEvent.message_type as 'private' | 'group'
    if (messageEvent.message_type === 'group') {
      this.lastGroupId = messageEvent.group_id || null
    }

    // 处理消息
    await this.processMessage(messageEvent)
  }

  private async processMessage(event: OneBotMessageEvent): Promise<void> {
    const message = event.raw_message?.trim() || ''

    if (!message) {
      return
    }

    // 检查是否是命令
    if (message.startsWith('/')) {
      await this.handleCommand(event)
    } else {
      // 普通消息，传递给 OpenCode 处理
      await this.passToOpenCode(event)
    }
  }

  private async handleCommand(event: OneBotMessageEvent): Promise<void> {
    const message = event.raw_message?.trim() || ''
    const [command, ...args] = message.split(' ')

    switch (command) {
      case '/help':
        await this.sendHelp(event)
        break
      case '/status':
        await this.sendStatus(event)
        break
      case '/models':
        if (args.length > 0) {
          await this.sendModelsList(event, args[0])
        } else {
          await this.sendModelsList(event)
        }
        break
      case '/model':
        if (args.length > 0) {
          await this.switchModel(event, args[0])
        } else {
          await this.sendCurrentModel(event)
        }
        break
      case '/nextmodel':
        await this.switchToNextModel(event)
        break
      case '/debugmodel':
        await this.debugCurrentModel(event)
        break
      default:
        await this.sendAck(event)
    }
  }

  private async passToOpenCode(event: OneBotMessageEvent): Promise<void> {
    try {
      const message = event.raw_message?.trim() || ''
      const userId = event.user_id
      const messageType = event.message_type

      // 构建传递给 OpenCode 的消息
      const openCodeMessage = `📨 来自 QQ 用户 ${userId} 的${messageType === 'private' ? '私聊' : '群聊'}消息:\n\n${message}`

      // 方法1: 如果有活跃会话，直接在现有会话中追加消息
      if (this.currentSessionId) {
        try {
          const currentModel = this.modelManager.getCurrentModel()
          if (!currentModel) {
            await this.sendAck(event)
            return
          }

          await this.client.session.promptAsync({
            path: { id: this.currentSessionId },
            body: {
              model: {
                providerID: currentModel.providerID,
                modelID: currentModel.modelID
              },
              parts: [
                {
                  type: 'text',
                  text: openCodeMessage
                }
              ]
            }
          })
          return
        } catch (sessionError) {
          // 会话可能已失效，重置会话ID
          this.currentSessionId = null
        }
      }

      // 方法2: 没有活跃会话或会话失效，创建新会话
      try {
        const currentModel = this.modelManager.getCurrentModel()
        if (!currentModel) {
          await this.sendAck(event)
          return
        }

        const newSession = await this.client.session.create({
          body: {
            title: `QQ对话 - 用户${userId}`
          }
        })

        if (newSession.data?.id) {
          this.currentSessionId = newSession.data.id

          // 在新会话中发送第一条消息
          await this.client.session.promptAsync({
            path: { id: this.currentSessionId },
            body: {
              model: {
                providerID: currentModel.providerID,
                modelID: currentModel.modelID
              },
              parts: [
                {
                  type: 'text',
                  text: openCodeMessage
                }
              ]
            }
          })
          return
        }
      } catch (createError) {
        // 创建会话失败
      }

      // 如果所有方法都失败，发送确认回复
      await this.sendAck(event)

    } catch (error) {
      console.error('❌ 传递消息到 OpenCode 失败:', error)
      // 失败时发送确认回复
      await this.sendAck(event)
    }
  }

  private async sendAck(event: OneBotMessageEvent): Promise<void> {
    try {
      const ackMessage = `📬 收到你的消息: "${event.raw_message}"\n\n⏰ 时间: ${new Date().toLocaleString('zh-CN')}\n👤 用户: ${event.user_id}\n\n💡 QQ → OpenCode 双向通信已启用！`
      
      if (event.message_type === 'private') {
        await this.adapter.sendPrivateMessage({
          user_id: event.user_id,
          message: ackMessage
        })
      } else if (event.message_type === 'group') {
        await this.adapter.sendGroupMessage({
          group_id: event.group_id!,
          message: ackMessage
        })
      }
    } catch (error) {
      console.error('❌ 发送确认回复失败:', error)
    }
  }

  getLastUser(): { userId: string | number | null, messageType: 'private' | 'group' | null, groupId: string | number | null } {
    return {
      userId: this.lastQQUser,
      messageType: this.lastMessageType,
      groupId: this.lastGroupId
    }
  }

  clearLastUser(): void {
    this.lastQQUser = null
    this.lastMessageType = null
    this.lastGroupId = null
  }

  private async sendHelp(event: OneBotMessageEvent): Promise<void> {
    const currentModel = this.modelManager.getCurrentModel()
    const helpText = `🤖 OpenCode QQ Bot 命令:

/help - 显示帮助信息  
/status - 查看系统状态
/models - 查看可用模型列表
/models [过滤词] - 过滤模型列表 (如: /models claude)
/model [模型名] - 切换到指定模型
/nextmodel - 切换到下一个模型

当前模型: ${currentModel?.name || '未设置'}

直接发送消息将会传递给 OpenCode AI 处理
AI 可以使用 qq_send_message 工具回复`

    if (event.message_type === 'private') {
      await this.adapter.sendPrivateMessage({
        user_id: event.user_id,
        message: helpText
      })
    } else if (event.message_type === 'group') {
      await this.adapter.sendGroupMessage({
        group_id: event.group_id!,
        message: helpText
      })
    }
  }

  private async sendStatus(event: OneBotMessageEvent): Promise<void> {
    const currentModel = this.modelManager.getCurrentModel()
    const statusText = `📊 系统状态:

QQ Bot: ✅ 运行中
NapCat: ✅ 已连接
OpenCode: ✅ 插件已加载

当前模型: ${currentModel?.name || '未设置'}
会话ID: ${this.currentSessionId || '无活跃会话'}  
用户: ${event.user_id}  
时间: ${new Date().toLocaleString('zh-CN')}`

    if (event.message_type === 'private') {
      await this.adapter.sendPrivateMessage({
        user_id: event.user_id,
        message: statusText
      })
    } else if (event.message_type === 'group') {
      await this.adapter.sendGroupMessage({
        group_id: event.group_id!,
        message: statusText
      })
    }
  }

  private async sendModelsList(event: OneBotMessageEvent, filter?: string): Promise<void> {
    const modelsText = await this.modelManager.formatModelList(filter)
    
    if (event.message_type === 'private') {
      await this.adapter.sendPrivateMessage({
        user_id: event.user_id,
        message: modelsText
      })
    } else if (event.message_type === 'group') {
      await this.adapter.sendGroupMessage({
        group_id: event.group_id!,
        message: modelsText
      })
    }
  }

  private async sendCurrentModel(event: OneBotMessageEvent): Promise<void> {
    const currentModel = this.modelManager.getCurrentModel()
    const modelText = `🤖 当前模型: ${currentModel?.name || '未设置'}`
    
    if (event.message_type === 'private') {
      await this.adapter.sendPrivateMessage({
        user_id: event.user_id,
        message: modelText
      })
    } else if (event.message_type === 'group') {
      await this.adapter.sendGroupMessage({
        group_id: event.group_id!,
        message: modelText
      })
    }
  }

  private async switchModel(event: OneBotMessageEvent, modelName: string): Promise<void> {
    const model = await this.modelManager.getModelByName(modelName)
    
    if (model) {
      this.modelManager.setCurrentModel(model)
      const successText = `✅ 模型已切换到: ${model.name}`
      
      if (event.message_type === 'private') {
        await this.adapter.sendPrivateMessage({
          user_id: event.user_id,
          message: successText
        })
      } else if (event.message_type === 'group') {
        await this.adapter.sendGroupMessage({
          group_id: event.group_id!,
          message: successText
        })
      }
    } else {
      const errorText = `❌ 未找到模型: ${modelName}\n\n使用 /models 查看可用模型列表`
      
      if (event.message_type === 'private') {
        await this.adapter.sendPrivateMessage({
          user_id: event.user_id,
          message: errorText
        })
      } else if (event.message_type === 'group') {
        await this.adapter.sendGroupMessage({
          group_id: event.group_id!,
          message: errorText
        })
      }
    }
  }

  private async switchToNextModel(event: OneBotMessageEvent): Promise<void> {
    const success = await this.modelManager.switchToNextModel()
    const currentModel = this.modelManager.getCurrentModel()
    
    if (success) {
      const successText = `✅ 已切换到模型: ${currentModel?.name}`
      
      if (event.message_type === 'private') {
        await this.adapter.sendPrivateMessage({
          user_id: event.user_id,
          message: successText
        })
      } else if (event.message_type === 'group') {
        await this.adapter.sendGroupMessage({
          group_id: event.group_id!,
          message: successText
        })
      }
    } else {
      const errorText = `❌ 没有其他可用模型`
      
      if (event.message_type === 'private') {
        await this.adapter.sendPrivateMessage({
          user_id: event.user_id,
          message: errorText
        })
      } else if (event.message_type === 'group') {
        await this.adapter.sendGroupMessage({
          group_id: event.group_id!,
          message: errorText
        })
      }
    }
  }

  private async debugCurrentModel(event: OneBotMessageEvent): Promise<void> {
    const currentModel = this.modelManager.getCurrentModel()
    
    if (!currentModel) {
      const errorText = `❌ 没有设置当前模型`
      
      if (event.message_type === 'private') {
        await this.adapter.sendPrivateMessage({
          user_id: event.user_id,
          message: errorText
        })
      } else if (event.message_type === 'group') {
        await this.adapter.sendGroupMessage({
          group_id: event.group_id!,
          message: errorText
        })
      }
      return
    }

    const debugText = `🔍 当前模型调试信息:

📋 模型名称: ${currentModel.name}
🏢 提供商ID: ${currentModel.providerID}
🤖 模型ID: ${currentModel.modelID}

📝 API调用格式:
{
  "model": {
    "providerID": "${currentModel.providerID}",
    "modelID": "${currentModel.modelID}"
  }
}

💡 完整路径: ${currentModel.providerID}/${currentModel.modelID}`

    if (event.message_type === 'private') {
      await this.adapter.sendPrivateMessage({
        user_id: event.user_id,
        message: debugText
      })
    } else if (event.message_type === 'group') {
      await this.adapter.sendGroupMessage({
        group_id: event.group_id!,
        message: debugText
      })
    }
  }
}
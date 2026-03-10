import type { Plugin } from '@opencode-ai/plugin'
import type { PluginInput } from '@opencode-ai/plugin'
import { join } from 'path'
import { NapCatAdapter } from './adapter/napcat.js'
import { ConfigManager } from './config/manager.js'
import { FileLogger } from './utils/file-logger.js'
import { QQMessageHandler } from './services/qq-message-handler.js'
import { createQQTools } from './tools/qq-tools.js'

// 处理AI消息回复的辅助函数
async function handleAIMessage(
  event: any,
  messageHandler: QQMessageHandler,
  adapter: NapCatAdapter,
  logger: FileLogger
) {
  try {
    const lastUser = messageHandler.getLastUser()

    if (!lastUser.userId) {
      logger.info('No recent QQ user to send reply to')
      return
    }

    let aiReply = ''
    let shouldSendToQQ = false
    let hasSentStatus = false
    let currentStatus = ''

    // 处理 message.part.updated 事件（AI生成回复时触发）
    if (event.type === 'message.part.updated' && event.properties) {
      const part = event.properties.part

      if (part && part.type === 'text' && part.text) {
        aiReply = part.text.trim()

        // 根据AI回复的内容动态判断状态
        if (!hasSentStatus && aiReply.length > 0) {
          // 检测当前任务类型
          const lowerReply = aiReply.toLowerCase()
          
          if (lowerReply.includes('正在') || lowerReply.includes('开始') || lowerReply.includes('let me')) {
            currentStatus = '🤖 AI正在开始处理...'
          } else if (lowerReply.includes('分析') || lowerReply.includes('检查') || lowerReply.includes('looking') || lowerReply.includes('check')) {
            currentStatus = '🔍 AI正在分析...'
          } else if (lowerReply.includes('搜索') || lowerReply.includes('查找') || lowerReply.includes('search') || lowerReply.includes('find')) {
            currentStatus = '🔎 AI正在搜索...'
          } else if (lowerReply.includes('生成') || lowerReply.includes('创建') || lowerReply.includes('写') || lowerReply.includes('generat') || lowerReply.includes('create') || lowerReply.includes('write')) {
            currentStatus = '✍️ AI正在生成内容...'
          } else if (lowerReply.includes('计算') || lowerReply.includes('运算') || lowerReply.includes('calculate') || lowerReply.includes('compute')) {
            currentStatus = '🧮 AI正在计算...'
          } else if (aiReply.length < 50) {
            currentStatus = '💭 AI正在思考...'
          } else {
            currentStatus = '🤖 AI正在处理...'
          }

          try {
            if (lastUser.messageType === 'private') {
              await adapter.sendPrivateMessage({
                user_id: lastUser.userId,
                message: currentStatus
              })
            } else if (lastUser.messageType === 'group' && lastUser.groupId) {
              await adapter.sendGroupMessage({
                group_id: lastUser.groupId,
                message: currentStatus
              })
            }
            hasSentStatus = true
          } catch (error) {
            logger.error('Failed to send status update', { error })
          }
        }

        // 检查是否是完整的消息（通过检查part的time字段）
        if (part.time && part.time.end) {
          shouldSendToQQ = true
        }
      }
    }

    // 处理 message.updated 事件（消息完成时触发）
    if (event.type === 'message.updated' && event.properties) {
      const messageInfo = event.properties.info

      // 检查是否是assistant消息且已完成
      if (messageInfo && messageInfo.role === 'assistant' && messageInfo.finish) {
        // 消息已完成
      }
    }

    if (aiReply && shouldSendToQQ) {
      logger.info(`Sending AI reply to QQ user ${lastUser.userId}`)

      const qqMessage = `🤖 OpenCode AI 回复:\n\n${aiReply}`

      if (lastUser.messageType === 'private') {
        await adapter.sendPrivateMessage({
          user_id: lastUser.userId,
          message: qqMessage
        })
      } else if (lastUser.messageType === 'group' && lastUser.groupId) {
        await adapter.sendGroupMessage({
          group_id: lastUser.groupId,
          message: qqMessage
        })
      }

      // 只在发送成功后清除最近用户
      messageHandler.clearLastUser()
    }
  } catch (error) {
    console.error('❌ AI消息处理异常:', error)
    logger.error('Failed to send AI reply to QQ', { error })
  }
}

export const QQNotifyPlugin: Plugin = async (ctx: PluginInput) => {
  const { client, directory } = ctx

  // 智能路径处理：优先使用 directory 参数，如果是 dist 目录则返回上一级
  let configDir = directory

  // 如果 directory 参数指向 dist 目录，返回到源码目录
  if (directory.endsWith('dist')) {
    configDir = directory.slice(0, -5)
  }

  // 开发环境下，如果 __dirname 存在且更准确，使用 __dirname
  if (__dirname && __dirname.endsWith('dist')) {
    configDir = __dirname.slice(0, -5)
  }

  const configPath = join(configDir, 'config.json')

  // 使用文件日志
  const logDir = join(configDir, 'logs')
  const fileLogger = new FileLogger(logDir, client)
  const logger = fileLogger

  logger.info('Initializing QQ Notify Plugin')

  const configManager = new ConfigManager(configPath)
  const config = configManager.load()

  const adapter = new NapCatAdapter(config.napcat)
  const messageHandler = new QQMessageHandler(adapter, config.qq.allowedUsers, client, config)

  // 初始化模型管理器
  await messageHandler.initialize()

  await adapter.connect()

  const tools = createQQTools(adapter, configManager)

  // 注册 QQ 消息事件处理器
  adapter.onEvent(async (event) => {
    await messageHandler.handleQQMessage(event)
  })

  return {
    // 使用 event 钩子来监听所有事件
    event: async ({ event }: any) => {
      // 处理AI消息部分更新事件（AI生成回复时触发）
      if (event.type === 'message.part.updated') {
        await handleAIMessage(event, messageHandler, adapter, logger)
      }

      // 处理会话状态事件
      if (event.type === 'session.status') {
        // 会话状态变化
      }

      // 处理会话完成事件
      if (event.type === 'session.idle') {
        try {
          logger.info('Session completed, but keeping session active for continuous conversation')
          // 不再发送会话完成通知，因为我们支持连续对话
          // 会话会被重用以处理后续的QQ消息
        } catch (error) {
          logger.error('Failed to handle session completion', { error })
        }
      }
    },

    tool: tools
  }
}

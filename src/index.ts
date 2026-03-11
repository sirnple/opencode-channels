import type { Plugin } from '@opencode-ai/plugin'
import type { PluginInput } from '@opencode-ai/plugin'
import type { MessageSegment } from './adapter/types.js'
import type { QQAdapter } from './adapter/base.js'
import { join } from 'path'
import { NapCatAdapter } from './adapter/napcat.js'
import { OfficialBotAdapter } from './adapter/official-bot.js'
import { ConfigManager } from './config/manager.js'
import { FileLogger } from './utils/file-logger.js'
import { QQMessageHandler } from './services/qq-message-handler.js'
import { createQQTools } from './tools/qq-tools.js'

// 解析AI回复中的富文本标记
function parseRichTextMessage(aiReply: string): string | MessageSegment[] {
  const segments: MessageSegment[] = []
  let currentText = ''
  let i = 0

  while (i < aiReply.length) {
    // 检测图片标记 [image:url]
    if (aiReply.slice(i).startsWith('[image:')) {
      if (currentText) {
        segments.push({ type: 'text', data: { text: currentText } })
        currentText = ''
      }
      
      const endIndex = aiReply.indexOf(']', i)
      if (endIndex !== -1) {
        const imageUrl = aiReply.slice(i + 7, endIndex)
        segments.push({ type: 'image', data: { file: imageUrl } })
        i = endIndex + 1
        continue
      }
    }

    // 检测@标记 [at:qq号]
    if (aiReply.slice(i).startsWith('[at:')) {
      if (currentText) {
        segments.push({ type: 'text', data: { text: currentText } })
        currentText = ''
      }
      
      const endIndex = aiReply.indexOf(']', i)
      if (endIndex !== -1) {
        const qqId = parseInt(aiReply.slice(i + 4, endIndex))
        if (!isNaN(qqId)) {
          segments.push({ type: 'at', data: { qq: qqId } })
        }
        i = endIndex + 1
        continue
      }
    }

    // 检测表情标记 [face:id]
    if (aiReply.slice(i).startsWith('[face:')) {
      if (currentText) {
        segments.push({ type: 'text', data: { text: currentText } })
        currentText = ''
      }
      
      const endIndex = aiReply.indexOf(']', i)
      if (endIndex !== -1) {
        const faceId = parseInt(aiReply.slice(i + 6, endIndex))
        if (!isNaN(faceId)) {
          segments.push({ type: 'face', data: { id: faceId } })
        }
        i = endIndex + 1
        continue
      }
    }

    currentText += aiReply[i]
    i++
  }

  if (currentText) {
    segments.push({ type: 'text', data: { text: currentText } })
  }

  // 如果只有纯文本，直接返回字符串
  if (segments.length === 1 && segments[0].type === 'text') {
    return segments[0].data.text
  }

  return segments.length > 0 ? segments : aiReply
}

const statusSentMap = new Map<string, boolean>()

async function handleAIMessage(
  event: any,
  messageHandler: QQMessageHandler,
  adapter: QQAdapter,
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

    if (event.type === 'message.part.updated' && event.properties) {
      const part = event.properties.part

      if (part && part.type === 'text' && part.text) {
        aiReply = part.text.trim()

        const statusKey = `${lastUser.userId}-${lastUser.messageType}-${lastUser.groupId || 'private'}`

        if (!statusSentMap.get(statusKey) && aiReply.length > 0) {
          const statusMessage = '🤖 正在处理中...'
          try {
            if (lastUser.messageType === 'private') {
              await adapter.sendPrivateMessage({
                user_id: lastUser.userId,
                message: statusMessage
              })
            } else if (lastUser.messageType === 'group' && lastUser.groupId) {
              await adapter.sendGroupMessage({
                group_id: lastUser.groupId,
                message: statusMessage
              })
            }
            statusSentMap.set(statusKey, true)
          } catch (error) {
            logger.error('Failed to send status', { error })
          }
        }

        if (part.time && part.time.end) {
          shouldSendToQQ = true
        }
      }
    }

    if (event.type === 'message.updated' && event.properties) {
      const messageInfo = event.properties.info

      if (messageInfo && messageInfo.role === 'assistant' && messageInfo.finish) {
        
      }
    }

    if (aiReply && shouldSendToQQ) {
      logger.info(`Sending AI reply to QQ user ${lastUser.userId}`)

      const parsedMessage = parseRichTextMessage(aiReply)
      const prefix = '🤖 OpenCode AI 回复:\n\n'
      
      let finalMessage: string | MessageSegment[]
      
      if (typeof parsedMessage === 'string') {
        finalMessage = prefix + parsedMessage
      } else {
        finalMessage = [
          { type: 'text', data: { text: prefix } },
          ...parsedMessage
        ]
      }

      if (lastUser.messageType === 'private') {
        await adapter.sendPrivateMessage({
          user_id: lastUser.userId,
          message: finalMessage
        })
      } else if (lastUser.messageType === 'group' && lastUser.groupId) {
        await adapter.sendGroupMessage({
          group_id: lastUser.groupId,
          message: finalMessage
        })
      }

      messageHandler.clearLastUser()

      const statusKey = `${lastUser.userId}-${lastUser.messageType}-${lastUser.groupId || 'private'}`
      statusSentMap.delete(statusKey)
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

  const configManager = new ConfigManager(configPath)
  const config = configManager.load()

  // 根据配置选择适配器
  let adapter: QQAdapter
  if (config.adapter.type === 'official') {
    adapter = new OfficialBotAdapter(config.officialBot!)
    logger.info('Using Official QQ Bot adapter')
  } else {
    adapter = new NapCatAdapter(config.napcat!)
    logger.info('Using NapCat adapter')
  }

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

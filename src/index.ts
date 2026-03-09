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
    console.log('🤖 [DEBUG] ========== AI消息事件处理开始 ==========')
    console.log('🤖 [DEBUG] 事件类型:', event.type)
    
    const lastUser = messageHandler.getLastUser()
    console.log('🤖 [DEBUG] 最近QQ用户信息:', lastUser)
    
    if (!lastUser.userId) {
      console.log('⚠️ [DEBUG] 没有最近的QQ用户，跳过AI回复')
      logger.info('No recent QQ user to send reply to')
      return
    }

    let aiReply = ''
    let shouldSendToQQ = false
    
    console.log('🤖 [DEBUG] 检查事件结构...')
    console.log('🤖 [DEBUG] event.properties:', event.properties ? '存在' : '不存在')
    
    // 处理 message.part.updated 事件（AI生成回复时触发）
    if (event.type === 'message.part.updated' && event.properties) {
      console.log('🤖 [DEBUG] 发现 message.part.updated 事件')
      const part = event.properties.part
      console.log('🤖 [DEBUG] part.type:', part?.type)
      
      if (part && part.type === 'text' && part.text) {
        aiReply = part.text.trim()
        console.log('🤖 [DEBUG] 从 part.text 获得AI回复，长度:', aiReply.length)
        console.log('🤖 [DEBUG] AI回复内容预览:', aiReply.substring(0, 50))
        
        // 检查是否是完整的消息（通过检查part的time字段）
        if (part.time && part.time.end) {
          console.log('🤖 [DEBUG] 检测到消息完成，将发送到QQ')
          shouldSendToQQ = true
        } else {
          console.log('🤖 [DEBUG] 消息仍在生成中，暂不发送')
        }
      }
      
      // 如果有增量内容，也累加上去
      if (event.properties.delta) {
        console.log('🤖 [DEBUG] 增量内容:', event.properties.delta.substring(0, 50))
      }
    }
    
    // 处理 message.updated 事件（消息完成时触发）
    if (event.type === 'message.updated' && event.properties) {
      console.log('🤖 [DEBUG] 发现 message.updated 事件')
      const messageInfo = event.properties.info
      console.log('🤖 [DEBUG] messageInfo.role:', messageInfo?.role)
      
      // 检查是否是assistant消息且已完成
      if (messageInfo && messageInfo.role === 'assistant' && messageInfo.finish) {
        console.log('🤖 [DEBUG] Assistant消息已完成，finish状态:', messageInfo.finish)
        // 这里没有直接的文本内容，因为内容在part.updated事件中
      }
    }
    
    if (aiReply && shouldSendToQQ) {
      console.log('🎯 [DEBUG] 准备发送AI回复到QQ')
      logger.info(`Sending AI reply to QQ user ${lastUser.userId}`)
      
      const qqMessage = `🤖 OpenCode AI 回复:\n\n${aiReply}`
      console.log('🎯 [DEBUG] QQ消息长度:', qqMessage.length)
      
      if (lastUser.messageType === 'private') {
        await adapter.sendPrivateMessage({
          user_id: lastUser.userId,
          message: qqMessage
        })
        console.log('✅ [DEBUG] 私聊消息已发送')
      } else if (lastUser.messageType === 'group' && lastUser.groupId) {
        await adapter.sendGroupMessage({
          group_id: lastUser.groupId,
          message: qqMessage
        })
        console.log('✅ [DEBUG] 群聊消息已发送')
      }
      
      // 只在发送成功后清除最近用户
      messageHandler.clearLastUser()
      console.log('✅ [DEBUG] AI消息处理完成，已清除最近用户')
    } else {
      console.log('⚠️ [DEBUG] 本次不发送AI回复')
    }
    
    console.log('🤖 [DEBUG] ========== AI消息事件处理结束 ==========')
  } catch (error) {
    console.error('❌ [DEBUG] AI消息处理异常:', error)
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
  
  // 监听 OpenCode 事件
  console.log('🔧 [DEBUG] 注册 OpenCode 事件监听器...')
  
  return {
    // 使用 event 钩子来监听所有事件
    event: async ({ event }: any) => {
      console.log('🌟 [DEBUG] 事件触发:', event.type, JSON.stringify(event).substring(0, 300))
      
      // 处理AI消息部分更新事件（AI生成回复时触发）
      if (event.type === 'message.part.updated') {
        console.log('🔔 [DEBUG] AI消息部分更新事件')
        await handleAIMessage(event, messageHandler, adapter, logger)
      }
      
      // 处理会话状态事件
      if (event.type === 'session.status') {
        console.log('🔍 [DEBUG] 会话状态事件:', event.properties)
      }
      
      // 处理会话完成事件
      if (event.type === 'session.idle') {
        console.log('🏁 [DEBUG] 会话完成事件')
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

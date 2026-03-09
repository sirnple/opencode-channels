import type { PluginInput } from '@opencode-ai/plugin'

export interface ModelInfo {
  providerID: string
  modelID: string
  name: string
}

export class ModelManager {
  private currentModel: ModelInfo | null = null
  private modelsCache: ModelInfo[] = []
  private cacheLoaded = false
  private fallbackModels: ModelInfo[] = [
    {
      providerID: "anthropic",
      modelID: "claude-3-5-sonnet-20241022",
      name: "anthropic/claude-3-5-sonnet-20241022"
    },
    {
      providerID: "anthropic",
      modelID: "claude-3-5-haiku-20241022",
      name: "anthropic/claude-3-5-haiku-20241022"
    },
    {
      providerID: "openai",
      modelID: "gpt-4o",
      name: "openai/gpt-4o"
    },
    {
      providerID: "openai",
      modelID: "gpt-4o-mini",
      name: "openai/gpt-4o-mini"
    }
  ]

  constructor(private client: PluginInput['client']) {}

  // 添加超时保护的辅助函数
  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number, operation: string): Promise<T> {
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error(`${operation} 超时 (${timeoutMs}ms)`)), timeoutMs)
    })
    return Promise.race([promise, timeout])
  }

  async initialize(): Promise<void> {
    console.log('🔧 [ModelManager] 初始化模型管理器...')
    
    // 尝试从配置获取默认模型，使用5秒超时
    try {
      console.log('🔍 [ModelManager] 尝试获取配置...')
      const startTime = Date.now()
      
      const config = await this.withTimeout(this.client.config.get(), 5000, 'config.get()')
      const elapsed = Date.now() - startTime
      
      console.log(`✅ [ModelManager] config.get() 成功 (${elapsed}ms)`)
      
      if (config.data?.model) {
        const [providerID, modelID] = config.data.model.split('/')
        this.currentModel = {
          providerID,
          modelID,
          name: config.data.model
        }
        console.log(`✅ [ModelManager] 使用配置的默认模型: ${this.currentModel.name}`)
      } else {
        throw new Error('配置中没有默认模型')
      }
    } catch (error) {
      console.warn(`⚠️ [ModelManager] 获取配置失败: ${error}`)
      console.log('🔄 [ModelManager] 使用备用默认模型')
      this.currentModel = this.fallbackModels[0]
      console.log(`✅ [ModelManager] 使用默认模型: ${this.currentModel.name}`)
    }
    
    console.log('✅ [ModelManager] 模型管理器已就绪')
  }

  // 延迟加载模型列表（仅在用户请求时）
  private async loadModelsIfNeeded(): Promise<void> {
    if (this.cacheLoaded) return

    try {
      console.log('🔍 [ModelManager] 开始延迟加载模型列表...')
      const startTime = Date.now()
      
      const response = await this.withTimeout(this.client.provider.list(), 10000, 'provider.list()')
      const elapsed = Date.now() - startTime
      
      console.log(`✅ [ModelManager] provider.list() 成功 (${elapsed}ms)`)
      console.log(`📊 [ModelManager] 响应数据类型: ${typeof response}`)
      console.log(`📊 [ModelManager] 是否有data: ${!!response.data}`)
      
      if (response.data?.all) {
        console.log(`📊 [ModelManager] 找到 ${response.data.all.length} 个providers`)
        this.modelsCache = []

        for (const provider of response.data.all) {
          console.log(`📊 [ModelManager] 处理provider: ${provider.id}`)
          if (provider.models) {
            const modelCount = Object.keys(provider.models).length
            console.log(`📊 [ModelManager] ${provider.id} 有 ${modelCount} 个模型`)

            for (const [modelId, modelData] of Object.entries(provider.models)) {
              const model = modelData as any
              // 过滤过期的模型
              if (model.status !== 'deprecated') {
                // 检查模型数据结构，看是否有显示名称
                const displayName = model.name || model.displayName || modelId
                console.log(`📊 [ModelManager] 模型: ${modelId}, 显示名称: ${displayName}, 状态: ${model.status}`)

                this.modelsCache.push({
                  providerID: provider.id,
                  modelID: modelId,
                  name: `${provider.id}/${modelId}`
                })
              }
            }
          }
        }
        console.log(`✅ [ModelManager] 总共加载了 ${this.modelsCache.length} 个可用模型`)
      } else {
        throw new Error('API返回数据格式不正确')
      }
      this.cacheLoaded = true
    } catch (error) {
      console.error(`❌ [ModelManager] API加载失败: ${error}`)
      console.log('🔄 [ModelManager] 使用备用模型列表')
      this.modelsCache = [...this.fallbackModels]
      this.cacheLoaded = true
      
      console.log(`✅ [ModelManager] 加载了 ${this.modelsCache.length} 个备用模型`)
      this.modelsCache.forEach((model, index) => {
        console.log(`  ${index + 1}. ${model.name}`)
      })
    }
  }

  getCurrentModel(): ModelInfo | null {
    return this.currentModel
  }

  async getAvailableModels(): Promise<ModelInfo[]> {
    await this.loadModelsIfNeeded()
    return this.modelsCache
  }

  setCurrentModel(model: ModelInfo): void {
    this.currentModel = model
    console.log(`🔄 [ModelManager] 切换模型到: ${model.name}`)
  }

  async getModelByName(name: string): Promise<ModelInfo | null> {
    const models = await this.getAvailableModels()
    return models.find(m => m.name === name) || null
  }

  async getModelByIndex(index: number): Promise<ModelInfo | null> {
    const models = await this.getAvailableModels()
    if (index >= 0 && index < models.length) {
      return models[index]
    }
    return null
  }

  async formatModelList(filter?: string): Promise<string> {
    let models = await this.getAvailableModels()
    
    if (models.length === 0) {
      return '❌ 没有可用模型'
    }

    // 如果有过滤条件，应用过滤
    if (filter && filter.trim()) {
      const filterLower = filter.toLowerCase().trim()
      models = models.filter(model => 
        model.name.toLowerCase().includes(filterLower) ||
        model.providerID.toLowerCase().includes(filterLower) ||
        model.modelID.toLowerCase().includes(filterLower)
      )
    }

    const currentModel = this.currentModel?.name || '未设置'
    let result = `📋 可用模型列表${filter ? ` (过滤: "${filter}")` : ''} (共${models.length}个):\n\n`
    result += `🤖 当前模型: ${currentModel}\n\n`
    
    if (models.length === 0) {
      result += `❌ 没有找到匹配 "${filter}" 的模型\n\n`
      result += `💡 提示: 使用 /models 查看所有模型`
      return result
    }
    
    // 只显示前50个模型，避免消息过长
    const displayCount = Math.min(models.length, 50)
    for (let i = 0; i < displayCount; i++) {
      const model = models[i]
      const isCurrent = this.currentModel?.name === model.name ? '✅ [当前]' : ''
      result += `${i + 1}. ${model.name} ${isCurrent}\n`
    }
    
    if (models.length > 50) {
      result += `\n... 还有 ${models.length - 50} 个模型未显示\n`
    }
    
    result += `\n💡 使用 /model <模型名> 切换到指定模型\n`
    result += `💡 使用 /nextmodel 切换到下一个模型\n`
    if (filter) {
      result += `💡 使用 /models 查看所有模型`
    }
    
    return result
  }

  async switchToNextModel(): Promise<boolean> {
    const models = await this.getAvailableModels()
    if (models.length <= 1) {
      return false
    }

    const currentIndex = models.findIndex(
      m => m.name === this.currentModel?.name
    )
    
    const nextIndex = (currentIndex + 1) % models.length
    this.currentModel = models[nextIndex]
    
    console.log(`🔄 [ModelManager] 切换到下一个模型: ${this.currentModel.name}`)
    return true
  }
}
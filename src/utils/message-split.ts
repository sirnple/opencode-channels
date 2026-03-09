export interface SplitConfig {
  maxLength: number
  splitOnSentence: boolean
  includePartNumber: boolean
}

export function splitMessage(
  message: string,
  config: SplitConfig
): string[] {
  if (message.length <= config.maxLength) {
    return [message]
  }

  const parts: string[] = []
  let remaining = message

  while (remaining.length > 0) {
    const part = remaining.slice(0, config.maxLength)
    
    if (remaining.length <= config.maxLength) {
      parts.push(remaining)
      break
    }

    let splitIndex = config.maxLength
    
    if (config.splitOnSentence) {
      const lastPeriod = part.lastIndexOf('。')
      const lastNewline = part.lastIndexOf('\n')
      const lastDot = part.lastIndexOf('.')
      
      splitIndex = Math.max(
        lastPeriod !== -1 ? lastPeriod + 1 : 0,
        lastNewline !== -1 ? lastNewline + 1 : 0,
        lastDot !== -1 ? lastDot + 1 : 0
      )
      
      if (splitIndex === 0) {
        splitIndex = config.maxLength
      }
    }

    let chunk = remaining.slice(0, splitIndex)
    
    if (config.includePartNumber) {
      const partNum = parts.length + 1
      const total = Math.ceil(message.length / config.maxLength)
      chunk = `[${partNum}/${total}] ${chunk}`
    }

    parts.push(chunk)
    remaining = remaining.slice(splitIndex)
  }

  return parts
}

export interface ParsedCommand {
  type: 'message' | 'session' | 'status' | 'help' | 'admin_reload' | 'admin_broadcast' | 'unknown'
  args: string[]
  rawMessage: string
}

export function parseCommand(message: string, prefix: string): ParsedCommand {
  const trimmed = message.trim()
  
  if (!trimmed.startsWith(prefix)) {
    return {
      type: 'message',
      args: [],
      rawMessage: trimmed
    }
  }

  const withoutPrefix = trimmed.slice(prefix.length).trim()
  const parts = withoutPrefix.split(/\s+/)
  const command = parts[0]?.toLowerCase()
  const args = parts.slice(1)

  switch (command) {
    case 'session':
      return {
        type: 'session',
        args,
        rawMessage: trimmed
      }
    
    case 'status':
      return {
        type: 'status',
        args,
        rawMessage: trimmed
      }
    
    case 'help':
      return {
        type: 'help',
        args,
        rawMessage: trimmed
      }
    
    case 'admin':
      if (args[0] === 'reload') {
        return {
          type: 'admin_reload',
          args: args.slice(1),
          rawMessage: trimmed
        }
      }
      if (args[0] === 'broadcast') {
        return {
          type: 'admin_broadcast',
          args: args.slice(1),
          rawMessage: trimmed
        }
      }
      return {
        type: 'unknown',
        args,
        rawMessage: trimmed
      }
    
    default:
      return {
        type: 'message',
        args: [withoutPrefix],
        rawMessage: trimmed
      }
  }
}

export function getHelpText(prefix: string): string {
  return `OpenCode QQ Notify Plugin - Commands:

${prefix} <message> - Send message to OpenCode AI
${prefix} session <id> - Switch/create session
${prefix} status - Show connection status
${prefix} help - Show this help

Admin commands:
${prefix} admin reload - Reload configuration
${prefix} admin broadcast <msg> - Broadcast message to all allowed users
`
}

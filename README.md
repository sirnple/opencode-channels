# OpenCode Channels Plugin

An OpenCode plugin that enables multi-channel communication between OpenCode and various messaging platforms (QQ, Telegram, etc.).

## Features

- **QQ → OpenCode**: Send messages from QQ to OpenCode AI via NapCat (OneBot v11)
- **OpenCode → QQ**: Send notifications from OpenCode to QQ users/groups
- **Rich Media Support**: Send images, @mentions, and other rich content
- **Event Notifications**: Get notified when tasks complete or errors occur
- **Custom Tools**: AI can send messages using channel-specific tools
- **Command System**: Control the plugin via platform commands
- **Permission Management**: Whitelist users/groups and admin controls
- **Multi-Channel**: Extensible architecture for multiple platforms

## Supported Channels

### QQ (via NapCat)
- Private messages
- Group messages  
- Rich media (images, @mentions, etc.)
- Commands and permissions

### Planned Channels
- Telegram
- Discord
- Slack
- WeChat

## Installation

1. Install dependencies:
```bash
npm install
```

2. Build the plugin:
```bash
npm run build
```

3. Copy to OpenCode plugins directory:
```bash
cp -r dist ~/.opencode/plugins/channels/
cp config.example.json ~/.opencode/plugins/channels/config.json
```

## Configuration

Edit `config.json`:

```json
{
  "napcat": {
    "websocketUrl": "ws://127.0.0.1:3002",
    "httpUrl": "http://127.0.0.1:3000",
    "websocketAccessToken": "your_token_here",
    "httpAccessToken": "your_token_here",
    "reconnectInterval": 5000,
    "maxReconnectAttempts": 10
  },
  "qq": {
    "allowedUsers": [123456789],
    "enableWhitelist": true
  },
  "opencode": {
    "preferredModel": "zai-coding-plan/glm-5"
  }
}
```

## Usage

### QQ Commands

Send these commands in QQ to interact with the plugin:

- `/help` - Show help information
- `/status` - Show system status
- `/models` - Show available models
- `/models [filter]` - Filter models by keyword
- `/model [name]` - Switch to specific model
- `/nextmodel` - Switch to next available model
- `/debugmodel` - Show current model debug info

### Rich Media Messages

AI can send rich content using special markup:

- `[image:url]` - Send image
- `[at:qq_number]` - Mention user  
- `[face:id]` - Send emoji

Example:
```
Hello [at:123456789]! Here's your image: [image:https://example.com/photo.jpg]
```

### Custom Tools

The AI can use these tools:

- `qq_send_message` - Send private message to QQ user
- `qq_send_group` - Send message to QQ group

## Requirements

- Node.js >= 18.0.0
- Bun runtime (for OpenCode)
- NapCat running with WebSocket and HTTP enabled (for QQ channel)
- QQ account configured in NapCat

## Development

```bash
# Watch mode for development
npm run dev

# Build
npm run build
```

## Architecture

```
Messaging Apps → Channel Adapters → Plugin Core → OpenCode SDK → AI Response
                    ↓                           ↓
              Protocol Handlers          Message Router
                    ↓                           ↓
              Permission System          OpenCode Bridge
```

## License

MIT
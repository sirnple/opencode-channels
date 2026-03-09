# OpenCode QQ Notify Plugin

An OpenCode plugin that enables bidirectional communication between OpenCode and QQ via NapCat (OneBot v11).

## Features

- **QQ → OpenCode**: Send messages from QQ to OpenCode AI
- **OpenCode → QQ**: Send notifications from OpenCode to QQ users/groups
- **Event Notifications**: Get notified when tasks complete or errors occur
- **Custom Tools**: AI can send QQ messages using `qq_send_message` and `qq_send_group` tools
- **Command System**: Control the plugin via QQ commands
- **Permission Management**: Whitelist users/groups and admin controls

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
cp -r dist ~/.opencode/plugins/qq-notify/
cp config.example.json ~/.opencode/plugins/qq-notify/config.json
```

## Configuration

Edit `~/.opencode/plugins/qq-notify/config.json`:

```json
{
  "napcat": {
    "websocketUrl": "ws://127.0.0.1:3001",
    "httpUrl": "http://127.0.0.1:3000",
    "accessToken": "your_token_here"
  },
  "qq": {
    "allowedUsers": [123456789],
    "allowedGroups": [987654321],
    "adminUsers": [123456789],
    "enableWhitelist": true
  }
}
```

## Usage

### QQ Commands

Send these commands in QQ to interact with the plugin:

- `/opencode <message>` - Send message to OpenCode AI
- `/opencode session <id>` - Switch/create session
- `/opencode status` - Show connection status
- `/opencode help` - Show help
- `/opencode admin reload` - Reload configuration (admin only)
- `/opencode admin broadcast <msg>` - Broadcast message (admin only)

### Custom Tools

The AI can use these tools:

- `qq_send_message` - Send private message to QQ user
- `qq_send_group` - Send message to QQ group

## Requirements

- Node.js >= 18.0.0
- Bun runtime (for OpenCode)
- NapCat running with WebSocket and HTTP enabled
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
QQ App → NapCat → WebSocket → Plugin → OpenCode SDK → AI Response
                                    ↓
                           Message Router → Permission Check
                                    ↓
                           OpenCode Bridge → QQ Notification
```

## License

MIT

# OpenCode QQ Notify Plugin - 快速开始

## ✅ 已测试功能

- [x] HTTP API 发送消息 - 成功发送到 QQ (578641017)
- [ ] WebSocket 接收消息 - 需要配置 NapCat WebSocket

## 🚀 当前可用功能

### 1. AI 发送 QQ 消息

OpenCode AI 可以使用以下工具主动向你发送 QQ 消息：

```javascript
// AI 可以调用这些工具：
qq_send_message({ userId: 578641017, message: "任务完成！" })
qq_send_group({ groupId: 123456, message: "群通知" })
```

### 2. 手动发送消息测试

```bash
# 发送私聊消息
curl -X POST http://127.0.0.1:3000/send_private_msg \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer hHpsrZC1OgUqL~_m" \
  -d '{"user_id": 578641017, "message": "测试消息"}'

# 发送群消息
curl -X POST http://127.0.0.1:3000/send_group_msg \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer hHpsrZC1OgUqL~_m" \
  -d '{"group_id": 群号, "message": "群消息"}'
```

## ⚠️ WebSocket 接收消息配置

要启用从 QQ 接收消息到 OpenCode，需要配置 NapCat 的 WebSocket：

### NapCat 配置步骤：

1. 打开 NapCat 设置
2. 找到" OneBot"或"开放平台"设置
3. 启用"正向 WebSocket"或"WebSocket 服务"
4. 设置端口为 `3002`
5. 配置 Access Token: `hHpsrZC1OgUqL~_m`
6. 保存并重启 NapCat

### 配置示例：

```json
{
  "host": "127.0.0.1",
  "port": 3002,
  "accessToken": "hHpsrZC1OgUqL~_m",
  "enable": true
}
```

配置完成后，你就可以：
- 在 QQ 发送 `/opencode <消息>` 给 OpenCode AI
- 接收 OpenCode 的任务完成通知

## 📋 当前配置

- **NapCat HTTP**: http://127.0.0.1:3000 ✅
- **NapCat WebSocket**: ws://127.0.0.1:3002 ⚠️ (需要配置)
- **Access Token**: hHpsrZC1OgUqL~_m ✅
- **你的 QQ 号**: 578641017 ✅ (管理员)
- **机器人 QQ 号**: 3930349067 ✅

## 🎯 下一步

1. 配置 NapCat WebSocket (可选，用于双向通信)
2. 在 OpenCode 中加载插件
3. 测试 AI 发送消息功能

需要帮助配置 WebSocket？请告诉我！

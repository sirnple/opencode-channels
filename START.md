# 启动 OpenCode QQ Notify 插件

## ✅ 插件已就绪

插件已经安装在 OpenCode 中，配置已完成：

- **位置**: `C:\Users\57864\.config\opencode\plugins\opencode-qq-notify-napcat`
- **状态**: 已构建，依赖已安装
- **配置**: 已在 `opencode.json` 中启用
- **NapCat**: 
  - HTTP: `http://127.0.0.1:3000` (Token: `hHpsrZC1OgUqL~_m`)
  - WebSocket: `ws://127.0.0.1:3002` (Token: `jJQgVyt43MN.iNOR`)

## 🚀 启动步骤

### 1. 确保 NapCat 正在运行

```bash
# 检查 NapCat 进程
tasklist | findstr napcat

# 检查端口是否监听
netstat -an | findstr :3000
netstat -an | findstr :3002
```

### 2. 重启 OpenCode

如果 OpenCode 正在运行，需要重启它来加载插件：

```bash
# 关闭 OpenCode，然后重新启动
```

### 3. 测试插件

在 OpenCode 中测试插件功能：

#### 方式 1: 通过 QQ 发送消息
```
1. 在 QQ 中给机器人 (3930349067) 发送消息: "/opencode 你好"
2. 等待 OpenCode AI 响应
3. 应该会收到 AI 的回复
```

#### 方式 2: AI 主动发送 QQ 消息
```
1. 在 OpenCode 中对 AI 说: "给我QQ发个消息说测试成功"
2. AI 应该会调用 qq_send_message 工具
3. 你的 QQ (578641017) 应该会收到消息
```

## 🔍 验证插件加载

启动 OpenCode 后，检查日志输出：

```
[INFO] [qq-notify] Initializing QQ Notify Plugin
[INFO] [qq-notify] Connected to NapCat WebSocket
[INFO] [NapCatAdapter] Connected to NapCat WebSocket
```

## 📱 可用的 QQ 命令

发送给 QQ Bot (3930349067):

- `/opencode <消息>` - 发送消息给 OpenCode AI
- `/opencode help` - 显示帮助
- `/opencode status` - 查看状态
- `/opencode session <id>` - 切换会话

## 🛠️ 故障排查

### 插件没有加载

1. 检查 `opencode.json` 中是否包含插件名
2. 检查 `dist/index.js` 是否存在
3. 查看 OpenCode 日志

### 无法连接到 NapCat

1. 确认 NapCat 正在运行
2. 检查端口 3000 (HTTP) 和 3002 (WebSocket) 是否监听
3. 确认 Token 配置正确

### 收不到消息

1. 确认你 (578641017) 在白名单中
2. 确认是机器人 (3930349067) 的好友
3. 测试 HTTP API: `curl` 命令发送消息

## 📝 配置文件

主配置: `C:\Users\57864\.config\opencode\plugins\opencode-qq-notify-napcat\config.json`

如需修改配置，编辑此文件后重启 OpenCode。

## 🎯 下一步

插件已经准备就绪！重启 OpenCode 即可使用。

需要帮助？查看 `TEST.md` 和 `USAGE.md` 获取更多信息。

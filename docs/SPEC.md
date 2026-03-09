# OpenCode QQ Notify Plugin - 规格说明 (SPEC)

> **状态**: ✅ 研究完成，等待用户确认后开始实现

## 1. 项目概述

### 1.1 目标
实现一个 OpenCode 插件，通过 NapCat 接入 QQ，实现 OpenCode 与 QQ 之间的双向通信。

### 1.2 核心功能
1. **QQ → OpenCode**: 用户在 QQ 上发送消息，OpenCode 接收并响应
2. **OpenCode → QQ**: OpenCode 主动向 QQ 用户/群发送消息
3. **通知推送**: 将 OpenCode 的重要事件推送到 QQ（如任务完成、错误告警等）
4. **自定义工具**: 为 OpenCode AI 提供 `qq_send_message` 等工具

### 1.3 技术栈
- **运行时**: TypeScript (Bun runtime)
- **QQ 协议**: NapCat (OneBot v11 标准)
- **通信协议**: WebSocket (NapCat → Plugin) + HTTP API (Plugin → NapCat)
- **插件框架**: OpenCode Plugin SDK (`@opencode-ai/plugin`)

---

## 2. 架构设计

### 2.1 系统架构图

```
┌──────────────────────────────────────────────────────────────────────┐
│                           OpenCode QQ Notify Plugin                  │
│  ┌────────────────┐    ┌──────────────┐    ┌───────────────────┐   │
│  │ NapCatAdapter  │───►│MessageRouter │───►│ OpenCodeBridge    │   │
│  │ - WebSocket    │    │ - 指令解析   │    │ - session.prompt  │   │
│  │ - HTTP API     │◄───│ - 权限校验   │◄───│ - event hooks     │   │
│  └───────┬────────┘    └──────────────┘    └───────────────────┘   │
│          │                                                           │
└──────────│───────────────────────────────────────────────────────────┘
           │ WebSocket / HTTP
           ▼
┌────────────────────┐              ┌─────────────────────┐
│      NapCat        │   OneBot 11  │      QQ Server      │
│  (NTQQ Adapter)    │◄────────────►│   (Tencent QQ)      │
└────────────────────┘              └─────────────────────┘
```

### 2.2 组件职责

| 组件 | 职责 | 关键方法 |
|------|------|----------|
| **NapCatAdapter** | 与 NapCat 通信 | `connect()`, `sendPrivateMsg()`, `sendGroupMsg()`, `onEvent()` |
| **MessageRouter** | 消息路由与指令解析 | `parseCommand()`, `validatePermission()`, `route()` |
| **OpenCodeBridge** | 与 OpenCode 核心交互 | `sendToSession()`, `onSessionEvent()`, `registerTools()` |
| **ConfigManager** | 配置管理 | `load()`, `validate()`, `get()` |

### 2.3 数据流

```
QQ 用户发送消息:
  QQ App → NapCat → WebSocket Event → NapCatAdapter → MessageRouter
  → OpenCodeBridge.client.session.prompt() → AI 响应
  → OpenCodeBridge.onMessage() → NapCatAdapter.sendGroupMsg() → QQ App

OpenCode 事件通知:
  OpenCode Core → session.idle event → Plugin hook
  → OpenCodeBridge.notifyQQ() → NapCatAdapter.sendPrivateMsg() → QQ App
```

---

## 3. 接口规格

### 3.1 配置文件 (`config.json`)

```json
{
  "$schema": "./schema.json",
  "napcat": {
    "websocketUrl": "ws://127.0.0.1:3001",
    "httpUrl": "http://127.0.0.1:3000",
    "accessToken": "",
    "reconnectInterval": 5000,
    "maxReconnectAttempts": 10
  },
  "opencode": {
    "defaultSession": null,
    "sessionPrefix": "qq-notify"
  },
  "qq": {
    "allowedUsers": [],
    "allowedGroups": [],
    "adminUsers": [],
    "enableWhitelist": true
  },
  "message": {
    "commandPrefix": "/opencode",
    "maxMessageLength": 4500,
    "splitMessage": true
  }
}
```

### 3.2 NapCat API 规格 (OneBot v11)

#### 3.2.1 WebSocket 连接
```
ws://<host>:<port>/
Headers:
  - Authorization: Bearer <access_token>
  - Sec-WebSocket-Protocol: 11.napcat
```

#### 3.2.2 消息发送 API

| API | 方法 | 说明 |
|-----|------|------|
| `/send_private_msg` | POST | 发送私聊消息 |
| `/send_group_msg` | POST | 发送群消息 |
| `/get_login_info` | POST | 获取登录信息 |

**请求示例:**
```json
POST /send_private_msg
{
  "user_id": 123456789,
  "message": [
    { "type": "text", "data": { "text": "Hello!" } }
  ]
}
```

#### 3.2.3 事件类型 (接收)

| 事件类型 | post_type | 说明 |
|----------|-----------|------|
| 私聊消息 | `message.private` | 收到私聊 |
| 群消息 | `message.group` | 收到群消息 |
| 连接成功 | `meta_event.lifecycle.connect` | WebSocket 连接建立 |
| 心跳 | `meta_event.heartbeat` | 心跳事件 |

**消息事件结构:**
```typescript
interface OneBotMessageEvent {
  post_type: 'message'
  message_type: 'private' | 'group'
  sub_type: string
  user_id: number
  group_id?: number
  message: MessageSegment[]
  raw_message: string
  message_id: string
  sender: {
    user_id: number
    nickname: string
    card?: string
  }
}
```

### 3.3 OpenCode Plugin API 规格

#### 3.3.1 插件入口
```typescript
import type { Plugin } from "@opencode-ai/plugin"

export const QQNotifyPlugin: Plugin = async (ctx) => {
  const { client, $, directory, worktree, project } = ctx
  return {
    // Hooks
  }
}
```

#### 3.3.2 可用事件 Hooks

| 事件 | 触发时机 | 用途 |
|------|----------|------|
| `session.idle` | 会话空闲（任务完成） | 推送完成通知到 QQ |
| `session.error` | 会话错误 | 推送错误告警 |
| `tool.execute.after` | 工具执行后 | 监控工具调用 |
| `message.updated` | 消息更新 | 同步 AI 响应到 QQ |

#### 3.3.3 SDK Client 方法

```typescript
// 会话管理
client.session.create({ id: string })
client.session.prompt({ id: string, prompt: string })
client.session.list()
client.session.get({ id: string })

// TUI 交互
client.tui.showToast({ message: string })
client.tui.appendPrompt({ prompt: string })

// 日志
client.app.log({ body: { level, message, extra } })
```

#### 3.3.4 自定义 Tool
```typescript
import { tool } from "@opencode-ai/plugin"

tool({
  description: "Send QQ message",
  args: {
    target: tool.schema.string(),
    message: tool.schema.string(),
  },
  async execute(args, ctx) {
    // 实现发送逻辑
  }
})
```

---

## 4. 功能规格

### 4.1 指令系统

| 指令 | 说明 | 权限 | 示例 |
|------|------|------|------|
| `/opencode <消息>` | 向 OpenCode 发送消息 | 白名单用户 | `/opencode 帮我写个排序函数` |
| `/opencode session <id>` | 切换/创建会话 | 白名单用户 | `/opencode session project-a` |
| `/opencode status` | 查看连接状态 | 白名单用户 | `/opencode status` |
| `/opencode help` | 显示帮助 | 白名单用户 | `/opencode help` |
| `/opencode admin reload` | 重载配置 | 管理员 | `/opencode admin reload` |
| `/opencode admin broadcast <msg>` | 广播消息 | 管理员 | `/opencode admin broadcast 系统维护` |

### 4.2 OpenCode 事件 → QQ 通知

| OpenCode 事件 | QQ 通知内容 | 配置开关 |
|---------------|-------------|----------|
| `session.idle` | "✅ 任务完成" | `notifyOnComplete` |
| `session.error` | "❌ 错误: {error}" | `notifyOnError` |
| `tool.execute.after` | (可选) 工具执行日志 | `notifyOnTool` |

### 4.3 消息分段策略

```typescript
interface SplitConfig {
  maxLength: number      // 默认 4500
  splitOnSentence: boolean // 优先在句号处分段
  includePartNumber: boolean // 添加 [1/3] 标记
}
```

### 4.4 会话映射

```
QQ 用户 ID → OpenCode Session ID
123456789 → qq-user-123456789
群 987654321 → qq-group-987654321
```

### 4.5 自定义工具

| 工具名 | 描述 | 参数 |
|--------|------|------|
| `qq_send_message` | 发送私聊消息 | `userId: number`, `message: string` |
| `qq_send_group` | 发送群消息 | `groupId: number`, `message: string` |

---

## 5. 项目结构

```
opencode-qq-notify-napcat/
├── src/
│   ├── index.ts              # 插件入口
│   ├── adapter/
│   │   ├── napcat.ts         # NapCat WebSocket/HTTP 适配器
│   │   └── types.ts          # OneBot 类型定义
│   ├── router/
│   │   ├── message.ts        # 消息路由器
│   │   ├── command.ts        # 指令解析
│   │   └── permission.ts     # 权限校验
│   ├── bridge/
│   │   └── opencode.ts       # OpenCode SDK 桥接
│   ├── tools/
│   │   └── qq-tools.ts       # 自定义工具定义
│   ├── config/
│   │   ├── manager.ts        # 配置管理
│   │   └── schema.json       # JSON Schema
│   └── utils/
│       ├── message-split.ts  # 消息分段
│       └── logger.ts         # 日志工具
├── docs/
│   └── SPEC.md               # 本文档
├── config.example.json       # 配置示例
├── package.json
└── tsconfig.json
```

---

## 6. 类型定义

```typescript
// ============ NapCat 类型 ============

interface NapCatConfig {
  websocketUrl: string
  httpUrl: string
  accessToken?: string
  reconnectInterval: number
  maxReconnectAttempts: number
}

interface MessageSegment {
  type: 'text' | 'image' | 'at' | 'reply' | 'face' | string
  data: Record<string, any>
}

interface OneBotEvent {
  time: number
  self_id: number
  post_type: string
  [key: string]: any
}

// ============ OpenCode 类型 ============

interface PluginContext {
  project: any
  client: OpenCodeClient
  $: ShellAPI
  directory: string
  worktree: string
}

interface OpenCodeClient {
  session: SessionAPI
  tui: TUIAPI
  app: AppAPI
  file: FileAPI
  event: EventAPI
}

// ============ 内部类型 ============

interface InternalMessage {
  id: string
  source: 'private' | 'group'
  userId: number
  groupId?: number
  content: string
  timestamp: number
  sender: {
    id: number
    name: string
  }
}

interface SessionMapping {
  qqId: number
  qqType: 'user' | 'group'
  openCodeSessionId: string
  createdAt: number
}
```

---

## 7. 非功能性需求

### 7.1 性能
- 消息延迟 < 2s
- 支持并发处理 10+ 消息
- 内存占用 < 100MB

### 7.2 可靠性
- WebSocket 断线自动重连（指数退避）
- 消息发送失败重试（最多 3 次）
- 错误日志记录

### 7.3 安全性
- Access Token 验证
- 白名单机制（用户/群）
- 管理员权限分离
- 敏感配置加密存储（可选）

---

## 8. 错误处理

### 8.1 错误类型

| 错误 | 处理方式 |
|------|----------|
| WebSocket 断开 | 指数退避重连，最大 10 次 |
| HTTP 请求失败 | 重试 3 次，间隔 1s |
| 消息发送失败 | 记录日志，不重试 |
| 配置错误 | 启动时验证，报错退出 |

### 8.2 日志级别

```typescript
await client.app.log({
  body: {
    service: 'qq-notify',
    level: 'info' | 'warn' | 'error' | 'debug',
    message: string,
    extra?: Record<string, any>
  }
})
```

---

## 9. 测试策略

### 9.1 单元测试
- `NapCatAdapter` 消息解析/发送
- `MessageRouter` 指令识别
- 消息分段逻辑
- 权限校验

### 9.2 集成测试
- Mock NapCat WebSocket Server
- Mock OpenCode SDK Client
- 完整消息流程测试

### 9.3 端到端测试
- 真实 NapCat 环境测试
- 多用户并发测试

---

## 10. 部署与使用

### 10.1 安装

**方式 1: 本地文件**
```bash
# 复制到项目插件目录
cp -r ./dist .opencode/plugins/qq-notify/
```

**方式 2: npm 包**
```json
// opencode.json
{
  "plugin": ["opencode-qq-notify-napcat"]
}
```

### 10.2 配置

1. 复制配置模板:
```bash
cp config.example.json ~/.config/opencode/plugins/qq-notify/config.json
```

2. 编辑配置:
```json
{
  "napcat": {
    "websocketUrl": "ws://127.0.0.1:3001",
    "httpUrl": "http://127.0.0.1:3000",
    "accessToken": "your_token"
  },
  "qq": {
    "adminUsers": [123456789],
    "allowedUsers": [123456789],
    "allowedGroups": [987654321]
  }
}
```

### 10.3 启动 NapCat

```bash
# 确保 NapCat 运行中
# 配置 WebSocket 端口: 3001
# 配置 HTTP 端口: 3000
```

---

## 11. 实现里程碑

### Phase 1: 基础架构 (MVP)
- [ ] 项目初始化 (package.json, tsconfig.json)
- [ ] NapCatAdapter 实现 (WebSocket 连接)
- [ ] 基本消息收发
- [ ] 配置管理

### Phase 2: 核心功能
- [ ] MessageRouter 实现
- [ ] 指令系统
- [ ] OpenCode SDK 集成
- [ ] 会话管理

### Phase 3: 自定义工具
- [ ] `qq_send_message` 工具
- [ ] `qq_send_group` 工具
- [ ] 工具权限控制

### Phase 4: 事件通知
- [ ] `session.idle` → QQ 通知
- [ ] `session.error` → QQ 告警
- [ ] 消息分段实现

### Phase 5: 增强特性
- [ ] 管理员指令
- [ ] 配置热重载
- [ ] 错误恢复机制
- [ ] 日志完善

### Phase 6: 测试与文档
- [ ] 单元测试
- [ ] 集成测试
- [ ] README 文档
- [ ] 使用示例

---

## 12. 参考资料

- [NapCat 官方文档](https://napneko.github.io/guide/napcat)
- [NapCat API 文档](https://napneko.github.io/develop/api/doc)
- [OneBot 11 标准](https://11.onebot.dev/)
- [OpenCode Plugin 文档](https://opencode.ai/docs/plugins/)
- [OpenCode SDK 文档](https://opencode.ai/docs/sdk/)

---

## 13. 待确认事项

> **请用户确认以下问题后开始实现:**

1. **消息格式**: 是否需要支持富媒体（图片、表情等）？
2. **会话持久化**: 是否需要保存会话历史到本地？
3. **多账号**: 是否需要支持多个 QQ 账号？
4. **通知策略**: 除了 `session.idle` 和 `session.error`，还需要哪些事件通知？

---

**状态**: ⏳ 等待用户确认后开始实现

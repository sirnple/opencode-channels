# 测试指南

## 测试前准备

### 1. 确认 NapCat 配置

确保 NapCat 正在运行，并且：
- WebSocket 端口已开启（默认 3001）
- HTTP API 端口已开启（默认 3000）
- 已登录 QQ 账号

### 2. 编辑测试配置

编辑 `test-adapter.js` 文件，修改以下配置：

```javascript
const config = {
  websocketUrl: 'ws://127.0.0.1:3001',  // NapCat WebSocket 地址
  httpUrl: 'http://127.0.0.1:3000',      // NapCat HTTP 地址
  accessToken: '',                        // 如果设置了 access token，填写在这里
}

const TEST_USER_ID = 123456789  // 替换为您的 QQ 号
const TEST_GROUP_ID = 987654321  // 替换为要测试的群号（可选）
```

## 运行测试

### 方法 1: 直接运行（推荐）

```bash
node test-adapter.js
```

### 方法 2: 使用 Bun 运行

```bash
bun test-adapter.js
```

## 测试步骤

测试脚本会自动执行以下步骤：

1. **连接 NapCat WebSocket**
   - 显示连接状态
   - 如果失败会显示错误信息

2. **等待连接稳定**
   - 等待 2 秒确保连接正常

3. **发送测试私聊消息**
   - 向配置的 QQ 号发送测试消息
   - 检查您的 QQ 是否收到消息

4. **发送测试群消息（可选）**
   - 如果配置了群号，会向群发送测试消息
   - 检查群聊是否收到消息

5. **接收消息测试**
   - 脚本会监听 30 秒
   - 在此期间用 QQ 给自己或插件 QQ 发送任意消息
   - 脚本会显示收到的消息内容

## 预期结果

### 成功情况

```
开始测试 NapCat 适配器...

1. 连接到 NapCat WebSocket...
   URL: ws://127.0.0.1:3001
✅ 连接成功!

2. 等待连接稳定...
✅ 连接稳定

3. 发送测试私聊消息到用户 123456789...
✅ 私聊消息发送成功!
   返回结果: { status: 'ok', retcode: 0, data: { message_id: '...' } }

5. 等待接收消息（请在QQ发送任意消息）...
   测试将运行30秒，请在此期间发送消息到QQ
   按 Ctrl+C 可随时退出

收到事件: { "post_type": "message", "message_type": "private", ... }
✅ 成功收到QQ消息!
消息类型: private
发送者ID: 123456789
消息内容: 你好

测试完成!
```

### 失败情况及解决方案

#### 错误 1: 连接失败
```
❌ 测试失败: connect ECONNREFUSED
```
**解决方案:**
- 检查 NapCat 是否正在运行
- 检查 WebSocket 地址和端口是否正确
- 检查防火墙设置

#### 错误 2: 发送消息失败
```
❌ 私聊消息发送失败: 401 Unauthorized
```
**解决方案:**
- 检查 access token 配置是否正确
- 检查 NapCat 日志查看详细错误

#### 错误 3: 收不到消息
**可能原因:**
- NapCat 没有正确上报事件
- QQ 好友关系问题（私聊需要是好友）
- 群权限问题（需要在群内）

## 手动测试

如果自动测试有问题，可以手动测试：

### 1. 测试 HTTP API

```bash
# 发送私聊消息
curl -X POST http://127.0.0.1:3000/send_private_msg \
  -H "Content-Type: application/json" \
  -d '{"user_id": 123456789, "message": "测试消息"}'

# 发送群消息
curl -X POST http://127.0.0.1:3000/send_group_msg \
  -H "Content-Type: application/json" \
  -d '{"group_id": 987654321, "message": "测试消息"}'
```

### 2. 测试 WebSocket 连接

使用 WebSocket 客户端（如浏览器控制台）：

```javascript
const ws = new WebSocket('ws://127.0.0.1:3001')
ws.onopen = () => console.log('已连接')
ws.onmessage = (event) => console.log('收到消息:', event.data)
```

## 下一步

测试成功后：

1. ✅ NapCat 适配器工作正常
2. ✅ 可以下一步配置 OpenCode 插件
3. ✅ 创建实际使用的配置文件

需要帮助？检查 NapCat 日志获取更多信息。

# 富文本消息使用说明

## AI如何发送富文本消息

AI可以通过在回复中使用特殊标记来发送富文本消息：

### 图片
```
[image:https://example.com/photo.jpg]
[image:http://localhost:8000/images/chart.png]
```

### @用户
```
[at:578641017]
```

### 表情
```
[face:1]  [face:2]  等（数字为QQ表情ID）
```

### 混合使用示例
```
你好 [at:578641017]！
这是你要的图片：[image:https://example.com/photo.jpg]
请查收！ [face:1]
```

## 工具直接调用

AI也可以通过 `qq_send_message` 和 `qq_send_group` 工具的 `segments` 参数发送富文本：

### 发送图片
```json
{
  "userId": 578641017,
  "segments": [
    {
      "type": "text",
      "data": {"text": "这是你要的图片："}
    },
    {
      "type": "image", 
      "data": {"file": "https://example.com/photo.jpg"}
    }
  ]
}
```

### 发送@消息
```json
{
  "groupId": 123456789,
  "segments": [
    {
      "type": "at",
      "data": {"qq": 578641017}
    },
    {
      "type": "text",
      "data": {"text": " 请看这条消息"}
    }
  ]
}
```

### 发送混合消息
```json
{
  "userId": 578641017,
  "segments": [
    {
      "type": "text",
      "data": {"text": "你好！"}
    },
    {
      "type": "at",
      "data": {"qq": 123456789}
    },
    {
      "type": "text", 
      "data": {"text": " 这是图片："}
    },
    {
      "type": "image",
      "data": {"file": "https://example.com/photo.jpg"}
    },
    {
      "type": "face",
      "data": {"id": 1}
    }
  ]
}
```

## 支持的消息类型

- `text`: 纯文本
- `image`: 图片 (支持URL或base64)
- `at`: @用户
- `face`: QQ表情
- `record`: 语音
- `video`: 视频
- `reply`: 回复消息
export interface MessageSegment {
  type: 'text' | 'image' | 'at' | 'reply' | 'face' | string
  data: Record<string, any>
}

export interface OneBotEvent {
  time: number
  self_id: number
  post_type: string
}

export interface OneBotMessageEvent extends OneBotEvent {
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

export interface OneBotLifecycleEvent extends OneBotEvent {
  post_type: 'meta_event'
  meta_event_type: 'lifecycle'
  sub_type: 'connect' | 'disconnect' | 'enable' | 'disable'
}

export interface OneBotHeartbeatEvent extends OneBotEvent {
  post_type: 'meta_event'
  meta_event_type: 'heartbeat'
  interval: number
}

export type OneBotEventUnion = OneBotMessageEvent | OneBotLifecycleEvent | OneBotHeartbeatEvent

export interface SendPrivateMsgParams {
  user_id: number
  message: MessageSegment[] | string
  auto_escape?: boolean
}

export interface SendGroupMsgParams {
  group_id: number
  message: MessageSegment[] | string
  auto_escape?: boolean
}

export interface SetInputStatusParams {
  user_id: number
  event: 'input' | 'typing'
}

export interface SetGroupInputStatusParams {
  group_id: number
  user_id: number
  event: 'input' | 'typing'
}

export interface SendMsgResponse {
  status: 'ok' | 'failed'
  retcode: number
  data: {
    message_id: string
  }
}

export interface NapCatConfig {
  websocketUrl: string
  httpUrl: string
  websocketAccessToken?: string
  httpAccessToken?: string
  reconnectInterval: number
  maxReconnectAttempts: number
}

export interface OfficialBotConfig {
  appId: string
  appSecret: string
  sandbox?: boolean
  type: 'guild' | 'group'
  reconnectInterval?: number
  maxReconnectAttempts?: number
}

export interface QQBotEvent {
  id: string
  type: string
  timestamp: number
  guild_id?: string
  channel_id?: string
  group_id?: string
  user_id: string
  data: any
}

export interface QQBotMessageEvent extends QQBotEvent {
  type: 'MESSAGE_CREATE'
  content: string
  author: {
    id: string
    username: string
    bot?: boolean
  }
  guild_id?: string
  channel_id?: string
  group_id?: string
}

export type QQBotEventUnion = QQBotMessageEvent

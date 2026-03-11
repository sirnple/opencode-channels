export interface QQAdapter {
  connect(): Promise<void>
  disconnect(): void
  onEvent(handler: (event: any) => void | Promise<void>): void
  sendPrivateMessage(params: { user_id: string | number; message: any }): Promise<any>
  sendGroupMessage(params: { group_id: string | number; message: any }): Promise<any>
}

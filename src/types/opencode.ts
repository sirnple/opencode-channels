export interface OpenCodeClient {
  session: any
  tui: any
  app: any
  event: any
  file: any
}

export interface Tool {
  description: string
  inputSchema: any
  execute: (params: any) => any
}

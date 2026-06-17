// 设备类型
export interface Device {
  id: string
  name: string
  type: DeviceType
  ip?: string
  zone?: string
  status?: 'online' | 'offline' | 'warning'
  position?: { x: number; y: number }
  createdAt?: string
  updatedAt?: string
}

export type DeviceType =
  | 'camera'
  | 'encoder'
  | 'decoder'
  | 'switch'
  | 'router'
  | 'monitor'
  | 'speaker'
  | 'server'
  | 'recorder'
  | 'mic'
  | 'matrix'
  | 'mixer'
  | 'cpu'
  | 'cloud'

// 链路节点
export interface LinkageNode {
  id: string
  name: string
  type: DeviceType
  position: { x: number; y: number }
  data?: Record<string, unknown>
}

// 链路连接
export interface LinkageConnection {
  id: string
  from: string
  to: string
  type?: string
  label?: string
  arrowDirection?: 'forward' | 'backward' | 'both'
}

// 链路图
export interface Linkage {
  id: string
  name: string
  nodes: LinkageNode[]
  connections: LinkageConnection[]
  createdAt?: string
  updatedAt?: string
}

// 知识条目
export interface Knowledge {
  id: string
  title: string
  content: string
  tags?: string[]
  createdAt?: string
  updatedAt?: string
}

// AI对话消息
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  diagrams?: {
    mermaid?: string
    plantuml?: string
  }
}

// 分区
export interface Zone {
  id: string
  name: string
  color?: string
  deviceIds?: string[]
}

// API 响应格式
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
}

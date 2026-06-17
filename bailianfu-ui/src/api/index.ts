import axios from 'axios'

// 使用相对路径，通过 Vite 代理转发到后端
const api = axios.create({
  baseURL: '',
  timeout: 120000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 设备相关接口
const devicesApi = {
  list: () => api.get('/api/devices'),
  create: (data: any) => api.post('/api/devices', data),
  update: (id: number, data: any) => api.put(`/api/devices/${id}`, data),
  delete: (id: number) => api.delete(`/api/devices/${id}`),
}

// 设备类型接口
const deviceTypesApi = {
  list: () => api.get('/api/device-types'),
}

// 分区接口
const zonesApi = {
  list: () => api.get('/api/zones'),
  create: (data: any) => api.post('/api/zones', data),
  update: (id: number, data: any) => api.put(`/api/zones/${id}`, data),
  delete: (id: number) => api.delete(`/api/zones/${id}`),
}

// 模板接口
const templatesApi = {
  list: () => api.get('/api/templates'),
}

// AI 助手（通用对话）- 调用 /api/agent/chat
const agentApi = {
  chat: (data: { message: string; context?: string; stream?: boolean }) =>
    api.post('/api/agent/chat', data),
  health: () => api.get('/api/agent/chat'),
}

// 设备专用助手 - 调用 /api/devices/assistant
const assistantApi = {
  chat: (data: { query: string; messages?: any[] }) =>
    api.post('/api/devices/assistant', data),
}

// 知识库接口
const knowledgeApi = {
  list: () => api.get('/api/knowledge'),
  create: (data: any) => api.post('/api/knowledge', data),
  update: (id: string, data: any) => api.put(`/api/knowledge/${id}`, data),
  delete: (id: string) => api.delete(`/api/knowledge/${id}`),
}

// 链路生成接口
const linkageApi = {
  generate: (data: { prompt: string; context?: string }) =>
    api.post('/api/linkage/generate', data),
}

export {
  api,
  devicesApi,
  deviceTypesApi,
  zonesApi,
  templatesApi,
  agentApi,
  assistantApi,
  knowledgeApi,
  linkageApi,
}

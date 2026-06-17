<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { VueFlow, MarkerType } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import { 
  ChevronRight, Cpu, GitBranch, Wand2, Loader2,
  Plus, Trash2, Save, Download, RotateCcw
} from 'lucide-vue-next'
import type { DeviceType } from '@/types'
import { useChatStore } from '@/stores/chatStore'
import { linkageApi } from '@/api'

const chatStore = useChatStore()

// 设备库折叠状态 - 默认隐藏
const devicePanelExpanded = ref(false)

// 节点类型定义
interface FlowNode {
  id: string
  position: { x: number; y: number }
  data: { label: string; deviceType: DeviceType }
  style?: Record<string, string>
  sourcePosition?: 'right' | 'left' | 'top' | 'bottom'
  targetPosition?: 'right' | 'left' | 'top' | 'bottom'
}

// 链路图数据 - 带4个方向的Handle
const nodes = ref<any[]>([
  {
    id: '1',
    type: 'default',
    position: { x: 250, y: 150 },
    data: { label: '主摄像头', deviceType: 'camera' },
    class: 'custom-node',
    style: { background: '#00d4ff20', border: '2px solid #00d4ff', borderRadius: '8px', padding: '10px', color: '#fff' },
    handles: [
      { id: 'left', position: 'left' },
      { id: 'right', position: 'right' },
      { id: 'top', position: 'top' },
      { id: 'bottom', position: 'bottom' },
    ],
  },
  {
    id: '2',
    type: 'default',
    position: { x: 500, y: 150 },
    data: { label: '编码器', deviceType: 'encoder' },
    class: 'custom-node',
    style: { background: '#a855f720', border: '2px solid #a855f7', borderRadius: '8px', padding: '10px', color: '#fff' },
    handles: [
      { id: 'left', position: 'left' },
      { id: 'right', position: 'right' },
      { id: 'top', position: 'top' },
      { id: 'bottom', position: 'bottom' },
    ],
  },
  {
    id: '3',
    type: 'default',
    position: { x: 750, y: 150 },
    data: { label: '核心交换机', deviceType: 'switch' },
    class: 'custom-node',
    style: { background: '#64748b20', border: '2px solid #64748b', borderRadius: '8px', padding: '10px', color: '#fff' },
    handles: [
      { id: 'left', position: 'left' },
      { id: 'right', position: 'right' },
      { id: 'top', position: 'top' },
      { id: 'bottom', position: 'bottom' },
    ],
  },
])

const edges = ref<any[]>([
  { 
    id: 'e1-2', 
    source: '1', 
    target: '2', 
    animated: true, 
    label: 'SDI',
    markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20, color: '#3b82f6' },
  },
  { 
    id: 'e2-3', 
    source: '2', 
    target: '3', 
    animated: true, 
    label: 'Ethernet',
    markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20, color: '#3b82f6' },
  },
])

// 设备类型
const deviceTypes = [
  { type: 'camera', label: '摄像头', color: '#00d4ff' },
  { type: 'encoder', label: '编码器', color: '#a855f7' },
  { type: 'decoder', label: '解码器', color: '#9333ea' },
  { type: 'switch', label: '交换机', color: '#64748b' },
  { type: 'router', label: '路由器', color: '#475569' },
  { type: 'monitor', label: '显示器', color: '#22c55e' },
  { type: 'speaker', label: '音响', color: '#ec4899' },
  { type: 'server', label: '服务器', color: '#f59e0b' },
  { type: 'recorder', label: '录播', color: '#f97316' },
  { type: 'mic', label: '麦克风', color: '#14b8a6' },
]

// 添加节点
function addNode(type: DeviceType, label: string, color: string) {
  const newNode: any = {
    id: `node-${Date.now()}`,
    type: 'default',
    position: { x: 400 + Math.random() * 200, y: 300 + Math.random() * 100 },
    data: { label, deviceType: type },
    style: { background: `${color}20`, border: `2px solid ${color}`, borderRadius: '8px', padding: '10px', color: '#fff' },
  }
  nodes.value.push(newNode)
}

// 处理连接 - 使用@connect事件
function onConnect(params: any) {
  console.log('连接事件:', params)
  const newEdge = {
    id: `e${params.source}-${params.target}-${Date.now()}`,
    source: params.source,
    target: params.target,
    animated: true,
    label: '',
    markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20, color: '#3b82f6' },
  }
  edges.value.push(newEdge)
}

// 自定义连接验证 - 允许任意连接
function isValidConnection(connection: any, nodes: any[]) {
  console.log('验证连接:', connection)
  // 不限制任何连接，返回true允许
  return true
}

// 双击边删除连线
function onEdgeDoubleClick({ edge }: { edge: any }) {
  const currentLabel = edge.label || ''
  const newLabel = prompt('请输入连接协议标注（如：SDI、HDMI、Ethernet）：', currentLabel)
  if (newLabel === null) return // 取消

  const idx = edges.value.findIndex(e => e.id === edge.id)
  if (newLabel === '') {
    // 空值删除边
    if (confirm('协议为空，确定要删除这条连线吗？')) {
      if (idx !== -1) {
        edges.value.splice(idx, 1)
      }
    }
  } else {
    // 更新label
    if (idx !== -1) {
      edges.value[idx].label = newLabel
    }
  }
}

// AI生成弹窗
const showGenerateDialog = ref(false)
const generatePrompt = ref('')
const generateLoading = ref(false)
const generateResult = ref<any>(null)
const generateError = ref('')
const warningsCollapsed = ref(true) // warnings 折叠状态

// 从对话历史中提取设备链路信息
function extractLinkageFromChat(): string {
  const messages = chatStore.messages
  if (messages.length === 0) {
    return ''
  }

  // 合并所有对话内容
  const allContent = messages.map(m => m.content).join('\n')

  // 提取所有 Mermaid 代码块
  const mermaidMatches = [...allContent.matchAll(/```mermaid\s+([\s\S]*?)```/gi)]

  if (mermaidMatches.length > 0) {
    // 返回带 mermaid 标签的原始内容，让后端能识别
    const combinedMermaidContent = mermaidMatches.map(m => '```mermaid\n' + m[1].trim() + '\n```').join('\n\n')
    return combinedMermaidContent
  }

  // 没有 Mermaid，再用关键词提取
  return extractFromText(allContent)
}

// 从单个 Mermaid 内容中提取设备集合和连接列表（不生成字符串）
function extractFromMermaidRaw(mermaid: string): { devices: Set<string>; connections: string[] } {
  const nodeRegex = /\[([^\[\]\(\)]+)\]|\(([^()]+)\)|\{\{([^{}]+)\}\}/g
  const devices = new Set<string>()
  let match

  // 提取所有节点
  while ((match = nodeRegex.exec(mermaid)) !== null) {
    const name = (match[1] || match[2] || match[3] || '').trim()
    if (name && !isMermaidKeyword(name) && name.length > 0 && name.length < 50) {
      devices.add(name)
    }
  }

  // 匹配 Mermaid 连接关系，支持中文节点ID
  // 支持: A --> B, A -->|label| B, A[label] --> B[label], A((label)) --> B((label)) 等
  // 节点ID可以是中文、英文、数字、下划线的组合
  // 注意: [^\s\[\]] 匹配不含空白和方括号的字符
  const connectionRegex = /([^\s\[\]]+?)\s*(?:-->|-[=-]>|---)\s*(?:\|([^|]+)\|)?\s*([^\s\[\]]+?)(?=\s*$|\n|-->|-[=-]>|---)/g
  const connections: string[] = []

  while ((match = connectionRegex.exec(mermaid)) !== null) {
    const from = match[1]?.trim()
    const label = match[2]?.trim()
    const to = match[3]?.trim()

    // 过滤掉 Mermaid 关键字和空值
    const isValidId = (s: string) => s && s.length > 0 && s.length < 50 && !isMermaidKeyword(s)

    if (isValidId(from) && isValidId(to)) {
      if (label) {
        connections.push(`${from} → ${label} → ${to}`)
      } else {
        connections.push(`${from} → ${to}`)
      }
    }
  }

  return { devices, connections }
}

// 格式化提取结果为字符串
function formatExtractionResult(devices: Set<string>, connections: string[], mermaidContent?: string): string {
  let result = '# 从 Mermaid 链路图中提取的信息\n\n'

  if (devices.size > 0) {
    result += '## 设备列表：\n'
    devices.forEach(d => result += `- ${d}\n`)
    result += '\n'
  }

  if (connections.length > 0) {
    result += '## 连接关系：\n'
    const unique = [...new Set(connections)]
    unique.forEach(c => result += `- ${c}\n`)
    result += '\n'
  }

  if (devices.size === 0) {
    result += '（未能从 Mermaid 中提取到设备信息）\n'
  } else {
    result += '## 请确认链路：\n'
  }

  // 把原始 Mermaid 内容附在后面，方便后端解析
  if (mermaidContent) {
    result += '\n--- 原始 Mermaid 代码 ---\n'
    result += '```mermaid\n' + mermaidContent.trim() + '\n```\n'
  }

  return result
}

// 检查是否是 Mermaid 关键字（只过滤真正的语法词，不过滤设备名）
function isMermaidKeyword(text: string): boolean {
  const keywords = new Set([
    'graph', 'flowchart', 'flowchart TD', 'flowchart BT', 'flowchart RL', 'flowchart LR',
    'subgraph', 'end', 'style', 'class', 'linkStyle',
    'click', 'href', 'target', 'default',
    'direction TB', 'direction TD', 'direction BT', 'direction RL', 'direction LR',
  ])
  return keywords.has(text.toLowerCase())
}

// 从普通文本中提取设备信息（没有 Mermaid 时使用）
function extractFromText(text: string): string {
  // 常见设备关键词（用于提取）
  const deviceKeywords = [
    '摄像头', '相机', '摄像机', '编码器', '解码器', '交换机', '路由器',
    '调音台', '麦克风', '话筒', '音响', '音箱', '显示器', '大屏', '屏幕',
    '采集卡', '导播台', '矩阵', '录播', '服务器', '电脑', '笔记本',
  ]

  // 排除词（这些不是设备）
  const excludeKeywords = new Set([
    '连接', '接到', '接入', '输入', '输出', '接口', '端口', '网络',
    '线', '线缆', '链路', '方案', '设计', '使用', '采用', '配置',
    '简化', '完整', '建议', '可以', '需要', '包含', '系统', '设备',
  ])

  // 提取设备列表
  const foundDevices = new Set<string>()
  for (const keyword of deviceKeywords) {
    // 匹配包含关键词的行
    const regex = new RegExp(`[^\\n]*(?:${keyword})[^\\n]*`, 'gi')
    const matches = text.match(regex)
    if (matches) {
      matches.forEach(match => {
        // 提取关键词前后的设备名
        const parts = match.split(new RegExp(keyword))
        parts.forEach(part => {
          const trimmed = part.trim()
          // 过滤掉排除词和太短/太长的内容
          if (trimmed.length > 1 && trimmed.length < 30 && !excludeKeywords.has(trimmed)) {
            foundDevices.add(`${trimmed}${keyword}`)
          }
        })
        // 也把整句加上
        const fullTrim = match.trim()
        if (fullTrim.length > 2 && fullTrim.length < 100) {
          foundDevices.add(fullTrim)
        }
      })
    }
  }

  // 连接关系关键词
  const connectionKeywords = ['→', '->', '连接', '接到', '接入', '输出到', '输入到', '通往']
  const connections: string[] = []
  for (const keyword of connectionKeywords) {
    const regex = new RegExp(`[^\\n]*(?:${keyword})[^\\n]*`, 'gi')
    const matches = text.match(regex)
    if (matches) {
      matches.forEach(match => {
        const trimmed = match.trim()
        if (trimmed.length > 5 && trimmed.length < 150) {
          connections.push(trimmed)
        }
      })
    }
  }

  let result = '# 从对话中提取的链路信息\n\n'

  if (foundDevices.size > 0) {
    result += '## 涉及的设备：\n'
    foundDevices.forEach(d => {
      result += `- ${d}\n`
    })
    result += '\n'
  }

  if (connections.length > 0) {
    result += '## 连接关系：\n'
    const uniqueConnections = [...new Set(connections)]
    uniqueConnections.forEach(c => {
      result += `- ${c}\n`
    })
    result += '\n'
  }

  if (foundDevices.size === 0 && connections.length === 0) {
    result += '（未能自动提取到设备信息，请手动描述链路需求）\n\n'
    result += '例如：摄像头 → 编码器 → 交换机 → 解码器 → 显示器\n'
  } else {
    result += '## 请确认或修改上述链路描述：\n'
  }

  return result
}

// 打开AI生成对话框时，自动提取对话中的链路信息
function openGenerateDialog() {
  generatePrompt.value = extractLinkageFromChat()
  showGenerateDialog.value = true
}

async function handleGenerateLinkage() {
  if (!generatePrompt.value.trim()) return
  generateLoading.value = true
  generateError.value = ''
  generateResult.value = null
  
  try {
    // 构建对话上下文
    const context = chatStore.messages
      .slice(0, -1) // 排除最新一条（如果最后是用户输入的话）
      .map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`)
      .join('\n')

    // 调用后端链路生成 API
    const res = await linkageApi.generate({
      prompt: generatePrompt.value,
      context: context || undefined,
    })

    if (res.data?.success && res.data?.nodes) {
      // 清空现有链路图
      nodes.value = []
      edges.value = []

      // 转换节点格式 - 直接使用 API 返回的节点 ID
      res.data.nodes.forEach((node: any) => {
        const colorMap: Record<string, string> = {
          camera: '#00d4ff', encoder: '#a855f7', decoder: '#9333ea',
          switch: '#64748b', router: '#475569', mixer: '#06b6d4',
          mic: '#14b8a6', speaker: '#ec4899', monitor: '#22c55e',
          capture: '#f59e0b', switcher: '#8b5cf6', matrix: '#8b5cf6',
          recorder: '#f97316', server: '#f59e0b', computer: '#64748b',
        }
        const color = colorMap[node.type] || '#64748b'
        const newNode: FlowNode = {
          id: node.id,  // 直接使用 API 返回的节点 ID
          position: { x: node.x || 100, y: node.y || 200 },
          data: { label: node.name, deviceType: node.type as DeviceType },
          style: { background: `${color}20`, border: `2px solid ${color}` },
          sourcePosition: 'right',
          targetPosition: 'left',
        }
        nodes.value.push(newNode)
      })

      // 转换连接关系 - 直接使用 API 返回的节点 ID 引用
      if (res.data.connections) {
        res.data.connections.forEach((conn: any, index: number) => {
          if (conn.from && conn.to) {
            edges.value.push({
              id: conn.id || `gen-e${index}`,
              source: conn.from,  // 直接使用 API 返回的 from ID
              target: conn.to,      // 直接使用 API 返回的 to ID
              animated: true,
              label: conn.label || '',
            })
          }
        })
      }

      generateResult.value = {
        description: res.data.description || `已生成 ${res.data.nodes.length} 个设备节点`,
        warnings: res.data.warnings || [],
      }
    } else {
      generateError.value = res.data?.error || '链路生成失败'
    }
  } catch (e: any) {
    generateError.value = e.response?.data?.error || e.message || '生成失败'
  } finally {
    generateLoading.value = false
  }
}

// 导出链路
function exportLinkage() {
  const data = JSON.stringify({ nodes: nodes.value, edges: edges.value }, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `linkage-${Date.now()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// 清空链路
function clearLinkage() {
  if (!confirm('确定要清空当前链路图吗？')) return
  nodes.value = []
  edges.value = []
}

function getNodeColor(type: string) {
  const colorMap: Record<string, string> = {
    camera: '#00d4ff',
    encoder: '#a855f7',
    decoder: '#9333ea',
    switch: '#64748b',
    router: '#475569',
    monitor: '#22c55e',
    speaker: '#ec4899',
    server: '#f59e0b',
    recorder: '#f97316',
    mic: '#14b8a6',
  }
  return colorMap[type] || '#64748b'
}
</script>

<template>
  <div class="h-full flex">
    <!-- 左侧设备库面板 -->
    <div 
      class="bg-[#1e293b] border-r border-slate-700 flex flex-col transition-all duration-300 relative"
      :class="devicePanelExpanded ? 'w-56' : 'w-0'"
    >
      <div v-if="devicePanelExpanded" class="w-56 h-full flex flex-col">
        <!-- 收起按钮 -->
        <button
          class="absolute top-1/2 -translate-y-1/2 -right-3 z-[100] btn-press bg-[#1e293b] border border-slate-700 rounded-lg p-1.5 hover:bg-slate-700 transition-all"
          @click="devicePanelExpanded = false"
        >
          <ChevronRight class="w-3.5 h-3.5 text-slate-400 rotate-180" />
        </button>

        <!-- 设备库标题 -->
        <div class="p-3 border-b border-slate-700 flex items-center justify-between">
          <h3 class="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
            <Cpu class="w-3.5 h-3.5" />
            设备库
          </h3>
        </div>

        <!-- 设备列表 -->
        <div class="flex-1 overflow-y-auto p-2">
          <div class="space-y-1">
            <div
              v-for="device in deviceTypes"
              :key="device.type"
              class="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-700/50 cursor-pointer transition-colors group"
              @click="addNode(device.type as DeviceType, device.label, device.color)"
            >
              <span class="w-2 h-2 rounded-full flex-shrink-0" :style="{ backgroundColor: device.color }"></span>
              <span class="text-xs text-slate-300 group-hover:text-white">{{ device.label }}</span>
              <Plus class="w-3 h-3 text-slate-600 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </div>

        <!-- 底部操作 -->
        <div class="p-3 border-t border-slate-700 space-y-1">
          <button class="btn-press w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors">
            <Save class="w-3.5 h-3.5" />
            保存链路
          </button>
          <button class="btn-press w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors" @click="exportLinkage">
            <Download class="w-3.5 h-3.5" />
            导出
          </button>
          <button class="btn-press w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors" @click="clearLinkage">
            <RotateCcw class="w-3.5 h-3.5" />
            清空
          </button>
        </div>
      </div>
    </div>

    <!-- 右侧链路编辑区 -->
    <div class="flex-1 flex flex-col bg-[#0f172a] relative overflow-hidden">
      <!-- 展开按钮 - 设备库收起时显示 -->
      <button
        v-if="!devicePanelExpanded"
        class="absolute top-1/2 -translate-y-1/2 z-[100] btn-press bg-[#1e293b] border border-slate-700 rounded-r-lg p-2 hover:bg-slate-700 transition-all"
        style="left: 0px"
        @click="devicePanelExpanded = true"
      >
        <ChevronRight class="w-4 h-4 text-slate-400" />
      </button>

      <!-- 顶部工具栏 -->
      <div class="h-12 px-4 border-b border-slate-800 flex items-center justify-between bg-[#1e293b]/50">
        <div class="flex items-center gap-2">
          <GitBranch class="w-4 h-4 text-blue-400" />
          <h2 class="text-sm font-semibold text-white">链路编辑器</h2>
        </div>
        <div class="flex items-center gap-3">
          <button
            class="btn-press flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 rounded-lg text-xs font-medium transition-all"
            @click="openGenerateDialog"
          >
            <Wand2 class="w-3.5 h-3.5" />
            AI生成
          </button>
          <div class="flex items-center gap-3 text-xs text-slate-500">
            <span class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-blue-500"></span>
              {{ nodes.length }} 设备
            </span>
            <span class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-purple-500"></span>
              {{ edges.length }} 连接
            </span>
          </div>
        </div>
      </div>

      <!-- 画布 -->
      <div class="flex-1 relative overflow-hidden">
        <div class="absolute inset-0">
          <VueFlow
            v-model:nodes="nodes"
            v-model:edges="edges"
            :nodes-draggable="true"
            :nodes-connectable="true"
            :edges-updatable="true"
            :default-viewport="{ x: 50, y: 50, zoom: 1 }"
            connection-mode="loose"
            fit-view-on-init
            class="bg-[#0f172a]"
            :is-valid-connection="isValidConnection"
            @connect="onConnect"
            @edge-double-click="onEdgeDoubleClick"
          >
            <Background pattern-color="#1e293b" :gap="20" />
            <Controls class="bg-[#1e293b] border border-slate-700 rounded-lg" />
          </VueFlow>
        </div>
      </div>
    </div>

    <!-- AI生成链路弹窗 -->
    <Teleport to="body">
      <div
        v-if="showGenerateDialog"
        class="fixed inset-0 z-[200] flex items-center justify-center bg-black/50"
        @click.self="showGenerateDialog = false"
      >
        <div class="bg-[#1e293b] border border-slate-700 rounded-xl w-[500px] max-w-[90vw] shadow-2xl">
          <div class="p-4 border-b border-slate-700 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <Wand2 class="w-4 h-4 text-blue-400" />
              <h3 class="text-sm font-semibold text-white">AI 生成链路</h3>
            </div>
            <button
              class="text-slate-400 hover:text-white transition-colors"
              @click="showGenerateDialog = false"
            >
              ✕
            </button>
          </div>
          <div class="p-4 space-y-4">
            <div>
              <label class="block text-xs text-slate-400 mb-1.5">描述你的需求</label>
              <textarea
                v-model="generatePrompt"
                class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                rows="3"
                placeholder="例如：6层剪辑室直播链路，包含主备编码器"
              />
            </div>
            <div v-if="generateError" class="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">
              {{ generateError }}
            </div>
            <div v-if="generateResult" class="space-y-2">
              <div class="text-xs text-slate-300 bg-slate-800/50 rounded-lg px-3 py-2">
                {{ generateResult.description }}
              </div>
              <div v-if="generateResult.warnings?.length > 0" class="text-xs">
                <button
                  class="w-full text-left text-yellow-400 bg-yellow-500/10 rounded-lg px-3 py-2 flex items-center justify-between hover:bg-yellow-500/20 transition-colors"
                  @click="warningsCollapsed = !warningsCollapsed"
                >
                  <span>链路解析详情 ({{ generateResult.warnings.length }} 条)</span>
                  <span class="text-yellow-500">{{ warningsCollapsed ? '▼ 点击展开' : '▲ 点击收起' }}</span>
                </button>
                <div
                  v-if="!warningsCollapsed"
                  class="mt-2 bg-yellow-500/10 rounded-lg px-3 py-2 max-h-60 overflow-y-auto"
                >
                  <div v-for="(w, i) in generateResult.warnings" :key="i" class="text-yellow-400/80">{{ w }}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="p-4 border-t border-slate-700 flex justify-end gap-2">
            <button
              class="btn-press px-4 py-2 border border-slate-600 hover:bg-slate-700 text-slate-300 rounded-lg text-sm"
              @click="showGenerateDialog = false"
            >
              取消
            </button>
            <button
              class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50 flex items-center gap-2"
              :disabled="!generatePrompt.trim() || generateLoading"
              @click="handleGenerateLinkage"
            >
              <Loader2 v-if="generateLoading" class="w-4 h-4 animate-spin" />
              <Wand2 v-else class="w-4 h-4" />
              {{ generateLoading ? '生成中...' : '生成' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style>
.vue-flow__node {
  padding: 10px 14px !important;
  border-radius: 8px !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  color: white !important;
  min-width: 80px;
  text-align: center;
}

/* 连接点样式 */
.vue-flow__handle {
  width: 8px !important;
  height: 8px !important;
  border-radius: 50% !important;
  background: #3b82f6 !important;
  border: 2px solid #1e293b !important;
  transition: all 0.15s ease !important;
}

.vue-flow__handle:hover {
  background: #60a5fa !important;
  transform: scale(1.3) !important;
}

.vue-flow__handle-left {
  left: -4px !important;
}

.vue-flow__handle-right {
  right: -4px !important;
}

/* 边交互 */
.vue-flow__edge.selected .vue-flow__edge-path {
  stroke: #3b82f6 !important;
  stroke-width: 2.5px !important;
}

.vue-flow__edge:hover .vue-flow__edge-path {
  stroke-width: 2.5px !important;
  cursor: pointer;
}

.vue-flow__controls {
  bottom: 16px !important;
  left: 16px !important;
}

.vue-flow__edge.animated path {
  stroke-dasharray: 5;
  animation: dashdraw 0.5s linear infinite;
}

@keyframes dashdraw {
  from { stroke-dashoffset: 10; }
  to { stroke-dashoffset: 0; }
}
</style>

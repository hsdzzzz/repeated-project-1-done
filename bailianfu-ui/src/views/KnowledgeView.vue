<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'
import { 
  Plus, Search, Trash2, Edit2, Folder, MapPin, 
  CheckCircle, AlertCircle, XCircle, Sparkles,
  Layers, Database, RefreshCw, X,
  ChevronDown, ChevronRight, Send, BookOpen, Cpu,
  FileText, Tag
} from 'lucide-vue-next'

// ============ Tab 切换 ============
const activeTab = ref<'devices' | 'knowledge'>('devices')

// ============ 设备库类型定义 ============
interface DeviceInterface {
  id: string
  name: string
  type: string
  direction: 'input' | 'output'
  status: 'available' | 'in_use' | 'faulty'
  description?: string
}

interface FaultRecord {
  id: string
  date: string
  description: string
  solution?: string
}

interface SoftwareInfo {
  id: string
  name: string
  version: string
  status: string
  licenseExpiry?: string
}

interface Device {
  id: number
  name: string
  type: string
  description: string
  specifications: string
  quantity: number
  status: string
  nature: 'fixed' | 'temporary'
  inputInterfaces: DeviceInterface[]
  outputInterfaces: DeviceInterface[]
  riskLevel: 'low' | 'medium' | 'high' | 'critical'
  lastCheckDate?: string
  nextCheckDate?: string
  usageCount: number
  faultHistory: FaultRecord[]
  softwareList: SoftwareInfo[]
}

interface Zone {
  id: number
  name: string
  selected_types: string[]
  type?: 'fixed' | 'temporary'
}

const INTERFACE_TYPES = ['HDMI', 'SDI', 'XLR', 'RCA', '网络RJ45', '光纤', 'USB', 'Thunderbolt', 'AES/EBU', 'Dante', 'NDI', '其他']

const statusOptions = [
  { value: '可用', label: '可用', icon: CheckCircle, color: '#22c55e' },
  { value: '维修中', label: '维修中', icon: AlertCircle, color: '#f59e0b' },
  { value: '损坏', label: '损坏', icon: XCircle, color: '#ef4444' },
]

const riskLevelOptions = [
  { value: 'low', label: '低风险', color: '#22c55e' },
  { value: 'medium', label: '中风险', color: '#f59e0b' },
  { value: 'high', label: '高风险', color: '#f97316' },
  { value: 'critical', label: '严重风险', color: '#ef4444' },
]

// ============ 设备库状态 ============
const devices = ref<Device[]>([])
const zones = ref<Zone[]>([])
const deviceTypes = ref<string[]>([])
const templates = ref<any[]>([])
const searchQuery = ref('')
const filterLevel = ref<'all' | 'category' | 'zone'>('all')
const selectedCategory = ref('')
const selectedZone = ref('')

const categoryExpanded = ref(true)
const zoneExpanded = ref(true)
const templateExpanded = ref(false)

const deviceDialogOpen = ref(false)
const editingDevice = ref<Device | null>(null)
const aiDialogOpen = ref(false)
const aiMessages = ref<{ role: 'user' | 'assistant'; content: string }[]>([])
const aiInput = ref('')
const aiLoading = ref(false)

const deviceForm = ref({
  name: '',
  type: '',
  description: '',
  specifications: '',
  quantity: 1,
  status: '可用',
  nature: 'temporary' as 'fixed' | 'temporary',
  inputInterfaces: [] as DeviceInterface[],
  outputInterfaces: [] as DeviceInterface[],
  riskLevel: 'low' as 'low' | 'medium' | 'high' | 'critical',
})

const interfaceForm = ref({
  name: '',
  type: 'HDMI',
  direction: 'input' as 'input' | 'output',
  status: 'available' as 'available' | 'in_use' | 'faulty',
  description: '',
})
const interfaceDialogOpen = ref(false)

const zoneDialogOpen = ref(false)
const editingZone = ref<Zone | null>(null)
const zoneForm = ref({
  name: '',
  selected_types: [] as string[],
  type: 'fixed' as 'fixed' | 'temporary',
})

// ============ 知识库类型和状态 ============
interface Knowledge {
  id: string
  title: string
  content: string
  tags: string[]
  createdAt?: string
}

const knowledgeList = ref<Knowledge[]>([])
const knowledgeSearchQuery = ref('')
const showAddKnowledgeModal = ref(false)
const showEditKnowledgeModal = ref(false)
const selectedKnowledge = ref<Knowledge | null>(null)

const newKnowledge = ref({
  title: '',
  content: '',
  tags: '',
})

const knowledgeFilteredList = computed(() => {
  if (!knowledgeSearchQuery.value) return knowledgeList.value
  const query = knowledgeSearchQuery.value.toLowerCase()
  return knowledgeList.value.filter(k =>
    k.title.toLowerCase().includes(query) ||
    k.content.toLowerCase().includes(query)
  )
})

// ============ 加载数据 ============
async function loadDevices() {
  try {
    const res = await axios.get('/api/devices')
    devices.value = res.data.data || []
  } catch (e) {
    console.error('加载设备失败:', e)
  }
}

async function loadZones() {
  try {
    const res = await axios.get('/api/zones')
    zones.value = res.data.data || []
  } catch (e) {
    console.error('加载分区失败:', e)
  }
}

async function loadDeviceTypes() {
  try {
    const res = await axios.get('/api/device-types')
    if (res.data.success) {
      deviceTypes.value = res.data.data || []
    }
  } catch (e) {
    console.error('加载设备类型失败:', e)
  }
}

async function loadTemplates() {
  try {
    const res = await axios.get('/api/templates')
    if (res.data.success) {
      templates.value = res.data.data || []
    }
  } catch (e) {
    console.error('加载模板失败:', e)
  }
}

async function fetchKnowledge() {
  try {
    // 只获取本地文档
    const res = await axios.get('/api/knowledge/local')
    knowledgeList.value = res.data?.data || []
  } catch (e) {
    console.error('获取知识库失败:', e)
  }
}

// ============ 过滤 ============
const filteredDevices = computed(() => {
  let result = devices.value
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(d => d.name.toLowerCase().includes(q) || d.type.toLowerCase().includes(q))
  }
  if (filterLevel.value === 'category' && selectedCategory.value) {
    result = result.filter(d => d.type === selectedCategory.value)
  }
  if (filterLevel.value === 'zone' && selectedZone.value) {
    const zone = zones.value.find(z => z.id === Number(selectedZone.value))
    if (zone) {
      result = result.filter(d => zone.selected_types.includes(d.type))
    }
  }
  return result
})

// ============ 设备操作 ============
function openDeviceDialog(device?: Device) {
  if (device) {
    editingDevice.value = device
    deviceForm.value = {
      name: device.name,
      type: device.type,
      description: device.description,
      specifications: device.specifications,
      quantity: device.quantity,
      status: device.status,
      nature: device.nature || 'temporary',
      inputInterfaces: [...(device.inputInterfaces || [])],
      outputInterfaces: [...(device.outputInterfaces || [])],
      riskLevel: device.riskLevel || 'low',
    }
  } else {
    editingDevice.value = null
    deviceForm.value = {
      name: '', type: '', description: '', specifications: '',
      quantity: 1, status: '可用', nature: 'temporary',
      inputInterfaces: [], outputInterfaces: [], riskLevel: 'low',
    }
  }
  deviceDialogOpen.value = true
}

async function saveDevice() {
  try {
    if (editingDevice.value) {
      await axios.put(`/api/devices/${editingDevice.value.id}`, deviceForm.value)
    } else {
      await axios.post('/api/devices', deviceForm.value)
    }
    deviceDialogOpen.value = false
    await loadDevices()
  } catch (e) {
    console.error('保存设备失败:', e)
    alert('保存失败')
  }
}

async function deleteDevice(id: number) {
  if (!confirm('确定要删除这个设备吗？')) return
  try {
    await axios.delete(`/api/devices/${id}`)
    await loadDevices()
  } catch (e) {
    console.error('删除设备失败:', e)
  }
}

// ============ 接口操作 ============
function openInterfaceDialog(direction: 'input' | 'output') {
  interfaceForm.value = { name: '', type: 'HDMI', direction, status: 'available', description: '' }
  interfaceDialogOpen.value = true
}

function addInterface() {
  const newInterface: DeviceInterface = {
    id: `iface-${Date.now()}`,
    name: interfaceForm.value.name || `${interfaceForm.value.type} ${interfaceForm.value.direction === 'input' ? 'IN' : 'OUT'}`,
    type: interfaceForm.value.type,
    direction: interfaceForm.value.direction,
    status: interfaceForm.value.status,
    description: interfaceForm.value.description,
  }
  if (interfaceForm.value.direction === 'input') {
    deviceForm.value.inputInterfaces.push(newInterface)
  } else {
    deviceForm.value.outputInterfaces.push(newInterface)
  }
  interfaceDialogOpen.value = false
}

function removeInterface(id: string, direction: 'input' | 'output') {
  if (direction === 'input') {
    deviceForm.value.inputInterfaces = deviceForm.value.inputInterfaces.filter(i => i.id !== id)
  } else {
    deviceForm.value.outputInterfaces = deviceForm.value.outputInterfaces.filter(i => i.id !== id)
  }
}

// ============ 分区操作 ============
function openZoneDialog(zone?: Zone) {
  if (zone) {
    editingZone.value = zone
    zoneForm.value = { name: zone.name, selected_types: [...zone.selected_types], type: zone.type || 'fixed' }
  } else {
    editingZone.value = null
    zoneForm.value = { name: '', selected_types: [], type: 'fixed' }
  }
  zoneDialogOpen.value = true
}

function toggleZoneType(type: string) {
  const idx = zoneForm.value.selected_types.indexOf(type)
  if (idx === -1) {
    zoneForm.value.selected_types.push(type)
  } else {
    zoneForm.value.selected_types.splice(idx, 1)
  }
}

async function saveZone() {
  try {
    if (editingZone.value) {
      await axios.put(`/api/zones/${editingZone.value.id}`, zoneForm.value)
    } else {
      await axios.post('/api/zones', zoneForm.value)
    }
    zoneDialogOpen.value = false
    await loadZones()
  } catch (e) {
    console.error('保存分区失败:', e)
  }
}

async function deleteZone(id: number) {
  if (!confirm('确定要删除这个分区吗？')) return
  try {
    await axios.delete(`/api/zones/${id}`)
    await loadZones()
  } catch (e) {
    console.error('删除分区失败:', e)
  }
}

// ============ AI助手 ============
async function sendAiMessage() {
  if (!aiInput.value.trim() || aiLoading.value) return
  const userMessage = aiInput.value.trim()
  aiMessages.value.push({ role: 'user', content: userMessage })
  aiInput.value = ''
  aiLoading.value = true
  try {
    const res = await axios.post('/api/devices/assistant', {
      query: userMessage,
      messages: aiMessages.value.slice(0, -1),
    })
    if (res.data.success && res.data.data?.content) {
      aiMessages.value.push({ role: 'assistant', content: res.data.data.content })
    } else {
      aiMessages.value.push({ role: 'assistant', content: '抱歉，AI助手暂时无法回答。' })
    }
  } catch (e) {
    aiMessages.value.push({ role: 'assistant', content: '网络错误，请稍后重试。' })
  } finally {
    aiLoading.value = false
  }
}

// ============ 知识库操作 ============
async function handleCreateKnowledge() {
  if (!newKnowledge.value.title || !newKnowledge.value.content) return
  try {
    await axios.post('/api/knowledge', {
      title: newKnowledge.value.title,
      content: newKnowledge.value.content,
      tags: newKnowledge.value.tags.split(',').map(t => t.trim()).filter(Boolean),
    })
    showAddKnowledgeModal.value = false
    newKnowledge.value = { title: '', content: '', tags: '' }
    await fetchKnowledge()
  } catch (e) {
    console.error('创建知识失败:', e)
  }
}

async function handleDeleteKnowledge(id: string) {
  if (!confirm('确定要删除这条知识吗？')) return
  try {
    await axios.delete(`/api/knowledge/${id}`)
    await fetchKnowledge()
  } catch (e) {
    console.error('删除知识失败:', e)
  }
}

function openEditKnowledgeModal(item: Knowledge) {
  selectedKnowledge.value = { ...item, tags: item.tags || [] }
  showEditKnowledgeModal.value = true
}

async function handleUpdateKnowledge() {
  if (!selectedKnowledge.value) return
  try {
    await axios.put(`/api/knowledge/${selectedKnowledge.value.id}`, {
      title: selectedKnowledge.value.title,
      content: selectedKnowledge.value.content,
      tags: selectedKnowledge.value.tags,
    })
    showEditKnowledgeModal.value = false
    await fetchKnowledge()
  } catch (e) {
    console.error('更新知识失败:', e)
  }
}

// ============ 辅助函数 ============
function getStatusColor(status: string) {
  const option = statusOptions.find(s => s.value === status)
  return option?.color || '#64748b'
}

function getRiskColor(level: string) {
  const option = riskLevelOptions.find(r => r.value === level)
  return option?.color || '#64748b'
}

function getInterfaceStatusColor(status: string) {
  switch (status) {
    case 'available': return '#22c55e'
    case 'in_use': return '#f59e0b'
    case 'faulty': return '#ef4444'
    default: return '#64748b'
  }
}

// ============ 初始化 ============
onMounted(() => {
  loadDevices()
  loadZones()
  loadDeviceTypes()
  loadTemplates()
  fetchKnowledge()
})
</script>

<template>
  <div class="h-full flex flex-col bg-[#0f172a]">
    <!-- 顶部Tab栏 -->
    <div class="h-12 px-4 border-b border-slate-800 flex items-center gap-4 bg-[#1e293b]/50 flex-shrink-0">
      <button
        class="px-4 py-2 text-sm font-medium transition-colors rounded-lg"
        :class="activeTab === 'devices' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-slate-700'"
        @click="activeTab = 'devices'"
      >
        <Cpu class="w-4 h-4 inline mr-2" />
        设备库
      </button>
      <button
        class="px-4 py-2 text-sm font-medium transition-colors rounded-lg"
        :class="activeTab === 'knowledge' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-slate-400 hover:text-white hover:bg-slate-700'"
        @click="activeTab = 'knowledge'"
      >
        <BookOpen class="w-4 h-4 inline mr-2" />
        知识库
      </button>
    </div>

    <!-- ============ 设备库视图 ============ -->
    <div v-if="activeTab === 'devices'" class="flex-1 flex overflow-hidden">
      <!-- 左侧边栏 -->
      <aside class="w-80 bg-[#1e293b] border-r border-slate-700 flex flex-col overflow-hidden flex-shrink-0">
        <!-- 标题 -->
        <div class="p-4 border-b border-slate-700">
          <h1 class="text-lg font-bold text-white mb-1">设备库管理</h1>
          <p class="text-xs text-slate-400">管理音视频设备和分区</p>
        </div>

        <div class="flex-1 overflow-y-auto p-4 space-y-4">
          <!-- 筛选级别 -->
          <div>
            <h3 class="text-sm font-medium text-slate-300 mb-2 flex items-center gap-2">
              <Layers class="w-4 h-4" />
              筛选级别
            </h3>
            <select v-model="filterLevel" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option value="all">全部设备</option>
              <option value="category">按分类筛选</option>
              <option value="zone">按分区筛选</option>
            </select>
          </div>

          <!-- 分类筛选 -->
          <div v-if="filterLevel === 'category'">
            <h3 class="text-sm font-medium text-slate-300 mb-2">设备分类</h3>
            <select v-model="selectedCategory" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option value="">选择分类</option>
              <option v-for="type in deviceTypes" :key="type" :value="type">{{ type }}</option>
            </select>
          </div>

          <!-- 分区筛选 -->
          <div v-if="filterLevel === 'zone'">
            <h3 class="text-sm font-medium text-slate-300 mb-2">分区列表</h3>
            <select v-model="selectedZone" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option value="">选择分区</option>
              <option v-for="zone in zones" :key="zone.id" :value="zone.id.toString()">{{ zone.name }}</option>
            </select>
          </div>

          <div class="h-px bg-slate-700"></div>

          <!-- 设备分类管理 -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-sm font-medium text-slate-300 flex items-center gap-2">
                <Folder class="w-4 h-4" />
                设备分类
                <button class="p-1 hover:bg-slate-700 rounded" @click="categoryExpanded = !categoryExpanded">
                  <component :is="categoryExpanded ? ChevronDown : ChevronRight" class="w-4 h-4" />
                </button>
              </h3>
            </div>
            <div v-if="categoryExpanded" class="space-y-1 max-h-48 overflow-y-auto">
              <div v-if="deviceTypes.length === 0" class="text-xs text-slate-500 p-2">暂无分类</div>
              <div
                v-for="type in deviceTypes"
                :key="type"
                class="px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg cursor-pointer flex items-center justify-between"
              >
                <span>{{ type }}</span>
                <span class="text-xs text-slate-500">{{ devices.filter(d => d.type === type).length }}</span>
              </div>
            </div>
          </div>

          <div class="h-px bg-slate-700"></div>

          <!-- 分区管理 -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-sm font-medium text-slate-300 flex items-center gap-2">
                <MapPin class="w-4 h-4" />
                分区管理
                <button class="p-1 hover:bg-slate-700 rounded" @click="zoneExpanded = !zoneExpanded">
                  <component :is="zoneExpanded ? ChevronDown : ChevronRight" class="w-4 h-4" />
                </button>
              </h3>
              <button class="btn-press p-1 hover:bg-slate-700 rounded" @click="openZoneDialog()">
                <Plus class="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div v-if="zoneExpanded" class="space-y-2 max-h-64 overflow-y-auto">
              <div v-if="zones.length === 0" class="text-xs text-slate-500 p-2">暂无分区</div>
              <div
                v-for="zone in zones"
                :key="zone.id"
                class="p-2 border border-slate-700 rounded-lg hover:bg-slate-800"
              >
                <div class="flex items-center justify-between">
                  <div class="flex-1 cursor-pointer" @click="selectedZone = zone.id.toString(); filterLevel = 'zone'">
                    <div class="text-sm font-medium text-white">{{ zone.name }}</div>
                    <div class="text-xs text-slate-500">{{ zone.selected_types.length }} 种设备类型</div>
                  </div>
                  <div class="flex gap-1">
                    <button class="p-1 hover:bg-slate-700 rounded" @click="openZoneDialog(zone)">
                      <Edit2 class="w-3 h-3 text-slate-400" />
                    </button>
                    <button class="p-1 hover:bg-slate-700 rounded" @click="deleteZone(zone.id)">
                      <Trash2 class="w-3 h-3 text-red-400" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="h-px bg-slate-700"></div>

          <!-- 模板管理 -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <h3 class="text-sm font-medium text-slate-300 flex items-center gap-2">
                <Database class="w-4 h-4" />
                模板管理
                <span class="px-1.5 py-0.5 text-xs bg-slate-700 rounded">{{ templates.length }}</span>
              </h3>
              <button class="p-1 hover:bg-slate-700 rounded" @click="loadTemplates">
                <RefreshCw class="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div class="space-y-1 max-h-32 overflow-y-auto">
              <div v-if="templates.length === 0" class="text-xs text-slate-500 p-2">暂无模板</div>
              <div
                v-for="template in templates"
                :key="template.id"
                class="px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                {{ template.name }}
              </div>
            </div>
          </div>
        </div>

        <!-- AI助手按钮 -->
        <div class="p-4 border-t border-slate-700">
          <button
            class="btn-press w-full px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2"
            @click="aiDialogOpen = true"
          >
            <Sparkles class="w-4 h-4" />
            AI 助手
          </button>
        </div>
      </aside>

      <!-- 右侧主内容区 -->
      <div class="flex-1 flex flex-col bg-[#0f172a] overflow-hidden">
        <!-- 顶部工具栏 -->
        <div class="p-4 border-b border-slate-800 flex items-center justify-between">
          <div class="relative flex-1 max-w-md">
            <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              v-model="searchQuery"
              type="text"
              placeholder="搜索设备..."
              class="w-full pl-10 pr-4 py-2.5 bg-[#1e293b] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            class="btn-press ml-4 px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium flex items-center gap-2"
            @click="openDeviceDialog()"
          >
            <Plus class="w-4 h-4" />
            添加设备
          </button>
        </div>

        <!-- 设备列表 -->
        <div class="flex-1 overflow-y-auto p-4">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            <div
              v-for="device in filteredDevices"
              :key="device.id"
              class="bg-[#1e293b] rounded-xl border border-slate-700 p-4 hover:border-slate-600 transition-all group"
            >
              <div class="flex items-start justify-between mb-3">
                <div>
                  <div class="font-semibold text-white">{{ device.name }}</div>
                  <div class="text-xs text-slate-400">{{ device.type }}</div>
                </div>
                <span
                  class="px-2 py-1 rounded text-xs font-medium"
                  :style="{ backgroundColor: getStatusColor(device.status) + '20', color: getStatusColor(device.status) }"
                >
                  {{ device.status }}
                </span>
              </div>
              <p class="text-sm text-slate-400 mb-3 line-clamp-2">{{ device.description || '暂无描述' }}</p>
              <div class="flex gap-3 text-xs text-slate-500 mb-3">
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-green-500"></span>
                  IN {{ device.inputInterfaces?.length || 0 }}
                </span>
                <span class="flex items-center gap-1">
                  <span class="w-2 h-2 rounded-full bg-blue-500"></span>
                  OUT {{ device.outputInterfaces?.length || 0 }}
                </span>
                <span class="flex items-center gap-1" :style="{ color: getRiskColor(device.riskLevel) }">
                  {{ device.riskLevel === 'low' ? '低' : device.riskLevel === 'medium' ? '中' : device.riskLevel === 'high' ? '高' : '严重' }}风险
                </span>
              </div>
              <div class="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button class="btn-press p-2 hover:bg-slate-700 rounded-lg" @click="openDeviceDialog(device)">
                  <Edit2 class="w-4 h-4 text-slate-400" />
                </button>
                <button class="btn-press p-2 hover:bg-slate-700 rounded-lg" @click="deleteDevice(device.id)">
                  <Trash2 class="w-4 h-4 text-red-400" />
                </button>
              </div>
            </div>
          </div>
          <div v-if="filteredDevices.length === 0" class="text-center py-12">
            <Cpu class="w-12 h-12 mx-auto mb-4 text-slate-600" />
            <p class="text-slate-400 mb-4">暂无设备</p>
            <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm" @click="openDeviceDialog()">
              添加第一个设备
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ============ 知识库视图 ============ -->
    <div v-if="activeTab === 'knowledge'" class="flex-1 overflow-y-auto p-4">
      <div class="max-w-5xl mx-auto">
        <!-- 搜索框 -->
        <div class="relative w-full max-w-md mx-auto mb-6">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            v-model="knowledgeSearchQuery"
            type="text"
            placeholder="搜索知识..."
            class="w-full pl-10 pr-4 py-2.5 bg-[#1e293b] border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div class="space-y-4">
          <div
            v-for="item in knowledgeFilteredList"
            :key="item.id"
            class="bg-[#1e293b] rounded-xl border border-slate-700 p-5 hover:border-slate-600 transition-all"
          >
            <div class="flex items-start justify-between mb-3">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <FileText class="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h3 class="font-semibold text-white">{{ item.title }}</h3>
                  <p class="text-xs text-slate-500">{{ item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '' }}</p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <!-- 来源标签 -->
                <span
                  v-if="item._source === 'local'"
                  class="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded"
                >
                  本地文档
                </span>
                <span
                  v-else-if="item._source === 'feishu'"
                  class="px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded"
                >
                  飞书知识库
                </span>
                <!-- 操作按钮只对飞书条目显示 -->
                <button v-if="item._source !== 'local'" class="btn-press p-2 hover:bg-slate-700 rounded-lg" @click="openEditKnowledgeModal(item)">
                  <Edit2 class="w-4 h-4 text-slate-400" />
                </button>
                <button v-if="item._source !== 'local'" class="btn-press p-2 hover:bg-slate-700 rounded-lg text-red-400" @click="handleDeleteKnowledge(item.id)">
                  <Trash2 class="w-4 h-4 text-red-400" />
                </button>
              </div>
            </div>
            <p class="text-sm text-slate-400 mb-3">{{ item.content }}</p>
            <div v-if="item.tags?.length" class="flex flex-wrap gap-2">
              <span v-for="tag in item.tags" :key="tag" class="px-2 py-1 bg-slate-700 rounded text-xs flex items-center gap-1">
                <Tag class="w-3 h-3" />
                {{ tag }}
              </span>
            </div>
          </div>
        </div>
        <div v-if="knowledgeFilteredList.length === 0" class="text-center py-12">
          <BookOpen class="w-12 h-12 mx-auto mb-4 text-slate-600" />
          <p class="text-slate-400 mb-4">暂无知识</p>
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm" @click="showAddKnowledgeModal = true">
            添加第一条知识
          </button>
        </div>
      </div>
    </div>

    <!-- ============ 设备编辑弹窗 ============ -->
    <div v-if="deviceDialogOpen" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div class="bg-[#1e293b] rounded-xl border border-slate-700 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div class="flex items-center justify-between p-4 border-b border-slate-700">
          <h3 class="text-lg font-semibold text-white">{{ editingDevice ? '编辑设备' : '添加设备' }}</h3>
          <button class="p-1 hover:bg-slate-700 rounded" @click="deviceDialogOpen = false"><X class="w-5 h-5 text-slate-400" /></button>
        </div>
        <div class="flex-1 overflow-y-auto p-4 space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm text-slate-400 mb-1">设备名称</label>
              <input v-model="deviceForm.name" type="text" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" />
            </div>
            <div>
              <label class="block text-sm text-slate-400 mb-1">设备类型</label>
              <select v-model="deviceForm.type" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
                <option value="">选择类型</option>
                <option v-for="type in deviceTypes" :key="type" :value="type">{{ type }}</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm text-slate-400 mb-1">数量</label>
              <input v-model.number="deviceForm.quantity" type="number" min="1" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" />
            </div>
            <div>
              <label class="block text-sm text-slate-400 mb-1">状态</label>
              <select v-model="deviceForm.status" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
                <option v-for="opt in statusOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
              </select>
            </div>
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">描述</label>
            <textarea v-model="deviceForm.description" rows="2" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white resize-none"></textarea>
          </div>
          <!-- 输入接口 -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <label class="text-sm text-slate-400 flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-green-500"></span>输入接口</label>
              <button class="btn-press px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded text-white" @click="openInterfaceDialog('input')"><Plus class="w-3 h-3 inline mr-1" />添加</button>
            </div>
            <div class="space-y-1">
              <div v-for="iface in deviceForm.inputInterfaces" :key="iface.id" class="flex items-center justify-between px-3 py-2 bg-[#0f172a] rounded-lg text-sm">
                <div class="flex items-center gap-2"><span class="text-green-400">{{ iface.type }}</span><span class="text-slate-400">{{ iface.name }}</span></div>
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded text-xs" :style="{ backgroundColor: getInterfaceStatusColor(iface.status) + '20', color: getInterfaceStatusColor(iface.status) }">{{ iface.status === 'available' ? '可用' : iface.status === 'in_use' ? '使用中' : '故障' }}</span>
                  <button class="text-red-400 hover:text-red-300" @click="removeInterface(iface.id, 'input')"><X class="w-4 h-4" /></button>
                </div>
              </div>
              <div v-if="deviceForm.inputInterfaces.length === 0" class="text-xs text-slate-500 p-2 text-center">暂无输入接口</div>
            </div>
          </div>
          <!-- 输出接口 -->
          <div>
            <div class="flex items-center justify-between mb-2">
              <label class="text-sm text-slate-400 flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-blue-500"></span>输出接口</label>
              <button class="btn-press px-2 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded text-white" @click="openInterfaceDialog('output')"><Plus class="w-3 h-3 inline mr-1" />添加</button>
            </div>
            <div class="space-y-1">
              <div v-for="iface in deviceForm.outputInterfaces" :key="iface.id" class="flex items-center justify-between px-3 py-2 bg-[#0f172a] rounded-lg text-sm">
                <div class="flex items-center gap-2"><span class="text-blue-400">{{ iface.type }}</span><span class="text-slate-400">{{ iface.name }}</span></div>
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded text-xs" :style="{ backgroundColor: getInterfaceStatusColor(iface.status) + '20', color: getInterfaceStatusColor(iface.status) }">{{ iface.status === 'available' ? '可用' : iface.status === 'in_use' ? '使用中' : '故障' }}</span>
                  <button class="text-red-400 hover:text-red-300" @click="removeInterface(iface.id, 'output')"><X class="w-4 h-4" /></button>
                </div>
              </div>
              <div v-if="deviceForm.outputInterfaces.length === 0" class="text-xs text-slate-500 p-2 text-center">暂无输出接口</div>
            </div>
          </div>
          <!-- 风险等级 -->
          <div>
            <label class="block text-sm text-slate-400 mb-1">风险等级</label>
            <select v-model="deviceForm.riskLevel" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option v-for="opt in riskLevelOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
        </div>
        <div class="flex justify-end gap-3 p-4 border-t border-slate-700">
          <button class="btn-press px-4 py-2 border border-slate-700 rounded-lg text-sm text-slate-300 hover:bg-slate-800" @click="deviceDialogOpen = false">取消</button>
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium" @click="saveDevice">保存</button>
        </div>
      </div>
    </div>

    <!-- ============ 接口添加弹窗 ============ -->
    <div v-if="interfaceDialogOpen" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div class="bg-[#1e293b] rounded-xl border border-slate-700 w-full max-w-md p-6">
        <h3 class="text-lg font-semibold text-white mb-4">添加接口</h3>
        <div class="space-y-4">
          <div>
            <label class="block text-sm text-slate-400 mb-1">接口类型</label>
            <select v-model="interfaceForm.type" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option v-for="type in INTERFACE_TYPES" :key="type" :value="type">{{ type }}</option>
            </select>
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">方向</label>
            <select v-model="interfaceForm.direction" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option value="input">输入 (IN)</option>
              <option value="output">输出 (OUT)</option>
            </select>
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">状态</label>
            <select v-model="interfaceForm.status" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option value="available">可用</option>
              <option value="in_use">使用中</option>
              <option value="faulty">故障</option>
            </select>
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">名称</label>
            <input v-model="interfaceForm.name" type="text" :placeholder="`${interfaceForm.type} ${interfaceForm.direction === 'input' ? 'IN' : 'OUT'}`" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" />
          </div>
        </div>
        <div class="flex justify-end gap-3 mt-6">
          <button class="btn-press px-4 py-2 border border-slate-700 rounded-lg text-sm text-slate-300 hover:bg-slate-800" @click="interfaceDialogOpen = false">取消</button>
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium" @click="addInterface">添加</button>
        </div>
      </div>
    </div>

    <!-- ============ 分区编辑弹窗 ============ -->
    <div v-if="zoneDialogOpen" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div class="bg-[#1e293b] rounded-xl border border-slate-700 w-full max-w-md p-6">
        <h3 class="text-lg font-semibold text-white mb-4">{{ editingZone ? '编辑分区' : '添加分区' }}</h3>
        <div class="space-y-4">
          <div>
            <label class="block text-sm text-slate-400 mb-1">分区名称</label>
            <input v-model="zoneForm.name" type="text" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" />
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">分区类型</label>
            <select v-model="zoneForm.type" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white">
              <option value="fixed">固定建设</option>
              <option value="temporary">临时搭建</option>
            </select>
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-2">包含的设备类型</label>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="type in deviceTypes"
                :key="type"
                class="btn-press px-3 py-1.5 rounded-lg text-sm transition-colors"
                :class="zoneForm.selected_types.includes(type) ? 'bg-blue-500/20 text-blue-400 border border-blue-500/50' : 'bg-slate-700 text-slate-300 border border-slate-600'"
                @click="toggleZoneType(type)"
              >{{ type }}</button>
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-3 mt-6">
          <button class="btn-press px-4 py-2 border border-slate-700 rounded-lg text-sm text-slate-300 hover:bg-slate-800" @click="zoneDialogOpen = false">取消</button>
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium" @click="saveZone">保存</button>
        </div>
      </div>
    </div>

    <!-- ============ AI助手弹窗 ============ -->
    <div v-if="aiDialogOpen" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div class="bg-[#1e293b] rounded-xl border border-slate-700 w-full max-w-lg h-[500px] flex flex-col">
        <div class="flex items-center justify-between p-4 border-b border-slate-700">
          <h3 class="text-lg font-semibold text-white flex items-center gap-2"><Sparkles class="w-5 h-5 text-blue-400" />AI 设备助手</h3>
          <button class="p-1 hover:bg-slate-700 rounded" @click="aiDialogOpen = false"><X class="w-5 h-5 text-slate-400" /></button>
        </div>
        <div class="flex-1 overflow-y-auto p-4 space-y-3">
          <div v-for="(msg, idx) in aiMessages" :key="idx" class="flex" :class="msg.role === 'user' ? 'justify-end' : 'justify-start'">
            <div class="max-w-[80%] px-4 py-2 rounded-lg text-sm" :class="msg.role === 'user' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-200'">{{ msg.content }}</div>
          </div>
          <div v-if="aiLoading" class="flex justify-start"><div class="bg-slate-700 px-4 py-2 rounded-lg text-sm text-slate-400">思考中...</div></div>
        </div>
        <div class="p-4 border-t border-slate-700 flex gap-2">
          <input v-model="aiInput" type="text" placeholder="询问设备相关问题..." class="flex-1 px-4 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" @keydown.enter="sendAiMessage" />
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg" :disabled="aiLoading" @click="sendAiMessage"><Send class="w-4 h-4" /></button>
        </div>
      </div>
    </div>

    <!-- ============ 添加知识弹窗 ============ -->
    <div v-if="showAddKnowledgeModal" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div class="bg-[#1e293b] rounded-xl border border-slate-700 w-full max-w-lg p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-white">添加知识</h3>
          <button class="p-1 hover:bg-slate-700 rounded" @click="showAddKnowledgeModal = false"><X class="w-5 h-5 text-slate-400" /></button>
        </div>
        <div class="space-y-4">
          <div>
            <label class="block text-sm text-slate-400 mb-1">标题</label>
            <input v-model="newKnowledge.title" type="text" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" placeholder="输入标题" />
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">内容</label>
            <textarea v-model="newKnowledge.content" rows="5" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white resize-none" placeholder="输入内容"></textarea>
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">标签（用逗号分隔）</label>
            <input v-model="newKnowledge.tags" type="text" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" placeholder="如: 网络, 设备" />
          </div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button class="btn-press px-4 py-2 border border-slate-700 rounded-lg text-sm text-slate-300 hover:bg-slate-800" @click="showAddKnowledgeModal = false">取消</button>
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium" @click="handleCreateKnowledge">添加</button>
        </div>
      </div>
    </div>

    <!-- ============ 编辑知识弹窗 ============ -->
    <div v-if="showEditKnowledgeModal && selectedKnowledge" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div class="bg-[#1e293b] rounded-xl border border-slate-700 w-full max-w-lg p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-lg font-semibold text-white">编辑知识</h3>
          <button class="p-1 hover:bg-slate-700 rounded" @click="showEditKnowledgeModal = false"><X class="w-5 h-5 text-slate-400" /></button>
        </div>
        <div class="space-y-4">
          <div>
            <label class="block text-sm text-slate-400 mb-1">标题</label>
            <input v-model="selectedKnowledge.title" type="text" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white" />
          </div>
          <div>
            <label class="block text-sm text-slate-400 mb-1">内容</label>
            <textarea v-model="selectedKnowledge.content" rows="5" class="w-full px-3 py-2 bg-[#0f172a] border border-slate-700 rounded-lg text-sm text-white resize-none"></textarea>
          </div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button class="btn-press px-4 py-2 border border-slate-700 rounded-lg text-sm text-slate-300 hover:bg-slate-800" @click="showEditKnowledgeModal = false">取消</button>
          <button class="btn-press px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium" @click="handleUpdateKnowledge">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

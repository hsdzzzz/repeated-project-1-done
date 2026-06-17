<script setup lang="ts">
import { ref } from 'vue'
import { 
  Send, Loader2, Bot
} from 'lucide-vue-next'
import { useChatStore } from '@/stores'

const props = defineProps<{
  panelWidth: number
}>()

const emit = defineEmits<{
  'update:panelWidth': [width: number]
}>()

const chatStore = useChatStore()
const inputMessage = ref('')

const isResizing = ref(false)

async function handleSend() {
  if (!inputMessage.value.trim() || chatStore.isLoading) return
  await chatStore.sendMessage(inputMessage.value)
  inputMessage.value = ''
}

function handleKeyDown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}

// 拖拽调整宽度
function startResize(e: MouseEvent) {
  e.preventDefault()
  isResizing.value = true
  document.addEventListener('mousemove', doResize)
  document.addEventListener('mouseup', stopResize)
}

function doResize(e: MouseEvent) {
  if (!isResizing.value) return
  const newWidth = e.clientX
  if (newWidth >= 200 && newWidth <= 600) {
    emit('update:panelWidth', newWidth)
  }
}

function stopResize() {
  isResizing.value = false
  document.removeEventListener('mousemove', doResize)
  document.removeEventListener('mouseup', stopResize)
}
</script>

<template>
  <aside 
    class="h-full bg-[#0f172a] flex flex-col overflow-hidden relative"
    :style="{ width: panelWidth + 'px' }"
  >
    <!-- 标题 -->
    <div class="p-4 border-b border-slate-800 flex items-center gap-2">
      <Bot class="w-4 h-4 text-blue-400" />
      <span class="text-sm font-semibold text-white">AI 助手</span>
    </div>

    <!-- 消息列表 -->
    <div class="flex-1 overflow-y-auto p-4 space-y-4">
      <div
        v-for="msg in chatStore.messages"
        :key="msg.id"
        class="flex"
        :class="msg.role === 'user' ? 'justify-end' : 'justify-start'"
      >
        <div
          class="max-w-[85%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap"
          :class="msg.role === 'user' 
            ? 'bg-blue-500 text-white rounded-br-md' 
            : 'bg-slate-700 text-slate-200 rounded-bl-md'"
        >
          {{ msg.content }}
        </div>
      </div>
      <div v-if="chatStore.isLoading" class="flex justify-start">
        <div class="bg-slate-700 px-4 py-2.5 rounded-2xl rounded-bl-md text-sm text-slate-400 flex items-center gap-2">
          <Loader2 class="w-4 h-4 animate-spin" />
          思考中...
        </div>
      </div>
    </div>

    <!-- 输入区域 -->
    <div class="p-4 border-t border-slate-800">
      <div class="flex gap-2">
        <input
          v-model="inputMessage"
          type="text"
          placeholder="输入消息..."
          class="flex-1 bg-slate-800 border border-slate-700 rounded-full px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          @keydown="handleKeyDown"
        />
        <button
          class="btn-press bg-blue-500 hover:bg-blue-600 text-white rounded-full w-10 h-10 flex items-center justify-center disabled:opacity-50 transition-colors"
          :disabled="!inputMessage.trim() || chatStore.isLoading"
          @click="handleSend"
        >
          <Loader2 v-if="chatStore.loading" class="w-4 h-4 animate-spin" />
          <Send v-else class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- 拖拽调整宽度的区域 - 覆盖整个右边缘 -->
    <div 
      class="absolute top-0 right-0 w-1.5 h-full cursor-ew-resize z-20"
      :class="isResizing ? 'bg-blue-500/30' : 'hover:bg-blue-500/20'"
      @mousedown="startResize"
    />
  </aside>
</template>

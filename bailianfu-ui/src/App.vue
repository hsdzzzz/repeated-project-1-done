<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { 
  Cpu, Home, BookOpen, 
  PanelLeftClose, PanelLeft
} from 'lucide-vue-next'
import AppSidebar from '@/components/layout/AppSidebar.vue'

const route = useRoute()
const sidebarCollapsed = ref(false)

// AI面板宽度状态
const aiPanelWidth = ref(320)

// 只有A练功页面显示AI对话
const showSidebar = computed(() => route.path === '/')

const navItems = [
  { path: '/', name: 'A练功', icon: Home },
  { path: '/knowledge', name: 'B练赋', icon: Cpu },
]
</script>

<template>
  <div class="flex flex-col h-screen bg-background overflow-hidden">
    <!-- 顶部导航栏 -->
    <header class="h-14 bg-[#0f172a] border-b border-slate-800 flex items-center px-4 gap-6 flex-shrink-0">
      <!-- Logo -->
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
          <Cpu class="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 class="font-bold text-white text-sm">ABLF</h1>
          <p class="text-xs text-slate-400">设备链路管理系统</p>
        </div>
      </div>

      <!-- 导航菜单 -->
      <nav class="flex items-center gap-1">
        <RouterLink
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
          :class="route.path === item.path 
            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' 
            : 'text-slate-400 hover:text-white hover:bg-slate-800'"
        >
          <component :is="item.icon" class="w-4 h-4" />
          <span>{{ item.name }}</span>
        </RouterLink>
      </nav>

      <!-- 折叠按钮 -->
      <button
        class="btn-press ml-auto p-2 hover:bg-slate-800 rounded-lg transition-colors"
        @click="sidebarCollapsed = !sidebarCollapsed"
      >
        <PanelLeftClose v-if="!sidebarCollapsed" class="w-5 h-5 text-slate-400" />
        <PanelLeft v-else class="w-5 h-5 text-slate-400" />
      </button>
    </header>

    <!-- 主体区域 -->
    <div class="flex flex-1 overflow-hidden">
      <!-- 左侧AI对话栏 - 仅A练功显示 -->
      <aside 
        v-if="showSidebar"
        class="bg-[#0f172a] border-r border-slate-800 flex flex-col overflow-hidden transition-all duration-300"
        :style="{ width: sidebarCollapsed ? '0px' : aiPanelWidth + 'px' }"
      >
        <AppSidebar 
          v-if="!sidebarCollapsed" 
          :panel-width="aiPanelWidth"
          @update:panel-width="aiPanelWidth = $event"
        />
      </aside>

      <!-- 右侧主内容区 -->
      <div class="flex-1 overflow-hidden">
        <RouterView />
      </div>
    </div>
  </div>
</template>

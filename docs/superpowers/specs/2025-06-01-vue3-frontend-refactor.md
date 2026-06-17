# 前端重构设计方案

## 项目概述

将现有 Next.js 前端重构为 Vue 3 + Vite 架构，保持功能完整性和界面布局不变，提升代码可维护性和兼容性。

## 设计原则

1. **布局不变** - 所有页面布局、组件位置保持原样
2. **功能不变** - AI对话、设备库、链路图、知识库功能完整保留
3. **按钮触感** - 所有按钮添加按压反馈效果
4. **兼容性优先** - 使用成熟稳定的库版本

---

## 技术架构

### 技术栈

| 层级 | 技术 | 版本 | 说明 |
|------|------|------|------|
| 框架 | Vue 3 | 3.4+ | 主流稳定版本 |
| 构建 | Vite | 5.x | 快速热更新 |
| 路由 | Vue Router | 4.x | Vue官方路由 |
| 状态 | Pinia | 2.x | Vue官方状态管理 |
| 样式 | Tailwind CSS | 3.x | 与现有项目一致 |
| 图形 | ReactFlow (Vue版) | @xyflow/vue | 替代Cytoscape，兼容性更好 |
| HTTP | Axios / Fetch | - | API调用 |
| 图标 | Lucide Vue Next | 最新 | 替换lucide-react |

### 项目结构

```
bailianfu-ui/                    # 新前端项目
├── src/
│   ├── api/                     # API调用层
│   │   ├── devices.ts          # 设备相关API
│   │   ├── linkage.ts          # 链路相关API
│   │   ├── knowledge.ts        # 知识库API
│   │   └── assistant.ts        # AI助手API
│   ├── components/             # 组件
│   │   ├── layout/             # 布局组件
│   │   │   ├── Header.vue
│   │   │   └── Sidebar.vue
│   │   ├── chat/               # AI对话组件
│   │   │   ├── ChatContainer.vue
│   │   │   ├── ChatMessage.vue
│   │   │   └── ChatInput.vue
│   │   ├── linkage/            # 链路图组件
│   │   │   ├── LinkageCanvas.vue
│   │   │   └── LinkageToolbar.vue
│   │   ├── devices/            # 设备库组件
│   │   │   ├── DeviceList.vue
│   │   │   ├── DeviceCard.vue
│   │   │   └── ZoneSelector.vue
│   │   └── ui/                 # 基础UI组件
│   │       ├── Button.vue      # 带触感反馈
│   │       ├── Input.vue
│   │       ├── Modal.vue
│   │       └── Dropdown.vue
│   ├── views/                  # 页面视图
│   │   ├── HomeView.vue        # 首页
│   │   ├── DevicesView.vue     # 设备库
│   │   ├── LinkageView.vue     # 链路图
│   │   └── KnowledgeView.vue   # 知识库
│   ├── stores/                 # Pinia状态
│   │   ├── deviceStore.ts
│   │   ├── linkageStore.ts
│   │   └── chatStore.ts
│   ├── composables/            # 组合式函数
│   │   └── useLinkage.ts
│   ├── types/                  # TypeScript类型
│   │   └── index.ts
│   ├── App.vue
│   ├── main.ts
│   └── router.ts
├── public/
├── index.html
├── vite.config.ts
├── tailwind.config.js
└── package.json
```

---

## 页面设计

### 1. 首页 (HomeView)

**布局保持不变：**
```
┌────────────────────────────────────────────────────┐
│  Header: Logo + 导航 + 用户信息                      │
├────────────────────────────────────────────────────┤
│                                                    │
│  ┌─────────────┐  ┌─────────────────────────────┐ │
│  │             │  │                             │ │
│  │  AI对话区   │  │      链路图预览区域          │ │
│  │  (左侧)     │  │      (右侧)                 │ │
│  │             │  │                             │ │
│  │  - 输入框   │  │  - 节点展示                 │ │
│  │  - 历史记录 │  │  - 连线展示                 │ │
│  │  - 发送按钮 │  │  - 缩放控制                 │ │
│  │             │  │                             │ │
│  └─────────────┘  └─────────────────────────────┘ │
│                                                    │
│  ┌────────────────────────────────────────────────┐│
│  │  底部Tab: 设备库 | 知识库                       ││
│  └────────────────────────────────────────────────┘│
└────────────────────────────────────────────────────┘
```

### 2. 设备库页面 (DevicesView)

**布局保持不变：**
```
┌────────────────────────────────────────────────────┐
│  Header                                             │
├──────────────┬─────────────────────────────────────┤
│              │                                      │
│  左侧边栏    │  主内容区                            │
│              │                                      │
│  - 分区列表  │  - 设备卡片网格                      │
│  - 添加分区  │  - 设备信息展示                      │
│  - 模板管理  │  - 搜索/筛选                        │
│              │                                      │
└──────────────┴─────────────────────────────────────┘
```

### 3. 链路图页面 (LinkageView)

**布局保持不变：**
```
┌────────────────────────────────────────────────────┐
│  Header                                             │
├────────────────────────────────────────────────────┤
│  Toolbar: 新建 | 保存 | 导出Mermaid | 导出PlantUML  │
├────────────────────────────────────────────────────┤
│                                                     │
│  ┌──────┐                                          │
│  │节点库│  ┌───────────────────────────────────────┐ │
│  │      │  │                                       │ │
│  │相机  │  │      ReactFlow 画布                  │ │
│  │编码器│  │                                       │ │
│  │交换机│  │      - 拖拽节点                      │ │
│  │...   │  │      - 连接线                        │ │
│  │      │  │      - 缩放/平移                     │ │
│  └──────┘  └───────────────────────────────────────┘ │
│                                                     │
└────────────────────────────────────────────────────┘
```

### 4. 知识库页面 (KnowledgeView)

**布局保持不变：**
```
┌────────────────────────────────────────────────────┐
│  Header                                             │
├────────────────────────────────────────────────────┤
│                                                     │
│  搜索栏 + 添加知识按钮                               │
│                                                     │
│  ┌───────────────────────────────────────────────┐ │
│  │  知识卡片列表                                  │ │
│  │  - 标题                                       │ │
│  │  - 摘要                                       │ │
│  │  - 标签                                       │ │
│  └───────────────────────────────────────────────┘ │
│                                                     │
└────────────────────────────────────────────────────┘
```

---

## 核心组件设计

### Button 组件（带触感反馈）

```vue
<template>
  <button
    :class="buttonClasses"
    @mousedown="onPress"
    @mouseup="onRelease"
    @mouseleave="onRelease"
  >
    <slot />
  </button>
</template>

<style scoped>
button {
  /* 默认状态 */
  transition: all 0.15s ease;

  /* 按下状态 - 触感反馈 */
  &:active {
    transform: scale(0.97);      /* 轻微下沉 */
    filter: brightness(0.92);     /* 颜色加深 */
    box-shadow: inset 0 2px 4px rgba(0,0,0,0.2);
  }
}
</style>
```

**触感反馈效果：**
- 按下时轻微缩小（scale 0.97）
- 颜色加深（brightness 0.92）
- 内阴影模拟按压感
- 松开后恢复正常

### LinkageCanvas 组件（链路图）

使用 @xyflow/vue 替代 Cytoscape：

```vue
<template>
  <VueFlow
    :nodes="nodes"
    :edges="edges"
    :default-viewport="{ x: 0, y: 0, zoom: 1 }"
    @node-drag-stop="onNodeDragStop"
    @edge-change="onEdgeChange"
    @pane-click="onPaneClick"
  >
    <!-- 自定义节点 -->
    <template #node-camera="{ data }">
      <DeviceNode :data="data" type="camera" />
    </template>
    <!-- 其他节点类型... -->
  </VueFlow>
</template>
```

**优势：**
- Vue 官方适配，零兼容问题
- 内置拖拽、连线和缩放
- API 简洁，易于维护

---

## API 接口对接

### 现有后端接口（不变）

新前端通过 HTTP 调用现有 Next.js API Routes：

| 接口路径 | 方法 | 功能 |
|----------|------|------|
| `/api/devices` | GET | 获取设备列表 |
| `/api/devices` | POST | 创建设备 |
| `/api/devices/[id]` | PUT | 更新设备 |
| `/api/devices/[id]` | DELETE | 删除设备 |
| `/api/linkage` | GET | 获取链路列表 |
| `/api/linkage/[id]` | GET | 获取链路详情 |
| `/api/linkage/export` | POST | 导出链路图 |
| `/api/knowledge` | GET/POST | 知识库CRUD |
| `/api/devices/assistant` | POST | AI助手对话 |

### API 调用层封装

```typescript
// src/api/devices.ts
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000';

export const deviceApi = {
  list: () => fetch(`${API_BASE}/api/devices`).then(r => r.json()),
  create: (data: DeviceData) =>
    fetch(`${API_BASE}/api/devices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then(r => r.json()),
  // ...
};
```

---

## 部署架构

### 开发环境

```
前端开发服务器 (Vite Dev Server)
  └── localhost:5173
        ↓ HTTP
  Next.js 后端
  └── localhost:3000
        ↓ 读写
  data/*.json
```

### 生产环境

```
┌─────────────────────────────────────────────────────────┐
│                    Nginx / Caddy                        │
│              (反向代理 + 静态文件服务)                   │
└────────────────────────┬────────────────────────────────┘
                         │
          ┌──────────────┴──────────────┐
          ↓                              ↓
   ┌──────────────┐              ┌──────────────┐
   │  Vue 3 前端  │              │ Next.js 后端 │
   │  (静态文件)  │              │  (API服务)   │
   │  :80         │              │  :3000       │
   └──────────────┘              └──────────────┘
                                        ↓
                                  ┌──────────────┐
                                  │ data/*.json  │
                                  │ (本地数据)    │
                                  └──────────────┘
```

---

## 迁移步骤

### 阶段一：项目初始化
1. 创建 Vue 3 + Vite 项目
2. 配置 Tailwind CSS
3. 安装依赖：Vue Router, Pinia, @xyflow/vue
4. 配置 Tailwind 与现有设计系统兼容

### 阶段二：布局组件
1. 实现 Header/Sidebar 布局
2. 配置 Vue Router 路由
3. 建立页面框架

### 阶段三：核心页面
1. 首页（AI对话 + 链路图）
2. 设备库页面
3. 链路图编辑器
4. 知识库页面

### 阶段四：交互优化
1. 按钮触感效果
2. 动画和过渡
3. 响应式调整

### 阶段五：测试与部署
1. 功能测试
2. 样式对比
3. 部署配置
4. 上线切换

---

## 与现有系统兼容性

| 项目 | 兼容性说明 |
|------|-----------|
| 后端 API | 直接调用，无需修改 |
| 数据文件 | 共用 data/*.json，无需迁移 |
| 设备库 | 读写字典不变 |
| 链路导出 | API 格式不变 |
| 飞书集成 | MCP 服务独立，不受影响 |

---

## 预计工作量

| 阶段 | 内容 | 复杂度 |
|------|------|--------|
| 项目初始化 | Vite + Vue 3 + Tailwind | 低 |
| 布局组件 | Header/Sidebar/Router | 中 |
| 首页重构 | AI对话 + 链路图 | 高 |
| 设备库重构 | 列表 + 卡片 + 弹窗 | 高 |
| 链路图编辑器 | ReactFlow 集成 | 中 |
| 知识库重构 | 列表 + 搜索 | 低 |
| 触感优化 | Button 组件 | 低 |

**总工期估算**：中等复杂度项目，预计需要一定时间实现。

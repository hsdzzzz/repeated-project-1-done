# 简化 AI Chat 设计方案

**日期：** 2026-05-14  
**状态：** 已批准

---

## 1. 背景

原有 `api/chat` 过于复杂，已删除。需要一个更简单、更专注的 AI Chat 实现。

## 2. 设计目标

- **简洁高效**：直接输出结果，少废话，强调「及时止损」
- **混合模式**：自动识别用户意图，切换链路生成/知识问答
- **本地优先**：优先连接 Hermes，失败后自动切换云端 LLM
- **单会话记忆**：当前会话内记忆对话历史

## 3. 架构设计

### 3.1 核心组件

```
用户消息 → 意图识别（关键词/上下文）
  ├─ 链路生成 → 注入链路模板上下文 → Hermes/DeepSeek
  ├─ 知识问答 → 注入知识库上下文 → Hermes/DeepSeek
  └─ 两者兼有 → 组合上下文 → Hermes/DeepSeek
  
Hermes 不可用 → 自动切换 DeepSeek
```

### 3.2 意图识别规则

| 意图类型 | 关键词示例 | 触发条件 |
|---------|-----------|---------|
| 链路生成 | 「配置」「连接」「链路」「设备」「拓扑」 | 包含 ≥1 个关键词 |
| 知识问答 | 「是什么」「怎么用」「教程」「文档」 | 包含 ≥1 个关键词 |
| 混合 | 两者皆有 | 同时满足上述条件 |

### 3.3 上下文注入

**链路生成模式：**
- 注入当前项目已配置的设备列表
- 注入链路模板库中的典型拓扑
- 注入设备类型和端口信息

**知识问答模式：**
- 注入相关知识库条目
- 注入已审核的协议文档

## 4. 实现方案

### 4.1 扩展 LLM Adapter

位置：`src/lib/llm/`

新增文件：
- `chat-context.ts` — 上下文管理和意图识别

修改文件：
- `hermes-strategy.ts` — 添加上下文注入支持
- `deepseek-strategy.ts` — 添加上下文注入支持

### 4.2 API 设计

直接复用现有 `/api/chat` 调用（前端已实现），通过 Hermes API 的 `/api/chat` 端点：

```typescript
// 请求格式
POST /api/chat (Hermes)
{
  model: 'llama3.2',
  messages: [
    { role: 'system', content: '<上下文注入>' },
    { role: 'user', content: '<用户消息>' }
  ],
  stream: true
}

// 响应格式（SSE）
data: {"message":{"content":"..."}}
data: [DONE]
```

### 4.3 降级策略

```typescript
async function sendMessage(messages: LLMMessage[]) {
  // 1. 尝试 Hermes
  try {
    return await hermesStrategy.generateStream(messages);
  } catch (e) {
    console.warn('Hermes unavailable, fallback to DeepSeek');
  }
  
  // 2. 降级到 DeepSeek
  return await deepseekStrategy.generateStream(messages);
}
```

## 5. 前端集成

### 5.1 现有组件复用

- 消息列表 UI — 已有
- 输入框 — 已有
- 流式响应 — 已有
- 加载状态 — 已有

### 5.2 改动点

1. **消息发送前**：注入意图识别的上下文
2. **消息显示**：复用现有组件
3. **错误处理**：显示降级提示（如「Hermes 离线，已切换云端」）

## 6. 文件清单

### 新增
- `src/lib/llm/chat-context.ts` — 上下文管理和意图识别

### 修改
- `src/app/page.tsx` — 添加上下文注入逻辑
- `.env.local` — 添加 DeepSeek API Key（可选）

## 7. 边界情况

| 情况 | 处理方式 |
|-----|---------|
| Hermes 离线 | 自动切换 DeepSeek，显示提示 |
| DeepSeek 不可用 | 显示错误，提示检查网络 |
| 意图无法判断 | 默认链路生成模式 |
| 无项目上下文 | 使用通用模板 |

---

## 8. 后续扩展

- 持久化上下文（跨会话）
- 飞书知识库实时同步
- Graphify 图遍历优化调用成本

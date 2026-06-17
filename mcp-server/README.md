# Unified Agent - AI 对话服务

百练赋项目的核心 AI Agent 服务，基于 Node.js 实现，对接 MiniMax API。

## 功能

- **AI 多轮对话**：支持上下文记忆、流式输出
- **工具调用（Tool Calling）**：自动调用飞书/设备/知识库工具
- **MCP 协议代理**：提供标准 MCP 端点供前端调用

## 架构

```
前端 (/api/agent/chat)
    ↓ HTTP POST
unified-agent.js (端口 3002)
    ↓ HTTP POST (OpenAI 兼容格式)
MiniMax API (MiniMax-Text-01)
    ↑ 工具调用结果
├── feishu/tools.js        # 设备库 CRUD 工具
├── feishu/knowledge-tools.js  # 知识库搜索工具
└── feishu/client.js       # 飞书 API 客户端
```

## 启动方式

```bash
# 方式1：npm script（推荐）
cd <项目根目录>
npm run agent

# 方式2：直接运行
node mcp-server/unified-agent.js
```

## 配置

在 `.env.local` 中配置：

```env
# MiniMax API（必填）
DEEPAGENT_BASE_URL=https://api.minimax.io
DEEPAGENT_API_KEY=你的API Key
DEEPAGENT_MODEL=MiniMax-Text-01

# Agent 参数（可选）
UNIFIED_AGENT_PORT=3002
MAX_AGENT_ROUNDS=5
DEEPAGENT_TIMEOUT=60000
```

## API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/health` | GET | 健康检查 |
| `/tools` | GET | 可用工具列表 |
| `/agent/chat` | POST | AI 对话 |
| `/tools/call` | POST | 单独调用工具 |

### /agent/chat 请求格式

```json
{
  "message": "用户问题",
  "context": {
    "systemSuffix": "追加的系统提示",
    "history": [
      {"role": "user", "content": "之前的问题"},
      {"role": "assistant", "content": "之前的回答"}
    ]
  },
  "stream": false
}
```

### /agent/chat 响应格式

```json
{
  "answer": "AI 回答内容",
  "rounds": 2,
  "toolLog": [
    {"round": 1, "tool": "searchDevices", "args": {...}}
  ]
}
```

### 流式输出（stream=true）

响应为 SSE 格式：

```
data: {"type":"status","content":"thinking"}
data: {"type":"status","content":"round_1_llm"}
data: {"type":"thinking_content","content":"让我查一下..."}
data: {"type":"status","content":"tool:searchDevices"}
data: {"type":"tool_result","tool":"searchDevices","content":"..."}
data: {"type":"answer","content":"最终回答"}
data: {"type":"done","rounds":1}
data: [DONE]
```

## 注册的工具

### 设备库工具（feishu/tools.js）
| 工具名 | 说明 |
|--------|------|
| `searchDevices` | 搜索设备 |
| `getDeviceByName` | 按名称获取设备 |
| `createDevice` | 创建设备 |
| `createDevicesBatch` | 批量创建设备 |
| `deleteDevice` | 删除设备 |

### 知识库工具（feishu/knowledge-tools.js）
| 工具名 | 说明 |
|--------|------|
| `searchKnowledge` | 全文搜索知识库 |
| `searchKnowledgeByDomain` | 按领域搜索 |
| `getSupportedDomains` | 获取领域列表 |

## 与前端集成

前端通过 `/api/agent/chat` 路由转发请求到 unified-agent：

```typescript
// src/app/api/agent/chat/route.ts
const response = await fetch(`http://localhost:${AGENT_PORT}/agent/chat`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message, context, stream }),
});
```

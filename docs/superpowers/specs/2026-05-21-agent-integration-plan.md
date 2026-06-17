# Agent 深度参与项目方案（A/B）

**日期：** 2026-05-21
**状态：** 记录保留，待用户决定执行时机

---

## 背景

当前项目有两套 AI 对话模式：
- **首页 AI 聊天**：单轮 Chat Completion（问一句答一句），无工具调用循环
- **飞书机器人** (`bot/route.ts`)：完整 Agent 循环（LLM → 工具执行 → 再思考 → 再执行 → 回答）

用户诉求："Agent 不只是在终端里操作项目，而是项目本身有个 Agent 时时刻刻能用 agent 的思考方式。"

---

## 方案 A：首页聊天升级为 Agent 模式（⭐ 先做）

### 核心思路
把首页 AI 从"单轮问答"升级为和飞书机器人一样的 **Tool Calling 循环**。

### 架构变化
```
现状：
  用户说话 → sendMessageWithContext() → MiniMax 一轮返回 → 显示结果

改为：
  用户说话 → Agent 循环（最多5轮）
    第1轮：MiniMax 返回 + toolCalls:[{name:"query_devices", args:{...}}]
    执行：tool-executor.ts → localhost:3001 → 飞书/本地查询
    第2轮：把工具结果塞回 messages → MiniMax 再思考
           → 可能继续调工具，也可能给出最终回答
    ... 直到 LLM 不再请求工具调用 → 返回最终回答给前端
```

### 改动范围
1. **`src/lib/llm/chat-context.ts`**
   - `sendMessageWithTools()` 已经有工具定义，但只发一轮
   - 改为：检测到 toolCalls 时自动执行 → 结果回传 → 继续调用 → 循环直到完成
   - 复用已有的 `processToolCalls()` 和 `executeTool()` 逻辑

2. **`src/app/page.tsx`**
   - 首页 AI 聊天的调用入口改为调用新的 Agent 循环函数
   - 前端需要支持显示"正在执行工具..."的中间状态

3. **可复用代码**
   - `bot/route.ts` 的 `processWithLLM()` 已有完整 Agent 循环逻辑，可直接参考/抽取
   - `tool-executor.ts` 已封装好 MCP 工具调用
   - `mcp-tools.ts` 已定义好所有工具 schema

### 优点
- 改动最小，1-2天工作量
- `bot/route.ts` 的 Agent 循环逻辑可直接复用
- 前端不用大改，只需加中间状态展示
- 用户立即可感受到"AI 能干活了"

### 缺点
- 还是"对话式"，不是"常驻式"
- Agent 生命周期随 Next.js 请求结束而结束
- 飞书机器人和网页各维护一份 Agent 逻辑

---

## 方案 B：MCP Server 内嵌统一 Agent（暂缓）

### 核心思路
新建一个统一的 MCP Server 进程，将 **LLM 调用 + 项目工具执行** 合并到一个闭环内。

### 现有资产
| 文件 | 当前状态 |
|------|---------|
| `mcp-server/index.js` | stdio 模式，连 DeepAgent(9.128.227.84:5001)，仅 chat 工具 |
| `mcp-server/feishu-server.js` | HTTP 模式(端口3001)，飞书设备/知识工具，**已在运行** |
| `src/lib/mcp/client.ts` | MCP 客户端管理器（stdio 模式） |
| `src/lib/mcp/config.ts` | 配置指向 `mcp-server/index.js` |

### 目标架构
```
现状（两层分离）：
  前端 → Next.js API → fetch MiniMax (云端LLM)
                       → tool-executor → localhost:3001 (MCP Server, 本地工具)

方案B（统一进程）：
  前端 → /api/agent/chat → unified-agent:3002 (一个 Node.js 进程)
                              ├── 内部调 MiniMax (LLM思考)
                              ├── 内部执行工具 (查设备/建设备/查知识...)
                              ├── Agent 循环闭环
                              └── 返回最终结果
```

### unified-agent 核心设计（伪代码）
```javascript
// mcp-server/unified-agent.js
const server = http.createServer();

const TOOLS = [
  { name: 'agent_chat', description: 'Agent对话（含Tool Calling循环）' },
  { name: 'query_local_devices', description: '查询本地设备库' },
  { name: 'query_feishu_devices', description: '查询飞书设备表' },
  { name: 'create_device', description: '创建设备' },
  { name: 'query_knowledge', description: '查询知识库' },
  { name: 'create_knowledge', description: '创建知识条目' },
  { name: 'generate_linkage', description: '生成链路拓扑' },
  { name: 'sync_to_feishu', description: '同步数据到飞书' },
];

// Agent 循环核心
async function agentLoop(userMessage, context = {}) {
  const messages = [buildSystemPrompt(context), { role: 'user', content: userMessage }];
  
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await callMiniMax(messages);
    
    if (!response.toolCalls) return response.content; // 最终回答
    
    for (const tc of response.toolCalls) {
      const result = await executeLocalTool(tc.name, tc.args); // 自己内部执行
      messages.push({ role: 'tool', content: result });
    }
  }
}

server.post('/agent/chat', async (req, res) => {
  const result = await agentLoop(req.body.message, req.body.context);
  res.json({ result });
});

server.listen(3002);
```

### 启动方式
```bash
# 独立于 Next.js 运行
node mcp-server/unified-agent.js

# Next.js 通过 HTTP 调用
# POST http://localhost:3002/agent/chat
# Body: { message: "查一下4楼交换机连了哪些设备" }
```

### 与现有文件的关系
- **替代** `mcp-server/index.js`（旧的 DeepAgent 直连）
- **合并** `mcp-server/feishu-server.js` 的工具能力进来
- **Next.js 层变薄**：API Route 只做转发，不再自己跑 Agent 循环
- **`bot/route.ts`** 可改为调用 unified-agent 而不是自己实现循环

### 优点
- Agent 完全独立，Next.js 挂了也能通过其他客户端访问
- 飞书机器人、网页、CLI 共用同一套 Agent 逻辑
- 工具执行不走网络（内部函数调用），更快更稳
- 标准化 MCP 协议，未来换模型不影响工具层
- 符合"项目本身有个 Agent"的直觉

### 缺点
- 工程量较大（需新建+迁移+测试）
- 多维护一个常驻进程
- 当前只有一个前端客户端时收益不明显
- 需处理进程管理（崩溃重启、日志等）

---

## 方案 C（未来）：混合 — 常驻 Agent 面板 + 页面感知

在方案 A/B 基础上，增加：
- 前端内嵌 Agent 面板（可收起），始终在线
- Agent 能感知用户当前页面（链路编辑器/设备库/知识库）
- 结合页面上下文主动提供建议

> 此方案依赖 A 或 B 先落地，单独记录不展开。

---

## 决策记录

- **2026-05-21**：用户决定 **先保留 A 待执行，B 暂缓考虑**
- A 的触发条件：用户说"开始做 A"
- B 的触发条件：用户说"想做 B" 或 "想把 Agent 独立出来"

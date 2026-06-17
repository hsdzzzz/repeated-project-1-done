# 项目完善计划

## 概述
继续完善音视频系统项目，重点解决监控、设备/知识录入、链路布局、AI对话逻辑等问题，UI/前端暂时不调整。

## 技术方案

| 维度 | 选择 | 理由 |
|------|------|------|
| 后端框架 | Next.js API Routes | 已有架构，无需改动 |
| 数据存储 | JSON 文件 | 已有方案，保持一致 |
| 监控机制 | 定时探测 + 状态更新 | 利用现有 4.2 探测层 |
| AI 对话 | DeepAgent 集成 | 已有基础，优化逻辑 |

## 功能模块

### 1. 监控功能完善
**职责**：让设备监控真正可用，不再只是读取静态 JSON

**要点**：
- 定时调用探测层（ping/mdns/dante/ndi/qsys）
- 将探测结果更新到 device-status.json
- device-status API 支持 POST/PUT 更新
- 链路状态同理更新

**数据结构**（已有，无需修改）：
```json
{
  "deviceId": 1,
  "deviceName": "摄像机",
  "status": "online",
  "lastSeen": "2026-04-29T...",
  "temperature": 45,
  "cpuUsage": 30,
  "alarms": [...]
}
```

### 2. 设备录入完善
**职责**：优化设备录入功能，确保录入的数据能被链路生成使用

**要点**：
- 检查现有 devices/page.tsx 功能
- 确保设备 category 字段正确（用于分层布局）
- 确保设备 interfaces 字段完整（用于链路连接）
- 可能需要补充示例设备数据

### 3. 知识录入完善
**职责**：优化知识录入功能，确保知识能被 DeepAgent 检索

**要点**：
- 检查现有 knowledge/page.tsx 功能
- 确保知识 category/domain 字段正确
- 确保知识能写入 Supabase（如果在用）
- 可能需要补充示例知识库数据

### 4. 链路布局优化
**职责**：确保链路生成的设备排列整齐好看

**要点**：
- 检查首页分层布局逻辑为什么没生效
- 可能需要强制刷新或重新加载
- 确保设备 category 字段匹配分类逻辑
- 备选方案：用更简单的网格布局

### 5. AI 对话逻辑优化
**职责**：优化 DeepAgent 对话逻辑，让回复更合理

**要点**：
- 检查 agent_llm_config.json 的 system prompt
- 确保 DeepAgent 工具调用正确
- 优化知识查询优先级（设备库优先）
- 可能需要调整 prompt 逻辑

### 6. Agent 贯穿测试
**职责**：端到端测试整个流程

**要点**：
- 测试设备录入 → 设备库
- 测试知识录入 → 知识库
- 测试 DeepAgent 读知识库 → 推理链路
- 测试链路生成 → connections → ReactFlow 渲染
- 测试设备状态变化 → starlinkage 反馈

## 是否有原型设计
否

## 实施步骤

1. **完善监控功能** - 让设备监控真正可用
   - 涉及文件：`src/app/api/device-status/route.ts`、`src/app/api/linkage-status/route.ts`

2. **完善设备录入** - 确保设备数据格式正确
   - 涉及文件：`src/app/devices/page.tsx`

3. **完善知识录入** - 确保知识数据格式正确
   - 涉及文件：`src/app/knowledge/page.tsx`

4. **优化链路布局** - 确保设备排列整齐好看
   - 涉及文件：`src/app/page.tsx`

5. **优化 AI 对话逻辑** - 让 DeepAgent 回复更合理
   - 涉及文件：`deepagent/config/agent_llm_config.json`

6. **Agent 贯穿测试** - 端到端验证整个流程
   - 涉及文件：多个页面和 API

## 页面规格
（本计划不涉及 UI/前端改动，暂略）

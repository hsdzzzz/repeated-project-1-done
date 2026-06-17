# 音视频线路智能生成与信息搜集工具

基于 PRD V1.0 规范开发的专业多媒体运维智能问答系统。

## 功能特性

### 核心能力
- **AI 对话**: 流式响应，专业音视频技术问答
- **链路设计**: ReactFlow 实现的 draw.io 风格可视化链路设计
- **设备库**: 设备管理、分区管理、风险评估
- **知识库**: 知识管理、设备资料库、分级审核
- **素材库**: ⭐ 新增 - 直播素材管理（22 种分类）+ AI 指令推送
- **游戏化学习**: 音视频链路沙盒游戏

### SDK 推送接口
所有模块都支持外部程序通过 API 推送数据：
- 知识内容推送
- 设备规格推送
- 素材推送（含自然语言指令解析）

详细文档见：`docs/⭐API推送操作指南.md`

## 快速开始

### 1. 安装依赖
```bash
pnpm install
```

### 2. 配置环境变量
```env
# API 密钥（默认测试密钥：abc123）
KNOWLEDGE_API_KEY=abc123
MATERIALS_API_KEY=abc123
```

### 3. 启动开发服务器
```bash
pnpm dev
```

访问 http://localhost:5000 即可使用。

## 页面路由

| 页面 | 路径 | 说明 |
|------|------|------|
| AI 对话 | `/` 或 `/page` | 主入口，智能问答 |
| 链路设计 | `/linkage` | ReactFlow 可视化链路设计 |
| 设备库 | `/devices` | 设备与分区管理 |
| 知识库 | `/knowledge` | 知识与设备资料库 |
| 素材库 | `/materials` | ⭐ 新增 - 直播素材管理 |
| 游戏学习 | `/game` | 游戏化学习沙盒 |

## 技术栈

- **框架**: Next.js 16 (App Router)
- **核心**: React 19, TypeScript 5
- **UI**: shadcn/ui + Tailwind CSS 4
- **AI**: coze-coding-dev-sdk + LLM Adapter 架构
- **数据库**: Supabase (PostgreSQL) + Drizzle ORM

## 文档索引

| 文档 | 说明 |
|------|------|
| `项目总览与快速索引.md` | 项目结构与关键文件索引（最新） |
| `docs/⭐API推送操作指南.md` | ⭐ 推荐 - 三大 SDK 推送接口完整说明 |
| `docs/知识库SDK说明.md` | 知识库 SDK 详细说明 |
| `docs/游戏模块设计.md` | 游戏模块设计文档 |
| `项目结构说明.md` | 项目结构中文说明 |

## 开发规范

```bash
# 类型检查
npx tsc --noEmit

# 构建
pnpm build

# 启动
pnpm start
```

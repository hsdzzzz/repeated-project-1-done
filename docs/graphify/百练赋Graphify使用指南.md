# 百练赋 Graphify 使用指南

> Graphify 是百练赋的认知约束层。记住两条核心原则就够了，其他都是这两条原则的具体实现。

---

## 原则一：graph.json 是 AI 行为的标准锚点

**核心作用**：在配合项目生成任何内容（链路/配置/文档）时，AI 必须对照 graph.json 中的约束规则，不能凭空发挥。

**工作方式**：

```
飞书多维表格知识库
    ↓ 定期同步
graphify-corpus/feishu-knowledge/*.md
    ↓ graphify extract（MiniMax API）
graphify-corpus/feishu-knowledge/graphify-out/graph.json
    ↓ AI 读取
所有链路生成 / 配置修改 / 设备选型 → 约束在 graph.json 范围内
```

**graph.json 读法**：

| 字段 | 含义 |
|------|------|
| `nodes[].label` | 实体名称（设备/协议/框架/标准） |
| `nodes[].domain` | 领域（影视/网络/音频等） |
| `links[].source` / `target` | 关系两端 |
| `links[].relation` | 中文关系描述 |

**约束规则**（AI 必须遵守）：
- NDI 仅局域网，SRT 专用于公网，不可混用同一链路
- GY/T 425 强制：10bit量化、4:2:2色度
- 索尼FX3 → NDI 须 HDMI 输出；→ SRT 须 HDMI 或 USB-C

**更新时机**：飞书多维表格内容变更后，重新运行提取脚本同步。

---

## 原则二：graphify 是知识的清洗与结构化工具

**核心作用**：把散乱、无结构、多格式的文档（Word/PPT/PDF/TXT/md）扫一遍，吐出结构化的实体+关系图谱。

**工作方式**：

```
原始文档（任意格式）
    ↓ 整理为 md 文件
graphify-corpus/<业务域>/   （一个业务域一个文件夹）
    ↓ graphify extract（MiniMax API）
graphify-corpus/<业务域>/graphify-out/graph.json
    ↓
飞书多维表格（结构化知识录入）
    ↓ MCP 同步
Chroma 向量库（知识检索层）
```

**执行命令**（在 `D:\AI\测试deepagent\projects` 下）：

```bash
# 方式A：直接运行提取脚本（当前已配置 MiniMax）
python scripts/build-knowledge-graph.py

# 方式B：graphify CLI（需先配置后端）
graphify extract ./graphify-corpus/feishu-knowledge --backend openai
graphify cluster-only ./graphify-corpus/feishu-knowledge

# 合并多个业务域图谱
graphify merge-graphs \
  graphify-corpus/feishu-knowledge/graphify-out/graph.json \
  graphify-corpus/其他业务/graphify-out/graph.json \
  --out graphify-corpus/global-graph.json
```

---

## 附录：关键文件路径

| 文件 | 作用 |
|------|------|
| `graphify-corpus/feishu-knowledge/` | 飞书知识原始 md |
| `graphify-corpus/feishu-knowledge/graphify-out/graph.json` | 设备/协议关系图谱 |
| `graphify-corpus/feishu-knowledge/graphify-out/graph.html` | 交互可视化 |
| `graphify-corpus/feishu-knowledge/graphify-out/GRAPH_REPORT.md` | 聚类分析报告 |
| `scripts/build-knowledge-graph.py` | MiniMax API 提取脚本 |

---

> 指南随项目演进而更新，不要让文档成为枷锁。

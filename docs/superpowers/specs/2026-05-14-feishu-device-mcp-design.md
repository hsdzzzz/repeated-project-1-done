# 飞书设备 MCP Server 设计方案

**日期：** 2026-05-14
**状态：** 已批准

---

## 1. 概述

MCP Server 用于让 AI（Hermes/DeepSeek）能够读写飞书多维表格中的设备数据。

## 2. 飞书表格配置

```yaml
App Token: PRWvbHT0LaCQfZs0Xlqcug9NnCd
Table ID: tblHycvuamXViN7g

字段映射:
  name: "设备名称"      # fldTBKohfy (主字段)
  type: "设备类型"      # fldjQ6fNwN
  model: "型号"        # fld1gdOXbJ
  location: "安装位置"  # fldXXlp1Fg
  system: "所属系统"    # fldH1OMwY4
  entry_protocol: "入口协议" # fldBol8HmD
  exit_protocol: "出口协议" # fldWsj1bDp
  status: "设备状态"    # fldP1Bd8FB
  remark: "备注"        # fld4HtupQH
  parent: "上级关联设备" # fldcdDOJjn
```

## 3. MCP 工具设计

### 3.1 设备查询

```json
feishu_query_devices
描述: 查询飞书表格中的设备列表
参数:
  - filter: 可选，筛选条件 {type, system, status}
  - limit: 可选，最大返回数量（默认50）
返回: 设备列表
```

### 3.2 创建设备

```json
feishu_create_device
描述: 向飞书表格添加新设备
参数:
  - name: 必填，设备名称
  - type: 必填，设备类型（编码器/解码器/显示器/音响/交换机/其他）
  - model: 可选，型号
  - location: 可选，安装位置
  - system: 可选，所属系统
  - entry_protocol: 可选，入口协议
  - status: 可选，设备状态（默认：正常在用）
  - remark: 可选，备注
  - parent: 可选，上级关联设备
返回: 创建结果
```

### 3.3 批量创建设备

```json
feishu_create_devices_batch
描述: 批量添加多个设备
参数:
  - devices: 设备数组（每个设备同 create_device 参数）
返回: 批量创建结果
```

### 3.4 更新设备

```json
feishu_update_device
描述: 更新已有设备信息
参数:
  - name: 必填，设备名称（用于定位）
  - fields: 必填，要更新的字段
返回: 更新结果
```

## 4. 技术实现

### 4.1 项目结构

```
mcp-server/
├── package.json
├── index.js              # 主入口
├── feishu/
│   ├── client.js         # 飞书 API 客户端
│   └── tools.js          # MCP 工具定义
└── .env                  # 配置
```

### 4.2 依赖

```json
{
  "@modelcontextprotocol/sdk": "^1.0.0",
  "axios": "^1.6.0",
  "dotenv": "^16.0.0"
}
```

## 5. 使用示例

### AI 对话场景

```
用户: 帮我录入这些设备：摄像头A（编码器）、摄像头B、交换机
AI调用: feishu_create_devices_batch
  devices: [
    {name: "摄像头A", type: "其他", system: "监控系统", entry_protocol: "HDMI"},
    {name: "摄像头B", type: "其他", system: "监控系统", entry_protocol: "HDMI"},
    {name: "交换机", type: "交换机", system: "监控系统"}
  ]
结果: 3个设备已录入飞书 ✓
```

## 6. 后续扩展

- 连接关系表（tblLKaSR6e9MRQlH）接入
- Graphify 同步
- Chroma 知识同步

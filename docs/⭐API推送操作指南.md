# ⭐ API 推送操作指南

> 本文档汇总了系统中所有可通过外部程序调用的 **API 推送接口**，涵盖知识、设备、素材三大类数据。

---

## 速查指令

> 域名替换为你的实际地址，密钥默认 `abc123`

※1 **推送知识内容**（文章/教程/技术文档）

```bash
curl -X POST https://你的域名/api/knowledge/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{"sourceName":"我的脚本","autoApprove":true,"items":[{"title":"标题","content":"正文内容","category":"分类","tags":["标签1","标签2"]}]}'
```

※2 **推送设备规格**（摄像机/音响/矩阵等设备参数）

```bash
curl -X POST https://你的域名/api/knowledge/sdk/push-equipment \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{"sourceName":"供应商API","autoApprove":true,"items":[{"name":"设备名","brand":"品牌","category":"分类","specs":{"参数名":"参数值"}}]}'
```

※3 **推送直播素材**（视频/图片/音频/PPT等媒体文件）

```bash
curl -X POST https://你的域名/api/materials/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{"title":"素材名称","fileType":"image|video|audio|document|other","url":"文件下载链接"}'
```

> fileType 可选值：`image`(图片) / `video`(视频) / `audio`(音频) / `document`(文档) / `other`(其他)
>
> 不传 category 会根据文件扩展名自动推断分类，也可手动指定（共22种，详见[分类表](#63-素材分类表--完整列表)）

---

## 目录

- [快速开始](#快速开始)
- [一、环境配置](#一环境配置)
- [二、认证方式](#二认证方式)
- [三、API 接口总览](#三api-接口总览)
- [四、推送知识内容](#四推送知识内容)
- [五、推送设备规格](#五推送设备规格)
- [六、推送直播素材](#六推送直播素材) ⭐ 新增
- [七、常见问题](#七常见问题)
- [八、最佳实践](#八最佳实践)

---

## 快速开始

### 30 秒上手

打开终端，复制以下命令即可完成一次素材推送：

```bash
curl -X POST https://你的域名/api/materials/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{"title":"测试图片","fileType":"image","url":"https://example.com/img.jpg"}'
```

返回：
```json
{"success":true,"data":{...},"message":"素材\"测试图片\"推送成功"}
```

就这么简单。

---

## 一、环境配置

### 1.1 获取 API 密钥

当前系统默认密钥为 `abc123`（测试环境）。生产环境请修改 `.env` 文件：

```env
# 知识库 & 设备库 API 密钥
KNOWLEDGE_API_KEY=your-secret-key-here

# 素材库 API 密钥
MATERIALS_API_KEY=your-secret-key-here
```

> **提示**：当前两个接口共用默认密钥 `abc123`，可直接使用无需额外配置。

### 1.2 获取你的域名

系统部署后的访问地址格式为：

```
https://xxx.dev.coze.site
```

所有 API 的基础 URL 为：`https://你的域名/api/...`

---

## 二、认证方式

所有推送接口支持两种认证方式，**任选其一**：

### 方式 A：HTTP Header（推荐）

```http
x-api-key: abc123
```

### 方式 B：URL 查询参数

```
?apiKey=abc123
```

### 认证失败响应

```json
{
  "error": "缺少API密钥，请在请求头中添加 x-api-key",
  "code": "UNAUTHORIZED"
}
```

---

## 三、API 接口总览

| 功能 | 推送端点 | 查询端点 | 说明 |
|------|----------|----------|------|
| **知识内容** | `POST /api/knowledge/sdk/push` | `GET /api/knowledge` | 推送文章、教程、技术文档等文本类知识 |
| **设备规格** | `POST /api/knowledge/sdk/push-equipment` | `GET /api/knowledge/equipment` | 推送摄像机、音响、矩阵等设备参数 |
| **直播素材** | `POST /api/materials/sdk/push` | `GET /api/materials` | ⭐ 推送视频、图片、音频、PPT等媒体文件 |

---

## 四、推送知识内容

用于推送文章、教程、技术文档等**文本类**知识内容。

### 4.1 接口信息

```
POST /api/knowledge/sdk/push
```

### 4.2 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| items | array | **是** | 知识条目数组（支持批量） |
| sourceName | string | 否 | 来源名称，如 "我的脚本" |
| autoApprove | boolean | 否 | 是否自动审核通过，默认 false |

#### 单条知识字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| title | string | **是** | 标题 |
| content | string | **是** | 内容（支持 Markdown 格式） |
| category | string | **是** | 分类，如 "摄像机"、"网络技术" |
| tags | array/string | 否 | 标签，如 `["4K", "直播"]` 或 `"4K,直播"` |
| sourceType | string | 否 | 来源类型：manual/web/apprise/api/video |
| sourceUrl | string | 否 | 原始来源 URL |
| priority | number | 否 | 优先级 0-5，数字越大越优先 |

### 4.3 请求示例

**cURL 命令：**

```bash
curl -X POST https://你的域名/api/knowledge/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{
    "sourceName": "我的文档系统",
    "autoApprove": true,
    "items": [
      {
        "title": "4K 摄像机设置指南",
        "content": "## 4K 摄像机设置\n\n### 基本参数\n- 分辨率：3840×2160\n- 帧率：30fps\n- 编码：H.264\n\n### 注意事项\n1. 确保存储卡速度达标\n2. 使用三脚架稳定画面",
        "category": "摄像机",
        "tags": ["4K", "摄像机", "设置"],
        "priority": 2
      }
    ]
  }'
```

**Python 示例：**

```python
import requests

resp = requests.post(
    'https://你的域名/api/knowledge/sdk/push',
    headers={
        'Content-Type': 'application/json',
        'x-api-key': 'abc123',
    },
    json={
        'sourceName': 'Python 脚本',
        'autoApprove': True,
        'items': [{
            'title': 'RTMP 推流配置',
            'content': '## RTMP 配置步骤\n\n1. 打开 OBS\n2. 设置 → 流\n3. 填入服务器地址...',
            'category': '推流技术',
            'tags': ['RTMP', 'OBS', '直播'],
        }]
    }
)

print(resp.json())
# {"success": true, "processed": 1, "failed": 0, ...}
```

**Node.js 示例：**

```javascript
const resp = await fetch('https://你的域名/api/knowledge/sdk/push', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-api-key': 'abc123',
  },
  body: JSON.stringify({
    sourceName: 'Node.js 脚本',
    autoApprove: true,
    items: [{
      title: 'SRT 协议详解',
      content: 'SRT 是一种基于 UDP 的低延迟传输协议...',
      category: '网络技术',
      tags: ['SRT', 'UDP', '低延迟'],
    }]
  })
});

console.log(await resp.json());
```

### 4.4 响应示例

**成功：**
```json
{
  "success": true,
  "processed": 1,
  "failed": 0,
  "items": [
    { "id": 42, "title": "4K 摄像机设置指南", "status": "success" }
  ]
}
```

---

## 五、推送设备规格

用于推送摄像机、音响、矩阵、切换台等**设备参数**到设备库。

### 5.1 接口信息

```
POST /api/knowledge/sdk/push-equipment
```

### 5.2 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| items | array | **是** | 设备数组（支持批量） |
| sourceName | string | 否 | 来源名称 |
| autoApprove | boolean | 否 | 自动审核，默认 false |

#### 单台设备字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | **是** | 设备名称 |
| brand | string | **是** | 品牌 |
| model | string | 否 | 型号 |
| category | string | **是** | 分类，如 "摄像机"、"调音台" |
| specs | object | **是** | 技术参数键值对 |
| description | string | 否 | 描述文字 |
| features | string | 否 | 特性说明 |

### 5.3 请求示例

```bash
curl -X POST https://你的域名/api/knowledge/sdk/push-equipment \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{
    "sourceName": "设备供应商API",
    "autoApprove": true,
    "items": [
      {
        "name": "Ultra HD 4K 摄像机",
        "brand": "Sony",
        "model": "FX30",
        "category": "摄像机",
        "specs": {
          "分辨率": "4K (3840×2160)",
          "传感器": "Super 35mm APS-C",
          "帧率": "120fps",
          "接口": ["HDMI", "SDI", "USB-C"]
        },
        "description": "专业级电影摄影机",
        "features": "高动态范围、双原生ISO、Log3色彩科学"
      }
    ]
  }'
```

### 5.4 响应示例

```json
{
  "success": true,
  "processed": 1,
  "failed": 0,
  "items": [
    { "id": 88, "name": "Ultra HD 4K 摄像机", "status": "success" }
  ]
}
```

---

## 六、推送直播素材 ⭐ 新增

用于推送视频、图片、音频、PPT、字体等**媒体文件**到素材库。AI 对话中可返回下载链接，再通过此接口入库。

### 6.1 接口信息

```
POST /api/materials/sdk/push
```

> 也可访问 `GET /api/materials/sdk/push` 获取自动生成的 API 文档。

### 6.2 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| title | string | **是** | 素材名称 |
| fileType | string | **是** | 文件类型：`image` / `video` / `audio` / `document` / `other` |
| url | string | **是** | 文件 URL 或下载链接（**必须可直接访问**） |
| description | string | 否 | 描述 |
| category | string | 否 | 分类代码（见下方分类表），不填则自动推断 |
| subCategory | string | 否 | 子分类 |
| tags | array/string | 否 | 标签 |
| fileExtension | string | 否 | 文件扩展名，如 `mp4`、`jpg` |
| fileSize | number | 否 | 文件大小（字节） |
| thumbnailUrl | string | 否 | 缩略图 URL |
| duration | number | 否 | 时长（秒），视频/音频必填 |
| width | number | 否 | 宽度（像素），视频/图片 |
| height | number | 否 | 高度（像素），视频/图片 |
| fps | string | 否 | 帧率，如 `"30"`、`"60"` |
| codec | string | 否 | 编码格式，如 `H.264`、`AAC` |
| sourceType | string | 否 | 来源类型：`sdk` / `ai_generated` / `web` |
| sourceName | string | 否 | 来源名称 |
| aiPrompt | string | 否 | AI 生成时的原始提示词 |
| autoApprove | boolean | 否 | 自动审核通过，默认 false |
| metadata | object | 否 | 自定义元数据 JSON |

### 6.3 素材分类表 ⭐ 完整列表

| 分类代码 | 名称 | 适用场景 | 图标 |
|----------|------|----------|------|
| **视频类** ||||
| `video_bg` | 背景视频 | 循环背景、动态背景、粒子效果 | 🎬 |
| `video_footage` | 实拍素材 | 空镜、航拍、延时、街景 | 📹 |
| `video_anim` | 动效素材 | 转场动画、特效元素、动态图形 | ✨ |
| `video_intro` | 片头片尾 | 开场动画、结尾模板、栏目包装 | 🎞️ |
| `video_live` | 直播回放 | 录播切片、精彩集锦、多机位回看 | 📺 |
| **图片类** ||||
| `image_bg` | 背景图 | 纯色、渐变、纹理、抽象图案 | 🖼️ |
| `image_thumb` | 缩略图 | 封面图、头像、节目 Logo | 🔲 |
| `image_overlay` | 叠加图层 | 水印、角标、字幕条、边框 | 🏷️ |
| `image_icon` | 图标素材 | UI 图标、功能图标、状态图标 | 💎 |
| `image_photo` | 实拍照片 | 场景照、设备照、活动花絮 | 📷 |
| **音频类** ||||
| `audio_bgm` | 背景音乐 | BGM、环境音乐、氛围音乐 | 🎵 |
| `audio_sfx` | 音效 | 转场音、点击音、提示音、倒计时 | 🔊 |
| `audio_voice` | 人声素材 | 旁白片段、配音、口播 | 🎤 |
| `audio_ambient` | 环境音 | 人群声、自然声、城市环境音 | 🌿 |
| **文档类** ||||
| `doc_ppt` | PPT 模板 | 片头页、章节页、总结页、图表模板 | 📊 |
| `doc_script` | 台本脚本 | 导播词、流程单、分镜脚本 | 📝 |
| `doc_checklist` | 检查清单 | 设备清单、连线检查表、开播检查单 | ✅ |
| `doc_branding` | 品牌物料 | Logo 文件、VI 规范、字体包 | 🏢 |
| **其他类** ||||
| `other_font` | 字体文件 | 中英文字体、艺术字体 | 🔤 |
| `other_lut` | LUT 调色 | 调色预设文件 (.cube) | 🎨 |
| `other_template` | 工程模板 | OBS 场景、vMix 预设、导播工程 | ⚙️ |
| `other_3d` | 3D 模型 | 3D 场景、虚拟演播室模型 | 🧊 |

### 6.4 文件类型与分类的自动推断

如果不传 `category`，系统会根据 `fileExtension` 或 `url` 自动推断：

| 扩展名 | 自动分类 |
|--------|----------|
| mp4, mov, avi, mkv, webm | `video_footage` |
| jpg, jpeg, png, gif, webp, svg | `image_bg` |
| mp3, wav, aac, flac, ogg | `audio_bgm` |
| ppt, pptx, pdf | `doc_ppt` |
| ttf, otf | `other_font` |
| cube | `other_lut` |
| 其他 | `other_template` |

### 6.5 请求示例

#### 示例 1：推送一个视频素材

```bash
curl -X POST https://你的域名/api/materials/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{
    "title": "城市航拍夜景_4K",
    "fileType": "video",
    "url": "https://example.com/videos/city_night_4k.mp4",
    "category": "video_footage",
    "tags": ["航拍", "城市", "夜景", "4K"],
    "fileExtension": "mp4",
    "fileSize": 524288000,
    "duration": 30,
    "width": 3840,
    "height": 2160,
    "fps": "30",
    "codec": "H.264",
    "description": "4K 城市夜景航拍素材，适合做片头背景或转场使用"
  }'
```

#### 示例 2：推送一张图片

```bash
curl -X POST https://你的域名/api/materials/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{
    "title": "科技感渐变背景_蓝紫",
    "fileType": "image",
    "url": "https://example.com/images/bg-tech-blue-purple.png",
    "category": "image_bg",
    "tags": ["背景", "渐变", "科技感", "蓝紫色"],
    "fileExtension": "png",
    "width": 1920,
    "height": 1080,
    "description": "适用于直播间背景或 PPT 封面"
  }'
```

#### 示例 3：推送一段背景音乐

```bash
curl -X POST https://你的域名/api/materials/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{
    "title": "轻快节奏_BGM_Loop",
    "fileType": "audio",
    "url": "https://example.com/audio/bgm-light.mp3",
    "category": "audio_bgm",
    "tags": ["BGM", "轻快", "循环", "无版权"],
    "fileExtension": "mp3",
    "duration": 180,
    "description": "适合产品介绍、访谈类节目的背景音乐"
  }'
```

#### 示例 4：推送一个 PPT 模板

```bash
curl -X POST https://你的域名/api/materials/sdk/push \
  -H "Content-Type: application/json" \
  -H "x-api-key: abc123" \
  -d '{
    "title": "企业发布会PPT模板_深蓝商务风",
    "fileType": "document",
    "url": "https://example.com/docs/template-corporate-blue.pptx",
    "category": "doc_ppt",
    "tags": ["PPT", "发布会", "商务", "深蓝"],
    "fileExtension": "pptx",
    "fileSize": 15728640,
    "description": "包含封面页、目录页、内容页、总结页共20页"
  }'
```

#### 示例 5：Python 批量推送多个素材

```python
import requests

materials = [
    {
        "title": "开场转场_光效",
        "fileType": "video",
        "url": "https://cdn.example.com/transitions/light-fx.mp4",
        "category": "video_anim",
        "tags": ["转场", "光效", "开场"],
        "duration": 3,
        "width": 1920,
        "height": 1080,
    },
    {
        "title": "点击音效_清脆",
        "fileType": "audio",
        "url": "https://cdn.example.com/sfx/click-clean.wav",
        "category": "audio_sfx",
        "tags": ["音效", "点击", "UI"],
        "duration": 0,
    },
    {
        "title": "字幕条半透明黑底",
        "fileType": "image",
        "url": "https://cdn.example.com/overlays/subtitle-bar-black.png",
        "category": "image_overlay",
        "tags": ["字幕条", "叠加层", "透明"],
        "width": 1920,
        "height": 120,
    },
]

for m in materials:
    resp = requests.post(
        'https://你的域名/api/materials/sdk/push',
        headers={'Content-Type': 'application/json', 'x-api-key': 'abc123'},
        json={**m, 'autoApprove': True}
    )
    print(f"{m['title']}: {resp.json().get('message', resp.json().get('error'))}")
```

### 6.6 响应示例

**成功：**
```json
{
  "success": true,
  "data": {
    "id": 15,
    "title": "城市航拍夜景_4K",
    "category": "video_footage",
    "file_type": "video",
    "review_status": "pending",
    ...
  },
  "message": "素材\"城市航拍夜景_4K\"推送成功",
  "code": "SUCCESS"
}
```

**缺少必填字段：**
```json
{
  "error": "缺少必填字段",
  "required": ["title", "fileType", "url"],
  "received": ["title", "fileType"],
  "code": "MISSING_FIELDS"
}
```

**认证失败：**
```json
{
  "error": "API密钥无效",
  "code": "UNAUTHORIZED"
}
```

---

## 七、常见问题

### Q1: 推送的素材 URL 有什么要求？

- 必须是**公网可访问**的 HTTP/HTTPS 地址
- 支持**直链下载**（浏览器输入地址直接下载文件）
- 不支持需要登录才能下载的网盘链接
- 不支持需要特殊请求头的防盗链资源

### Q2: 如何获取 AI 生成的素材？

在 AI 对话中询问类似以下内容：

> "帮我找一段适合做直播片头的 4K 航拍城市夜景视频素材，给我下载链接"

AI 返回下载链接后，使用素材推送 API 入库即可。

### Q3: 推送后在哪里查看？

- **前端页面**：主界面 → 「素材管理」标签页，或直接访问 `/materials`
- **API 查询**：`GET /api/materials?status=all&search=关键词`

### Q4: 审核机制是怎样的？

| 状态 | 含义 | 可见范围 |
|------|------|----------|
| `pending` | 待审核 | 管理员可见 |
| `approved` | 已通过 | 所有人可见 |
| `rejected` | 已拒绝 | 仅管理员可见 |

使用 `autoApprove: true` 可跳过审核直接发布。

### Q5: 支持批量推送吗？

- **知识 & 设备**：支持，一次请求可包含多条 `items[]`
- **素材**：当前为单条推送，需循环调用（见上方 Python 示例）

### Q6: 推送的文件大小有限制吗？

- API 本身不限制文件大小
- 但受限于服务器内存和网络超时
- 建议：视频 < 500MB，图片 < 50MB，音频 < 100MB
- 超大文件建议先上传到对象存储，再推送 URL

### Q7: 如何更新已推送的内容？

**知识/设备：**
```bash
PUT /api/knowledge?id=42   # 更新知识
PUT /api/knowledge/equipment?id=88  # 更新设备
```

**素材：**
```bash
PUT /api/materials?id=15
```

Body 中传入要修改的字段即可。

### Q8: 如何删除？

```bash
DELETE /api/knowledge?id=42
DELETE /api/knowledge/equipment?id=88
DELETE /api/materials?id=15
```

---

## 八、最佳实践

### 8.1 标签规范

使用统一、有意义的标签，便于后续搜索：

```
✅ 好的标签：["4K", "航拍", "城市", "夜景", "片头可用"]
❌ 差的标签：["视频", "好看", "素材", "111"]
```

建议标签结构：`[质量] + [类型] + [场景] + [用途]`

### 8.2 分类选择

- 能精确匹配就精确匹配（如 `video_footage` vs `video_bg`）
- 不确定时留空让系统自动推断
- 同一个素材只选一个最贴切的分类

### 8.3 元数据填写

视频素材尽量填写完整：
```json
{
  "duration": 30,     // 方便估算时长
  "width": 3840,      // 方便筛选分辨率
  "height": 2160,
  "codec": "H.264",   // 方便判断兼容性
  "fileSize": 524288000  // 方便评估传输时间
}
```

### 8.4 来源标注

清晰标注来源，方便追溯和管理：

```json
{
  "sourceType": "ai_generated",   // AI生成 / 手动上传 / SDK推送 / 网页抓取
  "sourceName": "豆包AI对话",
  "aiPrompt": "生成一段4K航拍城市夜景视频"  // AI生成时保留原始prompt
}
```

### 8.5 安全建议

1. **生产环境务必修改默认密钥**
2. 使用 HTTPS 传输
3. 不要在前端代码中暴露 API 密钥
4. 定期轮换密钥

---

## 附录：全部 API 速查表

| 操作 | 知识 | 设备 | 素材 |
|------|------|------|------|
| **推送（创建）** | `POST /api/knowledge/sdk/push` | `POST /api/knowledge/sdk/push-equipment` | `POST /api/materials/sdk/push` |
| **查询列表** | `GET /api/knowledge` | `GET /api/knowledge/equipment` | `GET /api/materials` |
| **更新** | `PUT /api/knowledge?id=` | `PUT /api/knowledge/equipment?id=` | `PUT /api/materials?id=` |
| **删除** | `DELETE /api/knowledge?id=` | `DELETE /api/knowledge/equipment?id=` | `DELETE /api/materials?id=` |
| **API 文档** | — | — | `GET /api/materials/sdk/push` |

---

*最后更新：2026-04-12*

# Graph Report - D:\AI\测试deepagent\projects\graphify-corpus\feishu-knowledge  (2026-05-21)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 36 nodes · 45 edges · 8 communities (7 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]

## God Nodes (most connected - your core abstractions)

## Surprising Connections (you probably didn't know these)
- `索尼FX3全画幅电影摄影机` --配备--> `HDMI Type-A接口`  [EXTRACTED]
  索尼FX3规格详解 → 索尼FX3规格详解  _Bridges community 0 → community 6_
- `索尼FX3全画幅电影摄影机` --配备--> `XLR音频手柄`  [EXTRACTED]
  索尼FX3规格详解 → 索尼FX3规格详解  _Bridges community 0 → community 4_
- `索尼FX3全画幅电影摄影机` --兼容--> `TriCaster导播台`  [EXTRACTED]
  索尼FX3规格详解 → NDI协议文档  _Bridges community 0 → community 2_
- `索尼FX3全画幅电影摄影机` --通过HDMI输出可接SRT编码器--> `SRT安全可靠传输协议`  [EXTRACTED]
  索尼FX3规格详解 → SRT协议文档  _Bridges community 0 → community 3_
- `HDMI Type-A接口` --输出到NDI编码器--> `NDI网络设备接口协议`  [EXTRACTED]
  索尼FX3规格详解 → NDI协议文档  _Bridges community 6 → community 2_

## Communities (8 total, 1 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.25
Nodes (8): BIONZ XR处理器, CFexpress Type A/SD卡槽, E卡口, Exmor R CMOS背照式影像传感器, OBS工作室, S-Cinetone色彩配置, 索尼FX3全画幅电影摄影机, vMix导播软件

### Community 1 - "Community 1"
Cohesion: 0.33
Nodes (6): GStreamer Element元素, FFmpeg 8.1开发框架, GStreamer 1.28框架, libavcodec编解码库, libavformat封装库, GStreamer Pipeline流水线

### Community 2 - "Community 2"
Cohesion: 0.33
Nodes (6): NDI网络设备接口协议, NDI High Bandwidth, NDI|HX, NDI|HX2, NDI|HX3, TriCaster导播台

### Community 3 - "Community 3"
Cohesion: 0.33
Nodes (6): SRT安全可靠传输协议, SRT Caller模式, SRT Listener模式, SRT Rendezvous模式, VLC播放器, Wireshark网络协议分析器

### Community 4 - "Community 4"
Cohesion: 0.67
Nodes (3): AES/EBU数字音频标准, GY/T 373-2023高性能传声器标准, XLR音频手柄

### Community 5 - "Community 5"
Cohesion: 0.67
Nodes (3): AVS2 4K编码器标准, GY/T 425-2025广播级超高清摄像机标准, SDI接口

### Community 6 - "Community 6"
Cohesion: 0.67
Nodes (3): 编码器设备, HDMI Type-A接口, USB-C接口

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Not enough signal to generate questions. This usually means the corpus has no AMBIGUOUS edges, no bridge nodes, no INFERRED relationships, and all communities are tightly cohesive. Add more files or run with --mode deep to extract richer edges._
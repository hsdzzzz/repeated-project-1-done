# SRT安全可靠传输协议：设备规范/组网模式/运维标准/开发API

领域: 网络
状态: 已发布
来源: 行业标准

## 概述

SRT（Secure Reliable Transport）由Haivision开发，UDP开源传输协议（MPL 2.0）。

## 设备规范

支持以下设备和软件：
- 编码器/解码器
- FFmpeg (libSRT)
- GStreamer (srtsrc-srtsink)
- VLC
- Wireshark插件

## 组网模式

- **Caller（主动推）**: 主动发起连接推送流
- **Listener（监听收）**: 被动监听接收流
- **Rendezvous（NAT穿透）**: 双向同时发起，NAT穿透

## 运维指标

- RTT < 30ms: 优质链路
- 丢包 ≤ 10%: ARQ可完全恢复
- 延迟配置: 60-500ms（公网）

## API核心流程

srt_startup → srt_create_socket → srt_bind/srt_connect → srt_send/srt_recv → srt_close → srt_cleanup

## 与其他协议的关联

- SRT与NDI对比: SRT更适合长距离公网传输，NDI适合局域网低延迟
- SRT可与FFmpeg集成: ffmpeg -i input -f mpegts srt://host:4200
- SRT可与编码器配合: 支持从摄影机HDMI/SDI输出到编码器再走SRT

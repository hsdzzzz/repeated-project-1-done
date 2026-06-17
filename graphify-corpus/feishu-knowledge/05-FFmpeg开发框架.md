# FFmpeg 8.1开发框架：协议集成/SDK API/运维调试

领域: 网络
状态: 已发布
来源: 厂商文档

## 概述

FFmpeg 8.1（2026-03）跨平台音视频处理框架。

## 组件库

- **libavcodec**: 500+编解码器
- **libavformat**: 封装/mux-demux
- **libswscale**: 色彩转换缩放
- **libswresample**: 音频重采样混音
- **libavfilter**: 图式滤镜编辑
- **libavdevice**: 特殊设备

## 命令行工具

- **ffmpeg**: 转码处理
- **ffplay**: 播放
- **ffprobe**: 探测流信息
- **ffmpeg-server**: 流媒体服务

## SRT集成

```
ffmpeg -i input -f mpegts srt://host:4200
```
需编译时加 --enable-libsrt

## NDI集成

通过NDI插件支持输入输出

## 运维调试

- ffprobe分析流信息: ffprobe -v quiet -print_format json -show_streams input.mp4
- ffmpeg查看编解码器: ffmpeg -codecs | grep srt

## 与其他工具的关联

- FFmpeg可调用NDI SDK作为输入源
- FFmpeg可输出到SRT协议
- FFmpeg可与GStreamer互补: FFmpeg侧重转码，GStreamer侧重pipeline流处理

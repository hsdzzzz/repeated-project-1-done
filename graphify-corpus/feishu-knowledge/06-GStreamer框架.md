# GStreamer 1.28框架：Pipeline架构/协议集成/SDK开发

领域: 网络
状态: 已发布
来源: 厂商文档

## 概述

GStreamer 1.28，基于Pipeline流水线的多媒体框架。

## 核心概念

- **Element（元素）**: Source（源）/ Filter（处理）/ Sink（消费）
- **Pad**: src（输出端）/ sink（输入端）
- **Pipeline（流水线）**: 顶层容器
- **Bin**: 分组子容器

## 命令行gst-launch

格式: 元素!元素!元素

示例: filesrc location=x.mp4!decodebin!autovideosink

## 常用元素

### 输入
- filesrc, rtspsrc, srtsrc, ndisrc

### 处理
- decodebin, x264enc, videoconvert

### 输出
- autovideosink, rtmpsink

## 协议集成

- **RTSP**: 通过rtspsrc接收
- **SRT**: 通过srtsrc/srtsink发送
- **NDI**: 通过ndisrc/ndisink收发
- **RTMP**: 通过rtmpsink推流

## SDK开发

支持C/C++/Python/Rust绑定

## 与FFmpeg的关联

- GStreamer侧重Pipeline流式处理，FFmpeg侧重文件转码
- 可互补使用: GStreamer做流接收处理，FFmpeg做转码封装
- 两者都支持SRT/NDI/RTSP等协议

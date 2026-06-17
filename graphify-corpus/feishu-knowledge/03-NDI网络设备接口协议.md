# NDI网络设备接口协议：版本体系/SDK开发/组网规范/运维要点

领域: 网络
状态: 已发布
来源: 行业标准

## 概述

NDI（Network Device Interface）由NewTek/Vizrt开发，IP视频音频传输开放标准。

## 版本体系

- **NDI High Bandwidth (SpeedHQ轻压)**: ~150Mbps/1080p60，制作域首选
- **NDI|HX**: H.264/H.265压缩，~15Mbps，远程/移动首选
- **NDI|HX2**: 改进压缩效率
- **NDI|HX3**: 最新版本，更高质量压缩

## 设备支持

- 摄像机（索尼、松下、Blackmagic等带NDI输出）
- 编码棒（NewTek encoding）
- TriCaster导播台
- vMix
- OBS（通过NDI插件）
- Adobe Premiere
- iOS/Android
- Raspberry Pi

## 组网规范

- **mDNS自动发现**: 局域网内默认方式，无需配置IP
- **Discovery Server**: 跨子网/企业级，NDI 6+支持
- **带宽**: 建议千兆网络，1080p60约150Mbps

## SDK

标准SDK免费；高级SDK需要授权许可

## 与其他协议关联

- NDI与SRT: NDI适合局域网，SRT适合公网，可级联使用
- NDI与HDMI/SDI: 通过NDI编码器转换（BirdDog、AJA等）
- NDI与RTMP: NDI不直接兼容RTMP，需转码

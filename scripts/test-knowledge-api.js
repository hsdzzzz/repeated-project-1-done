#!/usr/bin/env node

/**
 * 知识库API快速测试脚本
 * 使用方法：node scripts/test-knowledge-api.js
 */

const fetch = require('node-fetch');

// 配置 - 请修改这里
const CONFIG = {
  baseUrl: 'http://localhost:5000/api/knowledge/sdk',
  apiKey: 'your-api-key-here', // 请替换为你的实际API密钥
  sourceName: 'API测试脚本',
  autoApprove: true,
};

console.log('='.repeat(60));
console.log('📚 知识库 API 快速测试');
console.log('='.repeat(60));
console.log('');

// 测试数据
const TEST_KNOWLEDGE = [
  {
    title: '4K 摄像机快速入门指南',
    content: `# 4K 摄像机快速入门指南

## 基本操作
1. 打开电源开关
2. 检查电池电量
3. 插入SD卡
4. 调整拍摄参数

## 常用设置
- 分辨率：4K (3840x2160)
- 帧率：30fps 或 60fps
- 白平衡：自动或手动
- 曝光：自动或手动

## 注意事项
- 避免直接对着强光
- 定期清洁镜头
- 备份重要素材`,
    category: '摄像机',
    tags: ['4K', '摄像机', '入门指南', '操作教程'],
    sourceType: 'manual',
    priority: 1,
  },
  {
    title: '直播系统连接方法',
    content: `## 直播系统连接方法

### 设备连接顺序
1. 摄像机 → 切换台
2. 切换台 → 编码器
3. 编码器 → 网络
4. 网络 → 直播平台

### 信号流程
摄像机 → SDI/HDMI → 切换台 → 调音台 → 编码器 → RTMP流 → 平台

### 注意事项
- 先连接设备，再开启电源
- 确保所有线缆正常
- 测试信号质量`,
    category: '直播系统',
    tags: ['直播', '连接', '系统', '教程'],
    sourceType: 'api',
    priority: 2,
  },
];

const TEST_EQUIPMENT = [
  {
    name: 'Ultra HD 4K 专业摄像机',
    brand: 'Sony',
    model: 'FX30',
    category: '摄像机',
    subCategory: '专业摄像机',
    specs: {
      传感器: 'Super 35 CMOS',
      分辨率: '4K (3840x2160)',
      最高帧率: '120fps',
      录制格式: 'XAVC S',
      接口: ['HDMI 2.1', 'SDI', 'USB-C'],
      镜头卡口: 'E-mount',
      重量: '约 680g',
    },
    description: '专业级 4K 摄像机，适用于电影制作、纪录片和直播场景',
    features: '高动态范围(HDR)、优秀低光性能、内置ND滤镜、5轴防抖',
    applicationScenarios: '电影制作、纪录片拍摄、高端直播、企业宣传',
    sourceType: 'api',
    priority: 2,
  },
  {
    name: '多格式视频切换台',
    brand: 'Blackmagic Design',
    model: 'ATEM Mini Pro',
    category: '切换台',
    subCategory: '便携式切换台',
    specs: {
      输入接口: '4 x HDMI',
      输出接口: '2 x HDMI',
      流媒体: 'RTMP直接推流',
      录制: 'U盘录制',
      控制: 'USB控制',
      多画面: '支持',
      音频输入: '3.5mm',
    },
    description: '便携式多机位切换台，支持4路HDMI输入，内置流媒体功能',
    features: '多画面监看、实时特效、音频混音、USB录制',
    applicationScenarios: '小型直播、教育培训、企业会议、网络直播',
    sourceType: 'api',
    priority: 1,
  },
];

// 辅助函数
async function request(endpoint, data) {
  console.log(`📍 请求: ${endpoint}`);
  
  try {
    const response = await fetch(`${CONFIG.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CONFIG.apiKey,
      },
      body: JSON.stringify({
        apiKey: CONFIG.apiKey,
        sourceName: CONFIG.sourceName,
        autoApprove: CONFIG.autoApprove,
        ...data,
      }),
    });

    const result = await response.json();
    
    if (response.ok) {
      console.log('✅ 成功!');
      console.log('   结果:', JSON.stringify(result, null, 2));
    } else {
      console.log('❌ 失败!');
      console.log('   状态码:', response.status);
      console.log('   错误:', result);
    }
    
    console.log('');
    return result;
  } catch (error) {
    console.log('❌ 请求失败:', error.message);
    console.log('');
    return null;
  }
}

// 主函数
async function main() {
  console.log('📋 配置信息:');
  console.log('   Base URL:', CONFIG.baseUrl);
  console.log('   API Key:', CONFIG.apiKey === 'your-api-key-here' ? '⚠️ 请修改API密钥!' : '✅ 已配置');
  console.log('   Source Name:', CONFIG.sourceName);
  console.log('   Auto Approve:', CONFIG.autoApprove);
  console.log('');

  if (CONFIG.apiKey === 'your-api-key-here') {
    console.log('⚠️  请先编辑此文件，修改 CONFIG.apiKey 为你的实际API密钥!');
    console.log('');
    console.log('📖 快速开始步骤:');
    console.log('1. 在项目 .env 文件中添加: KNOWLEDGE_API_KEY=你的密钥');
    console.log('2. 修改此文件中的 CONFIG.apiKey');
    console.log('3. 运行: node scripts/test-knowledge-api.js');
    console.log('');
    return;
  }

  console.log('🧪 开始测试...');
  console.log('');

  // 测试1: 推送知识
  console.log('='.repeat(60));
  console.log('测试 1: 推送知识');
  console.log('='.repeat(60));
  await request('/push', { items: TEST_KNOWLEDGE });

  // 测试2: 推送设备规格
  console.log('='.repeat(60));
  console.log('测试 2: 推送设备规格');
  console.log('='.repeat(60));
  await request('/push-equipment', { items: TEST_EQUIPMENT });

  console.log('='.repeat(60));
  console.log('🎉 测试完成!');
  console.log('='.repeat(60));
  console.log('');
  console.log('📝 提示:');
  console.log('- 检查数据库，确认数据已插入');
  console.log('- 访问知识库页面，查看新添加的内容');
  console.log('');
}

// 运行
main().catch(console.error);

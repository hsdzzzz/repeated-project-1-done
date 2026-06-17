import { NextRequest, NextResponse } from 'next/server';
import { queryKnowledge, type FeishuKnowledge } from '@/lib/feishu-knowledge';

function buildKnowledgeContext(items: FeishuKnowledge[]): string {
  if (items.length === 0) {
    return '【飞书知识库】暂无知识条目\n\n请通过飞书知识库添加知识。';
  }

  const knowledgeList = items.map(item => {
    const domain = item.domain || '通用';
    return `【${item.title}】领域:${domain} | 状态:${item.status}\n${item.content.substring(0, 300)}${item.content.length > 300 ? '...' : ''}`;
  }).join('\n\n');

  return `【飞书知识库】共 ${items.length} 条知识\n\n${knowledgeList}`;
}

function detectKnowledgeIntent(query: string): { intent: string; keywords: string[]; domain?: string } {
  const lowerQuery = query.toLowerCase();
  
  const domainPatterns = [
    { pattern: /rtsp|rtmp|hls|推流|拉流|流媒体/, domain: '流媒体' },
    { pattern: /sdi|hdmi|接口|接口类型|线缆/, domain: '接口' },
    { pattern: /编码|encod|解码|decod|codec/, domain: '编解码' },
    { pattern: /网络|ip|子网掩码|网关|dns/, domain: '网络' },
    { pattern: /交换机|switch|vlan|端口/, domain: '网络设备' },
    { pattern: /摄像机|camera|摄像|镜头/, domain: '摄像机' },
    { pattern: /混音|调音|audio|音量/, domain: '音频' },
    { pattern: /协议|标准|规范|rfc|spec/, domain: '协议' },
    { pattern: /配置|setup|安装|部署/, domain: '配置' },
    { pattern: /故障|排查|解决|error|问题/, domain: '故障排查' },
  ];

  let matchedDomain: string | undefined;
  for (const { pattern, domain } of domainPatterns) {
    if (pattern.test(lowerQuery)) {
      matchedDomain = domain;
      break;
    }
  }

  const keywordPatterns = [
    { pattern: /怎么|如何|方法|步骤/, keywords: ['操作指南'] },
    { pattern: /是什么|定义|概念|解释/, keywords: ['概念解释'] },
    { pattern: /为什么|原因|原理/, keywords: ['原理分析'] },
    { pattern: /哪个|比较|区别|差异/, keywords: ['对比分析'] },
    { pattern: /配置|设置|参数/, keywords: ['配置参数'] },
    { pattern: /协议|标准|rfc/, keywords: ['协议标准'] },
    { pattern: /最佳|推荐|实践/, keywords: ['最佳实践'] },
  ];

  const matchedKeywords: string[] = [];
  for (const { pattern, keywords } of keywordPatterns) {
    if (pattern.test(lowerQuery)) {
      matchedKeywords.push(...keywords);
    }
  }

  const intentPatterns = [
    { pattern: /怎么|如何|教程|步骤|指南/, intent: 'tutorial' },
    { pattern: /是什么|定义|概念|解释|什么意思/, intent: 'definition' },
    { pattern: /为什么|原因|原理/, intent: 'explanation' },
    { pattern: /哪个|比较|区别|哪个好/, intent: 'comparison' },
    { pattern: /配置|设置|参数|怎么配/, intent: 'configuration' },
    { pattern: /故障|排查|解决|问题|报错/, intent: 'troubleshooting' },
    { pattern: /搜索|查找|有没有/, intent: 'search' },
  ];

  let intent = 'general';
  for (const { pattern, intent: i } of intentPatterns) {
    if (pattern.test(lowerQuery)) {
      intent = i;
      break;
    }
  }

  return { 
    intent, 
    keywords: [...new Set(matchedKeywords)],
    domain: matchedDomain
  };
}

function generateKnowledgeResponse(intent: string, keywords: string[], domain: string | undefined, knowledge: FeishuKnowledge[]): string {
  const filteredKnowledge = domain 
    ? knowledge.filter(k => k.domain === domain)
    : knowledge;

  if (filteredKnowledge.length > 0) {
    let response = '';

    if (intent === 'tutorial') {
      response = `根据您的需求，以下是操作指南：\n\n`;
      for (const item of filteredKnowledge.slice(0, 3)) {
        response += `【${item.title}】\n${item.content.substring(0, 500)}\n\n`;
      }
      return response;
    }

    if (intent === 'definition') {
      const definitions = filteredKnowledge.filter(k => 
        k.content.includes('是') || k.content.includes('指') || k.title.includes('概念')
      );
      if (definitions.length > 0) {
        response = `以下是相关概念解释：\n\n`;
        for (const item of definitions.slice(0, 3)) {
          response += `【${item.title}】\n${item.content.substring(0, 300)}\n\n`;
        }
        return response;
      }
    }

    if (intent === 'troubleshooting') {
      response = `以下是故障排查相关知识：\n\n`;
      for (const item of filteredKnowledge.slice(0, 3)) {
        response += `【${item.title}】\n${item.content.substring(0, 400)}\n\n`;
      }
      return response;
    }

    response = `找到 ${filteredKnowledge.length} 条相关知识：\n\n`;
    for (const item of filteredKnowledge.slice(0, 5)) {
      response += `【${item.title}】${item.domain ? ` [${item.domain}]` : ''}\n${item.content.substring(0, 200)}...\n\n`;
    }
    return response;
  }

  if (domain) {
    return `知识库中暂无"${domain}"领域的相关内容。\n\n您可以：\n1. 扩展搜索关键词\n2. 在知识库中添加相关知识\n3. 描述您的具体问题，我来帮您分析`;
  }

  switch (intent) {
    case 'tutorial':
      return `请告诉我您想了解的操作，例如：\n• 如何配置编码器？\n• RTSP 推流步骤是什么？\n• 设备怎么连接？`;
    
    case 'definition':
      return `请告诉我您想了解的概念，例如：\n• 什么是 RTMP 协议？\n• NDI 是什么意思？\n• 矩阵切换器是什么？`;
    
    case 'explanation':
      return `请告诉我您想了解原理的问题，例如：\n• 为什么需要编码？\n• CDN 的工作原理是什么？\n• 为什么要用矩阵？`;
    
    case 'comparison':
      return `请告诉我您想对比的内容，例如：\n• RTMP 和 HLS 有什么区别？\n• SDI 和 HDMI 哪个好？\n• 软编码和硬编码的差异？`;
    
    case 'configuration':
      return `请告诉我您想配置的内容，例如：\n• 编码器参数怎么设置？\n• 交换机组网怎么配？\n• 交换机 VLAN 如何划分？`;
    
    case 'troubleshooting':
      return `请描述您遇到的问题，例如：\n• 画面卡顿怎么排查？\n• 推流失败怎么办？\n• 设备连接异常？`;
    
    default:
      return `知识库助手可以帮您：\n• 搜索技术知识\n• 提供操作指南\n• 解释专业概念\n• 故障排查指导\n\n请告诉我您的疑问！`;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, domain } = body;

    if (!query) {
      return NextResponse.json({ error: 'query is required' }, { status: 400 });
    }

    let knowledge: FeishuKnowledge[] = [];

    try {
      knowledge = await queryKnowledge({ keyword: query }, 20);
    } catch (e) {
      console.error('Query knowledge error:', e);
      knowledge = [];
    }

    const context = buildKnowledgeContext(knowledge);
    const { intent, keywords, domain: detectedDomain } = detectKnowledgeIntent(query);

    if (knowledge.length > 0) {
      const response = generateKnowledgeResponse(intent, keywords, detectedDomain || domain, knowledge);
      return NextResponse.json({
        success: true,
        data: {
          content: response,
          intent,
          domain: detectedDomain || domain,
          knowledgeCount: knowledge.length,
        }
      });
    }

    const systemPrompt = `你是专业的多媒体技术知识库助手，可以回答关于：
- 流媒体协议（RTSP、RTMP、HLS、SRT等）
- 音视频设备（摄像机、编码器、解码器、矩阵等）
- 网络技术（交换机、路由器、IP配置等）
- 接口类型（SDI、HDMI、NDI、Dante等）
- 编解码技术
- 故障排查

请用简洁专业的语言回答，突出关键信息。`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(`${process.env.DEEPAGENT_BASE_URL || 'https://api.minimax.io'}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.DEEPAGENT_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.DEEPAGENT_MODEL || 'MiniMax-Text-01',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: query }
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const fallback = generateKnowledgeResponse(intent, keywords, detectedDomain || domain, []);
        return NextResponse.json({
          success: true,
          data: {
            content: fallback,
            intent,
            knowledgeCount: 0,
          }
        });
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || generateKnowledgeResponse(intent, keywords, detectedDomain || domain, []);

      return NextResponse.json({
        success: true,
        data: {
          content,
          intent,
          domain: detectedDomain || domain,
          knowledgeCount: 0,
        }
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      console.error('Fetch error:', fetchError);
      const fallback = generateKnowledgeResponse(intent, keywords, detectedDomain || domain, []);
      return NextResponse.json({
        success: true,
        data: {
          content: fallback,
          intent,
          knowledgeCount: 0,
        }
      });
    }
  } catch (error) {
    console.error('Knowledge AI assistant error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { queryDevices } from '@/lib/feishu-device';
import { parseAILinkageOutput } from '@/lib/llm/linkage-parser-client';
import { exportLinkage } from '@/lib/linkage-exporter';

interface Zone {
  id: number;
  name: string;
  selected_types: string[];
  fixedDeviceIds?: number[];
  type: 'fixed' | 'temporary';
}

async function getZones(): Promise<Zone[]> {
  try {
    const { promises: fs } = await import('fs');
    const path = await import('path');
    const data = await fs.readFile(path.join(process.cwd(), 'data', 'zones.json'), 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function buildDeviceContext(devices: any[], zones: Zone[]): string {
  if (devices.length === 0) {
    return '【设备库】暂无设备数据\n\n请通过飞书设备库添加设备。';
  }

  const deviceList = devices.map(d => {
    const inputs = d.entry_protocol || '-';
    const outputs = d.exit_protocol || '-';
    return `【${d.name}】类型:${d.type} | 状态:${d.status} | 型号:${d.model || '无'} | 位置:${d.location || '无'} | 入口:${inputs} | 出口:${outputs}`;
  }).join('\n');

  const zoneList = zones.map(z => {
    return `【${z.name}】性质:${z.type === 'fixed' ? '固定建设' : '临时搭建'} | 设备类型:${z.selected_types?.join(', ') || '无'}`;
  }).join('\n');

  return `【飞书设备库】共 ${devices.length} 台设备\n${deviceList}\n\n【分区】\n${zoneList}`;
}

function detectDeviceIntent(query: string): { intent: string; devices?: string[]; types?: string[] } {
  const lowerQuery = query.toLowerCase();
  
  const typePatterns = [
    { pattern: /摄像|camera|cam/, types: ['摄像机', '摄像头'] },
    { pattern: /编码|encod/, types: ['编码器'] },
    { pattern: /解码|decod/, types: ['解码器'] },
    { pattern: /交换机|switch/, types: ['交换机'] },
    { pattern: /路由|router/, types: ['路由器'] },
    { pattern: /显示|大屏|display|screen/, types: ['显示屏', '显示器'] },
    { pattern: /音响|音箱|speaker/, types: ['音响'] },
    { pattern: /话筒|麦克|mic/, types: ['话筒', '麦克风'] },
    { pattern: /矩阵|matrix/, types: ['矩阵'] },
    { pattern: /录播|nvr|recorder/, types: ['录播', 'NVR'] },
  ];

  const matchedTypes: string[] = [];
  for (const { pattern, types } of typePatterns) {
    if (pattern.test(lowerQuery)) {
      matchedTypes.push(...types);
    }
  }

  const actionPatterns = [
    { pattern: /推荐|选型|选哪个|用什么/, intent: 'recommend' },
    { pattern: /配置|怎么配|如何连|怎么连/, intent: 'configure' },
    { pattern: /故障|问题|报错|解决/, intent: 'troubleshoot' },
    { pattern: /对比|比较|区别|哪个好/, intent: 'compare' },
    { pattern: /数量|多少台|几台|需要几个/, intent: 'count' },
  ];

  let intent = 'query';
  for (const { pattern, intent: act } of actionPatterns) {
    if (pattern.test(lowerQuery)) {
      intent = act;
      break;
    }
  }

  return { intent, types: matchedTypes.length > 0 ? [...new Set(matchedTypes)] : undefined };
}

function generateDeviceRecommendation(intent: string, types: string[] | undefined, devices: any[]): string {
  if (types && types.length > 0) {
    const filteredDevices = devices.filter(d => types.some(t => d.type.includes(t) || t.includes(d.type)));
    
    if (filteredDevices.length > 0) {
      const grouped = types.map(t => ({
        type: t,
        devices: filteredDevices.filter(d => d.type.includes(t) || t.includes(d.type))
      })).filter(g => g.devices.length > 0);

      let response = `根据您的需求，推荐以下设备：\n\n`;
      
      for (const group of grouped) {
        response += `【${group.type}】\n`;
        for (const device of group.devices) {
          response += `• ${device.name} - ${device.status} - 库存${device.quantity}台\n`;
        }
        response += '\n';
      }
      
      return response;
    } else {
      return `设备库中暂无${types.join('、')}类型的设备。\n\n您可以：\n1. 在设备库中添加新设备\n2. 描述您的具体需求，我来帮您推荐替代方案`;
    }
  }

  switch (intent) {
    case 'recommend':
      return `请告诉我您的具体需求，例如：\n• 需要什么类型的设备？（摄像机、编码器、交换机等）\n• 用于什么场景？（直播、会议、监控等）\n• 需要多少台设备？`;
    
    case 'configure':
      return `请描述您的配置需求，例如：\n• 您有哪些设备？\n• 需要实现什么功能？\n• 设备之间的连接关系？`;
    
    case 'troubleshoot':
      return `请描述您遇到的问题，例如：\n• 哪个设备出现问题？\n• 具体的错误信息是什么？\n• 故障现象描述？`;
    
    case 'compare':
      return `请告诉我您想对比的设备或方案，我可以帮您分析：\n• 功能差异\n• 性能对比\n• 适用场景`;
    
    case 'count':
      return `请告诉我您的场景需求，例如：\n• 多少个机位？\n• 需要什么质量的画面？\n• 是否需要录播？`;
    
    default:
      return `设备库助手可以帮您：\n• 推荐合适的设备\n• 提供配置建议\n• 故障排查指导\n• 设备对比分析\n\n请告诉我您的需求！`;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query, messages } = body;

    if (!query && !messages) {
      return NextResponse.json({ error: 'query or messages is required' }, { status: 400 });
    }

    const devices = await queryDevices();
    const zones = await getZones();
    const context = buildDeviceContext(devices, zones);

    const conversationHistory = messages?.slice(-6).map((m: any) => 
      `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`
    ).join('\n') || '';

    const systemPrompt = `你是专业的多媒体设备库助手，基于以下设备库数据回答用户问题。

${context}

回复要求：
1. 根据设备库数据提供准确的推荐和配置建议
2. 如设备库中没有匹配设备，明确告知用户并提供替代建议
3. 回答简洁专业，突出关键信息
4. 涉及配置连接时，给出具体方案`;

    const userMessage = conversationHistory 
      ? `${conversationHistory}\n\n用户: ${query}`
      : `用户: ${query}`;

    const { intent, types } = detectDeviceIntent(query);

    if (intent === 'recommend' || intent === 'query' || (types && types.length > 0)) {
      const response = generateDeviceRecommendation(intent, types, devices);
      return NextResponse.json({
        success: true,
        data: {
          content: response,
          intent,
          suggestedTypes: types,
          deviceCount: devices.length,
          zoneCount: zones.length,
        }
      });
    }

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
            { role: 'user', content: userMessage }
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('DeepSeek API error:', response.status, errorText);
        const fallback = generateDeviceRecommendation(intent, types, devices);
        return NextResponse.json({
          success: true,
          data: {
            content: fallback,
            intent,
            deviceCount: devices.length,
            zoneCount: zones.length,
          }
        });
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || generateDeviceRecommendation(intent, types, devices);

      // 检测是否为链路方案，尝试解析并导出三种格式
      let diagrams: Record<string, string> | null = null;
      try {
        const parsed = parseAILinkageOutput(content);
        if (parsed.nodes.length >= 2) {
          const linkageName = `链路方案_${Date.now()}`;
          const exported = exportLinkage(parsed.nodes, parsed.connections, linkageName);
          diagrams = {
            mermaid: exported.mermaid,
            plantuml: exported.plantuml,
          };
          console.log(`[linkage-export] 检测到链路，导出成功: ${parsed.nodes.length} 节点, ${parsed.connections.length} 连接`);
        }
      } catch (e) {
        console.error('[linkage-export] 导出失败:', e);
      }

      return NextResponse.json({
        success: true,
        data: {
          content,
          intent,
          deviceCount: devices.length,
          zoneCount: zones.length,
          diagrams,  // 包含三种格式的链路图代码
        }
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      console.error('Fetch error:', fetchError);
      const fallback = generateDeviceRecommendation(intent, types, devices);
      return NextResponse.json({
        success: true,
        data: {
          content: fallback,
          intent,
          deviceCount: devices.length,
          zoneCount: zones.length,
        }
      });
    }
  } catch (error) {
    console.error('Device AI assistant error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

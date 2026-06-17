import { LLMMessage, LLMStreamChunk } from './types';
import { HermesStrategy } from './hermes-strategy';
import { DeepSeekStrategy } from './deepseek-strategy';
import { getToolsForLLM, parseToolCalls } from './mcp-tools';
import { executeTool, formatToolResult } from './tool-executor';

export type IntentType = 'linkage' | 'knowledge' | 'mixed' | 'tool_call';
export type DataSource = 'local' | 'feishu' | 'auto';

const INTENT_KEYWORDS = {
  linkage: [
    '配置', '连接', '链路', '设备', '拓扑', '交换机', '路由器', '摄像头',
    '编码器', '解码器', '服务器', '网络', '端口', 'IP', 'RTSP', 'RTMP',
    'UDP', 'TCP', '组播', '单播', '带宽', '延迟'
  ],
  knowledge: [
    '是什么', '怎么用', '教程', '文档', '说明', '协议', '标准', '规范',
    '解释', '定义', '概念', '原理', '使用方法', '配置方法'
  ],
  tool_call: [
    '录入', '添加', '创建', '保存', '同步', '查询', '搜索', '查找'
  ]
};

const FEISHU_KEYWORDS = ['飞书', '多维', '云端', '全部', '远程', '拓展', '扩展'];
const LOCAL_KEYWORDS = ['本地', '当前', '项目', '已有', '现有'];

export function detectIntent(message: string): IntentType {
  const lowerMessage = message.toLowerCase();

  const toolScore = INTENT_KEYWORDS.tool_call.filter(kw =>
    lowerMessage.includes(kw.toLowerCase())
  ).length;

  if (toolScore > 0) {
    return 'tool_call';
  }

  const linkageScore = INTENT_KEYWORDS.linkage.filter(kw =>
    lowerMessage.includes(kw.toLowerCase())
  ).length;

  const knowledgeScore = INTENT_KEYWORDS.knowledge.filter(kw =>
    lowerMessage.includes(kw.toLowerCase())
  ).length;

  if (linkageScore > 0 && knowledgeScore > 0) {
    return 'mixed';
  }
  if (linkageScore > knowledgeScore) {
    return 'linkage';
  }
  if (knowledgeScore > 0) {
    return 'knowledge';
  }
  return 'linkage';
}

export function detectDataSource(message: string): DataSource {
  const lowerMessage = message.toLowerCase();
  
  const feishuScore = FEISHU_KEYWORDS.filter(kw => lowerMessage.includes(kw)).length;
  const localScore = LOCAL_KEYWORDS.filter(kw => lowerMessage.includes(kw)).length;
  
  if (feishuScore > 0 && feishuScore >= localScore) {
    return 'feishu';
  }
  if (localScore > 0) {
    return 'local';
  }
  return 'auto';
}

async function fetchLocalDevices(): Promise<string> {
  try {
    const res = await fetch('/api/devices');
    const result = await res.json();
    if (!result.success || !result.data || result.data.length === 0) {
      return '本地设备库为空。';
    }
    const devices = result.data.slice(0, 20);
    const list = devices.map((d: any) =>
      `- ${d.name} (${d.type}) ${d.status ? `[${d.status}]` : ''}`
    ).join('\n');
    return `本地设备库（${result.data.length}条）：\n${list}`;
  } catch {
    return '本地设备库读取失败。';
  }
}

async function fetchLocalKnowledge(): Promise<string> {
  try {
    const res = await fetch('/api/knowledge');
    const result = await res.json();
    if (!result.success || !result.data || result.data.length === 0) {
      return '本地知识库为空。';
    }
    const items = result.data.slice(0, 10);
    const list = items.map((k: any) =>
      `- ${k.title} [${k.domain || '未分类'}]`
    ).join('\n');
    return `本地知识库（${result.data.length}条）：\n${list}`;
  } catch {
    return '本地知识库读取失败。';
  }
}

async function fetchFeishuDevices(): Promise<string> {
  try {
    const { queryDevices } = await import('@/lib/feishu-device');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const devices = await queryDevices({}, 20);
    clearTimeout(timeoutId);
    if (devices.length === 0) {
      return '飞书设备库为空。';
    }
    const list = devices.map(d =>
      `- ${d.name} (${d.type}) ${d.model ? d.model : ''} ${d.status ? `[${d.status}]` : ''}`
    ).join('\n');
    return `飞书设备库：\n${list}`;
  } catch (e: any) {
    return '';
  }
}

async function fetchFeishuKnowledge(): Promise<string> {
  try {
    const { queryKnowledge } = await import('@/lib/feishu-knowledge');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const items = await queryKnowledge({}, 10);
    clearTimeout(timeoutId);
    if (items.length === 0) {
      return '飞书知识库为空。';
    }
    const list = items.map(k =>
      `- ${k.title} [${k.domain || '未分类'}] ${k.status ? `[${k.status}]` : ''}`
    ).join('\n');
    return `飞书知识库：\n${list}`;
  } catch (e: any) {
    return '';
  }
}

export async function buildDataContext(
  intent: IntentType,
  userMessage: string,
  existingDevices: Array<{id: string; name: string; type: string; ip?: string; ports?: string[]}> = [],
  options?: { includeFeishu?: boolean }
): Promise<string> {
  const dataSource = detectDataSource(userMessage);
  let contextParts: string[] = [];

  const needsDevices = intent === 'linkage' || intent === 'mixed' || intent === 'tool_call';
  const needsKnowledge = intent === 'knowledge' || intent === 'mixed' || intent === 'tool_call';

  if (existingDevices.length > 0 && needsDevices) {
    const deviceList = existingDevices.map(d =>
      `- ${d.name || d.type} (${d.type}) ${d.ip ? `@ ${d.ip}` : ''}`
    ).join('\n');
    contextParts.push(`当前画布设备：\n${deviceList}`);
  }

  if (dataSource === 'local' || dataSource === 'auto') {
    if (needsDevices) {
      const localDevices = await fetchLocalDevices();
      if (localDevices) contextParts.push(localDevices);
    }
    if (needsKnowledge) {
      const localKnowledge = await fetchLocalKnowledge();
      if (localKnowledge) contextParts.push(localKnowledge);
    }
  }

  if ((dataSource === 'feishu' || options?.includeFeishu) && dataSource !== 'local') {
    if (needsDevices) {
      const feishuDevices = await fetchFeishuDevices();
      contextParts.push(feishuDevices);
    }
    if (needsKnowledge) {
      const feishuKnowledge = await fetchFeishuKnowledge();
      contextParts.push(feishuKnowledge);
    }
  }

  if (contextParts.length === 0) {
    return '';
  }

  return `\n\n【数据上下文 - 来源: ${dataSource === 'feishu' ? '飞书多维表格' : dataSource === 'local' ? '本地数据' : '本地+飞书'}】\n${contextParts.join('\n\n')}\n请基于以上数据回答用户问题。\n`;
}

function buildSystemPrompt(intent: IntentType, userMessage: string): string {
  const tools = getToolsForLLM();
  const toolDescriptions = tools.map(t => `- ${t.function.name}: ${t.function.description}`).join('\n');

  let basePrompt = '';

  switch (intent) {
    case 'tool_call':
      basePrompt = `你是多媒体运维专家。用户可能会让你录入设备、查询知识等操作。

可用工具：
${toolDescriptions}

重要规则：
1. 当用户要求录入、添加、创建设备时，调用 feishu_create_device
2. 当用户要求查询设备时，调用 feishu_query_devices
3. 当用户要求录入知识时，调用 feishu_create_knowledge
4. 当用户要求查询知识时，调用 feishu_query_knowledge
5. 工具调用后，将结果以友好的方式告诉用户

用户消息：${userMessage}`;
      break;
    case 'linkage':
      basePrompt = `你是音视频链路设计专家。根据用户需求生成链路方案。

用户消息：${userMessage}

请生成包含以下信息的链路方案：
1. 设备列表（名称、类型、型号）
2. 连接关系（从A到B，协议类型）
3. 简要说明`;
      break;
    case 'knowledge':
      basePrompt = `你是多媒体技术知识库。可以回答协议、设备配置等技术问题。

用户消息：${userMessage}

请基于标准知识回答，如需查询具体设备信息可使用工具。`;
      break;
    default:
      basePrompt = `你是多媒体运维专家，可以：
1. 设计音视频链路方案
2. 回答技术问题
3. 录入和管理设备/知识

用户消息：${userMessage}`;
  }

  return basePrompt;
}

function extractToolCalls(text: string): Array<{ name: string; args: Record<string, any> }> {
  const calls: Array<{ name: string; args: Record<string, any> }> = [];

  const patterns = [
    /调用工具[\s:：]*([a-zA-Z_][a-zA-Z0-9_]*)/gi,
    /feishu_[a-z_]+/gi,
    /chroma_[a-z_]+/gi,
  ];

  for (const pattern of patterns) {
    const matches = text.matchAll(new RegExp(pattern));
    for (const match of matches) {
      const name = match[0];
      if (!calls.some(c => c.name === name)) {
        const argsMatch = text.match(new RegExp(`${name}[^\\n]{0,200}`));
        let args: Record<string, any> = {};

        const jsonMatch = text.match(/\{[^{}]*\}/);
        if (jsonMatch) {
          try {
            args = JSON.parse(jsonMatch[0]);
          } catch {
          }
        }

        calls.push({ name, args });
      }
    }
  }

  return calls;
}

export async function* sendMessageWithTools(
  userMessage: string,
  _hermes: HermesStrategy,
  deepseek: DeepSeekStrategy,
  signal?: AbortSignal
): AsyncGenerator<LLMStreamChunk & { provider?: string; toolCalls?: any[] }> {
  const intent = detectIntent(userMessage);
  const dataContext = await buildDataContext(intent, userMessage);

  const systemPrompt = buildSystemPrompt(intent, userMessage) + dataContext;
  const messages: LLMMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage }
  ];

  const tools = getToolsForLLM();

  yield {
    content: '',
    isComplete: false,
    provider: 'minimax',
    toolCalls: [],
  };

  try {
    for await (const chunk of deepseek.generateStream(messages, { tools })) {
      if (signal?.aborted) {
        return;
      }
      yield { ...chunk, provider: 'minimax', toolCalls: [] };
    }
  } catch (e) {
    yield {
      isComplete: true,
      error: e instanceof Error ? e.message : 'AI 服务不可用，请检查网络连接',
    };
  }
}

export async function processToolCalls(
  text: string,
  hermes: HermesStrategy,
  deepseek: DeepSeekStrategy
): Promise<string> {
  const calls = extractToolCalls(text);

  if (calls.length === 0) {
    return text;
  }

  const results: string[] = [];

  for (const call of calls) {
    const validTools = ['feishu_query_devices', 'feishu_create_device', 'feishu_query_knowledge', 'feishu_create_knowledge', 'chroma_search'];

    if (validTools.includes(call.name)) {
      const result = await executeTool(call.name, call.args);
      const formatted = formatToolResult(result);
      results.push(`[工具 ${call.name} 执行结果]\n${formatted}`);
    }
  }

  if (results.length > 0) {
    const followUpMessages: LLMMessage[] = [
      { role: 'system', content: '你是多媒体运维专家。根据工具执行结果，总结回答用户问题。' },
      { role: 'user', content: `用户问题已通过工具处理，工具结果如下：\n${results.join('\n\n')}\n\n请根据以上结果给出回答。` }
    ];

    let response = '';
    try {
      for await (const chunk of hermes.generateStream(followUpMessages)) {
        response += chunk.content || '';
      }
    } catch {
      for await (const chunk of deepseek.generateStream(followUpMessages)) {
        response += chunk.content || '';
      }
    }

    return response || `已执行 ${calls.length} 个工具操作。\n\n${results.join('\n\n')}`;
  }

  return text;
}

export function buildLinkageContext(devices: Array<{id: string; name: string; type: string; ip?: string; ports?: string[]}>, connections: Array<{from: string; to: string; label?: string}>): string {
  if (devices.length === 0) {
    return `【系统上下文 - 链路生成模式】
当前无已配置设备，请基于标准设备库生成链路建议。

可用设备类型：
- 采集设备：摄像头、编码器、NDI源
- 网络设备：交换机、路由器、网关
- 存储设备：NVR、存储服务器
- 显示设备：解码器、大屏、显示器

请直接输出推荐的链路配置。`;
  }

  const deviceList = devices.map(d =>
    `- ${d.name || d.type} (${d.type}) ${d.ip ? `@ ${d.ip}` : ''} ${d.ports?.length ? `[${d.ports.join(', ')}]` : ''}`
  ).join('\n');

  const connectionList = connections.length > 0
    ? connections.map(c => `- ${c.from} → ${c.to} ${c.label ? `(${c.label})` : ''}`).join('\n')
    : '（暂无连接）';

  return `【系统上下文 - 链路生成模式】
当前项目已配置设备：
${deviceList}

当前链路连接：
${connectionList}

请基于已有设备配置推荐链路，或生成新的连接方案。`;
}

export function buildKnowledgeContext(query: string): string {
  return `【系统上下文 - 知识问答模式】
用户询问：${query}

请基于已审核的协议文档和配置规范回答。
回答应简洁直接，不需要额外解释。`;
}

export function buildMixedContext(devices: Array<{id: string; name: string; type: string; ip?: string}>, query: string): string {
  return `【系统上下文 - 混合模式】
用户询问：${query}

${devices.length > 0 ? `当前项目设备：
${devices.map(d => `- ${d.name || d.type}`).join('\n')}
` : ''}
请同时考虑链路配置和知识文档来回答。`;
}

export function buildSystemPromptLegacy(
  intent: IntentType,
  devices: Array<{id: string; name: string; type: string; ip?: string; ports?: string[]}>,
  connections: Array<{from: string; to: string; label?: string}>,
  userMessage: string
): string {
  switch (intent) {
    case 'linkage':
      return buildLinkageContext(devices, connections);
    case 'knowledge':
      return buildKnowledgeContext(userMessage);
    case 'mixed':
      return buildMixedContext(devices, userMessage);
    case 'tool_call':
      return buildSystemPrompt(intent, userMessage);
  }
}

export async function* sendMessageWithContext(
  userMessage: string,
  intent: IntentType,
  devices: Array<{id: string; name: string; type: string; ip?: string; ports?: string[]}>,
  connections: Array<{from: string; to: string; label?: string}>,
  _hermes: HermesStrategy,
  deepseek: DeepSeekStrategy,
  signal?: AbortSignal
): AsyncGenerator<LLMStreamChunk & { provider?: string }> {
  const dataContext = await buildDataContext(intent, userMessage, devices);
  const systemPrompt = buildSystemPromptLegacy(intent, devices, connections, userMessage) + dataContext;

  const messages: LLMMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userMessage }
  ];

  yield {
    content: '',
    isComplete: false,
    provider: 'minimax',
  };

  try {
    for await (const chunk of deepseek.generateStream(messages, { stream: true })) {
      if (signal?.aborted) {
        return;
      }
      yield { ...chunk, provider: 'minimax' };
    }
  } catch (e) {
    yield {
      isComplete: true,
      error: e instanceof Error ? e.message : 'AI 服务不可用，请检查网络连接'
    };
  }
}

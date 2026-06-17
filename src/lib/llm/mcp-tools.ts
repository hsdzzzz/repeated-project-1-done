export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface ToolCallResult {
  success: boolean;
  data?: any;
  error?: string;
}

export const MCP_TOOLS: ToolDefinition[] = [
  {
    name: 'feishu_query_devices',
    description: '查询飞书设备库中的设备列表。可以按类型、状态、系统等筛选。',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', description: '设备类型，如"编码器"、"解码器"、"显示器"' },
        status: { type: 'string', description: '设备状态，如"正常在用"' },
        system: { type: 'string', description: '所属系统，如"会议室系统"' },
        limit: { type: 'number', description: '返回数量，默认50' },
      },
    },
  },
  {
    name: 'feishu_create_device',
    description: '在飞书设备库中创建设备。',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '设备名称' },
        type: { type: 'string', description: '设备类型' },
        model: { type: 'string', description: '设备型号' },
        location: { type: 'string', description: '安装位置' },
        system: { type: 'string', description: '所属系统' },
        status: { type: 'string', description: '设备状态' },
        remark: { type: 'string', description: '备注' },
      },
      required: ['name', 'type'],
    },
  },
  {
    name: 'feishu_query_knowledge',
    description: '查询飞书知识库中的知识条目。',
    parameters: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: '搜索关键词' },
        domain: { type: 'string', description: '所属领域，如"音视频"' },
        status: { type: 'string', description: '知识状态' },
        limit: { type: 'number', description: '返回数量，默认50' },
      },
    },
  },
  {
    name: 'feishu_create_knowledge',
    description: '在飞书知识库中创建知识条目。',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: '知识标题' },
        content: { type: 'string', description: '知识详细内容' },
        domain: { type: 'string', description: '所属领域' },
        sourceType: { type: 'string', description: '来源类型' },
        sourceName: { type: 'string', description: '来源名称' },
        sourceUrl: { type: 'string', description: '来源链接' },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'chroma_search',
    description: '在本地知识库(Chroma)中搜索相关内容。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '搜索查询' },
        limit: { type: 'number', description: '返回数量，默认10' },
      },
      required: ['query'],
    },
  },
  {
    name: 'generate_linkage',
    description: '生成音视频链路方案。根据需求生成设备配置和连接关系。',
    parameters: {
      type: 'object',
      properties: {
        requirement: { type: 'string', description: '链路需求描述' },
        devices: { type: 'array', description: '已有设备列表' },
      },
      required: ['requirement'],
    },
  },
];

export function getToolsForLLM(): any[] {
  return MCP_TOOLS.map(tool => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

export function parseToolCalls(response: any): Array<{ name: string; arguments: any }> {
  const toolCalls: Array<{ name: string; arguments: any }> = [];

  if (response.choices?.[0]?.message?.tool_calls) {
    for (const call of response.choices[0].message.tool_calls) {
      toolCalls.push({
        name: call.function.name,
        arguments: JSON.parse(call.function.arguments),
      });
    }
  }

  if (response.tool_calls) {
    for (const call of response.tool_calls) {
      toolCalls.push({
        name: call.name,
        arguments: call.arguments,
      });
    }
  }

  return toolCalls;
}

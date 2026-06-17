const knowledgeClient = require('./knowledge-client');

const tools = [
  {
    name: 'feishu_query_knowledge',
    description: '查询飞书知识库中的知识条目。可以按领域、状态、来源类型或关键词筛选。',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: '搜索关键词，将匹配标题和内容',
        },
        domain: {
          type: 'string',
          description: '所属领域，如"音视频"、"网络"、"设备"等',
        },
        status: {
          type: 'string',
          description: '知识状态，如"待审核"、"已通过"、"已归档"',
        },
        sourceType: {
          type: 'string',
          description: '来源类型，如"厂商文档"、"技术博客"、"经验总结"',
        },
        limit: {
          type: 'number',
          description: '返回数量限制，默认50',
          default: 50,
        },
      },
    },
  },
  {
    name: 'feishu_create_knowledge',
    description: '在飞书知识库中创建新的知识条目。创建后状态为"待审核"。',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: '知识标题',
        },
        content: {
          type: 'string',
          description: '知识详细内容',
        },
        domain: {
          type: 'string',
          description: '所属领域',
        },
        sourceType: {
          type: 'string',
          description: '来源类型，如"厂商文档"',
        },
        sourceName: {
          type: 'string',
          description: '来源名称',
        },
        sourceUrl: {
          type: 'string',
          description: '来源官网链接',
        },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'feishu_update_knowledge',
    description: '更新飞书知识库中的知识条目。',
    inputSchema: {
      type: 'object',
      properties: {
        recordId: {
          type: 'string',
          description: '知识记录ID',
        },
        title: {
          type: 'string',
          description: '知识标题',
        },
        content: {
          type: 'string',
          description: '知识详细内容',
        },
        domain: {
          type: 'string',
          description: '所属领域',
        },
        status: {
          type: 'string',
          description: '知识状态',
        },
        reviewNote: {
          type: 'string',
          description: '审核意见',
        },
      },
      required: ['recordId'],
    },
  },
  {
    name: 'feishu_delete_knowledge',
    description: '删除飞书知识库中的知识条目。',
    inputSchema: {
      type: 'object',
      properties: {
        recordId: {
          type: 'string',
          description: '知识记录ID',
        },
      },
      required: ['recordId'],
    },
  },
  {
    name: 'feishu_get_knowledge',
    description: '根据标题获取单条知识详情。',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: '知识标题',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'feishu_get_domains',
    description: '获取知识库中所有已使用的领域列表。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

async function handleToolCall(name, args) {
  switch (name) {
    case 'feishu_query_knowledge':
      return await knowledgeClient.queryKnowledge(args, args.limit || 50);
    case 'feishu_create_knowledge':
      return await knowledgeClient.createKnowledge(args);
    case 'feishu_update_knowledge':
      return await knowledgeClient.updateKnowledge(args.recordId, args);
    case 'feishu_delete_knowledge':
      return await knowledgeClient.deleteKnowledge(args.recordId);
    case 'feishu_get_knowledge':
      return await knowledgeClient.getKnowledgeByTitle(args.title);
    case 'feishu_get_domains':
      return { domains: await knowledgeClient.getDomains() };
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

module.exports = {
  tools,
  handleToolCall,
};

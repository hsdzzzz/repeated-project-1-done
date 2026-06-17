const path = require('path');
const fs = require('fs');

const PROJECT_ROOT = path.join(__dirname, '../../');
const TEMPLATES_PATH = path.join(PROJECT_ROOT, 'data', 'templates.json');

const TOOLS = [
  {
    name: 'query_local_templates',
    description: '查询本地链路模板库。根据关键词搜索模板名称和描述。适合查询特定场景的链路方案（如：6层剪辑室直播、特定活动设备配置等）。',
    inputSchema: {
      type: 'object',
      properties: {
        keyword: {
          type: 'string',
          description: '搜索关键词，将匹配模板名称和描述',
        },
      },
      required: ['keyword'],
    },
  },
  {
    name: 'get_template_detail',
    description: '获取指定模板的详细信息，包括所有节点设备和连接关系。',
    inputSchema: {
      type: 'object',
      properties: {
        templateName: {
          type: 'string',
          description: '模板名称（精确匹配）',
        },
      },
      required: ['templateName'],
    },
  },
];

async function executeTool(name, args) {
  console.error(`[Template Tools] 模板路径: ${TEMPLATES_PATH}`);
  
  if (!fs.existsSync(TEMPLATES_PATH)) {
    console.error(`[Template Tools] 文件不存在: ${TEMPLATES_PATH}`);
    return { error: 'templates.json 文件不存在' };
  }
  
  try {
    const templatesData = JSON.parse(fs.readFileSync(TEMPLATES_PATH, 'utf-8'));
    const templates = templatesData.templates || templatesData.data || templatesData;
    
    switch (name) {
      case 'query_local_templates': {
        const keyword = (args.keyword || '').toLowerCase();
        const results = templates.filter(t => {
          const name = (t.name || '').toLowerCase();
          const desc = (t.description || '').toLowerCase();
          return name.includes(keyword) || desc.includes(keyword);
        });
        
        return {
          count: results.length,
          templates: results.map(t => ({
            id: t.id,
            name: t.name,
            description: t.description?.substring(0, 200) + (t.description?.length > 200 ? '...' : ''),
            deviceCount: t.nodes?.length || 0,
            connectionCount: t.connections?.length || 0,
            updatedAt: t.updated_at || t.updatedAt || '',
          }))
        };
      }
      
      case 'get_template_detail': {
        const templateName = args.templateName;
        const template = templates.find(t => t.name === templateName);
        
        if (!template) {
          return { error: `未找到模板: ${templateName}` };
        }
        
        return {
          id: template.id,
          name: template.name,
          description: template.description,
          nodes: template.nodes || [],
          connections: template.connections || [],
          warnings: template.warnings || [],
        };
      }
      
      default:
        return { error: `未知工具: ${name}` };
    }
  } catch (error) {
    return { error: `读取模板失败: ${error.message}` };
  }
}

module.exports = { TOOLS, executeTool };

require('dotenv').config();

const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { TOOLS, handleToolCall } = require('./feishu/tools.js');

console.error('[Feishu Device MCP] 飞书设备 MCP Server 启动中...');

const server = new Server(
  {
    name: 'feishu-device-mcp-server',
    version: '1.0.0',
    description: '飞书多维表格设备管理 MCP Server',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler('tools/list', async () => {
  console.error('[Feishu Device MCP] 工具列表请求');
  return { tools: TOOLS };
});

server.setRequestHandler('tools/call', async (request) => {
  const { name, arguments: args } = request.params;
  console.error(`[Feishu Device MCP] 调用工具: ${name}`);

  try {
    return await handleToolCall(name, args);
  } catch (error) {
    console.error(`[Feishu Device MCP] 错误:`, error.message);
    return {
      content: [
        {
          type: 'text',
          text: `执行错误: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

async function main() {
  console.error('[Feishu Device MCP] 初始化传输层...');
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[Feishu Device MCP] Server 已连接并运行');
}

main().catch((error) => {
  console.error('[Feishu Device MCP] 启动错误:', error);
  process.exit(1);
});

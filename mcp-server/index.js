// 百练赋 MCP Server (HTTP)
// 架构：飞书(MCP client) ←HTTP→ index.js(MCP server)
// 职责：给飞书IM Agent提供项目数据和工具
const http = require('http');
const {
  Server,
} = require('@modelcontextprotocol/sdk/server/index.js');
const {
  ListToolsRequestSchema,
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} = require('@modelcontextprotocol/sdk/types.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });

const HERMES_CLI = process.env.HERMES_CLI || 'C:\\Users\\User\\AppData\\Local\\hermes\\hermes-agent\\venv\\Scripts\\hermes.exe';
const PROJECT_ROOT = path.join(__dirname, '..');
const HERMES_TIMEOUT = parseInt(process.env.HERMES_TIMEOUT || '120000');
const MCP_PORT = parseInt(process.env.MCP_PORT || '3003');

console.error(`[Bailianfu MCP] Starting HTTP server on port ${MCP_PORT}`);
console.error(`[Bailianfu MCP] Project root: ${PROJECT_ROOT}`);
console.error(`[Bailianfu MCP] Hermes CLI: ${HERMES_CLI}`);

const server = new Server(
  { name: 'bailianfu-mcp-server', version: '1.0.0' },
  { capabilities: { tools: {}, resources: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'hermes_chat',
        description: '与本地Hermes智能体对话（Hermes自身LLM能力）',
        inputSchema: {
          type: 'object', properties: {
            message: { type: 'string', description: '用户问题或请求' },
          }, required: ['message'],
        },
      },
      {
        name: 'read_devices',
        description: '读取本地设备库 data/devices.json',
        inputSchema: {
          type: 'object', properties: {
            filter_type: { type: 'string', description: '按类型筛选（可选）' },
          },
        },
      },
      {
        name: 'read_knowledge',
        description: '读取本地知识库 data/knowledge.json',
        inputSchema: {
          type: 'object', properties: {
            keyword: { type: 'string', description: '关键词搜索（可选）' },
          },
        },
      },
      {
        name: 'read_templates',
        description: '读取链路模板库 data/templates.json',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'read_file',
        description: '读取项目内任意文件内容（<100KB）',
        inputSchema: {
          type: 'object', properties: {
            filepath: { type: 'string', description: '相对于项目根目录的路径' },
          }, required: ['filepath'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  console.error(`[Bailianfu MCP] → ${name}`, JSON.stringify(args).substring(0, 120));

  try {
    switch (name) {
      case 'hermes_chat': return await handleHermesChat(args);
      case 'read_devices': return await handleReadDevices(args);
      case 'read_knowledge': return await handleReadKnowledge(args);
      case 'read_templates': return await handleReadTemplates();
      case 'read_file': return await handleReadFile(args);
      default:
        return { content: [{ type: 'text', text: `未知工具: ${name}` }], isError: true };
    }
  } catch (error) {
    console.error(`[Bailianfu MCP] ✗ ${name}:`, error.message);
    return { content: [{ type: 'text', text: `错误: ${error.message}` }], isError: true };
  }
});

async function callHermesCli(message) {
  return new Promise((resolve, reject) => {
    const child = spawn(HERMES_CLI, ['-z', message], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NO_COLOR: '1' },
    });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { child.kill('SIGTERM'); reject(new Error('Hermes CLI 超时')); }, HERMES_TIMEOUT);
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0 && stderr) console.error(`[Hermes CLI] stderr: ${stderr.substring(0, 200)}`);
      resolve(stdout.trim());
    });
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
  });
}

async function handleHermesChat(args) {
  const reply = await callHermesCli(args.message);
  console.error(`[Bailianfu MCP] hermes_chat reply: ${reply.substring(0, 100)}...`);
  return { content: [{ type: 'text', text: reply }] };
}

function localJson(filePath, fallback) {
  const full = path.join(PROJECT_ROOT, filePath);
  if (!fs.existsSync(full)) return { error: `${filePath} 不存在`, ...(fallback || {}) };
  try {
    const raw = JSON.parse(fs.readFileSync(full, 'utf8'));
    return Array.isArray(raw) ? raw : (raw.devices || raw.items || raw.templates || raw);
  } catch (e) {
    return { error: `JSON解析失败: ${e.message}` };
  }
}

async function handleReadDevices(args) {
  const devices = localJson('data/devices.json', []);
  let result = devices;
  if (args.filter_type) {
    const ft = args.filter_type.toLowerCase();
    result = devices.filter(d => (d.type || '').toLowerCase().includes(ft));
  }
  return { content: [{ type: 'text', text: JSON.stringify({ count: result.length, devices: result }, null, 2) }] };
}

async function handleReadKnowledge(args) {
  const items = localJson('data/knowledge.json', []);
  let result = items;
  if (args.keyword) {
    const kw = args.keyword.toLowerCase();
    result = items.filter(item => JSON.stringify(item).toLowerCase().includes(kw));
  }
  return { content: [{ type: 'text', text: JSON.stringify({ count: result.length, items: result }, null, 2) }] };
}

async function handleReadTemplates() {
  const templates = localJson('data/templates.json', []);
  const summary = templates.map(t => ({ name: t.name, nodes: (t.nodes || []).length }));
  return { content: [{ type: 'text', text: JSON.stringify({ count: templates.length, templates: summary }, null, 2) }] };
}

async function handleReadFile(args) {
  const full = path.join(PROJECT_ROOT, args.filepath);
  if (!fs.existsSync(full)) throw new Error(`文件不存在: ${args.filepath}`);
  const stat = fs.statSync(full);
  if (stat.size > 100 * 1024) throw new Error('文件过大>100KB');
  const content = fs.readFileSync(full, 'utf8');
  return { content: [{ type: 'text', text: JSON.stringify({ path: args.filepath, size: stat.length, content }, null, 2) }] };
}

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    { uri: 'project://devices', name: '本地设备库', mimeType: 'application/json' },
    { uri: 'project://knowledge', name: '本地知识库', mimeType: 'application/json' },
    { uri: 'project://templates', name: '链路模板库', mimeType: 'application/json' },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = request.params.uri;
  switch (uri) {
    case 'project://devices': return { contents: [{ type: 'text', mimeType: 'application/json', text: JSON.stringify(localJson('data/devices.json', [])) }] };
    case 'project://knowledge': return { contents: [{ type: 'text', mimeType: 'application/json', text: JSON.stringify(localJson('data/knowledge.json', [])) }] };
    case 'project://templates': return { contents: [{ type: 'text', mimeType: 'application/json', text: JSON.stringify(localJson('data/templates.json', [])) }] };
    default: throw new Error(`未知资源: ${uri}`);
  }
});

async function main() {
  // 检测传输模式：stdio (无 TTY → 被作为 MCP 工具调用) 或 HTTP
  const isStdio = !process.stdin.isTTY;
  const MCP_PORT_ENV = parseInt(process.env.MCP_PORT || '3003');
  const FORCE_HTTP = process.env.FORCE_HTTP === '1';

  if (isStdio && !FORCE_HTTP) {
    // ── Stdio 模式（供 Hermes Gateway MCP 工具使用）────────────────
    console.error('[Bailianfu MCP] Starting in STDIO mode');
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('[Bailianfu MCP] ✅ Connected (stdio)');
    return;
  }

  // ── HTTP 模式（供外部 HTTP 客户端使用）──────────────────────────
  console.error(`[Bailianfu MCP] Starting HTTP server on port ${MCP_PORT_ENV}`);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // 无状态模式
  });

  // 连接服务器
  await server.connect(transport);
  console.error('[Bailianfu MCP] ✅ Connected to transport');

  // 创建HTTP服务器
  const httpServer = http.createServer((req, res) => {
    // 允许CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, mcptoolsessionid');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // 处理MCP请求
    transport.handleRequest(req, res);
  });

  // 启动HTTP服务器
  httpServer.listen(MCP_PORT_ENV, () => {
    console.error(`[Bailianfu MCP] 🚀 HTTP server running on http://localhost:${MCP_PORT_ENV}`);
    console.error(`[Bailianfu MCP] Tools available:`);
    console.error(`[Bailianfu MCP]   hermes_chat           — Hermes CLI 对话`);
    console.error(`[Bailianfu MCP]   read_devices           — 本地设备库`);
    console.error(`[Bailianfu MCP]   read_knowledge         — 本地知识库`);
    console.error(`[Bailianfu MCP]   read_templates         — 链路模板库`);
    console.error(`[Bailianfu MCP]   read_file              — 项目任意文件`);
  });

  httpServer.on('error', (err) => {
    console.error('[Bailianfu MCP] HTTP server error:', err);
  });
}

main().catch((error) => {
  console.error('[Bailianfu MCP] Fatal:', error);
  process.exit(1);
});

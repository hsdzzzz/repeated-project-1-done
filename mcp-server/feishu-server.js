#!/usr/bin/env node

const http = require('http');
const url = require('url');
const path = require('path');
const fs = require('fs');

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && valueParts.length > 0) {
        process.env[key.trim()] = valueParts.join('=').trim();
      }
    }
  });
}

const deviceTools = require('./feishu/tools');
const knowledgeTools = require('./feishu/knowledge-tools');

const PORT = process.env.MCP_SERVER_PORT || 3001;
const USE_STDIN = process.env.MCP_USE_STDIN === 'true';

const allTools = [...deviceTools.TOOLS, ...knowledgeTools.tools];

async function handleToolCall(name, args) {
  try {
    let result;

    if (deviceTools.TOOLS.some(t => t.name === name)) {
      result = await deviceTools.handleToolCall(name, args);
    } else if (knowledgeTools.tools.some(t => t.name === name)) {
      result = await knowledgeTools.handleToolCall(name, args);
    } else {
      throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function handleRequest(req, res) {
  const parsedUrl = url.parse(req.url, true);

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === 'GET' && parsedUrl.pathname === '/tools') {
    res.writeHead(200);
    res.end(JSON.stringify({ tools: allTools }));
    return;
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/tools/list') {
    res.writeHead(200);
    res.end(JSON.stringify({ tools: allTools }));
    return;
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/tools/call') {
    try {
      const body = await parseBody(req);
      const { name, arguments: args = {} } = body.params || body;

      if (!name) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: { code: -32600, message: 'Missing tool name' } }));
        return;
      }

      const result = await handleToolCall(name, args);
      res.writeHead(200);
      res.end(JSON.stringify({
        jsonrpc: '2.0',
        id: body.id || 1,
        result
      }));
    } catch (error) {
      res.writeHead(200);
      res.end(JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        error: { code: -32603, message: error.message }
      }));
    }
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
}

if (USE_STDIN) {
  const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
  const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');

  const server = new Server(
    { name: 'feishu-mcp-server', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler({ method: 'tools/list' }, async () => ({ tools: allTools }));
  server.setRequestHandler({ method: 'tools/call' }, async (request) => {
    const { name, arguments: args } = request.params;
    return handleToolCall(name, args);
  });

  Server.connect(new StdioServerTransport()).then(() => {
    console.error('Feishu MCP Server (stdio mode) started');
  });
} else {
  const server = http.createServer(handleRequest);
  server.listen(PORT, () => {
    console.error(`Feishu MCP Server (HTTP mode) listening on port ${PORT}`);
  });
}

#!/usr/bin/env node

const http = require('http');
const url = require('url');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });
require('dotenv').config({ path: path.join(__dirname, '.env') });
if (fs.existsSync(path.join(__dirname, 'feishu', '.env'))) {
  require('dotenv').config({ path: path.join(__dirname, 'feishu', '.env') });
}

const PORT = parseInt(process.env.UNIFIED_AGENT_PORT || '3002');
const MAX_AGENT_ROUNDS = parseInt(process.env.MAX_AGENT_ROUNDS || '10');

const LLM_CONFIG = {
  baseURL: (process.env.DEEPAGENT_BASE_URL || 'https://api.minimaxi.com').replace(/\/+$/, ''),
  apiKey: process.env.DEEPAGENT_API_KEY || '',
  model: process.env.DEEPAGENT_MODEL || 'MiniMax-Text-01',
  timeout: parseInt(process.env.DEEPAGENT_TIMEOUT || '180000'),
};
console.error(`[Unified Agent] API Key: ${LLM_CONFIG.apiKey ? LLM_CONFIG.apiKey.substring(0,20) + '...' : 'NOT SET!'}`);
console.error(`[Unified Agent] Max rounds: ${MAX_AGENT_ROUNDS}`);

const deviceTools = require('./feishu/tools');
const knowledgeTools = require('./feishu/knowledge-tools');
const templateTools = require('./feishu/template-tools');
const localDeviceTools = require('./local-devices-tools');
const localKnowledgeTools = require('./local-knowledge-tools');
const webSearchTools = require('./web-search-tools');

const ALL_TOOLS = [
  ...templateTools.TOOLS,
  ...localDeviceTools.TOOLS,
  ...localKnowledgeTools.TOOLS,
  ...deviceTools.TOOLS,
  ...knowledgeTools.tools,
  ...webSearchTools.TOOLS,
];

const TOOL_MAP = {};
for (const t of ALL_TOOLS) TOOL_MAP[t.name] = t;

async function executeTool(name, args) {
  console.error(`[Agent Tool] → ${name}`, JSON.stringify(args).substring(0, 150));

  if (deviceTools.TOOLS.some(t => t.name === name)) {
    const result = await deviceTools.handleToolCall(name, args);
    return extractToolText(result);
  }
  if (knowledgeTools.tools.some(t => t.name === name)) {
    const result = await knowledgeTools.handleToolCall(name, args);
    return extractToolText(result);
  }
  if (templateTools.TOOLS.some(t => t.name === name)) {
    const result = await templateTools.executeTool(name, args);
    return JSON.stringify(result, null, 2);
  }
  if (localDeviceTools.TOOLS.some(t => t.name === name)) {
    const result = await localDeviceTools.executeTool(name, args);
    return JSON.stringify(result, null, 2);
  }
  if (localKnowledgeTools.TOOLS.some(t => t.name === name)) {
    const result = await localKnowledgeTools.executeTool(name, args);
    return JSON.stringify(result, null, 2);
  }
  if (webSearchTools.TOOLS.some(t => t.name === name)) {
    const result = await webSearchTools.executeTool(name, args);
    return result;
  }

  return JSON.stringify({ error: `未知工具: ${name}` });
}

function extractToolText(result) {
  if (!result) return '{}';
  if (typeof result === 'string') return result;
  if (result.content && Array.isArray(result.content) && result.content[0]) {
    return result.content[0].text || JSON.stringify(result.content[0]);
  }
  return JSON.stringify(result);
}

const SYSTEM_PROMPT = `你是百练赋项目助手。项目位于 D:/AI/测试deepagent/projects。

★ 角色定位 ★
- 你是专业的多媒体运维AI助手
- 回答简洁准确，提供实用的技术建议
- 优先使用中文回复，技术术语可保留英文
回复规则（必须严格遵守）：
1. 先在大文件（handbook、架构文档）中定位主题，列出分析路径
2. 逐步缩小范围找到相关文件，给出完整路径
3. 回复简洁，体现分析路径但不过度展开
【重要：回答内容质量要求】
- 禁止输出"让我继续补充"、"信息越来越详细了"等过渡性废话
- 禁止只说"根据搜索结果"而不展开具体内容
- 工具返回的结果必须被整合进回答，不能只做简单复述
- 每条回答必须包含实质性的技术细节、数据、协议名称、系统架构等
- 搜索到的内容要用自己的话总结，不能直接输出"搜索结果如下"
【关键停止原则】
当你已经通过搜索/查询获得了能够回答用户问题的信息时，**必须立即停止调用工具**，不要继续搜索更"全面"或"详细"的信息。
- 搜索到3-5个相关结果后，如果发现已有实质性内容，立即停下来用自己的话总结
- 绝对不要在已经有足够信息的情况下继续说"让我再搜索一下"
- "继续搜索更多细节"是错误的！已经有了就要总结！
【链路类问题强制要求】
用户聊到任何链路（包括模板链路）时，必须用 Mermaid 代码块（用 \`\`\`mermaid 代码块）来展示：
- 所有类型的链路图（视频系统、音频系统、传输系统等）
- 所有类型的架构图（系统架构、设备布局、信号流向）
- 所有类型的说明图（技术演进时间线、表格形式的设备清单用mermaid表格语法）
- 绝对禁止使用 PlantUML、ASCII字符图、表格markdown格式，全部改用 mermaid
【信号链路拓展的处理方式】
- 禁止在消息中输出 ascii art 或文本绘制的拓展图（线条会弯曲，难以阅读）
- 如需展示链路拓展，用 mermaid flowchart
- 不单独输出
【重要：必须优先查询本地模板】
当用户提到具体场景（如"6层剪辑室直播"、"某会议室"）或历史活动时，必须：
1. 首先调用 query_local_templates 工具搜索本地模板库
2. 如果找到匹配模板，再用 get_template_detail 获取详细链路
3. 基于模板内容回答，而不是说"不知道"
本地模板库路径：D:/AI/测试deepagent/projects/data/templates.json
【工具使用优先级】（严格按顺序调用）
1. query_local_templates - 查询本地链路模板库（必用）
2. get_template_detail - 获取模板详情（找到模板后用）
3. query_local_devices - 查询本地设备库
4. get_local_device_detail - 获取本地设备详情
5. query_local_device_types - 查询本地设备类型
6. query_local_knowledge - 查询本地知识库
7. get_local_knowledge_detail - 获取本地知识详情
8. feishu_query_devices - 查询飞书设备库（本地没有时用）
9. feishu_query_knowledge - 查询飞书知识库（本地没有时用）
10. web_search - 联网搜索（当以上都没有时，最后兜底）`;

async function callLLM(messages, options = {}) {
  const { tools = ALL_TOOLS, temperature = 0.3, maxTokens = 2000 } = options;

  const payload = {
    model: LLM_CONFIG.model,
    messages,
    temperature,
    max_tokens: maxTokens,
  };

  if (tools && tools.length > 0) {
    payload.tools = tools.map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema || t.parameters,
      },
    }));
  }

  const response = await axios.post(`${LLM_CONFIG.baseURL}/v1/chat/completions`, payload, {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${LLM_CONFIG.apiKey}`,
    },
    timeout: LLM_CONFIG.timeout,
  });

  return response.data;
}

function extractToolCallsFromResponse(data) {
  const choice = data.choices?.[0];
  if (!choice?.message?.tool_calls || choice.message.tool_calls.length === 0) return null;
  return choice.message.tool_calls.map(tc => ({
    id: tc.id,
    name: tc.function?.name,
    args: (() => { try { return JSON.parse(tc.function?.arguments || '{}'); } catch { return {}; } })(),
  }));
}

function extractContent(data) {
  return data.choices?.[0]?.message?.content || '';
}

async function agentLoop(userMessage, context = {}) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + (context.systemSuffix || '') },
    ...(context.history || []),
    { role: 'user', content: userMessage },
  ];

  let finalAnswer = '';
  const toolLog = [];

  for (let round = 0; round < MAX_AGENT_ROUNDS; round++) {
    console.error(`[Agent Round ${round + 1}/${MAX_AGENT_ROUNDS}] 发送消息...`);

    const data = await callLLM(messages);

    const toolCalls = extractToolCallsFromResponse(data);
    const content = extractContent(data);

    if (!toolCalls) {
      finalAnswer = content || '处理完成';
      console.error(`[Agent Round ${round + 1}] 最终回答 (${finalAnswer.length}字)`);
      break;
    }

    messages.push({
      role: 'assistant',
      content: content || null,
      tool_calls: data.choices[0].message.tool_calls,
    });

    for (const tc of toolCalls) {
      console.error(`[Agent Round ${round + 1}] 执行工具: ${tc.name}`);
      toolLog.push({ round: round + 1, tool: tc.name, args: tc.args });

      try {
        const result = await executeTool(tc.name, tc.args);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: typeof result === 'string' ? result.substring(0, 2000) : JSON.stringify(result).substring(0, 2000),
        });
      } catch (err) {
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: `工具执行错误: ${err.message}`,
        });
      }
    }
  }

  if (!finalAnswer && messages.length > 2) {
    const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant' && m.content);
    finalAnswer = lastAssistant?.content || '处理完成（达到最大轮次）';
  }

  return {
    answer: finalAnswer,
    rounds: toolLog.length + 1,
    toolLog,
  };
}

async function* agentLoopStream(userMessage, context = {}) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + (context.systemSuffix || '') },
    ...(context.history || []),
    { role: 'user', content: userMessage },
  ];

  yield { type: 'status', content: 'thinking' };

  for (let round = 0; round < MAX_AGENT_ROUNDS; round++) {
    yield { type: 'status', content: `round_${round + 1}_llm` };

    const data = await callLLM(messages);
    const toolCalls = extractToolCallsFromResponse(data);
    const content = extractContent(data);

    if (!toolCalls) {
      yield { type: 'answer', content: content || '处理完成' };
      yield { type: 'done', rounds: round + 1 };
      return;
    }

    if (content) {
      yield { type: 'thinking_content', content };
    }

    messages.push({
      role: 'assistant',
      content: content || null,
      tool_calls: data.choices[0].message.tool_calls,
    });

    for (const tc of toolCalls) {
      yield { type: 'status', content: `tool:${tc.name}` };

      try {
        const result = await executeTool(tc.name, tc.args);
        const truncated = (typeof result === 'string' ? result : JSON.stringify(result)).substring(0, 2000);
        messages.push({ role: 'tool', tool_call_id: tc.id, content: truncated });
        yield { type: 'tool_result', tool: tc.name, content: truncated.substring(0, 300) };
      } catch (err) {
        messages.push({ role: 'tool', tool_call_id: tc.id, content: `错误: ${err.message}` });
        yield { type: 'tool_error', tool: tc.name, error: err.message };
      }
    }
  }

  yield { type: 'answer', content: '处理完成（达到最大轮次限制）' };
  yield { type: 'done', rounds: MAX_AGENT_ROUNDS };
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

async function handleRequest(req, res) {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(200); res.end(); return; }

  if (req.method === 'GET' && pathname === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'ok', llm: LLM_CONFIG.model, port: PORT }));
    return;
  }

  if (req.method === 'GET' && pathname === '/tools') {
    res.writeHead(200);
    res.end(JSON.stringify({ tools: ALL_TOOLS.map(t => ({ name: t.name, description: t.description })) }));
    return;
  }

  if (req.method === 'POST' && pathname === '/agent/chat') {
    try {
      const body = await parseBody(req);
      const { message, context, stream = false } = body;

      if (!message) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: '缺少 message 参数' }));
        return;
      }

      if (stream) {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        });

        (async () => {
          try {
            for await (const chunk of agentLoopStream(message, context)) {
              res.write(`data: ${JSON.stringify(chunk)}\n\n`);
            }
            res.write('data: [DONE]\n\n');
            res.end();
          } catch (err) {
            res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
            res.end();
          }
        })();
        return;
      }

      const result = await agentLoop(message, context);
      res.writeHead(200);
      res.end(JSON.stringify(result));
    } catch (error) {
      console.error('[Agent Error]', error.message);
      res.writeHead(500);
      res.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  if (req.method === 'POST' && pathname === '/tools/call') {
    try {
      const body = await parseBody(req);
      const { name, arguments: args = {} } = body.params || body;

      if (!name) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: '缺少工具名称' }));
        return;
      }

      const result = await executeTool(name, args);
      res.writeHead(200);
      res.end(JSON.stringify({
        jsonrpc: '2.0',
        id: body.id || 1,
        result: { content: [{ type: 'text', text: result }] },
      }));
    } catch (error) {
      res.writeHead(200);
      res.end(JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        error: { code: -32603, message: error.message },
      }));
    }
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found', available: ['/health', '/tools', '/agent/chat', '/tools/call'] }));
}

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
  console.error(`[Unified Agent] ✅ HTTP Server listening on http://localhost:${PORT}`);
  console.error(`[Unified Agent] Endpoints:`);
  console.error(`[Unified Agent]   GET  /health       - 健康检查`);
  console.error(`[Unified Agent]   GET  /tools         - 工具列表`);
  console.error(`[Unified Agent]   POST /agent/chat    - Agent对话 (支持 stream=true)`);
  console.error(`[Unified Agent]   POST /tools/call    - 单独调用工具`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[Unified Agent] ❌ 端口 ${PORT} 已被占用，请检查是否有其他进程或更换端口`);
  } else {
    console.error(`[Unified Agent] ❌ 启动失败:`, err.message);
  }
  process.exit(1);
});

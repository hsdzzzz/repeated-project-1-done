const { execSync } = require('child_process');
const path = require('path');

// 联网搜索工具
// 使用 MiniMax CLI (mmx search query) 进行网络搜索

const PROJECT_ROOT = path.join(__dirname, '..');

const TOOLS = [
  {
    name: 'web_search',
    description: '搜索网络上的实时信息。当本地模板、本地设备库、本地知识库、飞书设备库、飞书知识库都没有找到答案时，最后使用此工具搜索互联网。',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: '搜索关键词或问题描述',
        },
        count: {
          type: 'number',
          description: '返回结果数量，默认5条',
          default: 5,
        },
      },
    },
  },
];

/**
 * 解析 mmx search query 的输出
 * mmx 可能返回 JSON 格式（包含 organic/results/data 等字段）或纯文本格式
 */
function parseMmxOutput(output, count) {
  // 尝试解析 JSON
  try {
    const json = JSON.parse(output.trim());

    // 支持多种 JSON 格式
    let items = null;

    if (Array.isArray(json)) {
      items = json;
    } else if (Array.isArray(json.organic)) {
      items = json.organic;
    } else if (Array.isArray(json.results)) {
      items = json.results;
    } else if (Array.isArray(json.data)) {
      items = json.data;
    }

    if (items && items.length > 0) {
      return items.slice(0, count).map(item => ({
        title: item.title || item.name || item.Text || '',
        url: item.link || item.url || item.sourceUrl || item.source || '',
        snippet: item.snippet || item.description || item.Text || item.content || '',
      }));
    }
  } catch (e) {
    // 不是 JSON，走纯文本解析
  }

  // 纯文本格式解析
  const results = [];
  const lines = output.split('\n');

  let currentResult = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 跳过 config 行
    if (trimmed.startsWith('MINIMAX') || trimmed.startsWith('~\\.mmx')) continue;

    // 检测 URL 行：以反引号开头和结尾，如 `https://example.com`
    if (trimmed.startsWith('`') && trimmed.endsWith('`')) {
      if (currentResult) {
        results.push(currentResult);
      }
      currentResult = {
        url: trimmed.slice(1, -1), // 去掉首尾反引号
        title: '',
        snippet: '',
      };
      continue;
    }

    // 检测日期行：格式如 2026-05-20 12:55:07
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)) {
      if (currentResult) {
        currentResult.date = trimmed;
        results.push(currentResult);
        currentResult = null;
      }
      continue;
    }

    // 第一行非 URL、非日期的内容是标题
    if (currentResult && !currentResult.title) {
      currentResult.title = trimmed;
    } else if (currentResult && currentResult.title) {
      // 后续行累加到 snippet
      currentResult.snippet += (currentResult.snippet ? ' ' : '') + trimmed;
    } else if (!currentResult) {
      // 没有任何标记的行，如果还没有结果，把它当标题
      if (results.length === 0) {
        currentResult = { title: trimmed, url: '', snippet: '' };
      }
    }
  }

  // 最后一个结果
  if (currentResult && currentResult.title) {
    results.push(currentResult);
  }

  return results.slice(0, count);
}

async function executeTool(name, args) {
  if (name === 'web_search') {
    const query = args.query || '';
    const count = args.count || 5;

    console.error(`[Web Search] 使用 mmx 搜索: ${query}`);

    try {
      // 使用 npx 调用 mmx，npx 会自动找到 node_modules/.bin 下的正确版本
      const output = execSync(
        `npx mmx search query "${query.replace(/"/g, '\\"')}"`,
        {
          encoding: 'utf8',
          timeout: 15000,
          maxBuffer: 10 * 1024 * 1024,
          cwd: PROJECT_ROOT,
        }
      );

      console.error(`[Web Search] mmx 输出总长度: ${output.length}，前500字: ${output.substring(0, 500)}`);

      // 解析输出
      const results = parseMmxOutput(output, count);
      console.error(`[Web Search] 解析结果数量: ${results.length}`);

      if (results.length === 0) {
        // 调试：输出原始内容前1000字帮助排查
        console.error(`[Web Search] 调试-原始输出: ${output.substring(0, 1000)}`);
        return `未找到与 "${query}" 相关的搜索结果`;
      }

      let responseText = `【搜索结果 - "${query}"】\n\n`;
      results.forEach((item, idx) => {
        responseText += `${idx + 1}. ${item.title}\n`;
        if (item.url) {
          responseText += `   链接: ${item.url}\n`;
        }
        if (item.snippet) {
          responseText += `   摘要: ${item.snippet.substring(0, 300)}${item.snippet.length > 300 ? '...' : ''}\n`;
        }
        responseText += '\n';
      });

      return responseText;
    } catch (error) {
      console.error(`[Web Search] mmx 执行失败:`, error.message);
      return `搜索失败: ${error.message}\n\n可能原因：\n1. mmx CLI 未正确安装\n2. 网络连接问题\n3. API Key 配置问题`;
    }
  }

  return JSON.stringify({ error: `未知工具: ${name}` });
}

module.exports = { TOOLS, executeTool };

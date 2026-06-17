import { ToolCallResult } from './mcp-tools';

const MCP_SERVER_URL = process.env.MCP_SERVER_URL || 'http://localhost:3001';

interface MCPResponse {
  jsonrpc: string;
  id: number;
  result?: {
    content?: Array<{ type: string; text: string }>;
    isError?: boolean;
  };
  error?: {
    code: number;
    message: string;
  };
}

export async function executeTool(name: string, args: Record<string, any>): Promise<ToolCallResult> {
  try {
    const response = await fetch(`${MCP_SERVER_URL}/tools/call`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name,
          arguments: args,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        error: `MCP调用失败: ${response.status} - ${errorText}`,
      };
    }

    const data: MCPResponse = await response.json();

    if (data.error) {
      return {
        success: false,
        error: `MCP错误: ${data.error.message}`,
      };
    }

    const content = data.result?.content?.[0]?.text;
    if (!content) {
      return { success: true };
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      return {
        success: !data.result?.isError,
        data: content,
        error: data.result?.isError ? content : undefined,
      };
    }

    if (parsed?.content?.[0]?.text) {
      try {
        return {
          success: parsed.success !== false,
          data: JSON.parse(parsed.content[0].text),
          error: parsed.error,
        };
      } catch {
        return {
          success: true,
          data: parsed,
        };
      }
    }

    return {
      success: true,
      data: parsed,
    };
  } catch (error) {
    console.error(`执行工具 ${name} 失败:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function executeToolSync(name: string, args: Record<string, any>): Promise<any> {
  const result = await executeTool(name, args);
  if (!result.success) {
    throw new Error(result.error);
  }
  return result.data;
}

export function formatToolResult(result: ToolCallResult): string {
  if (!result.success) {
    return `工具执行失败: ${result.error}`;
  }

  if (result.data === undefined || result.data === null) {
    return '操作成功';
  }

  if (typeof result.data === 'string') {
    return result.data;
  }

  if (Array.isArray(result.data)) {
    if (result.data.length === 0) {
      return '没有找到结果';
    }
    return JSON.stringify(result.data, null, 2);
  }

  if (typeof result.data === 'object') {
    return JSON.stringify(result.data, null, 2);
  }

  return String(result.data);
}

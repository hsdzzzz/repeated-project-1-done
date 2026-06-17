import { NextRequest, NextResponse } from 'next/server';

interface ToolCallRequest {
  tool: string;
  arguments?: Record<string, any>;
}

async function callFeishuMCP(toolName: string, args: Record<string, any>): Promise<any> {
  const MCP_SERVER_URL = process.env.MCP_SERVER_URL || 'http://localhost:3001';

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
        name: toolName,
        arguments: args,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`MCP Server 返回错误: ${response.status}`);
  }

  const result = await response.json();

  if (result.error) {
    throw new Error(`MCP执行错误: ${result.error.message}`);
  }

  const content = result.result?.content?.[0]?.text;
  if (content) {
    try {
      return JSON.parse(content);
    } catch {
      return content;
    }
  }

  return result.result;
}

export async function POST(request: NextRequest) {
  try {
    const body: ToolCallRequest = await request.json();

    if (!body.tool) {
      return NextResponse.json(
        { success: false, error: 'tool name is required' },
        { status: 400 }
      );
    }

    const result = await callFeishuMCP(body.tool, body.arguments || {});

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('MCP tool call failed:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

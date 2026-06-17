import { NextRequest, NextResponse } from 'next/server';

const UNIFIED_AGENT_URL = process.env.UNIFIED_AGENT_URL || 'http://localhost:3002';
const AGENT_TIMEOUT = parseInt(process.env.AGENT_TIMEOUT || '120000');

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, context, stream } = body;

    if (!message) {
      return NextResponse.json({ error: '缺少 message 参数' }, { status: 400 });
    }

    if (stream) {
      const agentRes = await fetch(`${UNIFIED_AGENT_URL}/agent/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, context, stream: true }),
        signal: AbortSignal.timeout(AGENT_TIMEOUT),
      });

      if (!agentRes.ok) {
        const errText = await agentRes.text();
        return new Response(JSON.stringify({ error: `Agent 服务错误: ${errText}` }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          const reader = agentRes.body!.getReader();
          const decoder = new TextDecoder();

          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(encoder.encode(decoder.decode(value)));
            }
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    }

    const agentRes = await fetch(`${UNIFIED_AGENT_URL}/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, context, stream: false }),
      signal: AbortSignal.timeout(AGENT_TIMEOUT),
    });

    if (!agentRes.ok) {
      const errText = await agentRes.text();
      console.error('[Agent Proxy] Agent 返回错误:', agentRes.status, errText);
      return NextResponse.json(
        { error: `Agent 服务不可用 (${agentRes.status}): ${errText}` },
        { status: 502 }
      );
    }

    const data = await agentRes.json();
    return NextResponse.json(data);
  } catch (error: any) {
    if (error.name === 'TimeoutError') {
      return NextResponse.json({ error: 'Agent 响应超时，请稍后重试' }, { status: 504 });
    }
    console.error('[Agent Proxy] Error:', error.message);
    return NextResponse.json(
      { error: error.message || 'Agent 调用失败' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const res = await fetch(`${UNIFIED_AGENT_URL}/health`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const health = await res.json();
      return NextResponse.json({ status: 'connected', ...health });
    }
    return NextResponse.json({ status: 'disconnected', url: UNIFIED_AGENT_URL });
  } catch {
    return NextResponse.json({ status: 'disconnected', url: UNIFIED_AGENT_URL });
  }
}

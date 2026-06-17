import { NextRequest, NextResponse } from 'next/server';
import { parseAILinkageOutput } from '@/lib/llm/linkage-parser';

const UNIFIED_AGENT_URL = process.env.UNIFIED_AGENT_URL || 'http://localhost:3002';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { prompt, context } = body;

    if (!prompt) {
      return NextResponse.json({ error: '缺少 prompt 参数' }, { status: 400 });
    }

    // 检查 prompt 是否包含 Mermaid 代码块
    const hasMermaid = /```mermaid\s+([\s\S]*?)```/i.test(prompt);

    if (hasMermaid) {
      // 如果 prompt 包含 Mermaid，直接解析，不调用 AI
      const parsed = parseAILinkageOutput(prompt);

      return NextResponse.json({
        success: true,
        nodes: parsed.nodes,
        connections: parsed.connections,
        description: parsed.description,
        warnings: parsed.warnings,
      });
    }

    // 没有 Mermaid，才调用 unified-agent 让 AI 生成链路
    const agentRes = await fetch(`${UNIFIED_AGENT_URL}/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `请生成一个完整的设备链路方案，描述：${prompt}\n\n请用JSON格式返回，包含nodes（设备节点）和connections（连接关系）。示例格式：\n{"nodes":[{"id":"1","name":"主摄像头","type":"camera","x":100,"y":100}],"connections":[{"id":"e1-2","from":"1","to":"2","label":"SDI","type":"sdi","color":"#00d4ff"}]}`,
        context,
        stream: false,
      }),
      signal: AbortSignal.timeout(120000),
    });

    if (!agentRes.ok) {
      const errText = await agentRes.text();
      return NextResponse.json({ error: `Agent 服务错误: ${errText}` }, { status: 502 });
    }

    const agentData = await agentRes.json();
    const aiResponse = agentData.answer || agentData.content || JSON.stringify(agentData);

    // 解析 AI 返回的链路描述
    const parsed = parseAILinkageOutput(aiResponse);

    return NextResponse.json({
      success: true,
      nodes: parsed.nodes,
      connections: parsed.connections,
      description: parsed.description,
      warnings: parsed.warnings,
    });
  } catch (error: any) {
    console.error('[Linkage Generate] Error:', error.message);
    return NextResponse.json({ error: error.message || '生成失败' }, { status: 500 });
  }
}
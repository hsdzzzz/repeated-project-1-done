import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';
import { promises as fs } from 'fs';
import path from 'path';

const API_KEY = process.env.MCP_API_KEY || 'abc123';

const DATA_DIR = path.join(process.cwd(), 'data');
const TEMPLATES_FILE = path.join(DATA_DIR, 'templates.json');

function validateKey(request: NextRequest): boolean {
  const key = request.headers.get('x-api-key') || request.nextUrl.searchParams.get('apiKey');
  return key === API_KEY;
}

function checkHasEnough(data: any[], needCount: number = 3): boolean {
  return data && data.length >= needCount;
}

function buildMeta(result: any, needCount: number = 3) {
  const data = Array.isArray(result) ? result : (result.data || []);
  return {
    count: data.length,
    hasEnough: checkHasEnough(data, needCount),
    suggestion: data.length >= needCount 
      ? '信息足够，可以生成链路方案' 
      : `信息不足（${data.length}/${needCount}），建议继续查询`
  };
}

export async function POST(request: NextRequest) {
  if (!validateKey(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { tool, arguments: args } = body;

    let result;

    switch (tool) {
      case 'create_knowledge': {
        const res = await axios.post('http://localhost:5000/api/knowledge', args);
        result = res.data;
        break;
      }
      case 'update_knowledge': {
        const res = await axios.put(`http://localhost:5000/api/knowledge?id=${args.id}`, args);
        result = res.data;
        break;
      }
      case 'delete_knowledge': {
        const res = await axios.delete(`http://localhost:5000/api/knowledge?id=${args.id}`);
        result = res.data;
        break;
      }
      case 'create_device': {
        const res = await axios.post('http://localhost:5000/api/devices', args);
        result = res.data;
        break;
      }
      case 'update_device': {
        const res = await axios.put(`http://localhost:5000/api/devices?id=${args.id}`, args);
        result = res.data;
        break;
      }
      case 'delete_device': {
        const res = await axios.delete(`http://localhost:5000/api/devices?id=${args.id}`);
        result = res.data;
        break;
      }
      case 'review_knowledge': {
        const res = await axios.post(
          `http://localhost:5000/api/knowledge/${args.id}/review`,
          { action: args.action, note: args.note }
        );
        result = res.data;
        break;
      }
      case 'search_knowledge': {
        const params = new URLSearchParams();
        params.append('search', args.query);
        if (args.category) params.append('category', args.category);
        if (args.limit) params.append('limit', args.limit.toString());
        const res = await axios.get(`http://localhost:5000/api/knowledge?${params}`);
        result = {
          success: true,
          data: res.data,
          meta: buildMeta(res.data, args.needCount || 3)
        };
        break;
      }
      case 'search_devices': {
        const params = new URLSearchParams();
        if (args.query) params.append('search', args.query);
        if (args.type) params.append('type', args.type);
        if (args.status) params.append('status', args.status);
        const res = await axios.get(`http://localhost:5000/api/devices?${params}`);
        result = {
          success: true,
          data: res.data,
          meta: buildMeta(res.data, args.needCount || 3)
        };
        break;
      }
      case 'search_templates': {
        try {
          const data = await fs.readFile(TEMPLATES_FILE, 'utf-8');
          const templates = JSON.parse(data);
          const query = (args.query || '').toLowerCase();
          const filtered = query 
            ? templates.filter((t: any) => 
                t.name.toLowerCase().includes(query) ||
                (t.description && t.description.toLowerCase().includes(query))
              )
            : templates;
          result = {
            success: true,
            data: filtered,
            meta: {
              count: filtered.length,
              hasEnough: filtered.length > 0,
              suggestion: filtered.length > 0 
                ? `找到 ${filtered.length} 个模板，可直接使用` 
                : '未找到匹配模板，请手动设计链路'
            }
          };
        } catch {
          result = {
            success: true,
            data: [],
            meta: {
              count: 0,
              hasEnough: false,
              suggestion: '模板库为空，请手动设计链路'
            }
          };
        }
        break;
      }
      case 'generate_linkage': {
        result = {
          success: true,
          data: args.context || {},
          meta: {
            count: 0,
            hasEnough: true,
            suggestion: '链路方案已生成，请格式化输出'
          }
        };
        break;
      }
      case 'list_tools': {
        result = {
          tools: [
            { name: 'create_knowledge', description: '创建知识' },
            { name: 'update_knowledge', description: '更新知识' },
            { name: 'delete_knowledge', description: '删除知识' },
            { name: 'create_device', description: '创建设备' },
            { name: 'update_device', description: '更新设备' },
            { name: 'delete_device', description: '删除设备' },
            { name: 'review_knowledge', description: '审核知识' },
            { name: 'search_knowledge', description: '搜索知识库', inputSchema: { query: 'string', needCount: 'number' } },
            { name: 'search_devices', description: '搜索设备库', inputSchema: { query: 'string', needCount: 'number' } },
            { name: 'search_templates', description: '搜索链路模板库', inputSchema: { query: 'string' } },
            { name: 'generate_linkage', description: '生成链路方案汇总', inputSchema: { context: 'object' } },
          ],
        };
        break;
      }
      default:
        return NextResponse.json({ error: `Unknown tool: ${tool}` }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  if (!validateKey(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({
    tools: [
      { name: 'create_knowledge', description: '创建知识', inputSchema: { title: 'string', content: 'string', category: 'string' } },
      { name: 'update_knowledge', description: '更新知识', inputSchema: { id: 'number', title: 'string', content: 'string' } },
      { name: 'delete_knowledge', description: '删除知识', inputSchema: { id: 'number' } },
      { name: 'create_device', description: '创建设备', inputSchema: { name: 'string', type: 'string' } },
      { name: 'update_device', description: '更新设备', inputSchema: { id: 'number' } },
      { name: 'delete_device', description: '删除设备', inputSchema: { id: 'number' } },
      { name: 'review_knowledge', description: '审核知识', inputSchema: { id: 'number', action: 'approve|reject' } },
      { name: 'search_knowledge', description: '搜索知识库', inputSchema: { query: 'string', needCount: 'number' } },
      { name: 'search_devices', description: '搜索设备库', inputSchema: { query: 'string', needCount: 'number' } },
      { name: 'search_templates', description: '搜索链路模板库', inputSchema: { query: 'string' } },
      { name: 'generate_linkage', description: '生成链路方案汇总', inputSchema: { context: 'object' } },
    ],
  });
}

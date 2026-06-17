import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const TEMPLATES_FILE = path.join(DATA_DIR, 'linkage-templates.json');

// 链路模板设备类型定义
interface TemplateDevice {
  id: string;
  name: string;
  type: string;
  description: string;
  position: { x: number; y: number };
}

// 链路模板连接类型定义
interface TemplateConnection {
  id: string;
  from: string;
  to: string;
  label?: string;
}

// 链路模板类型定义
interface LinkageTemplate {
  id: string;
  name: string;
  description: string;
  devices: TemplateDevice[];
  connections: TemplateConnection[];
  created_at: string;
  updated_at: string;
}

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

// 读取链路模板列表
async function getTemplates(): Promise<LinkageTemplate[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(TEMPLATES_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// 保存链路模板列表
async function saveTemplates(templates: LinkageTemplate[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(TEMPLATES_FILE, JSON.stringify(templates, null, 2), 'utf-8');
}

// GET /api/linkage-templates - 获取链路模板列表
export async function GET(request: NextRequest) {
  try {
    const templates = await getTemplates();
    return NextResponse.json({ success: true, data: templates });
  } catch (error) {
    console.error('Error getting linkage templates:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get linkage templates' },
      { status: 500 }
    );
  }
}

// POST /api/linkage-templates - 创建链路模板
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, devices, connections } = body;

    if (!name || !devices) {
      return NextResponse.json(
        { success: false, error: 'Name and devices are required' },
        { status: 400 }
      );
    }

    const templates = await getTemplates();
    const newTemplate: LinkageTemplate = {
      id: `template-${Date.now()}`,
      name,
      description: description || '',
      devices: devices || [],
      connections: connections || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    templates.push(newTemplate);
    await saveTemplates(templates);

    return NextResponse.json({ success: true, data: newTemplate });
  } catch (error) {
    console.error('Error creating linkage template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create linkage template' },
      { status: 500 }
    );
  }
}

// PUT /api/linkage-templates - 更新链路模板
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Template ID is required' },
        { status: 400 }
      );
    }

    const templates = await getTemplates();
    const templateIndex = templates.findIndex((t) => t.id === id);

    if (templateIndex === -1) {
      return NextResponse.json(
        { success: false, error: 'Template not found' },
        { status: 404 }
      );
    }

    templates[templateIndex] = {
      ...templates[templateIndex],
      ...updateData,
      updated_at: new Date().toISOString(),
    };

    await saveTemplates(templates);

    return NextResponse.json({ success: true, data: templates[templateIndex] });
  } catch (error) {
    console.error('Error updating linkage template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update linkage template' },
      { status: 500 }
    );
  }
}

// DELETE /api/linkage-templates - 删除链路模板
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Template ID is required' },
        { status: 400 }
      );
    }

    const templates = await getTemplates();
    const filteredTemplates = templates.filter((t) => t.id !== id);

    if (templates.length === filteredTemplates.length) {
      return NextResponse.json(
        { success: false, error: 'Template not found' },
        { status: 404 }
      );
    }

    await saveTemplates(filteredTemplates);

    return NextResponse.json({ success: true, message: 'Template deleted successfully' });
  } catch (error) {
    console.error('Error deleting linkage template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete linkage template' },
      { status: 500 }
    );
  }
}

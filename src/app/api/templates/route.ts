import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const TEMPLATES_FILE = path.join(DATA_DIR, 'templates.json');

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

// 读取模板列表
async function getTemplates(): Promise<any[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(TEMPLATES_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    // 如果文件不存在，返回空数组
    return [];
  }
}

// 写入模板列表
async function saveTemplates(templates: any[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(TEMPLATES_FILE, JSON.stringify(templates, null, 2), 'utf-8');
}

// GET /api/templates - 获取模板列表
export async function GET(request: NextRequest) {
  try {
    const templates = await getTemplates();
    return NextResponse.json({ success: true, data: templates });
  } catch (error) {
    console.error('Error getting templates:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get templates' },
      { status: 500 }
    );
  }
}

// POST /api/templates - 创建模板
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, nodes, connections, description, warnings, project_id } = body;

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Template name is required' },
        { status: 400 }
      );
    }

    const templates = await getTemplates();

    // 如果提供了 project_id，检查该项目是否已经有模板
    if (project_id) {
      const existingTemplate = templates.find(t => t.project_id === project_id);
      if (existingTemplate) {
        return NextResponse.json(
          { 
            success: false, 
            error: 'duplicate_project',
            message: '该项目已经保存过模板',
            existing_template: existingTemplate
          },
          { status: 409 }
        );
      }
    }

    const newTemplate = {
      id: Date.now(),
      name,
      nodes: nodes || [],
      connections: connections || [],
      description: description || '',
      warnings: warnings || [],
      project_id: project_id || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    templates.push(newTemplate);
    await saveTemplates(templates);

    return NextResponse.json({ success: true, data: newTemplate });
  } catch (error) {
    console.error('Error creating template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create template' },
      { status: 500 }
    );
  }
}

// PUT /api/templates - 更新模板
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
    console.error('Error updating template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update template' },
      { status: 500 }
    );
  }
}

// DELETE /api/templates - 删除模板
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
    const filteredTemplates = templates.filter((t) => t.id !== Number(id));

    if (templates.length === filteredTemplates.length) {
      return NextResponse.json(
        { success: false, error: 'Template not found' },
        { status: 404 }
      );
    }

    await saveTemplates(filteredTemplates);

    return NextResponse.json({ success: true, message: 'Template deleted' });
  } catch (error) {
    console.error('Error deleting template:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete template' },
      { status: 500 }
    );
  }
}

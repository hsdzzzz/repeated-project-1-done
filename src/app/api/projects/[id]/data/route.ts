import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const PROJECT_DATA_DIR = path.join(DATA_DIR, 'project-data');

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.access(PROJECT_DATA_DIR);
  } catch {
    await fs.mkdir(PROJECT_DATA_DIR, { recursive: true });
  }
}

// 获取项目数据文件路径
function getProjectDataFile(projectId: string): string {
  return path.join(PROJECT_DATA_DIR, `project_${projectId}.json`);
}

// 项目数据结构
interface ProjectData {
  projectId: number;
  messages: any[];
  linkage: {
    nodes: any[];
    connections: any[];
    description: string;
    warnings: string[];
  } | null;
  updated_at: string;
}

// GET /api/projects/[id]/data - 获取项目数据
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Project ID is required' },
        { status: 400 }
      );
    }

    await ensureDataDir();
    const dataFile = getProjectDataFile(id);

    try {
      const data = await fs.readFile(dataFile, 'utf-8');
      const projectData: ProjectData = JSON.parse(data);
      return NextResponse.json({ success: true, data: projectData });
    } catch {
      // 文件不存在，返回空数据
      return NextResponse.json({ 
        success: true, 
        data: {
          projectId: Number(id),
          messages: [],
          linkage: null,
          updated_at: null
        }
      });
    }
  } catch (error) {
    console.error('Error getting project data:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get project data' },
      { status: 500 }
    );
  }
}

// PUT /api/projects/[id]/data - 保存项目数据
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Project ID is required' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { messages, linkage } = body;

    await ensureDataDir();
    
    // 读取现有数据
    const dataFile = getProjectDataFile(id);
    let existingData: ProjectData = {
      projectId: Number(id),
      messages: [],
      linkage: null,
      updated_at: new Date().toISOString()
    };

    try {
      const data = await fs.readFile(dataFile, 'utf-8');
      existingData = JSON.parse(data);
    } catch {
      // 文件不存在，使用默认数据
    }

    // 更新数据
    if (messages !== undefined) {
      existingData.messages = messages;
    }
    if (linkage !== undefined) {
      existingData.linkage = linkage;
    }
    existingData.updated_at = new Date().toISOString();

    // 保存数据
    await fs.writeFile(dataFile, JSON.stringify(existingData, null, 2), 'utf-8');

    return NextResponse.json({ success: true, data: existingData });
  } catch (error) {
    console.error('Error saving project data:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to save project data' },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/[id]/data - 删除项目数据
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Project ID is required' },
        { status: 400 }
      );
    }

    await ensureDataDir();
    const dataFile = getProjectDataFile(id);

    try {
      await fs.unlink(dataFile);
    } catch {
      // 文件不存在，忽略
    }

    return NextResponse.json({ success: true, message: 'Project data deleted successfully' });
  } catch (error) {
    console.error('Error deleting project data:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete project data' },
      { status: 500 }
    );
  }
}

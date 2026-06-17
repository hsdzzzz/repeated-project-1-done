import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const CONNECTIONS_FILE = path.join(process.cwd(), 'data', 'connections.json');

// 连接关系类型定义
interface Connection {
  id: number;
  sourceDeviceId: number;
  sourceDeviceName: string;
  sourceInterfaceId: string;
  sourceInterfaceName: string;
  targetDeviceId: number;
  targetDeviceName: string;
  targetInterfaceId: string;
  targetInterfaceName: string;
  linkageId: number;
  createdAt: string;
  updatedAt: string;
}

// 读取连接关系数据
function readConnections(): Connection[] {
  try {
    if (!fs.existsSync(CONNECTIONS_FILE)) {
      return [];
    }
    const data = fs.readFileSync(CONNECTIONS_FILE, 'utf-8');
    return JSON.parse(data) as Connection[];
  } catch (error) {
    console.error('读取连接关系失败:', error);
    return [];
  }
}

// 写入连接关系数据
function writeConnections(connections: Connection[]): void {
  try {
    const dir = path.dirname(CONNECTIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CONNECTIONS_FILE, JSON.stringify(connections, null, 2));
  } catch (error) {
    console.error('写入连接关系失败:', error);
    throw new Error('写入连接关系失败');
  }
}

// GET - 获取连接关系列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const linkageId = searchParams.get('linkageId');
    const sourceDeviceId = searchParams.get('sourceDeviceId');
    const targetDeviceId = searchParams.get('targetDeviceId');
    
    let connections = readConnections();
    
    // 按链路ID筛选
    if (linkageId) {
      connections = connections.filter(c => c.linkageId === parseInt(linkageId));
    }
    
    // 按源设备筛选
    if (sourceDeviceId) {
      connections = connections.filter(c => c.sourceDeviceId === parseInt(sourceDeviceId));
    }
    
    // 按目标设备筛选
    if (targetDeviceId) {
      connections = connections.filter(c => c.targetDeviceId === parseInt(targetDeviceId));
    }
    
    return NextResponse.json({ success: true, data: connections });
  } catch (error) {
    console.error('获取连接关系失败:', error);
    return NextResponse.json(
      { success: false, error: '获取连接关系失败' },
      { status: 500 }
    );
  }
}

// POST - 创建连接关系
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      sourceDeviceId,
      sourceDeviceName,
      sourceInterfaceId,
      sourceInterfaceName,
      targetDeviceId,
      targetDeviceName,
      targetInterfaceId,
      targetInterfaceName,
      linkageId
    } = body;
    
    // 验证必填字段
    if (!sourceDeviceId || !sourceInterfaceId || !targetDeviceId || !targetInterfaceId || !linkageId) {
      return NextResponse.json(
        { success: false, error: '缺少必填字段' },
        { status: 400 }
      );
    }
    
    const connections = readConnections();
    
    // 生成新ID
    const newId = connections.length > 0 
      ? Math.max(...connections.map(c => c.id)) + 1 
      : 1;
    
    const now = new Date().toISOString();
    
    const newConnection: Connection = {
      id: newId,
      sourceDeviceId,
      sourceDeviceName: sourceDeviceName || '',
      sourceInterfaceId,
      sourceInterfaceName: sourceInterfaceName || '',
      targetDeviceId,
      targetDeviceName: targetDeviceName || '',
      targetInterfaceId,
      targetInterfaceName: targetInterfaceName || '',
      linkageId,
      createdAt: now,
      updatedAt: now
    };
    
    connections.push(newConnection);
    writeConnections(connections);
    
    return NextResponse.json({ success: true, data: newConnection });
  } catch (error) {
    console.error('创建连接关系失败:', error);
    return NextResponse.json(
      { success: false, error: '创建连接关系失败' },
      { status: 500 }
    );
  }
}

// PUT - 更新连接关系
export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: '缺少id参数' },
        { status: 400 }
      );
    }
    
    const body = await request.json();
    const connections = readConnections();
    const index = connections.findIndex(c => c.id === parseInt(id));
    
    if (index === -1) {
      return NextResponse.json(
        { success: false, error: '连接关系不存在' },
        { status: 404 }
      );
    }
    
    // 更新字段
    connections[index] = {
      ...connections[index],
      ...body,
      id: parseInt(id),
      updatedAt: new Date().toISOString()
    };
    
    writeConnections(connections);
    
    return NextResponse.json({ success: true, data: connections[index] });
  } catch (error) {
    console.error('更新连接关系失败:', error);
    return NextResponse.json(
      { success: false, error: '更新连接关系失败' },
      { status: 500 }
    );
  }
}

// DELETE - 删除连接关系
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const linkageId = searchParams.get('linkageId');
    
    if (!id && !linkageId) {
      return NextResponse.json(
        { success: false, error: '缺少id或linkageId参数' },
        { status: 400 }
      );
    }
    
    let connections = readConnections();
    
    if (id) {
      // 删除单个连接
      const index = connections.findIndex(c => c.id === parseInt(id));
      if (index === -1) {
        return NextResponse.json(
          { success: false, error: '连接关系不存在' },
          { status: 404 }
        );
      }
      connections.splice(index, 1);
    } else if (linkageId) {
      // 删除某个链路的所有连接
      connections = connections.filter(c => c.linkageId !== parseInt(linkageId));
    }
    
    writeConnections(connections);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除连接关系失败:', error);
    return NextResponse.json(
      { success: false, error: '删除连接关系失败' },
      { status: 500 }
    );
  }
}

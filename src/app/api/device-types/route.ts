import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// 数据文件路径
const DATA_DIR = path.join(process.cwd(), 'data');
const DEVICE_TYPES_FILE = path.join(DATA_DIR, 'device-types.json');

// 确保数据目录存在
async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (error) {
    console.error('Failed to create data directory:', error);
  }
}

// 读取设备类型列表
async function getDeviceTypes(): Promise<string[]> {
  try {
    await ensureDataDir();
    const data = await fs.readFile(DEVICE_TYPES_FILE, 'utf-8');
    
    // 验证数据是否为空
    if (!data || data.trim() === '') {
      throw new Error('Empty data file');
    }
    
    const parsed = JSON.parse(data);
    
    // 验证解析结果是否为数组
    if (!Array.isArray(parsed)) {
      throw new Error('Invalid data format');
    }
    
    // 如果数组为空，返回默认列表
    if (parsed.length === 0) {
      console.warn('Device types file is empty, using defaults');
      return [
        '视觉类',
        '声音类',
        '切线类',
        '计算类',
        '网络类',
        '线材类',
        '现场建设类',
        '其他',
      ];
    }
    
    return parsed;
  } catch (error) {
    // 如果文件不存在、读取失败、解析失败，返回默认列表
    console.warn('Failed to load device types from file, using defaults:', error);
    return [
      '视觉类',
      '声音类',
      '切线类',
      '计算类',
      '网络类',
      '线材类',
      '现场建设类',
      '其他',
    ];
  }
}

// 保存设备类型列表
async function saveDeviceTypes(types: string[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(DEVICE_TYPES_FILE, JSON.stringify(types, null, 2), 'utf-8');
}

// GET - 获取设备类型列表
export async function GET(request: NextRequest) {
  try {
    const types = await getDeviceTypes();
    return NextResponse.json({
      success: true,
      data: types,
    });
  } catch (error) {
    console.error('Failed to load device types:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load device types' },
      { status: 500 }
    );
  }
}

// POST - 添加设备类型
export async function POST(request: NextRequest) {
  try {
    const { name } = await request.json();

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return NextResponse.json(
        { success: false, error: 'Invalid device type name' },
        { status: 400 }
      );
    }

    const types = await getDeviceTypes();
    const typeName = name.trim();

    if (types.includes(typeName)) {
      return NextResponse.json(
        { success: false, error: 'Device type already exists' },
        { status: 400 }
      );
    }

    types.push(typeName);
    await saveDeviceTypes(types);

    return NextResponse.json({
      success: true,
      data: typeName,
    });
  } catch (error) {
    console.error('Failed to add device type:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to add device type' },
      { status: 500 }
    );
  }
}

// DELETE - 删除设备类型
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const name = searchParams.get('name');

    if (!name) {
      return NextResponse.json(
        { success: false, error: 'Device type name is required' },
        { status: 400 }
      );
    }

    const types = await getDeviceTypes();
    const index = types.indexOf(name);

    if (index === -1) {
      return NextResponse.json(
        { success: false, error: 'Device type not found' },
        { status: 404 }
      );
    }

    types.splice(index, 1);
    await saveDeviceTypes(types);

    return NextResponse.json({
      success: true,
      data: name,
    });
  } catch (error) {
    console.error('Failed to delete device type:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete device type' },
      { status: 500 }
    );
  }
}

// PUT - 修改设备类型名称
export async function PUT(request: NextRequest) {
  try {
    const { oldName, newName } = await request.json();

    if (!oldName || !newName || typeof oldName !== 'string' || typeof newName !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Invalid device type names' },
        { status: 400 }
      );
    }

    const oldNameTrimmed = oldName.trim();
    const newNameTrimmed = newName.trim();

    if (!oldNameTrimmed || !newNameTrimmed) {
      return NextResponse.json(
        { success: false, error: 'Device type names cannot be empty' },
        { status: 400 }
      );
    }

    const types = await getDeviceTypes();
    const oldIndex = types.indexOf(oldNameTrimmed);

    if (oldIndex === -1) {
      return NextResponse.json(
        { success: false, error: 'Device type not found' },
        { status: 404 }
      );
    }

    if (types.includes(newNameTrimmed) && newNameTrimmed !== oldNameTrimmed) {
      return NextResponse.json(
        { success: false, error: 'New device type name already exists' },
        { status: 400 }
      );
    }

    types[oldIndex] = newNameTrimmed;
    await saveDeviceTypes(types);

    return NextResponse.json({
      success: true,
      data: { oldName: oldNameTrimmed, newName: newNameTrimmed },
    });
  } catch (error) {
    console.error('Failed to update device type:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update device type' },
      { status: 500 }
    );
  }
}

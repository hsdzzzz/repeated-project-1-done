import { NextRequest, NextResponse } from 'next/server';
import { 
  discoverQSYSDevices, 
  getQSYSSystemStatus, 
  setQSYSControl, 
  triggerQSYSPreset 
} from '@/lib/qsys-utils';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const action = searchParams.get('action');
    
    if (action === 'discover') {
      const timeout = parseInt(searchParams.get('timeout') || '5000', 10);
      const result = await discoverQSYSDevices(timeout);
      return NextResponse.json({ success: true, data: result });
    }
    
    if (action === 'status') {
      const status = await getQSYSSystemStatus();
      return NextResponse.json({ success: true, data: status });
    }
    
    // 默认返回系统状态
    const status = await getQSYSSystemStatus();
    return NextResponse.json({ success: true, data: status });
    
  } catch (error) {
    console.error('Q-SYS API Error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Q-SYS 操作失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, controlId, value, presetName } = body;
    
    if (action === 'set-control') {
      if (!controlId || value === undefined) {
        return NextResponse.json(
          { success: false, error: '缺少 controlId 或 value 参数' },
          { status: 400 }
        );
      }
      
      const result = await setQSYSControl(controlId, value);
      return NextResponse.json({ success: true, data: { set: result } });
    }
    
    if (action === 'trigger-preset') {
      if (!presetName) {
        return NextResponse.json(
          { success: false, error: '缺少 presetName 参数' },
          { status: 400 }
        );
      }
      
      const result = await triggerQSYSPreset(presetName);
      return NextResponse.json({ success: true, data: { triggered: result } });
    }
    
    if (action === 'discover') {
      const timeout = body.timeout || 5000;
      const result = await discoverQSYSDevices(timeout);
      return NextResponse.json({ success: true, data: result });
    }
    
    return NextResponse.json(
      { success: false, error: '无效的 action 参数' },
      { status: 400 }
    );
    
  } catch (error) {
    console.error('Q-SYS API Error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Q-SYS 操作失败' },
      { status: 500 }
    );
  }
}

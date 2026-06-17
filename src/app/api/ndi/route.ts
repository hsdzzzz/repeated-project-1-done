import { NextRequest, NextResponse } from 'next/server';
import { 
  discoverNDIDevices, 
  getNDINetworkStatus, 
  startReceivingSource, 
  stopReceivingSource 
} from '@/lib/ndi-utils';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const action = searchParams.get('action');
    
    if (action === 'discover') {
      const timeout = parseInt(searchParams.get('timeout') || '5000', 10);
      const result = await discoverNDIDevices(timeout);
      return NextResponse.json({ success: true, data: result });
    }
    
    if (action === 'status') {
      const status = await getNDINetworkStatus();
      return NextResponse.json({ success: true, data: status });
    }
    
    // 默认返回网络状态
    const status = await getNDINetworkStatus();
    return NextResponse.json({ success: true, data: status });
    
  } catch (error) {
    console.error('NDI API Error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'NDI 操作失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, sourceId } = body;
    
    if (action === 'start-receive') {
      if (!sourceId) {
        return NextResponse.json(
          { success: false, error: '缺少 sourceId 参数' },
          { status: 400 }
        );
      }
      
      const result = await startReceivingSource(sourceId);
      return NextResponse.json({ success: true, data: { started: result } });
    }
    
    if (action === 'stop-receive') {
      if (!sourceId) {
        return NextResponse.json(
          { success: false, error: '缺少 sourceId 参数' },
          { status: 400 }
        );
      }
      
      const result = await stopReceivingSource(sourceId);
      return NextResponse.json({ success: true, data: { stopped: result } });
    }
    
    if (action === 'discover') {
      const timeout = body.timeout || 5000;
      const result = await discoverNDIDevices(timeout);
      return NextResponse.json({ success: true, data: result });
    }
    
    return NextResponse.json(
      { success: false, error: '无效的 action 参数' },
      { status: 400 }
    );
    
  } catch (error) {
    console.error('NDI API Error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'NDI 操作失败' },
      { status: 500 }
    );
  }
}

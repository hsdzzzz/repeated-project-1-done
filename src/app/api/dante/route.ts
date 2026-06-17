import { NextRequest, NextResponse } from 'next/server';
import { 
  discoverDanteDevices, 
  getDanteNetworkStatus, 
  createDanteFlow, 
  deleteDanteFlow 
} from '@/lib/dante-utils';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const action = searchParams.get('action');
    
    if (action === 'discover') {
      const timeout = parseInt(searchParams.get('timeout') || '5000', 10);
      const result = await discoverDanteDevices(timeout);
      return NextResponse.json({ success: true, data: result });
    }
    
    if (action === 'status') {
      const status = await getDanteNetworkStatus();
      return NextResponse.json({ success: true, data: status });
    }
    
    // 默认返回网络状态
    const status = await getDanteNetworkStatus();
    return NextResponse.json({ success: true, data: status });
    
  } catch (error) {
    console.error('Dante API Error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Dante 操作失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, sourceDevice, sourceChannel, targetDevice, targetChannel, flowId } = body;
    
    if (action === 'create-flow') {
      if (!sourceDevice || !sourceChannel || !targetDevice || !targetChannel) {
        return NextResponse.json(
          { success: false, error: '缺少必要参数' },
          { status: 400 }
        );
      }
      
      const flow = await createDanteFlow(sourceDevice, sourceChannel, targetDevice, targetChannel);
      return NextResponse.json({ success: true, data: flow });
    }
    
    if (action === 'delete-flow') {
      if (!flowId) {
        return NextResponse.json(
          { success: false, error: '缺少 flowId 参数' },
          { status: 400 }
        );
      }
      
      const result = await deleteDanteFlow(flowId);
      return NextResponse.json({ success: true, data: { deleted: result } });
    }
    
    if (action === 'discover') {
      const timeout = body.timeout || 5000;
      const result = await discoverDanteDevices(timeout);
      return NextResponse.json({ success: true, data: result });
    }
    
    return NextResponse.json(
      { success: false, error: '无效的 action 参数' },
      { status: 400 }
    );
    
  } catch (error) {
    console.error('Dante API Error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Dante 操作失败' },
      { status: 500 }
    );
  }
}

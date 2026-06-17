import { NextRequest, NextResponse } from 'next/server';
import { getMCPClientManager } from '@/lib/mcp';

export async function GET() {
  try {
    const manager = getMCPClientManager();
    const resources = await manager.getAllResources();
    const state = manager.getState();
    
    return NextResponse.json({
      success: true,
      resources,
      state,
    });
  } catch (error) {
    console.error('Failed to get MCP resources:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}

// MCP 客户端封装
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { getMCPServerConfigs, getMCPServerConfig } from './config';
import type { MCPTool, MCPResource, MCPToolCallRequest, MCPToolCallResponse, MCPClientState } from './types';

/**
 * MCP 客户端管理器
 * 管理多个 MCP 服务器的连接
 */
class MCPClientManager {
  private clients: Map<string, Client> = new Map();
  private state: MCPClientState = {
    connected: false,
    servers: {},
  };

  constructor() {
    this.initialize();
  }

  /**
   * 初始化 MCP 客户端
   */
  private async initialize() {
    const configs = getMCPServerConfigs();
    
    for (const config of configs) {
      try {
        await this.connectServer(config.id);
      } catch (error) {
        console.error(`Failed to connect to MCP server ${config.id}:`, error);
      }
    }
  }

  /**
   * 连接到指定的 MCP 服务器
   */
  async connectServer(serverId: string): Promise<void> {
    const config = getMCPServerConfig(serverId);
    if (!config) {
      throw new Error(`MCP server config not found: ${serverId}`);
    }

    let transport;
    
    if (config.type === 'stdio' && config.command) {
      transport = new StdioClientTransport({
        command: config.command,
        args: config.args || [],
      });
    } else if (config.type === 'sse' && config.url) {
      transport = new SSEClientTransport(new URL(config.url));
    } else {
      throw new Error(`Unsupported MCP server type: ${config.type}`);
    }

    const client = new Client(
      {
        name: 'av-pro-mcp-client',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );

    await client.connect(transport);
    
    this.clients.set(serverId, client);
    
    // 获取工具和资源列表
    const toolsResult = await client.listTools();
    const resourcesResult = await client.listResources();
    
    this.state.servers[serverId] = {
      connected: true,
      tools: toolsResult.tools as MCPTool[],
      resources: resourcesResult.resources as MCPResource[],
    };
    
    this.state.connected = Object.values(this.state.servers).some(s => s.connected);
  }

  /**
   * 获取所有可用工具
   */
  async getAllTools(): Promise<Record<string, MCPTool[]>> {
    const result: Record<string, MCPTool[]> = {};
    
    for (const [serverId, serverState] of Object.entries(this.state.servers)) {
      if (serverState.connected) {
        result[serverId] = serverState.tools;
      }
    }
    
    return result;
  }

  /**
   * 获取所有可用资源
   */
  async getAllResources(): Promise<Record<string, MCPResource[]>> {
    const result: Record<string, MCPResource[]> = {};
    
    for (const [serverId, serverState] of Object.entries(this.state.servers)) {
      if (serverState.connected) {
        result[serverId] = serverState.resources;
      }
    }
    
    return result;
  }

  /**
   * 调用 MCP 工具
   */
  async callTool(request: MCPToolCallRequest): Promise<MCPToolCallResponse> {
    const client = this.clients.get(request.serverId);
    if (!client) {
      return {
        success: false,
        content: [],
        error: `MCP server not connected: ${request.serverId}`,
      };
    }

    try {
      const result = await client.callTool({
        name: request.toolName,
        arguments: request.arguments,
      });

      return {
        success: !result.isError,
        content: result.content as any[],
        error: result.isError ? 'Tool call failed' : undefined,
      };
    } catch (error) {
      return {
        success: false,
        content: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * 读取资源
   */
  async readResource(serverId: string, uri: string) {
    const client = this.clients.get(serverId);
    if (!client) {
      throw new Error(`MCP server not connected: ${serverId}`);
    }

    return await client.readResource({ uri });
  }

  /**
   * 获取当前状态
   */
  getState(): MCPClientState {
    return { ...this.state };
  }

  /**
   * 断开所有连接
   */
  async disconnectAll() {
    for (const client of this.clients.values()) {
      await client.close();
    }
    this.clients.clear();
    this.state = {
      connected: false,
      servers: {},
    };
  }
}

// 单例实例
let mcpClientManager: MCPClientManager | null = null;

/**
 * 获取 MCP 客户端管理器单例
 */
export function getMCPClientManager(): MCPClientManager {
  if (!mcpClientManager) {
    mcpClientManager = new MCPClientManager();
  }
  return mcpClientManager;
}

/**
 * 初始化 MCP 客户端（异步）
 */
export async function initializeMCPClient() {
  const manager = getMCPClientManager();
  return manager;
}

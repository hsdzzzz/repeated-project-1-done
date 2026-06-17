// MCP (Model Context Protocol) 类型定义

/**
 * MCP 工具参数类型
 */
export interface MCPToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  required?: boolean;
  enum?: string[];
  properties?: Record<string, MCPToolParameter>;
  items?: MCPToolParameter;
}

/**
 * MCP 工具定义
 */
export interface MCPTool {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, MCPToolParameter>;
    required?: string[];
  };
}

/**
 * MCP 资源定义
 */
export interface MCPResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

/**
 * MCP 服务器配置
 */
export interface MCPServerConfig {
  id: string;
  name: string;
  type: 'stdio' | 'sse' | 'websocket';
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
}

/**
 * MCP 工具调用请求
 */
export interface MCPToolCallRequest {
  serverId: string;
  toolName: string;
  arguments: Record<string, any>;
}

/**
 * MCP 工具调用响应
 */
export interface MCPToolCallResponse {
  success: boolean;
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
    uri?: string;
  }>;
  error?: string;
}

/**
 * MCP 客户端状态
 */
export interface MCPClientState {
  connected: boolean;
  servers: Record<string, {
    connected: boolean;
    tools: MCPTool[];
    resources: MCPResource[];
  }>;
}

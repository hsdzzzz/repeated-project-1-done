// MCP 服务器配置
import { MCPServerConfig } from './types';

/**
 * 默认的 MCP 服务器配置
 * 可以通过环境变量或配置文件扩展
 */
export const DEFAULT_MCP_SERVERS: MCPServerConfig[] = [
  // DeepAgent MCP 服务器（包装用户提供的 HTTP API）
  {
    id: 'deepagent',
    name: 'DeepAgent (音视频智能体)',
    type: 'stdio',
    command: 'node',
    args: [
      process.cwd() + '/mcp-server/index.js'
    ],
    enabled: true,
  },
];

/**
 * 获取 MCP 服务器配置
 * 优先从环境变量读取，支持动态配置
 */
export function getMCPServerConfigs(): MCPServerConfig[] {
  const configs = [...DEFAULT_MCP_SERVERS];
  
  // 从环境变量读取额外的 MCP 服务器配置
  // 格式: MCP_SERVERS=[{"id":"custom","name":"Custom","type":"sse","url":"..."}]
  if (process.env.MCP_SERVERS) {
    try {
      const extraConfigs = JSON.parse(process.env.MCP_SERVERS) as MCPServerConfig[];
      configs.push(...extraConfigs);
    } catch (e) {
      console.error('Failed to parse MCP_SERVERS environment variable:', e);
    }
  }
  
  return configs.filter(config => config.enabled);
}

/**
 * 获取单个 MCP 服务器配置
 */
export function getMCPServerConfig(serverId: string): MCPServerConfig | undefined {
  return getMCPServerConfigs().find(config => config.id === serverId);
}

/**
 * 百练赋 · 链路图导出器
 * 支持 Mermaid、PlantUML 两种格式
 */

import { ParsedLinkageNode, ParsedLinkageConnection } from './llm/linkage-parser-client';

export interface ExportedLinkage {
  /** 链路名称 */
  name: string;
  /** Mermaid flowchart 格式代码 */
  mermaid: string;
  /** PlantUML 格式代码 */
  plantuml: string;
  /** 导出时间 */
  exportedAt: string;
}

// ============ 设备类型 → 图标/形状映射 ============

const DEVICE_TYPE_SHAPE: Record<string, string> = {
  camera: 'rounded-box',
  encoder: 'hexagon',
  decoder: 'hexagon',
  switch: 'rectangle',
  router: 'rectangle',
  monitor: 'stadium',
  speaker: 'cylinder',
  server: 'cylinder',
  recorder: 'cylinder',
  mic: 'circle',
  matrix: 'diamond',
  mixer: 'parallelogram',
  default: 'rectangle',
};

const DEVICE_TYPE_LABEL: Record<string, string> = {
  camera: '🎥',
  encoder: '⚙️',
  decoder: '⚙️',
  switch: '🔀',
  router: '🌐',
  monitor: '🖥️',
  speaker: '🔊',
  server: '🖥️',
  recorder: '📼',
  mic: '🎤',
  matrix: '🎛️',
  mixer: '🎚️',
  default: '📦',
};

// ============ 协议 → 样式映射（Mermaid）============

const MERMAID_PROTOCOL_STYLE: Record<string, string> = {
  sdi: 'stroke:#00d4ff',
  hdmi: 'stroke:#a855f7',
  ndi: 'stroke:#22c55e',
  rtsp: 'stroke:#f59e0b',
  rtmp: 'stroke:#f97316',
  srt: 'stroke:#ea580c',
  udp: 'stroke:#ef4444',
  tcp: 'stroke:#dc2626',
  default: 'stroke:#64748b',
};

// ============ 导出函数 ============

/**
 * 从 ParsedLinkageResult 导出三种格式
 */
export function exportLinkage(
  nodes: ParsedLinkageNode[],
  connections: ParsedLinkageConnection[],
  name: string = '音视频链路图'
): ExportedLinkage {
  const exportedAt = new Date().toISOString();

  return {
    name,
    mermaid: toMermaid(nodes, connections, name),
    plantuml: toPlantUML(nodes, connections, name),
    exportedAt,
  };
}

/**
 * 转换为 Mermaid flowchart
 * 用法: 在 Markdown 中用 ```mermaid 包裹，或粘贴到 Mermaid Live Editor
 */
function toMermaid(
  nodes: ParsedLinkageNode[],
  connections: ParsedLinkageConnection[],
  name: string
): string {
  if (nodes.length === 0) {
    return `%% Mermaid 格式链路图 (空数据)\nflowchart TD\n    Empty["⚠️ 暂无链路数据"]`;
  }

  const timestamp = new Date().toISOString();
  
  // 节点定义
  const nodeDefs: string[] = [];
  const styleDefs: string[] = [];

  for (const node of nodes) {
    const shape = DEVICE_TYPE_SHAPE[node.type] || DEVICE_TYPE_SHAPE.default;
    const label = `${DEVICE_TYPE_LABEL[node.type] || '📦'} ${node.name}`;
    const id = sanitizeId(node.id);

    switch (shape) {
      case 'rounded-box':
        nodeDefs.push(`    ${id}{"${label}"}`);
        break;
      case 'hexagon':
        nodeDefs.push(`    ${id}{["${label}"]}`);
        break;
      case 'stadium':
        nodeDefs.push(`    ${id}(("${label}"))`);
        break;
      case 'cylinder':
        nodeDefs.push(`    ${id}[("${label}")]`);
        break;
      case 'circle':
        nodeDefs.push(`    ${id}(("${label}"))`);
        break;
      case 'diamond':
        nodeDefs.push(`    ${id}{"${label}"}`);
        break;
      case 'parallelogram':
        nodeDefs.push(`    ${id}[["${label}"]]`);
        break;
      default:
        nodeDefs.push(`    ${id}["${label}"]`);
    }

    // 类型样式
    styleDefs.push(`    style ${id} fill:#1e293b,stroke:#${getTypeColor(node.type)},stroke-width:2px`);
  }

  // 连接定义
  const edgeDefs: string[] = [];
  for (const conn of connections) {
    const from = sanitizeId(conn.from);
    const to = sanitizeId(conn.to);
    const label = conn.label ? `|${conn.label}|` : '';
    const style = getMermaidEdgeStyle(conn.type);
    edgeDefs.push(`    ${from} --"${conn.label}" ${style}--> ${to}`);
  }

  return [
    `%% ${name}`,
    `%% 导出时间: ${timestamp}`,
    `%% 使用方法: 复制到 Mermaid Live Editor https://mermaid.live`,
    'flowchart LR',
    ...nodeDefs,
    '',
    ...edgeDefs,
    '',
    ...styleDefs,
    '',
    '%% === 协议颜色说明 ===',
    '%% SDI: #00d4ff (青色) | HDMI: #a855f7 (紫色) | NDI: #22c55e (绿色)',
    '%% RTSP/RTMP/SRT: #f59e0b/#f97316/#ea580c (橙系) | UDP/TCP: #ef4444/#dc2626 (红系)',
  ].join('\n');
}

/**
 * 转换为 PlantUML
 * 用法: 粘贴到 PlantUML Online Editor 或本地渲染
 */
function toPlantUML(
  nodes: ParsedLinkageNode[],
  connections: ParsedLinkageConnection[],
  name: string
): string {
  const timestamp = new Date().toISOString();
  
  if (nodes.length === 0) {
    return `@startuml
title ${name}

note bottom of * : 暂无链路数据

@enduml`;
  }

  const nodeGroups: Record<string, ParsedLinkageNode[]> = {};
  for (const node of nodes) {
    const group = getNodeGroup(node.type);
    if (!nodeGroups[group]) nodeGroups[group] = [];
    nodeGroups[group].push(node);
  }

  const skinparamLines: string[] = [
    '@startuml',
    `title ${name}`,
    `footer 导出时间: ${timestamp}`,
    '',
    'skinparam backgroundColor #0f172a',
    'skinparam defaultFontColor #e2e8f0',
    'skinparam defaultFontSize 12',
    'skinparam shadowing false',
    'skinparam roundcorner 8',
    '',
  ];

  // 包分组
  for (const [group, groupNodes] of Object.entries(nodeGroups)) {
    const color = getGroupColor(group);
    skinparamLines.push(`package "${group}" #${color} {`);
    for (const node of groupNodes) {
      const shape = getPlantUMLShape(node.type);
      const icon = DEVICE_TYPE_LABEL[node.type] || '📦';
      skinparamLines.push(`  ${shape} "${icon} ${node.name}" as ${sanitizeId(node.id)}`);
    }
    skinparamLines.push('}');
    skinparamLines.push('');
  }

  // 连接
  for (const conn of connections) {
    const from = sanitizeId(conn.from);
    const to = sanitizeId(conn.to);
    const color = getProtocolColor(conn.type);
    const arrow = getArrowDirection(conn.arrowDirection);
    const label = conn.label ? ` : ${conn.label}` : '';
    skinparamLines.push(`${from} ${arrow}${color}${label} ${to}`);
  }

  // 图例
  skinparamLines.push('');
  skinparamLines.push('legend right');
  skinparamLines.push('  |= 协议 |= 颜色 |');
  skinparamLines.push('  | SDI  | **#00d4ff** |');
  skinparamLines.push('  | HDMI | **#a855f7** |');
  skinparamLines.push('  | NDI  | **#22c55e** |');
  skinparamLines.push('  | RTSP/RTMP/SRT | **#f59e0b** |');
  skinparamLines.push('  | UDP/TCP | **#ef4444** |');
  skinparamLines.push('endlegend');

  skinparamLines.push('@enduml');

  return skinparamLines.join('\n');
}

// ============ 辅助函数 ============

function sanitizeId(id: string): string {
  // 移除特殊字符，只保留字母数字下划线
  return id.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^[0-9]/, 'n$&');
}

function getTypeColor(type: string): string {
  const colors: Record<string, string> = {
    camera: '00d4ff',
    encoder: 'a855f7',
    decoder: '9333ea',
    switch: '64748b',
    router: '475569',
    monitor: '22c55e',
    speaker: 'ec4899',
    server: 'f59e0b',
    recorder: 'f97316',
    mic: '14b8a6',
    matrix: '8b5cf6',
    mixer: '06b6d4',
  };
  return colors[type] || '64748b';
}

function getMermaidEdgeStyle(protocol: string): string {
  const lower = protocol?.toLowerCase() || 'default';
  const color = MERMAID_PROTOCOL_STYLE[lower] || MERMAID_PROTOCOL_STYLE.default;
  return color;
}

function getProtocolHex(protocol: string): string {
  const lower = protocol?.toLowerCase() || 'default';
  const hexes: Record<string, string> = {
    sdi: '#00d4ff', '3g-sdi': '#00d4ff', '12g-sdi': '#00b4d8',
    hdmi: '#a855f7', hdmi2: '#9333ea',
    ndi: '#22c55e',
    rtsp: '#f59e0b', rtmp: '#f97316', srt: '#ea580c',
    udp: '#ef4444', tcp: '#dc2626', rtp: '#f87171',
    default: '#64748b',
  };
  return hexes[lower] || hexes.default;
}

function getProtocolColor(protocol: string): string {
  return getProtocolHex(protocol);
}

function getNodeGroup(type: string): string {
  const groups: Record<string, string[]> = {
    采集: ['camera', 'mic'],
    处理: ['encoder', 'decoder', 'matrix', 'mixer'],
    网络: ['switch', 'router'],
    输出: ['monitor', 'speaker'],
    存储: ['server', 'recorder'],
  };
  for (const [group, types] of Object.entries(groups)) {
    if (types.includes(type)) return group;
  }
  return '其他设备';
}

function getGroupColor(group: string): string {
  const colors: Record<string, string> = {
    采集: 'LightBlue',
    处理: 'LightGreen',
    网络: 'LightYellow',
    输出: 'LightCoral',
    存储: 'Lavender',
    其他设备: 'GhostWhite',
  };
  return colors[group] || 'GhostWhite';
}

function getPlantUMLShape(type: string): string {
  const shapes: Record<string, string> = {
    camera: 'rectangle',
    encoder: 'hexagon',
    decoder: 'hexagon',
    switch: 'rectangle',
    router: 'rectangle',
    monitor: 'rectangle',
    speaker: 'rectangle',
    server: 'database',
    recorder: 'database',
    mic: 'circle',
    matrix: 'diamond',
    mixer: 'rectangle',
  };
  return shapes[type] || 'rectangle';
}

function getArrowDirection(dir?: string): string {
  switch (dir) {
    case 'both': return '<-->';
    case 'backward': return '<--';
    default: return '-->';
  }
}

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

export interface ParsedLinkageNode {
  id: string;
  name: string;
  type: string;
  x: number;
  y: number;
}

export interface ParsedLinkageConnection {
  id: string;
  from: string;
  to: string;
  label: string;
  type: string;
  color: string;
  lineStyle: 'solid' | 'dashed';
  arrowDirection: 'forward' | 'backward' | 'both';
}

export interface ParsedLinkageResult {
  nodes: ParsedLinkageNode[];
  connections: ParsedLinkageConnection[];
  description: string;
  rawText: string;
  warnings: string[];
}

interface GraphConstraint {
  source: string;
  target: string;
  relation: string;
  sourceNorm: string;
  targetNorm: string;
}

let constraintCache: GraphConstraint[] | null = null;

function loadGraphConstraints(): GraphConstraint[] {
  if (constraintCache) return constraintCache;

  const graphPath = join(process.cwd(), 'graphify-corpus', 'feishu-knowledge', 'graphify-out', 'graph.json');
  
  if (!existsSync(graphPath)) {
    console.warn('[LinkageParser] 约束文件不存在:', graphPath);
    return [];
  }

  try {
    const graphData = JSON.parse(readFileSync(graphPath, 'utf-8'));
    const constraints: GraphConstraint[] = [];

    if (graphData.links) {
      for (const link of graphData.links) {
        const sourceNode = graphData.nodes?.find((n: any) => n.id === link.source);
        const targetNode = graphData.nodes?.find((n: any) => n.id === link.target);
        
        if (sourceNode && targetNode) {
          constraints.push({
            source: sourceNode.label,
            target: targetNode.label,
            relation: link.relation,
            sourceNorm: sourceNode.norm_label || sourceNode.label.toLowerCase(),
            targetNorm: targetNode.norm_label || targetNode.label.toLowerCase(),
          });
        }
      }
    }

    constraintCache = constraints;
    console.log(`[LinkageParser] 加载了 ${constraints.length} 条约束规则`);
    return constraints;
  } catch (error) {
    console.error('[LinkageParser] 加载约束文件失败:', error);
    return [];
  }
}

function normalizeDeviceName(name: string): string {
  return name.toLowerCase().replace(/[^\w\u4e00-\u9fa5]/g, '');
}

function findMatchingConstraint(fromName: string, toName: string): GraphConstraint | null {
  const constraints = loadGraphConstraints();
  const fromNorm = normalizeDeviceName(fromName);
  const toNorm = normalizeDeviceName(toName);

  for (const c of constraints) {
    const cSourceNorm = normalizeDeviceName(c.source);
    const cTargetNorm = normalizeDeviceName(c.target);

    if (
      (fromNorm.includes(cSourceNorm) || cSourceNorm.includes(fromNorm)) &&
      (toNorm.includes(cTargetNorm) || cTargetNorm.includes(toNorm))
    ) {
      return c;
    }
  }
  return null;
}

function findConflictingConstraint(fromName: string, toName: string): GraphConstraint | null {
  const constraints = loadGraphConstraints();
  const fromNorm = normalizeDeviceName(fromName);
  const toNorm = normalizeDeviceName(toName);

  for (const c of constraints) {
    const cSourceNorm = normalizeDeviceName(c.source);
    const cTargetNorm = normalizeDeviceName(c.target);

    const hasFromMatch = fromNorm.includes(cTargetNorm) || cTargetNorm.includes(fromNorm);
    const hasToMatch = toNorm.includes(cSourceNorm) || cSourceNorm.includes(toNorm);

    if (hasFromMatch && hasToMatch && c.relation.includes('兼容')) {
      return c;
    }
  }
  return null;
}

const DEVICE_TYPE_MAP: Record<string, string> = {
  '摄像头': 'camera', '摄像机': 'camera', '相机': 'camera', 'cam': 'camera',
  '编码器': 'encoder', '编': 'encoder',
  '解码器': 'decoder', '解': 'decoder',
  '交换机': 'switch', '交换': 'switch',
  '路由器': 'router', '路由': 'router',
  '显示器': 'monitor', '显示': 'monitor', '屏幕': 'monitor', '大屏': 'monitor',
  '音响': 'speaker', '音箱': 'speaker', '音频': 'speaker',
  '服务器': 'server', '服务': 'server',
  'nvr': 'recorder', '录像机': 'recorder', '存储': 'recorder',
  '麦克风': 'mic', '话筒': 'mic',
  '矩阵': 'matrix', '切换台': 'matrix',
  '调音台': 'mixer', '混音': 'mixer',
};

const PROTOCOL_COLOR_MAP: Record<string, string> = {
  'sdi': '#00d4ff', '3g-sdi': '#00d4ff', '12g-sdi': '#00b4d8',
  'hdmi': '#a855f7', 'hdmi2.0': '#9333ea',
  'ndi': '#22c55e', 'ndi|hx': '#16a34a',
  'rtsp': '#f59e0b', 'rtmp': '#f97316', 'srt': '#ea580c',
  'udp': '#ef4444', 'tcp': '#dc2626', 'rtp': '#f87171',
  '网线': '#64748b', '网络': '#64748b', '光纤': '#8b5cf6',
  '音频': '#ec4899', 'aes': '#db2777', 'dante': '#14b8a6',
  '默认': 'hsl(var(--primary))',
};

function detectDeviceType(name: string, typeHint?: string): string {
  if (typeHint && DEVICE_TYPE_MAP[typeHint.toLowerCase()]) {
    return DEVICE_TYPE_MAP[typeHint.toLowerCase()];
  }
  const lower = name.toLowerCase();
  for (const [keyword, deviceType] of Object.entries(DEVICE_TYPE_MAP)) {
    if (lower.includes(keyword)) return deviceType;
  }
  return 'encoder';
}

function detectProtocolColor(protocol: string): string {
  if (!protocol) return PROTOCOL_COLOR_MAP['默认'];
  const lower = protocol.toLowerCase();
  for (const [keyword, color] of Object.entries(PROTOCOL_COLOR_MAP)) {
    if (lower.includes(keyword)) return color;
  }
  return PROTOCOL_COLOR_MAP['默认'];
}

function extractJsonFromText(text: string): any | null {
  const patterns = [
    /\{[\s\S]*"nodes"[\s\S]*\}/,
    /\{[\s\S]*"devices"[\s\S]*\}/,
    /\{[\s\S]*connections[\s\S]*\}/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        continue;
      }
    }
  }
  return null;
}

function parseLineConnections(text: string): Array<{from: string; to: string; label: string; proto: string}> {
  const connections: Array<{from: string; to: string; label: string; proto: string}> = [];
  
  const linePatterns = [
    /(\S+?)\s*[─→-]+\s*(\S+?)\s*[\(（]([^\)）]+)[\)）]/g,
    /(\S+?)\s*(连接到|接入|输入|输出至|→|-->)\s*(\S+?)(?:\s*[\(（]([^\)）]+)[\)）])?/gi,
    /[""]?(.+?)[""]?\s*-\s*>?\s*[""]?(.+?)[""]?(?:\s*[\(（](.+?)[\)）])?/g,
  ];

  for (const pattern of linePatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const from = match[1]?.trim();
      const to = match[2]?.trim();
      const label = match[3]?.trim() || '';
      if (from && to && from.length < 30 && to.length < 30) {
        connections.push({ from, to, label, proto: label });
      }
    }
  }

  return connections;
}

function parseDeviceList(text: string): Array<{name: string; type?: string; model?: string}> {
  const devices: Array<{name: string; type?: string; model?: string}> = [];

  const listPattern = /^\s*[-•·*]\s*(.+?)(?:\s*[（(]\s*([^）)]+)[）)])?\s*$/gm;
  let match;
  while ((match = listPattern.exec(text)) !== null) {
    const full = match[1]?.trim();
    if (!full || full.length > 40) continue;

    const parenContent = match[2]?.trim() || '';
    const parts = full.split(/[\s、,，]/).filter(Boolean);

    if (parts.length >= 2) {
      devices.push({ name: parts[0], type: parts.slice(1).join(' ') });
    } else {
      devices.push({ name: full, type: parenContent || undefined });
    }
  }

  return devices;
}

/**
 * 解析 Mermaid 链路图语法
 * 支持: graph TB/BF/LR, node[id], subgraph, A --> B, A -->|label| B 等
 */
function parseMermaidLinkage(text: string): { devices: Array<{name: string; type?: string}>; connections: Array<{from: string; to: string; label: string; arrowDirection?: string; lineStyle?: string}> } {
  const devices: Array<{name: string; type?: string}> = [];
  const connections: Array<{from: string; to: string; label: string; arrowDirection?: string; lineStyle?: string}> = [];

  // 建立节点 ID -> 标签 的映射
  const nodeIdToLabel = new Map<string, string>();

  // 查找 mermaid 代码块内容
  const mermaidMatch = text.match(/```mermaid\s+([\s\S]*?)```/i);
  const mermaidContent = mermaidMatch ? mermaidMatch[1] : text;

  // 逐行解析
  const lines = mermaidContent.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // 跳过元指令行
    if (/^(graph|flowchart|subgraph|end|direction|style|class|linkStyle|click|href)/i.test(trimmed)) {
      continue;
    }

    // 提取节点定义: A[label] 或 A(label) 或 A{{label}}
    // 格式: nodeId[label] 或 nodeId(label) 或 nodeId{{label}}
    const nodeDefMatch = trimmed.match(/^([A-Za-z_\u4e00-\u9fa5][A-Za-z0-9_\u4e00-\u9fa5]*|[A-Za-z_\u4e00-\u9fa5]+)\s*(\[\[(?:[^\]]*)\]\]|\[(?:[^\[\]]*)\]|\((?:[^()]*)\)|\{\{(?:[^{}]*)\}\})/);
    if (nodeDefMatch) {
      const nodeId = nodeDefMatch[1];
      // 提取标签内容 [label] -> label
      const labelContent = nodeDefMatch[2]
        .replace(/^\[\[|\]\]$/g, '')   // 去掉 [[ ]] 包裹
        .replace(/^\[|\]$/g, '')        // 去掉 [ ] 包裹
        .replace(/^\(|\)$/g, '')        // 去掉 ( ) 包裹
        .replace(/^\{\{|\}\}$/g, '');    // 去掉 {{ }} 包裹
      if (labelContent && labelContent.length < 50) {
        nodeIdToLabel.set(nodeId, labelContent);
      }
      continue;
    }

    // 匹配连接: A --> B 或 A -->|label| B 或 A -.-> B 等
    // 箭头可能是: -->  ---  ->  -.->  ==>  <-->  <=>
    const connMatch = trimmed.match(/^(.+?)\s*(-{2,3}>|={2,3}>|<->|<=>|\.-{1,3}>|\.-={1,3}>)\s*(?:\|(.+?)\|)?\s*(.+?)$/);
    if (connMatch) {
      let fromRaw = connMatch[1].trim();
      const label = connMatch[3]?.trim() || '';
      let toRaw = connMatch[4].trim();
      const arrowType = connMatch[2]; // 提取连接线类型

      // 检测双向和虚线
      const isBidirectional = arrowType === '<->' || arrowType === '<=>';
      const isDashed = arrowType.startsWith('.');

      // 去掉 from/to 中的节点定义后缀 [xxx] (xxx) {{xxx}} [[xxx]]
      fromRaw = fromRaw.replace(/\s*[\[\[\(（].*$/, '').replace(/\s*[\)\）\]]].*$/, '').replace(/\s*[\{\{].*$/, '').replace(/\s*[\}\}].*$/, '');
      toRaw = toRaw.replace(/\s*[\[\[\(（].*$/, '').replace(/\s*[\)\）\]]].*$/, '').replace(/\s*[\{\{].*$/, '').replace(/\s*[\}\}].*$/, '');

      // 查找节点 ID 对应的标签
      const fromLabel = nodeIdToLabel.get(fromRaw) || fromRaw;
      const toLabel = nodeIdToLabel.get(toRaw) || toRaw;

      if (fromLabel && toLabel && fromLabel !== toLabel) {
        connections.push({
          from: fromLabel,
          to: toLabel,
          label,
          arrowDirection: isBidirectional ? 'both' : 'forward',
          lineStyle: isDashed ? 'dashed' : 'solid'
        });
      }
    }
  }

  // 从节点映射创建设备列表
  for (const [nodeId, label] of nodeIdToLabel.entries()) {
    if (label && label.length > 0 && label.length < 50 && !isMermaidKeyword(label)) {
      devices.push({ name: label, type: detectDeviceType(label) });
    }
  }

  return { devices, connections };
}

// 检查是否是 Mermaid 关键字
function isMermaidKeyword(text: string): boolean {
  const keywords = new Set([
    'graph', 'flowchart', 'flowchart TD', 'flowchart BT', 'flowchart RL', 'flowchart LR',
    'subgraph', 'end', 'style', 'class', 'linkStyle',
    'click', 'href', 'target', 'default',
    'direction TB', 'direction TD', 'direction BT', 'direction RL', 'direction LR',
    'TB', 'TD', 'BT', 'RL', 'LR',
  ]);
  return keywords.has(text);
}

/**
 * 基于拓扑关系的分层布局算法
 * 没有入边的节点在左侧（根节点），按层级从左到右排列
 */
function layoutNodesWithTopology(
  devices: Array<{name: string; type?: string}>,
  connections: Array<{from: string; to: string; label: string}>
): ParsedLinkageNode[] {
  if (devices.length === 0) return [];

  // 构建节点名称到索引的映射
  const deviceMap = new Map<string, number>();
  devices.forEach((d, i) => deviceMap.set(d.name, i));

  // 计算每个节点的入度和出度
  const inDegree = new Array(devices.length).fill(0);
  const outDegree = new Array(devices.length).fill(0);

  // from/to 是中文标签名
  for (const conn of connections) {
    const fromIdx = deviceMap.get(conn.from);
    const toIdx = deviceMap.get(conn.to);
    if (fromIdx !== undefined && toIdx !== undefined) {
      outDegree[fromIdx]++;
      inDegree[toIdx]++;
    }
  }

  // 计算层级：BFS 从入度为0的节点开始
  const levels: number[][] = [];
  const nodeLevel = new Array(devices.length).fill(-1);

  // 初始化：没有入边的节点作为第0层
  const queue: number[] = [];
  for (let i = 0; i < devices.length; i++) {
    if (inDegree[i] === 0) {
      nodeLevel[i] = 0;
      queue.push(i);
    }
  }

  // 如果所有节点都有入边（成环），从第0个节点开始
  if (queue.length === 0) {
    nodeLevel[0] = 0;
    queue.push(0);
  }

  // BFS 展开
  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentLevel = nodeLevel[current];

    // 找到当前节点指向的所有节点
    for (const conn of connections) {
      const fromIdx = deviceMap.get(conn.from);
      if (fromIdx === current) {
        const toIdx = deviceMap.get(conn.to);
        if (toIdx !== undefined && nodeLevel[toIdx] === -1) {
          nodeLevel[toIdx] = currentLevel + 1;
          queue.push(toIdx);
        }
      }
    }
  }

  // 处理还没分配层级的节点（可能是成环的节点）
  for (let i = 0; i < devices.length; i++) {
    if (nodeLevel[i] === -1) {
      nodeLevel[i] = 0;
    }
  }

  // 按层级分组
  const maxLevel = Math.max(...nodeLevel);
  for (let i = 0; i <= maxLevel; i++) {
    levels[i] = [];
  }
  for (let i = 0; i < devices.length; i++) {
    levels[nodeLevel[i]].push(i);
  }

  // 布局参数
  const startX = 100;
  const startY = 80;
  const gapX = 280;
  const gapY = 160;

  // 生成节点坐标
  return devices.map((d, i) => ({
    id: `node-${Date.now()}-${i}`,
    name: d.name,
    type: detectDeviceType(d.name, d.type),
    x: startX + nodeLevel[i] * gapX,
    y: startY + levels[nodeLevel[i]].indexOf(i) * gapY + (levels[nodeLevel[i]].length > 1 ? 50 : 0),
  }));
}

function layoutNodes(devices: Array<{name: string; type?: string}>): ParsedLinkageNode[] {
  // 默认简单网格布局（当没有连接信息时）
  const cols = Math.min(Math.ceil(Math.sqrt(devices.length)), 4);
  const startX = 120;
  const startY = 150;
  const gapX = 260;
  const gapY = 200;

  return devices.map((d, i) => ({
    id: `node-${Date.now()}-${i}`,
    name: d.name,
    type: detectDeviceType(d.name, d.type),
    x: startX + (i % cols) * gapX + Math.floor(i / cols) * 60,
    y: startY + Math.floor(i / cols) * gapY,
  }));
}

function validateConnection(from: string, to: string, protocol: string, warnings: string[]): void {
  const constraint = findMatchingConstraint(from, to);
  
  if (constraint) {
    if (protocol && !constraint.relation.includes(protocol)) {
      warnings.push(`⚠️ 连接 "${from} → ${to}" 的协议 "${protocol}" 与约束规则 "${constraint.relation}" 不匹配`);
    } else {
      warnings.push(`✅ 连接 "${from} → ${to}" 符合约束规则: ${constraint.relation}`);
    }
  } else {
    const conflict = findConflictingConstraint(from, to);
    if (conflict) {
      warnings.push(`⚠️ 连接 "${from} → ${to}" 可能不符合标准，参考: ${conflict.relation}`);
    } else {
      warnings.push(`ℹ️ 连接 "${from} → ${to}" 无对应约束，按AI设计生成`);
    }
  }
}

export function parseAILinkageOutput(aiResponse: string): ParsedLinkageResult {
  const warnings: string[] = [];
  const text = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  
  const jsonResult = extractJsonFromText(text);
  
  if (jsonResult && (jsonResult.nodes || jsonResult.devices)) {
    const rawNodes = jsonResult.nodes || jsonResult.devices || [];
    const rawConns = jsonResult.connections || jsonResult.links || jsonResult.edges || [];

    const nodes: ParsedLinkageNode[] = rawNodes.map((n: any, i: number) => ({
      id: n.id || `node-${Date.now()}-${i}`,
      name: n.name || n.device || n.label || `设备${i + 1}`,
      type: detectDeviceType(n.name || n.device || '', n.type),
      x: n.x ?? 120 + (i % 4) * 260,
      y: n.y ?? 150 + Math.floor(i / 4) * 200,
    }));

    const connections: ParsedLinkageConnection[] = rawConns.map((c: any, i: number) => {
      const fromName = c.from || c.source || c.from_device || '';
      const toName = c.to || c.target || c.to_device || '';
      const label = c.label || c.protocol || c.type || '';

      validateConnection(fromName, toName, label, warnings);

      const fromNode = nodes.find(n => n.name === fromName);
      const toNode = nodes.find(n => n.name === toName);

      return {
        id: c.id || `conn-${Date.now()}-${i}`,
        from: fromNode?.id || fromName,
        to: toNode?.id || toName,
        label: label,
        type: label || 'unknown',
        color: detectProtocolColor(label),
        lineStyle: (c.style === 'dashed' || c.lineStyle === 'dashed') ? 'dashed' as const : 'solid' as const,
        arrowDirection: (c.direction === 'both' || c.arrow === 'both') ? 'both' as const : 
                   (c.direction === 'backward') ? 'backward' as const : 'forward' as const,
      };
    });

    return {
      nodes,
      connections,
      description: jsonResult.description || jsonResult.summary || 'AI生成的链路方案',
      rawText: text,
      warnings,
    };
  }

  const devices = parseMermaidLinkage(text);
  if (devices.devices.length > 0) {
    const nodes = layoutNodesWithTopology(devices.devices, devices.connections);

    const connections: ParsedLinkageConnection[] = devices.connections.map((lc, i) => {
      const fromNode = nodes.find(n => lc.from.includes(n.name) || n.name.includes(lc.from));
      const toNode = nodes.find(n => lc.to.includes(n.name) || n.name.includes(lc.to));

      const fromName = fromNode?.name || lc.from;
      const toName = toNode?.name || lc.to;
      validateConnection(fromName, toName, lc.label, warnings);

      return {
        id: `conn-${Date.now()}-${i}`,
        from: fromNode?.id || lc.from,
        to: toNode?.id || lc.to,
        label: lc.label,
        type: lc.label || 'unknown',
        color: detectProtocolColor(lc.label),
        lineStyle: (lc.lineStyle as 'solid' | 'dashed') || 'solid',
        arrowDirection: (lc.arrowDirection as 'forward' | 'backward' | 'both') || 'forward',
      };
    });

    return {
      nodes,
      connections,
      description: `从Mermaid链路图中解析出 ${nodes.length} 个设备，${connections.length} 条连接`,
      rawText: text,
      warnings,
    };
  }

  const deviceList = parseDeviceList(text);
  const lineConns = parseLineConnections(text);

  if (deviceList.length > 0) {
    const nodes = layoutNodes(deviceList);

    const connections: ParsedLinkageConnection[] = lineConns.map((lc, i) => {
      const fromNode = nodes.find(n => lc.from.includes(n.name) || n.name.includes(lc.from));
      const toNode = nodes.find(n => lc.to.includes(n.name) || n.name.includes(lc.to));

      const fromName = fromNode?.name || lc.from;
      const toName = toNode?.name || lc.to;
      validateConnection(fromName, toName, lc.proto, warnings);

      return {
        id: `conn-${Date.now()}-${i}`,
        from: fromNode?.id || lc.from,
        to: toNode?.id || lc.to,
        label: lc.label || lc.proto,
        type: lc.proto || 'unknown',
        color: detectProtocolColor(lc.proto),
        lineStyle: 'solid' as const,
        arrowDirection: 'forward' as const,
      };
    });

    return {
      nodes,
      connections,
      description: `从AI回复中解析出 ${nodes.length} 个设备，${connections.length} 条连接`,
      rawText: text,
      warnings,
    };
  }

  return {
    nodes: [],
    connections: [],
    description: '',
    rawText: text,
    warnings: [],
  };
}

export function clearConstraintCache(): void {
  constraintCache = null;
}

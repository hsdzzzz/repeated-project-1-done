export interface ParsedLinkageNode {
  id: string;
  name: string;
  type: string;
  x?: number;
  y?: number;
  position?: { x: number; y: number };
  ports?: string[];
  ip?: string;
}

export interface ParsedLinkageConnection {
  id: string;
  from: string;
  to: string;
  label: string;
  type: string;
  color: string;
  lineStyle?: 'solid' | 'dashed';
  arrowDirection?: 'forward' | 'backward' | 'both';
}

export interface ParsedLinkageResult {
  nodes: ParsedLinkageNode[];
  connections: ParsedLinkageConnection[];
  description: string;
  rawText: string;
  warnings: string[];
}

function extractJsonFromText(text: string): { json: any; success: boolean } {
  const patterns = [
    /\{[\s\S]*\}/g,
    /\[[\s\S]*\]/g,
  ];

  for (const pattern of patterns) {
    const matches = text.match(pattern);
    if (matches) {
      for (const match of matches) {
        try {
          const parsed = JSON.parse(match);
          if (parsed && (parsed.nodes || parsed.connections || Array.isArray(parsed))) {
            return { json: parsed, success: true };
          }
        } catch {
          continue;
        }
      }
    }
  }

  return { json: null, success: false };
}

function generateDeviceId(name: string, type: string): string {
  const base = (name || type || 'device')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '')
    .substring(0, 20);
  return `device_${base}_${Date.now().toString(36)}`;
}

function parseConnectionProtocol(label: string): { protocol: string; color: string } {
  const protocol = (label || '').toLowerCase();
  
  if (protocol.includes('sdi')) {
    return { protocol: 'SDI', color: '#22c55e' };
  } else if (protocol.includes('hdmi')) {
    return { protocol: 'HDMI', color: '#3b82f6' };
  } else if (protocol.includes('ndi')) {
    return { protocol: 'NDI', color: '#a855f7' };
  } else if (protocol.includes('srt')) {
    return { protocol: 'SRT', color: '#f97316' };
  } else if (protocol.includes('rtmp')) {
    return { protocol: 'RTMP', color: '#ec4899' };
  } else if (protocol.includes('rtsp')) {
    return { protocol: 'RTSP', color: '#06b6d4' };
  } else if (protocol.includes('http') || protocol.includes('web')) {
    return { protocol: 'HTTP', color: '#14b8a6' };
  } else if (protocol.includes('udp')) {
    return { protocol: 'UDP', color: '#f59e0b' };
  } else if (protocol.includes('tcp')) {
    return { protocol: 'TCP', color: '#64748b' };
  }
  
  return { protocol: label || '连接', color: '#4a9eff' };
}

export function parseAILinkageOutput(aiResponse: string): ParsedLinkageResult {
  const warnings: string[] = [];
  const text = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const jsonResult = extractJsonFromText(text);

  if (!jsonResult.success || !jsonResult.json) {
    warnings.push('⚠️ 无法解析 AI 返回的 JSON，尝试文本解析');
    return parseTextBasedLinkage(text, warnings);
  }

  const data = jsonResult.json;
  
  if (Array.isArray(data)) {
    return parseArrayBasedLinkage(data, warnings);
  }

  if (data.nodes && data.connections) {
    return parseObjectBasedLinkage(data, warnings);
  }

  warnings.push('⚠️ AI 返回格式不标准，使用文本解析');
  return parseTextBasedLinkage(text, warnings);
}

function parseArrayBasedLinkage(data: any[], warnings: string[]): ParsedLinkageResult {
  const nodes: ParsedLinkageNode[] = [];
  const connections: ParsedLinkageConnection[] = [];
  const nodeNameMap = new Map<string, string>();

  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    
    if (item.source || item.from || item.target || item.to || item.inputs || item.outputs) {
      const fromName = item.source || item.from || item.inputs?.[0] || '未知';
      const toName = item.target || item.to || item.outputs?.[0] || '未知';
      const label = item.label || item.protocol || item.type || '';

      if (!nodeNameMap.has(fromName)) {
        nodeNameMap.set(fromName, generateDeviceId(fromName, 'input'));
      }
      if (!nodeNameMap.has(toName)) {
        nodeNameMap.set(toName, generateDeviceId(toName, 'output'));
      }

      const { protocol, color } = parseConnectionProtocol(label);
      
      connections.push({
        id: `conn_${Date.now()}_${i}`,
        from: nodeNameMap.get(fromName)!,
        to: nodeNameMap.get(toName)!,
        label: protocol,
        type: protocol.toLowerCase(),
        color,
      });
    } else if (item.name || item.label || item.type) {
      const name = item.name || item.label || item.type;
      const type = item.type || item.category || 'unknown';
      
      nodes.push({
        id: generateDeviceId(name, type),
        name,
        type,
        position: item.position || item.coords,
        ports: item.ports || item.interfaces,
        ip: item.ip || item.address,
      });
      nodeNameMap.set(name, generateDeviceId(name, type));
    }
  }

  return {
    nodes,
    connections,
    description: '从数组格式解析',
    rawText: JSON.stringify(data),
    warnings,
  };
}

function parseObjectBasedLinkage(data: any, warnings: string[]): ParsedLinkageResult {
  const nodes: ParsedLinkageNode[] = [];
  const connections: ParsedLinkageConnection[] = [];

  if (Array.isArray(data.nodes)) {
    for (const node of data.nodes) {
      const name = node.name || node.label || node.id || `设备${nodes.length + 1}`;
      const type = node.type || node.category || node.deviceType || 'unknown';
      
      nodes.push({
        id: node.id || generateDeviceId(name, type),
        name,
        type,
        position: node.position,
        ports: node.ports,
        ip: node.ip,
      });
    }
  } else if (data.nodes && typeof data.nodes === 'object') {
    for (const [key, node] of Object.entries(data.nodes)) {
      const n = node as any;
      const name = n.name || n.label || key;
      const type = n.type || n.category || 'unknown';
      
      nodes.push({
        id: n.id || key,
        name,
        type,
        position: n.position,
        ports: n.ports,
        ip: n.ip,
      });
    }
  }

  if (Array.isArray(data.connections)) {
    for (let i = 0; i < data.connections.length; i++) {
      const conn = data.connections[i];
      const label = conn.label || conn.protocol || '';
      const { protocol, color } = parseConnectionProtocol(label);
      
      connections.push({
        id: conn.id || `conn_${Date.now()}_${i}`,
        from: conn.from || conn.source || conn.inputs?.[0] || '',
        to: conn.to || conn.target || conn.outputs?.[0] || '',
        label: protocol,
        type: protocol.toLowerCase(),
        color: conn.color || color,
        lineStyle: conn.lineStyle,
      });
    }
  } else if (data.connections && typeof data.connections === 'object') {
    let i = 0;
    for (const [key, conn] of Object.entries(data.connections)) {
      const c = conn as any;
      const label = c.label || c.protocol || '';
      const { protocol, color } = parseConnectionProtocol(label);
      
      connections.push({
        id: key,
        from: c.from || c.source || '',
        to: c.to || c.target || '',
        label: protocol,
        type: protocol.toLowerCase(),
        color: c.color || color,
        lineStyle: c.lineStyle,
      });
      i++;
    }
  }

  return {
    nodes,
    connections,
    description: data.description || data.summary || '从对象格式解析',
    rawText: JSON.stringify(data),
    warnings,
  };
}

function parseTextBasedLinkage(text: string, warnings: string[]): ParsedLinkageResult {
  const nodes: ParsedLinkageNode[] = [];
  const connections: ParsedLinkageConnection[] = [];
  const lines = text.split('\n').filter(line => line.trim());
  const nodeMap = new Map<string, string>();

  for (const line of lines) {
    const arrowMatch = line.match(/([^\->\[\]]+)\s*[-=]>?\s*([^\->\[\]]+)/);
    if (arrowMatch) {
      const fromName = arrowMatch[1].trim();
      const toName = arrowMatch[2].trim();
      const labelMatch = line.match(/\[([^\]]+)\]/);
      const label = labelMatch ? labelMatch[1] : '';
      const { protocol, color } = parseConnectionProtocol(label);

      if (!nodeMap.has(fromName)) {
        const id = generateDeviceId(fromName, 'source');
        nodeMap.set(fromName, id);
        nodes.push({ id, name: fromName, type: 'source' });
      }
      if (!nodeMap.has(toName)) {
        const id = generateDeviceId(toName, 'target');
        nodeMap.set(toName, id);
        nodes.push({ id, name: toName, type: 'target' });
      }

      connections.push({
        id: `conn_${Date.now()}_${connections.length}`,
        from: nodeMap.get(fromName)!,
        to: nodeMap.get(toName)!,
        label: protocol,
        type: protocol.toLowerCase(),
        color,
      });
    }
  }

  if (nodes.length === 0) {
    warnings.push('⚠️ 文本中未找到链路连接信息');
  }

  return {
    nodes,
    connections,
    description: '从文本解析',
    rawText: text,
    warnings,
  };
}

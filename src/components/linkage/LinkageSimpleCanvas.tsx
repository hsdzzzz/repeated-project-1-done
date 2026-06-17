'use client';

import { useState, useEffect, useRef } from 'react';
import { MonitorSpeaker, Camera, Mic, Cpu, GitBranch, HardDrive, Network, Router, Shield, Wifi, Server, Monitor, X, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface DeviceNode {
  id: string;
  name: string;
  type: string;
  position: { x: number; y: number };
  ports: string[];
  ip?: string;
  mac?: string;
  firmware?: string;
  zone?: string;
  status?: string;
  icon?: string;
  description?: string;
  inTraffic?: string;
  outTraffic?: string;
  cpu?: string;
  memory?: string;
  temperature?: string;
  signal?: string;
  fps?: string;
  latency?: string;
  traffic?: string;
}

interface LinkageConnection {
  id: string;
  from: string;
  to: string;
  label: string;
  type: string;
  color: string;
  lineStyle: 'solid' | 'dashed';
  arrowDirection: 'forward' | 'backward' | 'both';
}

interface LinkageSimpleCanvasProps {
  nodes: DeviceNode[];
  connections: LinkageConnection[];
  onNodesChange: (nodes: DeviceNode[]) => void;
  onConnectionsChange: (connections: LinkageConnection[]) => void;
  onGenerate: () => void;
  isGenerating: boolean;
}

const getNodeIcon = (type: string) => {
  const t = type.toLowerCase();
  if (t.includes('cam') || t.includes('摄像') || t.includes('camera')) return Camera;
  if (t.includes('mic') || t.includes('麦克') || t.includes('audio')) return Mic;
  if (t.includes('encod') || t.includes('编码') || t.includes('codec')) return Cpu;
  if (t.includes('decod') || t.includes('解码')) return MonitorSpeaker;
  if (t.includes('matrix') || t.includes('矩阵') || t.includes('switcher')) return GitBranch;
  if (t.includes('nvr') || t.includes('录像')) return HardDrive;
  if (t.includes('switch') || t.includes('交换')) return Network;
  if (t.includes('rout') || t.includes('路由')) return Router;
  if (t.includes('firewall') || t.includes('防火墙')) return Shield;
  if (t.includes('ap') || t.includes('无线') || t.includes('wifi')) return Wifi;
  if (t.includes('server') || t.includes('服务器')) return Server;
  if (t.includes('screen') || t.includes('大屏') || t.includes('显示')) return Monitor;
  return MonitorSpeaker;
};

const getNodeColor = (type: string) => {
  const t = type.toLowerCase();
  if (t.includes('cam') || t.includes('摄像')) return { bg: '#3b82f6', border: '#60a5fa' };
  if (t.includes('mic') || t.includes('麦克')) return { bg: '#8b5cf6', border: '#a78bfa' };
  if (t.includes('encod') || t.includes('编码') || t.includes('decod') || t.includes('解码')) return { bg: '#f59e0b', border: '#fbbf24' };
  if (t.includes('matrix') || t.includes('矩阵') || t.includes('switcher')) return { bg: '#ec4899', border: '#f472b6' };
  if (t.includes('nvr') || t.includes('录像')) return { bg: '#64748b', border: '#94a3b8' };
  if (t.includes('switch') || t.includes('交换')) return { bg: '#10b981', border: '#34d399' };
  if (t.includes('rout') || t.includes('路由')) return { bg: '#06b6d4', border: '#22d3ee' };
  if (t.includes('screen') || t.includes('大屏') || t.includes('显示')) return { bg: '#ef4444', border: '#f87171' };
  return { bg: '#6366f1', border: '#818cf8' };
};

export function LinkageSimpleCanvas({
  nodes,
  connections,
  onNodesChange,
  onConnectionsChange,
  onGenerate,
  isGenerating
}: LinkageSimpleCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<DeviceNode | null>(null);
  const [editingEdge, setEditingEdge] = useState<LinkageConnection | null>(null);
  const [editName, setEditName] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const getNodePosition = (nodeId: string): { x: number; y: number } => {
    const node = nodes.find(n => n.id === nodeId);
    if (node?.position) return node.position;
    
    const nodeIndex = nodes.findIndex(n => n.id === nodeId);
    const cols = Math.ceil(Math.sqrt(nodes.length));
    const x = 150 + (nodeIndex % cols) * 220;
    const y = 120 + Math.floor(nodeIndex / cols) * 160;
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    const pos = getNodePosition(nodeId);
    setDraggingNode(nodeId);
    setDragStart({ x: e.clientX - pos.x, y: e.clientY - pos.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingNode) return;
    
    const newX = e.clientX - dragStart.x;
    const newY = e.clientY - dragStart.y;
    
    const updatedNodes = nodes.map(n =>
      n.id === draggingNode ? { ...n, position: { x: newX, y: newY } } : n
    );
    onNodesChange(updatedNodes);
  };

  const handleMouseUp = () => {
    setDraggingNode(null);
  };

  const handleNodeClick = (node: DeviceNode) => {
    setEditingNode(node);
    setEditName(node.name || node.type || '');
    setEditLabel('');
    setEditingEdge(null);
    setEditModalOpen(true);
  };

  const handleEdgeClick = (edge: LinkageConnection) => {
    setEditingEdge(edge);
    setEditLabel(edge.label || '');
    setEditName('');
    setEditingNode(null);
    setEditModalOpen(true);
  };

  const handleSaveNode = () => {
    if (!editingNode) return;

    const updatedNodes = nodes.map(n =>
      n.id === editingNode.id ? { ...n, name: editName } : n
    );
    onNodesChange(updatedNodes);
    setEditModalOpen(false);
  };

  const handleSaveEdge = () => {
    if (!editingEdge) return;

    const updatedConnections = connections.map(c =>
      c.id === editingEdge.id ? { ...c, label: editLabel } : c
    );
    onConnectionsChange(updatedConnections);
    setEditModalOpen(false);
  };

  const renderConnections = () => {
    return connections.map(conn => {
      const fromPos = getNodePosition(conn.from);
      const toPos = getNodePosition(conn.to);
      
      const fromNode = nodes.find(n => n.id === conn.from);
      const toNode = nodes.find(n => n.id === conn.to);
      
      const x1 = fromPos.x + 70;
      const y1 = fromPos.y + 30;
      const x2 = toPos.x + 70;
      const y2 = toPos.y + 30;
      
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const curvature = Math.min(dist * 0.2, 80);
      const perpX = -dy / dist * curvature;
      const perpY = dx / dist * curvature;
      
      const cx = midX + perpX;
      const cy = midY + perpY;
      
      const pathD = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
      
      return (
        <g key={conn.id}>
          <path
            d={pathD}
            fill="none"
            stroke={conn.color || '#4a9eff'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={conn.lineStyle === 'dashed' ? '8 4' : undefined}
            onClick={() => handleEdgeClick(conn)}
            style={{ cursor: 'pointer' }}
          />
          {conn.label && (
            <text
              x={cx}
              y={cy - 10}
              textAnchor="middle"
              fill="#64748b"
              fontSize={11}
              style={{ pointerEvents: 'none' }}
            >
              {conn.label}
            </text>
          )}
          <circle
            cx={cx}
            cy={cy}
            r={6}
            fill="transparent"
            onClick={() => handleEdgeClick(conn)}
            style={{ cursor: 'pointer' }}
          />
        </g>
      );
    });
  };

  const renderNodes = () => {
    return nodes.map((node, idx) => {
      const pos = getNodePosition(node.id);
      const colors = getNodeColor(node.type);
      const Icon = getNodeIcon(node.type);
      
      return (
        <g
          key={node.id}
          transform={`translate(${pos.x}, ${pos.y})`}
          onMouseDown={(e) => handleMouseDown(e, node.id)}
          onClick={() => handleNodeClick(node)}
          style={{ cursor: 'move' }}
        >
          <rect
            x={0}
            y={0}
            width={140}
            height={60}
            rx={8}
            fill={colors.bg}
            stroke={colors.border}
            strokeWidth={2}
          />
          <foreignObject x={10} y={15} width={40} height={30}>
            <div className="flex items-center justify-center w-full h-full">
              <Icon className="w-5 h-5 text-white" />
            </div>
          </foreignObject>
          <text
            x={55}
            y={28}
            fill="white"
            fontSize={12}
            fontWeight={600}
            style={{ pointerEvents: 'none' }}
          >
            {node.name || node.type || `设备${idx + 1}`}
          </text>
          <text
            x={55}
            y={45}
            fill="rgba(255,255,255,0.7)"
            fontSize={10}
            style={{ pointerEvents: 'none' }}
          >
            {node.type}
          </text>
        </g>
      );
    });
  };

  return (
    <div className="flex flex-col h-full" style={{ height: 'calc(100vh - 100px)' }}>
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-background">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse"/>
            <span className="text-sm font-semibold text-foreground">链路生成</span>
          </div>
          {nodes.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {nodes.length} 设备 · {connections.length} 连接
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onGenerate}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <><div className="h-4 w-4 animate-spin rounded-full border border-primary/50 border-t-primary mr-2"/>生成中</>
            ) : (
              <><Edit2 className="h-4 w-4 mr-2"/>AI生成</>
            )}
          </Button>
        </div>
      </div>

      <div 
        className="flex-1 min-h-0 relative bg-slate-50/30 overflow-hidden"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <svg ref={svgRef} className="w-full h-full">
          <defs>
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="9"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#4a9eff" />
            </marker>
          </defs>
          
          {renderConnections()}
          {renderNodes()}
        </svg>

        {nodes.length === 0 && !isGenerating && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <CircuitBoardIcon className="h-16 w-16 mx-auto mb-4 text-slate-300"/>
              <p className="text-muted-foreground mb-2">暂无链路内容</p>
              <p className="text-xs text-muted-foreground mb-4">点击「AI生成」创建链路图</p>
              <Button size="sm" onClick={onGenerate}>
                AI生成链路
              </Button>
            </div>
          </div>
        )}

        <div className="absolute bottom-4 right-4 flex flex-col gap-2 text-xs text-muted-foreground/60">
          <span>🖱️ 拖拽节点移动位置</span>
          <span>🔗 点击连线修改标签</span>
          <span>✏️ 点击节点修改名称</span>
        </div>
      </div>

      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingNode ? '修改设备名称' : '修改连接标签'}
            </DialogTitle>
          </DialogHeader>

          {editingNode && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="node-name">设备名称</Label>
                <Input
                  id="node-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="输入新名称"
                />
              </div>
              <div className="text-xs text-muted-foreground">
                设备类型：{editingNode.type}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditModalOpen(false)}>
                  取消
                </Button>
                <Button onClick={handleSaveNode}>保存</Button>
              </div>
            </div>
          )}

          {editingEdge && (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edge-label">连接标签</Label>
                <Input
                  id="edge-label"
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  placeholder="输入连接说明，如：SDI、NDI、HDMI..."
                />
              </div>
              <div className="text-xs text-muted-foreground">
                从 {nodes.find(n => n.id === editingEdge?.from)?.name} → {nodes.find(n => n.id === editingEdge?.to)?.name}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditModalOpen(false)}>
                  取消
                </Button>
                <Button onClick={handleSaveEdge}>保存</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CircuitBoardIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3" />
    </svg>
  );
}

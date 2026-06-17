'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import cytoscape, { Core } from 'cytoscape';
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

interface LinkageCytoscapeCanvasProps {
  nodes: DeviceNode[];
  connections: LinkageConnection[];
  onNodesChange: (nodes: DeviceNode[]) => void;
  onConnectionsChange: (connections: LinkageConnection[]) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  onSave?: (nodes: DeviceNode[], connections: LinkageConnection[]) => Promise<boolean>;
}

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

export function LinkageCytoscapeCanvas({
  nodes,
  connections,
  onNodesChange,
  onConnectionsChange,
  onGenerate,
  isGenerating,
  onSave
}: LinkageCytoscapeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<Core | null>(null);
  const nodesRef = useRef(nodes);
  const connectionsRef = useRef(connections);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    connectionsRef.current = connections;
  }, [connections]);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<DeviceNode | null>(null);
  const [editingEdge, setEditingEdge] = useState<LinkageConnection | null>(null);
  const [editName, setEditName] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'node' | 'edge'; id: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

  useEffect(() => {
    if (!containerRef.current) return;

    const cy = cytoscape({
      container: containerRef.current,
      autounselectify: false,
      autoungrabify: false,
      style: [
        {
          selector: 'node',
          style: {
            'label': 'data(label)',
            'text-valign': 'center',
            'text-halign': 'center',
            'text-margin-y': 35,
            'background-color': '#3b82f6',
            'border-width': 2,
            'border-color': '#60a5fa',
            'width': 120,
            'height': 50,
            'shape': 'round-rectangle',
            'font-size': 12,
            'color': '#ffffff',
            'text-outline-color': '#0f172a',
            'text-outline-width': 2,
            'cursor': 'grab',
            'grabbable': true,
          } as any,
        },
        {
          selector: 'edge',
          style: {
            'width': 2,
            'line-color': '#64748b',
            'target-arrow-color': '#64748b',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            'label': 'data(label)',
            'font-size': 10,
            'color': '#94a3b8',
            'text-background-color': '#1e293b',
            'text-background-opacity': 0.95,
            'text-background-padding': 4,
            'text-background-shape': 'round-rectangle',
            'control-point-step-size': 40,
          } as any,
        },
        {
          selector: 'node:selected',
          style: {
            'border-width': 3,
            'border-color': '#fbbf24',
            'background-color': '#2563eb',
          } as any,
        },
        {
          selector: 'edge:selected',
          style: {
            'line-color': '#fbbf24',
            'target-arrow-color': '#fbbf24',
            'width': 3,
          } as any,
        },
        {
          selector: 'node:hover',
          style: {
            'background-color': '#2563eb',
          } as any,
        },
        {
          selector: '.eh-handle',
          style: {
            'background-color': '#fbbf24',
            'width': 10,
            'height': 10,
            'shape': 'ellipse',
            'border-width': 2,
            'border-color': '#ffffff',
          } as any,
        },
        {
          selector: '.eh-hover',
          style: {
            'background-color': '#10b981',
            'border-color': '#34d399',
          } as any,
        },
        {
          selector: '.eh-preview, .eh-ghost-edge',
          style: {
            'line-color': '#fbbf24',
            'target-arrow-color': '#fbbf24',
            'width': 2,
            'line-style': 'dashed',
            'opacity': 0.7,
          } as any,
        },
      ],
      layout: { name: 'preset' },
      minZoom: 0.3,
      maxZoom: 3,
      wheelSensitivity: 0.3,
    });

    cyRef.current = cy;

    cy.on('dblclick', 'node', (evt) => {
      evt.originalEvent.preventDefault();
      evt.originalEvent.stopPropagation();
      
      const nodeId = evt.target.id();
      const nodeData = nodesRef.current.find(n => n.id === nodeId);
      if (nodeData) {
        setEditingNode(nodeData);
        setEditName(nodeData.name || nodeData.type || '');
        setEditLabel('');
        setEditingEdge(null);
        setEditModalOpen(true);
      }
    });

    cy.on('dblclick', 'edge', (evt) => {
      evt.originalEvent.preventDefault();
      evt.originalEvent.stopPropagation();
      
      const edgeId = evt.target.id();
      const edgeData = connectionsRef.current.find(c => c.id === edgeId);
      if (edgeData) {
        setEditingEdge(edgeData);
        setEditLabel(edgeData.label || '');
        setEditName('');
        setEditingNode(null);
        setEditModalOpen(true);
      }
    });

    cy.on('cxttap', 'node', (evt) => {
      evt.originalEvent.preventDefault();
      const nodeId = evt.target.id();
      setDeleteTarget({ type: 'node', id: nodeId });
      setDeleteConfirmOpen(true);
    });

    cy.on('cxttap', 'edge', (evt) => {
      evt.originalEvent.preventDefault();
      const edgeId = evt.target.id();
      setDeleteTarget({ type: 'edge', id: edgeId });
      setDeleteConfirmOpen(true);
    });

    cy.on('dragfree', 'node', (evt) => {
      const nodeId = evt.target.id();
      const position = evt.target.position();
      const updatedNodes = nodesRef.current.map(n =>
        n.id === nodeId ? { ...n, position: { x: position.x, y: position.y } } : n
      );
      onNodesChange(updatedNodes);
    });

    return () => {
      cy.destroy();
    };
  }, []);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.elements().remove();

    if (nodes.length === 0) return;

    const cyNodes = nodes.map((node, idx) => {
      const colors = getNodeColor(node.type);
      const x = node.position?.x ?? 150 + (idx % 5) * 200;
      const y = node.position?.y ?? 120 + Math.floor(idx / 5) * 150;

      return {
        data: {
          id: node.id,
          label: node.name || node.type || `设备${idx + 1}`,
        },
        position: { x, y },
        selectable: true,
        locked: false,
        grabbable: true,
        style: {
          'background-color': colors.bg,
          'border-color': colors.border,
        },
      };
    });

    const cyEdges = connections.map(conn => ({
      data: {
        id: conn.id,
        source: conn.from,
        target: conn.to,
        label: conn.label || '',
      },
      style: {
        'line-color': conn.color || '#64748b',
        'target-arrow-color': conn.color || '#64748b',
        'line-style': conn.lineStyle === 'dashed' ? 'dashed' : 'solid',
      },
    }));

    cy.add([...cyNodes, ...cyEdges]);

    const layout = cy.layout({
      name: 'preset',
    });
    layout.run();
  }, [nodes, connections, onNodesChange]);

  const handleSaveNode = useCallback(() => {
    if (!editingNode) return;

    const updatedNodes = nodes.map(n =>
      n.id === editingNode.id ? { ...n, name: editName } : n
    );
    onNodesChange(updatedNodes);

    const cy = cyRef.current;
    if (cy) {
      const node = cy.getElementById(editingNode.id);
      if (node.length) {
        node.data('label', editName);
      }
    }

    setEditModalOpen(false);
  }, [editingNode, editName, nodes, onNodesChange]);

  const handleSaveEdge = useCallback(() => {
    if (!editingEdge) return;

    const updatedConnections = connections.map(c =>
      c.id === editingEdge.id ? { ...c, label: editLabel } : c
    );
    onConnectionsChange(updatedConnections);

    const cy = cyRef.current;
    if (cy) {
      const edge = cy.getElementById(editingEdge.id);
      if (edge.length) {
        edge.data('label', editLabel);
      }
    }

    setEditModalOpen(false);
  }, [editingEdge, editLabel, connections, onConnectionsChange]);

  const handleDelete = useCallback(() => {
    if (!deleteTarget) return;

    const cy = cyRef.current;
    
    if (deleteTarget.type === 'node') {
      const updatedNodes = nodes.filter(n => n.id !== deleteTarget.id);
      const updatedConnections = connections.filter(c => c.from !== deleteTarget.id && c.to !== deleteTarget.id);
      onNodesChange(updatedNodes);
      onConnectionsChange(updatedConnections);
      
      if (cy) {
        cy.getElementById(deleteTarget.id).remove();
      }
    } else if (deleteTarget.type === 'edge') {
      const updatedConnections = connections.filter(c => c.id !== deleteTarget.id);
      onConnectionsChange(updatedConnections);
      
      if (cy) {
        cy.getElementById(deleteTarget.id).remove();
      }
    }

    setDeleteConfirmOpen(false);
    setDeleteTarget(null);
  }, [deleteTarget, nodes, connections, onNodesChange, onConnectionsChange]);

  const handleSaveToBackend = useCallback(async () => {
    if (!onSave) return;
    
    setIsSaving(true);
    setSaveStatus('idle');
    
    try {
      const success = await onSave(nodes, connections);
      if (success) {
        setSaveStatus('success');
        setTimeout(() => setSaveStatus('idle'), 2000);
      } else {
        setSaveStatus('error');
        setTimeout(() => setSaveStatus('idle'), 3000);
      }
    } catch (err) {
      console.error('保存失败:', err);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } finally {
      setIsSaving(false);
    }
  }, [onSave, nodes, connections]);

  return (
    <div className="flex flex-col h-full" style={{ height: 'calc(100vh - 100px)' }}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-background">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary"></div>
            <span className="text-sm font-semibold text-foreground">链路生成</span>
          </div>
          {nodes.length > 0 && (
            <span className="text-xs text-muted-foreground border-l border-border pl-4">
              {nodes.length} 设备 · {connections.length} 连接
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {nodes.length > 0 && onSave && (
            <Button
              size="sm"
              variant={saveStatus === 'success' ? 'default' : 'outline'}
              onClick={handleSaveToBackend}
              disabled={isSaving}
              className={
                saveStatus === 'success' 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white' 
                  : saveStatus === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                    : ''
              }
            >
              {isSaving ? (
                <><div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary mr-2"/>保存中</>
              ) : saveStatus === 'success' ? (
                <>已保存 ✓</>
              ) : saveStatus === 'error' ? (
                <>保存失败 ✗</>
              ) : (
                <>💾 保存修改</>
              )}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={onGenerate}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <><div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary mr-2"/>生成中</>
            ) : (
              <><CircuitBoardIcon className="h-4 w-4 mr-2"/>AI生成链路</>
            )}
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative bg-muted/20">
        <div 
          ref={containerRef} 
          className="w-full h-full"
        />

        {nodes.length === 0 && !isGenerating && (
          <div className="absolute inset-0 flex items-center justify-center bg-background">
            <div className="text-center max-w-md">
              <CircuitBoardIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground"/>
              <p className="text-foreground font-medium mb-1">暂无链路内容</p>
              <p className="text-muted-foreground text-sm mb-4">点击下方按钮，根据对话内容生成链路图</p>
              <Button size="sm" onClick={onGenerate}>
                AI生成链路
              </Button>
            </div>
          </div>
        )}

        <div className="absolute bottom-4 right-4 flex flex-col gap-1 text-xs text-muted-foreground bg-background/90 px-3 py-2 rounded-md border border-border shadow-sm backdrop-blur-sm">
          <span>🖱️ 双击节点可改名</span>
          <span>🔗 双击连线可改标签</span>
          <span>✋ 拖拽节点可移动位置</span>
          <span>🗑️ 右键可删除元素</span>
          <span>🔍 滚轮可缩放视图</span>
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
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveNode()}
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
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveEdge()}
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

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <p className="text-sm text-foreground">
              确定要删除这个{deleteTarget?.type === 'node' ? '设备节点' : '连线'}吗？
              此操作无法撤销。
            </p>
            {deleteTarget?.type === 'node' && (
              <p className="text-xs text-muted-foreground mt-2">
                注意：删除设备节点时，相关的连线也会一并删除
              </p>
            )}
          </div>
          
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              删除
            </Button>
          </div>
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

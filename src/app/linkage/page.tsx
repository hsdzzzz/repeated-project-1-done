'use client';

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  Handle,
  Position,
  Connection,
  Edge,
  Node,
  MarkerType,
  Panel,
  useReactFlow,
} from 'reactflow';
import { toPng } from 'html-to-image';
import 'reactflow/dist/style.css';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Save,
  Download,
  Undo,
  Redo,
  Trash2,
  Copy,
  Plus,
  Layers,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Search,
  Settings,
  Maximize2,
  Minimize2,
  X,
  ChevronDown,
  ChevronRight,
  Square,
  Circle,
  Diamond,
  Triangle,
  ArrowRight,
  Type,
  Palette,
  Box,
  Monitor,
  Layers as LayersIcon,
  Cpu,
  Terminal,
  HardDrive,
  Router,
  Server,
  Network,
  Zap,
  FileImage,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  FolderOpen,
  Check,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useRouter } from 'next/navigation';

// 形状类型
type ShapeType = 'rectangle' | 'roundedRect' | 'ellipse' | 'diamond' | 'triangle' | 'arrow' | 'camera' | 'switcher' | 'mixer' | 'encoder' | 'decoder' | 'recorder' | 'monitor' | 'router' | 'computer' | 'network';

// 形状分类
interface ShapeCategory {
  id: string;
  name: string;
  shapes: ShapeItem[];
}

interface ShapeItem {
  type: ShapeType;
  name: string;
  icon: any;
  color: string;
  defaultWidth: number;
  defaultHeight: number;
}

// 自定义节点数据
interface CustomNodeData {
  label: string;
  shapeType: ShapeType;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  textColor: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
  opacity: number;
  shadow: boolean;
  shadowColor: string;
  shadowOffset: { x: number; y: number };
  shadowBlur: number;
  rotation: number;
  zIndex: number;
}

// 形状配置
const shapeCategories: ShapeCategory[] = [
  {
    id: 'basic',
    name: '基础形状',
    shapes: [
      { type: 'rectangle', name: '矩形', icon: Square, color: '#6366f1', defaultWidth: 120, defaultHeight: 80 },
      { type: 'roundedRect', name: '圆角矩形', icon: Box, color: '#8b5cf6', defaultWidth: 120, defaultHeight: 80 },
      { type: 'ellipse', name: '椭圆', icon: Circle, color: '#ec4899', defaultWidth: 120, defaultHeight: 80 },
      { type: 'diamond', name: '菱形', icon: Diamond, color: '#f59e0b', defaultWidth: 120, defaultHeight: 80 },
      { type: 'triangle', name: '三角形', icon: Triangle, color: '#10b981', defaultWidth: 120, defaultHeight: 80 },
      { type: 'arrow', name: '箭头', icon: ArrowRight, color: '#06b6d4', defaultWidth: 120, defaultHeight: 40 },
    ],
  },
  {
    id: 'av',
    name: '音视频设备',
    shapes: [
      { type: 'camera', name: '摄像机', icon: Monitor, color: '#3b82f6', defaultWidth: 100, defaultHeight: 80 },
      { type: 'switcher', name: '切换台', icon: Box, color: '#8b5cf6', defaultWidth: 120, defaultHeight: 80 },
      { type: 'mixer', name: '调音台', icon: LayersIcon, color: '#10b981', defaultWidth: 120, defaultHeight: 80 },
      { type: 'encoder', name: '编码器', icon: Cpu, color: '#f59e0b', defaultWidth: 100, defaultHeight: 80 },
      { type: 'decoder', name: '解码器', icon: Terminal, color: '#ef4444', defaultWidth: 100, defaultHeight: 80 },
      { type: 'recorder', name: '录制设备', icon: HardDrive, color: '#06b6d4', defaultWidth: 100, defaultHeight: 80 },
      { type: 'monitor', name: '监视器', icon: Monitor, color: '#6366f1', defaultWidth: 100, defaultHeight: 80 },
      { type: 'router', name: '路由器', icon: Router, color: '#14b8a6', defaultWidth: 100, defaultHeight: 80 },
      { type: 'computer', name: '计算机', icon: Server, color: '#ec4899', defaultWidth: 100, defaultHeight: 80 },
      { type: 'network', name: '网络设备', icon: Network, color: '#a855f7', defaultWidth: 100, defaultHeight: 80 },
    ],
  },
];

// 获取形状图标颜色
const getShapeIconColor = (type: ShapeType) => {
  const allShapes = shapeCategories.flatMap(cat => cat.shapes);
  const shape = allShapes.find(s => s.type === type);
  return shape?.color || '#6366f1';
};

// 获取形状图标
const getShapeIcon = (type: ShapeType) => {
  const allShapes = shapeCategories.flatMap(cat => cat.shapes);
  const shape = allShapes.find(s => s.type === type);
  return shape?.icon || Square;
};

// 自定义形状节点组件
const CustomShapeNode = ({ data, selected }: { data: CustomNodeData; selected: boolean }) => {
  const Icon = getShapeIcon(data.shapeType);
  
  const getShapePath = (type: ShapeType, width: number, height: number) => {
    const w = width;
    const h = height;
    
    switch (type) {
      case 'rectangle':
        return `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
      case 'roundedRect':
        const r = 8;
        return `M ${r} 0 L ${w-r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h-r} Q ${w} ${h} ${w-r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h-r} L 0 ${r} Q 0 0 ${r} 0 Z`;
      case 'ellipse':
        return '';
      case 'diamond':
        return `M ${w/2} 0 L ${w} ${h/2} L ${w/2} ${h} L 0 ${h/2} Z`;
      case 'triangle':
        return `M ${w/2} 0 L ${w} ${h} L 0 ${h} Z`;
      default:
        return `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
    }
  };

  const nodeStyle: React.CSSProperties = {
    opacity: data.opacity,
    transform: `rotate(${data.rotation}deg)`,
  };

  const shapeStyle: React.CSSProperties = {
    fill: data.fillColor,
    stroke: data.strokeColor,
    strokeWidth: data.strokeWidth,
    strokeDasharray: data.strokeStyle === 'dashed' ? '5,5' : data.strokeStyle === 'dotted' ? '2,2' : 'none',
    filter: data.shadow ? `drop-shadow(${data.shadowOffset.x}px ${data.shadowOffset.y}px ${data.shadowBlur}px ${data.shadowColor})` : 'none',
  };

  return (
    <div style={nodeStyle} className="relative group">
      {/* 8个连接点 - 左上 */}
      <Handle
        type="source"
        position={Position.Top}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '10%', top: 0 }}
      />
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '10%', top: 0 }}
      />
      
      {/* 8个连接点 - 上中 */}
      <Handle
        type="source"
        position={Position.Top}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      
      {/* 8个连接点 - 右上 */}
      <Handle
        type="source"
        position={Position.Top}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '90%', top: 0 }}
      />
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '90%', top: 0 }}
      />
      
      {/* 8个连接点 - 右中 */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      <Handle
        type="target"
        position={Position.Right}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      
      {/* 8个连接点 - 右下 */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '90%', top: 0 }}
      />
      <Handle
        type="target"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '90%', top: 0 }}
      />
      
      {/* 8个连接点 - 下中 */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      <Handle
        type="target"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      
      {/* 8个连接点 - 左下 */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '10%', top: 0 }}
      />
      <Handle
        type="target"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
        style={{ left: '10%', top: 0 }}
      />
      
      {/* 8个连接点 - 左中 */}
      <Handle
        type="source"
        position={Position.Left}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-primary !border-2 !border-background !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      
      {/* 形状 */}
      <div className="relative">
        {data.shapeType === 'ellipse' ? (
          <svg width="100%" height="100%" viewBox="0 0 120 80" preserveAspectRatio="none">
            <ellipse
              cx="60"
              cy="40"
              rx="58"
              ry="38"
              style={shapeStyle}
            />
          </svg>
        ) : (
          <svg width="100%" height="100%" viewBox="0 0 120 80" preserveAspectRatio="none">
            <path d={getShapePath(data.shapeType, 120, 80)} style={shapeStyle} />
          </svg>
        )}
        
        {/* 形状图标 */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
          <div 
            className="p-1 rounded-lg"
            style={{ backgroundColor: data.fillColor === '#ffffff' ? 'hsl(var(--muted))' : 'transparent' }}
          >
            <Icon 
              className="w-5 h-5" 
              style={{ color: '#ffffff' }}
            />
          </div>
          
          {/* 文字标签 */}
          {data.label && (
            <div 
              className="pointer-events-none"
              style={{
                color: data.textColor,
                fontSize: `${data.fontSize - 2}px`,
                fontWeight: data.fontWeight,
                fontStyle: data.fontStyle,
              }}
            >
              <span className="px-1 text-center leading-tight">{data.label}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 节点类型
const nodeTypes = {
  customShape: CustomShapeNode,
};

// 历史记录类型
interface HistoryState {
  nodes: Node[];
  edges: Edge[];
}

// 主页面组件
const DrawIoPageContent = () => {
  const router = useRouter();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { getNodes, getEdges, setNodes, setEdges, zoomIn, zoomOut, fitView, toObject } = useReactFlow();
  
  // 面板状态
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [activeCategory, setActiveCategory] = useState('basic');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  
  // 历史记录
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  
  // ReactFlow状态
  const [nodes, , onNodesChange] = useNodesState([]);
  const [edges, , onEdgesChange] = useEdgesState([]);
  
  // 通知状态
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // 显示通知
  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // 保存当前状态到历史记录
  const saveToHistory = useCallback(() => {
    const currentState: HistoryState = {
      nodes: getNodes(),
      edges: getEdges(),
    };
    
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(currentState);
    
    // 限制历史记录数量
    if (newHistory.length > 50) {
      newHistory.shift();
    }
    
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [getNodes, getEdges, history, historyIndex]);

  // 撤销
  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      const state = history[newIndex];
      setNodes(state.nodes);
      setEdges(state.edges);
      setHistoryIndex(newIndex);
    }
  }, [historyIndex, history, setNodes, setEdges]);

  // 重做
  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      const state = history[newIndex];
      setNodes(state.nodes);
      setEdges(state.edges);
      setHistoryIndex(newIndex);
    }
  }, [historyIndex, history, setNodes, setEdges]);

  // 添加形状
  const addShape = useCallback((shape: ShapeItem) => {
    const newNode: Node<CustomNodeData> = {
      id: `shape-${Date.now()}`,
      type: 'customShape',
      position: { x: 200 + Math.random() * 200, y: 200 + Math.random() * 200 },
      data: {
        label: shape.name,
        shapeType: shape.type,
        fillColor: shape.color,
        strokeColor: '#ffffff',
        strokeWidth: 2,
        strokeStyle: 'solid',
        textColor: '#ffffff',
        fontSize: 14,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textAlign: 'center',
        opacity: 1,
        shadow: false,
        shadowColor: 'rgba(0,0,0,0.3)',
        shadowOffset: { x: 2, y: 2 },
        shadowBlur: 4,
        rotation: 0,
        zIndex: 0,
      },
      style: {
        width: shape.defaultWidth,
        height: shape.defaultHeight,
      },
    };

    setNodes((nds) => [...nds, newNode]);
    saveToHistory();
  }, [setNodes, saveToHistory]);

  // 连接验证
  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => addEdge({
        ...params,
        animated: false,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#a78bfa' },
        style: { stroke: '#a78bfa', strokeWidth: 2 },
        type: 'straight',
      }, eds));
      saveToHistory();
    },
    [setEdges, saveToHistory]
  );

  // 节点选择变化
  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNodeId(node.id);
  }, []);

  // 画布点击取消选择
  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  // 获取选中的节点
  const selectedNode = useMemo(() => {
    return nodes.find((n) => n.id === selectedNodeId);
  }, [nodes, selectedNodeId]);

  // 更新选中节点的属性
  const updateSelectedNode = useCallback((updates: Partial<CustomNodeData>) => {
    if (!selectedNodeId) return;
    
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === selectedNodeId) {
          return {
            ...node,
            data: {
              ...node.data,
              ...updates,
            },
          };
        }
        return node;
      })
    );
    saveToHistory();
  }, [selectedNodeId, setNodes, saveToHistory]);

  // 删除选中的节点
  const deleteSelectedNode = useCallback(() => {
    if (!selectedNodeId) return;
    
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
    saveToHistory();
  }, [selectedNodeId, setNodes, setEdges, saveToHistory]);

  // 导出为PNG
  const exportToPng = useCallback(() => {
    if (!reactFlowWrapper.current) {
      alert('无法找到画布元素');
      return;
    }

    const element = reactFlowWrapper.current;
    
    toPng(element, {
      backgroundColor: '#ffffff',
      cacheBust: true,
      pixelRatio: 2,
      quality: 1.0,
    })
      .then((dataUrl) => {
        const link = document.createElement('a');
        link.download = `linkage-diagram-${Date.now()}.png`;
        link.href = dataUrl;
        link.click();
        showNotification('PNG导出成功！', 'success');
      })
      .catch((error) => {
        console.error('导出失败:', error);
        showNotification('PNG导出失败', 'error');
      });
  }, [showNotification]);

  // 保存项目
  const saveProject = useCallback(() => {
    const flowObject = toObject();
    localStorage.setItem('linkage-project', JSON.stringify(flowObject));
    alert('项目已保存！');
  }, [toObject]);

  // 加载项目
  const loadProject = useCallback(() => {
    const saved = localStorage.getItem('linkage-project');
    if (saved) {
      const flowObject = JSON.parse(saved);
      setNodes(flowObject.nodes || []);
      setEdges(flowObject.edges || []);
      saveToHistory();
      alert('项目已加载！');
    }
  }, [setNodes, setEdges, saveToHistory]);

  // 初始化历史记录
  useEffect(() => {
    if (historyIndex === -1) {
      saveToHistory();
    }
  }, []);

  // 自动加载从首页传递过来的链路数据
  useEffect(() => {
    const saved = localStorage.getItem('linkage-to-edit');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        
        // 转换首页的链路数据格式到 React Flow 格式
        const convertedNodes: any[] = (data.nodes || []).map((node: any, index: number) => ({
          id: node.id,
          type: 'custom',
          position: node.position || { x: 100 + (index % 5) * 200, y: 100 + Math.floor(index / 5) * 150 },
          data: {
            label: node.name || node.type || '设备',
            deviceType: node.type,
            // 确保所有数值字段都有默认值，并且颜色适配深色主题
            shape: 'rectangle',
            width: 180,
            height: 80,
            fillColor: node.color || '#6366f1',
            strokeColor: '#ffffff',
            strokeWidth: 2,
            strokeStyle: 'solid',
            opacity: 1,
            shadow: false,
            shadowColor: '#000000',
            shadowBlur: 5,
            shadowOffsetX: 0,
            shadowOffsetY: 2,
            textColor: '#ffffff',
            fontSize: 14,
            fontWeight: 'normal',
            textAlign: 'center',
            textVerticalAlign: 'middle',
            padding: 10,
            icon: '',
            iconPosition: 'left',
            borderRadius: 8,
            gradient: false,
            gradientColor1: '#ffffff',
            gradientColor2: '#f0f0f0',
            gradientAngle: 135,
            ...node,
          },
        }));
        
        const convertedEdges: any[] = (data.connections || []).map((conn: any) => ({
          id: conn.id,
          source: conn.from,
          target: conn.to,
          label: conn.label,
          type: 'straight',
          animated: conn.lineStyle === 'dashed',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#a78bfa' },
          style: { 
            stroke: conn.color || '#a78bfa',
            strokeWidth: 2,
          },
        }));
        
        // 设置转换后的数据
        if (convertedNodes.length > 0) {
          setNodes(convertedNodes);
        }
        if (convertedEdges.length > 0) {
          setEdges(convertedEdges);
        }
        
        // 清除 localStorage 中的数据，避免重复加载
        localStorage.removeItem('linkage-to-edit');
        
        // 保存到历史记录
        saveToHistory();
        
        showNotification('已加载链路数据，可开始编辑', 'success');
      } catch (error) {
        console.error('加载链路数据失败:', error);
        showNotification('加载链路数据失败', 'error');
      }
    }
  }, [setNodes, setEdges, saveToHistory, showNotification]);

  // 过滤形状
  const filteredShapes = useMemo(() => {
    const category = shapeCategories.find(c => c.id === activeCategory);
    if (!category) return [];
    
    if (!searchQuery) return category.shapes;
    
    return category.shapes.filter(shape =>
      shape.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [activeCategory, searchQuery]);

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* 顶部菜单栏 */}
      <div className="border-b border-border bg-background">
        <div className="flex items-center justify-between px-4 py-2">
          {/* 左侧菜单 */}
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => router.push('/')}>
              <ArrowRight className="w-4 h-4 rotate-180 mr-1" />
              返回
            </Button>
            <Separator orientation="vertical" className="h-6" />
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">文件</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={saveProject}>
                  <Save className="w-4 h-4 mr-2" />
                  保存
                </DropdownMenuItem>
                <DropdownMenuItem onClick={loadProject}>
                  <FolderOpen className="w-4 h-4 mr-2" />
                  打开
                </DropdownMenuItem>
                <DropdownMenuItem onClick={exportToPng}>
                  <Download className="w-4 h-4 mr-2" />
                  导出PNG
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">编辑</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={handleUndo} disabled={historyIndex <= 0}>
                  <Undo className="w-4 h-4 mr-2" />
                  撤销
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleRedo} disabled={historyIndex >= history.length - 1}>
                  <Redo className="w-4 h-4 mr-2" />
                  重做
                </DropdownMenuItem>
                <DropdownMenuItem onClick={deleteSelectedNode} disabled={!selectedNodeId}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  删除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">视图</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => zoomIn()}>
                  <ZoomIn className="w-4 h-4 mr-2" />
                  放大
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => zoomOut()}>
                  <ZoomOut className="w-4 h-4 mr-2" />
                  缩小
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => fitView()}>
                  <Maximize2 className="w-4 h-4 mr-2" />
                  适应视图
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* 中间工具栏 */}
          <div className="flex items-center gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={handleUndo} disabled={historyIndex <= 0}>
                    <Undo className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>撤销</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={handleRedo} disabled={historyIndex >= history.length - 1}>
                    <Redo className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>重做</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <Separator orientation="vertical" className="h-6" />

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={saveProject}>
                    <Save className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>保存</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={exportToPng}>
                    <FileImage className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>导出PNG</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <Separator orientation="vertical" className="h-6" />

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => zoomIn()}>
                    <ZoomIn className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>放大</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => zoomOut()}>
                    <ZoomOut className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>缩小</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => fitView()}>
                    <Maximize2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>适应视图</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {/* 右侧面板切换 */}
          <div className="flex items-center gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant={showLeftPanel ? 'default' : 'ghost'} 
                    size="icon" 
                    onClick={() => setShowLeftPanel(!showLeftPanel)}
                  >
                    <Layers className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>形状库</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant={showRightPanel ? 'default' : 'ghost'} 
                    size="icon" 
                    onClick={() => setShowRightPanel(!showRightPanel)}
                  >
                    <Settings className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>属性面板</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </div>

      {/* 通知 */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg ${
              notification.type === 'success' ? 'bg-green-500' :
              notification.type === 'error' ? 'bg-red-500' :
              'bg-blue-500'
            } text-white`}
          >
            <div className="flex items-center gap-2">
              {notification.type === 'success' && <Check className="w-4 h-4" />}
              {notification.type === 'error' && <AlertTriangle className="w-4 h-4" />}
              {notification.type === 'info' && <Info className="w-4 h-4" />}
              <span>{notification.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 主内容区域 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左侧形状面板 */}
        <AnimatePresence mode="wait">
          {showLeftPanel && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 260, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="border-r border-border bg-background shrink-0 overflow-hidden"
            >
              <div className="flex flex-col h-full">
                {/* 分类标签 */}
                <div className="p-2 border-b border-border">
                  <Tabs value={activeCategory} onValueChange={setActiveCategory}>
                    <TabsList className="w-full">
                      {shapeCategories.map((cat) => (
                        <TabsTrigger key={cat.id} value={cat.id} className="flex-1">
                          {cat.name}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </div>

                {/* 搜索框 */}
                <div className="p-2 border-b border-border">
                  <div className="relative">
                    <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="搜索形状..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>

                {/* 形状网格 */}
                <ScrollArea className="flex-1 p-2">
                  <div className="grid grid-cols-2 gap-2">
                    {filteredShapes.map((shape) => (
                      <motion.div
                        key={shape.type}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <Button
                          variant="outline"
                          className="flex flex-col items-center gap-2 h-auto py-4 w-full"
                          onClick={() => addShape(shape)}
                        >
                          <div 
                            className="w-10 h-10 rounded-lg flex items-center justify-center shadow-md"
                            style={{ backgroundColor: shape.color }}
                          >
                            <shape.icon className="w-5 h-5 text-white" />
                          </div>
                          <span className="text-xs">{shape.name}</span>
                        </Button>
                      </motion.div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 中央画布 */}
        <div className="flex-1 relative" ref={reactFlowWrapper}>
          {!showLeftPanel && (
            <Button
              variant="outline"
              size="sm"
              className="absolute left-4 top-4 z-10"
              onClick={() => setShowLeftPanel(true)}
            >
              <Layers className="w-4 h-4 mr-2" />
              形状库
            </Button>
          )}
          
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            fitView
            className="bg-muted/30"
            defaultEdgeOptions={{
              type: 'straight',
              animated: false,
              markerEnd: { type: MarkerType.ArrowClosed, color: '#a78bfa' },
              style: { 
                stroke: '#a78bfa', 
                strokeWidth: 2,
              },
            }}
          >
            <Background color="hsl(var(--border))" gap={20} />
            <Controls />
            <Panel position="top-left" className="bg-background/90 p-2 rounded-lg border border-border m-2">
              <div className="text-xs text-muted-foreground">
                {nodes.length} 个形状, {edges.length} 条连接
              </div>
            </Panel>
          </ReactFlow>
        </div>

        {/* 右侧属性面板 */}
        <AnimatePresence mode="wait">
          {showRightPanel && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="border-l border-border bg-background shrink-0 overflow-hidden"
            >
              <div className="flex flex-col h-full">
                <div className="p-3 border-b border-border">
                  <h3 className="font-medium flex items-center gap-2">
                    <Settings className="w-4 h-4" />
                    属性
                  </h3>
                </div>

                <ScrollArea className="flex-1">
                  {selectedNode ? (
                    <div className="p-3 space-y-6">
                      {/* 样式标签页 */}
                      <Tabs defaultValue="style">
                        <TabsList className="w-full">
                          <TabsTrigger value="style" className="flex-1">
                            <Palette className="w-3 h-3 mr-1" />
                            样式
                          </TabsTrigger>
                          <TabsTrigger value="text" className="flex-1">
                            <Type className="w-3 h-3 mr-1" />
                            文字
                          </TabsTrigger>
                          <TabsTrigger value="position" className="flex-1">
                            <Maximize2 className="w-3 h-3 mr-1" />
                            位置
                          </TabsTrigger>
                        </TabsList>

                        {/* 样式设置 */}
                        <TabsContent value="style" className="space-y-4 mt-4">
                          {/* 填充颜色 */}
                          <div className="space-y-2">
                            <Label className="text-xs">填充颜色</Label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={(selectedNode.data as CustomNodeData).fillColor}
                                onChange={(e) => updateSelectedNode({ fillColor: e.target.value })}
                                className="w-10 h-8 rounded cursor-pointer"
                              />
                              <Input
                                value={(selectedNode.data as CustomNodeData).fillColor}
                                onChange={(e) => updateSelectedNode({ fillColor: e.target.value })}
                                className="h-8 text-xs"
                              />
                            </div>
                          </div>

                          {/* 边框颜色 */}
                          <div className="space-y-2">
                            <Label className="text-xs">边框颜色</Label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={(selectedNode.data as CustomNodeData).strokeColor}
                                onChange={(e) => updateSelectedNode({ strokeColor: e.target.value })}
                                className="w-10 h-8 rounded cursor-pointer"
                              />
                              <Input
                                value={(selectedNode.data as CustomNodeData).strokeColor}
                                onChange={(e) => updateSelectedNode({ strokeColor: e.target.value })}
                                className="h-8 text-xs"
                              />
                            </div>
                          </div>

                          {/* 边框宽度 */}
                          <div className="space-y-2">
                            <Label className="text-xs">边框宽度</Label>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const current = (selectedNode.data as CustomNodeData).strokeWidth;
                                  if (current > 0) updateSelectedNode({ strokeWidth: current - 1 });
                                }}
                              >
                                -
                              </Button>
                              <Input
                                type="number"
                                value={(selectedNode.data as CustomNodeData).strokeWidth}
                                onChange={(e) => updateSelectedNode({ strokeWidth: parseInt(e.target.value) || 0 })}
                                className="h-8 text-center"
                                min={0}
                                max={10}
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const current = (selectedNode.data as CustomNodeData).strokeWidth;
                                  if (current < 10) updateSelectedNode({ strokeWidth: current + 1 });
                                }}
                              >
                                +
                              </Button>
                            </div>
                          </div>

                          {/* 边框样式 */}
                          <div className="space-y-2">
                            <Label className="text-xs">边框样式</Label>
                            <div className="flex gap-2">
                              <Button
                                variant={(selectedNode.data as CustomNodeData).strokeStyle === 'solid' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ strokeStyle: 'solid' })}
                              >
                                实线
                              </Button>
                              <Button
                                variant={(selectedNode.data as CustomNodeData).strokeStyle === 'dashed' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ strokeStyle: 'dashed' })}
                              >
                                虚线
                              </Button>
                              <Button
                                variant={(selectedNode.data as CustomNodeData).strokeStyle === 'dotted' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ strokeStyle: 'dotted' })}
                              >
                                点线
                              </Button>
                            </div>
                          </div>

                          {/* 透明度 */}
                          <div className="space-y-2">
                            <Label className="text-xs">透明度</Label>
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                value={Math.round((selectedNode.data as CustomNodeData).opacity * 100)}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 100;
                                  updateSelectedNode({ opacity: Math.max(0, Math.min(100, val)) / 100 });
                                }}
                                className="h-8"
                                min={0}
                                max={100}
                              />
                              <span className="text-xs text-muted-foreground">%</span>
                            </div>
                          </div>

                          {/* 阴影 */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs">阴影</Label>
                              <Switch
                                checked={(selectedNode.data as CustomNodeData).shadow}
                                onCheckedChange={(checked) => updateSelectedNode({ shadow: checked })}
                              />
                            </div>
                            {(selectedNode.data as CustomNodeData).shadow && (
                              <div className="space-y-3 pt-2">
                                <div className="space-y-2">
                                  <Label className="text-xs">阴影颜色</Label>
                                  <input
                                    type="color"
                                    value={(selectedNode.data as CustomNodeData).shadowColor.replace('rgba(0,0,0,0.3)', '#000000')}
                                    onChange={(e) => updateSelectedNode({ shadowColor: e.target.value })}
                                    className="w-full h-8 rounded cursor-pointer"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <Label className="text-xs">阴影模糊</Label>
                                  <Input
                                    type="number"
                                    value={(selectedNode.data as CustomNodeData).shadowBlur}
                                    onChange={(e) => updateSelectedNode({ shadowBlur: parseInt(e.target.value) || 0 })}
                                    className="h-8"
                                    min={0}
                                    max={20}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </TabsContent>

                        {/* 文字设置 */}
                        <TabsContent value="text" className="space-y-4 mt-4">
                          {/* 文字内容 */}
                          <div className="space-y-2">
                            <Label className="text-xs">文字内容</Label>
                            <Input
                              value={(selectedNode.data as CustomNodeData).label}
                              onChange={(e) => updateSelectedNode({ label: e.target.value })}
                              placeholder="输入文字..."
                            />
                          </div>

                          {/* 文字颜色 */}
                          <div className="space-y-2">
                            <Label className="text-xs">文字颜色</Label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={(selectedNode.data as CustomNodeData).textColor}
                                onChange={(e) => updateSelectedNode({ textColor: e.target.value })}
                                className="w-10 h-8 rounded cursor-pointer"
                              />
                              <Input
                                value={(selectedNode.data as CustomNodeData).textColor}
                                onChange={(e) => updateSelectedNode({ textColor: e.target.value })}
                                className="h-8 text-xs"
                              />
                            </div>
                          </div>

                          {/* 字体大小 */}
                          <div className="space-y-2">
                            <Label className="text-xs">字体大小</Label>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const current = (selectedNode.data as CustomNodeData).fontSize;
                                  if (current > 8) updateSelectedNode({ fontSize: current - 1 });
                                }}
                              >
                                -
                              </Button>
                              <Input
                                type="number"
                                value={(selectedNode.data as CustomNodeData).fontSize}
                                onChange={(e) => updateSelectedNode({ fontSize: parseInt(e.target.value) || 14 })}
                                className="h-8 text-center"
                                min={8}
                                max={32}
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const current = (selectedNode.data as CustomNodeData).fontSize;
                                  if (current < 32) updateSelectedNode({ fontSize: current + 1 });
                                }}
                              >
                                +
                              </Button>
                              <span className="text-xs text-muted-foreground">px</span>
                            </div>
                          </div>

                          {/* 字体样式 */}
                          <div className="space-y-2">
                            <Label className="text-xs">字体样式</Label>
                            <div className="flex gap-2">
                              <Button
                                variant={(selectedNode.data as CustomNodeData).fontWeight === 'normal' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ fontWeight: 'normal' })}
                              >
                                正常
                              </Button>
                              <Button
                                variant={(selectedNode.data as CustomNodeData).fontWeight === 'bold' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ fontWeight: 'bold' })}
                              >
                                粗体
                              </Button>
                            </div>
                          </div>

                          {/* 文字对齐 */}
                          <div className="space-y-2">
                            <Label className="text-xs">文字对齐</Label>
                            <div className="flex gap-2">
                              <Button
                                variant={(selectedNode.data as CustomNodeData).textAlign === 'left' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ textAlign: 'left' })}
                              >
                                <AlignLeft className="w-3 h-3" />
                              </Button>
                              <Button
                                variant={(selectedNode.data as CustomNodeData).textAlign === 'center' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ textAlign: 'center' })}
                              >
                                <AlignCenter className="w-3 h-3" />
                              </Button>
                              <Button
                                variant={(selectedNode.data as CustomNodeData).textAlign === 'right' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => updateSelectedNode({ textAlign: 'right' })}
                              >
                                <AlignRight className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                        </TabsContent>

                        {/* 位置设置 */}
                        <TabsContent value="position" className="space-y-4 mt-4">
                          {/* 旋转角度 */}
                          <div className="space-y-2">
                            <Label className="text-xs">旋转角度</Label>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const current = (selectedNode.data as CustomNodeData).rotation;
                                  updateSelectedNode({ rotation: (current - 15 + 360) % 360 });
                                }}
                              >
                                ↺
                              </Button>
                              <Input
                                type="number"
                                value={(selectedNode.data as CustomNodeData).rotation}
                                onChange={(e) => {
                                  let val = parseInt(e.target.value) || 0;
                                  val = ((val % 360) + 360) % 360;
                                  updateSelectedNode({ rotation: val });
                                }}
                                className="h-8 text-center"
                                min={0}
                                max={359}
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const current = (selectedNode.data as CustomNodeData).rotation;
                                  updateSelectedNode({ rotation: (current + 15) % 360 });
                                }}
                              >
                                ↻
                              </Button>
                              <span className="text-xs text-muted-foreground">°</span>
                            </div>
                          </div>

                          {/* 删除按钮 */}
                          <Separator className="my-4" />
                          <Button
                            variant="destructive"
                            className="w-full"
                            onClick={deleteSelectedNode}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            删除形状
                          </Button>
                        </TabsContent>
                      </Tabs>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full py-12 text-muted-foreground">
                      <Settings className="w-12 h-12 mb-4 opacity-50" />
                      <p className="text-sm">选择一个形状</p>
                      <p className="text-xs">以编辑属性</p>
                    </div>
                  )}
                </ScrollArea>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// 主组件
export default function DrawIoPage() {
  return (
    <ReactFlowProvider>
      <DrawIoPageContent />
    </ReactFlowProvider>
  );
}

'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  loadProjectData,
  saveProjectData,
  deleteProjectData,
} from '@/lib/project-data';
import {
  extractWarningsFromAIContent,
} from '@/lib/parse-ai-content';
import {
  Send,
  Bot,
  User,
  Zap,
  FolderPlus,
  Trash2,
  CircuitBoard,
  Database,
  ChevronDown,
  ChevronRight,
  Folder,
  Layers,
  MessageSquare,
  Maximize2,
  Minimize2,
  AlertTriangle,
  RefreshCw,
  Download,
  Plus,
  Edit2,
  Link2,
  X,
  ArrowLeft,
  ArrowRight,
  MoreHorizontal,
  ExternalLink,
  Save,
  Home as HomeIcon,
  BookOpen,
  Search,
  FileSearch,
  Clock,
  CheckCircle2,
  Upload,
  Filter,
  Settings2,
  Cable,
  Square,
  FolderOpen,
  BookMarked,
  ShieldCheck,
  HardDrive,
  FileText,
  Code2,
  Bug,
  GraduationCap,
  Server,
  Wifi,
  Camera,
  MonitorSpeaker,
  Router,
  Settings,
  Sliders,
  MapPin,
  History,
  PlugZap,
  Star,
  Users,
  Lock,
  HelpCircle,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { detectIntent } from '@/lib/llm/chat-context';
import { parseAILinkageOutput } from '@/lib/llm/linkage-parser-client';
import dynamic from 'next/dynamic';
import { LinkageCytoscapeCanvas } from '@/components/linkage/LinkageCytoscapeCanvas';

// 可爱的开场白
const kawaiiWelcome = '您好呀~！☆ﾐ(o*･ω･)ﾉ 欢迎来到百练赋！♪\n\n我是你的多媒体运维小助手~! 可以帮你解决这些问题哦：\n\n✨ 直播技术（推流、转码、CDN优化）\n✨ 多媒体设备选型与配置\n✨ 网络架构设计与优化\n✨ 故障诊断与排查\n✨ 运维文档生成\n✨ 根据需求生成链路图~\n\n有需要尽管问我~！我会超级热情地帮助你的！(╯﹏╰)ノ';

// 自定义连接数据接口（与 ReactFlow Connection 区分）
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

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResizablePanels } from '@/components/ui/resizable-panels';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ZoneInterfaceLegend, ZoneForLegend, DeviceForLegend } from '@/components/ui/zone-interface-legend';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

interface Project {
  id: number;
  name: string;
  description: string;
  tasks: any[];
  status: string;
  created_at: string;
  updated_at: string;
}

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

type ViewMode = 'a' | 'b' | 'u';

// 数据兼容性处理函数：统一节点数据格式
function normalizeNodeData(data: any): DeviceNode[] {
  if (!data || !Array.isArray(data)) return [];
  
  return data.map((node: any) => {
    // 检查是否已经是标准格式
    if (node.id && node.name && node.type) {
      // 处理不同的位置字段格式
      if (node.position && typeof node.position.x === 'number' && typeof node.position.y === 'number') {
        return node;
      }
      // 如果有直接的 x, y 字段，转换为 position 格式
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        return {
          ...node,
          position: { x: node.x, y: node.y }
        };
      }
      // 默认位置
      return {
        ...node,
        position: node.position || { x: 0, y: 0 }
      };
    }
    // 如果不符合标准格式，跳过
    return null;
  }).filter((node): node is DeviceNode => node !== null);
}

export default function Home() {
  const router = useRouter();
  
  // 视图模式状态
  const [viewMode, setViewMode] = useState<ViewMode>('a');
  
  // A/B 内部二级标签
  const [aTab, setATab] = useState<'linkage'>('linkage');
  const [bTab, setBTab] = useState<'devices' | 'knowledge'>('devices');

  // AI对话状态
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: kawaiiWelcome,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  // AI回复打断控制
  const abortControllerRef = useRef<AbortController | null>(null);
  const [currentAssistantMessageId, setCurrentAssistantMessageId] = useState<string | null>(null);

  // 链路生成状态
  const [linkageNodes, setLinkageNodes] = useState<DeviceNode[]>([]);
  const [linkageConnections, setLinkageConnections] = useState<LinkageConnection[]>([]);
  const [linkageDescription, setLinkageDescription] = useState('');
  const [linkageWarnings, setLinkageWarnings] = useState<string[]>([]);
  const [isGeneratingLinkage, setIsGeneratingLinkage] = useState(false);
  const [selectedLinkageId, setSelectedLinkageId] = useState<number | null>(1);
  const [isLoadingConnections, setIsLoadingConnections] = useState(false);

  // 从 connections API 读取连接数据
  const loadConnectionsFromAPI = async (linkageId: number) => {
    setIsLoadingConnections(true);
    try {
      const response = await fetch(`/api/connections?linkageId=${linkageId}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      
      if (result.success && result.data.length > 0) {
        const connectionsData = result.data;
        
        // 从连接数据中提取设备ID
        const deviceIds = new Set<number>();
        connectionsData.forEach((conn: any) => {
          deviceIds.add(conn.sourceDeviceId);
          deviceIds.add(conn.targetDeviceId);
        });
        
        // 读取设备库数据获取设备信息
        const devicesResponse = await fetch('/api/devices');
        const devicesResult = await devicesResponse.json();
        const allDevices = devicesResult.success ? devicesResult.data : [];
        
        // 为设备分配位置（分层布局 - 整齐好看）
        const devicePositions: Record<number, { x: number; y: number }> = {};
        const deviceIdsArray = Array.from(deviceIds);
        
        // 按设备类型分层
        const inputLayer: number[] = [];    // 输入层：摄像机、话筒、播放器等
        const processLayer: number[] = [];  // 处理层：切换台、混音器、处理器等
        const outputLayer: number[] = [];   // 输出层：显示屏、音箱、录像机等
        
        deviceIdsArray.forEach((deviceId) => {
          const device = allDevices.find((d: any) => d.id === deviceId);
          const type = device?.type || '';
          
          if (type.includes('Camera') || type.includes('Microphone') || 
              type.includes('Player') || type.includes('摄像机') || 
              type.includes('话筒') || type.includes('播放器') || type.includes('声音类')) {
            inputLayer.push(deviceId);
          } else if (type.includes('Mixer') || type.includes('Switcher') || 
                     type.includes('Processor') || type.includes('混音器') || 
                     type.includes('切换台') || type.includes('处理器') || type.includes('切线类')) {
            processLayer.push(deviceId);
          } else {
            outputLayer.push(deviceId);
          }
        });
        
        // 每层从左到右排列
        const layerY = { input: 100, process: 350, output: 600 };
        const startX = 100;
        const spacing = 260;
        
        inputLayer.forEach((deviceId, index) => {
          devicePositions[deviceId] = { x: startX + index * spacing, y: layerY.input };
        });
        
        processLayer.forEach((deviceId, index) => {
          devicePositions[deviceId] = { x: startX + index * spacing, y: layerY.process };
        });
        
        outputLayer.forEach((deviceId, index) => {
          devicePositions[deviceId] = { x: startX + index * spacing, y: layerY.output };
        });
        
        // 对于没有分到层的设备，用网格布局兜底
        const unassignedDevices = deviceIdsArray.filter(id => !devicePositions[id]);
        let backupX = startX;
        let backupY = 850;
        unassignedDevices.forEach((deviceId) => {
          devicePositions[deviceId] = { x: backupX, y: backupY };
          backupX += spacing;
          if (backupX > 900) {
            backupX = startX;
            backupY += 200;
          }
        });
        
        // 构建设备节点
        const nodes: DeviceNode[] = deviceIdsArray.map((deviceId) => {
          const device = allDevices.find((d: any) => d.id === deviceId);
          return {
            id: String(deviceId),
            name: device?.name || `设备 ${deviceId}`,
            type: device?.type || 'Unknown',
            position: devicePositions[deviceId] || { x: 100, y: 100 },
            ports: device?.inputInterfaces?.map((iface: any) => iface.name).concat(device?.outputInterfaces?.map((iface: any) => iface.name) || []) || []
          };
        });
        
        // 构建连接
        const conns: LinkageConnection[] = connectionsData.map((conn: any, index: number) => ({
          id: `conn-${conn.id || index}`,
          from: String(conn.sourceDeviceId),
          to: String(conn.targetDeviceId),
          label: conn.sourceInterfaceName + ' → ' + conn.targetInterfaceName,
          type: 'SDI',
          color: '#4a9eff',
          lineStyle: 'solid' as const,
          arrowDirection: 'forward' as const
        }));
        
        setLinkageNodes(nodes);
        setLinkageConnections(conns);
      }
    } catch (error) {
      console.error('读取连接数据失败:', error);
    } finally {
      setIsLoadingConnections(false);
    }
  };

  // 页面加载时读取连接数据
  useEffect(() => {
    if (selectedLinkageId) {
      loadConnectionsFromAPI(selectedLinkageId);
    }
  }, [selectedLinkageId]);
  
  // 星际指挥台：新架构状态
  const [showDeviceList, setShowDeviceList] = useState(false);
  const [showAlertDropdown, setShowAlertDropdown] = useState(false);
  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const alertDropdownRef = useRef<HTMLDivElement>(null);
  
  // 拖动状态
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // 项目任务状态
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [tasksExpanded, setTasksExpanded] = useState(false);

  // 功能按钮状态
  const [deviceLibraryMode, setDeviceLibraryMode] = useState(false);

  // 分区和设备数据状态（用于图例展示）
  const [zones, setZones] = useState<ZoneForLegend[]>([]);
  const [devices, setDevices] = useState<DeviceForLegend[]>([]);
  const [detectedZoneNames, setDetectedZoneNames] = useState<string[]>([]);
  
  // B练赋数据状态
  const [bStats, setBStats] = useState({
    totalDevices: 0,
    networkDevices: 0,
    captureDevices: 0,
    playbackDevices: 0,
    onlineCount: 0,
    offlineCount: 0
  });
  const [bLoading, setBLoading] = useState(false);
  const [bError, setBError] = useState<string | null>(null);
  
  // 链路结果页图例显示状态（默认隐藏）
  const [linkageShowLegend, setLinkageShowLegend] = useState(false);

  // 加载分区和设备数据
  const loadZonesAndDevices = async () => {
    try {
      const [zonesRes, devicesRes] = await Promise.all([
        fetch('/api/zones'),
        fetch('/api/devices'),
      ]);
      
      const zonesData = await zonesRes.json();
      const devicesData = await devicesRes.json();
      
      if (zonesData.success) {
        setZones(zonesData.data.map((z: any) => ({
          id: z.id,
          name: z.name,
          type: z.type || 'fixed',
          fixedDeviceIds: z.fixedDeviceIds || [],
        })));
      }
      
      if (devicesData.success) {
        setDevices(devicesData.data.map((d: any) => ({
          id: d.id,
          name: d.name,
          nature: d.nature || 'temporary',
          inputInterfaces: d.inputInterfaces || [],
          outputInterfaces: d.outputInterfaces || [],
        })));
      }
    } catch (error) {
      console.error('Failed to load zones and devices:', error);
    }
  };

  // 加载B练赋统计数据（根据设备库模式选择查询优先级）
  const loadBStats = async () => {
    setBLoading(true);
    setBError(null);
    
    try {
      // 根据设备库模式选择优先级
      // 设备库模式开启：本地 → 飞书 → 网络
      // 设备库模式关闭：飞书 → 本地 → 网络
      const priority = deviceLibraryMode 
        ? 'local,feishu,network' 
        : 'feishu,local,network';
      
      const response = await fetch(`/api/devices/priority?priority=${priority}`);
      const result = await response.json();
      
      if (!result.success) {
        // 降级到普通API
        const devicesResponse = await fetch('/api/devices');
        const devicesResult = await devicesResponse.json();
        
        if (!devicesResult.success) {
          throw new Error('获取设备数据失败');
        }
        
        const allDevices = devicesResult.data;
        updateStats(allDevices);
      } else {
        const allDevices = result.data;
        updateStats(allDevices);
      }
      
    } catch (error) {
      console.error('Failed to load B stats:', error);
      setBError('数据加载失败，请重试');
    } finally {
      setBLoading(false);
    }
  };

  // 统计数据更新函数
  const updateStats = (allDevices: any[]) => {
    // 统计设备类型
    const networkTypes = ['网络类', '交换机', '路由器', '交换', '路由'];
    const captureTypes = ['视觉类', '摄像', '采集卡', '编码器', '摄像头', '摄像机'];
    const playbackTypes = ['播放设备', '解码器', '大屏', '显示', '显示器'];
    
    const networkDevices = allDevices.filter((d: any) => 
      networkTypes.some(t => d.type?.includes(t))
    );
    const captureDevices = allDevices.filter((d: any) => 
      captureTypes.some(t => d.type?.includes(t))
    );
    const playbackDevices = allDevices.filter((d: any) => 
      playbackTypes.some(t => d.type?.includes(t))
    );
    
    // 统计在线/离线（假设status字段）
    const onlineCount = allDevices.filter((d: any) => d.status === '可用' || d.status === 'online').length;
    const offlineCount = allDevices.length - onlineCount;
    
    setBStats({
      totalDevices: allDevices.length,
      networkDevices: networkDevices.length,
      captureDevices: captureDevices.length,
      playbackDevices: playbackDevices.length,
      onlineCount,
      offlineCount
    });
  };

  // 从对话消息中检测分区关键词
  const detectZoneKeywords = (content: string): string[] => {
    const detected: string[] = [];
    const lowerContent = content.toLowerCase();
    
    zones.forEach(zone => {
      // 检查分区名称
      if (lowerContent.includes(zone.name.toLowerCase())) {
        detected.push(zone.name);
      }
    });
    
    return detected;
  };

  const buildAgentContextSuffix = (intent: string): string => {
    const deviceList = linkageNodes.map(d =>
      `- ${d.name || d.type} (${d.type})${d.ip ? ` @ ${d.ip}` : ''}`
    ).join('\n');

    if (intent === 'linkage' && deviceList) {
      return `\n\n【当前画布设备】\n${deviceList}\n\n【连接关系】\n${linkageConnections.map(c => `${c.from} → ${c.to}${c.label ? ` (${c.label})` : ''}`).join('\n')}`;
    }
    if (deviceList) {
      return `\n\n【当前项目设备】\n${deviceList}`;
    }
    return '';
  };

  // 获取检测到的分区数据
  const getDetectedZones = (): ZoneForLegend[] => {
    if (detectedZoneNames.length === 0) return [];
    return zones.filter(z => detectedZoneNames.includes(z.name));
  };

  // 项目对话框状态
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [projectForm, setProjectForm] = useState({
    name: '',
    description: '',
  });

  // 模板对话框状态
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');

  // 加载项目列表
  const loadProjects = async () => {
    try {
      const response = await fetch('/api/projects');
      const result = await response.json();
      if (result.success) {
        // 按创建时间降序排序，最新的在前
        const sortedProjects = result.data.sort((a: any, b: any) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setProjects(sortedProjects);
        
        // 检查 localStorage 中是否有保存的项目ID
        const savedProjectId = localStorage.getItem('selected_project_id');
        let projectToSelect = null;
        
        if (savedProjectId) {
          // 尝试找到保存的项目
          projectToSelect = sortedProjects.find((p: any) => p.id === Number(savedProjectId));
        }
        
        // 如果没有保存的项目或保存的项目不存在，选择最新的项目
        if (!projectToSelect && sortedProjects.length > 0) {
          projectToSelect = sortedProjects[0];
        }
        
        if (projectToSelect) {
          setSelectedProject(projectToSelect);
          
          // 从服务端API加载项目数据
          const projectData = await loadProjectData(projectToSelect.id);
          
          if (projectData) {
            // 加载对话历史
            if (projectData.messages && projectData.messages.length > 0) {
              setMessages(projectData.messages.map((m: any) => ({
                ...m,
                timestamp: new Date(m.timestamp)
              })));
            } else {
              // 重置到初始状态
              setMessages([{
                id: '1',
                role: 'assistant',
                content: kawaiiWelcome,
                timestamp: new Date(),
              }]);
            }
            
            // 加载链路数据
            if (projectData.linkage) {
              const normalizedNodes = normalizeNodeData(projectData.linkage.devices || []);
              setLinkageNodes(normalizedNodes);
              setLinkageConnections(projectData.linkage.connections || []);
              setLinkageDescription(projectData.linkage.description || '');
              setLinkageWarnings(projectData.linkage.warnings || []);
            } else {
              setLinkageNodes([]);
              setLinkageConnections([]);
              setLinkageDescription('');
              setLinkageWarnings([]);
            }
          } else {
            // 没有项目数据，初始化为默认状态
            setMessages([{
              id: '1',
              role: 'assistant',
              content: kawaiiWelcome,
              timestamp: new Date(),
            }]);
            setLinkageNodes([]);
            setLinkageConnections([]);
            setLinkageDescription('');
            setLinkageWarnings([]);
          }
        }
      }
    } catch (error) {
      console.error('Failed to load projects:', error);
    }
  };

  useEffect(() => {
    loadProjects();
    loadZonesAndDevices();
    loadBStats();
  }, []);

  // 保存对话历史到服务端API
  useEffect(() => {
    if (selectedProject && messages.length > 1) { // 只在有选中项目时保存，保存除了初始欢迎消息之外的所有消息
      // 使用防抖保存
      const timeoutId = setTimeout(() => {
        saveProjectData(selectedProject.id, { messages });
      }, 500);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // 保存链路数据到服务端API
  useEffect(() => {
    if (selectedProject && (linkageNodes.length > 0 || linkageConnections.length > 0)) {
      const updatedLinkage = {
        devices: linkageNodes,
        connections: linkageConnections,
        description: linkageDescription,
        warnings: linkageWarnings,
        timestamp: new Date().toISOString(),
      };
      // 使用防抖保存
      const timeoutId = setTimeout(() => {
        saveProjectData(selectedProject.id, { linkage: updatedLinkage });
      }, 500);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkageNodes, linkageConnections, linkageDescription, linkageWarnings]);

  // 快捷键 Ctrl+Alt+T 切换任务面板
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key === 't') {
        e.preventDefault();
        setTasksExpanded((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // AI对话发送
  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const assistantMessage: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    };
    setCurrentAssistantMessageId(assistantMessage.id);
    setMessages((prev) => [...prev, assistantMessage]);

    const intent = detectIntent(input);

    try {
      const historyMessages = messages
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .slice(-10)
        .map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`)
        .join('\n');

      const context = `当前项目上下文:\n${buildAgentContextSuffix(intent)}\n\n历史对话:\n${historyMessages}`;

      const agentRes = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: input,
          context: context
        }),
        signal: abortController.signal,
      });

      if (!agentRes.ok) {
        const errData = await agentRes.json().catch(() => ({ error: '未知错误' }));
        throw new Error(errData.error || `服务错误 (${agentRes.status})`);
      }

      const data = await agentRes.json();
      setMessages(prev => prev.map(m =>
        m.id === assistantMessage.id
          ? { ...m, content: data.answer || '收到回复' }
          : m
      ));

      const finalContent = data.answer || '';
      const detected = detectZoneKeywords(finalContent);
      if (detected.length > 0) {
        setDetectedZoneNames(detected);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('AI回复已被用户打断');
      } else {
        console.error('Error sending message:', error);
        setMessages((prev) => {
          return prev.map((m) =>
            m.id === assistantMessage.id && m.content === ''
              ? { ...m, content: '抱歉，我遇到了一些问题，请稍后再试。' }
              : m
          );
        });
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
      setCurrentAssistantMessageId(null);
    }
  };

  // 停止AI回复生成
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  // 创建项目
  const createProject = async () => {
    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(projectForm),
      });

      const result = await response.json();
      if (result.success) {
        await loadProjects();
        setProjectDialogOpen(false);
        setProjectForm({ name: '', description: '' });
        
        // 自动选中新建的项目并初始化为空状态
        if (result.data && result.data.id) {
          const newProject = result.data;
          setSelectedProject(newProject);
          resetToInitialState();
          resetLinkageState();
        }
      }
    } catch (error) {
      console.error('Failed to create project:', error);
    }
  };

  // 删除项目
  const deleteProject = async (id: number) => {
    try {
      const response = await fetch(`/api/projects?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        // 删除项目的服务端数据
        await deleteProjectData(id);
        
        // 如果删除的是当前选中的项目，清空状态并清除保存的项目ID
        if (selectedProject?.id === id) {
          setSelectedProject(null);
          localStorage.removeItem('selected_project_id');
          resetToInitialState();
          resetLinkageState();
        }
        
        await loadProjects();
      }
    } catch (error) {
      console.error('Failed to delete project:', error);
    }
  };

  // 切换项目
  const handleSelectProject = async (project: Project) => {
    // 如果点击的是已选中的项目，不做处理
    if (selectedProject?.id === project.id) return;
    
    setSelectedProject(project);
    
    // 保存选中的项目ID到 localStorage
    localStorage.setItem('selected_project_id', project.id.toString());
    
    // 从服务端API加载项目数据
    const projectData = await loadProjectData(project.id);
    
    if (projectData) {
      // 加载对话历史
      if (projectData.messages && projectData.messages.length > 0) {
        setMessages(projectData.messages.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        })));
      } else {
        resetToInitialState();
      }
      
      // 加载链路数据
      if (projectData.linkage) {
        const normalizedNodes = normalizeNodeData(projectData.linkage.devices || []);
        setLinkageNodes(normalizedNodes);
        setLinkageConnections(projectData.linkage.connections || []);
        setLinkageDescription(projectData.linkage.description || '');
        setLinkageWarnings(projectData.linkage.warnings || []);
      } else {
        resetLinkageState();
      }
    } else {
      // 没有项目数据，重置状态
      resetToInitialState();
      resetLinkageState();
    }
  };

  // 重置到初始状态
  const resetToInitialState = () => {
    setMessages([{
      id: '1',
      role: 'assistant',
      content: kawaiiWelcome,
      timestamp: new Date(),
    }]);
  };

  // 重置链路状态
  const resetLinkageState = () => {
    setLinkageNodes([]);
    setLinkageConnections([]);
    setLinkageDescription('');
    setLinkageWarnings([]);
  };

  // 从模板库中匹配最合适的模板
  const findMatchingTemplate = async (requirement: string): Promise<any | null> => {
    try {
      // 获取所有模板
      const response = await fetch('/api/templates');
      if (!response.ok) return null;
      
      const result = await response.json();
      if (!result.success || !result.data || result.data.length === 0) {
        return null;
      }

      const templates = result.data;
      
      // 提取需求中的关键字
      const keywords = requirement
        .toLowerCase()
        .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, '')
        .split(/\s+/)
        .filter((word: string) => word.length > 1);

      if (keywords.length === 0) {
        return null;
      }

      // 计算每个模板的匹配分数
      const templateScores = templates.map((template: any) => {
        const templateText = `${template.name} ${template.description}`.toLowerCase();
        let score = 0;
        
        // 匹配name（权重更高）
        keywords.forEach((keyword: string) => {
          if (template.name.toLowerCase().includes(keyword)) {
            score += 3; // name匹配权重为3
          }
          if (template.description.toLowerCase().includes(keyword)) {
            score += 1; // description匹配权重为1
          }
        });

        return { template, score };
      });

      // 按分数排序
      templateScores.sort((a: any, b: any) => b.score - a.score);

      // 返回分数最高的模板（分数至少大于0）
      const bestMatch = templateScores.find((item: any) => item.score > 0);
      
      if (bestMatch) {
        console.log('✅ 找到匹配的模板:', bestMatch.template.name, '分数:', bestMatch.score);
        return bestMatch.template;
      }

      return null;
    } catch (error) {
      console.error('Failed to find matching template:', error);
      return null;
    }
  };

  // AI生成链路（星际指挥台专用入口）
  const handleGenerateLinkage = async () => {
    setIsGeneratingLinkage(true);
    try {
      await handleGenerateLinkageFromChat();
    } finally {
      setIsGeneratingLinkage(false);
    }
  };

  // AI生成链路（将对话内容生成链路图）
  const handleGenerateLinkageFromChat = async () => {
    const chatContent = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => `${m.role === 'user' ? '用户' : 'AI'}: ${m.content}`)
      .join('\n\n');
    
    // 从AI回复中提取预警内容
    const aiMessages = messages.filter((m) => m.role === 'assistant');
    const allAIContent = aiMessages.map((m) => m.content).join('\n\n');
    const extractedWarnings = extractWarningsFromAIContent(allAIContent);
    
    setViewMode('a');
    setIsGeneratingLinkage(true);
    
    // 如果开启了设备库模式，优先匹配模板
    if (deviceLibraryMode) {
      console.log('🔍 设备库模式已开启，开始匹配模板...');
      
      try {
        const matchedTemplate = await findMatchingTemplate(chatContent);
        
        if (matchedTemplate) {
          console.log('✅ 使用匹配的模板生成链路图');
          
          // 使用模板数据
          const templateNodes = normalizeNodeData(matchedTemplate.nodes || []);
          const templateConnections = matchedTemplate.connections || [];
          
          // 为连接线添加完整的字段
          const connectionsWithDefaults = templateConnections.map((conn: Partial<LinkageConnection>, index: number) => ({
            id: conn.id || `conn-${Date.now()}-${index}`,
            from: conn.from || '',
            to: conn.to || '',
            label: conn.label || '',
            type: conn.type || 'unknown',
            color: conn.color || 'hsl(var(--primary))',
            lineStyle: conn.lineStyle || 'solid',
            arrowDirection: conn.arrowDirection || 'forward',
          } as LinkageConnection));
          
          // 合并模板预警和AI提取的预警
          const mergedWarnings = [...(matchedTemplate.warnings || []), ...extractedWarnings];
          
          setLinkageNodes(templateNodes);
          setLinkageConnections(connectionsWithDefaults);
          setLinkageDescription(matchedTemplate.description || '从模板库匹配的链路方案');
          setLinkageWarnings(mergedWarnings);
          setIsGeneratingLinkage(false);
          
          // 添加系统消息说明使用了模板
          const templateMessage: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content: `🎯 已从模板库找到匹配方案：**${matchedTemplate.name}**\n\n${matchedTemplate.description || ''}\n\n您可以在下方查看和编辑链路图。如需其他方案，可以关闭设备库模式后重新生成。`,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, templateMessage]);
          
          // 保存到localStorage
          localStorage.setItem('generatedLinkage', JSON.stringify({
            devices: templateNodes,
            connections: connectionsWithDefaults,
            description: matchedTemplate.description,
            warnings: mergedWarnings,
            timestamp: new Date().toISOString(),
          }));
          
          return; // 使用模板后直接返回，不继续走API流程
        } else {
          console.log('ℹ️ 未找到匹配的模板，正在通过AI生成链路方案...');
          
          const noMatchMessage: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content: '🔍 未找到匹配模板，正在调用AI生成链路方案...',
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, noMatchMessage]);

          try {
            const fullChat = messages
              .filter((m) => m.role === 'user' || m.role === 'assistant')
              .map((m) => `${m.role === 'user' ? '用户' : 'AI'}: ${m.content}`)
              .join('\n\n');

            const agentRes = await fetch('/api/agent/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                message: `${fullChat}\n\n请根据以上对话内容，生成链路拓扑方案。输出JSON格式包含nodes和connections数组。\n\n【当前画布设备】\n${linkageNodes.map(n => `- ${n.name || n.type} (${n.type})`).join('\n')}`,
                stream: false,
              }),
            });

            const agentData = await agentRes.json();
            const aiText = agentData.answer || '';

            const parsed = parseAILinkageOutput(aiText);

            if (parsed.nodes.length > 0) {
              const aiNodes = parsed.nodes.map((n, idx) => ({
                id: n.id,
                name: n.name,
                type: n.type,
                position: { x: n.x ?? 100 + (idx % 5) * 200, y: n.y ?? 100 + Math.floor(idx / 5) * 150 },
                ip: '',
                ports: [],
                status: 'unknown' as const,
                icon: '',
                description: '',
              }));

              const aiConns = parsed.connections.map(c => ({
                id: c.id,
                from: c.from,
                to: c.to,
                label: c.label,
                type: c.type,
                color: c.color,
                lineStyle: c.lineStyle ?? 'solid',
                arrowDirection: c.arrowDirection ?? 'forward',
              }));

              setLinkageNodes(aiNodes);
              setLinkageConnections(aiConns);
              setLinkageDescription(parsed.description || 'AI生成的链路方案');
              const allWarnings = [...(parsed.warnings || []), ...extractedWarnings];
              setLinkageWarnings(allWarnings);
              
              localStorage.setItem('generatedLinkage', JSON.stringify({
                devices: aiNodes,
                connections: aiConns,
                description: parsed.description,
                warnings: allWarnings,
                timestamp: new Date().toISOString(),
              }));

              const successMessage: Message = {
                id: Date.now().toString(),
                role: 'assistant',
                content: `✅ **AI链路方案已生成**\n\n${parsed.description}\n\n📊 设备数：${parsed.nodes.length} | 连接数：${parsed.connections.length}\n\n💡 可在拓扑区查看，拖拽节点调整位置，自由连线。点击下方"去编辑"可跳转完整编辑器。`,
                timestamp: new Date(),
              };
              setMessages((prev) => [...prev.slice(0, -1), successMessage]);
            } else {
              const failMessage: Message = {
                id: Date.now().toString(),
                role: 'assistant',
                content: '⚠️ AI未能从对话中解析出有效链路数据。\n\n💡 **提示**：请在聊天中更具体地描述，例如：\n• "摄像头A → 编码器B（SDI）→ 交换机C → 显示器D（HDMI）"\n• 列出具体的设备名称和连接协议',
                timestamp: new Date(),
              };
              setMessages((prev) => [...prev.slice(0, -1), failMessage]);
            }
          } catch (error) {
            console.error('AI生成链路失败:', error);
            const errMessage: Message = {
              id: Date.now().toString(),
              role: 'assistant',
              content: `❌ AI生成链路失败: ${error instanceof Error ? error.message : '未知错误'}\n\n请稍后重试，或在画布上手动添加节点和连线。`,
              timestamp: new Date(),
            };
            setMessages((prev) => [...prev.slice(0, -1), errMessage]);
          }
        }
      } catch (error) {
        console.error('模板匹配失败，继续使用AI生成:', error);
      }
    }
    
    setIsGeneratingLinkage(false);
  };

  // 清除对话历史
  const clearChatHistory = () => {
    if (confirm('确定要清除所有对话历史吗？')) {
      localStorage.removeItem('chatMessages');
      setMessages([
        {
          id: '1',
          role: 'assistant',
          content: kawaiiWelcome,
          timestamp: new Date(),
        },
      ]);
    }
  };

  // 处理节点拖动开始
  const handleDragStart = (nodeId: string, event: React.MouseEvent<SVGGElement>) => {
    const node = linkageNodes.find((n) => n.id === nodeId);
    if (node) {
      setDraggingNode(nodeId);
      setDragOffset({
        x: event.clientX - node.position.x,
        y: event.clientY - node.position.y,
      });
    }
  };

  // 处理节点拖动
  const handleDragMove = (event: React.MouseEvent<SVGElement>) => {
    if (draggingNode) {
      const newX = event.clientX - dragOffset.x;
      const newY = event.clientY - dragOffset.y;
      
      setLinkageNodes((prev) =>
        prev.map((node) =>
          node.id === draggingNode
            ? { ...node, position: { x: Math.max(0, newX), y: Math.max(0, newY) } }
            : node
        )
      );
    }
  };

  // 处理节点拖动结束
  const handleDragEnd = () => {
    if (draggingNode) {
      // 保存更新后的位置到localStorage
      const updatedLinkage = {
        devices: linkageNodes,
        connections: linkageConnections,
        description: linkageDescription,
        warnings: linkageWarnings,
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem('generatedLinkage', JSON.stringify(updatedLinkage));
    }
    setDraggingNode(null);
  };

  // 保存链路为模板
  const handleSaveAsTemplate = async () => {
    // 检查是否有链路数据
    if (linkageNodes.length === 0 && linkageConnections.length === 0) {
      alert('没有可保存的链路数据，请先生成链路图');
      return;
    }

    // 如果用户没有输入名称，使用默认名称
    const nameToUse = templateName.trim() || `链路模板_${new Date().toLocaleDateString('zh-CN')}`;

    try {
      const response = await fetch('/api/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: nameToUse,
          nodes: linkageNodes,
          connections: linkageConnections,
          description: linkageDescription,
          warnings: linkageWarnings,
          project_id: selectedProject?.id || null,
        }),
      });

      const result = await response.json();
      if (result.success) {
        // 设置localStorage标志，通知设备库管理页面刷新模板列表
        localStorage.setItem('template_updated', Date.now().toString());
        
        alert(`✅ 模板保存成功！\n\n模板名称：${nameToUse}\n设备数量：${linkageNodes.length}\n连线数量：${linkageConnections.length}\n\n您可以前往"设备库管理"标签页的"模板管理"中查看和编辑此模板。`);
        setTemplateDialogOpen(false);
        setTemplateName('');
      } else if (result.error === 'duplicate_project') {
        // 该项目已经保存过模板
        alert(`⚠️ 此项目已经保存过模板！\n\n现有模板：${result.existing_template.name}\n\n请前往"设备库管理"标签页的"模板管理"中查看和调整该模板。如需更新，请在模板管理中编辑现有模板。`);
      } else {
        alert(`❌ 保存失败：${result.error || '未知错误'}`);
      }
    } catch (error) {
      console.error('Failed to save template:', error);
      alert('❌ 保存失败，请检查网络连接后重试');
    }
  };

  // 自动布局算法（分层布局）
  const autoLayoutNodes = () => {
    if (linkageNodes.length === 0) return;

    // 1. 构建邻接表和计算入度
    const inDegree: Record<string, number> = {};
    const adjacencyList: Record<string, string[]> = {};
    const visited = new Set<string>();

    linkageNodes.forEach(node => {
      inDegree[node.id] = 0;
      adjacencyList[node.id] = [];
    });

    linkageConnections.forEach(conn => {
      if (inDegree[conn.to] !== undefined) {
        inDegree[conn.to]++;
        adjacencyList[conn.from]?.push(conn.to);
      }
    });

    // 2. 拓扑排序分层
    const layers: string[][] = [];
    let currentLayer: string[] = [];

    // 找到所有入度为0的节点（源节点）
    linkageNodes.forEach(node => {
      if (inDegree[node.id] === 0) {
        currentLayer.push(node.id);
      }
    });

    // 如果没有源节点（有环），选择第一个节点作为起点
    if (currentLayer.length === 0 && linkageNodes.length > 0) {
      currentLayer.push(linkageNodes[0].id);
    }

    // 逐层遍历
    while (currentLayer.length > 0) {
      layers.push([...currentLayer]);
      currentLayer.forEach(nodeId => visited.add(nodeId));

      const nextLayer: string[] = [];
      currentLayer.forEach(nodeId => {
        adjacencyList[nodeId]?.forEach(neighborId => {
          inDegree[neighborId]--;
          if (inDegree[neighborId] === 0 && !visited.has(neighborId)) {
            nextLayer.push(neighborId);
          }
        });
      });

      // 如果下一层为空但还有未访问的节点（有环），选择第一个未访问的节点
      if (nextLayer.length === 0 && visited.size < linkageNodes.length) {
        const unvisited = linkageNodes.find(n => !visited.has(n.id));
        if (unvisited) {
          nextLayer.push(unvisited.id);
        }
      }

      currentLayer = nextLayer;
    }

    // 添加未访问的节点（如果有）
    linkageNodes.forEach(node => {
      if (!visited.has(node.id)) {
        layers.push([node.id]);
      }
    });

    // 3. 计算节点位置
    const NODE_WIDTH = 180;
    const NODE_HEIGHT = 80;
    const HORIZONTAL_SPACING = 80;
    const VERTICAL_SPACING = 120;
    const PADDING_X = 50;
    const PADDING_Y = 50;

    const newPositions: Record<string, { x: number; y: number }> = {};

    layers.forEach((layer, layerIndex) => {
      const layerY = PADDING_Y + layerIndex * (NODE_HEIGHT + VERTICAL_SPACING);
      
      layer.forEach((nodeId, nodeIndex) => {
        const nodeX = PADDING_X + nodeIndex * (NODE_WIDTH + HORIZONTAL_SPACING);
        newPositions[nodeId] = {
          x: nodeX,
          y: layerY,
        };
      });
    });

    // 4. 应用新位置
    setLinkageNodes(prev => 
      prev.map(node => ({
        ...node,
        position: newPositions[node.id] || node.position,
      }))
    );
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <ResizablePanels defaultLeftWidth={18} minWidth={20} className="h-screen">
      {/* 左侧：项目任务 + AI对话 */}
      <div className="flex h-full bg-card">
        {/* 项目任务区域（可收起） */}
        <div
          className={`transition-all duration-300 ${
            tasksExpanded ? 'w-[280px]' : 'w-12'
          }`}
          
        >
          {tasksExpanded ? (
            <div className="h-full flex flex-col bg-card/50 backdrop-blur-sm">
              <div className="p-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-primary" />
                  <h3 className="text-sm font-semibold">项目任务</h3>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => router.back()}
                    title="返回上一页"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setTasksExpanded(false)}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="p-2">
                <Dialog open={projectDialogOpen} onOpenChange={setProjectDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline" className="w-full">
                      <FolderPlus className="h-4 w-4 mr-2" />
                      新建项目
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>创建新项目</DialogTitle>
                      <DialogDescription>
                        创建一个可执行的项目任务
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="project-name">项目名称</Label>
                        <Input
                          id="project-name"
                          name="project-name"
                          value={projectForm.name}
                          onChange={(e) =>
                            setProjectForm({ ...projectForm, name: e.target.value })
                          }
                          placeholder="输入项目名称"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="project-description">项目描述</Label>
                        <Textarea
                          id="project-description"
                          name="project-description"
                          value={projectForm.description}
                          onChange={(e) =>
                            setProjectForm({
                              ...projectForm,
                              description: e.target.value,
                            })
                          }
                          placeholder="描述项目内容"
                          rows={3}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setProjectDialogOpen(false)}
                      >
                        取消
                      </Button>
                      <Button onClick={createProject}>创建</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

              </div>

              <ScrollArea className="flex-1 px-2">
                <div className="space-y-2">
                  {projects.length === 0 ? (
                    <div className="text-center text-muted-foreground text-sm py-8">
                      暂无项目
                    </div>
                  ) : (
                    projects.map((project) => (
                      <Card
                        key={project.id}
                        className={`p-3 cursor-pointer transition-colors ${
                          selectedProject?.id === project.id
                            ? 'bg-primary/10 border-primary'
                            : 'hover:bg-muted'
                        }`}
                        onClick={() => handleSelectProject(project)}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Folder className="h-4 w-4 text-primary flex-shrink-0" />
                              <h4 className="text-sm font-medium truncate">
                                {project.name}
                              </h4>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {project.status}
                            </Badge>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteProject(project.id);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          ) : (
            <div className="h-full flex flex-col bg-card/50 border-r border-border">
              <div className="p-2 border-b border-border flex items-center justify-between">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setTasksExpanded(true)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <ScrollArea className="flex-1 px-2 py-2">
                <div className="space-y-2">
                  {projects.map((project, index) => (
                    <div
                      key={project.id}
                      className="flex items-center gap-2 p-2 rounded-lg hover:bg-accent cursor-pointer transition-colors"
                      onClick={() => setSelectedProject(project)}
                      title={project.name}
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-medium text-primary">
                          {index + 1}
                        </span>
                      </div>
                    </div>
                  ))}
                  {projects.length === 0 && (
                    <div className="text-center text-muted-foreground text-xs py-4">
                      暂无项目
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>

        {/* AI对话区域（常驻显示） */}
        <div className="flex flex-col flex-1 bg-background border-r border-border min-w-0 max-w-[366px] overflow-hidden">
          <div className="p-3 border-b border-border bg-card flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                <Bot className="h-4 w-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xs font-semibold text-foreground truncate">AI对话</h2>
                <p className="text-[10px] text-muted-foreground truncate">
                  {deviceLibraryMode ? '设备库模式' : '智能助手'}
                </p>
              </div>

              {/* 功能按钮 */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-[11px] h-7 px-2"
                  onClick={handleGenerateLinkageFromChat}
                  disabled={messages.length <= 1}
                >
                  <CircuitBoard className="mr-1 h-3 w-3" />
                  生成
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[11px] h-7 w-7 p-0 hover:bg-accent"
                  onClick={clearChatHistory}
                  title="清除对话历史"
                >
                  <RefreshCw className="h-3 w-3" />
                </Button>
                <div className="flex items-center gap-1.5 h-7 px-2 rounded-md border border-border bg-muted/50 flex-shrink-0">
                  <Switch
                    id="deviceLibraryMode"
                    checked={deviceLibraryMode}
                    onCheckedChange={setDeviceLibraryMode}
                    className="h-3.5 w-7"
                  />
                  <Label
                    htmlFor="deviceLibraryMode"
                    className="text-[10px] cursor-pointer text-muted-foreground whitespace-nowrap"
                  >
                    设备库
                  </Label>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden p-4">
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {message.role === 'assistant' && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 flex-shrink-0">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <Card
                    className={`p-3 max-w-[90%] ${
                      message.role === 'user'
                        ? 'bg-primary text-primary-foreground border-primary/20 shadow-sm'
                        : 'bg-background border-border/50 shadow-sm'
                    }`}
                  >
                    <div className="text-xs whitespace-pre-wrap leading-relaxed">
                      {message.content}
                    </div>
                  </Card>
                  {message.role === 'user' && (
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary flex-shrink-0">
                      <User className="h-4 w-4 text-primary-foreground" />
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3 justify-start">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                  <Card className="p-3 bg-card">
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
                      <div
                        className="w-2 h-2 bg-primary rounded-full animate-bounce"
                        style={{ animationDelay: '0.1s' }}
                      />
                      <div
                        className="w-2 h-2 bg-primary rounded-full animate-bounce"
                        style={{ animationDelay: '0.2s' }}
                      />
                    </div>
                  </Card>
                </div>
              )}
              <div ref={scrollRef} />
              
              {/* 分区接口图例 - 当检测到分区关键词时显示 */}
              {detectedZoneNames.length > 0 && getDetectedZones().length > 0 && (
                <div className="mt-4 pt-3 border-t border-border">
                  {getDetectedZones().map(zone => (
                    <ZoneInterfaceLegend
                      key={zone.id}
                      zone={zone}
                      devices={devices}
                      className="mb-2 last:mb-0"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="p-3 border-t border-border bg-card flex-shrink-0">
            <div className="flex gap-2">
              <Input
                id="chat-input"
                name="chat-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="输入问题..."
                className="flex-1"
                disabled={isLoading}
              />
              {isLoading ? (
                <Button
                  onClick={handleStopGeneration}
                  variant="destructive"
                  size="icon"
                  title="停止生成"
                >
                  <Square className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={handleSend}
                  disabled={!input.trim()}
                  size="icon"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
            
            {/* 底部功能按钮 */}
            <div className="flex items-center gap-2 mt-2">
              <Button
                size="sm"
                variant="outline"
                className="text-[11px] h-7 px-2"
                onClick={handleGenerateLinkageFromChat}
                disabled={messages.length <= 1}
              >
                <CircuitBoard className="mr-1 h-3 w-3" />
                生成
              </Button>
              <div className="flex items-center gap-1.5 h-7 px-2 rounded-md border border-border bg-muted/30 flex-shrink-0">
                <Switch
                  id="deviceLibraryModeBottom"
                  checked={deviceLibraryMode}
                  onCheckedChange={setDeviceLibraryMode}
                  className="h-3.5 w-7"
                />
                <Label
                  htmlFor="deviceLibraryModeBottom"
                  className="text-[10px] cursor-pointer text-muted-foreground whitespace-nowrap"
                >
                  设备库
                </Label>
              </div>
            </div>
            
            <div className="text-xs text-muted-foreground mt-2">
              提示：Ctrl+Alt+T 切换任务面板
            </div>
          </div>
        </div>
      </div>

      {/* 右侧：功能导航和内容区域 */}
      <div className="flex-1 flex flex-col overflow-hidden bg-background min-h-0">
        {/* 顶部功能导航 */}
        <div className="border-b border-border bg-background px-6 py-3">
          <div className="flex items-center gap-1">
            <Button
              variant={viewMode === 'a' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('a')}
              className={`gap-2 h-9 px-4 font-medium transition-all ${
                viewMode === 'a'
                  ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm'
                  : 'bg-muted/50 hover:bg-accent text-foreground'
              }`}
            >
              <CircuitBoard className="h-4 w-4" />
              A练功
            </Button>
            <Button
              variant={viewMode === 'b' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('b')}
              className={`gap-2 h-9 px-4 font-medium transition-all ${
                viewMode === 'b'
                  ? 'bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm'
                  : 'bg-muted/50 hover:bg-accent text-foreground'
              }`}
            >
              <Database className="h-4 w-4" />
              B练赋
            </Button>
          </div>
        </div>

        {/* 二级标签栏 */}
        {viewMode === 'a' && (
          <div className="border-b border-border bg-background px-6 py-2">
            <div className="flex items-center gap-1">
              <Button
                variant={aTab === 'linkage' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setATab('linkage')}
                className={`gap-2 h-8 px-3 text-sm font-medium transition-all ${
                  aTab === 'linkage'
                    ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                }`}
              >
                <CircuitBoard className="h-3.5 w-3.5" />
                链路生成
              </Button>
            </div>
          </div>
        )}
        {viewMode === 'b' && (
          <div className="border-b border-border bg-background px-6 py-2">
            <div className="flex items-center gap-1">
              <Button
                variant={bTab === 'devices' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setBTab('devices')}
                className={`gap-2 h-8 px-3 text-sm font-medium transition-all ${
                  bTab === 'devices'
                    ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                设备库
              </Button>
              <Button
                variant={bTab === 'knowledge' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setBTab('knowledge')}
                className={`gap-2 h-8 px-3 text-sm font-medium transition-all ${
                  bTab === 'knowledge'
                    ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                知识库
              </Button>
            </div>
          </div>
        )}

        {/* 内容区域 */}
        <div className="flex-1 min-h-0 overflow-hidden bg-background flex flex-col">
          {/* A 标签内容 - Cytoscape.js 版本 */}
          {viewMode === 'a' && aTab === 'linkage' && (
            <LinkageCytoscapeCanvas
              nodes={linkageNodes}
              connections={linkageConnections}
              onNodesChange={setLinkageNodes}
              onConnectionsChange={setLinkageConnections}
              onGenerate={handleGenerateLinkage}
              isGenerating={isGeneratingLinkage}
              onSave={async (nodes, connections) => {
                try {
                  if (selectedProject) {
                    const response = await fetch(`/api/projects/${selectedProject.id}/data`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        linkage: {
                          devices: nodes,
                          connections,
                          description: linkageDescription,
                          warnings: linkageWarnings,
                          timestamp: new Date().toISOString(),
                        }
                      }),
                    });
                    const result = await response.json();
                    return result.success;
                  }
                  return false;
                } catch (error) {
                  console.error('保存失败:', error);
                  return false;
                }
              }}
            />
          )}
          
          {/* B 标签内容 - 带真实数据 */}
          {viewMode === 'b' && bTab === 'devices' && (
            <div className="flex-1 flex flex-col p-5 gap-4 overflow-auto">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="text-sm font-medium text-muted-foreground">
                    {bLoading ? '加载中...' : bError ? '' : `共 ${bStats.totalDevices} 台设备（在线 ${bStats.onlineCount} / 离线 ${bStats.offlineCount}）`}
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-primary/10 border border-primary/20">
                    <Database className="h-3 w-3 text-primary" />
                    <span className="text-[10px] text-primary font-medium">智能优先级</span>
                    <span className="text-[10px] text-muted-foreground">{deviceLibraryMode ? '本地→飞书→网络' : '飞书→本地→网络'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={loadBStats}
                    disabled={bLoading}
                    className="h-8 px-3"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${bLoading ? 'animate-spin' : ''}`}/>
                    刷新数据
                  </Button>
                </div>
              </div>
              
              {bError ? (
                <div className="flex-1 flex flex-col items-center justify-center bg-destructive/5 rounded-lg border border-destructive/20">
                  <p className="text-sm text-destructive">{bError}</p>
                  <Button size="sm" variant="outline" onClick={loadBStats} className="mt-3">
                    重新加载
                  </Button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      {icon:Server,label:'设备总数',value:bStats.totalDevices.toString(),color:'text-primary',bg:'bg-primary/10',desc:`在线${bStats.onlineCount}/离线${bStats.offlineCount}`},
                      {icon:Wifi,label:'网络设备',value:bStats.networkDevices.toString(),color:'text-cyan-400',bg:'bg-cyan-500/10',desc:'交换机/路由'},
                      {icon:Camera,label:'采集设备',value:bStats.captureDevices.toString(),color:'text-emerald-400',bg:'bg-emerald-500/10',desc:'编码器/摄像头'},
                      {icon:MonitorSpeaker,label:'播放设备',value:bStats.playbackDevices.toString(),color:'text-yellow-400',bg:'bg-yellow-500/10',desc:'解码器/大屏'},
                    ].map(s=>{const I=s.icon;return(<Card key={s.label} className="tech-card p-4 border-border/50 hover:border-primary/40 transition-colors cursor-default group"><div className="flex items-center justify-between mb-2"><div className={s.bg+" w-8 h-8 rounded-lg flex items-center justify-center"}><I className={"h-4 w-4 "+s.color}/></div><span className="text-[10px] text-muted-foreground">{s.desc}</span></div><div className={"text-xl font-bold "+s.color+" tabular-nums"}>{s.value}</div><div className="text-xs text-muted-foreground mt-0.5">{s.label}</div></Card>)})}
                  </div>
                  
                  <div className="tech-card p-5 border-border/50 flex-1 min-h-0 flex flex-col">
                    <h3 className="text-sm font-semibold mb-3 text-foreground flex items-center gap-2"><div className="h-1 w-3 bg-primary rounded-full"/>功能特性</h3>
                    <div className="grid grid-cols-3 gap-3 flex-1 items-stretch">
                      {[
                        {icon:Router,title:'设备接入管理',desc:'支持RTSP/RTMP/HLS/GB28181等多协议接入，自动发现与注册'},
                        {icon:Settings,title:'状态监控面板',desc:'实时监控设备在线状态、码率、帧率等关键指标，异常告警通知'},
                        {icon:Sliders,title:'参数批量配置',desc:'一键批量修改同类型设备参数，模板化配置快速部署'},
                        {icon:MapPin,title:'位置拓扑视图',desc:'可视化展示设备物理位置与链路关系，快速定位故障节点'},
                        {icon:History,title:'操作日志审计',desc:'完整记录设备配置变更、启停操作，支持回溯与合规审计'},
                        {icon:PlugZap,title:'自动化运维',desc:'定时巡检、自动重启、故障自愈，降低人工运维成本'},
                      ].map(f=>{const I=f.icon;return(<div key={f.title} className="group p-3.5 rounded-lg bg-background/50 border border-border/30 hover:border-primary/30 hover:bg-background transition-all duration-200 cursor-default flex flex-col"><div className="flex items-center gap-2.5 mb-2"><div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors"><I className="h-3.5 w-3.5 text-primary"/></div><span className="text-sm font-medium text-foreground">{f.title}</span></div><p className="text-xs text-muted-foreground leading-relaxed pl-9.5 mt-auto pt-2">{f.desc}</p></div>)})}
                    </div>
                    <div className="mt-4 p-3 rounded-lg bg-primary/5 border border-primary/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Database className="h-3.5 w-3.5 text-primary" />
                        <span className="text-xs font-medium text-primary">智能优先级查询</span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        {deviceLibraryMode ? (
                          <>
                            <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">1 本地数据库</span>
                            <span className="text-border">→</span>
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400">2 飞书多维表格</span>
                            <span className="text-border">→</span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">3 网络搜索</span>
                          </>
                        ) : (
                          <>
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400">1 飞书多维表格</span>
                            <span className="text-border">→</span>
                            <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">2 本地数据库</span>
                            <span className="text-border">→</span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">3 网络搜索</span>
                          </>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1.5">
                        {deviceLibraryMode 
                          ? '开启设备库模式，优先使用本地数据，快速响应' 
                          : '关闭设备库模式，优先查询飞书数据，获取最新设备信息'}
                      </p>
                    </div>
                  </div>
                </>
              )}
              
              <div className="flex gap-3">
                <Button size="default" onClick={() => window.location.href = '/devices'} className="h-10 px-6 font-medium shadow-lg shadow-primary/25 flex-1"><MonitorSpeaker className="mr-2 h-4 w-4" />进入设备库管理</Button>
                <Button variant="outline" size="default" className="h-10 px-6 font-medium border-border text-muted-foreground hover:text-foreground hover:bg-accent flex-1"><Download className="mr-2 h-4 w-4" />导出设备清单</Button>
              </div>
            </div>
          )}
          {viewMode === 'b' && bTab === 'knowledge' && (
            <div className="flex-1 flex flex-col p-5 gap-4 overflow-auto">
              <div className="flex items-center gap-3">
                <div className="flex-1 relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="搜索知识资料、技术文档、操作指南..." className="pl-9 h-10 bg-input border-border text-foreground placeholder:text-muted-foreground" /></div>
                <Button size="default" onClick={() => window.location.href = '/knowledge'} className="h-10 px-5 font-medium shadow-lg shadow-primary/25"><BookOpen className="mr-2 h-4 w-4" />进入知识库</Button>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[
                  {icon:Database,label:'资料总数',value:'1,284',color:'text-primary',bg:'bg-primary/10',desc:'累计收录'},
                  {icon:Clock,label:'待审核',value:'12',color:'text-yellow-400',bg:'bg-yellow-500/10',desc:'等待处理'},
                  {icon:CheckCircle2,label:'已审核',value:'1,272',color:'text-emerald-400',bg:'bg-emerald-500/10',desc:'可用状态'},
                  {icon:RefreshCw,label:'最近更新',value:'2h前',color:'text-cyan-400',bg:'bg-cyan-500/10',desc:'自动同步'},
                ].map(s=>{const I=s.icon;return(<Card key={s.label} className="tech-card p-4 border-border/50 hover:border-primary/40 transition-colors cursor-default group"><div className="flex items-center justify-between mb-2"><div className={s.bg+" w-8 h-8 rounded-lg flex items-center justify-center"}><I className={"h-4 w-4 "+s.color}/></div><span className="text-[10px] text-muted-foreground">{s.desc}</span></div><div className={"text-xl font-bold "+s.color+" tabular-nums"}>{s.value}</div><div className="text-xs text-muted-foreground mt-0.5">{s.label}</div></Card>)})}
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[
                  {icon:Plus,label:'新增知识',accent:true},{icon:Upload,label:'导入资料',accent:false},{icon:Filter,label:'高级检索',accent:false},{icon:Settings2,label:'库管理',accent:false},
                ].map(a=>{const I=a.icon;return(<button key={a.label} className={"tech-card flex items-center gap-2.5 p-3 rounded-lg transition-all duration-200 cursor-pointer "+(a.accent?"bg-primary/15 border-primary/30 hover:bg-primary/25":"bg-card border-border/50 hover:bg-accent hover:border-accent")}><I className={"h-4 w-4 flex-shrink-0 "+(a.accent?"text-primary":"text-muted-foreground")}/><span className={"text-sm font-medium "+(a.accent?"text-primary":"text-muted-foreground")}>{a.label}</span></button>)})}
              </div>
              <div className="grid grid-cols-5 gap-4 flex-1 min-h-0">
                <div className="col-span-3 tech-card p-5 border-border/50 flex flex-col">
                  <h3 className="text-sm font-semibold mb-3 text-foreground flex items-center gap-2"><div className="h-1 w-3 bg-primary rounded-full"/>核心能力</h3>
                  <div className="grid grid-cols-2 gap-3 flex-1 items-stretch">
                    {[
                      {icon:BookMarked,title:'知识库管理',desc:'分级分类管理，支持多级目录与标签体系，AI自动归类'},
                      {icon:FolderOpen,title:'资料库管理',desc:'音视频编解码、CDN配置、直播协议等技术文档归档'},
                      {icon:ShieldCheck,title:'审核机制',desc:'多级审核流程，AI预审+人工复核，确保内容准确性'},
                      {icon:Search,title:'高效检索',desc:'全文检索+语义搜索，支持自然语言查询与技术关键词匹配'},
                      {icon:HardDrive,title:'多存储支持',desc:'本地存储、对象存储、向量数据库多源统一管理'},
                      {icon:Sparkles,title:'AI优先调用',desc:'优先使用已审核知识回答，提供专业可靠的技术支持'},
                    ].map(f=>{const I=f.icon;return(<div key={f.title} className="group p-3.5 rounded-lg bg-background/50 border border-border/30 hover:border-primary/30 hover:bg-background transition-all duration-200 cursor-default flex flex-col"><div className="flex items-center gap-2.5 mb-2"><div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors"><I className="h-3.5 w-3.5 text-primary"/></div><span className="text-sm font-medium text-foreground">{f.title}</span></div><p className="text-xs text-muted-foreground leading-relaxed pl-9.5 mt-auto pt-2">{f.desc}</p></div>)})}
                  </div>
                </div>
                <div className="col-span-2 flex flex-col gap-4">
                  <Card className="tech-card p-4 border-border/50 flex-1 flex flex-col">
                    <h3 className="text-sm font-semibold mb-3 text-foreground flex items-center gap-2"><div className="h-1 w-3 bg-primary rounded-full"/>最近动态</h3>
                    <div className="space-y-2.5 flex-1">
                      {[
                        {tag:'新增',tc:'bg-emerald-500/20 text-emerald-400',title:'音视频编解码指南 v2.1',time:'2小时前'},
                        {tag:'更新',tc:'bg-blue-500/20 text-blue-400',title:'CDN配置最佳实践',time:'昨天'},
                        {tag:'审核',tc:'bg-yellow-500/20 text-yellow-400',title:'直播推流协议对比分析',time:'3天前'},
                        {tag:'新增',tc:'bg-emerald-500/20 text-emerald-400',title:'网络架构设计模板',time:'5天前'},
                        {tag:'更新',tc:'bg-blue-500/20 text-blue-400',title:'故障诊断与排查手册',time:'1周前'},
                      ].map(i=>(<div key={i.title} className="group flex items-center gap-2.5 p-2.5 rounded-md hover:bg-accent/50 transition-colors cursor-pointer"><span className={"text-[10px] px-1.5 py-0.5 rounded font-medium "+i.tc+" flex-shrink-0"}>{i.tag}</span><span className="text-xs text-foreground/80 truncate flex-1 group-hover:text-foreground transition-colors">{i.title}</span><span className="text-[10px] text-muted-foreground flex-shrink-0">{i.time}</span></div>))}
                    </div>
                  </Card>
                  <Card className="tech-card p-4 border-border/50">
                    <h3 className="text-sm font-semibold mb-3 text-foreground flex items-center gap-2"><div className="h-1 w-3 bg-primary rounded-full"/>常用入口</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {icon:FileText,label:'操作指南'},{icon:Code2,label:'API文档'},{icon:Bug,label:'故障排查'},{icon:GraduationCap,label:'学习路径'}
                      ].map(e=>{const I=e.icon;return(<button key={e.label} className="flex items-center gap-2 p-2.5 rounded-md bg-background/50 border border-border/30 hover:border-primary/30 hover:bg-accent/50 transition-all duration-200 cursor-pointer"><I className="h-3.5 w-3.5 text-muted-foreground"/><span className="text-xs text-muted-foreground">{e.label}</span></button>)})}
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* 模板对话框 - 移到页面顶层 */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>保存链路为模板</DialogTitle>
            <DialogDescription>
              保存当前链路图为模板，方便后续快速复用
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="template-name">模板名称</Label>
              <Input
                id="template-name"
                name="template-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder={`默认：链路模板_${new Date().toLocaleDateString('zh-CN')}`}
              />
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">
                  建议格式：时间 地点 名称（如：2024年3月北京总部直播间）
                </p>
                <p className="text-xs text-muted-foreground">
                  留空将使用默认名称
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setTemplateDialogOpen(false);
                setTemplateName('');
              }}
            >
              取消
            </Button>
            <Button onClick={handleSaveAsTemplate}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ResizablePanels>
  );
}




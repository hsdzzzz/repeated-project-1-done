'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Edit,
  Trash2,
  Search,
  Folder,
  MapPin,
  AlertCircle,
  CheckCircle,
  XCircle,
  Layers,
  List,
  Check,
  Database,
  CircuitBoard,
  X,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  Home,
  ArrowRightLeft,
  Cable,
  Bot,
  Send,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  RadioGroup,
  RadioGroupItem,
} from '@/components/ui/radio-group';

// 接口类型枚举
const INTERFACE_TYPES = [
  'HDMI',
  'SDI',
  'XLR',
  'RCA',
  '网络RJ45',
  '光纤',
  'USB',
  'Thunderbolt',
  'AES/EBU',
  'Dante',
  'NDI',
  '其他',
] as const;

// 接口数据结构
interface DeviceInterface {
  id: string;
  name: string;           // 接口名称，如 "HDMI IN 1", "SDI OUT 1"
  type: string;           // 接口类型：HDMI, SDI, XLR等
  direction: 'input' | 'output';  // 输入或输出
  status: 'available' | 'in_use' | 'faulty';  // 状态
  description?: string;   // 备注说明
}

// 设备性质枚举
type DeviceNature = 'fixed' | 'temporary';

// 风险等级枚举
type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

// 软件状态枚举
type SoftwareStatus = '正常' | '异常' | '需更新' | '许可证即将过期' | '许可证已过期' | '未安装';

// 软件信息接口
interface SoftwareInfo {
  id: string;
  name: string;                              // 软件名称
  version: string;                           // 软件版本
  status: SoftwareStatus;                    // 软件状态
  licenseExpiry: string | null;              // 许可证到期日
  lastUpdate: string | null;                 // 上次更新日期
  configSnapshot?: Record<string, any>;      // 配置快照
  notes?: string;                            // 备注
}

// 故障记录接口
interface FaultRecord {
  id: string;
  date: string;          // 故障日期
  description: string;   // 故障描述
  solution?: string;     // 解决方案
  resolvedAt?: string;   // 解决日期
}

interface Device {
  id: number;
  name: string;
  type: string;
  description: string;
  specifications: string;
  quantity: number;
  status: string;
  nature: DeviceNature;  // 设备性质：固定或临时
  inputInterfaces: DeviceInterface[];   // 输入接口列表
  outputInterfaces: DeviceInterface[];  // 输出接口列表
  // 硬件风险管理
  riskLevel: RiskLevel;                 // 风险等级
  lastCheckDate: string | null;         // 上次检查日期
  nextCheckDate: string | null;         // 下次建议检查日期
  usageCount: number;                   // 使用次数
  faultHistory: FaultRecord[];          // 故障历史
  // 软件信息
  softwareList: SoftwareInfo[];         // 软件列表
  created_at: string;
  updated_at: string;
}

interface Zone {
  id: number;
  name: string;
  selected_types: string[];
  device_ids?: number[]; // 分区内的设备ID列表（可选）
  fixedDeviceIds?: number[]; // 关联的固定设备ID列表（用于图例展示接口）
  type?: 'fixed' | 'temporary'; // 分区性质：固定建设或临时搭建
  created_at: string;
  updated_at: string;
}

type FilterLevel = 'all' | 'category' | 'zone';

// 数据兼容性处理函数：统一节点数据格式
function normalizeTemplateNodeData(data: any): any[] {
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
        position: node.position || { x: 0, y: 0 },
        x: node.x || node.position?.x || 0,
        y: node.y || node.position?.y || 0
      };
    }
    // 如果不符合标准格式，跳过
    return null;
  }).filter((node): node is any => node !== null);
}

export default function DevicesPage() {
  const router = useRouter();
  const [devices, setDevices] = useState<Device[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [deviceTypes, setDeviceTypes] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // 筛选级别
  const [filterLevel, setFilterLevel] = useState<FilterLevel>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedZone, setSelectedZone] = useState<string>('');

  // 设备表单状态
  const [deviceDialogOpen, setDeviceDialogOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [deviceForm, setDeviceForm] = useState({
    name: '',
    type: '',
    description: '',
    specifications: '',
    quantity: 1,
    status: '可用',
    nature: 'temporary' as DeviceNature,  // 默认临时设备
    inputInterfaces: [] as DeviceInterface[],
    outputInterfaces: [] as DeviceInterface[],
    selected_zones: [] as number[], // 设备所属分区ID列表
    // 硬件风险管理
    riskLevel: 'low' as RiskLevel,
    lastCheckDate: null as string | null,
    nextCheckDate: null as string | null,
    usageCount: 0,
    faultHistory: [] as FaultRecord[],
    // 软件信息
    softwareList: [] as SoftwareInfo[],
  });

  // 接口编辑状态
  const [editingInterface, setEditingInterface] = useState<DeviceInterface | null>(null);
  const [interfaceDialogOpen, setInterfaceDialogOpen] = useState(false);
  const [interfaceForm, setInterfaceForm] = useState({
    name: '',
    type: 'HDMI',
    direction: 'input' as 'input' | 'output',
    status: 'available' as 'available' | 'in_use' | 'faulty',
    description: '',
  });

  // 分区表单状态
  const [zoneDialogOpen, setZoneDialogOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<Zone | null>(null);
  const [zoneForm, setZoneForm] = useState({
    name: '',
    selected_types: [] as string[],
    type: 'fixed' as 'fixed' | 'temporary',
    fixedDeviceIds: [] as number[],  // 关联的固定设备ID列表
  });

  // 设备类型表单状态
  const [deviceTypeDialogOpen, setDeviceTypeDialogOpen] = useState(false);
  const [deviceTypeForm, setDeviceTypeForm] = useState('');
  const [editingDeviceType, setEditingDeviceType] = useState<string | null>(null);
  const [deviceTypeExpanded, setDeviceTypeExpanded] = useState(true);

  // AI 助手状态
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // 模板管理状态
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [templateEditDialogOpen, setTemplateEditDialogOpen] = useState(false);
  const [templateEditName, setTemplateEditName] = useState('');

  // 分区管理展开状态
  const [zoneExpanded, setZoneExpanded] = useState(false);


  
  // 模板链路图交互状态（只读模式，允许拖动但不保存）
  const [templateNodes, setTemplateNodes] = useState<any[]>([]);
  const [templateDraggingNode, setTemplateDraggingNode] = useState<string | null>(null);
  const [templateDragOffset, setTemplateDragOffset] = useState({ x: 0, y: 0 });
  
  // 当选择模板时，初始化节点数据
  useEffect(() => {
    if (selectedTemplate) {
      setTemplateNodes([...selectedTemplate.nodes]);
    } else {
      setTemplateNodes([]);
    }
  }, [selectedTemplate]);

  // 分区添加设备对话框状态
  const [addDeviceToZoneOpen, setAddDeviceToZoneOpen] = useState(false);
  const [selectedDeviceTypeForZone, setSelectedDeviceTypeForZone] = useState<string>('');

  // 加载设备类型
  const loadDeviceTypes = async () => {
    try {
      const response = await fetch('/api/device-types');
      
      if (!response.ok) {
        console.error(`Failed to load device types: HTTP ${response.status}`);
        return;
      }
      
      const result = await response.json();
      
      if (result.success) {
        setDeviceTypes(result.data);
      } else {
        console.error('Failed to load device types:', result.error);
      }
    } catch (error) {
      console.error('Failed to load device types:', error);
    }
  };

  // 加载模板
  const loadTemplates = async () => {
    try {
      const response = await fetch('/api/templates');
      const result = await response.json();
      if (result.success) {
        // 使用兼容性函数处理每个模板的节点数据
        const normalizedTemplates = result.data.map((template: any) => ({
          ...template,
          nodes: normalizeTemplateNodeData(template.nodes || [])
        }));
        setTemplates(normalizedTemplates);
      }
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  };

  // 删除模板
  const deleteTemplate = async (id: number) => {
    if (!confirm('确定要删除这个模板吗？')) return;
    
    try {
      const response = await fetch(`/api/templates?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        // 设置localStorage标志，通知其他页面刷新模板列表
        localStorage.setItem('template_updated', Date.now().toString());
        
        loadTemplates();
        if (selectedTemplate?.id === id) {
          setSelectedTemplate(null);
        }
      }
    } catch (error) {
      console.error('Failed to delete template:', error);
    }
  };

  // 模板链路图交互函数（只读模式）
  const handleTemplateNodeDragStart = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    const node = templateNodes.find(n => n.id === nodeId);
    if (!node) return;
    
    const x = (node.x || node.position?.x || 0);
    const y = (node.y || node.position?.y || 0);
    
    setTemplateDraggingNode(nodeId);
    setTemplateDragOffset({
      x: e.clientX - x,
      y: e.clientY - y
    });
  };

  const handleTemplateNodeDragMove = (e: React.MouseEvent) => {
    if (!templateDraggingNode) return;
    
    const x = e.clientX - templateDragOffset.x;
    const y = e.clientY - templateDragOffset.y;
    
    setTemplateNodes(prev => prev.map(node => 
      node.id === templateDraggingNode 
        ? { ...node, x, y, position: { x, y } }
        : node
    ));
  };

  const handleTemplateNodeDragEnd = () => {
    setTemplateDraggingNode(null);
  };

  // 编辑模板名称
  const handleEditTemplateName = async () => {
    if (!templateEditName.trim()) {
      alert('请输入模板名称');
      return;
    }

    try {
      const response = await fetch('/api/templates', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: selectedTemplate.id,
          name: templateEditName,
        }),
      });

      const result = await response.json();
      if (result.success) {
        // 设置localStorage标志，通知其他页面刷新模板列表
        localStorage.setItem('template_updated', Date.now().toString());
        
        alert('模板名称修改成功！');
        setTemplateEditDialogOpen(false);
        setTemplateEditName('');
        loadTemplates();
        setSelectedTemplate({ ...selectedTemplate, name: templateEditName });
      } else {
        alert(result.error || '修改失败');
      }
    } catch (error) {
      console.error('Failed to update template name:', error);
      alert('修改失败，请重试');
    }
  };

  // 添加设备类型
  const addDeviceType = async (name: string) => {
    try {
      const response = await fetch('/api/device-types', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
      });
      const result = await response.json();
      if (result.success) {
        await loadDeviceTypes();
        return true;
      } else {
        alert(result.error || '添加失败');
        return false;
      }
    } catch (error) {
      console.error('Failed to add device type:', error);
      alert('添加失败，请重试');
      return false;
    }
  };

  // 编辑设备类型
  const updateDeviceType = async (oldName: string, newName: string) => {
    try {
      const response = await fetch('/api/device-types', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ oldName, newName }),
      });
      const result = await response.json();
      if (result.success) {
        await loadDeviceTypes();
        if (selectedCategory === oldName) {
          setSelectedCategory(newName);
        }
        return true;
      } else {
        alert(result.error || '修改失败');
        return false;
      }
    } catch (error) {
      console.error('Failed to update device type:', error);
      alert('修改失败，请重试');
      return false;
    }
  };

  // 删除设备类型
  const deleteDeviceType = async (name: string) => {
    if (!confirm(`确定要删除设备类型"${name}"吗？`)) return;

    try {
      const response = await fetch(`/api/device-types?name=${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        await loadDeviceTypes();
        if (selectedCategory === name) {
          setSelectedCategory('');
        }
      } else {
        alert(result.error || '删除失败');
      }
    } catch (error) {
      console.error('Failed to delete device type:', error);
      alert('删除失败，请重试');
    }
  };

  // 设备状态选项
  const statusOptions = [
    { value: '可用', label: '可用', icon: CheckCircle, color: 'text-green-600' },
    {
      value: '维修中',
      label: '维修中',
      icon: AlertCircle,
      color: 'text-yellow-600',
    },
    { value: '损坏', label: '损坏', icon: XCircle, color: 'text-red-600' },
    {
      value: '不可移动',
      label: '不可移动',
      icon: MapPin,
      color: 'text-orange-600',
    },
  ];

  // 风险等级选项
  const riskLevelOptions = [
    { value: 'low', label: '低风险', color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-950/20' },
    { value: 'medium', label: '中风险', color: 'text-yellow-600', bg: 'bg-yellow-50 dark:bg-yellow-950/20' },
    { value: 'high', label: '高风险', color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-950/20' },
    { value: 'critical', label: '严重风险', color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-950/20' },
  ];

  // 软件状态选项
  const softwareStatusOptions = [
    { value: '正常', label: '正常', color: 'text-green-600' },
    { value: '异常', label: '异常', color: 'text-red-600' },
    { value: '需更新', label: '需更新', color: 'text-yellow-600' },
    { value: '许可证即将过期', label: '许可证即将过期', color: 'text-orange-600' },
    { value: '许可证已过期', label: '许可证已过期', color: 'text-red-600' },
    { value: '未安装', label: '未安装', color: 'text-gray-600' },
  ];

  // 加载设备列表
  const loadDevices = async () => {
    try {
      const response = await fetch('/api/devices');
      const result = await response.json();
      if (result.success) {
        setDevices(result.data);
      }
    } catch (error) {
      console.error('Failed to load devices:', error);
    }
  };

  // 加载分区列表
  const loadZones = async () => {
    try {
      const response = await fetch('/api/zones');
      const result = await response.json();
      if (result.success) {
        setZones(result.data);
      }
    } catch (error) {
      console.error('Failed to load zones:', error);
    }
  };

  // 初始化加载
  useEffect(() => {
    loadDevices();
    loadZones();
    loadDeviceTypes();
    loadTemplates();
  }, []);

  // 监听模板数据变化（当从其他页面切换过来时刷新）
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadTemplates();
      }
    };

    // 监听标签页切换
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'template_updated') {
        loadTemplates();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // 根据筛选级别过滤设备
  const getFilteredDevices = () => {
    let filtered = devices;

    // 搜索过滤
    filtered = filtered.filter((device) => {
      return (
        device.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        device.type.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });

    // 根据筛选级别过滤
    if (filterLevel === 'category' && selectedCategory) {
      filtered = filtered.filter((d) => d.type === selectedCategory);
    } else if (filterLevel === 'zone' && selectedZone) {
      const zone = zones.find((z) => z.id === Number(selectedZone));
      if (zone) {
        // 优先使用 device_ids，如果没有则使用 selected_types（向后兼容）
        if (zone.device_ids && zone.device_ids.length > 0) {
          filtered = filtered.filter((d) => zone.device_ids!.includes(d.id));
        } else {
          filtered = filtered.filter((d) => zone.selected_types.includes(d.type));
        }
      }
    }

    return filtered;
  };

  const filteredDevices = getFilteredDevices();

  // 获取权限控制
  const getPermissions = () => {
    if (filterLevel === 'all') {
      return {
        canAdd: true,
        canEdit: true,
        canDelete: true,
        canEditInfo: true, // 可以编辑设备信息（数量、状态等）
        canManageInterfaces: true, // 可以管理接口
      };
    } else if (filterLevel === 'category') {
      return {
        canAdd: false,
        canEdit: false,
        canDelete: false,
        canEditInfo: false, // 不能编辑设备信息
        canManageInterfaces: false, // 不能管理接口
      };
    } else if (filterLevel === 'zone') {
      return {
        canAdd: true, // 可以在分区范围内添加
        canEdit: true,
        canDelete: true,
        canEditInfo: false, // 不能编辑设备基本信息（名称、类型、数量）
        canEditProperties: true, // 可以编辑设备属性（是否固定、设备状态）
        canManageInterfaces: true, // 可以管理接口
      };
    }
    return {
      canAdd: false,
      canEdit: false,
      canDelete: false,
      canEditInfo: false,
      canManageInterfaces: false,
    };
  };

  const permissions = getPermissions();

  // 打开设备对话框
  const openDeviceDialog = (device?: Device) => {
    if (filterLevel === 'zone' && !device) {
      // 分区模式下，点击"添加设备"按钮打开添加设备到分区的对话框
      setAddDeviceToZoneOpen(true);
      setSelectedDeviceTypeForZone('');
    } else if (device) {
      // 编辑现有设备
      setEditingDevice(device);
      setDeviceForm({
        name: device.name,
        type: device.type,
        description: device.description,
        specifications: device.specifications,
        quantity: device.quantity,
        status: device.status,
        nature: device.nature || 'temporary',
        inputInterfaces: device.inputInterfaces || [],
        outputInterfaces: device.outputInterfaces || [],
        selected_zones: [],
        // 硬件风险管理
        riskLevel: device.riskLevel || 'low',
        lastCheckDate: device.lastCheckDate || null,
        nextCheckDate: device.nextCheckDate || null,
        usageCount: device.usageCount || 0,
        faultHistory: device.faultHistory || [],
        // 软件信息
        softwareList: device.softwareList || [],
      });
      setDeviceDialogOpen(true);
    } else {
      // 添加新设备
      setEditingDevice(null);
      setDeviceForm({
        name: '',
        type: '',
        description: '',
        specifications: '',
        quantity: 1,
        status: '可用',
        nature: 'temporary',
        inputInterfaces: [],
        outputInterfaces: [],
        selected_zones: [],
        // 硬件风险管理
        riskLevel: 'low',
        lastCheckDate: null,
        nextCheckDate: null,
        usageCount: 0,
        faultHistory: [],
        // 软件信息
        softwareList: [],
      });
      setDeviceDialogOpen(true);
    }
  };

  // 保存设备
  const saveDevice = async () => {
    try {
      const url = '/api/devices';
      const method = editingDevice ? 'PUT' : 'POST';

      // 准备设备数据，排除 selected_zones
      const { selected_zones, ...deviceData } = deviceForm;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          editingDevice
            ? { ...deviceData, id: editingDevice.id }
            : deviceData
        ),
      });

      const result = await response.json();
      if (result.success) {
        const deviceId = result.data.id;
        
        // 如果有选择分区，将设备添加到这些分区
        if (selected_zones && selected_zones.length > 0) {
          for (const zoneId of selected_zones) {
            await addDeviceToZone(deviceData.type, deviceId, zoneId);
          }
        }
        
        await loadDevices();
        setDeviceDialogOpen(false);
      } else {
        alert(result.error || '操作失败');
      }
    } catch (error) {
      console.error('Failed to save device:', error);
      alert('操作失败，请重试');
    }
  };

  // 添加接口
  const addInterface = (direction: 'input' | 'output') => {
    const newInterface: DeviceInterface = {
      id: `iface-${Date.now()}`,
      name: interfaceForm.name || `${interfaceForm.type} ${direction === 'input' ? 'IN' : 'OUT'}`,
      type: interfaceForm.type,
      direction,
      status: interfaceForm.status,
      description: interfaceForm.description,
    };
    
    if (direction === 'input') {
      setDeviceForm(prev => ({
        ...prev,
        inputInterfaces: [...prev.inputInterfaces, newInterface]
      }));
    } else {
      setDeviceForm(prev => ({
        ...prev,
        outputInterfaces: [...prev.outputInterfaces, newInterface]
      }));
    }
    
    // 重置接口表单
    setInterfaceForm({
      name: '',
      type: 'HDMI',
      direction: 'input',
      status: 'available',
      description: '',
    });
    setInterfaceDialogOpen(false);
  };

  // 删除接口
  const removeInterface = (interfaceId: string, direction: 'input' | 'output') => {
    if (direction === 'input') {
      setDeviceForm(prev => ({
        ...prev,
        inputInterfaces: prev.inputInterfaces.filter(i => i.id !== interfaceId)
      }));
    } else {
      setDeviceForm(prev => ({
        ...prev,
        outputInterfaces: prev.outputInterfaces.filter(i => i.id !== interfaceId)
      }));
    }
  };

  // 在分区中添加设备
  const addDeviceToZone = async (deviceType: string, deviceId: number, zoneId?: number) => {
    let targetZoneId = zoneId;
    
    if (!targetZoneId) {
      if (selectedZone) {
        targetZoneId = Number(selectedZone);
      } else if (editingZone) {
        targetZoneId = editingZone.id;
      } else {
        // 新建分区时，暂时不保存设备，等分区创建后再添加
        alert('请先保存分区，然后再添加设备');
        return;
      }
    }

    try {
      const response = await fetch('/api/zones', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: targetZoneId,
          action: 'add_device',
          device_id: deviceId,
        }),
      });
      const result = await response.json();
      if (result.success) {
        await loadZones();
        // 如果是在编辑分区对话框中，需要刷新编辑中的分区数据
        if (editingZone) {
          const updatedZone = zones.find((z) => z.id === editingZone.id);
          if (updatedZone) {
            setEditingZone(updatedZone);
          }
        }
      } else {
        alert(result.error || '添加失败');
      }
    } catch (error) {
      console.error('Failed to add device to zone:', error);
      alert('添加失败，请重试');
    }
  };

  // 从分区中移除设备
  const removeDeviceFromZone = async (zoneId: number, deviceId: number) => {
    try {
      const response = await fetch('/api/zones', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: zoneId,
          action: 'remove_device',
          device_id: deviceId,
        }),
      });
      const result = await response.json();
      if (result.success) {
        await loadZones();
        // 如果是在编辑分区对话框中，需要刷新编辑中的分区数据
        if (editingZone && editingZone.id === zoneId) {
          const updatedZone = zones.find((z) => z.id === editingZone.id);
          if (updatedZone) {
            setEditingZone(updatedZone);
          }
        }
      } else {
        alert(result.error || '移除失败');
      }
    } catch (error) {
      console.error('Failed to remove device from zone:', error);
      alert('移除失败，请重试');
    }
  };

  // 删除设备
  const deleteDevice = async (id: number) => {
    if (!permissions.canDelete) {
      alert('当前筛选模式下无法删除设备');
      return;
    }

    if (!confirm('确定要从当前分区移除这个设备吗？')) return;

    try {
      if (filterLevel === 'zone' && selectedZone) {
        // 分区模式下，只从分区中移除设备
        const response = await fetch('/api/zones', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id: Number(selectedZone),
            action: 'remove_device',
            device_id: id,
          }),
        });
        const result = await response.json();
        if (result.success) {
          await loadZones();
        } else {
          alert(result.error || '移除失败');
        }
      } else {
        // 全部设备模式下，从设备库中删除设备
        const response = await fetch(`/api/devices?id=${id}`, {
          method: 'DELETE',
        });
        const result = await response.json();
        if (result.success) {
          await loadDevices();
        } else {
          alert(result.error || '删除失败');
        }
      }
    } catch (error) {
      console.error('Failed to delete/remove device:', error);
      alert('操作失败，请重试');
    }
  };

  // 打开分区对话框
  const openZoneDialog = (zone?: Zone) => {
    if (zone) {
      setEditingZone(zone);
      setZoneForm({
        name: zone.name,
        selected_types: zone.selected_types,
        type: zone.type || 'fixed',
        fixedDeviceIds: zone.fixedDeviceIds || [],
      });
    } else {
      setEditingZone(null);
      setZoneForm({
        name: '',
        selected_types: [],
        type: 'fixed',
        fixedDeviceIds: [],
      });
    }
    setZoneDialogOpen(true);
  };

  // 切换分区设备类型
  const toggleZoneType = (type: string) => {
    setZoneForm((prev) => ({
      ...prev,
      selected_types: prev.selected_types.includes(type)
        ? prev.selected_types.filter((t) => t !== type)
        : [...prev.selected_types, type],
    }));
  };

  // 保存分区
  const saveZone = async () => {
    try {
      const url = '/api/zones';
      const method = editingZone ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          editingZone ? { ...zoneForm, id: editingZone.id } : zoneForm
        ),
      });

      const result = await response.json();
      if (result.success) {
        await loadZones();
        setZoneDialogOpen(false);
      } else {
        alert(result.error || '操作失败');
      }
    } catch (error) {
      console.error('Failed to save zone:', error);
      alert('操作失败，请重试');
    }
  };

  // 删除分区
  const deleteZone = async (id: number) => {
    if (!permissions.canManageInterfaces) {
      alert('当前筛选模式下无法管理分区接口');
      return;
    }

    if (!confirm('确定要删除这个分区吗？')) return;

    try {
      const response = await fetch(`/api/zones?id=${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (result.success) {
        await loadZones();
        if (selectedZone === id.toString()) {
          setSelectedZone('');
        }
      } else {
        alert(result.error || '删除失败');
      }
    } catch (error) {
      console.error('Failed to delete zone:', error);
      alert('删除失败，请重试');
    }
  };

  // AI 助手发送消息
  const handleAiSend = async () => {
    if (!aiInput.trim() || aiLoading) return;

    const userMessage = aiInput.trim();
    setAiInput('');
    setAiMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setAiLoading(true);

    try {
      const response = await fetch('/api/devices/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: userMessage,
          messages: aiMessages,
        }),
      });

      const result = await response.json();

      if (result.success && result.data?.content) {
        setAiMessages(prev => [...prev, { role: 'assistant', content: result.data.content }]);
      } else {
        setAiMessages(prev => [...prev, { role: 'assistant', content: '抱歉，AI 助手暂时无法回答您的问题。' }]);
      }
    } catch (error) {
      console.error('AI assistant error:', error);
      setAiMessages(prev => [...prev, { role: 'assistant', content: '网络错误，请稍后重试。' }]);
    } finally {
      setAiLoading(false);
    }
  };

  // 获取状态图标
  const getStatusIcon = (status: string) => {
    const statusOption = statusOptions.find((s) => s.value === status);
    if (!statusOption) return null;
    const Icon = statusOption.icon;
    return <Icon className={`h-4 w-4 ${statusOption.color}`} />;
  };

  // 切换筛选级别
  const handleFilterLevelChange = (level: FilterLevel) => {
    setFilterLevel(level);
    setSelectedCategory('');
    setSelectedZone('');
  };

  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* 左侧边栏 */}
      <aside className="hidden w-80 border-r border-border bg-card p-4 flex-col md:flex">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-xl font-bold">设备库管理</h1>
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
                onClick={() => router.push('/')}
                title="返回首页"
              >
                <Home className="h-4 w-4" />
              </Button>
              <div className="w-px h-4 bg-border mx-1" />
              <Button
                size="sm"
                variant="default"
                onClick={() => setAiDialogOpen(true)}
                title="AI 设备助手"
              >
                <Sparkles className="h-4 w-4" />
                <span className="ml-1 hidden sm:inline">AI助手</span>
              </Button>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            管理音视频设备和分区
          </p>
        </div>

        <div className="flex-1 space-y-4">
          {/* 筛选级别 */}
          <div>
            <h3 className="text-sm font-medium mb-2 flex items-center gap-2">
              <Layers className="h-4 w-4" />
              筛选级别
            </h3>
            <Select value={filterLevel} onValueChange={handleFilterLevelChange}>
              <SelectTrigger id="filter-level" name="filter-level">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  <div className="flex items-center gap-2">
                    <List className="h-4 w-4" />
                    全部设备（最高级）
                  </div>
                </SelectItem>
                <SelectItem value="category">
                  <div className="flex items-center gap-2">
                    <Folder className="h-4 w-4" />
                    按分类筛选
                  </div>
                </SelectItem>
                <SelectItem value="zone">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    按分区筛选
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 分类筛选 */}
          {filterLevel === 'category' && (
            <div>
              <h3 className="text-sm font-medium mb-2">设备分类</h3>
              <Select
                value={selectedCategory}
                onValueChange={setSelectedCategory}
              >
                <SelectTrigger id="category-filter" name="category-filter">
                  <SelectValue placeholder="选择分类" />
                </SelectTrigger>
                <SelectContent>
                  {deviceTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* 分区筛选 */}
          {filterLevel === 'zone' && (
            <div>
              <h3 className="text-sm font-medium mb-2">分区列表</h3>
              <Select value={selectedZone} onValueChange={setSelectedZone}>
                <SelectTrigger id="zone-filter" name="zone-filter">
                  <SelectValue placeholder="选择分区" />
                </SelectTrigger>
                <SelectContent>
                  {zones.map((zone) => (
                    <SelectItem key={zone.id} value={zone.id.toString()}>
                      {zone.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Separator />

          {/* 设备类型管理 */}
          {filterLevel === 'all' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium flex items-center gap-2">
                  <Folder className="h-4 w-4" />
                  设备分类管理
                </h3>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeviceTypeExpanded(!deviceTypeExpanded)}
                  >
                    {deviceTypeExpanded ? <List className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setDeviceTypeForm('');
                      setDeviceTypeDialogOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              {deviceTypeExpanded && (
                <Card className="p-2 border-border">
                  <ScrollArea className="h-48">
                    {deviceTypes.length === 0 ? (
                      <div className="p-4 text-center text-sm text-muted-foreground">
                        暂无分类
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {deviceTypes.map((type) => (
                          <div key={type} className="flex items-center justify-between px-3 py-2 hover:bg-accent rounded-md">
                            <span className="text-sm flex-1">{type}</span>
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0"
                                onClick={() => {
                                  setEditingDeviceType(type);
                                  setDeviceTypeForm(type);
                                  setDeviceTypeDialogOpen(true);
                                }}
                              >
                                <Edit className="h-3 w-3 text-muted-foreground" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0"
                                onClick={() => deleteDeviceType(type)}
                              >
                                <Trash2 className="h-3 w-3 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </Card>
              )}
            </div>
          )}

          <Separator />

          {/* 分区列表管理 */}
          {filterLevel === 'all' || filterLevel === 'zone' ? (
            <div className="flex-1 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  分区管理
                </h3>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setZoneExpanded(!zoneExpanded)}
                  >
                    {zoneExpanded ? <List className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </Button>
                  {permissions.canManageInterfaces && (
                    <Button size="sm" variant="ghost" onClick={() => openZoneDialog()}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              
              {zoneExpanded && (
                <Card className="p-2 border-border">
                  <ScrollArea className="h-64">
                    {zones.length === 0 ? (
                      <div className="p-4 text-center text-sm text-muted-foreground">
                        暂无分区
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {zones.map((zone) => {
                          // 获取该分区关联的固定设备
                          const fixedDevices = devices.filter(d => 
                            zone.fixedDeviceIds?.includes(d.id)
                          );
                          
                          // 汇总该分区的接口
                          const inputInterfaces: { type: string; count: number; available: number }[] = [];
                          const outputInterfaces: { type: string; count: number; available: number }[] = [];
                          
                          fixedDevices.forEach(device => {
                            // 处理输入接口
                            device.inputInterfaces?.forEach(iface => {
                              const existing = inputInterfaces.find(i => i.type === iface.type);
                              if (existing) {
                                existing.count++;
                                if (iface.status === 'available') existing.available++;
                              } else {
                                inputInterfaces.push({
                                  type: iface.type,
                                  count: 1,
                                  available: iface.status === 'available' ? 1 : 0
                                });
                              }
                            });
                            
                            // 处理输出接口
                            device.outputInterfaces?.forEach(iface => {
                              const existing = outputInterfaces.find(i => i.type === iface.type);
                              if (existing) {
                                existing.count++;
                                if (iface.status === 'available') existing.available++;
                              } else {
                                outputInterfaces.push({
                                  type: iface.type,
                                  count: 1,
                                  available: iface.status === 'available' ? 1 : 0
                                });
                              }
                            });
                          });
                          
                          return (
                            <div key={zone.id} className="border rounded-md p-2 hover:bg-muted/50 transition-colors">
                              <div className="flex items-center justify-between">
                                <div 
                                  className="flex-1 cursor-pointer"
                                  onClick={() => {
                                    setSelectedZone(zone.id.toString());
                                    setFilterLevel('zone');
                                  }}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium">{zone.name}</span>
                                    {zone.type === 'fixed' ? (
                                      <Badge variant="outline" className="text-xs bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300">
                                        固定建设
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-xs bg-orange-50 dark:bg-orange-950/20 text-orange-700 dark:text-orange-300">
                                        临时搭建
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="text-xs text-muted-foreground mt-1">
                                    {zone.selected_types.length} 种设备类型
                                    {fixedDevices.length > 0 && ` · ${fixedDevices.length} 台固定设备`}
                                  </div>
                                </div>
                                {permissions.canManageInterfaces && (
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 w-6 p-0"
                                      onClick={() => openZoneDialog(zone)}
                                    >
                                      <Edit className="h-3 w-3 text-muted-foreground" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-6 w-6 p-0"
                                      onClick={() => deleteZone(zone.id)}
                                    >
                                      <Trash2 className="h-3 w-3 text-destructive" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                              
                              {/* 分区接口图例 */}
                              {fixedDevices.length > 0 && (inputInterfaces.length > 0 || outputInterfaces.length > 0) && (
                                <div className="mt-2 pt-2 border-t border-border/50">
                                  <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                                    <Cable className="h-3 w-3" />
                                    接口图例
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {/* 输入接口 */}
                                    {inputInterfaces.map((iface, idx) => (
                                      <div key={`in-${idx}`} className="flex items-center gap-1 px-2 py-0.5 bg-green-50 dark:bg-green-950/20 rounded text-xs">
                                        <span className="text-green-700 dark:text-green-300 font-medium">IN</span>
                                        <Badge variant="outline" className="text-[10px] px-1 h-4">{iface.type}</Badge>
                                        <span className="text-green-600 dark:text-green-400">
                                          {iface.available}/{iface.count}
                                        </span>
                                      </div>
                                    ))}
                                    {/* 输出接口 */}
                                    {outputInterfaces.map((iface, idx) => (
                                      <div key={`out-${idx}`} className="flex items-center gap-1 px-2 py-0.5 bg-blue-50 dark:bg-blue-950/20 rounded text-xs">
                                        <span className="text-blue-700 dark:text-blue-300 font-medium">OUT</span>
                                        <Badge variant="outline" className="text-[10px] px-1 h-4">{iface.type}</Badge>
                                        <span className="text-blue-600 dark:text-blue-400">
                                          {iface.available}/{iface.count}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </ScrollArea>
                </Card>
              )}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
              当前筛选模式下无法管理接口
            </div>
          )}

          {/* 权限提示 */}
          <Card className="p-3 bg-muted/30 border-border">
            <h4 className="text-sm font-medium text-foreground mb-1">
              当前权限
            </h4>
            <ul className="text-xs text-muted-foreground space-y-1">
              {filterLevel === 'all' && (
                <>
                  <li>✓ 可以添加、编辑、删除设备</li>
                  <li>✓ 可以修改设备信息（数量、状态）</li>
                  <li>✓ 可以管理接口</li>
                </>
              )}
              {filterLevel === 'category' && (
                <>
                  <li>✗ 不能添加、编辑、删除设备</li>
                  <li>✗ 不能修改设备信息</li>
                  <li>✗ 不能管理接口</li>
                </>
              )}
              {filterLevel === 'zone' && (
                <>
                  <li>✓ 可以添加、移除分区内的设备</li>
                  <li>✓ 可以修改设备属性（是否固定、设备状态）</li>
                  <li>✓ 可以管理接口配置</li>
                </>
              )}
            </ul>
          </Card>

          <Separator />

          {/* 模板管理 */}
          {filterLevel === 'all' && (
            <div className="flex-1 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium flex items-center gap-2">
                  <Database className="h-4 w-4" />
                  模板管理
                </h3>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    {templates.length}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0"
                    onClick={loadTemplates}
                    title="刷新模板列表"
                  >
                    <RefreshCw className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              <ScrollArea className="h-[calc(100%-2rem)]">
                <div className="space-y-2 pb-6">
                  {templates.length === 0 ? (
                    <div className="text-center text-muted-foreground text-xs py-4">
                      暂无模板
                    </div>
                  ) : (
                    templates.map((template) => (
                      <Card
                        key={template.id}
                        className={`p-3 mb-2 cursor-pointer transition-colors ${
                          selectedTemplate?.id === template.id
                            ? 'bg-blue-100 border-blue-500'
                            : 'hover:bg-accent'
                        }`}
                        onClick={() => setSelectedTemplate(template)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0" onClick={() => setSelectedTemplate(template)}>
                            <div className="text-sm font-medium truncate">
                              {template.name}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              {template.nodes.length} 个设备 • {template.connections.length} 条连线
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 hover:bg-blue-100 border border-transparent hover:border-blue-300"
                              title="编辑模板名称"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (confirm('⚠️ 名字需谨慎更改\n\n确定要编辑模板名称吗？')) {
                                  setSelectedTemplate(template);
                                  setTemplateEditName(template.name);
                                  setTemplateEditDialogOpen(true);
                                }
                              }}
                            >
                              <Edit className="h-4 w-4 text-blue-600" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 hover:bg-red-100 border border-transparent hover:border-red-300"
                              title="删除模板"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteTemplate(template.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
      </aside>

      {/* 主内容区域 */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b border-border bg-card/50 backdrop-blur-sm px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="device-search"
                  name="device-search"
                  placeholder="搜索设备..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Badge variant="secondary">
                {filteredDevices.length} 个设备
              </Badge>
              <Badge variant="outline">
                {filterLevel === 'all'
                  ? '全部设备'
                  : filterLevel === 'category'
                  ? selectedCategory
                  : zones.find((z) => z.id === Number(selectedZone))?.name}
              </Badge>
            </div>
            {permissions.canAdd && (
              filterLevel === 'zone' ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline">
                        <Plus className="mr-2 h-4 w-4" />
                        添加设备
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>如要添加设备请回到全部设备权限上</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : (
                <Button onClick={() => openDeviceDialog()}>
                  <Plus className="mr-2 h-4 w-4" />
                  添加设备
                </Button>
              )
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-background">
          {/* 模板编辑界面 */}
          {selectedTemplate && filterLevel === 'all' ? (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-2xl font-bold mb-2">{selectedTemplate.name}</h2>
                    <p className="text-muted-foreground">
                      {selectedTemplate.nodes.length} 个设备 • {selectedTemplate.connections.length} 条连线
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setSelectedTemplate(null)}
                  >
                    <X className="mr-2 h-4 w-4" />
                    关闭
                  </Button>
                </div>

                {selectedTemplate.description && (
                  <Card className="tech-card p-4 mb-4">
                    <h4 className="text-sm font-medium text-cyan-400 mb-2">
                      方案说明
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {selectedTemplate.description}
                    </p>
                  </Card>
                )}

                {selectedTemplate.warnings && selectedTemplate.warnings.length > 0 && (
                  <Card className="warning-card p-4 mb-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-orange-1000 dark:text-orange-600 mb-2">
                          链路预警
                        </h4>
                        <ul className="space-y-1">
                          {selectedTemplate.warnings.map((warning: string, index: number) => (
                            <li key={index} className="text-xs text-orange-800 dark:text-orange-600">
                              • {warning}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </Card>
                )}

                <Card className="p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <CircuitBoard className="h-5 w-5 text-primary" />
                    线路图
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    此为只读视图，如需编辑请前往链路生成页面
                  </p>
                  <div className="border border-border/50 rounded-lg overflow-hidden bg-card">
                    <svg 
                      width="100%" 
                      height="600" 
                      className="bg-transparent"
                      viewBox="0 0 1200 600"
                      onMouseMove={handleTemplateNodeDragMove}
                      onMouseUp={handleTemplateNodeDragEnd}
                      onMouseLeave={handleTemplateNodeDragEnd}
                    >
                      {/* 绘制连接线 - 使用贝塞尔曲线 */}
                      {selectedTemplate.connections.map((conn: any, index: number) => {
                        const fromNode = templateNodes.find((n: any) => n.id === conn.from);
                        const toNode = templateNodes.find((n: any) => n.id === conn.to);
                        if (!fromNode || !toNode) return null;
                        
                        const fromX = (fromNode.x || fromNode.position?.x || 0) + 90;
                        const fromY = (fromNode.y || fromNode.position?.y || 0) + 40;
                        const toX = (toNode.x || toNode.position?.x || 0) + 90;
                        const toY = (toNode.y || toNode.position?.y || 0) + 40;
                        
                        return (
                          <g key={`conn-${index}`}>
                            {/* 连线阴影 */}
                            <line
                              x1={fromX}
                              y1={fromY}
                              x2={toX}
                              y2={toY}
                              stroke="rgba(0, 0, 0, 0.1)"
                              strokeWidth="4"
                              strokeDasharray={conn.lineStyle === 'dashed' ? '5,5' : '0'}
                            />
                            {/* 连线 */}
                            <path
                              d={`M ${fromX} ${fromY} C ${fromX + 50} ${fromY}, ${toX - 50} ${toY}, ${toX} ${toY}`}
                              stroke={conn.color || '#6366f1'}
                              strokeWidth="2.5"
                              fill="none"
                              strokeDasharray={conn.lineStyle === 'dashed' ? '5,5' : '0'}
                              markerEnd="url(#arrowhead)"
                            />
                            {/* 连线标签背景 - 透明背景 */}
                            {conn.label && (
                              <rect
                                x={(fromX + toX) / 2 - 30}
                                y={(fromY + toY) / 2 - 12}
                                width="60"
                                height="20"
                                rx="4"
                                fill="rgba(255, 255, 255, 0.1)"
                                stroke="rgba(255, 255, 255, 0.2)"
                                strokeWidth="1"
                              />
                            )}
                            {conn.label && (
                              <text
                                x={(fromX + toX) / 2}
                                y={(fromY + toY) / 2 + 4}
                                fontSize="11"
                                fontWeight="500"
                                fill="#000000"
                                textAnchor="middle"
                                pointerEvents="none"
                              >
                                {conn.label}
                              </text>
                            )}
                          </g>
                        );
                      })}
                      
                      {/* 箭头定义 */}
                      <defs key="arrowhead-defs">
                        <marker
                          id="arrowhead"
                          markerWidth="10"
                          markerHeight="7"
                          refX="9"
                          refY="3.5"
                          orient="auto"
                        >
                          <polygon
                            points="0 0, 10 3.5, 0 7"
                            fill="#6366f1"
                          />
                        </marker>
                      </defs>

                      {/* 绘制设备节点 */}
                      {templateNodes.map((node: any) => {
                        const templateNode = selectedTemplate.nodes.find((n: any) => n.id === node.id);
                        // 根据设备类型选择渐变色
                        const getGradientColor = (type: string) => {
                          if (type.includes('采集') || type.includes('摄像机') || type.includes('摄像头')) {
                            return ['#10b981', '#059669'];
                          } else if (type.includes('处理') || type.includes('矩阵') || type.includes('切换') || type.includes('Mixer')) {
                            return ['#3b82f6', '#2563eb'];
                          } else if (type.includes('编码') || type.includes('推流') || type.includes('直播')) {
                            return ['#8b5cf6', '#7c3aed'];
                          } else if (type.includes('输出') || type.includes('音响') || type.includes('大屏') || type.includes('Display')) {
                            return ['#f59e0b', '#d97706'];
                          } else {
                            return ['#6366f1', '#4f46e5'];
                          }
                        };

                        const [gradientStart, gradientEnd] = getGradientColor(node.type);
                        const gradientId = `gradient-${node.id}`;
                        const x = node.x || node.position?.x || 0;
                        const y = node.y || node.position?.y || 0;

                        return (
                          <g 
                            key={node.id} 
                            transform={`translate(${x}, ${y})`}
                            onMouseDown={(e) => handleTemplateNodeDragStart(e, node.id)}
                            style={{ cursor: 'move' }}
                          >
                            {/* 定义渐变 */}
                            <defs>
                              <linearGradient
                                id={gradientId}
                                x1="0%"
                                y1="0%"
                                x2="100%"
                                y2="100%"
                              >
                                <stop offset="0%" stopColor={gradientStart} stopOpacity="1" />
                                <stop offset="100%" stopColor={gradientEnd} stopOpacity="1" />
                              </linearGradient>
                            </defs>
                            <rect
                              width="180"
                              height="80"
                              rx="8"
                              fill={`url(#${gradientId})`}
                              stroke="rgba(255, 255, 255, 0.3)"
                              strokeWidth="2"
                            />
                            <text
                              x="90"
                              y="35"
                              textAnchor="middle"
                              fill="white"
                              fontSize="14"
                              fontWeight="600"
                            >
                              {node.name}
                            </text>
                            <text
                              x="90"
                              y="55"
                              textAnchor="middle"
                              fill="rgba(255, 255, 255, 0.8)"
                              fontSize="11"
                            >
                              {node.type}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </Card>
              </div>

              <div className="flex justify-center">
                <Button
                  onClick={() => {
                    // 将模板数据传递到链路生成页面
                    if (!selectedTemplate || !selectedTemplate.nodes || selectedTemplate.nodes.length === 0) {
                      console.warn('⚠️ 没有模板数据或模板数据为空');
                      alert('没有可编辑的链路数据');
                      return;
                    }
                    
                    // 验证并标准化节点数据
                    const validatedNodes = selectedTemplate.nodes.map((node: any, index: number) => ({
                      id: node.id || `node-${index}-${Date.now()}`,
                      name: node.name || `设备 ${index + 1}`,
                      type: node.type || 'unknown',
                      position: {
                        x: typeof node.position?.x === 'number' ? node.position.x : 
                            typeof node.x === 'number' ? node.x : 50 + (index % 3) * 260,
                        y: typeof node.position?.y === 'number' ? node.position.y : 
                            typeof node.y === 'number' ? node.y : 50 + Math.floor(index / 3) * 200
                      },
                      ports: node.ports || ['输入', '输出']
                    }));
                    
                    // 验证并标准化连线数据
                    const validatedConnections = (selectedTemplate.connections || []).map((conn: any, index: number) => ({
                      id: conn.id || `conn-${index}-${Date.now()}`,
                      from: conn.from || '',
                      to: conn.to || '',
                      label: conn.label || '',
                      type: conn.type || 'unknown',
                      color: conn.color || 'hsl(var(--primary))',
                      lineStyle: conn.lineStyle || 'solid',
                      arrowDirection: conn.arrowDirection || 'forward'
                    }));
                    
                    const tempData = {
                      nodes: validatedNodes,
                      connections: validatedConnections,
                      description: selectedTemplate.description || '',
                      warnings: selectedTemplate.warnings || [],
                      source: 'device-library',
                      templateId: selectedTemplate.id,
                      templateName: selectedTemplate.name,
                      timestamp: new Date().toISOString(),
                    };
                    
                    console.log('💾 保存临时链路数据到 localStorage (设备库):', {
                      key: 'tempLinkageData',
                      nodesCount: validatedNodes.length,
                      connectionsCount: validatedConnections.length
                    });
                    console.log('💾 节点数据:', validatedNodes);
                    console.log('💾 连线数据:', validatedConnections);
                    
                    try {
                      localStorage.setItem('tempLinkageData', JSON.stringify(tempData));
                      console.log('✅ localStorage.setItem 执行成功');
                      
                      // 验证数据是否正确保存
                      const savedData = localStorage.getItem('tempLinkageData');
                      if (savedData) {
                        const parsed = JSON.parse(savedData);
                        console.log('✅ 验证保存成功:', {
                          nodesCount: parsed.nodes?.length,
                          connectionsCount: parsed.connections?.length
                        });
                      } else {
                        console.error('❌ 验证保存失败: localStorage 中没有数据');
                      }
                    } catch (error) {
                      console.error('❌ 保存到 localStorage 失败:', error);
                      alert('保存失败，请重试');
                      return;
                    }
                    
                    // 延迟一帧确保localStorage设置完成
                    setTimeout(() => {
                      console.log('🚀 开始跳转到linkage页面');
                      window.open('/linkage', '_blank');
                    }, 100);
                  }}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  在链路生成页面编辑
                </Button>
              </div>
            </div>
          ) : (
            /* 设备列表显示 */
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
                {filteredDevices.map((device) => (
                  <Card key={device.id} className="tech-card p-4 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h3 className="font-semibold">{device.name}</h3>
                    <Badge variant="outline" className="mt-1">
                      {device.type}
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    {permissions.canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openDeviceDialog(device)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                    {filterLevel === 'all' && permissions.canDelete && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteDevice(device.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(device.status)}
                    <span className="text-muted-foreground">状态：</span>
                    <span>{device.status}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">数量：</span>
                    <span>{device.quantity}</span>
                  </div>
                  {/* 风险等级显示 */}
                  {device.riskLevel && device.riskLevel !== 'low' && (
                    <div className="flex items-center gap-2">
                      <AlertTriangle className={`h-4 w-4 ${riskLevelOptions.find(r => r.value === device.riskLevel)?.color}`} />
                      <span className="text-muted-foreground">风险：</span>
                      <Badge variant="outline" className={riskLevelOptions.find(r => r.value === device.riskLevel)?.bg}>
                        {riskLevelOptions.find(r => r.value === device.riskLevel)?.label}
                      </Badge>
                    </div>
                  )}
                  {/* 软件数量显示 */}
                  {device.softwareList && device.softwareList.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Database className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">软件：</span>
                      <span>{device.softwareList.length} 个</span>
                      {device.softwareList.some(s => s.status === '异常' || s.status === '许可证已过期') && (
                        <Badge variant="outline" className="bg-red-50 dark:bg-red-950/20 text-red-600 text-xs">
                          有异常
                        </Badge>
                      )}
                    </div>
                  )}
                  {device.description && (
                    <div className="text-muted-foreground line-clamp-2">
                      {device.description}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {filteredDevices.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <Folder className="h-16 w-16 mb-4 opacity-50" />
              <p className="text-lg">暂无设备</p>
              <p className="text-sm">
                {permissions.canAdd ? '点击上方按钮添加设备' : '当前筛选模式下无设备'}
              </p>
            </div>
          )}
            </>
          )}
        </div>
      </main>

      {/* 设备编辑对话框 */}
      <Dialog open={deviceDialogOpen} onOpenChange={setDeviceDialogOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editingDevice ? '编辑设备' : '添加设备'}
            </DialogTitle>
            <DialogDescription>
              填写设备信息，所有带 * 的字段为必填项
            </DialogDescription>
          </DialogHeader>
          {/* 权限提示信息 */}
          {filterLevel === 'zone' && permissions.canEditProperties && (
            <div className="text-sm text-blue-600 dark:text-blue-400 px-1">
              当前模式下可编辑：接口配置、设备性质、设备状态
            </div>
          )}
          {filterLevel === 'category' && (
            <div className="text-sm text-yellow-600 dark:text-yellow-400 px-1">
              注意：当前筛选模式下无法编辑设备信息
            </div>
          )}
          <div className="flex-1 overflow-y-auto min-h-0 -mx-6 px-6">
            <div className="grid gap-4 py-4">
            {/* 分区模式下显示只读的设备基本信息 */}
            {filterLevel === 'zone' && editingDevice && (
              <div className="grid gap-2 p-3 bg-muted/30 rounded-lg mb-2">
                <div className="text-xs text-muted-foreground mb-1">设备基本信息（只读）</div>
                <div className="flex items-center gap-4">
                  <div>
                    <span className="text-sm text-muted-foreground">名称：</span>
                    <span className="text-sm font-medium">{deviceForm.name}</span>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground">类型：</span>
                    <Badge variant="outline">{deviceForm.type}</Badge>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground">数量：</span>
                    <span className="text-sm">{deviceForm.quantity}</span>
                  </div>
                </div>
              </div>
            )}
            
            {/* 全部设备模式下显示可编辑的基本信息 */}
            {filterLevel === 'all' && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="device-name">
                    设备名称 <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="device-name"
                    name="device-name"
                    value={deviceForm.name}
                    onChange={(e) =>
                      setDeviceForm({ ...deviceForm, name: e.target.value })
                    }
                    placeholder="例如：高清相机"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="device-type">
                    设备类型 <span className="text-red-500">*</span>
                  </Label>
                  <Select
                    value={deviceForm.type}
                    onValueChange={(value) =>
                      setDeviceForm({ ...deviceForm, type: value })
                    }
                    name="device-type"
                  >
                    <SelectTrigger id="device-type" name="device-type">
                      <SelectValue placeholder="选择设备类型" />
                    </SelectTrigger>
                    <SelectContent>
                      {deviceTypes.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            
            {/* 设备性质选择 */}
            <div className="grid gap-2">
              <Label>
                设备性质 <span className="text-red-500">*</span>
              </Label>
              <div className="text-xs text-muted-foreground mb-2">
                固定设备：场地内永久安装的设备，接口可在分区图例中展示<br />
                临时设备：外来或可移动设备，需要接入固定设备的接口
              </div>
              <RadioGroup
                value={deviceForm.nature}
                onValueChange={(value: DeviceNature) =>
                  setDeviceForm({ ...deviceForm, nature: value })
                }
              >
                <div className="flex items-center space-x-2 mb-2">
                  <RadioGroupItem value="fixed" id="device-nature-fixed" />
                  <Label htmlFor="device-nature-fixed" className="cursor-pointer">
                    <div>
                      <div className="font-medium">固定设备</div>
                      <div className="text-xs text-muted-foreground">场地内永久安装</div>
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="temporary" id="device-nature-temporary" />
                  <Label htmlFor="device-nature-temporary" className="cursor-pointer">
                    <div>
                      <div className="font-medium">临时设备</div>
                      <div className="text-xs text-muted-foreground">外来或可移动设备</div>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>
            
            {/* 接口配置 - 仅固定设备显示 */}
            {deviceForm.nature === 'fixed' && (
              <div className="grid gap-2 border rounded-lg p-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2">
                    <Cable className="h-4 w-4" />
                    接口配置
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setInterfaceForm({
                        name: '',
                        type: 'HDMI',
                        direction: 'input',
                        status: 'available',
                        description: '',
                      });
                      setInterfaceDialogOpen(true);
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    添加接口
                  </Button>
                </div>
                
                {/* 输入接口列表 */}
                <div className="mt-2">
                  <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                    <ArrowRightLeft className="h-3 w-3" />
                    输入接口 ({deviceForm.inputInterfaces.length})
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {deviceForm.inputInterfaces.length === 0 ? (
                      <div className="text-xs text-muted-foreground py-1">暂无输入接口</div>
                    ) : (
                      deviceForm.inputInterfaces.map((iface) => (
                        <div key={iface.id} className="flex items-center justify-between bg-background rounded px-2 py-1 text-xs">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] px-1">{iface.type}</Badge>
                            <span>{iface.name}</span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-5 w-5 p-0"
                            onClick={() => removeInterface(iface.id, 'input')}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                
                {/* 输出接口列表 */}
                <div className="mt-2">
                  <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                    <ArrowRightLeft className="h-3 w-3 rotate-180" />
                    输出接口 ({deviceForm.outputInterfaces.length})
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {deviceForm.outputInterfaces.length === 0 ? (
                      <div className="text-xs text-muted-foreground py-1">暂无输出接口</div>
                    ) : (
                      deviceForm.outputInterfaces.map((iface) => (
                        <div key={iface.id} className="flex items-center justify-between bg-background rounded px-2 py-1 text-xs">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] px-1">{iface.type}</Badge>
                            <span>{iface.name}</span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-5 w-5 p-0"
                            onClick={() => removeInterface(iface.id, 'output')}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
            
            {/* 所属分区 - 仅全部设备模式下显示 */}
            {filterLevel === 'all' && (
              <div className="grid gap-2">
                <Label htmlFor="selected-zones">所属分区（可选）</Label>
                <div id="selected-zones" className="space-y-2" role="group" aria-label="选择所属分区">
                  {zones.map((zone) => (
                    <div
                      key={zone.id}
                      className={`flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
                        deviceForm.selected_zones.includes(zone.id)
                          ? 'bg-primary/10 border-primary'
                          : 'hover:bg-muted/50 border-border'
                      }`}
                      onClick={() => {
                        setDeviceForm((prev) => ({
                          ...prev,
                          selected_zones: prev.selected_zones.includes(zone.id)
                            ? prev.selected_zones.filter((z) => z !== zone.id)
                            : [...prev.selected_zones, zone.id],
                        }));
                      }}
                    >
                      <div
                        className={`w-4 h-4 rounded-sm border flex items-center justify-center ${
                          deviceForm.selected_zones.includes(zone.id)
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-muted-foreground'
                        }`}
                      >
                        {deviceForm.selected_zones.includes(zone.id) && (
                          <Check className="h-3 w-3" />
                        )}
                      </div>
                      <span className="text-sm">{zone.name}</span>
                    </div>
                  ))}
                  {zones.length === 0 && (
                    <div className="text-sm text-muted-foreground">
                      暂无分区，请先创建分区
                    </div>
                  )}
                </div>
              </div>
            )}
            {/* 设备状态 - 全部设备和分区模式下都可编辑 */}
            {(permissions.canEditInfo || permissions.canEditProperties) && (
              <div className="grid gap-2">
                <Label htmlFor="device-status">设备状态</Label>
                <Select
                  value={deviceForm.status}
                  onValueChange={(value) =>
                    setDeviceForm({ ...deviceForm, status: value })
                  }
                  name="device-status"
                >
                  <SelectTrigger id="device-status" name="device-status">
                    <SelectValue placeholder="选择状态" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center gap-2">
                          <option.icon className={`h-4 w-4 ${option.color}`} />
                          {option.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {/* 数量 - 仅全部设备模式下可编辑 */}
            {permissions.canEditInfo && (
              <div className="grid gap-2">
                <Label htmlFor="device-quantity">数量</Label>
                <Input
                  id="device-quantity"
                  name="device-quantity"
                  type="number"
                  min="1"
                  value={deviceForm.quantity}
                  onChange={(e) =>
                    setDeviceForm({
                      ...deviceForm,
                      quantity: parseInt(e.target.value) || 1,
                    })
                  }
                />
              </div>
            )}
            {/* 设备描述和规格参数 - 仅全部设备模式下可编辑 */}
            {permissions.canEditInfo && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="device-description">设备描述</Label>
                  <Textarea
                    id="device-description"
                    name="device-description"
                    value={deviceForm.description}
                    onChange={(e) =>
                      setDeviceForm({ ...deviceForm, description: e.target.value })
                    }
                    placeholder="描述设备的详细信息"
                    rows={3}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="device-specifications">规格参数</Label>
                  <Textarea
                    id="device-specifications"
                    name="device-specifications"
                    value={deviceForm.specifications}
                    onChange={(e) =>
                      setDeviceForm({ ...deviceForm, specifications: e.target.value })
                    }
                    placeholder="填写设备的技术规格"
                    rows={2}
                  />
                </div>
              </>
            )}
            
            {/* 硬件风险管理 - 仅全部设备模式下可编辑 */}
            {filterLevel === 'all' && (
              <div className="grid gap-4 border rounded-lg p-3 bg-muted/30">
                <div className="text-sm font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  硬件风险管理
                </div>
                
                {/* 风险等级 */}
                <div className="grid gap-2">
                  <Label>风险等级</Label>
                  <Select
                    value={deviceForm.riskLevel}
                    onValueChange={(value: RiskLevel) =>
                      setDeviceForm({ ...deviceForm, riskLevel: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="选择风险等级" />
                    </SelectTrigger>
                    <SelectContent>
                      {riskLevelOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <span className={option.color}>{option.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {/* 检查日期 */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label htmlFor="last-check-date">上次检查日期</Label>
                    <Input
                      id="last-check-date"
                      type="date"
                      value={deviceForm.lastCheckDate || ''}
                      onChange={(e) =>
                        setDeviceForm({ ...deviceForm, lastCheckDate: e.target.value || null })
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="next-check-date">下次建议检查</Label>
                    <Input
                      id="next-check-date"
                      type="date"
                      value={deviceForm.nextCheckDate || ''}
                      onChange={(e) =>
                        setDeviceForm({ ...deviceForm, nextCheckDate: e.target.value || null })
                      }
                    />
                  </div>
                </div>
                
                {/* 使用次数 */}
                <div className="grid gap-2">
                  <Label htmlFor="usage-count">使用次数</Label>
                  <Input
                    id="usage-count"
                    type="number"
                    min="0"
                    value={deviceForm.usageCount}
                    onChange={(e) =>
                      setDeviceForm({ ...deviceForm, usageCount: parseInt(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>
            )}
            
            {/* 软件信息 - 仅全部设备模式下可编辑 */}
            {filterLevel === 'all' && (
              <div className="grid gap-2 border rounded-lg p-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2">
                    <Database className="h-4 w-4" />
                    软件信息
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      // 添加新软件
                      const newSoftware: SoftwareInfo = {
                        id: `sw-${Date.now()}`,
                        name: '',
                        version: '',
                        status: '正常',
                        licenseExpiry: null,
                        lastUpdate: null,
                        configSnapshot: undefined,
                        notes: '',
                      };
                      setDeviceForm(prev => ({
                        ...prev,
                        softwareList: [...prev.softwareList, newSoftware]
                      }));
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    添加软件
                  </Button>
                </div>
                
                {deviceForm.softwareList.length === 0 ? (
                  <div className="text-xs text-muted-foreground py-2">
                    该设备暂无软件信息
                  </div>
                ) : (
                  <div className="space-y-3 mt-2">
                    {deviceForm.softwareList.map((software, index) => (
                      <div key={software.id} className="border rounded-md p-3 bg-background space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">软件 #{index + 1}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-5 w-5 p-0"
                            onClick={() => {
                              setDeviceForm(prev => ({
                                ...prev,
                                softwareList: prev.softwareList.filter(s => s.id !== software.id)
                              }));
                            }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3">
                          <div className="grid gap-1">
                            <Label className="text-xs">软件名称</Label>
                            <Input
                              value={software.name}
                              onChange={(e) => {
                                const updated = [...deviceForm.softwareList];
                                updated[index] = { ...updated[index], name: e.target.value };
                                setDeviceForm({ ...deviceForm, softwareList: updated });
                              }}
                              placeholder="如: OBS"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="grid gap-1">
                            <Label className="text-xs">版本</Label>
                            <Input
                              value={software.version}
                              onChange={(e) => {
                                const updated = [...deviceForm.softwareList];
                                updated[index] = { ...updated[index], version: e.target.value };
                                setDeviceForm({ ...deviceForm, softwareList: updated });
                              }}
                              placeholder="如: 29.1"
                              className="h-8 text-sm"
                            />
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-3">
                          <div className="grid gap-1">
                            <Label className="text-xs">状态</Label>
                            <Select
                              value={software.status}
                              onValueChange={(value: SoftwareStatus) => {
                                const updated = [...deviceForm.softwareList];
                                updated[index] = { ...updated[index], status: value };
                                setDeviceForm({ ...deviceForm, softwareList: updated });
                              }}
                            >
                              <SelectTrigger className="h-8 text-sm">
                                <SelectValue placeholder="选择状态" />
                              </SelectTrigger>
                              <SelectContent>
                                {softwareStatusOptions.map((option) => (
                                  <SelectItem key={option.value} value={option.value}>
                                    <span className={option.color}>{option.label}</span>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid gap-1">
                            <Label className="text-xs">许可证到期</Label>
                            <Input
                              type="date"
                              value={software.licenseExpiry || ''}
                              onChange={(e) => {
                                const updated = [...deviceForm.softwareList];
                                updated[index] = { ...updated[index], licenseExpiry: e.target.value || null };
                                setDeviceForm({ ...deviceForm, softwareList: updated });
                              }}
                              className="h-8 text-sm"
                            />
                          </div>
                        </div>
                        
                        <div className="grid gap-1">
                          <Label className="text-xs">备注</Label>
                          <Input
                            value={software.notes || ''}
                            onChange={(e) => {
                              const updated = [...deviceForm.softwareList];
                              updated[index] = { ...updated[index], notes: e.target.value };
                              setDeviceForm({ ...deviceForm, softwareList: updated });
                            }}
                            placeholder="可选备注信息"
                            className="h-8 text-sm"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeviceDialogOpen(false)}
            >
              取消
            </Button>
            <Button onClick={saveDevice}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 接口编辑对话框 */}
      <Dialog open={interfaceDialogOpen} onOpenChange={setInterfaceDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>添加接口</DialogTitle>
            <DialogDescription>
              配置设备的输入/输出接口
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="interface-type">接口类型</Label>
              <Select
                value={interfaceForm.type}
                onValueChange={(value) =>
                  setInterfaceForm({ ...interfaceForm, type: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择接口类型" />
                </SelectTrigger>
                <SelectContent>
                  {INTERFACE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="interface-name">接口名称</Label>
              <Input
                id="interface-name"
                value={interfaceForm.name}
                onChange={(e) =>
                  setInterfaceForm({ ...interfaceForm, name: e.target.value })
                }
                placeholder={`例如：${interfaceForm.type} IN 1`}
              />
            </div>
            <div className="grid gap-2">
              <Label>接口方向</Label>
              <RadioGroup
                value={interfaceForm.direction}
                onValueChange={(value: 'input' | 'output') =>
                  setInterfaceForm({ ...interfaceForm, direction: value })
                }
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="input" id="dir-input" />
                  <Label htmlFor="dir-input">输入接口 (IN)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="output" id="dir-output" />
                  <Label htmlFor="dir-output">输出接口 (OUT)</Label>
                </div>
              </RadioGroup>
            </div>
            <div className="grid gap-2">
              <Label>接口状态</Label>
              <Select
                value={interfaceForm.status}
                onValueChange={(value: 'available' | 'in_use' | 'faulty') =>
                  setInterfaceForm({ ...interfaceForm, status: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      可用
                    </div>
                  </SelectItem>
                  <SelectItem value="in_use">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-yellow-500" />
                      使用中
                    </div>
                  </SelectItem>
                  <SelectItem value="faulty">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-red-500" />
                      故障
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="interface-desc">备注说明</Label>
              <Input
                id="interface-desc"
                value={interfaceForm.description}
                onChange={(e) =>
                  setInterfaceForm({ ...interfaceForm, description: e.target.value })
                }
                placeholder="可选备注"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInterfaceDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={() => addInterface(interfaceForm.direction)}>
              添加
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 分区编辑对话框 */}
      <Dialog open={zoneDialogOpen} onOpenChange={setZoneDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingZone ? '编辑分区' : '添加分区'}
            </DialogTitle>
            <DialogDescription>
              {editingZone ? '管理分区内的设备' : '创建新的设备分区'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="zone-name">
                分区名称 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="zone-name"
                name="zone-name"
                value={zoneForm.name}
                onChange={(e) =>
                  setZoneForm({ ...zoneForm, name: e.target.value })
                }
                placeholder="例如：二层分享区"
              />
            </div>
            <div className="grid gap-2">
              <Label>
                分区性质 <span className="text-red-500">*</span>
              </Label>
              <div className="text-xs text-muted-foreground mb-2">
                选择分区的性质，AI将根据性质提供不同的链路方案
              </div>
              <RadioGroup
                value={zoneForm.type}
                onValueChange={(value: 'fixed' | 'temporary') =>
                  setZoneForm({ ...zoneForm, type: value })
                }
              >
                <div className="flex items-center space-x-2 mb-2">
                  <RadioGroupItem value="fixed" id="fixed" />
                  <Label htmlFor="fixed" className="cursor-pointer">
                    <div>
                      <div className="font-medium">固定建设分区</div>
                      <div className="text-xs text-muted-foreground">
                        长期使用的分区，设备固定安装，AI将提供稳定的链路方案
                      </div>
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="temporary" id="temporary" />
                  <Label htmlFor="temporary" className="cursor-pointer">
                    <div>
                      <div className="font-medium">临时搭建分区</div>
                      <div className="text-xs text-muted-foreground">
                        临时活动的分区，设备需要快速部署，AI将提供灵活的链路方案
                      </div>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>
            
            {/* 关联固定设备 - 用于分区图例展示接口 */}
            <div className="grid gap-2">
              <Label>关联固定设备（可选）</Label>
              <div className="text-xs text-muted-foreground mb-2">
                选择该分区内的固定设备，其接口将在分区图例中展示
              </div>
              <div className="max-h-[150px] overflow-y-auto border rounded-md p-2 space-y-1">
                {devices.filter(d => d.nature === 'fixed').length === 0 ? (
                  <div className="text-xs text-muted-foreground text-center py-2">
                    暂无固定设备，请先添加固定设备
                  </div>
                ) : (
                  devices.filter(d => d.nature === 'fixed').map((device) => (
                    <div
                      key={device.id}
                      className={`flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
                        zoneForm.fixedDeviceIds?.includes(device.id)
                          ? 'bg-primary/10 border-primary'
                          : 'hover:bg-muted/50 border-border'
                      }`}
                      onClick={() => {
                        setZoneForm(prev => ({
                          ...prev,
                          fixedDeviceIds: prev.fixedDeviceIds?.includes(device.id)
                            ? prev.fixedDeviceIds.filter(id => id !== device.id)
                            : [...(prev.fixedDeviceIds || []), device.id]
                        }));
                      }}
                    >
                      <div
                        className={`w-4 h-4 rounded-sm border flex items-center justify-center ${
                          zoneForm.fixedDeviceIds?.includes(device.id)
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-muted-foreground'
                        }`}
                      >
                        {zoneForm.fixedDeviceIds?.includes(device.id) && (
                          <Check className="h-3 w-3" />
                        )}
                      </div>
                      <div className="flex-1">
                        <span className="text-sm font-medium">{device.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">({device.type})</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {device.inputInterfaces?.length || 0}入/{device.outputInterfaces?.length || 0}出
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            
            {editingZone && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="zone-device-type">设备类型</Label>
                  <Select
                    value={selectedDeviceTypeForZone}
                    onValueChange={setSelectedDeviceTypeForZone}
                    name="zone-device-type"
                  >
                    <SelectTrigger id="zone-device-type" name="zone-device-type">
                      <SelectValue placeholder="请选择设备类型" />
                    </SelectTrigger>
                    <SelectContent>
                      {deviceTypes.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selectedDeviceTypeForZone && (
                  <div className="grid gap-2">
                    <Label>选择设备</Label>
                    <div className="max-h-[300px] overflow-y-auto border rounded-md p-2">
                      {devices
                        .filter((d) => d.type === selectedDeviceTypeForZone)
                        .map((device) => {
                          // 检查设备是否已经在当前分区中
                          const targetZone = zones.find((z) => z.id === editingZone.id);
                          const isInZone = targetZone?.device_ids?.includes(device.id);
                          
                          return (
                            <div
                              key={device.id}
                              className={`p-3 rounded-md mb-2 border ${
                                isInZone
                                  ? 'bg-muted border-border cursor-not-allowed'
                                  : 'bg-card hover:bg-accent cursor-pointer'
                              }`}
                              onClick={() => !isInZone && addDeviceToZone(selectedDeviceTypeForZone, device.id, editingZone.id)}
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="font-medium">{device.name}</div>
                                  <div className="text-sm text-muted-foreground">
                                    {device.description || '无描述'}
                                  </div>
                                </div>
                                {isInZone ? (
                                  <Check className="h-5 w-5 text-green-600" />
                                ) : (
                                  <Plus className="h-5 w-5 text-muted-foreground" />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      {devices.filter((d) => d.type === selectedDeviceTypeForZone).length === 0 && (
                        <div className="text-center py-8 text-muted-foreground">
                          该类型下暂无设备，请先在"全部设备"中添加设备
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {editingZone && editingZone.device_ids && editingZone.device_ids.length > 0 && (
                  <div className="grid gap-2">
                    <Label>已添加的设备 ({editingZone.device_ids.length})</Label>
                    <div className="max-h-[200px] overflow-y-auto border rounded-md p-2">
                      {editingZone.device_ids.map((deviceId) => {
                        const device = devices.find((d) => d.id === deviceId);
                        if (!device) return null;
                        
                        return (
                          <div
                            key={device.id}
                            className="p-3 rounded-md mb-2 border bg-muted flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium">{device.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {device.type}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeDeviceFromZone(editingZone.id, device.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setZoneDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={saveZone}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 设备类型添加/编辑对话框 */}
      <Dialog open={deviceTypeDialogOpen} onOpenChange={setDeviceTypeDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{editingDeviceType ? '编辑设备分类' : '添加设备分类'}</DialogTitle>
            <DialogDescription>
              {editingDeviceType ? '修改设备分类名称' : '创建新的设备分类，用于设备分类管理'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="device-type-name">
                分类名称 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="device-type-name"
                name="device-type-name"
                value={deviceTypeForm}
                onChange={(e) => setDeviceTypeForm(e.target.value)}
                placeholder="例如：安防设备"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setDeviceTypeDialogOpen(false);
              setEditingDeviceType(null);
              setDeviceTypeForm('');
            }}>
              取消
            </Button>
            <Button
              onClick={async () => {
                if (deviceTypeForm.trim()) {
                  let success = false;
                  if (editingDeviceType) {
                    success = await updateDeviceType(editingDeviceType, deviceTypeForm.trim());
                  } else {
                    success = await addDeviceType(deviceTypeForm.trim());
                  }
                  if (success) {
                    setDeviceTypeDialogOpen(false);
                    setDeviceTypeForm('');
                    setEditingDeviceType(null);
                  }
                }
              }}
              disabled={!deviceTypeForm.trim()}
            >
              {editingDeviceType ? '保存' : '添加'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 分区添加设备对话框 */}
      <Dialog open={addDeviceToZoneOpen} onOpenChange={setAddDeviceToZoneOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>添加设备到分区</DialogTitle>
            <DialogDescription>
              从设备库中选择设备添加到当前分区
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="device-type-select">设备类型</Label>
              <Select
                value={selectedDeviceTypeForZone}
                onValueChange={setSelectedDeviceTypeForZone}
              >
                <SelectTrigger id="device-type-select" name="device-type-select">
                  <SelectValue placeholder="请选择设备类型" />
                </SelectTrigger>
                <SelectContent>
                  {deviceTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedDeviceTypeForZone && (
              <div className="grid gap-2">
                <Label>选择设备</Label>
                <div className="max-h-[300px] overflow-y-auto border rounded-md p-2">
                  {devices
                    .filter((d) => d.type === selectedDeviceTypeForZone)
                    .map((device) => {
                      // 检查设备是否已经在当前分区中
                      const zone = zones.find((z) => z.id === Number(selectedZone));
                      const isInZone = zone?.device_ids?.includes(device.id);
                      
                      return (
                        <div
                          key={device.id}
                          className={`p-3 rounded-md mb-2 border ${
                            isInZone
                              ? 'bg-muted border-border cursor-not-allowed'
                              : 'bg-card hover:bg-accent cursor-pointer'
                          }`}
                          onClick={() => !isInZone && addDeviceToZone(selectedDeviceTypeForZone, device.id)}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">{device.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {device.description || '无描述'}
                              </div>
                            </div>
                            {isInZone ? (
                              <Check className="h-5 w-5 text-green-600" />
                            ) : (
                              <Plus className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  {devices.filter((d) => d.type === selectedDeviceTypeForZone).length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      该类型下暂无设备
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="text-sm text-muted-foreground">
              提示：点击设备即可添加到分区。如需添加新设备，请切换到"全部设备"模式添加。
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddDeviceToZoneOpen(false)}
            >
              完成
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 模板编辑对话框 */}
      <Dialog open={templateEditDialogOpen} onOpenChange={setTemplateEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑模板名称</DialogTitle>
            <DialogDescription>
              修改模板的名称
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="template-edit-name">模板名称</Label>
              <Input
                id="template-edit-name"
                name="template-edit-name"
                value={templateEditName}
                onChange={(e) => setTemplateEditName(e.target.value)}
                placeholder="例如：2024年3月北京总部直播间"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setTemplateEditDialogOpen(false);
                setTemplateEditName('');
              }}
            >
              取消
            </Button>
            <Button onClick={handleEditTemplateName}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI 设备助手对话框 */}
      <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              设备库 AI 助手
            </DialogTitle>
            <DialogDescription>
              基于飞书设备库数据，智能推荐设备、配置建议、故障排查
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto min-h-0 space-y-4 -mx-6 px-6">
            {aiMessages.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">您好！我是设备库 AI 助手</p>
                <p className="text-xs mt-2">您可以问我：</p>
                <ul className="text-xs mt-1 text-left max-w-[280px] mx-auto">
                  <li>• 推荐合适的设备型号</li>
                  <li>• 设备配置建议</li>
                  <li>• 设备故障排查</li>
                  <li>• 设备对比分析</li>
                </ul>
              </div>
            )}
            {aiMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-2 ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))}
            {aiLoading && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-lg px-4 py-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="mt-4 flex gap-2 -mx-6 px-6 pb-2">
            <Input
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAiSend()}
              placeholder="输入您的问题..."
              disabled={aiLoading}
              className="flex-1"
            />
            <Button onClick={handleAiSend} disabled={aiLoading || !aiInput.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
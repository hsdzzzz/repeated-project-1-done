'use client';

import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MapPin, Cable, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import {
  getInterfaceIcon,
  HdmiIcon,
  SdiIcon,
  XlrIcon,
} from '@/components/ui/interface-icons';

// 接口数据结构
export interface InterfaceSummary {
  type: string;
  direction: 'input' | 'output';
  count: number;
  available: number;
  inUse: number;
  faulty: number;
}

// 设备数据结构（简化版）
export interface DeviceForLegend {
  id: number;
  name: string;
  nature: 'fixed' | 'temporary';
  inputInterfaces: {
    id: string;
    name: string;
    type: string;
    status: 'available' | 'in_use' | 'faulty';
  }[];
  outputInterfaces: {
    id: string;
    name: string;
    type: string;
    status: 'available' | 'in_use' | 'faulty';
  }[];
}

// 分区数据结构（简化版）
export interface ZoneForLegend {
  id: number;
  name: string;
  type: 'fixed' | 'temporary';
  fixedDeviceIds: number[];
}

interface ZoneInterfaceLegendProps {
  zone: ZoneForLegend;
  devices: DeviceForLegend[];
  compact?: boolean;  // 紧凑模式
  className?: string;
}

// 汇总分区接口
function summarizeInterfaces(devices: DeviceForLegend[]): {
  inputs: InterfaceSummary[];
  outputs: InterfaceSummary[];
} {
  const inputMap = new Map<string, InterfaceSummary>();
  const outputMap = new Map<string, InterfaceSummary>();

  devices.forEach(device => {
    // 处理输入接口
    device.inputInterfaces?.forEach(iface => {
      const existing = inputMap.get(iface.type);
      if (existing) {
        existing.count++;
        if (iface.status === 'available') existing.available++;
        if (iface.status === 'in_use') existing.inUse++;
        if (iface.status === 'faulty') existing.faulty++;
      } else {
        inputMap.set(iface.type, {
          type: iface.type,
          direction: 'input',
          count: 1,
          available: iface.status === 'available' ? 1 : 0,
          inUse: iface.status === 'in_use' ? 1 : 0,
          faulty: iface.status === 'faulty' ? 1 : 0,
        });
      }
    });

    // 处理输出接口
    device.outputInterfaces?.forEach(iface => {
      const existing = outputMap.get(iface.type);
      if (existing) {
        existing.count++;
        if (iface.status === 'available') existing.available++;
        if (iface.status === 'in_use') existing.inUse++;
        if (iface.status === 'faulty') existing.faulty++;
      } else {
        outputMap.set(iface.type, {
          type: iface.type,
          direction: 'output',
          count: 1,
          available: iface.status === 'available' ? 1 : 0,
          inUse: iface.status === 'in_use' ? 1 : 0,
          faulty: iface.status === 'faulty' ? 1 : 0,
        });
      }
    });
  });

  return {
    inputs: Array.from(inputMap.values()),
    outputs: Array.from(outputMap.values()),
  };
}

// 单个接口项组件
function InterfaceItem({
  summary,
  compact = false,
}: {
  summary: InterfaceSummary;
  compact?: boolean;
}) {
  const IconComponent = getInterfaceIcon(summary.type);

  return (
    <div
      className={`flex items-center gap-2 px-2 py-1.5 rounded-md ${
        summary.direction === 'input'
          ? 'bg-green-50 dark:bg-green-950/30'
          : 'bg-blue-50 dark:bg-blue-950/30'
      }`}
    >
      {/* 接口图标 */}
      <IconComponent size="sm" className="text-muted-foreground" />

      {/* 类型标签 */}
      <Badge variant="outline" className="text-[10px] px-1 h-4 font-mono">
        {summary.type}
      </Badge>

      {/* 方向标识 */}
      <span
        className={`text-[10px] font-medium ${
          summary.direction === 'input'
            ? 'text-green-600 dark:text-green-400'
            : 'text-blue-600 dark:text-blue-400'
        }`}
      >
        {summary.direction === 'input' ? 'IN' : 'OUT'}
      </span>

      {/* 可用数量 */}
      <div className="flex items-center gap-1 ml-auto">
        {summary.faulty > 0 && (
          <div className="flex items-center gap-0.5 text-red-500" title="故障">
            <XCircle className="h-3 w-3" />
            <span className="text-[10px]">{summary.faulty}</span>
          </div>
        )}
        {summary.inUse > 0 && (
          <div className="flex items-center gap-0.5 text-yellow-500" title="使用中">
            <AlertCircle className="h-3 w-3" />
            <span className="text-[10px]">{summary.inUse}</span>
          </div>
        )}
        <div
          className="flex items-center gap-0.5"
          title={`可用 ${summary.available}/${summary.count}`}
        >
          <CheckCircle className="h-3 w-3 text-green-500" />
          <span className="text-[10px] font-medium text-green-600 dark:text-green-400">
            {summary.available}/{summary.count}
          </span>
        </div>
      </div>
    </div>
  );
}

// 分区接口图例主组件
export function ZoneInterfaceLegend({
  zone,
  devices,
  compact = false,
  className = '',
}: ZoneInterfaceLegendProps) {
  // 筛选出该分区的固定设备
  const fixedDevices = devices.filter(
    d => zone.fixedDeviceIds?.includes(d.id) && d.nature === 'fixed'
  );

  // 汇总接口
  const { inputs, outputs } = summarizeInterfaces(fixedDevices);

  // 如果没有固定设备或没有接口，显示空状态
  if (fixedDevices.length === 0) {
    return (
      <Card className={`p-3 ${className}`}>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin className="h-4 w-4" />
          <span className="text-sm font-medium">{zone.name}</span>
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          暂无关联的固定设备，请在分区设置中添加固定设备
        </div>
      </Card>
    );
  }

  if (inputs.length === 0 && outputs.length === 0) {
    return (
      <Card className={`p-3 ${className}`}>
        <div className="flex items-center gap-2 text-muted-foreground">
          <MapPin className="h-4 w-4" />
          <span className="text-sm font-medium">{zone.name}</span>
        </div>
        <div className="mt-2 text-xs text-muted-foreground">
          关联的固定设备暂无接口配置，请编辑设备添加接口信息
        </div>
      </Card>
    );
  }

  // 紧凑模式
  if (compact) {
    return (
      <Card className={`p-2 ${className}`}>
        <div className="flex items-center gap-2 mb-2">
          <MapPin className="h-3 w-3 text-muted-foreground" />
          <span className="text-xs font-medium">{zone.name}</span>
          <Badge variant="outline" className="text-[10px] h-4">
            {fixedDevices.length} 设备
          </Badge>
        </div>
        <div className="flex flex-wrap gap-1">
          {inputs.map((iface, idx) => (
            <InterfaceItem key={`in-${idx}`} summary={iface} compact />
          ))}
          {outputs.map((iface, idx) => (
            <InterfaceItem key={`out-${idx}`} summary={iface} compact />
          ))}
        </div>
      </Card>
    );
  }

  // 完整模式
  return (
    <Card className={`overflow-hidden ${className}`}>
      {/* 标题栏 */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-b">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{zone.name}</span>
          <Badge variant="outline" className="text-[10px] h-4">
            {zone.type === 'fixed' ? '固定建设' : '临时搭建'}
          </Badge>
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Cable className="h-3 w-3" />
          <span>{fixedDevices.length} 台固定设备</span>
        </div>
      </div>

      {/* 接口列表 */}
      <ScrollArea className="max-h-[200px]">
        <div className="p-2 space-y-2">
          {/* 输入接口 */}
          {inputs.length > 0 && (
            <div>
              <div className="text-[10px] font-medium text-muted-foreground mb-1 px-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                输入接口 IN
              </div>
              <div className="space-y-1">
                {inputs.map((iface, idx) => (
                  <InterfaceItem key={`in-${idx}`} summary={iface} />
                ))}
              </div>
            </div>
          )}

          {/* 输出接口 */}
          {outputs.length > 0 && (
            <div>
              <div className="text-[10px] font-medium text-muted-foreground mb-1 px-1 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                输出接口 OUT
              </div>
              <div className="space-y-1">
                {outputs.map((iface, idx) => (
                  <InterfaceItem key={`out-${idx}`} summary={iface} />
                ))}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </Card>
  );
}

// 多分区图例组件
interface MultiZoneLegendProps {
  zones: ZoneForLegend[];
  devices: DeviceForLegend[];
  className?: string;
}

export function MultiZoneLegend({ zones, devices, className = '' }: MultiZoneLegendProps) {
  if (zones.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
        <Cable className="h-3 w-3" />
        分区接口图例
      </div>
      {zones.map(zone => (
        <ZoneInterfaceLegend
          key={zone.id}
          zone={zone}
          devices={devices}
          compact
        />
      ))}
    </div>
  );
}

export default ZoneInterfaceLegend;

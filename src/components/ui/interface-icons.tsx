'use client';

import React from 'react';

// 接口图标尺寸类型
type IconSize = 'sm' | 'md' | 'lg';

interface IconProps {
  size?: IconSize;
  className?: string;
}

// 尺寸映射
const sizeMap: Record<IconSize, number> = {
  sm: 14,
  md: 18,
  lg: 24,
};

// HDMI图标 - 梯形口带锯齿
export function HdmiIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 梯形外框 */}
      <path d="M4 8h16l-2 10H6L4 8z" />
      {/* 内部锯齿 */}
      <path d="M7 11h.5M10 11h.5M13.5 11h.5M16.5 11h.5" strokeWidth="2" />
      {/* 顶部开口 */}
      <path d="M7 8V6h10v2" />
    </svg>
  );
}

// SDI/BNC图标 - 圆形卡扣
export function SdiIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 外圆卡扣 */}
      <circle cx="12" cy="12" r="8" />
      {/* 内圈 */}
      <circle cx="12" cy="12" r="4" />
      {/* 卡扣槽 */}
      <path d="M12 4v2M12 18v2" strokeWidth="2" />
    </svg>
  );
}

// XLR图标 - 三孔圆形
export function XlrIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 圆形外壳 */}
      <circle cx="12" cy="12" r="9" />
      {/* 三孔排列 */}
      <circle cx="12" cy="8" r="1.5" fill="currentColor" />
      <circle cx="9" cy="14" r="1.5" fill="currentColor" />
      <circle cx="15" cy="14" r="1.5" fill="currentColor" />
    </svg>
  );
}

// RCA图标 - 莲花头
export function RcaIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 外圆 */}
      <circle cx="12" cy="12" r="6" />
      {/* 内圈 */}
      <circle cx="12" cy="12" r="3" />
      {/* 中心针 */}
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

// 网络RJ45图标 - 扁平8芯口
export function Rj45Icon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 外框 */}
      <rect x="4" y="6" width="16" height="12" rx="1" />
      {/* 底部缺口 */}
      <path d="M8 18v-2h8v2" />
      {/* 8芯线 */}
      <path d="M7 9h.5M10 9h.5M13 9h.5M16 9h.5M7 12h.5M10 12h.5M13 12h.5M16 12h.5" strokeWidth="2" />
    </svg>
  );
}

// 光纤图标 - 方形带光点
export function FiberIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 方形外壳 */}
      <rect x="5" y="5" width="14" height="14" rx="2" />
      {/* 光纤芯 */}
      <circle cx="12" cy="12" r="4" />
      {/* 光点效果 */}
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      {/* 光芒 */}
      <path d="M12 6v2M12 16v2M6 12h2M16 12h2" strokeWidth="1" />
    </svg>
  );
}

// USB图标
export function UsbIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* USB三叉符号 */}
      <path d="M12 3v6" />
      <path d="M8 7l4-4 4 4" />
      {/* 左分支 - 圆形 */}
      <circle cx="8" cy="15" r="2" />
      {/* 右分支 - 方形 */}
      <rect x="14" y="13" width="4" height="4" />
      {/* 底部三角 */}
      <path d="M12 9l-3 9h6l-3-9z" />
    </svg>
  );
}

// Thunderbolt图标 - 闪电
export function ThunderboltIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 闪电 */}
      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="currentColor" />
    </svg>
  );
}

// AES/EBU图标 - 数字音频
export function AesebuIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 外框 */}
      <rect x="4" y="6" width="16" height="12" rx="2" />
      {/* 数字波形 */}
      <path d="M6 12h2l1-3 2 6 1-3h6" />
    </svg>
  );
}

// Dante图标 - 网络音频
export function DanteIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 网络节点 */}
      <circle cx="12" cy="12" r="3" fill="currentColor" />
      {/* 连接线 */}
      <path d="M12 3v6M12 15v6M3 12h6M15 12h6" />
      {/* 音符 */}
      <path d="M18 8c0 1-1 2-2 2s-2-1-2-2 1-2 2-2 2 1 2 2z" fill="currentColor" />
      <path d="M16 10v4" />
    </svg>
  );
}

// NDI图标 - 网络视频
export function NdiIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 显示器外框 */}
      <rect x="3" y="4" width="18" height="12" rx="2" />
      {/* 网络信号 */}
      <path d="M7 10c0-2 2-4 5-4s5 2 5 4" />
      <path d="M9 10c0-1 1-2 3-2s3 1 3 2" />
      {/* 底座 */}
      <path d="M8 16v4M16 16v4M10 20h4" />
    </svg>
  );
}

// 其他/通用接口图标
export function GenericInterfaceIcon({ size = 'md', className = '' }: IconProps) {
  const s = sizeMap[size];
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* 通用端口 */}
      <rect x="6" y="8" width="12" height="8" rx="1" />
      {/* 内部连接 */}
      <path d="M9 12h6" />
      <circle cx="10" cy="12" r="1" fill="currentColor" />
      <circle cx="14" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

// 接口类型到图标组件的映射
export const InterfaceIconMap: Record<string, React.FC<IconProps>> = {
  'HDMI': HdmiIcon,
  'SDI': SdiIcon,
  'XLR': XlrIcon,
  'RCA': RcaIcon,
  '网络RJ45': Rj45Icon,
  '光纤': FiberIcon,
  'USB': UsbIcon,
  'Thunderbolt': ThunderboltIcon,
  'AES/EBU': AesebuIcon,
  'Dante': DanteIcon,
  'NDI': NdiIcon,
  '其他': GenericInterfaceIcon,
};

// 获取接口图标组件
export function getInterfaceIcon(type: string): React.FC<IconProps> {
  return InterfaceIconMap[type] || GenericInterfaceIcon;
}

'use client';

import { useState, useRef, useCallback, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ResizablePanelsProps {
  children: ReactNode;
  defaultLeftWidth?: number;
  minWidth?: number;
  className?: string;
}

export function ResizablePanels({
  children,
  defaultLeftWidth = 18,
  minWidth = 25,
  className = '',
}: ResizablePanelsProps) {
  const [leftWidth, setLeftWidth] = useState(defaultLeftWidth);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mouseleave', handleMouseUp);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current) return;
    const containerRect = containerRef.current.getBoundingClientRect();
    const newLeftWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;
    if (newLeftWidth >= minWidth && newLeftWidth <= 100 - minWidth) {
      setLeftWidth(newLeftWidth);
    }
  }, [minWidth]);

  const handleMouseUp = useCallback(() => {
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
    document.removeEventListener('mouseleave', handleMouseUp);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, []);

  const childArray = Array.isArray(children) ? children : [children, null];

  return (
    <div ref={containerRef} className={cn("relative flex w-full h-full", className)}>
      <div className="flex-shrink-0 overflow-hidden h-full" style={{ width: `${leftWidth}%` }}>
        {childArray[0]}
      </div>
      <div
        className="flex-shrink-0"
        style={{ width: 6, height: '100%', backgroundColor: 'hsl(var(--border))' }}
        onMouseDown={handleMouseDown}
      />
      <div className="flex-1 overflow-hidden h-full">
        {childArray[1]}
      </div>
    </div>
  );
}

/**
 * 项目数据辅助函数
 * 用于从服务端API加载和保存项目数据
 */

export interface ProjectData {
  projectId: number;
  messages: any[];
  linkage: {
    devices: any[];
    nodes?: any[]; // 兼容字段，与devices同义
    connections: any[];
    description: string;
    warnings: any[];
    timestamp: string;
  } | null;
  updatedAt: string;
}

/**
 * 从服务端加载项目数据
 */
export async function loadProjectData(projectId: number): Promise<ProjectData | null> {
  try {
    const response = await fetch(`/api/projects/${projectId}/data`);
    if (!response.ok) {
      if (response.status === 404) {
        return null; // 项目数据不存在
      }
      throw new Error(`Failed to load project data: ${response.status}`);
    }
    const result = await response.json();
    return result.data;
  } catch (error) {
    console.error('Failed to load project data:', error);
    return null;
  }
}

/**
 * 保存项目数据到服务端
 */
export async function saveProjectData(
  projectId: number,
  data: {
    messages?: any[];
    linkage?: {
      devices: any[];
      connections: any[];
      description: string;
      warnings: any[];
      timestamp: string;
    } | null;
  }
): Promise<boolean> {
  try {
    const response = await fetch(`/api/projects/${projectId}/data`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });
    
    if (!response.ok) {
      throw new Error(`Failed to save project data: ${response.status}`);
    }
    
    const result = await response.json();
    return result.success;
  } catch (error) {
    console.error('Failed to save project data:', error);
    return false;
  }
}

/**
 * 删除项目数据
 */
export async function deleteProjectData(projectId: number): Promise<boolean> {
  try {
    const response = await fetch(`/api/projects/${projectId}/data`, {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      throw new Error(`Failed to delete project data: ${response.status}`);
    }
    
    const result = await response.json();
    return result.success;
  } catch (error) {
    console.error('Failed to delete project data:', error);
    return false;
  }
}

/**
 * 保存项目对话历史（防抖版本）
 */
let saveMessagesTimeout: NodeJS.Timeout | null = null;
export async function saveProjectMessages(
  projectId: number,
  messages: any[],
  debounceMs: number = 500
): Promise<void> {
  // 清除之前的定时器
  if (saveMessagesTimeout) {
    clearTimeout(saveMessagesTimeout);
  }
  
  // 设置新的定时器进行防抖保存
  saveMessagesTimeout = setTimeout(async () => {
    await saveProjectData(projectId, { messages });
    saveMessagesTimeout = null;
  }, debounceMs);
}

/**
 * 保存项目链路数据（防抖版本）
 */
let saveLinkageTimeout: NodeJS.Timeout | null = null;
export async function saveProjectLinkage(
  projectId: number,
  linkage: {
    devices: any[];
    connections: any[];
    description: string;
    warnings: any[];
    timestamp: string;
  },
  debounceMs: number = 500
): Promise<void> {
  // 清除之前的定时器
  if (saveLinkageTimeout) {
    clearTimeout(saveLinkageTimeout);
  }
  
  // 设置新的定时器进行防抖保存
  saveLinkageTimeout = setTimeout(async () => {
    await saveProjectData(projectId, { linkage });
    saveLinkageTimeout = null;
  }, debounceMs);
}

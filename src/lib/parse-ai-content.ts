/**
 * 从AI回复内容中提取预警信息
 * 用于在生成链路时添加到"注意事项"中
 */

/**
 * 从AI回复中提取所有预警相关内容
 * 返回格式化的警告列表
 */
export function extractWarningsFromAIContent(content: string): string[] {
  const warnings: string[] = [];

  // 定义要提取的章节
  const sections = [
    { emoji: '⚠️', title: '风险提示', patterns: [/###\s*\d*\.\s*⚠️\s*风险提示/, /⚠️\s*风险提示/, /###\s*风险提示/] },
    { emoji: '📋', title: '软件状态', patterns: [/###\s*\d*\.\s*📋\s*软件状态/, /📋\s*软件状态/, /###\s*软件状态/] },
    { emoji: '🔄', title: '环路检测', patterns: [/###\s*\d*\.\s*🔄\s*环路检测/, /🔄\s*环路检测/, /###\s*环路检测/] },
    { emoji: '🤖', title: 'AI增强建议', patterns: [/###\s*\d*\.\s*🤖\s*AI增强建议/, /🤖\s*AI增强建议/, /###\s*AI增强建议/] },
    { emoji: '🚨', title: '应急预案', patterns: [/###\s*\d*\.\s*应急预案/, /###\s*应急方案/, /##\s*应急预案/] },
  ];

  const lines = content.split('\n');
  let currentSection: { emoji: string; title: string } | null = null;
  let sectionContent: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 检查是否是章节标题
    let foundSection: { emoji: string; title: string } | null = null;
    for (const section of sections) {
      for (const pattern of section.patterns) {
        if (pattern.test(line)) {
          foundSection = { emoji: section.emoji, title: section.title };
          break;
        }
      }
      if (foundSection) break;
    }

    if (foundSection) {
      // 如果之前有章节在收集，保存它
      if (currentSection && sectionContent.length > 0) {
        processSection(currentSection, sectionContent, warnings);
      }
      
      // 开始新章节
      currentSection = foundSection;
      sectionContent = [];
      continue;
    }

    // 检查是否遇到新的章节标题
    const isNewSection = /^#{1,3}\s/.test(line);
    
    if (isNewSection && currentSection) {
      // 结束当前章节
      if (sectionContent.length > 0) {
        processSection(currentSection, sectionContent, warnings);
      }
      currentSection = null;
      sectionContent = [];
      continue;
    }

    if (currentSection) {
      sectionContent.push(line);
    }
  }

  // 处理最后一个章节
  if (currentSection && sectionContent.length > 0) {
    processSection(currentSection, sectionContent, warnings);
  }

  return warnings;
}

/**
 * 处理章节内容，提取有意义的行
 */
function processSection(
  section: { emoji: string; title: string },
  content: string[],
  warnings: string[]
): void {
  // 添加章节标题作为分隔
  warnings.push(`【${section.emoji} ${section.title}】`);

  for (const line of content) {
    const trimmed = line.trim();
    
    // 跳过空行
    if (!trimmed) continue;
    
    // 跳过表格分隔行
    if (trimmed.match(/^\|?[-:]+\|?$/)) continue;
    
    // 提取列表项
    if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('•')) {
      warnings.push(trimmed.replace(/^[-*•]\s*/, ''));
    } else if (trimmed.startsWith('|')) {
      // 表格内容，去掉首尾的|
      const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|');
      const cleanCells = cells.map(c => c.trim()).filter(c => c);
      if (cleanCells.length > 0) {
        warnings.push(cleanCells.join(' | '));
      }
    } else if (trimmed.length > 5) {
      warnings.push(trimmed);
    }
  }
}

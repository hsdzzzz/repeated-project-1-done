'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sparkles, Send, Search, BookOpen, Tag, Filter, RefreshCw, Home, ArrowLeft, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Knowledge {
  id: string;
  code: string;
  title: string;
  content: string;
  domain: string;
  sourceType: string;
  sourceName: string;
  sourceUrl: string;
  status: string;
  createdAt: string;
}

interface Domain {
  name: string;
  count: number;
}

export default function KnowledgePage() {
  const router = useRouter();
  const [knowledge, setKnowledge] = useState<Knowledge[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('__all__');
  
  // AI 助手状态
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const loadKnowledge = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/knowledge');
      const result = await response.json();
      if (result.success) {
        setKnowledge(result.data);
        
        // 计算领域分布
        const domainMap = new Map<string, number>();
        result.data.forEach((k: Knowledge) => {
          const domain = k.domain || '未分类';
          domainMap.set(domain, (domainMap.get(domain) || 0) + 1);
        });
        setDomains(Array.from(domainMap.entries()).map(([name, count]) => ({ name, count })));
      }
    } catch (error) {
      console.error('Failed to load knowledge:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKnowledge();
  }, []);

  const filteredKnowledge = knowledge.filter(k => {
    const matchSearch = !searchQuery || 
      k.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchDomain = selectedDomain === '__all__' || !selectedDomain || k.domain === selectedDomain;
    return matchSearch && matchDomain;
  });

  const handleAiSend = async () => {
    if (!aiInput.trim() || aiLoading) return;

    const userMessage = aiInput.trim();
    setAiInput('');
    setAiMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setAiLoading(true);

    try {
      const response = await fetch('/api/knowledge/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: userMessage }),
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

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* 头部 */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => router.push('/')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <BookOpen className="h-6 w-6" />
                知识库
              </h1>
              <p className="text-sm text-muted-foreground">基于飞书知识库，AI 驱动的技术知识查询</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadKnowledge}>
              <RefreshCw className="h-4 w-4 mr-1" />
              刷新
            </Button>
            <Button size="sm" onClick={() => setAiDialogOpen(true)}>
              <Sparkles className="h-4 w-4 mr-1" />
              AI 助手
            </Button>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{knowledge.length}</div>
              <p className="text-sm text-muted-foreground">知识总数</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{domains.length}</div>
              <p className="text-sm text-muted-foreground">知识领域</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{knowledge.filter(k => k.status === '已发布').length}</div>
              <p className="text-sm text-muted-foreground">已发布</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{filteredKnowledge.length}</div>
              <p className="text-sm text-muted-foreground">当前显示</p>
            </CardContent>
          </Card>
        </div>

        {/* 搜索和筛选 */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索知识标题或内容..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedDomain} onValueChange={setSelectedDomain}>
            <SelectTrigger className="w-[200px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="筛选领域" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">全部领域</SelectItem>
              {domains.map(d => (
                <SelectItem key={d.name} value={d.name}>
                  {d.name} ({d.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 领域标签 */}
        {domains.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {domains.map(d => (
              <Badge
                key={d.name}
                variant={selectedDomain === d.name ? 'default' : 'outline'}
                className="cursor-pointer"
                onClick={() => setSelectedDomain(selectedDomain === d.name ? '__all__' : d.name)}
              >
                {d.name} ({d.count})
              </Badge>
            ))}
          </div>
        )}

        {/* 知识列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredKnowledge.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>暂无知识数据</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredKnowledge.map(k => (
              <Card key={k.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{k.title}</CardTitle>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline">{k.domain || '未分类'}</Badge>
                        <Badge variant="secondary">{k.sourceType}</Badge>
                        <Badge variant={k.status === '已发布' ? 'default' : 'outline'}>
                          {k.status}
                        </Badge>
                      </div>
                    </div>
                    {k.sourceUrl && (
                      <Button variant="ghost" size="sm" asChild>
                        <a href={k.sourceUrl} target="_blank" rel="noopener noreferrer">
                          <Plus className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-3">{k.content}</p>
                  {k.sourceName && (
                    <p className="text-xs text-muted-foreground mt-2">
                      来源：{k.sourceName}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* AI 助手对话框 */}
      <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              知识库 AI 助手
            </DialogTitle>
            <DialogDescription>
              基于飞书知识库数据，智能回答技术问题
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto min-h-0 space-y-4 -mx-6 px-6">
            {aiMessages.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">您好！我是知识库 AI 助手</p>
                <p className="text-xs mt-2">您可以问我：</p>
                <ul className="text-xs mt-1 text-left max-w-[280px] mx-auto">
                  <li>• RTSP 和 RTMP 的区别</li>
                  <li>• 如何配置编码器</li>
                  <li>• 交换机 VLAN 怎么划分</li>
                  <li>• NDI 是什么协议</li>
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

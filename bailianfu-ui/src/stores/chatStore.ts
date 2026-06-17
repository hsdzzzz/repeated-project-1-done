import { defineStore } from 'pinia'
import { ref } from 'vue'
import { agentApi } from '@/api'

export const useChatStore = defineStore('chat', () => {
  const messages = ref<{ id: string; role: string; content: string }[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  // 添加消息
  function addMessage(role: string, content: string) {
    messages.value.push({ id: `msg-${Date.now()}-${Math.random()}`, role, content })
  }

  // 发送消息 - 调用 /api/agent/chat（通用AI对话）
  async function sendMessage(content: string): Promise<string> {
    isLoading.value = true
    error.value = null

    // 添加用户消息
    addMessage('user', content)

    try {
      // 构建上下文（历史消息）
      const context = messages.value
        .slice(0, -1) // 排除刚添加的用户消息
        .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n')

      const res = await agentApi.chat({
        message: content,
        context: context || undefined,
        stream: false,
      })

      let reply = ''

      // unified-agent 返回格式: { answer, rounds, toolLog }
      // answer 里面可能包含 <think> 思考标签，需要去掉
      if (res.data?.answer) {
        reply = res.data.answer
          .replace(/<start_of_thought>[\s\S]*?<end_of_thought>/g, '')
          .replace(/<think>[\s\S]*?<\/think>/g, '')
          .trim()
      } else if (res.data?.choices?.[0]?.message?.content) {
        // OpenAI 格式
        reply = res.data.choices[0].message.content
      } else if (res.data?.content) {
        // 简单格式
        reply = res.data.content
      } else if (res.data?.data?.content) {
        // 嵌套格式
        reply = res.data.data.content
      } else {
        reply = JSON.stringify(res.data)
      }

      addMessage('assistant', reply)
      return reply
    } catch (e: any) {
      const errMsg = e.response?.data?.error || e.message || '发送失败'
      error.value = errMsg
      const fallbackReply = `抱歉，连接失败：${errMsg}\n\n请确保 unified-agent 服务已启动（端口 3002）。`
      addMessage('assistant', fallbackReply)
      return fallbackReply
    } finally {
      isLoading.value = false
    }
  }

  // 清空对话
  function clearMessages() {
    messages.value = []
    error.value = null
  }

  return {
    messages,
    isLoading,
    error,
    addMessage,
    sendMessage,
    clearMessages,
  }
})

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { linkageApi } from '@/api'

interface ParsedNode {
  id: string
  name: string
  type: string
  x: number
  y: number
}

interface ParsedConnection {
  id: string
  from: string
  to: string
  label: string
  type: string
  color: string
}

export const useLinkageStore = defineStore('linkage', () => {
  const isGenerating = ref(false)
  const generateError = ref<string | null>(null)
  const lastResult = ref<{
    nodes: ParsedNode[]
    connections: ParsedConnection[]
    description: string
    warnings: string[]
  } | null>(null)

  async function generateLinkage(prompt: string): Promise<{
    nodes: ParsedNode[]
    connections: ParsedConnection[]
  }> {
    isGenerating.value = true
    generateError.value = null

    try {
      const res = await linkageApi.generate({ prompt })
      const data = res.data

      if (!data.success) {
        throw new Error(data.error || '生成失败')
      }

      lastResult.value = {
        nodes: data.nodes || [],
        connections: data.connections || [],
        description: data.description || '',
        warnings: data.warnings || [],
      }

      return {
        nodes: data.nodes || [],
        connections: data.connections || [],
      }
    } catch (e: any) {
      const errMsg = e.response?.data?.error || e.message || '生成失败'
      generateError.value = errMsg
      throw new Error(errMsg)
    } finally {
      isGenerating.value = false
    }
  }

  return {
    isGenerating,
    generateError,
    lastResult,
    generateLinkage,
  }
})
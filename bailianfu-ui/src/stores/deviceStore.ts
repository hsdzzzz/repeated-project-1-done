import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Device, Zone } from '@/types'
import { devicesApi, zonesApi } from '@/api'

export const useDeviceStore = defineStore('devices', () => {
  // 状态
  const devices = ref<Device[]>([])
  const zones = ref<Zone[]>([])
  const selectedZoneId = ref<string | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  // 计算属性
  const filteredDevices = () => {
    if (!selectedZoneId.value) return devices.value
    return devices.value.filter(d => d.zone === selectedZoneId.value)
  }

  // 获取设备类型对应的颜色
  const getDeviceColor = (type: string) => {
    const colors: Record<string, { bg: string; border: string; label: string }> = {
      camera: { bg: '#00d4ff', border: '#0891b2', label: '📷' },
      encoder: { bg: '#a855f7', border: '#7c3aed', label: '🔄' },
      decoder: { bg: '#9333ea', border: '#7e22ce', label: '🔄' },
      switch: { bg: '#64748b', border: '#475569', label: '🔀' },
      router: { bg: '#475569', border: '#334155', label: '🌐' },
      monitor: { bg: '#22c55e', border: '#16a34a', label: '🖥️' },
      speaker: { bg: '#ec4899', border: '#db2777', label: '🔊' },
      server: { bg: '#f59e0b', border: '#d97706', label: '🖥️' },
      recorder: { bg: '#f97316', border: '#ea580c', label: '📹' },
      mic: { bg: '#14b8a6', border: '#0d9488', label: '🎤' },
      matrix: { bg: '#8b5cf6', border: '#7c3aed', label: '🔲' },
      mixer: { bg: '#06b6d4', border: '#0891b2', label: '🎚️' },
    }
    return colors[type] || { bg: '#64748b', border: '#475569', label: '📦' }
  }

  // 操作
  async function fetchDevices() {
    loading.value = true
    error.value = null
    try {
      devices.value = await devicesApi.list()
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  async function fetchZones() {
    try {
      zones.value = await zonesApi.list()
    } catch (e: any) {
      console.error('获取分区失败:', e)
    }
  }

  async function createDevice(data: Partial<Device>) {
    const device = await devicesApi.create(data)
    devices.value.push(device)
    return device
  }

  async function updateDevice(id: string, data: Partial<Device>) {
    const device = await devicesApi.update(id, data)
    const index = devices.value.findIndex(d => d.id === id)
    if (index !== -1) {
      devices.value[index] = device
    }
    return device
  }

  async function deleteDevice(id: string) {
    await devicesApi.delete(id)
    devices.value = devices.value.filter(d => d.id !== id)
  }

  function selectZone(zoneId: string | null) {
    selectedZoneId.value = zoneId
  }

  return {
    // 状态
    devices,
    zones,
    selectedZoneId,
    loading,
    error,
    // 计算属性
    filteredDevices,
    // 方法
    getDeviceColor,
    fetchDevices,
    fetchZones,
    createDevice,
    updateDevice,
    deleteDevice,
    selectZone,
  }
})

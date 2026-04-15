import { ref } from 'vue'

const API_BASE = '/api'

export interface PlanInfo {
  id: string
  dir: string
  files: string[]
}

export interface FileContent {
  content: string
  hash: string
}

export interface VersionInfo {
  id: string
  timestamp: string
  trigger: 'start' | 'delta' | 'rollback-temp' | 'auto-save'
  hash: string
}

export function useApi() {
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function getPlans(): Promise<PlanInfo[]> {
    loading.value = true
    error.value = null
    try {
      const resp = await fetch(`${API_BASE}/plans`)
      if (!resp.ok) throw new Error(await resp.text())
      return await resp.json()
    } catch (e: any) {
      error.value = e.message
      return []
    } finally {
      loading.value = false
    }
  }

  async function getPlanFiles(planId: string): Promise<string[]> {
    loading.value = true
    error.value = null
    try {
      const resp = await fetch(`${API_BASE}/plan/${planId}/files`)
      if (!resp.ok) throw new Error(await resp.text())
      const data = await resp.json()
      return data.files
    } catch (e: any) {
      error.value = e.message
      return []
    } finally {
      loading.value = false
    }
  }

  async function getFile(planId: string, filePath: string): Promise<FileContent | null> {
    loading.value = true
    error.value = null
    try {
      const encoded = filePath.split('/').map(s => encodeURIComponent(s)).join('/')
      const resp = await fetch(`${API_BASE}/plan/${planId}/file/${encoded}`)
      if (!resp.ok) throw new Error(await resp.text())
      return await resp.json()
    } catch (e: any) {
      error.value = e.message
      return null
    } finally {
      loading.value = false
    }
  }

  async function saveFile(planId: string, filePath: string, content: string, hash: string): Promise<FileContent | null> {
    try {
      const encoded = filePath.split('/').map(s => encodeURIComponent(s)).join('/')
      const resp = await fetch(`${API_BASE}/plan/${planId}/file/${encoded}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: filePath, content, hash }),
      })
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({ error: '保存失败' }))
        error.value = data.error || '保存失败'
        return null
      }
      const data = await resp.json()
      return { content, hash: data.hash }
    } catch (e: any) {
      error.value = e.message
      return null
    }
  }

  async function commit(planId: string, payload: {
    file: string
    originalHash: string
    changes: {
      edits: any[]
      comments: any[]
    }
  }): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const resp = await fetch(`${API_BASE}/plan/${planId}/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, ...payload }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      return true
    } catch (e: any) {
      error.value = e.message
      return false
    } finally {
      loading.value = false
    }
  }

  async function getVersions(planId: string, filePath: string): Promise<VersionInfo[]> {
    try {
      const encoded = filePath.split('/').map(s => encodeURIComponent(s)).join('/')
      const resp = await fetch(`${API_BASE}/plan/${planId}/versions/${encoded}`)
      if (!resp.ok) throw new Error(await resp.text())
      return await resp.json()
    } catch {
      return []
    }
  }

  async function getVersionContent(planId: string, filePath: string, versionId: string): Promise<FileContent | null> {
    try {
      const encoded = filePath.split('/').map(s => encodeURIComponent(s)).join('/')
      const resp = await fetch(`${API_BASE}/plan/${planId}/version/${versionId}/${encoded}`)
      if (!resp.ok) throw new Error(await resp.text())
      return await resp.json()
    } catch {
      return null
    }
  }

  async function rollback(planId: string, filePath: string, versionId: string): Promise<boolean> {
    try {
      const resp = await fetch(`${API_BASE}/plan/${planId}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: filePath, versionId }),
      })
      if (!resp.ok) throw new Error(await resp.text())
      return true
    } catch (e: any) {
      error.value = e.message
      return false
    }
  }

  return { loading, error, getPlans, getPlanFiles, getFile, saveFile, commit, getVersions, getVersionContent, rollback }
}

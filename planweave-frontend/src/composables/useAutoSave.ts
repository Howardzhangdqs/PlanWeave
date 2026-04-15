import { ref, watch, type Ref } from 'vue'
import { useApi, type FileContent } from './useApi'

export type SaveMode = 'auto' | 'manual'

export function useAutoSave(
  planId: string,
  selectedFile: Ref<string | null>,
  editContent: Ref<string>,
  fileContent: Ref<FileContent | null>,
) {
  const { saveFile } = useApi()

  const saveMode = ref<SaveMode>('auto')
  const saving = ref(false)
  const lastSavedHash = ref<string | null>(null)
  const saveError = ref<string | null>(null)

  const history = ref<string[]>([])
  const historyIndex = ref(-1)
  const maxHistory = 200

  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  const DEBOUNCE_MS = 500

  function initHistory(content: string) {
    history.value = [content]
    historyIndex.value = 0
  }

  function pushHistory(content: string) {
    if (historyIndex.value >= 0 && history.value[historyIndex.value] === content) return
    history.value = history.value.slice(0, historyIndex.value + 1)
    history.value.push(content)
    if (history.value.length > maxHistory) {
      history.value = history.value.slice(history.value.length - maxHistory)
    }
    historyIndex.value = history.value.length - 1
  }

  function undo(): boolean {
    if (historyIndex.value <= 0) return false
    historyIndex.value--
    editContent.value = history.value[historyIndex.value]!
    return true
  }

  function redo(): boolean {
    if (historyIndex.value >= history.value.length - 1) return false
    historyIndex.value++
    editContent.value = history.value[historyIndex.value]!
    return true
  }

  async function doSave(): Promise<boolean> {
    if (!selectedFile.value || !fileContent.value) return false
    saving.value = true
    saveError.value = null
    const result = await saveFile(
      planId,
      selectedFile.value,
      editContent.value,
      fileContent.value.hash,
    )
    saving.value = false
    if (result) {
      lastSavedHash.value = result.hash
      fileContent.value = result
      return true
    }
    saveError.value = '保存失败'
    return false
  }

  function triggerAutoSave() {
    if (saveMode.value !== 'auto') return
    if (!selectedFile.value || !fileContent.value) return
    if (editContent.value === fileContent.value.content) return
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      doSave()
    }, DEBOUNCE_MS)
  }

  function manualSave(): Promise<boolean> {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    return doSave()
  }

  watch(editContent, (newVal) => {
    pushHistory(newVal)
    triggerAutoSave()
  })

  watch(selectedFile, () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
  })

  return {
    saveMode,
    saving,
    saveError,
    lastSavedHash,
    initHistory,
    undo,
    redo,
    manualSave,
    doSave,
  }
}

import { ref } from 'vue'
import { useApi } from './useApi'
import { diffLines } from 'diff'

export interface CommentEntry {
  start: string
  end: string
  selectedText: string
  comment: string
}

export interface EditEntry {
  type: 'edit'
  hunk: string
}

export function useCommit(planId: string) {
  const api = useApi()
  const submitting = ref(false)
  const success = ref(false)

  async function submitCommit(
    file: string,
    originalHash: string,
    originalContent: string,
    modifiedContent: string,
    comments: CommentEntry[]
  ): Promise<boolean> {
    submitting.value = true
    success.value = false

    const edits: EditEntry[] = []
    if (originalContent !== modifiedContent) {
      const changes = diffLines(originalContent, modifiedContent)
      for (const change of changes) {
        if (change.added || change.removed) {
          edits.push({
            type: 'edit',
            hunk: change.value,
          })
        }
      }
    }

    if (edits.length === 0 && comments.length === 0) {
      submitting.value = false
      return true
    }

    const result = await api.commit(planId, {
      file,
      originalHash,
      changes: {
        edits,
        comments,
      },
    })

    success.value = result
    submitting.value = false
    return result
  }

  return { submitting, success, submitCommit }
}

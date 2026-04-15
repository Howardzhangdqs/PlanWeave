<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import Vditor from 'vditor'
import 'vditor/dist/index.css'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  textSelected: [event: { text: string; start: string; end: string; x: number; y: number }]
}>()

const containerEl = ref<HTMLElement | null>(null)
let vditor: Vditor | null = null
let selfEdit = false

onMounted(() => {
  initVditor()
})

onUnmounted(() => {
  if (vditor) {
    vditor.destroy()
    vditor = null
  }
})

function initVditor() {
  if (!containerEl.value) return

  vditor = new Vditor(containerEl.value, {
    height: '100%',
    mode: 'ir',
    toolbar: [
      'headings', 'bold', 'italic', 'strike', '|',
      'list', 'ordered-list', 'check', '|',
      'quote', 'code', 'inline-code', '|',
      'link', 'table', '|',
      'undo', 'redo', '|',
      'edit-mode',
    ],
    toolbarConfig: {
      pin: true,
    },
    cache: {
      enable: false,
    },
    value: props.modelValue,
    input: (value: string) => {
      if (selfEdit) {
        selfEdit = false
        return
      }
      emit('update:modelValue', value)
    },
    after: () => {
      bindSelectionListener()
    },
    cdn: '/vditor',
  })
}

function bindSelectionListener() {
  if (!vditor) return
  const irEl = document.querySelector('.vditor-ir')
  const wysiwygEl = document.querySelector('.vditor-wysiwyg')
  if (irEl) irEl.addEventListener('mouseup', onMouseUp)
  if (wysiwygEl) wysiwygEl.addEventListener('mouseup', onMouseUp)
}

function getActiveEditorEl(): HTMLElement | null {
  const irEl = document.querySelector('.vditor-ir') as HTMLElement | null
  const wysiwygEl = document.querySelector('.vditor-wysiwyg') as HTMLElement | null
  if (irEl && irEl.offsetParent !== null) return irEl
  if (wysiwygEl && wysiwygEl.offsetParent !== null) return wysiwygEl
  return irEl || wysiwygEl
}

function onMouseUp() {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || !selection.rangeCount) return

  const range = selection.getRangeAt(0)
  const selectedText = selection.toString().trim()
  if (!selectedText) return

  const rect = range.getBoundingClientRect()

  const previewEl = getActiveEditorEl()
  if (!previewEl) return
  if (!previewEl.contains(range.startContainer)) return

  const fullText = previewEl.textContent || ''
  const preRange = document.createRange()
  preRange.selectNodeContents(previewEl)
  preRange.setEnd(range.startContainer, range.startOffset)
  const startOffset = preRange.toString().length
  const endOffset = startOffset + selectedText.length

  const start = getLineCol(fullText, startOffset)
  const end = getLineCol(fullText, endOffset)

  emit('textSelected', {
    text: selectedText,
    start,
    end,
    x: rect.left + rect.width / 2,
    y: rect.top,
  })
}

function getLineCol(text: string, offset: number): string {
  const before = text.substring(0, offset)
  const lines = before.split('\n')
  const line = lines.length
  const col = (lines[lines.length - 1]?.length ?? 0) + 1
  return `L${line}:${col}`
}

watch(() => props.modelValue, (val) => {
  if (selfEdit) {
    selfEdit = false
    return
  }
  if (vditor) {
    const current = vditor.getValue()
    if (current !== val) {
      selfEdit = true
      vditor.setValue(val)
    }
  }
})

watch(() => props.modelValue, () => {}, { flush: 'post' })

defineExpose({
  getValue: () => vditor?.getValue() ?? '',
})
</script>

<template>
  <div ref="containerEl" class="vditor-container" />
</template>

<style scoped>
.vditor-container {
  width: 100%;
  height: 100%;
}
</style>

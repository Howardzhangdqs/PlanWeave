<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { marked } from 'marked'

const props = defineProps<{ content: string }>()

const emit = defineEmits<{
  textSelected: [event: { text: string; start: string; end: string; x: number; y: number }]
}>()

const previewEl = ref<HTMLElement | null>(null)

const renderedHtml = computed(() => {
  return marked(props.content)
})

function getLineCol(text: string, offset: number): string {
  const before = text.substring(0, offset)
  const lines = before.split('\n')
  const line = lines.length
  const col = (lines[lines.length - 1]?.length ?? 0) + 1
  return `L${line}:${col}`
}

function onMouseUp() {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || !selection.rangeCount) return

  const range = selection.getRangeAt(0)
  const selectedText = selection.toString().trim()
  if (!selectedText) return

  const container = previewEl.value
  if (!container) return

  if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) return

  const fullText = container.textContent || ''
  const preRange = document.createRange()
  preRange.selectNodeContents(container)
  preRange.setEnd(range.startContainer, range.startOffset)
  const startOffset = preRange.toString().length
  const endOffset = startOffset + selectedText.length

  const start = getLineCol(fullText, startOffset)
  const end = getLineCol(fullText, endOffset)

  const rect = range.getBoundingClientRect()
  emit('textSelected', {
    text: selectedText,
    start,
    end,
    x: rect.left + rect.width / 2,
    y: rect.top,
  })
}

onMounted(() => {
  marked.setOptions({
    gfm: true,
    breaks: true,
  })
})
</script>

<template>
  <div
    ref="previewEl"
    class="markdown-preview"
    v-html="renderedHtml"
    @mouseup="onMouseUp"
  />
</template>

<style scoped>
.markdown-preview {
  padding: 20px 24px;
  line-height: 1.7;
  font-size: 15px;
}

.markdown-preview :deep(h1) {
  font-size: 24px;
  font-weight: 700;
  margin: 24px 0 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--color-border);
}

.markdown-preview :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 20px 0 10px;
}

.markdown-preview :deep(h3) {
  font-size: 17px;
  font-weight: 600;
  margin: 16px 0 8px;
}

.markdown-preview :deep(p) {
  margin: 8px 0;
}

.markdown-preview :deep(ul), .markdown-preview :deep(ol) {
  margin: 8px 0;
  padding-left: 24px;
}

.markdown-preview :deep(li) {
  margin: 4px 0;
}

.markdown-preview :deep(code) {
  background: var(--color-surface);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
}

.markdown-preview :deep(pre) {
  background: #1a1a2e;
  color: #e0e0e0;
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
  margin: 12px 0;
}

.markdown-preview :deep(pre code) {
  background: none;
  padding: 0;
  font-size: 13px;
}

.markdown-preview :deep(blockquote) {
  border-left: 3px solid var(--color-primary);
  padding-left: 16px;
  color: var(--color-text-secondary);
  margin: 12px 0;
}

.markdown-preview :deep(a) {
  color: var(--color-primary);
}

.markdown-preview :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
}

.markdown-preview :deep(th), .markdown-preview :deep(td) {
  border: 1px solid var(--color-border);
  padding: 8px 12px;
  text-align: left;
}

.markdown-preview :deep(th) {
  background: var(--color-surface);
  font-weight: 600;
}

.markdown-preview :deep(hr) {
  border: none;
  border-top: 1px solid var(--color-border);
  margin: 16px 0;
}

.markdown-preview :deep(img) {
  max-width: 100%;
  border-radius: 8px;
}
</style>

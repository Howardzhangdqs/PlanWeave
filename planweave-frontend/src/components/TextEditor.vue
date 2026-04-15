<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ modelValue: string }>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  textSelected: [event: { text: string; start: string; end: string; x: number; y: number }]
}>()

const textarea = ref<HTMLTextAreaElement | null>(null)

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLTextAreaElement).value)
}

function getLineCol(text: string, offset: number): string {
  const before = text.substring(0, offset)
  const lines = before.split('\n')
  const line = lines.length
  const col = (lines[lines.length - 1]?.length ?? 0) + 1
  return `L${line}:${col}`
}

function onMouseUp() {
  const el = textarea.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  if (start === end) return

  const selectedText = el.value.substring(start, end)
  if (!selectedText.trim()) return

  const startPos = getLineCol(el.value, start)
  const endPos = getLineCol(el.value, end)

  const rect = el.getBoundingClientRect()
  const lineHeight = 20
  const linesBefore = el.value.substring(0, start).split('\n').length - 1
  const y = rect.top + linesBefore * lineHeight

  emit('textSelected', {
    text: selectedText,
    start: startPos,
    end: endPos,
    x: rect.left + rect.width / 2,
    y: Math.max(y, rect.top),
  })
}

watch(() => props.modelValue, () => {})
</script>

<template>
  <textarea
    ref="textarea"
    class="text-editor"
    :value="modelValue"
    @input="onInput"
    @mouseup="onMouseUp"
    spellcheck="false"
    placeholder="选择文件后在此编辑内容..."
  />
</template>

<style scoped>
.text-editor {
  width: 100%;
  height: 100%;
  resize: none;
  border: none;
  outline: none;
  padding: 16px 20px;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 14px;
  line-height: 1.6;
  background: var(--color-bg);
  color: var(--color-text);
}
</style>

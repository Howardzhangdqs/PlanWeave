<script setup lang="ts">
import { ref, onMounted } from 'vue'

const props = defineProps<{
  x: number
  y: number
}>()

const emit = defineEmits<{
  submit: [comment: string]
  cancel: []
}>()

const comment = ref('')
const el = ref<HTMLElement | null>(null)

function onSubmit() {
  if (!comment.value.trim()) return
  emit('submit', comment.value.trim())
  comment.value = ''
}

function onCancel() {
  comment.value = ''
  emit('cancel')
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    onCancel()
  }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    onSubmit()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    ref="el"
    class="comment-popup"
    :style="{ left: `${x}px`, top: `${y - 10}px` }"
  >
    <div class="popup-arrow" />
    <div class="popup-body">
      <textarea
        v-model="comment"
        class="comment-input"
        placeholder="输入批注内容... (Ctrl+Enter 提交)"
        rows="3"
        autofocus
      />
      <div class="popup-actions">
        <button class="btn-secondary" @click="onCancel">取消</button>
        <button class="btn-primary" :disabled="!comment.trim()" @click="onSubmit">添加批注</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.comment-popup {
  position: fixed;
  z-index: 1000;
  transform: translate(-50%, -100%);
  min-width: 280px;
}

.popup-arrow {
  width: 0;
  height: 0;
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-top: 8px solid var(--color-border);
  margin: 0 auto;
}

.popup-body {
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.12);
}

.comment-input {
  width: 100%;
  resize: vertical;
  min-height: 60px;
  margin-bottom: 8px;
}

.popup-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

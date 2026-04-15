<script setup lang="ts">
import { useToast } from '../composables/useToast'

const { toasts, remove } = useToast()

function typeClass(type: string): string {
  return `toast-${type}`
}

function typeIcon(type: string): string {
  const map: Record<string, string> = {
    success: '✓',
    error: '✕',
    info: 'ℹ',
    warning: '⚠',
  }
  return map[type] || 'ℹ'
}
</script>

<template>
  <Teleport to="body">
    <div class="toast-container">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="typeClass(toast.type)"
          @click="remove(toast.id)"
        >
          <span class="toast-icon">{{ typeIcon(toast.type) }}</span>
          <span class="toast-message">{{ toast.message }}</span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-container {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  pointer-events: auto;
  cursor: pointer;
  max-width: 360px;
  word-break: break-word;
  border: 1px solid transparent;
}

.toast-icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}

.toast-success {
  background: rgba(45, 106, 79, 0.08);
  color: var(--color-success);
  border-color: rgba(45, 106, 79, 0.15);
}

.toast-success .toast-icon {
  background: var(--color-success);
  color: #fff;
}

.toast-error {
  background: rgba(230, 57, 70, 0.08);
  color: var(--color-danger);
  border-color: rgba(230, 57, 70, 0.15);
}

.toast-error .toast-icon {
  background: var(--color-danger);
  color: #fff;
}

.toast-info {
  background: rgba(67, 97, 238, 0.08);
  color: var(--color-primary);
  border-color: rgba(67, 97, 238, 0.15);
}

.toast-info .toast-icon {
  background: var(--color-primary);
  color: #fff;
}

.toast-warning {
  background: rgba(255, 193, 7, 0.12);
  color: #b8860b;
  border-color: rgba(255, 193, 7, 0.2);
}

.toast-warning .toast-icon {
  background: #f0a500;
  color: #fff;
}

.toast-enter-active {
  transition: all 0.25s ease-out;
}

.toast-leave-active {
  transition: all 0.2s ease-in;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(40px);
}

.toast-move {
  transition: transform 0.2s ease;
}
</style>

<script setup lang="ts">
import ToastContainer from './components/ToastContainer.vue'
</script>

<template>
  <router-view />
  <ToastContainer />
</template>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:root {
  --color-bg: #ffffff;
  --color-surface: #f8f9fa;
  --color-border: #e2e6ea;
  --color-text: #1a1a2e;
  --color-text-secondary: #6c757d;
  --color-primary: #4361ee;
  --color-primary-hover: #3a56d4;
  --color-accent: #7209b7;
  --color-danger: #e63946;
  --color-success: #2d6a4f;
  --color-highlight: #fff3cd;
  --sidebar-width: 240px;
  --toolbar-height: 48px;
}

html, body, #app {
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--color-text);
  background: var(--color-bg);
}

a {
  color: var(--color-primary);
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

button {
  cursor: pointer;
  border: none;
  border-radius: 6px;
  padding: 6px 14px;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.15s, opacity 0.15s;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--color-primary);
  color: #fff;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
}

.btn-secondary {
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-secondary:hover:not(:disabled) {
  background: #e9ecef;
}

input, textarea {
  font-family: inherit;
  font-size: 14px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 8px 12px;
  outline: none;
  transition: border-color 0.15s;
}

input:focus, textarea:focus {
  border-color: var(--color-primary);
}
</style>

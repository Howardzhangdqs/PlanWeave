<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useApi, type FileContent } from '../composables/useApi'
import { useWebSocket, type WsMessage } from '../composables/useWebSocket'
import { useCommit, type CommentEntry } from '../composables/useCommit'
import { useAutoSave } from '../composables/useAutoSave'
import { useToast } from '../composables/useToast'
import FileTree from '../components/FileTree.vue'
import MarkdownEditor from '../components/MarkdownEditor.vue'
import CommentPopup from '../components/CommentPopup.vue'
import VersionTimeline from '../components/VersionTimeline.vue'

const props = defineProps<{ planId: string }>()

const { getPlanFiles, getFile } = useApi()
const { onMessage } = useWebSocket()
const { submitting, submitCommit } = useCommit(props.planId)
const toast = useToast()

const files = ref<string[]>([])
const selectedFile = ref<string | null>(null)
const fileContent = ref<FileContent | null>(null)
const editContent = ref('')
const comments = ref<CommentEntry[]>([])
const showCommentPopup = ref(false)
const commentPopupPosition = ref({ x: 0, y: 0 })
const pendingSelection = ref<{ text: string; start: string; end: string } | null>(null)
const changeNotice = ref<string | null>(null)
const showVersionPanel = ref(true)
let loadVersion = 0

const {
  saveMode,
  saving: autoSaving,
  initHistory,
  undo,
  redo,
  manualSave,
} = useAutoSave(props.planId, selectedFile, editContent, fileContent)

const versionTimeline = ref<InstanceType<typeof VersionTimeline> | null>(null)

onMounted(async () => {
  files.value = await getPlanFiles(props.planId)
  document.addEventListener('keydown', handleKeydown)
})

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
    e.preventDefault()
    undo()
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
    e.preventDefault()
    redo()
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    manualSave()
  }
}

onMessage((msg: WsMessage) => {
  if (msg.planId !== props.planId) return
  if (msg.type === 'file-changed' && msg.file) {
    changeNotice.value = `文件 ${msg.file} 已变更，正在刷新...`
    setTimeout(() => { changeNotice.value = null }, 3000)
    if (selectedFile.value) {
      reloadCurrentFile()
    }
    getPlanFiles(props.planId).then(f => { files.value = f })
  }
  if (msg.type === 'file-added' || msg.type === 'file-deleted') {
    getPlanFiles(props.planId).then(f => { files.value = f })
  }
  if (msg.type === 'version-created') {
    versionTimeline.value?.loadVersions()
  }
})

async function onSelectFile(file: string) {
  selectedFile.value = file
  comments.value = []
  await reloadCurrentFile()
}

async function reloadCurrentFile() {
  if (!selectedFile.value) return
  const version = ++loadVersion
  const data = await getFile(props.planId, selectedFile.value)
  if (version !== loadVersion) return
  if (data) {
    fileContent.value = data
    editContent.value = data.content
    initHistory(data.content)
  }
}

function onTextSelected(event: { text: string; start: string; end: string; x: number; y: number }) {
  pendingSelection.value = { text: event.text, start: event.start, end: event.end }
  commentPopupPosition.value = { x: event.x, y: event.y }
  showCommentPopup.value = true
}

function onCommentSubmit(comment: string) {
  if (pendingSelection.value) {
    comments.value.push({
      start: pendingSelection.value.start,
      end: pendingSelection.value.end,
      selectedText: pendingSelection.value.text,
      comment,
    })
  }
  showCommentPopup.value = false
  pendingSelection.value = null
}

function onCommentCancel() {
  showCommentPopup.value = false
  pendingSelection.value = null
}

async function handleSubmit() {
  if (!selectedFile.value || !fileContent.value) return
  const ok = await submitCommit(
    selectedFile.value,
    fileContent.value.hash,
    fileContent.value.content,
    editContent.value,
    comments.value
  )
  if (ok) {
    comments.value = []
    await reloadCurrentFile()
    versionTimeline.value?.loadVersions()
    toast.success('反馈已提交！')
  } else {
    toast.error('提交失败，请重试。')
  }
}

function goBack() {
  window.location.href = '/'
}

async function onRollback() {
  await reloadCurrentFile()
  versionTimeline.value?.loadVersions()
}

const hasChanges = ref(false)
watch(editContent, () => {
  hasChanges.value = fileContent.value
    ? editContent.value !== fileContent.value.content
    : false
})

function toggleSaveMode() {
  saveMode.value = saveMode.value === 'auto' ? 'manual' : 'auto'
}

function toggleVersionPanel() {
  showVersionPanel.value = !showVersionPanel.value
}
</script>

<template>
  <div class="plan-detail">
    <header class="toolbar">
      <button class="btn-secondary back-btn" @click="goBack">← 返回</button>
      <span class="plan-title">{{ planId }}</span>
      <span v-if="selectedFile" class="file-name">{{ selectedFile }}</span>
      <div class="toolbar-actions">
        <button
          class="btn-secondary save-mode-btn"
          :class="{ active: saveMode === 'auto' }"
          @click="toggleSaveMode"
          :title="saveMode === 'auto' ? '当前: 自动保存 (500ms)' : '当前: 手动保存 (Ctrl+S)'"
        >
          {{ saveMode === 'auto' ? '自动' : '手动' }}
        </button>
        <button
          class="btn-secondary version-toggle-btn"
          @click="toggleVersionPanel"
          :class="{ active: showVersionPanel }"
          title="版本历史"
        >
          📋
        </button>
        <button
          class="btn-primary"
          :disabled="!selectedFile || submitting || (!hasChanges && comments.length === 0)"
          @click="handleSubmit"
        >
          {{ submitting ? '提交中...' : '提交反馈' }}
        </button>
      </div>
    </header>

    <div v-if="autoSaving" class="save-indicator">
      保存中...
    </div>

    <div v-if="changeNotice" class="change-notice">
      {{ changeNotice }}
    </div>

    <div class="workspace">
      <aside class="sidebar">
        <FileTree :files="files" :selected="selectedFile" @select="onSelectFile" />
      </aside>

      <main class="main-area">
        <div v-if="!selectedFile" class="no-file">
          <p>请从左侧选择一个文件开始审阅。</p>
        </div>
        <MarkdownEditor
          v-show="selectedFile"
          :key="selectedFile ?? undefined"
          :model-value="editContent"
          @update:model-value="editContent = $event"
          @text-selected="onTextSelected"
        />
      </main>

      <aside v-if="showVersionPanel" class="version-sidebar">
        <VersionTimeline
          ref="versionTimeline"
          :plan-id="planId"
          :file-path="selectedFile"
          @rollback="onRollback"
        />
      </aside>
    </div>

    <CommentPopup
      v-if="showCommentPopup"
      :x="commentPopupPosition.x"
      :y="commentPopupPosition.y"
      @submit="onCommentSubmit"
      @cancel="onCommentCancel"
    />

    <div v-if="comments.length > 0" class="comments-bar">
      <span>已添加 {{ comments.length }} 条批注</span>
    </div>
  </div>
</template>

<style scoped>
.plan-detail {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: var(--toolbar-height);
  padding: 0 16px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
  flex-shrink: 0;
  z-index: 10;
}

.back-btn {
  padding: 4px 10px;
  font-size: 13px;
}

.plan-title {
  font-weight: 600;
  font-size: 15px;
}

.file-name {
  color: var(--color-text-secondary);
  font-size: 13px;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toolbar-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.save-mode-btn {
  padding: 4px 10px;
  font-size: 12px;
}

.save-mode-btn.active {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}

.version-toggle-btn {
  padding: 4px 10px;
  font-size: 14px;
}

.version-toggle-btn.active {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}

.save-indicator {
  padding: 4px 16px;
  background: rgba(45, 106, 79, 0.1);
  color: var(--color-success);
  font-size: 12px;
  text-align: center;
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}

.change-notice {
  padding: 8px 16px;
  background: var(--color-highlight);
  font-size: 13px;
  text-align: center;
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}

.workspace {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.sidebar {
  width: var(--sidebar-width);
  border-right: 1px solid var(--color-border);
  overflow-y: auto;
  flex-shrink: 0;
  background: var(--color-surface);
}

.main-area {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.version-sidebar {
  width: 260px;
  flex-shrink: 0;
  overflow: hidden;
}

.no-file {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--color-text-secondary);
}

.comments-bar {
  padding: 6px 16px;
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  font-size: 13px;
  color: var(--color-text-secondary);
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .sidebar {
    width: 100%;
    height: 200px;
    border-right: none;
    border-bottom: 1px solid var(--color-border);
  }

  .workspace {
    flex-direction: column;
  }

  .version-sidebar {
    width: 100%;
    height: 200px;
    border-top: 1px solid var(--color-border);
  }
}
</style>

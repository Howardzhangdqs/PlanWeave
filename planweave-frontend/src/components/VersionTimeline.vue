<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useApi, type VersionInfo, type FileContent } from '../composables/useApi'

const props = defineProps<{
  planId: string
  filePath: string | null
}>()

const emit = defineEmits<{
  rollback: [versionId: string]
}>()

const { getVersions, getVersionContent, rollback: rollbackApi } = useApi()

const versions = ref<VersionInfo[]>([])
const previewVersion = ref<VersionInfo | null>(null)
const previewContent = ref<FileContent | null>(null)
const loading = ref(false)
const showPreview = ref(false)
const confirmingVersionId = ref<string | null>(null)

async function loadVersions() {
  if (!props.filePath) {
    versions.value = []
    return
  }
  loading.value = true
  versions.value = await getVersions(props.planId, props.filePath)
  loading.value = false
}

async function preview(v: VersionInfo) {
  if (!props.filePath) return
  previewVersion.value = v
  showPreview.value = true
  previewContent.value = await getVersionContent(props.planId, props.filePath, v.id)
}

function closePreview() {
  showPreview.value = false
  previewVersion.value = null
  previewContent.value = null
}

function confirmRollback(versionId: string) {
  confirmingVersionId.value = versionId
}

function cancelRollback() {
  confirmingVersionId.value = null
}

async function executeRollback(versionId: string) {
  if (!props.filePath) return
  confirmingVersionId.value = null
  const ok = await rollbackApi(props.planId, props.filePath, versionId)
  if (ok) {
    emit('rollback', versionId)
    await loadVersions()
  }
}

function formatTime(ts: string): string {
  const d = new Date(ts)
  return d.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function triggerLabel(trigger: string): string {
  const map: Record<string, string> = {
    start: '启动',
    delta: 'Delta',
    'rollback-temp': '回滚暂存',
    'auto-save': '自动保存',
  }
  return map[trigger] || trigger
}

function triggerClass(trigger: string): string {
  const map: Record<string, string> = {
    start: 'tag-start',
    delta: 'tag-delta',
    'rollback-temp': 'tag-rollback',
    'auto-save': 'tag-auto',
  }
  return map[trigger] || ''
}

watch(() => props.filePath, () => {
  closePreview()
  loadVersions()
})

onMounted(() => {
  loadVersions()
})

defineExpose({ loadVersions })
</script>

<template>
  <div class="version-timeline">
    <div class="timeline-header">
      <span>版本历史</span>
      <button class="refresh-btn" @click="loadVersions" :disabled="loading">
        ↻
      </button>
    </div>

    <div v-if="!filePath" class="timeline-empty">
      选择文件查看版本历史
    </div>

    <div v-else-if="loading" class="timeline-empty">
      加载中...
    </div>

    <div v-else-if="versions.length === 0" class="timeline-empty">
      暂无版本记录
    </div>

    <div v-else class="timeline-list">
      <div
        v-for="(v, idx) in versions"
        :key="v.id"
        class="version-item"
        :class="{ current: idx === 0 }"
      >
        <div class="version-dot" />
        <div class="version-info">
          <div class="version-meta">
            <span class="version-time">{{ formatTime(v.timestamp) }}</span>
            <span class="version-tag" :class="triggerClass(v.trigger)">
              {{ triggerLabel(v.trigger) }}
            </span>
          </div>
          <div class="version-actions">
            <button class="action-btn preview-btn" @click="preview(v)">预览</button>
            <button
              v-if="idx !== 0"
              class="action-btn rollback-btn"
              @click="confirmRollback(v.id)"
            >
              回滚
            </button>
          </div>
        </div>

        <div v-if="confirmingVersionId === v.id" class="confirm-bar">
          <span>回滚到此版本？当前版本将保存为临时快照。</span>
          <div class="confirm-actions">
            <button class="btn-sm btn-confirm" @click="executeRollback(v.id)">确认</button>
            <button class="btn-sm btn-cancel" @click="cancelRollback">取消</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="showPreview" class="preview-overlay" @click.self="closePreview">
      <div class="preview-panel">
        <div class="preview-header">
          <span>{{ previewVersion ? formatTime(previewVersion.timestamp) : '' }}</span>
          <button class="close-btn" @click="closePreview">×</button>
        </div>
        <pre class="preview-content">{{ previewContent?.content || '加载中...' }}</pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.version-timeline {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-surface);
  border-left: 1px solid var(--color-border);
}

.timeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--color-text-secondary);
  border-bottom: 1px solid var(--color-border);
}

.refresh-btn {
  background: none;
  border: none;
  font-size: 16px;
  padding: 2px 6px;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.15s;
}

.refresh-btn:hover:not(:disabled) {
  opacity: 1;
}

.timeline-empty {
  padding: 24px 14px;
  text-align: center;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.timeline-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.version-item {
  position: relative;
  padding: 8px 14px 8px 28px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
}

.version-item.current {
  background: rgba(67, 97, 238, 0.04);
}

.version-dot {
  position: absolute;
  left: 14px;
  top: 14px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-border);
}

.version-item.current .version-dot {
  background: var(--color-primary);
}

.version-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.version-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.version-time {
  font-size: 12px;
  color: var(--color-text-secondary);
  white-space: nowrap;
}

.version-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 500;
  white-space: nowrap;
}

.tag-start {
  background: rgba(67, 97, 238, 0.12);
  color: var(--color-primary);
}

.tag-delta {
  background: rgba(114, 9, 183, 0.12);
  color: var(--color-accent);
}

.tag-rollback {
  background: rgba(230, 57, 70, 0.12);
  color: var(--color-danger);
}

.tag-auto {
  background: rgba(45, 106, 79, 0.12);
  color: var(--color-success);
}

.version-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.action-btn {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
  border: none;
  transition: background 0.15s;
}

.preview-btn {
  background: var(--color-surface);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
}

.preview-btn:hover {
  background: #e9ecef;
}

.rollback-btn {
  background: rgba(230, 57, 70, 0.08);
  color: var(--color-danger);
}

.rollback-btn:hover {
  background: rgba(230, 57, 70, 0.18);
}

.confirm-bar {
  margin-top: 6px;
  padding: 6px 8px;
  background: var(--color-highlight);
  border-radius: 6px;
  font-size: 11px;
  color: var(--color-text-secondary);
}

.confirm-actions {
  display: flex;
  gap: 6px;
  margin-top: 4px;
}

.btn-sm {
  font-size: 11px;
  padding: 2px 10px;
  border-radius: 4px;
  border: none;
  cursor: pointer;
}

.btn-confirm {
  background: var(--color-danger);
  color: #fff;
}

.btn-cancel {
  background: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.preview-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-panel {
  width: 600px;
  max-width: 90vw;
  max-height: 80vh;
  background: var(--color-bg);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border);
  font-size: 13px;
  font-weight: 500;
}

.close-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  color: var(--color-text-secondary);
  padding: 0 4px;
}

.close-btn:hover {
  color: var(--color-text);
}

.preview-content {
  flex: 1;
  overflow: auto;
  padding: 16px;
  font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-wrap: break-word;
  margin: 0;
}
</style>

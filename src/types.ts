export interface PlanMeta {
  id: string
  dir: string
}

export interface ServerState {
  pid: number
  port: number
  plans: Record<string, string>
}

export interface FileContent {
  content: string
  hash: string
}

export interface CommentChange {
  type: 'comment'
  start: string
  end: string
  selectedText: string
  comment: string
}

export interface EditChange {
  type: 'edit'
  hunk: string
  originalLine?: number
  newLine?: number
}

export interface CommitPayload {
  planId: string
  file: string
  originalHash: string
  changes: {
    edits: EditChange[]
    comments: CommentChange[]
  }
}

export interface DeltaFile {
  planId: string
  timestamp: string
  file: string
  originalHash: string
  changes: {
    edits: EditChange[]
    comments: CommentChange[]
  }
}

export type SnapshotTrigger = 'start' | 'delta' | 'rollback-temp' | 'auto-save'

export interface VersionSnapshot {
  timestamp: string
  trigger: SnapshotTrigger
  content: string
  hash: string
}

export interface VersionInfo {
  id: string
  timestamp: string
  trigger: SnapshotTrigger
  hash: string
}

export interface RollbackPayload {
  file: string
  versionId: string
}

export interface SaveFilePayload {
  file: string
  content: string
  hash: string
}

export interface WsMessage {
  type: 'file-changed' | 'file-added' | 'file-deleted' | 'plans-updated' | 'version-created'
  planId?: string
  file?: string
}

import * as fs from 'node:fs'
import * as path from 'node:path'
import { computeHash } from './hash.js'
import type { SnapshotTrigger, VersionSnapshot, VersionInfo } from '../../types.js'

export function getWeaveDir(planDir: string): string {
  return path.join(planDir, '.weave')
}

export function getVersionsDir(planDir: string): string {
  return path.join(getWeaveDir(planDir), 'versions')
}

export function getDeltasDir(planDir: string): string {
  return path.join(getWeaveDir(planDir), 'deltas')
}

function listMdFiles(dir: string, base: string = ''): string[] {
  const results: string[] = []
  if (!fs.existsSync(dir)) return results
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue
    const fullPath = path.join(dir, entry.name)
    const relPath = base ? `${base}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      results.push(...listMdFiles(fullPath, relPath))
    } else if (entry.name.endsWith('.md')) {
      results.push(relPath)
    }
  }
  return results.sort()
}

function encodeFilePath(filePath: string): string {
  return filePath.replace(/\//g, '__SLASH__').replace(/\\/g, '__BACKSLASH__')
}

function getVersionDir(planDir: string, filePath: string): string {
  return path.join(getVersionsDir(planDir), encodeFilePath(filePath))
}

export function createSnapshot(planDir: string, trigger: SnapshotTrigger): void {
  const files = listMdFiles(planDir)
  for (const filePath of files) {
    createFileSnapshot(planDir, filePath, trigger)
  }
}

export function createFileSnapshot(planDir: string, filePath: string, trigger: SnapshotTrigger): string {
  const fullPath = path.resolve(planDir, filePath)
  if (!fs.existsSync(fullPath)) {
    throw new Error(`文件不存在: ${filePath}`)
  }
  const content = fs.readFileSync(fullPath, 'utf-8')
  const hash = computeHash(content)
  const timestamp = new Date().toISOString()
  const versionDir = getVersionDir(planDir, filePath)
  if (!fs.existsSync(versionDir)) {
    fs.mkdirSync(versionDir, { recursive: true })
  }
  const snapshot: VersionSnapshot = {
    timestamp,
    trigger,
    content,
    hash,
  }
  const fileName = timestamp.replace(/[:.]/g, '-') + '.json'
  const snapshotPath = path.join(versionDir, fileName)
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2))
  return fileName.replace('.json', '')
}

export function getFileVersions(planDir: string, filePath: string): VersionInfo[] {
  const versionDir = getVersionDir(planDir, filePath)
  if (!fs.existsSync(versionDir)) return []
  const files = fs.readdirSync(versionDir)
    .filter(f => f.endsWith('.json'))
    .sort()
    .reverse()
  return files.map(f => {
    const raw = fs.readFileSync(path.join(versionDir, f), 'utf-8')
    const snapshot = JSON.parse(raw) as VersionSnapshot
    return {
      id: f.replace('.json', ''),
      timestamp: snapshot.timestamp,
      trigger: snapshot.trigger,
      hash: snapshot.hash,
    }
  })
}

export function getFileVersionContent(planDir: string, filePath: string, versionId: string): VersionSnapshot | null {
  const versionDir = getVersionDir(planDir, filePath)
  const snapshotPath = path.join(versionDir, `${versionId}.json`)
  if (!fs.existsSync(snapshotPath)) return null
  const raw = fs.readFileSync(snapshotPath, 'utf-8')
  return JSON.parse(raw) as VersionSnapshot
}

export function rollbackToVersion(planDir: string, filePath: string, versionId: string): VersionInfo {
  const snapshot = getFileVersionContent(planDir, filePath, versionId)
  if (!snapshot) {
    throw new Error(`版本未找到: ${versionId}`)
  }
  const fullPath = path.resolve(planDir, filePath)
  if (fs.existsSync(fullPath)) {
    createFileSnapshot(planDir, filePath, 'rollback-temp')
  }
  fs.writeFileSync(fullPath, snapshot.content, 'utf-8')
  const newVersionId = createFileSnapshot(planDir, filePath, 'start')
  return {
    id: newVersionId,
    timestamp: new Date().toISOString(),
    trigger: 'start',
    hash: computeHash(snapshot.content),
  }
}

export function saveFile(
  planDir: string,
  filePath: string,
  content: string,
  expectedHash: string
): { success: boolean; hash?: string; error?: string } {
  const fullPath = path.resolve(planDir, filePath)
  if (!fullPath.startsWith(planDir)) {
    return { success: false, error: '路径非法' }
  }
  if (fs.existsSync(fullPath)) {
    const currentContent = fs.readFileSync(fullPath, 'utf-8')
    const currentHash = computeHash(currentContent)
    if (currentHash !== expectedHash) {
      return { success: false, error: '文件已被修改，请刷新后重试' }
    }
  }
  const dir = path.dirname(fullPath)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(fullPath, content, 'utf-8')
  const newHash = computeHash(content)
  return { success: true, hash: newHash }
}

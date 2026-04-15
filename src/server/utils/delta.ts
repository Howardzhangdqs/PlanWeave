import * as fs from 'node:fs'
import * as path from 'node:path'
import { diffLines } from 'diff'
import type { DeltaFile, EditChange } from '../../types.js'
import { getDeltasDir } from './snapshot.js'

export function computeTextDiff(original: string, modified: string): EditChange[] {
  const changes = diffLines(original, modified)
  const edits: EditChange[] = []
  for (const change of changes) {
    if (!change.added && !change.removed) continue
    edits.push({
      type: 'edit',
      hunk: change.value,
      originalLine: change.removed ? undefined : undefined,
      newLine: change.added ? undefined : undefined,
    })
  }
  return edits
}

export function buildDeltaSummary(deltas: DeltaFile[]): string {
  if (deltas.length === 0) {
    return '暂无审阅记录。'
  }

  const planId = deltas[0]!.planId
  const fileEdits = new Map<string, number>()
  const fileComments = new Map<string, { location: string; comment: string }[]>()

  for (const delta of deltas) {
    const editCount = delta.changes.edits.length
    if (editCount > 0) {
      fileEdits.set(delta.file, (fileEdits.get(delta.file) || 0) + editCount)
    }
    for (const c of delta.changes.comments) {
      if (!fileComments.has(delta.file)) {
        fileComments.set(delta.file, [])
      }
      fileComments.get(delta.file)!.push({
        location: `${delta.file}#${c.start}-${c.end}`,
        comment: c.comment,
      })
    }
  }

  let output = `刚刚用户审阅了计划「${planId}」。\n\n`

  if (fileEdits.size > 0) {
    output += '用户对以下文件进行了修改：\n'
    for (const [file, count] of fileEdits) {
      output += `- ${file}（${count} 处修改）\n`
    }
    output += '\n'
  }

  if (fileComments.size > 0) {
    output += '用户还添加了以下批注：\n'
    for (const [, comments] of fileComments) {
      for (const c of comments) {
        output += `- ${c.location}：${c.comment}\n`
      }
    }
    output += '\n'
  }

  output += '请你基于用户的修改和批注，重新生成计划文件。'
  return output
}

export function getDeltasForPlan(planDir: string): DeltaFile[] {
  const deltasDir = getDeltasDir(planDir)
  if (!fs.existsSync(deltasDir)) return []
  const files = fs.readdirSync(deltasDir).filter(f => f.endsWith('.json')).sort()
  return files.map(f => {
    const raw = fs.readFileSync(path.join(deltasDir, f), 'utf-8')
    return JSON.parse(raw) as DeltaFile
  })
}

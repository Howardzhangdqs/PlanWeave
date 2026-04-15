import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from '@hono/node-server/serve-static'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as url from 'node:url'
import { computeHash } from './utils/hash.js'
import {
  getDeltasDir,
  createFileSnapshot,
  getFileVersions,
  getFileVersionContent,
  rollbackToVersion,
  saveFile as saveFileUtil,
} from './utils/snapshot.js'
import { broadcast } from './watcher.js'
import type { PlanMeta, FileContent, CommitPayload, DeltaFile, ServerState, SaveFilePayload, RollbackPayload } from '../types.js'

const plans = new Map<string, PlanMeta>()
let pidFilePath: string | null = null

export function getPlans(): Map<string, PlanMeta> {
  return plans
}

export function setPidFilePath(p: string): void {
  pidFilePath = p
}

export function getPidFilePath(): string | null {
  return pidFilePath
}

export function registerPlan(planId: string, dir: string): void {
  plans.set(planId, { id: planId, dir })
  void persistState()
}

export function removePlan(planId: string): void {
  plans.delete(planId)
  void persistState()
}

async function persistState(): Promise<void> {
  if (!pidFilePath) return
  const state: ServerState = {
    pid: process.pid,
    port: (globalThis as any).__planweave_port || 3216,
    plans: Object.fromEntries(
      Array.from(plans.values()).map(p => [p.id, p.dir])
    ),
  }
  fs.writeFileSync(pidFilePath, JSON.stringify(state, null, 2))
}

function listMdFiles(dir: string, base: string = ''): string[] {
  const results: string[] = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.deltas') continue
    const fullPath = path.join(dir, entry.name)
    const relPath = base ? `${base}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      if (entry.name === '.deltas' || entry.name === '.weave') continue
      results.push(...listMdFiles(fullPath, relPath))
    } else if (entry.name.endsWith('.md')) {
      results.push(relPath)
    }
  }
  return results.sort()
}

export function createApp(): Hono {
  const app = new Hono()

  app.onError((err, c) => {
    console.error('Unhandled error:', err)
    return c.json({ error: err.message }, 500)
  })

  app.use('*', cors())

  app.get('/api/plans', (c) => {
    const planList = Array.from(plans.values()).map(p => ({
      id: p.id,
      dir: p.dir,
      files: listMdFiles(p.dir),
    }))
    return c.json(planList)
  })

  app.get('/api/plan/:planId/files', (c) => {
    const { planId } = c.req.param()
    const plan = plans.get(planId)
    if (!plan) {
      return c.json({ error: '计划未找到' }, 404)
    }
    const files = listMdFiles(plan.dir)
    return c.json({ planId, files })
  })

  app.get('/api/plan/:planId/file/*', async (c) => {
    try {
      const { planId } = c.req.param()
      const plan = plans.get(planId)
      if (!plan) {
        return c.json({ error: '计划未找到' }, 404)
      }
      const prefix = `/api/plan/${planId}/file/`
      const reqPath = decodeURIComponent(c.req.path)
      const filePath = reqPath.substring(prefix.length)
      if (!filePath) {
        return c.json({ error: '缺少文件路径' }, 400)
      }
      const fullPath = path.resolve(plan.dir, filePath)
      if (!fullPath.startsWith(plan.dir)) {
        return c.json({ error: '路径非法' }, 400)
      }
      if (!fs.existsSync(fullPath)) {
        return c.json({ error: '文件未找到', path: fullPath }, 404)
      }
      const content = fs.readFileSync(fullPath, 'utf-8')
      const hash = computeHash(content)
      const result: FileContent = { content, hash }
      return c.json(result)
    } catch (err: any) {
      return c.json({ error: err.message }, 500)
    }
  })

  app.put('/api/plan/:planId/file/*', async (c) => {
    try {
      const { planId } = c.req.param()
      const plan = plans.get(planId)
      if (!plan) {
        return c.json({ error: '计划未找到' }, 404)
      }
      const prefix = `/api/plan/${planId}/file/`
      const reqPath = decodeURIComponent(c.req.path)
      const filePath = reqPath.substring(prefix.length)
      if (!filePath) {
        return c.json({ error: '缺少文件路径' }, 400)
      }
      const body = await c.req.json<SaveFilePayload>()
      const result = saveFileUtil(plan.dir, filePath, body.content, body.hash)
      if (!result.success) {
        return c.json({ error: result.error }, 409)
      }
      return c.json({ success: true, hash: result.hash })
    } catch (err: any) {
      return c.json({ error: err.message }, 500)
    }
  })

  app.post('/api/plan/:planId/commit', async (c) => {
    try {
      const { planId } = c.req.param()
      const plan = plans.get(planId)
      if (!plan) {
        return c.json({ error: '计划未找到' }, 404)
      }
      const body = await c.req.json<CommitPayload>()
      const deltasDir = getDeltasDir(plan.dir)
      if (!fs.existsSync(deltasDir)) {
        fs.mkdirSync(deltasDir, { recursive: true })
      }
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const deltaFile: DeltaFile = {
        planId,
        timestamp: new Date().toISOString(),
        file: body.file,
        originalHash: body.originalHash,
        changes: body.changes,
      }
      const deltaPath = path.join(deltasDir, `${timestamp}.json`)
      fs.writeFileSync(deltaPath, JSON.stringify(deltaFile, null, 2))
      try {
        createFileSnapshot(plan.dir, body.file, 'delta')
        broadcast({ type: 'version-created', planId, file: body.file })
      } catch (snapErr: any) {
        console.error('创建快照失败:', snapErr.message)
      }
      return c.json({ success: true, deltaFile: path.basename(deltaPath) })
    } catch (err: any) {
      return c.json({ error: err.message }, 500)
    }
  })

  app.get('/api/plan/:planId/versions/*', (c) => {
    try {
      const { planId } = c.req.param()
      const plan = plans.get(planId)
      if (!plan) {
        return c.json({ error: '计划未找到' }, 404)
      }
      const prefix = `/api/plan/${planId}/versions/`
      const reqPath = decodeURIComponent(c.req.path)
      const filePath = reqPath.substring(prefix.length)
      if (!filePath) {
        return c.json({ error: '缺少文件路径' }, 400)
      }
      const versions = getFileVersions(plan.dir, filePath)
      return c.json(versions)
    } catch (err: any) {
      return c.json({ error: err.message }, 500)
    }
  })

  app.get('/api/plan/:planId/version/:versionId/*', (c) => {
    try {
      const { planId, versionId } = c.req.param()
      const plan = plans.get(planId)
      if (!plan) {
        return c.json({ error: '计划未找到' }, 404)
      }
      const prefix = `/api/plan/${planId}/version/${versionId}/`
      const reqPath = decodeURIComponent(c.req.path)
      const filePath = reqPath.substring(prefix.length)
      if (!filePath) {
        return c.json({ error: '缺少文件路径' }, 400)
      }
      const snapshot = getFileVersionContent(plan.dir, filePath, versionId)
      if (!snapshot) {
        return c.json({ error: '版本未找到' }, 404)
      }
      return c.json({ content: snapshot.content, hash: snapshot.hash })
    } catch (err: any) {
      return c.json({ error: err.message }, 500)
    }
  })

  app.post('/api/plan/:planId/rollback', async (c) => {
    try {
      const { planId } = c.req.param()
      const plan = plans.get(planId)
      if (!plan) {
        return c.json({ error: '计划未找到' }, 404)
      }
      const body = await c.req.json<RollbackPayload>()
      if (!body.file || !body.versionId) {
        return c.json({ error: '缺少 file 或 versionId' }, 400)
      }
      const newVersion = rollbackToVersion(plan.dir, body.file, body.versionId)
      broadcast({
        type: 'version-created',
        planId,
        file: body.file,
      })
      broadcast({
        type: 'file-changed',
        planId,
        file: body.file,
      })
      return c.json({ success: true, version: newVersion })
    } catch (err: any) {
      return c.json({ error: err.message }, 500)
    }
  })

  app.post('/api/_internal/register', async (c) => {
    const body = await c.req.json<{ planId: string; dir: string }>()
    if (!body.planId || !body.dir) {
      return c.json({ error: '缺少 planId 或 dir' }, 400)
    }
    if (!fs.existsSync(body.dir)) {
      return c.json({ error: '目录不存在' }, 400)
    }
    registerPlan(body.planId, body.dir)
    return c.json({ success: true, planId: body.planId })
  })

  app.post('/api/_internal/stop', (c) => {
    setTimeout(() => {
      process.exit(0)
    }, 100)
    return c.json({ success: true })
  })

  app.get('/api/_internal/health', (c) => {
    return c.json({ status: 'ok', plans: Array.from(plans.keys()) })
  })

  const publicDir = path.join(
    path.dirname(url.fileURLToPath(import.meta.url)),
    'public'
  )

  app.use('/*', serveStatic({ root: publicDir }))

  app.get('*', async (c) => {
    const indexPath = path.join(publicDir, 'index.html')
    if (fs.existsSync(indexPath)) {
      const html = fs.readFileSync(indexPath, 'utf-8')
      return c.html(html)
    }
    return c.text('PlanWeave - 请先构建前端: npm run build:frontend', 404)
  })

  return app
}

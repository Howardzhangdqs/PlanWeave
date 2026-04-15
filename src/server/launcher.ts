import { registerPlan, createApp, setPidFilePath } from './app.js'
import { addWsClient, removeWsClient, stopAllWatchers, watchPlanDir } from './watcher.js'
import { detectRuntime } from './utils/runtime.js'
import { getWeaveDir } from './utils/snapshot.js'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as os from 'node:os'
import * as child_process from 'node:child_process'
import type { ServerState } from '../types.js'

const DEFAULT_PORT = 3216
const PID_FILE = path.join(os.homedir(), '.planweave.pid')

export function getPidFilePath(): string {
  return PID_FILE
}

export function readPidFile(): ServerState | null {
  if (!fs.existsSync(PID_FILE)) return null
  try {
    return JSON.parse(fs.readFileSync(PID_FILE, 'utf-8')) as ServerState
  } catch {
    return null
  }
}

export function writePidFile(state: ServerState): void {
  fs.writeFileSync(PID_FILE, JSON.stringify(state, null, 2))
}

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function findAvailablePort(startPort: number): Promise<number> {
  const net = await import('node:net')
  return new Promise((resolve) => {
    const server = net.createServer()
    server.listen(startPort, () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : startPort
      server.close(() => resolve(port))
    })
    server.on('error', () => {
      resolve(findAvailablePort(startPort + 1))
    })
  })
}

export async function launchServerDetached(options: { port?: number; host?: string }): Promise<number> {
  const host = options.host || 'localhost'
  const port = await findAvailablePort(options.port || DEFAULT_PORT)

  const cliPath = process.argv[1]!

  const child = child_process.spawn(
    process.execPath,
    [cliPath, '_serve', '--port', String(port), '--host', host],
    {
      detached: true,
      stdio: 'ignore',
      env: { ...process.env },
    }
  )

  child.unref()

  for (let i = 0; i < 50; i++) {
    try {
      const resp = await fetch(`http://localhost:${port}/api/_internal/health`)
      if (resp.ok) break
    } catch { /* not ready */ }
    await new Promise(r => setTimeout(r, 200))
  }

  return port
}

export async function registerToRunningServer(
  planId: string,
  dir: string,
  port: number
): Promise<boolean> {
  try {
    const resp = await fetch(`http://localhost:${port}/api/_internal/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId, dir }),
    })
    return resp.ok
  } catch {
    return false
  }
}

export async function stopRunningServer(): Promise<void> {
  const state = readPidFile()
  if (!state) {
    console.log('未找到运行中的服务。')
    return
  }
  if (!isProcessAlive(state.pid)) {
    try { fs.unlinkSync(PID_FILE) } catch { /* ignore */ }
    console.log('服务进程已不存在，已清理 PID 文件。')
    return
  }
  try {
    await fetch(`http://localhost:${state.port}/api/_internal/stop`, { method: 'POST' })
  } catch { /* ignore */ }
  try { fs.unlinkSync(PID_FILE) } catch { /* ignore */ }
  console.log('服务已停止。')
}

export async function runServer(port: number, host: string): Promise<void> {
  setPidFilePath(PID_FILE)

  const state = readPidFile()
  if (state && isProcessAlive(state.pid) && state.pid !== process.pid) {
    return
  }

  const app = createApp()

  if (state?.plans) {
    for (const [planId, dir] of Object.entries(state.plans)) {
      if (fs.existsSync(dir)) {
        registerPlan(planId, dir)
        watchPlanDir(planId, dir)
      }
    }
  }

  const runtime = detectRuntime()

  if (runtime === 'bun') {
    const { serve: bunServe } = await import('hono/bun')
    bunServe({ fetch: app.fetch, port, hostname: host })
  } else {
    const { serve } = await import('@hono/node-server')
    const { createNodeWebSocket } = await import('@hono/node-ws')

    const wsResult = createNodeWebSocket({ app })

    app.get('/api/ws', wsResult.upgradeWebSocket(() => ({
      onOpen(_event, ws) {
        addWsClient(ws as any)
      },
      onClose(_event, ws) {
        removeWsClient(ws as any)
      },
    })))

    wsResult.wss.on('connection', (ws: any) => {
      addWsClient(ws)
    })

    serve({ fetch: app.fetch, port, hostname: host })
  }

  writePidFile({
    pid: process.pid,
    port,
    plans: {},
  })

  const shutdown = async () => {
    await stopAllWatchers()
    try { fs.unlinkSync(PID_FILE) } catch { /* ignore */ }
    process.exit(0)
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  process.on('SIGHUP', shutdown)
}

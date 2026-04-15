import { watch } from 'chokidar'
import type { WebSocket } from 'ws'

const clients = new Set<WebSocket>()

export function addWsClient(ws: WebSocket): void {
  clients.add(ws)
  ws.on('close', () => {
    clients.delete(ws)
  })
}

export function removeWsClient(ws: WebSocket): void {
  clients.delete(ws)
}

export function broadcast(message: object): void {
  const data = JSON.stringify(message)
  for (const ws of clients) {
    if (ws.readyState === 1) {
      ws.send(data)
    }
  }
}

const watchers: Array<ReturnType<typeof watch>> = []

export function watchPlanDir(planId: string, dir: string): void {
  const w = watch(dir, {
    ignored: /(^|[/\\])\.(?!deltas)(?!weave)/,
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 300,
      pollInterval: 100,
    },
  })

  w.on('add', (filePath) => {
    broadcast({
      type: 'file-added',
      planId,
      file: filePath,
    })
  })

  w.on('change', (filePath) => {
    broadcast({
      type: 'file-changed',
      planId,
      file: filePath,
    })
  })

  w.on('unlink', (filePath) => {
    broadcast({
      type: 'file-deleted',
      planId,
      file: filePath,
    })
  })

  watchers.push(w)
}

export async function stopAllWatchers(): Promise<void> {
  for (const w of watchers) {
    await w.close()
  }
  watchers.length = 0
}

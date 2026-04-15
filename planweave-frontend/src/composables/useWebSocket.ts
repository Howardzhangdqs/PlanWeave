import { ref, onMounted, onUnmounted } from 'vue'

export interface WsMessage {
  type: 'file-changed' | 'file-added' | 'file-deleted' | 'plans-updated' | 'version-created'
  planId?: string
  file?: string
}

type WsHandler = (msg: WsMessage) => void

const ws = ref<WebSocket | null>(null)
const handlers = new Set<WsHandler>()
let reconnectTimer: ReturnType<typeof setTimeout> | null = null

function connect() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const url = `${protocol}//${location.host}/api/ws`

  const socket = new WebSocket(url)

  socket.onopen = () => {
    ws.value = socket
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  socket.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data) as WsMessage
      for (const handler of handlers) {
        handler(msg)
      }
    } catch { /* ignore */ }
  }

  socket.onclose = () => {
    ws.value = null
    reconnectTimer = setTimeout(connect, 3000)
  }

  socket.onerror = () => {
    socket.close()
  }
}

export function useWebSocket() {
  const connected = ref(false)

  function onMessage(handler: WsHandler) {
    handlers.add(handler)
    return () => handlers.delete(handler)
  }

  onMounted(() => {
    if (!ws.value) connect()
    connected.value = true
  })

  onUnmounted(() => {
    connected.value = false
  })

  return { ws, connected, onMessage }
}

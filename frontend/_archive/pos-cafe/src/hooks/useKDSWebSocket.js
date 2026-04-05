import { useEffect, useRef, useCallback } from 'react'

export function useKDSWebSocket(onMessage) {
  const ws = useRef(null)
  const reconnect = useRef(null)

  const connect = useCallback(() => {
    const url = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/api/kds/ws`
    ws.current = new WebSocket(url)

    ws.current.onmessage = (e) => {
      try { onMessage(JSON.parse(e.data)) } catch {}
    }
    ws.current.onclose = () => {
      reconnect.current = setTimeout(connect, 3000)
    }
    ws.current.onerror = () => ws.current?.close()
  }, [onMessage])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(reconnect.current)
      ws.current?.close()
    }
  }, [connect])
}

import { useEffect, useRef } from 'react'
import { useNetworkStatus } from './useNetworkStatus'

export type QueuedAction = {
  id: string
  type: 'post' | 'message'
  payload: Record<string, any>
  retries: number
}

const QUEUE_KEY = 'cx:offline-queue'

export function enqueue(action: Omit<QueuedAction, 'id' | 'retries'>) {
  try {
    const queue: QueuedAction[] = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]')
    queue.push({ ...action, id: `q-${Date.now()}-${Math.random()}`, retries: 0 })
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {}
}

function dequeue(id: string) {
  try {
    const queue: QueuedAction[] = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]')
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue.filter(a => a.id !== id)))
  } catch {}
}

function getQueue(): QueuedAction[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]') } catch { return [] }
}

export function useOfflineQueue(
  executor: (action: QueuedAction) => Promise<boolean>
) {
  const isOnline = useNetworkStatus()
  const draining = useRef(false)

  useEffect(() => {
    if (!isOnline || draining.current) return
    const queue = getQueue()
    if (queue.length === 0) return

    draining.current = true
    ;(async () => {
      for (const action of queue) {
        const ok = await executor(action)
        if (ok) dequeue(action.id)
      }
      draining.current = false
    })()
  }, [isOnline])
}

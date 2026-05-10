import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

export type NotifType =
  | 'message'
  | 'connection_request'
  | 'connection_accepted'
  | 'post_like'
  | 'comment_reply'
  | 'comment_on_post'
  | 'circle_join_request'
  | 'circle_join_accepted'
  | 'circle_join_rejected'
  | 'poll_vote'
  | 'mention'
  | 'cafe_reservation'

export interface AppNotification {
  id: string
  type: NotifType
  title: string
  body: string
  data?: Record<string, string>
  timestamp: number
  read: boolean
  // raw refs for click navigation
  post_id?: string | null
  comment_id?: string | null
  circle_id?: string | null
  conversation_id?: string | null
  actor_id?: string | null
}

interface NotificationRow {
  id: string
  recipient_id: string
  actor_id: string | null
  type: NotifType
  post_id: string | null
  comment_id: string | null
  circle_id: string | null
  conversation_id: string | null
  message_id: string | null
  data: Record<string, any> | null
  read: boolean
  created_at: string
}

const PAGE_SIZE = 30

// Build display copy from a notification row + actor username + optional context
function buildCopy(
  row: NotificationRow,
  actorName: string | null,
  ctx: { circleName?: string; messagePreview?: string },
): { title: string; body: string } {
  const who = actorName ?? 'Someone'
  switch (row.type) {
    case 'connection_request':   return { title: who, body: 'wants to connect with you' }
    case 'connection_accepted':  return { title: who, body: 'accepted your connection request' }
    case 'post_like':            return { title: who, body: 'liked your post' }
    case 'comment_reply':        return { title: who, body: 'replied to your comment' }
    case 'comment_on_post':      return { title: who, body: 'commented on your post' }
    case 'circle_join_request':  return { title: who, body: `requested to join ${ctx.circleName ?? 'your circle'}` }
    case 'circle_join_accepted': return { title: 'Welcome in!', body: `You were accepted into ${ctx.circleName ?? 'a circle'}` }
    case 'circle_join_rejected': return { title: 'Request declined', body: `Your request to join ${ctx.circleName ?? 'a circle'} was declined` }
    case 'message':              return { title: who, body: ctx.messagePreview ?? 'Sent you a message' }
    case 'poll_vote':            return { title: who, body: 'voted on your poll' }
    case 'mention':              return { title: who, body: 'mentioned you' }
    case 'cafe_reservation': {
      const cafeName = (row.data as any)?.cafe_name ?? 'your cafe'
      const seats = (row.data as any)?.seats ?? 1
      return { title: 'New reservation', body: `${who} booked ${seats} ${seats === 1 ? 'seat' : 'seats'} at ${cafeName}` }
    }
    default:                     return { title: 'Notification', body: '' }
  }
}

async function hydrate(rows: NotificationRow[]): Promise<AppNotification[]> {
  if (rows.length === 0) return []

  const actorIds = Array.from(new Set(rows.map(r => r.actor_id).filter(Boolean) as string[]))
  const circleIds = Array.from(new Set(rows.map(r => r.circle_id).filter(Boolean) as string[]))

  const [actors, circles] = await Promise.all([
    actorIds.length
      ? supabase.from('users').select('id, username').in('id', actorIds)
      : Promise.resolve({ data: [] as any[] }),
    circleIds.length
      ? supabase.from('close_circles').select('id, name').in('id', circleIds)
      : Promise.resolve({ data: [] as any[] }),
  ])

  const actorMap = new Map((actors.data ?? []).map((u: any) => [u.id, u.username]))
  const circleMap = new Map((circles.data ?? []).map((c: any) => [c.id, c.name]))

  return rows.map(row => {
    const actorName = row.actor_id ? actorMap.get(row.actor_id) ?? null : null
    const circleName = row.circle_id ? circleMap.get(row.circle_id) ?? undefined : undefined
    const { title, body } = buildCopy(row, actorName, {
      circleName,
      messagePreview: (row.data as any)?.preview,
    })
    return {
      id: row.id,
      type: row.type,
      title, body,
      data: (row.data ?? {}) as Record<string, string>,
      timestamp: new Date(row.created_at).getTime(),
      read: row.read,
      post_id: row.post_id,
      comment_id: row.comment_id,
      circle_id: row.circle_id,
      conversation_id: row.conversation_id,
      actor_id: row.actor_id,
    }
  })
}

export function useNotifications(
  userId: string | undefined,
  onNew?: (notif: AppNotification) => void,
) {
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  // Initial fetch
  useEffect(() => {
    if (!userId) {
      setNotifications([])
      return
    }
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(PAGE_SIZE)
      if (cancelled || error || !data) return
      const hydrated = await hydrate(data as NotificationRow[])
      if (!cancelled) setNotifications(hydrated)
    })()
    return () => { cancelled = true }
  }, [userId])

  // Realtime subscription on persistent notifications table
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`notif-feed-${userId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications',
        filter: `recipient_id=eq.${userId}`,
      }, async (payload: any) => {
        const row = payload.new as NotificationRow
        const [hydrated] = await hydrate([row])
        if (!hydrated) return
        setNotifications(prev => {
          if (prev.some(n => n.id === hydrated.id)) return prev
          return [hydrated, ...prev].slice(0, PAGE_SIZE)
        })
        onNew?.(hydrated)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [userId, onNew])

  const markAllRead = useCallback(async () => {
    if (!userId) return
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    await supabase.from('notifications').update({ read: true })
      .eq('recipient_id', userId).eq('read', false)
  }, [userId])

  const markRead = useCallback(async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    await supabase.from('notifications').update({ read: true }).eq('id', id)
  }, [])

  const unreadCount = notifications.filter(n => !n.read).length

  return { notifications, unreadCount, markAllRead, markRead }
}

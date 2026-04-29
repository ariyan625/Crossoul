import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

export interface AppNotification {
  id: string
  type: 'message' | 'connection_request'
  title: string
  body: string
  data?: Record<string, string>
  timestamp: number
  read: boolean
}

export function useNotifications(
  userId: string | undefined,
  onNew?: (notif: AppNotification) => void,
) {
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  const addNotification = useCallback((notif: AppNotification) => {
    setNotifications(prev => {
      if (prev.some(n => n.id === notif.id)) return prev
      return [notif, ...prev].slice(0, 30)
    })
    onNew?.(notif)
  }, [onNew])

  useEffect(() => {
    if (!userId) return

    const msgChannel = supabase
      .channel(`notif-messages-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload: any) => {
        const msg = payload.new
        // Never notify the sender about their own message
        if (msg.sender_id === userId) return

        const { data: membership } = await supabase
          .from('conversation_members')
          .select('conversation_id')
          .eq('conversation_id', msg.conversation_id)
          .eq('user_id', userId)
          .maybeSingle()

        if (!membership) return

        const { data: sender } = await supabase
          .from('users').select('username').eq('id', msg.sender_id).maybeSingle()

        addNotification({
          id: `msg-${msg.id}`,
          type: 'message',
          title: sender?.username ?? 'New message',
          body: msg.content
            ? (msg.content.length > 80 ? msg.content.slice(0, 80) + '…' : msg.content)
            : 'Sent an attachment',
          data: { conversationId: msg.conversation_id },
          timestamp: Date.now(),
          read: false,
        })
      })
      .subscribe()

    const connChannel = supabase
      .channel(`notif-connections-${userId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'connections',
        filter: `receiver_id=eq.${userId}`,
      }, async (payload: any) => {
        const conn = payload.new
        if (conn.status !== 'pending') return

        const { data: requester } = await supabase
          .from('users').select('username').eq('id', conn.requester_id).maybeSingle()

        addNotification({
          id: `conn-${conn.id}`,
          type: 'connection_request',
          title: requester?.username ?? 'Someone',
          body: 'wants to connect with you',
          data: { requestId: conn.id },
          timestamp: Date.now(),
          read: false,
        })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(msgChannel)
      supabase.removeChannel(connChannel)
    }
  }, [userId, addNotification])

  const unreadCount = notifications.filter(n => !n.read).length
  const markAllRead = () => setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  const markRead = (id: string) => setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))

  return { notifications, unreadCount, markAllRead, markRead }
}

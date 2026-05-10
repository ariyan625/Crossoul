import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { appEvents } from '../events'

// Total number of unread chat messages across all the user's conversations.
// Computed from conversation_members.last_read_at vs messages.created_at.
// Refreshes on:
//   • realtime messages INSERT (somewhere user is a member)
//   • realtime conversation_members UPDATE (badge cleared elsewhere)
//   • appEvents 'conv:read' (instant local clear when ChatWindow opens a chat)
export function useUnreadChats(userId: string | undefined) {
  const [count, setCount] = useState(0)

  const recompute = useCallback(async () => {
    if (!userId) { setCount(0); return }

    // 1. Get all conversations the user is a member of, plus their last_read_at
    const { data: members } = await supabase
      .from('conversation_members')
      .select('conversation_id, last_read_at')
      .eq('user_id', userId)
    if (!members?.length) { setCount(0); return }

    const convIds = members.map((m: any) => m.conversation_id)
    const lastRead = new Map(members.map((m: any) => [m.conversation_id, m.last_read_at ?? '1970-01-01']))

    // 2. Fetch recent messages across these conversations (last 7 days is enough for badge)
    const since = new Date(); since.setDate(since.getDate() - 7)
    const { data: msgs } = await supabase
      .from('messages')
      .select('conversation_id, sender_id, created_at')
      .in('conversation_id', convIds)
      .neq('sender_id', userId)
      .gte('created_at', since.toISOString())
    if (!msgs?.length) { setCount(0); return }

    // 3. Count messages newer than the user's last_read_at for each conv
    let total = 0
    for (const m of msgs) {
      const cutoff = lastRead.get(m.conversation_id) ?? '1970-01-01'
      if (m.created_at > cutoff) total++
    }
    setCount(total)
  }, [userId])

  useEffect(() => {
    recompute()
    if (!userId) return

    const channel = supabase.channel(`chat-badge-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => recompute())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversation_members' }, () => recompute())
      .subscribe()

    // Instant local clear when ChatWindow marks a conv read
    const offRead = appEvents.on('conv:read', () => recompute())

    return () => { supabase.removeChannel(channel); offRead() }
  }, [userId, recompute])

  return count
}

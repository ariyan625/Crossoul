import React, { useMemo, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft, Bell, CheckCheck,
  MessageSquare, UserPlus, UserCheck,
  Heart, MessageCircle, Lock, X,
  AtSign, BarChart2, Coffee, Sparkles, Users, Inbox, Activity,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../hooks/useNotifications'
import type { AppNotification, NotifType } from '../hooks/useNotifications'

const ICON_FOR: Record<NotifType, { icon: React.ReactNode; bg: string; fg: string }> = {
  message:              { icon: <MessageSquare size={16} strokeWidth={2} />,                         bg: 'rgba(99,102,241,0.14)',  fg: '#818cf8' },
  connection_request:   { icon: <UserPlus size={16} strokeWidth={2} />,                              bg: 'rgba(167,139,250,0.14)', fg: '#A78BFA' },
  connection_accepted:  { icon: <UserCheck size={16} strokeWidth={2} />,                             bg: 'rgba(52,211,153,0.14)',  fg: '#34D399' },
  post_like:            { icon: <Heart size={16} strokeWidth={2} fill="currentColor" />,             bg: 'rgba(244,63,94,0.14)',   fg: '#FB7185' },
  comment_reply:        { icon: <MessageCircle size={16} strokeWidth={2} />,                         bg: 'rgba(96,165,250,0.14)',  fg: '#60A5FA' },
  comment_on_post:      { icon: <MessageCircle size={16} strokeWidth={2} />,                         bg: 'rgba(96,165,250,0.14)',  fg: '#60A5FA' },
  circle_join_request:  { icon: <Lock size={16} strokeWidth={2} />,                                  bg: 'rgba(251,146,60,0.14)',  fg: '#FB923C' },
  circle_join_accepted: { icon: <UserCheck size={16} strokeWidth={2} />,                             bg: 'rgba(52,211,153,0.14)',  fg: '#34D399' },
  circle_join_rejected: { icon: <X size={16} strokeWidth={2} />,                                     bg: 'rgba(239,68,68,0.14)',   fg: '#EF4444' },
  poll_vote:            { icon: <BarChart2 size={16} strokeWidth={2} />,                             bg: 'rgba(124,58,237,0.14)',  fg: '#7C3AED' },
  mention:              { icon: <AtSign size={16} strokeWidth={2} />,                                bg: 'rgba(236,72,153,0.14)',  fg: '#EC4899' },
  cafe_reservation:     { icon: <Coffee size={16} strokeWidth={2} />,                                bg: 'rgba(245,158,11,0.14)',  fg: '#F59E0B' },
}

type Tab = 'all' | 'unread' | 'activity' | 'social' | 'cafe'

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'all',      label: 'All',      icon: <Inbox    size={13} strokeWidth={2.2} /> },
  { id: 'unread',   label: 'Unread',   icon: <Sparkles size={13} strokeWidth={2.2} /> },
  { id: 'activity', label: 'Activity', icon: <Activity size={13} strokeWidth={2.2} /> },
  { id: 'social',   label: 'Social',   icon: <Users    size={13} strokeWidth={2.2} /> },
  { id: 'cafe',     label: 'Cafe',     icon: <Coffee   size={13} strokeWidth={2.2} /> },
]

const TYPE_GROUP: Record<NotifType, Tab> = {
  post_like:            'activity',
  comment_reply:        'activity',
  comment_on_post:      'activity',
  mention:              'activity',
  poll_vote:            'activity',
  message:              'social',
  connection_request:   'social',
  connection_accepted:  'social',
  circle_join_request:  'social',
  circle_join_accepted: 'social',
  circle_join_rejected: 'social',
  cafe_reservation:     'cafe',
}

const formatTime = (ts: number) => {
  const diff = Date.now() - ts
  if (diff < 60_000)        return 'just now'
  if (diff < 3_600_000)     return `${Math.floor(diff / 60_000)}m`
  if (diff < 86_400_000)    return `${Math.floor(diff / 3_600_000)}h`
  if (diff < 604_800_000)   return `${Math.floor(diff / 86_400_000)}d`
  return `${Math.floor(diff / 604_800_000)}w`
}

const sectionFor = (ts: number): 'Today' | 'Yesterday' | 'This week' | 'Earlier' => {
  const now = new Date()
  const t = new Date(ts)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86_400_000
  const startOfWeek = startOfToday - 7 * 86_400_000
  if (ts >= startOfToday)     return 'Today'
  if (ts >= startOfYesterday) return 'Yesterday'
  if (ts >= startOfWeek)      return 'This week'
  return 'Earlier'
}

interface Props {
  onBack: () => void
  onNavigate: (view: string, data?: any) => void
}

const NotificationsPage: React.FC<Props> = ({ onBack, onNavigate }) => {
  const { user } = useAuth()
  const { notifications, markAllRead, markRead } = useNotifications(user?.id)
  const [tab, setTab] = useState<Tab>('all')

  // Clear the bell badge as soon as user opens this page.
  // Slight delay so the unread dots are still visible briefly.
  useEffect(() => {
    const t = setTimeout(() => { markAllRead() }, 800)
    return () => clearTimeout(t)
  }, [markAllRead])

  const handleClick = (notif: AppNotification) => {
    markRead(notif.id)
    switch (notif.type) {
      case 'message':
        if (notif.conversation_id) onNavigate('chats', { conversationId: notif.conversation_id })
        else onNavigate('chats')
        break
      case 'connection_request':
      case 'connection_accepted':
        onNavigate('chats')
        break
      case 'post_like':
      case 'comment_reply':
      case 'comment_on_post':
      case 'poll_vote':
      case 'mention':
        if (notif.post_id) onNavigate('global', { postId: notif.post_id })
        else onNavigate('global')
        break
      case 'circle_join_request':
      case 'circle_join_accepted':
      case 'circle_join_rejected':
        onNavigate('circles', notif.circle_id ? { circleId: notif.circle_id } : undefined)
        break
      case 'cafe_reservation':
        onNavigate('business')
        break
    }
  }

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: 0, unread: 0, activity: 0, social: 0, cafe: 0 }
    notifications.forEach(n => {
      c.all++
      if (!n.read) c.unread++
      const g = TYPE_GROUP[n.type]
      if (g) c[g]++
    })
    return c
  }, [notifications])

  const filtered = useMemo(() => {
    switch (tab) {
      case 'unread':   return notifications.filter(n => !n.read)
      case 'activity': return notifications.filter(n => TYPE_GROUP[n.type] === 'activity')
      case 'social':   return notifications.filter(n => TYPE_GROUP[n.type] === 'social')
      case 'cafe':     return notifications.filter(n => TYPE_GROUP[n.type] === 'cafe')
      default:         return notifications
    }
  }, [notifications, tab])

  // Group by time bucket, preserving order
  const grouped = useMemo(() => {
    const buckets: { label: string; items: AppNotification[] }[] = [
      { label: 'Today', items: [] },
      { label: 'Yesterday', items: [] },
      { label: 'This week', items: [] },
      { label: 'Earlier', items: [] },
    ]
    filtered.forEach(n => {
      const s = sectionFor(n.timestamp)
      buckets.find(b => b.label === s)?.items.push(n)
    })
    return buckets.filter(b => b.items.length > 0)
  }, [filtered])

  const hasUnread = counts.unread > 0

  return (
    <motion.div
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 18 }}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      style={{ minHeight: '100%', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}
    >
      {/* Header */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: 'var(--glass-nav)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        borderBottom: '1px solid var(--sep-2)',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 1rem', height: 52,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              onClick={onBack}
              aria-label="Back"
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: 'var(--text-2)', padding: '0.3rem',
                display: 'flex', alignItems: 'center', marginLeft: '-0.25rem',
              }}
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
            <span style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.01em' }}>
              Notifications
            </span>
            {counts.unread > 0 && (
              <span style={{
                marginLeft: 4,
                background: 'var(--accent)', color: 'var(--accent-fg)',
                fontSize: '0.65rem', fontWeight: 800, padding: '2px 7px',
                borderRadius: 999, lineHeight: 1.4,
              }}>{counts.unread > 99 ? '99+' : counts.unread}</span>
            )}
          </div>
          {hasUnread && (
            <button
              onClick={markAllRead}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: '0.78rem', color: 'var(--accent)',
                fontFamily: 'var(--font)', fontWeight: 700,
                display: 'flex', alignItems: 'center', gap: '0.3rem',
                padding: '0.3rem 0.5rem',
              }}
            >
              <CheckCheck size={14} strokeWidth={2} /> Mark all read
            </button>
          )}
        </div>

        {/* Filter tabs */}
        <div style={{
          display: 'flex', gap: 6, padding: '0 0.75rem 0.625rem',
          overflowX: 'auto', WebkitOverflowScrolling: 'touch',
        }}>
          {TABS.map(t => {
            const isActive = tab === t.id
            const count = counts[t.id]
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  flexShrink: 0, padding: '0.4rem 0.85rem',
                  borderRadius: 999, border: 'none', cursor: 'pointer',
                  background: isActive ? 'var(--text-1)' : 'var(--bg-2)',
                  color: isActive ? 'var(--bg-1)' : 'var(--text-2)',
                  fontSize: '0.78rem', fontWeight: 700, fontFamily: 'var(--font)',
                  display: 'flex', alignItems: 'center', gap: 5,
                  transition: 'background 0.15s, color 0.15s',
                  letterSpacing: '0.01em',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center' }}>{t.icon}</span>
                {t.label}
                {count > 0 && (
                  <span style={{
                    background: isActive ? 'rgba(255,255,255,0.18)' : 'var(--bg-3)',
                    color: isActive ? 'var(--bg-1)' : 'var(--text-3)',
                    padding: '1px 6px', borderRadius: 999,
                    fontSize: '0.65rem', fontWeight: 800, lineHeight: 1.4,
                  }}>{count > 99 ? '99+' : count}</span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Body */}
      {filtered.length === 0 ? (
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '4rem 1.5rem', gap: '0.6rem',
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {tab === 'unread'   ? <Sparkles size={26} color="var(--accent)" strokeWidth={1.5} />
            : tab === 'activity' ? <Heart    size={26} color="#FB7185"     strokeWidth={1.5} />
            : tab === 'social'   ? <UserPlus size={26} color="#A78BFA"     strokeWidth={1.5} />
            : tab === 'cafe'     ? <Coffee   size={26} color="#F59E0B"     strokeWidth={1.5} />
            :                      <Bell     size={26} color="var(--text-4)" strokeWidth={1.5} />}
          </div>
          <p style={{ color: 'var(--text-1)', fontSize: '1rem', fontWeight: 700, margin: 0 }}>
            {tab === 'unread' ? 'All caught up!'
              : tab === 'activity' ? 'No recent activity'
              : tab === 'social' ? 'No social pings'
              : tab === 'cafe' ? 'No cafe activity'
              : 'Nothing yet'}
          </p>
          <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', margin: 0, textAlign: 'center', maxWidth: 280 }}>
            {tab === 'unread' ? "You've read everything. Nice."
              : tab === 'activity' ? 'Likes, comments and mentions will land here.'
              : tab === 'social' ? 'New connections and circle updates appear here.'
              : tab === 'cafe' ? 'Reservations show up the moment they happen.'
              : "We'll let you know when something happens."}
          </p>
        </div>
      ) : (
        <div style={{ flex: 1, paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {grouped.map(({ label, items }) => (
            <div key={label}>
              {/* Section header */}
              <div style={{
                padding: '0.75rem 1.125rem 0.4rem',
                fontSize: '0.7rem', fontWeight: 700,
                color: 'var(--text-3)', letterSpacing: '0.06em',
                textTransform: 'uppercase',
                background: 'var(--bg)',
                position: 'sticky', top: 109, zIndex: 5,
              }}>
                {label} · <span style={{ color: 'var(--text-4)', fontWeight: 600 }}>{items.length}</span>
              </div>
              <AnimatePresence initial={false}>
                {items.map(notif => {
                  const ic = ICON_FOR[notif.type] ?? { icon: <Bell size={16} />, bg: 'var(--bg-3)', fg: 'var(--text-2)' }
                  return (
                    <motion.button
                      layout
                      key={notif.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => handleClick(notif)}
                      style={{
                        width: '100%', display: 'flex', gap: '0.875rem', alignItems: 'center',
                        padding: '0.875rem 1.125rem',
                        background: notif.read ? 'transparent' : 'rgba(167,139,250,0.07)',
                        border: 'none',
                        borderBottom: '1px solid var(--sep-2)',
                        cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font)',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--bg-2)'}
                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = notif.read ? 'transparent' : 'rgba(167,139,250,0.07)'}
                    >
                      {/* Icon */}
                      <div style={{
                        width: 42, height: 42, borderRadius: '50%', flexShrink: 0,
                        background: ic.bg, color: ic.fg,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {ic.icon}
                      </div>

                      {/* Text */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-1)', lineHeight: 1.4 }}>
                          <span style={{ fontWeight: notif.read ? 600 : 800 }}>{notif.title}</span>
                          {notif.body && (
                            <span style={{ color: 'var(--text-2)', fontWeight: 400 }}> {notif.body}</span>
                          )}
                        </p>
                        <p style={{ margin: '0.25rem 0 0', fontSize: '0.72rem', color: 'var(--text-4)', fontWeight: 500 }}>
                          {formatTime(notif.timestamp)}
                        </p>
                      </div>

                      {!notif.read && (
                        <div style={{
                          width: 9, height: 9, borderRadius: '50%',
                          background: 'var(--accent)', flexShrink: 0,
                        }} />
                      )}
                    </motion.button>
                  )
                })}
              </AnimatePresence>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  )
}

export default NotificationsPage

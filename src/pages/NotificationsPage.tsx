import React from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Bell, CheckCheck,
  MessageSquare, UserPlus, UserCheck,
  Heart, MessageCircle, Lock, X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../hooks/useNotifications'
import type { AppNotification, NotifType } from '../hooks/useNotifications'

const ICON_FOR: Record<NotifType, { icon: React.ReactNode; bg: string; fg: string }> = {
  message:              { icon: <MessageSquare size={16} strokeWidth={2} />,                         bg: 'rgba(99,102,241,0.14)',  fg: '#818cf8' },
  connection_request:   { icon: <UserPlus size={16} strokeWidth={2} />,                             bg: 'rgba(167,139,250,0.14)', fg: '#A78BFA' },
  connection_accepted:  { icon: <UserCheck size={16} strokeWidth={2} />,                            bg: 'rgba(52,211,153,0.14)',  fg: '#34D399' },
  post_like:            { icon: <Heart size={16} strokeWidth={2} fill="currentColor" />,            bg: 'rgba(244,63,94,0.14)',   fg: '#FB7185' },
  comment_reply:        { icon: <MessageCircle size={16} strokeWidth={2} />,                        bg: 'rgba(96,165,250,0.14)',  fg: '#60A5FA' },
  comment_on_post:      { icon: <MessageCircle size={16} strokeWidth={2} />,                        bg: 'rgba(96,165,250,0.14)',  fg: '#60A5FA' },
  circle_join_request:  { icon: <Lock size={16} strokeWidth={2} />,                                 bg: 'rgba(251,146,60,0.14)',  fg: '#FB923C' },
  circle_join_accepted: { icon: <UserCheck size={16} strokeWidth={2} />,                            bg: 'rgba(52,211,153,0.14)',  fg: '#34D399' },
  circle_join_rejected: { icon: <X size={16} strokeWidth={2} />,                                   bg: 'rgba(239,68,68,0.14)',   fg: '#EF4444' },
}

const formatTime = (ts: number) => {
  const diff = Date.now() - ts
  if (diff < 60000) return 'just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`
  return `${Math.floor(diff / 604800000)}w ago`
}

interface Props {
  onBack: () => void
  onNavigate: (view: string, data?: any) => void
}

const NotificationsPage: React.FC<Props> = ({ onBack, onNavigate }) => {
  const { user } = useAuth()
  const { notifications, markAllRead, markRead } = useNotifications(user?.id)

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
        if (notif.post_id) onNavigate('global', { postId: notif.post_id })
        else onNavigate('global')
        break
      case 'circle_join_request':
      case 'circle_join_accepted':
      case 'circle_join_rejected':
        onNavigate('circles', notif.circle_id ? { circleId: notif.circle_id } : undefined)
        break
    }
  }

  const hasUnread = notifications.some(n => !n.read)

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
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 1rem', height: 52,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <button
            onClick={onBack}
            aria-label="Back"
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-2)', padding: '0.3rem',
              borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center',
              marginLeft: '-0.25rem',
            }}
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <span style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-1)', letterSpacing: 'var(--tracking-tight)' }}>
            Activity
          </span>
        </div>
        {hasUnread && (
          <button
            onClick={markAllRead}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: '0.8rem', color: 'var(--accent)',
              fontFamily: 'var(--font)', fontWeight: '600',
              display: 'flex', alignItems: 'center', gap: '0.3rem',
              padding: '0.3rem 0.5rem',
            }}
          >
            <CheckCheck size={14} strokeWidth={2} /> Mark all read
          </button>
        )}
      </div>

      {/* Body */}
      {notifications.length === 0 ? (
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '3rem 1.5rem', gap: '0.75rem',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Bell size={24} color="var(--text-4)" strokeWidth={1.5} />
          </div>
          <p style={{ color: 'var(--text-1)', fontSize: '0.95rem', fontWeight: '600', margin: 0 }}>All caught up</p>
          <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', margin: 0, textAlign: 'center' }}>
            Likes, comments, and connections will appear here.
          </p>
        </div>
      ) : (
        <div style={{ flex: 1 }}>
          {notifications.map((notif, i) => {
            const ic = ICON_FOR[notif.type] ?? { icon: <Bell size={16} />, bg: 'var(--bg-3)', fg: 'var(--text-2)' }
            return (
              <button
                key={notif.id}
                onClick={() => handleClick(notif)}
                style={{
                  width: '100%', display: 'flex', gap: '0.875rem', alignItems: 'center',
                  padding: '1rem 1.125rem',
                  background: notif.read ? 'transparent' : 'rgba(167,139,250,0.05)',
                  border: 'none',
                  borderBottom: i < notifications.length - 1 ? '1px solid var(--sep-2)' : 'none',
                  cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font)',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-2)'}
                onMouseLeave={e => e.currentTarget.style.background = notif.read ? 'transparent' : 'rgba(167,139,250,0.05)'}
              >
                {/* Icon circle */}
                <div style={{
                  width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
                  background: ic.bg, color: ic.fg,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {ic.icon}
                </div>

                {/* Text */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-1)', lineHeight: 1.4 }}>
                    <span style={{ fontWeight: notif.read ? '500' : '700' }}>{notif.title}</span>
                    {notif.body && (
                      <span style={{ color: 'var(--text-2)', fontWeight: '400' }}> {notif.body}</span>
                    )}
                  </p>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.75rem', color: 'var(--text-4)' }}>
                    {formatTime(notif.timestamp)}
                  </p>
                </div>

                {/* Unread dot */}
                {!notif.read && (
                  <div style={{
                    width: 9, height: 9, borderRadius: '50%',
                    background: 'var(--accent)', flexShrink: 0,
                  }} />
                )}
              </button>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}

export default NotificationsPage

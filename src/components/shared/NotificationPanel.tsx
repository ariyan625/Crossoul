import React from 'react'
import { motion } from 'framer-motion'
import {
  MessageSquare, UserPlus, UserCheck, CheckCheck, Bell,
  Heart, MessageCircle, Lock, X, BarChart2, AtSign, Coffee,
} from 'lucide-react'
import type { AppNotification, NotifType } from '../../hooks/useNotifications'

interface Props {
  notifications: AppNotification[]
  onMarkAllRead: () => void
  onClickNotification: (notif: AppNotification) => void
  onClose: () => void
}

const ICON_FOR: Record<NotifType, { icon: React.ReactNode; bg: string; fg: string }> = {
  message:               { icon: <MessageSquare size={14} strokeWidth={2} />, bg: 'rgba(99,102,241,0.12)',  fg: '#818cf8' },
  connection_request:    { icon: <UserPlus size={14} strokeWidth={2} />,      bg: 'rgba(167,139,250,0.12)', fg: '#A78BFA' },
  connection_accepted:   { icon: <UserCheck size={14} strokeWidth={2} />,     bg: 'rgba(52,211,153,0.12)',  fg: '#34D399' },
  post_like:             { icon: <Heart size={14} strokeWidth={2} fill="currentColor" />, bg: 'rgba(244,63,94,0.12)', fg: '#FB7185' },
  comment_reply:         { icon: <MessageCircle size={14} strokeWidth={2} />, bg: 'rgba(96,165,250,0.12)',  fg: '#60A5FA' },
  comment_on_post:       { icon: <MessageCircle size={14} strokeWidth={2} />, bg: 'rgba(96,165,250,0.12)',  fg: '#60A5FA' },
  circle_join_request:   { icon: <Lock size={14} strokeWidth={2} />,          bg: 'rgba(251,146,60,0.12)',  fg: '#FB923C' },
  circle_join_accepted:  { icon: <UserCheck size={14} strokeWidth={2} />,     bg: 'rgba(52,211,153,0.12)',  fg: '#34D399' },
  circle_join_rejected:  { icon: <X size={14} strokeWidth={2} />,             bg: 'rgba(239,68,68,0.12)',   fg: '#EF4444' },
  poll_vote:             { icon: <BarChart2 size={14} strokeWidth={2} />,     bg: 'rgba(168,162,158,0.12)', fg: '#A8A29E' },
  mention:               { icon: <AtSign size={14} strokeWidth={2} />,        bg: 'rgba(250,204,21,0.12)',  fg: '#EAB308' },
  cafe_reservation:      { icon: <Coffee size={14} strokeWidth={2} />,        bg: 'rgba(180,83,9,0.12)',    fg: '#B45309' },
}

const NotificationPanel: React.FC<Props> = ({ notifications, onMarkAllRead, onClickNotification, onClose }) => {
  const formatTime = (ts: number) => {
    const diff = Date.now() - ts
    if (diff < 60000) return 'just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d`
    return `${Math.floor(diff / 604800000)}w`
  }

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 190 }} onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ duration: 0.16, ease: [0.4, 0, 0.2, 1] }}
        style={{
          position: 'absolute', right: 0, top: 'calc(100% + 8px)',
          width: 360, maxHeight: 480, overflowY: 'auto',
          background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
          borderRadius: 'var(--r-xl)',
          boxShadow: '0 10px 40px rgba(0,0,0,0.22)',
          zIndex: 200,
        }}
      >
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '0.875rem 1.125rem',
          borderBottom: '1px solid var(--sep-2)',
          position: 'sticky', top: 0, background: 'var(--bg-2)',
          backdropFilter: 'blur(12px)', zIndex: 1,
        }}>
          <span style={{ fontSize: '0.92rem', fontWeight: '700', color: 'var(--text-1)', letterSpacing: '-0.01em' }}>
            Activity
          </span>
          {notifications.some(n => !n.read) && (
            <button
              onClick={onMarkAllRead}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: '0.74rem', color: 'var(--accent)',
                fontFamily: 'var(--font)', fontWeight: '600',
                display: 'flex', alignItems: 'center', gap: '0.3rem',
              }}
            >
              <CheckCheck size={13} strokeWidth={2} /> Mark all read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div style={{ padding: '2.75rem 1.5rem', textAlign: 'center' }}>
            <Bell size={28} color="var(--text-4)" strokeWidth={1.5} style={{ marginBottom: '0.75rem', display: 'block', margin: '0 auto 0.75rem' }} />
            <p style={{ color: 'var(--text-1)', fontSize: '0.9rem', fontWeight: '600', margin: '0 0 0.25rem' }}>All caught up</p>
            <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', margin: 0 }}>No new activity yet.</p>
          </div>
        ) : (
          notifications.map((notif, i) => {
            const ic = ICON_FOR[notif.type] ?? { icon: <Bell size={14} />, bg: 'var(--bg-3)', fg: 'var(--text-2)' }
            return (
              <button
                key={notif.id}
                onClick={() => { onClickNotification(notif); onClose() }}
                style={{
                  width: '100%', display: 'flex', gap: '0.75rem', alignItems: 'center',
                  padding: '0.875rem 1.125rem',
                  background: notif.read ? 'transparent' : 'rgba(167,139,250,0.06)',
                  border: 'none',
                  borderBottom: i < notifications.length - 1 ? '1px solid var(--sep-2)' : 'none',
                  cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font)',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                onMouseLeave={e => e.currentTarget.style.background = notif.read ? 'transparent' : 'rgba(167,139,250,0.06)'}
              >
                <div style={{
                  width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                  background: ic.bg, color: ic.fg,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {ic.icon}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-1)', lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span style={{ fontWeight: notif.read ? '500' : '700' }}>{notif.title}</span>
                    {notif.body && <span style={{ color: 'var(--text-2)', fontWeight: '400' }}> {notif.body}</span>}
                  </p>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.7rem', color: 'var(--text-4)' }}>
                    {formatTime(notif.timestamp)}
                  </p>
                </div>

                {!notif.read && (
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
                )}
              </button>
            )
          })
        )}
      </motion.div>
    </>
  )
}

export default NotificationPanel

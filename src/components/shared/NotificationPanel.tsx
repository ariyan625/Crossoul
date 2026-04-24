import React from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, UserPlus, CheckCheck, Bell } from 'lucide-react'
import type { AppNotification } from '../../hooks/useNotifications'

interface Props {
  notifications: AppNotification[]
  onMarkAllRead: () => void
  onClickNotification: (notif: AppNotification) => void
  onClose: () => void
}

const NotificationPanel: React.FC<Props> = ({ notifications, onMarkAllRead, onClickNotification, onClose }) => {
  const formatTime = (ts: number) => {
    const diff = Date.now() - ts
    if (diff < 60000) return 'just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return `${Math.floor(diff / 86400000)}d ago`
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
          width: 320, maxHeight: 420, overflowY: 'auto',
          background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
          borderRadius: 'var(--r-xl)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
          zIndex: 200,
        }}
      >
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '1rem 1.25rem 0.75rem',
          borderBottom: '1px solid var(--sep-2)',
          position: 'sticky', top: 0, background: 'var(--bg-2)',
          backdropFilter: 'blur(12px)',
        }}>
          <span style={{ fontSize: '0.88rem', fontWeight: '700', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>
            Notifications
          </span>
          {notifications.some(n => !n.read) && (
            <button
              onClick={onMarkAllRead}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                fontSize: '0.75rem', color: 'var(--accent)',
                fontFamily: 'var(--font)', fontWeight: '600',
                display: 'flex', alignItems: 'center', gap: '0.3rem',
              }}
            >
              <CheckCheck size={13} strokeWidth={2} /> Mark all read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
            <Bell size={28} color="var(--text-4)" strokeWidth={1.5} style={{ marginBottom: '0.75rem', display: 'block', margin: '0 auto 0.75rem' }} />
            <p style={{ color: 'var(--text-1)', fontSize: '0.9rem', fontWeight: '600', marginBottom: '0.25rem' }}>All caught up</p>
            <p style={{ color: 'var(--text-3)', fontSize: '0.78rem' }}>No new notifications yet.</p>
          </div>
        ) : (
          notifications.map((notif, i) => (
            <button
              key={notif.id}
              onClick={() => { onClickNotification(notif); onClose() }}
              style={{
                width: '100%', display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
                padding: '0.875rem 1.25rem',
                background: notif.read ? 'transparent' : 'var(--accent-2)',
                border: 'none',
                borderBottom: i < notifications.length - 1 ? '1px solid var(--sep-2)' : 'none',
                cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font)',
                transition: 'background var(--t-fast)',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
              onMouseLeave={e => e.currentTarget.style.background = notif.read ? 'transparent' : 'var(--accent-2)'}
            >
              <div style={{
                width: 32, height: 32, borderRadius: 'var(--r-lg)', flexShrink: 0,
                background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--text-2)',
              }}>
                {notif.type === 'message'
                  ? <MessageSquare size={14} strokeWidth={2} />
                  : <UserPlus size={14} strokeWidth={2} />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: '0 0 0.15rem', fontSize: '0.85rem', fontWeight: notif.read ? '500' : '600', color: 'var(--text-1)', lineHeight: 1.3 }}>
                  {notif.title}
                </p>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.45, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {notif.body}
                </p>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.7rem', color: 'var(--text-4)' }}>
                  {formatTime(notif.timestamp)}
                </p>
              </div>

              {!notif.read && (
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0, marginTop: 4 }} />
              )}
            </button>
          ))
        )}
      </motion.div>
    </>
  )
}

export default NotificationPanel

import React, { useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, User, UserPlus, MessageSquare, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../shared/Toast'

interface SearchUser {
  id: string
  username: string
  bio?: string | null
  avatar_url?: string | null
}

interface UserSearchProps {
  onClose: () => void
  onNavigate?: (view: string, data?: any) => void
}

const UserSearch: React.FC<UserSearchProps> = ({ onClose, onNavigate }) => {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchUser[]>([])
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState<Set<string>>(new Set())
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const search = useCallback(async (q: string) => {
    if (!q.trim() || q.length < 2) { setResults([]); return }
    setLoading(true)
    const { data } = await supabase
      .from('users')
      .select('id, username, bio, avatar_url')
      .ilike('username', `%${q.trim()}%`)
      .neq('id', user?.id ?? '')
      .limit(12)
    setResults(data ?? [])
    setLoading(false)
  }, [user?.id])

  const handleInput = (v: string) => {
    setQuery(v)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(v), 280)
  }

  const handleConnect = async (targetId: string, username: string) => {
    if (!user) return
    const { error } = await supabase.from('connections').insert({
      requester_id: user.id, receiver_id: targetId, status: 'pending',
    })
    if (!error) {
      setSent(prev => new Set(prev).add(targetId))
      showToast(`Request sent to @${username}`)
    } else {
      showToast('Already connected or request pending')
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        paddingTop: '6vh', padding: '6vh 1rem 0',
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.97 }}
        transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 480,
          background: 'var(--glass-modal)',
          backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)',
          border: '1px solid var(--sep-2)', borderRadius: 'var(--r-xl)',
          boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
        }}
      >
        {/* Search bar */}
        <div style={{
          padding: '0.875rem 1rem',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
          borderBottom: '1px solid var(--sep-2)',
        }}>
          {loading
            ? <Loader2 size={16} strokeWidth={2} color="var(--text-3)" className="animate-spin" />
            : <Search size={16} strokeWidth={2} color="var(--text-3)" />
          }
          <input
            autoFocus
            placeholder="Search by username…"
            value={query}
            onChange={e => handleInput(e.target.value)}
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              color: 'var(--text-1)', fontFamily: 'var(--font)',
              fontSize: '1rem', fontWeight: '500',
            }}
          />
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', display: 'flex', padding: '0.25rem', borderRadius: 'var(--r-sm)' }}
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>

        {/* Results */}
        <div style={{ maxHeight: '55vh', overflowY: 'auto' }}>
          {!loading && query.length < 2 && (
            <div style={{ padding: '2rem 1rem', textAlign: 'center' }}>
              <Search size={24} strokeWidth={1.5} color="var(--text-4)" style={{ margin: '0 auto 0.75rem', display: 'block' }} />
              <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', margin: 0 }}>Search for friends by username or ID</p>
            </div>
          )}
          {!loading && query.length >= 2 && results.length === 0 && (
            <div style={{ padding: '1.75rem 1rem', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.85rem' }}>
              No users found for "<strong>{query}</strong>"
            </div>
          )}
          <AnimatePresence initial={false}>
            {results.map((u, i) => (
              <motion.div
                key={u.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.15, delay: i * 0.04 }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.75rem',
                  padding: '0.8rem 1rem',
                  borderBottom: '1px solid var(--sep-2)',
                }}
              >
                <div style={{
                  width: 42, height: 42, borderRadius: '50%',
                  background: 'var(--bg-3)', border: '1px solid var(--sep-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, overflow: 'hidden',
                }}>
                  {u.avatar_url
                    ? <img src={u.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <User size={16} strokeWidth={2} color="var(--text-3)" />}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>
                    @{u.username}
                  </p>
                  {u.bio && (
                    <p style={{ margin: '0.1rem 0 0', fontSize: '0.75rem', color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.bio}
                    </p>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.375rem', flexShrink: 0 }}>
                  {sent.has(u.id) ? (
                    <span style={{
                      fontSize: '0.72rem', color: 'var(--text-3)',
                      padding: '0.35rem 0.7rem',
                      border: '1px solid var(--sep-2)', borderRadius: 'var(--r-pill)',
                      fontWeight: '500',
                    }}>
                      Sent
                    </span>
                  ) : (
                    <button
                      onClick={() => handleConnect(u.id, u.username)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.3rem',
                        padding: '0.35rem 0.75rem', borderRadius: 'var(--r-pill)',
                        border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)',
                        fontSize: '0.72rem', fontWeight: '600', cursor: 'pointer',
                        minHeight: 36, transition: 'opacity 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                    >
                      <UserPlus size={11} strokeWidth={2} /> Connect
                    </button>
                  )}
                  <button
                    onClick={() => { onNavigate?.('chats'); onClose() }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.3rem',
                      padding: '0.35rem 0.6rem', borderRadius: 'var(--r-pill)',
                      border: '1px solid var(--sep-2)', background: 'transparent',
                      color: 'var(--text-2)', fontSize: '0.72rem', fontWeight: '500',
                      cursor: 'pointer', minHeight: 36, transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-3)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <MessageSquare size={11} strokeWidth={2} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  )
}

export default UserSearch

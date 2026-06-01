import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { registerPushNotifications, unregisterPushToken } from '../lib/pushNotifications'

const PUSH_TOKEN_KEY = 'cx:push-token'

export interface Profile {
  id: string
  username: string
  avatar_url?: string
  cover_url?: string
  full_name?: string
  website?: string
  updated_at?: string
  created_at?: string
  alias_name?: string
  bio?: string
  role?: string
  status?: string | null
  status_emoji?: string | null
  status_updated_at?: string | null
}

interface AuthContextType {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  refreshProfile: () => Promise<void>
  requestPushNow: () => void
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
  requestPushNow: () => {},
})

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: { data: { session: Session | null } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      // Render the app the instant we know who's logged in. The profile fetch is
      // a second round-trip — loading it in the background (instead of blocking
      // here) shaves a full network hop off every cold start. Consumers treat
      // `profile` as nullable and fill in when it lands.
      setLoading(false)
      if (session?.user) {
        fetchProfile(session.user.id)
        // Session restore = returning user. Register silently (no permission prompt if already granted).
        registerPushNotifications(session.user.id).catch(() => {})
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
      if (session?.user) {
        fetchProfile(session.user.id)
        if (event === 'SIGNED_IN') {
          // Only register push on fresh login if token already exists (= user already granted).
          // New users: defer until they get their first like/message (contextual moment).
          const hasToken = !!localStorage.getItem(PUSH_TOKEN_KEY)
          if (hasToken) registerPushNotifications(session.user.id).catch(() => {})
        }
      } else {
        setProfile(null)
        if (event === 'SIGNED_OUT') {
          unregisterPushToken().catch(() => {})
        }
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const fetchProfile = async (userId: string) => {
    // Own full profile (incl. email/alias_name) comes via a SECURITY DEFINER RPC
    // so those columns stay column-revoked for every other reader (migration 041).
    // Falls back to a direct read on DBs where 041 isn't applied yet.
    const { data, error } = await supabase.rpc('get_my_profile')
    let row: any = Array.isArray(data) ? data[0] : data
    if (error || !row) {
      // Fallback selects only column-granted fields (email/alias come from the
      // RPC) so it works on DBs with or without migration 041 applied.
      const res = await supabase.from('users')
        .select('id, username, bio, avatar_url, cover_url, full_name, website, role, status, status_emoji, status_updated_at, created_at, updated_at')
        .eq('id', userId).single()
      row = res.data
    }
    if (row) setProfile(row as Profile)
  }

  const refreshProfile = useCallback(async () => {
    if (user?.id) await fetchProfile(user.id)
  }, [user?.id])

  const requestPushNow = useCallback(() => {
    if (user?.id) registerPushNotifications(user.id).catch(() => {})
  }, [user?.id])

  return (
    <AuthContext.Provider value={{ session, user, profile, loading, refreshProfile, requestPushNow }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)

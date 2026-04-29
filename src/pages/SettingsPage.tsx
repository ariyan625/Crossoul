import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Sun, Bell, ShieldCheck, Lock, Briefcase, Ticket, HelpCircle, LogOut,
  ChevronRight, User, Check, Moon, Compass
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { supabase } from '../lib/supabase'
import PartnerOnboarding from '../components/business/PartnerOnboarding'
import DigitalCard from '../components/layout/DigitalCard'

type Pane = null | 'partner' | 'bridge'

const SettingsPage: React.FC<{ onNavigateToBusiness?: () => void; onNavigateToDiscovery?: () => void }> = ({ onNavigateToBusiness, onNavigateToDiscovery }) => {
  const { profile, user, refreshProfile } = useAuth()
  const { theme, setTheme } = useTheme()
  const [pane, setPane] = useState<Pane>(null)
  const [notifs, setNotifs] = useState(true)
  const [anonDefault, setAnonDefault] = useState(false)
  const [username, setUsername] = useState(profile?.username ?? '')
  const [aliasName, setAliasName] = useState(profile?.alias_name ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const handleSave = async () => {
    if (!user?.id || !username.trim()) return
    setSaving(true); setSaveError(null)
    const { error } = await supabase.from('users').update({
      username: username.trim(),
      alias_name: aliasName.trim() || null,
      bio: bio.trim() || null,
      updated_at: new Date().toISOString(),
    }).eq('id', user.id)
    if (error) { setSaveError(error.message) }
    else { setSaved(true); refreshProfile(); setTimeout(() => setSaved(false), 2500) }
    setSaving(false)
  }

  if (pane === 'partner') return (
    <SlidePane title="Partner Onboarding" onBack={() => setPane(null)}>
      <PartnerOnboarding onNavigateToDashboard={onNavigateToBusiness} />
    </SlidePane>
  )

  if (pane === 'bridge') return (
    <SlidePane title="Bridge Cards" onBack={() => setPane(null)}>
      <DigitalCard />
    </SlidePane>
  )

  const inputSt: React.CSSProperties = {
    width: '100%', padding: '0.6rem 0.75rem',
    borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
    background: 'var(--bg-3)', color: 'var(--text-1)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'var(--font)',
    letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast)',
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      style={{ maxWidth: 560, margin: '0 auto', padding: '1.5rem' }}
    >
      <h2 style={{ fontSize: '1.5rem', fontWeight: '700', letterSpacing: 'var(--tracking-tight)', color: 'var(--text-1)', marginBottom: '1.75rem' }}>
        Settings
      </h2>

      {/* ── Profile ── */}
      <SectionLabel>Profile</SectionLabel>
      <SetGroup>
        <div style={{ padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 'var(--r-pill)',
            background: 'var(--bg-4)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--text-1)', fontSize: '1.1rem', fontWeight: '700',
            border: '2px solid var(--bg-2)', flexShrink: 0,
          }}>
            {profile?.username?.[0]?.toUpperCase() ?? <User size={22} strokeWidth={2} />}
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <input value={username} onChange={e => setUsername(e.target.value)}
              placeholder="Username" style={inputSt}
              onFocus={e => e.target.style.borderColor = 'var(--sep)'}
              onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
            />
            <input value={aliasName} onChange={e => setAliasName(e.target.value)}
              placeholder="Alias (anonymous identity)" style={inputSt}
              onFocus={e => e.target.style.borderColor = 'var(--sep)'}
              onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
            />
            <textarea value={bio} onChange={e => setBio(e.target.value)}
              placeholder="Bio…"
              style={{ ...inputSt, height: 64, resize: 'none' } as React.CSSProperties}
              onFocus={e => e.target.style.borderColor = 'var(--sep)'}
              onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
            />
            {saveError && <p style={{ fontSize: '0.78rem', color: 'var(--red)', fontWeight: '500' }}>{saveError}</p>}
            <button onClick={handleSave} disabled={saving || !username.trim()} style={{
              alignSelf: 'flex-start', padding: '0.5rem 1.125rem',
              borderRadius: 'var(--r-lg)', border: 'none',
              background: saved ? 'var(--green)' : saving ? 'var(--bg-4)' : 'var(--accent)',
              color: 'var(--accent-fg)', fontWeight: '600',
              cursor: (saving || !username.trim()) ? 'default' : 'pointer',
              fontFamily: 'var(--font)', fontSize: '0.8rem', letterSpacing: 'var(--tracking)',
              opacity: (saving || !username.trim()) ? 0.5 : 1,
              transition: 'background var(--t)',
              display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
            }}>
              {saved ? <><Check size={13} strokeWidth={2.5} />Saved</> : saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </SetGroup>

      {/* ── Preferences ── */}
      <SectionLabel>Preferences</SectionLabel>
      <SetGroup>
        <SetRow icon={theme === 'dark' ? <Moon size={14} strokeWidth={2} /> : <Sun size={14} strokeWidth={2} />} label="Appearance"
          right={
            <div style={{ display: 'flex', background: 'var(--bg-3)', borderRadius: 'var(--r-sm)', padding: 2, gap: 2 }}>
              {(['light', 'system', 'dark'] as const).map(t => (
                <button key={t} onClick={() => setTheme(t)} style={{
                  padding: '0.25rem 0.6rem', borderRadius: 6, border: 'none',
                  background: theme === t ? 'var(--bg)' : 'transparent',
                  color: theme === t ? 'var(--text-1)' : 'var(--text-3)',
                  fontSize: '0.72rem', fontWeight: '600', cursor: 'pointer',
                  fontFamily: 'var(--font)', textTransform: 'capitalize',
                  boxShadow: theme === t ? 'var(--shadow-sm)' : 'none',
                  transition: 'background var(--t-fast), color var(--t-fast)',
                }}>
                  {t}
                </button>
              ))}
            </div>
          } />
        <SetRow icon={<Bell size={14} strokeWidth={2} />} label="Notifications"
          right={<IOSToggle on={notifs} onChange={setNotifs} />} />
        <SetRow icon={<ShieldCheck size={14} strokeWidth={2} />} label="Default to Anonymous"
          right={<IOSToggle on={anonDefault} onChange={setAnonDefault} />} last />
      </SetGroup>

      {/* ── Account ── */}
      <SectionLabel>Account</SectionLabel>
      <SetGroup>
        <SetRow icon={<Compass size={14} strokeWidth={2} />} label="Discover Circles" chevron onClick={onNavigateToDiscovery} />
        <SetRow icon={<Lock size={14} strokeWidth={2} />} label="Password & Security" chevron />
        <SetRow icon={<Briefcase size={14} strokeWidth={2} />} label="Partner Onboarding" chevron onClick={() => setPane('partner')} />
        <SetRow icon={<Ticket size={14} strokeWidth={2} />} label="My Bridge Cards" chevron onClick={() => setPane('bridge')} />
        <SetRow icon={<HelpCircle size={14} strokeWidth={2} />} label="Help Center" chevron last />
      </SetGroup>

      {/* ── Sign Out ── */}
      <SetGroup style={{ marginTop: '0.5rem' }}>
        <SetRow icon={<LogOut size={14} strokeWidth={2} />} label="Sign Out"
          labelColor="var(--text-2)" onClick={() => supabase.auth.signOut()} last />
      </SetGroup>
    </motion.div>
  )
}

/* ── Sub-pane ── */
const SlidePane: React.FC<{ title: string; onBack: () => void; children: React.ReactNode }> = ({ title, onBack, children }) => (
  <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
    transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
    style={{ maxWidth: 560, margin: '0 auto', padding: '1.5rem' }}
  >
    <button onClick={onBack} style={{
      background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)',
      fontSize: '0.82rem', fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
      marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem',
      transition: 'color var(--t-fast)',
    }}
      onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
      onMouseLeave={e => e.currentTarget.style.color = 'var(--text-3)'}
    >
      ← {title}
    </button>
    {children}
  </motion.div>
)

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p style={{
    fontSize: '0.68rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase',
    letterSpacing: '0.06em', padding: '0 0.25rem', marginBottom: '0.4rem', marginTop: '1.25rem',
  }}>
    {children}
  </p>
)

const SetGroup: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{
    background: 'var(--bg-2)', borderRadius: 'var(--r-lg)',
    border: '1px solid var(--sep-2)', overflow: 'hidden', marginBottom: '0.25rem', ...style,
  }}>
    {children}
  </div>
)

const SetRow: React.FC<{
  icon: React.ReactNode; label: string
  value?: string; right?: React.ReactNode; chevron?: boolean
  last?: boolean; onClick?: () => void; labelColor?: string
}> = ({ icon, label, value, right, chevron, last, onClick, labelColor }) => (
  <div onClick={onClick} style={{
    display: 'flex', alignItems: 'center', gap: '0.75rem',
    padding: '0.75rem 1rem',
    borderBottom: last ? 'none' : '1px solid var(--sep-2)',
    cursor: onClick ? 'pointer' : 'default',
    transition: 'background var(--t-fast)',
  }}
    onMouseEnter={e => { if (onClick) (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-3)' }}
    onMouseLeave={e => { if (onClick) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
  >
    <div style={{
      width: 30, height: 30, borderRadius: 7, background: 'var(--bg-4)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'var(--text-2)', flexShrink: 0,
    }}>
      {icon}
    </div>
    <span style={{ flex: 1, fontSize: '0.875rem', color: labelColor ?? 'var(--text-1)', letterSpacing: 'var(--tracking)', fontWeight: '500' }}>
      {label}
    </span>
    {value && <span style={{ fontSize: '0.82rem', color: 'var(--text-3)', fontWeight: '500' }}>{value}</span>}
    {right}
    {chevron && <ChevronRight size={14} strokeWidth={2} color="var(--text-3)" />}
  </div>
)

const IOSToggle: React.FC<{ on: boolean; onChange: (v: boolean) => void }> = ({ on, onChange }) => (
  <button className="ios-toggle"
    style={{ background: on ? 'var(--accent)' : 'var(--bg-4)' }}
    onClick={e => { e.stopPropagation(); onChange(!on) }}
    aria-label="Toggle"
  >
    <div className="ios-toggle-knob" style={{ left: on ? 20 : 2 }} />
  </button>
)

export default SettingsPage

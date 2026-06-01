import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Sun, Bell, ShieldCheck, Lock, Briefcase, Ticket, HelpCircle, LogOut,
  ChevronRight, User, Check, Moon, Compass, Trash2, Eye, EyeOff, Mail,
  FileText, Scale, Download, Smartphone, MessageSquare, Smile
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { supabase } from '../lib/supabase'
import PartnerOnboarding from '../components/business/PartnerOnboarding'
import DigitalCard from '../components/layout/DigitalCard'
import { DEFAULT_GLOBAL_CHAT_PREFS, getGlobalChatPrefs, setGlobalChatPrefs, type EmojiPackId, type GlobalChatPrefs } from '../lib/chatPreferences'
import { emojiToPackAssetUrl, TelegramEmoji } from '../components/emoji/TelegramEmoji'

declare global {
  interface Window {
    __cxBackInterceptor?: (() => void) | null
  }
}

type Pane = null | 'partner' | 'bridge' | 'password' | 'help' | 'privacy' | 'terms' | 'sessions' | '2fa' | 'chat'

const CHAT_THEMES = [
  { id: 'blue', name: 'Classic', out: '#2563EB', preview: 'linear-gradient(135deg,#2563EB,#60A5FA)' },
  { id: 'ig', name: 'Instagram', out: '#D946EF', preview: 'linear-gradient(135deg,#833AB4,#FD1D1D,#FCB045)' },
  { id: 'violet', name: 'Violet', out: '#7C3AED', preview: 'linear-gradient(135deg,#7C3AED,#EC4899)' },
  { id: 'mint', name: 'Mint', out: '#059669', preview: 'linear-gradient(135deg,#059669,#67E8F9)' },
  { id: 'mono', name: 'Mono', out: '#111827', preview: 'linear-gradient(135deg,#111827,#6B7280)' },
]

const INCOMING_COLORS = [
  { id: '', bg: 'var(--bg-2)', fg: 'var(--text-1)', preview: 'var(--bg-2)' },
  { id: 'slate', bg: '#2A2D3E', fg: '#EBEBF5', preview: '#2A2D3E' },
  { id: 'navy', bg: '#1E3A5F', fg: '#FFFFFF', preview: '#1E3A5F' },
  { id: 'forest', bg: '#1B3A2D', fg: '#CCFFD8', preview: '#1B3A2D' },
  { id: 'sand', bg: '#EDE0C4', fg: '#2C1A0E', preview: '#EDE0C4' },
  { id: 'blush', bg: '#F9D7E2', fg: '#3D1020', preview: '#F9D7E2' },
]

const GRADIENT_ENDS = ['', '#818CF8', '#38BDF8', '#34D399', '#F472B6', '#FB923C', '#FACC15']
const SKIN_TONE_MODS = ['', '🏻', '🏼', '🏽', '🏾', '🏿']
const EMOJI_PACKS: { id: EmojiPackId; name: string; note: string }[] = [
  { id: 'native', name: 'Default', note: 'Use device emojis' },
  { id: 'noto', name: 'Noto', note: 'Modern Google style' },
  { id: 'twemoji', name: 'Twemoji', note: 'Clean classic style' },
  { id: 'openmoji', name: 'OpenMoji', note: 'Bold open-source style' },
]

const SettingsPage: React.FC<{ onNavigateToBusiness?: () => void; onNavigateToDiscovery?: () => void }> = ({ onNavigateToBusiness, onNavigateToDiscovery }) => {
  const { profile, user, refreshProfile } = useAuth()
  const { theme, setTheme, retroMode, setRetroMode } = useTheme()
  const [pane, setPane] = useState<Pane>(null)
  const [notifs, setNotifs] = useState(true)
  const [anonDefault, setAnonDefault] = useState(false)
  const [username, setUsername] = useState(profile?.username ?? '')
  const [aliasName, setAliasName] = useState(profile?.alias_name ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMsg, setPwMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const [chatPrefs, setChatPrefs] = useState<GlobalChatPrefs>(() => getGlobalChatPrefs())

  const updateChatPrefs = (next: Partial<GlobalChatPrefs>) => {
    setChatPrefs(setGlobalChatPrefs(next))
  }

  const handleDeleteAccount = async () => {
    if (!user) return
    setDeleting(true)
    await supabase.from('posts').delete().eq('user_id', user.id)
    await supabase.from('users').delete().eq('id', user.id)
    await supabase.auth.signOut()
    setDeleting(false)
  }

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

  const handleExportData = async () => {
    if (!user) return
    const [postsRes, profileRes] = await Promise.all([
      supabase.from('posts').select('content, created_at, is_anonymous, post_type').eq('user_id', user.id),
      supabase.rpc('get_my_profile'),   // own full row (incl. alias_name) — column-revoked for others
    ])
    const profileRow = Array.isArray(profileRes.data) ? profileRes.data[0] : profileRes.data
    const exportData = {
      exported_at: new Date().toISOString(),
      profile: profileRow ?? {},
      posts: postsRes.data ?? [],
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `crossoul-data-${Date.now()}.json`
    a.click(); URL.revokeObjectURL(url)
  }

  const closePane = () => {
    if (pane === 'password') { setPwMsg(null); setNewPassword(''); setConfirmPassword('') }
    setPane(null)
  }

  useEffect(() => {
    if (pane) {
      window.__cxBackInterceptor = closePane
    } else {
      window.__cxBackInterceptor = null
    }
    return () => { window.__cxBackInterceptor = null }
  }, [pane])

  const handlePasswordChange = async () => {
    if (newPassword.length < 8) { setPwMsg({ text: 'Password must be at least 8 characters', ok: false }); return }
    if (newPassword !== confirmPassword) { setPwMsg({ text: 'Passwords don\'t match', ok: false }); return }
    setPwSaving(true); setPwMsg(null)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) { setPwMsg({ text: error.message, ok: false }) }
    else { setPwMsg({ text: 'Password updated!', ok: true }); setNewPassword(''); setConfirmPassword('') }
    setPwSaving(false)
  }

  const inputSt: React.CSSProperties = {
    width: '100%', padding: '0.6rem 0.75rem',
    borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
    background: 'var(--bg-3)', color: 'var(--text-1)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'var(--font)',
    letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast)',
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

  if (pane === 'password') return (
    <SlidePane title="Password & Security" onBack={closePane}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ padding: '0.875rem 1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <Mail size={14} strokeWidth={2} color="var(--text-3)" />
          <span style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{user?.email}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.74rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>New Password</label>
          <div style={{ position: 'relative' }}>
            <input
              type={showPw ? 'text' : 'password'}
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="Min. 8 characters"
              style={{ ...inputSt, paddingRight: '2.5rem' }}
              onFocus={e => e.target.style.borderColor = 'var(--sep)'}
              onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
            />
            <button
              onClick={() => setShowPw(v => !v)}
              style={{ position: 'absolute', right: '0.625rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)' }}
            >
              {showPw ? <EyeOff size={14} strokeWidth={2} /> : <Eye size={14} strokeWidth={2} />}
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label style={{ fontSize: '0.74rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Confirm Password</label>
          <input
            type={showPw ? 'text' : 'password'}
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Repeat new password"
            style={inputSt}
            onFocus={e => e.target.style.borderColor = 'var(--sep)'}
            onBlur={e => e.target.style.borderColor = 'var(--sep-2)'}
          />
        </div>
        {pwMsg && (
          <p style={{ fontSize: '0.8rem', fontWeight: '500', color: pwMsg.ok ? 'var(--green)' : 'var(--red)', margin: 0 }}>
            {pwMsg.text}
          </p>
        )}
        <button
          onClick={handlePasswordChange}
          disabled={pwSaving || !newPassword || !confirmPassword}
          style={{
            padding: '0.6rem 1.25rem', borderRadius: 'var(--r-lg)', border: 'none',
            background: 'var(--accent)', color: 'var(--accent-fg)',
            fontWeight: '600', fontSize: '0.82rem', cursor: (pwSaving || !newPassword || !confirmPassword) ? 'default' : 'pointer',
            fontFamily: 'var(--font)', opacity: (pwSaving || !newPassword || !confirmPassword) ? 0.5 : 1,
            alignSelf: 'flex-start', letterSpacing: 'var(--tracking)',
          }}
        >
          {pwSaving ? 'Updating…' : 'Update Password'}
        </button>
      </div>
    </SlidePane>
  )

  if (pane === 'sessions') return (
    <SessionsPane user={user} onBack={closePane} />
  )

  if (pane === '2fa') return (
    <TwoFactorPane onBack={closePane} />
  )

  if (pane === 'chat') return (
    <ChatAppearancePane prefs={chatPrefs} onChange={updateChatPrefs} onBack={closePane} />
  )

  if (pane === 'help') return (
    <SlidePane title="Help Center" onBack={() => setPane(null)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {[
          { q: 'How do I join a Close Circle?', a: 'Go to the Circles tab, tap the search icon, and search by name. Tap "Request to Join" or "Join" depending on whether the circle requires approval.' },
          { q: 'How do I post anonymously?', a: 'When composing a post, toggle the anonymous switch. Your real identity stays hidden — only your alias or a random name is shown.' },
          { q: 'What is Resonance Matching?', a: 'It matches you with students who answered polls similarly. The higher the match score, the more aligned your vibes are.' },
          { q: 'How do I delete my account?', a: 'Go to Settings → Danger Zone → Delete Account. This permanently removes all your data.' },
          { q: 'Contact support', a: 'Email us at crossoul15@gmail.com — we typically respond within 24 hours.' },
        ].map((item, i) => (
          <div key={i} style={{ padding: '0.875rem 1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }}>
            <p style={{ fontWeight: '600', fontSize: '0.875rem', color: 'var(--text-1)', marginBottom: '0.4rem' }}>{item.q}</p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: 1.55, margin: 0 }}>{item.a}</p>
          </div>
        ))}
      </div>
    </SlidePane>
  )

  if (pane === 'privacy') return (
    <SlidePane title="Privacy Policy" onBack={() => setPane(null)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: 0 }}>Last updated: May 2025</p>
          <a href="https://gist.github.com/crossoul-sys/1c595e973bf66cd031df74f3947825c0"
            target="_blank" rel="noopener noreferrer"
            style={{ fontSize: '0.72rem', color: 'var(--accent)', textDecoration: 'none', fontWeight: '600' }}>
            Full version ↗
          </a>
        </div>
        {[
          {
            h: 'Who we are',
            b: 'CROSSOUL ("we", "us", "our") is a student social platform operated by crossoul15@gmail.com. This policy explains how we collect, use, and protect your data when you use the CROSSOUL mobile app.',
          },
          {
            h: 'What we collect',
            b: 'Account info: email address, username, alias name, bio, and profile photo. Content: posts, comments, messages, polls, and circle activity you create. Usage data: device type, app interactions, and feature usage collected anonymously. Cafe discovery: approximate location (only when you choose to discover nearby cafes).',
          },
          {
            h: 'How we use your data',
            b: 'To provide core app features (feed, messaging, circles, cafe reservations). To match you with resonant students via Resonance Matching. To send in-app notifications about your connections and circles. To improve the app through aggregated, anonymised analytics. We never sell your personal data to third parties.',
          },
          {
            h: 'Data storage and security',
            b: 'Your data is stored on Supabase (supabase.com), a SOC 2 compliant cloud database hosted on AWS. All traffic is encrypted with TLS. Passwords are hashed with bcrypt and never stored in plain text. Row-level security policies ensure you can only access data you are permitted to see.',
          },
          {
            h: 'Anonymous posts',
            b: 'When you post anonymously, your user_id is never included in the public post data. Only you (and CROSSOUL admins) can link an anonymous post back to your account.',
          },
          {
            h: 'Your rights',
            b: 'You may delete your account at any time via Settings → Danger Zone → Delete Account. This permanently removes your profile, posts, and all associated data. You may request an export of your data by emailing crossoul15@gmail.com.',
          },
          {
            h: 'Third-party services',
            b: 'We use Supabase for database and authentication. No other third-party analytics or advertising SDKs are embedded in the app at this time.',
          },
          {
            h: 'Children',
            b: 'CROSSOUL is intended for users aged 13 and above. If you are under 18, please ensure a parent or guardian has reviewed this policy.',
          },
          {
            h: 'Contact us',
            b: 'For privacy questions or data requests, email crossoul15@gmail.com. We aim to respond within 72 hours.',
          },
        ].map((s, i) => (
          <div key={i}>
            <p style={{ fontWeight: '700', fontSize: '0.875rem', color: 'var(--text-1)', marginBottom: '0.35rem' }}>{s.h}</p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: 1.65, margin: 0 }}>{s.b}</p>
          </div>
        ))}
      </div>
    </SlidePane>
  )

  if (pane === 'terms') return (
    <SlidePane title="Terms of Service" onBack={() => setPane(null)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: 0 }}>Last updated: May 2025</p>
        {[
          {
            h: 'Acceptance',
            b: 'By creating an account or using CROSSOUL, you agree to these Terms of Service. If you do not agree, do not use the app.',
          },
          {
            h: 'Eligibility',
            b: 'You must be at least 13 years old to use CROSSOUL. By registering, you confirm you meet this requirement. Users under 18 must have parental or guardian consent.',
          },
          {
            h: 'Your account',
            b: 'You are responsible for maintaining the security of your account credentials. You must not share your login with others. You are responsible for all activity that occurs under your account.',
          },
          {
            h: 'Acceptable use',
            b: 'You agree not to: post content that is illegal, harassing, defamatory, obscene, or promotes violence or discrimination; impersonate another person or create misleading accounts; attempt to access another user\'s private data; spam, flood, or abuse the platform\'s posting, messaging, or circle features; scrape, crawl, or otherwise extract data from the platform without permission.',
          },
          {
            h: 'User content',
            b: 'You retain ownership of the content you create. By posting content on CROSSOUL, you grant us a non-exclusive, royalty-free, worldwide licence to display, store, and distribute that content within the app. You may delete your content at any time.',
          },
          {
            h: 'Anonymous content',
            b: 'Anonymous posts hide your identity publicly, but CROSSOUL may reveal your identity if required by law, or to investigate serious violations of these Terms.',
          },
          {
            h: 'Partner cafes',
            b: 'Businesses that list cafes on CROSSOUL are responsible for the accuracy of their information, including hours, menus, and FSSAI licensing. CROSSOUL is not liable for any disputes between users and partner cafes.',
          },
          {
            h: 'Termination',
            b: 'We reserve the right to suspend or delete accounts that violate these Terms, without prior notice. You may also delete your account at any time via Settings.',
          },
          {
            h: 'Limitation of liability',
            b: 'CROSSOUL is provided "as is" without warranties of any kind. To the maximum extent permitted by law, we are not liable for any indirect, incidental, or consequential damages arising from your use of the app.',
          },
          {
            h: 'Changes to these Terms',
            b: 'We may update these Terms at any time. Continued use of the app after changes constitutes acceptance. Material changes will be notified via in-app notification.',
          },
          {
            h: 'Contact',
            b: 'For questions about these Terms, email crossoul15@gmail.com.',
          },
        ].map((s, i) => (
          <div key={i}>
            <p style={{ fontWeight: '700', fontSize: '0.875rem', color: 'var(--text-1)', marginBottom: '0.35rem' }}>{s.h}</p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: 1.65, margin: 0 }}>{s.b}</p>
          </div>
        ))}
      </div>
    </SlidePane>
  )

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
        {/* Appearance — full-width segmented (4 options clip in the row's right slot) */}
        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--sep-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.6rem' }}>
            <div style={{ width: 30, height: 30, borderRadius: 7, background: 'var(--bg-4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-2)', flexShrink: 0 }}>
              {theme === 'dark' ? <Moon size={14} strokeWidth={2} /> : <Sun size={14} strokeWidth={2} />}
            </div>
            <span style={{ flex: 1, fontSize: '0.875rem', color: 'var(--text-1)', fontWeight: 500 }}>Appearance</span>
          </div>
          <div style={{ display: 'flex', background: 'var(--bg-3)', borderRadius: 'var(--r-sm)', padding: 2, gap: 2 }}>
            {(['light', 'system', 'dark', 'retro'] as const).map(t => (
              <button key={t} onClick={() => setTheme(t)} style={{
                flex: 1, padding: '0.42rem 0', borderRadius: 6, border: 'none',
                background: theme === t ? 'var(--bg)' : 'transparent',
                color: theme === t ? 'var(--text-1)' : 'var(--text-3)',
                fontSize: '0.74rem', fontWeight: '600', cursor: 'pointer',
                fontFamily: 'var(--font)', textTransform: 'capitalize',
                boxShadow: theme === t ? 'var(--shadow-sm)' : 'none',
                transition: 'background var(--t-fast), color var(--t-fast)',
              }}>
                {t}
              </button>
            ))}
          </div>
          {theme === 'retro' && (
            <div style={{ display: 'flex', background: 'var(--bg-3)', borderRadius: 'var(--r-sm)', padding: 2, gap: 2, marginTop: 8 }}>
              {(['lite', 'loud'] as const).map(m => (
                <button key={m} onClick={() => setRetroMode(m)} style={{
                  flex: 1, padding: '0.42rem 0', borderRadius: 6, border: 'none',
                  background: retroMode === m ? 'var(--bg)' : 'transparent',
                  color: retroMode === m ? 'var(--text-1)' : 'var(--text-3)',
                  fontSize: '0.74rem', fontWeight: '600', cursor: 'pointer',
                  fontFamily: 'var(--font)', textTransform: 'capitalize',
                  boxShadow: retroMode === m ? 'var(--shadow-sm)' : 'none',
                  transition: 'background var(--t-fast), color var(--t-fast)',
                }}>
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>
        <SetRow icon={<Bell size={14} strokeWidth={2} />} label="Notifications"
          right={<IOSToggle on={notifs} onChange={setNotifs} />} />
        <SetRow icon={<MessageSquare size={14} strokeWidth={2} />} label="Chat Appearance"
          value={EMOJI_PACKS.find(p => p.id === chatPrefs.emojiPack)?.name}
          chevron onClick={() => setPane('chat')} />
        <SetRow icon={<ShieldCheck size={14} strokeWidth={2} />} label="Default to Anonymous"
          right={<IOSToggle on={anonDefault} onChange={setAnonDefault} />} last />
      </SetGroup>

      {/* ── Account ── */}
      <SectionLabel>Account</SectionLabel>
      <SetGroup>
        <SetRow icon={<Compass size={14} strokeWidth={2} />} label="Discover Circles" chevron onClick={onNavigateToDiscovery} />
        <SetRow icon={<Lock size={14} strokeWidth={2} />} label="Password & Security" chevron onClick={() => setPane('password')} />
        <SetRow icon={<Smartphone size={14} strokeWidth={2} />} label="Active Sessions" chevron onClick={() => setPane('sessions')} />
        <SetRow icon={<ShieldCheck size={14} strokeWidth={2} />} label="Two-Factor Authentication" chevron onClick={() => setPane('2fa')} />
        <SetRow icon={<Briefcase size={14} strokeWidth={2} />} label="Partner Onboarding" chevron onClick={() => setPane('partner')} />
        <SetRow icon={<Ticket size={14} strokeWidth={2} />} label="My Bridge Cards" chevron onClick={() => setPane('bridge')} />
        <SetRow icon={<HelpCircle size={14} strokeWidth={2} />} label="Help Center" chevron onClick={() => setPane('help')} last />
      </SetGroup>

      {/* ── Sign Out ── */}
      <SetGroup style={{ marginTop: '0.5rem' }}>
        <SetRow icon={<LogOut size={14} strokeWidth={2} />} label="Sign Out"
          labelColor="var(--text-2)" onClick={() => supabase.auth.signOut()} last />
      </SetGroup>

      {/* ── Legal ── */}
      <SectionLabel>Legal</SectionLabel>
      <SetGroup>
        <SetRow icon={<FileText size={14} strokeWidth={2} />} label="Privacy Policy" chevron onClick={() => setPane('privacy')} />
        <SetRow icon={<Scale size={14} strokeWidth={2} />} label="Terms of Service" chevron onClick={() => setPane('terms')} />
        <SetRow icon={<Download size={14} strokeWidth={2} />} label="Export My Data" chevron onClick={handleExportData} last />
      </SetGroup>

      {/* ── Danger Zone ── */}
      <SectionLabel>Danger Zone</SectionLabel>
      <SetGroup>
        {showDeleteConfirm ? (
          <div style={{ padding: '1rem' }}>
            <p style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)', marginBottom: '0.35rem' }}>
              Delete your account?
            </p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: 1.55, marginBottom: '1rem' }}>
              This permanently deletes your profile, posts, and all data. It cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                style={{
                  flex: 1, padding: '0.55rem', borderRadius: 'var(--r-lg)',
                  border: '1px solid var(--sep-2)', background: 'transparent',
                  color: 'var(--text-2)', fontWeight: '500', cursor: 'pointer',
                  fontFamily: 'var(--font)', fontSize: '0.82rem',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                style={{
                  flex: 2, padding: '0.55rem', borderRadius: 'var(--r-lg)',
                  border: 'none', background: 'var(--red)',
                  color: '#fff', fontWeight: '600', cursor: deleting ? 'default' : 'pointer',
                  fontFamily: 'var(--font)', fontSize: '0.82rem',
                  opacity: deleting ? 0.6 : 1,
                }}
              >
                {deleting ? 'Deleting…' : 'Yes, delete my account'}
              </button>
            </div>
          </div>
        ) : (
          <SetRow
            icon={<Trash2 size={14} strokeWidth={2} />}
            label="Delete Account"
            labelColor="var(--red)"
            chevron
            onClick={() => setShowDeleteConfirm(true)}
            last
          />
        )}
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

const TwoFactorPane: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [status, setStatus] = useState<'loading' | 'disabled' | 'enrolling' | 'verifying' | 'enabled'>('loading')
  const [factorId, setFactorId] = useState<string | null>(null)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => {
      const active = data?.totp?.find(f => f.status === 'verified')
      if (active) { setFactorId(active.id); setStatus('enabled') }
      else setStatus('disabled')
    })
  }, [])

  const startEnroll = async () => {
    setWorking(true); setError(null)
    const { data, error: err } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
    if (err || !data) { setError(err?.message ?? 'Failed to start 2FA setup'); setWorking(false); return }
    setFactorId(data.id)
    setQrCode(data.totp.qr_code)
    setSecret(data.totp.secret)
    setStatus('verifying')
    setWorking(false)
  }

  const verifyEnroll = async () => {
    if (!factorId || code.length !== 6) return
    setWorking(true); setError(null)
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (err) { setError('Invalid code. Try again.'); setWorking(false); return }
    setStatus('enabled')
    setWorking(false)
  }

  const disable2FA = async () => {
    if (!factorId) return
    setWorking(true); setError(null)
    const { error: err } = await supabase.auth.mfa.unenroll({ factorId })
    if (err) { setError(err.message); setWorking(false); return }
    setFactorId(null); setStatus('disabled')
    setWorking(false)
  }

  const rowSt: React.CSSProperties = { padding: '1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }
  const btnSt = (danger?: boolean): React.CSSProperties => ({
    padding: '0.875rem 1rem', width: '100%', borderRadius: 'var(--r-lg)',
    background: 'none', border: `1px solid ${danger ? 'var(--red)' : 'var(--accent)'}`,
    color: danger ? 'var(--red)' : 'var(--accent)',
    cursor: working ? 'default' : 'pointer', opacity: working ? 0.5 : 1,
    fontFamily: 'var(--font)', fontWeight: '600', fontSize: '0.875rem',
    transition: 'opacity var(--t-fast)',
  })

  return (
    <SlidePane title="Two-Factor Authentication" onBack={onBack}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

        {status === 'loading' && <p style={{ fontSize: '0.85rem', color: 'var(--text-3)', textAlign: 'center' }}>Loading…</p>}

        {status === 'disabled' && <>
          <div style={rowSt}>
            <p style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)', marginBottom: '0.35rem' }}>2FA is off</p>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', lineHeight: 1.55, margin: 0 }}>
              Add a second layer of security. When enabled, you'll need your authenticator app (Google Authenticator, Authy) every time you sign in.
            </p>
          </div>
          <button style={btnSt()} disabled={working} onClick={startEnroll}>
            {working ? 'Setting up…' : 'Enable 2FA'}
          </button>
        </>}

        {status === 'verifying' && <>
          <div style={rowSt}>
            <p style={{ fontSize: '0.82rem', fontWeight: '600', color: 'var(--text-1)', marginBottom: '0.75rem' }}>Scan with your authenticator app</p>
            {qrCode && (
              <div style={{ textAlign: 'center', marginBottom: '0.75rem' }}
                dangerouslySetInnerHTML={{ __html: qrCode }} />
            )}
            <p style={{ fontSize: '0.72rem', color: 'var(--text-3)', textAlign: 'center', wordBreak: 'break-all', fontFamily: 'monospace' }}>
              Manual key: {secret}
            </p>
          </div>
          <input
            type="text" inputMode="numeric" maxLength={6}
            placeholder="Enter 6-digit code"
            value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
            style={{
              width: '100%', padding: '0.75rem 1rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'var(--bg-3)',
              color: 'var(--text-1)', fontSize: '1.25rem', textAlign: 'center',
              letterSpacing: '0.35em', fontFamily: 'monospace', outline: 'none',
            }}
          />
          <button style={btnSt()} disabled={working || code.length !== 6} onClick={verifyEnroll}>
            {working ? 'Verifying…' : 'Verify & Enable'}
          </button>
        </>}

        {status === 'enabled' && <>
          <div style={rowSt}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)' }}>2FA is active</span>
              <span style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', background: 'var(--accent)', color: 'var(--accent-fg)', borderRadius: 'var(--r-pill)', fontWeight: '600' }}>Enabled</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', marginTop: '0.4rem', margin: 0, lineHeight: 1.55 }}>
              Your account is protected with TOTP. You'll need your authenticator app at each sign-in.
            </p>
          </div>
          <button style={btnSt(true)} disabled={working} onClick={disable2FA}>
            {working ? 'Disabling…' : 'Disable 2FA'}
          </button>
        </>}

        {error && <p style={{ fontSize: '0.82rem', color: 'var(--red)', textAlign: 'center', fontWeight: '500' }}>{error}</p>}
      </div>
    </SlidePane>
  )
}

const SessionsPane: React.FC<{ user: any; onBack: () => void }> = ({ user, onBack }) => {
  const [signingOut, setSigningOut] = useState(false)
  const [done, setDone] = useState(false)
  const signedInAt = user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : '—'

  const handleSignOutAll = async () => {
    setSigningOut(true)
    await supabase.auth.signOut({ scope: 'global' })
    setDone(true)
    setSigningOut(false)
  }

  return (
    <SlidePane title="Active Sessions" onBack={onBack}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ padding: '1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.25rem' }}>
            <Smartphone size={14} strokeWidth={2} color="var(--accent)" />
            <span style={{ fontSize: '0.82rem', fontWeight: '600', color: 'var(--text-1)' }}>This Device</span>
            <span style={{ marginLeft: 'auto', fontSize: '0.72rem', padding: '0.2rem 0.5rem', background: 'var(--accent)', color: 'var(--accent-fg)', borderRadius: 'var(--r-pill)', fontWeight: '600' }}>Active</span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', margin: 0 }}>{user?.email}</p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: 0 }}>Last sign-in: {signedInAt}</p>
        </div>

        <div style={{ padding: '0.875rem 1rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-3)', margin: 0, lineHeight: 1.55 }}>
            Signing out from all devices will invalidate every active session, including this one. Use this if you suspect your account was accessed without permission.
          </p>
        </div>

        {done ? (
          <p style={{ fontSize: '0.85rem', color: 'var(--green)', textAlign: 'center', fontWeight: '500' }}>Signed out from all devices.</p>
        ) : (
          <button
            onClick={handleSignOutAll}
            disabled={signingOut}
            style={{
              padding: '0.875rem 1rem', width: '100%',
              background: 'none', border: '1px solid var(--red)',
              borderRadius: 'var(--r-lg)', color: 'var(--red)',
              cursor: signingOut ? 'default' : 'pointer',
              fontFamily: 'var(--font)', fontWeight: '600', fontSize: '0.875rem',
              opacity: signingOut ? 0.5 : 1, transition: 'opacity var(--t-fast)',
            }}
          >
            {signingOut ? 'Signing out…' : 'Sign Out From All Devices'}
          </button>
        )}
      </div>
    </SlidePane>
  )
}

const IOSToggle: React.FC<{ on: boolean; onChange: (v: boolean) => void }> = ({ on, onChange }) => (
  <button className="ios-toggle"
    style={{ background: on ? 'var(--accent)' : 'var(--bg-4)' }}
    onClick={e => { e.stopPropagation(); onChange(!on) }}
    aria-label="Toggle"
  >
    <div className="ios-toggle-knob" style={{ left: on ? 20 : 2 }} />
  </button>
)

const PackEmoji: React.FC<{ emoji: string; pack: EmojiPackId; size?: number }> = ({ emoji, pack, size = 24 }) => {
  const src = emojiToPackAssetUrl(emoji, pack)
  if (!src) return <span className="native-emoji" style={{ fontSize: size, lineHeight: 1 }}>{emoji}</span>
  return <img src={src} alt={emoji} draggable={false} style={{ width: size, height: size, display: 'inline-block', objectFit: 'contain' }} />
}

const ChatAppearancePane: React.FC<{
  prefs: GlobalChatPrefs
  onChange: (next: Partial<GlobalChatPrefs>) => void
  onBack: () => void
}> = ({ prefs, onChange, onBack }) => {
  const theme = CHAT_THEMES.find(t => t.id === prefs.theme) ?? CHAT_THEMES[0]
  const incoming = INCOMING_COLORS.find(c => c.id === prefs.inColor) ?? INCOMING_COLORS[0]
  const outBg = prefs.outGradientEnd ? `linear-gradient(135deg, ${theme.out}, ${prefs.outGradientEnd})` : theme.out
  const tint = prefs.tintOpacity > 0
    ? prefs.tintMode === 'dark'
      ? `rgba(0,0,0,${(prefs.tintOpacity / 100).toFixed(2)})`
      : `rgba(255,255,255,${(prefs.tintOpacity / 100).toFixed(2)})`
    : 'transparent'

  return (
    <SlidePane title="Chat Appearance" onBack={onBack}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ position: 'relative', overflow: 'hidden', border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)', background: 'linear-gradient(135deg, var(--bg-1), var(--bg-3))', minHeight: 146 }}>
          <div style={{ position: 'absolute', inset: 0, background: tint }} />
          <div style={{ position: 'relative', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div style={{ alignSelf: 'flex-start', background: incoming.bg, color: incoming.fg, borderRadius: prefs.bubbleShape === 'sharp' ? 8 : prefs.bubbleShape === 'pill' ? 999 : '16px 16px 16px 4px', padding: '0.5rem 0.75rem', fontSize: prefs.fontSize === 'xl' ? '1.05rem' : prefs.fontSize === 'lg' ? '0.98rem' : prefs.fontSize === 'sm' ? '0.78rem' : '0.88rem' }}>
              Hey <TelegramEmoji emoji="👋" size={18} /> how's chat looking?
            </div>
            <div style={{ alignSelf: 'flex-end', background: outBg, color: '#fff', borderRadius: prefs.bubbleShape === 'sharp' ? 8 : prefs.bubbleShape === 'pill' ? 999 : '16px 16px 4px 16px', padding: '0.5rem 0.75rem', fontSize: prefs.fontSize === 'xl' ? '1.05rem' : prefs.fontSize === 'lg' ? '0.98rem' : prefs.fontSize === 'sm' ? '0.78rem' : '0.88rem' }}>
              Modern enough <TelegramEmoji emoji="😂" size={18} />
            </div>
          </div>
        </div>

        <SectionLabel>Emoji Pack</SectionLabel>
        <SetGroup>
          {EMOJI_PACKS.map((pack, idx) => (
            <SetRow
              key={pack.id}
              icon={<Smile size={14} />}
              label={pack.name}
              value={pack.note}
              last={idx === EMOJI_PACKS.length - 1}
              onClick={() => onChange({ emojiPack: pack.id })}
              right={
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  {['😂', '❤️', '😡'].map(e => <PackEmoji key={e} emoji={e} pack={pack.id} size={20} />)}
                  {prefs.emojiPack === pack.id && <Check size={14} color="var(--green)" />}
                </div>
              }
            />
          ))}
        </SetGroup>

        <SectionLabel>Theme</SectionLabel>
        <SetGroup>
          <div style={{ padding: '0.9rem', display: 'flex', gap: '0.65rem', overflowX: 'auto' }}>
            {CHAT_THEMES.map(t => (
              <button key={t.id} onClick={() => onChange({ theme: t.id })} style={{ width: 46, height: 46, borderRadius: '50%', border: prefs.theme === t.id ? '3px solid var(--text-1)' : '2px solid var(--sep-2)', background: t.preview, cursor: 'pointer', flexShrink: 0 }} aria-label={t.name} />
            ))}
          </div>
        </SetGroup>

        <SectionLabel>Bubbles</SectionLabel>
        <SetGroup>
          <div style={{ padding: '0.9rem', display: 'grid', gap: '0.8rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem' }}>
              {(['round', 'sharp', 'pill', 'tail'] as const).map(shape => (
                <button key={shape} onClick={() => onChange({ bubbleShape: shape })} style={{ height: 42, borderRadius: 10, border: prefs.bubbleShape === shape ? '1px solid var(--accent)' : '1px solid var(--sep-2)', background: prefs.bubbleShape === shape ? 'var(--accent-2)' : 'var(--bg-3)', color: 'var(--text-1)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize' }}>{shape}</button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {INCOMING_COLORS.map(c => <button key={c.id || 'default'} onClick={() => onChange({ inColor: c.id })} style={{ width: 32, height: 32, borderRadius: '50%', border: prefs.inColor === c.id ? '3px solid var(--text-1)' : '2px solid var(--sep-2)', background: c.preview, cursor: 'pointer' }} aria-label={c.id || 'Default'} />)}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {GRADIENT_ENDS.map(g => <button key={g || 'solid'} onClick={() => onChange({ outGradientEnd: g })} style={{ width: 32, height: 32, borderRadius: '50%', border: prefs.outGradientEnd === g ? '3px solid var(--text-1)' : '2px solid var(--sep-2)', background: g ? `linear-gradient(135deg, ${theme.out}, ${g})` : theme.out, cursor: 'pointer' }} aria-label={g || 'Solid'} />)}
            </div>
          </div>
        </SetGroup>

        <SectionLabel>Reading</SectionLabel>
        <SetGroup>
          <div style={{ padding: '0.9rem', display: 'grid', gap: '0.7rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem' }}>
              {(['sm', 'md', 'lg', 'xl'] as const).map(size => <button key={size} onClick={() => onChange({ fontSize: size })} style={{ height: 38, borderRadius: 10, border: prefs.fontSize === size ? '1px solid var(--accent)' : '1px solid var(--sep-2)', background: prefs.fontSize === size ? 'var(--accent-2)' : 'var(--bg-3)', color: 'var(--text-1)', cursor: 'pointer', fontWeight: 800 }}>{size.toUpperCase()}</button>)}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.45rem' }}>
              {(['always', 'tap', 'hide'] as const).map(mode => <button key={mode} onClick={() => onChange({ timestampMode: mode })} style={{ height: 38, borderRadius: 10, border: prefs.timestampMode === mode ? '1px solid var(--accent)' : '1px solid var(--sep-2)', background: prefs.timestampMode === mode ? 'var(--accent-2)' : 'var(--bg-3)', color: 'var(--text-1)', cursor: 'pointer', fontWeight: 700, textTransform: 'capitalize' }}>{mode}</button>)}
            </div>
          </div>
        </SetGroup>

        <SectionLabel>Effects</SectionLabel>
        <SetGroup>
          <div style={{ padding: '0.9rem', display: 'grid', gap: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              {SKIN_TONE_MODS.map(tone => (
                <button key={tone || 'default'} onClick={() => onChange({ reactionSkinTone: tone })} style={{ width: 34, height: 34, borderRadius: '50%', border: prefs.reactionSkinTone === tone ? '3px solid var(--text-1)' : '2px solid var(--sep-2)', background: tone ? 'var(--bg-3)' : 'linear-gradient(135deg,#FFDBB4,#C68642,#4A2912)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-label="Reaction skin tone">
                  {tone && <TelegramEmoji emoji={`👍${tone}`} size={21} />}
                </button>
              ))}
            </div>
            <SetRow icon={<User size={14} />} label="Alias vibe color" right={<IOSToggle on={prefs.vibeMode} onChange={v => onChange({ vibeMode: v })} />} last />
          </div>
        </SetGroup>

        <button onClick={() => onChange(DEFAULT_GLOBAL_CHAT_PREFS)} style={{ padding: '0.75rem 1rem', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)', background: 'transparent', color: 'var(--text-2)', fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font)' }}>
          Reset chat appearance
        </button>
      </div>
    </SlidePane>
  )
}

export default SettingsPage

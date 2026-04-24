import './styles/kindred.css'
import KindredLayout from './components/layout/KindredLayout'
import AuthTest from './pages/AuthTest'
import PostDraft from './components/social/PostDraft'
import PostList from './components/social/PostList'
import ReservationModal from './components/shared/ReservationModal'
import OnboardingBanner from './components/shared/OnboardingBanner'
import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect, lazy, Suspense } from 'react'
import { useAuth } from './context/AuthContext'
import { appEvents } from './events'
import { parseDeepLink } from './lib/deepLink'
import { Globe, ArrowRight, Shield, Zap } from 'lucide-react'

const CommunityDiscovery = lazy(() => import('./components/discovery/CommunityDiscovery'))
const CafeDiscovery = lazy(() => import('./components/discovery/CafeDiscovery'))
const ProfileView = lazy(() => import('./pages/ProfileView'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const BusinessDashboard = lazy(() => import('./components/business/BusinessDashboard'))
const ChatPage = lazy(() => import('./pages/ChatPage'))

type ViewType = 'discovery' | 'global' | 'communal' | 'profile' | 'cafes' | 'settings' | 'business' | 'chats';

function App() {
  const { user, loading } = useAuth()
  const [activeView, setActiveView] = useState<ViewType>('discovery')
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null)
  const [targetConversationId, setTargetConversationId] = useState<string | null>(null)
  const [isFirstPostMode, setIsFirstPostMode] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [selectedCafe, setSelectedCafe] = useState<any>(null)
  const [hasPosted, setHasPosted] = useState(() => !!localStorage.getItem('cx:has-posted'))

  useEffect(() => {
    if (!user) {
      setSelectedCampusId(null)
      setActiveView('discovery')
      setIsFirstPostMode(false)
      setShowAuth(false)
      setSelectedCafe(null)
      return
    }
    // Deep link takes precedence over smart default
    const deepLink = parseDeepLink(window.location.href)
    if (deepLink) {
      if (deepLink.view === 'communal') handleViewChange('communal', deepLink.campusId)
      else if (deepLink.view === 'chats') handleViewChange('chats', undefined, false, { conversationId: deepLink.conversationId })
      else handleViewChange(deepLink.view)
      window.history.replaceState(null, '', window.location.pathname)
      return
    }
    // Smart default: restore last campus on login
    const lastCampus = localStorage.getItem('cx:last-campus')
    if (lastCampus) handleViewChange('communal', lastCampus)
  }, [user])

  useEffect(() => {
    return appEvents.on('post:optimistic', () => {
      if (!hasPosted) {
        localStorage.setItem('cx:has-posted', '1')
        setHasPosted(true)
      }
    })
  }, [hasPosted])

  const handleViewChange = (view: string, communityId?: string, isNew?: boolean, data?: any) => {
    setActiveView(view as ViewType)
    setIsFirstPostMode(!!isNew)
    if (view === 'chats' && data?.conversationId) {
      setTargetConversationId(data.conversationId)
    } else if (view !== 'chats') {
      setTargetConversationId(null)
    }
    if (communityId) {
      setSelectedCampusId(communityId)
      localStorage.setItem('cx:last-campus', communityId)
    } else if (view !== 'communal') {
      setSelectedCampusId(null)
    }
  }

  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div className="loading-spinner" />
    </div>
  )

  /* ── Landing ── */
  if (!user && !showAuth) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text-1)', overflow: 'hidden' }}>

        {/* Nav */}
        <nav style={{
          position: 'sticky', top: 0, zIndex: 90,
          background: 'var(--glass-nav)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          borderBottom: '1px solid var(--glass-border)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '0 2rem', height: 52,
        }}>
          <span style={{ fontSize: '1rem', fontWeight: '700', letterSpacing: 'var(--tracking-tighter)' }}>
            CROSSOULS
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={() => setShowAuth(true)} style={{
              background: 'transparent', color: 'var(--text-2)',
              border: '1px solid var(--sep-2)', padding: '0.4rem 1rem',
              borderRadius: 'var(--r-pill)', fontFamily: 'var(--font)',
              fontWeight: '500', fontSize: '0.875rem', cursor: 'pointer',
              letterSpacing: 'var(--tracking)', transition: 'border-color var(--t-fast), color var(--t-fast)',
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--sep)'; e.currentTarget.style.color = 'var(--text-1)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--sep-2)'; e.currentTarget.style.color = 'var(--text-2)' }}
            >
              Log In
            </button>
            <button onClick={() => setShowAuth(true)} style={{
              background: 'var(--accent)', color: 'var(--accent-fg)',
              border: 'none', padding: '0.4rem 1rem',
              borderRadius: 'var(--r-pill)', fontFamily: 'var(--font)',
              fontWeight: '600', fontSize: '0.875rem', cursor: 'pointer',
              letterSpacing: 'var(--tracking)', transition: 'opacity var(--t-fast)',
            }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              Join
            </button>
          </div>
        </nav>

        {/* Hero */}
        <main style={{ maxWidth: 960, margin: '0 auto', padding: '6rem 2rem 4rem', textAlign: 'center' }}>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
          >
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
              padding: '0.35rem 0.85rem',
              background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
              borderRadius: 'var(--r-pill)',
              fontSize: '0.75rem', fontWeight: '600',
              color: 'var(--text-2)', marginBottom: '2rem',
              letterSpacing: '0.04em',
            }}>
              THE STUDENT RESONANCE ENGINE
            </div>

            <h1 style={{
              fontSize: 'clamp(2.5rem, 7vw, 4.5rem)',
              fontWeight: '700',
              lineHeight: '1.05',
              letterSpacing: 'var(--tracking-tighter)',
              color: 'var(--text-1)',
              marginBottom: '1.5rem',
            }}>
              Where student minds<br />find resonance.
            </h1>

            <p style={{
              fontSize: 'clamp(1rem, 2vw, 1.15rem)',
              color: 'var(--text-2)',
              maxWidth: 560, margin: '0 auto 3rem',
              lineHeight: '1.65', fontWeight: '400',
            }}>
              The official digital home for university circles. Pioneer your community, bridge the digital gap, and find your kindred spirit.
            </p>

            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowAuth(true)}
              style={{
                padding: '0.9rem 2.5rem',
                background: 'var(--accent)', color: 'var(--accent-fg)',
                border: 'none', borderRadius: 'var(--r-pill)',
                fontSize: '1rem', cursor: 'pointer',
                fontFamily: 'var(--font)', fontWeight: '600',
                letterSpacing: 'var(--tracking)',
                display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                boxShadow: 'var(--shadow)',
                transition: 'opacity var(--t-fast)',
              }}
              onMouseEnter={e => (e.currentTarget as HTMLButtonElement).style.opacity = '0.88'}
              onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.opacity = '1'}
            >
              Join the Circle <ArrowRight size={18} strokeWidth={2} />
            </motion.button>
          </motion.div>

          {/* Feature Cards */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18, ease: [0.4, 0, 0.2, 1] }}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '1rem', marginTop: '5rem', textAlign: 'left',
            }}
          >
            <LandingFeature icon={<Shield size={18} strokeWidth={2} />} title="Pioneer Privately" desc="Launch your university circle with full anonymity control. Lead without being exposed." />
            <LandingFeature icon={<Zap size={18} strokeWidth={2} />} title="Real Resonance" desc="A dual-feed system that separates your local campus pulse from the global frequency." />
            <LandingFeature icon={<Globe size={18} strokeWidth={2} />} title="Infinite Depth" desc="Tree-style threaded conversations designed for deep, meaningful student discourse." />
          </motion.div>
        </main>

        <footer style={{ padding: '3rem 2rem', textAlign: 'center', borderTop: '1px solid var(--sep-2)' }}>
          <p style={{ color: 'var(--text-3)', fontSize: '0.8rem', letterSpacing: '0.04em' }}>
            © 2026 CROSSOULS
          </p>
        </footer>
      </div>
    )
  }

  /* ── Auth ── */
  if (!user && showAuth) {
    return (
      <div style={{
        minHeight: '100vh', background: 'var(--bg)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', padding: '2rem 1rem'
      }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
          style={{ width: '100%', maxWidth: 400 }}
        >
          <button
            onClick={() => setShowAuth(false)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-2)', fontSize: '0.875rem',
              fontFamily: 'var(--font)', letterSpacing: 'var(--tracking)',
              marginBottom: '2rem', display: 'flex', alignItems: 'center',
              gap: '0.3rem', transition: 'color var(--t-fast)',
            }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-2)'}
          >
            ← Back
          </button>
          <AuthTest />
        </motion.div>
      </div>
    )
  }

  /* ── App Shell ── */
  return (
    <KindredLayout
      activeView={activeView === 'communal' ? 'circle' : activeView}
      onViewChange={handleViewChange}
      activeCommunityId={selectedCampusId}
    >
      <OnboardingBanner
        currentView={activeView}
        onNavigate={(view) => handleViewChange(view)}
        hasJoinedCampus={!!selectedCampusId}
        hasPosted={hasPosted}
      />
      <Suspense fallback={<div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="loading-spinner" /></div>}>
      <AnimatePresence mode="wait">
        {activeView === 'discovery' && (
          <motion.div key="discovery" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <CommunityDiscovery onSelect={(id, isNew) => handleViewChange('communal', id, isNew)} onSkipToGlobal={() => handleViewChange('global')} />
          </motion.div>
        )}

        {activeView === 'global' && (
          <motion.div key="global" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div style={{ marginBottom: '1rem' }}>
              <div style={{
                padding: '0.75rem 1rem', background: 'var(--bg-2)',
                border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)',
                marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem'
              }}>
                <div style={{ width: 28, height: 28, background: 'var(--bg-3)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Globe size={14} strokeWidth={2} color="var(--text-2)" />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: '0.875rem', fontWeight: '600', color: 'var(--text-1)' }}>Global Feed</p>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-3)' }}>Thoughts from every community.</p>
                </div>
              </div>
              <PostDraft campusId="global" onPostCreated={() => {}} />
            </div>
            <PostList campusId="" onNavigate={(view, data) => handleViewChange(view, undefined, false, data)} />
          </motion.div>
        )}

        {activeView === 'communal' && selectedCampusId && (
          <motion.div key={`circle-${selectedCampusId}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div style={{ marginBottom: '0.75rem' }}>
              {isFirstPostMode && (
                <div style={{
                  padding: '0.75rem 1rem', background: 'var(--bg-2)',
                  border: '1px solid var(--sep-2)', borderRadius: 'var(--r-lg)',
                  marginBottom: '0.75rem', color: 'var(--text-2)',
                  fontSize: '0.875rem', fontWeight: '500', textAlign: 'center'
                }}>
                  You pioneered this circle. Be the first to pulse a thought.
                </div>
              )}
              <PostDraft campusId={selectedCampusId} onPostCreated={() => setIsFirstPostMode(false)} initialExpanded={isFirstPostMode} />
            </div>
            <PostList campusId={selectedCampusId} onNavigate={(view, data) => handleViewChange(view, undefined, false, data)} />
          </motion.div>
        )}

        {activeView === 'cafes' && (
          <motion.div key="cafes" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <CafeDiscovery campusId={selectedCampusId} onReserve={(cafe) => setSelectedCafe(cafe)} />
          </motion.div>
        )}

        {activeView === 'profile' && (
          <motion.div key="profile" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <ProfileView onNavigateToSettings={() => handleViewChange('settings')} />
          </motion.div>
        )}

        {activeView === 'settings' && (
          <motion.div key="settings" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <SettingsPage onNavigateToBusiness={() => handleViewChange('business')} />
          </motion.div>
        )}

        {activeView === 'business' && (
          <motion.div key="business" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <BusinessDashboard />
          </motion.div>
        )}

        {activeView === 'chats' && (
          <motion.div key="chats" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} style={{ height: '100%' }} transition={{ duration: 0.2 }}>
            <ChatPage initialConversationId={targetConversationId || undefined} />
          </motion.div>
        )}
      </AnimatePresence>
      </Suspense>

      {selectedCafe && (
        <ReservationModal
          cafe={selectedCafe}
          onClose={() => setSelectedCafe(null)}
          onSuccess={() => { setSelectedCafe(null); setActiveView('profile') }}
        />
      )}
    </KindredLayout>
  )
}

function LandingFeature({ icon, title, desc }: { icon: any; title: string; desc: string }) {
  return (
    <div style={{
      padding: '1.5rem',
      background: 'var(--bg-2)', borderRadius: 'var(--r-lg)',
      border: '1px solid var(--sep-2)',
      transition: 'border-color var(--t-fast)',
    }}
      onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--sep)'}
      onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--sep-2)'}
    >
      <div style={{ marginBottom: '0.75rem', color: 'var(--text-2)' }}>{icon}</div>
      <h3 style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-1)', letterSpacing: 'var(--tracking)' }}>{title}</h3>
      <p style={{ color: 'var(--text-3)', fontSize: '0.85rem', lineHeight: '1.6', fontWeight: '400' }}>{desc}</p>
    </div>
  )
}

export default App

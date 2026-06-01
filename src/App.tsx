import './styles/kindred.css'
import KindredLayout from './components/layout/KindredLayout'
import AuthForm from './pages/AuthTest'
import PostDraft from './components/social/PostDraft'
import PostList from './components/social/PostList'
import BulletinBoard from './components/social/BulletinBoard'
import ReservationModal from './components/shared/ReservationModal'
import OnboardingBanner from './components/shared/OnboardingBanner'
import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect, lazy, Suspense, useRef } from 'react'
import { useAuth } from './context/AuthContext'
import { appEvents } from './events'
import { parseDeepLink } from './lib/deepLink'
import { consumePendingPushNav } from './lib/pushNotifications'
import { ArrowRight, Shield, Zap, Coffee, MessageSquare, Users, GraduationCap, MapPin } from 'lucide-react'
import heroImage from './assets/hero.png'
import EmojiEffectsOverlay from './components/shared/EmojiEffectsOverlay'
import WelcomeModal from './components/shared/WelcomeModal'
import { useElevenEleven, useTimeOfDay } from './hooks/useEasterEggs'
import { useAndroidBackHandler } from './hooks/useAndroidBackHandler'
import { useToast } from './components/shared/Toast'
import { useDial } from './context/DialContext'
import UserSearch from './components/social/UserSearch'
import FeedMenu from './components/layout/FeedMenu'
import RatingPromptModal from './components/cafes/RatingPromptModal'
import { useRedemptionWatcher } from './hooks/useRedemptionWatcher'

const CommunityDiscovery = lazy(() => import('./components/discovery/CommunityDiscovery'))
const CafeDiscovery = lazy(() => import('./components/discovery/CafeDiscovery'))
const ProfileView = lazy(() => import('./pages/ProfileView'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const BusinessDashboard = lazy(() => import('./components/business/BusinessDashboard'))
const CafeOwnerApp = lazy(() => import('./components/cafe-app/CafeOwnerApp'))
const ChatPage = lazy(() => import('./pages/ChatPage'))
const WhisperView = lazy(() => import('./components/whisper/WhisperView'))
const PulseFeed = lazy(() => import('./components/social/PulseFeed'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))

type ViewType = 'discovery' | 'global' | 'communal' | 'profile' | 'cafes' | 'settings' | 'business' | 'chats' | 'circles' | 'notifications';

function App() {
  const { user, loading, profile } = useAuth()
  const [appMode, setAppMode] = useState<'social' | 'cafe'>(() => localStorage.getItem('cx-app-mode') === 'cafe' ? 'cafe' : 'social')
  const enterCafe = () => { setAppMode('cafe'); localStorage.setItem('cx-app-mode', 'cafe') }
  const exitCafe = () => { setAppMode('social'); localStorage.setItem('cx-app-mode', 'social') }
  useElevenEleven()
  useTimeOfDay()
  const { showToast } = useToast()
  useAndroidBackHandler(showToast)
  const { frequency } = useDial()
  // Watches own coupons table for is_redeemed flips → prompts star rating
  const { target: ratingCafe, dismiss: dismissRating } = useRedemptionWatcher(user?.id)
  const [activeView, setActiveView] = useState<ViewType>('global')
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null)
  const [targetConversationId, setTargetConversationId] = useState<string | null>(null)
  const [viewedProfileUserId, setViewedProfileUserId] = useState<string | null>(null)
  const [targetCircleId, setTargetCircleId] = useState<string | null>(null)
  const [isFirstPostMode, setIsFirstPostMode] = useState(false)
  const [circleTab, setCircleTab] = useState<'feed' | 'board'>('feed')
  const [feedTab, setFeedTab] = useState<'feed' | 'confessions'>('feed')
  const [showSearch, setShowSearch] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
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
    // 1. Cold-start from a notification tap (highest priority — set before app booted)
    const pendingNav = consumePendingPushNav()
    if (pendingNav) {
      if (pendingNav.view === 'chats') {
        handleViewChange('chats', undefined, false, { conversationId: pendingNav.conversationId })
      } else {
        handleViewChange(pendingNav.view)
      }
      return
    }
    // 2. Deep link from URL (browser/PWA share, custom scheme on Android)
    const deepLink = parseDeepLink(window.location.href)
    if (deepLink) {
      if (deepLink.view === 'communal') handleViewChange('communal', deepLink.campusId)
      else if (deepLink.view === 'chats') handleViewChange('chats', undefined, false, { conversationId: deepLink.conversationId })
      else handleViewChange(deepLink.view)
      window.history.replaceState(null, '', window.location.pathname)
      return
    }
    // 3. Smart default: restore last campus on login
    const lastCampus = localStorage.getItem('cx:last-campus')
    if (lastCampus) handleViewChange('communal', lastCampus)
    else handleViewChange('global')
  }, [user])

  // ── In-session push taps (app already running) ──
  useEffect(() => {
    if (!user) return
    return appEvents.on('nav:push', (target: { view: string; conversationId?: string }) => {
      if (target.view === 'chats') {
        handleViewChange('chats', undefined, false, { conversationId: target.conversationId })
      } else {
        handleViewChange(target.view)
      }
    })
  }, [user])

  useEffect(() => {
    return appEvents.on('post:optimistic', () => {
      if (!hasPosted) {
        localStorage.setItem('cx:has-posted', '1')
        setHasPosted(true)
      }
    })
  }, [hasPosted])

  // ── History-backed navigation ──
  const lastPushedRef = useRef<string>('')

  const handleViewChange = (view: string, communityId?: string, isNew?: boolean, data?: any) => {
    setShowMenu(false)
    setActiveView(view as ViewType)
    setIsFirstPostMode(!!isNew)
    if (view === 'chats' && data?.conversationId) {
      setTargetConversationId(data.conversationId)
    } else if (view !== 'chats') {
      setTargetConversationId(null)
    }
    if (view === 'profile') {
      setViewedProfileUserId(data?.userId ?? null)
    } else {
      setViewedProfileUserId(null)
    }
    if (view === 'circles' && data?.circleId) {
      setTargetCircleId(data.circleId)
    } else {
      setTargetCircleId(null)
    }
    if (communityId) {
      setSelectedCampusId(communityId)
      localStorage.setItem('cx:last-campus', communityId)
    } else if (view !== 'communal') {
      setSelectedCampusId(null)
    }

    // Push to browser history (guard against duplicate pushes)
    const stateKey = `${view}:${communityId || ''}:${data?.conversationId || ''}:${data?.userId || ''}`
    if (lastPushedRef.current !== stateKey) {
      // When jumping directly into a conversation (push notification, deep link),
      // insert a chat-list entry first so back-press returns to inbox, not home.
      if (view === 'chats' && data?.conversationId && lastPushedRef.current !== 'chats::') {
        window.history.pushState({ view: 'chats', communityId: null, conversationId: null }, '', '#chats')
      }
      lastPushedRef.current = stateKey
      window.history.pushState(
        { view, communityId: communityId || null, conversationId: data?.conversationId || null, userId: data?.userId || null },
        '',
        `#${view}`
      )
    }
  }

  // Set initial history state
  useEffect(() => {
    window.history.replaceState({ view: activeView, communityId: selectedCampusId }, '', `#${activeView}`)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Listen for Android/browser back button
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = e.state
      if (!state?.view) {
        // At root — let browser handle (will exit app)
        return
      }
      // Restore navigation state without pushing again
      const view = state.view as ViewType
      lastPushedRef.current = `${view}:${state.communityId || ''}:${state.conversationId || ''}:${state.userId || ''}`
      setActiveView(view)
      setIsFirstPostMode(false)
      if (state.communityId) {
        setSelectedCampusId(state.communityId)
      } else if (view !== 'communal') {
        setSelectedCampusId(null)
      }
      setTargetConversationId(view === 'chats' && state.conversationId ? state.conversationId : null)
      setViewedProfileUserId(view === 'profile' && state.userId ? state.userId : null)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  if (loading) return (
    <div style={{ height: 'calc(var(--vh, 1vh) * 100)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div className="loading-spinner" />
    </div>
  )

  /* ── Landing ── */
  if (!user && !showAuth) {
    return (
      <div style={{ minHeight: 'calc(var(--vh, 1vh) * 100)', background: 'var(--bg)', color: 'var(--text-1)', overflow: 'hidden', paddingTop: 'env(safe-area-inset-top)' }}>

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
            CROSSOUL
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
        <main>
          <section style={{
            minHeight: 'calc((var(--vh, 1vh) * 100) - 52px)',
            display: 'flex',
            alignItems: 'center',
            position: 'relative',
            overflow: 'hidden',
            backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.58) 42%, rgba(0,0,0,0.18) 100%), url(${heroImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}>
            <div className="landing-hero-grid" style={{ maxWidth: 1180, margin: '0 auto', width: '100%', padding: '4rem 2rem 5rem', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(280px, 420px)', gap: '2rem', alignItems: 'center' }}>
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
              >
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
                  padding: '0.38rem 0.85rem',
                  background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)',
                  borderRadius: 'var(--r-pill)',
                  fontSize: '0.74rem', fontWeight: '700',
                  color: 'rgba(255,255,255,0.82)', marginBottom: '1.4rem',
                  letterSpacing: '0.04em', backdropFilter: 'blur(12px)',
                }}>
                  <GraduationCap size={14} strokeWidth={2} /> CAMPUS TO CAFE SOCIAL NETWORK
                </div>

                <h1 style={{
                  fontSize: 'clamp(2.8rem, 8vw, 5.8rem)',
                  fontWeight: '800',
                  lineHeight: '0.98',
                  letterSpacing: 'var(--tracking-tighter)',
                  color: '#fff',
                  marginBottom: '1.35rem',
                  maxWidth: 760,
                }}>
                  CROSSOUL
                </h1>

                <p style={{
                  fontSize: 'clamp(1rem, 2vw, 1.2rem)',
                  color: 'rgba(255,255,255,0.78)',
                  maxWidth: 600,
                  lineHeight: '1.65', fontWeight: '450',
                  marginBottom: '2rem',
                }}>
                  A campus-first social app where anonymous thoughts, resonant matches, and local cafe meetups become one guided student loop.
                </p>

                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setShowAuth(true)}
                    style={{
                      minHeight: 48,
                      padding: '0 1.45rem',
                      background: '#fff', color: '#000',
                      border: 'none', borderRadius: 'var(--r-pill)',
                      fontSize: '0.95rem', cursor: 'pointer',
                      fontFamily: 'var(--font)', fontWeight: '750',
                      letterSpacing: 'var(--tracking)',
                      display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                      boxShadow: '0 14px 40px rgba(0,0,0,0.28)',
                    }}
                  >
                    Join your circle <ArrowRight size={18} strokeWidth={2} />
                  </motion.button>
                  <button
                    onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                    style={{
                      minHeight: 48,
                      padding: '0 1.2rem',
                      borderRadius: 'var(--r-pill)',
                      border: '1px solid rgba(255,255,255,0.22)',
                      background: 'rgba(255,255,255,0.08)',
                      color: '#fff',
                      cursor: 'pointer',
                      fontFamily: 'var(--font)',
                      fontWeight: '650',
                      backdropFilter: 'blur(12px)',
                    }}
                  >
                    See how it works
                  </button>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 30, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.16, ease: [0.4, 0, 0.2, 1] }}
                className="hero-preview-phone"
                style={{ justifySelf: 'center', padding: '1rem', color: '#fff' }}
              >
                <ProductPreview />
              </motion.div>
            </div>
          </section>

          <section id="features" style={{ maxWidth: 1060, margin: '0 auto', padding: '3.5rem 2rem 4rem', textAlign: 'left' }}>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
          >
            <p style={{ fontSize: '0.72rem', fontWeight: '750', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.7rem' }}>
              Product loop
            </p>
            <h2 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: '800', lineHeight: 1.1, color: 'var(--text-1)', marginBottom: '0.75rem' }}>
              Designed to move students from thought to meetup.
            </h2>
            <p style={{ color: 'var(--text-2)', maxWidth: 650, lineHeight: 1.65, fontSize: '1rem' }}>
              The app should not feel like another infinite feed. Every surface now points toward a simple path: find a campus circle, share safely, connect intentionally, and meet somewhere real.
            </p>
          </motion.div>

          {/* Feature Cards */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18, ease: [0.4, 0, 0.2, 1] }}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '1rem', marginTop: '2rem', textAlign: 'left',
            }}
          >
            <LandingFeature icon={<Shield size={18} strokeWidth={2} />} title="Safe campus identity" desc="Verified profiles can still post with an alias, giving students room to be honest without losing trust." />
            <LandingFeature icon={<Zap size={18} strokeWidth={2} />} title="Resonance prompts" desc="Polls, capsules, confessions, and matching prompts create more ways to start than a blank box." />
            <LandingFeature icon={<Coffee size={18} strokeWidth={2} />} title="Cafe bridge" desc="Reservations, check-ins, and rewards make the physical meetup feel like part of the product, not an afterthought." />
          </motion.div>
          </section>
        </main>

        <footer style={{ padding: '3rem 2rem', textAlign: 'center', borderTop: '1px solid var(--sep-2)' }}>
          <p style={{ color: 'var(--text-3)', fontSize: '0.8rem', letterSpacing: '0.04em' }}>
            © 2026 CROSSOUL
          </p>
        </footer>
      </div>
    )
  }

  /* ── Auth ── */
  if (!user && showAuth) {
    return (
      <div style={{
        minHeight: 'calc(var(--vh, 1vh) * 100)', background: 'var(--bg)',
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
          <AuthForm />
        </motion.div>
      </div>
    )
  }

  /* ── Cafe Owner app (parallel shell for partners) ── */
  if (appMode === 'cafe' && profile?.role === 'partner') {
    return (
      <Suspense fallback={<div style={{ height: '100svh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="loading-spinner" /></div>}>
        <CafeOwnerApp onExit={exitCafe} />
      </Suspense>
    )
  }

  /* ── App Shell ── */
  return (
    <>
    <EmojiEffectsOverlay />
    <WelcomeModal onFindCircle={() => handleViewChange('discovery')} />
    {ratingCafe && <RatingPromptModal cafe={ratingCafe} onClose={dismissRating} />}
    <KindredLayout
      activeView={activeView === 'communal' ? 'circle' : activeView}
      onViewChange={handleViewChange}
      activeCommunityId={selectedCampusId}
      onSearchOpen={activeView === 'global' ? () => setShowSearch(true) : undefined}
      onMenuOpen={() => setShowMenu(true)}
      onEnterCafe={enterCafe}
    >
      {['global', 'communal', 'discovery', 'pulse', 'whisper', 'cafes'].includes(activeView) && (
        <OnboardingBanner
          currentView={activeView}
          onNavigate={(view) => handleViewChange(view)}
          hasJoinedCampus={!!selectedCampusId}
          hasPosted={hasPosted}
        />
      )}
      <Suspense fallback={<div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="loading-spinner" /></div>}>
      <AnimatePresence mode="wait">
        {activeView === 'discovery' && (
          <motion.div key="discovery" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            {/* ResonanceMatching ("Resonant Souls") hidden for now */}
            <CommunityDiscovery onSelect={(id, isNew) => handleViewChange('communal', id, isNew)} onSkipToGlobal={() => handleViewChange('global')} />
          </motion.div>
        )}

        {/* Whisper → Close Circles */}
        {activeView === 'global' && frequency === 'whisper' && (
          <motion.div key="global-whisper" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} style={{ minHeight: '100%' }}>
            <WhisperView onNavigate={(view, data) => handleViewChange(view, undefined, false, data)} />
          </motion.div>
        )}

        {/* Pulse → Campus community feed(s) */}
        {activeView === 'global' && frequency === 'pulse' && (
          <motion.div key="global-pulse" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} style={{ minHeight: '100%' }}>
            <PulseFeed onNavigate={(view, data) => handleViewChange(view, undefined, false, data)} />
          </motion.div>
        )}

        {/* Storm / everything else → Global feed with confessions tab */}
        {activeView === 'global' && frequency !== 'whisper' && frequency !== 'pulse' && (
          <motion.div
            key="global"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            data-feed-root
            style={{ background: 'var(--dial-bg-tint, transparent)', minHeight: '100%' }}
          >
            {/* Feed / Confessions tabs */}
            <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.5rem', padding: '0.15rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }}>
              {([
                { id: 'feed', label: 'Feed' },
                { id: 'confessions', label: '🔥 Confessions' },
              ] as const).map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setFeedTab(tab.id)}
                  style={{
                    flex: 1, padding: '0.375rem 0', borderRadius: 'var(--r-md)',
                    border: 'none', fontFamily: 'var(--font)',
                    background: feedTab === tab.id ? 'var(--bg)' : 'transparent',
                    color: feedTab === tab.id ? 'var(--text-1)' : 'var(--text-3)',
                    fontWeight: feedTab === tab.id ? '600' : '400',
                    fontSize: '0.8rem', cursor: 'pointer',
                    letterSpacing: 'var(--tracking)',
                    boxShadow: feedTab === tab.id ? 'var(--shadow-sm)' : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {feedTab === 'feed' && (
              <div style={{ marginBottom: '0.75rem' }}>
                <PostDraft campusId="global" onPostCreated={() => {}} />
              </div>
            )}

            <PostList
              campusId=""
              frequency={frequency}
              confessionsOnly={feedTab === 'confessions'}
              onNavigate={(view, data) => handleViewChange(view, undefined, false, data)}
            />
          </motion.div>
        )}

        {activeView === 'communal' && selectedCampusId && (
          <motion.div key={`circle-${selectedCampusId}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {/* Circle tabs */}
            <div style={{ display: 'flex', gap: '0.375rem', marginBottom: '1rem', padding: '0.25rem', background: 'var(--bg-2)', borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)' }}>
              {(['feed', 'board'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setCircleTab(tab)}
                  style={{
                    flex: 1, padding: '0.5rem 0', borderRadius: 'var(--r-md)',
                    border: 'none', fontFamily: 'var(--font)',
                    background: circleTab === tab ? 'var(--bg)' : 'transparent',
                    color: circleTab === tab ? 'var(--text-1)' : 'var(--text-3)',
                    fontWeight: circleTab === tab ? '600' : '400',
                    fontSize: '0.82rem', cursor: 'pointer',
                    letterSpacing: 'var(--tracking)',
                    boxShadow: circleTab === tab ? 'var(--shadow-sm)' : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  {tab === 'feed' ? 'Feed' : 'Board'}
                </button>
              ))}
            </div>

            {circleTab === 'feed' ? (
              <>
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
                <PostList campusId={selectedCampusId} onNavigate={(view, data) => handleViewChange(view, undefined, false, data)} onCreatePost={() => setIsFirstPostMode(true)} />
              </>
            ) : (
              <BulletinBoard campusId={selectedCampusId} />
            )}
          </motion.div>
        )}

        {activeView === 'cafes' && (
          <motion.div key="cafes" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <CafeDiscovery campusId={selectedCampusId} onReserve={(cafe) => setSelectedCafe(cafe)} />
            <div style={{
              margin: '1.5rem 0 0.5rem',
              padding: '1rem 1.25rem',
              background: 'var(--bg-2)', border: '1px solid var(--sep-2)',
              borderRadius: 'var(--r-lg)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem',
            }}>
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-1)', marginBottom: '0.15rem' }}>Own a cafe or venue?</p>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>List your space and earn rewards when students check in.</p>
              </div>
              <button
                onClick={() => handleViewChange('settings')}
                style={{
                  padding: '0.5rem 1rem', borderRadius: 'var(--r-pill)',
                  border: '1.5px solid var(--accent)', background: 'transparent',
                  color: 'var(--accent)', fontWeight: 700, fontSize: '0.8rem',
                  cursor: 'pointer', fontFamily: 'var(--font)', whiteSpace: 'nowrap',
                  letterSpacing: 'var(--tracking)',
                }}
              >
                Partner with us
              </button>
            </div>
          </motion.div>
        )}

        {activeView === 'profile' && (
          <motion.div key="profile" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <ProfileView
              userId={viewedProfileUserId || undefined}
              onNavigateToSettings={() => handleViewChange('settings')}
              onNavigate={(view, data) => handleViewChange(view, undefined, false, data)}
            />
          </motion.div>
        )}

        {activeView === 'settings' && (
          <motion.div key="settings" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <SettingsPage onNavigateToBusiness={() => handleViewChange('business')} onNavigateToDiscovery={() => handleViewChange('discovery')} />
          </motion.div>
        )}

        {activeView === 'business' && (
          <motion.div key="business" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <BusinessDashboard />
          </motion.div>
        )}

        {activeView === 'chats' && (
          <motion.div key="chats" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ height: '100%' }} transition={{ duration: 0.2 }}>
            <ChatPage
              initialConversationId={targetConversationId || undefined}
              onConversationOpen={setTargetConversationId}
              onViewProfile={(userId) => handleViewChange('profile', undefined, false, { userId })}
            />
          </motion.div>
        )}

        {activeView === 'circles' && (
          <motion.div key="circles" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <WhisperView
              onNavigate={(view, data) => handleViewChange(view, undefined, false, data)}
              initialCircleId={targetCircleId ?? undefined}
            />
          </motion.div>
        )}

        {activeView === 'notifications' && (
          <NotificationsPage
            key="notifications"
            onBack={() => handleViewChange('global')}
            onNavigate={(view, data) => handleViewChange(view, undefined, false, data)}
          />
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

      <AnimatePresence>
        {showSearch && (
          <UserSearch
            onClose={() => setShowSearch(false)}
            onNavigate={(view, data) => handleViewChange(view, undefined, false, data)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMenu && (
          <FeedMenu
            onClose={() => setShowMenu(false)}
            activeView={activeView}
            onNavigate={(view) => handleViewChange(view)}
          />
        )}
      </AnimatePresence>
    </KindredLayout>
    </>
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

function ProductPreview() {
  const previewPosts = [
    { icon: <GraduationCap size={14} />, label: 'North Campus', text: 'Anyone up for a quiet study bridge near the library?', color: 'var(--accent-campus)' },
    { icon: <MessageSquare size={14} />, label: 'Anonymous pulse', text: 'Poll: cafe study sprint or sunset walk after class?', color: 'var(--accent-poll)' },
    { icon: <Coffee size={14} />, label: 'Cafe Circle', text: '3 students checked in. 15% reward active.', color: 'var(--accent-bridge)' },
  ]

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 0.35rem' }}>
        <div>
          <p style={{ margin: 0, fontSize: '0.72rem', color: 'rgba(255,255,255,0.48)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Demo · Illustrative</p>
          <p style={{ margin: '0.1rem 0 0', fontSize: '1.05rem', color: '#fff', fontWeight: 800 }}>Campus Pulse</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', padding: '0.35rem 0.6rem', borderRadius: 99, background: 'rgba(22,163,74,0.18)', color: '#86efac', fontSize: '0.74rem', fontWeight: 800 }}>
          <Users size={13} /> 42 online
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
        <div style={{ padding: '0.85rem', borderRadius: 22, background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.1)' }}>
          <MapPin size={17} color="#93c5fd" />
          <p style={{ margin: '0.55rem 0 0.2rem', fontSize: '1.35rem', fontWeight: 850 }}>12</p>
          <p style={{ margin: 0, fontSize: '0.72rem', color: 'rgba(255,255,255,0.55)' }}>Bridge invites</p>
        </div>
        <div style={{ padding: '0.85rem', borderRadius: 22, background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.1)' }}>
          <Coffee size={17} color="#86efac" />
          <p style={{ margin: '0.55rem 0 0.2rem', fontSize: '1.35rem', fontWeight: 850 }}>5</p>
          <p style={{ margin: 0, fontSize: '0.72rem', color: 'rgba(255,255,255,0.55)' }}>Active places</p>
        </div>
      </div>

      {previewPosts.map((post) => (
        <div key={post.label} style={{ padding: '0.9rem', borderRadius: 24, background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: post.color, marginBottom: '0.5rem', fontSize: '0.76rem', fontWeight: 800 }}>
            {post.icon}
            {post.label}
          </div>
          <p style={{ margin: 0, color: 'rgba(255,255,255,0.82)', lineHeight: 1.45, fontSize: '0.88rem' }}>{post.text}</p>
        </div>
      ))}

      <div style={{ marginTop: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem', paddingTop: '0.4rem' }}>
        {['Circle', 'Pulse', 'Match', 'Bridge'].map((label, i) => (
          <div key={label} style={{ height: 48, borderRadius: 18, background: i === 3 ? '#fff' : 'rgba(255,255,255,0.08)', color: i === 3 ? '#000' : 'rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800 }}>
            {label}
          </div>
        ))}
      </div>
    </div>
  )
}

export default App

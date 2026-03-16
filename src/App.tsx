import './styles/kindred.css'
import KindredLayout from './components/KindredLayout'
import AuthTest from './pages/AuthTest'
import PostDraft from './components/PostDraft'
import PostList from './components/PostList'
import CommunityDiscovery from './components/CommunityDiscovery'
import CafeDiscovery from './components/CafeDiscovery'
import ReservationModal from './components/ReservationModal'
import DigitalCard from './components/DigitalCard'
import SettingsPage from './pages/SettingsPage'
import BusinessDashboard from './components/BusinessDashboard'
import ChatPage from './pages/ChatPage'
import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect } from 'react'
import { useAuth } from './context/AuthContext'
import { Globe, ArrowRight, Sparkles, Shield, Zap } from 'lucide-react'

type ViewType = 'discovery' | 'global' | 'communal' | 'profile' | 'cafes' | 'settings' | 'business' | 'chats';

function App() {
  const { user, loading } = useAuth()
  const [activeView, setActiveView] = useState<ViewType>('discovery')
  const [selectedCampusId, setSelectedCampusId] = useState<string | null>(null)
  const [targetConversationId, setTargetConversationId] = useState<string | null>(null)
  const [isFirstPostMode, setIsFirstPostMode] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [selectedCafe, setSelectedCafe] = useState<any>(null)

  // Reset navigation when user signs out
  useEffect(() => {
    if (!user) {
      setSelectedCampusId(null)
      setActiveView('discovery')
      setIsFirstPostMode(false)
      setShowAuth(false)
      setSelectedCafe(null)
    }
  }, [user])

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
    } else if (view !== 'communal') {
      setSelectedCampusId(null)
    }
  }

  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-warm-white)' }}>
      <div className="loading-spinner"></div>
    </div>
  )

  // 1. OFFICIAL LANDING PAGE (Guest Vision)
  if (!user && !showAuth) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        background: 'var(--bg-warm-white)', 
        overflow: 'hidden',
        position: 'relative' 
      }}>
        {/* Decorative elements for premium feel */}
        <div style={{ position: 'absolute', top: '-10%', right: '-5%', width: '40%', height: '40%', background: 'radial-gradient(circle, rgba(123, 45, 142, 0.05) 0%, transparent 70%)', transform: 'rotate(-15deg)', zIndex: 0 }}></div>
        <div style={{ position: 'absolute', bottom: '5%', left: '-10%', width: '30%', height: '30%', background: 'radial-gradient(circle, rgba(123, 45, 142, 0.03) 0%, transparent 70%)', zIndex: 0 }}></div>

        <nav style={{ 
          maxWidth: '1200px', 
          margin: '0 auto', 
          padding: '2rem', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          position: 'relative',
          zIndex: 1
        }}>
          <h2 style={{ color: 'var(--kindred-purple)', fontSize: '1.8rem', fontWeight: '900', letterSpacing: '-1px' }}>CROSSOULS</h2>
          <button 
            onClick={() => setShowAuth(true)}
            style={{ 
              background: 'white', 
              color: 'var(--kindred-purple)', 
              border: '2px solid var(--kindred-purple)', 
              padding: '0.6rem 1.8rem', 
              borderRadius: '12px', 
              fontWeight: '700', 
              cursor: 'pointer',
              fontSize: '0.95rem',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--kindred-purple)'; e.currentTarget.style.color = 'white'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'white'; e.currentTarget.style.color = 'var(--kindred-purple)'; }}
          >
            Log In
          </button>
        </nav>

        <main style={{ 
          maxWidth: '1200px', 
          margin: '4rem auto 0', 
          padding: '0 2rem', 
          textAlign: 'center',
          position: 'relative',
          zIndex: 1
        }}>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: 'rgba(123, 45, 142, 0.05)', borderRadius: '20px', color: 'var(--kindred-purple)', fontWeight: '700', fontSize: '0.85rem', marginBottom: '2rem' }}>
              <Sparkles size={16} />
              <span>THE STUDENT RESONANCE ENGINE</span>
            </div>
            
            <h1 style={{ 
              fontSize: 'clamp(3rem, 8vw, 5rem)', 
              fontWeight: '950', 
              lineHeight: '1', 
              letterSpacing: '-3px', 
              color: '#1c1c1c',
              marginBottom: '1.5rem'
            }}>
              Where student minds <br/> 
              <span style={{ color: 'var(--kindred-purple)' }}>find resonance.</span>
            </h1>
            
            <p style={{ 
              fontSize: 'clamp(1rem, 2.5vw, 1.25rem)', 
              color: 'var(--text-secondary)', 
              maxWidth: '650px', 
              margin: '0 auto 3rem', 
              lineHeight: '1.6', 
              fontWeight: '500' 
            }}>
              The official digital home for university circles. Pioneer your community, bridge the digital gap, and find your kindred spirit.
            </p>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowAuth(true)}
                style={{
                  padding: '1.2rem 3rem',
                  background: 'var(--kindred-gradient)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '16px',
                  fontSize: '1.1rem',
                  cursor: 'pointer',
                  fontWeight: '800',
                  boxShadow: '0 20px 40px rgba(123, 45, 142, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.8rem'
                }}
              >
                Join the Circle <ArrowRight size={20} />
              </motion.button>
            </div>

            {/* Feature Cards Grid (Minimalist like FB/Insta) */}
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', 
              gap: '2rem', 
              marginTop: '6rem', 
              textAlign: 'left' 
            }}>
              <LandingFeature 
                icon={<Shield size={24} color="var(--kindred-purple)" />} 
                title="Pioneer Privately" 
                desc="Launch your university circle with full anonymity control. Lead without being exposed."
              />
              <LandingFeature 
                icon={<Zap size={24} color="var(--kindred-purple)" />} 
                title="Real Resonance" 
                desc="A dual-feed system that separates your local campus pulse from the global frequency."
              />
              <LandingFeature 
                icon={<Globe size={24} color="var(--kindred-purple)" />} 
                title="Infinite Depth" 
                desc="Tree-style threaded conversations designed for deep, meaningful student discourse."
              />
            </div>
          </motion.div>
        </main>

        <footer style={{ marginTop: '6rem', padding: '4rem 2rem', textAlign: 'center', borderTop: '1px solid #f0f0f0', position: 'relative', zIndex: 1 }}>
          <p style={{ color: '#888', fontSize: '0.9rem', fontWeight: '600' }}>© 2026 CROSSOULS. OFFICIAL STUDENT ENGINE.</p>
        </footer>
      </div>
    )
  }

  // 2. Auth Page (Clean Login/Register like Facebook)
  if (!user && showAuth) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-warm-white)', padding: '4rem 1rem' }}>
        <div style={{ maxWidth: '420px', margin: '0 auto' }}>
          <header style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <motion.button 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => setShowAuth(false)}
              style={{ background: 'none', border: 'none', color: 'var(--kindred-purple)', fontWeight: '700', cursor: 'pointer', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0 auto' }}
            >
              ← Back to Mission
            </motion.button>
            <h1 style={{ color: 'var(--kindred-purple)', fontSize: '2.5rem', fontWeight: '950', letterSpacing: '-2px' }}>
              CROSSOULS
            </h1>
            <p style={{ color: '#878a8c', fontWeight: '600', fontSize: '0.9rem' }}>Welcome back, Student.</p>
          </header>
          <div style={{ background: 'white', padding: '1rem', borderRadius: '24px', boxShadow: '0 20px 60px rgba(0,0,0,0.05)', border: '1px solid #edeff1' }}>
            <AuthTest />
          </div>
        </div>
      </div>
    )
  }

  // 3. AUTHENTICATED APP SHELL
  return (
    <KindredLayout 
      activeView={activeView === 'communal' ? 'circle' : activeView} 
      onViewChange={handleViewChange} 
      activeCommunityId={selectedCampusId}
    >
      <AnimatePresence mode="wait">
        {activeView === 'discovery' && (
          <motion.div
            key="discovery"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <CommunityDiscovery 
              onSelect={(id, isNew) => handleViewChange('communal', id, isNew)} 
              onSkipToGlobal={() => handleViewChange('global')}
            />
          </motion.div>
        )}

        {activeView === 'global' && (
          <motion.div
            key="global"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ 
                padding: '1rem', 
                background: 'rgba(255,255,255,0.8)', 
                backdropFilter: 'blur(10px)',
                borderRadius: '8px',
                border: '1px solid #eee',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.8rem'
              }}>
                <div style={{ 
                  width: '32px', 
                  height: '32px', 
                  background: 'var(--kindred-gradient)', 
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Globe size={18} color="white" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>Global Feed</h3>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: '#878a8c' }}>Random thoughts from random communities.</p>
                </div>
              </div>
              <PostDraft campusId="global" onPostCreated={() => {}} />
            </div>
            <PostList campusId="" onNavigate={(view, data) => handleViewChange(view, undefined, false, data)} /> 
          </motion.div>
        )}

        {activeView === 'communal' && selectedCampusId && (
          <motion.div
            key={`circle-${selectedCampusId}`}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <div style={{ marginBottom: '1rem' }}>
              {isFirstPostMode && (
                <div style={{ 
                  padding: '1rem', 
                  background: '#f0fdf4', 
                  border: '1px solid #bbf7d0', 
                  borderRadius: '12px', 
                  marginBottom: '1rem',
                  color: '#166534',
                  fontSize: '0.9rem',
                  fontWeight: '600',
                  textAlign: 'center'
                }}>
                  🎉 You pioneered this circle! Be the first to pulse a thought.
                </div>
              )}
              <PostDraft 
                campusId={selectedCampusId} 
                onPostCreated={() => setIsFirstPostMode(false)} 
                initialExpanded={isFirstPostMode}
              />
            </div>
            <PostList 
              campusId={selectedCampusId} 
              onNavigate={(view, data) => handleViewChange(view, undefined, false, data)}
            />
          </motion.div>
        )}

        {activeView === 'cafes' && (
          <motion.div
            key="cafes"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <CafeDiscovery 
              campusId={selectedCampusId} 
              onReserve={(cafe) => setSelectedCafe(cafe)} 
            />
          </motion.div>
        )}

        {activeView === 'profile' && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <DigitalCard />
          </motion.div>
        )}

        {activeView === 'settings' && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <SettingsPage />
          </motion.div>
        )}
        {activeView === 'business' && (
          <motion.div
            key="business"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <BusinessDashboard />
          </motion.div>
        )}

        {activeView === 'chats' && (
          <motion.div
            key="chats"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <ChatPage initialConversationId={targetConversationId || undefined} />
          </motion.div>
        )}
      </AnimatePresence>

      {selectedCafe && (
        <ReservationModal 
          cafe={selectedCafe} 
          onClose={() => setSelectedCafe(null)}
          onSuccess={(code) => {
            console.log('Reservation successful, code:', code);
            setSelectedCafe(null)
            setActiveView('profile')
          }}
        />
      )}
    </KindredLayout>
  )
}

function LandingFeature({ icon, title, desc }: { icon: any, title: string, desc: string }) {
  return (
    <div style={{ 
      padding: '2rem', 
      background: 'white', 
      borderRadius: '24px', 
      border: '1px solid #edeff1',
      boxShadow: '0 10px 30px rgba(0,0,0,0.02)',
      transition: 'transform 0.2s ease'
    }}>
      <div style={{ marginBottom: '1rem' }}>{icon}</div>
      <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '0.8rem', color: '#1c1c1c' }}>{title}</h3>
      <p style={{ color: '#666', fontSize: '0.95rem', lineHeight: '1.6', fontWeight: '500' }}>{desc}</p>
    </div>
  )
}

export default App

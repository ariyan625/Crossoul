import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Bell, User, Settings, LogOut, Menu, Sparkles, Coffee, Briefcase, MessageSquare, X, WifiOff, Compass, Search, Lock } from 'lucide-react';

const INK_PALETTE = ['#1F2937','#374151','#0F172A','#1E293B','#27272A','#3F3F46','#1C1917','#292524']
function avatarInk(u: string) {
  let h = 0
  for (let i = 0; i < u.length; i++) { h = ((h << 5) - h) + u.charCodeAt(i); h |= 0 }
  return INK_PALETTE[Math.abs(h) % INK_PALETTE.length]
}
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../shared/Toast';
import { supabase } from '../../lib/supabase';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useNotifications } from '../../hooks/useNotifications';
import { useUnreadChats } from '../../hooks/useUnreadChats';
import { useTripleTap } from '../../hooks/useEasterEggs';

interface KindredLayoutProps {
  children: React.ReactNode;
  activeView: string;
  onViewChange: (view: string, communityId?: string, isNew?: boolean, data?: any) => void;
  activeCommunityId?: string | null;
  onSearchOpen?: () => void;
  onMenuOpen?: () => void;
  onEnterCafe?: () => void;
}

interface UserCommunity {
  id: string;
  name: string;
}

const KindredLayout: React.FC<KindredLayoutProps> = ({
  children,
  activeView,
  onViewChange,
  activeCommunityId,
  onSearchOpen,
  onMenuOpen,
  onEnterCafe,
}) => {
  const { user, profile } = useAuth();
  const isOnline = useNetworkStatus();
  const { showToast } = useToast();
  const tripleTap = useTripleTap();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [userCommunities, setUserCommunities] = useState<UserCommunity[]>([]);
  const [memberCount, setMemberCount] = useState<number | null>(null);

  const { unreadCount } = useNotifications(
    user?.id,
    (notif) => showToast(`${notif.title}: ${notif.body}`),
  );
  const chatUnread = useUnreadChats(user?.id);

  // In-app toast for incoming chat messages — fires globally, even on Messages list / other pages.
  // Suppresses if user is already viewing the conversation that received the message.
  useEffect(() => {
    if (!user) return
    const channel = supabase
      .channel(`global-msg-toast-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload: any) => {
        const m = payload.new as any
        if (m.sender_id === user.id) return
        if ((window as any).__cxActiveConversationId === m.conversation_id) return
        // Resolve sender username + check user is a member of this conversation
        const [{ data: member }, { data: sender }] = await Promise.all([
          supabase.from('conversation_members').select('user_id').eq('conversation_id', m.conversation_id).eq('user_id', user.id).maybeSingle(),
          supabase.from('users').select('username').eq('id', m.sender_id).maybeSingle(),
        ])
        if (!member) return  // not in this conversation, ignore
        const name = sender?.username ?? 'Someone'
        const preview = m.media_type === 'image' ? 'Photo'
          : m.media_type === 'video' ? 'Video'
          : (m.content ?? '').slice(0, 60) || 'New message'
        showToast(`${name}: ${preview}`)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, showToast]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (user) fetchUserCommunities();
  }, [user]);

  useEffect(() => {
    supabase.from('users').select('id', { count: 'exact', head: true }).then(({ count }) => {
      if (count !== null) setMemberCount(count)
    })
  }, []);

  const fetchUserCommunities = async () => {
    const { data, error } = await supabase
      .from('campus_memberships')
      .select('campus_id, campuses ( id, name )')
      .eq('user_id', user?.id);
    if (!error && data) {
      setUserCommunities(data.map((m: any) => m.campuses).filter(Boolean));
    }
  };

  const viewLabel: Record<string, string> = {
    discovery: 'Find Community',
    global: 'Global Feed',
    cafes: 'Physical Bridge',
    chats: 'Messages',
    settings: 'Settings',
    business: 'Business',
    profile: 'Profile',
    communal: 'Circle',
    circle: 'Circle',
    circles: 'My Circles',
  };

  const chatHeight = isMobile
    ? 'calc(var(--vh, 1vh) * 100 - 52px - 62px - env(safe-area-inset-bottom))'
    : 'calc(var(--vh, 1vh) * 100 - 52px)';

  return (
    <div style={{ display: 'flex', height: 'calc(var(--vh, 1vh) * 100)', background: 'var(--bg)', color: 'var(--text-1)', flexDirection: 'column', overflow: 'hidden' }}>
      {!isOnline && (
        <div className="offline-banner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
          <WifiOff size={14} strokeWidth={2} /> You're offline — changes won't save
        </div>
      )}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>

      {/* ── Sidebar (desktop only) ── */}
      {!isMobile && (
        <AnimatePresence initial={false}>
          {isSidebarOpen && (
            <motion.aside
              key="sidebar"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 260, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
              style={{
                background: 'var(--bg-1)',
                borderRight: '1px solid var(--sep-2)',
                position: 'sticky',
                top: 0,
                height: '100vh',
                overflowY: 'auto',
                overflowX: 'hidden',
                flexShrink: 0,
                zIndex: 100,
              }}
            >
              <div style={{ width: 260, padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '2rem', height: '100%' }}>

                {/* Logo */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <button
                    onClick={() => onViewChange('discovery')}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontSize: '1.1rem', fontWeight: '700',
                      letterSpacing: 'var(--tracking-tighter)',
                      color: 'var(--text-1)', padding: 0
                    }}
                  >
                    CROSSOUL
                  </button>
                </div>

                {/* Primary Nav */}
                <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <SidebarItem icon={<Globe size={18} strokeWidth={2} />} label="Global Feed" active={activeView === 'global'} onClick={() => onViewChange('global')} />
                  <SidebarItem icon={<Coffee size={18} strokeWidth={2} />} label="Bridge Places" active={activeView === 'cafes'} onClick={() => onViewChange('cafes')} />
                  <SidebarItem icon={<MessageSquare size={18} strokeWidth={2} />} label="Messages" active={activeView === 'chats'} onClick={() => onViewChange('chats')} badge={chatUnread} />
                  {profile?.role === 'partner' && (
                    <SidebarItem icon={<Briefcase size={18} strokeWidth={2} />} label="Business Suite" active={activeView === 'business'} onClick={() => onViewChange('business')} />
                  )}
                </nav>

                {/* Circles */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', padding: '0 0.5rem' }}>
                    <span style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Your Circles
                    </span>
                    <Sparkles size={12} strokeWidth={2} color="var(--text-3)" />
                  </div>
                  <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {userCommunities.map(community => (
                      <SidebarItem
                        key={community.id}
                        icon={
                          <div style={{
                            width: 18, height: 18, borderRadius: 'var(--r-xs)',
                            background: 'var(--bg-3)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '0.6rem', fontWeight: '700', color: 'var(--text-2)',
                            flexShrink: 0
                          }}>
                            {community.name?.[0]?.toUpperCase() ?? '#'}
                          </div>
                        }
                        label={community.name}
                        active={activeCommunityId === community.id}
                        onClick={() => onViewChange('communal', community.id)}
                      />
                    ))}
                    {userCommunities.length === 0 && (
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-3)', padding: '0.25rem 0.5rem' }}>No circles yet.</p>
                    )}
                  </nav>
                </div>

                {/* Bottom Nav */}
                {user && (
                  <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--sep-2)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <SidebarItem icon={<User size={18} strokeWidth={2} />} label="My Profile" active={activeView === 'profile'} onClick={() => onViewChange('profile')} />
                    <SidebarItem icon={<Settings size={18} strokeWidth={2} />} label="Settings" active={activeView === 'settings'} onClick={() => onViewChange('settings')} />
                    <SidebarItem
                      icon={<LogOut size={18} strokeWidth={2} color="var(--red)" />}
                      label="Sign Out"
                      onClick={() => supabase.auth.signOut()}
                      danger
                    />
                  </div>
                )}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      )}

      {/* ── Main ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>

        {/* Header — glassmorphism */}
        <header className="app-shell-header" style={{
          height: 52,
          // Extend the header background up under the status bar / notch so the OS
          // bar sits on the header's glass, not merging with the content below it.
          boxSizing: 'content-box',
          paddingTop: 'env(safe-area-inset-top)',
          background: 'var(--glass-nav)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          borderBottom: '1px solid var(--glass-border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          paddingLeft: '1.25rem', paddingRight: '1.25rem', paddingBottom: 0,
          position: 'sticky', top: 0, zIndex: 90,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            {/* Sidebar toggle — desktop only */}
            {!isMobile && (
              <button
                onClick={() => setIsSidebarOpen(v => !v)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-2)', padding: '0.4rem',
                  borderRadius: 'var(--r-sm)', transition: 'color var(--t-fast)',
                  display: 'flex', alignItems: 'center'
                }}
                aria-label="Toggle sidebar"
              >
                {isSidebarOpen ? <X size={18} strokeWidth={2} /> : <Menu size={18} strokeWidth={2} />}
              </button>
            )}
            {/* Hamburger — mobile feed menu */}
            {isMobile && onMenuOpen && (
              <button
                onClick={onMenuOpen}
                aria-label="Feed menu"
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-2)', padding: '0.4rem',
                  borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center',
                  transition: 'color var(--t-fast)',
                }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-2)'}
              >
                <Menu size={20} strokeWidth={2} />
              </button>
            )}
            <span style={{
              fontSize: isMobile ? '1rem' : '0.82rem',
              fontWeight: '700',
              color: isMobile ? 'var(--text-1)' : 'var(--text-2)',
              letterSpacing: isMobile ? 'var(--tracking-tighter)' : 'var(--tracking)',
            }}>
              {isMobile ? 'CROSSOUL' : (viewLabel[activeView] ?? 'CROSSOUL')}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {/* Search — shown when a handler is provided (global feed) */}
            {onSearchOpen && (
              <button
                aria-label="Search people"
                onClick={onSearchOpen}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-2)', padding: '0.4rem',
                  borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center',
                  transition: 'color var(--t-fast)',
                }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-2)'}
              >
                <Search size={18} strokeWidth={2} />
              </button>
            )}
            {/* Cafe owner mode toggle (partners only) */}
            {profile?.role === 'partner' && onEnterCafe && (
              <button
                aria-label="Switch to cafe owner app"
                title="Cafe owner app"
                onClick={onEnterCafe}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'var(--bg-2)', border: '1px solid var(--sep-2)', cursor: 'pointer', color: 'var(--text-1)', padding: '0.35rem 0.7rem', borderRadius: 999, fontFamily: 'var(--font)', fontWeight: 700, fontSize: '0.74rem' }}
              >
                <Coffee size={14} strokeWidth={2.4} /> Cafe
              </button>
            )}
            {/* Campus discovery shortcut */}
            <button
              aria-label="Find campus circles"
              onClick={() => onViewChange('discovery')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: activeView === 'discovery' ? 'var(--text-1)' : 'var(--text-2)',
                padding: '0.4rem', borderRadius: 'var(--r-sm)',
                display: 'flex', alignItems: 'center',
                transition: 'color var(--t-fast)',
              }}
              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
              onMouseLeave={e => { if (activeView !== 'discovery') e.currentTarget.style.color = 'var(--text-2)' }}
            >
              <Compass size={18} strokeWidth={activeView === 'discovery' ? 2.5 : 2} />
            </button>
            {/* Notification bell — navigates to full-page activity feed */}
            <div style={{ position: 'relative' }}>
              <button
                aria-label="Notifications"
                onClick={() => onViewChange('notifications')}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: activeView === 'notifications' ? 'var(--text-1)' : 'var(--text-2)',
                  padding: '0.4rem', borderRadius: 'var(--r-sm)',
                  display: 'flex', alignItems: 'center',
                  transition: 'color var(--t-fast)',
                  position: 'relative',
                }}
                onMouseEnter={e => e.currentTarget.style.color = 'var(--text-1)'}
                onMouseLeave={e => { if (activeView !== 'notifications') e.currentTarget.style.color = 'var(--text-2)' }}
              >
                <Bell size={18} strokeWidth={2} />
                {unreadCount > 0 && (
                  <span style={{
                    position: 'absolute', top: 2, right: 2,
                    width: 16, height: 16, borderRadius: '50%',
                    background: 'var(--accent)', color: 'var(--accent-fg)',
                    fontSize: '0.6rem', fontWeight: '700',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    lineHeight: 1,
                  }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
            </div>
            <div style={{ width: 1, height: 18, background: 'var(--sep-2)' }} />
            {user ? (
              <button
                aria-label="Open profile"
                style={{
                  width: 32, height: 32, borderRadius: 'var(--r-pill)',
                  background: profile?.avatar_url ? '#000' : profile?.username ? avatarInk(profile.username) : 'var(--bg-3)',
                  border: '1px solid var(--sep-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', overflow: 'hidden', padding: 0,
                  color: profile?.username ? '#fff' : 'var(--text-2)',
                  fontWeight: '700', fontSize: '0.68rem', fontFamily: 'var(--font)',
                }}
                onClick={() => onViewChange('profile')}
              >
                {profile?.avatar_url
                  ? <img src={profile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : profile?.username
                    ? profile.username.slice(0, 2).toUpperCase()
                    : <User size={16} strokeWidth={2} />}
              </button>
            ) : null}
          </div>
        </header>

        {/* Content */}
        <main
          className={isMobile ? 'mobile-content-pad' : undefined}
          style={{
            display: 'grid',
            gridTemplateColumns: (isMobile || activeView === 'discovery' || activeView === 'chats' || activeView === 'settings' || activeView === 'business' || activeView === 'circles') ? '1fr' : '1fr 280px',
            gap: '1.25rem',
            // Mobile (non-chat): this is THE scroll container. Body is locked, so
            // scrolling here doesn't collapse the address bar → layout never shifts.
            ...(isMobile && activeView !== 'chats'
              ? { flex: 1, minHeight: 0, overflowY: 'auto' as const, WebkitOverflowScrolling: 'touch' as const }
              : { height: activeView === 'chats' ? chatHeight : 'auto' }),
            maxWidth: activeView === 'chats' ? '100%' : 1100,
            margin: '0 auto',
            width: '100%',
            padding: activeView === 'chats' ? '0' : isMobile ? undefined : '1.25rem',
            overflowX: 'hidden',
          }}
        >
          <div style={{ minWidth: 0, maxWidth: '100%' }}>{children}</div>

          {!isMobile && activeView !== 'discovery' && activeView !== 'chats' && activeView !== 'settings' && activeView !== 'business' && activeView !== 'circles' && (
            <aside style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{
                padding: '1.25rem',
                background: 'var(--bg-2)', borderRadius: 'var(--r-lg)',
                border: '1px solid var(--sep-2)',
              }}>
                <h4 style={{ margin: '0 0 0.75rem 0', fontSize: '0.88rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-1)' }}>
                  <Sparkles size={15} strokeWidth={2} color="var(--text-3)" />
                  Today's Loop
                </h4>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-2)', lineHeight: '1.6' }}>
                  Join a circle, pulse a thought, connect with someone, then bridge the conversation into a real place.
                </p>
                {memberCount !== null && (
                  <div style={{ marginTop: '1rem' }}>
                    <StatRow label="Members" value={memberCount > 999 ? `${(memberCount / 1000).toFixed(1)}k` : String(memberCount)} />
                  </div>
                )}
              </div>
            </aside>
          )}
        </main>
      </div>

      {/* ── Bottom Tab Bar (mobile only) ── */}
      {isMobile && (
        <nav className="bottom-tab-bar">
          <button
            className={`bottom-tab-btn${activeView === 'global' || activeView === 'communal' || activeView === 'circle' ? ' active' : ''}`}
            onClick={() => onViewChange('global')}
            aria-label="Feed"
          >
            <Globe size={22} strokeWidth={(activeView === 'global' || activeView === 'communal' || activeView === 'circle') ? 2.5 : 1.75} />
            <span className="bottom-tab-label">Feed</span>
          </button>
          <button
            className={`bottom-tab-btn${activeView === 'circles' ? ' active' : ''}`}
            onClick={() => onViewChange('circles')}
            aria-label="My Circles"
          >
            <Lock size={22} strokeWidth={activeView === 'circles' ? 2.5 : 1.75} />
            <span className="bottom-tab-label">Circles</span>
          </button>
          <button
            className={`bottom-tab-btn${activeView === 'cafes' ? ' active' : ''}`}
            onClick={() => onViewChange('cafes')}
            aria-label="Bridge places"
          >
            <Coffee size={22} strokeWidth={activeView === 'cafes' ? 2.5 : 1.75} />
            <span className="bottom-tab-label">Places</span>
          </button>
          <button
            className={`bottom-tab-btn${activeView === 'chats' ? ' active' : ''}`}
            onClick={() => onViewChange('chats')}
            aria-label="Messages"
            style={{ position: 'relative' }}
          >
            <MessageSquare size={22} strokeWidth={activeView === 'chats' ? 2.5 : 1.75} />
            {chatUnread > 0 && (
              <span style={{
                position: 'absolute', top: 2, right: '50%', transform: 'translateX(10px)',
                minWidth: 16, height: 16, borderRadius: 'var(--r-pill)',
                background: 'var(--accent)', color: 'var(--accent-fg)',
                fontSize: '0.58rem', fontWeight: '700',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: '0 3px', lineHeight: 1,
              }}>
                {chatUnread > 9 ? '9+' : chatUnread}
              </span>
            )}
            <span className="bottom-tab-label">Chats</span>
          </button>
          <button
            className={`bottom-tab-btn${activeView === 'profile' || activeView === 'settings' ? ' active' : ''}`}
            onClick={() => { tripleTap(); onViewChange('profile') }}
            aria-label="Profile"
          >
            <User size={22} strokeWidth={(activeView === 'profile' || activeView === 'settings') ? 2.5 : 1.75} />
            <span className="bottom-tab-label">Profile</span>
          </button>
        </nav>
      )}
      </div>
    </div>
  );
};

const SidebarItem: React.FC<{ icon: React.ReactNode; label: string; active?: boolean; onClick: () => void; danger?: boolean; badge?: number }> = ({ icon, label, active, onClick, danger, badge }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex', alignItems: 'center', gap: '0.75rem',
      padding: '0.625rem 0.875rem',
      borderRadius: 'var(--r-lg)', border: 'none',
      background: active ? (danger ? 'rgba(239, 68, 68, 0.1)' : 'var(--bg-2)') : 'transparent',
      color: danger ? 'var(--red)' : active ? 'var(--text-1)' : 'var(--text-2)',
      cursor: 'pointer', width: '100%', textAlign: 'left',
      transition: 'all var(--t-fast)',
      fontFamily: 'var(--font)',
      fontWeight: active ? '600' : '500',
      letterSpacing: 'var(--tracking)',
      boxShadow: active && !danger ? '0 1px 3px rgba(0,0,0,0.04)' : 'none',
    }}
    onMouseEnter={e => { 
      if (!active) {
        e.currentTarget.style.background = danger ? 'rgba(239, 68, 68, 0.05)' : 'var(--bg-3)'; 
        e.currentTarget.style.color = danger ? 'var(--red)' : 'var(--text-1)';
      }
    }}
    onMouseLeave={e => { 
      if (!active) {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = danger ? 'var(--red)' : 'var(--text-2)';
      }
    }}
  >
    <span style={{ 
      opacity: active ? 1 : 0.8, 
      flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>{icon}</span>
    <span style={{ fontSize: '0.925rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>{label}</span>
    {!!badge && (
      <span style={{
        minWidth: 18, height: 18, borderRadius: 'var(--r-pill)',
        background: 'var(--accent)', color: 'var(--accent-fg)',
        fontSize: '0.6rem', fontWeight: '700',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '0 4px', lineHeight: 1, flexShrink: 0,
      }}>
        {badge > 99 ? '99+' : badge}
      </span>
    )}
  </button>
);


const StatRow: React.FC<{ label: string; value: string; highlight?: boolean }> = ({ label, value, highlight }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
    <span style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>{label}</span>
    <span style={{ fontSize: '0.78rem', fontWeight: '600', color: highlight ? 'var(--green)' : 'var(--text-1)' }}>{value}</span>
  </div>
);

export default KindredLayout;

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Globe, Bell, User, Settings, LogOut, Menu, Sparkles, MapPin, Coffee, Briefcase, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

interface KindredLayoutProps {
  children: React.ReactNode;
  activeView: string;
  onViewChange: (view: string, communityId?: string) => void;
  activeCommunityId?: string | null;
}

interface UserCommunity {
  id: string;
  name: string;
}

const KindredLayout: React.FC<KindredLayoutProps> = ({ 
  children, 
  activeView, 
  onViewChange, 
  activeCommunityId 
}) => {
  const { user, profile } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [userCommunities, setUserCommunities] = useState<UserCommunity[]>([]);

  useEffect(() => {
    if (user) fetchUserCommunities();
  }, [user]);

  const fetchUserCommunities = async () => {
    const { data, error } = await supabase
      .from('campus_memberships')
      .select(`
        campus_id,
        campuses (
          id,
          name
        )
      `)
      .eq('user_id', user?.id);
    
    if (!error && data) {
      setUserCommunities(data.map((m: any) => m.campuses));
    }
  };

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="reddit-layout" style={{ 
      display: 'flex', 
      minHeight: '100vh', 
      background: 'var(--bg-warm-white)',
      color: 'var(--text-primary)'
    }}>
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: isSidebarOpen ? '280px' : '0px', opacity: isSidebarOpen ? 1 : 0 }}
        style={{
          background: 'white',
          borderRight: '1px solid #edeff1',
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'auto',
          zIndex: 100
        }}
      >
        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div>
            <h2 style={{ 
              color: 'var(--kindred-purple)', 
              fontSize: '1.4rem', 
              fontWeight: '800', 
              letterSpacing: '-0.5px',
              marginBottom: '2rem',
              cursor: 'pointer'
            }} onClick={() => onViewChange('discovery')}>
              CROSSOULS
            </h2>
            
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <SidebarItem 
                icon={<Search size={20} />} 
                label="Find Community" 
                active={activeView === 'discovery'} 
                onClick={() => onViewChange('discovery')}
              />
              <SidebarItem 
                icon={<Globe size={20} />} 
                label="Global Feed" 
                active={activeView === 'global'} 
                onClick={() => onViewChange('global')}
              />
              <SidebarItem 
                icon={<Coffee size={20} />} 
                label="Physical Bridge" 
                active={activeView === 'cafes'} 
                onClick={() => onViewChange('cafes')}
              />
              <SidebarItem 
                icon={<MessageSquare size={20} />} 
                label="Kindred Chat" 
                active={activeView === 'chats'} 
                onClick={() => onViewChange('chats')}
              />
            {profile?.role === 'partner' && (
              <SidebarItem 
                icon={<Briefcase size={20} color="var(--kindred-purple)" />} 
                label="Business Suite" 
                active={activeView === 'business'} 
                onClick={() => onViewChange('business')}
              />
            )}
            <SidebarItem 
                icon={<Briefcase size={20} />} 
                label="Partners" 
                active={activeView === 'partners'} 
                onClick={() => onViewChange('partners')}
              />
            </nav>
          </div>

          <div>
            <p style={{ 
              fontSize: '0.75rem', 
              fontWeight: '700', 
              color: 'var(--text-secondary)', 
              textTransform: 'uppercase',
              marginBottom: '1rem',
              letterSpacing: '0.5px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              Your Circles
              <Sparkles size={14} color="var(--kindred-purple)" />
            </p>
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {userCommunities.map(community => (
                <SidebarItem 
                  key={community.id}
                  icon={<div style={{ width: '20px', height: '20px', borderRadius: '4px', background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '800' }}>{community.name[0]}</div>} 
                  label={community.name} 
                  active={activeCommunityId === community.id} 
                  onClick={() => onViewChange('communal', community.id)}
                />
              ))}
              {userCommunities.length === 0 && (
                <p style={{ fontSize: '0.8rem', color: '#878a8c', padding: '0 1rem' }}>No circles joined yet.</p>
              )}
            </nav>
          </div>

          {user && (
            <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid #f0f0f0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <SidebarItem 
              icon={<User size={20} />} 
              label="My Profile" 
              active={activeView === 'profile'} 
              onClick={() => onViewChange('profile')}
            />
            <SidebarItem 
              icon={<Settings size={20} />} 
              label="Settings" 
              active={activeView === 'settings'} 
              onClick={() => onViewChange('settings')}
            />
            <SidebarItem 
              icon={<LogOut size={20} color="#ef4444" />} 
              label="Sign Out" 
              onClick={() => supabase.auth.signOut()}
            />
          </div>
        )}
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <header style={{
          height: '60px',
          background: 'white',
          borderBottom: '1px solid #edeff1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 1.5rem',
          position: 'sticky',
          top: 0,
          zIndex: 90
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button 
              onClick={toggleSidebar}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <Menu size={22} />
            </button>
            <div style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.4rem 0.8rem',
              background: '#f6f7f8',
              borderRadius: '8px',
              fontSize: '0.9rem',
              color: 'var(--text-secondary)',
              fontWeight: '600'
            }}>
              <MapPin size={16} />
              {activeView === 'global' ? 'Global Space' : activeView === 'discovery' ? 'Discovery' : activeView === 'cafes' ? 'Physical Bridge' : activeView === 'settings' ? 'Settings' : activeView === 'business' ? 'Business Suite' : activeView === 'chats' ? 'Kindred Chat' : 'Communal Circle'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
            <button style={{ background: 'none', border: 'none', padding: '0.5rem', cursor: 'pointer', borderRadius: '50%' }}><Bell size={22} color="#1c1c1c" /></button>
            <div style={{ width: '1px', height: '24px', background: '#edeff1' }} />
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer' }}>
                <div style={{ 
                  width: '32px', 
                  height: '32px', 
                  borderRadius: '16px', 
                  background: 'var(--kindred-gradient)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}>
                  <User size={18} />
                </div>
              </div>
            ) : (
              <button style={{ 
                background: 'var(--kindred-purple)', 
                color: 'white', 
                border: 'none', 
                padding: '0.5rem 1.5rem', 
                borderRadius: '20px',
                fontWeight: '700',
                fontSize: '0.9rem'
              }}>
                Log In
              </button>
            )}
          </div>
        </header>

        {/* Content */}
        <main style={{ 
          gridTemplateColumns: (activeView === 'discovery' || activeView === 'chats') ? '1fr' : '1fr 312px',
          gap: '1.5rem',
          height: activeView === 'chats' ? 'calc(100vh - 60px)' : 'auto',
          maxWidth: activeView === 'chats' ? '1600px' : '1200px',
          padding: activeView === 'chats' ? '0' : '1.5rem'
        }}>
          <div>
            {children}
          </div>
          
          {activeView !== 'discovery' && activeView !== 'chats' && (
            <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ padding: '1.5rem', background: 'white', borderRadius: '16px', border: '1px solid #edeff1', boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
                <h4 style={{ margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Sparkles size={18} color="var(--kindred-purple)" />
                  Community Bio
                </h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.6' }}>
                  A decentralized space for mindful students to foster digital resonance and physical liquidity.
                </p>
                <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span style={{ color: '#878a8c' }}>Members</span>
                    <span style={{ fontWeight: '700' }}>1.2k</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                    <span style={{ color: '#878a8c' }}>Online</span>
                    <span style={{ fontWeight: '700', color: '#22c55e' }}>42</span>
                  </div>
                </div>
              </div>
            </aside>
          )}
        </main>
      </div>
    </div>
  );
};

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}

const SidebarItem: React.FC<SidebarItemProps> = ({ icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '0.8rem',
      padding: '0.8rem 1rem',
      borderRadius: '12px',
      border: 'none',
      background: active ? 'rgba(123, 45, 142, 0.05)' : 'none',
      color: active ? 'var(--kindred-purple)' : 'var(--text-secondary)',
      cursor: 'pointer',
      width: '100%',
      textAlign: 'left',
      transition: 'all 0.2s',
      fontWeight: active ? '700' : '600'
    }}
  >
    {icon}
    <span style={{ fontSize: '0.9rem' }}>{label}</span>
  </button>
);

export default KindredLayout;

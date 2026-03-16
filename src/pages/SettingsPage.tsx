import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { User, Shield, Briefcase, Bell, Lock, HelpCircle, Ticket } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import PartnerOnboarding from '../components/PartnerOnboarding'
import DigitalCard from '../components/DigitalCard'

type SettingsSection = 'profile' | 'personal' | 'partner' | 'bridge' | 'notifications' | 'security';

const SettingsPage: React.FC = () => {
  const { profile, user } = useAuth()
  const [activeSection, setActiveSection] = useState<SettingsSection>('profile')

  const SidebarItem = ({ id, icon, label }: { id: SettingsSection, icon: any, label: string }) => (
    <button
      onClick={() => setActiveSection(id)}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '0.8rem',
        padding: '0.8rem 1rem',
        borderRadius: '8px',
        border: 'none',
        background: activeSection === id ? '#f6f7f8' : 'transparent',
        color: activeSection === id ? '#1c1c1c' : '#878a8c',
        cursor: 'pointer',
        fontWeight: activeSection === id ? '700' : '600',
        transition: 'all 0.2s',
        textAlign: 'left'
      }}
    >
      {React.cloneElement(icon, { size: 20, color: activeSection === id ? 'var(--kindred-purple)' : '#878a8c' })}
      <span style={{ fontSize: '0.9rem' }}>{label}</span>
    </button>
  )

  return (
    <div style={{ padding: '1rem 0', maxWidth: '1000px', margin: '0 auto' }}>
      <header style={{ marginBottom: '2.5rem' }}>
        <h2 style={{ fontSize: '2rem', fontWeight: '900', letterSpacing: '-1.2px' }}>Settings</h2>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '3rem' }}>
        {/* Instagram-style Settings Sidebar */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <SidebarItem id="profile" icon={<User />} label="Edit Profile" />
          <SidebarItem id="personal" icon={<Shield />} label="Personal Information" />
          <SidebarItem id="bridge" icon={<Ticket />} label="My Bridge Cards" />
          <SidebarItem id="partner" icon={<Briefcase />} label="Partner Onboarding" />
          <SidebarItem id="notifications" icon={<Bell />} label="Notifications" />
          <SidebarItem id="security" icon={<Lock />} label="Security" />
          
          <div style={{ marginTop: '2rem', paddingTop: '1rem', borderTop: '1px solid #f0f0f0' }}>
            <p style={{ fontSize: '0.75rem', color: '#878a8c', fontWeight: '700', padding: '0 1rem', textTransform: 'uppercase' }}>Resources</p>
            <SidebarItem id="security" icon={<HelpCircle />} label="Help Center" />
          </div>
        </aside>

        {/* Content Area */}
        <main style={{ background: 'white', borderRadius: '24px', border: '1px solid #edeff1', padding: '2rem', minHeight: '500px' }}>
          <AnimatePresence mode="wait">
            {activeSection === 'profile' && (
              <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <EditProfileSection profile={profile} />
              </motion.div>
            )}
            
            {activeSection === 'bridge' && (
              <motion.div key="bridge" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <DigitalCard />
              </motion.div>
            )}
            
            {activeSection === 'partner' && (
              <motion.div key="partner" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <PartnerOnboarding />
              </motion.div>
            )}

            {activeSection === 'personal' && (
              <motion.div key="personal" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <section>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.5rem' }}>Personal Information</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <ReadOnlyField label="Email Address" value={user?.email || ''} />
                    <ReadOnlyField label="Member Since" value={new Date(profile?.created_at || '').toLocaleDateString()} />
                  </div>
                </section>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

const EditProfileSection = ({ profile }: { profile: any }) => (
  <section>
    <h3 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '1.5rem' }}>Edit Profile</h3>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '1rem' }}>
        <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--kindred-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
          <User size={32} />
        </div>
        <div>
          <p style={{ fontWeight: '800', marginBottom: '0.2rem' }}>{profile?.username}</p>
          <button style={{ background: 'none', border: 'none', color: 'var(--kindred-purple)', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', padding: 0 }}>Change profile photo</button>
        </div>
      </div>
      
      <InputField label="Username" defaultValue={profile?.username} />
      <InputField label="Kindred Alias" defaultValue={profile?.alias_name} />
      <div>
        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', marginBottom: '0.5rem' }}>Bio</label>
        <textarea 
          placeholder="Tell your kindred spirits about yourself..."
          defaultValue={profile?.bio}
          style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '0.9rem', outline: 'none', height: '100px', resize: 'none' }}
        />
      </div>
      
      <button style={{ 
        marginTop: '1rem', 
        padding: '0.8rem 2rem', 
        background: 'black', 
        color: 'white', 
        border: 'none', 
        borderRadius: '12px', 
        fontWeight: '700', 
        cursor: 'pointer',
        alignSelf: 'flex-start'
      }}>
        Save Changes
      </button>
    </div>
  </section>
)

const InputField = ({ label, defaultValue }: { label: string, defaultValue?: string }) => (
  <div>
    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', marginBottom: '0.5rem' }}>{label}</label>
    <input 
      type="text" 
      defaultValue={defaultValue}
      style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '0.9rem', outline: 'none' }} 
    />
  </div>
)

const ReadOnlyField = ({ label, value }: { label: string, value: string }) => (
  <div>
    <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#878a8c', textTransform: 'uppercase', marginBottom: '0.3rem' }}>{label}</p>
    <p style={{ fontWeight: '600', color: '#1c1c1c' }}>{value}</p>
  </div>
)

export default SettingsPage

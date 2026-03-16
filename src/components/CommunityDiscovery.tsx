import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Plus, Globe, GraduationCap, ChevronRight, Sparkles, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface Campus {
  id: string
  name: string
  domain: string
  description: string
}

interface CommunityDiscoveryProps {
  onSelect: (id: string, isNew?: boolean) => void
  onSkipToGlobal: () => void
}

const CommunityDiscovery: React.FC<CommunityDiscoveryProps> = ({ onSelect, onSkipToGlobal }) => {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [campuses, setCampuses] = useState<Campus[]>([])
  const [loading, setLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [newCommunityName, setNewCommunityName] = useState('')

  useEffect(() => {
    if (search.trim().length > 1) {
      const delayDebt = setTimeout(() => {
        searchCampuses()
      }, 300)
      return () => clearTimeout(delayDebt)
    } else {
      setCampuses([])
    }
  }, [search])

  const searchCampuses = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('campuses')
      .select('*')
      .ilike('name', `%${search}%`)
      .limit(5)
    
    if (!error && data) setCampuses(data)
    setLoading(false)
  }

  const handleCreateCommunity = async () => {
    if (!newCommunityName.trim()) return
    setLoading(true)
    
    const { data: campus, error: campusError } = await supabase
      .from('campuses')
      .insert({ 
        name: newCommunityName.trim(),
        description: `The official circle for ${newCommunityName.trim()}.`
      })
      .select()
      .single()

    if (!campusError && campus) {
      const { error: memberError } = await supabase.from('campus_memberships').insert({
        user_id: user?.id,
        campus_id: campus.id,
        role: 'founder'
      })
      
      if (!memberError) {
        onSelect(campus.id, true)
      } else {
        console.error('Member join error:', memberError)
        alert('Community created, but failed to join. Try selecting it from the list.')
      }
    } else {
      console.error('Campus creation error:', campusError)
      alert(`Failed to pioneer community: ${campusError?.message || 'Unknown error'}`)
    }
    setLoading(false)
    setIsCreating(false)
  }

  return (
    <div style={{ maxWidth: '600px', margin: '2rem auto', padding: '0 1rem' }}>
      <header style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 style={{ fontSize: '2.2rem', fontWeight: '900', marginBottom: '0.5rem', color: '#1c1c1c' }}>Find your circle.</h2>
          <p style={{ color: 'var(--text-secondary)', fontWeight: '500' }}>Search for your university or pioneer a new community.</p>
        </motion.div>
      </header>

      {/* Search Input Section */}
      <div style={{ position: 'relative', marginBottom: '2rem' }}>
        <div style={{ 
          background: 'white', 
          borderRadius: '24px', 
          padding: '1rem 1.5rem', 
          display: 'flex', 
          alignItems: 'center', 
          gap: '1rem',
          boxShadow: '0 8px 32px rgba(0,0,0,0.06)',
          border: '1.5px solid #edeff1',
          transition: 'border-color 0.2s'
        }}>
          <Search size={22} color="var(--kindred-purple)" />
          <input 
            placeholder="Search communities (e.g. Harvard, Stanford, IIT...)" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ 
              flex: 1, 
              border: 'none', 
              outline: 'none', 
              fontSize: '1.1rem',
              fontWeight: '600',
              color: '#1c1c1c'
            }}
          />
        </div>

        {/* Results Dropdown styled as clear buttons */}
        <AnimatePresence>
          {(campuses.length > 0 || (search.length > 2 && !loading)) && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: 'white',
                marginTop: '0.5rem',
                borderRadius: '20px',
                boxShadow: '0 12px 48px rgba(0,0,0,0.15)',
                border: '1px solid #edeff1',
                zIndex: 10,
                overflow: 'hidden',
                padding: '0.5rem'
              }}
            >
              {campuses.map(campus => (
                <button
                  key={campus.id}
                  onClick={() => onSelect(campus.id)}
                  style={{
                    width: '100%',
                    padding: '1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    border: 'none',
                    background: 'white',
                    cursor: 'pointer',
                    textAlign: 'left',
                    borderRadius: '12px',
                    marginBottom: '0.2rem'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#f8f9fa'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                >
                  <div style={{ padding: '0.6rem', background: 'rgba(123, 45, 142, 0.05)', borderRadius: '12px' }}>
                    <GraduationCap size={20} color="var(--kindred-purple)" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontWeight: '800', fontSize: '1rem', color: '#1c1c1c' }}>{campus.name}</p>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#878a8c' }}>{campus.domain || 'Verified Community'}</p>
                  </div>
                  <ChevronRight size={18} color="#ccc" />
                </button>
              ))}

              {campuses.length === 0 && !loading && (
                <div style={{ padding: '2rem', textAlign: 'center' }}>
                  <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'center' }}>
                    <AlertCircle size={32} color="#878a8c" strokeWidth={1.5} />
                  </div>
                  <p style={{ fontSize: '1rem', fontWeight: '600', color: '#1c1c1c', marginBottom: '0.5rem' }}>
                    No community found for "{search}"
                  </p>
                  <p style={{ fontSize: '0.85rem', color: '#878a8c', marginBottom: '1.5rem' }}>Be the pioneer and build this circle.</p>
                  
                  {/* EXPLICIT, LARGE BUTTON FOR CREATION */}
                  <button 
                    onClick={() => { setIsCreating(true); setNewCommunityName(search); }}
                    style={{ 
                      background: 'var(--kindred-gradient)', 
                      color: 'white', 
                      border: 'none', 
                      padding: '1rem 2rem', 
                      borderRadius: '16px',
                      fontWeight: '800',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      boxShadow: '0 4px 15px rgba(123, 45, 142, 0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      margin: '0 auto'
                    }}
                  >
                    <Plus size={20} />
                    Create "{search}" Community
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Skip/Global Option - Also an explicit button */}
      <h3 style={{ fontSize: '0.75rem', color: '#878a8c', textTransform: 'uppercase', letterSpacing: '1px', textAlign: 'center', marginBottom: '1rem' }}>Or explore beyond</h3>
      
      <motion.button
        onClick={onSkipToGlobal}
        whileHover={{ scale: 1.02, backgroundColor: '#fdfdfd', borderColor: 'var(--kindred-purple)' }}
        whileTap={{ scale: 0.98 }}
        style={{
          width: '100%',
          padding: '1.2rem',
          background: 'white',
          borderRadius: '20px',
          border: '2px solid #edeff1',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          cursor: 'pointer',
          color: '#1c1c1c',
          fontWeight: '700',
          transition: 'all 0.2s'
        }}
      >
        <Globe size={20} color="var(--kindred-purple)" />
        Enter the Global Feed
      </motion.button>

      {/* Creation Confirmation Modal */}
      <AnimatePresence>
        {isCreating && (
          <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}>
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{
                background: 'white',
                padding: '2.5rem',
                borderRadius: '32px',
                width: '100%',
                maxWidth: '450px',
                textAlign: 'center',
                boxShadow: '0 20px 60px rgba(0,0,0,0.2)'
              }}
            >
              <div style={{ 
                width: '72px', 
                height: '72px', 
                background: 'rgba(123, 45, 142, 0.1)', 
                borderRadius: '24px', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                margin: '0 auto 1.5rem'
              }}>
                <Sparkles size={36} color="var(--kindred-purple)" />
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '900', marginBottom: '1rem' }}>Pioneer this Circle?</h3>
              <p style={{ color: '#555', fontSize: '1rem', marginBottom: '2rem', lineHeight: '1.5' }}>
                You're about to create the first digital space for <strong>{newCommunityName}</strong>. You'll lead the resonance!
              </p>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button 
                  onClick={() => setIsCreating(false)}
                  style={{ flex: 1, padding: '1rem', borderRadius: '16px', border: '1px solid #edeff1', background: 'white', fontWeight: '700', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button 
                  onClick={handleCreateCommunity}
                  disabled={loading}
                  style={{ 
                    flex: 1, 
                    padding: '1rem', 
                    borderRadius: '16px', 
                    border: 'none', 
                    background: 'var(--kindred-gradient)', 
                    color: 'white', 
                    fontWeight: '800', 
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(123, 45, 142, 0.2)'
                  }}
                >
                  {loading ? 'Creating...' : 'Launch Community'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default CommunityDiscovery

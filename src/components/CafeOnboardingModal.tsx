import React, { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { motion } from 'framer-motion'
import { X, Sparkles, ArrowRight } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface CafeOnboardingModalProps {
  onClose: () => void
  onSuccess: () => void
  initialData?: any // Added for editing mode
}

const CafeOnboardingModal: React.FC<CafeOnboardingModalProps> = ({ onClose, onSuccess, initialData }) => {
  const { user } = useAuth()
  const [campuses, setCampuses] = useState<any[]>([])
  const [name, setName] = useState(initialData?.name || '')
  const [description, setDescription] = useState(initialData?.description || '')
  const [location, setLocation] = useState(initialData?.location || '')
  const [campusId, setCampusId] = useState(initialData?.campus_id || '')
  const [vibeTags, setVibeTags] = useState(initialData?.vibe_tags?.join(', ') || 'Quiet, Mindful, Social')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchCampuses()
  }, [])

  const fetchCampuses = async () => {
    const { data } = await supabase.from('campuses').select('*')
    if (data) setCampuses(data)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !name || !campusId) return

    setIsSubmitting(true)
    setError(null)

    const payload = {
      name,
      description,
      location,
      campus_id: campusId,
      vibe_tags: vibeTags.split(',').map((tag: string) => tag.trim()),
      owner_id: user.id
    }

    const { error: dbError } = initialData 
      ? await supabase.from('cafes').update(payload).eq('id', initialData.id)
      : await supabase.from('cafes').insert(payload)

    if (!dbError) {
      onSuccess()
    } else {
      console.error('Error saving cafe:', dbError)
      setError(dbError.message)
    }
    setIsSubmitting(false)
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.4)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1rem'
    }}>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        style={{
          background: 'white',
          width: '100%',
          maxWidth: '540px',
          borderRadius: '32px',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)'
        }}
      >
        <div style={{ padding: '2.5rem' }}>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.3rem 0.6rem', background: 'rgba(123, 45, 142, 0.05)', borderRadius: '20px', color: 'var(--kindred-purple)', fontWeight: '800', fontSize: '0.7rem', marginBottom: '0.5rem', textTransform: 'uppercase' }}>
                <Sparkles size={12} />
                <span>Circle Gateway Setup</span>
              </div>
              <h3 style={{ fontSize: '1.75rem', fontWeight: '900', letterSpacing: '-1px' }}>
                {initialData ? 'Update Cafe Details' : 'List Your Cafe'}
              </h3>
            </div>
            <button onClick={onClose} style={{ background: '#f6f7f8', border: 'none', padding: '0.6rem', borderRadius: '50%', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          </header>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1c1c1c', marginBottom: '0.5rem' }}>Cafe Name</label>
              <input 
                required
                placeholder="e.g. The Library Nook"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ width: '100%', padding: '1rem', borderRadius: '16px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '1rem', outline: 'none' }} 
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1c1c1c', marginBottom: '0.5rem' }}>University Partner</label>
                <select 
                  required
                  value={campusId}
                  onChange={(e) => setCampusId(e.target.value)}
                  style={{ width: '100%', padding: '1rem', borderRadius: '16px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '0.9rem', outline: 'none', fontWeight: '600' }}
                >
                  <option value="">Select University</option>
                  {campuses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1c1c1c', marginBottom: '0.5rem' }}>Location</label>
                <input 
                  placeholder="e.g. North Gate"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  style={{ width: '100%', padding: '1rem', borderRadius: '16px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '1rem', outline: 'none' }} 
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1c1c1c', marginBottom: '0.5rem' }}>Vibe Tags (comma separated)</label>
              <input 
                placeholder="Quiet, Jazz, Minimalist"
                value={vibeTags}
                onChange={(e) => setVibeTags(e.target.value)}
                style={{ width: '100%', padding: '1rem', borderRadius: '16px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '1rem', outline: 'none' }} 
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', color: '#1c1c1c', marginBottom: '0.5rem' }}>Description</label>
              <textarea 
                placeholder="Define the resonance of your space..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ width: '100%', padding: '1rem', borderRadius: '16px', border: '1px solid #edeff1', background: '#f6f7f8', fontSize: '1rem', outline: 'none', height: '100px', resize: 'none' }} 
              />
            </div>

            {error && (
              <div style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: '600', textAlign: 'center', background: '#fef2f2', padding: '0.8rem', borderRadius: '12px', border: '1px solid #fee2e2' }}>
                {error}
              </div>
            )}

            <button 
              disabled={isSubmitting || !name || !campusId}
              type="submit"
              style={{ 
                marginTop: '1rem', 
                padding: '1.2rem', 
                background: 'var(--kindred-gradient)', 
                color: 'white', 
                border: 'none', 
                borderRadius: '16px', 
                fontWeight: '900', 
                cursor: 'pointer',
                boxShadow: '0 10px 20px rgba(123, 45, 142, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.8rem',
                opacity: (isSubmitting || !name || !campusId) ? 0.6 : 1
              }}
            >
              {isSubmitting ? 'Syncing Resonance...' : (initialData ? 'Update Gateway' : 'Launch Circle Gateway')}
              <ArrowRight size={20} />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  )
}

export default CafeOnboardingModal

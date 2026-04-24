import React, { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { motion } from 'framer-motion'
import { Hash, Plus } from 'lucide-react'

interface Campus {
  id: string
  name: string
  domain: string
}

interface CampusListProps {
  onSelect: (campusId: string) => void
}

const CampusList: React.FC<CampusListProps> = ({ onSelect }) => {
  const { user } = useAuth()
  const [campuses, setCampuses] = useState<Campus[]>([])
  const [memberships, setMemberships] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchCampuses()
    if (user) fetchMemberships()
  }, [user])

  const fetchCampuses = async () => {
    const { data, error } = await supabase
      .from('campuses')
      .select('*')
      .order('name')
    
    if (!error && data) setCampuses(data)
    setLoading(false)
  }

  const fetchMemberships = async () => {
    const { data, error } = await supabase
      .from('campus_memberships')
      .select('campus_id')
      .eq('user_id', user?.id)
    
    if (!error && data) {
      setMemberships(data.map((m: any) => m.campus_id))
    }
  }

  const joinCampus = async (campusId: string) => {
    if (!user) return

    const { error } = await supabase
      .from('campus_memberships')
      .insert({ user_id: user.id, campus_id: campusId })
    
    if (!error) {
      setMemberships(prev => [...prev, campusId])
      onSelect(campusId)
    }
  }

  if (loading) return <div style={{ textAlign: 'center', padding: '2rem' }}>Finding Circles...</div>

  return (
    <div style={{ padding: '1rem' }}>
      <h3 style={{ marginBottom: '1.5rem', fontSize: '1.2rem', fontWeight: '600' }}>Your university circles</h3>
      
      <div style={{ display: 'grid', gap: '1rem' }}>
        {campuses.map((campus: Campus) => {
          const isMember = memberships.includes(campus.id)
          
          return (
            <motion.div
              key={campus.id}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => isMember ? onSelect(campus.id) : joinCampus(campus.id)}
              style={{
                background: 'white',
                padding: '1.2rem',
                borderRadius: '20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
                border: isMember ? '2px solid var(--kindred-purple)' : '2px solid transparent'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ 
                  width: '48px', 
                  height: '48px', 
                  borderRadius: '14px', 
                  background: 'var(--kindred-gradient)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white'
                }}>
                  <Hash size={24} />
                </div>
                <div>
                  <p style={{ fontWeight: '600', fontSize: '1rem' }}>{campus.name}</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>@{campus.domain}</p>
                </div>
              </div>

              {isMember ? (
                <div style={{ 
                  padding: '0.4rem 0.8rem', 
                  background: 'rgba(123, 45, 142, 0.1)', 
                  color: 'var(--kindred-purple)',
                  borderRadius: '10px',
                  fontSize: '0.8rem',
                  fontWeight: '600'
                }}>
                  Entered
                </div>
              ) : (
                <Plus size={20} color="var(--text-secondary)" />
              )}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

export default CampusList

import React, { useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { motion } from 'framer-motion'
import { User, ShieldCheck, Image, Link, X, Loader2, Send } from 'lucide-react'

interface PostDraftProps {
  campusId: string
  onPostCreated: () => void
  initialExpanded?: boolean
}

const PostDraft: React.FC<PostDraftProps> = ({ campusId, onPostCreated, initialExpanded = false }) => {
  const { user, profile } = useAuth()
  const [isExpanded, setIsExpanded] = useState(initialExpanded)
  const [content, setContent] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [loading, setLoading] = useState(false)
  const [media, setMedia] = useState<{ url: string, type: 'image' | 'video' } | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !content.trim()) return

    setLoading(true)
    const { error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        campus_id: (campusId === 'home' || campusId === 'global') ? null : campusId,
        content: content.trim(),
        is_anonymous: isAnonymous,
        alias_name: isAnonymous ? profile?.alias_name : null,
        media_url: media?.url || null,
        media_type: media?.type || null
      })

    if (!error) {
      setContent('')
      setMedia(null)
      setIsExpanded(false)
      onPostCreated()
    } else {
      console.error("Resonance Failure:", error.message)
    }
    setLoading(false)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    setUploadingMedia(true)
    const fileExt = file.name.split('.').pop()
    const fileName = `${Math.random()}.${fileExt}`
    const filePath = `${user.id}/${fileName}`

    const { error: uploadError } = await supabase.storage
      .from('post-media')
      .upload(filePath, file)

    if (uploadError) {
      console.error('Visual Pulse Error:', uploadError)
      setUploadingMedia(false)
      return
    }

    const { data: { publicUrl } } = supabase.storage
      .from('post-media')
      .getPublicUrl(filePath)

    const type = file.type.startsWith('image/') ? 'image' : 'video'
    setMedia({ url: publicUrl, type })
    setUploadingMedia(false)
  }

  if (!isExpanded) {
    return (
      <div 
        onClick={() => setIsExpanded(true)}
        style={{ 
          background: 'white', 
          padding: '0.6rem 1rem', 
          borderRadius: '4px', 
          border: '1px solid #edeff1',
          display: 'flex',
          alignItems: 'center',
          gap: '0.8rem',
          cursor: 'text',
          marginBottom: '1rem'
        }}
        onMouseEnter={(e) => e.currentTarget.style.border = '1px solid var(--kindred-purple)'}
        onMouseLeave={(e) => e.currentTarget.style.border = '1px solid #edeff1'}
      >
        <div style={{ 
          width: '38px', 
          height: '38px', 
          borderRadius: '50%', 
          background: '#f6f7f8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#878a8c'
        }}>
          <User size={20} />
        </div>
        <input 
          placeholder="Create Post" 
          readOnly
          style={{ 
            flex: 1, 
            background: '#f6f7f8', 
            border: '1px solid #edeff1', 
            borderRadius: '4px', 
            padding: '0.5rem 1rem',
            outline: 'none',
            fontSize: '1rem',
            color: '#878a8c'
          }}
        />
        <Image size={20} color="#878a8c" />
        <Link size={20} color="#878a8c" />
      </div>
    )
  }

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      style={{ 
        background: 'white', 
        padding: '1rem', 
        borderRadius: '4px', 
        border: '1px solid var(--kindred-purple)',
        marginBottom: '1rem'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: '700' }}>Create a post</h4>
        <button onClick={() => setIsExpanded(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#878a8c' }}>
          <X size={20} />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <textarea
          placeholder="Share a mindful thought..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          autoFocus
          required={!media}
          style={{
            width: '100%',
            height: media ? '80px' : '150px',
            border: 'none',
            outline: 'none',
            fontSize: '1.1rem',
            resize: 'none',
            fontFamily: 'inherit',
            color: 'var(--text-primary)',
            background: '#f6f7f8',
            padding: '1.2rem',
            borderRadius: '16px',
            transition: 'height 0.3s ease'
          }}
        />

        {media && (
          <div style={{ position: 'relative', marginTop: '1rem', borderRadius: '16px', overflow: 'hidden', border: '1px solid #edeff1' }}>
            <button 
              type="button"
              onClick={() => setMedia(null)}
              style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'rgba(0,0,0,0.5)', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10 }}
            >
              <X size={14} />
            </button>
            {media.type === 'image' ? (
              <img src={media.url} style={{ width: '100%', display: 'block' }} alt="Preview" />
            ) : (
              <video src={media.url} controls style={{ width: '100%', display: 'block' }} />
            )}
          </div>
        )}
        
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginTop: '1rem'
        }}>
          <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept="image/*,video/*" 
              style={{ display: 'none' }} 
            />
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              type="button"
              disabled={uploadingMedia}
              onClick={() => fileInputRef.current?.click()}
              style={{ padding: '0.6rem', background: '#f6f7f8', border: 'none', borderRadius: '12px', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Image size={20} />
            </motion.button>
            <div style={{ width: '1px', height: '20px', background: '#edeff1' }} />
            <button
              type="button"
              onClick={() => setIsAnonymous(!isAnonymous)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1.2rem',
                borderRadius: '20px',
                border: '1px solid #edeff1',
                background: isAnonymous ? '#e0f2fe' : 'white',
                color: isAnonymous ? 'var(--muted-blue)' : 'var(--text-secondary)',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: '800'
              }}
            >
              {isAnonymous ? <ShieldCheck size={16} /> : <User size={16} />}
              {isAnonymous ? `${profile?.alias_name}` : 'Public Pulse'}
            </button>
          </div>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            type="submit"
            disabled={loading || uploadingMedia || (!content.trim() && !media)}
            style={{
              background: 'var(--kindred-gradient)',
              color: 'white',
              border: 'none',
              padding: '0.8rem 2.2rem',
              borderRadius: '30px',
              fontWeight: '900',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              opacity: (loading || uploadingMedia || (!content.trim() && !media)) ? 0.6 : 1,
              boxShadow: '0 8px 20px rgba(123, 45, 142, 0.2)',
              fontSize: '0.95rem'
            }}
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            {loading ? 'Pulsing...' : 'Pulse'}
          </motion.button>
        </div>
      </form>
    </motion.div>
  )
}

export default PostDraft

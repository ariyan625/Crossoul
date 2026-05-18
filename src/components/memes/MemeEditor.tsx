import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Send, RotateCcw, Loader2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'

export interface MemeTemplate {
  id: string
  name: string
  image_url: string
  scope?: string
  use_count?: number
}

interface Props {
  template: MemeTemplate
  onClose: () => void
  onSend: (publicUrl: string) => void
}

const FONTS = [
  { id: 'impact',     label: 'Classic', css: '"Impact", "Anton", "Arial Black", sans-serif' },
  { id: 'comic',      label: 'Casual',  css: '"Comic Sans MS", "Chalkboard SE", cursive' },
  { id: 'mono',       label: 'Mono',    css: '"Courier New", monospace' },
  { id: 'sans',       label: 'Sharp',   css: '"Inter", system-ui, sans-serif' },
]

const MAX_CANVAS_W = 900

const MemeEditor: React.FC<Props> = ({ template, onClose, onSend }) => {
  const { user } = useAuth()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [top, setTop] = useState('')
  const [bottom, setBottom] = useState('')
  const [fontIdx, setFontIdx] = useState(0)
  const [sending, setSending] = useState(false)
  const [imgReady, setImgReady] = useState(false)
  const [imgError, setImgError] = useState(false)

  // Load template image with CORS so canvas isn't tainted
  useEffect(() => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => { imgRef.current = img; setImgReady(true); setImgError(false) }
    img.onerror = () => { setImgError(true); setImgReady(false) }
    img.src = template.image_url
    return () => { imgRef.current = null }
  }, [template.image_url])

  // Re-render whenever inputs change
  useEffect(() => {
    if (!imgReady || !canvasRef.current || !imgRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const img = imgRef.current

    // Fit canvas to image, clamped to MAX_CANVAS_W for memory
    const scale = Math.min(1, MAX_CANVAS_W / img.width)
    const w = Math.round(img.width * scale)
    const h = Math.round(img.height * scale)
    canvas.width = w
    canvas.height = h
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)

    const fontSize = Math.max(28, Math.round(w * 0.078))
    const stroke = Math.max(2, Math.round(fontSize * 0.12))
    ctx.font = `900 ${fontSize}px ${FONTS[fontIdx].css}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.lineJoin = 'round'

    drawText(ctx, top.toUpperCase(), w / 2, fontSize * 0.3, w * 0.92, fontSize, stroke, 'top')
    drawText(ctx, bottom.toUpperCase(), w / 2, h - fontSize * 1.2, w * 0.92, fontSize, stroke, 'bottom')
  }, [top, bottom, fontIdx, imgReady])

  const handleSend = async () => {
    if (!user || !canvasRef.current || sending) return
    setSending(true)
    const blob: Blob | null = await new Promise(resolve =>
      canvasRef.current!.toBlob(b => resolve(b), 'image/jpeg', 0.92),
    )
    if (!blob) { setSending(false); return }
    const path = `${user.id}/${Date.now()}-meme.jpg`
    const { error } = await supabase.storage.from('post-media').upload(path, blob, { contentType: 'image/jpeg' })
    if (error) { setSending(false); return }
    const { data } = supabase.storage.from('post-media').getPublicUrl(path)
    await supabase.rpc('bump_meme_use', { p_template_id: template.id })
    onSend(data.publicUrl)
    setSending(false)
  }

  const reset = () => { setTop(''); setBottom(''); setFontIdx(0) }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 1200,
          background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
        }}
      >
        <motion.div
          onClick={e => e.stopPropagation()}
          initial={{ scale: 0.92, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 12 }}
          transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          style={{
            background: 'var(--bg-1)', borderRadius: 'var(--r-xl)',
            width: '100%', maxWidth: 460, maxHeight: '92vh',
            display: 'flex', flexDirection: 'column',
            border: '1px solid var(--sep-2)', boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--sep-2)' }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.06em', margin: 0 }}>MAKE A MEME</p>
              <p style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-1)', margin: '0.15rem 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{template.name}</p>
            </div>
            <button onClick={onClose} style={iconBtn}><X size={18} strokeWidth={2.2} /></button>
          </div>

          {/* Canvas preview */}
          <div style={{ background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 240, position: 'relative' }}>
            {!imgReady && !imgError && (
              <div style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: 8, padding: '2rem 0', fontSize: '0.85rem' }}>
                <Loader2 size={14} className="animate-spin" /> Loading…
              </div>
            )}
            {imgError && (
              <div style={{ color: '#fca5a5', fontSize: '0.85rem', padding: '2rem 1rem', textAlign: 'center' }}>
                Couldn't load template. Try another.
              </div>
            )}
            <canvas
              ref={canvasRef}
              style={{
                width: '100%', height: 'auto', display: imgReady ? 'block' : 'none',
                maxHeight: '50vh', objectFit: 'contain',
              }}
            />
          </div>

          {/* Controls */}
          <div style={{ padding: '0.875rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.625rem', overflowY: 'auto' }}>
            <input
              value={top}
              onChange={e => setTop(e.target.value.slice(0, 60))}
              placeholder="Top text"
              maxLength={60}
              style={inputStyle}
            />
            <input
              value={bottom}
              onChange={e => setBottom(e.target.value.slice(0, 60))}
              placeholder="Bottom text"
              maxLength={60}
              style={inputStyle}
            />
            <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 2 }}>
              {FONTS.map((f, i) => (
                <button
                  key={f.id}
                  onClick={() => setFontIdx(i)}
                  style={{
                    flexShrink: 0, padding: '0.42rem 0.8rem', borderRadius: 999,
                    border: '1px solid',
                    borderColor: fontIdx === i ? 'var(--text-1)' : 'var(--sep-2)',
                    background: fontIdx === i ? 'var(--text-1)' : 'var(--bg-2)',
                    color: fontIdx === i ? 'var(--bg-1)' : 'var(--text-2)',
                    fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer',
                    fontFamily: 'var(--font)',
                  }}
                >{f.label}</button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.55rem', padding: '0.75rem 1rem 1rem', borderTop: '1px solid var(--sep-2)' }}>
            <button onClick={reset} style={{ ...secondaryBtn, flex: 1 }}>
              <RotateCcw size={14} strokeWidth={2.2} /> Reset
            </button>
            <button
              onClick={handleSend}
              disabled={!imgReady || sending || (!top && !bottom)}
              style={{
                flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '0.7rem', borderRadius: 'var(--r-lg)',
                border: 'none',
                background: (!imgReady || sending || (!top && !bottom)) ? 'var(--bg-3)' : 'var(--accent)',
                color: (!imgReady || sending || (!top && !bottom)) ? 'var(--text-3)' : 'var(--accent-fg)',
                fontWeight: 800, fontSize: '0.92rem',
                cursor: (!imgReady || sending || (!top && !bottom)) ? 'default' : 'pointer',
                fontFamily: 'var(--font)',
              }}
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} strokeWidth={2.2} />}
              {sending ? 'Sending…' : 'Send meme'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

// Text draw with auto-wrap (word boundaries) — stroked outline + white fill
function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineH: number,
  stroke: number,
  anchor: 'top' | 'bottom',
) {
  if (!text) return
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const trial = cur ? cur + ' ' + w : w
    if (ctx.measureText(trial).width <= maxWidth) cur = trial
    else { if (cur) lines.push(cur); cur = w }
  }
  if (cur) lines.push(cur)
  const renderLines = anchor === 'bottom' ? lines.slice() : lines
  if (anchor === 'bottom') {
    // Bottom-anchor: shift up by total stack height
    startY = startY - lineH * (renderLines.length - 1)
  }
  ctx.strokeStyle = '#000'
  ctx.fillStyle = '#fff'
  ctx.lineWidth = stroke
  renderLines.forEach((line, i) => {
    const y = startY + i * lineH
    ctx.strokeText(line, cx, y)
    ctx.fillText(line, cx, y)
  })
}

const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none', cursor: 'pointer',
  background: 'var(--bg-2)', color: 'var(--text-2)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.65rem 0.85rem',
  borderRadius: 'var(--r-lg)', border: '1px solid var(--sep-2)',
  background: 'var(--bg-2)', color: 'var(--text-1)',
  fontFamily: 'var(--font)', fontSize: '0.92rem', outline: 'none',
  boxSizing: 'border-box',
}
const secondaryBtn: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
  padding: '0.7rem', borderRadius: 'var(--r-lg)',
  border: '1px solid var(--sep-2)', background: 'transparent',
  color: 'var(--text-2)', fontWeight: 700, fontSize: '0.85rem',
  cursor: 'pointer', fontFamily: 'var(--font)',
}

export default MemeEditor

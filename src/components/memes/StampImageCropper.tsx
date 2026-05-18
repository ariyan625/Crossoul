import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Check, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'

interface Props {
  file: File
  // Output aspect ratio of the cropped image. Defaults to 4:5 (stamp card aspect).
  aspect?: { w: number; h: number }
  // Output resolution (longest side). Higher = sharper, larger upload.
  outputSize?: number
  onCancel: () => void
  onCropped: (blob: Blob) => void
}

const FRAME_W = 320
const FRAME_H = 400

const StampImageCropper: React.FC<Props> = ({
  file, aspect = { w: 4, h: 5 }, outputSize = 1000,
  onCancel, onCropped,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [scale, setScale] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [minScale, setMinScale] = useState(1)
  const [busy, setBusy] = useState(false)

  // Derived display dims (always 4:5 portrait box)
  const frameW = FRAME_W
  const frameH = FRAME_W * (aspect.h / aspect.w)

  // Load image
  useEffect(() => {
    const url = URL.createObjectURL(file)
    const i = new Image()
    i.onload = () => {
      setImg(i)
      // Auto-fit: cover the frame (no empty edges)
      const min = Math.max(frameW / i.width, frameH / i.height)
      setMinScale(min)
      setScale(min)
      setOffset({ x: 0, y: 0 })
    }
    i.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  // Re-draw on any state change
  useEffect(() => {
    if (!img || !canvasRef.current) return
    const ctx = canvasRef.current.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, frameW, frameH)
    ctx.save()
    ctx.translate(frameW / 2 + offset.x, frameH / 2 + offset.y)
    ctx.rotate((rotation * Math.PI) / 180)
    ctx.scale(scale, scale)
    ctx.drawImage(img, -img.width / 2, -img.height / 2)
    ctx.restore()
  }, [img, scale, rotation, offset, frameW, frameH])

  // ── pan: mouse + touch ────────────────────────────────────
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const pinch = useRef<{ dist: number; scale: number } | null>(null)

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    setOffset({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) })
  }
  const onPointerUp = (e: React.PointerEvent) => {
    drag.current = null
    try { (e.target as HTMLElement).releasePointerCapture(e.pointerId) } catch {}
  }

  // Wheel zoom
  const onWheel = (e: React.WheelEvent) => {
    const delta = -e.deltaY * 0.0015
    const next = clamp(scale * (1 + delta), minScale * 0.6, minScale * 6)
    setScale(next)
  }

  // Pinch zoom (touch)
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinch.current = { dist: touchDist(e), scale }
    }
  }
  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinch.current) {
      const next = clamp(pinch.current.scale * (touchDist(e) / pinch.current.dist), minScale * 0.6, minScale * 6)
      setScale(next)
    }
  }
  const onTouchEnd = () => { pinch.current = null }

  const resetView = () => {
    setRotation(0); setOffset({ x: 0, y: 0 }); setScale(minScale)
  }

  const rotateBy = (deg: number) => setRotation(r => (r + deg + 360) % 360)

  const exportCropped = async () => {
    if (!img || busy) return
    setBusy(true)
    const scaleUp = outputSize / Math.max(frameW, frameH)
    const outW = Math.round(frameW * scaleUp)
    const outH = Math.round(frameH * scaleUp)
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, outW, outH)
    ctx.save()
    ctx.translate(outW / 2 + offset.x * scaleUp, outH / 2 + offset.y * scaleUp)
    ctx.rotate((rotation * Math.PI) / 180)
    ctx.scale(scale * scaleUp, scale * scaleUp)
    ctx.drawImage(img, -img.width / 2, -img.height / 2)
    ctx.restore()
    canvas.toBlob(blob => {
      if (blob) onCropped(blob)
      setBusy(false)
    }, 'image/jpeg', 0.92)
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onCancel}
        style={{
          position: 'fixed', inset: 0, zIndex: 1400,
          background: 'rgba(0,0,0,0.88)',
          backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
        }}
      >
        <motion.div
          onClick={e => e.stopPropagation()}
          initial={{ scale: 0.92, y: 14 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 14 }}
          style={{
            background: 'var(--bg-1)', borderRadius: 'var(--r-xl)',
            width: '100%', maxWidth: 380,
            border: '1px solid var(--sep-2)', boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--sep-2)' }}>
            <div>
              <p style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-3)', letterSpacing: '0.08em', margin: 0 }}>CROP &amp; ROTATE</p>
              <p style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-1)', margin: '0.15rem 0 0' }}>Frame your stamp</p>
            </div>
            <button onClick={onCancel} style={iconBtn}><X size={18} strokeWidth={2.2} /></button>
          </div>

          {/* Canvas frame */}
          <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem', background: 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.06), transparent 70%)' }}>
            <div
              onWheel={onWheel}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              style={{
                width: frameW, height: frameH,
                position: 'relative',
                borderRadius: 14,
                overflow: 'hidden',
                border: '2px solid #fff',
                boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)',
                cursor: drag.current ? 'grabbing' : 'grab',
                touchAction: 'none',
                background: '#000',
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <canvas ref={canvasRef} width={frameW} height={frameH} style={{ display: 'block', width: '100%', height: '100%' }} />
              {/* Rule-of-thirds grid */}
              <svg width={frameW} height={frameH} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.35 }}>
                <line x1={frameW / 3} y1={0} x2={frameW / 3} y2={frameH} stroke="#fff" strokeWidth="1" />
                <line x1={2 * frameW / 3} y1={0} x2={2 * frameW / 3} y2={frameH} stroke="#fff" strokeWidth="1" />
                <line x1={0} y1={frameH / 3} x2={frameW} y2={frameH / 3} stroke="#fff" strokeWidth="1" />
                <line x1={0} y1={2 * frameH / 3} x2={frameW} y2={2 * frameH / 3} stroke="#fff" strokeWidth="1" />
              </svg>
            </div>
          </div>

          {/* Zoom slider */}
          <div style={{ padding: '0 1rem 0.5rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <ZoomOut size={16} strokeWidth={2} color="var(--text-3)" />
            <input
              type="range"
              min={minScale * 0.6}
              max={minScale * 6}
              step={0.01}
              value={scale}
              onChange={e => setScale(parseFloat(e.target.value))}
              style={{ flex: 1, accentColor: 'var(--text-1)' }}
            />
            <ZoomIn size={16} strokeWidth={2} color="var(--text-3)" />
          </div>

          {/* Rotation slider + buttons */}
          <div style={{ padding: '0 1rem 0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={() => rotateBy(-90)} style={squareBtn} aria-label="Rotate left">
                <RotateCcw size={16} strokeWidth={2.2} />
              </button>
              <input
                type="range"
                min={-180} max={180} step={1}
                value={rotation > 180 ? rotation - 360 : rotation}
                onChange={e => setRotation((parseFloat(e.target.value) + 360) % 360)}
                style={{ flex: 1, accentColor: 'var(--text-1)' }}
              />
              <button onClick={() => rotateBy(90)} style={squareBtn} aria-label="Rotate right">
                <RotateCw size={16} strokeWidth={2.2} />
              </button>
            </div>
            <p style={{ textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-3)', marginTop: 4, fontFamily: 'var(--font)' }}>
              {Math.round(rotation > 180 ? rotation - 360 : rotation)}°
            </p>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.55rem', padding: '0.75rem 1rem 1rem', borderTop: '1px solid var(--sep-2)' }}>
            <button onClick={resetView} style={{
              flex: 1, padding: '0.7rem', borderRadius: 'var(--r-lg)',
              border: '1px solid var(--sep-2)', background: 'transparent',
              color: 'var(--text-2)', fontWeight: 700, fontSize: '0.85rem',
              cursor: 'pointer', fontFamily: 'var(--font)',
            }}>Reset</button>
            <button
              onClick={exportCropped}
              disabled={busy || !img}
              style={{
                flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '0.7rem', borderRadius: 'var(--r-lg)', border: 'none',
                background: busy ? 'var(--bg-3)' : 'var(--accent)',
                color: busy ? 'var(--text-3)' : 'var(--accent-fg)',
                fontWeight: 800, fontSize: '0.92rem',
                cursor: busy ? 'default' : 'pointer', fontFamily: 'var(--font)',
              }}
            >
              <Check size={14} strokeWidth={2.4} /> {busy ? 'Saving…' : 'Use this crop'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
function touchDist(e: React.TouchEvent) {
  const [a, b] = [e.touches[0], e.touches[1]]
  const dx = a.clientX - b.clientX
  const dy = a.clientY - b.clientY
  return Math.hypot(dx, dy)
}

const iconBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, border: 'none', cursor: 'pointer',
  background: 'var(--bg-2)', color: 'var(--text-2)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}
const squareBtn: React.CSSProperties = {
  width: 36, height: 36, borderRadius: 10, border: '1px solid var(--sep-2)', cursor: 'pointer',
  background: 'var(--bg-2)', color: 'var(--text-2)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}

export default StampImageCropper

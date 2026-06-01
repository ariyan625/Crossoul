import React, { useRef, useState } from 'react'

const THRESHOLD = 72

interface Props {
  onRefresh: () => Promise<void>
  children: React.ReactNode
  disabled?: boolean
}

// The app shell scrolls internally (<main>), not this component — so gate the
// pull on the nearest scrollable ancestor being at the top, not our own scrollTop.
function getScrollParent(node: HTMLElement | null): HTMLElement {
  let el = node?.parentElement ?? null
  while (el) {
    const oy = getComputedStyle(el).overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return el
    el = el.parentElement
  }
  return (document.scrollingElement as HTMLElement) || document.documentElement
}

const PullToRefresh: React.FC<Props> = ({ onRefresh, children, disabled }) => {
  const [pullY, setPullY] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const startY = useRef(0)
  const pulling = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const onTouchStart = (e: React.TouchEvent) => {
    if (disabled || refreshing) return
    if (getScrollParent(containerRef.current).scrollTop > 2) return
    startY.current = e.touches[0].clientY
    pulling.current = true
  }

  const onTouchMove = (e: React.TouchEvent) => {
    if (!pulling.current || refreshing) return
    const delta = e.touches[0].clientY - startY.current
    if (delta <= 0) { pulling.current = false; return }
    setPullY(Math.min(delta * 0.45, THRESHOLD + 16))
  }

  const onTouchEnd = async () => {
    if (!pulling.current) return
    pulling.current = false
    if (pullY >= THRESHOLD && !refreshing) {
      setRefreshing(true)
      setPullY(THRESHOLD)
      try { await onRefresh() } finally {
        setRefreshing(false)
        setPullY(0)
      }
    } else {
      setPullY(0)
    }
  }

  const progress = Math.min(pullY / THRESHOLD, 1)

  return (
    <div
      ref={containerRef}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      style={{ position: 'relative' }}
    >
      {/* Pull indicator */}
      {(pullY > 4 || refreshing) && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20,
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          height: pullY, overflow: 'hidden',
          transition: refreshing ? 'none' : 'height 0.25s cubic-bezier(0.4,0,0.2,1)',
          pointerEvents: 'none',
        }}>
          <div style={{
            width: 28, height: 28,
            border: `2px solid var(--sep)`,
            borderTopColor: `var(--text-1)`,
            borderRadius: '50%',
            opacity: progress,
            transform: `rotate(${refreshing ? 0 : progress * 360}deg)`,
            animation: refreshing ? 'spin 0.7s linear infinite' : 'none',
          }} />
        </div>
      )}

      <div style={{
        transform: `translateY(${pullY}px)`,
        transition: pulling.current ? 'none' : 'transform 0.28s cubic-bezier(0.4,0,0.2,1)',
      }}>
        {children}
      </div>
    </div>
  )
}

export default PullToRefresh

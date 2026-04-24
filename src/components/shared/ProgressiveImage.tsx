import React, { useState } from 'react'

interface Props {
  src: string
  alt?: string
  style?: React.CSSProperties
  borderRadius?: string | number
}

const ProgressiveImage: React.FC<Props> = ({ src, alt = '', style, borderRadius = 0 }) => {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius, background: 'var(--bg-3)', ...style }}>
      {/* Shimmer placeholder */}
      {!loaded && !error && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(90deg, var(--bg-3) 25%, var(--bg-4) 50%, var(--bg-3) 75%)',
          backgroundSize: '200% 100%',
          animation: 'shimmer-img 1.4s ease-in-out infinite',
        }} />
      )}

      {!error && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          style={{
            width: '100%', display: 'block',
            opacity: loaded ? 1 : 0,
            transition: 'opacity 0.28s ease',
          }}
        />
      )}

      {error && (
        <div style={{
          height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--text-4)', fontSize: '0.75rem',
        }}>
          Failed to load
        </div>
      )}

      <style>{`
        @keyframes shimmer-img {
          0%   { background-position: -200% 0 }
          100% { background-position:  200% 0 }
        }
      `}</style>
    </div>
  )
}

export default ProgressiveImage

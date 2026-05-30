const MAX_DIMENSION = 1280
const QUALITY = 0.7
const SKIP_BELOW = 60 * 1024 // already small → leave it

// Resize + re-encode to WebP (falls back to JPEG). Always processes anything
// over ~60KB, even if its dimensions are already small (a 1000px 3MB PNG).
export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  if (file.size < SKIP_BELOW) return file

  return new Promise((resolve) => {
    const img = new window.Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img

      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        if (width > height) { height = Math.round((height * MAX_DIMENSION) / width); width = MAX_DIMENSION }
        else { width = Math.round((width * MAX_DIMENSION) / height); height = MAX_DIMENSION }
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) { resolve(file); return }
      ctx.drawImage(img, 0, 0, width, height)

      const webpOk = canvas.toDataURL('image/webp').startsWith('data:image/webp')
      const type = webpOk ? 'image/webp' : 'image/jpeg'
      const ext = webpOk ? 'webp' : 'jpg'
      const base = file.name.replace(/\.[^.]+$/, '')

      canvas.toBlob(
        (blob) => {
          // Keep the original if compression somehow made it bigger
          if (!blob || blob.size >= file.size) { resolve(file); return }
          resolve(new File([blob], `${base}.${ext}`, { type, lastModified: Date.now() }))
        },
        type,
        QUALITY
      )
    }

    img.onerror = () => { URL.revokeObjectURL(url); resolve(file) }
    img.src = url
  })
}

/* Shared animation presets — use these everywhere instead of inline values */

export const ease = [0.4, 0, 0.2, 1] as const

export const spring = { type: 'spring', stiffness: 380, damping: 30 } as const

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit:    { opacity: 0 },
  transition: { duration: 0.18, ease },
}

export const slideUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit:    { opacity: 0, y: 4 },
  transition: { duration: 0.22, ease },
}

export const slideRight = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit:    { opacity: 0, x: 8 },
  transition: { duration: 0.22, ease },
}

export const popIn = {
  initial: { opacity: 0, scale: 0.96, y: 6 },
  animate: { opacity: 1, scale: 1,    y: 0 },
  exit:    { opacity: 0, scale: 0.96 },
  transition: { duration: 0.18, ease },
}

export const messagePop = {
  initial: { scale: 0.96, opacity: 0, y: 6 },
  animate: { scale: 1,    opacity: 1, y: 0 },
  transition: { duration: 0.16, ease },
}

const vibe = (ms: number | number[]) => {
  try { navigator.vibrate?.(ms) } catch {}
}

export const hapticLight   = () => vibe(8)
export const hapticMedium  = () => vibe(20)
export const hapticSuccess = () => vibe([12, 60, 12])
export const hapticError   = () => vibe([20, 40, 20, 40, 20])

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type RedeemedCafe = { id: string; name: string; cover_url?: string | null; image_url?: string | null }

// Subscribes to coupons UPDATE for the current user. When a coupon flips
// to is_redeemed=true, resolves the cafe row + fires a one-shot modal prompt.
// Skips cafes the user has already rated (best-effort — UI also dedupes per session).
export function useRedemptionWatcher(userId: string | undefined) {
  const [target, setTarget] = useState<RedeemedCafe | null>(null)
  const [seen, setSeen] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`redeem-watch:${userId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'coupons',
        filter: `user_id=eq.${userId}`,
      }, async (payload: any) => {
        const before = payload.old
        const after = payload.new
        // Only fire on the false→true transition
        if (!(after?.is_redeemed === true && before?.is_redeemed !== true)) return
        const cafeId: string = after.cafe_id
        if (!cafeId || seen.has(cafeId)) return

        // Skip if user has already rated this cafe
        const { data: existing } = await supabase
          .from('cafe_ratings')
          .select('id').eq('cafe_id', cafeId).eq('user_id', userId).maybeSingle()
        if (existing) { setSeen(prev => new Set(prev).add(cafeId)); return }

        const { data: cafe } = await supabase
          .from('cafes')
          .select('id, name, cover_url, image_url').eq('id', cafeId).maybeSingle()
        if (cafe) {
          setTarget(cafe as RedeemedCafe)
          setSeen(prev => new Set(prev).add(cafeId))
        }
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [userId, seen])

  return { target, dismiss: () => setTarget(null) }
}

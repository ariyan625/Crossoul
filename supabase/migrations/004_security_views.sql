-- ================================================================
-- CROSSOULS — Migration 004: Security Views & Atomic Functions
-- Run AFTER 003_functions_triggers.sql
-- ================================================================


-- ================================================================
-- VIEW: posts_safe
--
-- Strips user_id for anonymous posts so the API never leaks the
-- real author of a pseudonymous pulse, even through network inspection.
--
-- Client usage: supabase.from('posts_safe') instead of 'posts'
-- The join  users(username)  works for non-anon posts (user_id IS NOT NULL)
-- and returns null for anon posts — which is the correct behavior since
-- PostList already guards the Connect button with !post.is_anonymous.
-- ================================================================
CREATE OR REPLACE VIEW public.posts_safe
WITH (security_barrier = true)  -- prevents predicate push-down leaking user_id
AS
SELECT
  id,
  campus_id,
  CASE WHEN is_anonymous THEN NULL ELSE user_id END  AS user_id,
  content,
  media_url,
  media_type,
  is_anonymous,
  alias_name,
  score,
  created_at
FROM public.posts;

-- Expose to all authenticated and anonymous API callers
GRANT SELECT ON public.posts_safe TO anon, authenticated;


-- ================================================================
-- FUNCTION: create_reservation_atomic
--
-- Uses SELECT ... FOR UPDATE to lock the timeslot row-set before
-- inserting, preventing two simultaneous bookings from each seeing
-- v_booked = 0 and both succeeding when only one slot remains.
--
-- Client call:
--   const { data, error } = await supabase.rpc('create_reservation_atomic', {
--     p_user_id:      user.id,
--     p_cafe_id:      cafe.id,
--     p_scheduled_at: scheduledAt.toISOString(),
--     p_seats:        seats,
--   })
-- ================================================================
CREATE OR REPLACE FUNCTION public.create_reservation_atomic(
  p_user_id      UUID,
  p_cafe_id      UUID,
  p_scheduled_at TIMESTAMPTZ,
  p_seats        INTEGER
)
RETURNS public.reservations
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_booked   INTEGER;
  v_capacity INTEGER := 20;   -- seats available per timeslot; make this a cafe column later
  v_result   public.reservations;
BEGIN
  -- Acquire advisory lock on (cafe_id, hour-bucket) to prevent
  -- concurrent transactions racing through the capacity check
  PERFORM pg_advisory_xact_lock(
    hashtext(p_cafe_id::text || date_trunc('hour', p_scheduled_at)::text)
  );

  -- Count already-booked seats for this cafe + exact timeslot
  SELECT COALESCE(SUM(seats), 0) INTO v_booked
  FROM public.reservations
  WHERE cafe_id      = p_cafe_id
    AND scheduled_at = p_scheduled_at
    AND status NOT IN ('cancelled', 'no_show');

  IF (v_booked + p_seats) > v_capacity THEN
    RAISE EXCEPTION 'SLOT_FULL: No capacity left for this time slot (% of % seats taken)',
      v_booked, v_capacity;
  END IF;

  INSERT INTO public.reservations (user_id, cafe_id, scheduled_at, seats, status)
  VALUES (p_user_id, p_cafe_id, p_scheduled_at, p_seats, 'confirmed')
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

-- Grant to authenticated users so the client can call it via rpc()
GRANT EXECUTE ON FUNCTION public.create_reservation_atomic TO authenticated;


-- ================================================================
-- STORAGE BUCKETS
-- ================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'post-media',
  'post-media',
  true,
  52428800,  -- 50 MB
  ARRAY['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,   -- 5 MB
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- post-media: anyone can read; authenticated users can upload
DROP POLICY IF EXISTS "post_media_select_public"        ON storage.objects;
DROP POLICY IF EXISTS "post_media_insert_authenticated" ON storage.objects;
DROP POLICY IF EXISTS "post_media_delete_own"           ON storage.objects;
DROP POLICY IF EXISTS "avatars_select_public"           ON storage.objects;
DROP POLICY IF EXISTS "avatars_insert_own"              ON storage.objects;
DROP POLICY IF EXISTS "avatars_update_own"              ON storage.objects;

CREATE POLICY "post_media_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'post-media');

CREATE POLICY "post_media_insert_authenticated"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'post-media' AND auth.uid() IS NOT NULL);

CREATE POLICY "post_media_delete_own"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'post-media' AND auth.uid()::text = (storage.foldername(name))[1]);

-- avatars: anyone can read; users can only write to their own folder
CREATE POLICY "avatars_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_insert_own"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "avatars_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

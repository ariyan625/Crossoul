-- ================================================================
-- 032: Cafe location coords + ratings table
--
-- Adds:
--   1. cafes.lat, cafes.lng — pinpoint coordinates for distance
--      calc and "near me" filtering. Nullable so existing rows
--      stay valid; owners fill them in via the dashboard.
--   2. cafes.rating_avg, cafes.rating_count — denormalized for
--      cheap card rendering. Kept in sync by a trigger on the
--      cafe_ratings table.
--   3. cafe_ratings — one row per (user, cafe) with 1-5 stars
--      and an optional comment. Replaces previous rating if same
--      user re-rates (UPSERT semantics via UNIQUE constraint).
-- ================================================================

-- 1. Add coords + rating cache columns
ALTER TABLE public.cafes
  ADD COLUMN IF NOT EXISTS lat          DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng          DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS rating_avg   NUMERIC(2,1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_count INTEGER     NOT NULL DEFAULT 0;

-- 2. cafe_ratings table
CREATE TABLE IF NOT EXISTS public.cafe_ratings (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id    UUID        NOT NULL REFERENCES public.cafes(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stars      SMALLINT    NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment    TEXT        CHECK (char_length(comment) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cafe_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_cafe_ratings_cafe ON public.cafe_ratings (cafe_id);

ALTER TABLE public.cafe_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ratings_read_public"      ON public.cafe_ratings;
DROP POLICY IF EXISTS "ratings_manage_own"       ON public.cafe_ratings;
CREATE POLICY "ratings_read_public" ON public.cafe_ratings FOR SELECT USING (true);
CREATE POLICY "ratings_manage_own"  ON public.cafe_ratings FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 3. Trigger: recompute cafes.rating_avg + rating_count after any
--    INSERT/UPDATE/DELETE on cafe_ratings.
CREATE OR REPLACE FUNCTION public.refresh_cafe_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_cafe UUID;
BEGIN
  target_cafe := COALESCE(NEW.cafe_id, OLD.cafe_id);
  UPDATE public.cafes
  SET rating_avg = COALESCE((
        SELECT ROUND(AVG(stars)::numeric, 1)
        FROM public.cafe_ratings WHERE cafe_id = target_cafe
      ), 0),
      rating_count = (
        SELECT COUNT(*) FROM public.cafe_ratings WHERE cafe_id = target_cafe
      )
  WHERE id = target_cafe;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_refresh_cafe_rating ON public.cafe_ratings;
CREATE TRIGGER trg_refresh_cafe_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.cafe_ratings
  FOR EACH ROW EXECUTE FUNCTION public.refresh_cafe_rating();

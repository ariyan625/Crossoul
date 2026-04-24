-- 7. Physical Liquidity (Cafe Bridge)
CREATE TABLE IF NOT EXISTS public.cafes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  location TEXT,
  image_url TEXT,
  vibe_tags TEXT[], -- e.g. ['Quiet', 'Jazz', 'Mindful']
  discount_percent INTEGER DEFAULT 10,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  cafe_id UUID REFERENCES public.cafes(id) ON DELETE CASCADE,
  scheduled_at TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'confirmed', -- confirmed, completed, cancelled
  seats INTEGER DEFAULT 1,
  kindred_partner_id UUID REFERENCES public.users(id) ON DELETE SET NULL, -- Optional partner invite
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  cafe_id UUID REFERENCES public.cafes(id) ON DELETE CASCADE,
  reservation_id UUID REFERENCES public.reservations(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  is_redeemed BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours'),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Update RLS for Partner Access
DROP POLICY IF EXISTS "Partners can view reservations for their cafes" ON public.reservations;
CREATE POLICY "Partners can view reservations for their cafes" ON public.reservations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.cafes 
      WHERE id = public.reservations.cafe_id AND owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Partners can view and update coupons for their cafes" ON public.coupons;
CREATE POLICY "Partners can view and update coupons for their cafes" ON public.coupons
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.cafes 
      WHERE id = public.coupons.cafe_id AND owner_id = auth.uid()
    )
  );

-- Enable RLS
ALTER TABLE public.cafes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Cafes are viewable by everyone" ON public.cafes;
CREATE POLICY "Cafes are viewable by everyone" ON public.cafes FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can manage own reservations" ON public.reservations;
CREATE POLICY "Users can manage own reservations" ON public.reservations 
  FOR ALL USING (auth.uid() = user_id OR auth.uid() = kindred_partner_id);

DROP POLICY IF EXISTS "Users can manage own coupons" ON public.coupons;
CREATE POLICY "Users can manage own coupons" ON public.coupons FOR ALL USING (auth.uid() = user_id);

-- Dummy Cafes for Initial Launch
INSERT INTO public.cafes (name, description, location, vibe_tags, campus_id)
SELECT 'The Library Nook', 'Quiet study vibes with premium roast.', 'Near North Gate', ARRAY['Quiet', 'Organic', 'Mindful'], id
FROM public.campuses WHERE name LIKE '%Harvard%' LIMIT 1;

INSERT INTO public.cafes (name, description, location, vibe_tags, campus_id)
SELECT 'Resonance Roasts', 'Jazz beats and high-energy pulses.', 'Main Square', ARRAY['Jazz', 'High Energy', 'Social'], id
FROM public.campuses WHERE name LIKE '%Harvard%' LIMIT 1;

INSERT INTO public.cafes (name, description, location, vibe_tags, campus_id)
SELECT 'Kindred Coffee', 'A dedicated space for digital-physical bridge events.', 'Student Center', ARRAY['Modern', 'Social', 'Collaborative'], id
FROM public.campuses WHERE name LIKE '%Harvard%' LIMIT 1;

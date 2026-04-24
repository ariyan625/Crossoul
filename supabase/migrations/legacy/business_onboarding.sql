-- 8. Business Account & Verification Engine
CREATE TABLE IF NOT EXISTS public.partner_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  license_type TEXT NOT NULL, -- e.g., 'FSSAI', 'GST'
  license_number TEXT NOT NULL,
  status TEXT DEFAULT 'pending', -- pending, approved, rejected
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  UNIQUE(user_id, license_type)
);

-- Update user role column if not exists
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='role') THEN
    ALTER TABLE public.users ADD COLUMN role TEXT DEFAULT 'student';
  END IF;
END $$;

-- Update Cafes to handle ownership and hours
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='cafes' AND column_name='owner_id') THEN
    ALTER TABLE public.cafes ADD COLUMN owner_id UUID REFERENCES public.users(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='cafes' AND column_name='operating_hours') THEN
    ALTER TABLE public.cafes ADD COLUMN operating_hours JSONB DEFAULT '{}';
  END IF;
END $$;

-- Policies for verifications
ALTER TABLE public.partner_verifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own verifications" ON public.partner_verifications;
CREATE POLICY "Users can manage own verifications" ON public.partner_verifications 
  FOR ALL USING (auth.uid() = user_id);

-- Update RLS for cafes to allow owner management
DROP POLICY IF EXISTS "Owners can update own cafes" ON public.cafes;
CREATE POLICY "Owners can update own cafes" ON public.cafes 
  FOR UPDATE USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Partners can insert own cafes" ON public.cafes;
CREATE POLICY "Partners can insert own cafes" ON public.cafes 
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

-- Automated Approval Logic for Development
CREATE OR REPLACE FUNCTION public.auto_approve_partner() 
RETURNS TRIGGER AS $$
BEGIN
  -- Mark verification as approved instantly for development
  UPDATE public.partner_verifications SET status = 'approved', verified_at = NOW() WHERE id = NEW.id;
  -- Set user role to partner
  UPDATE public.users SET role = 'partner' WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_partner_submit ON public.partner_verifications;
CREATE TRIGGER on_partner_submit
  AFTER INSERT ON public.partner_verifications
  FOR EACH ROW EXECUTE FUNCTION public.auto_approve_partner();
-- Enable Realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE cafes;

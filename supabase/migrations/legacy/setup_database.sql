-- CROSSOULS Unified Database Setup
-- Run this script in your Supabase SQL Editor to initialize the entire social engine.

-- 1. Profiles & Identity
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  bio TEXT,
  alias_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.users;
CREATE POLICY "Profiles are viewable by everyone" ON public.users FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
CREATE POLICY "Users can update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, username, alias_name)
  VALUES (
    new.id, 
    new.email, 
    SPLIT_PART(new.email, '@', 1) || '_' || FLOOR(RANDOM() * 1000)::TEXT,
    'Kindred_' || FLOOR(RANDOM() * 10000)::TEXT
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. University Circles (Campuses)
CREATE TABLE IF NOT EXISTS public.campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT, -- e.g., 'apeejay.edu'
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Campuses are viewable by everyone" ON public.campuses;
CREATE POLICY "Campuses are viewable by everyone" ON public.campuses FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create campuses" ON public.campuses;
CREATE POLICY "Users can create campuses" ON public.campuses FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- 3. Memberships
CREATE TABLE IF NOT EXISTS public.campus_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, campus_id)
);

ALTER TABLE public.campus_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can see own memberships" ON public.campus_memberships;
CREATE POLICY "Users can see own memberships" ON public.campus_memberships FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can join campuses" ON public.campus_memberships;
CREATE POLICY "Users can join campuses" ON public.campus_memberships FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 4. Posts (The Thought Square)
CREATE TABLE IF NOT EXISTS public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  campus_id UUID REFERENCES public.campuses(id) ON DELETE CASCADE, -- Can be NULL for Home/Global if allowed later
  content TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT FALSE,
  alias_name TEXT,
  resonance_score INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Posts are viewable by everyone" ON public.posts;
CREATE POLICY "Posts are viewable by everyone" ON public.posts FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create posts" ON public.posts;
CREATE POLICY "Users can create posts" ON public.posts FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 5. Comments (Infinite Tree Structure)
CREATE TABLE IF NOT EXISTS public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT FALSE,
  alias_name TEXT,
  reply_count INTEGER DEFAULT 0,
  depth_level INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure new columns exist for users who already had the table
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='comments' AND column_name='parent_id') THEN
    ALTER TABLE public.comments ADD COLUMN parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='comments' AND column_name='reply_count') THEN
    ALTER TABLE public.comments ADD COLUMN reply_count INTEGER DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='comments' AND column_name='depth_level') THEN
    ALTER TABLE public.comments ADD COLUMN depth_level INTEGER DEFAULT 0;
  END IF;
END $$;

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Comments are viewable by everyone" ON public.comments;
CREATE POLICY "Comments are viewable by everyone" ON public.comments FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can create comments" ON public.comments;
CREATE POLICY "Users can create comments" ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 5.1 Automated Reply Counter & Depth Calculator
CREATE OR REPLACE FUNCTION public.handle_nested_comment() 
RETURNS TRIGGER AS $$
BEGIN
  -- Set depth_level based on parent
  IF NEW.parent_id IS NOT NULL THEN
    NEW.depth_level := (SELECT depth_level + 1 FROM public.comments WHERE id = NEW.parent_id);
    
    -- Increment reply_count on parent
    UPDATE public.comments 
    SET reply_count = reply_count + 1 
    WHERE id = NEW.parent_id;
  ELSE
    NEW.depth_level := 0;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_comment_created ON public.comments;
CREATE TRIGGER on_comment_created
  BEFORE INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.handle_nested_comment();

-- 5.2 Handle Comment Deletion (Decrement Counter)
CREATE OR REPLACE FUNCTION public.handle_comment_deletion() 
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.parent_id IS NOT NULL THEN
    UPDATE public.comments 
    SET reply_count = GREATEST(0, reply_count - 1)
    WHERE id = OLD.parent_id;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_comment_deleted ON public.comments;
CREATE TRIGGER on_comment_deleted
  AFTER DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.handle_comment_deletion();

-- 6. Connections (Social Networking)
CREATE TABLE IF NOT EXISTS public.connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending', -- pending, connected, ignored
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(requester_id, receiver_id)
);

ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can see own connections" ON public.connections;
CREATE POLICY "Users can see own connections" ON public.connections FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can manage own connections" ON public.connections;
CREATE POLICY "Users can manage own connections" ON public.connections FOR ALL USING (auth.uid() = requester_id OR auth.uid() = receiver_id);

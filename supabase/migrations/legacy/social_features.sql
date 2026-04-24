-- Social Features: Comments & Connections (YouTube style)

-- 1. Comments table (1-level nesting support)
CREATE TABLE IF NOT EXISTS public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE, -- For replies
  content TEXT NOT NULL,
  is_anonymous BOOLEAN DEFAULT FALSE,
  alias_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Connections table (Social Networking)
CREATE TABLE IF NOT EXISTS public.connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending', -- pending, connected, ignored
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(requester_id, receiver_id)
);

-- 3. Enable RLS
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for Comments
CREATE POLICY "Comments are viewable by everyone" ON public.comments FOR SELECT USING (true);
CREATE POLICY "Users can create comments" ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 5. RLS Policies for Connections
CREATE POLICY "Users can see own connections" ON public.connections FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = receiver_id);
CREATE POLICY "Users can manage own connections" ON public.connections FOR ALL USING (auth.uid() = requester_id OR auth.uid() = receiver_id);

-- 6. Cleanup resonance system (if it was created in previous planning)
DROP TRIGGER IF EXISTS on_vote_change ON public.votes;
DROP FUNCTION IF EXISTS public.update_post_resonance();
DROP TABLE IF EXISTS public.votes;

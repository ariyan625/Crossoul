-- Resonance Engine (Upvoting/Downvoting)
-- Designed for high-integrity pseudonymity

-- 1. Votes table
CREATE TABLE IF NOT EXISTS public.votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  vote_type SMALLINT CHECK (vote_type IN (1, -1)), -- 1 for Up (Resonance), -1 for Down (Dissonance)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, post_id) -- One vote per user per post
);

-- 2. Enable RLS
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
-- SELECT: Users can see their own votes
CREATE POLICY "Users can see own votes" 
ON public.votes FOR SELECT 
USING (auth.uid() = user_id);

-- INSERT: Users can create their own votes
CREATE POLICY "Users can create own votes" 
ON public.votes FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- UPDATE: Users can change their vote
CREATE POLICY "Users can update own votes" 
ON public.votes FOR UPDATE 
USING (auth.uid() = user_id);

-- DELETE: Users can remove their vote
CREATE POLICY "Users can delete own votes" 
ON public.votes FOR DELETE 
USING (auth.uid() = user_id);


-- 4. Function to update post resonance_score automatically
CREATE OR REPLACE FUNCTION public.update_post_resonance()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts 
    SET resonance_score = resonance_score + NEW.vote_type
    WHERE id = NEW.post_id;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.posts 
    SET resonance_score = resonance_score - OLD.vote_type + NEW.vote_type
    WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts 
    SET resonance_score = resonance_score - OLD.vote_type
    WHERE id = OLD.post_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Trigger for resonance updates
DROP TRIGGER IF EXISTS on_vote_change ON public.votes;
CREATE TRIGGER on_vote_change
  AFTER INSERT OR UPDATE OR DELETE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.update_post_resonance();

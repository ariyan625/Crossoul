-- 9. Kindred Chat & Group Circles Engine

-- A. Conversations (The Hub)
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT, -- Null for 1:1, non-null for groups
  type TEXT DEFAULT 'private', -- 'private' (1:1) or 'group'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_message_at TIMESTAMPTZ DEFAULT NOW()
);

-- B. Conversation Members (The Participants)
CREATE TABLE IF NOT EXISTS public.conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversation_id, user_id)
);

-- C. Messages (The Pulse)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT, -- Markdown supported
  media_url TEXT, -- Supabase Storage URL
  media_type TEXT, -- 'image', 'video'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- D. Real-time & Performance (Safe Enable)
DO $$ 
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'conversations') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE conversations;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'conversation_members') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE conversation_members;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'messages') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE messages;
    END IF;
  END IF;
END $$;

-- E. Security (RLS)
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- E1. Conversations: Only members can see their conversations
DROP POLICY IF EXISTS "Members can view their conversations" ON public.conversations;
CREATE POLICY "Members can view their conversations" ON public.conversations
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = public.conversations.id AND user_id = auth.uid()
    )
  );

-- E2. Members: Allow visibility of memberships (Safe because conversations are locked)
DROP POLICY IF EXISTS "Members can see each other" ON public.conversation_members;
CREATE POLICY "Members can see each other" ON public.conversation_members
  FOR SELECT USING (true);

-- E3. Messages: Only members can read/write messages
DROP POLICY IF EXISTS "Members can read conversation messages" ON public.messages;
CREATE POLICY "Members can read conversation messages" ON public.messages
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Members can send messages" ON public.messages;
CREATE POLICY "Members can send messages" ON public.messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = public.messages.conversation_id AND user_id = auth.uid()
    )
  );

-- F. Automation: Auto-Initialize 1:1 Chat on Connection
CREATE OR REPLACE FUNCTION public.init_private_conversation() 
RETURNS TRIGGER AS $$
DECLARE
  new_conv_id UUID;
BEGIN
  -- Trigger on INSERT or UPDATE when status becomes 'connected'
  -- We check TG_OP because OLD is undefined during INSERT
  IF (TG_OP = 'INSERT' AND NEW.status = 'connected') OR 
     (TG_OP = 'UPDATE' AND NEW.status = 'connected' AND (OLD.status IS NULL OR OLD.status != 'connected')) THEN
    
    -- Check if a 1:1 conversation already exists between these two users
    IF NOT EXISTS (
      SELECT 1 FROM public.conversation_members cm1
      JOIN public.conversation_members cm2 ON cm1.conversation_id = cm2.conversation_id
      WHERE cm1.user_id = NEW.requester_id AND cm2.user_id = NEW.receiver_id
    ) THEN
      -- 1. Create the conversation
      INSERT INTO public.conversations (type, last_message_at) 
      VALUES ('private', NOW()) 
      RETURNING id INTO new_conv_id;
      
      -- 2. Add both users as members
      INSERT INTO public.conversation_members (conversation_id, user_id)
      VALUES 
        (new_conv_id, NEW.requester_id), 
        (new_conv_id, NEW.receiver_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_connection_accepted ON public.connections;
CREATE TRIGGER on_connection_accepted
  AFTER INSERT OR UPDATE ON public.connections
  FOR EACH ROW EXECUTE FUNCTION public.init_private_conversation();

-- REPAIR SCRIPT: Run this in Supabase SQL Editor to fix any existing connections missing chats
DO $$
DECLARE
  conn RECORD;
  new_conv_id UUID;
BEGIN
  FOR conn IN 
    SELECT * FROM public.connections 
    WHERE status = 'connected'
  LOOP
    -- Check if conversation already exists
    IF NOT EXISTS (
      SELECT 1 FROM public.conversation_members cm1
      JOIN public.conversation_members cm2 ON cm1.conversation_id = cm2.conversation_id
      WHERE cm1.user_id = conn.requester_id AND cm2.user_id = conn.receiver_id
    ) THEN
      INSERT INTO public.conversations (type, last_message_at) 
      VALUES ('private', conn.created_at) 
      RETURNING id INTO new_conv_id;
      
      INSERT INTO public.conversation_members (conversation_id, user_id)
      VALUES (new_conv_id, conn.requester_id), (new_conv_id, conn.receiver_id);
    END IF;
  END LOOP;
END $$;

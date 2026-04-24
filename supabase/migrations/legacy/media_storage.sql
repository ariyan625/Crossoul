-- media_storage.sql
-- Run this in Supabase SQL Editor to enable photo/video uploads

-- 1. Extend Posts table to support media
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='posts' AND column_name='media_url') THEN
    ALTER TABLE public.posts ADD COLUMN media_url TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='posts' AND column_name='media_type') THEN
    ALTER TABLE public.posts ADD COLUMN media_type TEXT; -- 'image' or 'video'
  END IF;
END $$;

-- 2. Initialize Storage Buckets
-- Ensure buckets exist (Supabase specific, might need UI but trying SQL)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('chat-media', 'chat-media', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('post-media', 'post-media', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Storage RLS Policies (Critical for Uploads!)
-- We allow any authenticated user to upload to these buckets
-- We allow anyone to view (public = true above, but policies reinforce)

DROP POLICY IF EXISTS "Authenticated users can upload chat media" ON storage.objects;
CREATE POLICY "Authenticated users can upload chat media" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'chat-media' AND 
    auth.role() = 'authenticated'
  );

DROP POLICY IF EXISTS "Authenticated users can upload post media" ON storage.objects;
CREATE POLICY "Authenticated users can upload post media" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'post-media' AND 
    auth.role() = 'authenticated'
  );

DROP POLICY IF EXISTS "Public can view chat media" ON storage.objects;
CREATE POLICY "Public can view chat media" ON storage.objects
  FOR SELECT USING (bucket_id = 'chat-media');

DROP POLICY IF EXISTS "Public can view post media" ON storage.objects;
CREATE POLICY "Public can view post media" ON storage.objects
  FOR SELECT USING (bucket_id = 'post-media');

DROP POLICY IF EXISTS "Users can delete own media" ON storage.objects;
CREATE POLICY "Users can delete own media" ON storage.objects
  FOR DELETE USING (auth.uid() = owner);

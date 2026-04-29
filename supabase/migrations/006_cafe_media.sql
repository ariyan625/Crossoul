-- Add new media fields to cafes
ALTER TABLE public.cafes
ADD COLUMN IF NOT EXISTS cover_url TEXT,
ADD COLUMN IF NOT EXISTS photos TEXT[];

-- Create storage bucket for cafe media if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'cafe-media',
  'cafe-media',
  true,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for cafe-media bucket
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
CREATE POLICY "Public Access" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'cafe-media');

DROP POLICY IF EXISTS "Cafe Owners can upload" ON storage.objects;
CREATE POLICY "Cafe Owners can upload" 
ON storage.objects FOR INSERT 
WITH CHECK (
  bucket_id = 'cafe-media' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Cafe Owners can update" ON storage.objects;
CREATE POLICY "Cafe Owners can update" 
ON storage.objects FOR UPDATE 
WITH CHECK (
  bucket_id = 'cafe-media' AND auth.role() = 'authenticated'
);

DROP POLICY IF EXISTS "Cafe Owners can delete" ON storage.objects;
CREATE POLICY "Cafe Owners can delete" 
ON storage.objects FOR DELETE 
USING (
  bucket_id = 'cafe-media' AND auth.role() = 'authenticated'
);

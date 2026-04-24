-- 1. Create public.users table (Profile & Alias Registry)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  bio TEXT,
  alias_name TEXT,
  is_anonymous_active BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
-- SELECT: Users can see all profiles (Public discovery mode)
CREATE POLICY "Profiles are viewable by everyone" 
ON public.users FOR SELECT 
USING (true);

-- UPDATE: Users can only update their own profile
CREATE POLICY "Users can update own profile" 
ON public.users FOR UPDATE 
USING (auth.uid() = id);

-- 4. Automatically create profile on signup
-- Function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, username, alias_name)
  VALUES (
    new.id, 
    new.email, 
    SPLIT_PART(new.email, '@', 1) || '_' || FLOOR(RANDOM() * 1000)::TEXT, -- Generate initial username
    'Kindred_' || FLOOR(RANDOM() * 10000)::TEXT -- Generate initial alias
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to execute function on auth.users INSERT
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

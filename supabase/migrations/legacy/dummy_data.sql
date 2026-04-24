-- CROSSOULS Dummy Data for Global & Communal Feed Demo

-- 1. Seed Campuses (Communities)
INSERT INTO public.campuses (name, domain, description)
VALUES 
  ('Harvard University', 'harvard.edu', 'The prestigious Ivy League circle.'),
  ('Indian Institute of Technology (IIT)', 'iit.ac.in', 'The premiere engineering community of India.'),
  ('Stanford University', 'stanford.edu', 'Innovation and excellence in Silicon Valley.'),
  ('Delhi University (DU)', 'du.ac.in', 'The vibrant heart of North Campus and beyond.')
ON CONFLICT DO NOTHING;

-- 2. Seed some Posts in different communities to show the Global Feed
-- Note: Assuming some users exist or using a system account if needed.
-- For demo purposes, we usually rely on existing users.
-- Here we'll just add some posts (assuming user_id is provided or found)

DO $$
DECLARE
  harvard_id UUID := (SELECT id FROM public.campuses WHERE name = 'Harvard University');
  iit_id UUID := (SELECT id FROM public.campuses WHERE name = 'Indian Institute of Technology (IIT)');
  stanford_id UUID := (SELECT id FROM public.campuses WHERE name = 'Stanford University');
  du_id UUID := (SELECT id FROM public.campuses WHERE name = 'Delhi University (DU)');
  first_user_id UUID := (SELECT id FROM public.users LIMIT 1);
BEGIN
  IF first_user_id IS NOT NULL THEN
    INSERT INTO public.posts (user_id, campus_id, content, is_anonymous, alias_name)
    VALUES 
      (first_user_id, harvard_id, 'Late night at Widener Library. The silence is inspiring.', false, null),
      (first_user_id, iit_id, 'Does anyone have the notes for Signals and Systems? Help a brother out.', false, null),
      (first_user_id, stanford_id, 'Just launched my second startup in the dorm. Stanford energy is real.', false, null),
      (first_user_id, du_id, 'Best chole bhature near North Campus? Comment below!', false, null),
      (first_user_id, harvard_id, 'Kindred thought: We are all just atoms trying to find our frequency.', true, 'Kindred_4421');
  END IF;
END $$;

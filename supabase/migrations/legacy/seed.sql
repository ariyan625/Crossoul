-- Seed initial campuses
INSERT INTO public.campuses (name, domain, location_lat, location_long)
VALUES 
  ('Apeejay Stya University', 'asu.apeejay.edu', 28.2165, 77.0601),
  ('University of Delhi', 'du.ac.in', 28.6892, 77.2106),
  ('IIT Delhi', 'iitd.ac.in', 28.5450, 77.1926),
  ('Kindred Global Circle', 'crossouls.app', 0, 0)
ON CONFLICT (domain) DO NOTHING;

-- Verification query
-- SELECT * FROM public.campuses;

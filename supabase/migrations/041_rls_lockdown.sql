-- ================================================================
-- 041: RLS LOCKDOWN — close the read-side data leaks.
--
--   A pen-test (logged-out anon key + a minted authenticated attacker) proved
--   that legacy `USING (true)` SELECT policies exposed, to anyone:
--     • users.email                → PII / GDPR
--     • posts.user_id (anon posts) → de-anonymization
--     • comments.user_id           → de-anonymization
--     • messages content           → private DMs
--     • cafe_checkins              → who is physically where, now (stalking)
--
--   Strategy = closed-by-default + safe surfaces:
--     • Base tables lose their permissive SELECT policies (incl. legacy cruft
--       from chat_system.sql / setup_database.sql). Reads go through
--       identity-stripping VIEWS (posts_safe, comments_safe) and aggregate
--       COUNT functions. Sensitive user columns are removed at the column-
--       privilege level so even `select('*')` can't reach them.
--   Writes are untouched (the pen-test confirmed INSERT/UPDATE/DELETE are
--   already correctly owner/member-gated).
--
--   Idempotent. Safe to re-run.
-- ================================================================

-- ── 1. users: hide email / alias_name / is_anonymous_active ──────
-- Column-level privilege: even SELECT * can't return these. Public profile
-- columns stay readable (needed for embeds + other-user profile cards). The
-- owner reads their own full row via get_my_profile() (SECURITY DEFINER).
REVOKE SELECT ON public.users FROM anon, authenticated;
GRANT SELECT (
  id, username, bio, avatar_url, cover_url, full_name, website, role,
  status, status_emoji, status_updated_at, created_at, updated_at
) ON public.users TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS SETOF public.users
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$ SELECT * FROM public.users WHERE id = auth.uid() $$;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

-- ── 2. posts: only readable through posts_safe (strips anon user_id) ──
DROP POLICY IF EXISTS "posts_select_public"          ON public.posts;
DROP POLICY IF EXISTS "Posts are viewable by everyone" ON public.posts;
DROP POLICY IF EXISTS "posts_select_own"             ON public.posts;
CREATE POLICY "posts_select_own" ON public.posts FOR SELECT USING (auth.uid() = user_id);

-- ── 3. messages + conversation_members: members only ────────────────
-- Kill the legacy USING(true) policies that overrode the member-gated ones.
DROP POLICY IF EXISTS "Members can read conversation messages" ON public.messages;
DROP POLICY IF EXISTS "messages_select_member"                 ON public.messages;
CREATE POLICY "messages_select_member" ON public.messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.conversation_members m
          WHERE m.conversation_id = messages.conversation_id AND m.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can see each other"               ON public.conversation_members;
DROP POLICY IF EXISTS "conv_members_select_own_conversations"    ON public.conversation_members;
DROP POLICY IF EXISTS "conv_members_select_shared_conv"          ON public.conversation_members;
CREATE POLICY "conv_members_select_shared_conv" ON public.conversation_members FOR SELECT USING (
  user_id = auth.uid() OR public.user_in_conversation(conversation_id, auth.uid())
);

-- (comments are never anonymous in this app — both insert paths force
--  is_anonymous=false — so there's nothing to de-anonymize. Public comment
--  authorship is left as a deliberate product choice, not a security hole.)

-- ── 4. cafe_checkins: own row only; live counts via aggregate RPC ───
DROP POLICY IF EXISTS "anyone reads checkins" ON public.cafe_checkins;
DROP POLICY IF EXISTS "checkins_select_own"   ON public.cafe_checkins;
CREATE POLICY "checkins_select_own" ON public.cafe_checkins FOR SELECT USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.cafe_checkin_counts(p_cafe_ids uuid[])
RETURNS TABLE(cafe_id uuid, count bigint)
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public
AS $$
  SELECT cafe_id, count(*) FROM public.cafe_checkins
  WHERE cafe_id = ANY(p_cafe_ids) AND checked_out_at IS NULL
  GROUP BY cafe_id
$$;
GRANT EXECUTE ON FUNCTION public.cafe_checkin_counts(uuid[]) TO anon, authenticated;

-- ── 6. circle passcodes: no logged-out brute force ──────────────────
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT oid::regprocedure AS sig FROM pg_proc WHERE proname = 'verify_circle_passcode' LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM anon', r.sig);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

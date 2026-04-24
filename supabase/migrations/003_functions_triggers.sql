-- ================================================================
-- CROSSOULS — Migration 003: Functions & Triggers
-- Run AFTER 002_rls_policies.sql
-- ================================================================


-- ================================================================
-- TRIGGER 1: Auto-create public.users row on auth signup
-- Without this, every new sign-up has an auth record but no profile,
-- causing profile fetches to silently fail on first login.
-- ================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_username TEXT;
  v_base_username TEXT;
  v_counter INTEGER := 0;
BEGIN
  -- 1. Determine the base username
  v_base_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    split_part(NEW.email, '@', 1)
  );
  v_username := v_base_username;

  -- 2. Loop to find a unique username if the base one exists
  -- This is a fallback in case the chosen username is taken or the derivation conflicts.
  WHILE EXISTS (SELECT 1 FROM public.users WHERE username = v_username) LOOP
    v_counter := v_counter + 1;
    v_username := v_base_username || v_counter::TEXT;
  END LOOP;

  -- 3. Insert the user
  INSERT INTO public.users (id, username, email)
  VALUES (NEW.id, v_username, NEW.email)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ================================================================
-- TRIGGER 2: Rate-limit posts — 10 per user per hour
-- Error code prefix "RATE_LIMIT" is caught by the client to show
-- a friendly message instead of a raw Supabase error.
-- ================================================================
CREATE OR REPLACE FUNCTION public.enforce_post_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM public.posts
  WHERE user_id = NEW.user_id
    AND created_at > NOW() - INTERVAL '1 hour';

  IF v_count >= 10 THEN
    RAISE EXCEPTION 'RATE_LIMIT: You can only post 10 times per hour. Take a breath.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_post_rate_limit ON public.posts;
CREATE TRIGGER check_post_rate_limit
  BEFORE INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.enforce_post_rate_limit();


-- ================================================================
-- TRIGGER 3: Rate-limit comments — 30 per user per hour
-- ================================================================
CREATE OR REPLACE FUNCTION public.enforce_comment_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM public.comments
  WHERE user_id = NEW.user_id
    AND created_at > NOW() - INTERVAL '1 hour';

  IF v_count >= 30 THEN
    RAISE EXCEPTION 'RATE_LIMIT: You can only comment 30 times per hour.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_comment_rate_limit ON public.comments;
CREATE TRIGGER check_comment_rate_limit
  BEFORE INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_comment_rate_limit();


-- ================================================================
-- TRIGGER 4: Auto-set comment depth_level on insert
-- Capped at 5 to prevent infinite nesting in the UI.
-- ================================================================
CREATE OR REPLACE FUNCTION public.set_comment_depth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN
    NEW.depth_level := 0;
  ELSE
    SELECT LEAST(depth_level + 1, 5) INTO NEW.depth_level
    FROM public.comments
    WHERE id = NEW.parent_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_set_comment_depth ON public.comments;
CREATE TRIGGER auto_set_comment_depth
  BEFORE INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.set_comment_depth();


-- ================================================================
-- TRIGGER 5: Sync parent comment reply_count after a new reply
-- ================================================================
CREATE OR REPLACE FUNCTION public.sync_reply_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    UPDATE public.comments
    SET reply_count = (
      SELECT COUNT(*)
      FROM public.comments
      WHERE parent_id = NEW.parent_id
    )
    WHERE id = NEW.parent_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_sync_reply_count ON public.comments;
CREATE TRIGGER auto_sync_reply_count
  AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.sync_reply_count();


-- ================================================================
-- TRIGGER 6: Sync post score from votes (INSERT / UPDATE / DELETE)
-- ================================================================
CREATE OR REPLACE FUNCTION public.sync_post_score()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_post_id UUID;
BEGIN
  -- Works for both INSERT/UPDATE (NEW) and DELETE (OLD)
  v_post_id := COALESCE(NEW.post_id, OLD.post_id);

  UPDATE public.posts
  SET score = (
    SELECT COALESCE(SUM(value), 0)
    FROM public.votes
    WHERE post_id = v_post_id
  )
  WHERE id = v_post_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS auto_sync_post_score ON public.votes;
CREATE TRIGGER auto_sync_post_score
  AFTER INSERT OR UPDATE OR DELETE ON public.votes
  FOR EACH ROW EXECUTE FUNCTION public.sync_post_score();


-- ================================================================
-- TRIGGER 7: Auto-update conversations.last_message_at on new message
-- Keeps the ChatSidebar sorted by most recent activity.
-- ================================================================
CREATE OR REPLACE FUNCTION public.update_last_message_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_update_last_message_at ON public.messages;
CREATE TRIGGER auto_update_last_message_at
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.update_last_message_at();


-- ================================================================
-- TRIGGER 8: Auto-create a DM conversation when connection → 'connected'
-- This removes the need for the client to manually create conversations
-- and eliminates the race condition in PostList.handleMessageClick.
-- ================================================================
CREATE OR REPLACE FUNCTION public.create_dm_on_connect()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_conv_id UUID;
BEGIN
  -- Only fire when status transitions TO 'connected'
  IF NEW.status = 'connected' AND (OLD.status IS DISTINCT FROM 'connected') THEN

    INSERT INTO public.conversations (type)
    VALUES ('direct')
    RETURNING id INTO v_conv_id;

    INSERT INTO public.conversation_members (conversation_id, user_id)
    VALUES
      (v_conv_id, NEW.requester_id),
      (v_conv_id, NEW.receiver_id);

  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_create_dm_on_connect ON public.connections;
CREATE TRIGGER auto_create_dm_on_connect
  AFTER UPDATE ON public.connections
  FOR EACH ROW EXECUTE FUNCTION public.create_dm_on_connect();


-- ================================================================
-- TRIGGER 9: Auto-approve partner verification & set role = 'partner'
--
-- ⚠️  DEV-ONLY — Remove or replace with manual admin review before
--     production. In prod, set status = 'pending' and build an admin
--     endpoint that calls:
--       UPDATE partner_verifications SET status='approved' WHERE id=?
--       UPDATE users SET role='partner' WHERE id=?
-- ================================================================
CREATE OR REPLACE FUNCTION public.auto_approve_partner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  NEW.status      := 'approved';
  NEW.reviewed_at := now();

  -- Elevate user role to partner
  UPDATE public.users
  SET role = 'partner'
  WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_approve_partner_trigger ON public.partner_verifications;
CREATE TRIGGER auto_approve_partner_trigger
  BEFORE INSERT ON public.partner_verifications
  FOR EACH ROW EXECUTE FUNCTION public.auto_approve_partner();

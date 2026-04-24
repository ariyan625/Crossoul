-- ================================================================
-- CROSSOULS — Migration 002: Row Level Security
-- Run AFTER 001_initial_schema.sql
-- Safe to re-run: DROP IF EXISTS before every CREATE POLICY
-- ================================================================

-- ----------------------------------------------------------------
-- Enable RLS on every table
-- ----------------------------------------------------------------
ALTER TABLE public.users                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_memberships   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cafes                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_verifications ENABLE ROW LEVEL SECURITY;


-- ================================================================
-- users
-- ================================================================
DROP POLICY IF EXISTS "users_select_public"  ON public.users;
DROP POLICY IF EXISTS "users_insert_own"     ON public.users;
DROP POLICY IF EXISTS "users_update_own"     ON public.users;
DROP POLICY IF EXISTS "users_delete_own"     ON public.users;

CREATE POLICY "users_select_public"
  ON public.users FOR SELECT
  USING (true);

CREATE POLICY "users_insert_own"
  ON public.users FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "users_update_own"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "users_delete_own"
  ON public.users FOR DELETE
  USING (auth.uid() = id);


-- ================================================================
-- campuses
-- ================================================================
DROP POLICY IF EXISTS "campuses_select_public"        ON public.campuses;
DROP POLICY IF EXISTS "campuses_insert_authenticated" ON public.campuses;
DROP POLICY IF EXISTS "campuses_update_creator"       ON public.campuses;
DROP POLICY IF EXISTS "campuses_delete_creator"       ON public.campuses;

CREATE POLICY "campuses_select_public"
  ON public.campuses FOR SELECT
  USING (true);

CREATE POLICY "campuses_insert_authenticated"
  ON public.campuses FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = created_by);

CREATE POLICY "campuses_update_creator"
  ON public.campuses FOR UPDATE
  USING (auth.uid() = created_by);

CREATE POLICY "campuses_delete_creator"
  ON public.campuses FOR DELETE
  USING (auth.uid() = created_by);


-- ================================================================
-- campus_memberships
-- ================================================================
DROP POLICY IF EXISTS "campus_memberships_select_public" ON public.campus_memberships;
DROP POLICY IF EXISTS "campus_memberships_insert_own"    ON public.campus_memberships;
DROP POLICY IF EXISTS "campus_memberships_update_own"    ON public.campus_memberships;
DROP POLICY IF EXISTS "campus_memberships_delete_own"    ON public.campus_memberships;

CREATE POLICY "campus_memberships_select_public"
  ON public.campus_memberships FOR SELECT
  USING (true);

CREATE POLICY "campus_memberships_insert_own"
  ON public.campus_memberships FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "campus_memberships_update_own"
  ON public.campus_memberships FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "campus_memberships_delete_own"
  ON public.campus_memberships FOR DELETE
  USING (auth.uid() = user_id);


-- ================================================================
-- posts
-- ================================================================
DROP POLICY IF EXISTS "posts_select_public"        ON public.posts;
DROP POLICY IF EXISTS "posts_insert_authenticated" ON public.posts;
DROP POLICY IF EXISTS "posts_update_own"           ON public.posts;
DROP POLICY IF EXISTS "posts_delete_own"           ON public.posts;

CREATE POLICY "posts_select_public"
  ON public.posts FOR SELECT
  USING (true);

CREATE POLICY "posts_insert_authenticated"
  ON public.posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "posts_update_own"
  ON public.posts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "posts_delete_own"
  ON public.posts FOR DELETE
  USING (auth.uid() = user_id);


-- ================================================================
-- comments
-- ================================================================
DROP POLICY IF EXISTS "comments_select_public"        ON public.comments;
DROP POLICY IF EXISTS "comments_insert_authenticated" ON public.comments;
DROP POLICY IF EXISTS "comments_update_own"           ON public.comments;
DROP POLICY IF EXISTS "comments_delete_own"           ON public.comments;

CREATE POLICY "comments_select_public"
  ON public.comments FOR SELECT
  USING (true);

CREATE POLICY "comments_insert_authenticated"
  ON public.comments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "comments_update_own"
  ON public.comments FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "comments_delete_own"
  ON public.comments FOR DELETE
  USING (auth.uid() = user_id);


-- ================================================================
-- votes
-- ================================================================
DROP POLICY IF EXISTS "votes_select_public" ON public.votes;
DROP POLICY IF EXISTS "votes_insert_own"    ON public.votes;
DROP POLICY IF EXISTS "votes_update_own"    ON public.votes;
DROP POLICY IF EXISTS "votes_delete_own"    ON public.votes;

CREATE POLICY "votes_select_public"
  ON public.votes FOR SELECT
  USING (true);

CREATE POLICY "votes_insert_own"
  ON public.votes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "votes_update_own"
  ON public.votes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "votes_delete_own"
  ON public.votes FOR DELETE
  USING (auth.uid() = user_id);


-- ================================================================
-- connections
-- ================================================================
DROP POLICY IF EXISTS "connections_select_parties"  ON public.connections;
DROP POLICY IF EXISTS "connections_insert_requester" ON public.connections;
DROP POLICY IF EXISTS "connections_update_parties"  ON public.connections;
DROP POLICY IF EXISTS "connections_delete_parties"  ON public.connections;

CREATE POLICY "connections_select_parties"
  ON public.connections FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = receiver_id);

CREATE POLICY "connections_insert_requester"
  ON public.connections FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "connections_update_parties"
  ON public.connections FOR UPDATE
  USING (auth.uid() = receiver_id OR auth.uid() = requester_id);

CREATE POLICY "connections_delete_parties"
  ON public.connections FOR DELETE
  USING (auth.uid() = requester_id OR auth.uid() = receiver_id);


-- ================================================================
-- cafes
-- ================================================================
DROP POLICY IF EXISTS "cafes_select_active_public" ON public.cafes;
DROP POLICY IF EXISTS "cafes_select_own_inactive"  ON public.cafes;
DROP POLICY IF EXISTS "cafes_insert_partner"       ON public.cafes;
DROP POLICY IF EXISTS "cafes_update_owner"         ON public.cafes;
DROP POLICY IF EXISTS "cafes_delete_owner"         ON public.cafes;

CREATE POLICY "cafes_select_active_public"
  ON public.cafes FOR SELECT
  USING (is_active = true);

CREATE POLICY "cafes_select_own_inactive"
  ON public.cafes FOR SELECT
  USING (auth.uid() = owner_id);

CREATE POLICY "cafes_insert_partner"
  ON public.cafes FOR INSERT
  WITH CHECK (
    auth.uid() = owner_id
    AND EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role = 'partner'
    )
  );

CREATE POLICY "cafes_update_owner"
  ON public.cafes FOR UPDATE
  USING (auth.uid() = owner_id);

CREATE POLICY "cafes_delete_owner"
  ON public.cafes FOR DELETE
  USING (auth.uid() = owner_id);


-- ================================================================
-- reservations
-- ================================================================
DROP POLICY IF EXISTS "reservations_select_own_or_cafe_owner"  ON public.reservations;
DROP POLICY IF EXISTS "reservations_insert_authenticated"       ON public.reservations;
DROP POLICY IF EXISTS "reservations_update_own_or_cafe_owner"  ON public.reservations;

CREATE POLICY "reservations_select_own_or_cafe_owner"
  ON public.reservations FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.cafes
      WHERE id = cafe_id AND owner_id = auth.uid()
    )
  );

CREATE POLICY "reservations_insert_authenticated"
  ON public.reservations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reservations_update_own_or_cafe_owner"
  ON public.reservations FOR UPDATE
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.cafes
      WHERE id = cafe_id AND owner_id = auth.uid()
    )
  );


-- ================================================================
-- coupons
-- ================================================================
DROP POLICY IF EXISTS "coupons_select_own_or_cafe_owner" ON public.coupons;
DROP POLICY IF EXISTS "coupons_insert_authenticated"     ON public.coupons;
DROP POLICY IF EXISTS "coupons_update_cafe_owner"        ON public.coupons;

CREATE POLICY "coupons_select_own_or_cafe_owner"
  ON public.coupons FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.cafes
      WHERE id = cafe_id AND owner_id = auth.uid()
    )
  );

CREATE POLICY "coupons_insert_authenticated"
  ON public.coupons FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "coupons_update_cafe_owner"
  ON public.coupons FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.cafes
      WHERE id = cafe_id AND owner_id = auth.uid()
    )
  );


-- ================================================================
-- conversations
-- ================================================================
DROP POLICY IF EXISTS "conversations_select_member"        ON public.conversations;
DROP POLICY IF EXISTS "conversations_insert_authenticated" ON public.conversations;
DROP POLICY IF EXISTS "conversations_update_member"        ON public.conversations;

CREATE POLICY "conversations_select_member"
  ON public.conversations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = id AND user_id = auth.uid()
    )
  );

CREATE POLICY "conversations_insert_authenticated"
  ON public.conversations FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "conversations_update_member"
  ON public.conversations FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = id AND user_id = auth.uid()
    )
  );


-- ================================================================
-- conversation_members
-- ================================================================
DROP POLICY IF EXISTS "conv_members_select_own_conversations" ON public.conversation_members;
DROP POLICY IF EXISTS "conv_members_insert_authenticated"     ON public.conversation_members;

CREATE POLICY "conv_members_select_own_conversations"
  ON public.conversation_members FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "conv_members_insert_authenticated"
  ON public.conversation_members FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);


-- ================================================================
-- messages
-- ================================================================
DROP POLICY IF EXISTS "messages_select_member" ON public.messages;
DROP POLICY IF EXISTS "messages_insert_member" ON public.messages;

CREATE POLICY "messages_select_member"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = messages.conversation_id
        AND user_id = auth.uid()
    )
  );

CREATE POLICY "messages_insert_member"
  ON public.messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_id = messages.conversation_id
        AND user_id = auth.uid()
    )
  );


-- ================================================================
-- partner_verifications
-- ================================================================
DROP POLICY IF EXISTS "partner_verif_select_own" ON public.partner_verifications;
DROP POLICY IF EXISTS "partner_verif_insert_own" ON public.partner_verifications;

CREATE POLICY "partner_verif_select_own"
  ON public.partner_verifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "partner_verif_insert_own"
  ON public.partner_verifications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

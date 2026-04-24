-- ================================================================
-- CROSSOULS — Migration 001: Initial Schema
-- Run in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- ================================================================

-- ----------------------------------------------------------------
-- EXTENSIONS
-- ----------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ================================================================
-- TABLES (dependency order)
-- ================================================================

-- ----------------------------------------------------------------
-- users  (mirrors auth.users 1-to-1)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id                  UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username            TEXT        UNIQUE NOT NULL,
  email               TEXT,
  bio                 TEXT,
  alias_name          TEXT,
  avatar_url          TEXT,
  full_name           TEXT,
  website             TEXT,
  role                TEXT        NOT NULL DEFAULT 'member'
                                  CHECK (role IN ('member', 'pioneer', 'partner', 'admin')),
  is_anonymous_active BOOLEAN     NOT NULL DEFAULT false,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- campuses
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campuses (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT        UNIQUE NOT NULL,
  domain     TEXT        UNIQUE NOT NULL,
  created_by UUID        REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- campus_memberships  (join table: user ↔ campus)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campus_memberships (
  user_id    UUID        NOT NULL REFERENCES public.users(id)    ON DELETE CASCADE,
  campus_id  UUID        NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  role       TEXT        NOT NULL DEFAULT 'member'
                         CHECK (role IN ('member', 'pioneer', 'moderator')),
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, campus_id)
);

-- ----------------------------------------------------------------
-- posts
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.posts (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id    UUID        REFERENCES public.campuses(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content      TEXT        NOT NULL CHECK (char_length(content) BETWEEN 1 AND 10000),
  media_url    TEXT,
  media_type   TEXT        CHECK (media_type IN ('image', 'video')),
  is_anonymous BOOLEAN     NOT NULL DEFAULT false,
  alias_name   TEXT,
  score        INTEGER     NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- comments  (recursive — parent_id self-references)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.comments (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      UUID        NOT NULL REFERENCES public.posts(id)    ON DELETE CASCADE,
  parent_id    UUID        REFERENCES public.comments(id)          ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES public.users(id)    ON DELETE CASCADE,
  content      TEXT        NOT NULL CHECK (char_length(content) BETWEEN 1 AND 5000),
  is_anonymous BOOLEAN     NOT NULL DEFAULT false,
  alias_name   TEXT,
  reply_count  INTEGER     NOT NULL DEFAULT 0,
  depth_level  INTEGER     NOT NULL DEFAULT 0,
  score        INTEGER     NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- votes  (one vote per user per post)
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.votes (
  user_id    UUID      NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  post_id    UUID      NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  value      SMALLINT  NOT NULL CHECK (value IN (-1, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);

-- ----------------------------------------------------------------
-- connections
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.connections (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  receiver_id  UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status       TEXT        NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending', 'connected', 'rejected', 'blocked')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (requester_id, receiver_id),
  CHECK (requester_id <> receiver_id)
);

-- ----------------------------------------------------------------
-- cafes
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cafes (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  campus_id        UUID        REFERENCES public.campuses(id) ON DELETE SET NULL,
  name             TEXT        NOT NULL,
  description      TEXT,
  location         TEXT,
  image_url        TEXT,
  vibe_tags        TEXT[]      NOT NULL DEFAULT '{}',
  discount_percent INTEGER     NOT NULL DEFAULT 10
                               CHECK (discount_percent BETWEEN 1 AND 100),
  operating_hours  JSONB       NOT NULL DEFAULT '{}',
  is_active        BOOLEAN     NOT NULL DEFAULT true,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- reservations
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reservations (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES public.users(id)  ON DELETE CASCADE,
  cafe_id      UUID        NOT NULL REFERENCES public.cafes(id)  ON DELETE CASCADE,
  scheduled_at TIMESTAMPTZ NOT NULL,
  seats        INTEGER     NOT NULL CHECK (seats BETWEEN 1 AND 10),
  status       TEXT        NOT NULL DEFAULT 'confirmed'
                           CHECK (status IN ('confirmed', 'cancelled', 'completed', 'no_show')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- coupons
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID        NOT NULL REFERENCES public.users(id)        ON DELETE CASCADE,
  cafe_id        UUID        NOT NULL REFERENCES public.cafes(id)        ON DELETE CASCADE,
  reservation_id UUID        REFERENCES public.reservations(id)          ON DELETE SET NULL,
  code           TEXT        UNIQUE NOT NULL,
  is_redeemed    BOOLEAN     NOT NULL DEFAULT false,
  redeemed_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- conversations
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.conversations (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  type            TEXT        NOT NULL DEFAULT 'direct'
                              CHECK (type IN ('direct', 'group')),
  name            TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------
-- conversation_members
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id UUID        NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id         UUID        NOT NULL REFERENCES public.users(id)         ON DELETE CASCADE,
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

-- ----------------------------------------------------------------
-- messages
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID        NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id       UUID        NOT NULL REFERENCES public.users(id)         ON DELETE CASCADE,
  content         TEXT        CHECK (char_length(content) <= 10000),
  media_url       TEXT,
  media_type      TEXT        CHECK (media_type IN ('image', 'video', 'file')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- every message must have either text or media
  CONSTRAINT message_not_empty CHECK (content IS NOT NULL OR media_url IS NOT NULL)
);

-- ----------------------------------------------------------------
-- partner_verifications
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partner_verifications (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID        NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  license_type   TEXT        NOT NULL,
  license_number TEXT        NOT NULL,
  status         TEXT        NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at    TIMESTAMPTZ
);


-- ================================================================
-- INDEXES  (high-frequency query patterns)
-- ================================================================

-- posts: feed queries are always ordered by created_at DESC within a campus
CREATE INDEX IF NOT EXISTS idx_posts_campus_created
  ON public.posts (campus_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_posts_user_id
  ON public.posts (user_id);

-- global feed (no campus filter)
CREATE INDEX IF NOT EXISTS idx_posts_created
  ON public.posts (created_at DESC);

-- comments: threading lookups
CREATE INDEX IF NOT EXISTS idx_comments_post_id
  ON public.comments (post_id);

CREATE INDEX IF NOT EXISTS idx_comments_parent_id
  ON public.comments (parent_id);

-- memberships
CREATE INDEX IF NOT EXISTS idx_campus_memberships_user_id
  ON public.campus_memberships (user_id);

-- connections: both directions
CREATE INDEX IF NOT EXISTS idx_connections_requester
  ON public.connections (requester_id);

CREATE INDEX IF NOT EXISTS idx_connections_receiver
  ON public.connections (receiver_id);

-- reservations: cafe dashboard view
CREATE INDEX IF NOT EXISTS idx_reservations_cafe_scheduled
  ON public.reservations (cafe_id, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_reservations_user_id
  ON public.reservations (user_id);

-- coupons: redemption lookup
CREATE INDEX IF NOT EXISTS idx_coupons_code
  ON public.coupons (code);

CREATE INDEX IF NOT EXISTS idx_coupons_user_id
  ON public.coupons (user_id);

-- messages: conversation timeline
CREATE INDEX IF NOT EXISTS idx_messages_conv_created
  ON public.messages (conversation_id, created_at DESC);

-- conversation membership lookup
CREATE INDEX IF NOT EXISTS idx_conv_members_user_id
  ON public.conversation_members (user_id);


-- ================================================================
-- PATCH EXISTING TABLES
-- Safe to run on any database — ADD COLUMN IF NOT EXISTS is a no-op
-- when the column already exists.  Handles projects where tables were
-- created manually before this migration was written.
-- ================================================================

-- users: columns added after initial manual setup
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS bio                 TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS alias_name          TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url          TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS full_name           TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS website             TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS role                TEXT NOT NULL DEFAULT 'member';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_anonymous_active BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at          TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at          TIMESTAMPTZ NOT NULL DEFAULT now();

-- Sanitise any rows whose role is NULL or an unrecognised value before
-- adding the CHECK constraint — avoids "constraint violated by some row".
UPDATE public.users
SET role = 'member'
WHERE role IS NULL
   OR role NOT IN ('member', 'pioneer', 'partner', 'admin');

-- Add role CHECK constraint only if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_role_check' AND conrelid = 'public.users'::regclass
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_role_check
      CHECK (role IN ('member', 'pioneer', 'partner', 'admin'));
  END IF;
END $$;

-- campuses: created_by was missing from early manual schemas
ALTER TABLE public.campuses ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.campuses ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- campus_memberships: role column for pioneer/moderator support
ALTER TABLE public.campus_memberships ADD COLUMN IF NOT EXISTS role      TEXT NOT NULL DEFAULT 'member';
ALTER TABLE public.campus_memberships ADD COLUMN IF NOT EXISTS joined_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- posts: columns required by current UI
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS media_url    TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS media_type   TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS alias_name   TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS score        INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT false;

-- comments: derived/computed columns maintained by triggers
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS reply_count  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS depth_level  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS score        INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS alias_name   TEXT;
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT false;

-- cafes: columns added after initial manual setup
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS description      TEXT;
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS location         TEXT;
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS image_url        TEXT;
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS vibe_tags        TEXT[]      NOT NULL DEFAULT '{}';
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS operating_hours  JSONB       NOT NULL DEFAULT '{}';
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS is_active        BOOLEAN     NOT NULL DEFAULT true;
ALTER TABLE public.cafes ADD COLUMN IF NOT EXISTS campus_id        UUID REFERENCES public.campuses(id) ON DELETE SET NULL;

-- reservations: status column
ALTER TABLE public.reservations ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'confirmed';

-- coupons: redemption timestamp
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS redeemed_at TIMESTAMPTZ;

-- partner_verifications: review timestamp
ALTER TABLE public.partner_verifications ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

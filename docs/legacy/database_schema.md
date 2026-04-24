# Database Schema Context: CROSSOULS

CROSSOULS uses a PostgreSQL database managed by Supabase. The schema is designed for high-integrity relational mapping, handling everything from verified aliases to recursive nested comments.

## 1. Core Tables (The "Thinking Level" Schema)

### `users` (Universal Registry)
- `id` (uuid, PK): Links to `auth.users` on cascade delete.
- `username` (text, UNIQUE)
- `email` (text)
- `bio` (text)
- `alias_name` (text): Used when the user wishes to be pseudonymous.
- `is_anonymous_active` (boolean): Toggle for identity protection.
- `created_at` (timestamp, default now())

### `campuses` (Hubs)
- `id` (uuid, PK)
- `name` (text, UNIQUE)
- `domain` (text, UNIQUE)
- `created_by` (uuid, FK to users)

### `memberships` (Relational Bridges)
Maps Users to Campuses with verification and reputation.
- `user_id` (uuid, FK to users, PK)
- `campus_id` (uuid, FK to campuses, PK)
- `verified` (boolean, default false)
- `karma` (integer, default 0)

### `posts` (The Thought Square)
- `id` (uuid, PK)
- `campus_id` (uuid, FK to campuses)
- `author_id` (uuid, FK to users)
- `title` (text)
- `body` (text)
- `image_url` (text)
- `type` (text): e.g., 'Thought', 'Project', 'Achievement', 'Meme'
- `is_anonymous` (boolean)
- `score` (integer, default 0)

### `votes` (The Resonance Engine)
- `user_id` (uuid, FK to users, PK)
- `post_id` (uuid, FK to posts, PK)
- `value` (integer): Must be -1 or 1
- `created_at` (timestamp)

### `comments` (Nested Conversations)
- `id` (uuid, PK)
- `post_id` (uuid, FK to posts)
- `parent_id` (uuid, FK to comments): For recursive threading.
- `author_id` (uuid, FK to users)
- `body` (text)
- `score` (integer, default 0)

## 2. Row Level Security (RLS) Policies
Data privacy and modification rights are strictly enforced via Postgres RLS.
- **Selects**: Most tables (users, campuses, memberships, posts, votes, comments) are completely readable for Discovery/Wandering modes.
- **Inserts/Updates/Deletes**: Authenticated users can insert content. Modification/Deletion requires the `auth.uid()` to match the target's primary ID or `author_id`.

# Backend Context: CROSSOULS

The backend for CROSSOULS is entirely powered by **Supabase**. It provides BaaS (Backend-as-a-Service) functionalities, minimizing the need for custom middleware and focusing the application logic in the React frontend and Postgres database.

## 1. Authentication (`GoTrue`)
- **Flow**: Uses JWT-based authentication.
- **Setup**: Email/Password flow (and potentially OAuth in the future).
- **Triggers/Syncing**: Custom schema ties into `auth.users`. When a user signs up, a corresponding record is expected in the custom `public.users` table to track profiles, aliases, and anonymity modes (`alias_name`, `is_anonymous_active`).

## 2. Database (`PostgreSQL`)
- **Querying**: The React client directly uses `supabase-js` to perform CRUD operations on the tables (`users`, `posts`, `comments`, etc.).
- **Security**: Supabase Row Level Security (RLS) handles all data protection. The backend does not need custom route guards because the PostgreSQL DB rejects unauthorized mutations natively.

## 3. Realtime (`Phoenix Channels`)
- Uses Supabase Realtime to push database mutations to connected clients.
- Currently utilized heavily in the [CommentsSection.jsx](file:///c:/Users/adity/OneDrive/Desktop/CROSSOULS/crossoul_k/src/components/CommentsSection.jsx) where the frontend subscribes to `postgres_changes` on the `comments` table (`INSERT`, `UPDATE`, `DELETE`) filtered by `post_id`. This enables collaborative, live discussions without manual refreshing.

## 4. API & Interaction Paradigm
- **No REST/GraphQL Middleware**: Instead of hitting a Node.js backend to get data, the frontend calls Supabase SDK methods directly (e.g., `supabase.from('comments').select('*, users(username)').eq('post_id', postId)`).

## 5. Planned Capabilities
- **Storage**: Supabase S3-compatible storage will be used for post images and user avatars in upcoming phases.

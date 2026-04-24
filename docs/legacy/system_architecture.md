# System Architecture Context: CROSSOULS

## 1. System Overview
CROSSOULS utilizes a modern **Client-Serverless** architecture. A rich React frontend communicates directly with a Supabase backend as a service, which provides a managed PostgreSQL database, an authentication system (GoTrue), and a real-time engine (Phoenix Channels).

## 2. Core Vision & Concepts
CROSSOULS is designed as a mindful social platform to connect people beyond labels, moving from online discussions to offline real-world meetups (starting at university campuses).

### The Social Liquidity Loop
1. **Digital Space**: Students discuss topics securely using Aliases.
2. **Social Capital**: Meaningful, resonance-driven interactions build "Kindred" connections.
3. **Liquidity Event**: A student group "reserves" a circle at a local Cafe partner via a Discount Coupon.
4. **Physical Capture**: An offline meetup confirms the connection and brings the digital into the physical.

## 3. Information Flow
- **Authentication**: Supabase provides JWTs issued to the client. The React frontend uses a Context API (`AuthContext`) to maintain global session and profile state.
- **Data Fetching & State**: The React app directly queries Supabase tables using the `@supabase/supabase-js` client.
- **Real-Time Feed**: Real-time subscriptions to tables (like `comments` and `posts`) ensure live community updates.
- **Security**: Data access is secured entirely at the database layer via PostgreSQL Row Level Security (RLS).

## 4. Identity & Privacy Bridge
- **Verified Pseudonymity**: Users maintain a high-integrity core identity but interact via Aliases (e.g., toggling `is_anonymous_active`).
- **Security**: RLS ensures users can only modify their own posts/profiles while maintaining open read access for the community.

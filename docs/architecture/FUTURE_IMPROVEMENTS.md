# POST-MVP: Future Improvements & Scalability Roadmap

> **Status**: `BACKLOG` | **Priority**: High-Scale Preparation
> **Objective**: Transition the CROSSOULS prototype into a production-grade, globally scalable system.

---

## 🏗️ 1. Backend & Schema Optimization
To survive 100k+ users and viral traffic spikes.

- **[ ] Decouple Aggregates**: Move `reply_count` and `resonance_score` from triggers to an asynchronous worker or Redis cache. This eliminates row-level locking on parent posts during viral discussions.
- **[ ] UUID v7 Integration**: Transition primary keys to time-sortable UUID v7 to reduce b-tree fragmentation and improve insert performance at high volumes.
- **[ ] Repository Pattern**: Abstract all Supabase calls into a `DataService` layer. Currently, the UI is tightly coupled to the database schema.
- **[ ] Partial & GIN Indexing**: Implement GIN indices for full-text search on `posts` and partial indices for `active` memberships.

---

## 🛡️ 2. Security & Identity Integrity
Strengthening anonymity and preventing system abuse.

- **[ ] Secure Anonymity Views**: Transition the frontend from querying raw tables to querying PostgreSQL **Views**. This ensures that `user_id` and `username` are physically excluded from the API response for anonymous posts.
- **[ ] Server-Side Rate Limiting**: Implement custom PostgreSQL functions or middleware to limit post/comment creation frequency (e.g., max 10 pulses per hour).
- **[ ] JWT Role Inforcement**: Hardcode role checks (`member` vs `pioneer`) into RLS policies to prevent manual role escalation via the client SDK.

---

## ⚡ 3. Performance & Stability
Guaranteeing a "Mindful" experience under load.

- **[ ] Realtime Fallback (Circuit Breakers)**: Implement a fallback mechanism that switches from WebSockets to Polling if the Supabase Realtime connection pool is exhausted during a traffic spike.
- **[ ] Atomic Reservation Locks**: Use `FOR UPDATE` locks in a stored procedure for `reservations` to prevent double-booking of cafe slots during simultaneous requests.
- **[ ] Data Portability Layer**: Design a data export tool to ensure user data can be migrated away from Supabase Auth if needed, reducing vendor lock-in risk.

---

## 💰 4. Cloud Cost Optimization
Predictable scaling without budget "spikes."

- **[ ] Global Cache Strategy**: Implement SWR or React Query with standardized `staleTime` (e.g., 5 mins for campuses, 1 hour for cafes) to minimize egress and API calls.
- **[ ] Image CDN Integration**: Integrate an image transformation service (like Cloudinary or Supabase Storage Transformations) to serve WebP/Resized assets based on the user's device.
- **[ ] Egress Monitoring**: Set up automated alerts for bandwidth and realtime connection spikes.

---

## 🧼 5. Technical Debt & Code Hygiene
Improving developer velocity and system maintainability.

- **[ ] Router Refactoring**: Break down the monolithic `App.tsx` into a proper React Router structure with lazy-loaded modules.
- **[ ] Design System (CSS-in-JS or Tailwind)**: Standardize the premium aesthetic into a reusable design system instead of inline/scattered vanilla CSS.
- **[ ] Logic Decoupling**: Move all business logic (Auth checks, Join logic, Posting) out of the components and into custom hooks (e.g., `useCampus`, `useConnection`).

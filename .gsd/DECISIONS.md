# DECISIONS.md

> ADR Log for CROSSOULS

## Phase 1 Decisions

**Date:** 2026-03-15

### Tech Stack Recommendation
- **Frontend Framework:** React 19 + Vite (Modern, fast, React-native-like performance in web).
- **Mobile Bridge:** Capacitor (Ionic). Enables native features (Haptics, Push) while maintaining a high-fidelity web-based UI.
- **Backend-as-a-Service:** Supabase (Postgres + GoTrue + Realtime).
- **Styling:** Vanilla CSS + CSS Variables (Custom, premium look).
- **Animations:** Framer Motion (Physics-based premium feel).

### Architectural approach
- **Identity:** Verified Pseudonymity. High-integrity base identity with flexible, RLS-enforced Aliases.
- **Data Flow:** Client-Direct-to-Supabase. Logic lives in Postgres functions/RLS and React hooks.
- **Social Liquidity Loop:** Digital interaction -> Social Capital -> Physical Meetup (Cafe partners).
### Auth Strategy Refinement (2026-03-15)
- **Method:** Switching from Magic Links to standard Email/Password to streamline onboarding.
- **Verification:** Skipping email verification for the initial prototype phase to reduce friction.
- **Domain:** Removing strict university email constraint for now to allow broader initial testing.

### Social Interaction Pivot (2026-03-15)
- **UI Model:** Reddit Replica shell (Sidebar + Main Column) for familiarity and scale.
- **Engagement:** Removed Voting system; focusing on "Connections" and "Discussion".
- **Comment Model:** YouTube-style nested comments (top-level + replies) for cleaner mobile interaction.
- **Relationship Model:** "Connect" feature to drive real-world meetups.
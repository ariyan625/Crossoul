# SPEC.md — Project Specification

> **Status**: `FINALIZED`

## Vision
CROSSOULS is a mindful social platform designed to connect university students beyond labels, facilitate meaningful "Kindred" connections through pseudonymous digital discussions, and ultimately drive offline real-world meetups (the "Social Liquidity Loop") at local partner cafes.

## Goals
1. **Digital Connection**: Enable secure, pseudonymous discussions within verified university campus circles using Aliases.
2. **Social Capital**: Foster high-resonance interactions that build meaningful connections between students.
3. **Physical Liquidity**: Seamlessly transition digital connections to physical meetups via "reserved circles" and discount coupons at partner cafes.
4. **Social Connection**: Enable direct "Kindred Connections" between users to build persistent social networks.

## Non-Goals (Out of Scope for MVP)
- Global/Non-University communities.
- Advanced advertising or monetization outside of cafe partnerships.
- High-fidelity video streaming or large-scale file sharing.
- Complex marketplace features for non-cafe partners.

## Users
- **University Students**: Primary users looking for meaningful connections within their campus.
- **Cafe Owners**: Partners providing physical space for "Liquidity Events" in exchange for increased traffic.
- **Circle Moderators**: Community leaders managing specific interest-based "Circles".

## Constraints
- **Technical**: Must be built using React 19 + Vite (Frontend) and Supabase (Backend/BaaS).
- **Security**: Must utilize PostgreSQL Row Level Security (RLS) for all data protection.
- **Aesthetics**: Full "Reddit-Replica" UI/UX shell with Sidebar navigation and feed-centric layout.
- **Platform**: Must be deployable as high-quality apps for Play Store and App Store.

## Success Criteria
- [ ] Users can sign up and log in using email and password.
- [ ] Users can browse a "Home" feed and specific circle feeds using a Reddit-style sidebar.
- [ ] Users can post and comment with YouTube-style nested threading.
- [ ] Users can "Connect" with others to build social capital.
- [ ] Real-time updates for comments and feed interactions.
- [ ] Successful deployment to mobile platforms (Android/iOS).

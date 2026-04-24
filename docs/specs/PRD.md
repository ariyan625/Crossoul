# CROSSOULS: Product Requirement Document (PRD)

> **Status**: `DRAFT` | **Version**: 1.0
> **Mission**: Transforming digital student resonance into physical social liquidity.

---

## 1. Product Overview
### 1.1 Vision
CROSSOULS is a mindful, community-centric social platform designed for university students. It aims to bridge the gap between digital interaction and real-world connection by facilitating pseudonymous discussions that lead to physical meetups at local partner cafes.

### 1.2 Problem Statement
- **Digital Loneliness**: Students are more connected than ever but feel more isolated.
- **Exposure Anxiety**: Public social media often prevents students from sharing raw, mindful thoughts.
- **Physical Gap**: Social platforms often keep users stuck in their screens instead of driving them toward real-world interaction.

### 1.3 Target Audience
1.  **University Students**: Seeking meaningful, secure connections within their campus.
2.  **Cafe Partners**: Local businesses looking for quality foot traffic and community integration.
3.  **Circle Pioneers**: Student leaders who want to build and moderate niche interest groups.

---

## 2. Core Feature Sets

### 2.1 Identity & Trust
- **Dual-Identity System**: Users maintain a verified university profile but can switch to a **"Kindred Alias"** for pseudonymous posting.
- **Verified Campuses**: All interaction is mapped to specific university domains (Circles).
- **Digital Kindred Card**: A premium personal profile (Digital ID) that tracks "Resonance" and "Connections."

### 2.2 The Resonance Engine (Social)
- **The Thought Square (Feeds)**:
    - **Global Feed**: Random thoughts from across all university circles.
    - **Circle Feed**: Campus-specific pulse.
- **Mindful Posting**: minimalist text-first posts with "Alias" toggle.
- **Threaded Discussions**: Infinite tree-style nested comments (Reddit/YouTube style) for deep discourse.
- **Connect & Message**: A "Friendship" request system that unlocks real-time 1:1 messaging.

### 2.3 Social Liquidity (Physical)
- **Cafe Discovery**: A map/list of local partner cafes near campus.
- **Reserved Circles**: Users can "reserve" a spot for a meetup at a cafe directly through the app.
- **Vibe Coupons**: Successful reservations generate QR/Discount codes to incentivize physical meetups.
- **Business Dashboard**: A portal for cafe owners to manage bookings and view traffic analytics.

---

## 3. User Workflows

### 3.1 Onboarding & Discovery
1.  **Register/Login**: Email/Password authentication.
2.  **Circle Discovery**: User sees a list of available university campuses.
3.  **Join Circle**: User joins their university (or interests) to unlock the feed.

### 3.2 The Social Loop (Digital)
1.  **Pulsing a Thought**: User creates a post (Public or Alias).
2.  **Resonance (Interaction)**: Others reply in nested threads or "Connect" with the author.
3.  **Connect**: If mutual interest is found, users become "Kindred" and can chat privately.

### 3.3 The Liquidity Loop (Physical)
1.  **Cafe Selection**: User visits the "Cafes" tab.
2.  **Reservation**: User selects a cafe and a time slot.
3.  **Offline Capture**: User meets their connection at the cafe, using the app's discount coupon to "capture" the physical event.

---

## 4. Technical Architecture
- **Frontend**: React 19 (Vite), Framer Motion (Animations), Lucide (Icons).
- **Backend (BaaS)**: Supabase.
    - **Database**: PostgreSQL with Row Level Security (RLS).
    - **Real-time**: Supabase Realtime for feeds and chat.
    - **Storage**: Supabase Storage for post media.
- **Mobile Environment**: Target deployment via Capacitor (iOS/Android).

---

## 5. Success Metrics
- **Digital Resonance**: Number of posts and average depth of comment threads per circle.
- **Social Capital**: Number of successful "Kindred" connections made.
- **Physical Liquidity**: Number of cafe reservations successfully "captured" in the real world.

---

## 6. Future Roadmap
- **Phase 3**: Premium UI overhaul (Glassmorphism & Physics-based interactions).
- **Phase 5**: Full Mobile Store Launch.
- **Beyond**: Campus-specific events, "Vibe" matching AI, and expanded partner networks.

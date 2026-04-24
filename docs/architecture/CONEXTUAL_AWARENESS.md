# CONTEXTUAL AWARENESS: System Architecture & Data Strategy

> **Status**: `LIVE` | **Version**: 1.0
> **Purpose**: Technical blueprint for CROSSOULS developers to maintain system integrity and scalability.

---

## 1. Modular Architecture
The application is organized into 6 core functional modules:

| Module | Purpose | Key Components |
| :--- | :--- | :--- |
| **Auth & Identity** | Secure login, profile management, and Alias registry. | `AuthContext`, `AuthTest`, `SettingsPage` |
| **The Pulse (Social)** | Real-time social feeds, threaded comments, and connections. | `PostList`, `PostDraft`, `CommentSection` |
| **Discovery (Circles)**| University campus mapping and membership management. | `CommunityDiscovery`, `CampusList` |
| **Liquidity (Offline)**| Partner cafe discovery, reservations, and coupons. | `CafeDiscovery`, `ReservationModal`, `PartnerOnboarding` |
| **Messenger** | Real-time 1:1 "Kindred" chat system with member mapping. | `ChatPage`, `ChatWindow`, `ChatSidebar` |
| **Integrity (Admin)** | Business dashboard for partners to manage their social capital. | `BusinessDashboard`, `DigitalCard` |

---

## 2. Data Structure & Schema
### 2.1 Database Relations (PostgreSQL)
The system uses a relational model optimized for high-integrity connections:
- **`users`**: The central registry. Links `auth.users` to public profiles and aliases.
- **`campuses`**: The top-level containers for university communities.
- **`campus_memberships`**: M:N join table connecting users to their respective circles.
- **`posts`**: Linked to `users` and `campuses`. Supports media metadata and resonance scores.
- **`comments`**: Recursive tree structure via `parent_id` (Infinite depth support).
- **`connections`**: bidirectional social graph (Pending/Connected/Ignored states).
- **`reservations`**: Links users to cafes (partners) with slot management.

### 2.2 Entity Relationship Diagram (Conceptual)
```mermaid
erDiagram
    users ||--o{ posts : "creates"
    users ||--o{ comments : "writes"
    users ||--o{ campus_memberships : "belongs to"
    users ||--o{ connections : "requested_by/received_by"
    campuses ||--o{ campus_memberships : "has members"
    campuses ||--o{ posts : "contains"
    posts ||--o{ comments : "has threads"
    comments ||--o{ comments : "replies to"
    users ||--o{ reservations : "books"
    cafes ||--o{ reservations : "hosts"
```

---

## 3. API Ecosystem
### 3.1 APIs Used Now
- **Supabase JS SDK**: Core engine for Auth, DB (PostgreSQL), and Realtime (WebSockets).
- **Framer Motion**: High-performance animation API for mobile fluidic interactions.
- **Lucide**: Consistent iconography for mindful UI.
- **Capacitor API**: Bridging the web app to native mobile hardware (Android/iOS).

### 3.2 APIs Planned (Next)
- **Google Maps/Mapbox API**: Required for high-accuracy Cafe Discovery in the physical layer.
- **Stripe/Razorpay API**: For handling partner fees or premium student "resonance" boosters.
- **Push Notification API (FCM/OneSignal)**: Critical for real-time engagement in a mobile ecosystem.
- **Twilio/SendGrid**: For offline OTPs or cafe verification codes.

---

## 4. Systems Optimization
### 4.1 Indexing Strategy
To maintain performance at scale, the following indidces are planned:
- **`posts(campus_id, created_at DESC)`**: Critical for fast feed rendering.
- **`comments(post_id, parent_id)`**: Optimized for nested thread fetching.
- **`users(username, alias_name)`**: Used for discovery searches and identity verification.
- **`connections(requester_id, status)`**: Speeds up connection list rendering.

### 4.2 Rate Limiting & Security
- **Supabase RLS**: Mandatory Row Level Security ensures users can ONLY see/edit their own data.
- **DB Level Limiting**: Postgres functions to prevent "Post Spamming" (e.g., limit to 5 posts per hour per user).
- **Auth Guarding**: Standardizing `AuthContext` to prevent unauthenticated access to the social loop.

---

## 5. Deployment Context
- **Web**: Hosted on Vercel/Netlify for fast iteration.
- **Native**: Built via `@capacitor/cli` for distribution as a 100% functional IPA/APK.

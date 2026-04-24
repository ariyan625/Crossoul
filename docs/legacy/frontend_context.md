# Frontend Context: CROSSOULS

The frontend for CROSSOULS is a modern React web application built for high responsiveness, premium aesthetics, and complex "Thinking Level" features.

## 1. Technology Choices
- **Framework**: React 19 + Vite. Chosen for fast startup, modern hook support, and efficient HMR (Hot Module Replacement).
- **Styling**: Vanilla CSS + Variables. Chosen for maximum design control and the prevention of utility-class bloat.
- **Animations**: Framer Motion. This is critical for the "Premium/Vibe" requirement. The UI must feel physical, utilizing intricate variants.
- **Icons**: Lucide React. Simple, clean, consistent, and SVG-based rendering.
- **Routing**: React Router DOM (v7).

## 2. Global State Management
- **Auth Context (`AuthContext.jsx`)**: The Context API manages the global session and profile data via Supabase. Re-renders UI conditionally when a user authenticates.
- **Data Hooks**: Typically local component state (`useState`, `useEffect`) mixed with direct Supabase API calls.

## 3. Core Architecture
- **Nested Component Flow ([App.jsx](file:///c:/Users/adity/OneDrive/Desktop/CROSSOULS/crossoul_k/src/App.jsx))**:
  - `Navbar` sits globally.
  - **Public Routes:** Landing (`/`), About (`/about`), Circles (`/circles`), Contacts.
  - **Auth Flows:** Login/Auth (`/auth`), UserTypeSelection (`/user-type`).
  - **Protected Community App:** CommunityFeed (`/community`), CollegeSearch (`/college-search`), Chat (`/chat`), Profile (`/profile`).
  - **Protected Cafe App:** CafeRegister (`/cafe-register`), CafeDashboard (`/cafe-dashboard`).

## 4. Notable Complex Components
- **[CommentsSection.jsx](file:///c:/Users/adity/OneDrive/Desktop/CROSSOULS/crossoul_k/src/components/CommentsSection.jsx)**: Handles generating a recursive, nested comment tree from flat relational data (`parent_id`). Subscribes to Supabase realtime channels for instant comment streaming.
- **Premium Cards/Interactive Elements**:
  - Requires touch/physics-based interactivity via Framer Motion. (e.g., hover states, drag-to-move, expand logic). 
  - "Aliases" are visually distinct from authenticated Real Identities depending on the configuration inside the UI.

## 5. UI/UX Paradigm
- **Aesthetic Direction**: Calm, mindful, premium.
- **Color Palette**: Guided by CSS Variables (e.g., `var(--bg-warm-white)`, `var(--charcoal)`, `var(--muted-blue)`, `var(--bg-cream)`).
- **Goal**: Must not feel like a standard SaaS, but a curated social experience.

# CROSSOUL

Student resonance platform — social feed, close circles, cafe discovery, and anonymous pulse.

Built with React 19 + Vite + TypeScript + Supabase + Capacitor 8 (Android/iOS).

---

## Prerequisites

- Node.js 20+
- npm 10+
- Java 17+ (for Android builds)
- Android Studio with SDK 34 (for Android)
- Xcode 15+ (for iOS, macOS only)

---

## Local development

### 1. Clone and install

```bash
git clone <repo-url>
cd "mb crossoul"
npm install
```

### 2. Configure environment

Copy the example and fill in your keys:

```bash
cp .env.local.example .env.local
```

Required variables:

```env
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-key>
```

Optional (leave empty to disable):

```env
VITE_SENTRY_DSN=           # sentry.io project DSN
VITE_POSTHOG_KEY=          # posthog.com project key
VITE_POSTHOG_HOST=https://app.posthog.com
```

Firebase push (for web push notifications):

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_VAPID_KEY=
```

### 3. Run database migrations

Apply all migrations in order via the Supabase dashboard SQL editor, or using the CLI:

```bash
supabase db push
```

Migrations are in `supabase/migrations/`. Apply 001 through 018 in order.

### 4. Start dev server

```bash
npm run dev
```

App runs at `http://localhost:5175`.

---

## Android build

### Debug (for testing on device)

```bash
npm run build
npx cap sync android
npx cap open android   # opens Android Studio
# Run → Run 'app' on connected device
```

Or via ADB after opening Android Studio once to let Gradle sync:

```bash
cd android && ./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
```

### Release (for Play Store)

1. Generate a keystore (one-time, store it securely):

```bash
keytool -genkey -v -keystore crossoul.jks \
  -alias crossoul -keyalg RSA -keysize 2048 -validity 10000
```

2. Add signing config to `android/app/build.gradle`:

```groovy
android {
    signingConfigs {
        release {
            storeFile file('../../crossoul.jks')
            storePassword System.getenv('CROSSOUL_STORE_PW')
            keyAlias 'crossoul'
            keyPassword System.getenv('CROSSOUL_KEY_PW')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

3. Build the AAB:

```bash
npm run build && npx cap sync android
cd android && ./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

---

## iOS build

1. Install CocoaPods: `sudo gem install cocoapods`
2. Sync:

```bash
npm run build && npx cap sync ios
npx cap open ios   # opens Xcode
```

3. In Xcode: set your Team (Apple Developer account), then Product → Archive → Distribute App.

---

## Project structure

```
src/
  App.tsx                  # Root: routing, view state
  main.tsx                 # Entry: Sentry + PostHog init, viewport setup
  components/
    social/                # PostList, PostDraft, ChatWindow, etc.
    chat/                  # ChatSidebar, ChatWindow
    discovery/             # CommunityDiscovery, CafeDiscovery, ResonanceMatching
    business/              # BusinessDashboard, PartnerOnboarding
    whisper/               # Close Circles (WhisperView)
    layout/                # KindredLayout, FeedMenu, DigitalCard
    shared/                # ErrorBoundary, Toast, OnboardingBanner, etc.
  pages/
    SettingsPage.tsx        # Settings with Privacy Policy + ToS panes
    ChatPage.tsx            # Chat overlay page
    NotificationsPage.tsx
    ProfileView.tsx
  context/                 # AuthContext, ThemeContext, DialContext
  hooks/                   # useCache, useHaptics, useNetworkStatus, etc.
  lib/                     # supabase.ts, analytics.ts, sentry.ts, deepLink.ts
  styles/                  # kindred.css (design tokens + global styles)
supabase/
  migrations/              # 001–018 SQL migrations
android/                   # Capacitor Android project
ios/                       # Capacitor iOS project
```

---

## Key environment notes

- Never commit `.env.local` — it is gitignored
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in the client bundle
- The anon key is safe to ship — RLS policies enforce all access control

---

## Contact

crossoul15@gmail.com

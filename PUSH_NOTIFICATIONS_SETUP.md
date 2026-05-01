# Push Notifications — Setup

All code is in place. To turn it on you need to plug in Firebase + Supabase credentials.

## 1. Create Firebase project

1. Go to https://console.firebase.google.com → **Add project** → name it `crossoul` (or anything).
2. In the project, **Build → Cloud Messaging** → it's already enabled.
3. **Project settings → General → Your apps**:
   - Click `</>` (Web) → register an app called "CROSSOUL Web". Copy the `firebaseConfig` values.
   - Under **Web Push certificates**, click **Generate key pair** → copy the **VAPID key**.
4. **Project settings → Service accounts → Generate new private key** → downloads a JSON file. You need:
   - `project_id`
   - `client_email`
   - `private_key`

## 2. Frontend: `.env`

Add to `.env` at project root (and `.env.production` if you have one):

```bash
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_VAPID_KEY=...
```

## 3. Service worker

Open `public/firebase-messaging-sw.js` and replace each `REPLACE_WITH_VITE_FIREBASE_*` placeholder with the same values you put in `.env`. Service workers can't read `import.meta.env`, so the values must be inlined.

## 4. Database migration

```bash
supabase db push
# or copy supabase/migrations/007_push_notifications.sql into the SQL editor and run it
```

Then in the SQL editor (one-time, so the trigger function can call the edge function):

```sql
SELECT vault.create_secret('https://YOUR_PROJECT.supabase.co', 'project_url');
SELECT vault.create_secret('YOUR_SERVICE_ROLE_KEY',           'service_role_key');
```

(Service role key: Supabase dashboard → Project settings → API → `service_role` secret.)

## 5. Edge function

```bash
supabase functions deploy send-push --no-verify-jwt
```

Set its secrets (replace newlines in the private key with literal `\n`, then wrap in quotes):

```bash

supabase secrets set FCM_PROJECT_ID=your-firebase-project-id
supabase secrets set FCM_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
supabase secrets set FCM_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMII...\n-----END PRIVATE KEY-----\n"

```

## 6. Android APK (Capacitor)

1. Firebase console → add an **Android app** with package name from `android/app/build.gradle` (`applicationId`).
2. Download `google-services.json` → drop into `android/app/`.
3. Rebuild:
   ```bash
   npx cap sync android
   cd android && ./gradlew assembleDebug
   ```

## 7. Verify

- Open the app → grant the notification prompt → check `user_push_tokens` table has a row.
- Send yourself a message from another account → push notification appears even with the app closed.
- Tap the notification → opens the conversation directly.

## What's where

| File | What it does |
|---|---|
| `supabase/migrations/007_push_notifications.sql` | Token table, RLS, triggers on `messages` and `connections`, helper that calls the edge function |
| `supabase/functions/send-push/index.ts` | Edge function: looks up tokens, signs an FCM JWT, sends via FCM HTTP v1, prunes stale tokens |
| `src/lib/firebase.ts` | Vite-env-driven Firebase config |
| `src/lib/pushNotifications.ts` | Unified register API — picks Capacitor on native or Firebase Web SDK on browser. Persists tokens. Handles foreground messages and tap navigation. |
| `public/firebase-messaging-sw.js` | Background message handler + click → focus/open the right chat |
| `src/context/AuthContext.tsx` | Calls `registerPushNotifications` on `SIGNED_IN`, `unregisterPushToken` on `SIGNED_OUT` |

## Tweaking

- **Don't notify when the user is already viewing that conversation** — handled in `pushNotifications.ts` via `document.visibilityState`. For mobile in-app, add a similar check inside `ChatPage` if needed.
- **Stale token cleanup** — already automatic: any FCM `UNREGISTERED` / `INVALID_ARGUMENT` response triggers a `DELETE` on that token.
- **Disable push** — comment out the two `registerPushNotifications` calls in `AuthContext.tsx`. Existing realtime in-app notifications keep working independently.

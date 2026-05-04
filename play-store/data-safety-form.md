# CROSSOUL — Data Safety Form Answers
# Google Play Console → Store presence → Data safety

---

## Section 1: Data collection and security

**Does your app collect or share any of the required user data types?**
→ YES

**Is all of the user data collected by your app encrypted in transit?**
→ YES

**Do you provide a way for users to request that their data is deleted?**
→ YES
(Users can email crossoul15@gmail.com to request account + data deletion)

---

## Section 2: Data types collected

Go through each category and answer as follows:

### Personal info
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| Name | YES | NO | Optional | User profile / alias display |
| Email address | YES | NO | Required | Account authentication |
| User IDs | YES | NO | Required | Internal account identification |

### Location
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| Approximate location | YES | NO | Optional | Campus discovery / nearby content |
| Precise location | NO | — | — | — |

### App activity
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| App interactions | YES | NO | Required | App functionality / improvement |
| In-app search history | NO | — | — | — |
| Installed apps | NO | — | — | — |
| Other user-generated content | YES | NO | Optional | Posts, messages, media shared by user |

### App info and performance
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| Crash logs | YES | NO | Required | Bug fixing and app stability |

### Messages
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| In-app messages | YES | NO | Required | Core messaging feature |

### Photos and videos
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| Photos | YES | NO | Optional | User posts and profile media |
| Videos | YES | NO | Optional | User posts and media |

### Device or other IDs
| Data type | Collected? | Shared? | Required or optional? | Purpose |
|-----------|-----------|---------|----------------------|---------|
| Device or other IDs | YES | NO | Required | Push notification delivery (Firebase token) |

---

## Section 3: Data sharing

**Do you share any of the collected data with third parties?**
→ YES (limited)

Shared with:
- **Firebase (Google)** — device token for push notification delivery only
- **Supabase** — data storage and authentication infrastructure (acting as data processor, not independent third party)

Do NOT select "sold to third parties" — we do not sell data.

---

## Section 4: Security practices

**Is user data encrypted in transit?**
→ YES (HTTPS / TLS for all API calls)

**Can users request data deletion?**
→ YES — via email to crossoul15@gmail.com

---

## Summary checklist for the form UI

When going through the Play Console form, select:

- [x] Name
- [x] Email address
- [x] User IDs
- [x] Approximate location
- [x] App interactions
- [x] Other user-generated content (posts, media)
- [x] Crash logs
- [x] In-app messages
- [x] Photos
- [x] Videos
- [x] Device or other IDs

For each selected type:
- **Collected by the app**: YES
- **Shared with third parties**: NO (except device ID → Firebase for push)
- **Encrypted in transit**: YES
- **Users can request deletion**: YES

# SetMatch - Product Requirements Document

## Overview
SetMatch is a niche dating platform for **media production professionals and entertainment creatives** (filmmakers, videographers, editors, photographers, producers, actors, writers, designers, audio engineers). Users match on creative profession, lifestyle, artistic interests, and relationship intent — not just photos and proximity.

## Tech Stack
- **Frontend**: React Native + Expo (SDK 54), Expo Router (file-based routing), TypeScript
- **Backend**: FastAPI (Python) with Motor (async MongoDB driver)
- **Database**: MongoDB (local)
- **Auth**: Custom email/password (bcrypt + Bearer session tokens) + Emergent Google OAuth

## Core Features (MVP Complete)
1. **Authentication** — Email/password register & login; Emergent Google OAuth for web preview
2. **Onboarding** — 7-step wizard (basics → roles → industries → lifestyle → photos → bio/prompts → preferences)
3. **Discovery feed** — Full-bleed card UI with name, age, location, roles, bio; Like / Pass actions
4. **Matching** — Mutual like creates a match; "Cut. It's a match." celebration modal
5. **Messaging** — Polling-based chat (4-second interval); threaded message bubbles
6. **Filters** — Age range, roles, industries, relationship intent (bottom-sheet)
7. **Profile views** — Self profile + other user profile with photo gallery, prompts, lifestyle, portfolio
8. **Safety** — Block user, Report user (6 predefined reasons)
9. **Seed data** — 12 pre-seeded creative demo profiles; 9 roles, 7 industries, 5 prompts

## Route Map (Expo Router)
- `/` — splash/router (redirects based on auth + onboarding state)
- `/welcome` — unauthenticated landing
- `/login`, `/register` — auth screens
- `/onboarding` — multi-step profile creation
- `/(tabs)/discover` — discovery feed (tab)
- `/(tabs)/matches` — matches list (tab)
- `/(tabs)/me` — self profile (tab)
- `/chat/[matchId]` — chat thread
- `/user/[userId]` — other user profile view

## API Surface (`/api` prefix)
**Auth**: POST /auth/register, /auth/login, /auth/google/session, /auth/logout, GET /auth/me
**Reference**: GET /roles, /industries, /prompts
**Profile**: GET /profile/me, PUT /profile/me, GET /profile/{user_id}
**Discovery**: GET /discover (filters: min_age, max_age, roles, industries, relationship_intent)
**Matching**: POST /likes, POST /passes, GET /matches
**Messaging**: GET /messages/{match_id}, POST /messages
**Safety**: POST /reports, POST /blocks

## Data Model (MongoDB)
- `users` — auth identity (user_id, email, password_hash, auth_provider, onboarding_complete)
- `user_sessions` — bearer session tokens with timezone-aware expiry
- `profiles` — full profile (1:1 with users) incl. photos (base64), roles, industries, prompts, preferences
- `roles`, `industries`, `prompts` — reference collections (auto-seeded on startup)
- `likes` — liker_id + liked_id (unique pair); supports is_pass flag
- `matches` — match_id, user1_id, user2_id, matched_at
- `messages` — id, match_id, sender_id, message_text, created_at
- `reports`, `blocks` — safety collections

## Design System
- Theme: dark cinematic/editorial aesthetic (Archetype 5 — Jewel & Luxury)
- Primary background `#0A0A0B`, surface `#121214`, accent `#E97B15` (amber/ember)
- Typography: Georgia serif headings + system sans body
- Test IDs on every interactive element (kebab-case)

## Smart Business Enhancement
**Creative DNA Matching (future)**: Score compatibility based on overlapping roles + industries + work style, surfacing higher-signal matches first. Foundation in place (roles/industries stored as arrays, ready for aggregation pipeline).

## Not Built (Deferred)
- AI-powered matching
- Video intros
- Subscriptions / payments
- Advanced moderation queue
- Social feeds / portfolio hosting
- Distance-based location (city text only)

## Known Limitations
- Google OAuth works on web preview only (mobile native deep-link requires eject/custom scheme).
- Messaging uses 4s polling rather than WebSocket (user-chosen MVP approach).
- No push notifications.

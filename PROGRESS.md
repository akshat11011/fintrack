# Finance Tracker — Build Progress

> To resume: tell Claude "resume where you left". Claude reads this file and continues from the first unchecked step.

## Phase 1 — Setup
- [x] Create `Oolka/Projects` and `Oolka/CV` folders
- [x] Create this PROGRESS.md
- [x] .gitignore + git init

## Phase 2 — Backend (Node + Express + MongoDB + Socket.io, TypeScript)
- [x] package.json, tsconfig, folder structure, .env.example
- [x] DB connection + config
- [x] User model + JWT auth (register, login, me)
- [x] Transaction model + CRUD routes (with filters, pagination)
- [x] Budget model + routes
- [x] Summary/stats endpoint (monthly totals, category split)
- [x] Sync endpoint for offline clients (push changes / pull since timestamp)
- [x] Socket.io: emit transaction/budget changes to the user's room
- [x] Validation (zod), error handling, CORS
- [x] Install deps + type-check passes

## Phase 3 — Web app (React + Vite + TypeScript + Redux Toolkit)
- [x] Scaffold, routing, Redux store, API client
- [x] Auth pages (login/register)
- [x] Dashboard (summary cards + charts)
- [x] Transactions list + add/edit/delete
- [x] Budgets page
- [x] Socket.io live updates
- [x] Build passes
- [ ] Manual browser test with backend running (do together with user)

## Phase 4 — Mobile app (React Native + Expo + TypeScript + Redux Toolkit)
- [x] Scaffold Expo app, navigation (auth stack + tabs)
- [x] Redux store, API client, secure token storage
- [x] Auth screens
- [x] Dashboard screen with charts
- [x] Transactions list (FlatList, pull-to-refresh) + add/edit form
- [x] Budgets screen + local notification when budget exceeded
- [x] Offline-first: SQLite local DB + sync queue + network detection
- [x] Socket.io live updates
- [x] Dark mode
- [x] Type-check passes, expo-doctor 20/20, Android bundle exports
- [x] Run on a real phone with Expo Go (works; needed firewall allow rule for Node on Private network + REACT_NATIVE_PACKAGER_HOSTNAME)

## Phase 5 — Polish
- [x] README with setup, tech decisions
- [ ] Add screenshots / demo GIF (needs app running on phone)
- [x] HOW_IT_WORKS.md (interview prep explanations)
- [x] APK build guide (EAS)

## Phase 5b — Make it recruiter-ready (deploy steps deferred by user until after the CV)
- [x] Backend tests (Vitest + Supertest + mongodb-memory-server): 24 passing
- [x] Mobile tests (jest-expo + RNTL): 17 passing
- [x] Git commit (4 commits on main)
- [x] Push to GitHub: https://github.com/akshat11011/fintrack
- [x] Deploy config committed: render.yaml (both repos), web/vercel.json, chat-app eas.json; prod requires MONGODB_URI
- [x] Step 1: MongoDB Atlas cluster (db names fintrack, chatwave)
- [x] Step 2: Render live: https://fintrack-api-puxc.onrender.com, https://chatwave-api-zm9h.onrender.com
- [x] Deploy web (Vercel): https://fintrack-three-neon.vercel.app (CORS_ORIGIN set on Render)
- [ ] Step 4: Build APKs with EAS (user runs `npx eas-cli@latest login` + `build -p android --profile preview` in finance-tracker/mobile and chat-app/mobile), then add links to READMEs + CV

## Phase 5c — Project 2: Real-time chat app
Focus on skills Project 1 lacks: Reanimated, Gesture Handler, camera/gallery, infinite scroll, push notifications, tests.
- [ ] Plan agreed with user

## Phase 6 — CV
- [ ] Collect user details
- [ ] Build CV in `Oolka/CV`

# FinTrack: Offline-first Personal Finance Tracker

[![CI](https://github.com/akshat11011/fintrack/actions/workflows/ci.yml/badge.svg)](https://github.com/akshat11011/fintrack/actions/workflows/ci.yml)

A full-stack expense tracker with a **React Native (Expo) mobile app**, a **React web app** and a shared **Node.js + MongoDB API**.
The mobile app works fully **offline** (SQLite) and syncs automatically when the connection returns. Changes appear **live** on every device through WebSockets.

## Live demo

- **Web app:** https://fintrack-three-neon.vercel.app (sign up with any email; no verification)
- **API:** https://fintrack-api-puxc.onrender.com/api/health
- **Android app (APK):** [install page](https://expo.dev/accounts/akshat11011s-team/projects/fintrack/builds/6a02de47-14df-4838-bbc2-182c4910b952): open it on an Android phone, tap Install, and allow installing from your browser

> Hosted on free tiers (Vercel, Render, MongoDB Atlas). The API sleeps when idle, so the **first request can take about 30–50 seconds** to wake it up; after that it's fast.

## Features

| | Mobile (React Native) | Web (React) |
|---|---|---|
| JWT sign-up / login | ✅ token in SecureStore (encrypted) | ✅ |
| Add / edit / delete income & expenses | ✅ | ✅ |
| Dashboard: balance, daily cash-flow chart, category donut | ✅ (custom SVG charts) | ✅ (Recharts) |
| Monthly budgets per category with progress bars | ✅ | ✅ |
| Budget alerts (local notification at 80% / 100%) | ✅ | — |
| **Offline-first**: SQLite local DB, sync queue, auto-sync on reconnect | ✅ | — |
| **Real-time sync** across devices (Socket.io) | ✅ | ✅ |
| Search, filters, month switcher, day-grouped list | ✅ | ✅ (server-side pagination) |
| Dark mode (system / light / dark) | ✅ | ✅ |

## Tech stack

- **Mobile:** React Native 0.88, Expo SDK 58, Expo Router (file-based navigation, protected routes), TypeScript, Redux Toolkit, expo-sqlite, expo-secure-store, expo-notifications, NetInfo, react-native-svg, socket.io-client
- **Web:** React 19, Vite, TypeScript, Redux Toolkit + RTK Query, React Router, Recharts, socket.io-client
- **Backend:** Node.js, Express 5, MongoDB + Mongoose, JWT, bcrypt, Zod validation, Socket.io, Helmet
- **Testing:** Vitest, Supertest, mongodb-memory-server, Jest (jest-expo), React Native Testing Library

## Architecture

```
┌──────────────┐   REST + /sync    ┌──────────────────────┐
│ Mobile (RN)  │ ◄───────────────► │  Express API         │
│ SQLite = UI  │   WebSocket       │  JWT · Zod · LWW     │──► MongoDB
│ source of    │ ◄──"data:changed"─│  Socket.io rooms     │
│ truth        │                   └──────────────────────┘
└──────────────┘                          ▲
┌──────────────┐   REST (RTK Query)       │
│ Web (React)  │ ◄────────────────────────┘
└──────────────┘
```

See **[HOW_IT_WORKS.md](HOW_IT_WORKS.md)** for a walkthrough of every part (useful for interviews).

## Run it locally

**You need:** Node.js 18+, MongoDB (local, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster), and the **Expo Go** app on your phone.

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env        # set MONGODB_URI (and JWT_SECRET for production)
npm run dev                 # http://localhost:4000/api/health
```

### 2. Web
```bash
cd web
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm run dev                 # http://localhost:5173
```

### 3. Mobile
```bash
cd mobile
npm install
npx expo start              # scan the QR code with Expo Go
```
Your phone and computer must be on the **same Wi-Fi**. The app finds the backend automatically using the IP of the computer running `expo start`.
If Windows Firewall asks, allow Node.js on private networks so the phone can reach port 4000.

### Try the offline mode
1. Log in on the phone, then turn on **airplane mode**.
2. Add a few expenses. They appear instantly and an "Offline" banner shows how many are waiting.
3. Turn airplane mode off. The app syncs on its own, and the web app updates live.

## Tests

```bash
cd backend && npm test   # 24 API tests (Vitest + Supertest + in-memory MongoDB)
cd mobile  && npm test   # 17 tests (Jest + React Native Testing Library)
```

- **Backend:** auth (hashing, no email enumeration), validation, user data isolation, pagination and filters, regex-injection safety, stats with time zones, and the full **offline sync protocol** (last-write-wins, tombstones, client ids, cross-user protection)
- **Mobile:** dashboard math, the **sync engine** (order of operations, nothing lost on failure, one sync at a time), **budget alert thresholds**, and component rendering and interaction

## Build an APK

```bash
cd mobile
npx eas-cli@latest login
# set EXPO_PUBLIC_API_URL in eas.json → build.preview.env to your deployed backend URL
npx eas-cli@latest build -p android --profile preview
```
EAS builds in the cloud and gives you a download link for the `.apk`. Put that link in this README and on your CV.

## API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | Returns `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/transactions?from&to&type&category&search&page&limit` | Paginated, newest first |
| POST / PUT / DELETE | `/api/transactions[/:id]` | CRUD (delete is a soft delete) |
| GET / POST / PUT / DELETE | `/api/budgets[/:id]` | One budget per category |
| GET | `/api/stats/summary?from&to&tz` | Totals, by-category, daily series, budget usage (MongoDB aggregation) |
| POST | `/api/sync` | Offline sync: push local changes, pull changes since `lastPulledAt` |

## Project structure

```
backend/src   config · models · routes · services (last-write-wins upserts) · socket.ts
web/src       store (authSlice, RTK Query api) · pages · components · lib
mobile/src    app/ (Expo Router screens) · db/ (SQLite) · sync/ (sync engine, realtime) · store/ · components/
```

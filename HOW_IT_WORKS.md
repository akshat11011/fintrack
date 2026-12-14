# How FinTrack works (interview prep)

Read this, then open each file it mentions and change something small. If you can explain each section in your own words, you can defend this project in any interview.

---

## 1. The big idea: offline-first

**The phone never waits for the server.** Every screen reads from a local **SQLite** database (`mobile/src/db`).
When you add an expense:

1. `saveTransaction` (`mobile/src/store/actions.ts`) writes it to SQLite with `dirty = 1` ("not on the server yet").
2. Redux is reloaded from SQLite → the UI updates **instantly**.
3. `syncNow()` runs in the background. If you're offline it simply does nothing. The row stays dirty until later.

**Q: Why SQLite and not AsyncStorage?**
AsyncStorage is a simple key-value store. To filter by month or count unsynced rows you would load *everything* into JS. SQLite gives real tables, indexes and queries (`WHERE dirty = 1`), plus transactions so a sync can't half-apply.

## 2. The sync protocol (`POST /api/sync`)

`mobile/src/sync/syncEngine.ts` ↔ `backend/src/routes/sync.ts`

```
phone → { lastPulledAt, changes: { transactions: [dirty rows], budgets: [dirty rows] } }
server → { timestamp, changes: { everything changed since lastPulledAt } }
```

1. **Push:** the server applies each change with **last-write-wins** (`backend/src/services/records.ts`): if the stored copy has a newer `updatedAt`, the incoming one is ignored.
2. **Mark clean:** the phone sets `dirty = 0` *only if the row wasn't edited again during the request* (`UPDATE … WHERE id = ? AND updated_at = ?`).
3. **Pull:** the server returns everything with `serverUpdatedAt > lastPulledAt`. The phone merges it, but keeps a local row if it has newer unsent edits.
4. The phone stores the new `timestamp` for next time.

**Key design decisions (common interview questions):**
- **Client-generated UUIDs** (`expo-crypto randomUUID`): a record created offline already has its final id, so there's no "temp id → server id" remapping.
- **Two timestamps:** `updatedAt` = when the *user* edited (used to resolve conflicts). `serverUpdatedAt` = when the *server* received it (used for pulls). With only `updatedAt`, an edit made offline yesterday and pushed today would be missed by other devices whose last pull was this morning.
- **Soft deletes (tombstones):** deleting sets `deleted = true` instead of removing the row, so other devices learn about the deletion on their next pull.
- **Pull overlap:** pulls look back 10 seconds extra to cover writes in flight. Re-applying a record is harmless (idempotent).
- **One sync at a time:** `runSync` keeps a single running promise. A request made during a sync queues exactly one more round.

**When does it sync?** After every local change, when the network comes back (`NetInfo`), when the app returns to the foreground (`AppState`), on pull-to-refresh, and when the server says another device changed something (WebSocket).

**Limitation to mention honestly:** last-write-wins works per *record*. If two devices edit the same transaction offline, the later edit wins entirely. Field-level merging or CRDTs would fix this, but they add complexity a personal finance app doesn't need.

## 3. Real-time updates (Socket.io)

`backend/src/socket.ts`, `mobile/src/sync/realtime.ts`, `web/src/components/Layout.tsx`

- The socket authenticates with the **same JWT** (`io.use` middleware).
- Each user joins a private room `user:<id>`.
- After any write, the server emits `data:changed` to that room, **except the socket that made the change** (the client sends its socket id in an `x-socket-id` header).
- The phone reacts by running a sync. The web reacts by invalidating RTK Query tags so the affected queries re-fetch.

**Q: Why not just send the changed record through the socket?** Then you need to handle ordering and missed messages yourself. A "something changed → pull" signal reuses the sync protocol, which already handles all of that.

## 4. State management

**Mobile: Redux Toolkit** (`mobile/src/store`)
- `auth`: checking / signedIn / signedOut, token, user
- `data`: a mirror of SQLite for rendering
- `sync`: online, live, pending count, last synced, error
- `settings`: theme preference
- Thunks in `actions.ts` hold the side effects (SQLite, API, notifications).
- Dashboard numbers are **derived** with `useMemo` (`store/summary.ts`) instead of being stored, so there's no duplicated state that could go stale.

**Web: RTK Query** (`web/src/store/api.ts`) handles fetching, caching and loading states.
Mutations **invalidate tags** (`Transactions`, `Summary`), and every query that provides those tags re-fetches automatically.

**Q: Why Redux and not Context?** Context re-renders every consumer on any change and has no devtools or middleware. Redux Toolkit gives selectors (components re-render only when *their* slice changes), thunks for async logic, and RTK Query for server cache. It's also what Oolka's job post asks for.

## 5. Authentication & security

- Passwords are hashed with **bcrypt** and never returned (`select: false` on the schema).
- A **JWT** (7-day expiry) is sent as `Authorization: Bearer …`.
- Mobile stores it in **expo-secure-store** (Keychain on iOS, Keystore on Android), not plain storage.
- Login returns the same error for "no such email" and "wrong password", so attackers can't discover which emails are registered.
- A 401 from any request logs the user out automatically (both apps).
- All input is validated with **Zod** on the server. User search text is regex-escaped before it reaches MongoDB.
- On logout the phone **deletes the local database**, so the next user can't see the previous user's data.

## 6. Navigation (Expo Router)

File-based routes in `mobile/src/app`:
```
_layout.tsx          root Stack + providers + NetInfo/AppState listeners
(auth)/login, register
(tabs)/index, transactions, budgets, settings
transaction.tsx      modal, used for add (no params) and edit (?id=…)
```
`Stack.Protected guard={signedIn}` means the tabs **don't exist** for a logged-out user. Logging in flips the guard and the navigator switches screens by itself, with no manual `navigate()` calls.

## 7. Performance choices

- `SectionList` grouped by day with `initialNumToRender`, `windowSize` and `removeClippedSubviews`.
- `TransactionRow` is wrapped in `React.memo`, and its callbacks are wrapped in `useCallback`, so rows don't re-render when unrelated state changes.
- `useDeferredValue` on the search box keeps typing smooth while the list filters.
- Charts are hand-built with Views and `react-native-svg` instead of a large chart library. The bundle stays smaller, everything works in Expo Go, and every line is explainable.
- SQLite indexes on `date` and `dirty`. MongoDB compound indexes on `{user, date}` and `{user, serverUpdatedAt}`.

## 8. Budget notifications

After an expense is saved, `checkBudget` compares the category's spend **before and after** the change. A local notification (`expo-notifications`) fires only when the spend **crosses** 80% or 100%, not on every later expense. Local notifications work offline and in Expo Go, with no push server needed.

## 9. Testing

| Where | Tool | What's covered |
|---|---|---|
| `backend/tests` | Vitest + Supertest + **mongodb-memory-server** | Real HTTP requests against the real Express app and a throwaway in-memory MongoDB |
| `mobile/src/__tests__` | Jest (jest-expo) + React Native Testing Library | Pure logic, thunks with a fake database, and components |

**Interview talking points:**
- *"What did you test first?"* The **sync protocol**, because it's the riskiest part: losing a user's offline data is the worst bug this app could have. One test proves that a failed request leaves rows dirty, so nothing is lost.
- *"How do you test code that uses SQLite or the network?"* With **mocks**. `jest.mock('../db/repo')` swaps the database for an in-memory fake, so the real Redux thunks run fast and predictably.
- *"How do you know your tests work?"* I broke the 80% alert threshold on purpose and confirmed the tests failed. A test that can't fail is worthless.
- The stats test checks a **time-zone edge case**: an expense at 01:30 IST on Dec 11 is still Dec 10 in UTC, and it must show up on Dec 11.

## 10. Things you could add next (good answers to "what would you improve?")

- End-to-end tests with Maestro (tap through the real app on an emulator).
- CI: run both test suites on every push with GitHub Actions.
- Recurring transactions (rent, salary).
- CSV export and import.
- Biometric lock with `expo-local-authentication`.
- A refresh-token flow instead of a single 7-day token.
- Deploy: the backend to Render or Railway, the database to MongoDB Atlas, the web app to Vercel.

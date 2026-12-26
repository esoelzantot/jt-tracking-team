# Tracking Hub — J&T Express

Internal tool for the Tracking Team: type a shipper's **name or code** and instantly see the
account manager, the support agent who covers them, and the pickup branch stats.

## Features
- **Instant search** (name / code / last digits of the code, Arabic-aware, typo tolerant) with a live profile card.
- **Leave hand-off**: set an agent to *On leave* and every search for their clients shows the support agent instead.
  - Per-client `Support agent`, or a per-agent `Default cover agent` that covers all their accounts.
- **Shared branches** (e.g. GI-Project BR): each client has its own account manager; unassigned clients are flagged.
- **Agents** directory with generated avatars (male / female / hijab), branches, clients and workload.
- **Branches** list with volume, customers and agents.
- **Dashboard** (admins only): members and their access, overview, clients / agents / branches CRUD, bulk assign, Excel import and export.
- **Roles**: search is open to everyone, agents and branches need a member account (see below).
- Arabic (RTL) + English, mobile-first.

## Run locally
```bash
npm install
npm run dev
npm test
```
Without Firebase keys the app runs in **demo mode** (data is kept in the browser; any email signs in).

## Roles
| Role | Who | Sees |
|---|---|---|
| Viewer | anyone, not signed in | Search only: client name, code and branch; agent name, ID and status |
| Member | signed in, with an active `members/{uid}` | Search with phones and notes, agents, branches |
| Admin | signed in, with an `admins/{uid}` | Everything, and the dashboard |

Firestore rules can't hide single fields, so viewers read separate copies (`public_clients`, `public_agents`,
`public_branches`) holding only the fields listed in `src/lib/access.ts`. Every change made in the app updates both.
After editing data in the Firebase console, press **Dashboard → Members → Refresh search data**.
Anything in the public copies can be read by anyone on the internet, including the whole client list.

Add members in **Dashboard → Members**. Admins are still added in the Firebase console.

## Tests
```bash
npm test            # unit tests
npm run test:rules  # firestore.rules, in the Firebase emulator (needs a recent Java, 25 or newer)
```
To run the app against the emulators, set `NEXT_PUBLIC_FIREBASE_EMULATORS=1` and start `npx firebase-tools emulators:start`.

## Connect Firebase
1. Create a Firebase project → add a **Web app** → copy the config into `.env.local` (see `.env.example`).
2. Enable **Firestore** and **Authentication → Email/Password**.
3. Create the admin users in Authentication, then for each one create a document `admins/{uid}` in Firestore (any content).
4. Deploy the security rules: `npx firebase-tools deploy --only firestore:rules`
   When updating a live site, deploy the app first, then the rules, then open `/dashboard` as an admin once:
   that first visit creates the public search data. Until then, search is empty for visitors.
5. Sign in on `/dashboard` → **Import Excel** → drop the Tracking Team sheet → **Merge**.

Re-importing later with **Merge** keeps the assignments, support agents, statuses, phones and branch agents edited in the dashboard.
Branches whose agents were not edited follow the sheet, and an agent whose ID was changed in the dashboard is still recognised.

## Data model (Firestore)
| Collection | Doc id | Fields |
|---|---|---|
| `clients` | client code | name, code, branchId, agentId, supportAgentId, notes |
| `agents` | agent ID | name, gender, hijab, status (`active`/`leave`/`off`), coverAgentId, phone, email, area, formerIds[] |
| `branches` | slug of name | name, area, avgShipmentsPerDay, totalCustomers, agentIds[], sheetAgentIds[] |

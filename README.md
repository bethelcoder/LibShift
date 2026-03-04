# ShiftFair MVP

A fair shift-scheduling SaaS for library assistants (and similar orgs). Admins manage monthly rosters, booking rounds, and auto-assign safety nets. Assistants book slots via unique invite links — no login required.

---

## Features

- **Booking Rounds** with per-round hour caps (R1:6h → R2:12h → R3:18h → R4:23h)
- **Staged Slot Release**: E1/U1 in Round 1, E2/U2 in Round 2, S1/S2/S3 in Round 3
- **Race-safe claiming** via MongoDB transactions
- **Auto-Assign Safety Net**: brings all assistants up to minimum guarantee hours after Round 1
- **Monthly max** of 23h enforced
- **Capacity**: 2 seats per slot, preventing over-booking
- **Audit Log**: every action recorded
- **Public holiday support**: closed dates via slot `isClosed` flag

---

## Tech Stack

- **Next.js 15** (App Router, TypeScript)
- **MongoDB** via **Mongoose** (transactions for race safety)
- **Tailwind CSS** + custom dark design
- **Zod** for validation, **bcryptjs** for passwords
- Session via signed httpOnly cookie

---

## Setup

### 1. Prerequisites

- Node.js 18+ 
- MongoDB running locally OR MongoDB Atlas connection string
  - For transactions, MongoDB must run as a replica set (Atlas free tier works; local: `mongod --replSet rs0`)

### 2. Clone & Install

```bash
cd shiftfair
npm install
```

### 3. Environment Variables

Copy the example file:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
MONGO_URI=mongodb://localhost:27017/shiftfair
SESSION_SECRET=your_long_random_secret_here
BASE_URL=http://localhost:3000
```

**For local MongoDB transactions**, start MongoDB as a replica set:

```bash
mongod --replSet rs0 --dbpath /data/db --port 27017
# In another terminal:
mongosh --eval "rs.initiate()"
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Quick Start (End-to-End)

### Option A: Seed Script (Recommended)

With the dev server running:

```bash
npx tsx scripts/seed-march-2026.ts
```

This creates:
- Admin account (admin@shiftfair.demo / ShiftFair2026!)
- March 2026 roster with 2026-03-21 (Human Rights Day) closed
- All slots generated (weekday E1/E2, Sunday U1/U2, Saturday S1/S2/S3)
- 5 demo assistants with unique invite links
- Roster opened for booking (Round 1)

### Option B: Manual Setup

1. Go to [/admin/register](http://localhost:3000/admin/register)
2. Create your organization and admin account
3. Go to **Rosters → New Roster**
4. Select March 2026, enter closed dates (e.g., `2026-03-21`), click **Create**
5. Go to **Assistants → Bulk Create**, enter names (one per line)
6. Copy the invite links and share with assistants
7. On the roster, click **Open Booking** to enable Round 1

---

## Admin Workflow

| Step | Action | URL |
|------|--------|-----|
| 1 | Register / login | `/admin/login` |
| 2 | Create March 2026 roster | `/admin/rosters/new` |
| 3 | Invite assistants | `/admin/assistants` |
| 4 | Open booking (Round 1) | `/admin/rosters/[id]` |
| 5 | After Round 1 closes: Run Auto-Assign | `/admin/rosters/[id]` → "Run Auto-Assign" |
| 6 | Advance to Round 2, 3, 4 | Click Round 2/3/4 button |
| 7 | Lock roster when complete | "Lock Roster" button |
| 8 | View audit trail | `/admin/audit` |

---

## Assistant Workflow

Assistants receive a link: `http://localhost:3000/r?token=INVITE_TOKEN&rosterId=ROSTER_ID`

On this page they can:
- See all slots for the current round
- Book/unbook slots (with live seat counts)
- See their booked hours and round cap progress
- See AUTO_ASSIGN badge on auto-assigned slots

---

## API Reference

### Admin Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register admin + org |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Current admin info |

### Rosters (admin only)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/rosters` | Create roster |
| GET | `/api/rosters` | List rosters |
| GET | `/api/rosters/:id` | Get roster detail |
| PATCH | `/api/rosters/:id` | Update status/round/policy |
| POST | `/api/rosters/:id/generate-slots` | Generate slots (pass `closedDates`) |
| POST | `/api/rosters/:id/auto-assign` | Run auto-assign safety net |
| GET | `/api/rosters/:id/monitor` | Hours distribution |

### Assistants (admin only)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/assistants` | Bulk create assistants |
| GET | `/api/assistants` | List assistants with invite links |

### Assistant Booking (token-based)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/assistant/session?token=T` | Resolve assistant + available rosters |
| GET | `/api/assistant/rosters/:id?token=T` | Get slots + claims for roster |
| POST | `/api/assistant/claim` | Claim a slot `{token, rosterId, slotId}` |
| POST | `/api/assistant/unclaim` | Unclaim a slot `{token, rosterId, slotId}` |

---

## Business Rules

### Slot Tags & Release Rounds
| Tag | Times | Day Type | Round |
|-----|-------|----------|-------|
| E1 | 17:00–20:00 (3h) | Weekday | 1 |
| E2 | 20:00–23:00 (3h) | Weekday | 2 |
| U1 | 14:00–17:00 (3h) | Sunday | 1 |
| U2 | 17:00–20:00 (3h) | Sunday | 2 |
| S1 | 08:30–11:30 (3h) | Saturday | 3 |
| S2 | 11:30–14:30 (3h) | Saturday | 3 |
| S3 | 14:30–17:00 (2.5h) | Saturday | 3 |

### Round Caps
| Round | Max bookable hours |
|-------|--------------------|
| 1 | 6h |
| 2 | 12h |
| 3 | 18h |
| 4 | 23h (monthly max) |

### Auto-Assign Safety Net
- Triggered after Round 1 closes (manual or programmatic)
- Finds all assistants with < 6h (minimum guarantee)
- Assigns available Round 1 slots (sorted by date ASC)
- Fills up each assistant in ascending hours order (lowest first)
- Claims are marked `source: AUTO_ASSIGN`

---

## Race Condition Safety

Slot claiming uses **MongoDB transactions**:
1. `canClaimSlot()` pre-validates (fast path)
2. `claimSlot()` opens a session + `withTransaction`:
   - Re-counts capacity inside transaction
   - Re-computes hours inside transaction
   - Inserts Claim document
   - Writes AuditLog
3. Unique index `(slotId, assistantId)` prevents duplicate claims at the DB level
4. A `POST /api/assistant/claim` that races will get a 422 error: "Slot is full"

> **Note**: MongoDB transactions require a replica set. For local dev, either use Atlas free tier or start local MongoDB with `--replSet rs0`.

---

## Architecture

```
app/
├── api/
│   ├── auth/           # register, login, logout, me
│   ├── rosters/        # CRUD + generate-slots + auto-assign + monitor
│   ├── assistants/     # bulk create + list
│   ├── assistant/      # session, rosters/[id], claim, unclaim
│   └── audit/          # audit log
├── admin/              # Admin UI pages
│   ├── login, register
│   ├── rosters/ (list, [id], new)
│   ├── assistants/
│   └── audit/
├── r/                  # Assistant booking page (?token=...)
└── page.tsx            # Landing page

lib/
├── db.ts               # MongoDB connection (cached)
├── auth.ts             # Admin session helpers
├── booking.ts          # Core business logic (claim, unclaim, auto-assign)
├── slotGenerator.ts    # Slot template library
└── models/             # Mongoose models (7 total)
```

---

## Troubleshooting

**Transactions fail with "Transaction numbers are only allowed..."**
→ MongoDB is not running as a replica set. See setup above.

**"Slot is full" immediately**
→ Two assistants claimed the last seat simultaneously. This is correct behavior — one succeeds, one gets 422.

**Invite links show TOKEN placeholder**
→ Set `BASE_URL` in `.env.local` to your actual server URL.

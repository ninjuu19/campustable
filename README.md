# Swiggy Campus Table

**One planner for every recurring campus meal.** Students and organisers say what they need; an AI plans it; Swiggy restaurants cook to count; orders are batched to one drop point.

Prototype for Swiggy's *Food for Thought 2.0*. Not affiliated with or endorsed by Swiggy.

**Live demo: [campustable.vercel.app](https://campustable.vercel.app)**: pick a role on the landing page. Runs on the demo Swiggy adapter; no real orders are placed.

| Flow | Who | What |
|---|---|---|
| **Mess Top-Up** | Students, daily | Reads tonight's mess menu → suggests ₹30–70 add-ons → pre-orders until **4 pm IST** → one batch per kitchen, split into ≤ ₹1,000 orders → pickup rack at the mess door, 4-digit code |
| **Club & Hackathon Planner** | Organisers, weekly | Headcount + budget + window + drop point → diet poll → AI timed multi-kitchen plan → track every order |
| **Mess Committee** | Coordinator | Enter menu & cutoff, live add-on count, **review & confirm batch** |
| **Ops Dashboard** | Ops | "Hostel B, tonight" tiles, evening timeline, demo clock |

## AI planner (Gemini)

Put a key from [aistudio.google.com](https://aistudio.google.com) in `gemini-key.txt` in the project folder (gitignored) or set `GEMINI_API_KEY`. Optional `GEMINI_MODEL` (default: the newest Flash model your key can use, found via `models.list`). Without a key everything still works on the rule-based planner, and the organiser screen shows which one made the plan.

- **Mess gap suggester:** 3–5 add-ons priced ₹30–70; any ID that isn't in the fetched menu is dropped.
- **Diet poll parser:** turns free text into `{diet, allergies, notes, confidence}`; answers under 0.7 confidence are flagged for a one-tap fix. Allergies found by either parser are always kept.
- **Event planner:** a timed plan with at most 2 kitchens per meal and Jain items kept separate. Every plan is re-validated (real items, real prices, OPEN kitchens, budget, diet coverage). If an AI plan fails validation, the rule-based plan is shown instead.
- **Allergy rule:** dishes that mention an allergen are excluded, and every item carries a "Confirm with restaurant" warning. No dish is ever labelled allergen-free; text is sanitised.

## Build status

| Phase | Status |
|---|---|
| 1. Scaffold, design tokens, landing, role switcher, data model + seed (Firestore) | ✅ |
| 2. `DemoSwiggyAdapter` + splitter / cutoff / pickup logic + Vitest | ✅ 28 tests |
| 3. Student flow (4 screens) | ✅ |
| 4. Committee + batch confirmation + cutoff job + ops dashboard + demo clock | ✅ Playwright e2e |
| 5. AI planner (Gemini, Zod, allergy rule) | ✅ Gemini structured output + rule-based fallback; every AI answer re-validated |
| 6. Organiser flow + "repeat last week" | ✅ create · diet poll + QR · AI plan · approve · track |
| 7. `LiveSwiggyAdapter` (OAuth 2.1 + PKCE, idempotency, ≥10 s polling) | ✅ real Food MCP over Streamable HTTP · DCR + PKCE login from Ops · encrypted tokens with auto-refresh · read-only Live check · real orders off unless `SWIGGY_ALLOW_REAL_ORDERS=yes` |
| 8. Lighthouse, Vercel deploy | ✅ live on Vercel (Mumbai `bom1`) · Lighthouse mobile: accessibility 100, best practices 96–100, SEO 100, performance 85–98 |

## Run it

```bash
npm install
cp .env.example .env.local     # add Firebase keys for Firestore mode
npm run dev                    # http://localhost:3000
```

- **No keys at all?** It still runs: in-memory demo store + demo Swiggy adapter.
- **With the Firebase server key:** drop the downloaded service-account JSON into the project folder as `service-account.json` (gitignored), or set `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`. State then lives in Firestore. The public web config for `swiggy-campus-table` is built in, so no `.env.local` is needed locally. An empty project seeds itself on the first request; Ops → *Reset demo* reseeds for today.

### Firebase setup (once, about 5 minutes)

1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (Analytics not needed).
2. **Build → Firestore Database → Create database**: production mode, region `asia-south1` (Mumbai).
3. **Build → Authentication → Get started → Sign-in method → Email/Password**: enable **Email link (passwordless sign-in)**. Add your Vercel domain under **Settings → Authorized domains**.
4. **Project settings → General → Your apps → Web app (`</>`)**: copy `apiKey`, `authDomain`, `projectId`, `appId` into the `NEXT_PUBLIC_FIREBASE_*` vars.
5. **Project settings → Service accounts → Generate new private key**: copy `project_id`, `client_email`, `private_key` into `FIREBASE_*` (server only; never commit the JSON).
6. Deploy the security rules: `npx firebase-tools deploy --only firestore:rules --project <your-project-id>`.

Local emulators (needs Java 21+; Java 25+ for firebase-tools v16): `npx firebase-tools@15 emulators:start --project demo-campustable`, then uncomment the emulator lines in `.env.local`.

```bash
npm test                       # Vitest: splitter, cutoff, idempotency, Firestore store, suggester…
npx playwright install chromium && npm run e2e   # demo script steps 1–3 on a Pixel 7 viewport
```

### Environment variables

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` / `_AUTH_DOMAIN` / `_PROJECT_ID` / `_APP_ID` | browser | Web app config (security rules protect data) |
| `FIREBASE_SERVICE_ACCOUNT` | **server only** | The whole service-account JSON on one line (what Vercel uses) |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | **server only** | Alternative to the above; enables Firestore mode |
| `GEMINI_API_KEY` | server | AI planner (phase 5) |
| `GEMINI_DISABLED` | server | `1` forces the rule-based planner even when a key is present (the e2e server sets it) |
| `SWIGGY_MODE` | server | `demo` (default) or `live` |
| `SWIGGY_MCP_URL` | server | `https://mcp.swiggy.com/food` (default) |
| `SWIGGY_ALLOW_REAL_ORDERS` | server | `yes` lets live mode call `place_food_order`. Anything else: refused before Swiggy is called |
| `OAUTH_REDIRECT_URL` | server | Optional; defaults to `<site>/api/swiggy/callback` |
| `TOKEN_ENCRYPTION_KEY` | server | Optional AES-256-GCM key for the Swiggy tokens; otherwise derived from the Firebase private key |
| `CRON_SECRET` | server | Protects `/api/cron/tick` |
| `DEMO_ROLE_SWITCHER` | server | `off` hides the judge role picker (forced off in live mode) |

## Architecture

```
Browser (Next.js 16, mobile-first)
   │  fetch /api/*            ▲ Firestore onSnapshot on live/ping → refetch (poll fallback)
   ▼                          │
Route handlers ── withState(): load docs → core logic → write only the changed fields
   │                     │
   │                     ├─ lib/core: cutoff · splitOrders (FFD, ≤₹1000) · pickup · placement · tick
   │                     └─ Firestore transactions: claimSlotClose, claimSubOrder
   ▼
SwiggyAdapter ── DemoSwiggyAdapter (default) │ LiveSwiggyAdapter → Swiggy Food MCP (phase 7)
   ▼
Firestore (rules: deny all except live/ping) · Firebase Auth email link → httpOnly session cookie
Vercel Cron → /api/cron/tick daily (Hobby limit); every page load also ticks, so the demo never waits on cron
```

**Order safety (enforced in code, unit-tested):**
1. **₹1,000 cap:** first-fit-decreasing with a ₹60 buffer, then every bin is re-verified with `get_food_cart` and re-split if `to_pay` > ₹1,000.
2. **One restaurant per cart:** the cart is flushed before each sub-order; a kitchen's sub-orders are placed back-to-back.
3. **COD only:** `paymentMethod: "Cash"`; online-only coupons are filtered out.
4. **Explicit confirmation:** batches wait in `awaiting_confirmation` until the committee taps Confirm. `placeSubOrder` refuses anything unconfirmed.
5. **Not idempotent upstream:** each sub-order has an idempotency key and a Firestore-transaction claim (status + attempt count). After a 5xx or timeout, `get_food_orders` is checked before any retry. Saves write only changed fields, so a racing worker can't overwrite a placed order. Tested with two workers racing.
6. **Tracking ≥ 10 s:** `last_polled_at` gate (real time).
7. **Minimum order:** merge, then rebalance, then top up with the cheapest item.
8. **Retries:** exponential backoff, at most 3. Errors are classified by message and HTTP status in `lib/swiggy/errors.ts`.

### Feature → Swiggy MCP tool

| App feature | Tools |
|---|---|
| Restaurants delivering to the hostel / lab gate | `search_restaurants` (OPEN only) |
| Real dishes & prices | `get_restaurant_menu`, `search_menu` |
| Build each kitchen's order | `update_food_cart`, `get_food_cart`, `flush_food_cart` |
| Best offer | `fetch_food_coupons`, `apply_food_coupon` (COD-eligible only) |
| Drop point | `get_addresses`, `create_address` |
| Place & follow live | `place_food_order`, `track_food_order`, `get_food_orders` |

### Data (Firestore)

One collection per table, with doc id = primary key: `profiles`, `hostels`, `mess_menus`, `topup_slots`, `topup_orders`, `events`, `diet_poll_responses`, `meal_plans`, `batches`, `sub_orders`, `saved_preferences`, plus server-only `app_state` (demo clock, demo Swiggy order book), `activity_log`, `swiggy_sessions`, and `live/ping`.

**Access control:** `firestore.rules` denies all direct client access except reading `live/ping`. Every read and write goes through the Next.js server with the Admin SDK, and each route checks the role: students see only their own add-ons, the committee sees its hostel, organisers see their events, and ops sees aggregates. New Auth users always start as `student`.

## Live Swiggy (phase 7)

Built against Swiggy's published Food MCP contract (mcp.swiggy.com/builders/docs).

- **Connect:** Ops → *Swiggy connection* → **Connect Swiggy**. Runs OAuth 2.1 + PKCE with Dynamic Client Registration (discovered from `/.well-known/*`), checks `state` against an httpOnly cookie, and stores the client and tokens AES-256-GCM-encrypted in Firestore `app_state` (no client access). The MCP SDK refreshes the 5-day access token on a 401.
- **Live check:** read-only `tools/list`, `get_addresses` (labels only; street addresses never leave the server) and `search_restaurants` near the default address. Works even while the app runs on demo data.
- **Who:** only an ops user signed in by email, or anyone on localhost. The public demo's role switcher can't connect or use the account.
- **`SWIGGY_MODE=live`:** swaps in `LiveSwiggyAdapter`, which maps every adapter method to the real tool and its documented fields. Placing re-reads the cart, re-checks Swiggy's own `to_pay` ≤ ₹1,000, sends `paymentMethod: "Cash"`, and is refused unless `SWIGGY_ALLOW_REAL_ORDERS=yes`. After a timeout or 5xx, the existing reconcile step checks `get_food_orders` before any retry.
- **Drop points:** creating a Swiggy address needs the account holder's name and phone, which this app never collects. In live mode the drop point must already be saved in the batch owner's Swiggy app, and it's matched by label.
- **Redirect URI:** Swiggy asks builders to email builders@swiggy.in to register a new redirect URI. Localhost is the easiest first test (`npm run dev`, then <http://localhost:3000/ops>).
- **Tests:** `tests/support/fake-swiggy.ts` is a local stand-in for the documented endpoints. Unit and Playwright tests run the whole connect → callback → MCP → refresh path against it, never against Swiggy.

## Deploy to Vercel

From the project folder (Windows: `npx.cmd`):

```bash
npx vercel@latest --prod --yes        # first run logs you in and creates the project
# give the server its Firestore key without printing it (PowerShell):
#   Get-Content service-account.json -Raw | ConvertFrom-Json | ConvertTo-Json -Compress | npx.cmd vercel@latest env add FIREBASE_SERVICE_ACCOUNT --environment production
npx vercel@latest --prod --yes        # redeploy so it picks up the key
```

`.vercelignore` keeps `service-account.json`, `gemini-key.txt` and `.env*` out of the upload. Add the Vercel domain under Firebase **Authentication → Settings → Authorized domains** so email sign-in links work. For Gemini on Vercel, add `GEMINI_API_KEY` the same way (`… | npx vercel env add GEMINI_API_KEY --environment production`).

## 2-minute demo script

1. Landing → **I'm a student** → Tonight's mess → AI suggests Paneer Tikka → Confirm.
2. **Ops** → demo clock **4:00 pm** → 64 add-ons become 3 kitchen batches and 5 Swiggy orders.
3. **Mess committee** → Review & confirm batch (the required confirmation step).
4. **Ops** → clock **7:50 pm** → student screen shows *Pickup rack, shelf 3 · code 4821*.
5. **I'm an organiser** → CodeSprint 24h → diet poll (118 of 120 · Veg 68 · Non-veg 42 · Jain 8 · Peanut allergy 3) → Plan the meals → Generate plan (₹33,630 · ₹280 a head · 40 orders, all ≤ ₹1,000) → Approve → Order & track (Demo: jump to 9:00 pm).
6. Back to events → **Repeat last week for 25** → a club-meet plan in one tap.

Tip: on the shared live site, hit **Ops → Reset demo** just before presenting. It reseeds today's data. If it's already past 3:30 pm, the demo clock starts at 3:30 pm so the cutoff can still be shown.

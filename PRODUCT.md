# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Hostel students** (daily): eat the mess dinner but often find it light on protein or repetitive; want a cheap extra without a solo delivery fee or a walk to the gate.
- **Mess committee coordinator** (daily): posts the day's menu and order cutoff, watches add-ons arrive, reviews and confirms the batch before anything is ordered.
- **Club and hackathon organisers** (weekly): feed 25 to 120+ people within a budget, across diets and allergies, at fixed times and one drop point.
- **Ops** (internal/demo): watches the evening board and moves the demo clock.
- **Hackathon judges** (Swiggy "Food for Thought 2.0"): evaluate the product and its business case; the business plan lives on its own page for them.

## Product Purpose

One planner for recurring campus meals, built on Swiggy's Food MCP. Students pre-order ₹30–70 add-ons to tonight's mess until the cutoff (4 pm by default); add-ons are batched per kitchen, split into Swiggy orders of ₹1,000 or less, confirmed by the mess committee and delivered to a rack at the mess door, collected with a 4-digit code. Organisers run a 10-second diet poll, get an AI (Gemini) or rule-based timed meal plan within budget, approve once, and track every order. Success: more students eat what they need for less, organisers stop hand-planning food, kitchens cook to an exact count.

## Positioning

Turns many small, scattered campus orders into few predictable batched orders to one drop point at a known time, with a human confirmation step. Neither students nor organisers need to coordinate a group order themselves.

## Operating Context

Indian college campuses: hostels with a mess, gate-only delivery, cash on delivery. Orders run through the batch owner's Swiggy account via the Food MCP (OAuth 2.1 + PKCE). Live mode verified: 20 Food tools reachable; real ordering is off unless `SWIGGY_ALLOW_REAL_ORDERS=yes`.

## Capabilities and Constraints

- Add-ons ₹30–70; default cutoff 4 pm; each Swiggy order capped at ₹1,000; cash on delivery; nothing placed without committee or organiser confirmation; idempotent ordering.
- Allergy rule: dishes that mention or usually contain an allergen are excluded and every item says "confirm with restaurant"; nothing is labelled allergen-free.
- Demo mode uses synthetic restaurants and data; must be labelled as demo.
- **Business model (confirmed by the team):** three revenue lines:
  1. Swiggy partner commission per batched order (batches bring more orders and fewer rider trips).
  2. A small flat convenience fee per student add-on (amount not decided).
  3. A platform fee (percentage) on event catering orders (rate not decided).
- Undecided: exact fee amounts and rates; no pilot yet.

## Brand Commitments

Name "Campus Table" (formerly shown as "Swiggy Campus Table"). Student prototype for Swiggy Food for Thought 2.0; must state it is not affiliated with or endorsed by Swiggy. No Swiggy logo or app UI. Voice: plain, friendly, student-to-student, concrete numbers over hype.

## Evidence on Hand

- Working prototype on Vercel (campustable.vercel.app) with demo data; live Swiggy check passed (20 tools, real nearby restaurants).
- Student survey "Campus food habits — 60-sec survey" (Google Form, 13 responses so far; small sample, must be labelled as such).
- Food photos in `public/food/` (dish photos used site-wide).
- No testimonials, pilot results, revenue figures or partnerships exist: do not invent them.

## Product Principles

- Batch, don't scatter: one kitchen, one trip, one drop point, one time.
- A person confirms before money moves.
- Allergies are safety data, never a marketing claim.
- Show real numbers the system enforces; label every projection as an assumption.

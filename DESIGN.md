---
name: Campus Table
description: Mess add-ons and event meals for a campus, batched through Swiggy to one drop point at a set time.
colors:
  brand-50: "#fff0eb"
  brand-100: "#ffdccf"
  brand-200: "#ffb89f"
  brand-500: "#f04a1d"
  brand-600: "#d63c12"
  brand-700: "#b3300b"
  maroon: "#141110"
  maroon-2: "#221d1a"
  stone: "#edece8"
  cream: "#fff3e4"
  ink: "#111111"
  ink-2: "#3d3d3d"
  ink-3: "#5e5e5e"
  paper: "#f6f6f6"
  card: "#ffffff"
  line: "#e6e6e6"
  veg: "#15803d"
  nonveg: "#9a3412"
  ok: "#15803d"
  warn: "#b45309"
  danger: "#b91c1c"
typography:
  poster:
    fontFamily: "Bowlby One, DM Sans, ui-sans-serif, sans-serif"
    fontSize: "4.25rem"
    fontWeight: 400
    lineHeight: 0.95
    letterSpacing: "-0.005em"
  headline:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 650
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  figure:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 650
    lineHeight: 1.2
    fontFeature: "tnum"
  body-lead:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "DM Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  dot: "3px"
  sm: "8px"
  action: "12px"
  card: "16px"
  panel: "16px"
  full: "9999px"
spacing:
  gutter: "16px"
  row: "20px"
  stack: "40px"
  column-gap: "64px"
  section: "80px"
  section-md: "112px"
  container: "1280px"
  sidebar: "22rem"
components:
  action-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.action}"
    padding: "0 20px"
    height: "48px"
  action-ink-hover:
    backgroundColor: "{colors.ink-2}"
  action-cream:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
    rounded: "{rounded.action}"
    padding: "0 20px"
    height: "48px"
  action-white:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.action}"
    padding: "0 20px"
    height: "48px"
  action-white-hover:
    backgroundColor: "{colors.cream}"
  button-app-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  button-app-brand:
    backgroundColor: "{colors.brand-500}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  button-app-brand-hover:
    backgroundColor: "{colors.brand-600}"
  door-orange:
    backgroundColor: "{colors.brand-500}"
    textColor: "{colors.ink}"
    padding: "40px"
  door-photo:
    backgroundColor: "{colors.maroon-2}"
    textColor: "{colors.cream}"
    padding: "40px"
  who-chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "44px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
  figure-panel:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.cream}"
    rounded: "{rounded.panel}"
    padding: "32px"
---

# Design System: Campus Table

## Overview

**Creative North Star: "The Mess Door at Dusk"**

Campus Table looks like the evening it organises: a charcoal ground like the hour before dinner, burnt orange as the one warm surface where the batch is counted, cream type on the dark, and real dish photos fading into the charcoal. The marketing surfaces (landing and /plan) alternate full-bleed bands of charcoal, warm stone, white and orange; each band carries one idea set in plain DM Sans, with numbers the product actually enforces doing the persuading.

Loudness is rationed. One Bowlby One poster line opens each marketing page and nothing else uses that face. Section headings, door verbs and card titles are DM Sans at bold or semibold, never extrabold, after the user found the earlier all-poster type too big and too heavy. Structure comes from hairline and 2px ink rules above list items, not from boxed cards or shadows.

The inner app screens (student, committee, organiser, ops) share the same tokens on a lighter register: neutral paper canvas, white cards with a 16px radius and a near-invisible shadow, black primary buttons, orange as accent and active state. The student flow's perforated rack ticket is its signature object.

**Key Characteristics:**
- Charcoal, orange, cream, ink; orange is a surface and an accent, never a background for white text.
- One poster headline per marketing page (Bowlby One); everything else DM Sans.
- Full-bleed colour bands, each with one heading, one lead and ruled lists.
- Real food photography under a charcoal fade; no illustrations on shipped surfaces.
- Facts as type: counts, tallies and dot rows instead of charts or stock icons.

## Colors

A warm dark ground with one hot accent: charcoal and cream carry the mood, burnt orange carries the action and the count, ink carries the words.

### Primary
- **Burnt Orange** (#f04a1d, brand-500): the committee door, the business-model band, the closing CTA band on /plan, add-on and survey dots, active nav, focus ring. Text on it is always ink.
- **Deep Orange** (#d63c12, brand-600): hover of orange buttons, range accent, input caret.
- **Orange Ink** (#b3300b, brand-700): orange text on light surfaces (AA), such as demo figures and "Paid by" lines.
- **Orange Tints** (#fff0eb, #ffdccf, #ffb89f): brand badges (50), text selection (200), input focus ring (200).

### Neutral
- **Dusk Charcoal** (#141110, maroon): hero bands, the survey band, "Why it works for Swiggy", photo fades. Token name kept from an earlier maroon palette.
- **Charcoal Card** (#221d1a, maroon-2): photo doors before the image loads; cards on dark bands.
- **Mess Cream** (#fff3e4): all text on charcoal (at 100, 85, 75 and 60 percent), and the cream action on photo doors.
- **Warm Stone** (#edece8): light alternating bands ("How it works", "The problem", the calculator).
- **Ink** (#111111): headlines, body, primary actions, the footer, 2px rules.
- **Ink 2 / Ink 3** (#3d3d3d / #5e5e5e): secondary body text and hints (AA on paper and white).
- **Paper** (#f6f6f6): the inner app canvas. **Card** (#ffffff): cards and white bands. **Line** (#e6e6e6): card borders and dividers in the app.

### Status
- **Veg** (#15803d) and **Non-veg** (#9a3412): diet dots only. **Ok / Warn / Danger** (#15803d, #b45309, #b91c1c): order and form states in the app.

### Named Rules
**The Ink-on-Orange Rule.** Anything set on burnt orange is ink (#111111): text, rules, and the black action. White text never sits on orange.

**The One Hot Surface Rule.** In any viewport, orange fills at most one large surface (the committee door, or one band). Elsewhere it appears only as dots, figures and the focus ring.

**The Dot Rule.** Green and red-brown mean veg and non-veg and nothing else.

## Typography

**Poster Font:** Bowlby One (single weight, OFL, self-hosted), falling back to DM Sans. Wide and loud; used for one statement line per marketing page.
**Sans Font:** DM Sans variable (OFL, self-hosted, with a Latin Extended file carrying the rupee sign), falling back to ui-sans-serif and system-ui. Every heading, label, figure, button and paragraph.

### Hierarchy
- **Poster** (Bowlby One 400, 2.6rem mobile, 3.75rem sm, 4.25rem on the landing and 4.5rem on /plan at lg, line-height 0.95, -0.005em): the page headline only, via `.poster`. Never faux-bolded.
- **Headline** (DM Sans 700, 1.875rem, 2.25rem from md, line-height 1.05, -0.03em, balanced wrap): section headings and door verbs (2rem on doors), via `.brush`.
- **Title** (DM Sans 650, 1rem to 1.5rem, -0.02em): list-item titles, card titles, timeline times. Applied by `h3` and `.font-display`; asides inside a heading drop to 500.
- **Figure** (DM Sans 650, 1.875rem to 2.25rem, tabular numerals): survey counts, calculator outputs, batch totals.
- **Body lead** (DM Sans 400, 1.125rem to 1.25rem): the paragraph under a headline, max 42rem.
- **Body** (DM Sans 400, 15px to 16px, relaxed leading): list text, door descriptions (max 42ch).
- **Label** (DM Sans 600, 0.875rem; 0.75rem bold in chips): role lines, nav, "Paid by" lines, actions (16px bold on marketing actions).

### Named Rules
**The One Poster Rule.** Bowlby One appears once per marketing page, on the `h1`. Section headings, door verbs and numbers stay DM Sans.

**The Semibold Ceiling Rule.** Headings are 650 (titles) or 700 (headlines). Nothing above 700 in DM Sans.

**The Tabular Number Rule.** Every price, count and time that sits in a column uses tabular numerals.

## Layout

Marketing pages are a stack of full-bleed bands. Each band holds a centred container of 1280px (max-w-7xl) with a 16px gutter, and 80px vertical padding (112px from md). The recurring band layout is a two-column grid: a 22rem sticky or static heading column and a fluid list column, 40px gap on mobile and 64px from md. Multi-item lists run in 2, 3 or 4 columns with 32px to 40px gaps.

The landing hero fills the first screen (min-h-svh): header bar (80px, 96px from md), a headline row with the poster line left and the offer paragraph in a 22rem column right, then three equal doors filling the remaining height with 4px charcoal seams between them. On mobile the doors stack, shrink to about 152px and drop their descriptions.

Breakpoints are Tailwind's defaults (sm 640px, md 768px, lg 1024px). The inner app uses the same container at three widths (576px, 768px, 1280px) with a 64px top bar.

## Elevation & Depth

Marketing surfaces are flat: depth comes from colour bands and photo fades, not shadows. The inner app uses two quiet shadows.

**Shadow Vocabulary:**
- **card** (`0 1px 2px rgb(17 17 17 / 0.04)`): every app card, with a 1px line border.
- **lift** (`0 2px 4px rgb(28 25 23 / 0.06), 0 12px 32px rgb(28 25 23 / 0.1)`): the student pickup ticket only.

**The Flat Band Rule.** Nothing on the landing or /plan casts a shadow. Separation is a colour change or a rule.

## Shapes

Corners are soft but not round: 12px on marketing actions, 8px on app buttons, inputs and focus outlines, 16px on cards and the dark calculator panel, full rounds on chips, dots and badges, 3px on the diet-dot frame. Doors and bands are square-edged and full-bleed.

Lines do the structural work: a 2px ink top rule on list items (event steps, revenue lines, kitchen headers), a hairline at 15% ink (or 15 to 25% cream on charcoal) between timeline rows, findings and questions. The rack ticket is the one clipped shape: a perforated slip with radial notches at 62% height and a 2px dashed tear line.

## Components

### Actions
Plain, solid and readable at a glance. Marketing actions are 48px high (44px on mobile doors), 20px horizontal padding, 12px radius, 16px bold, with a trailing arrow that nudges 4px right on hover.
- **Ink action** on orange and white: ink fill, white text, hover ink-2.
- **Cream action** on charcoal and photo doors: cream fill, ink text.
- **White action** beside an ink action: white fill, ink text, hover cream.
- App buttons (components/ui.tsx): 8px radius, 600 weight, heights 36, 44 and 56px; variants primary/dark (ink, hover black), brand (orange with ink text, hover brand-600), outline (white with line border, hover paper), ghost. Press scales to 0.98; disabled drops to 50% opacity.
- Focus everywhere: 3px brand-500 outline, 2px offset, 8px radius.

### Doors (signature)
The landing's three role entries, each a full-height link. Outer doors: a dish photo (object-cover, zooms to 105% over 700ms on hover) under a charcoal gradient from 35%, cream text, cream action. Middle door: solid orange, ink text, ink action, and tonight's batch tally set as a ruled ink table (kitchen and count, then a total row in DM Sans 650). Order inside a door: headline verb, two-line description, small role line, action.

### Ruled lists
The default way to show several facts. Each item sits under a 2px ink rule (or a hairline), with a title (650) and 15px body. Used for event steps, revenue lines, promises, "Why it works for Swiggy" and open questions.

### Who chips
Timeline actors as 12px bold full-round chips: committee orange with ink, students ink with white, everyone else white with a 20% ink ring.

### Finding rows
Survey results as a figure ("11 of 13") above one dot per respondent, orange for those the finding is about and 15% ink (or 20% cream) for the rest; the finding text sits beside it at 18px semibold with a detail line. Always counts of 13, never percentages.

### Plan calculator
Three range sliders (DM Sans 650 label left, figure right, ink-3 hint below, brand-600 accent) beside an ink panel (16px radius, 32px padding) whose result figure is orange at 2.25rem.

### Inputs (app)
44px, white, 1px line border, 8px radius, 15px text; hover border ink-3 at 60%, focus border ink with a 2px brand-200 ring; disabled paper fill with ink-3 text. Segmented controls are full-round paper tracks with 36px full-round segments.

### Header and footer
Marketing header on charcoal: wordmark (orange 36px rounded tile with an ink table glyph drawn as inline SVG, then "Campus Table" at 650), right-aligned 14px semibold links at 80% white, and a white "Log in" button. Current page link turns orange. Footer is ink with the not-affiliated-with-Swiggy line.

## Do's and Don'ts

### Do:
- **Do** set the page `h1` in Bowlby One via `.poster`, once per marketing page.
- **Do** set section headings and door verbs in DM Sans 700 via `.brush` (1.875rem, 2.25rem from md).
- **Do** put ink text and ink actions on burnt orange (#f04a1d), and cream text and cream actions on charcoal (#141110).
- **Do** alternate full-bleed bands (charcoal, stone #edece8, white, orange) inside a 1280px container with 80px to 112px vertical padding.
- **Do** separate list items with a 2px ink top rule or a 15% hairline instead of boxed cards on marketing pages.
- **Do** use real dish photos from `public/food` under a charcoal fade.
- **Do** show survey evidence as "N of 13" with one dot per respondent, and label fees and commissions as undecided.
- **Do** use tabular numerals for prices, counts and times.

### Don't:
- **Don't** use Bowlby One for section headings, door verbs, numbers or buttons.
- **Don't** set DM Sans above 700, or faux-bold Bowlby One.
- **Don't** put white text on orange, or fill more than one large surface with orange per viewport.
- **Don't** add shadows to landing or /plan surfaces; keep `lift` for the pickup ticket.
- **Don't** use green or red-brown for anything except veg and non-veg dots.
- **Don't** add small uppercase tracked labels (eyebrows) above headings.
- **Don't** use the Swiggy logo or imitate the Swiggy app UI.
- **Don't** show invented pilots, revenue, testimonials or survey percentages.

---
name: "הנמל · The Dock"
description: "Tactile night-shift maritime cargo terminal for personal visual and intellectual inspiration in Hebrew-first RTL."
colors:
  signal-buoy: "#DBFA38"
  signal-orange: "#F96928"
  signal-cobalt: "#6878F6"
  signal-green: "#1DB936"
  signal-lavender: "#C6BAFF"
  signal-coral: "#FF6B3D"
  signal-yellow: "#FAF675"
  signal-sage: "#6AB19B"
  signal-blush: "#F9C6DA"
  signal-terracotta: "#C2826B"
  signal-stone: "#CFCBC4"
  signal-charcoal: "#242628"
  status-danger: "#F04438"
  status-danger-solid: "#D92D20"
  harbor-bg: "#090A0C"
  harbor-water: "#0C131D"
  harbor-hull: "#101319"
  harbor-berth: "#161A22"
  harbor-berth-hover: "#1D222D"
  harbor-elevated: "#222836"
  harbor-ink: "#F4F5F7"
  harbor-ink-secondary: "#B4BCC9"
  harbor-ink-muted: "#959EAF"
  harbor-ink-dark: "#0B0C0E"
  harbor-line: "rgba(255, 255, 255, 0.085)"
  harbor-line-strong: "rgba(255, 255, 255, 0.17)"
typography:
  display:
    fontFamily: "Graphik HLAR, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Graphik HLAR, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Graphik HLAR, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Graphik HLAR, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.55
    fontFeature: "\"kern\" 1, \"liga\" 1"
  label:
    fontFamily: "Graphik HLAR, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.3
  mono:
    fontFamily: "Azeret Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  sm: "8px"
  control: "12px"
  md: "14px"
  crate: "16px"
  card: "18px"
  lg: "20px"
  sheet: "24px"
  pill: "9999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "20px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.signal-buoy}"
    textColor: "{colors.harbor-bg}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
    height: "42px"
  button-secondary:
    backgroundColor: "{colors.harbor-berth}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "40px"
  button-stow-compact:
    backgroundColor: "{colors.harbor-hull}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
    height: "30px"
  input-search:
    backgroundColor: "{colors.harbor-bg}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "10px 40px 10px 96px"
    height: "42px"
  input-field:
    backgroundColor: "{colors.harbor-bg}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "44px"
  chip-filter:
    backgroundColor: "{colors.harbor-bg}"
    textColor: "{colors.harbor-ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  chip-filter-active:
    backgroundColor: "{colors.signal-buoy}"
    textColor: "{colors.harbor-bg}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  card-notched-crate:
    backgroundColor: "{colors.signal-orange}"
    textColor: "{colors.harbor-ink-dark}"
    typography: "{typography.title}"
    rounded: "{rounded.crate}"
    padding: "16px"
    width: "184px"
    height: "150px"
  card-cargo:
    backgroundColor: "{colors.harbor-berth}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.card}"
    padding: "14px"
  nav-crate-item:
    backgroundColor: "{colors.harbor-hull}"
    textColor: "{colors.harbor-ink-secondary}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "44px"
  nav-crate-item-active:
    backgroundColor: "{colors.harbor-elevated}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "44px"
  banner-post-entry:
    backgroundColor: "{colors.harbor-hull}"
    textColor: "{colors.harbor-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.crate}"
    padding: "16px"
    width: "430px"
---

# Design System: הנמל · The Dock

<!-- impeccable:design-map -->
Name: הנמל · The Dock
Colors: primary: signal-buoy #DBFA38; secondary: signal-orange #F96928; tertiary: signal-sage #6AB19B; neutral: harbor-bg #090A0C; secondary: signal-cobalt #6878F6; secondary: signal-green #1DB936 (+19 more in the sidecar)
Fonts: Graphik HLAR (display, headline, title, body, label); Azeret Mono (mono)
Spacing: xs 6px, sm 8px, md 12px, base 16px, lg 20px, xl 24px
Radius: sm 8px, control 12px, md 14px, crate 16px, card 18px, lg 20px, sheet 24px, pill 9999px
North Star: "The Night-Shift Cargo Terminal"
Rules:
- The Buoy Isolation Rule. Chartreuse Buoy (`#DBFA38`) is reserved strictly for primary berth actions (`פריקת מטען`, `הוסף למכולה`), active mode/tab states, focus rings, and live status dots so the primary action wins visual search immediately on every screen.
- (+5 more)
Elevation:
- Berth Lift: 0 12px 30px -10px rgba(0, 0, 0, 0.7)
- (+1 more)
Don't:
- Don't introduce light-mode surfaces, pastel page backgrounds, or glassmorphic multi-stop color blurs behind the cargo bay; the dark steel hull (`#090A0C`–`#222836`) is permanent so visual cargo stays chromatically accurate.
- Don't render white (`#FFFFFF` or `#F4F5F7`) text or icons atop Chartreuse Buoy (`#DBFA38`), Signal Flare (`#FAF675`), Signal Orange (`#F96928`), Deck Lavender (`#C6BAFF`), or Beacon Blush (`#F9C6DA`).
- Don't apply zero-offset neon `box-shadow` glows to cards or buttons; convey elevation strictly through `1px` translucent white seams and downward-offset black shadows (`--shadow-berth`, `--shadow-sheet`).
- Don't crop uploaded cargo thumbnails to forced square ratios in the main bay; preserve intrinsic width-to-height aspect ratios in the multi-column masonry flow and keep original bytes downloadable.
- Don't block `Cmd+V` paste or drag-and-drop intake with mandatory pre-upload metadata modals; berth cargo immediately and offer `הוסף למכולה · Add to Crate` post-entry.
Map: src/components/dock/HarborApp.tsx
Map: src/components/harbor/HarborHud.tsx
Map: src/components/harbor/HarborScene.tsx
Map: src/components/harbor/DockStage.tsx
Map: src/components/harbor/CargoUnits.tsx
Map: src/components/cargo/LoadCargoSheet.tsx
Map: src/components/cargo/CargoInspectorSheet.tsx
Map: src/components/shapes/DockShapes.tsx
Full: .impeccable/design-full.md (read a section when you need its detail)

## Current interface (source of truth: the code)

This section describes the UI as built. Where it disagrees with older notes above or in
`.impeccable/`, this section wins. Update it in any PR that changes tokens or layout.

**Layout**
- Fixed header (`HarborHud`): breadcrumb (נמל › … ) and ייצוא on the start side, search with
  "דומים ברוח" and a labeled filter button, then sound, scene size, נמלי העולם, צוות and the
  chartreuse "+ פריקה". Its live height is published as `--hud-h`; everything below positions from it.
- Harbor scene (`HarborSkyline`): `full` (horizon, crane, road, 160px under the header) or
  `compact` (road only, 84px). First visit on a wide screen is full, then compact; phones are
  compact. The header toggle stores the choice (`src/lib/scene-pref.ts`). Traffic runs
  continuously; it pauses only while the tab is hidden or when the OS asks for reduced motion.
- Home: "לא ממוין" quay (new cargo lands here, with a count and multi-select), then piers of
  top-level crates. Inside a crate: child crates, then its items.
- Item grid: `repeat(auto-fill, minmax(176px, 1fr))` from `sm`, two columns on phones.
- Phones (< 640px): a bottom bar with labeled tabs נמל · חיפוש · + פריקה · צוות · העולם.

**Naming**
- One user-facing noun for every nesting level: מכולה. Ships, containers, crates and parcels
  are illustration only; depth shows in the breadcrumb.
- Counts go through `countLabel()` in `dock-utils.ts` ("פריט אחד", "2 פריטים").

**Cards**
- Non-image cards always show a caption: kind icon + kind, a context line (site for links,
  author for books, extension for files), and a two-line title.
- Image cards show title and creator on hover and keyboard focus.
- No per-card delete button. Delete lives in the inspector and in multi-select, and every
  item delete offers undo in the toast for 6 seconds before it reaches the cloud.

**Color**
- Chartreuse (`signal-buoy`) only for the primary action, focus ring and active state. It is not
  offered as a crate color (`CRATE_COLOR_KEYS`), and the quay hazard stripes and road dashes are
  neutral white.
- Tags are neutral chips (outline or white/12 fill). Color belongs to crates and people.
- New crates start on the first color their siblings don't use (`nextCrateColor`).
- Filled danger buttons use `--status-danger-solid` (#D92D20, 4.83:1 with white).
  `--status-danger` stays for text, icons and tints on dark.

**Type**
- Graphik HLAR + Azeret Mono. Minimum size 12px (`text-xs`); 11px only for mono numerals.
- Weights: 400–500 body, 600 labels, 700 small buttons, 800 titles and primary buttons.

**Dialogs**
- Every modal uses `useModalDialog` (`src/hooks/useModalDialog.ts`): focus moves in, Tab is
  trapped, the rest of the page is `inert`, Escape closes from anywhere, focus returns to the trigger.
- צוות and נמלי העולם are full-screen destinations with a `?view=` URL, so Back closes them.

**Touch**
- Controls that look smaller than 44px get the `.hit-44` class (an invisible 44×44 hit area).
- Keyboard hints (⌘V, Shift/⌘-click) are hidden on coarse pointers.

**Shift log (gamification)**
- Header chip before the sound toggle: a ring for today's quota (60 טון), today's tonnage and the
  streak. It opens "יומן משמרת" (rank, today, last 7 days, a "לשבץ עכשיו" nudge, badges).
- Earned per finished task: stow out of "לא ממוין" 2, export task checked 10, idea done 40.
  Rank counts items already in crates, so old sorting work counts. Logic in `src/lib/shift-log.ts`.
- Tasks and ideas come from their `completedAt`. Stows per day live in localStorage and in
  `users/{uid}/meta/shiftLog` (needs the deployed Firestore rules; local-only until then).
- Rewards fire on change only: "+N" pulse on the chip, a toast for a checked task or idea, quota
  reached (horn), new rank (fanfare), new badge.

**Sound**
- Off by default. The header speaker turns it on and remembers the choice.


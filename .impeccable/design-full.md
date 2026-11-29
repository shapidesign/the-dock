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
  harbor-bg: "#090A0C"
  harbor-water: "#0C131D"
  harbor-hull: "#101319"
  harbor-berth: "#161A22"
  harbor-berth-hover: "#1D222D"
  harbor-elevated: "#222836"
  harbor-ink: "#F4F5F7"
  harbor-ink-secondary: "#B4BCC9"
  harbor-ink-muted: "#848D9E"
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

## Overview

**Creative North Star: "The Night-Shift Cargo Terminal"**

**הנמל · The Dock** treats personal creative curation as a working nocturnal container port rather than a passive moodboard grid. Every piece of inspiration—an untouched full-resolution image, a typographic quote, a book edition, a web link, or a favorite designer—arrives as physical cargo on deep blue-black steel surfaces (`#090A0C` to `#222836`), stamped with tabular manifest serials and organized into flat, high-visibility signal crates. The visual density is compact, tactile, and operational: quiet matte steel holds the deck so uploaded artwork retains true color fidelity, while flat industrial paint swatches identify crates, crew members, and primary port controls at a glance.

The system is strictly dark-mode (`color-scheme: dark`) and natively Hebrew-first right-to-left (`lang="he" dir="rtl"`), pairing expressive Hebrew interface copy with concise left-to-right English port telemetry (`BERTH 01`, `QUAY 01`, `ZIMU·XXXX`, `BOL-XXXXXX`). Expressive dock machinery—an incoming container vessel on gently drifting channel water, a cursor-tracking gantry crane on file drag, and a hydraulic forklift microinteraction when stowing items into crates—animates real state changes in crisp `160ms–240ms` beats without obstructing rapid capture. Note on implementation provenance: where the early surface brief sketched warm-neutral grays (`#09090B`–`#202026`) and six raw hues, the shipped codebase settled on a maritime-cooled obsidian-steel surface ramp (`#090A0C`–`#222836`) and an expanded twelve-swatch `SIGNAL_SWATCHES` container registry with per-swatch WCAG contrast inks.

Visual rejections confirmed by the build: no light theme, no zero-offset neon outer glows, no glassmorphic rainbow gradients behind content cards, and no decorative chrome that competes with full-resolution visual cargo.

**Key Characteristics:**
- **Nocturnal Obsidian Deck**: Deep maritime blue-blacks (`#090A0C`, `#101319`, `#161A22`) keep studio eye strain low and preserve color accuracy for visual references.
- **Single-Beacon Action Isolation**: Chartreuse Buoy (`#DBFA38`) is isolated for primary berth actions (`פריקת מטען`, `הוסף למכולה`), active mode toggles, selection highlights, and `:focus-visible` outlines.
- **Flat ISO Container Signals**: Twelve opaque, poster-flat container swatches pair with dark obsidian ink (`#0B0C0E`) and chunky geometric `DockShape` silhouettes (`coolshap.es` spirit).
- **Hebrew-First RTL + Port Telemetry**: Right-to-left Hebrew grotesk hierarchy (`Graphik HLAR`) meets left-to-right tabular `Azeret Mono` coordinates, serials, and item counters.
- **Physical Harbor Mechanics**: Side-notched punch-card crates, subtle corrugated steel ribs, quay hazard stripes, gantry crane dropzones, and forklift stowing transitions ground every interaction in port physics.

## Colors

The palette pairs a quiet, low-chroma nocturnal steel hull ramp with a high-visibility maritime signal swatch system engineered for instant categorical recognition without glowing gradients.

### Primary
- **Chartreuse Buoy** (`#DBFA38`): The harbor's singular high-priority action beacon. Reserved for primary CTAs (`פריקת מטען · Load`, `הוסף למכולה · Add to Crate`), the mobile center load action, active tab/proximity toggles, live berth pulse dots, text selection, caret color, and `2px` `:focus-visible` rings—always paired with `#090A0C` or `#0B0C0E` ink.

### Secondary
- **Signal Orange** (`#F96928`): Primary container swatch default, crane spreader beam accent, vessel Plimsoll waterline, and unsorted-cargo indicator pills (paired with `#0B0C0E` ink).
- **Hull Cobalt** (`#6878F6`): Core cool container and crew roster swatch, stacked ship deck containers, and harbor channel shimmer accents (paired with `#080A1A` ink).
- **Harbor Green** (`#1DB936`): Core emerald container swatch, cloud-sync confirmation icons, and post-entry berth checkmarks (paired with `#071309` ink; also mapped to `--status-ok`).
- **Deck Lavender** (`#C6BAFF`): Core container swatch, Crew navigation icon accent, book cargo fallback swatches, and quick-save creator pills (paired with `#0B0C0E` ink).
- **Port Coral** (`#FF6B3D`): High-warmth container and crew roster swatch for editorial and graphic collections (paired with `#0B0C0E` ink).
- **Signal Flare** (`#FAF675`): High-luminance yellow container swatch and color-family filter beacon (paired with `#0B0C0E` ink).

### Tertiary
- **Seafoam Sage** (`#6AB19B`): Muted coastal container swatch and water channel reflection accent (paired with `#071410` ink).
- **Beacon Blush** (`#F9C6DA`): Soft pastel-signal container swatch for contrast against dark steel berths (paired with `#0B0C0E` ink).
- **Rust Hull** (`#C2826B`): Weathered oxide terracotta swatch for industrial and material crates (paired with `#0B0C0E` ink).
- **Ballast Stone** (`#CFCBC4`): Warm mineral neutral swatch for monochrome filter pills, quay bollards, and architectural crates (paired with `#0B0C0E` ink).
- **Drydock Slate** (`#242628`): The sole dark-ground container swatch in `SIGNAL_SWATCHES`, inverting its foreground to Harbor Chalk (`#F4F5F7`).
- **Port Danger** (`#F04438`): Destructive cargo/crate removal hover states, confirmation borders, and delete actions.

### Neutral
- **Harbor Obsidian** (`#090A0C`): Root viewport canvas (`--harbor-bg`), input wells, sticky helm bar backdrop (`92%` alpha), and high-contrast dark text on `#DBFA38` primary buttons.
- **Channel Water** (`#0C131D`): Deep maritime trough (`--harbor-water`) beneath pier horizons and animated vessel channels.
- **Steel Hull** (`#101319`): Persistent starboard sidebar, modal sheet bodies, filter drawers, inspector drawers, and empty-berth containers (`--harbor-hull`).
- **Cargo Berth** (`#161A22`): Default resting surface for `CargoCard`, `CrewRosterView` cards, secondary toolbar buttons, and inactive segmented controls (`--harbor-berth`).
- **Berth Hover** (`#1D222D`): Interactive hover step for secondary berth buttons and crate rows (`--harbor-berth-hover`).
- **Elevated Bridge** (`#222836`): Selected sidebar navigation rows and active segmented filter states (`--harbor-elevated`).
- **Harbor Chalk** (`#F4F5F7`): Primary foreground ink (`--harbor-ink`) for headings, titles, quotes, input values, and vessel superstructures.
- **Manifest Silver** (`#B4BCC9`): Secondary foreground ink (`--harbor-ink-secondary`) for bilingual sub-labels, creator chips, breadcrumbs, and body descriptions.
- **Coordinate Slate** (`#848D9E`): Muted metadata ink (`--harbor-ink-muted`) for serial codes, timestamps, placeholders, and inactive icons.
- **Dark Signal Ink** (`#0B0C0E`): Dedicated high-contrast dark ink (`--harbor-ink-dark`) stamped onto bright notched signal crates and crew tiles.
- **Hairline Seam** (`rgba(255, 255, 255, 0.085)`): Default `1px` structural border (`--harbor-line`) dividing headers, cards, and inputs.
- **Structural Seam** (`rgba(255, 255, 255, 0.17)`): Emphasized `1px` border (`--harbor-line-strong`) for modal frames, active inputs, dashed dropzones, and card hover outlines.

### Named Rules
**The Buoy Isolation Rule.** Chartreuse Buoy (`#DBFA38`) is reserved strictly for primary berth actions (`פריקת מטען`, `הוסף למכולה`), active mode/tab states, focus rings, and live status dots so the primary action wins visual search immediately on every screen.

**The Paired Signal Ink Rule.** Flat container swatches must always render with their paired contrast foreground—dark obsidian ink (`#0B0C0E`, `#071309`, `#080A1A`, or `#071410`) on all eleven bright and mid-tone swatches, and Harbor Chalk (`#F4F5F7`) exclusively on Drydock Slate (`#242628`). Never place white text on chartreuse, yellow, orange, coral, or lavender surfaces.

**The Matte Hull Rule.** Harbor surfaces step through flat, low-saturation blue-black steel (`#090A0C` → `#101319` → `#161A22` → `#222836`); saturated colors belong inside bounded crate tickets, badges, and dock machinery, never washed across full-page backgrounds.

## Typography

**Display Font:** Graphik HLAR (local variable font `100–900` normal & italic via `--font-dock-sans`, with `ui-sans-serif, system-ui, sans-serif` fallback)
**Body Font:** Graphik HLAR (with `ui-sans-serif, system-ui, sans-serif` fallback)
**Label/Mono Font:** Azeret Mono (`400`, `500`, `600` via `--font-dock-mono`, with `ui-monospace, SFMono-Regular, monospace` fallback)

**Character:** Graphik HLAR delivers tight, architectural neo-grotesque authority across both Hebrew square letterforms and Latin secondary labels, while Azeret Mono supplies crisp, industrial bill-of-lading precision for serial codes, coordinates, and item tallies.

### Hierarchy
- **Display** (`800` ExtraBold, `1.5rem–1.625rem` / `24px–26px`, line-height `1.2`, tracking `-0.02em`): Primary deck and roster headings (`רציף המטען · Cargo Bay`, `צוות ויוצרים מועדפים · Crew Roster`).
- **Headline** (`800` ExtraBold, `1.125rem–1.25rem` / `18px–20px`, line-height `1.25`, tracking `-0.015em`): Pier stage hero titles, modal dialog headers (`פריקת מטען לנמל · Load Cargo`), and empty-state titles.
- **Title** (`700–800` Bold/ExtraBold, `0.875rem–1rem` / `14px–16px`, line-height `1.2–1.35`, tracking `-0.015em`): Notched crate titles (`14.5px`), cargo card titles (`14px–16px`), quote callouts (`16px` at `600` weight, `1.55` line-height), and crew member names.
- **Body** (`500` Medium, `0.875rem` / `14px`, line-height `1.55`, `"kern" 1, "liga" 1`): Search queries, form inputs, link excerpts (`12px–14px`), crew bios, and AI vector summaries.
- **Label** (`700–800` Bold/ExtraBold, `0.6875rem–0.75rem` / `11px–12px`, line-height `1.3`): Primary and secondary button copy, filter chips, form labels, and mobile bottom-bar labels (`11px`).
- **Mono** (`500–600` Medium/SemiBold, `0.625rem–0.75rem` / `10px–12px`, line-height `1.2`, tracking `0.04em`): ISO container serials (`ZIMU·XXXX`), bill-of-lading IDs (`BOL-XXXXXX`), port coordinates (`32°49'N 34°59'E`), year badges, and recursive crate counts.

### Named Rules
**The Bilingual Manifest Rule.** Primary UI headings, actions, and navigation lead in Hebrew (`dir="rtl"`) optionally followed by a middle-dot separator (`·`) and a concise secondary English port term in lighter weight or muted ink, while URLs, coordinates, and serial codes lock explicitly to `dir="ltr"`.

**The Tabular Manifest Rule.** Every numeric badge, recursive crate counter, publication year, and coordinate string enables `font-variant-numeric: tabular-nums` (`.tabular-nums`) so counts align cleanly and never shift layout width during live filtering.

## Layout

The application runs on a right-to-left (`dir="rtl"`) two-zone harbor shell (`min-h-dvh`, `overflow-x: hidden`):

- **Starboard Taskbar (`src/components/dock/CrateSidebar.tsx`)**: On desktop (`1024px+`), a sticky `280px` full-viewport-height right-hand sidebar bordered on its inner left edge (`1px` Hairline Seam). Collapsible via the helm toggle button or `Cmd+B`. Nested sub-crates indent `16px` from the right with a `1px` Structural Seam guide rail.
- **Main Harbor Deck (`src/components/dock/HarborApp.tsx`)**: Fluid column topped by a sticky blurred Helm Bar (`92%` Harbor Obsidian alpha with `12px` backdrop blur, `16px–24px` horizontal padding, `10px` vertical padding). Main content centers within `1680px` max width (`16px–24px` horizontal padding, `20px` top padding).
- **Cargo Masonry & Grids**:
  - **Crate Strip**: Two-column responsive grid (`10px` gap, full-width cards) on mobile (`<640px`) transitioning to a horizontal single-row scroll strip (`12px` gap, `184px × 150px` tiles) on `640px+` viewports.
  - **Cargo Bay Masonry**: Multi-column CSS masonry flow (`1` column on mobile, `2` at `640px+`, `3` at `1280px+`, `4` at `1536px+`, `16px` column and bottom rhythm) preserving natural image aspect ratios (`width` to `height`, or `4:3` fallback) without cropping.
  - **Crew Roster Grid**: Uniform responsive CSS grid (`1` to `4` columns across breakpoints, `16px` gap).
- **Mobile & Thumb-Zone Ergonomics (`<1024px`)**:
  - The starboard sidebar converts into a modal right-edge drawer (`86vw` width, `320px` max width).
  - `src/components/cargo/LoadCargoSheet.tsx` and `src/components/cargo/StowToCrateModal.tsx` anchor to the bottom viewport edge (`24px` top-corner sheet radius) before centering on `640px+`.
  - A fixed 5-column bottom navigation bar (`48px` min-height per item plus safe-area bottom inset) places `רציף`, `מכולות`, prominent chartreuse `פריקה`, `חיפוש`, and `צוות` in immediate thumb reach while `96px` bottom deck padding clears the bar.

## Elevation & Depth

Depth is achieved through a disciplined hybrid of **matte steel tonal steps** at rest and **deep, downward-offset black shadows** when surfaces lift or float over the deck. Zero-offset colored glows and bright drop shadows are never used.

### Shadow Vocabulary
- **Berth Lift** (`box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.7)` / `--shadow-berth`): Applied at rest to the `src/components/dock/HarborPierStage.tsx` horizon module and on `:hover` (`-2px` vertical lift) to `CargoCard` and `CrewRosterView` cards.
- **Modal & Inspector Sheet** (`box-shadow: 0 24px 56px -12px rgba(0, 0, 0, 0.85)` / `--shadow-sheet`): Applied to floating overlays—`CargoInspectorSheet` (`510px` max width), `LoadCargoSheet` (`576px` max width), `StowToCrateModal` (`512px` max width), `GantryCraneDropzone` frame, `PostEntryDockBanner`, mobile drawer, and undo toasts—paired with dimmed translucent black backdrops (`rgba(0, 0, 0, 0.65)` to `rgba(0, 0, 0, 0.75)` with `2px` backdrop blur).

### Named Rules
**The Steel Seam Rule.** Resting cards and sidebars establish hierarchy through `1px` translucent white seams (`rgba(255, 255, 255, 0.085)` resting, `rgba(255, 255, 255, 0.17)` emphasized) and subtle surface luminance shifts (`#090A0C` → `#101319` → `#161A22`), reserving cast shadows for interactive lift and modal sheets.

## Shapes

The form language merges smooth modern container radii with industrial shipping cutouts and stamped steel textures:

- **Corner Radius Scale**:
  - **Micro Tags & Rail Controls (`8px` / `--radius-sm`)**: Creator chips, compact stow buttons, serial badges, and book covers.
  - **Controls & Inputs (`12px` / `rounded-xl`)**: Primary/secondary buttons, search bar, text inputs, selects, and sidebar navigation rows.
  - **Notched Crates (`16px` / `rounded-[16px]`)**: `NotchedCrateCard` outer corners and post-entry banners.
  - **Cargo & Crew Cards (`18px–20px` / `rounded-[18px]`, `--radius-lg`)**: `CargoCard` (`18px`) and `CrewRosterView` cards (`20px`).
  - **Modal Sheets (`24px` / `rounded-3xl`)**: `LoadCargoSheet`, `StowToCrateModal`, and empty-berth dropzones.
  - **Telemetry & Tag Pills (`9999px` / `--radius-pill`)**:Crate item count pills, `#tag` pills, dominant color swatches, and vessel status capsules.
- **Notched Shipping Ticket Silhouette (`.notched-crate`)**: `NotchedCrateCard` and `CrewRosterView` header tiles punch symmetrical `9px`-radius (`18px` diameter) circular notches out of the left (`0%`) and right (`100%`) edges at `54%` vertical height using intersecting CSS `radial-gradient` masks.
- **Corrugated ISO Container Ribs (`.corrugated-ribs`)**: A `90deg` repeating linear gradient (`5px` of `rgba(255, 255, 255, 0.035)` followed by `8px` transparent, `13px` repeat) adds tactile steel fluting to `CargoCard` header rails, sidebar identity headers, empty berths, and file dropzones.
- **Quay Hazard Striping (`.quay-hazard`)**: A `-45deg` repeating stripe (`6px` of `rgba(219, 250, 56, 0.22)` over `14px` pitch) marks overhead gantry crane girders and the top edge of `PostEntryDockBanner`.
- **Chunky Duotone Geometric Silhouettes (`src/components/shapes/DockShapes.tsx`)**: Sixteen flat `48×48` geometric icons (`container`, `asterisk`, `books`, `clover`, `arrow-ne`, `arrow-se`, `mic`, `camera`, `arch`, `sunburst`, `peaks`, `goblet`, `lotus`, `anchor`, `compass`, `prism`) rendered at `44×44px` (`36×36px` compact) in each swatch's paired duotone `shapeInk` (`#FFF3D6` warm cream on Signal Orange, `#FAF675` on Hull Cobalt, `#DBFA38` on Harbor Green and Drydock Slate) give crates and crew cards bold poster counterforms.

## Components

### Buttons
Tactile, high-contrast port triggers with generous touch targets (`40px–50px` height) and crisp spring-like press feedback.
- **Shape:** Smooth `12px` corners for standard buttons; `16px` corners for full-width modal confirmation CTAs and the mobile center load button; `8px` corners for compact card-footer actions.
- **Primary (`button-primary`):** Chartreuse Buoy (`#DBFA38`) background, Harbor Obsidian (`#090A0C`) ink, `800` ExtraBold `12px–14px` text, `10px 16px` padding (`42px` min-height in header, `50px` min-height in post-entry confirmation).
- **Hover / Focus / Active:** Subtle `1.05` brightness boost with `-1px` Y lift on stage CTAs, `scale(0.96–0.97)` on tap, and a global `2px solid #DBFA38` `:focus-visible` outline at `2px` offset.
- **Secondary / Ghost:** Secondary buttons sit on Cargo Berth (`#161A22`) with Structural Seam (`rgba(255, 255, 255, 0.17)`) borders and Harbor Chalk (`#F4F5F7`) `700` Bold text, shifting to `#1D222D` on hover. Compact card-rail icon actions (`28×28px`, `8px` radius) rest in Manifest Silver (`#B4BCC9`) and invert to `#DBFA38` background with `#090A0C` ink on hover.

### Chips
Compact manifest pills for tags, creators, medium filters, and crate assignments.
- **Style:** Personal `#tag` pills use `9999px` radius, `1px` Hairline Seam border, dark obsidian background, and `11px–12px` muted or secondary ink. Creator chips use `6px–8px` radius on `rgba(255, 255, 255, 0.06)` fill.
- **State:** Active filter chips and selected medium toggles flip to Chartreuse Buoy (`#DBFA38`) with `#090A0C` bold ink; assigned crate chips adopt their specific `SIGNAL_SWATCHES` background and paired contrast ink.

### Cards / Containers
Two complementary container archetypes separate organizational folders from individual cargo items.
- **ISO Cargo Card (`src/components/cargo/CargoCard.tsx`):** `18px` radius, `#161A22` background, `1px` Hairline Seam border (shifting to `#DBFA38` + `2px` ring when inspected). Topped by a `.corrugated-ribs` rail (`12px` horizontal, `6px` vertical padding) carrying an `8×8px` crate signal dot, Hebrew medium label, `dir="ltr"` `ZIMU·XXXX` mono serial, and quick action buttons (Proximity Radar, Original Download, Source Link). Below the full-bleed image, quote block, book layout, or link preview sits a manifest footer (`14px` padding) with creator chips, crate badge, up to four `12px` dominant-color dots, `#tag` pills, and the `הוסף למכולה` action button.
- **Notched Crate Card (`src/components/dock/NotchedCrateCard.tsx`):** Responsive `100%` width in a 2-column mobile grid and `184px × 150px` on `640px+` (`148px × 124px` compact), `16px` outer radius with `.notched-crate` `9px` side cutouts, filled with one of the 12 flat `SIGNAL_SWATCHES` colors (`16px` padding). Top row holds `<bdi>`-isolated `14.5px` ExtraBold crate title and optional `+N` sub-crate mono pill; bottom row pairs a `44×44px` duotone `DockShape` mark (`shapeInk`, scaling `1.1x` on hover, or swapping to a `40×40px` `ForkliftSvg` when dragging cargo over it) with a bordered tabular item count pill (`N פריטים`). Active crates gain a `2px` `#F4F5F7` ring offset by `2px` against `#090A0C`.

### Inputs / Fields
Recessed dark obsidian wells that keep typed Hebrew and English queries legible without glare.
- **Style:** `#090A0C` background, `1px` Hairline or Structural Seam border, `12px` radius, `42px` to `44px` min-height, `#F4F5F7` text, `#848D9E` placeholders, and `#DBFA38` text caret. The Helm Search bar embeds a right-aligned search icon, clear button, and left-aligned `קרבה` AI semantic toggle pill inside the input frame.
- **Focus:** `2px solid #DBFA38` outline with `2px` offset (`:focus-visible`). URL inputs (`type="url"`) enforce `dir="ltr"`.

### Navigation
- **Starboard Crate Sidebar (`src/components/dock/CrateSidebar.tsx`):** `280px` desktop column on `#101319` with a `64px` `.corrugated-ribs` brand header, three top-level berth destinations (`כל רציף המטען`, `רציף מיון`, `צוות ויוצרים`) at `44px` min-height, and an infinitely nestable crate tree where each row (`42px` min-height) displays its `24×24px` signal swatch + `DockShape`, `<bdi>`-isolated Hebrew primary label (with full bilingual tooltip), keyboard- and hover-accessible `+` / delete actions, and tabular recursive count. Active crate rows carry a `3px` inner right signal bar in the crate's own swatch color alongside Elevated Bridge (`#222836`) fill. Dragging a `CargoCard` over any row highlights it with `20%` `#DBFA38` alpha ring and swaps the icon to a `ForkliftSvg`.
- **Mobile Bottom Bar:** Fixed 5-column bar (`95%` `#101319` alpha with `12px` backdrop blur) with `48px` min-height icon-plus-label targets; active tabs turn `#DBFA38`, and the center `פריקה` action sits in a solid `#DBFA38` `64px`-wide rounded pill (`16px` radius).

### Harbor Stage & Stow Mechanics
Signature kinetic dock modules governed by `--ease-harbor: cubic-bezier(0.22, 1, 0.36, 1)` and full `prefers-reduced-motion: reduce` neutralization (`0.01ms`):
- **Living Harbor Pier Stage (`src/components/dock/HarborPierStage.tsx`):** Top-of-bay horizon card featuring a live `BERTH 01` telemetry bar (`32°49'N 34°59'E` + live cargo/crate tallies) and an LTR maritime viewport (`108px` height) where a multi-container ship sails into berth (`1.45s` `ease-harbor`) and bobs gently (`vesselBob` `4.2s` infinite), channel reflections drift (`harborWaveDrift` `9s` infinite), and an overhead gantry trolley lowers a `ZIMU` container onto `QUAY 01` (`1.15s–1.5s`) whenever `arrivalSignal` increments.
- **Gantry Crane File Dropzone (`src/components/dock/GantryCraneDropzone.tsx`):** Global window file-drag overlay with a `.quay-hazard` top girder and a spring-physics cursor-tracking `CraneTrolleySvg` (`stiffness: 320, damping: 32, mass: 0.6` in `dir="ltr"` viewport space) above a dashed `#DBFA38` berth target.
- **Post-Entry & Forklift Stow Flow (`src/components/cargo/LoadCargoSheet.tsx` → `src/components/cargo/StowToCrateModal.tsx`):** Completing an upload or `Cmd+V` paste surfaces immediate confirmation with a prominent `#DBFA38` `הוסף למכולה · Add to Crate` CTA. Toggling any crate in `StowToCrateModal` triggers a `520ms` hydraulic forklift swap (`ForkliftSvg`) inside the crate's swatch badge and supports inline sub-crate creation without leaving the flow.

## Do's and Don'ts

### Do:
- **Do** keep `html` set to `lang="he" dir="rtl"` while isolating coordinates, URLs, emails, and serial codes (`ZIMU·XXXX`, `BOL-XXXXXX`) with explicit `dir="ltr"` and `tabular-nums`.
- **Do** reserve Chartreuse Buoy (`#DBFA38`) with `#090A0C` ink for primary berth actions (`פריקת מטען`, `הוסף למכולה`), active filter/tab states, and `2px` `:focus-visible` outlines.
- **Do** pair every flat `SIGNAL_SWATCHES` crate or crew surface with its designated high-contrast ink (`#0B0C0E` / dark ink on bright swatches, `#F4F5F7` only on `#242628` Drydock Slate).
- **Do** use `.notched-crate` side cutouts (`9px` radius at `54%` Y) and chunky `DockShape` silhouettes for Crate and Crew tiles, and `.corrugated-ribs` headers for ISO `CargoCard` items.
- **Do** maintain `>= 42px–44px` touch targets on primary controls, inputs, and mobile navigation items, and honor `prefers-reduced-motion: reduce` across all vessel, wave, crane, and forklift animations.

### Don't:
- **Don't** introduce light-mode surfaces, pastel page backgrounds, or glassmorphic multi-stop color blurs behind the cargo bay; the dark steel hull (`#090A0C`–`#222836`) is permanent so visual cargo stays chromatically accurate.
- **Don't** render white (`#FFFFFF` or `#F4F5F7`) text or icons atop Chartreuse Buoy (`#DBFA38`), Signal Flare (`#FAF675`), Signal Orange (`#F96928`), Deck Lavender (`#C6BAFF`), or Beacon Blush (`#F9C6DA`).
- **Don't** apply zero-offset neon `box-shadow` glows to cards or buttons; convey elevation strictly through `1px` translucent white seams and downward-offset black shadows (`--shadow-berth`, `--shadow-sheet`).
- **Don't** crop uploaded cargo thumbnails to forced square ratios in the main bay; preserve intrinsic width-to-height aspect ratios in the multi-column masonry flow and keep original bytes downloadable.
- **Don't** block `Cmd+V` paste or drag-and-drop intake with mandatory pre-upload metadata modals; berth cargo immediately and offer `הוסף למכולה · Add to Crate` post-entry.

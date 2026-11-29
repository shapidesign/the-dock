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
Map: src/components/dock/CrateSidebar.tsx
Map: src/components/dock/HarborApp.tsx
Map: src/components/cargo/LoadCargoSheet.tsx
Map: src/components/cargo/StowToCrateModal.tsx
Map: src/components/dock/HarborPierStage.tsx
Map: src/components/shapes/DockShapes.tsx
Map: src/components/cargo/CargoCard.tsx
Map: src/components/dock/NotchedCrateCard.tsx
Full: .impeccable/design-full.md (read a section when you need its detail)

---
surface: src/app/page.tsx
world: product-ui
theme: dark-only
primary_language: hebrew-rtl
secondary_language: english
---

# Surface Brief — הנמל · The Dock (`src/app/page.tsx` → `HarborApp`)

## THESIS
**הנמל · The Dock** is a tactile night-shift maritime cargo terminal for personal visual & non-visual inspiration—built Hebrew-first (`lang="he" dir="rtl"`) in **Graphik HLAR** + **Azeret Mono**, where every image, link, quote, and book lands on an active berth (`BERTH 01`), carries an ISO container serial (`ZIMU·XXXX`), and stows into notched signal-colored crates via a one-tap **`הוסף למכולה`** forklift workflow.

## OWN-WORLD
- Night-harbor obsidian-steel ramp (`#090A0C` bg, `#0C131D` harbor water, `#101319` hull, `#161A22` berth, `#1D222D` hover, `#222836` elevated) with translucent steel seams (`rgba(255,255,255,0.085)`).
- Isolated `#DBFA38` Chartreuse Buoy beacon (`#090A0C` ink) strictly reserved for primary intake/stow actions (`+ פריקת מטען · Load`, `הוסף למכולה · Add to Crate`, active tab/crate selection, focus ring — Von Restorff isolation).
- 12 paired `SIGNAL_SWATCHES` container & `DockShapes` colors (`NotchedCrateCard.tsx`, `DockShapes.tsx`) inspired directly by the user's `coolshap.es` and notched ticket-card reference boards.

## STORY
1. **Arrive at Active Berth (`HarborPierStage.tsx`)**: An incoming multi-container cargo ship (`vessel-bob`) sails across harbor channel waves while an overhead gantry crane lowers a container onto `QUAY 01` on load and on every new cargo arrival.
2. **Intake & Immediate Stow (`LoadCargoSheet.tsx` + `StowToCrateModal.tsx`)**: Dragging files anywhere, pasting (`Cmd+V`), or using `+ פריקת מטען` berths the item and transitions to **`המטען נפרק ברציף! · Cargo Landed`** with a full-width chartreuse **`הוסף למכולה · Add to Crate`** CTA (or `PostEntryDockBanner` on quick paste/drop), opening `StowToCrateModal` with hydraulic forklift animations and inline new-crate creation.
3. **Retrieve & Explore (`CargoCard.tsx`, `CargoInspectorSheet.tsx`)**: Filter by `Cmd+K` quick search, multi-facet advanced filters, nested starboard crates (`CrateSidebar.tsx`), crew roster (`PersonCard.tsx`), or 768d vector proximity (`מצא דומים`), and download original high-res assets in 1 click.

## FIRST VIEWPORT
- **Desktop (`1440×900`, RTL)**: Right-hand starboard `CrateSidebar` (`הנמל · The Dock`), top bar with centered `Cmd+K` search and left-aligned `+ פריקת מטען · Load` CTA + `Harbor Ready` ship indicator, `HarborPierStage` (`רציף פעיל · BERTH 01`), 4 notched signal-colored crate cards, and the upper `CargoCard` grid with corrugated headers and **`הוסף למכולה`** footer buttons.
- **Mobile (`390×844`, RTL)**: Compact search top bar, `HarborPierStage` with `כניסת אונייה` + `+ פריקת מטען חדש` CTA and crane/ship graphic, 2-column notched crate cards, first cargo card, and fixed 5-item thumb-zone bottom bar (`רציף`, `מכולות`, `+ פריקה`, `חיפוש`, `צוות`) with zero horizontal overflow (`scrollWidth === 390`).

## FORM
- `seed: e74c07af5faf91f3`
- **Typography**: Local `Graphik HLAR` variable font (`src/app/fonts/GraphikHLAR-VF.ttf` + italic via `--font-dock-sans`) for Hebrew primary & English secondary UI; `Azeret Mono` (`--font-dock-mono`, `tabular-nums`, `dir="ltr"`) for coordinates, counts, and ISO serials.
- **Tactile Geometry**: `.notched-crate` `9px` circular side cutouts (`16px` radius), `.corrugated-ribs` container rails (`18px` radius), `.quay-hazard` diagonal quay stripes, and `<100ms` tactile press springs (`motion/react`) honoring `prefers-reduced-motion`.

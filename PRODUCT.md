# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js App Router (TypeScript, Tailwind CSS, PWA) with Firebase (Authentication, Cloud Firestore with Vector Search, Cloud Storage for Firebase, and Firebase AI Logic / Gemini).

## Users

A designer and creative builder curating a personal, permanent visual and intellectual catalog across MacBook and mobile phone—replacing local macOS Finder folders and Google Photos albums during active research, moodboarding, reading, and everyday capture.

## Product Purpose

**The Dock** is a personal harbor for visual and non-visual inspiration. It captures images (via drag-and-drop or clipboard paste), links, quotes, books, and favorite designers/creators into nested **Crates** and **Sub-crates**, enriches them with structured metadata and AI visual/semantic vectors, and makes everything instantly retrievable by quick search, multi-facet filtering, or visual/conceptual proximity.

## Positioning

Unlike generic bookmark grids or photo rolls, every piece of cargo—an untouched full-resolution image, a typographic quote, a book edition, a web link, or a favorite designer—lives in one unified manifest with recursive crate organization, live creator/book knowledge-graph autocomplete, and multimodal AI proximity search that surfaces visually and conceptually related works even before manual tagging is complete.

## Operating Context

Used daily across desktop (macOS browser/docked PWA with drag-and-drop files and `Cmd+V` clipboard capture) and mobile (thumb-operated PWA for browsing crates, capturing links/photos on the go, and pulling references). Designed for dark-ambient studio and evening work without eye strain.

## Capabilities and Constraints

- **Cargo Intake**: Multi-file drag-and-drop, global `Cmd+V` clipboard paste (raw images, URLs with OpenGraph unfurling, or plain-text quotes), and structured entry for Books and People.
- **Unified Tagging**: Title, Artist/Creator/Designer (with live autocomplete from saved Crew roster, Wikidata/Wikipedia entities, and OpenLibrary books), source link, personal tags, and multi-crate assignment.
- **Crates (מכולות)**: Unlimited nested hierarchy, navigated through the header breadcrumb. One user-facing noun at every depth.
- **Search**: Instant `Cmd+K` quick search, combinable Advanced Search (kind, crate tree, creator, tags, dominant color, date), and AI Visual + Semantic Proximity Search (`firebase/ai` Gemini multimodal summary + 768-dim vector `findNearest` cosine similarity with client fallback).
- **Original Fidelity**: Preserves original high-resolution uploaded files for 1-click download alongside fast client-generated WebP thumbnails and extracted dominant color swatches.
- **Personal Database**: Strict owner-only Firebase Authentication, Cloud Firestore, and Cloud Storage rules, paired with a local IndexedDB mirror so the harbor remains responsive and testable even before cloud credentials are linked.

## Brand Commitments

- **Dark theme only**: Deep harbor obsidian surfaces paired with crisp, flat, high-contrast signal colors for notched Crate and Crew cards.
- **Shipping Dock metaphor**: Containers, notched crates, cargo vessels, overhead gantry crane drop-zone, and forklift crate-stowing microinteractions—expressive in motion and silhouette (`coolshap.es` / `shapes.gallery` geometric forms), while keeping Operate-mode layout and CTAs clean, fast, and effortless.

## Evidence on Hand

- Two user-supplied visual reference boards defining the notched punch-card crate geometry, chunky `coolshap.es`-style flat geometric icons, bold top-left sans labels, and bottom-right tabular count pills.
- Initial starter harbor entries are authored as synthetic demonstration cargo and labeled accordingly until replaced or cleared by the owner's personal uploads.

## Product Principles

1. **Zero-friction berth**: Dropping a file or pressing `Cmd+V` anywhere immediately berths the cargo without modal roadblocks; metadata enrichment happens inline or asynchronously.
2. **One manifest for every medium**: Images, quotes, books, links, and favorite designers share identical tagging, crate nesting, and search primitives.
3. **Delight in the mechanics, restraint in the chrome**: Dock machinery (gantry crane, vessel status, forklift stow) animates real state transitions in 150–300ms without cluttering the viewport or slowing daily work.
4. **Original bytes sacred**: Thumbnails accelerate browsing, never replace the downloadable original image.

## Accessibility & Inclusion

- WCAG AA contrast (>= 4.5:1) across both dark obsidian surfaces and bright flat-color notched crate cards (dark ink on light/saturated signal swatches, light ink on charcoal/cobalt/burgundy swatches).
- Full keyboard operation (`Cmd+K` search, `Escape` closes dialogs or climbs one level, visible focus rings), `>= 44x44px` touch targets on mobile and desktop, and full `prefers-reduced-motion` compliance.

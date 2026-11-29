# Otto — World Chronicle & D&D Timeline System

A local-first worldbuilding and TTRPG timeline studio for DMs and authors to build custom-calendar world histories, track characters, nations, and factions across eras with nested drag-and-drop tags, separate DM secrets from player-facing lore, and export player-safe handouts in multiple formats.

## Features

- **Custom Calendar & Era Engine:** Define custom eras (`AE`, `IR`, `BC`, etc.), custom month names, and days per month with continuous epoch sorting, multi-year duration spans, and non-linear time-gap compression.
- **Drag-and-Drop Nested Tag System:** Tag events by **Master Scope (`Major`)**, **Characters**, **Regions & Kingdoms**, **Factions & Orders**, and **Wars, Arcs & Relics**. Drag any tag onto another tag to nest it inside (e.g., *Ironpass* → *Florence*, or *Iron Wolf Regiment* → *Rosenmark*) with automatic cycle protection and nested filter roll-ups.
- **Overlapping Span Nesting:** Events occurring during multi-year spans automatically nest inside collapsible span enclosures with proportional timeline milestone bars in **Chronicle View**, and stretch as continuous spanning bars across overlapped dates in **Swimlanes View**.
- **Character & Kingdom Story Tracking:** Cross-filter with `AND` / `OR` logic (e.g., `Florence` + `Markus von Wolfgrädt`) and trace any character's chronological journey via the Story Arc Banner or **Dossiers View**.
- **DM View vs. Player View:** Hide `DM Secret` events, strip private DM notes, and swap `Myth vs. Truth` events to official player-facing rumors with one toggle.
- **Save & Upload Timeline Files (`.otto.json`):** Download full worlds, player-safe sanitized worlds, or filtered slices—and upload `.otto.json` files to replace or merge into your current timeline.
- **Multi-Format Export Studio (Player-Safe Shield ON by default):**
  - **Plain Text (No Markdown)**, **Discord Markdown**, **Obsidian / Standard Markdown**, **CSV Spreadsheet**, **BBCode**, and **Structured JSON**
  - **High-Res Handout PNG (`@2x`)** in *Obsidian Grimoire*, *Aged Parchment*, or *Starlight Atlas* themes
  - **Discord Webhook Rich Embeds** (direct POST or JSON copy)
  - **Standalone Interactive Player HTML** (zero-dependency single file with DM secrets stripped)
  - **Re-uploadable `.otto.json` Timeline File**

## Getting Started

```bash
npm install
npm run dev
```

Open **http://localhost:5173/** in your browser.

## Scripts

- `npm run dev` — Start local Vite dev server
- `npm run typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `npm run build` — Type-check and build production bundle to `dist/`
- `npm run preview` — Preview production build locally

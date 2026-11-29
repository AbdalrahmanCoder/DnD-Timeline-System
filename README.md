# Otto — World Chronicle & D&D Timeline System

A local-first worldbuilding and TTRPG timeline studio for DMs and authors to build custom-calendar world histories, track characters, nations, and factions across eras with multi-tag filtering, separate DM secrets from player-facing lore, and export player-safe handouts for Discord.

## Features

- **Custom Calendar & Era Engine:** Define custom eras (`AE`, `IR`, `BC`, etc.), custom month names, and days per month with continuous epoch sorting, multi-year duration spans, and non-linear time-gap compression.
- **Categorized Multi-Tag System:** Tag events by **Master Scope (`Major`)**, **Characters**, **Regions & Kingdoms** (with sub-region hierarchy, e.g., `Florence → Ironpass`), **Factions & Orders**, and **Wars, Arcs & Relics**.
- **Character & Kingdom Story Tracking:** Cross-filter with `AND` / `OR` logic (e.g., `Florence` + `Markus von Wolfgrädt`) and follow any character's chronological journey with a dedicated Story Arc Banner and numbered steps.
- **Three Views:**
  - **Chronicle View** — Vertical branching timeline with era headers, time-gap markers, and parent/sub-event links.
  - **Parallel Swimlanes View** — Pinned Master World Lore track alongside parallel Region, Character, or Faction tracks with cross-lane intersection highlighting.
  - **Dossiers View** — Card grid summarizing every character, region, and faction with mini chronological arcs.
- **DM View vs. Player View:** Hide `DM Secret` events, strip private DM notes, and swap `Myth vs. Truth` events to official player-facing rumors with one toggle.
- **Discord & Player Export Studio:** Export your active filtered slice with a **Player-Safe Shield** as:
  1. **Discord Markdown** (one-click copy or `.md` download)
  2. **High-Res Handout PNG (`@2x`)** in *Obsidian Grimoire*, *Aged Parchment*, or *Starlight Atlas* themes
  3. **Discord Webhook Rich Embeds** (direct POST or JSON copy)
  4. **Standalone Interactive Player HTML** (zero-dependency single file with DM secrets stripped)
- **Local-First Persistence:** Auto-saves to `localStorage` with `.otto.json` backup export/import.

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

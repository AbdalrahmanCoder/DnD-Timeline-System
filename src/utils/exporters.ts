import type { HandoutTheme, Tag, TimelineEvent, WorldProject } from '../types';
import { formatDateRange, getEraById, sortEventsChronologically } from './calendar';
import { getEffectiveSummary } from './filtering';

export interface ExportScopeOptions {
  playerSafe: boolean;
  includeTags: boolean;
  includeLocations: boolean;
  spoilerWrapDmNotes: boolean;
  scopeTitle?: string;
}

export interface SanitizedExportEvent {
  id: string;
  title: string;
  subtitle?: string;
  dateLabel: string;
  eraId: string;
  eraName: string;
  eraAbbreviation: string;
  summary: string;
  isMythRendered: boolean;
  dmNotes?: string;
  locationNote?: string;
  parentEventTitle?: string;
  tags: Tag[];
  isMajor: boolean;
  isSpan: boolean;
}

export function prepareExportEvents(
  world: WorldProject,
  events: TimelineEvent[],
  playerSafe: boolean
): SanitizedExportEvent[] {
  const tagMap = new Map(world.tags.map((t) => [t.id, t]));
  const eventMap = new Map(world.events.map((e) => [e.id, e]));
  const majorTagIds = new Set(
    world.tags.filter((t) => t.category === 'major' || t.isSystemMajor).map((t) => t.id)
  );

  const sorted = sortEventsChronologically(
    events.filter((e) => !(playerSafe && e.visibility === 'dm_secret')),
    world.calendar
  );

  return sorted.map((ev) => {
    const era = getEraById(world.calendar, ev.startDate.eraId);
    const { text, isMythVersion } = getEffectiveSummary(ev, playerSafe);
    const parent = ev.parentEventId ? eventMap.get(ev.parentEventId) : undefined;
    const safeParent =
      parent && !(playerSafe && parent.visibility === 'dm_secret') ? parent.title : undefined;

    return {
      id: ev.id,
      title: ev.title,
      subtitle: ev.subtitle,
      dateLabel: formatDateRange(ev.startDate, ev.endDate, world.calendar, 'standard'),
      eraId: era.id,
      eraName: era.name,
      eraAbbreviation: era.abbreviation,
      summary: text,
      isMythRendered: isMythVersion,
      dmNotes: playerSafe ? undefined : ev.dmNotes,
      locationNote: ev.locationNote,
      parentEventTitle: safeParent,
      tags: ev.tagIds
        .map((id) => tagMap.get(id))
        .filter((t): t is Tag => Boolean(t)),
      isMajor: ev.tagIds.some((id) => majorTagIds.has(id)),
      isSpan: Boolean(ev.endDate),
    };
  });
}

export function generateDiscordMarkdown(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const heading = options.scopeTitle
    ? `# 📜 ${world.name} — ${options.scopeTitle}`
    : `# 📜 ${world.name}`;

  const lines: string[] = [
    heading,
    `> *${world.subtitle}*`,
    options.playerSafe
      ? `-# Player Chronicle · ${items.length} recorded ${items.length === 1 ? 'event' : 'events'}`
      : `-# DM Archive (Includes Secrets) · ${items.length} recorded ${items.length === 1 ? 'event' : 'events'}`,
    '',
  ];

  if (items.length === 0) {
    lines.push('*No chronological entries match the current filter.*');
    return lines.join('\n');
  }

  let currentEraId: string | null = null;
  for (const item of items) {
    if (item.eraId !== currentEraId) {
      currentEraId = item.eraId;
      lines.push(`## ✦ ${item.eraName} (${item.eraAbbreviation})`);
    }

    const prefix = item.isMajor ? '★ ' : '• ';
    const titlePart = item.subtitle ? `**${item.title}** — *${item.subtitle}*` : `**${item.title}**`;
    lines.push(`### ${prefix}\`${item.dateLabel}\` · ${titlePart}`);

    if (item.parentEventTitle) {
      lines.push(`-# ↳ Part of: ${item.parentEventTitle}`);
    }
    if (options.includeLocations && item.locationNote) {
      lines.push(`-# 📍 ${item.locationNote}`);
    }

    lines.push(`> ${item.summary}`);

    if (options.includeTags && item.tags.length > 0) {
      const tagStr = item.tags.map((t) => `\`#${t.name}\``).join(' ');
      lines.push(`-# Tags: ${tagStr}`);
    }

    if (!options.playerSafe && item.dmNotes?.trim()) {
      const note = options.spoilerWrapDmNotes ? `||${item.dmNotes.trim()}||` : item.dmNotes.trim();
      lines.push(`> 🔒 **DM Secret:** ${note}`);
    }

    lines.push('');
  }

  return lines.join('\n').trim();
}

const DISCORD_THEME_COLORS: Record<HandoutTheme, number> = {
  obsidian: 0xd4a853,
  parchment: 0xb45309,
  starlight: 0x38bdf8,
};

export interface DiscordWebhookEmbed {
  title: string;
  description: string;
  color: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
  footer?: { text: string };
}

export interface DiscordWebhookPayload {
  username: string;
  content?: string;
  embeds: DiscordWebhookEmbed[];
}

export function generateDiscordWebhookPayload(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions,
  theme: HandoutTheme
): DiscordWebhookPayload {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const color = DISCORD_THEME_COLORS[theme];

  // Group into era-scoped embeds (max 10 embeds per Discord webhook message)
  const eraGroups: Array<{ eraName: string; eraAbbr: string; entries: SanitizedExportEvent[] }> = [];
  for (const item of items) {
    const existing = eraGroups[eraGroups.length - 1];
    if (existing && existing.eraName === item.eraName) {
      existing.entries.push(item);
    } else {
      eraGroups.push({
        eraName: item.eraName,
        eraAbbr: item.eraAbbreviation,
        entries: [item],
      });
    }
  }

  const embeds: DiscordWebhookEmbed[] = [];
  const headerTitle = options.scopeTitle
    ? `${world.name} — ${options.scopeTitle}`
    : world.name;

  for (const group of eraGroups.slice(0, 10)) {
    const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
    for (const entry of group.entries.slice(0, 20)) {
      const star = entry.isMajor ? '★ ' : '';
      const name = `${star}[${entry.dateLabel}] ${entry.title}`.slice(0, 250);
      const parts = [entry.summary];
      if (options.includeLocations && entry.locationNote) {
        parts.push(`📍 *${entry.locationNote}*`);
      }
      if (options.includeTags && entry.tags.length > 0) {
        parts.push(entry.tags.map((t) => `\`#${t.name}\``).join(' '));
      }
      if (!options.playerSafe && entry.dmNotes?.trim()) {
        parts.push(`🔒 ||${entry.dmNotes.trim()}||`);
      }
      const value = parts.join('\n').slice(0, 1020);
      fields.push({ name, value, inline: false });
    }

    embeds.push({
      title: `✦ ${group.eraName} (${group.eraAbbr})`,
      description:
        embeds.length === 0
          ? `*${world.subtitle}*`
          : `Chronicle continuation for **${headerTitle}**`,
      color,
      fields,
      footer: {
        text: `${headerTitle} · ${options.playerSafe ? 'Player Chronicle' : 'DM Archive'}`,
      },
    });
  }

  if (embeds.length === 0) {
    embeds.push({
      title: headerTitle,
      description: 'No chronological entries match the selected filters.',
      color,
    });
  }

  return {
    username: `${world.name} Archivist`,
    content: `📜 **${headerTitle}** (${items.length} ${items.length === 1 ? 'entry' : 'entries'})`,
    embeds,
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a self-contained single-file interactive HTML chronicle
 * that DMs can upload directly to Discord. DM secrets are stripped
 * before serialization whenever playerSafe === true.
 */
export function generateStandaloneHtml(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions,
  theme: HandoutTheme
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const usedTagMap = new Map<string, Tag>();
  for (const item of items) {
    for (const t of item.tags) usedTagMap.set(t.id, t);
  }
  const usedTags = Array.from(usedTagMap.values());

  const palette =
    theme === 'parchment'
      ? {
          bg: '#f5eedc',
          panel: '#efe5cc',
          card: '#fbf7eb',
          border: '#d6c6a1',
          text: '#2d2217',
          muted: '#6e5a42',
          accent: '#9a3412',
        }
      : theme === 'starlight'
        ? {
            bg: '#070b18',
            panel: '#0e152b',
            card: '#131d38',
            border: '#25355c',
            text: '#e6f1ff',
            muted: '#8ea4cc',
            accent: '#38bdf8',
          }
        : {
            bg: '#0c0f15',
            panel: '#141923',
            card: '#19202d',
            border: '#2b3447',
            text: '#ece6d8',
            muted: '#9ca3b5',
            accent: '#d4a853',
          };

  const payloadJson = JSON.stringify({ items, tags: usedTags }).replace(/</g, '\\u003c');
  const titleText = options.scopeTitle ? `${world.name} — ${options.scopeTitle}` : world.name;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(titleText)}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 32px 20px 64px;
    background: ${palette.bg}; color: ${palette.text};
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    line-height: 1.55;
  }
  .wrap { max-width: 880px; margin: 0 auto; }
  header {
    border-bottom: 1px solid ${palette.border}; padding-bottom: 20px; margin-bottom: 24px;
  }
  h1 {
    font-family: Georgia, 'Times New Roman', serif;
    margin: 0 0 6px; font-size: 2rem; color: ${palette.accent};
  }
  .sub { color: ${palette.muted}; margin: 0; font-size: 0.95rem; }
  .controls {
    background: ${palette.panel}; border: 1px solid ${palette.border};
    border-radius: 12px; padding: 14px; margin-bottom: 26px;
  }
  .search {
    width: 100%; padding: 9px 12px; border-radius: 8px;
    border: 1px solid ${palette.border}; background: ${palette.card};
    color: ${palette.text}; font-size: 0.9rem; margin-bottom: 10px;
  }
  .tagbar { display: flex; flex-wrap: wrap; gap: 6px; }
  .tagbtn {
    border: 1px solid ${palette.border}; background: ${palette.card};
    color: ${palette.text}; border-radius: 999px; padding: 4px 10px;
    font-size: 0.78rem; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
  }
  .tagbtn.active { border-color: ${palette.accent}; background: ${palette.accent}26; font-weight: 600; }
  .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
  .era {
    font-family: Georgia, serif; font-size: 1.15rem; color: ${palette.accent};
    margin: 28px 0 12px; padding-bottom: 6px; border-bottom: 1px dashed ${palette.border};
  }
  .card {
    background: ${palette.card}; border: 1px solid ${palette.border};
    border-left: 4px solid ${palette.border}; border-radius: 10px;
    padding: 16px 18px; margin-bottom: 14px;
  }
  .card.major { border-left-color: ${palette.accent}; }
  .date { font-family: ui-monospace, monospace; font-size: 0.8rem; color: ${palette.accent}; font-weight: 600; }
  .title { font-family: Georgia, serif; font-size: 1.15rem; margin: 4px 0 2px; font-weight: 700; }
  .meta { font-size: 0.8rem; color: ${palette.muted}; margin-bottom: 8px; }
  .summary { margin: 8px 0 10px; font-size: 0.93rem; }
  .pill {
    display: inline-flex; align-items: center; gap: 5px; font-size: 0.75rem;
    padding: 2px 8px; border-radius: 999px; border: 1px solid ${palette.border};
    margin: 0 6px 4px 0; color: ${palette.text};
  }
  .empty { text-align: center; color: ${palette.muted}; padding: 40px 12px; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>${escapeHtml(titleText)}</h1>
    <p class="sub">${escapeHtml(world.subtitle)} · ${options.playerSafe ? 'Player Chronicle' : 'DM Archive'}</p>
  </header>
  <div class="controls">
    <input id="search" class="search" placeholder="Search events, characters, regions..." />
    <div id="tagbar" class="tagbar"></div>
  </div>
  <div id="list"></div>
</div>
<script>
const DATA = ${payloadJson};
const activeTags = new Set();
let query = '';
const tagbar = document.getElementById('tagbar');
const list = document.getElementById('list');
const search = document.getElementById('search');
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function renderTags() {
  tagbar.innerHTML = '';
  DATA.tags.forEach(t => {
    const b = document.createElement('button');
    b.className = 'tagbtn' + (activeTags.has(t.id) ? ' active' : '');
    b.innerHTML = '<span class="dot" style="background:' + esc(t.color) + '"></span>' + esc(t.name);
    b.onclick = () => { activeTags.has(t.id) ? activeTags.delete(t.id) : activeTags.add(t.id); render(); };
    tagbar.appendChild(b);
  });
}
function render() {
  renderTags();
  const q = query.trim().toLowerCase();
  const filtered = DATA.items.filter(ev => {
    if (activeTags.size > 0) {
      const ids = new Set(ev.tags.map(t => t.id));
      for (const req of activeTags) if (!ids.has(req)) return false;
    }
    if (q) {
      const hay = (ev.title + ' ' + (ev.subtitle||'') + ' ' + ev.summary + ' ' + (ev.locationNote||'') + ' ' + ev.tags.map(t=>t.name).join(' ')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (!filtered.length) { list.innerHTML = '<div class="empty">No matching chronicle entries.</div>'; return; }
  let html = ''; let lastEra = '';
  filtered.forEach(ev => {
    if (ev.eraName !== lastEra) { lastEra = ev.eraName; html += '<div class="era">✦ ' + esc(ev.eraName) + ' (' + esc(ev.eraAbbreviation) + ')</div>'; }
    html += '<article class="card' + (ev.isMajor ? ' major' : '') + '">';
    html += '<div class="date">' + (ev.isMajor ? '★ ' : '') + esc(ev.dateLabel) + '</div>';
    html += '<div class="title">' + esc(ev.title) + '</div>';
    if (ev.subtitle || ev.locationNote || ev.parentEventTitle) {
      const bits = [ev.subtitle, ev.locationNote ? '📍 ' + ev.locationNote : '', ev.parentEventTitle ? '↳ ' + ev.parentEventTitle : ''].filter(Boolean);
      html += '<div class="meta">' + esc(bits.join(' · ')) + '</div>';
    }
    html += '<p class="summary">' + esc(ev.summary) + '</p>';
    html += '<div>' + ev.tags.map(t => '<span class="pill"><span class="dot" style="background:' + esc(t.color) + '"></span>' + esc(t.name) + '</span>').join('') + '</div>';
    html += '</article>';
  });
  list.innerHTML = html;
}
search.addEventListener('input', e => { query = e.target.value; render(); });
render();
</script>
</body>
</html>`;
}

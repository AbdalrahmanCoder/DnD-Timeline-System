import type {
  HandoutTheme,
  LockedViewerSnapshot,
  Tag,
  TimelineEvent,
  WorldProject,
} from '../types';
import { formatDateRange, getEraById, sortEventsChronologically } from './calendar';
import { getEffectiveSummary } from './filtering';

export type TextExportFormat =
  | 'plain'
  | 'discord'
  | 'markdown'
  | 'csv'
  | 'bbcode'
  | 'json';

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
  startDateLabel: string;
  endDateLabel?: string;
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
  visibility: TimelineEvent['visibility'];
  imageUrl?: string;
  imageCaption?: string;
}

export function prepareExportEvents(
  world: WorldProject,
  events: TimelineEvent[],
  playerSafe: boolean
): SanitizedExportEvent[] {
  const secretFolderIds = new Set(
    world.folders.filter((f) => f.visibility === 'dm_secret').map((f) => f.id)
  );
  const allowedTags = playerSafe
    ? world.tags.filter((t) => !secretFolderIds.has(t.folderId))
    : world.tags;
  const tagMap = new Map(allowedTags.map((t) => [t.id, t]));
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

    const startDateLabel = formatDateRange(ev.startDate, undefined, world.calendar, 'standard');
    const endDateLabel = ev.endDate
      ? formatDateRange(ev.endDate, undefined, world.calendar, 'standard')
      : undefined;

    return {
      id: ev.id,
      title: ev.title,
      subtitle: ev.subtitle,
      dateLabel: formatDateRange(ev.startDate, ev.endDate, world.calendar, 'standard'),
      startDateLabel,
      endDateLabel,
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
      visibility: playerSafe && ev.visibility === 'myth' ? 'public' : ev.visibility,
      imageUrl: ev.imageUrl,
      imageCaption: ev.imageCaption,
    };
  });
}

/**
 * Clean plain-text export with ZERO markdown syntax (#, *, `, >, ||).
 * Ready for Google Docs, Notepad, Roll20 handouts, emails, or plain chat.
 */
export function generatePlainText(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const titleLine = options.scopeTitle
    ? `${world.name} — ${options.scopeTitle}`
    : world.name;
  const divider = '='.repeat(Math.min(72, Math.max(24, titleLine.length)));

  const lines: string[] = [
    titleLine.toUpperCase(),
    divider,
  ];
  if (world.subtitle) lines.push(world.subtitle);
  lines.push(
    `${options.playerSafe ? 'Player Chronicle' : 'DM Archive (Includes Secrets)'} | ${items.length} recorded ${items.length === 1 ? 'event' : 'events'}`
  );
  lines.push('');

  if (items.length === 0) {
    lines.push('No chronological entries match the current filter.');
    return lines.join('\n');
  }

  let currentEraId: string | null = null;
  for (const item of items) {
    if (item.eraId !== currentEraId) {
      currentEraId = item.eraId;
      const eraHeading = `${item.eraName} (${item.eraAbbreviation})`;
      lines.push('');
      lines.push(eraHeading);
      lines.push('-'.repeat(eraHeading.length));
    }

    const prefix = item.isMajor ? '[MAJOR] ' : '';
    const sub = item.subtitle ? ` (${item.subtitle})` : '';
    lines.push(`${prefix}[${item.dateLabel}] ${item.title}${sub}`);

    if (item.parentEventTitle) {
      lines.push(`  Part of: ${item.parentEventTitle}`);
    }
    if (options.includeLocations && item.locationNote) {
      lines.push(`  Location: ${item.locationNote}`);
    }
    lines.push(`  ${item.summary}`);

    if (options.includeTags && item.tags.length > 0) {
      lines.push(`  Tags: ${item.tags.map((t) => t.name).join(', ')}`);
    }
    if (!options.playerSafe && item.dmNotes?.trim()) {
      lines.push(`  DM Secret: ${item.dmNotes.trim()}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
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

/**
 * Standard Markdown tailored for Obsidian, Notion, and GitHub wikis
 * (no Discord-specific `-#` subtext or `||spoiler||` syntax).
 */
export function generateStandardMarkdown(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const title = options.scopeTitle ? `${world.name} — ${options.scopeTitle}` : world.name;

  const lines: string[] = [
    '---',
    `title: "${title.replace(/"/g, '\\"')}"`,
    `calendar: "${world.calendar.name.replace(/"/g, '\\"')}"`,
    `mode: ${options.playerSafe ? 'player-safe' : 'dm-archive'}`,
    `events: ${items.length}`,
    '---',
    '',
    `# ${title}`,
    '',
  ];

  if (world.subtitle) {
    lines.push(`*${world.subtitle}*`, '');
  }

  if (items.length === 0) {
    lines.push('_No chronological entries match the current filter._');
    return lines.join('\n');
  }

  let currentEraId: string | null = null;
  for (const item of items) {
    if (item.eraId !== currentEraId) {
      currentEraId = item.eraId;
      lines.push(`## ${item.eraName} (${item.eraAbbreviation})`, '');
    }

    const star = item.isMajor ? '★ ' : '';
    const sub = item.subtitle ? ` — *${item.subtitle}*` : '';
    lines.push(`### ${star}${item.dateLabel}: ${item.title}${sub}`, '');

    const metaParts: string[] = [];
    if (item.parentEventTitle) metaParts.push(`**Part of:** ${item.parentEventTitle}`);
    if (options.includeLocations && item.locationNote) {
      metaParts.push(`**Location:** ${item.locationNote}`);
    }
    if (metaParts.length > 0) {
      lines.push(metaParts.join(' · '), '');
    }

    lines.push(item.summary, '');

    if (options.includeTags && item.tags.length > 0) {
      const obsidianTags = item.tags
        .map((t) => `#${t.name.replace(/\s+/g, '-')}`)
        .join(' ');
      lines.push(`**Tags:** ${obsidianTags}`, '');
    }

    if (!options.playerSafe && item.dmNotes?.trim()) {
      lines.push(`> [!warning] DM Secret`, `> ${item.dmNotes.trim()}`, '');
    }
  }

  return lines.join('\n').trim();
}

function csvEscape(value: string): string {
  const safe = String(value ?? '');
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generateCsv(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const headers = [
    'Era',
    'Start Date',
    'End Date',
    'Title',
    'Subtitle',
    'Major',
    'Parent Event',
    ...(options.includeLocations ? ['Location'] : []),
    ...(options.includeTags ? ['Tags'] : []),
    'Summary',
    ...(!options.playerSafe ? ['Visibility', 'DM Notes'] : []),
  ];

  const rows = [headers.map(csvEscape).join(',')];
  for (const item of items) {
    const cols = [
      `${item.eraName} (${item.eraAbbreviation})`,
      item.startDateLabel,
      item.endDateLabel ?? '',
      item.title,
      item.subtitle ?? '',
      item.isMajor ? 'Yes' : 'No',
      item.parentEventTitle ?? '',
      ...(options.includeLocations ? [item.locationNote ?? ''] : []),
      ...(options.includeTags ? [item.tags.map((t) => t.name).join('; ')] : []),
      item.summary,
      ...(!options.playerSafe ? [item.visibility, item.dmNotes ?? ''] : []),
    ];
    rows.push(cols.map(csvEscape).join(','));
  }

  return rows.join('\r\n');
}

export function generateBbcode(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const title = options.scopeTitle ? `${world.name} — ${options.scopeTitle}` : world.name;
  const lines: string[] = [
    `[size=150][b]${title}[/b][/size]`,
    world.subtitle ? `[i]${world.subtitle}[/i]` : '',
    '',
  ].filter((l, i) => i !== 1 || l !== '');

  let currentEraId: string | null = null;
  for (const item of items) {
    if (item.eraId !== currentEraId) {
      currentEraId = item.eraId;
      lines.push(`[size=120][b]✦ ${item.eraName} (${item.eraAbbreviation})[/b][/size]`);
    }
    const sub = item.subtitle ? ` — [i]${item.subtitle}[/i]` : '';
    lines.push(`[b][${item.dateLabel}] ${item.title}[/b]${sub}`);
    if (item.parentEventTitle) lines.push(`[i]Part of: ${item.parentEventTitle}[/i]`);
    if (options.includeLocations && item.locationNote) {
      lines.push(`[i]Location: ${item.locationNote}[/i]`);
    }
    lines.push(`[quote]${item.summary}[/quote]`);
    if (options.includeTags && item.tags.length > 0) {
      lines.push(`[b]Tags:[/b] ${item.tags.map((t) => t.name).join(', ')}`);
    }
    if (!options.playerSafe && item.dmNotes?.trim()) {
      lines.push(`[spoiler=DM Secret]${item.dmNotes.trim()}[/spoiler]`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function generateSanitizedJson(
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): string {
  const items = prepareExportEvents(world, events, options.playerSafe);
  const payload = {
    world: world.name,
    subtitle: world.subtitle,
    scope: options.scopeTitle ?? 'All Matching Events',
    calendar: world.calendar.name,
    playerSafe: options.playerSafe,
    exportedAt: new Date().toISOString(),
    events: items.map((ev) => ({
      id: ev.id,
      era: `${ev.eraName} (${ev.eraAbbreviation})`,
      date: ev.dateLabel,
      title: ev.title,
      subtitle: ev.subtitle,
      isMajor: ev.isMajor,
      parentEvent: ev.parentEventTitle,
      location: options.includeLocations ? ev.locationNote : undefined,
      tags: options.includeTags ? ev.tags.map((t) => ({ name: t.name, category: t.category })) : undefined,
      summary: ev.summary,
      dmNotes: ev.dmNotes,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a full re-uploadable `.otto.json` timeline file for the filtered slice.
 * When `playerSafe` is true or `lockedSnapshot` is provided, strips DM secrets,
 * DM-secret folders, DM-secret map nodes, and embeds the website member/visitor
 * permission snapshot directly into the file.
 */
export function buildShareableWorldFile(
  world: WorldProject,
  events: TimelineEvent[],
  playerSafe: boolean,
  scopeTitle?: string,
  lockedSnapshot?: LockedViewerSnapshot
): WorldProject {
  const secretFolderIds = new Set(
    world.folders.filter((f) => f.visibility === 'dm_secret').map((f) => f.id)
  );
  const safeFolders = playerSafe
    ? world.folders.filter((f) => f.visibility !== 'dm_secret')
    : world.folders;
  const allowedTags = playerSafe
    ? world.tags.filter((t) => !secretFolderIds.has(t.folderId))
    : world.tags;
  const allowedTagIds = new Set(allowedTags.map((t) => t.id));

  const safeEvents = events
    .filter((ev) => !(playerSafe && ev.visibility === 'dm_secret'))
    .map((ev) => {
      const cleanTags = playerSafe
        ? ev.tagIds.filter((id) => allowedTagIds.has(id))
        : ev.tagIds;
      if (!playerSafe) return ev;
      const { text } = getEffectiveSummary(ev, true);
      return {
        ...ev,
        tagIds: cleanTags,
        summary: text,
        mythSummary: undefined,
        dmNotes: undefined,
        visibility: 'public' as const,
      };
    });

  const safeEventIds = new Set(safeEvents.map((e) => e.id));

  const usedTagIds = new Set<string>();
  for (const ev of safeEvents) {
    for (const id of ev.tagIds) usedTagIds.add(id);
  }
  const tagById = new Map(allowedTags.map((t) => [t.id, t]));
  for (const id of Array.from(usedTagIds)) {
    let p = tagById.get(id)?.parentTagId;
    while (p && !usedTagIds.has(p) && tagById.has(p)) {
      usedTagIds.add(p);
      p = tagById.get(p)?.parentTagId;
    }
  }

  const safeNodes = world.mapConfig.nodes
    .filter((n) => !(playerSafe && n.visibility === 'dm_secret'))
    .map((n) => ({
      ...n,
      dmNotes: playerSafe ? undefined : n.dmNotes,
      tagIds: playerSafe ? n.tagIds.filter((id) => allowedTagIds.has(id)) : n.tagIds,
      linkedEventIds: n.linkedEventIds.filter((id) => safeEventIds.has(id)),
    }));
  const safeNodeIds = new Set(safeNodes.map((n) => n.id));
  const safeEdges = world.mapConfig.edges.filter(
    (ed) => safeNodeIds.has(ed.fromNodeId) && safeNodeIds.has(ed.toNodeId)
  );

  const isFullWorld = events.length === world.events.length && !playerSafe;
  return {
    ...world,
    name: scopeTitle && !isFullWorld ? `${world.name} (${scopeTitle})` : world.name,
    discordWebhookUrl: playerSafe ? undefined : world.discordWebhookUrl,
    folders: safeFolders,
    tags:
      isFullWorld || (events.length === world.events.length && playerSafe)
        ? allowedTags
        : allowedTags.filter((t) => usedTagIds.has(t.id)),
    events: safeEvents,
    mapConfig: {
      ...world.mapConfig,
      nodes: safeNodes,
      edges: safeEdges,
    },
    lockedSnapshot:
      lockedSnapshot ??
      (playerSafe
        ? {
            actorType: 'public_link',
            role: 'viewer',
            permissions: {
              canViewDmSecrets: false,
              canRenamePermittedFolders: world.shareSettings.allowPublicFolderRename,
              canContributeOwnedFolders: false,
              canViewMap: world.shareSettings.allowMapView,
              canExportHandouts: world.shareSettings.allowExports,
            },
          }
        : undefined),
    updatedAt: new Date().toISOString(),
  };
}

export function generateTextByFormat(
  format: TextExportFormat,
  world: WorldProject,
  events: TimelineEvent[],
  options: ExportScopeOptions
): { content: string; extension: string; mime: string } {
  switch (format) {
    case 'plain':
      return {
        content: generatePlainText(world, events, options),
        extension: 'txt',
        mime: 'text/plain;charset=utf-8',
      };
    case 'discord':
      return {
        content: generateDiscordMarkdown(world, events, options),
        extension: 'md',
        mime: 'text/markdown;charset=utf-8',
      };
    case 'markdown':
      return {
        content: generateStandardMarkdown(world, events, options),
        extension: 'md',
        mime: 'text/markdown;charset=utf-8',
      };
    case 'csv':
      return {
        content: generateCsv(world, events, options),
        extension: 'csv',
        mime: 'text/csv;charset=utf-8',
      };
    case 'bbcode':
      return {
        content: generateBbcode(world, events, options),
        extension: 'txt',
        mime: 'text/plain;charset=utf-8',
      };
    case 'json':
      return {
        content: generateSanitizedJson(world, events, options),
        extension: 'json',
        mime: 'application/json;charset=utf-8',
      };
  }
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
    if (ev.imageUrl) {
      html += '<img src="' + esc(ev.imageUrl) + '" alt="' + esc(ev.imageCaption || ev.title) + '" style="width:100%;max-height:240px;object-fit:cover;border-radius:8px;margin-bottom:10px;" />';
    }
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

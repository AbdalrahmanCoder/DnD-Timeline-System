export type TagCategory = 'major' | 'region' | 'character' | 'faction' | 'theme';

export interface Tag {
  id: string;
  name: string;
  category: TagCategory;
  color: string;
  description: string;
  parentTagId?: string;
  isSystemMajor?: boolean;
}

export interface CalendarEra {
  id: string;
  name: string;
  abbreviation: string;
  startTick: number;
  description?: string;
}

export interface CustomCalendar {
  name: string;
  daysPerMonth: number;
  months: string[];
  eras: CalendarEra[];
}

export interface WorldDate {
  eraId: string;
  year: number;
  month?: number; // 1-indexed
  day?: number; // 1-indexed
  isApproximate?: boolean;
}

export type EventVisibility = 'public' | 'myth' | 'dm_secret';

export interface TimelineEvent {
  id: string;
  title: string;
  subtitle?: string;
  startDate: WorldDate;
  endDate?: WorldDate;
  summary: string; // Public lore, or True DM history when visibility === 'myth'
  mythSummary?: string; // Alternate player-facing myth/rumor shown in Player View when visibility === 'myth'
  dmNotes?: string; // Private DM secrets & campaign hooks (always stripped in Player View & safe exports)
  visibility: EventVisibility;
  tagIds: string[];
  parentEventId?: string; // Sub-branch link (e.g. Battle -> War of the Twin Crowns)
  locationNote?: string;
}

export interface WorldProject {
  id: string;
  name: string;
  subtitle: string;
  calendar: CustomCalendar;
  tags: Tag[];
  events: TimelineEvent[];
  discordWebhookUrl?: string;
  updatedAt: string;
}

export type ViewMode = 'chronicle' | 'swimlanes' | 'dossier';
export type SwimlaneGroupBy = 'region' | 'character' | 'faction';
export type FilterMatchMode = 'AND' | 'OR';
export type HandoutTheme = 'obsidian' | 'parchment' | 'starlight';

export const TAG_CATEGORY_META: Record<
  TagCategory,
  { label: string; plural: string; defaultColor: string; hint: string }
> = {
  major: {
    label: 'Master Scope',
    plural: 'Master World Scope',
    defaultColor: '#d4a853',
    hint: 'World-defining eras, wars, treaties, and planetary milestones',
  },
  character: {
    label: 'Character',
    plural: 'Characters',
    defaultColor: '#60a5fa',
    hint: 'Track a person across decades, battles, and story arcs',
  },
  region: {
    label: 'Region / Nation',
    plural: 'Regions & Kingdoms',
    defaultColor: '#f59e0b',
    hint: 'Countries, provinces, cities, and branching regional lore',
  },
  faction: {
    label: 'Faction / Army',
    plural: 'Factions & Orders',
    defaultColor: '#a78bfa',
    hint: 'Regiments, guilds, cults, and noble houses',
  },
  theme: {
    label: 'Arc / Relic',
    plural: 'Wars, Arcs & Relics',
    defaultColor: '#34d399',
    hint: 'Conflicts, quests, artifacts, and thematic threads',
  },
};

export const PRESET_TAG_COLORS = [
  '#d4a853', // Antique Gold
  '#dc2626', // Crimson
  '#d97706', // Ochre
  '#0d9488', // Deep Teal
  '#60a5fa', // Steel Blue
  '#f472b6', // Rose
  '#a78bfa', // Amethyst
  '#34d399', // Emerald
  '#fb923c', // Ember
  '#94a3b8', // Slate Silver
  '#e879f9', // Arcane Magenta
  '#38bdf8', // Sky
];

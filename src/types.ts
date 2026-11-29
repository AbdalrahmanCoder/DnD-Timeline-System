export type TagCategory = 'major' | 'region' | 'character' | 'faction' | 'theme';

export type FolderIconKind =
  | 'crown'
  | 'user'
  | 'map_pin'
  | 'shield'
  | 'sparkles'
  | 'folder'
  | 'book'
  | 'compass'
  | 'flame'
  | 'skull';

export interface Tag {
  id: string;
  name: string;
  /** Which folder (e.g. Characters, Regions & Kingdoms, or custom DM folder) this tag belongs to */
  folderId: string;
  /** Semantic kind inherited from folder for icons/defaults */
  category: TagCategory;
  color: string;
  description: string;
  parentTagId?: string;
  isSystemMajor?: boolean;
  /** Optional portrait, heraldry, or emblem image (Data URL or URL) */
  imageUrl?: string;
}

export interface CampaignPlayer {
  id: string;
  name: string;
  color: string;
  roleNote?: string;
}

export type FolderRenameAccess = 'dm_only' | 'owner_only' | 'all_players';

export interface LoreFolder {
  id: string;
  name: string;
  color: string;
  icon: FolderIconKind;
  semanticKind: TagCategory;
  description?: string;
  /** Player assigned as the owner of this folder (managed by DM) */
  ownerPlayerId?: string;
  /** Who is allowed to rename this folder when in Player View / exported player files */
  renameAccess: FolderRenameAccess;
  /** Whether players can see this folder (and its tags) or if it is DM-secret */
  visibility: 'public' | 'dm_secret';
  isSystemMajor?: boolean;
}

export type PlayerAccessLevel =
  | 'read_only'
  | 'folder_rename'
  | 'folder_contribute';

export interface PlayerAccessControl {
  /** When true (set on exported player files), locks the app in Player Mode so players cannot unlock DM tools */
  lockedToPlayerMode: boolean;
  /** Granular editing permissions chosen by the DM on export */
  accessLevel: PlayerAccessLevel;
  /** Optional specific player identity locked into the exported file */
  assignedPlayerId?: string;
  /** Whether players may export text/PNGs from their restricted view */
  allowPlayerExports: boolean;
  /** Whether players may view the interactive node map */
  allowMapView: boolean;
}

export type MapNodePresetIcon =
  | 'city'
  | 'fortress'
  | 'battlefield'
  | 'mountain'
  | 'crown'
  | 'ruin'
  | 'port'
  | 'landmark';

export interface MapNode {
  id: string;
  name: string;
  subtitle?: string;
  /** Horizontal map coordinate as percentage (0..100) */
  x: number;
  /** Vertical map coordinate as percentage (0..100) */
  y: number;
  color: string;
  presetIcon: MapNodePresetIcon;
  /** Optional custom uploaded icon image for this map node */
  iconImageUrl?: string;
  /** Optional banner illustration shown in the node details panel */
  imageUrl?: string;
  description: string;
  dmNotes?: string;
  visibility: 'public' | 'dm_secret';
  /** Associated region/kingdom/faction tags */
  tagIds: string[];
  /** Associated timeline event IDs occurring at this location */
  linkedEventIds: string[];
}

export interface MapEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label?: string;
  color?: string;
  style: 'solid' | 'dashed' | 'route';
}

export interface WorldMapConfig {
  title: string;
  /** Uploaded world map background image (Data URL or URL); falls back to built-in cartographic SVG */
  mapImageUrl?: string;
  nodes: MapNode[];
  edges: MapEdge[];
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
  summary: string;
  mythSummary?: string;
  dmNotes?: string;
  visibility: EventVisibility;
  tagIds: string[];
  parentEventId?: string;
  locationNote?: string;
  /** Optional uploaded event illustration or scene image */
  imageUrl?: string;
  imageCaption?: string;
}

export interface WorldProject {
  id: string;
  name: string;
  subtitle: string;
  calendar: CustomCalendar;
  tags: Tag[];
  events: TimelineEvent[];
  players: CampaignPlayer[];
  folders: LoreFolder[];
  mapConfig: WorldMapConfig;
  accessControl?: PlayerAccessControl;
  discordWebhookUrl?: string;
  updatedAt: string;
}

export type ViewMode = 'chronicle' | 'swimlanes' | 'dossier' | 'map';
export type FilterMatchMode = 'AND' | 'OR';
export type HandoutTheme = 'obsidian' | 'parchment' | 'starlight';

export const DEFAULT_FOLDER_IDS: Record<TagCategory, string> = {
  major: 'folder-major',
  character: 'folder-character',
  region: 'folder-region',
  faction: 'folder-faction',
  theme: 'folder-theme',
};

export function createDefaultTagFolders(): LoreFolder[] {
  return [
    {
      id: DEFAULT_FOLDER_IDS.major,
      name: 'Master World Scope',
      color: '#d4a853',
      icon: 'crown',
      semanticKind: 'major',
      description: 'World-defining eras, wars, treaties, and planetary milestones.',
      renameAccess: 'dm_only',
      visibility: 'public',
      isSystemMajor: true,
    },
    {
      id: DEFAULT_FOLDER_IDS.character,
      name: 'Characters',
      color: '#60a5fa',
      icon: 'user',
      semanticKind: 'character',
      description: 'Track people across decades, battles, and story arcs.',
      renameAccess: 'dm_only',
      visibility: 'public',
    },
    {
      id: DEFAULT_FOLDER_IDS.region,
      name: 'Regions & Kingdoms',
      color: '#f59e0b',
      icon: 'map_pin',
      semanticKind: 'region',
      description: 'Countries, provinces, cities, and branching regional lore.',
      renameAccess: 'dm_only',
      visibility: 'public',
    },
    {
      id: DEFAULT_FOLDER_IDS.faction,
      name: 'Factions & Orders',
      color: '#a78bfa',
      icon: 'shield',
      semanticKind: 'faction',
      description: 'Regiments, guilds, cults, and noble houses.',
      renameAccess: 'dm_only',
      visibility: 'public',
    },
    {
      id: DEFAULT_FOLDER_IDS.theme,
      name: 'Wars, Arcs & Relics',
      color: '#34d399',
      icon: 'sparkles',
      semanticKind: 'theme',
      description: 'Conflicts, quests, artifacts, and thematic threads.',
      renameAccess: 'dm_only',
      visibility: 'public',
    },
  ];
}

export const PLAYER_ACCESS_META: Record<
  PlayerAccessLevel,
  { label: string; shortLabel: string; description: string }
> = {
  read_only: {
    label: 'Read-Only (Strict Lock)',
    shortLabel: 'Read-Only',
    description:
      'Players can browse, filter, and explore the node map, but cannot rename folders or edit anything.',
  },
  folder_rename: {
    label: 'Read-Only + Permitted Folder Naming',
    shortLabel: 'Folder Naming',
    description:
      'Players cannot edit lore or tags, but can rename folders the DM unlocked for them (or folders they own).',
  },
  folder_contribute: {
    label: 'Owned Folder Contributor',
    shortLabel: 'Folder Owner Edit',
    description:
      'Players can rename permitted folders AND create/edit tags inside folders assigned to them as owner.',
  },
};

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

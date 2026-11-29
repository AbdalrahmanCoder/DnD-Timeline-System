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
  folderId: string;
  category: TagCategory;
  color: string;
  description: string;
  parentTagId?: string;
  isSystemMajor?: boolean;
  imageUrl?: string;
}

export type CampaignRole = 'co_dm' | 'player' | 'viewer';

export interface MemberPermissions {
  canViewDmSecrets: boolean;
  canRenamePermittedFolders: boolean;
  canContributeOwnedFolders: boolean;
  canViewMap: boolean;
  canExportHandouts: boolean;
}

export interface CampaignPlayer {
  id: string;
  name: string;
  handle?: string;
  color: string;
  role: CampaignRole;
  roleNote?: string;
  permissions: MemberPermissions;
}

export interface PublicShareSettings {
  enabled: boolean;
  slug: string;
  allowMapView: boolean;
  allowExports: boolean;
  allowPublicFolderRename: boolean;
  defaultInviteRole: CampaignRole;
}

export type FolderRenameAccess = 'dm_only' | 'owner_only' | 'all_players';

export interface LoreFolder {
  id: string;
  name: string;
  color: string;
  icon: FolderIconKind;
  /** Optional custom uploaded icon image for this folder */
  iconImageUrl?: string;
  semanticKind: TagCategory;
  description?: string;
  ownerPlayerId?: string;
  renameAccess: FolderRenameAccess;
  visibility: 'public' | 'dm_secret';
  isSystemMajor?: boolean;
}

export interface LockedViewerSnapshot {
  actorType: 'member' | 'public_link';
  memberId?: string;
  memberName?: string;
  role: CampaignRole;
  permissions: MemberPermissions;
}

export interface ViewerSession {
  actorType: 'dm' | 'member' | 'public_link';
  memberId?: string;
  isLockedSession?: boolean;
}

export interface CharacterStatBlock {
  armorClass: string;
  hitPoints: string;
  speed: string;
  challengeRating?: string;
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  savingThrows?: string;
  skills?: string;
  senses?: string;
  languages?: string;
  traits?: string;
  actions?: string;
  reactions?: string;
}

export interface CharacterSheet {
  id: string;
  name: string;
  title?: string;
  kind: 'npc' | 'pc' | 'monster';
  raceOrType?: string;
  affiliation?: string;
  imageUrl?: string;
  description: string;
  dmNotes?: string;
  linkedTagId?: string;
  includeStatBlock: boolean;
  statBlock?: CharacterStatBlock;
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
  x: number;
  y: number;
  color: string;
  presetIcon: MapNodePresetIcon;
  iconImageUrl?: string;
  imageUrl?: string;
  description: string;
  dmNotes?: string;
  visibility: 'public' | 'dm_secret';
  tagIds: string[];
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
  month?: number;
  day?: number;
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
  /** DM-only NPC & Character sheets (with optional stat blocks) */
  characters: CharacterSheet[];
  shareSettings: PublicShareSettings;
  mapConfig: WorldMapConfig;
  lockedSnapshot?: LockedViewerSnapshot;
  discordWebhookUrl?: string;
  updatedAt: string;
}

export type ViewMode = 'chronicle' | 'swimlanes' | 'dossier' | 'map' | 'characters';
export type FilterMatchMode = 'AND' | 'OR';
export type HandoutTheme = 'obsidian' | 'parchment' | 'starlight' | 'custom';
export type ExportHeadingFont = 'serif' | 'sans' | 'mono';

export interface ExportThemePalette {
  label: string;
  bg: string;
  panelBg: string;
  cardBg: string;
  border: string;
  titleColor: string;
  textColor: string;
  mutedColor: string;
  accent: string;
  headingFont: ExportHeadingFont;
}

export const PRESET_EXPORT_THEMES: Record<
  Exclude<HandoutTheme, 'custom'>,
  ExportThemePalette
> = {
  obsidian: {
    label: 'Obsidian Grimoire',
    bg: '#0c0f16',
    panelBg: '#121722',
    cardBg: '#151b28',
    border: '#2b354b',
    titleColor: '#f7efd8',
    textColor: '#d7deeb',
    mutedColor: '#8d99b0',
    accent: '#d4a853',
    headingFont: 'serif',
  },
  parchment: {
    label: 'Aged Parchment',
    bg: '#f4ecd8',
    panelBg: '#ece0c4',
    cardBg: '#fbf6e8',
    border: '#d6c39c',
    titleColor: '#2c1f12',
    textColor: '#3d2e1e',
    mutedColor: '#755e43',
    accent: '#9a3412',
    headingFont: 'serif',
  },
  starlight: {
    label: 'Starlight Atlas',
    bg: '#070b18',
    panelBg: '#0d1429',
    cardBg: '#101933',
    border: '#253863',
    titleColor: '#e8f4ff',
    textColor: '#c9dcf5',
    mutedColor: '#839ec7',
    accent: '#38bdf8',
    headingFont: 'sans',
  },
};

export const DEFAULT_ROLE_PERMISSIONS: Record<CampaignRole, MemberPermissions> = {
  co_dm: {
    canViewDmSecrets: true,
    canRenamePermittedFolders: true,
    canContributeOwnedFolders: true,
    canViewMap: true,
    canExportHandouts: true,
  },
  player: {
    canViewDmSecrets: false,
    canRenamePermittedFolders: true,
    canContributeOwnedFolders: false,
    canViewMap: true,
    canExportHandouts: true,
  },
  viewer: {
    canViewDmSecrets: false,
    canRenamePermittedFolders: false,
    canContributeOwnedFolders: false,
    canViewMap: true,
    canExportHandouts: false,
  },
};

export const CAMPAIGN_ROLE_META: Record<
  CampaignRole,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  co_dm: {
    label: 'Co-DM / World Editor',
    shortLabel: 'Co-DM',
    color: '#d4a853',
    description:
      'Can edit events, tags, folders, NPC sheets, and the node map, and optionally view DM secrets.',
  },
  player: {
    label: 'Campaign Player',
    shortLabel: 'Player',
    color: '#2dd4bf',
    description:
      'Read-only on world canon; can rename or contribute strictly inside folders assigned to them by the DM.',
  },
  viewer: {
    label: 'Read-Only Viewer',
    shortLabel: 'Viewer',
    color: '#94a3b8',
    description:
      'Strictly read-only access to public lore and timeline filters; cannot rename or edit anything.',
  },
};

export const DEFAULT_FOLDER_IDS = {
  major: 'folder-major',
} as const;

export function createDefaultTagFolders(): LoreFolder[] {
  return [
    {
      id: DEFAULT_FOLDER_IDS.major,
      name: 'Main Plot',
      color: '#d4a853',
      icon: 'crown',
      semanticKind: 'major',
      description: 'Main plot events, eras, wars, treaties, and world-defining milestones.',
      renameAccess: 'dm_only',
      visibility: 'public',
      isSystemMajor: true,
    },
  ];
}

export function createDefaultStatBlock(): CharacterStatBlock {
  return {
    armorClass: '15 (Breastplate)',
    hitPoints: '52 (8d8 + 16)',
    speed: '30 ft.',
    challengeRating: '3 (700 XP)',
    str: 14,
    dex: 12,
    con: 14,
    int: 12,
    wis: 11,
    cha: 14,
    savingThrows: 'Str +4, Wis +2',
    skills: 'History +3, Persuasion +4',
    senses: 'Passive Perception 10',
    languages: 'Common',
    traits: '',
    actions: '',
    reactions: '',
  };
}

export const TAG_CATEGORY_META: Record<
  TagCategory,
  { label: string; plural: string; defaultColor: string; hint: string }
> = {
  major: {
    label: 'Main Plot',
    plural: 'Main Plot',
    defaultColor: '#d4a853',
    hint: 'Main plot milestones, eras, wars, and treaties',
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
  '#d4a853',
  '#dc2626',
  '#d97706',
  '#0d9488',
  '#60a5fa',
  '#f472b6',
  '#a78bfa',
  '#34d399',
  '#fb923c',
  '#94a3b8',
  '#e879f9',
  '#38bdf8',
];

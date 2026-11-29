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

/** Website membership roles inside a campaign world */
export type CampaignRole = 'co_dm' | 'player' | 'viewer';

export interface MemberPermissions {
  /** Can view DM-only secrets, hidden folders, and secret map nodes (typically Co-DM only) */
  canViewDmSecrets: boolean;
  /** Can rename folders they own or folders set to "All Players" */
  canRenamePermittedFolders: boolean;
  /** Can create/edit tags & public events inside folders assigned to them as owner */
  canContributeOwnedFolders: boolean;
  /** Can open and explore the interactive Node Map */
  canViewMap: boolean;
  /** Can export text/PNG/HTML handouts */
  canExportHandouts: boolean;
}

export interface CampaignPlayer {
  id: string;
  name: string;
  /** Optional username, Discord handle, or email for future website auth/invites */
  handle?: string;
  color: string;
  role: CampaignRole;
  roleNote?: string;
  permissions: MemberPermissions;
}

export interface PublicShareSettings {
  /** Whether anyone with the world URL can view the public chronicle */
  enabled: boolean;
  /** URL-friendly world slug for the upcoming website (e.g., "the-shattered-marches") */
  slug: string;
  /** Whether public link visitors can explore the interactive Node Map */
  allowMapView: boolean;
  /** Whether public link visitors can export handouts (Plain Text, Discord, PNG) */
  allowExports: boolean;
  /** Whether public link visitors can rename "All Players" unlocked folders (default false) */
  allowPublicFolderRename: boolean;
  /** Optional default role when sending a campaign invite link */
  defaultInviteRole: CampaignRole;
}

export type FolderRenameAccess = 'dm_only' | 'owner_only' | 'all_players';

export interface LoreFolder {
  id: string;
  name: string;
  color: string;
  icon: FolderIconKind;
  semanticKind: TagCategory;
  description?: string;
  /** Campaign member assigned as the owner of this folder (managed by DM) */
  ownerPlayerId?: string;
  /** Who is allowed to rename this folder on the website */
  renameAccess: FolderRenameAccess;
  /** Whether players/visitors can see this folder (and its tags) or if it is DM-secret */
  visibility: 'public' | 'dm_secret';
  isSystemMajor?: boolean;
}

/**
 * Snapshot restriction metadata embedded into exported `.otto.json` files
 * or locked share preview links so they mirror website member/visitor restrictions.
 */
export interface LockedViewerSnapshot {
  actorType: 'member' | 'public_link';
  memberId?: string;
  memberName?: string;
  role: CampaignRole;
  permissions: MemberPermissions;
}

/**
 * Current viewer session inside the web app.
 * In the local prototype the DM can switch sessions freely to preview any member or public link;
 * once connected to website auth, this is populated directly from the signed-in user session.
 */
export interface ViewerSession {
  actorType: 'dm' | 'member' | 'public_link';
  memberId?: string;
  /** True when opened from a locked share URL (?share=...) or locked exported snapshot */
  isLockedSession?: boolean;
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
  /** Website campaign members (Co-DMs, Players, Viewers) and their per-user permissions */
  players: CampaignPlayer[];
  /** Unified tag folders with DM-assigned player owners and rename policies */
  folders: LoreFolder[];
  /** Website public link & invite sharing policy */
  shareSettings: PublicShareSettings;
  mapConfig: WorldMapConfig;
  /** Present only when this project was exported as a locked player/visitor snapshot */
  lockedSnapshot?: LockedViewerSnapshot;
  discordWebhookUrl?: string;
  updatedAt: string;
}

export type ViewMode = 'chronicle' | 'swimlanes' | 'dossier' | 'map';
export type FilterMatchMode = 'AND' | 'OR';
export type HandoutTheme = 'obsidian' | 'parchment' | 'starlight';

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
      'Can edit events, tags, folders, and the node map, and optionally view DM secrets.',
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

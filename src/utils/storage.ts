import {
  createDefaultTagFolders,
  DEFAULT_FOLDER_IDS,
  DEFAULT_ROLE_PERMISSIONS,
  type CampaignPlayer,
  type CampaignRole,
  type CharacterSheet,
  type LockedViewerSnapshot,
  type LoreFolder,
  type MapEdge,
  type MapNode,
  type PublicShareSettings,
  type Tag,
  type TimelineEvent,
  type WorldProject,
} from '../types';
import { createDemoWorld } from '../data/demoWorld';

const STORAGE_KEY = 'otto.chronicle.world.v1';

const RETIRED_DEFAULT_FOLDERS: Record<string, string> = {
  'folder-character': 'Characters',
  'folder-region': 'Regions & Kingdoms',
  'folder-faction': 'Factions & Orders',
  'folder-theme': 'Wars, Arcs & Relics',
};

interface LegacyAccessControl {
  lockedToPlayerMode?: boolean;
  accessLevel?: 'read_only' | 'folder_rename' | 'folder_contribute';
  assignedPlayerId?: string;
  allowPlayerExports?: boolean;
  allowMapView?: boolean;
}

function normalizePlayer(raw: Partial<CampaignPlayer>, idx: number): CampaignPlayer {
  const palette = ['#f59e0b', '#14b8a6', '#60a5fa', '#f472b6', '#a78bfa', '#34d399'];
  const role: CampaignRole =
    raw.role === 'co_dm' || raw.role === 'player' || raw.role === 'viewer'
      ? raw.role
      : 'player';
  const defaults = DEFAULT_ROLE_PERMISSIONS[role];
  return {
    id: raw.id ?? `player-${idx}-${Date.now()}`,
    name: raw.name ?? `Player ${idx + 1}`,
    handle: raw.handle,
    color: raw.color ?? palette[idx % palette.length],
    role,
    roleNote: raw.roleNote,
    permissions: raw.permissions
      ? { ...defaults, ...raw.permissions }
      : { ...defaults },
  };
}

export function normalizeWorldProject(
  raw: Partial<WorldProject> & { accessControl?: LegacyAccessControl }
): WorldProject {
  const demo = createDemoWorld();
  const isDemoId = raw.id === demo.id;

  const rawFolders = Array.isArray(raw.folders) ? raw.folders : [];
  const hasTagFolders =
    rawFolders.length > 0 &&
    rawFolders.every(
      (f) => typeof f.semanticKind === 'string' && typeof f.icon === 'string'
    );

  const rawTags = Array.isArray(raw.tags) ? raw.tags : [];

  let folders: LoreFolder[];
  if (hasTagFolders) {
    // Rename "Master World Scope" -> "Main Plot" and drop unused retired default folders
    const usedFolderIds = new Set(rawTags.map((t) => t.folderId).filter(Boolean));
    folders = rawFolders
      .map((f) =>
        f.id === DEFAULT_FOLDER_IDS.major && f.name === 'Master World Scope'
          ? { ...f, name: 'Main Plot', isSystemMajor: true }
          : f
      )
      .filter((f) => {
        const retiredDefaultName = RETIRED_DEFAULT_FOLDERS[f.id];
        if (!retiredDefaultName) return true;
        // Remove retired default folder if untouched & empty (keep if user placed tags inside or renamed it)
        return usedFolderIds.has(f.id) || f.name !== retiredDefaultName;
      });

    if (folders.length === 0) {
      folders = createDefaultTagFolders();
    }
  } else {
    folders = createDefaultTagFolders();
  }

  const folderIdSet = new Set(folders.map((f) => f.id));
  const fallbackFolderId =
    folders.find((f) => f.id === DEFAULT_FOLDER_IDS.major)?.id ?? folders[0].id;

  const tags: Tag[] = rawTags.map((t) => ({
    ...t,
    folderId: t.folderId && folderIdSet.has(t.folderId) ? t.folderId : fallbackFolderId,
  }));

  const players: CampaignPlayer[] = Array.isArray(raw.players)
    ? raw.players.map((p, idx) => normalizePlayer(p, idx))
    : isDemoId
      ? demo.players
      : [];

  const characters: CharacterSheet[] = Array.isArray(raw.characters)
    ? raw.characters
    : isDemoId
      ? demo.characters
      : [];

  const worldName = raw.name ?? 'Untitled Realm';
  const shareSettings: PublicShareSettings = raw.shareSettings
    ? {
        enabled: Boolean(raw.shareSettings.enabled),
        slug: raw.shareSettings.slug || slugifyFilename(worldName),
        allowMapView: raw.shareSettings.allowMapView ?? true,
        allowExports: raw.shareSettings.allowExports ?? true,
        allowPublicFolderRename: Boolean(raw.shareSettings.allowPublicFolderRename),
        defaultInviteRole: raw.shareSettings.defaultInviteRole ?? 'player',
      }
    : isDemoId
      ? demo.shareSettings
      : {
          enabled: false,
          slug: slugifyFilename(worldName),
          allowMapView: true,
          allowExports: true,
          allowPublicFolderRename: false,
          defaultInviteRole: 'player',
        };

  let lockedSnapshot: LockedViewerSnapshot | undefined = raw.lockedSnapshot;
  if (!lockedSnapshot && raw.accessControl?.lockedToPlayerMode) {
    const legacy = raw.accessControl;
    const matched = legacy.assignedPlayerId
      ? players.find((p) => p.id === legacy.assignedPlayerId)
      : undefined;
    lockedSnapshot = {
      actorType: matched ? 'member' : 'public_link',
      memberId: matched?.id,
      memberName: matched?.name,
      role: matched ? 'player' : 'viewer',
      permissions: {
        canViewDmSecrets: false,
        canRenamePermittedFolders:
          legacy.accessLevel === 'folder_rename' ||
          legacy.accessLevel === 'folder_contribute',
        canContributeOwnedFolders: legacy.accessLevel === 'folder_contribute',
        canViewMap: legacy.allowMapView ?? true,
        canExportHandouts: legacy.allowPlayerExports ?? true,
      },
    };
  }

  return {
    id: raw.id ?? `world-${Date.now()}`,
    name: worldName,
    subtitle: raw.subtitle ?? '',
    calendar: raw.calendar ?? demo.calendar,
    tags,
    events: Array.isArray(raw.events) ? raw.events : [],
    players,
    folders,
    characters,
    shareSettings,
    mapConfig:
      raw.mapConfig && Array.isArray(raw.mapConfig.nodes)
        ? {
            title: raw.mapConfig.title ?? `${worldName} Atlas`,
            mapImageUrl: raw.mapConfig.mapImageUrl,
            nodes: raw.mapConfig.nodes,
            edges: Array.isArray(raw.mapConfig.edges) ? raw.mapConfig.edges : [],
          }
        : isDemoId
          ? demo.mapConfig
          : { title: `${worldName} Atlas`, nodes: [], edges: [] },
    lockedSnapshot,
    discordWebhookUrl: raw.discordWebhookUrl,
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };
}

export function loadWorldFromStorage(): WorldProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoWorld();
    const parsed = JSON.parse(raw) as Partial<WorldProject>;
    if (isValidWorldProject(parsed)) {
      return normalizeWorldProject(parsed);
    }
  } catch {
    // Fall back to demo world if stored JSON is corrupted
  }
  return createDemoWorld();
}

export function isValidWorldProject(data: unknown): data is Partial<WorldProject> & {
  name: string;
  tags: Tag[];
  events: TimelineEvent[];
  calendar: WorldProject['calendar'];
} {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<WorldProject>;
  return (
    typeof candidate.name === 'string' &&
    Array.isArray(candidate.tags) &&
    Array.isArray(candidate.events) &&
    Boolean(candidate.calendar) &&
    Array.isArray(candidate.calendar?.eras) &&
    (candidate.calendar?.eras.length ?? 0) > 0 &&
    Array.isArray(candidate.calendar?.months)
  );
}

export function mergeWorldProjects(
  current: WorldProject,
  rawIncoming: WorldProject
): { merged: WorldProject; addedEvents: number; addedTags: number } {
  const incoming = normalizeWorldProject(rawIncoming);

  const eraIdMap = new Map<string, string>();
  const eras = [...current.calendar.eras];
  for (const incEra of incoming.calendar.eras) {
    const existing = eras.find(
      (e) =>
        e.id === incEra.id ||
        e.abbreviation.toLowerCase() === incEra.abbreviation.toLowerCase()
    );
    if (existing) {
      eraIdMap.set(incEra.id, existing.id);
    } else {
      eras.push(incEra);
      eraIdMap.set(incEra.id, incEra.id);
    }
  }
  eras.sort((a, b) => a.startTick - b.startTick);

  const playerIdMap = new Map<string, string>();
  const players: CampaignPlayer[] = [...current.players];
  for (const incP of incoming.players) {
    const existing = players.find(
      (p) => p.id === incP.id || p.name.toLowerCase() === incP.name.toLowerCase()
    );
    if (existing) {
      playerIdMap.set(incP.id, existing.id);
    } else {
      players.push({ ...incP });
      playerIdMap.set(incP.id, incP.id);
    }
  }

  const folderIdMap = new Map<string, string>();
  const folders: LoreFolder[] = [...current.folders];
  for (const incF of incoming.folders) {
    const existing = folders.find(
      (f) => f.id === incF.id || f.name.toLowerCase() === incF.name.toLowerCase()
    );
    if (existing) {
      folderIdMap.set(incF.id, existing.id);
    } else {
      folders.push({
        ...incF,
        ownerPlayerId: incF.ownerPlayerId
          ? playerIdMap.get(incF.ownerPlayerId) ?? incF.ownerPlayerId
          : undefined,
      });
      folderIdMap.set(incF.id, incF.id);
    }
  }

  const tagIdMap = new Map<string, string>();
  const tags: Tag[] = [...current.tags];
  let addedTags = 0;

  for (const incTag of incoming.tags) {
    const existing = tags.find(
      (t) =>
        t.id === incTag.id ||
        (t.name.toLowerCase() === incTag.name.toLowerCase() && t.category === incTag.category)
    );
    if (existing) {
      tagIdMap.set(incTag.id, existing.id);
    } else {
      tags.push({
        ...incTag,
        folderId: folderIdMap.get(incTag.folderId) ?? folders[0].id,
      });
      tagIdMap.set(incTag.id, incTag.id);
      addedTags++;
    }
  }

  for (let i = current.tags.length; i < tags.length; i++) {
    const p = tags[i].parentTagId;
    if (p && tagIdMap.has(p)) {
      tags[i] = { ...tags[i], parentTagId: tagIdMap.get(p) };
    }
  }

  const existingEventIds = new Set(current.events.map((e) => e.id));
  const events: TimelineEvent[] = [...current.events];
  let addedEvents = 0;

  for (const incEv of incoming.events) {
    if (existingEventIds.has(incEv.id)) continue;
    const remappedTags = Array.from(
      new Set(incEv.tagIds.map((id) => tagIdMap.get(id) ?? id))
    );
    events.push({
      ...incEv,
      startDate: {
        ...incEv.startDate,
        eraId: eraIdMap.get(incEv.startDate.eraId) ?? eras[0].id,
      },
      endDate: incEv.endDate
        ? {
            ...incEv.endDate,
            eraId: eraIdMap.get(incEv.endDate.eraId) ?? eras[0].id,
          }
        : undefined,
      tagIds: remappedTags,
    });
    addedEvents++;
  }

  const existingCharIds = new Set(current.characters.map((c) => c.id));
  const characters: CharacterSheet[] = [...current.characters];
  for (const incChar of incoming.characters) {
    if (existingCharIds.has(incChar.id)) continue;
    characters.push({
      ...incChar,
      linkedTagId: incChar.linkedTagId
        ? tagIdMap.get(incChar.linkedTagId) ?? incChar.linkedTagId
        : undefined,
    });
  }

  const existingNodeIds = new Set(current.mapConfig.nodes.map((n) => n.id));
  const nodes: MapNode[] = [...current.mapConfig.nodes];
  for (const incNode of incoming.mapConfig.nodes) {
    if (existingNodeIds.has(incNode.id)) continue;
    nodes.push({
      ...incNode,
      tagIds: incNode.tagIds.map((id) => tagIdMap.get(id) ?? id),
    });
  }

  const existingEdgeIds = new Set(current.mapConfig.edges.map((e) => e.id));
  const edges: MapEdge[] = [...current.mapConfig.edges];
  for (const incEdge of incoming.mapConfig.edges) {
    if (!existingEdgeIds.has(incEdge.id)) {
      edges.push(incEdge);
    }
  }

  return {
    merged: {
      ...current,
      calendar: {
        ...current.calendar,
        eras,
      },
      players,
      folders,
      tags,
      events,
      characters,
      mapConfig: {
        ...current.mapConfig,
        mapImageUrl: current.mapConfig.mapImageUrl ?? incoming.mapConfig.mapImageUrl,
        nodes,
        edges,
      },
      updatedAt: new Date().toISOString(),
    },
    addedEvents,
    addedTags,
  };
}

export function saveWorldToStorage(world: WorldProject): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(world));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'chronicle'
  );
}

import {
  createDefaultTagFolders,
  DEFAULT_FOLDER_IDS,
  type CampaignPlayer,
  type LoreFolder,
  type MapEdge,
  type MapNode,
  type Tag,
  type TimelineEvent,
  type WorldProject,
} from '../types';
import { createDemoWorld } from '../data/demoWorld';

const STORAGE_KEY = 'otto.chronicle.world.v1';

/**
 * Ensures older saved worlds or `.otto.json` files migrate seamlessly into the
 * unified Tag Folder system without losing any custom tags, events, or worlds!
 */
export function normalizeWorldProject(raw: Partial<WorldProject>): WorldProject {
  const demo = createDemoWorld();
  const isDemoId = raw.id === demo.id;

  // Detect whether stored folders are already Tag Folders (have `semanticKind` & `icon`)
  const rawFolders = Array.isArray(raw.folders) ? raw.folders : [];
  const hasTagFolders =
    rawFolders.length > 0 &&
    rawFolders.every(
      (f) => typeof f.semanticKind === 'string' && typeof f.icon === 'string'
    );

  const folders: LoreFolder[] = hasTagFolders
    ? rawFolders
    : isDemoId
      ? demo.folders
      : createDefaultTagFolders();

  const folderIdSet = new Set(folders.map((f) => f.id));
  const fallbackFolderForCategory = (cat: Tag['category']): string => {
    const byId = DEFAULT_FOLDER_IDS[cat];
    if (folderIdSet.has(byId)) return byId;
    const byKind = folders.find((f) => f.semanticKind === cat);
    if (byKind) return byKind.id;
    return folders[0]?.id ?? DEFAULT_FOLDER_IDS.theme;
  };

  const tags: Tag[] = (Array.isArray(raw.tags) ? raw.tags : []).map((t) => {
    const validFolderId =
      t.folderId && folderIdSet.has(t.folderId)
        ? t.folderId
        : fallbackFolderForCategory(t.category ?? 'theme');
    return {
      ...t,
      folderId: validFolderId,
    };
  });

  return {
    id: raw.id ?? `world-${Date.now()}`,
    name: raw.name ?? 'Untitled Realm',
    subtitle: raw.subtitle ?? '',
    calendar: raw.calendar ?? demo.calendar,
    tags,
    events: Array.isArray(raw.events) ? raw.events : [],
    players: Array.isArray(raw.players) ? raw.players : isDemoId ? demo.players : [],
    folders,
    mapConfig:
      raw.mapConfig && Array.isArray(raw.mapConfig.nodes)
        ? {
            title: raw.mapConfig.title ?? `${raw.name ?? 'World'} Atlas`,
            mapImageUrl: raw.mapConfig.mapImageUrl,
            nodes: raw.mapConfig.nodes,
            edges: Array.isArray(raw.mapConfig.edges) ? raw.mapConfig.edges : [],
          }
        : isDemoId
          ? demo.mapConfig
          : { title: `${raw.name ?? 'World'} Atlas`, nodes: [], edges: [] },
    accessControl: raw.accessControl,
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

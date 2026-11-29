import type { Tag, TimelineEvent, WorldProject } from '../types';
import { createDemoWorld } from '../data/demoWorld';

const STORAGE_KEY = 'otto.chronicle.world.v1';

export function loadWorldFromStorage(): WorldProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoWorld();
    const parsed = JSON.parse(raw) as WorldProject;
    if (isValidWorldProject(parsed)) {
      return parsed;
    }
  } catch {
    // Fall back to demo world if stored JSON is corrupted
  }
  return createDemoWorld();
}

export function isValidWorldProject(data: unknown): data is WorldProject {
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

/**
 * Merges an uploaded WorldProject into the current world without losing existing data.
 * Deduplicates eras by id/abbreviation, tags by id/name+category, and events by id.
 */
export function mergeWorldProjects(
  current: WorldProject,
  incoming: WorldProject
): { merged: WorldProject; addedEvents: number; addedTags: number } {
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
      tags.push({ ...incTag });
      tagIdMap.set(incTag.id, incTag.id);
      addedTags++;
    }
  }

  // Remap parentTagId on newly added tags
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

  return {
    merged: {
      ...current,
      calendar: {
        ...current.calendar,
        eras,
      },
      tags,
      events,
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

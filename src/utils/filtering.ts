import type {
  CustomCalendar,
  FilterMatchMode,
  Tag,
  TimelineEvent,
  WorldProject,
} from '../types';
import {
  formatDateRange,
  formatWorldDate,
  sortEventsChronologically,
  toEpochTick,
} from './calendar';

export interface FilterOptions {
  selectedTagIds: string[];
  matchMode: FilterMatchMode;
  searchQuery: string;
  isPlayerView: boolean;
  includeSubRegions?: boolean;
  eraFilterId?: string | 'all';
  folderFilterId?: string | 'all';
}

/**
 * Expands a tag to include all recursively nested descendant tags.
 */
export function expandTagWithDescendants(tagId: string, allTags: Tag[]): Set<string> {
  const result = new Set<string>([tagId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const tag of allTags) {
      if (tag.parentTagId && result.has(tag.parentTagId) && !result.has(tag.id)) {
        result.add(tag.id);
        changed = true;
      }
    }
  }
  return result;
}

export function getEffectiveSummary(
  event: TimelineEvent,
  isPlayerView: boolean
): { text: string; isMythVersion: boolean } {
  if (isPlayerView && event.visibility === 'myth' && event.mythSummary?.trim()) {
    return { text: event.mythSummary, isMythVersion: true };
  }
  return { text: event.summary, isMythVersion: false };
}

export function filterEvents(world: WorldProject, options: FilterOptions): TimelineEvent[] {
  const {
    selectedTagIds,
    matchMode,
    searchQuery,
    isPlayerView,
    includeSubRegions = true,
    eraFilterId = 'all',
    folderFilterId = 'all',
  } = options;

  const q = searchQuery.trim().toLowerCase();
  const tagMap = new Map(world.tags.map((t) => [t.id, t]));
  const secretFolderIds = new Set(
    world.folders.filter((f) => f.visibility === 'dm_secret').map((f) => f.id)
  );

  const expandedSelectedSets = selectedTagIds.map((id) =>
    includeSubRegions ? expandTagWithDescendants(id, world.tags) : new Set([id])
  );

  const filtered = world.events.filter((ev) => {
    if (isPlayerView && ev.visibility === 'dm_secret') {
      return false;
    }

    if (isPlayerView && ev.folderId && secretFolderIds.has(ev.folderId)) {
      return false;
    }

    if (folderFilterId !== 'all') {
      if (folderFilterId === 'unfiled') {
        if (ev.folderId) return false;
      } else if (ev.folderId !== folderFilterId) {
        return false;
      }
    }

    if (eraFilterId !== 'all' && ev.startDate.eraId !== eraFilterId) {
      return false;
    }

    if (expandedSelectedSets.length > 0) {
      const matchesOne = (allowedIds: Set<string>) =>
        ev.tagIds.some((tid) => allowedIds.has(tid));

      if (matchMode === 'AND') {
        if (!expandedSelectedSets.every(matchesOne)) return false;
      } else {
        if (!expandedSelectedSets.some(matchesOne)) return false;
      }
    }

    if (q) {
      const { text } = getEffectiveSummary(ev, isPlayerView);
      const tagNames = ev.tagIds
        .map((id) => tagMap.get(id)?.name ?? '')
        .join(' ')
        .toLowerCase();

      const haystack = [
        ev.title,
        ev.subtitle ?? '',
        text,
        ev.locationNote ?? '',
        !isPlayerView ? ev.dmNotes ?? '' : '',
        !isPlayerView ? ev.mythSummary ?? '' : '',
        tagNames,
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  return sortEventsChronologically(filtered, world.calendar);
}

export function getTagEventCount(
  tagId: string,
  world: WorldProject,
  isPlayerView: boolean,
  includeSubRegions = true
): number {
  const allowed = includeSubRegions
    ? expandTagWithDescendants(tagId, world.tags)
    : new Set([tagId]);
  const secretFolderIds = new Set(
    world.folders.filter((f) => f.visibility === 'dm_secret').map((f) => f.id)
  );

  let count = 0;
  for (const ev of world.events) {
    if (isPlayerView && ev.visibility === 'dm_secret') continue;
    if (isPlayerView && ev.folderId && secretFolderIds.has(ev.folderId)) continue;
    if (ev.tagIds.some((tid) => allowed.has(tid))) count++;
  }
  return count;
}

export interface TagStoryAnalytics {
  tag: Tag;
  events: TimelineEvent[];
  spanLabel: string;
  firstDateLabel: string | null;
  lastDateLabel: string | null;
  coOccurringTags: Array<{ tag: Tag; count: number }>;
  childRegions: Tag[];
}

export function computeTagStoryAnalytics(
  tag: Tag,
  world: WorldProject,
  isPlayerView: boolean,
  calendar: CustomCalendar = world.calendar
): TagStoryAnalytics {
  const allowed = expandTagWithDescendants(tag.id, world.tags);
  const secretFolderIds = new Set(
    world.folders.filter((f) => f.visibility === 'dm_secret').map((f) => f.id)
  );

  const matching = sortEventsChronologically(
    world.events.filter(
      (ev) =>
        !(isPlayerView && ev.visibility === 'dm_secret') &&
        !(isPlayerView && ev.folderId && secretFolderIds.has(ev.folderId)) &&
        ev.tagIds.some((id) => allowed.has(id))
    ),
    calendar
  );

  const coMap = new Map<string, number>();
  for (const ev of matching) {
    for (const tid of ev.tagIds) {
      if (tid === tag.id) continue;
      coMap.set(tid, (coMap.get(tid) ?? 0) + 1);
    }
  }

  const tagById = new Map(world.tags.map((t) => [t.id, t]));
  const coOccurringTags = Array.from(coMap.entries())
    .map(([id, count]) => ({ tag: tagById.get(id), count }))
    .filter((item): item is { tag: Tag; count: number } => Boolean(item.tag))
    .sort((a, b) => b.count - a.count || a.tag.name.localeCompare(b.tag.name))
    .slice(0, 8);

  const childRegions = world.tags.filter((t) => t.parentTagId === tag.id);

  let firstDateLabel: string | null = null;
  let lastDateLabel: string | null = null;
  let spanLabel = 'No recorded events';

  if (matching.length === 1) {
    const only = matching[0];
    firstDateLabel = formatWorldDate(only.startDate, calendar, 'compact');
    lastDateLabel = only.endDate
      ? formatWorldDate(only.endDate, calendar, 'compact')
      : firstDateLabel;
    spanLabel = formatDateRange(only.startDate, only.endDate, calendar, 'compact');
  } else if (matching.length > 1) {
    const first = matching[0];
    const last = matching[matching.length - 1];
    firstDateLabel = formatWorldDate(first.startDate, calendar, 'compact');
    const finalDate = last.endDate ?? last.startDate;
    lastDateLabel = formatWorldDate(finalDate, calendar, 'compact');
    const years = Math.max(
      0,
      Math.round((toEpochTick(finalDate, calendar) - toEpochTick(first.startDate, calendar)) * 10) /
        10
    );
    spanLabel =
      years >= 1
        ? `${firstDateLabel} → ${lastDateLabel} (${years} yrs)`
        : `${firstDateLabel} → ${lastDateLabel}`;
  }

  return {
    tag,
    events: matching,
    spanLabel,
    firstDateLabel,
    lastDateLabel,
    coOccurringTags,
    childRegions,
  };
}

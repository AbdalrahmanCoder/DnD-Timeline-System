import React, { useMemo, useState } from 'react';
import {
  Crown,
  EyeOff,
  GitFork,
  HelpCircle,
  Link2,
  Route,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Tag, TimelineEvent, WorldProject } from '../types';
import {
  formatDateRange,
  formatTimeGap,
  formatWorldDate,
  getEraById,
  toEpochTick,
} from '../utils/calendar';
import { getVisibleTags } from '../utils/filtering';
import { FolderIcon } from './TagPill';

interface SwimlanesViewProps {
  world: WorldProject;
  events: TimelineEvent[];
  isPlayerView: boolean;
  onSelectEvent: (event: TimelineEvent) => void;
  onFocusTagStory: (tagId: string) => void;
}

interface PlacedSpanBar {
  event: TimelineEvent;
  startCol: number;
  endCol: number; // inclusive
  overlappingCount: number;
}

export const SwimlanesView: React.FC<SwimlanesViewProps> = ({
  world,
  events,
  isPlayerView,
  onSelectEvent,
  onFocusTagStory,
}) => {
  const trackFolders = useMemo(() => {
    const visible = world.folders.filter(
      (f) => !(isPlayerView && f.visibility === 'dm_secret')
    );
    const nonMajor = visible.filter((f) => !f.isSystemMajor);
    return nonMajor.length > 0 ? nonMajor : visible;
  }, [world.folders, isPlayerView]);

  const defaultFolderId =
    trackFolders.find((f) => f.semanticKind === 'region')?.id ??
    trackFolders[0]?.id ??
    '';

  const [selectedFolderId, setSelectedFolderId] = useState<string>(defaultFolderId);
  const activeFolderId = trackFolders.some((f) => f.id === selectedFolderId)
    ? selectedFolderId
    : defaultFolderId;

  const [pinMajorLane, setPinMajorLane] = useState(true);
  const [compact, setCompact] = useState(false);
  const [hoveredEventId, setHoveredEventId] = useState<string | null>(null);
  const [hideEmptyLanes, setHideEmptyLanes] = useState(true);

  const majorTagIds = useMemo(
    () =>
      new Set(
        world.tags
          .filter((t) => t.category === 'major' || t.isSystemMajor)
          .map((t) => t.id)
      ),
    [world.tags]
  );

  // Build compressed chronological columns (one column per distinct start tick)
  const columns = useMemo(() => {
    const cols: Array<{
      key: string;
      tick: number;
      eraAbbr: string;
      dateLabel: string;
      events: TimelineEvent[];
      gapFromPrev: string | null;
    }> = [];

    for (const ev of events) {
      const tick = toEpochTick(ev.startDate, world.calendar);
      const era = getEraById(world.calendar, ev.startDate.eraId);
      const dateLabel = formatWorldDate(ev.startDate, world.calendar, 'compact');
      const last = cols[cols.length - 1];

      if (last && Math.abs(last.tick - tick) < 0.001) {
        last.events.push(ev);
      } else {
        const gapFromPrev = last
          ? formatTimeGap(tick - last.tick, world.calendar)
          : null;
        cols.push({
          key: `${tick.toFixed(4)}-${cols.length}`,
          tick,
          eraAbbr: era.abbreviation,
          dateLabel,
          events: [ev],
          gapFromPrev,
        });
      }
    }
    return cols;
  }, [events, world.calendar]);

  // Identify multi-column spanning events so they stretch across all overlapped date columns
  const spanPlacementMap = useMemo(() => {
    const map = new Map<string, PlacedSpanBar>();
    if (columns.length === 0) return map;

    for (const ev of events) {
      if (!ev.endDate) continue;
      const startTick = toEpochTick(ev.startDate, world.calendar);
      const endTick = toEpochTick(ev.endDate, world.calendar);
      if (endTick <= startTick) continue;

      let startCol = columns.findIndex((c) => Math.abs(c.tick - startTick) < 0.001);
      if (startCol === -1) {
        startCol = columns.findIndex((c) => c.tick >= startTick);
      }
      if (startCol === -1) continue;

      let endCol = startCol;
      for (let i = startCol; i < columns.length; i++) {
        if (columns[i].tick <= endTick + 1e-6) {
          endCol = i;
        } else {
          break;
        }
      }

      if (endCol > startCol) {
        const overlappingCount = events.filter((other) => {
          if (other.id === ev.id) return false;
          const ot = toEpochTick(other.startDate, world.calendar);
          return ot >= startTick - 1e-6 && ot <= endTick + 1e-6;
        }).length;

        map.set(ev.id, {
          event: ev,
          startCol,
          endCol,
          overlappingCount,
        });
      }
    }
    return map;
  }, [events, columns, world.calendar]);

  // Build swimlane rows for the selected folder
  const { lanes, hiddenLaneCount } = useMemo(() => {
    const visibleTags = getVisibleTags(world, isPlayerView);
    const rawTags = visibleTags.filter((t) => t.folderId === activeFolderId);
    const idSet = new Set(rawTags.map((t) => t.id));

    const roots = rawTags
      .filter((r) => !r.parentTagId || !idSet.has(r.parentTagId))
      .sort((a, b) => a.name.localeCompare(b.name));

    const ordered: Array<{ tag: Tag; depth: number }> = [];
    const visited = new Set<string>();
    const pushRecursive = (t: Tag, depth: number) => {
      if (visited.has(t.id)) return;
      visited.add(t.id);
      ordered.push({ tag: t, depth });
      const children = rawTags
        .filter((c) => c.parentTagId === t.id)
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const child of children) pushRecursive(child, depth + 1);
    };
    for (const r of roots) pushRecursive(r, 0);
    for (const t of rawTags) pushRecursive(t, 0);

    const mapped = ordered.map(({ tag, depth }) => {
      const matchingEvents = events.filter((ev) => ev.tagIds.includes(tag.id));
      return {
        tag,
        depth,
        eventIds: new Set(matchingEvents.map((e) => e.id)),
        count: matchingEvents.length,
      };
    });

    const active = mapped.filter((l) => l.count > 0);
    return {
      lanes: hideEmptyLanes ? active : mapped,
      hiddenLaneCount: mapped.length - active.length,
    };
  }, [world, isPlayerView, activeFolderId, events, hideEmptyLanes]);

  const majorEventIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of events) {
      if (ev.tagIds.some((tid) => majorTagIds.has(tid))) ids.add(ev.id);
    }
    return ids;
  }, [events, majorTagIds]);

  const eventLaneCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of events) {
      let c = 0;
      if (pinMajorLane && majorEventIds.has(ev.id)) c++;
      for (const lane of lanes) {
        if (lane.eventIds.has(ev.id)) c++;
      }
      counts.set(ev.id, c);
    }
    return counts;
  }, [events, lanes, pinMajorLane, majorEventIds]);

  const unassignedEvents = useMemo(
    () => events.filter((ev) => (eventLaneCounts.get(ev.id) ?? 0) === 0),
    [events, eventLaneCounts]
  );

  const colWidth = compact ? 156 : 215;

  const renderLaneTrackArea = (
    laneKey: string,
    laneEventIds: Set<string>,
    accentColor: string,
    isMasterLane: boolean
  ) => {
    const laneSpans = events
      .filter((ev) => laneEventIds.has(ev.id) && spanPlacementMap.has(ev.id))
      .map((ev) => spanPlacementMap.get(ev.id)!);

    return (
      <div
        className={`relative border-b ${
          isMasterLane ? 'bg-[#14130f]/80 border-[#25221a]' : 'border-[#1a2130]'
        }`}
        style={{ gridColumn: `2 / span ${columns.length}` }}
      >
        {/* Multi-column Spanning Event Bars stretching across overlapped dates */}
        {laneSpans.length > 0 && (
          <div
            className="grid gap-y-1.5 pt-2 pb-1 px-0"
            style={{
              gridTemplateColumns: `repeat(${columns.length}, ${colWidth}px)`,
            }}
          >
            {laneSpans.map((span) => {
              const ev = span.event;
              const isHovered = hoveredEventId === ev.id;
              const sharedCount = eventLaneCounts.get(ev.id) ?? 1;
              return (
                <div
                  key={`${laneKey}-span-${ev.id}`}
                  style={{
                    gridColumn: `${span.startCol + 1} / ${span.endCol + 2}`,
                  }}
                  className="px-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    onMouseEnter={() => setHoveredEventId(ev.id)}
                    onMouseLeave={() => setHoveredEventId(null)}
                    style={{
                      borderColor: isHovered ? '#f7dca0' : `${accentColor}88`,
                      background: isMasterLane
                        ? `linear-gradient(90deg, rgba(212,168,83,0.28), rgba(212,168,83,0.14))`
                        : `linear-gradient(90deg, ${accentColor}30, ${accentColor}16)`,
                      boxShadow: isHovered ? `0 0 18px ${accentColor}55` : undefined,
                    }}
                    className="w-full text-left rounded-lg border px-3 py-1.5 flex items-center justify-between gap-3 transition-all cursor-pointer hover:brightness-115"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: accentColor }}
                      />
                      <span className="text-xs font-semibold text-[#fdf5e0] truncate">
                        {ev.title}
                      </span>
                      <span className="font-mono-num text-[10px] text-[#cfd7e8] opacity-85 shrink-0">
                        {formatDateRange(ev.startDate, ev.endDate, world.calendar, 'compact')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[10px]">
                      {span.overlappingCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-black/30 text-[#93ddfd] font-mono-num">
                          {span.overlappingCount} overlapping
                        </span>
                      )}
                      {sharedCount > 1 && (
                        <span className="inline-flex items-center gap-0.5 text-[#f3d48c] font-mono-num">
                          <Link2 className="w-2.5 h-2.5" />
                          {sharedCount}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Standard Point / Single-Column Event Cells */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${columns.length}, ${colWidth}px)`,
          }}
        >
          {columns.map((col) => {
            const cellEvents = col.events.filter(
              (e) => laneEventIds.has(e.id) && !spanPlacementMap.has(e.id)
            );
            return (
              <div
                key={`${laneKey}-${col.key}`}
                className={`border-r p-2 flex flex-col gap-1.5 justify-center relative ${
                  isMasterLane ? 'border-[#25221a]' : 'border-[#1a2130]'
                } ${laneSpans.length > 0 ? 'min-h-[54px]' : 'min-h-[72px]'}`}
              >
                {!isMasterLane && (
                  <div
                    className="absolute left-0 right-0 top-1/2 h-[1px] pointer-events-none opacity-20"
                    style={{ backgroundColor: accentColor }}
                  />
                )}

                {cellEvents.map((ev) => {
                  const sharedCount = eventLaneCounts.get(ev.id) ?? 1;
                  const isHovered = hoveredEventId === ev.id;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onSelectEvent(ev)}
                      onMouseEnter={() => setHoveredEventId(ev.id)}
                      onMouseLeave={() => setHoveredEventId(null)}
                      style={{
                        borderColor: isHovered
                          ? '#f3d48c'
                          : isMasterLane
                            ? 'rgba(212,168,83,0.45)'
                            : `${accentColor}66`,
                        backgroundColor: isHovered
                          ? isMasterLane
                            ? 'rgba(212,168,83,0.25)'
                            : `${accentColor}30`
                          : isMasterLane
                            ? '#211d14'
                            : '#151c2a',
                        boxShadow: isHovered ? `0 0 18px ${accentColor}55` : undefined,
                      }}
                      className={`relative z-1 text-left rounded-lg border px-2.5 py-1.5 transition-all cursor-pointer ${
                        isHovered ? 'scale-[1.03]' : 'hover:brightness-115'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-[11px] font-medium text-[#f1ebdc] leading-tight line-clamp-2">
                          {ev.title}
                        </span>
                        {ev.visibility === 'dm_secret' && !isPlayerView && (
                          <EyeOff className="w-3 h-3 text-[#c084fc] shrink-0 mt-0.5" />
                        )}
                        {ev.visibility === 'myth' && (
                          <HelpCircle className="w-3 h-3 text-[#fbbf24] shrink-0 mt-0.5" />
                        )}
                      </div>

                      {!compact && (
                        <div className="flex items-center justify-between gap-1 mt-1 text-[10px] text-[#909cb3]">
                          <span className="truncate">
                            {ev.endDate ? 'Short Span' : ev.subtitle ?? ev.locationNote ?? ''}
                          </span>
                          {sharedCount > 1 && (
                            <span
                              className="inline-flex items-center gap-0.5 font-mono-num shrink-0"
                              style={{ color: isHovered ? '#f7dca0' : accentColor }}
                              title={`Appears across ${sharedCount} parallel tracks`}
                            >
                              <Link2 className="w-2.5 h-2.5" />
                              {sharedCount}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Swimlanes Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232c40] bg-[#121722] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8c97ad] mr-1">
            Parallel Tracks Folder:
          </span>
          <div className="inline-flex flex-wrap rounded-lg bg-[#0b0f17] p-0.5 border border-[#242d40]">
            {trackFolders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFolderId(folder.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  activeFolderId === folder.id
                    ? 'bg-[#d4a853]/22 text-[#f8e5b8]'
                    : 'text-[#8c97ad] hover:text-[#e8e3d5]'
                }`}
              >
                <FolderIcon
                  icon={folder.icon}
                  iconImageUrl={folder.iconImageUrl}
                  className="w-3.5 h-3.5"
                  style={{ color: folder.color }}
                />
                {folder.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPinMajorLane((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
              pinMajorLane
                ? 'bg-[#d4a853]/18 border-[#d4a853]/50 text-[#f5d996]'
                : 'bg-[#171d2a] border-[#273147] text-[#8c97ad]'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            Master Track
          </button>

          <button
            type="button"
            onClick={() => setHideEmptyLanes((v) => !v)}
            title="Hide rows that have 0 events under your current filter"
            className={`px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
              hideEmptyLanes
                ? 'bg-[#1d2536] border-[#384666] text-[#dfe5f2]'
                : 'bg-[#171d2a] border-[#273147] text-[#8c97ad]'
            }`}
          >
            Hide Empty Lanes{hiddenLaneCount > 0 ? ` (${hiddenLaneCount})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#273147] bg-[#171d2a] hover:bg-[#1e2638] text-xs text-[#cfd7e8] cursor-pointer"
            title="Toggle timeline column zoom"
          >
            {compact ? <ZoomIn className="w-3.5 h-3.5" /> : <ZoomOut className="w-3.5 h-3.5" />}
            {compact ? 'Expand' : 'Compact'}
          </button>
        </div>
      </div>

      {/* Helper note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8894ab] px-1">
        <span className="inline-flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-[#d4a853]" />
          Multi-year spans stretch horizontally over overlapping events. Hover shared events to highlight cross-lane intersections.
        </span>
        <span className="font-mono-num text-[11px]">
          {columns.length} time stops · {lanes.length + (pinMajorLane ? 1 : 0)} tracks
        </span>
      </div>

      {columns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2b3449] p-12 text-center text-sm text-[#8c97ad]">
          No events match your current filters.
        </div>
      ) : (
        <div className="rounded-xl border border-[#232c40] bg-[#0e121b] overflow-x-auto shadow-xl">
          <div
            className="min-w-max"
            style={{
              display: 'grid',
              gridTemplateColumns: `216px repeat(${columns.length}, ${colWidth}px)`,
            }}
          >
            {/* Sticky Top-Left Corner Header */}
            <div className="sticky left-0 z-20 bg-[#131825] border-b border-r border-[#242d40] px-4 py-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#9ea8bc]">
              <GitFork className="w-3.5 h-3.5 text-[#d4a853]" />
              <span>Track / Chronology</span>
            </div>

            {/* Date Ruler Columns */}
            {columns.map((col) => (
              <div
                key={col.key}
                className="relative bg-[#131825] border-b border-r border-[#1f2738] px-3 py-2.5 flex flex-col justify-center"
              >
                {col.gapFromPrev && (
                  <span
                    className="absolute -left-[1px] top-0 bottom-0 w-[3px] bg-gradient-to-b from-[#d4a853]/70 via-transparent to-[#d4a853]/40"
                    title={`Time gap: ${col.gapFromPrev}`}
                  />
                )}
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-xs font-bold text-[#f3d48c]">
                    {col.dateLabel}
                  </span>
                  <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-[#1e2638] text-[#98a4bc]">
                    {col.eraAbbr}
                  </span>
                </div>
                {col.gapFromPrev && (
                  <span className="text-[10px] text-[#7b89a6] font-mono-num truncate mt-0.5">
                    ⋯ {col.gapFromPrev}
                  </span>
                )}
              </div>
            ))}

            {/* Master World Lore Pinned Lane */}
            {pinMajorLane && (
              <>
                <div className="sticky left-0 z-10 bg-[#1a1711] border-b border-r border-[#3a311e] px-4 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f5d996]">
                      <Crown className="w-3.5 h-3.5 text-[#d4a853] shrink-0" />
                      <span className="truncate">Master World Lore</span>
                    </div>
                    <span className="text-[10px] text-[#a69265]">Pinned · Major Events</span>
                  </div>
                  <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-[#d4a853]/15 text-[#f0cc7a]">
                    {majorEventIds.size}
                  </span>
                </div>

                {renderLaneTrackArea('major', majorEventIds, '#d4a853', true)}
              </>
            )}

            {/* Dynamic Regional / Character / Faction Lanes */}
            {lanes.map(({ tag, depth, eventIds, count }) => (
              <React.Fragment key={tag.id}>
                <div className="sticky left-0 z-10 bg-[#121722] border-b border-r border-[#21293b] px-4 py-3 flex items-center justify-between gap-2 group">
                  <div className="min-w-0" style={{ paddingLeft: `${depth * 12}px` }}>
                    <div className="flex items-center gap-2">
                      {depth > 0 && <span className="text-[#56637d] text-xs -ml-2">↳</span>}
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="text-xs font-semibold text-[#ece6d8] truncate">
                        {tag.name}
                      </span>
                    </div>
                    {!compact && tag.description && (
                      <p className="text-[10px] text-[#7c879d] truncate mt-0.5">
                        {tag.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onFocusTagStory(tag.id)}
                      title={`Follow ${tag.name}'s story arc`}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[#222c42] text-[#8c97ad] hover:text-[#d4a853] transition-all cursor-pointer"
                    >
                      <Route className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono-num text-[11px] text-[#7c879d] min-w-[18px] text-right">
                      {count}
                    </span>
                  </div>
                </div>

                {renderLaneTrackArea(tag.id, eventIds, tag.color, false)}
              </React.Fragment>
            ))}

            {/* Unassigned Events Catch-all Track if needed */}
            {unassignedEvents.length > 0 && (
              <>
                <div className="sticky left-0 z-10 bg-[#10141e] border-r border-[#21293b] px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-[#7c879d] italic">Other / Untagged</span>
                  <span className="font-mono-num text-[11px] text-[#7c879d]">
                    {unassignedEvents.length}
                  </span>
                </div>
                {renderLaneTrackArea(
                  'other',
                  new Set(unassignedEvents.map((e) => e.id)),
                  '#64748b',
                  false
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

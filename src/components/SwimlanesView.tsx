import React, { useMemo, useState } from 'react';
import {
  Crown,
  EyeOff,
  GitFork,
  HelpCircle,
  Link2,
  MapPin,
  Route,
  Shield,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SwimlaneGroupBy, Tag, TimelineEvent, WorldProject } from '../types';
import {
  formatTimeGap,
  formatWorldDate,
  getEraById,
  toEpochTick,
} from '../utils/calendar';

interface SwimlanesViewProps {
  world: WorldProject;
  events: TimelineEvent[];
  isPlayerView: boolean;
  onSelectEvent: (event: TimelineEvent) => void;
  onFocusTagStory: (tagId: string) => void;
}

export const SwimlanesView: React.FC<SwimlanesViewProps> = ({
  world,
  events,
  isPlayerView,
  onSelectEvent,
  onFocusTagStory,
}) => {
  const [groupBy, setGroupBy] = useState<SwimlaneGroupBy>('region');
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

  // Build compressed chronological columns (one column per distinct event tick)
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

  // Build swimlane rows
  const lanes = useMemo(() => {
    const rawTags = world.tags.filter((t) => t.category === groupBy);

    // Order regions with children beneath parents
    let ordered: Tag[];
    if (groupBy === 'region') {
      const roots = rawTags
        .filter((r) => !r.parentTagId || !rawTags.some((p) => p.id === r.parentTagId))
        .sort((a, b) => a.name.localeCompare(b.name));
      ordered = [];
      for (const root of roots) {
        ordered.push(root);
        ordered.push(
          ...rawTags
            .filter((r) => r.parentTagId === root.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      }
    } else {
      ordered = [...rawTags].sort((a, b) => a.name.localeCompare(b.name));
    }

    const mapped = ordered.map((tag) => {
      const directSet = new Set([tag.id]);
      const matchingEvents = events.filter((ev) =>
        ev.tagIds.some((tid) => directSet.has(tid))
      );
      return {
        tag,
        eventIds: new Set(matchingEvents.map((e) => e.id)),
        count: matchingEvents.length,
        isChild: Boolean(tag.parentTagId),
      };
    });

    return hideEmptyLanes ? mapped.filter((l) => l.count > 0) : mapped;
  }, [world.tags, groupBy, events, hideEmptyLanes]);

  // Major pinned lane event ids
  const majorEventIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of events) {
      if (ev.tagIds.some((tid) => majorTagIds.has(tid))) ids.add(ev.id);
    }
    return ids;
  }, [events, majorTagIds]);

  // Count how many visible lanes each event appears in (for cross-lane indicator)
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

  // Also check if any events match none of the visible lanes
  const unassignedEvents = useMemo(() => {
    return events.filter((ev) => (eventLaneCounts.get(ev.id) ?? 0) === 0);
  }, [events, eventLaneCounts]);

  const colWidth = compact ? 156 : 215;

  return (
    <div className="space-y-4">
      {/* Swimlanes Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232c40] bg-[#121722] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8c97ad] mr-1">
            Parallel Tracks By:
          </span>
          <div className="inline-flex rounded-lg bg-[#0b0f17] p-0.5 border border-[#242d40]">
            {(
              [
                { id: 'region', label: 'Regions & Nations', icon: MapPin },
                { id: 'character', label: 'Characters', icon: User },
                { id: 'faction', label: 'Factions', icon: Shield },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setGroupBy(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  groupBy === id
                    ? 'bg-[#d4a853]/22 text-[#f8e5b8]'
                    : 'text-[#8c97ad] hover:text-[#e8e3d5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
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
            className={`px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
              hideEmptyLanes
                ? 'bg-[#1d2536] border-[#384666] text-[#dfe5f2]'
                : 'bg-[#171d2a] border-[#273147] text-[#8c97ad]'
            }`}
          >
            Active Lanes Only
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

      {/* Hover helper note */}
      <div className="flex items-center justify-between text-xs text-[#8894ab] px-1">
        <span className="inline-flex items-center gap-1.5">
          <Link2 className="w-3.5 h-3.5 text-[#d4a853]" />
          Hover an event appearing in multiple tracks (e.g. a battle between Florence &amp; Rosenmark) to highlight cross-lane intersections.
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

                {columns.map((col) => {
                  const cellEvents = col.events.filter((e) => majorEventIds.has(e.id));
                  return (
                    <div
                      key={`major-${col.key}`}
                      className="bg-[#14130f]/80 border-b border-r border-[#25221a] p-2 flex flex-col gap-1.5 justify-center min-h-[76px]"
                    >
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
                            className={`text-left rounded-lg border px-2.5 py-1.5 transition-all cursor-pointer ${
                              isHovered
                                ? 'bg-[#d4a853]/25 border-[#f3d48c] shadow-[0_0_16px_rgba(212,168,83,0.4)] scale-[1.02]'
                                : 'bg-[#211d14] border-[#d4a853]/45 hover:border-[#d4a853]'
                            }`}
                          >
                            <div className="text-[11px] font-semibold text-[#fdf2d6] leading-tight line-clamp-2">
                              {ev.title}
                            </div>
                            <div className="flex items-center justify-between mt-1 text-[10px] text-[#cbb686]">
                              <span>{ev.endDate ? 'Span Arc' : ev.subtitle ?? 'Major'}</span>
                              {sharedCount > 1 && (
                                <span className="inline-flex items-center gap-0.5 text-[#f3d48c]">
                                  <Link2 className="w-2.5 h-2.5" />
                                  {sharedCount}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </>
            )}

            {/* Dynamic Regional / Character / Faction Lanes */}
            {lanes.map(({ tag, eventIds, count, isChild }) => (
              <React.Fragment key={tag.id}>
                <div className="sticky left-0 z-10 bg-[#121722] border-b border-r border-[#21293b] px-4 py-3 flex items-center justify-between gap-2 group">
                  <div className={`min-w-0 ${isChild ? 'pl-3' : ''}`}>
                    <div className="flex items-center gap-2">
                      {isChild && <span className="text-[#56637d] text-xs -ml-2">↳</span>}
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

                {columns.map((col) => {
                  const cellEvents = col.events.filter((e) => eventIds.has(e.id));
                  return (
                    <div
                      key={`${tag.id}-${col.key}`}
                      className="border-b border-r border-[#1a2130] p-2 flex flex-col gap-1.5 justify-center min-h-[72px] relative"
                    >
                      {/* Subtle track guide line */}
                      <div
                        className="absolute left-0 right-0 top-1/2 h-[1px] pointer-events-none opacity-20"
                        style={{ backgroundColor: tag.color }}
                      />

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
                              borderColor: isHovered ? '#f3d48c' : `${tag.color}66`,
                              backgroundColor: isHovered ? `${tag.color}30` : '#151c2a',
                              boxShadow: isHovered
                                ? `0 0 18px ${tag.color}55`
                                : undefined,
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
                                  {ev.subtitle ?? ev.locationNote ?? ''}
                                </span>
                                {sharedCount > 1 && (
                                  <span
                                    className="inline-flex items-center gap-0.5 font-mono-num shrink-0"
                                    style={{ color: isHovered ? '#f7dca0' : tag.color }}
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
                {columns.map((col) => {
                  const cellEvents = col.events.filter(
                    (e) => (eventLaneCounts.get(e.id) ?? 0) === 0
                  );
                  return (
                    <div
                      key={`other-${col.key}`}
                      className="border-r border-[#1a2130] p-2 flex flex-col gap-1.5 justify-center min-h-[64px]"
                    >
                      {cellEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="text-left rounded-lg border border-[#2a3348] bg-[#141925] px-2.5 py-1.5 text-[11px] text-[#d5dce8] hover:border-[#4b5b7d] cursor-pointer"
                        >
                          {ev.title}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

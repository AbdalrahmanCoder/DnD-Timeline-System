import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Crown,
  EyeOff,
  Folder,
  GitBranch,
  HelpCircle,
  Layers,
  List,
  Lock,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { Tag, TimelineEvent, WorldProject } from '../types';
import {
  formatDateRange,
  formatTimeGap,
  formatWorldDate,
  getEraById,
  toEpochTick,
} from '../utils/calendar';
import { getEffectiveSummary } from '../utils/filtering';
import { buildNestedEventTree, type NestedEventNode } from '../utils/nesting';
import { TagPill } from './TagPill';

interface ChronicleViewProps {
  world: WorldProject;
  events: TimelineEvent[];
  selectedTagIds: string[];
  focusedTag: Tag | null;
  isPlayerView: boolean;
  canCreateEvents: boolean;
  onSelectEvent: (event: TimelineEvent) => void;
  onToggleTag: (tagId: string) => void;
  onCreateEvent: () => void;
  onJumpToEvent: (eventId: string) => void;
}

export const ChronicleView: React.FC<ChronicleViewProps> = ({
  world,
  events,
  selectedTagIds,
  focusedTag,
  isPlayerView,
  canCreateEvents,
  onSelectEvent,
  onToggleTag,
  onCreateEvent,
  onJumpToEvent,
}) => {
  const [nestOverlaps, setNestOverlaps] = useState(true);
  const [collapsedSpans, setCollapsedSpans] = useState<Record<string, boolean>>({});

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);
  const eventMap = useMemo(() => new Map(world.events.map((e) => [e.id, e])), [world.events]);
  const folderMap = useMemo(
    () => new Map(world.folders.map((f) => [f.id, f])),
    [world.folders]
  );
  const majorTagIds = useMemo(
    () =>
      new Set(
        world.tags
          .filter((t) => t.category === 'major' || t.isSystemMajor)
          .map((t) => t.id)
      ),
    [world.tags]
  );

  // Build chronological step numbers across all visible events for Character Arc mode
  const stepIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    events.forEach((ev, idx) => map.set(ev.id, idx + 1));
    return map;
  }, [events]);

  const rootNodes = useMemo<NestedEventNode[]>(() => {
    if (!nestOverlaps) {
      return events.map((event) => {
        const startTick = toEpochTick(event.startDate, world.calendar);
        const endTick = event.endDate
          ? Math.max(startTick, toEpochTick(event.endDate, world.calendar))
          : startTick;
        return {
          event,
          startTick,
          endTick,
          durationTicks: Math.max(0, endTick - startTick),
          children: [],
        };
      });
    }
    return buildNestedEventTree(events, world.calendar);
  }, [events, world.calendar, nestOverlaps]);

  const nestedOverlapCount = useMemo(() => {
    const countChildren = (nodes: NestedEventNode[]): number =>
      nodes.reduce((sum, n) => sum + n.children.length + countChildren(n.children), 0);
    return nestOverlaps ? countChildren(rootNodes) : 0;
  }, [rootNodes, nestOverlaps]);

  const toggleCollapseSpan = (id: string) => {
    setCollapsedSpans((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (events.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#2b3449] bg-[#111622]/70 p-12 text-center max-w-xl mx-auto my-10">
        <Sparkles className="w-8 h-8 text-[#d4a853]/70 mx-auto mb-3" />
        <h3 className="font-display text-xl text-[#f3ede0] mb-1.5">
          No Chronological Entries Match
        </h3>
        <p className="text-sm text-[#8d98ae] mb-5">
          Try clearing or switching your tag filter logic from{' '}
          <span className="text-[#e8e3d5]">ALL (AND)</span> to{' '}
          <span className="text-[#e8e3d5]">ANY (OR)</span>, or chronicle a new event.
        </p>
        {canCreateEvents && (
          <button
            type="button"
            onClick={onCreateEvent}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Event
          </button>
        )}
      </div>
    );
  }

  const renderEventNode = (node: NestedEventNode, depth: number): React.ReactNode => {
    const ev = node.event;
    const isMajor = ev.tagIds.some((id) => majorTagIds.has(id));
    const isSpan = Boolean(ev.endDate);
    const hasNested = node.children.length > 0;
    const isCollapsed = Boolean(collapsedSpans[ev.id]);

    const parentEv = ev.parentEventId ? eventMap.get(ev.parentEventId) : undefined;
    const visibleParent =
      parentEv && !(isPlayerView && parentEv.visibility === 'dm_secret')
        ? parentEv
        : undefined;

    const { text: displaySummary, isMythVersion } = getEffectiveSummary(ev, isPlayerView);

    const eventTags = ev.tagIds
      .map((id) => tagMap.get(id))
      .filter((t): t is Tag => Boolean(t));

    const dateLabel = formatDateRange(
      ev.startDate,
      ev.endDate,
      world.calendar,
      'standard'
    );

    const primaryRegion = eventTags.find((t) => t.category === 'region');
    const accentColor = focusedTag
      ? focusedTag.color
      : isMajor
        ? '#d4a853'
        : isSpan
          ? '#38bdf8'
          : primaryRegion?.color ?? '#64748b';

    const stepNum = stepIndexMap.get(ev.id) ?? 1;
    const isNestedInsideSpan = depth > 0;

    return (
      <div
        key={ev.id}
        id={`chronicle-event-${ev.id}`}
        className={`relative group ${isNestedInsideSpan ? '' : 'pl-14'}`}
      >
        {/* Outer Chronicle Spine Node (for top-level events only) */}
        {!isNestedInsideSpan && (
          <div
            className={`absolute flex items-center justify-center rounded-full transition-transform group-hover:scale-110 ${
              focusedTag
                ? 'w-6 h-6 left-[12px] top-[14px] text-[10px] font-mono-num font-bold text-[#0b0e14]'
                : isMajor
                  ? 'w-5 h-5 left-[14px] top-[16px] bg-[#1a160c] border-2 border-[#d4a853]'
                  : 'w-4 h-4 left-[16px] top-[18px] bg-[#131824] border-2'
            }`}
            style={{
              backgroundColor: focusedTag ? focusedTag.color : undefined,
              borderColor: focusedTag ? '#0b0e14' : accentColor,
              boxShadow: isMajor || focusedTag ? `0 0 12px ${accentColor}55` : undefined,
            }}
          >
            {focusedTag ? (
              stepNum
            ) : isMajor ? (
              <Crown className="w-2.5 h-2.5 text-[#d4a853]" />
            ) : null}
          </div>
        )}

        {/* Card Wrapper (turns into a bracketed container when it has nested overlapping events!) */}
        <div
          className={`rounded-xl border transition-all overflow-hidden ${
            ev.visibility === 'dm_secret'
              ? 'bg-[#1a1520] border-[#6b3a5b]/70 hover:border-[#a855f7]/70'
              : hasNested
                ? isMajor
                  ? 'bg-gradient-to-b from-[#1d1b16] via-[#131824] to-[#101520] border-[#d4a853]/55 shadow-[0_10px_32px_-14px_rgba(212,168,83,0.32)]'
                  : 'bg-[#121826] border-[#38bdf8]/45 shadow-[0_8px_28px_-14px_rgba(56,189,248,0.28)]'
                : isMajor
                  ? 'bg-gradient-to-br from-[#1b1a18] via-[#151a25] to-[#121722] border-[#d4a853]/45 hover:border-[#d4a853]/80'
                  : isNestedInsideSpan
                    ? 'bg-[#141a28]/95 border-[#263147] hover:border-[#42557c]'
                    : 'bg-[#131824]/95 border-[#232c40] hover:border-[#3c4c6e] hover:bg-[#161c2a]'
          }`}
        >
          {/* Main Event Surface */}
          <article
            onClick={() => onSelectEvent(ev)}
            className="p-4 sm:p-5 cursor-pointer relative"
          >
            {/* Top metadata row */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2">
                {isNestedInsideSpan && focusedTag && (
                  <span
                    className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-mono-num font-bold text-[#0b0e14]"
                    style={{ backgroundColor: focusedTag.color }}
                  >
                    {stepNum}
                  </span>
                )}

                <span
                  className={`font-mono-num text-xs font-semibold px-2 py-0.5 rounded-md border ${
                    isMajor
                      ? 'bg-[#d4a853]/18 text-[#f7dca0] border-[#d4a853]/40'
                      : isSpan
                        ? 'bg-[#38bdf8]/15 text-[#93ddfd] border-[#38bdf8]/35'
                        : 'bg-[#1b2232] text-[#cfd7e8] border-[#2c374f]'
                  }`}
                >
                  {dateLabel}
                </span>

                {isMajor && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#d4a853]/20 text-[#f3ce7b]">
                    <Crown className="w-3 h-3" />
                    Master Event
                  </span>
                )}

                {isSpan && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#38bdf8]/15 text-[#7dd3fc] border border-[#38bdf8]/30">
                    Time Span
                  </span>
                )}

                {isNestedInsideSpan && node.nestedReason === 'overlap' && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#22d3ee]/12 text-[#67e8f9] border border-[#22d3ee]/30">
                    Overlaps Span
                  </span>
                )}

                {node.extendsBeyondParent && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#fb923c]/18 text-[#fdba74] border border-[#fb923c]/40">
                    Extends Past End
                  </span>
                )}

                {ev.visibility === 'dm_secret' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#a855f7]/20 text-[#d8b4fe] border border-[#a855f7]/45">
                    <EyeOff className="w-3 h-3" />
                    DM Secret
                  </span>
                )}

                {ev.visibility === 'myth' && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#f59e0b]/18 text-[#fcd34d] border border-[#f59e0b]/40">
                    <HelpCircle className="w-3 h-3" />
                    {isMythVersion ? 'Official Record / Rumor' : 'Myth vs. Truth'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8f9ab0]">
                {ev.folderId && folderMap.get(ev.folderId) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#192131] border border-[#29354d] text-[#c7d1e3]">
                    <Folder
                      className="w-3 h-3"
                      style={{ color: folderMap.get(ev.folderId)!.color }}
                    />
                    {folderMap.get(ev.folderId)!.name}
                  </span>
                )}
                {ev.locationNote && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#7a869e]" />
                    {ev.locationNote}
                  </span>
                )}
              </div>
            </div>

            {/* Event Illustration / Uploaded Image */}
            {ev.imageUrl && (
              <figure className="mb-3 rounded-lg overflow-hidden border border-[#263147] bg-[#0b0e15]">
                <img
                  src={ev.imageUrl}
                  alt={ev.imageCaption || ev.title}
                  className="w-full max-h-56 object-cover"
                />
                {ev.imageCaption && (
                  <figcaption className="px-3 py-1.5 text-[11px] text-[#8f9bb2] italic border-t border-[#1e2638]">
                    {ev.imageCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {/* Title & Subtitle */}
            <div className="mb-2">
              <h4 className="font-display text-lg sm:text-[19px] text-[#f7f2e7] leading-snug hover:text-[#fde8b8] transition-colors">
                {ev.title}
              </h4>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                {ev.subtitle && (
                  <span className="text-xs text-[#9aa6bc] italic">{ev.subtitle}</span>
                )}
                {visibleParent && !isNestedInsideSpan && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onJumpToEvent(visibleParent.id);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#d4a853] hover:underline cursor-pointer"
                  >
                    <GitBranch className="w-3 h-3" />
                    Part of: {visibleParent.title}
                  </button>
                )}
              </div>
            </div>

            {/* Event Summary */}
            <p className="text-sm text-[#d2d8e4] leading-relaxed mb-3">
              {displaySummary}
            </p>

            {/* In DM View, if visibility === 'myth', also show Player-facing Myth */}
            {!isPlayerView && ev.visibility === 'myth' && ev.mythSummary && (
              <div className="mb-3 rounded-lg bg-[#201b12] border border-[#f59e0b]/30 px-3 py-2 text-xs text-[#f3dba3]">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-[#fbbf24] block mb-0.5">
                  Player-Facing Myth / Official Story:
                </span>
                {ev.mythSummary}
              </div>
            )}

            {/* DM Secret Notes */}
            {!isPlayerView && ev.dmNotes && (
              <div className="mb-3 rounded-lg bg-[#1b1526] border border-[#a855f7]/30 px-3 py-2 text-xs text-[#d6c2ee] flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-[#c084fc] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-[#c084fc] block mb-0.5">
                    DM Notes (Hidden in Player View)
                  </span>
                  {ev.dmNotes}
                </div>
              </div>
            )}

            {/* Proportional Span Track Bar showing where overlapping events occur inside this span */}
            {hasNested && ev.endDate && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="mb-3 rounded-lg bg-[#0d111a]/90 border border-[#253047] px-3 py-2.5"
              >
                <div className="flex items-center justify-between text-[10px] font-mono-num text-[#8f9cb5] mb-2">
                  <span>{formatWorldDate(ev.startDate, world.calendar, 'compact')}</span>
                  <span className="text-[#d4a853] uppercase tracking-wider font-sans font-semibold">
                    Span Timeline · {node.children.length}{' '}
                    {node.children.length === 1 ? 'overlapping event' : 'overlapping events'}
                  </span>
                  <span>{formatWorldDate(ev.endDate, world.calendar, 'compact')}</span>
                </div>
                <div className="relative h-3 rounded-full bg-[#1a2234] border border-[#2b3852]">
                  {/* Full span gradient fill */}
                  <div
                    className="absolute inset-y-0 left-0 right-0 rounded-full opacity-35"
                    style={{
                      background: `linear-gradient(90deg, ${accentColor}, #38bdf8)`,
                    }}
                  />
                  {/* Individual overlapping event pins / mini-bars */}
                  {node.children.map((child) => {
                    const leftPct = (child.relativeStart ?? 0) * 100;
                    const endPct = (child.relativeEnd ?? child.relativeStart ?? 0) * 100;
                    const widthPct = Math.max(2, endPct - leftPct);
                    const childIsSpan = Boolean(child.event.endDate && endPct - leftPct > 1.5);
                    const childColor =
                      tagMap.get(child.event.tagIds[0])?.color ?? '#f3d48c';

                    return (
                      <button
                        key={child.event.id}
                        type="button"
                        onClick={() => onJumpToEvent(child.event.id)}
                        title={`${child.event.title} (${formatDateRange(
                          child.event.startDate,
                          child.event.endDate,
                          world.calendar,
                          'compact'
                        )})`}
                        style={{
                          left: childIsSpan
                            ? `${Math.min(96, leftPct)}%`
                            : `calc(${Math.min(98, Math.max(2, leftPct))}% - 5px)`,
                          width: childIsSpan ? `${Math.min(100 - leftPct, widthPct)}%` : '10px',
                          backgroundColor: childColor,
                        }}
                        className={`absolute top-1/2 -translate-y-1/2 h-2.5 rounded-full ring-2 ring-[#0d111a] hover:scale-125 transition-transform cursor-pointer z-10`}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tag Pills */}
            {eventTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.06]">
                {eventTags.map((tag) => (
                  <TagPill
                    key={tag.id}
                    tag={tag}
                    active={selectedTagIds.includes(tag.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleTag(tag.id);
                    }}
                    title={`Click to filter by ${tag.name}`}
                  />
                ))}
              </div>
            )}
          </article>

          {/* Nested Overlapping Events Enclosure */}
          {hasNested && (
            <div className="border-t border-white/[0.08] bg-[#0c1018]/80 px-3 sm:px-4 py-3">
              <div className="flex items-center justify-between mb-2.5">
                <button
                  type="button"
                  onClick={() => toggleCollapseSpan(ev.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e6d5ad] hover:text-white cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4 text-[#d4a853]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#d4a853]" />
                  )}
                  <GitBranch className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>
                    During {ev.title} ({node.children.length}{' '}
                    {node.children.length === 1 ? 'event' : 'events'})
                  </span>
                </button>
                {ev.endDate && (
                  <span className="font-mono-num text-[10px] text-[#7c89a3]">
                    Through {formatWorldDate(ev.endDate, world.calendar, 'compact')}
                  </span>
                )}
              </div>

              {!isCollapsed && (
                <div
                  className="pl-4 sm:pl-5 ml-1.5 border-l-2 space-y-3 relative"
                  style={{ borderColor: `${accentColor}75` }}
                >
                  {node.children.map((child) => {
                    const pct =
                      typeof child.relativeStart === 'number'
                        ? Math.round(child.relativeStart * 100)
                        : null;
                    return (
                      <div key={child.event.id} className="relative">
                        {/* Branch tick into nested card */}
                        <span
                          className="absolute -left-[18px] sm:-left-[22px] top-5 w-4 sm:w-5 h-[2px]"
                          style={{ backgroundColor: `${accentColor}65` }}
                        />
                        <span
                          className="absolute -left-[22px] sm:-left-[26px] top-[17px] w-2.5 h-2.5 rounded-full border-2 border-[#0c1018]"
                          style={{ backgroundColor: accentColor }}
                        />
                        {pct !== null && (
                          <div className="text-[10px] font-mono-num text-[#7f8da8] mb-1 flex items-center gap-1.5">
                            <span>{pct}% into span</span>
                            {child.extendsBeyondParent && (
                              <span className="text-[#fb923c]">
                                · continues past {ev.title}
                              </span>
                            )}
                          </div>
                        )}
                        {renderEventNode(child, depth + 1)}
                      </div>
                    );
                  })}

                  {/* End-of-Span Closing Cap */}
                  {ev.endDate && (
                    <div className="pt-1 flex items-center gap-2 text-[11px] font-mono-num text-[#8b98b2]">
                      <span
                        className="w-2.5 h-2.5 rounded-sm -ml-[22px] sm:-ml-[26px] border border-[#0c1018]"
                        style={{ backgroundColor: accentColor }}
                      />
                      <span>
                        End of {ev.title}:{' '}
                        <strong className="text-[#dfd7c5]">
                          {formatWorldDate(ev.endDate, world.calendar, 'standard')}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  let lastEraId: string | null = null;
  let prevTick: number | null = null;

  return (
    <div className="relative max-w-4xl mx-auto pb-16">
      {/* Compact Nesting Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-1">
        <div className="inline-flex rounded-lg bg-[#111622] p-0.5 border border-[#232c40]">
          <button
            type="button"
            onClick={() => setNestOverlaps(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              nestOverlaps
                ? 'bg-[#d4a853]/22 text-[#f8e6bd]'
                : 'text-[#8c97ad] hover:text-[#e8e3d5]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Nest Overlapping Spans
            {nestedOverlapCount > 0 && (
              <span className="font-mono-num text-[10px] px-1.5 rounded-full bg-[#d4a853]/25 text-[#f7dca0]">
                {nestedOverlapCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setNestOverlaps(false)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              !nestOverlaps
                ? 'bg-[#d4a853]/22 text-[#f8e6bd]'
                : 'text-[#8c97ad] hover:text-[#e8e3d5]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Flat Timeline
          </button>
        </div>

        <span className="text-[11px] text-[#7c88a1]">
          {nestOverlaps
            ? 'Events occurring during multi-year spans are grouped inside them.'
            : 'All events shown sequentially along the main spine.'}
        </span>
      </div>

      {/* Main Vertical Chronicle Spine */}
      <div className="relative">
        <div
          className="absolute left-[23px] top-4 bottom-8 w-[2px]"
          style={{
            background: focusedTag
              ? `linear-gradient(to bottom, ${focusedTag.color}99, ${focusedTag.color}33)`
              : 'linear-gradient(to bottom, rgba(212,168,83,0.5), rgba(55,68,97,0.35))',
          }}
        />

        <div className="space-y-4">
          {rootNodes.map((node) => {
            const ev = node.event;
            const era = getEraById(world.calendar, ev.startDate.eraId);
            const showEraHeader = era.id !== lastEraId;
            const currentTick = node.startTick;
            const gapLabel =
              prevTick !== null
                ? formatTimeGap(currentTick - prevTick, world.calendar)
                : null;

            lastEraId = era.id;
            prevTick = node.endTick;

            return (
              <React.Fragment key={ev.id}>
                {/* Compressed Non-Linear Time Gap Marker */}
                {gapLabel && (
                  <div className="relative pl-14 py-1 flex items-center gap-3">
                    <div className="absolute left-[18px] w-3 h-3 rounded-full bg-[#0b0e14] border border-dashed border-[#4c5a78] flex items-center justify-center">
                      <span className="w-1 h-1 rounded-full bg-[#687899]" />
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono-num text-[#74829e]">
                      <span className="h-px w-6 border-t border-dashed border-[#344059]" />
                      <Clock className="w-3 h-3 opacity-70" />
                      <span>{gapLabel}</span>
                      <span className="h-px w-12 border-t border-dashed border-[#344059]" />
                    </div>
                  </div>
                )}

                {/* Era Section Divider */}
                {showEraHeader && (
                  <div className="relative pl-14 pt-4 pb-1">
                    <div className="absolute left-[14px] top-[20px] w-5 h-5 rounded-full bg-[#191f2e] border-2 border-[#d4a853] flex items-center justify-center shadow-[0_0_12px_rgba(212,168,83,0.35)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#d4a853]" />
                    </div>
                    <div className="flex flex-wrap items-baseline gap-2.5 border-b border-[#252e42] pb-2">
                      <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-[#d4a853]/15 text-[#f0cc7a] border border-[#d4a853]/35">
                        {era.abbreviation}
                      </span>
                      <h3 className="font-display text-lg text-[#f3ead6] tracking-wide">
                        {era.name}
                      </h3>
                      {era.description && (
                        <span className="text-xs text-[#7f8ba3]">{era.description}</span>
                      )}
                    </div>
                  </div>
                )}

                {renderEventNode(node, 0)}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};

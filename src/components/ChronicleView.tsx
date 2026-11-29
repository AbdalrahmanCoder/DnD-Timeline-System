import React, { useMemo } from 'react';
import {
  Clock,
  Crown,
  EyeOff,
  GitBranch,
  HelpCircle,
  Lock,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { Tag, TimelineEvent, WorldProject } from '../types';
import {
  formatDateRange,
  formatTimeGap,
  getEraById,
  toEpochTick,
} from '../utils/calendar';
import { getEffectiveSummary } from '../utils/filtering';
import { TagPill } from './TagPill';

interface ChronicleViewProps {
  world: WorldProject;
  events: TimelineEvent[];
  selectedTagIds: string[];
  focusedTag: Tag | null;
  isPlayerView: boolean;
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
  onSelectEvent,
  onToggleTag,
  onCreateEvent,
  onJumpToEvent,
}) => {
  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);
  const eventMap = useMemo(() => new Map(world.events.map((e) => [e.id, e])), [world.events]);
  const majorTagIds = useMemo(
    () =>
      new Set(
        world.tags
          .filter((t) => t.category === 'major' || t.isSystemMajor)
          .map((t) => t.id)
      ),
    [world.tags]
  );

  // Count child events for each parent event
  const childCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of world.events) {
      if (isPlayerView && ev.visibility === 'dm_secret') continue;
      if (ev.parentEventId) {
        map.set(ev.parentEventId, (map.get(ev.parentEventId) ?? 0) + 1);
      }
    }
    return map;
  }, [world.events, isPlayerView]);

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
        <button
          type="button"
          onClick={onCreateEvent}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add New Event
        </button>
      </div>
    );
  }

  let lastEraId: string | null = null;
  let prevTick: number | null = null;

  return (
    <div className="relative max-w-4xl mx-auto pb-16">
      {/* Vertical Chronicle Spine */}
      <div
        className="absolute left-[23px] top-4 bottom-8 w-[2px]"
        style={{
          background: focusedTag
            ? `linear-gradient(to bottom, ${focusedTag.color}99, ${focusedTag.color}33)`
            : 'linear-gradient(to bottom, rgba(212,168,83,0.5), rgba(55,68,97,0.35))',
        }}
      />

      <div className="space-y-4">
        {events.map((ev, index) => {
          const era = getEraById(world.calendar, ev.startDate.eraId);
          const showEraHeader = era.id !== lastEraId;
          const currentTick = toEpochTick(ev.startDate, world.calendar);
          const gapLabel =
            prevTick !== null && !showEraHeader
              ? formatTimeGap(currentTick - prevTick, world.calendar)
              : prevTick !== null && showEraHeader && currentTick - prevTick > 5
                ? formatTimeGap(currentTick - prevTick, world.calendar)
                : null;

          lastEraId = era.id;
          prevTick = currentTick;

          const isMajor = ev.tagIds.some((id) => majorTagIds.has(id));
          const isSpan = Boolean(ev.endDate);
          const parentEv = ev.parentEventId ? eventMap.get(ev.parentEventId) : undefined;
          const visibleParent =
            parentEv && !(isPlayerView && parentEv.visibility === 'dm_secret')
              ? parentEv
              : undefined;
          const childCount = childCountMap.get(ev.id) ?? 0;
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
          const spineColor = focusedTag
            ? focusedTag.color
            : isMajor
              ? '#d4a853'
              : primaryRegion?.color ?? '#64748b';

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

              {/* Timeline Event Card */}
              <div
                id={`chronicle-event-${ev.id}`}
                className={`relative pl-14 group ${visibleParent && !isMajor ? 'ml-3' : ''}`}
              >
                {/* Branch horizontal connector for sub-events */}
                {visibleParent && !isMajor && (
                  <div className="absolute left-[12px] top-[25px] w-11 h-[2px] bg-[#313e59]" />
                )}

                {/* Spine Node / Arc Step Number */}
                <div
                  className={`absolute flex items-center justify-center rounded-full transition-transform group-hover:scale-110 ${
                    focusedTag
                      ? `w-6 h-6 top-[14px] text-[10px] font-mono-num font-bold text-[#0b0e14] ${
                          visibleParent && !isMajor ? 'left-[0px]' : 'left-[12px]'
                        }`
                      : isMajor
                        ? `w-5 h-5 top-[16px] bg-[#1a160c] border-2 border-[#d4a853] ${
                            visibleParent && !isMajor ? 'left-[2px]' : 'left-[14px]'
                          }`
                        : `w-4 h-4 top-[18px] bg-[#131824] border-2 ${
                            visibleParent && !isMajor ? 'left-[4px]' : 'left-[16px]'
                          }`
                  }`}
                  style={{
                    backgroundColor: focusedTag ? focusedTag.color : undefined,
                    borderColor: focusedTag ? '#0b0e14' : spineColor,
                    boxShadow: isMajor || focusedTag ? `0 0 12px ${spineColor}55` : undefined,
                  }}
                >
                  {focusedTag ? (
                    index + 1
                  ) : isMajor ? (
                    <Crown className="w-2.5 h-2.5 text-[#d4a853]" />
                  ) : null}
                </div>

                {/* Card Surface */}
                <article
                  onClick={() => onSelectEvent(ev)}
                  className={`rounded-xl border p-4 sm:p-5 transition-all cursor-pointer relative overflow-hidden ${
                    ev.visibility === 'dm_secret'
                      ? 'bg-[#1a1520] border-[#6b3a5b]/70 hover:border-[#a855f7]/70'
                      : isMajor
                        ? 'bg-gradient-to-br from-[#1b1a18] via-[#151a25] to-[#121722] border-[#d4a853]/45 hover:border-[#d4a853]/80 shadow-[0_6px_28px_-14px_rgba(212,168,83,0.3)]'
                        : 'bg-[#131824]/95 border-[#232c40] hover:border-[#3c4c6e] hover:bg-[#161c2a]'
                  }`}
                >
                  {/* Top metadata row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono-num text-xs font-semibold px-2 py-0.5 rounded-md border ${
                          isMajor
                            ? 'bg-[#d4a853]/18 text-[#f7dca0] border-[#d4a853]/40'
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

                    {ev.locationNote && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#8f9ab0]">
                        <MapPin className="w-3 h-3 text-[#7a869e]" />
                        {ev.locationNote}
                      </span>
                    )}
                  </div>

                  {/* Title & Subtitle */}
                  <div className="mb-2">
                    <h4 className="font-display text-lg sm:text-[19px] text-[#f7f2e7] leading-snug group-hover:text-[#fde8b8] transition-colors">
                      {ev.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                      {ev.subtitle && (
                        <span className="text-xs text-[#9aa6bc] italic">{ev.subtitle}</span>
                      )}
                      {visibleParent && (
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
                      {childCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#7dd3fc]">
                          <GitBranch className="w-3 h-3" />
                          {childCount} branched {childCount === 1 ? 'sub-event' : 'sub-events'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Event Summary */}
                  <p className="text-sm text-[#d2d8e4] leading-relaxed mb-3">
                    {displaySummary}
                  </p>

                  {/* In DM View, if visibility === 'myth', also show what Players believe */}
                  {!isPlayerView && ev.visibility === 'myth' && ev.mythSummary && (
                    <div className="mb-3 rounded-lg bg-[#201b12] border border-[#f59e0b]/30 px-3 py-2 text-xs text-[#f3dba3]">
                      <span className="font-semibold uppercase tracking-wider text-[10px] text-[#fbbf24] block mb-0.5">
                        Player-Facing Myth / Official Story:
                      </span>
                      {ev.mythSummary}
                    </div>
                  )}

                  {/* DM Secret Notes (never rendered in Player View) */}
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
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

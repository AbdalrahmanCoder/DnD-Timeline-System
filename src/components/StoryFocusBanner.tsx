import React from 'react';
import { CalendarRange, Pencil, Route, Share2, X } from 'lucide-react';
import { TAG_CATEGORY_META, type Tag } from '../types';
import type { TagStoryAnalytics } from '../utils/filtering';
import { CategoryIcon, TagPill } from './TagPill';

interface StoryFocusBannerProps {
  analytics: TagStoryAnalytics;
  selectedTagIds: string[];
  canEditTags: boolean;
  canExport: boolean;
  onToggleFilterTag: (tagId: string) => void;
  onEditTag: (tag: Tag) => void;
  onExportArc: () => void;
  onClearFocus: () => void;
}

export const StoryFocusBanner: React.FC<StoryFocusBannerProps> = ({
  analytics,
  selectedTagIds,
  canEditTags,
  canExport,
  onToggleFilterTag,
  onEditTag,
  onExportArc,
  onClearFocus,
}) => {
  const { tag, events, spanLabel, coOccurringTags, childRegions } = analytics;
  const meta = TAG_CATEGORY_META[tag.category];

  return (
    <div
      className="rounded-xl border p-4 sm:p-5 mb-6 relative overflow-hidden"
      style={{
        borderColor: `${tag.color}55`,
        background: `linear-gradient(135deg, ${tag.color}16 0%, #131824 55%, #111520 100%)`,
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4 max-w-2xl">
          {tag.imageUrl && (
            <img
              src={tag.imageUrl}
              alt={tag.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border-2 shrink-0 shadow-lg"
              style={{ borderColor: tag.color }}
            />
          )}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border"
                style={{
                  color: tag.color,
                  borderColor: `${tag.color}55`,
                  backgroundColor: `${tag.color}18`,
                }}
              >
                <CategoryIcon category={tag.category} className="w-3 h-3" />
                {meta.label} Story Arc
              </span>

              <span className="inline-flex items-center gap-1.5 text-xs text-[#b8c1d4] font-mono-num">
                <CalendarRange className="w-3.5 h-3.5 text-[#d4a853]" />
                {spanLabel}
              </span>

              <span className="inline-flex items-center gap-1 text-xs text-[#9ea8bc]">
                <Route className="w-3.5 h-3.5" style={{ color: tag.color }} />
                {events.length} {events.length === 1 ? 'recorded event' : 'recorded events'}
              </span>
            </div>

            <h2 className="font-display text-2xl text-[#f8f3e6] tracking-tight flex items-center gap-2.5">
              {!tag.imageUrl && (
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: tag.color, boxShadow: `0 0 12px ${tag.color}` }}
                />
              )}
              {tag.name}
            </h2>

            {tag.description && (
              <p className="text-sm text-[#c7cfde] leading-relaxed">{tag.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canExport && (
            <button
              type="button"
              onClick={onExportArc}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853]/20 hover:bg-[#d4a853]/30 border border-[#d4a853]/50 text-xs font-medium text-[#f8e6bd] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Export Arc
            </button>
          )}
          {canEditTags && (
            <button
              type="button"
              onClick={() => onEditTag(tag)}
              className="p-1.5 rounded-lg bg-[#1a2233] hover:bg-[#232d42] border border-[#2d3850] text-[#b8c1d4] hover:text-white transition-colors cursor-pointer"
              title="Edit tag details & portrait"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClearFocus}
            className="p-1.5 rounded-lg bg-[#1a2233] hover:bg-[#232d42] border border-[#2d3850] text-[#b8c1d4] hover:text-white transition-colors cursor-pointer"
            title="Clear focus"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Co-occurring connections & sub-regions */}
      {(coOccurringTags.length > 0 || childRegions.length > 0) && (
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2">
          {childRegions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-wider text-[#8c97ad] font-semibold mr-1">
                Nested Tags:
              </span>
              {childRegions.map((child) => (
                <TagPill
                  key={child.id}
                  tag={child}
                  active={selectedTagIds.includes(child.id)}
                  onClick={() => onToggleFilterTag(child.id)}
                />
              ))}
            </div>
          )}

          {coOccurringTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-wider text-[#8c97ad] font-semibold mr-1">
                Cross-Filter With:
              </span>
              {coOccurringTags.map(({ tag: coTag, count }) => (
                <TagPill
                  key={coTag.id}
                  tag={coTag}
                  count={count}
                  active={selectedTagIds.includes(coTag.id)}
                  onClick={() => onToggleFilterTag(coTag.id)}
                  title={`Click to cross-filter ${tag.name} + ${coTag.name}`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

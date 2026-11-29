import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Compass,
  Crown,
  Filter,
  Layers,
  Pencil,
  Plus,
  Route,
  Search,
  X,
} from 'lucide-react';
import {
  TAG_CATEGORY_META,
  type FilterMatchMode,
  type Tag,
  type TagCategory,
  type WorldProject,
} from '../types';
import { getTagEventCount } from '../utils/filtering';
import { CategoryIcon } from './TagPill';

const CATEGORY_ORDER: TagCategory[] = ['major', 'character', 'region', 'faction', 'theme'];

interface TagSidebarProps {
  world: WorldProject;
  selectedTagIds: string[];
  focusedTagId: string | null;
  matchMode: FilterMatchMode;
  includeSubRegions: boolean;
  eraFilterId: string | 'all';
  searchQuery: string;
  isPlayerView: boolean;
  onToggleTag: (tagId: string) => void;
  onSetSelectedTags: (tagIds: string[]) => void;
  onFocusTagStory: (tagId: string) => void;
  onSetMatchMode: (mode: FilterMatchMode) => void;
  onToggleIncludeSubRegions: () => void;
  onSetEraFilter: (eraId: string | 'all') => void;
  onSetSearchQuery: (query: string) => void;
  onCreateTag: (defaultCategory?: TagCategory) => void;
  onEditTag: (tag: Tag) => void;
}

export const TagSidebar: React.FC<TagSidebarProps> = ({
  world,
  selectedTagIds,
  focusedTagId,
  matchMode,
  includeSubRegions,
  eraFilterId,
  searchQuery,
  isPlayerView,
  onToggleTag,
  onSetSelectedTags,
  onFocusTagStory,
  onSetMatchMode,
  onToggleIncludeSubRegions,
  onSetEraFilter,
  onSetSearchQuery,
  onCreateTag,
  onEditTag,
}) => {
  const [collapsed, setCollapsed] = useState<Record<TagCategory, boolean>>({
    major: false,
    character: false,
    region: false,
    faction: false,
    theme: false,
  });

  const majorTag = useMemo(
    () => world.tags.find((t) => t.isSystemMajor || t.category === 'major'),
    [world.tags]
  );

  const selectedSet = useMemo(() => new Set(selectedTagIds), [selectedTagIds]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of world.tags) {
      map.set(t.id, getTagEventCount(t.id, world, isPlayerView, includeSubRegions));
    }
    return map;
  }, [world, isPlayerView, includeSubRegions]);

  const groupedTags = useMemo(() => {
    const groups: Record<TagCategory, Tag[]> = {
      major: [],
      character: [],
      region: [],
      faction: [],
      theme: [],
    };
    for (const tag of world.tags) {
      groups[tag.category].push(tag);
    }

    // Order regions hierarchically (parents first, children directly beneath)
    const regions = groups.region;
    const roots = regions
      .filter((r) => !r.parentTagId || !regions.some((p) => p.id === r.parentTagId))
      .sort((a, b) => a.name.localeCompare(b.name));
    const orderedRegions: Tag[] = [];
    for (const root of roots) {
      orderedRegions.push(root);
      const kids = regions
        .filter((r) => r.parentTagId === root.id)
        .sort((a, b) => a.name.localeCompare(b.name));
      orderedRegions.push(...kids);
    }
    groups.region = orderedRegions;

    groups.character.sort((a, b) => a.name.localeCompare(b.name));
    groups.faction.sort((a, b) => a.name.localeCompare(b.name));
    groups.theme.sort((a, b) => a.name.localeCompare(b.name));
    return groups;
  }, [world.tags]);

  const hasActiveFilters =
    selectedTagIds.length > 0 || eraFilterId !== 'all' || searchQuery.trim().length > 0;

  const isMasterPresetActive =
    majorTag && selectedTagIds.length === 1 && selectedTagIds[0] === majorTag.id;

  return (
    <aside className="w-[292px] shrink-0 border-r border-[#212838] bg-[#10141d] flex flex-col h-full overflow-hidden">
      {/* Quick Presets & Search */}
      <div className="p-3.5 border-b border-[#212838] space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#7d889e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSetSearchQuery(e.target.value)}
            placeholder="Search events, lore, tags..."
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-[#171c28] border border-[#273044] text-[#ebe5d8] placeholder-[#68738a] focus:outline-none focus:border-[#d4a853]/70 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSetSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7d889e] hover:text-[#ebe5d8] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Preset Scope Buttons */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onSetSelectedTags([]);
              onSetEraFilter('all');
            }}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              selectedTagIds.length === 0 && eraFilterId === 'all'
                ? 'bg-[#212a3d] border-[#425275] text-[#f5efe0]'
                : 'bg-[#151a25] border-[#232b3d] text-[#95a0b5] hover:text-[#e8e3d5] hover:border-[#323e57]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#8ea0c2]" />
            All Lore
          </button>

          {majorTag && (
            <button
              type="button"
              onClick={() => onSetSelectedTags(isMasterPresetActive ? [] : [majorTag.id])}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                isMasterPresetActive
                  ? 'bg-[#d4a853]/20 border-[#d4a853]/70 text-[#f8e6bd]'
                  : 'bg-[#151a25] border-[#232b3d] text-[#c7b384] hover:border-[#d4a853]/40 hover:bg-[#d4a853]/10'
              }`}
              title="Show only Master World events tagged Major"
            >
              <Crown className="w-3.5 h-3.5 text-[#d4a853]" />
              Master Lore
            </button>
          )}
        </div>

        {/* Era Selector */}
        <div className="flex items-center gap-2">
          <label
            htmlFor="era-filter-select"
            className="text-[11px] uppercase tracking-wider text-[#7d889e] font-semibold shrink-0"
          >
            Era
          </label>
          <select
            id="era-filter-select"
            value={eraFilterId}
            onChange={(e) => onSetEraFilter(e.target.value)}
            className="flex-1 bg-[#171c28] border border-[#273044] rounded-md px-2 py-1 text-xs text-[#e8e3d5] focus:outline-none focus:border-[#d4a853]/70 cursor-pointer"
          >
            <option value="all">All Eras ({world.calendar.eras.length})</option>
            {world.calendar.eras.map((era) => (
              <option key={era.id} value={era.id}>
                {era.abbreviation} — {era.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Multi-Tag Filter Header & Controls */}
      <div className="px-3.5 py-2.5 border-b border-[#212838] bg-[#121722] space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ea8bc]">
            <Filter className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Lore Tags</span>
            {selectedTagIds.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#d4a853]/20 text-[#f3d48c] font-mono-num text-[10px]">
                {selectedTagIds.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSetSelectedTags([]);
                  onSetEraFilter('all');
                  onSetSearchQuery('');
                }}
                className="text-[11px] text-[#95a0b5] hover:text-[#f87171] px-1.5 py-0.5 rounded transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => onCreateTag('character')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#e8e3d5] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#d4a853]" />
              Tag
            </button>
          </div>
        </div>

        {/* AND / OR toggle + Sub-region roll-up */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div
            className="inline-flex rounded-md bg-[#0c1017] p-0.5 border border-[#232b3d]"
            title="Choose whether multiple selected tags must ALL match (AND) or ANY match (OR)"
          >
            <button
              type="button"
              onClick={() => onSetMatchMode('AND')}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                matchMode === 'AND'
                  ? 'bg-[#d4a853]/25 text-[#f6de9d]'
                  : 'text-[#7c879c] hover:text-[#cbd3e3]'
              }`}
            >
              Match ALL (AND)
            </button>
            <button
              type="button"
              onClick={() => onSetMatchMode('OR')}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                matchMode === 'OR'
                  ? 'bg-[#d4a853]/25 text-[#f6de9d]'
                  : 'text-[#7c879c] hover:text-[#cbd3e3]'
              }`}
            >
              ANY (OR)
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleIncludeSubRegions}
            title="When filtering a kingdom/region (e.g. Florence), also include events in its sub-regions (e.g. Ironpass)"
            className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
              includeSubRegions
                ? 'border-[#0d9488]/50 bg-[#0d9488]/15 text-[#5eead4]'
                : 'border-[#273044] text-[#7c879c] hover:text-[#cbd3e3]'
            }`}
          >
            Sub-regions {includeSubRegions ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Categorized Tag Lists */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {CATEGORY_ORDER.map((category) => {
          const meta = TAG_CATEGORY_META[category];
          const tags = groupedTags[category];
          const isCollapsed = collapsed[category];

          return (
            <div key={category} className="space-y-1">
              <div className="flex items-center justify-between px-1.5 py-1 group">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsed((prev) => ({ ...prev, [category]: !prev[category] }))
                  }
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8c97ad] hover:text-[#e8e3d5] transition-colors cursor-pointer"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  <CategoryIcon category={category} className="w-3 h-3 opacity-85" />
                  <span>{meta.plural}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCreateTag(category)}
                  title={`Add new ${meta.label} tag`}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[#232c40] text-[#8c97ad] hover:text-[#d4a853] transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {!isCollapsed && (
                <div className="space-y-0.5">
                  {tags.length === 0 ? (
                    <p className="text-[11px] text-[#5e687d] px-3 py-1 italic">
                      No {meta.plural.toLowerCase()} yet
                    </p>
                  ) : (
                    tags.map((tag) => {
                      const isSelected = selectedSet.has(tag.id);
                      const isFocused = focusedTagId === tag.id;
                      const isChild = Boolean(tag.parentTagId);
                      const count = counts.get(tag.id) ?? 0;

                      return (
                        <div
                          key={tag.id}
                          className={`group flex items-center gap-1 rounded-lg transition-all ${
                            isChild ? 'ml-4' : ''
                          } ${
                            isSelected
                              ? 'bg-[#1d2638] ring-1 ring-[#d4a853]/45'
                              : 'hover:bg-[#171d2a]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleTag(tag.id)}
                            title={
                              tag.description ||
                              `Filter timeline by ${tag.name}`
                            }
                            className="flex-1 flex items-center gap-2 px-2 py-1.5 text-left min-w-0 cursor-pointer"
                          >
                            {isChild && (
                              <span className="text-[#4c5870] text-xs -ml-1 select-none">↳</span>
                            )}
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 transition-transform"
                              style={{
                                backgroundColor: tag.color,
                                boxShadow: isSelected ? `0 0 8px ${tag.color}` : undefined,
                              }}
                            />
                            <span
                              className={`text-xs truncate ${
                                isSelected
                                  ? 'text-[#fff7e6] font-semibold'
                                  : 'text-[#cfd6e3] group-hover:text-white'
                              }`}
                            >
                              {tag.name}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 pr-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onFocusTagStory(tag.id);
                              }}
                              title={`Follow ${tag.name}'s chronological story arc`}
                              className={`p-1 rounded transition-colors cursor-pointer ${
                                isFocused
                                  ? 'text-[#d4a853] bg-[#d4a853]/15'
                                  : 'opacity-0 group-hover:opacity-100 text-[#8692a8] hover:text-[#60a5fa] hover:bg-[#232d42]'
                              }`}
                            >
                              {tag.category === 'character' ? (
                                <Route className="w-3.5 h-3.5" />
                              ) : (
                                <Compass className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditTag(tag);
                              }}
                              title={`Edit ${tag.name}`}
                              className="opacity-0 group-hover:opacity-100 p-1 rounded text-[#8692a8] hover:text-[#e8e3d5] hover:bg-[#232d42] transition-all cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <span className="font-mono-num text-[10px] text-[#6d788f] min-w-[18px] text-right">
                              {count}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Helpful tip footer */}
      <div className="p-3 border-t border-[#212838] bg-[#0e121b] text-[11px] text-[#7c879d] leading-snug">
        <span className="text-[#d4a853] font-medium">Tip:</span> Select multiple tags like{' '}
        <span className="text-[#dfd8c8]">Florence</span> +{' '}
        <span className="text-[#dfd8c8]">Markus von Wolfgrädt</span> in{' '}
        <span className="text-[#dfd8c8]">AND</span> mode to isolate intersecting battles.
      </div>
    </aside>
  );
};

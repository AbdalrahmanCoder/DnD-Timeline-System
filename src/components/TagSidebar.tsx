import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  CornerLeftUp,
  Crown,
  EyeOff,
  FolderPlus,
  GripVertical,
  Layers,
  Lock,
  Pencil,
  Plus,
  Route,
  Search,
  Settings2,
  Unlock,
  X,
} from 'lucide-react';
import type {
  FilterMatchMode,
  LoreFolder,
  Tag,
  WorldProject,
} from '../types';
import { getTagEventCount, getVisibleTags } from '../utils/filtering';
import { wouldCreateTagCycle } from '../utils/nesting';
import {
  canCreateTagInFolder,
  canDragTag,
  canEditAnyTags,
  canEditTag,
  canManageFoldersAndPlayers,
  canRenameFolder,
  type PermissionContext,
} from '../utils/permissions';
import { FolderIcon } from './TagPill';

interface TagSidebarProps {
  world: WorldProject;
  selectedTagIds: string[];
  focusedTagId: string | null;
  matchMode: FilterMatchMode;
  includeNestedTags: boolean;
  eraFilterId: string | 'all';
  searchQuery: string;
  permissions: PermissionContext;
  onToggleTag: (tagId: string) => void;
  onSetSelectedTags: (tagIds: string[]) => void;
  onFocusTagStory: (tagId: string) => void;
  onSetMatchMode: (mode: FilterMatchMode) => void;
  onToggleIncludeNestedTags: () => void;
  onSetEraFilter: (eraId: string | 'all') => void;
  onSetSearchQuery: (query: string) => void;
  onCreateTag: (defaultFolderId?: string) => void;
  onEditTag: (tag: Tag) => void;
  onNestTag: (
    childTagId: string,
    newParentTagId: string | undefined,
    newFolderId?: string
  ) => void;
  onCreateFolder: () => void;
  onEditFolder: (folder: LoreFolder) => void;
  onRenameFolder: (folderId: string, newName: string) => void;
}

export const TagSidebar: React.FC<TagSidebarProps> = ({
  world,
  selectedTagIds,
  focusedTagId,
  matchMode,
  includeNestedTags,
  eraFilterId,
  searchQuery,
  permissions,
  onToggleTag,
  onSetSelectedTags,
  onFocusTagStory,
  onSetMatchMode,
  onToggleIncludeNestedTags,
  onSetEraFilter,
  onSetSearchQuery,
  onCreateTag,
  onEditTag,
  onNestTag,
  onCreateFolder,
  onEditFolder,
  onRenameFolder,
}) => {
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [collapsedParents, setCollapsedParents] = useState<Record<string, boolean>>({});
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Drag-and-drop state (nest tag inside tag, OR move tag into any folder!)
  const [draggedTagId, setDraggedTagId] = useState<string | null>(null);
  const [dropTargetTagId, setDropTargetTagId] = useState<string | null>(null);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(null);

  const allowFolderManage = canManageFoldersAndPlayers(permissions);
  const allowAnyTagCreation = canEditAnyTags(world.folders, permissions);

  const visibleFolders = useMemo(
    () =>
      world.folders.filter(
        (f) => !(permissions.isPlayerView && f.visibility === 'dm_secret')
      ),
    [world.folders, permissions.isPlayerView]
  );

  const visibleTags = useMemo(
    () => getVisibleTags(world, permissions.isPlayerView),
    [world, permissions.isPlayerView]
  );

  const tagById = useMemo(
    () => new Map(visibleTags.map((t) => [t.id, t])),
    [visibleTags]
  );

  const folderById = useMemo(
    () => new Map(visibleFolders.map((f) => [f.id, f])),
    [visibleFolders]
  );

  const playerById = useMemo(
    () => new Map(world.players.map((p) => [p.id, p])),
    [world.players]
  );

  const majorTag = useMemo(
    () => visibleTags.find((t) => t.isSystemMajor || t.category === 'major'),
    [visibleTags]
  );

  const selectedSet = useMemo(() => new Set(selectedTagIds), [selectedTagIds]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of visibleTags) {
      map.set(
        t.id,
        getTagEventCount(t.id, world, permissions.isPlayerView, includeNestedTags)
      );
    }
    return map;
  }, [visibleTags, world, permissions.isPlayerView, includeNestedTags]);

  // Group top-level tags into their folders, and nest child tags recursively beneath their parents
  const { rootTagsByFolder, childrenMap } = useMemo(() => {
    const byFolder = new Map<string, Tag[]>();
    for (const f of visibleFolders) byFolder.set(f.id, []);
    const kids = new Map<string, Tag[]>();

    for (const tag of visibleTags) {
      const hasValidParent = Boolean(tag.parentTagId && tagById.has(tag.parentTagId));
      if (hasValidParent && tag.parentTagId) {
        const list = kids.get(tag.parentTagId) ?? [];
        list.push(tag);
        kids.set(tag.parentTagId, list);
      } else {
        const targetFolderId = folderById.has(tag.folderId)
          ? tag.folderId
          : visibleFolders[0]?.id;
        if (targetFolderId) {
          const list = byFolder.get(targetFolderId) ?? [];
          list.push(tag);
          byFolder.set(targetFolderId, list);
        }
      }
    }

    for (const [, list] of byFolder) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    for (const [, list] of kids) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return { rootTagsByFolder: byFolder, childrenMap: kids };
  }, [visibleTags, visibleFolders, tagById, folderById]);

  const draggedTag = draggedTagId ? tagById.get(draggedTagId) ?? null : null;

  const canDropOnTag = (targetId: string): boolean => {
    if (!draggedTag) return false;
    if (draggedTag.id === targetId) return false;
    if (!canDragTag(draggedTag, world.folders, permissions)) return false;
    if (draggedTag.parentTagId === targetId) return false;
    const targetTag = tagById.get(targetId);
    if (!targetTag) return false;
    const targetFolder = folderById.get(targetTag.folderId);
    if (!targetFolder || !canCreateTagInFolder(targetFolder, permissions)) return false;
    return !wouldCreateTagCycle(draggedTag.id, targetId, world.tags);
  };

  const canDropOnFolder = (folder: LoreFolder): boolean => {
    if (!draggedTag) return false;
    if (!canDragTag(draggedTag, world.folders, permissions)) return false;
    if (!canCreateTagInFolder(folder, permissions)) return false;
    // Useful if moving into another folder OR un-nesting to top-level of same folder
    return draggedTag.folderId !== folder.id || Boolean(draggedTag.parentTagId);
  };

  const clearDragState = () => {
    setDraggedTagId(null);
    setDropTargetTagId(null);
    setDropTargetFolderId(null);
  };

  const commitInlineRename = (folderId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      onRenameFolder(folderId, trimmed);
    }
    setRenamingFolderId(null);
    setRenameDraft('');
  };

  const renderTagBranch = (tag: Tag, depth: number): React.ReactNode => {
    const isSelected = selectedSet.has(tag.id);
    const isFocused = focusedTagId === tag.id;
    const count = counts.get(tag.id) ?? 0;
    const nestedKids = childrenMap.get(tag.id) ?? [];
    const hasKids = nestedKids.length > 0;
    const isParentCollapsed = Boolean(collapsedParents[tag.id]);
    const isDraggingThis = draggedTagId === tag.id;
    const isValidDropTarget = dropTargetTagId === tag.id && canDropOnTag(tag.id);
    const mayDragThis = canDragTag(tag, world.folders, permissions);
    const mayEditThis = canEditTag(tag, world.folders, permissions);

    return (
      <div key={tag.id}>
        <div
          draggable={mayDragThis}
          onDragStart={(e) => {
            if (!mayDragThis) {
              e.preventDefault();
              return;
            }
            setDraggedTagId(tag.id);
            e.dataTransfer.setData('text/plain', tag.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={clearDragState}
          onDragOver={(e) => {
            if (canDropOnTag(tag.id)) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dropTargetTagId !== tag.id) setDropTargetTagId(tag.id);
              if (dropTargetFolderId) setDropTargetFolderId(null);
            }
          }}
          onDragLeave={() => {
            if (dropTargetTagId === tag.id) setDropTargetTagId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            const sourceId = draggedTagId || e.dataTransfer.getData('text/plain');
            if (sourceId && canDropOnTag(tag.id)) {
              onNestTag(sourceId, tag.id, tag.folderId);
              setCollapsedParents((prev) => ({ ...prev, [tag.id]: false }));
            }
            clearDragState();
          }}
          style={{ marginLeft: `${Math.min(depth, 4) * 14}px` }}
          className={`group flex items-center gap-0.5 rounded-lg transition-all ${
            isDraggingThis ? 'opacity-40 scale-[0.98]' : ''
          } ${
            isValidDropTarget
              ? 'bg-[#d4a853]/22 ring-2 ring-[#d4a853] shadow-[0_0_12px_rgba(212,168,83,0.3)]'
              : isSelected
                ? 'bg-[#1d2638] ring-1 ring-[#d4a853]/45'
                : 'hover:bg-[#171d2a]'
          }`}
        >
          {/* Drag Grip + Child Collapse Chevron */}
          <div className="flex items-center pl-1 shrink-0">
            {mayDragThis ? (
              <span
                className="text-[#4a5670] group-hover:text-[#8d99b0] cursor-grab active:cursor-grabbing p-0.5"
                title="Drag onto another tag to nest, or onto a folder header to move"
              >
                <GripVertical className="w-3 h-3" />
              </span>
            ) : (
              <span className="w-2.5" />
            )}

            {hasKids ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCollapsedParents((prev) => ({ ...prev, [tag.id]: !prev[tag.id] }));
                }}
                className="p-0.5 text-[#7c88a1] hover:text-white cursor-pointer"
                title={isParentCollapsed ? 'Expand nested tags' : 'Collapse nested tags'}
              >
                {isParentCollapsed ? (
                  <ChevronRight className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            ) : depth > 0 ? (
              <span className="text-[#4c5870] text-[11px] px-0.5 select-none">↳</span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onToggleTag(tag.id)}
            title={tag.description || `Filter timeline by ${tag.name}`}
            className="flex-1 flex items-center gap-1.5 px-1.5 py-1.5 text-left min-w-0 cursor-pointer"
          >
            {tag.imageUrl ? (
              <img
                src={tag.imageUrl}
                alt={tag.name}
                className="w-4 h-4 rounded-full object-cover shrink-0 ring-1"
                style={{ borderColor: tag.color }}
              />
            ) : (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 transition-transform"
                style={{
                  backgroundColor: tag.color,
                  boxShadow: isSelected ? `0 0 8px ${tag.color}` : undefined,
                }}
              />
            )}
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

          {isValidDropTarget ? (
            <span className="text-[10px] font-semibold text-[#f7dca0] pr-2 shrink-0">
              Nest inside
            </span>
          ) : (
            <div className="flex items-center gap-0.5 pr-1.5 shrink-0">
              {mayDragThis && depth > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNestTag(tag.id, undefined, tag.folderId);
                  }}
                  title="Un-nest back to folder root"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-[#8692a8] hover:text-[#5eead4] hover:bg-[#232d42] transition-all cursor-pointer"
                >
                  <CornerLeftUp className="w-3 h-3" />
                </button>
              )}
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
              {mayEditThis && (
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
              )}
              <span className="font-mono-num text-[10px] text-[#6d788f] min-w-[16px] text-right">
                {count}
              </span>
            </div>
          )}
        </div>

        {hasKids && !isParentCollapsed && (
          <div className="space-y-0.5 mt-0.5">
            {nestedKids.map((child) => renderTagBranch(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const hasActiveFilters =
    selectedTagIds.length > 0 || eraFilterId !== 'all' || searchQuery.trim().length > 0;

  const isMasterPresetActive =
    majorTag && selectedTagIds.length === 1 && selectedTagIds[0] === majorTag.id;

  return (
    <aside className="w-[308px] shrink-0 border-r border-[#212838] bg-[#10141d] flex flex-col h-full overflow-hidden">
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
              title="Show only Main Plot events tagged Major"
            >
              <Crown className="w-3.5 h-3.5 text-[#d4a853]" />
              Main Plot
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

      {/* Folders & Tag Filter Controls Header */}
      <div className="px-3.5 py-2.5 border-b border-[#212838] bg-[#121722] space-y-2">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ea8bc]">
            <span>Folders &amp; Tags</span>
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
            {allowFolderManage && (
              <button
                type="button"
                onClick={onCreateFolder}
                title="Create new tag folder & assign player owner"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#e8e3d5] transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3 h-3 text-[#60a5fa]" />
                Folder
              </button>
            )}
            {allowAnyTagCreation && (
              <button
                type="button"
                onClick={() => onCreateTag(undefined)}
                title="Create new tag"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#e8e3d5] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#d4a853]" />
                Tag
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="inline-flex rounded-md bg-[#0c1017] p-0.5 border border-[#232b3d]">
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
            onClick={onToggleIncludeNestedTags}
            title="When filtering by a parent tag, also include events from tags nested inside it"
            className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${
              includeNestedTags
                ? 'border-[#0d9488]/50 bg-[#0d9488]/15 text-[#5eead4]'
                : 'border-[#273044] text-[#7c879c] hover:text-[#cbd3e3]'
            }`}
          >
            Nested {includeNestedTags ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Unified Tag Folders Tree */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {visibleFolders.map((folder) => {
          const rootTags = rootTagsByFolder.get(folder.id) ?? [];
          const isCollapsed = Boolean(collapsedFolders[folder.id]);
          const owner = folder.ownerPlayerId
            ? playerById.get(folder.ownerPlayerId)
            : undefined;
          const mayRename = canRenameFolder(folder, permissions);
          const mayAddTagHere = canCreateTagInFolder(folder, permissions);
          const isRenaming = renamingFolderId === folder.id;
          const isFolderDropTarget =
            dropTargetFolderId === folder.id && canDropOnFolder(folder);

          return (
            <div key={folder.id} className="space-y-1">
              {/* Folder Header (Acts as DM-named, player-ownable, droppable folder!) */}
              <div
                onDragOver={(e) => {
                  if (canDropOnFolder(folder)) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dropTargetFolderId !== folder.id) {
                      setDropTargetFolderId(folder.id);
                    }
                    if (dropTargetTagId) setDropTargetTagId(null);
                  }
                }}
                onDragLeave={() => {
                  if (dropTargetFolderId === folder.id) setDropTargetFolderId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = draggedTagId || e.dataTransfer.getData('text/plain');
                  if (sourceId && canDropOnFolder(folder)) {
                    onNestTag(sourceId, undefined, folder.id);
                    setCollapsedFolders((prev) => ({ ...prev, [folder.id]: false }));
                  }
                  clearDragState();
                }}
                style={
                  isFolderDropTarget
                    ? undefined
                    : {
                        borderLeftColor: folder.color,
                        backgroundColor: `${folder.color}12`,
                      }
                }
                className={`group rounded-lg border-l-2 px-1.5 py-1 transition-all ${
                  isFolderDropTarget
                    ? 'bg-[#d4a853]/22 ring-2 ring-[#d4a853] border-l-[#d4a853]'
                    : 'hover:brightness-115'
                }`}
              >
                {isRenaming ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitInlineRename(folder.id);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setRenamingFolderId(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-1 rounded bg-[#0c1018] border border-[#d4a853] text-xs text-[#f5efe0] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="p-1 rounded bg-[#d4a853] text-[#120e07] cursor-pointer"
                      title="Save folder name"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingFolderId(null)}
                      className="p-1 rounded text-[#8c97ad] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedFolders((prev) => ({
                            ...prev,
                            [folder.id]: !prev[folder.id],
                          }))
                        }
                        className="flex-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ea8bc] hover:text-[#f5efe0] transition-colors cursor-pointer min-w-0"
                        title={folder.description || folder.name}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <FolderIcon
                          icon={folder.icon}
                          iconImageUrl={folder.iconImageUrl}
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: folder.color }}
                        />
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: folder.color }}
                        />
                        <span className="truncate" style={{ color: '#e8e3d5' }}>
                          {folder.name}
                        </span>
                        {folder.visibility === 'dm_secret' && (
                          <EyeOff className="w-3 h-3 text-[#c084fc] shrink-0" />
                        )}
                      </button>

                      {isFolderDropTarget ? (
                        <span className="text-[10px] font-semibold text-[#f7dca0] shrink-0">
                          Move here
                        </span>
                      ) : (
                        <div className="flex items-center gap-0.5 shrink-0">
                          {mayRename && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRenamingFolderId(folder.id);
                                setRenameDraft(folder.name);
                              }}
                              title="Rename this folder"
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[#232c40] text-[#8c97ad] hover:text-[#5eead4] transition-all cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          )}
                          {allowFolderManage && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditFolder(folder);
                              }}
                              title="Folder owner, rename permissions & settings"
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[#232c40] text-[#8c97ad] hover:text-[#d4a853] transition-all cursor-pointer"
                            >
                              <Settings2 className="w-3 h-3" />
                            </button>
                          )}
                          {mayAddTagHere && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onCreateTag(folder.id);
                              }}
                              title={`Add new tag inside ${folder.name}`}
                              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[#232c40] text-[#8c97ad] hover:text-[#d4a853] transition-all cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Owner & Naming Permission Meta Sub-line */}
                    {(owner || folder.renameAccess !== 'dm_only') && (
                      <div className="flex items-center gap-1.5 pl-5 text-[10px] text-[#78849e]">
                        {owner && (
                          <span className="inline-flex items-center gap-1 truncate">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: owner.color }}
                            />
                            Owner: {owner.name}
                          </span>
                        )}
                        {owner && <span className="opacity-40">·</span>}
                        <span
                          className="inline-flex items-center gap-0.5"
                          title={
                            folder.renameAccess === 'all_players'
                              ? 'All players can rename this folder'
                              : folder.renameAccess === 'owner_only'
                                ? 'Assigned owner player can rename this folder'
                                : 'Only the DM can rename this folder'
                          }
                        >
                          {folder.renameAccess === 'dm_only' ? (
                            <Lock className="w-2.5 h-2.5" />
                          ) : (
                            <Unlock className="w-2.5 h-2.5 text-[#5eead4]" />
                          )}
                          {folder.renameAccess === 'all_players'
                            ? 'Players can name'
                            : folder.renameAccess === 'owner_only'
                              ? 'Owner can name'
                              : 'DM named'}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Tags inside this Folder */}
              {!isCollapsed && (
                <div className="space-y-0.5">
                  {rootTags.length === 0 ? (
                    <p className="text-[11px] text-[#5e687d] px-4 py-1 italic">
                      Empty folder
                    </p>
                  ) : (
                    rootTags.map((tag) => renderTagBranch(tag, 0))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Helpful tip footer */}
      <div className="p-3 border-t border-[#212838] bg-[#0e121b] text-[11px] text-[#7c879d] leading-snug">
        {allowFolderManage ? (
          <>
            <span className="text-[#d4a853] font-medium">Tip:</span> Hover any folder to
            assign a player owner or rename access. Drag tags onto tags to nest, or onto a
            folder header to move.
          </>
        ) : (
          <>
            <span className="text-[#5eead4] font-medium">Player Mode:</span> Hover unlocked
            folders to rename them.
          </>
        )}
      </div>
    </aside>
  );
};

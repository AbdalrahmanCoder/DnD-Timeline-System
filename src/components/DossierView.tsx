import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  EyeOff,
  Pencil,
  Plus,
  Route,
  Share2,
} from 'lucide-react';
import type { Tag, TimelineEvent, WorldProject } from '../types';
import { formatWorldDate } from '../utils/calendar';
import { computeTagStoryAnalytics, getVisibleTags } from '../utils/filtering';
import {
  canCreateTagInFolder,
  canEditTag,
  type PermissionContext,
} from '../utils/permissions';
import { FolderIcon } from './TagPill';

interface DossierViewProps {
  world: WorldProject;
  permissions: PermissionContext;
  canExport: boolean;
  onFocusTagStory: (tagId: string) => void;
  onSelectEvent: (event: TimelineEvent) => void;
  onEditTag: (tag: Tag) => void;
  onCreateTag: (folderId?: string) => void;
  onExportTagArc: (tagId: string) => void;
}

export const DossierView: React.FC<DossierViewProps> = ({
  world,
  permissions,
  canExport,
  onFocusTagStory,
  onSelectEvent,
  onEditTag,
  onCreateTag,
  onExportTagArc,
}) => {
  const visibleFolders = useMemo(
    () =>
      world.folders.filter(
        (f) => !(permissions.isPlayerView && f.visibility === 'dm_secret')
      ),
    [world.folders, permissions.isPlayerView]
  );

  const defaultTab =
    visibleFolders.find((f) => f.semanticKind === 'character')?.id ??
    visibleFolders[0]?.id ??
    'all';

  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const resolvedTab =
    activeTab === 'all' || visibleFolders.some((f) => f.id === activeTab)
      ? activeTab
      : 'all';

  const visibleTags = useMemo(
    () => getVisibleTags(world, permissions.isPlayerView),
    [world, permissions.isPlayerView]
  );

  const folderMap = useMemo(
    () => new Map(visibleFolders.map((f) => [f.id, f])),
    [visibleFolders]
  );

  const tagMap = useMemo(
    () => new Map(visibleTags.map((t) => [t.id, t])),
    [visibleTags]
  );

  const dossiers = useMemo(() => {
    const filteredTags =
      resolvedTab === 'all'
        ? visibleTags
        : visibleTags.filter((t) => t.folderId === resolvedTab);

    return filteredTags
      .map((tag) => computeTagStoryAnalytics(tag, world, permissions.isPlayerView))
      .sort(
        (a, b) =>
          b.events.length - a.events.length || a.tag.name.localeCompare(b.tag.name)
      );
  }, [visibleTags, world, resolvedTab, permissions.isPlayerView]);

  const activeFolderObj = resolvedTab !== 'all' ? folderMap.get(resolvedTab) : undefined;
  const mayCreateInActive = activeFolderObj
    ? canCreateTagInFolder(activeFolderObj, permissions)
    : visibleFolders.some((f) => canCreateTagInFolder(f, permissions));

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16">
      {/* Dynamic Folder Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#121722] p-1 rounded-xl border border-[#232c40]">
          {visibleFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => setActiveTab(folder.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                resolvedTab === folder.id
                  ? 'bg-[#d4a853]/22 text-[#f8e6bd]'
                  : 'text-[#8e9ab0] hover:text-[#e8e3d5]'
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
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              resolvedTab === 'all'
                ? 'bg-[#d4a853]/22 text-[#f8e6bd]'
                : 'text-[#8e9ab0] hover:text-[#e8e3d5]'
            }`}
          >
            All Folders
          </button>
        </div>

        {mayCreateInActive && (
          <button
            type="button"
            onClick={() =>
              onCreateTag(resolvedTab === 'all' ? undefined : resolvedTab)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c2436] hover:bg-[#253048] border border-[#323f5c] text-xs font-medium text-[#ebe5d8] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#d4a853]" />
            New Tag{activeFolderObj ? ` in ${activeFolderObj.name}` : ''}
          </button>
        )}
      </div>

      {/* Dossier Cards Grid */}
      {dossiers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2b3449] p-12 text-center text-sm text-[#8c97ad]">
          No tags in this folder yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {dossiers.map((dossier) => {
            const { tag, events, spanLabel, coOccurringTags, childRegions } = dossier;
            const parentTag = tag.parentTagId ? tagMap.get(tag.parentTagId) : undefined;
            const folder = folderMap.get(tag.folderId);
            const mayEditThis = canEditTag(tag, world.folders, permissions);

            return (
              <div
                key={tag.id}
                className="rounded-xl border border-[#242d42] bg-[#131824] flex flex-col overflow-hidden hover:border-[#394869] transition-colors"
              >
                <div
                  className="p-4 border-b border-[#20283a]"
                  style={{
                    background: `linear-gradient(135deg, ${tag.color}18 0%, transparent 65%)`,
                  }}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-start gap-3 min-w-0">
                      {tag.imageUrl && (
                        <img
                          src={tag.imageUrl}
                          alt={tag.name}
                          className="w-12 h-12 rounded-xl object-cover border-2 shrink-0"
                          style={{ borderColor: tag.color }}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                            style={{
                              color: tag.color,
                              borderColor: `${tag.color}50`,
                              backgroundColor: `${tag.color}15`,
                            }}
                          >
                            <FolderIcon
                              icon={folder?.icon ?? 'folder'}
                              iconImageUrl={folder?.iconImageUrl}
                              className="w-3 h-3"
                            />
                            {folder?.name ?? tag.category}
                          </span>
                          {parentTag && (
                            <span className="text-[11px] text-[#8d98ae]">
                              inside{' '}
                              <strong className="text-[#cfd7e8]">{parentTag.name}</strong>
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-lg text-[#f7f2e7] truncate">
                          {tag.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {mayEditThis && (
                        <button
                          type="button"
                          onClick={() => onEditTag(tag)}
                          title="Edit tag & portrait"
                          className="p-1.5 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222c42] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canExport && (
                        <button
                          type="button"
                          onClick={() => onExportTagArc(tag.id)}
                          title="Export this story arc"
                          className="p-1.5 rounded-lg text-[#8c97ad] hover:text-[#d4a853] hover:bg-[#222c42] cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {tag.description && (
                    <p className="text-xs text-[#b8c1d4] leading-relaxed mb-2.5">
                      {tag.description}
                    </p>
                  )}

                  {childRegions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                      <span className="text-[10px] uppercase tracking-wider text-[#7f8ba3] font-semibold">
                        Contains:
                      </span>
                      {childRegions.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => onFocusTagStory(child.id)}
                          className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full border border-[#2d3850] bg-[#171e2e] text-[#dfd8c8] hover:border-[#d4a853]/60 cursor-pointer"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: child.color }}
                          />
                          {child.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#9aa6bc]">
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <CalendarRange className="w-3.5 h-3.5 text-[#d4a853]" />
                      {spanLabel}
                    </span>
                    <span className="font-mono-num">
                      {events.length} {events.length === 1 ? 'event' : 'events'}
                    </span>
                  </div>
                </div>

                {/* Mini Chronological Arc */}
                <div className="p-4 flex-1 space-y-2">
                  {events.length === 0 ? (
                    <p className="text-xs text-[#69758d] italic py-2">
                      No recorded events tagged with {tag.name}.
                    </p>
                  ) : (
                    <ol className="relative border-l border-[#28334a] ml-2 space-y-2.5 pl-4">
                      {events.map((ev, idx) => {
                        const otherRegions = ev.tagIds
                          .map((id) => tagMap.get(id))
                          .filter(
                            (t): t is Tag =>
                              t !== undefined && t.id !== tag.id && t.category === 'region'
                          );
                        return (
                          <li key={ev.id} className="relative">
                            <span
                              className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-[#131824]"
                              style={{ backgroundColor: tag.color }}
                            />
                            <button
                              type="button"
                              onClick={() => onSelectEvent(ev)}
                              className="w-full text-left group rounded-lg px-2 py-1 -mx-2 hover:bg-[#1b2233] transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-num text-[11px] font-semibold text-[#d4a853]">
                                  #{idx + 1} ·{' '}
                                  {formatWorldDate(ev.startDate, world.calendar, 'compact')}
                                </span>
                                <div className="flex items-center gap-1">
                                  {ev.visibility === 'dm_secret' &&
                                    !permissions.isPlayerView && (
                                      <EyeOff className="w-3 h-3 text-[#c084fc]" />
                                    )}
                                  {otherRegions.slice(0, 2).map((r) => (
                                    <span
                                      key={r.id}
                                      className="text-[10px] px-1.5 py-0.5 rounded-full border"
                                      style={{
                                        borderColor: `${r.color}55`,
                                        color: '#dfd8c8',
                                        backgroundColor: `${r.color}18`,
                                      }}
                                    >
                                      {r.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className="text-xs font-medium text-[#ede7da] group-hover:text-[#fde6b2] transition-colors">
                                {ev.title}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>

                <div className="px-4 py-2.5 bg-[#0f131d] border-t border-[#1e2638] flex items-center justify-between gap-2">
                  <div className="text-[11px] text-[#7c879d] truncate">
                    {coOccurringTags.length > 0 ? (
                      <>
                        Linked:{' '}
                        <span className="text-[#b8c1d4]">
                          {coOccurringTags
                            .slice(0, 3)
                            .map((c) => c.tag.name)
                            .join(', ')}
                        </span>
                      </>
                    ) : (
                      'No cross-links yet'
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusTagStory(tag.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#d4a853] hover:text-[#f3d48c] shrink-0 cursor-pointer"
                  >
                    <Route className="w-3.5 h-3.5" />
                    Trace on Timeline
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

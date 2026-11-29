import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Eye,
  FolderSync,
  GitFork,
  Plus,
  ScrollText,
  Settings,
  Share2,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { createBlankWorld, createDemoWorld } from './data/demoWorld';
import type {
  FilterMatchMode,
  Tag,
  TagCategory,
  TimelineEvent,
  ViewMode,
  WorldProject,
} from './types';
import { computeTagStoryAnalytics, filterEvents } from './utils/filtering';
import { wouldCreateTagCycle } from './utils/nesting';
import { loadWorldFromStorage, saveWorldToStorage } from './utils/storage';
import { ChronicleView } from './components/ChronicleView';
import { DossierView } from './components/DossierView';
import { EventDrawer } from './components/EventDrawer';
import { ExportModal } from './components/ExportModal';
import { FileTransferModal } from './components/FileTransferModal';
import { StoryFocusBanner } from './components/StoryFocusBanner';
import { SwimlanesView } from './components/SwimlanesView';
import { TagModal } from './components/TagModal';
import { TagPill } from './components/TagPill';
import { TagSidebar } from './components/TagSidebar';
import { WorldSettingsModal } from './components/WorldSettingsModal';

export default function App() {
  const [world, setWorld] = useState<WorldProject>(() => loadWorldFromStorage());
  const [viewMode, setViewMode] = useState<ViewMode>('chronicle');
  const [isPlayerView, setIsPlayerView] = useState(false);

  // Filtering & Story Tracking State
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [focusedTagId, setFocusedTagId] = useState<string | null>(null);
  const [matchMode, setMatchMode] = useState<FilterMatchMode>('AND');
  const [includeNestedTags, setIncludeNestedTags] = useState(true);
  const [eraFilterId, setEraFilterId] = useState<string | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Drawers
  const [eventDrawerState, setEventDrawerState] = useState<{
    open: boolean;
    event: TimelineEvent | null;
  }>({ open: false, event: null });

  const [tagModalState, setTagModalState] = useState<{
    open: boolean;
    tag: Tag | null;
    defaultCategory: TagCategory;
  }>({ open: false, tag: null, defaultCategory: 'character' });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fileModalOpen, setFileModalOpen] = useState(false);
  const [exportState, setExportState] = useState<{
    open: boolean;
    overrideTagId?: string;
  }>({ open: false });

  // Toast Feedback
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  // Local-first auto-save
  useEffect(() => {
    saveWorldToStorage(world);
  }, [world]);

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);

  const visibleEvents = useMemo(
    () =>
      filterEvents(world, {
        selectedTagIds,
        matchMode,
        searchQuery,
        isPlayerView,
        includeSubRegions: includeNestedTags,
        eraFilterId,
      }),
    [world, selectedTagIds, matchMode, searchQuery, isPlayerView, includeNestedTags, eraFilterId]
  );

  const activeFocusTag = useMemo(() => {
    if (focusedTagId) return tagMap.get(focusedTagId) ?? null;
    if (selectedTagIds.length === 1) return tagMap.get(selectedTagIds[0]) ?? null;
    return null;
  }, [focusedTagId, selectedTagIds, tagMap]);

  const focusAnalytics = useMemo(
    () =>
      activeFocusTag
        ? computeTagStoryAnalytics(activeFocusTag, world, isPlayerView)
        : null,
    [activeFocusTag, world, isPlayerView]
  );

  const totalAccessibleEvents = useMemo(
    () =>
      world.events.filter((e) => !(isPlayerView && e.visibility === 'dm_secret')).length,
    [world.events, isPlayerView]
  );

  const exportScope = useMemo(() => {
    if (exportState.overrideTagId) {
      const tag = tagMap.get(exportState.overrideTagId);
      const events = filterEvents(world, {
        selectedTagIds: [exportState.overrideTagId],
        matchMode: 'AND',
        searchQuery: '',
        isPlayerView: false,
        includeSubRegions: true,
        eraFilterId: 'all',
      });
      return {
        title: tag ? `${tag.name} Story Arc` : undefined,
        events,
      };
    }

    const activeTagNames = selectedTagIds
      .map((id) => tagMap.get(id)?.name)
      .filter((n): n is string => Boolean(n));

    let title: string | undefined;
    if (activeTagNames.length > 0) {
      const joiner = matchMode === 'AND' ? ' + ' : ' / ';
      title = activeTagNames.join(joiner);
    } else if (eraFilterId !== 'all') {
      const era = world.calendar.eras.find((e) => e.id === eraFilterId);
      title = era ? `${era.name} (${era.abbreviation})` : undefined;
    }

    const eventsForExport = filterEvents(world, {
      selectedTagIds,
      matchMode,
      searchQuery,
      isPlayerView: false,
      includeSubRegions: includeNestedTags,
      eraFilterId,
    });

    return { title, events: eventsForExport };
  }, [
    exportState.overrideTagId,
    selectedTagIds,
    matchMode,
    searchQuery,
    includeNestedTags,
    eraFilterId,
    world,
    tagMap,
  ]);

  // Handlers
  const handleToggleTag = (tagId: string) => {
    setSelectedTagIds((prev) => {
      const exists = prev.includes(tagId);
      const next = exists ? prev.filter((id) => id !== tagId) : [...prev, tagId];
      if (exists && focusedTagId === tagId) {
        setFocusedTagId(null);
      }
      return next;
    });
  };

  const handleFocusTagStory = (tagId: string) => {
    setFocusedTagId(tagId);
    setSelectedTagIds([tagId]);
    setViewMode('chronicle');
  };

  const handleNestTag = (childTagId: string, newParentTagId: string | undefined) => {
    const child = tagMap.get(childTagId);
    if (!child || child.isSystemMajor) return;
    if (child.parentTagId === newParentTagId) return;
    if (newParentTagId && wouldCreateTagCycle(childTagId, newParentTagId, world.tags)) {
      notify('Cannot nest a tag inside itself or its own sub-tag.');
      return;
    }

    setWorld((prev) => ({
      ...prev,
      tags: prev.tags.map((t) =>
        t.id === childTagId ? { ...t, parentTagId: newParentTagId } : t
      ),
      updatedAt: new Date().toISOString(),
    }));

    if (newParentTagId) {
      const parent = tagMap.get(newParentTagId);
      notify(`Nested "${child.name}" inside "${parent?.name ?? 'parent tag'}"`);
    } else {
      notify(`Moved "${child.name}" back to top level`);
    }
  };

  const handleSaveEvent = (saved: TimelineEvent) => {
    setWorld((prev) => {
      const exists = prev.events.some((e) => e.id === saved.id);
      return {
        ...prev,
        events: exists
          ? prev.events.map((e) => (e.id === saved.id ? saved : e))
          : [...prev.events, saved],
        updatedAt: new Date().toISOString(),
      };
    });
    setEventDrawerState({ open: false, event: null });
    notify(`Saved "${saved.title}"`);
  };

  const handleDeleteEvent = (eventId: string) => {
    setWorld((prev) => ({
      ...prev,
      events: prev.events
        .filter((e) => e.id !== eventId)
        .map((e) => (e.parentEventId === eventId ? { ...e, parentEventId: undefined } : e)),
      updatedAt: new Date().toISOString(),
    }));
    setEventDrawerState({ open: false, event: null });
    notify('Event deleted from timeline');
  };

  const handleDuplicateEvent = (ev: TimelineEvent) => {
    const copy: TimelineEvent = {
      ...ev,
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${ev.title} (Copy)`,
    };
    setWorld((prev) => ({
      ...prev,
      events: [...prev.events, copy],
      updatedAt: new Date().toISOString(),
    }));
    setEventDrawerState({ open: true, event: copy });
    notify(`Duplicated "${ev.title}"`);
  };

  const handleSaveTag = (savedTag: Tag) => {
    setWorld((prev) => {
      const exists = prev.tags.some((t) => t.id === savedTag.id);
      return {
        ...prev,
        tags: exists
          ? prev.tags.map((t) => (t.id === savedTag.id ? savedTag : t))
          : [...prev.tags, savedTag],
        updatedAt: new Date().toISOString(),
      };
    });
    setTagModalState({ open: false, tag: null, defaultCategory: 'character' });
    notify(`Saved tag "${savedTag.name}"`);
  };

  const handleQuickCreateTag = (tag: Tag) => {
    setWorld((prev) => ({
      ...prev,
      tags: [...prev.tags, tag],
      updatedAt: new Date().toISOString(),
    }));
    notify(`Created tag "${tag.name}"`);
  };

  const handleDeleteTag = (tagId: string) => {
    setWorld((prev) => ({
      ...prev,
      tags: prev.tags
        .filter((t) => t.id !== tagId)
        .map((t) => (t.parentTagId === tagId ? { ...t, parentTagId: undefined } : t)),
      events: prev.events.map((ev) => ({
        ...ev,
        tagIds: ev.tagIds.filter((id) => id !== tagId),
      })),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedTagIds((prev) => prev.filter((id) => id !== tagId));
    if (focusedTagId === tagId) setFocusedTagId(null);
    setTagModalState({ open: false, tag: null, defaultCategory: 'character' });
    notify('Tag deleted');
  };

  const handleJumpToEvent = (eventId: string) => {
    const el = document.getElementById(`chronicle-event-${eventId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const target = world.events.find((e) => e.id === eventId);
    if (target) {
      setEventDrawerState({ open: true, event: target });
    }
  };

  return (
    <div
      className={`h-screen w-screen flex flex-col overflow-hidden bg-[#0b0e14] text-[#e8e3d5] ${
        isPlayerView ? 'ring-inset ring-2 ring-[#14b8a6]/45' : ''
      }`}
    >
      {/* Top Studio Header */}
      <header className="h-14 shrink-0 border-b border-[#212838] bg-[#10141d] px-4 flex items-center justify-between gap-3 z-30">
        {/* Brand & World Name */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#d4a853] to-[#8c6522] flex items-center justify-center shadow-[0_0_16px_rgba(212,168,83,0.28)] shrink-0">
            <Compass className="w-4.5 h-4.5 text-[#120d05]" />
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="text-left min-w-0 group cursor-pointer"
            title="Edit world name, eras, and custom calendar"
          >
            <div className="flex items-center gap-2">
              <span className="font-display text-base sm:text-lg text-[#f8f2e4] truncate group-hover:text-[#f0cc7a] transition-colors">
                {world.name}
              </span>
              <span className="hidden xl:inline-block text-[10px] font-mono-num uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1b2232] text-[#8d99b0] border border-[#2a344a]">
                Otto
              </span>
            </div>
            <p className="hidden xl:block text-[11px] text-[#7c88a0] truncate max-w-[260px]">
              {world.subtitle}
            </p>
          </button>
        </div>

        {/* Center View Mode Switcher */}
        <nav className="flex items-center rounded-xl bg-[#0b0f17] p-1 border border-[#232c40] shrink-0">
          {(
            [
              { id: 'chronicle', label: 'Chronicle', icon: ScrollText },
              { id: 'swimlanes', label: 'Swimlanes', icon: GitFork },
              { id: 'dossier', label: 'Dossiers', icon: Users },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewMode === id
                  ? 'bg-[#1e273a] text-[#f8e6bd] shadow-xs ring-1 ring-[#d4a853]/35'
                  : 'text-[#8c97ad] hover:text-[#e8e3d5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </nav>

        {/* Right Controls: DM/Player View, Save/Load File, Export, New Event, Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* DM vs Player View Switch */}
          <div
            className="inline-flex rounded-lg bg-[#0b0f17] p-0.5 border border-[#232c40]"
            title="Preview what your players see (hides DM Secrets & swaps Myths)"
          >
            <button
              type="button"
              onClick={() => setIsPlayerView(false)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                !isPlayerView
                  ? 'bg-[#d4a853]/22 text-[#f8e6bd]'
                  : 'text-[#8490a8] hover:text-[#dce2ee]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">DM</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPlayerView(true)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                isPlayerView
                  ? 'bg-[#0d9488]/28 text-[#99f6e4]'
                  : 'text-[#8490a8] hover:text-[#dce2ee]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Player</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setFileModalOpen(true)}
            title="Save timeline to a file or upload a saved .otto.json file"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1f2940] border border-[#2d3a55] text-xs font-medium text-[#dce3f0] transition-colors cursor-pointer"
          >
            <FolderSync className="w-3.5 h-3.5 text-[#60a5fa]" />
            <span className="hidden md:inline">Save / Load</span>
          </button>

          <button
            type="button"
            onClick={() => setExportState({ open: true })}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#314060] text-xs font-medium text-[#e8e3d5] transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#d4a853]" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {!isPlayerView && (
            <button
              type="button"
              onClick={() => setEventDrawerState({ open: true, event: null })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Event</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="World & Custom Calendar Settings"
            className="p-1.5 rounded-lg bg-[#161c2a] hover:bg-[#212a3e] border border-[#283247] text-[#98a4bc] hover:text-white transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Player View Banner */}
      {isPlayerView && (
        <div className="bg-[#0d9488]/18 border-b border-[#14b8a6]/35 px-4 py-1.5 flex items-center justify-between text-xs text-[#99f6e4] shrink-0">
          <span className="inline-flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[#2dd4bf]" />
            <strong>Player Preview Active:</strong> DM Secret events &amp; secret notes are hidden, and Myth events show official rumors only.
          </span>
          <button
            type="button"
            onClick={() => setIsPlayerView(false)}
            className="underline hover:text-white cursor-pointer font-medium"
          >
            Return to DM View
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <TagSidebar
          world={world}
          selectedTagIds={selectedTagIds}
          focusedTagId={activeFocusTag?.id ?? null}
          matchMode={matchMode}
          includeNestedTags={includeNestedTags}
          eraFilterId={eraFilterId}
          searchQuery={searchQuery}
          isPlayerView={isPlayerView}
          onToggleTag={handleToggleTag}
          onSetSelectedTags={(ids) => {
            setSelectedTagIds(ids);
            setFocusedTagId(ids.length === 1 ? ids[0] : null);
          }}
          onFocusTagStory={handleFocusTagStory}
          onSetMatchMode={setMatchMode}
          onToggleIncludeNestedTags={() => setIncludeNestedTags((v) => !v)}
          onSetEraFilter={setEraFilterId}
          onSetSearchQuery={setSearchQuery}
          onCreateTag={(cat) =>
            setTagModalState({ open: true, tag: null, defaultCategory: cat ?? 'character' })
          }
          onEditTag={(tag) =>
            setTagModalState({ open: true, tag, defaultCategory: tag.category })
          }
          onNestTag={handleNestTag}
        />

        {/* Scrollable Primary Canvas */}
        <main className="flex-1 overflow-y-auto archival-canvas p-5 sm:p-7">
          {/* Active Filter Status Bar */}
          <div className="max-w-6xl mx-auto mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#8d98ae] font-mono-num">
                Showing <strong className="text-[#f3ead6]">{visibleEvents.length}</strong> of{' '}
                {totalAccessibleEvents} events
              </span>

              {selectedTagIds.length > 0 && (
                <>
                  <span className="text-[#37435e]">·</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedTagIds.map((id, i) => {
                      const t = tagMap.get(id);
                      if (!t) return null;
                      return (
                        <React.Fragment key={id}>
                          {i > 0 && (
                            <span className="text-[10px] font-bold uppercase text-[#d4a853]">
                              {matchMode}
                            </span>
                          )}
                          <TagPill
                            tag={t}
                            active
                            onClick={() => handleToggleTag(id)}
                            title={`Remove ${t.name} filter`}
                          />
                        </React.Fragment>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTagIds([]);
                        setFocusedTagId(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[#8d98ae] hover:text-[#f87171] px-1.5 py-0.5 rounded cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                </>
              )}
            </div>

            {selectedTagIds.length > 0 && (
              <button
                type="button"
                onClick={() => setExportState({ open: true })}
                className="inline-flex items-center gap-1.5 text-xs text-[#d4a853] hover:text-[#f3d48c] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Export this filtered slice
              </button>
            )}
          </div>

          {/* Story Focus Banner when following a Character / Region / Single Tag */}
          {viewMode !== 'dossier' && focusAnalytics && (
            <div className={viewMode === 'chronicle' ? 'max-w-4xl mx-auto' : 'max-w-6xl mx-auto'}>
              <StoryFocusBanner
                analytics={focusAnalytics}
                selectedTagIds={selectedTagIds}
                onToggleFilterTag={handleToggleTag}
                onEditTag={(tag) =>
                  setTagModalState({ open: true, tag, defaultCategory: tag.category })
                }
                onExportArc={() => setExportState({ open: true })}
                onClearFocus={() => {
                  setFocusedTagId(null);
                  setSelectedTagIds([]);
                }}
              />
            </div>
          )}

          {/* Active Workspace View */}
          {viewMode === 'chronicle' && (
            <ChronicleView
              world={world}
              events={visibleEvents}
              selectedTagIds={selectedTagIds}
              focusedTag={activeFocusTag}
              isPlayerView={isPlayerView}
              onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
              onToggleTag={handleToggleTag}
              onCreateEvent={() => {
                setIsPlayerView(false);
                setEventDrawerState({ open: true, event: null });
              }}
              onJumpToEvent={handleJumpToEvent}
            />
          )}

          {viewMode === 'swimlanes' && (
            <div className="max-w-full">
              <SwimlanesView
                world={world}
                events={visibleEvents}
                isPlayerView={isPlayerView}
                onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
                onFocusTagStory={handleFocusTagStory}
              />
            </div>
          )}

          {viewMode === 'dossier' && (
            <DossierView
              world={world}
              isPlayerView={isPlayerView}
              onFocusTagStory={handleFocusTagStory}
              onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
              onEditTag={(tag) =>
                setTagModalState({ open: true, tag, defaultCategory: tag.category })
              }
              onCreateTag={(cat) =>
                setTagModalState({ open: true, tag: null, defaultCategory: cat })
              }
              onExportTagArc={(tagId) =>
                setExportState({ open: true, overrideTagId: tagId })
              }
            />
          )}
        </main>
      </div>

      {/* Event Inspector / Editor Slide-Over Drawer */}
      {eventDrawerState.open && (
        <EventDrawer
          world={world}
          event={eventDrawerState.event}
          defaultTagIds={selectedTagIds}
          isPlayerView={isPlayerView}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onDuplicate={handleDuplicateEvent}
          onQuickCreateTag={handleQuickCreateTag}
          onSwitchToDmView={() => setIsPlayerView(false)}
          onClose={() => setEventDrawerState({ open: false, event: null })}
        />
      )}

      {/* Tag Create/Edit Modal */}
      {tagModalState.open && (
        <TagModal
          existingTag={tagModalState.tag}
          defaultCategory={tagModalState.defaultCategory}
          allTags={world.tags}
          onSave={handleSaveTag}
          onDelete={handleDeleteTag}
          onClose={() =>
            setTagModalState({ open: false, tag: null, defaultCategory: 'character' })
          }
        />
      )}

      {/* Save / Upload Timeline File Modal */}
      {fileModalOpen && (
        <FileTransferModal
          world={world}
          filteredEvents={exportScope.events}
          filterScopeTitle={exportScope.title}
          onReplaceWorld={(incoming) => {
            setWorld(incoming);
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setSearchQuery('');
            notify(`Loaded timeline "${incoming.name}"`);
          }}
          onMergeWorld={(merged, msg) => {
            setWorld(merged);
            notify(msg);
          }}
          onNotify={notify}
          onClose={() => setFileModalOpen(false)}
        />
      )}

      {/* World & Calendar Settings Modal */}
      {settingsOpen && (
        <WorldSettingsModal
          world={world}
          onUpdateWorld={(updated) => {
            setWorld(updated);
            notify('World & calendar settings saved');
          }}
          onResetDemo={() => {
            setWorld(createDemoWorld());
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setSearchQuery('');
            notify('Restored demo world "The Shattered Marches"');
          }}
          onCreateBlankWorld={() => {
            setWorld(createBlankWorld('New World Chronicle'));
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setSearchQuery('');
            notify('Created a fresh blank world');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Export & Share Modal */}
      {exportState.open && (
        <ExportModal
          world={world}
          events={exportScope.events}
          scopeTitle={exportScope.title}
          onSaveWebhookUrl={(url) =>
            setWorld((prev) => ({
              ...prev,
              discordWebhookUrl: url,
              updatedAt: new Date().toISOString(),
            }))
          }
          onNotify={notify}
          onClose={() => setExportState({ open: false })}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#182032] border border-[#d4a853]/55 text-xs font-medium text-[#f8ecd1] shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}

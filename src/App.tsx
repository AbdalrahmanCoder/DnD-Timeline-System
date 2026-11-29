import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Eye,
  Folder,
  FolderSync,
  GitFork,
  Lock,
  Map as MapIcon,
  Plus,
  ScrollText,
  Settings,
  Share2,
  Shield,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { createBlankWorld, createDemoWorld } from './data/demoWorld';
import {
  PLAYER_ACCESS_META,
  type CampaignPlayer,
  type FilterMatchMode,
  type LoreFolder,
  type PlayerAccessLevel,
  type Tag,
  type TagCategory,
  type TimelineEvent,
  type ViewMode,
  type WorldMapConfig,
  type WorldProject,
} from './types';
import { computeTagStoryAnalytics, filterEvents } from './utils/filtering';
import { wouldCreateTagCycle } from './utils/nesting';
import {
  canCreateEvent,
  canEditMap,
  canEditTags,
  canExportTimeline,
  canManageFoldersAndPlayers,
  canOpenWorldSettings,
  canRenameFolder,
  canUnlockDmView,
  getEffectivePermissionContext,
} from './utils/permissions';
import { loadWorldFromStorage, saveWorldToStorage } from './utils/storage';
import { ChronicleView } from './components/ChronicleView';
import { DossierView } from './components/DossierView';
import { EventDrawer } from './components/EventDrawer';
import { ExportModal } from './components/ExportModal';
import { FileTransferModal } from './components/FileTransferModal';
import { FolderModal } from './components/FolderModal';
import { MapNodeView } from './components/MapNodeView';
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

  // Player simulation / identity state (when in Player View or locked player file)
  const [simulatedAccessLevel, setSimulatedAccessLevel] =
    useState<PlayerAccessLevel>('folder_rename');
  const [activePlayerId, setActivePlayerId] = useState<string | null>(
    () => loadWorldFromStorage().players[0]?.id ?? null
  );

  // Filtering & Story Tracking State
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [focusedTagId, setFocusedTagId] = useState<string | null>(null);
  const [matchMode, setMatchMode] = useState<FilterMatchMode>('AND');
  const [includeNestedTags, setIncludeNestedTags] = useState(true);
  const [eraFilterId, setEraFilterId] = useState<string | 'all'>('all');
  const [folderFilterId, setFolderFilterId] = useState<string | 'all'>('all');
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

  const [folderModalState, setFolderModalState] = useState<{
    open: boolean;
    folder: LoreFolder | null;
  }>({ open: false, folder: null });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fileModalOpen, setFileModalOpen] = useState(false);
  const [exportState, setExportState] = useState<{
    open: boolean;
    overrideTagId?: string;
  }>({ open: false });

  // Toast Feedback
  const [toast, setToast] = useState<string | null>(null);
  const notify = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  // Local-first auto-save
  useEffect(() => {
    saveWorldToStorage(world);
  }, [world]);

  // Effective Permission Context (respects DM-locked exported player files!)
  const permissions = useMemo(
    () =>
      getEffectivePermissionContext(
        world,
        isPlayerView,
        simulatedAccessLevel,
        activePlayerId
      ),
    [world, isPlayerView, simulatedAccessLevel, activePlayerId]
  );

  // Redirect away from Map if a DM locked map view off on a player export
  useEffect(() => {
    if (viewMode === 'map' && !permissions.allowMapView) {
      setViewMode('chronicle');
    }
  }, [viewMode, permissions.allowMapView]);

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);
  const folderMap = useMemo(
    () => new Map(world.folders.map((f) => [f.id, f])),
    [world.folders]
  );
  const playerMap = useMemo(
    () => new Map(world.players.map((p) => [p.id, p])),
    [world.players]
  );

  const visibleEvents = useMemo(
    () =>
      filterEvents(world, {
        selectedTagIds,
        matchMode,
        searchQuery,
        isPlayerView: permissions.isPlayerView,
        includeSubRegions: includeNestedTags,
        eraFilterId,
        folderFilterId,
      }),
    [
      world,
      selectedTagIds,
      matchMode,
      searchQuery,
      permissions.isPlayerView,
      includeNestedTags,
      eraFilterId,
      folderFilterId,
    ]
  );

  const activeFocusTag = useMemo(() => {
    if (focusedTagId) return tagMap.get(focusedTagId) ?? null;
    if (selectedTagIds.length === 1) return tagMap.get(selectedTagIds[0]) ?? null;
    return null;
  }, [focusedTagId, selectedTagIds, tagMap]);

  const focusAnalytics = useMemo(
    () =>
      activeFocusTag
        ? computeTagStoryAnalytics(activeFocusTag, world, permissions.isPlayerView)
        : null,
    [activeFocusTag, world, permissions.isPlayerView]
  );

  const totalAccessibleEvents = useMemo(() => {
    const secretFolderIds = new Set(
      world.folders.filter((f) => f.visibility === 'dm_secret').map((f) => f.id)
    );
    return world.events.filter(
      (e) =>
        !(permissions.isPlayerView && e.visibility === 'dm_secret') &&
        !(permissions.isPlayerView && e.folderId && secretFolderIds.has(e.folderId))
    ).length;
  }, [world.events, world.folders, permissions.isPlayerView]);

  const exportScope = useMemo(() => {
    if (exportState.overrideTagId) {
      const tag = tagMap.get(exportState.overrideTagId);
      const events = filterEvents(world, {
        selectedTagIds: [exportState.overrideTagId],
        matchMode: 'AND',
        searchQuery: '',
        isPlayerView: permissions.isLockedPlayerFile,
        includeSubRegions: true,
        eraFilterId: 'all',
        folderFilterId: 'all',
      });
      return {
        title: tag ? `${tag.name} Story Arc` : undefined,
        events,
      };
    }

    const activeTagNames = selectedTagIds
      .map((id) => tagMap.get(id)?.name)
      .filter((n): n is string => Boolean(n));

    const parts: string[] = [];
    if (folderFilterId !== 'all') {
      const f = folderMap.get(folderFilterId);
      if (f) parts.push(f.name);
    }
    if (activeTagNames.length > 0) {
      parts.push(activeTagNames.join(matchMode === 'AND' ? ' + ' : ' / '));
    } else if (eraFilterId !== 'all') {
      const era = world.calendar.eras.find((e) => e.id === eraFilterId);
      if (era) parts.push(`${era.name} (${era.abbreviation})`);
    }

    const eventsForExport = filterEvents(world, {
      selectedTagIds,
      matchMode,
      searchQuery,
      isPlayerView: permissions.isLockedPlayerFile,
      includeSubRegions: includeNestedTags,
      eraFilterId,
      folderFilterId,
    });

    return { title: parts.length > 0 ? parts.join(' · ') : undefined, events: eventsForExport };
  }, [
    exportState.overrideTagId,
    selectedTagIds,
    matchMode,
    searchQuery,
    includeNestedTags,
    eraFilterId,
    folderFilterId,
    permissions.isLockedPlayerFile,
    world,
    tagMap,
    folderMap,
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
    if (!canEditTags(permissions)) return;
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

  const handleSaveFolder = (saved: LoreFolder) => {
    if (!canManageFoldersAndPlayers(permissions)) return;
    setWorld((prev) => {
      const exists = prev.folders.some((f) => f.id === saved.id);
      return {
        ...prev,
        folders: exists
          ? prev.folders.map((f) => (f.id === saved.id ? saved : f))
          : [...prev.folders, saved],
        updatedAt: new Date().toISOString(),
      };
    });
    setFolderModalState({ open: false, folder: null });
    notify(`Saved folder "${saved.name}"`);
  };

  const handleDeleteFolder = (folderId: string) => {
    if (!canManageFoldersAndPlayers(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => f.id !== folderId),
      events: prev.events.map((ev) =>
        ev.folderId === folderId ? { ...ev, folderId: undefined } : ev
      ),
      updatedAt: new Date().toISOString(),
    }));
    if (folderFilterId === folderId) setFolderFilterId('all');
    setFolderModalState({ open: false, folder: null });
    notify('Folder deleted (events kept unfiled)');
  };

  const handleRenameFolder = (folderId: string, newName: string) => {
    const folder = folderMap.get(folderId);
    if (!folder || !canRenameFolder(folder, permissions)) {
      notify('You do not have permission to rename this folder.');
      return;
    }
    setWorld((prev) => ({
      ...prev,
      folders: prev.folders.map((f) =>
        f.id === folderId ? { ...f, name: newName } : f
      ),
      updatedAt: new Date().toISOString(),
    }));
    notify(`Renamed folder to "${newName}"`);
  };

  const handleAddPlayer = (player: CampaignPlayer) => {
    if (!canManageFoldersAndPlayers(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      players: [...prev.players, player],
      updatedAt: new Date().toISOString(),
    }));
    notify(`Added player "${player.name}"`);
  };

  const handleDeletePlayer = (playerId: string) => {
    if (!canManageFoldersAndPlayers(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== playerId),
      folders: prev.folders.map((f) =>
        f.ownerPlayerId === playerId ? { ...f, ownerPlayerId: undefined } : f
      ),
      updatedAt: new Date().toISOString(),
    }));
    if (activePlayerId === playerId) setActivePlayerId(null);
    notify('Removed player');
  };

  const handleUpdateMapConfig = (next: WorldMapConfig) => {
    if (!canEditMap(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      mapConfig: next,
      updatedAt: new Date().toISOString(),
    }));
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
      mapConfig: {
        ...prev.mapConfig,
        nodes: prev.mapConfig.nodes.map((n) => ({
          ...n,
          linkedEventIds: n.linkedEventIds.filter((id) => id !== eventId),
        })),
      },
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
    if (!canEditTags(permissions)) return;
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
    if (!canEditTags(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      tags: [...prev.tags, tag],
      updatedAt: new Date().toISOString(),
    }));
    notify(`Created tag "${tag.name}"`);
  };

  const handleDeleteTag = (tagId: string) => {
    if (!canEditTags(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      tags: prev.tags
        .filter((t) => t.id !== tagId)
        .map((t) => (t.parentTagId === tagId ? { ...t, parentTagId: undefined } : t)),
      events: prev.events.map((ev) => ({
        ...ev,
        tagIds: ev.tagIds.filter((id) => id !== tagId),
      })),
      mapConfig: {
        ...prev.mapConfig,
        nodes: prev.mapConfig.nodes.map((n) => ({
          ...n,
          tagIds: n.tagIds.filter((id) => id !== tagId),
        })),
      },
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

  const userCanCreateEvent = canCreateEvent(world.folders, permissions);
  const userCanExport = canExportTimeline(permissions);
  const userCanOpenSettings = canOpenWorldSettings(permissions);
  const lockedAssignedPlayer =
    permissions.isLockedPlayerFile && world.accessControl?.assignedPlayerId
      ? playerMap.get(world.accessControl.assignedPlayerId)
      : undefined;

  return (
    <div
      className={`h-screen w-screen flex flex-col overflow-hidden bg-[#0b0e14] text-[#e8e3d5] ${
        permissions.isPlayerView ? 'ring-inset ring-2 ring-[#14b8a6]/45' : ''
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
            disabled={!userCanOpenSettings}
            onClick={() => userCanOpenSettings && setSettingsOpen(true)}
            className={`text-left min-w-0 group ${
              userCanOpenSettings ? 'cursor-pointer' : 'cursor-default'
            }`}
            title={
              userCanOpenSettings
                ? 'Edit world name, eras, and custom calendar'
                : world.name
            }
          >
            <div className="flex items-center gap-2">
              <span className="font-display text-base sm:text-lg text-[#f8f2e4] truncate group-hover:text-[#f0cc7a] transition-colors">
                {world.name}
              </span>
              <span className="hidden xl:inline-block text-[10px] font-mono-num uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1b2232] text-[#8d99b0] border border-[#2a344a]">
                Otto
              </span>
            </div>
            <p className="hidden xl:block text-[11px] text-[#7c88a0] truncate max-w-[240px]">
              {world.subtitle}
            </p>
          </button>
        </div>

        {/* Center View Mode Switcher (4 Views!) */}
        <nav className="flex items-center rounded-xl bg-[#0b0f17] p-1 border border-[#232c40] shrink-0">
          {(
            [
              { id: 'chronicle', label: 'Chronicle', icon: ScrollText, enabled: true },
              { id: 'swimlanes', label: 'Swimlanes', icon: GitFork, enabled: true },
              {
                id: 'map',
                label: 'Node Map',
                icon: MapIcon,
                enabled: permissions.allowMapView,
              },
              { id: 'dossier', label: 'Dossiers', icon: Users, enabled: true },
            ] as const
          )
            .filter((item) => item.enabled)
            .map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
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

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* DM vs Player View Switch (or Locked Player Access Shield) */}
          {canUnlockDmView(permissions) ? (
            <div
              className="inline-flex rounded-lg bg-[#0b0f17] p-0.5 border border-[#232c40]"
              title="Preview what your players see (hides DM Secrets & enforces player restrictions)"
            >
              <button
                type="button"
                onClick={() => setIsPlayerView(false)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  !permissions.isPlayerView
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
                  permissions.isPlayerView
                    ? 'bg-[#0d9488]/28 text-[#99f6e4]'
                    : 'text-[#8490a8] hover:text-[#dce2ee]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Player</span>
              </button>
            </div>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d9488]/20 border border-[#14b8a6]/50 text-[11px] font-semibold text-[#99f6e4]"
              title={PLAYER_ACCESS_META[permissions.accessLevel].description}
            >
              <Lock className="w-3 h-3 text-[#2dd4bf]" />
              {PLAYER_ACCESS_META[permissions.accessLevel].shortLabel}
            </span>
          )}

          <button
            type="button"
            onClick={() => setFileModalOpen(true)}
            title="Save timeline to a file or upload a saved .otto.json file"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1f2940] border border-[#2d3a55] text-xs font-medium text-[#dce3f0] transition-colors cursor-pointer"
          >
            <FolderSync className="w-3.5 h-3.5 text-[#60a5fa]" />
            <span className="hidden md:inline">Save / Load</span>
          </button>

          {userCanExport && (
            <button
              type="button"
              onClick={() => setExportState({ open: true })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#314060] text-xs font-medium text-[#e8e3d5] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#d4a853]" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}

          {userCanCreateEvent && (
            <button
              type="button"
              onClick={() => setEventDrawerState({ open: true, event: null })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Event</span>
            </button>
          )}

          {userCanOpenSettings && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="World & Custom Calendar Settings"
              className="p-1.5 rounded-lg bg-[#161c2a] hover:bg-[#212a3e] border border-[#283247] text-[#98a4bc] hover:text-white transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Player View / Restricted Mode Banner */}
      {permissions.isPlayerView && (
        <div className="bg-[#0d9488]/18 border-b border-[#14b8a6]/35 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#99f6e4] shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              {permissions.isLockedPlayerFile ? (
                <Lock className="w-3.5 h-3.5 text-[#2dd4bf]" />
              ) : (
                <BookOpen className="w-3.5 h-3.5 text-[#2dd4bf]" />
              )}
              <strong>
                {permissions.isLockedPlayerFile ? 'Player Restricted File:' : 'Player Preview:'}
              </strong>{' '}
              {PLAYER_ACCESS_META[permissions.accessLevel].label}
            </span>

            {/* Active Player Identity Selector */}
            <div className="inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#5eead4]" />
              {lockedAssignedPlayer ? (
                <span className="font-semibold text-[#e6fffb]">
                  Player: {lockedAssignedPlayer.name}
                </span>
              ) : (
                <select
                  value={permissions.activePlayerId ?? ''}
                  onChange={(e) => setActivePlayerId(e.target.value || null)}
                  className="bg-[#0a1c1c] border border-[#14b8a6]/45 rounded px-2 py-0.5 text-[11px] text-[#e6fffb] cursor-pointer"
                  title="Choose which player identity to act as (affects folder ownership permissions)"
                >
                  <option value="">Guest Player</option>
                  {world.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      Acting as: {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* DM Simulation Access Level Switcher (only in DM preview, NOT locked files!) */}
            {!permissions.isLockedPlayerFile && (
              <select
                value={simulatedAccessLevel}
                onChange={(e) =>
                  setSimulatedAccessLevel(e.target.value as PlayerAccessLevel)
                }
                className="bg-[#0a1c1c] border border-[#14b8a6]/45 rounded px-2 py-0.5 text-[11px] text-[#e6fffb] cursor-pointer"
                title="Test different export access levels before sending to players"
              >
                <option value="read_only">Simulate: Read-Only</option>
                <option value="folder_rename">Simulate: Permitted Folder Naming</option>
                <option value="folder_contribute">Simulate: Owned Folder Contributor</option>
              </select>
            )}
          </div>

          {canUnlockDmView(permissions) && (
            <button
              type="button"
              onClick={() => setIsPlayerView(false)}
              className="underline hover:text-white cursor-pointer font-medium"
            >
              Return to DM View
            </button>
          )}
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
          folderFilterId={folderFilterId}
          searchQuery={searchQuery}
          permissions={permissions}
          onToggleTag={handleToggleTag}
          onSetSelectedTags={(ids) => {
            setSelectedTagIds(ids);
            setFocusedTagId(ids.length === 1 ? ids[0] : null);
          }}
          onFocusTagStory={handleFocusTagStory}
          onSetMatchMode={setMatchMode}
          onToggleIncludeNestedTags={() => setIncludeNestedTags((v) => !v)}
          onSetEraFilter={setEraFilterId}
          onSetFolderFilter={setFolderFilterId}
          onSetSearchQuery={setSearchQuery}
          onCreateTag={(cat) =>
            setTagModalState({ open: true, tag: null, defaultCategory: cat ?? 'character' })
          }
          onEditTag={(tag) =>
            setTagModalState({ open: true, tag, defaultCategory: tag.category })
          }
          onNestTag={handleNestTag}
          onCreateFolder={() => setFolderModalState({ open: true, folder: null })}
          onEditFolder={(folder) => setFolderModalState({ open: true, folder })}
          onRenameFolder={handleRenameFolder}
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

              {folderFilterId !== 'all' && folderMap.get(folderFilterId) && (
                <>
                  <span className="text-[#37435e]">·</span>
                  <button
                    type="button"
                    onClick={() => setFolderFilterId('all')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#d4a853]/55 bg-[#d4a853]/18 text-[11px] font-medium text-[#f8e6bd] cursor-pointer"
                    title="Clear folder filter"
                  >
                    <Folder
                      className="w-3 h-3"
                      style={{ color: folderMap.get(folderFilterId)!.color }}
                    />
                    {folderMap.get(folderFilterId)!.name}
                    <X className="w-3 h-3 opacity-80" />
                  </button>
                </>
              )}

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

            {userCanExport && (selectedTagIds.length > 0 || folderFilterId !== 'all') && (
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

          {/* Story Focus Banner */}
          {viewMode !== 'dossier' && viewMode !== 'map' && focusAnalytics && (
            <div className={viewMode === 'chronicle' ? 'max-w-4xl mx-auto' : 'max-w-6xl mx-auto'}>
              <StoryFocusBanner
                analytics={focusAnalytics}
                selectedTagIds={selectedTagIds}
                canEditTags={canEditTags(permissions)}
                canExport={userCanExport}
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
              isPlayerView={permissions.isPlayerView}
              canCreateEvents={userCanCreateEvent}
              onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
              onToggleTag={handleToggleTag}
              onCreateEvent={() => setEventDrawerState({ open: true, event: null })}
              onJumpToEvent={handleJumpToEvent}
            />
          )}

          {viewMode === 'swimlanes' && (
            <div className="max-w-full">
              <SwimlanesView
                world={world}
                events={visibleEvents}
                isPlayerView={permissions.isPlayerView}
                onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
                onFocusTagStory={handleFocusTagStory}
              />
            </div>
          )}

          {viewMode === 'map' && permissions.allowMapView && (
            <div className="max-w-7xl mx-auto">
              <MapNodeView
                world={world}
                events={visibleEvents}
                isPlayerView={permissions.isPlayerView}
                canEditMap={canEditMap(permissions)}
                onUpdateMapConfig={handleUpdateMapConfig}
                onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
                onToggleTag={handleToggleTag}
                onNotify={notify}
              />
            </div>
          )}

          {viewMode === 'dossier' && (
            <DossierView
              world={world}
              isPlayerView={permissions.isPlayerView}
              canEditTags={canEditTags(permissions)}
              canExport={userCanExport}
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
          defaultFolderId={folderFilterId !== 'all' ? folderFilterId : undefined}
          permissions={permissions}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onDuplicate={handleDuplicateEvent}
          onQuickCreateTag={handleQuickCreateTag}
          onSwitchToDmView={() => setIsPlayerView(false)}
          onClose={() => setEventDrawerState({ open: false, event: null })}
        />
      )}

      {/* Folder & Player Ownership Modal (DM Only) */}
      {folderModalState.open && canManageFoldersAndPlayers(permissions) && (
        <FolderModal
          existingFolder={folderModalState.folder}
          players={world.players}
          onSaveFolder={handleSaveFolder}
          onDeleteFolder={handleDeleteFolder}
          onAddPlayer={handleAddPlayer}
          onDeletePlayer={handleDeletePlayer}
          onClose={() => setFolderModalState({ open: false, folder: null })}
        />
      )}

      {/* Tag Create/Edit Modal (DM Only) */}
      {tagModalState.open && canEditTags(permissions) && (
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
          permissions={permissions}
          onReplaceWorld={(incoming) => {
            setWorld(incoming);
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setFolderFilterId('all');
            setSearchQuery('');
            if (incoming.accessControl?.assignedPlayerId) {
              setActivePlayerId(incoming.accessControl.assignedPlayerId);
            } else {
              setActivePlayerId(incoming.players[0]?.id ?? null);
            }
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

      {/* World & Calendar Settings Modal (DM Only) */}
      {settingsOpen && userCanOpenSettings && (
        <WorldSettingsModal
          world={world}
          onUpdateWorld={(updated) => {
            setWorld(updated);
            notify('World & calendar settings saved');
          }}
          onResetDemo={() => {
            const demo = createDemoWorld();
            setWorld(demo);
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setFolderFilterId('all');
            setSearchQuery('');
            setActivePlayerId(demo.players[0]?.id ?? null);
            notify('Restored demo world "The Shattered Marches"');
          }}
          onCreateBlankWorld={() => {
            setWorld(createBlankWorld('New World Chronicle'));
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setFolderFilterId('all');
            setSearchQuery('');
            setActivePlayerId(null);
            notify('Created a fresh blank world');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Export & Share Modal */}
      {exportState.open && userCanExport && (
        <ExportModal
          world={world}
          events={exportScope.events}
          scopeTitle={exportScope.title}
          isLockedPlayerMode={permissions.isLockedPlayerFile}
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

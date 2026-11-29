import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Eye,
  FolderSync,
  GitFork,
  Globe,
  Lock,
  Map as MapIcon,
  Plus,
  ScrollText,
  Settings,
  Share2,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { createBlankWorld, createDemoWorld } from './data/demoWorld';
import {
  CAMPAIGN_ROLE_META,
  type CampaignPlayer,
  type CharacterSheet,
  type FilterMatchMode,
  type LoreFolder,
  type PublicShareSettings,
  type Tag,
  type TimelineEvent,
  type ViewerSession,
  type ViewMode,
  type WorldMapConfig,
  type WorldProject,
} from './types';
import { computeTagStoryAnalytics, filterEvents } from './utils/filtering';
import { wouldCreateTagCycle } from './utils/nesting';
import {
  canCreateEvent,
  canCreateTagInFolder,
  canEditAnyTags,
  canEditMap,
  canEditTag,
  canExportTimeline,
  canManageFoldersAndPlayers,
  canManageShareAndAccess,
  canOpenWorldSettings,
  canRenameFolder,
  canSwitchSession,
  getEditableFoldersForCurrentUser,
  isDmOrCoDm,
  readInitialSessionFromUrl,
  resolvePermissionContext,
} from './utils/permissions';
import { loadWorldFromStorage, saveWorldToStorage } from './utils/storage';
import { CharactersPage } from './components/CharactersPage';
import { ChronicleView } from './components/ChronicleView';
import { DossierView } from './components/DossierView';
import { EventDrawer } from './components/EventDrawer';
import { ExportModal } from './components/ExportModal';
import { FileTransferModal } from './components/FileTransferModal';
import { FolderModal } from './components/FolderModal';
import { MapNodeView } from './components/MapNodeView';
import { ShareAccessModal } from './components/ShareAccessModal';
import { StoryFocusBanner } from './components/StoryFocusBanner';
import { SwimlanesView } from './components/SwimlanesView';
import { TagModal } from './components/TagModal';
import { TagPill } from './components/TagPill';
import { TagSidebar } from './components/TagSidebar';
import { WorldSettingsModal } from './components/WorldSettingsModal';

export default function App() {
  const [world, setWorld] = useState<WorldProject>(() => loadWorldFromStorage());
  const [viewMode, setViewMode] = useState<ViewMode>('chronicle');
  const [session, setSession] = useState<ViewerSession>(() =>
    readInitialSessionFromUrl(loadWorldFromStorage())
  );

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
    defaultFolderId?: string;
  }>({ open: false, tag: null });

  const [folderModalState, setFolderModalState] = useState<{
    open: boolean;
    folder: LoreFolder | null;
  }>({ open: false, folder: null });

  const [shareModalOpen, setShareModalOpen] = useState(false);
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

  // Local-first auto-save (skip overwriting DM localStorage when viewing a locked URL preview tab)
  useEffect(() => {
    if (session.isLockedSession && !world.lockedSnapshot) return;
    saveWorldToStorage(world);
  }, [world, session.isLockedSession]);

  // Resolved Website Permission Context
  const permissions = useMemo(
    () => resolvePermissionContext(world, session),
    [world, session]
  );

  const userCanManageCharacters = isDmOrCoDm(permissions);

  useEffect(() => {
    if (viewMode === 'map' && !permissions.allowMapView) {
      setViewMode('chronicle');
    }
    if (viewMode === 'characters' && !userCanManageCharacters) {
      setViewMode('chronicle');
    }
  }, [viewMode, permissions.allowMapView, userCanManageCharacters]);

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);
  const folderMap = useMemo(
    () => new Map(world.folders.map((f) => [f.id, f])),
    [world.folders]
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
      }),
    [
      world,
      selectedTagIds,
      matchMode,
      searchQuery,
      permissions.isPlayerView,
      includeNestedTags,
      eraFilterId,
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

  const totalAccessibleEvents = useMemo(
    () =>
      world.events.filter((e) => !(permissions.isPlayerView && e.visibility === 'dm_secret'))
        .length,
    [world.events, permissions.isPlayerView]
  );

  const exportScope = useMemo(() => {
    if (exportState.overrideTagId) {
      const tag = tagMap.get(exportState.overrideTagId);
      const events = filterEvents(world, {
        selectedTagIds: [exportState.overrideTagId],
        matchMode: 'AND',
        searchQuery: '',
        isPlayerView: permissions.isPlayerView,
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
      title = activeTagNames.join(matchMode === 'AND' ? ' + ' : ' / ');
    } else if (eraFilterId !== 'all') {
      const era = world.calendar.eras.find((e) => e.id === eraFilterId);
      if (era) title = `${era.name} (${era.abbreviation})`;
    }

    const eventsForExport = filterEvents(world, {
      selectedTagIds,
      matchMode,
      searchQuery,
      isPlayerView: permissions.isPlayerView,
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
    permissions.isPlayerView,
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

  const handleNestTag = (
    childTagId: string,
    newParentTagId: string | undefined,
    newFolderId?: string
  ) => {
    const child = tagMap.get(childTagId);
    if (!child || child.isSystemMajor) return;
    if (!canEditTag(child, world.folders, permissions)) return;

    const targetFolder = newFolderId ? folderMap.get(newFolderId) : folderMap.get(child.folderId);
    if (!targetFolder || !canCreateTagInFolder(targetFolder, permissions)) return;

    if (newParentTagId && wouldCreateTagCycle(childTagId, newParentTagId, world.tags)) {
      notify('Cannot nest a tag inside itself or its own sub-tag.');
      return;
    }

    setWorld((prev) => ({
      ...prev,
      tags: prev.tags.map((t) =>
        t.id === childTagId
          ? {
              ...t,
              parentTagId: newParentTagId,
              folderId: targetFolder.id,
              category: targetFolder.semanticKind,
            }
          : t
      ),
      updatedAt: new Date().toISOString(),
    }));

    if (newParentTagId) {
      const parent = tagMap.get(newParentTagId);
      notify(`Nested "${child.name}" inside "${parent?.name ?? 'parent tag'}"`);
    } else if (newFolderId && newFolderId !== child.folderId) {
      notify(`Moved "${child.name}" into folder "${targetFolder.name}"`);
    } else {
      notify(`Un-nested "${child.name}" to top level of "${targetFolder.name}"`);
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
    const remaining = world.folders.filter((f) => f.id !== folderId);
    if (remaining.length === 0) return;
    const fallback = remaining.find((f) => !f.isSystemMajor) ?? remaining[0];

    setWorld((prev) => ({
      ...prev,
      folders: remaining,
      tags: prev.tags.map((t) =>
        t.folderId === folderId
          ? { ...t, folderId: fallback.id, category: fallback.semanticKind }
          : t
      ),
      updatedAt: new Date().toISOString(),
    }));
    setFolderModalState({ open: false, folder: null });
    notify(`Deleted folder (moved any tags into "${fallback.name}")`);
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

  const handleUpdateMembers = (nextMembers: CampaignPlayer[]) => {
    if (!canManageShareAndAccess(permissions)) return;
    const validIds = new Set(nextMembers.map((m) => m.id));
    setWorld((prev) => ({
      ...prev,
      players: nextMembers,
      folders: prev.folders.map((f) =>
        f.ownerPlayerId && !validIds.has(f.ownerPlayerId)
          ? { ...f, ownerPlayerId: undefined }
          : f
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateShareSettings = (nextShare: PublicShareSettings) => {
    if (!canManageShareAndAccess(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      shareSettings: nextShare,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddPlayer = (player: CampaignPlayer) => {
    if (!canManageFoldersAndPlayers(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      players: [...prev.players, player],
      updatedAt: new Date().toISOString(),
    }));
    notify(`Added member "${player.name}"`);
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
    if (session.actorType === 'member' && session.memberId === playerId) {
      setSession({ actorType: 'dm' });
    }
    notify('Removed member');
  };

  const handleUpdateMapConfig = (next: WorldMapConfig) => {
    if (!canEditMap(permissions)) return;
    setWorld((prev) => ({
      ...prev,
      mapConfig: next,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveCharacter = (saved: CharacterSheet) => {
    if (!userCanManageCharacters) return;
    setWorld((prev) => {
      const exists = prev.characters.some((c) => c.id === saved.id);
      return {
        ...prev,
        characters: exists
          ? prev.characters.map((c) => (c.id === saved.id ? saved : c))
          : [...prev.characters, saved],
        updatedAt: new Date().toISOString(),
      };
    });
    notify(`Saved character "${saved.name}"`);
  };

  const handleDeleteCharacter = (characterId: string) => {
    if (!userCanManageCharacters) return;
    setWorld((prev) => ({
      ...prev,
      characters: prev.characters.filter((c) => c.id !== characterId),
      updatedAt: new Date().toISOString(),
    }));
    notify('Character deleted');
  };

  const handleDuplicateCharacter = (char: CharacterSheet) => {
    if (!userCanManageCharacters) return;
    const copy: CharacterSheet = {
      ...char,
      id: `char-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${char.name} (Copy)`,
      statBlock: char.statBlock ? { ...char.statBlock } : undefined,
    };
    setWorld((prev) => ({
      ...prev,
      characters: [...prev.characters, copy],
      updatedAt: new Date().toISOString(),
    }));
    notify(`Duplicated "${char.name}"`);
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
    const folder = folderMap.get(savedTag.folderId);
    if (!folder || !canCreateTagInFolder(folder, permissions)) return;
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
    setTagModalState({ open: false, tag: null });
    notify(`Saved tag "${savedTag.name}"`);
  };

  const handleQuickCreateTag = (tag: Tag) => {
    const folder = folderMap.get(tag.folderId);
    if (!folder || !canCreateTagInFolder(folder, permissions)) return;
    setWorld((prev) => ({
      ...prev,
      tags: [...prev.tags, tag],
      updatedAt: new Date().toISOString(),
    }));
    notify(`Created tag "${tag.name}"`);
  };

  const handleDeleteTag = (tagId: string) => {
    const target = tagMap.get(tagId);
    if (!target || !canEditTag(target, world.folders, permissions)) return;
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
    setTagModalState({ open: false, tag: null });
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

  const editableFolders = useMemo(
    () => getEditableFoldersForCurrentUser(world.folders, permissions),
    [world.folders, permissions]
  );

  const userCanCreateEvent = canCreateEvent(world.folders, permissions);
  const userCanExport = canExportTimeline(permissions);
  const userCanOpenSettings = canOpenWorldSettings(permissions);
  const userCanManageShare = canManageShareAndAccess(permissions);

  // Encoded value for the top-bar "View As" website session dropdown
  const sessionSelectValue =
    session.actorType === 'dm'
      ? 'dm'
      : session.actorType === 'public_link'
        ? 'public_link'
        : `member:${session.memberId ?? ''}`;

  const handleSessionSelectChange = (val: string) => {
    if (val === 'dm') {
      setSession({ actorType: 'dm' });
    } else if (val === 'public_link') {
      setSession({ actorType: 'public_link' });
    } else if (val.startsWith('member:')) {
      const id = val.slice('member:'.length);
      setSession({ actorType: 'member', memberId: id });
    }
  };

  const isPreviewBannerVisible = permissions.actorType !== 'dm';

  return (
    <div
      className={`h-screen w-screen flex flex-col overflow-hidden bg-[#0b0e14] text-[#e8e3d5] ${
        isPreviewBannerVisible ? 'ring-inset ring-2 ring-[#14b8a6]/45' : ''
      }`}
    >
      {/* Top Studio Header */}
      <header className="h-14 shrink-0 border-b border-[#212838] bg-[#10141d] px-4 flex items-center justify-between gap-2.5 z-30">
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
              {world.shareSettings.enabled && (
                <span
                  className="hidden xl:inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[#0d9488]/18 text-[#5eead4] border border-[#14b8a6]/35"
                  title="Public Read-Only Link enabled"
                >
                  <Globe className="w-2.5 h-2.5" />
                  Public
                </span>
              )}
            </div>
            <p className="hidden xl:block text-[11px] text-[#7c88a0] truncate max-w-[220px]">
              {world.subtitle}
            </p>
          </button>
        </div>

        {/* Center View Mode Switcher */}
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
              {
                id: 'characters',
                label: 'DM NPCs',
                icon: UserCog,
                enabled: userCanManageCharacters,
              },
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

        {/* Right Controls: Website Session Switcher, Share & Access, Save/Load, Export, New Event */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canSwitchSession(permissions) ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b0f17] px-2 py-1 border border-[#232c40]">
              <Eye className="w-3.5 h-3.5 text-[#d4a853] shrink-0 hidden md:block" />
              <select
                value={sessionSelectValue}
                onChange={(e) => handleSessionSelectChange(e.target.value)}
                className="bg-transparent text-xs font-medium text-[#ece6d8] focus:outline-none cursor-pointer max-w-[140px]"
                title="Preview the website as DM, a signed-in Campaign Member, or a Public Link Visitor"
              >
                <option value="dm" className="bg-[#121722]">
                  View: DM (Owner)
                </option>
                <option value="public_link" className="bg-[#121722]">
                  View: Public Visitor
                </option>
                {world.players.map((p) => (
                  <option key={p.id} value={`member:${p.id}`} className="bg-[#121722]">
                    As: {p.name} ({CAMPAIGN_ROLE_META[p.role].shortLabel})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d9488]/20 border border-[#14b8a6]/50 text-[11px] font-semibold text-[#99f6e4]">
              <Lock className="w-3 h-3 text-[#2dd4bf]" />
              {permissions.actorLabel}
            </span>
          )}

          {userCanManageShare && (
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              title="Manage campaign members, player roles, folder owners & public share link"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#152424] hover:bg-[#1b3030] border border-[#14b8a6]/45 text-xs font-medium text-[#99f6e4] transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#2dd4bf]" />
              <span className="hidden lg:inline">Share &amp; Access</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFileModalOpen(true)}
            title="Save timeline to a file or upload a saved .otto.json file"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#161e2e] hover:bg-[#1f2940] border border-[#2d3a55] text-xs font-medium text-[#dce3f0] transition-colors cursor-pointer"
          >
            <FolderSync className="w-3.5 h-3.5 text-[#60a5fa]" />
            <span className="hidden xl:inline">Save / Load</span>
          </button>

          {userCanExport && (
            <button
              type="button"
              onClick={() => setExportState({ open: true })}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#314060] text-xs font-medium text-[#e8e3d5] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#d4a853]" />
              <span className="hidden md:inline">Export</span>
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

      {/* Website Session / Member Preview Banner */}
      {isPreviewBannerVisible && (
        <div className="bg-[#0d9488]/18 border-b border-[#14b8a6]/35 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#99f6e4] shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5">
              {permissions.isLockedSession ? (
                <Lock className="w-3.5 h-3.5 text-[#2dd4bf]" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-[#2dd4bf]" />
              )}
              <strong>
                {permissions.isLockedSession ? 'Signed-In / Shared View:' : 'Website Preview:'}
              </strong>{' '}
              {permissions.actorLabel}
              {permissions.effectiveRole !== 'dm' && (
                <span className="px-1.5 py-0.5 rounded bg-[#0a2929] border border-[#14b8a6]/40 text-[10px] font-semibold">
                  {CAMPAIGN_ROLE_META[permissions.effectiveRole].shortLabel}
                </span>
              )}
            </span>

            <span className="text-[11px] text-[#7ec4bc]">
              {permissions.isPlayerView ? 'DM Secrets hidden' : 'Sees DM Secrets'}
              {' · '}
              {permissions.memberPermissions.canContributeOwnedFolders
                ? 'Can edit owned folders'
                : permissions.memberPermissions.canRenamePermittedFolders
                  ? 'Can rename unlocked folders'
                  : 'Strictly Read-Only'}
            </span>
          </div>

          {canSwitchSession(permissions) && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSession({ actorType: 'dm' });
                  setShareModalOpen(true);
                }}
                className="text-[#f3d48c] hover:underline cursor-pointer"
              >
                Edit Access Rules
              </button>
              <button
                type="button"
                onClick={() => setSession({ actorType: 'dm' })}
                className="underline hover:text-white cursor-pointer font-medium"
              >
                Return to DM View
              </button>
            </div>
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
          onSetSearchQuery={setSearchQuery}
          onCreateTag={(defaultFolderId) =>
            setTagModalState({ open: true, tag: null, defaultFolderId })
          }
          onEditTag={(tag) =>
            setTagModalState({ open: true, tag, defaultFolderId: tag.folderId })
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

            {userCanExport && selectedTagIds.length > 0 && (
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
          {viewMode !== 'dossier' &&
            viewMode !== 'map' &&
            viewMode !== 'characters' &&
            focusAnalytics && (
            <div className={viewMode === 'chronicle' ? 'max-w-4xl mx-auto' : 'max-w-6xl mx-auto'}>
              <StoryFocusBanner
                analytics={focusAnalytics}
                selectedTagIds={selectedTagIds}
                canEditTags={canEditTag(focusAnalytics.tag, world.folders, permissions)}
                canExport={userCanExport}
                onToggleFilterTag={handleToggleTag}
                onEditTag={(tag) =>
                  setTagModalState({ open: true, tag, defaultFolderId: tag.folderId })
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
              permissions={permissions}
              canExport={userCanExport}
              onFocusTagStory={handleFocusTagStory}
              onSelectEvent={(ev) => setEventDrawerState({ open: true, event: ev })}
              onEditTag={(tag) =>
                setTagModalState({ open: true, tag, defaultFolderId: tag.folderId })
              }
              onCreateTag={(defaultFolderId) =>
                setTagModalState({ open: true, tag: null, defaultFolderId })
              }
              onExportTagArc={(tagId) =>
                setExportState({ open: true, overrideTagId: tagId })
              }
            />
          )}

          {viewMode === 'characters' && userCanManageCharacters && (
            <CharactersPage
              world={world}
              onSaveCharacter={handleSaveCharacter}
              onDeleteCharacter={handleDeleteCharacter}
              onDuplicateCharacter={handleDuplicateCharacter}
              onFocusLinkedTag={handleFocusTagStory}
            />
          )}
        </main>
      </div>

      {/* Share & Campaign Access Modal (DM Only) */}
      {shareModalOpen && userCanManageShare && (
        <ShareAccessModal
          world={world}
          onUpdateMembers={handleUpdateMembers}
          onUpdateShareSettings={handleUpdateShareSettings}
          onUpdateFolder={handleSaveFolder}
          onPreviewAs={(nextSession) => setSession(nextSession)}
          onNotify={notify}
          onClose={() => setShareModalOpen(false)}
        />
      )}

      {/* Event Inspector / Editor Slide-Over Drawer */}
      {eventDrawerState.open && (
        <EventDrawer
          world={world}
          event={eventDrawerState.event}
          defaultTagIds={selectedTagIds}
          permissions={permissions}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onDuplicate={handleDuplicateEvent}
          onQuickCreateTag={handleQuickCreateTag}
          onSwitchToDmView={() => setSession({ actorType: 'dm' })}
          onClose={() => setEventDrawerState({ open: false, event: null })}
        />
      )}

      {/* Folder & Player Ownership Modal (DM / Co-DM) */}
      {folderModalState.open && canManageFoldersAndPlayers(permissions) && (
        <FolderModal
          existingFolder={folderModalState.folder}
          players={world.players}
          canDelete={world.folders.length > 1}
          onSaveFolder={handleSaveFolder}
          onDeleteFolder={handleDeleteFolder}
          onAddPlayer={handleAddPlayer}
          onDeletePlayer={handleDeletePlayer}
          onClose={() => setFolderModalState({ open: false, folder: null })}
        />
      )}

      {/* Tag Create/Edit Modal */}
      {tagModalState.open && canEditAnyTags(world.folders, permissions) && (
        <TagModal
          existingTag={tagModalState.tag}
          defaultFolderId={tagModalState.defaultFolderId}
          availableFolders={editableFolders}
          allTags={world.tags}
          onSave={handleSaveTag}
          onDelete={handleDeleteTag}
          onClose={() => setTagModalState({ open: false, tag: null })}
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
            setSearchQuery('');
            if (!incoming.lockedSnapshot) {
              setSession({ actorType: 'dm' });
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
            setWorld(createDemoWorld());
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setSearchQuery('');
            setSession({ actorType: 'dm' });
            notify('Restored demo world "The Shattered Marches"');
          }}
          onCreateBlankWorld={() => {
            setWorld(createBlankWorld('New World Chronicle'));
            setSelectedTagIds([]);
            setFocusedTagId(null);
            setEraFilterId('all');
            setSearchQuery('');
            setSession({ actorType: 'dm' });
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
          isLockedPlayerMode={permissions.isPlayerView}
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

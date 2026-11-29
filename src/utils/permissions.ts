import type {
  LoreFolder,
  PlayerAccessLevel,
  Tag,
  TimelineEvent,
  WorldProject,
} from '../types';

export interface PermissionContext {
  isPlayerView: boolean;
  /** True when the loaded world file is locked by the DM to Player Mode */
  isLockedPlayerFile: boolean;
  /** Effective access level when in Player View */
  accessLevel: PlayerAccessLevel;
  /** Currently active/simulated player ID (or null for anonymous/guest player) */
  activePlayerId: string | null;
  allowPlayerExports: boolean;
  allowMapView: boolean;
}

export function getEffectivePermissionContext(
  world: WorldProject,
  isPlayerView: boolean,
  simulatedAccessLevel: PlayerAccessLevel,
  activePlayerId: string | null
): PermissionContext {
  const locked = Boolean(world.accessControl?.lockedToPlayerMode);
  const effectivePlayerView = locked ? true : isPlayerView;
  const accessLevel: PlayerAccessLevel = locked
    ? world.accessControl?.accessLevel ?? 'read_only'
    : simulatedAccessLevel;

  const effectivePlayerId =
    locked && world.accessControl?.assignedPlayerId
      ? world.accessControl.assignedPlayerId
      : activePlayerId;

  return {
    isPlayerView: effectivePlayerView,
    isLockedPlayerFile: locked,
    accessLevel,
    activePlayerId: effectivePlayerId,
    allowPlayerExports: locked ? world.accessControl?.allowPlayerExports ?? true : true,
    allowMapView: locked ? world.accessControl?.allowMapView ?? true : true,
  };
}

export function isDm(ctx: PermissionContext): boolean {
  return !ctx.isPlayerView && !ctx.isLockedPlayerFile;
}

export function canUnlockDmView(ctx: PermissionContext): boolean {
  return !ctx.isLockedPlayerFile;
}

export function canOpenWorldSettings(ctx: PermissionContext): boolean {
  return isDm(ctx);
}

export function canManageFoldersAndPlayers(ctx: PermissionContext): boolean {
  return isDm(ctx);
}

export function canEditMap(ctx: PermissionContext): boolean {
  return isDm(ctx);
}

export function canExportTimeline(ctx: PermissionContext): boolean {
  if (isDm(ctx)) return true;
  return ctx.allowPlayerExports;
}

/**
 * Checks whether the current user is allowed to rename a specific Tag Folder
 * (e.g. "Regions & Kingdoms", "Characters", "Factions & Orders", or a custom folder).
 */
export function canRenameFolder(folder: LoreFolder, ctx: PermissionContext): boolean {
  if (isDm(ctx)) return true;
  if (folder.visibility === 'dm_secret') return false;
  if (ctx.accessLevel === 'read_only') return false;
  if (folder.renameAccess === 'dm_only') return false;
  if (folder.renameAccess === 'all_players') return true;
  if (folder.renameAccess === 'owner_only') {
    return Boolean(ctx.activePlayerId && folder.ownerPlayerId === ctx.activePlayerId);
  }
  return false;
}

/**
 * Returns tag folders where the current user may create/edit tags.
 * - DM: all folders.
 * - Player (`folder_contribute`): ONLY public folders owned by `activePlayerId`.
 */
export function getEditableFoldersForCurrentUser(
  folders: LoreFolder[],
  ctx: PermissionContext
): LoreFolder[] {
  if (isDm(ctx)) return folders;
  if (ctx.accessLevel !== 'folder_contribute' || !ctx.activePlayerId) return [];
  return folders.filter(
    (f) => f.visibility !== 'dm_secret' && f.ownerPlayerId === ctx.activePlayerId
  );
}

export function canCreateTagInFolder(
  folder: LoreFolder,
  ctx: PermissionContext
): boolean {
  if (isDm(ctx)) return true;
  if (folder.visibility === 'dm_secret') return false;
  return (
    ctx.accessLevel === 'folder_contribute' &&
    Boolean(ctx.activePlayerId && folder.ownerPlayerId === ctx.activePlayerId)
  );
}

export function canEditTag(
  tag: Tag,
  folders: LoreFolder[],
  ctx: PermissionContext
): boolean {
  if (isDm(ctx)) return true;
  if (tag.isSystemMajor) return false;
  const folder = folders.find((f) => f.id === tag.folderId);
  return folder ? canCreateTagInFolder(folder, ctx) : false;
}

export function canEditAnyTags(folders: LoreFolder[], ctx: PermissionContext): boolean {
  if (isDm(ctx)) return true;
  return getEditableFoldersForCurrentUser(folders, ctx).length > 0;
}

export function canDragTag(
  tag: Tag,
  folders: LoreFolder[],
  ctx: PermissionContext
): boolean {
  if (tag.isSystemMajor) return false;
  return canEditTag(tag, folders, ctx);
}

export function canCreateEvent(folders: LoreFolder[], ctx: PermissionContext): boolean {
  if (isDm(ctx)) return true;
  return getEditableFoldersForCurrentUser(folders, ctx).length > 0;
}

export function canEditEvent(
  event: TimelineEvent,
  world: Pick<WorldProject, 'folders' | 'tags'>,
  ctx: PermissionContext
): boolean {
  if (isDm(ctx)) return true;
  if (event.visibility === 'dm_secret') return false;
  if (ctx.accessLevel !== 'folder_contribute' || !ctx.activePlayerId) return false;
  const ownedFolderIds = new Set(
    getEditableFoldersForCurrentUser(world.folders, ctx).map((f) => f.id)
  );
  if (ownedFolderIds.size === 0) return false;
  const tagMap = new Map(world.tags.map((t) => [t.id, t]));
  return event.tagIds.some((id) => {
    const tag = tagMap.get(id);
    return Boolean(tag && ownedFolderIds.has(tag.folderId));
  });
}

import type {
  LoreFolder,
  PlayerAccessLevel,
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

export function canEditTags(ctx: PermissionContext): boolean {
  return isDm(ctx);
}

export function canDragNestTags(ctx: PermissionContext): boolean {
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
 * Checks whether the current user is allowed to rename a specific folder.
 * - DM can always rename any folder.
 * - Players can rename ONLY if their export/view accessLevel permits folder naming
 *   (`folder_rename` or `folder_contribute`) AND the folder's `renameAccess` grants it
 *   (`all_players`, or `owner_only` matching `activePlayerId`).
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
 * Returns folders owned by the active player where they may contribute events.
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

export function canCreateEvent(folders: LoreFolder[], ctx: PermissionContext): boolean {
  if (isDm(ctx)) return true;
  return getEditableFoldersForCurrentUser(folders, ctx).length > 0;
}

export function canEditEvent(
  event: TimelineEvent,
  folders: LoreFolder[],
  ctx: PermissionContext
): boolean {
  if (isDm(ctx)) return true;
  if (event.visibility === 'dm_secret') return false;
  if (ctx.accessLevel !== 'folder_contribute' || !ctx.activePlayerId) return false;
  if (!event.folderId) return false;
  const folder = folders.find((f) => f.id === event.folderId);
  return Boolean(
    folder &&
      folder.visibility !== 'dm_secret' &&
      folder.ownerPlayerId === ctx.activePlayerId
  );
}

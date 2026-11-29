import type {
  CampaignPlayer,
  CampaignRole,
  LoreFolder,
  MemberPermissions,
  Tag,
  TimelineEvent,
  ViewerSession,
  WorldProject,
} from '../types';

export interface PermissionContext {
  /** Session actor type ('dm' | 'member' | 'public_link') */
  actorType: ViewerSession['actorType'];
  /** True when user should see Player/Public view (hides DM secrets & swaps myths) */
  isPlayerView: boolean;
  /** True when locked by a share preview link or exported snapshot (cannot switch to DM) */
  isLockedSession: boolean;
  /** Active website member record if acting as a signed-in campaign member */
  activeMember: CampaignPlayer | null;
  /** Active player/member ID (if acting as a member) */
  activePlayerId: string | null;
  /** Effective display label for the top bar/banner */
  actorLabel: string;
  /** Effective role ('dm' | 'co_dm' | 'player' | 'viewer') */
  effectiveRole: 'dm' | CampaignRole;
  /** Granular resolved permissions for the current session */
  memberPermissions: MemberPermissions;
  allowPlayerExports: boolean;
  allowMapView: boolean;
}

const DM_PERMISSIONS: MemberPermissions = {
  canViewDmSecrets: true,
  canRenamePermittedFolders: true,
  canContributeOwnedFolders: true,
  canViewMap: true,
  canExportHandouts: true,
};

/**
 * Resolves the effective website permission context from the current world and viewer session.
 * Designed as the single auth/RBAC boundary so hooking up real website authentication
 * (Supabase, Firebase, Auth0, custom JWT) only requires populating `ViewerSession` from the backend!
 */
export function resolvePermissionContext(
  world: WorldProject,
  session: ViewerSession
): PermissionContext {
  // 1. Locked exported snapshot overrides local session switcher
  if (world.lockedSnapshot) {
    const snap = world.lockedSnapshot;
    const matchedMember = snap.memberId
      ? world.players.find((p) => p.id === snap.memberId) ?? null
      : null;
    const seesSecrets = snap.role === 'co_dm' && snap.permissions.canViewDmSecrets;

    return {
      actorType: snap.actorType,
      isPlayerView: !seesSecrets,
      isLockedSession: true,
      activeMember: matchedMember,
      activePlayerId: matchedMember?.id ?? snap.memberId ?? null,
      actorLabel:
        snap.actorType === 'public_link'
          ? 'Public Link Visitor'
          : snap.memberName ?? matchedMember?.name ?? 'Campaign Member',
      effectiveRole: snap.role,
      memberPermissions: snap.permissions,
      allowPlayerExports: snap.permissions.canExportHandouts,
      allowMapView: snap.permissions.canViewMap,
    };
  }

  // 2. DM (World Owner)
  if (session.actorType === 'dm') {
    return {
      actorType: 'dm',
      isPlayerView: false,
      isLockedSession: false,
      activeMember: null,
      activePlayerId: null,
      actorLabel: 'DM (Owner)',
      effectiveRole: 'dm',
      memberPermissions: DM_PERMISSIONS,
      allowPlayerExports: true,
      allowMapView: true,
    };
  }

  // 3. Public Share Link Visitor (anonymous website viewer)
  if (session.actorType === 'public_link') {
    const pub = world.shareSettings;
    const perms: MemberPermissions = {
      canViewDmSecrets: false,
      canRenamePermittedFolders: pub.allowPublicFolderRename,
      canContributeOwnedFolders: false,
      canViewMap: pub.allowMapView,
      canExportHandouts: pub.allowExports,
    };
    return {
      actorType: 'public_link',
      isPlayerView: true,
      isLockedSession: Boolean(session.isLockedSession),
      activeMember: null,
      activePlayerId: null,
      actorLabel: 'Public Link Visitor',
      effectiveRole: 'viewer',
      memberPermissions: perms,
      allowPlayerExports: pub.allowExports,
      allowMapView: pub.allowMapView,
    };
  }

  // 4. Signed-in Campaign Member (Co-DM, Player, or Viewer)
  const member =
    (session.memberId
      ? world.players.find((p) => p.id === session.memberId)
      : undefined) ?? null;

  if (!member) {
    // Fallback to strict read-only viewer if member not found
    return {
      actorType: 'public_link',
      isPlayerView: true,
      isLockedSession: Boolean(session.isLockedSession),
      activeMember: null,
      activePlayerId: null,
      actorLabel: 'Guest Viewer',
      effectiveRole: 'viewer',
      memberPermissions: {
        canViewDmSecrets: false,
        canRenamePermittedFolders: false,
        canContributeOwnedFolders: false,
        canViewMap: world.shareSettings.allowMapView,
        canExportHandouts: world.shareSettings.allowExports,
      },
      allowPlayerExports: world.shareSettings.allowExports,
      allowMapView: world.shareSettings.allowMapView,
    };
  }

  const seesSecrets = member.role === 'co_dm' && member.permissions.canViewDmSecrets;

  return {
    actorType: 'member',
    isPlayerView: !seesSecrets,
    isLockedSession: Boolean(session.isLockedSession),
    activeMember: member,
    activePlayerId: member.id,
    actorLabel: member.name,
    effectiveRole: member.role,
    memberPermissions: member.permissions,
    allowPlayerExports: member.permissions.canExportHandouts,
    allowMapView: member.permissions.canViewMap,
  };
}

/**
 * Reads optional website share preview parameters from the current browser URL
 * (e.g., `?share=public` or `?share=member&as=player-alex`) so the DM can test
 * live member/visitor views in another browser tab.
 */
export function readInitialSessionFromUrl(world: WorldProject): ViewerSession {
  if (typeof window === 'undefined') return { actorType: 'dm' };
  try {
    const params = new URLSearchParams(window.location.search);
    const share = params.get('share');
    if (share === 'public') {
      return { actorType: 'public_link', isLockedSession: true };
    }
    if (share === 'member') {
      const asId = params.get('as');
      if (asId && world.players.some((p) => p.id === asId)) {
        return { actorType: 'member', memberId: asId, isLockedSession: true };
      }
      return { actorType: 'public_link', isLockedSession: true };
    }
  } catch {
    // Ignore URL parse issues
  }
  return { actorType: 'dm' };
}

export function isWorldOwnerDm(ctx: PermissionContext): boolean {
  return ctx.effectiveRole === 'dm' && !ctx.isLockedSession;
}

export function isDmOrCoDm(ctx: PermissionContext): boolean {
  return ctx.effectiveRole === 'dm' || ctx.effectiveRole === 'co_dm';
}

export function canSwitchSession(ctx: PermissionContext): boolean {
  return !ctx.isLockedSession;
}

export function canOpenWorldSettings(ctx: PermissionContext): boolean {
  return isWorldOwnerDm(ctx);
}

export function canManageShareAndAccess(ctx: PermissionContext): boolean {
  return isWorldOwnerDm(ctx);
}

export function canManageFoldersAndPlayers(ctx: PermissionContext): boolean {
  return isDmOrCoDm(ctx);
}

export function canEditMap(ctx: PermissionContext): boolean {
  return isDmOrCoDm(ctx);
}

export function canExportTimeline(ctx: PermissionContext): boolean {
  if (isDmOrCoDm(ctx)) return true;
  return ctx.allowPlayerExports;
}

/**
 * Determines whether the active website session can rename a specific folder
 * (e.g., "Regions & Kingdoms", "Factions & Orders", or custom folders).
 */
export function canRenameFolder(folder: LoreFolder, ctx: PermissionContext): boolean {
  if (isDmOrCoDm(ctx)) return true;
  if (folder.visibility === 'dm_secret') return false;
  if (!ctx.memberPermissions.canRenamePermittedFolders) return false;
  if (folder.renameAccess === 'dm_only') return false;
  if (folder.renameAccess === 'all_players') return true;
  if (folder.renameAccess === 'owner_only') {
    return Boolean(ctx.activePlayerId && folder.ownerPlayerId === ctx.activePlayerId);
  }
  return false;
}

/**
 * Returns tag folders where the current user may create/edit tags.
 */
export function getEditableFoldersForCurrentUser(
  folders: LoreFolder[],
  ctx: PermissionContext
): LoreFolder[] {
  if (isDmOrCoDm(ctx)) {
    return ctx.isPlayerView
      ? folders.filter((f) => f.visibility !== 'dm_secret')
      : folders;
  }
  if (!ctx.memberPermissions.canContributeOwnedFolders || !ctx.activePlayerId) {
    return [];
  }
  return folders.filter(
    (f) => f.visibility !== 'dm_secret' && f.ownerPlayerId === ctx.activePlayerId
  );
}

export function canCreateTagInFolder(
  folder: LoreFolder,
  ctx: PermissionContext
): boolean {
  if (isDmOrCoDm(ctx)) {
    return !(ctx.isPlayerView && folder.visibility === 'dm_secret');
  }
  if (folder.visibility === 'dm_secret') return false;
  return (
    ctx.memberPermissions.canContributeOwnedFolders &&
    Boolean(ctx.activePlayerId && folder.ownerPlayerId === ctx.activePlayerId)
  );
}

export function canEditTag(
  tag: Tag,
  folders: LoreFolder[],
  ctx: PermissionContext
): boolean {
  if (isDmOrCoDm(ctx)) return true;
  if (tag.isSystemMajor) return false;
  const folder = folders.find((f) => f.id === tag.folderId);
  return folder ? canCreateTagInFolder(folder, ctx) : false;
}

export function canEditAnyTags(folders: LoreFolder[], ctx: PermissionContext): boolean {
  if (isDmOrCoDm(ctx)) return true;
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
  if (isDmOrCoDm(ctx)) return true;
  return getEditableFoldersForCurrentUser(folders, ctx).length > 0;
}

export function canEditEvent(
  event: TimelineEvent,
  world: Pick<WorldProject, 'folders' | 'tags'>,
  ctx: PermissionContext
): boolean {
  if (isDmOrCoDm(ctx)) {
    return !(ctx.isPlayerView && event.visibility === 'dm_secret');
  }
  if (event.visibility === 'dm_secret') return false;
  if (!ctx.memberPermissions.canContributeOwnedFolders || !ctx.activePlayerId) {
    return false;
  }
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

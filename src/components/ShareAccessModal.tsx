import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  Folder,
  Globe,
  Link2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_ROLE_META,
  DEFAULT_ROLE_PERMISSIONS,
  type CampaignPlayer,
  type CampaignRole,
  type FolderRenameAccess,
  type LoreFolder,
  type MemberPermissions,
  type PublicShareSettings,
  type ViewerSession,
  type WorldProject,
} from '../types';
import { slugifyFilename } from '../utils/storage';
import { FolderIcon } from './TagPill';

interface ShareAccessModalProps {
  world: WorldProject;
  onUpdateMembers: (next: CampaignPlayer[]) => void;
  onUpdateShareSettings: (next: PublicShareSettings) => void;
  onUpdateFolder: (updated: LoreFolder) => void;
  onPreviewAs: (session: ViewerSession) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type ShareTab = 'members' | 'public_link' | 'folders';

export const ShareAccessModal: React.FC<ShareAccessModalProps> = ({
  world,
  onUpdateMembers,
  onUpdateShareSettings,
  onUpdateFolder,
  onPreviewAs,
  onNotify,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ShareTab>('members');
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [newRole, setNewRole] = useState<CampaignRole>('player');
  const [newRoleNote, setNewRoleNote] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const foldersByOwner = useMemo(() => {
    const map = new Map<string, LoreFolder[]>();
    for (const f of world.folders) {
      if (!f.ownerPlayerId) continue;
      const list = map.get(f.ownerPlayerId) ?? [];
      list.push(f);
      map.set(f.ownerPlayerId, list);
    }
    return map;
  }, [world.folders]);

  const buildPreviewUrl = (query: string) => {
    if (typeof window === 'undefined') return `https://otto.world/w/${world.shareSettings.slug}`;
    return `${window.location.origin}${window.location.pathname}${query}`;
  };

  const copyText = async (text: string, key: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(msg);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Clipboard blocked — copy the link manually.');
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const palette = ['#f59e0b', '#14b8a6', '#60a5fa', '#f472b6', '#a78bfa', '#34d399'];
    const created: CampaignPlayer = {
      id: `player-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      handle: newHandle.trim() || undefined,
      color: palette[world.players.length % palette.length],
      role: newRole,
      roleNote: newRoleNote.trim() || undefined,
      permissions: { ...DEFAULT_ROLE_PERMISSIONS[newRole] },
    };
    onUpdateMembers([...world.players, created]);
    setNewName('');
    setNewHandle('');
    setNewRoleNote('');
    onNotify(`Added ${created.name} as ${CAMPAIGN_ROLE_META[newRole].shortLabel}`);
  };

  const handleRoleChange = (memberId: string, nextRole: CampaignRole) => {
    onUpdateMembers(
      world.players.map((m) =>
        m.id === memberId
          ? {
              ...m,
              role: nextRole,
              permissions: { ...DEFAULT_ROLE_PERMISSIONS[nextRole] },
            }
          : m
      )
    );
  };

  const handleToggleMemberPerm = (
    memberId: string,
    key: keyof MemberPermissions
  ) => {
    onUpdateMembers(
      world.players.map((m) =>
        m.id === memberId
          ? {
              ...m,
              permissions: {
                ...m.permissions,
                [key]: !m.permissions[key],
              },
            }
          : m
      )
    );
  };

  const handleRemoveMember = (memberId: string) => {
    onUpdateMembers(world.players.filter((m) => m.id !== memberId));
  };

  const share = world.shareSettings;
  const publicPreviewUrl = buildPreviewUrl('?share=public');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-[#2b354b] bg-[#121722] shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#222a3c] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#d4a853]" />
            <div>
              <h2 className="font-display text-xl text-[#f7f2e7]">
                Campaign Access &amp; Website Sharing
              </h2>
              <p className="text-xs text-[#8d98ae]">
                Manage member roles, per-player restrictions, folder ownership, and public share link access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-2.5 border-b border-[#222a3c] bg-[#0f131d] flex items-center gap-1">
          {(
            [
              { id: 'members', label: `Members (${world.players.length + 1})`, icon: Users },
              { id: 'folders', label: `Folder Ownership (${world.folders.length})`, icon: Folder },
              { id: 'public_link', label: 'Public Share Link', icon: Globe },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === id
                  ? 'border-[#d4a853] text-[#f8e6bd]'
                  : 'border-transparent text-[#8c97ad] hover:text-[#e8e3d5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* TAB 1: CAMPAIGN MEMBERS & ROLES */}
          {activeTab === 'members' && (
            <>
              {/* DM World Owner Row */}
              <div className="rounded-xl border border-[#d4a853]/40 bg-[#1a1711] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#d4a853]/20 border border-[#d4a853]/60 flex items-center justify-center">
                    <Crown className="w-4 h-4 text-[#d4a853]" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[#fdf2d6]">
                      You — Dungeon Master
                    </div>
                    <div className="text-[11px] text-[#baa982]">
                      Full control over world canon, DM secrets, folders, map, and member permissions.
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#d4a853]/20 text-[#f3d48c] border border-[#d4a853]/40">
                  World Owner
                </span>
              </div>

              {/* Member List */}
              <div className="space-y-2.5">
                {world.players.map((member) => {
                  const ownedFolders = foldersByOwner.get(member.id) ?? [];
                  const roleMeta = CAMPAIGN_ROLE_META[member.role];
                  const memberPreviewUrl = buildPreviewUrl(
                    `?share=member&as=${encodeURIComponent(member.id)}`
                  );

                  return (
                    <div
                      key={member.id}
                      className="rounded-xl border border-[#242d42] bg-[#0e121b] p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-[#0b0e14] shrink-0"
                            style={{ backgroundColor: member.color }}
                          >
                            {member.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#f3ede0] truncate">
                                {member.name}
                              </span>
                              {member.handle && (
                                <span className="text-[11px] font-mono-num text-[#7c88a1]">
                                  {member.handle}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8d98ae] mt-0.5">
                              {member.roleNote && <span>{member.roleNote}</span>}
                              {ownedFolders.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[#f3d48c]">
                                  · Owns:{' '}
                                  {ownedFolders.map((f) => f.name).join(', ')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(member.id, e.target.value as CampaignRole)
                            }
                            style={{ borderColor: `${roleMeta.color}66` }}
                            className="px-2.5 py-1 rounded-lg bg-[#161c2a] border text-xs font-medium text-[#f3ede0] cursor-pointer"
                          >
                            <option value="co_dm">Co-DM / Editor</option>
                            <option value="player">Player</option>
                            <option value="viewer">Read-Only Viewer</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              onPreviewAs({ actorType: 'member', memberId: member.id });
                              onClose();
                            }}
                            title={`Preview the website logged in as ${member.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#192336] hover:bg-[#23314d] border border-[#2f4166] text-[11px] text-[#99f6e4] cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            Preview
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                memberPreviewUrl,
                                member.id,
                                `Copied member preview link for ${member.name}`
                              )
                            }
                            title={`Copy local preview URL acting as ${member.name}`}
                            className="p-1.5 rounded-lg bg-[#171e2d] hover:bg-[#222c42] border border-[#2a3650] text-[#9eb0cf] hover:text-white cursor-pointer"
                          >
                            {copiedKey === member.id ? (
                              <Check className="w-3.5 h-3.5 text-[#34d399]" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member.id)}
                            title={`Remove ${member.name} from campaign`}
                            className="p-1.5 rounded-lg text-[#7c88a1] hover:text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Granular Per-Member Permission Toggles */}
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2 border-t border-[#1d2436] text-[11px] text-[#b8c1d4]">
                        {member.role === 'co_dm' ? (
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#d8b4fe]">
                            <input
                              type="checkbox"
                              checked={member.permissions.canViewDmSecrets}
                              onChange={() =>
                                handleToggleMemberPerm(member.id, 'canViewDmSecrets')
                              }
                              className="accent-[#a855f7]"
                            />
                            View DM Secrets &amp; Hidden Folders
                          </label>
                        ) : (
                          <>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={member.permissions.canRenamePermittedFolders}
                                onChange={() =>
                                  handleToggleMemberPerm(
                                    member.id,
                                    'canRenamePermittedFolders'
                                  )
                                }
                                className="accent-[#14b8a6]"
                              />
                              Rename Permitted Folders
                            </label>

                            {member.role === 'player' && (
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={member.permissions.canContributeOwnedFolders}
                                  onChange={() =>
                                    handleToggleMemberPerm(
                                      member.id,
                                      'canContributeOwnedFolders'
                                    )
                                  }
                                  className="accent-[#d4a853]"
                                />
                                Edit Inside Owned Folders
                              </label>
                            )}

                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={member.permissions.canViewMap}
                                onChange={() =>
                                  handleToggleMemberPerm(member.id, 'canViewMap')
                                }
                                className="accent-[#60a5fa]"
                              />
                              View Node Map
                            </label>

                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={member.permissions.canExportHandouts}
                                onChange={() =>
                                  handleToggleMemberPerm(member.id, 'canExportHandouts')
                                }
                                className="accent-[#60a5fa]"
                              />
                              Export Handouts
                            </label>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add / Invite Campaign Member Form */}
              <form
                onSubmit={handleAddMember}
                className="rounded-xl border border-[#242d42] bg-[#0f141e] p-4 space-y-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#d4a853]">
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Campaign Member
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Player name (e.g. Jordan)"
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                  />
                  <input
                    type="text"
                    value={newHandle}
                    onChange={(e) => setNewHandle(e.target.value)}
                    placeholder="@handle or email (opt.)"
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                  />
                  <input
                    type="text"
                    value={newRoleNote}
                    onChange={(e) => setNewRoleNote(e.target.value)}
                    placeholder="Character / note (opt.)"
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as CampaignRole)}
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                  >
                    <option value="player">Role: Player</option>
                    <option value="co_dm">Role: Co-DM</option>
                    <option value="viewer">Role: Viewer</option>
                  </select>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Campaign
                  </button>
                </div>
              </form>
            </>
          )}

          {/* TAB 2: FOLDER OWNERSHIP & NAMING MATRIX */}
          {activeTab === 'folders' && (
            <div className="space-y-3">
              <p className="text-xs text-[#95a0b5]">
                Assign different folders to different players and choose who is allowed to rename each folder on the website.
              </p>

              <div className="rounded-xl border border-[#242d42] bg-[#0e121b] divide-y divide-[#1e2638] overflow-hidden">
                {world.folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-[180px]">
                      <FolderIcon
                        icon={folder.icon}
                        iconImageUrl={folder.iconImageUrl}
                        className="w-4 h-4 shrink-0"
                        style={{ color: folder.color }}
                      />
                      <div>
                        <div className="text-xs font-semibold text-[#f3ede0]">
                          {folder.name}
                        </div>
                        <div className="text-[10px] text-[#7c88a1]">
                          {folder.visibility === 'dm_secret'
                            ? 'DM Secret Folder'
                            : 'Visible to Players'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={folder.ownerPlayerId ?? ''}
                        onChange={(e) =>
                          onUpdateFolder({
                            ...folder,
                            ownerPlayerId: e.target.value || undefined,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#161c2a] border border-[#2a344a] text-xs text-[#e8e3d5] cursor-pointer"
                        title="Assigned folder owner"
                      >
                        <option value="">Owner: DM Only</option>
                        {world.players.map((p) => (
                          <option key={p.id} value={p.id}>
                            Owner: {p.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={folder.renameAccess}
                        onChange={(e) =>
                          onUpdateFolder({
                            ...folder,
                            renameAccess: e.target.value as FolderRenameAccess,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#161c2a] border border-[#2a344a] text-xs text-[#e8e3d5] cursor-pointer"
                        title="Who can rename this folder"
                      >
                        <option value="dm_only">Naming: DM Only</option>
                        <option value="owner_only">Naming: Owner Only</option>
                        <option value="all_players">Naming: All Players</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: PUBLIC WEBSITE LINK SETTINGS */}
          {activeTab === 'public_link' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#242d42] bg-[#0e121b] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {share.enabled ? (
                      <Globe className="w-5 h-5 text-[#2dd4bf]" />
                    ) : (
                      <Lock className="w-5 h-5 text-[#94a3b8]" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-[#f3ede0]">
                        {share.enabled
                          ? 'Public Read-Only Link Enabled'
                          : 'Private World (Campaign Members Only)'}
                      </div>
                      <div className="text-xs text-[#8d98ae]">
                        {share.enabled
                          ? 'Anyone with your world link can browse public lore without editing access.'
                          : 'Only you and invited campaign members can view this world.'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateShareSettings({ ...share, enabled: !share.enabled })
                    }
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      share.enabled
                        ? 'bg-[#0d9488]/25 border-[#2dd4bf] text-[#ccfbf1]'
                        : 'bg-[#1a2234] border-[#314060] text-[#dce3f0]'
                    }`}
                  >
                    {share.enabled ? 'Public Link ON' : 'Enable Public Link'}
                  </button>
                </div>

                {/* World Slug */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] uppercase tracking-wider text-[#8c97ad] font-semibold">
                    Planned Website URL Slug
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 flex items-center rounded-lg bg-[#151b29] border border-[#2a344a] overflow-hidden">
                      <span className="px-3 py-1.5 text-xs font-mono-num text-[#7c88a1] bg-[#101520] border-r border-[#242e42]">
                        /worlds/
                      </span>
                      <input
                        type="text"
                        value={share.slug}
                        onChange={(e) =>
                          onUpdateShareSettings({
                            ...share,
                            slug: slugifyFilename(e.target.value),
                          })
                        }
                        className="flex-1 px-2.5 py-1.5 bg-transparent text-xs font-mono-num text-[#f3ede0] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          publicPreviewUrl,
                          'public-url',
                          'Copied local public-visitor preview URL!'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c2538] hover:bg-[#26334d] border border-[#324366] text-xs text-[#e8e3d5] cursor-pointer"
                    >
                      {copiedKey === 'public-url' ? (
                        <Check className="w-3.5 h-3.5 text-[#34d399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy Preview URL
                    </button>
                    <a
                      href={publicPreviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Tab
                    </a>
                  </div>
                  <p className="text-[11px] text-[#7c88a1]">
                    Clicking <strong>Open Tab</strong> opens a live locked read-only visitor preview right now in your browser (using <code>?share=public</code>).
                  </p>
                </div>

                {/* Public Visitor Restrictions */}
                <div className="pt-3 border-t border-[#1e2638] space-y-2.5">
                  <div className="text-xs font-semibold text-[#d4a853]">
                    Public Visitor Restrictions
                  </div>
                  <div className="space-y-2 text-xs text-[#cfd7e8]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={share.allowMapView}
                        onChange={(e) =>
                          onUpdateShareSettings({
                            ...share,
                            allowMapView: e.target.checked,
                          })
                        }
                        className="accent-[#14b8a6]"
                      />
                      Allow public visitors to explore the Interactive Node Map
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={share.allowExports}
                        onChange={(e) =>
                          onUpdateShareSettings({
                            ...share,
                            allowExports: e.target.checked,
                          })
                        }
                        className="accent-[#14b8a6]"
                      />
                      Allow public visitors to export handouts (Markdown, CSV, HTML, PNG)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={share.allowPublicFolderRename}
                        onChange={(e) =>
                          onUpdateShareSettings({
                            ...share,
                            allowPublicFolderRename: e.target.checked,
                          })
                        }
                        className="accent-[#14b8a6]"
                      />
                      Allow public visitors to rename folders marked &ldquo;All Players&rdquo;
                    </label>
                  </div>

                  <div className="rounded-lg border border-[#14b8a6]/35 bg-[#0a1919] px-3 py-2 text-[11px] text-[#99f6e4] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#2dd4bf] shrink-0" />
                    DM Secrets, DM Notes, DM-Secret Folders, and Hidden Map Nodes are always stripped for Public Visitors and Players.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#222a3c] bg-[#0e121b] flex items-center justify-between text-[11px] text-[#7c88a1]">
          <span>
            Ready for website auth — all role &amp; permission checks run through a single session boundary.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[#1d2536] hover:bg-[#273248] text-xs font-medium text-[#e8e3d5] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

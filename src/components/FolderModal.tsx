import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Plus,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PRESET_TAG_COLORS,
  type CampaignPlayer,
  type FolderIconKind,
  type FolderRenameAccess,
  type LoreFolder,
  type TagCategory,
} from '../types';
import { FolderIcon } from './TagPill';

const ICON_CHOICES: Array<{ id: FolderIconKind; label: string; kind: TagCategory }> = [
  { id: 'map_pin', label: 'Regions', kind: 'region' },
  { id: 'user', label: 'Characters', kind: 'character' },
  { id: 'shield', label: 'Factions', kind: 'faction' },
  { id: 'sparkles', label: 'Arcs / Relics', kind: 'theme' },
  { id: 'crown', label: 'Crown / Major', kind: 'major' },
  { id: 'folder', label: 'Folder', kind: 'theme' },
  { id: 'book', label: 'Lore / Codex', kind: 'theme' },
  { id: 'compass', label: 'Atlas', kind: 'region' },
  { id: 'flame', label: 'Wars / Magic', kind: 'theme' },
  { id: 'skull', label: 'Threats', kind: 'faction' },
];

interface FolderModalProps {
  existingFolder?: LoreFolder | null;
  players: CampaignPlayer[];
  canDelete?: boolean;
  onSaveFolder: (folder: LoreFolder) => void;
  onDeleteFolder?: (folderId: string) => void;
  onAddPlayer: (player: CampaignPlayer) => void;
  onDeletePlayer: (playerId: string) => void;
  onClose: () => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  existingFolder,
  players,
  canDelete = true,
  onSaveFolder,
  onDeleteFolder,
  onAddPlayer,
  onDeletePlayer,
  onClose,
}) => {
  const [name, setName] = useState(existingFolder?.name ?? '');
  const [description, setDescription] = useState(existingFolder?.description ?? '');
  const [color, setColor] = useState(existingFolder?.color ?? '#d4a853');
  const [icon, setIcon] = useState<FolderIconKind>(existingFolder?.icon ?? 'folder');
  const [semanticKind, setSemanticKind] = useState<TagCategory>(
    existingFolder?.semanticKind ?? 'theme'
  );
  const [ownerPlayerId, setOwnerPlayerId] = useState(existingFolder?.ownerPlayerId ?? '');
  const [renameAccess, setRenameAccess] = useState<FolderRenameAccess>(
    existingFolder?.renameAccess ?? 'dm_only'
  );
  const [visibility, setVisibility] = useState<'public' | 'dm_secret'>(
    existingFolder?.visibility ?? 'public'
  );

  const [showPlayerManager, setShowPlayerManager] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState('');

  const handleQuickAddPlayer = () => {
    const trimmed = newPlayerName.trim();
    if (!trimmed) return;
    const palette = ['#f59e0b', '#14b8a6', '#60a5fa', '#f472b6', '#a78bfa', '#34d399'];
    const created: CampaignPlayer = {
      id: `player-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      role: 'player',
      roleNote: newPlayerRole.trim() || undefined,
      color: palette[players.length % palette.length],
      permissions: { ...DEFAULT_ROLE_PERMISSIONS.player },
    };
    onAddPlayer(created);
    setOwnerPlayerId(created.id);
    setNewPlayerName('');
    setNewPlayerRole('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    onSaveFolder({
      id:
        existingFolder?.id ??
        `folder-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      color,
      icon,
      semanticKind: existingFolder?.isSystemMajor ? 'major' : semanticKind,
      description: description.trim() || undefined,
      ownerPlayerId: ownerPlayerId || undefined,
      renameAccess,
      visibility: existingFolder?.isSystemMajor ? 'public' : visibility,
      isSystemMajor: existingFolder?.isSystemMajor,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-[#2b354b] bg-[#131824] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#222a3c]">
          <div className="flex items-center gap-2">
            <FolderIcon icon={icon} className="w-4 h-4" style={{ color }} />
            <h2 className="font-display text-lg text-[#f5efe0]">
              {existingFolder ? `Folder Settings — ${existingFolder.name}` : 'Create New Tag Folder'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Folder Name */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
              Folder Name (Named by DM)
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Regions & Kingdoms, Noble Houses, Deities..."
              className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-[#2b3449] text-sm text-[#f3ede0] placeholder-[#5d687d] focus:outline-none focus:border-[#d4a853]"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
              Folder Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What kind of tags belong inside this folder?"
              className="w-full px-3 py-1.5 rounded-lg bg-[#0d111a] border border-[#2b3449] text-xs text-[#f3ede0] placeholder-[#5d687d] focus:outline-none focus:border-[#d4a853]"
            />
          </div>

          {/* Folder Icon Picker */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Folder Icon
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {ICON_CHOICES.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => {
                    setIcon(choice.id);
                    if (!existingFolder) setSemanticKind(choice.kind);
                  }}
                  className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border text-[10px] transition-colors cursor-pointer ${
                    icon === choice.id
                      ? 'bg-[#d4a853]/20 border-[#d4a853] text-[#f8e6bd]'
                      : 'bg-[#0e121b] border-[#252e42] text-[#95a1b8] hover:text-white'
                  }`}
                >
                  <FolderIcon icon={choice.id} className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{choice.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Assign Folder Owner */}
          <div className="rounded-xl border border-[#242d40] bg-[#0e121b] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#d4a853] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                Folder Owner (Player Assignment)
              </label>
              <button
                type="button"
                onClick={() => setShowPlayerManager((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] text-[#60a5fa] hover:underline cursor-pointer"
              >
                <Users className="w-3 h-3" />
                {showPlayerManager ? 'Hide Players' : `Manage Players (${players.length})`}
              </button>
            </div>

            <select
              value={ownerPlayerId}
              onChange={(e) => setOwnerPlayerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#151b29] border border-[#2a344a] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
            >
              <option value="">DM Owned (No Player Owner)</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.roleNote ? ` — ${p.roleNote}` : ''}
                </option>
              ))}
            </select>

            {showPlayerManager && (
              <div className="pt-2.5 border-t border-[#1e2638] space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    placeholder="Player name (e.g. Jordan)"
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                  />
                  <input
                    type="text"
                    value={newPlayerRole}
                    onChange={(e) => setNewPlayerRole(e.target.value)}
                    placeholder="Character / Role (opt.)"
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddPlayer}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#232d42] hover:bg-[#2d3a55] border border-[#3a4a6b] text-xs text-[#f3d48c] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {players.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {players.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-[#2a344a] bg-[#151b29] text-[11px] text-[#dce3f0]"
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}
                        <button
                          type="button"
                          onClick={() => {
                            if (ownerPlayerId === p.id) setOwnerPlayerId('');
                            onDeletePlayer(p.id);
                          }}
                          className="text-[#7e8aa1] hover:text-[#f87171] cursor-pointer"
                          title={`Remove ${p.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Player Naming Permission */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Folder Naming Access (Who Can Rename This Folder?)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'dm_only',
                    label: 'DM Only',
                    icon: Lock,
                    desc: 'Locked from players',
                  },
                  {
                    id: 'owner_only',
                    label: 'Folder Owner',
                    icon: UserCheck,
                    desc: 'Assigned player only',
                  },
                  {
                    id: 'all_players',
                    label: 'All Players',
                    icon: Unlock,
                    desc: 'Any player can name',
                  },
                ] as const
              ).map(({ id, label, icon: Icon, desc }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRenameAccess(id)}
                  className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                    renameAccess === id
                      ? 'bg-[#d4a853]/18 border-[#d4a853]/70 text-[#f8e6bd]'
                      : 'bg-[#0e121b] border-[#252e42] text-[#98a3b8] hover:border-[#374461]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </div>
                  <div className="text-[10px] opacity-75 mt-0.5">{desc}</div>
                </button>
              ))}
            </div>
            {renameAccess === 'owner_only' && !ownerPlayerId && (
              <p className="text-[11px] text-[#fbbf24] mt-1">
                Tip: Pick a Folder Owner above so that player gets rename access.
              </p>
            )}
          </div>

          {/* Folder Visibility */}
          {!existingFolder?.isSystemMajor && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                  visibility === 'public'
                    ? 'bg-[#0d9488]/18 border-[#14b8a6]/60 text-[#99f6e4]'
                    : 'bg-[#0e121b] border-[#252e42] text-[#98a3b8]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Visible to Players
              </button>
              <button
                type="button"
                onClick={() => setVisibility('dm_secret')}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                  visibility === 'dm_secret'
                    ? 'bg-[#a855f7]/20 border-[#a855f7]/60 text-[#e9d5ff]'
                    : 'bg-[#0e121b] border-[#252e42] text-[#98a3b8]'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                DM Secret Folder
              </button>
            </div>
          )}

          {/* Color Accent */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Folder Color Accent
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_TAG_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                    color === c
                      ? 'scale-115 ring-2 ring-white ring-offset-2 ring-offset-[#131824]'
                      : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#222a3c]">
            {existingFolder &&
            onDeleteFolder &&
            canDelete &&
            !existingFolder.isSystemMajor ? (
              <button
                type="button"
                onClick={() => onDeleteFolder(existingFolder.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Folder
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[#a7b2c7] hover:text-white hover:bg-[#222a3c] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] cursor-pointer"
              >
                {existingFolder ? 'Save Folder' : 'Create Folder'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

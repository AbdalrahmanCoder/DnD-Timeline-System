import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  ImagePlus,
  Lock,
  Pencil,
  Plus,
  Route,
  Search,
  Shield,
  Swords,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  createDefaultStatBlock,
  type CharacterSheet,
  type CharacterStatBlock,
  type WorldProject,
} from '../types';
import { processUploadedImage } from '../utils/images';

interface CharactersPageProps {
  world: WorldProject;
  onSaveCharacter: (character: CharacterSheet) => void;
  onDeleteCharacter: (characterId: string) => void;
  onDuplicateCharacter: (character: CharacterSheet) => void;
  onFocusLinkedTag: (tagId: string) => void;
}

function formatMod(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

const KIND_LABELS: Record<CharacterSheet['kind'], { label: string; color: string }> = {
  npc: { label: 'NPC', color: '#60a5fa' },
  pc: { label: 'PC', color: '#34d399' },
  monster: { label: 'Monster / Boss', color: '#f87171' },
};

export const CharactersPage: React.FC<CharactersPageProps> = ({
  world,
  onSaveCharacter,
  onDeleteCharacter,
  onDuplicateCharacter,
  onFocusLinkedTag,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | CharacterSheet['kind']>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    world.characters[0]?.id ?? null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [creatingNew, setCreatingNew] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return world.characters.filter((c) => {
      if (kindFilter !== 'all' && c.kind !== kindFilter) return false;
      if (!q) return true;
      return [c.name, c.title ?? '', c.raceOrType ?? '', c.affiliation ?? '', c.description]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [world.characters, search, kindFilter]);

  const selectedCharacter = useMemo(
    () => world.characters.find((c) => c.id === selectedId) ?? null,
    [world.characters, selectedId]
  );

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);

  const handleStartNew = () => {
    setCreatingNew(true);
    setIsEditing(true);
    setSelectedId(null);
  };

  return (
    <div className="max-w-6xl mx-auto pb-16 space-y-4">
      {/* DM-Only Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#232c40] bg-[#121722] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#d4a853]/18 border border-[#d4a853]/45 flex items-center justify-center">
            <User className="w-4 h-4 text-[#d4a853]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg text-[#f7f2e7]">
                DM NPC &amp; Character Studio
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#a855f7]/18 text-[#d8b4fe] border border-[#a855f7]/40">
                <Lock className="w-2.5 h-2.5" />
                DM Only
              </span>
            </div>
            <p className="text-xs text-[#8d98ae]">
              Create NPCs, party characters, or bosses with portraits and optional D&amp;D stat blocks.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleStartNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New NPC / Character
        </button>
      </div>

      {/* Two-column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Roster List */}
        <div className="lg:col-span-4 rounded-2xl border border-[#232c40] bg-[#111622] overflow-hidden">
          <div className="p-3 border-b border-[#20283a] space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7d889e] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search NPCs & characters..."
                className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-[#171c28] border border-[#273044] text-xs text-[#ebe5d8] placeholder-[#68738a] focus:outline-none focus:border-[#d4a853]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7d889e] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[#0b0f17] p-0.5 rounded-lg border border-[#232c40]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'npc', label: 'NPCs' },
                  { id: 'pc', label: 'PCs' },
                  { id: 'monster', label: 'Boss' },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setKindFilter(id)}
                  className={`py-1 rounded text-[11px] font-medium cursor-pointer ${
                    kindFilter === id
                      ? 'bg-[#d4a853]/22 text-[#f8e6bd]'
                      : 'text-[#8490a8] hover:text-[#dce2ee]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[68vh] overflow-y-auto p-2 space-y-1.5">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6e7a92]">
                No NPCs or characters yet. Click <strong>New NPC / Character</strong> to create one.
              </div>
            ) : (
              filtered.map((char) => {
                const active = !creatingNew && selectedId === char.id;
                const kindMeta = KIND_LABELS[char.kind];
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => {
                      setCreatingNew(false);
                      setIsEditing(false);
                      setSelectedId(char.id);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                      active
                        ? 'bg-[#1b2335] border-[#d4a853]/60'
                        : 'bg-[#141926] border-[#212a3d] hover:border-[#344363]'
                    }`}
                  >
                    {char.imageUrl ? (
                      <img
                        src={char.imageUrl}
                        alt={char.name}
                        className="w-11 h-11 rounded-lg object-cover border border-[#323f5c] shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-[#1d2536] border border-[#2d3954] flex items-center justify-center text-xs font-bold text-[#d4a853] shrink-0">
                        {char.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-sm font-semibold text-[#f5efe0] truncate">
                          {char.name}
                        </span>
                        <span
                          className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0"
                          style={{
                            color: kindMeta.color,
                            backgroundColor: `${kindMeta.color}20`,
                          }}
                        >
                          {kindMeta.label}
                        </span>
                      </div>
                      {char.title && (
                        <div className="text-[11px] text-[#8d99b0] truncate mt-0.5">
                          {char.title}
                        </div>
                      )}
                      {char.includeStatBlock && (
                        <div className="inline-flex items-center gap-1 text-[10px] text-[#d4a853] mt-1">
                          <Swords className="w-2.5 h-2.5" />
                          Stat Block
                          {char.statBlock?.challengeRating
                            ? ` · CR ${char.statBlock.challengeRating}`
                            : ''}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail Sheet OR Character Editor */}
        <div className="lg:col-span-8 rounded-2xl border border-[#232c40] bg-[#121722] overflow-hidden">
          {creatingNew || (isEditing && selectedCharacter) ? (
            <CharacterEditorForm
              key={creatingNew ? 'new' : selectedCharacter!.id}
              existing={creatingNew ? null : selectedCharacter}
              world={world}
              onSave={(saved) => {
                onSaveCharacter(saved);
                setSelectedId(saved.id);
                setCreatingNew(false);
                setIsEditing(false);
              }}
              onCancel={() => {
                setCreatingNew(false);
                setIsEditing(false);
                if (!selectedId && world.characters[0]) {
                  setSelectedId(world.characters[0].id);
                }
              }}
            />
          ) : !selectedCharacter ? (
            <div className="p-12 text-center space-y-3">
              <User className="w-10 h-10 text-[#d4a853]/60 mx-auto" />
              <h3 className="font-display text-xl text-[#f5efe0]">
                Select or Create an NPC / Character
              </h3>
              <p className="text-xs text-[#8d98ae] max-w-md mx-auto">
                Keep portraits, lore profiles, DM secrets, and optional D&amp;D stat blocks organized privately on your DM sheet.
              </p>
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Character
              </button>
            </div>
          ) : (
            <div className="p-6 space-y-5">
              {/* Top Profile Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#212a3d] pb-5">
                <div className="flex items-start gap-4 min-w-0">
                  {selectedCharacter.imageUrl ? (
                    <img
                      src={selectedCharacter.imageUrl}
                      alt={selectedCharacter.name}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-[#d4a853]/60 shrink-0 shadow-lg"
                    />
                  ) : (
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#182032] border border-[#2d3a55] flex items-center justify-center font-display text-2xl text-[#d4a853] shrink-0">
                      {selectedCharacter.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                        style={{
                          color: KIND_LABELS[selectedCharacter.kind].color,
                          backgroundColor: `${KIND_LABELS[selectedCharacter.kind].color}20`,
                        }}
                      >
                        {KIND_LABELS[selectedCharacter.kind].label}
                      </span>
                      {selectedCharacter.affiliation && (
                        <span className="text-xs text-[#9ea8bc]">
                          {selectedCharacter.affiliation}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-2xl text-[#f8f3e6]">
                      {selectedCharacter.name}
                    </h3>
                    {selectedCharacter.title && (
                      <p className="text-sm text-[#d4a853] italic">
                        {selectedCharacter.title}
                      </p>
                    )}
                    {selectedCharacter.raceOrType && (
                      <p className="text-xs text-[#8d99b0]">
                        {selectedCharacter.raceOrType}
                      </p>
                    )}
                    {selectedCharacter.linkedTagId &&
                      tagMap.get(selectedCharacter.linkedTagId) && (
                        <button
                          type="button"
                          onClick={() =>
                            onFocusLinkedTag(selectedCharacter.linkedTagId!)
                          }
                          className="inline-flex items-center gap-1.5 mt-1 text-xs text-[#60a5fa] hover:underline cursor-pointer"
                        >
                          <Route className="w-3.5 h-3.5" />
                          View Timeline Arc:{' '}
                          {tagMap.get(selectedCharacter.linkedTagId)!.name}
                        </button>
                      )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateCharacter(selectedCharacter)}
                    title="Duplicate character"
                    className="p-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#2d3a55] text-[#b8c1d4] hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = world.characters.find(
                        (c) => c.id !== selectedCharacter.id
                      );
                      onDeleteCharacter(selectedCharacter.id);
                      setSelectedId(next?.id ?? null);
                    }}
                    title="Delete character"
                    className="p-1.5 rounded-lg bg-[#23191e] hover:bg-[#332028] border border-[#4a2b34] text-[#fca5a5] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Bio / Description */}
              {selectedCharacter.description && (
                <div>
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-[#8c97ad] mb-1.5">
                    Biography &amp; Roleplay Notes
                  </div>
                  <p className="text-sm text-[#dce2ee] leading-relaxed whitespace-pre-wrap">
                    {selectedCharacter.description}
                  </p>
                </div>
              )}

              {/* DM Secret Notes */}
              {selectedCharacter.dmNotes && (
                <div className="rounded-xl bg-[#1b1526] border border-[#a855f7]/35 px-4 py-3 text-xs text-[#d6c2ee] flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#c084fc] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold uppercase tracking-wider text-[10px] text-[#c084fc] block mb-0.5">
                      DM Secrets &amp; Plot Hooks
                    </span>
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {selectedCharacter.dmNotes}
                    </p>
                  </div>
                </div>
              )}

              {/* Optional D&D Stat Block Display */}
              {selectedCharacter.includeStatBlock && selectedCharacter.statBlock && (
                <div className="rounded-xl border-2 border-[#d4a853]/45 bg-gradient-to-b from-[#1a1610] to-[#121622] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[#d4a853]/40 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#d4a853]" />
                      <h4 className="font-display text-lg text-[#f7dca0]">
                        {selectedCharacter.name} — Stat Block
                      </h4>
                    </div>
                    {selectedCharacter.statBlock.challengeRating && (
                      <span className="font-mono-num text-xs font-bold px-2.5 py-0.5 rounded bg-[#d4a853]/20 text-[#f7dca0] border border-[#d4a853]/40">
                        CR {selectedCharacter.statBlock.challengeRating}
                      </span>
                    )}
                  </div>

                  {/* AC / HP / Speed */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-lg bg-[#0d111a] border border-[#262f44] px-3 py-2">
                      <span className="text-[10px] uppercase tracking-wider text-[#d4a853] block">
                        Armor Class
                      </span>
                      <span className="font-semibold text-[#f3ede0]">
                        {selectedCharacter.statBlock.armorClass}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#0d111a] border border-[#262f44] px-3 py-2">
                      <span className="text-[10px] uppercase tracking-wider text-[#d4a853] block">
                        Hit Points
                      </span>
                      <span className="font-semibold text-[#f3ede0]">
                        {selectedCharacter.statBlock.hitPoints}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#0d111a] border border-[#262f44] px-3 py-2">
                      <span className="text-[10px] uppercase tracking-wider text-[#d4a853] block">
                        Speed
                      </span>
                      <span className="font-semibold text-[#f3ede0]">
                        {selectedCharacter.statBlock.speed}
                      </span>
                    </div>
                  </div>

                  {/* 6 Ability Scores */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {(
                      [
                        ['STR', selectedCharacter.statBlock.str],
                        ['DEX', selectedCharacter.statBlock.dex],
                        ['CON', selectedCharacter.statBlock.con],
                        ['INT', selectedCharacter.statBlock.int],
                        ['WIS', selectedCharacter.statBlock.wis],
                        ['CHA', selectedCharacter.statBlock.cha],
                      ] as const
                    ).map(([label, score]) => (
                      <div
                        key={label}
                        className="rounded-lg bg-[#0d111a] border border-[#2b3449] py-2 px-1 text-center"
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a853]">
                          {label}
                        </div>
                        <div className="font-mono-num text-base font-bold text-[#f7f2e7]">
                          {score}
                        </div>
                        <div className="font-mono-num text-[11px] text-[#9eb0cf]">
                          ({formatMod(score)})
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Secondary Details */}
                  <div className="space-y-1 text-xs text-[#d2d9e8] border-y border-[#2b3347] py-2.5">
                    {selectedCharacter.statBlock.savingThrows && (
                      <div>
                        <strong className="text-[#f3d48c]">Saving Throws:</strong>{' '}
                        {selectedCharacter.statBlock.savingThrows}
                      </div>
                    )}
                    {selectedCharacter.statBlock.skills && (
                      <div>
                        <strong className="text-[#f3d48c]">Skills:</strong>{' '}
                        {selectedCharacter.statBlock.skills}
                      </div>
                    )}
                    {selectedCharacter.statBlock.senses && (
                      <div>
                        <strong className="text-[#f3d48c]">Senses:</strong>{' '}
                        {selectedCharacter.statBlock.senses}
                      </div>
                    )}
                    {selectedCharacter.statBlock.languages && (
                      <div>
                        <strong className="text-[#f3d48c]">Languages:</strong>{' '}
                        {selectedCharacter.statBlock.languages}
                      </div>
                    )}
                  </div>

                  {/* Traits / Actions / Reactions */}
                  {selectedCharacter.statBlock.traits && (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#d4a853] mb-1">
                        Traits
                      </div>
                      <p className="text-xs text-[#dce2ee] leading-relaxed whitespace-pre-wrap">
                        {selectedCharacter.statBlock.traits}
                      </p>
                    </div>
                  )}

                  {selectedCharacter.statBlock.actions && (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#d4a853] mb-1">
                        Actions
                      </div>
                      <p className="text-xs text-[#dce2ee] leading-relaxed whitespace-pre-wrap">
                        {selectedCharacter.statBlock.actions}
                      </p>
                    </div>
                  )}

                  {selectedCharacter.statBlock.reactions && (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#d4a853] mb-1">
                        Reactions
                      </div>
                      <p className="text-xs text-[#dce2ee] leading-relaxed whitespace-pre-wrap">
                        {selectedCharacter.statBlock.reactions}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Character & Optional Stat Block Editor Form ─── */

interface CharacterEditorFormProps {
  existing: CharacterSheet | null;
  world: WorldProject;
  onSave: (character: CharacterSheet) => void;
  onCancel: () => void;
}

const CharacterEditorForm: React.FC<CharacterEditorFormProps> = ({
  existing,
  world,
  onSave,
  onCancel,
}) => {
  const [name, setName] = useState(existing?.name ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [kind, setKind] = useState<CharacterSheet['kind']>(existing?.kind ?? 'npc');
  const [raceOrType, setRaceOrType] = useState(existing?.raceOrType ?? '');
  const [affiliation, setAffiliation] = useState(existing?.affiliation ?? '');
  const [linkedTagId, setLinkedTagId] = useState(existing?.linkedTagId ?? '');
  const [imageUrl, setImageUrl] = useState(existing?.imageUrl ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [dmNotes, setDmNotes] = useState(existing?.dmNotes ?? '');
  const [includeStatBlock, setIncludeStatBlock] = useState(
    Boolean(existing?.includeStatBlock)
  );
  const [statBlock, setStatBlock] = useState<CharacterStatBlock>(
    existing?.statBlock ?? createDefaultStatBlock()
  );
  const [imgError, setImgError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    try {
      const dataUrl = await processUploadedImage(file, {
        maxWidth: 520,
        maxHeight: 520,
        preserveTransparency: true,
      });
      setImageUrl(dataUrl);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Failed to upload image.');
    }
    e.target.value = '';
  };

  const patchStats = (patch: Partial<CharacterStatBlock>) => {
    setStatBlock((prev) => ({ ...prev, ...patch }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    onSave({
      id: existing?.id ?? `char-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      title: title.trim() || undefined,
      kind,
      raceOrType: raceOrType.trim() || undefined,
      affiliation: affiliation.trim() || undefined,
      linkedTagId: linkedTagId || undefined,
      imageUrl: imageUrl.trim() || undefined,
      description: description.trim(),
      dmNotes: dmNotes.trim() || undefined,
      includeStatBlock,
      statBlock: includeStatBlock ? statBlock : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-[#212a3d] pb-3">
        <h3 className="font-display text-xl text-[#f7f2e7]">
          {existing ? `Edit ${existing.name}` : 'Create New NPC / Character'}
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Character Portrait Upload */}
      <div className="flex items-center gap-4 rounded-xl border border-[#242d40] bg-[#0e121b] p-3.5">
        <div className="w-20 h-20 rounded-xl border-2 border-[#d4a853]/50 bg-[#151c2a] flex items-center justify-center overflow-hidden shrink-0">
          {imageUrl ? (
            <img src={imageUrl} alt={name || 'Portrait'} className="w-full h-full object-cover" />
          ) : (
            <User className="w-8 h-8 text-[#64708a]" />
          )}
        </div>
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#e8e3d5]">Character Portrait Image</div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-xs text-[#f3d48c] cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {imageUrl ? 'Replace Portrait' : 'Upload Character Image'}
            </button>
            {imageUrl && (
              <button
                type="button"
                onClick={() => setImageUrl('')}
                className="px-2.5 py-1.5 rounded-lg text-xs text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          {imgError && <p className="text-[11px] text-[#f87171]">{imgError}</p>}
        </div>
      </div>

      {/* Identity Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
            Character Name *
          </label>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., General Markus von Wolfgrädt"
            className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-sm text-[#f5efe0] focus:outline-none focus:border-[#d4a853]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
            Title / Role
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Field Marshal of Rosenmark"
            className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-sm text-[#f5efe0] focus:outline-none focus:border-[#d4a853]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#b8c1d4] mb-1">Type</label>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as CharacterSheet['kind'])}
            className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0]"
          >
            <option value="npc">NPC</option>
            <option value="pc">Player Character (PC)</option>
            <option value="monster">Monster / Boss</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
            Race / Creature Type &amp; Alignment
          </label>
          <input
            type="text"
            value={raceOrType}
            onChange={(e) => setRaceOrType(e.target.value)}
            placeholder="e.g., Human · Lawful Neutral"
            className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
            Affiliation / Faction
          </label>
          <input
            type="text"
            value={affiliation}
            onChange={(e) => setAffiliation(e.target.value)}
            placeholder="e.g., Iron Wolf Regiment"
            className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
            Link to Timeline Tag (Optional)
          </label>
          <select
            value={linkedTagId}
            onChange={(e) => setLinkedTagId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0]"
          >
            <option value="">None</option>
            {world.tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bio & DM Notes */}
      <div>
        <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
          Biography, Personality &amp; Appearance
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Background, motivations, voice notes, mannerisms..."
          className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-sm text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
        />
      </div>

      <div>
        <label className="flex items-center gap-1.5 text-xs font-medium text-[#d8b4fe] mb-1">
          <Lock className="w-3.5 h-3.5 text-[#c084fc]" />
          DM Secret Notes
        </label>
        <textarea
          rows={2}
          value={dmNotes}
          onChange={(e) => setDmNotes(e.target.value)}
          placeholder="Hidden motives, betrayals, quest triggers..."
          className="w-full px-3 py-2 rounded-lg bg-[#171222] border border-[#a855f7]/35 text-xs text-[#e5d5f8]"
        />
      </div>

      {/* Optional Stat Block Toggle & Editor */}
      <div className="rounded-xl border border-[#29344c] bg-[#0e121b] p-4 space-y-4">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#d4a853]" />
            <div>
              <div className="text-xs font-semibold text-[#f3ede0]">
                Include Stat Block (Optional)
              </div>
              <div className="text-[11px] text-[#8490a8]">
                Toggle on for combat-ready NPCs, bosses, or companions.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={includeStatBlock}
            onChange={(e) => setIncludeStatBlock(e.target.checked)}
            className="w-4 h-4 accent-[#d4a853] cursor-pointer"
          />
        </label>

        {includeStatBlock && (
          <div className="space-y-3.5 pt-3 border-t border-[#1e2638]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Armor Class
                </label>
                <input
                  type="text"
                  value={statBlock.armorClass}
                  onChange={(e) => patchStats({ armorClass: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Hit Points
                </label>
                <input
                  type="text"
                  value={statBlock.hitPoints}
                  onChange={(e) => patchStats({ hitPoints: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Speed
                </label>
                <input
                  type="text"
                  value={statBlock.speed}
                  onChange={(e) => patchStats({ speed: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  CR / Level
                </label>
                <input
                  type="text"
                  value={statBlock.challengeRating ?? ''}
                  onChange={(e) => patchStats({ challengeRating: e.target.value })}
                  placeholder="e.g., 5 (1,800 XP)"
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
            </div>

            {/* Ability Scores */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(
                [
                  ['str', 'STR'],
                  ['dex', 'DEX'],
                  ['con', 'CON'],
                  ['int', 'INT'],
                  ['wis', 'WIS'],
                  ['cha', 'CHA'],
                ] as const
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="rounded-lg bg-[#151c2a] border border-[#2a344a] p-2 text-center"
                >
                  <label className="block text-[10px] font-bold text-[#d4a853] mb-1">
                    {label}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={statBlock[key]}
                    onChange={(e) =>
                      patchStats({ [key]: Number(e.target.value) || 10 })
                    }
                    className="w-full text-center font-mono-num text-sm font-bold bg-[#0c1018] border border-[#29344c] rounded py-1 text-[#f7f2e7]"
                  />
                  <span className="text-[10px] font-mono-num text-[#8d99b0]">
                    {formatMod(statBlock[key])}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Saving Throws
                </label>
                <input
                  type="text"
                  value={statBlock.savingThrows ?? ''}
                  onChange={(e) => patchStats({ savingThrows: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Skills
                </label>
                <input
                  type="text"
                  value={statBlock.skills ?? ''}
                  onChange={(e) => patchStats({ skills: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Senses
                </label>
                <input
                  type="text"
                  value={statBlock.senses ?? ''}
                  onChange={(e) => patchStats({ senses: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                  Languages
                </label>
                <input
                  type="text"
                  value={statBlock.languages ?? ''}
                  onChange={(e) => patchStats({ languages: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                Traits &amp; Passives
              </label>
              <textarea
                rows={2}
                value={statBlock.traits ?? ''}
                onChange={(e) => patchStats({ traits: e.target.value })}
                placeholder="Special features, resistances, auras..."
                className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                Actions
              </label>
              <textarea
                rows={3}
                value={statBlock.actions ?? ''}
                onChange={(e) => patchStats({ actions: e.target.value })}
                placeholder="Multiattack, weapon attacks, spells..."
                className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase text-[#8c97ad] mb-1">
                Reactions / Legendary Actions
              </label>
              <textarea
                rows={2}
                value={statBlock.reactions ?? ''}
                onChange={(e) => patchStats({ reactions: e.target.value })}
                placeholder="Parry, counterspell, opportunity abilities..."
                className="w-full px-2.5 py-1.5 rounded bg-[#151c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#212a3d]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-1.5 rounded-lg text-xs font-medium text-[#a7b2c7] hover:text-white hover:bg-[#1e2638] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] cursor-pointer"
        >
          {existing ? 'Save Character' : 'Create Character'}
        </button>
      </div>
    </form>
  );
};

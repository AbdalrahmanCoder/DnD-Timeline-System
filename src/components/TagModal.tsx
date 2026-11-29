import React, { useMemo, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import {
  PRESET_TAG_COLORS,
  type LoreFolder,
  type Tag,
} from '../types';
import { processUploadedImage } from '../utils/images';
import { wouldCreateTagCycle } from '../utils/nesting';
import { FolderIcon } from './TagPill';

interface TagModalProps {
  existingTag?: Tag | null;
  defaultFolderId?: string;
  availableFolders: LoreFolder[];
  allTags: Tag[];
  onSave: (tag: Tag) => void;
  onDelete?: (tagId: string) => void;
  onClose: () => void;
}

export const TagModal: React.FC<TagModalProps> = ({
  existingTag,
  defaultFolderId,
  availableFolders,
  allTags,
  onSave,
  onDelete,
  onClose,
}) => {
  const initialFolder =
    availableFolders.find((f) => f.id === (existingTag?.folderId ?? defaultFolderId)) ??
    availableFolders.find((f) => !f.isSystemMajor) ??
    availableFolders[0];

  const [name, setName] = useState(existingTag?.name ?? '');
  const [folderId, setFolderId] = useState(initialFolder?.id ?? '');
  const [color, setColor] = useState(
    existingTag?.color ?? initialFolder?.color ?? '#d4a853'
  );
  const [description, setDescription] = useState(existingTag?.description ?? '');
  const [parentTagId, setParentTagId] = useState(existingTag?.parentTagId ?? '');
  const [imageUrl, setImageUrl] = useState(existingTag?.imageUrl ?? '');
  const [imgError, setImgError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedFolder =
    availableFolders.find((f) => f.id === folderId) ?? initialFolder;

  const folderNameById = useMemo(
    () => new Map(availableFolders.map((f) => [f.id, f.name])),
    [availableFolders]
  );

  const availableParents = useMemo(() => {
    return allTags
      .filter((candidate) => {
        if (!existingTag) return true;
        return !wouldCreateTagCycle(existingTag.id, candidate.id, allTags);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allTags, existingTag]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    try {
      const dataUrl = await processUploadedImage(file, {
        maxWidth: 420,
        maxHeight: 420,
        preserveTransparency: true,
      });
      setImageUrl(dataUrl);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Failed to load image.');
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !selectedFolder) return;

    onSave({
      id: existingTag?.id ?? `tag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      folderId: selectedFolder.id,
      category: selectedFolder.semanticKind,
      color,
      description: description.trim(),
      parentTagId: !existingTag?.isSystemMajor && parentTagId ? parentTagId : undefined,
      isSystemMajor: existingTag?.isSystemMajor ?? Boolean(selectedFolder.isSystemMajor),
      imageUrl: imageUrl.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md max-h-[92vh] flex flex-col rounded-xl border border-[#2b3449] bg-[#131824] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#222a3c]">
          <h2 className="font-display text-lg text-[#f5efe0]">
            {existingTag ? `Edit Tag — ${existingTag.name}` : 'Create Lore Tag'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Portrait / Crest Image Import */}
          <div className="flex items-center gap-4 rounded-xl border border-[#242d40] bg-[#0e121b] p-3">
            <div
              className="w-16 h-16 rounded-xl border-2 flex items-center justify-center overflow-hidden shrink-0 bg-[#151c2a]"
              style={{ borderColor: `${color}88` }}
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={name || 'Tag portrait'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FolderIcon
                  icon={selectedFolder?.icon ?? 'folder'}
                  iconImageUrl={selectedFolder?.iconImageUrl}
                  className="w-6 h-6"
                  style={{ color }}
                />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="text-xs font-medium text-[#e8e3d5]">
                {selectedFolder?.semanticKind === 'character'
                  ? 'Character Portrait'
                  : 'Tag Emblem / Image'}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#f3d48c] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {imageUrl ? 'Replace Image' : 'Import Image'}
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="px-2 py-1 rounded-md text-[11px] text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              {imgError && <p className="text-[11px] text-[#f87171]">{imgError}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Tag Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Markus von Wolfgrädt, Florence, Iron Wolf Regiment..."
              className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-[#2b3449] text-sm text-[#f3ede0] placeholder-[#5d687d] focus:outline-none focus:border-[#d4a853]"
            />
          </div>

          {/* Folder Selector */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Folder
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {availableFolders.map((f) => {
                const active = folderId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFolderId(f.id);
                      if (!existingTag) setColor(f.color);
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition-all cursor-pointer ${
                      active
                        ? 'bg-[#d4a853]/18 border-[#d4a853]/70 text-[#f8e6bd]'
                        : 'bg-[#0e121b] border-[#252e42] text-[#a7b2c7] hover:border-[#374461]'
                    }`}
                  >
                    <FolderIcon
                      icon={f.icon}
                      iconImageUrl={f.iconImageUrl}
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: f.color }}
                    />
                    <span className="truncate">{f.name}</span>
                  </button>
                );
              })}
            </div>
            {selectedFolder?.description && (
              <p className="text-[11px] text-[#7c879d] mt-1.5">
                {selectedFolder.description}
              </p>
            )}
          </div>

          {!existingTag?.isSystemMajor && availableParents.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
                Nested Inside Parent Tag{' '}
                <span className="text-[#6d788f]">(Or drag tags in the sidebar)</span>
              </label>
              <select
                value={parentTagId}
                onChange={(e) => setParentTagId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-[#2b3449] text-sm text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
              >
                <option value="">None (Top-level inside folder)</option>
                {availableParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{folderNameById.get(p.folderId) ?? p.category}] {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Color Accent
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
                  aria-label={`Color ${c}`}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-7 h-7 rounded bg-transparent border border-[#2b3449] cursor-pointer"
                title="Pick custom hex color"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
              Dossier Bio / Notes
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief lore description shown in the Story Arc banner and Dossier view..."
              className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-[#2b3449] text-sm text-[#f3ede0] placeholder-[#5d687d] focus:outline-none focus:border-[#d4a853] resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#222a3c]">
            {existingTag && onDelete && !existingTag.isSystemMajor ? (
              <button
                type="button"
                onClick={() => onDelete(existingTag.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#f87171] hover:bg-[#f87171]/15 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Tag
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
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] transition-colors cursor-pointer"
              >
                {existingTag ? 'Save Changes' : 'Create Tag'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

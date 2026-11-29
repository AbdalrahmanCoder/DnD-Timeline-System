import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  Folder,
  GitBranch,
  HelpCircle,
  ImagePlus,
  Lock,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  TAG_CATEGORY_META,
  type EventVisibility,
  type Tag,
  type TagCategory,
  type TimelineEvent,
  type WorldDate,
  type WorldProject,
} from '../types';
import { formatDateRange } from '../utils/calendar';
import { getEffectiveSummary } from '../utils/filtering';
import { processUploadedImage } from '../utils/images';
import {
  canEditEvent,
  canEditTags,
  canUnlockDmView,
  getEditableFoldersForCurrentUser,
  isDm,
  type PermissionContext,
} from '../utils/permissions';
import { CategoryIcon, TagPill } from './TagPill';

interface EventDrawerProps {
  world: WorldProject;
  event: TimelineEvent | null;
  defaultTagIds?: string[];
  defaultFolderId?: string;
  permissions: PermissionContext;
  onSave: (event: TimelineEvent) => void;
  onDelete: (eventId: string) => void;
  onDuplicate: (event: TimelineEvent) => void;
  onQuickCreateTag: (tag: Tag) => void;
  onSwitchToDmView: () => void;
  onClose: () => void;
}

const TAG_GROUPS: TagCategory[] = ['major', 'character', 'region', 'faction', 'theme'];

export const EventDrawer: React.FC<EventDrawerProps> = ({
  world,
  event,
  defaultTagIds = [],
  defaultFolderId,
  permissions,
  onSave,
  onDelete,
  onDuplicate,
  onQuickCreateTag,
  onSwitchToDmView,
  onClose,
}) => {
  const userIsDm = isDm(permissions);
  const editableFolders = useMemo(
    () => getEditableFoldersForCurrentUser(world.folders, permissions),
    [world.folders, permissions]
  );

  const canModifyThisEvent = event
    ? canEditEvent(event, world.folders, permissions)
    : userIsDm || editableFolders.length > 0;

  const defaultEraId = world.calendar.eras[1]?.id ?? world.calendar.eras[0]?.id ?? 'era-1';
  const initialFolderId =
    event?.folderId ??
    (defaultFolderId &&
    editableFolders.some((f) => f.id === defaultFolderId)
      ? defaultFolderId
      : !userIsDm
        ? editableFolders[0]?.id ?? ''
        : '');

  const [title, setTitle] = useState(event?.title ?? '');
  const [subtitle, setSubtitle] = useState(event?.subtitle ?? '');
  const [locationNote, setLocationNote] = useState(event?.locationNote ?? '');
  const [folderId, setFolderId] = useState(initialFolderId);
  const [visibility, setVisibility] = useState<EventVisibility>(
    event?.visibility ?? 'public'
  );
  const [startDate, setStartDate] = useState<WorldDate>(
    event?.startDate ?? { eraId: defaultEraId, year: 820, month: 1 }
  );
  const [hasEndDate, setHasEndDate] = useState(Boolean(event?.endDate));
  const [endDate, setEndDate] = useState<WorldDate>(
    event?.endDate ?? { eraId: defaultEraId, year: 821, month: 1 }
  );
  const [parentEventId, setParentEventId] = useState(event?.parentEventId ?? '');
  const [tagIds, setTagIds] = useState<string[]>(event?.tagIds ?? defaultTagIds);
  const [summary, setSummary] = useState(event?.summary ?? '');
  const [mythSummary, setMythSummary] = useState(event?.mythSummary ?? '');
  const [dmNotes, setDmNotes] = useState(event?.dmNotes ?? '');
  const [imageUrl, setImageUrl] = useState(event?.imageUrl ?? '');
  const [imageCaption, setImageCaption] = useState(event?.imageCaption ?? '');
  const [imgError, setImgError] = useState<string | null>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  const [newTagName, setNewTagName] = useState('');
  const [newTagCategory, setNewTagCategory] = useState<TagCategory>('character');

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);
  const folderMap = useMemo(
    () => new Map(world.folders.map((f) => [f.id, f])),
    [world.folders]
  );

  const parentCandidates = useMemo(
    () =>
      world.events.filter(
        (e) => e.id !== event?.id && !(permissions.isPlayerView && e.visibility === 'dm_secret')
      ),
    [world.events, event?.id, permissions.isPlayerView]
  );

  const toggleTagId = (id: string) => {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError(null);
    try {
      const dataUrl = await processUploadedImage(file, {
        maxWidth: 960,
        maxHeight: 640,
      });
      setImageUrl(dataUrl);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Failed to process image.');
    }
    e.target.value = '';
  };

  const handleInlineCreateTag = () => {
    if (!canEditTags(permissions)) return;
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    const created: Tag = {
      id: `tag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      category: newTagCategory,
      color: TAG_CATEGORY_META[newTagCategory].defaultColor,
      description: '',
      isSystemMajor: newTagCategory === 'major',
    };
    onQuickCreateTag(created);
    setTagIds((prev) => [...prev, created.id]);
    setNewTagName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canModifyThisEvent) return;

    const saved: TimelineEvent = {
      id: event?.id ?? `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      locationNote: locationNote.trim() || undefined,
      folderId: folderId || undefined,
      visibility: userIsDm ? visibility : 'public',
      startDate: {
        ...startDate,
        year: Number(startDate.year) || 1,
        month: startDate.month ? Number(startDate.month) : undefined,
        day: startDate.month && startDate.day ? Number(startDate.day) : undefined,
      },
      endDate: hasEndDate
        ? {
            ...endDate,
            year: Number(endDate.year) || 1,
            month: endDate.month ? Number(endDate.month) : undefined,
            day: endDate.month && endDate.day ? Number(endDate.day) : undefined,
          }
        : undefined,
      parentEventId: parentEventId || undefined,
      tagIds,
      summary: summary.trim(),
      mythSummary:
        userIsDm && visibility === 'myth' ? mythSummary.trim() || undefined : undefined,
      dmNotes: userIsDm ? dmNotes.trim() || undefined : event?.dmNotes,
      imageUrl: imageUrl.trim() || undefined,
      imageCaption: imageUrl.trim() ? imageCaption.trim() || undefined : undefined,
    };

    onSave(saved);
  };

  // Read-Only Lore Inspection Mode (for Restricted Players or Player Preview on non-owned events)
  if (!canModifyThisEvent && event) {
    const { text, isMythVersion } = getEffectiveSummary(event, true);
    const evTags = event.tagIds
      .map((id) => tagMap.get(id))
      .filter((t): t is Tag => Boolean(t));
    const parent = event.parentEventId
      ? world.events.find((e) => e.id === event.parentEventId)
      : undefined;
    const folder = event.folderId ? folderMap.get(event.folderId) : undefined;

    return (
      <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
        <div className="w-full max-w-lg h-full bg-[#121722] border-l border-[#273147] shadow-2xl flex flex-col">
          <div className="px-5 py-4 border-b border-[#222a3c] flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5eead4] bg-[#0d9488]/15 border border-[#0d9488]/40 px-2.5 py-1 rounded-full">
              <Eye className="w-3.5 h-3.5" />
              Player Lore Record (Read-Only)
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {event.imageUrl && (
              <figure className="rounded-xl overflow-hidden border border-[#27324a] bg-[#0b0e15]">
                <img
                  src={event.imageUrl}
                  alt={event.imageCaption || event.title}
                  className="w-full max-h-60 object-cover"
                />
                {event.imageCaption && (
                  <figcaption className="px-3 py-1.5 text-[11px] text-[#98a4bc] italic border-t border-[#1e2638]">
                    {event.imageCaption}
                  </figcaption>
                )}
              </figure>
            )}

            <div>
              <div className="font-mono-num text-xs font-semibold text-[#d4a853] mb-1">
                {formatDateRange(event.startDate, event.endDate, world.calendar, 'standard')}
              </div>
              <h2 className="font-display text-2xl text-[#f7f2e7]">{event.title}</h2>
              {event.subtitle && (
                <p className="text-sm text-[#9aa6bc] italic mt-0.5">{event.subtitle}</p>
              )}
            </div>

            {(event.locationNote || parent || folder) && (
              <div className="flex flex-wrap gap-3 text-xs text-[#a9b4c9]">
                {folder && folder.visibility !== 'dm_secret' && (
                  <span className="inline-flex items-center gap-1.5">
                    <Folder className="w-3.5 h-3.5" style={{ color: folder.color }} />
                    {folder.name}
                  </span>
                )}
                {event.locationNote && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#d4a853]" />
                    {event.locationNote}
                  </span>
                )}
                {parent && parent.visibility !== 'dm_secret' && (
                  <span className="inline-flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[#7dd3fc]" />
                    Part of: {parent.title}
                  </span>
                )}
              </div>
            )}

            {isMythVersion && (
              <div className="rounded-lg bg-[#201b12] border border-[#f59e0b]/35 px-3 py-2 text-xs text-[#f6d992]">
                Recorded as official chronicle or regional rumor.
              </div>
            )}

            <p className="text-sm text-[#dce1ec] leading-relaxed whitespace-pre-wrap">
              {text}
            </p>

            {evTags.length > 0 && (
              <div className="pt-3 border-t border-[#222a3c]">
                <div className="text-[11px] uppercase tracking-wider text-[#7e8aa1] font-semibold mb-2">
                  Associated Characters, Regions &amp; Tags
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {evTags.map((t) => (
                    <TagPill key={t.id} tag={t} size="sm" />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-[#222a3c] bg-[#0e121b] flex items-center justify-between">
            {canUnlockDmView(permissions) ? (
              <>
                <span className="text-xs text-[#838fa6]">
                  Editing is disabled in Player View.
                </span>
                <button
                  type="button"
                  onClick={onSwitchToDmView}
                  className="px-3 py-1.5 rounded-lg bg-[#1d2536] hover:bg-[#273248] border border-[#344260] text-xs font-medium text-[#f3d48c] cursor-pointer"
                >
                  Switch to DM View
                </button>
              </>
            ) : (
              <span className="text-xs text-[#7f8ba3] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#5eead4]" />
                Read-only player chronicle — editing restricted by DM.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-xl h-full bg-[#121722] border-l border-[#273147] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#222a3c] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg text-[#f7f2e7]">
              {event ? 'Edit Chronicle Event' : 'Chronicle New Event'}
            </h2>
            <p className="text-[11px] text-[#8490a8]">
              {userIsDm
                ? 'Tag characters, regions, assign a folder, or import scene artwork.'
                : 'Player Contributor: adding/editing public lore inside your owned folder.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="event-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          {/* Event Image Upload */}
          <div className="rounded-xl border border-[#242d40] bg-[#0e121b] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9ea8bc]">
                Event Illustration / Image (Optional)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#f3d48c] cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {imageUrl ? 'Replace Image' : 'Import Image'}
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl('');
                      setImageCaption('');
                    }}
                    className="px-2 py-1 rounded-md text-[11px] text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={imgInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
              />
            </div>

            {imageUrl && (
              <div className="space-y-2">
                <img
                  src={imageUrl}
                  alt={imageCaption || title || 'Event preview'}
                  className="w-full max-h-44 object-cover rounded-lg border border-[#29344d]"
                />
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Optional image caption (e.g. 'The Iron Wolves crossing Sunbridge at dawn')"
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#e8e3d5] placeholder-[#606c84] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
            )}
            {imgError && <p className="text-[11px] text-[#f87171]">{imgError}</p>}
          </div>

          {/* Title, Subtitle, Location & Folder */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
                Event Title *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Battle of Sunbridge"
                className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-sm text-[#f5efe0] placeholder-[#5a657b] focus:outline-none focus:border-[#d4a853]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
                  Subtitle / Type
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g., Battle I · Opening Offensive"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0] placeholder-[#5a657b] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
                  Location Note
                </label>
                <input
                  type="text"
                  value={locationNote}
                  onChange={(e) => setLocationNote(e.target.value)}
                  placeholder="e.g., Sunbridge Crossing, Florence"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0] placeholder-[#5a657b] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
            </div>

            {/* Lore Folder Dropdown */}
            {editableFolders.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
                  Lore Folder
                </label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                >
                  {userIsDm && <option value="">Unfiled (No Folder)</option>}
                  {editableFolders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                      {f.visibility === 'dm_secret' ? ' (DM Secret)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Custom Calendar Date Picker */}
          <div className="rounded-xl border border-[#242d40] bg-[#0e121b] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#d4a853]">
                Start Date ({world.calendar.name})
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#9ea8bc] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(startDate.isApproximate)}
                  onChange={(e) =>
                    setStartDate((d) => ({ ...d, isApproximate: e.target.checked }))
                  }
                  className="rounded border-[#344260] accent-[#d4a853]"
                />
                Circa (~Approx)
              </label>
            </div>

            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-4">
                <label className="block text-[10px] text-[#7f8ba3] mb-1">Era</label>
                <select
                  value={startDate.eraId}
                  onChange={(e) =>
                    setStartDate((d) => ({ ...d, eraId: e.target.value }))
                  }
                  className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                >
                  {world.calendar.eras.map((er) => (
                    <option key={er.id} value={er.id}>
                      {er.abbreviation} · {er.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] text-[#7f8ba3] mb-1">Year</label>
                <input
                  type="number"
                  value={startDate.year}
                  onChange={(e) =>
                    setStartDate((d) => ({ ...d, year: Number(e.target.value) }))
                  }
                  className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs font-mono-num text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] text-[#7f8ba3] mb-1">Month</label>
                <select
                  value={startDate.month ?? ''}
                  onChange={(e) =>
                    setStartDate((d) => ({
                      ...d,
                      month: e.target.value ? Number(e.target.value) : undefined,
                      day: e.target.value ? d.day : undefined,
                    }))
                  }
                  className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                >
                  <option value="">(None)</option>
                  {world.calendar.months.map((m, idx) => (
                    <option key={`${m}-${idx}`} value={idx + 1}>
                      {idx + 1}. {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] text-[#7f8ba3] mb-1">Day</label>
                <input
                  type="number"
                  min={1}
                  max={world.calendar.daysPerMonth}
                  disabled={!startDate.month}
                  value={startDate.day ?? ''}
                  onChange={(e) =>
                    setStartDate((d) => ({
                      ...d,
                      day: e.target.value ? Number(e.target.value) : undefined,
                    }))
                  }
                  placeholder="—"
                  className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs font-mono-num text-[#f3ede0] disabled:opacity-40 focus:outline-none focus:border-[#d4a853]"
                />
              </div>
            </div>

            <div className="pt-1 border-t border-[#1c2333]">
              <label className="inline-flex items-center gap-2 text-xs text-[#b8c1d4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasEndDate}
                  onChange={(e) => {
                    setHasEndDate(e.target.checked);
                    if (e.target.checked && !event?.endDate) {
                      setEndDate({ ...startDate, year: startDate.year + 1 });
                    }
                  }}
                  className="rounded accent-[#d4a853]"
                />
                Multi-Date Time Span (e.g., War timeframe or Siege duration)
              </label>

              {hasEndDate && (
                <div className="grid grid-cols-12 gap-2 mt-2.5">
                  <div className="col-span-4">
                    <select
                      value={endDate.eraId}
                      onChange={(e) =>
                        setEndDate((d) => ({ ...d, eraId: e.target.value }))
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                    >
                      {world.calendar.eras.map((er) => (
                        <option key={er.id} value={er.id}>
                          {er.abbreviation} · {er.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      value={endDate.year}
                      onChange={(e) =>
                        setEndDate((d) => ({ ...d, year: Number(e.target.value) }))
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs font-mono-num text-[#f3ede0]"
                    />
                  </div>
                  <div className="col-span-3">
                    <select
                      value={endDate.month ?? ''}
                      onChange={(e) =>
                        setEndDate((d) => ({
                          ...d,
                          month: e.target.value ? Number(e.target.value) : undefined,
                          day: e.target.value ? d.day : undefined,
                        }))
                      }
                      className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0]"
                    >
                      <option value="">(None)</option>
                      {world.calendar.months.map((m, idx) => (
                        <option key={`${m}-${idx}`} value={idx + 1}>
                          {idx + 1}. {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min={1}
                      max={world.calendar.daysPerMonth}
                      disabled={!endDate.month}
                      value={endDate.day ?? ''}
                      onChange={(e) =>
                        setEndDate((d) => ({
                          ...d,
                          day: e.target.value ? Number(e.target.value) : undefined,
                        }))
                      }
                      placeholder="—"
                      className="w-full px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs font-mono-num text-[#f3ede0] disabled:opacity-40"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sub-Branching Parent Event */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
              Parent Event / War Arc{' '}
              <span className="text-[#6d788f]">(Optional sub-branch link)</span>
            </label>
            <select
              value={parentEventId}
              onChange={(e) => setParentEventId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
            >
              <option value="">None (Standalone / Auto-nest by overlapping dates)</option>
              {parentCandidates.map((cand) => (
                <option key={cand.id} value={cand.id}>
                  {cand.title}
                </option>
              ))}
            </select>
          </div>

          {/* Multi-Tag Association Picker */}
          <div className="rounded-xl border border-[#242d40] bg-[#0e121b] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#d4a853]">
                Associated Tags ({tagIds.length})
              </span>
              <span className="text-[10px] text-[#7c879d]">
                Associate Characters, Regions, Nations, or Major scope
              </span>
            </div>

            <div className="space-y-2.5">
              {TAG_GROUPS.map((cat) => {
                const catTags = world.tags.filter((t) => t.category === cat);
                if (catTags.length === 0) return null;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#7e8aa1] font-semibold">
                      <CategoryIcon category={cat} className="w-3 h-3" />
                      {TAG_CATEGORY_META[cat].plural}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {catTags.map((tag) => {
                        const active = tagIds.includes(tag.id);
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() => toggleTagId(tag.id)}
                            style={{
                              borderColor: active ? tag.color : '#283247',
                              backgroundColor: active ? `${tag.color}2b` : '#141a26',
                              color: active ? '#fff8eb' : '#9ca7bd',
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium transition-all cursor-pointer hover:brightness-120"
                          >
                            {tag.imageUrl ? (
                              <img
                                src={tag.imageUrl}
                                alt={tag.name}
                                className="w-3.5 h-3.5 rounded-full object-cover"
                              />
                            ) : (
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: tag.color }}
                              />
                            )}
                            {tag.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {canEditTags(permissions) && (
              <div className="pt-2.5 border-t border-[#1e2638] flex flex-wrap gap-1.5">
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInlineCreateTag();
                    }
                  }}
                  placeholder="Quick-create new tag (e.g. General Otto)..."
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#f3ede0] placeholder-[#606c84] focus:outline-none focus:border-[#d4a853]"
                />
                <select
                  value={newTagCategory}
                  onChange={(e) => setNewTagCategory(e.target.value as TagCategory)}
                  className="px-2 py-1.5 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#d6dce8]"
                >
                  <option value="character">Character</option>
                  <option value="region">Region</option>
                  <option value="faction">Faction</option>
                  <option value="theme">Arc / Relic</option>
                  <option value="major">Major</option>
                </select>
                <button
                  type="button"
                  onClick={handleInlineCreateTag}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#232d42] hover:bg-[#2d3a55] border border-[#3a4a6b] text-xs font-medium text-[#f3d48c] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            )}
          </div>

          {/* Visibility Mode (DM only) */}
          {userIsDm && (
            <div>
              <label className="block text-xs font-medium text-[#b8c1d4] mb-1.5">
                Player Visibility &amp; Spoiler Layer
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'public', label: 'Public Lore', icon: Eye, desc: 'Shown to everyone' },
                    {
                      id: 'myth',
                      label: 'Myth vs. Truth',
                      icon: HelpCircle,
                      desc: 'Players see rumor',
                    },
                    {
                      id: 'dm_secret',
                      label: 'DM Secret',
                      icon: EyeOff,
                      desc: 'Hidden from players',
                    },
                  ] as const
                ).map(({ id, label, icon: Icon, desc }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setVisibility(id)}
                    className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                      visibility === id
                        ? id === 'dm_secret'
                          ? 'bg-[#a855f7]/20 border-[#a855f7]/70 text-[#e9d5ff]'
                          : id === 'myth'
                            ? 'bg-[#f59e0b]/18 border-[#f59e0b]/70 text-[#fde68a]'
                            : 'bg-[#0d9488]/18 border-[#0d9488]/70 text-[#99f6e4]'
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
            </div>
          )}

          {/* Lore Text Fields */}
          <div>
            <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
              {userIsDm && visibility === 'myth'
                ? 'True History (Shown in DM View)'
                : 'Chronicle Description'}
            </label>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe what happened, key commanders, turning points, and consequences..."
              className="w-full px-3 py-2 rounded-lg bg-[#0c1018] border border-[#2b3449] text-sm text-[#f3ede0] placeholder-[#5a657b] focus:outline-none focus:border-[#d4a853]"
            />
          </div>

          {userIsDm && visibility === 'myth' && (
            <div>
              <label className="block text-xs font-medium text-[#fcd34d] mb-1">
                Official Myth / Rumor (Shown in Player View &amp; Player Exports)
              </label>
              <textarea
                rows={3}
                value={mythSummary}
                onChange={(e) => setMythSummary(e.target.value)}
                placeholder="What do commoners, history books, or propaganda claim happened?"
                className="w-full px-3 py-2 rounded-lg bg-[#1c170f] border border-[#f59e0b]/40 text-sm text-[#f8e6bd] placeholder-[#8c784d] focus:outline-none focus:border-[#fbbf24]"
              />
            </div>
          )}

          {userIsDm && (
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#d8b4fe] mb-1">
                <Lock className="w-3.5 h-3.5 text-[#c084fc]" />
                DM Secret Notes (Always stripped in Player View &amp; Safe Exports)
              </label>
              <textarea
                rows={2}
                value={dmNotes}
                onChange={(e) => setDmNotes(e.target.value)}
                placeholder="Hidden motives, campaign hooks, secret conspiracies..."
                className="w-full px-3 py-2 rounded-lg bg-[#171222] border border-[#a855f7]/35 text-xs text-[#e5d5f8] placeholder-[#7a6494] focus:outline-none focus:border-[#c084fc]"
              />
            </div>
          )}
        </form>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#222a3c] bg-[#0e121b] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {event && userIsDm && (
              <>
                <button
                  type="button"
                  onClick={() => onDelete(event.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(event)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#a7b2c7] hover:text-white hover:bg-[#1e2638] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[#a7b2c7] hover:text-white hover:bg-[#1e2638] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="event-editor-form"
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] transition-colors cursor-pointer"
            >
              {event ? 'Save Event' : 'Add to Timeline'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

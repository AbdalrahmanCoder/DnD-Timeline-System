import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  FolderUp,
  GitMerge,
  Replace,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { TimelineEvent, WorldProject } from '../types';
import { buildShareableWorldFile } from '../utils/exporters';
import {
  downloadTextFile,
  isValidWorldProject,
  mergeWorldProjects,
  slugifyFilename,
} from '../utils/storage';

interface FileTransferModalProps {
  world: WorldProject;
  filteredEvents: TimelineEvent[];
  filterScopeTitle?: string;
  onReplaceWorld: (incoming: WorldProject) => void;
  onMergeWorld: (merged: WorldProject, summaryMsg: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const FileTransferModal: React.FC<FileTransferModalProps> = ({
  world,
  filteredEvents,
  filterScopeTitle,
  onReplaceWorld,
  onMergeWorld,
  onNotify,
  onClose,
}) => {
  const [draggingFile, setDraggingFile] = useState(false);
  const [parsedWorld, setParsedWorld] = useState<WorldProject | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasFilterSlice = Boolean(
    filterScopeTitle && filteredEvents.length !== world.events.length
  );

  const handleSaveFullWorld = () => {
    const filename = `${slugifyFilename(world.name)}.otto.json`;
    downloadTextFile(filename, JSON.stringify(world, null, 2), 'application/json');
    onNotify(`Saved full timeline file "${filename}"`);
  };

  const handleSavePlayerSafeFile = () => {
    const safeWorld = buildShareableWorldFile(world, world.events, true);
    const filename = `${slugifyFilename(world.name)}-player-safe.otto.json`;
    downloadTextFile(filename, JSON.stringify(safeWorld, null, 2), 'application/json');
    onNotify(`Saved Player-Safe timeline file "${filename}"`);
  };

  const handleSaveFilteredSlice = () => {
    const sliceWorld = buildShareableWorldFile(
      world,
      filteredEvents,
      false,
      filterScopeTitle
    );
    const filename = `${slugifyFilename(world.name)}-${slugifyFilename(
      filterScopeTitle ?? 'slice'
    )}.otto.json`;
    downloadTextFile(filename, JSON.stringify(sliceWorld, null, 2), 'application/json');
    onNotify(`Saved filtered slice "${filename}"`);
  };

  const processFile = (file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        if (!isValidWorldProject(raw)) {
          throw new Error(
            'This JSON file is missing required Otto timeline fields (name, calendar, tags, events).'
          );
        }
        setParsedWorld(raw);
        setUploadedFilename(file.name);
      } catch (err) {
        setParsedWorld(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Could not read timeline file. Ensure it is a valid .otto.json file.'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleApplyReplace = () => {
    if (!parsedWorld) return;
    onReplaceWorld({ ...parsedWorld, updatedAt: new Date().toISOString() });
    onClose();
  };

  const handleApplyMerge = () => {
    if (!parsedWorld) return;
    const { merged, addedEvents, addedTags } = mergeWorldProjects(world, parsedWorld);
    onMergeWorld(
      merged,
      `Merged "${parsedWorld.name}": +${addedEvents} events, +${addedTags} tags`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-[#2b354b] bg-[#121722] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#222a3c] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileJson className="w-5 h-5 text-[#d4a853]" />
            <div>
              <h2 className="font-display text-xl text-[#f7f2e7]">
                Save &amp; Upload Timeline File
              </h2>
              <p className="text-xs text-[#8d98ae]">
                Save your custom world, calendar, nested tags, and events to disk—or upload a saved `.otto.json` file.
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

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Section 1: Save Timeline as File */}
          <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a853]">
                1. Save Current Timeline to File
              </h3>
              <span className="font-mono-num text-[11px] text-[#7f8ba3]">
                {world.events.length} events · {world.tags.length} tags ·{' '}
                {world.calendar.eras.length} eras
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleSaveFullWorld}
                className="flex items-start gap-3 p-3 rounded-xl border border-[#d4a853]/45 bg-[#d4a853]/12 hover:bg-[#d4a853]/20 text-left transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#f3d48c] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-[#fdf2d6]">
                    Save Full World (.otto.json)
                  </div>
                  <div className="text-[11px] text-[#baa982] mt-0.5">
                    Complete backup including DM secrets, calendar &amp; nested tags.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleSavePlayerSafeFile}
                className="flex items-start gap-3 p-3 rounded-xl border border-[#14b8a6]/40 bg-[#0d9488]/12 hover:bg-[#0d9488]/20 text-left transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#5eead4] shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold text-[#ccfbf1]">
                    Save Player-Safe File (.otto.json)
                  </div>
                  <div className="text-[11px] text-[#7ec4bc] mt-0.5">
                    DM secrets stripped—players can upload this file into Otto safely.
                  </div>
                </div>
              </button>
            </div>

            {hasFilterSlice && (
              <button
                type="button"
                onClick={handleSaveFilteredSlice}
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-lg border border-[#2d3852] bg-[#161c2a] hover:bg-[#1e2638] text-xs text-[#dce3f0] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-[#60a5fa]" />
                  Save Filtered Slice Only:{' '}
                  <strong className="text-[#f3d48c]">{filterScopeTitle}</strong>
                </span>
                <span className="font-mono-num text-[11px] text-[#8d99b0]">
                  {filteredEvents.length} events
                </span>
              </button>
            )}
          </div>

          {/* Section 2: Upload Timeline File */}
          <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#60a5fa]">
              2. Upload a Saved Timeline File
            </h3>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingFile(true);
              }}
              onDragLeave={() => setDraggingFile(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
                draggingFile
                  ? 'border-[#d4a853] bg-[#d4a853]/12'
                  : 'border-[#2c3852] bg-[#131926] hover:border-[#4b5f8a]'
              }`}
            >
              <FolderUp className="w-8 h-8 text-[#60a5fa] mx-auto mb-2" />
              <div className="text-sm font-medium text-[#f3ede0]">
                Drag &amp; drop a `.otto.json` file here, or click to browse
              </div>
              <p className="text-xs text-[#7f8ba3] mt-1">
                Supports full worlds, player-safe files, and filtered regional slices.
              </p>
              <input
                ref={inputRef}
                type="file"
                accept=".json,.otto.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2 text-xs text-[#fca5a5] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            {parsedWorld && (
              <div className="rounded-xl border border-[#34d399]/40 bg-[#0d1f1b] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-semibold text-[#d1fae5]">
                        Ready to load: {parsedWorld.name}
                      </div>
                      <div className="text-[11px] text-[#86c9b4] font-mono-num mt-0.5">
                        {uploadedFilename} · {parsedWorld.events.length} events ·{' '}
                        {parsedWorld.tags.length} tags · {parsedWorld.calendar.eras.length} eras
                      </div>
                      {parsedWorld.subtitle && (
                        <p className="text-xs text-[#a7d9c9] italic mt-1">
                          {parsedWorld.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setParsedWorld(null)}
                    className="text-[#86c9b4] hover:text-white p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleApplyReplace}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
                  >
                    <Replace className="w-3.5 h-3.5" />
                    Replace Current World
                  </button>

                  <button
                    type="button"
                    onClick={handleApplyMerge}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1c283e] hover:bg-[#263654] border border-[#3a4f78] text-xs font-medium text-[#dbeafe] cursor-pointer"
                  >
                    <GitMerge className="w-3.5 h-3.5 text-[#60a5fa]" />
                    Merge Into Current World
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#222a3c] bg-[#0e121b] flex items-center justify-between text-[11px] text-[#7c879d]">
          <span className="inline-flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" />
            All changes also auto-save locally in your browser.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-[#1b2232] hover:bg-[#242e44] text-xs text-[#e8e3d5] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import {
  Calendar,
  Download,
  FilePlus2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CalendarEra, WorldProject } from '../types';
import { downloadTextFile, slugifyFilename } from '../utils/storage';

interface WorldSettingsModalProps {
  world: WorldProject;
  onUpdateWorld: (updated: WorldProject) => void;
  onResetDemo: () => void;
  onCreateBlankWorld: () => void;
  onClose: () => void;
}

export const WorldSettingsModal: React.FC<WorldSettingsModalProps> = ({
  world,
  onUpdateWorld,
  onResetDemo,
  onCreateBlankWorld,
  onClose,
}) => {
  const [name, setName] = useState(world.name);
  const [subtitle, setSubtitle] = useState(world.subtitle);
  const [calendarName, setCalendarName] = useState(world.calendar.name);
  const [daysPerMonth, setDaysPerMonth] = useState(world.calendar.daysPerMonth);
  const [monthsText, setMonthsText] = useState(world.calendar.months.join(', '));
  const [eras, setEras] = useState<CalendarEra[]>(world.calendar.eras);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddEra = () => {
    const last = eras[eras.length - 1];
    const nextTick = last ? last.startTick + 500 : 0;
    setEras([
      ...eras,
      {
        id: `era-${Date.now()}`,
        name: `New Era ${eras.length + 1}`,
        abbreviation: `E${eras.length + 1}`,
        startTick: nextTick,
        description: '',
      },
    ]);
  };

  const handleUpdateEra = (id: string, patch: Partial<CalendarEra>) => {
    setEras((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const handleRemoveEra = (id: string) => {
    if (eras.length <= 1) return;
    setEras((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const months = monthsText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);

    const sortedEras = [...eras].sort((a, b) => a.startTick - b.startTick);
    const validEraIds = new Set(sortedEras.map((er) => er.id));
    const fallbackEraId = sortedEras[0].id;

    // Remap any events pointing to a deleted era
    const safeEvents = world.events.map((ev) => ({
      ...ev,
      startDate: validEraIds.has(ev.startDate.eraId)
        ? ev.startDate
        : { ...ev.startDate, eraId: fallbackEraId },
      endDate:
        ev.endDate && !validEraIds.has(ev.endDate.eraId)
          ? { ...ev.endDate, eraId: fallbackEraId }
          : ev.endDate,
    }));

    onUpdateWorld({
      ...world,
      name: name.trim() || 'Untitled World',
      subtitle: subtitle.trim(),
      calendar: {
        name: calendarName.trim() || 'Custom Calendar',
        daysPerMonth: Math.max(1, Math.min(100, Number(daysPerMonth) || 30)),
        months: months.length > 0 ? months : ['Month I'],
        eras: sortedEras,
      },
      events: safeEvents,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const handleExportJson = () => {
    const filename = `${slugifyFilename(world.name)}.otto.json`;
    downloadTextFile(filename, JSON.stringify(world, null, 2), 'application/json');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorldProject;
        if (
          !parsed.name ||
          !Array.isArray(parsed.tags) ||
          !Array.isArray(parsed.events) ||
          !parsed.calendar?.eras?.length
        ) {
          throw new Error('Invalid Otto world file structure.');
        }
        onUpdateWorld({ ...parsed, updatedAt: new Date().toISOString() });
        setImportError(null);
        onClose();
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[#2b3449] bg-[#131824] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#222a3c]">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#d4a853]" />
            <h2 className="font-display text-lg text-[#f5efe0]">
              World &amp; Custom Calendar Settings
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

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* World Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
                World / Chronicle Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-[#2b3449] text-sm text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#b8c1d4] mb-1">
                Subtitle / Campaign Tagline
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-[#2b3449] text-sm text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
              />
            </div>
          </div>

          {/* Custom Calendar */}
          <div className="rounded-xl border border-[#242d40] bg-[#0f131d] p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d4a853]">
                Custom Calendar &amp; Eras
              </h3>
              <button
                type="button"
                onClick={handleAddEra}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#e8e3d5] cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#d4a853]" />
                Add Era
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-[#9aa5ba] mb-1">Calendar Name</label>
                <input
                  type="text"
                  value={calendarName}
                  onChange={(e) => setCalendarName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151b29] border border-[#283247] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#9aa5ba] mb-1">Days / Month</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={daysPerMonth}
                  onChange={(e) => setDaysPerMonth(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151b29] border border-[#283247] text-xs font-mono-num text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#9aa5ba] mb-1">
                Custom Month Names (comma-separated)
              </label>
              <input
                type="text"
                value={monthsText}
                onChange={(e) => setMonthsText(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#151b29] border border-[#283247] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
              />
            </div>

            {/* Eras Table */}
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-12 gap-2 text-[10px] uppercase tracking-wider text-[#7a869e] px-1">
                <span className="col-span-4">Era Name</span>
                <span className="col-span-2">Abbr</span>
                <span className="col-span-2" title="Universal year offset used to sort eras chronologically">
                  Start Tick
                </span>
                <span className="col-span-3">Description</span>
                <span className="col-span-1" />
              </div>

              {eras.map((era) => (
                <div key={era.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={era.name}
                    onChange={(e) => handleUpdateEra(era.id, { name: e.target.value })}
                    className="col-span-4 px-2 py-1.5 rounded bg-[#151b29] border border-[#283247] text-xs text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                  />
                  <input
                    type="text"
                    value={era.abbreviation}
                    onChange={(e) => handleUpdateEra(era.id, { abbreviation: e.target.value })}
                    className="col-span-2 px-2 py-1.5 rounded bg-[#151b29] border border-[#283247] text-xs font-mono-num text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                  />
                  <input
                    type="number"
                    value={era.startTick}
                    onChange={(e) =>
                      handleUpdateEra(era.id, { startTick: Number(e.target.value) || 0 })
                    }
                    className="col-span-2 px-2 py-1.5 rounded bg-[#151b29] border border-[#283247] text-xs font-mono-num text-[#f3ede0] focus:outline-none focus:border-[#d4a853]"
                  />
                  <input
                    type="text"
                    value={era.description ?? ''}
                    onChange={(e) => handleUpdateEra(era.id, { description: e.target.value })}
                    placeholder="Optional..."
                    className="col-span-3 px-2 py-1.5 rounded bg-[#151b29] border border-[#283247] text-xs text-[#c7cfde] focus:outline-none focus:border-[#d4a853]"
                  />
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={eras.length <= 1}
                      onClick={() => handleRemoveEra(era.id)}
                      className="p-1 rounded text-[#7a869e] hover:text-[#f87171] disabled:opacity-30 cursor-pointer"
                      title="Delete Era"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Local Backup & Project Management */}
          <div className="rounded-xl border border-[#242d40] bg-[#0f131d] p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ea8bc]">
              Local World Files &amp; Reset
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a2233] hover:bg-[#232d42] border border-[#2e3a52] text-xs text-[#e8e3d5] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#d4a853]" />
                Backup World (.otto.json)
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a2233] hover:bg-[#232d42] border border-[#2e3a52] text-xs text-[#e8e3d5] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#60a5fa]" />
                Import World JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => {
                  onCreateBlankWorld();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a2233] hover:bg-[#232d42] border border-[#2e3a52] text-xs text-[#e8e3d5] cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[#34d399]" />
                Start Blank World
              </button>

              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#23191e] hover:bg-[#312028] border border-[#4a2b34] text-xs text-[#fca5a5] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo World
              </button>
            </div>
            {importError && <p className="text-xs text-[#f87171]">{importError}</p>}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#222a3c]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-xs font-medium text-[#a7b2c7] hover:text-white hover:bg-[#222a3c] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] cursor-pointer"
            >
              Save World Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

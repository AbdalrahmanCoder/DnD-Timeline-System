import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Check,
  Code2,
  Copy,
  Crown,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Palette,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_ROLE_META,
  PRESET_EXPORT_THEMES,
  type ExportHeadingFont,
  type ExportThemePalette,
  type HandoutTheme,
  type LockedViewerSnapshot,
  type TimelineEvent,
  type WorldProject,
} from '../types';
import {
  buildShareableWorldFile,
  generateDiscordWebhookPayload,
  generateStandaloneHtml,
  generateTextByFormat,
  headingFontStack,
  prepareExportEvents,
  type TextExportFormat,
} from '../utils/exporters';
import { downloadTextFile, slugifyFilename } from '../utils/storage';

interface ExportModalProps {
  world: WorldProject;
  events: TimelineEvent[];
  scopeTitle?: string;
  isLockedPlayerMode?: boolean;
  onSaveWebhookUrl: (url: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type ExportTab = 'text' | 'image' | 'webhook' | 'html' | 'file';

const TEXT_FORMAT_META: Record<
  TextExportFormat,
  { label: string; shortDesc: string }
> = {
  markdown: {
    label: 'Obsidian / Standard MD',
    shortDesc: 'Clean Markdown with YAML frontmatter, #tags, and standard callouts.',
  },
  csv: {
    label: 'CSV Spreadsheet',
    shortDesc: 'Spreadsheet table ready for Excel, Google Sheets, or Airtable.',
  },
  bbcode: {
    label: 'BBCode (Forums)',
    shortDesc: 'Classic [b], [quote], and [spoiler] tags for RPG forums & campaign boards.',
  },
  json: {
    label: 'Structured JSON',
    shortDesc: 'Clean structured JSON array for VTT scripts, bots, or custom tools.',
  },
};

export const ExportModal: React.FC<ExportModalProps> = ({
  world,
  events,
  scopeTitle,
  isLockedPlayerMode = false,
  onSaveWebhookUrl,
  onNotify,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ExportTab>('text');
  const [textFormat, setTextFormat] = useState<TextExportFormat>('markdown');
  const [playerSafe, setPlayerSafe] = useState(true);
  const [includeTags, setIncludeTags] = useState(true);
  const [includeLocations, setIncludeLocations] = useState(true);

  // Preset or Customizable Export Theme (used by Handout PNG & Interactive Player HTML!)
  const [themeKey, setThemeKey] = useState<HandoutTheme>('obsidian');
  const [customPalette, setCustomPalette] = useState<ExportThemePalette>({
    ...PRESET_EXPORT_THEMES.obsidian,
    label: 'Custom Theme',
  });

  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(world.discordWebhookUrl ?? '');
  const [webhookStatus, setWebhookStatus] = useState<{
    type: 'idle' | 'sending' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });
  const [snapshotTarget, setSnapshotTarget] = useState<string>('public_link');

  const handoutRef = useRef<HTMLDivElement>(null);

  const activePalette: ExportThemePalette =
    themeKey === 'custom' ? customPalette : PRESET_EXPORT_THEMES[themeKey];

  const handleSelectPresetTheme = (preset: Exclude<HandoutTheme, 'custom'>) => {
    setThemeKey(preset);
    setCustomPalette({
      ...PRESET_EXPORT_THEMES[preset],
      label: 'Custom Theme',
    });
  };

  const updateCustomField = <K extends keyof ExportThemePalette>(
    key: K,
    value: ExportThemePalette[K]
  ) => {
    setThemeKey('custom');
    setCustomPalette((prev) => ({ ...prev, [key]: value }));
  };

  const secretEventCount = useMemo(
    () => events.filter((e) => e.visibility === 'dm_secret').length,
    [events]
  );

  const exportOptions = useMemo(
    () => ({
      playerSafe,
      includeTags,
      includeLocations,
      scopeTitle,
    }),
    [playerSafe, includeTags, includeLocations, scopeTitle]
  );

  const sanitizedEvents = useMemo(
    () => prepareExportEvents(world, events, playerSafe),
    [world, events, playerSafe]
  );

  const textExport = useMemo(
    () => generateTextByFormat(textFormat, world, events, exportOptions),
    [textFormat, world, events, exportOptions]
  );

  const webhookPayload = useMemo(
    () => generateDiscordWebhookPayload(world, events, exportOptions, activePalette),
    [world, events, exportOptions, activePalette]
  );

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify(label);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Clipboard access blocked — select and copy manually.');
    }
  };

  const handleDownloadPng = async () => {
    if (!handoutRef.current) return;
    setExportingPng(true);
    try {
      const dataUrl = await toPng(handoutRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: activePalette.bg,
      });
      const link = document.createElement('a');
      const suffix = scopeTitle ? `-${slugifyFilename(scopeTitle)}` : '';
      link.download = `${slugifyFilename(world.name)}${suffix}-handout.png`;
      link.href = dataUrl;
      link.click();
      onNotify('Downloaded high-res handout PNG!');
    } catch (err) {
      onNotify(
        err instanceof Error ? `PNG export failed: ${err.message}` : 'PNG export failed.'
      );
    } finally {
      setExportingPng(false);
    }
  };

  const handleSendWebhook = async () => {
    const url = webhookUrl.trim();
    if (
      !url.startsWith('https://discord.com/api/webhooks/') &&
      !url.startsWith('https://discordapp.com/api/webhooks/')
    ) {
      setWebhookStatus({
        type: 'error',
        message: 'Please enter a valid Discord Webhook URL (https://discord.com/api/webhooks/...).',
      });
      return;
    }

    onSaveWebhookUrl(url);
    setWebhookStatus({ type: 'sending', message: 'Posting embeds to Discord...' });

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(webhookPayload),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Discord returned ${res.status}: ${body.slice(0, 140)}`);
      }
      setWebhookStatus({
        type: 'success',
        message: 'Chronicle embeds posted to your Discord channel!',
      });
      onNotify('Posted chronicle to Discord!');
    } catch (err) {
      setWebhookStatus({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to reach Discord webhook (check URL or network).',
      });
    }
  };

  const handleDownloadHtml = () => {
    const html = generateStandaloneHtml(world, events, exportOptions, activePalette);
    const suffix = scopeTitle ? `-${slugifyFilename(scopeTitle)}` : '';
    downloadTextFile(
      `${slugifyFilename(world.name)}${suffix}-${playerSafe ? 'player' : 'dm'}.html`,
      html,
      'text/html;charset=utf-8'
    );
    onNotify('Downloaded standalone interactive HTML chronicle!');
  };

  const buildSelectedSnapshot = (): LockedViewerSnapshot => {
    if (isLockedPlayerMode && world.lockedSnapshot) {
      return world.lockedSnapshot;
    }
    const targetMember =
      snapshotTarget !== 'public_link'
        ? world.players.find((p) => p.id === snapshotTarget)
        : undefined;
    if (targetMember) {
      return {
        actorType: 'member',
        memberId: targetMember.id,
        memberName: targetMember.name,
        role: targetMember.role,
        permissions: {
          ...targetMember.permissions,
          canViewDmSecrets: false,
        },
      };
    }
    return {
      actorType: 'public_link',
      role: 'viewer',
      permissions: {
        canViewDmSecrets: false,
        canRenamePermittedFolders: world.shareSettings.allowPublicFolderRename,
        canContributeOwnedFolders: false,
        canViewMap: world.shareSettings.allowMapView,
        canExportHandouts: world.shareSettings.allowExports,
      },
    };
  };

  const handleDownloadOttoFile = () => {
    const effectiveSafe = isLockedPlayerMode ? true : playerSafe;
    const snap = effectiveSafe ? buildSelectedSnapshot() : undefined;
    const fileObj = buildShareableWorldFile(world, events, effectiveSafe, scopeTitle, snap);
    const suffix = scopeTitle ? `-${slugifyFilename(scopeTitle)}` : '';
    const whoSuffix = effectiveSafe
      ? snap?.memberName
        ? `-${slugifyFilename(snap.memberName)}`
        : '-public-viewer'
      : '-dm';
    downloadTextFile(
      `${slugifyFilename(world.name)}${suffix}${whoSuffix}.otto.json`,
      JSON.stringify(fileObj, null, 2),
      'application/json'
    );
    onNotify('Downloaded .otto.json timeline file!');
  };

  const eraGroups = useMemo(() => {
    const groups: Array<{
      eraName: string;
      eraAbbreviation: string;
      items: typeof sanitizedEvents;
    }> = [];
    for (const item of sanitizedEvents) {
      const last = groups[groups.length - 1];
      if (last && last.eraName === item.eraName) {
        last.items.push(item);
      } else {
        groups.push({
          eraName: item.eraName,
          eraAbbreviation: item.eraAbbreviation,
          items: [item],
        });
      }
    }
    return groups;
  }, [sanitizedEvents]);

  const renderThemeCustomizer = () => (
    <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-[#d4a853]" />
          <span className="text-xs font-medium text-[#b8c1d4] mr-1">Theme:</span>
          {(Object.keys(PRESET_EXPORT_THEMES) as Array<Exclude<HandoutTheme, 'custom'>>).map(
            (pKey) => (
              <button
                key={pKey}
                type="button"
                onClick={() => handleSelectPresetTheme(pKey)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  themeKey === pKey
                    ? 'bg-[#d4a853]/20 border-[#d4a853] text-[#f8e6bd]'
                    : 'bg-[#171d2a] border-[#29334a] text-[#9aa5ba] hover:text-white'
                }`}
              >
                {PRESET_EXPORT_THEMES[pKey].label}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => setThemeKey('custom')}
            className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              themeKey === 'custom'
                ? 'bg-[#d4a853]/20 border-[#d4a853] text-[#f8e6bd]'
                : 'bg-[#171d2a] border-[#29334a] text-[#9aa5ba] hover:text-white'
            }`}
          >
            Custom Theme
          </button>
        </div>

        {/* Heading Font Picker */}
        <div className="inline-flex items-center gap-1.5 text-xs">
          <span className="text-[#8e9ab0]">Heading Font:</span>
          <select
            value={activePalette.headingFont}
            onChange={(e) =>
              updateCustomField('headingFont', e.target.value as ExportHeadingFont)
            }
            className="px-2 py-1 rounded-md bg-[#161c2a] border border-[#2a344a] text-xs text-[#e8e3d5] cursor-pointer"
          >
            <option value="serif">Serif (Classic)</option>
            <option value="sans">Sans (Modern)</option>
            <option value="mono">Monospace (Sci-Fi)</option>
          </select>
        </div>
      </div>

      {/* Custom Color Swatches Row (always visible when Custom Theme is selected) */}
      {themeKey === 'custom' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#1e2638]">
          {(
            [
              { key: 'bg', label: 'Background' },
              { key: 'panelBg', label: 'Panel / Controls' },
              { key: 'cardBg', label: 'Event Card' },
              { key: 'border', label: 'Border' },
              { key: 'accent', label: 'Accent' },
              { key: 'titleColor', label: 'Heading Text' },
              { key: 'textColor', label: 'Body Text' },
              { key: 'mutedColor', label: 'Muted Text' },
            ] as const
          ).map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#151c2a] border border-[#28334a] text-[11px] text-[#cfd7e8] cursor-pointer"
            >
              <span className="truncate">{label}</span>
              <input
                type="color"
                value={customPalette[key]}
                onChange={(e) => updateCustomField(key, e.target.value)}
                className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer shrink-0"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );

  const activeHeadingFont = headingFontStack(activePalette.headingFont);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[#2b354b] bg-[#121722] shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-[#222a3c] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-[#f7f2e7]">
              Export &amp; Share Studio
            </h2>
            <p className="text-xs text-[#8d98ae]">
              Scope:{' '}
              <span className="text-[#f3d48c] font-medium">
                {scopeTitle ?? 'Current Filtered View'}
              </span>{' '}
              · {sanitizedEvents.length}{' '}
              {sanitizedEvents.length === 1 ? 'event' : 'events'} ready to export
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isLockedPlayerMode ? (
              <button
                type="button"
                onClick={() => setPlayerSafe((v) => !v)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                  playerSafe
                    ? 'bg-[#0d9488]/18 border-[#14b8a6]/55 text-[#99f6e4]'
                    : 'bg-[#a855f7]/18 border-[#a855f7]/55 text-[#e9d5ff]'
                }`}
              >
                {playerSafe ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#2dd4bf]" />
                    Player-Safe ON
                    {secretEventCount > 0 && (
                      <span className="text-[10px] opacity-80">
                        ({secretEventCount} secrets stripped)
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-[#c084fc]" />
                    DM Archive Mode (Includes Secrets)
                  </>
                )}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#14b8a6]/50 bg-[#0d9488]/18 text-xs font-medium text-[#99f6e4]">
                <ShieldCheck className="w-4 h-4 text-[#2dd4bf]" />
                Player Chronicle
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#8c97ad] hover:text-white hover:bg-[#222a3c] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Export Tabs */}
        <div className="px-5 pt-3 border-b border-[#222a3c] bg-[#0f131d] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'text', label: 'Text & Data', icon: FileText },
                { id: 'image', label: 'Handout PNG', icon: ImageIcon },
                { id: 'webhook', label: 'Discord Webhook', icon: Send },
                { id: 'html', label: 'Player HTML', icon: FileCode2 },
                { id: 'file', label: 'Timeline File', icon: FileJson },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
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

          <div className="flex items-center gap-3 pb-2 text-xs text-[#9ea8bc]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTags}
                onChange={(e) => setIncludeTags(e.target.checked)}
                className="accent-[#d4a853]"
              />
              Tags
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeLocations}
                onChange={(e) => setIncludeLocations(e.target.checked)}
                className="accent-[#d4a853]"
              />
              Locations
            </label>
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* TAB 1: DATA EXPORTS (Obsidian MD, CSV, BBCode, JSON) */}
          {activeTab === 'text' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'markdown', icon: FileCode2 },
                    { id: 'csv', icon: FileSpreadsheet },
                    { id: 'bbcode', icon: Code2 },
                    { id: 'json', icon: FileJson },
                  ] as const
                ).map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTextFormat(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
                      textFormat === id
                        ? 'bg-[#d4a853]/22 border-[#d4a853] text-[#f8e6bd]'
                        : 'bg-[#171d2a] border-[#283247] text-[#9aa5ba] hover:text-white hover:border-[#3c4c6e]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {TEXT_FORMAT_META[id].label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#95a0b5]">
                  {TEXT_FORMAT_META[textFormat].shortDesc}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const suffix = scopeTitle ? `-${slugifyFilename(scopeTitle)}` : '';
                      downloadTextFile(
                        `${slugifyFilename(world.name)}${suffix}-${textFormat}.${textExport.extension}`,
                        textExport.content,
                        textExport.mime
                      );
                      onNotify(`Downloaded .${textExport.extension} export!`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b2334] hover:bg-[#242f46] border border-[#2f3c58] text-xs text-[#e8e3d5] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download .{textExport.extension}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        textExport.content,
                        `Copied ${TEXT_FORMAT_META[textFormat].label} to clipboard!`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy Output'}
                  </button>
                </div>
              </div>

              <pre className="rounded-xl border border-[#252e42] bg-[#0b0e15] p-4 text-xs font-mono-num text-[#d8dfed] whitespace-pre-wrap overflow-x-auto leading-relaxed max-h-[390px] overflow-y-auto">
                {textExport.content}
              </pre>
            </div>
          )}

          {/* TAB 2: STYLED HANDOUT PNG WITH CUSTOMIZABLE THEME */}
          {activeTab === 'image' && (
            <div className="space-y-4">
              {renderThemeCustomizer()}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={exportingPng || sanitizedEvents.length === 0}
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] disabled:opacity-50 text-[#120e07] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingPng ? 'Rendering PNG...' : 'Download High-Res PNG (@2x)'}
                </button>
              </div>

              <div className="rounded-xl border border-[#263046] bg-[#090c12] p-4 overflow-x-auto">
                <div
                  ref={handoutRef}
                  style={{
                    backgroundColor: activePalette.bg,
                    color: activePalette.textColor,
                    border: `1px solid ${activePalette.border}`,
                    width: '740px',
                    margin: '0 auto',
                    padding: '32px 36px',
                    borderRadius: '14px',
                    fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
                  }}
                >
                  <div
                    style={{
                      borderBottom: `2px solid ${activePalette.accent}66`,
                      paddingBottom: '16px',
                      marginBottom: '22px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-end',
                      gap: '16px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '11px',
                          textTransform: 'uppercase',
                          letterSpacing: '0.14em',
                          color: activePalette.accent,
                          fontWeight: 700,
                          marginBottom: '4px',
                        }}
                      >
                        {playerSafe ? 'Player Lore Chronicle' : 'Dungeon Master Archive'}
                        {scopeTitle ? ` · ${scopeTitle}` : ''}
                      </div>
                      <h3
                        style={{
                          fontFamily: activeHeadingFont,
                          fontSize: '28px',
                          lineHeight: 1.15,
                          margin: 0,
                          color: activePalette.titleColor,
                        }}
                      >
                        {world.name}
                      </h3>
                      {world.subtitle && (
                        <p
                          style={{
                            margin: '5px 0 0',
                            fontSize: '13px',
                            color: activePalette.mutedColor,
                            fontStyle: 'italic',
                          }}
                        >
                          {world.subtitle}
                        </p>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        fontFamily: 'ui-monospace, monospace',
                        color: activePalette.mutedColor,
                        textAlign: 'right',
                        flexShrink: 0,
                      }}
                    >
                      <div>{world.calendar.name}</div>
                      <div>{sanitizedEvents.length} Recorded Entries</div>
                    </div>
                  </div>

                  {eraGroups.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: '32px 0',
                        color: activePalette.mutedColor,
                        fontSize: '14px',
                      }}
                    >
                      No events in current export scope.
                    </div>
                  ) : (
                    eraGroups.map((group) => (
                      <div key={group.eraName} style={{ marginBottom: '22px' }}>
                        <div
                          style={{
                            fontFamily: activeHeadingFont,
                            fontSize: '16px',
                            fontWeight: 700,
                            color: activePalette.accent,
                            borderBottom: `1px dashed ${activePalette.border}`,
                            paddingBottom: '6px',
                            marginBottom: '12px',
                          }}
                        >
                          ✦ {group.eraName} ({group.eraAbbreviation})
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {group.items.map((ev) => (
                            <div
                              key={ev.id}
                              style={{
                                backgroundColor: activePalette.cardBg,
                                border: `1px solid ${
                                  ev.isMajor
                                    ? `${activePalette.accent}88`
                                    : activePalette.border
                                }`,
                                borderLeft: `4px solid ${
                                  ev.isMajor
                                    ? activePalette.accent
                                    : ev.tags[0]?.color ?? activePalette.border
                                }`,
                                borderRadius: '10px',
                                padding: '12px 16px',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: '8px',
                                  marginBottom: '4px',
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: 'ui-monospace, monospace',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    color: activePalette.accent,
                                  }}
                                >
                                  {ev.isMajor ? '★ ' : ''}
                                  {ev.dateLabel}
                                </span>
                                {includeLocations && ev.locationNote && (
                                  <span
                                    style={{
                                      fontSize: '11px',
                                      color: activePalette.mutedColor,
                                    }}
                                  >
                                    {ev.locationNote}
                                  </span>
                                )}
                              </div>

                              <div
                                style={{
                                  fontFamily: activeHeadingFont,
                                  fontSize: '16px',
                                  fontWeight: 700,
                                  color: activePalette.titleColor,
                                  marginBottom: '4px',
                                }}
                              >
                                {ev.title}
                              </div>

                              {ev.imageUrl && (
                                <img
                                  src={ev.imageUrl}
                                  alt={ev.imageCaption || ev.title}
                                  style={{
                                    width: '100%',
                                    maxHeight: '180px',
                                    objectFit: 'cover',
                                    borderRadius: '8px',
                                    margin: '6px 0 8px',
                                    border: `1px solid ${activePalette.border}`,
                                  }}
                                />
                              )}

                              {ev.parentEventTitle && (
                                <div
                                  style={{
                                    fontSize: '11px',
                                    color: activePalette.mutedColor,
                                    marginBottom: '4px',
                                  }}
                                >
                                  ↳ Part of: {ev.parentEventTitle}
                                </div>
                              )}

                              <p
                                style={{
                                  margin: '4px 0 0',
                                  fontSize: '12.5px',
                                  lineHeight: 1.5,
                                  color: activePalette.textColor,
                                }}
                              >
                                {ev.summary}
                              </p>

                              {includeTags && ev.tags.length > 0 && (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: '6px',
                                    marginTop: '9px',
                                  }}
                                >
                                  {ev.tags.map((t) => (
                                    <span
                                      key={t.id}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        fontSize: '10.5px',
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        border: `1px solid ${t.color}66`,
                                        backgroundColor: `${t.color}1a`,
                                        color: activePalette.titleColor,
                                      }}
                                    >
                                      <span
                                        style={{
                                          width: '6px',
                                          height: '6px',
                                          borderRadius: '50%',
                                          backgroundColor: t.color,
                                          display: 'inline-block',
                                        }}
                                      />
                                      {t.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}

                  <div
                    style={{
                      marginTop: '20px',
                      paddingTop: '12px',
                      borderTop: `1px solid ${activePalette.border}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '10px',
                      color: activePalette.mutedColor,
                    }}
                  >
                    <span>Generated with Otto World Chronicle</span>
                    <span>{playerSafe ? 'Sanitized Player Handout' : 'DM Eyes Only'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DISCORD WEBHOOK */}
          {activeTab === 'webhook' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-4 space-y-3">
                <p className="text-xs text-[#a9b4c9] leading-relaxed">
                  Paste a Discord Channel Webhook URL (Server Settings → Integrations → Webhooks) to publish formatted Era embeds directly into your channel.
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="flex-1 min-w-[260px] px-3 py-2 rounded-lg bg-[#151c2a] border border-[#2b364f] text-xs font-mono-num text-[#f3ede0] placeholder-[#5e6a82] focus:outline-none focus:border-[#d4a853]"
                  />
                  <button
                    type="button"
                    disabled={webhookStatus.type === 'sending'}
                    onClick={handleSendWebhook}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752c4] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {webhookStatus.type === 'sending' ? 'Posting...' : 'Post to Discord'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        JSON.stringify(webhookPayload, null, 2),
                        'Copied Discord Webhook JSON!'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1c2436] hover:bg-[#253048] border border-[#323f5c] text-xs text-[#e8e3d5] cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    Copy JSON
                  </button>
                </div>

                {webhookStatus.message && (
                  <p
                    className={`text-xs ${
                      webhookStatus.type === 'success'
                        ? 'text-[#34d399]'
                        : webhookStatus.type === 'error'
                          ? 'text-[#f87171]'
                          : 'text-[#9ea8bc]'
                    }`}
                  >
                    {webhookStatus.message}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-[#313338] p-4 space-y-3 border border-[#3f4147]">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#d4a853]/25 border border-[#d4a853]/60 flex items-center justify-center">
                    <Crown className="w-4 h-4 text-[#d4a853]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-semibold text-white">
                        {webhookPayload.username}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#5865F2] text-white">
                        APP
                      </span>
                    </div>
                    <p className="text-xs text-[#dbdee1]">{webhookPayload.content}</p>
                  </div>
                </div>

                <div className="space-y-2.5 pl-10">
                  {webhookPayload.embeds.map((embed, i) => (
                    <div
                      key={i}
                      className="rounded-md bg-[#2b2d31] p-3.5 border-l-4 max-w-xl"
                      style={{ borderLeftColor: activePalette.accent }}
                    >
                      <div className="text-sm font-bold text-white mb-1">{embed.title}</div>
                      <div className="text-xs text-[#b5bac1] mb-2.5">{embed.description}</div>
                      {embed.fields && (
                        <div className="space-y-2">
                          {embed.fields.map((f, fi) => (
                            <div key={fi}>
                              <div className="text-xs font-semibold text-[#f2f3f5]">{f.name}</div>
                              <div className="text-xs text-[#dbdee1] whitespace-pre-line opacity-90">
                                {f.value}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {embed.footer && (
                        <div className="text-[10px] text-[#949ba4] mt-3 pt-2 border-t border-white/10">
                          {embed.footer.text}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: STANDALONE INTERACTIVE HTML WITH CUSTOMIZABLE THEME */}
          {activeTab === 'html' && (
            <div className="space-y-4">
              {renderThemeCustomizer()}

              <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg text-[#f7f2e7] mb-1">
                      Self-Contained Interactive Player Handout (.html)
                    </h3>
                    <p className="text-xs text-[#9ea8bc] leading-relaxed max-w-xl">
                      Exports a standalone `.html` file styled with your selected or custom theme—searchable &amp; tag-filterable in any browser, with DM secrets stripped when Player-Safe is ON.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    Download Interactive HTML
                  </button>
                </div>

                {/* Live Mini HTML Theme Preview */}
                <div
                  style={{
                    backgroundColor: activePalette.bg,
                    border: `1px solid ${activePalette.border}`,
                    color: activePalette.textColor,
                  }}
                  className="rounded-xl p-4 space-y-3"
                >
                  <div
                    style={{ borderBottom: `1px solid ${activePalette.border}` }}
                    className="pb-2"
                  >
                    <div
                      style={{
                        color: activePalette.accent,
                        fontFamily: activeHeadingFont,
                      }}
                      className="text-lg font-bold"
                    >
                      {world.name}
                    </div>
                    <div style={{ color: activePalette.mutedColor }} className="text-xs">
                      {world.subtitle}
                    </div>
                  </div>
                  <div
                    style={{
                      backgroundColor: activePalette.panelBg,
                      border: `1px solid ${activePalette.border}`,
                    }}
                    className="rounded-lg px-3 py-2 text-xs"
                  >
                    <span style={{ color: activePalette.mutedColor }}>
                      Search &amp; filter bar preview…
                    </span>
                  </div>
                  <div
                    style={{
                      backgroundColor: activePalette.cardBg,
                      border: `1px solid ${activePalette.border}`,
                      borderLeft: `4px solid ${activePalette.accent}`,
                    }}
                    className="rounded-lg p-3 space-y-1"
                  >
                    <div
                      style={{ color: activePalette.accent }}
                      className="font-mono-num text-[11px] font-bold"
                    >
                      ★ {sanitizedEvents[0]?.dateLabel ?? 'IR 818'}
                    </div>
                    <div
                      style={{
                        color: activePalette.titleColor,
                        fontFamily: activeHeadingFont,
                      }}
                      className="text-sm font-bold"
                    >
                      {sanitizedEvents[0]?.title ?? 'Sample Chronicle Event'}
                    </div>
                    <div style={{ color: activePalette.textColor }} className="text-xs">
                      {sanitizedEvents[0]?.summary ??
                        'Live preview of how your custom HTML theme colors and fonts will look.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: PORTABLE TIMELINE FILE (.otto.json) */}
          {activeTab === 'file' && (
            <div className="max-w-2xl mx-auto py-2">
              <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-5 space-y-4">
                <div>
                  <h3 className="font-display text-lg text-[#f7f2e7] mb-1">
                    Export Portable Otto Timeline File (.otto.json)
                  </h3>
                  <p className="text-xs text-[#9ea8bc] leading-relaxed">
                    Downloads this timeline scope ({sanitizedEvents.length} events, custom calendar, folders, images, and interactive node map) with website member or public visitor restrictions baked in.
                  </p>
                </div>

                {playerSafe && !isLockedPlayerMode ? (
                  <div className="rounded-xl border border-[#14b8a6]/35 bg-[#0a1919] p-4 space-y-3">
                    <div className="text-xs font-semibold text-[#99f6e4]">
                      Apply Website Member / Public Link Permissions to This File
                    </div>
                    <select
                      value={snapshotTarget}
                      onChange={(e) => setSnapshotTarget(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0e151a] border border-[#233a3d] text-xs text-[#e6fffb]"
                    >
                      <option value="public_link">
                        Public Link Visitor (Read-Only · Uses Public Link Settings)
                      </option>
                      {world.players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({CAMPAIGN_ROLE_META[p.role].shortLabel}
                          {p.permissions.canContributeOwnedFolders
                            ? ' · Can Edit Owned Folders'
                            : p.permissions.canRenamePermittedFolders
                              ? ' · Can Rename Permitted Folders'
                              : ' · Read-Only'}
                          )
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-[#7ec4bc]">
                      Member roles, folder ownership, and public visitor settings are configured in <strong>Share &amp; Access</strong> in the top bar.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg bg-[#141a27] border border-[#27324a] px-3.5 py-2.5 text-xs text-[#b8c1d4]">
                    Mode:{' '}
                    <strong className={playerSafe ? 'text-[#5eead4]' : 'text-[#d8b4fe]'}>
                      {playerSafe
                        ? 'Player-Safe Snapshot (DM secrets stripped)'
                        : 'Full DM Archive (unlocked backup including secrets & NPC sheets)'}
                    </strong>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDownloadOttoFile}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download .otto.json Timeline File
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

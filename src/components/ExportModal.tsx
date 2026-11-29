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
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  PLAYER_ACCESS_META,
  type HandoutTheme,
  type PlayerAccessLevel,
  type TimelineEvent,
  type WorldProject,
} from '../types';
import {
  buildShareableWorldFile,
  generateDiscordWebhookPayload,
  generateStandaloneHtml,
  generateTextByFormat,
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
  plain: {
    label: 'Plain Text (No Markdown)',
    shortDesc: 'Zero #, *, `, >, or || symbols — ideal for Google Docs, Roll20, or plain chat.',
  },
  discord: {
    label: 'Discord Markdown',
    shortDesc: 'Formatted with Discord headings, subtext (-#), quotes, and ||spoilers||.',
  },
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

const THEME_STYLES: Record<
  HandoutTheme,
  {
    label: string;
    bg: string;
    cardBg: string;
    border: string;
    titleColor: string;
    textColor: string;
    mutedColor: string;
    accent: string;
  }
> = {
  obsidian: {
    label: 'Obsidian Grimoire',
    bg: '#0c0f16',
    cardBg: '#151b28',
    border: '#2b354b',
    titleColor: '#f7efd8',
    textColor: '#d7deeb',
    mutedColor: '#8d99b0',
    accent: '#d4a853',
  },
  parchment: {
    label: 'Aged Parchment',
    bg: '#f4ecd8',
    cardBg: '#fbf6e8',
    border: '#d6c39c',
    titleColor: '#2c1f12',
    textColor: '#3d2e1e',
    mutedColor: '#755e43',
    accent: '#9a3412',
  },
  starlight: {
    label: 'Starlight Atlas',
    bg: '#070b18',
    cardBg: '#101933',
    border: '#253863',
    titleColor: '#e8f4ff',
    textColor: '#c9dcf5',
    mutedColor: '#839ec7',
    accent: '#38bdf8',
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
  const [textFormat, setTextFormat] = useState<TextExportFormat>('plain');
  const [playerSafe, setPlayerSafe] = useState(true);
  const [includeTags, setIncludeTags] = useState(true);
  const [includeLocations, setIncludeLocations] = useState(true);
  const [spoilerWrapDmNotes, setSpoilerWrapDmNotes] = useState(true);
  const [theme, setTheme] = useState<HandoutTheme>('obsidian');
  const [copied, setCopied] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState(world.discordWebhookUrl ?? '');
  const [webhookStatus, setWebhookStatus] = useState<{
    type: 'idle' | 'sending' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  // DM-chosen Player Access Level for exported `.otto.json` files
  const [exportAccessLevel, setExportAccessLevel] =
    useState<PlayerAccessLevel>('read_only');
  const [assignedPlayerId, setAssignedPlayerId] = useState<string>('');
  const [allowPlayerExports, setAllowPlayerExports] = useState(true);
  const [allowMapView, setAllowMapView] = useState(true);

  const handoutRef = useRef<HTMLDivElement>(null);

  const secretEventCount = useMemo(
    () => events.filter((e) => e.visibility === 'dm_secret').length,
    [events]
  );

  const exportOptions = useMemo(
    () => ({
      playerSafe,
      includeTags,
      includeLocations,
      spoilerWrapDmNotes,
      scopeTitle,
    }),
    [playerSafe, includeTags, includeLocations, spoilerWrapDmNotes, scopeTitle]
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
    () => generateDiscordWebhookPayload(world, events, exportOptions, theme),
    [world, events, exportOptions, theme]
  );

  const themePalette = THEME_STYLES[theme];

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
        backgroundColor: themePalette.bg,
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
    const html = generateStandaloneHtml(world, events, exportOptions, theme);
    const suffix = scopeTitle ? `-${slugifyFilename(scopeTitle)}` : '';
    downloadTextFile(
      `${slugifyFilename(world.name)}${suffix}-${playerSafe ? 'player' : 'dm'}.html`,
      html,
      'text/html;charset=utf-8'
    );
    onNotify('Downloaded standalone interactive HTML chronicle!');
  };

  const handleDownloadOttoFile = () => {
    const effectiveSafe = isLockedPlayerMode ? true : playerSafe;
    const fileObj = buildShareableWorldFile(
      world,
      events,
      effectiveSafe,
      scopeTitle,
      effectiveSafe
        ? {
            lockedToPlayerMode: true,
            accessLevel: isLockedPlayerMode
              ? world.accessControl?.accessLevel ?? 'read_only'
              : exportAccessLevel,
            assignedPlayerId: isLockedPlayerMode
              ? world.accessControl?.assignedPlayerId
              : assignedPlayerId || undefined,
            allowPlayerExports,
            allowMapView,
          }
        : undefined
    );
    const suffix = scopeTitle ? `-${slugifyFilename(scopeTitle)}` : '';
    const modeSuffix = effectiveSafe ? `-${exportAccessLevel}` : '-dm';
    downloadTextFile(
      `${slugifyFilename(world.name)}${suffix}${modeSuffix}.otto.json`,
      JSON.stringify(fileObj, null, 2),
      'application/json'
    );
    onNotify('Downloaded re-uploadable .otto.json timeline file!');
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
            {/* Player-Safe Spoiler Shield (locked ON in Player Mode) */}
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
            {!playerSafe && activeTab === 'text' && textFormat === 'discord' && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#d8b4fe]">
                <input
                  type="checkbox"
                  checked={spoilerWrapDmNotes}
                  onChange={(e) => setSpoilerWrapDmNotes(e.target.checked)}
                  className="accent-[#a855f7]"
                />
                ||Spoiler|| DM Notes
              </label>
            )}
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* TAB 1: MULTI-FORMAT TEXT & DATA EXPORTS */}
          {activeTab === 'text' && (
            <div className="space-y-3.5">
              {/* Format Picker Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'plain', icon: FileText },
                    { id: 'discord', icon: MessageSquare },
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

          {/* TAB 2: STYLED HANDOUT PNG */}
          {activeTab === 'image' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#8e9ab0] mr-1">Handout Theme:</span>
                  {(Object.keys(THEME_STYLES) as HandoutTheme[]).map((tKey) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => setTheme(tKey)}
                      className={`px-3 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        theme === tKey
                          ? 'bg-[#d4a853]/20 border-[#d4a853] text-[#f8e6bd]'
                          : 'bg-[#171d2a] border-[#29334a] text-[#9aa5ba] hover:text-white'
                      }`}
                    >
                      {THEME_STYLES[tKey].label}
                    </button>
                  ))}
                </div>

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
                    backgroundColor: themePalette.bg,
                    color: themePalette.textColor,
                    border: `1px solid ${themePalette.border}`,
                    width: '740px',
                    margin: '0 auto',
                    padding: '32px 36px',
                    borderRadius: '14px',
                    fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
                  }}
                >
                  <div
                    style={{
                      borderBottom: `2px solid ${themePalette.accent}66`,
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
                          color: themePalette.accent,
                          fontWeight: 700,
                          marginBottom: '4px',
                        }}
                      >
                        {playerSafe ? 'Player Lore Chronicle' : 'Dungeon Master Archive'}
                        {scopeTitle ? ` · ${scopeTitle}` : ''}
                      </div>
                      <h3
                        style={{
                          fontFamily: "Georgia, 'Times New Roman', serif",
                          fontSize: '28px',
                          lineHeight: 1.15,
                          margin: 0,
                          color: themePalette.titleColor,
                        }}
                      >
                        {world.name}
                      </h3>
                      {world.subtitle && (
                        <p
                          style={{
                            margin: '5px 0 0',
                            fontSize: '13px',
                            color: themePalette.mutedColor,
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
                        color: themePalette.mutedColor,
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
                        color: themePalette.mutedColor,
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
                            fontFamily: "Georgia, 'Times New Roman', serif",
                            fontSize: '16px',
                            fontWeight: 700,
                            color: themePalette.accent,
                            borderBottom: `1px dashed ${themePalette.border}`,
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
                                backgroundColor: themePalette.cardBg,
                                border: `1px solid ${
                                  ev.isMajor ? `${themePalette.accent}88` : themePalette.border
                                }`,
                                borderLeft: `4px solid ${
                                  ev.isMajor
                                    ? themePalette.accent
                                    : ev.tags[0]?.color ?? themePalette.border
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
                                    color: themePalette.accent,
                                  }}
                                >
                                  {ev.isMajor ? '★ ' : ''}
                                  {ev.dateLabel}
                                </span>
                                {includeLocations && ev.locationNote && (
                                  <span
                                    style={{
                                      fontSize: '11px',
                                      color: themePalette.mutedColor,
                                    }}
                                  >
                                    {ev.locationNote}
                                  </span>
                                )}
                              </div>

                              <div
                                style={{
                                  fontFamily: "Georgia, 'Times New Roman', serif",
                                  fontSize: '16px',
                                  fontWeight: 700,
                                  color: themePalette.titleColor,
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
                                    border: `1px solid ${themePalette.border}`,
                                  }}
                                />
                              )}

                              {ev.parentEventTitle && (
                                <div
                                  style={{
                                    fontSize: '11px',
                                    color: themePalette.mutedColor,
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
                                  color: themePalette.textColor,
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
                                        color: themePalette.titleColor,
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
                      borderTop: `1px solid ${themePalette.border}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '10px',
                      color: themePalette.mutedColor,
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
                  Paste a Discord Channel Webhook URL (Server Settings → Integrations → Webhooks) to publish formatted Era embeds directly into your `#lore` channel—no bot setup needed.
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
                      style={{ borderLeftColor: themePalette.accent }}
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

          {/* TAB 4: STANDALONE INTERACTIVE HTML */}
          {activeTab === 'html' && (
            <div className="max-w-2xl mx-auto py-4 space-y-5">
              <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-5 space-y-4">
                <div>
                  <h3 className="font-display text-lg text-[#f7f2e7] mb-1">
                    Self-Contained Interactive Player Handout (.html)
                  </h3>
                  <p className="text-xs text-[#9ea8bc] leading-relaxed">
                    Exports a single zero-dependency HTML file you can drop directly into Discord. When players open it in their browser, they get live search and clickable Character/Region tag filters—and with{' '}
                    <span className="text-[#5eead4] font-medium">Player-Safe ON</span>, DM secrets are completely removed before the file is generated.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#8e9ab0]">Color Theme:</span>
                  {(Object.keys(THEME_STYLES) as HandoutTheme[]).map((tKey) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => setTheme(tKey)}
                      className={`px-3 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                        theme === tKey
                          ? 'bg-[#d4a853]/20 border-[#d4a853] text-[#f8e6bd]'
                          : 'bg-[#171d2a] border-[#29334a] text-[#9aa5ba]'
                      }`}
                    >
                      {THEME_STYLES[tKey].label}
                    </button>
                  ))}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download Interactive HTML Chronicle
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: RE-UPLOADABLE TIMELINE FILE (.otto.json) WITH DM ACCESS LEVEL */}
          {activeTab === 'file' && (
            <div className="max-w-2xl mx-auto py-2">
              <div className="rounded-xl border border-[#252e42] bg-[#0e121b] p-5 space-y-4">
                <div>
                  <h3 className="font-display text-lg text-[#f7f2e7] mb-1">
                    Export Otto Timeline File (.otto.json) &amp; Player Access Level
                  </h3>
                  <p className="text-xs text-[#9ea8bc] leading-relaxed">
                    Downloads this timeline scope ({sanitizedEvents.length} events, custom calendar, nested tags, images, folders, and interactive node map) as a `.otto.json` file players can upload into Otto.
                  </p>
                </div>

                {playerSafe && !isLockedPlayerMode ? (
                  <div className="rounded-xl border border-[#14b8a6]/35 bg-[#0a1919] p-4 space-y-3">
                    <div className="text-xs font-semibold text-[#99f6e4]">
                      DM-Controlled Player Restrictions for This Export
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        ['read_only', 'folder_rename', 'folder_contribute'] as PlayerAccessLevel[]
                      ).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setExportAccessLevel(lvl)}
                          className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                            exportAccessLevel === lvl
                              ? 'bg-[#0d9488]/25 border-[#2dd4bf] text-[#ccfbf1]'
                              : 'bg-[#0e151a] border-[#213338] text-[#8ab4b0] hover:border-[#2dd4bf]/50'
                          }`}
                        >
                          <div className="text-xs font-semibold">
                            {PLAYER_ACCESS_META[lvl].shortLabel}
                          </div>
                          <div className="text-[10px] opacity-80 mt-1 leading-snug">
                            {PLAYER_ACCESS_META[lvl].description}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-[#7ec4bc] mb-1">
                          Lock Export to Specific Player
                        </label>
                        <select
                          value={assignedPlayerId}
                          onChange={(e) => setAssignedPlayerId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-md bg-[#0e151a] border border-[#233a3d] text-xs text-[#e6fffb]"
                        >
                          <option value="">Any Player (Player selects identity)</option>
                          {world.players.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                              {p.roleNote ? ` — ${p.roleNote}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5 text-xs text-[#99f6e4] pt-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowMapView}
                            onChange={(e) => setAllowMapView(e.target.checked)}
                            className="accent-[#14b8a6]"
                          />
                          Allow Interactive Node Map
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowPlayerExports}
                            onChange={(e) => setAllowPlayerExports(e.target.checked)}
                            className="accent-[#14b8a6]"
                          />
                          Allow Player Handout Exports
                        </label>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg bg-[#141a27] border border-[#27324a] px-3.5 py-2.5 text-xs text-[#b8c1d4]">
                    Mode:{' '}
                    <strong className={playerSafe ? 'text-[#5eead4]' : 'text-[#d8b4fe]'}>
                      {playerSafe
                        ? 'Player-Safe (DM secrets stripped)'
                        : 'Full DM Archive (unlocked backup including secrets)'}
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

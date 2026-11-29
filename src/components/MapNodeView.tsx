import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Building2,
  Castle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  EyeOff,
  ImagePlus,
  Landmark,
  Link2,
  Lock,
  MapPin,
  Mountain,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Route,
  Skull,
  Swords,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  PRESET_TAG_COLORS,
  type MapEdge,
  type MapNode,
  type MapNodePresetIcon,
  type Tag,
  type TimelineEvent,
  type WorldMapConfig,
  type WorldProject,
} from '../types';
import { formatDateRange, formatWorldDate } from '../utils/calendar';
import { processUploadedImage } from '../utils/images';
import { TagPill } from './TagPill';

interface MapNodeViewProps {
  world: WorldProject;
  events: TimelineEvent[];
  isPlayerView: boolean;
  canEditMap: boolean;
  onUpdateMapConfig: (next: WorldMapConfig) => void;
  onSelectEvent: (event: TimelineEvent) => void;
  onToggleTag: (tagId: string) => void;
  onNotify: (msg: string) => void;
}

const PRESET_ICONS: Array<{
  id: MapNodePresetIcon;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: 'city', label: 'City', icon: Building2 },
  { id: 'fortress', label: 'Fortress', icon: Castle },
  { id: 'battlefield', label: 'Battle', icon: Swords },
  { id: 'mountain', label: 'Highland', icon: Mountain },
  { id: 'crown', label: 'Capital', icon: Crown },
  { id: 'ruin', label: 'Ruin / Vault', icon: Skull },
  { id: 'port', label: 'Port', icon: Anchor },
  { id: 'landmark', label: 'Landmark', icon: Landmark },
];

function PresetNodeGlyph({
  preset,
  className = 'w-4 h-4',
  style,
}: {
  preset: MapNodePresetIcon;
  className?: string;
  style?: React.CSSProperties;
}) {
  const entry = PRESET_ICONS.find((p) => p.id === preset) ?? PRESET_ICONS[0];
  const Icon = entry.icon;
  return <Icon className={className} style={style} />;
}

/**
 * Atmospheric built-in fantasy cartography SVG shown until the DM uploads their own map image.
 */
const DefaultCartographicBackdrop: React.FC<{ worldName: string }> = ({ worldName }) => (
  <svg
    viewBox="0 0 1200 750"
    preserveAspectRatio="none"
    className="w-full h-full block select-none pointer-events-none"
  >
    <defs>
      <radialGradient id="atlas-bg" cx="50%" cy="48%" r="65%">
        <stop offset="0%" stopColor="#1b2232" />
        <stop offset="65%" stopColor="#121825" />
        <stop offset="100%" stopColor="#0b0f18" />
      </radialGradient>
      <pattern id="atlas-grid" width="60" height="60" patternUnits="userSpaceOnUse">
        <path
          d="M 60 0 L 0 0 0 60"
          fill="none"
          stroke="rgba(212,168,83,0.06)"
          strokeWidth="1"
        />
      </pattern>
      <linearGradient id="land-grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#262c3a" />
        <stop offset="50%" stopColor="#1f2533" />
        <stop offset="100%" stopColor="#1a202d" />
      </linearGradient>
    </defs>

    <rect width="1200" height="750" fill="url(#atlas-bg)" />
    <rect width="1200" height="750" fill="url(#atlas-grid)" />

    {/* Stylized continental landmass */}
    <path
      d="M 110,95 C 240,55 430,48 640,75 C 830,100 1010,80 1110,165 C 1155,260 1135,440 1075,565 C 1010,665 820,695 620,685 C 430,678 240,690 155,595 C 95,510 125,380 95,270 C 78,200 72,135 110,95 Z"
      fill="url(#land-grad)"
      stroke="rgba(212,168,83,0.28)"
      strokeWidth="2.5"
    />

    {/* Subtle coastline echo */}
    <path
      d="M 96,86 C 232,42 435,34 650,62 C 846,88 1025,68 1126,158 C 1170,260 1150,450 1088,576 C 1020,682 825,710 618,700 C 425,692 230,704 142,606 C 80,516 110,382 80,268 C 62,195 58,128 96,86 Z"
      fill="none"
      stroke="rgba(96,165,250,0.12)"
      strokeWidth="1.5"
      strokeDasharray="6 6"
    />

    {/* Winding river from Rosenmark through Red Ford & Sunbridge to Bellavista */}
    <path
      d="M 275,115 C 335,175 470,225 505,285 C 538,340 430,395 405,460 C 382,520 475,575 510,645"
      fill="none"
      stroke="rgba(56,189,248,0.28)"
      strokeWidth="5"
      strokeLinecap="round"
    />

    {/* Glass Sea Basin (East) */}
    <ellipse
      cx="985"
      cy="285"
      rx="92"
      ry="62"
      fill="rgba(13,148,136,0.12)"
      stroke="rgba(45,212,191,0.25)"
      strokeWidth="1.5"
      strokeDasharray="4 4"
    />

    {/* Stylized mountain chevrons near Valenhorn & Ironpass */}
    {[
      [815, 225],
      [855, 240],
      [895, 220],
      [840, 295],
      [885, 315],
      [785, 455],
      [825, 470],
      [865, 452],
    ].map(([mx, my], idx) => (
      <path
        key={idx}
        d={`M ${mx - 14},${my + 12} L ${mx},${my - 10} L ${mx + 14},${my + 12}`}
        fill="none"
        stroke="rgba(212,168,83,0.22)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ))}

    {/* Regional cartography watermarks */}
    <text
      x="295"
      y="120"
      fill="rgba(220,38,38,0.28)"
      fontFamily="Georgia, serif"
      fontSize="24"
      letterSpacing="8"
      fontWeight="700"
    >
      ROSENMARK
    </text>
    <text
      x="275"
      y="560"
      fill="rgba(217,119,6,0.28)"
      fontFamily="Georgia, serif"
      fontSize="24"
      letterSpacing="8"
      fontWeight="700"
    >
      FLORENCE
    </text>
    <text
      x="795"
      y="195"
      fill="rgba(45,212,191,0.28)"
      fontFamily="Georgia, serif"
      fontSize="19"
      letterSpacing="6"
      fontWeight="700"
    >
      VALENHORN
    </text>

    {/* Compass Rose bottom-left */}
    <g transform="translate(88, 660)" opacity="0.45">
      <circle r="34" fill="none" stroke="#d4a853" strokeWidth="1.2" />
      <path d="M 0,-38 L 6,-6 L 38,0 L 6,6 L 0,38 L -6,6 L -38,0 L -6,-6 Z" fill="#d4a853" fillOpacity="0.35" stroke="#d4a853" strokeWidth="1" />
      <text x="-4" y="-44" fill="#d4a853" fontSize="11" fontFamily="Georgia, serif">N</text>
    </g>

    <text
      x="1145"
      y="725"
      textAnchor="end"
      fill="rgba(212,168,83,0.28)"
      fontFamily="Georgia, serif"
      fontSize="14"
      fontStyle="italic"
    >
      {worldName} · Upload a custom DM map anytime
    </text>
  </svg>
);

export const MapNodeView: React.FC<MapNodeViewProps> = ({
  world,
  events,
  isPlayerView,
  canEditMap,
  onUpdateMapConfig,
  onSelectEvent,
  onToggleTag,
  onNotify,
}) => {
  const { mapConfig } = world;
  const [zoom, setZoom] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    mapConfig.nodes[0]?.id ?? null
  );
  const [editingNode, setEditingNode] = useState(false);
  const [placingMode, setPlacingMode] = useState(false);
  const [linkingFromNodeId, setLinkingFromNodeId] = useState<string | null>(null);
  const [showEdges, setShowEdges] = useState(true);
  const [showTimelinePath, setShowTimelinePath] = useState(true);

  // Dragging node to reposition
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const mapSurfaceRef = useRef<HTMLDivElement>(null);
  const mapUploadInputRef = useRef<HTMLInputElement>(null);

  // Timeline Scrubber state (-1 === show all filtered events; 0..events.length-1 === focused step)
  const [scrubberIndex, setScrubberIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);

  const visibleNodes = useMemo(
    () =>
      mapConfig.nodes.filter(
        (n) => !(isPlayerView && n.visibility === 'dm_secret')
      ),
    [mapConfig.nodes, isPlayerView]
  );

  const visibleNodeMap = useMemo(
    () => new Map(visibleNodes.map((n) => [n.id, n])),
    [visibleNodes]
  );

  const tagMap = useMemo(() => new Map(world.tags.map((t) => [t.id, t])), [world.tags]);

  // Clamp scrubber if filter shrinks events
  useEffect(() => {
    if (scrubberIndex >= events.length) {
      setScrubberIndex(events.length > 0 ? events.length - 1 : -1);
    }
  }, [events.length, scrubberIndex]);

  // Auto-advance playback
  useEffect(() => {
    if (!isPlaying || events.length === 0) return;
    const timer = setInterval(() => {
      setScrubberIndex((prev) => {
        if (prev < 0) return 0;
        if (prev >= events.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1800);
    return () => clearInterval(timer);
  }, [isPlaying, events.length]);

  // Map each node -> matching filtered events (via explicit linkedEventIds)
  const nodeEventsMap = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    for (const node of visibleNodes) {
      const linkedSet = new Set(node.linkedEventIds);
      const matching = events.filter((ev) => linkedSet.has(ev.id));
      map.set(node.id, matching);
    }
    return map;
  }, [visibleNodes, events]);

  // Chronological journey polyline points for events up to scrubberIndex (or all events)
  const { journeyPathPoints, activeEventNodeIds, activeScrubEvent } = useMemo(() => {
    const activeScrub =
      scrubberIndex >= 0 && scrubberIndex < events.length
        ? events[scrubberIndex]
        : null;

    const slice =
      scrubberIndex >= 0 ? events.slice(0, scrubberIndex + 1) : events;

    // Build reverse lookup: eventId -> nodes
    const eventToNodes = new Map<string, MapNode[]>();
    for (const node of visibleNodes) {
      for (const eid of node.linkedEventIds) {
        const list = eventToNodes.get(eid) ?? [];
        list.push(node);
        eventToNodes.set(eid, list);
      }
    }

    const pts: Array<{ x: number; y: number; nodeId: string; eventTitle: string }> = [];
    for (const ev of slice) {
      const linkedNodes = eventToNodes.get(ev.id);
      if (!linkedNodes || linkedNodes.length === 0) continue;
      const primary = linkedNodes[0];
      const last = pts[pts.length - 1];
      if (!last || last.nodeId !== primary.id) {
        pts.push({ x: primary.x, y: primary.y, nodeId: primary.id, eventTitle: ev.title });
      }
    }

    const activeIds = new Set<string>();
    if (activeScrub) {
      for (const n of eventToNodes.get(activeScrub.id) ?? []) {
        activeIds.add(n.id);
      }
    }

    return {
      journeyPathPoints: pts,
      activeEventNodeIds: activeIds,
      activeScrubEvent: activeScrub,
    };
  }, [events, scrubberIndex, visibleNodes]);

  const selectedNode = selectedNodeId ? visibleNodeMap.get(selectedNodeId) ?? null : null;

  // Handle uploading custom map background image
  const handleMapImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processUploadedImage(file, {
        maxWidth: 1920,
        maxHeight: 1280,
      });
      onUpdateMapConfig({
        ...mapConfig,
        mapImageUrl: dataUrl,
      });
      onNotify('Uploaded custom world map image!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to upload map image.');
    }
    e.target.value = '';
  };

  // Pointer drag repositioning on map
  const handlePointerMoveOnMap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingNodeId || !canEditMap || !mapSurfaceRef.current) return;
    const rect = mapSurfaceRef.current.getBoundingClientRect();
    const x = Math.min(97, Math.max(3, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(95, Math.max(5, ((e.clientY - rect.top) / rect.height) * 100));

    onUpdateMapConfig({
      ...mapConfig,
      nodes: mapConfig.nodes.map((n) =>
        n.id === draggingNodeId
          ? { ...n, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
          : n
      ),
    });
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placingMode || !canEditMap || !mapSurfaceRef.current) return;
    const rect = mapSurfaceRef.current.getBoundingClientRect();
    const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(94, Math.max(6, ((e.clientY - rect.top) / rect.height) * 100));

    const newNode: MapNode = {
      id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `New Location ${mapConfig.nodes.length + 1}`,
      subtitle: 'City / Point of Interest',
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      color: '#d4a853',
      presetIcon: 'city',
      description: '',
      visibility: 'public',
      tagIds: [],
      linkedEventIds: [],
    };

    onUpdateMapConfig({
      ...mapConfig,
      nodes: [...mapConfig.nodes, newNode],
    });
    setSelectedNodeId(newNode.id);
    setEditingNode(true);
    setPlacingMode(false);
    onNotify('Placed new city node on map — customize its details & icon on the right.');
  };

  const handleNodeClick = (node: MapNode, e: React.MouseEvent) => {
    e.stopPropagation();

    if (linkingFromNodeId && canEditMap) {
      if (linkingFromNodeId === node.id) {
        setLinkingFromNodeId(null);
        return;
      }
      const alreadyExists = mapConfig.edges.some(
        (ed) =>
          (ed.fromNodeId === linkingFromNodeId && ed.toNodeId === node.id) ||
          (ed.fromNodeId === node.id && ed.toNodeId === linkingFromNodeId)
      );
      if (!alreadyExists) {
        const newEdge: MapEdge = {
          id: `edge-${Date.now()}`,
          fromNodeId: linkingFromNodeId,
          toNodeId: node.id,
          color: '#d4a853',
          style: 'route',
        };
        onUpdateMapConfig({
          ...mapConfig,
          edges: [...mapConfig.edges, newEdge],
        });
        onNotify(`Connected route to "${node.name}"`);
      }
      setLinkingFromNodeId(null);
      return;
    }

    setSelectedNodeId(node.id);
    setEditingNode(false);
  };

  const handleSaveNode = (updated: MapNode) => {
    onUpdateMapConfig({
      ...mapConfig,
      nodes: mapConfig.nodes.map((n) => (n.id === updated.id ? updated : n)),
    });
    setEditingNode(false);
    onNotify(`Saved node "${updated.name}"`);
  };

  const handleDeleteNode = (nodeId: string) => {
    onUpdateMapConfig({
      ...mapConfig,
      nodes: mapConfig.nodes.filter((n) => n.id !== nodeId),
      edges: mapConfig.edges.filter(
        (ed) => ed.fromNodeId !== nodeId && ed.toNodeId !== nodeId
      ),
    });
    setSelectedNodeId(null);
    setEditingNode(false);
    onNotify('Removed node from map');
  };

  const handleDeleteEdge = (edgeId: string) => {
    onUpdateMapConfig({
      ...mapConfig,
      edges: mapConfig.edges.filter((ed) => ed.id !== edgeId),
    });
    onNotify('Removed route connection');
  };

  const visibleEdges = useMemo(
    () =>
      mapConfig.edges.filter(
        (ed) => visibleNodeMap.has(ed.fromNodeId) && visibleNodeMap.has(ed.toNodeId)
      ),
    [mapConfig.edges, visibleNodeMap]
  );

  return (
    <div className="space-y-4 pb-8">
      {/* Top Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#232c40] bg-[#121722] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Compass className="w-4 h-4 text-[#d4a853]" />
          <span className="font-display text-base text-[#f5efe0]">{mapConfig.title}</span>
          <span className="text-[11px] font-mono-num text-[#7f8ba3]">
            · {visibleNodes.length} {visibleNodes.length === 1 ? 'node' : 'nodes'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Map Display Toggles */}
          <button
            type="button"
            onClick={() => setShowEdges((v) => !v)}
            className={`px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
              showEdges
                ? 'bg-[#1c2538] border-[#38496c] text-[#e5ebf7]'
                : 'bg-[#151a26] border-[#263046] text-[#838fa6]'
            }`}
          >
            Routes {showEdges ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setShowTimelinePath((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
              showTimelinePath
                ? 'bg-[#d4a853]/20 border-[#d4a853]/55 text-[#f7dca0]'
                : 'bg-[#151a26] border-[#263046] text-[#838fa6]'
            }`}
            title="Show chronological journey line connecting events across nodes"
          >
            <Route className="w-3.5 h-3.5" />
            Chronicle Path
          </button>

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-lg border border-[#273147] bg-[#0d111a]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.2) * 100) / 100))}
              className="p-1.5 text-[#9aa5ba] hover:text-white cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-mono-num text-[11px] text-[#cfd7e8]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.2) * 100) / 100))}
              className="p-1.5 text-[#9aa5ba] hover:text-white cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="p-1.5 text-[#9aa5ba] hover:text-[#d4a853] border-l border-[#232c40] cursor-pointer"
                title="Reset zoom"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* DM Authoring Actions */}
          {canEditMap && (
            <>
              <button
                type="button"
                onClick={() => mapUploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#314060] text-xs text-[#e8e3d5] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#60a5fa]" />
                {mapConfig.mapImageUrl ? 'Replace Map' : 'Upload Map'}
              </button>
              <input
                ref={mapUploadInputRef}
                type="file"
                accept="image/*"
                onChange={handleMapImageUpload}
                className="hidden"
              />
              {mapConfig.mapImageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateMapConfig({ ...mapConfig, mapImageUrl: undefined });
                    onNotify('Reverted to built-in atlas backdrop');
                  }}
                  className="px-2 py-1.5 rounded-lg bg-[#23191e] hover:bg-[#312028] border border-[#4a2b34] text-[11px] text-[#fca5a5] cursor-pointer"
                  title="Remove uploaded map image"
                >
                  Clear Map
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setPlacingMode((v) => !v);
                  setLinkingFromNodeId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  placingMode
                    ? 'bg-[#34d399] text-[#051a12]'
                    : 'bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {placingMode ? 'Click Map to Place...' : 'Place Node'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Instruction Banner (Placing or Linking Route) */}
      {(placingMode || linkingFromNodeId) && (
        <div className="rounded-lg border border-[#d4a853]/50 bg-[#d4a853]/12 px-4 py-2 text-xs text-[#f8e6bd] flex items-center justify-between">
          <span>
            {placingMode
              ? 'Click anywhere on the map to place a new city / point of interest node.'
              : `Click another node on the map to draw a route from "${
                  visibleNodeMap.get(linkingFromNodeId!)?.name ?? 'node'
                }".`}
          </span>
          <button
            type="button"
            onClick={() => {
              setPlacingMode(false);
              setLinkingFromNodeId(null);
            }}
            className="underline hover:text-white cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Main Split: Interactive Map Canvas + Right City Details Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Map Canvas */}
        <div className="xl:col-span-8 space-y-3">
          <div className="rounded-2xl border border-[#263046] bg-[#0b0f18] overflow-auto shadow-2xl max-h-[68vh]">
            <div
              ref={mapSurfaceRef}
              onClick={handleMapClick}
              onPointerMove={handlePointerMoveOnMap}
              onPointerUp={() => setDraggingNodeId(null)}
              onPointerLeave={() => setDraggingNodeId(null)}
              style={{
                width: `${zoom * 100}%`,
                minWidth: '100%',
              }}
              className={`relative aspect-[16/10] select-none ${
                placingMode ? 'cursor-crosshair' : 'cursor-default'
              }`}
            >
              {/* Background Map Image or Built-in Cartography */}
              {mapConfig.mapImageUrl ? (
                <img
                  src={mapConfig.mapImageUrl}
                  alt={mapConfig.title}
                  draggable={false}
                  className="w-full h-full object-cover block pointer-events-none"
                />
              ) : (
                <DefaultCartographicBackdrop worldName={world.name} />
              )}

              {/* SVG Edges & Chronological Timeline Path */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none z-10"
              >
                {showEdges &&
                  visibleEdges.map((edge) => {
                    const from = visibleNodeMap.get(edge.fromNodeId);
                    const to = visibleNodeMap.get(edge.toNodeId);
                    if (!from || !to) return null;
                    return (
                      <line
                        key={edge.id}
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={edge.color ?? '#94a3b8'}
                        strokeOpacity={0.55}
                        strokeWidth={edge.style === 'route' ? 0.55 : 0.35}
                        strokeDasharray={
                          edge.style === 'dashed'
                            ? '1.4 1.2'
                            : edge.style === 'route'
                              ? '2.2 0.9'
                              : undefined
                        }
                      />
                    );
                  })}

                {/* Glowing Chronological Timeline Journey Polyline */}
                {showTimelinePath && journeyPathPoints.length >= 2 && (
                  <polyline
                    points={journeyPathPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#f3d48c"
                    strokeWidth="0.65"
                    strokeOpacity="0.88"
                    strokeDasharray="1.6 1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>

              {/* Interactive City / Location Nodes */}
              {visibleNodes.map((node) => {
                const nodeEvents = nodeEventsMap.get(node.id) ?? [];
                const isSelected = selectedNodeId === node.id;
                const isPulsing = activeEventNodeIds.has(node.id);
                const isLinkSource = linkingFromNodeId === node.id;

                return (
                  <div
                    key={node.id}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group"
                  >
                    {isPulsing && (
                      <span
                        className="absolute w-12 h-12 rounded-full animate-ping opacity-45 pointer-events-none"
                        style={{ backgroundColor: node.color }}
                      />
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleNodeClick(node, e)}
                      onPointerDown={(e) => {
                        if (!canEditMap || placingMode || linkingFromNodeId) return;
                        if (e.button === 0 && e.shiftKey) {
                          e.stopPropagation();
                          setDraggingNodeId(node.id);
                        }
                      }}
                      title={
                        canEditMap
                          ? `${node.name} — Click for details · Hold Shift + drag to reposition`
                          : `${node.name} — Click to view city details & history`
                      }
                      style={{
                        borderColor:
                          isSelected || isPulsing || isLinkSource ? '#fff7e0' : node.color,
                        backgroundColor: node.iconImageUrl ? '#0f141f' : `${node.color}2b`,
                        boxShadow:
                          isSelected || isPulsing
                            ? `0 0 20px ${node.color}, 0 0 0 3px rgba(212,168,83,0.45)`
                            : `0 4px 14px rgba(0,0,0,0.65)`,
                      }}
                      className={`relative w-10 h-10 rounded-full border-2 flex items-center justify-center backdrop-blur-xs transition-transform cursor-pointer ${
                        isSelected || isPulsing
                          ? 'scale-115'
                          : 'hover:scale-110'
                      }`}
                    >
                      {node.iconImageUrl ? (
                        <img
                          src={node.iconImageUrl}
                          alt={node.name}
                          draggable={false}
                          className="w-7 h-7 object-contain rounded-full"
                        />
                      ) : (
                        <PresetNodeGlyph
                          preset={node.presetIcon}
                          className="w-4.5 h-4.5"
                          style={{ color: isSelected ? '#ffffff' : node.color }}
                        />
                      )}

                      {/* Event Count Badge */}
                      {nodeEvents.length > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#d4a853] text-[#120e07] font-mono-num text-[10px] font-bold flex items-center justify-center shadow">
                          {nodeEvents.length}
                        </span>
                      )}

                      {node.visibility === 'dm_secret' && !isPlayerView && (
                        <span className="absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-[#a855f7] text-white flex items-center justify-center">
                          <EyeOff className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>

                    {/* Crisp Node Label */}
                    <span
                      onClick={(e) => handleNodeClick(node, e)}
                      className={`mt-1 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
                        isSelected
                          ? 'bg-[#1a160c]/95 border-[#d4a853] text-[#fdf2d6]'
                          : 'bg-[#0c1018]/90 border-[#28334a]/80 text-[#e8e3d5] group-hover:border-[#d4a853]/70'
                      }`}
                    >
                      {node.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Timeline Scrubber Bar */}
          <div className="rounded-xl border border-[#232c40] bg-[#121722] px-4 py-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={events.length === 0}
                  onClick={() => {
                    if (isPlaying) {
                      setIsPlaying(false);
                    } else {
                      if (scrubberIndex < 0 || scrubberIndex >= events.length - 1) {
                        setScrubberIndex(0);
                      }
                      setIsPlaying(true);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#d4a853] hover:bg-[#e1b766] disabled:opacity-40 text-[#120e07] text-xs font-semibold cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>

                <button
                  type="button"
                  disabled={events.length === 0 || scrubberIndex <= 0}
                  onClick={() => {
                    setIsPlaying(false);
                    setScrubberIndex((i) => Math.max(0, i - 1));
                  }}
                  className="p-1 rounded-md bg-[#1a2234] hover:bg-[#232e46] disabled:opacity-35 text-[#cfd7e8] cursor-pointer"
                  title="Previous event"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={events.length === 0 || scrubberIndex >= events.length - 1}
                  onClick={() => {
                    setIsPlaying(false);
                    setScrubberIndex((i) => (i < 0 ? 0 : Math.min(events.length - 1, i + 1)));
                  }}
                  className="p-1 rounded-md bg-[#1a2234] hover:bg-[#232e46] disabled:opacity-35 text-[#cfd7e8] cursor-pointer"
                  title="Next event"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setScrubberIndex(-1);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                    scrubberIndex === -1
                      ? 'bg-[#222c42] border-[#44567d] text-white font-medium'
                      : 'bg-[#161c2a] border-[#263046] text-[#8d99b0] hover:text-white'
                  }`}
                >
                  Show All ({events.length})
                </button>
              </div>

              <div className="text-xs text-[#cfd7e8] truncate max-w-md">
                {activeScrubEvent ? (
                  <button
                    type="button"
                    onClick={() => onSelectEvent(activeScrubEvent)}
                    className="inline-flex items-center gap-2 hover:text-[#f3d48c] cursor-pointer"
                  >
                    <span className="font-mono-num text-[#d4a853] font-semibold">
                      {formatWorldDate(activeScrubEvent.startDate, world.calendar, 'compact')}
                    </span>
                    <span className="font-medium truncate">{activeScrubEvent.title}</span>
                  </button>
                ) : (
                  <span className="text-[#8894ab]">
                    All {events.length} filtered events active ·{' '}
                    {canEditMap
                      ? 'Hold Shift + drag any node to reposition it.'
                      : 'Click any city node to inspect its lore.'}
                  </span>
                )}
              </div>
            </div>

            {events.length > 1 && (
              <input
                type="range"
                min={-1}
                max={events.length - 1}
                value={scrubberIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  setScrubberIndex(Number(e.target.value));
                }}
                className="w-full accent-[#d4a853] cursor-pointer"
              />
            )}
          </div>
        </div>

        {/* Right Panel: Selected City / Node Details OR Node Editor */}
        <div className="xl:col-span-4 rounded-2xl border border-[#242e42] bg-[#121722] overflow-hidden shadow-xl">
          {!selectedNode ? (
            <div className="p-8 text-center space-y-2">
              <MapPin className="w-8 h-8 text-[#d4a853]/70 mx-auto" />
              <h3 className="font-display text-lg text-[#f3ede0]">Select a Map Node</h3>
              <p className="text-xs text-[#8894ab]">
                Click any city, fortress, or battlefield point on the map to read its details and chronological history.
              </p>
            </div>
          ) : editingNode && canEditMap ? (
            <NodeEditorPanel
              node={selectedNode}
              world={world}
              onSave={handleSaveNode}
              onDelete={handleDeleteNode}
              onCancel={() => setEditingNode(false)}
            />
          ) : (
            <div className="flex flex-col max-h-[74vh] overflow-y-auto">
              {/* Optional Location Banner Art */}
              {selectedNode.imageUrl && (
                <div className="relative h-40 bg-[#0b0e15] border-b border-[#222a3c] shrink-0">
                  <img
                    src={selectedNode.imageUrl}
                    alt={selectedNode.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 space-y-4">
                {/* Node Title Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl border-2 flex items-center justify-center shrink-0 bg-[#0e131e]"
                      style={{ borderColor: selectedNode.color }}
                    >
                      {selectedNode.iconImageUrl ? (
                        <img
                          src={selectedNode.iconImageUrl}
                          alt={selectedNode.name}
                          className="w-8 h-8 object-contain rounded"
                        />
                      ) : (
                        <PresetNodeGlyph
                          preset={selectedNode.presetIcon}
                          className="w-5 h-5"
                          style={{ color: selectedNode.color }}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-xl text-[#f7f2e7] leading-tight">
                        {selectedNode.name}
                      </h3>
                      {selectedNode.subtitle && (
                        <p className="text-xs text-[#98a4bc] italic mt-0.5">
                          {selectedNode.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  {canEditMap && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setLinkingFromNodeId(selectedNode.id)}
                        title="Draw a route connecting this node to another node"
                        className="p-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#2d3954] text-[#9eb0cf] hover:text-[#d4a853] cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNode(true)}
                        title="Edit node details, custom icon & linked events"
                        className="p-1.5 rounded-lg bg-[#1a2234] hover:bg-[#232e46] border border-[#2d3954] text-[#9eb0cf] hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* City Description */}
                {selectedNode.description ? (
                  <p className="text-xs sm:text-sm text-[#d4dbea] leading-relaxed">
                    {selectedNode.description}
                  </p>
                ) : (
                  <p className="text-xs text-[#6c7891] italic">No location lore written yet.</p>
                )}

                {/* DM Secret Notes */}
                {!isPlayerView && selectedNode.dmNotes && (
                  <div className="rounded-lg bg-[#1b1526] border border-[#a855f7]/35 px-3 py-2 text-xs text-[#d6c2ee] flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#c084fc] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold uppercase tracking-wider text-[10px] text-[#c084fc] block mb-0.5">
                        DM Location Secret
                      </span>
                      {selectedNode.dmNotes}
                    </div>
                  </div>
                )}

                {/* Linked Tags */}
                {selectedNode.tagIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.tagIds
                      .map((id) => tagMap.get(id))
                      .filter((t): t is Tag => Boolean(t))
                      .map((t) => (
                        <TagPill key={t.id} tag={t} onClick={() => onToggleTag(t.id)} />
                      ))}
                  </div>
                )}

                {/* Connected Routes */}
                {visibleEdges.some(
                  (ed) =>
                    ed.fromNodeId === selectedNode.id || ed.toNodeId === selectedNode.id
                ) && (
                  <div className="pt-3 border-t border-[#20283a] space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-[#828fa8]">
                      Connected Routes
                    </div>
                    <div className="space-y-1">
                      {visibleEdges
                        .filter(
                          (ed) =>
                            ed.fromNodeId === selectedNode.id ||
                            ed.toNodeId === selectedNode.id
                        )
                        .map((ed) => {
                          const otherId =
                            ed.fromNodeId === selectedNode.id
                              ? ed.toNodeId
                              : ed.fromNodeId;
                          const other = visibleNodeMap.get(otherId);
                          if (!other) return null;
                          return (
                            <div
                              key={ed.id}
                              className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-[#161c2a] border border-[#242e42]"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedNodeId(other.id)}
                                className="flex items-center gap-2 text-left hover:text-[#f3d48c] cursor-pointer truncate"
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: other.color }}
                                />
                                <span className="truncate">{other.name}</span>
                                {ed.label && (
                                  <span className="text-[10px] text-[#7f8ba3]">
                                    ({ed.label})
                                  </span>
                                )}
                              </button>
                              {canEditMap && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEdge(ed.id)}
                                  className="text-[#7c879d] hover:text-[#f87171] p-0.5 cursor-pointer"
                                  title="Delete route"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Chronological Events at This City/Node */}
                <div className="pt-3 border-t border-[#20283a] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-[#d4a853]">
                      Chronicle History Here ({(nodeEventsMap.get(selectedNode.id) ?? []).length})
                    </span>
                  </div>

                  {(nodeEventsMap.get(selectedNode.id) ?? []).length === 0 ? (
                    <p className="text-xs text-[#6c7891] italic">
                      No matching timeline events linked to this node.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {(nodeEventsMap.get(selectedNode.id) ?? []).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onSelectEvent(ev)}
                          className="w-full text-left rounded-xl border border-[#253047] bg-[#161d2c] hover:border-[#d4a853]/65 p-3 transition-colors cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num text-[11px] font-semibold text-[#d4a853]">
                              {formatDateRange(
                                ev.startDate,
                                ev.endDate,
                                world.calendar,
                                'compact'
                              )}
                            </span>
                            {ev.visibility === 'dm_secret' && !isPlayerView && (
                              <EyeOff className="w-3 h-3 text-[#c084fc]" />
                            )}
                          </div>
                          <div className="font-display text-sm text-[#f5efe0]">
                            {ev.title}
                          </div>
                          {ev.imageUrl && (
                            <img
                              src={ev.imageUrl}
                              alt={ev.title}
                              className="w-full h-24 object-cover rounded-md mt-1.5 border border-[#29344d]"
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Inline Node Editor Panel (DM Only) ─── */

interface NodeEditorPanelProps {
  node: MapNode;
  world: WorldProject;
  onSave: (updated: MapNode) => void;
  onDelete: (nodeId: string) => void;
  onCancel: () => void;
}

const NodeEditorPanel: React.FC<NodeEditorPanelProps> = ({
  node,
  world,
  onSave,
  onDelete,
  onCancel,
}) => {
  const [name, setName] = useState(node.name);
  const [subtitle, setSubtitle] = useState(node.subtitle ?? '');
  const [color, setColor] = useState(node.color);
  const [presetIcon, setPresetIcon] = useState<MapNodePresetIcon>(node.presetIcon);
  const [iconImageUrl, setIconImageUrl] = useState(node.iconImageUrl ?? '');
  const [imageUrl, setImageUrl] = useState(node.imageUrl ?? '');
  const [description, setDescription] = useState(node.description);
  const [dmNotes, setDmNotes] = useState(node.dmNotes ?? '');
  const [visibility, setVisibility] = useState<'public' | 'dm_secret'>(node.visibility);
  const [tagIds, setTagIds] = useState<string[]>(node.tagIds);
  const [linkedEventIds, setLinkedEventIds] = useState<string[]>(node.linkedEventIds);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const iconFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processUploadedImage(file, {
        maxWidth: 160,
        maxHeight: 160,
        preserveTransparency: true,
      });
      setIconImageUrl(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Icon upload failed.');
    }
    e.target.value = '';
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processUploadedImage(file, {
        maxWidth: 800,
        maxHeight: 480,
      });
      setImageUrl(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Banner upload failed.');
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      ...node,
      name: name.trim(),
      subtitle: subtitle.trim() || undefined,
      color,
      presetIcon,
      iconImageUrl: iconImageUrl.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      description: description.trim(),
      dmNotes: dmNotes.trim() || undefined,
      visibility,
      tagIds,
      linkedEventIds,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 space-y-3.5 max-h-[74vh] overflow-y-auto"
    >
      <div className="flex items-center justify-between pb-2 border-b border-[#222a3c]">
        <h3 className="font-display text-base text-[#f7f2e7]">Edit Map Node</h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-[#8c97ad] hover:text-white p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Custom Uploaded Node Icon */}
      <div className="rounded-xl border border-[#242d40] bg-[#0e121b] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#d4a853]">
            Node Map Icon
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => iconFileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#f3d48c] cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              Upload Custom Icon
            </button>
            {iconImageUrl && (
              <button
                type="button"
                onClick={() => setIconImageUrl('')}
                className="text-[11px] text-[#f87171] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <input
            ref={iconFileRef}
            type="file"
            accept="image/*"
            onChange={handleIconUpload}
            className="hidden"
          />
        </div>

        {iconImageUrl ? (
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-full border-2 flex items-center justify-center bg-[#141a26]"
              style={{ borderColor: color }}
            >
              <img
                src={iconImageUrl}
                alt="Custom node icon"
                className="w-8 h-8 object-contain rounded-full"
              />
            </div>
            <span className="text-[11px] text-[#9eb0cf]">
              Using custom uploaded icon on the map.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {PRESET_ICONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setPresetIcon(id)}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[10px] cursor-pointer ${
                  presetIcon === id
                    ? 'bg-[#d4a853]/20 border-[#d4a853] text-[#f8e6bd]'
                    : 'bg-[#151c2a] border-[#263046] text-[#95a1b8] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
        {uploadError && <p className="text-[11px] text-[#f87171]">{uploadError}</p>}
      </div>

      {/* Location Scene Banner Image */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#242d40] bg-[#0e121b] px-3 py-2">
        <span className="text-[11px] text-[#9ea8bc]">City Banner Artwork</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => bannerFileRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1d2536] hover:bg-[#273248] border border-[#323e57] text-[11px] text-[#dce3f0] cursor-pointer"
          >
            <ImagePlus className="w-3 h-3 text-[#60a5fa]" />
            {imageUrl ? 'Replace Banner' : 'Upload Banner'}
          </button>
          {imageUrl && (
            <button
              type="button"
              onClick={() => setImageUrl('')}
              className="text-[11px] text-[#f87171] cursor-pointer"
            >
              Remove
            </button>
          )}
          <input
            ref={bannerFileRef}
            type="file"
            accept="image/*"
            onChange={handleBannerUpload}
            className="hidden"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] text-[#b8c1d4] mb-1">City / Node Name *</label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0] focus:outline-none focus:border-[#d4a853]"
        />
      </div>

      <div>
        <label className="block text-[11px] text-[#b8c1d4] mb-1">Subtitle</label>
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="e.g., Fortified River Capital"
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0]"
        />
      </div>

      {/* Color & Visibility */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {PRESET_TAG_COLORS.slice(0, 8).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-5 h-5 rounded-full cursor-pointer ${
                color === c ? 'ring-2 ring-white ring-offset-1 ring-offset-[#121722]' : ''
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as 'public' | 'dm_secret')}
          className="px-2 py-1 rounded bg-[#151c2a] border border-[#2a344a] text-[11px] text-[#e8e3d5]"
        >
          <option value="public">Public Node</option>
          <option value="dm_secret">DM Secret Node</option>
        </select>
      </div>

      <div>
        <label className="block text-[11px] text-[#b8c1d4] mb-1">City Lore Details</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0c1018] border border-[#2b3449] text-xs text-[#f5efe0]"
        />
      </div>

      <div>
        <label className="block text-[11px] text-[#d8b4fe] mb-1">DM Secret Notes</label>
        <textarea
          rows={2}
          value={dmNotes}
          onChange={(e) => setDmNotes(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#171222] border border-[#a855f7]/35 text-xs text-[#e5d5f8]"
        />
      </div>

      {/* Link Timeline Events to This City */}
      <div>
        <label className="block text-[11px] font-semibold text-[#d4a853] mb-1">
          Linked Timeline Events ({linkedEventIds.length})
        </label>
        <div className="max-h-32 overflow-y-auto rounded-lg border border-[#242d40] bg-[#0c1018] p-2 space-y-1">
          {world.events.map((ev) => {
            const checked = linkedEventIds.includes(ev.id);
            return (
              <label
                key={ev.id}
                className="flex items-center gap-2 text-[11px] text-[#cfd7e8] cursor-pointer hover:text-white"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setLinkedEventIds((prev) =>
                      prev.includes(ev.id)
                        ? prev.filter((x) => x !== ev.id)
                        : [...prev, ev.id]
                    )
                  }
                  className="accent-[#d4a853]"
                />
                <span className="truncate">{ev.title}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Link Region/Faction Tags */}
      <div>
        <label className="block text-[11px] text-[#b8c1d4] mb-1">Associated Tags</label>
        <div className="flex flex-wrap gap-1">
          {world.tags.map((t) => {
            const active = tagIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  setTagIds((prev) =>
                    prev.includes(t.id)
                      ? prev.filter((x) => x !== t.id)
                      : [...prev, t.id]
                  )
                }
                style={{
                  borderColor: active ? t.color : '#283247',
                  backgroundColor: active ? `${t.color}28` : '#141a26',
                }}
                className="px-2 py-0.5 rounded-full border text-[10px] text-[#e8e3d5] cursor-pointer"
              >
                {t.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[#222a3c]">
        <button
          type="button"
          onClick={() => onDelete(node.id)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-[#f87171] hover:bg-[#f87171]/15 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 rounded text-xs text-[#9ea8bc] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-1 rounded bg-[#d4a853] hover:bg-[#e1b766] text-[#120e07] text-xs font-semibold cursor-pointer"
          >
            Save Node
          </button>
        </div>
      </div>
    </form>
  );
};

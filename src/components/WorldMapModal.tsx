import React, { useMemo, useState } from 'react';
import { Compass, Lock, MapPin, Maximize2, Navigation, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getLocale, isRtlLanguage, type GameLanguage } from '../game/i18n';
import type { GamePhase, NpcMapMarker, WorldZone } from '../game/types';
import {
  FOREST_COAST_PATH,
  FOREST_CRASH_SPOT,
  FOREST_GIANT_TREE,
  FOREST_HUTS,
  FOREST_LANDMARKS,
  FOREST_SWAMPS,
  FOREST_TRAILS,
  MEADOW_BEACH_RECT,
  MEADOW_COAST_PATH,
  MEADOW_HIGHLANDS_PATH,
  MEADOW_HOUSES,
  MEADOW_LANDMARKS,
  MEADOW_MOUNTAIN_ROAD_POINTS,
  MEADOW_PIER_RECTS,
  MEADOW_REPAIR_HOUSE_SPOT,
  MEADOW_ROADS,
  MEADOW_SHOPS,
  MEADOW_VESSELS,
  OPEN_WORLD_BUILDINGS,
  OPEN_WORLD_COAST_PATH,
  OPEN_WORLD_CONCERT_STAGE,
  OPEN_WORLD_HILLTOP_PATH,
  OPEN_WORLD_LANDMARKS,
  OPEN_WORLD_PLAZA,
  OPEN_WORLD_ROADS,
  OPEN_WORLD_SAND_BEACH_RECT,
  OPEN_WORLD_STAIRS_POINTS,
  WORLD_ARCHIPELAGO_ISLANDS,
  type WorldArchipelagoIsland,
} from '../game/worldMapData';

interface WorldMapModalProps {
  open: boolean;
  language: GameLanguage;
  phase: GamePhase;
  zone: WorldZone;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  npcMarkers: NpcMapMarker[];
  onClose: () => void;
}

type FocusMode = 'overview' | 'mushroom_town' | 'sailor_meadow' | 'whispering_forest';

const VIEWBOX_BY_FOCUS: Record<FocusMode, string> = {
  overview: '0 0 1000 580',
  mushroom_town: '130 190 315 220',
  sailor_meadow: '495 85 315 295',
  whispering_forest: '40 60 220 190',
};

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  open,
  language,
  phase,
  zone,
  playerX,
  playerZ,
  playerYaw,
  npcMarkers,
  onClose,
}) => {
  const isForestPhase =
    phase === 'whispering_forest' || phase === 'forest_arrival' || zone === 'Fısıldayan Orman';
  const isMeadowPhase =
    phase === 'sailor_meadow' || phase === 'meadow_arrival' || zone === 'Denizciler Çayırı';
  const isMushroomPhase =
    phase === 'open_world' || phase === 'hilltop_arrival' || phase === 'ending';

  const isIslandUnlocked = (isl: WorldArchipelagoIsland) =>
    isl.unlocked || (isl.id === 'whispering_forest' && isForestPhase);

  const defaultSelectedId: WorldArchipelagoIsland['id'] = isForestPhase
    ? 'whispering_forest'
    : isMeadowPhase
      ? 'sailor_meadow'
      : 'mushroom_town';

  const [selectedIslandId, setSelectedIslandId] =
    useState<WorldArchipelagoIsland['id']>(defaultSelectedId);
  const [focusMode, setFocusMode] = useState<FocusMode>('overview');

  const selectedIsland = useMemo(
    () =>
      WORLD_ARCHIPELAGO_ISLANDS.find((i) => i.id === selectedIslandId) ??
      WORLD_ARCHIPELAGO_ISLANDS[0],
    [selectedIslandId],
  );

  if (!open) return null;

  const t = getLocale(language);
  const rtl = isRtlLanguage(language);
  const playerArrowDeg = 180 - (playerYaw * 180) / Math.PI;

  const handleSelectIsland = (island: WorldArchipelagoIsland) => {
    setSelectedIslandId(island.id);
  };

  const getIslandMeta = (island: WorldArchipelagoIsland) => {
    if (island.id === 'mushroom_town') {
      return {
        title: t.settings.worldMapMushroomName,
        sub: t.settings.worldMapMushroomSub,
        desc: t.settings.worldMapMushroomDesc,
        isCurrent: isMushroomPhase,
      };
    }
    if (island.id === 'sailor_meadow') {
      return {
        title: t.settings.worldMapMeadowName,
        sub: t.settings.worldMapMeadowSub,
        desc: t.settings.worldMapMeadowDesc,
        isCurrent: isMeadowPhase,
      };
    }
    if (island.id === 'whispering_forest' && isForestPhase) {
      return {
        title: t.settings.worldMapForestName,
        sub: t.settings.worldMapForestSub,
        desc: t.settings.worldMapForestDesc,
        isCurrent: true,
      };
    }
    return {
      title: `${t.settings.worldMapLockedTitle} #${island.number}`,
      sub: t.settings.worldMapLockedBadge,
      desc: t.settings.worldMapLockedDesc,
      isCurrent: false,
    };
  };

  const selectedMeta = getIslandMeta(selectedIsland);
  const selectedUnlocked = isIslandUnlocked(selectedIsland);
  const activeCount = isForestPhase ? 3 : 2;
  const lockedCount = 7 - activeCount;

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="pointer-events-auto fixed inset-0 z-50 flex flex-col bg-[#081320] text-[#f4e8cd] select-none"
    >
      {/* Top Genshin-Inspired Cartography Header */}
      <header className="relative z-10 flex items-center justify-between gap-3 px-3 sm:px-6 py-2.5 bg-[#0d192b] border-b border-[#d3bc8e]/35 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#1a2942] border border-[#d3bc8e]/70 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4 text-[#f3d48c]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base sm:text-xl font-bold tracking-wide text-[#f6e2b3] truncate">
                {t.settings.worldMapTitle}
              </h1>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-[#d3bc8e]/15 border border-[#d3bc8e]/40 text-[10px] font-semibold text-[#f3d48c]">
                {t.settings.worldMapIslandsStatus}
              </span>
            </div>
            <p className="text-[11px] text-[#a7b6cc] truncate">
              {t.settings.worldMapSubtitle} · {t.zones[zone]}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick View Zoom Presets */}
          <div className="hidden md:flex items-center gap-1 bg-[#09121e] border border-[#d3bc8e]/30 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setFocusMode('overview')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                focusMode === 'overview'
                  ? 'bg-[#d3bc8e] text-[#111827]'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              <Maximize2 className="w-3 h-3" />
              <span>7 Ada</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedIslandId('mushroom_town');
                setFocusMode('mushroom_town');
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                focusMode === 'mushroom_town'
                  ? 'bg-[#d3bc8e] text-[#111827]'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              <ZoomIn className="w-3 h-3" />
              <span>{t.settings.worldMapMushroomName}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedIslandId('sailor_meadow');
                setFocusMode('sailor_meadow');
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                focusMode === 'sailor_meadow'
                  ? 'bg-[#d3bc8e] text-[#111827]'
                  : 'text-[#cbd5e1] hover:text-white'
              }`}
            >
              <ZoomIn className="w-3 h-3" />
              <span>{t.settings.worldMapMeadowName}</span>
            </button>
            {isForestPhase && (
              <button
                type="button"
                onClick={() => {
                  setSelectedIslandId('whispering_forest');
                  setFocusMode('whispering_forest');
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  focusMode === 'whispering_forest'
                    ? 'bg-[#d3bc8e] text-[#111827]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                <ZoomIn className="w-3 h-3" />
                <span>{t.settings.worldMapForestName}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center w-9 h-9 rounded-full bg-[#1a2942] hover:bg-[#243756] border border-[#d3bc8e]/55 text-[#f6e2b3] transition-colors cursor-pointer"
            aria-label={t.hud.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Single-Page Map Canvas + Genshin Side/Bottom Inspector */}
      <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Ocean Map SVG Canvas */}
        <div className="relative flex-1 min-h-0 bg-[#0b263b] overflow-hidden">
          <svg
            viewBox={VIEWBOX_BY_FOCUS[focusMode]}
            className="w-full h-full block"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <radialGradient id="genshinSeaDepth" cx="50%" cy="48%" r="65%">
                <stop offset="0%" stopColor="#164b6b" />
                <stop offset="55%" stopColor="#0e3650" />
                <stop offset="100%" stopColor="#081c2c" />
              </radialGradient>
              <pattern id="nauticalGrid" width="48" height="48" patternUnits="userSpaceOnUse">
                <path
                  d="M 48 0 L 0 0 0 48"
                  fill="none"
                  stroke="#d3bc8e"
                  strokeOpacity="0.06"
                  strokeWidth="0.7"
                />
              </pattern>
              <filter id="islandGlow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#72dfd6" floodOpacity="0.35" />
              </filter>
            </defs>

            {/* Sea Backdrop & Subtle Cartographic Grid */}
            <rect x="0" y="0" width="1000" height="580" fill="url(#genshinSeaDepth)" />
            <rect x="0" y="0" width="1000" height="580" fill="url(#nauticalGrid)" />

            {/* Decorative Genshin-Style Sea Rings & Compass Rose */}
            <g opacity="0.22" stroke="#d3bc8e" fill="none">
              <circle cx="500" cy="290" r="245" strokeWidth="0.8" strokeDasharray="6 6" />
              <circle cx="500" cy="290" r="150" strokeWidth="0.6" strokeDasharray="3 5" />
              <line x1="60" y1="290" x2="940" y2="290" strokeWidth="0.5" strokeDasharray="4 8" />
              <line x1="500" y1="30" x2="500" y2="550" strokeWidth="0.5" strokeDasharray="4 8" />
            </g>

            {/* Ornate Compass Rose in Bottom-Left Ocean Corner */}
            <g transform="translate(86, 492)" opacity="0.55">
              <circle cx="0" cy="0" r="34" fill="#091928" fillOpacity="0.7" stroke="#d3bc8e" strokeWidth="1" />
              <circle cx="0" cy="0" r="27" fill="none" stroke="#d3bc8e" strokeOpacity="0.45" strokeWidth="0.7" />
              <polygon points="0,-31 5,-7 0,-12 -5,-7" fill="#f3d48c" />
              <polygon points="0,31 5,7 0,12 -5,7" fill="#94a3b8" />
              <polygon points="-31,0 -7,-5 -12,0 -7,5" fill="#94a3b8" />
              <polygon points="31,0 7,-5 12,0 7,5" fill="#94a3b8" />
              <text x="0" y="-36" textAnchor="middle" fontSize="10" fontWeight="700" fill="#f3d48c">
                N
              </text>
            </g>

            {/* Sea Voyage Route connecting Mushroom Houses Island <-> Sailor Meadow */}
            <path
              d="M 358,312 Q 485,220 590,262"
              fill="none"
              stroke="#f3d48c"
              strokeWidth="1.8"
              strokeDasharray="6 5"
              strokeOpacity="0.65"
            />
            <g opacity="0.32" stroke="#64748b" strokeWidth="1.2" strokeDasharray="4 6" fill="none">
              <path d="M 225,250 Q 180,200 155,175" />
              <path d="M 340,240 Q 400,175 430,145" />
              <path d="M 745,205 Q 800,175 835,160" />
              <path d="M 365,365 Q 425,420 455,442" />
              <path d="M 710,310 Q 765,375 795,405" />
            </g>

            {/* ===================================================================
                LOCKED / UNEXPLORED DARK BLACK ISLANDS
                =================================================================== */}
            {WORLD_ARCHIPELAGO_ISLANDS.filter((isl) => !isIslandUnlocked(isl)).map((isl) => {
              const isSel = selectedIslandId === isl.id;
              return (
                <g
                  key={isl.id}
                  className="cursor-pointer"
                  onClick={() => handleSelectIsland(isl)}
                >
                  {/* Misty shadow aura */}
                  <ellipse
                    cx={isl.cx}
                    cy={isl.cy}
                    rx="72"
                    ry="54"
                    fill="#04070d"
                    fillOpacity="0.45"
                  />
                  {/* Black unexplored silhouette */}
                  <path
                    d={isl.silhouettePath}
                    fill="#06080e"
                    stroke={isSel ? '#f3d48c' : '#28354a'}
                    strokeWidth={isSel ? '2.8' : '1.4'}
                  />
                  {/* Subtle terrain contour inside black silhouette */}
                  <ellipse
                    cx={isl.cx}
                    cy={isl.cy - 4}
                    rx="28"
                    ry="17"
                    fill="#0d121d"
                    stroke="#1c2638"
                    strokeWidth="0.9"
                  />
                  {/* Lock emblem */}
                  <circle
                    cx={isl.cx}
                    cy={isl.cy}
                    r="13"
                    fill="#0d131f"
                    stroke={isSel ? '#f3d48c' : '#475569'}
                    strokeWidth="1.4"
                  />
                  <rect
                    x={isl.cx - 4.5}
                    y={isl.cy - 1}
                    width="9"
                    height="7"
                    rx="1.5"
                    fill="#94a3b8"
                  />
                  <path
                    d={`M ${isl.cx - 3},${isl.cy - 1} L ${isl.cx - 3},${isl.cy - 4} A 3,3 0 0 1 ${isl.cx + 3},${isl.cy - 4} L ${isl.cx + 3},${isl.cy - 1}`}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="1.6"
                  />
                  {/* Label */}
                  <text
                    x={isl.labelX}
                    y={isl.labelY}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill={isSel ? '#f3d48c' : '#94a3b8'}
                  >
                    ??? · Ada {isl.number}
                  </text>
                </g>
              );
            })}

            {/* ===================================================================
                ISLAND #1: MANTAR EVLER ADASI (YAŞAM KASABASI & SAHİLİ)
                Scale & translate world coords (X: -12..91, Z: -27..29) cleanly
                =================================================================== */}
            <g
              className="cursor-pointer"
              filter="url(#islandGlow)"
              onClick={() => handleSelectIsland(WORLD_ARCHIPELAGO_ISLANDS[0])}
            >
              {/* Selection Halo */}
              {selectedIslandId === 'mushroom_town' && (
                <ellipse
                  cx="285"
                  cy="300"
                  rx="132"
                  ry="82"
                  fill="none"
                  stroke="#f3d48c"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              )}
              <g transform="translate(212, 298) scale(1.95)">
                {/* Shallow sea foam */}
                <path
                  d={OPEN_WORLD_COAST_PATH}
                  fill="#2b8ea8"
                  fillOpacity="0.35"
                  stroke="#72dfd6"
                  strokeWidth="2.4"
                />
                {/* Main island body */}
                <path d={OPEN_WORLD_COAST_PATH} fill="#ead6ae" stroke="#7fd8df" strokeWidth="0.7" />
                <path d={OPEN_WORLD_HILLTOP_PATH} fill="#469161" />
                <rect
                  x={OPEN_WORLD_SAND_BEACH_RECT.x}
                  y={OPEN_WORLD_SAND_BEACH_RECT.z}
                  width={OPEN_WORLD_SAND_BEACH_RECT.w}
                  height={OPEN_WORLD_SAND_BEACH_RECT.d}
                  fill="#f3dfba"
                />
                <polyline
                  points={OPEN_WORLD_STAIRS_POINTS}
                  fill="none"
                  stroke="#9c6c43"
                  strokeWidth="3.0"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {OPEN_WORLD_ROADS.map((r, i) => (
                  <rect key={`owr_${i}`} x={r.x} y={r.z} width={r.w} height={r.d} rx="0.4" fill="#8f633e" />
                ))}
                <circle cx={OPEN_WORLD_PLAZA.cx} cy={OPEN_WORLD_PLAZA.cz} r={OPEN_WORLD_PLAZA.r} fill="#a6754b" />
                <circle cx={50} cy={0} r={2.2} fill="#facc15" stroke="#713f12" strokeWidth="0.4" />
                <rect
                  x={OPEN_WORLD_CONCERT_STAGE.x}
                  y={OPEN_WORLD_CONCERT_STAGE.z}
                  width={OPEN_WORLD_CONCERT_STAGE.w}
                  height={OPEN_WORLD_CONCERT_STAGE.d}
                  rx="0.8"
                  fill="#581c87"
                  stroke="#d8b4fe"
                  strokeWidth="0.4"
                />
                {OPEN_WORLD_BUILDINGS.map((b) => (
                  <circle
                    key={`owb_${b.id}`}
                    cx={b.x}
                    cy={b.z}
                    r={b.radius}
                    fill={b.color}
                    stroke="#fffbeb"
                    strokeWidth="0.35"
                  />
                ))}
                {OPEN_WORLD_LANDMARKS.map((lm) => (
                  <circle
                    key={`owlm_${lm.id}`}
                    cx={lm.x}
                    cy={lm.z}
                    r={1.35}
                    fill={lm.color}
                    stroke="#091220"
                    strokeWidth="0.35"
                  />
                ))}

                {/* Live NPC Markers if currently on open_world */}
                {isMushroomPhase &&
                  npcMarkers.map((npc) => (
                    <circle
                      key={`wm_ow_npc_${npc.id}`}
                      cx={npc.x}
                      cy={npc.z}
                      r={npc.isVendor ? 1.15 : 0.9}
                      fill={npc.isVendor ? '#2dd4bf' : '#fde047'}
                      stroke="#091220"
                      strokeWidth="0.25"
                    />
                  ))}

                {/* Player Marker if currently on Mushroom Island */}
                {isMushroomPhase && (
                  <g transform={`translate(${playerX.toFixed(1)}, ${playerZ.toFixed(1)}) rotate(${playerArrowDeg.toFixed(1)})`}>
                    <circle cx="0" cy="0" r="3.2" fill="#facc15" fillOpacity="0.28" />
                    <polygon points="0,-2.6 1.9,1.8 0,0.9 -1.9,1.8" fill="#ffffff" stroke="#0f172a" strokeWidth="0.4" />
                  </g>
                )}
              </g>

              {/* Island Title Pill */}
              <g transform="translate(285, 376)">
                <rect x="-86" y="-12" width="172" height="24" rx="12" fill="#0d192b" stroke="#f3d48c" strokeWidth="1.2" />
                <text x="0" y="4" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#f6e2b3">
                  {t.settings.worldMapMushroomName}
                </text>
              </g>
            </g>

            {/* ===================================================================
                ISLAND #2: DENİZCİLER ÇAYIRI (HUGE 5-NEIGHBORHOOD PORT & HIGHLANDS)
                Coords: X -100..100, Z -128..76
                =================================================================== */}
            <g
              className="cursor-pointer"
              filter="url(#islandGlow)"
              onClick={() => handleSelectIsland(WORLD_ARCHIPELAGO_ISLANDS[1])}
            >
              {selectedIslandId === 'sailor_meadow' && (
                <ellipse
                  cx="650"
                  cy="226"
                  rx="116"
                  ry="126"
                  fill="none"
                  stroke="#72dfd6"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              )}
              <g transform="translate(650, 294) scale(0.56)">
                <path
                  d={MEADOW_COAST_PATH}
                  fill="#2b8ea8"
                  fillOpacity="0.32"
                  stroke="#72dfd6"
                  strokeWidth="6.4"
                />
                <path d={MEADOW_COAST_PATH} fill="#4d9b65" stroke="#7fd8df" strokeWidth="1.8" />
                <path d={MEADOW_HIGHLANDS_PATH} fill="#2e6b43" />
                <polyline
                  points={MEADOW_MOUNTAIN_ROAD_POINTS}
                  fill="none"
                  stroke="#cfa368"
                  strokeWidth="6.0"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x={MEADOW_REPAIR_HOUSE_SPOT.x - 5.5}
                  y={MEADOW_REPAIR_HOUSE_SPOT.z - 4.5}
                  width="11.0"
                  height="9.0"
                  rx="1.2"
                  fill="#fb923c"
                  stroke="#fffbeb"
                  strokeWidth="1.2"
                />
                <rect
                  x={MEADOW_BEACH_RECT.x}
                  y={MEADOW_BEACH_RECT.z}
                  width={MEADOW_BEACH_RECT.w}
                  height={MEADOW_BEACH_RECT.d}
                  fill="#f3dfba"
                />
                {MEADOW_ROADS.map((r, i) => (
                  <rect key={`sm_mr_${i}`} x={r.x} y={r.z} width={r.w} height={r.d} rx="0.6" fill="#94a3b8" />
                ))}
                {MEADOW_PIER_RECTS.map((r, i) => (
                  <rect key={`sm_mp_${i}`} x={r.x} y={r.z} width={r.w} height={r.d} rx="0.6" fill="#9c6c43" />
                ))}
                {MEADOW_VESSELS.map(([vx, vz, vrot], idx) => (
                  <g key={`sm_mv_${idx}`} transform={`translate(${vx}, ${vz}) rotate(${(vrot * 180) / Math.PI})`}>
                    <rect x="-2.0" y="-4.8" width="4.0" height="9.6" rx="1.4" fill="#334155" stroke="#cbd5e1" strokeWidth="0.5" />
                  </g>
                ))}
                {MEADOW_HOUSES.map(([hx, hz], idx) => (
                  <rect
                    key={`sm_mh_${idx}`}
                    x={hx - 2.4}
                    y={hz - 2.1}
                    width="4.8"
                    height="4.2"
                    rx="0.5"
                    fill="#f1e4cf"
                    stroke="#b45309"
                    strokeWidth="0.55"
                  />
                ))}
                {MEADOW_SHOPS.map((s) => (
                  <circle
                    key={`sm_ms_${s.id}`}
                    cx={s.x}
                    cy={s.z}
                    r={s.radius + 0.5}
                    fill={s.color}
                    stroke="#fffbeb"
                    strokeWidth="0.6"
                  />
                ))}
                {MEADOW_LANDMARKS.map((lm) => (
                  <circle
                    key={`sm_mlm_${lm.id}`}
                    cx={lm.x}
                    cy={lm.z}
                    r={3.5}
                    fill={lm.color}
                    stroke="#091220"
                    strokeWidth="0.9"
                  />
                ))}

                {/* Live NPC Markers if currently in Sailor Meadow */}
                {isMeadowPhase &&
                  npcMarkers.map((npc) => (
                    <circle
                      key={`wm_sm_npc_${npc.id}`}
                      cx={npc.x}
                      cy={npc.z}
                      r={npc.isVendor ? 2.5 : 2.1}
                      fill={npc.isVendor ? '#2dd4bf' : '#fde047'}
                      stroke="#091220"
                      strokeWidth="0.5"
                    />
                  ))}

                {/* Player Marker if currently in Sailor Meadow */}
                {isMeadowPhase && (
                  <g transform={`translate(${playerX.toFixed(1)}, ${playerZ.toFixed(1)}) rotate(${playerArrowDeg.toFixed(1)})`}>
                    <circle cx="0" cy="0" r="9.5" fill="#facc15" fillOpacity="0.28" />
                    <polygon points="0,-7.5 5.2,5.5 0,2.8 -5.2,5.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.1" />
                  </g>
                )}
              </g>

              {/* Island Title Pill */}
              <g transform="translate(650, 368)">
                <rect x="-82" y="-12" width="164" height="24" rx="12" fill="#0d192b" stroke="#72dfd6" strokeWidth="1.2" />
                <text x="0" y="4" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#d8faf5">
                  {t.settings.worldMapMeadowName}
                </text>
              </g>
            </g>

            {/* ===================================================================
                ISLAND #3: FISILDAYAN ORMAN (UNLOCKED IN CHAPTER 2)
                =================================================================== */}
            {isForestPhase && (
              <g
                className="cursor-pointer"
                filter="url(#islandGlow)"
                onClick={() =>
                  handleSelectIsland(
                    WORLD_ARCHIPELAGO_ISLANDS.find((i) => i.id === 'whispering_forest') ??
                      WORLD_ARCHIPELAGO_ISLANDS[2],
                  )
                }
              >
                {selectedIslandId === 'whispering_forest' && (
                  <ellipse
                    cx="138"
                    cy="152"
                    rx="74"
                    ry="58"
                    fill="none"
                    stroke="#4ade80"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                )}
                <g transform="translate(138, 152) scale(0.38)">
                  <path
                    d={FOREST_COAST_PATH}
                    fill="#2b8ea8"
                    fillOpacity="0.32"
                    stroke="#4ade80"
                    strokeWidth="6.4"
                  />
                  <path d={FOREST_COAST_PATH} fill="#255432" stroke="#6ee7b7" strokeWidth="2.2" />
                  {FOREST_SWAMPS.map((sw, idx) => (
                    <ellipse
                      key={`wm_wfs_${idx}`}
                      cx={sw.cx}
                      cy={sw.cz}
                      rx={sw.rx}
                      ry={sw.rz}
                      fill="#365314"
                      stroke="#65a30d"
                      strokeWidth="1.4"
                    />
                  ))}
                  {FOREST_TRAILS.map((pts, idx) => (
                    <polyline
                      key={`wm_wft_${idx}`}
                      points={pts}
                      fill="none"
                      stroke="#a17b4e"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                  {FOREST_HUTS.map(([hx, hz], idx) => (
                    <circle
                      key={`wm_wfh_${idx}`}
                      cx={hx}
                      cy={hz}
                      r="5.6"
                      fill="#d97706"
                      stroke="#fef3c7"
                      strokeWidth="1.2"
                    />
                  ))}
                  <circle
                    cx={FOREST_CRASH_SPOT.x}
                    cy={FOREST_CRASH_SPOT.z}
                    r="8.5"
                    fill="#9a3412"
                    stroke="#fdba74"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx={FOREST_GIANT_TREE.x}
                    cy={FOREST_GIANT_TREE.z}
                    r="16.5"
                    fill="#15803d"
                    stroke="#86efac"
                    strokeWidth="1.6"
                  />
                  <circle
                    cx={FOREST_GIANT_TREE.x}
                    cy={FOREST_GIANT_TREE.z}
                    r="6.2"
                    fill="#78350f"
                    stroke="#fde68a"
                    strokeWidth="1.2"
                  />
                  <g transform={`translate(${playerX.toFixed(1)}, ${playerZ.toFixed(1)}) rotate(${playerArrowDeg.toFixed(1)})`}>
                    <circle cx="0" cy="0" r="12" fill="#facc15" fillOpacity="0.28" />
                    <polygon points="0,-9.5 6.8,7 0,3.5 -6.8,7" fill="#ffffff" stroke="#0f172a" strokeWidth="1.4" />
                  </g>
                </g>

                <g transform="translate(138, 222)">
                  <rect x="-72" y="-12" width="144" height="24" rx="12" fill="#0d192b" stroke="#4ade80" strokeWidth="1.2" />
                  <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#bbf7d0">
                    {t.settings.worldMapForestName}
                  </text>
                </g>
              </g>
            )}
          </svg>

          {/* Bottom-Left Legend Overlay */}
          <div className="pointer-events-none absolute left-3 bottom-3 flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0d192b]/92 border border-[#d3bc8e]/30 text-[11px] text-[#dbe4f0]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80] border border-[#f3d48c]" />
              <span>{t.settings.worldMapLegendActive} ({activeCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#06080e] border border-[#475569]" />
              <span>{t.settings.worldMapLegendLocked} ({lockedCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Navigation className="w-3 h-3 text-white fill-white" />
              <span>{t.settings.mapLegendPlayer}</span>
            </span>
          </div>

          {/* Mobile Zoom Reset Button */}
          {focusMode !== 'overview' && (
            <button
              type="button"
              onClick={() => setFocusMode('overview')}
              className="md:hidden absolute right-3 bottom-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d192b] border border-[#d3bc8e]/50 text-[11px] font-semibold text-[#f3d48c] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
              <span>7 Ada</span>
            </button>
          )}
        </div>

        {/* Genshin-Style Side / Bottom Region Inspector */}
        <aside className="w-full lg:w-80 shrink-0 bg-[#0d1828] border-t lg:border-t-0 lg:border-l border-[#d3bc8e]/30 p-3.5 sm:p-4 flex flex-col justify-between gap-3 overflow-y-auto max-h-[38vh] lg:max-h-none">
          <div className="space-y-3">
            {/* Status Badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  selectedUnlocked
                    ? 'bg-emerald-400/18 border border-emerald-300/45 text-emerald-200'
                    : 'bg-slate-800 border border-slate-600 text-slate-300'
                }`}
              >
                {selectedUnlocked ? (
                  <MapPin className="w-3 h-3" />
                ) : (
                  <Lock className="w-3 h-3" />
                )}
                <span>
                  {selectedUnlocked
                    ? t.settings.worldMapUnlockedBadge
                    : t.settings.worldMapLockedBadge}
                </span>
              </span>

              {selectedMeta.isCurrent && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-300/20 border border-amber-300/55 text-[10px] font-bold text-amber-200">
                  <Navigation className="w-3 h-3" />
                  <span>{t.settings.worldMapCurrentBadge}</span>
                </span>
              )}
            </div>

            {/* Island Header & Description */}
            <div>
              <h2 className="font-display text-lg font-bold text-[#f6e2b3]">
                {selectedMeta.title}
              </h2>
              <p className="text-[11px] font-medium text-[#72dfd6] mt-0.5">
                {selectedMeta.sub}
              </p>
              <p className="text-xs text-[#cbd5e1] leading-relaxed mt-2">
                {selectedMeta.desc}
              </p>
            </div>

            {/* Zoom button for unlocked island */}
            {selectedUnlocked && (
              <button
                type="button"
                onClick={() =>
                  setFocusMode(
                    selectedIsland.id === 'mushroom_town'
                      ? focusMode === 'mushroom_town'
                        ? 'overview'
                        : 'mushroom_town'
                      : selectedIsland.id === 'whispering_forest'
                        ? focusMode === 'whispering_forest'
                          ? 'overview'
                          : 'whispering_forest'
                        : focusMode === 'sailor_meadow'
                          ? 'overview'
                          : 'sailor_meadow',
                  )
                }
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#192b45] hover:bg-[#22395b] border border-[#d3bc8e]/45 text-xs font-semibold text-[#f3d48c] transition-colors cursor-pointer"
              >
                {focusMode === selectedIsland.id ? (
                  <>
                    <ZoomOut className="w-3.5 h-3.5" />
                    <span>7 Adalık Genel Görünüm</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Yakınlaştır</span>
                  </>
                )}
              </button>
            )}

            {/* Landmarks list for Mushroom Island, Sailor Meadow, or Whispering Forest */}
            {selectedIsland.id === 'mushroom_town' && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#d3bc8e]">
                  {t.settings.mapLegendLandmark}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                  {OPEN_WORLD_LANDMARKS.map((lm) => (
                    <div
                      key={lm.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#09121e] border border-white/10 text-[11px] text-slate-200"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lm.color }}
                      />
                      <span className="truncate">{t.settings[lm.titleKey]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedIsland.id === 'sailor_meadow' && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#d3bc8e]">
                  {t.settings.mapLegendLandmark}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                  {MEADOW_LANDMARKS.map((lm) => (
                    <div
                      key={lm.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#09121e] border border-white/10 text-[11px] text-slate-200"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lm.color }}
                      />
                      <span className="truncate">
                        {lm.id === 'mlm_repair_house' ? t.settings.mapRepairHouse : lm.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedIsland.id === 'whispering_forest' && selectedUnlocked && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#d3bc8e]">
                  {t.settings.mapLegendLandmark}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                  {FOREST_LANDMARKS.map((lm) => (
                    <div
                      key={lm.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded bg-[#09121e] border border-white/10 text-[11px] text-slate-200"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lm.color }}
                      />
                      <span className="truncate">{lm.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 7-Island Quick Selector Strip */}
          <div className="pt-2 border-t border-white/10">
            <div className="grid grid-cols-7 gap-1">
              {WORLD_ARCHIPELAGO_ISLANDS.map((isl) => {
                const isSel = isl.id === selectedIslandId;
                const unlockedNow = isIslandUnlocked(isl);
                return (
                  <button
                    key={`strip_${isl.id}`}
                    type="button"
                    onClick={() => handleSelectIsland(isl)}
                    className={`py-1.5 rounded border text-[11px] font-bold transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-[#d3bc8e] text-[#0d192b] border-[#f6e2b3]'
                        : unlockedNow
                          ? 'bg-[#172840] text-[#72dfd6] border-[#72dfd6]/40 hover:bg-[#1f3657]'
                          : 'bg-[#070a10] text-slate-500 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {isl.number}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

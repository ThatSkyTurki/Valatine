import React from 'react';
import {
  FOREST_COAST_PATH,
  FOREST_CRASH_SPOT,
  FOREST_GIANT_TREE,
  FOREST_HUTS,
  FOREST_SWAMPS,
  FOREST_TRAILS,
  MEADOW_BEACH_RECT,
  MEADOW_COAST_PATH,
  MEADOW_HIGHLANDS_PATH,
  MEADOW_HOUSES,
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
  OPEN_WORLD_MOUNTAIN_STAIRS_POINTS,
  OPEN_WORLD_PLAZA,
  OPEN_WORLD_ROADS,
  OPEN_WORLD_SAND_BEACH_RECT,
  OPEN_WORLD_STAIRS_POINTS,
} from '../game/worldMapData';
import type { GamePhase, NpcMapMarker, WorldZone } from '../game/types';

interface RoundMinimapProps {
  phase: GamePhase;
  zone?: WorldZone;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  camYaw: number;
  npcMarkers: NpcMapMarker[];
  onClick?: () => void;
  title?: string;
}

export const RoundMinimap: React.FC<RoundMinimapProps> = ({
  phase,
  zone,
  playerX,
  playerZ,
  playerYaw,
  camYaw,
  npcMarkers,
  onClick,
  title,
}) => {
  const isIsland = phase === 'island';
  const isForest =
    phase === 'whispering_forest' ||
    phase === 'forest_arrival' ||
    zone === 'Fısıldayan Orman';
  const isMeadow =
    phase === 'sailor_meadow' ||
    phase === 'meadow_arrival' ||
    zone === 'Denizciler Çayırı';

  // Camera forward vector is (cos(camYaw), sin(camYaw)); rotating SVG by (-90 - camYawDeg) keeps forward UP
  const camDeg = (camYaw * 180) / Math.PI;
  const mapRotateDeg = -90 - camDeg;
  // North (-Z in world = 0,-1 in SVG = -90deg) rotates with the world so N sits accurately on compass rim
  const northRad = ((-90 + mapRotateDeg) * Math.PI) / 180;
  const compassR = 45;
  const northX = 50 + Math.cos(northRad) * compassR;
  const northY = 50 + Math.sin(northRad) * compassR;

  // Player facing arrow: world fwd = (sin(playerYaw), cos(playerYaw)) -> SVG heading = 180 - playerYawDeg
  const playerDeg = 180 - (playerYaw * 180) / Math.PI;
  const zoom = isIsland ? 1.7 : isForest ? 0.92 : isMeadow ? 1.18 : 1.55;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      title={title}
      aria-label={title ?? 'Dünya Haritası'}
      className="pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-amber-300/75 hover:border-amber-200 hover:scale-[1.03] active:scale-[0.98] transition-transform bg-[#0a2338] shadow-[0_6px_18px_rgba(0,0,0,0.65)] overflow-hidden select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-300/70"
    >
      <svg viewBox="0 0 100 100" className="w-full h-full block">
        <defs>
          <clipPath id="valatineMinimapClip">
            <circle cx="50" cy="50" r="46" />
          </clipPath>
        </defs>

        {/* Deep Ocean Base */}
        <circle cx="50" cy="50" r="48" fill="#0d3b54" />

        <g clipPath="url(#valatineMinimapClip)">
          {/* Rotate & center world around player so up = camera look direction */}
          <g
            transform={`translate(50, 50) rotate(${mapRotateDeg.toFixed(1)}) scale(${zoom}) translate(${(-playerX).toFixed(2)}, ${(-playerZ).toFixed(2)})`}
          >
            {isIsland ? (
              <>
                {/* Sandy & grassy Ufak Ada contour */}
                <ellipse cx="4" cy="0" rx="22" ry="11" fill="#e6cfa3" />
                <ellipse cx="4.5" cy="0" rx="14.5" ry="7.2" fill="#4f9968" />
                {/* Glass Door Plateau at east tip */}
                <circle cx="20" cy="0" r="3.4" fill="#d9e8f5" opacity="0.7" />
                <rect x="19.6" y="-1.1" width="0.8" height="2.2" fill="#f8fafc" />
              </>
            ) : isForest ? (
              <>
                {/* Fısıldayan Orman Dense Forest Island, Swamps, Narrow Trails, 6 Huts & Giant Treehouse */}
                <path d={FOREST_COAST_PATH} fill="#255432" stroke="#6ee7b7" strokeWidth="1.6" />
                {FOREST_SWAMPS.map((sw, idx) => (
                  <ellipse
                    key={`wfs_${idx}`}
                    cx={sw.cx}
                    cy={sw.cz}
                    rx={sw.rx}
                    ry={sw.rz}
                    fill="#365314"
                    stroke="#65a30d"
                    strokeWidth="0.9"
                  />
                ))}
                {FOREST_TRAILS.map((pts, idx) => (
                  <polyline
                    key={`wft_${idx}`}
                    points={pts}
                    fill="none"
                    stroke="#a17b4e"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {FOREST_HUTS.map(([hx, hz], idx) => (
                  <circle
                    key={`wfh_${idx}`}
                    cx={hx}
                    cy={hz}
                    r="4.2"
                    fill="#d97706"
                    stroke="#fef3c7"
                    strokeWidth="0.7"
                  />
                ))}
                {/* Wrecked Airship Clearing */}
                <circle
                  cx={FOREST_CRASH_SPOT.x}
                  cy={FOREST_CRASH_SPOT.z}
                  r="6.8"
                  fill="#9a3412"
                  stroke="#fdba74"
                  strokeWidth="0.8"
                />
                {/* Colossal Ancient Tree & Lookout Tower */}
                <circle
                  cx={FOREST_GIANT_TREE.x}
                  cy={FOREST_GIANT_TREE.z}
                  r="14.5"
                  fill="#15803d"
                  stroke="#86efac"
                  strokeWidth="1.0"
                />
                <circle
                  cx={FOREST_GIANT_TREE.x}
                  cy={FOREST_GIANT_TREE.z}
                  r="5.5"
                  fill="#78350f"
                  stroke="#fde68a"
                  strokeWidth="0.8"
                />
                {npcMarkers.map((npc) => (
                  <circle
                    key={`wf_npc_${npc.id}`}
                    cx={npc.x}
                    cy={npc.z}
                    r={2.1}
                    fill={npc.id === 'mike_forest_injured' ? '#f59e0b' : '#2dd4bf'}
                    stroke="#fffbeb"
                    strokeWidth="0.5"
                  />
                ))}
              </>
            ) : isMeadow ? (
              <>
                {/* Denizciler Çayırı Coastal Land & Highlands */}
                <path d={MEADOW_COAST_PATH} fill="#4d9b65" stroke="#7fd8df" strokeWidth="1.4" />
                <path d={MEADOW_HIGHLANDS_PATH} fill="#2e6b43" />
                <polyline
                  points={MEADOW_MOUNTAIN_ROAD_POINTS}
                  fill="none"
                  stroke="#c89e64"
                  strokeWidth="4.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x={MEADOW_REPAIR_HOUSE_SPOT.x - 4.2}
                  y={MEADOW_REPAIR_HOUSE_SPOT.z - 3.6}
                  width="8.4"
                  height="7.2"
                  rx="1.0"
                  fill="#fb923c"
                  stroke="#fffbeb"
                  strokeWidth="0.9"
                />
                <rect
                  x={MEADOW_BEACH_RECT.x}
                  y={MEADOW_BEACH_RECT.z}
                  width={MEADOW_BEACH_RECT.w}
                  height={MEADOW_BEACH_RECT.d}
                  fill="#f3dfba"
                />

                {/* Cobblestone Streets & Coastal Boulevard */}
                {MEADOW_ROADS.map((r, i) => (
                  <rect
                    key={`mr_${i}`}
                    x={r.x}
                    y={r.z}
                    width={r.w}
                    height={r.d}
                    rx="0.4"
                    fill="#94a3b8"
                  />
                ))}

                {/* Extra-Long Timber Harbor Pier & Finger Docks */}
                {MEADOW_PIER_RECTS.map((r, i) => (
                  <rect
                    key={`mp_${i}`}
                    x={r.x}
                    y={r.z}
                    width={r.w}
                    height={r.d}
                    rx="0.4"
                    fill="#9c6c43"
                  />
                ))}

                {/* Harbor Fleet Ships */}
                {MEADOW_VESSELS.map(([vx, vz, vrot], idx) => (
                  <g key={`mv_${idx}`} transform={`translate(${vx}, ${vz}) rotate(${(vrot * 180) / Math.PI})`}>
                    <rect x="-1.8" y="-4.6" width="3.6" height="9.2" rx="1.3" fill="#334155" stroke="#cbd5e1" strokeWidth="0.4" />
                  </g>
                ))}

                {/* Captain Mike's Ship */}
                <g transform="translate(11.4, 35.75) rotate(-90)">
                  <path
                    d="M0,-5.8 C1.9,-3.5 2.1,2.6 1.4,5.2 L-1.4,5.2 C-2.1,2.6 -1.9,-3.5 0,-5.8 Z"
                    fill="#7c4724"
                    stroke="#fde68a"
                    strokeWidth="0.45"
                  />
                </g>

                {/* 5 Neighborhoods of Two-Story Detached Houses */}
                {MEADOW_HOUSES.map(([hx, hz], idx) => (
                  <rect
                    key={`mh_${idx}`}
                    x={hx - 2.3}
                    y={hz - 2.0}
                    width="4.6"
                    height="4.0"
                    rx="0.5"
                    fill="#f1e4cf"
                    stroke="#b45309"
                    strokeWidth="0.45"
                  />
                ))}

                {/* 5 Town Shops */}
                {MEADOW_SHOPS.map((s) => (
                  <circle
                    key={s.id}
                    cx={s.x}
                    cy={s.z}
                    r={s.radius}
                    fill={s.color}
                    stroke="#fffbeb"
                    strokeWidth="0.5"
                  />
                ))}

                {/* Live Residents & Captain Mike */}
                {npcMarkers.map((npc) => {
                  const isMike = npc.id === 'npc_captain_mike' || npc.id === 'meadow_captain_mike';
                  return (
                    <circle
                      key={npc.id}
                      cx={npc.x}
                      cy={npc.z}
                      r={isMike ? 1.8 : npc.isVendor ? 1.45 : 1.15}
                      fill={isMike ? '#f59e0b' : npc.isVendor ? '#2dd4bf' : '#fde047'}
                      stroke={isMike ? '#fffbeb' : '#091220'}
                      strokeWidth="0.4"
                    />
                  );
                })}
              </>
            ) : (
              <>
                {/* Sandy Peninsula Base */}
                <path d={OPEN_WORLD_COAST_PATH} fill="#ead6ae" stroke="#7fd8df" strokeWidth="1.2" />
                {/* Lush Green High Hilltop */}
                <path d={OPEN_WORLD_HILLTOP_PATH} fill="#469161" />
                {/* Southern Beach Strip */}
                <rect
                  x={OPEN_WORLD_SAND_BEACH_RECT.x}
                  y={OPEN_WORLD_SAND_BEACH_RECT.z}
                  width={OPEN_WORLD_SAND_BEACH_RECT.w}
                  height={OPEN_WORLD_SAND_BEACH_RECT.d}
                  fill="#f3dfba"
                />

                {/* Winding S-Curve Wooden Stairs */}
                <polyline
                  points={OPEN_WORLD_STAIRS_POINTS}
                  fill="none"
                  stroke="#9c6c43"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Mountain Switchback Wooden Stairs */}
                <polyline
                  points={OPEN_WORLD_MOUNTAIN_STAIRS_POINTS}
                  fill="none"
                  stroke="#b47e4e"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Wooden Town Boardwalks & Harbor Pier */}
                {OPEN_WORLD_ROADS.map((r, i) => (
                  <rect
                    key={i}
                    x={r.x}
                    y={r.z}
                    width={r.w}
                    height={r.d}
                    rx="0.4"
                    fill="#8f633e"
                  />
                ))}

                {/* Central Town Plaza */}
                <circle
                  cx={OPEN_WORLD_PLAZA.cx}
                  cy={OPEN_WORLD_PLAZA.cz}
                  r={OPEN_WORLD_PLAZA.r}
                  fill="#a6754b"
                />
                {/* Grand Bee Monument */}
                <circle cx={50} cy={0} r={2.2} fill="#facc15" stroke="#713f12" strokeWidth="0.5" />

                {/* Concert Stage */}
                <rect
                  x={OPEN_WORLD_CONCERT_STAGE.x}
                  y={OPEN_WORLD_CONCERT_STAGE.z}
                  width={OPEN_WORLD_CONCERT_STAGE.w}
                  height={OPEN_WORLD_CONCERT_STAGE.d}
                  rx="0.8"
                  fill="#581c87"
                  stroke="#d8b4fe"
                  strokeWidth="0.45"
                />

                {/* Mushroom Buildings */}
                {OPEN_WORLD_BUILDINGS.map((b) => (
                  <circle
                    key={b.id}
                    cx={b.x}
                    cy={b.z}
                    r={b.radius}
                    fill={b.color}
                    stroke="#fffbeb"
                    strokeWidth="0.45"
                  />
                ))}

                {/* Captain Mike's Grand Sailing Ship (visible when docked/arriving) */}
                {npcMarkers.some((m) => m.id === 'npc_captain_mike') && (
                  <g transform="translate(51.2, 23.2) rotate(86.4)">
                    <path
                      d="M0,-6.2 C2.0,-3.8 2.2,2.8 1.5,5.6 L-1.5,5.6 C-2.2,2.8 -2.0,-3.8 0,-6.2 Z"
                      fill="#7c4724"
                      stroke="#fde68a"
                      strokeWidth="0.45"
                    />
                    <rect x="-2.4" y="-1.3" width="4.8" height="0.9" rx="0.3" fill="#fffbeb" opacity="0.95" />
                    <rect x="-1.9" y="2.1" width="3.8" height="0.75" rx="0.25" fill="#fef3c7" opacity="0.9" />
                  </g>
                )}

                {/* Live NPC & Quest Markers */}
                {npcMarkers.map((npc) => {
                  if (npc.id === 'quest_target') {
                    return (
                      <g key={npc.id} transform={`translate(${npc.x.toFixed(2)}, ${npc.z.toFixed(2)})`}>
                        <circle r="2.2" fill="none" stroke="#fde047" strokeWidth="0.55" opacity="0.9" />
                        <polygon
                          points="0,-1.45 1.45,0 0,1.45 -1.45,0"
                          fill="#14b8a6"
                          stroke="#fde047"
                          strokeWidth="0.4"
                        />
                      </g>
                    );
                  }
                  const isBeachGirl = npc.id === 'npc_beach_girl';
                  const isMike = npc.id === 'npc_captain_mike';
                  return (
                    <circle
                      key={npc.id}
                      cx={npc.x}
                      cy={npc.z}
                      r={isMike ? 1.5 : isBeachGirl ? 1.4 : npc.isVendor ? 1.35 : 1.05}
                      fill={isMike ? '#f59e0b' : isBeachGirl ? '#22d3ee' : npc.isVendor ? '#2dd4bf' : '#fde047'}
                      stroke={isMike ? '#fffbeb' : '#091220'}
                      strokeWidth={isMike ? '0.45' : '0.35'}
                    />
                  );
                })}
              </>
            )}

            {/* Valatine Heading Arrow */}
            <g transform={`translate(${playerX.toFixed(2)}, ${playerZ.toFixed(2)}) rotate(${playerDeg.toFixed(1)})`}>
              <polygon
                points={isForest ? '0,-4.6 3.3,3.6 0,1.8 -3.3,3.6' : isMeadow ? '0,-3.6 2.6,2.8 0,1.4 -2.6,2.8' : '0,-2.9 2.1,2.2 0,1.1 -2.1,2.2'}
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="0.45"
              />
            </g>
          </g>
        </g>

        {/* Inner GTA-style Radar Ring & Compass N */}
        <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <g transform={`translate(${northX.toFixed(1)}, ${northY.toFixed(1)})`}>
          <circle cx="0" cy="0" r="6.2" fill="#091220" stroke="#fcd34d" strokeWidth="1" />
          <text
            x="0"
            y="2.3"
            textAnchor="middle"
            fontSize="6.8"
            fontWeight="700"
            fill="#fde68a"
            fontFamily="sans-serif"
          >
            N
          </text>
        </g>
      </svg>
    </button>
  );
};

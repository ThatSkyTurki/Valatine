export interface MapRoadRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface MapBuildingSpot {
  id: string;
  kind: 'cafe' | 'shop' | 'house' | 'stage';
  x: number;
  z: number;
  radius: number;
  color: string;
  label?: string;
}

export interface MapLandmark {
  id: string;
  kind: 'hilltop' | 'cafe' | 'shop' | 'monument' | 'concert' | 'harbor' | 'beach' | 'door';
  x: number;
  z: number;
  titleKey:
    | 'mapHilltop'
    | 'mapCafe'
    | 'mapBoutique'
    | 'mapMonument'
    | 'mapConcert'
    | 'mapHarbor'
    | 'mapBeach'
    | 'mapTown';
  color: string;
}

export const OPEN_WORLD_BOUNDS = {
  minX: -16,
  maxX: 108,
  minZ: -34,
  maxZ: 46,
} as const;

export const ISLAND_BOUNDS = {
  minX: -26,
  maxX: 33,
  minZ: -18,
  maxZ: 18,
} as const;

// Smooth rounded coastline polygon matching openWorldTerrainHeight sea-level contour (no boxy square beach corners)
export const OPEN_WORLD_COAST_PATH =
  'M -12,-15.5 L 14,-15.5 Q 24,-22.5 34,-25.8 Q 52,-26.5 70,-25.5 Q 86,-22.5 90,-10.0 Q 91,2.0 87,11.5 Q 80,15.8 66,16.4 Q 44,16.8 27.5,15.5 L 25.5,14.5 L 25.8,21.5 Q 23.8,27.5 14,29 L 6,29 Q 1,26 1,18 L 1,12.8 L -12,12.5 Z';

export const OPEN_WORLD_HILLTOP_PATH =
  'M -7,-15.5 L 6,-15.5 L 6,12 L -7,12 Z';

export const OPEN_WORLD_SAND_BEACH_RECT = {
  x: 23.6,
  z: 11.0,
  w: 54.0,
  d: 4.5,
};

// S-curve winding staircase path from hilltop (x=5.5) to town boardwalk (x=25.0) with perpendicular flush ends
export const OPEN_WORLD_STAIRS_POINTS: string = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const s = t * t * (3 - 2 * t);
    const x = 5.5 + t * 19.5;
    const z = Math.sin(s * Math.PI * 2) * 5.0;
    pts.push(`${x.toFixed(1)},${z.toFixed(1)}`);
  }
  return pts.join(' ');
})();

// Orthogonal symmetric switchback stairs up the left-of-beach mountain terraces
export const OPEN_WORLD_MOUNTAIN_STAIRS_POINTS =
  '25.0,13.4 18.5,13.4 18.5,19.4 18.5,25.2 9.9,25.2 9.9,18.0';

export const OPEN_WORLD_ROADS: MapRoadRect[] = [
  { x: 25.0, z: -1.8, w: 18.6, d: 3.6 },   // Main E-W West half (flush to plaza)
  { x: 56.4, z: -1.8, w: 17.3, d: 3.6 },   // Main E-W East half (flush plaza to east lane)
  { x: 48.3, z: -13.1, w: 3.4, d: 6.7 },   // North N-S boulevard
  { x: 48.3, z: 6.4, w: 3.4, d: 3.8 },     // South N-S boulevard
  { x: 23.6, z: 10.2, w: 52.3, d: 2.0 },   // Coastal promenade boardwalk (flush to mountain entry)
  { x: 34.1, z: -6.7, w: 2.8, d: 4.9 },    // Cafe approach
  { x: 35.1, z: 1.8, w: 2.8, d: 1.6 },     // Boutique approach
  { x: 64.9, z: -5.5, w: 3.2, d: 3.7 },    // Concert venue approach
  { x: 42.8, z: -15.3, w: 16.0, d: 2.2 },  // North connector
  { x: 73.7, z: -13.5, w: 2.2, d: 23.7 },  // East lane
  { x: 28.8, z: -15.2, w: 2.2, d: 13.4 },  // Balca's lane (clear of S-curve stairs!)
  { x: 26.2, z: -15.2, w: 2.6, d: 2.2 },   // Balca's door turn
  { x: 44.7, z: -17.0, w: 2.2, d: 1.7 },   // Polen's spur
  { x: 54.6, z: -17.0, w: 2.2, d: 1.7 },   // Vızvız's spur
  { x: 29.0, z: 1.8, w: 2.2, d: 3.8 },     // Kovan's spur (clear of S-curve stairs!)
  { x: 57.0, z: -7.4, w: 2.2, d: 5.6 },    // Çiğdem's spur
  { x: 70.3, z: 1.8, w: 2.2, d: 2.0 },     // Tarçın's spur
  { x: 75.9, z: -7.2, w: 1.8, d: 2.0 },    // Papatya's threshold
  { x: 75.9, z: 2.2, w: 2.2, d: 2.0 },     // Zefir's threshold
  { x: 40.3, z: 12.2, w: 3.4, d: 11.6 },   // Harbor pier (flush against promenade)
];

export const OPEN_WORLD_PLAZA = {
  cx: 50.0,
  cz: 0.0,
  r: 6.4,
};

export const OPEN_WORLD_CONCERT_STAGE = {
  x: 61.25,
  z: -18.3,
  w: 10.5,
  d: 6.2,
};

export const OPEN_WORLD_BUILDINGS: MapBuildingSpot[] = [
  { id: 'cafe', kind: 'cafe', x: 35.5, z: -9.8, radius: 2.6, color: '#e68a2e', label: 'Mantar Kafe' },
  { id: 'shop', kind: 'shop', x: 36.5, z: 6.2, radius: 2.4, color: '#e05d6f', label: 'Yaşam Butiği' },
  { id: 'h_balca', kind: 'house', x: 24.8, z: -17.5, radius: 2.0, color: '#d9534f', label: 'Balca' },
  { id: 'h_polen', kind: 'house', x: 45.5, z: -19.0, radius: 2.0, color: '#ec4899', label: 'Polen' },
  { id: 'h_vizviz', kind: 'house', x: 56.2, z: -19.0, radius: 1.9, color: '#8b5cf6', label: 'Vızvız' },
  { id: 'h_mimoza', kind: 'house', x: 77.8, z: -16.8, radius: 2.0, color: '#f59e0b', label: 'Mimoza' },
  { id: 'h_papatya', kind: 'house', x: 79.6, z: -6.2, radius: 2.0, color: '#06b6d4', label: 'Papatya' },
  { id: 'h_zefir', kind: 'house', x: 80.5, z: 3.2, radius: 2.0, color: '#f97316', label: 'Zefir' },
  { id: 'h_kovan', kind: 'house', x: 26.2, z: 6.6, radius: 1.9, color: '#ef4444', label: 'Kovan' },
  { id: 'h_cigdem', kind: 'house', x: 55.5, z: -9.0, radius: 1.9, color: '#10b981', label: 'Çiğdem' },
  { id: 'h_tarcin', kind: 'house', x: 71.0, z: 6.4, radius: 1.9, color: '#6366f1', label: 'Tarçın' },
  { id: 'h_defne', kind: 'house', x: 15.0, z: 16.5, radius: 1.9, color: '#14b8a6', label: 'Defne' },
  { id: 'h_yonca', kind: 'house', x: 5.0, z: 25.2, radius: 2.0, color: '#f43f5e', label: 'Yonca' },
  { id: 'h_badem', kind: 'house', x: 5.0, z: 17.2, radius: 1.9, color: '#a855f7', label: 'Badem' },
];

export const OPEN_WORLD_LANDMARKS: MapLandmark[] = [
  { id: 'lm_hilltop', kind: 'hilltop', x: 4.5, z: 0, titleKey: 'mapHilltop', color: '#4ade80' },
  { id: 'lm_cafe', kind: 'cafe', x: 35.5, z: -9.8, titleKey: 'mapCafe', color: '#fbbf24' },
  { id: 'lm_shop', kind: 'shop', x: 36.5, z: 6.2, titleKey: 'mapBoutique', color: '#fb7185' },
  { id: 'lm_monument', kind: 'monument', x: 50.0, z: 0, titleKey: 'mapMonument', color: '#facc15' },
  { id: 'lm_concert', kind: 'concert', x: 66.5, z: -15.2, titleKey: 'mapConcert', color: '#c084fc' },
  { id: 'lm_harbor', kind: 'harbor', x: 42.0, z: 18.0, titleKey: 'mapHarbor', color: '#38bdf8' },
  { id: 'lm_beach', kind: 'beach', x: 64.0, z: 13.5, titleKey: 'mapBeach', color: '#2dd4bf' },
];

// ============================================================================
// DENİZCİLER ÇAYIRI (HUGE 5-NEIGHBORHOOD PORT TOWN & HIGHLANDS)
// ============================================================================

export const MEADOW_COAST_PATH =
  'M -140,-312 Q 0,-326 140,-312 Q 150,-200 144,-90 L 138,18 Q 112,23 50,22.5 L 0,21.5 L -50,22.5 Q -112,23 -138,18 L -144,-90 Q -150,-200 -140,-312 Z';

export const MEADOW_HIGHLANDS_PATH =
  'M -138,-308 Q 0,-320 138,-308 Q 144,-198 138,-76 L -138,-76 Q -144,-198 -138,-308 Z';

export const MEADOW_MOUNTAIN_ROAD_POINTS =
  '0,-73.5 -2,-84 -24,-104 -44,-126 -16,-148 30,-170 44,-194 12,-216 -12,-230 8,-239 10,-244';

export const MEADOW_REPAIR_HOUSE_SPOT = { x: 10, z: -248 };

export const MEADOW_BEACH_RECT = {
  x: -94,
  z: 16.5,
  w: 188,
  d: 6.2,
};

export const MEADOW_PIER_RECTS: MapRoadRect[] = [
  { x: -3.2, z: 19.8, w: 6.4, d: 56.2 },  // Extra-long central pier
  { x: -14.0, z: 29.4, w: 28.0, d: 3.2 }, // Finger dock 1
  { x: -17.0, z: 45.4, w: 34.0, d: 3.2 }, // Finger dock 2
  { x: -14.0, z: 61.4, w: 28.0, d: 3.2 }, // Finger dock 3
];

export const MEADOW_ROADS: MapRoadRect[] = [
  // Coastal stone boulevard & central harbor square + pier approach
  { x: -76.2, z: 12.0, w: 152.4, d: 5.0 },
  { x: -9.0, z: 11.5, w: 18.0, d: 8.3 },
  // 5 East-West neighborhood cobblestone streets
  { x: -76.2, z: -3.6, w: 152.4, d: 4.2 },
  { x: -76.2, z: -21.6, w: 152.4, d: 4.2 },
  { x: -76.2, z: -39.6, w: 152.4, d: 4.2 },
  { x: -76.2, z: -57.6, w: 152.4, d: 4.2 },
  { x: -76.2, z: -75.6, w: 152.4, d: 4.2 },
  // 5 North-South avenues
  { x: -76.2, z: -75.6, w: 4.4, d: 87.6 },
  { x: -40.2, z: -75.6, w: 4.4, d: 87.6 },
  { x: -2.2, z: -75.6, w: 4.4, d: 87.6 },
  { x: 35.8, z: -75.6, w: 4.4, d: 87.6 },
  { x: 71.8, z: -75.6, w: 4.4, d: 87.6 },
];

export const MEADOW_SHOPS: MapBuildingSpot[] = [
  { id: 'm_cafe', kind: 'cafe', x: -14, z: 7.4, radius: 2.7, color: '#f59e0b', label: 'Liman Kafe' },
  { id: 'm_rest', kind: 'cafe', x: 14, z: 7.4, radius: 2.7, color: '#fb7185', label: 'Restoran' },
  { id: 'm_lock', kind: 'shop', x: -14, z: -7.8, radius: 2.5, color: '#38bdf8', label: 'Çilingir' },
  { id: 'm_mkt', kind: 'shop', x: 14, z: -7.8, radius: 2.5, color: '#34d399', label: 'Manav' },
  { id: 'm_cloth', kind: 'shop', x: -14, z: -25.8, radius: 2.6, color: '#c084fc', label: 'Kıyafet' },
  { id: 'm_smith', kind: 'shop', x: 14, z: -25.8, radius: 2.6, color: '#f97316', label: 'Demirci' },
];

export const MEADOW_HOUSES: [number, number][] = [
  [-58, 7.6], [-46, 7.6], [-26, 7.6], [26, 7.6], [47, 7.6], [59, 7.6],
  [-58, -7.8], [-46, -7.8], [-26, -7.8], [26, -7.8], [47, -7.8], [59, -7.8],
  [-58, -25.8], [-46, -25.8], [-26, -25.8], [26, -25.8], [49, -25.8], [61, -25.8],
  [-58, -43.8], [-46, -43.8], [-22, -43.8], [-10, -43.8], [12, -43.8], [24, -43.8], [50, -43.8], [62, -43.8],
  [-58, -61.8], [-46, -61.8], [-22, -61.8], [-10, -61.8], [12, -61.8], [24, -61.8], [50, -61.8], [62, -61.8],
];

export const MEADOW_VESSELS: [number, number, number][] = [
  [-10.2, 35.8, Math.PI * 0.5],
  [-10.8, 42.2, Math.PI * 0.5],
  [10.8, 51.8, -Math.PI * 0.5],
  [-10.2, 58.0, Math.PI * 0.5],
  [10.6, 68.0, -Math.PI * 0.5],
  [0.0, 81.2, Math.PI * 0.5],
];

export interface MeadowMapLandmark {
  id: string;
  x: number;
  z: number;
  label: string;
  color: string;
}

export const MEADOW_LANDMARKS: MeadowMapLandmark[] = [
  { id: 'mlm_harbor', x: 0, z: 46, label: 'Büyük Liman & İskele', color: '#38bdf8' },
  { id: 'mlm_cafe', x: -14, z: 7.4, label: 'Liman Kafe', color: '#f59e0b' },
  { id: 'mlm_rest', x: 14, z: 7.4, label: 'Denizci Restoranı', color: '#fb7185' },
  { id: 'mlm_lock', x: -14, z: -7.8, label: 'Usta Çilingir', color: '#60a5fa' },
  { id: 'mlm_mkt', x: 14, z: -7.8, label: 'Manav & Erzak Marketi', color: '#34d399' },
  { id: 'mlm_cloth', x: -14, z: -25.8, label: 'Çayır Kıyafet Dükkanı', color: '#c084fc' },
  { id: 'mlm_smith', x: 14, z: -25.8, label: 'Demirci Ocağı', color: '#f97316' },
  { id: 'mlm_highlands', x: 0, z: -156, label: 'Ormanlık Dağ Yolları', color: '#4ade80' },
  { id: 'mlm_repair_house', x: 10, z: -248, label: 'Tamirattaki Orman Evi', color: '#fb923c' },
];

// ============================================================================
// FISILDAYAN ORMAN (CHAPTER 2 FOREST, SWAMPS, 6 TENT HUTS & GIANT TREEHOUSE)
// ============================================================================

export const FOREST_BOUNDS = {
  minX: -132,
  maxX: 132,
  minZ: -134,
  maxZ: 114,
} as const;

export const FOREST_COAST_PATH =
  'M -126,-126 Q 0,-144 126,-126 Q 146,-6 130,104 Q 0,124 -130,104 Q -146,-6 -126,-126 Z';

export const FOREST_SWAMPS: { cx: number; cz: number; rx: number; rz: number }[] = [
  { cx: -46, cz: 34, rx: 24, rz: 17 },
  { cx: 52, cz: 26, rx: 22, rz: 16 },
  { cx: -54, cz: -38, rx: 25, rz: 18 },
  { cx: 48, cz: -46, rx: 24, rz: 17 },
];

export const FOREST_TRAILS: string[] = [
  // Central winding main spine from crash site (0, 82) northward to Giant Tree (0, -96)
  '0,82 2,64 -6,42 5,18 -4,-6 6,-34 -5,-62 2,-84 0,-96',
  // West branch to Swamps & West Tent Huts
  '-6,42 -26,48 -56,56 -72,44',
  '-4,-6 -34,-2 -66,6 -82,-8',
  '-5,-62 -36,-68 -74,-62',
  // East branch to Swamps & East Tent Huts
  '5,18 32,4 68,-6 84,-18',
  '6,-34 38,-40 72,-54',
  '2,-84 44,-82 76,22',
  // Outer loop connecting crash site east clearing hut
  '2,64 36,64 66,52',
];

export const FOREST_HUTS: [number, number, string][] = [
  [-72, 44, 'Sazlık Çadırı'],
  [66, 52, 'Doğu Çadırı'],
  [-82, -8, 'Sisli Çadır'],
  [84, -18, 'Yosun Çadırı'],
  [-74, -62, 'Kuzeybatı Çadırı'],
  [72, -54, 'Kuzeydoğu Çadırı'],
];

export const FOREST_GIANT_TREE = { x: 0, z: -108 } as const;
export const FOREST_CRASH_SPOT = { x: 0, z: 82 } as const;

export const FOREST_LANDMARKS: MeadowMapLandmark[] = [
  { id: 'flm_crash', x: 0, z: 82, label: 'Enkaz Alanı (Hava Gemisi)', color: '#f97316' },
  { id: 'flm_swamp_w', x: -46, z: 34, label: 'Batı Bataklığı', color: '#4d7c0f' },
  { id: 'flm_swamp_e', x: 52, z: 26, label: 'Doğu Bataklığı', color: '#65a30d' },
  { id: 'flm_huts', x: -82, z: -8, label: 'Orman Çadır Evleri (6)', color: '#fbbf24' },
  { id: 'flm_giant_tree', x: 0, z: -108, label: 'Dev Ağaç & Gözetleme Kulesi', color: '#2dd4bf' },
];

export interface WorldArchipelagoIsland {
  id: 'mushroom_town' | 'sailor_meadow' | 'whispering_forest' | 'locked_4' | 'locked_5' | 'locked_6' | 'locked_7';
  number: number;
  unlocked: boolean;
  worldKind?: 'open_world' | 'sailor_meadow' | 'whispering_forest';
  cx: number;
  cy: number;
  labelX: number;
  labelY: number;
  silhouettePath: string;
  accentColor: string;
}

// 7-Island Archipelago Layout (viewBox: 0 0 1000 580)
export const WORLD_ARCHIPELAGO_ISLANDS: WorldArchipelagoIsland[] = [
  {
    id: 'mushroom_town',
    number: 1,
    unlocked: true,
    worldKind: 'open_world',
    cx: 285,
    cy: 300,
    labelX: 285,
    labelY: 392,
    silhouettePath:
      'M -12,-15.5 L 14,-15.5 Q 24,-22.5 34,-25.8 Q 52,-26.5 70,-25.5 Q 86,-22.5 90,-10.0 Q 91,2.0 87,11.5 Q 80,15.8 66,16.4 Q 44,16.8 27.5,15.5 L 25.5,14.5 L 25.8,21.5 Q 23.8,27.5 14,29 L 6,29 Q 1,26 1,18 L 1,12.8 L -12,12.5 Z',
    accentColor: '#f4c76b',
  },
  {
    id: 'sailor_meadow',
    number: 2,
    unlocked: true,
    worldKind: 'sailor_meadow',
    cx: 650,
    cy: 230,
    labelX: 650,
    labelY: 368,
    silhouettePath:
      'M -140,-312 Q 0,-326 140,-312 Q 150,-200 144,-90 L 138,18 Q 112,23 50,22.5 L 0,21.5 L -50,22.5 Q -112,23 -138,18 L -144,-90 Q -150,-200 -140,-312 Z',
    accentColor: '#72dfd6',
  },
  {
    id: 'whispering_forest',
    number: 3,
    unlocked: false,
    worldKind: 'whispering_forest',
    cx: 138,
    cy: 152,
    labelX: 138,
    labelY: 222,
    silhouettePath:
      'M 80,122 Q 112,86 154,96 Q 198,108 206,144 Q 214,182 174,198 Q 134,212 96,192 Q 66,166 80,122 Z',
    accentColor: '#4ade80',
  },
  {
    id: 'locked_4',
    number: 4,
    unlocked: false,
    cx: 452,
    cy: 112,
    labelX: 452,
    labelY: 176,
    silhouettePath:
      'M 392,102 Q 418,64 468,68 Q 512,78 518,118 Q 508,154 464,158 Q 414,158 394,132 Z',
    accentColor: '#64748b',
  },
  {
    id: 'locked_5',
    number: 5,
    unlocked: false,
    cx: 874,
    cy: 144,
    labelX: 874,
    labelY: 214,
    silhouettePath:
      'M 812,130 Q 842,84 892,90 Q 942,102 946,148 Q 938,192 888,196 Q 834,194 812,162 Z',
    accentColor: '#64748b',
  },
  {
    id: 'locked_6',
    number: 6,
    unlocked: false,
    cx: 482,
    cy: 456,
    labelX: 482,
    labelY: 526,
    silhouettePath:
      'M 412,446 Q 438,402 496,408 Q 548,416 558,458 Q 544,502 486,506 Q 428,504 410,474 Z',
    accentColor: '#64748b',
  },
  {
    id: 'locked_7',
    number: 7,
    unlocked: false,
    cx: 824,
    cy: 432,
    labelX: 824,
    labelY: 506,
    silhouettePath:
      'M 756,420 Q 792,374 848,380 Q 898,392 904,436 Q 890,484 832,486 Q 774,482 754,452 Z',
    accentColor: '#64748b',
  },
];

export function formatGameClock(timeOfDay: number): string {
  const normalized = ((timeOfDay % 24) + 24) % 24;
  let hours = Math.floor(normalized);
  let minutes = Math.floor((normalized - hours) * 60);
  if (minutes >= 60) {
    minutes = 0;
    hours = (hours + 1) % 24;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

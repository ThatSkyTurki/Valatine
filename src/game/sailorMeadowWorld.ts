import * as THREE from 'three';
import {
  createBoxCollider,
  createCylinderCollider,
  type BoxCollider,
  type WorldCollider,
} from './collision';
import type { CombatStrikeResult } from './combatTargets';
import {
  createMikeHouseInterior,
  createStoneWaterWell,
  createTarpCoveredBoat,
} from './mikeHouseAssets';
import {
  createHouseGardenAssets,
  placeDetachedHouseGarden,
  placeSummitHouseGarden,
} from './houseGardens';
import { createOldMikeRoutine, type OldMikeRoutineController } from './oldMikeRoutine';
import { createDistantMountainDragonEvent } from './distantDragonEvent';
import {
  applyHouseTextureQuality,
  applyTreeTextureQuality,
  createAcaciaTree,
  createAppleTree,
  createBeeFolkModel,
  createBeeStaffModel,
  createBoutiqueStandingMirror,
  createCaptainMikeModel,
  createCaptainShip,
  createCoastalBush,
  createFishingBoat,
  createHarborVessel,
  createCutTreeStumpMesh,
  createInstancedForestTreeAssets,
  createMenuBookProp,
  createOldBeeCarpenterModel,
  createRestaurantDishMesh,
  createSailorMeadowBlacksmithBuilding,
  createSailorMeadowCafeExterior,
  createSailorMeadowCafeInterior,
  createSailorMeadowClothingBuilding,
  createSailorMeadowLocksmithBuilding,
  createSailorMeadowManavBuilding,
  createSeagullModel,
  createSeashellModel,
  createStreetLamp,
  createSwimBuoy,
  createTavernRestaurantExterior,
  createTavernRestaurantInterior,
  createTownShopBuilding,
  createTwoStoryHouse,
  createUnderRepairHouse,
  createWoodenBench,
  createBeeHorseWagon,
  createBeeFantasyAirship,
  type BeeFantasyAirshipRig,
  type BeeHorseWagonRig,
  type BeeFolkRig,
  type BeeStaffRig,
  type BeeStaffRole,
  type CaptainMikeRig,
  type CaptainShipRig,
  type FishingBoatRig,
  type OldBeeCarpenterRig,
  type SeagullRig,
  type TownShopKind,
} from './models';
import { SHARED_MODEL_TEXTURES } from './models';
import {
  disposeObjectHierarchy,
  isMobileDeviceGpu,
  type ProceduralTextureSet,
} from './textures';
import {
  NPC_DENSITY_COUNTS,
  type ActiveNpcTalker,
  type InteractablePrompt,
  type NearbyNpcChat,
  type RestaurantDishId,
  type SurfaceType,
} from './types';
import type { GameLanguage } from './i18n';
import type { BenchSpot } from './npcSystem';
import {
  createPlanarRainMirror,
  createPooledStreetLighting,
  createStormDrainGrate,
  createWorldRainAndPuddleEffects,
  type PuddlePlacement,
  type RoofDripAnchor,
  type StreetLightAnchor,
  type WaterFlowPathPoint,
  type WoodenDeckSurface,
} from './weatherSystem';
import {
  addDistantHorizonIslands,
  addWorldSkyClouds,
  createAnimatedGrassMaterial,
  createAnimatedWaterMaterial,
  createFlutteringInsects,
  createGrassTuftGeometry,
  getSharedWorldGeometries,
  scaleHorizonSeaUVs,
  type WorldGraphicsOptions,
  type WorldInteractable,
} from './worlds';

export const RESTAURANT_INTERIOR_ORIGIN = { x: 340, y: 42, z: -340 };
export const CAFE_INTERIOR_ORIGIN = { x: 420, y: 42, z: -340 };
export const MIKE_HOUSE_INTERIOR_ORIGIN = { x: 500, y: 42, z: -340 };

export interface MeadowResidentActor {
  id: string;
  name: string;
  role: string;
  rig: BeeFolkRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  patrolA: { x: number; z: number };
  patrolB: { x: number; z: number };
  goingToB: boolean;
  waitTimer: number;
  walkPhase: number;
  lines: string[];
  lineCursor: number;
  stationary?: boolean;
  disabled?: boolean;
  essential?: boolean;
  floorYOff?: number;
  vendorMenu?: 'cafe' | 'shop' | 'blacksmith' | 'market';
  shelterSpot?: { x: number; z: number };
}

export interface SailorMeadowWorldScene {
  group: THREE.Group;
  captainMike: CaptainMikeRig;
  captainShip: CaptainShipRig;
  captainShipCollider: BoxCollider;
  interactables: WorldInteractable[];
  colliders: WorldCollider[];
  residents: MeadowResidentActor[];
  wagons?: { x: number; z: number; yaw: number }[];
  interiorOrigin: { x: number; y: number; z: number };
  interiorSpawn: { x: number; y: number; z: number; yaw: number };
  interiorExitReturn: { x: number; y: number; z: number; yaw: number };
  interiorColliders: WorldCollider[];
  interiorInteractables: WorldInteractable[];
  interiorResidents: MeadowResidentActor[];
  interiorGroundHeightAt: (x: number, z: number) => number;
  setRestaurantInteriorOpen: (open: boolean) => void;
  dispatchWaiterOrder: (
    seatId: string,
    dishId: RestaurantDishId,
    onWaiterArriveAtTable: (waiterName: string, waiterRole: string) => void,
    onDeliverDish: (waiterName: string, waiterRole: string) => void,
  ) => boolean;
  setTableMenuBookVisible: (seatId: string, visible: boolean) => void;
  ringTableBellVisual: (seatId: string) => void;
  clearSeatDeliveredDish: (seatId: string) => void;
  clearInteriorOrders: () => void;
  cafeOrigin: { x: number; y: number; z: number };
  cafeSpawn: { x: number; y: number; z: number; yaw: number };
  cafeExitReturn: { x: number; y: number; z: number; yaw: number };
  cafeColliders: WorldCollider[];
  cafeInteractables: WorldInteractable[];
  cafeResidents: MeadowResidentActor[];
  cafeGroundHeightAt: (x: number, z: number, refY?: number) => number;
  setCafeInteriorOpen: (open: boolean) => void;
  dispatchCafeWaiterOrder: (
    seatId: string,
    drink: 'kahve' | 'cay',
    onWaiterArriveAtTable: (waiterName: string, waiterRole: string) => void,
    onDeliverDrink: (waiterName: string, waiterRole: string) => void,
  ) => boolean;
  placeCafeBarDrink: (seatId: string, drink: 'kahve' | 'cay') => void;
  clearCafeDeliveredDrink: (seatId: string) => void;
  clearCafeOrders: () => void;
  summitHousePos: { x: number; y: number; z: number };
  tarpBoatPos: { x: number; y: number; z: number };
  tarpBoatCtrl: {
    setTarpLift: (t: number) => void;
    setVisible: (v: boolean) => void;
  };
  airshipRig: BeeFantasyAirshipRig;
  airshipHomePos: { x: number; y: number; z: number; yaw: number };
  waterWellPos: { x: number; y: number; z: number };
  oldMikeActor: MeadowResidentActor;
  setOldMikeCutsceneControlled: (active: boolean) => void;
  setOldMikeRoutineEnabled: (enabled: boolean) => void;
  setHouseRepairStage: (stage: number) => void;
  triggerWellBucketDraw: () => void;
  setRepairMarkerPos: (pos: { x: number; y: number; z: number } | null) => void;
  mikeHouseOrigin: { x: number; y: number; z: number };
  mikeHouseSpawn: { x: number; y: number; z: number; yaw: number };
  mikeHouseExitReturn: { x: number; y: number; z: number; yaw: number };
  mikeHouseColliders: WorldCollider[];
  mikeHouseInteractables: WorldInteractable[];
  mikeHouseGroundHeightAt: (x: number, z: number, refY?: number) => number;
  setMikeHouseInteriorOpen: (open: boolean) => void;
  oceanUniforms: { uTime: { value: number } };
  grassMesh: THREE.InstancedMesh;
  boutiqueMirrorUpdate?: (active: boolean) => void;
  boutiqueDressingSpot: { x: number; y: number; z: number; faceYaw: number };
  groundHeightAt: (x: number, z: number) => number;
  surfaceHeightAt: (x: number, z: number) => number;
  surfaceTypeAt: (x: number, z: number) => SurfaceType;
  isSolidTerrain: (x: number, z: number) => boolean;
  setNightFactor: (nightMix: number) => void;
  setHighQualityTextures: (useHigh: boolean) => void;
  setGraphicsOptions: (opts: WorldGraphicsOptions) => void;
  setRainSurfaceWetness: (grassWet: boolean, sandWet: boolean) => void;
  findNearestChoppableTree: (x: number, z: number, maxDist?: number) => { id: string; x: number; z: number } | null;
  shakeChoppableTree: (id: string) => boolean;
  chopChoppableTree: (id: string) => boolean;
  strikeCombatTarget: (x: number, z: number, yaw: number, range: number, damage: number) => CombatStrikeResult | null;
  getNearbyChat?: (x: number, z: number, elapsed: number, lang: GameLanguage) => NearbyNpcChat | null;
  getActiveTalkers?: (elapsed: number, lang: GameLanguage) => ActiveNpcTalker[];
  getBenchOccupantName?: (occupantId: string) => string | null;
  renderMirrorReflection: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) => void;
  resetMountainSilhouetteEvent?: () => void;
  dispose: () => void;
  update: (
    elapsed: number,
    dt?: number,
    playerX?: number,
    playerZ?: number,
    rainMix?: number,
    puddleLevel?: number,
    dripMix?: number,
    lookDirX?: number,
    lookDirZ?: number,
    stormMix?: number,
    timeOfDay?: number,
  ) => void;
}

function smoothRange(v: number, edge0: number, edge1: number): number {
  const t = THREE.MathUtils.clamp((v - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function roadElevationAt(z: number): number {
  return 1.4 + 9.1 * smoothRange(z, -76, -244);
}

const MEADOW_MOUNTAIN_ROAD_CONTROL_PTS: [number, number, number][] = [
  [0, roadElevationAt(-73.5), -73.5],
  [-2, roadElevationAt(-84), -84],
  [-24, roadElevationAt(-104), -104],
  [-44, roadElevationAt(-126), -126],
  [-16, roadElevationAt(-148), -148],
  [30, roadElevationAt(-170), -170],
  [44, roadElevationAt(-194), -194],
  [12, roadElevationAt(-216), -216],
  [-12, roadElevationAt(-230), -230],
  [8, roadElevationAt(-239), -239],
  [10, roadElevationAt(-244), -244],
];

const MEADOW_ROAD_SAMPLES: { x: number; y: number; z: number }[] = (() => {
  const curve = new THREE.CatmullRomCurve3(
    MEADOW_MOUNTAIN_ROAD_CONTROL_PTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.45,
  );
  const count = 160;
  const pts: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i <= count; i++) {
    const p = curve.getPoint(i / count);
    pts.push({ x: p.x, y: p.y, z: p.z });
  }
  return pts;
})();

const SUMMIT_HOUSE_POS = { x: 10, y: 10.5, z: -248 };
const SUMMIT_YARD_CENTER = { x: 10, z: -242.5 };

export function getMeadowMountainRoadInfo(x: number, z: number): {
  dist: number;
  y: number;
  mix: number;
} {
  if (z > -71 || z < -256 || x < -72 || x > 72) {
    return { dist: 999, y: 1.4, mix: 0 };
  }
  let bestDistSq = Infinity;
  let bestY = 1.4;
  for (let i = 0; i < MEADOW_ROAD_SAMPLES.length - 1; i++) {
    const a = MEADOW_ROAD_SAMPLES[i];
    const b = MEADOW_ROAD_SAMPLES[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    const t = lenSq > 1e-6 ? THREE.MathUtils.clamp(((x - a.x) * abx + (z - a.z) * abz) / lenSq, 0, 1) : 0;
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dx = x - px;
    const dz = z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestY = THREE.MathUtils.lerp(a.y, b.y, t);
    }
  }
  const dist = Math.sqrt(bestDistSq);
  const roadEdgeMask = 1 - THREE.MathUtils.smoothstep(dist, 2.85, 4.65);
  const startFade = smoothRange(z, -73.6, -75.8);
  return {
    dist,
    y: bestY,
    mix: roadEdgeMask * startFade,
  };
}

export function sailorMeadowTerrainHeight(x: number, z: number): number {
  const southWave = Math.sin(x * 0.055) * 1.4;
  const southBeachStart = 19.2 + southWave;
  const southBeachEnd = 29.0 + southWave;

  // Flat coastal & 5-neighborhood plateau height
  let y = 1.4;

  // Realistic broad rolling countryside hills behind Denizciler Çayırı & outer flanks
  const edgeDamp =
    1 -
    Math.max(
      smoothRange(Math.abs(x), 104, 138),
      smoothRange(z, -276, -308),
    ) *
      0.62;
  if (z < -76 || Math.abs(x) > 82) {
    const northSlope = z < -76 ? smoothRange(z, -76, -245) : 0;
    const northRollMask = z < -76 ? smoothRange(z, -76, -118) : 0;
    const sideRollMask = Math.abs(x) > 82 ? smoothRange(Math.abs(x), 82, 122) : 0;
    const hillMask = Math.max(northRollMask, sideRollMask) * edgeDamp;

    // Gentle gradual highland rise + natural multi-octave rolling swells (max slope < 0.28, zero cliffs)
    const gentleClimb = northSlope * 8.4 * edgeDamp;
    const rollingHills =
      (Math.sin(x * 0.026 + 0.4) * Math.cos(z * 0.022) * 0.5 + 0.5) * 5.8 +
      (Math.sin(x * 0.048 - z * 0.032) * 0.5 + 0.5) * 3.1 +
      (Math.cos(x * 0.018 + z * 0.016) * 0.5 + 0.5) * 2.4;
    const sideFlankLift = sideRollMask * 4.2 * (1 - smoothRange(z, 10, -45));
    y += gentleClimb + hillMask * rollingHills + sideFlankLift * edgeDamp;
  }

  // Smoothly grade generous natural embankments for the winding woodland road
  const roadInfo = getMeadowMountainRoadInfo(x, z);
  if (roadInfo.dist < 15.5 && z < -74.0) {
    const gradeBlend =
      (1 - THREE.MathUtils.smoothstep(roadInfo.dist, 3.8, 15.5)) *
      smoothRange(z, -74.0, -79.0);
    y = THREE.MathUtils.lerp(y, roadInfo.y, gradeBlend);
  }

  // Broad, gently graded hilltop clearing for the Under-Repair Cottage at y = 10.5
  const yardDist = Math.hypot(x - SUMMIT_YARD_CENTER.x, z - SUMMIT_YARD_CENTER.z);
  if (yardDist < 34.0) {
    const yardFlat = 1 - THREE.MathUtils.smoothstep(yardDist, 14.5, 34.0);
    y = THREE.MathUtils.lerp(y, SUMMIT_HOUSE_POS.y, yardFlat);
  }

  // Smooth coastline slope into turquoise sea on all four sides
  const southDrop = z > southBeachStart ? smoothRange(z, southBeachStart, southBeachEnd) : 0;
  const westDrop = x < -138 ? smoothRange(x, -138, -156) : 0;
  const eastDrop = x > 138 ? smoothRange(x, 138, 156) : 0;
  const northSeaDrop = z < -305 ? smoothRange(z, -305, -328) : 0;
  const shoreMask = Math.max(southDrop, westDrop, eastDrop, northSeaDrop);

  if (shoreMask > 0) {
    y = THREE.MathUtils.lerp(y, -2.6, shoreMask);
  }

  return y;
}

function createCobbleBoxGeometry(w: number, h: number, d: number, tileScale = 0.34): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uvAttr = geo.attributes.uv;
  const normAttr = geo.attributes.normal;
  for (let i = 0; i < uvAttr.count; i++) {
    const nx = Math.abs(normAttr.getX(i));
    const ny = Math.abs(normAttr.getY(i));
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    if (ny > 0.5) {
      uvAttr.setXY(i, u * w * tileScale, v * d * tileScale);
    } else if (nx > 0.5) {
      uvAttr.setXY(i, u * d * tileScale, v * h * tileScale);
    } else {
      uvAttr.setXY(i, u * w * tileScale, v * h * tileScale);
    }
  }
  uvAttr.needsUpdate = true;
  return geo;
}

export function buildSailorMeadowWorld(textures: ProceduralTextureSet): SailorMeadowWorldScene {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const oceanUniforms = { uTime: { value: 0 } };
  const villageY = 1.4;
  const streetLightAnchors: StreetLightAnchor[] = [];
  const roofDrips: RoofDripAnchor[] = [];
  const puddles: PuddlePlacement[] = [];
  const meadowFlowStreams: WaterFlowPathPoint[][] = [];
  const drainSwirls: { x: number; y: number; z: number; radius: number }[] = [];

  // 1. Infinite-feeling Turquoise Horizon Sea + Distant Archipelago Silhouettes + Drifting Clouds
  const horizonGeo = new THREE.PlaneGeometry(2200, 2200, 1, 1);
  scaleHorizonSeaUVs(horizonGeo, 72);
  const horizonSea = new THREE.Mesh(
    horizonGeo,
    new THREE.MeshStandardMaterial({
      map: textures.waterSurface,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.12,
    }),
  );
  horizonSea.rotation.x = -Math.PI / 2;
  horizonSea.position.set(0, -0.5, -24);
  group.add(horizonSea);

  // Far southern open-ocean island silhouettes only (north/flanks feature full sculpted mountain ranges)
  addDistantHorizonIslands(group, 0, -24, -0.35, [
    { angle: 0.42, dist: 380, scale: 1.85, peaks: 4, seed: 31 },
    { angle: 1.05, dist: 410, scale: 2.0, peaks: 4, seed: 32 },
    { angle: 2.08, dist: 395, scale: 1.9, peaks: 4, seed: 34 },
    { angle: 2.72, dist: 375, scale: 1.75, peaks: 3, seed: 35 },
  ], textures.rockSurface);

  // Natural Multi-Tiered Overlapping Rolling Hills & Highland Backdrop ("üst üste oluşan tepeler")
  const mountainRangeGroup = new THREE.Group();
  interface HillMound {
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    h: number;
    rot: number;
  }
  const createHillTierMounds = (
    tierIdx: number,
    seedBase: number,
    count: number,
    arcMinX: number,
    arcMaxX: number,
    zCenter: number,
    zSpread: number,
    minH: number,
    maxH: number,
    minR: number,
    maxR: number,
  ): HillMound[] => {
    let s = seedBase;
    const nextRand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const mounds: HillMound[] = [];
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) : 0.5;
      const jitterX = (nextRand() - 0.5) * ((arcMaxX - arcMinX) / Math.max(1, count - 1)) * 0.72;
      const cx = THREE.MathUtils.lerp(arcMinX, arcMaxX, u) + jitterX;
      // Curve gently forward along left/right flanks to embrace Denizciler Çayırı
      const flankWrap = Math.pow(Math.min(1, Math.abs(cx) / Math.max(1, arcMaxX)), 1.65) * (88 - tierIdx * 10);
      const cz = zCenter + flankWrap + (nextRand() - 0.5) * zSpread;
      const rx = THREE.MathUtils.lerp(minR, maxR, nextRand()) * (1.15 + nextRand() * 0.35);
      const rz = rx * (0.62 + nextRand() * 0.34);
      const centerBoost = 1.0 - 0.24 * Math.pow(Math.abs(u * 2 - 1), 1.4);
      const h = THREE.MathUtils.lerp(minH, maxH, nextRand()) * centerBoost;
      mounds.push({ cx, cz, rx, rz, h, rot: (nextRand() - 0.5) * 0.9 });
    }
    return mounds;
  };

  const evalMounds = (wx: number, wz: number, mounds: HillMound[]): number => {
    let sum = 0;
    for (let i = 0; i < mounds.length; i++) {
      const m = mounds[i];
      const dx = wx - m.cx;
      const dz = wz - m.cz;
      const c = Math.cos(m.rot);
      const s = Math.sin(m.rot);
      const lx = (dx * c - dz * s) / m.rx;
      const lz = (dx * s + dz * c) / m.rz;
      const d2 = lx * lx + lz * lz;
      if (d2 < 3.6) {
        const bell = Math.exp(-d2 * 1.45);
        sum = Math.max(sum, m.h * bell) + Math.min(sum, m.h * bell) * 0.32;
      }
    }
    return sum;
  };

  const strataTmpCol = new THREE.Color();
  const buildLayeredHillTier = (opts: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    segX: number;
    segZ: number;
    baseFloorY: number;
    baseColorHex: number;
    midColorHex: number;
    crestColorHex: number;
    peakCapColorHex?: number;
    capStartH?: number;
    roughness: number;
    mounds: HillMound[];
    evalHeight: (wx: number, wz: number, moundH: number) => number;
  }) => {
    const w = opts.xMax - opts.xMin;
    const d = opts.zMax - opts.zMin;
    const cx = (opts.xMin + opts.xMax) * 0.5;
    const cz = (opts.zMin + opts.zMax) * 0.5;
    const geo = new THREE.PlaneGeometry(w, d, opts.segX, opts.segZ);
    geo.rotateX(-Math.PI / 2);
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    const colArr = new Float32Array(posAttr.count * 3);

    const baseCol = new THREE.Color(opts.baseColorHex);
    const midCol = new THREE.Color(opts.midColorHex);
    const crestCol = new THREE.Color(opts.crestColorHex);
    const capCol = new THREE.Color(opts.peakCapColorHex ?? opts.crestColorHex);
    const mTmp = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const wx = cx + posAttr.getX(i);
      const wz = cz + posAttr.getZ(i);
      const moundH = evalMounds(wx, wz, opts.mounds);
      const swell =
        (Math.sin(wx * 0.024 + wz * 0.017) * 0.5 + 0.5) * 1.8 +
        (Math.cos(wx * 0.043 - wz * 0.036) * 0.5 + 0.5) * 1.1;
      const wy = opts.evalHeight(wx, wz, moundH + (moundH > 1.5 ? swell : 0));
      posAttr.setXYZ(i, wx, wy, wz);
      uvAttr.setXY(i, wx * 0.035, wz * 0.035);
    }
    geo.computeVertexNormals();
    const normAttr = geo.attributes.normal;

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wy = posAttr.getY(i);
      const wz = posAttr.getZ(i);
      const ny = normAttr.getY(i);
      const slope = 1 - Math.max(0, ny);
      const sunPatch = Math.sin(wx * 0.031 + wz * 0.029) * 0.5 + 0.5;

      mTmp.copy(baseCol).lerp(midCol, THREE.MathUtils.smoothstep(wy, 4, 24));
      const crestMix = THREE.MathUtils.clamp(
        Math.max(THREE.MathUtils.smoothstep(wy, 18, 42), THREE.MathUtils.smoothstep(slope, 0.22, 0.52)),
        0,
        1,
      );
      strataTmpCol.copy(crestCol).lerp(midCol, sunPatch * 0.25);
      mTmp.lerp(strataTmpCol, crestMix);

      if (opts.peakCapColorHex !== undefined && opts.capStartH !== undefined) {
        const capNoise = Math.sin(wx * 0.055 + wz * 0.048) * 3.5;
        const capBlend = THREE.MathUtils.smoothstep(wy + capNoise, opts.capStartH, opts.capStartH + 16);
        mTmp.lerp(capCol, THREE.MathUtils.clamp(capBlend * (1 - slope * 0.45), 0, 0.72));
      }

      colArr[i * 3] = mTmp.r;
      colArr[i * 3 + 1] = mTmp.g;
      colArr[i * 3 + 2] = mTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

    const mat = new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      bumpMap: textures.rockSurface,
      bumpScale: 0.06,
      vertexColors: true,
      roughness: opts.roughness,
      metalness: 0.01,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mountainRangeGroup.add(mesh);
  };

  // Tier 1: Inner Grassy Foothills embracing flanks & behind Old Mike's ridge (foreground overlapping knolls)
  const tier1NorthMounds = createHillTierMounds(0, 4101, 13, -168, 168, -276, 22, 10, 18, 26, 40);
  const tier1FlankMounds: HillMound[] = [
    ...createHillTierMounds(0, 4151, 6, -158, -112, -150, 95, 11, 19, 24, 34),
    ...createHillTierMounds(0, 4187, 6, 112, 158, -150, 95, 11, 19, 24, 34),
  ];
  buildLayeredHillTier({
    xMin: -205,
    xMax: 205,
    zMin: -328,
    zMax: 8,
    segX: 84,
    segZ: 72,
    baseFloorY: -3.2,
    baseColorHex: 0x579447,
    midColorHex: 0x457d3e,
    crestColorHex: 0x3b6c39,
    roughness: 0.94,
    mounds: [...tier1NorthMounds, ...tier1FlankMounds],
    evalHeight: (wx, wz, moundH) => {
      const roadInfo = getMeadowMountainRoadInfo(wx, wz);
      const roadClear = THREE.MathUtils.smoothstep(roadInfo.dist, 16, 30);
      const yardDist = Math.hypot(wx - SUMMIT_YARD_CENTER.x, wz - SUMMIT_YARD_CENTER.z);
      const yardClear = THREE.MathUtils.smoothstep(yardDist, 28, 46);
      const meadowClear =
        wz > -82 && Math.abs(wx) < 92
          ? Math.max(
              THREE.MathUtils.smoothstep(Math.abs(wx), 82, 106),
              THREE.MathUtils.smoothstep(wz, -82, -104),
            )
          : 1;
      const southFade = 1 - THREE.MathUtils.smoothstep(wz, -18, 8);
      const northFade = 1 - THREE.MathUtils.smoothstep(wz, -308, -328);
      const sideFade = 1 - THREE.MathUtils.smoothstep(Math.abs(wx), 180, 205);
      const mask = roadClear * yardClear * meadowClear * southFade * northFade * sideFade;
      const lift = moundH * mask;
      const baseTerrain = sailorMeadowTerrainHeight(
        THREE.MathUtils.clamp(wx, -158, 158),
        THREE.MathUtils.clamp(wz, -338, 58),
      );
      return Math.max(-3.0, baseTerrain - 0.65) + lift;
    },
  });

  // Tier 2: Mid-ground Wooded Rolling Hills rising behind Tier 1
  const tier2NorthMounds = createHillTierMounds(1, 5203, 14, -210, 210, -322, 28, 29, 43, 32, 48);
  const tier2FlankMounds: HillMound[] = [
    ...createHillTierMounds(1, 5249, 6, -205, -138, -175, 110, 24, 36, 28, 40),
    ...createHillTierMounds(1, 5281, 6, 138, 205, -175, 110, 24, 36, 28, 40),
  ];
  buildLayeredHillTier({
    xMin: -240,
    xMax: 240,
    zMin: -378,
    zMax: 12,
    segX: 88,
    segZ: 76,
    baseFloorY: -3.2,
    baseColorHex: 0x3f733e,
    midColorHex: 0x345e3a,
    crestColorHex: 0x45604e,
    roughness: 0.92,
    mounds: [...tier2NorthMounds, ...tier2FlankMounds],
    evalHeight: (wx, wz, moundH) => {
      const yardDist = Math.hypot(wx - SUMMIT_YARD_CENTER.x, wz - SUMMIT_YARD_CENTER.z);
      const yardClear = THREE.MathUtils.smoothstep(yardDist, 32, 54);
      const innerClear =
        wz > -265 && Math.abs(wx) < 126
          ? Math.max(
              THREE.MathUtils.smoothstep(Math.abs(wx), 114, 142),
              THREE.MathUtils.smoothstep(wz, -265, -292),
            )
          : 1;
      const southFade = 1 - THREE.MathUtils.smoothstep(wz, -22, 12);
      const northFade = 1 - THREE.MathUtils.smoothstep(wz, -354, -378);
      const sideFade = 1 - THREE.MathUtils.smoothstep(Math.abs(wx), 212, 240);
      const lift = moundH * yardClear * innerClear * southFade * northFade * sideFade;
      return -2.8 + lift;
    },
  });

  // Tier 3: Upper Highland Domes & Soft Misty Ridge behind Tier 2
  const tier3NorthMounds = createHillTierMounds(2, 6311, 13, -245, 245, -366, 32, 46, 65, 38, 56);
  const tier3FlankMounds: HillMound[] = [
    ...createHillTierMounds(2, 6357, 5, -236, -166, -210, 115, 36, 52, 34, 48),
    ...createHillTierMounds(2, 6397, 5, 166, 236, -210, 115, 36, 52, 34, 48),
  ];
  buildLayeredHillTier({
    xMin: -268,
    xMax: 268,
    zMin: -420,
    zMax: 0,
    segX: 84,
    segZ: 68,
    baseFloorY: -3.2,
    baseColorHex: 0x385842,
    midColorHex: 0x485e58,
    crestColorHex: 0x5c6d79,
    peakCapColorHex: 0xd9e6f2,
    capStartH: 52,
    roughness: 0.91,
    mounds: [...tier3NorthMounds, ...tier3FlankMounds],
    evalHeight: (wx, wz, moundH) => {
      const innerClear =
        wz > -296 && Math.abs(wx) < 148
          ? Math.max(
              THREE.MathUtils.smoothstep(Math.abs(wx), 138, 168),
              THREE.MathUtils.smoothstep(wz, -296, -326),
            )
          : 1;
      const southFade = 1 - THREE.MathUtils.smoothstep(wz, -36, 0);
      const northFade = 1 - THREE.MathUtils.smoothstep(wz, -396, -420);
      const sideFade = 1 - THREE.MathUtils.smoothstep(Math.abs(wx), 240, 268);
      const lift = moundH * innerClear * southFade * northFade * sideFade;
      return -2.8 + lift;
    },
  });

  // Tier 4: Far Overlapping Alpine Highland Peaks framing the northern horizon
  const tier4BackdropMounds = createHillTierMounds(3, 7417, 11, -275, 275, -412, 32, 66, 92, 44, 68);
  buildLayeredHillTier({
    xMin: -305,
    xMax: 305,
    zMin: -468,
    zMax: -328,
    segX: 80,
    segZ: 42,
    baseFloorY: -3.2,
    baseColorHex: 0x445a5e,
    midColorHex: 0x5a6e7d,
    crestColorHex: 0x738697,
    peakCapColorHex: 0xeaf2fa,
    capStartH: 64,
    roughness: 0.9,
    mounds: tier4BackdropMounds,
    evalHeight: (wx, wz, moundH) => {
      const frontFade = THREE.MathUtils.smoothstep(wz, -328, -360);
      const backFade = 1 - THREE.MathUtils.smoothstep(wz, -440, -468);
      const sideFade = 1 - THREE.MathUtils.smoothstep(Math.abs(wx), 270, 305);
      const lift = moundH * frontFade * backFade * sideFade;
      return -2.8 + lift;
    },
  });

  group.add(mountainRangeGroup);

  const distantDragonEvent = createDistantMountainDragonEvent();
  group.add(distantDragonEvent.group);

  const meadowClouds = addWorldSkyClouds(group, textures, {
    count: 68,
    minX: -320,
    maxX: 320,
    minZ: -420,
    maxZ: 200,
    minY: 48,
    maxY: 76,
    minScale: 22,
    maxScale: 38,
    centerX: 0,
    seaBounds: { landMinX: -138, landMaxX: 138, landMinZ: -312, landMaxZ: 22 },
  });

  // Animated Coastal Ocean wrapping the enlarged Denizciler Çayırı landmass & foothills
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(920, 920, 72, 72),
    createAnimatedWaterMaterial(0x18c4d8, 0x0b3954, oceanUniforms, {
      isMeadowCoast: true,
      waterLevel: -0.35,
      waterTex: textures.waterSurface,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.35, -135);
  sea.receiveShadow = true;
  group.add(sea);

  // Swim Limit Buoys off southern harbor & east/west flanks
  const buoys: { mesh: THREE.Group; phase: number }[] = [];
  for (let bx = -84; bx <= 84; bx += 21) {
    if (Math.abs(bx) < 12) continue;
    const buoy = createSwimBuoy();
    buoy.position.set(bx, -0.35, 58);
    group.add(buoy);
    buoys.push({ mesh: buoy, phase: bx * 0.13 });
  }
  [-98, 98].forEach((bx) => {
    for (let bz = -30; bz <= 44; bz += 24) {
      const buoy = createSwimBuoy();
      buoy.position.set(bx, -0.35, bz);
      group.add(buoy);
      buoys.push({ mesh: buoy, phase: bz * 0.17 });
    }
  });

  // 2. Massive Enlarged Island Terrain Mesh (x: -160..160, z: -340..60)
  const terrainW = 320;
  const terrainD = 400;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, 192, 240);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const beachMixAttr = new Float32Array(pos.count);
  const rockMixAttr = new Float32Array(pos.count);
  const roadMixAttr = new Float32Array(pos.count);

  const grassLush = new THREE.Color(0xd6fcd0);
  const grassMeadow = new THREE.Color(0xefffeb);
  const rockGrey = new THREE.Color(0xc8cdd4);
  const sandTint = new THREE.Color(0xfff5e4);
  const roadTint = new THREE.Color(0xffffff);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i) - 140; // -340 .. +60
    const vy = sailorMeadowTerrainHeight(vx, vz);
    pos.setXYZ(i, vx, vy, vz);

    const southWave = Math.sin(vx * 0.055) * 1.4;
    const beachMix = THREE.MathUtils.smoothstep(vz, 17.8 + southWave, 22.0 + southWave);
    beachMixAttr[i] = beachMix;

    const roadInfo = getMeadowMountainRoadInfo(vx, vz);
    const yardDist = Math.hypot(vx - SUMMIT_YARD_CENTER.x, vz - SUMMIT_YARD_CENTER.z);
    const yardRoadMix = (1 - THREE.MathUtils.smoothstep(yardDist, 7.8, 13.0)) * 0.96;
    const roadMix = THREE.MathUtils.clamp(Math.max(roadInfo.mix, yardRoadMix) * (1 - beachMix), 0, 1);
    roadMixAttr[i] = roadMix;

    const sx = sailorMeadowTerrainHeight(vx + 0.8, vz) - vy;
    const sz = sailorMeadowTerrainHeight(vx, vz + 0.8) - vy;
    const slope = Math.hypot(sx, sz) / 0.8;
    const rockMix = THREE.MathUtils.smoothstep(slope, 0.45, 0.95) * (1 - beachMix) * (1 - roadMix * 0.95);
    rockMixAttr[i] = rockMix;

    tmpColor.copy(grassLush).lerp(grassMeadow, (Math.sin(vx * 0.08 + vz * 0.09) + 1) * 0.5);
    tmpColor.lerp(rockGrey, rockMix * 0.85);
    tmpColor.lerp(sandTint, beachMix);
    tmpColor.lerp(roadTint, roadMix);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aBeachMix', new THREE.BufferAttribute(beachMixAttr, 1));
  terrainGeo.setAttribute('aRockMix', new THREE.BufferAttribute(rockMixAttr, 1));
  terrainGeo.setAttribute('aRoadMix', new THREE.BufferAttribute(roadMixAttr, 1));
  terrainGeo.computeVertexNormals();

  let meadowGrassDetail: import('./types').GrassDetailLevel = 'high';
  let meadowSandDetail: import('./types').SandDetailLevel = 'high';
  let meadowGrassWet = false;
  let meadowSandWet = false;
  let useGrassTex = true;
  let useTerrainTex = true;
  let terrainShaderRef: { uniforms: Record<string, { value: unknown }> } | null = null;
  const resolveMeadowSandTex = () => {
    if (meadowSandWet) {
      if (meadowSandDetail === 'ultra') return textures.wetSandByLevel.ultra;
      if (meadowSandDetail === 'medium' || meadowSandDetail === 'high') {
        return textures.wetSandByLevel.mediumHigh;
      }
    }
    return textures.sandShoreByLevel[meadowSandDetail];
  };
  const resolveMeadowGrassTex = () => {
    if (meadowGrassWet) {
      if (meadowGrassDetail === 'extra') return textures.wetGrassByLevel.ultra;
      if (meadowGrassDetail === 'medium' || meadowGrassDetail === 'high') {
        return textures.wetGrassByLevel.mediumHigh;
      }
    }
    return textures.terrainGrassByLevel[meadowGrassDetail];
  };
  const resolveMeadowRoadTex = () => {
    if (meadowSandWet) {
      return textures.dirtRoadWetByLevel[meadowSandDetail];
    }
    return textures.dirtRoadDryByLevel[meadowSandDetail];
  };
  const meadowProtectedTextures = new Set<THREE.Texture>(textures.getSharedTextures());
  SHARED_MODEL_TEXTURES.forEach((tex) => meadowProtectedTextures.add(tex));
  const disposeTransient = (obj: THREE.Object3D) => {
    disposeObjectHierarchy(obj, { protectedTextures: meadowProtectedTextures });
  };
  const isMobileMeadow = isMobileDeviceGpu();
  const roadMirrorCtrl = createPlanarRainMirror(
    1.445,
    isMobileMeadow ? 128 : 512,
    0.002,
    !isMobileMeadow,
    isMobileMeadow ? 2 : 1,
  );
  const mirrorSharedState = { mix: 0, time: 0 };
  const reflectiveRoadMeshes: THREE.Mesh[] = [];
  const meadowWoodenDecks: WoodenDeckSurface[] = [];

  const terrainMat = new THREE.MeshStandardMaterial({
    map: resolveMeadowGrassTex(),
    bumpMap: textures.sandBump,
    bumpScale: 0.04,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  terrainMat.customProgramCacheKey = () => 'meadow_terrain_wet_chrome_v1';
  terrainMat.onBeforeCompile = (shader) => {
    terrainShaderRef = shader;
    terrainMat.userData.mirrorShader = shader;
    shader.uniforms.uSandMap = {
      value: resolveMeadowSandTex(),
    };
    shader.uniforms.uRoadMap = {
      value: resolveMeadowRoadTex(),
    };
    shader.uniforms.uRockMap = { value: textures.rockSurface };
    shader.uniforms.uUseGrassTex = { value: useGrassTex ? 1.0 : 0.0 };
    shader.uniforms.uUseTerrainTex = { value: useTerrainTex ? 1.0 : 0.0 };
    shader.uniforms.uMirrorTex = { value: roadMirrorCtrl.texture };
    shader.uniforms.uMirrorMatrix = { value: roadMirrorCtrl.textureMatrix };
    shader.uniforms.uMirrorMix = { value: mirrorSharedState.mix };
    shader.uniforms.uMirrorTime = { value: mirrorSharedState.time };
    shader.vertexShader =
      `attribute float aBeachMix;\nattribute float aRockMix;\nattribute float aRoadMix;\nuniform mat4 uMirrorMatrix;\nvarying float vBeachMix;\nvarying float vRockMix;\nvarying float vRoadMix;\nvarying vec2 vWorldXZ;\nvarying float vWorldY;\nvarying vec4 vMirrorCoord;\nvarying vec3 vMirrorWorldPos;\nvarying vec3 vMirrorWorldNorm;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBeachMix = aBeachMix;
         vRockMix = aRockMix;
         vRoadMix = aRoadMix;
         vec4 mirrorWPos = modelMatrix * vec4(transformed, 1.0);
         vWorldXZ = mirrorWPos.xz;
         vWorldY = mirrorWPos.y;
         vMirrorCoord = uMirrorMatrix * mirrorWPos;
         vMirrorWorldPos = mirrorWPos.xyz;
         vMirrorWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader =
      `uniform sampler2D uSandMap;\nuniform sampler2D uRoadMap;\nuniform sampler2D uRockMap;\nuniform float uUseGrassTex;\nuniform float uUseTerrainTex;\nuniform sampler2D uMirrorTex;\nuniform float uMirrorMix;\nuniform float uMirrorTime;\nvarying float vBeachMix;\nvarying float vRockMix;\nvarying float vRoadMix;\nvarying vec2 vWorldXZ;\nvarying float vWorldY;\nvarying vec4 vMirrorCoord;\nvarying vec3 vMirrorWorldPos;\nvarying vec3 vMirrorWorldNorm;\n` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
             vec4 grassTex = mix( vec4(1.0), texture2D( map, vWorldXZ * vec2(0.085, 0.16) ), uUseGrassTex );
             vec4 sandTex = mix( vec4(1.0), texture2D( uSandMap, vWorldXZ * 0.24 ), uUseTerrainTex );
             vec4 roadTex = texture2D( uRoadMap, vWorldXZ * 0.19 );
             vec4 rockTex = mix( vec4(1.0), texture2D( uRockMap, vWorldXZ * 0.16 ), uUseTerrainTex );
             vec4 groundMix = mix( grassTex, sandTex, vBeachMix );
             groundMix = mix( groundMix, rockTex, clamp(vRockMix, 0.0, 1.0) );
             float crispRoad = smoothstep(0.14, 0.68, clamp(vRoadMix, 0.0, 1.0));
             diffuseColor *= mix( groundMix, roadTex, crispRoad );
           #endif`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float wetSand = smoothstep(0.02, -0.45, vWorldY) * vBeachMix;
           diffuseColor.rgb *= mix(1.0, 0.72, wetSand);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `if ( uMirrorMix > 0.005 ) {
             float upMask = smoothstep( 0.50, 0.86, vMirrorWorldNorm.y );
             float aboveWater = smoothstep( 0.18, 0.95, vWorldY );
             float flatMask = 1.0 - smoothstep( 1.95, 4.4, vWorldY );
             float mask = upMask * aboveWater * flatMask;
             if ( mask > 0.01 && vMirrorCoord.w > 0.001 ) {
               float rWaveX = sin( vWorldXZ.x * 5.0 + uMirrorTime * 6.0 ) * cos( vWorldXZ.y * 4.5 - uMirrorTime * 4.8 );
               float rWaveY = cos( vWorldXZ.x * 4.3 - uMirrorTime * 5.4 ) * sin( vWorldXZ.y * 5.4 + uMirrorTime * 5.9 );
               float ripAmp = 0.012 * uMirrorMix * max( vMirrorCoord.w, 0.25 );
               vec4 projUv = vMirrorCoord + vec4( rWaveX * ripAmp, rWaveY * ripAmp, 0.0, 0.0 );
               vec3 mirrorCol = texture2DProj( uMirrorTex, projUv ).rgb;
               vec3 viewDirW = normalize( cameraPosition - vMirrorWorldPos );
               float ndv = clamp( dot( normalize( vMirrorWorldNorm ), viewDirW ), 0.0, 1.0 );
               float fresnel = pow( 1.0 - ndv, 2.0 );
               float baseWeight = mix( 0.20, 0.44, fresnel );
               float chromeWeight = clamp( uMirrorMix * 0.48 * mask * baseWeight, 0.0, 0.30 );
               vec3 chromeTint = mix( vec3( 0.86, 0.91, 0.96 ), vec3( 0.96 ), fresnel );
               outgoingLight = mix( outgoingLight, mirrorCol * chromeTint, chromeWeight );
             }
           }
           #include <opaque_fragment>`,
        );
  };
  const syncMeadowSurfaceTextures = () => {
    const nextGrass = resolveMeadowGrassTex();
    if (terrainMat.map !== nextGrass) {
      terrainMat.map = nextGrass;
      terrainMat.needsUpdate = true;
    }
    if (terrainShaderRef?.uniforms.uSandMap) {
      terrainShaderRef.uniforms.uSandMap.value = resolveMeadowSandTex();
    }
    if (terrainShaderRef?.uniforms.uRoadMap) {
      terrainShaderRef.uniforms.uRoadMap.value = resolveMeadowRoadTex();
    }
  };
  const setHighQualityTextures = (useHigh: boolean) => {
    meadowSandDetail = useHigh ? 'ultra' : 'high';
    syncMeadowSurfaceTextures();
  };
  const setRainSurfaceWetness = (grassWet: boolean, sandWet: boolean) => {
    if (meadowGrassWet === grassWet && meadowSandWet === sandWet) return;
    meadowGrassWet = grassWet;
    meadowSandWet = sandWet;
    syncMeadowSurfaceTextures();
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 3. Coastal Stone Boulevard, 5 Neighborhood Cobblestone Streets & Raised Sidewalks (Taş Yollar & Kaldırımlar)

  const attachChromeWetMirrorShader = (
    mat: THREE.MeshStandardMaterial,
    mirrorStrength: number,
  ) => {
    mat.customProgramCacheKey = () => `meadow_wet_chrome_mirror_${mirrorStrength.toFixed(2)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uMirrorTex = { value: roadMirrorCtrl.texture };
      shader.uniforms.uMirrorMatrix = { value: roadMirrorCtrl.textureMatrix };
      shader.uniforms.uMirrorMix = { value: mirrorSharedState.mix };
      shader.uniforms.uMirrorTime = { value: mirrorSharedState.time };
      shader.uniforms.uMirrorStrength = { value: mirrorStrength };
      mat.userData.mirrorShader = shader;

      shader.vertexShader =
        `uniform mat4 uMirrorMatrix;\nvarying vec4 vMirrorCoord;\nvarying vec3 vMirrorWorldPos;\nvarying vec3 vMirrorWorldNorm;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 mirrorWPos = modelMatrix * vec4( transformed, 1.0 );
           vMirrorCoord = uMirrorMatrix * mirrorWPos;
           vMirrorWorldPos = mirrorWPos.xyz;
           vMirrorWorldNorm = normalize( mat3( modelMatrix ) * objectNormal );`,
        );

      shader.fragmentShader =
        `uniform sampler2D uMirrorTex;\nuniform float uMirrorMix;\nuniform float uMirrorTime;\nuniform float uMirrorStrength;\nvarying vec4 vMirrorCoord;\nvarying vec3 vMirrorWorldPos;\nvarying vec3 vMirrorWorldNorm;\n` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `if ( uMirrorMix > 0.005 ) {
             float topMask = smoothstep( 0.55, 0.85, vMirrorWorldNorm.y );
             if ( topMask > 0.01 && vMirrorCoord.w > 0.001 ) {
               vec2 wXZ = vMirrorWorldPos.xz;
               float rWaveX = sin( wXZ.x * 5.2 + uMirrorTime * 6.4 ) * cos( wXZ.y * 4.8 - uMirrorTime * 5.1 );
               float rWaveY = cos( wXZ.x * 4.6 - uMirrorTime * 5.8 ) * sin( wXZ.y * 5.7 + uMirrorTime * 6.2 );
               float ripAmp = 0.011 * uMirrorMix * max( vMirrorCoord.w, 0.25 );
               vec4 projUv = vMirrorCoord + vec4( rWaveX * ripAmp, rWaveY * ripAmp, 0.0, 0.0 );
               vec3 mirrorCol = texture2DProj( uMirrorTex, projUv ).rgb;
               vec3 viewDirW = normalize( cameraPosition - vMirrorWorldPos );
               float ndv = clamp( dot( normalize( vMirrorWorldNorm ), viewDirW ), 0.0, 1.0 );
               float fresnel = pow( 1.0 - ndv, 2.0 );
               float chromeWeight = clamp( uMirrorMix * uMirrorStrength * topMask * mix( 0.22, 0.48, fresnel ), 0.0, 0.34 );
               vec3 chromeTint = mix( vec3( 0.86, 0.91, 0.96 ), vec3( 0.96 ), fresnel );
               outgoingLight = mix( outgoingLight, mirrorCol * chromeTint, chromeWeight );
             }
           }
           #include <opaque_fragment>`,
        );
    };
  };

  const stoneRoadMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoad,
    bumpMap: textures.stoneRoadBump,
    bumpScale: 0.048,
    roughness: 0.86,
    metalness: 0.04,
  });
  attachChromeWetMirrorShader(stoneRoadMat, 0.96);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkStone,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.045,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.03,
  });
  attachChromeWetMirrorShader(sidewalkMat, 0.91);

  const woodDeckMat = new THREE.MeshStandardMaterial({
    map: textures.woodWalkway,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    roughness: 0.8,
    metalness: 0.02,
  });
  attachChromeWetMirrorShader(woodDeckMat, 0.90);

  const timberPostMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x6b4423,
    roughness: 0.84,
  });

  const walkableRoadSurfaces: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    topY: number;
  }[] = [];

  const registerRoadSurface = (cx: number, cz: number, w: number, d: number, topY: number) => {
    walkableRoadSurfaces.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      topY,
    });
  };

  const meadowGroundHeightAt = (x: number, z: number): number => {
    let h = sailorMeadowTerrainHeight(x, z);
    for (let i = 0; i < walkableRoadSurfaces.length; i++) {
      const s = walkableRoadSurfaces[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ && s.topY > h) {
        h = s.topY;
      }
    }
    for (let i = 0; i < meadowWoodenDecks.length; i++) {
      const d = meadowWoodenDecks[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ && d.topY > h) {
        h = d.topY;
      }
    }
    return h;
  };

  const surfaceTypeAt = (x: number, z: number): SurfaceType => {
    for (let i = 0; i < meadowWoodenDecks.length; i++) {
      const d = meadowWoodenDecks[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        return 'wood';
      }
    }
    for (let i = 0; i < walkableRoadSurfaces.length; i++) {
      const s = walkableRoadSurfaces[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        return 'stone';
      }
    }
    const southWave = Math.sin(x * 0.055) * 1.4;
    const beachMix = THREE.MathUtils.smoothstep(z, 17.8 + southWave, 22.0 + southWave);
    if (beachMix >= 0.42) {
      return 'sand';
    }
    const roadInfo = getMeadowMountainRoadInfo(x, z);
    const yardDist = Math.hypot(x - SUMMIT_YARD_CENTER.x, z - SUMMIT_YARD_CENTER.z);
    const yardRoadMix = (1 - THREE.MathUtils.smoothstep(yardDist, 7.8, 13.0)) * 0.96;
    if (Math.max(roadInfo.mix, yardRoadMix) >= 0.32) {
      return 'stone';
    }
    return 'grass';
  };

  const addStoneRoad = (cx: number, cz: number, w: number, d: number, yOff = 0.01) => {
    const roadH = 0.08;
    const centerY = villageY + yOff;
    const road = new THREE.Mesh(createCobbleBoxGeometry(w, roadH, d, 0.36), stoneRoadMat);
    road.position.set(cx, centerY, cz);
    road.receiveShadow = true;
    group.add(road);
    reflectiveRoadMeshes.push(road);
    registerRoadSurface(cx, cz, w, d, centerY + roadH * 0.5);
  };

  const addSidewalkSlab = (cx: number, cz: number, w: number, d: number, yOff = 0.04) => {
    const slabH = 0.12;
    const centerY = villageY + yOff;
    const slab = new THREE.Mesh(createCobbleBoxGeometry(w, slabH, d, 0.42), sidewalkMat);
    slab.position.set(cx, centerY, cz);
    slab.receiveShadow = true;
    group.add(slab);
    reflectiveRoadMeshes.push(slab);
    registerRoadSurface(cx, cz, w, d, centerY + slabH * 0.5);
  };

  // Coastal Stone Promenade stretching cleanly between outer NS avenues (-76.2..+76.2 roads, -77.5..+77.5 sidewalks)
  addStoneRoad(0, 14.5, 152.4, 5.0, 0.01);
  addSidewalkSlab(0, 11.4, 155.0, 1.4, 0.046);
  addSidewalkSlab(-40.625, 17.5, 73.75, 1.3, 0.046);
  addSidewalkSlab(40.625, 17.5, 73.75, 1.3, 0.046);

  // Central Harbor Stone Plaza cleanly abutting pierApproach at z = 17.4 (topY = 1.465)
  addStoneRoad(0, 14.45, 18.0, 5.9, 0.025);

  // 5 East-West Neighborhood Cobblestone Streets (5 Mahalle Caddesi, topY = 1.45)
  const ewStreetZs = [-1.5, -19.5, -37.5, -55.5, -73.5];
  ewStreetZs.forEach((sz) => {
    addStoneRoad(0, sz, 152.4, 4.2, 0.01);
    // Raised sidewalks bordering both sides of every street (flush to outer avenue curbs ±77.5)
    addSidewalkSlab(0, sz + 2.75, 155.0, 1.35, 0.046);
    addSidewalkSlab(0, sz - 2.75, 155.0, 1.35, 0.046);
  });

  // 5 North-South Connecting Stone Avenues stopping flush between z = -76.925 and z = +12.0 (topY = 1.465, sidewalk topY = 1.496)
  const nsStreetXs = [-74, -38, 0, 38, 74];
  nsStreetXs.forEach((sx) => {
    addStoneRoad(sx, -31.8, 4.4, 87.6, 0.025);
    addSidewalkSlab(sx - 2.85, -32.45, 1.3, 88.9, 0.036);
    addSidewalkSlab(sx + 2.85, -32.45, 1.3, 88.9, 0.036);
  });

  // 4. Extra-Long Harbor Pier (Up Uzun Liman: z = 19.8 -> 76.0, zero overlap with stone approach)
  const pierDeck = new THREE.Mesh(createCobbleBoxGeometry(6.4, 0.24, 56.2, 0.42), woodDeckMat);
  pierDeck.position.set(0, 1.38, 47.9);
  pierDeck.receiveShadow = true;
  pierDeck.castShadow = true;
  group.add(pierDeck);
  reflectiveRoadMeshes.push(pierDeck);
  meadowWoodenDecks.push({ minX: -3.2, maxX: 3.2, minZ: 19.8, maxZ: 76.0, topY: 1.50 });
  colliders.push(
    createBoxCollider({
      id: 'meadow_main_pier',
      cx: 0,
      cz: 47.9,
      halfW: 3.2,
      halfD: 28.1,
      minY: 0.4,
      maxY: 1.5,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
  );

  // Pier Approach bridging Harbor Plaza (z=17.4, topY=1.465) to Main Pier (z=19.8, topY=1.50) at topY=1.48
  const pierApproach = new THREE.Mesh(createCobbleBoxGeometry(7.4, 0.24, 2.36, 0.42), stoneRoadMat);
  pierApproach.position.set(0, 1.36, 18.6);
  pierApproach.receiveShadow = true;
  group.add(pierApproach);
  reflectiveRoadMeshes.push(pierApproach);
  registerRoadSurface(0, 18.6, 7.4, 2.36, 1.48);

  // Three Cross Finger Docks stepped 4cm below Main Pier (topY = 1.46) with full timber pilings & cross-beams underneath
  const fingerPierZs = [31, 47, 63];
  fingerPierZs.forEach((fz, idx) => {
    const fWidth = idx === 1 ? 34 : 28;
    const fHalfW = fWidth * 0.5;
    const fMesh = new THREE.Mesh(createCobbleBoxGeometry(fWidth, 0.22, 3.2, 0.42), woodDeckMat);
    fMesh.position.set(0, 1.35, fz);
    fMesh.receiveShadow = true;
    fMesh.castShadow = true;
    group.add(fMesh);
    reflectiveRoadMeshes.push(fMesh);
    meadowWoodenDecks.push({ minX: -fHalfW, maxX: fHalfW, minZ: fz - 1.6, maxZ: fz + 1.6, topY: 1.46 });

    // Longitudinal timber stringers running directly underneath each finger pier deck (y = 1.18)
    [-1.15, 1.15].forEach((zOff) => {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(fWidth - 0.5, 0.18, 0.22), timberPostMat);
      stringer.position.set(0, 1.18, fz + zOff);
      stringer.castShadow = true;
      group.add(stringer);
    });

    // Underwater vertical timber pilings + transverse cross-beams every ~3.8m along both sides of each finger dock
    for (let sideSign = -1; sideSign <= 1; sideSign += 2) {
      for (let dist = 4.6; dist <= fHalfW - 0.6; dist += 3.6) {
        const px = sideSign * dist;
        const capBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 2.85), timberPostMat);
        capBeam.position.set(px, 1.15, fz);
        capBeam.castShadow = true;
        group.add(capBeam);

        [-1.15, 1.15].forEach((zOff) => {
          const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.0, 8), timberPostMat);
          pile.position.set(px, -0.15, fz + zOff);
          pile.castShadow = true;
          group.add(pile);
        });
      }
      // End pair at very tip of each finger pier so outer edge never hangs in air
      const endX = sideSign * (fHalfW - 0.55);
      const endBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 2.85), timberPostMat);
      endBeam.position.set(endX, 1.15, fz);
      endBeam.castShadow = true;
      group.add(endBeam);
      [-1.15, 1.15].forEach((zOff) => {
        const endPile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.0, 8), timberPostMat);
        endPile.position.set(endX, -0.15, fz + zOff);
        endPile.castShadow = true;
        group.add(endPile);
      });
    }

    colliders.push(
      createBoxCollider({
        id: `meadow_finger_pier_${idx}`,
        cx: 0,
        cz: fz,
        halfW: fHalfW,
        halfD: 1.6,
        minY: 0.4,
        maxY: 1.46,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );
  });

  // Heavy Timber Pilings, Under-Deck Cross-Beams & Bollards along the Extra-Long Main Pier
  for (let pz = 21; pz <= 75; pz += 4.5) {
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 0.28), timberPostMat);
    crossBeam.position.set(0, 1.13, pz);
    crossBeam.castShadow = true;
    group.add(crossBeam);

    [-2.85, 2.85].forEach((px, sideIdx) => {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 3.2, 8), timberPostMat);
      pile.position.set(px, 0.35, pz);
      pile.castShadow = true;
      group.add(pile);
      if (Math.abs((pz - 21) % 9) < 0.2) {
        colliders.push(
          createCylinderCollider({
            id: `pier_bollard_${Math.round(pz)}_${sideIdx}`,
            cx: px,
            cz: pz,
            radius: 0.25,
            minY: 1.2,
            maxY: 2.0,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
      }
    });
  }

  // Harbor Fleet: 7 Colored Three-Masted Galleons (red, blue, green, gold, purple, cream-white, black)
  const harborVessels: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
  const bigVesselSpecs: [number, number, number, number, number, number][] = [
    [-12.0, 36.2, Math.PI * 0.5, 0xb91c1c, 0xfef2f2, 1.18],
    [-12.2, 42.4, Math.PI * 0.5, 0x1d4ed8, 0xf8fafc, 1.20],
    [12.0, 52.2, -Math.PI * 0.5, 0x15803d, 0xf1f5f9, 1.22],
    [-11.8, 52.2, Math.PI * 0.5, 0xeab308, 0xfef3c7, 1.20],
    [11.6, 58.6, -Math.PI * 0.5, 0x7e22ce, 0xf3e8ff, 1.18],
    [11.6, 68.4, -Math.PI * 0.5, 0xefe8da, 0xfefcf7, 1.22],
    [-11.4, 68.4, Math.PI * 0.5, 0x1e2128, 0xe2e8f0, 1.24],
  ];
  bigVesselSpecs.forEach(([vx, vz, rotY, hullCol, cabCol, sc], idx) => {
    const vessel = createHarborVessel(textures, hullCol, cabCol, sc);
    vessel.position.set(vx, -0.34, vz);
    vessel.rotation.y = rotY;
    group.add(vessel);
    harborVessels.push({ mesh: vessel, baseY: -0.34, phase: idx * 0.95 });
    colliders.push(
      createBoxCollider({
        id: `harbor_vessel_${idx}`,
        cx: vx,
        cz: vz,
        halfW: 1.7 * sc,
        halfD: 4.1 * sc,
        rotY,
        minY: -0.5,
        maxY: 3.4 * sc,
        walkableTop: false,
        cameraBlocking: true,
      }),
    );
  });

  const smallBoats: { rig: FishingBoatRig; baseY: number; phase: number }[] = [];
  const fishingBoatSpecs: [number, number, number, number][] = [
    [-7.2, 26.2, Math.PI * 0.5, 0x0284c7],
    [-12.6, 26.2, Math.PI * 0.48, 0xd97706],
    [7.4, 26.2, -Math.PI * 0.5, 0x059669],
    [12.8, 26.2, -Math.PI * 0.48, 0xe11d48],
    [11.8, 42.2, -Math.PI * 0.5, 0x7c3aed],
    [6.8, 58.2, -Math.PI * 0.5, 0x0ea5e9],
    [-10.4, 51.8, Math.PI * 0.5, 0xf59e0b],
    [-10.0, 67.8, Math.PI * 0.5, 0x10b981],
    [-27.0, 34.0, 0.35, 0x2563eb],
    [28.5, 36.0, -0.35, 0xb45309],
    [42.0, 35.0, 0.25, 0x0d9488],
    [-42.0, 33.5, -0.3, 0xdb2777],
  ];
  fishingBoatSpecs.forEach(([bx, bz, rotY, hullCol], idx) => {
    const boatRes = createFishingBoat(textures, hullCol);
    boatRes.boat.position.set(bx, -0.33, bz);
    boatRes.boat.rotation.y = rotY;
    group.add(boatRes.boat);
    smallBoats.push({
      rig: {
        root: boatRes.boat,
        baseY: -0.33,
        baseRotZ: 0,
        phase: idx * 0.72,
        fishingRodPivot: boatRes.fishingRodPivot,
        caughtFish: boatRes.caughtFish,
      },
      baseY: -0.33,
      phase: idx * 0.72,
    });
    colliders.push(
      createCylinderCollider({
        id: `meadow_boat_${idx}`,
        cx: bx,
        cz: bz,
        radius: 1.5,
        minY: -0.5,
        maxY: 1.6,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Captain Mike & His Grand Steamship docked cleanly south of East Finger Pier 0 (gangplank lands on Finger 0)
  const captainShip = createCaptainShip(textures);
  const shipDockX = 11.4;
  const shipDockZ = 35.75;
  captainShip.root.position.set(shipDockX, -0.34, shipDockZ);
  captainShip.root.rotation.y = -Math.PI * 0.5;
  captainShip.gangplank.visible = true;
  group.add(captainShip.root);

  const captainShipCollider = createBoxCollider({
    id: 'meadow_captain_ship',
    cx: shipDockX,
    cz: shipDockZ,
    halfW: 6.3,
    halfD: 2.25,
    minY: -0.5,
    maxY: 5.8,
    walkableTop: false,
    cameraBlocking: true,
  });
  colliders.push(captainShipCollider);

  const captainMike = createCaptainMikeModel();
  const mikeX = 9.8;
  const mikeY = 1.46;
  const mikeZ = 30.8;
  captainMike.root.position.set(mikeX, mikeY, mikeZ);
  captainMike.root.rotation.y = -Math.PI * 0.5;
  group.add(captainMike.root);

  interactables.push({
    id: 'meadow_captain_mike',
    x: mikeX,
    y: mikeY,
    z: mikeZ,
    radius: 2.5,
    consumed: false,
    prompt: {
      id: 'meadow_captain_mike',
      label: 'Kaptan Mike ile Konuş',
      sublabel: 'Denizciler Çayırı Limanı',
      kind: 'npc',
    },
    storyTitle: 'Kaptan Mike',
    storyText:
      'İşte geldik evlat! Burası Denizciler Çayırı. Upuzun limanını, taş sokaklarını, beş mahallesini ve şirin dükkanlarını gez, keyfine bak!',
    zoneName: 'Denizciler Çayırı',
  });

  // 5. Six Town Shops (Kafe, Restoran, Çilingir, Manav, Kıyafet Dükkanı, Demirci)
  const shopSpecs: {
    id: string;
    kind: TownShopKind;
    promptKind: InteractablePrompt['kind'];
    x: number;
    z: number;
    rotY: number;
    label: string;
    sublabel: string;
    storyTitle: string;
    storyText: string;
  }[] = [
    {
      id: 'meadow_shop_cafe',
      kind: 'cafe',
      promptKind: 'cafe_enter',
      x: -14,
      z: 7.4,
      rotY: 0,
      label: 'Liman Kafe',
      sublabel: 'İçeri Gir · Sıcak Kahve & Çay Salonu',
      storyTitle: 'Liman Kafe',
      storyText:
        'Taş kemerli meşe kapıdan içeri adım attığında taze çekilmiş kahve kokusu, şömine ateşi ve çalışkan arı personel seni karşılar!',
    },
    {
      id: 'meadow_shop_restaurant',
      kind: 'restaurant',
      promptKind: 'restaurant_enter',
      x: 14.8,
      z: 7.1,
      rotY: 0,
      label: 'Denizci Restoranı',
      sublabel: 'İçeri Gir · Sıcak Tavern & Arı Personel',
      storyTitle: 'Denizci Restoranı',
      storyText:
        'Taş kemerli meşe kapıdan içeri adım attığında sıcacık şömine, mum ışıkları ve çalışkan arı garsonlar seni karşılar!',
    },
    {
      id: 'meadow_shop_locksmith',
      kind: 'locksmith',
      promptKind: 'locksmith',
      x: -14,
      z: -7.8,
      rotY: 0,
      label: 'Usta Çilingir',
      sublabel: 'Anahtar & Kilit Atölyesi',
      storyTitle: 'Usta Çilingir',
      storyText:
        'Pirinç anahtarların parladığı sıcak atölyede kapı kilitleri ve sandık anahtarları özenle yapılır.',
    },
    {
      id: 'meadow_shop_market',
      kind: 'market',
      promptKind: 'market',
      x: 14,
      z: -7.8,
      rotY: 0,
      label: 'Manav & Erzak Marketi',
      sublabel: 'Taze Meyve Satın Al & Ye',
      storyTitle: 'Manav & Erzak Marketi',
      storyText:
        'Sandıkların içi yaylalardan gelen taze elmalar, portakallar, armutlar ve eriklerle dolu!',
    },
    {
      id: 'meadow_shop_clothing',
      kind: 'clothing',
      promptKind: 'shop_rack',
      x: -14,
      z: -25.8,
      rotY: 0,
      label: 'Çayır Kıyafet Dükkanı',
      sublabel: 'Yeni Kıyafetlere Göz At',
      storyTitle: 'Çayır Kıyafet Dükkanı',
      storyText:
        'Sahilden topladığın deniz kabuklarıyla buradaki renkli kıyafetlerden dilediğini seçebilirsin!',
    },
    {
      id: 'meadow_shop_blacksmith',
      kind: 'blacksmith',
      promptKind: 'blacksmith',
      x: 14,
      z: -25.8,
      rotY: 0,
      label: 'Demirci Ocağı',
      sublabel: 'Kılıç Satın Al & Kuşan',
      storyTitle: 'Demirci Kaya',
      storyText:
        'Örsün başında dövülen keskin denizci kılıçlarından dilediğini seçip kuşanabilirsin!',
    },
  ];

  let boutiqueMirrorUpdate: ((active: boolean) => void) | undefined;
  const boutiqueDressingSpot = {
    x: -12.62 + Math.sin(-0.06) * 0.62,
    y: villageY + 0.24,
    z: -27.76 + Math.cos(-0.06) * 0.62,
    faceYaw: -0.06,
  };

  interface OutdoorPatioSeatMeta {
    seatId: string;
    tableIdx: number;
    tableX: number;
    tableZ: number;
    serveX: number;
    serveZ: number;
    seatX: number;
    seatZ: number;
    foodX: number;
    foodY: number;
    foodZ: number;
  }
  const outdoorSeatMetaById = new Map<string, OutdoorPatioSeatMeta>();
  let restPatioRoutineBench: BenchSpot | undefined;
  const outdoorTableMenuBooks = new Map<number, THREE.Group>();
  const outdoorTableBells = new Map<number, { mesh: THREE.Group; baseY: number }>();
  const outdoorBellBounceTimers = new Map<number, number>();
  const outdoorDeliveredDishGroup = new THREE.Group();
  group.add(outdoorDeliveredDishGroup);
  const outdoorDeliveredDishesBySeat = new Map<string, THREE.Group>();

  let outdoorDoorLeftPivot: THREE.Group | null = null;
  let outdoorDoorRightPivot: THREE.Group | null = null;
  let tavernDoorWorldPos = { x: 15.75, y: villageY + 0.38, z: 9.0 };
  let tavernSpX = 14.8;
  let tavernSpZ = 7.1;

  shopSpecs.forEach((sp, sIdx) => {
    if (sp.kind === 'restaurant') {
      tavernSpX = sp.x;
      tavernSpZ = sp.z;
      addSidewalkSlab(sp.x - 1.0, sp.z + 0.4, 11.4, 7.0, 0.054);
      const tavernMesh = createTavernRestaurantExterior(textures, {
        walkablePatio: true,
        omitFrontDoorLeaf: true,
      });
      tavernMesh.position.set(sp.x, villageY + 0.1, sp.z);
      tavernMesh.rotation.y = sp.rotY;
      group.add(tavernMesh);

      const doorCx = sp.x + 0.95;
      const doorBaseY = villageY + 0.36;
      const doorZ = sp.z + 1.88;
      tavernDoorWorldPos = { x: doorCx, y: doorBaseY, z: doorZ };

      // Warm tavern doorway interior backing & articulated double oak doors that swing open for terrace waiters
      const archInnerBack = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 2.24, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0x3b1d0c,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.58,
          roughness: 0.72,
        }),
      );
      archInnerBack.position.set(doorCx, doorBaseY + 1.12, doorZ - 0.24);
      group.add(archInnerBack);

      const leftLeafMat = new THREE.MeshStandardMaterial({
        map: textures.medievalDoorDoubleLeft,
        roughness: 0.76,
      });
      const rightLeafMat = new THREE.MeshStandardMaterial({
        map: textures.medievalDoorDoubleRight,
        roughness: 0.76,
      });

      const makeOakDoorLeaf = (side: -1 | 1): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(doorCx + side * 0.74, doorBaseY, doorZ);
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(0.74, 2.20, 0.11),
          side === -1 ? leftLeafMat : rightLeafMat,
        );
        leaf.position.set(-side * 0.37, 1.10, 0);
        leaf.castShadow = true;
        pivot.add(leaf);
        group.add(pivot);
        return pivot;
      };
      outdoorDoorLeftPivot = makeOakDoorLeaf(-1);
      outdoorDoorRightPivot = makeOakDoorLeaf(1);

      streetLightAnchors.push(
        {
          x: doorCx - 1.18,
          y: villageY + 2.48,
          z: sp.z + 2.25,
          groundY: meadowGroundHeightAt(doorCx - 1.18, sp.z + 2.25),
          radius: 5.4,
          intensity: 3.9,
          color: 0xffcf78,
        },
        {
          x: doorCx + 1.18,
          y: villageY + 2.48,
          z: sp.z + 2.25,
          groundY: meadowGroundHeightAt(doorCx + 1.18, sp.z + 2.25),
          radius: 5.4,
          intensity: 3.9,
          color: 0xffcf78,
        },
        {
          x: sp.x - 4.25,
          y: villageY + 2.35,
          z: sp.z + 2.8,
          groundY: meadowGroundHeightAt(sp.x - 4.25, sp.z + 2.8),
          radius: 5.2,
          intensity: 3.6,
          color: 0xffd282,
        },
      );

      [
        [sp.x - 5.2, sp.z + 2.9, 2.5],
        [sp.x - 2.9, sp.z + 2.9, 2.5],
        [sp.x + 2.8, sp.z + 2.35, 4.9],
      ].forEach(([dx, dz, roofOffY], eIdx) => {
        const dgy = meadowGroundHeightAt(dx, dz);
        roofDrips.push({ x: dx, z: dz, roofY: villageY + roofOffY, groundY: dgy });
        puddles.push({
          x: dx,
          y: dgy,
          z: dz,
          rx: 0.48 + eIdx * 0.06,
          rz: 0.40 + eIdx * 0.05,
          rotY: (eIdx * 0.8) % Math.PI,
          phase: 1.2 + eIdx * 1.3,
          isRoofDrip: true,
        });
      });

      // Walkable covered terrace floor deck, entry step, fences, posts & outdoor tables
      colliders.push(
        createBoxCollider({
          id: `${sp.id}_tavern_main_col`,
          cx: sp.x + 0.6,
          cz: sp.z - 0.35,
          halfW: 3.16,
          halfD: 2.36,
          minY: villageY,
          maxY: villageY + 6.6,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_patio_floor`,
          cx: sp.x - 4.35,
          cz: sp.z + 0.82,
          halfW: 1.72,
          halfD: 2.10,
          minY: villageY,
          maxY: villageY + 0.36,
          walkableTop: true,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_patio_step`,
          cx: sp.x - 3.52,
          cz: sp.z + 3.16,
          halfW: 0.72,
          halfD: 0.26,
          minY: villageY,
          maxY: villageY + 0.23,
          walkableTop: true,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_patio_front_rail`,
          cx: sp.x - 5.16,
          cz: sp.z + 2.86,
          halfW: 0.82,
          halfD: 0.12,
          minY: villageY + 0.36,
          maxY: villageY + 1.35,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_patio_side_rail`,
          cx: sp.x - 5.96,
          cz: sp.z + 0.82,
          halfW: 0.12,
          halfD: 2.08,
          minY: villageY + 0.36,
          maxY: villageY + 1.35,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_patio_post_mid`,
          cx: sp.x - 4.35,
          cz: sp.z + 2.86,
          halfW: 0.10,
          halfD: 0.10,
          minY: villageY + 0.36,
          maxY: villageY + 2.6,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_patio_post_r`,
          cx: sp.x - 2.72,
          cz: sp.z + 2.86,
          halfW: 0.10,
          halfD: 0.10,
          minY: villageY + 0.36,
          maxY: villageY + 2.6,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_steps_col`,
          cx: doorCx,
          cz: sp.z + 2.66,
          halfW: 1.38,
          halfD: 0.68,
          minY: villageY,
          maxY: villageY + 1.8,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_bay_col`,
          cx: sp.x + 4.05,
          cz: sp.z + 0.55,
          halfW: 0.72,
          halfD: 1.95,
          minY: villageY,
          maxY: villageY + 2.4,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_tavern_menu_col`,
          cx: sp.x - 2.15,
          cz: sp.z + 3.16,
          halfW: 0.44,
          halfD: 0.25,
          minY: villageY,
          maxY: villageY + 1.25,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      // Outdoor Patio Tables, Menu Books, Service Bells & 4 Sittable Seats
      const patioTableLocalXs = [-5.16, -3.56];
      const patioTableWorldZ = sp.z + 0.72;
      const outdoorBellMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.25,
        metalness: 0.85,
      });
      const outdoorBellBaseMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.45,
        metalness: 0.72,
      });

      patioTableLocalXs.forEach((ltx, tIdx) => {
        const tx = sp.x + ltx;
        colliders.push(
          createBoxCollider({
            id: `${sp.id}_patio_tbl_${tIdx}`,
            cx: tx,
            cz: patioTableWorldZ,
            halfW: 0.39,
            halfD: 0.39,
            minY: villageY + 0.36,
            maxY: villageY + 1.25,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );

        const menuBook = createMenuBookProp();
        menuBook.position.set(tx - 0.14, villageY + 1.07, patioTableWorldZ);
        menuBook.rotation.y = 0.24;
        group.add(menuBook);
        outdoorTableMenuBooks.set(tIdx, menuBook);

        const bellGroup = new THREE.Group();
        const bellBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.06, 0.015, 10),
          outdoorBellBaseMat,
        );
        const bellDome = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
          outdoorBellMat,
        );
        bellDome.position.y = 0.01;
        const bellKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), outdoorBellMat);
        bellKnob.position.y = 0.058;
        bellGroup.add(bellBase, bellDome, bellKnob);
        const bellBaseY = villageY + 1.08;
        bellGroup.position.set(tx + 0.14, bellBaseY, patioTableWorldZ);
        group.add(bellGroup);
        outdoorTableBells.set(tIdx, { mesh: bellGroup, baseY: bellBaseY });

        [-1, 1].forEach((side, cIdx) => {
          const seatId = `rest_ext_chair_${tIdx}_${cIdx}`;
          const seatZ = patioTableWorldZ + side * 0.62;
          const seatYaw = side < 0 ? 0 : Math.PI;
          const seatBench: BenchSpot = {
            id: seatId,
            x: tx,
            y: villageY + 0.78,
            z: seatZ,
            yaw: seatYaw,
            isWideBench: false,
            occupiedBy: null,
            companionOccupiedBy: null,
            permissionGrantedBy: null,
          };
          if (seatId === 'rest_ext_chair_0_1') {
            restPatioRoutineBench = seatBench;
          }
          const serveX = sp.x + (tIdx === 0 ? -4.36 : -3.56);
          const serveZ = tIdx === 0 ? patioTableWorldZ : patioTableWorldZ + 1.08;
          outdoorSeatMetaById.set(seatId, {
            seatId,
            tableIdx: tIdx,
            tableX: tx,
            tableZ: patioTableWorldZ,
            serveX,
            serveZ,
            seatX: tx,
            seatZ,
            foodX: tx,
            foodY: villageY + 1.07,
            foodZ: patioTableWorldZ + side * 0.20,
          });
          interactables.push({
            id: seatId,
            x: tx,
            y: villageY + 0.36,
            z: seatZ,
            radius: 1.32,
            consumed: false,
            prompt: {
              id: seatId,
              label: 'Teras Masasına Otur',
              sublabel: 'Üstü kapalı terasta yemek sipariş et',
              kind: 'bench',
            },
            storyTitle: 'Denizci Restoranı Terası',
            storyText: 'Üstü kapalı ahşap terastaki masaya oturdun.',
            zoneName: 'Denizciler Çayırı',
            benchSpot: seatBench,
          });
        });
      });

      interactables.push({
        id: `${sp.id}_enter`,
        x: doorCx,
        y: villageY + 0.1,
        z: sp.z + 3.72,
        radius: 2.55,
        consumed: false,
        prompt: {
          id: `${sp.id}_enter`,
          label: sp.label,
          sublabel: sp.sublabel,
          kind: 'restaurant_enter',
        },
        storyTitle: sp.storyTitle,
        storyText: sp.storyText,
        zoneName: 'Denizciler Çayırı',
      });
      return;
    }

    if (sp.kind === 'locksmith') {
      addSidewalkSlab(sp.x, sp.z + 0.3, 7.8, 6.4, 0.054);
      const lockMesh = createSailorMeadowLocksmithBuilding(textures);
      lockMesh.position.set(sp.x, villageY + 0.1, sp.z);
      lockMesh.rotation.y = sp.rotY;
      group.add(lockMesh);

      streetLightAnchors.push(
        {
          x: sp.x - 2.66,
          y: villageY + 1.85,
          z: sp.z + 1.48,
          groundY: meadowGroundHeightAt(sp.x - 2.66, sp.z + 1.48),
          radius: 5.2,
          intensity: 3.9,
          color: 0xffd27d,
        },
        {
          x: sp.x + 0.4,
          y: villageY + 2.45,
          z: sp.z + 2.35,
          groundY: meadowGroundHeightAt(sp.x + 0.4, sp.z + 2.35),
          radius: 4.8,
          intensity: 3.0,
          color: 0xffcf78,
        },
      );

      // Deck corners kept clean & dry without corner smudges

      colliders.push(
        createBoxCollider({
          id: `${sp.id}_floor_col`,
          cx: sp.x,
          cz: sp.z - 0.15,
          halfW: 3.18,
          halfD: 2.08,
          minY: villageY,
          maxY: villageY + 0.24,
          walkableTop: true,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_back_wall_col`,
          cx: sp.x,
          cz: sp.z - 1.98,
          halfW: 3.18,
          halfD: 0.18,
          minY: villageY + 0.24,
          maxY: villageY + 4.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_left_wall_col`,
          cx: sp.x - 3.05,
          cz: sp.z - 0.18,
          halfW: 0.22,
          halfD: 1.98,
          minY: villageY + 0.24,
          maxY: villageY + 4.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_right_wall_col`,
          cx: sp.x + 3.05,
          cz: sp.z - 0.18,
          halfW: 0.22,
          halfD: 1.98,
          minY: villageY + 0.24,
          maxY: villageY + 4.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_workbench_col`,
          cx: sp.x + 0.42,
          cz: sp.z + 0.72,
          halfW: 1.24,
          halfD: 0.44,
          minY: villageY + 0.24,
          maxY: villageY + 1.45,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_anvil_col`,
          cx: sp.x - 1.72,
          cz: sp.z + 1.05,
          halfW: 0.72,
          halfD: 0.48,
          minY: villageY + 0.24,
          maxY: villageY + 1.35,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_left_cubby_col`,
          cx: sp.x - 2.68,
          cz: sp.z - 1.35,
          halfW: 0.44,
          halfD: 0.92,
          minY: villageY + 0.24,
          maxY: villageY + 2.55,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createCylinderCollider({
          id: `${sp.id}_key_barrel_col`,
          cx: sp.x - 2.36,
          cz: sp.z + 1.52,
          radius: 0.44,
          minY: villageY + 0.24,
          maxY: villageY + 1.35,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_back_shelves_col`,
          cx: sp.x,
          cz: sp.z - 1.92,
          halfW: 2.30,
          halfD: 0.28,
          minY: villageY + 0.24,
          maxY: villageY + 2.7,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      interactables.push({
        id: sp.id,
        x: sp.x + 0.42,
        y: villageY + 0.24,
        z: sp.z + 2.15,
        radius: 2.35,
        consumed: false,
        prompt: {
          id: sp.id,
          label: sp.label,
          sublabel: sp.sublabel,
          kind: sp.promptKind,
        },
        storyTitle: sp.storyTitle,
        storyText: sp.storyText,
        zoneName: 'Denizciler Çayırı',
      });
      return;
    }

    if (sp.kind === 'cafe') {
      addSidewalkSlab(sp.x - 0.5, sp.z + 0.3, 9.8, 6.6, 0.054);
      const cafeMesh = createSailorMeadowCafeExterior(textures);
      cafeMesh.position.set(sp.x, villageY + 0.1, sp.z);
      cafeMesh.rotation.y = sp.rotY;
      group.add(cafeMesh);

      const cafeDoorCx = sp.x + 0.77;
      streetLightAnchors.push(
        {
          x: cafeDoorCx - 1.06,
          y: villageY + 2.28,
          z: sp.z + 2.10,
          groundY: meadowGroundHeightAt(cafeDoorCx - 1.06, sp.z + 2.10),
          radius: 5.2,
          intensity: 3.8,
          color: 0xffcf78,
        },
        {
          x: cafeDoorCx + 1.06,
          y: villageY + 2.28,
          z: sp.z + 2.10,
          groundY: meadowGroundHeightAt(cafeDoorCx + 1.06, sp.z + 2.10),
          radius: 5.2,
          intensity: 3.8,
          color: 0xffcf78,
        },
        {
          x: sp.x - 3.53,
          y: villageY + 1.98,
          z: sp.z - 1.18,
          groundY: meadowGroundHeightAt(sp.x - 3.53, sp.z - 1.18),
          radius: 4.8,
          intensity: 3.5,
          color: 0xffd282,
        },
      );

      [
        [sp.x - 3.6, sp.z + 2.4, 2.3],
        [sp.x - 1.6, sp.z + 2.4, 2.3],
        [sp.x + 2.6, sp.z + 2.2, 4.7],
      ].forEach(([dx, dz, roofOffY], eIdx) => {
        const dgy = meadowGroundHeightAt(dx, dz);
        roofDrips.push({ x: dx, z: dz, roofY: villageY + roofOffY, groundY: dgy });
        puddles.push({
          x: dx,
          y: dgy,
          z: dz,
          rx: 0.44 + eIdx * 0.06,
          rz: 0.36 + eIdx * 0.05,
          rotY: (eIdx * 0.8) % Math.PI,
          phase: 1.5 + eIdx * 1.1,
          isRoofDrip: true,
        });
      });

      colliders.push(
        createBoxCollider({
          id: `${sp.id}_main_col`,
          cx: sp.x + 0.95,
          cz: sp.z - 0.25,
          halfW: 2.40,
          halfD: 2.22,
          minY: villageY,
          maxY: villageY + 6.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_steps_col`,
          cx: cafeDoorCx,
          cz: sp.z + 2.38,
          halfW: 0.98,
          halfD: 0.44,
          minY: villageY,
          maxY: villageY + 0.24,
          walkableTop: true,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_porch_floor_col`,
          cx: sp.x - 2.68,
          cz: sp.z + 0.22,
          halfW: 1.50,
          halfD: 2.05,
          minY: villageY,
          maxY: villageY + 0.24,
          walkableTop: true,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_porch_counter_col`,
          cx: sp.x - 2.68,
          cz: sp.z - 1.45,
          halfW: 1.36,
          halfD: 0.38,
          minY: villageY + 0.24,
          maxY: villageY + 2.6,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_porch_table_col`,
          cx: sp.x - 2.68,
          cz: sp.z + 0.65,
          halfW: 0.96,
          halfD: 0.42,
          minY: villageY + 0.24,
          maxY: villageY + 1.05,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_porch_bench_col`,
          cx: sp.x - 2.68,
          cz: sp.z + 1.28,
          halfW: 0.88,
          halfD: 0.20,
          minY: villageY + 0.24,
          maxY: villageY + 0.68,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_porch_post_l_col`,
          cx: sp.x - 4.02,
          cz: sp.z + 2.08,
          halfW: 0.12,
          halfD: 0.12,
          minY: villageY + 0.24,
          maxY: villageY + 2.4,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_porch_post_r_col`,
          cx: sp.x - 1.46,
          cz: sp.z + 2.08,
          halfW: 0.12,
          halfD: 0.12,
          minY: villageY + 0.24,
          maxY: villageY + 2.4,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createCylinderCollider({
          id: `${sp.id}_barrel_col`,
          cx: sp.x + 2.67,
          cz: sp.z + 2.04,
          radius: 0.34,
          minY: villageY + 0.24,
          maxY: villageY + 1.35,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      interactables.push({
        id: `${sp.id}_enter`,
        x: cafeDoorCx,
        y: villageY + 0.1,
        z: sp.z + 2.95,
        radius: 2.35,
        consumed: false,
        prompt: {
          id: `${sp.id}_enter`,
          label: sp.label,
          sublabel: sp.sublabel,
          kind: 'cafe_enter',
        },
        storyTitle: sp.storyTitle,
        storyText: sp.storyText,
        zoneName: 'Denizciler Çayırı',
      });
      return;
    }

    if (sp.kind === 'market' || sp.kind === 'clothing' || sp.kind === 'blacksmith') {
      addSidewalkSlab(sp.x, sp.z + 0.3, sp.kind === 'clothing' ? 9.4 : 7.8, 6.4, 0.054);
      const customShopMesh =
        sp.kind === 'market'
          ? createSailorMeadowManavBuilding(textures)
          : sp.kind === 'clothing'
            ? createSailorMeadowClothingBuilding(textures)
            : createSailorMeadowBlacksmithBuilding(textures);
      customShopMesh.position.set(sp.x, villageY + 0.1, sp.z);
      customShopMesh.rotation.y = sp.rotY;
      group.add(customShopMesh);

      streetLightAnchors.push({
        x: sp.x,
        y: villageY + 2.55,
        z: sp.z + 2.45,
        groundY: meadowGroundHeightAt(sp.x, sp.z + 2.45),
        radius: 5.5,
        intensity: 4.1,
        color: 0xffd27d,
      });
      if (sp.kind === 'blacksmith') {
        streetLightAnchors.push({
          x: sp.x + 1.85,
          y: villageY + 1.35,
          z: sp.z - 1.25,
          groundY: meadowGroundHeightAt(sp.x + 1.85, sp.z - 1.25),
          radius: 4.4,
          intensity: 4.5,
          color: 0xff7b29,
        });
      }

      [
        [-2.4, 2.75],
        [2.4, 2.75],
      ].forEach(([ex, ez], eIdx) => {
        const dpX = sp.x + ex;
        const dpZ = sp.z + ez;
        const dgy = meadowGroundHeightAt(dpX, dpZ);
        roofDrips.push({
          x: dpX,
          z: dpZ,
          roofY: villageY + 2.65,
          groundY: dgy,
        });
        puddles.push({
          x: dpX,
          y: dgy,
          z: dpZ,
          rx: 0.44 + eIdx * 0.08,
          rz: 0.38 + eIdx * 0.06,
          rotY: (sIdx * 0.7 + eIdx) % Math.PI,
          phase: sIdx * 0.8 + eIdx * 1.4,
          isRoofDrip: true,
        });
      });

      // Walkable raised interior plinth + thin perimeter walls so Valatine can step inside cleanly
      colliders.push(
        createBoxCollider({
          id: `${sp.id}_floor_col`,
          cx: sp.x,
          cz: sp.z - 0.15,
          halfW: 3.35,
          halfD: 2.55,
          minY: villageY,
          maxY: villageY + 0.24,
          walkableTop: true,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `${sp.id}_back_wall_col`,
          cx: sp.x,
          cz: sp.z - 2.40,
          halfW: 3.35,
          halfD: 0.18,
          minY: villageY + 0.24,
          maxY: villageY + 5.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_left_wall_col`,
          cx: sp.x - 3.20,
          cz: sp.z - 0.20,
          halfW: 0.22,
          halfD: 2.35,
          minY: villageY + 0.24,
          maxY: villageY + 5.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
        createBoxCollider({
          id: `${sp.id}_right_wall_col`,
          cx: sp.x + 3.20,
          cz: sp.z - 0.20,
          halfW: 0.22,
          halfD: 2.35,
          minY: villageY + 0.24,
          maxY: villageY + 5.8,
          walkableTop: false,
          cameraBlocking: true,
        }),
      );

      if (sp.kind === 'market') {
        colliders.push(
          createBoxCollider({
            id: `${sp.id}_crates_col`,
            cx: sp.x - 1.15,
            cz: sp.z + 1.38,
            halfW: 1.45,
            halfD: 0.56,
            minY: villageY + 0.24,
            maxY: villageY + 1.35,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_right_rack_col`,
            cx: sp.x + 2.35,
            cz: sp.z + 0.58,
            halfW: 0.52,
            halfD: 0.98,
            minY: villageY + 0.24,
            maxY: villageY + 1.35,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_counter_col`,
            cx: sp.x + 0.85,
            cz: sp.z - 0.95,
            halfW: 0.86,
            halfD: 0.34,
            minY: villageY + 0.24,
            maxY: villageY + 1.45,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_back_shelf_col`,
            cx: sp.x - 0.35,
            cz: sp.z - 2.06,
            halfW: 2.25,
            halfD: 0.26,
            minY: villageY + 0.24,
            maxY: villageY + 2.4,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_post_l_col`,
            cx: sp.x - 2.94,
            cz: sp.z + 2.02,
            halfW: 0.16,
            halfD: 0.16,
            minY: villageY + 0.24,
            maxY: villageY + 2.6,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_post_r_col`,
            cx: sp.x + 2.94,
            cz: sp.z + 2.02,
            halfW: 0.16,
            halfD: 0.16,
            minY: villageY + 0.24,
            maxY: villageY + 2.6,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
      } else if (sp.kind === 'clothing') {
        colliders.push(
          createCylinderCollider({
            id: `${sp.id}_barrel_col`,
            cx: sp.x - 2.78,
            cz: sp.z + 2.02,
            radius: 0.36,
            minY: villageY + 0.24,
            maxY: villageY + 1.35,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_counter_col`,
            cx: sp.x - 0.25,
            cz: sp.z + 0.72,
            halfW: 1.00,
            halfD: 0.38,
            minY: villageY + 0.24,
            maxY: villageY + 1.35,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_chest_col`,
            cx: sp.x + 1.75,
            cz: sp.z + 1.95,
            halfW: 0.52,
            halfD: 0.34,
            minY: villageY + 0.24,
            maxY: villageY + 1.15,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_rail_col`,
            cx: sp.x + 2.68,
            cz: sp.z - 0.68,
            halfW: 0.34,
            halfD: 1.08,
            minY: villageY + 0.24,
            maxY: villageY + 2.1,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_back_rack_col`,
            cx: sp.x - 1.35,
            cz: sp.z - 2.10,
            halfW: 1.36,
            halfD: 0.28,
            minY: villageY + 0.24,
            maxY: villageY + 2.2,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createCylinderCollider({
            id: `${sp.id}_mannequin_a_col`,
            cx: sp.x - 2.18,
            cz: sp.z + 0.55,
            radius: 0.36,
            minY: villageY + 0.24,
            maxY: villageY + 1.85,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createCylinderCollider({
            id: `${sp.id}_mannequin_b_col`,
            cx: sp.x - 1.62,
            cz: sp.z - 0.35,
            radius: 0.36,
            minY: villageY + 0.24,
            maxY: villageY + 1.85,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createCylinderCollider({
            id: `${sp.id}_front_stand_col`,
            cx: sp.x + 2.48,
            cz: sp.z + 1.08,
            radius: 0.36,
            minY: villageY + 0.24,
            maxY: villageY + 1.85,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_post_l_col`,
            cx: sp.x - 2.94,
            cz: sp.z + 2.02,
            halfW: 0.16,
            halfD: 0.16,
            minY: villageY + 0.24,
            maxY: villageY + 2.6,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_post_r_col`,
            cx: sp.x + 2.94,
            cz: sp.z + 2.02,
            halfW: 0.16,
            halfD: 0.16,
            minY: villageY + 0.24,
            maxY: villageY + 2.6,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );

        const mirror = createBoutiqueStandingMirror({
          width: 0.56,
          height: 1.08,
          rugScale: 0.72,
          useReflector: true,
        });
        mirror.root.position.set(sp.x + 1.38, villageY + 0.24, sp.z - 1.96);
        mirror.root.rotation.y = -0.06;
        group.add(mirror.root);
        boutiqueMirrorUpdate = mirror.updateMirrorActive;

        colliders.push(
          createBoxCollider({
            id: `${sp.id}_boutique_mirror_col`,
            cx: sp.x + 1.38,
            cz: sp.z - 1.96,
            halfW: 0.34,
            halfD: 0.14,
            minY: villageY + 0.24,
            maxY: villageY + 1.38,
            rotY: -0.06,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );

        interactables.push({
          id: `${sp.id}_mirror_interact`,
          x: sp.x + 1.38,
          y: villageY + 0.24,
          z: sp.z - 1.32,
          radius: 1.65,
          consumed: false,
          prompt: {
            id: `${sp.id}_mirror_interact`,
            label: sp.label,
            sublabel: sp.sublabel,
            kind: 'shop_rack',
          },
          storyTitle: sp.storyTitle,
          storyText: sp.storyText,
          zoneName: 'Denizciler Çayırı',
        });
      } else {
        // blacksmith
        colliders.push(
          createBoxCollider({
            id: `${sp.id}_crates_col`,
            cx: sp.x - 1.72,
            cz: sp.z + 1.48,
            halfW: 0.90,
            halfD: 0.48,
            minY: villageY + 0.24,
            maxY: villageY + 1.35,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_anvil_col`,
            cx: sp.x + 0.35,
            cz: sp.z + 1.15,
            halfW: 0.80,
            halfD: 0.48,
            minY: villageY + 0.24,
            maxY: villageY + 1.35,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_forge_col`,
            cx: sp.x + 1.85,
            cz: sp.z - 1.45,
            halfW: 0.88,
            halfD: 0.68,
            minY: villageY + 0.24,
            maxY: villageY + 2.8,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_rack_col`,
            cx: sp.x + 2.55,
            cz: sp.z + 1.25,
            halfW: 0.32,
            halfD: 0.56,
            minY: villageY + 0.24,
            maxY: villageY + 1.5,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_shelf_col`,
            cx: sp.x - 1.15,
            cz: sp.z - 2.12,
            halfW: 1.35,
            halfD: 0.24,
            minY: villageY + 0.24,
            maxY: villageY + 2.2,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_post_l_col`,
            cx: sp.x - 2.92,
            cz: sp.z + 2.02,
            halfW: 0.16,
            halfD: 0.16,
            minY: villageY + 0.24,
            maxY: villageY + 2.6,
            walkableTop: false,
            cameraBlocking: false,
          }),
          createBoxCollider({
            id: `${sp.id}_post_r_col`,
            cx: sp.x + 2.92,
            cz: sp.z + 2.02,
            halfW: 0.16,
            halfD: 0.16,
            minY: villageY + 0.24,
            maxY: villageY + 2.6,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
      }

      interactables.push({
        id: sp.id,
        x: sp.x + (sp.kind === 'market' ? 0.95 : 0.0),
        y: villageY + 0.24,
        z: sp.z + 2.45,
        radius: 2.35,
        consumed: false,
        prompt: {
          id: sp.id,
          label: sp.label,
          sublabel: sp.sublabel,
          kind: sp.promptKind,
        },
        storyTitle: sp.storyTitle,
        storyText: sp.storyText,
        zoneName: 'Denizciler Çayırı',
      });
      return;
    }

    addSidewalkSlab(sp.x, sp.z + 0.3, 6.8, 6.0, 0.054);
    const shopMesh = createTownShopBuilding(sp.kind, textures);
    shopMesh.position.set(sp.x, villageY + 0.1, sp.z);
    shopMesh.rotation.y = sp.rotY;
    group.add(shopMesh);

    // Warm shop doorway & striped awning lantern light illuminating streets at night + shop roof drips
    const scos = Math.cos(sp.rotY);
    const ssin = Math.sin(sp.rotY);
    const shopToWorld = (lx: number, lz: number) => ({
      x: sp.x + lx * scos + lz * ssin,
      z: sp.z - lx * ssin + lz * scos,
    });
    const shopDoorLight = shopToWorld(-0.28, 3.15);
    const shopAwningLight = shopToWorld(1.65, 3.35);
    streetLightAnchors.push(
      {
        x: shopDoorLight.x,
        y: villageY + 2.55,
        z: shopDoorLight.z,
        groundY: meadowGroundHeightAt(shopDoorLight.x, shopDoorLight.z),
        radius: 4.8,
        intensity: 3.6,
        color: 0xffcf7a,
      },
      {
        x: shopAwningLight.x,
        y: villageY + 2.35,
        z: shopAwningLight.z,
        groundY: meadowGroundHeightAt(shopAwningLight.x, shopAwningLight.z),
        radius: 5.0,
        intensity: 3.8,
        color: 0xffd588,
      },
    );
    [
      [-2.35, 2.32],
      [2.55, 2.95],
    ].forEach(([ex, ez], eIdx) => {
      const dp = shopToWorld(ex, ez);
      const dgy = meadowGroundHeightAt(dp.x, dp.z);
      roofDrips.push({
        x: dp.x,
        z: dp.z,
        roofY: villageY + (eIdx === 0 ? 4.38 : 2.35),
        groundY: dgy,
      });
      puddles.push({
        x: dp.x,
        y: dgy,
        z: dp.z,
        rx: 0.44 + eIdx * 0.08,
        rz: 0.38 + eIdx * 0.06,
        rotY: (sIdx * 0.7 + eIdx) % Math.PI,
        phase: sIdx * 0.8 + eIdx * 1.4,
        isRoofDrip: true,
      });
    });

    const benchColId = `${sp.id}_bench_col`;
    colliders.push(
      createBoxCollider({
        id: `${sp.id}_col`,
        cx: sp.x,
        cz: sp.z,
        halfW: 2.58,
        halfD: 2.18,
        minY: villageY,
        maxY: villageY + 5.8,
        walkableTop: false,
        cameraBlocking: true,
      }),
      // Solid porch stone steps & wooden porch posts (doorX = -0.28)
      createBoxCollider({
        id: `${sp.id}_steps_col`,
        cx: sp.x - 0.28,
        cz: sp.z + 2.34,
        halfW: 0.78,
        halfD: 0.44,
        minY: villageY,
        maxY: villageY + 2.5,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Front-left rustic wooden bench beside door
      createBoxCollider({
        id: benchColId,
        cx: sp.x - 1.35,
        cz: sp.z + 2.48,
        halfW: 0.70,
        halfD: 0.24,
        minY: villageY + 0.05,
        maxY: villageY + 1.15,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Front-left rustic barrel
      createCylinderCollider({
        id: `${sp.id}_barrel_col`,
        cx: sp.x - 2.35,
        cz: sp.z + 2.38,
        radius: 0.34,
        minY: villageY + 0.05,
        maxY: villageY + 1.05,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Right-side shop display counter, stall posts & wares
      createBoxCollider({
        id: `${sp.id}_stall_col`,
        cx: sp.x + 1.62,
        cz: sp.z + 2.66,
        halfW: 1.08,
        halfD: 0.36,
        minY: villageY + 0.05,
        maxY: villageY + 2.35,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Front stall props (anvil / produce crate / chalkboard)
      createBoxCollider({
        id: `${sp.id}_goods_col`,
        cx: sp.x + 1.44,
        cz: sp.z + 3.22,
        halfW: 0.78,
        halfD: 0.24,
        minY: villageY + 0.05,
        maxY: villageY + 1.05,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );

    const shopBenchSpot: BenchSpot = {
      id: `meadow_shop_bench_${sIdx}`,
      x: sp.x - 1.35,
      y: villageY + 0.67,
      z: sp.z + 2.48,
      yaw: sp.rotY,
      isWideBench: false,
      colliderId: benchColId,
      occupiedBy: null,
      companionOccupiedBy: null,
      permissionGrantedBy: null,
    };

    interactables.push(
      {
        id: sp.id,
        x: sp.x + 0.35,
        y: villageY + 0.1,
        z: sp.z + 3.55,
        radius: 2.3,
        consumed: false,
        prompt: {
          id: sp.id,
          label: sp.label,
          sublabel: sp.sublabel,
          kind: sp.promptKind,
        },
        storyTitle: sp.storyTitle,
        storyText: sp.storyText,
        zoneName: 'Denizciler Çayırı',
      },
      {
        id: shopBenchSpot.id,
        x: sp.x - 1.45,
        y: villageY + 0.1,
        z: sp.z + 2.52,
        radius: 1.45,
        consumed: false,
        prompt: {
          id: shopBenchSpot.id,
          label: 'Banka Otur',
          sublabel: 'Dükkan önünde soluklan',
          kind: 'bench',
        },
        storyTitle: sp.label,
        storyText: 'Dükkanın önündeki ahşap bankta biraz dinlendin.',
        zoneName: 'Denizciler Çayırı',
        benchSpot: shopBenchSpot,
      },
    );
  });

  // Outdoor Covered Porch Seating at Liman Kafe (Oturup Kahve veya Çay Sipariş Et)
  const cafePorchX = -14 - 2.68;
  const cafePorchZ = 7.4 + 1.28;
  interactables.push({
    id: 'meadow_cafe_seat_0',
    x: cafePorchX,
    y: villageY + 0.10,
    z: cafePorchZ,
    radius: 1.95,
    consumed: false,
    prompt: {
      id: 'meadow_cafe_seat_0',
      label: 'Kafe Masasına Otur',
      sublabel: 'Sıcak kahve veya demli çay sipariş et',
      kind: 'bench',
    },
    storyTitle: 'Liman Kafe',
    storyText: 'Liman Kafe’nin ahşap sundurmasındaki masaya oturdun. Taze kahve veya demli çay sipariş edebilirsin!',
    zoneName: 'Denizciler Çayırı',
  });

  // 6. Two-Story Detached Houses across 5 Neighborhoods (5 Mahalle Boyunca 2 Katlı Müstakil Evler)
  const housePalettes = [
    { wallHex: 0xf7ecd8, roofHex: 0xb8533c, trimHex: 0x6b4423, accentHex: 0x2563eb },
    { wallHex: 0xeef2f6, roofHex: 0x334155, trimHex: 0x5c3a21, accentHex: 0x0d9488 },
    { wallHex: 0xfef3c7, roofHex: 0x9a3412, trimHex: 0x713f12, accentHex: 0xd97706 },
    { wallHex: 0xfde8ef, roofHex: 0x9d174d, trimHex: 0x6b4423, accentHex: 0xe11d48 },
    { wallHex: 0xe8f5ee, roofHex: 0x166534, trimHex: 0x5c3a21, accentHex: 0x0284c7 },
    { wallHex: 0xf3e8ff, roofHex: 0x5b21b6, trimHex: 0x6b4423, accentHex: 0x7c3aed },
  ];

  // Each tuple: [x, z, rotY, plotBounds] filling the green neighborhood blocks between sidewalks
  const houseCoords: [number, number, number, { leftSpan: number; rightSpan: number; frontZ: number; backZ: number }][] = [
    // Mahalle 1 (Coastal Front Blocks, z = 7.6)
    [-58, 7.6, 0, { leftSpan: 11.2, rightSpan: 6.0, frontZ: 2.95, backZ: -5.55 }],
    [-46, 7.6, 0, { leftSpan: 6.0, rightSpan: 4.35, frontZ: 2.95, backZ: -5.55 }],
    [-26, 7.6, 0, { leftSpan: 8.3, rightSpan: 6.2, frontZ: 2.95, backZ: -5.55 }],
    [26, 7.6, 0, { leftSpan: 5.0, rightSpan: 8.3, frontZ: 2.95, backZ: -5.55 }],
    [47, 7.6, 0, { leftSpan: 5.2, rightSpan: 6.0, frontZ: 2.95, backZ: -5.55 }],
    [59, 7.6, 0, { leftSpan: 6.0, rightSpan: 11.2, frontZ: 2.95, backZ: -5.55 }],
    // Mahalle 2 (z = -7.8)
    [-58, -7.8, 0, { leftSpan: 11.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [-46, -7.8, 0, { leftSpan: 6.0, rightSpan: 4.35, frontZ: 2.75, backZ: -8.15 }],
    [-26, -7.8, 0, { leftSpan: 8.3, rightSpan: 4.3, frontZ: 2.75, backZ: -8.15 }],
    [26, -7.8, 0, { leftSpan: 4.3, rightSpan: 8.3, frontZ: 2.75, backZ: -8.15 }],
    [47, -7.8, 0, { leftSpan: 5.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [59, -7.8, 0, { leftSpan: 6.0, rightSpan: 11.2, frontZ: 2.75, backZ: -8.15 }],
    // Mahalle 3 (z = -25.8)
    [-58, -25.8, 0, { leftSpan: 11.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [-46, -25.8, 0, { leftSpan: 6.0, rightSpan: 4.35, frontZ: 2.75, backZ: -8.15 }],
    [-26, -25.8, 0, { leftSpan: 8.3, rightSpan: 6.6, frontZ: 2.75, backZ: -8.15 }],
    [26, -25.8, 0, { leftSpan: 6.6, rightSpan: 8.3, frontZ: 2.75, backZ: -8.15 }],
    [49, -25.8, 0, { leftSpan: 7.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [61, -25.8, 0, { leftSpan: 6.0, rightSpan: 9.2, frontZ: 2.75, backZ: -8.15 }],
    // Mahalle 4 (z = -43.8)
    [-58, -43.8, 0, { leftSpan: 11.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [-46, -43.8, 0, { leftSpan: 6.0, rightSpan: 4.35, frontZ: 2.75, backZ: -8.15 }],
    [-22, -43.8, 0, { leftSpan: 12.3, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [-10, -43.8, 0, { leftSpan: 6.0, rightSpan: 6.3, frontZ: 2.75, backZ: -8.15 }],
    [12, -43.8, 0, { leftSpan: 8.3, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [24, -43.8, 0, { leftSpan: 6.0, rightSpan: 10.3, frontZ: 2.75, backZ: -8.15 }],
    [50, -43.8, 0, { leftSpan: 8.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [62, -43.8, 0, { leftSpan: 6.0, rightSpan: 8.2, frontZ: 2.75, backZ: -8.15 }],
    // Mahalle 5 (Highland Foothill Neighborhood, z = -61.8)
    [-58, -61.8, 0, { leftSpan: 11.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [-46, -61.8, 0, { leftSpan: 6.0, rightSpan: 4.35, frontZ: 2.75, backZ: -8.15 }],
    [-22, -61.8, 0, { leftSpan: 12.3, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [-10, -61.8, 0, { leftSpan: 6.0, rightSpan: 6.3, frontZ: 2.75, backZ: -8.15 }],
    [12, -61.8, 0, { leftSpan: 8.3, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [24, -61.8, 0, { leftSpan: 6.0, rightSpan: 10.3, frontZ: 2.75, backZ: -8.15 }],
    [50, -61.8, 0, { leftSpan: 8.2, rightSpan: 6.0, frontZ: 2.75, backZ: -8.15 }],
    [62, -61.8, 0, { leftSpan: 6.0, rightSpan: 8.2, frontZ: 2.75, backZ: -8.15 }],
  ];

  const gardenAssets = createHouseGardenAssets();
  const housePrototypes = housePalettes.map((pal) => createTwoStoryHouse(pal, textures));
  const houseSidewalkBenches: {
    idx: number;
    hx: number;
    hz: number;
    rotY: number;
    doorPos: { x: number; z: number };
    gatePos: { x: number; z: number };
    benchSpot: BenchSpot;
  }[] = [];
  houseCoords.forEach(([hx, hz, rotY, plotBounds], idx) => {
    addSidewalkSlab(hx, hz + 0.25, 6.2, 5.4, 0.054);
    const house = housePrototypes[idx % housePrototypes.length].clone();
    house.position.set(hx, villageY + 0.1, hz);
    house.rotation.y = rotY;
    group.add(house);
    placeDetachedHouseGarden(group, colliders, gardenAssets, idx, hx, hz, rotY, villageY, plotBounds);

    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx: number, lz: number) => ({
      x: hx + lx * cosR + lz * sinR,
      z: hz - lx * sinR + lz * cosR,
    });

    // Warm porch & window illumination anchor on every meadow house
    const porchLightPos = toWorld(0.38, 2.55);
    streetLightAnchors.push({
      x: porchLightPos.x,
      y: villageY + 2.45,
      z: porchLightPos.z,
      groundY: meadowGroundHeightAt(porchLightPos.x, porchLightPos.z),
      radius: 3.4,
      intensity: 2.35,
      color: 0xffcb77,
    });

    // Roof eave rain drips & small splash puddles directly beneath house eaves
    [
      [-2.35, 2.25],
      [2.35, 2.25],
    ].forEach(([ex, ez], eIdx) => {
      const dp = toWorld(ex, ez);
      const dgy = meadowGroundHeightAt(dp.x, dp.z);
      roofDrips.push({
        x: dp.x,
        z: dp.z,
        roofY: villageY + 4.42,
        groundY: dgy,
      });
      puddles.push({
        x: dp.x,
        y: dgy,
        z: dp.z,
        rx: 0.42 + ((idx + eIdx) % 2) * 0.08,
        rz: 0.36 + ((idx + eIdx) % 3) * 0.06,
        rotY: (idx * 0.6 + eIdx) % Math.PI,
        phase: idx * 0.7 + eIdx * 1.5,
        isRoofDrip: true,
      });
    });

    const frontWallZ = plotBounds?.frontZ ?? 2.75;
    const stepPos = toWorld(0.38, 2.34);
    const benchPos = toWorld(-1.85, frontWallZ + 0.62);
    const benchGroundY = meadowGroundHeightAt(benchPos.x, benchPos.z);
    const propPos = toWorld(1.68, 2.26);
    const leanPos = toWorld(2.78, -0.96);
    const benchColId = `meadow_house_bench_col_${idx}`;

    const sidewalkBench = createWoodenBench(textures);
    sidewalkBench.scale.set(0.96, 0.74, 0.74);
    sidewalkBench.position.set(benchPos.x, benchGroundY, benchPos.z);
    sidewalkBench.rotation.y = rotY;
    group.add(sidewalkBench);

    colliders.push(
      createBoxCollider({
        id: `meadow_house_${idx}`,
        cx: hx,
        cz: hz,
        halfW: 2.55,
        halfD: 2.15,
        minY: villageY,
        maxY: villageY + 6.4,
        rotY,
        walkableTop: false,
        cameraBlocking: true,
      }),
      // Solid stone porch steps & porch posts (doorX = 0.38) so character collides cleanly
      createBoxCollider({
        id: `meadow_house_steps_${idx}`,
        cx: stepPos.x,
        cz: stepPos.z,
        halfW: 0.78,
        halfD: 0.44,
        minY: villageY,
        maxY: villageY + 2.4,
        rotY,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Solid front-left wooden bench collider positioned cleanly on the sidewalk outside the garden wall
      createBoxCollider({
        id: benchColId,
        cx: benchPos.x,
        cz: benchPos.z,
        halfW: 0.74,
        halfD: 0.28,
        minY: benchGroundY,
        maxY: benchGroundY + 1.0,
        rotY,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Solid front-right rustic barrel & crate
      createBoxCollider({
        id: `meadow_house_props_${idx}`,
        cx: propPos.x,
        cz: propPos.z,
        halfW: 0.56,
        halfD: 0.34,
        minY: villageY + 0.05,
        maxY: villageY + 1.15,
        rotY,
        walkableTop: false,
        cameraBlocking: false,
      }),
      // Right-side lean-to post & barrel
      createBoxCollider({
        id: `meadow_house_leanto_${idx}`,
        cx: leanPos.x,
        cz: leanPos.z,
        halfW: 0.34,
        halfD: 0.68,
        minY: villageY + 0.05,
        maxY: villageY + 2.0,
        rotY,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );

    const benchSpot: BenchSpot = {
      id: `meadow_house_bench_${idx}`,
      x: benchPos.x,
      y: benchGroundY + 0.44,
      z: benchPos.z,
      yaw: rotY,
      isWideBench: true,
      colliderId: benchColId,
      occupiedBy: null,
      companionOccupiedBy: null,
      permissionGrantedBy: null,
    };

    houseSidewalkBenches.push({
      idx,
      hx,
      hz,
      rotY,
      doorPos: toWorld(0.38, 2.25),
      gatePos: toWorld(0.38, frontWallZ + 0.55),
      benchSpot,
    });

    interactables.push({
      id: benchSpot.id,
      x: benchPos.x,
      y: benchGroundY,
      z: benchPos.z,
      radius: 1.85,
      consumed: false,
      prompt: {
        id: benchSpot.id,
        label: 'Banka Otur',
        sublabel: 'Kaldırımda soluklan',
        kind: 'bench',
      },
      storyTitle: 'Kaldırım Bankı',
      storyText: 'Denizciler Çayırı kaldırımındaki ahşap bankta biraz dinlendin.',
      zoneName: 'Denizciler Çayırı',
      benchSpot,
    });
  });

  // 7. Acacia Trees along Coastal Promenade & Town Sidewalks (Excluding mountain slopes!)
  const acaciaCoords: [number, number, number][] = [];
  // Coastal promenade acacia row
  [-68, -52, -33, -20, -6, 6, 20, 33, 52, 68].forEach((ax) => {
    acaciaCoords.push([ax, 11.4, 1.05]);
  });
  // Town neighborhood sidewalks only (avoid northern mountain row -73.5 & sloped highlands)
  [-1.5, -19.5, -37.5, -55.5].forEach((sz, rIdx) => {
    [-66, -34, -6, 6, 34, 66].forEach((ax, cIdx) => {
      acaciaCoords.push([ax, sz + (cIdx % 2 === 0 ? 2.75 : -2.75), 0.94 + ((rIdx + cIdx) % 3) * 0.08]);
    });
  });

  const acaciaPrototype = createAcaciaTree(1, textures);
  acaciaCoords.forEach(([ax, az, scale], idx) => {
    if (az < -64 || Math.abs(ax) > 74 || sailorMeadowTerrainHeight(ax, az) > 1.42) return;
    const ay = meadowGroundHeightAt(ax, az);
    const tree = acaciaPrototype.clone();
    tree.position.set(ax, ay, az);
    tree.rotation.y = idx * 0.85;
    tree.scale.setScalar(scale);
    group.add(tree);

    // Rain drips falling from acacia canopy & under-tree splash puddle
    const treeRot = idx * 0.85;
    const canopyY = ay + 2.48 * scale;
    const canopyRad = 1.42 * scale;
    [0.4, 2.8].forEach((aOff, dIdx) => {
      const a = treeRot + aOff;
      const dx = ax + Math.sin(a) * canopyRad;
      const dz = az + Math.cos(a) * canopyRad;
      const dgy = meadowGroundHeightAt(dx, dz);
      roofDrips.push({ x: dx, z: dz, roofY: canopyY, groundY: dgy, isTree: true });
      if (dIdx === 0) {
        puddles.push({
          x: dx * 0.55 + ax * 0.45,
          y: dgy + 0.005,
          z: dz * 0.55 + az * 0.45,
          rx: 0.60 * scale,
          rz: 0.50 * scale,
          rotY: (idx * 0.68) % Math.PI,
          phase: idx * 1.25,
          isRoofDrip: true,
        });
      }
    });

    colliders.push(
      createCylinderCollider({
        id: `meadow_acacia_${idx}`,
        cx: ax,
        cz: az,
        radius: 0.34 * scale,
        minY: ay,
        maxY: ay + 3.4 * scale,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // 7b. Lush Apple Trees (Elma Ağacı) beside the Greengrocer (Manav), Town Greens & Mountain Trail Entrance
  const summitOrchardAppleCoords: [number, number, number][] = [
    [SUMMIT_HOUSE_POS.x - 10.4, SUMMIT_HOUSE_POS.z + 6.6, 1.06],
    [SUMMIT_HOUSE_POS.x + 11.2, SUMMIT_HOUSE_POS.z + 7.2, 1.02],
  ];
  const townAppleCoords: [number, number, number][] = [
    [20.2, -7.2, 1.04],
    [-20.2, -7.2, 1.0],
    [-8.6, -67.5, 1.08],
    [8.6, -67.5, 1.06],
    ...summitOrchardAppleCoords,
  ];
  interface MeadowChoppableTree {
    id: string;
    x: number;
    y: number;
    z: number;
    ry: number;
    sc: number;
    mesh?: THREE.Group;
    instMeshes?: THREE.InstancedMesh[];
    instIndex?: number;
    stump: THREE.Group | null;
    shakeTimer: number;
    cutUntil: number;
  }
  const meadowChoppableTrees: MeadowChoppableTree[] = [];
  const chopTempObj = new THREE.Object3D();
  let meadowLastElapsed = 0;

  const applePrototype = createAppleTree(1, textures);
  townAppleCoords.forEach(([ax, az, scale], idx) => {
    const ay = meadowGroundHeightAt(ax, az);
    const tree = applePrototype.clone();
    tree.position.set(ax, ay, az);
    tree.rotation.y = idx * 1.15;
    tree.scale.setScalar(scale);
    group.add(tree);

    meadowChoppableTrees.push({
      id: `meadow_apple_${idx}`,
      x: ax,
      y: ay,
      z: az,
      ry: idx * 1.15,
      sc: scale,
      mesh: tree,
      stump: null,
      shakeTimer: 0,
      cutUntil: 0,
    });

    const canopyY = ay + 2.45 * scale;
    const canopyRad = 1.35 * scale;
    [0.6, 3.3].forEach((aOff, dIdx) => {
      const a = idx * 1.15 + aOff;
      const dx = ax + Math.sin(a) * canopyRad;
      const dz = az + Math.cos(a) * canopyRad;
      const dgy = meadowGroundHeightAt(dx, dz);
      roofDrips.push({ x: dx, z: dz, roofY: canopyY, groundY: dgy, isTree: true });
      if (dIdx === 0) {
        puddles.push({
          x: dx * 0.55 + ax * 0.45,
          y: dgy + 0.005,
          z: dz * 0.55 + az * 0.45,
          rx: 0.58 * scale,
          rz: 0.48 * scale,
          rotY: (idx * 0.72) % Math.PI,
          phase: 0.8 + idx * 1.1,
          isRoofDrip: true,
        });
      }
    });

    colliders.push(
      createCylinderCollider({
        id: `meadow_town_apple_${idx}`,
        cx: ax,
        cz: az,
        radius: 0.38 * scale,
        minY: ay,
        maxY: ay + 3.6 * scale,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // 8. Street Lamps along Coastal Promenade & Neighborhood Sidewalks (excluding mountain slopes!)
  const lampCoords: [number, number, number][] = [];
  [-74, -56, -38, -22, -8, 8, 22, 38, 56, 74].forEach((lx) => {
    lampCoords.push([lx, 17.5, Math.PI]);
  });
  [-1.5, -19.5, -37.5, -55.5].forEach((sz) => {
    [-60, -28, 0, 28, 60].forEach((lx) => {
      lampCoords.push([lx + 3.4, sz - 2.75, 0]);
    });
  });

  const streetLampPrototype = createStreetLamp();
  lampCoords.forEach(([lx, lz, rotY], idx) => {
    if (lz < -64 || (lz < 15 && Math.abs(lx) > 74) || sailorMeadowTerrainHeight(lx, lz) > 1.44) {
      return;
    }
    const ly = meadowGroundHeightAt(lx, lz);
    const lamp = streetLampPrototype.clone();
    lamp.position.set(lx, ly, lz);
    lamp.rotation.y = rotY;
    group.add(lamp);

    const hx = lx + Math.sin(rotY) * 0.42;
    const hz = lz + Math.cos(rotY) * 0.42;
    const hgy = meadowGroundHeightAt(hx, hz);

    streetLightAnchors.push({
      x: hx,
      y: ly + 2.78,
      z: hz,
      groundY: hgy,
      radius: 3.9,
      intensity: 3.1,
      color: 0xffd180,
    });

    const sideX = Math.cos(rotY) * 0.09;
    const sideZ = -Math.sin(rotY) * 0.09;
    roofDrips.push(
      { x: hx + sideX, z: hz + sideZ, roofY: ly + 2.86, groundY: hgy },
      { x: hx - sideX, z: hz - sideZ, roofY: ly + 2.86, groundY: hgy },
    );
    puddles.push({
      x: hx,
      y: hgy + 0.012,
      z: hz,
      rx: 0.54,
      rz: 0.46,
      rotY: rotY + 0.25,
      phase: 9.8 + idx * 0.91,
      isRoofDrip: true,
    });

    colliders.push(
      createCylinderCollider({
        id: `meadow_lamp_${idx}`,
        cx: lx,
        cz: lz,
        radius: 0.16,
        minY: ly,
        maxY: ly + 3.0,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // 8b. Storm Drain Sewer Grates (Kanalizasyon Mazgalları), Street Puddles & Gutter Runoff Streams
  const stormDrainPrototype = createStormDrainGrate();
  const drainCoords: { x: number; z: number; rotY: number; px: number; pz: number }[] = [
    // Coastal promenade roadside gutters
    { x: -32, z: 16.45, rotY: 0, px: -36.5, pz: 14.3 },
    { x: -12, z: 16.45, rotY: 0, px: -16.8, pz: 14.5 },
    { x: 12, z: 16.45, rotY: 0, px: 16.5, pz: 14.4 },
    { x: 32, z: 16.45, rotY: 0, px: 36.8, pz: 14.6 },
    // Mahalle 1 street (z = -1.5)
    { x: -48, z: 0.18, rotY: 0, px: -52.5, pz: -1.4 },
    { x: -18, z: -3.18, rotY: 0, px: -22.2, pz: -1.6 },
    { x: 18, z: 0.18, rotY: 0, px: 22.8, pz: -1.3 },
    { x: 48, z: -3.18, rotY: 0, px: 53.0, pz: -1.6 },
    // Mahalle 2 street (z = -19.5)
    { x: -46, z: -17.82, rotY: 0, px: -50.8, pz: -19.4 },
    { x: -14, z: -21.18, rotY: 0, px: -18.5, pz: -19.6 },
    { x: 14, z: -17.82, rotY: 0, px: 19.2, pz: -19.3 },
    { x: 46, z: -21.18, rotY: 0, px: 51.4, pz: -19.6 },
    // Mahalle 3 street (z = -37.5)
    { x: -32, z: -35.82, rotY: 0, px: -27.5, pz: -37.4 },
    { x: 32, z: -39.18, rotY: 0, px: 27.0, pz: -37.6 },
  ];

  drainCoords.forEach((dc) => {
    const roadY = 1.448;
    const grate = stormDrainPrototype.clone();
    grate.position.set(dc.x, roadY, dc.z);
    grate.rotation.y = dc.rotY;
    group.add(grate);

    drainSwirls.push({ x: dc.x, y: roadY + 0.014, z: dc.z, radius: 0.24 });

    // Street puddle feeding into this storm drain via gutter stream
    puddles.push({
      x: dc.px,
      y: roadY + 0.004,
      z: dc.pz,
      rx: 1.05,
      rz: 0.78,
      rotY: (dc.x * 0.13) % Math.PI,
      phase: Math.abs(dc.x * 0.27),
    });

    const pts: WaterFlowPathPoint[] = [];
    const steps = 24;
    const dx = dc.x - dc.px;
    const dz = dc.z - dc.pz;
    const len = Math.hypot(dx, dz) || 1;
    const perpX = -dz / len;
    const perpZ = dx / len;
    const snakeAmp = 0.44;
    const snakeCycles = 3.8;
    const phase = dc.x * 0.19 + dc.z * 0.13;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const env = Math.sin(t * Math.PI);
      const snakeOff = Math.sin(t * Math.PI * snakeCycles + phase) * snakeAmp * env;
      const fx = THREE.MathUtils.lerp(dc.px, dc.x, t) + perpX * snakeOff;
      const fz = THREE.MathUtils.lerp(dc.pz, dc.z, t) + perpZ * snakeOff;
      pts.push({ x: fx, y: roadY + 0.004, z: fz });
    }
    meadowFlowStreams.push(pts);
  });

  // Winding rainwater streams coursing down the south sandy beach directly into the harbor sea
  [-24, -10.5, 10.5, 24].forEach((bx, bIdx) => {
    const pts: WaterFlowPathPoint[] = [];
    const steps = 22;
    const phase = bIdx * 1.65;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const env = Math.sin(t * Math.PI);
      const px = bx + Math.sin(t * Math.PI * 3.2 + phase) * 0.62 * env;
      const pz = THREE.MathUtils.lerp(17.8, 25.8, t);
      const py = Math.max(-0.34, sailorMeadowTerrainHeight(px, pz));
      pts.push({ x: px, y: py, z: pz });
    }
    meadowFlowStreams.push(pts);
  });

  // Additional central harbor plaza & avenue puddles
  [
    [-4.5, 13.8, 1.12, 0.84],
    [4.2, 15.2, 1.04, 0.76],
    [0.0, -8.5, 0.96, 0.72],
    [-38.0, -10.5, 0.94, 0.74],
    [38.0, -10.5, 0.98, 0.72],
    [0.0, -28.0, 1.02, 0.78],
  ].forEach(([px, pz, rx, rz], idx) => {
    puddles.push({
      x: px,
      y: meadowGroundHeightAt(px, pz) + 0.006,
      z: pz,
      rx,
      rz,
      rotY: idx * 0.62,
      phase: idx * 1.35,
    });
  });

  // 9. Coastal Benches & Seashells along the Sandy Shore
  const benchCoords: [number, number, number][] = [
    [-28, 17.5, 0],
    [-12, 17.5, 0],
    [12, 17.5, 0],
    [28, 17.5, 0],
    [48, 17.5, 0],
  ];
  benchCoords.forEach(([bx, bz, rotY], idx) => {
    const by = meadowGroundHeightAt(bx, bz);
    const bench = createWoodenBench(textures);
    bench.position.set(bx, by, bz);
    bench.rotation.y = rotY;
    group.add(bench);
    colliders.push(
      createBoxCollider({
        id: `meadow_bench_${idx}`,
        cx: bx,
        cz: bz,
        halfW: 0.92,
        halfD: 0.34,
        minY: by,
        maxY: by + 0.65,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
    interactables.push({
      id: `meadow_bench_${idx}`,
      x: bx,
      y: by,
      z: bz,
      radius: 1.9,
      consumed: false,
      prompt: {
        id: `meadow_bench_${idx}`,
        label: 'Bankta Dinlen',
        sublabel: 'Limanı ve gemileri izle',
        kind: 'bench',
      },
      storyTitle: 'Sahil Bankı',
      storyText: 'Denizciler Çayırı’nın uzun iskelesini ve limana yanaşan gemileri huzurla izliyorsun.',
      zoneName: 'Denizciler Çayırı',
    });
  });

  // Collectible Seashells in side-by-side clusters of 5-6 across the sandy bay and woodland clearings
  const meadowShellPalette = [0xfecdd3, 0xfde68a, 0xa5f3fc, 0xfbcfe8, 0xfed7aa, 0x99f6e4];
  const makeMeadowShellCluster = (cx: number, cz: number, count: number, seed: number): [number, number, number][] => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const a = seed + (i / count) * Math.PI * 2 + (i % 2) * 0.28;
      const r = i === 0 ? 0 : 0.72 + (i % 3) * 0.28;
      out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, meadowShellPalette[(seed + i) % meadowShellPalette.length]]);
    }
    return out;
  };
  const shellCoords: [number, number, number][] = [
    // Sandy beach shoreline clusters (5-6 side-by-side)
    ...makeMeadowShellCluster(-58, 21.0, 6, 0),
    ...makeMeadowShellCluster(-26, 21.2, 6, 1),
    ...makeMeadowShellCluster(22, 21.1, 6, 2),
    ...makeMeadowShellCluster(54, 20.9, 6, 3),
    // Forest / highland trail clearing clusters (5-6 side-by-side)
    ...makeMeadowShellCluster(-24, -84, 5, 4),
    ...makeMeadowShellCluster(26, -86, 5, 5),
    ...makeMeadowShellCluster(-14, -126, 6, 1),
    ...makeMeadowShellCluster(18, -158, 5, 2),
    ...makeMeadowShellCluster(SUMMIT_YARD_CENTER.x - 10, SUMMIT_YARD_CENTER.z + 11, 5, 3),
  ];
  shellCoords.forEach(([sx, sz, tint], idx) => {
    const sy = sailorMeadowTerrainHeight(sx, sz) + 0.05;
    const shell = createSeashellModel(tint);
    shell.position.set(sx, sy, sz);
    shell.rotation.y = idx * 1.1;
    group.add(shell);
    interactables.push({
      id: `meadow_shell_${idx}`,
      x: sx,
      y: sy,
      z: sz,
      radius: 1.75,
      consumed: false,
      visual: shell,
      prompt: {
        id: `meadow_shell_${idx}`,
        label: 'Deniz Kabuğu Topla',
        sublabel: 'Kıyafet dükkanında kullanılır',
        kind: 'seashell',
      },
      storyTitle: 'Deniz Kabuğu',
      storyText: 'Denizciler Çayırı kumsalından ışıl ışıl bir deniz kabuğu topladın!',
      zoneName: 'Denizciler Çayırı',
    });
  });

  // 10. Highland Foothill Shrubs, Granite Mountain Boulders, Grass Tufts & Wildflowers
  const highlandBushes: [number, number, number, number][] = [
    [-70, -79, 1.35, 0x3b8a57],
    [-44, -81, 1.25, 0x459a62],
    [-18, -80, 1.3, 0x2f7649],
    [18, -82, 1.4, 0x3b8a57],
    [46, -80, 1.25, 0x459a62],
    [72, -83, 1.35, 0x2f7649],
    [-82, -16, 1.3, 0x3b8a57],
    [82, -22, 1.35, 0x459a62],
    [-84, -48, 1.45, 0x2f7649],
    [84, -52, 1.4, 0x3b8a57],
  ];
  highlandBushes.forEach(([bx, bz, sc, tint], idx) => {
    const by = sailorMeadowTerrainHeight(bx, bz) - 0.06;
    const bush = createCoastalBush(sc, tint, idx % 2 === 0, textures.bushFoliage);
    bush.position.set(bx, by, bz);
    bush.rotation.y = idx * 0.9;
    group.add(bush);
  });

  // Small scattered natural woodland boulders well away from road & house
  const rockCount = 28;
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    bumpMap: textures.rockSurface,
    bumpScale: 0.06,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  let placedRocks = 0;
  for (let i = 0; i < 180 && placedRocks < rockCount; i++) {
    const rx = Math.sin(i * 1.93 + 0.4) * 124;
    const rz = -92 - ((i * 17.3) % 200);
    if (getMeadowMountainRoadInfo(rx, rz).dist < 7.2) continue;
    if (Math.hypot(rx - SUMMIT_YARD_CENTER.x, rz - SUMMIT_YARD_CENTER.z) < 17.0) continue;
    const ry = sailorMeadowTerrainHeight(rx, rz);
    if (ry < 1.2) continue;
    const sc = 0.45 + (i % 4) * 0.16;
    dummy.position.set(rx, ry - 0.18, rz);
    dummy.rotation.set(i * 0.4, i * 1.1, i * 0.3);
    dummy.scale.set(sc * 1.2, sc * 0.7, sc * 1.1);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // 10b. Vast Highland Forest behind Denizciler Çayırı (Instanced Pine & Oak Woods across the Hills)
  const pineTreeSpots: { x: number; y: number; z: number; sc: number; ry: number }[] = [];
  const oakTreeSpots: { x: number; y: number; z: number; sc: number; ry: number }[] = [];
  let treeSeed = 4219;
  const nextRand = () => {
    treeSeed = (treeSeed * 1664525 + 1013904223) >>> 0;
    return treeSeed / 4294967296;
  };
  for (let i = 0; i < 1650 && pineTreeSpots.length + oakTreeSpots.length < 440; i++) {
    const tx = (nextRand() - 0.5) * 260;
    const tz = -80 - nextRand() * 224;
    if (getMeadowMountainRoadInfo(tx, tz).dist < 5.9) continue;
    if (Math.hypot(tx - SUMMIT_YARD_CENTER.x, tz - SUMMIT_YARD_CENTER.z) < 16.2) continue;
    const ty = sailorMeadowTerrainHeight(tx, tz);
    if (ty < 1.5 || ty > 50) continue;
    const sc = 0.85 + nextRand() * 0.65;
    const ry = nextRand() * Math.PI * 2;
    if (nextRand() < 0.62) {
      pineTreeSpots.push({ x: tx, y: ty, z: tz, sc, ry });
    } else {
      oakTreeSpots.push({ x: tx, y: ty, z: tz, sc, ry });
    }
  }
  // Framing oaks & pines near the summit repair yard without blocking path
  [
    [SUMMIT_HOUSE_POS.x - 14.5, SUMMIT_HOUSE_POS.z + 1.5, 1.25],
    [SUMMIT_HOUSE_POS.x + 14.5, SUMMIT_HOUSE_POS.z + 2.5, 1.18],
    [SUMMIT_HOUSE_POS.x - 10.5, SUMMIT_HOUSE_POS.z - 11.5, 1.3],
    [SUMMIT_HOUSE_POS.x + 11.0, SUMMIT_HOUSE_POS.z - 10.0, 1.22],
  ].forEach(([tx, tz, sc], idx) => {
    const ty = sailorMeadowTerrainHeight(tx, tz);
    if (idx % 2 === 0) oakTreeSpots.push({ x: tx, y: ty, z: tz, sc, ry: idx * 1.1 });
    else pineTreeSpots.push({ x: tx, y: ty, z: tz, sc, ry: idx * 1.1 });
  });

  const forestAssets = createInstancedForestTreeAssets(textures);

  if (pineTreeSpots.length > 0) {
    const pTrunks = new THREE.InstancedMesh(
      forestAssets.pine.trunkGeo,
      forestAssets.pine.trunkMat,
      pineTreeSpots.length,
    );
    const pNeedles = new THREE.InstancedMesh(
      forestAssets.pine.needleGeo,
      forestAssets.pine.needleMat,
      pineTreeSpots.length,
    );
    const pCores = forestAssets.pine.coreGeo.attributes.position
      ? new THREE.InstancedMesh(
          forestAssets.pine.coreGeo,
          forestAssets.pine.coreMat,
          pineTreeSpots.length,
        )
      : null;
    pTrunks.castShadow = true;
    if (pCores) pCores.castShadow = true;
    pNeedles.castShadow = true;
    pNeedles.receiveShadow = true;

    const pineInstList: THREE.InstancedMesh[] = pCores ? [pTrunks, pCores, pNeedles] : [pTrunks, pNeedles];
    const pTint = new THREE.Color();
    pineTreeSpots.forEach((pt, idx) => {
      dummy.position.set(pt.x, pt.y - 0.12, pt.z);
      dummy.rotation.set(0, pt.ry, 0);
      dummy.scale.setScalar(pt.sc);
      dummy.updateMatrix();
      pTrunks.setMatrixAt(idx, dummy.matrix);
      pCores?.setMatrixAt(idx, dummy.matrix);
      pNeedles.setMatrixAt(idx, dummy.matrix);
      pTint.setHSL(0.32 + (idx % 5) * 0.012, 0.24, 0.86 + (idx % 4) * 0.035);
      pCores?.setColorAt(idx, pTint);
      pNeedles.setColorAt(idx, pTint);

      meadowChoppableTrees.push({
        id: `meadow_pine_${idx}`,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        ry: pt.ry,
        sc: pt.sc,
        instMeshes: pineInstList,
        instIndex: idx,
        stump: null,
        shakeTimer: 0,
        cutUntil: 0,
      });

      colliders.push(
        createCylinderCollider({
          id: `meadow_pine_${idx}`,
          cx: pt.x,
          cz: pt.z,
          radius: 0.34 * pt.sc,
          minY: pt.y,
          maxY: pt.y + 4.2 * pt.sc,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      // Rain drips falling from pine canopy & small puddle on gentle/flat ground beneath
      const canopyY = pt.y + 2.65 * pt.sc;
      const canopyRad = 0.92 * pt.sc;
      [0.5, 3.1].forEach((aOff, dIdx) => {
        const a = pt.ry + aOff;
        const dx = pt.x + Math.sin(a) * canopyRad;
        const dz = pt.z + Math.cos(a) * canopyRad;
        const dgy = meadowGroundHeightAt(dx, dz);
        roofDrips.push({ x: dx, z: dz, roofY: canopyY, groundY: dgy, isTree: true });
        if (dIdx === 0) {
          const px = dx * 0.55 + pt.x * 0.45;
          const pz = dz * 0.55 + pt.z * 0.45;
          const py = meadowGroundHeightAt(px, pz);
          const slope =
            Math.abs(meadowGroundHeightAt(px + 0.5, pz) - py) +
            Math.abs(meadowGroundHeightAt(px, pz + 0.5) - py);
          if (slope <= 0.42) {
            puddles.push({
              x: px,
              y: py + 0.008,
              z: pz,
              rx: 0.52 * pt.sc,
              rz: 0.44 * pt.sc,
              rotY: (idx * 0.65) % Math.PI,
              phase: 0.4 + idx * 0.9,
              isRoofDrip: true,
            });
          }
        }
      });
    });
    const pineInsts = pCores ? [pTrunks, pCores, pNeedles] : [pTrunks, pNeedles];
    pineInsts.forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    });
  }

  if (oakTreeSpots.length > 0) {
    const oTrunks = new THREE.InstancedMesh(
      forestAssets.apple.trunkGeo,
      forestAssets.apple.trunkMat,
      oakTreeSpots.length,
    );
    const oCores = forestAssets.apple.coreGeo.attributes.position
      ? new THREE.InstancedMesh(
          forestAssets.apple.coreGeo,
          forestAssets.apple.coreMat,
          oakTreeSpots.length,
        )
      : null;
    const oLeaves = new THREE.InstancedMesh(
      forestAssets.apple.leafGeo,
      forestAssets.apple.leafMat,
      oakTreeSpots.length,
    );
    const oApples = new THREE.InstancedMesh(
      forestAssets.apple.appleGeo,
      forestAssets.apple.appleMat,
      oakTreeSpots.length,
    );
    oTrunks.castShadow = true;
    if (oCores) oCores.castShadow = true;
    oLeaves.castShadow = true;
    oLeaves.receiveShadow = true;
    oApples.castShadow = true;

    const oakInstList: THREE.InstancedMesh[] = oCores ? [oTrunks, oCores, oLeaves, oApples] : [oTrunks, oLeaves, oApples];
    const oTint = new THREE.Color();
    oakTreeSpots.forEach((ot, idx) => {
      dummy.position.set(ot.x, ot.y - 0.12, ot.z);
      dummy.rotation.set(0, ot.ry, 0);
      dummy.scale.setScalar(ot.sc);
      dummy.updateMatrix();
      oTrunks.setMatrixAt(idx, dummy.matrix);
      oCores?.setMatrixAt(idx, dummy.matrix);
      oLeaves.setMatrixAt(idx, dummy.matrix);
      oApples.setMatrixAt(idx, dummy.matrix);
      oTint.setHSL(0.28 + (idx % 6) * 0.014, 0.22, 0.88 + (idx % 4) * 0.03);
      oCores?.setColorAt(idx, oTint);
      oLeaves.setColorAt(idx, oTint);

      meadowChoppableTrees.push({
        id: `meadow_oak_${idx}`,
        x: ot.x,
        y: ot.y,
        z: ot.z,
        ry: ot.ry,
        sc: ot.sc,
        instMeshes: oakInstList,
        instIndex: idx,
        stump: null,
        shakeTimer: 0,
        cutUntil: 0,
      });

      colliders.push(
        createCylinderCollider({
          id: `meadow_oak_${idx}`,
          cx: ot.x,
          cz: ot.z,
          radius: 0.36 * ot.sc,
          minY: ot.y,
          maxY: ot.y + 4.0 * ot.sc,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      // Rain drips falling from apple tree canopy & small puddle on gentle/flat ground beneath
      const canopyY = ot.y + 2.45 * ot.sc;
      const canopyRad = 1.25 * ot.sc;
      [0.6, 3.3].forEach((aOff, dIdx) => {
        const a = ot.ry + aOff;
        const dx = ot.x + Math.sin(a) * canopyRad;
        const dz = ot.z + Math.cos(a) * canopyRad;
        const dgy = meadowGroundHeightAt(dx, dz);
        roofDrips.push({ x: dx, z: dz, roofY: canopyY, groundY: dgy, isTree: true });
        if (dIdx === 0) {
          const px = dx * 0.55 + ot.x * 0.45;
          const pz = dz * 0.55 + ot.z * 0.45;
          const py = meadowGroundHeightAt(px, pz);
          const slope =
            Math.abs(meadowGroundHeightAt(px + 0.5, pz) - py) +
            Math.abs(meadowGroundHeightAt(px, pz + 0.5) - py);
          if (slope <= 0.42) {
            puddles.push({
              x: px,
              y: py + 0.008,
              z: pz,
              rx: 0.58 * ot.sc,
              rz: 0.48 * ot.sc,
              rotY: (idx * 0.72) % Math.PI,
              phase: 0.7 + idx * 1.1,
              isRoofDrip: true,
            });
          }
        }
      });
    });
    const appleInsts = oCores ? [oTrunks, oCores, oLeaves, oApples] : [oTrunks, oLeaves, oApples];
    appleInsts.forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    });
  }

  // 10c. Grounded Under-Repair Cottage, Stone Water Well & Canvas-Draped Flying Boat at the Summit
  const repairHouse = createUnderRepairHouse(textures);
  repairHouse.group.position.set(SUMMIT_HOUSE_POS.x, SUMMIT_HOUSE_POS.y, SUMMIT_HOUSE_POS.z);
  group.add(repairHouse.group);
  placeSummitHouseGarden(group, colliders, gardenAssets, SUMMIT_HOUSE_POS, meadowGroundHeightAt);

  const WATER_WELL_POS = {
    x: SUMMIT_HOUSE_POS.x - 6.75,
    y: meadowGroundHeightAt(SUMMIT_HOUSE_POS.x - 6.75, SUMMIT_HOUSE_POS.z + 3.15),
    z: SUMMIT_HOUSE_POS.z + 3.15,
  };
  const stoneWell = createStoneWaterWell(textures);
  stoneWell.group.position.set(WATER_WELL_POS.x, WATER_WELL_POS.y, WATER_WELL_POS.z);
  group.add(stoneWell.group);
  colliders.push(
    createCylinderCollider({
      id: 'meadow_mike_water_well',
      cx: WATER_WELL_POS.x,
      cz: WATER_WELL_POS.z,
      radius: 1.28,
      minY: WATER_WELL_POS.y,
      maxY: WATER_WELL_POS.y + 3.1,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );
  interactables.push({
    id: 'meadow_well_drink',
    x: WATER_WELL_POS.x,
    y: WATER_WELL_POS.y + 0.8,
    z: WATER_WELL_POS.z,
    radius: 2.65,
    consumed: false,
    prompt: {
      id: 'meadow_well_drink',
      label: 'Kuyudan Su İç',
      kind: 'well_drink',
    },
    storyTitle: '',
    storyText: '',
    zoneName: 'Denizciler Çayırı',
  });
  let wellDrawTimer = 0;
  const triggerWellBucketDraw = () => {
    wellDrawTimer = 2.6;
  };

  const TARP_BOAT_POS = {
    x: SUMMIT_HOUSE_POS.x + 8.65,
    y: meadowGroundHeightAt(SUMMIT_HOUSE_POS.x + 8.65, SUMMIT_HOUSE_POS.z + 1.85),
    z: SUMMIT_HOUSE_POS.z + 1.85,
  };
  const tarpBoat = createTarpCoveredBoat(textures);
  tarpBoat.group.position.set(TARP_BOAT_POS.x, TARP_BOAT_POS.y, TARP_BOAT_POS.z);
  tarpBoat.group.rotation.y = -0.34;
  group.add(tarpBoat.group);

  const AIRSHIP_HOME_YAW = -Math.PI * 0.5 - 0.34;
  const repairedAirship = createBeeFantasyAirship(textures);
  repairedAirship.group.position.set(TARP_BOAT_POS.x, TARP_BOAT_POS.y, TARP_BOAT_POS.z);
  repairedAirship.group.rotation.y = AIRSHIP_HOME_YAW;
  repairedAirship.group.visible = false;
  group.add(repairedAirship.group);

  colliders.push(
    createBoxCollider({
      id: 'meadow_mike_tarp_boat',
      cx: TARP_BOAT_POS.x,
      cz: TARP_BOAT_POS.z,
      halfW: 2.85,
      halfD: 1.28,
      minY: TARP_BOAT_POS.y,
      maxY: TARP_BOAT_POS.y + 2.2,
      walkableTop: false,
      steppable: false,
      cameraBlocking: false,
    }),
  );

  // Glowing ground ring marker guiding each interactive house-repair step
  const repairMarkerGroup = new THREE.Group();
  const rmRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.96, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  rmRing.rotation.x = -Math.PI / 2;
  const rmBeacon = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.48, 4),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  rmBeacon.rotation.x = Math.PI;
  rmBeacon.position.y = 1.65;
  repairMarkerGroup.add(rmRing, rmBeacon);
  repairMarkerGroup.visible = false;
  group.add(repairMarkerGroup);
  const setRepairMarkerPos = (pos: { x: number; y: number; z: number } | null) => {
    if (!pos) {
      repairMarkerGroup.visible = false;
      return;
    }
    repairMarkerGroup.visible = true;
    repairMarkerGroup.position.set(pos.x, pos.y + 0.06, pos.z);
  };

  const repairConstructionColliders: { collider: BoxCollider; height: number }[] = [];
  repairHouse.localColliders.forEach((col, cIdx) => {
    const worldX = SUMMIT_HOUSE_POS.x + col.cx;
    const worldZ = SUMMIT_HOUSE_POS.z + col.cz;
    const boxCol = createBoxCollider({
      id: `meadow_repair_house_col_${cIdx}`,
      cx: worldX,
      cz: worldZ,
      halfW: col.halfW,
      halfD: col.halfD,
      minY: SUMMIT_HOUSE_POS.y - 1.2,
      maxY: SUMMIT_HOUSE_POS.y + col.height,
      walkableTop: false,
      steppable: false,
      cameraBlocking: col.height >= 2.0,
    });
    colliders.push(boxCol);
    if (col.constructionOnly) {
      repairConstructionColliders.push({ collider: boxCol, height: col.height });
    }
  });
  [
    [-2.4, 3.9, 4.9],
    [2.6, 3.9, 4.8],
    [-4.1, 0.8, 4.6],
    [4.4, -0.5, 4.6],
  ].forEach(([dx, dz, roofOffY]) => {
    const wx = SUMMIT_HOUSE_POS.x + dx;
    const wz = SUMMIT_HOUSE_POS.z + dz;
    const gy = meadowGroundHeightAt(wx, wz);
    roofDrips.push({ x: wx, z: wz, roofY: SUMMIT_HOUSE_POS.y + roofOffY, groundY: gy });
    puddles.push({
      x: wx,
      y: gy + 0.01,
      z: wz,
      rx: 0.72,
      rz: 0.56,
      rotY: 0.3,
      phase: Math.abs(wx * 0.2),
      isRoofDrip: true,
    });
  });
  [
    [-3.2, 6.8, 1.15, 0.85],
    [5.8, 5.2, 0.95, 0.72],
    [-0.5, 9.8, 1.05, 0.78],
  ].forEach(([dx, dz, rx, rz], idx) => {
    const px = SUMMIT_HOUSE_POS.x + dx;
    const pz = SUMMIT_HOUSE_POS.z + dz;
    puddles.push({
      x: px,
      y: meadowGroundHeightAt(px, pz) + 0.01,
      z: pz,
      rx,
      rz,
      rotY: idx * 0.7,
      phase: idx * 1.4,
    });
  });
  const mikeHouseEnterInteractable: WorldInteractable = {
    id: 'meadow_mike_house_enter',
    x: SUMMIT_HOUSE_POS.x - 0.4,
    y: SUMMIT_HOUSE_POS.y + 0.8,
    z: SUMMIT_HOUSE_POS.z + 3.25,
    radius: 2.35,
    consumed: true,
    prompt: {
      id: 'meadow_mike_house_enter',
      label: 'Eve Gir',
      kind: 'mike_house_enter',
    },
    storyTitle: '',
    storyText: '',
    zoneName: 'Denizciler Çayırı',
  };
  interactables.push(mikeHouseEnterInteractable);

  const setHouseRepairStage = (stage: number) => {
    repairHouse.setRepairStage(stage);
    mikeHouseEnterInteractable.consumed = stage < 4;
    for (let i = 0; i < repairConstructionColliders.length; i++) {
      const entry = repairConstructionColliders[i];
      if (stage >= 4) {
        entry.collider.minY = -999;
        entry.collider.maxY = -998;
      } else {
        entry.collider.minY = SUMMIT_HOUSE_POS.y - 1.2;
        entry.collider.maxY = SUMMIT_HOUSE_POS.y + entry.height;
      }
    }
    if (stage >= 4) {
      meadowWetChromeCollected = false;
    }
  };

  // Visual Map Boundary Fence (Rustic Timber Stakes & Hemp Rope behind Old Bee's House & Left/Right Flanks)
  {
    const postPositions: [number, number, number][] = [];
    const ropeSegments: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
    const addBoundaryRun = (pts: [number, number][]) => {
      let prev: THREE.Vector3 | null = null;
      for (let i = 0; i < pts.length; i++) {
        const [px, pz] = pts[i];
        const py = meadowGroundHeightAt(px, pz);
        if (py < 0.8) {
          prev = null;
          continue;
        }
        postPositions.push([px, py, pz]);
        const cur = new THREE.Vector3(px, py, pz);
        if (prev && Math.abs(cur.y - prev.y) < 3.5) {
          ropeSegments.push({ a: prev, b: cur });
        }
        prev = cur;
      }
    };

    const northPts: [number, number][] = [];
    for (let x = -94.5; x <= 94.5; x += 3.5) northPts.push([x, -258.0]);
    northPts.push([94.5, -258.0]);
    addBoundaryRun(northPts);

    const westPts: [number, number][] = [];
    const eastPts: [number, number][] = [];
    for (let z = -258.0; z <= 18.0; z += 4.0) {
      westPts.push([-94.5, z]);
      eastPts.push([94.5, z]);
    }
    addBoundaryRun(westPts);
    addBoundaryRun(eastPts);

    if (postPositions.length > 0) {
      const postGeo = new THREE.CylinderGeometry(0.085, 0.105, 1.05, 6);
      postGeo.translate(0, 0.45, 0);
      const postMat = new THREE.MeshStandardMaterial({
        map: textures.woodPlank,
        color: 0x784b26,
        roughness: 0.88,
      });
      const postInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
      postInst.castShadow = true;
      postInst.receiveShadow = true;
      for (let i = 0; i < postPositions.length; i++) {
        const [px, py, pz] = postPositions[i];
        dummy.position.set(px, py - 0.06, pz);
        dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(i, dummy.matrix);
      }
      postInst.instanceMatrix.needsUpdate = true;
      postInst.computeBoundingSphere();
      group.add(postInst);
    }

    if (ropeSegments.length > 0) {
      const ropeGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.0, 6);
      const ropeMat = new THREE.MeshStandardMaterial({
        color: 0xd6b47a,
        roughness: 0.92,
      });
      const ropeInst = new THREE.InstancedMesh(ropeGeo, ropeMat, ropeSegments.length * 2);
      const upVec = new THREE.Vector3(0, 1, 0);
      const dirVec = new THREE.Vector3();
      const midVec = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      let rIdx = 0;
      for (let i = 0; i < ropeSegments.length; i++) {
        const { a, b } = ropeSegments[i];
        dirVec.subVectors(b, a);
        const len = dirVec.length();
        if (len < 0.1) continue;
        dirVec.divideScalar(len);
        quat.setFromUnitVectors(upVec, dirVec);
        for (const hOff of [0.42, 0.78]) {
          midVec.addVectors(a, b).multiplyScalar(0.5);
          midVec.y += hOff;
          dummy.position.copy(midVec);
          dummy.quaternion.copy(quat);
          dummy.scale.set(1, len, 1);
          dummy.updateMatrix();
          ropeInst.setMatrixAt(rIdx++, dummy.matrix);
        }
      }
      ropeInst.count = rIdx;
      ropeInst.instanceMatrix.needsUpdate = true;
      ropeInst.computeBoundingSphere();
      group.add(ropeInst);
      dummy.quaternion.identity();
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
    }
  }

  // Swaying Highland & Garden Grass Tufts (InstancedMesh expanded across mountain slopes!)
  const grassCount = 2000;
  const meadowStandardGrass = 900;
  const grassGeo = createGrassTuftGeometry();
  const grassMat = createAnimatedGrassMaterial(oceanUniforms);
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const gColor = new THREE.Color();
  let placedGrass = 0;
  let attempts = 0;
  while (placedGrass < grassCount && attempts < 14000) {
    attempts++;
    const gx = -124 + Math.random() * 248;
    const gz = -298 + Math.random() * 308;
    // Skip cobblestone streets, sidewalks, dirt mountain road & summit workyard
    if (gz > 10.2 && gz < 18.4) continue;
    if (gz > -77 && ewStreetZs.some((sz) => Math.abs(gz - sz) < 3.6)) continue;
    if (gz > -77 && nsStreetXs.some((sx) => Math.abs(gx - sx) < 3.7)) continue;
    if (shopSpecs.some((sp) => Math.abs(gx - sp.x) < 7.2 && Math.abs(gz - sp.z) < 5.0)) continue;
    if (houseCoords.some(([hx, hz]) => Math.abs(gx - hx) < 4.7 && Math.abs(gz - hz) < 3.8)) continue;
    if (getMeadowMountainRoadInfo(gx, gz).dist < 4.5) continue;
    if (Math.hypot(gx - SUMMIT_YARD_CENTER.x, gz - SUMMIT_YARD_CENTER.z) < 12.5) continue;
    const gy = sailorMeadowTerrainHeight(gx, gz);
    if (gy < 1.35 || gy > 46.0) continue;
    if (meadowGroundHeightAt(gx, gz) > gy + 0.02) continue;

    dummy.position.set(gx, gy - 0.02, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const sc = 0.8 + Math.random() * 0.65;
    dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.4), sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placedGrass, dummy.matrix);
    gColor.setHSL(0.32 + Math.random() * 0.05, 0.56, 0.38 + Math.random() * 0.14);
    grassMesh.setColorAt(placedGrass, gColor);
    placedGrass++;
  }
  grassMesh.count = Math.min(placedGrass, meadowStandardGrass);
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // Highland & Neighborhood Wildflowers (InstancedMesh for Medium/High/Extra vegetation)
  const meadowFlowerMax = 360;
  const meadowStandardFlowers = 90;
  const meadowFlowerGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const meadowFlowerMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.02 });
  const meadowFlowerInst = new THREE.InstancedMesh(meadowFlowerGeo, meadowFlowerMat, meadowFlowerMax);
  const flowerPalette = [0xfef08a, 0xf9a8d4, 0xfdba74, 0xc4b5fd, 0xffffff, 0x93c5fd];
  const flCol = new THREE.Color();
  let placedFlowers = 0;
  let flAttempts = 0;
  while (placedFlowers < meadowFlowerMax && flAttempts < 4200) {
    flAttempts++;
    const fx = -118 + Math.random() * 236;
    const fz = -290 + Math.random() * 298;
    if (fz > 10.2 && fz < 18.4) continue;
    if (fz > -77 && ewStreetZs.some((sz) => Math.abs(fz - sz) < 3.8)) continue;
    if (fz > -77 && nsStreetXs.some((sx) => Math.abs(fx - sx) < 3.9)) continue;
    if (shopSpecs.some((sp) => Math.abs(fx - sp.x) < 7.2 && Math.abs(fz - sp.z) < 5.0)) continue;
    if (houseCoords.some(([hx, hz]) => Math.abs(fx - hx) < 4.7 && Math.abs(fz - hz) < 3.8)) continue;
    if (getMeadowMountainRoadInfo(fx, fz).dist < 4.6) continue;
    if (Math.hypot(fx - SUMMIT_YARD_CENTER.x, fz - SUMMIT_YARD_CENTER.z) < 12.5) continue;
    const fy = sailorMeadowTerrainHeight(fx, fz);
    if (fy < 1.35 || fy > 44.0) continue;
    if (meadowGroundHeightAt(fx, fz) > fy + 0.02) continue;

    dummy.position.set(fx, fy + 0.13, fz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const fsc = 0.75 + Math.random() * 0.55;
    dummy.scale.set(fsc, fsc * 0.72, fsc);
    dummy.updateMatrix();
    meadowFlowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    flCol.setHex(flowerPalette[placedFlowers % flowerPalette.length]);
    meadowFlowerInst.setColorAt(placedFlowers, flCol);
    placedFlowers++;
  }
  meadowFlowerInst.count = Math.min(placedFlowers, meadowStandardFlowers);
  meadowFlowerInst.instanceMatrix.needsUpdate = true;
  if (meadowFlowerInst.instanceColor) meadowFlowerInst.instanceColor.needsUpdate = true;
  meadowFlowerInst.computeBoundingSphere();
  group.add(meadowFlowerInst);

  // Extra Bushes & Fluttering Meadow Butterflies/Insects (placed cleanly outside walled residential plots)
  const meadowExtraBushes = new THREE.Group();
  const extraBushCoords: [number, number, number, number][] = [
    [-80, -8, 1.05, 0x3b8a57], [80, -10, 1.05, 0x459a62],
    [-82, -26, 1.0, 0x459a62], [82, -28, 1.0, 0x2f7649],
    [-80, -46, 1.05, 0x2f7649], [80, -48, 1.05, 0x459a62],
    [-82, -65, 1.1, 0x3b8a57], [82, -65, 1.1, 0x3b8a57],
    [-55, -82, 1.25, 0x459a62], [-25, -84, 1.2, 0x3b8a57], [25, -83, 1.25, 0x2f7649],
    [55, -82, 1.2, 0x459a62], [-12, -82, 1.1, 0x3b8a57], [12, -82, 1.1, 0x459a62],
  ];
  extraBushCoords.forEach(([bx, bz, sc, tint], idx) => {
    const by = sailorMeadowTerrainHeight(bx, bz) - 0.05;
    const bush = createCoastalBush(sc, tint, true, textures.bushFoliage);
    bush.position.set(bx, by, bz);
    bush.rotation.y = idx * 0.85;
    meadowExtraBushes.add(bush);
  });
  meadowExtraBushes.visible = false;
  group.add(meadowExtraBushes);

  const meadowInsectSpots: { x: number; y: number; z: number; phase: number }[] = [];
  for (let i = 0; i < 72; i++) {
    const ix = -74 + ((i * 29.3) % 148);
    const iz = -92 + ((i * 19.7) % 104);
    const iy = Math.max(0.55, meadowGroundHeightAt(ix, iz)) + 0.55 + (i % 4) * 0.24;
    meadowInsectSpots.push({ x: ix, y: iy, z: iz, phase: i * 0.71 });
  }
  const meadowInsects = createFlutteringInsects(meadowInsectSpots);
  meadowInsects.mesh.visible = false;
  group.add(meadowInsects.mesh);

  // 11. Harbor, Shopkeepers & Neighborhood Bee-Folk Residents
  const residentSpecs: {
    id: string;
    name: string;
    role: string;
    outfitColor: number;
    accentColor: number;
    hatColor?: number;
    a: { x: number; z: number };
    b: { x: number; z: number };
    lines: string[];
    stationary?: boolean;
    essential?: boolean;
    floorYOff?: number;
    vendorMenu?: 'cafe' | 'shop' | 'blacksmith' | 'market';
  }[] = [
    {
      id: 'meadow_npc_cilingir',
      name: 'Kilitçi Bora',
      role: 'Çilingir Ustası',
      outfitColor: 0x0284c7,
      accentColor: 0xe0f2fe,
      a: { x: -13.58, z: -8.02 },
      b: { x: -13.58, z: -8.02 },
      stationary: true,
      essential: true,
      floorYOff: 0.14,
      lines: [
        'Kaybolan anahtar, paslı sandık kilidi… Ne varsa dükkanımda pirinçten yenisini dökerim!',
      ],
    },
    {
      id: 'meadow_npc_bakkal',
      name: 'Manav Nektar',
      role: 'Manav & Erzak Marketi',
      outfitColor: 0x16a34a,
      accentColor: 0xfef9c3,
      hatColor: 0xfde047,
      a: { x: 14.85, z: -9.38 },
      b: { x: 14.85, z: -9.38 },
      stationary: true,
      essential: true,
      floorYOff: 0.14,
      vendorMenu: 'market',
      lines: [
        'Hoş geldin! Yaylalardan taze elma, portakal, armut ve erik geldi—hemen tadına bak!',
        'Kaptan Mike’ın bahsettiği yaşlı ustayı mı arıyorsun? Arada buradan meyve alır; adı Yaşlı Mile, kuzeydeki kıvrımlı dağ yolunun sonundaki tepedeki evde kalır!',
      ],
    },
    {
      id: 'meadow_npc_terzi',
      name: 'Terzi Mira',
      role: 'Kıyafet Dükkanı',
      outfitColor: 0x9333ea,
      accentColor: 0xf3e8ff,
      hatColor: 0xfbcfe8,
      a: { x: -14.25, z: -26.05 },
      b: { x: -14.25, z: -26.05 },
      stationary: true,
      essential: true,
      floorYOff: 0.14,
      vendorMenu: 'shop',
      lines: [
        'Çayır Kıyafet Dükkanı’na hoş geldin! Deniz kabuklarıyla rengarenk kıyafetler seçip hemen giyebilirsin.',
      ],
    },
    {
      id: 'meadow_npc_demirci',
      name: 'Demirci Kaya',
      role: 'Kılıç Ustası',
      outfitColor: 0x475569,
      accentColor: 0xf97316,
      hatColor: 0x1e293b,
      a: { x: 14.05, z: -25.48 },
      b: { x: 14.05, z: -25.48 },
      stationary: true,
      essential: true,
      floorYOff: 0.14,
      vendorMenu: 'blacksmith',
      lines: [
        'Demirci Ocağı’na hoş geldin! Sağlam bir denizci kılıcı seçip kuşanmaya ne dersin?',
      ],
    },
    {
      id: 'meadow_npc_limanci',
      name: 'Pruva',
      role: 'Liman Görevlisi',
      outfitColor: 0x1d4ed8,
      accentColor: 0xfef3c7,
      hatColor: 0xffffff,
      a: { x: -1.8, z: 22.0 },
      b: { x: -1.8, z: 54.0 },
      lines: [
        'Denizciler Çayırı limanına hoş geldin! İskelenin ucu ta uzaklara uzanır, balıkçı tekneleri her sabah buradan açılır.',
        'Kaptan Mike’ın büyük gemisiyle geldiniz demek! Her zaman güvenli sular dileriz.',
      ],
    },
    {
      id: 'meadow_npc_firinci',
      name: 'Maya',
      role: 'Mahalle Sakini',
      outfitColor: 0xf43f5e,
      accentColor: 0xffe4e6,
      a: { x: -24, z: 11.4 },
      b: { x: 24, z: 11.4 },
      lines: [
        'Sahil taş yolu boyunca sıralanan kafe, manav, demirci ve kıyafet dükkanını mutlaka gez!',
        'Akasya ağaçlarının gölgesinde yürümek çok huzur verici değil mi?',
      ],
    },
    {
      id: 'meadow_npc_yayla',
      name: 'Doruk',
      role: 'Yayla Gezgini',
      outfitColor: 0x7c3aed,
      accentColor: 0xddd6fe,
      a: { x: -16, z: -58.2 },
      b: { x: 24, z: -58.2 },
      lines: [
        'Beşinci mahalleyi geçince upuzun yeşil yaylalar ve karlı dağ sırtları başlar!',
        'Buradan güneye doğru bakınca tüm taş sokaklar ve liman gemileri ayaklarının altında.',
      ],
    },
    {
      id: 'meadow_npc_halatci',
      name: 'Halatçı Rüzgar',
      role: 'İskele Ustası',
      outfitColor: 0x0f766e,
      accentColor: 0xccfbf1,
      a: { x: 2.0, z: 28.0 },
      b: { x: 2.0, z: 62.0 },
      lines: [
        'Halatları her sabah kontrol ederiz, rıhtım kazıkları sapasağlam!',
        'Balıkçı teknelerinin dönüş vakti iskele pek neşeli olur.',
      ],
    },
    {
      id: 'meadow_npc_cicekci',
      name: 'Lale',
      role: 'Çiçek Yetiştiricisi',
      outfitColor: 0xec4899,
      accentColor: 0xfce7f3,
      hatColor: 0xfef08a,
      a: { x: -56, z: 14.5 },
      b: { x: -24, z: 14.5 },
      lines: [
        'Sahil esintisiyle kır çiçekleri bu yıl çok canlı açtı!',
        'Mahalle bahçelerine yeni fidanlar diktim.',
      ],
    },
    {
      id: 'meadow_npc_postaci',
      name: 'Postacı Arda',
      role: 'Kasaba Postacısı',
      outfitColor: 0x2563eb,
      accentColor: 0xdbeafe,
      hatColor: 0x1e3a8a,
      a: { x: -38, z: -52 },
      b: { x: -38, z: 10 },
      lines: [
        'Mantar Evler Adası’ndan gelen mektupları beş mahalleye dağıtıyorum!',
        'Akasya caddesi boyunca yürümek işimi çok keyifli yapıyor.',
      ],
    },
    {
      id: 'meadow_npc_balikci',
      name: 'Balıkçı Kuzey',
      role: 'Körfez Balıkçısı',
      outfitColor: 0x0369a1,
      accentColor: 0xe0f2fe,
      a: { x: -12, z: 47 },
      b: { x: 12, z: 47 },
      lines: [
        'Orta parmak iskelede sabah levreği çok bereketli!',
        'Martılar teknelerin peşinden hiç ayrılmıyor.',
      ],
    },
    {
      id: 'meadow_npc_ressam',
      name: 'Ressam Defne',
      role: 'Manzara Ressamı',
      outfitColor: 0xa855f7,
      accentColor: 0xf3e8ff,
      hatColor: 0x581c87,
      a: { x: 24, z: 14.5 },
      b: { x: 64, z: 14.5 },
      lines: [
        'Turkuaz deniz ve beyaz yelkenliler tuvalde harika duruyor!',
        'Gün batımında sahil ışıkları altın rengine bürünüyor.',
      ],
    },
    {
      id: 'meadow_npc_marangoz',
      name: 'Marangoz Selim',
      role: 'Tekne Marangozu',
      outfitColor: 0xb45309,
      accentColor: 0xfef3c7,
      a: { x: 35.15, z: -48 },
      b: { x: 35.15, z: 10 },
      lines: [
        'İki katlı evlerin veranda korkuluklarını meşe ağacından yaptım.',
        'Rıhtım kalaslarını da her sezon zımparalayıp cilalarız.',
      ],
    },
    {
      id: 'meadow_npc_sarkici',
      name: 'Ozan Melodi',
      role: 'Sokak Müzisyeni',
      outfitColor: 0xdb2777,
      accentColor: 0xfce7f3,
      a: { x: -58, z: -16.75 },
      b: { x: -18, z: -16.75 },
      lines: [
        'Mahalle meydanlarında denizci türküleri çalmayı çok severim!',
        'Rüzgarın uğultusu şarkılara eşlik ediyor.',
      ],
    },
    {
      id: 'meadow_npc_fenerci',
      name: 'Fenerci Sinan',
      role: 'Gece Bekçisi',
      outfitColor: 0x334155,
      accentColor: 0xfef08a,
      hatColor: 0x0f172a,
      a: { x: 18, z: -40.25 },
      b: { x: 66, z: -40.25 },
      lines: [
        'Akşam olunca tüm sokak lambaları sıcak sarı ışıkla parlar.',
        'Mahalle sokakları gece bile çok güvenli ve sakin.',
      ],
    },
    {
      id: 'meadow_npc_asci',
      name: 'Tatlıcı Bal',
      role: 'Pastane Şefi',
      outfitColor: 0xf97316,
      accentColor: 0xffedd5,
      hatColor: 0xffffff,
      a: { x: -64, z: -4.25 },
      b: { x: -20, z: -4.25 },
      lines: [
        'Limonlu kurabiye ve ballı çörek kokusu tüm mahalleye yayıldı!',
        'Kafe önündeki masalarda çay içmeyi unutma.',
      ],
    },
    {
      id: 'meadow_npc_gezgin',
      name: 'Kâşif Mert',
      role: 'Dağ Rehberi',
      outfitColor: 0x15803d,
      accentColor: 0xdcfce7,
      hatColor: 0x713f12,
      a: { x: -56, z: -70.75 },
      b: { x: 12, z: -70.75 },
      lines: [
        'Kuzey yaylalarından bakınca bütün adanın silueti görünür.',
        'Karlı dorukların eteğinde temiz dağ havası var!',
      ],
    },
    {
      id: 'meadow_npc_kaptan_yar',
      name: 'Tayfa Deniz',
      role: 'Gemi Tayfası',
      outfitColor: 0x0d9488,
      accentColor: 0xccfbf1,
      a: { x: -10, z: 31 },
      b: { x: 10, z: 31 },
      lines: [
        'Kaptan Mike’ın büyük gemisi demir atmış durumda, manzara harika!',
        'Parmak iskeleden tüm tekneleri yakından inceleyebilirsin.',
      ],
    },
    {
      id: 'meadow_npc_gezgin_batik',
      name: 'Aydın',
      role: 'Sahil Gezgini',
      outfitColor: 0x059669,
      accentColor: 0xd1fae5,
      a: { x: -68, z: 11.4 },
      b: { x: -18, z: 11.4 },
      lines: [
        'At arabalarının çan sesiyle sahil sabahları çok keyifli uyanıyor!',
        'Yeni bahçe duvarları mahalleye ayrı bir düzen kattı.',
      ],
    },
    {
      id: 'meadow_npc_tugba',
      name: 'Zeynep',
      role: 'Bahçe Komşusu',
      outfitColor: 0xe11d48,
      accentColor: 0xfce7f3,
      hatColor: 0xfef08a,
      a: { x: -68, z: -16.8 },
      b: { x: -24, z: -16.8 },
      lines: [
        'Taş duvarlı bahçelerimizde saksı çiçekleri her gün mis gibi kokuyor.',
        'Sokaktan geçen arabalar kasabaya canlılık katıyor!',
      ],
    },
    {
      id: 'meadow_npc_kerem',
      name: 'Kerem',
      role: 'Mahalle Ustası',
      outfitColor: 0xca8a04,
      accentColor: 0xfef9c3,
      a: { x: 24, z: -22.2 },
      b: { x: 68, z: -22.2 },
      lines: [
        'Atlı arabalar bütün mahallelere taş ve erzak taşıyor.',
        'Demirci Kaya’nın örs sesi ta buradan duyulur!',
      ],
    },
    {
      id: 'meadow_npc_selin',
      name: 'Selin',
      role: 'Kumaş Dokuyucu',
      outfitColor: 0x9333ea,
      accentColor: 0xf3e8ff,
      a: { x: -28, z: -34.8 },
      b: { x: 28, z: -34.8 },
      lines: [
        'Kıyafet dükkanı için yeni kumaş topları getirdik!',
        'Beş mahallede yürüyüş yapmak bana ilham veriyor.',
      ],
    },
    {
      id: 'meadow_npc_burak',
      name: 'Burak',
      role: 'Arabacı Yardımcısı',
      outfitColor: 0x1d4ed8,
      accentColor: 0xdbeafe,
      hatColor: 0x3b82f6,
      a: { x: 2.85, z: -48 },
      b: { x: 2.85, z: -2 },
      lines: [
        'Ana cadde boyunca arı arabacıları gün boyu tur atar!',
        'Tepedeki Yaşlı Mile’ın evine kuzey yolundan çıkabilirsin.',
      ],
    },
    {
      id: 'meadow_npc_elif',
      name: 'Elif',
      role: 'Fide Bakıcısı',
      outfitColor: 0x16a34a,
      accentColor: 0xdcfce7,
      a: { x: -66, z: -52.8 },
      b: { x: -16, z: -52.8 },
      lines: [
        'Yayla eteklerindeki serin rüzgar mahalle bahçelerini taze tutuyor.',
        'Arı dostlarınla sohbet etmeyi unutma!',
      ],
    },
    {
      id: 'meadow_npc_emre',
      name: 'Emre',
      role: 'Liman Gözcüsü',
      outfitColor: 0x0284c7,
      accentColor: 0xe0f2fe,
      hatColor: 0x0f172a,
      a: { x: 24, z: 11.4 },
      b: { x: 68, z: 11.4 },
      lines: [
        'Bugün limanda yedi renk kalyon ve Kaptan Mike’ın büyük gemisi demirli!',
        'Küçük meşe sandallar da iskele başında sallanıyor.',
      ],
    },
    {
      id: 'meadow_npc_hazal',
      name: 'Hazal',
      role: 'Gezgin Müzisyen',
      outfitColor: 0xd97706,
      accentColor: 0xffedd5,
      a: { x: 71.15, z: -56 },
      b: { x: 71.15, z: 8 },
      lines: [
        'Doğu caddesinde yürüyüp dağ esintisini dinlemek çok güzel!',
        'Kasabamız her geçen gün daha da kalabalık ve neşeli.',
      ],
    },
    {
      id: 'meadow_npc_tolga',
      name: 'Tolga',
      role: 'Tüccar',
      outfitColor: 0x475569,
      accentColor: 0xf1f5f9,
      hatColor: 0x334155,
      a: { x: -71.15, z: -56 },
      b: { x: -71.15, z: 8 },
      lines: [
        'Batı caddesinden güneye inen arabalar sahil pazarına mal indirir.',
        'İyi yolculuklar gezgin!',
      ],
    },
    {
      id: 'meadow_npc_ipek',
      name: 'İpek',
      role: 'İskele Fotoğrafçısı',
      outfitColor: 0xdb2777,
      accentColor: 0xfce7f3,
      a: { x: 1.8, z: 22 },
      b: { x: 1.8, z: 72 },
      lines: [
        'Liman boyunca renkli kalyonların fotoğrafını çekiyorum!',
        'Kaptan Mike’ın pusula bayraklı gemisi harika görünüyor.',
      ],
    },
  ];

  const residents: MeadowResidentActor[] = [];
  residentSpecs.forEach((sp, idx) => {
    const rig = createBeeFolkModel({
      outfitColor: sp.outfitColor,
      accentColor: sp.accentColor,
      hatColor: sp.hatColor,
      scale: 0.96,
    });
    const baseGroundY = sp.a.z > 19 ? 1.5 : meadowGroundHeightAt(sp.a.x, sp.a.z);
    const sy = baseGroundY + (sp.floorYOff ?? 0);
    rig.root.position.set(sp.a.x, sy, sp.a.z);
    group.add(rig.root);

    // Assign nearest house porch shelter for rainy weather (~35% of patrolling residents)
    let bestHouse = houseCoords[0];
    let bestD = 1e9;
    for (let hIdx = 0; hIdx < houseCoords.length; hIdx++) {
      const hc = houseCoords[hIdx];
      const hd = Math.hypot(hc[0] - sp.a.x, hc[1] - sp.a.z);
      if (hd < bestD) {
        bestD = hd;
        bestHouse = hc;
      }
    }

    const actor: MeadowResidentActor = {
      id: sp.id,
      name: sp.name,
      role: sp.role,
      rig,
      x: sp.a.x,
      y: sy,
      z: sp.a.z,
      yaw: sp.stationary ? 0 : idx * 0.7,
      patrolA: sp.a,
      patrolB: sp.b,
      goingToB: true,
      waitTimer: sp.stationary ? 0 : 0.6 + idx * 0.4,
      walkPhase: idx * 1.4,
      lines: sp.lines,
      lineCursor: 0,
      stationary: sp.stationary,
      disabled: false,
      essential: sp.essential,
      floorYOff: sp.floorYOff,
      vendorMenu: sp.vendorMenu,
      shelterSpot: { x: bestHouse[0] + 0.38, z: bestHouse[1] + 2.38 },
    };
    residents.push(actor);

    interactables.push({
      id: sp.id,
      x: sp.a.x,
      y: sy,
      z: sp.a.z,
      radius: sp.floorYOff ? 3.05 : sp.stationary ? 2.1 : 2.3,
      consumed: false,
      prompt: {
        id: sp.id,
        label: `${sp.name} ile Konuş`,
        sublabel: sp.role,
        kind: 'npc',
      },
      storyTitle: sp.name,
      storyText: sp.lines[0],
      zoneName: 'Denizciler Çayırı',
    });
  });

  // 11a-pre. House Owners exiting homes to sit side-by-side & chat on sidewalk benches
  interface HouseOwnerActor {
    name: string;
    rig: BeeFolkRig;
    x: number;
    y: number;
    z: number;
    yaw: number;
    walkPhase: number;
    seatSlot: -1 | 1;
  }
  type OwnerPairState =
    | 'in_house'
    | 'exiting_gate'
    | 'to_bench'
    | 'sitting_chat'
    | 'leaving_to_gate'
    | 'entering_door';
  interface HouseOwnerPair {
    id: string;
    houseIdx: number;
    benchSpot: BenchSpot;
    doorPos: { x: number; z: number };
    gatePos: { x: number; z: number };
    rotY: number;
    state: OwnerPairState;
    timer: number;
    chatIndex: number;
    ownerA: HouseOwnerActor;
    ownerB: HouseOwnerActor;
  }

  const SIDEWALK_CHAT_SCRIPTS: {
    tr: [string, string][];
    az: [string, string][];
    en: [string, string][];
  } = {
    tr: [
      ['Bugün deniz meltemi çok tatlı esiyor, kapı önünde oturmak harika!', 'Haklısın komşum, çayırın kokusu ta buralara geliyor.'],
      ['Bahçedeki lavantalar bu hafta iyice çiçek açtı, gördün mü?', 'Evet! Akşamüstü biraz daha sulayalım, renkleri çok güzel oldu.'],
      ['Fırından taze çörek kokusu geliyor, uğramaya ne dersin?', 'Harika fikir, biraz daha sohbet edip birlikte geçelim!'],
      ['Limana yeni gemiler yanaşmış, sahil bugün çok hareketli.', 'Evet, gezginlerin sokakları dolaşmasını izlemek çok keyifli.'],
    ],
    az: [
      ['Bu gün dəniz mehi çox xoş əsir, qapı önündə oturmaq əladır!', 'Haqlısan qonşu, çayın və çəmənliyin ətri bura qədər gəlir.'],
      ['Bağçadakı güllər bu həftə lap gözəl açılıb, gördün?', 'Bəli! Axşamüstü yenə sulayaq, rəngləri çox parlaq olub.'],
      ['Çörəkxanadan təzə bulka qoxusu gəlir, gedək baxaq?', 'Əla fikirdir, bir az da söhbət edib birlikdə keçək!'],
      ['Limana yeni gəmilər gəlib, sahil bu gün çox canlıdır.', 'Hə, səyahətçilərin küçələrdə gəzməsini izləmək çox xoşdur.'],
    ],
    en: [
      ['The ocean breeze feels so lovely today, sitting on the sidewalk is great!', 'True neighbor, the meadow scent reaches right up to our doorstep.'],
      ['The garden lavender bloomed brightly this week, did you notice?', 'Yes! Let us water them again this evening, they look wonderful.'],
      ['Fresh pastry aroma is drifting from the bakery, want to stop by later?', 'Sounds great, let us chat a bit longer and head over together!'],
      ['New ships moored at the harbor today, the coast is so lively.', 'Yes, watching travelers stroll down the avenue brings so much joy.'],
    ],
  };

  const OWNER_PAIR_SPECS: {
    houseIdx: number;
    nameA: string;
    nameB: string;
    coatA: number;
    coatB: number;
    startActive?: boolean;
  }[] = [
    { houseIdx: 1, nameA: 'Arı Kaan', nameB: 'Arı Defne', coatA: 0x3b82f6, coatB: 0xf43f5e, startActive: true },
    { houseIdx: 2, nameA: 'Arı Poyraz', nameB: 'Arı Ada', coatA: 0x10b981, coatB: 0xf59e0b, startActive: true },
    { houseIdx: 3, nameA: 'Arı Efe', nameB: 'Arı Nehir', coatA: 0x8b5cf6, coatB: 0xec4899, startActive: true },
    { houseIdx: 4, nameA: 'Arı Kuzey', nameB: 'Arı Asya', coatA: 0x0ea5e9, coatB: 0xf97316 },
    { houseIdx: 7, nameA: 'Arı Doruk', nameB: 'Arı Selin', coatA: 0x14b8a6, coatB: 0xeab308 },
    { houseIdx: 8, nameA: 'Arı Aras', nameB: 'Arı Ela', coatA: 0x6366f1, coatB: 0xf43f5e },
    { houseIdx: 9, nameA: 'Arı Emre', nameB: 'Arı İrem', coatA: 0x22c55e, coatB: 0xa855f7 },
    { houseIdx: 14, nameA: 'Arı Mert', nameB: 'Arı Zeynep', coatA: 0x0284c7, coatB: 0xe11d48 },
  ];

  const getOwnerBenchSlotPos = (
    bench: BenchSpot,
    slot: -1 | 1,
  ): { x: number; y: number; z: number } => {
    const rx = Math.cos(bench.yaw);
    const rz = -Math.sin(bench.yaw);
    const fx = Math.sin(bench.yaw);
    const fz = Math.cos(bench.yaw);
    const ox = slot * 0.32;
    const bx = bench.x + rx * ox + fx * 0.06;
    const bz = bench.z + rz * ox + fz * 0.06;
    const gy = meadowGroundHeightAt(bx, bz);
    return { x: bx, y: gy + 0.19, z: bz };
  };

  const houseOwnerPairs: HouseOwnerPair[] = [];
  OWNER_PAIR_SPECS.forEach((spec, pIdx) => {
    const hb = houseSidewalkBenches.find((entry) => entry.idx === spec.houseIdx);
    if (!hb) return;
    const rigA = createBeeFolkModel({
      outfitColor: spec.coatA,
      accentColor: 0xfacc15,
      hatColor: 0x3f2e21,
      scale: 0.96,
    });
    const rigB = createBeeFolkModel({
      outfitColor: spec.coatB,
      accentColor: 0xfde047,
      hatColor: 0x451a03,
      scale: 0.96,
    });
    group.add(rigA.root, rigB.root);

    const startSitting = Boolean(spec.startActive);
    const startWalking = !startSitting && pIdx === 3;
    const pairId = `house_owner_pair_${spec.houseIdx}`;
    const slotAPos = getOwnerBenchSlotPos(hb.benchSpot, -1);
    const slotBPos = getOwnerBenchSlotPos(hb.benchSpot, 1);
    const startA = startSitting
      ? slotAPos
      : { x: hb.doorPos.x - 0.18, y: meadowGroundHeightAt(hb.doorPos.x, hb.doorPos.z), z: hb.doorPos.z };
    const startB = startSitting
      ? slotBPos
      : { x: hb.doorPos.x + 0.18, y: meadowGroundHeightAt(hb.doorPos.x, hb.doorPos.z), z: hb.doorPos.z };

    if (startSitting) {
      hb.benchSpot.occupiedBy = pairId;
    }

    rigA.root.visible = startSitting || startWalking;
    rigB.root.visible = startSitting || startWalking;
    rigA.root.position.set(startA.x, startA.y, startA.z);
    rigB.root.position.set(startB.x, startB.y, startB.z);

    houseOwnerPairs.push({
      id: pairId,
      houseIdx: spec.houseIdx,
      benchSpot: hb.benchSpot,
      doorPos: hb.doorPos,
      gatePos: hb.gatePos,
      rotY: hb.rotY,
      state: startSitting ? 'sitting_chat' : startWalking ? 'exiting_gate' : 'in_house',
      timer: startSitting ? 16 + pIdx * 5 : startWalking ? 12 : 8 + pIdx * 4.5,
      chatIndex: pIdx % SIDEWALK_CHAT_SCRIPTS.tr.length,
      ownerA: {
        name: spec.nameA,
        rig: rigA,
        x: startA.x,
        y: startA.y,
        z: startA.z,
        yaw: hb.rotY + 0.24,
        walkPhase: pIdx * 0.9,
        seatSlot: -1,
      },
      ownerB: {
        name: spec.nameB,
        rig: rigB,
        x: startB.x,
        y: startB.y,
        z: startB.z,
        yaw: hb.rotY - 0.24,
        walkPhase: pIdx * 0.9 + 1.4,
        seatSlot: 1,
      },
    });
  });

  // 11a. Moving Horse-Drawn Bee-Folk Wagons patrolling Sailor's Meadow cobblestone avenues
  interface MeadowWagonActor {
    rig: BeeHorseWagonRig;
    path: { x: number; z: number }[];
    wpIdx: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    gaitPhase: number;
    wheelSpin: number;
    phase: number;
  }
  const wagonLoops: { x: number; z: number }[][] = [
    [
      { x: -74, z: 14.5 },
      { x: 74, z: 14.5 },
      { x: 74, z: -1.5 },
      { x: -74, z: -1.5 },
    ],
    [
      { x: 38, z: -19.5 },
      { x: -38, z: -19.5 },
      { x: -38, z: -37.5 },
      { x: 38, z: -37.5 },
    ],
    [
      { x: -74, z: -37.5 },
      { x: 74, z: -37.5 },
      { x: 74, z: -55.5 },
      { x: -74, z: -55.5 },
    ],
  ];
  const meadowWagons: MeadowWagonActor[] = [];
  const wagonStates: { x: number; z: number; yaw: number }[] = [];
  wagonLoops.forEach((loop, wIdx) => {
    const startPt = loop[0];
    const nextPt = loop[1];
    const startYaw = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);
    const rig = createBeeHorseWagon(textures, wIdx);
    const sy = meadowGroundHeightAt(startPt.x, startPt.z);
    rig.root.position.set(startPt.x, sy, startPt.z);
    rig.root.rotation.y = startYaw;
    group.add(rig.root);
    meadowWagons.push({
      rig,
      path: loop,
      wpIdx: 1,
      x: startPt.x,
      y: sy,
      z: startPt.z,
      yaw: startYaw,
      speed: 2.85 + wIdx * 0.25,
      gaitPhase: wIdx * 1.9,
      wheelSpin: 0,
      phase: wIdx * 1.3,
    });
    wagonStates.push({ x: startPt.x, z: startPt.z, yaw: startYaw });
  });

  // 11b. Old Bee Carpenter (Usta Çınar) actively repairing the Under-Repair Hilltop Cottage
  const oldCarpenterRig: OldBeeCarpenterRig = createOldBeeCarpenterModel(1.04);
  const elderX = SUMMIT_HOUSE_POS.x - 1.55;
  const elderZ = SUMMIT_HOUSE_POS.z + 4.25;
  const elderY = meadowGroundHeightAt(elderX, elderZ);
  oldCarpenterRig.root.position.set(elderX, elderY, elderZ);
  oldCarpenterRig.root.rotation.y = Math.PI * 0.88;
  group.add(oldCarpenterRig.root);

  const oldCarpenterActor: MeadowResidentActor = {
    id: 'meadow_npc_usta_cinar',
    name: 'Yaşlı Mile',
    role: 'Tepedeki Ev',
    rig: oldCarpenterRig,
    x: elderX,
    y: elderY,
    z: elderZ,
    yaw: Math.PI * 0.88,
    patrolA: { x: elderX, z: elderZ },
    patrolB: { x: elderX, z: elderZ },
    goingToB: false,
    waitTimer: 0,
    walkPhase: 0,
    stationary: true,
    disabled: false,
    essential: true,
    lines: [
      'Tekneye ne yapabilirim düşünüyorum evlat, şimdilik evde rahatça dinlen.',
      'Kuyudan taze su içebilir, kasabadaki manavdan meyve alıp masada karnını doyurabilirsin.',
    ],
    lineCursor: 0,
  };
  residents.push(oldCarpenterActor);
  const oldMikeExtInteractable: WorldInteractable = {
    id: oldCarpenterActor.id,
    x: elderX,
    y: elderY,
    z: elderZ,
    radius: 2.65,
    consumed: false,
    prompt: {
      id: oldCarpenterActor.id,
      label: 'Yaşlı Mile ile Konuş',
      kind: 'npc',
    },
    storyTitle: 'Yaşlı Mile',
    storyText: oldCarpenterActor.lines[0],
    zoneName: 'Denizciler Çayırı',
  };
  interactables.push(oldMikeExtInteractable);

  const makeIndoorMikeInteractable = (id: string): WorldInteractable => ({
    id,
    x: 0,
    y: 0,
    z: 0,
    radius: 2.55,
    consumed: true,
    prompt: {
      id,
      label: 'Yaşlı Mile ile Konuş',
      kind: 'npc',
    },
    storyTitle: 'Yaşlı Mile',
    storyText: oldCarpenterActor.lines[0],
    zoneName: 'Denizciler Çayırı',
  });
  const oldMikeHouseInteractable = makeIndoorMikeInteractable('meadow_npc_usta_cinar_house');
  const oldMikeCafeInteractable = makeIndoorMikeInteractable('meadow_npc_usta_cinar_cafe');
  const oldMikeRestInteractable = makeIndoorMikeInteractable('meadow_npc_usta_cinar_rest');

  let oldMikeRoutine: OldMikeRoutineController | null = null;
  let oldMikeRoutineEnabled = false;
  let oldMikeCutsceneControlled = false;
  const setOldMikeCutsceneControlled = (active: boolean) => {
    oldMikeCutsceneControlled = active;
    if (active) {
      oldMikeRoutine?.interruptForCutscene();
    } else {
      oldCarpenterRig.carryPlankGroup.visible = false;
      oldCarpenterRig.appleBasketGroup.visible = false;
      oldCarpenterRig.groceryBagGroup.visible = false;
      oldCarpenterRig.waterBucketGroup.visible = false;
      oldCarpenterRig.ladleProp.visible = false;
      oldCarpenterRig.spoonProp.visible = false;
      oldCarpenterRig.redAppleProp.visible = false;
    }
  };
  const setOldMikeRoutineEnabled = (enabled: boolean) => {
    if (oldMikeRoutineEnabled === enabled) return;
    oldMikeRoutineEnabled = enabled;
    if (!enabled) {
      oldMikeRoutine?.interruptForCutscene();
      oldCarpenterActor.x = elderX;
      oldCarpenterActor.y = elderY;
      oldCarpenterActor.z = elderZ;
      oldCarpenterActor.yaw = Math.PI * 0.88;
      oldCarpenterRig.root.position.set(elderX, elderY, elderZ);
      oldCarpenterRig.root.rotation.set(0, Math.PI * 0.88, 0);
      oldMikeExtInteractable.consumed = false;
      oldMikeExtInteractable.x = elderX;
      oldMikeExtInteractable.y = elderY;
      oldMikeExtInteractable.z = elderZ;
    }
  };

  // 11b-ii. Teleportable Two-Story Cozy Interior for Old Bee Mike's House
  const mikeHouseInterior = createMikeHouseInterior(textures, MIKE_HOUSE_INTERIOR_ORIGIN);
  mikeHouseInterior.group.visible = false;
  group.add(mikeHouseInterior.group);
  let mikeHouseInteriorOpen = false;
  const setMikeHouseInteriorOpen = (open: boolean) => {
    mikeHouseInteriorOpen = open;
    mikeHouseInterior.group.visible = open;
    if (open) {
      mikeHouseInterior.resetFloor();
    }
  };
  const mikeHouseColliders: WorldCollider[] = mikeHouseInterior.localColliders.map((c, idx) =>
    createBoxCollider({
      id: `mike_house_col_${idx}`,
      cx: MIKE_HOUSE_INTERIOR_ORIGIN.x + c.cx,
      cz: MIKE_HOUSE_INTERIOR_ORIGIN.z + c.cz,
      halfW: c.halfW,
      halfD: c.halfD,
      minY: MIKE_HOUSE_INTERIOR_ORIGIN.y + (c.minY ?? 0),
      maxY: MIKE_HOUSE_INTERIOR_ORIGIN.y + (c.minY ?? 0) + c.height,
      walkableTop: false,
      steppable: false,
      cameraBlocking: c.height >= 2.2,
    }),
  );
  const mikeHouseInteractables: WorldInteractable[] = [
    {
      id: 'mike_house_exit',
      x: mikeHouseInterior.doorExitPos.x,
      y: mikeHouseInterior.doorExitPos.y + 0.8,
      z: mikeHouseInterior.doorExitPos.z,
      radius: 1.95,
      consumed: false,
      prompt: { id: 'mike_house_exit', label: 'Dışarı Çık', kind: 'mike_house_exit' },
      storyTitle: '',
      storyText: '',
      zoneName: 'Denizciler Çayırı',
    },
    {
      id: 'mike_house_eat',
      x: mikeHouseInterior.eatTablePos.x,
      y: mikeHouseInterior.eatTablePos.y + 0.7,
      z: mikeHouseInterior.eatTablePos.z,
      radius: 2.15,
      consumed: false,
      prompt: { id: 'mike_house_eat', label: 'Yemek Ye', kind: 'mike_house_eat' },
      storyTitle: '',
      storyText: '',
      zoneName: 'Denizciler Çayırı',
    },
    {
      id: 'mike_house_sleep',
      x: mikeHouseInterior.sleepBedPos.x,
      y: mikeHouseInterior.sleepBedPos.y + 0.7,
      z: mikeHouseInterior.sleepBedPos.z,
      radius: 2.35,
      consumed: false,
      prompt: { id: 'mike_house_sleep', label: 'Uyu & Kaydet', kind: 'mike_house_sleep' },
      storyTitle: '',
      storyText: '',
      zoneName: 'Denizciler Çayırı',
    },
    oldMikeHouseInteractable,
  ];

  // 11c. Dedicated Teleportable Tavern Restaurant Interior & 8 Working Bee Staff Members
  const restaurantInterior = createTavernRestaurantInterior(textures, RESTAURANT_INTERIOR_ORIGIN);
  restaurantInterior.group.visible = false;
  group.add(restaurantInterior.group);

  let restaurantInteriorOpen = false;
  const setRestaurantInteriorOpen = (open: boolean) => {
    restaurantInteriorOpen = open;
    restaurantInterior.group.visible = open;
  };

  const interiorColliders: WorldCollider[] = [...restaurantInterior.localColliders];
  const interiorInteractables: WorldInteractable[] = [
    {
      id: 'meadow_restaurant_exit_door',
      x: RESTAURANT_INTERIOR_ORIGIN.x,
      y: RESTAURANT_INTERIOR_ORIGIN.y,
      z: RESTAURANT_INTERIOR_ORIGIN.z + 7.95,
      radius: 2.35,
      consumed: false,
      prompt: {
        id: 'meadow_restaurant_exit_door',
        label: 'Dışarı Çık',
        sublabel: 'Denizciler Çayırı’na dön',
        kind: 'restaurant_exit',
      },
      storyTitle: 'Denizci Restoranı',
      storyText: 'Denizciler Çayırı’nın sahil caddesine çıktın.',
      zoneName: 'Denizciler Çayırı',
    },
    {
      id: 'rest_int_kitchen_door_notice',
      x: RESTAURANT_INTERIOR_ORIGIN.x - 8.2,
      y: RESTAURANT_INTERIOR_ORIGIN.y,
      z: RESTAURANT_INTERIOR_ORIGIN.z + 5.4,
      radius: 1.55,
      consumed: false,
      prompt: {
        id: 'rest_int_kitchen_door_notice',
        label: 'Mutfak Kapısı',
        sublabel: 'Sadece personel girebilir',
        kind: 'restaurant',
      },
      storyTitle: 'Restoran Mutfağı',
      storyText: 'Sadece garsonlar ve şefler mutfağa girebilir.',
      zoneName: 'Denizciler Çayırı',
    },
  ];

  const seatRecordById = new Map(restaurantInterior.tableSeats.map((s) => [s.id, s]));
  const tableRecordById = new Map(restaurantInterior.tables.map((t) => [t.id, t]));
  const benchSpotById = new Map<string, BenchSpot>();

  restaurantInterior.tableSeats.forEach((seat) => {
    const benchSpot: BenchSpot = {
      id: seat.id,
      x: seat.x,
      y: seat.y,
      z: seat.z,
      yaw: seat.yaw,
      isWideBench: false,
      isCafeSeat: seat.isStool,
      occupiedBy: null,
      companionOccupiedBy: null,
      permissionGrantedBy: null,
    };
    benchSpotById.set(seat.id, benchSpot);
    interiorInteractables.push({
      id: seat.id,
      x: seat.x,
      y: RESTAURANT_INTERIOR_ORIGIN.y,
      z: seat.z,
      radius: 1.55,
      consumed: false,
      prompt: {
        id: seat.id,
        label: seat.isStool ? 'Bar Taburesine Otur' : 'Masaya Otur',
        sublabel: 'Sıcak yemek ve içeceklerin tadını çıkar',
        kind: 'bench',
      },
      storyTitle: 'Denizci Restoranı',
      storyText: seat.isStool
        ? 'Meşe barın önündeki ahşap tabureye oturdun.'
        : 'Mum ışığı ve kır çiçekleriyle süslü restoran masasına oturdun.',
      zoneName: 'Denizciler Çayırı',
      benchSpot,
    });
  });

  // Helper for bar drink meshes placed in front of bar patrons
  const createBarPatronDrinkMesh = (drink: 'limonata' | 'kahve' | 'cay'): THREE.Group => {
    const g = new THREE.Group();
    if (drink === 'limonata') {
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.04, 0.145, 12),
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f7fa,
          transparent: true,
          opacity: 0.48,
          roughness: 0.08,
        }),
      );
      glass.position.y = 0.073;
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.036, 0.105, 10),
        new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.22 }),
      );
      liquid.position.y = 0.06;
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6),
        new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.4 }),
      );
      straw.position.set(-0.014, 0.11, 0);
      straw.rotation.z = 0.22;
      g.add(glass, liquid, straw);
    } else if (drink === 'kahve') {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.054, 0.046, 0.105, 12),
        new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.28 }),
      );
      mug.position.y = 0.053;
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.015, 10),
        new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.2 }),
      );
      fill.position.y = 0.10;
      g.add(mug, fill);
    } else {
      const saucer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.05, 0.015, 14),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24 }),
      );
      saucer.position.y = 0.008;
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.036, 0.098, 12),
        new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.22 }),
      );
      cup.position.y = 0.062;
      g.add(saucer, cup);
    }
    return g;
  };

  // Track ordered 3D dishes delivered by waiters onto tables & bar drinks
  const deliveredDishGroup = new THREE.Group();
  restaurantInterior.group.add(deliveredDishGroup);
  const deliveredDishesBySeat = new Map<string, THREE.Group>();
  const bellBounceTimers = new Map<string, number>();

  const setTableMenuBookVisible = (seatId: string, visible: boolean) => {
    const extMeta = outdoorSeatMetaById.get(seatId);
    if (extMeta) {
      const book = outdoorTableMenuBooks.get(extMeta.tableIdx);
      if (book) book.visible = visible;
      return;
    }
    const seat = seatRecordById.get(seatId);
    if (!seat) return;
    const tbl = tableRecordById.get(seat.tableId);
    if (tbl) {
      tbl.menuBookMesh.visible = visible;
    }
  };

  const ringTableBellVisual = (seatId: string) => {
    const extMeta = outdoorSeatMetaById.get(seatId);
    if (extMeta) {
      outdoorBellBounceTimers.set(extMeta.tableIdx, 0.72);
      return;
    }
    const seat = seatRecordById.get(seatId);
    if (!seat) return;
    bellBounceTimers.set(seat.tableId, 0.72);
  };

  const clearSeatDeliveredDish = (seatId: string) => {
    const extExisting = outdoorDeliveredDishesBySeat.get(seatId);
    if (extExisting) {
      outdoorDeliveredDishGroup.remove(extExisting);
      disposeTransient(extExisting);
      outdoorDeliveredDishesBySeat.delete(seatId);
    }
    const existing = deliveredDishesBySeat.get(seatId);
    if (existing) {
      deliveredDishGroup.remove(existing);
      disposeTransient(existing);
      deliveredDishesBySeat.delete(seatId);
    }
  };

  // Autonomous Bee Customers: walk in through door -> pick free seat -> read menu -> ring bell -> eat/drink -> leave through door
  const PATRON_DISH_POOL: RestaurantDishId[] = [
    'stew',
    'roast_chicken',
    'berry_cake',
    'pancakes',
    'steak',
    'meat_pie',
    'soup',
  ];
  const PATRON_DRINK_POOL: ('limonata' | 'kahve' | 'cay')[] = ['limonata', 'kahve', 'cay'];
  const PATRON_COLORS: [number, number][] = [
    [0xea580c, 0xfef08a],
    [0xec4899, 0xfce7f3],
    [0x16a34a, 0xfef08a],
    [0x6366f1, 0xfde68a],
    [0x0ea5e9, 0xfde047],
    [0x9333ea, 0xfed7aa],
    [0xd97706, 0xfef9c3],
    [0x14b8a6, 0xccfbf1],
  ];

  type AutonomousPatronState =
    | 'entering'
    | 'browsing_menu'
    | 'ringing_bell'
    | 'waiting_order'
    | 'eating'
    | 'leaving'
    | 'away';

  interface AutonomousBeePatron {
    id: string;
    rig: BeeFolkRig;
    state: AutonomousPatronState;
    lx: number;
    lz: number;
    yaw: number;
    walkPhase: number;
    seatId: string | null;
    isBar: boolean;
    dishId: RestaurantDishId;
    barDrink: 'limonata' | 'kahve' | 'cay';
    timer: number;
    waitElapsed: number;
    waypoints: { x: number; z: number }[];
    wpIdx: number;
    phase: number;
    preferBar: boolean;
  }

  const placeAutonomousPatronDish = (
    seatId: string,
    isBar: boolean,
    dishId: RestaurantDishId,
    barDrink: 'limonata' | 'kahve' | 'cay',
  ) => {
    const seat = seatRecordById.get(seatId);
    if (!seat) return;
    clearSeatDeliveredDish(seatId);
    const mesh = isBar
      ? createBarPatronDrinkMesh(barDrink)
      : createRestaurantDishMesh(dishId);
    mesh.position.set(
      seat.foodX - RESTAURANT_INTERIOR_ORIGIN.x,
      seat.foodY - RESTAURANT_INTERIOR_ORIGIN.y,
      seat.foodZ - RESTAURANT_INTERIOR_ORIGIN.z,
    );
    deliveredDishGroup.add(mesh);
    deliveredDishesBySeat.set(seatId, mesh);
  };

  const claimFreePatronSeat = (patronId: string, preferBar: boolean): string | null => {
    const allSeats = restaurantInterior.tableSeats.filter((s) => s.isStool === preferBar);
    const freeSeats = allSeats.filter((s) => {
      const bench = benchSpotById.get(s.id);
      return (
        bench &&
        !bench.occupiedBy &&
        !bench.companionOccupiedBy &&
        !deliveredDishesBySeat.has(s.id)
      );
    });
    const minFreeReserve = preferBar ? 1 : 4;
    if (freeSeats.length <= minFreeReserve) return null;
    const chosen = freeSeats[Math.floor(Math.random() * freeSeats.length)];
    const bench = benchSpotById.get(chosen.id);
    if (bench) {
      bench.occupiedBy = patronId;
    }
    return chosen.id;
  };

  const initialPatronSeeds: {
    id: string;
    seatId: string | null;
    colorIdx: number;
    dishId: RestaurantDishId;
    barDrink: 'limonata' | 'kahve' | 'cay';
    startState: AutonomousPatronState;
    timer: number;
    preferBar: boolean;
  }[] = [
    {
      id: 'rest_patron_0',
      seatId: 'rest_int_chair_1_0',
      colorIdx: 0,
      dishId: 'stew',
      barDrink: 'kahve',
      startState: 'eating',
      timer: 9.5,
      preferBar: false,
    },
    {
      id: 'rest_patron_1',
      seatId: 'rest_int_chair_1_2',
      colorIdx: 1,
      dishId: 'berry_cake',
      barDrink: 'cay',
      startState: 'browsing_menu',
      timer: 2.2,
      preferBar: false,
    },
    {
      id: 'rest_patron_2',
      seatId: 'rest_int_chair_2_1',
      colorIdx: 2,
      dishId: 'roast_chicken',
      barDrink: 'limonata',
      startState: 'eating',
      timer: 13.0,
      preferBar: false,
    },
    {
      id: 'rest_patron_3',
      seatId: 'rest_int_stool_seat_0',
      colorIdx: 4,
      dishId: 'pancakes',
      barDrink: 'limonata',
      startState: 'eating',
      timer: 11.0,
      preferBar: true,
    },
    {
      id: 'rest_patron_4',
      seatId: 'rest_int_chair_5_3',
      colorIdx: 3,
      dishId: 'pancakes',
      barDrink: 'kahve',
      startState: 'entering',
      timer: 0,
      preferBar: false,
    },
    {
      id: 'rest_patron_5',
      seatId: null,
      colorIdx: 5,
      dishId: 'steak',
      barDrink: 'cay',
      startState: 'away',
      timer: 4.5,
      preferBar: true,
    },
  ];

  const autonomousPatrons: AutonomousBeePatron[] = [];
  initialPatronSeeds.forEach((ps, pIdx) => {
    const [outfitColor, accentColor] = PATRON_COLORS[ps.colorIdx % PATRON_COLORS.length];
    const rig = createBeeFolkModel({
      outfitColor,
      accentColor,
      scale: 0.94,
    });
    rig.umbrellaPivot.visible = false;
    restaurantInterior.group.add(rig.root);

    const patron: AutonomousBeePatron = {
      id: ps.id,
      rig,
      state: ps.startState,
      lx: 0,
      lz: 7.45,
      yaw: Math.PI,
      walkPhase: pIdx * 1.1,
      seatId: null,
      isBar: ps.preferBar,
      dishId: ps.dishId,
      barDrink: ps.barDrink,
      timer: ps.timer,
      waitElapsed: 0,
      waypoints: [],
      wpIdx: 0,
      phase: pIdx * 1.45,
      preferBar: ps.preferBar,
    };

    if (ps.seatId) {
      const seat = seatRecordById.get(ps.seatId);
      const bench = benchSpotById.get(ps.seatId);
      if (seat && bench) {
        bench.occupiedBy = ps.id;
        patron.seatId = ps.seatId;
        patron.isBar = seat.isStool;
        if (ps.startState === 'eating' || ps.startState === 'browsing_menu') {
          patron.lx = seat.x - RESTAURANT_INTERIOR_ORIGIN.x;
          patron.lz = seat.z - RESTAURANT_INTERIOR_ORIGIN.z;
          patron.yaw = seat.yaw;
          rig.root.position.set(
            patron.lx,
            seat.y - RESTAURANT_INTERIOR_ORIGIN.y - 0.22,
            patron.lz,
          );
          rig.root.rotation.y = seat.yaw;
          rig.leftLegPivot.rotation.x = -1.36;
          rig.rightLegPivot.rotation.x = -1.36;
          if (ps.startState === 'eating') {
            placeAutonomousPatronDish(ps.seatId, seat.isStool, ps.dishId, ps.barDrink);
          }
        } else {
          rig.root.position.set(0, 0, 7.25);
        }
      }
    } else {
      rig.root.visible = false;
    }

    autonomousPatrons.push(patron);
  });

  const clearInteriorOrders = () => {
    while (deliveredDishGroup.children.length > 0) {
      const child = deliveredDishGroup.children[0];
      deliveredDishGroup.remove(child);
      disposeTransient(child);
    }
    deliveredDishesBySeat.clear();
    bellBounceTimers.clear();
    restaurantInterior.tables.forEach((tbl) => {
      tbl.menuBookMesh.visible = true;
      tbl.bellMesh.position.y = tbl.bellY - RESTAURANT_INTERIOR_ORIGIN.y;
    });
    interiorStaffRigs.forEach((st) => {
      if (st.activeOrder?.carriedDishGroup) {
        st.rig.bodyGroup.remove(st.activeOrder.carriedDishGroup);
        disposeTransient(st.activeOrder.carriedDishGroup);
      }
      st.rig.propGroup.visible = true;
      st.activeOrder = null;
    });
    autonomousPatrons.forEach((p) => {
      if (p.state === 'eating' && p.seatId) {
        placeAutonomousPatronDish(p.seatId, p.isBar, p.dishId, p.barDrink);
      } else if (p.state === 'waiting_order' && p.seatId) {
        p.state = 'ringing_bell';
        p.timer = 0.6;
        p.waitElapsed = 0;
      }
    });
  };

  const staffSpecs: {
    id: string;
    roleType: BeeStaffRole;
    name: string;
    role: string;
    lx: number;
    lz: number;
    yaw: number;
    patrolRoute?: { x: number; z: number }[];
    lines: string[];
  }[] = [
    {
      id: 'rest_staff_head_waiter',
      roleType: 'head_waiter',
      name: 'Baş Garson Arı Bülent',
      role: 'Şef Garson',
      lx: -0.25,
      lz: 4.45,
      yaw: 0.25,
      patrolRoute: [
        { x: -0.25, z: 4.45 },
        { x: -0.25, z: 2.35 },
        { x: -0.25, z: -1.65 },
        { x: 4.25, z: -1.65 },
        { x: 4.25, z: 2.35 },
        { x: -0.25, z: 2.35 },
      ],
      lines: [
        'Denizci Restoranı’na hoş geldiniz! Masanıza oturduğunuzda menü defterinden dilediğiniz yemeği seçip çanı çalabilirsiniz.',
        'Dilerseniz üst kat asma balkona çıkıp salondaki manzaranın tadını da çıkarabilirsiniz!',
      ],
    },
    {
      id: 'rest_staff_waitress',
      roleType: 'waitress',
      name: 'Garson Arı Petek',
      role: 'Servis Garsonu',
      lx: 4.25,
      lz: 2.35,
      yaw: -0.42,
      patrolRoute: [
        { x: 4.25, z: 2.35 },
        { x: 4.25, z: 6.15 },
        { x: -0.25, z: 6.15 },
        { x: -5.35, z: 2.35 },
        { x: -5.35, z: -1.65 },
        { x: -0.25, z: -1.65 },
      ],
      lines: [
        'Masalara bakıp sıcak yemek servisi yapıyorum; çan çaldığınızda hemen yanınızdayım!',
        'Masalardaki kır çiçeklerini her sabah çayır bahçesinden topluyoruz.',
      ],
    },
    {
      id: 'rest_staff_order_waiter',
      roleType: 'order_waiter',
      name: 'Siparişçi Arı Can',
      role: 'Sipariş Garsonu',
      lx: -0.25,
      lz: -1.65,
      yaw: 0.65,
      patrolRoute: [
        { x: -0.25, z: -1.65 },
        { x: 0.4, z: -3.5 },
        { x: 4.25, z: -3.5 },
        { x: 4.25, z: 4.45 },
        { x: -0.25, z: 4.45 },
        { x: -5.35, z: 4.45 },
      ],
      lines: [
        'Menümüzü masadaki defterde veya kara tahtada görebilirsiniz!',
        'Not defterim hazır, ne isterseniz mutfağa hemen iletirim.',
      ],
    },
    {
      id: 'rest_staff_head_chef',
      roleType: 'head_chef',
      name: 'Baş Aşçı Arı Maya',
      role: 'Mutfak Şefi',
      lx: -14.8,
      lz: 2.45,
      yaw: Math.PI,
      patrolRoute: [
        { x: -14.8, z: 2.45 },
        { x: -14.8, z: 1.55 },
        { x: -16.8, z: 2.55 },
        { x: -13.1, z: 2.45 },
      ],
      lines: [
        'Şu sıcak tabağın kokusuna bak! Fırın ekmeğimiz ve et güvecimiz altın renginde pişti.',
        'Mutfağa sadece garsonlarımız ve şeflerimiz girer, siparişleriniz özenle hazırlanıyor!',
      ],
    },
    {
      id: 'rest_staff_bartender',
      roleType: 'bartender',
      name: 'Barmen Arı Aras',
      role: 'Bar Sorumlusu',
      lx: 7.45,
      lz: 0.25,
      yaw: -Math.PI * 0.5,
      lines: [
        'Barın önündeki taburelere oturup limonata, kahve veya demli çayımı deneyebilirsin!',
        'Raflardaki şurupları kendi elimizle bal özünden hazırladık.',
      ],
    },
    {
      id: 'rest_staff_hostess',
      roleType: 'hostess',
      name: 'Hostes Arı Selin',
      role: 'Karşılama Hostesi',
      lx: 1.55,
      lz: 6.65,
      yaw: -0.35,
      lines: [
        'Denizci Restoranı’na hoş geldin! Masalardan birine oturup defterden menüyü seçebilirsin.',
        'Yağmur dışarıda yağarken içeride şömine başında oturmak harika hissettirir!',
      ],
    },
    {
      id: 'rest_staff_grill_chef',
      roleType: 'grill_chef',
      name: 'Izgara Ustası Arı Demir',
      role: 'Ocakbaşı Ustası',
      lx: -12.3,
      lz: 1.65,
      yaw: -Math.PI * 0.72,
      lines: [
        'Taş fırınımızda ve mutfak ocağımızda odun ateşi gürül gürül yanıyor; yemekler tam kıvamında!',
      ],
    },
    {
      id: 'rest_staff_cleaner',
      roleType: 'cleaner',
      name: 'Görevli Arı Nil',
      role: 'Salon Düzeni',
      lx: -5.35,
      lz: 6.15,
      yaw: -0.95,
      patrolRoute: [
        { x: -5.35, z: 6.15 },
        { x: -0.25, z: 6.15 },
        { x: 4.25, z: 6.15 },
        { x: 4.25, z: 0.20 },
        { x: -0.25, z: 0.20 },
        { x: -5.35, z: 0.20 },
      ],
      lines: [
        'Meşe yer döşemelerini her saat başı silip parlatıyorum, salonumuz pırıl pırıl!',
      ],
    },
  ];

  interface WaiterActiveOrder {
    seatId: string;
    dishId: RestaurantDishId;
    serveLx: number;
    serveLz: number;
    faceSeatLx: number;
    faceSeatLz: number;
    foodLocalX: number;
    foodLocalY: number;
    foodLocalZ: number;
    phase: 'to_table' | 'taking_order' | 'to_kitchen' | 'cooking' | 'returning' | 'delivering';
    waypoints: { x: number; z: number }[];
    wpIdx: number;
    stageTimer: number;
    kitchenElapsed: number;
    carriedDishGroup: THREE.Group | null;
    onArrive: (waiterName: string, waiterRole: string) => void;
    onDeliver: (waiterName: string, waiterRole: string) => void;
  }

  interface InteriorStaffEntry {
    actor: MeadowResidentActor;
    rig: BeeStaffRig;
    roleType: BeeStaffRole;
    baseYaw: number;
    lx: number;
    lz: number;
    patrolRoute?: { x: number; z: number }[];
    routeIdx: number;
    routeWait: number;
    walkPhase: number;
    activeOrder: WaiterActiveOrder | null;
  }

  const interiorResidents: MeadowResidentActor[] = [];
  const interiorStaffRigs: InteriorStaffEntry[] = [];

  staffSpecs.forEach((sp) => {
    const rig = createBeeStaffModel(sp.roleType, 0.98);
    rig.root.position.set(sp.lx, 0, sp.lz);
    rig.root.rotation.y = sp.yaw;
    restaurantInterior.group.add(rig.root);

    const wx = RESTAURANT_INTERIOR_ORIGIN.x + sp.lx;
    const wy = RESTAURANT_INTERIOR_ORIGIN.y;
    const wz = RESTAURANT_INTERIOR_ORIGIN.z + sp.lz;
    const actor: MeadowResidentActor = {
      id: sp.id,
      name: sp.name,
      role: sp.role,
      rig,
      x: wx,
      y: wy,
      z: wz,
      yaw: sp.yaw,
      patrolA: { x: wx, z: wz },
      patrolB: { x: wx, z: wz },
      goingToB: false,
      waitTimer: 0,
      walkPhase: 0,
      lines: sp.lines,
      lineCursor: 0,
      stationary: !sp.patrolRoute,
      disabled: false,
      essential: true,
    };
    interiorResidents.push(actor);
    interiorStaffRigs.push({
      actor,
      rig,
      roleType: sp.roleType,
      baseYaw: sp.yaw,
      lx: sp.lx,
      lz: sp.lz,
      patrolRoute: sp.patrolRoute,
      routeIdx: 0,
      routeWait: 0,
      walkPhase: 0,
      activeOrder: null,
    });

    interiorInteractables.push({
      id: sp.id,
      x: wx,
      y: wy,
      z: wz,
      radius: 2.25,
      consumed: false,
      prompt: {
        id: sp.id,
        label: `${sp.name} ile Konuş`,
        sublabel: sp.role,
        kind: 'npc',
      },
      storyTitle: sp.name,
      storyText: sp.lines[0],
      zoneName: 'Denizciler Çayırı',
    });
  });

  const buildTableWaypoints = (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): { x: number; z: number }[] => {
    const pts: { x: number; z: number }[] = [];
    const aisleZ = 2.35;
    // Exit kitchen first if currently inside kitchen
    if (fromX < -8.6) {
      pts.push({ x: -8.92, z: 5.4 }, { x: -6.4, z: 5.4 }, { x: -5.35, z: aisleZ });
    }
    const spineX =
      Math.abs(fromX - -0.25) < Math.abs(fromX - 4.25) && Math.abs(fromX - -0.25) < Math.abs(fromX - -5.35)
        ? -0.25
        : fromX > 2.0
          ? 4.25
          : -5.35;
    if (Math.hypot(fromX - toX, fromZ - toZ) > 3.0) {
      pts.push({ x: spineX, z: aisleZ });
      const targetSpineX = toX > 2.0 ? 4.25 : toX < -2.0 ? -5.35 : -0.25;
      if (targetSpineX !== spineX) {
        pts.push({ x: targetSpineX, z: aisleZ });
      }
      pts.push({ x: targetSpineX, z: toZ });
    }
    pts.push({ x: toX, z: toZ });
    return pts;
  };

  // Dedicated Outdoor Terrace Bee Waiter who exits through tavern front oak doors to serve terrace guests
  const outdoorWaiterRig = createBeeStaffModel('waitress', 0.98);
  outdoorWaiterRig.root.visible = false;
  group.add(outdoorWaiterRig.root);

  interface OutdoorWaiterOrder {
    seatId: string;
    dishId: RestaurantDishId;
    serveX: number;
    serveZ: number;
    faceSeatX: number;
    faceSeatZ: number;
    foodX: number;
    foodY: number;
    foodZ: number;
    phase:
      | 'emerging'
      | 'taking_order'
      | 'returning_inside'
      | 'cooking'
      | 'serving_out'
      | 'delivering'
      | 'going_home';
    waypoints: { x: number; z: number }[];
    wpIdx: number;
    stageTimer: number;
    kitchenElapsed: number;
    carriedDishGroup: THREE.Group | null;
    onArrive: (waiterName: string, waiterRole: string) => void;
    onDeliver: (waiterName: string, waiterRole: string) => void;
  }

  let outdoorWaiterState: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    walkPhase: number;
    order: OutdoorWaiterOrder | null;
  } = {
    x: tavernDoorWorldPos.x,
    y: tavernDoorWorldPos.y,
    z: tavernSpZ + 1.25,
    yaw: 0,
    walkPhase: 0,
    order: null,
  };

  const buildOutdoorTerraceWaypoints = (
    fromInside: boolean,
    serveX: number,
    serveZ: number,
  ): { x: number; z: number }[] => {
    const doorWx = tavernDoorWorldPos.x;
    const stepEntryX = tavernSpX - 3.52;
    const outPath: { x: number; z: number }[] = [
      { x: doorWx, z: tavernSpZ + 2.25 },
      { x: doorWx, z: tavernSpZ + 3.48 },
      { x: stepEntryX, z: tavernSpZ + 3.48 },
      { x: stepEntryX, z: tavernSpZ + 2.35 },
      { x: serveX, z: serveZ },
    ];
    if (fromInside) return outPath;
    return [
      { x: stepEntryX, z: tavernSpZ + 2.35 },
      { x: stepEntryX, z: tavernSpZ + 3.48 },
      { x: doorWx, z: tavernSpZ + 3.48 },
      { x: doorWx, z: tavernSpZ + 2.25 },
      { x: doorWx, z: tavernSpZ + 1.25 },
    ];
  };

  const dispatchWaiterOrder: SailorMeadowWorldScene['dispatchWaiterOrder'] = (
    seatId,
    dishId,
    onWaiterArriveAtTable,
    onDeliverDish,
  ) => {
    const extMeta = outdoorSeatMetaById.get(seatId);
    if (extMeta) {
      if (outdoorWaiterState.order?.carriedDishGroup) {
        outdoorWaiterRig.bodyGroup.remove(outdoorWaiterState.order.carriedDishGroup);
      }
      outdoorWaiterRig.propGroup.visible = true;
      outdoorWaiterState.x = tavernDoorWorldPos.x;
      outdoorWaiterState.y = tavernDoorWorldPos.y;
      outdoorWaiterState.z = tavernSpZ + 1.25;
      outdoorWaiterState.yaw = 0;
      outdoorWaiterState.order = {
        seatId,
        dishId,
        serveX: extMeta.serveX,
        serveZ: extMeta.serveZ,
        faceSeatX: extMeta.seatX,
        faceSeatZ: extMeta.seatZ,
        foodX: extMeta.foodX,
        foodY: extMeta.foodY,
        foodZ: extMeta.foodZ,
        phase: 'emerging',
        waypoints: buildOutdoorTerraceWaypoints(true, extMeta.serveX, extMeta.serveZ),
        wpIdx: 0,
        stageTimer: 0,
        kitchenElapsed: 0,
        carriedDishGroup: null,
        onArrive: onWaiterArriveAtTable,
        onDeliver: onDeliverDish,
      };
      return true;
    }

    const seat = seatRecordById.get(seatId);
    if (!seat || seat.isStool) return false;
    const table = tableRecordById.get(seat.tableId);
    if (!table) return false;

    const tlx = table.x - RESTAURANT_INTERIOR_ORIGIN.x;
    const tlz = table.z - RESTAURANT_INTERIOR_ORIGIN.z;
    const seatLx = seat.x - RESTAURANT_INTERIOR_ORIGIN.x;
    const seatLz = seat.z - RESTAURANT_INTERIOR_ORIGIN.z;
    const serveLx = tlx + (seatLx < tlx ? -1.42 : 1.42);
    const serveLz = tlz;

    const waiterPool = interiorStaffRigs.filter(
      (st) =>
        st.roleType === 'head_waiter' ||
        st.roleType === 'waitress' ||
        st.roleType === 'order_waiter',
    );
    const freeWaiters = waiterPool.filter((st) => !st.activeOrder);
    const candidates = freeWaiters.length > 0 ? freeWaiters : waiterPool;
    if (candidates.length === 0) return false;

    let chosen = candidates[0];
    let bestDist = Infinity;
    for (const st of candidates) {
      const d = Math.hypot(st.lx - serveLx, st.lz - serveLz);
      if (d < bestDist) {
        bestDist = d;
        chosen = st;
      }
    }

    if (chosen.activeOrder?.carriedDishGroup) {
      chosen.rig.bodyGroup.remove(chosen.activeOrder.carriedDishGroup);
      chosen.rig.propGroup.visible = true;
    }

    chosen.activeOrder = {
      seatId,
      dishId,
      serveLx,
      serveLz,
      faceSeatLx: seatLx,
      faceSeatLz: seatLz,
      foodLocalX: seat.foodX - RESTAURANT_INTERIOR_ORIGIN.x,
      foodLocalY: seat.foodY - RESTAURANT_INTERIOR_ORIGIN.y,
      foodLocalZ: seat.foodZ - RESTAURANT_INTERIOR_ORIGIN.z,
      phase: 'to_table',
      waypoints: buildTableWaypoints(chosen.lx, chosen.lz, serveLx, serveLz),
      wpIdx: 0,
      stageTimer: 0,
      kitchenElapsed: 0,
      carriedDishGroup: null,
      onArrive: onWaiterArriveAtTable,
      onDeliver: onDeliverDish,
    };
    return true;
  };

  // 11d. Dedicated Teleportable Liman Kafe Interior, Barista Bee, Cafe Waiter Bee & Coffee/Tea Patrons
  const cafeInterior = createSailorMeadowCafeInterior(textures, CAFE_INTERIOR_ORIGIN);
  cafeInterior.group.visible = false;
  group.add(cafeInterior.group);

  let cafeInteriorOpen = false;
  const setCafeInteriorOpen = (open: boolean) => {
    cafeInteriorOpen = open;
    cafeInterior.group.visible = open;
  };

  const cafeColliders: WorldCollider[] = [
    ...cafeInterior.localColliders,
    createBoxCollider({
      id: 'cafe_int_wall_n',
      cx: CAFE_INTERIOR_ORIGIN.x,
      cz: CAFE_INTERIOR_ORIGIN.z - 8.2,
      halfW: 8.6,
      halfD: 0.35,
      minY: CAFE_INTERIOR_ORIGIN.y,
      maxY: CAFE_INTERIOR_ORIGIN.y + 6.5,
      walkableTop: false,
      cameraBlocking: true,
    }),
    createBoxCollider({
      id: 'cafe_int_wall_s',
      cx: CAFE_INTERIOR_ORIGIN.x,
      cz: CAFE_INTERIOR_ORIGIN.z + 8.2,
      halfW: 8.6,
      halfD: 0.35,
      minY: CAFE_INTERIOR_ORIGIN.y,
      maxY: CAFE_INTERIOR_ORIGIN.y + 6.5,
      walkableTop: false,
      cameraBlocking: true,
    }),
    createBoxCollider({
      id: 'cafe_int_wall_w',
      cx: CAFE_INTERIOR_ORIGIN.x - 8.2,
      cz: CAFE_INTERIOR_ORIGIN.z,
      halfW: 0.35,
      halfD: 8.6,
      minY: CAFE_INTERIOR_ORIGIN.y,
      maxY: CAFE_INTERIOR_ORIGIN.y + 6.5,
      walkableTop: false,
      cameraBlocking: true,
    }),
    createBoxCollider({
      id: 'cafe_int_wall_e',
      cx: CAFE_INTERIOR_ORIGIN.x + 8.2,
      cz: CAFE_INTERIOR_ORIGIN.z,
      halfW: 0.35,
      halfD: 8.6,
      minY: CAFE_INTERIOR_ORIGIN.y,
      maxY: CAFE_INTERIOR_ORIGIN.y + 6.5,
      walkableTop: false,
      cameraBlocking: true,
    }),
  ];

  const cafeInteractables: WorldInteractable[] = [
    {
      id: 'meadow_cafe_exit_door',
      x: CAFE_INTERIOR_ORIGIN.x,
      y: CAFE_INTERIOR_ORIGIN.y,
      z: CAFE_INTERIOR_ORIGIN.z + 7.25,
      radius: 2.35,
      consumed: false,
      prompt: {
        id: 'meadow_cafe_exit_door',
        label: 'Kafeden Çık',
        sublabel: 'Denizciler Çayırı’na dön',
        kind: 'cafe_exit',
      },
      storyTitle: 'Liman Kafe',
      storyText: 'Denizciler Çayırı’nın sahil caddesine çıktın.',
      zoneName: 'Denizciler Çayırı',
    },
  ];

  const cafeSeatRecordById = new Map(cafeInterior.tableSeats.map((s) => [s.id, s]));
  const cafeBenchSpotById = new Map<string, BenchSpot>();
  cafeInterior.tableSeats.forEach((seat) => {
    const benchSpot: BenchSpot = {
      id: seat.id,
      x: seat.x,
      y: seat.y,
      z: seat.z,
      yaw: seat.yaw,
      isWideBench: false,
      isCafeSeat: true,
      occupiedBy: null,
      companionOccupiedBy: null,
      permissionGrantedBy: null,
    };
    cafeBenchSpotById.set(seat.id, benchSpot);
    cafeInteractables.push({
      id: seat.id,
      x: seat.x,
      y: CAFE_INTERIOR_ORIGIN.y,
      z: seat.z,
      radius: 1.55,
      consumed: false,
      prompt: {
        id: seat.id,
        label: seat.isStool ? 'Tezgah Taburesine Otur' : 'Kafe Masasına Otur',
        sublabel: 'Taze kahve veya demli çay sipariş et',
        kind: 'bench',
      },
      storyTitle: 'Liman Kafe',
      storyText: seat.isStool
        ? 'Kahve barının önündeki tabureye oturdun. Kahve veya çay seçebilirsin.'
        : 'Şömine ışığındaki ahşap kafe masasına oturdun. Kahve veya çay sipariş edebilirsin.',
      zoneName: 'Denizciler Çayırı',
      benchSpot,
    });
  });

  const cafeDeliveredDrinkGroup = new THREE.Group();
  cafeInterior.group.add(cafeDeliveredDrinkGroup);
  const cafeDeliveredDrinksBySeat = new Map<string, THREE.Group>();

  const clearCafeDeliveredDrink = (seatId: string) => {
    const existing = cafeDeliveredDrinksBySeat.get(seatId);
    if (existing) {
      cafeDeliveredDrinkGroup.remove(existing);
      disposeTransient(existing);
      cafeDeliveredDrinksBySeat.delete(seatId);
    }
  };

  const placeCafeBarDrink = (seatId: string, drink: 'kahve' | 'cay') => {
    const seat = cafeSeatRecordById.get(seatId);
    if (!seat) return;
    clearCafeDeliveredDrink(seatId);
    const mesh = createBarPatronDrinkMesh(drink);
    mesh.position.set(
      seat.foodX - CAFE_INTERIOR_ORIGIN.x,
      seat.foodY - CAFE_INTERIOR_ORIGIN.y,
      seat.foodZ - CAFE_INTERIOR_ORIGIN.z,
    );
    cafeDeliveredDrinkGroup.add(mesh);
    cafeDeliveredDrinksBySeat.set(seatId, mesh);
  };

  // Register indoor talk interactables & initialize Old Bee Mike's autonomous living routine
  interiorInteractables.push(oldMikeRestInteractable);
  cafeInteractables.push(oldMikeCafeInteractable);
  const marketVendorActor = residents.find((res) => res.id === 'meadow_npc_bakkal');
  const patioMetaForMike = outdoorSeatMetaById.get('rest_ext_chair_0_1');
  oldMikeRoutine = createOldMikeRoutine({
    rig: oldCarpenterRig,
    actor: oldCarpenterActor,
    exteriorGroup: group,
    mikeHouseGroup: mikeHouseInterior.group,
    cafeGroup: cafeInterior.group,
    restaurantGroup: restaurantInterior.group,
    mikeHouseOrigin: MIKE_HOUSE_INTERIOR_ORIGIN,
    cafeOrigin: CAFE_INTERIOR_ORIGIN,
    restaurantOrigin: RESTAURANT_INTERIOR_ORIGIN,
    mikeHouseInterior,
    exteriorGroundHeightAt: meadowGroundHeightAt,
    villageY,
    summitHousePos: SUMMIT_HOUSE_POS,
    waterWellPos: WATER_WELL_POS,
    appleTrees: summitOrchardAppleCoords.map(([x, z]) => ({ x, z })),
    roadSamples: MEADOW_ROAD_SAMPLES,
    cafeDoorExt: { x: -13.23, z: 11.05 },
    cafeDoorLocal: { x: 0, z: 6.45 },
    cafeSeats: cafeInterior.tableSeats,
    cafeBenchById: cafeBenchSpotById,
    restDoorExt: { x: 15.75, z: 11.15 },
    restDoorLocal: { x: 0, z: 6.65 },
    restSeats: restaurantInterior.tableSeats,
    restBenchById: benchSpotById,
    restPatioSeat: patioMetaForMike
      ? {
          x: patioMetaForMike.seatX,
          y: villageY + 0.78,
          z: patioMetaForMike.seatZ,
          yaw: Math.PI,
          foodX: patioMetaForMike.foodX,
          foodY: patioMetaForMike.foodY,
          foodZ: patioMetaForMike.foodZ,
          benchSpot: restPatioRoutineBench,
        }
      : {
          x: 9.64,
          y: villageY + 0.78,
          z: 8.44,
          yaw: Math.PI,
          foodX: 9.64,
          foodY: villageY + 1.07,
          foodZ: 8.02,
          benchSpot: restPatioRoutineBench,
        },
    marketStandExt: { x: 14.95, z: -4.55 },
    marketVendorPos: { x: 14.85, z: -9.38 },
    onGreetMarketVendor: (mx, mz) => {
      if (marketVendorActor) {
        marketVendorActor.waitTimer = 6.5;
        marketVendorActor.yaw = Math.atan2(mx - marketVendorActor.x, mz - marketVendorActor.z);
      }
    },
    triggerWellBucketDraw,
    extInteractable: oldMikeExtInteractable,
    houseInteractable: oldMikeHouseInteractable,
    cafeInteractable: oldMikeCafeInteractable,
    restInteractable: oldMikeRestInteractable,
  });

  // Barista Bee (Kafeci Ela) behind the cafe counter & Waiter Bee (Garson Arı Köpük) serving cafe tables
  const cafeBaristaRig = createBeeFolkModel({
    outfitColor: 0xd97706,
    accentColor: 0xfef3c7,
    hatColor: 0xffffff,
    scale: 0.98,
  });
  cafeBaristaRig.umbrellaPivot.visible = false;
  cafeBaristaRig.root.position.set(0.65, 0, -6.75);
  cafeBaristaRig.root.rotation.y = 0;
  cafeInterior.group.add(cafeBaristaRig.root);

  const cafeBaristaActor: MeadowResidentActor = {
    id: 'meadow_cafe_barista',
    name: 'Kafeci Ela',
    role: 'Liman Kafe Baristası',
    rig: cafeBaristaRig,
    x: CAFE_INTERIOR_ORIGIN.x + 0.65,
    y: CAFE_INTERIOR_ORIGIN.y,
    z: CAFE_INTERIOR_ORIGIN.z - 6.75,
    yaw: 0,
    patrolA: { x: CAFE_INTERIOR_ORIGIN.x + 0.65, z: CAFE_INTERIOR_ORIGIN.z - 6.75 },
    patrolB: { x: CAFE_INTERIOR_ORIGIN.x + 0.65, z: CAFE_INTERIOR_ORIGIN.z - 6.75 },
    goingToB: false,
    waitTimer: 0,
    walkPhase: 0,
    lines: [
      'Liman Kafe’ye hoş geldin! Tezgahımızda sıcacık taze çekilmiş kahve ve demli çay her daim hazır.',
      'Masalardan birine oturup sipariş verirsen garsonumuz hemen masana getirir!',
    ],
    lineCursor: 0,
    stationary: true,
    disabled: false,
    essential: true,
    vendorMenu: 'cafe',
  };

  const cafeWaiterRig = createBeeStaffModel('order_waiter', 0.96);
  cafeWaiterRig.umbrellaPivot.visible = false;
  cafeWaiterRig.root.position.set(-0.2, 0, -2.8);
  cafeWaiterRig.root.rotation.y = 0.2;
  cafeInterior.group.add(cafeWaiterRig.root);

  const cafeWaiterActor: MeadowResidentActor = {
    id: 'meadow_cafe_waiter',
    name: 'Garson Arı Köpük',
    role: 'Kafe Garsonu',
    rig: cafeWaiterRig,
    x: CAFE_INTERIOR_ORIGIN.x - 0.2,
    y: CAFE_INTERIOR_ORIGIN.y,
    z: CAFE_INTERIOR_ORIGIN.z - 2.8,
    yaw: 0.2,
    patrolA: { x: CAFE_INTERIOR_ORIGIN.x - 0.2, z: CAFE_INTERIOR_ORIGIN.z - 2.8 },
    patrolB: { x: CAFE_INTERIOR_ORIGIN.x - 0.2, z: CAFE_INTERIOR_ORIGIN.z - 2.8 },
    goingToB: false,
    waitTimer: 0,
    walkPhase: 0,
    lines: [
      'Hoş geldiniz efendim! Şömine başında oturup taze kahve veya demli çay sipariş edebilirsiniz.',
      'Tezgahımızdaki bakır cezvelerde kahvemiz tam kıvamında kaynıyor!',
    ],
    lineCursor: 0,
    stationary: false,
    disabled: false,
    essential: true,
  };

  const cafeResidents: MeadowResidentActor[] = [cafeBaristaActor, cafeWaiterActor];
  cafeResidents.forEach((cr) => {
    cafeInteractables.push({
      id: cr.id,
      x: cr.x,
      y: cr.y,
      z: cr.z,
      radius: 2.25,
      consumed: false,
      prompt: {
        id: cr.id,
        label: `${cr.name} ile Konuş`,
        sublabel: cr.role,
        kind: 'npc',
      },
      storyTitle: cr.name,
      storyText: cr.lines[0],
      zoneName: 'Denizciler Çayırı',
    });
  });

  // Autonomous cozy Cafe Patrons enjoying Coffee & Tea
  const cafePatronSeeds: {
    seatId: string;
    drink: 'kahve' | 'cay';
    outfitColor: number;
    accentColor: number;
  }[] = [
    { seatId: 'cafe_int_chair_0_0', drink: 'kahve', outfitColor: 0x0ea5e9, accentColor: 0xfde047 },
    { seatId: 'cafe_int_chair_3_2', drink: 'cay', outfitColor: 0x16a34a, accentColor: 0xfef08a },
    { seatId: 'cafe_int_stool_0', drink: 'kahve', outfitColor: 0x9333ea, accentColor: 0xfed7aa },
  ];
  const cafePatrons: { rig: BeeFolkRig; drink: 'kahve' | 'cay'; phase: number }[] = [];
  cafePatronSeeds.forEach((ps, pIdx) => {
    const seat = cafeSeatRecordById.get(ps.seatId);
    const bench = cafeBenchSpotById.get(ps.seatId);
    if (!seat || !bench) return;
    bench.occupiedBy = `cafe_patron_${pIdx}`;
    const pRig = createBeeFolkModel({
      outfitColor: ps.outfitColor,
      accentColor: ps.accentColor,
      scale: 0.94,
    });
    pRig.umbrellaPivot.visible = false;
    pRig.root.position.set(
      seat.x - CAFE_INTERIOR_ORIGIN.x,
      seat.y - CAFE_INTERIOR_ORIGIN.y - 0.22,
      seat.z - CAFE_INTERIOR_ORIGIN.z,
    );
    pRig.root.rotation.y = seat.yaw;
    pRig.leftLegPivot.rotation.x = -1.36;
    pRig.rightLegPivot.rotation.x = -1.36;
    cafeInterior.group.add(pRig.root);
    placeCafeBarDrink(ps.seatId, ps.drink);
    cafePatrons.push({ rig: pRig, drink: ps.drink, phase: pIdx * 1.9 });
  });

  const CAFE_TABLE_CENTERS: Record<string, { lx: number; lz: number }> = {
    cafe_table_0: { lx: -3.0, lz: 2.8 },
    cafe_table_1: { lx: 2.6, lz: 2.8 },
    cafe_table_2: { lx: -3.0, lz: -1.6 },
    cafe_table_3: { lx: 2.6, lz: -1.6 },
  };
  const buildCafeWaypoints = (
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
  ): { x: number; z: number }[] => {
    const pts: { x: number; z: number }[] = [];
    const midAisleZ = 0.6;
    const centerAisleX = -0.2;
    const laneX = fromX > 3.6 ? 4.9 : fromX < -4.0 ? -5.1 : centerAisleX;
    const targetLaneX = toX > 3.6 ? 4.9 : toX < -4.0 ? -5.1 : centerAisleX;
    if (Math.hypot(fromX - toX, fromZ - toZ) > 2.4) {
      pts.push({ x: laneX, z: fromZ > 4.0 ? 5.2 : fromZ < -3.2 ? -3.6 : midAisleZ });
      if (laneX !== targetLaneX) {
        pts.push({ x: laneX, z: midAisleZ }, { x: targetLaneX, z: midAisleZ });
      }
      pts.push({ x: targetLaneX, z: toZ });
    }
    pts.push({ x: toX, z: toZ });
    return pts;
  };

  interface CafeWaiterOrder {
    seatId: string;
    drink: 'kahve' | 'cay';
    serveLx: number;
    serveLz: number;
    faceSeatLx: number;
    faceSeatLz: number;
    foodLocalX: number;
    foodLocalY: number;
    foodLocalZ: number;
    phase: 'to_table' | 'taking_order' | 'to_counter' | 'brewing' | 'returning' | 'delivering';
    waypoints: { x: number; z: number }[];
    wpIdx: number;
    stageTimer: number;
    carriedDrinkGroup: THREE.Group | null;
    onArrive: (waiterName: string, waiterRole: string) => void;
    onDeliver: (waiterName: string, waiterRole: string) => void;
  }

  const cafeWaiterState: {
    lx: number;
    lz: number;
    walkPhase: number;
    patrolRoute: { x: number; z: number }[];
    routeIdx: number;
    routeWait: number;
    activeOrder: CafeWaiterOrder | null;
  } = {
    lx: -0.2,
    lz: -2.8,
    walkPhase: 0,
    patrolRoute: [
      { x: -0.2, z: -3.5 },
      { x: -0.2, z: 0.6 },
      { x: -0.2, z: 4.9 },
      { x: -5.1, z: 4.9 },
      { x: -5.1, z: 0.6 },
      { x: -0.2, z: 0.6 },
      { x: 4.9, z: 0.6 },
      { x: 4.9, z: 4.9 },
    ],
    routeIdx: 0,
    routeWait: 1.0,
    activeOrder: null,
  };

  const dispatchCafeWaiterOrder: SailorMeadowWorldScene['dispatchCafeWaiterOrder'] = (
    seatId,
    drink,
    onWaiterArriveAtTable,
    onDeliverDrink,
  ) => {
    const seat = cafeSeatRecordById.get(seatId);
    if (!seat || seat.isStool) return false;
    const tblCenter = CAFE_TABLE_CENTERS[seat.tableId];
    if (!tblCenter) return false;

    const seatLx = seat.x - CAFE_INTERIOR_ORIGIN.x;
    const seatLz = seat.z - CAFE_INTERIOR_ORIGIN.z;
    const serveLx = seatLx < tblCenter.lx ? tblCenter.lx - 1.55 : tblCenter.lx + 1.55;
    const serveLz = tblCenter.lz;

    if (cafeWaiterState.activeOrder?.carriedDrinkGroup) {
      cafeWaiterRig.bodyGroup.remove(cafeWaiterState.activeOrder.carriedDrinkGroup);
    }
    cafeWaiterRig.propGroup.visible = true;

    cafeWaiterState.activeOrder = {
      seatId,
      drink,
      serveLx,
      serveLz,
      faceSeatLx: seatLx,
      faceSeatLz: seatLz,
      foodLocalX: seat.foodX - CAFE_INTERIOR_ORIGIN.x,
      foodLocalY: seat.foodY - CAFE_INTERIOR_ORIGIN.y,
      foodLocalZ: seat.foodZ - CAFE_INTERIOR_ORIGIN.z,
      phase: 'to_table',
      waypoints: buildCafeWaypoints(cafeWaiterState.lx, cafeWaiterState.lz, serveLx, serveLz),
      wpIdx: 0,
      stageTimer: 0,
      carriedDrinkGroup: null,
      onArrive: onWaiterArriveAtTable,
      onDeliver: onDeliverDrink,
    };
    return true;
  };

  const clearCafeOrders = () => {
    cafeDeliveredDrinksBySeat.forEach((mesh, seatId) => {
      if (!cafePatronSeeds.some((ps) => ps.seatId === seatId)) {
        cafeDeliveredDrinkGroup.remove(mesh);
        disposeTransient(mesh);
        cafeDeliveredDrinksBySeat.delete(seatId);
      }
    });
    if (cafeWaiterState.activeOrder?.carriedDrinkGroup) {
      cafeWaiterRig.bodyGroup.remove(cafeWaiterState.activeOrder.carriedDrinkGroup);
      disposeTransient(cafeWaiterState.activeOrder.carriedDrinkGroup);
    }
    cafeWaiterRig.propGroup.visible = true;
    cafeWaiterState.activeOrder = null;
  };

  // 12. Sky Seagulls circling over the long pier and harbor ships (14 total: 4 low / 10 medium / 14 high)
  const gulls: SeagullRig[] = [];
  const gullCenters: [number, number, number, number][] = [
    [0, 42, 18, 9.5],
    [-22, 28, 15, 11.0],
    [24, 34, 16, 10.2],
    [0, 66, 20, 8.8],
    [-38, 22, 18, 12.0],
    [38, 26, 17, 11.4],
    [-14, 54, 14, 9.8],
    [16, 56, 15, 10.6],
    [-52, 18, 20, 12.8],
    [54, 20, 19, 12.2],
    [-28, -10, 22, 14.5],
    [30, -14, 22, 14.0],
    [-8, 78, 18, 9.2],
    [12, 82, 16, 10.4],
  ];
  gullCenters.forEach(([cx, cz, rad, gy], idx) => {
    const g = createSeagullModel();
    g.root.scale.setScalar(1.22);
    group.add(g.root);
    gulls.push({
      ...g,
      baseMode: 'fly',
      mode: 'fly',
      centerX: cx,
      centerZ: cz,
      orbitRx: rad,
      orbitRz: rad * 0.65,
      baseY: gy,
      speed: (idx % 2 === 0 ? 1 : -1) * 0.36,
      phase: idx * 1.5,
      walkTargetX: cx,
      walkTargetZ: cz,
      peckTimer: 0,
      fleeTimer: 0,
      startlePause: 0,
      vx: 0,
      vz: 0,
    });
  });

  // 13. Pooled Evening Point Lights (CaptainShip has 1 + 2 here = 3 PointLights max!) & Emissive Day-Night Sync
  const emissiveControls: {
    mat: THREE.MeshStandardMaterial;
    dayIntensity: number;
    nightIntensity: number;
  }[] = [];
  const lightControls: {
    light: THREE.PointLight;
    dayIntensity: number;
    nightIntensity: number;
  }[] = [];
  const seenMats = new Set<THREE.Material>();

  group.traverse((obj) => {
    if ((obj as THREE.PointLight).isPointLight) {
      const pl = obj as THREE.PointLight;
      lightControls.push({
        light: pl,
        dayIntensity: pl.intensity,
        nightIntensity: pl.intensity * 1.9,
      });
    } else if ((obj as THREE.Mesh).isMesh) {
      const mat = (obj as THREE.Mesh).material;
      if (
        mat &&
        !Array.isArray(mat) &&
        mat instanceof THREE.MeshStandardMaterial &&
        !seenMats.has(mat) &&
        mat.emissiveIntensity > 0.3
      ) {
        seenMats.add(mat);
        emissiveControls.push({
          mat,
          dayIntensity: Math.min(mat.emissiveIntensity, 0.32),
          nightIntensity: Math.max(mat.emissiveIntensity * 1.75, 1.9),
        });
      }
    }
  });

  // Pooled dynamic street/house warm lighting + meadow storm drain runoff, puddles & pier splashes
  streetLightAnchors.push(
    { x: 0, y: 4.8, z: 15.0, groundY: 1.46, radius: 5.4, intensity: 3.1, color: 0xffcf77 },
    { x: 0, y: 4.8, z: -18.0, groundY: 1.45, radius: 5.0, intensity: 2.8, color: 0xffc971 },
    {
      x: SUMMIT_HOUSE_POS.x - 1.9,
      y: SUMMIT_HOUSE_POS.y + 2.35,
      z: SUMMIT_HOUSE_POS.z + 3.45,
      groundY: SUMMIT_HOUSE_POS.y,
      radius: 4.5,
      intensity: 2.6,
      color: 0xffc96b,
    },
    {
      x: SUMMIT_HOUSE_POS.x - 4.2,
      y: SUMMIT_HOUSE_POS.y + 1.25,
      z: SUMMIT_HOUSE_POS.z + 6.45,
      groundY: SUMMIT_HOUSE_POS.y,
      radius: 3.8,
      intensity: 2.2,
      color: 0xffc96b,
    },
  );
  const meadowLightPool = createPooledStreetLighting(group, streetLightAnchors, isMobileMeadow);
  const meadowRainFx = createWorldRainAndPuddleEffects({
    parentGroup: group,
    puddles,
    roofDrips,
    flowStreams: meadowFlowStreams,
    drainSwirls,
    woodenDecks: meadowWoodenDecks,
    isMobileGpu: isMobileMeadow,
    enableDripDrops: true,
  });

  let currentNightFactor = 0;
  const setNightFactor = (nightMix: number) => {
    const k = THREE.MathUtils.clamp(nightMix, 0, 1);
    currentNightFactor = k;
    for (let i = 0; i < emissiveControls.length; i++) {
      const e = emissiveControls[i];
      e.mat.emissiveIntensity = THREE.MathUtils.lerp(e.dayIntensity, e.nightIntensity, k);
    }
    for (let i = 0; i < lightControls.length; i++) {
      const lc = lightControls[i];
      lc.light.intensity = THREE.MathUtils.lerp(lc.dayIntensity, lc.nightIntensity, k);
    }
  };

  const setGraphicsOptions = (opts: WorldGraphicsOptions) => {
    meadowGrassDetail = opts.grassDetail;
    meadowSandDetail =
      opts.sandDetail ?? (opts.grassDetail === 'extra' ? 'ultra' : opts.grassDetail);
    useGrassTex = true;
    useTerrainTex = opts.terrainTextures;
    syncMeadowSurfaceTextures();
    if (terrainShaderRef?.uniforms.uUseGrassTex) {
      terrainShaderRef.uniforms.uUseGrassTex.value = 1.0;
    }
    if (terrainShaderRef?.uniforms.uUseTerrainTex) {
      terrainShaderRef.uniforms.uUseTerrainTex.value = useTerrainTex ? 1.0 : 0.0;
    }
    const nextBump = opts.terrainTextures ? textures.sandBump : null;
    if (terrainMat.bumpMap !== nextBump) {
      terrainMat.bumpMap = nextBump;
      terrainMat.needsUpdate = true;
    }
    const nextRockTex = opts.terrainTextures ? textures.rockSurface : null;
    if (rockMat.map !== nextRockTex) {
      rockMat.map = nextRockTex;
      rockMat.bumpMap = nextRockTex;
      rockMat.color.setHex(opts.terrainTextures ? 0xffffff : 0x7b8390);
      rockMat.needsUpdate = true;
    }

    const useTreeTextures = opts.treeTextures ?? opts.highQualityTextures;
    applyTreeTextureQuality(group, textures, useTreeTextures);
    const useHouseTextures = opts.houseTextures ?? opts.highQualityTextures;
    applyHouseTextureQuality(group, textures, useHouseTextures);

    if (opts.grassDetail === 'low') {
      grassMesh.visible = false;
      meadowFlowerInst.visible = false;
      meadowExtraBushes.visible = false;
      meadowInsects.mesh.visible = false;
    } else if (opts.grassDetail === 'medium') {
      grassMesh.visible = true;
      grassMesh.count = Math.min(placedGrass, 480);
      meadowFlowerInst.visible = true;
      meadowFlowerInst.count = Math.min(placedFlowers, 70);
      meadowExtraBushes.visible = false;
      meadowInsects.mesh.visible = false;
    } else if (opts.grassDetail === 'high') {
      grassMesh.visible = true;
      grassMesh.count = Math.min(placedGrass, meadowStandardGrass);
      meadowFlowerInst.visible = true;
      meadowFlowerInst.count = Math.min(placedFlowers, meadowStandardFlowers);
      meadowExtraBushes.visible = false;
      meadowInsects.mesh.visible = false;
    } else {
      grassMesh.visible = true;
      grassMesh.count = placedGrass;
      meadowFlowerInst.visible = true;
      meadowFlowerInst.count = placedFlowers;
      meadowExtraBushes.visible = true;
      meadowInsects.mesh.visible = true;
    }

    const densityCounts = NPC_DENSITY_COUNTS[opts.npcDensity];
    for (let i = 0; i < residents.length; i++) {
      const enabled = Boolean(residents[i].essential) || i < densityCounts.bees;
      residents[i].disabled = !enabled;
      residents[i].rig.root.visible = enabled;
    }
    for (let i = 0; i < gulls.length; i++) {
      gulls[i].root.visible = i < densityCounts.gulls;
    }
  };

  const turnYawToward = (cur: number, target: number, rate: number, stepDt: number): number => {
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return cur + diff * Math.min(1, stepDt * rate);
  };

  interface WetChromeMatEntry {
    mat: THREE.MeshStandardMaterial;
    baseRough: number;
    baseMetal: number;
    baseEnv: number;
    targetRough: number;
    targetMetal: number;
    targetEnv: number;
  }
  let meadowWetChromeCollected = false;
  const meadowWetChromeMats: WetChromeMatEntry[] = [];
  const collectMeadowWetChromeMats = () => {
    if (meadowWetChromeCollected) return;
    meadowWetChromeCollected = true;
    const seen = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const raw = (obj as THREE.Mesh).material;
      const list = Array.isArray(raw) ? raw : [raw];
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m || seen.has(m) || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.name === 'wet_chrome_roof') {
          seen.add(sm);
          meadowWetChromeMats.push({
            mat: sm,
            baseRough: sm.roughness,
            baseMetal: sm.metalness,
            baseEnv: sm.envMapIntensity,
            targetRough: 0.30,
            targetMetal: 0.26,
            targetEnv: 1.04,
          });
        } else if (sm.name === 'wet_chrome_lamp') {
          seen.add(sm);
          meadowWetChromeMats.push({
            mat: sm,
            baseRough: sm.roughness,
            baseMetal: sm.metalness,
            baseEnv: sm.envMapIntensity,
            targetRough: 0.22,
            targetMetal: 0.44,
            targetEnv: 1.18,
          });
        }
      }
    });
  };

  const setInstancedTreeMatrix = (t: MeadowChoppableTree, scale: number, tiltZ: number) => {
    if (!t.instMeshes || t.instIndex === undefined) return;
    chopTempObj.position.set(t.x, t.y - 0.12, t.z);
    chopTempObj.rotation.set(0, t.ry, tiltZ);
    chopTempObj.scale.setScalar(scale);
    chopTempObj.updateMatrix();
    for (let m = 0; m < t.instMeshes.length; m++) {
      t.instMeshes[m].setMatrixAt(t.instIndex, chopTempObj.matrix);
      t.instMeshes[m].instanceMatrix.needsUpdate = true;
    }
  };

  const findNearestChoppableTree = (x: number, z: number, maxDist = 3.6) => {
    let best: { id: string; x: number; z: number } | null = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < meadowChoppableTrees.length; i++) {
      const t = meadowChoppableTrees[i];
      if (t.cutUntil > meadowLastElapsed) continue;
      const dx = t.x - x;
      const dz = t.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { id: t.id, x: t.x, z: t.z };
      }
    }
    return best;
  };

  const shakeChoppableTree = (id: string): boolean => {
    const t = meadowChoppableTrees.find((e) => e.id === id);
    if (!t || t.cutUntil > meadowLastElapsed) return false;
    t.shakeTimer = 0.52;
    return true;
  };

  const chopChoppableTree = (id: string): boolean => {
    const t = meadowChoppableTrees.find((e) => e.id === id);
    if (!t || t.cutUntil > meadowLastElapsed) return false;
    t.cutUntil = meadowLastElapsed + 90;
    t.shakeTimer = 0;
    if (t.mesh) {
      t.mesh.visible = false;
    } else {
      setInstancedTreeMatrix(t, 0, 0);
    }
    if (!t.stump) {
      t.stump = createCutTreeStumpMesh(textures);
      t.stump.position.set(t.x, t.y - 0.04, t.z);
      t.stump.scale.setScalar(Math.max(0.75, t.sc * 0.9));
      t.stump.rotation.y = t.ry;
      group.add(t.stump);
    } else {
      t.stump.visible = true;
    }
    return true;
  };

  const update = (
    elapsed: number,
    dt = 0.016,
    playerX = 0,
    playerZ = 14,
    rainMix = 0,
    puddleLevel = 0,
    dripMix = rainMix,
    lookDirX = 0,
    lookDirZ = 1,
    stormMix = rainMix,
    timeOfDay = 10.5,
  ) => {
    meadowLastElapsed = elapsed;
    for (let i = 0; i < meadowChoppableTrees.length; i++) {
      const t = meadowChoppableTrees[i];
      if (t.cutUntil > 0 && elapsed >= t.cutUntil) {
        t.cutUntil = 0;
        if (t.mesh) {
          t.mesh.visible = true;
          t.mesh.rotation.z = 0;
        } else {
          setInstancedTreeMatrix(t, t.sc, 0);
        }
        if (t.stump) t.stump.visible = false;
      } else if (t.shakeTimer > 0) {
        t.shakeTimer = Math.max(0, t.shakeTimer - dt);
        const tilt = Math.sin(t.shakeTimer * 44) * (t.shakeTimer / 0.52) * 0.09;
        if (t.mesh) {
          t.mesh.rotation.z = tilt;
        } else {
          setInstancedTreeMatrix(t, t.sc, tilt);
        }
      }
    }
    oceanUniforms.uTime.value = elapsed;
    meadowClouds.update(elapsed, dt, stormMix, currentNightFactor);

    // Gentle wet surface sheen in rain (toned down to stay easy on the eyes)
    const targetMirror = THREE.MathUtils.clamp(Math.max(rainMix * 0.42, puddleLevel * 0.36), 0, 0.40);
    mirrorSharedState.mix = THREE.MathUtils.damp(mirrorSharedState.mix, targetMirror, 2.2, dt);
    mirrorSharedState.time = elapsed;
    const mMix = mirrorSharedState.mix;

    if (mMix > 0.002 && !meadowWetChromeCollected) {
      collectMeadowWetChromeMats();
    }

    stoneRoadMat.roughness = THREE.MathUtils.lerp(0.86, 0.28, mMix);
    stoneRoadMat.metalness = THREE.MathUtils.lerp(0.04, 0.28, mMix);
    stoneRoadMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.10, mMix);

    sidewalkMat.roughness = THREE.MathUtils.lerp(0.84, 0.30, mMix);
    sidewalkMat.metalness = THREE.MathUtils.lerp(0.03, 0.26, mMix);
    sidewalkMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.08, mMix);

    woodDeckMat.roughness = THREE.MathUtils.lerp(0.80, 0.32, mMix);
    woodDeckMat.metalness = THREE.MathUtils.lerp(0.02, 0.24, mMix);
    woodDeckMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.06, mMix);

    terrainMat.roughness = THREE.MathUtils.lerp(0.90, 0.36, mMix);
    terrainMat.metalness = THREE.MathUtils.lerp(0.02, 0.22, mMix);
    terrainMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.05, mMix);

    grassMat.roughness = THREE.MathUtils.lerp(0.86, 0.34, mMix);
    grassMat.metalness = THREE.MathUtils.lerp(0.0, 0.24, mMix);
    grassMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.06, mMix);

    for (let i = 0; i < meadowWetChromeMats.length; i++) {
      const entry = meadowWetChromeMats[i];
      entry.mat.roughness = THREE.MathUtils.lerp(entry.baseRough, entry.targetRough, mMix);
      entry.mat.metalness = THREE.MathUtils.lerp(entry.baseMetal, entry.targetMetal, mMix);
      entry.mat.envMapIntensity = THREE.MathUtils.lerp(entry.baseEnv, entry.targetEnv, mMix);
    }

    const syncMirrorUniforms = (mat: THREE.MeshStandardMaterial) => {
      const sh = mat.userData.mirrorShader as
        | { uniforms: Record<string, { value: unknown }> }
        | undefined;
      if (sh) {
        sh.uniforms.uMirrorMix.value = mMix;
        sh.uniforms.uMirrorTime.value = elapsed;
      }
    };
    syncMirrorUniforms(stoneRoadMat);
    syncMirrorUniforms(sidewalkMat);
    syncMirrorUniforms(woodDeckMat);
    syncMirrorUniforms(terrainMat);

    meadowLightPool.update(currentNightFactor, playerX, playerZ);
    meadowRainFx.update(
      elapsed,
      dt,
      rainMix,
      puddleLevel,
      currentNightFactor,
      playerX,
      playerZ,
      dripMix,
      lookDirX,
      lookDirZ,
    );
    if (meadowInsects.mesh.visible) {
      meadowInsects.update(elapsed);
    }

    for (let i = 0; i < buoys.length; i++) {
      const b = buoys[i];
      b.mesh.position.y = -0.35 + Math.sin(elapsed * 2.1 + b.phase) * 0.06;
      b.mesh.rotation.z = Math.sin(elapsed * 1.7 + b.phase) * 0.09;
    }

    for (let i = 0; i < harborVessels.length; i++) {
      const v = harborVessels[i];
      v.mesh.position.y = v.baseY + Math.sin(elapsed * 1.3 + v.phase) * 0.06;
      v.mesh.rotation.z = Math.sin(elapsed * 1.0 + v.phase) * 0.025;
      v.mesh.rotation.x = Math.cos(elapsed * 0.9 + v.phase) * 0.015;
    }

    for (let i = 0; i < smallBoats.length; i++) {
      const sb = smallBoats[i];
      sb.rig.root.position.y = sb.baseY + Math.sin(elapsed * 1.9 + sb.phase) * 0.055;
      sb.rig.root.rotation.z = Math.sin(elapsed * 1.5 + sb.phase) * 0.04;
    }

    const isRaining = rainMix > 0.25;

    // Captain Mike at Sailors' Meadow pier: holds rain umbrella outdoors or takes calm harbor coffee/tea breaks
    if (!restaurantInteriorOpen && !cafeInteriorOpen) {
      captainMike.coffeeCup.visible = false;
      captainMike.teaGlass.visible = false;
      captainMike.snackProp.visible = false;
      captainMike.leftLegPivot.rotation.set(0, 0, 0);
      captainMike.rightLegPivot.rotation.set(0, 0, 0);
      if (isRaining) {
        captainMike.umbrellaPivot.visible = true;
        captainMike.umbrellaCanopyPivot.scale.set(1, 1, 1);
        captainMike.rightArmPivot.rotation.set(-0.92, 0.02, 0.14);
        captainMike.rightForearmPivot.rotation.set(-0.82, 0, 0);
        captainMike.leftArmPivot.rotation.set(-0.14, 0, -0.12);
        captainMike.leftForearmPivot.rotation.set(-0.16, 0, 0);
        captainMike.headGroup.rotation.set(0.04, Math.sin(elapsed * 0.9) * 0.10, 0);
      } else {
        captainMike.umbrellaPivot.visible = false;
        const mikeBreak = elapsed % 26;
        if (mikeBreak < 5.5) {
          const propIdx = Math.floor(elapsed / 26) % 3;
          captainMike.teaGlass.visible = propIdx === 0;
          captainMike.coffeeCup.visible = propIdx === 1;
          captainMike.snackProp.visible = propIdx === 2;
          const sip = 0.5 + 0.5 * Math.sin(elapsed * 2.5);
          captainMike.rightArmPivot.rotation.set(-0.78 - sip * 0.28, -0.18, 0.14);
          captainMike.rightForearmPivot.rotation.set(-0.88 - sip * 0.22, 0, 0);
          captainMike.leftArmPivot.rotation.set(-0.12, 0, -0.10);
          captainMike.leftForearmPivot.rotation.set(-0.14, 0, 0);
          captainMike.headGroup.rotation.set(0.08 - sip * 0.10, 0, 0);
        } else {
          captainMike.rightArmPivot.rotation.set(-0.10 + Math.sin(elapsed * 1.4) * 0.04, 0, 0.10);
          captainMike.rightForearmPivot.rotation.set(-0.16, 0, 0);
          captainMike.leftArmPivot.rotation.set(-0.10 - Math.sin(elapsed * 1.4) * 0.04, 0, -0.10);
          captainMike.leftForearmPivot.rotation.set(-0.16, 0, 0);
          captainMike.headGroup.rotation.set(0.02, Math.sin(elapsed * 0.7) * 0.08, 0);
        }
      }
    }

    // Patrol friendly town & harbor residents along sidewalks and pier (umbrellas or house shelter in rain)
    for (let i = 0; i < residents.length; i++) {
      const r = residents[i];
      if (r.disabled) {
        r.rig.root.visible = false;
        r.rig.umbrellaPivot.visible = false;
        continue;
      }
      r.rig.root.visible = true;
      if (r.id === 'meadow_npc_usta_cinar') {
        if (oldMikeCutsceneControlled) {
          r.rig.root.position.set(r.x, r.y, r.z);
          r.rig.root.rotation.set(0, r.yaw, 0);
          continue;
        }
        if (oldMikeRoutineEnabled && oldMikeRoutine) {
          oldMikeRoutine.update(
            elapsed,
            dt,
            isRaining,
            timeOfDay,
            playerX,
            playerZ,
            mikeHouseInteriorOpen,
            cafeInteriorOpen,
            restaurantInteriorOpen,
          );
          continue;
        }
        const carpRig = r.rig as OldBeeCarpenterRig;
        carpRig.canePivot.visible = true;
        carpRig.carryPlankGroup.visible = false;
        carpRig.appleBasketGroup.visible = false;
        carpRig.groceryBagGroup.visible = false;
        carpRig.waterBucketGroup.visible = false;
        carpRig.ladleProp.visible = false;
        carpRig.spoonProp.visible = false;
        carpRig.redAppleProp.visible = false;
        if (carpRig.coffeeCup) carpRig.coffeeCup.visible = false;
        if (carpRig.teaGlass) carpRig.teaGlass.visible = false;
        if (carpRig.lemonadeGlass) carpRig.lemonadeGlass.visible = false;
        if (carpRig.forkProp) carpRig.forkProp.visible = false;
        carpRig.snackProp.visible = false;
        carpRig.leftLegPivot.rotation.x = 0;
        carpRig.rightLegPivot.rotation.x = 0;
        carpRig.leftArmPivot.rotation.set(-0.28, 0, -0.10);

        const inCalmBreak = !isRaining && (r.waitTimer > 0 || (elapsed % 24) >= 18.0);
        if (isRaining) {
          carpRig.umbrellaPivot.visible = true;
          carpRig.umbrellaCanopyPivot.scale.set(1, 1, 1);
          carpRig.hammerPivot.visible = false;
          carpRig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
          carpRig.headGroup.rotation.set(0.04, Math.sin(elapsed * 1.4) * 0.08, 0);
        } else if (inCalmBreak) {
          if (r.waitTimer > 0) {
            r.waitTimer = Math.max(0, r.waitTimer - dt);
          }
          carpRig.umbrellaPivot.visible = false;
          carpRig.hammerPivot.visible = false;
          const takeTea = Math.floor(elapsed / 24) % 2 === 0;
          if (carpRig.teaGlass) carpRig.teaGlass.visible = takeTea;
          carpRig.snackProp.visible = !takeTea;
          const sip = 0.5 + 0.5 * Math.sin(elapsed * 2.5);
          carpRig.rightArmPivot.rotation.set(-0.92 - sip * 0.28, -0.14, 0.16);
          carpRig.headGroup.rotation.set(0.10 - sip * 0.10, 0, 0);
        } else {
          carpRig.umbrellaPivot.visible = false;
          carpRig.hammerPivot.visible = true;
          r.yaw = turnYawToward(r.yaw, Math.PI * 0.88, 4, dt);
          const tap = Math.abs(Math.sin(elapsed * 4.8));
          carpRig.rightArmPivot.rotation.set(-0.78 - tap * 0.68, 0, 0.12);
          carpRig.headGroup.rotation.set(0.12 + tap * 0.05, 0, 0);
        }
      } else if (r.stationary) {
        r.rig.umbrellaPivot.visible = false;
        r.rig.leftLegPivot.rotation.x = 0;
        r.rig.rightLegPivot.rotation.x = 0;
        r.rig.leftArmPivot.rotation.x = Math.sin(elapsed * 1.5 + i) * 0.05;
        if (r.id === 'meadow_npc_demirci' && r.waitTimer <= 0) {
          const hammerSwing = Math.abs(Math.sin(elapsed * 4.6));
          r.rig.rightArmPivot.rotation.set(-0.62 - hammerSwing * 0.72, 0, 0.12);
          r.rig.headGroup.rotation.set(0.10 + hammerSwing * 0.05, 0, 0);
        } else {
          r.rig.rightArmPivot.rotation.x = -0.18 + Math.sin(elapsed * 2.1 + i) * 0.08;
        }
        if (r.waitTimer > 0) {
          r.waitTimer = Math.max(0, r.waitTimer - dt);
        } else {
          r.yaw = turnYawToward(r.yaw, 0, 4, dt);
        }
      } else {
        const wantsShelter = isRaining && i % 3 === 0 && Boolean(r.shelterSpot);
        const goal = wantsShelter && r.shelterSpot ? r.shelterSpot : r.goingToB ? r.patrolB : r.patrolA;
        const dx = goal.x - r.x;
        const dz = goal.z - r.z;
        const dist = Math.hypot(dx, dz);

        if (wantsShelter && dist < 0.45) {
          r.rig.leftArmPivot.rotation.x = Math.sin(elapsed * 1.3 + i) * 0.04;
          r.rig.rightArmPivot.rotation.set(0, 0, 0.14);
          r.rig.leftLegPivot.rotation.x = 0;
          r.rig.rightLegPivot.rotation.x = 0;
          r.rig.umbrellaPivot.visible = false;
        } else if (!wantsShelter && r.waitTimer > 0) {
          r.waitTimer = Math.max(0, r.waitTimer - dt);
          r.rig.leftArmPivot.rotation.x = Math.sin(elapsed * 1.6 + i) * 0.06;
          r.rig.rightArmPivot.rotation.set(-Math.sin(elapsed * 1.6 + i) * 0.06, 0, 0.14);
          r.rig.leftLegPivot.rotation.x = 0;
          r.rig.rightLegPivot.rotation.x = 0;
          r.rig.umbrellaPivot.visible = isRaining;
          if (isRaining) {
            r.rig.rightArmPivot.rotation.set(-1.04, 0, 0.16);
          }
        } else if (!wantsShelter && dist < 0.35) {
          r.goingToB = !r.goingToB;
          r.waitTimer = 2.4;
        } else {
          const step = Math.min(dist, (isRaining ? 2.1 : 1.55) * dt);
          r.x += (dx / dist) * step;
          r.z += (dz / dist) * step;
          r.y = r.z > 19.0 ? 1.5 : meadowGroundHeightAt(r.x, r.z);
          r.yaw = turnYawToward(r.yaw, Math.atan2(dx, dz), 6, dt);
          r.walkPhase += dt * (isRaining ? 8.4 : 7.2);

          const swing = Math.sin(r.walkPhase) * 0.45;
          r.rig.leftLegPivot.rotation.x = swing;
          r.rig.rightLegPivot.rotation.x = -swing;
          r.rig.leftArmPivot.rotation.x = -swing * 0.6;
          if (isRaining) {
            r.rig.umbrellaPivot.visible = true;
            r.rig.rightArmPivot.rotation.set(-1.04 + swing * 0.06, 0, 0.16);
          } else {
            r.rig.umbrellaPivot.visible = false;
            r.rig.rightArmPivot.rotation.set(swing * 0.6, 0, 0.14);
          }
        }
      }

      r.rig.root.position.set(r.x, r.y, r.z);
      r.rig.root.rotation.y = r.yaw;
      const wingFlap = Math.sin(elapsed * 24 + i * 2) * 0.25;
      r.rig.leftWing.rotation.y = 0.32 + wingFlap;
      r.rig.rightWing.rotation.y = -0.32 - wingFlap;

      const inter = interactables.find((it) => it.id === r.id);
      if (inter) {
        inter.x = r.x;
        inter.y = r.y;
        inter.z = r.z;
      }
    }

    // Animate autonomous House Owners coming out to sit & chat on front sidewalk benches
    const showSidewalkOwners = !restaurantInteriorOpen && !cafeInteriorOpen && !mikeHouseInteriorOpen;
    const stepOwnerToward = (
      actor: HouseOwnerActor,
      tx: number,
      tz: number,
      speed: number,
    ): boolean => {
      const dx = tx - actor.x;
      const dz = tz - actor.z;
      const d = Math.hypot(dx, dz);
      if (d <= 0.16) {
        actor.x = tx;
        actor.z = dz * 0 + tz;
        actor.y = meadowGroundHeightAt(actor.x, actor.z);
        return true;
      }
      const step = Math.min(d, speed * dt);
      actor.x += (dx / d) * step;
      actor.z += (dz / d) * step;
      actor.y = meadowGroundHeightAt(actor.x, actor.z);
      actor.yaw = turnYawToward(actor.yaw, Math.atan2(dx, dz), 7, dt);
      actor.walkPhase += dt * 7.4;
      const swing = Math.sin(actor.walkPhase) * 0.44;
      actor.rig.leftLegPivot.rotation.x = swing;
      actor.rig.rightLegPivot.rotation.x = -swing;
      actor.rig.leftArmPivot.rotation.set(-swing * 0.55, 0, -0.10);
      actor.rig.rightArmPivot.rotation.set(swing * 0.55, 0, 0.10);
      actor.rig.umbrellaPivot.visible = false;
      return false;
    };

    for (let h = 0; h < houseOwnerPairs.length; h++) {
      const pair = houseOwnerPairs[h];
      const { ownerA, ownerB, benchSpot } = pair;
      if (!showSidewalkOwners) {
        ownerA.rig.root.visible = false;
        ownerB.rig.root.visible = false;
        continue;
      }

      if (pair.state === 'in_house') {
        ownerA.rig.root.visible = false;
        ownerB.rig.root.visible = false;
        pair.timer -= dt;
        if (pair.timer <= 0 && !isRaining && !benchSpot.occupiedBy && benchSpot.companionOccupiedBy !== 'player') {
          benchSpot.occupiedBy = pair.id;
          pair.state = 'exiting_gate';
          pair.timer = 14;
          ownerA.x = pair.doorPos.x - 0.16;
          ownerA.z = pair.doorPos.z;
          ownerA.y = meadowGroundHeightAt(ownerA.x, ownerA.z);
          ownerB.x = pair.doorPos.x + 0.16;
          ownerB.z = pair.doorPos.z;
          ownerB.y = meadowGroundHeightAt(ownerB.x, ownerB.z);
        }
      } else if (pair.state === 'exiting_gate') {
        ownerA.rig.root.visible = true;
        ownerB.rig.root.visible = true;
        const doneA = stepOwnerToward(ownerA, pair.gatePos.x - 0.18, pair.gatePos.z, 1.35);
        const doneB = stepOwnerToward(ownerB, pair.gatePos.x + 0.18, pair.gatePos.z, 1.32);
        pair.timer -= dt;
        if ((doneA && doneB) || pair.timer <= 0) {
          pair.state = 'to_bench';
          pair.timer = 14;
        }
      } else if (pair.state === 'to_bench') {
        ownerA.rig.root.visible = true;
        ownerB.rig.root.visible = true;
        const playerAlreadyOnBench =
          benchSpot.occupiedBy === 'player' || benchSpot.companionOccupiedBy === 'player';
        const slotA = getOwnerBenchSlotPos(benchSpot, -1);
        const slotB = playerAlreadyOnBench
          ? getOwnerBenchSlotPos(benchSpot, -1)
          : getOwnerBenchSlotPos(benchSpot, 1);
        const doneA = stepOwnerToward(ownerA, slotA.x, slotA.z, 1.35);
        const doneB = playerAlreadyOnBench
          ? stepOwnerToward(ownerB, pair.gatePos.x + 0.25, pair.gatePos.z, 1.35)
          : stepOwnerToward(ownerB, slotB.x, slotB.z, 1.35);
        pair.timer -= dt;
        if (isRaining) {
          if (benchSpot.occupiedBy === pair.id) benchSpot.occupiedBy = null;
          pair.state = 'leaving_to_gate';
          pair.timer = 12;
        } else if ((doneA && doneB) || pair.timer <= 0) {
          pair.state = 'sitting_chat';
          pair.timer = 20 + ((h * 5) % 14);
          pair.chatIndex = (pair.chatIndex + 1) % SIDEWALK_CHAT_SCRIPTS.tr.length;
        }
      } else if (pair.state === 'sitting_chat') {
        ownerA.rig.root.visible = true;
        ownerB.rig.root.visible = true;
        const playerSeatedOnBench =
          benchSpot.occupiedBy === 'player' || benchSpot.companionOccupiedBy === 'player';
        const slotA = getOwnerBenchSlotPos(benchSpot, -1);
        ownerA.x = slotA.x;
        ownerA.y = slotA.y;
        ownerA.z = slotA.z;
        ownerA.yaw = turnYawToward(ownerA.yaw, pair.rotY + 0.28, 7, dt);
        ownerA.rig.leftLegPivot.rotation.x = -1.36;
        ownerA.rig.rightLegPivot.rotation.x = -1.36;

        if (!playerSeatedOnBench) {
          const slotB = getOwnerBenchSlotPos(benchSpot, 1);
          ownerB.x = slotB.x;
          ownerB.y = slotB.y;
          ownerB.z = slotB.z;
          ownerB.yaw = turnYawToward(ownerB.yaw, pair.rotY - 0.28, 7, dt);
          ownerB.rig.leftLegPivot.rotation.x = -1.36;
          ownerB.rig.rightLegPivot.rotation.x = -1.36;
        } else {
          // If Valatine sits beside Arı Owner A, Owner B stands nearby politely chatting
          const standX = pair.gatePos.x + 0.15;
          const standZ = pair.gatePos.z + 0.12;
          ownerB.x = standX;
          ownerB.z = standZ;
          ownerB.y = meadowGroundHeightAt(standX, standZ);
          ownerB.yaw = turnYawToward(ownerB.yaw, Math.atan2(slotA.x - standX, slotA.z - standZ), 6, dt);
          ownerB.rig.leftLegPivot.rotation.x = 0;
          ownerB.rig.rightLegPivot.rotation.x = 0;
        }

        const turnA = Math.floor(elapsed / 3.4 + h) % 2 === 0;
        const gestA = turnA ? Math.sin(elapsed * 4.4) * 0.28 : 0.04;
        const gestB = !turnA ? Math.sin(elapsed * 4.4 + 0.7) * 0.28 : 0.04;
        ownerA.rig.leftArmPivot.rotation.set(-0.42 - gestA, 0, -0.10);
        ownerA.rig.rightArmPivot.rotation.set(-0.36 + gestA, 0, 0.12);
        ownerA.rig.headGroup.rotation.set(0.05, turnA ? -0.22 : -0.10, 0);
        ownerB.rig.leftArmPivot.rotation.set(-0.42 - gestB, 0, -0.10);
        ownerB.rig.rightArmPivot.rotation.set(-0.36 + gestB, 0, 0.12);
        ownerB.rig.headGroup.rotation.set(0.05, !turnA ? 0.22 : 0.10, 0);
        ownerA.rig.umbrellaPivot.visible = false;
        ownerB.rig.umbrellaPivot.visible = false;

        pair.timer -= dt;
        if (isRaining || pair.timer <= 0) {
          if (benchSpot.occupiedBy === pair.id) benchSpot.occupiedBy = null;
          ownerA.rig.leftLegPivot.rotation.x = 0;
          ownerA.rig.rightLegPivot.rotation.x = 0;
          ownerB.rig.leftLegPivot.rotation.x = 0;
          ownerB.rig.rightLegPivot.rotation.x = 0;
          ownerA.rig.headGroup.rotation.set(0, 0, 0);
          ownerB.rig.headGroup.rotation.set(0, 0, 0);
          pair.state = 'leaving_to_gate';
          pair.timer = 12;
        }
      } else if (pair.state === 'leaving_to_gate') {
        ownerA.rig.root.visible = true;
        ownerB.rig.root.visible = true;
        const doneA = stepOwnerToward(ownerA, pair.gatePos.x - 0.18, pair.gatePos.z, 1.35);
        const doneB = stepOwnerToward(ownerB, pair.gatePos.x + 0.18, pair.gatePos.z, 1.32);
        pair.timer -= dt;
        if ((doneA && doneB) || pair.timer <= 0) {
          pair.state = 'entering_door';
          pair.timer = 10;
        }
      } else if (pair.state === 'entering_door') {
        ownerA.rig.root.visible = true;
        ownerB.rig.root.visible = true;
        const doneA = stepOwnerToward(ownerA, pair.doorPos.x - 0.14, pair.doorPos.z, 1.35);
        const doneB = stepOwnerToward(ownerB, pair.doorPos.x + 0.14, pair.doorPos.z, 1.32);
        pair.timer -= dt;
        if ((doneA && doneB) || pair.timer <= 0) {
          pair.state = 'in_house';
          pair.timer = 14 + ((h * 6) % 16);
          ownerA.rig.root.visible = false;
          ownerB.rig.root.visible = false;
        }
      }

      if (ownerA.rig.root.visible) {
        ownerA.rig.root.position.set(ownerA.x, ownerA.y, ownerA.z);
        ownerA.rig.root.rotation.y = ownerA.yaw;
        const wf = Math.sin(elapsed * 24 + h * 2.1) * 0.24;
        ownerA.rig.leftWing.rotation.y = 0.32 + wf;
        ownerA.rig.rightWing.rotation.y = -0.32 - wf;
      }
      if (ownerB.rig.root.visible) {
        ownerB.rig.root.position.set(ownerB.x, ownerB.y, ownerB.z);
        ownerB.rig.root.rotation.y = ownerB.yaw;
        const wf = Math.sin(elapsed * 24 + h * 2.1 + 0.8) * 0.24;
        ownerB.rig.leftWing.rotation.y = 0.32 + wf;
        ownerB.rig.rightWing.rotation.y = -0.32 - wf;
      }
    }

    // Animate horse-drawn Bee-Folk wagons strictly along cobblestone streets
    const showWagons = !restaurantInteriorOpen && !cafeInteriorOpen && !mikeHouseInteriorOpen;
    for (let w = 0; w < meadowWagons.length; w++) {
      const wg = meadowWagons[w];
      wg.rig.root.visible = showWagons;
      if (!showWagons) continue;
      const target = wg.path[wg.wpIdx];
      const dx = target.x - wg.x;
      const dz = target.z - wg.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.28) {
        wg.x = target.x;
        wg.z = target.z;
        wg.wpIdx = (wg.wpIdx + 1) % wg.path.length;
      }
      const nextGoal = wg.path[wg.wpIdx];
      const ndx = nextGoal.x - wg.x;
      const ndz = nextGoal.z - wg.z;
      const nDist = Math.hypot(ndx, ndz) || 1;
      const dirX = ndx / nDist;
      const dirZ = ndz / nDist;
      const targetYaw = Math.atan2(ndx, ndz);
      wg.yaw = turnYawToward(wg.yaw, targetYaw, 5.2, dt);

      // Yield smoothly if Valatine or any resident stands directly ahead in the street
      let blockedAhead = false;
      const pFwdDot = (playerX - wg.x) * dirX + (playerZ - wg.z) * dirZ;
      const pLatDist = Math.abs((playerX - wg.x) * dirZ - (playerZ - wg.z) * dirX);
      if (pFwdDot > 0.6 && pFwdDot < 3.4 && pLatDist < 1.35) {
        blockedAhead = true;
      }
      if (!blockedAhead) {
        for (let ri = 0; ri < residents.length; ri++) {
          const r = residents[ri];
          if (r.disabled || !r.rig.root.visible) continue;
          const rFwdDot = (r.x - wg.x) * dirX + (r.z - wg.z) * dirZ;
          const rLat = Math.abs((r.x - wg.x) * dirZ - (r.z - wg.z) * dirX);
          if (rFwdDot > 0.5 && rFwdDot < 2.8 && rLat < 1.1) {
            blockedAhead = true;
            break;
          }
        }
      }

      const activeSpeed = blockedAhead ? 0 : wg.speed;
      const moveStep = Math.min(nDist, activeSpeed * dt);
      wg.x += dirX * moveStep;
      wg.z += dirZ * moveStep;
      wg.y = meadowGroundHeightAt(wg.x, wg.z);
      if (activeSpeed > 0.05) {
        wg.gaitPhase += dt * 7.8;
        wg.wheelSpin += moveStep / 0.42;
      } else {
        wg.gaitPhase += dt * 1.4;
      }

      wg.rig.root.position.set(wg.x, wg.y, wg.z);
      wg.rig.root.rotation.y = wg.yaw;
      for (let wi = 0; wi < wg.rig.wheels.length; wi++) {
        wg.rig.wheels[wi].rotation.x = wg.wheelSpin;
      }
      const legAmp = activeSpeed > 0.05 ? 0.42 : 0.04;
      const legA = Math.sin(wg.gaitPhase) * legAmp;
      const legB = Math.sin(wg.gaitPhase + Math.PI) * legAmp;
      wg.rig.flLegPivot.rotation.x = legA;
      wg.rig.brLegPivot.rotation.x = legA * 0.9;
      wg.rig.frLegPivot.rotation.x = legB;
      wg.rig.blLegPivot.rotation.x = legB * 0.9;
      wg.rig.horseHeadPivot.rotation.x = Math.sin(wg.gaitPhase * 2) * 0.05;
      wg.rig.tailPivot.rotation.x = 0.25 + Math.sin(elapsed * 3.8 + wg.phase) * 0.12;
      const wingF = Math.sin(elapsed * 22 + wg.phase) * 0.08;
      wg.rig.driverLeftWing.rotation.y = 0.14 + wingF;
      wg.rig.driverRightWing.rotation.y = -0.14 - wingF;
      wg.rig.passengerLeftWing.rotation.y = 0.14 - wingF;
      wg.rig.passengerRightWing.rotation.y = -0.14 + wingF;

      wagonStates[w].x = wg.x;
      wagonStates[w].z = wg.z;
      wagonStates[w].yaw = wg.yaw;
    }

    // Animate tavern restaurant interior hearth flames, lights, table bells, bee patrons, roaming waiters & kitchen orders
    if (restaurantInteriorOpen) {
      for (let f = 0; f < restaurantInterior.flameMeshes.length; f++) {
        const fl = restaurantInterior.flameMeshes[f];
        const s = 0.88 + Math.sin(elapsed * 11.5 + f * 1.7) * 0.16;
        fl.scale.set(0.95 + Math.cos(elapsed * 8 + f) * 0.08, s, 0.95);
      }
      if (restaurantInterior.lanternLights.length >= 4) {
        restaurantInterior.lanternLights[0].intensity = 4.2 + Math.sin(elapsed * 6.5) * 0.25;
        restaurantInterior.lanternLights[1].intensity = 3.6 + Math.sin(elapsed * 10.2 + 1.1) * 0.42;
        restaurantInterior.lanternLights[2].intensity = 3.0 + Math.sin(elapsed * 7.8 + 2.3) * 0.2;
        restaurantInterior.lanternLights[3].intensity = 3.8 + Math.sin(elapsed * 8.6 + 0.7) * 0.28;
      }

      // Animate brass table bell strike bounce
      restaurantInterior.tables.forEach((tbl) => {
        const baseY = tbl.bellY - RESTAURANT_INTERIOR_ORIGIN.y;
        const bt = bellBounceTimers.get(tbl.id) ?? 0;
        if (bt > 0) {
          const next = Math.max(0, bt - dt);
          bellBounceTimers.set(tbl.id, next);
          tbl.bellMesh.position.y = baseY + Math.abs(Math.sin(next * 18)) * 0.035;
        } else {
          tbl.bellMesh.position.y = baseY;
        }
      });

      // Animate autonomous Bee Customers: enter -> choose free seat -> browse menu -> ring bell -> eat/drink -> leave through door
      const freeWaiterCount = interiorStaffRigs.filter(
        (st) =>
          (st.roleType === 'head_waiter' ||
            st.roleType === 'waitress' ||
            st.roleType === 'order_waiter') &&
          !st.activeOrder,
      ).length;

      for (let p = 0; p < autonomousPatrons.length; p++) {
        const bp = autonomousPatrons[p];
        const rig = bp.rig;
        if (rig.coffeeCup) rig.coffeeCup.visible = false;
        if (rig.teaGlass) rig.teaGlass.visible = false;
        if (rig.lemonadeGlass) rig.lemonadeGlass.visible = false;
        if (rig.forkProp) rig.forkProp.visible = false;

        if (bp.state === 'away') {
          rig.root.visible = false;
          bp.timer -= dt;
          if (bp.timer <= 0) {
            const nextSeatId =
              claimFreePatronSeat(bp.id, bp.preferBar) ??
              claimFreePatronSeat(bp.id, !bp.preferBar);
            if (nextSeatId) {
              const seat = seatRecordById.get(nextSeatId)!;
              bp.seatId = nextSeatId;
              bp.isBar = seat.isStool;
              bp.dishId = PATRON_DISH_POOL[Math.floor(Math.random() * PATRON_DISH_POOL.length)];
              bp.barDrink = PATRON_DRINK_POOL[Math.floor(Math.random() * PATRON_DRINK_POOL.length)];
              bp.lx = 0;
              bp.lz = 7.45;
              bp.yaw = Math.PI;
              const slx = seat.x - RESTAURANT_INTERIOR_ORIGIN.x;
              const slz = seat.z - RESTAURANT_INTERIOR_ORIGIN.z;
              const fx = Math.sin(seat.yaw);
              const fz = Math.cos(seat.yaw);
              const approachLx = slx + fx * 0.62;
              const approachLz = slz + fz * 0.62;
              bp.waypoints = buildTableWaypoints(bp.lx, bp.lz, approachLx, approachLz);
              bp.wpIdx = 0;
              bp.state = 'entering';
              rig.root.visible = true;
              rig.root.position.set(bp.lx, 0, bp.lz);
            } else {
              bp.timer = 4.0;
            }
          }
          continue;
        }

        rig.root.visible = true;
        const wingFlap = Math.sin(elapsed * 20 + bp.phase) * 0.18;
        rig.leftWing.rotation.y = 0.34 + wingFlap;
        rig.rightWing.rotation.y = -0.34 - wingFlap;

        if (bp.state === 'entering') {
          if (bp.waypoints.length === 0 && bp.seatId) {
            const seat = seatRecordById.get(bp.seatId);
            if (seat) {
              const slx = seat.x - RESTAURANT_INTERIOR_ORIGIN.x;
              const slz = seat.z - RESTAURANT_INTERIOR_ORIGIN.z;
              const fx = Math.sin(seat.yaw);
              const fz = Math.cos(seat.yaw);
              bp.waypoints = buildTableWaypoints(bp.lx, bp.lz, slx + fx * 0.62, slz + fz * 0.62);
              bp.wpIdx = 0;
            }
          }
          const wp = bp.waypoints[Math.min(bp.wpIdx, Math.max(0, bp.waypoints.length - 1))];
          if (wp) {
            const dx = wp.x - bp.lx;
            const dz = wp.z - bp.lz;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.22) {
              if (bp.wpIdx < bp.waypoints.length - 1) {
                bp.wpIdx += 1;
              } else if (bp.seatId) {
                const seat = seatRecordById.get(bp.seatId);
                if (seat) {
                  bp.lx = seat.x - RESTAURANT_INTERIOR_ORIGIN.x;
                  bp.lz = seat.z - RESTAURANT_INTERIOR_ORIGIN.z;
                  bp.yaw = seat.yaw;
                  rig.root.position.set(
                    bp.lx,
                    seat.y - RESTAURANT_INTERIOR_ORIGIN.y - 0.22,
                    bp.lz,
                  );
                  rig.root.rotation.y = seat.yaw;
                  bp.state = 'browsing_menu';
                  bp.timer = 2.6 + (p % 3) * 0.7;
                }
              }
            } else {
              const step = Math.min(dist, 2.05 * dt);
              bp.lx += (dx / dist) * step;
              bp.lz += (dz / dist) * step;
              bp.yaw = turnYawToward(bp.yaw, Math.atan2(dx, dz), 8, dt);
              bp.walkPhase += dt * 8.2;
              const swing = Math.sin(bp.walkPhase) * 0.42;
              rig.root.position.set(bp.lx, 0, bp.lz);
              rig.root.rotation.y = bp.yaw;
              rig.leftLegPivot.rotation.x = swing;
              rig.rightLegPivot.rotation.x = -swing;
              rig.leftArmPivot.rotation.set(-swing * 0.55, 0, -0.14);
              rig.rightArmPivot.rotation.set(swing * 0.55, 0, 0.14);
              rig.headGroup.rotation.set(0.02, Math.sin(elapsed * 1.4 + bp.phase) * 0.1, 0);
            }
          }
        } else if (bp.state === 'browsing_menu') {
          rig.leftLegPivot.rotation.x = -1.36;
          rig.rightLegPivot.rotation.x = -1.36;
          rig.leftArmPivot.rotation.set(-0.62, 0.24, -0.12);
          rig.rightArmPivot.rotation.set(-0.62, -0.24, 0.12);
          rig.headGroup.rotation.set(0.24, Math.sin(elapsed * 1.5 + bp.phase) * 0.14, 0);
          bp.timer -= dt;
          if (bp.timer <= 0) {
            bp.state = 'ringing_bell';
            bp.timer = 0.85;
            if (!bp.isBar && bp.seatId) {
              ringTableBellVisual(bp.seatId);
            }
          }
        } else if (bp.state === 'ringing_bell') {
          rig.leftLegPivot.rotation.x = -1.36;
          rig.rightLegPivot.rotation.x = -1.36;
          const tap = Math.max(0, Math.sin((0.85 - bp.timer) * 14));
          rig.rightArmPivot.rotation.set(-0.92 - tap * 0.28, -0.18, 0.1);
          rig.leftArmPivot.rotation.set(-0.42, 0.12, -0.12);
          rig.headGroup.rotation.set(0.10, 0, 0);
          bp.timer -= dt;
          if (bp.timer <= 0) {
            if (bp.isBar) {
              bp.state = 'waiting_order';
              bp.waitElapsed = 0;
              bp.timer = 4.5 + (p % 3) * 0.8;
            } else if (bp.seatId && freeWaiterCount >= 2) {
              const targetSeatId = bp.seatId;
              const targetDishId = bp.dishId;
              const dispatched = dispatchWaiterOrder(
                targetSeatId,
                targetDishId,
                () => {},
                () => {
                  bp.state = 'eating';
                  bp.timer = 11.5 + (p % 3) * 2.0;
                },
              );
              if (dispatched) {
                bp.state = 'waiting_order';
                bp.waitElapsed = 0;
              } else {
                bp.timer = 1.8;
              }
            } else {
              // Keep at least 1 free waiter immediately available for Valatine
              bp.timer = 2.0;
            }
          }
        } else if (bp.state === 'waiting_order') {
          rig.leftLegPivot.rotation.x = -1.36;
          rig.rightLegPivot.rotation.x = -1.36;
          rig.leftArmPivot.rotation.set(-0.46, 0.14, -0.12);
          rig.rightArmPivot.rotation.set(-0.46, -0.14, 0.12);
          rig.headGroup.rotation.set(0.04, Math.sin(elapsed * 1.1 + bp.phase) * 0.22, 0);
          if (bp.isBar) {
            bp.timer -= dt;
            if (bp.timer <= 0 && bp.seatId) {
              placeAutonomousPatronDish(bp.seatId, true, bp.dishId, bp.barDrink);
              bp.state = 'eating';
              bp.timer = 10.5 + (p % 3) * 1.8;
            }
          } else {
            bp.waitElapsed += dt;
            if (bp.waitElapsed > 26 && bp.seatId) {
              placeAutonomousPatronDish(bp.seatId, false, bp.dishId, bp.barDrink);
              bp.state = 'eating';
              bp.timer = 11.0;
            }
          }
        } else if (bp.state === 'eating') {
          rig.leftLegPivot.rotation.x = -1.36;
          rig.rightLegPivot.rotation.x = -1.36;
          if (bp.isBar) {
            if (rig.coffeeCup) rig.coffeeCup.visible = bp.barDrink === 'kahve';
            if (rig.teaGlass) rig.teaGlass.visible = bp.barDrink === 'cay';
            if (rig.lemonadeGlass) rig.lemonadeGlass.visible = bp.barDrink === 'limonata';
          } else {
            if (rig.forkProp) rig.forkProp.visible = true;
          }
          const sipLift = 0.5 + 0.5 * Math.sin(elapsed * 2.5 + bp.phase);
          rig.headGroup.rotation.set(
            0.08 + Math.sin(elapsed * 2.2 + bp.phase) * 0.08,
            Math.sin(elapsed * 0.9 + bp.phase) * 0.14,
            0,
          );
          rig.rightArmPivot.rotation.set(-0.74 - sipLift * 0.44, -0.18, 0.12);
          rig.leftArmPivot.rotation.set(-0.46, 0.14, -0.12);
          bp.timer -= dt;
          if (bp.timer <= 0) {
            if (bp.seatId) {
              clearSeatDeliveredDish(bp.seatId);
              const seat = seatRecordById.get(bp.seatId);
              const bench = benchSpotById.get(bp.seatId);
              if (bench && bench.occupiedBy === bp.id) {
                bench.occupiedBy = null;
              }
              if (seat) {
                const fx = Math.sin(seat.yaw);
                const fz = Math.cos(seat.yaw);
                bp.lx = seat.x - RESTAURANT_INTERIOR_ORIGIN.x + fx * 0.62;
                bp.lz = seat.z - RESTAURANT_INTERIOR_ORIGIN.z + fz * 0.62;
                rig.root.position.set(bp.lx, 0, bp.lz);
              }
              bp.seatId = null;
            }
            bp.waypoints = buildTableWaypoints(bp.lx, bp.lz, 0, 7.45);
            bp.wpIdx = 0;
            bp.state = 'leaving';
          }
        } else if (bp.state === 'leaving') {
          const wp = bp.waypoints[Math.min(bp.wpIdx, Math.max(0, bp.waypoints.length - 1))];
          if (!wp) {
            bp.state = 'away';
            bp.timer = 4.5 + (p % 4) * 1.6;
            rig.root.visible = false;
          } else {
            const dx = wp.x - bp.lx;
            const dz = wp.z - bp.lz;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.25) {
              if (bp.wpIdx < bp.waypoints.length - 1) {
                bp.wpIdx += 1;
              } else {
                bp.state = 'away';
                bp.timer = 4.5 + (p % 4) * 1.6;
                rig.root.visible = false;
              }
            } else {
              const step = Math.min(dist, 2.1 * dt);
              bp.lx += (dx / dist) * step;
              bp.lz += (dz / dist) * step;
              bp.yaw = turnYawToward(bp.yaw, Math.atan2(dx, dz), 8, dt);
              bp.walkPhase += dt * 8.4;
              const swing = Math.sin(bp.walkPhase) * 0.42;
              rig.root.position.set(bp.lx, 0, bp.lz);
              rig.root.rotation.y = bp.yaw;
              rig.leftLegPivot.rotation.x = swing;
              rig.rightLegPivot.rotation.x = -swing;
              rig.leftArmPivot.rotation.set(-swing * 0.55, 0, -0.14);
              rig.rightArmPivot.rotation.set(swing * 0.55, 0, 0.14);
              rig.headGroup.rotation.set(0.02, Math.sin(elapsed * 1.4 + bp.phase) * 0.08, 0);
            }
          }
        }
      }

      let someoneNearKitchenDoor = false;
      const kdX = restaurantInterior.kitchenDoorLocalPos.x;
      const kdZ = restaurantInterior.kitchenDoorLocalPos.z;

      for (let sIdx = 0; sIdx < interiorStaffRigs.length; sIdx++) {
        const st = interiorStaffRigs[sIdx];
        const r = st.actor;
        const rig = st.rig;
        let isWalking = false;

        if (st.activeOrder) {
          const ord = st.activeOrder;
          if (ord.phase === 'to_kitchen' || ord.phase === 'cooking') {
            ord.kitchenElapsed += dt;
          }

          if (ord.phase === 'to_table' || ord.phase === 'to_kitchen' || ord.phase === 'returning') {
            const wp = ord.waypoints[Math.min(ord.wpIdx, ord.waypoints.length - 1)];
            const dx = wp.x - st.lx;
            const dz = wp.z - st.lz;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.22) {
              if (ord.wpIdx < ord.waypoints.length - 1) {
                ord.wpIdx += 1;
              } else if (ord.phase === 'to_table') {
                ord.phase = 'taking_order';
                ord.stageTimer = 1.45;
                ord.onArrive(r.name, r.role);
              } else if (ord.phase === 'to_kitchen') {
                ord.phase = 'cooking';
              } else {
                // Reached table carrying dish -> place onto table and say "Afiyet olsun efendim."
                if (ord.carriedDishGroup) {
                  rig.bodyGroup.remove(ord.carriedDishGroup);
                  disposeTransient(ord.carriedDishGroup);
                  ord.carriedDishGroup = null;
                }
                rig.propGroup.visible = true;
                const oldDish = deliveredDishesBySeat.get(ord.seatId);
                if (oldDish) {
                  deliveredDishGroup.remove(oldDish);
                  disposeTransient(oldDish);
                }
                const placedDish = createRestaurantDishMesh(ord.dishId);
                placedDish.position.set(ord.foodLocalX, ord.foodLocalY, ord.foodLocalZ);
                deliveredDishGroup.add(placedDish);
                deliveredDishesBySeat.set(ord.seatId, placedDish);

                ord.phase = 'delivering';
                ord.stageTimer = 1.65;
                ord.onDeliver(r.name, r.role);
              }
            } else {
              isWalking = true;
              const step = Math.min(dist, 2.85 * dt);
              st.lx += (dx / dist) * step;
              st.lz += (dz / dist) * step;
              r.yaw = turnYawToward(r.yaw, Math.atan2(dx, dz), 9, dt);
              st.walkPhase += dt * 9.8;
            }
          } else if (ord.phase === 'taking_order') {
            ord.stageTimer -= dt;
            r.yaw = turnYawToward(
              r.yaw,
              Math.atan2(ord.faceSeatLx - st.lx, ord.faceSeatLz - st.lz),
              8,
              dt,
            );
            if (ord.stageTimer <= 0) {
              ord.phase = 'to_kitchen';
              ord.kitchenElapsed = 0;
              ord.waypoints = [
                { x: -0.25, z: 2.35 },
                { x: -6.4, z: 5.4 },
                { x: -8.92, z: 5.4 },
                {
                  x: restaurantInterior.kitchenPrepSpot.x,
                  z: restaurantInterior.kitchenPrepSpot.z,
                },
              ];
              ord.wpIdx = 0;
            }
          } else if (ord.phase === 'cooking') {
            r.yaw = turnYawToward(r.yaw, Math.PI, 6, dt);
            if (ord.kitchenElapsed >= 15.0) {
              // Dish cooked! Pick up 3D dish on serving platter and return to customer's table
              rig.propGroup.visible = false;
              const holder = new THREE.Group();
              const tray = new THREE.Mesh(
                new THREE.CylinderGeometry(0.20, 0.18, 0.02, 14),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 }),
              );
              const dish = createRestaurantDishMesh(ord.dishId);
              dish.position.y = 0.012;
              holder.add(tray, dish);
              holder.position.set(0, 0.02, 0.34);
              rig.bodyGroup.add(holder);
              ord.carriedDishGroup = holder;

              ord.phase = 'returning';
              ord.waypoints = buildTableWaypoints(st.lx, st.lz, ord.serveLx, ord.serveLz);
              ord.wpIdx = 0;
            }
          } else if (ord.phase === 'delivering') {
            ord.stageTimer -= dt;
            r.yaw = turnYawToward(
              r.yaw,
              Math.atan2(ord.faceSeatLx - st.lx, ord.faceSeatLz - st.lz),
              8,
              dt,
            );
            if (ord.stageTimer <= 0) {
              st.activeOrder = null;
            }
          }
        } else if (st.patrolRoute && st.patrolRoute.length > 0) {
          if (r.waitTimer > 0) {
            r.waitTimer = Math.max(0, r.waitTimer - dt);
          } else if (st.routeWait > 0) {
            st.routeWait = Math.max(0, st.routeWait - dt);
          } else {
            const pt = st.patrolRoute[st.routeIdx % st.patrolRoute.length];
            const dx = pt.x - st.lx;
            const dz = pt.z - st.lz;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.22) {
              st.routeIdx = (st.routeIdx + 1) % st.patrolRoute.length;
              st.routeWait = 1.6 + (sIdx % 3) * 0.7;
            } else {
              isWalking = true;
              const step = Math.min(dist, 1.35 * dt);
              st.lx += (dx / dist) * step;
              st.lz += (dz / dist) * step;
              r.yaw = turnYawToward(r.yaw, Math.atan2(dx, dz), 6, dt);
              st.walkPhase += dt * 6.8;
            }
          }
        } else {
          if (r.waitTimer > 0) {
            r.waitTimer = Math.max(0, r.waitTimer - dt);
          } else {
            r.yaw = turnYawToward(r.yaw, st.baseYaw, 4, dt);
          }
        }

        if (Math.hypot(st.lx - kdX, st.lz - kdZ) < 1.75) {
          someoneNearKitchenDoor = true;
        }

        r.x = RESTAURANT_INTERIOR_ORIGIN.x + st.lx;
        r.z = RESTAURANT_INTERIOR_ORIGIN.z + st.lz;
        rig.root.position.set(st.lx, 0, st.lz);
        rig.root.rotation.y = r.yaw;

        const inter = interiorInteractables.find((it) => it.id === r.id);
        if (inter) {
          inter.x = r.x;
          inter.z = r.z;
        }

        const wingFlap = Math.sin(elapsed * 22 + sIdx * 1.9) * 0.22;
        rig.leftWing.rotation.y = 0.34 + wingFlap;
        rig.rightWing.rotation.y = -0.34 - wingFlap;
        rig.headGroup.rotation.y = Math.sin(elapsed * 1.3 + sIdx) * 0.12;

        if (isWalking) {
          const swing = Math.sin(st.walkPhase) * 0.42;
          rig.leftLegPivot.rotation.x = swing;
          rig.rightLegPivot.rotation.x = -swing;
          if (st.activeOrder?.carriedDishGroup) {
            rig.leftArmPivot.rotation.set(-0.98, 0.22, -0.14);
            rig.rightArmPivot.rotation.set(-0.98, -0.22, 0.14);
          } else if (st.roleType === 'head_waiter' || st.roleType === 'waitress') {
            rig.leftArmPivot.rotation.x = -swing * 0.45;
            rig.rightArmPivot.rotation.set(-0.82 + swing * 0.05, 0, 0.16);
          } else {
            rig.leftArmPivot.rotation.x = -swing * 0.55;
            rig.rightArmPivot.rotation.set(swing * 0.55, 0, 0.14);
          }
        } else {
          rig.leftLegPivot.rotation.x = 0;
          rig.rightLegPivot.rotation.x = 0;
          if (st.activeOrder?.carriedDishGroup) {
            rig.leftArmPivot.rotation.set(-0.98, 0.22, -0.14);
            rig.rightArmPivot.rotation.set(-0.98, -0.22, 0.14);
          } else if (st.roleType === 'bartender') {
            rig.rightArmPivot.rotation.set(-0.92 + Math.sin(elapsed * 12) * 0.24, 0, 0.18);
            if (rig.shakerPivot) {
              rig.shakerPivot.rotation.z = Math.sin(elapsed * 14) * 0.38;
            }
            rig.leftArmPivot.rotation.set(-0.22, 0, -0.14);
          } else if (st.roleType === 'head_waiter' || st.roleType === 'waitress') {
            rig.rightArmPivot.rotation.set(-0.78 + Math.sin(elapsed * 2.2 + sIdx) * 0.04, 0, 0.16);
            rig.leftArmPivot.rotation.set(-0.18 + Math.sin(elapsed * 1.8) * 0.06, 0, -0.12);
          } else if (st.roleType === 'head_chef') {
            rig.leftArmPivot.rotation.set(-0.75, 0, -0.16);
            rig.rightArmPivot.rotation.set(-0.62 + Math.sin(elapsed * 4.2) * 0.18, 0, 0.16);
          } else if (st.roleType === 'cleaner') {
            const sweep = Math.sin(elapsed * 3.1) * 0.28;
            rig.rightArmPivot.rotation.set(-0.42 + sweep, 0, 0.12);
            rig.leftArmPivot.rotation.set(-0.28 - sweep * 0.5, 0, -0.12);
          } else if (st.roleType === 'hostess') {
            rig.leftArmPivot.rotation.set(-0.56, 0, -0.16);
            rig.rightArmPivot.rotation.set(-0.48 + Math.sin(elapsed * 2.0) * 0.14, 0, 0.26);
          } else if (st.roleType === 'order_waiter') {
            rig.leftArmPivot.rotation.set(-0.62, 0, -0.16);
            rig.rightArmPivot.rotation.set(-0.48 + Math.sin(elapsed * 5.0) * 0.10, 0, 0.12);
          } else {
            rig.leftArmPivot.rotation.set(-0.65, 0.45, -0.25);
            rig.rightArmPivot.rotation.set(-0.65, -0.45, 0.25);
          }
        }
      }

      // Swing Kitchen Door automatically open whenever a Waiter or Chef crosses
      const targetDoorRot = someoneNearKitchenDoor ? -1.35 : 0;
      restaurantInterior.kitchenDoorPivot.rotation.y = THREE.MathUtils.damp(
        restaurantInterior.kitchenDoorPivot.rotation.y,
        targetDoorRot,
        7.5,
        dt,
      );
    }

    // Animate Outdoor Terrace Bell bounce, Door Swing & Outdoor Waiter Service
    outdoorTableBells.forEach((bEntry, tIdx) => {
      const bt = outdoorBellBounceTimers.get(tIdx) ?? 0;
      if (bt > 0) {
        const next = Math.max(0, bt - dt);
        outdoorBellBounceTimers.set(tIdx, next);
        bEntry.mesh.position.y = bEntry.baseY + Math.abs(Math.sin(next * 18)) * 0.035;
      } else {
        bEntry.mesh.position.y = bEntry.baseY;
      }
    });

    let outdoorDoorShouldOpen = false;
    if (!restaurantInteriorOpen && outdoorWaiterState.order) {
      const ord = outdoorWaiterState.order;
      let isWalking = false;

      if (ord.phase === 'cooking') {
        outdoorWaiterRig.root.visible = false;
        ord.kitchenElapsed += dt;
        if (ord.kitchenElapsed >= 15.0) {
          outdoorWaiterRig.propGroup.visible = false;
          const holder = new THREE.Group();
          const tray = new THREE.Mesh(
            new THREE.CylinderGeometry(0.20, 0.18, 0.02, 14),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 }),
          );
          const dish = createRestaurantDishMesh(ord.dishId);
          dish.position.y = 0.012;
          holder.add(tray, dish);
          holder.position.set(0, 0.02, 0.34);
          outdoorWaiterRig.bodyGroup.add(holder);
          ord.carriedDishGroup = holder;

          outdoorWaiterState.x = tavernDoorWorldPos.x;
          outdoorWaiterState.y = tavernDoorWorldPos.y;
          outdoorWaiterState.z = tavernSpZ + 1.25;
          outdoorWaiterState.yaw = 0;
          ord.phase = 'serving_out';
          ord.waypoints = buildOutdoorTerraceWaypoints(true, ord.serveX, ord.serveZ);
          ord.wpIdx = 0;
        }
      } else if (
        ord.phase === 'emerging' ||
        ord.phase === 'returning_inside' ||
        ord.phase === 'serving_out' ||
        ord.phase === 'going_home'
      ) {
        const wp = ord.waypoints[Math.min(ord.wpIdx, ord.waypoints.length - 1)];
        const dx = wp.x - outdoorWaiterState.x;
        const dz = wp.z - outdoorWaiterState.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.22) {
          if (ord.wpIdx < ord.waypoints.length - 1) {
            ord.wpIdx += 1;
          } else if (ord.phase === 'emerging') {
            ord.phase = 'taking_order';
            ord.stageTimer = 1.45;
            ord.onArrive('Garson Arı Petek', 'Dış Teras Garsonu');
          } else if (ord.phase === 'returning_inside') {
            ord.phase = 'cooking';
            ord.kitchenElapsed = 0;
            outdoorWaiterRig.root.visible = false;
          } else if (ord.phase === 'serving_out') {
            if (ord.carriedDishGroup) {
              outdoorWaiterRig.bodyGroup.remove(ord.carriedDishGroup);
              disposeTransient(ord.carriedDishGroup);
              ord.carriedDishGroup = null;
            }
            outdoorWaiterRig.propGroup.visible = true;
            const prevDish = outdoorDeliveredDishesBySeat.get(ord.seatId);
            if (prevDish) {
              outdoorDeliveredDishGroup.remove(prevDish);
              disposeTransient(prevDish);
            }
            const placed = createRestaurantDishMesh(ord.dishId);
            placed.position.set(ord.foodX, ord.foodY, ord.foodZ);
            outdoorDeliveredDishGroup.add(placed);
            outdoorDeliveredDishesBySeat.set(ord.seatId, placed);

            ord.phase = 'delivering';
            ord.stageTimer = 1.55;
            ord.onDeliver('Garson Arı Petek', 'Dış Teras Garsonu');
          } else {
            outdoorWaiterState.order = null;
            outdoorWaiterRig.root.visible = false;
          }
        } else {
          isWalking = true;
          const step = Math.min(dist, 2.75 * dt);
          outdoorWaiterState.x += (dx / dist) * step;
          outdoorWaiterState.z += (dz / dist) * step;
          outdoorWaiterState.yaw = turnYawToward(outdoorWaiterState.yaw, Math.atan2(dx, dz), 9, dt);
          outdoorWaiterState.walkPhase += dt * 9.6;

          const wx = outdoorWaiterState.x;
          const wz = outdoorWaiterState.z;
          const onPatio = wx >= tavernSpX - 6.1 && wx <= tavernSpX - 2.6 && wz >= tavernSpZ - 1.3 && wz <= tavernSpZ + 2.92;
          const inDoorArch = Math.abs(wx - tavernDoorWorldPos.x) < 1.1 && wz < tavernSpZ + 2.35;
          outdoorWaiterState.y =
            onPatio || inDoorArch ? villageY + 0.36 : meadowGroundHeightAt(wx, wz);
        }
      } else if (ord.phase === 'taking_order') {
        ord.stageTimer -= dt;
        outdoorWaiterState.yaw = turnYawToward(
          outdoorWaiterState.yaw,
          Math.atan2(ord.faceSeatX - outdoorWaiterState.x, ord.faceSeatZ - outdoorWaiterState.z),
          8,
          dt,
        );
        if (ord.stageTimer <= 0) {
          ord.phase = 'returning_inside';
          ord.waypoints = buildOutdoorTerraceWaypoints(false, ord.serveX, ord.serveZ);
          ord.wpIdx = 0;
        }
      } else if (ord.phase === 'delivering') {
        ord.stageTimer -= dt;
        outdoorWaiterState.yaw = turnYawToward(
          outdoorWaiterState.yaw,
          Math.atan2(ord.faceSeatX - outdoorWaiterState.x, ord.faceSeatZ - outdoorWaiterState.z),
          8,
          dt,
        );
        if (ord.stageTimer <= 0) {
          ord.phase = 'going_home';
          ord.waypoints = buildOutdoorTerraceWaypoints(false, ord.serveX, ord.serveZ);
          ord.wpIdx = 0;
        }
      }

      if (outdoorWaiterState.order && outdoorWaiterState.order.phase !== 'cooking') {
        const curOrd = outdoorWaiterState.order;
        const hiddenBehindClosedWall = outdoorWaiterState.z < tavernDoorWorldPos.z - 0.18;
        outdoorWaiterRig.root.visible = !hiddenBehindClosedWall;
        outdoorWaiterRig.root.position.set(
          outdoorWaiterState.x,
          outdoorWaiterState.y,
          outdoorWaiterState.z,
        );
        outdoorWaiterRig.root.rotation.y = outdoorWaiterState.yaw;

        if (
          Math.hypot(
            outdoorWaiterState.x - tavernDoorWorldPos.x,
            outdoorWaiterState.z - tavernDoorWorldPos.z,
          ) < 1.55
        ) {
          outdoorDoorShouldOpen = true;
        }

        const wingFlap = Math.sin(elapsed * 22) * 0.22;
        outdoorWaiterRig.leftWing.rotation.y = 0.34 + wingFlap;
        outdoorWaiterRig.rightWing.rotation.y = -0.34 - wingFlap;

        const useUmbrella =
          isRaining &&
          !curOrd.carriedDishGroup &&
          outdoorWaiterState.z > tavernDoorWorldPos.z + 0.15;
        outdoorWaiterRig.umbrellaPivot.visible = useUmbrella;

        if (isWalking) {
          const swing = Math.sin(outdoorWaiterState.walkPhase) * 0.42;
          outdoorWaiterRig.leftLegPivot.rotation.x = swing;
          outdoorWaiterRig.rightLegPivot.rotation.x = -swing;
          if (curOrd.carriedDishGroup) {
            outdoorWaiterRig.leftArmPivot.rotation.set(-0.98, 0.22, -0.14);
            outdoorWaiterRig.rightArmPivot.rotation.set(-0.98, -0.22, 0.14);
          } else if (useUmbrella) {
            outdoorWaiterRig.leftArmPivot.rotation.x = -swing * 0.45;
            outdoorWaiterRig.rightArmPivot.rotation.set(-1.02 + swing * 0.05, 0, 0.16);
          } else {
            outdoorWaiterRig.leftArmPivot.rotation.x = -swing * 0.45;
            outdoorWaiterRig.rightArmPivot.rotation.set(-0.82 + swing * 0.05, 0, 0.16);
          }
        } else {
          outdoorWaiterRig.leftLegPivot.rotation.x = 0;
          outdoorWaiterRig.rightLegPivot.rotation.x = 0;
          if (curOrd.carriedDishGroup) {
            outdoorWaiterRig.leftArmPivot.rotation.set(-0.98, 0.22, -0.14);
            outdoorWaiterRig.rightArmPivot.rotation.set(-0.98, -0.22, 0.14);
          } else if (useUmbrella) {
            outdoorWaiterRig.leftArmPivot.rotation.set(-0.18, 0, -0.12);
            outdoorWaiterRig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
          } else {
            outdoorWaiterRig.rightArmPivot.rotation.set(-0.78 + Math.sin(elapsed * 2.2) * 0.04, 0, 0.16);
            outdoorWaiterRig.leftArmPivot.rotation.set(-0.18, 0, -0.12);
          }
        }
      }
    } else {
      outdoorWaiterRig.root.visible = false;
      outdoorWaiterRig.umbrellaPivot.visible = false;
    }

    if (outdoorDoorLeftPivot && outdoorDoorRightPivot) {
      const targetL = outdoorDoorShouldOpen ? -1.32 : 0;
      const targetR = outdoorDoorShouldOpen ? 1.32 : 0;
      outdoorDoorLeftPivot.rotation.y = THREE.MathUtils.damp(
        outdoorDoorLeftPivot.rotation.y,
        targetL,
        7.5,
        dt,
      );
      outdoorDoorRightPivot.rotation.y = THREE.MathUtils.damp(
        outdoorDoorRightPivot.rotation.y,
        targetR,
        7.5,
        dt,
      );
    }

    // Animate stone water well bucket dip animation & glowing repair objective marker
    if (wellDrawTimer > 0) {
      wellDrawTimer = Math.max(0, wellDrawTimer - dt);
      const u = 1 - wellDrawTimer / 2.6;
      const depth = u < 0.42 ? u / 0.42 : u < 0.58 ? 1 : 1 - (u - 0.58) / 0.42;
      stoneWell.setBucketDepth(0.08 + depth * 0.86);
    }
    stoneWell.waterDisc.position.y = 0.56 + Math.sin(elapsed * 2.4) * 0.008;
    if (repairMarkerGroup.visible) {
      rmRing.rotation.z = elapsed * 1.4;
      rmBeacon.position.y = 1.62 + Math.sin(elapsed * 3.8) * 0.16;
      rmBeacon.rotation.y = elapsed * 2.2;
    }

    // Animate Old Bee Mike's two-story house interior flames & warm hearth light
    if (mikeHouseInteriorOpen) {
      for (let f = 0; f < mikeHouseInterior.flameMeshes.length; f++) {
        const fl = mikeHouseInterior.flameMeshes[f];
        const s = 0.88 + Math.sin(elapsed * 11.6 + f * 1.7) * 0.18;
        fl.scale.set(0.94 + Math.cos(elapsed * 8.1 + f) * 0.09, s, 0.94);
      }
      if (mikeHouseInterior.lanternLights.length >= 3) {
        mikeHouseInterior.lanternLights[0].intensity = 4.4 + Math.sin(elapsed * 6.2) * 0.20;
        mikeHouseInterior.lanternLights[1].intensity = 4.1 + Math.sin(elapsed * 10.4 + 0.8) * 0.42;
        mikeHouseInterior.lanternLights[2].intensity = 3.6 + Math.sin(elapsed * 5.8 + 1.5) * 0.16;
      }
    }

    // Animate Liman Kafe Interior flames, warm lights, Kafeci Ela, Cafe Patrons & Waiter Bee drink service
    if (cafeInteriorOpen) {
      for (let f = 0; f < cafeInterior.flameMeshes.length; f++) {
        const fl = cafeInterior.flameMeshes[f];
        const s = 0.88 + Math.sin(elapsed * 11.2 + f * 1.6) * 0.16;
        fl.scale.set(0.95 + Math.cos(elapsed * 7.8 + f) * 0.08, s, 0.95);
      }
      if (cafeInterior.lanternLights.length >= 3) {
        cafeInterior.lanternLights[0].intensity = 4.0 + Math.sin(elapsed * 6.5) * 0.22;
        cafeInterior.lanternLights[1].intensity = 3.6 + Math.sin(elapsed * 9.8 + 1.1) * 0.36;
        cafeInterior.lanternLights[2].intensity = 3.2 + Math.sin(elapsed * 7.4 + 2.0) * 0.18;
      }

      // Autonomous Coffee/Tea Patrons
      for (let p = 0; p < cafePatrons.length; p++) {
        const cp = cafePatrons[p];
        const rig = cp.rig;
        if (rig.coffeeCup) rig.coffeeCup.visible = cp.drink === 'kahve';
        if (rig.teaGlass) rig.teaGlass.visible = cp.drink === 'cay';
        const wingFlap = Math.sin(elapsed * 19 + cp.phase) * 0.16;
        rig.leftWing.rotation.y = 0.32 + wingFlap;
        rig.rightWing.rotation.y = -0.32 - wingFlap;
        const sipLift = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + cp.phase);
        rig.headGroup.rotation.set(0.06 + sipLift * 0.06, Math.sin(elapsed * 0.85 + cp.phase) * 0.14, 0);
        rig.rightArmPivot.rotation.set(-0.76 - sipLift * 0.38, -0.16, 0.12);
        rig.leftArmPivot.rotation.set(-0.42, 0.14, -0.12);
      }

      // Barista Bee (Kafeci Ela) behind coffee counter
      if (cafeBaristaActor.waitTimer > 0) {
        cafeBaristaActor.waitTimer = Math.max(0, cafeBaristaActor.waitTimer - dt);
      } else {
        cafeBaristaActor.yaw = turnYawToward(cafeBaristaActor.yaw, 0, 4, dt);
      }
      cafeBaristaRig.root.rotation.y = cafeBaristaActor.yaw;
      cafeBaristaRig.leftWing.rotation.y = 0.34 + Math.sin(elapsed * 21) * 0.18;
      cafeBaristaRig.rightWing.rotation.y = -0.34 - Math.sin(elapsed * 21) * 0.18;
      cafeBaristaRig.leftArmPivot.rotation.set(-0.28 + Math.sin(elapsed * 2.0) * 0.08, 0, -0.12);
      cafeBaristaRig.rightArmPivot.rotation.set(-0.42 + Math.cos(elapsed * 2.3) * 0.12, 0, 0.14);
      cafeBaristaRig.headGroup.rotation.set(0.04, Math.sin(elapsed * 1.1) * 0.14, 0);

      // Waiter Bee (Garson Arı Köpük) patrolling & delivering coffee/tea orders
      let cwWalking = false;
      const cwOrd = cafeWaiterState.activeOrder;
      if (cwOrd) {
        if (cwOrd.phase === 'to_table' || cwOrd.phase === 'to_counter' || cwOrd.phase === 'returning') {
          const wp = cwOrd.waypoints[Math.min(cwOrd.wpIdx, cwOrd.waypoints.length - 1)];
          const dx = wp.x - cafeWaiterState.lx;
          const dz = wp.z - cafeWaiterState.lz;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.22) {
            if (cwOrd.wpIdx < cwOrd.waypoints.length - 1) {
              cwOrd.wpIdx += 1;
            } else if (cwOrd.phase === 'to_table') {
              cwOrd.phase = 'taking_order';
              cwOrd.stageTimer = 1.15;
              cwOrd.onArrive(cafeWaiterActor.name, cafeWaiterActor.role);
            } else if (cwOrd.phase === 'to_counter') {
              cwOrd.phase = 'brewing';
              cwOrd.stageTimer = 4.2;
            } else {
              if (cwOrd.carriedDrinkGroup) {
                cafeWaiterRig.bodyGroup.remove(cwOrd.carriedDrinkGroup);
                disposeTransient(cwOrd.carriedDrinkGroup);
                cwOrd.carriedDrinkGroup = null;
              }
              cafeWaiterRig.propGroup.visible = true;
              clearCafeDeliveredDrink(cwOrd.seatId);
              const placed = createBarPatronDrinkMesh(cwOrd.drink);
              placed.position.set(cwOrd.foodLocalX, cwOrd.foodLocalY, cwOrd.foodLocalZ);
              cafeDeliveredDrinkGroup.add(placed);
              cafeDeliveredDrinksBySeat.set(cwOrd.seatId, placed);

              cwOrd.phase = 'delivering';
              cwOrd.stageTimer = 1.35;
              cwOrd.onDeliver(cafeWaiterActor.name, cafeWaiterActor.role);
            }
          } else {
            cwWalking = true;
            const step = Math.min(dist, 2.75 * dt);
            cafeWaiterState.lx += (dx / dist) * step;
            cafeWaiterState.lz += (dz / dist) * step;
            cafeWaiterActor.yaw = turnYawToward(cafeWaiterActor.yaw, Math.atan2(dx, dz), 9, dt);
            cafeWaiterState.walkPhase += dt * 9.5;
          }
        } else if (cwOrd.phase === 'taking_order') {
          cwOrd.stageTimer -= dt;
          cafeWaiterActor.yaw = turnYawToward(
            cafeWaiterActor.yaw,
            Math.atan2(cwOrd.faceSeatLx - cafeWaiterState.lx, cwOrd.faceSeatLz - cafeWaiterState.lz),
            8,
            dt,
          );
          if (cwOrd.stageTimer <= 0) {
            cwOrd.phase = 'to_counter';
            cwOrd.waypoints = buildCafeWaypoints(cafeWaiterState.lx, cafeWaiterState.lz, 0.65, -3.55);
            cwOrd.wpIdx = 0;
          }
        } else if (cwOrd.phase === 'brewing') {
          cwOrd.stageTimer -= dt;
          cafeWaiterActor.yaw = turnYawToward(cafeWaiterActor.yaw, Math.PI, 7, dt);
          if (cwOrd.stageTimer <= 0) {
            cafeWaiterRig.propGroup.visible = false;
            const holder = new THREE.Group();
            const tray = new THREE.Mesh(
              new THREE.CylinderGeometry(0.18, 0.16, 0.02, 14),
              new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 }),
            );
            const drinkMesh = createBarPatronDrinkMesh(cwOrd.drink);
            drinkMesh.position.y = 0.012;
            holder.add(tray, drinkMesh);
            holder.position.set(0, 0.02, 0.34);
            cafeWaiterRig.bodyGroup.add(holder);
            cwOrd.carriedDrinkGroup = holder;

            cwOrd.phase = 'returning';
            cwOrd.waypoints = buildCafeWaypoints(
              cafeWaiterState.lx,
              cafeWaiterState.lz,
              cwOrd.serveLx,
              cwOrd.serveLz,
            );
            cwOrd.wpIdx = 0;
          }
        } else if (cwOrd.phase === 'delivering') {
          cwOrd.stageTimer -= dt;
          cafeWaiterActor.yaw = turnYawToward(
            cafeWaiterActor.yaw,
            Math.atan2(cwOrd.faceSeatLx - cafeWaiterState.lx, cwOrd.faceSeatLz - cafeWaiterState.lz),
            8,
            dt,
          );
          if (cwOrd.stageTimer <= 0) {
            cafeWaiterState.activeOrder = null;
          }
        }
      } else if (cafeWaiterActor.waitTimer > 0) {
        cafeWaiterActor.waitTimer = Math.max(0, cafeWaiterActor.waitTimer - dt);
      } else if (cafeWaiterState.routeWait > 0) {
        cafeWaiterState.routeWait = Math.max(0, cafeWaiterState.routeWait - dt);
      } else {
        const pt = cafeWaiterState.patrolRoute[cafeWaiterState.routeIdx % cafeWaiterState.patrolRoute.length];
        const dx = pt.x - cafeWaiterState.lx;
        const dz = pt.z - cafeWaiterState.lz;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.22) {
          cafeWaiterState.routeIdx = (cafeWaiterState.routeIdx + 1) % cafeWaiterState.patrolRoute.length;
          cafeWaiterState.routeWait = 1.8;
        } else {
          cwWalking = true;
          const step = Math.min(dist, 1.35 * dt);
          cafeWaiterState.lx += (dx / dist) * step;
          cafeWaiterState.lz += (dz / dist) * step;
          cafeWaiterActor.yaw = turnYawToward(cafeWaiterActor.yaw, Math.atan2(dx, dz), 6, dt);
          cafeWaiterState.walkPhase += dt * 6.8;
        }
      }

      cafeWaiterActor.x = CAFE_INTERIOR_ORIGIN.x + cafeWaiterState.lx;
      cafeWaiterActor.z = CAFE_INTERIOR_ORIGIN.z + cafeWaiterState.lz;
      cafeWaiterRig.root.position.set(cafeWaiterState.lx, 0, cafeWaiterState.lz);
      cafeWaiterRig.root.rotation.y = cafeWaiterActor.yaw;
      const cwInter = cafeInteractables.find((it) => it.id === cafeWaiterActor.id);
      if (cwInter) {
        cwInter.x = cafeWaiterActor.x;
        cwInter.z = cafeWaiterActor.z;
      }

      const cwWing = Math.sin(elapsed * 22) * 0.2;
      cafeWaiterRig.leftWing.rotation.y = 0.34 + cwWing;
      cafeWaiterRig.rightWing.rotation.y = -0.34 - cwWing;
      cafeWaiterRig.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.12;
      if (cwWalking) {
        const swing = Math.sin(cafeWaiterState.walkPhase) * 0.42;
        cafeWaiterRig.leftLegPivot.rotation.x = swing;
        cafeWaiterRig.rightLegPivot.rotation.x = -swing;
        if (cwOrd?.carriedDrinkGroup) {
          cafeWaiterRig.leftArmPivot.rotation.set(-0.98, 0.22, -0.14);
          cafeWaiterRig.rightArmPivot.rotation.set(-0.98, -0.22, 0.14);
        } else {
          cafeWaiterRig.leftArmPivot.rotation.x = -swing * 0.45;
          cafeWaiterRig.rightArmPivot.rotation.set(-0.82 + swing * 0.05, 0, 0.16);
        }
      } else {
        cafeWaiterRig.leftLegPivot.rotation.x = 0;
        cafeWaiterRig.rightLegPivot.rotation.x = 0;
        if (cwOrd?.carriedDrinkGroup) {
          cafeWaiterRig.leftArmPivot.rotation.set(-0.98, 0.22, -0.14);
          cafeWaiterRig.rightArmPivot.rotation.set(-0.98, -0.22, 0.14);
        } else {
          cafeWaiterRig.leftArmPivot.rotation.set(-0.62, 0, -0.16);
          cafeWaiterRig.rightArmPivot.rotation.set(-0.48 + Math.sin(elapsed * 4.5) * 0.10, 0, 0.12);
        }
      }
    }

    // Orbiting harbor seagulls
    for (let i = 0; i < gulls.length; i++) {
      const g = gulls[i];
      if (!g.root.visible) continue;
      const ang = elapsed * g.speed + g.phase;
      const nx = g.centerX + Math.cos(ang) * g.orbitRx;
      const nz = g.centerZ + Math.sin(ang) * g.orbitRz;
      const vx = -Math.sin(ang) * g.orbitRx * g.speed;
      const vz = Math.cos(ang) * g.orbitRz * g.speed;
      const ny = g.baseY + Math.sin(elapsed * 1.4 + g.phase) * 0.55;
      g.root.position.set(nx, ny, nz);
      g.root.rotation.set(0, Math.atan2(vx, vz), 0);
      g.bodyGroup.rotation.set(0, 0, -0.2);
      const s = Math.sin(elapsed * 10.5 + g.phase);
      g.leftWingPivot.rotation.z = s * 0.52 + 0.08;
      g.rightWingPivot.rotation.z = -(s * 0.52 + 0.08);
      g.leftOuterWing.rotation.z = s * 0.32 - 0.12;
      g.rightOuterWing.rotation.z = -(s * 0.32 - 0.12);
    }

    distantDragonEvent.update(
      dt,
      elapsed,
      restaurantInteriorOpen || cafeInteriorOpen || mikeHouseInteriorOpen,
      currentNightFactor,
    );
  };

  return {
    group,
    captainMike,
    captainShip,
    captainShipCollider,
    interactables,
    colliders,
    residents,
    wagons: wagonStates,
    interiorOrigin: RESTAURANT_INTERIOR_ORIGIN,
    interiorSpawn: {
      x: RESTAURANT_INTERIOR_ORIGIN.x,
      y: RESTAURANT_INTERIOR_ORIGIN.y,
      z: RESTAURANT_INTERIOR_ORIGIN.z + 6.65,
      yaw: Math.PI,
    },
    interiorExitReturn: {
      x: 15.75,
      y: meadowGroundHeightAt(15.75, 11.15),
      z: 11.15,
      yaw: 0,
    },
    interiorColliders,
    interiorInteractables,
    interiorResidents,
    interiorGroundHeightAt: () => RESTAURANT_INTERIOR_ORIGIN.y,
    setRestaurantInteriorOpen,
    dispatchWaiterOrder,
    setTableMenuBookVisible,
    ringTableBellVisual,
    clearSeatDeliveredDish,
    clearInteriorOrders,
    cafeOrigin: CAFE_INTERIOR_ORIGIN,
    cafeSpawn: {
      x: CAFE_INTERIOR_ORIGIN.x,
      y: CAFE_INTERIOR_ORIGIN.y,
      z: CAFE_INTERIOR_ORIGIN.z + 6.45,
      yaw: Math.PI,
    },
    cafeExitReturn: {
      x: -13.23,
      y: meadowGroundHeightAt(-13.23, 11.05),
      z: 11.05,
      yaw: 0,
    },
    cafeColliders,
    cafeInteractables,
    cafeResidents,
    cafeGroundHeightAt: cafeInterior.groundHeightAt,
    setCafeInteriorOpen,
    dispatchCafeWaiterOrder,
    placeCafeBarDrink,
    clearCafeDeliveredDrink,
    clearCafeOrders,
    summitHousePos: SUMMIT_HOUSE_POS,
    tarpBoatPos: TARP_BOAT_POS,
    tarpBoatCtrl: {
      setTarpLift: tarpBoat.setTarpLift,
      setVisible: (v: boolean) => {
        tarpBoat.group.visible = v;
      },
    },
    airshipRig: repairedAirship,
    airshipHomePos: {
      x: TARP_BOAT_POS.x,
      y: TARP_BOAT_POS.y,
      z: TARP_BOAT_POS.z,
      yaw: AIRSHIP_HOME_YAW,
    },
    waterWellPos: WATER_WELL_POS,
    oldMikeActor: oldCarpenterActor,
    setOldMikeCutsceneControlled,
    setOldMikeRoutineEnabled,
    setHouseRepairStage,
    triggerWellBucketDraw,
    setRepairMarkerPos,
    mikeHouseOrigin: MIKE_HOUSE_INTERIOR_ORIGIN,
    mikeHouseSpawn: mikeHouseInterior.spawn,
    mikeHouseExitReturn: {
      x: SUMMIT_HOUSE_POS.x - 0.4,
      y: meadowGroundHeightAt(SUMMIT_HOUSE_POS.x - 0.4, SUMMIT_HOUSE_POS.z + 4.1),
      z: SUMMIT_HOUSE_POS.z + 4.1,
      yaw: 0,
    },
    mikeHouseColliders,
    mikeHouseInteractables,
    mikeHouseGroundHeightAt: mikeHouseInterior.groundHeightAt,
    setMikeHouseInteriorOpen,
    oceanUniforms,
    grassMesh,
    boutiqueMirrorUpdate,
    boutiqueDressingSpot,
    groundHeightAt: meadowGroundHeightAt,
    surfaceHeightAt: meadowGroundHeightAt,
    surfaceTypeAt,
    isSolidTerrain: (x: number, z: number) => {
      if (Math.abs(x) <= 3.6 && z >= 15.0 && z <= 76.5) return true;
      if (Math.abs(z - 31) <= 1.8 && Math.abs(x) <= 14.5) return true;
      if (Math.abs(z - 47) <= 1.8 && Math.abs(x) <= 17.5) return true;
      if (Math.abs(z - 63) <= 1.8 && Math.abs(x) <= 14.5) return true;
      return sailorMeadowTerrainHeight(x, z) > -0.35;
    },
    setNightFactor,
    setHighQualityTextures,
    setGraphicsOptions,
    setRainSurfaceWetness,
    findNearestChoppableTree,
    shakeChoppableTree,
    chopChoppableTree,
    strikeCombatTarget: (): CombatStrikeResult | null => null,
    getNearbyChat: (px: number, pz: number, elapsed: number, lang: GameLanguage): NearbyNpcChat | null => {
      if (restaurantInteriorOpen || cafeInteriorOpen || mikeHouseInteriorOpen) return null;
      let closest: HouseOwnerPair | null = null;
      let bestDistSq = 4.8 * 4.8;
      for (let i = 0; i < houseOwnerPairs.length; i++) {
        const pair = houseOwnerPairs[i];
        if (pair.state !== 'sitting_chat') continue;
        const dx = pair.benchSpot.x - px;
        const dz = pair.benchSpot.z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          closest = pair;
        }
      }
      if (!closest) return null;
      const scriptPool =
        lang === 'az'
          ? SIDEWALK_CHAT_SCRIPTS.az
          : lang === 'tr'
            ? SIDEWALK_CHAT_SCRIPTS.tr
            : SIDEWALK_CHAT_SCRIPTS.en;
      const lines = scriptPool[closest.chatIndex % scriptPool.length];
      const activeTurn: 'A' | 'B' = Math.floor(elapsed / 3.4 + closest.houseIdx) % 2 === 0 ? 'A' : 'B';
      return {
        id: closest.id,
        speakerA: closest.ownerA.name,
        speakerB: closest.ownerB.name,
        textA: lines[0],
        textB: lines[1],
        activeTurn,
      };
    },
    getActiveTalkers: (elapsed: number, lang: GameLanguage): ActiveNpcTalker[] => {
      if (restaurantInteriorOpen || cafeInteriorOpen || mikeHouseInteriorOpen) return [];
      const scriptPool =
        lang === 'az'
          ? SIDEWALK_CHAT_SCRIPTS.az
          : lang === 'tr'
            ? SIDEWALK_CHAT_SCRIPTS.tr
            : SIDEWALK_CHAT_SCRIPTS.en;
      const out: ActiveNpcTalker[] = [];
      for (let i = 0; i < houseOwnerPairs.length; i++) {
        const pair = houseOwnerPairs[i];
        if (pair.state !== 'sitting_chat') continue;
        const lines = scriptPool[pair.chatIndex % scriptPool.length];
        const activeTurn: 'A' | 'B' = Math.floor(elapsed / 3.4 + pair.houseIdx) % 2 === 0 ? 'A' : 'B';
        if (activeTurn === 'A' && pair.ownerA.rig.root.visible) {
          out.push({
            id: `${pair.id}_A`,
            speaker: pair.ownerA.name,
            text: lines[0],
            x: pair.ownerA.x,
            y: pair.ownerA.y + 1.56,
            z: pair.ownerA.z,
            tone: 'amber',
          });
        } else if (activeTurn === 'B' && pair.ownerB.rig.root.visible) {
          out.push({
            id: `${pair.id}_B`,
            speaker: pair.ownerB.name,
            text: lines[1],
            x: pair.ownerB.x,
            y: pair.ownerB.y + 1.56,
            z: pair.ownerB.z,
            tone: 'teal',
          });
        }
      }
      return out;
    },
    getBenchOccupantName: (occupantId: string): string | null => {
      const pair = houseOwnerPairs.find((p) => p.id === occupantId);
      return pair ? pair.ownerA.name : null;
    },
    renderMirrorReflection: (
      renderer: THREE.WebGLRenderer,
      scene: THREE.Scene,
      camera: THREE.Camera,
    ) => {
      if (
        !restaurantInteriorOpen &&
        !cafeInteriorOpen &&
        !mikeHouseInteriorOpen &&
        mirrorSharedState.mix > 0.01
      ) {
        roadMirrorCtrl.render(renderer, scene, camera, reflectiveRoadMeshes);
      }
    },
    resetMountainSilhouetteEvent: distantDragonEvent.reset,
    dispose: () => {
      distantDragonEvent.dispose();
      roadMirrorCtrl.dispose();
      disposeObjectHierarchy(group, {
        protectedTextures: meadowProtectedTextures,
        protectedGeometries: getSharedWorldGeometries(),
      });
    },
    update,
  };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createBoxCollider,
  createCylinderCollider,
  type BoxCollider,
  type CylinderCollider,
  type WorldCollider,
} from './collision';
import type { CombatStrikeResult } from './combatTargets';
import {
  applyHouseTextureQuality,
  applyTreeTextureQuality,
  createAppleTree,
  createBeeFantasyAirship,
  createCutTreeStumpMesh,
  createForestBoyModel,
  createForestTribalVillagerModel,
  createInstancedForestTreeAssets,
  createOldBeeCarpenterModel,
  createSeashellModel,
  createTettiraModel,
  createTettiraNestModel,
  createTreehouseBedModel,
  createWoodenBench,
  tagHouseMaterial,
  type BeeFantasyAirshipRig,
  type ForestBoyRig,
  type ForestTribalVillagerRig,
  type OldBeeCarpenterRig,
  type TettiraRig,
} from './models';
import {
  disposeObjectHierarchy,
  isMobileDeviceGpu,
  type ProceduralTextureSet,
} from './textures';
import type { InteractablePrompt, SurfaceType } from './types';
import {
  createWorldRainAndPuddleEffects,
  type PuddlePlacement,
  type RoofDripAnchor,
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
import {
  FOREST_CRASH_SPOT,
  FOREST_GIANT_TREE,
  FOREST_HUTS,
  FOREST_SWAMPS,
} from './worldMapData';

export interface TettiraActorSnapshot {
  x: number;
  y: number;
  z: number;
  alive: boolean;
  radius: number;
}

export interface TribalVillagerActorSnapshot {
  x: number;
  y: number;
  z: number;
  hutX: number;
  hutY: number;
  hutZ: number;
  radius: number;
  rig: ForestTribalVillagerRig;
}

export interface WhisperingForestWorldScene {
  group: THREE.Group;
  interactables: WorldInteractable[];
  colliders: WorldCollider[];
  skyAirship: BeeFantasyAirshipRig;
  wreckedAirship: BeeFantasyAirshipRig;
  forestBoy: ForestBoyRig;
  injuredOldBee: OldBeeCarpenterRig;
  cabinOldBee: OldBeeCarpenterRig;
  cabinOtto: ForestBoyRig;
  treehouseCabinSpot: { x: number; y: number; z: number; bedX: number; bedY: number; bedZ: number };
  treehouseDressingSpot: { x: number; y: number; z: number; faceYaw: number };
  tettiraActors: TettiraActorSnapshot[];
  villagerActors: TribalVillagerActorSnapshot[];
  treeStairWaypoints: THREE.Vector3[];
  lookoutSpot: THREE.Vector3;
  crashSmokeAnchor: THREE.Vector3;
  oceanUniforms: { uTime: { value: number } };
  grassMesh: THREE.InstancedMesh;
  groundHeightAt: (x: number, z: number) => number;
  surfaceHeightAt: (x: number, z: number) => number;
  surfaceTypeAt: (x: number, z: number) => SurfaceType;
  isSwampAt: (x: number, z: number) => boolean;
  isRainBlockedAt: (x: number, y: number, z: number) => boolean;
  isWalkable: (x: number, z: number) => boolean;
  strikeCombatTarget: (
    px: number,
    pz: number,
    yaw: number,
    range: number,
    damage: number,
  ) => CombatStrikeResult | null;
  consumeTettiraAttack: () => { damage: number; pushX: number; pushZ: number } | null;
  checkForestThreatDetection: (
    px: number,
    pz: number,
    py: number,
  ) => {
    discoverKind: 'tettira' | 'villager' | null;
    captureTarget: {
      hutX: number;
      hutY: number;
      hutZ: number;
      villagerIdx: number;
    } | null;
  };
  setCutsceneMode: (mode: 'arrival' | 'gameplay') => void;
  setCabinRecoveryMode: (mode: 'hidden' | 'resting' | 'healed') => void;
  setNightFactor: (nightMix: number) => void;
  setRainSurfaceWetness: (grassWet: boolean, sandWet: boolean) => void;
  setGraphicsOptions: (opts: WorldGraphicsOptions) => void;
  findNearestChoppableTree: (
    x: number,
    z: number,
    maxDist?: number,
  ) => { id: string; x: number; z: number } | null;
  shakeChoppableTree: (id: string) => boolean;
  chopChoppableTree: (id: string) => boolean;
  toggleTreehouseDoor: (id: string) => boolean;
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
    playerY?: number,
  ) => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Polylines matching FOREST_TRAILS in worldMapData.ts for accurate ground blending & tree clearing
const TRAIL_POLYLINES: [number, number][][] = [
  [
    [0, 82],
    [2, 64],
    [-6, 42],
    [5, 18],
    [-4, -6],
    [6, -34],
    [-5, -62],
    [2, -84],
    [0, -96],
  ],
  [
    [-6, 42],
    [-26, 48],
    [-56, 56],
    [-72, 44],
  ],
  [
    [-4, -6],
    [-34, -2],
    [-66, 6],
    [-82, -8],
  ],
  [
    [-5, -62],
    [-36, -68],
    [-74, -62],
  ],
  [
    [5, 18],
    [32, 4],
    [68, -6],
    [84, -18],
  ],
  [
    [6, -34],
    [38, -40],
    [72, -54],
  ],
  [
    [2, -84],
    [44, -82],
    [76, 22],
  ],
  [
    [2, 64],
    [36, 64],
    [66, 52],
  ],
];

function distPointToSegSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 0.0001) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  let t = ((px - ax) * vx + (pz - az) * vz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return dx * dx + dz * dz;
}

function minTrailDistance(x: number, z: number): number {
  let minSq = 1e9;
  for (let p = 0; p < TRAIL_POLYLINES.length; p++) {
    const poly = TRAIL_POLYLINES[p];
    for (let i = 0; i < poly.length - 1; i++) {
      const dSq = distPointToSegSq(
        x,
        z,
        poly[i][0],
        poly[i][1],
        poly[i + 1][0],
        poly[i + 1][1],
      );
      if (dSq < minSq) minSq = dSq;
    }
  }
  return Math.sqrt(minSq);
}

const TETTIRA_NEST_SPOTS: [number, number][] = [
  [-21, 58],
  [22, 42],
  [-16, -24],
  [28, -24],
  [26, -70],
];

function minNestDistance(x: number, z: number): number {
  let minSq = 1e9;
  for (let i = 0; i < TETTIRA_NEST_SPOTS.length; i++) {
    const dx = x - TETTIRA_NEST_SPOTS[i][0];
    const dz = z - TETTIRA_NEST_SPOTS[i][1];
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function minHutDistance(x: number, z: number): number {
  let minSq = 1e9;
  for (let i = 0; i < FOREST_HUTS.length; i++) {
    const dx = x - FOREST_HUTS[i][0];
    const dz = z - FOREST_HUTS[i][1];
    const dSq = dx * dx + dz * dz;
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function swampDepthAt(x: number, z: number): number {
  let best = 0;
  for (let i = 0; i < FOREST_SWAMPS.length; i++) {
    const s = FOREST_SWAMPS[i];
    const nx = (x - s.cx) / s.rx;
    const nz = (z - s.cz) / s.rz;
    const ang = Math.atan2(nz, nx);
    const wobble = 1 + 0.12 * Math.sin(ang * 3 + i) + 0.07 * Math.cos(ang * 5 - i);
    const r = Math.hypot(nx, nz) / wobble;
    if (r < 1.18) {
      const depth = 1 - smoothstep(0.55, 1.15, r);
      if (depth > best) best = depth;
    }
  }
  return best;
}

const SWAMP_WATER_Y = 1.05;

export function forestTerrainHeightAt(x: number, z: number): number {
  // Elliptical forest island centered near (0, -10) with radii ~142 x 134
  const rx = x / 138;
  const rz = (z + 10) / 130;
  const ang = Math.atan2(rz, rx);
  const coastWobble =
    1 + 0.06 * Math.sin(ang * 3 + 0.5) + 0.04 * Math.cos(ang * 5 - 1.1);
  const radial = Math.hypot(rx, rz) / coastWobble;

  // Base undulating woodland hills
  const undulate =
    Math.sin(x * 0.036 + 0.4) * Math.cos(z * 0.038 - 0.3) * 1.65 +
    Math.sin(x * 0.085 - z * 0.075) * 0.65;

  let h = 2.6 + undulate;

  // Flatten slightly around giant ancient tree clearing (0, -108)
  const dTree = Math.hypot(x - FOREST_GIANT_TREE.x, z - FOREST_GIANT_TREE.z);
  const treeFlat = 1 - smoothstep(12, 26, dTree);
  h = THREE.MathUtils.lerp(h, 3.85, treeFlat);

  // Flatten crash site clearing (0, 82)
  const dCrash = Math.hypot(x - FOREST_CRASH_SPOT.x, z - FOREST_CRASH_SPOT.z);
  const crashFlat = 1 - smoothstep(7, 17, dCrash);
  h = THREE.MathUtils.lerp(h, 2.35, crashFlat);

  // Flatten the 6 round tent-house clearings
  const dHut = minHutDistance(x, z);
  const hutFlat = 1 - smoothstep(4.5, 10.5, dHut);
  h = THREE.MathUtils.lerp(h, 2.55, hutFlat * 0.72);

  // Outer hilly perimeter rim rising naturally into mossy cliffs before dropping into sea
  if (radial > 0.78 && radial < 1.04) {
    const hillRing = Math.sin(smoothstep(0.78, 1.02, radial) * Math.PI);
    const ridgeNoise = 0.72 + 0.28 * Math.sin(ang * 9 + 1.2) * Math.cos(ang * 4);
    h += hillRing * 6.5 * ridgeNoise;
  }

  // Carve shallow swampy basins down below SWAMP_WATER_Y
  const swDepth = swampDepthAt(x, z);
  if (swDepth > 0.001) {
    h = THREE.MathUtils.lerp(h, SWAMP_WATER_Y - 0.52, swDepth);
  }

  // Smooth narrow trail bed slightly compacted into the moss
  const trailDist = minTrailDistance(x, z);
  if (trailDist < 3.4) {
    const tSmooth = 1 - smoothstep(1.2, 3.4, trailDist);
    h = THREE.MathUtils.lerp(h, Math.max(SWAMP_WATER_Y + 0.55, h - 0.14), tSmooth * 0.45);
  }

  // Coastal drop into surrounding ocean
  if (radial > 0.96) {
    const drop = smoothstep(0.96, 1.18, radial);
    h = THREE.MathUtils.lerp(h, -4.6, drop);
  }

  return h;
}

/** Build a tapered organic tubular trunk geometry along a CatmullRomCurve3 */
function createTaperedCurvedTrunkGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusBottom: number,
  radiusTop: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const pts = curve.getPoints(tubularSegments);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const nVec = new THREE.Vector3();
  const vVec = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    // Slight root flare near ground (t < 0.2), then smooth taper up to crown
    const flare = t < 0.2 ? 1.0 + Math.pow(1.0 - t / 0.2, 1.6) * 0.34 : 1.0;
    const radius = THREE.MathUtils.lerp(radiusBottom, radiusTop, t) * flare;
    const P = pts[i];
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      nVec.x = cos * N.x + sin * B.x;
      nVec.y = cos * N.y + sin * B.y;
      nVec.z = cos * N.z + sin * B.z;
      nVec.normalize();

      vVec.x = P.x + radius * nVec.x;
      vVec.y = P.y + radius * nVec.y;
      vVec.z = P.z + radius * nVec.z;

      positions.push(vVec.x, vVec.y, vVec.z);
      normals.push(nVec.x, nVec.y, nVec.z);
      uvs.push(j / radialSegments, t * 4.5);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = (radialSegments + 1) * i + j;
      const b = (radialSegments + 1) * (i + 1) + j;
      const c = (radialSegments + 1) * (i + 1) + (j + 1);
      const d = (radialSegments + 1) * i + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Cached soft bioluminescent radial glow texture for ground mushrooms */
let cachedForestGlowDiscTex: THREE.CanvasTexture | null = null;
function getForestGlowDiscTexture(): THREE.CanvasTexture {
  if (cachedForestGlowDiscTex) return cachedForestGlowDiscTex;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.32, 'rgba(220, 255, 250, 0.56)');
  grad.addColorStop(0.68, 'rgba(150, 240, 235, 0.16)');
  grad.addColorStop(1.0, 'rgba(120, 230, 230, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedForestGlowDiscTex = tex;
  return tex;
}

/** Round Forest Tent Hut matching "ufak yuvarlak çadır gibi duran evler" */
function createRoundForestTentHut(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();

  const logMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      bumpMap: textures.woodBump,
      bumpScale: 0.05,
      color: 0x6b4427,
      roughness: 0.86,
    }),
    'wood',
    0x6b4427,
    0x7c502e,
  );
  const thatchCanvasMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x8f744f,
      roughness: 0.90,
    }),
    'wood_flat',
    0x8f744f,
    0x9b7e55,
  );
  const mossCapMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x3b6935,
      roughness: 0.88,
    }),
    'organic_cap',
    0x52854b,
    0x3b6935,
  );
  const doorMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x432714,
      roughness: 0.82,
    }),
    'wood_flat',
    0x432714,
    0x4f2e18,
  );
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.35,
  });

  // Circular timber plinth deck
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 3.05, 0.34, 18), logMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  g.add(plinth);

  // Circular tented lower wall
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 1.75, 16), thatchCanvasMat);
  wall.position.y = 1.20;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Conical yurt / tent roof + mossy crown
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.92, 2.35, 16), thatchCanvasMat);
  roof.position.y = 3.15;
  roof.castShadow = true;
  g.add(roof);

  const roofMoss = new THREE.Mesh(new THREE.ConeGeometry(2.96, 0.65, 16), mossCapMat);
  roofMoss.position.y = 2.40;
  g.add(roofMoss);

  // Wooden tent ribs around perimeter
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.85, 6), logMat);
    pole.position.set(Math.cos(a) * 1.45, 2.25, Math.sin(a) * 1.45);
    pole.rotation.z = Math.cos(a) * 0.42;
    pole.rotation.x = -Math.sin(a) * 0.42;
    g.add(pole);
  }

  // Timber finial top pole
  const apexPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.95, 6), logMat);
  apexPole.position.y = 4.35;
  g.add(apexPole);

  // Door frame & doorway on +Z face
  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.62, 0.42), logMat);
  archFrame.position.set(0, 1.15, 2.44);
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.44, 0.14), doorMat);
  doorSlab.position.set(0, 1.06, 2.62);
  g.add(archFrame, doorSlab);

  // Porch glowing lantern
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6), windowGlowMat);
  lantern.position.set(0.75, 1.85, 2.68);
  g.add(lantern);

  // Side warm circular windows
  [-1, 1].forEach((side) => {
    const win = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.16, 10), windowGlowMat);
    win.rotation.z = Math.PI * 0.5;
    win.position.set(side * 2.42, 1.38, 0);
    g.add(win);
  });

  return g;
}

export function buildWhisperingForestWorld(
  textures: ProceduralTextureSet,
  initialGraphics?: WorldGraphicsOptions,
): WhisperingForestWorldScene {
  const isMobile = isMobileDeviceGpu();
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const interactables: WorldInteractable[] = [];
  const treeStairWaypoints: THREE.Vector3[] = [];

  const protectedTextures = new Set<THREE.Texture>([
    textures.terrainGrass,
    textures.sandShore,
    textures.sandBump,
    textures.woodPlank,
    textures.woodBump,
    textures.stoneRuin,
    textures.stoneBump,
    textures.treeBark,
    textures.treeBarkBump,
    textures.pineNeedleSpray,
    textures.appleLeafSpray,
  ]);
  const glowDiscTex = getForestGlowDiscTexture();
  protectedTextures.add(glowDiscTex);

  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // --------------------------------------------------------------------------
  // 1. OCEAN + SWAMP WATER & DISTANT HORIZON
  // --------------------------------------------------------------------------
  const oceanUniforms = { uTime: { value: 0 } };
  const sharedGeos = getSharedWorldGeometries();

  const horizonGeo = new THREE.PlaneGeometry(1400, 1400, 40, 40);
  horizonGeo.rotateX(-Math.PI / 2);
  scaleHorizonSeaUVs(horizonGeo, 64);
  const oceanMat = createAnimatedWaterMaterial(
    0x134e4a,
    0x07262c,
    oceanUniforms,
    {
      waterLevel: -0.35,
      waterTex: textures.waterSurface,
    },
  );
  const horizonMesh = new THREE.Mesh(horizonGeo, oceanMat);
  horizonMesh.position.y = -0.35;
  horizonMesh.receiveShadow = true;
  group.add(horizonMesh);

  addDistantHorizonIslands(
    group,
    0,
    -10,
    -0.35,
    [
      { angle: 0.45, dist: 340, scale: 1.7, peaks: 4, seed: 41 },
      { angle: 1.55, dist: 360, scale: 1.8, peaks: 4, seed: 42 },
      { angle: 2.75, dist: 350, scale: 1.6, peaks: 3, seed: 43 },
      { angle: 4.15, dist: 355, scale: 1.8, peaks: 4, seed: 44 },
    ],
    textures.rockSurface,
  );
  const skyClouds = addWorldSkyClouds(group, textures, {
    count: isMobile ? 22 : 34,
    minX: -260,
    maxX: 260,
    minZ: -260,
    maxZ: 240,
    minY: 42,
    maxY: 64,
    minScale: 16,
    maxScale: 30,
    centerX: 0,
    seaBounds: {
      landMinX: -140,
      landMaxX: 140,
      landMinZ: -142,
      landMaxZ: 122,
    },
  });

  // --------------------------------------------------------------------------
  // 2. LARGE 360x360 ROLLING FOREST TERRAIN WITH VERTEX-COLORED TRAILS & SWAMPS
  // --------------------------------------------------------------------------
  const terrainW = 360;
  const terrainD = 360;
  const segX = isMobile ? 112 : 144;
  const segZ = isMobile ? 112 : 144;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const colMoss = new THREE.Color(0x28552a);
  const colDeepFloor = new THREE.Color(0x1b3d1e);
  const colTrailDirt = new THREE.Color(0x5b422a);
  const colSwampMud = new THREE.Color(0x2c3b20);
  const colClearing = new THREE.Color(0x376a32);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i) - 10;
    posAttr.setZ(i, vz);
    const vy = forestTerrainHeightAt(vx, vz);
    posAttr.setY(i, vy);

    const trailD = minTrailDistance(vx, vz);
    const sw = swampDepthAt(vx, vz);
    const hutD = minHutDistance(vx, vz);
    const dTree = Math.hypot(vx - FOREST_GIANT_TREE.x, vz - FOREST_GIANT_TREE.z);

    const noise = 0.5 + 0.5 * Math.sin(vx * 0.14 + vz * 0.11);
    tmpColor.copy(colMoss).lerp(colDeepFloor, noise * 0.55);

    if (hutD < 9 || dTree < 20) {
      tmpColor.lerp(colClearing, 0.55);
    }
    if (sw > 0.05) {
      tmpColor.lerp(colSwampMud, Math.min(1, sw * 1.15));
    }
    if (trailD < 2.65) {
      const tMix = 1 - smoothstep(0.85, 2.65, trailD);
      tmpColor.lerp(colTrailDirt, tMix * 0.92);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.terrainGrass,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // --------------------------------------------------------------------------
  // 3. SWAMP WATER BASINS, FALLEN LOGS, WETLAND FERNS, SHRUBS & LILYPADS
  // --------------------------------------------------------------------------
  const swampWaterMat = createAnimatedWaterMaterial(
    0x37542a,
    0x1d2d14,
    oceanUniforms,
    {
      waterLevel: SWAMP_WATER_Y,
      waterTex: textures.waterSurface,
    },
  );
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    color: 0x453220,
    roughness: 0.94,
  });
  logMat.userData.treeRole = 'trunk';
  const reedStemMat = new THREE.MeshStandardMaterial({ color: 0x3b6024, roughness: 0.85 });
  const reedHeadMat = new THREE.MeshStandardMaterial({ color: 0x4f3018, roughness: 0.90 });

  const reedCoords: [number, number, number][] = [];
  const fernCoords: [number, number, number, number][] = [];
  const shrubCoords: [number, number, number, number][] = [];
  const lilyCoords: [number, number, number, number, boolean][] = [];

  FOREST_SWAMPS.forEach((s, sIdx) => {
    const discGeo = new THREE.CircleGeometry(1, 24);
    discGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(discGeo, swampWaterMat);
    waterMesh.position.set(s.cx, SWAMP_WATER_Y, s.cz);
    waterMesh.scale.set(s.rx * 0.95, 1, s.rz * 0.95);
    waterMesh.receiveShadow = true;
    group.add(waterMesh);

    // Mossy fallen logs near swamp rim
    for (let l = 0; l < 3; l++) {
      const ang = sIdx * 1.4 + l * 2.1;
      const lx = s.cx + Math.cos(ang) * (s.rx * 0.65);
      const lz = s.cz + Math.sin(ang) * (s.rz * 0.65);
      const ly = forestTerrainHeightAt(lx, lz);
      const logMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 4.2, 8),
        logMat,
      );
      logMesh.rotation.z = Math.PI * 0.5;
      logMesh.rotation.y = ang + 0.6;
      logMesh.position.set(lx, ly + 0.16, lz);
      logMesh.castShadow = true;
      group.add(logMesh);
    }

    // Cattails around perimeter
    const count = isMobile ? 22 : 34;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + (sIdx * 0.7);
      const radScale = 0.68 + ((k * 37) % 100) / 280;
      const rx = s.cx + Math.cos(a) * s.rx * radScale;
      const rz = s.cz + Math.sin(a) * s.rz * radScale;
      const ry = forestTerrainHeightAt(rx, rz);
      reedCoords.push([rx, Math.max(ry, SWAMP_WATER_Y - 0.15), rz]);
    }

    // Rich shoreline ferns around pond bank
    const fernN = isMobile ? 38 : 62;
    for (let k = 0; k < fernN; k++) {
      const a = (k / fernN) * Math.PI * 2 + sIdx * 0.9 + (nextRand() - 0.5) * 0.18;
      const radScale = 0.78 + nextRand() * 0.42;
      const fx = s.cx + Math.cos(a) * s.rx * radScale;
      const fz = s.cz + Math.sin(a) * s.rz * radScale;
      if (minTrailDistance(fx, fz) < 2.3) continue;
      const fy = forestTerrainHeightAt(fx, fz);
      if (fy < SWAMP_WATER_Y - 0.12) continue;
      fernCoords.push([fx, fy + 0.04, fz, 0.75 + nextRand() * 0.75]);
    }

    // Lush riverbank shrubs & sedge bushes
    const shrubN = isMobile ? 16 : 26;
    for (let k = 0; k < shrubN; k++) {
      const a = (k / shrubN) * Math.PI * 2 + sIdx * 1.15 + (nextRand() - 0.5) * 0.25;
      const radScale = 0.92 + nextRand() * 0.34;
      const bx = s.cx + Math.cos(a) * s.rx * radScale;
      const bz = s.cz + Math.sin(a) * s.rz * radScale;
      if (minTrailDistance(bx, bz) < 2.8) continue;
      const by = forestTerrainHeightAt(bx, bz);
      if (by < SWAMP_WATER_Y + 0.02) continue;
      shrubCoords.push([bx, by + 0.24, bz, 0.8 + nextRand() * 0.65]);
    }

    // Floating lilypads & pond blossoms on open swamp surface
    const lilyN = isMobile ? 18 : 30;
    for (let k = 0; k < lilyN; k++) {
      const a = nextRand() * Math.PI * 2;
      const radScale = 0.14 + Math.sqrt(nextRand()) * 0.58;
      const lx = s.cx + Math.cos(a) * s.rx * radScale;
      const lz = s.cz + Math.sin(a) * s.rz * radScale;
      const ly = forestTerrainHeightAt(lx, lz);
      if (ly > SWAMP_WATER_Y - 0.08) continue;
      lilyCoords.push([lx, SWAMP_WATER_Y + 0.032, lz, 0.32 + nextRand() * 0.28, k % 3 === 0]);
    }
  });

  if (reedCoords.length > 0) {
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.035, 1.45, 5);
    const headGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.28, 6);
    const stemInst = new THREE.InstancedMesh(stemGeo, reedStemMat, reedCoords.length);
    const headInst = new THREE.InstancedMesh(headGeo, reedHeadMat, reedCoords.length);
    const dummy = new THREE.Object3D();
    reedCoords.forEach(([rx, ry, rz], i) => {
      const tilt = ((i % 7) - 3) * 0.04;
      dummy.position.set(rx, ry + 0.68, rz);
      dummy.rotation.set(tilt, i * 0.9, -tilt);
      dummy.scale.set(1, 0.85 + (i % 4) * 0.12, 1);
      dummy.updateMatrix();
      stemInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(rx + Math.sin(tilt) * 0.5, ry + 1.25, rz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      headInst.setMatrixAt(i, dummy.matrix);
    });
    stemInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    group.add(stemInst, headInst);
  }

  // Merged 6-frond radial fern rosette instanced around every swamp shore
  if (fernCoords.length > 0) {
    const frondParts: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.ConeGeometry(0.16, 0.92, 4, 1);
      blade.scale(1.0, 1.0, 0.16);
      blade.translate(0, 0.44, 0);
      blade.rotateX(0.72 + (b % 2) * 0.18);
      blade.rotateY((b / 6) * Math.PI * 2);
      const nonIdx = blade.toNonIndexed();
      Object.keys(nonIdx.attributes).forEach((attr) => {
        if (attr !== 'position' && attr !== 'normal') nonIdx.deleteAttribute(attr);
      });
      frondParts.push(nonIdx);
      blade.dispose();
    }
    const mergedFernGeo = mergeGeometries(frondParts, false) || frondParts[0];
    frondParts.forEach((p) => {
      if (p !== mergedFernGeo) p.dispose();
    });
    const fernMat = new THREE.MeshStandardMaterial({
      color: 0x3b7d31,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const fernInst = new THREE.InstancedMesh(mergedFernGeo, fernMat, fernCoords.length);
    const fDummy = new THREE.Object3D();
    fernCoords.forEach(([fx, fy, fz, fs], i) => {
      fDummy.position.set(fx, fy, fz);
      fDummy.rotation.set(0, i * 1.23, 0);
      fDummy.scale.set(fs, fs * 0.9, fs);
      fDummy.updateMatrix();
      fernInst.setMatrixAt(i, fDummy.matrix);
    });
    fernInst.instanceMatrix.needsUpdate = true;
    group.add(fernInst);
  }

  // Wetland bushes along pond banks
  if (shrubCoords.length > 0) {
    const shrubGeo = new THREE.DodecahedronGeometry(0.68, 1);
    const shrubMat = new THREE.MeshStandardMaterial({
      color: 0x265928,
      roughness: 0.88,
    });
    const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCoords.length);
    const sDummy = new THREE.Object3D();
    shrubCoords.forEach(([bx, by, bz, bs], i) => {
      sDummy.position.set(bx, by, bz);
      sDummy.rotation.set(0, i * 0.8, 0);
      sDummy.scale.set(bs * 1.15, bs * 0.74, bs * 1.05);
      sDummy.updateMatrix();
      shrubInst.setMatrixAt(i, sDummy.matrix);
    });
    shrubInst.instanceMatrix.needsUpdate = true;
    group.add(shrubInst);
  }

  // Floating lilypads & pink/cream lotus blossoms on swamp water
  if (lilyCoords.length > 0) {
    const padGeo = new THREE.CircleGeometry(1, 14, 0.22, Math.PI * 1.84);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x3f8432,
      roughness: 0.56,
      side: THREE.DoubleSide,
    });
    const padInst = new THREE.InstancedMesh(padGeo, padMat, lilyCoords.length);
    const lDummy = new THREE.Object3D();
    const flowerPositions: [number, number, number][] = [];
    lilyCoords.forEach(([lx, ly, lz, ls, hasFlower], i) => {
      lDummy.position.set(lx, ly, lz);
      lDummy.rotation.set(0, i * 1.7, 0);
      lDummy.scale.set(ls, 1, ls);
      lDummy.updateMatrix();
      padInst.setMatrixAt(i, lDummy.matrix);
      if (hasFlower) {
        flowerPositions.push([lx, ly + 0.06, lz]);
      }
    });
    padInst.instanceMatrix.needsUpdate = true;
    group.add(padInst);

    if (flowerPositions.length > 0) {
      const blossomGeo = new THREE.DodecahedronGeometry(0.11, 0);
      const blossomMat = new THREE.MeshStandardMaterial({
        color: 0xfbcfe8,
        emissive: 0xf472b6,
        emissiveIntensity: 0.16,
        roughness: 0.45,
      });
      const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomMat, flowerPositions.length);
      flowerPositions.forEach(([fx, fy, fz], i) => {
        lDummy.position.set(fx, fy, fz);
        lDummy.rotation.set(0, i * 0.9, 0);
        lDummy.scale.set(1.1, 0.7, 1.1);
        lDummy.updateMatrix();
        blossomInst.setMatrixAt(i, lDummy.matrix);
      });
      blossomInst.instanceMatrix.needsUpdate = true;
      group.add(blossomInst);
    }
  }

  // --------------------------------------------------------------------------
  // 4. OUTER RING MOUNTAINS AROUND THE FOREST ISLAND
  // --------------------------------------------------------------------------
  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRuin,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    color: 0x3b4d3e,
    roughness: 0.94,
  });
  const mtnCount = isMobile ? 28 : 40;
  const mtnGeo = new THREE.ConeGeometry(18, 34, 7);
  const mtnInst = new THREE.InstancedMesh(mtnGeo, cliffMat, mtnCount);
  const mtnDummy = new THREE.Object3D();
  for (let i = 0; i < mtnCount; i++) {
    const a = (i / mtnCount) * Math.PI * 2;
    const rad = 148 + (i % 3) * 8;
    const mx = Math.cos(a) * rad;
    const mz = Math.sin(a) * rad - 10;
    const scX = 1.15 + (i % 4) * 0.28;
    const scY = 0.95 + ((i * 7) % 5) * 0.34;
    mtnDummy.position.set(mx, 10, mz);
    mtnDummy.rotation.set(0, a * 1.7, 0);
    mtnDummy.scale.set(scX, scY, scX * 0.92);
    mtnDummy.updateMatrix();
    mtnInst.setMatrixAt(i, mtnDummy.matrix);
  }
  mtnInst.instanceMatrix.needsUpdate = true;
  group.add(mtnInst);

  // --------------------------------------------------------------------------
  // 5. ULTRA-DENSE INSTANCED TOWERING FOREST, FULL COLLISION & CURVED CANOPY TRUNKS
  // --------------------------------------------------------------------------
  const treeAssets = createInstancedForestTreeAssets(textures);
  const treeTransforms: { x: number; y: number; z: number; s: number; ry: number }[] = [];

  const targetCount = isMobile ? 410 : 540;
  let attempts = 0;
  while (treeTransforms.length < targetCount && attempts < 3600) {
    attempts++;
    const x = (nextRand() - 0.5) * 246;
    const z = (nextRand() - 0.5) * 234 - 8;
    const rx = x / 128;
    const rz = (z + 10) / 120;
    if (rx * rx + rz * rz > 0.92) continue;

    // Leave clearings, nests & trails passable underneath
    if (minTrailDistance(x, z) < 3.6) continue;
    if (minHutDistance(x, z) < 7.2) continue;
    if (minNestDistance(x, z) < 6.4) continue;
    if (swampDepthAt(x, z) > 0.14) continue;
    if (Math.hypot(x - FOREST_GIANT_TREE.x, z - FOREST_GIANT_TREE.z) < 20.5) continue;
    if (Math.hypot(x - FOREST_CRASH_SPOT.x, z - FOREST_CRASH_SPOT.z) < 11.5) continue;

    const y = forestTerrainHeightAt(x, z);
    if (y < SWAMP_WATER_Y + 0.4) continue;
    const s = 1.65 + nextRand() * 1.15;
    treeTransforms.push({ x, y: y - 0.25, z, s, ry: nextRand() * Math.PI * 2 });
  }

  // Split 55% pines, 45% tall broad-canopy forest trees
  const pineList = treeTransforms.filter((_, i) => i % 9 < 5);
  const broadList = treeTransforms.filter((_, i) => i % 9 >= 5);

  const treeDummy = new THREE.Object3D();
  if (pineList.length > 0) {
    const pTrunks = new THREE.InstancedMesh(
      treeAssets.pine.trunkGeo,
      treeAssets.pine.trunkMat,
      pineList.length,
    );
    const pCores = treeAssets.pine.coreGeo.attributes.position
      ? new THREE.InstancedMesh(
          treeAssets.pine.coreGeo,
          treeAssets.pine.coreMat,
          pineList.length,
        )
      : null;
    const pNeedles = new THREE.InstancedMesh(
      treeAssets.pine.needleGeo,
      treeAssets.pine.needleMat,
      pineList.length,
    );
    pTrunks.castShadow = !isMobile;
    if (pCores) {
      pCores.castShadow = !isMobile;
      pCores.userData.treeDetail = 'plain';
    }
    pNeedles.castShadow = !isMobile;
    pNeedles.userData.treeDetail = 'textured';
    pineList.forEach((t, i) => {
      treeDummy.position.set(t.x, t.y, t.z);
      treeDummy.rotation.set(0, t.ry, 0);
      treeDummy.scale.setScalar(t.s);
      treeDummy.updateMatrix();
      pTrunks.setMatrixAt(i, treeDummy.matrix);
      pCores?.setMatrixAt(i, treeDummy.matrix);
      pNeedles.setMatrixAt(i, treeDummy.matrix);

      // Solid trunk collider for EVERY pine tree in Whispering Forest
      colliders.push(
        createCylinderCollider({
          id: `wf_pine_${i}`,
          cx: t.x,
          cz: t.z,
          radius: 0.34 * t.s,
          minY: t.y,
          maxY: t.y + 8.5,
          cameraBlocking: false,
        }),
      );
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    if (pCores) pCores.instanceMatrix.needsUpdate = true;
    pNeedles.instanceMatrix.needsUpdate = true;
    if (pCores) group.add(pTrunks, pCores, pNeedles);
    else group.add(pTrunks, pNeedles);
  }

  if (broadList.length > 0) {
    const bTrunks = new THREE.InstancedMesh(
      treeAssets.apple.trunkGeo,
      treeAssets.apple.trunkMat,
      broadList.length,
    );
    const bCores = treeAssets.apple.coreGeo.attributes.position
      ? new THREE.InstancedMesh(
          treeAssets.apple.coreGeo,
          treeAssets.apple.coreMat,
          broadList.length,
        )
      : null;
    const bLeaves = new THREE.InstancedMesh(
      treeAssets.apple.leafGeo,
      treeAssets.apple.leafMat,
      broadList.length,
    );
    bTrunks.castShadow = !isMobile;
    if (bCores) {
      bCores.castShadow = !isMobile;
      bCores.userData.treeDetail = 'plain';
    }
    bLeaves.castShadow = !isMobile;
    bLeaves.userData.treeDetail = 'textured';
    broadList.forEach((t, i) => {
      treeDummy.position.set(t.x, t.y, t.z);
      treeDummy.rotation.set(0, t.ry, 0);
      treeDummy.scale.setScalar(t.s * 1.15);
      treeDummy.updateMatrix();
      bTrunks.setMatrixAt(i, treeDummy.matrix);
      bCores?.setMatrixAt(i, treeDummy.matrix);
      bLeaves.setMatrixAt(i, treeDummy.matrix);

      // Solid trunk collider for EVERY broad-canopy tree in Whispering Forest
      colliders.push(
        createCylinderCollider({
          id: `wf_broad_${i}`,
          cx: t.x,
          cz: t.z,
          radius: 0.30 * t.s,
          minY: t.y,
          maxY: t.y + 8.5,
          cameraBlocking: false,
        }),
      );
    });
    bTrunks.instanceMatrix.needsUpdate = true;
    if (bCores) bCores.instanceMatrix.needsUpdate = true;
    bLeaves.instanceMatrix.needsUpdate = true;
    if (bCores) group.add(bTrunks, bCores, bLeaves);
    else group.add(bTrunks, bLeaves);
  }

  // Choppable clearing trees (20) — declared before curved canopy trunks so curved trunks stay clear of them
  interface ChoppableForestTree {
    id: string;
    x: number;
    y: number;
    z: number;
    group: THREE.Group;
    stump: THREE.Group;
    collider: CylinderCollider;
    chopped: boolean;
    shakeTimer: number;
    baseRotZ: number;
  }
  const choppableTrees: ChoppableForestTree[] = [];
  const chopSpots: [number, number][] = [
    [-9, 76], [10, 74], [-14, 54], [14, 46], [-20, 36], [22, 30],
    [-16, 12], [18, 12], [-24, -18], [22, -22], [-18, -44], [20, -48],
    [-16, -74], [18, -76], [-62, 46], [56, 56], [-72, -16], [76, -24],
    [-64, -56], [62, -48],
  ];
  chopSpots.forEach(([tx, tz], idx) => {
    const ty = forestTerrainHeightAt(tx, tz);
    const tree = createAppleTree(1.05 + (idx % 3) * 0.12, textures);
    tree.position.set(tx, ty, tz);
    tree.rotation.y = idx * 1.1;
    group.add(tree);

    const stump = createCutTreeStumpMesh(textures);
    stump.position.set(tx, ty, tz);
    stump.visible = false;
    group.add(stump);

    const chopCol = createCylinderCollider({
      id: `wf_chop_${idx}`,
      cx: tx,
      cz: tz,
      radius: 0.42,
      minY: ty,
      maxY: ty + 4.8,
      cameraBlocking: false,
    });
    colliders.push(chopCol);

    choppableTrees.push({
      id: `wf_chop_${idx}`,
      x: tx,
      y: ty,
      z: tz,
      group: tree,
      stump,
      collider: chopCol,
      chopped: false,
      shakeTimer: 0,
      baseRotZ: 0,
    });
  });

  // High interlocking canopy layer with THICK CURVED TRUNKS bending cleanly down to clear ground spots
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.16,
    color: 0x4f3018,
    roughness: 0.94,
  });
  barkMat.userData.treeRole = 'trunk';

  const canopyCenters: { x: number; topY: number; z: number; sx: number; sz: number; ry: number }[] = [];
  const curvedTrunkBases: { bx: number; by: number; bz: number; radius: number }[] = [];
  const curvedTrunkGeos: THREE.BufferGeometry[] = [];

  const isGroundBaseClear = (bx: number, bz: number): boolean => {
    const rx = bx / 120;
    const rz = (bz + 10) / 112;
    if (rx * rx + rz * rz > 0.88) return false;
    if (minTrailDistance(bx, bz) < 4.5) return false;
    if (minHutDistance(bx, bz) < 8.4) return false;
    if (minNestDistance(bx, bz) < 6.8) return false;
    if (swampDepthAt(bx, bz) > 0.08) return false;
    if (Math.hypot(bx - FOREST_GIANT_TREE.x, bz - FOREST_GIANT_TREE.z) < 22.0) return false;
    if (Math.hypot(bx - FOREST_CRASH_SPOT.x, bz - FOREST_CRASH_SPOT.z) < 12.8) return false;
    const by = forestTerrainHeightAt(bx, bz);
    if (by < SWAMP_WATER_Y + 0.5) return false;

    for (let j = 0; j < treeTransforms.length; j++) {
      const tt = treeTransforms[j];
      if (Math.hypot(bx - tt.x, bz - tt.z) < 3.2) return false;
    }
    for (let j = 0; j < chopSpots.length; j++) {
      if (Math.hypot(bx - chopSpots[j][0], bz - chopSpots[j][1]) < 3.5) return false;
    }
    for (let j = 0; j < curvedTrunkBases.length; j++) {
      if (Math.hypot(bx - curvedTrunkBases[j].bx, bz - curvedTrunkBases[j].bz) < 5.2) return false;
    }
    return true;
  };

  // Sample grid across forest so canopy clusters cover the island evenly without floating
  const giantCanopyTarget = isMobile ? 48 : 66;
  const minCanopySpacing = isMobile ? 18.5 : 15.8;
  let cTry = 0;
  while (canopyCenters.length < giantCanopyTarget && cTry < 1800) {
    cTry++;
    const cx = (nextRand() - 0.5) * 224;
    const cz = (nextRand() - 0.5) * 212 - 10;
    const rx = cx / 118;
    const rz = (cz + 10) / 110;
    if (rx * rx + rz * rz > 0.86) continue;
    if (Math.hypot(cx - FOREST_GIANT_TREE.x, cz - FOREST_GIANT_TREE.z) < 23.0) continue;
    if (Math.hypot(cx - FOREST_CRASH_SPOT.x, cz - FOREST_CRASH_SPOT.z) < 13.5) continue;

    let tooClose = false;
    for (let i = 0; i < canopyCenters.length; i++) {
      if (Math.hypot(cx - canopyCenters[i].x, cz - canopyCenters[i].z) < minCanopySpacing) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    // Search for a clear ground base 5.5m - 14.5m away so the thick trunk arches gracefully down
    let chosenBx = 0;
    let chosenBz = 0;
    let foundBase = false;
    const startAng = nextRand() * Math.PI * 2;
    outerSearch: for (const radTry of [6.8, 9.2, 11.8, 14.2]) {
      for (let aStep = 0; aStep < 14; aStep++) {
        const ang = startAng + (aStep / 14) * Math.PI * 2;
        const candX = cx + Math.cos(ang) * radTry;
        const candZ = cz + Math.sin(ang) * radTry;
        if (isGroundBaseClear(candX, candZ)) {
          chosenBx = candX;
          chosenBz = candZ;
          foundBase = true;
          break outerSearch;
        }
      }
    }
    if (!foundBase) continue;

    const by = forestTerrainHeightAt(chosenBx, chosenBz);
    const groundAtCrown = forestTerrainHeightAt(cx, cz);
    const topY = Math.max(by, groundAtCrown) + 15.2 + (canopyCenters.length % 4) * 1.4;
    const scX = isMobile ? 1.65 : 1.48 + (canopyCenters.length % 3) * 0.16;
    const scZ = isMobile ? 1.65 : 1.48 + (canopyCenters.length % 2) * 0.22;

    canopyCenters.push({
      x: cx,
      topY,
      z: cz,
      sx: scX,
      sz: scZ,
      ry: nextRand() * Math.PI * 2,
    });

    const dx = cx - chosenBx;
    const dz = cz - chosenBz;
    const perpX = -dz * 0.24;
    const perpZ = dx * 0.24;
    const hSpan = topY - by;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(chosenBx, by - 0.55, chosenBz),
      new THREE.Vector3(chosenBx + dx * 0.12 - perpX * 0.4, by + hSpan * 0.30, chosenBz + dz * 0.12 - perpZ * 0.4),
      new THREE.Vector3(chosenBx + dx * 0.56 + perpX, by + hSpan * 0.68, chosenBz + dz * 0.56 + perpZ),
      new THREE.Vector3(cx, topY + 0.85, cz),
    ]);

    const tGeo = createTaperedCurvedTrunkGeometry(
      curve,
      isMobile ? 9 : 12,
      isMobile ? 7 : 8,
      1.16,
      0.74,
    );
    const nonIdx = tGeo.index ? tGeo.toNonIndexed() : tGeo;
    if (nonIdx !== tGeo) tGeo.dispose();
    curvedTrunkGeos.push(nonIdx);

    curvedTrunkBases.push({ bx: chosenBx, by, bz: chosenBz, radius: 1.06 });
    colliders.push(
      createCylinderCollider({
        id: `wf_canopy_trunk_${curvedTrunkBases.length}`,
        cx: chosenBx,
        cz: chosenBz,
        radius: 1.08,
        minY: by - 0.4,
        maxY: by + 11.5,
        cameraBlocking: true,
      }),
    );
  }

  if (curvedTrunkGeos.length > 0) {
    const mergedTrunksGeo = mergeGeometries(curvedTrunkGeos, false) || curvedTrunkGeos[0];
    curvedTrunkGeos.forEach((g) => {
      if (g !== mergedTrunksGeo) g.dispose();
    });
    const curvedTrunksMesh = new THREE.Mesh(mergedTrunksGeo, barkMat);
    curvedTrunksMesh.castShadow = !isMobile;
    curvedTrunksMesh.receiveShadow = true;
    group.add(curvedTrunksMesh);
  }

  if (canopyCenters.length > 0) {
    const canopyGeo = new THREE.DodecahedronGeometry(6.8, 1);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1e5628,
      roughness: 0.90,
    });
    // Render 2 staggered lobes per giant curved trunk so aerial view forms an unbroken emerald sea
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, canopyCenters.length * 2);
    let cIdx = 0;
    canopyCenters.forEach((c, i) => {
      treeDummy.position.set(c.x, c.topY, c.z);
      treeDummy.rotation.set(0, c.ry, 0);
      treeDummy.scale.set(c.sx, 0.56, c.sz);
      treeDummy.updateMatrix();
      canopyInst.setMatrixAt(cIdx++, treeDummy.matrix);

      const subAng = c.ry + 1.15;
      treeDummy.position.set(c.x + Math.cos(subAng) * 4.4, c.topY - 1.1, c.z + Math.sin(subAng) * 4.4);
      treeDummy.rotation.set(0, c.ry + 0.7, 0);
      treeDummy.scale.set(c.sx * 0.76, 0.48, c.sz * 0.76);
      treeDummy.updateMatrix();
      canopyInst.setMatrixAt(cIdx++, treeDummy.matrix);
      void i;
    });
    canopyInst.count = cIdx;
    canopyInst.instanceMatrix.needsUpdate = true;
    group.add(canopyInst);
  }

  // --------------------------------------------------------------------------
  // 6. SIX SMALL ROUND TENT-LIKE HOUSES (6 Yuvarlak Çadır Ev)
  // --------------------------------------------------------------------------
  // Pooled warm tribal torch lights (2 active lights tracking closest huts for smooth GPU FPS)
  const hutTorchAnchors: { x: number; y: number; z: number }[] = [];
  FOREST_HUTS.forEach(([hx, hz, title], idx) => {
    const hy = forestTerrainHeightAt(hx, hz);
    const hut = createRoundForestTentHut(textures);
    const yaw = Math.atan2(-hx, -hz);
    hut.position.set(hx, hy, hz);
    hut.rotation.y = yaw;
    group.add(hut);

    const bench = createWoodenBench(textures);
    const bx = hx + Math.sin(yaw) * 3.8 + Math.cos(yaw) * 1.7;
    const bz = hz + Math.cos(yaw) * 3.8 - Math.sin(yaw) * 1.7;
    const by = forestTerrainHeightAt(bx, bz);
    bench.position.set(bx, by, bz);
    bench.rotation.y = yaw;
    group.add(bench);

    hutTorchAnchors.push({
      x: hx + Math.sin(yaw) * 3.0,
      y: hy + 1.85,
      z: hz + Math.cos(yaw) * 3.0,
    });

    colliders.push(
      createCylinderCollider({
        id: `wf_hut_${idx}`,
        cx: hx,
        cz: hz,
        radius: 2.75,
        minY: hy,
        maxY: hy + 4.8,
        cameraBlocking: true,
      }),
    );
  });
  const hutTorchLights: THREE.PointLight[] = [];
  const hutTorchCount = 2;
  for (let i = 0; i < hutTorchCount; i++) {
    const ht = new THREE.PointLight(0xff8c32, 0, 12.5, 1.45);
    ht.position.set(0, -50, 0);
    group.add(ht);
    hutTorchLights.push(ht);
  }
  const bestHutIdx = new Int32Array(hutTorchCount);
  const bestHutDist = new Float32Array(hutTorchCount);

  // --------------------------------------------------------------------------
  // 7. COLOSSAL ANCIENT TREE: CLIMBABLE STAIRS, GLASS-FRONT 2-DOOR TREEHOUSE & TOWER
  // --------------------------------------------------------------------------
  const gx = FOREST_GIANT_TREE.x;
  const gz = FOREST_GIANT_TREE.z;
  const gy = forestTerrainHeightAt(gx, gz);
  const giantGroup = new THREE.Group();
  giantGroup.position.set(gx, gy, gz);
  group.add(giantGroup);

  const giantLeafMat = new THREE.MeshStandardMaterial({
    color: 0x1f5b28,
    roughness: 0.88,
  });
  const giantLeafLightMat = new THREE.MeshStandardMaterial({
    color: 0x2f7634,
    roughness: 0.86,
  });
  const stairWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      bumpMap: textures.woodBump,
      bumpScale: 0.06,
      color: 0x7c4e28,
      roughness: 0.84,
    }),
    'wood',
    0x7c4e28,
    0x8a582e,
  );
  const stairDarkMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x4a2c16,
      roughness: 0.88,
    }),
    'wood_flat',
    0x4a2c16,
    0x56341b,
  );
  const roofShingleMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x3b6e3c,
      roughness: 0.82,
    }),
    'wood_flat',
    0x3b6e3c,
    0x357a3c,
  );
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    roughness: 0.3,
  });
  const glassPaneMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.30,
    roughness: 0.07,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
  });

  // Tapered main trunk (radius ~4.75m base, ~3.7m top) so r=6.7m stairs sit completely outside bark!
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(3.65, 4.75, 36, 18), barkMat);
  mainTrunk.position.y = 17.5;
  mainTrunk.castShadow = true;
  mainTrunk.receiveShadow = true;
  giantGroup.add(mainTrunk);

  // Sweeping buttress roots tucked at r=4.4..4.85 (skipping the stair entrance gap at ~0.56*PI)
  for (let r = 0; r < 8; r++) {
    const a = (r * Math.PI * 2) / 8 + 0.25;
    if (a > 0.42 * Math.PI && a < 0.72 * Math.PI) continue;
    const rx = Math.cos(a) * 4.55;
    const rz = Math.sin(a) * 4.55;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.55, 7.0, 8), barkMat);
    root.position.set(rx, 1.8, rz);
    root.rotation.z = Math.cos(a) * 0.56;
    root.rotation.x = -Math.sin(a) * 0.56;
    giantGroup.add(root);

    colliders.push(
      createCylinderCollider({
        id: `wf_giant_root_${r}`,
        cx: gx + rx,
        cz: gz + rz,
        radius: 1.05,
        minY: gy - 0.5,
        maxY: gy + 3.6,
        cameraBlocking: true,
      }),
    );
  }

  colliders.push(
    createCylinderCollider({
      id: 'wf_giant_trunk',
      cx: gx,
      cz: gz,
      radius: 4.92,
      minY: gy - 1.0,
      maxY: gy + 36,
      cameraBlocking: true,
    }),
  );

  // Colossal overhanging upper canopy clouds (above lookout tower)
  const crownSpecs: [number, number, number, number][] = [
    [0, 38.5, 0, 14.5],
    [-11, 34.0, -6, 10.5],
    [11, 34.5, -5, 10.2],
    [-9, 33.5, 8, 9.6],
    [10, 33.8, 8, 9.8],
    [0, 35.5, -11, 10.4],
    [0, 42.5, 0, 10.2],
  ];
  crownSpecs.forEach(([cx, cy, cz, cr], idx) => {
    const cMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(cr, 1),
      idx % 2 === 0 ? giantLeafMat : giantLeafLightMat,
    );
    cMesh.position.set(cx, cy, cz);
    cMesh.scale.set(1.18, 0.62, 1.18);
    giantGroup.add(cMesh);
  });

  // 1) LOWER SPIRAL STAIRCASE (Ground -> Treehouse Veranda at local Y = 19.2)
  const TREEHOUSE_LOCAL_Y = 19.2;
  const TREEHOUSE_WORLD_Y = gy + TREEHOUSE_LOCAL_Y;
  const LOWER_STEPS = 88;
  const LOWER_RADIUS = 6.65;
  const LOWER_START_ANG = Math.PI * 0.54; // South-southwest (+Z toward trail!)
  const LOWER_TOTAL_SWEEP = Math.PI * 1.52; // Ends at 2.06*PI -> (+6.53, +1.25) on East veranda!

  // Smooth ground entry pad at LOWER_START_ANG so first step blends straight from terrain
  const entryA = LOWER_START_ANG - 0.04;
  const entryWx = gx + Math.cos(entryA) * LOWER_RADIUS;
  const entryWz = gz + Math.sin(entryA) * LOWER_RADIUS;
  const entryGroundY = forestTerrainHeightAt(entryWx, entryWz);
  const entryPad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 1.1), stairDarkMat);
  entryPad.position.set(entryWx - gx, entryGroundY - gy + 0.04, entryWz - gz);
  entryPad.rotation.y = -entryA;
  entryPad.receiveShadow = true;
  giantGroup.add(entryPad);
  colliders.push(
    createBoxCollider({
      id: 'wf_tree_entry_pad',
      cx: entryWx,
      cz: entryWz,
      halfW: 1.15,
      halfD: 0.55,
      rotY: -entryA,
      minY: entryGroundY - 0.2,
      maxY: entryGroundY + 0.22,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
  );

  let prevOuterRailTop: THREE.Vector3 | null = null;
  let prevInnerRailTop: THREE.Vector3 | null = null;
  const connectSpiralRail = (a: THREE.Vector3, b: THREE.Vector3) => {
    const len = a.distanceTo(b);
    if (len < 0.05) return;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, len + 0.06, 6), stairDarkMat);
    bar.position.copy(a).add(b).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    giantGroup.add(bar);
  };

  for (let i = 0; i < LOWER_STEPS; i++) {
    const t = i / (LOWER_STEPS - 1);
    const a = LOWER_START_ANG + t * LOWER_TOTAL_SWEEP;
    const localStepTopY = 0.28 + t * (TREEHOUSE_LOCAL_Y - 0.28);
    const sx = Math.cos(a) * LOWER_RADIUS;
    const sz = Math.sin(a) * LOWER_RADIUS;

    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.22, 0.64), stairWoodMat);
    stepMesh.position.set(sx, localStepTopY - 0.11, sz);
    stepMesh.rotation.y = -a;
    stepMesh.receiveShadow = true;
    giantGroup.add(stepMesh);

    // Outer & inner handrail posts + continuous wooden railings + warm stair lanterns
    if (i % 4 === 0 || i === LOWER_STEPS - 1) {
      const outerX = Math.cos(a) * (LOWER_RADIUS + 1.02);
      const outerZ = Math.sin(a) * (LOWER_RADIUS + 1.02);
      const innerX = Math.cos(a) * (LOWER_RADIUS - 1.02);
      const innerZ = Math.sin(a) * (LOWER_RADIUS - 1.02);

      const postOut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 6), stairDarkMat);
      postOut.position.set(outerX, localStepTopY + 0.48, outerZ);
      const postIn = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 1.05, 6), stairDarkMat);
      postIn.position.set(innerX, localStepTopY + 0.48, innerZ);
      giantGroup.add(postOut, postIn);

      const curOuterTop = new THREE.Vector3(outerX, localStepTopY + 0.96, outerZ);
      const curInnerTop = new THREE.Vector3(innerX, localStepTopY + 0.96, innerZ);
      if (prevOuterRailTop) connectSpiralRail(prevOuterRailTop, curOuterTop);
      if (prevInnerRailTop) connectSpiralRail(prevInnerRailTop, curInnerTop);
      prevOuterRailTop = curOuterTop;
      prevInnerRailTop = curInnerTop;

      // Glowing lantern bulbs on every 8th step (plus real warm PointLights at intervals)
      if (i % 8 === 0 || i === LOWER_STEPS - 1) {
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.18, 6), warmGlowMat);
        bulb.position.set(outerX, localStepTopY + 1.08, outerZ);
        giantGroup.add(bulb);
      }
      if (i === 16 || i === 64) {
        const sLight = new THREE.PointLight(0xffb654, 2.9, 18.0, 1.3);
        sLight.position.set(outerX, localStepTopY + 1.35, outerZ);
        giantGroup.add(sLight);
      }
    }

    const wx = gx + sx;
    const wz = gz + sz;
    const wyTop = gy + localStepTopY;

    // Oriented box collider strictly aligned to step orientation (-a), zero multi-step horizontal overlap!
    colliders.push(
      createBoxCollider({
        id: `wf_tree_step_${i}`,
        cx: wx,
        cz: wz,
        halfW: 1.12,
        halfD: 0.26,
        rotY: -a,
        minY: wyTop - 0.28,
        maxY: wyTop,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );

    // Solid colliders along outer & inner lower spiral staircase railings (every 2 steps -> continuous curved barrier)
    if (i < LOWER_STEPS - 2 && i % 2 === 0) {
      const tNext = Math.min(LOWER_STEPS - 1, i + 2) / (LOWER_STEPS - 1);
      const aNext = LOWER_START_ANG + tNext * LOWER_TOTAL_SWEEP;
      const midA = (a + aNext) * 0.5;
      const topYNext = 0.28 + tNext * (TREEHOUSE_LOCAL_Y - 0.28);
      const minRailY = gy + Math.min(localStepTopY, topYNext) - 0.12;
      const maxRailY = gy + Math.max(localStepTopY, topYNext) + 1.18;
      const outerArcHalf = ((aNext - a) * (LOWER_RADIUS + 1.08)) * 0.56;
      const innerArcHalf = ((aNext - a) * (LOWER_RADIUS - 1.08)) * 0.56;
      colliders.push(
        createBoxCollider({
          id: `wf_tree_rail_out_${i}`,
          cx: gx + Math.cos(midA) * (LOWER_RADIUS + 1.08),
          cz: gz + Math.sin(midA) * (LOWER_RADIUS + 1.08),
          halfW: 0.13,
          halfD: Math.max(0.24, outerArcHalf),
          rotY: -midA,
          minY: minRailY,
          maxY: maxRailY,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `wf_tree_rail_in_${i}`,
          cx: gx + Math.cos(midA) * (LOWER_RADIUS - 1.08),
          cz: gz + Math.sin(midA) * (LOWER_RADIUS - 1.08),
          halfW: 0.13,
          halfD: Math.max(0.22, innerArcHalf),
          rotY: -midA,
          minY: minRailY,
          maxY: maxRailY,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    }

    if (i % 5 === 0 || i === LOWER_STEPS - 1) {
      treeStairWaypoints.push(new THREE.Vector3(wx, wyTop, wz));
    }
  }

  // 2) TREEHOUSE WOODEN VERANDA (starts strictly at z >= +1.20 so East lower stairs have ZERO overhang!)
  const deckW = 14.6;
  const deckD = 9.0;
  const deckCenterX = 0.5;
  const deckCenterZ = 5.70; // spans z = +1.20 to +10.20

  const mainVerandaMesh = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.42, deckD), stairWoodMat);
  mainVerandaMesh.position.set(deckCenterX, TREEHOUSE_LOCAL_Y - 0.21, deckCenterZ);
  mainVerandaMesh.receiveShadow = true;
  giantGroup.add(mainVerandaMesh);

  // Inner trunk collar on North side (r <= 5.35, strictly inside stair inner radius 5.53)
  const collarDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.45, 0.40, 16), stairDarkMat);
  collarDeck.position.set(0, TREEHOUSE_LOCAL_Y - 0.20, 0);
  giantGroup.add(collarDeck);

  // Heavy wooden support beams underneath veranda into trunk
  [-4.8, 0.2, 5.2].forEach((bxOff) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 8.2), stairDarkMat);
    beam.position.set(bxOff, TREEHOUSE_LOCAL_Y - 0.65, 5.4);
    giantGroup.add(beam);
  });

  // Main Veranda walkable collider (x: -6.8..+7.8, z: +1.20..+10.20)
  colliders.push(
    createBoxCollider({
      id: 'wf_treehouse_veranda',
      cx: gx + deckCenterX,
      cz: gz + deckCenterZ,
      halfW: deckW * 0.5,
      halfD: deckD * 0.5,
      minY: TREEHOUSE_WORLD_Y - 0.42,
      maxY: TREEHOUSE_WORLD_Y,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
  );

  // Outer Veranda safety railings (leaving clear openings at East stair landing x:+5.0..+7.8, z:+1.2..+2.8 and West upper-stair start x:-6.8..-4.6, z:+1.2..+3.8)
  const addVerandaRail = (cxLocal: number, czLocal: number, w: number, d: number, idSuffix: string) => {
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), stairDarkMat);
    railTop.position.set(cxLocal, TREEHOUSE_LOCAL_Y + 0.92, czLocal);
    giantGroup.add(railTop);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.08, d * 0.8), stairWoodMat);
    railMid.position.set(cxLocal, TREEHOUSE_LOCAL_Y + 0.48, czLocal);
    giantGroup.add(railMid);
    colliders.push(
      createBoxCollider({
        id: `wf_veranda_rail_${idSuffix}`,
        cx: gx + cxLocal,
        cz: gz + czLocal,
        halfW: w * 0.5 + 0.04,
        halfD: d * 0.5 + 0.04,
        minY: TREEHOUSE_WORLD_Y,
        maxY: TREEHOUSE_WORLD_Y + 1.15,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  };
  addVerandaRail(0.5, 10.05, 14.4, 0.16, 'front');
  addVerandaRail(-6.68, 7.1, 0.16, 6.0, 'west');
  addVerandaRail(7.68, 6.5, 0.16, 7.1, 'east');

  // 3) GLASS-FRONT TREEHOUSE CABIN WITH 2 WALKABLE DOORS (x: -3.5..+3.5, z: +4.4..+8.4)
  const cabW = 7.0;
  const cabD = 4.0;
  const cabH = 3.15;
  const cabZ = 6.40; // spans z: +4.40 .. +8.40
  const frontZ = cabZ + cabD * 0.5; // +8.40
  const backZ = cabZ - cabD * 0.5; // +4.40

  // Back wall (+4.40) & Side walls (-3.50, +3.50) with windows
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, 0.24), stairWoodMat);
  backWall.position.set(0, TREEHOUSE_LOCAL_Y + cabH * 0.5, backZ);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, cabH, cabD), stairWoodMat);
  leftWall.position.set(-cabW * 0.5, TREEHOUSE_LOCAL_Y + cabH * 0.5, cabZ);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, cabH, cabD), stairWoodMat);
  rightWall.position.set(cabW * 0.5, TREEHOUSE_LOCAL_Y + cabH * 0.5, cabZ);
  giantGroup.add(backWall, leftWall, rightWall);

  // Side glowing cabin windows
  [-1, 1].forEach((side) => {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 1.25), warmGlowMat);
    sideWin.position.set(side * (cabW * 0.5 + 0.02), TREEHOUSE_LOCAL_Y + 1.72, cabZ);
    giantGroup.add(sideWin);
  });

  // Panoramic Center Glass Front Wall (x: -1.35 .. +1.35, z = +8.40)
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.70, 2.75, 0.08), glassPaneMat);
  frontGlass.position.set(0, TREEHOUSE_LOCAL_Y + 1.48, frontZ);
  giantGroup.add(frontGlass);

  // Crisp timber window mullions framing the panoramic glass front
  const glassTopFrame = new THREE.Mesh(new THREE.BoxGeometry(2.90, 0.16, 0.24), stairDarkMat);
  glassTopFrame.position.set(0, TREEHOUSE_LOCAL_Y + 2.92, frontZ);
  const glassBotSill = new THREE.Mesh(new THREE.BoxGeometry(2.90, 0.16, 0.26), stairDarkMat);
  glassBotSill.position.set(0, TREEHOUSE_LOCAL_Y + 0.12, frontZ);
  const glassMidBar = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.09, 0.14), stairDarkMat);
  glassMidBar.position.set(0, TREEHOUSE_LOCAL_Y + 1.48, frontZ);
  const glassVertBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.84, 0.14), stairDarkMat);
  glassVertBar.position.set(0, TREEHOUSE_LOCAL_Y + 1.50, frontZ);
  const glassTopGlass = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.22, 0.10), stairWoodMat);
  glassTopGlass.position.set(0, TREEHOUSE_LOCAL_Y + 3.04, frontZ);
  giantGroup.add(glassTopFrame, glassBotSill, glassMidBar, glassVertBar, glassTopGlass);

  // Corner & jamb columns + lintels above the 2 Doors (left door x = -2.35, right door x = +2.35, gap width = 1.40m each!)
  [-3.32, -1.48, 1.48, 3.32].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, cabH, 0.26), stairDarkMat);
    col.position.set(px, TREEHOUSE_LOCAL_Y + cabH * 0.5, frontZ);
    giantGroup.add(col);
  });
  [-2.40, 2.40].forEach((dx) => {
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 0.26), stairWoodMat);
    lintel.position.set(dx, TREEHOUSE_LOCAL_Y + cabH - 0.36, frontZ);
    giantGroup.add(lintel);

    const doorLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.24, 6), warmGlowMat);
    doorLamp.position.set(dx, TREEHOUSE_LOCAL_Y + 2.62, frontZ + 0.26);
    giantGroup.add(doorLamp);
  });

  // Cabin Pitched Gable Shingle Roof (peak at TREEHOUSE_LOCAL_Y + 5.05 = 24.25, comfortably below Lookout Tower 26.8!)
  const cabRoofL = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.22, cabD + 1.15), roofShingleMat);
  cabRoofL.position.set(-1.82, TREEHOUSE_LOCAL_Y + 4.02, cabZ);
  cabRoofL.rotation.z = 0.52;
  const cabRoofR = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.22, cabD + 1.15), roofShingleMat);
  cabRoofR.position.set(1.82, TREEHOUSE_LOCAL_Y + 4.02, cabZ);
  cabRoofR.rotation.z = -0.52;
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, cabD + 1.25), stairDarkMat);
  ridgeBeam.position.set(0, TREEHOUSE_LOCAL_Y + 4.98, cabZ);
  giantGroup.add(cabRoofL, cabRoofR, ridgeBeam);

  // Cozy Cabin Interior Props + Treehouse Bed for Mile (visible through panoramic glass front!)
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.92 });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 2.1), rugMat);
  rug.position.set(0.35, TREEHOUSE_LOCAL_Y + 0.02, cabZ);
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.10, 0.78), stairWoodMat);
  tableTop.position.set(0.95, TREEHOUSE_LOCAL_Y + 0.78, cabZ - 0.25);
  const tableLegL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.78, 0.64), stairDarkMat);
  tableLegL.position.set(0.48, TREEHOUSE_LOCAL_Y + 0.39, cabZ - 0.25);
  const tableLegR = tableLegL.clone();
  tableLegR.position.set(1.42, TREEHOUSE_LOCAL_Y + 0.39, cabZ - 0.25);
  const tableLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.26, 6), warmGlowMat);
  tableLantern.position.set(1.05, TREEHOUSE_LOCAL_Y + 0.96, cabZ - 0.22);
  const interiorSeat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.46, 0.62), stairDarkMat);
  interiorSeat.position.set(0.95, TREEHOUSE_LOCAL_Y + 0.23, cabZ - 1.25);
  const hangingLamp = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 6), warmGlowMat);
  hangingLamp.position.set(0, TREEHOUSE_LOCAL_Y + 2.85, cabZ);

  const treehouseBed = createTreehouseBedModel(textures);
  const BED_LOCAL_X = -1.95;
  const BED_LOCAL_Z = cabZ - 0.72;
  treehouseBed.position.set(BED_LOCAL_X, TREEHOUSE_LOCAL_Y, BED_LOCAL_Z);
  treehouseBed.rotation.y = Math.PI * 0.5;
  giantGroup.add(rug, tableTop, tableLegL, tableLegR, tableLantern, interiorSeat, hangingLamp, treehouseBed);

  // Wooden Wardrobe right next to the bed inside Otto's Treehouse
  const WARDROBE_LOCAL_X = -0.38;
  const WARDROBE_LOCAL_Z = cabZ - 1.50;
  const wardrobeGroup = new THREE.Group();
  const wardrobeOakMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0xa1622e,
    roughness: 0.68,
  });
  const wardrobeTrimMat = new THREE.MeshStandardMaterial({
    color: 0x5c3416,
    roughness: 0.72,
  });
  const wardrobeKnobMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.78,
    roughness: 0.28,
  });
  const wBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.98, 0.58), wardrobeOakMat);
  wBody.position.y = 1.02;
  wBody.castShadow = true;
  wBody.receiveShadow = true;
  const wCrown = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.12, 0.66), wardrobeTrimMat);
  wCrown.position.y = 2.05;
  const wPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.10, 0.62), wardrobeTrimMat);
  wPlinth.position.y = 0.05;
  const wDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.53, 1.72, 0.04), wardrobeTrimMat);
  wDoorL.position.set(-0.28, 1.02, 0.295);
  const wDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.53, 1.72, 0.04), wardrobeTrimMat);
  wDoorR.position.set(0.28, 1.02, 0.295);
  const wInsetL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.46, 0.025), wardrobeOakMat);
  wInsetL.position.set(-0.28, 1.02, 0.312);
  const wInsetR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.46, 0.025), wardrobeOakMat);
  wInsetR.position.set(0.28, 1.02, 0.312);
  const wKnobL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), wardrobeKnobMat);
  wKnobL.position.set(-0.08, 1.04, 0.34);
  const wKnobR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), wardrobeKnobMat);
  wKnobR.position.set(0.08, 1.04, 0.34);
  wardrobeGroup.add(wBody, wCrown, wPlinth, wDoorL, wDoorR, wInsetL, wInsetR, wKnobL, wKnobR);
  wardrobeGroup.position.set(WARDROBE_LOCAL_X, TREEHOUSE_LOCAL_Y, WARDROBE_LOCAL_Z);
  giantGroup.add(wardrobeGroup);

  const treehouseDressingSpot = {
    x: gx + WARDROBE_LOCAL_X,
    y: TREEHOUSE_WORLD_Y,
    z: gz + cabZ - 0.10,
    faceYaw: 0,
  };

  colliders.push(
    createBoxCollider({
      id: 'wf_treehouse_wardrobe',
      cx: gx + WARDROBE_LOCAL_X,
      cz: gz + WARDROBE_LOCAL_Z,
      halfW: 0.62,
      halfD: 0.34,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + 2.15,
      cameraBlocking: false,
    }),
  );

  interactables.push({
    id: 'wf_treehouse_wardrobe',
    x: gx + WARDROBE_LOCAL_X,
    y: TREEHOUSE_WORLD_Y + 0.9,
    z: gz + WARDROBE_LOCAL_Z + 0.65,
    radius: 2.3,
    consumed: false,
    prompt: {
      id: 'wf_treehouse_wardrobe',
      label: 'Gardırop',
      sublabel: 'Kıyafetleri Değiş',
      kind: 'shop_rack',
    },
    storyTitle: 'Ağaç Ev Gardırobu',
    storyText: 'Aldığın tüm kıyafetleri, şapkaları ve aksesuarları buradan değiştirebilirsin.',
    zoneName: 'Fısıldayan Orman',
  });

  interactables.push({
    id: 'wf_treehouse_bed_sleep',
    x: gx + BED_LOCAL_X + 0.75,
    y: TREEHOUSE_WORLD_Y + 0.65,
    z: gz + BED_LOCAL_Z + 0.75,
    radius: 2.35,
    consumed: false,
    prompt: {
      id: 'wf_treehouse_bed_sleep',
      label: 'Yatakta Uyu',
      sublabel: 'Dinlen & Kaydet',
      kind: 'tent_sleep',
    },
    storyTitle: 'Ağaç Ev Yatağı',
    storyText: 'Yumuşacık ağaç ev yatağında dinlenip oyunu kaydedebilirsin.',
    zoneName: 'Fısıldayan Orman',
  });

  // Cabin wall colliders (with OPEN gaps for the 2 Doors at x = -2.40 and x = +2.40!)
  colliders.push(
    createBoxCollider({
      id: 'wf_cabin_back',
      cx: gx,
      cz: gz + backZ,
      halfW: cabW * 0.5,
      halfD: 0.18,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + cabH,
      cameraBlocking: true,
    }),
    createBoxCollider({
      id: 'wf_cabin_l',
      cx: gx - cabW * 0.5,
      cz: gz + cabZ,
      halfW: 0.18,
      halfD: cabD * 0.5,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + cabH,
      cameraBlocking: true,
    }),
    createBoxCollider({
      id: 'wf_cabin_r',
      cx: gx + cabW * 0.5,
      cz: gz + cabZ,
      halfW: 0.18,
      halfD: cabD * 0.5,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + cabH,
      cameraBlocking: true,
    }),
    // Solid front panoramic glass wall center (x: -1.48..+1.48)
    createBoxCollider({
      id: 'wf_cabin_front_glass',
      cx: gx,
      cz: gz + frontZ,
      halfW: 1.52,
      halfD: 0.18,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + cabH,
      cameraBlocking: false,
    }),
    // Front corner jambs outside the 2 doorways
    createBoxCollider({
      id: 'wf_cabin_corner_l',
      cx: gx - 3.32,
      cz: gz + frontZ,
      halfW: 0.20,
      halfD: 0.18,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + cabH,
      cameraBlocking: true,
    }),
    createBoxCollider({
      id: 'wf_cabin_corner_r',
      cx: gx + 3.32,
      cz: gz + frontZ,
      halfW: 0.20,
      halfD: 0.18,
      minY: TREEHOUSE_WORLD_Y,
      maxY: TREEHOUSE_WORLD_Y + cabH,
      cameraBlocking: true,
    }),
  );

  // Two real hinged glass-paned wooden doors (default swung OPEN inward 82° so player can walk straight in OR press E to open/close!)
  interface TreehouseDoorState {
    id: string;
    pivot: THREE.Group;
    collider: BoxCollider;
    open: boolean;
    closedRot: number;
    openRot: number;
    currRot: number;
  }
  const treehouseDoors: TreehouseDoorState[] = [];

  const createTreehouseDoor = (
    id: string,
    label: string,
    hingeX: number,
    leafDir: number,
    openAngle: number,
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, TREEHOUSE_LOCAL_Y, frontZ);
    pivot.rotation.y = openAngle;
    giantGroup.add(pivot);

    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.38, 0.10), stairDarkMat);
    doorLeaf.position.set(leafDir * 0.71, 1.19, 0);
    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.05, 0.12), glassPaneMat);
    doorGlass.position.set(leafDir * 0.71, 1.55, 0);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), warmGlowMat);
    handle.position.set(leafDir * 1.24, 1.06, 0.08);
    pivot.add(doorLeaf, doorGlass, handle);

    const doorCenterX = gx + hingeX + leafDir * 0.71;
    const doorCol = createBoxCollider({
      id: `${id}_col`,
      cx: doorCenterX,
      cz: gz + frontZ,
      halfW: 0.72,
      halfD: 0.16,
      minY: TREEHOUSE_WORLD_Y,
      // Starts open -> maxY = minY so player walks straight through!
      maxY: TREEHOUSE_WORLD_Y,
      cameraBlocking: false,
    });
    colliders.push(doorCol);

    treehouseDoors.push({
      id,
      pivot,
      collider: doorCol,
      open: true,
      closedRot: 0,
      openRot: openAngle,
      currRot: openAngle,
    });

    interactables.push({
      id,
      x: doorCenterX,
      y: TREEHOUSE_WORLD_Y + 1.0,
      z: gz + frontZ + 0.55,
      radius: 1.95,
      consumed: false,
      prompt: {
        id,
        label,
        sublabel: 'Ağaç Ev Kapısı',
        kind: 'door',
      },
      storyTitle: 'Ağaç Ev',
      storyText: 'Cam cepheli sıcak ağaç evin kapısı gıcırdayarak açılıp kapandı.',
      zoneName: 'Fısıldayan Orman',
    });
  };

  createTreehouseDoor('wf_treehouse_door_1', 'Sol Kapıyı Aç / Kapat', -3.12, 1, -1.42);
  createTreehouseDoor('wf_treehouse_door_2', 'Sağ Kapıyı Aç / Kapat', 3.12, -1, 1.42);

  // 4) UPPER SPIRAL STAIRS (Treehouse Veranda local Y = 19.2 -> Lookout Tower local Y = 26.8)
  const TOWER_LOCAL_Y = 26.8;
  const TOWER_WORLD_Y = gy + TOWER_LOCAL_Y;
  const UPPER_STEPS = 50;
  const UPPER_RADIUS = 6.50;
  const UPPER_START_ANG = Math.PI * 0.84; // Starts directly on West Veranda (-5.70, +3.13)!
  const UPPER_SWEEP = Math.PI * 1.20; // Sweeps via North (-Z) to East landing (+6.45, +0.81)!

  let prevUpOuterTop: THREE.Vector3 | null = null;
  let prevUpInnerTop: THREE.Vector3 | null = null;
  for (let i = 0; i < UPPER_STEPS; i++) {
    const t = i / (UPPER_STEPS - 1);
    const a = UPPER_START_ANG + t * UPPER_SWEEP;
    const localY = TREEHOUSE_LOCAL_Y + 0.24 + t * (TOWER_LOCAL_Y - TREEHOUSE_LOCAL_Y - 0.24);
    const sx = Math.cos(a) * UPPER_RADIUS;
    const sz = Math.sin(a) * UPPER_RADIUS;

    const uStep = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.20, 0.68), stairWoodMat);
    uStep.position.set(sx, localY - 0.10, sz);
    uStep.rotation.y = -a;
    giantGroup.add(uStep);

    if (i % 4 === 0 || i === UPPER_STEPS - 1) {
      const outerX = Math.cos(a) * (UPPER_RADIUS + 0.98);
      const outerZ = Math.sin(a) * (UPPER_RADIUS + 0.98);
      const innerX = Math.cos(a) * (UPPER_RADIUS - 0.98);
      const innerZ = Math.sin(a) * (UPPER_RADIUS - 0.98);

      const postOut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6), stairDarkMat);
      postOut.position.set(outerX, localY + 0.44, outerZ);
      const postIn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 6), stairDarkMat);
      postIn.position.set(innerX, localY + 0.44, innerZ);
      giantGroup.add(postOut, postIn);

      const curOut = new THREE.Vector3(outerX, localY + 0.88, outerZ);
      const curIn = new THREE.Vector3(innerX, localY + 0.88, innerZ);
      if (prevUpOuterTop) connectSpiralRail(prevUpOuterTop, curOut);
      if (prevUpInnerTop) connectSpiralRail(prevUpInnerTop, curIn);
      prevUpOuterTop = curOut;
      prevUpInnerTop = curIn;

      if (i % 8 === 0 || i === UPPER_STEPS - 1) {
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.17, 6), warmGlowMat);
        bulb.position.set(outerX, localY + 0.98, outerZ);
        giantGroup.add(bulb);
      }
      if (i === 24) {
        const uLight = new THREE.PointLight(0xffb654, 2.5, 16.5, 1.3);
        uLight.position.set(outerX, localY + 1.25, outerZ);
        giantGroup.add(uLight);
      }
    }

    const wx = gx + sx;
    const wz = gz + sz;
    const wyTop = gy + localY;
    colliders.push(
      createBoxCollider({
        id: `wf_tower_step_${i}`,
        cx: wx,
        cz: wz,
        halfW: 1.07,
        halfD: 0.26,
        rotY: -a,
        minY: wyTop - 0.26,
        maxY: wyTop,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );

    // Solid colliders along outer & inner upper spiral staircase railings (from step 1..UPPER_STEPS-3)
    if (i >= 1 && i < UPPER_STEPS - 2 && i % 2 === 1) {
      const tNext = Math.min(UPPER_STEPS - 1, i + 2) / (UPPER_STEPS - 1);
      const aNext = UPPER_START_ANG + tNext * UPPER_SWEEP;
      const midA = (a + aNext) * 0.5;
      const localYNext = TREEHOUSE_LOCAL_Y + 0.24 + tNext * (TOWER_LOCAL_Y - TREEHOUSE_LOCAL_Y - 0.24);
      const minRailY = gy + Math.min(localY, localYNext) - 0.12;
      const maxRailY = gy + Math.max(localY, localYNext) + 1.15;
      const outerArcHalf = ((aNext - a) * (UPPER_RADIUS + 1.04)) * 0.56;
      const innerArcHalf = ((aNext - a) * (UPPER_RADIUS - 1.04)) * 0.56;
      colliders.push(
        createBoxCollider({
          id: `wf_tower_rail_out_${i}`,
          cx: gx + Math.cos(midA) * (UPPER_RADIUS + 1.04),
          cz: gz + Math.sin(midA) * (UPPER_RADIUS + 1.04),
          halfW: 0.13,
          halfD: Math.max(0.24, outerArcHalf),
          rotY: -midA,
          minY: minRailY,
          maxY: maxRailY,
          walkableTop: false,
          cameraBlocking: false,
        }),
        createBoxCollider({
          id: `wf_tower_rail_in_${i}`,
          cx: gx + Math.cos(midA) * (UPPER_RADIUS - 1.04),
          cz: gz + Math.sin(midA) * (UPPER_RADIUS - 1.04),
          halfW: 0.13,
          halfD: Math.max(0.22, innerArcHalf),
          rotY: -midA,
          minY: minRailY,
          maxY: maxRailY,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    }

    if (i % 5 === 0 || i === UPPER_STEPS - 1) {
      treeStairWaypoints.push(new THREE.Vector3(wx, wyTop, wz));
    }
  }

  // Top Lookout Tower Platform (gözetleme kulesi) centered at (0, +3.6) plus East landing tab meeting top step (+6.45, +0.81)
  // Both colliders start at z >= +0.80 -> ZERO overhang over upper steps 0..48!
  const TOWER_OFFSET_Z = 3.6;
  const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 5.6), stairDarkMat);
  towerDeck.position.set(0, TOWER_LOCAL_Y - 0.21, TOWER_OFFSET_Z);
  towerDeck.receiveShadow = true;
  giantGroup.add(towerDeck);

  const towerBridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.38, 2.2), stairWoodMat);
  towerBridge.position.set(5.1, TOWER_LOCAL_Y - 0.20, 1.9);
  towerBridge.receiveShadow = true;
  giantGroup.add(towerBridge);

  colliders.push(
    createBoxCollider({
      id: 'wf_lookout_deck',
      cx: gx,
      cz: gz + TOWER_OFFSET_Z,
      halfW: 3.4,
      halfD: 2.8,
      minY: TOWER_WORLD_Y - 0.44,
      maxY: TOWER_WORLD_Y,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'wf_lookout_bridge',
      cx: gx + 5.1,
      cz: gz + 1.9,
      halfW: 2.0,
      halfD: 1.1,
      minY: TOWER_WORLD_Y - 0.44,
      maxY: TOWER_WORLD_Y,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
  );

  // 4 Timber Lookout Pillars + Peaked Shingled Canopy + Parapet Railings + Brass Telescope
  [
    [-2.95, TOWER_OFFSET_Z - 2.35],
    [2.95, TOWER_OFFSET_Z - 2.35],
    [-2.95, TOWER_OFFSET_Z + 2.35],
    [2.95, TOWER_OFFSET_Z + 2.35],
  ].forEach(([px, pz]) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.6, 8), stairDarkMat);
    pillar.position.set(px, TOWER_LOCAL_Y + 1.8, pz);
    giantGroup.add(pillar);
  });

  const lookoutRoof = new THREE.Mesh(new THREE.ConeGeometry(4.85, 2.35, 4), roofShingleMat);
  lookoutRoof.rotation.y = Math.PI * 0.25;
  lookoutRoof.position.set(0, TOWER_LOCAL_Y + 4.75, TOWER_OFFSET_Z);
  giantGroup.add(lookoutRoof);

  const railS = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 0.14), stairWoodMat);
  railS.position.set(0, TOWER_LOCAL_Y + 0.92, TOWER_OFFSET_Z + 2.65);
  const railW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.2), stairWoodMat);
  railW.position.set(-3.25, TOWER_LOCAL_Y + 0.92, TOWER_OFFSET_Z);
  const railE = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.0), stairWoodMat);
  railE.position.set(3.25, TOWER_LOCAL_Y + 0.92, TOWER_OFFSET_Z + 1.1);
  giantGroup.add(railS, railW, railE);

  colliders.push(
    createBoxCollider({
      id: 'wf_lookout_rail_s',
      cx: gx,
      cz: gz + TOWER_OFFSET_Z + 2.65,
      halfW: 3.15,
      halfD: 0.16,
      minY: TOWER_WORLD_Y - 0.1,
      maxY: TOWER_WORLD_Y + 1.15,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'wf_lookout_rail_w',
      cx: gx - 3.25,
      cz: gz + TOWER_OFFSET_Z,
      halfW: 0.16,
      halfD: 2.65,
      minY: TOWER_WORLD_Y - 0.1,
      maxY: TOWER_WORLD_Y + 1.15,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'wf_lookout_rail_e',
      cx: gx + 3.25,
      cz: gz + TOWER_OFFSET_Z + 1.1,
      halfW: 0.16,
      halfD: 1.55,
      minY: TOWER_WORLD_Y - 0.1,
      maxY: TOWER_WORLD_Y + 1.15,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Brass Telescope looking South (+Z) over the entire forest canopy
  const scopeStand = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 1.1, 6), stairDarkMat);
  scopeStand.position.set(-1.35, TOWER_LOCAL_Y + 0.55, TOWER_OFFSET_Z + 2.0);
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.72, roughness: 0.28 });
  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.95, 10), brassMat);
  scopeTube.rotation.x = Math.PI * 0.44;
  scopeTube.position.set(-1.35, TOWER_LOCAL_Y + 1.18, TOWER_OFFSET_Z + 2.22);
  giantGroup.add(scopeStand, scopeTube);

  const lookoutSpot = new THREE.Vector3(gx, TOWER_WORLD_Y, gz + TOWER_OFFSET_Z + 1.0);
  treeStairWaypoints.push(lookoutSpot.clone());

  // Warm amber cabin & lookout lights so the Giant Treehouse glows brightly inside the pitch-black forest
  const cabinLight = new THREE.PointLight(0xffb454, 4.2, 20, 1.3);
  cabinLight.position.set(0, TREEHOUSE_LOCAL_Y + 2.45, cabZ + 0.4);
  const towerLight = new THREE.PointLight(0xfde047, 3.2, 16, 1.35);
  towerLight.position.set(0, TOWER_LOCAL_Y + 2.35, TOWER_OFFSET_Z);
  giantGroup.add(cabinLight, towerLight);

  // --------------------------------------------------------------------------
  // 8. FIREFLIES, GLOWING TREE SHELF MUSHROOMS & LUMINOUS GROUND MUSHROOMS
  // --------------------------------------------------------------------------
  // 8A. Glowing Tree Shelf Fungi attached directly onto tree trunks (brighten in darkness & rain)
  const treeFungiMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });
  const shelfGeo = new THREE.CylinderGeometry(0.28, 0.20, 0.07, 7, 1, false, 0, Math.PI);
  const shelfAnchors: { x: number; y: number; z: number; yaw: number; s: number }[] = [];

  for (let i = 0; i < treeTransforms.length && shelfAnchors.length < (isMobile ? 54 : 84); i += 4) {
    const t = treeTransforms[i];
    const isBroad = i % 9 >= 5;
    const trunkR = isBroad ? 0.28 * t.s : 0.33 * t.s;
    const ang = nextRand() * Math.PI * 2;
    const fungiCount = 2 + (i % 2);
    for (let f = 0; f < fungiCount; f++) {
      const hOff = 1.15 + f * 0.45 + nextRand() * 0.55;
      const aOff = ang + f * 0.35;
      shelfAnchors.push({
        x: t.x + Math.cos(aOff) * trunkR,
        y: t.y + hOff,
        z: t.z + Math.sin(aOff) * trunkR,
        yaw: -aOff + Math.PI * 0.5,
        s: 0.72 + nextRand() * 0.65,
      });
    }
  }
  // Also attach glowing shelf fungi to some curved giant canopy trunks near ground
  for (let i = 0; i < curvedTrunkBases.length && i < 16; i++) {
    const b = curvedTrunkBases[i];
    for (let f = 0; f < 3; f++) {
      const ang = i * 1.4 + f * 0.48;
      shelfAnchors.push({
        x: b.bx + Math.cos(ang) * 1.08,
        y: b.by + 1.0 + f * 0.55,
        z: b.bz + Math.sin(ang) * 1.08,
        yaw: -ang + Math.PI * 0.5,
        s: 1.05 + f * 0.22,
      });
    }
  }
  if (shelfAnchors.length > 0) {
    const shelfInst = new THREE.InstancedMesh(shelfGeo, treeFungiMat, shelfAnchors.length);
    const sDummy = new THREE.Object3D();
    shelfAnchors.forEach((sa, i) => {
      sDummy.position.set(sa.x, sa.y, sa.z);
      sDummy.rotation.set(0, sa.yaw, 0);
      sDummy.scale.set(sa.s, sa.s, sa.s);
      sDummy.updateMatrix();
      shelfInst.setMatrixAt(i, sDummy.matrix);
    });
    shelfInst.instanceMatrix.needsUpdate = true;
    group.add(shelfInst);
  }

  // 8B. Glowing Ground Mushroom Clusters + Additive Ground Glow Halos + Pooled Real PointLights
  const mushClusterCount = isMobile ? 76 : 114;
  const mushClusters: { x: number; y: number; z: number; tint: 'cyan' | 'violet'; phase: number }[] = [];
  let mTry = 0;
  while (mushClusters.length < mushClusterCount && mTry < 2600) {
    mTry++;
    const mx = (nextRand() - 0.5) * 218;
    const mz = (nextRand() - 0.5) * 204 - 8;
    const rx = mx / 122;
    const rz = (mz + 10) / 114;
    if (rx * rx + rz * rz > 0.88) continue;
    if (minTrailDistance(mx, mz) < 1.8) continue; // right near trails & woods edge without blocking walking path
    if (minNestDistance(mx, mz) < 4.5) continue;
    if (swampDepthAt(mx, mz) > 0.08) continue;
    const my = forestTerrainHeightAt(mx, mz);
    if (my < SWAMP_WATER_Y + 0.28) continue;
    mushClusters.push({
      x: mx,
      y: my,
      z: mz,
      tint: mushClusters.length % 3 === 0 ? 'violet' : 'cyan',
      phase: nextRand() * Math.PI * 2,
    });
  }

  const mushStemMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.72,
    roughness: 0.35,
  });
  const mushCapCyanMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    emissive: 0x2dd4bf,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });
  const mushCapVioletMat = new THREE.MeshStandardMaterial({
    color: 0xf3e8ff,
    emissive: 0xc084fc,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });

  const mStemGeo = new THREE.CylinderGeometry(0.036, 0.056, 0.34, 6);
  const mCapGeo = new THREE.SphereGeometry(0.155, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const subPerCluster = 3;
  const totalMush = mushClusters.length * subPerCluster;
  const cyanMax = mushClusters.filter((m) => m.tint === 'cyan').length * subPerCluster;
  const violetMax = totalMush - cyanMax;

  const mStemInst = new THREE.InstancedMesh(mStemGeo, mushStemMat, Math.max(1, totalMush));
  const mCyanCapInst = new THREE.InstancedMesh(mCapGeo, mushCapCyanMat, Math.max(1, cyanMax));
  const mVioletCapInst = new THREE.InstancedMesh(mCapGeo, mushCapVioletMat, Math.max(1, violetMax));

  const glowPoolGeo = new THREE.PlaneGeometry(1, 1);
  glowPoolGeo.rotateX(-Math.PI / 2);
  const glowCyanMat = new THREE.MeshBasicMaterial({
    map: glowDiscTex,
    color: 0x5eead4,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const glowVioletMat = new THREE.MeshBasicMaterial({
    map: glowDiscTex,
    color: 0xc084fc,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const cyanGlowCount = mushClusters.filter((m) => m.tint === 'cyan').length;
  const violetGlowCount = mushClusters.length - cyanGlowCount;
  const mCyanGlowInst = new THREE.InstancedMesh(glowPoolGeo, glowCyanMat, Math.max(1, cyanGlowCount));
  const mVioletGlowInst = new THREE.InstancedMesh(glowPoolGeo, glowVioletMat, Math.max(1, violetGlowCount));

  let sIdx = 0;
  let cCapIdx = 0;
  let vCapIdx = 0;
  let cGlowIdx = 0;
  let vGlowIdx = 0;
  const mDummy = new THREE.Object3D();

  mushClusters.forEach((mc) => {
    for (let k = 0; k < subPerCluster; k++) {
      const a = k * 2.1 + mc.phase;
      const dist = k === 0 ? 0 : 0.16 + k * 0.06;
      const mx = mc.x + Math.cos(a) * dist;
      const mz = mc.z + Math.sin(a) * dist;
      const my = forestTerrainHeightAt(mx, mz);
      const sc = k === 0 ? 1.32 : 0.72 + (k % 2) * 0.25;

      mDummy.position.set(mx, my + 0.15 * sc, mz);
      mDummy.rotation.set(0, a, (k - 1) * 0.12);
      mDummy.scale.setScalar(sc);
      mDummy.updateMatrix();
      mStemInst.setMatrixAt(sIdx++, mDummy.matrix);

      mDummy.position.set(mx, my + 0.29 * sc, mz);
      mDummy.scale.set(sc * 1.18, sc * 0.88, sc * 1.18);
      mDummy.updateMatrix();
      if (mc.tint === 'cyan') {
        mCyanCapInst.setMatrixAt(cCapIdx++, mDummy.matrix);
      } else {
        mVioletCapInst.setMatrixAt(vCapIdx++, mDummy.matrix);
      }
    }

    mDummy.position.set(mc.x, mc.y + 0.05, mc.z);
    mDummy.rotation.set(0, 0, 0);
    mDummy.scale.set(6.2, 1, 6.2);
    mDummy.updateMatrix();
    if (mc.tint === 'cyan') {
      mCyanGlowInst.setMatrixAt(cGlowIdx++, mDummy.matrix);
    } else {
      mVioletGlowInst.setMatrixAt(vGlowIdx++, mDummy.matrix);
    }
  });
  mStemInst.count = sIdx;
  mCyanCapInst.count = cCapIdx;
  mVioletCapInst.count = vCapIdx;
  mCyanGlowInst.count = cGlowIdx;
  mVioletGlowInst.count = vGlowIdx;
  mStemInst.instanceMatrix.needsUpdate = true;
  mCyanCapInst.instanceMatrix.needsUpdate = true;
  mVioletCapInst.instanceMatrix.needsUpdate = true;
  mCyanGlowInst.instanceMatrix.needsUpdate = true;
  mVioletGlowInst.instanceMatrix.needsUpdate = true;
  group.add(mStemInst, mCyanCapInst, mVioletCapInst, mCyanGlowInst, mVioletGlowInst);

  // Pooled real THREE.PointLights snapping smoothly to nearest glowing mushrooms around player
  const mushLightPoolCount = isMobile ? 3 : 5;
  const mushPointLights: THREE.PointLight[] = [];
  for (let i = 0; i < mushLightPoolCount; i++) {
    const pl = new THREE.PointLight(0x5eead4, 0, 22.0, 1.15);
    pl.position.set(0, -50, 0);
    group.add(pl);
    mushPointLights.push(pl);
  }
  const bestMushIdx = new Int32Array(mushLightPoolCount);
  const bestMushDist = new Float32Array(mushLightPoolCount);

  // 8C. Drifting Bioluminescent Fireflies (Ateş Böcekleri)
  const fireflyCount = isMobile ? 90 : 140;
  const fireflyGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: 0xd9f99d,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflyInst = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflyInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fireflyInst.frustumCulled = false;
  group.add(fireflyInst);

  const fireflies: {
    bx: number;
    by: number;
    bz: number;
    rx: number;
    ry: number;
    rz: number;
    speed: number;
    phase: number;
  }[] = [];
  for (let i = 0; i < fireflyCount; i++) {
    const fx = (nextRand() - 0.5) * 210;
    const fz = (nextRand() - 0.5) * 195 - 8;
    const fy = Math.max(SWAMP_WATER_Y + 0.5, forestTerrainHeightAt(fx, fz)) + 1.0 + nextRand() * 3.4;
    fireflies.push({
      bx: fx,
      by: fy,
      bz: fz,
      rx: 1.2 + nextRand() * 2.2,
      ry: 0.45 + nextRand() * 0.85,
      rz: 1.2 + nextRand() * 2.2,
      speed: 0.45 + nextRand() * 0.65,
      phase: nextRand() * Math.PI * 2,
    });
  }
  const ffDummy = new THREE.Object3D();

  // --------------------------------------------------------------------------
  // 9. WRECKED AIRSHIP, INJURED OLD BEE, SKY AIRSHIP & FOREST BOY
  // --------------------------------------------------------------------------
  const crashX = FOREST_CRASH_SPOT.x;
  const crashZ = FOREST_CRASH_SPOT.z;
  const crashY = forestTerrainHeightAt(crashX, crashZ);

  const wreckedAirship = createBeeFantasyAirship(textures, { wrecked: true });
  wreckedAirship.group.position.set(crashX, crashY + 0.18, crashZ);
  wreckedAirship.group.rotation.set(0.16, Math.PI * 0.85, -0.24);
  wreckedAirship.setWarningLight(false);
  group.add(wreckedAirship.group);

  colliders.push(
    createBoxCollider({
      id: 'wf_wrecked_airship',
      cx: crashX,
      cz: crashZ,
      halfW: 2.35,
      halfD: 3.1,
      minY: crashY,
      maxY: crashY + 3.2,
      cameraBlocking: false,
    }),
  );

  // Rising smoke plumes from wrecked engine
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0x374151,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const smokeGeo = new THREE.SphereGeometry(0.45, 7, 6);
  const smokePuffs: { mesh: THREE.Mesh; phase: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const sm = new THREE.Mesh(smokeGeo, smokeMat);
    group.add(sm);
    smokePuffs.push({ mesh: sm, phase: i / 10 });
  }
  const crashSmokeAnchor = new THREE.Vector3(crashX - 0.6, crashY + 1.45, crashZ - 0.4);

  // Injured sitting Old Bee beside the wreckage
  const injuredOldBee = createOldBeeCarpenterModel(1.0);
  const oldBeeX = crashX + 3.1;
  const oldBeeZ = crashZ - 2.4;
  const oldBeeY = forestTerrainHeightAt(oldBeeX, oldBeeZ);
  injuredOldBee.root.position.set(oldBeeX, oldBeeY - 0.16, oldBeeZ);
  injuredOldBee.root.rotation.y = -0.65;
  injuredOldBee.leftLegPivot.rotation.x = -1.25;
  injuredOldBee.rightLegPivot.rotation.x = -1.05;
  injuredOldBee.bodyGroup.rotation.x = 0.16;
  injuredOldBee.leftArmPivot.rotation.set(-0.24, 0, -0.18);
  injuredOldBee.rightArmPivot.rotation.set(-0.34, 0, 0.14);
  injuredOldBee.hammerPivot.visible = false;
  injuredOldBee.canePivot.visible = true;
  group.add(injuredOldBee.root);

  interactables.push({
    id: 'mike_forest_injured',
    x: oldBeeX,
    y: oldBeeY + 0.9,
    z: oldBeeZ,
    radius: 2.6,
    consumed: false,
    prompt: {
      id: 'mike_forest_injured',
      label: 'Yaşlı Arı ile Konuş',
      sublabel: 'Yaralı Marangoz',
      kind: 'npc',
    },
    storyTitle: 'Yaşlı Arı',
    storyText: 'Ah... Bacağım çok fena sızlıyor evlat... İyiyim ama şimdilik yerimden kalkamam.',
    zoneName: 'Fısıldayan Orman',
  });

  // Airborne Cutscene Airship (active only during 'arrival' cutscene)
  const skyAirship = createBeeFantasyAirship(textures);
  skyAirship.group.visible = false;
  group.add(skyAirship.group);

  // Otto Character (runs up stairs in 'arrival' cutscene, waits in lookout tower in 'gameplay')
  const forestBoy = createForestBoyModel();
  forestBoy.root.position.copy(lookoutSpot);
  forestBoy.root.rotation.y = 0;
  group.add(forestBoy.root);

  interactables.push({
    id: 'wf_forest_boy_talk',
    x: lookoutSpot.x,
    y: lookoutSpot.y + 1.0,
    z: lookoutSpot.z,
    radius: 2.8,
    consumed: false,
    prompt: {
      id: 'wf_forest_boy_talk',
      label: 'Otto ile Konuş',
      sublabel: 'Gözetleme Kulesi',
      kind: 'npc',
    },
    storyTitle: 'Otto',
    storyText: 'Sen kimsin?!',
    zoneName: 'Fısıldayan Orman',
  });

  // Indoor Treehouse Recovery Actors (Mile lying in cabin bed + Otto beside bed)
  const treehouseCabinSpot = {
    x: gx + 0.15,
    y: TREEHOUSE_WORLD_Y,
    z: gz + cabZ + 0.35,
    bedX: gx + BED_LOCAL_X,
    bedY: TREEHOUSE_WORLD_Y,
    bedZ: gz + BED_LOCAL_Z,
  };
  const cabinOldBee = createOldBeeCarpenterModel(1.0);
  cabinOldBee.root.visible = false;
  cabinOldBee.hammerPivot.visible = false;
  cabinOldBee.canePivot.visible = false;
  cabinOldBee.carryPlankGroup.visible = false;
  cabinOldBee.umbrellaPivot.visible = false;
  group.add(cabinOldBee.root);

  const cabinOtto = createForestBoyModel();
  cabinOtto.root.visible = false;
  group.add(cabinOtto.root);

  // --------------------------------------------------------------------------
  // 10. COLLECTIBLE SEASHELL CLUSTERS NEAR GLOWING MUSHROOMS, GRASS & RAIN FX
  // --------------------------------------------------------------------------
  const shellPalette = [0xfecdd3, 0xfef08a, 0xbae6fd, 0xfde68a];
  let shellClusterIndex = 0;
  for (let i = 0; i < mushClusters.length; i++) {
    // Place occasional collectible seashell clusters beside glowing mushrooms
    if (i % 7 !== 3) continue;
    const mc = mushClusters[i];
    if (minNestDistance(mc.x, mc.z) < 5.5) continue;
    const clusterAngle = mc.phase + 0.9;
    const cx = mc.x + Math.cos(clusterAngle) * 0.85;
    const cz = mc.z + Math.sin(clusterAngle) * 0.85;
    const cy = forestTerrainHeightAt(cx, cz);
    if (swampDepthAt(cx, cz) > 0.06 || cy < SWAMP_WATER_Y + 0.25) continue;

    const clusterGroup = new THREE.Group();
    const shellsInCluster = 3 + (shellClusterIndex % 2);
    for (let s = 0; s < shellsInCluster; s++) {
      const ang = (s / shellsInCluster) * Math.PI * 2 + mc.phase;
      const rad = s === 0 ? 0.08 : 0.24 + (s % 2) * 0.10;
      const sx = cx + Math.cos(ang) * rad;
      const sz = cz + Math.sin(ang) * rad;
      const sy = forestTerrainHeightAt(sx, sz);
      const sh = createSeashellModel(shellPalette[(shellClusterIndex + s) % shellPalette.length]);
      sh.position.set(sx, sy + 0.05, sz);
      sh.rotation.set(0.08 * ((s % 3) - 1), ang, 0.06);
      sh.scale.setScalar(0.95 + (s % 2) * 0.22);
      clusterGroup.add(sh);
    }
    group.add(clusterGroup);

    const shellId = `wf_mush_shells_${shellClusterIndex}`;
    interactables.push({
      id: shellId,
      x: cx,
      y: cy + 0.22,
      z: cz,
      radius: 2.35,
      consumed: false,
      visual: clusterGroup,
      rewardShells: shellsInCluster,
      prompt: {
        id: shellId,
        label: 'Deniz Kabuğu Kümesi',
        sublabel: `+${shellsInCluster} Deniz Kabuğu`,
        kind: 'seashell',
      },
      storyTitle: 'Deniz Kabukları',
      storyText: `Parlayan mantarların yanında ${shellsInCluster} adet deniz kabuğu buldun!`,
      zoneName: 'Fısıldayan Orman',
    });
    shellClusterIndex++;
  }

  // Animated understory grass tufts along trails & clearings
  const grassCount = isMobile ? 650 : 1250;
  const grassGeo = createGrassTuftGeometry();
  const grassUniforms = { uTime: { value: 0 } };
  const grassMat = createAnimatedGrassMaterial(grassUniforms);
  grassMat.color.setHex(0x478c43);
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const gDummy = new THREE.Object3D();
  let gi = 0;
  for (let k = 0; k < grassCount * 2 && gi < grassCount; k++) {
    const gx0 = (nextRand() - 0.5) * 210;
    const gz0 = (nextRand() - 0.5) * 200 - 8;
    if (swampDepthAt(gx0, gz0) > 0.08) continue;
    const gy0 = forestTerrainHeightAt(gx0, gz0);
    if (gy0 < SWAMP_WATER_Y + 0.2) continue;
    gDummy.position.set(gx0, gy0, gz0);
    gDummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    gDummy.scale.setScalar(0.85 + nextRand() * 0.65);
    gDummy.updateMatrix();
    grassMesh.setMatrixAt(gi, gDummy.matrix);
    gi++;
  }
  grassMesh.count = gi;
  grassMesh.instanceMatrix.needsUpdate = true;
  group.add(grassMesh);

  const insectSpots: { x: number; y: number; z: number; phase: number }[] = [];
  const insectCount = isMobile ? 22 : 40;
  for (let i = 0; i < insectCount; i++) {
    const a = i * 1.3;
    const r = 14 + (i % 7) * 14;
    const ix = Math.cos(a) * r;
    const iz = Math.sin(a) * r - 10;
    insectSpots.push({
      x: ix,
      y: forestTerrainHeightAt(ix, iz) + 1.3,
      z: iz,
      phase: i * 0.85,
    });
  }
  const forestInsects = createFlutteringInsects(insectSpots);
  group.add(forestInsects.mesh);

  // Warm campfire/wreckage beacon light around injured Old Bee so crash clearing is legible in pitch dark
  const crashLanternLight = new THREE.PointLight(0xff9f43, 3.8, 17.5, 1.25);
  crashLanternLight.position.set(oldBeeX - 0.8, oldBeeY + 1.5, oldBeeZ + 0.8);
  group.add(crashLanternLight);

  // --------------------------------------------------------------------------
  // 9B. LARGE EARTHEN TETTIRA NESTS & HOSTILE 12-HP TETTIRA CREATURES
  // --------------------------------------------------------------------------
  const nestData: { x: number; y: number; z: number; yaw: number }[] = [];
  TETTIRA_NEST_SPOTS.forEach(([nx, nz], idx) => {
    const ny = forestTerrainHeightAt(nx, nz);
    const yaw = Math.atan2(-nx, -nz);
    const nestMesh = createTettiraNestModel(textures, idx + 1);
    nestMesh.position.set(nx, ny - 0.08, nz);
    nestMesh.rotation.y = yaw;
    group.add(nestMesh);

    colliders.push(
      createCylinderCollider({
        id: `wf_tettira_nest_${idx}`,
        cx: nx,
        cz: nz,
        radius: 3.45,
        minY: ny - 0.2,
        maxY: ny + 4.3,
        cameraBlocking: true,
      }),
    );

    nestData.push({ x: nx, y: ny, z: nz, yaw });
  });

  // Pooled warm burrow ember PointLights snapping to the closest Tettira nests
  const nestLightCount = isMobile ? 1 : 2;
  const nestEmberLights: THREE.PointLight[] = [];
  for (let i = 0; i < nestLightCount; i++) {
    const nl = new THREE.PointLight(0xff6b1a, 0, 14, 1.4);
    nl.position.set(0, -50, 0);
    group.add(nl);
    nestEmberLights.push(nl);
  }
  const bestNestIdx = new Int32Array(nestLightCount);
  const bestNestDist = new Float32Array(nestLightCount);

  interface TettiraCreature {
    id: string;
    rig: TettiraRig;
    nestIndex: number;
    homeX: number;
    homeZ: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    respawnTimer: number;
    hitTimer: number;
    attackCooldown: number;
    lungeTimer: number;
    patrolAngle: number;
    patrolDir: number;
    aggroed: boolean;
    phase: number;
  }

  const tettiraSpawns: [number, number, number][] = [
    [0, -2.5, 4.4],
    [0, 3.6, 3.6],
    [1, -3.4, 3.5],
    [1, 2.8, 4.2],
    [2, 2.4, 4.2],
    [2, -3.2, 3.6],
    [3, -2.6, 4.2],
    [4, -2.4, 4.2],
  ];

  const tettiras: TettiraCreature[] = [];
  const tettiraActors: TettiraActorSnapshot[] = [];

  tettiraSpawns.forEach(([nestIndex, offX, offZ], idx) => {
    const nest = nestData[nestIndex];
    const cosY = Math.cos(nest.yaw);
    const sinY = Math.sin(nest.yaw);
    const sx = nest.x + offX * cosY + offZ * sinY;
    const sz = nest.z - offX * sinY + offZ * cosY;
    const sy = forestTerrainHeightAt(sx, sz);

    const rig = createTettiraModel();
    rig.root.scale.setScalar(0.62);
    rig.hpBarGroup.position.set(0, 1.55, 0);
    rig.root.position.set(sx, sy, sz);
    rig.root.rotation.y = nest.yaw;
    group.add(rig.root);

    tettiras.push({
      id: `wf_tettira_${idx}`,
      rig,
      nestIndex,
      homeX: nest.x,
      homeZ: nest.z,
      x: sx,
      y: sy,
      z: sz,
      yaw: nest.yaw,
      hp: 12,
      maxHp: 12,
      alive: true,
      respawnTimer: 0,
      hitTimer: 0,
      attackCooldown: 0.4 + idx * 0.15,
      lungeTimer: 0,
      patrolAngle: idx * 0.9,
      patrolDir: idx % 2 === 0 ? 1 : -1,
      aggroed: false,
      phase: idx * 1.15,
    });
    tettiraActors.push({ x: sx, y: sy, z: sz, alive: true, radius: 0.44 });
  });

  // --------------------------------------------------------------------------
  // 9C. HOSTILE FOREST TRIBAL VILLAGERS (ORMAN YERLİLERİ) PATROLLING AROUND 6 HUTS
  // --------------------------------------------------------------------------
  interface TribalVillagerEntity {
    rig: ForestTribalVillagerRig;
    hutX: number;
    hutY: number;
    hutZ: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    patrolAngle: number;
    patrolDir: number;
    chasing: boolean;
    phase: number;
  }
  const villagers: TribalVillagerEntity[] = [];
  const villagerActors: TribalVillagerActorSnapshot[] = [];

  FOREST_HUTS.forEach(([hx, hz], idx) => {
    const hy = forestTerrainHeightAt(hx, hz);
    const pAngle = idx * 1.15;
    const vx = hx + Math.cos(pAngle) * 4.35;
    const vz = hz + Math.sin(pAngle) * 4.35;
    const vy = forestTerrainHeightAt(vx, vz);
    const rig = createForestTribalVillagerModel();
    rig.root.position.set(vx, vy, vz);
    group.add(rig.root);

    villagers.push({
      rig,
      hutX: hx,
      hutY: hy,
      hutZ: hz,
      x: vx,
      y: vy,
      z: vz,
      yaw: pAngle,
      patrolAngle: pAngle,
      patrolDir: idx % 2 === 0 ? 1 : -1,
      chasing: false,
      phase: idx * 0.9,
    });
    villagerActors.push({
      x: vx,
      y: vy,
      z: vz,
      hutX: hx,
      hutY: hy,
      hutZ: hz,
      radius: 0.36,
      rig,
    });
  });

  let pendingTettiraHit: { damage: number; pushX: number; pushZ: number } | null = null;

  // Giant Ancient Tree Canopy + Treehouse Cabin + Lookout Roof rain exclusion
  const isGiantTreeRainBlockedAt = (x: number, y: number, z: number): boolean => {
    const dx = x - gx;
    const dz = z - gz;
    const dist = Math.hypot(dx, dz);
    if (dist <= 19.8 && y < gy + 38.5) {
      return true;
    }
    return false;
  };

  // Expanded puddles + flowing rainwater streams along trails + hut roof & forest canopy drips + veranda splash deck
  const puddles: PuddlePlacement[] = [];
  const flowStreams: WaterFlowPathPoint[][] = [];
  const roofDrips: RoofDripAnchor[] = [];
  const woodenDecks: WoodenDeckSurface[] = [
    {
      minX: gx + deckCenterX - deckW * 0.5,
      maxX: gx + deckCenterX + deckW * 0.5,
      minZ: gz + deckCenterZ - deckD * 0.5,
      maxZ: gz + deckCenterZ + deckD * 0.5,
      topY: TREEHOUSE_WORLD_Y,
    },
  ];

  TRAIL_POLYLINES.forEach((poly, pIdx) => {
    const streamPts: WaterFlowPathPoint[] = [];
    for (let i = 0; i < poly.length; i++) {
      const [px, pz] = poly[i];
      const py = forestTerrainHeightAt(px, pz);
      puddles.push({
        x: px + (i % 2 === 0 ? 0.55 : -0.55),
        y: py + 0.025,
        z: pz,
        rx: 1.65 + (i % 3) * 0.35,
        rz: 1.25 + (pIdx % 2) * 0.3,
        rotY: i * 0.7 + pIdx,
        phase: i * 0.9 + pIdx * 0.4,
      });

      if (i < poly.length - 1) {
        const [nx, nz] = poly[i + 1];
        const segs = 3;
        for (let s = 0; s < segs; s++) {
          const frac = s / segs;
          const sx = THREE.MathUtils.lerp(px, nx, frac) + Math.sin(s + pIdx) * 0.25;
          const sz = THREE.MathUtils.lerp(pz, nz, frac);
          const sy = forestTerrainHeightAt(sx, sz);
          streamPts.push({ x: sx, y: sy, z: sz });
        }
      } else {
        streamPts.push({ x: px, y: py, z: pz });
      }
    }
    if (streamPts.length >= 2) {
      flowStreams.push(streamPts);
    }
  });

  FOREST_HUTS.forEach(([hx, hz]) => {
    const hy = forestTerrainHeightAt(hx, hz);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const rx = hx + Math.cos(a) * 2.9;
      const rz = hz + Math.sin(a) * 2.9;
      roofDrips.push({
        x: rx,
        z: rz,
        roofY: hy + 2.3,
        groundY: forestTerrainHeightAt(rx, rz),
      });
    }
  });

  // Under-tree canopy rain drips & puddles scattered across Whispering Forest woods
  const treeDripStride = Math.max(1, Math.floor(treeTransforms.length / (isMobile ? 110 : 180)));
  let underTreePuddlesAdded = 0;
  const maxUnderTreePuddles = isMobile ? 34 : 56;
  for (let i = 0; i < treeTransforms.length; i += treeDripStride) {
    const t = treeTransforms[i];
    if (Math.hypot(t.x - gx, t.z - gz) < 22.5) continue;
    const ang = t.ry + i * 0.85;
    const rad = 1.25 + (i % 3) * 0.45;
    const dx = t.x + Math.cos(ang) * rad;
    const dz = t.z + Math.sin(ang) * rad;
    if (swampDepthAt(dx, dz) > 0.08) continue;
    const gy0 = forestTerrainHeightAt(dx, dz);
    if (gy0 < SWAMP_WATER_Y + 0.22) continue;

    roofDrips.push({
      x: dx,
      z: dz,
      roofY: t.y + 4.4,
      groundY: gy0,
      isTree: true,
    });

    if (underTreePuddlesAdded < maxUnderTreePuddles) {
      puddles.push({
        x: dx,
        y: gy0 + 0.025,
        z: dz,
        rx: 0.78 + (i % 3) * 0.18,
        rz: 0.68 + ((i + 1) % 3) * 0.16,
        rotY: ang,
        phase: i * 0.7,
        isRoofDrip: true,
      });
      underTreePuddlesAdded++;
    }
  }
  chopSpots.forEach(([tx, tz], idx) => {
    const ty = forestTerrainHeightAt(tx, tz);
    [0.6, 3.3].forEach((aOff) => {
      const a = idx * 1.1 + aOff;
      const dx = tx + Math.sin(a) * 1.35;
      const dz = tz + Math.cos(a) * 1.35;
      if (swampDepthAt(dx, dz) > 0.08) return;
      const gy0 = forestTerrainHeightAt(dx, dz);
      roofDrips.push({
        x: dx,
        z: dz,
        roofY: ty + 3.1,
        groundY: gy0,
        isTree: true,
      });
    });
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const dx = gx + Math.cos(a) * 12.6;
    const dz = gz + Math.sin(a) * 12.6;
    const gy0 = forestTerrainHeightAt(dx, dz);
    roofDrips.push({
      x: dx,
      z: dz,
      roofY: gy + 32.0,
      groundY: gy0,
      isTree: true,
    });
  }
  for (let i = 0; i < curvedTrunkBases.length && i < 16; i++) {
    const b = curvedTrunkBases[i];
    const dx = b.bx + Math.cos(i * 1.9) * 2.1;
    const dz = b.bz + Math.sin(i * 1.9) * 2.1;
    if (swampDepthAt(dx, dz) > 0.08) continue;
    const gy0 = forestTerrainHeightAt(dx, dz);
    roofDrips.push({
      x: dx,
      z: dz,
      roofY: gy0 + 6.2,
      groundY: gy0,
      isTree: true,
    });
  }

  const weatherFx = createWorldRainAndPuddleEffects({
    parentGroup: group,
    puddles,
    roofDrips,
    flowStreams,
    woodenDecks,
    isMobileGpu: isMobile,
    enableDripDrops: true,
    isDeckRainBlockedAt: isGiantTreeRainBlockedAt,
  });

  // --------------------------------------------------------------------------
  // 11. MODE, INTERACTION, GRAPHICS CONTROLS & UPDATE LOOP
  // --------------------------------------------------------------------------
  let currentNightMix = 0;
  let grassIsWet = false;
  const grassDryCol = new THREE.Color(0x478c43);
  const grassWetCol = new THREE.Color(0x2d642b);
  const grassNightCol = new THREE.Color(0x1b3720);

  const syncGrassColor = () => {
    grassMat.color.copy(grassIsWet ? grassWetCol : grassDryCol).lerp(grassNightCol, currentNightMix * 0.7);
  };

  let oldBeeHealedMovedInside = false;
  const setCabinRecoveryMode = (mode: 'hidden' | 'resting' | 'healed') => {
    if (mode === 'hidden') {
      cabinOldBee.root.visible = false;
      cabinOtto.root.visible = false;
      injuredOldBee.root.visible = !oldBeeHealedMovedInside;
      return;
    }
    oldBeeHealedMovedInside = true;
    injuredOldBee.root.visible = false;
    forestBoy.root.visible = mode === 'healed';
    cabinOtto.root.visible = true;
    cabinOldBee.root.visible = true;

    if (mode === 'resting') {
      // Mile lying comfortably on the wooden bed inside the cabin
      cabinOldBee.root.position.set(treehouseCabinSpot.bedX - 0.18, TREEHOUSE_WORLD_Y + 0.62, treehouseCabinSpot.bedZ);
      cabinOldBee.root.rotation.set(0, Math.PI * 0.5, -Math.PI * 0.48);
      cabinOldBee.bodyGroup.rotation.set(0, 0, 0);
      cabinOldBee.headGroup.rotation.set(0.18, 0, 0);
      cabinOldBee.leftLegPivot.rotation.set(0.05, 0, 0);
      cabinOldBee.rightLegPivot.rotation.set(-0.05, 0, 0);
      cabinOldBee.leftArmPivot.rotation.set(-0.2, 0, -0.1);
      cabinOldBee.rightArmPivot.rotation.set(-0.2, 0, 0.1);

      cabinOtto.root.position.set(treehouseCabinSpot.bedX + 1.25, TREEHOUSE_WORLD_Y, treehouseCabinSpot.bedZ - 0.45);
      cabinOtto.root.rotation.set(0, -Math.PI * 0.45, 0);
    } else {
      // After 3 days: Mile wakes up healed & standing beside Otto inside the cabin!
      cabinOldBee.root.position.set(treehouseCabinSpot.bedX + 0.95, TREEHOUSE_WORLD_Y, treehouseCabinSpot.bedZ + 0.65);
      cabinOldBee.root.rotation.set(0, 0.45, 0);
      cabinOldBee.bodyGroup.rotation.set(0, 0, 0);
      cabinOldBee.headGroup.rotation.set(0, 0, 0);
      cabinOldBee.leftLegPivot.rotation.set(0, 0, 0);
      cabinOldBee.rightLegPivot.rotation.set(0, 0, 0);
      cabinOldBee.leftArmPivot.rotation.set(-0.18, 0, -0.12);
      cabinOldBee.rightArmPivot.rotation.set(-0.18, 0, 0.12);

      cabinOtto.root.position.set(treehouseCabinSpot.bedX + 1.85, TREEHOUSE_WORLD_Y, treehouseCabinSpot.bedZ + 0.25);
      cabinOtto.root.rotation.set(0, -0.35, 0);
    }
  };

  const setCutsceneMode = (mode: 'arrival' | 'gameplay') => {
    const isArrival = mode === 'arrival';
    skyAirship.group.visible = isArrival;
    wreckedAirship.group.visible = !isArrival;
    injuredOldBee.root.visible = !isArrival && !oldBeeHealedMovedInside;
    smokePuffs.forEach((s) => {
      s.mesh.visible = !isArrival;
    });
    if (!isArrival) {
      injuredOldBee.root.position.set(oldBeeX, oldBeeY - 0.16, oldBeeZ);
      injuredOldBee.root.rotation.set(0, -0.65, 0);
      injuredOldBee.leftLegPivot.rotation.set(-1.25, 0, 0);
      injuredOldBee.rightLegPivot.rotation.set(-1.05, 0, 0);
      injuredOldBee.bodyGroup.rotation.set(0.16, 0, 0);
      injuredOldBee.headGroup.rotation.set(0, 0, 0);
      injuredOldBee.leftArmPivot.rotation.set(-0.24, 0, -0.18);
      injuredOldBee.rightArmPivot.rotation.set(-0.34, 0, 0.14);
      injuredOldBee.hammerPivot.visible = false;
      injuredOldBee.canePivot.visible = true;
      injuredOldBee.carryPlankGroup.visible = false;
      injuredOldBee.umbrellaPivot.visible = false;

      forestBoy.root.visible = true;
      forestBoy.root.position.set(lookoutSpot.x, lookoutSpot.y, lookoutSpot.z);
      forestBoy.root.rotation.set(0, 0, 0);
      forestBoy.leftArmPivot.rotation.set(0, 0, 0.06);
      forestBoy.rightArmPivot.rotation.set(0, 0, -0.06);
      forestBoy.leftLegPivot.rotation.set(0, 0, 0);
      forestBoy.rightLegPivot.rotation.set(0, 0, 0);
      forestBoy.leftKneePivot.rotation.set(0, 0, 0);
      forestBoy.rightKneePivot.rotation.set(0, 0, 0);
    }
  };

  setCutsceneMode('gameplay');

  const setNightFactor = (nightMix: number) => {
    currentNightMix = nightMix;
    syncGrassColor();
  };

  const setRainSurfaceWetness = (grassWet: boolean) => {
    grassIsWet = grassWet;
    syncGrassColor();
  };

  const setGraphicsOptions = (opts: WorldGraphicsOptions) => {
    const detail = opts.grassDetail ?? 'high';
    grassMesh.visible = detail !== 'low';
    if (detail === 'medium') grassMesh.count = Math.floor(gi * 0.6);
    else grassMesh.count = gi;
    forestInsects.mesh.visible = detail === 'extra';
    const useTreeTextures = opts.treeTextures ?? opts.highQualityTextures;
    applyTreeTextureQuality(group, textures, useTreeTextures);
    const useHouseTextures = opts.houseTextures ?? opts.highQualityTextures;
    applyHouseTextureQuality(group, textures, useHouseTextures);
  };
  if (initialGraphics) setGraphicsOptions(initialGraphics);

  const findNearestChoppableTree = (x: number, z: number, maxDist = 3.2) => {
    let best: ChoppableForestTree | null = null;
    let bestD = maxDist;
    for (let i = 0; i < choppableTrees.length; i++) {
      const t = choppableTrees[i];
      if (t.chopped) continue;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best ? { id: best.id, x: best.x, z: best.z } : null;
  };

  const shakeChoppableTree = (id: string) => {
    const t = choppableTrees.find((tr) => tr.id === id);
    if (!t || t.chopped) return false;
    t.shakeTimer = 0.45;
    return true;
  };

  const chopChoppableTree = (id: string) => {
    const t = choppableTrees.find((tr) => tr.id === id);
    if (!t || t.chopped) return false;
    t.chopped = true;
    t.group.visible = false;
    t.stump.visible = true;
    t.collider.maxY = t.y + 0.52;
    return true;
  };

  const toggleTreehouseDoor = (id: string) => {
    const door = treehouseDoors.find((d) => d.id === id);
    if (!door) return false;
    door.open = !door.open;
    door.collider.maxY = door.open ? TREEHOUSE_WORLD_Y : TREEHOUSE_WORLD_Y + 2.4;
    return true;
  };

  const strikeCombatTarget = (
    px: number,
    pz: number,
    yaw: number,
    range: number,
    damage: number,
  ): CombatStrikeResult | null => {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    let best: TettiraCreature | null = null;
    let bestDistSq = (range + 0.45) * (range + 0.45);

    for (let i = 0; i < tettiras.length; i++) {
      const tc = tettiras[i];
      if (!tc.alive) continue;
      const dx = tc.x - px;
      const dz = tc.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > bestDistSq) continue;
      const dist = Math.sqrt(distSq) || 0.001;
      const dot = (dx * fx + dz * fz) / dist;
      if (dist <= 1.35 || dot >= 0.08) {
        bestDistSq = distSq;
        best = tc;
      }
    }

    if (!best) return null;

    // Scale 150-dmg Bat (6 dmg -> 2 hits) vs 50-dmg Spear (3 dmg -> 4 hits) cleanly against 12 HP
    const appliedDamage = damage >= 120 ? 6 : 3;
    best.hp = Math.max(0, best.hp - appliedDamage);
    best.hitTimer = 0.38;
    best.aggroed = true;
    const ratio = best.hp / best.maxHp;
    best.rig.hpBarGroup.visible = best.hp > 0 && best.hp < best.maxHp;
    best.rig.hpFillMesh.scale.x = Math.max(0.01, ratio);
    best.rig.hpFillMesh.position.x = -0.39 * (1 - Math.max(0.01, ratio));
    best.rig.hpFillMat.color.setHex(ratio > 0.5 ? 0xf97316 : ratio > 0.25 ? 0xeab308 : 0xef4444);

    // Slight knockback away from player blow
    const kx = best.x - px;
    const kz = best.z - pz;
    const kLen = Math.hypot(kx, kz) || 1;
    best.x += (kx / kLen) * 0.55;
    best.z += (kz / kLen) * 0.55;
    best.y = forestTerrainHeightAt(best.x, best.z);

    let broken = false;
    let rewardShells = 0;
    if (best.hp <= 0) {
      broken = true;
      rewardShells = 3;
      best.alive = false;
      best.aggroed = false;
      best.respawnTimer = 24.0;
      best.rig.root.visible = false;
      best.rig.hpBarGroup.visible = false;
    }

    return {
      hit: true,
      targetName: 'Tettira',
      damage: appliedDamage,
      remainingHp: best.hp,
      maxHp: best.maxHp,
      broken,
      rewardShells,
    };
  };

  const consumeTettiraAttack = () => {
    const hit = pendingTettiraHit;
    pendingTettiraHit = null;
    return hit;
  };

  const checkForestThreatDetection = (px: number, pz: number, py: number) => {
    let discoverKind: 'tettira' | 'villager' | null = null;
    let captureTarget: {
      hutX: number;
      hutY: number;
      hutZ: number;
      villagerIdx: number;
    } | null = null;

    // 1. Check tribal hut & villager capture zone first
    for (let i = 0; i < villagers.length; i++) {
      const v = villagers[i];
      const dHut = Math.hypot(px - v.hutX, pz - v.hutZ);
      const dVil = Math.hypot(px - v.x, pz - v.z);
      if (
        (dHut < 4.5 && Math.abs(py - v.hutY) < 3.2) ||
        (dVil < 2.65 && Math.abs(py - v.y) < 2.8)
      ) {
        captureTarget = {
          hutX: v.hutX,
          hutY: v.hutY,
          hutZ: v.hutZ,
          villagerIdx: i,
        };
        break;
      }
      if (dVil < 18.0 && Math.abs(py - v.y) < 4.5) {
        discoverKind = 'villager';
      }
    }

    // 2. Check Tettira sighting if not already showing villager alert
    if (!discoverKind) {
      for (let i = 0; i < tettiras.length; i++) {
        const tc = tettiras[i];
        if (!tc.alive) continue;
        if (Math.hypot(px - tc.x, pz - tc.z) < 17.5 && Math.abs(py - tc.y) < 4.5) {
          discoverKind = 'tettira';
          break;
        }
      }
    }

    return { discoverKind, captureTarget };
  };

  const update = (
    elapsed: number,
    dt = 0.016,
    playerX = 0,
    playerZ = 82,
    rainMix = 0,
    puddleLevel = 0,
    dripMix = 0,
    lookDirX = 0,
    lookDirZ = -1,
    stormMix = 0,
    _timeOfDay = 23.0,
    playerY?: number,
  ) => {
    oceanUniforms.uTime.value = elapsed;
    grassUniforms.uTime.value = elapsed;
    skyClouds.update(elapsed, dt, stormMix, currentNightMix);
    forestInsects.update(elapsed);
    weatherFx.update(
      elapsed,
      dt,
      rainMix,
      puddleLevel,
      currentNightMix,
      playerX,
      playerZ,
      dripMix,
      lookDirX,
      lookDirZ,
    );

    // Smooth door leaf hinge animation
    for (let i = 0; i < treehouseDoors.length; i++) {
      const dr = treehouseDoors[i];
      const targetRot = dr.open ? dr.openRot : dr.closedRot;
      dr.currRot = THREE.MathUtils.damp(dr.currRot, targetRot, 8.5, dt);
      dr.pivot.rotation.y = dr.currRot;
    }

    // Intense darkness boost for glowing tree mushrooms, ground mushrooms, & fireflies
    const gloomMix = Math.min(1.0, Math.max(0.82, currentNightMix, stormMix * 0.85, rainMix * 0.72));
    const pulse = 0.90 + 0.10 * Math.sin(elapsed * 2.2);

    treeFungiMat.emissiveIntensity = THREE.MathUtils.lerp(1.4, 4.2, gloomMix) * pulse;
    mushCapCyanMat.emissiveIntensity = THREE.MathUtils.lerp(1.8, 4.6, gloomMix) * pulse;
    mushCapVioletMat.emissiveIntensity = THREE.MathUtils.lerp(1.8, 4.4, gloomMix) * pulse;
    glowCyanMat.opacity = THREE.MathUtils.lerp(0.35, 0.85, gloomMix) * pulse;
    glowVioletMat.opacity = THREE.MathUtils.lerp(0.32, 0.82, gloomMix) * pulse;

    // Pooled dynamic PointLights around player casting vivid teal & violet mushroom illumination
    for (let s = 0; s < mushLightPoolCount; s++) {
      bestMushIdx[s] = -1;
      bestMushDist[s] = 1e9;
    }
    for (let i = 0; i < mushClusters.length; i++) {
      const mc = mushClusters[i];
      const dx = mc.x - playerX;
      const dz = mc.z - playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > 2400) continue;
      let maxS = 0;
      for (let s = 1; s < mushLightPoolCount; s++) {
        if (bestMushDist[s] > bestMushDist[maxS]) maxS = s;
      }
      if (dSq < bestMushDist[maxS]) {
        bestMushDist[maxS] = dSq;
        bestMushIdx[maxS] = i;
      }
    }
    const lightGain = THREE.MathUtils.lerp(2.2, 8.2, gloomMix);
    for (let s = 0; s < mushLightPoolCount; s++) {
      const idx = bestMushIdx[s];
      const pl = mushPointLights[s];
      if (idx >= 0) {
        const mc = mushClusters[idx];
        pl.position.set(mc.x, mc.y + 0.75, mc.z);
        pl.color.setHex(mc.tint === 'cyan' ? 0x5eead4 : 0xc084fc);
        pl.intensity = lightGain * (0.86 + 0.14 * Math.sin(elapsed * 2.5 + mc.phase));
      } else {
        pl.intensity = 0;
      }
    }

    // Pooled hut torch PointLights on closest huts
    for (let s = 0; s < hutTorchCount; s++) {
      bestHutIdx[s] = -1;
      bestHutDist[s] = 1e9;
    }
    for (let i = 0; i < hutTorchAnchors.length; i++) {
      const ha = hutTorchAnchors[i];
      const dSq = (ha.x - playerX) ** 2 + (ha.z - playerZ) ** 2;
      if (dSq > 3600) continue;
      let maxS = 0;
      for (let s = 1; s < hutTorchCount; s++) {
        if (bestHutDist[s] > bestHutDist[maxS]) maxS = s;
      }
      if (dSq < bestHutDist[maxS]) {
        bestHutDist[maxS] = dSq;
        bestHutIdx[maxS] = i;
      }
    }
    for (let s = 0; s < hutTorchCount; s++) {
      const idx = bestHutIdx[s];
      const ht = hutTorchLights[s];
      if (idx >= 0) {
        const ha = hutTorchAnchors[idx];
        ht.position.set(ha.x, ha.y, ha.z);
        ht.intensity = 2.2 + Math.sin(elapsed * 5.2 + idx) * 0.22;
      } else {
        ht.intensity = 0;
      }
    }

    // Pooled glowing burrow PointLights on closest Tettira nests
    for (let s = 0; s < nestLightCount; s++) {
      bestNestIdx[s] = -1;
      bestNestDist[s] = 1e9;
    }
    for (let i = 0; i < nestData.length; i++) {
      const nd = nestData[i];
      const dSq = (nd.x - playerX) ** 2 + (nd.z - playerZ) ** 2;
      let maxS = 0;
      for (let s = 1; s < nestLightCount; s++) {
        if (bestNestDist[s] > bestNestDist[maxS]) maxS = s;
      }
      if (dSq < bestNestDist[maxS]) {
        bestNestDist[maxS] = dSq;
        bestNestIdx[maxS] = i;
      }
    }
    for (let s = 0; s < nestLightCount; s++) {
      const idx = bestNestIdx[s];
      const nl = nestEmberLights[s];
      if (idx >= 0) {
        const nd = nestData[idx];
        const sinY = Math.sin(nd.yaw);
        const cosY = Math.cos(nd.yaw);
        nl.position.set(nd.x + sinY * 2.75, nd.y + 1.05, nd.z + cosY * 2.75);
        nl.intensity = 2.9 + Math.sin(elapsed * 4.5 + idx) * 0.45;
      } else {
        nl.intensity = 0;
      }
    }

    // Animate drifting fireflies across trails, swamps, and clearings
    fireflyMat.opacity = THREE.MathUtils.lerp(0.45, 0.98, gloomMix);
    const ffScaleBase = THREE.MathUtils.lerp(0.75, 1.25, gloomMix);
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      const t = elapsed * f.speed + f.phase;
      const blink = 0.55 + 0.45 * Math.sin(elapsed * 3.4 + f.phase * 2.1);
      ffDummy.position.set(
        f.bx + Math.sin(t) * f.rx,
        f.by + Math.sin(t * 1.35 + 0.7) * f.ry,
        f.bz + Math.cos(t * 0.85) * f.rz,
      );
      ffDummy.scale.setScalar(ffScaleBase * blink);
      ffDummy.updateMatrix();
      fireflyInst.setMatrixAt(i, ffDummy.matrix);
    }
    fireflyInst.instanceMatrix.needsUpdate = true;

    // Update Hostile Tettiras (patrol around nests, aggro & chase player, lunge attack, hurt flash & respawn)
    const effectivePlayerY = playerY ?? forestTerrainHeightAt(playerX, playerZ);
    const hpLookYaw = Math.atan2(-lookDirX, -lookDirZ);

    for (let i = 0; i < tettiras.length; i++) {
      const tc = tettiras[i];
      const snap = tettiraActors[i];

      if (!tc.alive) {
        snap.alive = false;
        tc.respawnTimer -= dt;
        if (tc.respawnTimer <= 0) {
          const nest = nestData[tc.nestIndex];
          const [_, offX, offZ] = tettiraSpawns[i];
          const cosY = Math.cos(nest.yaw);
          const sinY = Math.sin(nest.yaw);
          tc.x = nest.x + offX * cosY + offZ * sinY;
          tc.z = nest.z - offX * sinY + offZ * cosY;
          tc.y = forestTerrainHeightAt(tc.x, tc.z);
          tc.yaw = nest.yaw;
          tc.hp = tc.maxHp;
          tc.alive = true;
          tc.aggroed = false;
          tc.hitTimer = 0;
          tc.attackCooldown = 0.8;
          tc.rig.root.position.set(tc.x, tc.y, tc.z);
          tc.rig.root.visible = true;
          tc.rig.hpBarGroup.visible = false;
          tc.rig.hpFillMesh.scale.x = 1;
          tc.rig.hpFillMesh.position.x = 0;
          tc.rig.hpFillMat.color.setHex(0xef4444);
        }
        continue;
      }

      snap.alive = true;
      tc.attackCooldown = Math.max(0, tc.attackCooldown - dt);
      tc.hitTimer = Math.max(0, tc.hitTimer - dt);
      tc.lungeTimer = Math.max(0, tc.lungeTimer - dt);

      const dxP = playerX - tc.x;
      const dzP = playerZ - tc.z;
      const distPlayer = Math.hypot(dxP, dzP);
      const distHomePlayer = Math.hypot(playerX - tc.homeX, playerZ - tc.homeZ);
      const heightDiff = Math.abs(effectivePlayerY - tc.y);

      // Only aggro when player approaches on forest floor (not high up on Giant Treehouse!)
      if (!tc.aggroed && distPlayer < 10.5 && heightDiff < 3.4) {
        tc.aggroed = true;
      } else if (tc.aggroed && (distPlayer > 17.5 || distHomePlayer > 18.5 || heightDiff > 4.6)) {
        tc.aggroed = false;
      }

      let moveSpeed = 0;
      let targetYaw = tc.yaw;
      let goalX = tc.x;
      let goalZ = tc.z;

      if (tc.aggroed) {
        targetYaw = Math.atan2(dxP, dzP);
        if (distPlayer > 1.55) {
          moveSpeed = distPlayer > 4.0 ? 4.35 : 3.55;
          goalX = playerX;
          goalZ = playerZ;
        } else if (tc.attackCooldown <= 0 && heightDiff < 2.2) {
          // Lunge & snap pincers!
          tc.attackCooldown = 1.45;
          tc.lungeTimer = 0.34;
          const pushLen = distPlayer || 1;
          pendingTettiraHit = {
            damage: 8,
            pushX: (dxP / pushLen) * 4.8,
            pushZ: (dzP / pushLen) * 4.8,
          };
        }
      } else {
        // Patrol calmly in front/around its earthen nest
        tc.patrolAngle += tc.patrolDir * dt * 0.42;
        const pRad = 4.6 + (i % 2) * 1.1;
        goalX = tc.homeX + Math.cos(tc.patrolAngle) * pRad;
        goalZ = tc.homeZ + Math.sin(tc.patrolAngle) * pRad;
        const pdx = goalX - tc.x;
        const pdz = goalZ - tc.z;
        if (Math.hypot(pdx, pdz) > 0.25) {
          targetYaw = Math.atan2(pdx, pdz);
          moveSpeed = 1.65;
        }
      }

      // Smooth turn & locomotion while avoiding clipping inside own/other nests
      let dyaw = targetYaw - tc.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      tc.yaw += dyaw * Math.min(1, dt * (tc.aggroed ? 8.5 : 4.2));

      if (moveSpeed > 0.05) {
        const mdx = goalX - tc.x;
        const mdz = goalZ - tc.z;
        const mLen = Math.hypot(mdx, mdz) || 1;
        let nx = tc.x + (mdx / mLen) * moveSpeed * dt;
        let nz = tc.z + (mdz / mLen) * moveSpeed * dt;

        // Keep clear of nest mound body (r = 3.95m)
        const ncx = nx - tc.homeX;
        const ncz = nz - tc.homeZ;
        const nDist = Math.hypot(ncx, ncz);
        if (nDist < 3.95 && nDist > 0.001) {
          nx = tc.homeX + (ncx / nDist) * 3.95;
          nz = tc.homeZ + (ncz / nDist) * 3.95;
        }
        // Keep out of deep swamp water
        if (swampDepthAt(nx, nz) < 0.28) {
          tc.x = nx;
          tc.z = nz;
        }
      }

      tc.y = forestTerrainHeightAt(tc.x, tc.z);
      tc.rig.root.position.set(tc.x, tc.y, tc.z);
      tc.rig.root.rotation.y = tc.yaw;

      snap.x = tc.x;
      snap.y = tc.y;
      snap.z = tc.z;

      // Procedural leg scurry, pincer snapping, antennae & glowing eyes
      const gaitFreq = tc.aggroed ? 15.5 : 7.5;
      const gaitAmp = moveSpeed > 0.1 ? (tc.aggroed ? 0.34 : 0.20) : 0.04;
      for (let l = 0; l < tc.rig.legs.length; l++) {
        const phaseOff = l % 2 === 0 ? 0 : Math.PI;
        const rowOff = Math.floor(l / 2) * 1.1;
        tc.rig.legs[l].rotation.y = Math.sin(elapsed * gaitFreq + phaseOff + rowOff + tc.phase) * gaitAmp;
        tc.rig.legs[l].rotation.x = Math.cos(elapsed * gaitFreq + phaseOff + rowOff + tc.phase) * (gaitAmp * 0.45);
      }

      const lungeSurge = tc.lungeTimer > 0 ? Math.sin((tc.lungeTimer / 0.34) * Math.PI) : 0;
      const snapWave = tc.aggroed
        ? 0.25 + 0.25 * Math.sin(elapsed * 9.0 + tc.phase) + lungeSurge * 0.38
        : 0.08 * Math.sin(elapsed * 3.2 + tc.phase);
      tc.rig.leftClawPivot.rotation.y = 0.22 + snapWave * 0.55;
      tc.rig.rightClawPivot.rotation.y = -0.22 - snapWave * 0.55;
      tc.rig.leftJawPivot.rotation.y = -snapWave * 0.65;
      tc.rig.rightJawPivot.rotation.y = snapWave * 0.65;

      tc.rig.bodyPivot.position.y = 0.42 + Math.abs(Math.sin(elapsed * gaitFreq * 0.5)) * 0.03 + lungeSurge * 0.08;
      tc.rig.bodyPivot.position.z = lungeSurge * 0.26;
      tc.rig.bodyPivot.rotation.z = tc.hitTimer > 0 ? Math.sin(tc.hitTimer * 44) * 0.24 : Math.sin(elapsed * gaitFreq * 0.5) * 0.04;
      tc.rig.headGroup.rotation.y = Math.sin(elapsed * 2.4 + tc.phase) * (tc.aggroed ? 0.06 : 0.18);
      tc.rig.antennaL.rotation.x = Math.sin(elapsed * 4.2 + tc.phase) * 0.14;
      tc.rig.antennaR.rotation.x = Math.cos(elapsed * 4.2 + tc.phase) * 0.14;

      const eyeGlow = tc.hitTimer > 0 ? 4.2 : tc.aggroed ? 3.2 : 1.85;
      tc.rig.eyeMats[0].emissiveIntensity = eyeGlow;
      tc.rig.eyeMats[1].emissiveIntensity = eyeGlow;

      if (tc.rig.hpBarGroup.visible) {
        tc.rig.hpBarGroup.rotation.y = hpLookYaw - tc.yaw;
      }
    }

    // Update Patrolling Tribal Villagers around the 6 Forest Huts
    for (let i = 0; i < villagers.length; i++) {
      const v = villagers[i];
      const vs = villagerActors[i];
      const dxP = playerX - v.x;
      const dzP = playerZ - v.z;
      const dPlayer = Math.hypot(dxP, dzP);
      const dHutPlayer = Math.hypot(playerX - v.hutX, playerZ - v.hutZ);
      const heightDiff = Math.abs(effectivePlayerY - v.y);

      v.chasing = dHutPlayer < 12.5 && dPlayer < 13.5 && heightDiff < 3.6;

      let goalX = v.x;
      let goalZ = v.z;
      let spd = 1.65;
      if (v.chasing) {
        goalX = playerX;
        goalZ = playerZ;
        spd = 4.5;
      } else {
        v.patrolAngle += v.patrolDir * dt * 0.48;
        goalX = v.hutX + Math.cos(v.patrolAngle) * 4.35;
        goalZ = v.hutZ + Math.sin(v.patrolAngle) * 4.35;
      }

      const mdx = goalX - v.x;
      const mdz = goalZ - v.z;
      const mLen = Math.hypot(mdx, mdz);
      if (mLen > 0.15) {
        const targetYaw = Math.atan2(mdx, mdz);
        let dyaw = targetYaw - v.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        v.yaw += dyaw * Math.min(1, dt * 7.5);
        const step = Math.min(mLen, spd * dt);
        const nx = v.x + (mdx / mLen) * step;
        const nz = v.z + (mdz / mLen) * step;
        // Stay clear of hut center radius 3.1m
        const hdx = nx - v.hutX;
        const hdz = nz - v.hutZ;
        const hd = Math.hypot(hdx, hdz);
        if (hd < 3.1 && hd > 0.01) {
          v.x = v.hutX + (hdx / hd) * 3.1;
          v.z = v.hutZ + (hdz / hd) * 3.1;
        } else {
          v.x = nx;
          v.z = nz;
        }
      }

      v.y = forestTerrainHeightAt(v.x, v.z);
      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.yaw;
      vs.x = v.x;
      vs.y = v.y;
      vs.z = v.z;

      const gait = Math.sin(elapsed * (v.chasing ? 11.5 : 5.6) + v.phase);
      v.rig.leftLegPivot.rotation.x = gait * 0.48;
      v.rig.rightLegPivot.rotation.x = -gait * 0.48;
      v.rig.leftArmPivot.rotation.x = -gait * 0.36;
      v.rig.rightArmPivot.rotation.x = v.chasing ? -0.95 + gait * 0.28 : -0.35 + gait * 0.22;
      v.rig.headGroup.rotation.y = Math.sin(elapsed * 1.8 + v.phase) * 0.22;
    }

    // Rising smoke from wrecked ship engine
    if (wreckedAirship.group.visible) {
      for (let i = 0; i < smokePuffs.length; i++) {
        const p = smokePuffs[i];
        const age = (elapsed * 0.24 + p.phase) % 1;
        p.mesh.position.set(
          crashSmokeAnchor.x + Math.sin(elapsed * 0.9 + i) * 0.55 * age,
          crashSmokeAnchor.y + age * 6.5,
          crashSmokeAnchor.z + age * 1.4,
        );
        const sc = 0.7 + age * 2.1;
        p.mesh.scale.setScalar(sc);
      }
    }

    // Injured Old Bee subtle breathing & leg wince
    if (injuredOldBee.root.visible) {
      injuredOldBee.bodyGroup.rotation.x = 0.16 + Math.sin(elapsed * 2.2) * 0.035;
      injuredOldBee.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.14;
    }

    // Choppable tree shake decay
    for (let i = 0; i < choppableTrees.length; i++) {
      const tr = choppableTrees[i];
      if (tr.shakeTimer > 0) {
        tr.shakeTimer = Math.max(0, tr.shakeTimer - dt);
        tr.group.rotation.z = tr.baseRotZ + Math.sin(tr.shakeTimer * 44) * 0.06 * tr.shakeTimer;
      }
    }
  };

  const dispose = () => {
    disposeObjectHierarchy(group, {
      protectedTextures,
      protectedGeometries: sharedGeos,
    });
  };

  return {
    group,
    interactables,
    colliders,
    skyAirship,
    wreckedAirship,
    forestBoy,
    injuredOldBee,
    cabinOldBee,
    cabinOtto,
    treehouseCabinSpot,
    treehouseDressingSpot,
    tettiraActors,
    villagerActors,
    treeStairWaypoints,
    lookoutSpot,
    crashSmokeAnchor,
    oceanUniforms,
    grassMesh,
    groundHeightAt: forestTerrainHeightAt,
    surfaceHeightAt: (x: number, z: number): number => {
      const baseH = forestTerrainHeightAt(x, z);
      const lx = x - gx;
      const lz = z - gz;
      if (
        lx >= deckCenterX - deckW * 0.5 &&
        lx <= deckCenterX + deckW * 0.5 &&
        lz >= deckCenterZ - deckD * 0.5 &&
        lz <= deckCenterZ + deckD * 0.5
      ) {
        return TREEHOUSE_WORLD_Y;
      }
      return baseH;
    },
    surfaceTypeAt: (x: number, z: number): SurfaceType => {
      if (Math.hypot(x - gx, z - gz) < 12) return 'wood';
      if (minTrailDistance(x, z) < 2.2) return 'sand';
      return 'grass';
    },
    isSwampAt: (x: number, z: number) => swampDepthAt(x, z) > 0.16,
    isRainBlockedAt: isGiantTreeRainBlockedAt,
    isWalkable: (x: number, z: number) => {
      const rx = x / 130;
      const rz = (z + 10) / 122;
      return rx * rx + rz * rz <= 0.92;
    },
    strikeCombatTarget,
    consumeTettiraAttack,
    checkForestThreatDetection,
    setCutsceneMode,
    setCabinRecoveryMode,
    setNightFactor,
    setRainSurfaceWetness,
    setGraphicsOptions,
    findNearestChoppableTree,
    shakeChoppableTree,
    chopChoppableTree,
    toggleTreehouseDoor,
    dispose,
    update,
  };
}

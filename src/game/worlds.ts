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
import { createHouseGardenAssets, placeMushroomHouseGarden } from './houseGardens';
import {
  applyHouseTextureQuality,
  applyTreeTextureQuality,
  createBeachGirlModel,
  createBeachTowel,
  createBeeFolkModel,
  createBeeStatue,
  createCaptainMikeModel,
  createCaptainShip,
  createCoastalBush,
  createConcertVenue,
  createCutTreeStumpMesh,
  createFishingBoat,
  createGlassOfficeDoor,
  createHarborPier,
  createMailbox,
  createMushroomBuilding,
  createPalmTree,
  createSeagullModel,
  createSeashellModel,
  createStreetLamp,
  createSwimBuoy,
  createWoodenBench,
  createWoodenBucket,
  createWoodenCrate,
  type BeachGirlRig,
  type CaptainMikeRig,
  type CaptainShipRig,
  type FishingBoatRig,
  type GlassOfficeDoorRig,
  type SeagullRig,
} from './models';
import {
  RESIDENT_DIALOGUES,
  updateBeeNpcs,
  type BeeNpcAgent,
  type BenchSpot,
  type HouseHomeSpot,
  type SailboatSlot,
  type TownActivityWorld,
} from './npcSystem';
import {
  createPlanarRainMirror,
  createPooledStreetLighting,
  createWorldRainAndPuddleEffects,
  type PuddlePlacement,
  type RoofDripAnchor,
  type StreetLightAnchor,
  type WaterFlowPathPoint,
  type WoodenDeckSurface,
} from './weatherSystem';
import {
  disposeObjectHierarchy,
  isMobileDeviceGpu,
  type ProceduralTextureSet,
} from './textures';
import { SHARED_MODEL_TEXTURES } from './models';
import {
  NPC_DENSITY_COUNTS,
  type GrassDetailLevel,
  type InteractablePrompt,
  type NpcDensityLevel,
  type SandDetailLevel,
  type SurfaceType,
  type WorldZone,
} from './types';

export interface WorldGraphicsOptions {
  highQualityTextures: boolean;
  treeTextures?: boolean;
  houseTextures?: boolean;
  grassDetail: GrassDetailLevel;
  sandDetail?: SandDetailLevel;
  terrainTextures: boolean;
  npcDensity: NpcDensityLevel;
}

export interface PlatformBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  mesh?: THREE.Object3D;
  bobAmp?: number;
  bobSpeed?: number;
  bobPhase?: number;
  baseY?: number;
}

export interface WindColumn {
  x: number;
  z: number;
  radius: number;
  maxY: number;
  ringMesh: THREE.Mesh;
}

export interface WorldInteractable {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  consumed: boolean;
  prompt: InteractablePrompt;
  storyTitle: string;
  storyText: string;
  zoneName: WorldZone;
  npcAgent?: BeeNpcAgent;
  benchSpot?: BenchSpot;
  visual?: THREE.Object3D;
  crystal?: THREE.Mesh;
  halo?: THREE.Mesh;
  light?: THREE.PointLight;
  rewardShells?: number;
}

export interface SkyPrologueScene {
  group: THREE.Group;
  clouds: THREE.InstancedMesh;
  cloudData: { x: number; y: number; z: number; sx: number; sy: number; sz: number; speed: number }[];
  lightningLight: THREE.PointLight;
  dispose: () => void;
  update: (elapsed: number, dt: number, stormFactor: number) => void;
}

export interface IslandWorldScene {
  group: THREE.Group;
  door: GlassOfficeDoorRig;
  interactables: WorldInteractable[];
  colliders: WorldCollider[];
  oceanUniforms: { uTime: { value: number } };
  grassMesh: THREE.InstancedMesh;
  motes: THREE.InstancedMesh;
  moteBase: { x: number; y: number; z: number; phase: number }[];
  groundHeightAt: (x: number, z: number) => number;
  surfaceHeightAt: (x: number, z: number) => number;
  surfaceTypeAt: (x: number, z: number) => SurfaceType;
  isWalkable: (x: number, z: number) => boolean;
  setNightFactor: (nightMix: number) => void;
  setHighQualityTextures: (useHigh: boolean) => void;
  setGraphicsOptions: (opts: WorldGraphicsOptions) => void;
  setRainSurfaceWetness: (grassWet: boolean, sandWet: boolean) => void;
  dispose: () => void;
  update: (elapsed: number, stormMix?: number, nightMix?: number) => void;
}

export interface BeachGirlActor {
  rig: BeachGirlRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  phase: number;
  spottedByPlayer: boolean;
  fleeCount: number;
  fleeCooldown: number;
  startleTimer: number;
  targetX: number;
  targetZ: number;
  lookingBack: boolean;
}

export interface QuestBeaconPoolItem {
  group: THREE.Group;
  ring: THREE.Mesh;
  gem: THREE.Mesh;
}

export interface OpenWorldScene {
  group: THREE.Group;
  arrivalDoor: GlassOfficeDoorRig;
  beachGirl: BeachGirlActor;
  captainMike: CaptainMikeRig;
  captainShip: CaptainShipRig;
  captainShipCollider: BoxCollider;
  mikeShoreGull: SeagullRig;
  mooringRopes: [THREE.Mesh, THREE.Mesh];
  questBeacons: QuestBeaconPoolItem[];
  questCompass: THREE.Group;
  questFishBasket: THREE.Group;
  attackingGulls: SeagullRig[];
  attackGullsActive: boolean;
  interactables: WorldInteractable[];
  colliders: WorldCollider[];
  townActivity: TownActivityWorld;
  buildingCenters: { x: number; z: number; radius: number }[];
  boutiqueMirrorUpdate?: (active: boolean) => void;
  boutiqueDressingSpot: { x: number; y: number; z: number; faceYaw: number };
  oceanUniforms: { uTime: { value: number } };
  grassMesh: THREE.InstancedMesh;
  motes: THREE.InstancedMesh;
  moteBase: { x: number; y: number; z: number; phase: number }[];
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
  renderMirrorReflection: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) => void;
  dispose: () => void;
  update: (
    elapsed: number,
    dt?: number,
    playerX?: number,
    playerZ?: number,
    onSeagullStartle?: () => void,
    rainMix?: number,
    puddleLevel?: number,
    dripMix?: number,
    lookDirX?: number,
    lookDirZ?: number,
    stormMix?: number,
  ) => void;
}

export function scaleHorizonSeaUVs(geo: THREE.PlaneGeometry, tileCount = 48): void {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * tileCount, uv.getY(i) * tileCount);
  }
  uv.needsUpdate = true;
}

export interface SkyCloudLayer {
  update: (elapsed: number, dt: number, stormMix?: number, nightMix?: number) => void;
}

let cachedCloudGeo: THREE.BufferGeometry | null = null;

export function getSharedWorldGeometries(): Set<THREE.BufferGeometry> {
  const set = new Set<THREE.BufferGeometry>();
  if (cachedCloudGeo) set.add(cachedCloudGeo);
  return set;
}

function buildProtectedWorldTextures(textures: ProceduralTextureSet): Set<THREE.Texture> {
  const protectedTex = new Set<THREE.Texture>(textures.getSharedTextures());
  SHARED_MODEL_TEXTURES.forEach((tex) => protectedTex.add(tex));
  return protectedTex;
}

function getVolumetricCloudGeometry(): THREE.BufferGeometry {
  if (cachedCloudGeo) return cachedCloudGeo;

  const puffs: [number, number, number, number, number, number][] = [
    // Upper fluffy central & secondary peaks (visible from all 6 directions)
    [0.0, 0.34, 0.0, 0.48, 0.44, 0.46],
    [-0.42, 0.2, 0.05, 0.36, 0.33, 0.34],
    [0.44, 0.18, -0.04, 0.35, 0.32, 0.34],
    [-0.08, 0.24, 0.32, 0.34, 0.3, 0.32],
    [0.08, 0.22, -0.32, 0.33, 0.29, 0.31],
    // Broad lower pillow puffs along left, right, front, and back
    [-0.78, 0.02, 0.06, 0.3, 0.25, 0.28],
    [0.8, 0.01, -0.05, 0.29, 0.24, 0.27],
    [-1.02, -0.08, 0.0, 0.21, 0.17, 0.2],
    [1.04, -0.08, 0.02, 0.2, 0.17, 0.19],
    [-0.45, -0.04, 0.36, 0.3, 0.24, 0.27],
    [0.46, -0.05, 0.34, 0.29, 0.23, 0.26],
    [-0.44, -0.05, -0.34, 0.28, 0.23, 0.26],
    [0.45, -0.04, -0.35, 0.29, 0.24, 0.27],
    [0.0, -0.08, 0.54, 0.26, 0.21, 0.24],
    [0.0, -0.08, -0.52, 0.25, 0.21, 0.24],
    [-0.04, -0.14, 0.0, 0.62, 0.22, 0.42],
  ];

  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < puffs.length; i++) {
    const [px, py, pz, sx, sy, sz] = puffs[i];
    const g = new THREE.SphereGeometry(1, 10, 8);
    g.scale(sx, sy, sz);
    g.translate(px, py, pz);
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());

  // Bake soft sunlit cream-white upper puffs and periwinkle sky-blue underside shading
  const posAttr = merged.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const topCol = new THREE.Color(0xffffff);
  const midCol = new THREE.Color(0xe6f0ff);
  const botCol = new THREE.Color(0x98bfff);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const heightT = THREE.MathUtils.clamp((py + 0.34) / 1.12, 0, 1);
    if (heightT < 0.48) {
      tmpCol.copy(botCol).lerp(midCol, heightT / 0.48);
    } else {
      tmpCol.copy(midCol).lerp(topCol, (heightT - 0.48) / 0.52);
    }
    colArr[i * 3] = tmpCol.r;
    colArr[i * 3 + 1] = tmpCol.g;
    colArr[i * 3 + 2] = tmpCol.b;
  }
  merged.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
  cachedCloudGeo = merged;
  return merged;
}

export function createVolumetricCloudMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    emissive: 0xcbe0ff,
    emissiveIntensity: 0.34,
  });
}

export function addWorldSkyClouds(
  group: THREE.Group,
  _textures: ProceduralTextureSet,
  options: {
    count: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    minY: number;
    maxY: number;
    minScale?: number;
    maxScale?: number;
    centerX?: number;
    centerClearHalf?: number;
    seaBounds?: {
      landMinX: number;
      landMaxX: number;
      landMinZ: number;
      landMaxZ: number;
    };
  },
): SkyCloudLayer {
  const minScale = options.minScale ?? 14;
  const maxScale = options.maxScale ?? 28;
  const centerX = options.centerX ?? (options.minX + options.maxX) * 0.5;
  const centerZ = (options.minZ + options.maxZ) * 0.5;
  const sb = options.seaBounds;

  const isOverLand = (x: number, z: number): boolean => {
    if (!sb) return false;
    return x >= sb.landMinX && x <= sb.landMaxX && z >= sb.landMinZ && z <= sb.landMaxZ;
  };

  // Predefined storm gathering hubs overhead & just off the sea coast so clouds visibly clump together before rain
  const gatherHubs: { x: number; z: number }[] = [
    { x: centerX - 24, z: sb ? sb.landMaxZ + 22 : centerZ + 18 },
    { x: centerX + 26, z: sb ? sb.landMaxZ + 16 : centerZ + 12 },
    { x: centerX, z: sb ? (sb.landMinZ + sb.landMaxZ) * 0.5 : centerZ },
    { x: centerX - 42, z: sb ? sb.landMinZ - 14 : centerZ - 26 },
    { x: centerX + 42, z: sb ? sb.landMinZ - 14 : centerZ - 26 },
  ];

  const cloudGeo = getVolumetricCloudGeometry();
  const cloudMat = createVolumetricCloudMaterial();
  const baseEmissiveColor = new THREE.Color(0xcbe0ff);
  const stormEmissiveColor = new THREE.Color(0x161d2b);
  const clearTint = new THREE.Color(0xffffff);
  const stormTint = new THREE.Color(0x131722);
  const nightClearTint = new THREE.Color(0x3a4868);
  const nightStormTint = new THREE.Color(0x090b12);
  const tmpTint = new THREE.Color();

  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, options.count);
  clouds.frustumCulled = false;
  const cloudData: {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
    dir: -1 | 1;
    speed: number;
    phase: number;
    isSeaCloud: boolean;
    baseShade: number;
    hubX: number;
    hubZ: number;
  }[] = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Tightly pack ~58% of clouds over surrounding sea & coastal ocean (especially front/south sea)
  const seaQuota = sb ? Math.round(options.count * 0.58) : Math.round(options.count * 0.5);

  for (let i = 0; i < options.count; i++) {
    const dir: -1 | 1 = i % 2 === 0 ? -1 : 1;
    let x = 0;
    let z = 0;
    const forceSea = i < seaQuota;

    if (sb && forceSea) {
      const band = i % 5;
      if (band <= 1) {
        // Dense southern / coastal horizon sea bank (highly visible looking out to sea)
        const clusterBaseX = centerX + (band === 0 ? -38 : 34) + (Math.random() - 0.5) * 46;
        x = THREE.MathUtils.clamp(clusterBaseX, options.minX + 10, options.maxX - 10);
        z = THREE.MathUtils.lerp(sb.landMaxZ + 12, options.maxZ - 8, Math.random());
      } else if (band === 2) {
        // Western ocean bank
        x = THREE.MathUtils.lerp(options.minX + 8, sb.landMinX - 14, Math.random());
        z = THREE.MathUtils.lerp(options.minZ + 12, options.maxZ - 12, Math.random());
      } else if (band === 3) {
        // Eastern ocean bank
        x = THREE.MathUtils.lerp(sb.landMaxX + 14, options.maxX - 8, Math.random());
        z = THREE.MathUtils.lerp(options.minZ + 12, options.maxZ - 12, Math.random());
      } else {
        // Far northern sea bank
        x = THREE.MathUtils.lerp(options.minX + 12, options.maxX - 12, Math.random());
        z = THREE.MathUtils.lerp(options.minZ + 8, sb.landMinZ - 14, Math.random());
      }
    } else {
      x = THREE.MathUtils.lerp(options.minX, options.maxX, Math.random());
      z = THREE.MathUtils.lerp(options.minZ, options.maxZ, Math.random());
    }

    const isSeaCloud = sb ? !isOverLand(x, z) : Math.abs(x - centerX) > 45;
    const yBase = THREE.MathUtils.lerp(options.minY, options.maxY, Math.random());
    const y = isSeaCloud ? yBase - 3.0 : yBase;
    const scaleBoost = isSeaCloud ? 1.24 : 1.0;
    const sx = THREE.MathUtils.lerp(minScale, maxScale, Math.random()) * 0.72 * scaleBoost;
    const sy = sx * (0.76 + Math.random() * 0.22);
    const sz = sx * (0.82 + Math.random() * 0.22);
    const ry = Math.random() * Math.PI * 2;
    const speed = 0.7 + Math.random() * 1.1;
    const phase = Math.random() * Math.PI * 2;
    const baseShade = isSeaCloud ? 0.25 + Math.random() * 0.14 : 0.90 + Math.random() * 0.10;

    // Pick nearest storm hub so gathering feels cohesive rather than crossing awkwardly
    let hubX = gatherHubs[0].x;
    let hubZ = gatherHubs[0].z;
    let bestHubD = 1e9;
    for (let h = 0; h < gatherHubs.length; h++) {
      const hd = Math.hypot(x - gatherHubs[h].x, z - gatherHubs[h].z);
      if (hd < bestHubD) {
        bestHubD = hd;
        hubX = gatherHubs[h].x;
        hubZ = gatherHubs[h].z;
      }
    }

    cloudData.push({
      x,
      y,
      z,
      sx,
      sy,
      sz,
      ry,
      dir,
      speed,
      phase,
      isSeaCloud,
      baseShade,
      hubX,
      hubZ,
    });

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);

    if (isSeaCloud) {
      color.setRGB(baseShade * 0.90, baseShade * 0.93, baseShade * 1.02);
    } else {
      color.setRGB(baseShade, baseShade, 1.0);
    }
    clouds.setColorAt(i, color);
  }
  clouds.instanceMatrix.needsUpdate = true;
  if (clouds.instanceColor) clouds.instanceColor.needsUpdate = true;
  clouds.computeBoundingSphere();
  group.add(clouds);

  let lastColorStorm = -1;
  let lastColorNight = -1;

  const update = (elapsed: number, dt: number, stormMix = 0, nightMix = 0) => {
    const sMix = THREE.MathUtils.clamp(stormMix, 0, 1);
    const nMix = THREE.MathUtils.clamp(nightMix, 0, 1);
    const gatherT = THREE.MathUtils.smoothstep(sMix, 0.04, 0.94);

    // Darken cloud material into brooding black/charcoal thunderheads before & during rain
    tmpTint
      .copy(clearTint)
      .lerp(nightClearTint, nMix)
      .lerp(nMix > 0.5 ? nightStormTint : stormTint, sMix * 0.92);
    cloudMat.color.copy(tmpTint);
    cloudMat.emissive.copy(baseEmissiveColor).lerp(stormEmissiveColor, sMix);
    cloudMat.emissiveIntensity = THREE.MathUtils.lerp(
      0.34 * (1 - nMix * 0.78),
      0.015,
      sMix,
    );

    const refreshColors =
      Math.abs(sMix - lastColorStorm) > 0.02 || Math.abs(nMix - lastColorNight) > 0.03;
    if (refreshColors) {
      lastColorStorm = sMix;
      lastColorNight = nMix;
    }

    for (let i = 0; i < cloudData.length; i++) {
      const c = cloudData[i];
      c.x += c.dir * c.speed * (1 + sMix * 1.35) * dt;
      if (c.dir < 0 && c.x < options.minX) c.x = options.maxX;
      if (c.dir > 0 && c.x > options.maxX) c.x = options.minX;

      const drawX = THREE.MathUtils.lerp(c.x, c.hubX + Math.sin(c.phase) * 14.0, gatherT * 0.52);
      const drawZ = THREE.MathUtils.lerp(c.z, c.hubZ + Math.cos(c.phase) * 12.0, gatherT * 0.52);
      const drawY = c.y - gatherT * 4.8 + Math.sin(elapsed * 0.45 + c.phase) * 0.35;
      const scaleMult = 1.0 + gatherT * 0.42;

      dummy.position.set(drawX, drawY, drawZ);
      dummy.rotation.set(0, c.ry, 0);
      dummy.scale.set(c.sx * scaleMult, c.sy * (1.0 + gatherT * 0.25), c.sz * scaleMult);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);

      if (refreshColors && clouds.instanceColor) {
        const seaNow = sb ? !isOverLand(drawX, drawZ) : c.isSeaCloud;
        const clearShade = seaNow ? Math.min(c.baseShade, 0.38) : Math.max(c.baseShade, 0.88);
        const stormShade = seaNow ? 0.065 : 0.11;
        const shade = THREE.MathUtils.lerp(clearShade, stormShade, sMix) * (1 - nMix * 0.26);
        color.setRGB(shade * 0.90, shade * 0.93, shade * (seaNow ? 1.0 : 1.02));
        clouds.setColorAt(i, color);
      }
    }
    clouds.instanceMatrix.needsUpdate = true;
    if (refreshColors && clouds.instanceColor) {
      clouds.instanceColor.needsUpdate = true;
    }
  };

  return { update };
}

function createSculptedMountainPeakGeo(radius: number, height: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const normH = THREE.MathUtils.clamp(py / Math.max(0.01, radius), 0, 1);
    const ang = Math.atan2(pz, px);
    const ridgeA = 1 - Math.abs(Math.sin(ang * 2.5 + seed * 1.3));
    const ridgeB = Math.sin(ang * 4.0 - seed * 0.9) * 0.5 + 0.5;
    const radScale = 0.86 + ridgeA * 0.24 + (1 - normH) * 0.22;
    const hScale = (height / Math.max(0.01, radius)) * (0.76 + ridgeA * 0.28 + ridgeB * 0.14);
    pos.setXYZ(i, px * radScale, Math.max(0, py * hScale), pz * radScale * 0.82);
  }
  geo.computeVertexNormals();
  return geo;
}

export function addDistantHorizonIslands(
  group: THREE.Group,
  centerX: number,
  centerZ: number,
  waterLevel: number,
  specs: readonly { angle: number; dist: number; scale: number; peaks: number; seed: number }[],
  rockTex?: THREE.Texture,
): void {
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex ?? null,
    color: rockTex ? 0x628191 : 0x2c566d,
    roughness: 0.94,
    metalness: 0.02,
  });
  const peakMat = new THREE.MeshStandardMaterial({
    map: rockTex ?? null,
    color: rockTex ? 0x4c6e7f : 0x224a5e,
    roughness: 0.95,
    metalness: 0.02,
  });
  const shoreMat = new THREE.MeshStandardMaterial({
    color: 0x6f8d85,
    roughness: 0.92,
    metalness: 0.0,
  });

  specs.forEach((sp) => {
    const isl = new THREE.Group();
    const ix = centerX + Math.cos(sp.angle) * sp.dist;
    const iz = centerZ + Math.sin(sp.angle) * sp.dist;
    isl.position.set(ix, waterLevel - 0.35, iz);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(18 * sp.scale, 25 * sp.scale, 1.8, 16),
      shoreMat,
    );
    base.position.y = 0.4;
    base.scale.set(1.4, 1, 0.88);
    isl.add(base);

    for (let p = 0; p < sp.peaks; p++) {
      const h = (11 + ((sp.seed * 7 + p * 5) % 12)) * sp.scale;
      const r = (12 + ((sp.seed * 3 + p * 4) % 7)) * sp.scale;
      const peak = new THREE.Mesh(
        createSculptedMountainPeakGeo(r, h, sp.seed + p * 1.7),
        p % 2 === 0 ? rockMat : peakMat,
      );
      const offX = (p - (sp.peaks - 1) * 0.5) * 10.5 * sp.scale;
      const offZ = Math.sin(sp.seed + p * 1.9) * 4.5 * sp.scale;
      peak.position.set(offX, 0.65, offZ);
      peak.rotation.y = sp.seed * 0.7 + p * 1.1;
      isl.add(peak);
    }
    group.add(isl);
  });
}

function addGlassOfficeDoorColliders(
  colliders: WorldCollider[],
  prefix: string,
  cx: number,
  baseY: number,
  cz: number,
): void {
  // Left & right slim aluminum door jambs (z = ±0.68)
  [-0.68, 0.68].forEach((jz, idx) => {
    colliders.push(
      createBoxCollider({
        id: `${prefix}_jamb_${idx}`,
        cx,
        cz: cz + jz,
        halfW: 0.08,
        halfD: 0.06,
        minY: baseY,
        maxY: baseY + 2.48,
        walkableTop: false,
        steppable: false,
        cameraBlocking: false,
      }),
    );
  });

  // Top header lintel
  colliders.push(
    createBoxCollider({
      id: `${prefix}_header`,
      cx,
      cz,
      halfW: 0.08,
      halfD: 0.74,
      minY: baseY + 2.4,
      maxY: baseY + 2.52,
      walkableTop: true,
      steppable: false,
      cameraBlocking: false,
    }),
  );
}

export function createAnimatedWaterMaterial(
  baseColor: number,
  deepColor: number,
  uniforms: { uTime: { value: number } },
  options?: {
    isIslandShore?: boolean;
    isCoastBeach?: boolean;
    isMeadowCoast?: boolean;
    waterLevel?: number;
    waterTex?: THREE.Texture;
  },
): THREE.MeshStandardMaterial {
  const isIslandShore = options?.isIslandShore ?? false;
  const isCoastBeach = options?.isCoastBeach ?? false;
  const isMeadowCoast = options?.isMeadowCoast ?? false;
  const hasShore = isIslandShore || isCoastBeach || isMeadowCoast;
  const waterLevel = options?.waterLevel ?? -0.88;
  const shoreMode = isMeadowCoast ? 2.0 : isCoastBeach ? 1.0 : 0.0;

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.28,
    metalness: 0.14,
    transparent: true,
    opacity: 0.95,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uDeepColor = { value: new THREE.Color(deepColor) };
    shader.uniforms.uHasShore = { value: hasShore ? 1.0 : 0.0 };
    shader.uniforms.uShoreMode = { value: shoreMode };
    shader.uniforms.uWaterLevel = { value: waterLevel };
    shader.uniforms.uWaterTex = { value: options?.waterTex ?? null };
    shader.uniforms.uHasWaterTex = { value: options?.waterTex ? 1.0 : 0.0 };

    const waveFn = `
      uniform float uTime;
      uniform float uHasShore;
      uniform float uShoreMode;
      uniform float uWaterLevel;
      varying float vWaveHeight;
      varying float vRawDepth;
      varying float vShoreCrest;
      varying vec2 vWaterCoord;
      varying vec2 vWorldXZ;

      float calcIslandGroundGLSL(vec2 wz) {
        float dx = (wz.x - 4.0) / 24.0;
        float dz = wz.y / 10.5;
        float distSq = dx * dx + dz * dz;
        float dome = max(0.0, 1.0 - distSq) * 3.1;
        float doorPlateau = exp(-((wz.x - 20.0) * (wz.x - 20.0) + wz.y * wz.y) / 22.0) * 2.1;
        float ripple = sin(wz.x * 0.25) * cos(wz.y * 0.35) * 0.28;
        return dome + doorPlateau + ripple - 1.4;
      }

      float calcCoastGroundGLSL(vec2 wz) {
        float mainWest = smoothstep(-14.2, -4.4, wz.x);
        float hillY = mix(6.8, 1.4, smoothstep(5.5, 25.0, wz.x));

        float westCurve = 1.0 - smoothstep(10.0, 34.0, wz.x);
        float eastCurveN = pow(max(0.0, wz.x - 68.0) / 22.0, 2.0) * 3.8;
        float northLimit = -26.0 + westCurve * 10.2 + eastCurveN + sin(wz.x * 0.14) * 0.35;

        float southLimit = 16.4 - pow(max(0.0, wz.x - 64.0) / 26.0, 2.0) * 4.6 + sin((wz.x - 30.0) * 0.09) * 0.55;
        float eastOffset = max(0.0, abs(wz.y + 4.0) - 4.0) / 18.0;
        float eastLimit = 90.5 - eastOffset * eastOffset * 5.8 + cos(wz.y * 0.16) * 0.35;

        float overN = max(0.0, northLimit - wz.y);
        float overS = max(0.0, wz.y - southLimit);
        float overE = max(0.0, wz.x - eastLimit);
        float overDist = length(vec2(overE, max(overN, overS)));
        float townMask = mainWest * (1.0 - smoothstep(0.0, 7.4, overDist));

        float mWest = smoothstep(-4.5, 1.5, wz.x);
        float mEast = 1.0 - smoothstep(21.8, 25.0, wz.x);
        float mNorth = smoothstep(12.2, 15.2, wz.y);
        float mSouth = 1.0 - smoothstep(27.6, 32.8, wz.y);
        float mMask = mWest * mEast * mNorth * mSouth;

        float landMask = clamp(max(townMask, mMask), 0.0, 1.0);
        return mix(-2.5, max(1.4, hillY * 0.28), landMask);
      }

      float calcMeadowGroundGLSL(vec2 wz) {
        float westM = smoothstep(-106.0, -90.0, wz.x);
        float eastM = 1.0 - smoothstep(90.0, 106.0, wz.x);
        float northM = smoothstep(-142.0, -124.0, wz.y);
        float southWave = sin(wz.x * 0.055) * 1.4;
        float southM = 1.0 - smoothstep(18.5 + southWave, 27.5 + southWave, wz.y);
        float landMask = clamp(westM * eastM * northM * southM, 0.0, 1.0);
        return mix(-2.6, 1.8, landMask);
      }

      vec3 calcOceanWave(vec2 localP, vec2 worldXZ, float t) {
        float terrainY = uShoreMode > 1.5
          ? calcMeadowGroundGLSL(worldXZ)
          : mix(calcIslandGroundGLSL(worldXZ), calcCoastGroundGLSL(worldXZ), uShoreMode);
        float rawDepth = uWaterLevel - terrainY;
        float shoreDamp = mix(1.0, smoothstep(-0.22, 1.35, rawDepth), uHasShore);

        float p1 = pow(sin(localP.x * 0.18 + localP.y * 0.09 + t * 1.28) * 0.5 + 0.5, 1.75) * 0.24 - 0.10;
        float p2 = pow(sin(localP.y * 0.24 - localP.x * 0.13 - t * 1.08) * 0.5 + 0.5, 1.65) * 0.18 - 0.08;
        float c1 = sin(localP.x * 0.56 + localP.y * 0.42 + t * 2.15) * 0.062;
        float c2 = cos(localP.x * 0.84 - localP.y * 0.72 - t * 2.45) * 0.042;
        float openWave = (p1 + p2 + c1 + c2) * shoreDamp;

        float wavePhase = rawDepth * 4.9 + t * 1.95 + sin(worldXZ.x * 0.24 - worldXZ.y * 0.21) * 1.15;
        float shoreCrest = pow(clamp(sin(wavePhase) * 0.5 + 0.5, 0.0, 1.0), 1.9);
        float shoreZone = smoothstep(2.6, 0.15, rawDepth) * smoothstep(-0.48, -0.04, rawDepth);
        float swashLift = uHasShore * shoreCrest * 0.24 * shoreZone;

        return vec3(openWave + swashLift, rawDepth, shoreCrest);
      }
    `;

    shader.vertexShader =
      waveFn +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           float eps = 0.14;
           vec2 wC = (modelMatrix * vec4(position, 1.0)).xz;
           vec2 wX = (modelMatrix * vec4(position + vec3(eps, 0.0, 0.0), 1.0)).xz;
           vec2 wY = (modelMatrix * vec4(position + vec3(0.0, eps, 0.0), 1.0)).xz;
           float hC = calcOceanWave(position.xy, wC, uTime).x;
           float hX = calcOceanWave(position.xy + vec2(eps, 0.0), wX, uTime).x;
           float hY = calcOceanWave(position.xy + vec2(0.0, eps), wY, uTime).x;
           objectNormal = normalize(vec3((hC - hX) / eps, (hC - hY) / eps, 1.0));`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec2 wC2 = (modelMatrix * vec4(position, 1.0)).xz;
           vec3 wRes = calcOceanWave(position.xy, wC2, uTime);
           transformed.z += wRes.x;
           vWaveHeight = wRes.x;
           vRawDepth = wRes.y;
           vShoreCrest = wRes.z;
           vWaterCoord = position.xy;
           vWorldXZ = wC2;`,
        );

    shader.fragmentShader =
      `uniform float uTime;\nuniform vec3 uDeepColor;\nuniform float uHasShore;\nuniform sampler2D uWaterTex;\nuniform float uHasWaterTex;\nvarying float vWaveHeight;\nvarying float vRawDepth;\nvarying float vShoreCrest;\nvarying vec2 vWaterCoord;\nvarying vec2 vWorldXZ;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float dynamicDepth = vRawDepth + vWaveHeight;
         if (uHasShore > 0.5 && dynamicDepth < -0.045) discard;

         float crest = clamp(vWaveHeight * 1.9 + 0.52, 0.0, 1.0);
         float r1 = sin(vWorldXZ.x * 1.9 + vWorldXZ.y * 1.3 + uTime * 2.2);
         float r2 = cos(vWorldXZ.x * 2.5 - vWorldXZ.y * 1.8 - uTime * 1.9);
         float r3 = sin((vWorldXZ.x - vWorldXZ.y) * 3.9 + uTime * 3.1);
         float ripplePattern = (r1 * 0.4 + r2 * 0.4 + r3 * 0.2) * 0.5 + 0.5;
         float shimmer = smoothstep(0.62, 0.96, ripplePattern);

         vec3 texWaterColor = diffuseColor.rgb;
         if (uHasWaterTex > 0.5) {
           vec2 uvA = vWorldXZ * 0.058 + vec2(uTime * 0.015, uTime * 0.009);
           vec2 uvB = vWorldXZ * 0.041 - vec2(uTime * 0.010, -uTime * 0.008);
           vec3 sA = texture2D(uWaterTex, uvA).rgb;
           vec3 sB = texture2D(uWaterTex, uvB).rgb;
           texWaterColor = mix(sA, sB, 0.36);
         }

         if (uHasShore > 0.5) {
           float depthFactor = smoothstep(0.02, 2.35, max(0.0, dynamicDepth));
           vec3 shallowAqua = mix(vec3(0.30, 0.85, 0.88), texWaterColor * 1.16, uHasWaterTex * 0.55);
           vec3 deepWater = uHasWaterTex > 0.5 ? texWaterColor : mix(diffuseColor.rgb, uDeepColor, 0.58 - crest * 0.36);
           vec3 waterTint = mix(shallowAqua, deepWater, depthFactor);

           float lacy = smoothstep(0.30, 0.84, ripplePattern * 0.65 + sin(vWorldXZ.x * 4.2 + vWorldXZ.y * 3.8 - uTime * 2.5) * 0.25 + 0.2);
           float edgeFoam = smoothstep(0.46, 0.02, dynamicDepth) * smoothstep(-0.04, 0.08, dynamicDepth) * (0.45 + 0.55 * lacy);
           float breakFoam = smoothstep(0.62, 0.95, vShoreCrest) * smoothstep(1.95, 0.12, vRawDepth) * lacy * 0.72;
           float foamAmount = clamp(edgeFoam * 0.94 + breakFoam + smoothstep(0.76, 1.0, crest) * 0.16, 0.0, 1.0);

           diffuseColor.rgb = mix(waterTint, vec3(0.93, 0.98, 1.0), foamAmount);
           diffuseColor.rgb += vec3(0.10, 0.18, 0.20) * shimmer * depthFactor;
           diffuseColor.a = mix(0.28, 0.95, smoothstep(-0.03, 0.55, dynamicDepth)) * smoothstep(-0.04, 0.04, dynamicDepth);
           diffuseColor.a = max(diffuseColor.a, edgeFoam * 0.85);
         } else {
           vec3 waterTint = uHasWaterTex > 0.5 ? texWaterColor : mix(uDeepColor, diffuseColor.rgb, crest);
           float foam = smoothstep(0.68, 0.98, crest);
           diffuseColor.rgb = mix(waterTint, vec3(0.56, 0.88, 0.92), shimmer * 0.15 + foam * 0.16);
         }`,
      );
  };

  return mat;
}

export function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  const bladeAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const baseHalfW = 0.045;
  const midHalfW = 0.028;
  const midY = 0.23;
  const topY = 0.44;
  const leanOut = 0.09;

  for (const ang of bladeAngles) {
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    // Blade tangent (width axis) & normal
    const tx = cosA;
    const tz = sinA;
    const nx = -sinA;
    const nz = cosA;

    const pBL = [-tx * baseHalfW, 0, -tz * baseHalfW];
    const pBR = [tx * baseHalfW, 0, tz * baseHalfW];
    const pML = [-tx * midHalfW + nx * leanOut * 0.35, midY, -tz * midHalfW + nz * leanOut * 0.35];
    const pMR = [tx * midHalfW + nx * leanOut * 0.35, midY, tz * midHalfW + nz * leanOut * 0.35];
    const pTip = [nx * leanOut, topY, nz * leanOut];

    const pushTri = (a: number[], b: number[], c: number[]) => {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      normals.push(nx, 0.28, nz, nx, 0.28, nz, nx, 0.28, nz);
    };

    pushTri(pBL, pBR, pMR);
    pushTri(pBL, pMR, pML);
    pushTri(pML, pMR, pTip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createAnimatedGrassMaterial(uniforms: {
  uTime: { value: number };
}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\nvarying float vGrassTip;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float tip = clamp(position.y / 0.44, 0.0, 1.0);
         vGrassTip = tip;
         #ifdef USE_INSTANCING
           vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
           float sway = sin(uTime * 2.15 + instOrigin.x * 0.45 + instOrigin.z * 0.36) * 0.10
                      + cos(uTime * 3.3 + instOrigin.x * 0.85 - instOrigin.z * 0.65) * 0.035;
           transformed.x += sway * tip * tip;
           transformed.z += sway * 0.55 * tip * tip;
         #endif`,
      );
    shader.fragmentShader =
      `varying float vGrassTip;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         diffuseColor.rgb *= mix(0.56, 1.08, vGrassTip);`,
      );
  };

  return mat;
}

export function buildSkyPrologueScene(textures: ProceduralTextureSet): SkyPrologueScene {
  const group = new THREE.Group();

  const cloudCount = 56;
  const cloudGeo = getVolumetricCloudGeometry();
  const cloudMat = createVolumetricCloudMaterial();

  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  clouds.frustumCulled = false;
  const cloudData: SkyPrologueScene['cloudData'] = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const leftEdge = -62;
  const leftInner = -16;
  const rightInner = 16;
  const rightEdge = 62;

  for (let i = 0; i < cloudCount; i++) {
    const isLeft = i % 2 === 0;
    const x = isLeft
      ? THREE.MathUtils.lerp(leftEdge, leftInner, Math.random())
      : THREE.MathUtils.lerp(rightInner, rightEdge, Math.random());
    const isHighSkyCloud = i < 24;
    const y = isHighSkyCloud
      ? 3.2 + Math.random() * 11.5
      : -13 + Math.random() * 16;
    const z = isHighSkyCloud
      ? -30 + Math.random() * 16
      : -24 + Math.random() * 34;
    const sx = (2.6 + Math.random() * 3.4) * 1.45;
    const sy = sx * (0.78 + Math.random() * 0.24);
    const sz = sx * (0.85 + Math.random() * 0.24);
    const speed = isHighSkyCloud ? 1.8 + Math.random() * 2.5 : 3.8 + Math.random() * 5.2;
    cloudData.push({ x, y, z, sx, sy, sz, speed });

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, (i * 0.9) % (Math.PI * 2), 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);

    const shade = 0.9 + Math.random() * 0.1;
    color.setRGB(shade, shade * 0.99, 1.0);
    clouds.setColorAt(i, color);
  }
  clouds.instanceMatrix.needsUpdate = true;
  if (clouds.instanceColor) clouds.instanceColor.needsUpdate = true;
  clouds.computeBoundingSphere();
  group.add(clouds);

  const lightningLight = new THREE.PointLight(0xc4b5fd, 0, 80, 1.2);
  lightningLight.position.set(-10, 14, -6);
  group.add(lightningLight);

  const update = (elapsed: number, dt: number, stormFactor: number) => {
    const speedMult = 1 + stormFactor * 2.8;
    for (let i = 0; i < cloudCount; i++) {
      const c = cloudData[i];
      if (c.x < 0) {
        c.x -= c.speed * speedMult * dt;
        if (c.x < leftEdge) c.x = leftInner;
      } else {
        c.x += c.speed * speedMult * dt;
        if (c.x > rightEdge) c.x = rightInner;
      }
      dummy.position.set(c.x, c.y + Math.sin(elapsed * 0.8 + i) * 0.25, c.z);
      dummy.rotation.set(0, (i * 0.9) % (Math.PI * 2), 0);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    disposeObjectHierarchy(group, {
      protectedTextures: buildProtectedWorldTextures(textures),
      protectedGeometries: getSharedWorldGeometries(),
    });
  };

  return { group, clouds, cloudData, lightningLight, dispose, update };
}

export interface FlutteringInsectsLayer {
  mesh: THREE.InstancedMesh;
  update: (elapsed: number) => void;
}

export function createFlutteringInsects(
  spots: { x: number; y: number; z: number; phase: number }[],
): FlutteringInsectsLayer {
  const count = Math.max(1, spots.length);
  // Stylized butterfly / winged bug geometry (body bar + angled forewings)
  const wingL = new THREE.PlaneGeometry(0.11, 0.085);
  wingL.rotateX(-Math.PI * 0.42);
  wingL.rotateZ(0.28);
  wingL.translate(-0.055, 0.015, 0);

  const wingR = new THREE.PlaneGeometry(0.11, 0.085);
  wingR.rotateX(-Math.PI * 0.42);
  wingR.rotateZ(-0.28);
  wingR.translate(0.055, 0.015, 0);

  const geo = mergeGeometries([wingL, wingR], false);
  wingL.dispose();
  wingR.dispose();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x3b2f10,
    emissiveIntensity: 0.25,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.visible = false;

  const palette = [0xfef08a, 0xfb923c, 0x38bdf8, 0xf472b6, 0x6ee7b7, 0xe879f9];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.phase, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[i % palette.length]);
    mesh.setColorAt(i, col);
  }
  mesh.count = spots.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();

  const update = (elapsed: number) => {
    if (!mesh.visible) return;
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const t = elapsed * 1.9 + s.phase;
      const fx = s.x + Math.cos(t * 0.85) * 0.85;
      const fz = s.z + Math.sin(t * 1.05) * 0.85;
      const fy = s.y + Math.sin(t * 2.4) * 0.24;
      const flap = Math.sin(elapsed * 16.0 + s.phase * 3.0);
      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(Math.sin(t) * 0.16, t + Math.PI * 0.5, flap * 0.35);
      dummy.scale.set(1.0 - Math.abs(flap) * 0.28, 1.0, 1.0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  return { mesh, update };
}

// Island terrain formula
export function islandHeight(x: number, z: number): number {
  const dx = (x - 4) / 24;
  const dz = z / 10.5;
  const distSq = dx * dx + dz * dz;
  const dome = Math.max(0, 1 - distSq) * 3.1;
  // Plateau near the Mysterious Door at x = 20
  const doorPlateau = Math.exp(-((x - 20) * (x - 20) + z * z) / 22) * 2.1;
  // Gentle dunes
  const ripple = Math.sin(x * 0.25) * Math.cos(z * 0.35) * 0.28;
  return dome + doorPlateau + ripple - 1.4;
}

export function islandGrassRatio(x: number, z: number): number {
  const vy = islandHeight(x, z);
  const elevFactor = THREE.MathUtils.smoothstep(vy, 0.98, 1.36);
  const beachFactor = THREE.MathUtils.smoothstep(x, -4.6, -1.2);
  const rockFactor = THREE.MathUtils.smoothstep(vy, 2.08, 2.55);
  return elevFactor * beachFactor * (1 - rockFactor * 0.72);
}

export function buildIslandWorld(textures: ProceduralTextureSet): IslandWorldScene {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const oceanUniforms = { uTime: { value: 0 } };

  // Outer Horizon Sea Plane extending to the far horizon + distant island silhouettes
  const horizonGeo = new THREE.PlaneGeometry(1800, 1800, 1, 1);
  scaleHorizonSeaUVs(horizonGeo, 64);
  const horizonSeaMat = new THREE.MeshStandardMaterial({
    map: textures.waterSurface,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.12,
  });
  const horizonSea = new THREE.Mesh(horizonGeo, horizonSeaMat);
  horizonSea.rotation.x = -Math.PI / 2;
  horizonSea.position.set(4, -1.03, 0);
  group.add(horizonSea);

  addDistantHorizonIslands(group, 4, 0, -0.88, [
    { angle: 0.35, dist: 190, scale: 1.35, peaks: 3, seed: 1 },
    { angle: 1.15, dist: 215, scale: 1.6, peaks: 4, seed: 2 },
    { angle: 2.05, dist: 185, scale: 1.25, peaks: 3, seed: 3 },
    { angle: 2.85, dist: 230, scale: 1.75, peaks: 4, seed: 4 },
    { angle: -0.55, dist: 205, scale: 1.4, peaks: 3, seed: 5 },
    { angle: -1.65, dist: 225, scale: 1.55, peaks: 3, seed: 6 },
    { angle: -2.65, dist: 195, scale: 1.3, peaks: 2, seed: 7 },
  ], textures.rockSurface);

  const islandClouds = addWorldSkyClouds(group, textures, {
    count: 30,
    minX: -195,
    maxX: 205,
    minZ: -160,
    maxZ: 140,
    minY: 24,
    maxY: 44,
    minScale: 16,
    maxScale: 28,
    centerX: 4,
    seaBounds: { landMinX: -28, landMaxX: 35, landMinZ: -20, landMaxZ: 20 },
  });

  // Ocean & Sky-Mist Sea around the small island with shore-breaking surf
  const oceanGeo = new THREE.PlaneGeometry(460, 460, 104, 104);
  const oceanMat = createAnimatedWaterMaterial(0x1cb5cc, 0x0b3554, oceanUniforms, {
    isIslandShore: true,
    waterLevel: -0.88,
    waterTex: textures.waterSurface,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(4, -0.88, 0);
  ocean.receiveShadow = true;
  group.add(ocean);

  // Swim Limit Buoys around Ufak Ada (minX: -26, maxX: 33, minZ: -18, maxZ: 18)
  const islandBuoys: { mesh: THREE.Group; phase: number }[] = [];
  const islandBuoyCoords: [number, number][] = [
    [-25.5, -10], [-25.5, 0], [-25.5, 10],
    [32.5, -10], [32.5, 0], [32.5, 10],
    [-16, -17.8], [-2, -17.8], [12, -17.8], [24, -17.8],
    [-16, 17.8], [-2, 17.8], [12, 17.8], [24, 17.8],
  ];
  islandBuoyCoords.forEach(([bx, bz], bIdx) => {
    const buoy = createSwimBuoy();
    buoy.position.set(bx, -0.88, bz);
    group.add(buoy);
    islandBuoys.push({ mesh: buoy, phase: bIdx * 0.7 });
  });

  // Island terrain mesh (fine subdivisions for smooth sand-to-grass contour)
  const islandGeo = new THREE.PlaneGeometry(58, 28, 116, 56);
  islandGeo.rotateX(-Math.PI / 2);
  const pos = islandGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const grassMixAttr = new Float32Array(pos.count);
  const sandTint = new THREE.Color(0xfff6e6);
  const grassTint = new THREE.Color(0xe6ffe0);
  const rockTint = new THREE.Color(0x8c9aa8);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i) + 4;
    const vz = pos.getZ(i);
    const vy = islandHeight(vx, vz);
    pos.setXYZ(i, vx, vy, vz);

    const gMix = islandGrassRatio(vx, vz);
    const rockMix = THREE.MathUtils.smoothstep(vy, 2.08, 2.55);
    grassMixAttr[i] = gMix;

    tmpColor.copy(sandTint).lerp(grassTint, gMix).lerp(rockTint, rockMix * 0.85);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  islandGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  islandGeo.setAttribute('aGrassMix', new THREE.BufferAttribute(grassMixAttr, 1));
  islandGeo.computeVertexNormals();

  let islandGrassDetail: GrassDetailLevel = 'high';
  let islandSandDetail: SandDetailLevel = 'high';
  let islandGrassWet = false;
  let islandSandWet = false;
  let islandUseGrassTex = true;
  let islandUseTerrainTex = true;
  let islandShaderRef: { uniforms: Record<string, { value: unknown }> } | null = null;
  const resolveIslandSandTex = () => {
    if (islandSandWet) {
      if (islandSandDetail === 'ultra') return textures.wetSandByLevel.ultra;
      if (islandSandDetail === 'medium' || islandSandDetail === 'high') {
        return textures.wetSandByLevel.mediumHigh;
      }
    }
    return textures.sandShoreByLevel[islandSandDetail];
  };
  const resolveIslandGrassTex = () => {
    if (islandGrassWet) {
      if (islandGrassDetail === 'extra') return textures.wetGrassByLevel.ultra;
      if (islandGrassDetail === 'medium' || islandGrassDetail === 'high') {
        return textures.wetGrassByLevel.mediumHigh;
      }
    }
    return textures.terrainGrassByLevel[islandGrassDetail];
  };
  const islandMat = new THREE.MeshStandardMaterial({
    map: resolveIslandSandTex(),
    bumpMap: textures.sandBump,
    bumpScale: 0.045,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  islandMat.onBeforeCompile = (shader) => {
    islandShaderRef = shader;
    shader.uniforms.uGrassMap = {
      value: resolveIslandGrassTex(),
    };
    shader.uniforms.uUseGrassTex = { value: islandUseGrassTex ? 1.0 : 0.0 };
    shader.uniforms.uUseTerrainTex = { value: islandUseTerrainTex ? 1.0 : 0.0 };
    shader.vertexShader =
      `attribute float aGrassMix;\nvarying float vGrassMix;\nvarying vec2 vIslandXZ;\nvarying float vIslandY;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vGrassMix = aGrassMix;
         vIslandXZ = (modelMatrix * vec4(position, 1.0)).xz;
         vIslandY = (modelMatrix * vec4(position, 1.0)).y;`,
      );
    shader.fragmentShader =
      `uniform sampler2D uGrassMap;\nuniform float uUseGrassTex;\nuniform float uUseTerrainTex;\nvarying float vGrassMix;\nvarying vec2 vIslandXZ;\nvarying float vIslandY;\n` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
             vec4 sandTex = mix( vec4(1.0), texture2D( map, vMapUv ), uUseTerrainTex );
             vec4 grassTex = mix( vec4(1.0), texture2D( uGrassMap, vIslandXZ * vec2(0.11, 0.21) ), uUseGrassTex );
             diffuseColor *= mix( sandTex, grassTex, vGrassMix );
           #endif`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float wetBand = smoothstep(-0.56, -0.96, vIslandY) * (1.0 - vGrassMix);
           diffuseColor.rgb *= mix(1.0, 0.72, wetBand);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float wetRoughBand = smoothstep(-0.56, -0.96, vIslandY) * (1.0 - vGrassMix);
           roughnessFactor = mix(roughnessFactor, 0.26, wetRoughBand);`,
        );
  };

  const islandMesh = new THREE.Mesh(islandGeo, islandMat);
  islandMesh.receiveShadow = true;
  islandMesh.castShadow = true;
  group.add(islandMesh);

  // Natural perimeter rocks & cliff outcrops
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    bumpMap: textures.rockSurface,
    bumpScale: 0.08,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rockPositions: [number, number, number][] = [
    [-16.5, -2.5, 1.5],
    [-15, 3.8, 1.3],
    [-9, -6.8, 1.2],
    [2, -8.0, 1.6],
    [13, -7.2, 1.5],
    [23.5, -4.5, 1.9],
    [25, 1.5, 2.2],
    [23, 5.5, 1.7],
    [10, 7.8, 1.4],
    [-4, 7.2, 1.2],
  ];
  const rocksInst = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
  const dummy = new THREE.Object3D();
  rockPositions.forEach(([rx, rz, rs], idx) => {
    const ry = islandHeight(rx, rz);
    dummy.position.set(rx, ry - 0.15, rz);
    dummy.rotation.set(idx * 0.7, idx * 1.1, 0);
    dummy.scale.set(rs * 1.3, rs * 0.9, rs);
    dummy.updateMatrix();
    rocksInst.setMatrixAt(idx, dummy.matrix);

    colliders.push(
      createCylinderCollider({
        id: `island_rock_${idx}`,
        cx: rx,
        cz: rz,
        radius: rs * 1.0,
        minY: ry - 0.15 - rs * 0.9,
        maxY: ry - 0.15 + rs * 0.72,
        walkableTop: true,
        steppable: false,
        cameraBlocking: true,
      }),
    );
  });
  rocksInst.instanceMatrix.needsUpdate = true;
  rocksInst.castShadow = true;
  rocksInst.receiveShadow = true;
  rocksInst.computeBoundingSphere();
  group.add(rocksInst);

  // Coastal shrubs & flowering bushes on the island (no pine trees)
  const bushCoords: [number, number, number, number][] = [
    [-8, -4.2, 1.1, 0x3b8a57],
    [-1, -5.3, 1.3, 0x459a62],
    [7, -5.0, 1.2, 0x3b8a57],
    [14, -4.6, 1.35, 0x2f7649],
    [12, 4.8, 1.15, 0x459a62],
    [-3, 5.1, 1.05, 0x3b8a57],
    [22.5, -3.2, 1.2, 0x2f7649],
    [22.5, 3.4, 1.15, 0x3b8a57],
  ];
  bushCoords.forEach(([tx, tz, sc, tint], idx) => {
    const bush = createCoastalBush(sc, tint, idx % 2 === 0, textures.bushFoliage);
    const bushY = islandHeight(tx, tz) - 0.08;
    bush.position.set(tx, bushY, tz);
    bush.rotation.y = idx * 1.1;
    group.add(bush);

    colliders.push(
      createCylinderCollider({
        id: `island_bush_${idx}`,
        cx: tx,
        cz: tz,
        radius: 0.68 * sc,
        minY: bushY,
        maxY: bushY + 0.85 * sc,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Slim Glass Office Door at Eastern Cliff (x = 20, z = 0) — starts hidden until Valatine approaches!
  const door = createGlassOfficeDoor();
  const doorY = islandHeight(20, 0);
  door.root.position.set(20, doorY - 0.04, 0);
  door.root.visible = false;
  group.add(door.root);
  addGlassOfficeDoorColliders(colliders, 'island_door', 20, doorY - 0.04, 0);

  const interactables: WorldInteractable[] = [
    {
      id: 'island_door',
      x: 19.4,
      y: doorY,
      z: 0,
      radius: 2.8,
      consumed: false,
      prompt: {
        id: 'island_door',
        label: 'Cam Ofis Kapısını Aç',
        sublabel: 'Öte yakaya açılan geçit',
        kind: 'door',
      },
      storyTitle: 'Cam Ofis Kapısı',
      storyText: 'Bu ıssız adada aniden beliren ince cam kapının ardında bir sahil kasabası uzanıyor.',
      zoneName: 'Ufak Ada',
    },
  ];

  // Floating glowing fireflies / sky motes (InstancedMesh)
  const moteCount = 48;
  const moteGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motes.frustumCulled = false;
  const moteBase: IslandWorldScene['moteBase'] = [];
  for (let i = 0; i < moteCount; i++) {
    const mx = -14 + Math.random() * 38;
    const mz = (Math.random() - 0.5) * 14;
    const my = islandHeight(mx, mz) + 0.6 + Math.random() * 2.5;
    moteBase.push({ x: mx, y: my, z: mz, phase: Math.random() * Math.PI * 2 });
    dummy.position.set(mx, my, mz);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    motes.setMatrixAt(i, dummy.matrix);
  }
  motes.instanceMatrix.needsUpdate = true;
  motes.computeBoundingSphere();
  group.add(motes);

  // Medium-density swaying grass tufts strictly in green meadow zones (scaled capacity for Extra flora)
  const islandGrassCount = 920;
  const islandGrassGeo = createGrassTuftGeometry();
  const islandGrassMat = createAnimatedGrassMaterial(oceanUniforms);
  const grassMesh = new THREE.InstancedMesh(islandGrassGeo, islandGrassMat, islandGrassCount);
  grassMesh.receiveShadow = true;
  grassMesh.castShadow = false;
  const gCol = new THREE.Color();
  let placedIslandGrass = 0;
  let islandAttempts = 0;
  while (placedIslandGrass < islandGrassCount && islandAttempts < 10000) {
    islandAttempts++;
    const gx = -2.2 + Math.random() * 24.5;
    const gz = (Math.random() - 0.5) * 14;
    const gy = islandHeight(gx, gz);
    const grassWeight = islandGrassRatio(gx, gz);
    if (grassWeight < 0.78 || gy > 2.08) continue;
    // Keep clear of Mysterious Door plinth, monolith, boat wreck, and rocks
    if (Math.abs(gx - 20) < 2.4 && Math.abs(gz) < 2.9) continue;
    if (Math.hypot(gx - 13.5, gz - 1.6) < 0.85) continue;
    if (Math.hypot(gx - 5.5, gz + 1.8) < 1.0) continue;

    dummy.position.set(gx, gy - 0.03, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const s = 0.78 + Math.random() * 0.55;
    dummy.scale.set(s, s * (0.85 + Math.random() * 0.4), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placedIslandGrass, dummy.matrix);
    gCol.setHSL(0.39 + (Math.random() - 0.5) * 0.045, 0.52, 0.36 + Math.random() * 0.14);
    grassMesh.setColorAt(placedIslandGrass, gCol);
    placedIslandGrass++;
  }
  const islandStandardGrass = Math.min(460, placedIslandGrass);
  grassMesh.count = islandStandardGrass;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // Extra wildflowers & fluttering insects for 'extra' flora mode
  const islandExtraFlowers = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.085, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }),
    90,
  );
  const islandInsectSpots: { x: number; y: number; z: number; phase: number }[] = [];
  const flPal = [0xfef08a, 0xfb7185, 0x67e8f9, 0xf9a8d4];
  let flCount = 0;
  for (let i = 0; i < 400 && flCount < 90; i++) {
    const fx = -1.5 + Math.random() * 23;
    const fz = (Math.random() - 0.5) * 13;
    if (islandGrassRatio(fx, fz) < 0.8) continue;
    const fy = islandHeight(fx, fz);
    if (fy > 2.05) continue;
    dummy.position.set(fx, fy + 0.18, fz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(1, 0.65, 1);
    dummy.updateMatrix();
    islandExtraFlowers.setMatrixAt(flCount, dummy.matrix);
    gCol.setHex(flPal[flCount % flPal.length]);
    islandExtraFlowers.setColorAt(flCount, gCol);
    if (flCount < 18) {
      islandInsectSpots.push({ x: fx, y: fy + 0.55 + Math.random() * 0.45, z: fz, phase: flCount * 1.1 });
    }
    flCount++;
  }
  islandExtraFlowers.count = flCount;
  islandExtraFlowers.instanceMatrix.needsUpdate = true;
  if (islandExtraFlowers.instanceColor) islandExtraFlowers.instanceColor.needsUpdate = true;
  islandExtraFlowers.computeBoundingSphere();
  islandExtraFlowers.visible = false;
  group.add(islandExtraFlowers);

  const islandInsects = createFlutteringInsects(islandInsectSpots);
  group.add(islandInsects.mesh);

  const syncIslandSurfaceTextures = () => {
    const nextSand = resolveIslandSandTex();
    if (islandMat.map !== nextSand) {
      islandMat.map = nextSand;
      islandMat.needsUpdate = true;
    }
    const nextGrass = resolveIslandGrassTex();
    if (islandShaderRef?.uniforms.uGrassMap) {
      islandShaderRef.uniforms.uGrassMap.value = nextGrass;
    }
  };
  const setHighQualityTextures = (useHigh: boolean) => {
    islandSandDetail = useHigh ? 'ultra' : 'high';
    syncIslandSurfaceTextures();
  };
  const setRainSurfaceWetness = (grassWet: boolean, sandWet: boolean) => {
    if (islandGrassWet === grassWet && islandSandWet === sandWet) return;
    islandGrassWet = grassWet;
    islandSandWet = sandWet;
    syncIslandSurfaceTextures();
  };

  const setGraphicsOptions = (opts: WorldGraphicsOptions) => {
    islandGrassDetail = opts.grassDetail;
    islandSandDetail =
      opts.sandDetail ?? (opts.grassDetail === 'extra' ? 'ultra' : opts.grassDetail);
    islandUseGrassTex = true;
    islandUseTerrainTex = opts.terrainTextures;
    syncIslandSurfaceTextures();
    if (islandShaderRef?.uniforms.uUseGrassTex) {
      islandShaderRef.uniforms.uUseGrassTex.value = 1.0;
    }
    if (islandShaderRef?.uniforms.uUseTerrainTex) {
      islandShaderRef.uniforms.uUseTerrainTex.value = islandUseTerrainTex ? 1.0 : 0.0;
    }
    const nextBump = opts.terrainTextures ? textures.sandBump : null;
    if (islandMat.bumpMap !== nextBump) {
      islandMat.bumpMap = nextBump;
      islandMat.needsUpdate = true;
    }
    const nextRockTex = opts.terrainTextures ? textures.rockSurface : null;
    if (rockMat.map !== nextRockTex) {
      rockMat.map = nextRockTex;
      rockMat.bumpMap = nextRockTex;
      rockMat.color.setHex(opts.terrainTextures ? 0xffffff : 0x7a828f);
      rockMat.needsUpdate = true;
    }

    if (opts.grassDetail === 'low') {
      grassMesh.visible = false;
      islandExtraFlowers.visible = false;
      islandInsects.mesh.visible = false;
    } else if (opts.grassDetail === 'medium') {
      grassMesh.visible = true;
      grassMesh.count = Math.min(placedIslandGrass, 260);
      islandExtraFlowers.visible = true;
      islandExtraFlowers.count = Math.min(flCount, 18);
      islandInsects.mesh.visible = false;
    } else if (opts.grassDetail === 'high') {
      grassMesh.visible = true;
      grassMesh.count = islandStandardGrass;
      islandExtraFlowers.visible = true;
      islandExtraFlowers.count = Math.min(flCount, 65);
      islandInsects.mesh.visible = false;
    } else {
      grassMesh.visible = true;
      grassMesh.count = placedIslandGrass;
      islandExtraFlowers.visible = true;
      islandExtraFlowers.count = flCount;
      islandInsects.mesh.visible = true;
    }
  };

  const groundHeightAt = (x: number, z: number): number => {
    return islandHeight(x, z);
  };

  const surfaceHeightAt = (x: number, z: number): number => {
    return islandHeight(x, z);
  };

  const surfaceTypeAt = (x: number, z: number): SurfaceType => {
    return islandGrassRatio(x, z) < 0.42 ? 'sand' : 'grass';
  };

  const isWalkable = (x: number, z: number): boolean => {
    return x >= -26 && x <= 33 && Math.abs(z) <= 18;
  };

  let islandNightFactor = 0;
  const setNightFactor = (nightMix: number) => {
    islandNightFactor = THREE.MathUtils.clamp(nightMix, 0, 1);
  };

  const update = (elapsed: number, stormMix = 0, nightMix = islandNightFactor) => {
    oceanUniforms.uTime.value = elapsed;
    islandClouds.update(elapsed, 0.016, stormMix, nightMix);
    islandInsects.update(elapsed);
    door.portalLight.intensity =
      (1.2 + islandNightFactor * 1.1) + Math.sin(elapsed * 2.2) * 0.25;

    for (let i = 0; i < islandBuoys.length; i++) {
      const b = islandBuoys[i];
      b.mesh.position.y = -0.88 + Math.sin(elapsed * 1.9 + b.phase) * 0.08;
      b.mesh.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.12;
      b.mesh.rotation.x = Math.cos(elapsed * 1.2 + b.phase) * 0.09;
    }

    for (let i = 0; i < moteCount; i++) {
      const m = moteBase[i];
      dummy.position.set(
        m.x + Math.sin(elapsed * 0.8 + m.phase) * 0.4,
        m.y + Math.sin(elapsed * 1.4 + m.phase) * 0.35,
        m.z + Math.cos(elapsed * 0.7 + m.phase) * 0.4,
      );
      dummy.scale.setScalar(
        (0.75 + islandNightFactor * 0.35) + Math.sin(elapsed * 2.5 + m.phase) * 0.3,
      );
      dummy.updateMatrix();
      motes.setMatrixAt(i, dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    disposeObjectHierarchy(group, {
      protectedTextures: buildProtectedWorldTextures(textures),
      protectedGeometries: getSharedWorldGeometries(),
    });
  };

  return {
    group,
    door,
    interactables,
    colliders,
    oceanUniforms,
    grassMesh,
    motes,
    moteBase,
    groundHeightAt,
    surfaceHeightAt,
    surfaceTypeAt,
    isWalkable,
    setNightFactor,
    setHighQualityTextures,
    setGraphicsOptions,
    setRainSurfaceWetness,
    dispose,
    update,
  };
}

// Winding S-curve stair centerline descending smoothly with zero-slope ends from hilltop (x=5.5,z=0) to town road (x=25.0,z=0)
export function openWorldStairCenterZ(x: number): number {
  const t = THREE.MathUtils.clamp((x - 5.5) / 19.5, 0, 1);
  const s = t * t * (3 - 2 * t);
  return Math.sin(s * Math.PI * 2) * 5.0;
}

// Left-of-Beach Mountainous Promontory mask (x: -4..25, z: 12..32)
export function openWorldMountainMask(x: number, z: number): number {
  const xIn = THREE.MathUtils.smoothstep(x, -4.5, 1.5);
  const xOut = 1 - THREE.MathUtils.smoothstep(x, 21.8, 25.0);
  const zIn = THREE.MathUtils.smoothstep(z, 12.2, 15.2);
  const zOut = 1 - THREE.MathUtils.smoothstep(z, 27.6, 32.8);
  return xIn * xOut * zIn * zOut;
}

// High Hilltop -> Winding Wooden Stairs -> Curved Sandy Coastal Peninsula + Left-Side Terraced Mountain
export function openWorldTerrainHeight(x: number, z: number): number {
  let y = 1.4;

  // Continuous curved northern & coastal peninsula boundary (no sharp square sand slabs, full sand under every house/concert/palm)
  const westCurve = 1 - THREE.MathUtils.smoothstep(x, 10.0, 34.0);
  const eastCurveN = Math.pow(Math.max(0, x - 68.0) / 22.0, 2) * 3.8;
  const northLimit =
    -26.0 +
    westCurve * 10.2 +
    eastCurveN +
    Math.sin(x * 0.14) * 0.35;
  const southLimit =
    16.4 -
    Math.pow(Math.max(0, x - 64.0) / 26.0, 2) * 4.6 +
    Math.sin((x - 30.0) * 0.09) * 0.55;
  const eastLimit =
    90.5 -
    Math.pow(Math.max(0, Math.abs(z + 4.0) - 4.0) / 18.0, 2) * 5.8 +
    Math.cos(z * 0.16) * 0.35;

  // Natural rolling ridge relief outside arrival door clearing
  const doorClear =
    1 -
    THREE.MathUtils.smoothstep(Math.hypot((x - 1.5) / 5.5, z / 5.2), 0.72, 1.18);
  const hillRidge =
    (Math.sin(x * 0.34 + z * 0.27) * 0.48 +
      Math.cos(x * 0.19 - z * 0.44) * 0.36 +
      Math.sin(x * 0.68 - z * 0.52) * 0.16) *
    (1 - doorClear);

  if (x <= 5.5) {
    // High Hilltop overlook (Yüksek Tepe) with organic sculpted hills & western cliff drop into ocean
    const flankRise = Math.max(0, (Math.abs(z) - 5.2) * 0.34);
    const crestLift = THREE.MathUtils.smoothstep(x, 2.0, -4.0) * 0.95 * (1 - doorClear);
    y = 7.4 + flankRise + hillRidge + crestLift;

    if (z < -15.5) {
      y = THREE.MathUtils.lerp(y, -2.5, THREE.MathUtils.smoothstep(z, -15.5, -23.5));
    } else if (z > 11.6) {
      const mMask = openWorldMountainMask(x, z);
      const seaY = THREE.MathUtils.lerp(y, -2.5, THREE.MathUtils.smoothstep(z, 11.6, 19.5));
      y = THREE.MathUtils.lerp(seaY, 6.8 + hillRidge * 0.45, mMask);
    }

    // Western sea cliff plunging cleanly into turquoise ocean (x: -4.2 -> -14.2)
    if (x < -4.2) {
      const westDrop = THREE.MathUtils.smoothstep(x, -4.2, -14.2);
      const cliffCrag = Math.sin(z * 0.55 + x * 0.35) * 0.34 * westDrop * (1 - westDrop);
      y = THREE.MathUtils.lerp(y, -2.5, westDrop) + cliffCrag;
    }
  } else if (x < 25.0) {
    // Winding S-curve wooden staircase corridor descending gracefully from y=7.4 to y=1.40
    const tLinear = (x - 5.5) / 19.5;
    const tSmooth = THREE.MathUtils.smoothstep(x, 5.5, 25.0);
    const scz = openWorldStairCenterZ(x);
    const distFromStair = Math.abs(z - scz);
    // Keep terrain cleanly beneath the wooden steps (0.40m below tread top) so earth never pokes through!
    const stairUnderCut = 1 - THREE.MathUtils.smoothstep(distFromStair, 2.0, 3.8);
    const stairY = 7.4 - tLinear * 5.95;
    const ridgeFlank =
      (Math.sin(x * 0.30 + z * 0.38) * 0.42 + Math.cos(x * 0.54 - z * 0.28) * 0.22) *
      THREE.MathUtils.smoothstep(distFromStair, 2.8, 6.0);
    const hillY = 7.4 - tSmooth * 6.0 + ridgeFlank;
    y = THREE.MathUtils.lerp(hillY, stairY - 0.40, stairUnderCut);

    if (z < northLimit) {
      y = THREE.MathUtils.lerp(y, -2.5, THREE.MathUtils.smoothstep(northLimit - z, 0, 7.6));
    } else if (z > 11.2) {
      const mMask = openWorldMountainMask(x, z);
      const seaY = THREE.MathUtils.lerp(y, -2.5, THREE.MathUtils.smoothstep(z, 11.2, 20.5));
      const mRidge = Math.sin(x * 0.36 + z * 0.42) * 0.34 + Math.cos(x * 0.62 - z * 0.30) * 0.18;
      const ridgeH = THREE.MathUtils.lerp(6.8, 2.1, THREE.MathUtils.smoothstep(x, 5.5, 24.4)) + mRidge;
      y = THREE.MathUtils.lerp(seaY, ridgeH, mMask);
    }
  } else {
    // Curved Sandy Coastal Peninsula (x >= 25.0): smooth organic arcs around east end & south cove (no boxy square beach corners)
    const overN = Math.max(0, northLimit - z);
    const overS = Math.max(0, z - southLimit);
    const overE = Math.max(0, x - eastLimit);
    const overDist = Math.hypot(overE, Math.max(overN, overS));
    const shoreDrop = THREE.MathUtils.smoothstep(overDist, 0.0, 7.4);
    const gentleRipple = Math.sin(x * 0.14) * Math.cos(z * 0.17) * 0.05 * shoreDrop;
    y = THREE.MathUtils.lerp(1.4, -2.5, shoreDrop) + gentleRipple;
  }

  // Smooth terraced mountain plateaus & recessed stair/deck corridors on the left flank of Yaşam Sahili
  if (x >= -1.0 && x <= 26.5 && z >= 11.0 && z <= 33.0) {
    const applyPlateau = (px: number, pz: number, targetY: number, innerR: number, outerR: number) => {
      const d = Math.hypot(x - px, z - pz);
      if (d < outerR) {
        const w = 1 - THREE.MathUtils.smoothstep(d, innerR, outerR);
        y = THREE.MathUtils.lerp(y, targetY, w);
      }
    };
    applyPlateau(15.0, 16.5, 4.02, 2.6, 5.0);
    applyPlateau(5.0, 25.2, 6.82, 2.8, 5.2);
    applyPlateau(5.0, 17.2, 6.02, 2.8, 5.2);

    const carveMountainDeck = (cx: number, cz: number, w: number, d: number, topY: number) => {
      const ox = Math.max(0, Math.abs(x - cx) - w * 0.5);
      const oz = Math.max(0, Math.abs(z - cz) - d * 0.5);
      const edgeDist = Math.hypot(ox, oz);
      if (edgeDist < 1.15) {
        const weight = 1 - THREE.MathUtils.smoothstep(edgeDist, 0.0, 1.15);
        y = Math.min(y, THREE.MathUtils.lerp(y, topY - 0.36, weight));
      }
    };

    const carveMountainStair = (
      x1: number,
      z1: number,
      y1: number,
      x2: number,
      z2: number,
      y2: number,
      halfW: number,
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const lenSq = dx * dx + dz * dz;
      if (lenSq < 0.001) return;
      const tProj = THREE.MathUtils.clamp(((x - x1) * dx + (z - z1) * dz) / lenSq, 0, 1);
      const px = x1 + dx * tProj;
      const pz = z1 + dz * tProj;
      const dist = Math.hypot(x - px, z - pz);
      if (dist < halfW + 1.45) {
        const w = 1 - THREE.MathUtils.smoothstep(dist, halfW, halfW + 1.45);
        const stairTop = THREE.MathUtils.lerp(y1, y2, tProj);
        y = Math.min(y, THREE.MathUtils.lerp(y, stairTop - 0.46, w));
      }
    };
    carveMountainDeck(24.0, 13.4, 1.2, 1.9, 1.498);
    carveMountainStair(23.6, 13.4, 1.50, 19.8, 13.4, 2.80, 1.45);
    carveMountainDeck(18.5, 13.4, 2.6, 2.4, 2.80);
    carveMountainStair(18.5, 14.6, 2.80, 18.5, 18.2, 4.10, 1.45);
    carveMountainDeck(18.5, 19.4, 2.6, 2.4, 4.10);
    carveMountainDeck(15.9, 19.4, 2.6, 2.0, 4.10);
    carveMountainStair(18.5, 20.6, 4.10, 18.5, 24.0, 5.50, 1.45);
    carveMountainDeck(18.5, 25.2, 2.6, 2.4, 5.50);
    carveMountainStair(17.2, 25.2, 5.50, 11.2, 25.2, 6.90, 1.45);
    carveMountainDeck(9.9, 25.2, 2.6, 2.4, 6.90);
    carveMountainDeck(7.6, 25.2, 2.0, 2.0, 6.90);
    carveMountainStair(9.9, 24.0, 6.90, 9.9, 20.4, 6.10, 1.35);
    carveMountainDeck(9.9, 18.0, 2.6, 4.8, 6.10);
    carveMountainDeck(7.6, 17.2, 2.0, 2.0, 6.10);

    if (z > 28.4) {
      y = THREE.MathUtils.lerp(y, -2.5, THREE.MathUtils.smoothstep(z, 28.4, 33.4));
    }
  }

  return y;
}

// Creates a BoxGeometry with exact 1:1 world-proportionate lengthwise wood UVs across all roads & steps
function createWorldUVBoxGeometry(
  w: number,
  h: number,
  d: number,
  tileScale = 0.42,
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uvAttr = geo.attributes.uv;
  const normAttr = geo.attributes.normal;
  for (let i = 0; i < uvAttr.count; i++) {
    const nx = Math.abs(normAttr.getX(i));
    const ny = Math.abs(normAttr.getY(i));
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    if (ny > 0.5) {
      if (d > w) {
        // North-South paths & stair treads: plank grain runs lengthwise along Z without squishing
        uvAttr.setXY(i, v * d * tileScale, u * w * tileScale);
      } else {
        // East-West paths: plank grain runs lengthwise along X at exact 1:1 world scale
        uvAttr.setXY(i, u * w * tileScale, v * d * tileScale);
      }
    } else if (nx > 0.5) {
      uvAttr.setXY(i, u * d * tileScale, v * h * tileScale);
    } else {
      uvAttr.setXY(i, u * w * tileScale, v * h * tileScale);
    }
  }
  uvAttr.needsUpdate = true;
  return geo;
}

export function buildOpenWorld(textures: ProceduralTextureSet): OpenWorldScene {
  const group = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const oceanUniforms = { uTime: { value: 0 } };

  // Extended Outer Horizon Sea Plane + Distant Island Silhouettes
  const openHorizonGeo = new THREE.PlaneGeometry(1800, 1800, 1, 1);
  scaleHorizonSeaUVs(openHorizonGeo, 64);
  const horizonSea = new THREE.Mesh(
    openHorizonGeo,
    new THREE.MeshStandardMaterial({
      map: textures.waterSurface,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.12,
    }),
  );
  horizonSea.rotation.x = -Math.PI / 2;
  horizonSea.position.set(46, -0.50, 6);
  group.add(horizonSea);

  addDistantHorizonIslands(group, 46, 6, -0.35, [
    { angle: 0.28, dist: 195, scale: 1.45, peaks: 4, seed: 11 },
    { angle: 0.85, dist: 230, scale: 1.8, peaks: 4, seed: 12 },
    { angle: 1.48, dist: 205, scale: 1.4, peaks: 3, seed: 13 },
    { angle: 2.15, dist: 225, scale: 1.65, peaks: 4, seed: 14 },
    { angle: 2.82, dist: 190, scale: 1.35, peaks: 3, seed: 15 },
    { angle: -0.45, dist: 215, scale: 1.5, peaks: 3, seed: 16 },
    { angle: -1.35, dist: 240, scale: 1.7, peaks: 4, seed: 17 },
    { angle: -2.45, dist: 210, scale: 1.45, peaks: 3, seed: 18 },
  ], textures.rockSurface);

  const openClouds = addWorldSkyClouds(group, textures, {
    count: 42,
    minX: -200,
    maxX: 290,
    minZ: -170,
    maxZ: 170,
    minY: 28,
    maxY: 48,
    minScale: 18,
    maxScale: 30,
    centerX: 46,
    seaBounds: { landMinX: -8, landMaxX: 90, landMinZ: -28, landMaxZ: 24 },
  });

  // Sparkling Coastal Ocean wrapping seamlessly around the peninsula & western cliffs
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520, 112, 112),
    createAnimatedWaterMaterial(0x18c4d8, 0x0b3954, oceanUniforms, {
      isCoastBeach: true,
      waterLevel: -0.35,
      waterTex: textures.waterSurface,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(46, -0.35, 6);
  sea.receiveShadow = true;
  group.add(sea);

  // Swim Limit Buoys marking the safe swimming perimeter around Yaşam Sahili, west cliffs & peninsula
  const openBuoys: { mesh: THREE.Group; phase: number }[] = [];
  const openBuoyCoords: [number, number][] = [];
  for (let bx = -12; bx <= 104; bx += 18) {
    openBuoyCoords.push([bx, 45.2]);
  }
  for (let bx = -12; bx <= 104; bx += 22) {
    openBuoyCoords.push([bx, -33.2]);
  }
  for (let bz = -22; bz <= 36; bz += 19) {
    openBuoyCoords.push([107.2, bz]);
  }
  for (let bz = -24; bz <= 34; bz += 14) {
    openBuoyCoords.push([-15.2, bz]);
  }
  openBuoyCoords.forEach(([bx, bz], bIdx) => {
    const buoy = createSwimBuoy();
    buoy.position.set(bx, -0.35, bz);
    group.add(buoy);
    openBuoys.push({ mesh: buoy, phase: bIdx * 0.65 });
  });

  // Main Continuous Terrain Mesh (x: -20 .. 112, z: -39 .. 49)
  const width = 132;
  const depth = 88;
  const terrainGeo = new THREE.PlaneGeometry(width, depth, 176, 118);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const beachMixAttr = new Float32Array(pos.count);
  const rockMixAttr = new Float32Array(pos.count);
  const grassA = new THREE.Color(0xd7fcd0);
  const grassB = new THREE.Color(0xefffeb);
  const rockShade = new THREE.Color(0xdadfe5);
  const sandTint = new THREE.Color(0xfff5e4);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i) + 46; // -20 .. 112
    const vz = pos.getZ(i) + 5;  // -39 .. 49
    const vy = openWorldTerrainHeight(vx, vz);
    pos.setXYZ(i, vx, vy, vz);

    // Hilltop & left-of-beach mountain stay lush green; town & Yaşam Sahili curve naturally from grass into warm beach sand
    const mGrassMask =
      THREE.MathUtils.smoothstep(vz, 11.4, 14.2) *
      (1 - THREE.MathUtils.smoothstep(vx, 21.5, 25.0)) *
      (1 - THREE.MathUtils.smoothstep(vz, 27.6, 32.0));
    const northGreenEdge =
      THREE.MathUtils.smoothstep(vz, -11.0, -21.5) *
      (1 - THREE.MathUtils.smoothstep(vx, 22.0, 34.0));
    const beachEdgeOffset = Math.sin(vz * 0.14) * 1.8 - northGreenEdge * 6.0;
    const beachMix = THREE.MathUtils.smoothstep(vx + beachEdgeOffset, 18.2, 24.5) * (1 - mGrassMask);
    beachMixAttr[i] = beachMix;

    const sx = openWorldTerrainHeight(vx + 0.65, vz) - vy;
    const sz = openWorldTerrainHeight(vx, vz + 0.65) - vy;
    const slope = Math.hypot(sx, sz) / 0.65;
    const rockMix = THREE.MathUtils.smoothstep(slope, 0.24, 0.50) * (1 - beachMix * 0.65);
    rockMixAttr[i] = rockMix;

    tmp.copy(grassA).lerp(grassB, (Math.sin(vx * 0.15 + vz * 0.2) + 1) * 0.5);
    tmp.lerp(sandTint, beachMix);
    tmp.lerp(rockShade, rockMix);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.setAttribute('aBeachMix', new THREE.BufferAttribute(beachMixAttr, 1));
  terrainGeo.setAttribute('aRockMix', new THREE.BufferAttribute(rockMixAttr, 1));
  terrainGeo.computeVertexNormals();

  let openGrassDetail: GrassDetailLevel = 'high';
  let openSandDetail: SandDetailLevel = 'high';
  let openGrassWet = false;
  let openSandWet = false;
  let openUseGrassTex = true;
  let openUseTerrainTex = true;
  let openShaderRef: { uniforms: Record<string, { value: unknown }> } | null = null;
  const resolveOpenSandTex = () => {
    if (openSandWet) {
      if (openSandDetail === 'ultra') return textures.wetSandByLevel.ultra;
      if (openSandDetail === 'medium' || openSandDetail === 'high') {
        return textures.wetSandByLevel.mediumHigh;
      }
    }
    return textures.sandShoreByLevel[openSandDetail];
  };
  const resolveOpenGrassTex = () => {
    if (openGrassWet) {
      if (openGrassDetail === 'extra') return textures.wetGrassByLevel.ultra;
      if (openGrassDetail === 'medium' || openGrassDetail === 'high') {
        return textures.wetGrassByLevel.mediumHigh;
      }
    }
    return textures.terrainGrassByLevel[openGrassDetail];
  };
  const isMobileOpen = isMobileDeviceGpu();
  const openMirrorCtrl = createPlanarRainMirror(
    1.498,
    isMobileOpen ? 128 : 512,
    0.002,
    !isMobileOpen,
    isMobileOpen ? 2 : 1,
  );
  const openMirrorState = { mix: 0, time: 0 };
  const openReflectiveMeshes: THREE.Object3D[] = [];

  const attachOpenChromeWetMirrorShader = (
    mat: THREE.MeshStandardMaterial,
    mirrorStrength: number,
  ) => {
    mat.customProgramCacheKey = () => `open_wet_chrome_mirror_${mirrorStrength.toFixed(2)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uMirrorTex = { value: openMirrorCtrl.texture };
      shader.uniforms.uMirrorMatrix = { value: openMirrorCtrl.textureMatrix };
      shader.uniforms.uMirrorMix = { value: openMirrorState.mix };
      shader.uniforms.uMirrorTime = { value: openMirrorState.time };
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
             float flatMask = 1.0 - smoothstep( 1.85, 3.8, vMirrorWorldPos.y );
             float mask = topMask * flatMask;
             if ( mask > 0.01 && vMirrorCoord.w > 0.001 ) {
               vec2 wXZ = vMirrorWorldPos.xz;
               float rWaveX = sin( wXZ.x * 5.2 + uMirrorTime * 6.4 ) * cos( wXZ.y * 4.8 - uMirrorTime * 5.1 );
               float rWaveY = cos( wXZ.x * 4.6 - uMirrorTime * 5.8 ) * sin( wXZ.y * 5.7 + uMirrorTime * 6.2 );
               float ripAmp = 0.011 * uMirrorMix * max( vMirrorCoord.w, 0.25 );
               vec4 projUv = vMirrorCoord + vec4( rWaveX * ripAmp, rWaveY * ripAmp, 0.0, 0.0 );
               vec3 mirrorCol = texture2DProj( uMirrorTex, projUv ).rgb;
               vec3 viewDirW = normalize( cameraPosition - vMirrorWorldPos );
               float ndv = clamp( dot( normalize( vMirrorWorldNorm ), viewDirW ), 0.0, 1.0 );
               float fresnel = pow( 1.0 - ndv, 2.0 );
               float chromeWeight = clamp( uMirrorMix * uMirrorStrength * mask * mix( 0.22, 0.48, fresnel ), 0.0, 0.34 );
               vec3 chromeTint = mix( vec3( 0.86, 0.91, 0.96 ), vec3( 0.96 ), fresnel );
               outgoingLight = mix( outgoingLight, mirrorCol * chromeTint, chromeWeight );
             }
           }
           #include <opaque_fragment>`,
        );
    };
  };

  const terrainMat = new THREE.MeshStandardMaterial({
    map: resolveOpenGrassTex(),
    bumpMap: textures.sandBump,
    bumpScale: 0.042,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.02,
  });
  terrainMat.customProgramCacheKey = () => 'open_terrain_wet_chrome_v1';
  terrainMat.onBeforeCompile = (shader) => {
    openShaderRef = shader;
    terrainMat.userData.mirrorShader = shader;
    shader.uniforms.uSandMap = {
      value: resolveOpenSandTex(),
    };
    shader.uniforms.uRockMap = { value: textures.rockSurface };
    shader.uniforms.uUseGrassTex = { value: openUseGrassTex ? 1.0 : 0.0 };
    shader.uniforms.uUseTerrainTex = { value: openUseTerrainTex ? 1.0 : 0.0 };
    shader.uniforms.uMirrorTex = { value: openMirrorCtrl.texture };
    shader.uniforms.uMirrorMatrix = { value: openMirrorCtrl.textureMatrix };
    shader.uniforms.uMirrorMix = { value: openMirrorState.mix };
    shader.uniforms.uMirrorTime = { value: openMirrorState.time };
    shader.vertexShader =
      `attribute float aBeachMix;\nattribute float aRockMix;\nuniform mat4 uMirrorMatrix;\nvarying float vBeachMix;\nvarying float vRockMix;\nvarying vec2 vWorldXZ;\nvarying float vWorldY;\nvarying vec3 vWorldNorm;\nvarying vec4 vMirrorCoord;\nvarying vec3 vMirrorWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBeachMix = aBeachMix;
         vRockMix = aRockMix;
         vec4 mirrorWPos = modelMatrix * vec4(transformed, 1.0);
         vWorldXZ = mirrorWPos.xz;
         vWorldY = mirrorWPos.y;
         vWorldNorm = normalize(mat3(modelMatrix) * normal);
         vMirrorCoord = uMirrorMatrix * mirrorWPos;
         vMirrorWorldPos = mirrorWPos.xyz;`,
      );
    shader.fragmentShader =
      `uniform sampler2D uSandMap;\nuniform sampler2D uRockMap;\nuniform float uUseGrassTex;\nuniform float uUseTerrainTex;\nuniform sampler2D uMirrorTex;\nuniform float uMirrorMix;\nuniform float uMirrorTime;\nvarying float vBeachMix;\nvarying float vRockMix;\nvarying vec2 vWorldXZ;\nvarying float vWorldY;\nvarying vec3 vWorldNorm;\nvarying vec4 vMirrorCoord;\nvarying vec3 vMirrorWorldPos;\n` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
             vec4 grassTex = mix( vec4(1.0), texture2D( map, vWorldXZ * vec2(0.085, 0.16) ), uUseGrassTex );
             vec4 sandTex = mix( vec4(1.0), texture2D( uSandMap, vWorldXZ * 0.24 ), uUseTerrainTex );
             vec3 nAbs = abs( normalize( vWorldNorm ) );
             vec4 rockX = texture2D( uRockMap, vec2(vWorldXZ.y, vWorldY) * 0.24 );
             vec4 rockZ = texture2D( uRockMap, vec2(vWorldXZ.x, vWorldY) * 0.24 );
             vec4 rockY = texture2D( uRockMap, vWorldXZ * 0.20 );
             vec4 rockSample = (rockX * nAbs.x + rockY * nAbs.y + rockZ * nAbs.z) / max(nAbs.x + nAbs.y + nAbs.z, 0.0001);
             vec4 rockTex = mix( vec4(1.0), rockSample, uUseTerrainTex );
             vec4 groundMix = mix( grassTex, sandTex, vBeachMix );
             diffuseColor *= mix( groundMix, rockTex, clamp(vRockMix, 0.0, 1.0) );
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
             vec3 nW = normalize( vWorldNorm );
             float upMask = smoothstep( 0.50, 0.86, nW.y );
             float aboveWater = smoothstep( 0.16, 0.92, vWorldY );
             float flatMask = 1.0 - smoothstep( 1.90, 4.2, vWorldY );
             float mask = upMask * aboveWater * flatMask;
             if ( mask > 0.01 && vMirrorCoord.w > 0.001 ) {
               float rWaveX = sin( vWorldXZ.x * 5.0 + uMirrorTime * 6.0 ) * cos( vWorldXZ.y * 4.5 - uMirrorTime * 4.8 );
               float rWaveY = cos( vWorldXZ.x * 4.3 - uMirrorTime * 5.4 ) * sin( vWorldXZ.y * 5.4 + uMirrorTime * 5.9 );
               float ripAmp = 0.012 * uMirrorMix * max( vMirrorCoord.w, 0.25 );
               vec4 projUv = vMirrorCoord + vec4( rWaveX * ripAmp, rWaveY * ripAmp, 0.0, 0.0 );
               vec3 mirrorCol = texture2DProj( uMirrorTex, projUv ).rgb;
               vec3 viewDirW = normalize( cameraPosition - vMirrorWorldPos );
               float ndv = clamp( dot( nW, viewDirW ), 0.0, 1.0 );
               float fresnel = pow( 1.0 - ndv, 2.0 );
               float chromeWeight = clamp( uMirrorMix * 0.48 * mask * mix( 0.18, 0.44, fresnel ), 0.0, 0.30 );
               vec3 chromeTint = mix( vec3( 0.86, 0.91, 0.96 ), vec3( 0.96 ), fresnel );
               outgoingLight = mix( outgoingLight, mirrorCol * chromeTint, chromeWeight );
             }
           }
           #include <opaque_fragment>`,
        );
  };
  const syncOpenSurfaceTextures = () => {
    const nextGrass = resolveOpenGrassTex();
    if (terrainMat.map !== nextGrass) {
      terrainMat.map = nextGrass;
      terrainMat.needsUpdate = true;
    }
    if (openShaderRef?.uniforms.uSandMap) {
      openShaderRef.uniforms.uSandMap.value = resolveOpenSandTex();
    }
  };
  const setHighQualityTextures = (useHigh: boolean) => {
    openSandDetail = useHigh ? 'ultra' : 'high';
    syncOpenSurfaceTextures();
  };
  const setRainSurfaceWetness = (grassWet: boolean, sandWet: boolean) => {
    if (openGrassWet === grassWet && openSandWet === sandWet) return;
    openGrassWet = grassWet;
    openSandWet = sandWet;
    syncOpenSurfaceTextures();
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 1. Arrival Slim Glass Office Door on the High Hilltop (x = -2, y = 7.4, z = 0)
  const arrivalDoor = createGlassOfficeDoor();
  const arrivalDoorBaseY = openWorldTerrainHeight(-2, 0) - 0.03;
  arrivalDoor.root.position.set(-2, arrivalDoorBaseY, 0);
  group.add(arrivalDoor.root);

  // 2. Winding S-Curve Wooden Staircase, Stringer Beams, Under-Stair Support Planks (Kalaslar) & Handrails
  const woodRoadMat = new THREE.MeshStandardMaterial({
    map: textures.woodWalkway,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    roughness: 0.82,
    metalness: 0.03,
  });
  attachOpenChromeWetMirrorShader(woodRoadMat, 0.92);
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodWalkway,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    color: 0x714b2d,
    roughness: 0.86,
  });
  attachOpenChromeWetMirrorShader(darkWoodMat, 0.80);

  // Top & Bottom transition landings so steps interlock flush at both ends
  const topLanding = new THREE.Mesh(createWorldUVBoxGeometry(1.1, 0.20, 4.1), darkWoodMat);
  topLanding.position.set(5.05, 7.31, 0);
  topLanding.receiveShadow = true;
  topLanding.castShadow = true;
  group.add(topLanding);
  colliders.push(
    createBoxCollider({
      id: 'stair_top_landing',
      cx: 5.05,
      cz: 0,
      halfW: 0.56,
      halfD: 2.06,
      minY: 7.15,
      maxY: 7.41,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
  );

  const stairSteps = 46;
  const stepGeo = createWorldUVBoxGeometry(0.68, 0.16, 4.0);
  const stairStepCenters: { x: number; y: number; z: number; nx: number; nz: number }[] = [];
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    const sx = 5.5 + t * 19.5;
    const sz = openWorldStairCenterZ(sx);
    const dx = 0.25;
    const dz = openWorldStairCenterZ(Math.min(25.0, sx + dx)) - sz;
    const dLen = Math.hypot(dx, dz) || 1;
    const nx = -dz / dLen;
    const nz = dx / dLen;
    const topY = 7.4 - t * 5.902;
    const sy = topY - 0.08;
    const stepRotY = -Math.atan2(dz, dx);
    const stepMesh = new THREE.Mesh(stepGeo, woodRoadMat);
    stepMesh.position.set(sx, sy, sz);
    stepMesh.rotation.y = stepRotY;
    stepMesh.receiveShadow = true;
    stepMesh.castShadow = true;
    group.add(stepMesh);
    stairStepCenters.push({ x: sx, y: sy, z: sz, nx, nz });

    colliders.push(
      createBoxCollider({
        id: `stair_step_${i}`,
        cx: sx,
        cz: sz,
        halfW: 0.42,
        halfD: 2.06,
        minY: sy - 1.2,
        maxY: topY,
        rotY: stepRotY,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );
  }

  // Under-stair side stringers & vertical wooden stilts / cross-beams (kalaslar)
  for (let i = 0; i < stairStepCenters.length - 1; i++) {
    const a = stairStepCenters[i];
    const b = stairStepCenters[i + 1];
    [-1.78, 1.78].forEach((sideOff) => {
      const p1 = new THREE.Vector3(a.x + a.nx * sideOff, a.y - 0.12, a.z + a.nz * sideOff);
      const p2 = new THREE.Vector3(b.x + b.nx * sideOff, b.y - 0.12, b.z + b.nz * sideOff);
      const delta = p2.clone().sub(p1);
      const horiz = Math.hypot(delta.x, delta.z) || 1;
      const stringer = new THREE.Mesh(
        createWorldUVBoxGeometry(delta.length() + 0.12, 0.22, 0.18),
        darkWoodMat,
      );
      stringer.position.copy(p1).add(p2).multiplyScalar(0.5);
      stringer.rotation.order = 'YXZ';
      stringer.rotation.y = -Math.atan2(delta.z, delta.x);
      stringer.rotation.z = Math.atan2(delta.y, horiz);
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      group.add(stringer);
    });

    // Vertical support stilts + horizontal cross-plank every 4 steps
    if (i % 4 === 2) {
      const leftX = a.x - a.nx * 1.75;
      const leftZ = a.z - a.nz * 1.75;
      const rightX = a.x + a.nx * 1.75;
      const rightZ = a.z + a.nz * 1.75;
      const groundL = openWorldTerrainHeight(leftX, leftZ) - 0.45;
      const groundR = openWorldTerrainHeight(rightX, rightZ) - 0.45;
      const topSupportY = a.y - 0.08;
      const hL = Math.max(0.5, topSupportY - groundL);
      const hR = Math.max(0.5, topSupportY - groundR);

      const postL = new THREE.Mesh(createWorldUVBoxGeometry(0.18, hL, 0.18), darkWoodMat);
      postL.position.set(leftX, groundL + hL * 0.5, leftZ);
      postL.castShadow = true;
      group.add(postL);

      const postR = new THREE.Mesh(createWorldUVBoxGeometry(0.18, hR, 0.18), darkWoodMat);
      postR.position.set(rightX, groundR + hR * 0.5, rightZ);
      postR.castShadow = true;
      group.add(postR);

      const crossBeam = new THREE.Mesh(createWorldUVBoxGeometry(0.16, 0.18, 3.66), darkWoodMat);
      crossBeam.position.set(a.x, topSupportY - 0.09, a.z);
      crossBeam.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      crossBeam.castShadow = true;
      group.add(crossBeam);
    }
  }

  // Curved handrail posts & angled rail beams along left & right edges of the S-curve staircase
  const railSegments = 16;
  [-1, 1].forEach((sideSign, sideIdx) => {
    const railPts: THREE.Vector3[] = [];
    for (let p = 0; p <= railSegments; p++) {
      const t = p / railSegments;
      const x = 5.45 + t * 19.55;
      const cz = openWorldStairCenterZ(x);
      const tx = 0.25;
      const tz = openWorldStairCenterZ(Math.min(25.0, x + tx)) - openWorldStairCenterZ(Math.max(5.5, x - tx));
      const tLen = Math.hypot(tx * 2, tz);
      const nx = -tz / tLen;
      const nz = (tx * 2) / tLen;
      const px = x + nx * 2.04 * sideSign;
      const pz = cz + nz * 2.04 * sideSign;
      const py = 7.4 - t * 5.902;
      railPts.push(new THREE.Vector3(px, py + 0.96, pz));

      if (p % 2 === 0) {
        const post = new THREE.Mesh(createWorldUVBoxGeometry(0.14, 1.04, 0.14), darkWoodMat);
        post.position.set(px, py + 0.48, pz);
        post.castShadow = true;
        group.add(post);

        colliders.push(
          createCylinderCollider({
            id: `stair_post_${sideIdx}_${p}`,
            cx: px,
            cz: pz,
            radius: 0.14,
            minY: py,
            maxY: py + 1.08,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
      }
    }

    for (let p = 0; p < railPts.length - 1; p++) {
      const a = railPts[p];
      const b = railPts[p + 1];
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const delta = b.clone().sub(a);
      const horizLen = Math.hypot(delta.x, delta.z);
      const totalLen = delta.length();

      const railSeg = new THREE.Mesh(
        createWorldUVBoxGeometry(totalLen + 0.08, 0.1, 0.12),
        woodRoadMat,
      );
      railSeg.position.copy(mid);
      railSeg.rotation.order = 'YXZ';
      railSeg.rotation.y = -Math.atan2(delta.z, delta.x);
      railSeg.rotation.z = Math.atan2(delta.y, horizLen);
      railSeg.castShadow = true;
      group.add(railSeg);

      colliders.push(
        createBoxCollider({
          id: `stair_rail_${sideIdx}_${p}`,
          cx: mid.x,
          cz: mid.z,
          halfW: horizLen * 0.5 + 0.05,
          halfD: 0.15,
          minY: Math.min(a.y, b.y) - 0.98,
          maxY: Math.max(a.y, b.y) + 0.2,
          rotY: -Math.atan2(delta.z, delta.x),
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    }
  });

  // 3. Flush Non-Overlapping Wooden Town Roads (uniform 1:1 wood grain) & Chamfered Central Plaza
  const villageY = 1.4;
  const deckRects: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  const mountainDeckZones: { cx: number; cz: number; halfW: number; halfD: number; rotY: number; topY: number }[] = [];
  const stairFlightZones: {
    x1: number;
    z1: number;
    y1: number;
    x2: number;
    z2: number;
    y2: number;
    halfW: number;
  }[] = [];
  const addWoodenDeck = (cx: number, cz: number, w: number, d: number, yOff = 0.048) => {
    const mesh = new THREE.Mesh(createWorldUVBoxGeometry(w, 0.1, d), woodRoadMat);
    mesh.position.set(cx, villageY + yOff, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    openReflectiveMeshes.push(mesh);
    deckRects.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
    colliders.push(
      createBoxCollider({
        id: `town_wood_deck_${deckRects.length}`,
        cx,
        cz,
        halfW: w * 0.5 + 0.04,
        halfD: d * 0.5 + 0.04,
        minY: villageY - 1.4,
        maxY: villageY + yOff + 0.05,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );
  };
  // Main East-West boardwalk split cleanly around plaza (zero overlap!)
  addWoodenDeck(34.3, 0, 18.6, 3.6);       // West E-W (x: 25.0 .. 43.6)
  addWoodenDeck(65.05, 0, 17.3, 3.6);      // East E-W (x: 56.4 .. 73.7)
  // North-South boulevard split cleanly around plaza & promenade
  addWoodenDeck(50.0, -9.75, 3.4, 6.7);    // North Blvd (z: -13.1 .. -6.4)
  addWoodenDeck(50.0, 8.3, 3.4, 3.8);      // South Blvd (z: 6.4 .. 10.2)
  // Coastal promenade boardwalk joining flush edge-to-edge with Mountain Entry (x: 23.6 .. 75.9, z: 10.2 .. 12.2)
  addWoodenDeck(49.75, 11.2, 52.3, 2.0);
  // Flush non-overlapping building approaches & neighborhood lanes
  addWoodenDeck(35.5, -4.25, 2.8, 4.9);    // Cafe approach (z: -6.7 .. -1.8)
  addWoodenDeck(36.5, 2.6, 2.8, 1.6);      // Boutique approach (z: 1.8 .. 3.4)
  addWoodenDeck(66.5, -3.65, 3.2, 3.7);    // Concert Venue approach (z: -5.5 .. -1.8)
  addWoodenDeck(50.8, -14.2, 16.0, 2.2);   // North connector (z: -15.3 .. -13.1)
  addWoodenDeck(74.8, -1.65, 2.2, 23.7);   // East lane (z: -13.5 .. 10.2)
  // Balca & Kovan paths routed cleanly east of the S-curve stairs (zero path under stairs!)
  addWoodenDeck(29.9, -8.5, 2.2, 13.4);    // Balca north lane (x: 28.8..31.0, z: -15.2..-1.8)
  addWoodenDeck(27.5, -14.1, 2.6, 2.2);    // Balca west door turn (x: 26.2..28.8, z: -15.2..-13.0)
  addWoodenDeck(45.8, -16.15, 2.2, 1.7);   // Polen's spur (z: -17.0 .. -15.3)
  addWoodenDeck(55.7, -16.15, 2.2, 1.7);   // Vızvız's spur (z: -17.0 .. -15.3)
  addWoodenDeck(30.1, 3.7, 2.2, 3.8);      // Kovan's spur (x: 29.0..31.2, z: 1.8..5.6)
  addWoodenDeck(58.1, -4.6, 2.2, 5.6);     // Çiğdem's spur (x: 57.0..59.2, z: -7.4..-1.8)
  addWoodenDeck(71.4, 2.8, 2.2, 2.0);      // Tarçın's spur (z: 1.8 .. 3.8)
  addWoodenDeck(76.8, -6.2, 1.8, 2.0);     // Papatya's threshold (x: 75.9 .. 77.7)
  addWoodenDeck(77.0, 3.2, 2.2, 2.0);      // Zefir's threshold (x: 75.9 .. 78.1)

  // Flush Octagonal Chamfered Wooden Town Plaza (exact same height & wood scale, zero road overlap!)
  const plazaShape = new THREE.Shape();
  plazaShape.moveTo(3.6, 6.4);
  plazaShape.lineTo(-3.6, 6.4);
  plazaShape.lineTo(-6.4, 3.6);
  plazaShape.lineTo(-6.4, -3.6);
  plazaShape.lineTo(-3.6, -6.4);
  plazaShape.lineTo(3.6, -6.4);
  plazaShape.lineTo(6.4, -3.6);
  plazaShape.lineTo(6.4, 3.6);
  plazaShape.closePath();
  const plazaGeo = new THREE.ExtrudeGeometry(plazaShape, { depth: 0.1, bevelEnabled: false });
  plazaGeo.rotateX(Math.PI / 2);
  const plazaPos = plazaGeo.attributes.position;
  const plazaUv = plazaGeo.attributes.uv;
  for (let i = 0; i < plazaUv.count; i++) {
    plazaUv.setXY(i, (plazaPos.getX(i) + 6.4) * 0.42, (plazaPos.getZ(i) + 6.4) * 0.42);
  }
  plazaUv.needsUpdate = true;
  const plazaDeck = new THREE.Mesh(plazaGeo, woodRoadMat);
  plazaDeck.position.set(50.0, villageY + 0.098, 0);
  plazaDeck.receiveShadow = true;
  group.add(plazaDeck);
  openReflectiveMeshes.push(plazaDeck);

  colliders.push(
    createCylinderCollider({
      id: 'town_plaza_circle',
      cx: 50.0,
      cz: 0,
      radius: 6.42,
      minY: villageY - 1.4,
      maxY: villageY + 0.098,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'town_plaza_ns',
      cx: 50.0,
      cz: 0,
      halfW: 3.66,
      halfD: 6.44,
      minY: villageY - 1.4,
      maxY: villageY + 0.098,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'town_plaza_ew',
      cx: 50.0,
      cz: 0,
      halfW: 6.44,
      halfD: 3.66,
      minY: villageY - 1.4,
      maxY: villageY + 0.098,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
  );

  // 4. Grand Central Bee Monument (Tam Ortada Kasabanın Simgesi Büyük Arı Heykeli)
  const beeMonument = createBeeStatue(1.65, true, textures);
  beeMonument.position.set(50.0, villageY + 0.125, 0);
  beeMonument.rotation.y = -Math.PI * 0.35;
  group.add(beeMonument);
  colliders.push(
    createCylinderCollider({
      id: 'bee_monument_col',
      cx: 50.0,
      cz: 0,
      radius: 2.68,
      minY: villageY,
      maxY: villageY + 5.8,
      walkableTop: false,
      cameraBlocking: true,
    }),
  );

  // 5. Four Small Bee Statues framing the central town square (Ufak Arı Heykelleri)
  const smallBeeCoords: [number, number, number][] = [
    [45.0, -4.6, Math.PI * 0.25],
    [55.0, -4.6, -Math.PI * 0.25],
    [45.0, 4.6, Math.PI * 0.75],
    [55.0, 4.6, -Math.PI * 0.75],
  ];
  smallBeeCoords.forEach(([bx, bz, brot], idx) => {
    const sb = createBeeStatue(0.72, false, textures);
    sb.position.set(bx, villageY + 0.1, bz);
    sb.rotation.y = brot;
    group.add(sb);
    colliders.push(
      createCylinderCollider({
        id: `small_bee_${idx}`,
        cx: bx,
        cz: bz,
        radius: 0.66,
        minY: villageY,
        maxY: villageY + 2.3,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Helper: adds curved hollow wall colliders for walk-in Cafe/Shops OR full solid blocker for closed Mushroom Houses
  const addHollowMushroomColliders = (
    prefix: string,
    cx: number,
    baseY: number,
    cz: number,
    rotY: number,
    scale: number,
    variant: 'house' | 'cafe' | 'shop',
  ) => {
    const toWorld = (lx: number, lz: number) => {
      const c = Math.cos(rotY);
      const sn = Math.sin(rotY);
      return { x: cx + lx * c + lz * sn, z: cz - lx * sn + lz * c };
    };

    // Cap walkable roof for all mushroom buildings
    colliders.push(
      createCylinderCollider({
        id: `${prefix}_cap`,
        cx,
        cz,
        radius: 2.58 * scale,
        minY: baseY + 2.48 * scale,
        maxY: baseY + 4.45 * scale,
        walkableTop: true,
        cameraBlocking: false,
      }),
    );

    if (variant === 'house') {
      // Closed exterior stem blocker: Valatine cannot walk inside resident Mushroom Houses
      colliders.push(
        createCylinderCollider({
          id: `${prefix}_solid_stem`,
          cx,
          cz,
          radius: 1.62 * scale,
          minY: baseY,
          maxY: baseY + 2.55 * scale,
          walkableTop: false,
          cameraBlocking: true,
        }),
      );
      return;
    }

    const wallR = 1.48 * scale;
    const doorHalf = 0.32;
    const segs = 10;
    const span = Math.PI * 2 - doorHalf * 2;
    const segAngle = span / segs;

    for (let s = 0; s < segs; s++) {
      const phiLocal = doorHalf + (s + 0.5) * segAngle;
      const lx = Math.sin(phiLocal) * wallR;
      const lz = Math.cos(phiLocal) * wallR;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const wx = cx + lx * cosR + lz * sinR;
      const wz = cz - lx * sinR + lz * cosR;

      colliders.push(
        createBoxCollider({
          id: `${prefix}_wall_${s}`,
          cx: wx,
          cz: wz,
          halfW: wallR * segAngle * 0.54,
          halfD: 0.22 * scale,
          minY: baseY,
          maxY: baseY + 2.52 * scale,
          rotY: rotY + phiLocal,
          walkableTop: false,
          cameraBlocking: true,
        }),
      );
    }

    const sFac = scale / 1.9;
    if (variant === 'cafe') {
      const counterW = toWorld(0, -1.45 * sFac);
      colliders.push(
        createBoxCollider({
          id: `${prefix}_counter`,
          cx: counterW.x,
          cz: counterW.z,
          halfW: 1.32 * sFac,
          halfD: 0.42 * sFac,
          minY: baseY,
          maxY: baseY + 1.1,
          rotY,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
      [-1.18 * sFac, 1.18 * sFac].forEach((tx, tIdx) => {
        const tw = toWorld(tx, 0.28 * sFac);
        colliders.push(
          createCylinderCollider({
            id: `${prefix}_intable_${tIdx}`,
            cx: tw.x,
            cz: tw.z,
            radius: 0.44 * sFac,
            minY: baseY,
            maxY: baseY + 0.78,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
        [-0.58 * sFac, 0.58 * sFac].forEach((sx, sIdx) => {
          const sw = toWorld(tx + sx, 0.28 * sFac);
          colliders.push(
            createCylinderCollider({
              id: `${prefix}_instool_${tIdx}_${sIdx}`,
              cx: sw.x,
              cz: sw.z,
              radius: 0.22 * sFac,
              minY: baseY,
              maxY: baseY + 0.48,
              walkableTop: false,
              cameraBlocking: false,
            }),
          );
        });
      });
      // Outdoor patio tables + umbrella poles + twin facing chairs
      [-1.85 * sFac, 1.85 * sFac].forEach((tx, pIdx) => {
        const pt = toWorld(tx, 1.72 * scale + 1.05);
        colliders.push(
          createCylinderCollider({
            id: `${prefix}_patio_tbl_${pIdx}`,
            cx: pt.x,
            cz: pt.z,
            radius: 0.56,
            minY: baseY,
            maxY: baseY + 2.65,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
        [-0.74, 0.74].forEach((cxOff, cIdx) => {
          const pc = toWorld(tx + cxOff, 1.72 * scale + 1.05);
          colliders.push(
            createCylinderCollider({
              id: `${prefix}_patio_chair_${pIdx}_${cIdx}`,
              cx: pc.x,
              cz: pc.z,
              radius: 0.24,
              minY: baseY,
              maxY: baseY + 0.65,
              walkableTop: false,
              cameraBlocking: false,
            }),
          );
        });
      });
    } else if (variant === 'shop') {
      const deskW = toWorld(0.66 * sFac, -1.36 * sFac);
      colliders.push(
        createBoxCollider({
          id: `${prefix}_desk`,
          cx: deskW.x,
          cz: deskW.z,
          halfW: 0.78 * sFac,
          halfD: 0.30 * sFac,
          minY: baseY,
          maxY: baseY + 1.0,
          rotY: rotY - 0.34,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
      [-1.46 * sFac, 1.46 * sFac].forEach((rxPos, rIdx) => {
        const rw = toWorld(rxPos, 0.05 * sFac);
        colliders.push(
          createBoxCollider({
            id: `${prefix}_inrack_${rIdx}`,
            cx: rw.x,
            cz: rw.z,
            halfW: 0.52 * sFac,
            halfD: 0.22 * sFac,
            minY: baseY,
            maxY: baseY + 1.45,
            rotY: rotY + (rxPos < 0 ? 1.25 : -1.25),
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
      });
      const mirW = toWorld(-0.46 * sFac, -1.24 * sFac);
      colliders.push(
        createBoxCollider({
          id: `${prefix}_mirror`,
          cx: mirW.x,
          cz: mirW.z,
          halfW: 0.44 * sFac,
          halfD: 0.18 * sFac,
          minY: baseY,
          maxY: baseY + 1.72,
          rotY: rotY + 0.24,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
      const outRackW = toWorld(2.02 * sFac, 1.68 * scale + 0.96);
      colliders.push(
        createBoxCollider({
          id: `${prefix}_outrack`,
          cx: outRackW.x,
          cz: outRackW.z,
          halfW: 0.68,
          halfD: 0.24,
          minY: baseY,
          maxY: baseY + 1.42,
          rotY: rotY - 0.36,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    }
  };

  // 5b. Left-of-Beach Mountain Switchback Zig-Zag Wooden Stairs with Under-Stair Planks (Kalaslar)
  const addZigZagStairFlight = (
    idPrefix: string,
    x1: number,
    z1: number,
    y1: number,
    x2: number,
    z2: number,
    y2: number,
    steps: number,
    widthM: number,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const horizLen = Math.hypot(dx, dz) || 1;
    const dirX = dx / horizLen;
    const dirZ = dz / horizLen;
    const nx = -dirZ;
    const nz = dirX;
    const stepYaw = -Math.atan2(dz, dx);
    const stepDepth = horizLen / steps;
    const stepGeoFlight = createWorldUVBoxGeometry(stepDepth + 0.12, 0.16, widthM);
    stairFlightZones.push({ x1, z1, y1, x2, z2, y2, halfW: widthM * 0.5 + 0.12 });

    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sx = x1 + dx * t;
      const sz = z1 + dz * t;
      const topY = THREE.MathUtils.lerp(y1, y2, t);
      const sy = topY - 0.08;
      const stepMesh = new THREE.Mesh(stepGeoFlight, s % 2 === 0 ? woodRoadMat : darkWoodMat);
      stepMesh.position.set(sx, sy, sz);
      stepMesh.rotation.y = stepYaw;
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      group.add(stepMesh);

      colliders.push(
        createBoxCollider({
          id: `${idPrefix}_step_${s}`,
          cx: sx,
          cz: sz,
          halfW: stepDepth * 0.62 + 0.06,
          halfD: widthM * 0.5 + 0.06,
          minY: sy - 1.3,
          maxY: topY,
          rotY: stepYaw,
          walkableTop: true,
          steppable: true,
          cameraBlocking: false,
        }),
      );
    }

    // Sloped under-stair side stringers & vertical wooden support stilts + cross-planks (kalaslar)
    const span3D = Math.hypot(horizLen, y2 - y1);
    [-1, 1].forEach((sideSign) => {
      const strOffset = (widthM * 0.5 - 0.18) * sideSign;
      const ax = x1 + nx * strOffset;
      const az = z1 + nz * strOffset;
      const bx = x2 + nx * strOffset;
      const bz = z2 + nz * strOffset;
      const stringer = new THREE.Mesh(
        createWorldUVBoxGeometry(span3D + 0.16, 0.22, 0.16),
        darkWoodMat,
      );
      stringer.position.set((ax + bx) * 0.5, (y1 + y2) * 0.5 - 0.18, (az + bz) * 0.5);
      stringer.rotation.order = 'YXZ';
      stringer.rotation.y = stepYaw;
      stringer.rotation.z = Math.atan2(y2 - y1, horizLen);
      stringer.castShadow = true;
      stringer.receiveShadow = true;
      group.add(stringer);
    });

    [0.25, 0.5, 0.75].forEach((sFrac) => {
      const cx = THREE.MathUtils.lerp(x1, x2, sFrac);
      const cz = THREE.MathUtils.lerp(z1, z2, sFrac);
      const cy = THREE.MathUtils.lerp(y1, y2, sFrac) - 0.16;
      const halfSpan = widthM * 0.5 - 0.18;
      const lx = cx - nx * halfSpan;
      const lz = cz - nz * halfSpan;
      const rx = cx + nx * halfSpan;
      const rz = cz + nz * halfSpan;
      const gL = openWorldTerrainHeight(lx, lz) - 0.55;
      const gR = openWorldTerrainHeight(rx, rz) - 0.55;
      const hL = Math.max(0.45, cy - gL);
      const hR = Math.max(0.45, cy - gR);

      const stiltL = new THREE.Mesh(createWorldUVBoxGeometry(0.16, hL, 0.16), darkWoodMat);
      stiltL.position.set(lx, gL + hL * 0.5, lz);
      stiltL.castShadow = true;
      group.add(stiltL);

      const stiltR = new THREE.Mesh(createWorldUVBoxGeometry(0.16, hR, 0.16), darkWoodMat);
      stiltR.position.set(rx, gR + hR * 0.5, rz);
      stiltR.castShadow = true;
      group.add(stiltR);

      const crossPlank = new THREE.Mesh(
        createWorldUVBoxGeometry(0.15, 0.16, widthM - 0.2),
        darkWoodMat,
      );
      crossPlank.position.set(cx, cy - 0.08, cz);
      crossPlank.rotation.y = stepYaw;
      crossPlank.castShadow = true;
      group.add(crossPlank);
    });

    // Handrails & posts on both sides of the stair flight
    [-1, 1].forEach((sideSign, sIdx) => {
      const offset = (widthM * 0.5 + 0.08) * sideSign;
      const ax = x1 + nx * offset;
      const az = z1 + nz * offset;
      const bx = x2 + nx * offset;
      const bz = z2 + nz * offset;
      [0, 0.5, 1].forEach((pFrac, pIdx) => {
        const px = THREE.MathUtils.lerp(ax, bx, pFrac);
        const pz = THREE.MathUtils.lerp(az, bz, pFrac);
        const py = THREE.MathUtils.lerp(y1, y2, pFrac);
        const post = new THREE.Mesh(createWorldUVBoxGeometry(0.13, 0.98, 0.13), darkWoodMat);
        post.position.set(px, py + 0.45, pz);
        post.castShadow = true;
        group.add(post);

        colliders.push(
          createCylinderCollider({
            id: `${idPrefix}_post_${sIdx}_${pIdx}`,
            cx: px,
            cz: pz,
            radius: 0.13,
            minY: py,
            maxY: py + 1.02,
            walkableTop: false,
            cameraBlocking: false,
          }),
        );
      });

      const railSeg = new THREE.Mesh(
        createWorldUVBoxGeometry(span3D + 0.08, 0.09, 0.11),
        woodRoadMat,
      );
      railSeg.position.set((ax + bx) * 0.5, (y1 + y2) * 0.5 + 0.90, (az + bz) * 0.5);
      railSeg.rotation.order = 'YXZ';
      railSeg.rotation.y = stepYaw;
      railSeg.rotation.z = Math.atan2(y2 - y1, horizLen);
      railSeg.castShadow = true;
      group.add(railSeg);

      colliders.push(
        createBoxCollider({
          id: `${idPrefix}_rail_${sIdx}`,
          cx: (ax + bx) * 0.5,
          cz: (az + bz) * 0.5,
          halfW: horizLen * 0.5 + 0.06,
          halfD: 0.14,
          minY: Math.min(y1, y2) - 0.1,
          maxY: Math.max(y1, y2) + 1.12,
          rotY: stepYaw,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    });
  };

  const addMountainDeck = (id: string, cx: number, cz: number, y: number, w: number, d: number, rotY = 0) => {
    mountainDeckZones.push({ cx, cz, halfW: w * 0.5 + 0.08, halfD: d * 0.5 + 0.08, rotY, topY: y });
    const deck = new THREE.Mesh(createWorldUVBoxGeometry(w, 0.18, d), woodRoadMat);
    deck.position.set(cx, y - 0.09, cz);
    deck.rotation.y = rotY;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    // 4 Corner Support Stilts + Horizontal Frame Planks ("kalaslar") extending cleanly into terrain
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const hx = Math.max(0.25, w * 0.5 - 0.20);
    const hz = Math.max(0.25, d * 0.5 - 0.20);
    [
      [-hx, -hz],
      [hx, -hz],
      [-hx, hz],
      [hx, hz],
    ].forEach(([lx, lz]) => {
      const px = cx + lx * cosR + lz * sinR;
      const pz = cz - lx * sinR + lz * cosR;
      const gY = openWorldTerrainHeight(px, pz) - 0.55;
      const h = Math.max(0.45, y - 0.14 - gY);
      const stilt = new THREE.Mesh(createWorldUVBoxGeometry(0.18, h, 0.18), darkWoodMat);
      stilt.position.set(px, gY + h * 0.5, pz);
      stilt.castShadow = true;
      group.add(stilt);
    });

    const underRim = new THREE.Mesh(createWorldUVBoxGeometry(w - 0.28, 0.18, d - 0.28), darkWoodMat);
    underRim.position.set(cx, y - 0.22, cz);
    underRim.rotation.y = rotY;
    group.add(underRim);

    colliders.push(
      createBoxCollider({
        id,
        cx,
        cz,
        halfW: w * 0.5 + 0.08,
        halfD: d * 0.5 + 0.08,
        minY: y - 1.6,
        maxY: y,
        rotY,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );
  };

  // Symmetric Orthogonal Switchback Mountain Staircase, Terraces & Flush Front Walkways
  addMountainDeck('mtn_entry', 25.0, 13.4, 1.498, 2.8, 2.4);
  // Flight 1: Westward up from Entry -> Landing 1
  addZigZagStairFlight('mtn_f1', 23.6, 13.4, 1.498, 19.8, 13.4, 2.80, 9, 2.4);
  addMountainDeck('mtn_l1', 18.5, 13.4, 2.80, 2.6, 2.4);
  // Flight 2: Southward up from Landing 1 -> Landing 2 (Defne Terrace)
  addZigZagStairFlight('mtn_f2', 18.5, 14.6, 2.80, 18.5, 18.2, 4.10, 9, 2.4);
  addMountainDeck('mtn_l2', 18.5, 19.4, 4.10, 2.6, 2.4);
  addMountainDeck('mtn_path_defne', 15.9, 19.4, 4.10, 2.6, 2.0);
  // Flight 3: Southward up from Landing 2 -> Landing 3
  addZigZagStairFlight('mtn_f3', 18.5, 20.6, 4.10, 18.5, 24.0, 5.50, 9, 2.4);
  addMountainDeck('mtn_l3', 18.5, 25.2, 5.50, 2.6, 2.4);
  // Flight 4: Westward up from Landing 3 -> Upper Summit Plateau (Yonca)
  addZigZagStairFlight('mtn_f4', 17.2, 25.2, 5.50, 11.2, 25.2, 6.90, 11, 2.4);
  addMountainDeck('mtn_summit', 9.9, 25.2, 6.90, 2.6, 2.4);
  addMountainDeck('mtn_path_yonca', 7.6, 25.2, 6.90, 2.0, 2.0);
  // Flight 5: Northward ridge bridge descending symmetrically to Badem Terrace
  addZigZagStairFlight('mtn_bridge', 9.9, 24.0, 6.90, 9.9, 20.4, 6.10, 8, 2.2);
  addMountainDeck('mtn_l4', 9.9, 18.0, 6.10, 2.6, 4.8);
  addMountainDeck('mtn_path_badem', 7.6, 17.2, 6.10, 2.0, 2.0);

  // 6. Medium Walk-In Mushroom Cafe, Clothing Shop & 12 Resident Houses with Mailboxes (9 Town + 3 Mountain)
  const interactables: WorldInteractable[] = [];
  const buildingCenters: { x: number; z: number; radius: number }[] = [];
  const benches: BenchSpot[] = [];
  const streetLightAnchors: StreetLightAnchor[] = [];
  const roofDrips: RoofDripAnchor[] = [];
  const puddles: PuddlePlacement[] = [];

  const mushroomSpecs: {
    variant: 'house' | 'cafe' | 'shop';
    x: number;
    z: number;
    rotY: number;
    capColor: number;
    spotColor?: number;
    scale: number;
    resident?: string;
  }[] = [
    { variant: 'cafe', x: 35.5, z: -9.8, rotY: 0, capColor: 0xe68a2e, spotColor: 0xfff5db, scale: 1.52 },
    { variant: 'shop', x: 36.5, z: 6.2, rotY: Math.PI, capColor: 0xe05d6f, spotColor: 0xffe4e6, scale: 1.74 },
    { variant: 'house', x: 24.8, z: -17.5, rotY: 0.45, capColor: 0xd9534f, scale: 1.28, resident: 'Balca' },
    { variant: 'house', x: 45.5, z: -19.0, rotY: 0.12, capColor: 0xec4899, scale: 1.28, resident: 'Polen' },
    { variant: 'house', x: 56.2, z: -19.0, rotY: -0.18, capColor: 0x8b5cf6, scale: 1.26, resident: 'Vızvız' },
    { variant: 'house', x: 77.8, z: -16.8, rotY: -0.52, capColor: 0xf59e0b, scale: 1.30, resident: 'Mimoza' },
    { variant: 'house', x: 79.6, z: -6.2, rotY: -Math.PI * 0.5, capColor: 0x06b6d4, scale: 1.28, resident: 'Papatya' },
    { variant: 'house', x: 80.5, z: 3.2, rotY: -Math.PI * 0.5, capColor: 0xf97316, scale: 1.28, resident: 'Zefir' },
    { variant: 'house', x: 26.2, z: 6.6, rotY: Math.PI - 0.35, capColor: 0xef4444, scale: 1.24, resident: 'Kovan' },
    { variant: 'house', x: 55.5, z: -9.0, rotY: -0.35, capColor: 0x10b981, scale: 1.24, resident: 'Çiğdem' },
    { variant: 'house', x: 71.0, z: 6.4, rotY: Math.PI + 0.15, capColor: 0x6366f1, scale: 1.26, resident: 'Tarçın' },
    // 3 Well-spaced Medium Mushroom Houses aligned cleanly with stair landings on left-side mountain terraces
    { variant: 'house', x: 15.0, z: 16.5, rotY: 0, capColor: 0x14b8a6, scale: 1.20, resident: 'Defne' },
    { variant: 'house', x: 5.0, z: 25.2, rotY: Math.PI * 0.5, capColor: 0xf43f5e, scale: 1.24, resident: 'Yonca' },
    { variant: 'house', x: 5.0, z: 17.2, rotY: Math.PI * 0.5, capColor: 0xa855f7, scale: 1.22, resident: 'Badem' },
  ];

  const isOverRoadOrBuilding = (x: number, z: number, pad = 0.4): boolean => {
    for (let i = 0; i < deckRects.length; i++) {
      const r = deckRects[i];
      if (x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad) {
        return true;
      }
    }
    if (Math.hypot(x - 50.0, z) < 6.6 + pad) return true;
    for (let i = 0; i < mushroomSpecs.length; i++) {
      const ms = mushroomSpecs[i];
      const rad = (ms.variant === 'house' ? 2.75 : 1.66) * ms.scale + pad;
      if (Math.hypot(x - ms.x, z - ms.z) < rad) {
        return true;
      }
    }
    if (x >= 60.8 - pad && x <= 72.2 + pad && z >= -19.2 - pad && z <= -6.2 + pad) {
      return true;
    }
    if (x >= 6.4 - pad && x <= 26.5 + pad && z >= 12.0 - pad && z <= 26.8 + pad) {
      return true;
    }
    return false;
  };

  const openGardenAssets = createHouseGardenAssets();
  const residentHomes: HouseHomeSpot[] = [];
  let boutiqueMirrorUpdate: ((active: boolean) => void) | undefined;
  const boutiqueDressingSpot = {
    x: 36.71,
    y: villageY + 0.08,
    z: 6.46,
    faceYaw: Math.PI + 0.22,
  };

  mushroomSpecs.forEach((m, idx) => {
    const houseBaseY = openWorldTerrainHeight(m.x, m.z);
    const bldg = createMushroomBuilding(
      { variant: m.variant, capColor: m.capColor, spotColor: m.spotColor, scale: m.scale },
      textures,
    );
    bldg.root.position.set(m.x, houseBaseY, m.z);
    bldg.root.rotation.y = m.rotY;
    group.add(bldg.root);
    if (m.variant === 'house') {
      placeMushroomHouseGarden(
        group,
        colliders,
        openGardenAssets,
        idx,
        m.x,
        m.z,
        m.rotY,
        m.scale,
        openWorldTerrainHeight,
      );
    }

    // Warm house & shop front doorway + street-illumination anchors
    const doorLightDist = (m.variant === 'house' ? 1.85 : 2.35) * m.scale;
    const dlx = m.x + Math.sin(m.rotY) * doorLightDist;
    const dlz = m.z + Math.cos(m.rotY) * doorLightDist;
    streetLightAnchors.push({
      x: dlx,
      y: houseBaseY + 2.35,
      z: dlz,
      groundY: openWorldTerrainHeight(dlx, dlz),
      radius: m.variant === 'house' ? 3.2 : 5.2,
      intensity: m.variant === 'house' ? 2.35 : 4.0,
      color: 0xffcb77,
    });
    if (m.variant === 'cafe' || m.variant === 'shop') {
      const roadLightDist = doorLightDist + 2.25;
      const rlx = m.x + Math.sin(m.rotY) * roadLightDist;
      const rlz = m.z + Math.cos(m.rotY) * roadLightDist;
      streetLightAnchors.push({
        x: rlx,
        y: houseBaseY + 2.75,
        z: rlz,
        groundY: openWorldTerrainHeight(rlx, rlz),
        radius: 5.4,
        intensity: 3.7,
        color: 0xffd184,
      });
    }

    // Roof cap rim rain drips & under-eave splash puddles
    const rimR = (m.variant === 'house' ? 2.15 : 2.48) * m.scale;
    const rimY = houseBaseY + 2.38 * m.scale;
    [0.62, -0.62, 2.05].forEach((angOff, dIdx) => {
      const a = m.rotY + angOff;
      const dx = m.x + Math.sin(a) * rimR;
      const dz = m.z + Math.cos(a) * rimR;
      const gy = openWorldTerrainHeight(dx, dz);
      roofDrips.push({ x: dx, z: dz, roofY: rimY, groundY: gy });
      puddles.push({
        x: dx,
        y: gy,
        z: dz,
        rx: 0.44 + ((idx + dIdx) % 3) * 0.08,
        rz: 0.40 + ((idx + dIdx) % 2) * 0.09,
        rotY: (idx * 0.7 + dIdx * 1.1) % Math.PI,
        phase: idx * 0.9 + dIdx * 1.4,
        isRoofDrip: true,
      });
    });

    if (m.variant === 'shop') {
      boutiqueMirrorUpdate = bldg.updateMirrorActive;
      const sf = m.scale / 1.9;
      const fwdX = Math.sin(m.rotY);
      const fwdZ = Math.cos(m.rotY);
      const rgtX = Math.cos(m.rotY);
      const rgtZ = -Math.sin(m.rotY);
      const mYaw = m.rotY + 0.24;
      const mx = m.x + rgtX * (-0.46 * sf) + fwdX * (-1.24 * sf);
      const mz = m.z + rgtZ * (-0.46 * sf) + fwdZ * (-1.24 * sf);
      boutiqueDressingSpot.x = mx + Math.sin(mYaw) * 0.72;
      boutiqueDressingSpot.y = houseBaseY + 0.08;
      boutiqueDressingSpot.z = mz + Math.cos(mYaw) * 0.72;
      boutiqueDressingSpot.faceYaw = mYaw;
    }

    if (m.variant !== 'house') {
      buildingCenters.push({ x: m.x, z: m.z, radius: 1.52 * m.scale });
    }
    addHollowMushroomColliders(`mush_${idx}`, m.x, houseBaseY, m.z, m.rotY, m.scale, m.variant);

    const forwardX = Math.sin(m.rotY);
    const forwardZ = Math.cos(m.rotY);
    const rightX = Math.cos(m.rotY);
    const rightZ = -Math.sin(m.rotY);
    const sFac = m.scale / 1.9;

    if (m.variant === 'house' && m.resident) {
      // Store doorPivot & stemColliderId for clean door animation and NPC wall pass-through on entry
      const doorApproachX = m.x + forwardX * (1.65 * m.scale + 1.05);
      const doorApproachZ = m.z + forwardZ * (1.65 * m.scale + 1.05);
      residentHomes.push({
        residentName: m.resident,
        insideX: m.x + forwardX * (0.85 * m.scale),
        insideZ: m.z + forwardZ * (0.85 * m.scale),
        doorApproachX,
        doorApproachZ,
        y: houseBaseY,
        stemColliderId: `mush_${idx}_solid_stem`,
        doorPivot: bldg.doorPivot,
        doorOpenAmount: 0,
      });
    }

    if (m.variant === 'cafe') {
      // Espresso / side counter menu spot (front bar center interacts directly with Barista Şeker)
      const cPos = {
        x: m.x - rightX * 1.05 * sFac - forwardX * 0.65 * sFac,
        z: m.z - rightZ * 1.05 * sFac - forwardZ * 0.65 * sFac,
      };
      interactables.push({
        id: 'cafe_counter_main',
        x: cPos.x,
        y: houseBaseY,
        z: cPos.z,
        radius: 1.5,
        consumed: false,
        prompt: {
          id: 'cafe_counter_main',
          label: 'Mantar Kafe Menüsü',
          sublabel: 'Kahve veya Limonata sipariş et',
          kind: 'cafe_counter',
        },
        storyTitle: 'Mantar Kafe',
        storyText: 'Tezgahtan taze kahve ya da buz gibi limonata sipariş verebilirsin!',
        zoneName: 'Yaşam Kasabası',
      });

      // Register twin facing Cafe Patio Seats (seat 0 & 1 face each other at Table 0!)
      [-1.85 * sFac, 1.85 * sFac].forEach((tx, pIdx) => {
        [-0.74, 0.74].forEach((cxOff, cIdx) => {
          const seatIndex = pIdx * 2 + cIdx;
          const sx = m.x + rightX * (tx + cxOff) + forwardX * (1.72 * m.scale + 1.05);
          const sz = m.z + rightZ * (tx + cxOff) + forwardZ * (1.72 * m.scale + 1.05);
          const seatYaw = m.rotY + (cxOff < 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          const seat: BenchSpot = {
            id: `cafe_patio_seat_${seatIndex}`,
            x: sx,
            y: houseBaseY + 0.44,
            z: sz,
            yaw: seatYaw,
            isCafeSeat: true,
            colliderId: `mush_${idx}_patio_chair_${pIdx}_${cIdx}`,
            occupiedBy: null,
          };
          benches.push(seat);
          interactables.push({
            id: seat.id,
            x: sx,
            y: houseBaseY,
            z: sz,
            radius: 1.55,
            consumed: false,
            prompt: {
              id: seat.id,
              label: 'Kafe Masasına Otur',
              sublabel: 'Kahve veya Limonata içebilirsin',
              kind: 'bench',
            },
            storyTitle: 'Kafe Masası',
            storyText: 'Otururken kahve veya limonata sipariş verebilirsin.',
            zoneName: 'Yaşam Kasabası',
            benchSpot: seat,
          });
        });
      });

      [-1.18 * sFac, 1.18 * sFac].forEach((tx, iIdx) => {
        const sx = m.x + rightX * (tx + 0.58 * sFac) + forwardX * 0.28 * sFac;
        const sz = m.z + rightZ * (tx + 0.58 * sFac) + forwardZ * 0.28 * sFac;
        const seat: BenchSpot = {
          id: `cafe_in_seat_${iIdx}`,
          x: sx,
          y: houseBaseY + 0.44,
          z: sz,
          yaw: m.rotY - Math.PI * 0.5,
          isCafeSeat: true,
          occupiedBy: null,
        };
        benches.push(seat);
        interactables.push({
          id: seat.id,
          x: sx,
          y: houseBaseY,
          z: sz,
          radius: 1.6,
          consumed: false,
          prompt: {
            id: seat.id,
            label: 'Kafe Taburesine Otur',
            sublabel: 'İçecek siparişi verebilirsin',
            kind: 'bench',
          },
          storyTitle: 'Mantar Kafe',
          storyText: 'İçerdeki sıcak kafe masasına oturdun.',
          zoneName: 'Yaşam Kasabası',
          benchSpot: seat,
        });
      });
    } else if (m.variant === 'shop') {
      // Side Clothing Rack inside Boutique (mirror/dressing spot sits front-center-left)
      interactables.push({
        id: `shop_interior_${idx}`,
        x: m.x + rightX * 0.96 * sFac + forwardX * 0.05 * sFac,
        y: houseBaseY,
        z: m.z + rightZ * 0.96 * sFac + forwardZ * 0.05 * sFac,
        radius: 1.85,
        consumed: false,
        prompt: {
          id: `shop_interior_${idx}`,
          label: 'Kıyafet Dükkanına Bak',
          sublabel: 'Yeni kıyafetler al ve dene',
          kind: 'shop_rack',
        },
        storyTitle: 'Yaşam Butiği',
        storyText: 'Dükkanın içindeki renkli kıyafetleri seçip hemen giyebilirsin!',
        zoneName: 'Yaşam Kasabası',
      });

      const rackX = m.x + rightX * 2.02 * sFac + forwardX * (1.68 * m.scale + 0.96);
      const rackZ = m.z + rightZ * 2.02 * sFac + forwardZ * (1.68 * m.scale + 0.96);
      interactables.push({
        id: `shop_rack_${idx}`,
        x: rackX,
        y: houseBaseY,
        z: rackZ,
        radius: 2.15,
        consumed: false,
        prompt: {
          id: `shop_rack_${idx}`,
          label: 'Kıyafet Askısını İncele',
          sublabel: 'Kıyafet satın al',
          kind: 'shop_rack',
        },
        storyTitle: 'Yaşam Butiği',
        storyText: 'Sahil kasabasının renkli kıyafetlerini incele!',
        zoneName: 'Yaşam Kasabası',
      });
    } else if (m.resident) {
      // Front Mailbox with Protruding Nameplate — always placed cleanly on ground beside the front path
      let mbX = m.x + forwardX * (1.62 * m.scale + 0.72) + rightX * 1.38;
      let mbZ = m.z + forwardZ * (1.62 * m.scale + 0.72) + rightZ * 1.38;
      if (isOverRoadOrBuilding(mbX, mbZ, 0.35)) {
        const altX = m.x + forwardX * (1.62 * m.scale + 0.72) - rightX * 1.38;
        const altZ = m.z + forwardZ * (1.62 * m.scale + 0.72) - rightZ * 1.38;
        if (!isOverRoadOrBuilding(altX, altZ, 0.35)) {
          mbX = altX;
          mbZ = altZ;
        } else {
          for (const rOff of [1.65, -1.65, 1.95, -1.95]) {
            for (const fOff of [0.35, 0.85, -0.15]) {
              const cx = m.x + forwardX * (1.62 * m.scale + fOff) + rightX * rOff;
              const cz = m.z + forwardZ * (1.62 * m.scale + fOff) + rightZ * rOff;
              if (!isOverRoadOrBuilding(cx, cz, 0.32)) {
                mbX = cx;
                mbZ = cz;
                break;
              }
            }
          }
        }
      }
      const mailbox = createMailbox(m.resident, textures);
      const mbY = openWorldTerrainHeight(mbX, mbZ);
      mailbox.position.set(mbX, mbY, mbZ);
      mailbox.rotation.y = m.rotY;
      group.add(mailbox);

      colliders.push(
        createCylinderCollider({
          id: `mailbox_col_${idx}`,
          cx: mbX,
          cz: mbZ,
          radius: 0.25,
          minY: mbY,
          maxY: mbY + 1.55,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      interactables.push({
        id: `mailbox_${m.resident}`,
        x: mbX,
        y: mbY,
        z: mbZ,
        radius: 1.85,
        consumed: false,
        prompt: {
          id: `mailbox_${m.resident}`,
          label: `Posta Kutusu: ${m.resident}`,
          sublabel: 'İsimliği oku',
          kind: 'mailbox',
        },
        storyTitle: `${m.resident}’ın Mantar Evi`,
        storyText: `Posta kutusunun üzerindeki ahşap çıkıntıda özenle kazınmış "${m.resident}" ismi yazıyor.`,
        zoneName: 'Yaşam Kasabası',
      });
    }
  });

  const isNearOpenWorldStairs = (x: number, z: number, pad = 0.85): boolean => {
    if (x >= 4.2 - pad && x <= 26.2 + pad && Math.abs(z - openWorldStairCenterZ(THREE.MathUtils.clamp(x, 5.5, 25.0))) < 2.8 + pad) {
      return true;
    }
    if (x >= 6.4 - pad && x <= 26.6 + pad && z >= 11.8 - pad && z <= 27.0 + pad) {
      return true;
    }
    return false;
  };

  // Coastal shrubs, wildflowers & sculpted cliffside boulders strictly clear of all stairs & wooden decks
  const mountainBushes: [number, number, number, number][] = [
    [2.0, 24.4, 1.15, 0x2f7649],
    [9.8, 28.4, 1.05, 0x3b8a57],
    [1.8, 17.6, 1.15, 0x459a62],
    // Bushes safely flanking S-curve staircase outside stair handrails
    [7.4, 6.2, 0.85, 0x3b8a57],
    [13.4, 8.2, 0.88, 0x459a62],
    [14.2, -3.4, 0.82, 0x2f7649],
    [19.8, -8.2, 0.88, 0x3b8a57],
    [22.6, -6.2, 0.78, 0x459a62],
    [22.4, 17.2, 0.82, 0x3b8a57],
    [14.5, 28.4, 0.88, 0x2f7649],
  ];
  mountainBushes.forEach(([tx, tz, sc, tint], idx) => {
    if (isNearOpenWorldStairs(tx, tz, 0.55 * sc)) return;
    const ty = openWorldTerrainHeight(tx, tz) - 0.08;
    const bush = createCoastalBush(sc, tint, idx % 2 === 0, textures.bushFoliage);
    bush.position.set(tx, ty, tz);
    bush.rotation.y = idx * 1.1;
    group.add(bush);
    colliders.push(
      createCylinderCollider({
        id: `mtn_bush_${idx}`,
        cx: tx,
        cz: tz,
        radius: 0.65 * sc,
        minY: ty,
        maxY: ty + 0.82 * sc,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Sculpted Granite Hilltop & Cliffside Boulders clear of stair corridors & landings
  const cliffRockGeo = new THREE.DodecahedronGeometry(1, 0);
  const cliffRockMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    bumpMap: textures.rockSurface,
    bumpScale: 0.08,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const cliffBoulders: [number, number, number][] = [
    [-4.8, -7.8, 1.4],
    [-6.2, 6.5, 1.5],
    [-3.5, 11.2, 1.3],
    [1.8, -9.2, 1.4],
    [9.4, -7.4, 1.35],
    [16.5, -9.2, 1.5],
    [1.4, 21.4, 1.35],
    [13.8, 28.8, 1.15],
    [22.4, 22.8, 1.15],
    [21.8, 9.2, 1.05],
  ];
  const cliffRocksInst = new THREE.InstancedMesh(cliffRockGeo, cliffRockMat, cliffBoulders.length);
  const boulderDummy = new THREE.Object3D();
  cliffBoulders.forEach(([rx, rz, rs], idx) => {
    const ry = openWorldTerrainHeight(rx, rz);
    boulderDummy.position.set(rx, ry - 0.25, rz);
    boulderDummy.rotation.set(idx * 0.5, idx * 1.1, idx * 0.3);
    boulderDummy.scale.set(rs * 1.35, rs * 0.85, rs * 1.1);
    boulderDummy.updateMatrix();
    cliffRocksInst.setMatrixAt(idx, boulderDummy.matrix);
    colliders.push(
      createCylinderCollider({
        id: `cliff_boulder_${idx}`,
        cx: rx,
        cz: rz,
        radius: rs * 1.05,
        minY: ry - rs,
        maxY: ry + rs * 0.62,
        walkableTop: true,
        steppable: false,
        cameraBlocking: true,
      }),
    );
  });
  cliffRocksInst.instanceMatrix.needsUpdate = true;
  cliffRocksInst.castShadow = true;
  cliffRocksInst.receiveShadow = true;
  cliffRocksInst.computeBoundingSphere();
  group.add(cliffRocksInst);

  [
    [20.6, 16.4, Math.PI * 0.5],
    [16.6, 22.6, Math.PI * 0.5],
    [12.2, 22.4, -Math.PI * 0.5],
  ].forEach(([lx, lz, rotY], idx) => {
    const ly = openWorldTerrainHeight(lx, lz);
    const lamp = createStreetLamp();
    lamp.position.set(lx, ly, lz);
    lamp.rotation.y = rotY;
    group.add(lamp);

    const hx = lx + Math.sin(rotY) * 0.42;
    const hz = lz + Math.cos(rotY) * 0.42;
    const hgy = openWorldTerrainHeight(hx, hz);
    streetLightAnchors.push({
      x: hx,
      y: ly + 2.78,
      z: hz,
      groundY: hgy,
      radius: 3.5,
      intensity: 2.8,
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
      rx: 0.50,
      rz: 0.42,
      rotY: rotY + 0.25,
      phase: 7.4 + idx * 0.85,
      isRoofDrip: true,
    });

    colliders.push(
      createCylinderCollider({
        id: `mtn_lamp_${idx}`,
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

  // 7. Large Concert Venue (Konser Yapmak İçin Büyük Bir Yer) facing central boardwalk
  const concertX = 66.5;
  const concertZ = -15.2;
  const concertVenue = createConcertVenue(textures);
  concertVenue.position.set(concertX, villageY, concertZ);
  group.add(concertVenue);

  colliders.push(
    createBoxCollider({
      id: 'concert_stage_deck',
      cx: concertX,
      cz: concertZ,
      halfW: 5.5,
      halfD: 3.1,
      minY: villageY - 0.6,
      maxY: villageY + 0.62,
      walkableTop: true,
      steppable: false,
      cameraBlocking: false,
    }),
  );
  for (let s = 0; s < 4; s++) {
    const treadTop = 0.17 + s * 0.13;
    const treadZ = concertZ + 4.02 - s * 0.32;
    colliders.push(
      createBoxCollider({
        id: `concert_stage_step_${s}`,
        cx: concertX,
        cz: treadZ,
        halfW: 1.38,
        halfD: 0.22,
        minY: villageY - 0.5,
        maxY: villageY + treadTop,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );
  }
  [-4.15, 4.15].forEach((bx, bIdx) => {
    colliders.push(
      createBoxCollider({
        id: `concert_barrier_${bIdx}`,
        cx: concertX + bx,
        cz: concertZ + 3.85,
        halfW: 1.05,
        halfD: 0.25,
        minY: villageY,
        maxY: villageY + 0.92,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });
  [-3.70, 3.70].forEach((sx, sIdx) => {
    colliders.push(
      createBoxCollider({
        id: `concert_speaker_${sIdx}`,
        cx: concertX + sx,
        cz: concertZ + 0.55,
        halfW: 0.60,
        halfD: 0.48,
        minY: villageY + 0.62,
        maxY: villageY + 2.86,
        walkableTop: false,
        cameraBlocking: true,
      }),
    );
  });
  [-2.05, 2.05].forEach((mx, mIdx) => {
    colliders.push(
      createBoxCollider({
        id: `concert_monitor_${mIdx}`,
        cx: concertX + mx,
        cz: concertZ + 2.18,
        halfW: 0.46,
        halfD: 0.28,
        minY: villageY + 0.62,
        maxY: villageY + 1.02,
        rotY: mx < 0 ? 0.22 : -0.22,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Red drum kit, microphone stand, truss towers & starry backdrop curtain colliders
  colliders.push(
    createBoxCollider({
      id: 'concert_drums',
      cx: concertX,
      cz: concertZ - 0.35,
      halfW: 1.08,
      halfD: 0.65,
      minY: villageY + 0.62,
      maxY: villageY + 1.95,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createCylinderCollider({
      id: 'concert_mic',
      cx: concertX,
      cz: concertZ + 2.05,
      radius: 0.22,
      minY: villageY + 0.62,
      maxY: villageY + 2.10,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'concert_backdrop_curtain',
      cx: concertX,
      cz: concertZ - 2.18,
      halfW: 4.35,
      halfD: 0.18,
      minY: villageY + 0.62,
      maxY: villageY + 4.65,
      walkableTop: false,
      cameraBlocking: true,
    }),
  );
  [-4.45, 4.45].forEach((tx, tIdx) => {
    colliders.push(
      createBoxCollider({
        id: `concert_truss_${tIdx}`,
        cx: concertX + tx,
        cz: concertZ + 0.15,
        halfW: 0.28,
        halfD: 0.28,
        minY: villageY + 0.62,
        maxY: villageY + 5.15,
        walkableTop: false,
        cameraBlocking: false,
      }),
      createBoxCollider({
        id: `concert_rear_truss_${tIdx}`,
        cx: concertX + tx,
        cz: concertZ - 2.25,
        halfW: 0.22,
        halfD: 0.22,
        minY: villageY + 0.62,
        maxY: villageY + 4.85,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Concert Audience Wooden Benches (Solid Colliders + Interactive Bench Spots facing stage!)
  [4.9, 6.8, 8.7].forEach((bz, rowIdx) => {
    [-2.85, 2.85].forEach((bx, colIdx) => {
      const wx = concertX + bx;
      const wz = concertZ + bz;
      colliders.push(
        createBoxCollider({
          id: `concert_bench_${rowIdx}_${colIdx}`,
          cx: wx,
          cz: wz,
          halfW: 1.60,
          halfD: 0.28,
          minY: villageY,
          maxY: villageY + 0.52,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      [-0.75, 0.75].forEach((subX, subIdx) => {
        const spot: BenchSpot = {
          id: `concert_seat_${rowIdx}_${colIdx}_${subIdx}`,
          x: wx + subX,
          y: villageY + 0.49,
          z: wz,
          yaw: Math.PI,
          isConcertSeat: true,
          isWideBench: true,
          colliderId: `concert_bench_${rowIdx}_${colIdx}`,
          occupiedBy: null,
          companionOccupiedBy: null,
          permissionGrantedBy: null,
        };
        benches.push(spot);
        interactables.push({
          id: spot.id,
          x: spot.x,
          y: villageY,
          z: spot.z,
          radius: 1.85,
          consumed: false,
          prompt: {
            id: spot.id,
            label: 'Konser Bankına Otur',
            sublabel: 'Sahneyi izle',
            kind: 'bench',
          },
          storyTitle: 'Konser Alanı',
          storyText: 'Sahnenin önündeki ahşap banka oturup kasaba konserini izlemeye başladın.',
          zoneName: 'Yaşam Kasabası',
          benchSpot: spot,
        });
      });
    });
  });

  // 8. Street Lamps (Sokak Lambaları — clear of stairs and branch paths, standing cleanly on sand/grass)
  const lampSpecs: [number, number, number][] = [
    [5.2, -2.55, 0],
    [5.2, 2.55, Math.PI],
    [27.4, -2.55, 0],
    [27.4, 2.55, Math.PI],
    [32.4, -2.25, 0],
    [40.5, -2.25, 0],
    [60.8, -2.25, 0],
    [70.0, -2.25, 0],
    [32.4, 2.25, Math.PI],
    [40.5, 2.25, Math.PI],
    [59.0, 2.25, Math.PI],
    [69.0, 2.25, Math.PI],
    [30.0, 12.45, Math.PI],
    [50.0, 12.45, Math.PI],
    [70.0, 12.45, Math.PI],
  ];
  lampSpecs.forEach(([lx, lz, lrot], idx) => {
    const lamp = createStreetLamp();
    const ly = openWorldTerrainHeight(lx, lz);
    lamp.position.set(lx, ly, lz);
    lamp.rotation.y = lrot;
    group.add(lamp);

    const hx = lx + Math.sin(lrot) * 0.42;
    const hz = lz + Math.cos(lrot) * 0.42;
    const hgy = openWorldTerrainHeight(hx, hz);

    streetLightAnchors.push({
      x: hx,
      y: ly + 2.78,
      z: hz,
      groundY: hgy,
      radius: 3.7,
      intensity: 2.95,
      color: 0xffd180,
    });

    const sideX = Math.cos(lrot) * 0.09;
    const sideZ = -Math.sin(lrot) * 0.09;
    roofDrips.push(
      { x: hx + sideX, z: hz + sideZ, roofY: ly + 2.86, groundY: hgy },
      { x: hx - sideX, z: hz - sideZ, roofY: ly + 2.86, groundY: hgy },
    );
    puddles.push({
      x: hx,
      y: hgy + 0.012,
      z: hz,
      rx: 0.52,
      rz: 0.44,
      rotY: lrot + 0.32,
      phase: 11.2 + idx * 0.79,
      isRoofDrip: true,
    });

    colliders.push(
      createCylinderCollider({
        id: `street_lamp_${idx}`,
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

  // Town road puddles + Beach-bound rainwater runoff streams (Yaşam Kasabası -> Yaşam Sahili)
  const openRoadPuddles: [number, number, number, number][] = [
    [29.5, -0.8, 0.95, 0.72],
    [34.2, 0.9, 1.05, 0.80],
    [39.8, -0.5, 0.88, 0.66],
    [45.8, -1.6, 1.02, 0.74],
    [48.2, 2.8, 1.15, 0.85],
    [52.6, -2.4, 0.98, 0.76],
    [54.2, 1.4, 1.10, 0.82],
    [59.5, -0.6, 0.94, 0.72],
    [65.2, 0.8, 1.06, 0.78],
    [71.8, -0.9, 0.92, 0.70],
    [75.4, 1.2, 0.88, 0.68],
    [42.0, 14.5, 0.82, 0.64],
    [42.2, 19.2, 0.76, 0.58],
    [35.6, -4.8, 0.84, 0.65],
    [66.4, -5.6, 0.96, 0.74],
    [4.2, 0.8, 0.76, 0.60],
  ];
  openRoadPuddles.forEach(([px, pz, rx, rz], pIdx) => {
    puddles.push({
      x: px,
      y: openWorldTerrainHeight(px, pz) + (Math.hypot(px - 50, pz) < 6.5 ? 0.095 : 0.015),
      z: pz,
      rx,
      rz,
      rotY: (pIdx * 0.83) % Math.PI,
      phase: pIdx * 1.17,
    });
  });

  const buildBeachRunoffPath = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    snakeAmp: number,
    snakeCycles: number,
    phase: number,
  ): WaterFlowPathPoint[] => {
    const pts: WaterFlowPathPoint[] = [];
    const steps = 24;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const perpX = -dz / len;
    const perpZ = dx / len;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const env = Math.sin(t * Math.PI);
      const snakeOff = Math.sin(t * Math.PI * snakeCycles + phase) * snakeAmp * env;
      const px = THREE.MathUtils.lerp(x0, x1, t) + perpX * snakeOff;
      const pz = THREE.MathUtils.lerp(z0, z1, t) + perpZ * snakeOff;
      const py = Math.max(-0.34, openWorldTerrainHeight(px, pz));
      pts.push({ x: px, y: py, z: pz });
    }
    return pts;
  };
  const openFlowStreams: WaterFlowPathPoint[][] = [
    buildBeachRunoffPath(29.5, -0.8, 28.8, 21.0, 0.85, 3.6, 0.4),
    buildBeachRunoffPath(34.2, 0.9, 34.9, 21.2, 0.78, 3.8, 1.9),
    buildBeachRunoffPath(40.4, 2.2, 41.2, 21.2, 0.74, 3.6, 1.3),
    buildBeachRunoffPath(48.2, 2.8, 48.6, 21.2, 0.72, 3.4, 0.8),
    buildBeachRunoffPath(54.2, 1.4, 56.2, 21.2, 0.82, 3.8, 2.5),
    buildBeachRunoffPath(60.6, 1.9, 61.8, 21.0, 0.76, 3.6, 1.7),
    buildBeachRunoffPath(65.2, 0.8, 67.8, 20.4, 0.76, 3.6, 1.1),
    buildBeachRunoffPath(75.4, 1.2, 88.8, 6.4, 0.68, 3.4, 0.6),
    buildBeachRunoffPath(71.8, -0.9, 87.8, -7.8, 0.65, 3.5, 2.2),
  ];

  // 9. Wooden Town & Beach Benches (Yolların hemen kenarında kum üzerinde banklar)
  const benchSpecs: [number, number, number][] = [
    [43.8, 2.32, Math.PI],
    [56.2, 2.32, Math.PI],
    [47.55, -8.4, Math.PI * 0.5],
    [28.4, 12.68, 0],
    [52.2, 12.68, 0],
    [65.4, 12.68, 0],
    [72.8, 12.68, 0],
  ];
  benchSpecs.forEach(([bx, bz, brot], idx) => {
    const benchMesh = createWoodenBench(textures);
    const by = openWorldTerrainHeight(bx, bz) + 0.04;
    benchMesh.position.set(bx, by, bz);
    benchMesh.rotation.y = brot;
    group.add(benchMesh);

    colliders.push(
      createBoxCollider({
        id: `town_bench_col_${idx}`,
        cx: bx,
        cz: bz,
        halfW: 0.88,
        halfD: 0.28,
        minY: by,
        maxY: by + 0.55,
        rotY: brot,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );

    const spot: BenchSpot = {
      id: `town_bench_${idx}`,
      x: bx,
      y: by + 0.46,
      z: bz,
      yaw: brot,
      isWideBench: true,
      colliderId: `town_bench_col_${idx}`,
      occupiedBy: null,
      companionOccupiedBy: null,
      permissionGrantedBy: null,
    };
    benches.push(spot);
    interactables.push({
      id: spot.id,
      x: bx,
      y: by,
      z: bz,
      radius: 1.9,
      consumed: false,
      prompt: {
        id: spot.id,
        label: 'Banka Otur',
        sublabel: 'Dinlen ve etrafı izle',
        kind: 'bench',
      },
      storyTitle: 'Ahşap Bank',
      storyText: 'Deniz esintisi eşliğinde biraz soluklandın.',
      zoneName: bz > 9.5 ? 'Yaşam Sahili' : 'Yaşam Kasabası',
      benchSpot: spot,
    });
  });

  // 10. Small Harbor Pier (flush with coastal promenade at z = 12.2) & Fishing Boats
  const harborX = 42.0;
  const harborStartZ = 12.2;
  const pier = createHarborPier(textures);
  pier.position.set(harborX, villageY + 0.008, harborStartZ);
  group.add(pier);

  colliders.push(
    createBoxCollider({
      id: 'harbor_pier_deck',
      cx: harborX,
      cz: harborStartZ + 5.8,
      halfW: 1.7,
      halfD: 5.8,
      minY: villageY - 0.5,
      maxY: villageY + 0.098,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    }),
    // Built-in crate, barrel & lantern post on Harbor Pier
    createBoxCollider({
      id: 'harbor_pier_crate',
      cx: harborX + 1.05,
      cz: harborStartZ + 3.2,
      halfW: 0.34,
      halfD: 0.34,
      minY: villageY + 0.05,
      maxY: villageY + 0.72,
      rotY: 0.25,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createCylinderCollider({
      id: 'harbor_pier_barrel',
      cx: harborX + 1.12,
      cz: harborStartZ + 4.1,
      radius: 0.30,
      minY: villageY + 0.05,
      maxY: villageY + 0.85,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createCylinderCollider({
      id: 'harbor_pier_lamp',
      cx: harborX - 1.35,
      cz: harborStartZ + 10.9,
      radius: 0.20,
      minY: villageY + 0.05,
      maxY: villageY + 2.8,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Rain drips & small puddle on pier planks beneath Harbor Pier lantern
  const pierLampHx = harborX - 1.35 + 0.42 * 0.86;
  const pierLampHz = harborStartZ + 10.9;
  const pierDeckY = villageY + 0.09;
  roofDrips.push(
    { x: pierLampHx, z: pierLampHz - 0.08, roofY: pierDeckY + 2.86 * 0.86, groundY: pierDeckY },
    { x: pierLampHx, z: pierLampHz + 0.08, roofY: pierDeckY + 2.86 * 0.86, groundY: pierDeckY },
  );
  puddles.push({
    x: pierLampHx,
    y: pierDeckY + 0.004,
    z: pierLampHz,
    rx: 0.45,
    rz: 0.39,
    rotY: 0.4,
    phase: 23.4,
    isRoofDrip: true,
  });

  // Pier mooring bollards along left & right edges
  for (let pz = 0.8; pz <= 11.2; pz += 2.6) {
    [-1.45, 1.45].forEach((px, pIdx) => {
      colliders.push(
        createCylinderCollider({
          id: `harbor_bollard_${pz.toFixed(1)}_${pIdx}`,
          cx: harborX + px,
          cz: harborStartZ + pz,
          radius: 0.20,
          minY: villageY + 0.05,
          maxY: villageY + 0.45,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    });
  }

  // Extra Solid Wooden Buckets & Crates around Harbor, Cafe, Boutique & Plaza
  const bucketCoords: [number, number][] = [
    [40.4, 11.6],
    [43.6, 11.8],
    [33.2, -7.8],
    [38.8, 4.2],
    [60.8, -11.4],
  ];
  bucketCoords.forEach(([bx, bz], idx) => {
    const by = openWorldTerrainHeight(bx, bz) + 0.04;
    const bucket = createWoodenBucket(textures);
    bucket.position.set(bx, by, bz);
    group.add(bucket);
    colliders.push(
      createCylinderCollider({
        id: `village_bucket_${idx}`,
        cx: bx,
        cz: bz,
        radius: 0.28,
        minY: by,
        maxY: by + 0.52,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  const crateCoords: [number, number, number][] = [
    [40.6, 13.0, 0.22],
    [43.2, 16.4, -0.35],
    [32.6, -7.2, 0.15],
    [59.4, 4.4, 0.4],
    [60.2, -11.9, -0.15],
  ];
  crateCoords.forEach(([cx, cz, crot], idx) => {
    const cy = openWorldTerrainHeight(cx, cz) + 0.04;
    const crate = createWoodenCrate(textures, 0.62);
    crate.position.set(cx, cy, cz);
    crate.rotation.y = crot;
    group.add(crate);
    colliders.push(
      createBoxCollider({
        id: `village_crate_${idx}`,
        cx,
        cz,
        halfW: 0.34,
        halfD: 0.34,
        minY: cy,
        maxY: cy + 0.70,
        rotY: crot,
        walkableTop: true,
        steppable: false,
        cameraBlocking: false,
      }),
    );
  });

  const boatSpecs: {
    x: number;
    z: number;
    rotY: number;
    color: number;
    phase: number;
    boardX: number;
    boardZ: number;
    seaX: number;
    seaZ: number;
  }[] = [
    {
      x: 38.6,
      z: 19.6,
      rotY: 0.25,
      color: 0x2563eb,
      phase: 0.0,
      boardX: 40.6,
      boardZ: 19.6,
      seaX: 31.5,
      seaZ: 28.5,
    },
    {
      x: 33.4,
      z: 20.6,
      rotY: -0.35,
      color: 0xe11d48,
      phase: 1.7,
      boardX: 36.2,
      boardZ: 19.5,
      seaX: 25.5,
      seaZ: 29.0,
    },
    {
      x: 36.2,
      z: 24.8,
      rotY: 1.35,
      color: 0x0d9488,
      phase: 3.1,
      boardX: 38.5,
      boardZ: 22.0,
      seaX: 36.2,
      seaZ: 24.8,
    },
  ];
  const fishingBoats: FishingBoatRig[] = [];
  const sailboats: SailboatSlot[] = [];
  boatSpecs.forEach((bs, idx) => {
    const built = createFishingBoat(textures, bs.color, 0xfef3c7);
    built.boat.position.set(bs.x, -0.38, bs.z);
    built.boat.rotation.y = bs.rotY;
    group.add(built.boat);

    const boatCollider = createCylinderCollider({
      id: `fishing_boat_${idx}`,
      cx: bs.x,
      cz: bs.z,
      radius: 1.35,
      minY: -0.6,
      maxY: 0.55,
      walkableTop: true,
      steppable: true,
      cameraBlocking: false,
    });
    colliders.push(boatCollider);

    const rig: FishingBoatRig = {
      root: built.boat,
      baseY: -0.38,
      baseRotZ: 0,
      phase: bs.phase,
      fishingRodPivot: built.fishingRodPivot,
      caughtFish: built.caughtFish,
    };
    fishingBoats.push(rig);

    if (idx < 2) {
      sailboats.push({
        id: `sailboat_${idx}`,
        rig,
        collider: boatCollider,
        dockX: bs.x,
        dockZ: bs.z,
        dockYaw: bs.rotY,
        boardX: bs.boardX,
        boardZ: bs.boardZ,
        seaX: bs.seaX,
        seaZ: bs.seaZ,
        currentX: bs.x,
        currentZ: bs.z,
        currentYaw: bs.rotY,
        occupiedBy: null,
      });
    }
  });

  // 11. Beach Sunbathing Towels on Yaşam Sahili warm sand
  const towelSpecs: [number, number, number, number][] = [
    [31.5, 13.4, 0.12, 0xfb7185],
    [35.0, 13.6, -0.08, 0x38bdf8],
    [58.5, 13.4, 0.15, 0xfbbf24],
    [62.2, 13.5, -0.1, 0x34d399],
  ];
  const towels = towelSpecs.map(([tx, tz, trot, col], idx) => {
    const ty = openWorldTerrainHeight(tx, tz);
    const towel = createBeachTowel(col);
    towel.position.set(tx, ty + 0.01, tz);
    towel.rotation.y = trot;
    group.add(towel);
    return { id: `towel_${idx}`, x: tx, y: ty, z: tz, yaw: trot, occupiedBy: null };
  });

  // Beach Ball for NPCs playing together on the sandy beach clearing
  const playBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 }),
  );
  playBall.castShadow = true;
  playBall.visible = false;
  group.add(playBall);

  // 12. Realistic Tropical Palm Trees (strictly planted on curved warm beach sand, never on wooden roads)
  const palmSpecs: [number, number, number, number, number][] = [
    [22.0, 10.6, 1.15, 0.22, 0.2],
    [30.5, 14.0, 1.25, 0.18, -0.4],
    [48.5, 13.4, 1.15, 0.20, 0.8],
    [55.5, 13.4, 1.22, 0.24, 1.4],
    [68.5, 13.2, 1.18, 0.16, -0.9],
    [80.2, 8.8, 1.30, 0.22, 0.5],
    [84.5, 1.5, 1.15, 0.18, -1.1],
    [83.6, -10.2, 1.28, 0.20, 2.2],
    [79.2, -18.0, 1.20, 0.18, -0.6],
    [69.5, -19.8, 1.15, 0.16, 1.2],
    [51.0, -20.5, 1.25, 0.20, 0.3],
    [36.0, -18.2, 1.18, 0.17, -1.5],
    [32.5, -8.2, 1.05, 0.14, 0.9],
    [43.2, -8.8, 1.08, 0.15, -0.3],
    [41.4, -6.2, 1.12, 0.16, 2.1],
    [72.2, -9.8, 1.10, 0.14, -2.0],
    [45.8, 8.2, 1.05, 0.15, 1.1],
    [54.2, 8.2, 1.08, 0.15, -1.2],
    [65.5, 8.6, 1.12, 0.17, 0.4],
    [22.4, 7.6, 1.02, 0.14, -0.8],
  ];
  interface OpenChoppableTree {
    id: string;
    x: number;
    y: number;
    z: number;
    baseRotY: number;
    scale: number;
    mesh: THREE.Group;
    stump: THREE.Group | null;
    shakeTimer: number;
    cutUntil: number;
  }
  const openChoppableTrees: OpenChoppableTree[] = [];
  let openLastElapsed = 0;

  palmSpecs.forEach(([px, pz, pScale, lean, rotY], idx) => {
    if (isOverRoadOrBuilding(px, pz, 0.48)) return;
    const palm = createPalmTree(pScale, lean, textures);
    const py = openWorldTerrainHeight(px, pz) - 0.12;
    palm.position.set(px, py, pz);
    palm.rotation.y = rotY;
    group.add(palm);

    openChoppableTrees.push({
      id: `open_palm_${idx}`,
      x: px,
      y: py + 0.12,
      z: pz,
      baseRotY: rotY,
      scale: pScale,
      mesh: palm,
      stump: null,
      shakeTimer: 0,
      cutUntil: 0,
    });

    // Rain droplets falling from palm fronds & shallow puddle forming beneath each tree
    const canopyY = py + 4.25 * pScale;
    const frondRad = 1.38 * pScale;
    [0.5, 2.7].forEach((aOff, dIdx) => {
      const a = rotY + aOff;
      const dx = px + Math.sin(a) * frondRad;
      const dz = pz + Math.cos(a) * frondRad;
      const gy = openWorldTerrainHeight(dx, dz);
      roofDrips.push({ x: dx, z: dz, roofY: canopyY, groundY: gy, isTree: true });
      if (dIdx === 0) {
        puddles.push({
          x: dx * 0.65 + px * 0.35,
          y: gy + 0.008,
          z: dz * 0.65 + pz * 0.35,
          rx: 0.62 * pScale,
          rz: 0.52 * pScale,
          rotY: (idx * 0.75) % Math.PI,
          phase: idx * 1.15,
          isRoofDrip: true,
        });
      }
    });

    colliders.push(
      createCylinderCollider({
        id: `palm_trunk_${idx}`,
        cx: px,
        cz: pz,
        radius: 0.28 * pScale,
        minY: py,
        maxY: py + 4.5 * pScale,
        walkableTop: false,
        cameraBlocking: true,
      }),
    );
  });

  // 13. Green Hilltop, Stair-Edge & Mountain Grass Tufts + Wildflowers (never on sheer rock cliffs or wooden steps!)
  const isGreenTurf = (gx: number, gz: number): boolean => {
    if (gx > 23.6) return false;
    if (gx < 5.5 && Math.abs(gz) < 2.2) return false;
    // Keep grass right outside the S-curve stair boards (|z - scz| >= 2.2), never on the treads!
    if (gx >= 5.3 && gx < 25.2 && gz <= 10.5 && Math.abs(gz - openWorldStairCenterZ(gx)) < 2.2) {
      return false;
    }
    if (gx >= 17.2 && gz < 12.0) return false;
    // Avoid growing directly inside mountain stair footprints, landings & house approach decks
    if (gx >= 16.6 && gx <= 25.6 && gz >= 11.6 && gz <= 15.2) return false;
    if (gx >= 16.6 && gx <= 20.4 && gz >= 12.8 && gz <= 27.0) return false;
    if (gx >= 14.0 && gx <= 17.8 && gz >= 17.8 && gz <= 21.0) return false;
    if (gx >= 6.0 && gx <= 19.8 && gz >= 23.4 && gz <= 27.0) return false;
    if (gx >= 6.0 && gx <= 11.8 && gz >= 15.0 && gz <= 26.8) return false;
    if (isOverRoadOrBuilding(gx, gz, 0.55)) return false;
    return true;
  };

  const grassCount = 1650;
  const grassGeo = createGrassTuftGeometry();
  const grassMat = createAnimatedGrassMaterial(oceanUniforms);
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassInst.receiveShadow = true;
  grassInst.castShadow = false;
  const dummy = new THREE.Object3D();
  const gColor = new THREE.Color();
  let placedGrass = 0;
  let grassAttempts = 0;
  while (placedGrass < grassCount && grassAttempts < 24000) {
    grassAttempts++;
    const gx = -8.0 + Math.random() * 32.0;
    const gz = -15.0 + Math.random() * 44.5;
    if (!isGreenTurf(gx, gz)) continue;
    const gy = openWorldTerrainHeight(gx, gz);
    if (gy < 1.55 || gy > 10.0) continue;
    const gSlope =
      Math.hypot(openWorldTerrainHeight(gx + 0.5, gz) - gy, openWorldTerrainHeight(gx, gz + 0.5) - gy) / 0.5;
    if (gSlope > 0.28) continue;

    dummy.position.set(gx, gy - 0.03, gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const sc = 0.8 + Math.random() * 0.55;
    dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.45), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    gColor.setHSL(0.38 + (Math.random() - 0.5) * 0.05, 0.52, 0.36 + Math.random() * 0.14);
    grassInst.setColorAt(placedGrass, gColor);
    placedGrass++;
  }
  const openStandardGrass = Math.min(720, placedGrass);
  grassInst.count = openStandardGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  const flowerCount = 360;
  const flowerGeo = new THREE.DodecahedronGeometry(0.095, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    emissive: 0x2a1810,
    emissiveIntensity: 0.1,
  });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const palette = [0xfef08a, 0xfb7185, 0x67e8f9, 0xfbbf24, 0xf9a8d4];
  let placedFlowers = 0;
  let flowerAttempts = 0;
  while (placedFlowers < flowerCount && flowerAttempts < 9000) {
    flowerAttempts++;
    const fx = -7.0 + Math.random() * 30.5;
    const fz = -14.0 + Math.random() * 43.0;
    if (!isGreenTurf(fx, fz)) continue;
    const fy = openWorldTerrainHeight(fx, fz);
    if (fy < 1.55) continue;
    const fSlope =
      Math.hypot(openWorldTerrainHeight(fx + 0.5, fz) - fy, openWorldTerrainHeight(fx, fz + 0.5) - fy) / 0.5;
    if (fSlope > 0.28) continue;
    dummy.position.set(fx, fy + 0.22, fz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(1.0, 0.65, 1.0);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    gColor.setHex(palette[placedFlowers % palette.length]);
    flowerInst.setColorAt(placedFlowers, gColor);
    placedFlowers++;
  }
  const openStandardFlowers = Math.min(120, placedFlowers);
  flowerInst.count = openStandardFlowers;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  group.add(flowerInst);

  // Extra lush shrubs & fluttering butterflies/bugs revealed when grassDetail === 'extra'
  const extraBushGroup = new THREE.Group();
  extraBushGroup.visible = false;
  const extraBushCoords: [number, number, number, number][] = [
    [-4.2, -3.8, 0.9, 0x3b8a57],
    [-2.5, 4.6, 0.85, 0x459a62],
    [1.8, -6.2, 0.95, 0x2f7649],
    [4.4, 5.4, 0.88, 0x3b8a57],
    [11.2, 4.8, 0.92, 0x459a62],
    [14.2, -4.4, 0.86, 0x2f7649],
    [18.8, -5.2, 0.9, 0x3b8a57],
    [6.8, 10.6, 0.85, 0x459a62],
    [21.8, 22.2, 0.90, 0x2f7649],
    [5.8, 28.6, 0.88, 0x3b8a57],
    [2.4, 15.2, 0.84, 0x459a62],
    [8.2, 28.4, 0.94, 0x2f7649],
    [19.2, 10.4, 0.82, 0x3b8a57],
    [22.4, -2.5, 0.86, 0x459a62],
  ];
  extraBushCoords.forEach(([bx, bz, sc, tint], idx) => {
    if (isOverRoadOrBuilding(bx, bz, 0.75) || isNearOpenWorldStairs(bx, bz, 0.75)) return;
    const by = openWorldTerrainHeight(bx, bz) - 0.07;
    const bush = createCoastalBush(sc, tint, idx % 2 === 0, textures.bushFoliage);
    bush.position.set(bx, by, bz);
    bush.rotation.y = idx * 1.3;
    extraBushGroup.add(bush);
  });
  group.add(extraBushGroup);

  const openInsectSpots: { x: number; y: number; z: number; phase: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const ix = -6.0 + ((i * 19.7) % 30.0);
    const iz = -13.0 + ((i * 23.3) % 41.0);
    const iy = Math.max(1.5, openWorldTerrainHeight(ix, iz)) + 0.55 + (i % 4) * 0.25;
    openInsectSpots.push({ x: ix, y: iy, z: iz, phase: i * 0.77 });
  }
  const openInsects = createFlutteringInsects(openInsectSpots);
  group.add(openInsects.mesh);

  // 14. Clothed Bee-Folk Villagers (18 residents + Cafe Barista + Boutique Keeper = 20 total pool)
  const villagerAppearances: {
    name: string;
    outfitColor: number;
    accentColor: number;
    hatColor?: number;
    startX: number;
    startZ: number;
  }[] = [
    { name: 'Balca', outfitColor: 0xd97706, accentColor: 0xfef08a, hatColor: 0xfde68a, startX: 30.5, startZ: -2.5 },
    { name: 'Polen', outfitColor: 0xec4899, accentColor: 0xfce7f3, startX: 43.2, startZ: -1.5 },
    { name: 'Vızvız', outfitColor: 0x0d9488, accentColor: 0x99f6e4, hatColor: 0x1e293b, startX: 42.0, startZ: 14.5 },
    { name: 'Mimoza', outfitColor: 0x7c3aed, accentColor: 0xddd6fe, startX: 60.5, startZ: -10.5 },
    { name: 'Papatya', outfitColor: 0x0284c7, accentColor: 0xe0f2fe, hatColor: 0xfef3c7, startX: 54.5, startZ: 1.5 },
    { name: 'Zefir', outfitColor: 0x059669, accentColor: 0xa7f3d0, startX: 73.5, startZ: -1.5 },
    { name: 'Kovan', outfitColor: 0xdc2626, accentColor: 0xfee2e2, startX: 32.8, startZ: 2.0 },
    { name: 'Çiğdem', outfitColor: 0xf43f5e, accentColor: 0xffe4e6, startX: 51.5, startZ: -6.5 },
    { name: 'Tarçın', outfitColor: 0xb45309, accentColor: 0xfde68a, hatColor: 0x78350f, startX: 65.0, startZ: 1.5 },
    { name: 'Nektar', outfitColor: 0xeab308, accentColor: 0xfef9c3, hatColor: 0xfde047, startX: 46.8, startZ: -13.2 },
    { name: 'Petek', outfitColor: 0x2563eb, accentColor: 0xdbeafe, startX: 68.5, startZ: -12.0 },
    { name: 'Melis', outfitColor: 0xdb2777, accentColor: 0xfce7f3, hatColor: 0xfbcfe8, startX: 38.2, startZ: -14.8 },
    { name: 'Arda', outfitColor: 0x0891b2, accentColor: 0xcffafe, startX: 40.5, startZ: 6.5 },
    { name: 'Lale', outfitColor: 0xe11d48, accentColor: 0xffe4e6, hatColor: 0xffffff, startX: 58.2, startZ: 12.6 },
    { name: 'Sedir', outfitColor: 0x65a30d, accentColor: 0xecfccb, startX: 27.5, startZ: -9.5 },
    { name: 'Yonca', outfitColor: 0x10b981, accentColor: 0xd1fae5, startX: 16.5, startZ: 18.0 },
    { name: 'Badem', outfitColor: 0x8b5cf6, accentColor: 0xede9fe, hatColor: 0xfde68a, startX: 70.5, startZ: 10.5 },
    { name: 'Defne', outfitColor: 0x14b8a6, accentColor: 0xccfbf1, startX: 48.0, startZ: 11.2 },
  ];

  const npcs: BeeNpcAgent[] = [];
  villagerAppearances.forEach((v, idx) => {
    const rig = createBeeFolkModel({
      outfitColor: v.outfitColor,
      accentColor: v.accentColor,
      hatColor: v.hatColor,
      scale: 0.96,
    });
    const y = openWorldTerrainHeight(v.startX, v.startZ);
    rig.root.position.set(v.startX, y, v.startZ);
    group.add(rig.root);

    const home = residentHomes.find((h) => h.residentName === v.name);
    const agent: BeeNpcAgent = {
      id: `npc_${v.name}`,
      name: v.name,
      role: 'Kasaba Sakini',
      rig,
      x: v.startX,
      y,
      z: v.startZ,
      yaw: idx * 0.9,
      state: 'wander',
      timer: 1.5 + idx * 0.8,
      targetX: 50 + (Math.random() - 0.5) * 14,
      targetZ: (Math.random() - 0.5) * 8,
      walkPhase: Math.random() * 6,
      home,
      dialogueLines: RESIDENT_DIALOGUES[v.name] ?? ['Merhaba Valatine!'],
      lineCursor: 0,
    };
    npcs.push(agent);

    interactables.push({
      id: agent.id,
      x: v.startX,
      y,
      z: v.startZ,
      radius: 2.2,
      consumed: false,
      npcAgent: agent,
      prompt: {
        id: agent.id,
        label: `${v.name} ile Konuş`,
        sublabel: 'Arı Kasabalısı',
        kind: 'npc',
      },
      storyTitle: v.name,
      storyText: agent.dialogueLines[0],
      zoneName: 'Yaşam Kasabası',
    });
  });

  // Barista Bee behind Mushroom Cafe Counter & Tailor Bee inside Yaşam Butiği
  const baristaRig = createBeeFolkModel({
    outfitColor: 0x78350f,
    accentColor: 0xfef3c7,
    hatColor: 0xffffff,
    scale: 0.94,
  });
  const baristaPos = { x: 35.5, y: villageY + 0.08, z: -11.68 };
  baristaRig.root.position.set(baristaPos.x, baristaPos.y, baristaPos.z);
  group.add(baristaRig.root);
  const baristaAgent: BeeNpcAgent = {
    id: 'npc_Seker',
    name: 'Şeker',
    role: 'Mantar Kafe Baristası',
    rig: baristaRig,
    x: baristaPos.x,
    y: baristaPos.y,
    z: baristaPos.z,
    yaw: 0,
    state: 'stationary_vendor',
    timer: 999,
    targetX: baristaPos.x,
    targetZ: baristaPos.z,
    walkPhase: 0,
    vendorKind: 'cafe',
    vendorHomeYaw: 0,
    dialogueLines: RESIDENT_DIALOGUES['Şeker'],
    lineCursor: 0,
  };
  npcs.push(baristaAgent);
  interactables.push({
    id: baristaAgent.id,
    x: baristaPos.x,
    y: villageY,
    z: baristaPos.z + 0.85,
    radius: 2.25,
    consumed: false,
    npcAgent: baristaAgent,
    prompt: {
      id: baristaAgent.id,
      label: 'Şeker ile Konuş',
      sublabel: 'Barista · Sohbet Et & Sipariş Ver',
      kind: 'npc',
    },
    storyTitle: 'Şeker',
    storyText: RESIDENT_DIALOGUES['Şeker'][0],
    zoneName: 'Yaşam Kasabası',
  });

  const shopkeeperRig = createBeeFolkModel({
    outfitColor: 0xbe185d,
    accentColor: 0xfde047,
    scale: 0.94,
  });
  const shopkeeperPos = { x: 35.82, y: villageY + 0.08, z: 7.98 };
  shopkeeperRig.root.position.set(shopkeeperPos.x, shopkeeperPos.y, shopkeeperPos.z);
  shopkeeperRig.root.rotation.y = Math.PI - 0.32;
  group.add(shopkeeperRig.root);
  const shopkeeperAgent: BeeNpcAgent = {
    id: 'npc_Ipek',
    name: 'İpek',
    role: 'Butik Tasarımcısı',
    rig: shopkeeperRig,
    x: shopkeeperPos.x,
    y: shopkeeperPos.y,
    z: shopkeeperPos.z,
    yaw: Math.PI - 0.32,
    state: 'stationary_vendor',
    timer: 999,
    targetX: shopkeeperPos.x,
    targetZ: shopkeeperPos.z,
    walkPhase: 0,
    vendorKind: 'shop',
    vendorHomeYaw: Math.PI - 0.32,
    dialogueLines: RESIDENT_DIALOGUES['İpek'],
    lineCursor: 0,
  };
  npcs.push(shopkeeperAgent);
  interactables.push({
    id: shopkeeperAgent.id,
    x: shopkeeperPos.x,
    y: villageY,
    z: shopkeeperPos.z - 0.85,
    radius: 2.25,
    consumed: false,
    npcAgent: shopkeeperAgent,
    prompt: {
      id: shopkeeperAgent.id,
      label: 'İpek ile Konuş',
      sublabel: 'Terzi · Sohbet Et & Kıyafet Al',
      kind: 'npc',
    },
    storyTitle: 'İpek',
    storyText: RESIDENT_DIALOGUES['İpek'][0],
    zoneName: 'Yaşam Kasabası',
  });

  // 15. Collectible Seashells (Deniz Kabukları) in side-by-side beach & meadow clusters (5-6 shells per spot)
  const shellPalette = [0xfecdd3, 0xfde68a, 0xa5f3fc, 0xfbcfe8, 0xfed7aa, 0x99f6e4];
  const makeShellCluster = (cx: number, cz: number, count: number, seed: number): [number, number, number][] => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const a = seed + (i / count) * Math.PI * 2 + (i % 2) * 0.25;
      const r = i === 0 ? 0 : 0.72 + (i % 3) * 0.26;
      out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, shellPalette[(seed + i) % shellPalette.length]]);
    }
    return out;
  };
  const seashellCoords: [number, number, number][] = [
    ...makeShellCluster(28.0, 14.0, 6, 0),
    ...makeShellCluster(47.2, 14.6, 6, 2),
    ...makeShellCluster(64.5, 14.4, 6, 4),
    ...makeShellCluster(79.4, 10.6, 5, 1),
    ...makeShellCluster(34.0, -7.2, 5, 3),
    ...makeShellCluster(56.0, 7.6, 5, 5),
  ];
  const seashellMeshes: THREE.Group[] = [];
  seashellCoords.forEach(([sx, sz, tint], idx) => {
    const sy = openWorldTerrainHeight(sx, sz) + 0.04;
    const shell = createSeashellModel(tint);
    shell.position.set(sx, sy, sz);
    shell.rotation.y = idx * 1.1;
    group.add(shell);
    seashellMeshes.push(shell);

    interactables.push({
      id: `seashell_${idx}`,
      x: sx,
      y: sy,
      z: sz,
      radius: 1.75,
      consumed: false,
      visual: shell,
      prompt: {
        id: `seashell_${idx}`,
        label: 'Deniz Kabuğu Topla',
        sublabel: 'Butikte kıyafet almak için kullanılır',
        kind: 'seashell',
      },
      storyTitle: 'Deniz Kabuğu',
      storyText: 'Parlak bir deniz kabuğu buldun! Yaşam Butiği’nde 1 deniz kabuğu ile yeni bir kıyafet alabilirsin.',
      zoneName: 'Yaşam Sahili',
    });
  });

  // 16. Flying & Beach-Walking Seagulls (14 total: 7 Flying + 7 Walking interleaved for density tiers)
  const seagulls: SeagullRig[] = [];
  const flySpecs: { cx: number; cz: number; rx: number; rz: number; y: number; spd: number }[] = [
    { cx: 44, cz: 15, rx: 14, rz: 8, y: 7.5, spd: 0.42 },
    { cx: 56, cz: 4, rx: 18, rz: 12, y: 9.2, spd: 0.35 },
    { cx: 36, cz: 18, rx: 11, rz: 9, y: 6.8, spd: -0.46 },
    { cx: 66, cz: -4, rx: 15, rz: 10, y: 10.4, spd: 0.38 },
    { cx: 74, cz: 14, rx: 12, rz: 8, y: 8.1, spd: -0.40 },
    { cx: 50, cz: 24, rx: 16, rz: 9, y: 7.2, spd: 0.44 },
    { cx: 28, cz: 6, rx: 13, rz: 9, y: 8.6, spd: -0.34 },
  ];
  flySpecs.forEach((fs, idx) => {
    const built = createSeagullModel();
    built.root.scale.setScalar(1.22);
    group.add(built.root);
    seagulls.push({
      root: built.root,
      bodyGroup: built.bodyGroup,
      headGroup: built.headGroup,
      leftWingPivot: built.leftWingPivot,
      leftOuterWing: built.leftOuterWing,
      rightWingPivot: built.rightWingPivot,
      rightOuterWing: built.rightOuterWing,
      leftLegPivot: built.leftLegPivot,
      rightLegPivot: built.rightLegPivot,
      baseMode: 'fly',
      mode: 'fly',
      centerX: fs.cx,
      centerZ: fs.cz,
      orbitRx: fs.rx,
      orbitRz: fs.rz,
      baseY: fs.y,
      speed: fs.spd,
      phase: idx * 1.15,
      walkTargetX: fs.cx,
      walkTargetZ: fs.cz,
      peckTimer: 0,
      fleeTimer: 0,
      startlePause: 0,
      vx: 0,
      vz: 0,
    });
  });

  const walkGullSpots: [number, number][] = [
    [29.0, 12.6],
    [39.5, 13.4],
    [47.5, 14.5],
    [57.5, 13.6],
    [64.5, 13.8],
    [74.5, 12.6],
    [68.5, 14.8],
  ];
  walkGullSpots.forEach(([gx, gz], idx) => {
    const built = createSeagullModel();
    built.root.scale.setScalar(1.12);
    const gy = openWorldTerrainHeight(gx, gz);
    built.root.position.set(gx, gy, gz);
    group.add(built.root);

    const gullCollider = createCylinderCollider({
      id: `beach_gull_col_${idx}`,
      cx: gx,
      cz: gz,
      radius: 0.34,
      minY: gy - 0.05,
      maxY: gy + 0.68,
      walkableTop: false,
      cameraBlocking: false,
    });
    colliders.push(gullCollider);

    seagulls.push({
      root: built.root,
      bodyGroup: built.bodyGroup,
      headGroup: built.headGroup,
      leftWingPivot: built.leftWingPivot,
      leftOuterWing: built.leftOuterWing,
      rightWingPivot: built.rightWingPivot,
      rightOuterWing: built.rightOuterWing,
      leftLegPivot: built.leftLegPivot,
      rightLegPivot: built.rightLegPivot,
      baseMode: 'walk',
      mode: 'walk',
      centerX: gx,
      centerZ: gz,
      orbitRx: 2.8,
      orbitRz: 1.8,
      baseY: gy,
      speed: 1.05,
      phase: idx * 1.7,
      walkTargetX: gx + 1.2,
      walkTargetZ: gz + 0.5,
      peckTimer: 1.5 + idx * 0.7,
      fleeTimer: 0,
      startlePause: 0,
      vx: 0,
      vz: 0,
      collider: gullCollider,
    });
  });

  // 3 Story Attacking Seagulls (orbiting harmlessly offshore until Miya beach rescue event)
  const attackingGulls: SeagullRig[] = [];
  for (let i = 0; i < 3; i++) {
    const built = createSeagullModel();
    built.root.scale.setScalar(1.28);
    group.add(built.root);
    attackingGulls.push({
      root: built.root,
      bodyGroup: built.bodyGroup,
      headGroup: built.headGroup,
      leftWingPivot: built.leftWingPivot,
      leftOuterWing: built.leftOuterWing,
      rightWingPivot: built.rightWingPivot,
      rightOuterWing: built.rightOuterWing,
      leftLegPivot: built.leftLegPivot,
      rightLegPivot: built.rightLegPivot,
      baseMode: 'fly',
      mode: 'fly',
      centerX: 52,
      centerZ: 30,
      orbitRx: 14,
      orbitRz: 7,
      baseY: 11.8 + i * 0.7,
      speed: 0.45,
      phase: i * 2.1,
      walkTargetX: 52,
      walkTargetZ: 30,
      peckTimer: 0,
      fleeTimer: 0,
      startlePause: 0,
      vx: 0,
      vz: 0,
    });
  }

  const townActivity: TownActivityWorld = {
    npcs,
    benches,
    towels,
    homes: residentHomes,
    sailboats,
    concert: {
      stageX: concertX,
      stageZ: concertZ,
      active: true,
      timer: 24.0,
      singerId: null,
      pianistId: null,
    },
    colliders,
    playBall,
    playCenter: { x: 52.0, z: 14.5 },
    waypoints: [
      { x: 30, z: 0 },
      { x: 42, z: 0 },
      { x: 50, z: -6.5 },
      { x: 50, z: 6.5 },
      { x: 60, z: 0 },
      { x: 74, z: -2 },
      { x: 63, z: -5.5 },
      { x: 42, z: 16.5 },
      { x: 36, z: 13.0 },
      { x: 60, z: 12.8 },
    ],
    vendorSpots: {
      cafe: { doorX: 35.5, doorZ: -6.8, spotX: 35.5, spotZ: -10.32, vendorId: 'npc_Seker' },
      shop: { doorX: 36.5, doorZ: 3.3, spotX: 36.5, spotZ: 6.72, vendorId: 'npc_Ipek' },
    },
  };

  // Ambient floating sky-motes over hilltop, town & shoreline
  const moteCount = 72;
  const moteGeo = new THREE.SphereGeometry(0.06, 6, 6);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motes.frustumCulled = false;
  const moteBase: OpenWorldScene['moteBase'] = [];
  for (let i = 0; i < moteCount; i++) {
    const mx = -4 + Math.random() * 90;
    const mz = -20 + Math.random() * 34;
    const my = Math.max(1.2, openWorldTerrainHeight(mx, mz)) + 0.8 + Math.random() * 3.5;
    moteBase.push({ x: mx, y: my, z: mz, phase: Math.random() * Math.PI * 2 });
    dummy.position.set(mx, my, mz);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    motes.setMatrixAt(i, dummy.matrix);
  }
  motes.instanceMatrix.needsUpdate = true;
  motes.computeBoundingSphere();
  group.add(motes);

  // Mysterious Turquoise-Pigtail Beach Girl waiting on Yaşam Sahili (flees when Valatine approaches!)
  const beachGirlRig = createBeachGirlModel();
  const bgStartX = 49.5;
  const bgStartZ = 13.8;
  const bgStartY = openWorldTerrainHeight(bgStartX, bgStartZ);
  beachGirlRig.root.position.set(bgStartX, bgStartY, bgStartZ);
  beachGirlRig.root.rotation.y = -Math.PI * 0.25;
  group.add(beachGirlRig.root);
  const beachGirl: BeachGirlActor = {
    rig: beachGirlRig,
    x: bgStartX,
    y: bgStartY,
    z: bgStartZ,
    yaw: -Math.PI * 0.25,
    speed: 0,
    phase: 0,
    spottedByPlayer: false,
    fleeCount: 0,
    fleeCooldown: 0,
    startleTimer: 0,
    targetX: bgStartX,
    targetZ: bgStartZ,
    lookingBack: false,
  };

  // Captain Mike & His Grand Two-Masted Sailing Ship (sails into east harbor pier berth on arrival)
  const captainShip = createCaptainShip(textures);
  captainShip.root.position.set(88.0, -0.25, 34.0);
  captainShip.root.rotation.y = -Math.PI * 0.48;
  captainShip.root.visible = false;
  captainShip.gangplank.visible = false;
  group.add(captainShip.root);

  const captainShipCollider = createBoxCollider({
    id: 'captain_mike_ship_hull',
    cx: 51.2,
    cz: 23.2,
    halfW: 2.15,
    halfD: 6.35,
    minY: -99,
    maxY: -98,
    rotY: -Math.PI * 0.48,
    walkableTop: false,
    cameraBlocking: true,
  });
  colliders.push(captainShipCollider);

  const captainMike = createCaptainMikeModel();
  captainMike.root.position.set(45.6, openWorldTerrainHeight(45.6, 14.5), 14.5);
  captainMike.root.visible = false;
  group.add(captainMike.root);

  // Dedicated Seagull standing right beside Captain Mike for Quest 3 ("Mike'ın yanında duran martıyı kov")
  const mikeGullBuilt = createSeagullModel();
  mikeGullBuilt.root.scale.setScalar(1.22);
  const mgx = 46.95;
  const mgz = 14.35;
  const mgy = openWorldTerrainHeight(mgx, mgz);
  mikeGullBuilt.root.position.set(mgx, mgy, mgz);
  mikeGullBuilt.root.rotation.y = -Math.PI * 0.65;
  mikeGullBuilt.root.visible = false;
  group.add(mikeGullBuilt.root);
  const mikeShoreGull: SeagullRig = {
    root: mikeGullBuilt.root,
    bodyGroup: mikeGullBuilt.bodyGroup,
    headGroup: mikeGullBuilt.headGroup,
    leftWingPivot: mikeGullBuilt.leftWingPivot,
    leftOuterWing: mikeGullBuilt.leftOuterWing,
    rightWingPivot: mikeGullBuilt.rightWingPivot,
    rightOuterWing: mikeGullBuilt.rightOuterWing,
    leftLegPivot: mikeGullBuilt.leftLegPivot,
    rightLegPivot: mikeGullBuilt.rightLegPivot,
    baseMode: 'walk',
    mode: 'walk',
    centerX: mgx,
    centerZ: mgz,
    orbitRx: 1.1,
    orbitRz: 1.0,
    baseY: mgy,
    speed: 0.9,
    phase: 0.4,
    walkTargetX: mgx,
    walkTargetZ: mgz,
    peckTimer: 1.4,
    fleeTimer: 0,
    startlePause: 0,
    vx: 0,
    vz: 0,
  };

  // Two Hemp Mooring Ropes connecting Harbor Pier bollards to Captain Mike's Ship for Quest 1
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2955d, roughness: 0.88 });
  const makeMooringRope = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const len = p1.distanceTo(p2);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 8), ropeMat);
    rope.position.copy(p1).lerp(p2, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    rope.visible = false;
    group.add(rope);
    return rope;
  };
  const mooringRopes: [THREE.Mesh, THREE.Mesh] = [
    makeMooringRope(43.45, 1.85, 18.2, 46.6, 1.82, 20.6),
    makeMooringRope(43.45, 1.85, 20.8, 48.2, 1.82, 23.0),
  ];

  // Reusable Captain Mike Quest Waypoint Beacons & Props (Zero GC)
  const questBeacons: QuestBeaconPoolItem[] = [];
  const qRingGeo = new THREE.TorusGeometry(0.55, 0.06, 8, 24);
  const qGemGeo = new THREE.OctahedronGeometry(0.24, 0);
  const qRingMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });
  const qGemMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  for (let i = 0; i < 4; i++) {
    const qGrp = new THREE.Group();
    const ring = new THREE.Mesh(qRingGeo, qRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    qGrp.add(ring);
    const gem = new THREE.Mesh(qGemGeo, qGemMat);
    gem.position.y = 1.05;
    qGrp.add(gem);
    qGrp.visible = false;
    group.add(qGrp);
    questBeacons.push({ group: qGrp, ring, gem });
  }

  // Quest Brass Compass Prop (Statue Base Q7)
  const questCompass = new THREE.Group();
  const cCase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.8 }),
  );
  questCompass.add(cCase);
  const cFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  );
  cFace.position.y = 0.04;
  questCompass.add(cFace);
  const cNeedle = new THREE.Mesh(
    new THREE.ConeGeometry(0.05, 0.22, 4),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.5 }),
  );
  cNeedle.rotation.x = Math.PI / 2;
  cNeedle.position.y = 0.06;
  questCompass.add(cNeedle);
  questCompass.visible = false;
  group.add(questCompass);

  // Quest Pier Fish Basket Prop (Harbor Pier Q9)
  const questFishBasket = new THREE.Group();
  const basketMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.22, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 }),
  );
  basketMesh.position.y = 0.21;
  questFishBasket.add(basketMesh);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.25 });
  for (let f = 0; f < 3; f++) {
    const fish = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 8), fishMat);
    fish.position.set((f - 1) * 0.11, 0.44, (f % 2 === 0 ? 1 : -1) * 0.06);
    fish.rotation.set(0.45, f * 0.8, 0.3);
    questFishBasket.add(fish);
  }
  questFishBasket.visible = false;
  group.add(questFishBasket);

  const groundHeightAt = (x: number, z: number): number => {
    return openWorldTerrainHeight(x, z);
  };

  const sampleOpenWoodY = (x: number, z: number): number | null => {
    let bestY: number | null = null;
    const deckTop = villageY + 0.098;
    for (let i = 0; i < deckRects.length; i++) {
      const r = deckRects[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        bestY = bestY === null ? deckTop : Math.max(bestY, deckTop);
      }
    }
    // Octagonal Plaza
    if (
      Math.abs(x - 50.0) <= 6.42 &&
      Math.abs(z) <= 6.42 &&
      Math.abs(x - 50.0) + Math.abs(z) <= 10.05
    ) {
      bestY = bestY === null ? deckTop : Math.max(bestY, deckTop);
    }
    // Harbor Pier Deck
    if (x >= 40.3 && x <= 43.7 && z >= 12.2 && z <= 24.0) {
      bestY = bestY === null ? deckTop : Math.max(bestY, deckTop);
    }
    // Concert Stage Deck
    if (Math.abs(x - 66.5) <= 5.5 && Math.abs(z + 15.2) <= 3.1) {
      const stageY = villageY + 0.62;
      bestY = bestY === null ? stageY : Math.max(bestY, stageY);
    }
    // S-Curve Wooden Staircase (x: 5.3 .. 25.4)
    if (x >= 5.3 && x <= 25.4) {
      const cx = THREE.MathUtils.clamp(x, 5.5, 25.0);
      if (Math.abs(z - openWorldStairCenterZ(cx)) <= 2.05) {
        const stairY = 7.4 - ((cx - 5.5) / 19.5) * 5.902;
        bestY = bestY === null ? stairY : Math.max(bestY, stairY);
      }
    }
    // Mountain Terraces
    for (let i = 0; i < mountainDeckZones.length; i++) {
      const m = mountainDeckZones[i];
      const dx = x - m.cx;
      const dz = z - m.cz;
      const c = Math.cos(m.rotY);
      const s = Math.sin(m.rotY);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) <= m.halfW && Math.abs(lz) <= m.halfD) {
        bestY = bestY === null ? m.topY : Math.max(bestY, m.topY);
      }
    }
    // Mountain Zig-Zag Stair Flights
    for (let i = 0; i < stairFlightZones.length; i++) {
      const f = stairFlightZones[i];
      const abx = f.x2 - f.x1;
      const abz = f.z2 - f.z1;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-6) continue;
      const t = ((x - f.x1) * abx + (z - f.z1) * abz) / lenSq;
      if (t >= -0.04 && t <= 1.04) {
        const projX = f.x1 + abx * t;
        const projZ = f.z1 + abz * t;
        if (Math.hypot(x - projX, z - projZ) <= f.halfW) {
          const sy = THREE.MathUtils.lerp(f.y1, f.y2, THREE.MathUtils.clamp(t, 0, 1));
          bestY = bestY === null ? sy : Math.max(bestY, sy);
        }
      }
    }
    return bestY;
  };

  const surfaceHeightAt = (x: number, z: number): number => {
    const base = openWorldTerrainHeight(x, z);
    const woodY = sampleOpenWoodY(x, z);
    return woodY !== null && woodY > base ? woodY : base;
  };

  const surfaceTypeAt = (x: number, z: number): SurfaceType => {
    const base = openWorldTerrainHeight(x, z);
    const woodY = sampleOpenWoodY(x, z);
    if (woodY !== null && woodY >= base - 0.14) {
      return 'wood';
    }
    const mGrassMask =
      THREE.MathUtils.smoothstep(z, 11.4, 14.2) *
      (1 - THREE.MathUtils.smoothstep(x, 21.5, 25.0)) *
      (1 - THREE.MathUtils.smoothstep(z, 27.6, 32.0));
    const northGreenEdge =
      THREE.MathUtils.smoothstep(z, -11.0, -21.5) *
      (1 - THREE.MathUtils.smoothstep(x, 22.0, 34.0));
    const beachEdgeOffset = Math.sin(z * 0.14) * 1.8 - northGreenEdge * 6.0;
    const beachMix = THREE.MathUtils.smoothstep(x + beachEdgeOffset, 18.2, 24.5) * (1 - mGrassMask);
    if (beachMix >= 0.42) {
      return 'sand';
    }
    return 'grass';
  };

  const isSolidTerrain = (x: number, z: number): boolean => {
    return x >= -15.5 && x <= 108.0 && z >= -34.0 && z <= 46.0;
  };

  const applyWingFlapPose = (g: SeagullRig, shoulder: number, outerLag: number) => {
    g.leftWingPivot.scale.set(1, 1, 1);
    g.rightWingPivot.scale.set(1, 1, 1);
    g.leftWingPivot.position.set(-0.095, 0.245, 0.04);
    g.rightWingPivot.position.set(0.095, 0.245, 0.04);
    g.leftWingPivot.rotation.set(0, 0, -shoulder);
    g.rightWingPivot.rotation.set(0, 0, shoulder);
    g.leftOuterWing.rotation.set(0, 0, -outerLag);
    g.rightOuterWing.rotation.set(0, 0, outerLag);
  };

  const applyWingTuckedWalkPose = (g: SeagullRig) => {
    // Shrink & tuck gull wings cleanly against sides & back when walking on beach sand
    g.leftWingPivot.scale.set(0.42, 0.72, 0.74);
    g.rightWingPivot.scale.set(0.42, 0.72, 0.74);
    g.leftWingPivot.position.set(-0.088, 0.225, 0.02);
    g.rightWingPivot.position.set(0.088, 0.225, 0.02);
    g.leftWingPivot.rotation.set(-0.08, -1.42, 0.16);
    g.rightWingPivot.rotation.set(-0.08, 1.42, -0.16);
    g.leftOuterWing.rotation.set(0, -0.18, 0.05);
    g.rightOuterWing.rotation.set(0, 0.18, -0.05);
  };

  interface OpenWetChromeMatEntry {
    mat: THREE.MeshStandardMaterial;
    baseRough: number;
    baseMetal: number;
    baseEnv: number;
    targetRough: number;
    targetMetal: number;
    targetEnv: number;
  }
  let openWetChromeCollected = false;
  const openWetChromeMats: OpenWetChromeMatEntry[] = [];
  const collectOpenWetChromeMats = () => {
    if (openWetChromeCollected) return;
    openWetChromeCollected = true;
    const seen = new Set<THREE.Material>();
    const registerMat = (
      sm: THREE.MeshStandardMaterial,
      targetRough: number,
      targetMetal: number,
      targetEnv: number,
    ) => {
      if (seen.has(sm)) return;
      seen.add(sm);
      openWetChromeMats.push({
        mat: sm,
        baseRough: sm.roughness,
        baseMetal: sm.metalness,
        baseEnv: sm.envMapIntensity,
        targetRough,
        targetMetal,
        targetEnv,
      });
    };
    group.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const raw = (obj as THREE.Mesh).material;
      const list = Array.isArray(raw) ? raw : [raw];
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.name === 'wet_chrome_mushroom_roof') {
          registerMat(sm, 0.28, 0.28, 1.05);
        } else if (sm.name === 'wet_chrome_statue') {
          registerMat(sm, 0.22, 0.42, 1.18);
        } else if (sm.name === 'wet_chrome_lamp') {
          registerMat(sm, 0.22, 0.46, 1.18);
        } else if (sm.name === 'wet_chrome_roof') {
          registerMat(sm, 0.30, 0.26, 1.02);
        }
      }
    });
    pier.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const raw = (obj as THREE.Mesh).material;
      const list = Array.isArray(raw) ? raw : [raw];
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.emissiveIntensity > 0.25) continue;
        registerMat(sm, 0.32, 0.24, 1.0);
      }
    });
  };

  const findNearestChoppableTree = (x: number, z: number, maxDist = 3.5) => {
    let best: { id: string; x: number; z: number } | null = null;
    let bestD2 = maxDist * maxDist;
    for (let i = 0; i < openChoppableTrees.length; i++) {
      const t = openChoppableTrees[i];
      if (t.cutUntil > openLastElapsed) continue;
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
    const t = openChoppableTrees.find((e) => e.id === id);
    if (!t || t.cutUntil > openLastElapsed) return false;
    t.shakeTimer = 0.52;
    return true;
  };

  const chopChoppableTree = (id: string): boolean => {
    const t = openChoppableTrees.find((e) => e.id === id);
    if (!t || t.cutUntil > openLastElapsed) return false;
    t.cutUntil = openLastElapsed + 90;
    t.shakeTimer = 0;
    t.mesh.visible = false;
    if (!t.stump) {
      t.stump = createCutTreeStumpMesh(textures);
      t.stump.position.set(t.x, t.y - 0.04, t.z);
      t.stump.scale.setScalar(Math.max(0.75, t.scale * 0.85));
      t.stump.rotation.y = t.baseRotY;
      group.add(t.stump);
    } else {
      t.stump.visible = true;
    }
    return true;
  };

  const update = (
    elapsed: number,
    dt = 0.016,
    playerX?: number,
    playerZ?: number,
    onSeagullStartle?: () => void,
    rainMix = 0,
    puddleLevel = 0,
    dripMix = rainMix,
    lookDirX = 0,
    lookDirZ = 1,
    stormMix = rainMix,
  ) => {
    openLastElapsed = elapsed;
    for (let i = 0; i < openChoppableTrees.length; i++) {
      const t = openChoppableTrees[i];
      if (t.cutUntil > 0 && elapsed >= t.cutUntil) {
        t.cutUntil = 0;
        t.mesh.visible = true;
        t.mesh.rotation.z = 0;
        if (t.stump) t.stump.visible = false;
      } else if (t.shakeTimer > 0) {
        t.shakeTimer = Math.max(0, t.shakeTimer - dt);
        t.mesh.rotation.z = Math.sin(t.shakeTimer * 44) * (t.shakeTimer / 0.52) * 0.095;
      }
    }
    oceanUniforms.uTime.value = elapsed;
    openClouds.update(elapsed, dt, stormMix, currentNightFactor);

    // Gentle wet surface sheen in rain (toned down to stay easy on the eyes)
    const targetMirror = THREE.MathUtils.clamp(Math.max(rainMix * 0.42, puddleLevel * 0.36), 0, 0.40);
    openMirrorState.mix = THREE.MathUtils.damp(openMirrorState.mix, targetMirror, 2.2, dt);
    openMirrorState.time = elapsed;
    const mMix = openMirrorState.mix;

    if (mMix > 0.002 && !openWetChromeCollected) {
      collectOpenWetChromeMats();
    }

    woodRoadMat.roughness = THREE.MathUtils.lerp(0.82, 0.28, mMix);
    woodRoadMat.metalness = THREE.MathUtils.lerp(0.03, 0.26, mMix);
    woodRoadMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.08, mMix);

    darkWoodMat.roughness = THREE.MathUtils.lerp(0.86, 0.32, mMix);
    darkWoodMat.metalness = THREE.MathUtils.lerp(0.0, 0.24, mMix);
    darkWoodMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.05, mMix);

    terrainMat.roughness = THREE.MathUtils.lerp(0.90, 0.36, mMix);
    terrainMat.metalness = THREE.MathUtils.lerp(0.02, 0.22, mMix);
    terrainMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.05, mMix);

    grassMat.roughness = THREE.MathUtils.lerp(0.86, 0.34, mMix);
    grassMat.metalness = THREE.MathUtils.lerp(0.0, 0.24, mMix);
    grassMat.envMapIntensity = THREE.MathUtils.lerp(1.0, 1.06, mMix);

    for (let i = 0; i < openWetChromeMats.length; i++) {
      const entry = openWetChromeMats[i];
      entry.mat.roughness = THREE.MathUtils.lerp(entry.baseRough, entry.targetRough, mMix);
      entry.mat.metalness = THREE.MathUtils.lerp(entry.baseMetal, entry.targetMetal, mMix);
      entry.mat.envMapIntensity = THREE.MathUtils.lerp(entry.baseEnv, entry.targetEnv, mMix);
    }

    const syncOpenMirrorUniforms = (mat: THREE.MeshStandardMaterial) => {
      const sh = mat.userData.mirrorShader as
        | { uniforms: Record<string, { value: unknown }> }
        | undefined;
      if (sh) {
        sh.uniforms.uMirrorMix.value = mMix;
        sh.uniforms.uMirrorTime.value = elapsed;
      }
    };
    syncOpenMirrorUniforms(woodRoadMat);
    syncOpenMirrorUniforms(darkWoodMat);
    syncOpenMirrorUniforms(terrainMat);

    openLightPool.update(currentNightFactor, playerX ?? 50, playerZ ?? 0);
    openRainFx.update(
      elapsed,
      dt,
      rainMix,
      puddleLevel,
      currentNightFactor,
      playerX ?? 50,
      playerZ ?? 0,
      dripMix,
      lookDirX,
      lookDirZ,
    );

    for (let i = 0; i < openBuoys.length; i++) {
      const b = openBuoys[i];
      b.mesh.position.y = -0.35 + Math.sin(elapsed * 1.9 + b.phase) * 0.08;
      b.mesh.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.12;
      b.mesh.rotation.x = Math.cos(elapsed * 1.2 + b.phase) * 0.09;
    }

    // Gentle harbor bobbing & rocking for static fishing boats (active sailboats are updated in updateBeeNpcs)
    for (let i = 2; i < fishingBoats.length; i++) {
      const b = fishingBoats[i];
      b.root.position.y = b.baseY + Math.sin(elapsed * 1.6 + b.phase) * 0.065;
      b.root.rotation.z = Math.sin(elapsed * 1.3 + b.phase) * 0.05;
      b.root.rotation.x = Math.cos(elapsed * 1.1 + b.phase) * 0.035;
    }

    if (captainShip.root.visible) {
      captainShip.root.rotation.z = Math.sin(elapsed * 1.15) * 0.022;
      captainShip.root.rotation.x = Math.cos(elapsed * 0.95) * 0.014;
      captainShip.sailMain.scale.z = 1 + Math.sin(elapsed * 2.1) * 0.06;
      captainShip.sailFore.scale.z = 1 + Math.cos(elapsed * 2.3) * 0.06;
      captainShip.flagMesh.rotation.y = Math.sin(elapsed * 4.8) * 0.22;
    }

    for (let i = 0; i < questBeacons.length; i++) {
      const qb = questBeacons[i];
      if (qb.group.visible) {
        qb.gem.rotation.y = elapsed * 2.2 + i;
        qb.gem.position.y = 1.05 + Math.sin(elapsed * 3.0 + i) * 0.16;
        qb.ring.scale.setScalar(1 + Math.sin(elapsed * 3.6 + i) * 0.09);
      }
    }

    // Gentle shimmer spin on uncollected seashells
    for (let i = 0; i < seashellMeshes.length; i++) {
      const sh = seashellMeshes[i];
      if (sh.visible) {
        sh.rotation.y += dt * 0.65;
      }
    }

    // Animate Flying, Beach-Walking, Startled Fleeing & Landing Seagulls (Martılar)
    for (let i = 0; i < seagulls.length; i++) {
      const g = seagulls[i];
      if (!g.root.visible) continue;

      if (g.mode === 'fly') {
        const ang = elapsed * g.speed + g.phase;
        const nx = g.centerX + Math.cos(ang) * g.orbitRx;
        const nz = g.centerZ + Math.sin(ang) * g.orbitRz;
        const vx = -Math.sin(ang) * g.orbitRx * g.speed;
        const vz = Math.cos(ang) * g.orbitRz * g.speed;
        const ny = g.baseY + Math.sin(elapsed * 1.2 + g.phase) * 0.85;
        g.root.position.set(nx, ny, nz);
        g.root.rotation.set(0, Math.atan2(vx, vz), 0);
        g.bodyGroup.rotation.set(Math.cos(elapsed * 1.2 + g.phase) * -0.1, 0, -g.speed * 0.45);
        g.headGroup.rotation.set(0.08, Math.sin(elapsed * 1.6 + g.phase) * 0.14, 0);
        g.leftLegPivot.rotation.x = 1.25;
        g.rightLegPivot.rotation.x = 1.25;

        // Articulated 2-joint gull flapping alternating with smooth coastal dihedral gliding
        const flapBurst = Math.sin(elapsed * 0.82 + g.phase) > -0.12;
        if (flapBurst) {
          const s = Math.sin(elapsed * 10.8 + g.phase);
          const sLag = Math.sin(elapsed * 10.8 + g.phase - 0.75);
          applyWingFlapPose(g, s * 0.56 + 0.06, sLag * 0.36 - 0.14);
        } else {
          const glideSway = Math.sin(elapsed * 2.2 + g.phase) * 0.05;
          applyWingFlapPose(g, 0.14 + glideSway, -0.22);
        }
      } else if (g.mode === 'walk') {
        g.bodyGroup.rotation.set(0, 0, 0);

        if (g.startlePause > 0) {
          // Alert freeze & full wing spread just before lifting off (player can bump into gull right here!)
          g.startlePause -= dt;
          if (playerX !== undefined && playerZ !== undefined) {
            g.root.rotation.y = Math.atan2(g.root.position.x - playerX, g.root.position.z - playerZ);
          }
          g.headGroup.rotation.set(-0.28, 0, 0);
          applyWingFlapPose(g, 0.48 + Math.sin(elapsed * 26) * 0.25, -0.18);
          if (g.startlePause <= 0) {
            g.mode = 'flee';
            g.fleeTimer = 8.0 + Math.random() * 2.5;
            if (g.collider) {
              g.collider.minY = -99;
              g.collider.maxY = -98;
            }
          }
        } else {
          applyWingTuckedWalkPose(g);
          g.peckTimer -= dt;
          const dx = g.walkTargetX - g.root.position.x;
          const dz = g.walkTargetZ - g.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.14) {
            const step = Math.min(dist, g.speed * dt);
            g.root.position.x += (dx / dist) * step;
            g.root.position.z += (dz / dist) * step;
            const gy = openWorldTerrainHeight(g.root.position.x, g.root.position.z);
            const stride = Math.sin(elapsed * 13 + g.phase);
            g.root.position.y = gy + Math.abs(stride) * 0.025;
            g.root.rotation.set(0, Math.atan2(dx, dz), 0);
            g.leftLegPivot.rotation.x = stride * 0.58;
            g.rightLegPivot.rotation.x = -stride * 0.58;
            g.headGroup.rotation.set(Math.abs(stride) * 0.08, 0, 0);
          } else {
            const gy = openWorldTerrainHeight(g.root.position.x, g.root.position.z);
            g.root.position.y = gy;
            g.leftLegPivot.rotation.x = 0;
            g.rightLegPivot.rotation.x = 0;
            const peck = Math.max(0, Math.sin(elapsed * 6.5 + g.phase));
            g.bodyGroup.rotation.x = peck * 0.22;
            g.headGroup.rotation.set(peck * 0.45, Math.sin(elapsed * 2.1 + g.phase) * 0.28, 0);
            if (g.peckTimer <= 0) {
              g.walkTargetX = g.centerX + (Math.random() - 0.5) * g.orbitRx * 2;
              g.walkTargetZ = g.centerZ + (Math.random() - 0.5) * g.orbitRz * 2;
              g.peckTimer = 1.8 + Math.random() * 2.2;
            }
          }

          // Update solid cylinder collider on ground
          if (g.collider) {
            g.collider.cx = g.root.position.x;
            g.collider.cz = g.root.position.z;
            g.collider.minY = g.root.position.y - 0.05;
            g.collider.maxY = g.root.position.y + 0.68;
          }

          // Notice player approaching -> cry out & prepare to take flight!
          if (playerX !== undefined && playerZ !== undefined) {
            const px = playerX - g.root.position.x;
            const pz = playerZ - g.root.position.z;
            const dp = Math.hypot(px, pz);
            if (dp > 0.01) {
              const fwdX = Math.sin(g.root.rotation.y);
              const fwdZ = Math.cos(g.root.rotation.y);
              const facingPlayer = (px / dp) * fwdX + (pz / dp) * fwdZ;
              if ((dp < 4.5 && facingPlayer > -0.15) || dp < 2.15) {
                g.startlePause = 0.22;
                g.vx = (-px / dp) * 6.2;
                g.vz = (-pz / dp) * 6.2;
                onSeagullStartle?.();
              }
            }
          }
        }
      } else if (g.mode === 'flee') {
        g.fleeTimer -= dt;
        const targetFlyY = g.baseY + 7.2 + Math.sin(elapsed * 1.4 + g.phase) * 0.65;
        g.root.position.y = THREE.MathUtils.damp(g.root.position.y, targetFlyY, 2.2, dt);

        if (g.fleeTimer > 5.8) {
          // Rapid ascent escaping away from Valatine
          g.root.position.x += g.vx * dt;
          g.root.position.z += g.vz * dt;
          g.root.rotation.set(0, Math.atan2(g.vx, g.vz), 0);
          g.bodyGroup.rotation.set(-0.28, 0, 0);
        } else {
          // Transition smoothly into circling sky orbit around beach patch
          const ang = elapsed * 0.55 + g.phase;
          const ox = g.centerX + Math.cos(ang) * 9.5;
          const oz = g.centerZ + Math.sin(ang) * 7.5;
          const dx = ox - g.root.position.x;
          const dz = oz - g.root.position.z;
          const d = Math.hypot(dx, dz) || 1;
          const flySpd = 6.2;
          g.root.position.x += (dx / d) * flySpd * dt;
          g.root.position.z += (dz / d) * flySpd * dt;
          g.root.rotation.set(0, Math.atan2(dx, dz), 0);
          g.bodyGroup.rotation.set(0, 0, -0.24);
        }

        g.headGroup.rotation.set(0.05, 0, 0);
        g.leftLegPivot.rotation.x = 1.25;
        g.rightLegPivot.rotation.x = 1.25;
        const s = Math.sin(elapsed * 15.0 + g.phase);
        const sLag = Math.sin(elapsed * 15.0 + g.phase - 0.7);
        applyWingFlapPose(g, s * 0.65 + 0.08, sLag * 0.40 - 0.14);

        if (g.fleeTimer <= 0) {
          const playerDistHome =
            playerX !== undefined && playerZ !== undefined
              ? Math.hypot(playerX - g.centerX, playerZ - g.centerZ)
              : 99;
          if (playerDistHome > 8.5) {
            g.mode = 'land';
          } else {
            g.fleeTimer = 2.5;
          }
        }
      } else if (g.mode === 'land') {
        const dx = g.centerX - g.root.position.x;
        const dz = g.centerZ - g.root.position.z;
        const dist = Math.hypot(dx, dz);
        const targetGroundY = openWorldTerrainHeight(g.root.position.x, g.root.position.z);
        const step = Math.min(dist, 4.6 * dt);
        if (dist > 0.2) {
          g.root.position.x += (dx / dist) * step;
          g.root.position.z += (dz / dist) * step;
          g.root.rotation.set(0, Math.atan2(dx, dz), 0);
        }
        g.root.position.y = THREE.MathUtils.damp(g.root.position.y, targetGroundY, 2.4, dt);
        g.bodyGroup.rotation.set(0.18, 0, 0);
        g.leftLegPivot.rotation.x = 0.45;
        g.rightLegPivot.rotation.x = 0.45;
        applyWingFlapPose(g, 0.25 + Math.sin(elapsed * 7.5) * 0.18, -0.25);

        if (dist < 0.7 && Math.abs(g.root.position.y - targetGroundY) < 0.14) {
          g.mode = 'walk';
          g.root.position.y = targetGroundY;
          g.walkTargetX = g.centerX + (Math.random() - 0.5) * 2.0;
          g.walkTargetZ = g.centerZ + (Math.random() - 0.5) * 1.4;
          g.peckTimer = 1.6;
          if (g.collider) {
            g.collider.cx = g.root.position.x;
            g.collider.cz = g.root.position.z;
            g.collider.minY = g.root.position.y - 0.05;
            g.collider.maxY = g.root.position.y + 0.68;
          }
        }
      }
    }

    // Orbit story attacking gulls high offshore when the rescue event is not active
    if (!sceneRef.attackGullsActive) {
      for (let i = 0; i < attackingGulls.length; i++) {
        const g = attackingGulls[i];
        const ang = elapsed * g.speed + g.phase;
        const nx = g.centerX + Math.cos(ang) * g.orbitRx;
        const nz = g.centerZ + Math.sin(ang) * g.orbitRz;
        const vx = -Math.sin(ang) * g.orbitRx * g.speed;
        const vz = Math.cos(ang) * g.orbitRz * g.speed;
        const ny = g.baseY + Math.sin(elapsed * 1.4 + g.phase) * 0.6;
        g.root.position.set(nx, ny, nz);
        g.root.rotation.set(0, Math.atan2(vx, vz), 0);
        g.bodyGroup.rotation.set(0, 0, -0.22);
        g.headGroup.rotation.set(0.06, 0, 0);
        g.leftLegPivot.rotation.x = 1.25;
        g.rightLegPivot.rotation.x = 1.25;
        const s = Math.sin(elapsed * 10.2 + g.phase);
        const sLag = Math.sin(elapsed * 10.2 + g.phase - 0.75);
        applyWingFlapPose(g, s * 0.56 + 0.06, sLag * 0.36 - 0.14);
      }
    }

    // Autonomous Bee-Folk Town Simulation + update dynamic interactable positions
    updateBeeNpcs(townActivity, elapsed, dt, openWorldTerrainHeight, rainMix > 0.25);
    for (let i = 0; i < interactables.length; i++) {
      const item = interactables[i];
      if (item.npcAgent && item.npcAgent.state !== 'stationary_vendor') {
        item.x = item.npcAgent.x;
        item.y = item.npcAgent.y;
        item.z = item.npcAgent.z;
      }
    }

    openInsects.update(elapsed);

    // Motes
    for (let i = 0; i < moteCount; i++) {
      const m = moteBase[i];
      dummy.position.set(
        m.x + Math.sin(elapsed * 0.7 + m.phase) * 0.45,
        m.y + Math.sin(elapsed * 1.2 + m.phase) * 0.4,
        m.z + Math.cos(elapsed * 0.6 + m.phase) * 0.45,
      );
      dummy.scale.setScalar(0.75 + Math.sin(elapsed * 2.2 + m.phase) * 0.3);
      dummy.updateMatrix();
      motes.setMatrixAt(i, dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
  };

  // Collect warm emissive windows/lamps/spotlights + add evening street point lights for Day-Night Cycle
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
          dayIntensity: Math.min(mat.emissiveIntensity, 0.35),
          nightIntensity: Math.max(mat.emissiveIntensity * 1.75, 1.85),
        });
      }
    }
  });

  // Pooled dynamic warm street & house lighting + rain puddle/drip/beach-runoff effects
  streetLightAnchors.push(
    { x: 50.0, y: villageY + 3.4, z: 0, groundY: villageY + 0.09, radius: 5.2, intensity: 3.1, color: 0xffcf77 },
    { x: 66.5, y: villageY + 3.8, z: -11.5, groundY: villageY, radius: 4.8, intensity: 2.8, color: 0xffc971 },
  );
  const openWoodenDecks: WoodenDeckSurface[] = [
    ...deckRects.map((r) => ({ ...r, topY: villageY + 0.098 })),
    // Octagonal Town Plaza (approximated tightly by inner cross boxes so rain never lands off-edge)
    { minX: 43.8, maxX: 56.2, minZ: -3.5, maxZ: 3.5, topY: villageY + 0.098 },
    { minX: 46.5, maxX: 53.5, minZ: -6.2, maxZ: 6.2, topY: villageY + 0.098 },
    // Coastal Harbor Pier
    {
      minX: harborX - 1.65,
      maxX: harborX + 1.65,
      minZ: harborStartZ,
      maxZ: harborStartZ + 11.6,
      topY: pierDeckY,
    },
  ];
  const openLightPool = createPooledStreetLighting(group, streetLightAnchors, isMobileOpen);
  const openRainFx = createWorldRainAndPuddleEffects({
    parentGroup: group,
    puddles,
    roofDrips,
    flowStreams: openFlowStreams,
    woodenDecks: openWoodenDecks,
    isMobileGpu: isMobileOpen,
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

  // Runtime Graphics & NPC/Gull Density Controller
  const applyNpcAndGullDensity = (density: NpcDensityLevel) => {
    const counts = NPC_DENSITY_COUNTS[density];
    // Keep Barista Şeker & Tailor İpek always enabled, plus residents up to counts.bees
    const maxNonVendors = Math.max(0, counts.bees - 2);
    let nonVendorSeen = 0;
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      if (npc.vendorKind) {
        npc.disabled = false;
        npc.rig.root.visible = true;
        continue;
      }
      const enabled = nonVendorSeen < maxNonVendors;
      nonVendorSeen++;
      npc.disabled = !enabled;
      if (!enabled) {
        npc.rig.root.visible = false;
        if (npc.targetBench) {
          if (npc.targetBench.occupiedBy === npc.id) npc.targetBench.occupiedBy = null;
          if (npc.targetBench.companionOccupiedBy === npc.id) npc.targetBench.companionOccupiedBy = null;
          npc.targetBench = undefined;
        }
        if (npc.targetTowel) {
          if (npc.targetTowel.occupiedBy === npc.id) npc.targetTowel.occupiedBy = null;
          npc.targetTowel = undefined;
        }
        if (npc.targetBoat) {
          if (npc.targetBoat.occupiedBy === npc.id) npc.targetBoat.occupiedBy = null;
          npc.targetBoat = undefined;
        }
      } else {
        npc.rig.root.visible = npc.state !== 'in_home';
      }
    }

    // Seagulls: 7 flying (indices 0..6) + 7 walking (indices 7..13) -> split evenly per tier
    const flyCap = density === 'low' ? 2 : density === 'medium' ? 5 : 7;
    const walkCap = counts.gulls - flyCap;
    for (let i = 0; i < seagulls.length; i++) {
      const g = seagulls[i];
      const active = i < 7 ? i < flyCap : i - 7 < walkCap;
      g.root.visible = active;
      if (!active && g.collider) {
        g.collider.minY = -99;
        g.collider.maxY = -98;
      } else if (active && g.collider && g.mode === 'walk') {
        g.collider.cx = g.root.position.x;
        g.collider.cz = g.root.position.z;
        g.collider.minY = g.root.position.y - 0.05;
        g.collider.maxY = g.root.position.y + 0.68;
      }
    }
  };

  const setGraphicsOptions = (opts: WorldGraphicsOptions) => {
    openGrassDetail = opts.grassDetail;
    openSandDetail =
      opts.sandDetail ?? (opts.grassDetail === 'extra' ? 'ultra' : opts.grassDetail);
    openUseGrassTex = true;
    openUseTerrainTex = opts.terrainTextures;
    syncOpenSurfaceTextures();
    if (openShaderRef?.uniforms.uUseGrassTex) {
      openShaderRef.uniforms.uUseGrassTex.value = 1.0;
    }
    if (openShaderRef?.uniforms.uUseTerrainTex) {
      openShaderRef.uniforms.uUseTerrainTex.value = openUseTerrainTex ? 1.0 : 0.0;
    }
    const nextBump = opts.terrainTextures ? textures.sandBump : null;
    if (terrainMat.bumpMap !== nextBump) {
      terrainMat.bumpMap = nextBump;
      terrainMat.needsUpdate = true;
    }
    const nextRockTex = opts.terrainTextures ? textures.rockSurface : null;
    if (cliffRockMat.map !== nextRockTex) {
      cliffRockMat.map = nextRockTex;
      cliffRockMat.bumpMap = nextRockTex;
      cliffRockMat.color.setHex(opts.terrainTextures ? 0xffffff : 0x7b8390);
      cliffRockMat.needsUpdate = true;
    }

    const useTreeTextures = opts.treeTextures ?? opts.highQualityTextures;
    applyTreeTextureQuality(group, textures, useTreeTextures);
    const useHouseTextures = opts.houseTextures ?? opts.highQualityTextures;
    applyHouseTextureQuality(group, textures, useHouseTextures);

    if (opts.grassDetail === 'low') {
      grassInst.visible = false;
      flowerInst.visible = false;
      extraBushGroup.visible = false;
      openInsects.mesh.visible = false;
    } else if (opts.grassDetail === 'medium') {
      grassInst.visible = true;
      grassInst.count = Math.min(placedGrass, 420);
      flowerInst.visible = true;
      flowerInst.count = Math.min(placedFlowers, 70);
      extraBushGroup.visible = false;
      openInsects.mesh.visible = false;
    } else if (opts.grassDetail === 'high') {
      grassInst.visible = true;
      grassInst.count = openStandardGrass;
      flowerInst.visible = true;
      flowerInst.count = openStandardFlowers;
      extraBushGroup.visible = false;
      openInsects.mesh.visible = false;
    } else {
      grassInst.visible = true;
      grassInst.count = placedGrass;
      flowerInst.visible = true;
      flowerInst.count = placedFlowers;
      extraBushGroup.visible = true;
      openInsects.mesh.visible = true;
    }

    applyNpcAndGullDensity(opts.npcDensity);
  };

  const sceneRef: OpenWorldScene = {
    group,
    arrivalDoor,
    beachGirl,
    captainMike,
    captainShip,
    captainShipCollider,
    mikeShoreGull,
    mooringRopes,
    questBeacons,
    questCompass,
    questFishBasket,
    attackingGulls,
    attackGullsActive: false,
    interactables,
    colliders,
    townActivity,
    buildingCenters,
    boutiqueMirrorUpdate,
    boutiqueDressingSpot,
    oceanUniforms,
    grassMesh: grassInst,
    motes,
    moteBase,
    groundHeightAt,
    surfaceHeightAt,
    surfaceTypeAt,
    isSolidTerrain,
    setNightFactor,
    setHighQualityTextures,
    setGraphicsOptions,
    setRainSurfaceWetness,
    findNearestChoppableTree,
    shakeChoppableTree,
    chopChoppableTree,
    strikeCombatTarget: (): CombatStrikeResult | null => null,
    renderMirrorReflection: (
      renderer: THREE.WebGLRenderer,
      scene: THREE.Scene,
      camera: THREE.Camera,
    ) => {
      if (openMirrorState.mix > 0.01) {
        openMirrorCtrl.render(renderer, scene, camera, openReflectiveMeshes);
      }
    },
    dispose: () => {
      openMirrorCtrl.dispose();
      disposeObjectHierarchy(group, {
        protectedTextures: buildProtectedWorldTextures(textures),
        protectedGeometries: getSharedWorldGeometries(),
      });
    },
    update,
  };
  return sceneRef;
}


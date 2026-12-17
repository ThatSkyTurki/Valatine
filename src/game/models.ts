import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createBoxCollider,
  createCylinderCollider,
  type CylinderCollider,
  type WorldCollider,
} from './collision';
import {
  createAnatomicalForearmMesh,
  createAnatomicalShinMesh,
  createAnatomicalThighMesh,
  createAnatomicalTorsoMesh,
  createAnatomicalUpperArmMesh,
  createCurvedShellEyelid,
  createSculptedHairCapMesh,
  createSeamlessHairLockSegment,
  createSkullDrapedBang,
  createNaturalBarefootMesh,
  createNaturalHumanHand,
  getSilkyChestnutHairTexture,
  type SkullBangSpec,
} from './humanAnatomy';
import { isMobileDeviceGpu, type ProceduralTextureSet } from './textures';
import { OUTFIT_CATALOG, type OutfitSilhouette as OutfitId, type RestaurantDishId } from './types';
import { buildValatineWardrobe, type ValatineWardrobeRig } from './wardrobeModels';

export const SHARED_MODEL_TEXTURES = new Set<THREE.Texture>();
function registerSharedModelTexture<T extends THREE.Texture>(tex: T): T {
  SHARED_MODEL_TEXTURES.add(tex);
  return tex;
}

const modelTexCache = new Map<string, THREE.CanvasTexture>();
function getOrCreateCachedTex(key: string, build: () => THREE.CanvasTexture): THREE.CanvasTexture {
  const existing = modelTexCache.get(key);
  if (existing) return existing;
  const tex = registerSharedModelTexture(build());
  modelTexCache.set(key, tex);
  return tex;
}

let questionMarkTexCache: THREE.CanvasTexture | null = null;
function getQuestionMarkTexture(): THREE.CanvasTexture {
  if (questionMarkTexCache) return questionMarkTexCache;
  const qCanvas = document.createElement('canvas');
  qCanvas.width = 128;
  qCanvas.height = 128;
  const qCtx = qCanvas.getContext('2d')!;
  qCtx.clearRect(0, 0, 128, 128);
  const qGlow = qCtx.createRadialGradient(64, 64, 10, 64, 64, 58);
  qGlow.addColorStop(0, 'rgba(255, 250, 210, 0.92)');
  qGlow.addColorStop(0.55, 'rgba(253, 224, 71, 0.34)');
  qGlow.addColorStop(1, 'rgba(253, 224, 71, 0.0)');
  qCtx.fillStyle = qGlow;
  qCtx.fillRect(0, 0, 128, 128);
  qCtx.font = '900 84px "Plus Jakarta Sans", system-ui, sans-serif';
  qCtx.textAlign = 'center';
  qCtx.textBaseline = 'middle';
  qCtx.lineWidth = 11;
  qCtx.strokeStyle = '#1e293b';
  qCtx.strokeText('?', 64, 66);
  qCtx.fillStyle = '#fde047';
  qCtx.fillText('?', 64, 66);
  const qTex = new THREE.CanvasTexture(qCanvas);
  qTex.colorSpace = THREE.SRGBColorSpace;
  qTex.needsUpdate = true;
  questionMarkTexCache = registerSharedModelTexture(qTex);
  return qTex;
}

const medievalDoorMatCache = new WeakMap<
  ProceduralTextureSet,
  {
    singleMat: THREE.MeshStandardMaterial;
    doubleMat: THREE.MeshStandardMaterial;
    coreOakMat: THREE.MeshStandardMaterial;
  }
>();

function getMedievalDoorMaterials(textures: ProceduralTextureSet) {
  let entry = medievalDoorMatCache.get(textures);
  if (!entry) {
    entry = {
      singleMat: new THREE.MeshStandardMaterial({
        map: textures.medievalDoorSingle,
        alphaTest: 0.52,
        roughness: 0.78,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
      doubleMat: new THREE.MeshStandardMaterial({
        map: textures.medievalDoorDouble,
        alphaTest: 0.52,
        roughness: 0.78,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
      coreOakMat: new THREE.MeshStandardMaterial({
        map: textures.woodPlank,
        color: 0x5c3419,
        roughness: 0.84,
      }),
    };
    medievalDoorMatCache.set(textures, entry);
  }
  return entry;
}

export function createMedievalArchedDoorMesh(
  textures: ProceduralTextureSet,
  variant: 'single' | 'double',
  width: number,
  height: number,
  depth = 0.14,
): THREE.Group {
  const door = new THREE.Group();
  const mats = getMedievalDoorMaterials(textures);
  const faceMat = variant === 'double' ? mats.doubleMat : mats.singleMat;

  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  frontPlane.position.set(0, height * 0.5, depth * 0.5);
  frontPlane.castShadow = true;
  frontPlane.receiveShadow = true;

  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  backPlane.rotation.y = Math.PI;
  backPlane.position.set(0, height * 0.5, -depth * 0.5);
  backPlane.castShadow = true;
  backPlane.receiveShadow = true;

  // Recessed interior oak core well inside the pointed Gothic silhouette
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.54, height * 0.56, Math.max(0.04, depth * 0.72)),
    mats.coreOakMat,
  );
  core.position.set(0, height * 0.30, 0);
  core.castShadow = true;
  core.receiveShadow = true;

  door.add(frontPlane, backPlane, core);
  return door;
}

/**
 * Merges all static child meshes inside `source` into one mesh per unique material,
 * baking local transforms and normalizing indexed/non-indexed attributes so large
 * procedural towns (e.g. Denizciler Çayırı) render in ~10x-25x fewer draw calls.
 */
function mergeStaticGroupByMaterial(source: THREE.Group): THREE.Group {
  source.updateMatrixWorld(true);
  const buckets = new Map<
    THREE.Material,
    { geos: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();
  const toDispose: THREE.BufferGeometry[] = [];

  source.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) return;
    const mesh = obj as THREE.Mesh;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat || !mesh.geometry) return;

    const cloned = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    cloned.applyMatrix4(mesh.matrixWorld);
    toDispose.push(mesh.geometry);

    let bucket = buckets.get(mat);
    if (!bucket) {
      bucket = { geos: [], castShadow: false, receiveShadow: false };
      buckets.set(mat, bucket);
    }
    bucket.geos.push(cloned);
    if (mesh.castShadow) bucket.castShadow = true;
    if (mesh.receiveShadow) bucket.receiveShadow = true;
  });

  const mergedGroup = new THREE.Group();
  mergedGroup.position.copy(source.position);
  mergedGroup.rotation.copy(source.rotation);
  mergedGroup.scale.copy(source.scale);

  buckets.forEach((bucket, mat) => {
    if (bucket.geos.length === 0) return;
    const hasNormal = bucket.geos.every((g) => Boolean(g.attributes.normal));
    const hasUv = bucket.geos.every((g) => Boolean(g.attributes.uv));
    const prepared: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.geos.length; i++) {
      const g = bucket.geos[i];
      const attrNames = Object.keys(g.attributes);
      for (let a = 0; a < attrNames.length; a++) {
        const name = attrNames[a];
        if (name === 'position') continue;
        if (name === 'normal' && hasNormal) continue;
        if (name === 'uv' && hasUv) continue;
        g.deleteAttribute(name);
      }
      prepared.push(g);
    }

    const merged = prepared.length === 1 ? prepared[0] : mergeGeometries(prepared, false);
    if (merged) {
      merged.computeBoundingSphere();
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = bucket.castShadow;
      m.receiveShadow = bucket.receiveShadow;
      mergedGroup.add(m);
    }
    if (prepared.length > 1) {
      for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
    }
  });

  for (let i = 0; i < toDispose.length; i++) {
    toDispose[i].dispose();
  }
  return mergedGroup;
}

export interface WettableMaterialEntry {
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseRoughness: number;
}

export interface HairStrandChain {
  baseX: number;
  baseZ: number;
  phase: number;
  baseRotX: number;
  baseRotZ: number;
  segments: THREE.Group[];
  kind?: 'side' | 'back' | 'mantle';
}

export interface CharacterRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  scarfSegments: THREE.Mesh[];
  hairChains: HairStrandChain[];
  skinMat: THREE.MeshStandardMaterial;
  tunicMat: THREE.MeshStandardMaterial;
  cloakMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  wettableMaterials: WettableMaterialEntry[];
  coffeeCup?: THREE.Group;
  lemonadeGlass?: THREE.Group;
  teaGlass?: THREE.Group;
  heldFruit?: THREE.Group;
  fruitBodyMat?: THREE.MeshStandardMaterial;
  swordGroup?: THREE.Group;
  swordBladeMat?: THREE.MeshStandardMaterial;
  swordGuardMat?: THREE.MeshStandardMaterial;
  axeGroup?: THREE.Group;
  spearGroup?: THREE.Group;
  sawGroup?: THREE.Group;
  batGroup?: THREE.Group;
  wrenchGroup?: THREE.Group;
  wrenchSpinPivot?: THREE.Group;
  umbrellaPivot?: THREE.Group;
  umbrellaCanopyPivot?: THREE.Group;
  cameraProp?: THREE.Group;
  menuBookProp?: THREE.Group;
  diningForkProp?: THREE.Group;
  questionMarkSprite?: THREE.Sprite;
  lanternProp?: THREE.Group;
  lanternLight?: THREE.PointLight;
  wardrobe?: ValatineWardrobeRig;
}

export interface BeachGirlRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  leftPigtailPivot: THREE.Group;
  rightPigtailPivot: THREE.Group;
  leftPigtailTip: THREE.Group;
  rightPigtailTip: THREE.Group;
  bowPivot: THREE.Group;
  candyProp: THREE.Group;
  lemonadeGlass: THREE.Group;
  coffeeCup: THREE.Group;
  teaGlass: THREE.Group;
  snackProp: THREE.Group;
  umbrellaPivot: THREE.Group;
  umbrellaCanopyPivot: THREE.Group;
}

export interface FlyingBoatRig {
  root: THREE.Group;
  hullGroup: THREE.Group;
  propeller: THREE.Group;
  coreCrystal: THREE.Mesh;
  leftSail: THREE.Mesh;
  rightSail: THREE.Mesh;
  deckLanterns: THREE.PointLight[];
}

export interface GlassOfficeDoorRig {
  root: THREE.Group;
  doorLeafGroup: THREE.Group;
  handlePivot: THREE.Group;
  glassPane: THREE.Mesh;
  portalLight: THREE.PointLight;
}

export interface MysteriousDoorRig {
  root: THREE.Group;
  portalPlane: THREE.Mesh;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  portalLight: THREE.PointLight;
  keystoneCrystal: THREE.Mesh;
}

export interface CaptainMikeRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  abdomenGroup: THREE.Group;
  umbrellaPivot: THREE.Group;
  umbrellaCanopyPivot: THREE.Group;
  coffeeCup: THREE.Group;
  teaGlass: THREE.Group;
  lemonadeGlass: THREE.Group;
  snackProp: THREE.Group;
}

export interface CaptainShipRig {
  root: THREE.Group;
  hullGroup: THREE.Group;
  shipWheel: THREE.Group;
  gangplank: THREE.Mesh;
  shipBell: THREE.Group;
  sailMain: THREE.Mesh;
  sailFore: THREE.Mesh;
  flagMesh: THREE.Mesh;
  lanternLights: THREE.PointLight[];
}

type AnimeFaceStyle = 'valatine' | 'miya' | 'kael' | 'mike' | 'bee';
const animeFaceTextureCache = new Map<AnimeFaceStyle, THREE.CanvasTexture>();

function getAnimeFaceTexture(style: AnimeFaceStyle): THREE.CanvasTexture {
  const existing = animeFaceTextureCache.get(style);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const isMiya = style === 'miya';
  const isVal = style === 'valatine';
  const isKael = style === 'kael';
  const isMike = style === 'mike';
  const isBee = style === 'bee';

  const eyeOffsetX = isMiya ? 104 : isBee ? 96 : 98;
  const eyeCenterY = isMiya ? 234 : isBee ? 232 : 232;
  const eyeW = isMiya ? 74 : isVal ? 66 : isKael ? 64 : isBee ? 62 : 64;
  const eyeH = isMiya ? 80 : isVal ? 72 : isKael ? 64 : isBee ? 68 : 60;

  // 1. Soft Cheek Blush
  ([-1, 1] as const).forEach((side) => {
    const bx = cx + side * (eyeOffsetX + (isMiya ? 22 : 18));
    const by = eyeCenterY + eyeH * 0.72 + 12;
    const grad = ctx.createRadialGradient(bx, by, 4, bx, by, 52);
    if (isMike) {
      grad.addColorStop(0, 'rgba(234, 88, 12, 0.28)');
      grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    } else if (isKael) {
      grad.addColorStop(0, 'rgba(244, 114, 128, 0.24)');
      grad.addColorStop(1, 'rgba(244, 114, 128, 0)');
    } else if (isBee) {
      grad.addColorStop(0, 'rgba(249, 115, 22, 0.42)');
      grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    } else {
      grad.addColorStop(0, 'rgba(248, 113, 133, 0.52)');
      grad.addColorStop(0.55, 'rgba(251, 146, 160, 0.24)');
      grad.addColorStop(1, 'rgba(251, 146, 160, 0)');
    }
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(1.26, 0.72);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 2. Sculpted Expressive Anime Brows, Eyes & Lashes
  ([-1, 1] as const).forEach((side) => {
    const ex = cx + side * eyeOffsetX;
    const ey = eyeCenterY;

    // Clear anime eyebrows cleanly visible above eye crease
    ctx.save();
    ctx.strokeStyle = isMiya
      ? '#0b4a5a'
      : isVal
        ? '#3b2016'
        : isKael
          ? '#18181b'
          : isBee
            ? '#3b1c08'
            : '#5c2404';
    ctx.lineWidth = isKael || isMike ? 8.2 : 7.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const browY = ey - eyeH * 0.84 - 12;
    ctx.moveTo(ex - side * 40, browY + (isMike ? 7 : 9));
    ctx.quadraticCurveTo(ex, browY - (isMike ? 6 : 10), ex + side * 46, browY + (isMike ? 2 : 10));
    ctx.stroke();
    ctx.restore();

    // Sclera & outer anime eye shape
    ctx.save();
    ctx.beginPath();
    if (isMike) {
      ctx.moveTo(ex - eyeW * 0.92, ey - eyeH * 0.30);
      ctx.quadraticCurveTo(ex, ey - eyeH * 0.44, ex + eyeW * 0.92, ey - eyeH * 0.28);
      ctx.bezierCurveTo(
        ex + eyeW * 0.94,
        ey + eyeH * 0.65,
        ex + eyeW * 0.45,
        ey + eyeH * 0.72,
        ex,
        ey + eyeH * 0.72,
      );
      ctx.bezierCurveTo(
        ex - eyeW * 0.45,
        ey + eyeH * 0.72,
        ex - eyeW * 0.94,
        ey + eyeH * 0.65,
        ex - eyeW * 0.92,
        ey - eyeH * 0.30,
      );
    } else {
      ctx.ellipse(ex, ey, eyeW * 0.88, eyeH * 0.76, 0, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fillStyle = '#fffaf6';
    ctx.fill();
    ctx.clip();

    const irisR = isMiya ? eyeW * 0.78 : isVal ? eyeW * 0.68 : isKael ? eyeW * 0.70 : eyeW * 0.68;
    const irisY = isMike ? ey + 6 : ey + 2;

    if (isMiya) {
      const g = ctx.createLinearGradient(ex, irisY - irisR, ex, irisY + irisR);
      g.addColorStop(0, '#07222b');
      g.addColorStop(0.54, '#0891b2');
      g.addColorStop(0.84, '#22d3ee');
      g.addColorStop(1, '#67e8f9');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY, irisR * 0.96, eyeH * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY - 8, irisR * 0.74, eyeH * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isVal) {
      const g = ctx.createLinearGradient(ex, irisY - irisR, ex, irisY + irisR);
      g.addColorStop(0, '#1f100c');
      g.addColorStop(0.50, '#4a271c');
      g.addColorStop(0.82, '#9a5b3b');
      g.addColorStop(1, '#d99b66');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY + 2, irisR * 0.95, eyeH * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b0d09';
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY - 7, irisR * 0.64, eyeH * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isKael) {
      const g = ctx.createLinearGradient(ex, irisY - irisR, ex, irisY + irisR);
      g.addColorStop(0, '#09090b');
      g.addColorStop(0.56, '#27272a');
      g.addColorStop(0.86, '#64748b');
      g.addColorStop(1, '#94a3b8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY + 2, irisR * 0.96, eyeH * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY - 7, irisR * 0.70, eyeH * 0.50, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isBee) {
      const g = ctx.createLinearGradient(ex, irisY - irisR, ex, irisY + irisR);
      g.addColorStop(0, '#1a0f07');
      g.addColorStop(0.54, '#78350f');
      g.addColorStop(0.84, '#d97706');
      g.addColorStop(1, '#fbbf24');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY + 2, irisR * 0.95, eyeH * 0.74, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#140c06';
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY - 6, irisR * 0.66, eyeH * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(ex, irisY - irisR, ex, irisY + irisR);
      g.addColorStop(0, '#0f0a06');
      g.addColorStop(0.60, '#291a0e');
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY + 2, irisR * 0.94, eyeH * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0b0806';
      ctx.beginPath();
      ctx.ellipse(ex - side * 3, irisY - 6, irisR * 0.70, eyeH * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin crisp anime eye catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex - 14, irisY - 17, isMiya ? 13 : 11, isMiya ? 10 : 8.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ex + 12, irisY + 17, isMiya ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fill();

    if (isVal || isBee) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(ex + 16, irisY - 8, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Thick curved upper lash line + outer lash flick + lower rim
    ctx.save();
    ctx.strokeStyle = '#140c0a';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isMike) {
      ctx.lineWidth = 9.5;
      ctx.beginPath();
      ctx.moveTo(ex - side * eyeW * 0.94, ey - eyeH * 0.28);
      ctx.quadraticCurveTo(ex, ey - eyeH * 0.46, ex + side * eyeW * 0.96, ey - eyeH * 0.26);
      ctx.stroke();

      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ex, ey + 6, eyeW * 0.76, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    } else {
      ctx.lineWidth = isVal || isMiya ? 9.5 : 8.8;
      ctx.beginPath();
      ctx.moveTo(ex - side * eyeW * 0.86, ey - eyeH * 0.14);
      ctx.quadraticCurveTo(
        ex,
        ey - eyeH * 0.90,
        ex + side * eyeW * 0.92,
        ey - eyeH * 0.08,
      );
      ctx.stroke();

      if (isVal || isMiya || isBee) {
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(ex + side * eyeW * 0.78, ey - eyeH * 0.26);
        ctx.quadraticCurveTo(
          ex + side * eyeW * 1.04,
          ey - eyeH * 0.42,
          ex + side * eyeW * 1.10,
          ey - eyeH * 0.48,
        );
        ctx.stroke();

        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(ex + side * eyeW * 0.84, ey - eyeH * 0.08);
        ctx.lineTo(ex + side * eyeW * 1.04, ey - eyeH * 0.14);
        ctx.stroke();
      }

      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(20, 12, 10, 0.76)';
      ctx.beginPath();
      ctx.moveTo(ex - side * eyeW * 0.56, ey + eyeH * 0.65);
      ctx.quadraticCurveTo(ex, ey + eyeH * 0.79, ex + side * eyeW * 0.58, ey + eyeH * 0.63);
      ctx.stroke();
    }
    ctx.restore();
  });

  // 3. Defined Stylized Anime Nose (soft shadow bridge + crisp tip stroke)
  const noseY = eyeCenterY + 56;
  ctx.save();
  ctx.fillStyle = isMike || isBee ? 'rgba(180, 83, 9, 0.28)' : 'rgba(201, 133, 116, 0.34)';
  ctx.beginPath();
  ctx.moveTo(cx - 1, noseY - 15);
  ctx.lineTo(cx + 9, noseY + 4);
  ctx.lineTo(cx - 3, noseY + 7);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isMike || isBee ? '#78350f' : '#854537';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 1, noseY - 6);
  ctx.lineTo(cx + 6, noseY + 3);
  ctx.lineTo(cx - 1, noseY + 5);
  ctx.stroke();
  ctx.restore();

  // 4. Normal Cute Anime Mouth (clean smile line + subtle lower lip shade)
  const mouthY = eyeCenterY + 100;
  ctx.save();
  ctx.lineCap = 'round';
  if (isVal || isMiya || isBee) {
    // Soft lower-lip blush tint
    ctx.fillStyle = isBee ? 'rgba(234, 88, 12, 0.30)' : 'rgba(244, 114, 138, 0.38)';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 9, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gentle normal anime smile curve
    ctx.strokeStyle = isBee ? '#3b1c08' : '#3a181a';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(cx - 19, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + 12, cx + 19, mouthY - 2);
    ctx.stroke();
  } else {
    // Clean, relaxed anime smile for Kael & Captain Mike
    ctx.strokeStyle = isMike ? '#3b1c08' : '#261a18';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 17, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + 8.5, cx + 17, mouthY - 1);
    ctx.stroke();
  }
  ctx.restore();

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  animeFaceTextureCache.set(style, tex);
  return tex;
}

function sculptAnimeHeadGeometry(geo: THREE.BufferGeometry, radius: number, chinTaper = 0.86): void {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ny = THREE.MathUtils.clamp(y / Math.max(0.01, radius), -1, 1);

    // Subtle human-anime cheekbone + tapered jawline/chin silhouette
    if (ny < 0) {
      const jawT = Math.min(1, -ny);
      const widthPinch = THREE.MathUtils.lerp(1.0, chinTaper * 0.72, jawT * jawT);
      x *= widthPinch;
      if (z > 0) {
        // Gentle rounded cheek-to-chin taper in profile
        z *= THREE.MathUtils.lerp(1.0, 0.88, jawT * 0.85);
      } else {
        // Taper back nape inward smoothly into neck
        z *= THREE.MathUtils.lerp(1.0, 0.78, jawT);
      }
      y -= Math.pow(jawT, 1.8) * radius * 0.08 * (z > 0 ? 1.0 : 0.35);
    } else {
      // Soft crown roundness
      x *= THREE.MathUtils.lerp(1.01, 0.96, ny * 0.6);
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
}

function createSculptedHeadMesh(radius: number, mat: THREE.Material, chinTaper = 0.86): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 28, 22);
  sculptAnimeHeadGeometry(geo, radius, chinTaper);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createContouredLimbMesh(
  profile: [number, number][],
  mat: THREE.Material,
  radialSegments = 18,
  scaleX = 1.0,
  scaleZ = 0.92,
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  if (scaleX !== 1.0 || scaleZ !== 1.0) {
    geo.scale(scaleX, 1.0, scaleZ);
    geo.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSculptedHand(skinMat: THREE.Material, scale = 1.0): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.029, 12, 10), skinMat);
  palm.scale.set(0.92, 1.15, 0.64);
  palm.castShadow = true;
  hand.add(palm);

  // Relaxed sculpted finger silhouette curved gently inward like an anatomical figure hand
  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.024, 6, 10), skinMat);
  fingers.scale.set(1.08, 1.0, 0.56);
  fingers.position.set(0, -0.028, 0.005);
  fingers.rotation.x = 0.24;
  fingers.castShadow = true;
  hand.add(fingers);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.018, 4, 8), skinMat);
  thumb.position.set(0.022, -0.012, 0.014);
  thumb.rotation.set(0.32, 0, -0.45);
  hand.add(thumb);

  hand.scale.setScalar(scale);
  return hand;
}

function createSmoothRoundedBoxMesh(
  w: number,
  h: number,
  d: number,
  radius: number,
  mat: THREE.Material,
  bevelSegments = 3,
): THREE.Mesh {
  const r = Math.min(radius, w * 0.42, h * 0.42);
  const hw = w * 0.5 - r;
  const hh = h * 0.5 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -h * 0.5);
  shape.lineTo(hw, -h * 0.5);
  shape.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.5, -hh);
  shape.lineTo(w * 0.5, hh);
  shape.quadraticCurveTo(w * 0.5, h * 0.5, hw, h * 0.5);
  shape.lineTo(-hw, h * 0.5);
  shape.quadraticCurveTo(-w * 0.5, h * 0.5, -w * 0.5, hh);
  shape.lineTo(-w * 0.5, -hh);
  shape.quadraticCurveTo(-w * 0.5, -h * 0.5, -hw, -h * 0.5);

  const depthCore = Math.max(0.004, d - r * 1.4);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthCore,
    bevelEnabled: true,
    bevelThickness: r * 0.7,
    bevelSize: r * 0.65,
    bevelSegments,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSculptedSneaker(
  upperMat: THREE.Material,
  soleMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const shoe = new THREE.Group();

  // Contoured anatomical running sneaker upper extruded in side profile & beveled smooth
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.068, 0.0);
  upperShape.lineTo(0.088, 0.0);
  upperShape.quadraticCurveTo(0.128, 0.006, 0.128, 0.030);
  upperShape.quadraticCurveTo(0.118, 0.055, 0.042, 0.068);
  upperShape.quadraticCurveTo(0.004, 0.082, -0.022, 0.072);
  upperShape.quadraticCurveTo(-0.066, 0.074, -0.072, 0.036);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 4,
  });
  upperGeo.rotateY(-Math.PI / 2);
  upperGeo.translate(0.034, -0.078, 0.018);
  remapBoxUVs(upperGeo, 0.14, 0.14, 0.86, 0.86);
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  shoe.add(upperMesh);

  // Sculpted cushioned midsole & contoured tread
  const soleShape = new THREE.Shape();
  soleShape.moveTo(-0.074, 0.0);
  soleShape.quadraticCurveTo(0.02, -0.004, 0.132, 0.004);
  soleShape.quadraticCurveTo(0.140, 0.016, 0.130, 0.026);
  soleShape.lineTo(-0.072, 0.026);
  soleShape.quadraticCurveTo(-0.082, 0.014, -0.074, 0.0);

  const soleGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: 0.078,
    bevelEnabled: true,
    bevelThickness: 0.020,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  soleGeo.rotateY(-Math.PI / 2);
  soleGeo.translate(0.039, -0.104, 0.018);
  remapBoxUVs(soleGeo, 0.14, 0.14, 0.86, 0.86);
  const soleMesh = new THREE.Mesh(soleGeo, soleMat);
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  shoe.add(soleMesh);

  // Subtle curved tongue & heel accent collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.014, 8, 16), accentMat);
  collar.rotation.x = Math.PI * 0.45;
  collar.scale.set(0.95, 1.18, 1.0);
  collar.position.set(0, -0.016, -0.004);
  shoe.add(collar);

  return shoe;
}

function createCurvedHairStrandMesh(
  baseR: number,
  tipR: number,
  length: number,
  bendZ: number,
  bendX: number,
  mat: THREE.Material,
  flatScaleZ = 0.58,
): THREE.Mesh {
  const radialSegs = 12;
  const heightSegs = 10;
  const geo = new THREE.CylinderGeometry(tipR, baseR, length, radialSegs, heightSegs, false);
  // Shift origin to base so rotation pivots cleanly at hair root
  geo.translate(0, -length * 0.5, 0);
  geo.scale(1.0, 1.0, flatScaleZ);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(-y / Math.max(0.001, length), 0, 1);
    const curve = t * t;
    pos.setXYZ(i, x + bendX * curve, y, z + bendZ * curve);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function createUvLatheMesh(
  profile: [number, number][],
  mat: THREE.Material,
  radialSegments: number,
  scaleX: number,
  scaleZ: number,
  phiStart: number,
  uMin: number,
  vMin: number,
  uMax: number,
  vMax: number,
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments, phiStart, Math.PI * 2);
  if (scaleX !== 1.0 || scaleZ !== 1.0) {
    geo.scale(scaleX, 1.0, scaleZ);
  }
  geo.computeVertexNormals();
  // Weld normals across the UV wrap seam (phi=0 vs phi=2*PI) so cylindrical limbs have zero shading crease
  const norm = geo.attributes.normal;
  const ringVerts = pts.length;
  for (let p = 0; p < ringVerts; p++) {
    const i0 = p;
    const i1 = radialSegments * ringVerts + p;
    if (i1 < norm.count) {
      const nx = norm.getX(i0) + norm.getX(i1);
      const ny = norm.getY(i0) + norm.getY(i1);
      const nz = norm.getZ(i0) + norm.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i0, nx / len, ny / len, nz / len);
      norm.setXYZ(i1, nx / len, ny / len, nz / len);
    }
  }
  norm.needsUpdate = true;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, uMin + u * (uMax - uMin), vMin + v * (vMax - vMin));
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function remapBoxUVs(geo: THREE.BufferGeometry, uMin: number, vMin: number, uMax: number, vMax: number): void {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      uMin + uv.getX(i) * (uMax - uMin),
      vMin + uv.getY(i) * (vMax - vMin),
    );
  }
  uv.needsUpdate = true;
}

function attachAnimeFacePatch(
  headGroup: THREE.Group,
  headRadius: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  style: AnimeFaceStyle,
  chinTaper = 0.86,
  overrideTex?: THREE.Texture,
): THREE.Mesh {
  const isValPatch = style === 'valatine' && Boolean(overrideTex);
  const geo = new THREE.SphereGeometry(
    headRadius * 1.032,
    28,
    20,
    isValPatch ? Math.PI * 0.25 : Math.PI * 0.22,
    isValPatch ? Math.PI * 0.50 : Math.PI * 0.56,
    isValPatch ? Math.PI * 0.28 : Math.PI * 0.28,
    isValPatch ? Math.PI * 0.44 : Math.PI * 0.46,
  );
  sculptAnimeHeadGeometry(geo, headRadius * 1.032, chinTaper);
  const faceTex = overrideTex ?? getAnimeFaceTexture(style);
  const mat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissiveMap: faceTex,
    emissive: 0xffffff,
    emissiveIntensity: isValPatch ? 0.20 : 0.28,
    transparent: true,
    alphaTest: 0.04,
    roughness: 0.58,
    metalness: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const patch = new THREE.Mesh(geo, mat);
  patch.scale.set(scaleX, scaleY, scaleZ);
  patch.renderOrder = 2;
  headGroup.add(patch);
  return patch;
}

let cachedSkyTunicTex: THREE.CanvasTexture | null = null;
function getSkyTunicTexture(): THREE.CanvasTexture {
  if (cachedSkyTunicTex) return cachedSkyTunicTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Smooth cool mist-ivory / pale sage-grey tunic gradient (top neck = y:0, bottom hem = y:512)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0.0, '#dce4e7');
  bg.addColorStop(0.28, '#d1dadd');
  bg.addColorStop(0.72, '#c4ced1');
  bg.addColorStop(1.0, '#b6c1c5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Ultra-subtle soft matte woven linen grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.fillStyle = 'rgba(72, 84, 90, 0.03)';
  for (let x = 0; x < 512; x += 6) {
    ctx.fillRect(x, 0, 1, 512);
  }

  // Soft vertical side seams (u=0 and u=0.5)
  [0, 256, 512].forEach((sx) => {
    const sg = ctx.createLinearGradient(sx - 18, 0, sx + 18, 0);
    sg.addColorStop(0, 'rgba(92, 106, 112, 0.0)');
    sg.addColorStop(0.5, 'rgba(92, 106, 112, 0.14)');
    sg.addColorStop(1, 'rgba(92, 106, 112, 0.0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 18, 0, 36, 512);
  });

  // Subtle vertical soft pleat / slit shadow at lower center front (u = 0.25 -> x = 128)
  const fx = 128;
  const foldG = ctx.createLinearGradient(fx - 20, 0, fx + 20, 0);
  foldG.addColorStop(0, 'rgba(84, 98, 104, 0.0)');
  foldG.addColorStop(0.5, 'rgba(84, 98, 104, 0.16)');
  foldG.addColorStop(1, 'rgba(84, 98, 104, 0.0)');
  ctx.fillStyle = foldG;
  ctx.fillRect(fx - 20, 326, 40, 186);

  // All-over geometric pattern of crisp triangles across chest, back, and tunic body
  ctx.save();
  ctx.lineJoin = 'round';
  const triPalette = [
    { fill: 'rgba(108, 128, 138, 0.26)', stroke: 'rgba(82, 98, 108, 0.44)' },
    { fill: 'rgba(246, 250, 252, 0.42)', stroke: 'rgba(130, 146, 155, 0.40)' },
    { fill: 'rgba(138, 162, 174, 0.24)', stroke: 'rgba(94, 112, 122, 0.42)' },
    { fill: 'rgba(182, 200, 209, 0.34)', stroke: 'rgba(104, 122, 132, 0.36)' },
  ];
  const cols = 12;
  const rows = 11;
  const cellW = 512 / cols;
  const cellH = 442 / rows;
  for (let row = 0; row < rows; row++) {
    const cyBase = 40 + row * cellH;
    const xShift = (row % 2) * (cellW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const hash = ((row * 37 + (col + 4) * 53) & 255) / 255;
      if (hash < 0.14) continue; // airy organic spacing
      const cx = col * cellW + xShift + (hash - 0.5) * 6;
      const cy = cyBase + (((row * 19 + col * 29) & 15) - 7.5) * 0.7;
      const sz = 9.5 + (hash * 7.5);
      const flip = (row + col) % 2 === 0 ? 1 : -1;
      const style = triPalette[(row * 3 + Math.abs(col)) % triPalette.length];

      ctx.fillStyle = style.fill;
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - sz * 0.72 * flip);
      ctx.lineTo(cx - sz * 0.76, cy + sz * 0.58 * flip);
      ctx.lineTo(cx + sz * 0.76, cy + sz * 0.58 * flip);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nested inner accent triangle on alternating motifs
      if ((row + col * 2) % 3 === 0) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - sz * 0.34 * flip);
        ctx.lineTo(cx - sz * 0.36, cy + sz * 0.28 * flip);
        ctx.lineTo(cx + sz * 0.36, cy + sz * 0.28 * flip);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // Gentle hem seam band & crisp triangle border along hem
  ctx.fillStyle = 'rgba(92, 106, 112, 0.16)';
  ctx.fillRect(0, 486, 512, 3);
  for (let tx = 16; tx < 512; tx += 32) {
    ctx.fillStyle = 'rgba(232, 240, 242, 0.48)';
    ctx.strokeStyle = 'rgba(116, 132, 139, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, 466);
    ctx.lineTo(tx - 10, 486);
    ctx.lineTo(tx + 10, 486);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedSkyTunicTex = tex;
  return tex;
}

let cachedSkyTrimTex: THREE.CanvasTexture | null = null;
function getSkyTrimClothTexture(): THREE.CanvasTexture {
  if (cachedSkyTrimTex) return cachedSkyTrimTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0.0, '#dae2e5');
  bg.addColorStop(0.58, '#ccd5d8');
  bg.addColorStop(1.0, '#bac5c9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle matching triangle motifs across sleeves & trousers
  ctx.lineJoin = 'round';
  for (let row = 0; row < 5; row++) {
    const cy = 28 + row * 42;
    const xOff = (row % 2) * 22;
    for (let cx = 20 + xOff; cx < 250; cx += 44) {
      const flip = (row + Math.floor(cx / 44)) % 2 === 0 ? 1 : -1;
      ctx.fillStyle = flip > 0 ? 'rgba(110, 130, 140, 0.22)' : 'rgba(246, 250, 252, 0.36)';
      ctx.strokeStyle = 'rgba(98, 114, 124, 0.36)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 9 * flip);
      ctx.lineTo(cx - 10, cy + 8 * flip);
      ctx.lineTo(cx + 10, cy + 8 * flip);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = 'rgba(92, 106, 112, 0.18)';
  ctx.fillRect(0, 230, 256, 3);
  [32, 96, 160, 224].forEach((tx) => {
    ctx.fillStyle = 'rgba(236, 243, 245, 0.44)';
    ctx.strokeStyle = 'rgba(126, 140, 146, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tx, 206);
    ctx.lineTo(tx - 12, 230);
    ctx.lineTo(tx + 12, 230);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedSkyTrimTex = tex;
  return tex;
}

export function createCharacterModel(
  variant: 'valatine' | 'kael',
  textures?: ProceduralTextureSet,
): CharacterRig {
  const root = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.45;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.27;
  pelvisGroup.add(bodyGroup);

  const isValatine = variant === 'valatine';
  const silkyHairTex = isValatine ? getSilkyChestnutHairTexture() : null;

  const skinMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xf5ccb3 : 0xf7dccd,
    roughness: isValatine ? 0.80 : 0.60,
    metalness: 0.0,
    emissive: isValatine ? 0x3a1c12 : 0x000000,
    emissiveIntensity: isValatine ? 0.06 : 0.0,
  });

  const valTunicTex = isValatine ? getSkyTunicTexture() : null;
  if (valTunicTex) {
    valTunicTex.wrapS = THREE.RepeatWrapping;
    valTunicTex.offset.x = -0.25;
  }

  // tunicMat = Contoured Mist-Ivory Tunic (Meryem) / Relaxed Off-White T-Shirt (Kael)
  const tunicMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xffffff : 0xf1f5f9,
    map: valTunicTex,
    roughness: 0.84,
    metalness: 0.01,
    side: isValatine ? THREE.DoubleSide : THREE.FrontSide,
  });

  // cloakMat = Cropped Mid-Calf Mist-Grey Tunic Trousers (Meryem) / Baggy Dark Charcoal Cargo Pants (Kael)
  const cloakMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xffffff : 0x20242d,
    map: isValatine ? getSkyTrimClothTexture() : null,
    roughness: 0.84,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });

  const hollowCuffMat = new THREE.MeshStandardMaterial({
    color: 0x3b3538,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    roughness: 0.24,
    metalness: 0.88,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xffffff : 0x191a1f,
    map: silkyHairTex,
    roughness: isValatine ? 0.66 : 0.68,
    metalness: isValatine ? 0.02 : 0.04,
    side: isValatine ? THREE.DoubleSide : THREE.FrontSide,
  });

  const hairHighlightMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xf7eae2 : 0x272830,
    map: silkyHairTex,
    roughness: isValatine ? 0.62 : 0.66,
    metalness: isValatine ? 0.03 : 0.05,
  });

  // bootMat = Barefoot/Base Shoe material slot (Kael uses chunky white sneakers)
  const bootMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xffffff : 0xf8fafc,
    map: isValatine ? null : null,
    roughness: 0.50,
    metalness: 0.04,
  });

  const classicHoodieMeshes: THREE.Object3D[] = [];
  const classicJeansMeshes: THREE.Object3D[] = [];
  const classicArmSleeveMeshes: THREE.Object3D[] = [];
  const classicShoeMeshes: THREE.Object3D[] = [];
  const hoodHiddenHairMeshes: THREE.Object3D[] = [];

  if (isValatine) {
    // Gracefully tailored feminine mist-ivory tunic following Meryem's bust, waist & flared hip silhouette
    const torso = createAnatomicalTorsoMesh(
      tunicMat,
      -0.300,
      0.336,
      { ease: 0.015, isGarment: true, waistRelax: 0.026, bustLift: 0.90 },
      38,
      28,
    );
    const tPos = torso.geometry.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      let x = tPos.getX(i);
      const y = tPos.getY(i);
      let z = tPos.getZ(i);
      if (y < 0.0) {
        const ft = THREE.MathUtils.clamp(-y / 0.30, 0, 1);
        const flare = 1.0 + Math.pow(ft, 1.35) * 0.27;
        x *= flare;
        z *= flare;
        if (z > 0.05 && y < -0.06) {
          const slitMask = THREE.MathUtils.clamp((-y - 0.06) / 0.24, 0, 1);
          z -= slitMask * Math.exp(-Math.pow(x / 0.025, 2)) * 0.018;
        }
      }
      tPos.setXYZ(i, x, y, z);
    }
    torso.geometry.computeVertexNormals();
    bodyGroup.add(torso);
    classicHoodieMeshes.push(torso);

    // Subtle soft rolled tunic bottom hem
    const hemRim = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.009, 10, 32), cloakMat);
    hemRim.rotation.x = Math.PI / 2;
    hemRim.scale.set(1.06, 0.80, 1.0);
    hemRim.position.set(0, -0.296, -0.005);
    hemRim.castShadow = true;
    bodyGroup.add(hemRim);
    classicHoodieMeshes.push(hemRim);

    // Soft layered rolled mist-ivory cowl neck scarf seated naturally over collarbones
    const cowlLower = createUvLatheMesh(
      [
        [0.092, -0.022],
        [0.080, 0.012],
        [0.064, 0.042],
      ],
      cloakMat,
      24,
      1.08,
      0.86,
      -Math.PI * 0.5,
      0.0,
      0.45,
      1.0,
      0.98,
    );
    cowlLower.position.set(0, 0.324, 0.004);
    cowlLower.rotation.x = 0.05;
    bodyGroup.add(cowlLower);
    classicHoodieMeshes.push(cowlLower);

    const cowlUpperGeo = new THREE.TorusGeometry(0.055, 0.020, 12, 26);
    remapBoxUVs(cowlUpperGeo, 0.1, 0.55, 0.9, 0.96);
    const cowlUpper = new THREE.Mesh(cowlUpperGeo, cloakMat);
    cowlUpper.rotation.set(Math.PI * 0.5 + 0.07, 0.03, 0.04);
    cowlUpper.scale.set(1.06, 0.94, 1.08);
    cowlUpper.position.set(0, 0.366, 0.007);
    cowlUpper.castShadow = true;
    bodyGroup.add(cowlUpper);
    classicHoodieMeshes.push(cowlUpper);

    // Seamless natural warm-skin upper neck visible when classic tunic is worn (hidden under bare-neck dresses to avoid Z-fighting)
    const classicNeck = createAnatomicalTorsoMesh(skinMat, 0.305, 0.476, { isGarment: false }, 28, 12);
    bodyGroup.add(classicNeck);
    classicHoodieMeshes.push(classicNeck);

    // Tailored cropped-trouser pelvis core tucked neatly beneath the flared tunic hem
    const pantWaist = createUvLatheMesh(
      [
        [0.136, -0.070],
        [0.134, 0.005],
        [0.120, 0.068],
      ],
      cloakMat,
      24,
      1.04,
      0.86,
      -Math.PI * 0.5,
      0.0,
      0.48,
      1.0,
      0.98,
    );
    pantWaist.position.set(0, 0.005, -0.006);
    pelvisGroup.add(pantWaist);
    classicJeansMeshes.push(pantWaist);

    const crotchBridgeGeo = new THREE.SphereGeometry(0.082, 14, 10);
    remapBoxUVs(crotchBridgeGeo, 0.15, 0.45, 0.85, 0.92);
    const crotchBridge = new THREE.Mesh(crotchBridgeGeo, cloakMat);
    crotchBridge.scale.set(1.16, 0.78, 0.92);
    crotchBridge.position.set(0, -0.042, -0.004);
    pelvisGroup.add(crotchBridge);
    classicJeansMeshes.push(crotchBridge);
  } else {
    // Smooth Sculpted Organic Torso & Neck-Shoulder Trapezius Transition (Kael)
    const torsoProfile = [
      new THREE.Vector2(0.01, -0.28),
      new THREE.Vector2(0.186, -0.27),
      new THREE.Vector2(0.194, -0.15),
      new THREE.Vector2(0.176, 0.03),
      new THREE.Vector2(0.192, 0.20),
      new THREE.Vector2(0.188, 0.31),
      new THREE.Vector2(0.122, 0.39),
      new THREE.Vector2(0.046, 0.42),
      new THREE.Vector2(0.01, 0.43),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 28, -Math.PI * 0.5, Math.PI * 2);
    const tPos = torsoGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const y = tPos.getY(i);
      const z = tPos.getZ(i);
      const chestCurve = Math.exp(-Math.pow((y - 0.14) / 0.15, 2)) * (z > 0 ? 0.022 : -0.012);
      tPos.setXYZ(i, x, y, z + chestCurve);
    }
    torsoGeo.computeVertexNormals();
    const torso = new THREE.Mesh(torsoGeo, tunicMat);
    torso.scale.set(1.08, 1.0, 0.79);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    const deltoidBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.25, 8, 14), tunicMat);
    deltoidBridge.rotation.z = Math.PI / 2;
    deltoidBridge.scale.set(0.92, 1.0, 0.96);
    deltoidBridge.position.set(0, 0.305, 0);
    deltoidBridge.castShadow = true;
    bodyGroup.add(deltoidBridge);
    // Kael crew-neck t-shirt collar + star badge + contoured dark cargo pelvis
    const teeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.018, 10, 22), tunicMat);
    teeCollar.rotation.x = Math.PI * 0.48;
    teeCollar.position.set(0, 0.39, 0.008);
    bodyGroup.add(teeCollar);

    const neck = createContouredLimbMesh(
      [
        [0.056, -0.055],
        [0.045, 0.0],
        [0.041, 0.055],
      ],
      skinMat,
      16,
    );
    neck.position.set(0, 0.44, 0.006);
    bodyGroup.add(neck);

    const starShape = new THREE.Shape();
    for (let s = 0; s < 10; s++) {
      const ang = (s * Math.PI) / 5 - Math.PI / 2;
      const rad = s % 2 === 0 ? 0.026 : 0.011;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (s === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const starMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(starShape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002 }),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 }),
    );
    starMesh.position.set(0.082, 0.21, 0.152);
    starMesh.rotation.y = 0.28;
    bodyGroup.add(starMesh);

    const cargoWaist = createContouredLimbMesh(
      [
        [0.186, -0.075],
        [0.174, 0.0],
        [0.154, 0.075],
      ],
      cloakMat,
      24,
      1.04,
      0.83,
    );
    cargoWaist.position.y = 0.01;
    pelvisGroup.add(cargoWaist);
  }

  // Sculpted Warm Human/Stylized Head & Flowing Wavy Chestnut Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, isValatine ? 0.548 : 0.565, isValatine ? 0.007 : 0.01);
  bodyGroup.add(headGroup);

  const headRadius = isValatine ? 0.160 : 0.166;
  const chinTaper = isValatine ? 0.84 : 0.86;
  const headScaleX = isValatine ? 1.02 : 1.04;
  const headScaleY = isValatine ? 0.99 : 1.00;
  const headScaleZ = isValatine ? 0.96 : 0.97;

  const head = createSculptedHeadMesh(headRadius, skinMat, chinTaper);
  head.scale.set(headScaleX, headScaleY, headScaleZ);
  headGroup.add(head);

  // Subtle sculpted natural ears nestled cleanly behind side locks
  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(isValatine ? 0.025 : 0.028, 12, 10), skinMat);
    ear.scale.set(isValatine ? 0.50 : 0.56, isValatine ? 1.04 : 1.08, isValatine ? 0.48 : 0.52);
    ear.position.set(side * (isValatine ? 0.156 : 0.162), -0.018, -0.008);
    headGroup.add(ear);
  });

  attachAnimeFacePatch(
    headGroup,
    headRadius,
    headScaleX,
    headScaleY,
    headScaleZ,
    isValatine ? 'valatine' : 'kael',
    chinTaper,
  );

  const lashBlinkMat = isValatine
    ? new THREE.MeshStandardMaterial({ color: 0x26140f, roughness: 0.72, metalness: 0.0 })
    : skinMat;

  const makeEyelid = (side: -1 | 1): THREE.Mesh => {
    if (isValatine) {
      const shellLid = createCurvedShellEyelid(
        side,
        skinMat,
        lashBlinkMat,
        headRadius,
        headScaleX,
        headScaleY,
        headScaleZ,
        chinTaper,
      );
      headGroup.add(shellLid);
      return shellLid;
    }

    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.060, 0.002, 0.128);
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
      skinMat,
    );
    eyelid.scale.set(1.02, 1.12, 0.94);
    eyelid.rotation.x = -1.38;
    eyePivot.add(eyelid);
    headGroup.add(eyePivot);
    return eyelid;
  };
  const leftEyelid = makeEyelid(-1);
  const rightEyelid = makeEyelid(1);

  const hairChains: HairStrandChain[] = [];
  if (isValatine) {
    // Single seamless sculpted cranial scalp shell: high forehead hairline (zero dark horizontal bar behind bangs!)
    // wrapping continuously over the crown and smoothly down to the nape with zero stacked double bumps
    const hairCap = createSculptedHairCapMesh(
      hairMat,
      headRadius,
      headScaleX,
      headScaleY,
      headScaleZ,
      chinTaper,
    );
    headGroup.add(hairCap);

    // Delicate arched twin crown hair flick (ahoge) curving organically from scalp parting
    ([-1, 1] as const).forEach((side, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.168, -0.008),
        new THREE.Vector3(side * 0.017, 0.194 + idx * 0.005, -0.013),
        new THREE.Vector3(side * 0.044, 0.186 - idx * 0.003, -0.022),
        new THREE.Vector3(side * 0.064, 0.166, -0.030),
      ]);
      const ahoge = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0046, 6, false), hairHighlightMat);
      headGroup.add(ahoge);
      hoodHiddenHairMeshes.push(ahoge);
    });

    // Soft airy parted curtain bangs draped directly over the sculpted warm forehead skin above the eyebrows
    const halfBangSpecs: readonly SkullBangSpec[] = [
      // Whisper-light upper center accent wisp softening the parting apex while keeping forehead open & clean
      { azStart: 0.04, azMid: 0.10, azEnd: 0.15, thetaStart: 0.13 * Math.PI, thetaEnd: 0.345 * Math.PI, rootWidth: 0.016, tipWidth: 0.0022, thickness: 0.0068, midLift: 0.0080, tipLift: 0.0075 },
      // Inner parted wispy strands hovering gently above inner brows
      { azStart: 0.10, azMid: 0.18, azEnd: 0.27, thetaStart: 0.125 * Math.PI, thetaEnd: 0.398 * Math.PI, rootWidth: 0.026, tipWidth: 0.0032, thickness: 0.0088, midLift: 0.0092, tipLift: 0.0082 },
      // Mid sweeping eyebrow curtain locks
      { azStart: 0.26, azMid: 0.38, azEnd: 0.50, thetaStart: 0.14 * Math.PI, thetaEnd: 0.415 * Math.PI, rootWidth: 0.031, tipWidth: 0.0038, thickness: 0.0098, midLift: 0.0102, tipLift: 0.0088 },
      // Outer brow arch sweeps curving softly toward temples
      { azStart: 0.48, azMid: 0.63, azEnd: 0.78, thetaStart: 0.17 * Math.PI, thetaEnd: 0.468 * Math.PI, rootWidth: 0.035, tipWidth: 0.0046, thickness: 0.0106, midLift: 0.0098, tipLift: 0.0088 },
      // Temple cheekbone sweeps bridging seamlessly into the flowing side framing locks
      { azStart: 0.76, azMid: 0.94, azEnd: 1.09, thetaStart: 0.22 * Math.PI, thetaEnd: 0.565 * Math.PI, rootWidth: 0.038, tipWidth: 0.0056, thickness: 0.0110, midLift: 0.0086, tipLift: 0.0084 },
    ];
    ([-1, 1] as const).forEach((side) => {
      halfBangSpecs.forEach((base, idx) => {
        const spec: SkullBangSpec = {
          ...base,
          azStart: side * base.azStart,
          azMid: side * base.azMid,
          azEnd: side * base.azEnd,
        };
        const strand = createSkullDrapedBang(
          spec,
          idx % 2 === 1 ? hairHighlightMat : hairMat,
          headRadius,
          headScaleX,
          headScaleY,
          headScaleZ,
          chinTaper,
        );
        headGroup.add(strand);
      });
    });

    // Silky cheek-to-shoulder side framing locks nestled organically at the temple roots behind the outer bangs
    ([-1, 1] as const).forEach((side, sIdx) => {
      const segs: THREE.Group[] = [];
      const topPivot = new THREE.Group();
      topPivot.position.set(side * 0.152, 0.028, 0.016);
      headGroup.add(topPivot);

      const upperLock = createSeamlessHairLockSegment(
        0.026,
        0.020,
        0.012,
        0.010,
        0.185,
        0.006,
        0.008,
        side * 0.008,
        hairMat,
        0.92,
        0.46,
        side * 0.004,
      );
      topPivot.add(upperLock);
      segs.push(topPivot);

      const midPivot = new THREE.Group();
      midPivot.position.set(side * 0.008, -0.172, 0.008);
      topPivot.add(midPivot);

      const lowerCurl = createSeamlessHairLockSegment(
        0.020,
        0.0035,
        0.010,
        0.0025,
        0.165,
        0.009,
        0.012,
        -side * 0.016,
        hairHighlightMat,
        0.48,
        0.0,
        -side * 0.005,
      );
      midPivot.add(lowerCurl);
      segs.push(midPivot);

      hairChains.push({
        baseX: topPivot.position.x,
        baseZ: topPivot.position.z,
        phase: sIdx * 1.4 + 0.4,
        baseRotX: 0.04,
        baseRotZ: side * 0.06,
        segments: segs,
        kind: 'side',
      });
    });

    // Articulated multi-tier cascading back hair strands (zero static slab — every strand bends and flows smoothly!)
    const backHairRoot = new THREE.Group();
    backHairRoot.position.set(0, 0.026, -0.004);
    headGroup.add(backHairRoot);
    hoodHiddenHairMeshes.push(backHairRoot);

    const innerShadowMat = new THREE.MeshStandardMaterial({
      color: 0x361e15,
      roughness: 0.78,
      metalness: 0.0,
    });

    // Inner depth under-strands (5 overlapping 2-tier strands giving lush volume behind outer locks)
    const innerAngles = [-0.88, -0.44, 0.0, 0.44, 0.88];
    innerAngles.forEach((ang, iIdx) => {
      const edgeT = Math.abs(ang) / 0.95;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      const lenScale = THREE.MathUtils.lerp(1.0, 0.76, Math.pow(edgeT, 1.4));

      const topPivot = new THREE.Group();
      topPivot.position.set(sinA * 0.132, -0.008 - edgeT * 0.012, -cosA * 0.132);
      topPivot.rotation.y = -ang;
      backHairRoot.add(topPivot);

      const upperLen = 0.17 * lenScale;
      const upperMesh = createSeamlessHairLockSegment(
        THREE.MathUtils.lerp(0.056, 0.044, edgeT),
        THREE.MathUtils.lerp(0.050, 0.038, edgeT),
        0.014,
        0.011,
        upperLen,
        -0.005,
        -0.012 * cosA,
        sinA * 0.006,
        innerShadowMat,
        0.95,
        0.52,
      );
      upperMesh.castShadow = false;
      topPivot.add(upperMesh);

      const midPivot = new THREE.Group();
      midPivot.position.set(sinA * 0.006, -upperLen + 0.008, -0.012 * cosA);
      topPivot.add(midPivot);

      const lowerLen = 0.21 * lenScale;
      const lowerMesh = createSeamlessHairLockSegment(
        THREE.MathUtils.lerp(0.049, 0.036, edgeT),
        0.008,
        0.011,
        0.003,
        lowerLen,
        -0.004,
        0.006 * cosA,
        sinA * 0.008,
        innerShadowMat,
        0.52,
        0.0,
      );
      lowerMesh.castShadow = false;
      midPivot.add(lowerMesh);

      hairChains.push({
        baseX: topPivot.position.x,
        baseZ: topPivot.position.z,
        phase: iIdx * 0.7 + 0.15,
        baseRotX: 0.05,
        baseRotZ: sinA * 0.03,
        segments: [topPivot, midPivot],
        kind: 'back',
      });
    });

    // Outer silky 3-tier articulated back hair ribbons wrapping gracefully from behind right ear to left ear
    const backStrandAngles = [-1.14, -0.86, -0.57, -0.29, 0.0, 0.29, 0.57, 0.86, 1.14];
    backStrandAngles.forEach((ang, cIdx) => {
      const edgeT = Math.abs(ang) / 1.14;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      const lenScale = THREE.MathUtils.lerp(1.0, 0.68, Math.pow(edgeT, 1.45));
      const strandMat = cIdx % 2 === 1 ? hairHighlightMat : hairMat;

      const topPivot = new THREE.Group();
      topPivot.position.set(sinA * 0.154, 0.004 - edgeT * 0.018, -cosA * 0.152);
      topPivot.rotation.y = -ang;
      backHairRoot.add(topPivot);

      const len1 = 0.155 * lenScale;
      const bendZ1 = -0.014 * cosA;
      const bendX1 = sinA * 0.010;
      const seg1 = createSeamlessHairLockSegment(
        THREE.MathUtils.lerp(0.052, 0.034, edgeT),
        THREE.MathUtils.lerp(0.048, 0.030, edgeT),
        0.016,
        0.013,
        len1,
        -0.008,
        bendZ1,
        bendX1,
        strandMat,
        0.96,
        0.64,
        (cIdx % 2 === 0 ? 1 : -1) * 0.002,
      );
      topPivot.add(seg1);

      const midPivot = new THREE.Group();
      midPivot.position.set(bendX1, -len1 + 0.008, bendZ1);
      topPivot.add(midPivot);

      const len2 = 0.165 * lenScale;
      const bendZ2 = -0.008 * cosA;
      const bendX2 = sinA * 0.008;
      const seg2 = createSeamlessHairLockSegment(
        THREE.MathUtils.lerp(0.047, 0.029, edgeT),
        THREE.MathUtils.lerp(0.036, 0.020, edgeT),
        0.013,
        0.009,
        len2,
        -0.006,
        bendZ2,
        bendX2,
        strandMat,
        0.65,
        0.30,
        (cIdx % 2 === 0 ? -1 : 1) * 0.004,
      );
      midPivot.add(seg2);

      const tipPivot = new THREE.Group();
      tipPivot.position.set(bendX2, -len2 + 0.007, bendZ2);
      midPivot.add(tipPivot);

      const len3 = 0.145 * lenScale;
      const seg3 = createSeamlessHairLockSegment(
        THREE.MathUtils.lerp(0.035, 0.019, edgeT),
        0.005,
        0.009,
        0.0028,
        len3,
        -0.004,
        0.010 * cosA,
        sinA * 0.004,
        cIdx % 3 === 0 ? hairHighlightMat : strandMat,
        0.31,
        0.0,
        (cIdx % 2 === 0 ? 1 : -1) * 0.005,
      );
      tipPivot.add(seg3);

      hairChains.push({
        baseX: topPivot.position.x,
        baseZ: topPivot.position.z,
        phase: cIdx * 0.52 + 0.35,
        baseRotX: 0.06,
        baseRotZ: sinA * 0.035,
        segments: [topPivot, midPivot, tipPivot],
        kind: 'back',
      });
    });
  } else {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.174, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.44),
      hairMat,
    );
    hairCap.rotation.x = -0.44;
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // Kael's Smooth Sculpted Anime Hair (tilted cleanly back, zero bangs over face)
    const crownVolume = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 16), hairHighlightMat);
    crownVolume.scale.set(1.04, 0.70, 0.82);
    crownVolume.position.set(0, 0.092, -0.064);
    headGroup.add(crownVolume);

    const backCowl = new THREE.Mesh(new THREE.SphereGeometry(0.172, 20, 14), hairMat);
    backCowl.scale.set(1.06, 0.68, 0.80);
    backCowl.position.set(0, 0.012, -0.098);
    backCowl.castShadow = true;
    headGroup.add(backCowl);

    // Side & back crown locks only (no forehead bangs)
    const kaelLocks: [number, number, number, number, number, number, number, number, number][] = [
      // Swept side locks behind ears
      [-0.166, 0.068, -0.018, 0.08, 0.65, 0.038, 0.14, 0.0, -0.032],
      [-0.164, 0.010, -0.028, 0.18, 0.92, 0.034, 0.13, 0.0, -0.028],
      [0.166, 0.068, -0.018, 0.08, -0.65, 0.038, 0.14, 0.0, 0.032],
      [0.164, 0.010, -0.028, 0.18, -0.92, 0.034, 0.13, 0.0, 0.028],
      // Crown & nape curved locks
      [-0.055, 0.145, -0.045, Math.PI - 0.30, 0.42, 0.040, 0.13, -0.02, -0.02],
      [0.045, 0.150, -0.055, Math.PI - 0.34, -0.36, 0.042, 0.135, -0.02, 0.02],
      [0.0, 0.130, -0.095, Math.PI - 0.65, 0.05, 0.040, 0.13, -0.025, 0],
      [-0.085, 0.065, -0.158, -0.45, 0.32, 0.038, 0.135, -0.024, -0.015],
      [0.085, 0.065, -0.158, -0.45, -0.32, 0.038, 0.135, -0.024, 0.015],
      [0.0, 0.032, -0.162, -0.25, 0.0, 0.042, 0.12, -0.022, 0],
    ];
    kaelLocks.forEach(([sx, sy, sz, rx, rz, rad, len, bz, bx], idx) => {
      const lock = createCurvedHairStrandMesh(
        rad,
        0.004,
        len,
        bz,
        bx,
        idx % 2 === 0 ? hairMat : hairHighlightMat,
        0.60,
      );
      lock.position.set(sx, sy, sz);
      lock.rotation.set(rx, 0, rz);
      headGroup.add(lock);
    });
  }

  // Smooth Organic Articulated Arms (anatomical shoulder nesting + sculpted warm forearms & 5-finger hands)
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isValatine ? 0.136 : 0.218), isValatine ? 0.276 : 0.305, isValatine ? -0.002 : 0);

    if (isValatine) {
      const upperArm = createAnatomicalUpperArmMesh(cloakMat, side, 0.016, -0.196, 0.036);
      shoulder.add(upperArm);

      const forearm = new THREE.Group();
      forearm.position.y = -0.185;

      // 3/4-length gently flared open sleeve cuff with soft bevel lip & dark hollow interior
      const lowerSleeve = createUvLatheMesh(
        [
          [0.062, -0.058],
          [0.058, -0.036],
          [0.051, -0.014],
          [0.047, 0.006],
        ],
        cloakMat,
        20,
        1.0,
        0.96,
        -Math.PI * 0.5,
        0.0,
        0.02,
        1.0,
        0.48,
      );
      const cuffLip = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.0065, 8, 20), cloakMat);
      cuffLip.rotation.x = Math.PI / 2;
      cuffLip.scale.set(1.0, 0.96, 1.0);
      cuffLip.position.y = -0.056;
      const cuffHollow = new THREE.Mesh(new THREE.CircleGeometry(0.058, 16), hollowCuffMat);
      cuffHollow.rotation.x = Math.PI / 2;
      cuffHollow.position.y = -0.053;

      // Organic contoured bare forearm emerging from inside the open classic sleeve (toggled cleanly with classic sleeves so zero Z-fighting under dresses)
      const classicBareForearm = createAnatomicalForearmMesh(skinMat, side, 0, -0.192, -0.020);
      forearm.add(lowerSleeve, cuffLip, cuffHollow, classicBareForearm);
      classicArmSleeveMeshes.push(upperArm, lowerSleeve, cuffLip, cuffHollow, classicBareForearm);

      // Permanent delicate wrist bridge + sculpted natural 5-finger human hand
      const wristBridge = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), skinMat);
      wristBridge.scale.set(1.04, 1.35, 0.84);
      wristBridge.position.set(0, -0.175, 0);
      forearm.add(wristBridge);

      const hand = createNaturalHumanHand(skinMat, side);
      hand.position.y = -0.184;
      forearm.add(hand);

      shoulder.add(forearm);
      bodyGroup.add(shoulder);
      return { shoulder, forearm };
    }

    // Kael smooth relaxed tee shoulder + natural anatomical bare biceps/forearm & hand
    const shortSleeve = createContouredLimbMesh(
      [
        [0.064, -0.13],
        [0.060, -0.06],
        [0.052, 0.0],
      ],
      tunicMat,
      16,
    );
    shoulder.add(shortSleeve);

    const upperArmSkin = createContouredLimbMesh(
      [
        [0.032, -0.185],
        [0.038, -0.14],
        [0.040, -0.10],
      ],
      skinMat,
      14,
    );
    shoulder.add(upperArmSkin);

    const elbowSkin = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), skinMat);
    elbowSkin.position.y = -0.185;
    shoulder.add(elbowSkin);

    const forearm = new THREE.Group();
    forearm.position.y = -0.185;

    const lowerSkin = createContouredLimbMesh(
      [
        [0.023, -0.172],
        [0.028, -0.10],
        [0.033, -0.04],
        [0.031, 0.0],
      ],
      skinMat,
      14,
    );
    forearm.add(lowerSkin);

    const hand = createSculptedHand(skinMat, 1.0);
    hand.position.y = -0.192;
    forearm.add(hand);

    shoulder.add(forearm);
    bodyGroup.add(shoulder);
    return { shoulder, forearm };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const leftArmPivot = leftArm.shoulder;
  const rightArmPivot = rightArm.shoulder;
  const leftForearmPivot = leftArm.forearm;
  const rightForearmPivot = rightArm.forearm;

  // Handheld brass lantern for Valatine (used in dark Whispering Forest) + hip sky-lantern for Kael
  let lanternProp: THREE.Group | undefined;
  let lanternLight: THREE.PointLight | undefined;
  if (isValatine) {
    lanternProp = new THREE.Group();
    lanternProp.position.set(0, -0.205, 0.048);
    lanternProp.rotation.set(0.32, 0, 0);
    const lBrassMat = new THREE.MeshStandardMaterial({ color: 0xc28e3a, roughness: 0.34, metalness: 0.72 });
    const lDarkMat = new THREE.MeshStandardMaterial({ color: 0x2b1e14, roughness: 0.65 });
    const lGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xffa73b,
      emissiveIntensity: 2.6,
      roughness: 0.18,
    });
    const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12), lBrassMat);
    handleRing.position.y = 0.025;
    const capCone = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.045, 8), lDarkMat);
    capCone.position.y = -0.022;
    const glassCore = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.088, 8), lGlassMat);
    glassCore.position.y = -0.082;
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.024, 8), lDarkMat);
    basePlate.position.y = -0.132;
    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) / 2;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.095, 5), lBrassMat);
      strut.position.set(Math.cos(ang) * 0.042, -0.082, Math.sin(ang) * 0.042);
      lanternProp.add(strut);
    }
    lanternLight = new THREE.PointLight(0xffb84d, 0, 24, 1.15);
    lanternLight.position.set(0, -0.08, 0.06);
    lanternProp.add(handleRing, capCone, glassCore, basePlate, lanternLight);
    lanternProp.visible = false;
    leftForearmPivot.add(lanternProp);
  } else {
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-0.19, -0.22, 0.08);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.10, 10), brassMat);
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffedd5,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
        roughness: 0.25,
      }),
    );
    lanternGroup.add(frame, core);
    lanternLight = new THREE.PointLight(0xfbbf24, 0.9, 5.5, 2);
    lanternGroup.add(lanternLight);
    bodyGroup.add(lanternGroup);
  }

  // Smooth Contoured Wide-Leg Denim / Cargo Pants + Sleek Sculpted Sneakers (ZERO BoxGeometry!)
  const legClothMat = cloakMat;
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.58 });
  const sneakerAccentMat = new THREE.MeshStandardMaterial({
    color: isValatine ? 0xe2e8f0 : 0x334155,
    roughness: 0.52,
  });
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * (isValatine ? 0.068 : 0.098), 0, 0);

    if (isValatine) {
      const thigh = createAnatomicalThighMesh(legClothMat, side, 0.015, -0.188, 0.030, 22, 16);
      hip.add(thigh);
      classicJeansMeshes.push(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.175;

      // Tailored cropped mid-calf trouser cuff revealing Meryem's sculpted calf & ankle
      const croppedPant = createUvLatheMesh(
        [
          [0.068, -0.062],
          [0.065, -0.034],
          [0.060, 0.008],
        ],
        legClothMat,
        20,
        1.00,
        0.98,
        -Math.PI * 0.5,
        0.0,
        0.01,
        1.0,
        0.46,
      );
      croppedPant.position.z = -0.002;
      const pantRim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0065, 8, 20), legClothMat);
      pantRim.rotation.x = Math.PI / 2;
      pantRim.scale.set(1.0, 0.98, 1.0);
      pantRim.position.set(0, -0.060, -0.002);
      const pantHollow = new THREE.Mesh(new THREE.CircleGeometry(0.064, 16), hollowCuffMat);
      pantHollow.rotation.x = Math.PI / 2;
      pantHollow.position.set(0, -0.057, -0.002);

      // Authentic sculpted lower leg / calf (baldır) & delicate ankle emerging below cropped hem
      const bareLowerShin = createAnatomicalShinMesh(skinMat, side, 0, -0.184, -0.018);
      knee.add(croppedPant, pantRim, pantHollow, bareLowerShin);
      classicJeansMeshes.push(croppedPant, pantRim, pantHollow, bareLowerShin);

      const ankle = new THREE.Group();
      ankle.position.y = -0.17;

      const barefoot = createNaturalBarefootMesh(skinMat, side);
      classicShoeMeshes.push(barefoot);
      ankle.add(barefoot);

      knee.add(ankle);
      hip.add(knee);
      pelvisGroup.add(hip);
      return { hip, knee, ankle };
    }

    const thigh = createContouredLimbMesh(
      [
        [0.092, -0.18],
        [0.098, -0.09],
        [0.088, 0.0],
      ],
      legClothMat,
      18,
      0.96,
      0.94,
    );
    hip.add(thigh);

    // Smooth rounded extruded cargo pouch on outer thigh (no sharp brick!)
    const thighPocket = createSmoothRoundedBoxMesh(0.034, 0.098, 0.082, 0.012, legClothMat, 3);
    thighPocket.position.set(side * 0.088, -0.10, 0.005);
    hip.add(thighPocket);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 12), legClothMat);
    kneeJoint.scale.set(1.00, 1.0, 0.96);
    kneeJoint.position.y = -0.175;
    hip.add(kneeJoint);

    const knee = new THREE.Group();
    knee.position.y = -0.175;

    const shin = createContouredLimbMesh(
      [
        [0.106, -0.17],
        [0.100, -0.08],
        [0.092, 0.0],
      ],
      legClothMat,
      18,
      0.98,
      0.96,
    );
    knee.add(shin);

    const shinPocket = createSmoothRoundedBoxMesh(0.030, 0.086, 0.078, 0.011, legClothMat, 3);
    shinPocket.position.set(side * 0.098, -0.075, 0.005);
    knee.add(shinPocket);

    const ankleJoint = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), bootMat);
    ankleJoint.position.y = -0.17;
    knee.add(ankleJoint);

    const ankle = new THREE.Group();
    ankle.position.y = -0.17;

    const sneaker = createSculptedSneaker(bootMat, soleMat, sneakerAccentMat);
    ankle.add(sneaker);

    knee.add(ankle);
    hip.add(knee);
    pelvisGroup.add(hip);
    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  const leftLegPivot = leftLeg.hip;
  const rightLegPivot = rightLeg.hip;
  const leftKneePivot = leftLeg.knee;
  const rightKneePivot = rightLeg.knee;
  const leftAnklePivot = leftLeg.ankle;
  const rightAnklePivot = rightLeg.ankle;

  const scarfSegments: THREE.Mesh[] = [];

  // Right-hand sockets for Cafe (coffee, iced lemonade, hot Turkish tea), Greengrocer Fruit & Blacksmith Sword
  let coffeeCup: THREE.Group | undefined;
  let lemonadeGlass: THREE.Group | undefined;
  let teaGlass: THREE.Group | undefined;
  let heldFruit: THREE.Group | undefined;
  let fruitBodyMat: THREE.MeshStandardMaterial | undefined;
  let swordGroup: THREE.Group | undefined;
  let swordBladeMat: THREE.MeshStandardMaterial | undefined;
  let swordGuardMat: THREE.MeshStandardMaterial | undefined;
  let axeGroup: THREE.Group | undefined;
  let spearGroup: THREE.Group | undefined;
  let sawGroup: THREE.Group | undefined;
  let batGroup: THREE.Group | undefined;
  let wrenchGroup: THREE.Group | undefined;
  let wrenchSpinPivot: THREE.Group | undefined;
  if (isValatine) {
    coffeeCup = new THREE.Group();
    coffeeCup.position.set(0, -0.215, 0.045);
    coffeeCup.rotation.x = Math.PI * 0.45;
    const mugBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, 0.095, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.28 }),
    );
    const coffeeFill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.041, 0.015, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.2 }),
    );
    coffeeFill.position.y = 0.042;
    const mugHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, 0.008, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.28 }),
    );
    mugHandle.rotation.z = -Math.PI / 2;
    mugHandle.position.set(0.048, 0.0, 0);
    coffeeCup.add(mugBody, coffeeFill, mugHandle);
    coffeeCup.visible = false;
    rightForearmPivot.add(coffeeCup);

    lemonadeGlass = new THREE.Group();
    lemonadeGlass.position.set(0, -0.215, 0.045);
    lemonadeGlass.rotation.x = Math.PI * 0.45;
    const glassOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.036, 0.125, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f7fa,
        transparent: true,
        opacity: 0.45,
        roughness: 0.08,
      }),
    );
    const lemonLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.040, 0.032, 0.095, 10),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.2 }),
    );
    lemonLiquid.position.y = -0.008;
    const lemonSlice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.01, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    );
    lemonSlice.rotation.z = Math.PI / 2;
    lemonSlice.position.set(0.038, 0.056, 0);
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.4 }),
    );
    straw.position.set(-0.012, 0.042, 0);
    straw.rotation.z = 0.22;
    lemonadeGlass.add(glassOuter, lemonLiquid, lemonSlice, straw);
    lemonadeGlass.visible = false;
    rightForearmPivot.add(lemonadeGlass);

    // Classic crimson tea in tulip glass + porcelain saucer
    teaGlass = new THREE.Group();
    teaGlass.position.set(0, -0.215, 0.048);
    teaGlass.rotation.x = Math.PI * 0.45;
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.045, 0.014, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 }),
    );
    saucer.position.y = -0.045;
    const teaRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.034, 0.092, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
      }),
    );
    const teaLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.029, 0.072, 10),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0x7f1d1d, emissiveIntensity: 0.25, roughness: 0.18 }),
    );
    teaLiquid.position.y = -0.005;
    teaGlass.add(saucer, teaRim, teaLiquid);
    teaGlass.visible = false;
    rightForearmPivot.add(teaGlass);

    // Fresh Fruit prop for Greengrocer purchases
    heldFruit = new THREE.Group();
    heldFruit.position.set(0, -0.215, 0.045);
    heldFruit.rotation.x = Math.PI * 0.4;
    fruitBodyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42 });
    const fruitOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), fruitBodyMat);
    const fruitStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.008, 0.032, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 }),
    );
    fruitStem.position.y = 0.062;
    const fruitLeaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 }),
    );
    fruitLeaf.scale.set(1.4, 0.35, 0.7);
    fruitLeaf.position.set(0.02, 0.066, 0);
    heldFruit.add(fruitOrb, fruitStem, fruitLeaf);
    heldFruit.visible = false;
    rightForearmPivot.add(heldFruit);

    // Forged Blacksmith Tools container (Oduncu Baltası, Avcı Mızrağı, Marangoz Mişarı)
    swordGroup = new THREE.Group();
    swordGroup.position.set(0, -0.21, 0.055);
    swordGroup.rotation.x = Math.PI * 0.48;
    swordBladeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4ef,
      roughness: 0.28,
      metalness: 0.82,
    });
    swordGuardMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.36,
      metalness: 0.72,
    });
    const hickoryMat = new THREE.MeshStandardMaterial({ color: 0x6b3f21, roughness: 0.78 });
    const leatherWrapMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.88 });
    const ironCollarMat = new THREE.MeshStandardMaterial({ color: 0x3f4754, roughness: 0.42, metalness: 0.76 });
    const steelEdgeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.90 });

    // 1. Oduncu Baltası (Woodcutter's Axe)
    axeGroup = new THREE.Group();
    const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.74, 8), hickoryMat);
    axeHandle.position.y = 0.28;
    axeHandle.castShadow = true;
    const axePommel = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.020, 0.05, 8), leatherWrapMat);
    axePommel.position.y = -0.09;
    const axeGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.021, 0.16, 8), leatherWrapMat);
    axeGrip.position.y = 0.02;
    const axeCollar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.088, 0.064), ironCollarMat);
    axeCollar.position.set(0, 0.57, 0);
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.145, 0.14), swordBladeMat);
    axeHead.position.set(0, 0.565, 0.095);
    axeHead.castShadow = true;
    const axeBit = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.185, 0.048), steelEdgeMat);
    axeBit.position.set(0, 0.565, 0.172);
    const axePoll = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.072, 0.042), ironCollarMat);
    axePoll.position.set(0, 0.57, -0.048);
    axeGroup.add(axeHandle, axePommel, axeGrip, axeCollar, axeHead, axeBit, axePoll);
    swordGroup.add(axeGroup);

    // 2. Avcı Mızrağı (Hunting Spear)
    spearGroup = new THREE.Group();
    const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 1.24, 8), hickoryMat);
    spearShaft.position.y = 0.36;
    spearShaft.castShadow = true;
    const spearWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.22, 8), leatherWrapMat);
    spearWrap.position.y = 0.03;
    const spearFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.017, 0.09, 8), swordGuardMat);
    spearFerrule.position.y = 0.98;
    const spearLug = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.024), swordGuardMat);
    spearLug.position.y = 1.015;
    const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 4), steelEdgeMat);
    spearHead.scale.set(0.45, 1.0, 1.0);
    spearHead.position.y = 1.155;
    spearHead.castShadow = true;
    const spearButt = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.06, 6), ironCollarMat);
    spearButt.rotation.x = Math.PI;
    spearButt.position.y = -0.285;
    spearGroup.add(spearShaft, spearWrap, spearFerrule, spearLug, spearHead, spearButt);
    spearGroup.visible = false;
    swordGroup.add(spearGroup);

    // 3. Marangoz Mişarı (Carpenter's Hand Saw)
    sawGroup = new THREE.Group();
    const sawGripBack = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.036), hickoryMat);
    sawGripBack.position.set(0, -0.02, -0.015);
    const sawGripTop = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.115), hickoryMat);
    sawGripTop.position.set(0, 0.045, 0.03);
    const sawGripBot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.095), hickoryMat);
    sawGripBot.position.set(0, -0.075, 0.024);
    const sawGripFront = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.145, 0.042), hickoryMat);
    sawGripFront.position.set(0, -0.015, 0.072);
    const sawBlade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.56, 0.115), swordBladeMat);
    sawBlade.position.set(0, 0.30, 0.036);
    sawBlade.castShadow = true;
    const sawSpine = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.54, 0.018), ironCollarMat);
    sawSpine.position.set(0, 0.295, -0.022);
    sawGroup.add(sawGripBack, sawGripTop, sawGripBot, sawGripFront, sawBlade, sawSpine);
    for (let rt = 0; rt < 3; rt++) {
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.034, 6), swordGuardMat);
      rivet.rotation.z = Math.PI / 2;
      rivet.position.set(0, -0.045 + rt * 0.042, 0.072);
      sawGroup.add(rivet);
    }
    for (let t = 0; t < 11; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.026, 3), steelEdgeMat);
      tooth.rotation.x = Math.PI / 2;
      tooth.scale.set(0.32, 1.0, 1.0);
      tooth.position.set(0, 0.065 + t * 0.046, 0.102);
      sawGroup.add(tooth);
    }
    sawGroup.visible = false;
    swordGroup.add(sawGroup);

    // 4. Dikenli Beyzbol Sopası (Black & Purple-Striped Spiked Baseball Bat)
    batGroup = new THREE.Group();
    const batBlackMat = new THREE.MeshStandardMaterial({ color: 0x101016, roughness: 0.42, metalness: 0.25 });
    const batPurpleMat = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.34, metalness: 0.35 });
    const batGripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.26, 10), batPurpleMat);
    batGripMesh.position.y = 0.08;
    const batPommelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.026, 10), batBlackMat);
    batPommelMesh.position.y = -0.055;
    const batBarrelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.020, 0.56, 12), batBlackMat);
    batBarrelMesh.position.y = 0.48;
    batBarrelMesh.castShadow = true;
    const batTipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), batBlackMat);
    batTipMesh.scale.set(1, 0.48, 1);
    batTipMesh.position.y = 0.76;
    batGroup.add(batGripMesh, batPommelMesh, batBarrelMesh, batTipMesh);
    [0.24, 0.68].forEach((ry) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(ry > 0.5 ? 0.039 : 0.024, 0.005, 6, 14), batPurpleMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      batGroup!.add(band);
    });
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const ang = (sIdx * Math.PI) / 2;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.42, 0.009), batPurpleMat);
      stripe.position.set(Math.cos(ang) * 0.033, 0.49, Math.sin(ang) * 0.033);
      batGroup.add(stripe);
    }
    for (let ring = 0; ring < 3; ring++) {
      const ry = 0.48 + ring * 0.10;
      const rad = 0.035 + ring * 0.0035;
      for (let k = 0; k < 4; k++) {
        const ka = (k * Math.PI) / 2 + ring * 0.78;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.042, 6), steelEdgeMat);
        spike.position.set(Math.cos(ka) * (rad + 0.018), ry, Math.sin(ka) * (rad + 0.018));
        spike.rotation.z = -Math.cos(ka) * (Math.PI * 0.5);
        spike.rotation.x = Math.sin(ka) * (Math.PI * 0.5);
        batGroup.add(spike);
      }
    }
    batGroup.visible = false;
    swordGroup.add(batGroup);

    // 5. Kırmızı Siyah Şeritli Gaz Açarı (Red & Black-Striped Pipe Wrench)
    wrenchGroup = new THREE.Group();
    wrenchSpinPivot = new THREE.Group();
    wrenchSpinPivot.position.set(0, 0.21, 0);
    wrenchGroup.add(wrenchSpinPivot);

    const wrenchCanvas = document.createElement('canvas');
    wrenchCanvas.width = 256;
    wrenchCanvas.height = 512;
    const wctx = wrenchCanvas.getContext('2d')!;
    wctx.fillStyle = '#dc2626';
    wctx.fillRect(0, 0, 256, 512);
    wctx.fillStyle = '#111116';
    for (let sy = -256; sy < 768; sy += 64) {
      wctx.beginPath();
      wctx.moveTo(0, sy);
      wctx.lineTo(256, sy + 96);
      wctx.lineTo(256, sy + 124);
      wctx.lineTo(0, sy + 28);
      wctx.closePath();
      wctx.fill();
    }
    const wrenchStripeTex = registerSharedModelTexture(new THREE.CanvasTexture(wrenchCanvas));
    wrenchStripeTex.colorSpace = THREE.SRGBColorSpace;
    wrenchStripeTex.needsUpdate = true;

    const wrenchStripedMat = new THREE.MeshStandardMaterial({
      map: wrenchStripeTex,
      roughness: 0.34,
      metalness: 0.45,
    });
    const wrenchRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.48,
    });
    const wrenchBlackMat = new THREE.MeshStandardMaterial({
      color: 0x111116,
      roughness: 0.56,
      metalness: 0.28,
    });
    const wrenchSteelMat = new THREE.MeshStandardMaterial({
      color: 0x52525b,
      roughness: 0.26,
      metalness: 0.86,
    });

    const cy = -0.21; // offset so spin pivot sits at center of wrench mass
    const wBeam = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.42, 0.040), wrenchStripedMat);
    wBeam.position.set(0, cy + 0.16, 0);
    wBeam.castShadow = true;
    const wSideRailA = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.012), wrenchRedMat);
    wSideRailA.position.set(0, cy + 0.16, -0.016);
    const wSideRailB = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.012), wrenchRedMat);
    wSideRailB.position.set(0, cy + 0.16, 0.016);
    const wGripCollar = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.044), wrenchBlackMat);
    wGripCollar.position.set(0, cy + 0.01, 0);
    const wPommelEye = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.007, 6, 12), wrenchBlackMat);
    wPommelEye.rotation.y = Math.PI * 0.5;
    wPommelEye.position.set(0, cy - 0.068, 0);

    // Black accent bands on shaft
    [0.10, 0.24].forEach((by) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.046), wrenchBlackMat);
      band.position.set(0, cy + by, 0);
      wrenchSpinPivot!.add(band);
    });

    // Lower housing & fixed heel jaw
    const wHousing = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.105, 0.068), wrenchRedMat);
    wHousing.position.set(0, cy + 0.40, 0.018);
    wHousing.castShadow = true;
    const wHeelJaw = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.068), wrenchRedMat);
    wHeelJaw.position.set(0, cy + 0.435, 0.064);
    const wHeelTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.014, 0.044), wrenchSteelMat);
    wHeelTeeth.position.set(0, cy + 0.456, 0.072);

    // Knurled adjustment nut wheel inside housing slot
    const wNut = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12), wrenchSteelMat);
    wNut.position.set(0, cy + 0.398, 0.048);
    for (let r = -1; r <= 1; r++) {
      const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.003, 5, 12), wrenchBlackMat);
      ridge.rotation.x = Math.PI * 0.5;
      ridge.position.set(0, cy + 0.398 + r * 0.009, 0.048);
      wrenchSpinPivot.add(ridge);
    }

    // Sliding top hook jaw
    const wSlideShank = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.19, 0.024), wrenchBlackMat);
    wSlideShank.position.set(0, cy + 0.45, 0.022);
    const wHookBack = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 0.082), wrenchRedMat);
    wHookBack.position.set(0, cy + 0.525, 0.050);
    wHookBack.castShadow = true;
    const wHookTip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.046, 0.030), wrenchRedMat);
    wHookTip.position.set(0, cy + 0.495, 0.086);
    const wHookTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.044), wrenchSteelMat);
    wHookTeeth.position.set(0, cy + 0.496, 0.068);

    wrenchSpinPivot.add(
      wBeam,
      wSideRailA,
      wSideRailB,
      wGripCollar,
      wPommelEye,
      wHousing,
      wHeelJaw,
      wHeelTeeth,
      wNut,
      wSlideShank,
      wHookBack,
      wHookTip,
      wHookTeeth,
    );
    wrenchGroup.visible = false;
    swordGroup.add(wrenchGroup);

    swordGroup.visible = false;
    rightForearmPivot.add(swordGroup);
  }

  let cameraProp: THREE.Group | undefined;
  let menuBookProp: THREE.Group | undefined;
  let diningForkProp: THREE.Group | undefined;
  if (isValatine) {
    cameraProp = createVintageCameraModel(textures);
    cameraProp.position.set(0, -0.22, 0.045);
    cameraProp.rotation.set(Math.PI * 0.5, 0, 0);
    cameraProp.visible = false;
    rightForearmPivot.add(cameraProp);

    menuBookProp = createMenuBookProp();
    menuBookProp.position.set(-0.02, -0.21, 0.08);
    menuBookProp.rotation.set(Math.PI * 0.36, 0.12, 0.05);
    menuBookProp.visible = false;
    rightForearmPivot.add(menuBookProp);

    diningForkProp = new THREE.Group();
    diningForkProp.position.set(0, -0.215, 0.048);
    diningForkProp.rotation.set(Math.PI * 0.42, 0, 0.08);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.84, roughness: 0.22 });
    const forkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.145, 8), steelMat);
    forkShaft.position.y = 0.05;
    const forkBridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.008), steelMat);
    forkBridge.position.y = 0.122;
    [-0.013, 0, 0.013].forEach((tx) => {
      const tine = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.042, 0.006), steelMat);
      tine.position.set(tx, 0.146, 0);
      diningForkProp!.add(tine);
    });
    const morsel = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.52 }),
    );
    morsel.position.set(0, 0.155, 0.008);
    diningForkProp.add(forkShaft, forkBridge, morsel);
    diningForkProp.visible = false;
    rightForearmPivot.add(diningForkProp);
  }

  // Player Surprise '?' Mark (above head) & Animated Folding Rain Umbrella (attached to LEFT hand so right hand can wield tools/weapons)
  const questionMarkSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getQuestionMarkTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  questionMarkSprite.position.set(0, 0.40, 0.04);
  questionMarkSprite.scale.set(0.38, 0.38, 1);
  questionMarkSprite.visible = false;
  headGroup.add(questionMarkSprite);

  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.position.set(0, -0.20, 0.032);
  umbrellaPivot.rotation.set(1.38, 0, -0.16);
  umbrellaPivot.visible = false;

  const umbWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.6 });
  const umbBrassMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    roughness: 0.28,
    metalness: 0.8,
  });
  const umbCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x67d4ef,
    roughness: 0.36,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const umbTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });

  const handleHook = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.011, 8, 14, Math.PI),
    umbWoodMat,
  );
  handleHook.rotation.z = Math.PI;
  handleHook.position.set(0, -0.045, -0.036);
  const handleCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.08, 8),
    umbWoodMat,
  );
  handleCollar.position.y = 0.0;
  const umbShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.010, 0.011, 0.86, 8),
    umbBrassMat,
  );
  umbShaft.position.y = 0.43;

  const umbrellaCanopyPivot = new THREE.Group();
  umbrellaCanopyPivot.position.set(0, 0.78, 0);

  const umbDome = new THREE.Mesh(
    new THREE.ConeGeometry(0.58, 0.22, 10, 1, true),
    umbCanopyMat,
  );
  umbDome.position.y = 0.06;
  umbDome.castShadow = true;

  const umbInnerCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.09, 10, 1, true),
    umbTrimMat,
  );
  umbInnerCap.position.y = 0.135;

  const umbRim = new THREE.Mesh(new THREE.TorusGeometry(0.565, 0.016, 6, 10), umbTrimMat);
  umbRim.rotation.x = Math.PI / 2;
  umbRim.position.y = -0.045;

  for (let r = 0; r < 10; r++) {
    const ang = (r / 10) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.56, 5),
      umbBrassMat,
    );
    rib.position.set(Math.cos(ang) * 0.26, 0.035, Math.sin(ang) * 0.26);
    rib.rotation.z = Math.cos(ang) * 1.18;
    rib.rotation.x = -Math.sin(ang) * 1.18;
    umbrellaCanopyPivot.add(rib);
  }
  const umbFinial = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.09, 8), umbBrassMat);
  umbFinial.position.y = 0.21;

  umbrellaCanopyPivot.add(umbDome, umbInnerCap, umbRim, umbFinial);
  umbrellaPivot.add(handleHook, handleCollar, umbShaft, umbrellaCanopyPivot);
  leftForearmPivot.add(umbrellaPivot);

  const wettableMaterials: WettableMaterialEntry[] = [
    skinMat,
    tunicMat,
    cloakMat,
    hairMat,
    hairHighlightMat,
    bootMat,
  ].map((mat) => ({
    mat,
    baseColor: mat.color.clone(),
    baseRoughness: mat.roughness,
  }));

  let wardrobe: ValatineWardrobeRig | undefined;
  if (isValatine) {
    wardrobe = buildValatineWardrobe({
      pelvisGroup,
      bodyGroup,
      headGroup,
      leftArmPivot,
      rightArmPivot,
      leftForearmPivot,
      rightForearmPivot,
      leftLegPivot,
      rightLegPivot,
      leftKneePivot,
      rightKneePivot,
      leftAnklePivot,
      rightAnklePivot,
      skinMat,
      tunicMat,
      cloakMat,
      bootMat,
      classicHoodieMeshes,
      classicJeansMeshes,
      classicArmSleeveMeshes,
      classicShoeMeshes,
      hairChainObjects: hoodHiddenHairMeshes,
    });
  }

  return {
    root,
    pelvisGroup,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftForearmPivot,
    rightForearmPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftAnklePivot,
    rightAnklePivot,
    leftEyelid,
    rightEyelid,
    scarfSegments,
    hairChains,
    skinMat,
    tunicMat,
    cloakMat,
    bootMat,
    wettableMaterials,
    coffeeCup,
    lemonadeGlass,
    teaGlass,
    heldFruit,
    fruitBodyMat,
    swordGroup,
    swordBladeMat,
    swordGuardMat,
    axeGroup,
    spearGroup,
    sawGroup,
    batGroup,
    wrenchGroup,
    wrenchSpinPivot,
    umbrellaPivot,
    umbrellaCanopyPivot,
    cameraProp,
    menuBookProp,
    diningForkProp,
    questionMarkSprite,
    lanternProp,
    lanternLight,
    wardrobe,
  };
}

export function createBeachGirlModel(): BeachGirlRig {
  const root = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.45;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.27;
  pelvisGroup.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfbe0d2, roughness: 0.62 });
  const teeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x476b99, roughness: 0.82 });
  const denimDarkMat = new THREE.MeshStandardMaterial({ color: 0x35537a, roughness: 0.84 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x109cb3, roughness: 0.62 });
  const hairLightMat = new THREE.MeshStandardMaterial({ color: 0x1cc4dc, roughness: 0.58 });
  const redRibbonMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
  const whiteRibbonMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.58 });
  const sneakerAccentMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });

  // Smooth Contoured High-Waisted Jeans, Slender Waist, Crop Tee & Rounded Shoulders
  const jeanWaist = createContouredLimbMesh(
    [
      [0.184, -0.075],
      [0.172, 0.01],
      [0.144, 0.12],
      [0.140, 0.155],
    ],
    denimMat,
    24,
    1.03,
    0.84,
  );
  pelvisGroup.add(jeanWaist);

  const beltBand = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.018, 8, 22), denimDarkMat);
  beltBand.rotation.x = Math.PI / 2;
  beltBand.scale.set(1.02, 0.84, 1.0);
  beltBand.position.y = 0.145;
  pelvisGroup.add(beltBand);

  const midriff = createContouredLimbMesh(
    [
      [0.132, -0.145],
      [0.118, -0.095],
      [0.124, -0.05],
    ],
    skinMat,
    20,
    1.02,
    0.82,
  );
  bodyGroup.add(midriff);

  const cropTee = createContouredLimbMesh(
    [
      [0.144, -0.06],
      [0.152, 0.05],
      [0.146, 0.16],
      [0.102, 0.215],
      [0.044, 0.235],
    ],
    teeMat,
    24,
    1.04,
    0.82,
  );
  bodyGroup.add(cropTee);

  const chestShoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.19, 8, 12), teeMat);
  chestShoulders.rotation.z = Math.PI / 2;
  chestShoulders.scale.set(0.86, 1.0, 0.90);
  chestShoulders.position.y = 0.175;
  chestShoulders.castShadow = true;
  bodyGroup.add(chestShoulders);

  const neck = createContouredLimbMesh(
    [
      [0.052, -0.045],
      [0.042, 0.0],
      [0.038, 0.05],
    ],
    skinMat,
    16,
  );
  neck.position.y = 0.258;
  bodyGroup.add(neck);

  // Cute Sculpted Anime Head with Huge Turquoise/Navy Eyes & Curved Twin Pigtails + Striped Bow
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.45;
  bodyGroup.add(headGroup);

  const head = createSculptedHeadMesh(0.170, skinMat, 0.84);
  head.scale.set(1.05, 0.98, 0.97);
  headGroup.add(head);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), skinMat);
    ear.scale.set(0.58, 1.08, 0.52);
    ear.position.set(side * 0.168, -0.020, -0.008);
    headGroup.add(ear);
  });

  attachAnimeFacePatch(headGroup, 0.170, 1.05, 0.98, 0.97, 'miya', 0.84);

  // Smooth Turquoise Hair Cap (tilted cleanly backward, zero bangs over face)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.180, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hairMat,
  );
  hairCap.rotation.x = -0.44;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // High Voluminous Curly Twin Pigtails (smooth layered curls instead of sharp cones)
  const makePigtail = (side: -1 | 1): { pivot: THREE.Group; tip: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.175, 0.095, -0.055);

    const puff1 = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), hairMat);
    puff1.position.set(side * 0.054, 0.01, -0.015);
    puff1.castShadow = true;
    pivot.add(puff1);

    const puff2 = new THREE.Mesh(new THREE.SphereGeometry(0.080, 16, 12), hairLightMat);
    puff2.position.set(side * 0.088, -0.062, -0.024);
    puff2.castShadow = true;
    pivot.add(puff2);

    const tip = new THREE.Group();
    tip.position.set(side * 0.088, -0.10, -0.02);
    const curlA = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), hairMat);
    curlA.position.set(side * 0.014, -0.052, 0);
    const curlB = createCurvedHairStrandMesh(0.048, 0.006, 0.125, 0.02, -side * 0.035, hairLightMat, 0.85);
    curlB.position.set(side * 0.014, -0.065, 0.008);
    tip.add(curlA, curlB);
    pivot.add(tip);

    headGroup.add(pivot);
    return { pivot, tip };
  };
  const leftPg = makePigtail(-1);
  const rightPg = makePigtail(1);

  // Soft Rounded Red-and-White Striped Bow (Zero sharp BoxGeometry!)
  const bowPivot = new THREE.Group();
  bowPivot.position.set(-0.14, 0.165, -0.015);
  bowPivot.rotation.set(-0.1, 0.25, 0.32);

  [-1, 1].forEach((bSide) => {
    const loop = createSmoothRoundedBoxMesh(0.088, 0.064, 0.030, 0.016, redRibbonMat, 3);
    loop.position.set(bSide * 0.046, 0.008, 0);
    loop.rotation.z = bSide * 0.16;
    bowPivot.add(loop);

    const stripe = createSmoothRoundedBoxMesh(0.048, 0.020, 0.034, 0.006, whiteRibbonMat, 2);
    stripe.position.set(bSide * 0.048, 0.008, 0);
    stripe.rotation.z = bSide * 0.16;
    bowPivot.add(stripe);

    const tail = createSmoothRoundedBoxMesh(0.024, 0.082, 0.012, 0.006, bSide === -1 ? redRibbonMat : whiteRibbonMat, 2);
    tail.position.set(bSide * 0.025, -0.050, -0.004);
    tail.rotation.z = bSide * 0.32;
    bowPivot.add(tail);
  });
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), redRibbonMat);
  bowPivot.add(bowKnot);
  headGroup.add(bowPivot);

  // Smooth Contoured Arms + Sculpted Anatomical Hands
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.172, 0.175, 0);

    const shortSleeve = createContouredLimbMesh(
      [
        [0.052, -0.105],
        [0.048, -0.045],
        [0.042, 0.0],
      ],
      teeMat,
      14,
    );
    shoulder.add(shortSleeve);

    const upperArmSkin = createContouredLimbMesh(
      [
        [0.028, -0.185],
        [0.032, -0.13],
        [0.034, -0.09],
      ],
      skinMat,
      14,
    );
    shoulder.add(upperArmSkin);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), skinMat);
    elbow.position.y = -0.185;
    shoulder.add(elbow);

    const forearm = new THREE.Group();
    forearm.position.y = -0.185;
    const lowerArm = createContouredLimbMesh(
      [
        [0.022, -0.165],
        [0.026, -0.09],
        [0.029, -0.03],
        [0.028, 0.0],
      ],
      skinMat,
      14,
    );
    forearm.add(lowerArm);

    const hand = createSculptedHand(skinMat, 0.92);
    hand.position.y = -0.182;
    forearm.add(hand);

    shoulder.add(forearm);
    bodyGroup.add(shoulder);
    return { shoulder, forearm };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Contoured Wide-Leg Blue Jeans & Sleek Sculpted White Sneakers
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.098, 0, 0);

    const thigh = createContouredLimbMesh(
      [
        [0.092, -0.18],
        [0.096, -0.09],
        [0.086, 0.0],
      ],
      denimMat,
      18,
      0.96,
      0.94,
    );
    hip.add(thigh);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 12), denimMat);
    kneeJoint.position.y = -0.175;
    hip.add(kneeJoint);

    const knee = new THREE.Group();
    knee.position.y = -0.175;

    const shin = createContouredLimbMesh(
      [
        [0.108, -0.17],
        [0.102, -0.08],
        [0.094, 0.0],
      ],
      denimMat,
      18,
      0.98,
      0.96,
    );
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -0.17;

    const sneaker = createSculptedSneaker(shoeMat, soleMat, sneakerAccentMat);
    ankle.add(sneaker);

    knee.add(ankle);
    hip.add(knee);
    pelvisGroup.add(hip);
    return { hip, knee, ankle };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Wrapped colorful candy & tall iced lemonade glass attached to Miya's right hand
  const candyProp = new THREE.Group();
  candyProp.position.set(0, -0.195, 0.04);
  const candyCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.32 }),
  );
  candyCore.scale.set(1.3, 0.9, 0.9);
  const candyBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.040, 0.040, 0.025, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 }),
  );
  candyBand.rotation.z = Math.PI / 2;
  const wrapL = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.045, 7), whiteRibbonMat);
  wrapL.rotation.z = -Math.PI / 2;
  wrapL.position.x = -0.055;
  const wrapR = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.045, 7), whiteRibbonMat);
  wrapR.rotation.z = Math.PI / 2;
  wrapR.position.x = 0.055;
  candyProp.add(candyCore, candyBand, wrapL, wrapR);
  candyProp.visible = false;
  rightArm.forearm.add(candyProp);

  const lemonadeGlass = new THREE.Group();
  lemonadeGlass.position.set(0, -0.195, 0.045);
  lemonadeGlass.rotation.x = Math.PI * 0.45;
  const glassOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.034, 0.12, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.45, roughness: 0.08 }),
  );
  const lemonLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.030, 0.09, 10),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.2 }),
  );
  lemonLiquid.position.y = -0.008;
  const lemonSlice = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.01, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
  );
  lemonSlice.rotation.z = Math.PI / 2;
  lemonSlice.position.set(0.036, 0.054, 0);
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.135, 6),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 }),
  );
  straw.position.set(-0.012, 0.040, 0);
  straw.rotation.z = 0.22;
  lemonadeGlass.add(glassOuter, lemonLiquid, lemonSlice, straw);
  lemonadeGlass.visible = false;
  rightArm.forearm.add(lemonadeGlass);

  // Warm Coffee Mug, Tulip Tea Glass & Honey Pastry Snack for Miya story breaks
  const coffeeCup = new THREE.Group();
  coffeeCup.position.set(0, -0.195, 0.045);
  coffeeCup.rotation.x = Math.PI * 0.45;
  const mMugMat = new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.24 });
  const mMugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.092, 12), mMugMat);
  const mCoffeeFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.040, 0.040, 0.012, 10),
    new THREE.MeshStandardMaterial({ color: 0x452212, roughness: 0.18 }),
  );
  mCoffeeFill.position.y = 0.040;
  const mCupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12), mMugMat);
  mCupHandle.position.set(0.046, 0, 0);
  coffeeCup.add(mMugBody, mCoffeeFill, mCupHandle);
  coffeeCup.visible = false;
  rightArm.forearm.add(coffeeCup);

  const teaGlass = new THREE.Group();
  teaGlass.position.set(0, -0.195, 0.046);
  teaGlass.rotation.x = Math.PI * 0.45;
  const mSaucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.044, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 }),
  );
  mSaucer.position.y = -0.042;
  const mTeaGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.040, 0.032, 0.088, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, roughness: 0.08 }),
  );
  const mTeaLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.027, 0.068, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.18 }),
  );
  mTeaLiquid.position.y = -0.004;
  teaGlass.add(mSaucer, mTeaGlass, mTeaLiquid);
  teaGlass.visible = false;
  rightArm.forearm.add(teaGlass);

  const snackProp = new THREE.Group();
  snackProp.position.set(0, -0.195, 0.045);
  snackProp.rotation.x = Math.PI * 0.4;
  const pastry = new THREE.Mesh(
    new THREE.SphereGeometry(0.046, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.56 }),
  );
  pastry.scale.set(1.15, 0.68, 0.95);
  const berryTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 }),
  );
  berryTop.position.y = 0.03;
  snackProp.add(pastry, berryTop);
  snackProp.visible = false;
  rightArm.forearm.add(snackProp);

  // Turquoise & Coral Rain Umbrella for Miya (opens in rain, even during cutscenes!)
  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.position.set(0, -0.195, 0.032);
  umbrellaPivot.rotation.set(1.38, 0, 0.16);
  umbrellaPivot.visible = false;
  const mUmbWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.62 });
  const mUmbBrassMat = new THREE.MeshStandardMaterial({ color: 0xe6be68, roughness: 0.28, metalness: 0.8 });
  const mUmbCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
  const mUmbTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const mHandleHook = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.010, 8, 12, Math.PI), mUmbWoodMat);
  mHandleHook.rotation.z = Math.PI;
  mHandleHook.position.set(0, -0.042, -0.034);
  const mShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.011, 0.84, 8), mUmbBrassMat);
  mShaft.position.y = 0.42;
  const umbrellaCanopyPivot = new THREE.Group();
  umbrellaCanopyPivot.position.set(0, 0.76, 0);
  const mDome = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.21, 10, 1, true), mUmbCanopyMat);
  mDome.position.y = 0.06;
  mDome.castShadow = true;
  const mRim = new THREE.Mesh(new THREE.TorusGeometry(0.545, 0.015, 6, 10), mUmbTrimMat);
  mRim.rotation.x = Math.PI / 2;
  mRim.position.y = -0.042;
  const mFinial = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.085, 8), mUmbBrassMat);
  mFinial.position.y = 0.20;
  umbrellaCanopyPivot.add(mDome, mRim, mFinial);
  umbrellaPivot.add(mHandleHook, mShaft, umbrellaCanopyPivot);
  rightArm.forearm.add(umbrellaPivot);

  return {
    root,
    pelvisGroup,
    bodyGroup,
    headGroup,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearm,
    rightForearmPivot: rightArm.forearm,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftKneePivot: leftLeg.knee,
    rightKneePivot: rightLeg.knee,
    leftAnklePivot: leftLeg.ankle,
    rightAnklePivot: rightLeg.ankle,
    leftPigtailPivot: leftPg.pivot,
    rightPigtailPivot: rightPg.pivot,
    leftPigtailTip: leftPg.tip,
    rightPigtailTip: rightPg.tip,
    bowPivot,
    candyProp,
    lemonadeGlass,
    coffeeCup,
    teaGlass,
    snackProp,
    umbrellaPivot,
    umbrellaCanopyPivot,
  };
}

let flyingBeeSailTexCache: THREE.CanvasTexture | null = null;
function getFlyingBeeSailTexture(showTrail = true): THREE.CanvasTexture {
  if (showTrail && flyingBeeSailTexCache) return flyingBeeSailTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm cream parchment canvas backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 512);
  bgGrad.addColorStop(0, '#fdf3e2');
  bgGrad.addColorStop(1, '#f3dec0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Cute dashed flight trail behind bee
  if (showTrail) {
    ctx.strokeStyle = '#7c5333';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.moveTo(295, 290);
    ctx.quadraticCurveTo(370, 340, 448, 302);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Cute smiling cartoon bee in center
  ctx.save();
  ctx.translate(232, 245);

  // Translucent back & front wings
  ctx.fillStyle = 'rgba(255, 250, 232, 0.92)';
  ctx.strokeStyle = '#92622e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(-8, -68, 42, 28, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(42, -58, 38, 24, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Golden plump body
  ctx.fillStyle = '#f5b833';
  ctx.strokeStyle = '#6b3e1b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(10, 8, 72, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm brown stripes clipped inside body
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(10, 8, 69, 59, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#6b3e1b';
  ctx.fillRect(8, -65, 22, 150);
  ctx.fillRect(46, -65, 22, 150);
  ctx.restore();

  // Tiny stinger
  ctx.fillStyle = '#6b3e1b';
  ctx.beginPath();
  ctx.moveTo(80, 4);
  ctx.lineTo(100, 14);
  ctx.lineTo(78, 24);
  ctx.closePath();
  ctx.fill();

  // Antennae
  ctx.strokeStyle = '#6b3e1b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-26, -42);
  ctx.quadraticCurveTo(-38, -74, -22, -82);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, -46);
  ctx.quadraticCurveTo(2, -76, 16, -78);
  ctx.stroke();
  ctx.fillStyle = '#6b3e1b';
  ctx.beginPath();
  ctx.arc(-22, -82, 7, 0, Math.PI * 2);
  ctx.arc(16, -78, 7, 0, Math.PI * 2);
  ctx.fill();

  // Happy eyes, blush & cute smile facing left
  ctx.fillStyle = '#3b1e0a';
  ctx.beginPath();
  ctx.arc(-34, -4, 7.5, 0, Math.PI * 2);
  ctx.arc(-2, -4, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 114, 138, 0.55)';
  ctx.beginPath();
  ctx.arc(-44, 12, 9, 0, Math.PI * 2);
  ctx.arc(8, 12, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3b1e0a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-18, 12, 11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  if (showTrail) flyingBeeSailTexCache = tex;
  return tex;
}

export function createFlyingBoat(textures: ProceduralTextureSet): FlyingBoatRig {
  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  root.add(hullGroup);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    color: 0x9c6036,
    roughness: 0.66,
    metalness: 0.06,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x4c2b17,
    roughness: 0.72,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b44a,
    roughness: 0.24,
    metalness: 0.86,
  });
  const redTileMat = new THREE.MeshStandardMaterial({
    color: 0xc23846,
    roughness: 0.54,
    metalness: 0.05,
  });
  const creamRoofMat = new THREE.MeshStandardMaterial({
    color: 0xf7ead6,
    roughness: 0.72,
  });
  const glowAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.22,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.58 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8a52, roughness: 0.74 });
  const blossomMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.62 });

  const beeSailTex = getFlyingBeeSailTexture(true);
  const beeSailMat = new THREE.MeshStandardMaterial({
    map: beeSailTex,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const plainSailMat = new THREE.MeshStandardMaterial({
    color: 0xfbf0de,
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const beeBadgeMat = new THREE.MeshStandardMaterial({
    map: getFlyingBeeSailTexture(false),
    roughness: 0.55,
  });

  // 1. Classic Warm Wooden Airship Hull (clear foredeck at x=1.2..3.6 for Valatine & Kael)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-3.45, 0.35);
  hullShape.quadraticCurveTo(-1.3, -1.05, 1.4, -0.92);
  hullShape.quadraticCurveTo(3.4, -0.62, 4.15, 0.92);
  hullShape.lineTo(3.65, 1.06);
  hullShape.quadraticCurveTo(1.3, 0.52, -1.1, 0.72);
  hullShape.lineTo(-3.25, 1.25);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    steps: 2,
    depth: 2.24,
    bevelEnabled: true,
    bevelThickness: 0.20,
    bevelSize: 0.16,
    bevelSegments: 3,
  });
  hullGeo.translate(0, 0, -1.12);
  const hull = new THREE.Mesh(hullGeo, woodMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  hullGroup.add(hull);

  // Foredeck planking floor (top at y = 0.83 so characters at y = 0.84 stand flush!)
  const foreDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.24), darkWoodMat);
  foreDeck.position.set(1.65, 0.76, 0);
  foreDeck.receiveShadow = true;
  hullGroup.add(foreDeck);

  // Aft Poop Deck platform
  const aftDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 2.20), darkWoodMat);
  aftDeck.position.set(-2.05, 1.26, 0);
  aftDeck.receiveShadow = true;
  hullGroup.add(aftDeck);

  // Gleaming Gold Keel Trim, Gunwale Rails & Bow Scrollwork
  const keelFin = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.42, 0.24, 16), brassMat);
  keelFin.rotation.x = Math.PI / 2;
  keelFin.scale.set(1.45, 1.0, 0.72);
  keelFin.position.set(0.35, -0.94, 0);
  hullGroup.add(keelFin);

  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), brassMat);
  coreCrystal.position.set(0.35, -1.12, 0);
  hullGroup.add(coreCrystal);

  // Side Deck Wooden & Gold Railings along foredeck + aft terrace
  [-1.08, 1.08].forEach((zSide) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.0, 8), brassMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(1.65, 1.24, zSide);
    hullGroup.add(rail);

    for (let px = -0.2; px <= 3.5; px += 0.74) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.44, 8), darkWoodMat);
      post.position.set(px, 1.02, zSide);
      hullGroup.add(post);
    }

    // Bow Bee Emblem Medallion + Golden Scroll Trim
    const badgeFrame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 10, 22), brassMat);
    badgeFrame.position.set(1.95, 0.28, zSide * 1.19);
    hullGroup.add(badgeFrame);

    const badgeFace = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), beeBadgeMat);
    badgeFace.position.set(1.95, 0.28, zSide * 1.20);
    if (zSide < 0) badgeFace.rotation.y = Math.PI;
    hullGroup.add(badgeFace);

    const scrollCurve = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 16, Math.PI * 0.9), brassMat);
    scrollCurve.position.set(2.65, 0.42, zSide * 1.18);
    scrollCurve.rotation.z = -0.35;
    hullGroup.add(scrollCurve);

    // Twin Glowing Round Golden Portholes
    [0.45, -0.42].forEach((px) => {
      const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 18), brassMat);
      portRing.position.set(px, 0.14, zSide * 1.20);
      const portGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14), glowAmberMat);
      portGlass.rotation.x = Math.PI / 2;
      portGlass.position.set(px, 0.14, zSide * 1.19);
      hullGroup.add(portRing, portGlass);
    });

    // Red-and-White Striped Lifebuoy Ring on aft flank
    const buoyGroup = new THREE.Group();
    buoyGroup.position.set(-1.35, 0.16, zSide * 1.24);
    const buoyWhite = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 10, 20), whiteMat);
    buoyGroup.add(buoyWhite);
    for (let s = 0; s < 4; s++) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.090, 8, 8, Math.PI * 0.22),
        coralMat,
      );
      band.rotation.z = s * (Math.PI * 0.5) + 0.25;
      buoyGroup.add(band);
    }
    hullGroup.add(buoyGroup);
  });

  // 2. Bowsprit Pole with Gold Bands & Hanging Warm Lantern
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.125, 2.35, 10), darkWoodMat);
  bowsprit.rotation.z = -Math.PI * 0.36;
  bowsprit.position.set(4.55, 1.38, 0);
  bowsprit.castShadow = true;
  hullGroup.add(bowsprit);

  const bowOrb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), brassMat);
  bowOrb.position.set(5.52, 1.80, 0);
  hullGroup.add(bowOrb);

  const bowLanternPivot = new THREE.Group();
  bowLanternPivot.position.set(5.15, 1.35, 0);
  const bowChain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), brassMat);
  bowChain.position.y = 0.18;
  const bowLampCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), brassMat);
  bowLampCap.position.y = 0.02;
  const bowLampGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.22, 6), glowAmberMat);
  bowLampGlow.position.y = -0.14;
  bowLanternPivot.add(bowChain, bowLampCap, bowLampGlow);
  hullGroup.add(bowLanternPivot);

  // 3. Cozy Deck Cabin with Red-Tiled Dome Roofs, Arched Windows, Flowers & Patio Umbrella
  const mainCabin = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.90, 1.05, 8), woodMat);
  mainCabin.position.set(-0.55, 1.34, 0);
  mainCabin.castShadow = true;
  hullGroup.add(mainCabin);

  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.96, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    redTileMat,
  );
  mainDome.scale.set(1, 0.72, 1);
  mainDome.position.set(-0.55, 1.84, 0);
  mainDome.castShadow = true;
  hullGroup.add(mainDome);

  const mainDomeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 8, 20), brassMat);
  mainDomeTrim.rotation.x = Math.PI / 2;
  mainDomeTrim.position.set(-0.55, 1.86, 0);
  const mainFinial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 8), brassMat);
  mainFinial.position.set(-0.55, 2.58, 0);
  hullGroup.add(mainDomeTrim, mainFinial);

  // Glowing Arched Windows on Deck Cabin
  [-0.55, 0.55].forEach((wzOff, wIdx) => {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 1.84), glowAmberMat);
    winFrame.position.set(-0.55 + (wIdx === 0 ? -0.15 : 0.22), 1.40, 0);
    hullGroup.add(winFrame);
    void wzOff;
  });

  // Aft Poop Cabin + Second Dome + Striped Patio Umbrella + Flower Planter Boxes
  const aftCabin = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.92, 8), woodMat);
  aftCabin.position.set(-2.05, 1.76, -0.22);
  aftCabin.castShadow = true;
  hullGroup.add(aftCabin);

  const aftDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    redTileMat,
  );
  aftDome.scale.set(1, 0.74, 1);
  aftDome.position.set(-2.05, 2.20, -0.22);
  hullGroup.add(aftDome);

  // Red-and-White Striped Patio Umbrella on aft sun-deck
  const umbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), brassMat);
  umbPole.position.set(-1.95, 1.90, 0.52);
  const umbCone = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.30, 12), coralMat);
  umbCone.position.set(-1.95, 2.45, 0.52);
  const umbStripe = new THREE.Mesh(new THREE.ConeGeometry(0.67, 0.30, 6), whiteMat);
  umbStripe.scale.set(0.68, 1.01, 1.0);
  umbStripe.position.set(-1.95, 2.45, 0.52);
  hullGroup.add(umbPole, umbCone, umbStripe);

  // Flower Planter Boxes bursting with blossoms along cabin sides
  [
    [-0.65, 1.24, 0.94],
    [-2.55, 1.74, 0.72],
    [-2.55, 1.74, -0.72],
  ].forEach(([fx, fy, fz]) => {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.24), darkWoodMat);
    planter.position.set(fx, fy, fz);
    hullGroup.add(planter);
    for (let b = -2; b <= 2; b++) {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), leafMat);
      bush.position.set(fx + b * 0.11, fy + 0.14, fz);
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), b % 2 === 0 ? blossomMat : whiteMat);
      flower.position.set(fx + b * 0.11, fy + 0.21, fz + (b % 2 === 0 ? 0.04 : -0.04));
      hullGroup.add(bush, flower);
    }
  });

  // 4. Two Masts, Crow's Nest, Gold Flags & Billowing Bee-Emblem Cream Sails
  const mainMast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.13, 5.1, 12), darkWoodMat);
  mainMast.position.set(0.45, 3.35, 0);
  mainMast.castShadow = true;
  hullGroup.add(mainMast);

  const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.32, 12), brassMat);
  crowsNest.position.set(0.45, 5.38, 0);
  const mainTopFlag = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 0.03), brassMat);
  mainTopFlag.position.set(0.08, 5.90, 0);
  hullGroup.add(crowsNest, mainTopFlag);

  const mizzenMast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 3.6, 10), darkWoodMat);
  mizzenMast.position.set(-2.15, 3.25, 0);
  mizzenMast.castShadow = true;
  const mizzenFlag = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.24, 0.03), brassMat);
  mizzenFlag.position.set(-2.45, 5.02, 0);
  hullGroup.add(mizzenMast, mizzenFlag);

  // Jib Foresail stretching from bowsprit up toward mainmast (high above characters)
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0.55, 2.55);
  jibShape.lineTo(4.75, 1.90);
  jibShape.lineTo(0.55, 5.15);
  jibShape.closePath();
  const jibGeo = new THREE.ShapeGeometry(jibShape, 6);
  const jibSail = new THREE.Mesh(jibGeo, plainSailMat);
  jibSail.castShadow = true;
  hullGroup.add(jibSail);

  // Main Bee-Emblem Sail & Mizzen Bee-Emblem Sail (curved billowing PlaneGeometry)
  const makeBillowSail = (w: number, h: number) => {
    const geo = new THREE.PlaneGeometry(w, h, 8, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const bulge = Math.cos((vx / (w * 0.5)) * 1.1) * Math.cos((vy / (h * 0.5)) * 1.1) * 0.36;
      pos.setZ(i, bulge);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, beeSailMat);
    m.castShadow = true;
    return m;
  };

  const leftSail = makeBillowSail(2.25, 2.35);
  leftSail.position.set(0.32, 3.72, 0.16);
  leftSail.rotation.y = Math.PI * 0.38;
  hullGroup.add(leftSail);

  const rightSail = makeBillowSail(1.65, 1.72);
  rightSail.position.set(-2.22, 3.76, 0.12);
  rightSail.rotation.y = Math.PI * 0.38;
  hullGroup.add(rightSail);

  // Sail crossbars (yards)
  const mainYard = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), darkWoodMat);
  mainYard.rotation.x = Math.PI / 2;
  mainYard.rotation.z = 0.08;
  mainYard.position.set(0.45, 4.92, 0);
  const mizzenYard = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 8), darkWoodMat);
  mizzenYard.rotation.x = Math.PI / 2;
  mizzenYard.position.set(-2.15, 4.65, 0);
  hullGroup.add(mainYard, mizzenYard);

  // 5. Rear Brass Turbine & 4-Blade Gold Propeller
  const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 0.92, 16), brassMat);
  turbine.rotation.z = Math.PI / 2;
  turbine.position.set(-3.45, 0.25, 0);
  hullGroup.add(turbine);

  const propRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 8, 18), creamRoofMat);
  propRing.rotation.y = Math.PI / 2;
  propRing.position.set(-3.42, 0.25, 0);
  hullGroup.add(propRing);

  const propeller = new THREE.Group();
  propeller.position.set(-3.98, 0.25, 0);
  const propHub = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), brassMat);
  propeller.add(propHub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), brassMat);
    blade.scale.set(0.14, 1.65, 0.58);
    const angle = (i * Math.PI) / 2;
    blade.rotation.x = angle;
    blade.position.y = Math.cos(angle) * 0.52;
    blade.position.z = Math.sin(angle) * 0.52;
    propeller.add(blade);
  }
  hullGroup.add(propeller);

  // 6. Warm Deck Lantern PointLights (<= 2 PointLights total)
  const bowLight = new THREE.PointLight(0xfbbf24, 1.15, 9, 2);
  bowLight.position.set(5.15, 1.15, 0);
  const aftLight = new THREE.PointLight(0xfbbf24, 1.15, 9, 2);
  aftLight.position.set(-1.8, 2.35, 0.65);
  hullGroup.add(bowLight, aftLight);

  return {
    root,
    hullGroup,
    propeller,
    coreCrystal,
    leftSail,
    rightSail,
    deckLanterns: [bowLight, aftLight],
  };
}

export function createGlassOfficeDoor(): GlassOfficeDoorRig {
  const root = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.78,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.36,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    reflectivity: 0.95,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const frostMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Slim threshold sill & aluminum outer office frame (faces -X / +X, opening 1.36m wide along Z)
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.48), chromeMat);
  threshold.position.set(0, 0.015, 0);
  threshold.receiveShadow = true;
  root.add(threshold);

  [-0.68, 0.68].forEach((jz) => {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.085, 2.44, 0.065), frameMat);
    jamb.position.set(0, 1.22, jz);
    jamb.castShadow = true;
    root.add(jamb);
  });

  const header = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 1.44), frameMat);
  header.position.set(0, 2.45, 0);
  header.castShadow = true;
  root.add(header);

  // Hinged glass office door leaf pivoted at hinge jamb (z = -0.64)
  const doorLeafGroup = new THREE.Group();
  doorLeafGroup.position.set(0, 0.03, -0.64);
  root.add(doorLeafGroup);

  // Slim perimeter aluminum door stiles & rails (1.28m wide along +Z, 2.38m tall)
  const hingeStile = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.38, 0.055), chromeMat);
  hingeStile.position.set(0, 1.19, 0.028);
  hingeStile.castShadow = true;
  doorLeafGroup.add(hingeStile);

  const latchStile = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.38, 0.055), chromeMat);
  latchStile.position.set(0, 1.19, 1.252);
  latchStile.castShadow = true;
  doorLeafGroup.add(latchStile);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 1.28), chromeMat);
  topRail.position.set(0, 2.35, 0.64);
  doorLeafGroup.add(topRail);

  const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 1.28), chromeMat);
  bottomRail.position.set(0, 0.035, 0.64);
  doorLeafGroup.add(bottomRail);

  const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.022, 2.24, 1.17), glassMat);
  glassPane.position.set(0, 1.19, 0.64);
  doorLeafGroup.add(glassPane);

  // Etched frosted safety band across the middle of the glass
  const frostBand = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 1.16), frostMat);
  frostBand.position.set(0, 1.18, 0.64);
  doorLeafGroup.add(frostBand);

  // Hinged Lever Handle ("gurp") mounted on both faces at latch edge (z = 1.16)
  const handlePivot = new THREE.Group();
  handlePivot.position.set(0, 1.0, 1.18);
  doorLeafGroup.add(handlePivot);

  const escutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.14, 0.055), chromeMat);
  handlePivot.add(escutcheon);

  [-0.052, 0.052].forEach((hx) => {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.04, 8), chromeMat);
    neck.rotation.z = Math.PI / 2;
    neck.position.set(hx * 0.72, 0, 0);
    handlePivot.add(neck);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.15), chromeMat);
    lever.position.set(hx, 0, -0.06);
    handlePivot.add(lever);
  });

  const portalLight = new THREE.PointLight(0xbae6fd, 1.4, 9, 1.8);
  portalLight.position.set(-0.85, 1.5, 0);
  root.add(portalLight);

  return {
    root,
    doorLeafGroup,
    handlePivot,
    glassPane,
    portalLight,
  };
}

export function createMysteriousDoor(textures: ProceduralTextureSet): MysteriousDoorRig {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRuin,
    bumpMap: textures.stoneBump,
    bumpScale: 0.055,
    roughness: 0.82,
    metalness: 0.06,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x26303d,
    roughness: 0.78,
    metalness: 0.12,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xc89b47,
    roughness: 0.26,
    metalness: 0.88,
  });

  // 1. Stepped stone plinth (bottom at y = 0)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 5.2), darkStoneMat);
  step1.position.y = 0.175;
  step1.receiveShadow = true;
  step1.castShadow = true;
  root.add(step1);

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 4.3), stoneMat);
  step2.position.y = 0.5;
  step2.receiveShadow = true;
  step2.castShadow = true;
  root.add(step2);

  // 2. Twin carved pillars (oriented facing -X so Valatine approaches from the left!)
  [-1.45, 1.45].forEach((pz) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.1, 0.85), stoneMat);
    pillar.position.set(0, 2.7, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 1.05), darkStoneMat);
    cap.position.set(0, 4.82, pz);
    cap.castShadow = true;
    root.add(cap);

    // Bronze rune inlay strips
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.3, 0.12), bronzeMat);
    strip.position.set(0, 2.7, pz);
    root.add(strip);
  });

  // 3. Sculpted arch lintel
  const archGeo = new THREE.TorusGeometry(1.45, 0.42, 10, 24, Math.PI);
  const arch = new THREE.Mesh(archGeo, stoneMat);
  arch.rotation.y = Math.PI / 2;
  arch.position.set(0, 4.75, 0);
  arch.castShadow = true;
  root.add(arch);

  // 4. Keystone crystal at top
  const keystoneCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.4, 0),
    new THREE.MeshStandardMaterial({
      color: 0x99f6e4,
      emissive: 0x14b8a6,
      emissiveIntensity: 1.25,
      roughness: 0.18,
      metalness: 0.2,
    }),
  );
  keystoneCrystal.position.set(-0.35, 6.25, 0);
  root.add(keystoneCrystal);

  // 5. Rotating rune rings inside the archway
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.48, 36),
    new THREE.MeshBasicMaterial({
      map: textures.runeHalo,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  outerRing.rotation.y = Math.PI / 2;
  outerRing.position.set(-0.08, 3.15, 0);
  root.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.055, 8, 32),
    bronzeMat,
  );
  innerRing.rotation.y = Math.PI / 2;
  innerRing.position.set(0, 3.15, 0);
  root.add(innerRing);

  // 6. Swirling Portal Energy Plane
  const portalPlane = new THREE.Mesh(
    new THREE.CircleGeometry(1.32, 32),
    new THREE.MeshBasicMaterial({
      map: textures.portalSwirl,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  portalPlane.rotation.y = Math.PI / 2;
  portalPlane.position.set(0, 3.15, 0);
  root.add(portalPlane);

  const portalLight = new THREE.PointLight(0x2dd4bf, 1.9, 15, 1.8);
  portalLight.position.set(-1.1, 3.1, 0);
  root.add(portalLight);

  return {
    root,
    portalPlane,
    outerRing,
    innerRing,
    portalLight,
    keystoneCrystal,
  };
}

export function createCoastalBush(
  scale = 1,
  tintHex = 0x3b8a57,
  withFlowers = true,
  bushTexture?: THREE.Texture,
): THREE.Group {
  const bush = new THREE.Group();

  if (bushTexture) {
    const foliageTint = new THREE.Color(0xffffff).lerp(new THREE.Color(tintHex), 0.14);
    const cardMat = new THREE.MeshStandardMaterial({
      map: bushTexture,
      color: foliageTint,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
    });
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: bushTexture,
      alphaTest: 0.3,
    });

    const verticalCardGeo = new THREE.PlaneGeometry(1.56, 1.48);
    for (let i = 0; i < 4; i++) {
      const card = new THREE.Mesh(verticalCardGeo, cardMat);
      card.position.set(0, 0.62, 0);
      card.rotation.order = 'YXZ';
      card.rotation.y = (i * Math.PI) / 4;
      card.rotation.x = i % 2 === 0 ? 0.14 : -0.14;
      card.castShadow = true;
      card.receiveShadow = true;
      card.customDepthMaterial = depthMat;
      bush.add(card);
    }

    const crownCardGeo = new THREE.PlaneGeometry(1.42, 1.42);
    [
      [0.72, Math.PI * 0.34, 0.25],
      [0.74, -Math.PI * 0.34, 1.82],
      [0.82, -Math.PI * 0.45, 0.95],
    ].forEach(([cy, rx, ry]) => {
      const topCard = new THREE.Mesh(crownCardGeo, cardMat);
      topCard.position.set(0, cy, 0);
      topCard.rotation.order = 'YXZ';
      topCard.rotation.y = ry;
      topCard.rotation.x = rx;
      topCard.castShadow = true;
      topCard.receiveShadow = true;
      topCard.customDepthMaterial = depthMat;
      bush.add(topCard);
    });
  } else {
    const leafMat = new THREE.MeshStandardMaterial({
      color: tintHex,
      roughness: 0.82,
      metalness: 0.01,
    });
    const darkLeafMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tintHex).multiplyScalar(0.76),
      roughness: 0.86,
      metalness: 0.01,
    });

    const lobes: [number, number, number, number, boolean][] = [
      [0, 0.42, 0, 0.62, false],
      [-0.42, 0.32, 0.24, 0.46, true],
      [0.44, 0.34, -0.22, 0.48, false],
      [0.14, 0.30, 0.42, 0.42, true],
      [-0.18, 0.28, -0.40, 0.44, false],
    ];
    lobes.forEach(([lx, ly, lz, lr, dark], idx) => {
      const lobe = new THREE.Mesh(
        new THREE.DodecahedronGeometry(lr, 1),
        dark ? darkLeafMat : leafMat,
      );
      lobe.position.set(lx, ly, lz);
      lobe.rotation.y = idx * 0.9;
      lobe.scale.set(1.12, 0.82, 1.08);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      bush.add(lobe);
    });
  }

  if (withFlowers) {
    const blossomPalette = [0xfef08a, 0xfb7185, 0xf9a8d4];
    const flowerPositions: [number, number, number][] = [
      [-0.32, 0.56, 0.24],
      [0.22, 0.72, 0.14],
      [0.40, 0.48, -0.20],
      [-0.12, 0.54, -0.34],
    ];
    flowerPositions.forEach(([fx, fy, fz], fIdx) => {
      const blossom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.075, 0),
        new THREE.MeshStandardMaterial({
          color: blossomPalette[fIdx % blossomPalette.length],
          roughness: 0.55,
        }),
      );
      blossom.position.set(fx, fy, fz);
      bush.add(blossom);
    });
  }

  bush.scale.setScalar(scale);
  return bush;
}

export function createMemoryShrine(textures: ProceduralTextureSet): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  halo: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRuin,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    roughness: 0.82,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.25,
    metalness: 0.88,
  });

  // Pedestal base at y = 0
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 0.36, 8), stoneMat);
  base.position.y = 0.18;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.72, 8), stoneMat);
  column.position.y = 0.72;
  column.castShadow = true;
  group.add(column);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 8, 16), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.08;
  group.add(collar);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.15,
      roughness: 0.16,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
  );
  crystal.position.y = 1.75;
  group.add(crystal);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 24),
    new THREE.MeshBasicMaterial({
      map: textures.runeHalo,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  halo.position.y = 1.75;
  group.add(halo);

  const light = new THREE.PointLight(0xfbbf24, 1.3, 9, 2);
  light.position.y = 1.85;
  group.add(light);

  return { group, crystal, halo, light };
}

export function createObservatoryBeacon(textures: ProceduralTextureSet): {
  group: THREE.Group;
  ring1: THREE.Mesh;
  ring2: THREE.Mesh;
  beam: THREE.Mesh;
  core: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRuin,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughness: 0.8,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    roughness: 0.2,
    metalness: 0.92,
  });

  // Stepped dais (bottom at y = 0)
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 0.45, 16), stoneMat);
  dais1.position.y = 0.225;
  dais1.receiveShadow = true;
  group.add(dais1);

  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.8, 0.4, 16), stoneMat);
  dais2.position.y = 0.65;
  dais2.receiveShadow = true;
  group.add(dais2);

  // 4 outer brass obelisk prongs
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 2.8, 6), brassMat);
    prong.position.set(Math.cos(a) * 2.1, 2.0, Math.sin(a) * 2.1);
    prong.rotation.z = Math.cos(a) * 0.18;
    prong.rotation.x = -Math.sin(a) * 0.18;
    prong.castShadow = true;
    group.add(prong);
  }

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 10, 36), brassMat);
  ring1.position.y = 3.1;
  group.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.06, 10, 32), brassMat);
  ring2.position.y = 3.1;
  group.add(ring2);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 1),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.15,
    }),
  );
  core.position.y = 3.1;
  group.add(core);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.9, 28, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 16.5;
  beam.visible = false;
  group.add(beam);

  const light = new THREE.PointLight(0xfbbf24, 1.7, 20, 1.5);
  light.position.y = 3.3;
  group.add(light);

  return { group, ring1, ring2, beam, core, light };
}

export function createBeeStatue(
  scale = 1,
  isMonument = false,
  textures?: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_statue',
    map: textures?.stoneRuin,
    bumpMap: textures?.stoneBump,
    bumpScale: 0.04,
    color: 0xd6cfc2,
    roughness: 0.78,
    metalness: 0.06,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_statue',
    color: 0xf4b41a,
    roughness: 0.24,
    metalness: 0.72,
  });
  const darkStripeMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_statue',
    color: 0x261c15,
    roughness: 0.36,
    metalness: 0.35,
  });
  const wingMat = new THREE.MeshPhysicalMaterial({
    name: 'wet_chrome_statue',
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: isMonument ? 0.22 : 0.12,
    transparent: true,
    opacity: 0.74,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  // Pedestal base (flush at y = 0)
  const plinthH = isMonument ? 1.1 : 0.72;
  const base1 = new THREE.Mesh(
    new THREE.CylinderGeometry(isMonument ? 1.55 : 0.72, isMonument ? 1.85 : 0.85, plinthH * 0.45, 6),
    stoneMat,
  );
  base1.position.y = plinthH * 0.225;
  base1.castShadow = true;
  base1.receiveShadow = true;
  group.add(base1);

  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(isMonument ? 1.05 : 0.45, isMonument ? 1.32 : 0.58, plinthH * 0.55, 6),
    stoneMat,
  );
  col.position.y = plinthH * 0.725;
  col.castShadow = true;
  col.receiveShadow = true;
  group.add(col);

  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(isMonument ? 1.08 : 0.46, isMonument ? 0.07 : 0.035, 8, 24),
    goldMat,
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = plinthH;
  group.add(trim);

  // Sculpted Bee Figure resting proudly atop pedestal
  const bee = new THREE.Group();
  bee.position.y = plinthH + (isMonument ? 0.95 : 0.48);
  const bScale = isMonument ? 1.45 : 0.65;
  bee.scale.setScalar(bScale);

  // Thorax & Head
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), goldMat);
  thorax.scale.set(1.05, 0.95, 1.1);
  thorax.castShadow = true;
  bee.add(thorax);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.30, 14, 12), darkStripeMat);
  head.position.set(0, 0.08, 0.48);
  head.castShadow = true;
  bee.add(head);

  // Large golden-amber eyes
  [-0.16, 0.16].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 10), goldMat);
    eye.position.set(ex, 0.13, 0.66);
    bee.add(eye);
  });

  // Curved golden antennae
  [-0.09, 0.09].forEach((ax) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.34, 6), goldMat);
    ant.position.set(ax, 0.38, 0.62);
    ant.rotation.x = 0.52;
    ant.rotation.z = ax < 0 ? 0.28 : -0.28;
    bee.add(ant);
  });

  // Striped segmented abdomen
  const abdomenGroup = new THREE.Group();
  abdomenGroup.position.set(0, -0.06, -0.58);
  abdomenGroup.rotation.x = -0.18;
  bee.add(abdomenGroup);

  const abdSegments = [
    { z: 0.24, r: 0.42, mat: goldMat },
    { z: 0.04, r: 0.48, mat: darkStripeMat },
    { z: -0.18, r: 0.46, mat: goldMat },
    { z: -0.38, r: 0.37, mat: darkStripeMat },
    { z: -0.55, r: 0.24, mat: goldMat },
  ];
  abdSegments.forEach((seg) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(seg.r, 14, 12), seg.mat);
    s.scale.set(1.0, 0.95, 0.72);
    s.position.z = seg.z;
    s.castShadow = true;
    abdomenGroup.add(s);
  });

  // Translucent iridescent wings (2 pairs)
  [-1, 1].forEach((side) => {
    const mainWing = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), wingMat);
    mainWing.scale.set(0.7, 0.06, 1.45);
    mainWing.position.set(side * 0.68, 0.48, -0.18);
    mainWing.rotation.set(0.32, side * 0.48, side * -0.45);
    bee.add(mainWing);

    const hindWing = new THREE.Mesh(new THREE.SphereGeometry(0.40, 12, 8), wingMat);
    hindWing.scale.set(0.65, 0.05, 1.3);
    hindWing.position.set(side * 0.52, 0.34, -0.48);
    hindWing.rotation.set(0.26, side * 0.62, side * -0.32);
    bee.add(hindWing);
  });

  // 6 sculpted golden legs resting on pedestal
  [-0.22, 0, 0.22].forEach((lz) => {
    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.54, 6), darkStripeMat);
      leg.position.set(side * 0.36, -0.38, lz);
      leg.rotation.z = side * 0.38;
      bee.add(leg);
    });
  });

  group.add(bee);

  group.scale.setScalar(scale);
  return group;
}

let dressTagTextureCache: THREE.CanvasTexture | null = null;
function getBoutiqueTagTexture(): THREE.CanvasTexture {
  if (dressTagTextureCache) return dressTagTextureCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8c6d8';
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#df8cab';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, 224, 288);

  // Small heart at top center
  ctx.fillStyle = '#a34866';
  ctx.beginPath();
  ctx.arc(118, 60, 10, 0, Math.PI * 2);
  ctx.arc(138, 60, 10, 0, Math.PI * 2);
  ctx.moveTo(108, 63);
  ctx.lineTo(128, 86);
  ctx.lineTo(148, 63);
  ctx.fill();

  // Cute dress silhouette in center
  ctx.fillStyle = '#a34866';
  ctx.beginPath();
  ctx.arc(76, 132, 24, 0, Math.PI * 2);
  ctx.arc(180, 132, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(94, 114);
  ctx.quadraticCurveTo(128, 128, 162, 114);
  ctx.lineTo(154, 174);
  ctx.lineTo(194, 260);
  ctx.quadraticCurveTo(128, 276, 62, 260);
  ctx.lineTo(102, 174);
  ctx.closePath();
  ctx.fill();

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  dressTagTextureCache = tex;
  return tex;
}

function createCuteRibbonBow(mat: THREE.Material, scale = 1.0): THREE.Group {
  const bow = new THREE.Group();
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), mat);
  knot.scale.set(1.1, 0.9, 0.85);
  bow.add(knot);
  ([-1, 1] as const).forEach((side) => {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mat);
    loop.scale.set(1.35, 0.78, 0.45);
    loop.position.set(side * 0.048, 0.008, 0);
    loop.rotation.z = side * 0.28;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.088, 0.012), mat);
    tail.position.set(side * 0.032, -0.052, 0.006);
    tail.rotation.z = side * -0.26;
    bow.add(loop, tail);
  });
  bow.scale.setScalar(scale);
  return bow;
}

export function createBoutiqueDisplayRack(
  textures?: ProceduralTextureSet,
  scale = 1.0,
  useCatalogOutfits = false,
): THREE.Group {
  const rack = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xfff6fa,
    roughness: 0.36,
    metalness: 0.04,
  });
  const woodShelfMat = new THREE.MeshStandardMaterial({
    map: textures?.woodPlank,
    color: 0xe3a876,
    roughness: 0.62,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf7a2c6, roughness: 0.48 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c36b, roughness: 0.25, metalness: 0.84 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xc99c72, roughness: 0.75 });

  // Vertical posts with ball finials & curved foot brackets
  [-0.70, 0.70].forEach((px) => {
    const post = createSmoothRoundedBoxMesh(0.082, 1.44, 0.082, 0.022, frameMat, 3);
    post.position.set(px, 0.78, 0);
    rack.add(post);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), frameMat);
    finial.position.set(px, 1.54, 0);
    finial.castShadow = true;
    rack.add(finial);

    const footBase = createSmoothRoundedBoxMesh(0.115, 0.095, 0.48, 0.028, frameMat, 3);
    footBase.position.set(px, 0.048, 0);
    rack.add(footBase);

    [-0.18, 0.18].forEach((fz) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.06, 12), frameMat);
      pad.position.set(px, 0.03, fz);
      rack.add(pad);
    });
  });

  // Top & bottom warm wood shelves + clothes hanging bar
  const bottomShelf = createSmoothRoundedBoxMesh(1.48, 0.068, 0.42, 0.020, woodShelfMat, 3);
  bottomShelf.position.set(0, 0.125, 0);
  const topShelf = createSmoothRoundedBoxMesh(1.48, 0.068, 0.38, 0.020, woodShelfMat, 3);
  topShelf.position.set(0, 1.365, 0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.38, 12), frameMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 1.24, 0);
  rack.add(bottomShelf, topShelf, rod);

  // Hanging pink dress sign tag on left post
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 8), cordMat);
  peg.rotation.z = Math.PI / 2;
  peg.position.set(-0.755, 1.18, 0);
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI * 1.15), cordMat);
  cord.rotation.y = Math.PI / 2;
  cord.position.set(-0.78, 1.14, 0);
  const signCard = createSmoothRoundedBoxMesh(0.024, 0.23, 0.18, 0.008, new THREE.MeshStandardMaterial({
    map: getBoutiqueTagTexture(),
    roughness: 0.55,
  }), 2);
  signCard.position.set(-0.785, 1.01, 0);
  rack.add(peg, cord, signCard);

  // Top shelf left: Structured cream handbag with gold clasp
  const topBag = new THREE.Group();
  topBag.position.set(-0.34, 1.50, 0);
  const bagBody = createSmoothRoundedBoxMesh(0.24, 0.18, 0.11, 0.022, frameMat, 3);
  const bagFlap = createSmoothRoundedBoxMesh(0.245, 0.085, 0.118, 0.018, frameMat, 2);
  bagFlap.position.set(0, 0.048, 0.004);
  const bagClasp = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.02), goldMat);
  bagClasp.position.set(0, 0.012, 0.064);
  const bagHandle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 16, Math.PI), frameMat);
  bagHandle.position.set(0, 0.095, 0);
  topBag.add(bagBody, bagFlap, bagClasp, bagHandle);
  rack.add(topBag);

  // Top shelf right: Pink wide-brim sunhat with white ribbon bow
  const topHat = new THREE.Group();
  topHat.position.set(0.32, 1.40, 0.01);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.022, 20), pinkMat);
  hatBrim.position.y = 0.012;
  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.11, 18), pinkMat);
  hatCrown.position.y = 0.072;
  const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), pinkMat);
  hatTop.scale.set(1, 0.45, 1);
  hatTop.position.y = 0.125;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.119, 0.032, 18), whiteTrimMat);
  hatBand.position.y = 0.040;
  const hatBow = createCuteRibbonBow(whiteTrimMat, 0.88);
  hatBow.position.set(0.06, 0.044, 0.118);
  hatBow.rotation.y = 0.42;
  topHat.add(hatBrim, hatCrown, hatTop, hatBand, hatBow);
  rack.add(topHat);

  if (useCatalogOutfits) {
    const rackOutfitIds: OutfitId[] = ['princess', 'hoodie_skirt', 'academy', 'beach'];
    rackOutfitIds.forEach((oid, oIdx) => {
      const mesh = createCatalogOutfitDisplayMesh(oid, false);
      mesh.position.set(-0.45 + oIdx * 0.30, 1.24, 0);
      rack.add(mesh);
    });
  } else {
    // 4 Ruffled Puff-Sleeve Dresses on wooden hangers (white, pink, black, periwinkle blue)
    const dressSpecs: { x: number; color: number; collar?: boolean }[] = [
      { x: -0.45, color: 0xfff8fb },
      { x: -0.15, color: 0xf69ac0 },
      { x: 0.15, color: 0x221f26 },
      { x: 0.45, color: 0x8ea7f2, collar: true },
    ];
    dressSpecs.forEach((dSpec) => {
      const dress = new THREE.Group();
      dress.position.set(dSpec.x, 1.24, 0);

      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12, Math.PI * 1.4), goldMat);
      hook.position.y = 0.005;
      const hangerL = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.018, 0.016), woodShelfMat);
      hangerL.position.set(-0.052, -0.048, 0);
      hangerL.rotation.z = 0.34;
      const hangerR = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.018, 0.016), woodShelfMat);
      hangerR.position.set(0.052, -0.048, 0);
      hangerR.rotation.z = -0.34;
      dress.add(hook, hangerL, hangerR);

      const dMat = new THREE.MeshStandardMaterial({
        color: dSpec.color,
        roughness: 0.56,
        side: THREE.DoubleSide,
      });

      // Sculpted bodice + puff sleeves + flared ruffled skirt
      const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.15, 14), dMat);
      bodice.scale.set(1.12, 1, 0.72);
      bodice.position.y = -0.135;
      bodice.castShadow = true;
      dress.add(bodice);

      [-1, 1].forEach((side) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), dMat);
        puff.scale.set(1.02, 1.05, 0.85);
        puff.position.set(side * 0.098, -0.102, 0);
        puff.castShadow = true;
        dress.add(puff);
      });

      if (dSpec.collar) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 8, 14, Math.PI), whiteTrimMat);
        collar.rotation.x = Math.PI * 0.45;
        collar.rotation.z = Math.PI;
        collar.position.set(0, -0.068, 0.025);
        dress.add(collar);
      }

      const skirtProfile = [
        new THREE.Vector2(0.056, 0.0),
        new THREE.Vector2(0.115, -0.16),
        new THREE.Vector2(0.162, -0.34),
        new THREE.Vector2(0.172, -0.39),
      ];
      const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtProfile, 20), dMat);
      skirt.scale.set(1.06, 1, 0.78);
      skirt.position.y = -0.205;
      skirt.castShadow = true;
      dress.add(skirt);

      // Hem double trim stripe
      [-0.55, -0.58].forEach((hy, hIdx) => {
        const stripe = new THREE.Mesh(
          new THREE.TorusGeometry(0.155 + hIdx * 0.008, 0.006, 6, 20),
          dSpec.color === 0x221f26 ? dMat : whiteTrimMat,
        );
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(1.06, 0.78, 1);
        stripe.position.y = hy;
        dress.add(stripe);
      });

      const bow = createCuteRibbonBow(dMat, 0.88);
      bow.position.set(0, -0.205, 0.048);
      dress.add(bow);

      rack.add(dress);
    });
  }

  // Bottom shelf: 3 pairs of Mary-Jane ribbon shoes + pastel pink gift box
  const shoeColors = [0xfff8fb, 0xf79ec2, 0x221f26];
  shoeColors.forEach((sHex, idx) => {
    const sMat = new THREE.MeshStandardMaterial({ color: sHex, roughness: 0.48 });
    const pairX = -0.46 + idx * 0.27;
    [-0.048, 0.048].forEach((ox) => {
      const sh = new THREE.Group();
      sh.position.set(pairX + ox, 0.185, 0.02);
      const sole = createSmoothRoundedBoxMesh(0.068, 0.024, 0.125, 0.009, sMat, 2);
      const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), sMat);
      vamp.scale.set(0.95, 0.78, 1.35);
      vamp.position.set(0, 0.016, 0.018);
      const heel = createSmoothRoundedBoxMesh(0.062, 0.046, 0.055, 0.008, sMat, 2);
      heel.position.set(0, 0.020, -0.032);
      const miniBow = createCuteRibbonBow(sMat, 0.36);
      miniBow.position.set(0, 0.036, 0.018);
      sh.add(sole, vamp, heel, miniBow);
      rack.add(sh);
    });
  });

  // Pink bow gift box on bottom right
  const giftBox = new THREE.Group();
  giftBox.position.set(0.45, 0.23, 0.01);
  const boxBase = createSmoothRoundedBoxMesh(0.24, 0.14, 0.20, 0.012, new THREE.MeshStandardMaterial({
    color: 0xf9b4cf,
    roughness: 0.56,
  }), 2);
  const boxLid = createSmoothRoundedBoxMesh(0.26, 0.04, 0.22, 0.010, new THREE.MeshStandardMaterial({
    color: 0xfcc3da,
    roughness: 0.52,
  }), 2);
  boxLid.position.y = 0.065;
  const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.17, 0.226), pinkMat);
  ribA.position.y = 0.008;
  const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.266, 0.17, 0.032), pinkMat);
  ribB.position.y = 0.008;
  const giftBow = createCuteRibbonBow(pinkMat, 0.92);
  giftBow.position.set(0, 0.088, 0.085);
  giftBox.add(boxBase, boxLid, ribA, ribB, giftBow);
  rack.add(giftBox);

  rack.scale.setScalar(scale);
  return rack;
}

let cachedCafeTextures: {
  teaBox: THREE.CanvasTexture;
  lemonade: THREE.CanvasTexture;
} | null = null;

function getCafeProductTextures(): {
  teaBox: THREE.CanvasTexture;
  lemonade: THREE.CanvasTexture;
} {
  if (cachedCafeTextures) return cachedCafeTextures;

  // 1. Valatine Çay Box Texture (immediate crimson fallback -> async upgrade with local asset)
  const teaCanvas = document.createElement('canvas');
  teaCanvas.width = 512;
  teaCanvas.height = 512;
  const tCtx = teaCanvas.getContext('2d')!;
  const tGrad = tCtx.createLinearGradient(0, 0, 0, 512);
  tGrad.addColorStop(0, '#d9161f');
  tGrad.addColorStop(0.55, '#b80c14');
  tGrad.addColorStop(1, '#7f080e');
  tCtx.fillStyle = tGrad;
  tCtx.fillRect(0, 0, 512, 512);
  tCtx.fillStyle = '#15803d';
  tCtx.beginPath();
  tCtx.moveTo(0, 380);
  tCtx.quadraticCurveTo(180, 290, 512, 390);
  tCtx.lineTo(512, 512);
  tCtx.lineTo(0, 512);
  tCtx.closePath();
  tCtx.fill();
  tCtx.strokeStyle = '#fbbf24';
  tCtx.lineWidth = 10;
  tCtx.strokeRect(16, 16, 480, 480);
  tCtx.fillStyle = '#ffffff';
  tCtx.font = 'bold 64px Georgia, serif';
  tCtx.textAlign = 'center';
  tCtx.fillText('Valatine', 256, 155);
  tCtx.font = 'italic bold 54px Georgia, serif';
  tCtx.fillText('Çay', 256, 222);
  tCtx.font = 'bold 26px sans-serif';
  tCtx.fillStyle = '#fef3c7';
  tCtx.fillText('Doğal Siyah Çay · 500 g', 256, 330);

  const teaTex = registerSharedModelTexture(new THREE.CanvasTexture(teaCanvas));
  teaTex.colorSpace = THREE.SRGBColorSpace;
  teaTex.anisotropy = 4;

  const teaImg = new Image();
  teaImg.onload = () => {
    const tmp = document.createElement('canvas');
    tmp.width = 512;
    tmp.height = 512;
    const c = tmp.getContext('2d');
    if (c) {
      c.drawImage(
        teaImg,
        teaImg.width * 0.02,
        teaImg.height * 0.12,
        teaImg.width * 0.80,
        teaImg.height * 0.84,
        0,
        0,
        512,
        512,
      );
      const imgData = c.getImageData(0, 0, 512, 512);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) {
          d[i] = 184;
          d[i + 1] = 12;
          d[i + 2] = 20;
        }
      }
      c.putImageData(imgData, 0, 0);
      tCtx.drawImage(tmp, 0, 0, 512, 512);
      tCtx.strokeStyle = '#fbbf24';
      tCtx.lineWidth = 8;
      tCtx.strokeRect(4, 4, 504, 504);
      teaTex.needsUpdate = true;
    }
  };
  teaImg.src =
    '/assets/aistudio/474189427ccc370b3681cce312ce747ae9a0c9c0a335a4cb2d7c01a6521338ec_e4e209a6.webp';

  // 2. Iced Lemon & Mint Lemonade Texture (immediate citrus fallback -> async upgrade with local asset)
  const lemCanvas = document.createElement('canvas');
  lemCanvas.width = 512;
  lemCanvas.height = 512;
  const lCtx = lemCanvas.getContext('2d')!;
  const lGrad = lCtx.createLinearGradient(0, 0, 0, 512);
  lGrad.addColorStop(0, '#fef9c3');
  lGrad.addColorStop(0.25, '#fde047');
  lGrad.addColorStop(1, '#eab308');
  lCtx.fillStyle = lGrad;
  lCtx.fillRect(0, 0, 512, 512);
  [
    [130, 180, 58],
    [350, 260, 62],
    [220, 380, 54],
  ].forEach(([lx, ly, lr]) => {
    lCtx.fillStyle = '#fef08a';
    lCtx.beginPath();
    lCtx.arc(lx, ly, lr, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.strokeStyle = '#facc15';
    lCtx.lineWidth = 8;
    lCtx.stroke();
  });
  [
    [260, 150, -0.4],
    [140, 320, 0.5],
    [380, 390, -0.3],
  ].forEach(([mx, my, ma]) => {
    lCtx.save();
    lCtx.translate(mx, my);
    lCtx.rotate(ma);
    lCtx.fillStyle = '#22c55e';
    lCtx.beginPath();
    lCtx.ellipse(0, 0, 38, 18, 0, 0, Math.PI * 2);
    lCtx.fill();
    lCtx.restore();
  });

  const lemTex = registerSharedModelTexture(new THREE.CanvasTexture(lemCanvas));
  lemTex.colorSpace = THREE.SRGBColorSpace;
  lemTex.wrapS = THREE.RepeatWrapping;
  lemTex.anisotropy = 4;

  const lemImg = new Image();
  lemImg.onload = () => {
    const tmp = document.createElement('canvas');
    tmp.width = 512;
    tmp.height = 512;
    const c = tmp.getContext('2d');
    if (c) {
      c.drawImage(
        lemImg,
        lemImg.width * 0.21,
        lemImg.height * 0.22,
        lemImg.width * 0.56,
        lemImg.height * 0.70,
        0,
        0,
        512,
        512,
      );
      const imgData = c.getImageData(0, 0, 512, 512);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 236 && d[i + 1] > 236 && d[i + 2] > 236) {
          d[i] = 250;
          d[i + 1] = 224;
          d[i + 2] = 62;
        }
      }
      c.putImageData(imgData, 0, 0);
      lCtx.drawImage(tmp, 0, 0, 512, 512);
      lemTex.needsUpdate = true;
    }
  };
  lemImg.src =
    '/assets/aistudio/3916b03a55b9d0102a22564050bb9ef9ba578ba9654e1a98d6cbe8cc790781d9_548d6538.webp';

  cachedCafeTextures = { teaBox: teaTex, lemonade: lemTex };
  return cachedCafeTextures;
}

function createCafeCounterDisplayPair(): { teaBox: THREE.Group; lemonadePitcher: THREE.Group } {
  const tex = getCafeProductTextures();

  // 1. Valatine Çay Crimson Package Box (bottom-center pivot)
  const teaBox = new THREE.Group();
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb80c14,
    roughness: 0.36,
    metalness: 0.08,
  });
  const teaFrontMat = new THREE.MeshStandardMaterial({
    map: tex.teaBox,
    roughness: 0.32,
    metalness: 0.06,
  });
  const boxCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.24), crimsonMat);
  boxCore.position.y = 0.18;
  boxCore.castShadow = true;
  boxCore.receiveShadow = true;
  teaBox.add(boxCore);

  const labelFront = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.34), teaFrontMat);
  labelFront.position.set(0, 0.18, 0.122);
  const labelBack = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.34), teaFrontMat);
  labelBack.position.set(0, 0.18, -0.122);
  labelBack.rotation.y = Math.PI;
  const labelTop = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.20), teaFrontMat);
  labelTop.rotation.x = -Math.PI / 2;
  labelTop.position.set(0, 0.362, 0);
  teaBox.add(labelFront, labelBack, labelTop);

  // 2. Clear Glass Lemonade Pitcher with Ice Cubes, Lemon Slices & Fresh Mint Sprig
  const lemonadePitcher = new THREE.Group();
  const liquidProfile = [
    new THREE.Vector2(0.0, 0.015),
    new THREE.Vector2(0.115, 0.02),
    new THREE.Vector2(0.145, 0.12),
    new THREE.Vector2(0.132, 0.22),
    new THREE.Vector2(0.098, 0.295),
    new THREE.Vector2(0.0, 0.295),
  ];
  const liquidGeo = new THREE.LatheGeometry(liquidProfile, 22);
  const liquidMat = new THREE.MeshStandardMaterial({
    map: tex.lemonade,
    roughness: 0.22,
    metalness: 0.04,
  });
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.castShadow = true;
  lemonadePitcher.add(liquidMesh);

  const glassProfile = [
    new THREE.Vector2(0.0, 0.002),
    new THREE.Vector2(0.122, 0.005),
    new THREE.Vector2(0.156, 0.12),
    new THREE.Vector2(0.142, 0.23),
    new THREE.Vector2(0.106, 0.31),
    new THREE.Vector2(0.126, 0.365),
  ];
  const glassGeo = new THREE.LatheGeometry(glassProfile, 22);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const glassShell = new THREE.Mesh(glassGeo, glassMat);
  glassShell.renderOrder = 2;
  lemonadePitcher.add(glassShell);

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.009, 8, 22), glassMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.365;
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.013, 8, 16, Math.PI * 1.1),
    glassMat,
  );
  handle.position.set(0.132, 0.21, 0);
  handle.rotation.z = -Math.PI * 0.55;
  lemonadePitcher.add(rimRing, handle);

  // Ice cubes, lemon slice & mint sprig peeking out of top
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef8ff,
    roughness: 0.12,
    transparent: true,
    opacity: 0.72,
  });
  [
    [-0.035, 0.305, 0.02, 0.3],
    [0.03, 0.312, -0.025, -0.4],
    [0.0, 0.308, 0.035, 0.6],
  ].forEach(([ix, iy, iz, ir]) => {
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.044, 0.046), iceMat);
    ice.position.set(ix, iy, iz);
    ice.rotation.set(ir, ir * 0.8, ir * 0.4);
    lemonadePitcher.add(ice);
  });

  const mintMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
  [-0.024, 0.0, 0.026].forEach((mx, mIdx) => {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mintMat);
    leaf.scale.set(0.65, 1.45, 0.28);
    leaf.position.set(mx, 0.365 + (mIdx === 1 ? 0.024 : 0), -0.01);
    leaf.rotation.z = (mIdx - 1) * 0.48;
    leaf.rotation.x = 0.18;
    lemonadePitcher.add(leaf);
  });

  return { teaBox, lemonadePitcher };
}

export interface BoutiqueStandingMirrorRig {
  root: THREE.Group;
  updateMirrorActive: (active: boolean) => void;
}

export function createBoutiqueStandingMirror(opts?: {
  width?: number;
  height?: number;
  rugScale?: number;
  useReflector?: boolean;
}): BoutiqueStandingMirrorRig {
  const root = new THREE.Group();
  const w = opts?.width ?? 0.84;
  const h = opts?.height ?? 1.48;
  const rugScale = opts?.rugScale ?? 1.0;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xfcf2e8,
    roughness: 0.34,
    metalness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    roughness: 0.22,
    metalness: 0.88,
  });
  const glassBackingMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.08,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // Compact circular pastel dressing rug beneath mirror & character standing spot
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xfde8ef, roughness: 0.94 });
  const rugTrimMat = new THREE.MeshStandardMaterial({ color: 0xf7b2cc, roughness: 0.88 });
  const rug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68 * rugScale, 0.70 * rugScale, 0.018, 28),
    rugMat,
  );
  rug.position.set(0, 0.009, 0.42 * rugScale);
  rug.receiveShadow = true;
  const rugRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.64 * rugScale, 0.016, 8, 28),
    rugTrimMat,
  );
  rugRing.rotation.x = Math.PI / 2;
  rugRing.position.set(0, 0.019, 0.42 * rugScale);
  root.add(rug, rugRing);

  // Sculpted pedestal base & side pillars
  const basePedestal = createSmoothRoundedBoxMesh(w + 0.12, 0.08, 0.24, 0.022, frameMat, 3);
  basePedestal.position.set(0, 0.04, 0);
  basePedestal.castShadow = true;
  basePedestal.receiveShadow = true;
  root.add(basePedestal);

  const legH = Math.max(0.55, h - 0.50);
  [-w * 0.5, w * 0.5].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, legH, 14), frameMat);
    pillar.position.set(px, 0.08 + legH * 0.5, 0);
    pillar.castShadow = true;
    root.add(pillar);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 8, 16), goldMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.set(px, 0.08 + legH, 0);
    root.add(goldRing);
  });

  // Curved top baroque arch + gold trim + bow crest
  const archR = w * 0.5;
  const archCenterY = 0.08 + legH;
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(archR, 0.042, 12, 28, Math.PI), frameMat);
  archRing.position.set(0, archCenterY, 0);
  const goldArch = new THREE.Mesh(new THREE.TorusGeometry(archR - 0.035, 0.012, 8, 28, Math.PI), goldMat);
  goldArch.position.set(0, archCenterY, 0.022);
  const crestBow = createCuteRibbonBow(goldMat, 0.96);
  crestBow.position.set(0, archCenterY + archR + 0.03, 0.03);
  root.add(archRing, goldArch, crestBow);

  // Back wooden board so back of mirror looks solid
  const backBoard = createSmoothRoundedBoxMesh(w - 0.03, legH + archR * 0.85, 0.030, 0.010, frameMat, 2);
  backBoard.position.set(0, 0.08 + (legH + archR * 0.85) * 0.5, -0.020);
  root.add(backBoard);

  // Inner arch-shaped mirror glass geometry
  const glassW = w - 0.09;
  const glassRectH = legH - 0.03;
  const mirrorShape = new THREE.Shape();
  const gr = glassW * 0.5;
  mirrorShape.moveTo(-gr, 0);
  mirrorShape.lineTo(gr, 0);
  mirrorShape.lineTo(gr, glassRectH);
  mirrorShape.absarc(0, glassRectH, gr, 0, Math.PI, false);
  mirrorShape.closePath();
  const mirrorGeo = new THREE.ShapeGeometry(mirrorShape, 24);

  const staticGlass = new THREE.Mesh(mirrorGeo, glassBackingMat);
  staticGlass.position.set(0, 0.09, 0.008);
  root.add(staticGlass);

  let reflector: Reflector | null = null;
  const isMobMirror = isMobileDeviceGpu();
  if (opts?.useReflector !== false && !isMobMirror) {
    const mirrorRes = 512;
    try {
      reflector = new Reflector(mirrorGeo.clone(), {
        clipBias: 0.003,
        textureWidth: mirrorRes,
        textureHeight: mirrorRes,
        color: 0xcbd9ec,
        multisample: 0,
      });
      reflector.position.set(0, 0.09, 0.014);
      reflector.visible = false;
      root.add(reflector);
    } catch {
      reflector = null;
    }
  }

  return {
    root,
    updateMirrorActive: (active: boolean) => {
      if (reflector) {
        reflector.visible = active;
        staticGlass.visible = !active;
      }
    },
  };
}

export interface MushroomBuildingRig {
  root: THREE.Group;
  doorPivot?: THREE.Group;
  updateMirrorActive?: (active: boolean) => void;
}

export function createMushroomBuilding(
  opts: {
    variant: 'house' | 'cafe' | 'shop';
    capColor: number;
    spotColor?: number;
    scale?: number;
  },
  textures: ProceduralTextureSet,
): MushroomBuildingRig {
  const group = new THREE.Group();
  const scale = opts.scale ?? 1;
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  let doorPivot: THREE.Group | undefined;

  const stemMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xf6eedb,
      roughness: 0.86,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    'organic_cap',
    lightenHouseHex(0xf6eedb, 0.24),
    0xf6eedb,
  );
  const gillMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xe6d4b3,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    'organic_cap',
    lightenHouseHex(0xe6d4b3, 0.24),
    0xe6d4b3,
  );
  const capMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_mushroom_roof',
      color: opts.capColor,
      roughness: 0.58,
      metalness: 0.04,
    }),
    'organic_cap',
    lightenHouseHex(opts.capColor, 0.24),
    opts.capColor,
  );
  const spotMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_mushroom_roof',
    color: opts.spotColor ?? 0xfff8eb,
    roughness: 0.72,
  });
  const woodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      bumpMap: textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.8,
    }),
    'wood',
    0xffffff,
    0x9b643b,
  );
  const darkWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x6b472b,
      roughness: 0.84,
    }),
    'wood_flat',
    0x6b472b,
    0x7c5232,
  );
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    roughness: 0.25,
    metalness: 0.85,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });

  // 1. Hollow walk-in bulbous stem walls (open arched doorway at +Z, phi = 0)
  const doorHalfPhi = opts.variant === 'shop' ? 0.37 : 0.29;
  const wallProfile = [
    new THREE.Vector2(1.36, 0),
    new THREE.Vector2(1.44, 0.55),
    new THREE.Vector2(1.26, 1.62),
    new THREE.Vector2(1.12, 2.52),
    new THREE.Vector2(1.32, 2.52),
    new THREE.Vector2(1.44, 1.62),
    new THREE.Vector2(1.62, 0.55),
    new THREE.Vector2(1.52, 0),
    new THREE.Vector2(1.36, 0),
  ];
  const hollowWall = new THREE.Mesh(
    new THREE.LatheGeometry(wallProfile, 28, doorHalfPhi, Math.PI * 2 - doorHalfPhi * 2),
    stemMat,
  );
  hollowWall.castShadow = true;
  hollowWall.receiveShadow = true;
  bodyGroup.add(hollowWall);

  // Upper lintel arc above doorway (y = 1.56..2.52)
  const lintelProfile = [
    new THREE.Vector2(1.26, 1.56),
    new THREE.Vector2(1.12, 2.52),
    new THREE.Vector2(1.32, 2.52),
    new THREE.Vector2(1.44, 1.56),
    new THREE.Vector2(1.26, 1.56),
  ];
  const lintelWall = new THREE.Mesh(
    new THREE.LatheGeometry(lintelProfile, 8, -doorHalfPhi, doorHalfPhi * 2),
    stemMat,
  );
  lintelWall.castShadow = true;
  lintelWall.receiveShadow = true;
  bodyGroup.add(lintelWall);

  // Interior ceiling closure so looking up inside shows a warm cream ceiling
  const interiorCeiling = new THREE.Mesh(new THREE.CircleGeometry(1.22, 24), gillMat);
  interiorCeiling.rotation.x = Math.PI / 2;
  interiorCeiling.position.y = 2.46;
  bodyGroup.add(interiorCeiling);

  // Wooden doorway frame posts & arched beam sealing the doorway jambs
  const jambR = 1.48;
  [-1, 1].forEach((side) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.62, 0.28), woodMat);
    post.position.set(
      side * jambR * Math.sin(doorHalfPhi),
      0.81,
      jambR * Math.cos(doorHalfPhi),
    );
    post.rotation.y = side * doorHalfPhi;
    bodyGroup.add(post);
  });
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(opts.variant === 'shop' ? 1.24 : 0.96, 0.14, 0.30), woodMat);
  doorHeader.position.set(0, 1.60, 1.42);
  bodyGroup.add(doorHeader);

  // 2. Seamless neck collar & underside gill cone (flush with stem neck & wrapped inside cap lip)
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(1.30, 0.11, 10, 28), gillMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.y = 2.48;
  bodyGroup.add(neckCollar);

  const gills = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 2.56, 0.24, 28), gillMat);
  gills.position.y = 2.51;
  gills.receiveShadow = true;
  bodyGroup.add(gills);

  // 3. Broad spotted dome cap (slightly curved past equator phi=0.54*PI so cap edge wraps over gills with zero gap)
  const capRadius = 2.66;
  const capSquashY = 0.72;
  const capCenterY = 2.57;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(capRadius, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
    capMat,
  );
  cap.position.y = capCenterY;
  cap.scale.set(1.0, capSquashY, 1.0);
  cap.castShadow = true;
  cap.receiveShadow = true;
  bodyGroup.add(cap);

  // Mushroom spots flush along true ellipsoid dome surface normal
  const spotOffsets: [number, number, number][] = [
    [0.15, 0.94, 0.36],
    [1.35, 0.72, 0.34],
    [-1.45, 0.68, 0.32],
    [0.85, 0.58, 0.30],
    [-0.78, 0.62, 0.32],
    [2.15, 0.40, 0.26],
    [-2.05, 0.42, 0.28],
    [3.15, 0.50, 0.32],
    [4.10, 0.66, 0.30],
    [5.20, 0.46, 0.28],
  ];
  spotOffsets.forEach(([theta, phi, r]) => {
    const sx = capRadius * Math.sin(phi) * Math.cos(theta);
    const sy = capCenterY + capRadius * capSquashY * Math.cos(phi);
    const sz = capRadius * Math.sin(phi) * Math.sin(theta);
    const spot = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), spotMat);
    spot.position.set(sx, sy, sz);
    const nx = sx;
    const ny = (sy - capCenterY) / (capSquashY * capSquashY);
    const nz = sz;
    spot.lookAt(sx + nx, sy + ny, sz + nz);
    spot.scale.set(1, 1, 0.28);
    bodyGroup.add(spot);
  });

  // 4. Cozy glowing round radial windows (with interior frames, crossbars & sills inside Cafe & Shop)
  if (opts.variant === 'cafe' || opts.variant === 'shop') {
    const mullionMat = darkWoodMat;
    const interiorGlassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });

    [-0.86, 0.86, -1.96, 1.96].forEach((ang) => {
      const winGroup = new THREE.Group();
      winGroup.rotation.y = ang;
      // Eye-level inside scaled mushroom (~y=1.02 * 1.9 = 1.94m, clear of counters & racks)
      const wy = 1.02;
      const wInnerZ = 1.36;
      const wOuterZ = 1.54;
      const wMidZ = (wInnerZ + wOuterZ) * 0.5;

      // Translucent sunlit glass core bridging inner & outer stem skin
      const pane = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.26, 18),
        interiorGlassMat,
      );
      pane.rotation.x = Math.PI / 2;
      pane.position.set(0, wy, wMidZ);
      winGroup.add(pane);

      // Exterior & interior protruding circular wooden casings
      [wInnerZ - 0.015, wOuterZ + 0.015].forEach((fz) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.038, 8, 18), woodMat);
        ring.position.set(0, wy, fz);
        winGroup.add(ring);
      });

      // Interior + exterior wooden cross-mullions (+) so windows read clearly from inside
      [wInnerZ - 0.025, wOuterZ + 0.025].forEach((mz) => {
        const barH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.028), mullionMat);
        barH.position.set(0, wy, mz);
        const barV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.028), mullionMat);
        barV.position.set(0, wy, mz);
        winGroup.add(barH, barV);
      });

      // Cozy wooden interior window sill
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.14), woodMat);
      sill.position.set(0, wy - 0.24, wInnerZ - 0.04);
      winGroup.add(sill);

      bodyGroup.add(winGroup);
    });
  } else {
    [-0.78, 0.78].forEach((ang) => {
      const winGroup = new THREE.Group();
      winGroup.rotation.y = ang;

      const winFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 16), woodMat);
      winFrame.rotation.x = Math.PI / 2;
      winFrame.position.set(0, 1.44, 1.44);
      winGroup.add(winFrame);

      const winPane = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.25, 16), windowGlowMat);
      winPane.rotation.x = Math.PI / 2;
      winPane.position.set(0, 1.44, 1.44);
      winGroup.add(winPane);

      bodyGroup.add(winGroup);
    });
  }

  if (opts.variant === 'house') {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.15, 10), gillMat);
    chimney.position.set(-0.95, 4.15, -0.55);
    chimney.castShadow = true;
    bodyGroup.add(chimney);
  } else if (opts.variant === 'cafe') {
    const awningMat = new THREE.MeshStandardMaterial({ color: 0xf47252, roughness: 0.7 });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.15), awningMat);
    awning.position.set(0, 1.88, 1.98);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    bodyGroup.add(awning);
  } else if (opts.variant === 'shop') {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.10, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 }),
    );
    awning.position.set(0, 1.86, 1.92);
    awning.rotation.x = 0.22;
    bodyGroup.add(awning);
  }

  bodyGroup.scale.setScalar(scale);

  // 5. WORLD-SCALED INTERIORS (Walk-in for Cafe & Shop; Dark Closed Interior + Hinged Door for Houses)
  if (opts.variant === 'house') {
    // Pitch-black matte interior shell + floor visible only when wooden door swings open
    const blackInteriorMat = new THREE.MeshBasicMaterial({
      color: 0x05060a,
      side: THREE.DoubleSide,
    });
    const darkChamber = new THREE.Mesh(
      new THREE.CylinderGeometry(1.30 * scale, 1.38 * scale, 1.68 * scale, 18),
      blackInteriorMat,
    );
    darkChamber.position.y = 0.84 * scale;
    group.add(darkChamber);

    const blackFloor = new THREE.Mesh(
      new THREE.CircleGeometry(1.42 * scale, 20),
      blackInteriorMat,
    );
    blackFloor.rotation.x = -Math.PI / 2;
    blackFloor.position.y = 0.03;
    group.add(blackFloor);

    // Hinged wooden door mounted at left jamb inside bodyGroup
    const jambX = -1.48 * Math.sin(doorHalfPhi);
    const jambZ = 1.48 * Math.cos(doorHalfPhi);
    const leafW = Math.abs(jambX) * 2 - 0.04;
    doorPivot = new THREE.Group();
    doorPivot.position.set(jambX + 0.02, 0, jambZ);

    const doorPanel = createMedievalArchedDoorMesh(textures, 'single', leafW + 0.14, 1.72, 0.085);
    doorPanel.position.set(leafW * 0.5, 0, 0);
    doorPivot.add(doorPanel);

    bodyGroup.add(doorPivot);
  } else {
    const floorR = 1.42 * scale;
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(floorR, floorR, 0.08, 24), woodMat);
    floor.position.y = 0.04;
    floor.receiveShadow = true;
    group.add(floor);

    const ceilingPendantCord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6),
      brassMat,
    );
    ceilingPendantCord.position.set(0, 2.38 * scale - 0.32, 0);
    group.add(ceilingPendantCord);

    const pendantBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      windowGlowMat,
    );
    pendantBulb.position.set(0, 2.38 * scale - 0.68, 0);
    group.add(pendantBulb);
  }

  const sFac = scale / 1.9;

  if (opts.variant === 'cafe') {
    // Interior curved wooden bar counter at back
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.4 * sFac, 0.94, 0.68 * sFac), darkWoodMat);
    counterBase.position.set(0, 0.51, -1.45 * sFac);
    counterBase.receiveShadow = true;
    group.add(counterBase);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.58 * sFac, 0.08, 0.82 * sFac), woodMat);
    counterTop.position.set(0, 1.00, -1.42 * sFac);
    group.add(counterTop);

    // Valatine Çay crimson tea package (left) & Fresh Iced Glass Lemonade Pitcher (right) on bar counter
    const cafeGoods = createCafeCounterDisplayPair();
    cafeGoods.teaBox.position.set(-0.62 * sFac, 1.04, -1.42 * sFac);
    cafeGoods.teaBox.scale.setScalar(1.06);
    cafeGoods.lemonadePitcher.position.set(0.60 * sFac, 1.04, -1.42 * sFac);
    cafeGoods.lemonadePitcher.scale.setScalar(1.12);
    group.add(cafeGoods.teaBox, cafeGoods.lemonadePitcher);

    // 2 Interior Cozy Tables & Stools
    [-1.18 * sFac, 1.18 * sFac].forEach((tx) => {
      const table = new THREE.Group();
      table.position.set(tx, 0.08, 0.28 * sFac);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.68, 8), darkWoodMat);
      leg.position.y = 0.34;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.40 * sFac, 0.40 * sFac, 0.06, 14), woodMat);
      top.position.y = 0.70;
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.04, 0.09, 8),
        new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.3 }),
      );
      cup.position.set(0.08, 0.78, 0.06);
      table.add(leg, top, cup);

      [-0.55 * sFac, 0.55 * sFac].forEach((sx) => {
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.44, 10), woodMat);
        stool.position.set(sx, 0.22, 0);
        table.add(stool);
      });
      group.add(table);
    });

    // Outdoor Cafe Patio Tables + Umbrellas + Two Facing Chairs outside doorway
    [-1.85 * sFac, 1.85 * sFac].forEach((tx) => {
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, 0, 1.72 * scale + 1.05);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.72, 8), woodMat);
      post.position.y = 0.36;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.07, 14), woodMat);
      top.position.y = 0.72;
      top.castShadow = true;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 6), woodMat);
      pole.position.y = 1.62;
      const parasol = new THREE.Mesh(
        new THREE.ConeGeometry(0.96, 0.40, 12),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75, side: THREE.DoubleSide }),
      );
      parasol.position.y = 2.48;
      parasol.castShadow = true;

      [-0.18, 0.18].forEach((gx) => {
        const mug = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.045, 0.10, 8),
          new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.3 }),
        );
        mug.position.set(gx, 0.80, 0.08);
        tGroup.add(mug);
      });

      // Twin cozy patio chairs on left (-X) and right (+X) sides facing each other across the table
      ([-1, 1] as const).forEach((cSide) => {
        const chair = new THREE.Group();
        chair.position.set(cSide * 0.74, 0, 0);
        chair.rotation.y = cSide === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.44, 10), darkWoodMat);
        seat.position.y = 0.22;
        seat.castShadow = true;
        const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.055), darkWoodMat);
        backrest.position.set(0, 0.56, -0.18);
        backrest.castShadow = true;
        chair.add(seat, backrest);
        tGroup.add(chair);
      });

      tGroup.add(post, top, pole, parasol);
      group.add(tGroup);
    });
  }
  let updateMirrorActive: ((active: boolean) => void) | undefined;

  if (opts.variant === 'shop') {
    // Boutique woven carpet inside
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.48 * sFac, 1.48 * sFac, 0.025, 22),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 }),
    );
    rug.position.set(0, 0.09, 0.08 * sFac);
    group.add(rug);

    // Interior boutique counter at back-right so back-left center frames the tall dressing mirror cleanly
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.52 * sFac, 0.92, 0.56 * sFac), woodMat);
    desk.position.set(0.66 * sFac, 0.50, -1.36 * sFac);
    desk.rotation.y = -0.34;
    group.add(desk);

    // Kawaii boutique clothes & shoe display racks inside along left & right walls
    [-1.46 * sFac, 1.46 * sFac].forEach((rxPos) => {
      const iRack = createBoutiqueDisplayRack(textures, 0.72 * sFac);
      iRack.position.set(rxPos, 0.08, 0.05 * sFac);
      iRack.rotation.y = rxPos < 0 ? 1.25 : -1.25;
      group.add(iRack);
    });

    // Boutique Standing Mirror facing directly toward the wide shop doorway
    const mirror = createBoutiqueStandingMirror({
      width: 0.84,
      height: 1.48,
      useReflector: true,
    });
    mirror.root.position.set(-0.46 * sFac, 0.08, -1.24 * sFac);
    mirror.root.rotation.y = 0.24;
    group.add(mirror.root);
    updateMirrorActive = mirror.updateMirrorActive;

    // Flagship Outdoor Boutique Clothes Rack beside doorway
    const rack = createBoutiqueDisplayRack(textures, 0.92);
    rack.position.set(2.02 * sFac, 0, 1.68 * scale + 0.96);
    rack.rotation.y = -0.36;
    group.add(rack);
  }

  return { root: group, doorPivot, updateMirrorActive };
}

export function createPalmTree(
  scale = 1,
  leanAngle = 0.14,
  textures?: ProceduralTextureSet,
): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures?.palmBark,
    bumpMap: textures?.palmBarkBump,
    bumpScale: 0.06,
    color: textures ? 0xffffff : 0x7c583a,
    roughness: 0.90,
  });
  trunkMat.userData.treeRole = 'palm_trunk';
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e26,
    roughness: 0.94,
  });
  const crownshaftMat = new THREE.MeshStandardMaterial({
    color: 0x4d7c3f,
    roughness: 0.78,
  });
  const rachisMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a3e,
    roughness: 0.72,
  });
  const leafletMat = new THREE.MeshStandardMaterial({
    color: 0x2c8a4b,
    roughness: 0.66,
    side: THREE.DoubleSide,
  });
  const coconutMat = new THREE.MeshStandardMaterial({
    color: 0x4b2e1b,
    roughness: 0.85,
  });

  // Curved ringed trunk (10 organic segments with flared growth collars)
  let curX = 0;
  let curY = 0;
  const segCount = 10;
  const segH = 0.56;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const rBot = THREE.MathUtils.lerp(0.26, 0.125, t);
    const rTop = THREE.MathUtils.lerp(0.225, 0.11, t);
    const tilt = leanAngle * (0.25 + t * 1.25);

    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 10), trunkMat);
    seg.position.set(
      curX + Math.sin(tilt) * segH * 0.5,
      curY + Math.cos(tilt) * segH * 0.5,
      0,
    );
    seg.rotation.z = -tilt;
    seg.castShadow = true;
    seg.receiveShadow = true;
    group.add(seg);

    // Subtle coconut-palm growth ring node
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(rBot * 0.98, 0.022, 5, 10),
      ringMat,
    );
    collar.position.set(curX, curY + 0.02, 0);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.y = tilt;
    group.add(collar);

    curX += Math.sin(tilt) * segH * 0.94;
    curY += Math.cos(tilt) * segH * 0.94;
  }

  // Green crownshaft & coconuts
  const crown = new THREE.Group();
  crown.position.set(curX, curY, 0);
  group.add(crown);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.115, 0.42, 10), crownshaftMat);
  shaft.position.y = 0.12;
  crown.add(shaft);

  for (let c = 0; c < 5; c++) {
    const ang = (c / 5) * Math.PI * 2 + 0.3;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.135, 9, 9), coconutMat);
    nut.scale.set(1.0, 1.16, 1.0);
    nut.position.set(Math.cos(ang) * 0.19, -0.05 - (c % 2) * 0.07, Math.sin(ang) * 0.19);
    nut.castShadow = true;
    crown.add(nut);
  }

  // 14 Realistic Pinnate Arching Fronds (7 upper crown + 7 drooping outer skirt)
  const makeFrond = (yaw: number, archPitch: number, scaleLen: number) => {
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = yaw;
    frondPivot.rotation.z = archPitch;
    frondPivot.position.y = 0.28;

    // Curved rachis midrib stem (5 segments) + V-shaped pinnate leaflet pairs
    let rx = 0;
    let ry = 0;
    const ribSegs = 5;
    for (let s = 0; s < ribSegs; s++) {
      const frac = s / (ribSegs - 1);
      const sLen = 0.48 * scaleLen;
      const dropPitch = -0.10 - frac * 0.65;
      const nx = rx + Math.cos(dropPitch) * sLen;
      const ny = ry + Math.sin(dropPitch) * sLen;

      const midX = (rx + nx) * 0.5;
      const midY = (ry + ny) * 0.5;
      const rib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014 * (1 - frac * 0.5), 0.022 * (1 - frac * 0.4), sLen * 1.04, 5),
        rachisMat,
      );
      rib.position.set(midX, midY, 0);
      rib.rotation.z = -Math.PI / 2 + dropPitch;
      frondPivot.add(rib);

      // Pair of slender drooping pinnate leaflets per segment
      const leafLen = THREE.MathUtils.lerp(0.68, 0.34, frac) * scaleLen;
      [-1, 1].forEach((side) => {
        for (let k = 0; k < 2; k++) {
          const tSub = k === 0 ? 0.32 : 0.75;
          const lx = THREE.MathUtils.lerp(rx, nx, tSub);
          const ly = THREE.MathUtils.lerp(ry, ny, tSub);
          const leaflet = new THREE.Mesh(
            new THREE.PlaneGeometry(0.095, leafLen),
            leafletMat,
          );
          leaflet.position.set(lx + 0.08, ly - leafLen * 0.22, side * leafLen * 0.44);
          leaflet.rotation.x = side * (Math.PI * 0.36 + frac * 0.14);
          leaflet.rotation.y = side * 0.28;
          leaflet.rotation.z = -0.25 - frac * 0.35;
          leaflet.castShadow = true;
          frondPivot.add(leaflet);
        }
      });

      rx = nx;
      ry = ny;
    }
    crown.add(frondPivot);
  };

  for (let f = 0; f < 7; f++) {
    makeFrond((f / 7) * Math.PI * 2, 0.34 + (f % 2) * 0.08, 1.02);
    makeFrond(((f + 0.5) / 7) * Math.PI * 2, 0.04 + (f % 2) * 0.06, 1.14);
  }

  group.scale.setScalar(scale);
  return group;
}

export function createMailbox(residentName: string, textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x6b4423,
    roughness: 0.84,
  });
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    roughness: 0.42,
    metalness: 0.25,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.5,
    metalness: 0.3,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.45,
  });

  // Grounded cedar post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.05, 8), postMat);
  post.position.y = 0.525;
  post.castShadow = true;
  group.add(post);

  // Mailbox shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.42), postMat);
  shelf.position.set(0, 1.05, 0);
  group.add(shelf);

  // Arched mailbox body
  const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.40), boxMat);
  bodyBox.position.set(0, 1.15, 0);
  bodyBox.castShadow = true;
  group.add(bodyBox);

  const archTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.40, 12, 1, false, 0, Math.PI),
    boxMat,
  );
  archTop.rotation.x = Math.PI / 2;
  archTop.rotation.z = Math.PI / 2;
  archTop.position.set(0, 1.23, 0);
  group.add(archTop);

  // Front mail flap facing +Z
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.03), doorMat);
  flap.position.set(0, 1.17, 0.205);
  group.add(flap);

  // Red signal flag on side
  const flagArm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.03), flagMat);
  flagArm.position.set(0.145, 1.24, 0.06);
  const flagTip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.09), flagMat);
  flagTip.position.set(0.145, 1.29, 0.09);
  group.add(flagArm, flagTip);

  // Protruding bracket ("üzerinde ufak bir çıkıntı") holding Resident Nameplate!
  const bracketArm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), postMat);
  bracketArm.position.set(0, 1.38, 0);
  group.add(bracketArm);

  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.21, 0.04), postMat);
  plaqueFrame.position.set(0, 1.49, 0.02);
  plaqueFrame.castShadow = true;
  group.add(plaqueFrame);

  const signTex = textures.createNameplateTexture(residentName);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.45,
  });
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.175), signMat);
  frontFace.position.set(0, 1.49, 0.042);
  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.175), signMat);
  backFace.position.set(0, 1.49, -0.002);
  backFace.rotation.y = Math.PI;
  group.add(frontFace, backFace);

  return group;
}

export function createWoodenBench(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    roughness: 0.78,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.65,
  });

  // Cast-iron legs grounded at y = 0
  [-0.78, 0.78].forEach((lx) => {
    const legFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), ironMat);
    legFront.position.set(lx, 0.23, 0.22);
    const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), ironMat);
    legBack.position.set(lx, 0.46, -0.22);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.52), woodMat);
    arm.position.set(lx, 0.64, 0);
    const armPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), ironMat);
    armPost.position.set(lx, 0.54, 0.22);
    group.add(legFront, legBack, arm, armPost);
  });

  // Slatted seat & angled backrest
  [-0.14, 0.02, 0.18].forEach((sz) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.05, 0.13), woodMat);
    slat.position.set(0, 0.46, sz);
    slat.castShadow = true;
    slat.receiveShadow = true;
    group.add(slat);
  });

  [0.64, 0.80, 0.96].forEach((by) => {
    const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.11, 0.045), woodMat);
    backSlat.position.set(0, by, -0.22);
    backSlat.rotation.x = -0.14;
    backSlat.castShadow = true;
    group.add(backSlat);
  });

  return group;
}

export function createBeachTowel(stripeColor: number): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.92 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.88 });

  const towel = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.035, 1.95), baseMat);
  towel.position.y = 0.02;
  towel.receiveShadow = true;
  group.add(towel);

  [-0.65, -0.22, 0.22, 0.65].forEach((sz) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.038, 0.18), stripeMat);
    stripe.position.set(0, 0.022, sz);
    group.add(stripe);
  });

  const pillow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.72, 10),
    stripeMat,
  );
  pillow.rotation.z = Math.PI / 2;
  pillow.position.set(0, 0.11, -0.78);
  group.add(pillow);

  return group;
}

export function createHarborPier(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodWalkway,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.80,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodWalkway,
    color: 0x6b4528,
    roughness: 0.86,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6bc8b, roughness: 0.9 });
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0xa16c3a,
    roughness: 0.84,
  });

  // Main pier deck extending along +Z (z = 0 .. 11.6) with uniform 0.42 lengthwise wood grain
  const deckGeo = new THREE.BoxGeometry(3.4, 0.18, 11.6);
  const deckUv = deckGeo.attributes.uv;
  const deckNorm = deckGeo.attributes.normal;
  for (let i = 0; i < deckUv.count; i++) {
    const ny = Math.abs(deckNorm.getY(i));
    const u = deckUv.getX(i);
    const v = deckUv.getY(i);
    if (ny > 0.5) {
      deckUv.setXY(i, v * 11.6 * 0.42, u * 3.4 * 0.42);
    } else {
      deckUv.setXY(i, u * 2.8, v * 0.35);
    }
  }
  deckUv.needsUpdate = true;
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.set(0, 0, 5.8);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Sturdy timber pilings descending down to seabed + mooring bollards
  for (let pz = 0.8; pz <= 11.2; pz += 2.6) {
    [-1.45, 1.45].forEach((px) => {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.2, 8), darkWoodMat);
      pile.position.set(px, -1.25, pz);
      pile.castShadow = true;
      group.add(pile);

      const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 12), ropeMat);
      capRing.rotation.x = Math.PI / 2;
      capRing.position.set(px, 0.22, pz);
      group.add(capRing);
    });
  }

  // Harbor Lantern Post at end of pier
  const lanternPost = createStreetLamp();
  lanternPost.scale.setScalar(0.86);
  lanternPost.position.set(-1.35, 0.09, 10.9);
  lanternPost.rotation.y = Math.PI * 0.5;
  group.add(lanternPost);

  // Wooden fish crates & barrel
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.62), crateMat);
  crate1.position.set(1.05, 0.35, 3.2);
  crate1.rotation.y = 0.25;
  crate1.castShadow = true;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.68, 12), darkWoodMat);
  barrel.position.set(1.12, 0.43, 4.1);
  barrel.castShadow = true;
  group.add(crate1, barrel);

  return group;
}

export interface FishingBoatRig {
  root: THREE.Group;
  baseY: number;
  baseRotZ: number;
  phase: number;
  fishingRodPivot: THREE.Group;
  caughtFish: THREE.Group;
}

export function createFishingBoat(
  textures: ProceduralTextureSet,
  hullColor = 0x744726,
  trimColor = 0x8b5830,
): { boat: THREE.Group; fishingRodPivot: THREE.Group; caughtFish: THREE.Group } {
  const boat = new THREE.Group();

  // Weathered dark planked oak hull + warm inner ribs matching reference rowboat
  const oakTint = new THREE.Color(0x704322).lerp(new THREE.Color(hullColor), 0.14);
  const hullWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    color: oakTint,
    roughness: 0.78,
  });
  const plankInnerMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.028,
    color: new THREE.Color(0x8c5930).lerp(new THREE.Color(trimColor), 0.18),
    roughness: 0.76,
  });
  const railMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x9b6637,
    roughness: 0.70,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2d323a,
    roughness: 0.42,
    metalness: 0.76,
  });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xd1c7a7,
    roughness: 0.94,
  });

  // Tapered classic rowboat profile (+Z bow, -Z transom stern)
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.92);
  shape.quadraticCurveTo(0.84, 0.92, 0.80, -0.78);
  shape.quadraticCurveTo(0.72, -1.55, 0.46, -1.78);
  shape.lineTo(-0.46, -1.78);
  shape.quadraticCurveTo(-0.72, -1.55, -0.80, -0.78);
  shape.quadraticCurveTo(-0.84, 0.92, 0, 1.92);

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.34, 0);

  const hull = new THREE.Mesh(hullGeo, hullWoodMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  boat.add(hull);

  // Dark riveted wrought-iron outer strake band wrapping around the entire rowboat hull
  const ironBandGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085,
    bevelEnabled: false,
  });
  ironBandGeo.rotateX(Math.PI / 2);
  ironBandGeo.scale(1.085, 1.0, 1.038);
  ironBandGeo.translate(0, 0.28, 0);
  boat.add(new THREE.Mesh(ironBandGeo, ironMat));

  // Molded timber gunwale rim stepped cleanly above the hull
  const gunwaleGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: false,
  });
  gunwaleGeo.rotateX(Math.PI / 2);
  gunwaleGeo.scale(1.05, 1.0, 1.022);
  gunwaleGeo.translate(0, 0.45, 0);
  boat.add(new THREE.Mesh(gunwaleGeo, railMat));

  // Inner planked floorboard deck (stepped cleanly below gunwale inside hull cavity)
  const innerDeckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
  innerDeckGeo.rotateX(Math.PI / 2);
  innerDeckGeo.scale(0.84, 1.0, 0.88);
  innerDeckGeo.translate(0, 0.48, 0);
  const innerDeck = new THREE.Mesh(innerDeckGeo, plankInnerMat);
  innerDeck.receiveShadow = true;
  boat.add(innerDeck);

  // Raised bow stempost & stern quarterpost with iron cap + heavy iron bow mooring ring
  const bowPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.14), hullWoodMat);
  bowPost.position.set(0, 0.50, 1.88);
  bowPost.rotation.x = 0.14;
  const bowIronPlate = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.10), ironMat);
  bowIronPlate.position.set(0, 0.34, 1.94);
  bowIronPlate.rotation.x = 0.14;
  const bowRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 14), ironMat);
  bowRing.position.set(0, 0.42, 2.02);
  boat.add(bowPost, bowIronPlate, bowRing);

  const sternPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.14), hullWoodMat);
  sternPost.position.set(0, 0.48, -1.78);
  const sternIronCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.14), ironMat);
  sternIronCap.position.set(0, 0.49, -1.74);
  boat.add(sternPost, sternIronCap);

  // Interior timber rib frames on port & starboard sides
  [-1.08, -0.45, 0.22, 0.88].forEach((rz) => {
    const halfBeam = Math.abs(rz) > 0.85 ? 0.56 : 0.68;
    ([-1, 1] as const).forEach((side) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.20, 0.075), plankInnerMat);
      rib.position.set(side * halfBeam, 0.43, rz);
      rib.rotation.z = side * -0.18;
      boat.add(rib);
    });
  });

  // Two solid wooden thwart benches (midship rowing seat + stern quarter seat)
  const midBench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.065, 0.30), railMat);
  midBench.position.set(0, 0.52, 0.12);
  midBench.castShadow = true;
  const sternBench = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.065, 0.46), railMat);
  sternBench.position.set(0, 0.52, -1.25);
  sternBench.castShadow = true;
  boat.add(midBench, sternBench);

  // Iron oarlock brackets + pair of wooden oars matching reference rowboat
  ([-1, 1] as const).forEach((side) => {
    const lockBracket = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.11), ironMat);
    lockBracket.position.set(side * 0.78, 0.49, 0.24);
    const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.018, 6, 12), ironMat);
    lockRing.rotation.y = Math.PI / 2;
    lockRing.position.set(side * 0.78, 0.56, 0.24);
    boat.add(lockBracket, lockRing);
  });

  const makeOar = (side: -1 | 1) => {
    const oarGrp = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.85, 8), railMat);
    shaft.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.48), hullWoodMat);
    blade.position.set(0, 0, -0.96);
    oarGrp.add(shaft, blade);
    if (side === -1) {
      // Port oar dipped neatly outward in its oarlock
      oarGrp.position.set(-0.84, 0.51, 0.04);
      oarGrp.rotation.set(0.28, -0.34, 0);
    } else {
      // Starboard oar resting cleanly along gunwale
      oarGrp.position.set(0.68, 0.55, 0.06);
      oarGrp.rotation.set(-0.04, 0.14, 0);
    }
    boat.add(oarGrp);
  };
  makeOar(-1);
  makeOar(1);

  // Coiled mooring rope/net tucked neatly near stern bench
  const net = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.07, 6, 12), netMat);
  net.rotation.x = Math.PI / 2;
  net.position.set(-0.22, 0.52, -0.68);
  boat.add(net);

  // Articulated Bamboo Fishing Rod + Fishing Line + Silver-Teal Caught Fish (kept intact for open-world cutscenes)
  const fishingRodPivot = new THREE.Group();
  fishingRodPivot.position.set(0.18, 0.66, 0.35);
  fishingRodPivot.visible = false;
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.75 });
  const rodShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, 2.2, 6), rodMat);
  rodShaft.rotation.x = 0.92;
  rodShaft.position.set(0, 0.65, 0.88);
  fishingRodPivot.add(rodShaft);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const fishLine = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.15, 4), lineMat);
  fishLine.position.set(0, 0.72, 1.75);
  fishingRodPivot.add(fishLine);

  const caughtFish = new THREE.Group();
  caughtFish.position.set(0, 0.12, 1.75);
  caughtFish.visible = false;
  const fishMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    metalness: 0.45,
    roughness: 0.25,
  });
  const fishBody = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), fishMat);
  fishBody.scale.set(0.55, 0.75, 1.65);
  const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 6), fishMat);
  fishTail.rotation.x = Math.PI / 2;
  fishTail.position.set(0, 0, -0.20);
  caughtFish.add(fishBody, fishTail);
  fishingRodPivot.add(caughtFish);

  boat.add(fishingRodPivot);

  return { boat, fishingRodPivot, caughtFish };
}

export interface BeeFolkRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  umbrellaPivot: THREE.Group;
  coffeeCup?: THREE.Group;
  teaGlass?: THREE.Group;
  lemonadeGlass?: THREE.Group;
  forkProp?: THREE.Group;
}

export function createBeeFolkModel(opts: {
  outfitColor: number;
  accentColor: number;
  hatColor?: number;
  scale?: number;
  hideAbdomen?: boolean;
}): BeeFolkRig {
  const root = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.28;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.18;
  pelvisGroup.add(bodyGroup);

  const beeGoldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.52 });
  const beeDarkMat = new THREE.MeshStandardMaterial({ color: 0x291c12, roughness: 0.6 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: opts.outfitColor, roughness: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.72 });
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    roughness: 0.14,
    side: THREE.DoubleSide,
  });

  // Smooth Contoured Bee-Folk Torso & Soft Hood Collar
  const torso = createContouredLimbMesh(
    [
      [0.01, -0.19],
      [0.18, -0.18],
      [0.168, 0.0],
      [0.145, 0.16],
      [0.06, 0.20],
    ],
    outfitMat,
    18,
  );
  bodyGroup.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.024, 8, 18), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.17;
  bodyGroup.add(collar);

  // Smooth Striped Bee Abdomen emerging behind the outfit
  if (!opts.hideAbdomen) {
    const abd1 = new THREE.Mesh(new THREE.SphereGeometry(0.148, 14, 12), beeGoldMat);
    abd1.scale.set(0.95, 0.9, 1.05);
    abd1.position.set(0, -0.06, -0.16);
    const abd2 = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), beeDarkMat);
    abd2.position.set(0, -0.09, -0.25);
    const abd3 = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), beeGoldMat);
    abd3.position.set(0, -0.11, -0.33);
    bodyGroup.add(abd1, abd2, abd3);
  }

  // Fluttering translucent bee wings
  const makeWing = (side: -1 | 1): THREE.Mesh => {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), wingMat);
    w.scale.set(0.55, 0.05, 1.35);
    w.position.set(side * 0.18, 0.14, -0.18);
    w.rotation.set(0.32, side * 0.55, side * -0.25);
    bodyGroup.add(w);
    return w;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // Cute Bee Head with expressive anime eyes, brows, nose, smile & antennae
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.34;
  bodyGroup.add(headGroup);

  const head = createSculptedHeadMesh(0.142, beeGoldMat, 0.90);
  headGroup.add(head);

  attachAnimeFacePatch(headGroup, 0.142, 1.0, 1.0, 1.0, 'bee', 0.90);

  [-0.05, 0.05].forEach((ax) => {
    const ant = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.14, 4, 8), beeDarkMat);
    ant.position.set(ax, 0.16, 0.04);
    ant.rotation.x = 0.35;
    ant.rotation.z = ax < 0 ? 0.25 : -0.25;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), beeDarkMat);
    tip.position.set(ax * 1.35, 0.23, 0.09);
    headGroup.add(ant, tip);
  });

  if (opts.hatColor !== undefined) {
    const hatMat = new THREE.MeshStandardMaterial({ color: opts.hatColor, roughness: 0.78 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.025, 18), hatMat);
    brim.position.y = 0.118;
    const crownHat = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.09, 16), hatMat);
    crownHat.position.y = 0.168;
    headGroup.add(brim, crownHat);
  }

  // Smooth Organic Arms & Legs + Rounded Shoes
  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.165, 0.14, 0);
    const sleeve = createContouredLimbMesh(
      [
        [0.032, -0.21],
        [0.038, -0.10],
        [0.036, 0.0],
      ],
      outfitMat,
      12,
    );
    const hand = createSculptedHand(beeGoldMat, 0.85);
    hand.position.y = -0.22;
    pivot.add(sleeve, hand);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);

  // Cute Rain Umbrella attached to right hand (shown when raining!)
  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.position.set(0, -0.22, 0);
  umbrellaPivot.rotation.set(1.04, 0, 0.16);
  umbrellaPivot.visible = false;

  const umbShaftMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });
  const umbCanopyColors = [0xf43f5e, 0x38bdf8, 0xfbbf24, 0xa855f7, 0x10b981, 0xfb7185];
  const umbColorHex = umbCanopyColors[Math.abs(opts.outfitColor + opts.accentColor) % umbCanopyColors.length];
  const umbCanopyMat = new THREE.MeshStandardMaterial({
    color: umbColorHex,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const umbTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });

  const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), umbShaftMat);
  handleGrip.position.y = 0.02;
  const umbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.72, 8), umbShaftMat);
  umbShaft.position.y = 0.36;
  const umbCanopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.18, 10, 1, true),
    umbCanopyMat,
  );
  umbCanopy.position.set(-0.04, 0.64, -0.02);
  umbCanopy.castShadow = true;
  const umbScallop = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.015, 6, 10),
    umbTrimMat,
  );
  umbScallop.rotation.x = Math.PI / 2;
  umbScallop.position.set(-0.04, 0.555, -0.02);
  const umbFinial = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 6), umbShaftMat);
  umbFinial.position.set(-0.04, 0.76, -0.02);
  umbrellaPivot.add(handleGrip, umbShaft, umbCanopy, umbScallop, umbFinial);
  rightArmPivot.add(umbrellaPivot);

  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.072, 0, 0);
    const leg = createContouredLimbMesh(
      [
        [0.034, -0.20],
        [0.042, -0.10],
        [0.044, 0.0],
      ],
      beeDarkMat,
      12,
    );
    const foot = createSmoothRoundedBoxMesh(0.068, 0.056, 0.105, 0.018, accentMat, 3);
    foot.position.set(0, -0.225, 0.022);
    pivot.add(leg, foot);
    pelvisGroup.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);

  // Story / Restaurant Eat & Drink Props on right hand (hidden until seated/drinking)
  const coffeeCup = new THREE.Group();
  coffeeCup.position.set(0, -0.22, 0.055);
  coffeeCup.rotation.x = Math.PI * 0.42;
  const bMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.035, 0.088, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.25 }),
  );
  const bCofFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.012, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.2 }),
  );
  bCofFill.position.y = 0.038;
  coffeeCup.add(bMug, bCofFill);
  coffeeCup.visible = false;
  rightArmPivot.add(coffeeCup);

  const teaGlass = new THREE.Group();
  teaGlass.position.set(0, -0.22, 0.055);
  teaGlass.rotation.x = Math.PI * 0.42;
  const bSaucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.038, 0.012, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 }),
  );
  bSaucer.position.y = -0.038;
  const bTeaCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.030, 0.082, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.2 }),
  );
  teaGlass.add(bSaucer, bTeaCup);
  teaGlass.visible = false;
  rightArmPivot.add(teaGlass);

  const lemonadeGlass = new THREE.Group();
  lemonadeGlass.position.set(0, -0.22, 0.055);
  lemonadeGlass.rotation.x = Math.PI * 0.42;
  const bLemGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.030, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.22 }),
  );
  const bStraw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.4 }),
  );
  bStraw.position.set(-0.01, 0.04, 0);
  bStraw.rotation.z = 0.2;
  lemonadeGlass.add(bLemGlass, bStraw);
  lemonadeGlass.visible = false;
  rightArmPivot.add(lemonadeGlass);

  const forkProp = new THREE.Group();
  forkProp.position.set(0, -0.22, 0.055);
  forkProp.rotation.x = Math.PI * 0.42;
  const bSteel = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.24 });
  const bForkShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.13, 6), bSteel);
  bForkShaft.position.y = 0.045;
  const bForkHead = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.038, 0.008), bSteel);
  bForkHead.position.y = 0.115;
  forkProp.add(bForkShaft, bForkHead);
  forkProp.visible = false;
  rightArmPivot.add(forkProp);

  root.scale.setScalar(opts.scale ?? 1.0);
  return {
    root,
    pelvisGroup,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftWing,
    rightWing,
    umbrellaPivot,
    coffeeCup,
    teaGlass,
    lemonadeGlass,
    forkProp,
  };
}

export function createStreetLamp(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_lamp',
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.75,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.35, 8), ironMat);
  base.position.y = 0.175;
  base.castShadow = true;
  group.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 2.85, 8), ironMat);
  post.position.y = 1.65;
  post.castShadow = true;
  group.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.48), ironMat);
  arm.position.set(0, 3.05, 0.22);
  group.add(arm);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), ironMat);
  cap.position.set(0, 2.94, 0.42);
  group.add(cap);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lanternMat);
  globe.position.set(0, 2.78, 0.42);
  group.add(globe);

  return mergeStaticGroupByMaterial(group);
}

function createFivePointStarGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = -Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.2,
    bevelSize: depth * 0.2,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

function createConcertBackdropTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const cMap = document.createElement('canvas');
  cMap.width = 512;
  cMap.height = 256;
  const ctx = cMap.getContext('2d')!;

  const bg = ctx.createRadialGradient(256, 118, 12, 256, 128, 280);
  bg.addColorStop(0, '#4c2685');
  bg.addColorStop(0.5, '#2b1652');
  bg.addColorStop(1, '#150b2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical stage curtain pleats
  for (let x = 0; x < 512; x += 24) {
    ctx.fillStyle = x % 48 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, 0, 12, 256);
  }

  const drawStar = (cx: number, cy: number, outerR: number, innerR: number, strokeOnly: boolean) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (strokeOnly) {
      ctx.stroke();
    } else {
      ctx.fill();
    }
  };

  // Small scattered background lavender stars
  ctx.fillStyle = 'rgba(216, 180, 254, 0.52)';
  [
    [82, 82, 16, 7],
    [122, 164, 12, 5.5],
    [430, 82, 16, 7],
    [390, 164, 12, 5.5],
    [172, 62, 9, 4],
    [340, 62, 9, 4],
  ].forEach(([sx, sy, sr, si]) => drawStar(sx, sy, sr, si, false));

  // Large central outlined glowing star
  ctx.strokeStyle = '#f5d0fe';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#e879f9';
  ctx.shadowBlur = 16;
  drawStar(256, 118, 62, 25, true);
  ctx.shadowBlur = 0;

  const map = getOrCreateCachedTex('concert_backdrop', () => {
    const m = new THREE.CanvasTexture(cMap);
    m.colorSpace = THREE.SRGBColorSpace;
    return m;
  });
  return { map, emissiveMap: map };
}

export function createConcertVenue(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.72,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x623f26,
    roughness: 0.84,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.78,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b29,
    roughness: 0.45,
    metalness: 0.55,
  });
  const stageSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x22153c,
    roughness: 0.82,
  });
  const purpleDrapeMat = new THREE.MeshStandardMaterial({
    color: 0x6d28d9,
    roughness: 0.68,
  });
  const purpleBannerMat = new THREE.MeshStandardMaterial({
    color: 0x7c3aed,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const pinkStarMat = new THREE.MeshStandardMaterial({
    color: 0xfbcfe8,
    emissive: 0xf472b6,
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });
  const speakerCabMat = new THREE.MeshStandardMaterial({
    color: 0x24202b,
    roughness: 0.68,
    metalness: 0.18,
  });
  const wooferMat = new THREE.MeshStandardMaterial({
    color: 0x131118,
    roughness: 0.52,
    metalness: 0.22,
  });
  const drumRedMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    roughness: 0.32,
    metalness: 0.28,
  });
  const drumHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfef2f2,
    roughness: 0.6,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.88,
  });

  // 1. Curved-Front Wooden Stage Deck + Dark Purple Stage Skirt (deck top strictly at y = 0.62)
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-5.5, -3.1);
  deckShape.lineTo(5.5, -3.1);
  deckShape.lineTo(5.5, 2.75);
  deckShape.quadraticCurveTo(0, 3.45, -5.5, 2.75);
  deckShape.closePath();

  const plankGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.12, bevelEnabled: false });
  plankGeo.rotateX(Math.PI / 2);
  const pPos = plankGeo.attributes.position;
  const pUv = plankGeo.attributes.uv;
  for (let i = 0; i < pUv.count; i++) {
    pUv.setXY(i, (pPos.getX(i) + 5.5) * 0.35, (pPos.getZ(i) + 3.1) * 0.35);
  }
  pUv.needsUpdate = true;
  const deckTop = new THREE.Mesh(plankGeo, woodMat);
  deckTop.position.set(0, 0.62, 0);
  deckTop.castShadow = true;
  deckTop.receiveShadow = true;
  group.add(deckTop);

  const skirtGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.50, bevelEnabled: false });
  skirtGeo.rotateX(Math.PI / 2);
  const skirtMesh = new THREE.Mesh(skirtGeo, stageSkirtMat);
  skirtMesh.position.set(0, 0.50, 0);
  skirtMesh.scale.set(0.985, 1, 0.98);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // Draped purple swag curtains & pink stars along left & right stage front wings
  const starGeoSm = createFivePointStarGeometry(0.18, 0.075, 0.05);
  [-1, 1].forEach((side) => {
    const xStart = side * 1.65;
    const xEnd = side * 4.75;
    const xMid = (xStart + xEnd) * 0.5;
    const swagCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xStart, 0.46, 2.98),
      new THREE.Vector3(xMid, 0.14, 3.04),
      new THREE.Vector3(xEnd, 0.46, 2.86),
    ]);
    const swag = new THREE.Mesh(new THREE.TubeGeometry(swagCurve, 16, 0.11, 8, false), purpleDrapeMat);
    swag.castShadow = true;
    group.add(swag);

    const endStar = new THREE.Mesh(starGeoSm, pinkStarMat);
    endStar.position.set(xEnd, 0.44, 2.90);
    group.add(endStar);
  });

  // 2. Central 4-Step Front Wooden Stairs (width = 2.8m)
  for (let s = 0; s < 4; s++) {
    const treadY = 0.11 + s * 0.13;
    const treadZ = 4.02 - s * 0.32;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.12, 0.36), woodMat);
    tread.position.set(0, treadY, treadZ);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);
  }
  [-1.40, 1.40].forEach((sx) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.54, 1.38), darkWoodMat);
    cheek.position.set(sx, 0.27, 3.55);
    cheek.castShadow = true;
    group.add(cheek);
  });

  // 3. Silver Crowd-Control Barriers flanking the front stairs
  [-4.15, 4.15].forEach((bx) => {
    const barrier = new THREE.Group();
    barrier.position.set(bx, 0, 3.85);
    const barW = 2.05;
    const barH = 0.88;
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, barW - 0.18, 10), trussMat);
    topRail.rotation.z = Math.PI / 2;
    topRail.position.y = barH;
    const botRail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, barW - 0.14, 10), trussMat);
    botRail.rotation.z = Math.PI / 2;
    botRail.position.y = 0.22;
    barrier.add(topRail, botRail);

    [-barW * 0.46, barW * 0.46].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, barH, 10), trussMat);
      leg.position.set(px, barH * 0.5, 0);
      leg.castShadow = true;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.52), trussMat);
      foot.position.set(px, 0.025, 0);
      barrier.add(leg, foot);
    });
    for (let v = -3; v <= 3; v++) {
      const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.66, 6), trussMat);
      picket.position.set(v * 0.24, 0.55, 0);
      barrier.add(picket);
    }
    group.add(barrier);
  });

  // 4. Silver Metal Box-Truss Towers & Overhead Truss Bridge (open lattice frame)
  const buildBoxTrussSegment = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    size: number,
    bays: number,
  ) => {
    const segGroup = new THREE.Group();
    const dir = p2.clone().sub(p1);
    const len = dir.length();
    segGroup.position.copy(p1).add(p2).multiplyScalar(0.5);
    segGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

    const h = size * 0.5;
    [
      [-h, -h],
      [h, -h],
      [-h, h],
      [h, h],
    ].forEach(([cx, cz]) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 6), trussMat);
      rail.position.set(cx, 0, cz);
      rail.castShadow = true;
      segGroup.add(rail);
    });

    const bayLen = len / bays;
    const diagLen = Math.hypot(size, bayLen);
    const diagAngle = Math.atan2(size, bayLen);
    for (let b = 0; b <= bays; b++) {
      const by = -len * 0.5 + b * bayLen;
      [
        [0, h, 0],
        [0, -h, 0],
        [h, 0, Math.PI / 2],
        [-h, 0, Math.PI / 2],
      ].forEach(([rx, rz, rot]) => {
        const ringBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, size, 6), trussMat);
        ringBar.position.set(rx, by, rz);
        ringBar.rotation.z = Math.PI / 2;
        if (rot !== 0) ringBar.rotation.y = rot;
        segGroup.add(ringBar);
      });

      if (b < bays) {
        const midY = by + bayLen * 0.5;
        const flip = b % 2 === 0 ? 1 : -1;
        const fDiag = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, diagLen, 5), trussMat);
        fDiag.position.set(0, midY, h);
        fDiag.rotation.z = flip * diagAngle;
        const bDiag = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, diagLen, 5), trussMat);
        bDiag.position.set(0, midY, -h);
        bDiag.rotation.z = -flip * diagAngle;
        segGroup.add(fDiag, bDiag);
      }
    }
    return segGroup;
  };

  [-4.45, 4.45].forEach((tx) => {
    group.add(
      buildBoxTrussSegment(
        new THREE.Vector3(tx, 0.62, 0.15),
        new THREE.Vector3(tx, 5.15, 0.15),
        0.48,
        8,
      ),
    );
    // Rear truss column supporting backdrop frame
    group.add(
      buildBoxTrussSegment(
        new THREE.Vector3(tx, 0.62, -2.25),
        new THREE.Vector3(tx, 4.85, -2.25),
        0.34,
        7,
      ),
    );
  });
  group.add(
    buildBoxTrussSegment(
      new THREE.Vector3(-4.68, 4.78, 0.15),
      new THREE.Vector3(4.68, 4.78, 0.15),
      0.48,
      14,
    ),
  );

  // 5. Twin Hanging Purple Star Banners on outer Truss Towers
  const starGeoLg = createFivePointStarGeometry(0.28, 0.12, 0.04);
  [-1, 1].forEach((side) => {
    const bx = side * 5.18;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), trussMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bx, 4.22, 0.25);
    group.add(rod);

    const bShape = new THREE.Shape();
    bShape.moveTo(-0.42, 0.92);
    bShape.lineTo(0.42, 0.92);
    bShape.lineTo(0.42, -0.92);
    bShape.lineTo(0, -0.62);
    bShape.lineTo(-0.42, -0.92);
    bShape.closePath();
    const bannerGeo = new THREE.ShapeGeometry(bShape);
    const banner = new THREE.Mesh(bannerGeo, purpleBannerMat);
    banner.position.set(bx, 3.26, 0.26);
    banner.castShadow = true;
    group.add(banner);

    const bStarF = new THREE.Mesh(starGeoLg, pinkStarMat);
    bStarF.position.set(bx, 3.36, 0.29);
    const bStarB = new THREE.Mesh(starGeoLg, pinkStarMat);
    bStarB.position.set(bx, 3.36, 0.23);
    group.add(bStarF, bStarB);
  });

  // 6. Dark Purple Starry Stage Backdrop Curtain (matching big outlined center star)
  const backdropTex = createConcertBackdropTextures();
  const backdropMat = new THREE.MeshStandardMaterial({
    map: backdropTex.map,
    emissiveMap: backdropTex.emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.72,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const backdropCurtain = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.85), backdropMat);
  backdropCurtain.position.set(0, 2.58, -2.18);
  backdropCurtain.receiveShadow = true;
  group.add(backdropCurtain);

  // 7. Four Overhead Spotlights with Violet & Pink Volumetric Light Cones
  const spotSpecs: [number, number, number][] = [
    [-2.55, 0x8b5cf6, -0.22],
    [-0.85, 0xec4899, -0.06],
    [0.85, 0x8b5cf6, 0.06],
    [2.55, 0xec4899, 0.22],
  ];
  spotSpecs.forEach(([sx, colorHex, tiltZ]) => {
    const canRig = new THREE.Group();
    canRig.position.set(sx, 4.44, 0.24);
    canRig.rotation.set(0.32, 0, tiltZ);

    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.34, 12), darkMetalMat);
    const lensMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.y = -0.172;

    const beamGeo = new THREE.CylinderGeometry(0.15, 1.32, 3.85, 18, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = -2.08;

    canRig.add(canBody, lens, beam);
    group.add(canRig);
  });

  // 8. Twin Dual-Woofer Speaker Stacks + Two Front Angled Monitor Wedges
  [-3.70, 3.70].forEach((sx) => {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.22, 0.92), speakerCabMat);
    cab.position.set(sx, 1.73, 0.55);
    cab.castShadow = true;
    cab.receiveShadow = true;
    group.add(cab);

    [
      [2.32, 0.30],
      [1.36, 0.40],
    ].forEach(([wy, wr]) => {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(wr, 0.045, 10, 22), trussMat);
      bezel.position.set(sx, wy, 1.02);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(wr * 0.9, wr * 0.5, 0.08, 20), wooferMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, wy, 0.99);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(wr * 0.26, 12, 8), speakerCabMat);
      dome.scale.z = 0.45;
      dome.position.set(sx, wy, 1.02);
      group.add(bezel, cone, dome);
    });
  });

  [-2.05, 2.05].forEach((mx) => {
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.52), speakerCabMat);
    wedge.position.set(mx, 0.78, 2.18);
    wedge.rotation.set(-0.42, mx < 0 ? 0.22 : -0.22, 0);
    wedge.castShadow = true;
    group.add(wedge);
  });

  // 9. Center Stage Microphone Stand + Red Drum Kit
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.04, 14), darkMetalMat);
  micBase.position.set(0, 0.64, 2.05);
  const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.38, 8), trussMat);
  micPole.position.set(0, 1.33, 2.05);
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), darkMetalMat);
  micHead.position.set(0, 2.04, 2.05);
  group.add(micBase, micPole, micHead);

  // Red Drum Kit at center back (x = 0, z = -0.35)
  const drumKit = new THREE.Group();
  drumKit.position.set(0, 0.62, -0.35);

  const bassDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.52, 20), drumRedMat);
  bassDrum.rotation.x = Math.PI / 2;
  bassDrum.position.set(0, 0.48, 0);
  bassDrum.castShadow = true;
  const bassFront = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), drumHeadMat);
  bassFront.position.set(0, 0.48, 0.265);
  const bassRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 8, 22), trussMat);
  bassRim.position.set(0, 0.48, 0.26);
  drumKit.add(bassDrum, bassFront, bassRim);

  // Two rack toms above bass drum
  [-0.24, 0.24].forEach((tx) => {
    const tom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.24, 14), drumRedMat);
    tom.position.set(tx, 1.02, 0.02);
    tom.rotation.x = 0.28;
    tom.castShadow = true;
    const tHead = new THREE.Mesh(new THREE.CircleGeometry(0.175, 14), drumHeadMat);
    tHead.rotation.x = -Math.PI / 2 + 0.28;
    tHead.position.set(tx, 1.13, 0.055);
    drumKit.add(tom, tHead);
  });

  // Floor tom (stage left) & snare (stage right)
  const floorTom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.46, 14), drumRedMat);
  floorTom.position.set(-0.68, 0.42, 0.10);
  floorTom.castShadow = true;
  const floorHead = new THREE.Mesh(new THREE.CircleGeometry(0.23, 14), drumHeadMat);
  floorHead.rotation.x = -Math.PI / 2;
  floorHead.position.set(-0.68, 0.655, 0.10);
  const snare = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14), drumRedMat);
  snare.position.set(0.66, 0.64, 0.22);
  const snareHead = new THREE.Mesh(new THREE.CircleGeometry(0.185, 14), drumHeadMat);
  snareHead.rotation.x = -Math.PI / 2;
  snareHead.position.set(0.66, 0.715, 0.22);
  const snareStand = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.58, 6), trussMat);
  snareStand.position.set(0.66, 0.29, 0.22);
  drumKit.add(floorTom, floorHead, snare, snareHead, snareStand);

  // Brass cymbals on silver stands
  [
    [-0.98, 1.34, 0.12, 0.30, 0.18],
    [0.98, 1.38, 0.08, 0.32, -0.18],
    [0.86, 1.06, 0.36, 0.22, -0.05],
  ].forEach(([cx, cy, cz, cr, tilt]) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, cy, 6), trussMat);
    stand.position.set(cx, cy * 0.5, cz);
    const cymbal = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.04, 0.015, 16), brassMat);
    cymbal.position.set(cx, cy, cz);
    cymbal.rotation.z = tilt;
    cymbal.rotation.x = 0.14;
    drumKit.add(stand, cymbal);
  });
  group.add(drumKit);

  // 10. Three Audience Wooden Bench Rows facing the stage (generous center aisle & row spacing)
  [4.9, 6.8, 8.7].forEach((bz) => {
    [-2.85, 2.85].forEach((bx) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, 0.56), woodMat);
      bench.position.set(bx, 0.42, bz);
      bench.castShadow = true;
      bench.receiveShadow = true;
      group.add(bench);

      [-1.2, 1.2].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.46), darkWoodMat);
        leg.position.set(bx + lx, 0.21, bz);
        group.add(leg);
      });
    });
  });

  return group;
}

export function createSwimBuoy(): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  const floatRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.34, 12), baseMat);
  floatRing.position.y = 0.08;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.16, 12), stripeMat);
  collar.position.y = 0.32;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, 0.45, 8), baseMat);
  mast.position.y = 0.58;
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), beaconMat);
  light.position.y = 0.84;

  group.add(floatRing, collar, mast, light);
  return group;
}

export function createSeashellModel(tintHex = 0xfecdd3): THREE.Group {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.30,
    metalness: 0.15,
    emissive: tintHex,
    emissiveIntensity: 0.14,
  });
  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xfff8eb,
    roughness: 0.22,
    metalness: 0.25,
  });

  // Fluted scallop fan ribs (bottom-center grounded)
  const fanGroup = new THREE.Group();
  fanGroup.position.y = 0.10;
  fanGroup.rotation.x = -0.35;
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.21;
    const ribLen = 0.30 - Math.abs(i) * 0.02;
    const rib = new THREE.Mesh(
      new THREE.ConeGeometry(0.052, ribLen, 7),
      i % 2 === 0 ? shellMat : pearlMat,
    );
    rib.rotation.z = -angle;
    rib.position.set(Math.sin(angle) * ribLen * 0.45, Math.cos(angle) * ribLen * 0.45, 0);
    rib.scale.set(1.0, 1.0, 0.48);
    rib.castShadow = true;
    fanGroup.add(rib);
  }
  const hinge = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), pearlMat);
  hinge.scale.set(1.3, 0.85, 0.75);
  fanGroup.add(hinge);

  group.add(fanGroup);
  return group;
}

export interface SeagullRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  leftOuterWing: THREE.Group;
  rightWingPivot: THREE.Group;
  rightOuterWing: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  baseMode: 'fly' | 'walk';
  mode: 'fly' | 'walk' | 'flee' | 'land';
  centerX: number;
  centerZ: number;
  orbitRx: number;
  orbitRz: number;
  baseY: number;
  speed: number;
  phase: number;
  walkTargetX: number;
  walkTargetZ: number;
  peckTimer: number;
  fleeTimer: number;
  startlePause: number;
  vx: number;
  vz: number;
  collider?: CylinderCollider;
}

export function createSeagullModel(): {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  leftOuterWing: THREE.Group;
  rightWingPivot: THREE.Group;
  rightOuterWing: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
} {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const blackTipMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  // Sculpted Gull Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 9), whiteMat);
  torso.scale.set(0.84, 0.74, 1.72);
  torso.position.set(0, 0.21, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Articulated Head + Neck + Beak + Red Tip
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.25, 0.16);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), whiteMat);
  head.position.set(0, 0.05, 0.05);
  head.castShadow = true;
  headGroup.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.135, 6), beakMat);
  beak.rotation.x = Math.PI * 0.52;
  beak.position.set(0, 0.04, 0.16);
  headGroup.add(beak);

  [-0.046, 0.046].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), eyeMat);
    eye.position.set(ex, 0.068, 0.105);
    headGroup.add(eye);
  });
  bodyGroup.add(headGroup);

  // Fan Tail
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.22), whiteMat);
  tail.position.set(0, 0.22, -0.27);
  tail.rotation.x = 0.14;
  bodyGroup.add(tail);

  // Articulated Orange Legs & Webbed Feet
  const makeLeg = (lx: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.145, 0.01);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.145, 6), beakMat);
    shin.position.set(0, -0.072, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.072), beakMat);
    foot.position.set(0, -0.14, 0.022);
    legPivot.add(shin, foot);
    root.add(legPivot);
    return legPivot;
  };
  const leftLegPivot = makeLeg(-0.045);
  const rightLegPivot = makeLeg(0.045);

  // Articulated 2-Segment Gull Wings (Inner shoulder + Elbow Outer Primary Tip)
  const makeWing = (side: -1 | 1): { pivot: THREE.Group; outer: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.095, 0.245, 0.04);

    const innerWing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.026, 0.17), slateMat);
    innerWing.position.set(side * 0.14, 0.015, -0.01);
    innerWing.rotation.y = side * -0.16;
    innerWing.rotation.z = side * 0.14;
    innerWing.castShadow = true;
    pivot.add(innerWing);

    const outer = new THREE.Group();
    outer.position.set(side * 0.27, 0.032, 0.01);

    const midFeather = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.14), slateMat);
    midFeather.position.set(side * 0.08, 0, -0.025);
    midFeather.rotation.y = side * 0.16;
    midFeather.castShadow = true;

    const blackTip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.105), blackTipMat);
    blackTip.position.set(side * 0.22, -0.01, -0.055);
    blackTip.rotation.y = side * 0.24;
    blackTip.castShadow = true;

    outer.add(midFeather, blackTip);
    pivot.add(outer);
    bodyGroup.add(pivot);
    return { pivot, outer };
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  return {
    root,
    bodyGroup,
    headGroup,
    leftWingPivot: leftWing.pivot,
    leftOuterWing: leftWing.outer,
    rightWingPivot: rightWing.pivot,
    rightOuterWing: rightWing.outer,
    leftLegPivot,
    rightLegPivot,
  };
}

export function createWoodenBucket(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x9a6b3e,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.7,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 12), woodMat);
  body.position.y = 0.21;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  [0.10, 0.34].forEach((hy, idx) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.205 + idx * 0.025, 0.014, 6, 14), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    group.add(hoop);
  });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 14), ironMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.42;
  group.add(rim);

  return group;
}

export function createWoodenCrate(textures: ProceduralTextureSet, size = 0.64): THREE.Group {
  const group = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    color: 0xa67442,
    roughness: 0.86,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x6b4423,
    roughness: 0.88,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), crateMat);
  box.position.y = size * 0.5;
  box.castShadow = true;
  box.receiveShadow = true;
  group.add(box);

  const band = new THREE.Mesh(new THREE.BoxGeometry(size + 0.03, size * 0.14, size + 0.03), trimMat);
  band.position.y = size * 0.5;
  group.add(band);

  return group;
}

export function createCaptainMikeModel(): CaptainMikeRig {
  const root = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.44;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.27;
  pelvisGroup.add(bodyGroup);

  const yellowSkinMat = new THREE.MeshStandardMaterial({ color: 0xf6bd38, roughness: 0.56 });
  const hairGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.60 });
  const hairHighlightMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 });
  const leatherCoatMat = new THREE.MeshStandardMaterial({ color: 0x221b18, roughness: 0.68, metalness: 0.08 });
  const darkBootMat = new THREE.MeshStandardMaterial({ color: 0x3b261b, roughness: 0.62, metalness: 0.06 });
  const cravatMat = new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.72 });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.58,
    side: THREE.DoubleSide,
  });
  const crimsonFeatherMat = new THREE.MeshStandardMaterial({
    color: 0xc81e1e,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const darkPantsMat = new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.76 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.26,
    metalness: 0.78,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.65 });
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.52,
    roughness: 0.16,
    side: THREE.DoubleSide,
  });

  // Striped Torso Vest underneath Dark Leather Gold-Trimmed Pirate Coat
  const innerChest = createContouredLimbMesh(
    [
      [0.162, -0.13],
      [0.150, 0.05],
      [0.136, 0.21],
      [0.092, 0.255],
    ],
    yellowSkinMat,
    20,
    1.03,
    0.84,
  );
  bodyGroup.add(innerChest);
  const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.160, 0.056, 20), blackMat);
  chestStripe.scale.set(1.04, 1.0, 0.85);
  chestStripe.position.y = -0.02;
  bodyGroup.add(chestStripe);

  // Open Dark Leather Pirate Captain Coat + Gold Trim Lapels & Coat Tails
  const coatBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.166, 0.205, 0.42, 22, 1, false, Math.PI * 0.40, Math.PI * 1.20),
    leatherCoatMat,
  );
  coatBack.position.y = 0.03;
  coatBack.castShadow = true;
  bodyGroup.add(coatBack);

  [-1, 1].forEach((side) => {
    const lapel = createSmoothRoundedBoxMesh(0.105, 0.36, 0.072, 0.020, leatherCoatMat, 3);
    lapel.position.set(side * 0.105, 0.04, 0.105);
    lapel.rotation.y = side * -0.26;
    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.34, 0.022), goldTrimMat);
    goldEdge.position.set(side * 0.058, 0.04, 0.140);
    goldEdge.rotation.z = side * -0.08;
    bodyGroup.add(lapel, goldEdge);

    // Brass coat buttons down front lapels
    [0.14, 0.05, -0.04].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), goldTrimMat);
      btn.position.set(side * 0.082, by, 0.148);
      bodyGroup.add(btn);
    });
  });

  // White Ruffled Cravat / Jabot at Throat + Crimson Collar
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.12), crimsonMat);
  collarL.position.set(-0.08, 0.22, -0.02);
  collarL.rotation.z = 0.38;
  const collarR = collarL.clone();
  collarR.position.x = 0.08;
  collarR.rotation.z = -0.38;
  bodyGroup.add(collarL, collarR);

  const cravatGroup = new THREE.Group();
  cravatGroup.position.set(0, 0.16, 0.138);
  [-0.022, 0, 0.022].forEach((cx, fIdx) => {
    const frill = createSmoothRoundedBoxMesh(0.036, 0.105 - Math.abs(cx) * 0.6, 0.034, 0.012, cravatMat, 2);
    frill.position.set(cx, -0.025, 0.008 - fIdx * 0.002);
    frill.rotation.z = -cx * 3.8;
    cravatGroup.add(frill);
  });
  bodyGroup.add(cravatGroup);

  // Flowing Crimson Gold-Trimmed Pirate Cape draping down the back
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 0.21, -0.06);
  const capeGeo = new THREE.CylinderGeometry(0.18, 0.34, 0.66, 20, 4, true, Math.PI * 0.60, Math.PI * 0.80);
  const capePos = capeGeo.attributes.position;
  for (let i = 0; i < capePos.count; i++) {
    const px = capePos.getX(i);
    const py = capePos.getY(i);
    const pz = capePos.getZ(i);
    const t = THREE.MathUtils.clamp((0.33 - py) / 0.66, 0, 1);
    const ripple = Math.sin(px * 18) * 0.024 * t;
    capePos.setXYZ(i, px * (1 + t * 0.25), py, pz - t * 0.16 + ripple);
  }
  capeGeo.computeVertexNormals();
  const capeMesh = new THREE.Mesh(capeGeo, crimsonMat);
  capeMesh.position.y = -0.32;
  capeMesh.castShadow = true;
  capeGroup.add(capeMesh);

  const capeTrimGeo = new THREE.TorusGeometry(0.35, 0.015, 6, 20, Math.PI * 0.80);
  const capeTrim = new THREE.Mesh(capeTrimGeo, goldTrimMat);
  capeTrim.rotation.x = Math.PI / 2;
  capeTrim.rotation.z = Math.PI * 0.10;
  capeTrim.position.set(0, -0.64, -0.16);
  capeGroup.add(capeTrim);
  bodyGroup.add(capeGroup);

  // Heavy Leather Waist Belt + Chunky Brass Buckle + Gold-Trimmed Coat Hem
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.028, 10, 24), darkBootMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.03, 0.86, 1.0);
  belt.position.y = -0.165;
  bodyGroup.add(belt);

  const buckle = createSmoothRoundedBoxMesh(0.078, 0.060, 0.030, 0.010, goldTrimMat, 2);
  buckle.position.set(0, -0.165, 0.172);
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.034), darkBootMat);
  buckleInner.position.set(0, -0.165, 0.172);
  bodyGroup.add(buckle, buckleInner);

  const neck = createContouredLimbMesh(
    [
      [0.054, -0.045],
      [0.045, 0.0],
      [0.041, 0.045],
    ],
    yellowSkinMat,
    16,
  );
  neck.position.y = 0.268;
  bodyGroup.add(neck);

  // Striped Yellow & Black Bee Abdomen Tail
  const abdomenGroup = new THREE.Group();
  abdomenGroup.position.set(0, -0.16, -0.18);
  abdomenGroup.rotation.x = 0.32;
  const abdY1 = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), hairGoldMat);
  abdY1.scale.set(0.95, 0.86, 1.15);
  const abdB1 = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.030, 8, 18), blackMat);
  abdB1.position.z = -0.02;
  const abdB2 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 16), blackMat);
  abdB2.position.z = -0.09;
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.072, 10), blackMat);
  stinger.rotation.x = -Math.PI / 2;
  stinger.position.z = -0.16;
  abdomenGroup.add(abdY1, abdB1, abdB2, stinger);
  bodyGroup.add(abdomenGroup);

  // Translucent Bee Wings Positioned Cleanly Behind Crimson Cape
  const makeWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.10, 0.18, -0.22);
    const upperW = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), wingMat);
    upperW.scale.set(1.55, 0.72, 0.12);
    upperW.position.set(side * 0.15, 0.06, -0.02);
    upperW.rotation.z = side * 0.25;
    const lowerW = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), wingMat);
    lowerW.scale.set(1.35, 0.62, 0.10);
    lowerW.position.set(side * 0.11, -0.06, -0.02);
    lowerW.rotation.z = side * -0.18;
    pivot.add(upperW, lowerW);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftWingPivot = makeWing(-1);
  const rightWingPivot = makeWing(1);

  // Sculpted Head + Golden Tufts + Pirate Tricorn Hat with Gold Helm Wheel Medallion & Crimson Feather + Antennae
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.46;
  bodyGroup.add(headGroup);

  const head = createSculptedHeadMesh(0.172, yellowSkinMat, 0.85);
  head.scale.set(1.05, 0.98, 0.97);
  headGroup.add(head);

  attachAnimeFacePatch(headGroup, 0.172, 1.05, 0.98, 0.97, 'mike', 0.85);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.178, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hairGoldMat,
  );
  hairCap.rotation.x = -0.44;
  headGroup.add(hairCap);

  const mikeLocks: [number, number, number, number, number, number, number, number, number][] = [
    [-0.168, 0.062, -0.018, 0.08, 0.72, 0.042, 0.145, 0.0, -0.032],
    [-0.166, 0.005, -0.028, 0.18, 0.98, 0.038, 0.13, 0.0, -0.026],
    [0.168, 0.062, -0.018, 0.08, -0.72, 0.042, 0.145, 0.0, 0.032],
    [0.166, 0.005, -0.028, 0.18, -0.98, 0.038, 0.13, 0.0, 0.026],
    [-0.088, 0.055, -0.155, -0.45, 0.35, 0.040, 0.13, -0.024, -0.015],
    [0.088, 0.055, -0.155, -0.45, -0.35, 0.040, 0.13, -0.024, 0.015],
  ];
  mikeLocks.forEach(([sx, sy, sz, rx, rz, rad, len, bz, bx], idx) => {
    const lock = createCurvedHairStrandMesh(
      rad,
      0.004,
      len,
      bz,
      bx,
      idx % 2 === 0 ? hairGoldMat : hairHighlightMat,
      0.62,
    );
    lock.position.set(sx, sy, sz);
    lock.rotation.set(rx, 0, rz);
    headGroup.add(lock);
  });

  // Grand Tricorn Pirate Hat with Gold Piping, Ship-Wheel Crest, Crimson Plume & Bee Antennae
  const tricornGroup = new THREE.Group();
  tricornGroup.position.set(0, 0.138, -0.015);
  tricornGroup.rotation.x = -0.14;

  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.195, 0.125, 18), leatherCoatMat);
  hatCrown.position.y = 0.042;
  hatCrown.castShadow = true;
  tricornGroup.add(hatCrown);

  // Sculpted 3-corner folded tricorn brim using cylinder + pinched brim flaps
  for (let b = 0; b < 3; b++) {
    const ang = b * ((Math.PI * 2) / 3) + Math.PI / 6;
    const flapGroup = new THREE.Group();
    flapGroup.rotation.y = ang;
    const brimWall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.295, 0.255, 0.115, 12, 1, false, -Math.PI * 0.29, Math.PI * 0.58),
      leatherCoatMat,
    );
    brimWall.position.set(0, 0.036, 0.02);
    brimWall.castShadow = true;
    const brimGold = new THREE.Mesh(
      new THREE.TorusGeometry(0.292, 0.010, 6, 12, Math.PI * 0.58),
      goldTrimMat,
    );
    brimGold.rotation.x = Math.PI / 2;
    brimGold.rotation.z = Math.PI * 0.21;
    brimGold.position.set(0, 0.094, 0.02);
    flapGroup.add(brimWall, brimGold);
    tricornGroup.add(flapGroup);
  }

  // Front Gold Ship-Wheel Crest Medallion mounted on front-left fold
  const wheelCrest = new THREE.Group();
  wheelCrest.position.set(-0.075, 0.078, 0.245);
  wheelCrest.rotation.y = -0.22;
  const wcRim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 8, 16), goldTrimMat);
  const wcHub = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), goldTrimMat);
  wheelCrest.add(wcRim, wcHub);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 6), goldTrimMat);
    spoke.rotation.z = (s * Math.PI) / 4;
    wheelCrest.add(spoke);
  }
  tricornGroup.add(wheelCrest);

  // Sweeping Dramatic Crimson Feather Plume tucked behind the crest
  const plumeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, 0.08, 0.19),
    new THREE.Vector3(-0.12, 0.21, 0.08),
    new THREE.Vector3(-0.18, 0.25, -0.10),
    new THREE.Vector3(-0.24, 0.19, -0.25),
  ]);
  const plumeGeo = new THREE.TubeGeometry(plumeCurve, 14, 0.036, 7, false);
  plumeGeo.scale(0.65, 1.25, 1.0);
  const plume = new THREE.Mesh(plumeGeo, crimsonFeatherMat);
  plume.castShadow = true;
  tricornGroup.add(plume);

  // Curved Bee Antennae rising gracefully above hat
  ([-1, 1] as const).forEach((side) => {
    const antPivot = new THREE.Group();
    antPivot.position.set(side * 0.085, 0.115, 0.06);
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.125, 4, 8), darkBootMat);
    stem.position.set(side * 0.045, 0.058, 0);
    stem.rotation.z = side * -0.58;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 10), goldTrimMat);
    tip.position.set(side * 0.102, 0.112, 0);
    antPivot.add(stem, tip);
    tricornGroup.add(antPivot);
  });
  headGroup.add(tricornGroup);

  // Dark Leather Gold-Trimmed Sleeves & Cuffs + Dark Leather Gloves
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.202, 0.20, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), leatherCoatMat);
    shoulder.add(shoulderCap);

    const upperArm = createContouredLimbMesh(
      [
        [0.048, -0.175],
        [0.052, -0.09],
        [0.048, 0.0],
      ],
      leatherCoatMat,
      14,
    );
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.y = -0.175;
    const lowerArm = createContouredLimbMesh(
      [
        [0.058, -0.135],
        [0.052, -0.065],
        [0.046, 0.0],
      ],
      leatherCoatMat,
      14,
    );
    forearm.add(lowerArm);

    const cuffLeather = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.062, 14), darkBootMat);
    cuffLeather.position.y = -0.135;
    const cuffGold = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.009, 8, 16), goldTrimMat);
    cuffGold.rotation.x = Math.PI / 2;
    cuffGold.position.y = -0.108;
    forearm.add(cuffLeather, cuffGold);

    const hand = createSculptedHand(darkBootMat, 0.96);
    hand.position.y = -0.186;
    forearm.add(hand);

    shoulder.add(forearm);
    bodyGroup.add(shoulder);
    return { shoulder, forearm };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Dark Trousers & Brass-Buckled Leather Pirate Boots
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.098, 0, 0);

    const thigh = createContouredLimbMesh(
      [
        [0.092, -0.18],
        [0.098, -0.09],
        [0.088, 0.0],
      ],
      darkPantsMat,
      16,
      0.96,
      0.94,
    );
    hip.add(thigh);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), darkPantsMat);
    kneeJoint.position.y = -0.175;
    hip.add(kneeJoint);

    const knee = new THREE.Group();
    knee.position.y = -0.175;

    const bootShaft = createContouredLimbMesh(
      [
        [0.108, -0.17],
        [0.102, -0.08],
        [0.096, 0.0],
      ],
      darkBootMat,
      16,
      0.98,
      0.96,
    );
    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.104, 0.065, 14), darkBootMat);
    bootCuff.position.y = -0.032;
    const bootStrap = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.012, 6, 14), darkPantsMat);
    bootStrap.rotation.x = Math.PI / 2;
    bootStrap.position.y = -0.125;
    const bootBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.034, 0.022), goldTrimMat);
    bootBuckle.position.set(0, -0.125, 0.105);
    knee.add(bootShaft, bootCuff, bootStrap, bootBuckle);

    const ankle = new THREE.Group();
    ankle.position.y = -0.17;
    const bootFoot = createSculptedSneaker(darkBootMat, darkPantsMat, goldTrimMat);
    ankle.add(bootFoot);
    knee.add(ankle);

    hip.add(knee);
    pelvisGroup.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Captain Mike Crimson & Gold Umbrella (opens in rain, even during cutscenes!)
  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.position.set(0, -0.186, 0.034);
  umbrellaPivot.rotation.set(1.38, 0, 0.16);
  umbrellaPivot.visible = false;
  const cmWoodMat = new THREE.MeshStandardMaterial({ color: 0x45230e, roughness: 0.62 });
  const cmShaftMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.26, metalness: 0.82 });
  const cmCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.38,
    side: THREE.DoubleSide,
  });
  const cmTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.34,
    side: THREE.DoubleSide,
  });
  const cmHook = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 8, 12, Math.PI), cmWoodMat);
  cmHook.rotation.z = Math.PI;
  cmHook.position.set(0, -0.044, -0.036);
  const cmShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.88, 8), cmShaftMat);
  cmShaft.position.y = 0.44;
  const umbrellaCanopyPivot = new THREE.Group();
  umbrellaCanopyPivot.position.set(0, 0.80, 0);
  const cmDome = new THREE.Mesh(new THREE.ConeGeometry(0.60, 0.23, 10, 1, true), cmCanopyMat);
  cmDome.position.y = 0.06;
  cmDome.castShadow = true;
  const cmRim = new THREE.Mesh(new THREE.TorusGeometry(0.585, 0.016, 6, 10), cmTrimMat);
  cmRim.rotation.x = Math.PI / 2;
  cmRim.position.y = -0.045;
  const cmFinial = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.09, 8), cmShaftMat);
  cmFinial.position.y = 0.21;
  umbrellaCanopyPivot.add(cmDome, cmRim, cmFinial);
  umbrellaPivot.add(cmHook, cmShaft, umbrellaCanopyPivot);
  rightArm.forearm.add(umbrellaPivot);

  // Captain Mike Drink & Snack Props (Coffee, Tea, Lemonade, Sailor Biscuit)
  const coffeeCup = new THREE.Group();
  coffeeCup.position.set(0, -0.186, 0.048);
  coffeeCup.rotation.x = Math.PI * 0.45;
  const cmMugMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24 });
  const cmMugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.040, 0.096, 12), cmMugMat);
  const cmCofFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.012, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b1c0b, roughness: 0.18 }),
  );
  cmCofFill.position.y = 0.042;
  const cmMugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 12), cmMugMat);
  cmMugHandle.position.set(0.048, 0, 0);
  coffeeCup.add(cmMugBody, cmCofFill, cmMugHandle);
  coffeeCup.visible = false;
  rightArm.forearm.add(coffeeCup);

  const teaGlass = new THREE.Group();
  teaGlass.position.set(0, -0.186, 0.048);
  teaGlass.rotation.x = Math.PI * 0.45;
  const cmSaucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.046, 0.013, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 }),
  );
  cmSaucer.position.y = -0.042;
  const cmTeaGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.034, 0.09, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, roughness: 0.08 }),
  );
  const cmTeaLiq = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.028, 0.07, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.18 }),
  );
  cmTeaLiq.position.y = -0.004;
  teaGlass.add(cmSaucer, cmTeaGlass, cmTeaLiq);
  teaGlass.visible = false;
  rightArm.forearm.add(teaGlass);

  const lemonadeGlass = new THREE.Group();
  lemonadeGlass.position.set(0, -0.186, 0.048);
  lemonadeGlass.rotation.x = Math.PI * 0.45;
  const cmLemOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.035, 0.12, 12),
    new THREE.MeshPhysicalMaterial({ color: 0xe0f7fa, transparent: true, opacity: 0.45, roughness: 0.08 }),
  );
  const cmLemLiq = new THREE.Mesh(
    new THREE.CylinderGeometry(0.039, 0.031, 0.09, 10),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.2 }),
  );
  cmLemLiq.position.y = -0.008;
  lemonadeGlass.add(cmLemOuter, cmLemLiq);
  lemonadeGlass.visible = false;
  rightArm.forearm.add(lemonadeGlass);

  const snackProp = new THREE.Group();
  snackProp.position.set(0, -0.186, 0.048);
  snackProp.rotation.x = Math.PI * 0.4;
  const cmBiscuit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.044, 0.028, 10),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 }),
  );
  snackProp.add(cmBiscuit);
  snackProp.visible = false;
  rightArm.forearm.add(snackProp);

  return {
    root,
    pelvisGroup,
    bodyGroup,
    headGroup,
    leftArmPivot: leftArm.shoulder,
    rightArmPivot: rightArm.shoulder,
    leftForearmPivot: leftArm.forearm,
    rightForearmPivot: rightArm.forearm,
    leftLegPivot: leftLeg.hip,
    rightLegPivot: rightLeg.hip,
    leftKneePivot: leftLeg.knee,
    rightKneePivot: rightLeg.knee,
    leftWingPivot,
    rightWingPivot,
    abdomenGroup,
    umbrellaPivot,
    umbrellaCanopyPivot,
    coffeeCup,
    teaGlass,
    lemonadeGlass,
    snackProp,
  };
}

let crimsonCompassFlagTexCache: THREE.CanvasTexture | null = null;
function getCrimsonCompassFlagTexture(): THREE.CanvasTexture {
  if (crimsonCompassFlagTexCache) return crimsonCompassFlagTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#991b1b');
  grad.addColorStop(0.55, '#b91c1c');
  grad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 144);

  // Subtle fabric creases
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(48, 0, 14, 144);
  ctx.fillRect(156, 0, 18, 144);

  // Golden Ship-Wheel / Compass Emblem near hoist side
  const cx = 82;
  const cy = 72;
  ctx.strokeStyle = '#fbbf24';
  ctx.fillStyle = '#fbbf24';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  crimsonCompassFlagTexCache = tex;
  return tex;
}

let compassParchmentSailTexCache: THREE.CanvasTexture | null = null;
function getCompassParchmentSailTexture(): THREE.CanvasTexture {
  if (compassParchmentSailTexCache) return compassParchmentSailTexCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#ead9be');
  bg.addColorStop(0.5, '#dfcaa8');
  bg.addColorStop(1, '#cbb18b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical canvas cloth seams & weathered folds
  ctx.strokeStyle = 'rgba(122, 92, 58, 0.28)';
  ctx.lineWidth = 2;
  for (let sx = 32; sx < 256; sx += 32) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 256);
    ctx.stroke();
  }
  ctx.strokeRect(4, 4, 248, 248);

  // Dark-sepia 8-point Nautical Compass Rose stamped cleanly in sail center
  const cx = 128;
  const cy = 128;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#3b2818';
  ctx.fillStyle = '#3b2818';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const isMajor = i % 2 === 0;
    const rTip = isMajor ? 58 : 40;
    const wBase = isMajor ? 10 : 7;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -rTip);
    ctx.lineTo(wBase, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -rTip);
    ctx.lineTo(-wBase, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = '#ead9be';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b2818';
    ctx.restore();
  }
  ctx.restore();

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  compassParchmentSailTexCache = tex;
  return tex;
}

function createBillowingSquareSailGeo(width: number, height: number, belly = 0.42): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 10, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const curveZ = Math.cos(nx * Math.PI * 0.46) * Math.cos(ny * Math.PI * 0.44) * belly;
    pos.setZ(i, curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createCaptainShip(textures: ProceduralTextureSet): CaptainShipRig {
  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  root.add(hullGroup);

  const oakHullMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    color: 0x734625,
    roughness: 0.72,
  });
  const darkOakMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x4b2a14,
    roughness: 0.78,
  });
  const teakMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x8d572c,
    roughness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad38,
    roughness: 0.28,
    metalness: 0.82,
  });
  const glowWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    roughness: 0.45,
    metalness: 0.68,
  });
  const parchmentSailMat = new THREE.MeshStandardMaterial({
    map: getCompassParchmentSailTexture(),
    roughness: 0.80,
    side: THREE.DoubleSide,
  });
  const plainSailMat = new THREE.MeshStandardMaterial({
    color: 0xe7d6b7,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
  const flagMat = new THREE.MeshStandardMaterial({
    map: getCrimsonCompassFlagTexture(),
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  // 1. Grand Planked Oak Galleon Hull (+Z bow, -Z stern)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 6.55);
  hullShape.quadraticCurveTo(2.15, 3.8, 2.08, -2.6);
  hullShape.quadraticCurveTo(1.94, -5.2, 1.46, -6.05);
  hullShape.lineTo(-1.46, -6.05);
  hullShape.quadraticCurveTo(-1.94, -5.2, -2.08, -2.6);
  hullShape.quadraticCurveTo(-2.15, 3.8, 0, 6.55);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 1.78, 0);

  const hull = new THREE.Mesh(hullGeo, oakHullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  hullGroup.add(hull);

  // Dark oak lower keel band & ornate gilded upper strake rails
  const keelBandGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.22, bevelEnabled: false });
  keelBandGeo.rotateX(Math.PI / 2);
  keelBandGeo.scale(1.08, 1.0, 1.03);
  keelBandGeo.translate(0, 0.38, 0);
  hullGroup.add(new THREE.Mesh(keelBandGeo, darkOakMat));

  const upperGoldGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.13, bevelEnabled: false });
  upperGoldGeo.rotateX(Math.PI / 2);
  upperGoldGeo.scale(1.11, 1.0, 1.04);
  upperGoldGeo.translate(0, 1.92, 0);
  hullGroup.add(new THREE.Mesh(upperGoldGeo, brassMat));

  const gunwaleGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.10, bevelEnabled: false });
  gunwaleGeo.rotateX(Math.PI / 2);
  gunwaleGeo.scale(1.12, 1.0, 1.045);
  gunwaleGeo.translate(0, 2.06, 0);
  hullGroup.add(new THREE.Mesh(gunwaleGeo, darkOakMat));

  // Main Teak Planked Deck inside gunwale border
  const mainDeckGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.08, bevelEnabled: false });
  mainDeckGeo.rotateX(Math.PI / 2);
  mainDeckGeo.scale(0.91, 1.0, 0.94);
  mainDeckGeo.translate(0, 2.13, 0);
  const mainDeck = new THREE.Mesh(mainDeckGeo, teakMat);
  mainDeck.receiveShadow = true;
  hullGroup.add(mainDeck);

  // Midship & Aft Side Guardrail Posts
  [-1.82, 1.82].forEach((rx) => {
    const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 7.6, 8), teakMat);
    sideRail.rotation.x = Math.PI / 2;
    sideRail.position.set(rx, 2.50, -1.4);
    hullGroup.add(sideRail);
    for (let pz = -5.0; pz <= 2.2; pz += 1.44) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 6), brassMat);
      post.position.set(rx, 2.29, pz);
      hullGroup.add(post);
    }
  });

  // 2. Ornate Golden Ship-Wheel Medallion on Both Forward Hull Cheeks + Square Framed Gunports
  ([-1, 1] as const).forEach((side) => {
    const sideWheel = new THREE.Group();
    sideWheel.position.set(side * 1.72, 1.32, 3.45);
    sideWheel.rotation.y = side * (Math.PI / 2 - 0.34);
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 18), brassMat);
    const swInner = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), darkOakMat);
    swInner.rotation.x = Math.PI / 2;
    const swHub = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), brassMat);
    sideWheel.add(swInner, swRim, swHub);
    for (let sp = 0; sp < 4; sp++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.08, 6), brassMat);
      spoke.rotation.z = (sp * Math.PI) / 4;
      sideWheel.add(spoke);
    }
    hullGroup.add(sideWheel);

    // Framed square gunports along both flanks
    [-4.2, -2.9, -1.6, -0.3, 1.0, 2.2].forEach((pz) => {
      const xHalf = pz > 1.5 ? 2.02 : pz > -2.5 ? 2.18 : 2.08;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.42), brassMat);
      frame.position.set(side * xHalf, 1.24, pz);
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.32), darkOakMat);
      port.position.set(side * (xHalf + 0.01), 1.24, pz);
      hullGroup.add(frame, port);
    });
  });

  // 3. Raised Wooden Forecastle, Aft Quarterdeck & Glowing Golden Stern Castle Gallery
  const forecastle = createSmoothRoundedBoxMesh(2.9, 0.65, 2.3, 0.12, oakHullMat, 2);
  forecastle.position.set(0, 2.40, 3.35);
  const foreRail = createSmoothRoundedBoxMesh(3.02, 0.12, 2.42, 0.06, brassMat, 2);
  foreRail.position.set(0, 2.74, 3.35);
  hullGroup.add(forecastle, foreRail);

  const quarterDeck = createSmoothRoundedBoxMesh(3.26, 0.96, 3.6, 0.14, oakHullMat, 2);
  quarterDeck.position.set(0, 2.58, -3.55);
  const quarterTrim = createSmoothRoundedBoxMesh(3.38, 0.12, 3.72, 0.06, brassMat, 2);
  quarterTrim.position.set(0, 3.08, -3.55);
  hullGroup.add(quarterDeck, quarterTrim);

  const poopCabin = createSmoothRoundedBoxMesh(2.74, 0.88, 2.1, 0.12, darkOakMat, 2);
  poopCabin.position.set(0, 3.44, -4.35);
  const sternGlowBand = createSmoothRoundedBoxMesh(2.50, 0.42, 0.16, 0.06, glowWindowMat, 2);
  sternGlowBand.position.set(0, 3.44, -5.40);
  const poopRoof = createSmoothRoundedBoxMesh(2.88, 0.12, 2.25, 0.06, brassMat, 2);
  poopRoof.position.set(0, 3.92, -4.35);
  hullGroup.add(poopCabin, sternGlowBand, poopRoof);

  // Twin Glowing Stern Castle Lanterns
  ([-0.92, 0.92] as const).forEach((lx) => {
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.56, 8), brassMat);
    lPost.position.set(lx, 4.24, -5.28);
    const lGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.30, 6), glowWindowMat);
    lGlow.position.set(lx, 4.56, -5.28);
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 6), brassMat);
    lCap.position.set(lx, 4.78, -5.28);
    hullGroup.add(lPost, lGlow, lCap);
  });

  // 4. Bowsprit Spar + Hanging Glowing Bow Lantern + Golden Figurehead
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 4.2, 10), teakMat);
  bowsprit.position.set(0, 2.95, 7.15);
  bowsprit.rotation.x = Math.PI * 0.39;
  bowsprit.castShadow = true;
  hullGroup.add(bowsprit);

  const figurehead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), brassMat);
  figurehead.scale.set(0.75, 1.35, 1.45);
  figurehead.position.set(0, 2.18, 6.45);
  hullGroup.add(figurehead);

  // Hanging amber lantern beneath bowsprit tip
  const bowLanternRope = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 6), darkIronMat);
  bowLanternRope.position.set(0, 3.35, 8.55);
  const bowLanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6), glowWindowMat);
  bowLanternGlass.position.set(0, 2.94, 8.55);
  const bowLanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.16, 6), brassMat);
  bowLanternCap.position.set(0, 3.16, 8.55);
  hullGroup.add(bowLanternRope, bowLanternGlass, bowLanternCap);

  // Jib triangular bow sail
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(2.4, -0.7);
  jibShape.lineTo(0.3, 2.1);
  jibShape.closePath();
  const jibSail = new THREE.Mesh(new THREE.ShapeGeometry(jibShape), plainSailMat);
  jibSail.rotation.y = Math.PI / 2;
  jibSail.position.set(0, 3.65, 5.2);
  hullGroup.add(jibSail);

  // 5. Three Tall Masts with Crow's Nests, Yardarms, Compass-Rose Parchment Sails & Crimson Flags
  let sailMainMesh!: THREE.Mesh;
  let sailForeMesh!: THREE.Mesh;
  let mainFlagMesh!: THREE.Mesh;

  const mastSpecs: {
    z: number;
    baseY: number;
    height: number;
    upperW: number;
    upperH: number;
    lowerW: number;
    lowerH: number;
    hasCompass: boolean;
    role: 'fore' | 'main' | 'mizzen';
  }[] = [
    { z: 3.1, baseY: 2.6, height: 6.4, upperW: 2.35, upperH: 1.55, lowerW: 2.85, lowerH: 1.85, hasCompass: false, role: 'fore' },
    { z: -0.1, baseY: 2.1, height: 8.2, upperW: 2.95, upperH: 1.95, lowerW: 3.55, lowerH: 2.35, hasCompass: true, role: 'main' },
    { z: -3.6, baseY: 3.0, height: 5.7, upperW: 2.0, upperH: 1.35, lowerW: 2.45, lowerH: 1.65, hasCompass: false, role: 'mizzen' },
  ];

  mastSpecs.forEach((ms) => {
    const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, ms.height, 10), teakMat);
    mastPole.position.set(0, ms.baseY + ms.height * 0.5, ms.z);
    mastPole.castShadow = true;
    hullGroup.add(mastPole);

    const nestY = ms.baseY + ms.height * 0.66;
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.30, 0.24, 12), darkOakMat);
    nest.position.set(0, nestY, ms.z);
    const nestRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 6, 14), brassMat);
    nestRim.rotation.x = Math.PI / 2;
    nestRim.position.set(0, nestY + 0.12, ms.z);
    hullGroup.add(nest, nestRim);

    // Lower square sail & yardarm
    const lowerYardY = ms.baseY + ms.height * 0.52;
    const lowerYard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, ms.lowerW + 0.4, 8), teakMat);
    lowerYard.rotation.z = Math.PI / 2;
    lowerYard.position.set(0, lowerYardY, ms.z);
    const lowerSail = new THREE.Mesh(
      createBillowingSquareSailGeo(ms.lowerW, ms.lowerH, 0.48),
      ms.hasCompass ? parchmentSailMat : plainSailMat,
    );
    lowerSail.position.set(0, lowerYardY - ms.lowerH * 0.48, ms.z + 0.12);
    lowerSail.castShadow = true;
    hullGroup.add(lowerYard, lowerSail);

    // Upper topsail & yardarm
    const upperYardY = ms.baseY + ms.height * 0.84;
    const upperYard = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, ms.upperW + 0.35, 8), teakMat);
    upperYard.rotation.z = Math.PI / 2;
    upperYard.position.set(0, upperYardY, ms.z);
    const upperSail = new THREE.Mesh(
      createBillowingSquareSailGeo(ms.upperW, ms.upperH, 0.38),
      ms.hasCompass ? parchmentSailMat : plainSailMat,
    );
    upperSail.position.set(0, upperYardY - ms.upperH * 0.48, ms.z + 0.10);
    upperSail.castShadow = true;
    hullGroup.add(upperYard, upperSail);

    // Masthead Crimson Compass Pennant Flag
    const topY = ms.baseY + ms.height;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), brassMat);
    orb.position.set(0, topY + 0.08, ms.z);
    const flagW = ms.role === 'main' ? 1.85 : 1.25;
    const flagH = ms.role === 'main' ? 0.92 : 0.62;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(flagW, flagH, 5, 2), flagMat);
    flag.rotation.y = Math.PI / 2;
    flag.position.set(0, topY - flagH * 0.46, ms.z - flagW * 0.52);
    hullGroup.add(orb, flag);

    // Rope shroud stays down to gunwales
    [-1.75, 1.75].forEach((rx) => {
      const stayLen = Math.hypot(rx, nestY - 2.2);
      const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, stayLen, 5), ropeMat);
      stay.position.set(rx * 0.52, (nestY + 2.2) * 0.5, ms.z);
      stay.rotation.z = Math.atan2(rx, nestY - 2.2);
      hullGroup.add(stay);
    });

    if (ms.role === 'main') {
      sailMainMesh = lowerSail;
      mainFlagMesh = flag;
    } else if (ms.role === 'fore') {
      sailForeMesh = lowerSail;
    }
  });

  // 6. Helm Ship Wheel on Aft Quarterdeck + Brass Ship Bell on Forecastle
  const shipWheel = new THREE.Group();
  shipWheel.position.set(0, 3.68, -2.15);
  const wheelStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), teakMat);
  wheelStand.position.y = -0.28;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 8, 16), brassMat);
  shipWheel.add(wheelStand, wheelRim);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.76, 6), brassMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    shipWheel.add(spoke);
  }
  hullGroup.add(shipWheel);

  const shipBell = new THREE.Group();
  shipBell.position.set(-1.15, 2.88, 2.55);
  const bellPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), teakMat);
  bellPost.position.y = -0.32;
  const bellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.24, 12), brassMat);
  bellBody.position.set(0.12, -0.05, 0);
  shipBell.add(bellPost, bellBody);
  hullGroup.add(shipBell);

  // Compact port-side wooden boarding gangplank (extended neatly to Finger Pier 0 in Sailor's Meadow)
  const gangplank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.10, 1.05), teakMat);
  gangplank.position.set(-2.35, 1.68, 1.6);
  gangplank.rotation.z = -0.12;
  gangplank.visible = false;
  hullGroup.add(gangplank);

  const shipLight = new THREE.PointLight(0xffcb77, 1.8, 20, 1.6);
  shipLight.position.set(0, 4.6, 0.8);
  hullGroup.add(shipLight);

  return {
    root,
    hullGroup,
    shipWheel,
    gangplank,
    shipBell,
    sailMain: sailMainMesh,
    sailFore: sailForeMesh,
    flagMesh: mainFlagMesh,
    lanternLights: [shipLight],
  };
}

export interface BeeHorseWagonRig {
  root: THREE.Group;
  horseHeadPivot: THREE.Group;
  flLegPivot: THREE.Group;
  frLegPivot: THREE.Group;
  blLegPivot: THREE.Group;
  brLegPivot: THREE.Group;
  tailPivot: THREE.Group;
  wheels: THREE.Group[];
  driverLeftWing: THREE.Mesh;
  driverRightWing: THREE.Mesh;
  passengerLeftWing: THREE.Mesh;
  passengerRightWing: THREE.Mesh;
  lanternLight?: THREE.PointLight;
}

export function createBeeHorseWagon(
  textures: ProceduralTextureSet,
  variantIdx = 0,
): BeeHorseWagonRig {
  const root = new THREE.Group();

  // Materials matching the illustrated chestnut horse + oak covered wagon + hooded bee travelers
  const chestnutMat = new THREE.MeshStandardMaterial({ color: 0x8f471e, roughness: 0.68 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0xe6bf8a, roughness: 0.78 });
  const blazeMat = new THREE.MeshStandardMaterial({ color: 0xfbf4e8, roughness: 0.65 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.72 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.56 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.28, metalness: 0.82 });
  const oakWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.03,
    color: 0x7c4a24,
    roughness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x563116,
    roughness: 0.82,
  });
  const ironRimMat = new THREE.MeshStandardMaterial({ color: 0x30363f, roughness: 0.45, metalness: 0.72 });
  const canvasMat = new THREE.MeshStandardMaterial({
    color: variantIdx % 2 === 0 ? 0xe5d3b3 : 0xdcd0bd,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const patchMat = new THREE.MeshStandardMaterial({ color: 0xc2a882, roughness: 0.92 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xc9af82, roughness: 0.9 });
  const amberLanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // 1. Sculpted Chestnut Draft Pony (+Z front, centered at z = +1.35)
  const horseGroup = new THREE.Group();
  horseGroup.position.set(0, 0, 1.38);
  root.add(horseGroup);

  const horseTorso = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), chestnutMat);
  horseTorso.scale.set(0.88, 0.88, 1.52);
  horseTorso.position.set(0, 0.86, 0);
  horseTorso.castShadow = true;
  horseGroup.add(horseTorso);

  // Leather breast-collar & surcingle harness with brass bosses
  const chestStrap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 8, 18), leatherMat);
  chestStrap.position.set(0, 0.84, 0.36);
  chestStrap.rotation.x = -0.35;
  chestStrap.scale.set(0.92, 0.96, 1);
  const girthStrap = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.034, 8, 18), leatherMat);
  girthStrap.position.set(0, 0.86, 0.02);
  girthStrap.scale.set(0.94, 0.92, 1);
  const chestBrass = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
  chestBrass.position.set(0, 0.72, 0.56);
  horseGroup.add(chestStrap, girthStrap, chestBrass);

  // Flowing creamy horse tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.95, -0.52);
  const tailGeo = new THREE.ConeGeometry(0.11, 0.62, 10);
  const tailMesh = new THREE.Mesh(tailGeo, maneMat);
  tailMesh.position.set(0, -0.26, -0.10);
  tailMesh.rotation.x = -0.38;
  tailPivot.add(tailMesh);
  horseGroup.add(tailPivot);

  // Articulated Horse Neck & Head with White Blaze, Big Eyes, Bridle & Flowing Mane
  const horseHeadPivot = new THREE.Group();
  horseHeadPivot.position.set(0, 0.98, 0.42);
  horseGroup.add(horseHeadPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.52, 12), chestnutMat);
  neck.position.set(0, 0.18, 0.12);
  neck.rotation.x = 0.52;
  neck.castShadow = true;
  horseHeadPivot.add(neck);

  // Layered creamy mane locks along neck & forelock
  for (let m = 0; m < 4; m++) {
    const t = m / 3;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 8), maneMat);
    tuft.position.set(0.06, 0.36 - t * 0.14, 0.20 - t * 0.14);
    tuft.rotation.set(0.45, 0, -0.42);
    horseHeadPivot.add(tuft);
  }

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), chestnutMat);
  cranium.position.set(0, 0.40, 0.26);
  cranium.scale.set(0.88, 0.96, 1.05);
  cranium.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.26, 12), blazeMat);
  muzzle.position.set(0, 0.28, 0.44);
  muzzle.rotation.x = Math.PI * 0.36;
  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.04), blazeMat);
  blaze.position.set(0, 0.38, 0.45);
  blaze.rotation.x = -0.46;
  horseHeadPivot.add(cranium, muzzle, blaze);

  const horseEyeMat = new THREE.MeshBasicMaterial({ color: 0x18100a });
  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.15, 7), chestnutMat);
    ear.position.set(side * 0.105, 0.58, 0.20);
    ear.rotation.z = side * -0.22;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), horseEyeMat);
    eye.position.set(side * 0.135, 0.42, 0.37);
    const bridleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 6, 14), leatherMat);
    bridleStrap.position.set(0, 0.30, 0.42);
    bridleStrap.rotation.x = 0.9;
    const bitRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 10), brassMat);
    bitRing.rotation.y = Math.PI / 2;
    bitRing.position.set(side * 0.105, 0.25, 0.44);
    horseHeadPivot.add(ear, eye, bridleStrap, bitRing);
  });

  // 4 Articulated Horse Legs with Feathered Fetlocks & Dark Hooves
  const makeHorseLeg = (lx: number, lz: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.72, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.38, 10), chestnutMat);
    upper.position.y = -0.18;
    upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.26, 10), chestnutMat);
    lower.position.y = -0.46;
    const fetlock = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.14, 10), maneMat);
    fetlock.position.y = -0.58;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.09, 10), hoofMat);
    hoof.position.y = -0.675;
    legPivot.add(upper, lower, fetlock, hoof);
    horseGroup.add(legPivot);
    return legPivot;
  };
  const flLegPivot = makeHorseLeg(-0.18, 0.34);
  const frLegPivot = makeHorseLeg(0.18, 0.34);
  const blLegPivot = makeHorseLeg(-0.19, -0.34);
  const brLegPivot = makeHorseLeg(0.19, -0.34);

  // Twin Wooden Harness Shafts & Leather Reins connecting Horse to Driver Hands
  ([-1, 1] as const).forEach((side) => {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.95), darkWoodMat);
    shaft.position.set(side * 0.36, 0.68, 0.78);
    shaft.rotation.x = -0.12;
    const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 1.85, 5), leatherMat);
    rein.position.set(side * 0.12, 1.14, 0.72);
    rein.rotation.x = Math.PI * 0.47;
    root.add(shaft, rein);
  });

  // 2. Oak Planked Covered Wagon Body (centered around z = -1.05)
  const wagonZ = -1.05;
  const wagonBox = new THREE.Group();
  wagonBox.position.set(0, 0, wagonZ);
  root.add(wagonBox);

  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 2.15), darkWoodMat);
  bedFloor.position.set(0, 0.56, 0);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  wagonBox.add(bedFloor);

  ([-1, 1] as const).forEach((side) => {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 2.08), oakWoodMat);
    sideWall.position.set(side * 0.66, 0.86, 0);
    sideWall.castShadow = true;
    wagonBox.add(sideWall);

    [-0.95, -0.32, 0.32, 0.95].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.11), darkWoodMat);
      post.position.set(side * 0.66, 0.89, pz);
      wagonBox.add(post);
    });
  });

  const tailGate = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.46, 0.08), oakWoodMat);
  tailGate.position.set(0, 0.84, -1.02);
  const frontDash = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.50, 0.08), oakWoodMat);
  frontDash.position.set(0, 0.85, 1.02);
  const driverSeat = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.10, 0.36), oakWoodMat);
  driverSeat.position.set(0, 1.04, 0.76);
  const driverBack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.24, 0.07), darkWoodMat);
  driverBack.position.set(0, 1.18, 0.58);
  const passengerBench = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.36), oakWoodMat);
  passengerBench.position.set(0, 0.84, -0.02);
  const passengerBack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.22, 0.07), darkWoodMat);
  passengerBack.position.set(0, 0.96, -0.20);
  wagonBox.add(tailGate, frontDash, driverSeat, driverBack, passengerBench, passengerBack);

  // Flush Arched Stitched Canvas Wagon Canopy + Curved Oak Hoop Ribs seated directly on wagon walls (x = ±0.66, y = 1.12)
  const hoopGeo = new THREE.CylinderGeometry(0.665, 0.665, 1.32, 14, 1, true, -Math.PI * 0.5, Math.PI);
  hoopGeo.rotateZ(Math.PI / 2);
  hoopGeo.rotateY(Math.PI / 2);
  const canopy = new THREE.Mesh(hoopGeo, canvasMat);
  canopy.position.set(0, 1.11, -0.38);
  canopy.castShadow = true;
  wagonBox.add(canopy);

  [-1.02, -0.38, 0.26].forEach((rz) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.655, 0.028, 6, 16, Math.PI), darkWoodMat);
    rib.position.set(0, 1.11, rz);
    wagonBox.add(rib);
  });

  [
    [-0.655, 1.34, -0.58, 0.24, 0.22],
    [0.655, 1.40, -0.22, 0.26, 0.20],
  ].forEach(([px, py, pz, pw, ph]) => {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.028, ph, pw), patchMat);
    patch.position.set(px, py, pz);
    wagonBox.add(patch);
  });

  // Rear Wooden Barrel + Grain Sack + Side Hanging Glowing Amber Lantern
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.52, 12), oakWoodMat);
  barrel.position.set(0.34, 0.88, -0.78);
  barrel.castShadow = true;
  const barrelHoop = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.015, 6, 14), ironRimMat);
  barrelHoop.rotation.x = Math.PI / 2;
  barrelHoop.position.set(0.34, 0.99, -0.78);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), sackMat);
  sack.scale.set(0.95, 1.25, 0.95);
  sack.position.set(-0.32, 0.84, -0.78);
  wagonBox.add(barrel, barrelHoop, sack);

  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.16, 6), amberLanternMat);
  lanternGlass.position.set(-0.76, 1.02, 0.16);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.08, 6), ironRimMat);
  lanternCap.position.set(-0.76, 1.14, 0.16);
  wagonBox.add(lanternGlass, lanternCap);

  // 4 Iron-Rimmed 8-Spoke Wooden Wheels resting flush at y = 0 on cobblestone road
  const wheels: THREE.Group[] = [];
  const wheelPositions: [number, number, number, number][] = [
    [-0.78, 0.445, -0.35, 0.405],
    [0.78, 0.445, -0.35, 0.405],
    [-0.78, 0.475, -1.78, 0.435],
    [0.78, 0.475, -1.78, 0.435],
  ];
  wheelPositions.forEach(([wx, wy, wz, rad]) => {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.044, 8, 16), oakWoodMat);
    rim.rotation.y = Math.PI / 2;
    const ironTire = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.024, 0.016, 6, 16), ironRimMat);
    ironTire.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 10), darkWoodMat);
    hub.rotation.z = Math.PI / 2;
    wGrp.add(rim, ironTire, hub);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, rad * 1.9, 6), oakWoodMat);
      spoke.rotation.x = (s * Math.PI) / 4;
      wGrp.add(spoke);
    }
    root.add(wGrp);
    wheels.push(wGrp);
  });

  // 3. Seated Open-Hooded Bee-Folk Driver & Passenger (smiling bee faces visible, wings & outfits cleanly inside walls)
  const buildHoodedTraveler = (cloakColor: number, isDriver: boolean) => {
    const beeRig = createBeeFolkModel({
      outfitColor: cloakColor,
      accentColor: 0xfef3c7,
      scale: isDriver ? 0.78 : 0.74,
      hideAbdomen: true,
    });
    // Open-front cloak hood wrapping back & crown cleanly so the anime bee face stays 100% clear
    const hoodMat = new THREE.MeshStandardMaterial({ color: cloakColor, roughness: 0.78, side: THREE.DoubleSide });
    const hoodShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 14, 10, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.68),
      hoodMat,
    );
    hoodShell.rotation.x = -0.18;
    hoodShell.position.set(0, 0.02, -0.02);
    beeRig.headGroup.add(hoodShell);

    // Tuck translucent wings snugly behind shoulders inside the wagon
    beeRig.leftWing.scale.setScalar(0.38);
    beeRig.rightWing.scale.setScalar(0.38);
    beeRig.leftWing.position.set(-0.10, 0.12, -0.12);
    beeRig.rightWing.position.set(0.10, 0.12, -0.12);
    beeRig.leftWing.rotation.set(0.42, 0.14, 0.16);
    beeRig.rightWing.rotation.set(0.42, -0.14, -0.16);

    // Seated leg & arm posture holding reins
    beeRig.leftLegPivot.rotation.x = -1.25;
    beeRig.rightLegPivot.rotation.x = -1.25;
    if (isDriver) {
      beeRig.leftArmPivot.rotation.set(-0.92, 0.16, -0.1);
      beeRig.rightArmPivot.rotation.set(-0.92, -0.16, 0.1);
    } else {
      beeRig.leftArmPivot.rotation.set(-0.74, 0.25, -0.12);
      beeRig.rightArmPivot.rotation.set(-0.74, -0.25, 0.12);
    }
    return beeRig;
  };

  const driver = buildHoodedTraveler(0x6b3a1f, true);
  driver.root.position.set(0, 0.87, 0.74);
  wagonBox.add(driver.root);

  const passenger = buildHoodedTraveler(0xc9b597, false);
  passenger.root.position.set(0, 0.67, -0.03);
  passenger.root.rotation.y = 0.05;
  wagonBox.add(passenger.root);

  return {
    root,
    horseHeadPivot,
    flLegPivot,
    frLegPivot,
    blLegPivot,
    brLegPivot,
    tailPivot,
    wheels,
    driverLeftWing: driver.leftWing,
    driverRightWing: driver.rightWing,
    passengerLeftWing: passenger.leftWing,
    passengerRightWing: passenger.rightWing,
  };
}

function createTaperedBranchGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegs: number,
  radialSegs: number,
  rStart: number,
  rEnd: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();
      vertex.copy(p).addScaledVector(normal, r);
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegs, t * 2.4);
    }
  }

  for (let j = 1; j <= tubularSegs; j++) {
    for (let i = 1; i <= radialSegs; i++) {
      const a = (radialSegs + 1) * (j - 1) + (i - 1);
      const b = (radialSegs + 1) * j + (i - 1);
      const c = (radialSegs + 1) * j + i;
      const d = (radialSegs + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createAcaciaTree(scale = 1, textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.09,
    color: 0xa66b3a,
    roughness: 0.88,
  });
  barkMat.userData.treeRole = 'trunk';
  const barkRidgeMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.1,
    color: 0x7e4d26,
    roughness: 0.9,
  });
  barkRidgeMat.userData.treeRole = 'trunk';
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    color: 0x9ca3af,
    roughness: 0.92,
  });
  stoneMat.userData.treeRole = 'trunk';
  const baseGrassMat = new THREE.MeshStandardMaterial({ color: 0x5ab02b, roughness: 0.84 });
  baseGrassMat.userData.treeRole = 'leaf';
  const acaciaLeafDeepMat = new THREE.MeshStandardMaterial({
    map: textures.acaciaLeafSpray,
    color: 0x528824,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.84,
  });
  acaciaLeafDeepMat.userData.treeRole = 'leaf';
  acaciaLeafDeepMat.userData.treeDetail = 'textured';
  const acaciaLeafLowerMat = new THREE.MeshStandardMaterial({
    map: textures.acaciaLeafSpray,
    color: 0x93c844,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  acaciaLeafLowerMat.userData.treeRole = 'leaf';
  acaciaLeafLowerMat.userData.treeDetail = 'textured';
  const acaciaLeafTopMat = new THREE.MeshStandardMaterial({
    map: textures.acaciaLeafSpray,
    color: 0xd8f382,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  acaciaLeafTopMat.userData.treeRole = 'leaf';
  acaciaLeafTopMat.userData.treeDetail = 'textured';

  const acaciaPlainDeepMat = new THREE.MeshStandardMaterial({
    color: 0x2f7d2f,
    roughness: 0.86,
  });
  acaciaPlainDeepMat.userData.treeRole = 'leaf_plain';
  acaciaPlainDeepMat.userData.treeDetail = 'plain';
  const acaciaPlainLowerMat = new THREE.MeshStandardMaterial({
    color: 0x3b9436,
    roughness: 0.82,
  });
  acaciaPlainLowerMat.userData.treeRole = 'leaf_plain';
  acaciaPlainLowerMat.userData.treeDetail = 'plain';
  const acaciaPlainTopMat = new THREE.MeshStandardMaterial({
    color: 0x4ca93f,
    roughness: 0.78,
  });
  acaciaPlainTopMat.userData.treeRole = 'leaf_plain';
  acaciaPlainTopMat.userData.treeDetail = 'plain';

  // 1. Base mossy grass tufts & natural fieldstones around flared roots
  const rockSpecs: [number, number, number, number][] = [
    [-0.36, 0.08, 0.24, 0.2],
    [0.34, 0.07, -0.22, 0.18],
    [0.05, 0.06, 0.36, 0.15],
  ];
  rockSpecs.forEach(([rx, ry, rz, r], idx) => {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stoneMat);
    stone.scale.set(1.25, 0.68, 1.05);
    stone.position.set(rx, ry, rz);
    stone.rotation.y = idx * 1.1;
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  });

  for (let g = 0; g < 8; g++) {
    const ang = (g / 8) * Math.PI * 2;
    const rad = 0.28 + (g % 2) * 0.13;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24 + (g % 3) * 0.05, 4), baseGrassMat);
    blade.position.set(Math.cos(ang) * rad, 0.1, Math.sin(ang) * rad);
    blade.rotation.set(Math.sin(ang) * 0.34, ang, -Math.cos(ang) * 0.34);
    group.add(blade);
  }

  // 2. Smoothly tapered S-curved trunk + sculpted flared buttress roots
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(-0.08, 0.62, 0.04),
    new THREE.Vector3(0.08, 1.32, -0.03),
    new THREE.Vector3(0.02, 2.02, 0.01),
  ]);
  const trunkCore = new THREE.Mesh(createTaperedBranchGeometry(trunkCurve, 12, 8, 0.27, 0.145), barkMat);
  trunkCore.castShadow = true;
  trunkCore.receiveShadow = true;
  group.add(trunkCore);

  for (let r = 0; r < 4; r++) {
    const startAng = (r / 4) * Math.PI * 2;
    const ribPts: THREE.Vector3[] = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const center = trunkCurve.getPoint(t);
      const ang = startAng + t * 1.35;
      const dist = 0.20 - t * 0.10;
      ribPts.push(new THREE.Vector3(center.x + Math.cos(ang) * dist, center.y, center.z + Math.sin(ang) * dist));
    }
    const ribCurve = new THREE.CatmullRomCurve3(ribPts);
    const rib = new THREE.Mesh(
      createTaperedBranchGeometry(ribCurve, 8, 5, 0.075, 0.024),
      r % 2 === 0 ? barkMat : barkRidgeMat,
    );
    rib.castShadow = true;
    group.add(rib);
  }

  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2 + 0.25;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.14, 0.44, Math.sin(ang) * 0.14),
      new THREE.Vector3(Math.cos(ang) * 0.32, 0.14, Math.sin(ang) * 0.32),
      new THREE.Vector3(Math.cos(ang) * 0.50, 0.02, Math.sin(ang) * 0.50),
    ]);
    const rootMesh = new THREE.Mesh(createTaperedBranchGeometry(rootCurve, 6, 5, 0.10, 0.032), barkRidgeMat);
    rootMesh.castShadow = true;
    group.add(rootMesh);
  }

  // 3. Tapered gracefully arching primary boughs & secondary twigs tucked neatly INTO leaf tufts
  const leafSprayGeo = new THREE.PlaneGeometry(1.56, 1.56);
  const plainTuftGeo = new THREE.DodecahedronGeometry(0.66, 1);
  const addAcaciaTuft = (
    cx: number,
    cy: number,
    cz: number,
    scaleXZ: number,
    rotY: number,
    tier: 'deep' | 'lower' | 'top',
  ) => {
    const mat =
      tier === 'deep'
        ? acaciaLeafDeepMat
        : tier === 'top'
          ? acaciaLeafTopMat
          : acaciaLeafLowerMat;
    const distFromCenter = Math.hypot(cx, cz);
    const outwardAng = distFromCenter > 0.05 ? Math.atan2(cx, cz) : rotY;
    const archTilt = THREE.MathUtils.clamp(distFromCenter * 0.11, 0.04, 0.24);

    // Gently arched umbrella cap oriented along outward radial vector
    const cap = new THREE.Mesh(leafSprayGeo, mat);
    cap.position.set(cx, cy, cz);
    cap.rotation.set(-Math.PI * 0.5 + archTilt, outwardAng + 0.3, (rotY % 0.2) - 0.1, 'YXZ');
    cap.scale.set(scaleXZ, scaleXZ * 0.94, 1);
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);

    // Angled volumetric spray wrapping underneath the branch tip so zero bare sticks poke through
    const wrap = new THREE.Mesh(leafSprayGeo, tier === 'top' ? acaciaLeafLowerMat : mat);
    wrap.position.set(cx, cy - 0.08, cz);
    wrap.rotation.set(-Math.PI * 0.26, rotY + 1.05, 0.18, 'YXZ');
    wrap.scale.set(scaleXZ * 0.92, scaleXZ * 0.72, 1);
    wrap.castShadow = true;
    wrap.receiveShadow = true;
    group.add(wrap);

    // Crossed fullness leaf card for soft natural silhouette from eye level
    const cross = new THREE.Mesh(leafSprayGeo, tier === 'deep' ? acaciaLeafDeepMat : acaciaLeafLowerMat);
    cross.position.set(cx * 0.95, cy - 0.04, cz * 0.95);
    cross.rotation.set(-Math.PI * 0.34, rotY - 0.95, -0.16, 'YXZ');
    cross.scale.set(scaleXZ * 0.86, scaleXZ * 0.74, 1);
    cross.castShadow = true;
    group.add(cross);

    // Plain green umbrella canopy lobe for Low / Medium graphics (no leaf textures)
    const plainMat =
      tier === 'deep'
        ? acaciaPlainDeepMat
        : tier === 'top'
          ? acaciaPlainTopMat
          : acaciaPlainLowerMat;
    const plainLobe = new THREE.Mesh(plainTuftGeo, plainMat);
    plainLobe.position.set(cx, cy - 0.02, cz);
    plainLobe.rotation.set(0, rotY, 0);
    plainLobe.scale.set(scaleXZ * 1.15, 0.38, scaleXZ * 1.15);
    plainLobe.castShadow = true;
    plainLobe.receiveShadow = true;
    group.add(plainLobe);
  };

  const boughCount = 5;
  for (let b = 0; b < boughCount; b++) {
    const ang = (b / boughCount) * Math.PI * 2 + 0.24;
    const midRad = 0.48 + (b % 2) * 0.08;
    const endRad = 1.02 + (b % 2) * 0.12;
    const endY = 2.86 + (b % 3) * 0.08;

    const p0 = new THREE.Vector3(0.02, 1.88, 0.01);
    const p1 = new THREE.Vector3(Math.cos(ang) * midRad, 2.46, Math.sin(ang) * midRad);
    const p2 = new THREE.Vector3(Math.cos(ang) * endRad, endY, Math.sin(ang) * endRad);
    const boughCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    const bough = new THREE.Mesh(createTaperedBranchGeometry(boughCurve, 8, 6, 0.105, 0.042), barkMat);
    bough.castShadow = true;
    group.add(bough);

    // Inner shaded canopy rosette nestled directly around bough split
    addAcaciaTuft(p2.x * 0.94, p2.y + 0.14, p2.z * 0.94, 0.96, ang, 'deep');

    // Two gracefully spreading secondary twigs ending strictly INSIDE outer leaf tufts
    [-0.44, 0.44].forEach((dAng, sIdx) => {
      const twigAng = ang + dAng;
      const twigRad = 1.44 + ((b + sIdx) % 2) * 0.14;
      const twigStart = boughCurve.getPointAt(0.68);
      const twigMid = new THREE.Vector3(
        THREE.MathUtils.lerp(twigStart.x, Math.cos(twigAng) * twigRad, 0.55),
        endY + 0.12,
        THREE.MathUtils.lerp(twigStart.z, Math.sin(twigAng) * twigRad, 0.55),
      );
      const twigEnd = new THREE.Vector3(
        Math.cos(twigAng) * twigRad,
        endY + 0.26 + (sIdx % 2) * 0.06,
        Math.sin(twigAng) * twigRad,
      );
      const twigCurve = new THREE.CatmullRomCurve3([twigStart, twigMid, twigEnd]);
      const twig = new THREE.Mesh(
        createTaperedBranchGeometry(twigCurve, 5, 5, 0.044, 0.014),
        barkRidgeMat,
      );
      twig.castShadow = true;
      group.add(twig);

      // Foliage cluster centered past the tapered twig tip so tips stay softly veiled in leaves
      addAcaciaTuft(
        twigEnd.x * 1.12,
        twigEnd.y + 0.08,
        twigEnd.z * 1.12,
        1.04,
        twigAng,
        'lower',
      );
      addAcaciaTuft(
        twigEnd.x * 0.96,
        twigEnd.y + 0.28,
        twigEnd.z * 0.96,
        1.08,
        twigAng + 0.35,
        'top',
      );
    });
  }

  // 4. Outer Feathered Umbrella Rim & Sunlit Domed Crown Cap
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + 0.15;
    const rad = 1.72 + (i % 2) * 0.16;
    addAcaciaTuft(
      Math.cos(ang) * rad,
      3.16 + (i % 2) * 0.08,
      Math.sin(ang) * rad,
      1.02,
      ang,
      i % 2 === 0 ? 'lower' : 'top',
    );
  }
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const rad = 0.72 + (i % 2) * 0.16;
    addAcaciaTuft(
      Math.cos(ang) * rad,
      3.62 + (i % 2) * 0.07,
      Math.sin(ang) * rad,
      1.12,
      ang + 0.4,
      'top',
    );
  }
  addAcaciaTuft(0, 3.84, 0, 1.24, 0.4, 'top');
  addAcaciaTuft(0.10, 3.38, -0.08, 1.14, 1.7, 'deep');

  const mergedTree = mergeStaticGroupByMaterial(group);
  mergedTree.scale.setScalar(scale);
  return mergedTree;
}

export function createAppleTree(scale = 1, textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.1,
    color: 0xa46a39,
    roughness: 0.88,
  });
  barkMat.userData.treeRole = 'trunk';
  const barkRidgeMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.1,
    color: 0x7d4c26,
    roughness: 0.9,
  });
  barkRidgeMat.userData.treeRole = 'trunk';
  const leafCardDeepMat = new THREE.MeshStandardMaterial({
    map: textures.appleLeafSpray,
    color: 0x528f3d,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  leafCardDeepMat.userData.treeRole = 'leaf';
  leafCardDeepMat.userData.treeDetail = 'textured';
  const leafCardDarkMat = new THREE.MeshStandardMaterial({
    map: textures.appleLeafSpray,
    color: 0xa9d282,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  leafCardDarkMat.userData.treeRole = 'leaf';
  leafCardDarkMat.userData.treeDetail = 'textured';
  const leafCardBrightMat = new THREE.MeshStandardMaterial({
    map: textures.appleLeafSpray,
    color: 0xffffff,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.74,
  });
  leafCardBrightMat.userData.treeRole = 'leaf';
  leafCardBrightMat.userData.treeDetail = 'textured';
  const plainAppleLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2f8632,
    roughness: 0.84,
  });
  plainAppleLeafMat.userData.treeRole = 'leaf_plain';
  plainAppleLeafMat.userData.treeDetail = 'plain';
  const appleMat = new THREE.MeshStandardMaterial({
    color: 0xdf1f1f,
    roughness: 0.24,
    metalness: 0.05,
  });
  appleMat.userData.treeRole = 'apple';
  const appleStemMat = new THREE.MeshStandardMaterial({
    color: 0x5c3718,
    roughness: 0.9,
  });
  appleStemMat.userData.treeRole = 'trunk';

  // 1. Stout flared-root furrowed trunk & spreading branches
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.04, 0.58, 0.03),
    new THREE.Vector3(0.05, 1.25, -0.02),
    new THREE.Vector3(0.01, 1.88, 0),
  ]);
  const trunkCore = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.24, 8, false), barkMat);
  trunkCore.castShadow = true;
  trunkCore.receiveShadow = true;
  group.add(trunkCore);

  const rootFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.45, 0.52, 10), barkMat);
  rootFlare.position.y = 0.25;
  rootFlare.castShadow = true;
  rootFlare.receiveShadow = true;
  group.add(rootFlare);

  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2 + 0.15;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.18, 0.42, Math.sin(ang) * 0.18),
      new THREE.Vector3(Math.cos(ang) * 0.36, 0.12, Math.sin(ang) * 0.36),
      new THREE.Vector3(Math.cos(ang) * 0.54, 0.02, Math.sin(ang) * 0.54),
    ]);
    const rootMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 6, 0.09, 6, false), barkRidgeMat);
    rootMesh.castShadow = true;
    group.add(rootMesh);
  }

  const limbTargets: [number, number, number][] = [
    [-1.12, 2.74, 0.68],
    [1.16, 2.78, 0.54],
    [-0.80, 2.86, -0.98],
    [0.92, 2.82, -0.90],
    [0.04, 3.12, 0.16],
  ];
  limbTargets.forEach(([lx, ly, lz]) => {
    const limbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.72, 0),
      new THREE.Vector3(lx * 0.48, 2.25, lz * 0.48),
      new THREE.Vector3(lx, ly, lz),
    ]);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 6, 0.09, 6, false), barkMat);
    limb.castShadow = true;
    group.add(limb);
  });

  // 2. Dense Multi-Layer Serrated Leaf Clusters ONLY (zero brown/solid ball core!)
  const sprayGeo = new THREE.PlaneGeometry(1.56, 1.56);
  const crownCenter = new THREE.Vector3(0, 3.30, 0);

  // Inner foliage depth shell (3-dimensional crossed leaf sprays instead of solid spheres)
  const innerCount = 20;
  for (let i = 0; i < innerCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / innerCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 1.7);
    const rad = 0.88 + (i % 3) * 0.14;
    const sx = Math.sin(phi) * Math.cos(theta) * rad;
    const sy = crownCenter.y + Math.cos(phi) * rad * 0.82 + 0.08;
    const sz = Math.sin(phi) * Math.sin(theta) * rad;
    if (sy < 2.38 && Math.hypot(sx, sz) < 0.65) continue;

    const cInA = new THREE.Mesh(sprayGeo, leafCardDeepMat);
    cInA.position.set(sx, sy, sz);
    cInA.lookAt(sx * 2.1, sy * 1.12, sz * 2.1);
    cInA.rotateZ(i * 0.85);
    cInA.scale.setScalar(1.04);
    cInA.castShadow = true;
    cInA.receiveShadow = true;
    group.add(cInA);

    const cInB = new THREE.Mesh(sprayGeo, leafCardDeepMat);
    cInB.position.set(sx, sy, sz);
    cInB.lookAt(sx * 2.1, sy * 1.12, sz * 2.1);
    cInB.rotateY(Math.PI * 0.48);
    cInB.rotateX(0.32);
    cInB.scale.setScalar(0.96);
    cInB.castShadow = true;
    group.add(cInB);
  }

  // Lush outer serrated apple-leaf sprays across 44 Fibonacci points with dual crossed cards
  const outerCount = 44;
  for (let i = 0; i < outerCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / outerCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const rad = 1.38 + (i % 3) * 0.15;
    const sx = Math.sin(phi) * Math.cos(theta) * rad;
    const sy = crownCenter.y + Math.cos(phi) * rad * 0.86 + 0.10;
    const sz = Math.sin(phi) * Math.sin(theta) * rad;
    if (sy < 2.25 && Math.hypot(sx, sz) < 0.75) continue;

    const mat = sy > 3.35 ? leafCardBrightMat : leafCardDarkMat;
    const cardA = new THREE.Mesh(sprayGeo, mat);
    cardA.position.set(sx, sy, sz);
    cardA.lookAt(sx * 2.2, sy * 1.15, sz * 2.2);
    cardA.rotateZ(i * 0.75);
    cardA.scale.setScalar(1.05 + (i % 2) * 0.08);
    cardA.castShadow = true;
    cardA.receiveShadow = true;
    group.add(cardA);

    const cardB = new THREE.Mesh(sprayGeo, mat);
    cardB.position.set(sx * 0.94, sy, sz * 0.94);
    cardB.lookAt(sx * 2.2, sy * 1.15, sz * 2.2);
    cardB.rotateY(Math.PI * 0.44);
    cardB.rotateZ(i * 1.15);
    cardB.scale.setScalar(0.98);
    cardB.castShadow = true;
    cardB.receiveShadow = true;
    group.add(cardB);
  }

  // Solid normal-green canopy lobes for Low / Medium graphics (clean silhouette around branches & apples)
  const plainCrownGeo = new THREE.DodecahedronGeometry(0.95, 1);
  const plainAppleLobes: [number, number, number, number][] = [
    [0, 3.36, 0, 1.32],
    [0.88, 3.12, 0.56, 0.92],
    [-0.90, 3.14, 0.48, 0.92],
    [0.54, 3.18, -0.84, 0.90],
    [-0.64, 3.12, -0.80, 0.90],
    [0.05, 4.08, 0.02, 0.94],
    [0.72, 3.68, 0.08, 0.86],
    [-0.72, 3.70, -0.06, 0.86],
    [0.04, 3.65, 0.74, 0.86],
    [-0.06, 3.68, -0.74, 0.86],
  ];
  plainAppleLobes.forEach(([lx, ly, lz, lScale], lIdx) => {
    const lobe = new THREE.Mesh(plainCrownGeo, plainAppleLeafMat);
    lobe.position.set(lx, ly, lz);
    lobe.rotation.set(lIdx * 0.5, lIdx * 0.9, 0);
    lobe.scale.set(lScale, lScale * 0.84, lScale);
    lobe.castShadow = true;
    lobe.receiveShadow = true;
    group.add(lobe);
  });

  // 3. Glossy Red Apples dotted cleanly around the outer leafy canopy
  const appleGeo = new THREE.SphereGeometry(0.115, 8, 7);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.06, 4);
  const appleCount = 22;
  for (let a = 0; a < appleCount; a++) {
    const phi = Math.acos(1 - (2 * (a + 0.4)) / appleCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * (a + 3.1);
    const r = 1.56 + (a % 3) * 0.09;
    const ax = Math.sin(phi) * Math.cos(theta) * r;
    const ay = crownCenter.y + Math.cos(phi) * r * 0.84 + 0.08;
    const az = Math.sin(phi) * Math.sin(theta) * r;
    if (ay < 2.25) continue;

    const apple = new THREE.Mesh(appleGeo, appleMat);
    apple.position.set(ax, ay, az);
    apple.scale.set(1.04, 0.92, 1.04);
    apple.castShadow = true;
    group.add(apple);

    const stem = new THREE.Mesh(stemGeo, appleStemMat);
    stem.position.set(ax, ay + 0.11, az);
    stem.rotation.z = 0.18;
    group.add(stem);
  }

  const merged = mergeStaticGroupByMaterial(group);
  merged.scale.setScalar(scale);
  return merged;
}

export function createPineTree(scale = 1, textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.09,
    color: 0x7a4824,
    roughness: 0.92,
  });
  trunkMat.userData.treeRole = 'trunk';
  const needleDeepMat = new THREE.MeshStandardMaterial({
    map: textures.pineNeedleSpray,
    color: 0x7ab478,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.84,
  });
  needleDeepMat.userData.treeRole = 'needle';
  needleDeepMat.userData.treeDetail = 'textured';
  const needleLowerMat = new THREE.MeshStandardMaterial({
    map: textures.pineNeedleSpray,
    color: 0xd4edc8,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  needleLowerMat.userData.treeRole = 'needle';
  needleLowerMat.userData.treeDetail = 'textured';
  const needleUpperMat = new THREE.MeshStandardMaterial({
    map: textures.pineNeedleSpray,
    color: 0xffffff,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  needleUpperMat.userData.treeRole = 'needle';
  needleUpperMat.userData.treeDetail = 'textured';
  const plainNeedleMat = new THREE.MeshStandardMaterial({
    color: 0x26702d,
    roughness: 0.86,
  });
  plainNeedleMat.userData.treeRole = 'needle_plain';
  plainNeedleMat.userData.treeDetail = 'plain';

  // 1. Straight furrowed trunk + small flared roots at ground base
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 4.7, 8), trunkMat);
  trunk.position.y = 2.35;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const rootBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.45, 8), trunkMat);
  rootBase.position.y = 0.22;
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  group.add(rootBase);

  // 2. Dense 8-tier radial whorls of drooping textured pine-needle boughs + inner shadow needles
  const boughGeo = new THREE.PlaneGeometry(1.62, 1.62);
  const tiers: {
    y: number;
    radius: number;
    count: number;
    scale: number;
    droop: number;
    tone: 'deep' | 'lower' | 'upper';
  }[] = [
    { y: 1.42, radius: 1.15, count: 9, scale: 1.32, droop: 1.24, tone: 'deep' },
    { y: 2.02, radius: 1.04, count: 9, scale: 1.24, droop: 1.18, tone: 'lower' },
    { y: 2.62, radius: 0.90, count: 8, scale: 1.14, droop: 1.14, tone: 'lower' },
    { y: 3.22, radius: 0.78, count: 8, scale: 1.04, droop: 1.10, tone: 'lower' },
    { y: 3.80, radius: 0.64, count: 7, scale: 0.94, droop: 1.04, tone: 'upper' },
    { y: 4.38, radius: 0.50, count: 6, scale: 0.82, droop: 0.98, tone: 'upper' },
    { y: 4.96, radius: 0.35, count: 5, scale: 0.68, droop: 0.90, tone: 'upper' },
    { y: 5.48, radius: 0.21, count: 4, scale: 0.54, droop: 0.82, tone: 'upper' },
  ];

  tiers.forEach((tier, tIdx) => {
    const mat =
      tier.tone === 'deep'
        ? needleDeepMat
        : tier.tone === 'upper'
          ? needleUpperMat
          : needleLowerMat;
    for (let i = 0; i < tier.count; i++) {
      const ang = (i / tier.count) * Math.PI * 2 + tIdx * 0.48;
      const bough = new THREE.Mesh(boughGeo, mat);
      bough.position.set(Math.cos(ang) * tier.radius, tier.y, Math.sin(ang) * tier.radius);
      bough.rotation.set(tier.droop, ang + Math.PI * 0.5, 0, 'YXZ');
      bough.scale.set(tier.scale, tier.scale * 1.12, 1);
      bough.castShadow = true;
      bough.receiveShadow = true;
      group.add(bough);

      // Crossed vertical bough rib on all tiers below spire for full 3D layered pine needles
      if (tIdx <= 5) {
        const rib = new THREE.Mesh(boughGeo, tIdx <= 2 ? needleDeepMat : mat);
        rib.position.set(
          Math.cos(ang) * (tier.radius * 0.72),
          tier.y + 0.06,
          Math.sin(ang) * (tier.radius * 0.72),
        );
        rib.rotation.set(tier.droop - 0.18, ang + Math.PI * 0.5, 0.82, 'YXZ');
        rib.scale.set(tier.scale * 0.88, tier.scale * 0.98, 1);
        rib.castShadow = true;
        rib.receiveShadow = true;
        group.add(rib);
      }
    }
  });

  // Dense multi-angled spire leader tip
  [0, Math.PI * 0.33, Math.PI * 0.66].forEach((rotY) => {
    const spire = new THREE.Mesh(boughGeo, needleUpperMat);
    spire.position.set(0, 6.02, 0);
    spire.rotation.set(0.08, rotY, 0, 'YXZ');
    spire.scale.set(0.46, 0.82, 1);
    spire.castShadow = true;
    group.add(spire);
  });

  // Solid normal-green conical pine tiers for Low / Medium graphics (no needle textures)
  const plainPineTiers: [number, number, number][] = [
    [1.92, 1.72, 1.78],
    [2.78, 1.46, 1.65],
    [3.64, 1.18, 1.55],
    [4.48, 0.88, 1.42],
    [5.34, 0.56, 1.32],
  ];
  plainPineTiers.forEach(([cy, rad, h], tIdx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), plainNeedleMat);
    cone.position.y = cy;
    cone.rotation.y = tIdx * 0.42;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  });

  const merged = mergeStaticGroupByMaterial(group);
  merged.scale.setScalar(scale);
  return merged;
}

export interface InstancedForestTreeAssets {
  pine: {
    trunkGeo: THREE.BufferGeometry;
    trunkMat: THREE.Material;
    coreGeo: THREE.BufferGeometry;
    coreMat: THREE.Material;
    needleGeo: THREE.BufferGeometry;
    needleMat: THREE.Material;
  };
  apple: {
    trunkGeo: THREE.BufferGeometry;
    trunkMat: THREE.Material;
    coreGeo: THREE.BufferGeometry;
    coreMat: THREE.Material;
    leafGeo: THREE.BufferGeometry;
    leafMat: THREE.Material;
    appleGeo: THREE.BufferGeometry;
    appleMat: THREE.Material;
  };
}

export function createInstancedForestTreeAssets(textures: ProceduralTextureSet): InstancedForestTreeAssets {
  const pineProto = createPineTree(1, textures);
  const pineTrunks: THREE.BufferGeometry[] = [];
  const pineCores: THREE.BufferGeometry[] = [];
  const pineNeedles: THREE.BufferGeometry[] = [];
  pineProto.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const role = mat.userData?.treeRole as string | undefined;
    if (role === 'needle' || mat.map === textures.pineNeedleSpray) pineNeedles.push(m.geometry);
    else if (role === 'needle_plain') pineCores.push(m.geometry);
    else pineTrunks.push(m.geometry);
  });

  const appleProto = createAppleTree(1, textures);
  const appleTrunks: THREE.BufferGeometry[] = [];
  const appleCores: THREE.BufferGeometry[] = [];
  const appleLeaves: THREE.BufferGeometry[] = [];
  const appleFruits: THREE.BufferGeometry[] = [];
  appleProto.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const role = mat.userData?.treeRole as string | undefined;
    if (role === 'leaf' || mat.map === textures.appleLeafSpray) appleLeaves.push(m.geometry);
    else if (role === 'leaf_plain') appleCores.push(m.geometry);
    else if (role === 'apple') appleFruits.push(m.geometry);
    else appleTrunks.push(m.geometry);
  });

  const combineRole = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    if (geos.length === 0) return new THREE.BufferGeometry();
    if (geos.length === 1) return geos[0];
    const hasNormal = geos.every((g) => Boolean(g.attributes.normal));
    const hasUv = geos.every((g) => Boolean(g.attributes.uv));
    const prep = geos.map((g) => {
      const c = g.index ? g.toNonIndexed() : g.clone();
      Object.keys(c.attributes).forEach((name) => {
        if (name === 'position') return;
        if (name === 'normal' && hasNormal) return;
        if (name === 'uv' && hasUv) return;
        c.deleteAttribute(name);
      });
      return c;
    });
    const merged = mergeGeometries(prep, false) || prep[0];
    prep.forEach((p) => {
      if (p !== merged) p.dispose();
    });
    merged.computeBoundingSphere();
    return merged;
  };

  const pineTrunkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.09,
    color: 0x7d4b26,
    roughness: 0.92,
  });
  pineTrunkMat.userData.treeRole = 'trunk';
  const pineCoreMat = new THREE.MeshStandardMaterial({
    color: 0x26702d,
    roughness: 0.86,
  });
  pineCoreMat.userData.treeDetail = 'plain';
  const pineNeedleMat = new THREE.MeshStandardMaterial({
    map: textures.pineNeedleSpray,
    color: 0xffffff,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  pineNeedleMat.userData.treeDetail = 'textured';

  const appleTrunkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.1,
    color: 0xa26838,
    roughness: 0.88,
  });
  appleTrunkMat.userData.treeRole = 'trunk';
  const appleCoreMat = new THREE.MeshStandardMaterial({
    color: 0x2f8632,
    roughness: 0.84,
  });
  appleCoreMat.userData.treeDetail = 'plain';
  const appleLeafMat = new THREE.MeshStandardMaterial({
    map: textures.appleLeafSpray,
    color: 0xffffff,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.78,
  });
  appleLeafMat.userData.treeDetail = 'textured';

  return {
    pine: {
      trunkGeo: combineRole(pineTrunks),
      trunkMat: pineTrunkMat,
      coreGeo: combineRole(pineCores),
      coreMat: pineCoreMat,
      needleGeo: combineRole(pineNeedles),
      needleMat: pineNeedleMat,
    },
    apple: {
      trunkGeo: combineRole(appleTrunks),
      trunkMat: appleTrunkMat,
      coreGeo: combineRole(appleCores),
      coreMat: appleCoreMat,
      leafGeo: combineRole(appleLeaves),
      leafMat: appleLeafMat,
      appleGeo: combineRole(appleFruits),
      appleMat: new THREE.MeshStandardMaterial({
        color: 0xe22424,
        roughness: 0.24,
        metalness: 0.05,
      }),
    },
  };
}

export function applyTreeTextureQuality(
  root: THREE.Object3D,
  textures: ProceduralTextureSet,
  useTreeTextures: boolean,
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const rawMat = mesh.material;
    const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
    const primaryMat = mats[0];
    const detail = (mesh.userData?.treeDetail ?? primaryMat?.userData?.treeDetail) as
      | 'textured'
      | 'plain'
      | undefined;
    if (detail === 'textured') {
      mesh.visible = useTreeTextures;
    } else if (detail === 'plain') {
      mesh.visible = !useTreeTextures;
    }

    for (let i = 0; i < mats.length; i++) {
      const m = mats[i] as THREE.MeshStandardMaterial | undefined;
      if (!m || !m.isMeshStandardMaterial) continue;
      const role = m.userData?.treeRole as string | undefined;
      if (role === 'trunk') {
        const nextMap = useTreeTextures ? textures.treeBark : null;
        const nextBump = useTreeTextures ? textures.treeBarkBump : null;
        if (m.map !== nextMap || m.bumpMap !== nextBump) {
          m.map = nextMap;
          m.bumpMap = nextBump;
          m.needsUpdate = true;
        }
      } else if (role === 'palm_trunk') {
        const nextMap = useTreeTextures ? textures.palmBark : null;
        const nextBump = useTreeTextures ? textures.palmBarkBump : null;
        const nextHex = useTreeTextures ? 0xffffff : 0x7c583a;
        if (m.map !== nextMap || m.bumpMap !== nextBump || m.color.getHex() !== nextHex) {
          m.map = nextMap;
          m.bumpMap = nextBump;
          m.color.setHex(nextHex);
          m.needsUpdate = true;
        }
      }
    }
  });
}

export type HouseMaterialRole =
  | 'plaster'
  | 'roof'
  | 'stone'
  | 'brick'
  | 'wood'
  | 'wood_flat'
  | 'organic_cap';

const _houseColorTmp = new THREE.Color();
const _houseWhiteColor = new THREE.Color(0xffffff);

function lightenHouseHex(hex: number, mixAmount: number): number {
  return _houseColorTmp.setHex(hex).lerp(_houseWhiteColor, mixAmount).getHex();
}

export function tagHouseMaterial<T extends THREE.Material>(
  mat: T,
  role: HouseMaterialRole,
  texHex: number,
  plainHex: number = texHex,
): T {
  mat.userData.houseRole = role;
  mat.userData.houseTexHex = texHex;
  mat.userData.housePlainHex = plainHex;
  return mat;
}

export function applyHouseTextureQuality(
  root: THREE.Object3D,
  textures: ProceduralTextureSet,
  useHouseTextures: boolean,
): void {
  const seen = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const rawMat = mesh.material;
    const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i] as THREE.MeshStandardMaterial | undefined;
      if (!m || seen.has(m) || !m.isMeshStandardMaterial) continue;
      seen.add(m);
      const role = m.userData?.houseRole as HouseMaterialRole | undefined;
      if (!role) continue;

      let nextMap: THREE.Texture | null = null;
      let nextBump: THREE.Texture | null = null;
      let nextBumpScale = m.bumpScale;

      if (useHouseTextures) {
        if (role === 'stone' || role === 'organic_cap') {
          nextMap = textures.rockSurface;
          nextBump = textures.rockSurface;
          nextBumpScale = role === 'stone' ? 0.055 : 0.028;
        } else if (role === 'plaster' || role === 'roof' || role === 'brick') {
          nextMap = textures.stoneRuin;
          nextBump = textures.stoneBump;
          nextBumpScale = role === 'brick' ? 0.045 : role === 'roof' ? 0.035 : 0.025;
        } else if (role === 'wood') {
          nextMap = textures.woodPlank;
          nextBump = textures.woodBump;
          nextBumpScale = 0.038;
        } else if (role === 'wood_flat') {
          nextMap = textures.woodPlank;
          nextBump = null;
        }
      }

      const targetHex = useHouseTextures
        ? (m.userData.houseTexHex as number)
        : (m.userData.housePlainHex as number);

      if (
        m.map !== nextMap ||
        m.bumpMap !== nextBump ||
        m.bumpScale !== nextBumpScale ||
        (typeof targetHex === 'number' && m.color.getHex() !== targetHex)
      ) {
        m.map = nextMap;
        m.bumpMap = nextBump;
        m.bumpScale = nextBumpScale;
        if (typeof targetHex === 'number') {
          m.color.setHex(targetHex);
        }
        m.needsUpdate = true;
      }
    }
  });
}

function createHangingLantern(
  metalMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 5), metalMat);
  chain.position.y = -0.09;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 6), metalMat);
  cap.position.y = -0.19;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.14, 6), glowMat);
  glass.position.y = -0.28;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.04, 6), metalMat);
  base.position.y = -0.36;
  g.add(chain, cap, glass, base);
  return g;
}

function createRusticBarrel(woodMat: THREE.Material, ironMat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.62, 10), woodMat);
  body.position.y = 0.31;
  body.castShadow = true;
  const hoopA = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.045, 10), ironMat);
  hoopA.position.y = 0.16;
  const hoopB = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.045, 10), ironMat);
  hoopB.position.y = 0.46;
  g.add(body, hoopA, hoopB);
  g.scale.setScalar(scale);
  return g;
}

function createFlowerTrough(
  woodMat: THREE.Material,
  leafMat: THREE.Material,
  flowerMat: THREE.Material,
  width = 0.9,
): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, 0.15, 0.2), woodMat);
  box.position.y = 0.075;
  g.add(box);
  const count = Math.max(3, Math.round(width * 5));
  for (let i = 0; i < count; i++) {
    const lx = -width * 0.4 + (i / (count - 1)) * width * 0.8;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), leafMat);
    leaf.position.set(lx, 0.17, (i % 2 === 0 ? 1 : -1) * 0.02);
    g.add(leaf);
    const flw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), flowerMat);
    flw.position.set(lx + 0.02, 0.23, 0.04);
    g.add(flw);
  }
  return g;
}

function createDiamondWindow(
  w: number,
  h: number,
  woodMat: THREE.Material,
  glassMat: THREE.Material,
  withShutters = true,
): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.14), woodMat);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), glassMat);
  glass.position.z = 0.03;
  // Cross mullions cleanly proud of glass with separated depths (zero coplanar Z-fighting)
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.072, h, 0.045), woodMat);
  barV.position.z = 0.088;
  const barH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.072, 0.05), woodMat);
  barH.position.z = 0.104;
  g.add(frame, glass, barV, barH);

  if (withShutters) {
    const shW = Math.min(0.24, w * 0.34);
    const shL = new THREE.Mesh(new THREE.BoxGeometry(shW, h + 0.06, 0.07), woodMat);
    shL.position.set(-w * 0.5 - shW * 0.52 - 0.05, 0, 0.09);
    shL.rotation.y = 0.18;
    const shR = new THREE.Mesh(new THREE.BoxGeometry(shW, h + 0.06, 0.07), woodMat);
    shR.position.set(w * 0.5 + shW * 0.52 + 0.05, 0, 0.09);
    shR.rotation.y = -0.18;
    g.add(shL, shR);
  }
  return g;
}

function createXBalconySection(
  length: number,
  height: number,
  woodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.09, 0.11), woodMat);
  topRail.position.y = height;
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.07, 0.09), woodMat);
  botRail.position.y = 0.06;
  g.add(topRail, botRail);

  const panels = Math.max(2, Math.round(length / 0.68));
  const cellW = length / panels;
  const diagLen = Math.hypot(cellW * 0.85, height - 0.1);
  const diagAng = Math.atan2(height - 0.1, cellW * 0.85);
  for (let i = 0; i <= panels; i++) {
    const px = -length * 0.5 + i * cellW;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, height + 0.05, 0.09), woodMat);
    post.position.set(px, height * 0.5, 0);
    g.add(post);
    if (i < panels) {
      const cx = px + cellW * 0.5;
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.068, 0.04), woodMat);
      d1.position.set(cx, height * 0.5, -0.018);
      d1.rotation.z = diagAng;
      const d2 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.068, 0.04), woodMat);
      d2.position.set(cx, height * 0.5, 0.018);
      d2.rotation.z = -diagAng;
      g.add(d1, d2);
    }
  }
  return g;
}

function buildMedievalTudorCottageCore(
  textures: ProceduralTextureSet,
  options: {
    isShop: boolean;
    roofTint?: number;
    plasterTint?: number;
  },
): {
  group: THREE.Group;
  woodMat: THREE.Material;
  stoneMat: THREE.Material;
  roofMat: THREE.Material;
  ironMat: THREE.Material;
  windowMat: THREE.Material;
  leafMat: THREE.Material;
  flowerMat: THREE.Material;
} {
  const group = new THREE.Group();

  const stoneMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      bumpMap: textures.rockSurface,
      bumpScale: 0.05,
      color: 0xa89f94,
      roughness: 0.88,
    }),
    'stone',
    0xa89f94,
    0x989187,
  );
  const plasterBaseHex = options.plasterTint ?? 0xe8dcc8;
  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      color: plasterBaseHex,
      roughness: 0.84,
    }),
    'plaster',
    lightenHouseHex(plasterBaseHex, 0.34),
    plasterBaseHex,
  );
  const woodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x623d20,
      roughness: 0.8,
    }),
    'wood_flat',
    0x623d20,
    0x6e4424,
  );
  const roofBaseHex = options.roofTint ?? 0xb84a32;
  const roofMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_roof',
      color: roofBaseHex,
      roughness: 0.72,
    }),
    'roof',
    lightenHouseHex(roofBaseHex, 0.28),
    roofBaseHex,
  );
  const roofTrimMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_roof',
      color: 0x8f3321,
      roughness: 0.76,
    }),
    'roof',
    lightenHouseHex(0x8f3321, 0.28),
    0x8f3321,
  );
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.45,
    metalness: 0.72,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.82,
    roughness: 0.22,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3e, roughness: 0.8 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ec, roughness: 0.6 });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
    roughness: 1,
    depthWrite: false,
  });

  // 1. Ground Floor Rugged Stone Masonry Base (4.8w x 2.3h x 4.0d)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.26, 4.3), stoneMat);
  plinth.position.y = 0.13;
  plinth.receiveShadow = true;
  group.add(plinth);

  const groundWalls = new THREE.Mesh(new THREE.BoxGeometry(4.76, 2.15, 3.92), stoneMat);
  groundWalls.position.y = 1.33;
  groundWalls.castShadow = true;
  groundWalls.receiveShadow = true;
  group.add(groundWalls);

  // Corner stone quoins cleanly between plinth (top 0.26) and midBelt (bottom 2.36)
  [
    [-2.36, -1.94],
    [2.36, -1.94],
    [-2.36, 1.94],
    [2.36, 1.94],
  ].forEach(([qx, qz]) => {
    const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 0.24), stoneMat);
    quoin.position.set(qx, 1.32, qz);
    group.add(quoin);
  });

  // 2. Second Floor Cream-Plaster Half-Timbered Tudor Body (overhanging slightly!)
  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.2, 4.22), woodMat);
  midBelt.position.y = 2.46;
  group.add(midBelt);

  const upperWalls = new THREE.Mesh(new THREE.BoxGeometry(4.86, 2.0, 4.04), plasterMat);
  upperWalls.position.y = 3.55;
  upperWalls.castShadow = true;
  upperWalls.receiveShadow = true;
  group.add(upperWalls);

  // Single unified square corner posts (prevents front & side timber box overlap) + intermediate posts
  [
    [-2.44, -2.03],
    [2.44, -2.03],
    [-2.44, 2.03],
    [2.44, 2.03],
  ].forEach(([cx, cz]) => {
    const cPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.98, 0.18), woodMat);
    cPost.position.set(cx, 3.55, cz);
    group.add(cPost);
  });
  [-0.82, 0.78].forEach((bx) => {
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.98, 0.12), woodMat);
    fPost.position.set(bx, 3.55, 2.04);
    const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.98, 0.12), woodMat);
    bPost.position.set(bx, 3.55, -2.04);
    group.add(fPost, bPost);
  });
  const lMidPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.98, 0.16), woodMat);
  lMidPost.position.set(-2.45, 3.55, 0);
  const rMidPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.98, 0.16), woodMat);
  rMidPost.position.set(2.45, 3.55, 0);
  group.add(lMidPost, rMidPost);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(5.02, 0.18, 4.2), woodMat);
  topBeam.position.y = 4.58;
  group.add(topBeam);

  // 3. Pitched Terracotta Tiled Gable Roof (Main Left Wing + Cross-Gable Right Wing + Dormer)
  const addGableWing = (
    cx: number,
    baseY: number,
    cz: number,
    spanW: number,
    lengthD: number,
    peakH: number,
    rotY = 0,
  ) => {
    const wing = new THREE.Group();
    wing.position.set(cx, baseY, cz);
    wing.rotation.y = rotY;

    // Triangular front/back plaster gable infill with Tudor timber beams
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-spanW * 0.5, 0);
    gableShape.lineTo(spanW * 0.5, 0);
    gableShape.lineTo(0, peakH);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: lengthD - 0.16,
      bevelEnabled: false,
    });
    gableGeo.translate(0, 0, -(lengthD - 0.16) * 0.5);
    const gableMesh = new THREE.Mesh(gableGeo, plasterMat);
    gableMesh.castShadow = true;
    wing.add(gableMesh);

    // Timber cross-beams on the triangular front gable face with distinct Z offsets
    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, peakH * 0.9, 0.1), woodMat);
    kingPost.position.set(0, peakH * 0.45, lengthD * 0.5 - 0.04);
    const collarBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW * 0.56, 0.15, 0.12), woodMat);
    collarBeam.position.set(0, peakH * 0.36, lengthD * 0.5 - 0.02);
    wing.add(kingPost, collarBeam);

    // Two pitched terracotta roof slopes with tile ribs
    const slopeLen = Math.hypot(spanW * 0.54, peakH + 0.15);
    const slopeAng = Math.atan2(peakH, spanW * 0.5);
    [-1, 1].forEach((side) => {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen, 0.18, lengthD + 0.52),
        roofMat,
      );
      slab.position.set(side * spanW * 0.27, peakH * 0.5 + 0.04, 0);
      slab.rotation.z = -side * slopeAng;
      slab.castShadow = true;
      slab.receiveShadow = true;
      wing.add(slab);

      // Terracotta tile ridge ribs raised cleanly proud of the roof slab
      for (let r = 1; r <= 3; r++) {
        const t = r / 4;
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.11, lengthD + 0.56),
          roofTrimMat,
        );
        rib.position.set(side * spanW * 0.5 * t, peakH * (1 - t) + 0.16, 0);
        rib.rotation.z = -side * slopeAng;
        wing.add(rib);
      }

      // Heavy timber front bargeboard trim offset forward of gable face & meeting under ridge
      const barge = new THREE.Mesh(
        new THREE.BoxGeometry(slopeLen * 0.96, 0.15, 0.12),
        woodMat,
      );
      barge.position.set(side * spanW * 0.27, peakH * 0.5 - 0.02, lengthD * 0.5 + 0.28);
      barge.rotation.z = -side * slopeAng;
      wing.add(barge);
    });

    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, lengthD + 0.68, 8), roofTrimMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, peakH + 0.12, 0);
    wing.add(ridge);

    group.add(wing);
  };

  // Main front-facing left/center gable roof (facing +Z) & offset cross-gable (zero coplanar underside fighting)
  addGableWing(-0.68, 4.57, 0.04, 3.68, 4.22, 1.88, 0);
  addGableWing(1.28, 4.58, -0.08, 3.5, 2.6, 1.32, Math.PI / 2);

  // Cute front dormer window perched on the right roof slope
  const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.05), plasterMat);
  dormerBox.position.set(1.42, 5.2, 0.82);
  dormerBox.castShadow = true;
  const dormerWin = createDiamondWindow(0.58, 0.58, woodMat, windowMat, false);
  dormerWin.position.set(1.42, 5.2, 1.38);
  const dormerRoofL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 1.25), roofMat);
  dormerRoofL.position.set(1.16, 5.75, 0.84);
  dormerRoofL.rotation.z = 0.55;
  const dormerRoofR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 1.25), roofMat);
  dormerRoofR.position.set(1.68, 5.75, 0.84);
  dormerRoofR.rotation.z = -0.55;
  group.add(dormerBox, dormerWin, dormerRoofL, dormerRoofR);

  // 4. Tall Stone Brick Chimney on the Right Back Corner + Soft Smoke Puff
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.2, 0.72), stoneMat);
  chimney.position.set(1.88, 5.45, -1.05);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.88), stoneMat);
  chimneyCap.position.set(1.88, 6.58, -1.05);
  group.add(chimney, chimneyCap);

  [0, 1, 2].forEach((s) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16 + s * 0.06, 7, 6), smokeMat);
    puff.position.set(1.88 + s * 0.12, 6.86 + s * 0.28, -1.05 - s * 0.05);
    group.add(puff);
  });

  // 5. Overhanging Front-Left Timber Balcony (y = 2.48, x = -1.12, z = 2.45)
  const balW = 2.42;
  const balD = 0.92;
  const balX = -1.12;
  const balDeck = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.14, balD), woodMat);
  balDeck.position.set(balX, 2.46, 2.42);
  balDeck.castShadow = true;
  group.add(balDeck);

  // Angled heavy wooden corbel brackets supporting the balcony overhang
  [-2.1, -1.45, -0.78, -0.15].forEach((cx) => {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.96), woodMat);
    corbel.position.set(cx, 2.18, 2.26);
    corbel.rotation.x = -0.58;
    group.add(corbel);
  });

  // Cross-braced wooden railings + flower planter on balcony (shortened side rails avoid corner overlap)
  const frontRail = createXBalconySection(balW, 0.62, woodMat);
  frontRail.position.set(balX, 2.52, 2.84);
  const sideRailL = createXBalconySection(balD - 0.12, 0.62, woodMat);
  sideRailL.rotation.y = Math.PI / 2;
  sideRailL.position.set(balX - balW * 0.5 + 0.05, 2.52, 2.38);
  const sideRailR = createXBalconySection(balD - 0.12, 0.62, woodMat);
  sideRailR.rotation.y = Math.PI / 2;
  sideRailR.position.set(balX + balW * 0.5 - 0.05, 2.52, 2.38);
  const balFlowers = createFlowerTrough(woodMat, leafMat, flowerMat, 1.35);
  balFlowers.position.set(balX, 3.12, 2.86);
  group.add(frontRail, sideRailL, sideRailR, balFlowers);

  // Upper Balcony Window + Hanging Lantern
  const balWin = createDiamondWindow(0.95, 1.12, woodMat, windowMat, true);
  balWin.position.set(balX, 3.45, 2.08);
  const balLantern = createHangingLantern(ironMat, windowMat);
  balLantern.position.set(balX, 4.38, 2.24);
  group.add(balWin, balLantern);

  // Upper Right Windows (Front + Side) & Back Windows
  const upperFrontR = createDiamondWindow(0.76, 0.82, woodMat, windowMat, true);
  upperFrontR.position.set(1.52, 3.55, 2.08);
  const upperSideR = createDiamondWindow(0.72, 0.8, woodMat, windowMat, false);
  upperSideR.rotation.y = Math.PI / 2;
  upperSideR.position.set(2.48, 3.55, -0.15);
  const upperSideL = createDiamondWindow(0.72, 0.8, woodMat, windowMat, false);
  upperSideL.rotation.y = -Math.PI / 2;
  upperSideL.position.set(-2.48, 3.55, -0.15);
  group.add(upperFrontR, upperSideR, upperSideL);

  // Ground-floor left window + flower trough + cozy rustic wooden bench underneath
  const groundWinL = createDiamondWindow(0.98, 0.86, woodMat, windowMat, true);
  groundWinL.position.set(-1.35, 1.38, 2.02);
  const groundFlowerL = createFlowerTrough(woodMat, leafMat, flowerMat, 1.08);
  groundFlowerL.position.set(-1.35, 0.78, 2.08);
  const cornerLanternL = createHangingLantern(ironMat, windowMat);
  cornerLanternL.position.set(-2.46, 2.38, 2.38);
  group.add(groundWinL, groundFlowerL, cornerLanternL);

  if (options.isShop) {
    const bench = createWoodenBench(textures);
    bench.scale.set(0.78, 0.72, 0.72);
    bench.position.set(-1.35, 0.24, 2.48);
    group.add(bench);
  }

  // Back & Left Stone Ground-Floor Windows
  const backWin = createDiamondWindow(0.84, 0.78, woodMat, windowMat, false);
  backWin.rotation.y = Math.PI;
  backWin.position.set(-0.6, 1.36, -2.02);
  const leftGroundWin = createDiamondWindow(0.74, 0.74, woodMat, windowMat, false);
  leftGroundWin.rotation.y = -Math.PI / 2;
  leftGroundWin.position.set(-2.44, 1.36, -0.2);
  group.add(backWin, leftGroundWin);

  // Front Heavy Plank Door + Stone Steps & Porch Canopy
  const doorX = options.isShop ? -0.28 : 0.38;
  const porchW = 1.38;
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.16, 0.16, 0.88), stoneMat);
  step1.position.set(doorX, 0.08, 2.34);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(porchW - 0.04, 0.16, 0.56), stoneMat);
  step2.position.set(doorX, 0.24, 2.2);
  group.add(step1, step2);

  const medievalDoor = createMedievalArchedDoorMesh(textures, 'single', 0.98, 1.72, 0.14);
  medievalDoor.position.set(doorX, 0.32, 2.11);
  group.add(medievalDoor);

  // Pitched porch roof + ridge cap + timber posts + porch lantern
  const pPostL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.68, 0.11), woodMat);
  pPostL.position.set(doorX - 0.56, 1.14, 2.52);
  const pPostR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.68, 0.11), woodMat);
  pPostR.position.set(doorX + 0.56, 1.14, 2.52);
  const porchSlopeL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.94), roofMat);
  porchSlopeL.position.set(doorX - 0.35, 2.12, 2.32);
  porchSlopeL.rotation.z = 0.44;
  const porchSlopeR = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.94), roofMat);
  porchSlopeR.position.set(doorX + 0.35, 2.12, 2.32);
  porchSlopeR.rotation.z = -0.44;
  const porchRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.96, 6), roofTrimMat);
  porchRidge.rotation.x = Math.PI / 2;
  porchRidge.position.set(doorX, 2.31, 2.32);
  const porchLantern = createHangingLantern(ironMat, windowMat);
  porchLantern.position.set(doorX, 2.12, 2.52);
  group.add(pPostL, pPostR, porchSlopeL, porchSlopeR, porchRidge, porchLantern);

  return { group, woodMat, stoneMat, roofMat, ironMat, windowMat, leafMat, flowerMat };
}

export function createTwoStoryHouse(
  options: {
    wallHex?: number;
    roofHex?: number;
    trimHex?: number;
    accentHex?: number;
  },
  textures: ProceduralTextureSet,
): THREE.Group {
  const { group, woodMat, ironMat, roofMat, windowMat, leafMat, flowerMat } =
    buildMedievalTudorCottageCore(textures, {
      isShop: false,
      roofTint: options.roofHex ? new THREE.Color(options.roofHex).lerp(new THREE.Color(0xb84a32), 0.72).getHex() : 0xb84a32,
      plasterTint: options.wallHex ? new THREE.Color(options.wallHex).lerp(new THREE.Color(0xe8dcc8), 0.75).getHex() : 0xe8dcc8,
    });

  // Barrel & wooden crate beside front porch steps + climbing ivy vine
  const barrel = createRusticBarrel(woodMat, ironMat, 0.88);
  barrel.position.set(1.42, 0.24, 2.28);
  const crate = createWoodenCrate(textures, 0.44);
  crate.position.set(1.94, 0.24, 2.22);
  group.add(barrel, crate);

  // Side covered lean-to shed & right window matching house illustration
  const sideWinR = createDiamondWindow(0.72, 0.74, woodMat, windowMat, false);
  sideWinR.rotation.y = Math.PI / 2;
  sideWinR.position.set(2.44, 1.36, 0.25);
  const sideFlowerR = createFlowerTrough(woodMat, leafMat, flowerMat, 0.82);
  sideFlowerR.rotation.y = Math.PI / 2;
  sideFlowerR.position.set(2.48, 0.82, 0.25);
  group.add(sideWinR, sideFlowerR);

  const leanRoof = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 1.45), roofMat);
  leanRoof.position.set(2.68, 1.98, -0.92);
  leanRoof.rotation.z = -0.36;
  const leanPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.76, 0.1), woodMat);
  leanPost.position.set(2.98, 0.92, -1.42);
  const leanLantern = createHangingLantern(ironMat, windowMat);
  leanLantern.position.set(2.92, 1.84, -0.35);
  const sideBarrel = createRusticBarrel(woodMat, ironMat, 0.76);
  sideBarrel.position.set(2.74, 0.22, -0.98);
  group.add(leanRoof, leanPost, leanLantern, sideBarrel);

  // Climbing green ivy clusters on stone front-right wall
  [
    [1.18, 0.55, 2.02],
    [1.32, 0.95, 2.02],
    [1.55, 1.35, 2.02],
    [1.75, 1.72, 2.0],
    [-2.18, 0.52, 2.0],
    [-2.08, 0.92, 2.0],
  ].forEach(([ix, iy, iz]) => {
    const ivy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), leafMat);
    ivy.position.set(ix, iy, iz);
    group.add(ivy);
  });

  return mergeStaticGroupByMaterial(group);
}

export type TownShopKind = 'cafe' | 'restaurant' | 'locksmith' | 'market' | 'clothing' | 'blacksmith';

export function createTownShopBuilding(
  kind: TownShopKind,
  textures: ProceduralTextureSet,
): THREE.Group {
  const { group, woodMat, ironMat, windowMat, leafMat, flowerMat } =
    buildMedievalTudorCottageCore(textures, {
      isShop: true,
      roofTint: kind === 'blacksmith' ? 0x64748b : 0xb84a32,
      plasterTint: 0xe8dcc8,
    });

  // Left side barrel beside wooden bench (matching shop illustration)
  const leftBarrel = createRusticBarrel(woodMat, ironMat, 0.9);
  leftBarrel.position.set(-2.35, 0.24, 2.38);
  const midBarrel = createRusticBarrel(woodMat, ironMat, 0.72);
  midBarrel.position.set(-0.98, 0.24, 2.35);
  group.add(leftBarrel, midBarrel);

  // Right-side Open Market Stall Wing with Striped Red-and-Cream Awning
  const stallX = 1.62;
  const awnRed = new THREE.MeshStandardMaterial({
    color: kind === 'blacksmith' ? 0x334155 : 0xb93829,
    roughness: 0.74,
  });
  const awnCream = new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.74 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'cafe'
        ? 0x92400e
        : kind === 'restaurant'
          ? 0xa62626
          : kind === 'locksmith'
            ? 0x1d4ed8
            : kind === 'market'
              ? 0x15803d
              : kind === 'blacksmith'
                ? 0xb45309
                : 0x9d174d,
    roughness: 0.72,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.28,
    metalness: 0.78,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ef,
    roughness: 0.24,
    metalness: 0.86,
  });

  // Striped awning sloping from upper stone belt down over stall (0.312 width avoids edge Z-fighting)
  for (let i = 0; i < 8; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.312, 0.08, 1.38),
      i % 2 === 0 ? awnRed : awnCream,
    );
    strip.position.set(0.5 + i * 0.32, 2.26, 2.52);
    strip.rotation.x = 0.34;
    strip.castShadow = true;
    group.add(strip);
  }

  // Timber stall corner posts & display counter
  [0.54, 2.72].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.02, 0.11), woodMat);
    post.position.set(px, 1.15, 3.04);
    post.castShadow = true;
    group.add(post);
  });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.88, 0.65), woodMat);
  counter.position.set(stallX, 0.68, 2.66);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  if (kind === 'cafe') {
    const cafeGoods = createCafeCounterDisplayPair();
    cafeGoods.teaBox.position.set(stallX - 0.52, 1.12, 2.66);
    cafeGoods.teaBox.scale.setScalar(0.95);
    cafeGoods.lemonadePitcher.position.set(stallX + 0.52, 1.12, 2.66);
    cafeGoods.lemonadePitcher.scale.setScalar(0.95);
    group.add(cafeGoods.teaBox, cafeGoods.lemonadePitcher);
  }

  // Illuminated interior shelves stacked with colorful jars/bottles/wares
  const shelfBack = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.55, 0.08), woodMat);
  shelfBack.position.set(stallX, 1.25, 2.06);
  group.add(shelfBack);
  [1.22, 1.62].forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.06, 0.36), woodMat);
    shelf.position.set(stallX, sy, 2.24);
    group.add(shelf);
    const jarColors = [0x38bdf8, 0xfbbf24, 0xf43f5e, 0x34d399, 0xa855f7, 0xf97316];
    for (let j = 0; j < 6; j++) {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 0.2, 8),
        new THREE.MeshStandardMaterial({
          color: jarColors[(j + Math.round(sy * 3)) % jarColors.length],
          emissive: jarColors[(j + Math.round(sy * 3)) % jarColors.length],
          emissiveIntensity: 0.45,
          roughness: 0.2,
        }),
      );
      jar.position.set(stallX - 0.78 + j * 0.31, sy + 0.13, 2.28);
      group.add(jar);
    }
  });

  // Two hanging lanterns under the striped awning
  const stallLanternA = createHangingLantern(ironMat, windowMat);
  stallLanternA.position.set(1.08, 2.1, 2.86);
  const stallLanternB = createHangingLantern(ironMat, windowMat);
  stallLanternB.position.set(2.26, 2.1, 2.86);
  group.add(stallLanternA, stallLanternB);

  // Hanging fabric banner on stall left post
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.66, 0.04), bannerMat);
  banner.position.set(0.54, 1.62, 3.08);
  group.add(banner);

  if (kind === 'blacksmith') {
    // Iron Anvil on timber stump + Glowing Ember Hearth + Sword Display Rack
    const anvilStump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.42, 8), woodMat);
    anvilStump.position.set(0.95, 0.45, 3.24);
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.22), ironMat);
    anvilBase.position.set(0.95, 0.73, 3.24);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), ironMat);
    anvilTop.position.set(0.98, 0.87, 3.24);
    group.add(anvilStump, anvilBase, anvilTop);

    const swordRack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.12), woodMat);
    swordRack.position.set(2.05, 0.92, 3.24);
    group.add(swordRack);
    [-0.2, 0, 0.2].forEach((sx, i) => {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.72, 0.02),
        i === 1 ? goldMat : steelMat,
      );
      blade.position.set(2.05 + sx, 0.72, 3.26);
      blade.rotation.z = (i - 1) * 0.08;
      group.add(blade);
    });
  } else if (kind === 'clothing') {
    // Boutique showcase outside clothing shop: pastel hat/gift box display + folded velvet bolts
    const crate = createWoodenCrate(textures, 0.56);
    crate.position.set(0.94, 0.26, 3.24);
    group.add(crate);
    const giftMat = new THREE.MeshStandardMaterial({ color: 0xf9b4cf, roughness: 0.55 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xfff7fb, roughness: 0.5 });
    const gBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.26), giftMat);
    gBox.position.set(0.94, 0.92, 3.24);
    const gRib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.27), ribMat);
    gRib.position.set(0.94, 0.92, 3.24);
    group.add(gBox, gRib);

    const rollColors = [0xf472b6, 0x93c5fd, 0xc4a5f7];
    rollColors.forEach((col, i) => {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.36, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }),
      );
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(1.56, 0.36 + i * 0.14, 3.24);
      group.add(bolt);
    });
  } else {
    // Front street goods: produce crate, burlap sack, A-frame chalkboard & wooden market cart wheel
    const fruitCrate = createWoodenCrate(textures, 0.56);
    fruitCrate.position.set(0.94, 0.26, 3.24);
    group.add(fruitCrate);
    [
      [0.84, 0xef4444],
      [0.98, 0xf97316],
      [1.06, 0x22c55e],
    ].forEach(([ax, col]) => {
      const fruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }),
      );
      fruit.position.set(ax, 0.84, 3.24);
      group.add(fruit);
    });

    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xc8ad82, roughness: 0.95 }),
    );
    sack.scale.set(0.9, 1.25, 0.85);
    sack.position.set(1.42, 0.48, 3.26);
    group.add(sack);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.68, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }),
    );
    board.position.set(1.92, 0.58, 3.3);
    board.rotation.x = -0.14;
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.74, 0.04), woodMat);
    boardFrame.position.set(1.92, 0.58, 3.28);
    boardFrame.rotation.x = -0.14;
    group.add(boardFrame, board);

    const cartWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 7, 14), woodMat);
    cartWheel.rotation.y = Math.PI / 2;
    cartWheel.position.set(2.74, 0.46, 3.16);
    const cartPlanter = createFlowerTrough(woodMat, leafMat, flowerMat, 0.65);
    cartPlanter.position.set(2.44, 0.62, 3.06);
    group.add(cartWheel, cartPlanter);
  }

  // Swinging Right-Corner Timber Bracket Signboard + Craft Shop Emblem
  const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.09), woodMat);
  signArm.position.set(2.84, 2.84, 2.02);
  const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.07), woodMat);
  signPlate.position.set(2.96, 2.42, 2.02);
  group.add(signArm, signPlate);

  if (kind === 'cafe') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.22, 10), awnCream);
    cup.position.set(2.96, 2.43, 2.09);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.04, 10), goldMat);
    saucer.position.set(2.96, 2.31, 2.09);
    group.add(cup, saucer);
  } else if (kind === 'restaurant') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), goldMat);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(2.96, 2.42, 2.08);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      goldMat,
    );
    dome.position.set(2.96, 2.42, 2.09);
    group.add(plate, dome);
  } else if (kind === 'locksmith') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 8, 14), goldMat);
    bow.position.set(2.8, 2.42, 2.09);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), goldMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(3.04, 2.42, 2.09);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.04), goldMat);
    tooth.position.set(3.16, 2.36, 2.09);
    group.add(bow, shaft, tooth);
  } else if (kind === 'market') {
    const melon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.45 }),
    );
    melon.position.set(2.96, 2.42, 2.09);
    group.add(melon);
  } else if (kind === 'blacksmith') {
    const sBlade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.42, 0.03), steelMat);
    sBlade.position.set(2.96, 2.46, 2.09);
    sBlade.rotation.z = -0.35;
    const sGuard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.04), goldMat);
    sGuard.position.set(2.89, 2.34, 2.09);
    sGuard.rotation.z = -0.35;
    group.add(sBlade, sGuard);
  } else if (kind === 'clothing') {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12, Math.PI * 1.3), goldMat);
    hook.position.set(2.96, 2.52, 2.09);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.035), goldMat);
    barL.position.set(2.84, 2.4, 2.09);
    barL.rotation.z = 0.42;
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.035), goldMat);
    barR.position.set(3.08, 2.4, 2.09);
    barR.rotation.z = -0.42;
    group.add(hook, barL, barR);
  }

  return mergeStaticGroupByMaterial(group);
}

export function createHarborVessel(
  textures: ProceduralTextureSet,
  hullColor: number,
  cabinColor: number,
  scale = 1,
): THREE.Group {
  const group = new THREE.Group();
  const oakHullMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    color: 0x6b3e1f,
    roughness: 0.76,
  });
  const coloredPaintMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hullColor).lerp(new THREE.Color(cabinColor), 0.16),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const mastWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x8b562b,
    roughness: 0.74,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6ad38,
    roughness: 0.28,
    metalness: 0.80,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
  });
  const darkRopeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1d,
    roughness: 0.88,
  });

  // Curved planked oak lower galleon hull (+Z prow, -Z stern)
  const shape = new THREE.Shape();
  shape.moveTo(0, 4.15);
  shape.quadraticCurveTo(1.36, 2.25, 1.30, -2.4);
  shape.lineTo(0.98, -3.55);
  shape.lineTo(-0.98, -3.55);
  shape.lineTo(-1.30, -2.4);
  shape.quadraticCurveTo(-1.36, 2.25, 0, 4.15);

  const hullGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.08,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 1.08, 0);
  const hull = new THREE.Mesh(hullGeo, oakHullMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Colored upper hull gunwale band + golden trim cap
  const coloredBandGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false });
  coloredBandGeo.rotateX(Math.PI / 2);
  coloredBandGeo.scale(1.06, 1.0, 1.03);
  coloredBandGeo.translate(0, 1.32, 0);
  group.add(new THREE.Mesh(coloredBandGeo, coloredPaintMat));

  const goldRailGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  goldRailGeo.rotateX(Math.PI / 2);
  goldRailGeo.scale(1.08, 1.0, 1.04);
  goldRailGeo.translate(0, 1.40, 0);
  group.add(new THREE.Mesh(goldRailGeo, goldTrimMat));

  // Teak deck inside gunwales
  const deckGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  deckGeo.scale(0.88, 1.0, 0.92);
  deckGeo.translate(0, 1.44, 0);
  const deck = new THREE.Mesh(deckGeo, mastWoodMat);
  deck.receiveShadow = true;
  group.add(deck);

  // Framed square gunports along both sides
  ([-1, 1] as const).forEach((side) => {
    [-2.4, -1.35, -0.3, 0.75, 1.75].forEach((gz) => {
      const xW = gz > 1.2 ? 1.24 : 1.38;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.26), goldTrimMat);
      frame.position.set(side * xW, 1.15, gz);
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.18), darkRopeMat);
      port.position.set(side * (xW + 0.01), 1.15, gz);
      group.add(frame, port);
    });
  });

  // Raised Aft Quarterdeck / Stern Castle + Glowing Gallery Windows
  const quarterDeck = createSmoothRoundedBoxMesh(2.05, 0.62, 2.15, 0.10, coloredPaintMat, 2);
  quarterDeck.position.set(0, 1.68, -2.15);
  const sternWin = createSmoothRoundedBoxMesh(1.62, 0.28, 0.14, 0.05, winMat, 2);
  sternWin.position.set(0, 1.76, -3.22);
  const quarterTrim = createSmoothRoundedBoxMesh(2.14, 0.10, 2.24, 0.05, goldTrimMat, 2);
  quarterTrim.position.set(0, 2.02, -2.15);
  group.add(quarterDeck, sternWin, quarterTrim);

  // Raised Bow Forecastle + Golden Figurehead + Bowsprit Spar & Jib Sail
  const forecastle = createSmoothRoundedBoxMesh(1.75, 0.44, 1.45, 0.10, coloredPaintMat, 2);
  forecastle.position.set(0, 1.56, 2.15);
  const figurehead = new THREE.Mesh(new THREE.SphereGeometry(0.20, 10, 8), goldTrimMat);
  figurehead.scale.set(0.75, 1.35, 1.45);
  figurehead.position.set(0, 1.34, 4.05);
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 2.45, 8), mastWoodMat);
  bowsprit.position.set(0, 1.92, 4.55);
  bowsprit.rotation.x = Math.PI * 0.39;
  const jibShape = new THREE.Shape();
  jibShape.moveTo(0, 0);
  jibShape.lineTo(1.5, -0.45);
  jibShape.lineTo(0.2, 1.35);
  jibShape.closePath();
  const jibSail = new THREE.Mesh(new THREE.ShapeGeometry(jibShape), sailMat);
  jibSail.rotation.y = Math.PI / 2;
  jibSail.position.set(0, 2.35, 3.25);
  group.add(forecastle, figurehead, bowsprit, jibSail);

  // 3 Tall Masts (Foremast, Mainmast, Mizzenmast) with Colored Billowing Square Sails & Masthead Pennants
  const mastConfigs: [number, number, number, number, number, number, number][] = [
    [1.85, 1.65, 3.85, 1.45, 0.98, 1.75, 1.15],
    [-0.15, 1.44, 4.85, 1.82, 1.22, 2.18, 1.44],
    [-2.25, 1.98, 3.45, 1.25, 0.85, 1.50, 1.00],
  ];
  mastConfigs.forEach(([mz, baseY, h, uw, uh, lw, lh]) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, h, 8), mastWoodMat);
    mast.position.set(0, baseY + h * 0.5, mz);
    mast.castShadow = true;
    const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.16, 10), mastWoodMat);
    nest.position.set(0, baseY + h * 0.66, mz);
    group.add(mast, nest);

    const lowY = baseY + h * 0.50;
    const lowYard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, lw + 0.26, 6), mastWoodMat);
    lowYard.rotation.z = Math.PI / 2;
    lowYard.position.set(0, lowY, mz);
    const lowSail = new THREE.Mesh(createBillowingSquareSailGeo(lw, lh, 0.32), sailMat);
    lowSail.position.set(0, lowY - lh * 0.48, mz + 0.08);
    lowSail.castShadow = true;
    group.add(lowYard, lowSail);

    const upY = baseY + h * 0.84;
    const upYard = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, uw + 0.22, 6), mastWoodMat);
    upYard.rotation.z = Math.PI / 2;
    upYard.position.set(0, upY, mz);
    const upSail = new THREE.Mesh(createBillowingSquareSailGeo(uw, uh, 0.24), sailMat);
    upSail.position.set(0, upY - uh * 0.48, mz + 0.07);
    upSail.castShadow = true;
    group.add(upYard, upSail);

    // Matching colored top pennant flag
    const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.34, 3, 2), coloredPaintMat);
    pennant.rotation.y = Math.PI / 2;
    pennant.position.set(0, baseY + h - 0.18, mz - 0.48);
    group.add(pennant);

    // Side shroud stays
    [-1.12, 1.12].forEach((sx) => {
      const sy = baseY + h * 0.66;
      const stayLen = Math.hypot(sx, sy - 1.44);
      const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, stayLen, 4), darkRopeMat);
      stay.position.set(sx * 0.52, (sy + 1.44) * 0.5, mz);
      stay.rotation.z = Math.atan2(sx, sy - 1.44);
      group.add(stay);
    });
  });

  const mergedVessel = mergeStaticGroupByMaterial(group);
  mergedVessel.scale.setScalar(scale);
  return mergedVessel;
}

export function createVintageCameraModel(textures?: ProceduralTextureSet): THREE.Group {
  const cam = new THREE.Group();

  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures?.woodPlank ?? null,
    color: 0x5c361e,
    roughness: 0.72,
    metalness: 0.05,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2619,
    roughness: 0.82,
    metalness: 0.04,
  });
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x5e341c,
    roughness: 0.75,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99a3c,
    roughness: 0.30,
    metalness: 0.84,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1d2024,
    roughness: 0.36,
    metalness: 0.72,
  });
  const lensGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x6ba4d4,
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    emissive: 0x14283d,
    emissiveIntensity: 0.25,
  });

  // Main rear walnut box (facing +Z with lens forward, +Y up)
  const rearBox = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.125, 0.088), walnutMat);
  rearBox.position.set(0, 0, -0.044);
  cam.add(rearBox);

  // Lower extendable walnut baseboard rail under bellows
  const baseBoard = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.014, 0.112), walnutMat);
  baseBoard.position.set(0, -0.058, 0.050);
  cam.add(baseBoard);

  // Aged brass corner brackets & rivets on rear wooden housing & front rail
  const corners: [number, number, number][] = [
    [-0.062, 0.056, -0.002],
    [0.062, 0.056, -0.002],
    [-0.062, -0.056, -0.002],
    [0.062, -0.056, -0.002],
    [-0.062, 0.056, -0.084],
    [0.062, 0.056, -0.084],
    [-0.062, -0.056, -0.084],
    [0.062, -0.056, -0.084],
  ];
  corners.forEach(([cx, cy, cz]) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.016), brassMat);
    cap.position.set(cx, cy, cz);
    cam.add(cap);
  });
  [-0.061, 0.061].forEach((cx) => {
    const frontRailCap = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.018, 0.020), brassMat);
    frontRailCap.position.set(cx, -0.058, 0.098);
    cam.add(frontRailCap);
  });

  // Side fleur-de-lis stylized brass crests (diamond + side petals)
  [-0.069, 0.069].forEach((sx) => {
    const centerSpear = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), brassMat);
    centerSpear.scale.set(0.32, 1.35, 0.72);
    centerSpear.position.set(sx, 0.004, -0.044);
    const leftScroll = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.003, 6, 10, Math.PI * 1.4), brassMat);
    leftScroll.rotation.y = Math.PI / 2;
    leftScroll.position.set(sx, -0.006, -0.055);
    const rightScroll = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.003, 6, 10, Math.PI * 1.4), brassMat);
    rightScroll.rotation.y = Math.PI / 2;
    rightScroll.position.set(sx, -0.006, -0.033);
    cam.add(centerSpear, leftScroll, rightScroll);
  });

  // Side brass folding support struts connecting rear housing to front lens standard
  [-0.067, 0.067].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.010, 0.088), brassMat);
    strut.position.set(sx, -0.030, 0.042);
    strut.rotation.x = 0.56;
    cam.add(strut);
  });

  // Accordion pleated dark-brown leather bellows (5 layered folds)
  for (let i = 0; i < 5; i++) {
    const zPos = 0.012 + i * 0.015;
    const taper = 1 - i * 0.035;
    const outerFold = new THREE.Mesh(
      new THREE.BoxGeometry(0.112 * taper, 0.098 * taper, 0.009),
      leatherMat,
    );
    outerFold.position.set(0, -0.002, zPos);
    const innerCrease = new THREE.Mesh(
      new THREE.BoxGeometry(0.100 * taper, 0.086 * taper, 0.007),
      darkMetalMat,
    );
    innerCrease.position.set(0, -0.002, zPos + 0.007);
    cam.add(outerFold, innerCrease);
  }

  // Front brass lens board + multi-stepped lens barrel + glass optic
  const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.094, 0.012), brassMat);
  frontBoard.position.set(0, -0.002, 0.088);
  cam.add(frontBoard);

  const lensBaseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.016, 18), brassMat);
  lensBaseRing.rotation.x = Math.PI / 2;
  lensBaseRing.position.set(0, -0.002, 0.100);
  const lensBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.024, 18), brassMat);
  lensBarrel.rotation.x = Math.PI / 2;
  lensBarrel.position.set(0, -0.002, 0.115);
  const lensInnerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.010, 16), darkMetalMat);
  lensInnerRim.rotation.x = Math.PI / 2;
  lensInnerRim.position.set(0, -0.002, 0.123);
  const lensGlass = new THREE.Mesh(new THREE.SphereGeometry(0.020, 14, 10), lensGlassMat);
  lensGlass.scale.set(1, 1, 0.35);
  lensGlass.position.set(0, -0.002, 0.125);
  cam.add(lensBaseRing, lensBarrel, lensInnerRim, lensGlass);

  // Top brass box optical viewfinder + knurled brass shutter dial
  const vfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.030, 0.030), brassMat);
  vfFrame.position.set(0.026, 0.077, -0.015);
  const vfGlass = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.020, 0.032), lensGlassMat);
  vfGlass.position.set(0.026, 0.077, -0.015);
  const shutterDial = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.016, 12), brassMat);
  shutterDial.position.set(-0.032, 0.070, -0.014);
  cam.add(vfFrame, vfGlass, shutterDial);

  // Arched leather carrying handle strap with brass rivets across top
  const strapCurve = new THREE.TorusGeometry(0.044, 0.007, 6, 14, Math.PI);
  const strapMesh = new THREE.Mesh(strapCurve, strapMat);
  strapMesh.rotation.y = Math.PI / 2;
  strapMesh.scale.set(1.0, 0.72, 1.35);
  strapMesh.position.set(-0.018, 0.064, -0.046);
  const rivetF = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), brassMat);
  rivetF.position.set(-0.018, 0.066, -0.004);
  const rivetB = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), brassMat);
  rivetB.position.set(-0.018, 0.066, -0.086);
  cam.add(strapMesh, rivetF, rivetB);

  return cam;
}

export interface UnderRepairHouseResult {
  group: THREE.Group;
  localColliders: {
    cx: number;
    cz: number;
    halfW: number;
    halfD: number;
    height: number;
    constructionOnly?: boolean;
  }[];
  lanternLights: THREE.PointLight[];
  setRepairStage: (stage: number) => void;
}

export function createUnderRepairHouse(textures: ProceduralTextureSet): UnderRepairHouseResult {
  const group = new THREE.Group();
  const localColliders: UnderRepairHouseResult['localColliders'] = [];
  const lanternLights: THREE.PointLight[] = [];

  const woodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      bumpMap: textures.woodBump,
      bumpScale: 0.04,
      color: 0x7c5838,
      roughness: 0.82,
    }),
    'wood',
    0x7c5838,
    0x855e3b,
  );
  const scaffoldWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x8f6b47,
      roughness: 0.86,
    }),
    'wood_flat',
    0x8f6b47,
    0x9b744d,
  );
  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.stoneRuin,
      color: 0xdfd4bf,
      roughness: 0.92,
    }),
    'plaster',
    0xdfd4bf,
    0xe6dac5,
  );
  const brickMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.stoneRuin,
      color: 0x9b6443,
      roughness: 0.90,
    }),
    'brick',
    0x9b6443,
    0xb06d47,
  );
  const stoneMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      bumpMap: textures.rockSurface,
      bumpScale: 0.08,
      color: 0x9ca3af,
      roughness: 0.88,
    }),
    'stone',
    0x9ca3af,
    0x8e96a3,
  );
  const tileMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_roof',
      map: textures.stoneRuin,
      color: 0xb94f35,
      roughness: 0.72,
    }),
    'roof',
    0xb94f35,
    0xc45338,
  );
  const clothMat = new THREE.MeshStandardMaterial({
    color: 0xd9cdb8,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xc29b61,
    roughness: 0.9,
  });
  const mortarMat = new THREE.MeshStandardMaterial({
    color: 0x9fa3a7,
    roughness: 0.65,
  });
  const metalBucketMat = new THREE.MeshStandardMaterial({
    color: 0x8d959e,
    roughness: 0.56,
    metalness: 0.35,
  });
  const darkWinMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.4,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  // 1. Cobblestone foundation & stepped front entrance stairs (facing +Z)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.92, 4.9), stoneMat);
  plinth.position.set(0, 0.46, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 1.0 - s * 0.24), stoneMat);
    step.position.set(-0.4, 0.09 + s * 0.17, 2.78 - s * 0.14);
    step.receiveShadow = true;
    group.add(step);
  }

  // 2. Main two-story cracked-plaster house shell + exposed brick/stone patches
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.2, 4.5), plasterMat);
  lowerBody.position.set(0, 1.9, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(6.75, 2.1, 4.7), plasterMat);
  upperBody.position.set(0, 3.85, 0);
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  group.add(upperBody);

  // Exposed brick masonry patches where plaster peeled off (hidden once nailed/patched at stage 2)
  const rawDamageGroup = new THREE.Group();
  const constructionGroup = new THREE.Group();
  const brickPatches: [number, number, number, number, number, number][] = [
    [0.65, 1.42, 2.24, 1.05, 1.35, 0.10],
    [-1.45, 1.55, 2.24, 0.95, 1.15, 0.10],
    [1.85, 1.65, 2.24, 1.15, 1.25, 0.10],
    [-1.85, 3.35, 2.34, 1.10, 0.90, 0.10],
    [1.65, 3.65, 2.34, 1.25, 1.10, 0.10],
    [3.24, 2.20, 0.45, 0.10, 1.65, 1.45],
  ];
  brickPatches.forEach(([px, py, pz, pw, ph, pd]) => {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), brickMat);
    patch.position.set(px, py, pz);
    rawDamageGroup.add(patch);
  });
  group.add(rawDamageGroup);

  // Heavy half-timber framing posts & cross beams
  [-3.25, -1.35, 0.45, 3.25].forEach((tx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.35, 0.18), woodMat);
    post.position.set(tx, 2.75, 2.32);
    group.add(post);
  });
  [2.82, 4.82].forEach((ty) => {
    const girt = new THREE.Mesh(new THREE.BoxGeometry(6.88, 0.20, 0.22), woodMat);
    girt.position.set(0, ty, 2.32);
    group.add(girt);
  });

  // Front medieval stone-arched oak door (offset cleanly ahead of front brick patches) + wall lantern
  const repairMedievalDoor = createMedievalArchedDoorMesh(textures, 'single', 1.44, 1.96, 0.16);
  repairMedievalDoor.position.set(-0.4, 0.48, 2.38);
  group.add(repairMedievalDoor);

  const wallLantern = createHangingLantern(
    new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.5, metalness: 0.7 }),
    lanternGlowMat,
  );
  wallLantern.position.set(-1.35, 1.98, 2.48);
  group.add(wallLantern);

  // Windows (dark mullioned interior repair look)
  const addRepairWindow = (wx: number, wy: number, wz: number, rotY = 0, w = 0.88, h = 0.92) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), darkWinMat);
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.11, 0.14), woodMat);
    trimTop.position.y = h * 0.5 + 0.04;
    const trimBot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.20, 0.12, 0.16), woodMat);
    trimBot.position.y = -h * 0.5 - 0.04;
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.10), woodMat);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.10), woodMat);
    wg.add(pane, trimTop, trimBot, mullionV, mullionH);
    group.add(wg);
  };
  addRepairWindow(-2.28, 1.62, 2.30, 0, 0.82, 0.86);
  addRepairWindow(1.52, 1.65, 2.30, 0, 0.96, 0.92);
  addRepairWindow(-0.40, 3.72, 2.38, 0, 1.05, 1.25);
  addRepairWindow(3.38, 1.68, 0.25, Math.PI / 2, 0.86, 0.90);
  addRepairWindow(-3.38, 1.68, 0.25, -Math.PI / 2, 0.86, 0.90);

  // Overhanging upper balcony directly over the entrance door
  const balW = 2.85;
  const balDeck = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.16, 1.05), woodMat);
  balDeck.position.set(-0.4, 2.94, 2.75);
  balDeck.castShadow = true;
  group.add(balDeck);
  [-1.65, -0.82, 0.02, 0.85].forEach((cx) => {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 1.05), woodMat);
    corbel.position.set(cx, 2.66, 2.55);
    corbel.rotation.x = -0.58;
    group.add(corbel);
  });
  const balFrontRail = createXBalconySection(balW, 0.68, woodMat);
  balFrontRail.position.set(-0.4, 3.00, 3.22);
  const balSideL = createXBalconySection(0.95, 0.68, woodMat);
  balSideL.rotation.y = Math.PI / 2;
  balSideL.position.set(-0.4 - balW * 0.5 + 0.06, 3.00, 2.74);
  const balSideR = createXBalconySection(0.95, 0.68, woodMat);
  balSideR.rotation.y = Math.PI / 2;
  balSideR.position.set(-0.4 + balW * 0.5 - 0.06, 3.00, 2.74);
  group.add(balFrontRail, balSideL, balSideR);

  // 3. Half-Repaired Gable Roof: Left slope terracotta tiled, Right slope exposed wooden rafters & battens!
  const roofBaseY = 4.90;
  const peakH = 2.15;
  const halfSpan = 3.65;
  const roofDepth = 5.45;
  const slopeLen = Math.hypot(halfSpan, peakH);
  const slopeAng = Math.atan2(peakH, halfSpan);

  // Front & back plaster gable triangles
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.38, 0);
  gableShape.lineTo(3.38, 0);
  gableShape.lineTo(0, peakH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 4.55, bevelEnabled: false });
  gableGeo.translate(0, 0, -2.275);
  const gableMesh = new THREE.Mesh(gableGeo, plasterMat);
  gableMesh.position.y = roofBaseY;
  gableMesh.castShadow = true;
  group.add(gableMesh);

  // Ridge beam extending full length
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, roofDepth), woodMat);
  ridgeBeam.position.set(0, roofBaseY + peakH, 0);
  group.add(ridgeBeam);

  // Left intact tiled roof slope (-X side)
  const leftDeck = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.16, roofDepth), woodMat);
  leftDeck.position.set(-halfSpan * 0.5, roofBaseY + peakH * 0.5, 0);
  leftDeck.rotation.z = slopeAng;
  leftDeck.castShadow = true;
  group.add(leftDeck);

  for (let row = 0; row < 5; row++) {
    const t = (row + 0.5) / 5;
    const tileCourse = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.13, roofDepth + 0.08), tileMat);
    tileCourse.position.set(-halfSpan * t, roofBaseY + peakH * (1 - t) + 0.13, 0);
    tileCourse.rotation.z = slopeAng;
    tileCourse.castShadow = true;
    group.add(tileCourse);
  }

  // Right under-repair slope (+X side): exposed timber rafters & horizontal purlins + sparse remaining tiles near back/eave
  const rafterCount = 8;
  for (let r = 0; r < rafterCount; r++) {
    const rz = THREE.MathUtils.lerp(-roofDepth * 0.46, roofDepth * 0.46, r / (rafterCount - 1));
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.13, 0.12), woodMat);
    rafter.position.set(halfSpan * 0.5, roofBaseY + peakH * 0.5, rz);
    rafter.rotation.z = -slopeAng;
    rafter.castShadow = true;
    group.add(rafter);
  }
  for (let p = 1; p <= 4; p++) {
    const t = p / 5;
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, roofDepth), scaffoldWoodMat);
    purlin.position.set(halfSpan * t, roofBaseY + peakH * (1 - t) + 0.09, 0);
    purlin.rotation.z = -slopeAng;
    group.add(purlin);
  }
  // Partial surviving terracotta tiles on rear right corner & lower eave edge
  const partialTileBack = new THREE.Mesh(new THREE.BoxGeometry(slopeLen * 0.62, 0.13, 1.55), tileMat);
  partialTileBack.position.set(halfSpan * 0.62, roofBaseY + peakH * 0.38 + 0.13, -1.9);
  partialTileBack.rotation.z = -slopeAng;
  const partialTileEave = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.13, roofDepth), tileMat);
  partialTileEave.position.set(halfSpan * 0.86, roofBaseY + peakH * 0.14 + 0.13, 0);
  partialTileEave.rotation.z = -slopeAng;
  group.add(partialTileBack, partialTileEave);

  // Tall cobblestone chimney poking out near ridge
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.05, 0.78), stoneMat);
  chimney.position.set(0.95, roofBaseY + peakH + 0.35, -0.75);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.18, 0.94), stoneMat);
  chimneyCap.position.set(0.95, roofBaseY + peakH + 1.42, -0.75);
  group.add(chimney, chimneyCap);

  // 4. Timber Scaffolding Poles, Rope Lashings, Draped Tarps & Leaning Wooden Ladder
  const addScaffoldPole = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, rad = 0.085) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, len, 7), scaffoldWoodMat);
    pole.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    pole.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(dx, dy, dz).normalize(),
    );
    pole.castShadow = true;
    constructionGroup.add(pole);
  };
  const addRopeKnot = (x: number, y: number, z: number) => {
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 8), ropeMat);
    knot.position.set(x, y, z);
    knot.rotation.x = Math.PI * 0.35;
    constructionGroup.add(knot);
  };

  // Front-right & right-side scaffolding bay
  const frontPolesX = [0.65, 2.35, 3.85];
  frontPolesX.forEach((px, idx) => {
    const topH = idx === 0 ? 5.6 : idx === 1 ? 5.8 : 5.3;
    addScaffoldPole(px, 0, 3.15, px, topH, 3.15, 0.09);
    addRopeKnot(px, 2.95, 3.15);
    addRopeKnot(px, 4.65, 3.15);
    addScaffoldPole(px, 2.95, 2.30, px, 2.95, 3.35, 0.07);
    addScaffoldPole(px, 4.65, 2.30, px, 4.65, 3.35, 0.07);
  });
  addScaffoldPole(0.45, 2.95, 3.15, 4.05, 2.95, 3.15, 0.075);
  addScaffoldPole(0.45, 4.65, 3.15, 4.05, 4.65, 3.15, 0.075);
  // Diagonal scaffold brace & catwalk planks
  addScaffoldPole(0.65, 0.25, 3.15, 2.35, 2.95, 3.15, 0.055);
  const catwalkFront = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.10, 0.72), scaffoldWoodMat);
  catwalkFront.position.set(2.25, 3.02, 2.75);
  catwalkFront.castShadow = true;
  constructionGroup.add(catwalkFront);

  // Right flank scaffolding
  [1.45, -0.55, -2.55].forEach((pz) => {
    addScaffoldPole(4.15, 0, pz, 4.15, 5.2, pz, 0.085);
    addRopeKnot(4.15, 2.95, pz);
    addScaffoldPole(3.35, 2.95, pz, 4.30, 2.95, pz, 0.068);
  });
  addScaffoldPole(4.15, 2.95, 3.20, 4.15, 2.95, -2.75, 0.072);
  addScaffoldPole(4.15, 4.55, 3.20, 4.15, 4.55, -2.75, 0.072);
  const catwalkRight = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.10, 5.8), scaffoldWoodMat);
  catwalkRight.position.set(3.75, 3.02, 0.25);
  constructionGroup.add(catwalkRight);

  // Left-side smaller scaffold frame + draped cloth sheet
  [-3.85, -4.05].forEach((px, i) => {
    const pz = i === 0 ? 2.65 : 0.45;
    addScaffoldPole(px, 0, pz, px, 4.3, pz, 0.08);
    addRopeKnot(px, 2.85, pz);
  });
  addScaffoldPole(-3.95, 2.85, 2.85, -3.95, 2.85, 0.25, 0.068);

  // Draped beige linen drop cloths over scaffolding rails
  const frontTarp = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.38, 4, 4), clothMat);
  frontTarp.position.set(1.50, 3.98, 3.22);
  frontTarp.rotation.x = -0.05;
  const sideTarp = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.45, 4, 4), clothMat);
  sideTarp.position.set(4.22, 2.25, -0.85);
  sideTarp.rotation.y = Math.PI / 2;
  const leftTarp = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.18, 4, 4), clothMat);
  leftTarp.position.set(-3.98, 2.30, 1.55);
  leftTarp.rotation.y = -Math.PI / 2;
  constructionGroup.add(frontTarp, sideTarp, leftTarp);

  // Leaning wooden ladder resting up to front-right scaffolding
  const ladder = new THREE.Group();
  ladder.position.set(2.35, 0, 3.65);
  ladder.rotation.x = -0.26;
  [-0.28, 0.28].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.55, 0.08), scaffoldWoodMat);
    rail.position.set(lx, 1.72, 0);
    ladder.add(rail);
  });
  for (let r = 0; r < 9; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), scaffoldWoodMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.34 + r * 0.36, 0);
    ladder.add(rung);
  }
  constructionGroup.add(ladder);

  // 5. Construction Yard Props Matching Reference Image
  // Left foreground: Wooden Barrel + Heavy Worktable + Speckled Bucket + Glowing Work Lantern
  const yardBarrel = createRusticBarrel(woodMat, metalBucketMat, 1.05);
  yardBarrel.position.set(-4.35, 0, 3.75);
  group.add(yardBarrel);

  const workTable = new THREE.Group();
  workTable.position.set(-2.95, 0, 4.45);
  const tblTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.95), scaffoldWoodMat);
  tblTop.position.y = 0.88;
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  workTable.add(tblTop);
  [
    [-0.74, -0.34, 0.16],
    [-0.74, 0.34, 0.16],
    [0.74, -0.34, -0.16],
    [0.74, 0.34, -0.16],
  ].forEach(([lx, lz, tilt]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.12), woodMat);
    leg.position.set(lx, 0.44, lz);
    leg.rotation.z = tilt;
    workTable.add(leg);
  });
  // Lantern on table
  const tblLanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 8), metalBucketMat);
  tblLanternBase.position.set(-0.35, 0.97, 0.10);
  const tblLanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.20, 8), lanternGlowMat);
  tblLanternGlass.position.set(-0.35, 1.10, 0.10);
  const tblLanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.09, 8), metalBucketMat);
  tblLanternCap.position.set(-0.35, 1.24, 0.10);
  workTable.add(tblLanternBase, tblLanternGlass, tblLanternCap);
  // Plaster bucket on table
  const tblBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.30, 10), metalBucketMat);
  tblBucket.position.set(0.32, 1.09, -0.05);
  workTable.add(tblBucket);
  group.add(workTable);

  // Two neat stacks of curved terracotta roof tiles in left front yard
  [
    [-3.65, 5.75, 0.25],
    [-2.45, 5.95, -0.35],
  ].forEach(([tx, tz, rot]) => {
    const stack = new THREE.Group();
    stack.position.set(tx, 0, tz);
    stack.rotation.y = rot;
    for (let layer = 0; layer < 5; layer++) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.88), tileMat);
      tile.position.set((layer % 2) * 0.03, 0.04 + layer * 0.085, 0);
      tile.castShadow = true;
      stack.add(tile);
    }
    group.add(stack);
  });

  // Center foreground: Wooden mortar mixing trough + shovel + mortar bucket
  const trough = new THREE.Group();
  trough.position.set(0.35, 0, 5.45);
  trough.rotation.y = 0.15;
  const troughBox = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.44, 0.92), scaffoldWoodMat);
  troughBox.position.y = 0.22;
  troughBox.castShadow = true;
  const troughMortar = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.76), mortarMat);
  troughMortar.position.y = 0.42;
  const shovelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.25, 6), woodMat);
  shovelHandle.position.set(0.28, 0.78, 0);
  shovelHandle.rotation.z = -0.58;
  trough.add(troughBox, troughMortar, shovelHandle);
  group.add(trough);

  const groundBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.38, 10), metalBucketMat);
  groundBucket.position.set(1.28, 0.19, 5.65);
  groundBucket.castShadow = true;
  const bucketMortar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 10), mortarMat);
  bucketMortar.position.set(1.28, 0.35, 5.65);
  group.add(groundBucket, bucketMortar);

  // Right foreground: Pile of building stone blocks + wooden crates + stacked squared lumber beams
  const stonePilePos: [number, number, number, number, number, number][] = [
    [2.55, 0.24, 4.95, 0.75, 0.48, 0.62],
    [3.28, 0.24, 4.82, 0.68, 0.46, 0.58],
    [2.90, 0.22, 5.55, 0.72, 0.44, 0.56],
    [3.65, 0.22, 5.45, 0.66, 0.44, 0.54],
    [2.88, 0.68, 5.05, 0.64, 0.42, 0.52],
    [3.38, 0.66, 5.15, 0.58, 0.40, 0.48],
    [3.12, 1.05, 5.10, 0.52, 0.36, 0.46],
  ];
  stonePilePos.forEach(([sx, sy, sz, sw, sh, sd], idx) => {
    const blk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), stoneMat);
    blk.scale.set(sw * 1.4, sh * 1.3, sd * 1.4);
    blk.position.set(sx, sy, sz);
    blk.rotation.set(idx * 0.4, idx * 0.9, idx * 0.25);
    blk.castShadow = true;
    group.add(blk);
  });

  // Wooden work crates & stacked squared lumber beams
  const crateA = createWoodenCrate(textures, 0.72);
  crateA.position.set(4.65, 0, 3.85);
  crateA.rotation.y = 0.28;
  const crateB = createWoodenCrate(textures, 0.56);
  crateB.position.set(4.55, 0.72, 3.82);
  crateB.rotation.y = -0.35;
  group.add(crateA, crateB);

  const lumberGroup = new THREE.Group();
  lumberGroup.position.set(4.65, 0, 5.45);
  lumberGroup.rotation.y = -0.22;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.20), scaffoldWoodMat);
      beam.position.set(0, 0.09 + row * 0.19, (col - 1) * 0.24);
      beam.castShadow = true;
      lumberGroup.add(beam);
    }
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.20), scaffoldWoodMat);
  topBeam.position.set(0.08, 0.47, -0.08);
  lumberGroup.add(topBeam);
  constructionGroup.add(lumberGroup);

  // Move ground debris stacks softly inside constructionGroup? Keep trough/bucket visible during construction only
  trough.removeFromParent();
  groundBucket.removeFromParent();
  bucketMortar.removeFromParent();
  constructionGroup.add(trough, groundBucket, bucketMortar);

  // Progressive Repair Stage Groups (1: Fresh timber planks/bracing, 2: Nailed oak shutters, 3: Fitted oak door, 4: Finished right roof slope)
  const freshOakMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    color: 0x6b4426,
    roughness: 0.72,
  });
  const ironStrapMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.42, metalness: 0.78 });
  const brassKnobMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.85 });

  const stage1PlanksGroup = new THREE.Group();
  [1.08, 2.74, 4.74].forEach((py) => {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(6.88, 0.16, 0.22), freshOakMat);
    trim.position.set(0, py, 2.34);
    stage1PlanksGroup.add(trim);
  });
  [
    [-2.35, 3.85, 0.55],
    [1.85, 3.85, -0.55],
    [-2.35, 1.85, -0.45],
    [1.85, 1.85, 0.45],
  ].forEach(([bx, by, rz]) => {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.14), freshOakMat);
    brace.position.set(bx, by, 2.37);
    brace.rotation.z = rz;
    stage1PlanksGroup.add(brace);
  });
  stage1PlanksGroup.visible = false;

  const stage2ShuttersGroup = new THREE.Group();
  [
    [-2.28, 1.62, 2.34, 0.44, 0.88, 0],
    [1.52, 1.65, 2.34, 0.50, 0.94, 0],
    [-0.40, 3.72, 2.42, 0.54, 1.24, 0],
  ].forEach(([wx, wy, wz, halfSpanW, shH]) => {
    ([-1, 1] as const).forEach((s) => {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.30, shH, 0.06), freshOakMat);
      shutter.position.set(wx + s * (halfSpanW + 0.16), wy, wz);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), ironStrapMat);
      strap.position.set(wx + s * (halfSpanW + 0.16), wy + shH * 0.22, wz);
      const strapB = strap.clone();
      strapB.position.y = wy - shH * 0.22;
      stage2ShuttersGroup.add(shutter, strap, strapB);
    });
  });
  stage2ShuttersGroup.visible = false;

  const stage3DoorGroup = new THREE.Group();
  stage3DoorGroup.position.set(-0.4, 0, 2.34);
  const finDoor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.82, 0.14), freshOakMat);
  finDoor.position.y = 1.42;
  const finFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 0.24), freshOakMat);
  finFrameTop.position.y = 2.38;
  [1.02, 1.82].forEach((hy) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.08, 0.17), ironStrapMat);
    strap.position.y = hy;
    stage3DoorGroup.add(strap);
  });
  const finRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 12), brassKnobMat);
  finRing.position.set(0.36, 1.38, 0.10);
  const porchAwning = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.10, 0.92), tileMat);
  porchAwning.position.set(0, 2.66, 0.44);
  porchAwning.rotation.x = 0.24;
  stage3DoorGroup.add(finDoor, finFrameTop, finRing, porchAwning);
  stage3DoorGroup.visible = false;

  const stage4RoofGroup = new THREE.Group();
  const rightFinishedDeck = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.16, roofDepth), freshOakMat);
  rightFinishedDeck.position.set(halfSpan * 0.5, roofBaseY + peakH * 0.5 + 0.02, 0);
  rightFinishedDeck.rotation.z = -slopeAng;
  rightFinishedDeck.castShadow = true;
  stage4RoofGroup.add(rightFinishedDeck);
  for (let row = 0; row < 5; row++) {
    const t = (row + 0.5) / 5;
    const tileCourse = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.13, roofDepth + 0.08), tileMat);
    tileCourse.position.set(halfSpan * t, roofBaseY + peakH * (1 - t) + 0.14, 0);
    tileCourse.rotation.z = -slopeAng;
    tileCourse.castShadow = true;
    tileCourse.receiveShadow = true;
    stage4RoofGroup.add(tileCourse);
  }
  const ridgeTile = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, roofDepth + 0.12), tileMat);
  ridgeTile.position.set(0, roofBaseY + peakH + 0.16, 0);
  stage4RoofGroup.add(ridgeTile);
  stage4RoofGroup.visible = false;

  // Subtle warm work-site PointLight (night glow on table & doorway lanterns)
  const yardGlow = new THREE.PointLight(0xffb454, 1.35, 13, 1.8);
  yardGlow.position.set(-1.8, 2.2, 4.1);
  lanternLights.push(yardGlow);

  // Solid collision box list covering main cottage + steps + scaffolding + yard props
  localColliders.push(
    { cx: 0, cz: 0, halfW: 3.52, halfD: 2.52, height: 6.2 },
    { cx: -0.4, cz: 2.86, halfW: 0.98, halfD: 0.56, height: 0.72 },
    { cx: 2.25, cz: 3.05, halfW: 1.72, halfD: 0.55, height: 5.8, constructionOnly: true },
    { cx: 2.35, cz: 3.65, halfW: 0.36, halfD: 0.48, height: 2.6, constructionOnly: true },
    { cx: 3.92, cz: 0.25, halfW: 0.45, halfD: 3.0, height: 5.2, constructionOnly: true },
    { cx: -3.95, cz: 1.55, halfW: 0.36, halfD: 1.32, height: 4.3, constructionOnly: true },
    { cx: -4.35, cz: 3.75, halfW: 0.42, halfD: 0.42, height: 1.05 },
    { cx: -2.95, cz: 4.45, halfW: 0.98, halfD: 0.54, height: 1.25 },
    { cx: -3.65, cz: 5.75, halfW: 0.44, halfD: 0.52, height: 0.75 },
    { cx: -2.45, cz: 5.95, halfW: 0.44, halfD: 0.52, height: 0.75 },
    { cx: 0.35, cz: 5.45, halfW: 0.74, halfD: 0.52, height: 0.85, constructionOnly: true },
    { cx: 1.28, cz: 5.65, halfW: 0.28, halfD: 0.28, height: 0.55, constructionOnly: true },
    { cx: 3.12, cz: 5.15, halfW: 0.95, halfD: 0.75, height: 1.35 },
    { cx: 4.62, cz: 3.84, halfW: 0.46, halfD: 0.46, height: 1.35 },
    { cx: 4.65, cz: 5.45, halfW: 0.94, halfD: 0.46, height: 0.75, constructionOnly: true },
  );

  // Detach dynamic groups before merging static base house cleanly per material
  rawDamageGroup.removeFromParent();
  const mergedStatic = mergeStaticGroupByMaterial(group);
  mergedStatic.add(
    yardGlow,
    rawDamageGroup,
    constructionGroup,
    stage1PlanksGroup,
    stage2ShuttersGroup,
    stage3DoorGroup,
    stage4RoofGroup,
  );

  const setRepairStage = (stage: number) => {
    stage1PlanksGroup.visible = stage >= 1;
    rawDamageGroup.visible = stage < 2;
    stage2ShuttersGroup.visible = stage >= 2;
    stage3DoorGroup.visible = stage >= 3;
    stage4RoofGroup.visible = stage >= 4;
    constructionGroup.visible = stage < 4;
    if (stage >= 4) {
      darkWinMat.color.setHex(0xffe19f);
      darkWinMat.emissive.setHex(0xffa93a);
      darkWinMat.emissiveIntensity = 1.15;
      yardGlow.intensity = 2.1;
    } else {
      darkWinMat.color.setHex(0x1e2530);
      darkWinMat.emissive.setHex(0x000000);
      darkWinMat.emissiveIntensity = 0;
      yardGlow.intensity = 1.35;
    }
  };

  return { group: mergedStatic, localColliders, lanternLights, setRepairStage };
}

// ============================================================================
// TAVERN RESTAURANT EXTERIOR & TELEPORTABLE INTERIOR + BEE STAFF + ELDER CARPENTER
// ============================================================================

function drawFleurDeLis(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  // Center spear petal
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.56);
  ctx.bezierCurveTo(size * 0.22, -size * 0.24, size * 0.16, size * 0.08, 0, size * 0.22);
  ctx.bezierCurveTo(-size * 0.16, size * 0.08, -size * 0.22, -size * 0.24, 0, -size * 0.56);
  ctx.fill();
  // Side curled petals
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(0, size * 0.14);
    ctx.bezierCurveTo(
      side * size * 0.16,
      -size * 0.16,
      side * size * 0.54,
      -size * 0.18,
      side * size * 0.44,
      size * 0.12,
    );
    ctx.bezierCurveTo(
      side * size * 0.36,
      size * 0.26,
      side * size * 0.14,
      size * 0.18,
      0,
      size * 0.22,
    );
    ctx.fill();
  });
  // Horizontal crossbar & base drop
  ctx.fillRect(-size * 0.26, size * 0.18, size * 0.52, size * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.50);
  ctx.lineTo(size * 0.11, size * 0.26);
  ctx.lineTo(-size * 0.11, size * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function createRestaurantSignTexture(withCutleryHeader = true): THREE.CanvasTexture {
  return getOrCreateCachedTex(`restaurant_sign_${withCutleryHeader}`, () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 224;
    const ctx = c.getContext('2d')!;
    // Rich carved oak background
    ctx.fillStyle = '#3e2111';
    ctx.fillRect(0, 0, 512, 224);
    for (let y = 0; y < 224; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(255,210,160,0.06)' : 'rgba(12,6,2,0.12)';
      ctx.fillRect(0, y, 512, 12);
    }
    // Gold filigree inner border
    ctx.strokeStyle = '#e5a93c';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 488, 200);
    ctx.strokeStyle = '#9a6518';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, 468, 180);

    if (withCutleryHeader) {
      // Fork & knife crest at top center
      ctx.fillStyle = '#f8d26a';
      ctx.fillRect(243, 30, 5, 44);
      ctx.fillRect(238, 30, 3, 18);
      ctx.fillRect(243, 30, 3, 18);
      ctx.fillRect(248, 30, 3, 18);
      ctx.beginPath();
      ctx.ellipse(264, 42, 6, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(262, 54, 4, 20);
    } else {
      drawFleurDeLis(ctx, 56, 112, 54, '#e5a93c');
      drawFleurDeLis(ctx, 456, 112, 54, '#e5a93c');
    }

    ctx.fillStyle = '#ffdf7e';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#1c0c04';
    ctx.shadowOffsetY = 4;
    ctx.fillText('Restaurant', 256, withCutleryHeader ? 136 : 114);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createTavernBannerTexture(showCutlery: boolean): THREE.CanvasTexture {
  return getOrCreateCachedTex(`tavern_banner_${showCutlery}`, () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#9c1c1c');
    grad.addColorStop(0.7, '#7e1414');
    grad.addColorStop(1, '#5d0d0d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    ctx.strokeStyle = '#e5b34b';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 228, 484);

    if (showCutlery) {
      // Large gold fork & knife emblem
      ctx.fillStyle = '#f8d26a';
      ctx.fillRect(98, 128, 12, 168);
      ctx.fillRect(84, 128, 8, 66);
      ctx.fillRect(99, 128, 8, 66);
      ctx.fillRect(114, 128, 8, 66);
      ctx.beginPath();
      ctx.moveTo(148, 128);
      ctx.quadraticCurveTo(176, 152, 162, 220);
      ctx.lineTo(148, 220);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(148, 218, 11, 78);
      drawFleurDeLis(ctx, 128, 375, 76, '#f8d26a');
    } else {
      drawFleurDeLis(ctx, 128, 240, 145, '#f8d26a');
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createMenuChalkboardTexture(detailed: boolean): THREE.CanvasTexture {
  return getOrCreateCachedTex(`menu_chalkboard_${detailed}`, () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1d1c1a';
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#d6a449';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, 236, 364);

    drawFleurDeLis(ctx, 128, 40, 34, '#e5b34b');
    ctx.fillStyle = '#f8ecd0';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Menu', 128, 86);

    if (detailed) {
      ctx.font = '22px Georgia, serif';
      ctx.textAlign = 'left';
      const items: [string, string][] = [
        ['Stew', '10'],
        ['Bread', '5'],
        ['Meat Pie', '12'],
        ['Soup', '7'],
        ['Ale', '8'],
      ];
      items.forEach(([name, price], i) => {
        const y = 148 + i * 44;
        ctx.fillStyle = '#f4e6c8';
        ctx.fillText(name, 26, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f6cb64';
        ctx.fillText(price, 230, y);
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(244,230,200,0.35)';
        ctx.fillRect(26, y + 10, 204, 1);
      });
    } else {
      ctx.strokeStyle = '#e7dcc5';
      ctx.lineWidth = 4;
      [168, 272].forEach((cy) => {
        ctx.beginPath();
        ctx.arc(128, cy, 34, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(82, cy + 4);
        ctx.lineTo(174, cy + 4);
        ctx.stroke();
        ctx.fillStyle = '#e7dcc5';
        ctx.beginPath();
        ctx.arc(128, cy - 38, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createRoundCutlerySignTexture(): THREE.CanvasTexture {
  return getOrCreateCachedTex('round_cutlery_sign', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#4c2814';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#e5ad42';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8d26a';
    ctx.fillRect(92, 68, 10, 120);
    ctx.fillRect(80, 68, 6, 48);
    ctx.fillRect(92, 68, 6, 48);
    ctx.fillRect(104, 68, 6, 48);
    ctx.beginPath();
    ctx.ellipse(156, 98, 16, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(150, 134, 12, 54);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createApronTexture(bgHex: string, frillWhite: boolean): THREE.CanvasTexture {
  return getOrCreateCachedTex(`apron_${bgHex}_${frillWhite}`, () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);
    if (frillWhite) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 226, 256, 30);
      for (let x = 0; x < 256; x += 24) {
        ctx.beginPath();
        ctx.arc(x + 12, 226, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawFleurDeLis(ctx, 128, 132, 92, '#d8a63c');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createStripedBeeLegTexture(): THREE.CanvasTexture {
  return getOrCreateCachedTex('striped_bee_leg', () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#f6b81d' : '#25170e';
      ctx.fillRect(0, i * 32, 128, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createGoldVeinedWingTexture(): THREE.CanvasTexture {
  return getOrCreateCachedTex('gold_veined_wing', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 192);
    const grad = ctx.createRadialGradient(36, 96, 14, 140, 96, 190);
    grad.addColorStop(0, 'rgba(235, 246, 255, 0.78)');
    grad.addColorStop(0.6, 'rgba(205, 228, 248, 0.56)');
    grad.addColorStop(1, 'rgba(255, 245, 220, 0.72)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(14, 108);
    ctx.bezierCurveTo(45, 16, 220, 8, 242, 72);
    ctx.bezierCurveTo(250, 128, 185, 178, 86, 166);
    ctx.bezierCurveTo(42, 160, 16, 132, 14, 108);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 178, 72, 0.92)';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.lineWidth = 2.8;
    const veins: [number, number, number, number, number, number][] = [
      [18, 105, 110, 48, 228, 62],
      [18, 108, 120, 92, 232, 108],
      [22, 114, 105, 138, 185, 154],
      [95, 58, 135, 76, 172, 52],
      [138, 94, 165, 118, 204, 132],
      [82, 118, 118, 142, 145, 164],
    ];
    veins.forEach(([x0, y0, cx, cy, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

function createOldBeeFaceTexture(): THREE.CanvasTexture {
  return getOrCreateCachedTex('old_bee_face', () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);
    const cx = 256;
    const eyeX = 94;
    const eyeY = 236;

    [-1, 1].forEach((side) => {
      const bx = cx + side * 124;
      const g = ctx.createRadialGradient(bx, 304, 4, bx, 304, 46);
      g.addColorStop(0, 'rgba(234, 88, 12, 0.32)');
      g.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, 304, 46, 0, Math.PI * 2);
      ctx.fill();
    });

    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeX;
      ctx.save();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - side * 52, eyeY - 62);
      ctx.quadraticCurveTo(ex, eyeY - 82, ex + side * 54, eyeY - 64);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 46, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a230b';
      ctx.beginPath();
      ctx.ellipse(ex - side * 4, eyeY + 3, 30, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#160902';
      ctx.beginPath();
      ctx.arc(ex - side * 4, eyeY + 3, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - side * 12, eyeY - 9, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b1c08';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 46, 42, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(cx, 282, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

export function createTavernRestaurantExterior(
  textures: ProceduralTextureSet,
  options?: { walkablePatio?: boolean; omitFrontDoorLeaf?: boolean },
): THREE.Group {
  const group = new THREE.Group();
  const walkablePatio = Boolean(options?.walkablePatio);
  const omitFrontDoorLeaf = Boolean(options?.omitFrontDoorLeaf);

  const stoneMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      bumpMap: textures.rockSurface,
      bumpScale: 0.055,
      color: 0xb6a997,
      roughness: 0.88,
    }),
    'stone',
    0xb6a997,
    0xa19686,
  );
  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xefe1c8,
      roughness: 0.84,
    }),
    'plaster',
    lightenHouseHex(0xefe1c8, 0.34),
    0xefe1c8,
  );
  const woodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      bumpMap: textures.woodBump,
      bumpScale: 0.04,
      color: 0x6b3e1f,
      roughness: 0.80,
    }),
    'wood',
    0x6b3e1f,
    0x784624,
  );
  const warmWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x8b522a,
      roughness: 0.78,
    }),
    'wood_flat',
    0x8b522a,
    0x985b30,
  );
  const roofMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_roof',
      color: 0x8e282a,
      roughness: 0.72,
    }),
    'roof',
    lightenHouseHex(0x8e282a, 0.28),
    0x8e282a,
  );
  const roofRidgeMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_roof',
      color: 0x67191c,
      roughness: 0.76,
    }),
    'roof',
    lightenHouseHex(0x67191c, 0.28),
    0x67191c,
  );
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.44,
    metalness: 0.74,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.30,
    metalness: 0.82,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffa732,
    emissiveIntensity: 0.92,
    roughness: 0.20,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.86,
  });
  const awnRedMat = new THREE.MeshStandardMaterial({ color: 0xa62022, roughness: 0.76 });
  const awnCreamMat = new THREE.MeshStandardMaterial({ color: 0xf5ecd6, roughness: 0.76 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.8 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xfcf6ea, roughness: 0.62 });
  const flowerPinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.62 });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.44,
    roughness: 1,
    depthWrite: false,
  });

  // 1. Cobblestone Base Terrace strictly under Main Tavern & Right Bay (zero overlap with wood patio or front steps!)
  const mainCx = 0.6;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 4.75), stoneMat);
  plinth.position.set(mainCx + 0.30, 0.14, -0.35);
  plinth.receiveShadow = true;
  group.add(plinth);

  const groundBody = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.35, 4.4), stoneMat);
  groundBody.position.set(mainCx, 1.44, -0.35);
  groundBody.castShadow = true;
  groundBody.receiveShadow = true;
  group.add(groundBody);

  // Corner stone quoins on ground floor
  [
    [mainCx - 2.95, -2.5],
    [mainCx + 2.95, -2.5],
    [mainCx - 2.95, 1.8],
    [mainCx + 2.95, 1.8],
  ].forEach(([qx, qz]) => {
    const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.32, 0.28), stoneMat);
    quoin.position.set(qx, 1.44, qz);
    group.add(quoin);
  });

  // Mid timber belt & overhanging half-timbered cream plaster upper floor
  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(6.36, 0.22, 4.72), woodMat);
  midBelt.position.set(mainCx, 2.68, -0.35);
  group.add(midBelt);

  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(6.14, 2.15, 4.52), plasterMat);
  upperBody.position.set(mainCx, 3.84, -0.35);
  upperBody.castShadow = true;
  upperBody.receiveShadow = true;
  group.add(upperBody);

  // Timber frame posts on upper floor
  [-3.08, -1.05, 1.05, 3.08].forEach((ox) => {
    const fp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.15, 0.14), woodMat);
    fp.position.set(mainCx + ox, 3.84, 1.92);
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.15, 0.14), woodMat);
    bp.position.set(mainCx + ox, 3.84, -2.62);
    group.add(fp, bp);
  });
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(6.38, 0.20, 4.74), woodMat);
  topBeam.position.set(mainCx, 4.96, -0.35);
  group.add(topBeam);

  // 2. Stepped Red Shingle Gable Roof (Main Left-Center Gable + Cross Gable + Dormer)
  const addRoofGable = (
    cx: number,
    baseY: number,
    cz: number,
    spanW: number,
    depthD: number,
    peakH: number,
    rotY = 0,
  ) => {
    const wing = new THREE.Group();
    wing.position.set(cx, baseY, cz);
    wing.rotation.y = rotY;
    const gShape = new THREE.Shape();
    gShape.moveTo(-spanW * 0.5, 0);
    gShape.lineTo(spanW * 0.5, 0);
    gShape.lineTo(0, peakH);
    gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: depthD - 0.18, bevelEnabled: false });
    gGeo.translate(0, 0, -(depthD - 0.18) * 0.5);
    const gMesh = new THREE.Mesh(gGeo, plasterMat);
    gMesh.castShadow = true;
    wing.add(gMesh);

    const kPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, peakH * 0.88, 0.1), woodMat);
    kPost.position.set(0, peakH * 0.44, depthD * 0.5 - 0.04);
    const cBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW * 0.58, 0.16, 0.12), woodMat);
    cBeam.position.set(0, peakH * 0.35, depthD * 0.5 - 0.02);
    wing.add(kPost, cBeam);

    const slopeLen = Math.hypot(spanW * 0.55, peakH + 0.16);
    const slopeAng = Math.atan2(peakH, spanW * 0.5);
    [-1, 1].forEach((side) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.20, depthD + 0.62), roofMat);
      slab.position.set(side * spanW * 0.275, peakH * 0.5 + 0.05, 0);
      slab.rotation.z = -side * slopeAng;
      slab.castShadow = true;
      slab.receiveShadow = true;
      wing.add(slab);

      for (let r = 1; r <= 3; r++) {
        const t = r / 4;
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.11, depthD + 0.66),
          roofRidgeMat,
        );
        rib.position.set(side * spanW * 0.5 * t, peakH * (1 - t) + 0.17, 0);
        rib.rotation.z = -side * slopeAng;
        wing.add(rib);
      }

      const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen * 0.96, 0.16, 0.14), woodMat);
      barge.position.set(side * spanW * 0.275, peakH * 0.5 - 0.01, depthD * 0.5 + 0.32);
      barge.rotation.z = -side * slopeAng;
      wing.add(barge);
    });

    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, depthD + 0.74, 8), roofRidgeMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, peakH + 0.15, 0);
    wing.add(ridge);
    group.add(wing);
  };

  addRoofGable(mainCx - 0.9, 4.96, -0.32, 4.35, 4.78, 2.25, 0);
  addRoofGable(mainCx + 1.45, 4.97, -0.45, 4.1, 3.15, 1.55, Math.PI / 2);

  // Dormer window on right roof slope
  const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 1.15), plasterMat);
  dormerBox.position.set(mainCx + 1.55, 5.65, 0.58);
  const dormerWin = createDiamondWindow(0.62, 0.62, woodMat, windowMat, false);
  dormerWin.position.set(mainCx + 1.55, 5.65, 1.18);
  const dRoofL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.13, 1.32), roofMat);
  dRoofL.position.set(mainCx + 1.28, 6.24, 0.60);
  dRoofL.rotation.z = 0.56;
  const dRoofR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.13, 1.32), roofMat);
  dRoofR.position.set(mainCx + 1.82, 6.24, 0.60);
  dRoofR.rotation.z = -0.56;
  group.add(dormerBox, dormerWin, dRoofL, dRoofR);

  // Tall Stone Chimney on back-right with chimney smoke puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.55, 0.84), stoneMat);
  chimney.position.set(mainCx + 2.25, 5.95, -1.65);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 1.02), stoneMat);
  chimneyCap.position.set(mainCx + 2.25, 7.25, -1.65);
  group.add(chimney, chimneyCap);
  [0, 1, 2].forEach((s) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.20 + s * 0.08, 7, 6), smokeMat);
    puff.position.set(mainCx + 2.25 + s * 0.12, 7.55 + s * 0.34, -1.65 - s * 0.08);
    group.add(puff);
  });

  // 3. Arched Stone Grand Doorway + Double Studded Oak Doors + Red Carpet Stairs
  const doorCx = mainCx + 0.35;
  const archFrame = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.16, 8, 16, Math.PI),
    stoneMat,
  );
  archFrame.position.set(doorCx, 1.72, 1.92);
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.55, 0.24), stoneMat);
  jambL.position.set(doorCx - 0.86, 0.98, 1.92);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.55, 0.24), stoneMat);
  jambR.position.set(doorCx + 0.86, 0.98, 1.92);
  if (!omitFrontDoorLeaf) {
    const doubleMedievalDoor = createMedievalArchedDoorMesh(textures, 'double', 2.04, 2.48, 0.16);
    doubleMedievalDoor.position.set(doorCx, 0.26, 2.04);
    group.add(doubleMedievalDoor);
  } else {
    group.add(archFrame, jambL, jambR);
  }

  // Stone front steps cleanly outside plinth (z > 2.025) + plush non-flickering Red Velvet Carpet Runner
  const stepSpecs: { z: number; h: number; w: number; riserZ: number; riserH: number; riserY: number }[] = [
    { z: 3.08, h: 0.11, w: 2.88, riserZ: 3.29, riserH: 0.08, riserY: 0.075 },
    { z: 2.66, h: 0.19, w: 2.64, riserZ: 2.87, riserH: 0.09, riserY: 0.165 },
    { z: 2.24, h: 0.28, w: 2.40, riserZ: 2.45, riserH: 0.09, riserY: 0.250 },
  ];
  stepSpecs.forEach((sp) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(sp.w, sp.h, 0.42), stoneMat);
    step.position.set(doorCx, sp.h * 0.5, sp.z);
    step.receiveShadow = true;
    const carpetTread = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.036, 0.44), carpetMat);
    carpetTread.position.set(doorCx, sp.h + 0.020, sp.z);
    const carpetRiser = new THREE.Mesh(new THREE.BoxGeometry(1.22, sp.riserH, 0.036), carpetMat);
    carpetRiser.position.set(doorCx, sp.riserY, sp.riserZ);
    group.add(step, carpetTread, carpetRiser);
  });
  // Top threshold mat sitting cleanly on plinth (plinth top = 0.28 -> mat bottom = 0.283)
  const thresholdCarpet = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.034, 0.30), carpetMat);
  thresholdCarpet.position.set(doorCx, 0.300, 1.98);
  // Lower sidewalk carpet runner (sidewalk top is 0.014 -> carpet bottom = 0.019, zero Z-fighting!)
  const lowerCarpet = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.036, 0.52), carpetMat);
  lowerCarpet.position.set(doorCx, 0.037, 3.55);
  group.add(thresholdCarpet, lowerCarpet);

  // Flanking glowing iron entrance lanterns
  const doorLanternL = createHangingLantern(ironMat, windowMat);
  doorLanternL.position.set(doorCx - 1.18, 2.38, 2.15);
  const doorLanternR = createHangingLantern(ironMat, windowMat);
  doorLanternR.position.set(doorCx + 1.18, 2.38, 2.15);
  group.add(doorLanternL, doorLanternR);

  // Carved "Restaurant" Wooden Signboard above doorway (CanvasTexture)
  const signTex = createRestaurantSignTexture(true);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.48 });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.38, 0.14), signMat);
  signBoard.position.set(doorCx, 3.12, 2.26);
  signBoard.castShadow = true;
  const signFrameTop = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.14, 0.18), brassMat);
  signFrameTop.position.set(doorCx, 3.82, 2.26);
  const signBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.65), woodMat);
  signBeam.position.set(doorCx, 3.94, 2.02);
  group.add(signBoard, signFrameTop, signBeam);

  // Vertical Crimson Cutlery & Fleur-de-lis Banner on Upper-Left Facade
  const bannerTex = createTavernBannerTexture(true);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const bannerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 8), woodMat);
  bannerRod.rotation.z = Math.PI / 2;
  bannerRod.position.set(mainCx - 1.55, 5.12, 2.18);
  const hangBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.85), bannerMat);
  hangBanner.position.set(mainCx - 1.55, 4.18, 2.19);
  group.add(bannerRod, hangBanner);

  // Front & Upper Windows + Flower Boxes + Climbing Green Foliage
  const frontLowWinL = createDiamondWindow(1.08, 0.98, woodMat, windowMat, false);
  frontLowWinL.position.set(mainCx - 1.75, 1.48, 1.88);
  const frontLowFlwL = createFlowerTrough(woodMat, leafMat, flowerPinkMat, 1.15);
  frontLowFlwL.position.set(mainCx - 1.75, 0.86, 1.98);
  const upperArchWin = createDiamondWindow(0.88, 1.12, woodMat, windowMat, false);
  upperArchWin.position.set(mainCx - 0.65, 4.12, 1.98);
  const ivyLeft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), leafMat);
  ivyLeft.scale.set(1.2, 0.9, 0.55);
  ivyLeft.position.set(mainCx - 0.55, 5.38, 2.05);
  const ivyRight = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), leafMat);
  ivyRight.position.set(mainCx + 2.75, 4.35, 1.98);
  const ivyRightFlw = createFlowerTrough(woodMat, leafMat, flowerMat, 0.95);
  ivyRightFlw.position.set(mainCx + 2.6, 2.95, 2.02);
  group.add(frontLowWinL, frontLowFlwL, upperArchWin, ivyLeft, ivyRight, ivyRightFlw);

  // 4. Right Side Bay Window, Barrels, Flower Cart & Swinging Round Cutlery Sign
  const bayStone = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 1.45), stoneMat);
  bayStone.position.set(mainCx + 3.42, 1.24, -0.15);
  const bayWin = createDiamondWindow(0.76, 0.88, woodMat, windowMat, false);
  bayWin.rotation.y = Math.PI / 2;
  bayWin.position.set(mainCx + 3.92, 1.54, -0.15);
  const bayRoof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.62, 4), roofMat);
  bayRoof.rotation.y = Math.PI / 4;
  bayRoof.position.set(mainCx + 3.45, 2.52, -0.15);
  group.add(bayStone, bayWin, bayRoof);

  const rightBarrelA = createRusticBarrel(warmWoodMat, ironMat, 1.0);
  rightBarrelA.position.set(doorCx + 1.48, 0.015, 2.38);
  const rightBarrelB = createRusticBarrel(warmWoodMat, ironMat, 1.15);
  rightBarrelB.position.set(mainCx + 3.72, 0.015, 2.05);
  const rightPlanter = createFlowerTrough(woodMat, leafMat, flowerMat, 0.92);
  rightPlanter.position.set(doorCx + 2.02, 0.015, 2.36);
  const cartWheel = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 7, 14), woodMat);
  cartWheel.rotation.y = Math.PI / 2;
  cartWheel.position.set(mainCx + 3.25, 0.56, 2.35);
  group.add(rightBarrelA, rightBarrelB, rightPlanter, cartWheel);

  // Hanging round wooden fork & knife sign on right corner
  const roundSignArm = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.10, 0.10), ironMat);
  roundSignArm.position.set(mainCx + 3.48, 3.25, 1.55);
  const roundSignMat = new THREE.MeshStandardMaterial({
    map: createRoundCutlerySignTexture(),
    roughness: 0.5,
  });
  const roundMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18), roundSignMat);
  roundMedallion.rotation.x = Math.PI / 2;
  roundMedallion.position.set(mainCx + 3.82, 2.72, 1.55);
  group.add(roundSignArm, roundMedallion);

  // 5. Left-Side Outdoor Patio Terrace strictly separated from stone plinth (zero Z-fighting planks!)
  const patioCx = -4.35;
  const patioW = 3.45;
  const patioD = 4.20;
  const patioTopY = 0.26;
  const patioFloor = new THREE.Mesh(new THREE.BoxGeometry(patioW, patioTopY, patioD), warmWoodMat);
  patioFloor.position.set(patioCx, patioTopY * 0.5, 0.82);
  patioFloor.receiveShadow = true;
  group.add(patioFloor);

  // Grounded Timber Pergola Posts, Header/Ledger Beams, Sloped Rafters, Knee Braces & Canopy
  const canopyBackZ = -0.92;
  const canopyFrontZ = 2.74;
  const canopyBackY = 2.96;
  const canopyFrontY = 2.16;
  const canopyMidZ = (canopyBackZ + canopyFrontZ) * 0.5;
  const canopyMidY = (canopyBackY + canopyFrontY) * 0.5;
  const canopySpanZ = canopyFrontZ - canopyBackZ;
  const canopyDropY = canopyBackY - canopyFrontY;
  const canopyPitch = Math.atan2(canopyDropY, canopySpanZ);
  const rafterLen = Math.hypot(canopySpanZ, canopyDropY) + 0.16;

  // Striped red & cream canvas canopy resting flush atop the timber rafters & beams
  for (let i = 0; i < 10; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.08, rafterLen + 0.08),
      i % 2 === 0 ? awnRedMat : awnCreamMat,
    );
    strip.position.set(patioCx - 1.64 + i * 0.365, canopyMidY + 0.09, canopyMidZ);
    strip.rotation.x = canopyPitch;
    strip.castShadow = true;
    group.add(strip);
  }

  // Front header beam + back wall ledger beam
  const frontHeaderBeam = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.16, 0.18), woodMat);
  frontHeaderBeam.position.set(-4.26, canopyFrontY - 0.02, canopyFrontZ);
  frontHeaderBeam.castShadow = true;
  const backLedgerBeam = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.16, 0.18), woodMat);
  backLedgerBeam.position.set(-4.26, canopyBackY - 0.02, canopyBackZ);
  group.add(frontHeaderBeam, backLedgerBeam);

  // Sloped timber rafters under the canopy (side beams + 3 intermediate rafters)
  [-5.95, -5.15, -4.35, -3.55, -2.62].forEach((rx, rIdx) => {
    const isOuter = rIdx === 0 || rIdx === 4;
    const rafter = new THREE.Mesh(
      new THREE.BoxGeometry(isOuter ? 0.16 : 0.11, isOuter ? 0.15 : 0.11, rafterLen),
      woodMat,
    );
    rafter.position.set(rx, canopyMidY - 0.02, canopyMidZ);
    rafter.rotation.x = canopyPitch;
    rafter.castShadow = true;
    group.add(rafter);
  });

  // Helper to place a grounded timber post with stone plinth base & optional diagonal knee braces
  const addPatioColumn = (px: number, pz: number, topY: number, braceSideX = 0, braceSideZ = 0) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), stoneMat);
    foot.position.set(px, patioTopY + 0.07, pz);
    const colH = topY - patioTopY;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, colH, 0.16), woodMat);
    col.position.set(px, patioTopY + colH * 0.5, pz);
    col.castShadow = true;
    group.add(foot, col);

    if (braceSideX !== 0) {
      const bX = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.58, 0.10), woodMat);
      bX.position.set(px + braceSideX * 0.22, topY - 0.28, pz);
      bX.rotation.z = -braceSideX * 0.78;
      group.add(bX);
    }
    if (braceSideZ !== 0) {
      const bZ = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.58, 0.10), woodMat);
      bZ.position.set(px, topY - 0.28, pz + braceSideZ * 0.22);
      bZ.rotation.x = braceSideZ * 0.78;
      group.add(bZ);
    }
  };

  // Front columns (-5.95, -4.35, -2.72) aligned cleanly under the front header beam
  [-5.95, -4.35, -2.72].forEach((px, idx) => {
    addPatioColumn(px, canopyFrontZ, canopyFrontY - 0.02, idx === 0 ? 1 : idx === 2 ? -1 : 0, -1);

    const lan = createHangingLantern(ironMat, windowMat);
    lan.position.set(px, 2.02, canopyFrontZ - 0.12);
    group.add(lan);

    if (idx === 0 || (!walkablePatio && idx < 2)) {
      const fBox = createFlowerTrough(woodMat, leafMat, flowerPinkMat, 1.25);
      fBox.position.set(px + 0.80, 0.93, 2.86);
      group.add(fBox);
    }
  });

  // Left-side mid & back-left corner wooden columns + right-back wall column so the canopy never floats
  addPatioColumn(-5.95, canopyMidZ, canopyMidY - 0.02, 0, 0);
  addPatioColumn(-5.95, canopyBackZ, canopyBackY - 0.02, 1, 1);
  addPatioColumn(-2.62, canopyBackZ, canopyBackY - 0.02, -1, 1);
  addPatioColumn(-2.62, 1.75, 2.38, 0, 0);

  const frontFence = createXBalconySection(walkablePatio ? 1.62 : patioW - 0.24, 0.68, woodMat);
  frontFence.position.set(walkablePatio ? -5.16 : patioCx, patioTopY, 2.82);
  const sideFence = createXBalconySection(patioD - 0.24, 0.68, woodMat);
  sideFence.rotation.y = Math.PI / 2;
  sideFence.position.set(patioCx - patioW * 0.5 + 0.12, patioTopY, 0.82);
  group.add(frontFence, sideFence);

  if (walkablePatio) {
    const entryStep = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.13, 0.48), warmWoodMat);
    entryStep.position.set(-3.52, 0.065, 3.16);
    entryStep.receiveShadow = true;
    group.add(entryStep);
  }

  // Two outdoor terrace dining tables & chairs resting cleanly on wooden patioFloor (patioTopY = 0.26)
  const patioTablesX = walkablePatio ? [-5.16, -3.56] : [-5.02, -3.62];
  const patioTableZ = walkablePatio ? 0.72 : 1.55;
  const patioChairOffset = walkablePatio ? 0.62 : 0.60;
  patioTablesX.forEach((tx) => {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.76), warmWoodMat);
    tbl.position.set(tx, 0.92, patioTableZ);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.64, 8), woodMat);
    leg.position.set(tx, 0.58, patioTableZ);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.78), carpetMat);
    cloth.position.set(tx, 0.968, patioTableZ);
    group.add(tbl, leg, cloth);

    if (walkablePatio) {
      [-1, 1].forEach((side) => {
        const cz = patioTableZ + side * patioChairOffset;
        const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), warmWoodMat);
        seatPad.position.set(tx, 0.65, cz);
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.32), carpetMat);
        cushion.position.set(tx, 0.695, cz);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.05), woodMat);
        back.position.set(tx, 0.84, cz + side * 0.16);
        group.add(seatPad, cushion, back);
        [
          [-0.14, -0.14],
          [0.14, -0.14],
          [-0.14, 0.14],
          [0.14, 0.14],
        ].forEach(([lx, lz]) => {
          const cLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.38, 0.045), woodMat);
          cLeg.position.set(tx + lx, 0.45, cz + lz);
          group.add(cLeg);
        });
      });
    } else {
      const chA = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), woodMat);
      chA.position.set(tx, 0.48, patioTableZ - patioChairOffset);
      const chB = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), woodMat);
      chB.position.set(tx, 0.48, patioTableZ + patioChairOffset);
      group.add(chA, chB);
    }
  });

  // Freestanding Wooden A-Frame "Menu" Chalkboard Stand out front
  const menuMat = new THREE.MeshStandardMaterial({
    map: createMenuChalkboardTexture(false),
    roughness: 0.75,
  });
  const aFrameBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.07), woodMat);
  aFrameBack.position.set(-2.15, 0.52, 3.06);
  aFrameBack.rotation.x = 0.18;
  const aFrameFront = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.04, 0.07), woodMat);
  aFrameFront.position.set(-2.15, 0.52, 3.24);
  aFrameFront.rotation.x = -0.18;
  const aFrameFace = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.86), menuMat);
  aFrameFace.position.set(-2.15, 0.53, 3.28);
  aFrameFace.rotation.x = -0.18;
  group.add(aFrameBack, aFrameFront, aFrameFace);

  return mergeStaticGroupByMaterial(group);
}

function createTavernLandscapePaintingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 175);
  sky.addColorStop(0, '#4f86c6');
  sky.addColorStop(0.6, '#93c5fd');
  sky.addColorStop(1, '#fde68a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 175);

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(385, 76, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4c6788';
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.lineTo(115, 98);
  ctx.lineTo(235, 152);
  ctx.lineTo(355, 84);
  ctx.lineTo(512, 160);
  ctx.lineTo(512, 175);
  ctx.closePath();
  ctx.fill();

  const meadow = ctx.createLinearGradient(0, 165, 0, 320);
  meadow.addColorStop(0, '#5a8f3d');
  meadow.addColorStop(1, '#2f5d22');
  ctx.fillStyle = meadow;
  ctx.fillRect(0, 165, 512, 155);

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(210, 172);
  ctx.quadraticCurveTo(285, 224, 150, 320);
  ctx.lineTo(235, 320);
  ctx.quadraticCurveTo(325, 224, 248, 172);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#9a8c7a';
  ctx.fillRect(218, 108, 66, 62);
  ctx.fillRect(204, 92, 20, 78);
  ctx.fillRect(276, 86, 22, 84);
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.moveTo(200, 92);
  ctx.lineTo(214, 68);
  ctx.lineTo(228, 92);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(272, 86);
  ctx.lineTo(287, 58);
  ctx.lineTo(302, 86);
  ctx.closePath();
  ctx.fill();

  const tex = getOrCreateCachedTex('tavern_landscape', () => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
  return tex;
}

function createKitchenSoupSignTexture(): THREE.CanvasTexture {
  return getOrCreateCachedTex('kitchen_soup_sign', () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#2b190d';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#d99e3a';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 228, 228);

    ctx.fillStyle = '#f3d285';
    ctx.beginPath();
    ctx.arc(128, 138, 56, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(62, 132, 132, 14);
    ctx.fillRect(46, 138, 18, 10);
    ctx.fillRect(192, 138, 18, 10);

    ctx.strokeStyle = '#f8e6b4';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    [-28, 0, 28].forEach((sx) => {
      ctx.beginPath();
      ctx.moveTo(128 + sx, 112);
      ctx.quadraticCurveTo(128 + sx - 10, 88, 128 + sx + 4, 66);
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

export function createMenuBookProp(): THREE.Group {
  const g = new THREE.Group();
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x3a1c12, roughness: 0.68 });
  const spineMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 });
  const pageMat = new THREE.MeshStandardMaterial({ color: 0xfef6e4, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.8,
  });

  const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.22), coverMat);
  leftCover.position.set(-0.082, 0.008, 0);
  leftCover.rotation.z = 0.22;
  const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.22), coverMat);
  rightCover.position.set(0.082, 0.008, 0);
  rightCover.rotation.z = -0.22;
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8), spineMat);
  spine.rotation.x = Math.PI / 2;
  spine.position.set(0, -0.006, 0);
  const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.012, 0.20), pageMat);
  leftPage.position.set(-0.078, 0.018, 0);
  leftPage.rotation.z = 0.22;
  const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.012, 0.20), pageMat);
  rightPage.position.set(0.078, 0.018, 0);
  rightPage.rotation.z = -0.22;
  const goldCrest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.005, 0.04), goldMat);
  goldCrest.position.set(0.082, 0.0, 0);
  goldCrest.rotation.z = -0.22;
  g.add(leftCover, rightCover, spine, leftPage, rightPage, goldCrest);
  return g;
}

export function createRestaurantDishMesh(dishId: RestaurantDishId): THREE.Group {
  const g = new THREE.Group();
  const woodBowlMat = new THREE.MeshStandardMaterial({ color: 0x7c4722, roughness: 0.68 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.42 });
  const crustMat = new THREE.MeshStandardMaterial({ color: 0xd98a2b, roughness: 0.64 });
  const meatMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.56 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x4ca62b, roughness: 0.72 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
  const ironBandMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.78,
  });

  if (dishId === 'stew' || dishId === 'soup' || dishId === 'salad') {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.09, 0.085, 14),
      woodBowlMat,
    );
    bowl.position.y = 0.045;
    g.add(bowl);
    const fillColor =
      dishId === 'stew' ? 0x9a3412 : dishId === 'soup' ? 0xfbbf24 : 0x65a30d;
    const fill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.125, 0.02, 14),
      new THREE.MeshStandardMaterial({ color: fillColor, roughness: 0.32 }),
    );
    fill.position.y = 0.078;
    g.add(fill);
    if (dishId === 'stew') {
      [
        [-0.04, -0.02],
        [0.04, 0.02],
        [0.0, 0.045],
      ].forEach(([cx, cz]) => {
        const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.042), meatMat);
        chunk.position.set(cx, 0.095, cz);
        g.add(chunk);
      });
      const herb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), greenMat);
      herb.position.set(0, 0.105, 0);
      g.add(herb);
    } else if (dishId === 'soup') {
      const garnish = new THREE.Mesh(new THREE.DodecahedronGeometry(0.025, 0), greenMat);
      garnish.position.set(0, 0.092, 0);
      g.add(garnish);
    } else {
      [
        [-0.04, 0.03, redMat],
        [0.04, -0.02, redMat],
        [0.02, 0.04, greenMat],
        [-0.03, -0.04, greenMat],
      ].forEach(([sx, sz, mat]) => {
        const item = new THREE.Mesh(
          new THREE.SphereGeometry(0.03, 7, 6),
          mat as THREE.Material,
        );
        item.position.set(sx as number, 0.095, sz as number);
        g.add(item);
      });
    }
  } else if (dishId === 'bread') {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.008, 0.24), creamMat);
    paper.position.y = 0.004;
    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), crustMat);
    loaf.scale.set(1.05, 0.68, 1.0);
    loaf.position.y = 0.055;
    g.add(paper, loaf);
  } else if (dishId === 'meat_pie') {
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.068, 14), ironBandMat);
    tin.position.y = 0.035;
    const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.145, 0.026, 14), crustMat);
    crust.position.y = 0.072;
    const pieFilling = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.08), meatMat);
    pieFilling.position.set(0.04, 0.064, 0.04);
    g.add(tin, crust, pieFilling);
  } else if (dishId === 'frothy_ale') {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.16, 12), woodBowlMat);
    mug.position.y = 0.08;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.071, 0.02, 12), ironBandMat);
    band.position.y = 0.045;
    const foam = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), creamMat);
    foam.scale.set(1.05, 0.58, 1.05);
    foam.position.y = 0.168;
    g.add(mug, band, foam);
  } else if (dishId === 'steak' || dishId === 'roast_chicken') {
    const board = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16),
      woodBowlMat,
    );
    board.position.y = 0.01;
    g.add(board);
    if (dishId === 'steak') {
      const steak = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.038, 0.11), meatMat);
      steak.position.set(-0.02, 0.038, 0);
      const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), redMat);
      tomato.position.set(0.08, 0.042, -0.04);
      const potato = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 6), crustMat);
      potato.position.set(0.08, 0.036, 0.04);
      g.add(steak, tomato, potato);
    } else {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), crustMat);
      body.scale.set(1.2, 0.85, 0.92);
      body.position.set(0, 0.07, 0);
      const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.06, 4, 6), crustMat);
      legL.rotation.z = 0.9;
      legL.position.set(0.08, 0.055, -0.05);
      const legR = legL.clone();
      legR.position.z = 0.05;
      const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.012, 10), greenMat);
      lettuce.position.y = 0.022;
      g.add(lettuce, body, legL, legR);
    }
  } else if (dishId === 'berry_cake') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.018, 14), plateMat);
    plate.position.y = 0.009;
    const sponge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.10), crustMat);
    sponge.position.y = 0.055;
    const jam = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.014, 0.102), redMat);
    jam.position.y = 0.055;
    const icing = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.022, 0.106), creamMat);
    icing.position.y = 0.098;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 6), redMat);
    berry.position.set(0.01, 0.122, 0);
    g.add(plate, sponge, jam, icing, berry);
  } else {
    // pancakes
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.115, 0.018, 14), plateMat);
    plate.position.y = 0.009;
    g.add(plate);
    [0.028, 0.05, 0.072].forEach((py) => {
      const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.018, 12), crustMat);
      cake.position.y = py;
      g.add(cake);
    });
    const butter = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.036), creamMat);
    butter.position.y = 0.09;
    g.add(butter);
  }

  return g;
}

export interface TavernTableRecord {
  id: string;
  x: number;
  z: number;
  menuBookMesh: THREE.Group;
  bellMesh: THREE.Group;
  bellX: number;
  bellY: number;
  bellZ: number;
}

export interface TavernSeatRecord {
  id: string;
  tableId: string;
  isStool: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  foodX: number;
  foodY: number;
  foodZ: number;
}

export interface TavernInteriorResult {
  group: THREE.Group;
  localColliders: WorldCollider[];
  flameMeshes: THREE.Mesh[];
  candleMeshes: THREE.Mesh[];
  lanternLights: THREE.PointLight[];
  tableSeats: TavernSeatRecord[];
  tables: TavernTableRecord[];
  kitchenDoorPivot: THREE.Group;
  kitchenDoorLocalPos: { x: number; z: number };
  kitchenPrepSpot: { x: number; z: number };
}

export function createTavernRestaurantInterior(
  textures: ProceduralTextureSet,
  worldOrigin: { x: number; y: number; z: number },
): TavernInteriorResult {
  const root = new THREE.Group();
  root.position.set(worldOrigin.x, worldOrigin.y, worldOrigin.z);

  const staticGroup = new THREE.Group();
  const localColliders: WorldCollider[] = [];
  const flameMeshes: THREE.Mesh[] = [];
  const candleMeshes: THREE.Mesh[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const tableSeats: TavernSeatRecord[] = [];
  const tables: TavernTableRecord[] = [];

  const floorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    color: 0x7b4a26,
    roughness: 0.70,
  });
  const kitchenTileMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoad,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    color: 0x9b8672,
    roughness: 0.78,
  });
  const beamWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x563018,
    roughness: 0.82,
  });
  const furnitureWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x8f562b,
    roughness: 0.72,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    bumpMap: textures.rockSurface,
    bumpScale: 0.06,
    color: 0xa4998b,
    roughness: 0.88,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.45,
    metalness: 0.76,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.25,
    metalness: 0.85,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.78,
  });
  const creamCandleMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.5,
    roughness: 0.45,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xff8a1e,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const skyWindowMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x60a5fa,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffa732,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const daisyLeafMat = new THREE.MeshStandardMaterial({ color: 0x3f8f45, roughness: 0.8 });
  const daisyPetalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc26d38,
    roughness: 0.34,
    metalness: 0.72,
  });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xb69564, roughness: 0.9 });
  const dishCeramicMat = new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.45 });

  // =========================================================================
  // 1. DINING HALL FLOOR, PERIMETER WALLS, TIMBER ROOF & CENTRAL CHANDELIER
  // =========================================================================
  const floorGeo = new THREE.PlaneGeometry(18.2, 18.2);
  const fUv = floorGeo.attributes.uv;
  for (let i = 0; i < fUv.count; i++) {
    fUv.setXY(i, fUv.getX(i) * 5, fUv.getY(i) * 5);
  }
  const floorMesh = new THREE.Mesh(floorGeo, floorWoodMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  staticGroup.add(floorMesh);

  const wallH = 6.2;
  // Ön Duvar (North, z = -9.0) & Arka Duvar (South, z = +9.0) & Sağ Duvar (East, x = +9.0)
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(18.4, wallH + 2.4, 0.5), stoneMat);
  northWall.position.set(0, (wallH + 2.4) * 0.5, -9.0);
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(18.4, wallH + 2.4, 0.5), stoneMat);
  southWall.position.set(0, (wallH + 2.4) * 0.5, 9.0);
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 18.4), stoneMat);
  eastWall.position.set(9.0, wallH * 0.5, 0);
  staticGroup.add(northWall, southWall, eastWall);

  // Sol Duvar (West, x = -9.0) WITH REAL DOORWAY GAP (z: 4.65..6.15, y: 0..2.45) & PASS-THROUGH HATCH (z: 1.5..3.2, y: 1.05..2.35)
  const westSegNorth = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 10.6), stoneMat);
  westSegNorth.position.set(-9.0, wallH * 0.5, -3.8); // z: -9.1 .. +1.5
  const westHatchLower = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.05, 1.7), stoneMat);
  westHatchLower.position.set(-9.0, 0.525, 2.35);
  const westHatchUpper = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH - 2.35, 1.7), stoneMat);
  westHatchUpper.position.set(-9.0, 2.35 + (wallH - 2.35) * 0.5, 2.35);
  const westHatchSill = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.10, 1.85), furnitureWoodMat);
  westHatchSill.position.set(-9.0, 1.05, 2.35);
  const westMidPillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 1.45), stoneMat);
  westMidPillar.position.set(-9.0, wallH * 0.5, 3.925); // z: 3.2 .. 4.65
  const westDoorHeader = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH - 2.45, 1.5), stoneMat);
  westDoorHeader.position.set(-9.0, 2.45 + (wallH - 2.45) * 0.5, 5.4);
  const westSegSouth = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 3.0), stoneMat);
  westSegSouth.position.set(-9.0, wallH * 0.5, 7.65); // z: 6.15 .. 9.15
  staticGroup.add(
    westSegNorth,
    westHatchLower,
    westHatchUpper,
    westHatchSill,
    westMidPillar,
    westDoorHeader,
    westSegSouth,
  );

  // Pitched Timber Ceiling & Heavy Oak Collar Trusses
  const roofSlopeLen = Math.hypot(9.4, 2.85);
  const roofAng = Math.atan2(2.85, 9.4);
  [-1, 1].forEach((side) => {
    const ceilingSlope = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeLen, 0.25, 18.4), beamWoodMat);
    ceilingSlope.position.set(side * 4.6, 6.95, 0);
    ceilingSlope.rotation.z = -side * roofAng;
    staticGroup.add(ceilingSlope);
  });
  [-6.2, -2.2, 1.8, 5.8].forEach((tz) => {
    const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.34, 0.32), beamWoodMat);
    tieBeam.position.set(0, 5.85, tz);
    staticGroup.add(tieBeam);
  });
  [-7.5, -3.5, 3.5, 7.5].forEach((pz) => {
    [-8.65, 8.65].forEach((px) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, 6.0, 0.38), beamWoodMat);
      col.position.set(px, 3.0, pz);
      staticGroup.add(col);
    });
  });

  // Central Wagon-Wheel Chandelier (12 Candles)
  const chGroup = new THREE.Group();
  chGroup.position.set(0, 5.15, -0.35);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.085, 8, 24), ironMat);
  wheelRing.rotation.x = Math.PI / 2;
  chGroup.add(wheelRing);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.75, 5), ironMat);
    chain.position.set(Math.cos(a) * 1.15, 0.85, Math.sin(a) * 1.15);
    chain.rotation.z = Math.cos(a) * 0.35;
    chain.rotation.x = -Math.sin(a) * 0.35;
    chGroup.add(chain);
  }
  staticGroup.add(chGroup);
  for (let c = 0; c < 12; c++) {
    const a = (c / 12) * Math.PI * 2;
    const cx = Math.cos(a) * 1.55;
    const cz = -0.35 + Math.sin(a) * 1.55;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.24, 7), creamCandleMat);
    candle.position.set(cx, 5.29, cz);
    staticGroup.add(candle);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 6), flameMat);
    flame.position.set(cx, 5.48, cz);
    root.add(flame);
    flameMeshes.push(flame);
  }

  // Helper to place ornate bottle shelves & barrels against walls
  const addBottleShelf = (
    sx: number,
    sy: number,
    sz: number,
    rotY: number,
    width: number,
    tiers = 3,
  ) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = rotY;
    const backP = new THREE.Mesh(new THREE.BoxGeometry(width, tiers * 0.65 + 0.3, 0.08), beamWoodMat);
    backP.position.y = (tiers * 0.65 + 0.3) * 0.5;
    sg.add(backP);
    [-width * 0.48, width * 0.48].forEach((sideX) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.09, tiers * 0.65 + 0.3, 0.38), beamWoodMat);
      side.position.set(sideX, (tiers * 0.65 + 0.3) * 0.5, 0.16);
      sg.add(side);
    });
    const jarCols = [0xf59e0b, 0x10b981, 0xef4444, 0xfbbf24, 0x38bdf8, 0xa855f7];
    for (let t = 0; t < tiers; t++) {
      const ply = 0.35 + t * 0.62;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, 0.36), furnitureWoodMat);
      plank.position.set(0, ply, 0.16);
      sg.add(plank);
      const count = Math.max(3, Math.floor(width / 0.36));
      for (let b = 0; b < count; b++) {
        const bx = -width * 0.4 + (b / Math.max(1, count - 1)) * width * 0.8;
        const col = jarCols[(b + t * 2) % jarCols.length];
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.068, 0.24, 7),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.28,
            roughness: 0.22,
          }),
        );
        bottle.position.set(bx, ply + 0.15, 0.17);
        sg.add(bottle);
      }
    }
    staticGroup.add(sg);
    if (sy < 1.2) {
      const colSin = Math.sin(rotY);
      const colCos = Math.cos(rotY);
      localColliders.push(
        createBoxCollider({
          id: `rest_int_shelf_${Math.round(sx * 10)}_${Math.round(sz * 10)}`,
          cx: worldOrigin.x + sx + colSin * 0.16,
          cz: worldOrigin.z + sz + colCos * 0.16,
          halfW: width * 0.5 + 0.08,
          halfD: 0.24,
          rotY,
          minY: worldOrigin.y,
          maxY: worldOrigin.y + tiers * 0.65 + 0.35,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    }
  };

  const bannerMat = new THREE.MeshStandardMaterial({
    map: createTavernBannerTexture(false),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // =========================================================================
  // 2. ÖN DUVAR (NORTH WALL, z = -9.0): GRAND FIREPLACE, CREST, SHELVES & WINDOWS
  // =========================================================================
  const fpHearth = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.65, 1.55), stoneMat);
  fpHearth.position.set(0, 1.325, -8.22);
  const fpChimney = new THREE.Mesh(new THREE.BoxGeometry(2.35, 5.2, 1.25), stoneMat);
  fpChimney.position.set(0, 5.2, -8.35);
  const fpMantel = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.22, 1.75), beamWoodMat);
  fpMantel.position.set(0, 2.68, -8.12);
  const fpFirebox = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 1.45, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x160a04, roughness: 0.95 }),
  );
  fpFirebox.position.set(0, 0.82, -7.58);
  staticGroup.add(fpHearth, fpChimney, fpMantel, fpFirebox);

  [-0.95, -0.35, 0.45, 1.05].forEach((mx, jIdx) => {
    const jug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08 + (jIdx % 2) * 0.04, 0.13, 0.34, 8),
      jIdx === 2 ? copperMat : furnitureWoodMat,
    );
    jug.position.set(mx, 2.96, -7.75);
    staticGroup.add(jug);
  });

  [-0.38, 0.12, 0.54].forEach((fxOff, fIdx) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.1, 7), beamWoodMat);
    log.rotation.z = Math.PI / 2 + (fIdx - 1) * 0.18;
    log.position.set(fxOff * 0.5, 0.24, -7.54);
    staticGroup.add(log);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78 + (fIdx % 2) * 0.22, 7), flameMat);
    flame.position.set(fxOff * 0.65, 0.66, -7.50);
    root.add(flame);
    flameMeshes.push(flame);
  });

  const crest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.52, 0.12), bannerMat);
  crest.position.set(0, 4.25, -7.66);
  staticGroup.add(crest);

  // Left Medieval Arched Oak Door on Ön Duvar + flanking bottle shelves & barrels
  const northMedievalDoor = createMedievalArchedDoorMesh(textures, 'single', 1.74, 2.38, 0.14);
  northMedievalDoor.position.set(-6.55, 0, -8.64);
  staticGroup.add(northMedievalDoor);

  addBottleShelf(-3.95, 0, -8.65, 0, 2.0, 3);
  addBottleShelf(3.95, 0, -8.65, 0, 2.0, 3);

  [-2.25, 2.25, -5.25, 5.45].forEach((bx, bi) => {
    const barrel = createRusticBarrel(furnitureWoodMat, ironMat, bi % 2 === 0 ? 1.08 : 0.94);
    barrel.position.set(bx, 0, -8.05);
    staticGroup.add(barrel);
    localColliders.push(
      createCylinderCollider({
        id: `rest_int_north_barrel_${bi}`,
        cx: worldOrigin.x + bx,
        cz: worldOrigin.z - 8.05,
        radius: 0.38,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + 1.15,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Two Blue-Sky Gothic Arched Windows on Ön Duvar Mezzanine Level
  [-4.65, 4.65].forEach((wx) => {
    const nw = createDiamondWindow(1.25, 1.65, beamWoodMat, skyWindowMat, false);
    nw.position.set(wx, 4.95, -8.72);
    staticGroup.add(nw);
    const ivy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), daisyLeafMat);
    ivy.scale.set(1.2, 1.8, 0.6);
    ivy.position.set(wx + 0.85, 4.25, -8.52);
    staticGroup.add(ivy);
  });

  localColliders.push(
    createBoxCollider({
      id: 'rest_int_hearth_col',
      cx: worldOrigin.x,
      cz: worldOrigin.z - 8.15,
      halfW: 1.85,
      halfD: 0.95,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 4.0,
      walkableTop: false,
      cameraBlocking: true,
    }),
  );

  // =========================================================================
  // 3. MEZZANINE GALLERY (North + East L-Balcony, y = 3.25) & WALKABLE STAIRS (West)
  // =========================================================================
  const mezY = 3.25;
  const mezNorthDeck = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.26, 3.6), beamWoodMat);
  mezNorthDeck.position.set(0, mezY - 0.13, -7.0);
  mezNorthDeck.receiveShadow = true;
  const mezEastDeck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.26, 13.76), beamWoodMat);
  mezEastDeck.position.set(7.65, mezY - 0.13, 1.72);
  mezEastDeck.receiveShadow = true;
  staticGroup.add(mezNorthDeck, mezEastDeck);

  // Mezzanine support posts
  [
    [-4.6, -5.25],
    [0, -5.25],
    [4.4, -5.25],
    [6.55, -2.5],
    [6.55, 2.9],
    [6.55, 7.6],
  ].forEach(([px, pz], idx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.30, mezY, 0.30), beamWoodMat);
    post.position.set(px, mezY * 0.5, pz);
    staticGroup.add(post);
    localColliders.push(
      createBoxCollider({
        id: `rest_int_post_${idx}`,
        cx: worldOrigin.x + px,
        cz: worldOrigin.z + pz,
        halfW: 0.20,
        halfD: 0.20,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + mezY,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Mezzanine railings (North edge open on left for stair landing x < -6.3)
  const balNorthRail = createXBalconySection(12.8, 0.88, furnitureWoodMat);
  balNorthRail.position.set(0.15, mezY, -5.25);
  const balEastRail = createXBalconySection(13.6, 0.88, furnitureWoodMat);
  balEastRail.rotation.y = Math.PI / 2;
  balEastRail.position.set(6.55, mezY, 1.65);
  staticGroup.add(balNorthRail, balEastRail);

  localColliders.push(
    createBoxCollider({
      id: 'rest_int_mez_north_floor',
      cx: worldOrigin.x,
      cz: worldOrigin.z - 7.0,
      halfW: 8.8,
      halfD: 1.8,
      minY: worldOrigin.y + mezY - 0.35,
      maxY: worldOrigin.y + mezY,
      walkableTop: true,
      steppable: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_mez_east_floor',
      cx: worldOrigin.x + 7.65,
      cz: worldOrigin.z + 1.7,
      halfW: 1.18,
      halfD: 6.9,
      minY: worldOrigin.y + mezY - 0.35,
      maxY: worldOrigin.y + mezY,
      walkableTop: true,
      steppable: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_mez_north_rail',
      cx: worldOrigin.x + 0.15,
      cz: worldOrigin.z - 5.25,
      halfW: 6.4,
      halfD: 0.18,
      minY: worldOrigin.y + mezY,
      maxY: worldOrigin.y + mezY + 1.0,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_mez_east_rail',
      cx: worldOrigin.x + 6.55,
      cz: worldOrigin.z + 1.65,
      halfW: 0.18,
      halfD: 6.8,
      minY: worldOrigin.y + mezY,
      maxY: worldOrigin.y + mezY + 1.0,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Walkable Staircase along Sol Duvar climbing from (x = -7.55, z = -0.8, y = 0) up to (z = -5.2, y = 3.25)
  const stairSteps = 11;
  const stairX = -7.55;
  for (let s = 0; s < stairSteps; s++) {
    const sy = ((s + 1) / stairSteps) * mezY;
    const sz = THREE.MathUtils.lerp(-0.85, -5.2, s / (stairSteps - 1));
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.72, sy, 0.50), furnitureWoodMat);
    stepMesh.position.set(stairX, sy * 0.5, sz);
    stepMesh.receiveShadow = true;
    staticGroup.add(stepMesh);
    localColliders.push(
      createBoxCollider({
        id: `rest_int_stair_${s}`,
        cx: worldOrigin.x + stairX,
        cz: worldOrigin.z + sz,
        halfW: 0.86,
        halfD: 0.28,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + sy,
        walkableTop: true,
        steppable: true,
        cameraBlocking: false,
      }),
    );
  }
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 5.4), furnitureWoodMat);
  stairRail.position.set(stairX + 0.86, 2.35, -3.0);
  stairRail.rotation.x = Math.atan2(mezY, 4.35);
  staticGroup.add(stairRail);

  // =========================================================================
  // 4. SAĞ DUVAR (EAST WALL, x = +9.0): BAR COUNTER, 4 STOOLS, RESTAURANT SIGN & MENU BOARD
  // =========================================================================
  const eastMedievalDoor = createMedievalArchedDoorMesh(textures, 'single', 1.70, 2.38, 0.14);
  eastMedievalDoor.rotation.y = -Math.PI / 2;
  eastMedievalDoor.position.set(8.64, 0, -5.5);
  staticGroup.add(eastMedievalDoor);

  // Carved Oak Bar Counter along East side (x = 6.35, z = 0.25)
  const barFront = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.08, 5.4), furnitureWoodMat);
  barFront.position.set(6.35, 0.54, 0.25);
  barFront.castShadow = true;
  barFront.receiveShadow = true;
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.10, 5.65), beamWoodMat);
  barTop.position.set(6.35, 1.11, 0.25);
  staticGroup.add(barFront, barTop);

  localColliders.push(
    createBoxCollider({
      id: 'rest_int_bar_col',
      cx: worldOrigin.x + 6.35,
      cz: worldOrigin.z + 0.25,
      halfW: 0.56,
      halfD: 2.82,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 1.4,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Illuminated Bottle Shelves on East Wall behind the bar
  addBottleShelf(8.56, 0.85, 0.25, -Math.PI * 0.5, 4.8, 2);

  // 4 Wooden Barstools facing East (+X) toward the Bar Counter
  [-1.65, -0.40, 0.85, 2.10].forEach((sz, idx) => {
    const sx = 5.30;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 10), furnitureWoodMat);
    seat.position.set(sx, 0.72, sz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 0.70, 8), beamWoodMat);
    leg.position.set(sx, 0.35, sz);
    staticGroup.add(seat, leg);
    localColliders.push(
      createCylinderCollider({
        id: `rest_int_stool_${idx}`,
        cx: worldOrigin.x + sx,
        cz: worldOrigin.z + sz,
        radius: 0.26,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + 0.76,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
    tableSeats.push({
      id: `rest_int_stool_seat_${idx}`,
      tableId: 'bar',
      isStool: true,
      x: worldOrigin.x + sx,
      y: worldOrigin.y + 0.76,
      z: worldOrigin.z + sz,
      yaw: Math.PI * 0.5,
      foodX: worldOrigin.x + 6.08,
      foodY: worldOrigin.y + 1.16,
      foodZ: worldOrigin.z + sz,
    });
  });

  // Suspended Carved Oak "Restaurant" Sign hanging from East Balcony edge
  const hangSignMat = new THREE.MeshStandardMaterial({
    map: createRestaurantSignTexture(false),
    roughness: 0.45,
  });
  const hangSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 3.85), hangSignMat);
  hangSign.position.set(6.55, 4.75, 0.25);
  hangSign.rotation.y = Math.PI;
  const hangChainA = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.9, 6), ironMat);
  hangChainA.position.set(6.55, 5.55, -1.2);
  const hangChainB = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.9, 6), ironMat);
  hangChainB.position.set(6.55, 5.55, 1.7);
  staticGroup.add(hangSign, hangChainA, hangChainB);

  // Tall Chalkboard "Menu" on East Wall right of the bar
  const menuBoardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.32, 1.58), beamWoodMat);
  menuBoardFrame.position.set(8.56, 1.68, 4.75);
  const menuFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 2.04),
    new THREE.MeshStandardMaterial({
      map: createMenuChalkboardTexture(true),
      roughness: 0.78,
    }),
  );
  menuFace.rotation.y = -Math.PI * 0.5;
  menuFace.position.set(8.48, 1.68, 4.75);
  staticGroup.add(menuBoardFrame, menuFace);

  // =========================================================================
  // 5. ARKA DUVAR (SOUTH WALL, z = +9.0): LANDSCAPE PAINTING, WINDOWS & EXIT DOORS
  // =========================================================================
  const paintFrame = new THREE.Mesh(new THREE.BoxGeometry(2.75, 1.82, 0.14), beamWoodMat);
  paintFrame.position.set(0, 4.15, 8.68);
  const paintCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(2.42, 1.50),
    new THREE.MeshStandardMaterial({
      map: createTavernLandscapePaintingTexture(),
      roughness: 0.65,
    }),
  );
  paintCanvas.rotation.y = Math.PI;
  paintCanvas.position.set(0, 4.15, 8.59);
  staticGroup.add(paintFrame, paintCanvas);

  [-5.35, 5.35].forEach((wx) => {
    const sw = createDiamondWindow(1.35, 2.05, beamWoodMat, skyWindowMat, false);
    sw.rotation.y = Math.PI;
    sw.position.set(wx, 3.05, 8.70);
    staticGroup.add(sw);
    addBottleShelf(wx, 0, 8.62, Math.PI, 2.2, 2);
  });

  const exitMedievalDoor = createMedievalArchedDoorMesh(textures, 'double', 2.24, 2.50, 0.18);
  exitMedievalDoor.position.set(0, 0, 8.62);
  staticGroup.add(exitMedievalDoor);

  // =========================================================================
  // 6. SOL DUVAR (WEST WALL, x = -9.0): PASS-THROUGH WINDOW & SWINGING KITCHEN DOOR
  // =========================================================================
  // Upper window above West Staircase
  const westUpperWin = createDiamondWindow(1.15, 1.45, beamWoodMat, skyWindowMat, false);
  westUpperWin.rotation.y = Math.PI * 0.5;
  westUpperWin.position.set(-8.72, 4.65, -6.3);
  staticGroup.add(westUpperWin);
  addBottleShelf(-8.62, 0, -0.05, Math.PI * 0.5, 2.0, 3);

  // Stone-framed Kitchen Pass-Through Counter (z: 1.5..3.2, y: 1.05..2.35)
  const hatchTrimTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 1.85), beamWoodMat);
  hatchTrimTop.position.set(-9.0, 2.38, 2.35);
  staticGroup.add(hatchTrimTop);
  const hatchPot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.16, 10), copperMat);
  hatchPot.position.set(-8.85, 1.18, 2.05);
  staticGroup.add(hatchPot);

  // Kitchen Doorway ("Restoran Kapısı") at x = -9.0, z = +5.4
  const kitchenArch = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.14, 8, 16, Math.PI), stoneMat);
  kitchenArch.rotation.y = Math.PI * 0.5;
  kitchenArch.position.set(-8.70, 2.06, 5.4);
  const kitchenJambL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.08, 0.22), stoneMat);
  kitchenJambL.position.set(-8.72, 1.04, 4.64);
  const kitchenJambR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.08, 0.22), stoneMat);
  kitchenJambR.position.set(-8.72, 1.04, 6.16);
  staticGroup.add(kitchenArch, kitchenJambL, kitchenJambR);

  // Swinging Kitchen Door pivoted cleanly inside the stone jambs
  const kitchenDoorPivot = new THREE.Group();
  kitchenDoorPivot.position.set(-8.96, 0, 4.74);
  const kDoorLeaf = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 2.00, 1.34),
    new THREE.MeshStandardMaterial({
      map: textures.medievalDoorDoubleLeft,
      roughness: 0.78,
    }),
  );
  kDoorLeaf.position.set(0, 1.00, 0.67);
  kitchenDoorPivot.add(kDoorLeaf);
  root.add(kitchenDoorPivot);

  // Hanging Soup Sign beside Kitchen Door
  const soupSignArm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.06), ironMat);
  soupSignArm.position.set(-8.55, 2.35, 6.55);
  const soupSignPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.58, 0.58),
    new THREE.MeshStandardMaterial({
      map: createKitchenSoupSignTexture(),
      roughness: 0.55,
    }),
  );
  soupSignPlaque.position.set(-8.42, 1.98, 6.55);
  staticGroup.add(soupSignArm, soupSignPlaque);

  // Player-only barrier across Kitchen doorway so ONLY waiters & chefs enter Kitchen
  localColliders.push(
    createBoxCollider({
      id: 'rest_int_kitchen_barrier',
      cx: worldOrigin.x - 8.95,
      cz: worldOrigin.z + 5.4,
      halfW: 0.45,
      halfD: 0.95,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 3.0,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Crimson Fleur-de-lis Banners across all 4 walls
  [
    { x: -2.1, y: 4.15, z: 8.66, ry: Math.PI },
    { x: 2.1, y: 4.15, z: 8.66, ry: Math.PI },
    { x: 8.66, y: 2.35, z: -2.8, ry: -Math.PI * 0.5 },
    { x: 8.66, y: 2.35, z: 3.3, ry: -Math.PI * 0.5 },
    { x: 6.45, y: 4.95, z: -3.6, ry: -Math.PI * 0.5 },
    { x: 6.45, y: 4.95, z: 4.2, ry: -Math.PI * 0.5 },
    { x: -8.66, y: 2.85, z: 4.15, ry: Math.PI * 0.5 },
    { x: -8.66, y: 2.85, z: 6.65, ry: Math.PI * 0.5 },
    { x: -2.4, y: 4.95, z: -5.18, ry: 0 },
    { x: 2.4, y: 4.95, z: -5.18, ry: 0 },
  ].forEach(({ x, y, z, ry }) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.56), bannerMat);
    b.position.set(x, y, z);
    b.rotation.y = ry;
    staticGroup.add(b);
  });

  // Wall Hanging Lanterns throughout dining hall
  [
    [-8.48, 2.55, 4.1],
    [-8.48, 2.55, -1.6],
    [8.48, 2.55, 3.3],
    [8.48, 2.55, -2.8],
    [0, 3.05, 8.32],
    [-3.6, 2.85, -5.05],
    [2.6, 2.85, -5.05],
  ].forEach(([lx, ly, lz]) => {
    const lan = createHangingLantern(ironMat, warmGlassMat);
    lan.position.set(lx, ly, lz);
    staticGroup.add(lan);
  });

  // =========================================================================
  // 7. ADJACENT 4-WALL KITCHEN ROOM ("MUTFAK", x: -20.2..-9.0, z: -0.8..+8.8)
  // =========================================================================
  const kFloorGeo = new THREE.PlaneGeometry(11.1, 9.8);
  const kUv = kFloorGeo.attributes.uv;
  for (let i = 0; i < kUv.count; i++) {
    kUv.setXY(i, kUv.getX(i) * 4, kUv.getY(i) * 4);
  }
  const kFloor = new THREE.Mesh(kFloorGeo, kitchenTileMat);
  kFloor.rotation.x = -Math.PI / 2;
  kFloor.position.set(-14.8, 0.012, 4.0);
  kFloor.receiveShadow = true;
  staticGroup.add(kFloor);

  // Kitchen perimeter walls (North z=-0.8, South z=+8.8, West x=-20.2) & Ceiling
  const kWallH = 5.4;
  const kNorthWall = new THREE.Mesh(new THREE.BoxGeometry(11.4, kWallH, 0.45), stoneMat);
  kNorthWall.position.set(-14.7, kWallH * 0.5, -0.8);
  const kSouthWall = new THREE.Mesh(new THREE.BoxGeometry(11.4, kWallH, 0.45), stoneMat);
  kSouthWall.position.set(-14.7, kWallH * 0.5, 8.8);
  const kWestWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, kWallH, 9.8), stoneMat);
  kWestWall.position.set(-20.2, kWallH * 0.5, 4.0);
  const kCeiling = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.25, 9.8), beamWoodMat);
  kCeiling.position.set(-14.7, kWallH, 4.0);
  staticGroup.add(kNorthWall, kSouthWall, kWestWall, kCeiling);

  [-18.0, -14.7, -11.4].forEach((bx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 9.6), beamWoodMat);
    beam.position.set(bx, kWallH - 0.18, 4.0);
    staticGroup.add(beam);
  });

  // Kitchen Ön Duvar (North, z = -0.8): Grand Kitchen Hearth + Domed Bread Oven + Hanging Skillets
  const kHearth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 1.35), stoneMat);
  kHearth.position.set(-14.8, 1.2, -0.15);
  const kChimney = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 1.0), stoneMat);
  kChimney.position.set(-14.8, 3.8, -0.25);
  const kFirebox = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.15, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x160a04, roughness: 0.95 }),
  );
  kFirebox.position.set(-14.8, 0.72, 0.35);
  staticGroup.add(kHearth, kChimney, kFirebox);
  [-0.35, 0.08, 0.42].forEach((off, fi) => {
    const kf = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.65, 6), flameMat);
    kf.position.set(-14.8 + off, 0.55, 0.40);
    root.add(kf);
    flameMeshes.push(kf);
    if (fi === 1) {
      const kp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.22, 10), ironMat);
      kp.position.set(-14.8, 0.34, 0.36);
      staticGroup.add(kp);
    }
  });

  // Domed Stone Bread Oven in North-East corner of Kitchen
  const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.6), stoneMat);
  ovenBase.position.set(-11.4, 0.525, 0.15);
  const ovenDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    stoneMat,
  );
  ovenDome.position.set(-11.4, 1.05, 0.15);
  const ovenEmbers = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.48, 6), flameMat);
  ovenEmbers.position.set(-11.4, 0.55, 0.85);
  root.add(ovenEmbers);
  flameMeshes.push(ovenEmbers);
  staticGroup.add(ovenBase, ovenDome);

  // Hanging iron skillets & copper pans along Kitchen North & West walls
  [-18.2, -17.5, -16.8, -12.8].forEach((px) => {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.04, 10), ironMat);
    pan.rotation.x = Math.PI * 0.5;
    pan.position.set(px, 2.35, -0.45);
    staticGroup.add(pan);
  });

  // Kitchen South & West Counters, Sink, Sky Windows, Tall Plate Racks & Grain Sacks
  const kSouthWin = createDiamondWindow(1.35, 1.65, beamWoodMat, skyWindowMat, false);
  kSouthWin.rotation.y = Math.PI;
  kSouthWin.position.set(-14.8, 3.05, 8.50);
  const kEastWin = createDiamondWindow(1.15, 1.45, beamWoodMat, skyWindowMat, false);
  kEastWin.rotation.y = -Math.PI * 0.5;
  kEastWin.position.set(-9.28, 3.05, 7.25);
  staticGroup.add(kSouthWin, kEastWin);

  const kSouthCounter = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.92, 0.92), furnitureWoodMat);
  kSouthCounter.position.set(-14.8, 0.46, 8.10);
  const kWestCounter = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 6.8), furnitureWoodMat);
  kWestCounter.position.set(-19.45, 0.46, 4.0);
  staticGroup.add(kSouthCounter, kWestCounter);

  addBottleShelf(-19.72, 0.95, 2.2, Math.PI * 0.5, 2.6, 3);
  addBottleShelf(-12.2, 1.45, 8.48, Math.PI, 2.0, 2);

  // Grain sacks & barrels in Kitchen corners
  [
    [-10.2, 0, 7.6],
    [-18.8, 0, 0.4],
    [-18.8, 0, 7.6],
  ].forEach(([bx, by, bz], idx) => {
    const brl = createRusticBarrel(furnitureWoodMat, ironMat, 0.96);
    brl.position.set(bx, by, bz);
    staticGroup.add(brl);
    if (idx === 0) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), sackMat);
      sack.scale.set(1.0, 1.35, 0.9);
      sack.position.set(bx + 0.45, 0.36, bz - 0.55);
      staticGroup.add(sack);
    }
  });

  // Central Oak Kitchen Prep Island Table (x = -14.8, z = 4.0) stocked with food & simmering cauldron
  const islandTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.38), furnitureWoodMat);
  islandTop.position.set(-14.8, 0.90, 4.0);
  const islandShelf = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 1.15), beamWoodMat);
  islandShelf.position.set(-14.8, 0.28, 4.0);
  staticGroup.add(islandTop, islandShelf);
  [-1.45, 1.45].forEach((lx) => {
    [-0.55, 0.55].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.14), beamWoodMat);
      leg.position.set(-14.8 + lx, 0.44, 4.0 + lz);
      staticGroup.add(leg);
    });
  });

  const stewPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.24, 12), copperMat);
  stewPot.position.set(-14.0, 1.08, 4.0);
  const prepLoaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), brassMat);
  prepLoaf.scale.set(1.1, 0.65, 0.9);
  prepLoaf.position.set(-15.5, 1.04, 3.85);
  const prepGreens = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), daisyLeafMat);
  prepGreens.position.set(-15.1, 1.06, 4.25);
  const prepPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.03, 12), dishCeramicMat);
  prepPlate.position.set(-14.5, 0.98, 4.35);
  staticGroup.add(stewPot, prepLoaf, prepGreens, prepPlate);

  localColliders.push(
    createBoxCollider({
      id: 'rest_int_kitchen_island_col',
      cx: worldOrigin.x - 14.8,
      cz: worldOrigin.z + 4.0,
      halfW: 1.72,
      halfD: 0.72,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 1.25,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_kitchen_south_counter_col',
      cx: worldOrigin.x - 14.8,
      cz: worldOrigin.z + 8.1,
      halfW: 3.45,
      halfD: 0.48,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 1.25,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_kitchen_west_counter_col',
      cx: worldOrigin.x - 19.45,
      cz: worldOrigin.z + 4.0,
      halfW: 0.48,
      halfD: 3.45,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 1.25,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_kitchen_oven_col',
      cx: worldOrigin.x - 11.4,
      cz: worldOrigin.z + 0.15,
      halfW: 1.08,
      halfD: 0.85,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 2.2,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'rest_int_kitchen_hearth_col',
      cx: worldOrigin.x - 14.8,
      cz: worldOrigin.z - 0.15,
      halfW: 1.62,
      halfD: 0.72,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 2.6,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  [
    [-19.2, 2.75, 4.0],
    [-10.2, 2.75, 2.0],
    [-14.8, 2.75, 8.2],
  ].forEach(([lx, ly, lz]) => {
    const kl = createHangingLantern(ironMat, warmGlassMat);
    kl.position.set(lx, ly, lz);
    staticGroup.add(kl);
  });

  // =========================================================================
  // 8. SIX CANDLELIT DINING TABLES (MENU BOOK, SERVICE BELL, RUNNER, CANDLE & CHAIRS)
  // =========================================================================
  const addDiningTable = (tx: number, tz: number, tIdx: number) => {
    const tableId = `rest_table_${tIdx}`;
    const tblTop = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.10, 1.32), furnitureWoodMat);
    tblTop.position.set(tx, 0.84, tz);
    tblTop.castShadow = true;
    tblTop.receiveShadow = true;
    staticGroup.add(tblTop);
    [
      [-0.80, -0.46],
      [0.80, -0.46],
      [-0.80, 0.46],
      [0.80, 0.46],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.11), beamWoodMat);
      leg.position.set(tx + lx, 0.41, tz + lz);
      staticGroup.add(leg);
    });

    // Crimson & gold table runner cleanly proud of table top (0.89)
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 1.38), crimsonMat);
    runner.position.set(tx, 0.903, tz);
    const runnerGold = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.14), brassMat);
    runnerGold.position.set(tx, 0.918, tz + 0.54);
    staticGroup.add(runner, runnerGold);

    // Table candlestick + glowing flickering flame
    const cStick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 8), ironMat);
    cStick.position.set(tx - 0.14, 0.952, tz + 0.06);
    const cWax = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.16, 7), creamCandleMat);
    cWax.position.set(tx - 0.14, 1.052, tz + 0.06);
    staticGroup.add(cStick, cWax);
    const cFlame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.10, 6), flameMat);
    cFlame.position.set(tx - 0.14, 1.182, tz + 0.06);
    root.add(cFlame);
    flameMeshes.push(cFlame);

    // Daisy flower vase
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.15, 8), copperMat);
    vase.position.set(tx + 0.16, 0.982, tz - 0.06);
    const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(0.10, 0), daisyLeafMat);
    leaves.position.set(tx + 0.16, 1.102, tz - 0.06);
    staticGroup.add(vase, leaves);
    [-0.045, 0.045].forEach((dx) => {
      const daisy = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), daisyPetalMat);
      daisy.position.set(tx + 0.16 + dx, 1.182, tz - 0.06 + dx * 0.5);
      staticGroup.add(daisy);
    });

    // Brass Service Bell ("Masa Çanı") on table center-right
    const bellMesh = new THREE.Group();
    const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.02, 12), ironMat);
    bellBase.position.y = 0.01;
    const bellDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      brassMat,
    );
    bellDome.position.y = 0.02;
    const bellKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.025, 8), brassMat);
    bellKnob.position.y = 0.088;
    bellMesh.add(bellBase, bellDome, bellKnob);
    const bellX = tx + 0.18;
    const bellY = 0.895;
    const bellZ = tz + 0.28;
    bellMesh.position.set(bellX, bellY, bellZ);
    root.add(bellMesh);

    // Closed Leather Menu Notebook ("Menü Defteri") lying cleanly on table
    const menuBookMesh = new THREE.Group();
    const closedCover = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.026, 0.26), crimsonMat);
    const closedPages = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.018, 0.24), creamCandleMat);
    closedPages.position.x = 0.006;
    const closedEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.006, 0.06), brassMat);
    closedEmblem.position.y = 0.016;
    menuBookMesh.add(closedCover, closedPages, closedEmblem);
    menuBookMesh.position.set(tx - 0.42, 0.914, tz + 0.22);
    menuBookMesh.rotation.y = 0.28;
    root.add(menuBookMesh);

    tables.push({
      id: tableId,
      x: worldOrigin.x + tx,
      z: worldOrigin.z + tz,
      menuBookMesh,
      bellMesh,
      bellX: worldOrigin.x + bellX,
      bellY: worldOrigin.y + bellY,
      bellZ: worldOrigin.z + bellZ,
    });

    localColliders.push(
      createBoxCollider({
        id: `rest_int_table_${tIdx}`,
        cx: worldOrigin.x + tx,
        cz: worldOrigin.z + tz,
        halfW: 1.05,
        halfD: 0.70,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + 0.92,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );

    const chairOffsets: [number, number, number, number][] = [
      [-0.54, -0.96, 0, -0.40],
      [0.54, -0.96, 0, -0.40],
      [-0.54, 0.96, Math.PI, 0.40],
      [0.54, 0.96, Math.PI, 0.40],
    ];
    chairOffsets.forEach(([ox, oz, yaw, plateOz], cIdx) => {
      const ch = new THREE.Group();
      ch.position.set(tx + ox, 0, tz + oz);
      ch.rotation.y = yaw;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.46), furnitureWoodMat);
      seat.position.y = 0.48;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.40), crimsonMat);
      cushion.position.y = 0.53;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.07), furnitureWoodMat);
      back.position.set(0, 0.80, -0.20);
      [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.06), beamWoodMat);
        leg.position.set(lx, 0.23, lz);
        ch.add(leg);
      });
      ch.add(seat, cushion, back);
      staticGroup.add(ch);

      localColliders.push(
        createBoxCollider({
          id: `rest_int_chair_col_${tIdx}_${cIdx}`,
          cx: worldOrigin.x + tx + ox,
          cz: worldOrigin.z + tz + oz,
          halfW: 0.26,
          halfD: 0.26,
          rotY: yaw,
          minY: worldOrigin.y,
          maxY: worldOrigin.y + 1.12,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      tableSeats.push({
        id: `rest_int_chair_${tIdx}_${cIdx}`,
        tableId,
        isStool: false,
        x: worldOrigin.x + tx + ox,
        y: worldOrigin.y + 0.54,
        z: worldOrigin.z + tz + oz,
        yaw,
        foodX: worldOrigin.x + tx + ox,
        foodY: worldOrigin.y + 0.895,
        foodZ: worldOrigin.z + tz + plateOz,
      });
    });
  };

  addDiningTable(-3.2, 4.4, 0);
  addDiningTable(2.6, 4.4, 1);
  addDiningTable(-3.2, 0.2, 2);
  addDiningTable(2.6, 0.2, 3);
  addDiningTable(-1.6, -3.5, 4);
  addDiningTable(2.4, -3.5, 5);

  // =========================================================================
  // 9. POOLED INTERIOR WARM POINT LIGHTS (Chandelier, Hearth, Bar, Kitchen)
  // =========================================================================
  const chLight = new THREE.PointLight(0xffb454, 4.2, 24, 1.45);
  chLight.position.set(0, 4.85, 0.2);
  const hearthLight = new THREE.PointLight(0xff7b29, 3.6, 15, 1.5);
  hearthLight.position.set(0, 1.85, -6.5);
  const barLight = new THREE.PointLight(0xffc96b, 3.1, 15, 1.5);
  barLight.position.set(6.2, 2.55, 0.25);
  const kitchenLight = new THREE.PointLight(0xffa94d, 3.8, 18, 1.45);
  kitchenLight.position.set(-14.6, 3.8, 3.8);
  root.add(chLight, hearthLight, barLight, kitchenLight);
  lanternLights.push(chLight, hearthLight, barLight, kitchenLight);

  const mergedStatic = mergeStaticGroupByMaterial(staticGroup);
  root.add(mergedStatic);

  return {
    group: root,
    localColliders,
    flameMeshes,
    candleMeshes,
    lanternLights,
    tableSeats,
    tables,
    kitchenDoorPivot,
    kitchenDoorLocalPos: { x: -8.92, z: 5.4 },
    kitchenPrepSpot: { x: -13.1, z: 4.0 },
  };
}

export type BeeStaffRole =
  | 'head_waiter'
  | 'waitress'
  | 'order_waiter'
  | 'head_chef'
  | 'bartender'
  | 'hostess'
  | 'grill_chef'
  | 'cleaner';

export interface BeeStaffRig extends BeeFolkRig {
  propGroup: THREE.Group;
  shakerPivot?: THREE.Group;
}

export function createBeeStaffModel(role: BeeStaffRole, scale = 0.96): BeeStaffRig {
  const root = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.28;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.18;
  pelvisGroup.add(bodyGroup);

  const beeGoldMat = new THREE.MeshStandardMaterial({ color: 0xf7b91e, roughness: 0.50 });
  const beeDarkMat = new THREE.MeshStandardMaterial({ color: 0x26180f, roughness: 0.62 });
  const whiteShirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const brownVestMat = new THREE.MeshStandardMaterial({ color: 0x4b2a17, roughness: 0.78 });
  const brownPantsMat = new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.80 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x412819, roughness: 0.66 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.78,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.86,
  });
  const hairBrownMat = new THREE.MeshStandardMaterial({ color: 0x4f2c19, roughness: 0.70 });
  const hairWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const stripedLegMat = new THREE.MeshStandardMaterial({
    map: createStripedBeeLegTexture(),
    roughness: 0.72,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    map: createGoldVeinedWingTexture(),
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });

  const isFemale = role === 'waitress' || role === 'hostess' || role === 'cleaner' || role === 'head_chef';
  const whiteApron = role === 'head_waiter' || role === 'waitress' || role === 'order_waiter' || role === 'cleaner';
  const apronMat = new THREE.MeshStandardMaterial({
    map: createApronTexture(whiteApron ? '#f8fafc' : '#4a2a19', isFemale && role !== 'hostess'),
    roughness: 0.74,
  });

  // 1. Torso: White shirt/chef jacket + vest/corset + bow tie
  const isChefCoat = role === 'head_chef';
  const torso = createContouredLimbMesh(
    [
      [0.01, -0.19],
      [0.18, -0.18],
      [0.165, 0.0],
      [0.145, 0.16],
      [0.06, 0.20],
    ],
    isChefCoat ? whiteShirtMat : brownVestMat,
    18,
  );
  bodyGroup.add(torso);

  // Crisp white shirt V-front & collar + bow tie or necktie
  if (!isChefCoat) {
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.06), whiteShirtMat);
    shirtFront.position.set(0, 0.06, 0.13);
    bodyGroup.add(shirtFront);
  } else {
    // Double-breasted gold chef buttons
    [-0.045, 0.045].forEach((bx) => {
      [0.02, 0.09, 0.15].forEach((by) => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), goldMat);
        btn.position.set(bx, by, 0.162);
        bodyGroup.add(btn);
      });
    });
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 8, 16), whiteShirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.175;
  bodyGroup.add(collar);

  if (role === 'head_waiter' || role === 'order_waiter' || role === 'waitress' || role === 'cleaner') {
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.036, 0.03), role === 'waitress' || role === 'cleaner' ? goldMat : beeDarkMat);
    bow.position.set(0, 0.16, 0.15);
    bodyGroup.add(bow);
  } else if (role === 'bartender') {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.025), beeDarkMat);
    tie.position.set(0, 0.05, 0.155);
    bodyGroup.add(tie);
  }

  // Apron Skirt / Waist Apron with Gold Fleur-de-lis
  const apron = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, isFemale ? 0.245 : 0.195, isFemale ? 0.28 : 0.25, 16, 1, false, -Math.PI * 0.48, Math.PI * 0.96),
    apronMat,
  );
  apron.position.set(0, -0.18, 0.015);
  bodyGroup.add(apron);

  // 2. Striped Bee Abdomen Tail + Gold-Veined Bee Wings
  const abd1 = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), beeGoldMat);
  abd1.scale.set(0.95, 0.9, 1.08);
  abd1.position.set(0, -0.06, -0.16);
  const abd2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), beeDarkMat);
  abd2.position.set(0, -0.09, -0.25);
  const abd3 = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), beeGoldMat);
  abd3.position.set(0, -0.11, -0.33);
  bodyGroup.add(abd1, abd2, abd3);

  const makeWing = (side: -1 | 1): THREE.Mesh => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.28), wingMat);
    w.position.set(side * 0.20, 0.14, -0.18);
    w.rotation.set(0.28, side * 0.45, side * -0.18);
    bodyGroup.add(w);
    return w;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // 3. Head + Hair + Role-Specific Glasses / Chef Hat / Bandana / Flower / Beard
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.34;
  bodyGroup.add(headGroup);

  const head = createSculptedHeadMesh(0.142, beeGoldMat, 0.90);
  headGroup.add(head);

  if (role === 'head_waiter') {
    attachAnimeFacePatch(headGroup, 0.142, 1.0, 1.0, 1.0, 'bee', 0.90, createOldBeeFaceTexture());
    // Fluffy white mustache, beard & side hair + round spectacles
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), hairWhiteMat);
    beard.scale.set(1.15, 0.85, 0.65);
    beard.position.set(0, -0.085, 0.105);
    const mustL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), hairWhiteMat);
    mustL.scale.set(1.4, 0.65, 0.7);
    mustL.position.set(-0.04, -0.035, 0.135);
    const mustR = mustL.clone();
    mustR.position.x = 0.04;
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), hairWhiteMat);
    hairBack.position.set(0, 0.02, -0.02);
    headGroup.add(beard, mustL, mustR, hairBack);
  } else {
    attachAnimeFacePatch(headGroup, 0.142, 1.0, 1.0, 1.0, 'bee', 0.90);
    // Brown stylized hair cap + locks
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairBrownMat,
    );
    hairCap.position.set(0, 0.02, -0.015);
    headGroup.add(hairCap);
    if (role === 'waitress') {
      const ponytail = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), hairBrownMat);
      ponytail.scale.set(0.85, 1.25, 0.85);
      ponytail.position.set(-0.12, 0.10, -0.06);
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 7), beeGoldMat);
      flower.position.set(-0.13, 0.14, 0.02);
      headGroup.add(ponytail, flower);
    } else if (role === 'hostess') {
      [-1, 1].forEach((s) => {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.18, 4, 8), hairBrownMat);
        lock.position.set(s * 0.125, -0.04, 0.01);
        headGroup.add(lock);
      });
    } else if (role === 'cleaner') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), hairBrownMat);
      bun.position.set(-0.07, 0.15, -0.04);
      const headband = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.018, 6, 16), whiteShirtMat);
      headband.rotation.x = Math.PI * 0.35;
      headband.position.y = 0.06;
      headGroup.add(bun, headband);
    }
  }

  // Round Spectacles / Cool Sunglasses
  if (role === 'head_waiter' || role === 'order_waiter' || role === 'bartender') {
    const frameMat =
      role === 'bartender'
        ? beeDarkMat
        : new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.76 });
    [-0.052, 0.052].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 6, 16), frameMat);
      rim.position.set(gx, 0.012, 0.142);
      headGroup.add(rim);
      if (role === 'bartender') {
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.039, 14), beeDarkMat);
        lens.position.set(gx, 0.012, 0.144);
        headGroup.add(lens);
      }
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), frameMat);
    bridge.position.set(0, 0.015, 0.143);
    headGroup.add(bridge);
  }

  // Chef Hat / Grill Bandana
  if (role === 'head_chef') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.09, 14), whiteShirtMat);
    band.position.y = 0.15;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), whiteShirtMat);
    puff.scale.set(1.05, 0.85, 1.05);
    puff.position.y = 0.25;
    headGroup.add(band, puff);
  } else if (role === 'grill_chef') {
    const bandana = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      beeDarkMat,
    );
    bandana.position.y = 0.03;
    headGroup.add(bandana);
  }

  // Curved Bee Antennae
  [-0.05, 0.05].forEach((ax) => {
    const ant = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.14, 4, 8), beeDarkMat);
    ant.position.set(ax, 0.16, 0.04);
    ant.rotation.x = 0.35;
    ant.rotation.z = ax < 0 ? 0.25 : -0.25;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), beeDarkMat);
    tip.position.set(ax * 1.35, 0.23, 0.09);
    headGroup.add(ant, tip);
  });

  // 4. Arms (White Rolled Sleeves + Golden Bee Hands + Staff Props)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.165, 0.14, 0);
    const sleeve = createContouredLimbMesh(
      [
        [0.032, -0.20],
        [0.040, -0.09],
        [0.038, 0.0],
      ],
      whiteShirtMat,
      12,
    );
    const hand = createSculptedHand(beeGoldMat, 0.85);
    hand.position.y = -0.22;
    pivot.add(sleeve, hand);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);

  const propGroup = new THREE.Group();
  let shakerPivot: THREE.Group | undefined;

  if (role === 'head_waiter') {
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.022, 14), silverMat);
    tray.position.set(0, -0.20, 0.10);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      silverMat,
    );
    dome.position.set(0, -0.19, 0.10);
    propGroup.add(tray, dome);
    rightArmPivot.add(propGroup);
  } else if (role === 'waitress') {
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.02, 14), beeDarkMat);
    tray.position.set(0, -0.20, 0.10);
    const juice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.03, 0.11, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.25 }),
    );
    juice.position.set(-0.045, -0.13, 0.10);
    const sundae = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.10, 8), whiteShirtMat);
    sundae.position.set(0.045, -0.13, 0.10);
    propGroup.add(tray, juice, sundae);
    rightArmPivot.add(propGroup);
  } else if (role === 'order_waiter') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.02), beeDarkMat);
    pad.position.set(0, -0.20, 0.06);
    propGroup.add(pad);
    leftArmPivot.add(propGroup);
  } else if (role === 'head_chef') {
    const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.28, 6), brownVestMat);
    spoon.position.set(0, -0.18, 0.08);
    spoon.rotation.x = 0.6;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.022, 12), whiteShirtMat);
    plate.position.set(0, -0.20, 0.10);
    const meal = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 }),
    );
    meal.scale.set(1.1, 0.5, 1.1);
    meal.position.set(0, -0.17, 0.10);
    rightArmPivot.add(spoon);
    propGroup.add(plate, meal);
    leftArmPivot.add(propGroup);
  } else if (role === 'bartender') {
    shakerPivot = new THREE.Group();
    shakerPivot.position.set(0, -0.20, 0.06);
    const shaker = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.16, 10), silverMat);
    shakerPivot.add(shaker);
    propGroup.add(shakerPivot);
    rightArmPivot.add(propGroup);
  } else if (role === 'hostess') {
    const menuBook = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.20, 0.026), beeDarkMat);
    menuBook.position.set(0, -0.18, 0.08);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), goldMat);
    emblem.position.set(0, -0.17, 0.085);
    propGroup.add(menuBook, emblem);
    leftArmPivot.add(propGroup);
  } else if (role === 'cleaner') {
    const mopStick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6), brownVestMat);
    mopStick.position.set(0, -0.12, 0.08);
    const mopHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), whiteShirtMat);
    mopHead.scale.set(1.2, 0.65, 1.2);
    mopHead.position.set(0, -0.46, 0.08);
    propGroup.add(mopStick, mopHead);
    rightArmPivot.add(propGroup);
  }

  // Compact Honey-Gold & Oak Tavern Rain Umbrella (hidden indoors, shown when serving outdoors in rain)
  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.position.set(0, -0.22, 0.02);
  umbrellaPivot.rotation.set(1.04, 0, 0.16);
  umbrellaPivot.visible = false;
  const umbCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.46,
    side: THREE.DoubleSide,
  });
  const umbTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const umbShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.74, 8), brownVestMat);
  umbShaft.position.y = 0.37;
  const umbDome = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.18, 10, 1, true), umbCanopyMat);
  umbDome.position.set(-0.02, 0.68, -0.02);
  umbDome.castShadow = true;
  const umbRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 6, 10), umbTrimMat);
  umbRim.rotation.x = Math.PI / 2;
  umbRim.position.set(-0.02, 0.60, -0.02);
  umbrellaPivot.add(umbShaft, umbDome, umbRim);
  rightArmPivot.add(umbrellaPivot);

  // 5. Legs (Striped Bee Stockings on Female Staff / Dark Trousers on Male Staff + Brown Boots)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.072, 0, 0);
    const leg = createContouredLimbMesh(
      [
        [0.034, -0.20],
        [0.042, -0.10],
        [0.044, 0.0],
      ],
      isFemale ? stripedLegMat : brownPantsMat,
      12,
    );
    const foot = createSmoothRoundedBoxMesh(0.072, 0.062, 0.115, 0.018, bootMat, 3);
    foot.position.set(0, -0.225, 0.022);
    pivot.add(leg, foot);
    pelvisGroup.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);

  root.scale.setScalar(scale);
  return {
    root,
    pelvisGroup,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftWing,
    rightWing,
    umbrellaPivot,
    propGroup,
    shakerPivot,
  };
}

export interface OldBeeCarpenterRig extends BeeFolkRig {
  canePivot: THREE.Group;
  hammerPivot: THREE.Group;
  carryPlankGroup: THREE.Group;
  appleBasketGroup: THREE.Group;
  basketApples: THREE.Group[];
  groceryBagGroup: THREE.Group;
  waterBucketGroup: THREE.Group;
  ladleProp: THREE.Group;
  spoonProp: THREE.Group;
  redAppleProp: THREE.Group;
  umbrellaCanopyPivot: THREE.Group;
  snackProp: THREE.Group;
}

export function createOldBeeCarpenterModel(scale = 1.02): OldBeeCarpenterRig {
  const root = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.29;
  root.add(pelvisGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.18;
  pelvisGroup.add(bodyGroup);

  const beeGoldMat = new THREE.MeshStandardMaterial({ color: 0xf4b41a, roughness: 0.56 });
  const beeDarkMat = new THREE.MeshStandardMaterial({ color: 0x2a180d, roughness: 0.65 });
  const creamShirtMat = new THREE.MeshStandardMaterial({ color: 0xede2cf, roughness: 0.80 });
  const woolVestMat = new THREE.MeshStandardMaterial({ color: 0x6c3e21, roughness: 0.86 });
  const breechesMat = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.84 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1f, roughness: 0.64 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x331d10, roughness: 0.58 });
  const caneWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c461f, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.26,
    metalness: 0.82,
  });
  const whiteHairMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const stripedLegMat = new THREE.MeshStandardMaterial({
    map: createStripedBeeLegTexture(),
    roughness: 0.74,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    map: createGoldVeinedWingTexture(),
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.24,
    side: THREE.DoubleSide,
  });

  // 1. Torso: Oatmeal Collared Shirt + Textured Brown Wool Waistcoat + 3 Brass Buttons + Belt
  const shirtCore = createContouredLimbMesh(
    [
      [0.01, -0.19],
      [0.195, -0.17],
      [0.188, 0.0],
      [0.155, 0.16],
      [0.06, 0.21],
    ],
    creamShirtMat,
    18,
  );
  bodyGroup.add(shirtCore);

  // Open waistcoat panels wrapping sides & back
  const vestBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.20, 0.34, 18, 1, false, Math.PI * 0.28, Math.PI * 1.44),
    woolVestMat,
  );
  vestBack.position.y = -0.01;
  bodyGroup.add(vestBack);
  [-1, 1].forEach((side) => {
    const frontPanel = createSmoothRoundedBoxMesh(0.105, 0.33, 0.075, 0.02, woolVestMat, 2);
    frontPanel.position.set(side * 0.095, -0.01, 0.125);
    frontPanel.rotation.y = side * -0.22;
    bodyGroup.add(frontPanel);
  });
  // 3 Brass waistcoat buttons + chest pocket
  [0.08, 0.01, -0.06].forEach((by) => {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.014, 7, 7), brassMat);
    btn.position.set(-0.042, by, 0.168);
    bodyGroup.add(btn);
  });
  const pocketTrim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.016, 0.02), woolVestMat);
  pocketTrim.position.set(0.09, 0.05, 0.168);
  bodyGroup.add(pocketTrim);

  // Leather belt & rectangular brass buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.022, 8, 22), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = -0.165;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.052, 0.026), brassMat);
  buckle.position.set(0, -0.165, 0.188);
  bodyGroup.add(belt, buckle);

  // Shirt Collar
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.036, 0.08), creamShirtMat);
  collarL.position.set(-0.065, 0.185, 0.065);
  collarL.rotation.set(0.25, 0.25, -0.28);
  const collarR = collarL.clone();
  collarR.position.x = 0.065;
  collarR.rotation.set(0.25, -0.25, 0.28);
  bodyGroup.add(collarL, collarR);

  // 2. Striped Bee Abdomen Tail + Gold-Veined Bee Wings
  const abd1 = new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 12), beeGoldMat);
  abd1.scale.set(0.95, 0.9, 1.10);
  abd1.position.set(0, -0.06, -0.18);
  const abd2 = new THREE.Mesh(new THREE.SphereGeometry(0.136, 14, 12), beeDarkMat);
  abd2.position.set(0, -0.09, -0.27);
  const abd3 = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 10), beeGoldMat);
  abd3.position.set(0, -0.11, -0.35);
  bodyGroup.add(abd1, abd2, abd3);

  const makeWing = (side: -1 | 1): THREE.Mesh => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), wingMat);
    w.position.set(side * 0.24, 0.14, -0.19);
    w.rotation.set(0.26, side * 0.44, side * -0.16);
    bodyGroup.add(w);
    return w;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // 3. Wise Elder Bee Head: Fluffy White Beard, Mustache, Wispy Side Hair, Round Spectacles & Curved Antennae
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.35;
  bodyGroup.add(headGroup);

  const head = createSculptedHeadMesh(0.152, beeGoldMat, 0.90);
  headGroup.add(head);
  attachAnimeFacePatch(headGroup, 0.152, 1.0, 1.0, 1.0, 'bee', 0.90, createOldBeeFaceTexture());

  // Full sculpted white beard + handlebar mustache + fluffy sideburns
  const beardCore = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), whiteHairMat);
  beardCore.scale.set(1.18, 0.82, 0.72);
  beardCore.position.set(0, -0.092, 0.095);
  const mustL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 9, 8), whiteHairMat);
  mustL.scale.set(1.45, 0.65, 0.72);
  mustL.position.set(-0.044, -0.036, 0.142);
  mustL.rotation.z = 0.22;
  const mustR = mustL.clone();
  mustR.position.x = 0.044;
  mustR.rotation.z = -0.22;
  const sideHairL = new THREE.Mesh(new THREE.SphereGeometry(0.072, 9, 8), whiteHairMat);
  sideHairL.scale.set(0.65, 1.15, 0.95);
  sideHairL.position.set(-0.135, 0.02, -0.01);
  const sideHairR = sideHairL.clone();
  sideHairR.position.x = 0.135;
  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    whiteHairMat,
  );
  backHair.position.set(0, 0.02, -0.02);
  headGroup.add(beardCore, mustL, mustR, sideHairL, sideHairR, backHair);

  // Round dark spectacles
  [-0.055, 0.055].forEach((gx) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.006, 6, 18), leatherMat);
    rim.position.set(gx, 0.015, 0.148);
    headGroup.add(rim);
  });
  const gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.007, 0.007), leatherMat);
  gBridge.position.set(0, 0.018, 0.150);
  headGroup.add(gBridge);

  // Brown curved bee antennae
  [-0.055, 0.055].forEach((ax) => {
    const ant = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.15, 4, 8), beeDarkMat);
    ant.position.set(ax, 0.175, 0.04);
    ant.rotation.x = 0.35;
    ant.rotation.z = ax < 0 ? 0.32 : -0.32;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), beeDarkMat);
    tip.position.set(ax * 1.48, 0.245, 0.095);
    headGroup.add(ant, tip);
  });

  // 4. Arms with Rolled Oatmeal Sleeves + Walking Cane (Left) & Repair Hammer (Right)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.178, 0.14, 0);
    const sleeve = createContouredLimbMesh(
      [
        [0.036, -0.15],
        [0.045, -0.07],
        [0.042, 0.0],
      ],
      creamShirtMat,
      12,
    );
    const forearm = createContouredLimbMesh(
      [
        [0.028, -0.22],
        [0.033, -0.15],
      ],
      beeGoldMat,
      10,
    );
    const hand = createSculptedHand(beeGoldMat, 0.92);
    hand.position.y = -0.23;
    pivot.add(sleeve, forearm, hand);
    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArmPivot = makeArm(-1);
  const rightArmPivot = makeArm(1);

  // Gnarled Wooden Walking Cane in Left Hand
  const canePivot = new THREE.Group();
  canePivot.position.set(0, -0.23, 0.04);
  const caneShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.015, 0.56, 8), caneWoodMat);
  caneShaft.position.y = -0.20;
  const caneHook = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.018, 7, 12, Math.PI * 1.15), caneWoodMat);
  caneHook.position.set(0, 0.07, 0.035);
  caneHook.rotation.y = Math.PI / 2;
  canePivot.add(caneShaft, caneHook);
  leftArmPivot.add(canePivot);

  // Carpenter Mallet / Hammer in Right Hand for Repairing the Hilltop House
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0, -0.23, 0.04);
  const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.30, 6), caneWoodMat);
  hHandle.rotation.x = Math.PI / 2;
  hHandle.position.z = 0.12;
  const hHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.13, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 }),
  );
  hHead.rotation.z = Math.PI / 2;
  hHead.position.z = 0.25;
  hammerPivot.add(hHandle, hHead);
  rightArmPivot.add(hammerPivot);

  // Toggleable timber planks carried in both arms during the hilltop house construction cutscene
  const carryPlankGroup = new THREE.Group();
  carryPlankGroup.position.set(0, -0.02, 0.29);
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x9c6e44, roughness: 0.82 });
  [-0.032, 0.032].forEach((py, idx) => {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.052, 0.14), plankMat);
    pl.position.set(idx * 0.03 - 0.015, py, 0);
    pl.rotation.z = idx === 0 ? 0.03 : -0.025;
    pl.castShadow = true;
    carryPlankGroup.add(pl);
  });
  carryPlankGroup.visible = false;
  bodyGroup.add(carryPlankGroup);

  // Rustic Amber & Oak Umbrella for Usta Çınar in rain
  const umbrellaPivot = new THREE.Group();
  umbrellaPivot.position.set(0, -0.22, 0.02);
  umbrellaPivot.rotation.set(1.04, 0, 0.16);
  umbrellaPivot.visible = false;

  const obUmbWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });
  const obUmbCanopyMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.44,
    side: THREE.DoubleSide,
  });
  const obUmbTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.50,
    side: THREE.DoubleSide,
  });
  const obGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.11, 8), obUmbWoodMat);
  obGrip.position.y = 0.02;
  const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.76, 8), obUmbWoodMat);
  obShaft.position.y = 0.38;
  const umbrellaCanopyPivot = new THREE.Group();
  umbrellaCanopyPivot.position.set(-0.04, 0.68, -0.02);
  const obDome = new THREE.Mesh(new THREE.ConeGeometry(0.50, 0.19, 10, 1, true), obUmbCanopyMat);
  obDome.castShadow = true;
  const obRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.015, 6, 10), obUmbTrimMat);
  obRim.rotation.x = Math.PI / 2;
  obRim.position.y = -0.085;
  const obFinial = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 6), obUmbWoodMat);
  obFinial.position.y = 0.125;
  umbrellaCanopyPivot.add(obDome, obRim, obFinial);
  umbrellaPivot.add(obGrip, obShaft, umbrellaCanopyPivot);
  rightArmPivot.add(umbrellaPivot);

  // Old Bee Carpenter Drink & Honey Biscuit Break Props
  const teaGlass = new THREE.Group();
  teaGlass.position.set(0, -0.22, 0.055);
  teaGlass.rotation.x = Math.PI * 0.42;
  const obSaucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.040, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24 }),
  );
  obSaucer.position.y = -0.038;
  const obTeaCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.040, 0.031, 0.086, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.2 }),
  );
  teaGlass.add(obSaucer, obTeaCup);
  teaGlass.visible = false;
  rightArmPivot.add(teaGlass);

  const coffeeCup = new THREE.Group();
  coffeeCup.position.set(0, -0.22, 0.055);
  coffeeCup.rotation.x = Math.PI * 0.42;
  const obMug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.036, 0.09, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 }),
  );
  const obCofFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.012, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.2 }),
  );
  obCofFill.position.y = 0.038;
  coffeeCup.add(obMug, obCofFill);
  coffeeCup.visible = false;
  rightArmPivot.add(coffeeCup);

  const snackProp = new THREE.Group();
  snackProp.position.set(0, -0.22, 0.052);
  snackProp.rotation.x = Math.PI * 0.4;
  const obBun = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.62 }),
  );
  obBun.scale.set(1.15, 0.72, 0.95);
  snackProp.add(obBun);
  snackProp.visible = false;
  rightArmPivot.add(snackProp);

  // Shared helper materials for Old Mike's daily-routine carried props
  const appleRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.26, metalness: 0.04 });
  const appleStemMat = new THREE.MeshStandardMaterial({ color: 0x4b2c15, roughness: 0.88 });
  const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.62 });
  const wickerMat = new THREE.MeshStandardMaterial({ color: 0xb07d48, roughness: 0.88 });
  const wickerRimMat = new THREE.MeshStandardMaterial({ color: 0x85582d, roughness: 0.84 });
  const burlapMat = new THREE.MeshStandardMaterial({ color: 0xc6a574, roughness: 0.92 });
  const breadCrustMat = new THREE.MeshStandardMaterial({ color: 0xc98236, roughness: 0.72 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea7a1a, roughness: 0.42 });
  const ironBandMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.38, metalness: 0.82 });
  const bucketWaterMat = new THREE.MeshStandardMaterial({
    color: 0x2b82a4,
    emissive: 0x0c3040,
    emissiveIntensity: 0.32,
    roughness: 0.08,
    metalness: 0.72,
  });
  const pewterMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.26, metalness: 0.84 });

  const makeMiniApple = (r = 0.036): THREE.Group => {
    const ag = new THREE.Group();
    const orb = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 8), appleRedMat);
    orb.scale.set(1.06, 0.94, 1.06);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r * 0.1, r * 0.55, 5), appleStemMat);
    stem.position.y = r * 1.02;
    stem.rotation.z = 0.18;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 6, 5), leafGreenMat);
    leaf.scale.set(1.3, 0.28, 0.68);
    leaf.position.set(r * 0.34, r * 1.04, 0);
    leaf.rotation.z = -0.35;
    ag.add(orb, stem, leaf);
    return ag;
  };

  // Woven Orchard Apple Basket carried in front with 5 individually toggleable red apples
  const appleBasketGroup = new THREE.Group();
  appleBasketGroup.position.set(0, -0.05, 0.29);
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.102, 0.155, 14), wickerMat);
  bBody.castShadow = true;
  const bRimTop = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.015, 7, 16), wickerRimMat);
  bRimTop.rotation.x = Math.PI / 2;
  bRimTop.position.y = 0.075;
  const bRimMid = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.009, 6, 16), wickerRimMat);
  bRimMid.rotation.x = Math.PI / 2;
  const bHandle = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.012, 7, 16, Math.PI), wickerRimMat);
  bHandle.position.y = 0.074;
  appleBasketGroup.add(bBody, bRimTop, bRimMid, bHandle);
  const basketApples: THREE.Group[] = [];
  const appleOffsets: [number, number, number][] = [
    [-0.052, 0.082, 0.036],
    [0.052, 0.082, 0.034],
    [-0.044, 0.082, -0.044],
    [0.046, 0.082, -0.042],
    [0, 0.118, 0],
  ];
  appleOffsets.forEach(([ax, ay, az]) => {
    const ap = makeMiniApple(0.038);
    ap.position.set(ax, ay, az);
    appleBasketGroup.add(ap);
    basketApples.push(ap);
  });
  appleBasketGroup.visible = false;
  bodyGroup.add(appleBasketGroup);

  // Market Grocery Satchel carried from Right Hand when returning from Manav
  const groceryBagGroup = new THREE.Group();
  groceryBagGroup.position.set(0.02, -0.27, 0.03);
  const bagPouch = createSmoothRoundedBoxMesh(0.18, 0.21, 0.12, 0.028, burlapMat, 2);
  bagPouch.position.y = -0.10;
  bagPouch.castShadow = true;
  const bagCuff = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.028, 0.13), wickerRimMat);
  bagCuff.position.y = 0.005;
  const bagStrap = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 6, 12, Math.PI), wickerRimMat);
  bagStrap.position.y = 0.012;
  bagStrap.rotation.y = Math.PI / 2;
  const baguette = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.13, 4, 8), breadCrustMat);
  baguette.position.set(-0.048, 0.068, -0.01);
  baguette.rotation.z = 0.34;
  const greens = new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), leafGreenMat);
  greens.position.set(0.042, 0.048, -0.01);
  const bagApple = makeMiniApple(0.028);
  bagApple.position.set(0.0, 0.042, 0.028);
  const bagOrange = new THREE.Mesh(new THREE.SphereGeometry(0.029, 8, 7), orangeMat);
  bagOrange.position.set(0.052, 0.036, 0.026);
  groceryBagGroup.add(bagPouch, bagCuff, bagStrap, baguette, greens, bagApple, bagOrange);
  groceryBagGroup.visible = false;
  rightArmPivot.add(groceryBagGroup);

  // Brimming Oak Water Bucket carried in Right Hand from the Stone Well into the House
  const waterBucketGroup = new THREE.Group();
  waterBucketGroup.position.set(0.02, -0.26, 0.03);
  const wbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.084, 0.175, 12), caneWoodMat);
  wbBody.position.y = -0.135;
  wbBody.castShadow = true;
  const wbHoopT = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.008, 6, 14), ironBandMat);
  wbHoopT.rotation.x = Math.PI / 2;
  wbHoopT.position.y = -0.075;
  const wbHoopB = new THREE.Mesh(new THREE.TorusGeometry(0.090, 0.008, 6, 14), ironBandMat);
  wbHoopB.rotation.x = Math.PI / 2;
  wbHoopB.position.y = -0.185;
  const wbBail = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.007, 6, 14, Math.PI), ironBandMat);
  wbBail.position.y = -0.048;
  wbBail.rotation.y = Math.PI / 2;
  const wbWater = new THREE.Mesh(new THREE.CircleGeometry(0.098, 12), bucketWaterMat);
  wbWater.rotation.x = -Math.PI / 2;
  wbWater.position.y = -0.055;
  waterBucketGroup.add(wbBody, wbHoopT, wbHoopB, wbBail, wbWater);
  waterBucketGroup.visible = false;
  rightArmPivot.add(waterBucketGroup);

  // Turned Wooden Cooking Ladle for Stirring the Hearth Cauldron
  const ladleProp = new THREE.Group();
  ladleProp.position.set(0, -0.23, 0.04);
  const lShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.44, 7), caneWoodMat);
  lShaft.rotation.x = Math.PI * 0.48;
  lShaft.position.z = 0.19;
  const lCup = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 10, 7, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
    wickerRimMat,
  );
  lCup.position.set(0, -0.01, 0.41);
  ladleProp.add(lShaft, lCup);
  ladleProp.visible = false;
  rightArmPivot.add(ladleProp);

  // Pewter Dinner Spoon for Eating Seated Meals
  const spoonProp = new THREE.Group();
  spoonProp.position.set(0, -0.22, 0.048);
  const spHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.16, 6), pewterMat);
  spHandle.rotation.x = Math.PI * 0.45;
  spHandle.position.z = 0.068;
  const spBowl = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), pewterMat);
  spBowl.scale.set(0.88, 0.34, 1.32);
  spBowl.position.set(0, 0.008, 0.148);
  spoonProp.add(spHandle, spBowl);
  spoonProp.visible = false;
  rightArmPivot.add(spoonProp);

  // Crisp Glossy Red Apple for Fruit Picking & Snacking
  const redAppleProp = makeMiniApple(0.044);
  redAppleProp.position.set(0, -0.23, 0.048);
  redAppleProp.visible = false;
  rightArmPivot.add(redAppleProp);

  // 5. Puffed Brown Breeches + Yellow-Black Striped Socks + Brown Work Boots
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.082, 0, 0);
    const breeches = createContouredLimbMesh(
      [
        [0.042, -0.13],
        [0.078, -0.06],
        [0.068, 0.0],
      ],
      breechesMat,
      12,
    );
    const sock = createContouredLimbMesh(
      [
        [0.034, -0.21],
        [0.040, -0.12],
      ],
      stripedLegMat,
      10,
    );
    const boot = createSmoothRoundedBoxMesh(0.088, 0.072, 0.138, 0.022, bootMat, 3);
    boot.position.set(0, -0.23, 0.026);
    pivot.add(breeches, sock, boot);
    pelvisGroup.add(pivot);
    return pivot;
  };
  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);

  root.scale.setScalar(scale);
  return {
    root,
    pelvisGroup,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftWing,
    rightWing,
    umbrellaPivot,
    umbrellaCanopyPivot,
    canePivot,
    hammerPivot,
    carryPlankGroup,
    appleBasketGroup,
    basketApples,
    groceryBagGroup,
    waterBucketGroup,
    ladleProp,
    spoonProp,
    redAppleProp,
    teaGlass,
    coffeeCup,
    snackProp,
  };
}

// ── Denizciler Çayırı Özel Dükkan Meshleri & Kıyafet Menüsü Sergileri ──

export function createCatalogOutfitDisplayMesh(outfitId: OutfitId, onStand = false): THREE.Group {
  const g = new THREE.Group();
  const spec = OUTFIT_CATALOG.find((o) => o.id === outfitId) ?? OUTFIT_CATALOG[0];
  const primaryMat = new THREE.MeshStandardMaterial({
    color: spec.swatchHex,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c36b, roughness: 0.25, metalness: 0.84 });
  const woodHangerMat = new THREE.MeshStandardMaterial({ color: 0x8b522a, roughness: 0.68 });
  const standBaseMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.62 });

  if (onStand) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.045, 14), standBaseMat);
    base.position.y = 0.022;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.88, 10), standBaseMat);
    pole.position.y = 0.46;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 10), standBaseMat);
    neck.position.y = 1.24;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goldMat);
    knob.position.y = 1.30;
    g.add(base, pole, neck, knob);
  } else {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 12, Math.PI * 1.4), goldMat);
    hook.position.y = 0.005;
    const hangerL = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.018, 0.016), woodHangerMat);
    hangerL.position.set(-0.052, -0.048, 0);
    hangerL.rotation.z = 0.34;
    const hangerR = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.018, 0.016), woodHangerMat);
    hangerR.position.set(0.052, -0.048, 0);
    hangerR.rotation.z = -0.34;
    g.add(hook, hangerL, hangerR);
  }

  const garment = new THREE.Group();
  garment.position.y = onStand ? 1.25 : 0;

  if (outfitId === 'classic') {
    const hoodie = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.074, 0.22, 14), primaryMat);
    hoodie.scale.set(1.12, 1, 0.72);
    hoodie.position.y = -0.17;
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), primaryMat);
    hood.position.set(0, -0.06, -0.025);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.02), primaryMat);
    pocket.position.set(0, -0.22, 0.064);
    [-1, 1].forEach((side) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.18, 10), primaryMat);
      sleeve.position.set(side * 0.115, -0.15, 0);
      sleeve.rotation.z = side * 0.22;
      const jeanLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.31, 12), accentMat);
      jeanLeg.position.set(side * 0.045, -0.43, 0);
      garment.add(sleeve, jeanLeg);
    });
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.105), accentMat);
    waist.position.y = -0.295;
    garment.add(hoodie, hood, pocket, waist);
  } else if (outfitId === 'princess') {
    const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.16, 14), primaryMat);
    bodice.scale.set(1.12, 1, 0.72);
    bodice.position.y = -0.14;
    [-1, 1].forEach((side) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), primaryMat);
      puff.position.set(side * 0.10, -0.105, 0);
      garment.add(puff);
    });
    const skirtProfile = [
      new THREE.Vector2(0.056, 0),
      new THREE.Vector2(0.135, -0.14),
      new THREE.Vector2(0.205, -0.34),
      new THREE.Vector2(0.225, -0.46),
    ];
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtProfile, 22), accentMat);
    skirt.scale.set(1.06, 1, 0.82);
    skirt.position.y = -0.21;
    const waistGem = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), primaryMat);
    waistGem.position.set(0, -0.21, 0.055);
    const frill = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.012, 6, 20), trimWhiteMat);
    frill.rotation.x = Math.PI / 2;
    frill.scale.set(1.06, 0.82, 1);
    frill.position.y = -0.63;
    garment.add(bodice, skirt, waistGem, frill);
  } else if (outfitId === 'hoodie_skirt') {
    const hoodie = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.19, 14), primaryMat);
    hoodie.scale.set(1.12, 1, 0.72);
    hoodie.position.y = -0.155;
    [-1, 1].forEach((side) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.16, 10), primaryMat);
      sleeve.position.set(side * 0.11, -0.145, 0);
      sleeve.rotation.z = side * 0.24;
      garment.add(sleeve);
    });
    const starMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), starMat);
    star.scale.set(1, 1, 0.35);
    star.position.set(0, -0.155, 0.064);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.155, 0.25, 16), accentMat);
    skirt.scale.set(1.06, 1, 0.78);
    skirt.position.y = -0.36;
    garment.add(hoodie, star, skirt);
  } else if (outfitId === 'academy' || outfitId === 'sweater_plaid') {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.080, 0.070, 0.19, 14), primaryMat);
    top.scale.set(1.12, 1, 0.72);
    top.position.y = -0.155;
    [-1, 1].forEach((side) => {
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.027, 0.16, 10), primaryMat);
      sleeve.position.set(side * 0.11, -0.145, 0);
      sleeve.rotation.z = side * 0.24;
      garment.add(sleeve);
    });
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.105, 0.018), accentMat);
    tie.position.set(0, -0.135, 0.062);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.155, 0.25, 16), accentMat);
    skirt.scale.set(1.06, 1, 0.78);
    skirt.position.y = -0.36;
    const plaidStripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.008, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 }),
    );
    plaidStripe.rotation.x = Math.PI / 2;
    plaidStripe.scale.set(1.06, 0.78, 1);
    plaidStripe.position.y = -0.43;
    garment.add(top, tie, skirt, plaidStripe);
  } else if (outfitId === 'gothic') {
    const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.056, 0.17, 14), primaryMat);
    bodice.scale.set(1.12, 1, 0.72);
    bodice.position.y = -0.145;
    [-1, 1].forEach((side) => {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.014), accentMat);
      lace.position.set(0, -0.145, 0.054);
      lace.rotation.z = side * 0.55;
      const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), primaryMat);
      sleeve.position.set(side * 0.095, -0.105, 0);
      garment.add(lace, sleeve);
    });
    const skirtProfile = [
      new THREE.Vector2(0.056, 0),
      new THREE.Vector2(0.13, -0.15),
      new THREE.Vector2(0.195, -0.38),
      new THREE.Vector2(0.21, -0.44),
    ];
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtProfile, 20), primaryMat);
    skirt.scale.set(1.06, 1, 0.80);
    skirt.position.y = -0.22;
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.012, 6, 20), accentMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.scale.set(1.06, 0.80, 1);
    hemTrim.position.y = -0.62;
    garment.add(bodice, skirt, hemTrim);
  } else {
    // beach
    const crop = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.13, 14), primaryMat);
    crop.scale.set(1.12, 1, 0.72);
    crop.position.y = -0.125;
    const knot = createCuteRibbonBow(primaryMat, 0.65);
    knot.position.set(0, -0.175, 0.055);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.165, 0.28, 16), accentMat);
    skirt.scale.set(1.06, 1, 0.78);
    skirt.position.y = -0.36;
    garment.add(crop, knot, skirt);
  }

  garment.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  g.add(garment);
  return g;
}

function addTerracottaBarrelRoofPanel(
  group: THREE.Group,
  width: number,
  slopeLength: number,
  cx: number,
  cy: number,
  cz: number,
  rotX: number,
  rotY: number,
  tileMatA: THREE.Material,
  tileMatB: THREE.Material,
  underMat: THREE.Material,
): void {
  const panel = new THREE.Group();
  panel.position.set(cx, cy, cz);
  panel.rotation.order = 'YXZ';
  panel.rotation.y = rotY;
  panel.rotation.x = rotX;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, slopeLength), underMat);
  deck.castShadow = true;
  deck.receiveShadow = true;
  panel.add(deck);

  const cols = Math.max(4, Math.round(width / 0.24));
  const colStep = width / cols;
  for (let i = 0; i < cols; i++) {
    const tx = -width * 0.5 + colStep * (i + 0.5);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.098, slopeLength + 0.06, 7, 1, false, -Math.PI * 0.5, Math.PI),
      i % 2 === 0 ? tileMatA : tileMatB,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(tx, 0.045, 0);
    barrel.castShadow = true;
    panel.add(barrel);
  }
  group.add(panel);
}

function createManavSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const woodGrad = ctx.createLinearGradient(0, 0, 0, 192);
  woodGrad.addColorStop(0, '#dba25e');
  woodGrad.addColorStop(0.5, '#cc904c');
  woodGrad.addColorStop(1, '#ba7c3b');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 0, 1024, 192);

  // Horizontal plank seams & subtle grain
  ctx.strokeStyle = 'rgba(72, 38, 12, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(1024, 64);
  ctx.moveTo(0, 128);
  ctx.lineTo(1024, 128);
  ctx.stroke();

  // Outer carved oak border
  ctx.strokeStyle = '#6f3e19';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 1010, 178);

  // Left red apple emblem
  ctx.fillStyle = '#166534';
  ctx.beginPath();
  ctx.ellipse(96, 46, 26, 10, -0.35, 0, Math.PI * 2);
  ctx.ellipse(166, 44, 24, 9, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(132, 106, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fca5a5';
  ctx.beginPath();
  ctx.ellipse(114, 86, 12, 18, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c3416';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(132, 62);
  ctx.quadraticCurveTo(136, 42, 148, 34);
  ctx.stroke();

  // Center bold emerald serif text "MANAV"
  ctx.font = 'bold 124px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#064e3b';
  ctx.fillText('MANAV', 514, 104);
  ctx.fillStyle = '#15803d';
  ctx.fillText('MANAV', 510, 100);

  // Right purple grape cluster emblem
  const grapePts: [number, number][] = [
    [868, 76], [892, 74], [916, 78],
    [856, 98], [880, 98], [904, 98], [926, 98],
    [868, 120], [892, 120], [914, 120],
    [880, 142], [902, 142], [890, 160],
  ];
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.ellipse(892, 46, 30, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  grapePts.forEach(([gx, gy], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#6d28d9' : '#7c3aed';
    ctx.beginPath();
    ctx.arc(gx, gy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(gx - 4, gy - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = getOrCreateCachedTex('manav_sign', () => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
  return tex;
}

function createClothingShopSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b47a44';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#5c361a';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, 492, 364);
  ctx.strokeStyle = 'rgba(58, 30, 12, 0.35)';
  ctx.lineWidth = 4;
  [96, 192, 288].forEach((py) => {
    ctx.beginPath();
    ctx.moveTo(16, py);
    ctx.lineTo(496, py);
    ctx.stroke();
  });

  // Painted black dress icon
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(132, 74);
  ctx.lineTo(222, 74);
  ctx.lineTo(256, 118);
  ctx.lineTo(234, 146);
  ctx.lineTo(208, 128);
  ctx.lineTo(202, 178);
  ctx.lineTo(246, 304);
  ctx.lineTo(108, 304);
  ctx.lineTo(152, 178);
  ctx.lineTo(146, 128);
  ctx.lineTo(120, 146);
  ctx.lineTo(98, 118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(148, 176);
  ctx.lineTo(206, 176);
  ctx.stroke();

  // Curved yellow tailor measuring tape beside dress
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(298, 300);
  ctx.bezierCurveTo(370, 275, 290, 195, 376, 170);
  ctx.stroke();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = getOrCreateCachedTex('clothing_shop_sign', () => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
  return tex;
}

function createBlacksmithSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c6635';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#4f2c14';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 490, 362);

  // Heavy iron hammer silhouette
  ctx.save();
  ctx.translate(230, 125);
  ctx.rotate(-0.62);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-52, -26, 104, 52);
  ctx.fillStyle = '#27170d';
  ctx.fillRect(-14, 24, 28, 115);
  ctx.restore();

  // Heavy anvil silhouette
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(118, 224);
  ctx.lineTo(394, 224);
  ctx.lineTo(348, 258);
  ctx.lineTo(295, 260);
  ctx.lineTo(312, 316);
  ctx.lineTo(200, 316);
  ctx.lineTo(217, 260);
  ctx.lineTo(156, 252);
  ctx.closePath();
  ctx.fill();

  const tex = getOrCreateCachedTex('blacksmith_sign', () => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
  return tex;
}

function createFleurBannerTexture(
  bgHex = '#991b1b',
  emblemHex = '#facc15',
  stripedCream = false,
): THREE.CanvasTexture {
  return getOrCreateCachedTex(`fleur_banner_${bgHex}_${emblemHex}_${stripedCream}`, () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 384);
    if (stripedCream) {
      ctx.fillStyle = '#e7d7b8';
      ctx.fillRect(88, 0, 80, 384);
    }
    ctx.strokeStyle = emblemHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 228, 356);

    ctx.fillStyle = stripedCream ? bgHex : emblemHex;
    ctx.beginPath();
    ctx.ellipse(128, 138, 22, 64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(86, 178, 32, 18, -0.5, 0, Math.PI * 2);
    ctx.ellipse(170, 178, 32, 18, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(88, 204, 80, 14);
    ctx.beginPath();
    ctx.moveTo(106, 220);
    ctx.lineTo(150, 220);
    ctx.lineTo(128, 262);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  });
}

export function createSailorMeadowManavBuilding(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.86 }),
    'plaster',
    lightenHouseHex(0xf4ead5, 0.34),
    0xf4ead5,
  );
  const stonePlinthMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      color: 0xa6a39c,
      roughness: 0.88,
    }),
    'stone',
    0xa6a39c,
    0x98958e,
  );
  const tileFloorMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0xc9966b,
      roughness: 0.72,
    }),
    'wood_flat',
    0xc9966b,
    0xc9966b,
  );
  const oakWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x8a5329,
      roughness: 0.76,
    }),
    'wood_flat',
    0x8a5329,
    0x965c2f,
  );
  const darkWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x61381b,
      roughness: 0.80,
    }),
    'wood_flat',
    0x61381b,
    0x6e4020,
  );
  const crateWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0xb67e49,
      roughness: 0.78,
    }),
    'wood_flat',
    0xb67e49,
    0xbd854e,
  );
  const roofTileA = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0xc85d3d, roughness: 0.74 }),
    'roof',
    lightenHouseHex(0xc85d3d, 0.28),
    0xc85d3d,
  );
  const roofTileB = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0xb24a2e, roughness: 0.76 }),
    'roof',
    lightenHouseHex(0xb24a2e, 0.28),
    0xb24a2e,
  );
  const roofBaseMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x7a341e, roughness: 0.84 }),
    'roof',
    lightenHouseHex(0x7a341e, 0.28),
    0x7a341e,
  );
  const awnGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
  const awnWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.74 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.44, metalness: 0.74 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xffc864,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  // Produce materials
  const redAppleMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.36 });
  const greenAppleMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.38 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.44 });
  const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.34 });
  const cucumberMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.42 });
  const bananaMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x4d9b36, roughness: 0.65 });
  const carrotMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.52 });
  const grapeMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.42 });
  const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68 });

  // 1. Stone Plinth & Warm Tiled Interior Floor (walkable top y = 0.14)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.14, 5.0), stonePlinthMat);
  plinth.position.set(0, 0.07, -0.15);
  plinth.receiveShadow = true;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.02, 4.4), tileFloorMat);
  floor.position.set(0, 0.145, -0.15);
  floor.receiveShadow = true;
  group.add(plinth, floor);

  // Cream plaster front pillars, side walls, back wall & wooden timber frame
  [-3.06, 3.06].forEach((sx) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 3.24, 0.72), plasterMat);
    pillar.position.set(sx, 1.72, 1.88);
    pillar.castShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.95, 0.18), oakWoodMat);
    post.position.set(sx - Math.sign(sx) * 0.28, 1.58, 2.02);
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.24, 4.46), plasterMat);
    sideWall.position.set(sx + Math.sign(sx) * 0.06, 1.72, -0.25);
    sideWall.castShadow = true;
    group.add(pillar, post, sideWall);
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.48, 3.24, 0.26), plasterMat);
  backWall.position.set(0, 1.72, -2.42);
  backWall.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.14, 4.65), darkWoodMat);
  ceiling.position.set(0, 2.86, -0.12);
  const topCornicePlate = new THREE.Mesh(new THREE.BoxGeometry(6.56, 0.20, 4.74), darkWoodMat);
  topCornicePlate.position.set(0, 3.28, -0.14);
  const atticInfill = new THREE.Mesh(new THREE.BoxGeometry(5.60, 0.34, 3.80), roofBaseMat);
  atticInfill.position.set(0, 3.48, -0.14);
  group.add(backWall, ceiling, topCornicePlate, atticInfill);

  [-2.0, -0.65, 0.65, 2.0].forEach((bx) => {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 4.35), darkWoodMat);
    beam.position.set(bx, 2.74, -0.12);
    group.add(beam);
  });

  // 2. Front Wooden "MANAV" Fascia Signboard + 3D Relief Apple & Grapes
  const signBacking = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.84, 0.22), oakWoodMat);
  signBacking.position.set(0, 3.06, 1.98);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.14, 0.76),
    new THREE.MeshStandardMaterial({ map: createManavSignTexture(), roughness: 0.56 }),
  );
  signFace.position.set(0, 3.06, 2.10);
  group.add(signBacking, signFace);

  // Subtle 3D relief fruit accents on left/right of sign
  const reliefApple = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), redAppleMat);
  reliefApple.scale.set(1.0, 0.95, 0.45);
  reliefApple.position.set(-2.26, 3.04, 2.12);
  group.add(reliefApple);
  [-0.06, 0.06, 0.0].forEach((gx, idx) => {
    const gBall = new THREE.Mesh(new THREE.SphereGeometry(0.052, 7, 6), grapeMat);
    gBall.position.set(2.26 + gx, 3.06 - idx * 0.05, 2.12);
    group.add(gBall);
  });

  // 3. Mitered Terracotta Barrel-Tile Hipped Roof (zero overlapping slopes at hips!)
  {
    const roofCenterZ = -0.14;
    const eaveY = 3.36;
    const halfW = 3.56;
    const halfD = 2.66;
    const peakH = 1.24;
    const ridgeHalf = halfW - halfD; // 0.90m (exact 45° hip miters)
    const slopeLenFB = Math.hypot(halfD, peakH);
    const tiltFB = Math.atan2(peakH, halfD);
    const slopeLenLR = Math.hypot(halfD, peakH);
    const tiltLR = Math.atan2(peakH, halfD);

    const addMiteredHipSlope = (
      baseHalfSpan: number,
      topHalfSpan: number,
      slopeLen: number,
      cx: number,
      cz: number,
      rotX: number,
      rotY: number,
    ) => {
      const slopeGrp = new THREE.Group();
      slopeGrp.position.set(cx, eaveY + peakH * 0.5, cz);
      slopeGrp.rotation.order = 'YXZ';
      slopeGrp.rotation.y = rotY;
      slopeGrp.rotation.x = rotX;

      // Extruded trapezoid/triangle deck along slope XY, centered in thickness (Z in shape-space -> local Y)
      const deckShape = new THREE.Shape();
      deckShape.moveTo(-baseHalfSpan, slopeLen * 0.5);
      deckShape.lineTo(baseHalfSpan, slopeLen * 0.5);
      if (topHalfSpan > 0.02) {
        deckShape.lineTo(topHalfSpan, -slopeLen * 0.5);
        deckShape.lineTo(-topHalfSpan, -slopeLen * 0.5);
      } else {
        deckShape.lineTo(0, -slopeLen * 0.5);
      }
      deckShape.closePath();

      const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.08, bevelEnabled: false });
      deckGeo.rotateX(Math.PI / 2);
      deckGeo.translate(0, 0.04, 0);
      const deckMesh = new THREE.Mesh(deckGeo, roofBaseMat);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      slopeGrp.add(deckMesh);

      // Barrel tiles trimmed strictly inside the 45° hip edge so zero tiles cross into adjacent slopes
      const colStep = 0.25;
      const usableHalf = baseHalfSpan - 0.14;
      const cols = Math.max(4, Math.floor((usableHalf * 2) / colStep));
      const actualStep = (usableHalf * 2) / cols;
      const taperSpan = Math.max(0.01, baseHalfSpan - topHalfSpan);
      for (let i = 0; i <= cols; i++) {
        const tx = -usableHalf + actualStep * i;
        const absX = Math.abs(tx);
        const frac = absX <= topHalfSpan ? 1.0 : Math.max(0.14, (baseHalfSpan - absX) / taperSpan);
        const tileLen = Math.max(0.28, (slopeLen - 0.12) * frac);
        const centerZ = (slopeLen - tileLen) * 0.5 - 0.04;
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.082, 0.092, tileLen, 7, 1, false, -Math.PI * 0.5, Math.PI),
          i % 2 === 0 ? roofTileA : roofTileB,
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(tx, 0.045, centerZ);
        barrel.castShadow = true;
        slopeGrp.add(barrel);
      }
      group.add(slopeGrp);
    };

    // Front (+Z) & Back (-Z) trapezoidal slopes
    addMiteredHipSlope(halfW, ridgeHalf, slopeLenFB, 0, roofCenterZ + halfD * 0.5, tiltFB, 0);
    addMiteredHipSlope(halfW, ridgeHalf, slopeLenFB, 0, roofCenterZ - halfD * 0.5, tiltFB, Math.PI);
    // Left (-X) & Right (+X) triangular hip slopes
    addMiteredHipSlope(halfD, 0, slopeLenLR, -halfW + halfD * 0.5, roofCenterZ, tiltLR, -Math.PI / 2);
    addMiteredHipSlope(halfD, 0, slopeLenLR, halfW - halfD * 0.5, roofCenterZ, tiltLR, Math.PI / 2);

    // Central horizontal ridge cap + 4 clean diagonal hip caps
    const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, ridgeHalf * 2 + 0.16, 8), roofTileB);
    ridgeCap.rotation.z = Math.PI / 2;
    ridgeCap.position.set(0, eaveY + peakH + 0.06, roofCenterZ);
    group.add(ridgeCap);

    const hipStart = new THREE.Vector3();
    const hipEnd = new THREE.Vector3();
    const hipMid = new THREE.Vector3();
    const hipDir = new THREE.Vector3();
    const upVec = new THREE.Vector3(0, 1, 0);
    const hipQuat = new THREE.Quaternion();
    [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ].forEach(([sx, sz]) => {
      hipStart.set(sx * halfW, eaveY + 0.04, roofCenterZ + sz * halfD);
      hipEnd.set(sx * ridgeHalf, eaveY + peakH + 0.05, roofCenterZ);
      const len = hipStart.distanceTo(hipEnd);
      hipMid.addVectors(hipStart, hipEnd).multiplyScalar(0.5);
      hipDir.subVectors(hipEnd, hipStart).normalize();
      hipQuat.setFromUnitVectors(upVec, hipDir);
      const hipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, len, 7), roofTileB);
      hipCap.position.copy(hipMid);
      hipCap.quaternion.copy(hipQuat);
      group.add(hipCap);
    });
  }

  // 4. Green & Cream Striped Scalloped Front Awning
  const stripeCount = 16;
  const stripeW = 6.24 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const sx = -3.12 + stripeW * (i + 0.5);
    const mat = i % 2 === 0 ? awnGreenMat : awnWhiteMat;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(stripeW + 0.004, 0.06, 1.05), mat);
    strip.position.set(sx, 2.66, 2.48);
    strip.rotation.x = 0.28;
    strip.castShadow = true;
    const scallop = new THREE.Mesh(new THREE.CylinderGeometry(stripeW * 0.48, stripeW * 0.48, 0.04, 10), mat);
    scallop.rotation.x = Math.PI / 2;
    scallop.position.set(sx, 2.48, 2.98);
    group.add(strip, scallop);
  }
  [-3.12, 3.12].forEach((bx) => {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.85), ironMat);
    bracket.position.set(bx, 2.52, 2.36);
    bracket.rotation.x = 0.28;
    group.add(bracket);
  });

  // 5. Three Warm Pendant Ceiling Lights + Left & Right Hanging Banana Bunches
  [-1.65, -0.15, 1.35].forEach((lx) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), ironMat);
    cord.position.set(lx, 2.56, 0.45);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 12, 1, true), awnWhiteMat);
    shade.position.set(lx, 2.34, 0.45);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), lampGlowMat);
    bulb.position.set(lx, 2.27, 0.45);
    group.add(cord, shade, bulb);
  });

  [-2.18, 2.18].forEach((bx) => {
    for (let b = 0; b < 5; b++) {
      const ban = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.20, 4, 6), bananaMat);
      ban.position.set(bx + (b - 2) * 0.068, 2.04 - Math.abs(b - 2) * 0.02, 1.56 + (b % 2) * 0.05);
      ban.rotation.z = (b - 2) * 0.16;
      ban.rotation.x = 0.25;
      group.add(ban);
    }
  });

  // 6. Front-Left Two-Tier 6-Crate Produce Display Stand
  const addFilledCrate = (cx: number, cy: number, cz: number, tiltX: number, kind: string) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.rotation.x = tiltX;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.04, 0.56), crateWoodMat);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.26, 0.04), crateWoodMat);
    front.position.set(0, 0.13, 0.26);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.28, 0.04), crateWoodMat);
    back.position.set(0, 0.14, -0.26);
    [-0.43, 0.43].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.54), crateWoodMat);
      side.position.set(sx, 0.13, 0);
      cg.add(side);
    });
    cg.add(base, front, back);

    if (kind === 'cucumbers') {
      for (let i = 0; i < 6; i++) {
        const cuk = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.26, 4, 6), cucumberMat);
        cuk.rotation.x = Math.PI / 2 - 0.18;
        cuk.position.set(-0.34 + i * 0.135, 0.16, 0.02);
        cg.add(cuk);
      }
    } else {
      const mat =
        kind === 'red_apple'
          ? redAppleMat
          : kind === 'green_apple'
            ? greenAppleMat
            : kind === 'orange'
              ? orangeMat
              : tomatoMat;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), mat);
          fruit.position.set(-0.32 + c * 0.16, 0.14 + (r === 1 ? 0.045 : 0.0), -0.14 + r * 0.14);
          cg.add(fruit);
        }
      }
    }
    group.add(cg);
  };

  // Bottom row (3 crates) & Upper tilted row (3 crates)
  addFilledCrate(-2.12, 0.16, 1.48, 0.06, 'orange');
  addFilledCrate(-1.16, 0.16, 1.48, 0.06, 'tomato');
  addFilledCrate(-0.20, 0.16, 1.48, 0.06, 'cucumbers');

  addFilledCrate(-2.12, 0.68, 1.18, 0.22, 'red_apple');
  addFilledCrate(-1.16, 0.68, 1.18, 0.22, 'green_apple');
  addFilledCrate(-0.20, 0.68, 1.18, 0.22, 'orange');

  // 7. Right Angled Produce Rack (lettuce, carrots, tomatoes)
  const rightStand = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.68, 1.85), crateWoodMat);
  rightStand.position.set(2.38, 0.48, 0.58);
  group.add(rightStand);
  for (let i = 0; i < 6; i++) {
    const letHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), lettuceMat);
    letHead.position.set(2.18 + (i % 2) * 0.28, 0.92, 0.05 + Math.floor(i / 2) * 0.45);
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 6), carrotMat);
    carrot.rotation.x = Math.PI / 2;
    carrot.position.set(1.92, 0.34, 0.15 + i * 0.24);
    group.add(letHead, carrot);
  }

  // 8. Back Shelves & Back-Right Greengrocer Counter with Produce Scale
  const shelfLower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 0.45), oakWoodMat);
  shelfLower.position.set(-0.35, 1.56, -2.06);
  const shelfUpper = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 0.45), oakWoodMat);
  shelfUpper.position.set(-0.35, 2.12, -2.06);
  group.add(shelfLower, shelfUpper);
  [greenAppleMat, bananaMat, tomatoMat, greenAppleMat, redAppleMat].forEach((m, bIdx) => {
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), m);
      f.position.set(-2.15 + bIdx * 0.88 + k * 0.16, 2.22, -2.04);
      group.add(f);
    }
  });

  // Back-right counter where Manav Nektar stands behind
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.88, 0.58), oakWoodMat);
  counter.position.set(0.85, 0.58, -0.95);
  counter.castShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.64), crateWoodMat);
  counterTop.position.set(0.85, 1.05, -0.95);
  const scaleBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.22), ironMat);
  scaleBase.position.set(0.45, 1.14, -0.92);
  const scaleTray = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.03, 12), awnWhiteMat);
  scaleTray.position.set(0.45, 1.24, -0.92);
  const signLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), leafGreenMat);
  signLeaf.position.set(-2.4, 3.27, 2.10);
  group.add(counter, counterTop, scaleBase, scaleTray, signLeaf);

  return mergeStaticGroupByMaterial(group);
}

export function createSailorMeadowClothingBuilding(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ color: 0xefe3cb, roughness: 0.86 }),
    'plaster',
    lightenHouseHex(0xefe3cb, 0.34),
    0xefe3cb,
  );
  const stonePlinthMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      color: 0xa19b8e,
      roughness: 0.88,
    }),
    'stone',
    0xa19b8e,
    0x948e82,
  );
  const oakWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x764724,
      roughness: 0.78,
    }),
    'wood_flat',
    0x764724,
    0x855029,
  );
  const darkWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x4f2e17,
      roughness: 0.82,
    }),
    'wood_flat',
    0x4f2e17,
    0x5d361c,
  );
  const warmFloorMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0xa76e3e,
      roughness: 0.74,
    }),
    'wood_flat',
    0xa76e3e,
    0xb27745,
  );
  const roofTileA = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0xc25438, roughness: 0.72 }),
    'roof',
    lightenHouseHex(0xc25438, 0.28),
    0xc25438,
  );
  const roofTileB = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x9f3f27, roughness: 0.76 }),
    'roof',
    lightenHouseHex(0x9f3f27, 0.28),
    0x9f3f27,
  );
  const roofBaseMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x6d2b1a, roughness: 0.84 }),
    'roof',
    lightenHouseHex(0x6d2b1a, 0.28),
    0x6d2b1a,
  );
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.44, metalness: 0.76 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.30, metalness: 0.82 });
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffb347,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    map: createFleurBannerTexture(),
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e6f30, roughness: 0.78 });
  const redFlowerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const whiteFlowerMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.55 });

  // 1. Stone Floor Plinth & Warm Oak Interior Floor (top y = 0.14)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 5.2), stonePlinthMat);
  plinth.position.set(0, 0.07, -0.15);
  plinth.receiveShadow = true;
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.02, 4.6), warmFloorMat);
  interiorFloor.position.set(0, 0.145, -0.15);
  interiorFloor.receiveShadow = true;
  group.add(plinth, interiorFloor);

  // Back & side lower walls + open front timber colonnade
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.75, 0.24), plasterMat);
  backWall.position.set(0, 1.48, -2.42);
  backWall.receiveShadow = true;
  [-3.18, 3.18].forEach((sx) => {
    const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.75, 4.4), plasterMat);
    sWall.position.set(sx, 1.48, -0.22);
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.65, 0.22), darkWoodMat);
    fPost.position.set(sx - Math.sign(sx) * 0.24, 1.44, 2.02);
    fPost.castShadow = true;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.14), darkWoodMat);
    brace.position.set(sx - Math.sign(sx) * 0.45, 2.38, 2.02);
    brace.rotation.z = Math.sign(sx) * -0.78;
    group.add(sWall, fPost, brace);
  });
  const lowerHeader = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.22, 0.24), darkWoodMat);
  lowerHeader.position.set(0, 2.66, 2.02);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.14, 4.6), darkWoodMat);
  ceiling.position.set(0, 2.78, -0.18);
  group.add(backWall, lowerHeader, ceiling);

  // 2. Upper Half-Timbered 2nd Story & Terracotta Gable Roof + Chimney
  const upperBox = new THREE.Mesh(new THREE.BoxGeometry(6.18, 1.92, 4.32), plasterMat);
  upperBox.position.set(0, 3.74, -0.26);
  upperBox.castShadow = true;
  group.add(upperBox);

  [-3.06, -1.35, 1.35, 3.06].forEach((tx) => {
    const fTimber = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.94, 0.14), darkWoodMat);
    fTimber.position.set(tx, 3.74, 1.92);
    group.add(fTimber);
  });
  const upperBelt = new THREE.Mesh(new THREE.BoxGeometry(6.38, 0.18, 4.52), darkWoodMat);
  upperBelt.position.set(0, 2.86, -0.26);
  const upperTopBeam = new THREE.Mesh(new THREE.BoxGeometry(6.38, 0.18, 4.52), darkWoodMat);
  upperTopBeam.position.set(0, 4.68, -0.26);
  group.add(upperBelt, upperTopBeam);

  // Triangular gable infill & cross timber
  const gShape = new THREE.Shape();
  gShape.moveTo(-3.08, 0);
  gShape.lineTo(3.08, 0);
  gShape.lineTo(0, 1.85);
  gShape.closePath();
  const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 4.22, bevelEnabled: false });
  gGeo.translate(0, 0, -2.11);
  const gMesh = new THREE.Mesh(gGeo, plasterMat);
  gMesh.position.set(0, 4.74, -0.26);
  group.add(gMesh);

  addTerracottaBarrelRoofPanel(group, 4.88, 3.85, -1.68, 5.56, -0.26, 0.56, -Math.PI / 2, roofTileA, roofTileB, roofBaseMat);
  addTerracottaBarrelRoofPanel(group, 4.88, 3.85, 1.68, 5.56, -0.26, 0.56, Math.PI / 2, roofTileA, roofTileB, roofBaseMat);
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 5.02, 8), roofTileB);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 6.62, -0.26);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 0.76), stonePlinthMat);
  chimney.position.set(2.05, 6.05, -1.25);
  group.add(ridge, chimney);

  // Upper Arched Diamond Window + Shutters + Red & White Flower Box
  const upperWin = createDiamondWindow(0.95, 1.02, darkWoodMat, glassGlowMat, true);
  upperWin.position.set(0, 3.85, 1.94);
  const upperFlw = createFlowerTrough(oakWoodMat, leafMat, redFlowerMat, 1.32);
  upperFlw.position.set(0, 3.12, 2.02);
  const whiteFlwAccent = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), whiteFlowerMat);
  whiteFlwAccent.position.set(0.28, 3.35, 2.04);
  group.add(upperWin, upperFlw, whiteFlwAccent);

  // Right Crimson Fleur-de-lis Wall Banner
  const bannerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), darkWoodMat);
  bannerRod.rotation.x = Math.PI / 2;
  bannerRod.position.set(3.22, 4.22, -0.15);
  const rightBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.65), crimsonMat);
  rightBanner.rotation.y = Math.PI / 2;
  rightBanner.position.set(3.23, 3.36, -0.15);
  group.add(bannerRod, rightBanner);

  // Left Hanging Tailor Signboard (Dress + Tape Measure)
  const signArm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.12), darkWoodMat);
  signArm.position.set(-2.55, 4.28, 2.15);
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: createClothingShopSignTexture(),
    roughness: 0.56,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.04, 0.12), signFaceMat);
  signBoard.position.set(-2.78, 3.62, 2.15);
  signBoard.castShadow = true;
  group.add(signArm, signBoard);

  // Lower Terracotta Tiled Porch Roof + 3 Warm Iron Lanterns
  addTerracottaBarrelRoofPanel(group, 6.75, 1.38, 0, 2.74, 2.42, 0.34, 0, roofTileA, roofTileB, roofBaseMat);
  [-2.18, 0.0, 2.18].forEach((lx) => {
    const lan = createHangingLantern(ironMat, glassGlowMat);
    lan.position.set(lx, 2.54, 2.74);
    group.add(lan);
  });

  // 3. Interior Boutique Furniture & All 7 OUTFIT_CATALOG Displays
  // Front-left fabric roll barrel
  const fabricBarrel = createRusticBarrel(oakWoodMat, ironMat, 1.0);
  fabricBarrel.position.set(-2.78, 0.14, 2.02);
  group.add(fabricBarrel);
  [0x991b1b, 0x1e3a8a, 0xeab308, 0x334155].forEach((fCol, fIdx) => {
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.54, 10),
      new THREE.MeshStandardMaterial({ color: fCol, roughness: 0.7 }),
    );
    bolt.position.set(-2.86 + (fIdx % 2) * 0.14, 0.78, 1.94 + Math.floor(fIdx / 2) * 0.14);
    bolt.rotation.z = (fIdx - 1.5) * 0.12;
    group.add(bolt);
  });

  // Central wooden boutique counter + crimson fleur-de-lis runner + folded clothes stacks
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.84, 0.66), oakWoodMat);
  counter.position.set(-0.25, 0.56, 0.72);
  counter.castShadow = true;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.72), darkWoodMat);
  counterTop.position.set(-0.25, 0.99, 0.72);
  const drape = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.68), crimsonMat);
  drape.position.set(-0.25, 0.64, 1.06);
  group.add(counter, counterTop, drape);

  const stackColors = [0x1e3a8a, 0x991b1b, 0x166534, 0xeab308, 0xf2a7be, 0x7c3aed];
  stackColors.forEach((sc, idx) => {
    const fold = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.065, 0.28),
      new THREE.MeshStandardMaterial({ color: sc, roughness: 0.72 }),
    );
    fold.position.set(-0.62 + Math.floor(idx / 3) * 0.55, 1.06 + (idx % 3) * 0.068, 0.72);
    group.add(fold);
  });

  // Front-right wooden chest
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.54), oakWoodMat);
  chestBody.position.set(1.75, 0.40, 1.95);
  const chestLid = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.92, 10, 1, false, 0, Math.PI), darkWoodMat);
  chestLid.rotation.z = Math.PI / 2;
  chestLid.rotation.y = Math.PI / 2;
  chestLid.position.set(1.75, 0.66, 1.95);
  group.add(chestBody, chestLid);

  // Back wooden cubby shelves filled with colorful folded clothes
  const backRack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.05, 0.42), darkWoodMat);
  backRack.position.set(-1.35, 1.16, -2.10);
  group.add(backRack);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const clothPile = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.28),
        new THREE.MeshStandardMaterial({
          color: stackColors[(row * 3 + col) % stackColors.length],
          roughness: 0.72,
        }),
      );
      clothPile.position.set(-2.05 + col * 0.68, 0.58 + row * 0.52, -2.02);
      group.add(clothPile);
    }
  }

  // Display ALL 7 Clothing Menu Icon Outfits inside the shop!
  // Two hero mannequin stands on left + 5 hanging menu outfits on right clothes rod
  const leftMannequinA = createCatalogOutfitDisplayMesh('princess', true);
  leftMannequinA.position.set(-2.18, 0.14, 0.55);
  leftMannequinA.rotation.y = 0.28;
  const leftMannequinB = createCatalogOutfitDisplayMesh('gothic', true);
  leftMannequinB.position.set(-1.62, 0.14, -0.35);
  leftMannequinB.rotation.y = 0.22;
  group.add(leftMannequinA, leftMannequinB);

  const hangRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.25, 10), ironMat);
  hangRod.rotation.x = Math.PI / 2;
  hangRod.position.set(2.68, 1.88, -0.68);
  [-1.02, 1.02].forEach((rz) => {
    const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.78, 8), darkWoodMat);
    rPost.position.set(2.68, 1.03, -0.68 + rz);
    group.add(rPost);
  });
  group.add(hangRod);

  const hangingIds: OutfitId[] = ['classic', 'hoodie_skirt', 'academy', 'beach', 'sweater_plaid'];
  hangingIds.forEach((oid, idx) => {
    const item = createCatalogOutfitDisplayMesh(oid, false);
    item.rotation.y = -Math.PI / 2;
    item.position.set(2.68, 1.88, -1.52 + idx * 0.42);
    group.add(item);
  });

  // Extra display stand of Classic outfit inside front-right bay
  const frontStand = createCatalogOutfitDisplayMesh('academy', true);
  frontStand.position.set(2.48, 0.14, 1.08);
  frontStand.rotation.y = -0.42;
  group.add(frontStand);

  return mergeStaticGroupByMaterial(group);
}

export function createSailorMeadowBlacksmithBuilding(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ color: 0xebe0ca, roughness: 0.88 }),
    'plaster',
    lightenHouseHex(0xebe0ca, 0.34),
    0xebe0ca,
  );
  const stoneWallMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      color: 0x7d7a74,
      roughness: 0.90,
    }),
    'stone',
    0x7d7a74,
    0x7c7972,
  );
  const darkStoneMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      color: 0x57534e,
      roughness: 0.92,
    }),
    'stone',
    0x57534e,
    0x5d5852,
  );
  const oakWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x6f4322,
      roughness: 0.80,
    }),
    'wood_flat',
    0x6f4322,
    0x7e4d28,
  );
  const darkWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x4b2b15,
      roughness: 0.84,
    }),
    'wood_flat',
    0x4b2b15,
    0x59331a,
  );
  const stumpWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x7c5331,
      roughness: 0.86,
    }),
    'wood_flat',
    0x7c5331,
    0x885c37,
  );
  const roofTileA = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0xc15236, roughness: 0.72 }),
    'roof',
    lightenHouseHex(0xc15236, 0.28),
    0xc15236,
  );
  const roofTileB = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x9b3e26, roughness: 0.76 }),
    'roof',
    lightenHouseHex(0x9b3e26, 0.28),
    0x9b3e26,
  );
  const roofBaseMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x6a2818, roughness: 0.84 }),
    'roof',
    lightenHouseHex(0x6a2818, 0.28),
    0x6a2818,
  );
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2e37, roughness: 0.42, metalness: 0.80 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.30, metalness: 0.88 });
  const hearthBrickMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ color: 0x8b4534, roughness: 0.86 }),
    'brick',
    lightenHouseHex(0x8b4534, 0.28),
    0x8b4534,
  );
  const fireGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xff5a1f,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    emissive: 0xea580c,
    emissiveIntensity: 0.9,
    roughness: 0.65,
  });
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xff9f2e,
    emissiveIntensity: 1.0,
    roughness: 0.22,
  });
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.50,
    roughness: 1,
    depthWrite: false,
  });

  // 1. Stone Cobblestone Plinth & Rugged Stone Workshop Floor (top y = 0.14)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 5.2), stoneWallMat);
  plinth.position.set(0, 0.07, -0.15);
  plinth.receiveShadow = true;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.75, 0.28), stoneWallMat);
  backWall.position.set(0, 1.48, -2.42);
  backWall.receiveShadow = true;
  group.add(plinth, backWall);

  [-3.18, 3.18].forEach((sx) => {
    const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.75, 4.4), stoneWallMat);
    sWall.position.set(sx, 1.48, -0.22);
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.65, 0.24), darkWoodMat);
    fPost.position.set(sx - Math.sign(sx) * 0.26, 1.44, 2.02);
    fPost.castShadow = true;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), darkWoodMat);
    brace.position.set(sx - Math.sign(sx) * 0.50, 2.34, 2.02);
    brace.rotation.z = Math.sign(sx) * -0.78;
    group.add(sWall, fPost, brace);
  });
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.14, 4.6), darkWoodMat);
  ceiling.position.set(0, 2.78, -0.18);
  group.add(ceiling);

  // 2. Upper Half-Timbered Story, Chimney with Smoke, Warm Window, Corner Lantern & Octagonal Anvil Sign
  const upperBox = new THREE.Mesh(new THREE.BoxGeometry(6.18, 1.92, 4.32), plasterMat);
  upperBox.position.set(0, 3.74, -0.26);
  upperBox.castShadow = true;
  group.add(upperBox);

  [-3.06, -1.25, 1.25, 3.06].forEach((tx) => {
    const fTimber = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.94, 0.14), darkWoodMat);
    fTimber.position.set(tx, 3.74, 1.92);
    group.add(fTimber);
  });
  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(6.38, 0.18, 4.52), darkWoodMat);
  midBelt.position.set(0, 2.86, -0.26);
  const topBelt = new THREE.Mesh(new THREE.BoxGeometry(6.38, 0.18, 4.52), darkWoodMat);
  topBelt.position.set(0, 4.68, -0.26);
  group.add(midBelt, topBelt);

  const gShape = new THREE.Shape();
  gShape.moveTo(-3.08, 0);
  gShape.lineTo(3.08, 0);
  gShape.lineTo(0, 1.85);
  gShape.closePath();
  const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 4.22, bevelEnabled: false });
  gGeo.translate(0, 0, -2.11);
  const gMesh = new THREE.Mesh(gGeo, plasterMat);
  gMesh.position.set(0, 4.74, -0.26);
  group.add(gMesh);

  addTerracottaBarrelRoofPanel(group, 4.88, 3.85, -1.68, 5.56, -0.26, 0.56, -Math.PI / 2, roofTileA, roofTileB, roofBaseMat);
  addTerracottaBarrelRoofPanel(group, 4.88, 3.85, 1.68, 5.56, -0.26, 0.56, Math.PI / 2, roofTileA, roofTileB, roofBaseMat);
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 5.02, 8), roofTileB);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 6.62, -0.26);

  // Dark stone chimney + rising smoke puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.35, 0.84), darkStoneMat);
  chimney.position.set(1.88, 5.88, -0.95);
  group.add(ridge, chimney);
  [0, 1, 2].forEach((s) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.22 + s * 0.08, 7, 6), smokeMat);
    puff.position.set(1.88 + s * 0.10, 7.25 + s * 0.32, -0.95);
    group.add(puff);
  });

  // Glowing Upper Arched Window + Right Corner Lantern + Left Octagonal Signboard
  const upperWin = createDiamondWindow(0.95, 1.02, darkWoodMat, glassGlowMat, true);
  upperWin.position.set(0, 3.85, 1.94);
  const cornerLan = createHangingLantern(ironMat, glassGlowMat);
  cornerLan.position.set(2.48, 3.88, 2.08);
  const signArm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.12), darkWoodMat);
  signArm.position.set(-2.55, 4.28, 2.15);
  const signMat = new THREE.MeshStandardMaterial({
    map: createBlacksmithSignTexture(),
    roughness: 0.56,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.04, 0.12), signMat);
  signBoard.position.set(-2.78, 3.58, 2.15);
  signBoard.castShadow = true;
  group.add(upperWin, cornerLan, signArm, signBoard);

  // Lower Terracotta Porch Roof
  addTerracottaBarrelRoofPanel(group, 6.75, 1.38, 0, 2.74, 2.42, 0.34, 0, roofTileA, roofTileB, roofBaseMat);

  // 3. Roaring Brick Forge Hearth & Hood in Back-Right Corner
  const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.72, 1.25), darkStoneMat);
  hearthBase.position.set(1.85, 0.50, -1.48);
  const hearthL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, 1.22), hearthBrickMat);
  hearthL.position.set(1.18, 1.32, -1.48);
  const hearthR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, 1.22), hearthBrickMat);
  hearthR.position.set(2.52, 1.32, -1.48);
  const hearthArch = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.32, 1.22), hearthBrickMat);
  hearthArch.position.set(1.85, 1.88, -1.48);
  const forgeHood = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 0.85, 4), ironMat);
  forgeHood.rotation.y = Math.PI / 4;
  forgeHood.position.set(1.85, 2.38, -1.48);
  const emberBed = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.75), emberMat);
  emberBed.position.set(1.85, 0.92, -1.42);
  group.add(hearthBase, hearthL, hearthR, hearthArch, forgeHood, emberBed);
  [-0.22, 0, 0.22].forEach((fx, fIdx) => {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42 - fIdx * 0.04, 6), fireGlowMat);
    flame.position.set(1.85 + fx, 1.15, -1.35);
    group.add(flame);
  });

  // 4. Center Forged Iron Anvil on Thick Tree Stump + Water Quenching Bucket
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.62, 12), stumpWoodMat);
  stump.position.set(0.05, 0.45, 1.18);
  stump.castShadow = true;
  const anvilFoot = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.30), ironMat);
  anvilFoot.position.set(0.05, 0.82, 1.18);
  const anvilWaist = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.22), ironMat);
  anvilWaist.position.set(0.05, 0.94, 1.18);
  const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.26), ironMat);
  anvilTop.position.set(0.05, 1.06, 1.18);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.34, 8), ironMat);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.45, 1.06, 1.18);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.36, 10), oakWoodMat);
  bucket.position.set(0.92, 0.32, 1.08);
  group.add(stump, anvilFoot, anvilWaist, anvilTop, anvilHorn, bucket);

  // 5. Front-Left Axe Crate + Iron Rod Barrel + Back Tool Wall + Right Cartwheel & Vertical Tongs Rack
  const axeCrate = createWoodenCrate(textures, 0.68);
  axeCrate.position.set(-2.12, 0.14, 1.52);
  group.add(axeCrate);
  [-0.22, 0.0, 0.22].forEach((ax, idx) => {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.68, 6), oakWoodMat);
    handle.position.set(-2.12 + ax, 0.72, 1.52);
    handle.rotation.z = (idx - 1) * 0.24;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.04), steelMat);
    blade.position.set(-2.12 + ax + (idx - 1) * 0.08, 0.98, 1.52);
    blade.rotation.z = (idx - 1) * 0.24;
    group.add(handle, blade);
  });

  const rodBarrel = createRusticBarrel(oakWoodMat, ironMat, 0.85);
  rodBarrel.position.set(-1.26, 0.14, 1.42);
  group.add(rodBarrel);
  for (let r = 0; r < 5; r++) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 6), ironMat);
    rod.position.set(-1.34 + r * 0.04, 0.72, 1.42 + (r % 2) * 0.05);
    rod.rotation.z = (r - 2) * 0.10;
    group.add(rod);
  }

  // Back wall tool shelf + hanging saws & hammers
  const toolShelf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.34), oakWoodMat);
  toolShelf.position.set(-1.15, 0.98, -2.14);
  group.add(toolShelf);
  for (let h = 0; h < 6; h++) {
    const hStick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 6), oakWoodMat);
    hStick.position.set(-2.05 + h * 0.36, 1.18, -2.12);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.07), ironMat);
    hHead.position.set(-2.05 + h * 0.36, 1.36, -2.12);
    group.add(hStick, hHead);
  }
  const sawBlade = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.025), steelMat);
  sawBlade.position.set(-0.65, 1.88, -2.22);
  const sawHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.04), oakWoodMat);
  sawHandle.position.set(-0.18, 1.88, -2.22);
  group.add(sawBlade, sawHandle);

  // Right vertical tongs/blade rack + mounted wooden cartwheel
  const rightRack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.12, 0.88), darkWoodMat);
  rightRack.position.set(2.58, 0.70, 1.25);
  group.add(rightRack);
  for (let t = 0; t < 4; t++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.05, 0.06), steelMat);
    bar.position.set(2.50, 0.68, 0.96 + t * 0.19);
    group.add(bar);
  }
  const cartWheel = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.06, 7, 16), oakWoodMat);
  cartWheel.rotation.y = Math.PI / 2;
  cartWheel.position.set(3.34, 1.72, 0.15);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.14, 10), ironMat);
  wheelHub.rotation.z = Math.PI / 2;
  wheelHub.position.set(3.34, 1.72, 0.15);
  group.add(cartWheel, wheelHub);

  return mergeStaticGroupByMaterial(group);
}

function createCafeSignTexture(chalkboard = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  if (chalkboard) {
    ctx.fillStyle = '#1f1610';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = '#6c4120';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, 490, 362);
    ctx.strokeStyle = '#d49a45';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 456, 328);
  } else {
    ctx.fillStyle = '#c89b62';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = '#5c361a';
    ctx.lineWidth = 20;
    ctx.strokeRect(10, 10, 492, 364);
    ctx.strokeStyle = '#3b210e';
    ctx.lineWidth = 5;
    ctx.strokeRect(28, 28, 456, 328);
  }

  ctx.fillStyle = chalkboard ? '#f3d18d' : '#261408';
  ctx.font = 'bold 116px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Kafe', 256, 128);

  // Steam wisps above coffee cup
  ctx.strokeStyle = chalkboard ? '#f3d18d' : '#261408';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  [-36, 0, 36].forEach((sx) => {
    ctx.beginPath();
    ctx.moveTo(256 + sx, 224);
    ctx.quadraticCurveTo(244 + sx, 204, 258 + sx, 186);
    ctx.stroke();
  });

  // Steaming coffee mug silhouette + saucer
  ctx.fillStyle = chalkboard ? '#f3d18d' : '#261408';
  ctx.beginPath();
  ctx.arc(256, 258, 56, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(200, 240, 112, 24);
  ctx.strokeStyle = chalkboard ? '#f3d18d' : '#261408';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(314, 266, 22, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.stroke();
  ctx.fillRect(184, 316, 144, 14);

  const tex = getOrCreateCachedTex(`cafe_sign_${chalkboard}`, () => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
  return tex;
}

export function createSailorMeadowLocksmithBuilding(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const oakMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      bumpMap: textures.woodBump,
      bumpScale: 0.04,
      color: 0x764723,
      roughness: 0.78,
    }),
    'wood',
    0x764723,
    0x855128,
  );
  const darkWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x4f2e17,
      roughness: 0.84,
    }),
    'wood_flat',
    0x4f2e17,
    0x5c361c,
  );
  const plankDeckMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x86532c,
      roughness: 0.80,
    }),
    'wood_flat',
    0x86532c,
    0x945c32,
  );
  const roofMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      name: 'wet_chrome_roof',
      map: textures.woodPlank,
      color: 0x5c361c,
      roughness: 0.84,
    }),
    'wood_flat',
    0x5c361c,
    0x6d4022,
  );
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2b303a,
    roughness: 0.42,
    metalness: 0.82,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8c96a6,
    roughness: 0.34,
    metalness: 0.86,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a12a,
    roughness: 0.30,
    metalness: 0.84,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffa732,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const runnerMat = new THREE.MeshStandardMaterial({
    map: createFleurBannerTexture('#1f2c44', '#d8a63c', false),
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  // Helper: detailed 3D ornate skeleton key pointing vertically
  const createOrnateKey = (len: number, mat: THREE.Material): THREE.Group => {
    const kg = new THREE.Group();
    const bow = new THREE.Mesh(new THREE.TorusGeometry(len * 0.14, len * 0.036, 6, 12), mat);
    bow.position.y = len * 0.40;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(len * 0.032, len * 0.032, len * 0.72, 6),
      mat,
    );
    shaft.position.y = -len * 0.06;
    const bitA = new THREE.Mesh(new THREE.BoxGeometry(len * 0.16, len * 0.08, len * 0.045), mat);
    bitA.position.set(len * 0.08, -len * 0.34, 0);
    const bitB = new THREE.Mesh(new THREE.BoxGeometry(len * 0.11, len * 0.06, len * 0.045), mat);
    bitB.position.set(len * 0.055, -len * 0.22, 0);
    kg.add(bow, shaft, bitA, bitB);
    return kg;
  };

  // Helper: 3D padlock (round/heart/square)
  const createPadlockMesh = (scale: number, mat: THREE.Material, heart = false): THREE.Group => {
    const pg = new THREE.Group();
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.085 * scale, 0.02 * scale, 6, 12, Math.PI),
      ironMat,
    );
    shackle.position.y = 0.11 * scale;
    const body = new THREE.Mesh(
      heart
        ? new THREE.CylinderGeometry(0.11 * scale, 0.04 * scale, 0.07 * scale, 8)
        : new THREE.BoxGeometry(0.22 * scale, 0.22 * scale, 0.07 * scale),
      mat,
    );
    if (heart) body.rotation.x = Math.PI / 2;
    const keyhole = new THREE.Mesh(new THREE.BoxGeometry(0.035 * scale, 0.09 * scale, 0.08 * scale), ironMat);
    pg.add(shackle, body, keyhole);
    return pg;
  };

  // 1. Planked Timber Deck & Open-Front Workshop Framing (top y = 0.14)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.14, 4.8), plankDeckMat);
  deck.position.set(0, 0.07, -0.15);
  deck.receiveShadow = true;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.14, 2.86, 0.22), darkWoodMat);
  backWall.position.set(0, 1.57, -2.28);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(deck, backWall);

  // Left cubby enclosure + right wall raised flush up to the underside of the sloping roof + front posts
  const leftBackSide = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.00, 4.08), darkWoodMat);
  leftBackSide.position.set(-2.96, 1.64, -0.35);
  const leftCubbyShelfBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.74, 1.65), oakMat);
  leftCubbyShelfBack.position.set(-2.45, 1.51, -1.35);
  const rightSideWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.00, 4.28), darkWoodMat);
  rightSideWall.position.set(2.96, 1.64, -0.25);
  group.add(leftBackSide, leftCubbyShelfBack, rightSideWall);

  [-2.94, 2.94].forEach((px) => {
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.74, 0.24), oakMat);
    fPost.position.set(px, 1.51, 1.72);
    fPost.castShadow = true;
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.30, 0.28), ironMat);
    bracket.position.set(px, 2.66, 1.72);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), darkWoodMat);
    brace.position.set(px - Math.sign(px) * 0.34, 2.38, 1.72);
    brace.rotation.z = Math.sign(px) * -0.78;
    group.add(fPost, bracket, brace);
  });

  // 2. Exposed A-Frame Timber Gable Trusses, Plank Roof & Hanging Padlock-Key Shield Sign
  const roofW = 7.45;
  const peakH = 1.85;
  const eaveY = 2.74;
  const gableTie = new THREE.Mesh(new THREE.BoxGeometry(6.42, 0.22, 0.24), darkWoodMat);
  gableTie.position.set(0, eaveY, 1.72);
  const backTie = new THREE.Mesh(new THREE.BoxGeometry(6.42, 0.22, 0.24), darkWoodMat);
  backTie.position.set(0, eaveY, -2.22);
  const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, peakH, 0.22), oakMat);
  kingPost.position.set(0, eaveY + peakH * 0.5, 1.72);
  const backKing = new THREE.Mesh(new THREE.BoxGeometry(0.22, peakH, 0.22), oakMat);
  backKing.position.set(0, eaveY + peakH * 0.5, -2.22);
  group.add(gableTie, backTie, kingPost, backKing);

  [-1, 1].forEach((side) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.48, 0.16), darkWoodMat);
    strut.position.set(side * 1.15, eaveY + 0.52, 1.72);
    strut.rotation.z = side * 0.78;
    group.add(strut);

    const slopeLen = Math.hypot(roofW * 0.52, peakH + 0.18);
    const slopeAng = Math.atan2(peakH, roofW * 0.5);
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.18, 4.95), roofMat);
    roofSlab.position.set(side * roofW * 0.26, eaveY + peakH * 0.5 + 0.06, -0.18);
    roofSlab.rotation.z = -side * slopeAng;
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.20, 0.14), oakMat);
    fascia.position.set(side * roofW * 0.26, eaveY + peakH * 0.5 + 0.04, 2.26);
    fascia.rotation.z = -side * slopeAng;
    group.add(roofSlab, fascia);
  });

  // Back gable infill triangle
  const bgShape = new THREE.Shape();
  bgShape.moveTo(-3.08, 0);
  bgShape.lineTo(3.08, 0);
  bgShape.lineTo(0, peakH);
  bgShape.closePath();
  const bgGeo = new THREE.ExtrudeGeometry(bgShape, { depth: 0.20, bevelEnabled: false });
  const bgMesh = new THREE.Mesh(bgGeo, darkWoodMat);
  bgMesh.position.set(0, eaveY, -2.35);
  group.add(bgMesh);

  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 5.12), darkWoodMat);
  ridgeBeam.position.set(0, eaveY + peakH + 0.10, -0.18);
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.36), ironMat);
  ridgeCap.position.set(0, eaveY + peakH + 0.18, 2.30);
  group.add(ridgeBeam, ridgeCap);

  // Clean Heraldic Shield Signboard hung forward of the gable truss (zero clipping or protruding cones)
  const makeShieldShape = (hw: number, topY: number, waistY: number, tipY: number): THREE.Shape => {
    const sh = new THREE.Shape();
    sh.moveTo(-hw, topY);
    sh.lineTo(hw, topY);
    sh.lineTo(hw, waistY);
    sh.lineTo(0, tipY);
    sh.lineTo(-hw, waistY);
    sh.closePath();
    return sh;
  };
  const signGroup = new THREE.Group();
  signGroup.position.set(0, 3.42, 2.12);
  const shieldRimMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(makeShieldShape(1.04, 0.54, -0.34, -0.74), { depth: 0.07, bevelEnabled: false }),
    ironMat,
  );
  const shieldWoodMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(makeShieldShape(0.95, 0.46, -0.30, -0.64), { depth: 0.08, bevelEnabled: false }),
    oakMat,
  );
  shieldWoodMesh.position.z = 0.025;
  signGroup.add(shieldRimMesh, shieldWoodMesh);

  [-0.58, 0.58].forEach((cx) => {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 6), ironMat);
    ch.position.set(cx, 0.72, 0.04);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 10), ironMat);
    ring.position.set(cx, 0.53, 0.04);
    signGroup.add(ch, ring);
  });

  const signPadlock = createPadlockMesh(1.95, brassMat, false);
  signPadlock.position.set(0, -0.02, 0.145);
  const signKeyL = createOrnateKey(0.80, brassMat);
  signKeyL.position.set(-0.54, -0.02, 0.145);
  signKeyL.rotation.z = -0.62;
  const signKeyR = createOrnateKey(0.80, brassMat);
  signKeyR.position.set(0.54, -0.02, 0.145);
  signKeyR.rotation.z = 0.62;
  signGroup.add(signPadlock, signKeyL, signKeyR);
  group.add(signGroup);

  // 3. Back Wall Key Racks, 7 Padlocks & Lockboxes
  for (let sy = 0; sy < 3; sy++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.38), oakMat);
    shelf.position.set(0, 0.68 + sy * 0.66, -1.96);
    group.add(shelf);
  }
  for (let p = 0; p < 7; p++) {
    const pl = createPadlockMesh(1.0 + (p % 2) * 0.12, p % 3 === 0 ? ironMat : brassMat, p === 1 || p === 5);
    pl.position.set(-1.68 + p * 0.56, 2.22, -1.90);
    group.add(pl);
  }
  const keyPegRail = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.08, 0.08), darkWoodMat);
  keyPegRail.position.set(0, 1.72, -1.92);
  group.add(keyPegRail);
  for (let k = 0; k < 13; k++) {
    const hangKey = createOrnateKey(0.36 + (k % 3) * 0.05, k % 2 === 0 ? brassMat : steelMat);
    hangKey.position.set(-1.8 + k * 0.30, 1.54, -1.86);
    group.add(hangKey);
  }
  [-1.4, -0.6, 0.7, 1.5].forEach((bx, bi) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.24, 0.28),
      bi % 2 === 0 ? oakMat : ironMat,
    );
    box.position.set(bx, 0.84, -1.92);
    group.add(box);
  });

  // Left cubby keys & padlock
  for (let lk = 0; lk < 5; lk++) {
    const sk = createOrnateKey(0.34, brassMat);
    sk.rotation.y = Math.PI / 2;
    sk.position.set(-2.32, 1.72, -1.78 + lk * 0.24);
    group.add(sk);
  }
  const leftPad = createPadlockMesh(1.15, brassMat, false);
  leftPad.rotation.y = Math.PI / 2;
  leftPad.position.set(-2.30, 1.08, -1.45);
  group.add(leftPad);

  // 4. Left Eaves Lantern, Key-Blank Barrel & Stump Anvil
  const leftLantern = createHangingLantern(ironMat, lanternGlowMat);
  leftLantern.position.set(-2.98, 2.18, 1.82);
  group.add(leftLantern);

  const keyBarrel = createRusticBarrel(oakMat, ironMat, 0.88);
  keyBarrel.position.set(-2.36, 0.14, 1.52);
  group.add(keyBarrel);
  for (let bk = 0; bk < 6; bk++) {
    const tallKey = createOrnateKey(0.58, steelMat);
    tallKey.position.set(-2.46 + (bk % 3) * 0.10, 0.78, 1.44 + Math.floor(bk / 3) * 0.14);
    tallKey.rotation.z = (bk - 2.5) * 0.09;
    group.add(tallKey);
  }

  const anvilStump = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.40, 0.62, 12), oakMat);
  anvilStump.position.set(-1.46, 0.45, 1.48);
  anvilStump.castShadow = true;
  const anvilFoot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.26), ironMat);
  anvilFoot.position.set(-1.46, 0.81, 1.48);
  const anvilBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.24), steelMat);
  anvilBody.position.set(-1.46, 0.94, 1.48);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 8), steelMat);
  anvilHorn.rotation.z = Math.PI / 2;
  anvilHorn.position.set(-1.78, 0.95, 1.48);
  const leaningKey = createOrnateKey(0.46, brassMat);
  leaningKey.position.set(-1.46, 0.38, 1.86);
  leaningKey.rotation.x = -0.14;
  group.add(anvilStump, anvilFoot, anvilBody, anvilHorn, leaningKey);

  // 5. Center Studded Locksmith Workbench, Navy Fleur Cloth, Iron Vise & Chest
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.84, 0.76), oakMat);
  bench.position.set(0.42, 0.56, 0.72);
  bench.castShadow = true;
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.08, 0.86), darkWoodMat);
  benchTop.position.set(0.42, 1.01, 0.72);
  const escutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.06), ironMat);
  escutcheon.position.set(0.56, 0.54, 1.12);
  const runnerDrape = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.72), runnerMat);
  runnerDrape.position.set(-0.28, 0.66, 1.13);
  const runnerTop = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.82), runnerMat);
  runnerTop.rotation.x = -Math.PI / 2;
  runnerTop.position.set(-0.28, 1.058, 0.72);
  group.add(bench, benchTop, escutcheon, runnerDrape, runnerTop);

  // Bench iron vise & hammer & locked treasure chest
  const viseBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.24), ironMat);
  viseBase.position.set(0.02, 1.16, 0.72);
  const viseScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 6), steelMat);
  viseScrew.rotation.z = Math.PI / 2;
  viseScrew.position.set(0.02, 1.18, 0.90);
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.28, 0.38), oakMat);
  chestBody.position.set(1.08, 1.19, 0.72);
  const chestBand = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.06, 0.40), ironMat);
  chestBand.position.set(1.08, 1.24, 0.72);
  const chestLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.58, 10, 1, false, 0, Math.PI),
    darkWoodMat,
  );
  chestLid.rotation.z = Math.PI / 2;
  chestLid.rotation.y = Math.PI / 2;
  chestLid.position.set(1.08, 1.33, 0.72);
  group.add(viseBase, viseScrew, chestBody, chestBand, chestLid);

  return mergeStaticGroupByMaterial(group);
}

export function createSailorMeadowCafeExterior(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.rockSurface,
      bumpMap: textures.rockSurface,
      bumpScale: 0.055,
      color: 0xb2a592,
      roughness: 0.88,
    }),
    'stone',
    0xb2a592,
    0x9f9382,
  );
  const plasterMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ color: 0xefe3cb, roughness: 0.86 }),
    'plaster',
    lightenHouseHex(0xefe3cb, 0.34),
    0xefe3cb,
  );
  const darkWoodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x5c371c,
      roughness: 0.82,
    }),
    'wood_flat',
    0x5c371c,
    0x693f20,
  );
  const oakMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x88532a,
      roughness: 0.78,
    }),
    'wood_flat',
    0x88532a,
    0x965c2f,
  );
  const slateMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x45413e, roughness: 0.76 }),
    'roof',
    lightenHouseHex(0x45413e, 0.28),
    0x45413e,
  );
  const slateDarkMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({ name: 'wet_chrome_roof', color: 0x2f2c2a, roughness: 0.82 }),
    'roof',
    lightenHouseHex(0x2f2c2a, 0.28),
    0x2f2c2a,
  );
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.44, metalness: 0.76 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.55 });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffa430,
    emissiveIntensity: 1.05,
    roughness: 0.20,
  });

  // 1. Stone Plinth & Main 2-Story Right Cafe Body (mainCx = +0.95)
  const mainCx = 0.95;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.75, 0.16, 4.70), stoneMat);
  plinth.position.set(-0.28, 0.08, -0.22);
  plinth.receiveShadow = true;
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(4.65, 2.36, 4.25), stoneMat);
  lowerBody.position.set(mainCx, 1.34, -0.25);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(4.82, 2.02, 4.38), plasterMat);
  upperBody.position.set(mainCx, 3.55, -0.25);
  upperBody.castShadow = true;
  group.add(plinth, lowerBody, upperBody);

  // Mid belt & upper half-timber framing posts
  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(4.96, 0.18, 4.54), darkWoodMat);
  midBelt.position.set(mainCx, 2.54, -0.25);
  const topBelt = new THREE.Mesh(new THREE.BoxGeometry(4.96, 0.18, 4.54), darkWoodMat);
  topBelt.position.set(mainCx, 4.58, -0.25);
  group.add(midBelt, topBelt);
  [-2.38, -0.78, 0.82, 2.38].forEach((tx) => {
    const fBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.04, 0.14), darkWoodMat);
    fBeam.position.set(mainCx + tx, 3.55, 1.94);
    const bBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.04, 0.14), darkWoodMat);
    bBeam.position.set(mainCx + tx, 3.55, -2.44);
    group.add(fBeam, bBeam);
  });

  // Main Gable Roof with Slate Shingles & Tall Stone Chimney
  const gShape = new THREE.Shape();
  gShape.moveTo(-2.42, 0);
  gShape.lineTo(2.42, 0);
  gShape.lineTo(0, 1.72);
  gShape.closePath();
  const gGeo = new THREE.ExtrudeGeometry(gShape, { depth: 4.32, bevelEnabled: false });
  gGeo.translate(0, 0, -2.16);
  const gMesh = new THREE.Mesh(gGeo, plasterMat);
  gMesh.position.set(mainCx, 4.62, -0.25);
  group.add(gMesh);

  const slopeLen = Math.hypot(2.68, 1.82);
  const slopeAng = Math.atan2(1.72, 2.42);
  [-1, 1].forEach((side) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.20, 4.88), slateMat);
    slab.position.set(mainCx + side * 1.32, 4.62 + 0.88, -0.25);
    slab.rotation.z = -side * slopeAng;
    slab.castShadow = true;
    slab.receiveShadow = true;
    const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.16, 0.14), darkWoodMat);
    barge.position.set(mainCx + side * 1.32, 4.62 + 0.84, 2.18);
    barge.rotation.z = -side * slopeAng;
    group.add(slab, barge);
  });
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.98, 8), slateDarkMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(mainCx, 6.42, -0.25);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.95, 0.76), stoneMat);
  chimney.position.set(mainCx + 1.48, 6.08, -1.38);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.92), slateDarkMat);
  chimneyCap.position.set(mainCx + 1.48, 7.08, -1.38);
  group.add(ridge, chimney, chimneyCap);

  // 2. Arched Stone Medieval Oak Entrance Door, Stone Steps, Lanterns, Right Barrel & Upper Windows
  const doorCx = mainCx - 0.18;
  const cafeMedievalDoor = createMedievalArchedDoorMesh(textures, 'single', 1.76, 2.40, 0.16);
  cafeMedievalDoor.position.set(doorCx, 0.14, 1.98);
  const stepA = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 0.48), stoneMat);
  stepA.position.set(doorCx, 0.07, 2.28);
  const stepB = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.09, 0.42), stoneMat);
  stepB.position.set(doorCx, 0.045, 2.66);
  group.add(cafeMedievalDoor, stepA, stepB);

  const lanL = createHangingLantern(ironMat, warmGlassMat);
  lanL.position.set(doorCx - 1.06, 2.18, 2.10);
  const lanR = createHangingLantern(ironMat, warmGlassMat);
  lanR.position.set(doorCx + 1.06, 2.18, 2.10);
  const rightBarrel = createRusticBarrel(oakMat, ironMat, 0.94);
  rightBarrel.position.set(mainCx + 1.72, 0.16, 2.04);
  const sideWin = createDiamondWindow(0.62, 0.92, darkWoodMat, warmGlassMat, false);
  sideWin.position.set(mainCx + 1.88, 1.48, 1.92);
  group.add(lanL, lanR, rightBarrel, sideWin);

  // Two glowing upper arched windows + Hanging "Kafe" sign + Red/Cream Striped Banner
  [-1.32, 0.18].forEach((wx) => {
    const uw = createDiamondWindow(0.86, 1.12, darkWoodMat, warmGlassMat, false);
    uw.position.set(mainCx + wx, 3.65, 1.96);
    group.add(uw);
  });
  const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.18), darkWoodMat);
  signArm.position.set(mainCx + 1.32, 3.98, 2.42);
  const cafeSignMat = new THREE.MeshStandardMaterial({
    map: createCafeSignTexture(false),
    roughness: 0.56,
  });
  const cafeSign = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.04, 0.12), cafeSignMat);
  cafeSign.position.set(mainCx + 1.32, 3.30, 2.64);
  cafeSign.castShadow = true;
  group.add(signArm, cafeSign);

  const sideBannerMat = new THREE.MeshStandardMaterial({
    map: createFleurBannerTexture('#991b1b', '#e7d7b8', true),
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const sideBannerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), darkWoodMat);
  sideBannerRod.rotation.x = Math.PI / 2;
  sideBannerRod.position.set(mainCx + 2.46, 4.28, -0.25);
  const sideBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.65), sideBannerMat);
  sideBanner.rotation.y = Math.PI / 2;
  sideBanner.position.set(mainCx + 2.48, 3.42, -0.25);
  group.add(sideBannerRod, sideBanner);

  // 3. Left Covered Porch Alcove, Stone Counter Wall, Slate Roof & Rustic Bench Table
  const porchCx = -2.68;
  const porchBackWall = new THREE.Mesh(new THREE.BoxGeometry(2.96, 2.84, 0.26), stoneMat);
  porchBackWall.position.set(-2.72, 1.54, -1.68);
  porchBackWall.castShadow = true;
  const porchLeftReturnWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.74, 1.28), stoneMat);
  porchLeftReturnWall.position.set(-4.02, 1.48, -1.16);
  porchLeftReturnWall.castShadow = true;
  const porchCounter = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.92, 0.58), darkWoodMat);
  porchCounter.position.set(porchCx, 0.60, -1.26);
  const porchShelf = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.07, 0.34), oakMat);
  porchShelf.position.set(porchCx, 1.56, -1.42);
  const porchLantern = createHangingLantern(ironMat, warmGlassMat);
  porchLantern.position.set(porchCx - 0.85, 1.88, -1.18);
  group.add(porchBackWall, porchLeftReturnWall, porchCounter, porchShelf, porchLantern);

  for (let j = 0; j < 5; j++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.20, 8), ceramicMat);
    jar.position.set(porchCx - 0.7 + j * 0.36, 1.69, -1.40);
    group.add(jar);
  }

  // Porch pent slate roof + sloped side beams + front oak posts on stone bases + knee braces
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.16, 4.18), slateMat);
  porchRoof.position.set(porchCx - 0.12, 2.46, 0.22);
  porchRoof.rotation.x = 0.22;
  porchRoof.castShadow = true;
  const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.16, 0.16), darkWoodMat);
  porchBeam.position.set(porchCx - 0.12, 1.98, 2.10);
  const porchSideBeamL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 3.92), darkWoodMat);
  porchSideBeamL.position.set(-4.02, 2.38, 0.22);
  porchSideBeamL.rotation.x = 0.22;
  const porchSideBeamR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 3.92), darkWoodMat);
  porchSideBeamR.position.set(-1.46, 2.38, 0.22);
  porchSideBeamR.rotation.x = 0.22;
  group.add(porchRoof, porchBeam, porchSideBeamL, porchSideBeamR);

  [-4.02, -1.46].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.26), stoneMat);
    base.position.set(px, 0.22, 2.08);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.88, 0.16), darkWoodMat);
    post.position.set(px, 1.20, 2.08);
    post.castShadow = true;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.56, 0.10), darkWoodMat);
    brace.position.set(px + (px < -2.6 ? 0.22 : -0.22), 1.72, 2.08);
    brace.rotation.z = px < -2.6 ? -0.78 : 0.78;
    group.add(base, post, brace);
  });
  const leftSideBraceFront = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.54, 0.10), darkWoodMat);
  leftSideBraceFront.position.set(-4.02, 1.80, 1.86);
  leftSideBraceFront.rotation.x = -0.72;
  const sidePostBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.80, 0.18), darkWoodMat);
  sidePostBack.position.set(-4.02, 1.54, -1.55);
  group.add(leftSideBraceFront, sidePostBack);

  // Outdoor rustic porch dining table + benches + pitcher & mugs
  const pTblTop = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.82), oakMat);
  pTblTop.position.set(porchCx, 0.86, 0.65);
  [-0.72, 0.72].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.66), darkWoodMat);
    leg.position.set(porchCx + lx, 0.50, 0.65);
    group.add(leg);
  });
  const frontBench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.07, 0.36), oakMat);
  frontBench.position.set(porchCx, 0.52, 1.28);
  [-0.68, 0.68].forEach((lx) => {
    const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.36, 0.30), darkWoodMat);
    bLeg.position.set(porchCx + lx, 0.34, 1.28);
    group.add(bLeg);
  });
  const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 8), ceramicMat);
  pitcher.position.set(porchCx - 0.15, 1.01, 0.65);
  const mugA = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.10, 8), ceramicMat);
  mugA.position.set(porchCx + 0.26, 0.95, 0.74);
  group.add(pTblTop, frontBench, pitcher, mugA);

  return mergeStaticGroupByMaterial(group);
}

export interface CafeInteriorResult {
  group: THREE.Group;
  localColliders: WorldCollider[];
  flameMeshes: THREE.Mesh[];
  lanternLights: THREE.PointLight[];
  tableSeats: TavernSeatRecord[];
  groundHeightAt: (worldX: number, worldZ: number, refY?: number) => number;
}

export function createSailorMeadowCafeInterior(
  textures: ProceduralTextureSet,
  worldOrigin: { x: number; y: number; z: number },
): CafeInteriorResult {
  const root = new THREE.Group();
  root.position.set(worldOrigin.x, worldOrigin.y, worldOrigin.z);

  const staticGroup = new THREE.Group();
  const localColliders: WorldCollider[] = [];
  const flameMeshes: THREE.Mesh[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const tableSeats: TavernSeatRecord[] = [];

  const floorStoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoad,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    color: 0x9b8c7a,
    roughness: 0.78,
  });
  const wallStoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    bumpMap: textures.rockSurface,
    bumpScale: 0.05,
    color: 0x9e9283,
    roughness: 0.88,
  });
  const beamWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x563018,
    roughness: 0.82,
  });
  const furnitureWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x8d552b,
    roughness: 0.74,
  });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.44, metalness: 0.76 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a42c, roughness: 0.28, metalness: 0.84 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.42 });
  const creamCandleMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.55,
    roughness: 0.45,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xff8a1e,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const skyWindowMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0x60a5fa,
    emissiveIntensity: 0.82,
    roughness: 0.25,
  });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xffa732,
    emissiveIntensity: 1.45,
    roughness: 0.20,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f8f45, roughness: 0.80 });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: createFleurBannerTexture('#991b1b', '#facc15', false),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // 1. Cobblestone Hall Floor, Perimeter Walls, Timber Ceiling & Wagon-Wheel Chandelier
  const floorGeo = new THREE.PlaneGeometry(16.6, 16.6);
  const fUv = floorGeo.attributes.uv;
  for (let i = 0; i < fUv.count; i++) {
    fUv.setXY(i, fUv.getX(i) * 5, fUv.getY(i) * 5);
  }
  const floorMesh = new THREE.Mesh(floorGeo, floorStoneMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  staticGroup.add(floorMesh);

  const wallH = 6.2;
  const nWall = new THREE.Mesh(new THREE.BoxGeometry(16.8, wallH + 2.2, 0.5), wallStoneMat);
  nWall.position.set(0, (wallH + 2.2) * 0.5, -8.2);
  const sWall = new THREE.Mesh(new THREE.BoxGeometry(16.8, wallH + 2.2, 0.5), wallStoneMat);
  sWall.position.set(0, (wallH + 2.2) * 0.5, 8.2);
  const wWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 16.8), wallStoneMat);
  wWall.position.set(-8.2, wallH * 0.5, 0);
  const eWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 16.8), wallStoneMat);
  eWall.position.set(8.2, wallH * 0.5, 0);
  staticGroup.add(nWall, sWall, wWall, eWall);

  const roofSlopeLen = Math.hypot(8.6, 2.65);
  const roofAng = Math.atan2(2.65, 8.6);
  [-1, 1].forEach((side) => {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(roofSlopeLen, 0.25, 16.8), beamWoodMat);
    slope.position.set(side * 4.2, 6.85, 0);
    slope.rotation.z = -side * roofAng;
    staticGroup.add(slope);
  });
  [-5.2, -1.6, 2.0, 5.4].forEach((tz) => {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.32, 0.30), beamWoodMat);
    tie.position.set(0, 5.75, tz);
    staticGroup.add(tie);
  });

  // Central Iron Chandelier
  const chRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 24), ironMat);
  chRing.rotation.x = Math.PI / 2;
  chRing.position.set(0, 5.05, 0);
  staticGroup.add(chRing);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.65, 5), ironMat);
    chain.position.set(Math.cos(a) * 1.05, 5.82, Math.sin(a) * 1.05);
    staticGroup.add(chain);
  }
  for (let c = 0; c < 10; c++) {
    const a = (c / 10) * Math.PI * 2;
    const cx = Math.cos(a) * 1.45;
    const cz = Math.sin(a) * 1.45;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.22, 7), creamCandleMat);
    candle.position.set(cx, 5.18, cz);
    staticGroup.add(candle);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 6), flameMat);
    flame.position.set(cx, 5.36, cz);
    root.add(flame);
    flameMeshes.push(flame);
  }

  // North + East walkable gallery, West stairwell opening & Left Wooden Staircase
  const mezY = 3.25;
  const stairBotZ = -0.35;
  const stairTopZ = -4.95;
  const mezN = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.26, 2.6), beamWoodMat);
  mezN.position.set(0, mezY - 0.13, -6.75);
  // Seamless landing bridge joining the top stair tread (z = -4.95) to the north balcony (z = -5.45)
  const mezNWLanding = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.26, 0.85), beamWoodMat);
  mezNWLanding.position.set(-6.95, mezY - 0.13, -5.22);
  const mezE = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 12.8), beamWoodMat);
  mezE.position.set(6.95, mezY - 0.13, 0.9);
  staticGroup.add(mezN, mezNWLanding, mezE);

  const railN = createXBalconySection(11.8, 0.88, furnitureWoodMat);
  railN.position.set(0.0, mezY, -5.48);
  const railE = createXBalconySection(12.2, 0.88, furnitureWoodMat);
  railE.rotation.y = Math.PI / 2;
  railE.position.set(5.95, mezY, 1.2);
  staticGroup.add(railN, railE);

  // Upper-floor railing colliders so player can safely walk the full North & East 2nd-floor café gallery
  localColliders.push(
    createBoxCollider({
      id: 'cafe_int_rail_n',
      cx: worldOrigin.x + 0.0,
      cz: worldOrigin.z - 5.45,
      halfW: 5.95,
      halfD: 0.20,
      minY: worldOrigin.y + mezY - 0.2,
      maxY: worldOrigin.y + mezY + 1.5,
      walkableTop: false,
      cameraBlocking: false,
    }),
    createBoxCollider({
      id: 'cafe_int_rail_e',
      cx: worldOrigin.x + 5.92,
      cz: worldOrigin.z + 1.0,
      halfW: 0.20,
      halfD: 6.45,
      minY: worldOrigin.y + mezY - 0.2,
      maxY: worldOrigin.y + mezY + 1.5,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  [
    [-4.8, -5.48],
    [0.2, -5.48],
    [5.85, -5.48],
    [5.85, 0.8],
    [5.85, 6.4],
  ].forEach(([px, pz], idx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, mezY, 0.28), beamWoodMat);
    post.position.set(px, mezY * 0.5, pz);
    staticGroup.add(post);
    localColliders.push(
      createBoxCollider({
        id: `cafe_int_post_${idx}`,
        cx: worldOrigin.x + px,
        cz: worldOrigin.z + pz,
        halfW: 0.20,
        halfD: 0.20,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + mezY - 0.1,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Left Wall Walkable Wooden Staircase climbing along x = -6.85 (z: -0.35 -> -4.95)
  const cafeSteps = 12;
  for (let s = 0; s < cafeSteps; s++) {
    const sy = ((s + 1) / cafeSteps) * mezY;
    const sz = THREE.MathUtils.lerp(stairBotZ, stairTopZ, s / (cafeSteps - 1));
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.78, sy, 0.48), furnitureWoodMat);
    step.position.set(-6.90, sy * 0.5, sz);
    staticGroup.add(step);
  }
  const cafeStairSpan = stairBotZ - stairTopZ;
  const cafeStairDiag = Math.hypot(cafeStairSpan, mezY);
  const cafeStairPitch = Math.atan2(mezY, cafeStairSpan);
  const cafeHandrail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, cafeStairDiag), beamWoodMat);
  cafeHandrail.position.set(-5.98, mezY * 0.5 + 0.86, (stairBotZ + stairTopZ) * 0.5);
  cafeHandrail.rotation.x = cafeStairPitch;
  staticGroup.add(cafeHandrail);
  for (let p = 0; p <= 4; p++) {
    const f = p / 4;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.90, 0.08), beamWoodMat);
    sp.position.set(-5.98, f * mezY + 0.45, THREE.MathUtils.lerp(stairBotZ, stairTopZ, f));
    staticGroup.add(sp);
  }

  // Cozy extra wooden bistro table & chairs on the walkable upper North balcony
  const upperTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 12), furnitureWoodMat);
  upperTbl.position.set(-1.6, mezY + 0.74, -6.85);
  const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.72, 8), beamWoodMat);
  upperLeg.position.set(-1.6, mezY + 0.36, -6.85);
  const upperTbl2 = upperTbl.clone();
  upperTbl2.position.set(2.4, mezY + 0.74, -6.85);
  const upperLeg2 = upperLeg.clone();
  upperLeg2.position.set(2.4, mezY + 0.36, -6.85);
  staticGroup.add(upperTbl, upperLeg, upperTbl2, upperLeg2);
  [
    [-1.6, -6.85],
    [2.4, -6.85],
  ].forEach(([ux, uz], uIdx) => {
    localColliders.push(
      createCylinderCollider({
        id: `cafe_int_upper_table_${uIdx}`,
        cx: worldOrigin.x + ux,
        cz: worldOrigin.z + uz,
        radius: 0.62,
        minY: worldOrigin.y + mezY - 0.1,
        maxY: worldOrigin.y + mezY + 0.92,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // 3. North Wall (z = -8.2): Carved Oak Coffee Bar Counter, Shelves, Stools & "Kafe ☕" Sign
  const barFront = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.06, 0.90), furnitureWoodMat);
  barFront.position.set(0.65, 0.53, -5.65);
  barFront.castShadow = true;
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.10, 1.08), beamWoodMat);
  barTop.position.set(0.65, 1.10, -5.65);
  staticGroup.add(barFront, barTop);

  localColliders.push(
    createBoxCollider({
      id: 'cafe_int_bar_col',
      cx: worldOrigin.x + 0.65,
      cz: worldOrigin.z - 5.65,
      halfW: 2.68,
      halfD: 0.56,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 1.4,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Backlit wall shelf + brass coffee pots & ceramic mugs + "Kafe ☕" Chalkboard
  for (let t = 0; t < 2; t++) {
    const py = 1.28 + t * 0.65;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.36), furnitureWoodMat);
    sh.position.set(0.65, py, -7.78);
    staticGroup.add(sh);
    for (let j = 0; j < 7; j++) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8),
        j % 2 === 0 ? brassMat : ceramicMat,
      );
      pot.position.set(-1.1 + j * 0.56, py + 0.15, -7.75);
      staticGroup.add(pot);
    }
  }
  const cafeBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 1.25, 0.10),
    new THREE.MeshStandardMaterial({ map: createCafeChalkboardTexture(), roughness: 0.72 }),
  );
  cafeBoard.position.set(0.65, 2.58, -7.85);
  staticGroup.add(cafeBoard);

  // Coffee espresso kettle + cups on counter
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 10), brassMat);
  kettle.position.set(-0.6, 1.29, -5.65);
  const counterMug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.12, 10), ceramicMat);
  counterMug.position.set(1.4, 1.21, -5.60);
  staticGroup.add(kettle, counterMug);

  // 3 Barstools in front of the coffee counter
  [-0.6, 0.65, 1.9].forEach((sx, idx) => {
    const sz = -4.62;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 10), furnitureWoodMat);
    seat.position.set(sx, 0.72, sz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 0.70, 8), beamWoodMat);
    leg.position.set(sx, 0.35, sz);
    staticGroup.add(seat, leg);
    localColliders.push(
      createCylinderCollider({
        id: `cafe_int_stool_${idx}`,
        cx: worldOrigin.x + sx,
        cz: worldOrigin.z + sz,
        radius: 0.26,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + 0.76,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
    tableSeats.push({
      id: `cafe_int_stool_${idx}`,
      tableId: 'cafe_bar',
      isStool: true,
      x: worldOrigin.x + sx,
      y: worldOrigin.y + 0.76,
      z: worldOrigin.z + sz,
      yaw: Math.PI,
      foodX: worldOrigin.x + sx,
      foodY: worldOrigin.y + 1.15,
      foodZ: worldOrigin.z - 5.38,
    });
  });

  // 4. Right Wall (East, x = +8.2): Cobblestone Fireplace Hearth, Flames & Stag Trophy
  const fpHearth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.55, 3.1), wallStoneMat);
  fpHearth.position.set(7.42, 1.275, -0.2);
  const fpChimney = new THREE.Mesh(new THREE.BoxGeometry(1.18, 4.5, 2.15), wallStoneMat);
  fpChimney.position.set(7.52, 4.75, -0.2);
  const fpMantel = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.20, 3.35), beamWoodMat);
  fpMantel.position.set(7.32, 2.58, -0.2);
  const fpBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 1.38, 1.75),
    new THREE.MeshStandardMaterial({ color: 0x160a04, roughness: 0.95 }),
  );
  fpBox.position.set(6.85, 0.78, -0.2);
  staticGroup.add(fpHearth, fpChimney, fpMantel, fpBox);

  [-0.55, -0.2, 0.15].forEach((fz, fi) => {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.74 + (fi % 2) * 0.18, 7), flameMat);
    fl.position.set(6.78, 0.64, fz);
    root.add(fl);
    flameMeshes.push(fl);
  });

  // Potted plants on mantel + wooden stag plaque above hearth
  [-0.95, 0.55].forEach((pz) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 8), ceramicMat);
    pot.position.set(7.05, 2.77, pz);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), leafMat);
    bush.position.set(7.05, 2.96, pz);
    staticGroup.add(pot, bush);
  });
  const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.08, 10), beamWoodMat);
  plaque.rotation.z = Math.PI / 2;
  plaque.position.set(6.88, 3.95, -0.2);
  const stagHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), furnitureWoodMat);
  stagHead.scale.set(1.3, 1.0, 0.85);
  stagHead.position.set(6.68, 3.95, -0.2);
  staticGroup.add(plaque, stagHead);

  localColliders.push(
    createBoxCollider({
      id: 'cafe_int_hearth_col',
      cx: worldOrigin.x + 7.42,
      cz: worldOrigin.z - 0.2,
      halfW: 0.90,
      halfD: 1.65,
      minY: worldOrigin.y,
      maxY: worldOrigin.y + 4.0,
      walkableTop: false,
      cameraBlocking: true,
    }),
  );

  // 5. South Wall (z = +8.2): Medieval Stone-Arched Double Exit Door, Banners & Sky Windows
  const cafeExitMedievalDoor = createMedievalArchedDoorMesh(textures, 'double', 2.16, 2.48, 0.18);
  cafeExitMedievalDoor.position.set(0, 0, 7.82);
  staticGroup.add(cafeExitMedievalDoor);

  [-4.4, 4.4].forEach((wx) => {
    const sw = createDiamondWindow(1.25, 1.85, beamWoodMat, skyWindowMat, false);
    sw.rotation.y = Math.PI;
    sw.position.set(wx, 4.55, 7.92);
    const nw = createDiamondWindow(1.15, 1.55, beamWoodMat, skyWindowMat, false);
    nw.position.set(wx, 4.75, -7.92);
    staticGroup.add(sw, nw);
  });

  // Crimson Banners & Hanging Lanterns
  [
    { x: -2.0, y: 2.85, z: 7.85, ry: Math.PI },
    { x: 2.0, y: 2.85, z: 7.85, ry: Math.PI },
    { x: -4.2, y: 4.55, z: -5.42, ry: 0 },
    { x: 4.2, y: 4.55, z: -5.42, ry: 0 },
    { x: 5.88, y: 4.55, z: -2.2, ry: -Math.PI / 2 },
    { x: 5.88, y: 4.55, z: 2.6, ry: -Math.PI / 2 },
  ].forEach(({ x, y, z, ry }) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.52), bannerMat);
    b.position.set(x, y, z);
    b.rotation.y = ry;
    staticGroup.add(b);
  });
  [
    [-7.65, 2.65, 3.8],
    [-7.65, 2.65, -2.5],
    [7.65, 2.65, 3.8],
    [7.65, 2.65, -3.5],
    [-1.4, 2.75, 7.55],
    [1.4, 2.75, 7.55],
  ].forEach(([lx, ly, lz]) => {
    const lan = createHangingLantern(ironMat, warmGlassMat);
    lan.position.set(lx, ly, lz);
    staticGroup.add(lan);
  });

  // 6. Four Cozy Round Oak Tables, Woven Rugs, Candles, Mugs & Sittable Chairs
  const addRoundCafeTable = (tx: number, tz: number, tIdx: number) => {
    const tableId = `cafe_table_${tIdx}`;
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.02, 2.75), rugMat);
    rug.position.set(tx, 0.015, tz);
    const tblTop = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.09, 16), furnitureWoodMat);
    tblTop.position.set(tx, 0.84, tz);
    tblTop.castShadow = true;
    tblTop.receiveShadow = true;
    const tblPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 0.82, 10), beamWoodMat);
    tblPedestal.position.set(tx, 0.41, tz);
    staticGroup.add(rug, tblTop, tblPedestal);

    // Glowing table candle + decorative ceramic mug
    const cStick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.07, 8), ironMat);
    cStick.position.set(tx, 0.92, tz);
    const cWax = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.16, 7), creamCandleMat);
    cWax.position.set(tx, 1.02, tz);
    const decMug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.10, 8), ceramicMat);
    decMug.position.set(tx - 0.28, 0.935, tz + 0.18);
    staticGroup.add(cStick, cWax, decMug);

    const cFlame = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.10, 6), flameMat);
    cFlame.position.set(tx, 1.15, tz);
    root.add(cFlame);
    flameMeshes.push(cFlame);

    localColliders.push(
      createCylinderCollider({
        id: `cafe_int_table_${tIdx}`,
        cx: worldOrigin.x + tx,
        cz: worldOrigin.z + tz,
        radius: 1.0,
        minY: worldOrigin.y,
        maxY: worldOrigin.y + 1.05,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );

    const chairAngles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
    chairAngles.forEach((ang, cIdx) => {
      const dist = 1.24;
      const ox = Math.sin(ang) * dist;
      const oz = Math.cos(ang) * dist;
      const yaw = ang + Math.PI;
      const ch = new THREE.Group();
      ch.position.set(tx + ox, 0, tz + oz);
      ch.rotation.y = yaw;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.44), furnitureWoodMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.065), furnitureWoodMat);
      back.position.set(0, 0.78, -0.19);
      [
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.46, 0.055), beamWoodMat);
        leg.position.set(lx, 0.23, lz);
        ch.add(leg);
      });
      ch.add(seat, back);
      staticGroup.add(ch);

      localColliders.push(
        createBoxCollider({
          id: `cafe_int_chair_col_${tIdx}_${cIdx}`,
          cx: worldOrigin.x + tx + ox,
          cz: worldOrigin.z + tz + oz,
          halfW: 0.25,
          halfD: 0.24,
          rotY: yaw,
          minY: worldOrigin.y,
          maxY: worldOrigin.y + 1.08,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );

      tableSeats.push({
        id: `cafe_int_chair_${tIdx}_${cIdx}`,
        tableId,
        isStool: false,
        x: worldOrigin.x + tx + ox,
        y: worldOrigin.y + 0.53,
        z: worldOrigin.z + tz + oz,
        yaw,
        foodX: worldOrigin.x + tx + Math.sin(ang) * 0.56,
        foodY: worldOrigin.y + 0.89,
        foodZ: worldOrigin.z + tz + Math.cos(ang) * 0.56,
      });
    });
  };

  addRoundCafeTable(-3.0, 2.8, 0);
  addRoundCafeTable(2.6, 2.8, 1);
  addRoundCafeTable(-3.0, -1.6, 2);
  addRoundCafeTable(2.6, -1.6, 3);

  // 7. Pooled Interior Warm Lights
  const chLight = new THREE.PointLight(0xffb454, 4.0, 22, 1.45);
  chLight.position.set(0, 4.75, 0.2);
  const hearthLight = new THREE.PointLight(0xff7b29, 3.6, 15, 1.5);
  hearthLight.position.set(5.8, 1.85, -0.2);
  const barLight = new THREE.PointLight(0xffcb6e, 3.2, 14, 1.5);
  barLight.position.set(0.65, 2.55, -5.4);
  root.add(chLight, hearthLight, barLight);
  lanternLights.push(chLight, hearthLight, barLight);

  const mergedStatic = mergeStaticGroupByMaterial(staticGroup);
  root.add(mergedStatic);

  const groundHeightAt = (worldX: number, worldZ: number, refY?: number): number => {
    const lx = worldX - worldOrigin.x;
    const lz = worldZ - worldOrigin.z;
    const effectiveRefY = refY !== undefined ? refY : worldOrigin.y;
    const onUpper = effectiveRefY >= worldOrigin.y + mezY * 0.42;
    // Left wall staircase ramp band (x: -8.1 -> -5.75, z: -0.05 -> -5.45)
    if (lx >= -8.15 && lx <= -5.72 && lz <= stairBotZ + 0.35 && lz >= stairTopZ - 0.55) {
      const f = THREE.MathUtils.clamp((stairBotZ - lz) / (stairBotZ - stairTopZ), 0, 1);
      if (onUpper && lz <= stairTopZ + 0.25) {
        return worldOrigin.y + mezY;
      }
      return worldOrigin.y + f * mezY;
    }
    // North mezzanine balcony + East mezzanine balcony
    if (onUpper) {
      if (lz <= -5.05) return worldOrigin.y + mezY;
      if (lx >= 5.55 && lz <= 7.45) return worldOrigin.y + mezY;
    }
    return worldOrigin.y;
  };

  return {
    group: root,
    localColliders,
    flameMeshes,
    lanternLights,
    tableSeats,
    groundHeightAt,
  };
}

export function createCampTentModel(textures: ProceduralTextureSet): THREE.Group {
  const tent = new THREE.Group();
  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0xf4e6cb,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xb4532a,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    color: 0x8b5e3c,
    roughness: 0.86,
  });
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x5c4632,
    roughness: 0.94,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x4d6b47,
    roughness: 0.90,
  });
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xfef7ec,
    roughness: 0.86,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xd6bfa0,
    roughness: 0.92,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f47,
    roughness: 0.45,
    metalness: 0.75,
  });

  // Groundsheet mat resting flush at y = 0
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.06, 2.95), groundMat);
  sheet.position.y = 0.03;
  sheet.receiveShadow = true;
  tent.add(sheet);

  // Sleeping roll & pillow inside tent
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 2.05), blanketMat);
  pad.position.set(0, 0.12, -0.05);
  pad.receiveShadow = true;
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.42), pillowMat);
  pillow.position.set(0, 0.21, -0.78);
  pillow.rotation.x = 0.12;
  tent.add(pad, pillow);

  // Sloped A-frame canvas roof panels (width 2.7m base, peak height 1.98m, depth 3.05m)
  const halfBase = 1.32;
  const peakH = 1.96;
  const slopeLen = Math.hypot(halfBase, peakH);
  const slopeAngle = Math.atan2(halfBase, peakH);
  ([-1, 1] as const).forEach((side) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.055, slopeLen, 3.02), canvasMat);
    panel.position.set(side * halfBase * 0.5, peakH * 0.5 + 0.02, 0);
    panel.rotation.z = side * slopeAngle;
    panel.castShadow = true;
    panel.receiveShadow = true;
    tent.add(panel);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.24, 3.04), trimMat);
    stripe.position.set(side * halfBase * 0.88, peakH * 0.14, 0);
    stripe.rotation.z = side * slopeAngle;
    tent.add(stripe);

    // Rolled front doorway flap pinned gracefully open
    const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, slopeLen * 0.86, 8), trimMat);
    flap.position.set(side * halfBase * 0.54, peakH * 0.48 + 0.04, 1.49);
    flap.rotation.z = side * slopeAngle;
    tent.add(flap);
  });

  // Solid triangular back canvas wall
  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-halfBase, 0.02, -1.48, halfBase, 0.02, -1.48, 0, peakH, -1.48], 3),
  );
  backGeo.computeVertexNormals();
  const backWall = new THREE.Mesh(backGeo, canvasMat);
  backWall.castShadow = true;
  tent.add(backWall);

  // Ridge seam cap + horizontal wooden ridge pole + crossed birch front/back A-frame poles
  const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.45, 8), woodMat);
  ridgeBeam.rotation.x = Math.PI / 2;
  ridgeBeam.position.set(0, peakH + 0.02, 0);
  ridgeBeam.castShadow = true;
  const ridgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 3.06), trimMat);
  ridgeStrip.position.set(0, peakH + 0.01, 0);
  tent.add(ridgeBeam, ridgeStrip);

  ([-1.52, 1.52] as const).forEach((pz) => {
    ([-1, 1] as const).forEach((side) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, slopeLen + 0.34, 7), woodMat);
      pole.position.set(side * halfBase * 0.46, peakH * 0.52 + 0.08, pz);
      pole.rotation.z = side * (slopeAngle * 0.96);
      pole.castShadow = true;
      tent.add(pole);
    });
  });

  // Corner wooden/iron guy stakes and taut ropes
  const corners: [number, number][] = [
    [-1.82, -1.25],
    [1.82, -1.25],
    [-1.82, 1.25],
    [1.82, 1.25],
  ];
  corners.forEach(([sx, sz]) => {
    const side = Math.sign(sx);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.014, 0.28, 6), ironMat);
    stake.position.set(sx, 0.11, sz);
    stake.rotation.z = -side * 0.35;
    tent.add(stake);

    const anchorX = side * halfBase * 0.94;
    const anchorY = 0.28;
    const dx = sx - anchorX;
    const dy = 0.18 - anchorY;
    const rLen = Math.hypot(dx, dy);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, rLen, 5), ropeMat);
    rope.position.set((sx + anchorX) * 0.5, (0.18 + anchorY) * 0.5, sz);
    rope.rotation.z = Math.atan2(dx, -dy);
    tent.add(rope);
  });

  // Warm glowing hanging camp lantern at front peak (emissive glow without adding heavy dynamic lights)
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5), ironMat);
  hook.position.set(0, peakH - 0.10, 1.60);
  const lanCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 8), ironMat);
  lanCap.position.set(0, peakH - 0.21, 1.60);
  const lanGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.058, 0.16, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffe4a3,
      emissive: 0xffa73b,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    }),
  );
  lanGlow.position.set(0, peakH - 0.32, 1.60);
  const lanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.04, 8), ironMat);
  lanBase.position.set(0, peakH - 0.41, 1.60);
  tent.add(hook, lanCap, lanGlow, lanBase);

  return tent;
}

let cachedStumpRingTex: THREE.CanvasTexture | null = null;
function getStumpRingTexture(): THREE.CanvasTexture {
  if (cachedStumpRingTex) return cachedStumpRingTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7c99b';
  ctx.fillRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, '#c89b62');
  grad.addColorStop(0.78, '#ecd1a5');
  grad.addColorStop(0.92, '#7c5333');
  grad.addColorStop(1, '#4f331d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 74, 34, 0.42)';
  ctx.lineWidth = 1.8;
  for (let r = 8; r <= 54; r += 7) {
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(82, 48, 22, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(106, 46);
  ctx.moveTo(64, 64);
  ctx.lineTo(36, 98);
  ctx.stroke();
  const tex = registerSharedModelTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStumpRingTex = tex;
  return tex;
}

export function createCutTreeStumpMesh(textures: ProceduralTextureSet): THREE.Group {
  const stump = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    bumpMap: textures.treeBarkBump,
    bumpScale: 0.03,
    color: 0x6f4a2e,
    roughness: 0.92,
  });
  barkMat.userData.treeRole = 'trunk';
  const cutMat = new THREE.MeshStandardMaterial({
    map: getStumpRingTexture(),
    roughness: 0.80,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.48, 0.56, 10), barkMat);
  body.position.y = 0.28;
  body.castShadow = true;
  body.receiveShadow = true;
  stump.add(body);

  const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.03, 12), cutMat);
  topDisc.position.y = 0.565;
  topDisc.receiveShadow = true;
  stump.add(topDisc);

  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const root = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 0.42), barkMat);
    root.position.set(Math.cos(a) * 0.46, 0.08, Math.sin(a) * 0.46);
    root.rotation.y = -a + Math.PI / 2;
    root.rotation.x = 0.34;
    stump.add(root);
  }
  for (let ch = 0; ch < 4; ch++) {
    const a = ch * 1.65 + 0.25;
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.08), cutMat);
    chip.position.set(Math.cos(a) * (0.72 + (ch % 2) * 0.2), 0.02, Math.sin(a) * (0.72 + (ch % 2) * 0.2));
    chip.rotation.y = a * 1.4;
    stump.add(chip);
  }
  return stump;
}

function createCafeChalkboardTexture(): THREE.CanvasTexture {
  return createCafeSignTexture(true);
}

export interface BeeFantasyAirshipRig {
  group: THREE.Group;
  helmWheel: THREE.Group;
  flagMesh: THREE.Mesh;
  sailMesh: THREE.Mesh;
  lanternMeshes: THREE.Mesh[];
  warningLampMesh: THREE.Mesh;
  warningLampLight: THREE.PointLight;
  deckLocalPos: { mike: THREE.Vector3; valatine: THREE.Vector3 };
  setWarningLight: (active: boolean, pulse?: number) => void;
}

function getAirshipHoneycombSailTexture(wrecked = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, wrecked ? '#cbb99b' : '#fbf1db');
  grad.addColorStop(1, wrecked ? '#9e886c' : '#ebd2a4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle fabric seams & stitched ribs
  ctx.strokeStyle = 'rgba(130, 82, 34, 0.25)';
  ctx.lineWidth = 4;
  for (let x = 84; x < 512; x += 116) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c47b1e';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 496);

  // 3-cell golden honeycomb emblem
  const drawHex = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const hx = cx + Math.cos(a) * r;
      const hy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(217, 130, 26, 0.22)';
    ctx.fill();
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#c27112';
    ctx.stroke();
  };
  drawHex(286, 212, 52);
  drawHex(240, 290, 52);
  drawHex(332, 290, 52);

  if (wrecked) {
    ctx.fillStyle = 'rgba(30, 24, 18, 0.45)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc((i * 73) % 480 + 20, (i * 119) % 460 + 24, 24 + (i % 3) * 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = registerSharedModelTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getAirshipBeeFlagTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c2d11';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = '#e5a336';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 150);

  // Cute golden bee emblem in center
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(128, 92, 22, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#451a03';
  ctx.fillRect(108, 82, 40, 8);
  ctx.fillRect(108, 96, 40, 8);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(128, 56, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(100, 74, 18, 10, -0.45, 0, Math.PI * 2);
  ctx.ellipse(156, 74, 18, 10, 0.45, 0, Math.PI * 2);
  ctx.stroke();

  const tex = registerSharedModelTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Hero Bee-Motif Fantasy Sky Ship matching `Arı Motifli Fantastik Hava Gemisi.png`:
 * ornate golden scrollwork prow, 3D honeycomb hull reliefs, stern aft cabin windows & draped cloth,
 * glowing brass lanterns, wooden helm wheel + blinking red engine warning lamp, billowing honeycomb sail,
 * and dark-brown golden bee swallowtail banner. Bow points along +Z.
 */
export function createBeeFantasyAirship(
  textures: ProceduralTextureSet,
  opts?: { wrecked?: boolean },
): BeeFantasyAirshipRig {
  const wrecked = Boolean(opts?.wrecked);
  const group = new THREE.Group();
  const halfLen = 3.45; // ~6.9m grand flying ship

  const hullWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.06,
    color: wrecked ? 0x5c3419 : 0x8b4a1f,
    roughness: wrecked ? 0.88 : 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const darkTrimWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: wrecked ? 0x3b2010 : 0x5c2f14,
    roughness: 0.80,
  });
  const brassGoldMat = new THREE.MeshStandardMaterial({
    color: wrecked ? 0xb47b2a : 0xe5a235,
    roughness: wrecked ? 0.52 : 0.30,
    metalness: 0.68,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3f2818,
    roughness: 0.48,
    metalness: 0.72,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd778,
    emissive: 0xff9d24,
    emissiveIntensity: wrecked ? 0.35 : 1.75,
    roughness: 0.25,
  });
  const warningLampMat = new THREE.MeshStandardMaterial({
    color: 0x5c1111,
    emissive: 0xff1e1e,
    emissiveIntensity: wrecked ? 0.65 : 0.0,
    roughness: 0.22,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    map: getAirshipHoneycombSailTexture(wrecked),
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    map: getAirshipBeeFlagTexture(),
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb69156, roughness: 0.92 });

  const beamAt = (u: number): number => {
    // u in [-1, 1]: -1 = stern, +1 = sharp proud bow
    const shape = u > 0 ? Math.pow(1 - u, 0.56) : Math.pow(1 - Math.pow(Math.abs(u), 1.9), 0.54);
    return Math.max(0.08, 1.24 * shape);
  };
  const keelYAt = (u: number): number => {
    const rocker = Math.pow(Math.abs(u), 2.55) * (u > 0 ? 0.98 : 0.62);
    return 0.14 + rocker;
  };
  const sheerYAt = (u: number): number => {
    return 1.38 + (u > 0 ? Math.pow(u, 2.0) * 0.64 : Math.pow(-u, 1.8) * 0.52);
  };

  // 1. Sculpted Planked Wooden Hull Shell (Bow at +Z, Stern at -Z)
  const segU = 30;
  const segV = 14;
  const hPos: number[] = [];
  const hUv: number[] = [];
  const hIdx: number[] = [];
  for (let iu = 0; iu <= segU; iu++) {
    const fu = iu / segU;
    const u = fu * 2 - 1;
    const z = u * halfLen;
    const halfB = beamAt(u);
    const yK = keelYAt(u);
    const yS = sheerYAt(u);
    for (let iv = 0; iv <= segV; iv++) {
      const fv = iv / segV;
      const v = fv * 2 - 1;
      const av = Math.abs(v);
      const flare = Math.sin(av * Math.PI * 0.5);
      const x = Math.sign(v) * halfB * flare;
      const y = THREE.MathUtils.lerp(yK, yS, Math.pow(av, 1.48));
      hPos.push(x, y, z);
      hUv.push(fu * 3.4, fv * 1.6);
    }
  }
  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      hIdx.push(a, b, c, b, d, c);
    }
  }
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hUv, 2));
  hullGeo.setIndex(hIdx);
  hullGeo.computeVertexNormals();
  const hullMesh = new THREE.Mesh(hullGeo, hullWoodMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  // Brass-Trimmed Gunwales & Curved Belly Straps
  ([-1, 1] as const).forEach((side) => {
    const pts: THREE.Vector3[] = [];
    for (let iu = 0; iu <= 18; iu++) {
      const u = (iu / 18) * 2 - 1;
      pts.push(new THREE.Vector3(side * beamAt(u), sheerYAt(u) + 0.03, u * halfLen));
    }
    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.068, 7, false),
      brassGoldMat,
    );
    rail.castShadow = true;
    group.add(rail);
  });

  [-0.58, -0.18, 0.25, 0.62].forEach((u) => {
    const z = u * halfLen;
    const halfB = beamAt(u);
    const yK = keelYAt(u);
    const yS = sheerYAt(u);
    const ribPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const v = (k / 10) * 2 - 1;
      const av = Math.abs(v);
      ribPts.push(
        new THREE.Vector3(
          Math.sign(v) * (halfB * Math.sin(av * Math.PI * 0.5) + 0.03),
          THREE.MathUtils.lerp(yK - 0.02, yS - 0.04, Math.pow(av, 1.48)),
          z,
        ),
      );
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 14, 0.042, 6, false), brassGoldMat));
  });

  // 2. Main Wooden Deck & Raised Stern Cabin Deck
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.10, 4.7), darkTrimWoodMat);
  mainDeck.position.set(0, 1.24, 0.12);
  mainDeck.receiveShadow = true;
  group.add(mainDeck);

  const sternCabinBase = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.68, 1.55), hullWoodMat);
  sternCabinBase.position.set(0, 1.56, -2.05);
  sternCabinBase.castShadow = true;
  const sternRoof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 1.64), brassGoldMat);
  sternRoof.position.set(0, 1.94, -2.05);
  group.add(sternCabinBase, sternRoof);

  // Warm glowing arched casement windows on both cabin flanks + cream honeycomb aft drape
  ([-1, 1] as const).forEach((side) => {
    [-1.78, -2.32].forEach((wz) => {
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.34), brassGoldMat);
      winFrame.position.set(side * 0.85, 1.62, wz);
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.24), lanternGlowMat);
      winGlass.position.set(side * 0.85, 1.62, wz);
      group.add(winFrame, winGlass);
    });
    const aftDrape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.72), sailMat);
    aftDrape.position.set(side * 0.90, 1.32, -2.55);
    aftDrape.rotation.z = side * 0.08;
    group.add(aftDrape);
  });

  // Baluster Side Deck Railings & Golden Finial Posts
  ([-1, 1] as const).forEach((side) => {
    const postZs = [-2.95, -1.45, -0.30, 0.95, 2.05];
    postZs.forEach((pz, pi) => {
      const u = pz / halfLen;
      const px = side * Math.max(0.45, beamAt(u) * 0.94);
      const py = sheerYAt(u);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), darkTrimWoodMat);
      post.position.set(px, py + 0.24, pz);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), brassGoldMat);
      finial.rotation.y = Math.PI * 0.25;
      finial.position.set(px, py + 0.58, pz);
      group.add(post, finial);
      if (pi < postZs.length - 1) {
        const nextZ = postZs[pi + 1];
        const nextX = side * Math.max(0.45, beamAt(nextZ / halfLen) * 0.94);
        const nextY = sheerYAt(nextZ / halfLen);
        const railCurve = new THREE.LineCurve3(
          new THREE.Vector3(px, py + 0.44, pz),
          new THREE.Vector3(nextX, nextY + 0.44, nextZ),
        );
        group.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 2, 0.045, 6, false), brassGoldMat));
      }
    });
  });

  // 3. Golden Scrollwork Bow Prow + Pyramid Finial + 3D Honeycomb Relief Emblems
  const prowScroll = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.085, 8, 16, Math.PI * 1.45), brassGoldMat);
  prowScroll.rotation.y = Math.PI * 0.5;
  prowScroll.position.set(0, 2.22, halfLen - 0.10);
  const bowFinial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 4), brassGoldMat);
  bowFinial.rotation.y = Math.PI * 0.25;
  bowFinial.position.set(0, 2.66, halfLen - 0.18);
  group.add(prowScroll, bowFinial);

  const addHoneycombCluster = (px: number, py: number, pz: number, rotY: number) => {
    const cluster = new THREE.Group();
    cluster.position.set(px, py, pz);
    cluster.rotation.y = rotY;
    [
      [0, 0.16],
      [-0.17, -0.11],
      [0.17, -0.11],
    ].forEach(([ox, oy]) => {
      const hexRim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.07, 6), brassGoldMat);
      hexRim.rotation.z = Math.PI * 0.5;
      hexRim.position.set(0, oy, ox);
      const hexCore = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.08, 6), darkTrimWoodMat);
      hexCore.rotation.z = Math.PI * 0.5;
      hexCore.position.set(0, oy, ox);
      cluster.add(hexRim, hexCore);
    });
    group.add(cluster);
  };
  addHoneycombCluster(0.76, 1.06, 1.98, 0.38);
  addHoneycombCluster(-0.76, 1.06, 1.98, -0.38);

  // 4. Foredeck Wooden Helm Wheel + Engine Warning Console (blinking red warning light)
  const helmStand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), darkTrimWoodMat);
  helmStand.position.set(0, 1.62, 1.45);
  const helmWheel = new THREE.Group();
  helmWheel.position.set(0, 1.96, 1.30);
  const wRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 8, 18), darkTrimWoodMat);
  const wHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), brassGoldMat);
  wHub.rotation.x = Math.PI / 2;
  helmWheel.add(wRim, wHub);
  for (let s = 0; s < 8; s++) {
    const ang = (s * Math.PI) / 4;
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 6), brassGoldMat);
    spk.rotation.z = ang;
    helmWheel.add(spk);
  }
  group.add(helmStand, helmWheel);

  // Engine warning console right beside helm
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.32), bronzeMat);
  consoleBox.position.set(0.56, 1.54, 1.42);
  const gaugeBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), brassGoldMat);
  gaugeBezel.rotation.x = Math.PI * 0.42;
  gaugeBezel.position.set(0.56, 1.80, 1.38);
  const warningLampMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), warningLampMat);
  warningLampMesh.position.set(0.56, 1.88, 1.45);
  const warningLampLight = new THREE.PointLight(0xff2222, wrecked ? 1.1 : 0, 5.5, 1.7);
  warningLampLight.position.set(0.56, 2.02, 1.48);
  group.add(consoleBox, gaugeBezel, warningLampMesh, warningLampLight);

  // 5. Three Hanging Glowing Brass Lanterns
  const lanternMeshes: THREE.Mesh[] = [];
  const lanternPositions: [number, number, number][] = [
    [-1.16, 1.12, 0.32],
    [1.16, 1.12, 0.32],
    [0, 1.46, -3.55],
  ];
  lanternPositions.forEach(([lx, ly, lz]) => {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 10), ropeMat);
    hook.position.set(lx, ly + 0.24, lz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), bronzeMat);
    cap.position.set(lx, ly + 0.14, lz);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6), lanternGlowMat);
    glass.position.set(lx, ly - 0.04, lz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 6), bronzeMat);
    base.position.set(lx, ly - 0.18, lz);
    group.add(hook, cap, glass, base);
    lanternMeshes.push(glass);
  });

  // 6. Mast, Gaff Yardarm, Curved Honeycomb Sail & Bee Swallowtail Flag
  const mastGroup = new THREE.Group();
  mastGroup.position.set(0, 1.94, -1.65);
  if (wrecked) {
    mastGroup.rotation.set(0.32, 0.18, -0.46);
  }
  const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 3.9, 10), darkTrimWoodMat);
  mastPole.position.y = 1.95;
  mastPole.castShadow = true;
  const gaffSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.15, 8), darkTrimWoodMat);
  gaffSpar.rotation.x = Math.PI * 0.44;
  gaffSpar.position.set(0, 3.55, 1.38);
  const boomSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.95, 8), darkTrimWoodMat);
  boomSpar.rotation.x = Math.PI * 0.48;
  boomSpar.position.set(0, 1.18, 1.40);
  mastGroup.add(mastPole, gaffSpar, boomSpar);

  // Curved cream honeycomb sail lofted cleanly forward from mast
  const sailW = 2.75;
  const sailH = 2.25;
  const sailGeo = new THREE.PlaneGeometry(sailW, sailH, 12, 8);
  const sPos = sailGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const px = sPos.getX(i); // along Z when rotated Y = +PI/2
    const py = sPos.getY(i);
    const nx = (px + sailW * 0.5) / sailW;
    const ny = (py + sailH * 0.5) / sailH;
    const billow = Math.sin(nx * Math.PI) * Math.sin(ny * Math.PI) * (wrecked ? 0.14 : 0.46);
    sPos.setZ(i, billow);
  }
  sailGeo.computeVertexNormals();
  const sailMesh = new THREE.Mesh(sailGeo, sailMat);
  sailMesh.rotation.y = Math.PI * 0.5;
  sailMesh.position.set(0, 2.38, 1.42);
  sailMesh.castShadow = true;
  mastGroup.add(sailMesh);

  // Bee swallowtail banner streaming aft (-Z)
  const flagGeo = new THREE.PlaneGeometry(1.45, 0.88, 10, 4);
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.rotation.y = -Math.PI * 0.5;
  flagMesh.position.set(0, 3.38, -0.82);
  mastGroup.add(flagMesh);

  // Rigging ropes from mast top to bow & stern
  [
    [new THREE.Vector3(0, 3.7, 0), new THREE.Vector3(0, 0.72, 4.9)],
    [new THREE.Vector3(0, 3.7, 0), new THREE.Vector3(0.85, 0.15, -1.2)],
    [new THREE.Vector3(0, 3.7, 0), new THREE.Vector3(-0.85, 0.15, -1.2)],
  ].forEach(([a, b]) => {
    mastGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, 0.022, 5, false), ropeMat),
    );
  });
  group.add(mastGroup);

  if (wrecked) {
    // Scattered broken timber splinters & tilted hull attitude
    group.rotation.set(-0.14, 0.22, 0.30);
    for (let sp = 0; sp < 6; sp++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.88), darkTrimWoodMat);
      plank.position.set((sp % 2 === 0 ? -1 : 1) * (1.2 + sp * 0.24), 0.14, -1.4 + sp * 0.65);
      plank.rotation.set(0.15, sp * 0.9, 0.22);
      group.add(plank);
    }
  }

  const setWarningLight = (active: boolean, pulse = 1.0) => {
    if (!active) {
      warningLampMat.emissiveIntensity = 0;
      warningLampMat.color.setHex(0x5c1111);
      warningLampLight.intensity = 0;
      return;
    }
    const blink = 0.35 + 0.65 * Math.max(0, Math.sin(pulse * 12));
    warningLampMat.color.setHex(0xff3b3b);
    warningLampMat.emissiveIntensity = 1.4 + blink * 2.2;
    warningLampLight.intensity = 1.2 + blink * 2.4;
  };

  return {
    group,
    helmWheel,
    flagMesh,
    sailMesh,
    lanternMeshes,
    warningLampMesh,
    warningLampLight,
    deckLocalPos: {
      mike: new THREE.Vector3(-0.24, 1.29, 0.85),
      valatine: new THREE.Vector3(0.32, 1.29, -0.35),
    },
    setWarningLight,
  };
}

export interface ForestBoyRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
}

/**
 * Forest Boy character matching the reference illustration:
 * curly tan-brown hair with lighter wavy highlight crest, olive-amber eyes,
 * light sky-blue tee, navy denim overalls w/ brown leather straps, gold buckles & chest pocket,
 * rolled cuffs, barefoot legs, and large yellow hiking backpack.
 */
export function createForestBoyModel(): ForestBoyRig {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfb4, roughness: 0.64 });
  const hairBaseMat = new THREE.MeshStandardMaterial({ color: 0x8b7549, roughness: 0.78 });
  const hairLightMat = new THREE.MeshStandardMaterial({ color: 0xb69f6c, roughness: 0.72 });
  const teeMat = new THREE.MeshStandardMaterial({ color: 0x9dc2e6, roughness: 0.74 });
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x0e3a78, roughness: 0.78 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x91b5de, roughness: 0.74 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x7b4c2d, roughness: 0.76 });
  const goldBuckleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.72 });
  const backpackMat = new THREE.MeshStandardMaterial({ color: 0xfbbf14, roughness: 0.70 });
  const darkEyeMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.35 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x7a6a24, roughness: 0.30 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.40 });

  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.47;
  root.add(pelvisGroup);

  const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.14, 0.16, 14), denimMat);
  pelvisMesh.scale.set(1.06, 1, 0.86);
  pelvisMesh.castShadow = true;
  pelvisGroup.add(pelvisMesh);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.08;
  pelvisGroup.add(torsoGroup);

  // Light-blue tee under torso + upper chest
  const chestTee = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.34, 14), teeMat);
  chestTee.scale.set(1.04, 1, 0.84);
  chestTee.position.y = 0.18;
  chestTee.castShadow = true;
  torsoGroup.add(chestTee);

  // Navy overalls bib front & back + front patch pocket + waist belt band
  const overallsWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.150, 0.152, 0.12, 14), denimMat);
  overallsWaist.scale.set(1.06, 1, 0.86);
  overallsWaist.position.y = 0.05;
  const frontBib = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.05), denimMat);
  frontBib.position.set(0, 0.19, 0.105);
  const bibPocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.025), cuffMat);
  bibPocket.position.set(0, 0.20, 0.128);
  torsoGroup.add(overallsWaist, frontBib, bibPocket);

  // Brown shoulder straps + golden buckles
  ([-1, 1] as const).forEach((s) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.25, 0.21), strapMat);
    strap.position.set(s * 0.078, 0.24, 0.005);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.028, 0.028), goldBuckleMat);
    buckle.position.set(s * 0.078, 0.27, 0.118);
    torsoGroup.add(strap, buckle);
  });

  // Large Yellow Hiking Backpack on Back
  const pack = new THREE.Group();
  pack.position.set(0, 0.17, -0.18);
  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.24, 8, 12), backpackMat);
  packBody.scale.set(1.12, 1.0, 0.82);
  packBody.castShadow = true;
  const packLid = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8), backpackMat);
  packLid.scale.set(1.12, 0.65, 0.82);
  packLid.position.y = 0.16;
  pack.add(packBody, packLid);
  [0.06, -0.08].forEach((sy) => {
    const cinch = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.026, 0.21), strapMat);
    cinch.position.y = sy;
    pack.add(cinch);
  });
  torsoGroup.add(pack);

  // Neck & Head + Expressive Eyes + Fluffy Curly Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.09, 10), skinMat);
  neck.position.y = 0.36;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.54, 0.01);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), skinMat);
  head.scale.set(1.0, 1.04, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  ([-1, 1] as const).forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), skinMat);
    ear.scale.set(0.45, 0.85, 0.65);
    ear.position.set(s * 0.162, -0.01, -0.01);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), whiteMat);
    sclera.scale.set(1.12, 0.92, 0.45);
    sclera.position.set(s * 0.058, 0.006, 0.142);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), irisMat);
    iris.scale.set(0.95, 1.05, 0.45);
    iris.position.set(s * 0.056, 0.006, 0.153);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), darkEyeMat);
    pupil.scale.set(0.85, 0.95, 0.45);
    pupil.position.set(s * 0.056, 0.006, 0.159);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.014), hairBaseMat);
    brow.position.set(s * 0.058, 0.046, 0.148);
    brow.rotation.z = -s * 0.10;
    headGroup.add(ear, sclera, iris, pupil, brow);
  });

  // Curly fluffy tan hair dome & wavy top highlight tufts
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.178, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), hairBaseMat);
  hairBack.rotation.x = -0.35;
  hairBack.position.set(0, 0.032, -0.015);
  headGroup.add(hairBack);
  for (let c = 0; c < 14; c++) {
    const ang = (c / 14) * Math.PI * 2;
    const isFront = Math.cos(ang) > 0.15;
    const curl = new THREE.Mesh(
      new THREE.SphereGeometry(isFront ? 0.048 : 0.056, 8, 6),
      c % 2 === 0 ? hairLightMat : hairBaseMat,
    );
    curl.position.set(Math.sin(ang) * 0.145, 0.095 + (c % 3) * 0.026, Math.cos(ang) * 0.135);
    curl.castShadow = true;
    headGroup.add(curl);
  }
  [-0.07, 0, 0.07].forEach((tx, ti) => {
    const topCurl = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), ti === 1 ? hairLightMat : hairBaseMat);
    topCurl.position.set(tx, 0.172, 0.02 + (ti === 1 ? 0.02 : -0.01));
    headGroup.add(topCurl);
  });

  // Articulated Arms (light-blue tee short sleeves + bare forearms/hands)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.175, 0.30, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.14, 10), teeMat);
    sleeve.position.y = -0.06;
    const bareArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.030, 0.24, 10), skinMat);
    bareArm.position.y = -0.22;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
    hand.position.y = -0.35;
    armPivot.add(sleeve, bareArm, hand);
    torsoGroup.add(armPivot);
    return armPivot;
  };
  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  // Articulated Barefoot Denim Overall Legs w/ Rolled Cuffs
  const buildLeg = (side: -1 | 1): { hipPivot: THREE.Group; kneePivot: THREE.Group } => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.076, -0.04, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.24, 10), denimMat);
    thigh.position.y = -0.11;
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.22;
    hipPivot.add(kneePivot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.054, 0.16, 10), denimMat);
    shin.position.y = -0.08;
    const rolledCuff = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12), cuffMat);
    rolledCuff.rotation.x = Math.PI / 2;
    rolledCuff.position.y = -0.155;
    const ankle = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.028, 0.065, 8), skinMat);
    ankle.position.y = -0.185;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.038, 0.135), skinMat);
    foot.position.set(0, -0.215, 0.028);
    kneePivot.add(shin, rolledCuff, ankle, foot);
    pelvisGroup.add(hipPivot);
    return { hipPivot, kneePivot };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    pelvisGroup,
    torsoGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot: leftLeg.hipPivot,
    rightLegPivot: rightLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightKneePivot: rightLeg.kneePivot,
  };
}

export interface TettiraRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftClawPivot: THREE.Group;
  rightClawPivot: THREE.Group;
  leftJawPivot: THREE.Group;
  rightJawPivot: THREE.Group;
  antennaL: THREE.Group;
  antennaR: THREE.Group;
  legs: THREE.Group[];
  eyeMats: THREE.MeshStandardMaterial[];
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
}

export function createTettiraModel(): TettiraRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.42;
  root.add(bodyPivot);

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xd95d24,
    roughness: 0.46,
    metalness: 0.14,
  });
  const shellDarkMat = new THREE.MeshStandardMaterial({
    color: 0x8f2d11,
    roughness: 0.58,
    metalness: 0.10,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xf4a261,
    roughness: 0.62,
  });
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.42,
  });
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0x1e0b06,
    roughness: 0.85,
  });
  const eyeMatL = new THREE.MeshStandardMaterial({
    color: 0xff4500,
    emissive: 0xff3b00,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const eyeMatR = eyeMatL.clone();

  // 1. Armored Multi-Segmented Chitin Thorax & Tapering Spined Abdomen
  const segSpecs: [number, number, number, number, number][] = [
    [0.0, 0.04, 0.08, 0.34, 0.28],
    [0.0, 0.03, -0.14, 0.32, 0.27],
    [0.0, 0.01, -0.34, 0.28, 0.24],
    [0.0, -0.02, -0.52, 0.23, 0.20],
    [0.0, -0.05, -0.68, 0.17, 0.16],
  ];
  segSpecs.forEach(([sx, sy, sz, rx, ry], idx) => {
    const plate = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), idx % 2 === 0 ? shellMat : shellDarkMat);
    plate.scale.set(rx, ry, 0.18);
    plate.position.set(sx, sy, sz);
    plate.castShadow = true;
    bodyPivot.add(plate);

    // Flared lateral chitin skirt rim
    const belly = new THREE.Mesh(new THREE.BoxGeometry(rx * 1.45, ry * 0.55, 0.16), bellyMat);
    belly.position.set(sx, sy - ry * 0.42, sz);
    bodyPivot.add(belly);

    // Pair of sharp backward-swept dorsal spikes
    ([-1, 1] as const).forEach((side) => {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.17, 6), idx === 0 ? shellMat : bellyMat);
      spine.position.set(side * (rx * 0.42), sy + ry * 0.88, sz - 0.02);
      spine.rotation.set(-0.58, 0, -side * 0.18);
      bodyPivot.add(spine);
    });
  });

  // Tail stinger blade
  const tailBlade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.30, 6), shellDarkMat);
  tailBlade.position.set(0, -0.07, -0.86);
  tailBlade.rotation.x = -Math.PI * 0.46;
  bodyPivot.add(tailBlade);

  // 2. Broad Armored Head Shield + Fiery Angry Eyes + Mandibles & Curved Segmented Antennae
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.06, 0.30);
  bodyPivot.add(headGroup);

  const headShield = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), shellMat);
  headShield.scale.set(1.16, 0.78, 1.02);
  headShield.position.set(0, 0.06, 0.02);
  headShield.castShadow = true;
  headGroup.add(headShield);

  const browRidge = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 5), shellDarkMat);
  browRidge.rotation.x = Math.PI * 0.42;
  browRidge.position.set(0, 0.14, 0.18);
  headGroup.add(browRidge);

  ([-1, 1] as const).forEach((side) => {
    // Flared cheek horns
    const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), shellDarkMat);
    cheek.position.set(side * 0.32, 0.02, 0.04);
    cheek.rotation.z = -side * 1.15;
    cheek.rotation.y = side * 0.25;

    // Dark eye recess + fiery angled eye
    const eyeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.06), socketMat);
    eyeSocket.position.set(side * 0.145, 0.045, 0.27);
    eyeSocket.rotation.set(-0.18, side * 0.28, -side * 0.26);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), side === -1 ? eyeMatL : eyeMatR);
    eye.scale.set(1.28, 0.72, 0.55);
    eye.position.set(side * 0.145, 0.045, 0.295);
    eye.rotation.set(-0.18, side * 0.28, -side * 0.26);

    // Sharp curved outer fang mandibles
    const mandible = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.22, 7), bellyMat);
    mandible.position.set(side * 0.125, -0.10, 0.28);
    mandible.rotation.set(0.55, 0, side * 0.48);

    headGroup.add(cheek, eyeSocket, eye, mandible);
  });

  // 4 jagged inner teeth
  for (let t = 0; t < 4; t++) {
    const tx = -0.06 + t * 0.04;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.055, 5), toothMat);
    tooth.position.set(tx, -0.06, 0.30);
    tooth.rotation.x = Math.PI * 0.88;
    headGroup.add(tooth);
  }

  // Two long curving segmented antennae
  const buildAntenna = (side: -1 | 1): THREE.Group => {
    const antPivot = new THREE.Group();
    antPivot.position.set(side * 0.10, 0.22, 0.14);
    let parent: THREE.Group = antPivot;
    for (let s = 0; s < 5; s++) {
      const seg = new THREE.Group();
      seg.position.set(0, s === 0 ? 0 : 0.14, 0);
      seg.rotation.z = -side * (s < 2 ? 0.14 : 0.34);
      seg.rotation.x = s < 2 ? -0.18 : 0.22;
      const limb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022 - s * 0.003, 0.028 - s * 0.003, 0.15, 7),
        s % 2 === 0 ? shellMat : bellyMat,
      );
      limb.position.y = 0.075;
      seg.add(limb);
      parent.add(seg);
      parent = seg;
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.09, 6), bellyMat);
    tip.position.y = 0.17;
    parent.add(tip);
    headGroup.add(antPivot);
    return antPivot;
  };
  const antennaL = buildAntenna(-1);
  const antennaR = buildAntenna(1);

  // 3. Two Heavy Segmented Toothed Pincer Claws
  const buildClaw = (side: -1 | 1): { armPivot: THREE.Group; jawPivot: THREE.Group } => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.28, -0.04, 0.22);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.26, 8), shellDarkMat);
    upperArm.rotation.z = -side * 1.15;
    upperArm.rotation.y = -side * 0.45;
    upperArm.position.set(side * 0.11, -0.02, 0.09);
    armPivot.add(upperArm);

    const clawHead = new THREE.Group();
    clawHead.position.set(side * 0.22, -0.03, 0.24);
    clawHead.rotation.y = -side * 0.22;
    armPivot.add(clawHead);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), shellMat);
    palm.scale.set(0.95, 0.78, 1.32);
    palm.castShadow = true;
    clawHead.add(palm);

    // Outer fixed pincer blade with jagged inner edge
    const outerPinch = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.30, 7), shellMat);
    outerPinch.position.set(side * 0.05, 0.01, 0.24);
    outerPinch.rotation.set(Math.PI * 0.48, 0, side * 0.32);
    clawHead.add(outerPinch);

    for (let k = 0; k < 3; k++) {
      const serr = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 5), toothMat);
      serr.position.set(side * 0.015, 0.0, 0.16 + k * 0.045);
      serr.rotation.z = side * Math.PI * 0.5;
      clawHead.add(serr);
    }

    // Animated inner snapping pincer jaw
    const jawPivot = new THREE.Group();
    jawPivot.position.set(-side * 0.04, -0.01, 0.13);
    const innerPinch = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24, 7), bellyMat);
    innerPinch.position.set(0, 0, 0.11);
    innerPinch.rotation.set(Math.PI * 0.48, 0, -side * 0.28);
    jawPivot.add(innerPinch);
    clawHead.add(jawPivot);

    bodyPivot.add(armPivot);
    return { armPivot, jawPivot };
  };
  const leftClaw = buildClaw(-1);
  const rightClaw = buildClaw(1);

  // 4. Six Articulated Armored Legs (3 per side)
  const legs: THREE.Group[] = [];
  [-0.02, -0.24, -0.46].forEach((lz, rowIdx) => {
    ([-1, 1] as const).forEach((side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.26, -0.08, lz);
      const legScale = rowIdx === 1 ? 1.06 : 0.96;

      const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.24, 7), shellDarkMat);
      femur.position.set(side * 0.12, -0.02, 0);
      femur.rotation.z = -side * 1.12;

      const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.030, 0.26, 7), shellMat);
      tibia.position.set(side * 0.23, -0.18, 0);
      tibia.rotation.z = side * 0.18;

      const clawTip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 6), bellyMat);
      clawTip.position.set(side * 0.22, -0.34, 0.01);
      clawTip.rotation.x = Math.PI;

      legPivot.add(femur, tibia, clawTip);
      legPivot.scale.setScalar(legScale);
      bodyPivot.add(legPivot);
      legs.push(legPivot);
    });
  });

  // 5. Floating HP Bar above Tettira (visible once engaged / damaged)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 1.32, 0);
  hpBarGroup.visible = false;
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.115),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
  );
  const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
  const hpFillMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.072), hpFillMat);
  hpFillMesh.position.z = 0.008;
  hpBarGroup.add(bgPlane, hpFillMesh);
  root.add(hpBarGroup);

  return {
    root,
    bodyPivot,
    headGroup,
    leftClawPivot: leftClaw.armPivot,
    rightClawPivot: rightClaw.armPivot,
    leftJawPivot: leftClaw.jawPivot,
    rightJawPivot: rightClaw.jawPivot,
    antennaL,
    antennaR,
    legs,
    eyeMats: [eyeMatL, eyeMatR],
    hpBarGroup,
    hpFillMesh,
    hpFillMat,
  };
}

export function createTettiraNestModel(textures: ProceduralTextureSet, seed = 1): THREE.Group {
  const root = new THREE.Group();
  let s = seed * 9973 + 17;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const soilMat = new THREE.MeshStandardMaterial({
    map: textures.dirtRoadDryByLevel?.medium ?? textures.rockSurface,
    bumpMap: textures.sandBump,
    bumpScale: 0.14,
    color: 0x5c3a21,
    roughness: 0.94,
  });
  const darkSoilMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    color: 0x3b2414,
    roughness: 0.96,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    color: 0x6b6761,
    roughness: 0.90,
  });
  const chitinMat = new THREE.MeshStandardMaterial({
    color: 0xd95d24,
    roughness: 0.48,
    metalness: 0.12,
  });
  const chitinDarkMat = new THREE.MeshStandardMaterial({
    color: 0x933012,
    roughness: 0.56,
  });
  const caveVoidMat = new THREE.MeshBasicMaterial({ color: 0x120602 });
  const emberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    emissive: 0xf97316,
    emissiveIntensity: 2.4,
    roughness: 0.3,
  });
  const mossTuftMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9 });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x452715, roughness: 0.92 });

  // 1. Multi-Tiered Rugged Earthen Soil Mound (~4.2m tall, ~4.2m base radius)
  const tiers: [number, number, number, number][] = [
    [3.85, 2.85, 1.35, 0.65],
    [2.72, 1.92, 1.30, 1.75],
    [1.78, 1.15, 1.25, 2.75],
    [1.02, 0.52, 1.05, 3.62],
  ];
  tiers.forEach(([rBot, rTop, h, yPos], idx) => {
    const tier = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 14),
      idx % 2 === 0 ? soilMat : darkSoilMat,
    );
    tier.position.set(0, yPos, idx >= 2 ? -0.18 : 0);
    tier.castShadow = true;
    tier.receiveShadow = true;
    root.add(tier);
  });

  // Lumpy earthen clods around the mound body to break up symmetry
  for (let c = 0; c < 28; c++) {
    const t = c / 28;
    const ang = c * 2.39996 + rand() * 0.4;
    if (Math.abs(Math.sin(ang) - 1) < 0.25 && t < 0.42 && Math.cos(ang) < 0.35) continue;
    const h = 0.4 + t * 3.1;
    const rad = THREE.MathUtils.lerp(3.65, 0.72, t);
    const clod = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.42 + rand() * 0.48, 0),
      c % 3 === 0 ? darkSoilMat : soilMat,
    );
    clod.position.set(Math.sin(ang) * rad, h, Math.cos(ang) * rad - (t > 0.5 ? 0.14 : 0));
    clod.scale.set(1.2, 0.75, 1.1);
    clod.rotation.set(rand(), rand(), rand());
    clod.receiveShadow = true;
    root.add(clod);
  }

  // Packed dirt apron in front of main ground entrance (+Z)
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.95, 0.22, 12), soilMat);
  apron.position.set(0, 0.08, 3.35);
  apron.scale.set(1.15, 1.0, 1.25);
  apron.receiveShadow = true;
  root.add(apron);

  // 2. Main Glowing Ground Burrow Arch (+Z) + Massive Segmented Chitin Pincers Framing Entrance
  const mainTunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.8, 12), caveVoidMat);
  mainTunnel.rotation.x = Math.PI / 2;
  mainTunnel.position.set(0, 0.85, 2.55);
  const mainEmber = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), emberGlowMat);
  mainEmber.scale.set(1.0, 0.75, 0.4);
  mainEmber.position.set(0, 0.72, 1.82);
  root.add(mainTunnel, mainEmber);

  ([-1, 1] as const).forEach((side) => {
    const lowerPincer = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.28, 7), chitinMat);
    lowerPincer.position.set(side * 1.16, 0.62, 3.25);
    lowerPincer.rotation.set(0.18, 0, side * 0.34);
    lowerPincer.castShadow = true;

    const upperPincer = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.05, 7), chitinDarkMat);
    upperPincer.position.set(side * 0.82, 1.48, 3.05);
    upperPincer.rotation.set(0.24, 0, side * 0.86);
    upperPincer.castShadow = true;

    root.add(lowerPincer, upperPincer);
  });

  // Central dorsal armored chitin spine ridge climbing up front of mound
  for (let sp = 0; sp < 4; sp++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62 - sp * 0.08, 0.48, 0.46), chitinMat);
    plate.position.set(0, 1.72 + sp * 0.48, 2.38 - sp * 0.34);
    plate.rotation.x = -0.45;
    plate.castShadow = true;
    root.add(plate);
  }

  // Crown Twin Pincers at the peak
  ([-1, 1] as const).forEach((side) => {
    const peakClaw = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.85, 7), chitinMat);
    peakClaw.position.set(side * 0.42, 4.18, -0.15);
    peakClaw.rotation.set(0.12, 0, side * 0.42);
    root.add(peakClaw);
  });

  // 3. Tiered Secondary Burrow Caves + Glowing Amber Interiors + Protruding Chitin Horns
  const subHoles: [number, number, number, number][] = [
    [-1.75, 1.25, 2.25, 0.56],
    [1.75, 1.20, 2.20, 0.54],
    [-1.35, 2.25, 1.45, 0.48],
    [1.35, 2.30, 1.40, 0.48],
    [-2.45, 1.05, 0.45, 0.52],
    [2.45, 1.05, 0.40, 0.52],
    [0.0, 3.15, 0.95, 0.44],
    [-0.25, 3.85, 0.25, 0.32],
  ];
  subHoles.forEach(([hx, hy, hz, r], idx) => {
    const yaw = Math.atan2(hx, hz);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, 0.85, 9), caveVoidMat);
    hole.rotation.x = Math.PI / 2;
    hole.rotation.z = -yaw;
    hole.position.set(hx, hy, hz);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(r * 0.65, 8, 6), emberGlowMat);
    glow.position.set(hx * 0.88, hy - 0.05, hz * 0.88);
    root.add(hole, glow);

    if (idx % 2 === 0) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 6), idx % 4 === 0 ? chitinMat : chitinDarkMat);
      horn.position.set(hx * 1.08, hy + 0.35, hz * 1.05);
      horn.rotation.set(0.32, yaw, (hx < 0 ? 1 : -1) * 0.52);
      root.add(horn);
    }
  });

  // 4. Ground Rocks, Moss Grass Tufts & Dead Twigs around Base
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2 + rand() * 0.25;
    if (Math.cos(ang) > 0.82 && Math.abs(Math.sin(ang)) < 0.42) continue;
    const rr = 3.55 + rand() * 0.95;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + rand() * 0.26, 0), stoneMat);
    rock.position.set(Math.sin(ang) * rr, 0.12, Math.cos(ang) * rr);
    rock.scale.set(1.2, 0.68, 1.1);
    rock.rotation.set(rand(), rand(), rand());
    root.add(rock);

    if (i % 2 === 0) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 5), mossTuftMat);
      tuft.position.set(Math.sin(ang + 0.14) * (rr - 0.25), 0.16, Math.cos(ang + 0.14) * (rr - 0.25));
      root.add(tuft);
    }
    if (i % 3 === 0) {
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.78, 5), twigMat);
      twig.position.set(Math.sin(ang) * (rr - 1.15), 1.65 + rand() * 1.2, Math.cos(ang) * (rr - 1.15));
      twig.rotation.set((rand() - 0.5) * 0.7, ang, (Math.sin(ang) >= 0 ? -1 : 1) * 0.68);
      root.add(twig);
    }
  }

  return root;
}

export interface ForestTribalVillagerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
}

/**
 * Hostile Whispering Forest tribal villager:
 * dark bark-tanned skin, moss-leaf shoulder cloak, painted wooden mask w/ glowing slits & feathers,
 * and a notched wooden hunting spear in the right hand.
 */
export function createForestTribalVillagerModel(): ForestTribalVillagerRig {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x6b442b, roughness: 0.72 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x2f251b, roughness: 0.88 });
  const leafCloakMat = new THREE.MeshStandardMaterial({ color: 0x264b22, roughness: 0.84 });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.74 });
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.58 });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const woodSpearMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.82 });
  const boneTipMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.45 });

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.82;
  root.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.54, 12), tunicMat);
  torso.position.y = 0.22;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Moss-leaf shoulder mantle & waist loin skirt
  const mantle = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 10, 1, true), leafCloakMat);
  mantle.position.y = 0.40;
  mantle.castShadow = true;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.30, 10), leafCloakMat);
  skirt.position.y = -0.10;
  bodyGroup.add(mantle, skirt);

  // Head + Carved Wooden Tribal Mask + Red War Paint & Crown Feathers
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), skinMat);
  head.castShadow = true;
  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.26, 8), maskMat);
  mask.scale.set(1.05, 1.0, 0.62);
  mask.position.set(0, -0.01, 0.11);
  const paintStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), paintMat);
  paintStripe.position.set(0, 0.05, 0.165);
  headGroup.add(head, mask, paintStripe);

  ([-1, 1] as const).forEach((s) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.022, 0.03), eyeGlowMat);
    eye.position.set(s * 0.052, 0.015, 0.172);
    eye.rotation.z = -s * 0.22;
    headGroup.add(eye);
  });

  for (let f = -2; f <= 2; f++) {
    const feather = new THREE.Mesh(
      new THREE.ConeGeometry(0.028, 0.24, 5),
      f % 2 === 0 ? featherMat : paintMat,
    );
    feather.position.set(f * 0.045, 0.20, 0.04);
    feather.rotation.z = -f * 0.16;
    feather.rotation.x = -0.18;
    headGroup.add(feather);
  }

  // Arms + Right-Hand Tribal Spear
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.20, 0.44, 0);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.46, 8), skinMat);
    mesh.position.y = -0.22;
    mesh.castShadow = true;
    arm.add(mesh);
    bodyGroup.add(arm);
    return arm;
  };
  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  const spear = new THREE.Group();
  spear.position.set(0, -0.42, 0.04);
  spear.rotation.x = Math.PI * 0.44;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 1.65, 7), woodSpearMat);
  shaft.position.y = 0.22;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.24, 5), boneTipMat);
  tip.position.y = 1.12;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.010, 5, 8), featherMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.96;
  spear.add(shaft, tip, collar);
  rightArmPivot.add(spear);

  const buildLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.09, -0.12, 0);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.68, 8), skinMat);
    limb.position.y = -0.34;
    limb.castShadow = true;
    leg.add(limb);
    bodyGroup.add(leg);
    return leg;
  };
  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
  };
}

/**
 * Cozy wooden cabin bed inside the Giant Treehouse for Mile's 3-day recovery.
 */
export function createTreehouseBedModel(textures: ProceduralTextureSet): THREE.Group {
  const bed = new THREE.Group();
  const woodMat = tagHouseMaterial(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      color: 0x6c4223,
      roughness: 0.84,
    }),
    'wood_flat',
    0x6c4223,
    0x784a28,
  );
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
  const quiltMat = new THREE.MeshStandardMaterial({ color: 0x3b7a57, roughness: 0.88 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 2.05), woodMat);
  frame.position.y = 0.26;
  const headBoard = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.78, 0.12), woodMat);
  headBoard.position.set(0, 0.56, -0.98);
  const footBoard = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.48, 0.10), woodMat);
  footBoard.position.set(0, 0.40, 0.98);

  ([-0.52, 0.52] as const).forEach((lx) => {
    ([-0.92, 0.92] as const).forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.11), woodMat);
      leg.position.set(lx, 0.12, lz);
      bed.add(leg);
    });
  });

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 1.88), sheetMat);
  mattress.position.y = 0.44;
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.20, 1.28), quiltMat);
  quilt.position.set(0, 0.46, 0.28);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.36), pillowMat);
  pillow.position.set(0, 0.57, -0.68);
  pillow.rotation.x = 0.12;

  bed.add(frame, headBoard, footBoard, mattress, quilt, pillow);
  return bed;
}







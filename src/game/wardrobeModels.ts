import * as THREE from 'three';
import {
  createAnatomicalForearmMesh,
  createAnatomicalPelvisMesh,
  createAnatomicalShinMesh,
  createAnatomicalThighMesh,
  createAnatomicalTorsoMesh,
  createAnatomicalUpperArmMesh,
  createSweetheartBodiceMesh,
  createSweetheartTrimTube,
  sampleAnatomicalThigh,
  sampleAnatomicalTorso,
} from './humanAnatomy';
import {
  BAG_CATALOG,
  HAT_CATALOG,
  OUTFIT_CATALOG,
  RAINCOAT_CATALOG,
  SHOE_CATALOG,
  SOCK_CATALOG,
  type OutfitSilhouette,
  type WardrobeColorSlot,
  type WardrobeColors,
} from './types';

export interface WardrobeSelectionState {
  outfitId: string;
  hatId: string;
  bagId: string;
  raincoatId: string;
  sockId: string;
  shoeId: string;
}

interface TintedMaterialEntry {
  mat: THREE.MeshStandardMaterial;
  role: 'primary' | 'accent';
  defaultHex: number;
  maxWetShade?: number;
}

export interface ValatineWardrobeRig {
  update: (
    selection: WardrobeSelectionState,
    colors: WardrobeColors,
    wetness: number,
    batEquippedInHand?: boolean,
    jacketSlungOnBack?: boolean,
  ) => void;
  animateSkirts: (
    leftHipX: number,
    rightHipX: number,
    isSitting: boolean,
    dt: number,
  ) => void;
}

export interface ValatineWardrobeAnchors {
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
  skinMat: THREE.MeshStandardMaterial;
  tunicMat: THREE.MeshStandardMaterial;
  cloakMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
  classicHoodieMeshes: THREE.Object3D[];
  classicJeansMeshes: THREE.Object3D[];
  classicArmSleeveMeshes: THREE.Object3D[];
  classicShoeMeshes: THREE.Object3D[];
  hairChainObjects: THREE.Object3D[];
}

// ---------- Cached Procedural Wardrobe Canvas Textures ----------

const plaidTexCache = new Map<string, THREE.CanvasTexture>();
function getTartanPlaidTexture(baseHex: string, stripeA: string, stripeB: string): THREE.CanvasTexture {
  const key = `${baseHex}_${stripeA}_${stripeB}`;
  const hit = plaidTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.globalAlpha = 0.42;
  ctx.fillStyle = stripeA;
  [12, 52, 92].forEach((p) => {
    ctx.fillRect(p, 0, 14, size);
    ctx.fillRect(0, p, size, 14);
  });

  ctx.globalAlpha = 0.72;
  ctx.fillStyle = stripeB;
  [34, 74, 114].forEach((p) => {
    ctx.fillRect(p, 0, 4, size);
    ctx.fillRect(0, p, size, 4);
  });

  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#ffffff';
  [18, 58, 98].forEach((p) => {
    ctx.fillRect(p, 0, 2, size);
    ctx.fillRect(0, p, size, 2);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  plaidTexCache.set(key, tex);
  return tex;
}

const knitTexCache = new Map<string, THREE.CanvasTexture>();
function getCableKnitTexture(baseHex = '#f7eedd', ridgeHex = '#e6d7be'): THREE.CanvasTexture {
  const key = `${baseHex}_${ridgeHex}`;
  const hit = knitTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = ridgeHex;
  ctx.lineWidth = 3;
  for (let x = 8; x < size; x += 22) {
    for (let y = 0; y < size; y += 14) {
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y + 7);
      ctx.lineTo(x - 5, y + 14);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  knitTexCache.set(key, tex);
  return tex;
}

let cachedStripeTex: THREE.CanvasTexture | null = null;
function getPinkStripeSockTexture(): THREE.CanvasTexture {
  if (cachedStripeTex) return cachedStripeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f9b4cf' : '#fff7fb';
    ctx.fillRect(0, i * 16, 64, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStripeTex = tex;
  return tex;
}

let cachedStrawTex: THREE.CanvasTexture | null = null;
function getStrawWeaveTexture(): THREE.CanvasTexture {
  if (cachedStrawTex) return cachedStrawTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e6b972';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#cfa056';
  for (let y = 0; y < 64; y += 6) {
    ctx.fillRect(0, y, 64, 2);
  }
  ctx.fillStyle = '#f2cc8c';
  for (let x = 0; x < 64; x += 8) {
    for (let y = 0; y < 64; y += 12) {
      ctx.fillRect((x + (y / 6) * 3) % 64, y + 2, 4, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStrawTex = tex;
  return tex;
}

// ---------- Compact Sculpting & Geometry Primitives ----------

function makeRoundedBox(
  w: number,
  h: number,
  d: number,
  r: number,
  mat: THREE.Material,
  segs = 2,
): THREE.Mesh {
  const rr = Math.min(r, w * 0.44, h * 0.44, d * 0.44);
  const hw = Math.max(0.002, w * 0.5 - rr);
  const hh = Math.max(0.002, h * 0.5 - rr);
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh - rr);
  s.lineTo(hw, -hh - rr);
  s.quadraticCurveTo(hw + rr, -hh - rr, hw + rr, -hh);
  s.lineTo(hw + rr, hh);
  s.quadraticCurveTo(hw + rr, hh + rr, hw, hh + rr);
  s.lineTo(-hw, hh + rr);
  s.quadraticCurveTo(-hw - rr, hh + rr, -hw - rr, hh);
  s.lineTo(-hw - rr, -hh);
  s.quadraticCurveTo(-hw - rr, -hh - rr, -hw, -hh - rr);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.002, d - rr * 1.3),
    bevelEnabled: true,
    bevelThickness: rr * 0.65,
    bevelSize: rr * 0.6,
    bevelSegments: segs,
  });
  geo.center();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function makeBow(mat: THREE.Material, scale = 1.0, jewelMat?: THREE.Material): THREE.Group {
  const bow = new THREE.Group();
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), jewelMat ?? mat);
  knot.scale.set(1.1, 0.9, 0.8);
  bow.add(knot);
  ([-1, 1] as const).forEach((side) => {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mat);
    loop.scale.set(1.38, 0.84, 0.45);
    loop.position.set(side * 0.044, 0.006, 0);
    loop.rotation.z = side * 0.24;

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.072, 6), mat);
    tail.scale.set(1.1, 1.0, 0.38);
    tail.position.set(side * 0.028, -0.042, 0.004);
    tail.rotation.z = side * -0.25;
    bow.add(loop, tail);
  });
  bow.scale.setScalar(scale);
  return bow;
}

function makeStarMesh(radius: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? radius : radius * 0.44;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: depth * 0.25,
    bevelSegments: 2,
  });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

function makeHeartMesh(size: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, -size * 0.85);
  s.bezierCurveTo(size * 0.9, -size * 0.2, size * 0.9, size * 0.65, 0, size * 0.22);
  s.bezierCurveTo(-size * 0.9, size * 0.65, -size * 0.9, -size * 0.2, 0, -size * 0.85);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: size * 0.35,
    bevelEnabled: true,
    bevelThickness: size * 0.14,
    bevelSize: size * 0.12,
    bevelSegments: 2,
  });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

function makeFlowerMesh(petalRadius: number, petalMat: THREE.Material, centerMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.SphereGeometry(petalRadius, 8, 6), petalMat);
    p.scale.set(0.85, 1.2, 0.38);
    p.position.set(Math.cos(a) * petalRadius * 1.15, Math.sin(a) * petalRadius * 1.15, 0);
    p.rotation.z = a;
    g.add(p);
  }
  const c = new THREE.Mesh(new THREE.SphereGeometry(petalRadius * 0.72, 8, 6), centerMat);
  c.position.z = petalRadius * 0.35;
  g.add(c);
  return g;
}

function makePlushCharm(
  kind: 'bunny' | 'bear' | 'kitty' | 'paw',
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  blushMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'paw') {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), bodyMat);
    pad.scale.set(1.15, 0.95, 0.55);
    g.add(pad);
    const bigBean = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), blushMat);
    bigBean.scale.set(1.2, 0.9, 0.6);
    bigBean.position.set(0, -0.005, 0.012);
    g.add(bigBean);
    [-0.014, 0, 0.014].forEach((tx, idx) => {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), blushMat);
      toe.position.set(tx, 0.014 + (idx === 1 ? 0.004 : 0), 0.012);
      g.add(toe);
    });
    return g;
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), bodyMat);
  head.scale.set(1.06, 0.94, 0.88);
  head.position.y = 0.026;
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), bodyMat);
  torso.scale.set(0.92, 1.08, 0.82);
  g.add(head, torso);

  ([-1, 1] as const).forEach((s) => {
    if (kind === 'bunny') {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.022, 4, 8), bodyMat);
      ear.position.set(s * 0.011, 0.056, 0);
      ear.rotation.z = -s * 0.14;
      g.add(ear);
    } else if (kind === 'bear') {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), bodyMat);
      ear.position.set(s * 0.018, 0.044, 0);
      g.add(ear);
    } else {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.018, 5), bodyMat);
      ear.position.set(s * 0.016, 0.045, 0);
      ear.rotation.z = -s * 0.25;
      g.add(ear);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 4), darkMat);
    eye.position.set(s * 0.008, 0.028, 0.021);
    const arm = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), bodyMat);
    arm.position.set(s * 0.018, 0.004, 0.005);
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), bodyMat);
    leg.position.set(s * 0.010, -0.020, 0.006);
    g.add(eye, arm, leg);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 4), blushMat);
  nose.position.set(0, 0.023, 0.022);
  g.add(nose);
  return g;
}

function makeLatheContour(
  profile: [number, number][],
  mat: THREE.Material,
  radialSegments = 20,
  scaleX = 1.0,
  scaleZ = 1.0,
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  if (scaleX !== 1.0 || scaleZ !== 1.0) geo.scale(scaleX, 1.0, scaleZ);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function createPleatedSkirtGroup(
  waistRadius: number,
  hemRadius: number,
  height: number,
  mat: THREE.Material,
  trimMat?: THREE.Material,
  pleatCount = 16,
): THREE.Group {
  const g = new THREE.Group();
  // Smooth inner core so zero light leaks between pleats
  const inner = makeLatheContour(
    [
      [hemRadius * 0.90, -height],
      [waistRadius * 1.02, 0.0],
    ],
    mat,
    22,
    1.10,
    0.88,
  );
  g.add(inner);

  // Overlapping pleated panels
  const panelW = (2 * Math.PI * hemRadius) / pleatCount + 0.018;
  for (let i = 0; i < pleatCount; i++) {
    const theta = (i / pleatCount) * Math.PI * 2;
    const pleatGeo = new THREE.CylinderGeometry(
      panelW * 0.34,
      panelW * 0.52,
      height + 0.01,
      4,
    );
    const pMesh = new THREE.Mesh(pleatGeo, mat);
    const midR = (waistRadius + hemRadius) * 0.5;
    pMesh.position.set(
      Math.sin(theta) * midR * 1.10,
      -height * 0.5,
      Math.cos(theta) * midR * 0.88,
    );
    pMesh.rotation.order = 'YXZ';
    pMesh.rotation.y = theta;
    pMesh.rotation.x = -Math.atan2(hemRadius - waistRadius, height) * 0.92;
    pMesh.scale.set(1.0, 1.0, 0.34);
    pMesh.castShadow = true;
    pMesh.receiveShadow = true;
    g.add(pMesh);
  }

  if (trimMat) {
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(hemRadius * 0.98, 0.008, 6, 24), trimMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.scale.set(1.10, 0.88, 1);
    hemTrim.position.y = -height + 0.012;
    g.add(hemTrim);
  }
  return g;
}

function createRuffledSkirtGroup(
  waistRadius: number,
  hemRadius: number,
  height: number,
  primaryMat: THREE.Material,
  ruffleMat: THREE.Material,
  tiers = 2,
): THREE.Group {
  const g = new THREE.Group();
  const baseSkirt = makeLatheContour(
    [
      [hemRadius, -height],
      [THREE.MathUtils.lerp(waistRadius, hemRadius, 0.52), -height * 0.45],
      [waistRadius, 0.0],
    ],
    primaryMat,
    24,
    1.10,
    0.88,
  );
  g.add(baseSkirt);

  for (let t = 0; t < tiers; t++) {
    const frac = (t + 1) / tiers;
    const tierY = -height * frac;
    const tierR = THREE.MathUtils.lerp(waistRadius, hemRadius, frac) + 0.018;
    const flutes = 16 + t * 4;
    for (let f = 0; f < flutes; f++) {
      const a = (f / flutes) * Math.PI * 2;
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.036 + t * 0.006, 8, 6),
        t === tiers - 1 ? ruffleMat : primaryMat,
      );
      puff.scale.set(1.05, 0.85, 0.72);
      puff.position.set(
        Math.sin(a) * tierR * 1.08,
        tierY + 0.018,
        Math.cos(a) * tierR * 0.86,
      );
      g.add(puff);
    }
  }
  return g;
}

// Smooth flared undulating pleated mini/A-line skirt with crisp piped trim & delicate ruffled underskirt (no bulky spheres)
function createScallopedRuffleSkirt(
  waistRadius: number,
  hemRadius: number,
  height: number,
  primaryMat: THREE.Material,
  accentMat: THREE.Material,
  underMat: THREE.Material,
  flutes = 14,
): THREE.Group {
  const g = new THREE.Group();
  const buildWaveLayer = (
    rTop: number,
    rBot: number,
    h: number,
    waveAmp: number,
    scallopAmp: number,
    mat: THREE.Material,
    yStart = 0,
    phase = 0,
  ): THREE.Mesh => {
    const uSegs = flutes * 4;
    const vSegs = 12;
    const stride = uSegs + 1;
    const positions = new Float32Array((vSegs + 1) * stride * 3);
    const uvs = new Float32Array((vSegs + 1) * stride * 2);
    for (let c = 0; c <= uSegs; c++) {
      const u = c / uSegs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const wave = Math.sin(theta * flutes + phase);
      const scallop = Math.cos(theta * flutes + phase);
      for (let r = 0; r <= vSegs; r++) {
        const t = r / vSegs;
        const flareT = Math.pow(t, 0.88);
        const rad = THREE.MathUtils.lerp(rTop, rBot, flareT) + wave * waveAmp * Math.pow(t, 1.35);
        const y = yStart - t * h + scallop * scallopAmp * Math.pow(t, 1.8);
        const idx = r * stride + c;
        positions[idx * 3] = sinT * rad * 1.07;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = cosT * rad * 0.90;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = 1 - t;
      }
    }
    const indices: number[] = [];
    for (let r = 0; r < vSegs; r++) {
      for (let c = 0; c < uSegs; c++) {
        const a = r * stride + c;
        const b = a + 1;
        const d = (r + 1) * stride + c;
        const e = d + 1;
        indices.push(a, d, e, a, e, b);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    for (let r = 0; r <= vSegs; r++) {
      const i0 = r * stride;
      const i1 = r * stride + uSegs;
      const nx = norm.getX(i0) + norm.getX(i1);
      const ny = norm.getY(i0) + norm.getY(i1);
      const nz = norm.getZ(i0) + norm.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i0, nx / len, ny / len, nz / len);
      norm.setXYZ(i1, nx / len, ny / len, nz / len);
    }
    norm.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Peeking scalloped violet underskirt petticoat edge
  g.add(buildWaveLayer(waistRadius * 0.96, hemRadius * 0.99, height + 0.015, 0.011, 0.0055, underMat, -0.004, Math.PI / flutes));
  // Crisp fluted upper Gothic mini overskirt
  g.add(buildWaveLayer(waistRadius, hemRadius, height, 0.012, 0.006, primaryMat, 0, 0));
  // Delicate thin undulating accent piping tracing right along the overskirt hem
  g.add(buildWaveLayer(hemRadius * 0.968, hemRadius * 1.008, 0.010, 0.0122, 0.006, accentMat, -height + 0.009, 0));
  return g;
}

// ---------- Main Valatine 3D Wardrobe Builder ----------

export function buildValatineWardrobe(anchors: ValatineWardrobeAnchors): ValatineWardrobeRig {
  const slotMaterials: Record<WardrobeColorSlot, TintedMaterialEntry[]> = {
    outfit: [],
    hat: [],
    bag: [],
    raincoat: [],
    socks: [],
    shoes: [],
  };

  const regMat = (
    slot: WardrobeColorSlot,
    defaultHex: number,
    opts?: {
      role?: 'primary' | 'accent';
      roughness?: number;
      metalness?: number;
      map?: THREE.Texture | null;
      transparent?: boolean;
      opacity?: number;
      side?: THREE.Side;
      clearcoat?: number;
      maxWetShade?: number;
    },
  ): THREE.MeshStandardMaterial => {
    const mat =
      opts?.clearcoat !== undefined
        ? new THREE.MeshPhysicalMaterial({
            color: defaultHex,
            roughness: opts.roughness ?? 0.35,
            metalness: opts.metalness ?? 0.02,
            map: opts.map ?? null,
            transparent: opts.transparent ?? false,
            opacity: opts.opacity ?? 1.0,
            side: opts.side ?? THREE.FrontSide,
            clearcoat: opts.clearcoat,
            clearcoatRoughness: 0.14,
          })
        : new THREE.MeshStandardMaterial({
            color: defaultHex,
            roughness: opts?.roughness ?? 0.65,
            metalness: opts?.metalness ?? 0.02,
            map: opts?.map ?? null,
            transparent: opts?.transparent ?? false,
            opacity: opts?.opacity ?? 1.0,
            side: opts?.side ?? THREE.FrontSide,
          });
    slotMaterials[slot].push({
      mat,
      role: opts?.role ?? 'primary',
      defaultHex,
      maxWetShade: opts?.maxWetShade,
    });
    return mat;
  };

  // Fixed neutral hardware / detail materials
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0c25c, roughness: 0.25, metalness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.22, metalness: 0.88 });
  const darkDetailMat = new THREE.MeshStandardMaterial({ color: 0x241d24, roughness: 0.55 });
  const whiteClothMat = new THREE.MeshStandardMaterial({ color: 0xfffafc, roughness: 0.62 });
  const pinkBlushMat = new THREE.MeshStandardMaterial({ color: 0xf7a4c4, roughness: 0.55 });
  const woodBrownMat = new THREE.MeshStandardMaterial({ color: 0x6f4a37, roughness: 0.78 });
  const sheerWingMat = new THREE.MeshPhysicalMaterial({
    color: 0xfefce8,
    transparent: true,
    opacity: 0.56,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });

  // ------------------------------------------------------------------
  // 1. SEAMLESS ORGANIC SCULPTED FEMALE ANATOMY (torso/neck/bust/waist/belly, pelvis/glutes, thighs/knees, calves, arms)
  // ------------------------------------------------------------------
  const bareSkinMeshes: THREE.Object3D[] = [];
  const bareArmMeshes: THREE.Object3D[] = [];
  const fullBareTorsoMeshes: THREE.Object3D[] = [];
  const barePelvisMidriffMeshes: THREE.Object3D[] = [];
  const coveredPelvisMeshes: THREE.Object3D[] = [];

  // Midriff pelvis used only for two-piece beach halter (trimmed cleanly so waist bend never creates a ridge)
  const barePelvis = createAnatomicalPelvisMesh(anchors.skinMat, -0.102, 0.068, 0, 36, 18);
  anchors.pelvisGroup.add(barePelvis);
  barePelvisMidriffMeshes.push(barePelvis);

  // Lower-trimmed pelvis strictly beneath skirt waistbands so bending torso never reveals belly skin through opaque corsets/tops
  const coveredPelvis = createAnatomicalPelvisMesh(anchors.skinMat, -0.102, 0.042, -0.002, 32, 14);
  anchors.pelvisGroup.add(coveredPelvis);
  coveredPelvisMeshes.push(coveredPelvis);

  // Tightly fitted dark modest undergarment safely above the shortened Gothic skirt hem
  const safetyBrief = createAnatomicalPelvisMesh(darkDetailMat, -0.094, 0.020, 0.002, 30, 14);
  anchors.pelvisGroup.add(safetyBrief);
  bareSkinMeshes.push(safetyBrief);

  // Full organic bare torso shown exclusively when waist/belly are exposed (beach halter)
  const bareTorso = createAnatomicalTorsoMesh(
    anchors.skinMat,
    -0.305,
    0.476,
    { isGarment: false },
    40,
    34,
  );
  anchors.bodyGroup.add(bareTorso);
  fullBareTorsoMeshes.push(bareTorso);

  // Upper décolletage, collarbones, shoulders & neck shown for sweetheart-neckline dresses (zero hidden belly beneath corsets)
  const upperChestSkin = createAnatomicalTorsoMesh(
    anchors.skinMat,
    0.138,
    0.476,
    { isGarment: false },
    36,
    20,
  );
  anchors.bodyGroup.add(upperChestSkin);

  // Dedicated neck-only slice shown under high-neck tops (academy, hoodie, sweater) and raincoats
  const raincoatNeck = createAnatomicalTorsoMesh(
    anchors.skinMat,
    0.292,
    0.476,
    { isGarment: false },
    28,
    12,
  );
  raincoatNeck.visible = false;
  anchors.bodyGroup.add(raincoatNeck);

  // Seamless anatomical bare arms (teardrop deltoid nesting smoothly into shoulder shelf -> bicep/tricep -> smooth elbow -> tapered forearm)
  (
    [
      [-1, anchors.leftArmPivot, anchors.leftForearmPivot],
      [1, anchors.rightArmPivot, anchors.rightForearmPivot],
    ] as const
  ).forEach(([side, armPivot, forearmPivot]) => {
    const upSkin = createAnatomicalUpperArmMesh(anchors.skinMat, side);
    const lowSkin = createAnatomicalForearmMesh(anchors.skinMat, side);
    armPivot.add(upSkin);
    forearmPivot.add(lowSkin);
    bareArmMeshes.push(upSkin, lowSkin);
  });

  // Seamless anatomical bare legs (thigh/quad/hamstring/kneecap + asymmetric sculpted calf/baldır/Achilles/ankle)
  (
    [
      [-1, anchors.leftLegPivot, anchors.leftKneePivot],
      [1, anchors.rightLegPivot, anchors.rightKneePivot],
    ] as const
  ).forEach(([side, hipPivot, kneePivot]) => {
    const thigh = createAnatomicalThighMesh(anchors.skinMat, side);
    const shin = createAnatomicalShinMesh(anchors.skinMat, side);
    hipPivot.add(thigh);
    kneePivot.add(shin);
    bareSkinMeshes.push(thigh, shin);
  });

  // Helper for creating a contoured waist belt ribbon following sampleAnatomicalTorso smoothly
  const makeTorsoRingTube = (
    y: number,
    ease: number,
    tubeRadius: number,
    mat: THREE.Material,
    segments = 36,
  ): THREE.Mesh => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const theta = (i / segments - 0.5) * Math.PI * 2;
      const p = new THREE.Vector3();
      sampleAnatomicalTorso(y, theta, p, { ease, isGarment: true });
      pts.push(p);
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), segments * 2, tubeRadius, 8, true);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  };

  // Helper for creating a smooth curved front corset gusset & diagonal criss-cross lacing flush on the bust/waist curve
  const makeCurvedCorsetLacing = (
    gussetMat: THREE.Material,
    laceMat: THREE.Material,
    eyeletMat: THREE.Material,
  ): THREE.Group => {
    const g = new THREE.Group();
    const yMin = -0.175;
    const yMax = 0.172;
    const rows = 14;
    const cols = 10;
    const positions = new Float32Array((rows + 1) * (cols + 1) * 3);
    const indices: number[] = [];
    const tmp = new THREE.Vector3();

    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const y = yMin + (yMax - yMin) * v;
      // Tasteful hourglass taper narrower at the natural waist, gently wider over bust & lower hem
      const halfTheta = THREE.MathUtils.lerp(0.20, 0.28, Math.pow(Math.abs(v - 0.55) * 2, 1.25));
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const theta = (u - 0.5) * 2 * halfTheta;
        sampleAnatomicalTorso(y, theta, tmp, { ease: 0.0118, isGarment: true, bustLift: 1.02 });
        const idx = r * (cols + 1) + c;
        positions[idx * 3] = tmp.x;
        positions[idx * 3 + 1] = tmp.y;
        positions[idx * 3 + 2] = tmp.z;
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        const b = a + 1;
        const d = (r + 1) * (cols + 1) + c;
        const e = d + 1;
        indices.push(a, b, e, a, e, d);
      }
    }
    const panelGeo = new THREE.BufferGeometry();
    panelGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    panelGeo.setIndex(indices);
    panelGeo.computeVertexNormals();
    const panel = new THREE.Mesh(panelGeo, gussetMat);
    panel.castShadow = false;
    panel.receiveShadow = true;
    g.add(panel);

    const laceLevels = 6;
    const eyeletGeo = new THREE.SphereGeometry(0.0028, 6, 5);
    const getEdgePt = (v: number, side: -1 | 1, ease: number): THREE.Vector3 => {
      const y = yMin + 0.015 + (yMax - yMin - 0.030) * v;
      const halfTheta = THREE.MathUtils.lerp(0.19, 0.27, Math.pow(Math.abs(v - 0.55) * 2, 1.25));
      const p = new THREE.Vector3();
      sampleAnatomicalTorso(y, side * halfTheta, p, { ease, isGarment: true, bustLift: 1.02 });
      return p;
    };
    for (let i = 0; i <= laceLevels; i++) {
      const v = i / laceLevels;
      ([-1, 1] as const).forEach((s) => {
        const eye = new THREE.Mesh(eyeletGeo, eyeletMat);
        eye.position.copy(getEdgePt(v, s, 0.0132));
        g.add(eye);
      });
      if (i < laceLevels) {
        const vNext = (i + 1) / laceLevels;
        const vMid = (v + vNext) * 0.5;
        const pMid = new THREE.Vector3();
        sampleAnatomicalTorso(yMin + 0.015 + (yMax - yMin - 0.030) * vMid, 0, pMid, {
          ease: 0.0146,
          isGarment: true,
          bustLift: 1.02,
        });
        ([-1, 1] as const).forEach((s) => {
          const curve = new THREE.CatmullRomCurve3([
            getEdgePt(v, s, 0.0136),
            pMid.clone(),
            getEdgePt(vNext, (s === -1 ? 1 : -1), 0.0136),
          ]);
          g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0022, 6, false), laceMat));
        });
      }
    }
    return g;
  };

  // ------------------------------------------------------------------
  // 2. SIX DISTINCT 3D OUTFIT SILHOUETTES (Princess, HoodieSkirt, Academy, Gothic, Beach, SweaterPlaid)
  // ------------------------------------------------------------------
  interface DynamicSkirtMeshData {
    geo: THREE.BufferGeometry;
    restInSkirt: Float32Array;
    fromSkirt: THREE.Matrix4;
  }
  interface DynamicSkirtEntry {
    root: THREE.Object3D;
    height: number;
    waistY: number;
    meshes: DynamicSkirtMeshData[];
    lastL: number;
    lastR: number;
    lastSit: number;
    dirtyNormals: boolean;
  }
  const dynamicSkirts: DynamicSkirtEntry[] = [];
  const seenSkirtGeos = new Set<THREE.BufferGeometry>();
  const _skInvRoot = new THREE.Matrix4();
  const _skToSkirt = new THREE.Matrix4();
  const _skPt = new THREE.Vector3();

  // Captures rest vertices in skirtG space so real-time lap drape & walking billow keep the waistline 100% locked
  const registerDynamicSkirt = (root: THREE.Object3D, height: number, waistY: number): void => {
    root.updateMatrixWorld(true);
    _skInvRoot.copy(root.matrixWorld).invert();
    const meshes: DynamicSkirtMeshData[] = [];
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      if (seenSkirtGeos.has(obj.geometry)) {
        obj.geometry = obj.geometry.clone();
      }
      seenSkirtGeos.add(obj.geometry);
      const pos = obj.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos) return;
      _skToSkirt.multiplyMatrices(_skInvRoot, obj.matrixWorld);
      const fromSkirt = _skToSkirt.clone().invert();
      const rest = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        _skPt.fromBufferAttribute(pos, i).applyMatrix4(_skToSkirt);
        rest[i * 3] = _skPt.x;
        rest[i * 3 + 1] = _skPt.y;
        rest[i * 3 + 2] = _skPt.z;
      }
      meshes.push({ geo: obj.geometry, restInSkirt: rest, fromSkirt });
    });
    dynamicSkirts.push({
      root,
      height: Math.max(0.10, height),
      waistY,
      meshes,
      lastL: 99,
      lastR: 99,
      lastSit: 99,
      dirtyNormals: false,
    });
  };

  let smoothSkirtL = 0;
  let smoothSkirtR = 0;
  let smoothSkirtSit = 0;
  const applyDynamicSkirtDeform = (entry: DynamicSkirtEntry, leftHipX: number, rightHipX: number, sitT: number) => {
    const { height, waistY, meshes } = entry;
    const strideMix = 1 - sitT;
    const maxFwd = Math.max(0, -leftHipX, -rightHipX);
    const maxBack = Math.max(0, leftHipX, rightHipX);
    const lapLen = 0.178;
    const minSeatY = -0.042;

    for (let m = 0; m < meshes.length; m++) {
      const md = meshes[m];
      const pos = md.geo.attributes.position as THREE.BufferAttribute;
      const rest = md.restInSkirt;
      const fromSkirt = md.fromSkirt;
      const count = pos.count;
      for (let i = 0; i < count; i++) {
        const rx = rest[i * 3];
        const ry = rest[i * 3 + 1];
        const rz = rest[i * 3 + 2];
        const drop = waistY - ry;
        if (drop <= 0.002) {
          _skPt.set(rx, ry, rz).applyMatrix4(fromSkirt);
          pos.setXYZ(i, _skPt.x, _skPt.y, _skPt.z);
          continue;
        }
        const t = THREE.MathUtils.clamp(drop / height, 0, 1.15);
        const horiz = Math.hypot(rx, rz) || 1;
        const nx = rx / horiz;
        const nz = rz / horiz;

        let x = rx;
        let y = ry;
        let z = rz;

        // 1. Seated lap drape: front sweeps gracefully over thighs (and waterfalls cleanly ahead of shins if long),
        //    while sides & back settle cleanly on top of the bench surface without piercing downward through wood
        if (sitT > 0.001) {
          const frontW = Math.pow(Math.max(0, nz), 0.92);
          const backW = Math.max(0, -nz);
          const sideW = 1 - frontW;

          const arc = drop;
          let lapY: number;
          let lapZ: number;
          if (arc <= lapLen) {
            const lf = arc / lapLen;
            lapY = waistY + 0.012 - lf * 0.018;
            lapZ = Math.max(rz + lf * 0.04, 0.108 + lf * 0.148);
          } else {
            const extra = arc - lapLen;
            lapY = waistY - 0.006 - extra * 0.92;
            lapZ = Math.max(rz + 0.05, 0.256 + Math.min(extra * 0.24, 0.036));
          }

          const sideY = Math.max(ry, minSeatY + backW * 0.014);
          const targetY = lapY * frontW + sideY * sideW;
          const targetZ = lapZ * frontW + (rz - backW * t * 0.054) * sideW;
          const targetX = rx + nx * t * (0.044 + frontW * 0.014);

          x = THREE.MathUtils.lerp(x, targetX, sitT);
          y = THREE.MathUtils.lerp(y, targetY, sitT);
          z = THREE.MathUtils.lerp(z, targetZ, sitT);
        }

        // 2. Per-leg walking & sprinting fabric billow so thighs, knees & heels never pass through skirt wall
        if (strideMix > 0.001 && (maxFwd > 0.015 || maxBack > 0.015)) {
          const rightBlend = THREE.MathUtils.smoothstep(rx, -0.068, 0.068);
          const localHip = THREE.MathUtils.lerp(leftHipX, rightHipX, rightBlend);
          const legFwd = Math.max(Math.max(0, -localHip), maxFwd * 0.42);
          const legBack = Math.max(Math.max(0, localHip), maxBack * 0.42);
          const tPow = Math.pow(t, 0.80);
          const tLift = Math.pow(t, 1.08);
          const frontPush = Math.max(0, nz) * legFwd * strideMix;
          const backPush = Math.max(0, -nz) * legBack * strideMix;

          z += tPow * frontPush * (0.14 + height * 0.46);
          z -= tPow * backPush * (0.15 + height * 0.46);
          y += tLift * (frontPush + backPush) * (0.038 + height * 0.15);
          x += nx * tPow * Math.max(legFwd, legBack) * strideMix * 0.038;
        }

        _skPt.set(x, y, z).applyMatrix4(fromSkirt);
        pos.setXYZ(i, _skPt.x, _skPt.y, _skPt.z);
      }
      pos.needsUpdate = true;
      md.geo.computeVertexNormals();
    }
  };

  interface OutfitVisualBundle {
    silhouette: Exclude<OutfitSilhouette, 'classic'>;
    parts: THREE.Object3D[];
    mats: { mat: THREE.MeshStandardMaterial; role: 'primary' | 'accent'; defaultHex: number }[];
    bareArms: boolean;
  }

  const outfitBundles: OutfitVisualBundle[] = [];

  // Helper to attach outfit visual groups cleanly to any bone pivot
  const createBundle = (
    silhouette: Exclude<OutfitSilhouette, 'classic'>,
    bareArms: boolean,
    preFitted = false,
  ) => {
    const parts: THREE.Object3D[] = [];
    const mats: { mat: THREE.MeshStandardMaterial; role: 'primary' | 'accent'; defaultHex: number }[] = [];
    const addPart = (parent: THREE.Object3D, child: THREE.Object3D) => {
      if (!preFitted) {
        if (parent === anchors.bodyGroup) {
          child.scale.set(0.90, 0.99, 0.96);
        } else if (parent === anchors.pelvisGroup) {
          child.scale.set(0.96, 0.99, 1.06);
        } else if (
          parent === anchors.leftArmPivot ||
          parent === anchors.rightArmPivot ||
          parent === anchors.leftForearmPivot ||
          parent === anchors.rightForearmPivot
        ) {
          child.scale.set(0.84, 1.0, 0.84);
        }
      }
      parent.add(child);
      parts.push(child);
      return child;
    };
    const makeMat = (
      hex: number,
      role: 'primary' | 'accent',
      opts?: { roughness?: number; map?: THREE.Texture; transparent?: boolean; opacity?: number; side?: THREE.Side },
    ) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: opts?.roughness ?? 0.62,
        metalness: 0.03,
        map: opts?.map ?? null,
        transparent: opts?.transparent ?? false,
        opacity: opts?.opacity ?? 1.0,
        side: opts?.side ?? THREE.FrontSide,
      });
      mats.push({ mat: m, role, defaultHex: hex });
      return m;
    };
    outfitBundles.push({ silhouette, parts, mats, bareArms });
    return { addPart, makeMat };
  };

  // OUTFIT A: Princess Dress (Fırfırlı Prenses Elbisesi)
  {
    const { addPart, makeMat } = createBundle('princess', true, true);
    const prim = makeMat(0xfff7fb, 'primary', { roughness: 0.56, side: THREE.DoubleSide });
    const acc = makeMat(0xf9a8d4, 'accent', { roughness: 0.52, side: THREE.DoubleSide });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());
    const bodice = createSweetheartBodiceMesh(prim, -0.258, 0.204, 0.242, 0.212, 0.011);
    const neckRuffle = createSweetheartTrimTube(acc, 0.204, 0.242, 0.212, 0.0132, 0.0078);
    const chestBow = makeBow(acc, 0.56, prim);
    chestBow.position.set(0, 0.196, 0.114);

    // Contoured waist sash + dainty back princess bow
    const sash = makeTorsoRingTube(-0.220, 0.014, 0.012, acc);
    const backBow = makeBow(acc, 1.18, prim);
    backBow.position.set(0, -0.215, -0.126);
    backBow.rotation.y = Math.PI;
    bodyG.add(bodice, neckRuffle, chestBow, sash, backBow);

    // Soft puff shoulder sleeves + tailored flared forearm bell sleeves
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), prim);
      puff.scale.set(1.02, 1.12, 0.96);
      puff.position.set(side * 0.003, -0.022, 0);
      const puffBand = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0055, 8, 18), acc);
      puffBand.rotation.x = Math.PI / 2;
      puffBand.position.set(side * 0.002, -0.078, 0);
      const elBow = makeBow(acc, 0.36);
      elBow.position.set(side * 0.041, -0.078, 0.012);
      elBow.rotation.y = side * 0.55;
      armG.add(puff, puffBand, elBow);

      const foreG = addPart(forearmPivot, new THREE.Group());
      const bell = makeLatheContour(
        [
          [0.056, -0.156],
          [0.043, -0.078],
          [0.036, 0.002],
        ],
        prim,
        18,
      );
      const cuffRuf = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.0065, 8, 18), acc);
      cuffRuf.rotation.x = Math.PI / 2;
      cuffRuf.position.y = -0.154;
      foreG.add(bell, cuffRuf);
    });

    // Double-tiered ruffled skirt on pelvisGroup enclosing sculpted hips & glutes cleanly
    const skirtG = addPart(anchors.pelvisGroup, new THREE.Group());
    const skirt = createRuffledSkirtGroup(0.130, 0.278, 0.305, prim, acc, 2);
    skirt.scale.set(1.02, 1.0, 1.13);
    skirt.position.set(0, 0.058, -0.008);
    skirtG.add(skirt);
    registerDynamicSkirt(skirtG, 0.305, 0.056);
  }

  // OUTFIT B: Hoodie & Pleated Skirt (Yıldızlı Hoodie & Pileli Etek)
  {
    const { addPart, makeMat } = createBundle('hoodie_skirt', false);
    const prim = makeMat(0xf2a7be, 'primary', { roughness: 0.72, side: THREE.DoubleSide });
    const acc = makeMat(0x20242e, 'accent', { roughness: 0.74, side: THREE.DoubleSide });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());
    const hoodie = makeLatheContour(
      [
        [0.184, -0.24],
        [0.194, -0.12],
        [0.186, 0.14],
        [0.172, 0.28],
        [0.116, 0.358],
        [0.048, 0.388],
      ],
      prim,
      26,
      1.08,
      0.86,
    );
    const chestStar = makeStarMesh(0.062, 0.010, whiteClothMat);
    chestStar.position.set(0, 0.075, 0.166);
    const hoodFold = new THREE.Mesh(new THREE.SphereGeometry(0.140, 16, 12), prim);
    hoodFold.scale.set(1.12, 0.54, 0.68);
    hoodFold.position.set(0, 0.305, -0.118);
    hoodFold.rotation.x = 0.24;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.032, 10, 24), prim);
    collar.rotation.x = Math.PI * 0.48;
    collar.position.set(0, 0.352, -0.010);
    [-0.040, 0.040].forEach((sx) => {
      const cord = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.14, 4, 8), whiteClothMat);
      cord.position.set(sx, 0.22, 0.172);
      bodyG.add(cord);
    });
    const deltoid = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 8, 16), prim);
    deltoid.rotation.z = Math.PI / 2;
    deltoid.scale.set(0.90, 1.0, 0.94);
    deltoid.position.set(0, 0.282, -0.002);
    bodyG.add(hoodie, chestStar, hoodFold, collar, deltoid);

    // Oversized Hoodie Sleeves with dual white stripes
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.070, 14, 12), prim);
      const upSl = makeLatheContour([[0.064, -0.185], [0.070, 0.0]], prim, 16);
      const elb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), prim);
      elb.position.y = -0.185;
      armG.add(shCap, upSl, elb);

      const foreG = addPart(forearmPivot, new THREE.Group());
      const loSl = makeLatheContour([[0.046, -0.172], [0.073, -0.11], [0.062, 0.0]], prim, 16);
      [-0.075, -0.105].forEach((sy) => {
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.006, 6, 16), whiteClothMat);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = sy;
        foreG.add(stripe);
      });
      foreG.add(loSl);
    });

    // Belted Pleated Mini Skirt on pelvisGroup
    const skirtG = addPart(anchors.pelvisGroup, new THREE.Group());
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.154, 0.017, 8, 24), acc);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.06, 0.88, 1);
    belt.position.set(0, 0.052, -0.006);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.034, 0.016), goldMat);
    buckle.position.set(0, 0.052, 0.136);
    const starChain = makeStarMesh(0.017, 0.005, goldMat);
    starChain.position.set(0.105, -0.04, 0.128);
    const pleated = createPleatedSkirtGroup(0.144, 0.242, 0.265, acc, undefined, 16);
    pleated.position.set(0, 0.046, -0.006);
    skirtG.add(belt, buckle, starChain, pleated);
    registerDynamicSkirt(skirtG, 0.265, 0.044);
  }

  // OUTFIT C: Academy Shirt & Burgundy Tartan Skirt (Kolej Gömlek & Ekose Etek)
  {
    const { addPart, makeMat } = createBundle('academy', true, true);
    const prim = makeMat(0xfafafa, 'primary', { roughness: 0.65, side: THREE.DoubleSide });
    const tartanTex = getTartanPlaidTexture('#7a1c33', '#31101d', '#f59e0b');
    const acc = makeMat(0xffffff, 'accent', { roughness: 0.68, map: tartanTex, side: THREE.DoubleSide });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());
    const shirt = createAnatomicalTorsoMesh(
      prim,
      -0.252,
      0.348,
      { ease: 0.012, isGarment: true, waistRelax: 0.008 },
      36,
      26,
    );
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 10, 22), prim);
    collar.rotation.x = Math.PI * 0.44;
    collar.scale.set(1.12, 0.96, 1.0);
    collar.position.set(0, 0.346, 0.008);
    const tieBowMat = new THREE.MeshStandardMaterial({ color: 0x7a1c33, roughness: 0.55 });
    const neckBow = makeBow(tieBowMat, 0.72, goldMat);
    neckBow.position.set(0, 0.292, 0.088);
    const crest = makeRoundedBox(0.032, 0.038, 0.008, 0.006, tieBowMat);
    crest.position.set(0.058, 0.212, 0.105);
    crest.rotation.set(-0.22, 0.36, 0);
    bodyG.add(shirt, collar, neckBow, crest);

    // Crisp Short Blouse Sleeves sculpted smoothly over natural shoulders & upper arms
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const sleeve = createAnatomicalUpperArmMesh(prim, side, 0.014, -0.118, 0.035);
      armG.add(sleeve);
    });

    // Leather belt + tartan pleated skirt on pelvisGroup
    const skirtG = addPart(anchors.pelvisGroup, new THREE.Group());
    const belt = makeTorsoRingTube(-0.208, 0.014, 0.011, woodBrownMat);
    belt.position.y = 0.268; // map bodyGroup y=-0.208 into pelvisGroup space (+0.060)
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.014), goldMat);
    buckle.position.set(0, 0.062, 0.112);
    const pleated = createPleatedSkirtGroup(0.132, 0.242, 0.275, acc, undefined, 16);
    pleated.scale.set(1.02, 1.0, 1.12);
    pleated.position.set(0, 0.056, -0.008);
    skirtG.add(belt, buckle, pleated);
    registerDynamicSkirt(skirtG, 0.275, 0.052);
  }

  // OUTFIT D: Gothic Corset Dress (Gotik Korsajlı Elbise) — contoured sweetheart corset with curved criss-cross lacing
  {
    const { addPart, makeMat } = createBundle('gothic', true, true);
    const prim = makeMat(0x211d29, 'primary', { roughness: 0.56, side: THREE.DoubleSide });
    const acc = makeMat(0x7c3aed, 'accent', { roughness: 0.48, side: THREE.DoubleSide });
    const gussetMat = makeMat(0x2e2140, 'primary', { roughness: 0.62, side: THREE.DoubleSide });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());
    const bodice = createSweetheartBodiceMesh(prim, -0.258, 0.194, 0.236, 0.206, 0.0105);
    const necklineTrim = createSweetheartTrimTube(acc, 0.194, 0.236, 0.206, 0.0128, 0.0058);
    const corsetLacing = makeCurvedCorsetLacing(gussetMat, acc, silverMat);
    const waistTrim = makeTorsoRingTube(-0.218, 0.013, 0.009, acc);

    // Slim fitted velvet neck choker seated visibly at mid-neck cleanly beneath Meryem's chin
    const choker = new THREE.Mesh(new THREE.TorusGeometry(0.0475, 0.0072, 10, 26), prim);
    choker.rotation.x = Math.PI / 2;
    choker.scale.set(1.02, 0.90, 1.0);
    choker.position.set(0, 0.365, 0.004);
    const chokerBow = makeBow(acc, 0.36, silverMat);
    chokerBow.position.set(0, 0.363, 0.050);

    const backBow = makeBow(acc, 0.72, prim);
    backBow.scale.set(0.72, 0.68, 0.46);
    backBow.position.set(0, -0.208, -0.118);
    backBow.rotation.y = Math.PI;
    bodyG.add(bodice, necklineTrim, corsetLacing, waistTrim, choker, chokerBow, backBow);

    // Snug off-shoulder gothic arm bands & graceful contoured forearm bell sleeves
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const upperBand = new THREE.Mesh(new THREE.TorusGeometry(0.0365, 0.0062, 10, 20), prim);
      upperBand.rotation.x = Math.PI / 2;
      upperBand.position.set(side * 0.002, -0.072, 0);
      const bandTrim = new THREE.Mesh(new THREE.TorusGeometry(0.0372, 0.0024, 6, 20), acc);
      bandTrim.rotation.x = Math.PI / 2;
      bandTrim.position.set(side * 0.002, -0.077, 0);
      const bandBow = makeBow(acc, 0.32, silverMat);
      bandBow.position.set(side * 0.040, -0.073, 0.010);
      bandBow.rotation.y = side * 0.55;
      armG.add(upperBand, bandTrim, bandBow);

      const foreG = addPart(forearmPivot, new THREE.Group());
      const bell = makeLatheContour(
        [
          [0.056, -0.156],
          [0.041, -0.076],
          [0.0345, 0.002],
        ],
        prim,
        20,
      );
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.0545, 0.0048, 8, 20), acc);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.154;
      foreG.add(bell, cuff);
    });

    // Cute shortened flared Gothic Lolita mini skirt exposing lower thighs, sculpted knees & calves cleanly
    const skirtG = addPart(anchors.pelvisGroup, new THREE.Group());
    const underRuffleMat = makeMat(0x3a2459, 'accent', { roughness: 0.58, side: THREE.DoubleSide });
    const skirt = createScallopedRuffleSkirt(0.128, 0.232, 0.162, prim, acc, underRuffleMat, 14);
    skirt.scale.set(1.02, 1.0, 1.12);
    skirt.position.set(0, 0.056, -0.008);
    const chainL = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0032, 6, 16, Math.PI), silverMat);
    chainL.rotation.set(-0.42, -0.26, Math.PI);
    chainL.position.set(-0.062, 0.012, 0.132);
    const chainR = chainL.clone();
    chainR.rotation.set(-0.42, 0.26, Math.PI);
    chainR.position.x = 0.062;
    skirtG.add(skirt, chainL, chainR);
    registerDynamicSkirt(skirtG, 0.175, 0.054);
  }

  // OUTFIT E: Beach Halter & Sheer Ruffle Set (Sahil Bağlamalı Takım) — reveals sculpted waist & abdomen cleanly
  {
    const { addPart, makeMat } = createBundle('beach', true, true);
    const prim = makeMat(0x9ec5f8, 'primary', { roughness: 0.55, side: THREE.DoubleSide });
    const acc = makeMat(0xeaf4ff, 'accent', {
      roughness: 0.45,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());
    const halterBand = createSweetheartBodiceMesh(prim, 0.098, 0.194, 0.234, 0.172, 0.0105);
    const halterBow = makeBow(prim, 0.58);
    halterBow.position.set(0, 0.174, 0.118);
    const halterNeckTie = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.006, 8, 20), prim);
    halterNeckTie.rotation.x = Math.PI * 0.46;
    halterNeckTie.position.set(0, 0.378, 0.006);
    ([-1, 1] as const).forEach((s) => {
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.050, 0.230, 0.088),
        new THREE.Vector3(s * 0.042, 0.304, 0.068),
        new THREE.Vector3(s * 0.032, 0.378, 0.036),
      ]);
      bodyG.add(new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.0042, 6, false), prim));
    });
    bodyG.add(halterBand, halterBow, halterNeckTie);

    // Translucent sheer billowy sleeves
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const upperSheer = makeLatheContour([[0.046, -0.180], [0.052, -0.090], [0.041, -0.032]], acc, 16);
      armG.add(upperSheer);

      const foreG = addPart(forearmPivot, new THREE.Group());
      const lowerSheer = makeLatheContour([[0.054, -0.152], [0.050, -0.072], [0.040, 0.002]], acc, 16);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0055, 6, 16), prim);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.152;
      foreG.add(lowerSheer, cuff);
    });

    // Tiered high-waisted sky-blue beach skirt raised near waist leaving a thin belly strip and legs bare outside
    const skirtG = addPart(anchors.pelvisGroup, new THREE.Group());
    const beachBrief = createAnatomicalPelvisMesh(whiteClothMat, -0.072, 0.048, 0.003, 28, 12);
    const skirt = createRuffledSkirtGroup(0.104, 0.228, 0.305, prim, acc, 2);
    skirt.scale.set(1.04, 1.0, 1.08);
    skirt.position.set(0, 0.285, -0.006);
    const flower = makeFlowerMesh(0.020, whiteClothMat, goldMat);
    flower.position.set(-0.118, 0.165, 0.125);
    flower.rotation.y = -0.5;
    const backSashBow = makeBow(whiteClothMat, 0.88);
    backSashBow.position.set(0, 0.238, -0.106);
    backSashBow.rotation.y = Math.PI;
    skirtG.add(beachBrief, skirt, flower, backSashBow);
    registerDynamicSkirt(skirtG, 0.305, 0.285);
  }

  // OUTFIT F: Cable-Knit Sweater & Brown Plaid Skirt (Örgü Kazak & Ekose Etek)
  {
    const { addPart, makeMat } = createBundle('sweater_plaid', false);
    const prim = makeMat(0xf7eedd, 'primary', { roughness: 0.78, map: getCableKnitTexture(), side: THREE.DoubleSide });
    const acc = makeMat(0xffffff, 'accent', {
      roughness: 0.72,
      map: getTartanPlaidTexture('#6b4c3b', '#3a251b', '#d9bfa9'),
      side: THREE.DoubleSide,
    });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());
    const sweater = makeLatheContour(
      [
        [0.168, -0.24],
        [0.180, -0.08],
        [0.175, 0.14],
        [0.162, 0.28],
        [0.118, 0.345],
      ],
      prim,
      26,
      1.07,
      0.86,
    );
    const offCollar = new THREE.Mesh(new THREE.TorusGeometry(0.110, 0.026, 10, 24), prim);
    offCollar.rotation.x = Math.PI * 0.46;
    offCollar.position.set(0, 0.336, 0.008);
    const deltoid = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.24, 8, 16), prim);
    deltoid.rotation.z = Math.PI / 2;
    deltoid.scale.set(0.90, 1.0, 0.94);
    deltoid.position.set(0, 0.275, -0.002);
    bodyG.add(sweater, offCollar, deltoid);

    // Cozy chunky knit sleeves with ribbon bow wrists
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), prim);
      const upSl = makeLatheContour([[0.060, -0.185], [0.064, 0.0]], prim, 16);
      const elb = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), prim);
      elb.position.y = -0.185;
      armG.add(shCap, upSl, elb);

      const foreG = addPart(forearmPivot, new THREE.Group());
      const loSl = makeLatheContour([[0.046, -0.17], [0.066, -0.10], [0.058, 0.0]], prim, 16);
      const cuffBow = makeBow(prim, 0.48);
      cuffBow.position.set(side * 0.044, -0.145, 0.018);
      cuffBow.rotation.y = side * 0.6;
      foreG.add(loSl, cuffBow);
    });

    // Belted Plaid Skirt + cute side teddy plush charm on belt!
    const skirtG = addPart(anchors.pelvisGroup, new THREE.Group());
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.016, 8, 24), woodBrownMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.06, 0.88, 1);
    belt.position.set(0, 0.055, -0.006);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.032, 0.014), goldMat);
    buckle.position.set(0, 0.055, 0.136);
    const pleated = createPleatedSkirtGroup(0.144, 0.244, 0.265, acc, undefined, 16);
    pleated.position.set(0, 0.046, -0.006);
    const teddyCharm = makePlushCharm('bear', new THREE.MeshStandardMaterial({ color: 0xba8b6a, roughness: 0.72 }), darkDetailMat, whiteClothMat);
    teddyCharm.scale.setScalar(1.30);
    teddyCharm.position.set(0.172, -0.05, 0.088);
    teddyCharm.rotation.y = 0.45;
    skirtG.add(belt, buckle, pleated, teddyCharm);
    registerDynamicSkirt(skirtG, 0.265, 0.044);
  }

  // OUTFIT G: ThatSkyTurki Special (Black midriff crop top, open purple-striped jacket w/ "Valatine" back & "ThatSkyTurki Special" sleeves, baggy striped pants, back black rope, horned "vala" hat & black leather boots)
  let specialHornedHat: THREE.Group | null = null;
  let specialBackBat: THREE.Group | null = null;
  const specialBootPairs: THREE.Group[] = [];
  {
    const { addPart, makeMat } = createBundle('special', false);

    // 1. Jacket Back + Front Open Edge Texture ("Valatine" in purple on back + purple racing stripes)
    const jacketCanvas = document.createElement('canvas');
    jacketCanvas.width = 512;
    jacketCanvas.height = 512;
    const jctx = jacketCanvas.getContext('2d')!;
    jctx.fillStyle = '#121218';
    jctx.fillRect(0, 0, 512, 512);
    // Subtle dark street-fabric grain
    for (let i = 0; i < 600; i++) {
      jctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.22)';
      jctx.fillRect((i * 73) % 512, (i * 139) % 512, 4, 2);
    }
    // Purple lapel / front-opening stripes (u near 0 & 1) and horizontal hem/shoulder accents
    jctx.fillStyle = '#9333ea';
    jctx.fillRect(0, 0, 26, 512);
    jctx.fillRect(486, 0, 26, 512);
    jctx.fillStyle = '#c084fc';
    jctx.fillRect(32, 0, 8, 512);
    jctx.fillRect(472, 0, 8, 512);
    // Vertical purple racing stripes down back flanks
    jctx.fillStyle = '#7e22ce';
    jctx.fillRect(118, 0, 12, 512);
    jctx.fillRect(382, 0, 12, 512);
    jctx.fillStyle = '#a855f7';
    jctx.fillRect(136, 0, 5, 512);
    jctx.fillRect(371, 0, 5, 512);
    // Bottom & collar trim
    jctx.fillStyle = '#9333ea';
    jctx.fillRect(0, 484, 512, 16);
    jctx.fillStyle = '#c084fc';
    jctx.fillRect(0, 14, 512, 10);
    // Crisp purple "Valatine" across center-back (u = 0.5)
    jctx.save();
    jctx.font = 'bold 54px "Plus Jakarta Sans", system-ui, sans-serif';
    jctx.textAlign = 'center';
    jctx.textBaseline = 'middle';
    jctx.shadowColor = '#a855f7';
    jctx.shadowBlur = 12;
    jctx.lineWidth = 5;
    jctx.strokeStyle = '#3b0764';
    jctx.strokeText('Valatine', 256, 200);
    jctx.fillStyle = '#c084fc';
    jctx.fillText('Valatine', 256, 200);
    jctx.restore();
    const jacketTex = new THREE.CanvasTexture(jacketCanvas);
    jacketTex.colorSpace = THREE.SRGBColorSpace;
    jacketTex.needsUpdate = true;

    // 2. Sleeve Texture ("ThatSkyTurki Special" in purple + dual purple stripes)
    const sleeveCanvas = document.createElement('canvas');
    sleeveCanvas.width = 512;
    sleeveCanvas.height = 512;
    const sctx = sleeveCanvas.getContext('2d')!;
    sctx.fillStyle = '#121218';
    sctx.fillRect(0, 0, 512, 512);
    // Dual purple stripes along outer sleeve centerlines (u=0.25 & u=0.75)
    [128, 384].forEach((cx) => {
      sctx.fillStyle = '#9333ea';
      sctx.fillRect(cx - 26, 0, 8, 512);
      sctx.fillRect(cx + 18, 0, 8, 512);
      sctx.fillStyle = '#c084fc';
      sctx.fillRect(0, 466, 512, 18);
      sctx.save();
      sctx.translate(cx, 250);
      sctx.rotate(-Math.PI / 2);
      sctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.strokeStyle = '#3b0764';
      sctx.lineWidth = 4;
      sctx.strokeText('ThatSkyTurki Special', 0, 0);
      sctx.fillStyle = '#c084fc';
      sctx.fillText('ThatSkyTurki Special', 0, 0);
      sctx.restore();
    });
    const sleeveTex = new THREE.CanvasTexture(sleeveCanvas);
    sleeveTex.colorSpace = THREE.SRGBColorSpace;
    sleeveTex.needsUpdate = true;

    // 3. Baggy Black Pants Texture with Purple Outer Stripes
    const pantsCanvas = document.createElement('canvas');
    pantsCanvas.width = 256;
    pantsCanvas.height = 256;
    const pctx = pantsCanvas.getContext('2d')!;
    pctx.fillStyle = '#111116';
    pctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) {
      pctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.22)';
      pctx.fillRect((i * 47) % 256, (i * 89) % 256, 3, 2);
    }
    [64, 192].forEach((sx) => {
      pctx.fillStyle = '#9333ea';
      pctx.fillRect(sx - 11, 0, 8, 256);
      pctx.fillStyle = '#c084fc';
      pctx.fillRect(sx + 3, 0, 5, 256);
    });
    const pantsTex = new THREE.CanvasTexture(pantsCanvas);
    pantsTex.colorSpace = THREE.SRGBColorSpace;
    pantsTex.needsUpdate = true;

    // 4. Hat Front Label Texture ("vala" on black)
    const capCanvas = document.createElement('canvas');
    capCanvas.width = 256;
    capCanvas.height = 128;
    const cctx = capCanvas.getContext('2d')!;
    cctx.fillStyle = '#0e0e14';
    cctx.fillRect(0, 0, 256, 128);
    cctx.strokeStyle = '#a855f7';
    cctx.lineWidth = 4;
    cctx.strokeRect(8, 12, 240, 104);
    cctx.font = 'bold 62px "Plus Jakarta Sans", system-ui, sans-serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillStyle = '#e9d5ff';
    cctx.fillText('vala', 128, 66);
    const capTex = new THREE.CanvasTexture(capCanvas);
    capTex.colorSpace = THREE.SRGBColorSpace;
    capTex.needsUpdate = true;

    const cropMat = makeMat(0x111117, 'primary', { roughness: 0.68, side: THREE.DoubleSide });
    const jacketMat = new THREE.MeshStandardMaterial({
      map: jacketTex,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      map: sleeveTex,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      map: pantsTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const purpleTrimMat = makeMat(0xa855f7, 'accent', { roughness: 0.48 });
    const blackRopeMat = new THREE.MeshStandardMaterial({
      color: 0x0c0c10,
      roughness: 0.88,
      metalness: 0.05,
    });
    const blackLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x101016,
      roughness: 0.32,
      metalness: 0.14,
    });
    const hornBlackMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b10,
      roughness: 0.28,
      metalness: 0.16,
    });

    const bodyG = addPart(anchors.bodyGroup, new THREE.Group());

    // Black Inner Crop Top extended downward slightly, leaving only a thin midriff strip above high-rise pants
    const cropWrap = new THREE.Group();
    cropWrap.scale.set(1 / 0.90, 1 / 0.99, 1 / 0.96);
    const cropTop = createSweetheartBodiceMesh(cropMat, 0.056, 0.232, 0.275, 0.165, 0.011);
    const cropHem = makeTorsoRingTube(0.060, 0.011, 0.0044, purpleTrimMat, 32);
    ([-1, 1] as const).forEach((s) => {
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 8), cropMat);
      strap.position.set(s * 0.064, 0.305, 0.032);
      strap.rotation.x = 0.22;
      cropWrap.add(strap);
    });
    cropWrap.add(cropTop, cropHem);
    bodyG.add(cropWrap);

    // High-rise upper pants waistband wrapping lower torso up to y = -0.022 (crisp slim belly gap -0.022 .. +0.056)
    const upperPantsWrap = new THREE.Group();
    upperPantsWrap.scale.set(1 / 0.90, 1 / 0.99, 1 / 0.96);
    const upperPantsTorso = createAnatomicalTorsoMesh(
      cropMat,
      -0.305,
      -0.022,
      { isGarment: true, ease: 0.0125 },
      34,
      18,
    );
    const hipBelt = makeTorsoRingTube(-0.032, 0.0155, 0.010, blackLeatherMat, 32);
    const beltFrontPt = new THREE.Vector3();
    sampleAnatomicalTorso(-0.032, 0, beltFrontPt, { ease: 0.020, isGarment: true });
    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.014), purpleTrimMat);
    beltBuckle.position.copy(beltFrontPt);
    upperPantsWrap.add(upperPantsTorso, hipBelt, beltBuckle);
    bodyG.add(upperPantsWrap);

    // Open Black Jacket Shell wrapping sides & back (`theta: +0.34 .. 2*PI - 0.34`, leaving center front open!)
    const jRows = 22;
    const jCols = 32;
    const jPos = new Float32Array((jRows + 1) * (jCols + 1) * 3);
    const jUv = new Float32Array((jRows + 1) * (jCols + 1) * 2);
    const jIdx: number[] = [];
    const jTmp = new THREE.Vector3();
    const yJacketBot = -0.042;
    const yJacketTop = 0.342;
    const openGapHalf = 0.38;
    for (let r = 0; r <= jRows; r++) {
      const v = r / jRows;
      const yy = THREE.MathUtils.lerp(yJacketBot, yJacketTop, v);
      const frontOpen = v < 0.78 ? openGapHalf : THREE.MathUtils.lerp(openGapHalf, 0.24, (v - 0.78) / 0.22);
      for (let c = 0; c <= jCols; c++) {
        const u = c / jCols;
        const theta = THREE.MathUtils.lerp(frontOpen, Math.PI * 2 - frontOpen, u);
        sampleAnatomicalTorso(yy, theta, jTmp, { ease: 0.0175, isGarment: true, bustLift: 1.03 });
        const idx = r * (jCols + 1) + c;
        jPos[idx * 3] = jTmp.x;
        jPos[idx * 3 + 1] = jTmp.y;
        jPos[idx * 3 + 2] = jTmp.z;
        jUv[idx * 2] = u;
        jUv[idx * 2 + 1] = v;
      }
    }
    for (let r = 0; r < jRows; r++) {
      for (let c = 0; c < jCols; c++) {
        const a = r * (jCols + 1) + c;
        const b = a + 1;
        const d = (r + 1) * (jCols + 1) + c;
        const e = d + 1;
        jIdx.push(a, b, e, a, e, d);
      }
    }
    const jacketGeo = new THREE.BufferGeometry();
    jacketGeo.setAttribute('position', new THREE.BufferAttribute(jPos, 3));
    jacketGeo.setAttribute('uv', new THREE.BufferAttribute(jUv, 2));
    jacketGeo.setIndex(jIdx);
    jacketGeo.computeVertexNormals();
    const jacketMesh = new THREE.Mesh(jacketGeo, jacketMat);
    jacketMesh.castShadow = true;
    jacketMesh.receiveShadow = true;
    bodyG.add(jacketMesh);

    // Structured collar + shoulder pads + front jacket pocket flaps
    const jacketCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.016, 8, 22, Math.PI * 1.48),
      cropMat,
    );
    jacketCollar.rotation.x = Math.PI * 0.48;
    jacketCollar.rotation.z = Math.PI * 0.76;
    jacketCollar.position.set(0, 0.342, -0.004);
    bodyG.add(jacketCollar);

    // Coiled Black Rope on the Back (bandolier diagonal strap + neat coiled rope loop & hanging tail at lower back)
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.013, 8, 22), blackRopeMat);
    ropeCoil.position.set(0.04, 0.025, -0.132);
    ropeCoil.rotation.y = 0.14;
    const ropeCoilInner = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.011, 8, 20), blackRopeMat);
    ropeCoilInner.position.set(0.04, 0.025, -0.142);
    ropeCoilInner.rotation.y = 0.14;
    const ropeCrossBand = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.095, 0.315, -0.085),
          new THREE.Vector3(-0.070, 0.190, -0.125),
          new THREE.Vector3(0.010, 0.075, -0.136),
          new THREE.Vector3(0.095, -0.010, -0.118),
        ]),
        16,
        0.011,
        8,
        false,
      ),
      blackRopeMat,
    );
    const ropeTail = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.04, -0.035, -0.136),
          new THREE.Vector3(0.07, -0.110, -0.146),
          new THREE.Vector3(0.05, -0.185, -0.140),
        ]),
        10,
        0.010,
        7,
        false,
      ),
      blackRopeMat,
    );
    bodyG.add(ropeCoil, ropeCoilInner, ropeCrossBand, ropeTail);

    // Purple-striped Jacket Sleeves + Black Fingerless Gloves
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const armG = addPart(armPivot, new THREE.Group());
      const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), cropMat);
      const upSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.185, 16), sleeveMat);
      upSleeve.position.y = -0.095;
      upSleeve.rotation.y = side === -1 ? -Math.PI * 0.5 : Math.PI * 0.5;
      armG.add(shCap, upSleeve);

      const foreG = addPart(forearmPivot, new THREE.Group());
      const lowSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.046, 0.172, 16), sleeveMat);
      lowSleeve.position.y = -0.086;
      lowSleeve.rotation.y = side === -1 ? -Math.PI * 0.5 : Math.PI * 0.5;
      const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.006, 6, 16), purpleTrimMat);
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.y = -0.165;

      // Black Fingerless Gloves with purple wrist trim & open fingertip wrap
      const gloveWrist = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.033, 0.032, 12),
        blackLeatherMat,
      );
      gloveWrist.position.set(0, -0.180, 0.003);
      const gloveStrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.0045, 6, 12),
        purpleTrimMat,
      );
      gloveStrap.rotation.x = Math.PI / 2;
      gloveStrap.position.set(0, -0.172, 0.003);
      const glovePalm = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.038, 0.046),
        blackLeatherMat,
      );
      glovePalm.position.set(0, -0.204, 0.005);
      const gloveKnuckleBand = new THREE.Mesh(
        new THREE.BoxGeometry(0.044, 0.008, 0.048),
        purpleTrimMat,
      );
      gloveKnuckleBand.position.set(0, -0.219, 0.005);

      foreG.add(lowSleeve, cuffTrim, gloveWrist, gloveStrap, glovePalm, gloveKnuckleBand);
    });

    // Black & Purple-Striped Spiked Baseball Bat mounted diagonally on the back
    const backBat = new THREE.Group();
    const batBlackMat = new THREE.MeshStandardMaterial({ color: 0x101016, roughness: 0.42, metalness: 0.25 });
    const batPurpleMat = new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.34, metalness: 0.35 });
    const batSpikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
    const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.28, 10), batPurpleMat);
    batHandle.position.y = -0.16;
    const batPommel = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.021, 0.024, 10), batBlackMat);
    batPommel.position.y = -0.305;
    const batBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.018, 0.48, 12), batBlackMat);
    batBarrel.position.y = 0.21;
    batBarrel.castShadow = true;
    const batTip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), batBlackMat);
    batTip.scale.set(1, 0.48, 1);
    batTip.position.y = 0.45;
    backBat.add(batHandle, batPommel, batBarrel, batTip);
    [0.08, 0.38].forEach((ry) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(ry > 0.2 ? 0.036 : 0.024, 0.0045, 6, 14), batPurpleMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      backBat.add(band);
    });
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const ang = (sIdx * Math.PI) / 2;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.36, 0.008), batPurpleMat);
      stripe.position.set(Math.cos(ang) * 0.029, 0.22, Math.sin(ang) * 0.029);
      backBat.add(stripe);
    }
    for (let ring = 0; ring < 3; ring++) {
      const ry = 0.24 + ring * 0.085;
      const rad = 0.032 + ring * 0.003;
      for (let k = 0; k < 4; k++) {
        const ka = (k * Math.PI) / 2 + ring * 0.78;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.036, 6), batSpikeMat);
        spike.position.set(Math.cos(ka) * (rad + 0.016), ry, Math.sin(ka) * (rad + 0.016));
        spike.rotation.z = -Math.cos(ka) * (Math.PI * 0.5);
        spike.rotation.x = Math.sin(ka) * (Math.PI * 0.5);
        backBat.add(spike);
      }
    }
    backBat.position.set(0.05, -0.02, -0.16);
    backBat.rotation.set(0.10, 0.16, -0.82);
    backBat.visible = false;
    bodyG.add(backBat);
    specialBackBat = backBat;

    // Baggy Black Pants with Purple Stripes (seamless pelvis + wide loose legs)
    const pelvisPantsG = addPart(anchors.pelvisGroup, new THREE.Group());
    const hipWaist = createAnatomicalPelvisMesh(cropMat, -0.125, 0.038, 0.013, 28, 12);
    pelvisPantsG.add(hipWaist);

    (
      [
        [-1, anchors.leftLegPivot, anchors.leftKneePivot],
        [1, anchors.rightLegPivot, anchors.rightKneePivot],
      ] as const
    ).forEach(([, hipPivot, kneePivot]) => {
      const thighG = addPart(hipPivot, new THREE.Group());
      const baggyThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.100, 0.29, 18), pantsMat);
      baggyThigh.position.y = -0.10;
      baggyThigh.scale.set(1.06, 1, 1.04);
      thighG.add(baggyThigh);

      const shinG = addPart(kneePivot, new THREE.Group());
      const baggyShin = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.114, 0.215, 18), pantsMat);
      baggyShin.position.y = -0.085;
      baggyShin.scale.set(1.08, 1, 1.06);
      const ankleFold = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.012, 6, 18), cropMat);
      ankleFold.rotation.x = Math.PI / 2;
      ankleFold.position.y = -0.185;
      shinG.add(baggyShin, ankleFold);
    });

    // Black Cap w/ "vala" & Left/Right Curved Black Horns (attached to headGroup)
    const hatG = new THREE.Group();
    hatG.position.set(0, 0.098, -0.006);
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.174, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      cropMat,
    );
    capCrown.scale.set(1.06, 0.86, 1.02);
    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.192, 0.014, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      blackLeatherMat,
    );
    capBrim.position.set(0, 0.012, 0.048);
    capBrim.rotation.x = 0.14;
    const capFrontPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.138, 0.068),
      new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.45 }),
    );
    capFrontPanel.position.set(0, 0.062, 0.174);
    capFrontPanel.rotation.x = -0.18;
    const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.012, 8, 24), purpleTrimMat);
    capBand.rotation.x = Math.PI / 2;
    capBand.scale.set(1.05, 1.00, 1);
    capBand.position.y = 0.012;
    hatG.add(capCrown, capBrim, capFrontPanel, capBand);

    // Two sculpted black horns sticking cleanly left (-X) and right (+X)
    ([-1, 1] as const).forEach((s) => {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.145, 0.068, 0.012),
        new THREE.Vector3(s * 0.225, 0.095, 0.018),
        new THREE.Vector3(s * 0.285, 0.148, 0.008),
        new THREE.Vector3(s * 0.295, 0.212, -0.008),
      ]);
      const hornGeo = new THREE.TubeGeometry(hornCurve, 14, 0.022, 8, false);
      const hPos = hornGeo.attributes.position;
      for (let i = 0; i < hPos.count; i++) {
        const x = hPos.getX(i);
        const y = hPos.getY(i);
        const t = THREE.MathUtils.clamp((Math.abs(x) - 0.145) / 0.155, 0, 1);
        const taper = THREE.MathUtils.lerp(1.0, 0.22, t);
        const cPt = hornCurve.getPoint(t);
        hPos.setXYZ(
          i,
          cPt.x + (x - cPt.x) * taper,
          cPt.y + (y - cPt.y) * taper,
          cPt.z + (hPos.getZ(i) - cPt.z) * taper,
        );
      }
      hornGeo.computeVertexNormals();
      const hornMesh = new THREE.Mesh(hornGeo, hornBlackMat);
      hornMesh.castShadow = true;
      const hornRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 12), purpleTrimMat);
      hornRing.position.set(s * 0.152, 0.070, 0.014);
      hornRing.rotation.y = Math.PI * 0.5;
      hatG.add(hornMesh, hornRing);
    });
    hatG.visible = false;
    anchors.headGroup.add(hatG);
    specialHornedHat = hatG;

    // Black Leather Combat Boots (on leftAnklePivot & rightAnklePivot)
    ([anchors.leftAnklePivot, anchors.rightAnklePivot] as const).forEach((pivot) => {
      const boot = new THREE.Group();
      const sole = makeRoundedBox(0.112, 0.036, 0.218, 0.015, hornBlackMat);
      sole.position.set(0, -0.090, 0.020);
      const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), blackLeatherMat);
      vamp.scale.set(0.98, 0.78, 1.38);
      vamp.position.set(0, -0.048, 0.050);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.052, 0.145, 14), blackLeatherMat);
      shaft.position.set(0, -0.002, -0.012);
      const buckleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.007, 6, 14), purpleTrimMat);
      buckleStrap.rotation.x = Math.PI / 2;
      buckleStrap.position.set(0, 0.030, -0.012);
      boot.add(sole, vamp, shaft, buckleStrap);
      boot.scale.set(0.84, 0.96, 0.88);
      boot.visible = false;
      pivot.add(boot);
      specialBootPairs.push(boot);
    });
  }

  // OUTFIT H: Kızıl Mekanik Special (25 Gold — Red 'M' Cap + Black Mask + Crimson Inner Shirt + Toggleable Worn / Back-Slung Black Tactical Jacket + Cargo Straps + Heavy Combat Boots)
  let specialMechanicHat: THREE.Group | null = null;
  let mechJacketBackGroup: THREE.Group | null = null;
  const mechJacketWornParts: THREE.Object3D[] = [];
  const mechBareForearms: THREE.Object3D[] = [];
  const specialMechanicBootPairs: THREE.Group[] = [];
  {
    const { addPart, makeMat } = createBundle('special_mechanic', false);

    // 1. Red Cap Emblem Texture (White circle + Crimson 'M')
    const mCapCanvas = document.createElement('canvas');
    mCapCanvas.width = 256;
    mCapCanvas.height = 160;
    const mcctx = mCapCanvas.getContext('2d')!;
    mcctx.fillStyle = '#dc2626';
    mcctx.fillRect(0, 0, 256, 160);
    mcctx.beginPath();
    mcctx.arc(128, 80, 56, 0, Math.PI * 2);
    mcctx.fillStyle = '#ffffff';
    mcctx.fill();
    mcctx.lineWidth = 4;
    mcctx.strokeStyle = '#991b1b';
    mcctx.stroke();
    mcctx.font = '900 72px "Plus Jakarta Sans", system-ui, sans-serif';
    mcctx.textAlign = 'center';
    mcctx.textBaseline = 'middle';
    mcctx.fillStyle = '#dc2626';
    mcctx.fillText('M', 128, 84);
    const mCapTex = new THREE.CanvasTexture(mCapCanvas);
    mCapTex.colorSpace = THREE.SRGBColorSpace;
    mCapTex.needsUpdate = true;

    // 2. Crimson Inner Shirt / Rolled Sleeve Texture
    const mShirtCanvas = document.createElement('canvas');
    mShirtCanvas.width = 256;
    mShirtCanvas.height = 256;
    const msctx = mShirtCanvas.getContext('2d')!;
    msctx.fillStyle = '#dc2626';
    msctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      msctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(100,10,10,0.16)';
      msctx.fillRect((i * 43) % 256, (i * 71) % 256, 3, 2);
    }
    const mShirtTex = new THREE.CanvasTexture(mShirtCanvas);
    mShirtTex.colorSpace = THREE.SRGBColorSpace;
    mShirtTex.needsUpdate = true;

    // 3. Black Tactical Cargo Pants Texture w/ Red Thigh Panels & White Emblem Marks
    const mPantsCanvas = document.createElement('canvas');
    mPantsCanvas.width = 256;
    mPantsCanvas.height = 256;
    const mpctx = mPantsCanvas.getContext('2d')!;
    mpctx.fillStyle = '#131318';
    mpctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i++) {
      mpctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.22)';
      mpctx.fillRect((i * 53) % 256, (i * 83) % 256, 3, 2);
    }
    // Red tactical cargo accents & crisp stitch seams
    mpctx.fillStyle = '#dc2626';
    mpctx.fillRect(54, 40, 22, 74);
    mpctx.fillRect(180, 90, 22, 68);
    mpctx.strokeStyle = '#e5e7eb';
    mpctx.lineWidth = 2.5;
    [64, 192].forEach((px) => {
      mpctx.strokeRect(px - 8, 22, 16, 16);
      mpctx.beginPath();
      mpctx.moveTo(px - 6, 24);
      mpctx.lineTo(px + 6, 36);
      mpctx.moveTo(px + 6, 24);
      mpctx.lineTo(px - 6, 36);
      mpctx.stroke();
    });
    const mPantsTex = new THREE.CanvasTexture(mPantsCanvas);
    mPantsTex.colorSpace = THREE.SRGBColorSpace;
    mPantsTex.needsUpdate = true;

    const mechRedMat = makeMat(0xdc2626, 'primary', {
      map: mShirtTex,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const mechRedAccentMat = makeMat(0xdc2626, 'primary', { roughness: 0.48 });
    const mechJacketMat = makeMat(0x14141a, 'accent', { roughness: 0.56, side: THREE.DoubleSide });
    const mechHarnessMat = new THREE.MeshStandardMaterial({
      color: 0x101015,
      roughness: 0.64,
      metalness: 0.16,
    });
    const mechPantsMat = new THREE.MeshStandardMaterial({
      map: mPantsTex,
      roughness: 0.70,
      side: THREE.DoubleSide,
    });
    const mechLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x111116,
      roughness: 0.34,
      metalness: 0.18,
    });
    const mechHardwareMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.25,
      metalness: 0.85,
    });

    const mBodyG = addPart(anchors.bodyGroup, new THREE.Group());

    // Inner Fitted Crimson Shirt (stays visible under jacket AND fully exposed when jacket is slung on back)
    const redShirtWrap = new THREE.Group();
    redShirtWrap.scale.set(1 / 0.90, 1 / 0.99, 1 / 0.96);
    const redShirtTorso = createAnatomicalTorsoMesh(
      mechRedMat,
      -0.065,
      0.345,
      { isGarment: true, ease: 0.0115 },
      36,
      20,
    );
    const redCollar = makeTorsoRingTube(0.340, 0.012, 0.012, mechRedMat, 28);
    redShirtWrap.add(redShirtTorso, redCollar);

    // Lower black cargo waistband bridging shirt & pelvis seamlessly
    const mechWaistTorso = createAnatomicalTorsoMesh(
      mechHarnessMat,
      -0.305,
      -0.045,
      { isGarment: true, ease: 0.014 },
      34,
      14,
    );
    const mechBelt = makeTorsoRingTube(-0.042, 0.022, 0.015, mechLeatherMat, 32);
    const beltFrontPt = new THREE.Vector3();
    sampleAnatomicalTorso(-0.042, 0, beltFrontPt, { ease: 0.028, isGarment: true });
    const mechBeltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.016), mechHardwareMat);
    mechBeltBuckle.position.copy(beltFrontPt);
    redShirtWrap.add(mechWaistTorso, mechBelt, mechBeltBuckle);

    // Tactical Black Chest Harness Straps + Chest Pouches (matches Screenshot 2 & 3)
    ([-1, 1] as const).forEach((s) => {
      const shStrapPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const p = new THREE.Vector3();
        const yy = THREE.MathUtils.lerp(0.02, 0.31, t);
        sampleAnatomicalTorso(yy, s * 0.42, p, { ease: 0.019, isGarment: true });
        shStrapPts.push(p);
      }
      const shStrap = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shStrapPts), 14, 0.011, 6, false),
        mechHarnessMat,
      );
      const chestPouch = new THREE.Mesh(
        makeRoundedBox(0.056, 0.068, 0.024, 0.008, mechHarnessMat).geometry,
        mechHarnessMat,
      );
      const pouchPt = new THREE.Vector3();
      sampleAnatomicalTorso(0.14, s * 0.42, pouchPt, { ease: 0.026, isGarment: true });
      chestPouch.position.copy(pouchPt);
      chestPouch.rotation.y = s * 0.32;
      const pouchStripe = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.026), mechRedAccentMat);
      pouchStripe.position.copy(pouchPt).add(new THREE.Vector3(0, 0.016, 0.002));
      pouchStripe.rotation.y = s * 0.32;
      redShirtWrap.add(shStrap, chestPouch, pouchStripe);
    });
    const chestCrossBand = makeTorsoRingTube(0.06, 0.020, 0.009, mechHarnessMat, 30);
    redShirtWrap.add(chestCrossBand);
    mBodyG.add(redShirtWrap);

    // Worn Open-Front Black Tactical Jacket Shell (hidden when jacket is slung onto back)
    const jRows = 20;
    const jCols = 30;
    const jPos = new Float32Array((jRows + 1) * (jCols + 1) * 3);
    const jUv = new Float32Array((jRows + 1) * (jCols + 1) * 2);
    const jIdx: number[] = [];
    const jTmp = new THREE.Vector3();
    for (let r = 0; r <= jRows; r++) {
      const v = r / jRows;
      const yy = THREE.MathUtils.lerp(-0.028, 0.342, v);
      const frontOpen = v < 0.78 ? 0.38 : THREE.MathUtils.lerp(0.38, 0.24, (v - 0.78) / 0.22);
      for (let c = 0; c <= jCols; c++) {
        const u = c / jCols;
        const theta = THREE.MathUtils.lerp(frontOpen, Math.PI * 2 - frontOpen, u);
        sampleAnatomicalTorso(yy, theta, jTmp, { ease: 0.022, isGarment: true, bustLift: 1.03 });
        const idx = r * (jCols + 1) + c;
        jPos[idx * 3] = jTmp.x;
        jPos[idx * 3 + 1] = jTmp.y;
        jPos[idx * 3 + 2] = jTmp.z;
        jUv[idx * 2] = u;
        jUv[idx * 2 + 1] = v;
      }
    }
    for (let r = 0; r < jRows; r++) {
      for (let c = 0; c < jCols; c++) {
        const a = r * (jCols + 1) + c;
        const b = a + 1;
        const d = (r + 1) * (jCols + 1) + c;
        const e = d + 1;
        jIdx.push(a, b, e, a, e, d);
      }
    }
    const wornJacketGeo = new THREE.BufferGeometry();
    wornJacketGeo.setAttribute('position', new THREE.BufferAttribute(jPos, 3));
    wornJacketGeo.setAttribute('uv', new THREE.BufferAttribute(jUv, 2));
    wornJacketGeo.setIndex(jIdx);
    wornJacketGeo.computeVertexNormals();
    const wornJacketWrap = new THREE.Group();
    wornJacketWrap.scale.set(1 / 0.90, 1 / 0.99, 1 / 0.96);
    const wornJacketMesh = new THREE.Mesh(wornJacketGeo, mechJacketMat);
    wornJacketMesh.castShadow = true;
    wornJacketMesh.receiveShadow = true;
    const wornJacketCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.094, 0.018, 8, 22, Math.PI * 1.48),
      mechJacketMat,
    );
    wornJacketCollar.rotation.x = Math.PI * 0.48;
    wornJacketCollar.rotation.z = Math.PI * 0.76;
    wornJacketCollar.position.set(0, 0.340, -0.006);
    wornJacketWrap.add(wornJacketMesh, wornJacketCollar);
    mBodyG.add(wornJacketWrap);
    mechJacketWornParts.push(wornJacketWrap);

    // Back-Slung Draped Jacket Group (visible ONLY when jacketSlungOnBack === true!)
    const backJacket = new THREE.Group();
    const backDrape = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 16, 14),
      mechJacketMat,
    );
    backDrape.scale.set(0.96, 1.38, 0.46);
    backDrape.position.set(0.036, 0.14, -0.175);
    backDrape.rotation.set(0.08, 0.06, -0.22);
    backDrape.castShadow = true;

    const shoulderSling = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.092, 0.338, 0.012),
          new THREE.Vector3(0.106, 0.352, -0.075),
          new THREE.Vector3(0.072, 0.255, -0.155),
          new THREE.Vector3(-0.025, 0.095, -0.185),
        ]),
        16,
        0.034,
        10,
        false,
      ),
      mechJacketMat,
    );
    shoulderSling.castShadow = true;

    const danglingSleeveL = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.055, 0.185, -0.175),
          new THREE.Vector3(-0.095, 0.065, -0.195),
          new THREE.Vector3(-0.075, -0.045, -0.188),
        ]),
        12,
        0.036,
        10,
        false,
      ),
      mechJacketMat,
    );
    const danglingSleeveR = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.105, 0.225, -0.165),
          new THREE.Vector3(0.132, 0.095, -0.188),
          new THREE.Vector3(0.108, -0.028, -0.182),
        ]),
        12,
        0.036,
        10,
        false,
      ),
      mechJacketMat,
    );
    const redLiningFold = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.024), mechRedAccentMat);
    redLiningFold.position.set(0.042, 0.145, -0.135);
    redLiningFold.rotation.z = -0.22;
    backJacket.add(backDrape, shoulderSling, danglingSleeveL, danglingSleeveR, redLiningFold);
    backJacket.visible = false;
    mBodyG.add(backJacket);
    mechJacketBackGroup = backJacket;

    // Arms: Red Rolled Inner Upper Sleeves + Toggleable Black Jacket Outer Sleeves + Bare Forearms + Black-Red Gloves
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;

      const armG = addPart(armPivot, new THREE.Group());
      // Red rolled inner sleeve (visible when jacket is slung on back)
      const redShoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mechRedMat);
      const redUpperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.158, 14), mechRedMat);
      redUpperSleeve.position.y = -0.078;
      const rolledCuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 8, 16), mechRedMat);
      rolledCuff.rotation.x = Math.PI * 0.5;
      rolledCuff.position.y = -0.150;
      const armStrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.008, 6, 16), mechHarnessMat);
      armStrapBand.rotation.x = Math.PI * 0.5;
      armStrapBand.position.y = -0.128;
      armG.add(redShoulderCap, redUpperSleeve, rolledCuff, armStrapBand);

      // Black outer jacket upper sleeve (hidden when jacketSlungOnBack)
      const jacketUpGroup = addPart(armPivot, new THREE.Group());
      const jShCap = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), mechJacketMat);
      const jUpSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.190, 14), mechJacketMat);
      jUpSleeve.position.y = -0.095;
      jacketUpGroup.add(jShCap, jUpSleeve);
      mechJacketWornParts.push(jacketUpGroup);

      // Forearm: bare skin (when jacket off) vs black jacket forearm (when jacket on), plus permanent black-red glove
      const bareFore = createAnatomicalForearmMesh(anchors.skinMat, side);
      bareFore.visible = false;
      forearmPivot.add(bareFore);
      mechBareForearms.push(bareFore);

      const jacketForeGroup = addPart(forearmPivot, new THREE.Group());
      const jLowSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.172, 14), mechJacketMat);
      jLowSleeve.position.y = -0.086;
      const jRedCuff = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.007, 6, 16), mechRedAccentMat);
      jRedCuff.rotation.x = Math.PI * 0.5;
      jRedCuff.position.y = -0.165;
      jacketForeGroup.add(jLowSleeve, jRedCuff);
      mechJacketWornParts.push(jacketForeGroup);

      const gloveGroup = addPart(forearmPivot, new THREE.Group());
      const gWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.033, 0.032, 12), mechLeatherMat);
      gWrist.position.set(0, -0.180, 0.003);
      const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 6, 12), mechRedAccentMat);
      gStrap.rotation.x = Math.PI * 0.5;
      gStrap.position.set(0, -0.172, 0.003);
      const gPalm = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.046), mechLeatherMat);
      gPalm.position.set(0, -0.204, 0.005);
      const gKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.010, 0.048), mechRedAccentMat);
      gKnuckle.position.set(0, -0.219, 0.005);
      gloveGroup.add(gWrist, gStrap, gPalm, gKnuckle);
    });

    // Black Tactical Cargo Pants + Hanging Webbing Straps + Red Side Inserts
    const mPelvisG = addPart(anchors.pelvisGroup, new THREE.Group());
    const mHipWaist = createAnatomicalPelvisMesh(mechHarnessMat, -0.125, 0.042, 0.014, 28, 12);
    mPelvisG.add(mHipWaist);

    (
      [
        [-1, anchors.leftLegPivot, anchors.leftKneePivot],
        [1, anchors.rightLegPivot, anchors.rightKneePivot],
      ] as const
    ).forEach(([side, hipPivot, kneePivot]) => {
      const thighG = addPart(hipPivot, new THREE.Group());
      const cargoThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.094, 0.285, 18), mechPantsMat);
      cargoThigh.position.y = -0.10;
      cargoThigh.scale.set(1.04, 1, 1.02);
      const thighPouch = makeRoundedBox(0.036, 0.115, 0.088, 0.010, mechHarnessMat);
      thighPouch.position.set(side * 0.084, -0.11, 0.008);
      const pouchRedPatch = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.056, 0.048), mechRedAccentMat);
      pouchRedPatch.position.set(side * 0.100, -0.11, 0.008);
      // Hanging techwear webbing strap
      const hangStrap = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.008), mechLeatherMat);
      hangStrap.position.set(side * 0.098, -0.15, -0.025);
      hangStrap.rotation.z = side * 0.08;
      const hangLoop = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 5, 10), mechHardwareMat);
      hangLoop.position.set(side * 0.107, -0.26, -0.025);
      thighG.add(cargoThigh, thighPouch, pouchRedPatch, hangStrap, hangLoop);

      const shinG = addPart(kneePivot, new THREE.Group());
      const cargoShin = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.072, 0.215, 16), mechPantsMat);
      cargoShin.position.y = -0.085;
      const kneeStrap = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.011, 6, 16), mechHarnessMat);
      kneeStrap.rotation.x = Math.PI * 0.5;
      kneeStrap.position.y = -0.015;
      const redKneeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.095, 0.036), mechRedAccentMat);
      redKneeStrip.position.set(side * 0.068, -0.065, 0.022);
      shinG.add(cargoShin, kneeStrap, redKneeStrip);
    });

    // Red 'M' Cap + Black Tactical Face Mask (on headGroup)
    const mHatG = new THREE.Group();
    mHatG.position.set(0, 0.098, -0.006);
    const mCapCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.174, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mechRedAccentMat,
    );
    mCapCrown.scale.set(1.06, 0.88, 1.02);
    const mCapBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.194, 0.015, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      mechRedAccentMat,
    );
    mCapBrim.position.set(0, 0.012, 0.050);
    mCapBrim.rotation.x = 0.14;
    const mCapPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.125, 0.078),
      new THREE.MeshStandardMaterial({ map: mCapTex, roughness: 0.44 }),
    );
    mCapPanel.position.set(0, 0.066, 0.174);
    mCapPanel.rotation.x = -0.18;

    // Sculpted Black Half-Face Tactical Mask (covers nose bridge, cheeks & jaw cleanly below eyes)
    const maskGeo = new THREE.SphereGeometry(
      0.163,
      18,
      10,
      Math.PI * 0.5 - 0.62,
      1.24,
      Math.PI * 0.52,
      Math.PI * 0.40,
    );
    const maskMesh = new THREE.Mesh(maskGeo, mechHarnessMat);
    maskMesh.position.set(0, -0.104, 0.006);
    maskMesh.scale.set(0.95, 0.94, 1.02);
    maskMesh.castShadow = true;
    ([-1, 1] as const).forEach((s) => {
      const earLoop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 5, 12), mechHarnessMat);
      earLoop.rotation.y = Math.PI * 0.5;
      earLoop.position.set(s * 0.146, -0.118, 0.002);
      mHatG.add(earLoop);
    });

    mHatG.add(mCapCrown, mCapBrim, mCapPanel, maskMesh);
    mHatG.visible = false;
    anchors.headGroup.add(mHatG);
    specialMechanicHat = mHatG;

    // Heavy Black Lace-Up Combat Boots (on leftAnklePivot & rightAnklePivot)
    ([anchors.leftAnklePivot, anchors.rightAnklePivot] as const).forEach((pivot) => {
      const boot = new THREE.Group();
      const sole = makeRoundedBox(0.118, 0.042, 0.228, 0.014, mechHarnessMat);
      sole.position.set(0, -0.090, 0.022);
      const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), mechLeatherMat);
      vamp.scale.set(1.0, 0.80, 1.40);
      vamp.position.set(0, -0.046, 0.052);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.054, 0.172, 14), mechLeatherMat);
      shaft.position.set(0, 0.010, -0.012);
      const topStrap = new THREE.Mesh(new THREE.TorusGeometry(0.059, 0.008, 6, 14), mechHarnessMat);
      topStrap.rotation.x = Math.PI * 0.5;
      topStrap.position.set(0, 0.064, -0.012);
      const midStrap = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.007, 6, 14), mechHarnessMat);
      midStrap.rotation.x = Math.PI * 0.5;
      midStrap.position.set(0, 0.014, -0.012);
      const heelRedTab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.030, 0.016), mechRedAccentMat);
      heelRedTab.position.set(0, 0.088, -0.066);
      boot.add(sole, vamp, shaft, topStrap, midStrap, heelRedTab);
      boot.scale.set(0.86, 0.98, 0.90);
      boot.visible = false;
      pivot.add(boot);
      specialMechanicBootPairs.push(boot);
    });
  }

  // ------------------------------------------------------------------
  // 3. SIX 3D HATS (mounted on headGroup)
  // ------------------------------------------------------------------
  const hatGroups: Record<string, THREE.Group> = {};
  const registerHat = (id: string, group: THREE.Group) => {
    // Fit every hat snugly onto Meryem's natural proportioned head (headRadius = 0.160)
    group.scale.multiplyScalar(0.95);
    group.position.y = group.position.y * 0.96 + 0.005;
    group.position.z -= 0.003;
    group.visible = false;
    anchors.headGroup.add(group);
    hatGroups[id] = group;
  };

  // HAT 1: Pink Floral Sunhat
  {
    const g = new THREE.Group();
    g.position.set(0, 0.115, -0.006);
    const prim = regMat('hat', 0xf7a4c4, { role: 'primary', roughness: 0.56, side: THREE.DoubleSide });
    const acc = regMat('hat', 0xfff5fa, { role: 'accent', roughness: 0.52 });

    const brim = makeLatheContour([[0.185, 0.0], [0.275, -0.018], [0.335, -0.032]], prim, 28, 1.04, 1.02);
    const crown = makeLatheContour([[0.188, 0.0], [0.178, 0.088], [0.125, 0.145], [0.01, 0.155]], prim, 24, 1.04, 0.98);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.194, 0.044, 24), acc);
    band.scale.set(1.04, 1, 0.98);
    band.position.y = 0.025;
    const bow = makeBow(acc, 1.65);
    bow.position.set(0.08, 0.025, 0.185);
    bow.rotation.y = 0.36;
    g.add(brim, crown, band, bow);
    [-0.9, -0.45, 0.0, 0.55, 1.1].forEach((a) => {
      const fl = makeFlowerMesh(0.016, acc, pinkBlushMat);
      fl.position.set(Math.sin(a) * 0.27, -0.012, Math.cos(a) * 0.27);
      fl.rotation.x = -Math.PI * 0.38;
      g.add(fl);
    });
    registerHat('pink_floral_sunhat', g);
  }

  // HAT 2: Cream Plaid Beret
  {
    const g = new THREE.Group();
    g.position.set(-0.015, 0.118, -0.012);
    g.rotation.z = 0.16;
    const prim = regMat('hat', 0xfbf2e8, { role: 'primary', roughness: 0.72 });
    const acc = regMat('hat', 0x6f4a37, { role: 'accent', roughness: 0.68, map: getTartanPlaidTexture('#6f4a37', '#3a2217', '#e7d5be') });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.174, 0.024, 8, 24), prim);
    band.rotation.x = Math.PI / 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.215, 22, 14), prim);
    puff.scale.set(1.10, 0.48, 1.06);
    puff.position.y = 0.055;
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.024, 4, 6), prim);
    stem.position.set(0, 0.162, 0);
    const bow = makeBow(acc, 1.25);
    bow.position.set(0.12, 0.032, 0.155);
    bow.rotation.y = 0.65;
    g.add(band, puff, stem, bow);
    registerHat('cream_plaid_beret', g);
  }

  // HAT 3: Kitty Ear Beanie with ties & poms
  {
    const g = new THREE.Group();
    g.position.set(0, 0.088, -0.008);
    const prim = regMat('hat', 0xfdf8fb, { role: 'primary', roughness: 0.76 });
    const acc = regMat('hat', 0xf9a8d4, { role: 'accent', roughness: 0.62 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.188, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), prim);
    dome.scale.set(1.06, 0.88, 0.99);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.024, 8, 24), prim);
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(1.05, 0.98, 1);
    cuff.position.y = 0.012;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), acc);
    nose.position.set(0, 0.048, 0.186);
    g.add(dome, cuff, nose);
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.082, 8), prim);
      ear.position.set(s * 0.105, 0.152, 0.01);
      ear.rotation.z = -s * 0.34;
      const inEar = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.052, 6), acc);
      inEar.position.set(s * 0.105, 0.148, 0.028);
      inEar.rotation.z = -s * 0.34;
      const tieBow = makeBow(prim, 0.52);
      tieBow.position.set(s * 0.186, -0.015, 0.015);
      tieBow.rotation.y = s * Math.PI * 0.5;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6), prim);
      cord.position.set(s * 0.190, -0.095, 0.012);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), prim);
      pom.position.set(s * 0.190, -0.172, 0.012);
      g.add(ear, inEar, tieBow, cord, pom);
    });
    registerHat('kitty_beanie', g);
  }

  // HAT 4: Star Witch Hat
  {
    const g = new THREE.Group();
    g.position.set(0, 0.115, -0.008);
    const prim = regMat('hat', 0x2c2438, { role: 'primary', roughness: 0.62, side: THREE.DoubleSide });
    const acc = regMat('hat', 0x8b5cf6, { role: 'accent', roughness: 0.50 });
    const brim = makeLatheContour([[0.18, 0.0], [0.30, -0.018], [0.36, -0.025]], prim, 28, 1.04, 1.02);
    const coneGeo = new THREE.ConeGeometry(0.185, 0.36, 20, 10);
    const pos = coneGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = (py + 0.18) / 0.36;
      pos.setX(i, pos.getX(i) + t * t * 0.11);
      pos.setZ(i, pos.getZ(i) - t * t * 0.06);
      if (t > 0.78) pos.setY(i, py - (t - 0.78) * 0.28);
    }
    coneGeo.computeVertexNormals();
    const cone = new THREE.Mesh(coneGeo, prim);
    cone.position.y = 0.175;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.188, 0.045, 22), acc);
    band.position.y = 0.024;
    const bow = makeBow(acc, 1.35);
    bow.position.set(0.075, 0.025, 0.185);
    bow.rotation.y = 0.35;
    const frontStar = makeStarMesh(0.038, 0.008, goldMat);
    frontStar.position.set(-0.01, 0.036, 0.188);
    const tipStar = makeStarMesh(0.024, 0.006, goldMat);
    tipStar.position.set(0.11, 0.25, -0.06);
    g.add(brim, cone, band, bow, frontStar, tipStar);
    registerHat('star_witch_hat', g);
  }

  // HAT 5: Sunflower Straw Hat
  {
    const g = new THREE.Group();
    g.position.set(0, 0.115, -0.006);
    const prim = regMat('hat', 0xffffff, { role: 'primary', roughness: 0.78, map: getStrawWeaveTexture(), side: THREE.DoubleSide });
    const acc = regMat('hat', 0x5d3b27, { role: 'accent', roughness: 0.65 });
    const brim = makeLatheContour([[0.185, 0.0], [0.28, -0.015], [0.34, -0.028]], prim, 28, 1.04, 1.02);
    const crown = makeLatheContour([[0.188, 0.0], [0.172, 0.092], [0.120, 0.145], [0.01, 0.155]], prim, 24, 1.04, 0.98);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.194, 0.038, 22), acc);
    band.position.y = 0.022;
    const bow = makeBow(acc, 1.35);
    bow.position.set(0.08, 0.022, 0.185);
    bow.rotation.y = 0.35;
    const sfMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const sunflower = makeFlowerMesh(0.024, sfMat, woodBrownMat);
    sunflower.position.set(-0.04, 0.038, 0.192);
    g.add(brim, crown, band, bow, sunflower);
    registerHat('sunflower_straw_hat', g);
  }

  // HAT 6: Fluffy Plush Bear Hat
  {
    const g = new THREE.Group();
    g.position.set(0, 0.088, -0.008);
    const prim = regMat('hat', 0xfff9fc, { role: 'primary', roughness: 0.85 });
    const acc = regMat('hat', 0x9c6c52, { role: 'accent', roughness: 0.68 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.196, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), prim);
    dome.scale.set(1.06, 0.88, 1.00);
    const furRim = new THREE.Mesh(new THREE.TorusGeometry(0.184, 0.034, 10, 24), prim);
    furRim.rotation.x = Math.PI / 2;
    furRim.position.y = 0.015;
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), acc);
    muzzle.scale.set(1.1, 0.85, 0.5);
    muzzle.position.set(0, 0.068, 0.192);
    g.add(dome, furRim, muzzle);
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), prim);
      ear.position.set(s * 0.132, 0.155, 0.0);
      const inEar = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), pinkBlushMat);
      inEar.position.set(s * 0.132, 0.155, 0.034);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), prim);
      cord.position.set(s * 0.192, -0.095, 0.012);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.030, 10, 8), prim);
      pom.position.set(s * 0.192, -0.175, 0.012);
      g.add(ear, inEar, cord, pom);
    });
    registerHat('bear_plush_hat', g);
  }

  // ------------------------------------------------------------------
  // 4. FIVE 3D FOREARM HANDBAGS (hooked cleanly onto leftForearmPivot)
  // ------------------------------------------------------------------
  const bagGroups: Record<string, THREE.Group> = {};
  const registerBag = (id: string, primHex: number, accHex: number, buildBody: (g: THREE.Group, prim: THREE.MeshStandardMaterial, acc: THREE.MeshStandardMaterial) => void) => {
    const rootBag = new THREE.Group();
    // Hook strap neatly around forearm crook at y = -0.085, hanging down slightly outward
    rootBag.position.set(-0.038, -0.090, 0.012);
    rootBag.rotation.set(0.08, 0.25, -0.14);
    rootBag.scale.setScalar(0.90);

    const prim = regMat('bag', primHex, { role: 'primary', roughness: 0.48 });
    const acc = regMat('bag', accHex, { role: 'accent', roughness: 0.50 });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.011, 8, 18, Math.PI * 1.15), prim);
    handle.rotation.y = Math.PI / 2;
    handle.position.set(0, -0.025, 0);
    const bodyMount = new THREE.Group();
    bodyMount.position.set(0, -0.138, 0);
    buildBody(bodyMount, prim, acc);
    rootBag.add(handle, bodyMount);

    rootBag.visible = false;
    anchors.leftForearmPivot.add(rootBag);
    bagGroups[id] = rootBag;
  };

  registerBag('pink_bunny_bag', 0xf9b4cf, 0xfff6fa, (g, prim, acc) => {
    const body = makeRoundedBox(0.082, 0.115, 0.155, 0.018, prim);
    const flap = makeRoundedBox(0.088, 0.055, 0.152, 0.014, prim);
    flap.position.y = 0.032;
    const bow = makeBow(acc, 0.82, pinkBlushMat);
    bow.rotation.y = -Math.PI / 2;
    bow.position.set(-0.048, 0.012, 0);
    const charm = makePlushCharm('bunny', acc, darkDetailMat, pinkBlushMat);
    charm.rotation.y = -Math.PI / 2;
    charm.position.set(-0.042, -0.028, 0.072);
    g.add(body, flap, bow, charm);
  });

  registerBag('cream_kitty_bag', 0xfff5f8, 0xf48fb1, (g, prim, acc) => {
    const body = makeRoundedBox(0.082, 0.112, 0.156, 0.020, prim);
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.042, 6), prim);
      ear.position.set(0, 0.068, s * 0.045);
      g.add(ear);
    });
    const bow = makeBow(acc, 0.62);
    bow.rotation.y = -Math.PI / 2;
    bow.position.set(-0.045, 0.044, -0.035);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), goldMat);
    bell.position.set(-0.046, -0.048, 0);
    const pawCharm = makePlushCharm('paw', prim, darkDetailMat, acc);
    pawCharm.rotation.y = -Math.PI / 2;
    pawCharm.position.set(-0.042, -0.025, 0.078);
    g.add(body, bow, bell, pawCharm);
  });

  registerBag('lavender_star_bag', 0xc4a5f7, 0xfde68a, (g, prim, acc) => {
    const body = makeRoundedBox(0.082, 0.115, 0.156, 0.018, prim);
    const bow = makeBow(prim, 0.85);
    bow.rotation.y = -Math.PI / 2;
    bow.position.set(-0.048, 0.022, 0);
    const star = makeStarMesh(0.020, 0.006, acc);
    star.rotation.y = -Math.PI / 2;
    star.position.set(-0.048, -0.020, 0);
    const charmStar = makeStarMesh(0.016, 0.005, acc);
    charmStar.rotation.y = -Math.PI / 2;
    charmStar.position.set(-0.042, -0.035, 0.075);
    g.add(body, bow, star, charmStar);
  });

  registerBag('bear_plaid_bag', 0xf9ebd8, 0x724934, (g, prim, _acc) => {
    const plaid = regMat('bag', 0xffffff, { role: 'accent', roughness: 0.66, map: getTartanPlaidTexture('#724934', '#3b2419', '#f2dfc8') });
    const body = makeRoundedBox(0.082, 0.115, 0.156, 0.018, plaid);
    const topFlap = makeRoundedBox(0.086, 0.056, 0.150, 0.016, prim);
    topFlap.position.y = 0.034;
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 6), prim);
      ear.position.set(0, 0.068, s * 0.048);
      g.add(ear);
    });
    const bow = makeBow(woodBrownMat, 0.72);
    bow.rotation.y = -Math.PI / 2;
    bow.position.set(-0.048, 0.008, 0);
    const bearCharm = makePlushCharm('bear', new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.72 }), darkDetailMat, prim);
    bearCharm.rotation.y = -Math.PI / 2;
    bearCharm.position.set(-0.042, -0.032, 0.075);
    g.add(body, topFlap, bow, bearCharm);
  });

  registerBag('gothic_cross_bag', 0x221f26, 0xcbd5e1, (g, prim, acc) => {
    const body = makeRoundedBox(0.080, 0.112, 0.152, 0.016, prim);
    const bow = makeBow(prim, 0.80, acc);
    bow.rotation.y = -Math.PI / 2;
    bow.position.set(-0.046, 0.018, 0);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.038, 0.008), acc);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.008, 0.024), acc);
    vBar.position.set(-0.048, -0.028, 0);
    hBar.position.set(-0.048, -0.020, 0);
    g.add(body, bow, vBar, hBar);
  });

  // ------------------------------------------------------------------
  // 5. SIX GLOSSY 3D RAINCOATS (body + sleeves + detachable/foldable hood!)
  // ------------------------------------------------------------------
  interface RaincoatVisualBundle {
    id: string;
    bodyMeshes: THREE.Object3D[];
    hoodUpGroup: THREE.Group;
    hoodDownGroup: THREE.Group;
  }
  const raincoatBundles: Record<string, RaincoatVisualBundle> = {};

  const buildRaincoat = (
    id: string,
    primHex: number,
    accHex: number,
    decorate: (
      ctx: {
        bodyG: THREE.Group;
        pelvisG: THREE.Group;
        hoodUp: THREE.Group;
        prim: THREE.MeshStandardMaterial;
        acc: THREE.MeshStandardMaterial;
      },
    ) => void,
  ) => {
    const prim = regMat('raincoat', primHex, {
      role: 'primary',
      roughness: 0.22,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });
    const acc = regMat('raincoat', accHex, {
      role: 'accent',
      roughness: 0.42,
      side: THREE.DoubleSide,
    });

    const bodyMeshes: THREE.Object3D[] = [];
    const bodyG = new THREE.Group();
    bodyG.scale.set(0.92, 0.99, 0.98);
    anchors.bodyGroup.add(bodyG);
    bodyMeshes.push(bodyG);

    // Glossy flared A-line vinyl coat upper bodice
    const coatTop = makeLatheContour(
      [
        [0.194, -0.26],
        [0.186, -0.10],
        [0.178, 0.14],
        [0.162, 0.28],
        [0.112, 0.365],
        [0.054, 0.40],
      ],
      prim,
      24,
      1.09,
      0.83,
    );
    const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.58, 0.010), acc);
    zipLine.position.set(0, 0.06, 0.158);
    const coatDeltoid = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.26, 8, 14), prim);
    coatDeltoid.rotation.z = Math.PI / 2;
    coatDeltoid.scale.set(0.90, 1.0, 0.94);
    coatDeltoid.position.set(0, 0.285, 0);
    bodyG.add(coatTop, zipLine, coatDeltoid);

    // Lower flared raincoat skirt attached to pelvisGroup so walking moves skirt smoothly
    const pelvisG = new THREE.Group();
    pelvisG.scale.set(0.95, 0.99, 1.06);
    anchors.pelvisGroup.add(pelvisG);
    bodyMeshes.push(pelvisG);
    const lowerFlare = makeLatheContour(
      [
        [0.295, -0.22],
        [0.242, -0.10],
        [0.198, 0.05],
      ],
      prim,
      24,
      1.08,
      0.86,
    );
    const hemStripe = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.010, 6, 24), acc);
    hemStripe.rotation.x = Math.PI / 2;
    hemStripe.scale.set(1.08, 0.86, 1);
    hemStripe.position.y = -0.20;
    pelvisG.add(lowerFlare, hemStripe);

    // Pockets on lower front left/right
    ([-1, 1] as const).forEach((side) => {
      const pocket = makeRoundedBox(0.082, 0.088, 0.020, 0.012, acc);
      pocket.position.set(side * 0.115, -0.075, 0.168);
      pocket.rotation.y = side * 0.32;
      pelvisG.add(pocket);
    });
    registerDynamicSkirt(pelvisG, 0.26, 0.048);

    // Vinyl Raincoat Sleeves on left/right arm pivots
    ([-1, 1] as const).forEach((side) => {
      const armPivot = side === -1 ? anchors.leftArmPivot : anchors.rightArmPivot;
      const forearmPivot = side === -1 ? anchors.leftForearmPivot : anchors.rightForearmPivot;
      const aG = new THREE.Group();
      aG.scale.set(0.86, 1.0, 0.86);
      armPivot.add(aG);
      bodyMeshes.push(aG);
      const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), prim);
      const upSl = makeLatheContour([[0.068, -0.185], [0.072, 0]], prim, 14);
      const elb = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), prim);
      elb.position.y = -0.185;
      aG.add(shCap, upSl, elb);

      const fG = new THREE.Group();
      fG.scale.set(0.86, 1.0, 0.86);
      forearmPivot.add(fG);
      bodyMeshes.push(fG);
      const loSl = makeLatheContour([[0.052, -0.172], [0.074, -0.11], [0.066, 0]], prim, 14);
      const cuffBow = makeBow(acc, 0.52);
      cuffBow.position.set(side * 0.052, -0.155, 0.015);
      cuffBow.rotation.y = side * 0.5;
      fG.add(loSl, cuffBow);
    });

    // Hood Up (on headGroup, hides cleanly if a hat is worn)
    const hoodUp = new THREE.Group();
    hoodUp.scale.setScalar(0.96);
    hoodUp.position.set(0, 0.008, -0.004);
    const hoodDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.208, 22, 16, -Math.PI * 0.12, Math.PI * 1.24, 0, Math.PI * 0.68),
      prim,
    );
    hoodDome.rotation.y = Math.PI;
    hoodDome.scale.set(1.06, 1.02, 1.04);
    hoodDome.position.set(0, 0.015, -0.025);
    const hoodBrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.194, 0.024, 8, 24, Math.PI * 1.25),
      prim,
    );
    hoodBrim.rotation.z = -Math.PI * 0.12;
    hoodBrim.position.set(0, 0.012, 0.068);
    hoodUp.add(hoodDome, hoodBrim);
    anchors.headGroup.add(hoodUp);

    // Hood Down fallback (folded on upper back whenever player also wears a hat!)
    const hoodDown = new THREE.Group();
    const folded = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 12), prim);
    folded.scale.set(1.14, 0.56, 0.68);
    folded.position.set(0, 0.305, -0.116);
    folded.rotation.x = 0.24;
    hoodDown.add(folded);
    bodyG.add(hoodDown);

    decorate({ bodyG, pelvisG, hoodUp, prim, acc });

    bodyMeshes.forEach((m) => (m.visible = false));
    hoodUp.visible = false;
    hoodDown.visible = false;
    raincoatBundles[id] = { id, bodyMeshes, hoodUpGroup: hoodUp, hoodDownGroup: hoodDown };
  };

  // Raincoat 1: Bunny Pink
  buildRaincoat('bunny_pink', 0xf9a8c9, 0xfff7fb, ({ pelvisG, hoodUp, prim, acc }) => {
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.14, 6, 10), prim);
      ear.position.set(s * 0.145, 0.14, -0.01);
      ear.rotation.z = s * 0.55;
      ear.rotation.x = 0.18;
      hoodUp.add(ear);
    });
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), acc);
    tail.position.set(0, -0.08, -0.22);
    pelvisG.add(tail);
  });

  // Raincoat 2: Kitty White
  buildRaincoat('kitty_white', 0xfff8fc, 0xf49ec1, ({ bodyG, hoodUp, prim, acc }) => {
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.088, 8), prim);
      ear.position.set(s * 0.125, 0.185, -0.02);
      ear.rotation.z = -s * 0.28;
      hoodUp.add(ear);
    });
    const hoodBow = makeBow(acc, 0.92);
    hoodBow.position.set(0.11, 0.16, 0.04);
    hoodBow.rotation.z = -0.35;
    hoodUp.add(hoodBow);
    const backBow = makeBow(acc, 1.55);
    backBow.position.set(0, -0.14, -0.162);
    backBow.rotation.y = Math.PI;
    bodyG.add(backBow);
  });

  // Raincoat 3: Star Lavender
  buildRaincoat('star_lavender', 0xb794f4, 0xfef08a, ({ bodyG, hoodUp, prim, acc }) => {
    ([-1, 1] as const).forEach((s) => {
      const hStar = makeStarMesh(0.034, 0.008, acc);
      hStar.position.set(s * 0.11, 0.16, 0.11);
      hoodUp.add(hStar);
    });
    const hoodBackBow = makeBow(prim, 1.35);
    hoodBackBow.position.set(0, 0.05, -0.23);
    hoodBackBow.rotation.y = Math.PI;
    const starTail = makeStarMesh(0.028, 0.006, acc);
    starTail.position.set(0, -0.06, -0.235);
    hoodUp.add(hoodBackBow, starTail);
    const chestStar = makeStarMesh(0.030, 0.006, acc);
    chestStar.position.set(0.045, 0.16, 0.155);
    bodyG.add(chestStar);
  });

  // Raincoat 4: Gothic Bear
  buildRaincoat('gothic_bear', 0x292430, 0x9333ea, ({ bodyG, hoodUp, prim, acc }) => {
    ([-1, 1] as const).forEach((s) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), prim);
      ear.position.set(s * 0.135, 0.178, -0.02);
      const bow = makeBow(acc, 0.72);
      bow.position.set(s * 0.115, 0.145, 0.045);
      bow.rotation.z = -s * 0.35;
      hoodUp.add(ear, bow);
    });
    const backBow = makeBow(acc, 1.55);
    backBow.position.set(0, -0.14, -0.162);
    backBow.rotation.y = Math.PI;
    bodyG.add(backBow);
  });

  // Raincoat 5: Bee Yellow (with wings & antennae!)
  buildRaincoat('bee_yellow', 0xfde68a, 0x78350f, ({ bodyG, pelvisG, hoodUp, acc }) => {
    ([-1, 1] as const).forEach((s) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.09, 6), acc);
      stem.position.set(s * 0.085, 0.215, 0.0);
      stem.rotation.z = -s * 0.28;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), acc);
      tip.position.set(s * 0.105, 0.258, 0.0);
      hoodUp.add(stem, tip);

      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), sheerWingMat);
      wing.scale.set(1.35, 0.72, 0.12);
      wing.position.set(s * 0.14, 0.08, -0.185);
      wing.rotation.y = s * 0.35;
      wing.rotation.z = s * 0.22;
      bodyG.add(wing);
    });
    const stingerTail = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), acc);
    stingerTail.scale.set(0.9, 1.25, 0.9);
    stingerTail.position.set(0, -0.08, -0.22);
    const backBow = makeBow(acc, 1.1);
    backBow.position.set(0, 0.02, -0.165);
    backBow.rotation.y = Math.PI;
    pelvisG.add(stingerTail);
    bodyG.add(backBow);
  });

  // Raincoat 6: Frog Mint (big frog eyes + back leaf!)
  buildRaincoat('frog_mint', 0xb5e8d5, 0x4d7c0f, ({ bodyG, hoodUp, prim, acc }) => {
    ([-1, 1] as const).forEach((s) => {
      const eyeBump = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), prim);
      eyeBump.position.set(s * 0.105, 0.185, 0.045);
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), whiteClothMat);
      sclera.position.set(s * 0.105, 0.188, 0.075);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), darkDetailMat);
      pupil.position.set(s * 0.105, 0.188, 0.092);
      hoodUp.add(eyeBump, sclera, pupil);
    });
    const leafCape = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.24, 6), acc);
    leafCape.scale.set(1.1, 1.0, 0.24);
    leafCape.position.set(0, 0.04, -0.168);
    leafCape.rotation.x = Math.PI - 0.12;
    bodyG.add(leafCape);
  });

  // ------------------------------------------------------------------
  // 6. SIX KNEE-HIGH SOCKS (mounted on legs, smoothly hugging bare shins)
  // ------------------------------------------------------------------
  const sockGroups: Record<string, THREE.Object3D[]> = {};
  const buildSocks = (
    id: string,
    primHex: number,
    accHex: number,
    opts?: { map?: THREE.Texture; decor?: (kneeG: THREE.Group, hipG: THREE.Group, prim: THREE.MeshStandardMaterial, acc: THREE.MeshStandardMaterial) => void },
  ) => {
    const prim = regMat('socks', primHex, { role: 'primary', roughness: 0.72, map: opts?.map ?? null });
    const acc = regMat('socks', accHex, { role: 'accent', roughness: 0.64 });
    const objs: THREE.Object3D[] = [];

    (
      [
        [-1, anchors.leftLegPivot, anchors.leftKneePivot],
        [1, anchors.rightLegPivot, anchors.rightKneePivot],
      ] as const
    ).forEach(([side, hipP, kneeP]) => {
      const hipG = new THREE.Group();
      const kneeG = new THREE.Group();
      hipP.add(hipG);
      kneeP.add(kneeG);
      objs.push(hipG, kneeG);

      // Anatomically sculpted knee-high sock hugging Meryem's actual knee & calf (baldır) curve cleanly
      const thighSock = createAnatomicalThighMesh(prim, side, 0.0032, -0.188, -0.106, 22, 8);
      const cuffPts: THREE.Vector3[] = [];
      for (let i = 0; i < 24; i++) {
        const theta = (i / 24 - 0.5) * Math.PI * 2;
        const p = new THREE.Vector3();
        sampleAnatomicalThigh(-0.108, theta, side, p, 0.0052);
        cuffPts.push(p);
      }
      const topTrim = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cuffPts, true), 40, 0.0052, 7, true),
        acc,
      );
      hipG.add(thighSock, topTrim);

      const shinSock = createAnatomicalShinMesh(prim, side, 0.0032, -0.176, 0.014, 24, 16);
      kneeG.add(shinSock);

      // Keep existing sock decor bows/hearts neatly scaled close to the anterior knee/shin surface
      const decorHip = new THREE.Group();
      decorHip.scale.set(0.86, 1.0, 0.86);
      const decorKnee = new THREE.Group();
      decorKnee.scale.set(0.82, 1.0, 0.80);
      hipG.add(decorHip);
      kneeG.add(decorKnee);
      opts?.decor?.(decorKnee, decorHip, prim, acc);
    });

    objs.forEach((o) => (o.visible = false));
    sockGroups[id] = objs;
  };

  buildSocks('white_pink_bow', 0xfff6fa, 0xf48fb1, {
    decor: (kneeG, hipG, _p, acc) => {
      const bow = makeBow(acc, 0.56);
      bow.position.set(0, -0.115, 0.064);
      const heart = makeHeartMesh(0.012, acc);
      heart.position.set(0, -0.05, 0.054);
      hipG.add(bow);
      kneeG.add(heart);
    },
  });

  buildSocks('pink_kitty_stripe', 0xffffff, 0xf48fb1, {
    map: getPinkStripeSockTexture(),
    decor: (_kneeG, hipG, _p, acc) => {
      const cat = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), whiteClothMat);
      cat.scale.set(1.15, 0.9, 0.55);
      cat.position.set(0, -0.12, 0.060);
      const bow = makeBow(acc, 0.35);
      bow.position.set(0.014, -0.105, 0.064);
      hipG.add(cat, bow);
    },
  });

  buildSocks('black_garter_heart', 0x262129, 0xa855f7, {
    decor: (kneeG, hipG, prim, acc) => {
      const garterStrap = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.008, 6, 16), prim);
      garterStrap.rotation.x = Math.PI / 2;
      garterStrap.position.y = -0.075;
      const gHeart = makeHeartMesh(0.014, acc);
      gHeart.position.set(0, -0.075, 0.068);
      const gBow = makeBow(prim, 0.55, acc);
      gBow.position.set(0, -0.115, 0.064);
      const shinHeart = makeHeartMesh(0.011, acc);
      shinHeart.position.set(0, -0.05, 0.054);
      hipG.add(garterStrap, gHeart, gBow);
      kneeG.add(shinHeart);
    },
  });

  buildSocks('cream_blue_pom', 0xfcf7fc, 0x93c5fd, {
    decor: (kneeG, hipG, prim, acc) => {
      const bow = makeBow(acc, 0.58);
      bow.position.set(0, -0.115, 0.064);
      const pomL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), prim);
      pomL.position.set(-0.014, -0.155, 0.066);
      const pomR = pomL.clone();
      pomR.position.x = 0.014;
      const ankRuf = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 6, 14), prim);
      ankRuf.rotation.x = Math.PI / 2;
      ankRuf.position.y = -0.145;
      hipG.add(bow, pomL, pomR);
      kneeG.add(ankRuf);
    },
  });

  buildSocks('lavender_lace_up', 0xfdf8ff, 0xb392f0, {
    decor: (kneeG, hipG, _p, acc) => {
      [-0.035, -0.085, -0.135].forEach((yy) => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.006, 6, 14), acc);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = yy;
        kneeG.add(rib);
      });
      const bow = makeBow(acc, 0.54);
      bow.position.set(0, -0.135, 0.056);
      const topBow = makeBow(acc, 0.42);
      topBow.position.set(0, -0.115, 0.062);
      kneeG.add(bow);
      hipG.add(topBow);
    },
  });

  buildSocks('bear_paw_cream', 0xfaeee2, 0x6f4a37, {
    decor: (kneeG, hipG, _p, acc) => {
      const bear = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), acc);
      bear.scale.set(1.12, 0.92, 0.55);
      bear.position.set(0, -0.12, 0.060);
      const paw = makePlushCharm('paw', acc, darkDetailMat, whiteClothMat);
      paw.scale.setScalar(0.55);
      paw.position.set(0, -0.055, 0.052);
      hipG.add(bear);
      kneeG.add(paw);
    },
  });

  // ------------------------------------------------------------------
  // 7. SIX 3D PLATFORM SHOES (mounted on leftAnklePivot & rightAnklePivot)
  // ------------------------------------------------------------------
  const shoeGroups: Record<string, THREE.Group[]> = {};
  const buildShoes = (
    id: string,
    primHex: number,
    accHex: number,
    opts?: {
      soleHex?: number;
      tallCuff?: boolean;
      decor?: (shoe: THREE.Group, prim: THREE.MeshStandardMaterial, acc: THREE.MeshStandardMaterial) => void;
    },
  ) => {
    const prim = regMat('shoes', primHex, { role: 'primary', roughness: 0.46 });
    const acc = regMat('shoes', accHex, { role: 'accent', roughness: 0.48 });
    const soleMat = opts?.soleHex
      ? new THREE.MeshStandardMaterial({ color: opts.soleHex, roughness: 0.56 })
      : prim;
    const pair: THREE.Group[] = [];

    ([-1, 1] as const).forEach((side, idx) => {
      const pivot = idx === 0 ? anchors.leftAnklePivot : anchors.rightAnklePivot;
      const shoe = new THREE.Group();

      // Chunky platform sole flush to ground (bottom y = -0.110)
      const sole = makeRoundedBox(0.118, 0.044, 0.225, 0.018, soleMat);
      sole.position.set(0, -0.088, 0.022);
      // Rounded toe vamp + sculpted ankle collar
      const vamp = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), prim);
      vamp.scale.set(1.0, 0.80, 1.38);
      vamp.position.set(0, -0.044, 0.052);
      const heelCup = makeRoundedBox(0.104, opts?.tallCuff ? 0.115 : 0.075, 0.125, 0.020, prim);
      heelCup.position.set(0, opts?.tallCuff ? -0.018 : -0.038, -0.024);

      const backBow = makeBow(acc, 0.48);
      backBow.rotation.y = Math.PI;
      backBow.position.set(0, -0.025, -0.088);

      shoe.add(sole, vamp, heelCup, backBow);
      if (opts?.decor) {
        opts.decor(shoe, prim, acc);
      }
      // Subtle wing mirror sign via userData/side parameter if needed
      shoe.userData.side = side;

      // Fit platform shoes cleanly around Meryem's sculpted natural ankles with soles flush at y = -0.105
      shoe.scale.set(0.80, 0.955, 0.86);
      shoe.visible = false;
      pivot.add(shoe);
      pair.push(shoe);
    });
    shoeGroups[id] = pair;
  };

  buildShoes('pink_mary_jane', 0xfff7fb, 0xf9a8d4, {
    decor: (shoe, _p, acc) => {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.008, 6, 14), acc);
      strap.rotation.x = Math.PI * 0.42;
      strap.position.set(0, -0.015, 0.015);
      const frontBow = makeBow(acc, 0.56, whiteClothMat);
      frontBow.position.set(0, -0.012, 0.068);
      const heelHeart = makeHeartMesh(0.012, acc);
      heelHeart.rotation.y = Math.PI;
      heelHeart.position.set(0, -0.088, -0.092);
      shoe.add(strap, frontBow, heelHeart);
    },
  });

  buildShoes('white_star_boots', 0xfff9fc, 0xf4a8c8, {
    tallCuff: true,
    decor: (shoe, _p, acc) => {
      const star = makeStarMesh(0.014, 0.005, goldMat);
      star.position.set((shoe.userData.side ?? 1) * 0.056, -0.008, 0.01);
      const heelStar = makeStarMesh(0.014, 0.005, acc);
      heelStar.rotation.y = Math.PI;
      heelStar.position.set(0, -0.088, -0.092);
      [-0.02, -0.04].forEach((ly) => {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.008, 0.014), acc);
        lace.position.set(0, ly, 0.048);
        shoe.add(lace);
      });
      shoe.add(star, heelStar);
    },
  });

  buildShoes('black_gothic_boots', 0x211e24, 0xd1d5db, {
    soleHex: 0x161419,
    tallCuff: true,
    decor: (shoe, _p, acc) => {
      [-0.005, -0.032].forEach((sy) => {
        const buckleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 14), acc);
        buckleStrap.rotation.x = Math.PI / 2;
        buckleStrap.position.set(0, sy, 0.006);
        shoe.add(buckleStrap);
      });
      const heart = makeHeartMesh(0.012, acc);
      heart.position.set(0, -0.018, 0.062);
      shoe.add(heart);
    },
  });

  buildShoes('lavender_flower_platform', 0xd8c3fa, 0xf5eeff, {
    soleHex: 0xfefafc,
    decor: (shoe, prim, acc) => {
      const ankleRuf = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 8, 16), acc);
      ankleRuf.rotation.x = Math.PI / 2;
      ankleRuf.position.set(0, 0.005, -0.01);
      const frontBow = makeBow(prim, 0.56);
      frontBow.position.set(0, -0.014, 0.066);
      const fl = makeFlowerMesh(0.012, acc, prim);
      fl.rotation.y = (shoe.userData.side ?? 1) * Math.PI * 0.5;
      fl.position.set((shoe.userData.side ?? 1) * 0.055, 0.004, 0.005);
      shoe.add(ankleRuf, frontBow, fl);
    },
  });

  buildShoes('bear_paw_sneakers', 0xfaeee3, 0x7c503a, {
    decor: (shoe, prim, acc) => {
      ([-1, 1] as const).forEach((s) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), prim);
        ear.position.set(s * 0.028, 0.022, 0.028);
        shoe.add(ear);
      });
      const bow = makeBow(acc, 0.58);
      bow.position.set(0, -0.012, 0.066);
      const paw = makePlushCharm('paw', prim, darkDetailMat, acc);
      paw.scale.setScalar(0.55);
      paw.position.set(0, -0.088, 0.132);
      shoe.add(bow, paw);
    },
  });

  buildShoes('sky_winged_platform', 0xf6f9ff, 0x9ec5f8, {
    decor: (shoe, prim, acc) => {
      const s = shoe.userData.side ?? 1;
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.065, 6), prim);
      wing.scale.set(0.35, 1.0, 0.85);
      wing.position.set(s * 0.062, 0.006, -0.018);
      wing.rotation.z = -s * 0.65;
      wing.rotation.x = -0.35;
      const frontBow = makeBow(acc, 0.58, goldMat);
      frontBow.position.set(0, -0.012, 0.068);
      shoe.add(wing, frontBow);
    },
  });

  // ------------------------------------------------------------------
  // 8. LIVE APPEARANCE & COLOR + WETNESS CONTROLLER
  // ------------------------------------------------------------------
  const _tmpColor = new THREE.Color();

  const applySlotTint = (
    entries: TintedMaterialEntry[],
    customHex: string | undefined,
    wetShade: number,
  ) => {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (customHex) {
        _tmpColor.set(customHex);
        if (e.role === 'accent') {
          // Harmonically lighten or shift accent against custom primary so details stay rich
          const lum = 0.299 * _tmpColor.r + 0.587 * _tmpColor.g + 0.114 * _tmpColor.b;
          if (lum > 0.58) {
            _tmpColor.lerp(new THREE.Color(0x1f1924), 0.36);
          } else {
            _tmpColor.lerp(new THREE.Color(0xfff5fa), 0.44);
          }
        }
        e.mat.color.copy(_tmpColor);
      } else {
        e.mat.color.setHex(e.defaultHex);
      }
      const shade = e.maxWetShade !== undefined ? Math.max(e.maxWetShade, wetShade) : wetShade;
      e.mat.color.multiplyScalar(shade);
    }
  };

  return {
    update: (selection, colors, wetness, batEquippedInHand = false, jacketSlungOnBack = false) => {
      const wetShade = THREE.MathUtils.lerp(1.0, 0.68, THREE.MathUtils.clamp(wetness, 0, 1));
      const outfit = OUTFIT_CATALOG.find((o) => o.id === selection.outfitId) ?? OUTFIT_CATALOG[0];
      const silhouette: OutfitSilhouette = outfit.silhouette;
      const isSpecialBody = silhouette === 'special' || silhouette === 'special_mechanic';
      const hasRaincoat = selection.raincoatId !== 'none' && Boolean(raincoatBundles[selection.raincoatId]);
      const hasHat = selection.hatId !== 'none' && Boolean(hatGroups[selection.hatId]);
      const hasSocks = selection.sockId !== 'none' && Boolean(sockGroups[selection.sockId]);
      const isClassicBottom = silhouette === 'classic';

      // 1. Toggle classic hoodie + wide-leg jeans vs sculpted dresses & bare skin
      const showClassicHoodie = silhouette === 'classic' && !hasRaincoat;
      anchors.classicHoodieMeshes.forEach((m) => (m.visible = showClassicHoodie));
      anchors.classicArmSleeveMeshes.forEach((m) => (m.visible = silhouette === 'classic' && !hasRaincoat));
      anchors.classicJeansMeshes.forEach((m) => (m.visible = isClassicBottom));

      // Apply classic outfit / custom tint
      if (silhouette === 'classic') {
        const cust = colors.outfit;
        if (cust) {
          anchors.tunicMat.color.set(cust).multiplyScalar(wetShade);
          anchors.cloakMat.color.set(cust).lerp(new THREE.Color(0x334155), 0.45).multiplyScalar(wetShade);
        } else {
          anchors.tunicMat.color.setHex(outfit.tunicHex).multiplyScalar(wetShade);
          anchors.cloakMat.color.setHex(outfit.cloakHex).multiplyScalar(wetShade);
        }
      }

      // 2. Toggle sculpted outfit silhouettes
      let useBareArms = false;
      for (let i = 0; i < outfitBundles.length; i++) {
        const b = outfitBundles[i];
        const active = b.silhouette === silhouette;
        for (let p = 0; p < b.parts.length; p++) {
          b.parts[p].visible = active;
        }
        if (active) {
          if (b.bareArms) useBareArms = true;
          const cust = colors.outfit;
          for (let m = 0; m < b.mats.length; m++) {
            const entry = b.mats[m];
            if (cust) {
              _tmpColor.set(cust);
              if (entry.role === 'accent') {
                const lum = 0.299 * _tmpColor.r + 0.587 * _tmpColor.g + 0.114 * _tmpColor.b;
                if (lum > 0.58) _tmpColor.lerp(new THREE.Color(0x1f1924), 0.38);
                else _tmpColor.lerp(new THREE.Color(0xfff5fa), 0.42);
              }
              entry.mat.color.copy(_tmpColor).multiplyScalar(wetShade);
            } else {
              entry.mat.color.setHex(entry.defaultHex).multiplyScalar(wetShade);
            }
          }
        }
      }

      // If raincoat is on, hide bulky hoodie/sweater torso & arm sleeves underneath so nothing pokes through!
      if (hasRaincoat && silhouette !== 'classic') {
        const activeBundle = outfitBundles.find((b) => b.silhouette === silhouette);
        if (activeBundle) {
          activeBundle.parts.forEach((p) => {
            if (p.parent !== anchors.pelvisGroup) {
              p.visible = false;
            }
          });
        }
        useBareArms = false;
      }

      if (silhouette === 'special_mechanic' && !hasRaincoat) {
        const jacketSlung = Boolean(jacketSlungOnBack);
        mechJacketWornParts.forEach((p) => (p.visible = !jacketSlung));
        mechBareForearms.forEach((p) => (p.visible = jacketSlung));
        if (mechJacketBackGroup) mechJacketBackGroup.visible = jacketSlung;
      } else {
        mechBareForearms.forEach((p) => (p.visible = false));
        if (mechJacketBackGroup) mechJacketBackGroup.visible = false;
      }

      const isMidriffOutfit = (silhouette === 'beach' || silhouette === 'special') && !hasRaincoat;
      const isSweetheartOutfit = (silhouette === 'gothic' || silhouette === 'princess') && !hasRaincoat;
      const needsNeckOnly = !isClassicBottom && !isMidriffOutfit && !isSweetheartOutfit;

      bareSkinMeshes.forEach((m) => (m.visible = !isClassicBottom && !isSpecialBody));
      safetyBrief.visible = !isClassicBottom && !isSpecialBody && silhouette !== 'beach';
      barePelvisMidriffMeshes.forEach((m) => (m.visible = isMidriffOutfit));
      coveredPelvisMeshes.forEach((m) => (m.visible = !isClassicBottom && !isMidriffOutfit && silhouette !== 'special_mechanic'));
      fullBareTorsoMeshes.forEach((m) => (m.visible = isMidriffOutfit));
      upperChestSkin.visible = isSweetheartOutfit;
      raincoatNeck.visible = hasRaincoat || needsNeckOnly;
      bareArmMeshes.forEach((m) => (m.visible = !isClassicBottom && !hasRaincoat && useBareArms));

      // 3. Hats (include Special ensembles' signature caps automatically when hatId === 'none')
      Object.entries(hatGroups).forEach(([id, grp]) => {
        grp.visible = id === selection.hatId;
      });
      if (specialHornedHat) {
        specialHornedHat.visible = silhouette === 'special' && !hasHat;
      }
      if (specialMechanicHat) {
        specialMechanicHat.visible = silhouette === 'special_mechanic' && !hasHat;
      }
      if (specialBackBat) {
        specialBackBat.visible = silhouette === 'special' && !hasRaincoat && !batEquippedInHand;
      }
      if (hasHat) {
        applySlotTint(slotMaterials.hat, colors.hat, wetShade);
      }

      // 4. Forearm Handbags
      Object.entries(bagGroups).forEach(([id, grp]) => {
        grp.visible = id === selection.bagId;
      });
      if (selection.bagId !== 'none') {
        applySlotTint(slotMaterials.bag, colors.bag, wetShade);
      }

      // 5. Glossy Raincoats (hood up if no hat, neatly folded hood down if wearing hat)
      Object.entries(raincoatBundles).forEach(([id, b]) => {
        const active = id === selection.raincoatId;
        b.bodyMeshes.forEach((m) => (m.visible = active));
        b.hoodUpGroup.visible = active && !hasHat;
        b.hoodDownGroup.visible = active && hasHat;
      });
      if (hasRaincoat) {
        applySlotTint(slotMaterials.raincoat, colors.raincoat, wetShade);
      }

      // Tuck top of back hair slightly inward only when raincoat hood is up so curls frame nicely without z-fighting dome
      anchors.hairChainObjects.forEach((hc) => {
        hc.visible = !(hasRaincoat && !hasHat);
      });

      // 6. Knee-High Socks (hug sleek bare charcoal calves cleanly under skirts AND cropped tunic pants)
      Object.entries(sockGroups).forEach(([id, objs]) => {
        const show = id === selection.sockId && !isSpecialBody;
        objs.forEach((o) => (o.visible = show));
      });
      if (hasSocks && !isSpecialBody) {
        applySlotTint(slotMaterials.socks, colors.socks, wetShade);
      }

      // 7. Shoes (classic sneakers vs Special leather/combat boots vs 6 custom platform styles)
      const isClassicShoe = selection.shoeId === 'classic' || !shoeGroups[selection.shoeId];
      const showSpecialBoots = silhouette === 'special' && isClassicShoe;
      const showMechBoots = silhouette === 'special_mechanic' && isClassicShoe;
      specialBootPairs.forEach((m) => (m.visible = showSpecialBoots));
      specialMechanicBootPairs.forEach((m) => (m.visible = showMechBoots));
      anchors.classicShoeMeshes.forEach((m) => (m.visible = isClassicShoe && !showSpecialBoots && !showMechBoots));
      if (isClassicShoe && !showSpecialBoots && !showMechBoots) {
        if (colors.shoes) {
          anchors.bootMat.color.set(colors.shoes).multiplyScalar(wetShade);
        } else {
          anchors.bootMat.color.setHex(outfit.bootHex).multiplyScalar(wetShade);
        }
      }
      Object.entries(shoeGroups).forEach(([id, pair]) => {
        const show = id === selection.shoeId;
        pair.forEach((m) => (m.visible = show));
      });
      if (!isClassicShoe) {
        applySlotTint(slotMaterials.shoes, colors.shoes, wetShade);
      }
    },
    animateSkirts: (leftHipX, rightHipX, isSitting, dt) => {
      const avgForward = Math.max(0, -(leftHipX + rightHipX) * 0.5);
      const sitGoal = isSitting ? 1 : THREE.MathUtils.clamp((avgForward - 0.68) / 0.58, 0, 1);
      const rate = dt > 0 ? 15 : 60;
      const stepDt = dt > 0 ? Math.min(dt, 0.08) : 1;
      smoothSkirtL = THREE.MathUtils.damp(smoothSkirtL, leftHipX, rate, stepDt);
      smoothSkirtR = THREE.MathUtils.damp(smoothSkirtR, rightHipX, rate, stepDt);
      smoothSkirtSit = THREE.MathUtils.damp(smoothSkirtSit, sitGoal, rate, stepDt);

      for (let i = 0; i < dynamicSkirts.length; i++) {
        const entry = dynamicSkirts[i];
        if (!entry.root.visible) continue;
        if (
          Math.abs(entry.lastL - smoothSkirtL) < 0.0012 &&
          Math.abs(entry.lastR - smoothSkirtR) < 0.0012 &&
          Math.abs(entry.lastSit - smoothSkirtSit) < 0.0012
        ) {
          continue;
        }
        entry.lastL = smoothSkirtL;
        entry.lastR = smoothSkirtR;
        entry.lastSit = smoothSkirtSit;
        applyDynamicSkirtDeform(entry, smoothSkirtL, smoothSkirtR, smoothSkirtSit);
      }
    },
  };
}

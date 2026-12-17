import * as THREE from 'three';
import { createMedievalArchedDoorMesh } from './models';
import type { ProceduralTextureSet } from './textures';

export interface LocalBoxCol {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  minY?: number;
  height: number;
}

export interface StoneWaterWellResult {
  group: THREE.Group;
  bucketGroup: THREE.Group;
  ropeMesh: THREE.Mesh;
  windlassGroup: THREE.Group;
  waterDisc: THREE.Mesh;
  setBucketDepth: (t: number) => void;
}

export interface TarpCoveredBoatResult {
  group: THREE.Group;
  tarpGroup: THREE.Group;
  setTarpLift: (t: number) => void;
}

export interface MikeHouseInteriorResult {
  group: THREE.Group;
  localColliders: LocalBoxCol[];
  flameMeshes: THREE.Mesh[];
  lanternLights: THREE.PointLight[];
  groundHeightAt: (worldX: number, worldZ: number, refY?: number) => number;
  resetFloor: () => void;
  spawn: { x: number; y: number; z: number; yaw: number };
  doorExitPos: { x: number; y: number; z: number };
  eatTablePos: { x: number; y: number; z: number };
  sleepBedPos: { x: number; y: number; z: number };
  homeWaterBucket: THREE.Group;
  homeGroceryBag: THREE.Group;
  mikeTeaSet: THREE.Group;
  mikeMealPlate: THREE.Group;
  setStoredAppleCount: (count: number) => void;
  setCookingActive: (active: boolean, elapsed: number) => void;
  setSleepingZActive: (active: boolean, elapsed: number) => void;
}

function createWovenRugTexture(primary = '#6d2420', accent = '#c9974c', border = '#3f1614'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = primary;
  ctx.fillRect(14, 12, 228, 168);

  // Ornamental inner borders
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 18, 216, 156);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e7c989';
  ctx.strokeRect(28, 26, 200, 140);

  // Repeating diamond border motif
  ctx.fillStyle = accent;
  for (let x = 28; x <= 228; x += 16) {
    ctx.fillRect(x - 2, 13, 4, 4);
    ctx.fillRect(x - 2, 175, 4, 4);
  }
  for (let y = 26; y <= 166; y += 16) {
    ctx.fillRect(15, y - 2, 4, 4);
    ctx.fillRect(237, y - 2, 4, 4);
  }

  // Central medallion diamonds
  const drawDiamond = (cx: number, cy: number, rx: number, ry: number, fill: string, stroke?: string) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };
  drawDiamond(128, 96, 66, 46, '#4f1b17', accent);
  drawDiamond(128, 96, 42, 28, '#8a3525', '#ebd094');
  drawDiamond(128, 96, 18, 12, accent);
  drawDiamond(62, 54, 16, 12, '#8a3525', accent);
  drawDiamond(194, 54, 16, 12, '#8a3525', accent);
  drawDiamond(62, 138, 16, 12, '#8a3525', accent);
  drawDiamond(194, 138, 16, 12, '#8a3525', accent);

  // Fine worn loom weave texture
  for (let y = 0; y < 192; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,244,218,0.06)' : 'rgba(20,10,8,0.10)';
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCanvasTarpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c8bba1');
  grad.addColorStop(0.5, '#b8a98d');
  grad.addColorStop(1, '#9c8d71');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Organic stitched sailcloth panels
  ctx.strokeStyle = 'rgba(72, 58, 42, 0.34)';
  ctx.lineWidth = 2;
  [64, 128, 192].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  });

  // Soft fold shading streaks
  for (let i = 0; i < 18; i++) {
    const x = (i * 19 + 7) % 256;
    const g2 = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
    g2.addColorStop(0, 'rgba(58,46,32,0)');
    g2.addColorStop(0.5, i % 2 === 0 ? 'rgba(58,46,32,0.16)' : 'rgba(246,238,220,0.16)');
    g2.addColorStop(1, 'rgba(58,46,32,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(x - 10, 0, 20, 256);
  }

  // Woven linen grain & subtle weather speckles near lower hem
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = 'rgba(48,38,26,0.05)';
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    const nearEdge = py > 205 || py < 30;
    ctx.fillStyle = nearEdge ? 'rgba(62,50,35,0.22)' : 'rgba(78,65,48,0.08)';
    ctx.fillRect(px, py, 2 + (i % 3), 2 + (i % 2));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createWellStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#332f2a';
  ctx.fillRect(0, 0, 256, 128);
  const tones = ['#7d776c', '#6e685d', '#898276', '#645f55', '#787064', '#5f5b53'];
  const rows = 5;
  const rh = 128 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 18;
    let x = -24 + off;
    let col = 0;
    while (x < 256) {
      const w = 28 + ((r * 7 + col * 11) % 3) * 10;
      ctx.fillStyle = tones[(r * 5 + col * 3) % tones.length];
      ctx.beginPath();
      ctx.roundRect(x + 2, r * rh + 2, w - 4, rh - 4, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(235,228,214,0.16)';
      ctx.fillRect(x + 4, r * rh + 3, w - 8, 2.5);
      ctx.fillStyle = 'rgba(25,22,18,0.26)';
      ctx.fillRect(x + 4, (r + 1) * rh - 5, w - 8, 2.5);
      x += w;
      col++;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function makeWoodenBucket(woodMat: THREE.Material, ironMat: THREE.Material, waterMat?: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.14 * scale, 0.28 * scale, 12, 1, true), woodMat);
  body.castShadow = true;
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.14 * scale, 0.025 * scale, 12), woodMat);
  bottom.position.y = -0.125 * scale;
  const bandTop = new THREE.Mesh(new THREE.TorusGeometry(0.172 * scale, 0.011 * scale, 6, 16), ironMat);
  bandTop.rotation.x = Math.PI / 2;
  bandTop.position.y = 0.08 * scale;
  const bandBot = new THREE.Mesh(new THREE.TorusGeometry(0.15 * scale, 0.011 * scale, 6, 16), ironMat);
  bandBot.rotation.x = Math.PI / 2;
  bandBot.position.y = -0.075 * scale;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16 * scale, 0.01 * scale, 6, 14, Math.PI), ironMat);
  handle.position.y = 0.13 * scale;
  g.add(body, bottom, bandTop, bandBot, handle);
  if (waterMat) {
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.158 * scale, 12), waterMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = 0.075 * scale;
    g.add(fill);
  }
  return g;
}

/**
 * Medieval stone wishing well matching bottom-left of reference artwork:
 * stepped cobble plinth, weathered masonry cylinder with coping stones, dark water inside,
 * dual timber posts with knee braces, rope-wrapped axle windlass + crank, animated dipping wooden bucket,
 * shingled dark slate gable roof (rain-chrome reactive), and spare ground bucket.
 */
export function createStoneWaterWell(textures: ProceduralTextureSet): StoneWaterWellResult {
  const group = new THREE.Group();
  const wellStoneTex = createWellStoneTexture();

  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: wellStoneTex,
    bumpMap: textures.stoneBump,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.04,
  });
  const copingMat = new THREE.MeshStandardMaterial({
    map: textures.rockSurface,
    color: 0x868075,
    roughness: 0.84,
    metalness: 0.05,
  });
  const darkShaftMat = new THREE.MeshStandardMaterial({
    color: 0x16181a,
    roughness: 0.96,
    side: THREE.BackSide,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    color: 0x5c3c22,
    roughness: 0.84,
  });
  const bucketWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x734929,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const slateMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_roof',
    map: textures.rockSurface,
    color: 0x4c4743,
    roughness: 0.72,
    metalness: 0.08,
  });
  const slateAltMat = new THREE.MeshStandardMaterial({
    name: 'wet_chrome_roof',
    map: textures.rockSurface,
    color: 0x5d5751,
    roughness: 0.74,
    metalness: 0.08,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xb09362,
    roughness: 0.92,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c2f34,
    roughness: 0.44,
    metalness: 0.78,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1b4d5c,
    emissive: 0x091d24,
    emissiveIntensity: 0.35,
    roughness: 0.05,
    metalness: 0.82,
    envMapIntensity: 1.9,
  });

  // 1. Stepped circular cobblestone plinth base
  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.44, 0.14, 18), copingMat);
  plinthBase.position.y = 0.07;
  plinthBase.receiveShadow = true;
  group.add(plinthBase);

  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.28), copingMat);
    kerb.position.set(Math.cos(ang) * 1.24, 0.15, Math.sin(ang) * 1.24);
    kerb.rotation.y = -ang + Math.PI * 0.5;
    kerb.receiveShadow = true;
    kerb.castShadow = true;
    group.add(kerb);
  }

  // 2. Thick circular masonry ring wall + dark inner shaft + reflective water disc
  const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.03, 0.92, 20, 1, true), stoneWallMat);
  outerWall.position.y = 0.62;
  outerWall.castShadow = true;
  outerWall.receiveShadow = true;
  group.add(outerWall);

  const innerWall = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.90, 18, 1, true), darkShaftMat);
  innerWall.position.y = 0.61;
  group.add(innerWall);

  // Radial flat coping capstones framing the circular rim
  const capCount = 12;
  for (let i = 0; i < capCount; i++) {
    const ang = (i / capCount) * Math.PI * 2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.14, 0.34), copingMat);
    cap.position.set(Math.cos(ang) * 0.87, 1.09, Math.sin(ang) * 0.87);
    cap.rotation.y = -ang + Math.PI * 0.5;
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);
  }

  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(0.745, 20), waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.56;
  group.add(waterDisc);

  // 3. Sturdy upright dark timber posts + mortised diagonal knee braces
  [-0.86, 0.86].forEach((sx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.46, 0.16), timberMat);
    post.position.set(sx, 1.72, 0);
    post.castShadow = true;
    group.add(post);

    const braceIn = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.54, 0.10), timberMat);
    braceIn.position.set(sx * 0.76, 2.08, 0);
    braceIn.rotation.z = sx > 0 ? -0.76 : 0.76;
    group.add(braceIn);

    [-0.28, 0.28].forEach((sz) => {
      const braceZ = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.50, 0.10), timberMat);
      braceZ.position.set(sx, 2.08, sz);
      braceZ.rotation.x = sz > 0 ? 0.72 : -0.72;
      group.add(braceZ);
    });
  });

  // Top tie beam between the uprights
  const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.15, 0.17), timberMat);
  tieBeam.position.set(0, 2.28, 0);
  tieBeam.castShadow = true;
  group.add(tieBeam);

  // 4. Windlass axle thickly coiled with hemp rope + side iron crank handle
  const windlassGroup = new THREE.Group();
  windlassGroup.position.set(0, 1.88, 0);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 1.98, 10), timberMat);
  axle.rotation.z = Math.PI / 2;
  axle.castShadow = true;
  windlassGroup.add(axle);

  for (let c = -5; c <= 5; c++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.024, 6, 14), ropeMat);
    coil.rotation.y = Math.PI / 2;
    coil.position.x = c * 0.044;
    windlassGroup.add(coil);
  }
  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, 0.04), ironMat);
  crankArm.position.set(1.01, -0.11, 0);
  const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.20, 8), timberMat);
  crankGrip.rotation.z = Math.PI / 2;
  crankGrip.position.set(1.11, -0.23, 0);
  windlassGroup.add(crankArm, crankGrip);
  group.add(windlassGroup);

  // Hanging rope + oak bucket inside the shaft mouth
  const ropeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 6), ropeMat);
  ropeMesh.position.set(0, 1.56, 0);
  group.add(ropeMesh);

  const bucketGroup = makeWoodenBucket(bucketWoodMat, ironMat, waterMat, 1.04);
  group.add(bucketGroup);

  const setBucketDepth = (t: number) => {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    const bucketTopY = THREE.MathUtils.lerp(1.28, 0.66, clamped);
    bucketGroup.position.set(0, bucketTopY - 0.14, 0);
    const ropeLen = Math.max(0.18, 1.88 - bucketTopY);
    ropeMesh.scale.y = ropeLen;
    ropeMesh.position.y = 1.88 - ropeLen * 0.5;
    windlassGroup.rotation.x = clamped * Math.PI * 5.0;
  };
  setBucketDepth(0.08);

  // 5. Gabled weathered dark slate shingle roof
  const roofBaseY = 2.18;
  const peakH = 0.86;
  const halfDepth = 1.08;
  const roofWidth = 2.48;
  const slopeLen = Math.hypot(halfDepth, peakH);
  const slopeAng = Math.atan2(peakH, halfDepth);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-0.88, 0);
  gableShape.lineTo(0.88, 0);
  gableShape.lineTo(0, peakH - 0.12);
  gableShape.closePath();
  [-0.86, 0.86].forEach((gx) => {
    const gMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(gableShape, { depth: 0.10, bevelEnabled: false }), timberMat);
    gMesh.rotation.y = Math.PI / 2;
    gMesh.position.set(gx - 0.05, roofBaseY + 0.12, 0);
    gMesh.castShadow = true;
    group.add(gMesh);
  });

  ([-1, 1] as const).forEach((side) => {
    const backing = new THREE.Mesh(new THREE.BoxGeometry(roofWidth, 0.08, slopeLen), timberMat);
    backing.position.set(0, roofBaseY + peakH * 0.5, side * halfDepth * 0.5);
    backing.rotation.x = side * slopeAng;
    backing.castShadow = true;
    group.add(backing);

    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const f = (r + 0.5) / rows;
      const sy = roofBaseY + peakH * (1 - f) + 0.068;
      const sz = side * halfDepth * f;
      const cols = 6;
      const tileW = roofWidth / cols;
      for (let col = 0; col < cols; col++) {
        const tx = -roofWidth * 0.5 + (col + 0.5) * tileW;
        const sh = new THREE.Mesh(
          new THREE.BoxGeometry(tileW - 0.025, 0.045, slopeLen / rows + 0.04),
          (r + col) % 2 === 0 ? slateMat : slateAltMat,
        );
        sh.position.set(tx, sy + ((r + col) % 3) * 0.004, sz);
        sh.rotation.x = side * slopeAng;
        sh.castShadow = true;
        sh.receiveShadow = true;
        group.add(sh);
      }
    }
  });

  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(roofWidth + 0.08, 0.12, 0.16), slateMat);
  ridgeCap.position.set(0, roofBaseY + peakH + 0.07, 0);
  ridgeCap.castShadow = true;
  group.add(ridgeCap);

  // 6. Spare wooden iron-banded water bucket sitting right beside the stone base
  const spareBucket = makeWoodenBucket(bucketWoodMat, ironMat, waterMat, 1.18);
  spareBucket.position.set(1.38, 0.18, 0.36);
  spareBucket.rotation.y = 0.42;
  group.add(spareBucket);

  return { group, bucketGroup, ropeMesh, windlassGroup, waterDisc, setBucketDepth };
}

/**
 * Clinker-built weathered wooden flying-boat hull draped with a wrinkled beige canvas tarp
 * lashed down by vertical hemp ropes and a coiled mooring rope around the upturned bow,
 * matching bottom-right of the reference artwork.
 */
export function createTarpCoveredBoat(textures: ProceduralTextureSet): TarpCoveredBoatResult {
  const group = new THREE.Group();
  const halfLen = 2.95; // ~5.9m long hero prop beside Mike's house

  const hullWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.055,
    color: 0x6f4322,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x4b2c15,
    roughness: 0.84,
  });
  const tarpMat = new THREE.MeshStandardMaterial({
    map: createCanvasTarpTexture(),
    color: 0xe6dcc8,
    roughness: 0.90,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xab8e5d,
    roughness: 0.92,
  });

  const beamAt = (u: number): number => {
    // u in [-1, 1]: -1 = pointed upturned bow, +1 = tapered rounded transom stern
    const bowShape = u < 0 ? Math.pow(1 - Math.abs(u), 0.58) : Math.pow(1 - Math.pow(u, 1.85), 0.52);
    return Math.max(0.06, 1.12 * bowShape);
  };
  const keelYAt = (u: number): number => {
    const rocker = Math.pow(Math.abs(u), 2.8) * (u < 0 ? 0.82 : 0.46);
    return 0.16 + rocker;
  };
  const sheerYAt = (u: number): number => {
    return 1.24 + Math.pow(Math.abs(u), 2.15) * (u < 0 ? 0.52 : 0.34);
  };

  // Resting low timber cradle chocks so the curved belly sits convincingly grounded
  [-1.35, 1.35].forEach((cx) => {
    const chock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.56), trimWoodMat);
    chock.position.set(cx, 0.12, 0);
    chock.castShadow = true;
    chock.receiveShadow = true;
    group.add(chock);
  });

  // 1. Custom lofted clinker wooden hull shell (28 length stations x 14 cross-section points)
  const segU = 28;
  const segV = 14; // v in [-1, 1] port gunwale -> keel -> starboard gunwale
  const hPos: number[] = [];
  const hUv: number[] = [];
  const hIdx: number[] = [];
  for (let iu = 0; iu <= segU; iu++) {
    const fu = iu / segU;
    const u = fu * 2 - 1;
    const x = u * halfLen;
    const halfB = beamAt(u);
    const yK = keelYAt(u);
    const yS = sheerYAt(u);
    for (let iv = 0; iv <= segV; iv++) {
      const fv = iv / segV;
      const v = fv * 2 - 1;
      const av = Math.abs(v);
      const flare = Math.sin(av * Math.PI * 0.5);
      // Slight clinker plank lap ridges
      const clinkerStep = Math.sin(av * Math.PI * 6) * 0.014;
      const z = Math.sign(v) * (halfB * flare + clinkerStep);
      const y = THREE.MathUtils.lerp(yK, yS, Math.pow(av, 1.55));
      hPos.push(x, y, z);
      hUv.push(fu * 3.2, fv * 1.6);
    }
  }
  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      hIdx.push(a, c, b, b, c, d);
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

  // Heavy outer gunwale rail tubes & prominent keel beam
  ([-1, 1] as const).forEach((side) => {
    const gPts: THREE.Vector3[] = [];
    for (let iu = 0; iu <= 18; iu++) {
      const u = (iu / 18) * 2 - 1;
      gPts.push(new THREE.Vector3(u * halfLen, sheerYAt(u) + 0.02, side * beamAt(u)));
    }
    const gTube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gPts), 24, 0.055, 7, false),
      trimWoodMat,
    );
    gTube.castShadow = true;
    group.add(gTube);

    // Subtle exterior mid-hull rub strake
    const sPts: THREE.Vector3[] = [];
    for (let iu = 0; iu <= 16; iu++) {
      const u = (iu / 16) * 2 - 1;
      sPts.push(
        new THREE.Vector3(
          u * halfLen,
          THREE.MathUtils.lerp(keelYAt(u), sheerYAt(u), 0.62),
          side * (beamAt(u) * 0.94 + 0.025),
        ),
      );
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sPts), 20, 0.03, 6, false), trimWoodMat));
  });

  // Interior curved ribs & flat bottom floorboard visible near stern/bow gaps
  const floorboard = new THREE.Mesh(new THREE.BoxGeometry(halfLen * 1.4, 0.07, 1.08), trimWoodMat);
  floorboard.position.set(0.05, 0.48, 0);
  group.add(floorboard);

  for (let r = -3; r <= 3; r++) {
    const u = r * 0.25;
    const ribPts: THREE.Vector3[] = [];
    const halfB = beamAt(u) * 0.92;
    for (let k = 0; k <= 8; k++) {
      const v = (k / 8) * 2 - 1;
      const av = Math.abs(v);
      ribPts.push(
        new THREE.Vector3(
          u * halfLen,
          THREE.MathUtils.lerp(keelYAt(u) + 0.05, sheerYAt(u) - 0.02, Math.pow(av, 1.55)),
          Math.sign(v) * halfB * Math.sin(av * Math.PI * 0.5),
        ),
      );
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 10, 0.032, 6, false), trimWoodMat));
  }

  // Stem post at upturned bow wrapped thickly in coiled mooring rope
  const bowPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), trimWoodMat);
  bowPost.position.set(-halfLen + 0.08, sheerYAt(-0.96) - 0.12, 0);
  bowPost.rotation.z = 0.28;
  group.add(bowPost);

  for (let w = 0; w < 5; w++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 6, 12), ropeMat);
    coil.position.set(-halfLen + 0.14 + w * 0.045, sheerYAt(-0.95) - 0.16 - w * 0.035, 0);
    coil.rotation.set(0.15, Math.PI * 0.42, 0.25);
    group.add(coil);
  }

  // Stern transom closing board
  const sternBoard = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.96, beamAt(0.95) * 1.9), trimWoodMat);
  sternBoard.position.set(halfLen - 0.04, (keelYAt(0.96) + sheerYAt(0.96)) * 0.5, 0);
  sternBoard.rotation.z = -0.14;
  group.add(sternBoard);

  // 2. Draped wrinkled heavy beige canvas tarp spanning hull from u = -0.86 to +0.84
  const tU = 26;
  const tV = 18;
  const tPos: number[] = [];
  const tUv: number[] = [];
  const tIdx: number[] = [];
  for (let iu = 0; iu <= tU; iu++) {
    const fu = iu / tU;
    const u = THREE.MathUtils.lerp(-0.88, 0.85, fu);
    const xBase = u * halfLen;
    const halfB = beamAt(u);
    const yS = sheerYAt(u);
    // Asymmetric peaked ridge rising gracefully toward the right/stern side like the reference
    const ridgeH = 0.42 + 0.34 * smoothBell(fu, 0.68, 0.36) + Math.sin(fu * Math.PI * 5.2) * 0.045;
    for (let iv = 0; iv <= tV; iv++) {
      const fv = iv / tV;
      const v = fv * 2 - 1;
      const av = Math.abs(v);
      const sign = Math.sign(v);
      const ripple =
        Math.sin(fu * Math.PI * 9.0 + av * 3.1) * 0.045 * av +
        Math.cos(fu * Math.PI * 14.0 - sign * 1.4) * 0.024 * av * av;
      let z: number;
      let y: number;
      if (av <= 0.62) {
        const s = av / 0.62;
        z = sign * (halfB + 0.075) * s + ripple * 0.35;
        // Slight cloth sag between the central ridge and gunwale edge
        const sag = Math.sin(s * Math.PI) * 0.085;
        y = THREE.MathUtils.lerp(yS + ridgeH, yS + 0.06, Math.pow(s, 1.15)) - sag + ripple * 0.6;
      } else {
        // Side overhang skirt draping vertically over the upper clinker planks with scalloped hem
        const s = (av - 0.62) / 0.38;
        const scallop = 0.50 + 0.24 * Math.sin(fu * Math.PI * 4.2 + 0.6) + 0.11 * Math.cos(fu * Math.PI * 10.5);
        const drop = s * scallop;
        z = sign * (halfB + 0.095 - s * 0.045 + ripple * 0.9);
        y = yS + 0.06 - drop;
      }
      const x = xBase + Math.sin(av * Math.PI) * (fu - 0.5) * 0.08;
      tPos.push(x, y, z);
      tUv.push(fu * 2.2, fv * 1.6);
    }
  }
  const tStride = tV + 1;
  for (let iu = 0; iu < tU; iu++) {
    for (let iv = 0; iv < tV; iv++) {
      const a = iu * tStride + iv;
      const b = a + 1;
      const c = a + tStride;
      const d = c + 1;
      tIdx.push(a, c, b, b, c, d);
    }
  }
  const tarpGeo = new THREE.BufferGeometry();
  tarpGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  tarpGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
  tarpGeo.setIndex(tIdx);
  tarpGeo.computeVertexNormals();
  const tarpGroup = new THREE.Group();
  const tarpMesh = new THREE.Mesh(tarpGeo, tarpMat);
  tarpMesh.castShadow = true;
  tarpMesh.receiveShadow = true;
  tarpGroup.add(tarpMesh);

  // 3. Vertical braided hemp tie-down ropes strapped over the canvas hem down to the lower belly
  [-0.56, -0.22, 0.20, 0.56].forEach((u) => {
    const x = u * halfLen;
    const halfB = beamAt(u);
    const yS = sheerYAt(u);
    const yK = keelYAt(u);
    ([-1, 1] as const).forEach((side) => {
      const pts = [
        new THREE.Vector3(x, yS + 0.05, side * (halfB + 0.095)),
        new THREE.Vector3(x + 0.03, yS - 0.34, side * (halfB + 0.07)),
        new THREE.Vector3(x - 0.01, THREE.MathUtils.lerp(yK, yS, 0.32), side * (halfB * 0.80 + 0.03)),
        new THREE.Vector3(x, yK + 0.05, side * 0.24),
      ];
      tarpGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.022, 5, false), ropeMat));
      // Small grommet knot where rope cinches the tarp hem
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), ropeMat);
      knot.position.set(x + 0.02, yS - 0.34, side * (halfB + 0.08));
      tarpGroup.add(knot);
    });
  });
  group.add(tarpGroup);

  const setTarpLift = (t: number) => {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    tarpGroup.visible = clamped < 0.99;
    tarpGroup.position.set(-clamped * 0.9, clamped * 1.45, clamped * 1.85);
    tarpGroup.rotation.set(clamped * 0.42, 0, -clamped * 0.35);
    tarpGroup.scale.set(1 - clamped * 0.28, 1 - clamped * 0.32, 1 - clamped * 0.35);
  };

  return { group, tarpGroup, setTarpLift };
}

function smoothBell(x: number, center: number, width: number): number {
  const d = (x - center) / Math.max(0.001, width);
  return Math.exp(-d * d);
}

/**
 * Cozy two-story medieval stone-and-timber interior for Old Bee Mike's hilltop house,
 * faithful to the four cutaway views in the reference sheet:
 * - Ground floor: dark plank floor, stone lower wainscoting, half-timbered plaster walls,
 *   studded oak entry door (+Z), blazing stone fireplace & chimney (+X), central dining table
 *   with 6 chairs, candles & patterned burgundy rug, kitchen/pantry shelving, corner stove workbench,
 *   barrels/crates, and a smooth walkable oak staircase along the left (-X) wall.
 * - Upper mezzanine loft: gallery railing overlooking the dining hall, double bed with signature
 *   olive-green blanket & cream pillows, foot chest, woven rug, bedside nightstand, dresser,
 *   tall loaded bookshelves, mullioned warm casement windows, and dark raftered pitched gable ceiling.
 */
export function createMikeHouseInterior(
  textures: ProceduralTextureSet,
  origin: { x: number; y: number; z: number },
): MikeHouseInteriorResult {
  const root = new THREE.Group();
  root.position.set(origin.x, origin.y, origin.z);

  const localColliders: LocalBoxCol[] = [];
  const flameMeshes: THREE.Mesh[] = [];
  const lanternLights: THREE.PointLight[] = [];

  const halfW = 6.2;
  const halfD = 5.1;
  const wallH = 5.3;
  const peakH = 2.05;
  const loftY = 2.66;

  // Materials
  const floorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    color: 0x7b5230,
    roughness: 0.78,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    color: 0x4b2e19,
    roughness: 0.84,
  });
  const warmFurnitureMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    color: 0x694225,
    roughness: 0.72,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: createWellStoneTexture(),
    bumpMap: textures.stoneBump,
    bumpScale: 0.06,
    color: 0xa29a8d,
    roughness: 0.88,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRuin,
    color: 0xdccbb0,
    roughness: 0.92,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26292f,
    roughness: 0.42,
    metalness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a13b,
    roughness: 0.30,
    metalness: 0.80,
  });
  const oliveBlanketMat = new THREE.MeshStandardMaterial({
    color: 0x4f6434,
    roughness: 0.90,
  });
  const creamLinenMat = new THREE.MeshStandardMaterial({
    color: 0xf1e8d6,
    roughness: 0.88,
  });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffb85c,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffef9f,
    emissive: 0xff7b1a,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0x9d7a5a, roughness: 0.62 });
  const glassBottleMat = new THREE.MeshStandardMaterial({ color: 0x4b745d, roughness: 0.22, metalness: 0.12 });
  const breadMat = new THREE.MeshStandardMaterial({ color: 0xc2813d, roughness: 0.78 });
  const rugTex = createWovenRugTexture();
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 1. Solid Ground Floor + Perimeter Walls (stone wainscoting + warm plaster upper + half-timber frame)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 0.4, 0.24, halfD * 2 + 0.4), floorWoodMat);
  floor.position.set(0, -0.12, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const addWallSpan = (x: number, z: number, w: number, rotY: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, 0, z);
    wg.rotation.y = rotY;
    const stoneLower = new THREE.Mesh(new THREE.BoxGeometry(w, 1.55, 0.26), stoneMat);
    stoneLower.position.y = 0.775;
    stoneLower.receiveShadow = true;
    const dadoRail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.13, 0.34), darkTimberMat);
    dadoRail.position.y = 1.56;
    const plasterUpper = new THREE.Mesh(new THREE.BoxGeometry(w, wallH - 1.55, 0.24), plasterMat);
    plasterUpper.position.y = 1.55 + (wallH - 1.55) * 0.5;
    plasterUpper.receiveShadow = true;
    const midGirt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.18, 0.34), darkTimberMat);
    midGirt.position.y = loftY + 0.05;
    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, 0.36), darkTimberMat);
    topPlate.position.y = wallH - 0.08;
    wg.add(stoneLower, dadoRail, plasterUpper, midGirt, topPlate);

    const postCount = Math.max(3, Math.round(w / 2.6) + 1);
    for (let i = 0; i < postCount; i++) {
      const px = THREE.MathUtils.lerp(-w * 0.5 + 0.12, w * 0.5 - 0.12, i / (postCount - 1));
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.20, wallH, 0.34), darkTimberMat);
      post.position.set(px, wallH * 0.5, 0);
      wg.add(post);
    }
    root.add(wg);
  };
  addWallSpan(0, -halfD, halfW * 2, 0); // Back wall (-Z)
  addWallSpan(0, halfD, halfW * 2, Math.PI); // Front wall (+Z)
  addWallSpan(-halfW, 0, halfD * 2, Math.PI / 2); // Left wall (-X)
  addWallSpan(halfW, 0, halfD * 2, -Math.PI / 2); // Right wall (+X)

  // Gable triangles on left & right walls + pitched timber-raftered dark wood roof ceiling
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfD, 0);
  gableShape.lineTo(halfD, 0);
  gableShape.lineTo(0, peakH);
  gableShape.closePath();
  ([-1, 1] as const).forEach((sx) => {
    const gWall = new THREE.Mesh(new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false }), plasterMat);
    gWall.rotation.y = Math.PI / 2;
    gWall.position.set(sx * halfW - 0.12, wallH, 0);
    root.add(gWall);
  });

  const slopeLen = Math.hypot(halfD + 0.35, peakH + 0.12);
  const slopeAng = Math.atan2(peakH + 0.12, halfD + 0.35);
  ([-1, 1] as const).forEach((sz) => {
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 0.6, 0.18, slopeLen), darkTimberMat);
    roofDeck.position.set(0, wallH + peakH * 0.5, sz * halfD * 0.5);
    roofDeck.rotation.x = sz * slopeAng;
    root.add(roofDeck);
    for (let r = -3; r <= 3; r++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, slopeLen - 0.15), warmFurnitureMat);
      rafter.position.set(r * 1.85, wallH + peakH * 0.5 - 0.14, sz * halfD * 0.5);
      rafter.rotation.x = sz * slopeAng;
      root.add(rafter);
    }
  });
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 0.4, 0.28, 0.28), darkTimberMat);
  ridgeBeam.position.set(0, wallH + peakH - 0.08, 0);
  root.add(ridgeBeam);

  // Outer perimeter wall colliders
  localColliders.push(
    { cx: 0, cz: -halfD - 0.25, halfW: halfW + 0.8, halfD: 0.45, height: 8 },
    { cx: 0, cz: halfD + 0.25, halfW: halfW + 0.8, halfD: 0.45, height: 8 },
    { cx: -halfW - 0.25, cz: 0, halfW: 0.45, halfD: halfD + 0.8, height: 8 },
    { cx: halfW + 0.25, cz: 0, halfW: 0.45, halfD: halfD + 0.8, height: 8 },
  );

  // Helper: warm glowing mullioned casement window
  const addWindow = (wx: number, wy: number, wz: number, rotY: number, w = 1.15, h = 1.25) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), winGlowMat);
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.12, 0.18), darkTimberMat);
    frameT.position.y = h * 0.5 + 0.04;
    const frameB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.14, 0.22), darkTimberMat);
    frameB.position.y = -h * 0.5 - 0.05;
    ([-1, 1] as const).forEach((s) => {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, h + 0.1, 0.16), darkTimberMat);
      jamb.position.x = s * (w * 0.5 + 0.04);
      wg.add(jamb);
    });
    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.12), darkTimberMat);
    const mH1 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.12), darkTimberMat);
    mH1.position.y = 0.20;
    const mH2 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.12), darkTimberMat);
    mH2.position.y = -0.20;
    wg.add(pane, frameT, frameB, mV, mH1, mH2);
    root.add(wg);
  };
  addWindow(-2.8, 3.92, -halfD + 0.16, 0, 1.05, 1.15);
  addWindow(3.3, 3.92, -halfD + 0.16, 0, 1.05, 1.15);
  addWindow(-halfW + 0.16, 3.95, 0.85, Math.PI / 2, 1.22, 1.22);
  addWindow(-halfW + 0.16, 1.78, 3.25, Math.PI / 2, 0.96, 0.96);
  addWindow(halfW - 0.16, 3.95, -2.55, -Math.PI / 2, 1.02, 1.12);
  addWindow(-2.6, 3.92, halfD - 0.16, Math.PI, 1.12, 1.12);
  addWindow(2.4, 3.92, halfD - 0.16, Math.PI, 1.12, 1.12);

  // 2. Medieval Stone-Arched Oak Entrance Door on Front Wall (+Z at x = 2.45)
  const doorX = 2.45;
  const doorGroup = new THREE.Group();
  doorGroup.position.set(doorX, 0, halfD - 0.24);
  const mikeMedievalDoor = createMedievalArchedDoorMesh(textures, 'single', 1.72, 2.46, 0.18);
  const matStep = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.65), stoneMat);
  matStep.position.set(0, 0.03, -0.35);
  doorGroup.add(mikeMedievalDoor, matStep);
  root.add(doorGroup);

  // 3. Stone Hearth Fireplace with Blazing Animated Fire & Full Chimney Breast (+X wall at z = 1.05)
  const fpZ = 1.05;
  const fpGroup = new THREE.Group();
  fpGroup.position.set(halfW - 0.62, 0, fpZ);
  const hearthPad = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 2.48), stoneMat);
  hearthPad.position.set(-0.18, 0.07, 0);
  const fpBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.15, 2.10), stoneMat);
  fpBack.position.set(0.42, 1.075, 0);
  const fireboxDark = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 1.18, 1.18),
    new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.96 }),
  );
  fireboxDark.position.set(0.24, 0.68, 0);
  ([-1, 1] as const).forEach((s) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.68, 0.48), stoneMat);
    pier.position.set(0.04, 0.84, s * 0.82);
    fpGroup.add(pier);
  });
  const fpArch = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.46, 2.16), stoneMat);
  fpArch.position.set(0.04, 1.56, 0);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.18, 2.42), darkTimberMat);
  mantel.position.set(-0.02, 1.88, 0);
  const chimneyLower = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.1, 1.65), stoneMat);
  chimneyLower.position.set(0.12, 2.95, 0);
  const chimneyUpper = new THREE.Mesh(new THREE.BoxGeometry(0.84, 3.2, 1.24), stoneMat);
  chimneyUpper.position.set(0.18, 5.45, 0);

  // Firewood logs & animated multi-tongue flames
  [-0.22, 0, 0.22].forEach((lz, i) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.62, 7), darkTimberMat);
    log.position.set(-0.02, 0.24, lz);
    log.rotation.set(Math.PI / 2, (i - 1) * 0.35, 0.14);
    fpGroup.add(log);
  });
  [
    [-0.04, 0.48, 0, 0.18, 0.46],
    [0.02, 0.44, -0.20, 0.13, 0.36],
    [0.02, 0.44, 0.20, 0.13, 0.38],
  ].forEach(([fx, fy, fz, r, h]) => {
    const fl = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), flameMat);
    fl.position.set(fx, fy, fz);
    fl.userData.baseY = fy;
    flameMeshes.push(fl);
    fpGroup.add(fl);
  });
  // Mantel trinkets
  const mJar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 9), ceramicMat);
  mJar.position.set(-0.22, 2.08, -0.68);
  const mBot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.26, 8), glassBottleMat);
  mBot.position.set(-0.18, 2.10, 0.62);
  const mKettle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), brassMat);
  mKettle.position.set(-0.20, 2.07, 0.18);
  fpGroup.add(hearthPad, fpBack, fireboxDark, fpArch, mantel, chimneyLower, chimneyUpper, mJar, mBot, mKettle);

  // Cast-iron hearth cooking crane, pot-bellied cauldron, simmering stew & pooled rising steam puffs
  const cauldronMat = new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.46, metalness: 0.74 });
  const stewMat = new THREE.MeshStandardMaterial({
    color: 0xc96424,
    emissive: 0x4f1e06,
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xf8f4ea,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const cookingPotGroup = new THREE.Group();
  cookingPotGroup.position.set(-0.24, 0, 0);
  // Forged iron hanging chain from fireplace lintel arch down to cauldron bail
  const potChain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 6), ironMat);
  potChain.position.y = 1.14;
  const potBail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 6, 14, Math.PI), ironMat);
  potBail.position.y = 0.80;
  potBail.rotation.y = Math.PI / 2;
  const potBelly = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 11, 0, Math.PI * 2, Math.PI * 0.24, Math.PI * 0.76),
    cauldronMat,
  );
  potBelly.position.y = 0.68;
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.022, 7, 16), cauldronMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 0.83;
  const stewMesh = new THREE.Mesh(new THREE.CircleGeometry(0.198, 14), stewMat);
  stewMesh.rotation.x = -Math.PI / 2;
  stewMesh.position.y = 0.805;
  const steamPuffs: THREE.Mesh[] = [];
  for (let s = 0; s < 4; s++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 7), steamMat.clone());
    puff.position.set((s % 2 === 0 ? -0.04 : 0.04), 0.92 + s * 0.14, (s - 1.5) * 0.035);
    puff.visible = false;
    steamPuffs.push(puff);
    cookingPotGroup.add(puff);
  }
  cookingPotGroup.add(potChain, potBail, potBelly, potRim, stewMesh);
  fpGroup.add(cookingPotGroup);

  // Delivered fresh oak water bucket sitting flush on the stone hearth corner
  const hearthWaterMat = new THREE.MeshStandardMaterial({
    color: 0x267696,
    emissive: 0x0b2a36,
    emissiveIntensity: 0.3,
    roughness: 0.07,
    metalness: 0.76,
  });
  const homeWaterBucket = makeWoodenBucket(warmFurnitureMat, ironMat, hearthWaterMat, 0.96);
  homeWaterBucket.position.set(halfW - 1.24, 0.28, fpZ - 0.92);
  homeWaterBucket.visible = false;
  root.add(homeWaterBucket);

  root.add(fpGroup);
  localColliders.push({ cx: halfW - 0.65, cz: fpZ, halfW: 0.82, halfD: 1.28, height: 6.5 });

  // 4. Central Dining Table + 6 Chairs + Candle/Plates + Vintage Burgundy Woven Rug
  const tblX = 0.35;
  const tblZ = 1.65;
  const groundRug = new THREE.Mesh(new THREE.PlaneGeometry(4.65, 3.35), rugMat);
  groundRug.rotation.x = -Math.PI / 2;
  groundRug.position.set(tblX, 0.024, tblZ);
  groundRug.receiveShadow = true;
  root.add(groundRug);

  const tableGroup = new THREE.Group();
  tableGroup.position.set(tblX, 0, tblZ);
  const tblTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.12, 1.32), warmFurnitureMat);
  tblTop.position.y = 0.80;
  tblTop.castShadow = true;
  tblTop.receiveShadow = true;
  tableGroup.add(tblTop);
  [
    [-1.02, -0.48],
    [1.02, -0.48],
    [-1.02, 0.48],
    [1.02, 0.48],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.12), darkTimberMat);
    leg.position.set(lx, 0.39, lz);
    tableGroup.add(leg);
  });
  // Glowing iron candlestick, plates, bread loaf & wooden mugs on table
  const candleStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.075, 0.14, 8), brassMat);
  candleStick.position.set(0, 0.93, 0);
  const candleWax = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 7), creamLinenMat);
  candleWax.position.set(0, 1.05, 0);
  const candleFl = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 6), flameMat);
  candleFl.position.set(0, 1.15, 0);
  candleFl.userData.baseY = 1.15;
  flameMeshes.push(candleFl);
  const breadLoaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), breadMat);
  breadLoaf.scale.set(1.45, 0.65, 0.92);
  breadLoaf.position.set(-0.52, 0.91, 0.06);
  const plateA = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.025, 12), ceramicMat);
  plateA.position.set(0.55, 0.875, -0.18);
  const mugA = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.11, 8), ceramicMat);
  mugA.position.set(0.76, 0.915, 0.20);
  tableGroup.add(candleStick, candleWax, candleFl, breadLoaf, plateA, mugA);

  // Dynamic tableware placed in front of Mike's dining chair (-0.68, -0.84) when he drinks tea or eats
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
  const teaCupRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.22 });
  const teaLiquidMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.12 });
  const mikeTeaSet = new THREE.Group();
  mikeTeaSet.position.set(-0.68, 0.865, -0.40);
  const mSaucer = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.056, 0.014, 12), porcelainMat);
  const mCup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.040, 0.098, 12), teaCupRedMat);
  mCup.position.y = 0.052;
  const mTeaTop = new THREE.Mesh(new THREE.CircleGeometry(0.044, 10), teaLiquidMat);
  mTeaTop.rotation.x = -Math.PI / 2;
  mTeaTop.position.y = 0.094;
  mikeTeaSet.add(mSaucer, mCup, mTeaTop);
  mikeTeaSet.visible = false;
  tableGroup.add(mikeTeaSet);

  const herbMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.68 });
  const potatoMat = new THREE.MeshStandardMaterial({ color: 0xe6c37a, roughness: 0.65 });
  const mikeMealPlate = new THREE.Group();
  mikeMealPlate.position.set(-0.68, 0.865, -0.38);
  const mPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.145, 0.028, 14), porcelainMat);
  const mStew = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.125, 0.024, 12), stewMat);
  mStew.position.y = 0.018;
  const mPot1 = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), potatoMat);
  mPot1.position.set(-0.042, 0.034, 0.024);
  const mPot2 = mPot1.clone();
  mPot2.position.set(0.048, 0.032, -0.022);
  const mHerb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), herbMat);
  mHerb.scale.set(1.4, 0.4, 1.0);
  mHerb.position.set(0.0, 0.038, 0.0);
  const mRoll = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), breadMat);
  mRoll.scale.set(1.25, 0.72, 0.9);
  mRoll.position.set(0.14, 0.036, 0.08);
  mikeMealPlate.add(mPlate, mStew, mPot1, mPot2, mHerb, mRoll);
  mikeMealPlate.visible = false;
  tableGroup.add(mikeMealPlate);

  const addChair = (cx: number, cz: number, rotY: number) => {
    const ch = new THREE.Group();
    ch.position.set(cx, 0, cz);
    ch.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), warmFurnitureMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.055), darkTimberMat);
    back.position.set(0, 0.72, -0.19);
    [
      [-0.18, -0.17],
      [0.18, -0.17],
      [-0.18, 0.17],
      [0.18, 0.17],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.45, 0.055), darkTimberMat);
      leg.position.set(lx, 0.225, lz);
      ch.add(leg);
    });
    ch.add(seat, back);
    tableGroup.add(ch);
  };
  addChair(-0.68, -0.84, 0);
  addChair(0.68, -0.84, 0);
  addChair(-0.68, 0.84, Math.PI);
  addChair(0.68, 0.84, Math.PI);
  addChair(-1.46, 0, Math.PI / 2);
  addChair(1.46, 0, -Math.PI / 2);
  root.add(tableGroup);
  localColliders.push({ cx: tblX, cz: tblZ, halfW: 1.48, halfD: 0.96, minY: 0, height: 1.25 });

  // 5. Pantry / Kitchen Shelf Wall & Corner Workbench Stove Nook under the Mezzanine (ground floor)
  const addShelfUnit = (sx: number, sy: number, sz: number, rotY: number, w: number, h: number, fillBooks: boolean) => {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    sg.rotation.y = rotY;
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), darkTimberMat);
    back.position.set(0, h * 0.5, -0.20);
    ([-1, 1] as const).forEach((side) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.44), darkTimberMat);
      st.position.set(side * (w * 0.5 - 0.04), h * 0.5, 0);
      sg.add(st);
    });
    const bookColors = [0x6e2b23, 0x2c4a3e, 0x3a425e, 0x8a642c, 0x5c3a50];
    const shelves = 4;
    for (let i = 0; i <= shelves; i++) {
      const py = 0.14 + (i / shelves) * (h - 0.22);
      const board = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.44), warmFurnitureMat);
      board.position.y = py;
      sg.add(board);
      if (i < shelves) {
        if (fillBooks) {
          const count = Math.floor((w - 0.24) / 0.12);
          for (let b = 0; b < count; b++) {
            const bh = 0.20 + ((i * 5 + b * 3) % 4) * 0.032;
            const bm = new THREE.MeshStandardMaterial({ color: bookColors[(i + b * 2) % bookColors.length], roughness: 0.82 });
            const bk = new THREE.Mesh(new THREE.BoxGeometry(0.085, bh, 0.26), bm);
            bk.position.set(-w * 0.5 + 0.17 + b * 0.115, py + 0.03 + bh * 0.5, 0.02);
            sg.add(bk);
          }
        } else {
          for (let j = 0; j < 4; j++) {
            const jx = THREE.MathUtils.lerp(-w * 0.36, w * 0.36, j / 3);
            const item =
              (i + j) % 2 === 0
                ? new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.22, 8), ceramicMat)
                : new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.26, 8), glassBottleMat);
            item.position.set(jx, py + 0.14, 0.02);
            sg.add(item);
          }
        }
      }
    }
    root.add(sg);
  };
  addShelfUnit(0.5, 0, -halfD + 0.38, 0, 2.2, 2.25, false);
  addShelfUnit(3.2, 0, -halfD + 0.38, 0, 1.9, 2.25, false);
  localColliders.push({ cx: 1.85, cz: -halfD + 0.45, halfW: 2.8, halfD: 0.42, minY: 0, height: 2.3 });

  // Kitchen prep counter & corner rustic worktable
  const prepTable = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.84, 0.68), warmFurnitureMat);
  prepTable.position.set(-1.95, 0.42, -halfD + 0.54);
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), brassMat);
  kettle.position.set(-2.15, 0.96, -halfD + 0.52);
  root.add(prepTable, kettle);

  // Wooden orchard apple bowl resting on the kitchen prep counter (fills as Mike harvests apples outside)
  const appleRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.26, metalness: 0.04 });
  const homeBowlGroup = new THREE.Group();
  homeBowlGroup.position.set(-1.38, 0.84, -halfD + 0.56);
  const bowlShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.14, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0x9b6b3a, roughness: 0.86 }),
  );
  bowlShell.position.y = 0.055;
  homeBowlGroup.add(bowlShell);
  const homeApples: THREE.Mesh[] = [];
  [
    [-0.08, 0.118, 0.05],
    [0.08, 0.118, 0.04],
    [-0.07, 0.118, -0.06],
    [0.07, 0.118, -0.05],
    [0, 0.122, 0.0],
    [0.01, 0.168, -0.01],
  ].forEach(([ax, ay, az], idx) => {
    const ap = new THREE.Mesh(new THREE.SphereGeometry(0.046, 9, 8), appleRedMat);
    ap.position.set(ax, ay, az);
    ap.scale.set(1.06, 0.92, 1.06);
    ap.visible = idx < 2;
    homeBowlGroup.add(ap);
    homeApples.push(ap);
  });
  root.add(homeBowlGroup);

  // Delivered burlap market grocery satchel tucked next to the kettle after shopping at Manav
  const homeGroceryBag = new THREE.Group();
  homeGroceryBag.position.set(-2.52, 0.84, -halfD + 0.52);
  const hBagBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.30, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xc6a574, roughness: 0.92 }),
  );
  hBagBody.position.y = 0.15;
  const hBaguette = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 4, 8), breadMat);
  hBaguette.position.set(-0.06, 0.36, 0);
  hBaguette.rotation.z = 0.28;
  const hGreens = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), herbMat);
  hGreens.position.set(0.06, 0.34, 0.01);
  homeGroceryBag.add(hBagBody, hBaguette, hGreens);
  homeGroceryBag.visible = false;
  root.add(homeGroceryBag);

  localColliders.push({ cx: -1.95, cz: -halfD + 0.54, halfW: 1.0, halfD: 0.4, minY: 0, height: 1.1 });

  // Decorative wooden barrels & crates tucked near entry corner
  [
    [-3.15, 4.35],
    [-2.42, 4.46],
    [4.95, -3.95],
  ].forEach(([bx, bz]) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.78, 12), warmFurnitureMat);
    barrel.position.set(bx, 0.39, bz);
    const h1 = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.018, 6, 14), ironMat);
    h1.rotation.x = Math.PI / 2;
    h1.position.set(bx, 0.58, bz);
    const h2 = h1.clone();
    h2.position.y = 0.20;
    root.add(barrel, h1, h2);
    localColliders.push({ cx: bx, cz: bz, halfW: 0.36, halfD: 0.36, minY: 0, height: 0.9 });
  });

  // 6. Upper Mezzanine Loft (y = 2.66, z in [-5.1, -1.05]) & Heavy Timber Support Posts
  const loftFrontZ = -1.05;
  const loftDepth = halfD + loftFrontZ; // 4.05m
  const loftCenterZ = (-halfD + loftFrontZ) * 0.5;
  const loftDeck = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 0.16, 0.18, loftDepth), floorWoodMat);
  loftDeck.position.set(0, loftY - 0.09, loftCenterZ);
  loftDeck.receiveShadow = true;
  loftDeck.castShadow = true;
  root.add(loftDeck);

  const frontGirder = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 0.12, 0.26, 0.26), darkTimberMat);
  frontGirder.position.set(0, loftY - 0.22, loftFrontZ + 0.05);
  root.add(frontGirder);
  [-3.85, -0.35, 3.15].forEach((px) => {
    const colPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, loftY - 0.2, 0.22), darkTimberMat);
    colPost.position.set(px, (loftY - 0.2) * 0.5, loftFrontZ + 0.05);
    root.add(colPost);
    localColliders.push({ cx: px, cz: loftFrontZ + 0.05, halfW: 0.18, halfD: 0.18, minY: 0, height: loftY - 0.1 });
  });

  // Mezzanine balcony railing overlooking the ground floor (leaves open gap on left x in [-5.95, -4.15] for staircase landing!)
  const railStartX = -4.05;
  const railEndX = halfW - 0.18;
  const railLen = railEndX - railStartX;
  const railMidX = (railStartX + railEndX) * 0.5;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.11, 0.13), darkTimberMat);
  topRail.position.set(railMidX, loftY + 0.90, loftFrontZ + 0.06);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.09, 0.11), darkTimberMat);
  botRail.position.set(railMidX, loftY + 0.12, loftFrontZ + 0.06);
  root.add(topRail, botRail);
  for (let bx = railStartX; bx <= railEndX + 0.01; bx += 0.52) {
    const isNewel = bx === railStartX || Math.abs(bx - railEndX) < 0.35 || Math.abs(bx - 1.15) < 0.28;
    const bal = new THREE.Mesh(
      new THREE.BoxGeometry(isNewel ? 0.13 : 0.065, isNewel ? 1.02 : 0.78, isNewel ? 0.13 : 0.065),
      darkTimberMat,
    );
    bal.position.set(Math.min(bx, railEndX), loftY + (isNewel ? 0.51 : 0.50), loftFrontZ + 0.06);
    root.add(bal);
  }
  // Upper-floor guard collider so player can look safely over the mezzanine without falling straight down
  localColliders.push({
    cx: railMidX - 0.07,
    cz: loftFrontZ + 0.04,
    halfW: railLen * 0.5 + 0.09,
    halfD: 0.22,
    minY: loftY - 0.25,
    height: 1.65,
  });

  // 7. Walkable Wooden Staircase climbing smoothly along Left Wall (-X, x in [-6.0, -4.15]) from z = +3.10 (y=0) to z = -1.05 (y=loftY)
  const stairX = -5.05;
  const stairW = 1.72;
  const stairBotZ = 3.10;
  const stairTopZ = loftFrontZ;
  const stepCount = 13;
  for (let s = 0; s < stepCount; s++) {
    const f = (s + 1) / stepCount;
    const sy = f * loftY;
    const sz = THREE.MathUtils.lerp(stairBotZ, stairTopZ, (s + 0.5) / stepCount);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(stairW, 0.14, (stairBotZ - stairTopZ) / stepCount + 0.08), warmFurnitureMat);
    tread.position.set(stairX, sy - 0.07, sz);
    tread.receiveShadow = true;
    root.add(tread);
  }
  const stairSpanZ = stairBotZ - stairTopZ;
  const stairDiag = Math.hypot(stairSpanZ, loftY);
  const stairPitch = Math.atan2(loftY, stairSpanZ);
  [-stairW * 0.48, stairW * 0.48].forEach((ox) => {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, stairDiag), darkTimberMat);
    stringer.position.set(stairX + ox, loftY * 0.5 - 0.12, (stairBotZ + stairTopZ) * 0.5);
    stringer.rotation.x = stairPitch;
    root.add(stringer);
  });
  // Inner stair handrail
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.10, stairDiag), darkTimberMat);
  stairRail.position.set(stairX + stairW * 0.48, loftY * 0.5 + 0.84, (stairBotZ + stairTopZ) * 0.5);
  stairRail.rotation.x = stairPitch;
  root.add(stairRail);
  for (let p = 0; p <= 4; p++) {
    const f = p / 4;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), darkTimberMat);
    sp.position.set(stairX + stairW * 0.48, f * loftY + 0.42, THREE.MathUtils.lerp(stairBotZ, stairTopZ, f));
    root.add(sp);
  }

  // 8. Upper Loft Hero Double Bed with Olive-Green Duvet, Pillows, Foot Chest, Rug, Nightstand, Dresser & Bookshelves
  const bedX = 0.85;
  const bedZ = -3.45;
  const loftRug = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 2.85), rugMat);
  loftRug.rotation.x = -Math.PI / 2;
  loftRug.position.set(bedX, loftY + 0.024, bedZ + 0.35);
  loftRug.receiveShadow = true;
  root.add(loftRug);

  const bedGroup = new THREE.Group();
  bedGroup.position.set(bedX, loftY, bedZ);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.38, 2.32), darkTimberMat);
  bedFrame.position.y = 0.26;
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.32, 0.16), darkTimberMat);
  headboard.position.set(0, 0.68, -1.12);
  const footboard = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.68, 0.14), darkTimberMat);
  footboard.position.set(0, 0.38, 1.12);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 2.08), creamLinenMat);
  mattress.position.set(0, 0.52, 0);
  // Signature olive-green draped duvet & folded cream sheet rim
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.22, 1.52), oliveBlanketMat);
  duvet.position.set(0, 0.58, 0.26);
  const sheetFold = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.14, 0.26), creamLinenMat);
  sheetFold.position.set(0, 0.64, -0.50);
  ([-0.48, 0.48] as const).forEach((px) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.44), creamLinenMat);
    pillow.position.set(px, 0.72, -0.82);
    pillow.rotation.x = 0.14;
    bedGroup.add(pillow);
  });
  // Iron-banded wooden storage chest at foot of bed
  const footChest = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.48, 0.54), warmFurnitureMat);
  footChest.position.set(0, 0.24, 1.52);
  const chestBandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.50, 0.56), ironMat);
  chestBandL.position.set(-0.44, 0.24, 1.52);
  const chestBandR = chestBandL.clone();
  chestBandR.position.x = 0.44;
  bedGroup.add(bedFrame, headboard, footboard, mattress, duvet, sheetFold, footChest, chestBandL, chestBandR);
  root.add(bedGroup);
  localColliders.push({ cx: bedX, cz: bedZ + 0.12, halfW: 1.14, halfD: 1.48, minY: loftY - 0.1, height: 1.5 });

  // Bedside nightstand with glowing bedside candle
  const nightstand = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.58), warmFurnitureMat);
  nightstand.position.set(-0.68, loftY + 0.31, -4.35);
  const nsCandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.18, 7), creamLinenMat);
  nsCandle.position.set(-0.68, loftY + 0.71, -4.32);
  const nsFlame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.10, 6), flameMat);
  nsFlame.position.set(-0.68, loftY + 0.84, -4.32);
  nsFlame.userData.baseY = loftY + 0.84;
  flameMeshes.push(nsFlame);
  root.add(nightstand, nsCandle, nsFlame);
  localColliders.push({ cx: -0.68, cz: -4.35, halfW: 0.38, halfD: 0.34, minY: loftY - 0.1, height: 0.9 });

  // Dresser chest on back-left loft + loaded wooden bookshelves on back-right loft
  const dresser = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.92, 0.64), warmFurnitureMat);
  dresser.position.set(-2.95, loftY + 0.46, -4.48);
  root.add(dresser);
  localColliders.push({ cx: -2.95, cz: -4.48, halfW: 0.88, halfD: 0.38, minY: loftY - 0.1, height: 1.1 });

  addShelfUnit(4.55, loftY, -4.68, 0, 1.85, 2.20, true);
  addShelfUnit(halfW - 0.36, loftY, -3.55, -Math.PI / 2, 1.75, 2.20, true);
  localColliders.push({ cx: 4.55, cz: -4.64, halfW: 0.98, halfD: 0.36, minY: loftY - 0.1, height: 2.3 });
  localColliders.push({ cx: halfW - 0.36, cz: -3.55, halfW: 0.30, halfD: 0.92, minY: loftY - 0.1, height: 2.3 });

  // 9. Warm Cozy Interior Lighting Rig (3 pooled point lights)
  const mainLampLight = new THREE.PointLight(0xffc374, 4.4, 20, 1.35);
  mainLampLight.position.set(0.2, 4.45, 1.1);
  const hearthLight = new THREE.PointLight(0xff7f2a, 4.1, 14, 1.45);
  hearthLight.position.set(halfW - 1.55, 1.35, fpZ);
  const loftLight = new THREE.PointLight(0xffd089, 3.6, 14, 1.35);
  loftLight.position.set(0.85, loftY + 2.05, -2.85);
  root.add(mainLampLight, hearthLight, loftLight);
  lanternLights.push(mainLampLight, hearthLight, loftLight);

  // Suspended rustic wrought-iron lantern fixture above dining hall
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), ironMat);
  chain.position.set(0.2, wallH + peakH - 1.05, 1.1);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 7, 18), ironMat);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.set(0.2, wallH - 0.22, 1.1);
  root.add(chain, wheel);
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2;
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 6), flameMat);
    fl.position.set(0.2 + Math.cos(a) * 0.66, wallH - 0.08, 1.1 + Math.sin(a) * 0.66);
    fl.userData.baseY = fl.position.y;
    flameMeshes.push(fl);
    root.add(fl);
  }

  // Pure stateless walkable floor height (handles ground floor, left wooden staircase, and upper mezzanine loft)
  const groundHeightAt = (worldX: number, worldZ: number, refY?: number): number => {
    const lx = worldX - origin.x;
    const lz = worldZ - origin.z;
    const effectiveRefY = refY !== undefined ? refY : origin.y;
    const curUpper = effectiveRefY >= origin.y + loftY * 0.40;
    // Left staircase ramp band with generous lateral & top-landing overlap so stepping onto/off the loft never drops
    if (lx >= -6.30 && lx <= -3.82 && lz <= stairBotZ + 0.35 && lz >= stairTopZ - 0.50) {
      const f = THREE.MathUtils.clamp((stairBotZ - lz) / (stairBotZ - stairTopZ), 0, 1);
      if (curUpper && lz <= stairTopZ + 0.22) {
        return origin.y + loftY;
      }
      return origin.y + f * loftY;
    }
    if (curUpper && lz <= loftFrontZ + 0.55) {
      return origin.y + loftY;
    }
    return origin.y;
  };

  // Subtle floating cream 'Z' sprites displayed gently above the pillow while Mike sleeps
  const zCanvas = document.createElement('canvas');
  zCanvas.width = 64;
  zCanvas.height = 64;
  const zCtx = zCanvas.getContext('2d')!;
  zCtx.font = 'bold 44px Georgia, serif';
  zCtx.textAlign = 'center';
  zCtx.textBaseline = 'middle';
  zCtx.fillStyle = '#fef3c7';
  zCtx.fillText('Z', 32, 34);
  const zTex = new THREE.CanvasTexture(zCanvas);
  zTex.colorSpace = THREE.SRGBColorSpace;
  const sleepZGroup = new THREE.Group();
  sleepZGroup.position.set(0.42, loftY + 1.08, -4.08);
  const sleepZSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0, depthWrite: false }),
    );
    sleepZSprites.push(sp);
    sleepZGroup.add(sp);
  }
  sleepZGroup.visible = false;
  root.add(sleepZGroup);

  const setStoredAppleCount = (count: number) => {
    const clamped = Math.max(0, Math.min(homeApples.length, count));
    for (let i = 0; i < homeApples.length; i++) {
      homeApples[i].visible = i < clamped;
    }
  };

  const setCookingActive = (active: boolean, elapsed: number) => {
    stewMesh.position.y = active ? 0.808 + Math.sin(elapsed * 7.5) * 0.008 : 0.798;
    for (let s = 0; s < steamPuffs.length; s++) {
      const puff = steamPuffs[s];
      puff.visible = active;
      if (!active) continue;
      const phase = (elapsed * 0.65 + s * 0.25) % 1;
      puff.position.set(
        Math.sin(elapsed * 2.4 + s * 1.9) * 0.075,
        0.86 + phase * 0.62,
        Math.cos(elapsed * 2.1 + s * 1.4) * 0.06,
      );
      const sc = 0.65 + phase * 1.15;
      puff.scale.setScalar(sc);
      (puff.material as THREE.MeshBasicMaterial).opacity = Math.sin(phase * Math.PI) * 0.34;
    }
  };

  const setSleepingZActive = (active: boolean, elapsed: number) => {
    sleepZGroup.visible = active;
    if (!active) return;
    for (let i = 0; i < sleepZSprites.length; i++) {
      const sp = sleepZSprites[i];
      const phase = (elapsed * 0.42 + i / sleepZSprites.length) % 1;
      sp.position.set(Math.sin(phase * Math.PI * 2 + i) * 0.11, phase * 0.82, phase * 0.16);
      const sc = 0.14 + phase * 0.16;
      sp.scale.set(sc, sc, 1);
      (sp.material as THREE.SpriteMaterial).opacity = Math.sin(phase * Math.PI) * 0.85;
    }
  };

  return {
    group: root,
    localColliders,
    flameMeshes,
    lanternLights,
    groundHeightAt,
    resetFloor: () => {},
    spawn: { x: origin.x + doorX, y: origin.y, z: origin.z + halfD - 1.35, yaw: Math.PI },
    doorExitPos: { x: origin.x + doorX, y: origin.y, z: origin.z + halfD - 0.72 },
    eatTablePos: { x: origin.x + tblX, y: origin.y, z: origin.z + tblZ + 1.15 },
    sleepBedPos: { x: origin.x + bedX - 1.18, y: origin.y + loftY, z: origin.z + bedZ + 0.42 },
    homeWaterBucket,
    homeGroceryBag,
    mikeTeaSet,
    mikeMealPlate,
    setStoredAppleCount,
    setCookingActive,
    setSleepingZActive,
  };
}

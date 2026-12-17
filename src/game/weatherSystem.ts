import * as THREE from 'three';

export interface StreetLightAnchor {
  x: number;
  y: number;
  z: number;
  groundY: number;
  radius: number;
  intensity: number;
  color: number;
}

export interface RoofDripAnchor {
  x: number;
  z: number;
  roofY: number;
  groundY: number;
  isTree?: boolean;
}

export interface PuddlePlacement {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  rotY: number;
  phase: number;
  isRoofDrip?: boolean;
}

export interface WaterFlowPathPoint {
  x: number;
  y: number;
  z: number;
}

export interface WoodenDeckSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

let cachedPuddleTex: THREE.CanvasTexture | null = null;
let cachedGlowPoolTex: THREE.CanvasTexture | null = null;
let cachedFlowTex: THREE.CanvasTexture | null = null;
let cachedSwirlTex: THREE.CanvasTexture | null = null;

function getPuddleTexture(): THREE.CanvasTexture {
  if (cachedPuddleTex) return cachedPuddleTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - cx) / cx;
      const ny = (y - cy) / cy;
      const ang = Math.atan2(ny, nx);
      const wobble =
        1.0 +
        0.11 * Math.sin(ang * 3.0 + 0.6) +
        0.07 * Math.cos(ang * 5.0 - 1.1) +
        0.04 * Math.sin(ang * 7.0 + 2.0);
      const r = Math.hypot(nx, ny) / wobble;
      const alpha = THREE.MathUtils.clamp(1.0 - THREE.MathUtils.smoothstep(r, 0.56, 0.96), 0, 1);
      const rim = THREE.MathUtils.smoothstep(r, 0.45, 0.85) * 20;
      const idx = (y * size + x) * 4;
      d[idx] = Math.min(255, 165 + rim);
      d[idx + 1] = Math.min(255, 198 + rim);
      d[idx + 2] = Math.min(255, 224 + rim);
      d[idx + 3] = Math.round(alpha * 220);
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedPuddleTex = tex;
  return tex;
}

function getGlowPoolTexture(): THREE.CanvasTexture {
  if (cachedGlowPoolTex) return cachedGlowPoolTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255, 222, 148, 0.92)');
  grad.addColorStop(0.38, 'rgba(255, 194, 96, 0.44)');
  grad.addColorStop(0.72, 'rgba(245, 158, 66, 0.14)');
  grad.addColorStop(1.0, 'rgba(245, 158, 66, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedGlowPoolTex = tex;
  return tex;
}

function getWaterFlowTexture(): THREE.CanvasTexture {
  if (cachedFlowTex) return cachedFlowTex;
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Vivid sky-cerulean flowing water body with glistening soft rim highlights
  const edgeGrad = ctx.createLinearGradient(0, 0, w, 0);
  edgeGrad.addColorStop(0.0, 'rgba(65, 165, 240, 0.0)');
  edgeGrad.addColorStop(0.14, 'rgba(85, 185, 250, 0.72)');
  edgeGrad.addColorStop(0.35, 'rgba(130, 212, 255, 0.94)');
  edgeGrad.addColorStop(0.5, 'rgba(205, 242, 255, 0.98)');
  edgeGrad.addColorStop(0.65, 'rgba(130, 212, 255, 0.94)');
  edgeGrad.addColorStop(0.86, 'rgba(85, 185, 250, 0.72)');
  edgeGrad.addColorStop(1.0, 'rgba(65, 165, 240, 0.0)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, w, h);

  // Crisp bright directional specular flow threads
  for (let i = 0; i < 18; i++) {
    const sx = w * (0.16 + ((i * 37) % 68) / 100);
    const sy = ((i * 29) % 104) * 1.05;
    const len = 20 + (i % 4) * 10;
    const g = ctx.createLinearGradient(sx, sy, sx, sy + len);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.92)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  cachedFlowTex = tex;
  return tex;
}

function getSwirlTexture(): THREE.CanvasTexture {
  if (cachedSwirlTex) return cachedSwirlTex;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  for (let arm = 0; arm < 4; arm++) {
    ctx.beginPath();
    const baseAng = (arm * Math.PI) / 2;
    for (let t = 0.08; t <= 1.0; t += 0.04) {
      const a = baseAng + t * 3.1;
      const r = t * size * 0.44;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (t <= 0.1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(220, 242, 255, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedSwirlTex = tex;
  return tex;
}

export interface WorldNightLightController {
  update: (nightMix: number, playerX: number, playerZ: number) => void;
}

export function createPooledStreetLighting(
  parentGroup: THREE.Group,
  anchors: StreetLightAnchor[],
  isMobileGpu: boolean,
): WorldNightLightController {
  const poolTex = getGlowPoolTexture();
  const poolGeo = new THREE.PlaneGeometry(1, 1);
  poolGeo.rotateX(-Math.PI / 2);

  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    color: 0xffcf7d,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const poolMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    const m = new THREE.Mesh(poolGeo, poolMat);
    m.position.set(a.x, a.groundY + 0.032, a.z);
    m.scale.set(a.radius * 2, 1, a.radius * 2);
    m.visible = false;
    parentGroup.add(m);
    poolMeshes.push(m);
  }

  // Real dynamic PointLight pool snapping smoothly to nearest street lamps, shops & houses around player
  const realLightCount = isMobileGpu ? 4 : 6;
  const pointLights: THREE.PointLight[] = [];
  for (let i = 0; i < realLightCount; i++) {
    const pl = new THREE.PointLight(0xffcb77, 0, 18.5, 1.5);
    pl.position.set(0, -50, 0);
    parentGroup.add(pl);
    pointLights.push(pl);
  }

  const bestIdx = new Int32Array(realLightCount);
  const bestDist = new Float32Array(realLightCount);

  const update = (nightMix: number, playerX: number, playerZ: number) => {
    const k = THREE.MathUtils.clamp(nightMix, 0, 1);
    const showPools = k > 0.02;
    poolMat.opacity = k * 0.50;
    for (let i = 0; i < poolMeshes.length; i++) {
      poolMeshes[i].visible = showPools;
    }

    if (k <= 0.02 || anchors.length === 0) {
      for (let i = 0; i < pointLights.length; i++) {
        pointLights[i].intensity = 0;
      }
      return;
    }

    for (let s = 0; s < realLightCount; s++) {
      bestIdx[s] = -1;
      bestDist[s] = 1e9;
    }

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dSq = (a.x - playerX) * (a.x - playerX) + (a.z - playerZ) * (a.z - playerZ);
      if (dSq >= bestDist[realLightCount - 1]) continue;
      for (let s = 0; s < realLightCount; s++) {
        if (dSq < bestDist[s]) {
          for (let j = realLightCount - 1; j > s; j--) {
            bestDist[j] = bestDist[j - 1];
            bestIdx[j] = bestIdx[j - 1];
          }
          bestDist[s] = dSq;
          bestIdx[s] = i;
          break;
        }
      }
    }

    for (let s = 0; s < realLightCount; s++) {
      const idx = bestIdx[s];
      const pl = pointLights[s];
      if (idx < 0) {
        pl.intensity = 0;
        continue;
      }
      const a = anchors[idx];
      pl.position.set(a.x, a.y, a.z);
      pl.color.setHex(a.color);
      pl.distance = a.radius * 3.4;
      pl.intensity = a.intensity * k;
    }
  };

  return { update };
}

export interface WorldRainEffectsController {
  update: (
    elapsed: number,
    dt: number,
    rainMix: number,
    puddleLevel: number,
    nightMix: number,
    playerX: number,
    playerZ: number,
    dripMix?: number,
    lookDirX?: number,
    lookDirZ?: number,
  ) => void;
}

export function createWorldRainAndPuddleEffects(opts: {
  parentGroup: THREE.Group;
  puddles: PuddlePlacement[];
  roofDrips: RoofDripAnchor[];
  flowStreams?: WaterFlowPathPoint[][];
  drainSwirls?: { x: number; y: number; z: number; radius: number }[];
  woodenDecks?: WoodenDeckSurface[];
  isMobileGpu: boolean;
  enableDripDrops?: boolean;
  isDeckRainBlockedAt?: (x: number, y: number, z: number) => boolean;
}): WorldRainEffectsController {
  const {
    parentGroup,
    puddles,
    roofDrips,
    flowStreams = [],
    drainSwirls = [],
    woodenDecks = [],
    isMobileGpu,
    enableDripDrops = false,
    isDeckRainBlockedAt,
  } = opts;
  const dummy = new THREE.Object3D();

  // 1. Expanding Ground Puddles + Raindrop Ripple Rings
  const puddleTex = getPuddleTexture();
  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  puddleGeo.rotateX(-Math.PI / 2);

  const puddleMat = new THREE.MeshStandardMaterial({
    map: puddleTex,
    color: 0x7da2c0,
    roughness: 0.05,
    metalness: 0.38,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  const puddleMesh = new THREE.InstancedMesh(puddleGeo, puddleMat, Math.max(1, puddles.length));
  puddleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puddleMesh.frustumCulled = false;
  puddleMesh.visible = false;
  puddleMesh.renderOrder = 2;
  parentGroup.add(puddleMesh);

  // Crisp raindrop impact rings + splash droplets hovering on active puddles during rainfall
  const rippleGeo = new THREE.RingGeometry(0.082, 0.128, 18);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const maxRipples = Math.min(isMobileGpu ? 104 : 184, Math.max(1, puddles.length * 4));
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, Math.max(1, maxRipples));
  rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rippleMesh.frustumCulled = false;
  rippleMesh.visible = false;
  rippleMesh.renderOrder = 3;
  parentGroup.add(rippleMesh);

  const puddleDropGeo = new THREE.CylinderGeometry(0.008, 0.020, 0.072, 5);
  const puddleDropMat = new THREE.MeshBasicMaterial({
    color: 0xe6f6ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const puddleDropMesh = new THREE.InstancedMesh(puddleDropGeo, puddleDropMat, Math.max(1, maxRipples));
  puddleDropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puddleDropMesh.frustumCulled = false;
  puddleDropMesh.visible = false;
  puddleDropMesh.renderOrder = 4;
  parentGroup.add(puddleDropMesh);

  const puddleOrder = new Int32Array(Math.max(1, puddles.length));
  const puddleScores = new Float32Array(Math.max(1, puddles.length));
  for (let i = 0; i < puddles.length; i++) puddleOrder[i] = i;

  // 2. Tree Canopy & Eave Water Drips (delicate droplets falling beneath branches & eaves)
  const dropsPerEave = 3;
  const maxRoofDrops = Math.min(roofDrips.length * dropsPerEave, isMobileGpu ? 270 : 480);
  const activeDripCount = Math.min(roofDrips.length, Math.floor(maxRoofDrops / dropsPerEave));
  const dropGeo = new THREE.CylinderGeometry(0.009, 0.018, 0.22, 5);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xd8f1ff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const roofDropMesh = new THREE.InstancedMesh(dropGeo, dropMat, Math.max(1, activeDripCount * dropsPerEave));
  roofDropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  roofDropMesh.frustumCulled = false;
  roofDropMesh.visible = false;
  parentGroup.add(roofDropMesh);
  const dripOrder = new Int32Array(Math.max(1, roofDrips.length));
  const dripDistSq = new Float32Array(Math.max(1, roofDrips.length));
  for (let i = 0; i < roofDrips.length; i++) dripOrder[i] = i;
  let lastDripSortX = 1e6;
  let lastDripSortZ = 1e6;
  let lastDripLookX = 1e6;
  let lastDripLookZ = 1e6;

  // 3. Prominent Directional Flowing Rainwater Runoff Streams (towards beach sea or storm drains)
  const flowTex = getWaterFlowTexture();
  const flowMat = new THREE.MeshStandardMaterial({
    map: flowTex,
    color: 0xb8e6ff,
    emissive: 0x1d6ea8,
    emissiveIntensity: 0.34,
    roughness: 0.05,
    metalness: 0.36,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
  });

  const streamMeshes: THREE.Mesh[] = [];
  for (let s = 0; s < flowStreams.length; s++) {
    const pts = flowStreams[s];
    if (pts.length < 2) continue;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    let totalLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      if (i > 0) {
        totalLen += Math.hypot(p.x - prev.x, p.z - prev.z);
      }
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const nx = -tz / tLen;
      const nz = tx / tLen;
      const t = i / (pts.length - 1);
      // Prominent snake-like water runoff ribbon tapering gracefully at ends
      const halfW = 0.145 + Math.sin(t * Math.PI) * 0.085;

      positions.push(
        p.x - nx * halfW,
        p.y + 0.052,
        p.z - nz * halfW,
        p.x + nx * halfW,
        p.y + 0.052,
        p.z + nz * halfW,
      );
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, totalLen * 1.1, 1, totalLen * 1.1);

      if (i < pts.length - 1) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const mesh = new THREE.Mesh(geo, flowMat);
    mesh.visible = false;
    mesh.renderOrder = 3;
    parentGroup.add(mesh);
    streamMeshes.push(mesh);
  }

  // 4. Swirling drain vortex meshes inside Sailor's Meadow storm grates
  const swirlTex = getSwirlTexture();
  const swirlGeo = new THREE.PlaneGeometry(1, 1);
  swirlGeo.rotateX(-Math.PI / 2);
  const swirlMat = new THREE.MeshBasicMaterial({
    map: swirlTex,
    color: 0xd0ecff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const swirlMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < drainSwirls.length; i++) {
    const ds = drainSwirls[i];
    const sm = new THREE.Mesh(swirlGeo, swirlMat);
    sm.position.set(ds.x, ds.y + 0.025, ds.z);
    sm.scale.setScalar(ds.radius * 2);
    sm.visible = false;
    sm.renderOrder = 4;
    parentGroup.add(sm);
    swirlMeshes.push(sm);
  }

  // 5. Wooden Roads & Harbor Pier Raindrop Splash Droplets + Impact Rings
  const maxWoodDrops = woodenDecks.length > 0 ? (isMobileGpu ? 64 : 112) : 0;
  const woodRingGeo = new THREE.RingGeometry(0.036, 0.068, 14);
  woodRingGeo.rotateX(-Math.PI / 2);
  const woodRingMat = new THREE.MeshBasicMaterial({
    color: 0xe6f6ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const woodRingMesh =
    maxWoodDrops > 0
      ? new THREE.InstancedMesh(woodRingGeo, woodRingMat, maxWoodDrops)
      : null;
  if (woodRingMesh) {
    woodRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    woodRingMesh.frustumCulled = false;
    woodRingMesh.visible = false;
    woodRingMesh.renderOrder = 4;
    parentGroup.add(woodRingMesh);
  }

  const woodDropGeo = new THREE.CylinderGeometry(0.008, 0.018, 0.075, 5);
  const woodDropMat = new THREE.MeshBasicMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const woodSplashMesh =
    maxWoodDrops > 0
      ? new THREE.InstancedMesh(woodDropGeo, woodDropMat, maxWoodDrops)
      : null;
  if (woodSplashMesh) {
    woodSplashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    woodSplashMesh.frustumCulled = false;
    woodSplashMesh.visible = false;
    woodSplashMesh.renderOrder = 5;
    parentGroup.add(woodSplashMesh);
  }

  const nearbyDeckIndices: number[] = [];
  const nearbyDeckAreas: number[] = [];

  const update = (
    elapsed: number,
    dt: number,
    rainMix: number,
    puddleLevel: number,
    nightMix: number,
    playerX: number,
    playerZ: number,
    dripMix = rainMix,
    lookDirX = 0,
    lookDirZ = 1,
  ) => {
    const pLevel = THREE.MathUtils.clamp(puddleLevel, 0, 1);
    const rMix = THREE.MathUtils.clamp(rainMix, 0, 1);
    const dMix = THREE.MathUtils.clamp(dripMix, 0, 1);

    // Subtle puddle tint adapts between bright sky-reflective day and moody night
    puddleMat.color.setRGB(
      THREE.MathUtils.lerp(0.50, 0.16, nightMix),
      THREE.MathUtils.lerp(0.66, 0.25, nightMix),
      THREE.MathUtils.lerp(0.78, 0.38, nightMix),
    );
    flowMat.color.setRGB(
      THREE.MathUtils.lerp(0.68, 0.26, nightMix),
      THREE.MathUtils.lerp(0.88, 0.44, nightMix),
      THREE.MathUtils.lerp(0.98, 0.62, nightMix),
    );
    flowMat.emissiveIntensity = THREE.MathUtils.lerp(0.34, 0.14, nightMix);

    const scaleCurve = 0.28 + 0.72 * Math.pow(pLevel, 0.65);
    const dripScaleCurve =
      0.20 + 0.80 * Math.pow(THREE.MathUtils.clamp((pLevel - 0.01) / 0.72, 0, 1), 0.70);

    if (pLevel <= 0.01 || puddles.length === 0) {
      puddleMesh.visible = false;
    } else {
      puddleMesh.visible = true;
      puddleMat.opacity = Math.min(0.88, 0.16 + pLevel * 0.76);
      for (let i = 0; i < puddles.length; i++) {
        const p = puddles[i];
        const delayScale = p.isRoofDrip ? dripScaleCurve : scaleCurve;
        dummy.position.set(p.x, p.y + 0.028, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(p.rx * 2 * delayScale, 1, p.rz * 2 * delayScale);
        dummy.updateMatrix();
        puddleMesh.setMatrixAt(i, dummy.matrix);
      }
      puddleMesh.count = puddles.length;
      puddleMesh.instanceMatrix.needsUpdate = true;
    }

    // Crisp raindrop impact rings & splash drops concentrated on puddles visible around player & camera look direction
    if (rMix > 0.08 && pLevel > 0.015 && maxRipples > 0 && puddles.length > 0) {
      rippleMesh.visible = true;
      puddleDropMesh.visible = true;
      rippleMat.opacity = Math.min(0.92, 0.22 + rMix * 0.74);
      puddleDropMat.opacity = Math.min(0.85, rMix * 0.82);
      const focusX = playerX + lookDirX * 7.5;
      const focusZ = playerZ + lookDirZ * 7.5;
      for (let i = 0; i < puddles.length; i++) {
        const p = puddles[i];
        const dPlayer = Math.hypot(p.x - playerX, p.z - playerZ);
        const dFocus = Math.hypot(p.x - focusX, p.z - focusZ);
        puddleScores[i] = Math.min(dPlayer, dFocus * 0.85);
        puddleOrder[i] = i;
      }
      // Partial insertion sort of nearest puddles so nearby & looked-at puddles get multiple crisp ripples
      const topN = Math.min(puddles.length, Math.max(18, Math.floor(maxRipples / 3)));
      for (let i = 0; i < topN; i++) {
        let bestIdx = i;
        let bestVal = puddleScores[puddleOrder[i]];
        for (let j = i + 1; j < puddles.length; j++) {
          const val = puddleScores[puddleOrder[j]];
          if (val < bestVal) {
            bestVal = val;
            bestIdx = j;
          }
        }
        if (bestIdx !== i) {
          const tmp = puddleOrder[i];
          puddleOrder[i] = puddleOrder[bestIdx];
          puddleOrder[bestIdx] = tmp;
        }
      }

      const activePoolCount = Math.min(puddles.length, topN);
      for (let i = 0; i < maxRipples; i++) {
        const p = puddles[puddleOrder[i % activePoolCount]];
        const delayScale = p.isRoofDrip ? dripScaleCurve : scaleCurve;
        const subIdx = Math.floor(i / activePoolCount);
        const cycRaw = elapsed * 2.15 + p.phase * 0.73 + subIdx * 0.37 + i * 0.19;
        const cyc = ((cycRaw % 1) + 1) % 1;
        const epoch = Math.floor(cycRaw);
        const hx = Math.sin(i * 19.37 + epoch * 43.1 + p.phase) * 0.34;
        const hz = Math.cos(i * 23.81 + epoch * 31.7 + p.phase) * 0.34;
        const cosP = Math.cos(p.rotY);
        const sinP = Math.sin(p.rotY);
        const lx = hx * p.rx * delayScale;
        const lz = hz * p.rz * delayScale;
        const rx = p.x + lx * cosP + lz * sinP;
        const rz = p.z - lx * sinP + lz * cosP;

        const maxR = THREE.MathUtils.clamp(Math.min(p.rx, p.rz) * 0.92, 0.38, 0.94) * delayScale;
        const sc = (0.34 + cyc * 1.12) * maxR;
        dummy.position.set(rx, p.y + 0.042, rz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, 1, sc);
        dummy.updateMatrix();
        rippleMesh.setMatrixAt(i, dummy.matrix);

        const hop = Math.sin(cyc * Math.PI);
        dummy.position.set(rx, p.y + 0.044 + hop * 0.085, rz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.95, Math.max(0.12, hop * 1.15), 0.95);
        dummy.updateMatrix();
        puddleDropMesh.setMatrixAt(i, dummy.matrix);
      }
      rippleMesh.count = maxRipples;
      rippleMesh.instanceMatrix.needsUpdate = true;
      puddleDropMesh.count = maxRipples;
      puddleDropMesh.instanceMatrix.needsUpdate = true;
    } else {
      rippleMesh.visible = false;
      puddleDropMesh.visible = false;
    }

    // Animate canopy & eave rain droplets; tree droplets activate when camera turns toward the tree
    if (enableDripDrops && dMix > 0.06 && activeDripCount > 0 && roofDrips.length > 0) {
      const lookLen = Math.hypot(lookDirX, lookDirZ) || 1;
      const lx = lookDirX / lookLen;
      const lz = lookDirZ / lookLen;
      if (
        Math.hypot(playerX - lastDripSortX, playerZ - lastDripSortZ) > 1.4 ||
        Math.hypot(lx - lastDripLookX, lz - lastDripLookZ) > 0.06
      ) {
        lastDripSortX = playerX;
        lastDripSortZ = playerZ;
        lastDripLookX = lx;
        lastDripLookZ = lz;
        const camOriginX = playerX - lx * 3.8;
        const camOriginZ = playerZ - lz * 3.8;
        for (let i = 0; i < roofDrips.length; i++) {
          const rd = roofDrips[i];
          const pDist = Math.hypot(rd.x - playerX, rd.z - playerZ);
          if (rd.isTree) {
            const ox = rd.x - camOriginX;
            const oz = rd.z - camOriginZ;
            const oDist = Math.hypot(ox, oz) || 1;
            const lookDot = (ox * lx + oz * lz) / oDist;
            if (pDist > 42 || lookDot < 0.50) {
              dripDistSq[i] = 1e9;
            } else {
              dripDistSq[i] = pDist * (1.45 - lookDot * 0.7);
            }
          } else {
            dripDistSq[i] = pDist > 36 ? 1e9 : pDist;
          }
          dripOrder[i] = i;
        }
        const topD = Math.min(roofDrips.length, activeDripCount);
        for (let i = 0; i < topD; i++) {
          let bestIdx = i;
          let bestD = dripDistSq[dripOrder[i]];
          for (let j = i + 1; j < roofDrips.length; j++) {
            const val = dripDistSq[dripOrder[j]];
            if (val < bestD) {
              bestD = val;
              bestIdx = j;
            }
          }
          if (bestIdx !== i) {
            const tmp = dripOrder[i];
            dripOrder[i] = dripOrder[bestIdx];
            dripOrder[bestIdx] = tmp;
          }
        }
      }

      let dIdx = 0;
      const dripOffsetsX = [-0.22, 0.20, 0.02];
      const dripOffsetsZ = [0.14, -0.16, 0.24];
      for (let i = 0; i < activeDripCount; i++) {
        const idx = dripOrder[i];
        if (dripDistSq[idx] >= 1e8) break;
        const rd = roofDrips[idx];
        const span = Math.max(0.8, rd.roofY - rd.groundY);
        for (let sub = 0; sub < dropsPerEave; sub++) {
          const speed = 1.25 + ((i + sub) % 3) * 0.30;
          const phase = ((elapsed * speed + i * 0.37 + sub * 0.43) % 1 + 1) % 1;
          const dropY = rd.roofY - phase * phase * span;
          dummy.position.set(rd.x + dripOffsetsX[sub], dropY, rd.z + dripOffsetsZ[sub]);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 0.90 + phase * 0.60, 1);
          dummy.updateMatrix();
          roofDropMesh.setMatrixAt(dIdx++, dummy.matrix);
        }
      }
      if (dIdx > 0) {
        roofDropMesh.visible = true;
        dropMat.opacity = Math.min(0.80, dMix * 0.78);
        roofDropMesh.count = dIdx;
        roofDropMesh.instanceMatrix.needsUpdate = true;
      } else {
        roofDropMesh.visible = false;
      }
    } else {
      roofDropMesh.visible = false;
    }

    // Prominent flowing water streams toward sea & meadow storm drains
    const streamAlpha = THREE.MathUtils.clamp((pLevel - 0.06) * 1.45 * (0.52 + rMix * 0.48), 0, 0.92);
    if (streamAlpha > 0.02 && streamMeshes.length > 0) {
      flowTex.offset.y -= dt * (2.2 + rMix * 1.15);
      flowMat.opacity = streamAlpha;
      for (let i = 0; i < streamMeshes.length; i++) {
        streamMeshes[i].visible = true;
      }
    } else {
      for (let i = 0; i < streamMeshes.length; i++) {
        streamMeshes[i].visible = false;
      }
    }

    // Storm drain swirling vortex animation
    if (streamAlpha > 0.02 && swirlMeshes.length > 0) {
      swirlMat.opacity = Math.min(0.85, streamAlpha * 1.05);
      for (let i = 0; i < swirlMeshes.length; i++) {
        const sm = swirlMeshes[i];
        sm.visible = true;
        sm.rotation.y = elapsed * (2.9 + (i % 2) * 0.75);
      }
    } else {
      for (let i = 0; i < swirlMeshes.length; i++) {
        swirlMeshes[i].visible = false;
      }
    }

    // Wooden boardwalk & harbor pier raindrop impacts (rings + popping micro-droplets, respecting canopy shelter)
    if (woodRingMesh && woodSplashMesh && rMix > 0.10 && woodenDecks.length > 0) {
      const focusX = playerX + lookDirX * 5.0;
      const focusZ = playerZ + lookDirZ * 5.0;
      nearbyDeckIndices.length = 0;
      nearbyDeckAreas.length = 0;
      let totalArea = 0;

      for (let i = 0; i < woodenDecks.length; i++) {
        const d = woodenDecks[i];
        const clX = THREE.MathUtils.clamp(focusX, d.minX, d.maxX);
        const clZ = THREE.MathUtils.clamp(focusZ, d.minZ, d.maxZ);
        if (Math.hypot(clX - focusX, clZ - focusZ) > 26.0) continue;
        // Clamp active sampling region to within 22m around camera focus so long piers concentrate drops visibly
        const subMinX = Math.max(d.minX + 0.18, focusX - 20.0);
        const subMaxX = Math.min(d.maxX - 0.18, focusX + 20.0);
        const subMinZ = Math.max(d.minZ + 0.18, focusZ - 20.0);
        const subMaxZ = Math.min(d.maxZ - 0.18, focusZ + 20.0);
        if (subMaxX <= subMinX || subMaxZ <= subMinZ) continue;
        const area = Math.max(1.0, (subMaxX - subMinX) * (subMaxZ - subMinZ));
        nearbyDeckIndices.push(i);
        nearbyDeckAreas.push(area);
        totalArea += area;
      }

      if (nearbyDeckIndices.length > 0 && totalArea > 0) {
        woodRingMat.opacity = Math.min(0.82, rMix * 0.80);
        woodDropMat.opacity = Math.min(0.78, rMix * 0.76);

        let wIdx = 0;
        for (let n = 0; n < nearbyDeckIndices.length && wIdx < maxWoodDrops; n++) {
          const d = woodenDecks[nearbyDeckIndices[n]];
          const subMinX = Math.max(d.minX + 0.18, focusX - 20.0);
          const subMaxX = Math.min(d.maxX - 0.18, focusX + 20.0);
          const subMinZ = Math.max(d.minZ + 0.18, focusZ - 20.0);
          const subMaxZ = Math.min(d.maxZ - 0.18, focusZ + 20.0);
          const share =
            n === nearbyDeckIndices.length - 1
              ? maxWoodDrops - wIdx
              : Math.max(1, Math.round((nearbyDeckAreas[n] / totalArea) * maxWoodDrops));
          const countForDeck = Math.min(share, maxWoodDrops - wIdx);

          for (let k = 0; k < countForDeck; k++) {
            const seed = nearbyDeckIndices[n] * 97.3 + k * 31.7;
            const cycRaw = elapsed * (2.6 + (k % 3) * 0.35) + ((seed * 0.17) % 1);
            const cyc = ((cycRaw % 1) + 1) % 1;
            const epoch = Math.floor(cycRaw);
            const hx = Math.sin(seed * 12.9898 + epoch * 78.233) * 43758.5453;
            const hz = Math.cos(seed * 41.1234 + epoch * 29.517) * 24634.6345;
            const fx = hx - Math.floor(hx);
            const fz = hz - Math.floor(hz);
            const wx = THREE.MathUtils.lerp(subMinX, subMaxX, fx);
            const wz = THREE.MathUtils.lerp(subMinZ, subMaxZ, fz);
            if (isDeckRainBlockedAt?.(wx, d.topY + 0.1, wz)) continue;

            const ringScale = 0.36 + cyc * 1.12;
            dummy.position.set(wx, d.topY + 0.014, wz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(ringScale, 1, ringScale);
            dummy.updateMatrix();
            woodRingMesh.setMatrixAt(wIdx, dummy.matrix);

            const hop = Math.sin(cyc * Math.PI);
            dummy.position.set(wx, d.topY + 0.025 + hop * 0.095, wz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(0.85, Math.max(0.15, hop * 1.15), 0.85);
            dummy.updateMatrix();
            woodSplashMesh.setMatrixAt(wIdx, dummy.matrix);

            wIdx++;
          }
        }
        woodRingMesh.visible = wIdx > 0;
        woodSplashMesh.visible = wIdx > 0;
        woodRingMesh.count = wIdx;
        woodSplashMesh.count = wIdx;
        woodRingMesh.instanceMatrix.needsUpdate = true;
        woodSplashMesh.instanceMatrix.needsUpdate = true;
      } else {
        woodRingMesh.visible = false;
        woodSplashMesh.visible = false;
      }
    } else if (woodRingMesh && woodSplashMesh) {
      woodRingMesh.visible = false;
      woodSplashMesh.visible = false;
    }
  };

  return { update };
}

export function createStormDrainGrate(): THREE.Group {
  const g = new THREE.Group();
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.45, metalness: 0.78 });
  const pitMat = new THREE.MeshBasicMaterial({ color: 0x05070b });

  // Outer stone rim flush at y = 0..0.03
  const rimFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.035, 0.64), curbMat);
  rimFrame.position.y = 0.015;
  g.add(rimFrame);

  // Dark inner sewer shaft pit
  const pit = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.04, 0.46), pitMat);
  pit.position.y = 0.016;
  g.add(pit);

  // Cast-iron perimeter frame + slotted grate bars
  const frameN = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.044, 0.045), ironMat);
  frameN.position.set(0, 0.018, -0.22);
  const frameS = frameN.clone();
  frameS.position.z = 0.22;
  g.add(frameN, frameS);

  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.044, 0.44), ironMat);
    bar.position.set(i * 0.105, 0.019, 0);
    g.add(bar);
  }
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.042, 0.04), ironMat);
  crossBar.position.set(0, 0.017, 0);
  g.add(crossBar);

  return g;
}

export interface GlobalRainParticleController {
  update: (
    elapsed: number,
    dt: number,
    rainMix: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    waterLevel?: number,
    terrainHeightAt?: (x: number, z: number) => number,
    lookDirX?: number,
    lookDirZ?: number,
    isOverWaterCovered?: (x: number, z: number) => boolean,
    surfaceHeightAt?: (x: number, z: number) => number,
    rainBoost?: number,
    isRainBlockedAt?: (x: number, y: number, z: number) => boolean,
    waterLevelAt?: (x: number, z: number) => number | undefined,
  ) => void;
  setActive: (active: boolean) => void;
}

export function createGlobalRainParticles(scene: THREE.Scene, isMobileGpu: boolean): GlobalRainParticleController {
  const baseDropCount = isMobileGpu ? 420 : 780;
  const dropCount = isMobileGpu ? 1500 : 2800;
  const baseSplashCount = isMobileGpu ? 220 : 360;
  const splashCount = isMobileGpu ? 440 : 760;
  const seaRippleCount = isMobileGpu ? 120 : 210;
  const dropSpread = 56;
  const dropHeight = 24;
  const dummy = new THREE.Object3D();

  // Concentric radial-sorted cell offsets so splashes & sea ripples always cover 360° around player/camera
  const radialGroundCells: [number, number][] = [];
  for (let dz = -10; dz <= 10; dz++) {
    for (let dx = -10; dx <= 10; dx++) {
      if (dx * dx + dz * dz <= 104) radialGroundCells.push([dx, dz]);
    }
  }
  radialGroundCells.sort((a, b) => a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]));

  const radialSeaCells: [number, number][] = [];
  for (let dz = -6; dz <= 6; dz++) {
    for (let dx = -6; dx <= 6; dx++) {
      if (dx * dx + dz * dz <= 42) radialSeaCells.push([dx, dz]);
    }
  }
  radialSeaCells.sort((a, b) => a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]));

  // Thin angled falling rain streak mesh covering wide scene area around player
  const streakGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.76, 4);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xcfe8ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(streakGeo, streakMat, dropCount);
  rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  rainMesh.renderOrder = 6;
  scene.add(rainMesh);

  // Local coordinates wrapped around player within [-28, 28] x [-2, 24] x [-28, 28]
  const drops: { ox: number; oy: number; oz: number; speed: number }[] = [];
  for (let i = 0; i < dropCount; i++) {
    drops.push({
      ox: (Math.random() - 0.5) * dropSpread,
      oy: Math.random() * dropHeight,
      oz: (Math.random() - 0.5) * dropSpread,
      speed: 16.5 + Math.random() * 7.5,
    });
  }

  // World-grid-anchored ground raindrop impact rings snapped to terrain/road/deck height
  const splashGeo = new THREE.RingGeometry(0.048, 0.092, 14);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xe2f1ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  splashMesh.frustumCulled = false;
  splashMesh.visible = false;
  splashMesh.renderOrder = 4;
  scene.add(splashMesh);

  // Tiny popping micro-droplets bursting upward from each ground impact ring
  const groundDropGeo = new THREE.CylinderGeometry(0.007, 0.018, 0.064, 5);
  const groundDropMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const groundDropMesh = new THREE.InstancedMesh(groundDropGeo, groundDropMat, splashCount);
  groundDropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  groundDropMesh.frustumCulled = false;
  groundDropMesh.visible = false;
  groundDropMesh.renderOrder = 5;
  scene.add(groundDropMesh);

  // Crisp small concentric raindrop impact rings on sea water when approaching the shore during rainfall
  const seaRippleGeo = new THREE.RingGeometry(0.052, 0.098, 16);
  seaRippleGeo.rotateX(-Math.PI / 2);
  const seaRippleMat = new THREE.MeshBasicMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const seaRippleMesh = new THREE.InstancedMesh(seaRippleGeo, seaRippleMat, seaRippleCount);
  seaRippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  seaRippleMesh.frustumCulled = false;
  seaRippleMesh.visible = false;
  seaRippleMesh.renderOrder = 4;
  scene.add(seaRippleMesh);

  const seaDropGeo = new THREE.CylinderGeometry(0.008, 0.018, 0.068, 5);
  const seaDropMat = new THREE.MeshBasicMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const seaDropMesh = new THREE.InstancedMesh(seaDropGeo, seaDropMat, seaRippleCount);
  seaDropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  seaDropMesh.frustumCulled = false;
  seaDropMesh.visible = false;
  seaDropMesh.renderOrder = 5;
  scene.add(seaDropMesh);

  let enabled = true;

  const update = (
    elapsed: number,
    dt: number,
    rainMix: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    waterLevel?: number,
    terrainHeightAt?: (x: number, z: number) => number,
    lookDirX = 0,
    lookDirZ = 1,
    isOverWaterCovered?: (x: number, z: number) => boolean,
    surfaceHeightAt?: (x: number, z: number) => number,
    rainBoost = 1.0,
    isRainBlockedAt?: (x: number, y: number, z: number) => boolean,
    waterLevelAt?: (x: number, z: number) => number | undefined,
  ) => {
    const r = THREE.MathUtils.clamp(rainMix, 0, 1);
    const boost = Math.max(1.0, rainBoost);
    const heavyExtra = Math.max(0, boost - 1.0);
    if (!enabled || r <= 0.02) {
      rainMesh.visible = false;
      splashMesh.visible = false;
      groundDropMesh.visible = false;
      seaRippleMesh.visible = false;
      seaDropMesh.visible = false;
      return;
    }

    rainMesh.visible = true;
    streakMat.opacity = Math.min(0.76, r * (0.44 + heavyExtra * 0.12));
    const activeDrops = Math.min(
      dropCount,
      Math.max(60, Math.round(baseDropCount * boost * Math.min(1, r * 1.15))),
    );
    const fallSpeedMult = 1.0 + Math.min(0.65, heavyExtra * 0.24);
    const windSlope = 1.8 + Math.min(2.6, heavyExtra * 1.1);
    const streakWidthScale = 1.0 + Math.min(0.45, heavyExtra * 0.18);
    const streakLenScale = 0.8 + r * (0.4 + Math.min(0.65, heavyExtra * 0.25));

    for (let i = 0; i < activeDrops; i++) {
      const d = drops[i];
      d.oy -= d.speed * fallSpeedMult * dt;
      d.ox -= windSlope * dt;
      if (d.oy < -2.0) {
        d.oy += dropHeight + 2.0;
        d.ox = (Math.random() - 0.5) * dropSpread;
        d.oz = (Math.random() - 0.5) * dropSpread;
      }
      const wx = playerX + d.ox;
      const wy = playerY + d.oy;
      const wz = playerZ + d.oz;
      if (isRainBlockedAt?.(wx, wy, wz)) {
        dummy.position.set(wx, wy, wz);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      dummy.position.set(wx, wy, wz);
      dummy.rotation.set(0.06, 0, 0.11 + Math.min(0.08, heavyExtra * 0.03));
      dummy.scale.set(streakWidthScale, streakLenScale, streakWidthScale);
      dummy.updateMatrix();
      rainMesh.setMatrixAt(i, dummy.matrix);
    }
    rainMesh.count = activeDrops;
    rainMesh.instanceMatrix.needsUpdate = true;

    // World-anchored ground raindrop impact rings & micro-splash droplets evenly covering 360° around player
    const impactSampler = surfaceHeightAt ?? terrainHeightAt;
    const impactCell = heavyExtra > 0.5 ? 2.15 : 2.65;
    const gBaseCx = Math.floor(playerX / impactCell);
    const gBaseCz = Math.floor(playerZ / impactCell);
    const maxGroundSplashes = Math.min(
      splashCount,
      Math.max(32, Math.round(baseSplashCount * Math.min(2.2, boost) * Math.min(1, r * 1.15))),
    );
    const splashPasses = heavyExtra > 0.5 ? 3 : 2;
    let gIdx = 0;

    for (let k = 0; k < splashPasses && gIdx < maxGroundSplashes; k++) {
      for (let c = 0; c < radialGroundCells.length && gIdx < maxGroundSplashes; c++) {
        const cx = gBaseCx + radialGroundCells[c][0];
        const cz = gBaseCz + radialGroundCells[c][1];
        const h1 = Math.sin(cx * 91.7 + cz * 243.1 + k * 57.3) * 39281.4123;
        const h2 = Math.sin(cx * 187.3 + cz * 131.9 + k * 29.7) * 27451.8317;
        const f1 = h1 - Math.floor(h1);
        const f2 = h2 - Math.floor(h2);
        const phase = ((cx * 0.41 + cz * 0.67 + k * 0.51 + f1 * 0.72) % 1 + 1) % 1;
        const cycRaw = elapsed * (2.75 + Math.min(1.1, heavyExtra * 0.35)) + phase;
        const cyc = ((cycRaw % 1) + 1) % 1;
        const epoch = Math.floor(cycRaw);
        const jx = (Math.sin(cx * 37.9 + epoch * 19.3 + k * 11.7) * 0.5 + 0.5) * (impactCell * 0.85) + 0.15;
        const jz = (Math.cos(cz * 49.1 + epoch * 27.1 + k * 15.3) * 0.5 + 0.5) * (impactCell * 0.85) + 0.15;
        const wx = cx * impactCell + jx;
        const wz = cz * impactCell + jz;

        if (Math.hypot(wx - playerX, wz - playerZ) > 25.5) continue;
        const gy = impactSampler ? impactSampler(wx, wz) : playerY;
        if (Math.abs(gy - playerY) > 16.0) continue;
        const localW = waterLevelAt ? waterLevelAt(wx, wz) : waterLevel;
        if (typeof localW === 'number' && gy <= localW + 0.04) continue;
        if (isRainBlockedAt?.(wx, gy + 0.15, wz)) continue;

        const ringScale = (0.34 + cyc * 1.18) * (0.78 + f2 * 0.42);
        const ringFade = Math.max(0.05, 1 - cyc * 0.58);
        dummy.position.set(wx, gy + 0.025, wz);
        dummy.rotation.set(0, f1 * Math.PI, 0);
        dummy.scale.set(ringScale, ringFade, ringScale);
        dummy.updateMatrix();
        splashMesh.setMatrixAt(gIdx, dummy.matrix);

        const popH = Math.sin(cyc * Math.PI) * 0.11;
        const popScale = Math.max(0.01, (1 - cyc) * (1.12 + Math.min(0.35, heavyExtra * 0.12)));
        dummy.position.set(wx, gy + 0.028 + popH, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(popScale, popScale, popScale);
        dummy.updateMatrix();
        groundDropMesh.setMatrixAt(gIdx, dummy.matrix);
        gIdx++;
      }
    }

    if (gIdx > 0) {
      splashMesh.visible = true;
      splashMat.opacity = Math.min(0.82, r * (0.66 + Math.min(0.16, heavyExtra * 0.06)));
      splashMesh.count = gIdx;
      splashMesh.instanceMatrix.needsUpdate = true;

      groundDropMesh.visible = true;
      groundDropMat.opacity = Math.min(0.78, r * (0.58 + Math.min(0.18, heavyExtra * 0.07)));
      groundDropMesh.count = gIdx;
      groundDropMesh.instanceMatrix.needsUpdate = true;
    } else {
      splashMesh.visible = false;
      groundDropMesh.visible = false;
    }

    if (r > 0.12 && (typeof waterLevel === 'number' || waterLevelAt) && terrainHeightAt) {
      const cellSize = heavyExtra > 0.5 ? 2.4 : 3.0;
      const baseCx = Math.floor(playerX / cellSize);
      const baseCz = Math.floor(playerZ / cellSize);
      const seaPasses = heavyExtra > 0.5 ? 3 : 2;
      let sIdx = 0;

      for (let k = 0; k < seaPasses && sIdx < seaRippleCount; k++) {
        for (let c = 0; c < radialSeaCells.length && sIdx < seaRippleCount; c++) {
          const cx = baseCx + radialSeaCells[c][0];
          const cz = baseCz + radialSeaCells[c][1];
          const h1 = Math.sin(cx * 127.1 + cz * 311.7 + k * 74.7) * 43758.5453;
          const h2 = Math.sin(cx * 269.5 + cz * 183.3 + k * 41.3) * 24634.6345;
          const f1 = h1 - Math.floor(h1);
          const f2 = h2 - Math.floor(h2);
          const phase = ((cx * 0.37 + cz * 0.53 + k * 0.48 + f1 * 0.65) % 1 + 1) % 1;
          const cycRaw = elapsed * (2.05 + Math.min(0.9, heavyExtra * 0.3)) + phase;
          const cyc = ((cycRaw % 1) + 1) % 1;
          const epoch = Math.floor(cycRaw);
          const jx = (Math.sin(cx * 41.3 + epoch * 17.7 + k * 9.1) * 0.5 + 0.5) * (cellSize * 0.85) + 0.18;
          const jz = (Math.cos(cz * 53.7 + epoch * 23.3 + k * 13.7) * 0.5 + 0.5) * (cellSize * 0.85) + 0.18;
          const wx = cx * cellSize + jx;
          const wz = cz * cellSize + jz;

          if (Math.hypot(wx - playerX, wz - playerZ) > 25.5) continue;
          const localWater = waterLevelAt ? waterLevelAt(wx, wz) : waterLevel;
          if (typeof localWater !== 'number') continue;
          const gy = terrainHeightAt(wx, wz);
          const rawDepth = localWater - gy;
          if (rawDepth <= 0.04) continue;
          if (isOverWaterCovered?.(wx, wz)) continue;
          if (isRainBlockedAt?.(wx, localWater + 0.12, wz)) continue;

          const waveLift = localWater > 0 ? 0.045 : rawDepth < 1.5 ? 0.16 : 0.11;
          const sc = (0.36 + cyc * 1.10) * (0.78 + f2 * 0.38);
          dummy.position.set(wx, localWater + waveLift, wz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc, 1, sc);
          dummy.updateMatrix();
          seaRippleMesh.setMatrixAt(sIdx, dummy.matrix);

          const popH = Math.sin(cyc * Math.PI) * 0.105;
          const popScale = Math.max(0.01, (1 - cyc) * (1.05 + Math.min(0.35, heavyExtra * 0.12)));
          dummy.position.set(wx, localWater + waveLift + popH, wz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(popScale, popScale, popScale);
          dummy.updateMatrix();
          seaDropMesh.setMatrixAt(sIdx, dummy.matrix);
          sIdx++;
        }
      }

      if (sIdx > 0) {
        seaRippleMesh.visible = true;
        seaRippleMat.opacity = Math.min(0.84, r * 0.80);
        seaRippleMesh.count = sIdx;
        seaRippleMesh.instanceMatrix.needsUpdate = true;

        seaDropMesh.visible = true;
        seaDropMat.opacity = Math.min(0.80, r * 0.78);
        seaDropMesh.count = sIdx;
        seaDropMesh.instanceMatrix.needsUpdate = true;
      } else {
        seaRippleMesh.visible = false;
        seaDropMesh.visible = false;
      }
    } else {
      seaRippleMesh.visible = false;
      seaDropMesh.visible = false;
    }
  };

  return {
    update,
    setActive: (active: boolean) => {
      enabled = active;
      if (!active) {
        rainMesh.visible = false;
        splashMesh.visible = false;
        groundDropMesh.visible = false;
        seaRippleMesh.visible = false;
        seaDropMesh.visible = false;
      }
    },
  };
}

export interface PlanarRainMirrorController {
  texture: THREE.Texture;
  textureMatrix: THREE.Matrix4;
  render: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    reflectiveMeshes: THREE.Object3D[],
  ) => void;
  dispose: () => void;
}

export function createPlanarRainMirror(
  planeY: number,
  textureSize: number,
  clipBias = 0.002,
  useHalfFloat = true,
  frameStride = 1,
): PlanarRainMirrorController {
  const renderTarget = new THREE.WebGLRenderTarget(textureSize, textureSize, {
    samples: 0,
    type: useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    generateMipmaps: false,
  });

  const textureMatrix = new THREE.Matrix4();
  const virtualCamera = new THREE.PerspectiveCamera();

  const reflectorPlane = new THREE.Plane();
  const normal = new THREE.Vector3(0, 1, 0);
  const reflectorWorldPosition = new THREE.Vector3(0, planeY, 0);
  const cameraWorldPosition = new THREE.Vector3();
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const lookAtPosition = new THREE.Vector3(0, 0, -1);
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  const prevSavedVis: boolean[] = [];
  let frameCounter = 0;

  const render = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    reflectiveMeshes: THREE.Object3D[],
  ) => {
    if (!renderer || renderTarget.width < 2 || renderTarget.height < 2) return;
    const stride = Math.max(1, frameStride);
    const shouldRender = frameCounter % stride === 0;
    frameCounter++;
    if (!shouldRender) return;

    reflectorWorldPosition.set(0, planeY, 0);
    normal.set(0, 1, 0);
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);

    // Only render when camera is above the road/pier plane
    view.subVectors(reflectorWorldPosition, cameraWorldPosition);
    if (view.dot(normal) > 0) return;

    view.reflect(normal).negate();
    view.add(reflectorWorldPosition);

    lookAtPosition.set(0, 0, -1).applyQuaternion(camera.quaternion);
    lookAtPosition.add(cameraWorldPosition);

    target.subVectors(reflectorWorldPosition, lookAtPosition);
    target.reflect(normal).negate();
    target.add(reflectorWorldPosition);

    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    virtualCamera.up.reflect(normal);
    virtualCamera.lookAt(target);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const pCam = camera as THREE.PerspectiveCamera;
      virtualCamera.fov = pCam.fov;
      virtualCamera.aspect = pCam.aspect;
      virtualCamera.near = pCam.near;
      virtualCamera.far = pCam.far;
    }
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    // Build projective world-to-mirror-UV matrix (shader multiplies by worldPos directly)
    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0,
    );
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);

    // Apply oblique near-plane clipping along y = planeY so geometry beneath the road never leaks
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);

    clipPlane.set(
      reflectorPlane.normal.x,
      reflectorPlane.normal.y,
      reflectorPlane.normal.z,
      reflectorPlane.constant,
    );

    const projectionMatrix = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
    q.y = (Math.sign(clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
    q.z = -1.0;
    q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];

    const denom = clipPlane.dot(q);
    if (!Number.isFinite(denom) || Math.abs(denom) < 1e-6) return;
    clipPlane.multiplyScalar(2.0 / denom);
    projectionMatrix.elements[2] = clipPlane.x;
    projectionMatrix.elements[6] = clipPlane.y;
    projectionMatrix.elements[10] = clipPlane.z + 1.0 - clipBias;
    projectionMatrix.elements[14] = clipPlane.w;

    // Hide reflective road & pier surfaces during mirror pass to avoid self-recursion
    prevSavedVis.length = reflectiveMeshes.length;
    for (let i = 0; i < reflectiveMeshes.length; i++) {
      prevSavedVis[i] = reflectiveMeshes[i].visible;
      reflectiveMeshes[i].visible = false;
    }

    const currentRenderTarget = renderer.getRenderTarget();
    const currentXrEnabled = renderer.xr.enabled;
    const currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;

    try {
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, virtualCamera);
    } finally {
      renderer.xr.enabled = currentXrEnabled;
      renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
      renderer.setRenderTarget(currentRenderTarget);

      for (let i = 0; i < reflectiveMeshes.length; i++) {
        reflectiveMeshes[i].visible = prevSavedVis[i];
      }
    }
  };

  return {
    texture: renderTarget.texture,
    textureMatrix,
    render,
    dispose: () => {
      renderTarget.dispose();
    },
  };
}

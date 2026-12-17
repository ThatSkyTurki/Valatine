import * as THREE from 'three';
import type { SurfaceType } from './types';

function createFootprintTexture(isWater: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 128);

    // Subtle outer rim (bright sunlit sand lip or glistening wet water rim)
    ctx.fillStyle = isWater ? 'rgba(186, 230, 253, 0.36)' : 'rgba(255, 244, 214, 0.35)';
    ctx.beginPath();
    ctx.ellipse(32, 42, 19, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(32, 92, 15, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main sole impression (forefoot + narrow arch + rounded heel)
    const grad = ctx.createRadialGradient(32, 58, 4, 32, 62, 52);
    if (isWater) {
      grad.addColorStop(0, 'rgba(30, 64, 110, 0.62)');
      grad.addColorStop(0.65, 'rgba(56, 118, 175, 0.44)');
      grad.addColorStop(1, 'rgba(147, 197, 253, 0.08)');
    } else {
      grad.addColorStop(0, 'rgba(112, 82, 46, 0.72)');
      grad.addColorStop(0.7, 'rgba(146, 110, 64, 0.56)');
      grad.addColorStop(1, 'rgba(194, 158, 108, 0.06)');
    }
    ctx.fillStyle = grad;

    // Forefoot pad
    ctx.beginPath();
    ctx.ellipse(32, 42, 16, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Waist arch bridge
    ctx.beginPath();
    ctx.ellipse(32, 68, 10.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Heel pad
    ctx.beginPath();
    ctx.ellipse(32, 92, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDustPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(245, 236, 220, 0.78)');
    grad.addColorStop(0.55, 'rgba(226, 212, 188, 0.46)');
    grad.addColorStop(1, 'rgba(214, 198, 172, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SandPrintSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  maxAge: number;
  scale: number;
}

interface WaterPrintSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  maxAge: number;
  scale: number;
}

interface SplashRingSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  maxRadius: number;
}

interface WaterDropSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale: number;
}

interface DustPuffSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  r: number;
  g: number;
  b: number;
}

export interface FootstepEmitParams {
  x: number;
  y: number;
  z: number;
  yaw: number;
  isLeftFoot: boolean;
  runMix: number;
  surface: SurfaceType;
  isWetWeather: boolean;
}

export interface FootstepEffectsController {
  emitFootstep: (params: FootstepEmitParams) => void;
  update: (dt: number) => void;
  clear: () => void;
}

export function createFootstepEffects(scene: THREE.Scene, isMobileGpu: boolean): FootstepEffectsController {
  const maxSandPrints = isMobileGpu ? 88 : 140;
  const maxWaterPrints = isMobileGpu ? 64 : 110;
  const maxSplashRings = isMobileGpu ? 44 : 80;
  const maxWaterDrops = isMobileGpu ? 90 : 160;
  const maxDustPuffs = isMobileGpu ? 72 : 130;

  const dummy = new THREE.Object3D();
  const colorScratch = new THREE.Color();

  // 1) Sand Footprints (alternating left/right sole imprints pressed into sand)
  const sandTex = createFootprintTexture(false);
  const sandPrintGeo = new THREE.PlaneGeometry(0.15, 0.29);
  sandPrintGeo.rotateX(-Math.PI / 2);
  const sandPrintMat = new THREE.MeshBasicMaterial({
    map: sandTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const sandPrintMesh = new THREE.InstancedMesh(sandPrintGeo, sandPrintMat, maxSandPrints);
  sandPrintMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sandPrintMesh.frustumCulled = false;
  sandPrintMesh.visible = false;
  sandPrintMesh.renderOrder = 3;
  scene.add(sandPrintMesh);

  // 2) Wet Rain Water Footprints
  const waterPrintTex = createFootprintTexture(true);
  const waterPrintGeo = new THREE.PlaneGeometry(0.18, 0.33);
  waterPrintGeo.rotateX(-Math.PI / 2);
  const waterPrintMat = new THREE.MeshBasicMaterial({
    map: waterPrintTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const waterPrintMesh = new THREE.InstancedMesh(waterPrintGeo, waterPrintMat, maxWaterPrints);
  waterPrintMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  waterPrintMesh.frustumCulled = false;
  waterPrintMesh.visible = false;
  waterPrintMesh.renderOrder = 3;
  scene.add(waterPrintMesh);

  // 3) Rain Footstep Splash Rings
  const splashRingGeo = new THREE.RingGeometry(0.08, 0.14, 16);
  splashRingGeo.rotateX(-Math.PI / 2);
  const splashRingMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const splashRingMesh = new THREE.InstancedMesh(splashRingGeo, splashRingMat, maxSplashRings);
  splashRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  splashRingMesh.frustumCulled = false;
  splashRingMesh.visible = false;
  splashRingMesh.renderOrder = 4;
  scene.add(splashRingMesh);

  // 4) Rain Footstep Splash Micro-Droplets
  const dropGeo = new THREE.CylinderGeometry(0.008, 0.018, 0.056, 5);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, maxWaterDrops);
  dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dropMesh.frustumCulled = false;
  dropMesh.visible = false;
  dropMesh.renderOrder = 5;
  scene.add(dropMesh);

  // 5) Dry Sidewalk / Stone / Wood Dust Puffs
  const dustTex = createDustPuffTexture();
  const dustGeo = new THREE.DodecahedronGeometry(0.11, 1);
  const dustMat = new THREE.MeshBasicMaterial({
    map: dustTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, maxDustPuffs);
  dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dustMesh.frustumCulled = false;
  dustMesh.visible = false;
  dustMesh.renderOrder = 4;
  scene.add(dustMesh);

  const sandPool: SandPrintSlot[] = Array.from({ length: maxSandPrints }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    age: 0,
    maxAge: 13,
    scale: 1,
  }));
  const waterPool: WaterPrintSlot[] = Array.from({ length: maxWaterPrints }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    age: 0,
    maxAge: 4.5,
    scale: 1,
  }));
  const ringPool: SplashRingSlot[] = Array.from({ length: maxSplashRings }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    age: 0,
    maxAge: 0.45,
    maxRadius: 1,
  }));
  const dropPool: WaterDropSlot[] = Array.from({ length: maxWaterDrops }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    maxAge: 0.35,
    scale: 1,
  }));
  const dustPool: DustPuffSlot[] = Array.from({ length: maxDustPuffs }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    maxAge: 0.75,
    startScale: 0.4,
    endScale: 1.4,
    r: 0.88,
    g: 0.83,
    b: 0.74,
  }));

  let sandCursor = 0;
  let waterCursor = 0;
  let ringCursor = 0;
  let dropCursor = 0;
  let dustCursor = 0;

  const spawnSplashRing = (x: number, y: number, z: number, maxRadius: number, maxAge: number) => {
    const slot = ringPool[ringCursor];
    ringCursor = (ringCursor + 1) % maxSplashRings;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.maxRadius = maxRadius;
  };

  const spawnWaterDrop = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxAge: number,
  ) => {
    const slot = dropPool[dropCursor];
    dropCursor = (dropCursor + 1) % maxWaterDrops;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.scale = scale;
  };

  const spawnDustPuff = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    isWood: boolean,
  ) => {
    const slot = dustPool[dustCursor];
    dustCursor = (dustCursor + 1) % maxDustPuffs;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.startScale = startScale;
    slot.endScale = endScale;
    if (isWood) {
      slot.r = 0.84;
      slot.g = 0.76;
      slot.b = 0.63;
    } else {
      slot.r = 0.87;
      slot.g = 0.85;
      slot.b = 0.80;
    }
  };

  const emitFootstep = ({
    x,
    y,
    z,
    yaw,
    isLeftFoot,
    runMix,
    surface,
    isWetWeather,
  }: FootstepEmitParams) => {
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    const sideSign = isLeftFoot ? -1 : 1;
    const lateralOffset = sideSign * 0.105;
    const strideLead = 0.05 + runMix * 0.10;
    const fx = x + rightX * lateralOffset + fwdX * strideLead;
    const fz = z + rightZ * lateralOffset + fwdZ * strideLead;

    // A) Sand Footprints (both dry & damp sand hold crisp alternating prints)
    if (surface === 'sand') {
      const slot = sandPool[sandCursor];
      sandCursor = (sandCursor + 1) % maxSandPrints;
      slot.active = true;
      slot.x = fx;
      slot.y = y + 0.016;
      slot.z = fz;
      slot.yaw = yaw;
      slot.age = 0;
      slot.maxAge = 13.5;
      slot.scale = (isLeftFoot ? 1 : -1) * (1.0 + runMix * 0.12);
    }

    // B) Rainy Weather Water Footprints & Gait-Scaled Splash Marks
    if (isWetWeather) {
      const wSlot = waterPool[waterCursor];
      waterCursor = (waterCursor + 1) % maxWaterPrints;
      wSlot.active = true;
      wSlot.x = fx;
      wSlot.y = y + 0.019;
      wSlot.z = fz;
      wSlot.yaw = yaw;
      wSlot.age = 0;
      wSlot.maxAge = 3.2 + runMix * 1.4;
      wSlot.scale = (isLeftFoot ? 1 : -1) * (0.95 + runMix * 0.34);

      // Expanding water splash ring at foot impact (wider & faster when running!)
      spawnSplashRing(fx, y + 0.024, fz, 1.15 + runMix * 1.35, 0.38 + runMix * 0.14);
      if (runMix > 0.38) {
        spawnSplashRing(fx, y + 0.026, fz, 1.65 + runMix * 1.45, 0.48 + runMix * 0.12);
      }

      // Splash droplets kicked outward/backward scaled by walk vs run
      const dropCount = runMix > 0.35 ? 6 : 3;
      const baseSpeed = 0.65 + runMix * 1.45;
      for (let i = 0; i < dropCount; i++) {
        const ang = yaw + Math.PI + (Math.random() - 0.5) * 2.4;
        const spd = baseSpeed * (0.55 + Math.random() * 0.75);
        spawnWaterDrop(
          fx + (Math.random() - 0.5) * 0.10,
          y + 0.04,
          fz + (Math.random() - 0.5) * 0.10,
          Math.sin(ang) * spd,
          0.95 + runMix * 1.35 + Math.random() * 0.55,
          Math.cos(ang) * spd,
          0.75 + runMix * 0.65,
          0.26 + runMix * 0.18,
        );
      }
      return;
    }

    // C) Dry-Weather Dust Puffs on Stone Paths, Sidewalks & Wooden Decks/Paths
    if (surface === 'stone' || surface === 'wood') {
      const puffCount = runMix > 0.35 ? 4 : 2;
      const isWood = surface === 'wood';
      for (let i = 0; i < puffCount; i++) {
        const spreadAng = yaw + Math.PI + (Math.random() - 0.5) * 1.65;
        const backSpd = (0.32 + runMix * 1.05) * (0.65 + Math.random() * 0.7);
        spawnDustPuff(
          fx + (Math.random() - 0.5) * 0.12,
          y + 0.06 + Math.random() * 0.05,
          fz + (Math.random() - 0.5) * 0.12,
          Math.sin(spreadAng) * backSpd,
          0.26 + runMix * 0.42 + Math.random() * 0.18,
          Math.cos(spreadAng) * backSpd,
          0.42 + runMix * 0.28,
          1.15 + runMix * 1.15,
          0.55 + runMix * 0.32,
          isWood,
        );
      }
    }
  };

  const update = (dt: number) => {
    const safeDt = Math.min(0.06, Math.max(0.001, dt));

    // 1) Sand Prints
    let sCount = 0;
    for (let i = 0; i < maxSandPrints; i++) {
      const s = sandPool[i];
      if (!s.active) continue;
      s.age += safeDt;
      if (s.age >= s.maxAge) {
        s.active = false;
        continue;
      }
      const fadeStart = s.maxAge * 0.72;
      const fade = s.age > fadeStart ? 1 - (s.age - fadeStart) / (s.maxAge - fadeStart) : 1;
      const absSc = Math.abs(s.scale) * (0.45 + fade * 0.55);
      const signX = s.scale < 0 ? -1 : 1;
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(signX * absSc, 1, absSc);
      dummy.updateMatrix();
      sandPrintMesh.setMatrixAt(sCount++, dummy.matrix);
    }
    sandPrintMesh.visible = sCount > 0;
    if (sCount > 0) {
      sandPrintMesh.count = sCount;
      sandPrintMesh.instanceMatrix.needsUpdate = true;
    }

    // 2) Wet Rain Prints
    let wCount = 0;
    for (let i = 0; i < maxWaterPrints; i++) {
      const w = waterPool[i];
      if (!w.active) continue;
      w.age += safeDt;
      if (w.age >= w.maxAge) {
        w.active = false;
        continue;
      }
      const fade = Math.max(0.02, 1 - w.age / w.maxAge);
      const absSc = Math.abs(w.scale) * (0.55 + fade * 0.45);
      const signX = w.scale < 0 ? -1 : 1;
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, w.yaw, 0);
      dummy.scale.set(signX * absSc, 1, absSc);
      dummy.updateMatrix();
      waterPrintMesh.setMatrixAt(wCount++, dummy.matrix);
    }
    waterPrintMesh.visible = wCount > 0;
    if (wCount > 0) {
      waterPrintMesh.count = wCount;
      waterPrintMesh.instanceMatrix.needsUpdate = true;
    }

    // 3) Footstep Splash Rings
    let rCount = 0;
    for (let i = 0; i < maxSplashRings; i++) {
      const r = ringPool[i];
      if (!r.active) continue;
      r.age += safeDt;
      if (r.age >= r.maxAge) {
        r.active = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const sc = (0.35 + t * r.maxRadius) * (t > 0.78 ? Math.max(0.05, 1 - (t - 0.78) / 0.22) : 1);
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      splashRingMesh.setMatrixAt(rCount++, dummy.matrix);
    }
    splashRingMesh.visible = rCount > 0;
    if (rCount > 0) {
      splashRingMesh.count = rCount;
      splashRingMesh.instanceMatrix.needsUpdate = true;
    }

    // 4) Footstep Water Splash Droplets
    let dCount = 0;
    for (let i = 0; i < maxWaterDrops; i++) {
      const d = dropPool[i];
      if (!d.active) continue;
      d.age += safeDt;
      if (d.age >= d.maxAge) {
        d.active = false;
        continue;
      }
      d.vy -= 7.8 * safeDt;
      d.x += d.vx * safeDt;
      d.y += d.vy * safeDt;
      d.z += d.vz * safeDt;
      const t = d.age / d.maxAge;
      const sc = d.scale * Math.max(0.05, 1 - t * 0.75);
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sc, sc * 1.15, sc);
      dummy.updateMatrix();
      dropMesh.setMatrixAt(dCount++, dummy.matrix);
    }
    dropMesh.visible = dCount > 0;
    if (dCount > 0) {
      dropMesh.count = dCount;
      dropMesh.instanceMatrix.needsUpdate = true;
    }

    // 5) Dry Path Dust Puffs
    let pCount = 0;
    for (let i = 0; i < maxDustPuffs; i++) {
      const p = dustPool[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.vx *= Math.exp(-2.8 * safeDt);
      p.vz *= Math.exp(-2.8 * safeDt);
      p.vy *= Math.exp(-1.8 * safeDt);
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;

      const t = p.age / p.maxAge;
      const grow = THREE.MathUtils.lerp(p.startScale, p.endScale, Math.min(1, t * 1.35));
      const shrinkEnd = t > 0.55 ? Math.max(0.02, 1 - (t - 0.55) / 0.45) : 1;
      const sc = grow * shrinkEnd;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(t * 1.4, t * 2.1, 0);
      dummy.scale.set(sc * 1.15, sc * 0.78, sc * 1.15);
      dummy.updateMatrix();
      dustMesh.setMatrixAt(pCount, dummy.matrix);
      colorScratch.setRGB(p.r, p.g, p.b);
      dustMesh.setColorAt(pCount, colorScratch);
      pCount++;
    }
    dustMesh.visible = pCount > 0;
    if (pCount > 0) {
      dustMesh.count = pCount;
      dustMesh.instanceMatrix.needsUpdate = true;
      if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
    }
  };

  const clear = () => {
    for (let i = 0; i < maxSandPrints; i++) sandPool[i].active = false;
    for (let i = 0; i < maxWaterPrints; i++) waterPool[i].active = false;
    for (let i = 0; i < maxSplashRings; i++) ringPool[i].active = false;
    for (let i = 0; i < maxWaterDrops; i++) dropPool[i].active = false;
    for (let i = 0; i < maxDustPuffs; i++) dustPool[i].active = false;
    sandPrintMesh.visible = false;
    waterPrintMesh.visible = false;
    splashRingMesh.visible = false;
    dropMesh.visible = false;
    dustMesh.visible = false;
  };

  return { emitFootstep, update, clear };
}

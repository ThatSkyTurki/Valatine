import * as THREE from 'three';

type TorsoKey = readonly [y: number, rx: number, rz: number, zOff: number];
type LimbKey = readonly [y: number, rx: number, rz: number, xOff: number, zOff: number];

function smoothLerp(a: number, b: number, t: number): number {
  const s = t * t * (3 - 2 * t);
  return a + (b - a) * s;
}

function sampleSeries<T extends readonly number[]>(keys: readonly T[], y: number, out: number[]): void {
  const n = keys.length;
  if (y <= keys[0][0]) {
    for (let k = 1; k < keys[0].length; k++) out[k - 1] = keys[0][k];
    return;
  }
  if (y >= keys[n - 1][0]) {
    for (let k = 1; k < keys[n - 1].length; k++) out[k - 1] = keys[n - 1][k];
    return;
  }
  let hi = 1;
  while (hi < n - 1 && keys[hi][0] < y) hi++;
  const lo = hi - 1;
  const k0 = keys[lo];
  const k1 = keys[hi];
  const t = (y - k0[0]) / Math.max(1e-6, k1[0] - k0[0]);
  for (let k = 1; k < k0.length; k++) {
    out[k - 1] = smoothLerp(k0[k], k1[k], t);
  }
}

function buildLoftedGeometry(
  yValues: number[],
  uSegs: number,
  evalPoint: (y: number, theta: number, out: THREE.Vector3) => void,
  capBottom = false,
  capTop = false,
): THREE.BufferGeometry {
  const vRows = yValues.length;
  const stride = uSegs + 1;
  const vertCount = vRows * stride;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const tmp = new THREE.Vector3();

  for (let r = 0; r < vRows; r++) {
    const y = yValues[r];
    const v = r / Math.max(1, vRows - 1);
    for (let c = 0; c <= uSegs; c++) {
      const u = c / uSegs;
      // theta in [-PI, +PI] places seam cleanly down the center back and u = 0.5 at front (+Z)
      const theta = (u - 0.5) * Math.PI * 2;
      evalPoint(y, theta, tmp);
      const idx = r * stride + c;
      positions[idx * 3] = tmp.x;
      positions[idx * 3 + 1] = tmp.y;
      positions[idx * 3 + 2] = tmp.z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < vRows - 1; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld wrap-seam normals along c = 0 and c = uSegs so shading glides continuously with zero crease
  const norm = geo.attributes.normal;
  for (let r = 0; r < vRows; r++) {
    const i0 = r * stride;
    const i1 = r * stride + uSegs;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  if (capBottom) {
    for (let c = 0; c <= uSegs; c++) norm.setXYZ(c, 0, -1, 0);
  }
  if (capTop) {
    const base = (vRows - 1) * stride;
    for (let c = 0; c <= uSegs; c++) norm.setXYZ(base + c, 0, 1, 0);
  }
  norm.needsUpdate = true;
  return geo;
}

function makeYGrid(yMin: number, yMax: number, steps: number, extraYs?: number[]): number[] {
  const ys: number[] = [];
  for (let i = 0; i <= steps; i++) {
    ys.push(yMin + ((yMax - yMin) * i) / steps);
  }
  if (extraYs) {
    for (const ey of extraYs) {
      if (ey > yMin + 1e-4 && ey < yMax - 1e-4) ys.push(ey);
    }
    ys.sort((a, b) => a - b);
  }
  const dedup: number[] = [];
  for (const y of ys) {
    if (dedup.length === 0 || y - dedup[dedup.length - 1] > 0.0025) {
      dedup.push(y);
    }
  }
  return dedup;
}

// Continuous female torso + trapezius shoulder shelf + graceful neck (bodyGroup local space)
const TORSO_KEYS: readonly TorsoKey[] = [
  [-0.305, 0.052, 0.044, -0.004],
  [-0.268, 0.128, 0.092, -0.005],
  [-0.205, 0.128, 0.092, -0.004],
  [-0.130, 0.116, 0.084, -0.001],
  [-0.050, 0.096, 0.073, -0.001],
  [ 0.032, 0.085, 0.065, -0.003],
  [ 0.104, 0.097, 0.072,  0.001],
  [ 0.172, 0.112, 0.080,  0.005],
  [ 0.232, 0.119, 0.076,  0.002],
  [ 0.278, 0.135, 0.064, -0.002],
  [ 0.304, 0.128, 0.055, -0.002],
  [ 0.324, 0.098, 0.048, -0.001],
  [ 0.344, 0.066, 0.043,  0.001],
  [ 0.365, 0.048, 0.040,  0.004],
  [ 0.398, 0.038, 0.037,  0.006],
  [ 0.436, 0.037, 0.036,  0.006],
  [ 0.476, 0.041, 0.040,  0.004],
];

const _sBuf = [0, 0, 0, 0];

export interface TorsoSampleOptions {
  ease?: number;
  easeX?: number;
  easeZ?: number;
  isGarment?: boolean;
  waistRelax?: number;
  bustLift?: number;
}

export function sampleAnatomicalTorso(
  y: number,
  theta: number,
  out: THREE.Vector3,
  opts: TorsoSampleOptions = {},
): void {
  const ease = opts.ease ?? 0;
  const easeX = opts.easeX ?? ease;
  const easeZ = opts.easeZ ?? ease;
  const isGarment = opts.isGarment ?? false;
  const waistRelax = opts.waistRelax ?? 0;
  const bustLift = opts.bustLift ?? 1.0;

  sampleSeries(TORSO_KEYS, y, _sBuf);
  let rx = _sBuf[0] + easeX;
  let rz = _sBuf[1] + easeZ;
  const zOff = _sBuf[2];

  if (waistRelax > 0) {
    const wEnv = Math.exp(-Math.pow((y - 0.035) / 0.12, 2));
    rx += waistRelax * wEnv;
    rz += waistRelax * 0.78 * wEnv;
  }

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  let x = sinT * rx;
  let z = cosT * rz + zOff;

  // Softly square the lateral ribcage/shoulder cross-section so shoulders drape organically like real skin
  const shEnv = Math.exp(-Math.pow((y - 0.295) / 0.042, 2));
  if (shEnv > 0.01) {
    const lat = Math.abs(sinT);
    const fullness = Math.sin(lat * Math.PI) * 0.006 * shEnv;
    z += Math.sign(cosT || 1) * fullness;
  }

  // Bilateral softly sculpted bust contour (göğüs) + natural sternum trough
  if (cosT > -0.05 && y > 0.06 && y < 0.295) {
    const dy = y - 0.172;
    const sigmaY = dy >= 0 ? 0.060 : 0.038;
    const vy = Math.exp(-Math.pow(dy / sigmaY, 2));
    const leftBell = Math.exp(-Math.pow((theta + 0.44) / 0.42, 2));
    const rightBell = Math.exp(-Math.pow((theta - 0.44) / 0.42, 2));
    const centerBridge = isGarment
      ? Math.exp(-Math.pow(theta / 0.34, 2)) * 0.62
      : Math.exp(-Math.pow(theta / 0.28, 2)) * 0.14;
    const bustAmt = Math.min(1.08, leftBell + rightBell + centerBridge);
    const proj = (isGarment ? 0.033 : 0.031) * bustLift;
    z += vy * bustAmt * proj;
    // Delicate natural outward fullness
    x += sinT * vy * (leftBell + rightBell) * 0.0055 * bustLift;

    if (!isGarment) {
      // Subtle underbust crease shadow right beneath breast curve
      const underY = Math.exp(-Math.pow((y - 0.114) / 0.019, 2));
      const underX = Math.max(leftBell, rightBell);
      z -= underY * underX * 0.0048 * bustLift;

      // Soft sternum valley between left and right contour
      const sternY = Math.exp(-Math.pow((y - 0.175) / 0.048, 2));
      const sternX = Math.exp(-Math.pow(theta / 0.15, 2));
      z -= sternY * sternX * 0.0042 * bustLift;
    }
  }

  // Delicate collarbones (clavicles) and suprasternal notch on bare skin
  if (!isGarment && cosT > 0.15 && y > 0.255 && y < 0.345) {
    const absX = Math.abs(x);
    if (absX < 0.132) {
      const clavLineY = 0.295 + Math.pow(absX / 0.115, 0.85) * 0.015;
      const clavRidge =
        Math.exp(-Math.pow((y - clavLineY) / 0.0095, 2)) *
        Math.exp(-Math.pow((absX - 0.062) / 0.050, 2));
      z += clavRidge * 0.0044;
    }
    const notch =
      Math.exp(-Math.pow((y - 0.303) / 0.012, 2)) *
      Math.exp(-Math.pow(absX / 0.018, 2));
    z -= notch * 0.0038;
  }

  // Gentle sternocleidomastoid taper lines along front-sides of neck
  if (!isGarment && cosT > 0.1 && y > 0.32 && y < 0.445) {
    const nt = THREE.MathUtils.clamp((y - 0.32) / 0.125, 0, 1);
    const targetTheta = 0.18 + nt * 0.78;
    const ridge = Math.exp(-Math.pow((Math.abs(theta) - targetTheta) / 0.20, 2)) * Math.sin(nt * Math.PI);
    z += ridge * 0.0018;
  }

  // Soft warm lower abdomen / belly curve (karın) + whisper-soft navel dimple
  if (cosT > 0.05 && y > -0.27 && y < 0.04) {
    const bellyY = Math.exp(-Math.pow((y + 0.122) / 0.078, 2));
    const bellyTheta = Math.pow(cosT, 1.45);
    z += bellyY * bellyTheta * (isGarment ? 0.010 : 0.0115);

    if (!isGarment) {
      const navel =
        Math.exp(-Math.pow((y + 0.080) / 0.010, 2)) *
        Math.exp(-Math.pow(theta / 0.085, 2));
      z -= navel * 0.0028;
    }
  }

  // Graceful human back curvature: subtle lumbar inward arch, dorsal spine furrow, shoulder blades, upper glute blend
  if (cosT < -0.05) {
    const backAmt = -cosT;
    const lumbar = Math.exp(-Math.pow((y + 0.018) / 0.082, 2)) * Math.pow(backAmt, 1.3);
    z += lumbar * (isGarment ? 0.009 : 0.0115); // inward toward +Z

    if (!isGarment) {
      const spineLen = THREE.MathUtils.smoothstep(y, -0.22, -0.10) * (1 - THREE.MathUtils.smoothstep(y, 0.24, 0.33));
      const spineGroove = Math.exp(-Math.pow(x / 0.020, 2)) * spineLen;
      z += spineGroove * 0.0042;

      const scapY = Math.exp(-Math.pow((y - 0.225) / 0.046, 2));
      const scapX = Math.exp(-Math.pow((Math.abs(x) - 0.056) / 0.034, 2));
      z -= scapY * scapX * 0.0055;
    }

    if (y < -0.155) {
      const gluteT = THREE.MathUtils.smoothstep(-y, 0.155, 0.268);
      const cheek = Math.exp(-Math.pow((Math.abs(x) - 0.052) / 0.048, 2));
      z -= gluteT * cheek * 0.018 * Math.pow(backAmt, 1.1);
    }
  }

  out.set(x, y, z);
}

// Sculpted pelvis, outer hips, lower belly & bilateral glutes (kalça — pelvisGroup local space)
const PELVIS_KEYS: readonly TorsoKey[] = [
  [-0.102, 0.036, 0.042, -0.004],
  [-0.080, 0.092, 0.077, -0.006],
  [-0.042, 0.128, 0.094, -0.008],
  [ 0.004, 0.132, 0.095, -0.006],
  [ 0.055, 0.126, 0.091, -0.004],
  [ 0.104, 0.116, 0.084, -0.001],
  [ 0.136, 0.098, 0.072,  0.000],
];

export function sampleAnatomicalPelvis(
  y: number,
  theta: number,
  out: THREE.Vector3,
  ease = 0,
): void {
  sampleSeries(PELVIS_KEYS, y, _sBuf);
  const rx = _sBuf[0] + ease;
  const rz = _sBuf[1] + ease;
  const zOff = _sBuf[2];

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const x = sinT * rx;
  let z = cosT * rz + zOff;

  // Natural softly rounded front pelvis & lower belly transition
  if (cosT > 0.05) {
    const frontY = Math.exp(-Math.pow((y + 0.008) / 0.068, 2));
    z += frontY * Math.pow(cosT, 1.4) * 0.0075;
  }

  // Sculpted rounded bilateral glutes (kalça) sweeping smoothly toward upper thighs
  if (cosT < -0.05) {
    const backAmt = -cosT;
    const gluteY = Math.exp(-Math.pow((y + 0.024) / 0.056, 2));
    const backTheta = Math.PI - Math.abs(theta);
    const cheek = Math.exp(-Math.pow((backTheta - 0.54) / 0.56, 2));
    z -= gluteY * cheek * 0.024 * Math.pow(backAmt, 0.9);

    const cleft = Math.exp(-Math.pow(backTheta / 0.16, 2)) * gluteY;
    z += cleft * (ease > 0.001 ? 0.0025 : 0.0062);
  }

  out.set(x, y, z);
}

// Sculpted upper leg / thigh with quadriceps, hamstring, outer hip sweep & kneecap (diz)
const THIGH_KEYS: readonly LimbKey[] = [
  [-0.194, 0.035, 0.036, -0.001,  0.000],
  [-0.170, 0.041, 0.043, -0.001,  0.002],
  [-0.136, 0.046, 0.048,  0.000,  0.002],
  [-0.084, 0.054, 0.058,  0.002,  0.004],
  [-0.030, 0.061, 0.066,  0.005,  0.001],
  [ 0.015, 0.062, 0.066,  0.003, -0.004],
  [ 0.048, 0.048, 0.050, -0.008, -0.005],
];

export function sampleAnatomicalThigh(
  y: number,
  theta: number,
  side: -1 | 1,
  out: THREE.Vector3,
  ease = 0,
): void {
  sampleSeries(THIGH_KEYS, y, _sBuf);
  const rx = _sBuf[0] + ease;
  const rz = _sBuf[1] + ease;
  const xOff = _sBuf[2] * side;
  const zOff = _sBuf[3];

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  let x = sinT * rx + xOff;
  let z = cosT * rz + zOff;

  // Anterior quadriceps fullness
  if (cosT > 0.1) {
    const quadY = Math.exp(-Math.pow((y + 0.078) / 0.056, 2));
    z += quadY * Math.pow(cosT, 1.5) * 0.0042;
  }
  // Outer lateral hip-to-thigh curve
  const latAmt = Math.max(0, sinT * side);
  if (latAmt > 0.1) {
    const latY = Math.exp(-Math.pow((y + 0.036) / 0.052, 2));
    x += side * latY * Math.pow(latAmt, 1.4) * 0.0038;
  }
  // Posterior hamstring roundness
  if (cosT < -0.1) {
    const hamY = Math.exp(-Math.pow((y + 0.054) / 0.058, 2));
    z -= hamY * Math.pow(-cosT, 1.4) * 0.0048;
  }
  // Subtle sculpted patella (diz kapağı) & gentle hollow behind knee
  const kneeEnv = Math.exp(-Math.pow((y + 0.170) / 0.022, 2));
  if (cosT > 0.25) {
    z += kneeEnv * Math.pow(cosT, 2.2) * 0.0042;
  } else if (cosT < -0.25) {
    z += kneeEnv * Math.pow(-cosT, 2.0) * 0.0030;
  }

  out.set(x, y, z);
}

// Sculpted lower leg / calf (baldır) with asymmetric lateral-high & medial-low sweep, Achilles & ankle bones
const SHIN_KEYS: readonly LimbKey[] = [
  [-0.184, 0.022, 0.024,  0.000,  0.002],
  [-0.170, 0.027, 0.029,  0.000,  0.000],
  [-0.152, 0.026, 0.029,  0.000, -0.002],
  [-0.126, 0.032, 0.035, -0.001, -0.005],
  [-0.088, 0.042, 0.046, -0.002, -0.009],
  [-0.062, 0.044, 0.046,  0.002, -0.007],
  [-0.026, 0.038, 0.039,  0.000, -0.001],
  [ 0.002, 0.040, 0.042, -0.001,  0.001],
  [ 0.026, 0.034, 0.035, -0.001,  0.000],
];

export function sampleAnatomicalShin(
  y: number,
  theta: number,
  side: -1 | 1,
  out: THREE.Vector3,
  ease = 0,
): void {
  sampleSeries(SHIN_KEYS, y, _sBuf);
  const rx = _sBuf[0] + ease;
  const rz = _sBuf[1] + ease;
  const xOff = _sBuf[2] * side;
  const zOff = _sBuf[3];

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  let x = sinT * rx + xOff;
  let z = cosT * rz + zOff;

  const latAmt = Math.max(0, sinT * side);
  const medAmt = Math.max(0, -sinT * side);

  // Authentic gastrocnemius calf contour (outer head higher, inner head slightly lower)
  const latCalf = Math.exp(-Math.pow((y + 0.060) / 0.034, 2)) * Math.pow(latAmt, 1.3);
  const medCalf = Math.exp(-Math.pow((y + 0.084) / 0.034, 2)) * Math.pow(medAmt, 1.3);
  x += side * (latCalf * 0.0038 - medCalf * 0.0044);
  if (cosT < -0.1) {
    const backCalf = Math.exp(-Math.pow((y + 0.072) / 0.038, 2)) * Math.pow(-cosT, 1.45);
    z -= backCalf * 0.0045;
  }

  // Subtle ankle malleolus contours (medial slightly higher than lateral)
  if (ease < 0.002) {
    const medMal = Math.exp(-Math.pow((y + 0.165) / 0.009, 2)) * Math.pow(medAmt, 2.5);
    const latMal = Math.exp(-Math.pow((y + 0.170) / 0.009, 2)) * Math.pow(latAmt, 2.5);
    x += side * (latMal * 0.0022 - medMal * 0.0024);
  }

  out.set(x, y, z);
}

// Sculpted upper arm: teardrop deltoid cap melting seamlessly into shoulder shelf -> bicep/tricep -> smooth elbow
const UPPER_ARM_KEYS: readonly LimbKey[] = [
  [-0.204, 0.023, 0.024,  0.000, -0.001],
  [-0.185, 0.029, 0.030,  0.000, -0.001],
  [-0.150, 0.031, 0.033,  0.001,  0.000],
  [-0.100, 0.034, 0.036,  0.002,  0.000],
  [-0.048, 0.036, 0.037,  0.003, -0.001],
  [-0.006, 0.041, 0.042,  0.001,  0.000],
  [ 0.020, 0.041, 0.041, -0.010,  0.000],
  [ 0.038, 0.026, 0.026, -0.022,  0.000],
];

// Sculpted forearm: seamless elbow overlap -> brachioradialis taper -> graceful oval wrist
const FOREARM_KEYS: readonly LimbKey[] = [
  [-0.192, 0.015, 0.012,  0.000,  0.000],
  [-0.182, 0.021, 0.017,  0.000,  0.000],
  [-0.148, 0.023, 0.020,  0.000,  0.000],
  [-0.098, 0.027, 0.025,  0.001,  0.001],
  [-0.044, 0.032, 0.031,  0.002,  0.002],
  [-0.004, 0.030, 0.030,  0.000,  0.000],
  [ 0.022, 0.025, 0.026,  0.000, -0.001],
];

export function createAnatomicalTorsoMesh(
  mat: THREE.Material,
  yMin = -0.305,
  yMax = 0.476,
  opts: TorsoSampleOptions = {},
  uSegs = 40,
  vSegs = 34,
): THREE.Mesh {
  const ys = makeYGrid(yMin, yMax, vSegs, [0.032, 0.112, 0.172, 0.278, 0.308, 0.335, 0.365]);
  const geo = buildLoftedGeometry(
    ys,
    uSegs,
    (y, theta, out) => sampleAnatomicalTorso(y, theta, out, opts),
    yMin <= -0.30,
    yMax >= 0.47,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createSweetheartBodiceMesh(
  mat: THREE.Material,
  yMin: number,
  yTopCenter: number,
  yTopPeak: number,
  yTopBack: number,
  ease = 0.010,
  uSegs = 40,
  vSegs = 22,
): THREE.Mesh {
  const stride = uSegs + 1;
  const vRows = vSegs + 1;
  const positions = new Float32Array(vRows * stride * 3);
  const uvs = new Float32Array(vRows * stride * 2);
  const tmp = new THREE.Vector3();

  for (let c = 0; c <= uSegs; c++) {
    const u = c / uSegs;
    const theta = (u - 0.5) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const frontFactor = THREE.MathUtils.clamp((cosT + 0.15) / 1.15, 0, 1);
    const peakWave = Math.max(
      Math.exp(-Math.pow((theta + 0.46) / 0.42, 2)),
      Math.exp(-Math.pow((theta - 0.46) / 0.42, 2)),
    );
    const centerDip = Math.exp(-Math.pow(theta / 0.24, 2));
    const yFront = THREE.MathUtils.lerp(yTopBack, yTopPeak, peakWave) - centerDip * (yTopPeak - yTopCenter);
    const yTop = THREE.MathUtils.lerp(yTopBack, yFront, frontFactor);

    for (let r = 0; r < vRows; r++) {
      const v = r / vSegs;
      const y = yMin + (yTop - yMin) * v;
      sampleAnatomicalTorso(y, theta, tmp, {
        ease,
        isGarment: true,
        bustLift: 1.02,
      });
      const idx = r * stride + c;
      positions[idx * 3] = tmp.x;
      positions[idx * 3 + 1] = tmp.y;
      positions[idx * 3 + 2] = tmp.z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < vSegs; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const norm = geo.attributes.normal;
  for (let r = 0; r < vRows; r++) {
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
}

export function createSweetheartTrimTube(
  mat: THREE.Material,
  yTopCenter: number,
  yTopPeak: number,
  yTopBack: number,
  ease = 0.0125,
  tubeRadius = 0.0068,
  segments = 44,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments - 0.5) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const frontFactor = THREE.MathUtils.clamp((cosT + 0.15) / 1.15, 0, 1);
    const peakWave = Math.max(
      Math.exp(-Math.pow((theta + 0.46) / 0.42, 2)),
      Math.exp(-Math.pow((theta - 0.46) / 0.42, 2)),
    );
    const centerDip = Math.exp(-Math.pow(theta / 0.24, 2));
    const yFront = THREE.MathUtils.lerp(yTopBack, yTopPeak, peakWave) - centerDip * (yTopPeak - yTopCenter);
    const yTop = THREE.MathUtils.lerp(yTopBack, yFront, frontFactor);
    const p = new THREE.Vector3();
    sampleAnatomicalTorso(yTop, theta, p, { ease, isGarment: true, bustLift: 1.02 });
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = new THREE.TubeGeometry(curve, segments * 2, tubeRadius, 8, true);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export function createAnatomicalPelvisMesh(
  mat: THREE.Material,
  yMin = -0.102,
  yMax = 0.136,
  ease = 0,
  uSegs = 36,
  vSegs = 20,
): THREE.Mesh {
  const ys = makeYGrid(yMin, yMax, vSegs, [-0.042, 0.004, 0.055]);
  const geo = buildLoftedGeometry(
    ys,
    uSegs,
    (y, theta, out) => sampleAnatomicalPelvis(y, theta, out, ease),
    yMin <= -0.10,
    yMax >= 0.135,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createAnatomicalThighMesh(
  mat: THREE.Material,
  side: -1 | 1,
  ease = 0,
  yMin = -0.194,
  yMax = 0.048,
  uSegs = 26,
  vSegs = 20,
): THREE.Mesh {
  const ys = makeYGrid(yMin, yMax, vSegs, [-0.170, -0.084, -0.030, 0.015]);
  const geo = buildLoftedGeometry(
    ys,
    uSegs,
    (y, theta, out) => sampleAnatomicalThigh(y, theta, side, out, ease),
    yMin <= -0.192,
    yMax >= 0.046,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createAnatomicalShinMesh(
  mat: THREE.Material,
  side: -1 | 1,
  ease = 0,
  yMin = -0.184,
  yMax = 0.026,
  uSegs = 26,
  vSegs = 20,
): THREE.Mesh {
  const ys = makeYGrid(yMin, yMax, vSegs, [-0.152, -0.088, -0.062, -0.026, 0.002]);
  const geo = buildLoftedGeometry(
    ys,
    uSegs,
    (y, theta, out) => sampleAnatomicalShin(y, theta, side, out, ease),
    yMin <= -0.182,
    yMax >= 0.024,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createAnatomicalUpperArmMesh(
  mat: THREE.Material,
  side: -1 | 1,
  ease = 0,
  yMin = -0.204,
  yMax = 0.038,
): THREE.Mesh {
  const ys = makeYGrid(yMin, yMax, 18, [-0.185, -0.100, -0.048, -0.006, 0.020]);
  const geo = buildLoftedGeometry(
    ys,
    22,
    (y, theta, out) => {
      sampleSeries(UPPER_ARM_KEYS, y, _sBuf);
      const rx = _sBuf[0] + ease;
      const rz = _sBuf[1] + ease;
      const xOff = _sBuf[2] * side;
      const zOff = _sBuf[3];
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      let x = sinT * rx + xOff;
      let z = cosT * rz + zOff;

      // Soft outer deltoid teardrop cap contour
      const latAmt = Math.max(0, sinT * side);
      const deltEnv = Math.exp(-Math.pow((y + 0.012) / 0.032, 2));
      x += side * latAmt * deltEnv * 0.0042;

      // Gentle bicep (front) & tricep (back) tone
      if (cosT > 0.1) {
        z += Math.exp(-Math.pow((y + 0.106) / 0.044, 2)) * cosT * 0.0026;
      } else if (cosT < -0.1) {
        z -= Math.exp(-Math.pow((y + 0.092) / 0.046, 2)) * -cosT * 0.0028;
      }
      out.set(x, y, z);
    },
    yMin <= -0.202,
    yMax >= 0.036,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createAnatomicalForearmMesh(
  mat: THREE.Material,
  side: -1 | 1,
  ease = 0,
  yMin = -0.192,
  yMax = 0.022,
): THREE.Mesh {
  const ys = makeYGrid(yMin, yMax, 16, [-0.182, -0.098, -0.044, -0.004]);
  const geo = buildLoftedGeometry(
    ys,
    20,
    (y, theta, out) => {
      sampleSeries(FOREARM_KEYS, y, _sBuf);
      const rx = _sBuf[0] + ease;
      const rz = _sBuf[1] + ease;
      const xOff = _sBuf[2] * side;
      const zOff = _sBuf[3];
      out.set(Math.sin(theta) * rx + xOff, y, Math.cos(theta) * rz + zOff);
    },
    yMin <= -0.190,
    yMax >= 0.020,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Graceful softly curled stylized human hand with palm, thenar pad, thumb & 4 articulated fingers
export function createNaturalHumanHand(skinMat: THREE.Material, side: -1 | 1): THREE.Group {
  const hand = new THREE.Group();

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.0225, 16, 12), skinMat);
  palm.scale.set(0.96, 1.12, 0.50);
  palm.position.set(0, -0.017, 0.001);
  palm.castShadow = true;
  palm.receiveShadow = true;
  hand.add(palm);

  // Soft knuckle ridge smoothing palm-to-finger transition
  const knucklePad = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.023, 5, 10), skinMat);
  knucklePad.rotation.z = Math.PI / 2;
  knucklePad.scale.set(0.88, 1.0, 0.68);
  knucklePad.position.set(0, -0.036, 0.003);
  hand.add(knucklePad);

  // Medial thumb mound (thenar pad) + gently relaxed thumb
  const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8), skinMat);
  thenar.scale.set(0.92, 1.22, 0.72);
  thenar.position.set(-side * 0.014, -0.020, 0.007);
  hand.add(thenar);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.017, 4, 8), skinMat);
  thumb.position.set(-side * 0.020, -0.030, 0.013);
  thumb.rotation.set(0.32, -side * 0.22, -side * 0.36);
  thumb.castShadow = true;
  hand.add(thumb);

  // Four slender tapered fingers curving naturally inward (index -> pinky from medial to lateral)
  const fingerSpecs: readonly [offset: number, len: number, rad: number, curl: number, yStart: number][] = [
    [-0.0145, 0.024, 0.0044, 0.22, -0.037], // index
    [-0.0048, 0.027, 0.0045, 0.26, -0.038], // middle
    [ 0.0048, 0.0245, 0.0043, 0.31, -0.037], // ring
    [ 0.0138, 0.0195, 0.0038, 0.36, -0.035], // pinky
  ];
  for (const [off, len, rad, curl, yStart] of fingerSpecs) {
    const fPivot = new THREE.Group();
    fPivot.position.set(side * off, yStart, 0.003);
    fPivot.rotation.set(curl, 0, -side * off * 3.0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len * 0.56, 4, 7), skinMat);
    upper.position.y = -len * 0.34;
    upper.castShadow = true;
    fPivot.add(upper);

    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(rad * 0.78, len * 0.42, 4, 7), skinMat);
    tip.position.set(0, -len * 0.78, 0.0035);
    tip.rotation.x = 0.26;
    fPivot.add(tip);

    hand.add(fPivot);
  }

  return hand;
}

// Natural smoothly shaped barefoot sitting flush at exact ankle-local y = -0.105 (world y = 0.000)
export function createNaturalBarefootMesh(skinMat: THREE.Material, side: -1 | 1): THREE.Group {
  const foot = new THREE.Group();

  const ankleFill = new THREE.Mesh(new THREE.SphereGeometry(0.0255, 14, 10), skinMat);
  ankleFill.scale.set(0.98, 0.96, 1.06);
  ankleFill.position.set(0, -0.008, -0.001);
  foot.add(ankleFill);

  const shape = new THREE.Shape();
  // Exact bottom of shape + bevelSize (0.009) at y = -0.096 - 0.009 = -0.105
  shape.moveTo(-0.032, 0.000);
  shape.lineTo(0.010, 0.003); // gentle underfoot arch
  shape.lineTo(0.072, 0.000); // ball of foot
  shape.quadraticCurveTo(0.098, 0.002, 0.098, 0.016);
  shape.quadraticCurveTo(0.090, 0.031, 0.056, 0.042); // toes -> dorsal instep
  shape.quadraticCurveTo(0.024, 0.056, 0.019, 0.094); // front ankle slope
  shape.lineTo(-0.019, 0.094);
  shape.quadraticCurveTo(-0.026, 0.056, -0.038, 0.028); // Achilles -> rounded heel
  shape.quadraticCurveTo(-0.042, 0.003, -0.032, 0.000);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.009,
    bevelSegments: 4,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.014, -0.096, 0.006);

  // Subtle realistic forefoot flare & heel narrowing
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const foreT = THREE.MathUtils.clamp((z + 0.02) / 0.12, 0, 1);
    const wScale = THREE.MathUtils.lerp(0.86, 1.14, Math.sin(foreT * Math.PI * 0.72));
    pos.setX(i, x * wScale + side * foreT * 0.003);
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  const baseMesh = new THREE.Mesh(geo, skinMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  foot.add(baseMesh);

  // Five delicate subtle rounded toe tips aligned smoothly flush above the sole
  const toeSpecs: readonly [off: number, z: number, r: number][] = [
    [-0.0175, 0.111, 0.0086], // big toe (medial)
    [-0.0065, 0.113, 0.0066],
    [ 0.0035, 0.110, 0.0061],
    [ 0.0125, 0.104, 0.0056],
    [ 0.0205, 0.096, 0.0050], // little toe (lateral)
  ];
  for (const [off, z, r] of toeSpecs) {
    const toe = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 7), skinMat);
    toe.scale.set(0.92, 0.76, 1.24);
    toe.position.set(side * off + side * 0.002, -0.105 + r * 0.76, z);
    foot.add(toe);
  }

  return foot;
}

// Right-side-up silky hair ribbon (wide at root y = 0, curving gracefully outward then tapering to soft tip at y = -length)
export function createHairRibbonStrand(
  rootW: number,
  tipW: number,
  rootThick: number,
  tipThick: number,
  length: number,
  archZ: number,
  bendZ: number,
  bendX: number,
  mat: THREE.Material,
  sWaveX = 0,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(1, 1, length, 12, 12, false);
  geo.translate(0, -length * 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(-y / Math.max(0.001, length), 0, 1);
    const taper = Math.pow(1 - t, 0.72);
    const w = tipW + (rootW - tipW) * taper * (0.94 + Math.sin(t * Math.PI * 0.65) * 0.10);
    const th = tipThick + (rootThick - tipThick) * Math.pow(1 - t, 0.85);
    // Subtle outward arch so strands hug gracefully over forehead/cheeks without poking straight into skin
    const cx = bendX * t * t + Math.sin(t * Math.PI * 2.0) * sWaveX * (0.3 + 0.7 * t);
    const cz = Math.sin(t * Math.PI) * archZ + bendZ * t * t;
    pos.setXYZ(i, x * w + cx, y, z * th + cz);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

let cachedSilkyHairTex: THREE.CanvasTexture | null = null;
// Smooth longitudinal chestnut hair texture with soft anime halo sheen and zero horizontal striping/plaid
export function getSilkyChestnutHairTexture(): THREE.CanvasTexture {
  if (cachedSilkyHairTex) return cachedSilkyHairTex;
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0.0, '#3a2219');
  base.addColorStop(0.22, '#4d2e22');
  base.addColorStop(0.46, '#623c2c');
  base.addColorStop(0.74, '#543326');
  base.addColorStop(1.0, '#3f251b');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Fine continuous silky vertical strands (strictly longitudinal along V)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 210; i++) {
    const x = rand() * w;
    const sw = 0.8 + rand() * 2.4;
    const light = rand() > 0.45;
    ctx.fillStyle = light
      ? `rgba(176, 122, 92, ${0.035 + rand() * 0.055})`
      : `rgba(28, 14, 10, ${0.04 + rand() * 0.06})`;
    ctx.fillRect(x, 0, sw, h);
  }

  // Soft glossy sheen band across the upper-mid sweep (vertical v ~ 0.66 in Three.js UV space => canvas y ~ 170)
  const sheen = ctx.createLinearGradient(0, 118, 0, 224);
  sheen.addColorStop(0.0, 'rgba(218, 168, 134, 0)');
  sheen.addColorStop(0.48, 'rgba(218, 168, 134, 0.18)');
  sheen.addColorStop(1.0, 'rgba(218, 168, 134, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 118, w, 106);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSilkyHairTex = tex;
  return tex;
}

// Evaluates exact point matching sculptAnimeHeadGeometry + (sx, sy, sz) head scale; az = 0 is front (+Z)
function evalValatineSkullPoint(
  theta: number,
  az: number,
  headRadius: number,
  sx: number,
  sy: number,
  sz: number,
  chinTaper: number,
  radialOffset: number,
  out: THREE.Vector3,
): void {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  let x = headRadius * sinT * Math.sin(az);
  let y = headRadius * cosT;
  let z = headRadius * sinT * Math.cos(az);

  const ny = THREE.MathUtils.clamp(y / Math.max(0.01, headRadius), -1, 1);
  if (ny < 0) {
    const jawT = Math.min(1, -ny);
    x *= THREE.MathUtils.lerp(1.0, chinTaper * 0.72, jawT * jawT);
    z *= z > 0
      ? THREE.MathUtils.lerp(1.0, 0.88, jawT * 0.85)
      : THREE.MathUtils.lerp(1.0, 0.78, jawT);
    y -= Math.pow(jawT, 1.8) * headRadius * 0.08 * (z > 0 ? 1.0 : 0.35);
  } else {
    x *= THREE.MathUtils.lerp(1.01, 0.96, ny * 0.6);
  }

  x *= sx;
  y *= sy;
  z *= sz;

  const len = Math.hypot(x, y, z) || 1;
  out.set(
    x + (x / len) * radialOffset,
    y + (y / len) * radialOffset,
    z + (z / len) * radialOffset,
  );
}

// Single seamless skull-hugging hair dome: high curved hairline over forehead (zero dark bar behind bangs!),
// dipping smoothly down behind temples and wrapping gently all the way to the nape with zero double bumps.
export function createSculptedHairCapMesh(
  mat: THREE.Material,
  headRadius: number,
  sx: number,
  sy: number,
  sz: number,
  chinTaper: number,
): THREE.Mesh {
  const uSegs = 44;
  const vSegs = 22;
  const stride = uSegs + 1;
  const positions = new Float32Array((vSegs + 1) * stride * 3);
  const uvs = new Float32Array((vSegs + 1) * stride * 2);
  const tmp = new THREE.Vector3();

  for (let c = 0; c <= uSegs; c++) {
    const u = c / uSegs;
    const az = (u - 0.5) * Math.PI * 2; // 0 = front center, ±PI = back center
    const absAz = Math.abs(az);

    // High soft curved hairline across forehead (hidden neatly under bang roots) -> dips past temples -> full nape at back
    const templeMix = THREE.MathUtils.smoothstep(absAz, 0.56, 1.42);
    const napeMix = THREE.MathUtils.smoothstep(absAz, 1.38, 2.28);
    // Tiny cute natural heart dip right at upper center part still well above forehead skin
    const partSoft = Math.exp(-Math.pow(absAz / 0.22, 2)) * 0.025;
    const thetaBottom =
      THREE.MathUtils.lerp(0.245 * Math.PI, 0.54 * Math.PI, templeMix) +
      napeMix * 0.125 * Math.PI +
      partSoft;

    for (let r = 0; r <= vSegs; r++) {
      const vFrac = r / vSegs; // 0 = top crown pole, 1 = hairline/nape edge
      const theta = Math.max(0.002, vFrac * thetaBottom);
      const backWeight = THREE.MathUtils.smoothstep(absAz, 0.9, 2.6);
      const edgeTaper = 1 - Math.pow(vFrac, 3.2) * (0.45 - backWeight * 0.22);
      const crownFullness = Math.sin(vFrac * Math.PI * 0.68) * 0.0055;
      const offset = (0.0095 + backWeight * 0.0055) * edgeTaper + crownFullness;

      evalValatineSkullPoint(theta, az, headRadius, sx, sy, sz, chinTaper, offset, tmp);
      // Slight gentle plush roundness near top crown so silhouette reads full and airy, never flat
      tmp.y += Math.pow(Math.max(0, Math.cos(theta * 0.85)), 2.2) * 0.008;

      const idx = r * stride + c;
      positions[idx * 3] = tmp.x;
      positions[idx * 3 + 1] = tmp.y;
      positions[idx * 3 + 2] = tmp.z;
      uvs[idx * 2] = u * 2.0;
      uvs[idx * 2 + 1] = 1 - vFrac * 0.62;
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

  // Weld back wrap seam normals + crown pole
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
  for (let c = 0; c <= uSegs; c++) norm.setXYZ(c, 0, 1, 0);
  norm.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface SkullBangSpec {
  azStart: number;
  azMid: number;
  azEnd: number;
  thetaStart: number;
  thetaEnd: number;
  rootWidth: number;
  tipWidth: number;
  thickness: number;
  midLift: number;
  tipLift: number;
}

// Plump silky tapered bang draped strictly across the sculpted forehead contour above the eyebrows
export function createSkullDrapedBang(
  spec: SkullBangSpec,
  mat: THREE.Material,
  headRadius: number,
  sx: number,
  sy: number,
  sz: number,
  chinTaper: number,
): THREE.Mesh {
  const lenSegs = 12;
  const radSegs = 10;
  const stride = radSegs + 1;
  const positions = new Float32Array((lenSegs + 1) * stride * 3);
  const uvs = new Float32Array((lenSegs + 1) * stride * 2);
  const center = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const right = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);

  const sampleCenter = (t: number, out: THREE.Vector3) => {
    const omt = 1 - t;
    const az = omt * omt * spec.azStart + 2 * omt * t * spec.azMid + t * t * spec.azEnd;
    const theta = THREE.MathUtils.lerp(spec.thetaStart, spec.thetaEnd, Math.pow(t, 0.96));
    const lift =
      THREE.MathUtils.lerp(0.005, spec.tipLift, t) +
      Math.sin(t * Math.PI) * spec.midLift;
    evalValatineSkullPoint(theta, az, headRadius, sx, sy, sz, chinTaper, lift, out);
  };

  for (let r = 0; r <= lenSegs; r++) {
    const t = r / lenSegs;
    sampleCenter(t, center);
    sampleCenter(Math.min(1, t + 0.04), ahead);
    if (r === lenSegs) {
      sampleCenter(t - 0.04, ahead);
      tangent.subVectors(center, ahead).normalize();
    } else {
      tangent.subVectors(ahead, center).normalize();
    }
    outward.copy(center).normalize();
    right.crossVectors(tangent, outward);
    if (right.lengthSq() < 1e-6) right.crossVectors(upRef, outward);
    right.normalize();
    outward.crossVectors(right, tangent).normalize();

    const widthProfile = Math.pow(1 - t, 0.68) * (0.92 + Math.sin(t * Math.PI * 0.7) * 0.18);
    const halfW = spec.tipWidth + (spec.rootWidth - spec.tipWidth) * widthProfile;
    const halfTh = Math.max(0.0018, spec.thickness * Math.pow(1 - t, 0.78));

    for (let c = 0; c <= radSegs; c++) {
      const u = c / radSegs;
      const phi = u * Math.PI * 2;
      const cs = Math.cos(phi);
      const sn = Math.sin(phi);
      // Gently pillowed outer face, softly flattened inner side hugging the forehead cleanly
      const thScale = sn >= 0 ? 1.12 : 0.48;
      const idx = r * stride + c;
      positions[idx * 3] = center.x + right.x * (cs * halfW) + outward.x * (sn * halfTh * thScale);
      positions[idx * 3 + 1] = center.y + right.y * (cs * halfW) + outward.y * (sn * halfTh * thScale);
      positions[idx * 3 + 2] = center.z + right.z * (cs * halfW) + outward.z * (sn * halfTh * thScale);
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t * 0.85;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < lenSegs; r++) {
    for (let c = 0; c < radSegs; c++) {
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
  for (let r = 0; r <= lenSegs; r++) {
    const i0 = r * stride;
    const i1 = r * stride + radSegs;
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
}

// Unified silky curved horseshoe waterfall mantle for Meryem's back hair (pivot sits near head center back at y = 0.032)
export function createBackHairMantleMesh(
  mat: THREE.Material,
  centerLength = 0.44,
  edgeLength = 0.30,
  uSegs = 36,
  vSegs = 22,
): THREE.Mesh {
  const stride = uSegs + 1;
  const positions = new Float32Array((vSegs + 1) * stride * 3);
  const uvs = new Float32Array((vSegs + 1) * stride * 2);

  for (let c = 0; c <= uSegs; c++) {
    const u = c / uSegs; // 0 = right behind ear, 0.5 = center back, 1 = left behind ear
    const s = (u - 0.5) * 2; // [-1, +1]
    const absS = Math.abs(s);
    // Natural softly layered U-curve back hem with gentle organic feathering along bottom tip
    const featherWave = Math.sin(u * Math.PI * 9) * 0.014 * (1 - absS * 0.45);
    const colLen = THREE.MathUtils.lerp(centerLength, edgeLength, Math.pow(absS, 1.75)) + featherWave;
    // Wrap gracefully from behind right ear (-1.38 rad) around center back (0) to behind left ear (+1.38 rad)
    const backAngle = s * 1.38;
    const sinA = Math.sin(backAngle);
    const cosA = Math.cos(backAngle);

    for (let r = 0; r <= vSegs; r++) {
      const t = r / vSegs; // 0 = seated smoothly inside occiput of hairCap, 1 = soft bottom hem
      const y = -t * colLen;
      // Start tucked snugly inside the sculpted skull occiput so wind pitch never exposes a top rim edge
      const seatIn = Math.pow(1 - THREE.MathUtils.smoothstep(t, 0, 0.14), 1.6) * 0.016;
      const rx = THREE.MathUtils.lerp(0.164, 0.186, Math.pow(t, 0.85)) - Math.sin(t * Math.PI) * 0.008 - seatIn;
      const rz = THREE.MathUtils.lerp(0.160, 0.166, t) - seatIn;
      // Gentle natural S-cascade clearing upper back gracefully without sticking straight out like a plank
      const backDrift = t * 0.032 + Math.sin(t * Math.PI * 1.45) * 0.014 - Math.pow(t, 2.4) * 0.020;
      // Soft longitudinal sculpted wave flutes so light reads silky layered locks across one seamless sheet
      const fluteEnv = THREE.MathUtils.smoothstep(t, 0.05, 0.35) * (1 - Math.pow(t, 4) * 0.25);
      const flute =
        (Math.sin(u * Math.PI * 10) * 0.0065 + Math.cos(u * Math.PI * 18 + t * 1.4) * 0.0028) * fluteEnv;
      // Slight gentle lateral feather squeeze right at very tips
      const edgeTuck = 1 - Math.pow(t, 2.5) * 0.05;

      const x = sinA * (rx + flute) * edgeTuck;
      const z = -cosA * (rz + flute) - backDrift * Math.pow(Math.max(0, cosA), 0.55);

      const idx = r * stride + c;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u * 2.2;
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
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Smooth tapered flowing lock segment with continuous longitudinal V-range UVs and soft rounded profile
export function createSeamlessHairLockSegment(
  rootW: number,
  tipW: number,
  rootThick: number,
  tipThick: number,
  length: number,
  archZ: number,
  bendZ: number,
  bendX: number,
  mat: THREE.Material,
  vTop = 1.0,
  vBottom = 0.0,
  sWaveX = 0,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(1, 1, length, 10, 12, false);
  geo.translate(0, -length * 0.5, 0);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(-y / Math.max(0.001, length), 0, 1);
    const w = THREE.MathUtils.lerp(rootW, tipW, Math.pow(t, 0.82));
    const th = THREE.MathUtils.lerp(rootThick, tipThick, Math.pow(t, 0.88));
    const cx = bendX * (t * t * (3 - 2 * t)) + Math.sin(t * Math.PI * 1.5) * sWaveX * t;
    const cz = Math.sin(t * Math.PI) * archZ + bendZ * (t * t * (3 - 2 * t));
    pos.setXYZ(i, x * w + cx, y, z * th + cz);
    uv.setY(i, THREE.MathUtils.lerp(vTop, vBottom, t));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Flush spherical-shell upper eyelid + sweeping curved dark eyelash arc matched exactly to Meryem's anime eyes
export function createCurvedShellEyelid(
  side: -1 | 1,
  skinMat: THREE.Material,
  lashMat: THREE.Material,
  headRadius: number,
  sx: number,
  sy: number,
  sz: number,
  chinTaper: number,
): THREE.Mesh {
  const uSegs = 14;
  const vSegs = 6;
  const stride = uSegs + 1;
  const azCenter = side * 0.1072 * Math.PI;
  const halfAz = 0.072 * Math.PI;
  const lidOffset = headRadius * 0.044;
  const lashOffset = headRadius * 0.054;

  const lidPositions = new Float32Array((vSegs + 1) * stride * 3);
  const lidIndices: number[] = [];
  for (let r = 0; r < vSegs; r++) {
    for (let c = 0; c < uSegs; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      lidIndices.push(a, d, e, a, e, b);
    }
  }
  const lidGeo = new THREE.BufferGeometry();
  lidGeo.setAttribute('position', new THREE.BufferAttribute(lidPositions, 3));
  lidGeo.setIndex(lidIndices);

  const lidMesh = new THREE.Mesh(lidGeo, skinMat);
  lidMesh.castShadow = false;
  lidMesh.receiveShadow = false;
  lidMesh.frustumCulled = false;
  lidMesh.renderOrder = 3;

  // Delicate curved dark eyelash strip hugging the lower sweeping rim of the closing lid
  const lashPositions = new Float32Array(2 * stride * 3);
  const lashIndices: number[] = [];
  for (let c = 0; c < uSegs; c++) {
    const a = c;
    const b = c + 1;
    const d = stride + c;
    const e = d + 1;
    lashIndices.push(a, d, e, a, e, b);
  }
  const lashGeo = new THREE.BufferGeometry();
  lashGeo.setAttribute('position', new THREE.BufferAttribute(lashPositions, 3));
  lashGeo.setIndex(lashIndices);
  const lashMesh = new THREE.Mesh(lashGeo, lashMat);
  lashMesh.castShadow = false;
  lashMesh.receiveShadow = false;
  lashMesh.frustumCulled = false;
  lashMesh.renderOrder = 4;
  lidMesh.add(lashMesh);

  const tmp = new THREE.Vector3();
  const applyClose = (rawAmount: number) => {
    const close = THREE.MathUtils.clamp(rawAmount, 0, 1);
    const lPos = lidGeo.attributes.position as THREE.BufferAttribute;
    const ePos = lashGeo.attributes.position as THREE.BufferAttribute;

    if (close <= 0.025) {
      lidMesh.visible = false;
      return;
    }
    lidMesh.visible = true;

    for (let c = 0; c <= uSegs; c++) {
      const u = c / uSegs;
      const s = (u - 0.5) * 2; // [-1, +1]
      const sSq = s * s;
      const az = azCenter + s * halfAz;

      // Top anchor sits cleanly below the eyebrow arc (brow apex ~0.418*PI) and curves gently down at corners
      const tTop = (0.432 + sSq * 0.016) * Math.PI;
      // Open-eye lower crease starts strictly below tTop across the entire width (never flips inside-out!)
      const tOpenEdge = (0.440 + sSq * 0.028) * Math.PI;
      // Closed-eye serene arc sweeps smoothly below the lower iris/sclera rim (~0.538*PI) with gentle corner lift
      const outerWing = Math.max(0, s * side) * 0.0045 * Math.PI;
      const tClosedEdge = (0.550 - sSq * 0.015) * Math.PI - outerWing;
      const tEdge = Math.max(tTop + 0.006, THREE.MathUtils.lerp(tOpenEdge, tClosedEdge, close));

      for (let r = 0; r <= vSegs; r++) {
        const vf = r / vSegs;
        const theta = THREE.MathUtils.lerp(tTop, tEdge, vf);
        evalValatineSkullPoint(theta, az, headRadius, sx, sy, sz, chinTaper, lidOffset, tmp);
        lPos.setXYZ(r * stride + c, tmp.x, tmp.y, tmp.z);
      }

      const lashThick =
        THREE.MathUtils.lerp(0.0032, 0.0095, Math.sqrt(close)) * (1 - sSq * 0.45) * Math.PI;
      const lashTop = Math.max(tTop + 0.002, tEdge - lashThick * 0.85);
      const lashBottom = tEdge + lashThick * 0.35;
      evalValatineSkullPoint(lashTop, az, headRadius, sx, sy, sz, chinTaper, lashOffset, tmp);
      ePos.setXYZ(c, tmp.x, tmp.y, tmp.z);
      evalValatineSkullPoint(lashBottom, az, headRadius, sx, sy, sz, chinTaper, lashOffset, tmp);
      ePos.setXYZ(stride + c, tmp.x, tmp.y, tmp.z);
    }

    lPos.needsUpdate = true;
    ePos.needsUpdate = true;
    lidGeo.computeVertexNormals();
    lashGeo.computeVertexNormals();
  };

  lidMesh.userData.applyShellBlink = applyClose;
  // Pre-populate valid non-zero vertex buffers & bounding spheres once before hiding at rest
  applyClose(0.05);
  applyClose(0);
  return lidMesh;
}


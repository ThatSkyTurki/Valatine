import * as THREE from 'three';

export interface BoxCollider {
  kind: 'box';
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  minY: number;
  maxY: number;
  rotY: number;
  cosY: number;
  sinY: number;
  walkableTop: boolean;
  steppable: boolean;
  cameraBlocking: boolean;
}

export interface CylinderCollider {
  kind: 'cylinder';
  id: string;
  cx: number;
  cz: number;
  radius: number;
  minY: number;
  maxY: number;
  walkableTop: boolean;
  steppable: boolean;
  cameraBlocking: boolean;
}

export type WorldCollider = BoxCollider | CylinderCollider;

export function createBoxCollider(opts: {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  minY: number;
  maxY: number;
  rotY?: number;
  walkableTop?: boolean;
  steppable?: boolean;
  cameraBlocking?: boolean;
}): BoxCollider {
  const rotY = opts.rotY ?? 0;
  return {
    kind: 'box',
    id: opts.id,
    cx: opts.cx,
    cz: opts.cz,
    halfW: opts.halfW,
    halfD: opts.halfD,
    minY: opts.minY,
    maxY: opts.maxY,
    rotY,
    cosY: Math.cos(rotY),
    sinY: Math.sin(rotY),
    walkableTop: opts.walkableTop ?? true,
    steppable: opts.steppable ?? false,
    cameraBlocking: opts.cameraBlocking ?? (opts.maxY - opts.minY >= 1.1),
  };
}

export function createCylinderCollider(opts: {
  id: string;
  cx: number;
  cz: number;
  radius: number;
  minY: number;
  maxY: number;
  walkableTop?: boolean;
  steppable?: boolean;
  cameraBlocking?: boolean;
}): CylinderCollider {
  return {
    kind: 'cylinder',
    id: opts.id,
    cx: opts.cx,
    cz: opts.cz,
    radius: opts.radius,
    minY: opts.minY,
    maxY: opts.maxY,
    walkableTop: opts.walkableTop ?? true,
    steppable: opts.steppable ?? false,
    cameraBlocking: opts.cameraBlocking ?? (opts.maxY - opts.minY >= 1.1),
  };
}

/**
 * Checks if a horizontal circle of given radius overlaps the collider in XZ.
 * If overlapping, writes the minimum push-out vector into outNormal (nx, nz) & penetration depth.
 */
function testCircleColliderXZ(
  px: number,
  pz: number,
  radius: number,
  c: WorldCollider,
  out: { nx: number; nz: number; depth: number },
): boolean {
  if (c.kind === 'cylinder') {
    const dx = px - c.cx;
    const dz = pz - c.cz;
    const minDist = c.radius + radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) return false;
    const dist = Math.sqrt(distSq);
    if (dist > 1e-5) {
      out.nx = dx / dist;
      out.nz = dz / dist;
      out.depth = minDist - dist;
    } else {
      out.nx = 1;
      out.nz = 0;
      out.depth = minDist;
    }
    return true;
  }

  // Oriented Box in XZ (rotated by rotY around Y)
  // World-to-local rotation by -rotY:
  // localX = dx * cosY - dz * sinY
  // localZ = dx * sinY + dz * cosY
  const dx = px - c.cx;
  const dz = pz - c.cz;
  const lx = dx * c.cosY - dz * c.sinY;
  const lz = dx * c.sinY + dz * c.cosY;

  const clampedX = Math.max(-c.halfW, Math.min(c.halfW, lx));
  const clampedZ = Math.max(-c.halfD, Math.min(c.halfD, lz));

  const diffX = lx - clampedX;
  const diffZ = lz - clampedZ;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= radius * radius) return false;

  let lnx = 0;
  let lnz = 0;
  let depth = 0;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    lnx = diffX / dist;
    lnz = diffZ / dist;
    depth = radius - dist;
  } else {
    // Center of circle is inside box: push out along nearest face
    const penX = c.halfW - Math.abs(lx);
    const penZ = c.halfD - Math.abs(lz);
    if (penX < penZ) {
      lnx = lx >= 0 ? 1 : -1;
      lnz = 0;
      depth = penX + radius;
    } else {
      lnx = 0;
      lnz = lz >= 0 ? 1 : -1;
      depth = penZ + radius;
    }
  }

  // Local-to-world rotation by +rotY:
  // wx = lnx * cosY + lnz * sinY
  // wz = -lnx * sinY + lnz * cosY
  out.nx = lnx * c.cosY + lnz * c.sinY;
  out.nz = -lnx * c.sinY + lnz * c.cosY;
  out.depth = depth;
  return true;
}

const _pushOut = { nx: 0, nz: 0, depth: 0 };

/**
 * Resolves horizontal XZ collisions against all solid colliders (2 iterations for corners).
 * Skips colliders whose top surface is within stepUpHeight when steppable or already above.
 */
export function resolveHorizontalCollisions(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  colliders: WorldCollider[],
  playerRadius: number,
  playerHeight: number,
  stepUpHeight: number,
  isAllowedXZ?: (x: number, z: number) => boolean,
): void {
  const feetY = pos.y;
  const headY = pos.y + playerHeight;

  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];

      // Vertical overlap check
      if (headY <= c.minY + 0.04 || feetY >= c.maxY - 0.03) {
        continue;
      }

      // Allow smooth step-up onto stairs, plinths, and low platforms
      const stepDelta = c.maxY - feetY;
      if (c.walkableTop && stepDelta > 0 && stepDelta <= (c.steppable ? stepUpHeight : 0.2)) {
        continue;
      }

      if (testCircleColliderXZ(pos.x, pos.z, playerRadius, c, _pushOut)) {
        const pushX = _pushOut.nx * _pushOut.depth;
        const pushZ = _pushOut.nz * _pushOut.depth;
        const candX = pos.x + pushX;
        const candZ = pos.z + pushZ;

        if (!isAllowedXZ || isAllowedXZ(candX, candZ)) {
          pos.x = candX;
          pos.z = candZ;
        } else {
          // If combined push leaves walkable boundary, try axis-aligned push
          if (isAllowedXZ(candX, pos.z)) pos.x = candX;
          if (isAllowedXZ(pos.x, candZ)) pos.z = candZ;
        }

        // Slide smoothly along the surface by canceling velocity into the normal
        const vn = vel.x * _pushOut.nx + vel.z * _pushOut.nz;
        if (vn < 0) {
          vel.x -= vn * _pushOut.nx;
          vel.z -= vn * _pushOut.nz;
        }
      }
    }
  }
}

/**
 * Resolves solid XZ collisions for wandering Bee-Folk villagers against benches,
 * statues, lamps, crates, mailboxes, palm trunks, and building walls.
 */
export function resolveNpcHorizontalCollisions(
  pos: { x: number; y: number; z: number },
  colliders: WorldCollider[],
  npcRadius: number,
  npcHeight: number,
  ignoreHouseStemId?: string,
  ignoreBenchColId?: string,
): boolean {
  const feetY = pos.y;
  const headY = pos.y + npcHeight;
  let collided = false;

  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.walkableTop) continue;
      if (ignoreHouseStemId && c.id === ignoreHouseStemId) continue;
      if (ignoreBenchColId && c.id === ignoreBenchColId) continue;

      if (headY <= c.minY + 0.06 || feetY >= c.maxY - 0.04) {
        continue;
      }

      if (testCircleColliderXZ(pos.x, pos.z, npcRadius, c, _pushOut)) {
        pos.x += _pushOut.nx * _pushOut.depth;
        pos.z += _pushOut.nz * _pushOut.depth;
        collided = true;
      }
    }
  }
  return collided;
}

/**
 * Computes ceiling clamp and highest valid supporting surface under (x, z) for a given feet height.
 */
export function resolveVerticalCollisions(
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  prevY: number,
  nextY: number,
  colliders: WorldCollider[],
  terrainHeightAt: (x: number, z: number) => number,
  playerRadius: number,
  playerHeight: number,
  stepUpHeight: number,
): boolean {
  let clampedY = nextY;

  // 1. Ceiling check when rising
  if (vel.y > 0) {
    const headCheckRadius = playerRadius * 0.8;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (testCircleColliderXZ(pos.x, pos.z, headCheckRadius, c, _pushOut)) {
        if (prevY + playerHeight <= c.minY + 0.14 && clampedY + playerHeight > c.minY) {
          clampedY = c.minY - playerHeight;
          vel.y = 0;
        }
      }
    }
  }

  // 2. Highest walkable floor under player's feet
  let floorY = terrainHeightAt(pos.x, pos.z);
  const footSupportRadius = playerRadius * 0.68;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.walkableTop) continue;

    if (testCircleColliderXZ(pos.x, pos.z, footSupportRadius, c, _pushOut)) {
      const stepTolerance = c.steppable ? stepUpHeight : 0.28;
      if (prevY >= c.maxY - stepTolerance && c.maxY > floorY) {
        floorY = c.maxY;
      }
    }
  }

  if (clampedY <= floorY) {
    pos.y = floorY;
    vel.y = 0;
    return true;
  }

  pos.y = clampedY;
  return false;
}

/**
 * Returns the surface Y directly beneath a point (used for contact shadows).
 */
export function getSupportShadowY(
  x: number,
  z: number,
  feetY: number,
  colliders: WorldCollider[],
  terrainHeightAt: (x: number, z: number) => number,
): number {
  let floorY = terrainHeightAt(x, z);
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.walkableTop) continue;
    if (feetY >= c.maxY - 0.35 && c.maxY > floorY) {
      if (testCircleColliderXZ(x, z, 0.2, c, _pushOut)) {
        floorY = c.maxY;
      }
    }
  }
  return floorY;
}

const _raySample = new THREE.Vector3();

/**
 * Prevents the 3rd-person orbit camera from clipping inside terrain or tall solid props/doors.
 */
export function resolveCameraObstruction(
  lookTarget: THREE.Vector3,
  desiredCamPos: THREE.Vector3,
  colliders: WorldCollider[],
  terrainHeightAt: (x: number, z: number) => number,
): void {
  // Check 7 samples along the segment from lookTarget -> desiredCamPos
  const steps = 7;
  let safeT = 1.0;

  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    _raySample.lerpVectors(lookTarget, desiredCamPos, t);

    // Check tall solid colliders (doors, pillars, monoliths, trees)
    let hit = false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.cameraBlocking) continue;
      if (_raySample.y >= c.minY + 0.1 && _raySample.y <= c.maxY + 0.15) {
        if (testCircleColliderXZ(_raySample.x, _raySample.z, 0.32, c, _pushOut)) {
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      safeT = Math.max(0.28, (s - 1) / steps);
      break;
    }
  }

  if (safeT < 1.0) {
    desiredCamPos.lerpVectors(lookTarget, desiredCamPos, safeT);
  }

  // Always keep camera above terrain surface
  const camGroundY = terrainHeightAt(desiredCamPos.x, desiredCamPos.z);
  if (desiredCamPos.y < camGroundY + 0.75) {
    desiredCamPos.y = camGroundY + 0.75;
  }
}

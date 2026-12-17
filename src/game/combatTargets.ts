import * as THREE from 'three';
import { createBoxCollider, type WorldCollider } from './collision';

export interface CombatStrikeResult {
  hit: boolean;
  targetName: string;
  damage: number;
  remainingHp: number;
  maxHp: number;
  broken: boolean;
  rewardShells: number;
}

interface CombatDummyEntry {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  brokenUntil: number;
  hitTimer: number;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  collider: WorldCollider;
}

export interface CombatTargetSystem {
  strike: (px: number, pz: number, yaw: number, range: number, damage: number) => CombatStrikeResult | null;
  update: (elapsed: number, dt: number) => void;
}

export function createCombatTargetSystem(
  parentGroup: THREE.Group,
  colliders: WorldCollider[],
  specs: { id: string; x: number; y: number; z: number; rotY: number }[],
): CombatTargetSystem {
  const dummies: CombatDummyEntry[] = [];
  let lastElapsed = 0;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.86 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x432914, roughness: 0.88 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xd9b571, roughness: 0.92 });
  const bullseyeRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 });
  const bullseyeCreamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
  const barBgMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.82 });

  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const maxHp = 300;
    const root = new THREE.Group();
    root.position.set(sp.x, sp.y, sp.z);
    root.rotation.y = sp.rotY;

    // Ground wooden stump base (stays visible while broken)
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 10), darkWoodMat);
    basePlate.position.y = 0.07;
    basePlate.castShadow = true;
    basePlate.receiveShadow = true;
    root.add(basePlate);

    // Recoilable upper training dummy body
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.12;

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 1.48, 8), woodMat);
    post.position.y = 0.74;
    post.castShadow = true;
    bodyPivot.add(post);

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.095, 0.095), darkWoodMat);
    crossbar.position.y = 1.08;
    crossbar.castShadow = true;
    bodyPivot.add(crossbar);

    const ironBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.10, 12), ironMat);
    ironBand.position.y = 0.72;
    bodyPivot.add(ironBand);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.62, 12), strawMat);
    torso.position.y = 0.96;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), strawMat);
    head.position.y = 1.44;
    head.castShadow = true;
    bodyPivot.add(head);

    // Front & back painted bullseye rings on straw chest
    [-1, 1].forEach((dir) => {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.025, 14), bullseyeRedMat);
      outer.rotation.x = Math.PI / 2;
      outer.position.set(0, 0.96, dir * 0.24);
      const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.028, 14), bullseyeCreamMat);
      mid.rotation.x = Math.PI / 2;
      mid.position.set(0, 0.96, dir * 0.242);
      const center = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 12), bullseyeRedMat);
      center.rotation.x = Math.PI / 2;
      center.position.set(0, 0.96, dir * 0.244);
      bodyPivot.add(outer, mid, center);
    });

    root.add(bodyPivot);

    // Floating HP bar (shown when damaged)
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 1.84, 0);
    hpBarGroup.visible = false;
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.11), barBgMat);
    bgPlane.material.side = THREE.DoubleSide;
    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
    const hpFillMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.065), hpFillMat);
    hpFillMesh.position.z = 0.006;
    hpBarGroup.add(bgPlane, hpFillMesh);
    root.add(hpBarGroup);

    parentGroup.add(root);

    const collider = createBoxCollider({
      id: sp.id,
      cx: sp.x,
      cz: sp.z,
      halfW: 0.42,
      halfD: 0.42,
      minY: sp.y,
      maxY: sp.y + 1.65,
      rotY: sp.rotY,
      walkableTop: false,
      cameraBlocking: false,
    });
    colliders.push(collider);

    dummies.push({
      id: sp.id,
      name: 'Eğitim Kuklası',
      x: sp.x,
      y: sp.y,
      z: sp.z,
      hp: maxHp,
      maxHp,
      brokenUntil: 0,
      hitTimer: 0,
      group: root,
      bodyPivot,
      hpBarGroup,
      hpFillMesh,
      hpFillMat,
      collider,
    });
  }

  const strike = (
    px: number,
    pz: number,
    yaw: number,
    range: number,
    damage: number,
  ): CombatStrikeResult | null => {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    let best: CombatDummyEntry | null = null;
    let bestDistSq = range * range;

    for (let i = 0; i < dummies.length; i++) {
      const d = dummies[i];
      if (d.brokenUntil > lastElapsed) continue;
      const dx = d.x - px;
      const dz = d.z - pz;
      const distSq = dx * dx + dz * dz;
      if (distSq > bestDistSq) continue;
      const dist = Math.sqrt(distSq) || 0.001;
      const dot = (dx * fx + dz * fz) / dist;
      if (dist <= 1.25 || dot >= 0.12) {
        bestDistSq = distSq;
        best = d;
      }
    }

    if (!best) return null;

    best.hp = Math.max(0, best.hp - damage);
    best.hitTimer = 0.42;
    const ratio = best.hp / best.maxHp;
    best.hpBarGroup.visible = best.hp > 0 && best.hp < best.maxHp;
    best.hpFillMesh.scale.x = Math.max(0.01, ratio);
    best.hpFillMesh.position.x = -0.35 * (1 - Math.max(0.01, ratio));
    best.hpFillMat.color.setHex(ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444);

    let broken = false;
    let rewardShells = 0;
    if (best.hp <= 0) {
      broken = true;
      rewardShells = 2;
      best.brokenUntil = lastElapsed + 15;
      best.bodyPivot.visible = false;
      best.hpBarGroup.visible = false;
      best.collider.maxY = best.y + 0.16;
    }

    return {
      hit: true,
      targetName: best.name,
      damage,
      remainingHp: best.hp,
      maxHp: best.maxHp,
      broken,
      rewardShells,
    };
  };

  const update = (elapsed: number, dt: number) => {
    lastElapsed = elapsed;
    for (let i = 0; i < dummies.length; i++) {
      const d = dummies[i];
      if (d.brokenUntil > 0 && elapsed >= d.brokenUntil) {
        d.brokenUntil = 0;
        d.hp = d.maxHp;
        d.hitTimer = 0;
        d.bodyPivot.visible = true;
        d.bodyPivot.rotation.set(0, 0, 0);
        d.hpBarGroup.visible = false;
        d.collider.maxY = d.y + 1.65;
      } else if (d.hitTimer > 0) {
        d.hitTimer = Math.max(0, d.hitTimer - dt);
        const k = d.hitTimer / 0.42;
        d.bodyPivot.rotation.z = Math.sin(d.hitTimer * 38) * k * 0.28;
        d.bodyPivot.rotation.x = Math.cos(d.hitTimer * 28) * k * 0.16;
      } else if (d.bodyPivot.rotation.z !== 0 || d.bodyPivot.rotation.x !== 0) {
        d.bodyPivot.rotation.set(0, 0, 0);
      }
    }
  };

  return { strike, update };
}

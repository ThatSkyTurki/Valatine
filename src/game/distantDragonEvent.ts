import * as THREE from 'three';

export interface DistantDragonEventController {
  group: THREE.Group;
  reset: () => void;
  update: (
    dt: number,
    elapsed: number,
    isIndoors: boolean,
    nightMix: number,
  ) => void;
  dispose: () => void;
}

const _pos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _up = new THREE.Vector3();
const _upHint = new THREE.Vector3();
const _rotLeft = new THREE.Vector3();
const _rotUp = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _riderPos = new THREE.Vector3();
const _saddleLocal = new THREE.Vector3();
const _saddleWorld = new THREE.Vector3();
const _bellyLocal = new THREE.Vector3();
const _bellyWorld = new THREE.Vector3();
const _dayColor = new THREE.Color(0x06080f);
const _duskColor = new THREE.Color(0x04050a);
const _nightColor = new THREE.Color(0x010205);
const _activeColor = new THREE.Color();

interface DragonKeyframe {
  t: number;
  x: number;
  y: number;
  z: number;
  bank: number;
}

// Choreography over the northern alpine mountains of Sailors' Meadow (around z = -325 .. -445).
// Active sequence lasts 0..40s, followed by cooldown until 86s before re-emerging.
const DRAGON_PATH_KEYS: DragonKeyframe[] = [
  // Phase 1: Distant silhouette emerges from behind eastern ridge & glides left across peaks
  { t: 0.0, x: 118, y: 84, z: -386, bank: 0.14 },
  { t: 3.0, x: 78, y: 92, z: -356, bank: 0.22 },
  { t: 6.5, x: 40, y: 99, z: -338, bank: 0.18 },
  { t: 9.8, x: 16, y: 106, z: -332, bank: 0.05 }, // Moment rider slips off (t = 10.2)
  // Phase 2: Dragon overshoots briefly, notices rider falling, banks into steep turn
  { t: 11.2, x: -6, y: 112, z: -336, bank: -0.95 },
  { t: 12.1, x: -2, y: 104, z: -338, bank: -1.35 },
  // Phase 3: Wing-tucked vertical dive toward falling rider
  { t: 13.2, x: 5, y: 82, z: -332, bank: -0.35 },
  { t: 14.3, x: 8, y: 61.5, z: -328, bank: 0.0 }, // Mid-air rescue catch!
  // Phase 4: Wing-flare pull-up out of the dive
  { t: 15.6, x: 14, y: 67, z: -330, bank: 0.36 },
  { t: 17.4, x: 28, y: 87, z: -344, bank: 0.42 },
  // Phase 5: Sweeping loop around the distant tall mountain peaks
  { t: 20.5, x: 36, y: 94, z: -384, bank: 0.56 },
  { t: 24.0, x: -4, y: 90, z: -416, bank: 0.52 },
  { t: 27.8, x: -54, y: 86, z: -384, bank: 0.48 },
  { t: 31.2, x: -46, y: 90, z: -344, bank: 0.34 },
  // Phase 6: Peels off behind the western mountain pass and vanishes
  { t: 34.8, x: -92, y: 86, z: -378, bank: -0.28 },
  { t: 39.8, x: -178, y: 74, z: -442, bank: -0.18 },
];

const ACTIVE_DURATION = 39.8;
const INITIAL_WAIT_MIN = 70.0;
const INITIAL_WAIT_MAX = 160.0;
const REPEAT_WAIT_MIN = 260.0;
const REPEAT_WAIT_MAX = 420.0;

const pickInitialWait = () =>
  INITIAL_WAIT_MIN + Math.random() * (INITIAL_WAIT_MAX - INITIAL_WAIT_MIN);
const pickRepeatWait = () =>
  REPEAT_WAIT_MIN + Math.random() * (REPEAT_WAIT_MAX - REPEAT_WAIT_MIN);

// Rider drop timing
const DROP_START_T = 10.15;
const CATCH_T = 14.3;
const SETTLE_T = 15.35;

function sampleDragonPath(t: number, outPos: THREE.Vector3): number {
  const clampedT = THREE.MathUtils.clamp(t, 0, ACTIVE_DURATION);
  let i1 = 1;
  while (i1 < DRAGON_PATH_KEYS.length - 1 && DRAGON_PATH_KEYS[i1].t < clampedT) {
    i1++;
  }
  const i0 = Math.max(0, i1 - 1);
  const k0 = DRAGON_PATH_KEYS[i0];
  const k1 = DRAGON_PATH_KEYS[i1];
  const kPrev = DRAGON_PATH_KEYS[Math.max(0, i0 - 1)];
  const kNext = DRAGON_PATH_KEYS[Math.min(DRAGON_PATH_KEYS.length - 1, i1 + 1)];

  const span = Math.max(0.001, k1.t - k0.t);
  const u = THREE.MathUtils.clamp((clampedT - k0.t) / span, 0, 1);

  // Catmull-Rom interpolation for smooth C1 aerial arcs
  const u2 = u * u;
  const u3 = u2 * u;
  const interp = (p0: number, p1: number, p2: number, p3: number) =>
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3);

  outPos.set(
    interp(kPrev.x, k0.x, k1.x, kNext.x),
    interp(kPrev.y, k0.y, k1.y, kNext.y),
    interp(kPrev.z, k0.z, k1.z, kNext.z),
  );

  const smoothU = u * u * (3 - 2 * u);
  return THREE.MathUtils.lerp(k0.bank, k1.bank, smoothU);
}

function createWingMembraneGeometry(
  innerPts: [number, number][],
  depth = 0.08,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(innerPts[0][0], innerPts[0][1]);
  for (let i = 1; i < innerPts.length; i++) {
    shape.lineTo(innerPts[i][0], innerPts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth * 0.5, 0);
  return geo;
}

export function createDistantMountainDragonEvent(): DistantDragonEventController {
  const group = new THREE.Group();
  group.name = 'distant_mountain_dragon_event';
  group.visible = false;

  const silhouetteMat = new THREE.MeshBasicMaterial({
    color: _dayColor.clone(),
    fog: false,
    transparent: true,
    opacity: 0,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
  });

  // 1. Articulated Dragon Root (compact distant scale for genuine far-horizon silhouette)
  const dragonRoot = new THREE.Group();
  const SCALE = 1.05;
  dragonRoot.scale.setScalar(SCALE);
  group.add(dragonRoot);

  const bodyGroup = new THREE.Group();
  dragonRoot.add(bodyGroup);

  // Sculpted torpedo fuselage via LatheGeometry (aligned along Z forward)
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -1.95),
    new THREE.Vector2(0.18, -1.55),
    new THREE.Vector2(0.32, -0.95),
    new THREE.Vector2(0.46, -0.15),
    new THREE.Vector2(0.52, 0.55),
    new THREE.Vector2(0.42, 1.15),
    new THREE.Vector2(0.24, 1.55),
    new THREE.Vector2(0.01, 1.72),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 12);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(1.06, 0.78, 1.0);
  const torsoMesh = new THREE.Mesh(torsoGeo, silhouetteMat);
  bodyGroup.add(torsoMesh);

  // Jagged dorsal crest spines along the spine silhouette
  const spineShape = new THREE.Shape();
  spineShape.moveTo(-1.35, 0.0);
  spineShape.lineTo(-1.1, 0.22);
  spineShape.lineTo(-0.82, 0.06);
  spineShape.lineTo(-0.55, 0.28);
  spineShape.lineTo(-0.24, 0.08);
  spineShape.lineTo(0.06, 0.30);
  spineShape.lineTo(0.38, 0.08);
  spineShape.lineTo(0.72, 0.26);
  spineShape.lineTo(1.08, 0.04);
  spineShape.closePath();
  const spineGeo = new THREE.ExtrudeGeometry(spineShape, { depth: 0.06, bevelEnabled: false });
  spineGeo.rotateY(Math.PI / 2);
  spineGeo.translate(-0.03, 0.28, 0);
  const dorsalRidge = new THREE.Mesh(spineGeo, silhouetteMat);
  bodyGroup.add(dorsalRidge);

  // Neck + Sculpted Night Fury Head with iconic twin ear-plates & cheek fins
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.08, 1.48);
  bodyGroup.add(neckPivot);

  const neckGeo = new THREE.CylinderGeometry(0.22, 0.32, 0.95, 10);
  neckGeo.rotateX(Math.PI / 2);
  neckGeo.translate(0, 0.04, 0.42);
  neckPivot.add(new THREE.Mesh(neckGeo, silhouetteMat));

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.08, 0.95);
  neckPivot.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.46, 12, 10);
  skullGeo.scale(1.12, 0.56, 1.24);
  skullGeo.translate(0, 0, 0.24);
  headGroup.add(new THREE.Mesh(skullGeo, silhouetteMat));

  // Snout tip taper
  const snoutGeo = new THREE.SphereGeometry(0.28, 10, 8);
  snoutGeo.scale(1.15, 0.48, 0.95);
  snoutGeo.translate(0, -0.02, 0.68);
  headGroup.add(new THREE.Mesh(snoutGeo, silhouetteMat));

  // Iconic twin tall swept-back ear-horns + secondary cheek earlets
  const hornGeo = new THREE.ConeGeometry(0.11, 0.72, 7);
  hornGeo.translate(0, 0.34, 0);
  const leftHorn = new THREE.Mesh(hornGeo, silhouetteMat);
  leftHorn.position.set(0.22, 0.14, 0.06);
  leftHorn.rotation.set(-0.98, 0.18, -0.34);
  const rightHorn = new THREE.Mesh(hornGeo, silhouetteMat);
  rightHorn.position.set(-0.22, 0.14, 0.06);
  rightHorn.rotation.set(-0.98, -0.18, 0.34);
  headGroup.add(leftHorn, rightHorn);

  const earletGeo = new THREE.ConeGeometry(0.08, 0.42, 6);
  earletGeo.translate(0, 0.2, 0);
  const leftEarlet = new THREE.Mesh(earletGeo, silhouetteMat);
  leftEarlet.position.set(0.38, 0.02, 0.04);
  leftEarlet.rotation.set(-0.62, 0.12, -1.05);
  const rightEarlet = new THREE.Mesh(earletGeo, silhouetteMat);
  rightEarlet.position.set(-0.38, 0.02, 0.04);
  rightEarlet.rotation.set(-0.62, -0.12, 1.05);
  headGroup.add(leftEarlet, rightEarlet);

  // Sculpted Left & Right Bat Wings (Inner + Outer articulated segments with scalloped trailing edges)
  const buildWingSide = (sign: 1 | -1) => {
    const innerPivot = new THREE.Group();
    innerPivot.position.set(sign * 0.42, 0.18, 0.62);
    bodyGroup.add(innerPivot);

    // Inner wing profile in (x, z) before X-rotation: X = span outward, Y in Shape becomes -Z aft!
    const innerGeo = createWingMembraneGeometry([
      [0.0, 0.42],
      [sign * 1.15, 0.66],
      [sign * 2.45, 0.32],
      [sign * 2.38, -1.42],
      [sign * 1.65, -0.96],
      [sign * 0.92, -1.46],
      [sign * 0.25, -0.95],
      [0.0, -1.08],
    ]);
    innerPivot.add(new THREE.Mesh(innerGeo, silhouetteMat));

    // Leading-edge wing spar bone
    const sparGeo = new THREE.CylinderGeometry(0.06, 0.09, 2.5, 6);
    sparGeo.rotateZ((sign * Math.PI) / 2);
    sparGeo.translate(sign * 1.22, 0.04, 0.42);
    innerPivot.add(new THREE.Mesh(sparGeo, silhouetteMat));

    const outerPivot = new THREE.Group();
    outerPivot.position.set(sign * 2.4, 0.02, 0.3);
    innerPivot.add(outerPivot);

    const outerGeo = createWingMembraneGeometry([
      [0.0, 0.06],
      [sign * 1.55, 0.18],
      [sign * 3.05, -0.58],
      [sign * 2.45, -1.35],
      [sign * 1.88, -1.04],
      [sign * 1.28, -1.68],
      [sign * 0.68, -1.24],
      [sign * 0.12, -1.78],
      [-sign * 0.04, -1.45],
    ]);
    outerPivot.add(new THREE.Mesh(outerGeo, silhouetteMat));

    return { innerPivot, outerPivot };
  };

  const leftWing = buildWingSide(1);
  const rightWing = buildWingSide(-1);

  // Streamlined Tucked Hind Legs
  const hindLegGeo = new THREE.CapsuleGeometry(0.11, 0.72, 4, 6);
  hindLegGeo.rotateX(Math.PI * 0.44);
  const leftHindLeg = new THREE.Mesh(hindLegGeo, silhouetteMat);
  leftHindLeg.position.set(0.32, -0.14, -1.28);
  leftHindLeg.rotation.y = 0.18;
  const rightHindLeg = new THREE.Mesh(hindLegGeo, silhouetteMat);
  rightHindLeg.position.set(-0.32, -0.14, -1.28);
  rightHindLeg.rotation.y = -0.18;
  bodyGroup.add(leftHindLeg, rightHindLeg);

  // 3-Segment Articulated Tail + Iconic Twin Bat-Wing Tail Flukes
  const tailBasePivot = new THREE.Group();
  tailBasePivot.position.set(0, 0.02, -1.72);
  bodyGroup.add(tailBasePivot);

  const tailSeg1Geo = new THREE.CylinderGeometry(0.12, 0.20, 1.35, 8);
  tailSeg1Geo.rotateX(Math.PI / 2);
  tailSeg1Geo.translate(0, 0, -0.65);
  tailBasePivot.add(new THREE.Mesh(tailSeg1Geo, silhouetteMat));

  const tailMidPivot = new THREE.Group();
  tailMidPivot.position.set(0, 0, -1.28);
  tailBasePivot.add(tailMidPivot);

  const tailSeg2Geo = new THREE.CylinderGeometry(0.08, 0.12, 1.35, 8);
  tailSeg2Geo.rotateX(Math.PI / 2);
  tailSeg2Geo.translate(0, 0, -0.66);
  tailMidPivot.add(new THREE.Mesh(tailSeg2Geo, silhouetteMat));

  const tailTipPivot = new THREE.Group();
  tailTipPivot.position.set(0, 0, -1.32);
  tailMidPivot.add(tailTipPivot);

  const tailSeg3Geo = new THREE.CylinderGeometry(0.04, 0.08, 1.05, 8);
  tailSeg3Geo.rotateX(Math.PI / 2);
  tailSeg3Geo.translate(0, 0, -0.5);
  tailTipPivot.add(new THREE.Mesh(tailSeg3Geo, silhouetteMat));

  // Asymmetrical Night Fury tail fin silhouette (left fin + slightly scalloped right prosthetic fin)
  const tailFlukeGeo = createWingMembraneGeometry([
    [0.0, 0.12],
    [0.52, -0.05],
    [1.12, -0.52],
    [0.92, -0.98],
    [0.44, -0.78],
    [0.12, -1.04],
    [0.0, -0.92],
    [-0.14, -1.04],
    [-0.48, -0.82],
    [-0.96, -1.02],
    [-1.14, -0.48],
    [-0.50, -0.04],
  ]);
  tailFlukeGeo.translate(0, 0, -0.18);
  tailTipPivot.add(new THREE.Mesh(tailFlukeGeo, silhouetteMat));

  // Small pre-fluke vertical rudder fins (characteristic dorsal tail stabilizer)
  const smallRudderGeo = createWingMembraneGeometry([
    [0.0, 0.25],
    [0.34, 0.02],
    [0.36, -0.34],
    [0.0, -0.22],
    [-0.36, -0.34],
    [-0.34, 0.02],
  ]);
  smallRudderGeo.translate(0, 0, 0.35);
  tailMidPivot.add(new THREE.Mesh(smallRudderGeo, silhouetteMat));

  // 2. Human Rider Silhouette (matches Hiccup scale/proportions cleanly in silhouette)
  const riderGroup = new THREE.Group();
  riderGroup.scale.setScalar(SCALE * 1.15);
  group.add(riderGroup);

  const riderTorso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.16, 0.44, 4, 8),
    silhouetteMat,
  );
  riderTorso.position.set(0, 0.32, 0);
  riderGroup.add(riderTorso);

  // Subtle broad flight-suit shoulder pad silhouette
  const riderShoulders = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.16, 0.22),
    silhouetteMat,
  );
  riderShoulders.position.set(0, 0.52, 0);
  riderGroup.add(riderShoulders);

  const riderHead = new THREE.Group();
  riderHead.position.set(0, 0.72, 0.02);
  riderGroup.add(riderHead);

  riderHead.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), silhouetteMat));
  // Tousled hair silhouette tufts
  const hairSpikes = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 6), silhouetteMat);
  hairSpikes.position.set(0, 0.1, -0.05);
  hairSpikes.rotation.x = -0.45;
  riderHead.add(hairSpikes);

  const riderLeftArmPivot = new THREE.Group();
  riderLeftArmPivot.position.set(0.22, 0.54, 0);
  const armGeo = new THREE.CapsuleGeometry(0.065, 0.48, 4, 6);
  armGeo.translate(0, -0.24, 0);
  riderLeftArmPivot.add(new THREE.Mesh(armGeo, silhouetteMat));
  riderGroup.add(riderLeftArmPivot);

  const riderRightArmPivot = new THREE.Group();
  riderRightArmPivot.position.set(-0.22, 0.54, 0);
  riderRightArmPivot.add(new THREE.Mesh(armGeo, silhouetteMat));
  riderGroup.add(riderRightArmPivot);

  const riderLeftLegPivot = new THREE.Group();
  riderLeftLegPivot.position.set(0.11, 0.06, 0);
  const legGeo = new THREE.CapsuleGeometry(0.075, 0.56, 4, 6);
  legGeo.translate(0, -0.28, 0);
  riderLeftLegPivot.add(new THREE.Mesh(legGeo, silhouetteMat));
  riderGroup.add(riderLeftLegPivot);

  const riderRightLegPivot = new THREE.Group();
  riderRightLegPivot.position.set(-0.11, 0.06, 0);
  riderRightLegPivot.add(new THREE.Mesh(legGeo, silhouetteMat));
  riderGroup.add(riderRightLegPivot);

  let isActive = false;
  let eventClock = 0;
  let waitTimer = pickInitialWait();

  const reset = () => {
    isActive = false;
    eventClock = 0;
    waitTimer = pickInitialWait();
    group.visible = false;
  };

  const update = (
    dt: number,
    elapsed: number,
    isIndoors: boolean,
    nightMix: number,
  ) => {
    if (isIndoors) {
      group.visible = false;
      return;
    }

    const stepDt = Math.min(Math.max(dt, 0), 0.05);
    if (!isActive) {
      waitTimer -= stepDt;
      if (waitTimer > 0) {
        group.visible = false;
        return;
      }
      isActive = true;
      eventClock = 0;
    }

    eventClock += stepDt;
    if (eventClock >= ACTIVE_DURATION) {
      isActive = false;
      eventClock = 0;
      waitTimer = pickRepeatWait();
      group.visible = false;
      return;
    }

    const t = eventClock;
    group.visible = true;

    // Fade in gently from mountain flank (0..1.8s), hold crisp black silhouette, fade out behind western peaks (34.8..39.8s)
    const fadeIn = THREE.MathUtils.smoothstep(t, 0.0, 1.8);
    const fadeOut = 1 - THREE.MathUtils.smoothstep(t, 34.8, ACTIVE_DURATION);
    const baseShadowOpacity = THREE.MathUtils.lerp(0.88, 0.94, nightMix);
    silhouetteMat.opacity = baseShadowOpacity * fadeIn * fadeOut;

    _activeColor.copy(_dayColor).lerp(_duskColor, 0.35).lerp(_nightColor, nightMix);
    silhouetteMat.color.copy(_activeColor);

    // 1. Sample smooth 3D dragon trajectory & forward tangent (no Euler gimbal flips during dive)
    const bankAngle = sampleDragonPath(t, _pos);
    const eps = 0.06;
    sampleDragonPath(t - eps, _prevPos);
    sampleDragonPath(t + eps, _nextPos);
    _fwd.copy(_nextPos).sub(_prevPos);
    if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
    _fwd.normalize();

    // Smooth reference up vector to keep basis orthogonal even through steep -80 deg dive
    _upHint.set(0, 1, 0);
    if (Math.abs(_fwd.dot(_upHint)) > 0.92) {
      _upHint.set(0.35, 0.55, -0.75).normalize();
    }
    _left.crossVectors(_upHint, _fwd).normalize();
    _up.crossVectors(_fwd, _left).normalize();

    // Apply aerodynamic banking around flight axis
    const cosB = Math.cos(bankAngle);
    const sinB = Math.sin(bankAngle);
    _rotLeft.copy(_left).multiplyScalar(cosB).addScaledVector(_up, -sinB);
    _rotUp.copy(_left).multiplyScalar(sinB).addScaledVector(_up, cosB);

    _mat4.makeBasis(_rotLeft, _rotUp, _fwd);
    dragonRoot.position.copy(_pos);
    dragonRoot.quaternion.setFromRotationMatrix(_mat4);

    // 2. Wing & Tail Animation States
    // Dive factor ramps tightly during the vertical dive (11.7..14.15) then snaps wide open on catch flare (14.2..14.8)
    const diveTuckIn = THREE.MathUtils.smoothstep(t, 11.7, 12.6);
    const diveTuckOut = 1 - THREE.MathUtils.smoothstep(t, 14.05, 14.55);
    const diveTuck = diveTuckIn * diveTuckOut;

    const surpriseJolt =
      t >= DROP_START_T - 0.15 && t <= DROP_START_T + 1.15
        ? Math.sin(((t - (DROP_START_T - 0.15)) / 1.3) * Math.PI)
        : 0;

    // Alternating soaring flaps and glides
    const glideEnvelope = THREE.MathUtils.clamp(Math.sin(t * 0.72) * 1.4, -0.2, 1.0);
    const isClimbingHard = t >= 14.25 && t <= 18.2;
    const flapSpeed = isClimbingHard ? 21.0 : 12.8;
    const flapAmp = isClimbingHard ? 0.68 : THREE.MathUtils.lerp(0.24, 0.54, 0.5 + 0.5 * glideEnvelope);
    const flapWave = Math.sin(elapsed * flapSpeed);
    const outerLagWave = Math.sin(elapsed * flapSpeed - 0.58);

    // When tucked in high-speed dive: sweep inner & outer wings tightly backward (-Z) into delta silhouette!
    // For left wing (+X), positive rotation.y sweeps toward -Z; for right wing (-X), negative rotation.y sweeps toward -Z.
    const soarSweepInner = 0.14 - surpriseJolt * 0.20;
    const soarSweepOuter = 0.14;
    const diveSweepInner = 0.94;
    const diveSweepOuter = 0.78;

    const innerSweep = THREE.MathUtils.lerp(soarSweepInner, diveSweepInner, diveTuck);
    const outerSweep = THREE.MathUtils.lerp(soarSweepOuter, diveSweepOuter, diveTuck);

    const innerFlapZ =
      THREE.MathUtils.lerp(flapWave * flapAmp + 0.08, -0.24, diveTuck) + surpriseJolt * 0.25;
    const outerFlapZ = THREE.MathUtils.lerp(outerLagWave * flapAmp * 0.65 - 0.06, -0.34, diveTuck);

    leftWing.innerPivot.rotation.set(0.08 * (1 - diveTuck), innerSweep, innerFlapZ);
    rightWing.innerPivot.rotation.set(0.08 * (1 - diveTuck), -innerSweep, -innerFlapZ);
    leftWing.outerPivot.rotation.set(0, outerSweep, outerFlapZ);
    rightWing.outerPivot.rotation.set(0, -outerSweep, -outerFlapZ);

    // Tail undulates smoothly with flight and tightens in dive
    const tailWag = Math.sin(elapsed * 4.8) * 0.06 * (1 - diveTuck * 0.7);
    const tailPitch = Math.cos(elapsed * flapSpeed) * 0.06 * (1 - diveTuck);
    tailBasePivot.rotation.set(tailPitch + surpriseJolt * 0.22, tailWag, 0);
    tailMidPivot.rotation.set(tailPitch * 0.8, tailWag * 1.2, 0);
    tailTipPivot.rotation.set(tailPitch * 0.6, tailWag * 1.4, 0);
    neckPivot.rotation.set(-diveTuck * 0.14 + surpriseJolt * 0.18, tailWag * 0.6, 0);

    // Body heave slightly on each flap
    bodyGroup.position.y = -flapWave * 0.08 * (1 - diveTuck);

    // 3. Human Rider Kinematics: Seated -> Slips & Freefalls -> Caught Mid-Air & Climbs Back Onto Shoulders
    // Precompute exact world-space saddle & chest positions in dragon space
    dragonRoot.updateMatrixWorld(true);
    _saddleLocal.set(0, 0.36, 0.85);
    _saddleWorld.copy(_saddleLocal).applyMatrix4(dragonRoot.matrixWorld);
    _bellyLocal.set(0, -0.42, 0.52);
    _bellyWorld.copy(_bellyLocal).applyMatrix4(dragonRoot.matrixWorld);

    if (t < DROP_START_T) {
      // Riding hunched forward behind dragon's neck
      riderGroup.position.copy(_saddleWorld);
      riderGroup.quaternion.copy(dragonRoot.quaternion);
      riderGroup.rotateX(0.45);
      riderLeftArmPivot.rotation.set(-0.95, 0, -0.22);
      riderRightArmPivot.rotation.set(-0.95, 0, 0.22);
      riderLeftLegPivot.rotation.set(-0.45, 0, -0.58);
      riderRightLegPivot.rotation.set(-0.45, 0, 0.58);
    } else if (t < CATCH_T) {
      // Freefalling from drop point (16, 106, -332) down to catch point (8, 61.5, -328)
      const fallDur = CATCH_T - DROP_START_T;
      const u = THREE.MathUtils.clamp((t - DROP_START_T) / fallDur, 0, 1);

      sampleDragonPath(DROP_START_T, _prevPos);
      const startX = _prevPos.x;
      const startY = _prevPos.y + 0.36 * SCALE;
      const startZ = _prevPos.z;

      const catchX = 8.0;
      const catchY = 61.5;
      const catchZ = -328.0;

      // Realistic accelerating downward gravity curve (y drops slowly at first then fast!)
      const gravityEase = u * u * 0.72 + u * 0.28;
      _riderPos.set(
        THREE.MathUtils.lerp(startX, catchX, u) + Math.sin(u * Math.PI) * 1.4,
        THREE.MathUtils.lerp(startY, catchY, gravityEase),
        THREE.MathUtils.lerp(startZ, catchZ, u),
      );
      // Blend smoothly into dragon's belly/claws in final moment of interception
      const interceptBlend = THREE.MathUtils.smoothstep(u, 0.88, 1.0);
      _riderPos.lerp(_bellyWorld, interceptBlend);

      riderGroup.position.copy(_riderPos);
      // Tumble helplessly in the air while flailing arms and legs
      riderGroup.rotation.set(
        0.5 + u * Math.PI * 3.1,
        u * Math.PI * 2.2,
        Math.sin(elapsed * 5.2) * 0.45,
      );
      const flailA = Math.sin(elapsed * 18.0);
      const flailB = Math.cos(elapsed * 15.5);
      riderLeftArmPivot.rotation.set(-2.3 + flailA * 0.65, 0, -0.55 - flailB * 0.3);
      riderRightArmPivot.rotation.set(-2.3 - flailA * 0.65, 0, 0.55 + flailB * 0.3);
      riderLeftLegPivot.rotation.set(flailB * 0.7, 0, -0.22);
      riderRightLegPivot.rotation.set(-flailB * 0.7, 0, 0.22);
    } else if (t < SETTLE_T) {
      // Caught beneath dragon / climbing right back onto saddle as dragon pulls out of dive!
      const s = THREE.MathUtils.smoothstep(t, CATCH_T, SETTLE_T);
      riderGroup.position.lerpVectors(_bellyWorld, _saddleWorld, s);
      riderGroup.quaternion.copy(dragonRoot.quaternion);
      riderGroup.rotateX(THREE.MathUtils.lerp(0.85, 0.45, s));
      riderLeftArmPivot.rotation.set(THREE.MathUtils.lerp(-1.55, -0.95, s), 0, -0.24);
      riderRightArmPivot.rotation.set(THREE.MathUtils.lerp(-1.55, -0.95, s), 0, 0.24);
      riderLeftLegPivot.rotation.set(THREE.MathUtils.lerp(0.15, -0.45, s), 0, -0.55);
      riderRightLegPivot.rotation.set(THREE.MathUtils.lerp(0.15, -0.45, s), 0, 0.55);
    } else {
      // Safely back on dragon's shoulders for the mountain orbit and disappearance
      riderGroup.position.copy(_saddleWorld);
      riderGroup.quaternion.copy(dragonRoot.quaternion);
      riderGroup.rotateX(0.45 + Math.sin(elapsed * 3.0) * 0.04);
      riderLeftArmPivot.rotation.set(-0.95, 0, -0.22);
      riderRightArmPivot.rotation.set(-0.95, 0, 0.22);
      riderLeftLegPivot.rotation.set(-0.45, 0, -0.58);
      riderRightLegPivot.rotation.set(-0.45, 0, 0.58);
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    silhouetteMat.dispose();
  };

  return {
    group,
    reset,
    update,
    dispose,
  };
}

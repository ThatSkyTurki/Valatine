import * as THREE from 'three';
import { createBoxCollider, createCylinderCollider, type WorldCollider } from './collision';

function createStoneGardenWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm mortar base
    ctx.fillStyle = '#736d65';
    ctx.fillRect(0, 0, 256, 128);

    const rows = 4;
    const rowH = 128 / rows;
    const tones = ['#949aa0', '#878d93', '#a39d93', '#7f868d', '#9b958b', '#8d9298'];
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -22;
      let idx = r * 7;
      while (x < 256) {
        const w = 32 + ((idx * 17) % 24);
        const h = rowH - 5;
        const y = r * rowH + 2.5;
        ctx.fillStyle = tones[idx % tones.length];
        ctx.beginPath();
        ctx.roundRect(x + 2, y, w - 4, h, 5);
        ctx.fill();

        // Subtle sunlit top bevel & shadowy bottom bevel
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x + 4, y + 1.5, Math.max(4, w - 8), 3);
        ctx.fillStyle = 'rgba(28,32,38,0.18)';
        ctx.fillRect(x + 4, y + h - 4, Math.max(4, w - 8), 3);

        // Subtle moss tint near bottom course
        if (r === rows - 1 && idx % 3 !== 0) {
          ctx.fillStyle = 'rgba(84, 122, 72, 0.28)';
          ctx.fillRect(x + 3, y + h - 9, Math.max(4, w - 6), 8);
        }

        x += w;
        idx++;
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCobbleBoxGeo(w: number, h: number, d: number, tileScale = 0.55): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (ny > 0.5) {
      uv.setXY(i, u * w * tileScale, v * d * tileScale);
    } else if (nx > 0.5) {
      uv.setXY(i, u * d * tileScale, v * h * tileScale);
    } else {
      uv.setXY(i, u * w * tileScale, v * h * tileScale);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export interface HouseGardenSharedAssets {
  stoneWallMat: THREE.MeshStandardMaterial;
  copingMat: THREE.MeshStandardMaterial;
  paverMat: THREE.MeshStandardMaterial;
  lawnMat: THREE.MeshStandardMaterial;
  soilMat: THREE.MeshStandardMaterial;
  gardenWoodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  terracottaMat: THREE.MeshStandardMaterial;
  ceramicMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  lanternGlowMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  flowerMats: THREE.MeshStandardMaterial[];
  detachedPrototype: THREE.Group;
  mushroomGardenPrototypes: THREE.Group[];
}

function buildFlowerPlanter(
  w: number,
  h: number,
  d: number,
  assets: HouseGardenSharedAssets,
  flowerMatA: THREE.MeshStandardMaterial,
  flowerMatB: THREE.MeshStandardMaterial,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(createCobbleBoxGeo(w, h, d, 0.7), assets.stoneWallMat);
  box.position.y = h * 0.5;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const rim = new THREE.Mesh(createCobbleBoxGeo(w + 0.08, 0.06, d + 0.08, 0.6), assets.copingMat);
  rim.position.y = h + 0.02;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.05, d - 0.14), assets.soilMat);
  soil.position.y = h + 0.01;
  g.add(soil);

  const bushGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const blossomGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const cols = Math.max(2, Math.round(w / 0.28));
  for (let i = 0; i < cols; i++) {
    const lx = -w * 0.34 + (cols === 1 ? 0 : (i / (cols - 1)) * (w * 0.68));
    const bush = new THREE.Mesh(bushGeo, assets.foliageMat);
    const sc = 0.85 + ((i + seed) % 3) * 0.15;
    bush.position.set(lx, h + 0.11, ((i + seed) % 2 === 0 ? 1 : -1) * d * 0.14);
    bush.scale.set(sc, sc * 0.78, sc);
    bush.castShadow = true;
    g.add(bush);

    for (let b = 0; b < 2; b++) {
      const fl = new THREE.Mesh(blossomGeo, (i + b + seed) % 2 === 0 ? flowerMatA : flowerMatB);
      fl.position.set(
        lx + (b === 0 ? -0.06 : 0.07),
        h + 0.18 + (b % 2) * 0.04,
        bush.position.z + (b === 0 ? 0.05 : -0.04),
      );
      g.add(fl);
    }
  }
  return g;
}

function buildGardenPatioSet(assets: HouseGardenSharedAssets, flowerMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();

  // Round garden table
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.40, 0.06, 12), assets.gardenWoodMat);
  tableTop.position.y = 0.66;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  g.add(tableTop);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.62, 8), assets.darkWoodMat);
  pedestal.position.y = 0.33;
  pedestal.castShadow = true;
  g.add(pedestal);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 8), assets.darkWoodMat);
  foot.position.y = 0.03;
  g.add(foot);

  // Tabletop tea pot + flower cup
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 7), assets.ceramicMat);
  pot.position.set(-0.10, 0.75, 0.05);
  pot.scale.set(1, 0.85, 1);
  g.add(pot);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.07, 8), assets.ceramicMat);
  mug.position.set(0.11, 0.725, 0.12);
  g.add(mug);

  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.058, 0.11, 8), assets.terracottaMat);
  vase.position.set(0.06, 0.745, -0.10);
  g.add(vase);

  const vaseFlower = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), flowerMat);
  vaseFlower.position.set(0.06, 0.83, -0.10);
  g.add(vaseFlower);

  // Two garden stools facing the table
  [-0.64, 0.64].forEach((oz) => {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.05, 10), assets.gardenWoodMat);
    seat.position.set(0, 0.42, oz);
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);
    for (let l = 0; l < 4; l++) {
      const a = (l * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.40, 0.045), assets.darkWoodMat);
      leg.position.set(Math.cos(a) * 0.12, 0.20, oz + Math.sin(a) * 0.12);
      leg.castShadow = true;
      g.add(leg);
    }
  });

  return g;
}

function buildGardenWheelbarrow(assets: HouseGardenSharedAssets, flowerMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.62), assets.gardenWoodMat);
  tray.position.set(0, 0.34, 0);
  tray.rotation.x = 0.08;
  tray.castShadow = true;
  g.add(tray);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.54), assets.soilMat);
  soil.position.set(0, 0.44, 0);
  soil.rotation.x = 0.08;
  g.add(soil);

  const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), assets.foliageMat);
  bush.position.set(0, 0.52, -0.05);
  bush.scale.set(1.1, 0.75, 1.3);
  g.add(bush);

  const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), flowerMat);
  bloom.position.set(0.06, 0.58, 0.06);
  g.add(bloom);

  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10), assets.ironMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(0, 0.15, 0.36);
  wheel.castShadow = true;
  g.add(wheel);

  [-0.14, 0.14].forEach((ox) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.52), assets.darkWoodMat);
    handle.position.set(ox, 0.28, -0.36);
    handle.rotation.x = -0.18;
    g.add(handle);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.04), assets.darkWoodMat);
    leg.position.set(ox, 0.12, -0.22);
    g.add(leg);
  });

  return g;
}

function buildPottedShrub(scale: number, assets: HouseGardenSharedAssets, flowerMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.13 * scale, 0.28 * scale, 9), assets.terracottaMat);
  pot.position.y = 0.14 * scale;
  pot.castShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * scale, 0.19 * scale, 0.05 * scale, 9), assets.terracottaMat);
  rim.position.y = 0.27 * scale;
  g.add(rim);

  const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 * scale, 0), assets.foliageMat);
  shrub.position.y = 0.40 * scale;
  shrub.castShadow = true;
  g.add(shrub);

  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05 * scale, 5, 5), flowerMat);
    fl.position.set(Math.cos(a) * 0.11 * scale, (0.43 + (i % 2) * 0.06) * scale, Math.sin(a) * 0.11 * scale);
    g.add(fl);
  }
  return g;
}

function buildGardenGatePillar(withLantern: boolean, assets: HouseGardenSharedAssets): THREE.Group {
  const g = new THREE.Group();
  const pillar = new THREE.Mesh(createCobbleBoxGeo(0.44, 1.38, 0.44, 0.65), assets.stoneWallMat);
  pillar.position.y = 0.63;
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  g.add(pillar);

  const cap = new THREE.Mesh(createCobbleBoxGeo(0.52, 0.10, 0.52, 0.6), assets.copingMat);
  cap.position.y = 1.35;
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(cap);

  if (withLantern) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.05, 0.20), assets.ironMat);
    base.position.y = 1.42;
    g.add(base);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.15), assets.lanternGlowMat);
    glass.position.y = 1.53;
    glass.name = 'garden_gate_lantern';
    g.add(glass);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.10, 4), assets.ironMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.67;
    g.add(roof);
  } else {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 7), assets.copingMat);
    finial.position.y = 1.48;
    g.add(finial);
  }
  return g;
}

function buildStoneWallSegment(length: number, height: number, thickness: number, assets: HouseGardenSharedAssets): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(createCobbleBoxGeo(length, height, thickness, 0.62), assets.stoneWallMat);
  body.position.y = height * 0.5 - 0.10;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const cap = new THREE.Mesh(createCobbleBoxGeo(length + 0.04, 0.08, thickness + 0.08, 0.55), assets.copingMat);
  cap.position.y = height - 0.06;
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(cap);

  return g;
}

function buildGardenTrellisBench(assets: HouseGardenSharedAssets, flowerMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 0.42), assets.gardenWoodMat);
  seat.position.set(0, 0.44, 0);
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.34, 0.06), assets.gardenWoodMat);
  back.position.set(0, 0.74, -0.18);
  back.castShadow = true;
  g.add(back);

  [-0.56, 0.56].forEach((lx) => {
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.07), assets.darkWoodMat);
    legF.position.set(lx, 0.22, 0.15);
    g.add(legF);
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.90, 0.07), assets.darkWoodMat);
    legB.position.set(lx, 0.45, -0.18);
    g.add(legB);
  });

  // Simple timber pergola trellis arch frame behind bench with climbing foliage
  [-0.72, 0.72].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.08), assets.darkWoodMat);
    post.position.set(px, 0.74, -0.25);
    post.castShadow = true;
    g.add(post);
  });
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 0.14), assets.darkWoodMat);
  topBeam.position.set(0, 1.46, -0.25);
  topBeam.castShadow = true;
  g.add(topBeam);

  [-0.55, 0, 0.55].forEach((vx, idx) => {
    const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), assets.foliageMat);
    vine.position.set(vx, 1.48, -0.24);
    vine.scale.set(1.25, 0.65, 0.8);
    g.add(vine);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), flowerMat);
    fl.position.set(vx + (idx % 2 === 0 ? 0.08 : -0.07), 1.50, -0.18);
    g.add(fl);
  });

  return g;
}

export function createHouseGardenAssets(): HouseGardenSharedAssets {
  const stoneTex = createStoneGardenWallTexture();
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xe6e8ec,
    roughness: 0.9,
    metalness: 0.03,
  });
  const copingMat = new THREE.MeshStandardMaterial({
    color: 0xb7bcc4,
    roughness: 0.84,
    metalness: 0.04,
  });
  const paverMat = new THREE.MeshStandardMaterial({
    color: 0x9aa1a9,
    roughness: 0.86,
    metalness: 0.02,
  });
  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x5c9b49,
    roughness: 0.92,
    metalness: 0.0,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x4b3626,
    roughness: 0.96,
  });
  const gardenWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9e6a41,
    roughness: 0.8,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a22,
    roughness: 0.85,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb95c3b,
    roughness: 0.82,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf6f3eb,
    roughness: 0.42,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c3036,
    roughness: 0.62,
    metalness: 0.35,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x458338,
    roughness: 0.88,
  });
  const flowerMats = [
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.65 }),
    new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.65 }),
  ];

  const assets: HouseGardenSharedAssets = {
    stoneWallMat,
    copingMat,
    paverMat,
    lawnMat,
    soilMat,
    gardenWoodMat,
    darkWoodMat,
    terracottaMat,
    ceramicMat,
    ironMat,
    lanternGlowMat,
    foliageMat,
    flowerMats,
    detachedPrototype: new THREE.Group(),
    mushroomGardenPrototypes: [],
  };

  // 1) Detached Two-Story House Stone Garden Inner Prop Prototype (placed inside per-plot expanded garden walls)
  const dg = assets.detachedPrototype;

  // Stepping Flagstones from gate opening to left garden patio
  [
    [-0.35, 2.02],
    [-1.15, 1.52],
    [-1.95, 1.15],
    [-2.75, 0.85],
    [-3.18, 0.45],
  ].forEach(([sx, sz], i) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.05, 7), paverMat);
    stone.position.set(sx, 0.075, sz);
    stone.rotation.y = i * 0.7;
    stone.scale.set(1.15, 1, 0.88);
    stone.receiveShadow = true;
    dg.add(stone);
  });

  // Garden Patio Table & Chairs in Left Side Yard (lx = -3.48, lz = +0.20)
  const patio = buildGardenPatioSet(assets, flowerMats[0]);
  patio.position.set(-3.48, 0.04, 0.20);
  dg.add(patio);

  // Raised Stone Flowerbeds & Wheelbarrow
  const leftPlanter = buildFlowerPlanter(0.92, 0.34, 0.64, assets, flowerMats[0], flowerMats[1], 1);
  leftPlanter.position.set(-3.52, 0.04, 2.18);
  dg.add(leftPlanter);

  const wheelbarrow = buildGardenWheelbarrow(assets, flowerMats[3]);
  wheelbarrow.position.set(-3.48, 0.04, -1.55);
  wheelbarrow.rotation.y = 0.52;
  dg.add(wheelbarrow);

  const rightPlanter = buildFlowerPlanter(0.92, 0.34, 0.64, assets, flowerMats[2], flowerMats[4], 2);
  rightPlanter.position.set(3.54, 0.04, 2.18);
  dg.add(rightPlanter);

  const rightBackPlanter = buildFlowerPlanter(0.86, 0.34, 0.62, assets, flowerMats[1], flowerMats[3], 3);
  rightBackPlanter.position.set(3.54, 0.04, -2.25);
  dg.add(rightBackPlanter);

  // Terracotta Potted Shrubs flanking inside the garden gate & side patio
  [
    [-0.95, 2.48, 0.92, 0],
    [1.72, 2.48, 0.92, 2],
    [3.56, 0.82, 1.0, 1],
  ].forEach(([px, pz, sc, fIdx]) => {
    const pot = buildPottedShrub(sc, assets, flowerMats[fIdx % flowerMats.length]);
    pot.position.set(px, 0.04, pz);
    dg.add(pot);
  });

  // Backyard Trellis Garden Bench & Harvest Crates/Pots
  const trellisBench = buildGardenTrellisBench(assets, flowerMats[0]);
  trellisBench.position.set(-1.72, 0.04, -2.74);
  dg.add(trellisBench);

  const backCrate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.46), assets.gardenWoodMat);
  backCrate.position.set(1.88, 0.23, -2.76);
  backCrate.castShadow = true;
  dg.add(backCrate);

  const backPotA = buildPottedShrub(0.88, assets, flowerMats[1]);
  backPotA.position.set(1.22, 0.04, -2.78);
  dg.add(backPotA);

  const backPotB = buildPottedShrub(0.80, assets, flowerMats[4]);
  backPotB.position.set(2.55, 0.04, -2.78);
  dg.add(backPotB);

  // 2) Mushroom House Curved Garden Prop Clusters (3 color variations cloned cleanly)
  for (let v = 0; v < 3; v++) {
    const mg = new THREE.Group();
    const fA = flowerMats[v % flowerMats.length];
    const fB = flowerMats[(v + 2) % flowerMats.length];

    const mPlanterL = buildFlowerPlanter(0.95, 0.32, 0.56, assets, fA, fB, v + 1);
    mPlanterL.position.set(-2.22, 0, 0.25);
    mPlanterL.rotation.y = Math.PI * 0.48;
    mg.add(mPlanterL);

    const mPatio = buildGardenPatioSet(assets, fB);
    mPatio.position.set(2.15, 0, -0.30);
    mPatio.scale.setScalar(0.86);
    mg.add(mPatio);

    const mRearPlanter = buildFlowerPlanter(1.10, 0.32, 0.58, assets, fB, fA, v + 4);
    mRearPlanter.position.set(-0.85, 0, -2.18);
    mRearPlanter.rotation.y = 0.28;
    mg.add(mRearPlanter);

    const mWheel = buildGardenWheelbarrow(assets, fA);
    mWheel.position.set(1.12, 0, -2.15);
    mWheel.rotation.y = -0.45;
    mWheel.scale.setScalar(0.88);
    mg.add(mWheel);

    assets.mushroomGardenPrototypes.push(mg);
  }

  return assets;
}

export interface HouseGardenPlotBounds {
  leftSpan?: number;
  rightSpan?: number;
  frontZ?: number;
  backZ?: number;
}

export function placeDetachedHouseGarden(
  parent: THREE.Group,
  colliders: WorldCollider[],
  assets: HouseGardenSharedAssets,
  idx: number,
  hx: number,
  hz: number,
  rotY: number,
  groundY: number,
  plot?: HouseGardenPlotBounds,
): void {
  const minX = -(plot?.leftSpan ?? 4.32);
  const maxX = plot?.rightSpan ?? 4.32;
  const minZ = plot?.backZ ?? -3.40;
  const maxZ = plot?.frontZ ?? 2.88;
  const plotW = maxX - minX;
  const plotD = maxZ - minZ;
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;

  const garden = assets.detachedPrototype.clone();
  garden.position.set(hx, groundY, hz);
  garden.rotation.y = rotY;
  parent.add(garden);

  // Full manicured lawn covering the whole residential green plot inside the stone garden walls
  const fullLawn = new THREE.Mesh(new THREE.BoxGeometry(plotW - 0.14, 0.055, plotD - 0.14), assets.lawnMat);
  fullLawn.position.set(midX, 0.022, midZ);
  fullLawn.receiveShadow = true;
  garden.add(fullLawn);

  // Taller perimeter stone garden walls ("Taş Duvar") filling green neighborhood plots up to sidewalks
  const wallH = 1.15;
  const wallT = 0.28;
  const gateL = -0.52;
  const gateR = 1.28;

  const leftWall = buildStoneWallSegment(plotD, wallH, wallT, assets);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(minX, 0, midZ);
  garden.add(leftWall);

  const rightWall = buildStoneWallSegment(plotD, wallH, wallT, assets);
  rightWall.rotation.y = Math.PI / 2;
  rightWall.position.set(maxX, 0, midZ);
  garden.add(rightWall);

  const backWall = buildStoneWallSegment(plotW, wallH, wallT, assets);
  backWall.position.set(midX, 0, minZ);
  garden.add(backWall);

  const frontLeftLen = Math.max(0.4, gateL - minX);
  const frontLeftWall = buildStoneWallSegment(frontLeftLen, wallH, wallT, assets);
  frontLeftWall.position.set((minX + gateL) * 0.5, 0, maxZ);
  garden.add(frontLeftWall);

  const frontRightLen = Math.max(0.4, maxX - gateR);
  const frontRightWall = buildStoneWallSegment(frontRightLen, wallH, wallT, assets);
  frontRightWall.position.set((gateR + maxX) * 0.5, 0, maxZ);
  garden.add(frontRightWall);

  // Corner & Gate Pillars
  [
    [minX, minZ, false],
    [maxX, minZ, false],
    [minX, maxZ, false],
    [maxX, maxZ, false],
    [gateL, maxZ, true],
    [gateR, maxZ, true],
  ].forEach(([px, pz, isGate]) => {
    const pillar = buildGardenGatePillar(Boolean(isGate), assets);
    pillar.position.set(px as number, 0, pz as number);
    garden.add(pillar);
  });

  // Extra lush garden shrubs, flowerbeds & backyard furniture in expanded plot space
  if (plotD > 8.5) {
    const rearPlanter = buildFlowerPlanter(
      Math.min(2.2, plotW * 0.24),
      0.34,
      0.66,
      assets,
      assets.flowerMats[(idx + 1) % assets.flowerMats.length],
      assets.flowerMats[(idx + 3) % assets.flowerMats.length],
      idx + 5,
    );
    rearPlanter.position.set(midX, 0.04, minZ + 0.92);
    garden.add(rearPlanter);

    const rearPatio = buildGardenPatioSet(assets, assets.flowerMats[(idx + 2) % assets.flowerMats.length]);
    rearPatio.position.set(minX + Math.min(2.1, plotW * 0.22), 0.04, minZ + 2.25);
    garden.add(rearPatio);

    const rearWheel = buildGardenWheelbarrow(assets, assets.flowerMats[idx % assets.flowerMats.length]);
    rearWheel.position.set(maxX - Math.min(1.85, plotW * 0.2), 0.04, minZ + 1.85);
    rearWheel.rotation.y = -0.65;
    garden.add(rearWheel);
  }
  if (minX < -5.2) {
    const sidePot = buildPottedShrub(1.06, assets, assets.flowerMats[idx % assets.flowerMats.length]);
    sidePot.position.set(minX + 0.95, 0.04, midZ);
    garden.add(sidePot);
  }
  if (maxX > 5.2) {
    const sidePlanterR = buildFlowerPlanter(
      0.72,
      0.34,
      1.35,
      assets,
      assets.flowerMats[(idx + 2) % assets.flowerMats.length],
      assets.flowerMats[(idx + 4) % assets.flowerMats.length],
      idx + 2,
    );
    sidePlanterR.position.set(maxX - 0.85, 0.04, midZ - 0.4);
    garden.add(sidePlanterR);
  }

  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toWorld = (lx: number, lz: number) => ({
    x: hx + lx * cosR + lz * sinR,
    z: hz - lx * sinR + lz * cosR,
  });

  const wallMaxY = groundY + 1.24;
  const addWallCol = (id: string, lx: number, lz: number, halfW: number, halfD: number) => {
    const p = toWorld(lx, lz);
    colliders.push(
      createBoxCollider({
        id,
        cx: p.x,
        cz: p.z,
        halfW,
        halfD,
        minY: groundY,
        maxY: wallMaxY,
        rotY,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  };

  addWallCol(`meadow_house_${idx}_gwall_l`, minX, midZ, 0.16, plotD * 0.5 + 0.06);
  addWallCol(`meadow_house_${idx}_gwall_r`, maxX, midZ, 0.16, plotD * 0.5 + 0.06);
  addWallCol(`meadow_house_${idx}_gwall_b`, midX, minZ, plotW * 0.5 + 0.06, 0.16);
  addWallCol(`meadow_house_${idx}_gwall_fl`, (minX + gateL) * 0.5, maxZ, frontLeftLen * 0.5 + 0.06, 0.18);
  addWallCol(`meadow_house_${idx}_gwall_fr`, (gateR + maxX) * 0.5, maxZ, frontRightLen * 0.5 + 0.06, 0.18);

  // Garden furniture & planters colliders (non-camera-blocking)
  const patioPos = toWorld(-3.48, 0.20);
  colliders.push(
    createBoxCollider({
      id: `meadow_house_${idx}_gpatio`,
      cx: patioPos.x,
      cz: patioPos.z,
      halfW: 0.50,
      halfD: 0.84,
      minY: groundY,
      maxY: groundY + 0.86,
      rotY,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  const gPropBoxes: [number, number, number, number, string][] = [
    [-3.52, 2.18, 0.48, 0.34, 'planter_l'],
    [3.54, 2.18, 0.48, 0.34, 'planter_r'],
    [-1.72, -2.74, 0.72, 0.30, 'trellis_bench'],
    [1.88, -2.76, 0.46, 0.30, 'crate_b'],
    [-3.48, -1.55, 0.34, 0.44, 'wheelbarrow'],
  ];
  if (plotD > 8.5) {
    gPropBoxes.push(
      [midX, minZ + 0.92, Math.min(1.12, plotW * 0.12), 0.36, 'rear_planter'],
      [minX + Math.min(2.1, plotW * 0.22), minZ + 2.25, 0.48, 0.82, 'rear_patio'],
      [maxX - Math.min(1.85, plotW * 0.2), minZ + 1.85, 0.34, 0.44, 'rear_wheel'],
    );
  }
  gPropBoxes.forEach(([lx, lz, hw, hd, tag]) => {
    const p = toWorld(lx, lz);
    colliders.push(
      createBoxCollider({
        id: `meadow_house_${idx}_gprop_${tag}`,
        cx: p.x,
        cz: p.z,
        halfW: hw,
        halfD: hd,
        minY: groundY,
        maxY: groundY + 0.90,
        rotY,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });
}

export function placeSummitHouseGarden(
  parent: THREE.Group,
  colliders: WorldCollider[],
  assets: HouseGardenSharedAssets,
  summitPos: { x: number; y: number; z: number },
  sampleGroundY: (x: number, z: number) => number,
): void {
  const sx = summitPos.x;
  const sz = summitPos.z;
  const gardenGroup = new THREE.Group();
  parent.add(gardenGroup);

  const addSegmentedWall = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    segments: number,
    idPrefix: string,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const totalLen = Math.hypot(dx, dz);
    const segLen = totalLen / segments;
    const wallYaw = -Math.atan2(dz, dx);

    for (let s = 0; s < segments; s++) {
      const t = (s + 0.5) / segments;
      const cx = sx + x1 + dx * t;
      const cz = sz + z1 + dz * t;
      const gy = sampleGroundY(cx, cz);

      const seg = buildStoneWallSegment(segLen + 0.14, 1.18, 0.32, assets);
      seg.position.set(cx, gy, cz);
      seg.rotation.y = wallYaw;
      gardenGroup.add(seg);

      colliders.push(
        createBoxCollider({
          id: `${idPrefix}_${s}`,
          cx,
          cz,
          halfW: segLen * 0.5 + 0.06,
          halfD: 0.18,
          minY: gy - 0.3,
          maxY: gy + 1.24,
          rotY: wallYaw,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
    }
  };

  // Large rustic dry-stone courtyard enclosure around Old Mike's cottage, water well, boat & apple orchard
  // Local bounds: x: -12.6 .. +13.4, z: -5.6 .. +10.2, open wide front gate at x: -2.4 .. +1.8, z: +10.2
  addSegmentedWall(-12.6, -5.6, 13.4, -5.6, 6, 'summit_gwall_back');
  addSegmentedWall(-12.6, -5.6, -12.6, 10.2, 4, 'summit_gwall_left');
  addSegmentedWall(13.4, -5.6, 13.4, 10.2, 4, 'summit_gwall_right');
  addSegmentedWall(-12.6, 10.2, -2.4, 10.2, 3, 'summit_gwall_front_l');
  addSegmentedWall(1.8, 10.2, 13.4, 10.2, 3, 'summit_gwall_front_r');

  // Gate & Corner Stone Pillars
  [
    [-12.6, -5.6, false],
    [13.4, -5.6, false],
    [-12.6, 10.2, false],
    [13.4, 10.2, false],
    [-2.4, 10.2, true],
    [1.8, 10.2, true],
  ].forEach(([lx, lz, isGate]) => {
    const wx = sx + (lx as number);
    const wz = sz + (lz as number);
    const gy = sampleGroundY(wx, wz);
    const pillar = buildGardenGatePillar(Boolean(isGate), assets);
    pillar.position.set(wx, gy, wz);
    gardenGroup.add(pillar);
  });

  // Stone flowerbeds framing the front courtyard gate & cottage backyard garden props
  [
    { lx: -4.2, lz: 9.4, rot: 0, flA: 0, flB: 1, tag: 'gate_fl' },
    { lx: 3.6, lz: 9.4, rot: 0, flA: 2, flB: 3, tag: 'gate_fr' },
    { lx: -5.4, lz: -4.5, rot: 0, flA: 1, flB: 4, tag: 'back_fl' },
  ].forEach((p, idx) => {
    const wx = sx + p.lx;
    const wz = sz + p.lz;
    const gy = sampleGroundY(wx, wz);
    const planter = buildFlowerPlanter(
      1.35,
      0.38,
      0.72,
      assets,
      assets.flowerMats[p.flA],
      assets.flowerMats[p.flB],
      idx + 2,
    );
    planter.position.set(wx, gy, wz);
    planter.rotation.y = p.rot;
    gardenGroup.add(planter);

    colliders.push(
      createBoxCollider({
        id: `summit_gprop_${p.tag}`,
        cx: wx,
        cz: wz,
        halfW: 0.72,
        halfD: 0.38,
        minY: gy,
        maxY: gy + 0.75,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  });

  // Summit garden patio table + stools (clear of Old Mike path & boat)
  const patioWx = sx + 4.8;
  const patioWz = sz - 3.6;
  const patioGy = sampleGroundY(patioWx, patioWz);
  const patio = buildGardenPatioSet(assets, assets.flowerMats[1]);
  patio.position.set(patioWx, patioGy, patioWz);
  patio.rotation.y = Math.PI * 0.5;
  gardenGroup.add(patio);
  colliders.push(
    createBoxCollider({
      id: 'summit_gprop_patio',
      cx: patioWx,
      cz: patioWz,
      halfW: 0.85,
      halfD: 0.50,
      minY: patioGy,
      maxY: patioGy + 0.88,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Summit trellis bench on the shady west-back lawn
  const benchWx = sx - 8.2;
  const benchWz = sz - 4.4;
  const benchGy = sampleGroundY(benchWx, benchWz);
  const trellisBench = buildGardenTrellisBench(assets, assets.flowerMats[3]);
  trellisBench.position.set(benchWx, benchGy, benchWz);
  gardenGroup.add(trellisBench);
  colliders.push(
    createBoxCollider({
      id: 'summit_gprop_trellis',
      cx: benchWx,
      cz: benchWz,
      halfW: 0.75,
      halfD: 0.32,
      minY: benchGy,
      maxY: benchGy + 1.5,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Wheelbarrow & stepping pavers from gate to cottage porch
  const wbWx = sx - 10.6;
  const wbWz = sz + 1.8;
  const wbGy = sampleGroundY(wbWx, wbWz);
  const wb = buildGardenWheelbarrow(assets, assets.flowerMats[0]);
  wb.position.set(wbWx, wbGy, wbWz);
  wb.rotation.y = 0.75;
  gardenGroup.add(wb);
  colliders.push(
    createCylinderCollider({
      id: 'summit_gprop_wb',
      cx: wbWx,
      cz: wbWz,
      radius: 0.44,
      minY: wbGy,
      maxY: wbGy + 0.65,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  [
    [-0.35, 9.5],
    [-0.55, 8.2],
    [-0.45, 6.8],
    [-0.40, 5.4],
    [-3.2, 3.8],
    [-5.0, 3.4],
  ].forEach(([lx, lz], i) => {
    const wx = sx + lx;
    const wz = sz + lz;
    const gy = sampleGroundY(wx, wz);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 8), assets.paverMat);
    stone.position.set(wx, gy + 0.018, wz);
    stone.rotation.y = i * 0.5;
    stone.scale.set(1.2, 1, 0.9);
    stone.receiveShadow = true;
    gardenGroup.add(stone);
  });
}

export function placeMushroomHouseGarden(
  parent: THREE.Group,
  colliders: WorldCollider[],
  assets: HouseGardenSharedAssets,
  idx: number,
  mx: number,
  mz: number,
  rotY: number,
  scale: number,
  sampleGroundY: (x: number, z: number) => number,
): void {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toWorld = (lx: number, lz: number) => ({
    x: mx + lx * cosR + lz * sinR,
    z: mz - lx * sinR + lz * cosR,
  });

  // Curved 9-segment polygonal stone garden wall surrounding mushroom house at R = 2.58 * scale,
  // leaving a wide open front gate (+-0.68 rad around local +Z) clear for porch, mailbox & deck spurs!
  const wallR = 2.58 * scale;
  const gateHalf = 0.68;
  const segCount = 9;
  const span = Math.PI * 2 - gateHalf * 2;
  const segAngle = span / segCount;

  const corners: { x: number; z: number }[] = [];
  for (let i = 0; i <= segCount; i++) {
    const phi = gateHalf + i * segAngle;
    const lx = Math.sin(phi) * wallR;
    const lz = Math.cos(phi) * wallR;
    corners.push(toWorld(lx, lz));
  }

  for (let s = 0; s < segCount; s++) {
    const a = corners[s];
    const b = corners[s + 1];
    const cx = (a.x + b.x) * 0.5;
    const cz = (a.z + b.z) * 0.5;
    const gy = sampleGroundY(cx, cz);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const wallYaw = -Math.atan2(b.z - a.z, b.x - a.x);

    const seg = buildStoneWallSegment(len + 0.10, 0.74, 0.24, assets);
    seg.position.set(cx, gy, cz);
    seg.rotation.y = wallYaw;
    parent.add(seg);

    colliders.push(
      createBoxCollider({
        id: `mush_${idx}_gwall_${s}`,
        cx,
        cz,
        halfW: len * 0.5 + 0.05,
        halfD: 0.14,
        minY: gy - 0.35,
        maxY: gy + 0.78,
        rotY: wallYaw,
        walkableTop: false,
        cameraBlocking: false,
      }),
    );
  }

  // Twin carved stone gateposts with lanterns at corners[0] and corners[segCount], plus back-mid corner pillars
  [0, 3, 6, segCount].forEach((cIdx) => {
    const c = corners[cIdx];
    const gy = sampleGroundY(c.x, c.z);
    const isGate = cIdx === 0 || cIdx === segCount;
    const pillar = buildGardenGatePillar(isGate, assets);
    pillar.scale.setScalar(0.84);
    pillar.position.set(c.x, gy, c.z);
    parent.add(pillar);
  });

  // Grounded Garden Props inside the mushroom house yard (midway between stem 1.62*scale & stone wall 2.58*scale)
  const fA = assets.flowerMats[idx % assets.flowerMats.length];
  const fB = assets.flowerMats[(idx + 2) % assets.flowerMats.length];

  // Left-side stone flowerbed
  const flPos = toWorld(-2.08 * scale, 0.22 * scale);
  const flGy = sampleGroundY(flPos.x, flPos.z);
  const planterL = buildFlowerPlanter(0.82, 0.28, 0.46, assets, fA, fB, idx);
  planterL.scale.setScalar(0.84);
  planterL.position.set(flPos.x, flGy, flPos.z);
  planterL.rotation.y = rotY + Math.PI * 0.48;
  parent.add(planterL);
  colliders.push(
    createCylinderCollider({
      id: `mush_${idx}_gprop_fl`,
      cx: flPos.x,
      cz: flPos.z,
      radius: 0.36,
      minY: flGy,
      maxY: flGy + 0.56,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Right-side garden patio table & stools
  const ptPos = toWorld(2.06 * scale, -0.25 * scale);
  const ptGy = sampleGroundY(ptPos.x, ptPos.z);
  const patio = buildGardenPatioSet(assets, fB);
  patio.scale.setScalar(0.72);
  patio.position.set(ptPos.x, ptGy, ptPos.z);
  patio.rotation.y = rotY - 0.22;
  parent.add(patio);
  colliders.push(
    createCylinderCollider({
      id: `mush_${idx}_gprop_patio`,
      cx: ptPos.x,
      cz: ptPos.z,
      radius: 0.48,
      minY: ptGy,
      maxY: ptGy + 0.72,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  // Rear backyard flowerbed + wheelbarrow
  const bkPos = toWorld(-0.76 * scale, -1.96 * scale);
  const bkGy = sampleGroundY(bkPos.x, bkPos.z);
  const bkPlanter = buildFlowerPlanter(0.88, 0.28, 0.46, assets, fB, fA, idx + 3);
  bkPlanter.scale.setScalar(0.84);
  bkPlanter.position.set(bkPos.x, bkGy, bkPos.z);
  bkPlanter.rotation.y = rotY + 0.32;
  parent.add(bkPlanter);
  colliders.push(
    createCylinderCollider({
      id: `mush_${idx}_gprop_bk`,
      cx: bkPos.x,
      cz: bkPos.z,
      radius: 0.38,
      minY: bkGy,
      maxY: bkGy + 0.58,
      walkableTop: false,
      cameraBlocking: false,
    }),
  );

  const wbPos = toWorld(0.95 * scale, -1.92 * scale);
  const wbGy = sampleGroundY(wbPos.x, wbPos.z);
  const wb = buildGardenWheelbarrow(assets, fA);
  wb.scale.setScalar(0.76);
  wb.position.set(wbPos.x, wbGy, wbPos.z);
  wb.rotation.y = rotY - 0.55;
  parent.add(wb);

  // Stepping flagstones inside the gate leading toward doorway
  [
    [-0.10, 2.25],
    [0.08, 1.82],
  ].forEach(([lx, lz], pIdx) => {
    const sp = toWorld(lx * scale, lz * scale);
    const sGy = sampleGroundY(sp.x, sp.z);
    const paver = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.04, 7), assets.paverMat);
    paver.position.set(sp.x, sGy + 0.015, sp.z);
    paver.rotation.y = rotY + pIdx * 0.6;
    paver.scale.set(1.15, 1, 0.85);
    paver.receiveShadow = true;
    parent.add(paver);
  });
}

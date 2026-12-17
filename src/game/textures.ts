import * as THREE from 'three';
import type { GrassDetailLevel, SandDetailLevel } from './types';

export interface ValatineAtlasTextures {
  face: THREE.CanvasTexture;
  hoodieBody: THREE.CanvasTexture;
  denim: THREE.CanvasTexture;
  sneaker: THREE.CanvasTexture;
  hair: THREE.CanvasTexture;
}

export interface ProceduralTextureSet {
  woodPlank: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodWalkway: THREE.CanvasTexture;
  palmBark: THREE.CanvasTexture;
  palmBarkBump: THREE.CanvasTexture;
  stoneRuin: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  sidewalkStone: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  terrainGrass: THREE.CanvasTexture;
  terrainGrassByLevel: Record<GrassDetailLevel, THREE.CanvasTexture>;
  wetGrassByLevel: {
    mediumHigh: THREE.CanvasTexture;
    ultra: THREE.CanvasTexture;
  };
  sandShore: THREE.CanvasTexture;
  sandShoreByLevel: Record<SandDetailLevel, THREE.CanvasTexture>;
  wetSandByLevel: {
    mediumHigh: THREE.CanvasTexture;
    ultra: THREE.CanvasTexture;
  };
  dirtRoadDryByLevel: Record<SandDetailLevel, THREE.CanvasTexture>;
  dirtRoadWetByLevel: Record<SandDetailLevel, THREE.CanvasTexture>;
  sandBump: THREE.CanvasTexture;
  terrainGrassHigh: THREE.Texture | null;
  sandShoreHigh: THREE.Texture | null;
  onHighTexturesLoaded: (cb: () => void) => void;
  waterSurface: THREE.CanvasTexture;
  cloudSprite: THREE.CanvasTexture;
  stoneRoad: THREE.CanvasTexture;
  stoneRoadBump: THREE.CanvasTexture;
  rockSurface: THREE.CanvasTexture;
  valatineAtlas: ValatineAtlasTextures;
  portalSwirl: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeHalo: THREE.CanvasTexture;
  bushFoliage: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkBump: THREE.CanvasTexture;
  acaciaLeafSpray: THREE.CanvasTexture;
  appleLeafSpray: THREE.CanvasTexture;
  pineNeedleSpray: THREE.CanvasTexture;
  medievalDoorSingle: THREE.CanvasTexture;
  medievalDoorDouble: THREE.CanvasTexture;
  medievalDoorDoubleLeft: THREE.CanvasTexture;
  medievalDoorDoubleRight: THREE.CanvasTexture;
  createNameplateTexture: (name: string) => THREE.CanvasTexture;
  getSharedTextures: () => Set<THREE.Texture>;
  dispose: () => void;
}

export function isMobileDeviceGpu(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (/Android|iPhone|iPad|iPod|Mobile|webOS|Mobi/i.test(navigator.userAgent)) {
    return true;
  }
  if (typeof window !== 'undefined') {
    const coarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    if (coarse && (navigator.maxTouchPoints > 1 || Math.min(window.innerWidth, window.innerHeight) < 1024)) {
      return true;
    }
  }
  return false;
}

const TEXTURE_SLOTS = [
  'map',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'lightMap',
  'specularMap',
] as const;

export function disposeObjectHierarchy(
  root: THREE.Object3D | null | undefined,
  options?: {
    protectedTextures?: Set<THREE.Texture>;
    protectedGeometries?: Set<THREE.BufferGeometry>;
  },
): void {
  if (!root) return;
  const protectedTex = options?.protectedTextures;
  const protectedGeo = options?.protectedGeometries;
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  const disposeMaterial = (mat: THREE.Material | null | undefined) => {
    if (!mat || seenMat.has(mat)) return;
    seenMat.add(mat);
    const matRecord = mat as unknown as Record<string, unknown>;
    for (let i = 0; i < TEXTURE_SLOTS.length; i++) {
      const tex = matRecord[TEXTURE_SLOTS[i]];
      if (tex instanceof THREE.Texture && !seenTex.has(tex) && !protectedTex?.has(tex)) {
        seenTex.add(tex);
        tex.dispose();
      }
    }
    mat.dispose();
  };

  root.traverse((obj) => {
    const reflectorCandidate = obj as unknown as {
      getRenderTarget?: () => THREE.WebGLRenderTarget;
      dispose?: () => void;
    };
    if (
      obj !== root &&
      typeof reflectorCandidate.getRenderTarget === 'function' &&
      typeof reflectorCandidate.dispose === 'function'
    ) {
      try {
        reflectorCandidate.dispose();
      } catch {
        // ignore reflector dispose failures
      }
    }

    const meshLike = obj as unknown as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (meshLike.geometry && !seenGeo.has(meshLike.geometry) && !protectedGeo?.has(meshLike.geometry)) {
      seenGeo.add(meshLike.geometry);
      meshLike.geometry.dispose();
    }
    if (Array.isArray(meshLike.material)) {
      for (let i = 0; i < meshLike.material.length; i++) {
        disposeMaterial(meshLike.material[i]);
      }
    } else if (meshLike.material) {
      disposeMaterial(meshLike.material);
    }
  });
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  maxAnisotropy: number,
  isMobileGpu = false,
): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(isMobileGpu ? 4 : 16, maxAnisotropy));

  // 1. HD Wood Plank Texture + Bump Map (512x512)
  const [woodCanvas, wctx] = createCanvas(512, 512);
  const [woodBumpCanvas, wbctx] = createCanvas(512, 512);
  wctx.fillStyle = '#6c4527';
  wctx.fillRect(0, 0, 512, 512);
  wbctx.fillStyle = '#9a9a9a';
  wbctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const shade = 92 + ((y * 19) % 30);
    wctx.fillStyle = `rgb(${shade + 28}, ${Math.floor(shade * 0.74)}, ${Math.floor(shade * 0.42)})`;
    wctx.fillRect(0, y + 2, 512, 60);

    // Subtle plank bevel highlight & dark seam
    wctx.fillStyle = 'rgba(255, 224, 180, 0.14)';
    wctx.fillRect(0, y + 2, 512, 3);
    wctx.fillStyle = 'rgba(20, 10, 4, 0.55)';
    wctx.fillRect(0, y, 512, 3);

    wbctx.fillStyle = '#252525';
    wbctx.fillRect(0, y, 512, 3);
    wbctx.fillStyle = '#c8c8c8';
    wbctx.fillRect(0, y + 3, 512, 4);

    // Fine wood grain fibers & knots
    for (let g = 0; g < 36; g++) {
      const gx = (g * 53 + y * 3) % 512;
      const gy = y + 6 + ((g * 11) % 50);
      const gw = 55 + (g % 60);
      wctx.fillStyle = `rgba(42, 22, 9, ${0.1 + (g % 4) * 0.045})`;
      wctx.fillRect(gx, gy, gw, 2);
      wbctx.fillStyle = `rgba(80, 80, 80, ${0.22 + (g % 3) * 0.08})`;
      wbctx.fillRect(gx, gy, gw, 2);
    }
    // Brass nail heads along plank joints
    const seamX = (y * 3 + 96) % 512;
    wctx.fillStyle = 'rgba(18, 10, 4, 0.5)';
    wctx.fillRect(seamX, y, 2, 64);
    wbctx.fillStyle = '#282828';
    wbctx.fillRect(seamX, y, 2, 64);
  }
  const woodPlank = finalizeTexture(woodCanvas, aniso, true, 2, 2);
  const woodBump = finalizeTexture(woodBumpCanvas, aniso, false, 2, 2);

  // 1b. Warm Knotted Cedar Plank Walkway Texture (fallback matching the user's timber photo + async upgrade)
  const [walkwayCanvas, wkctx] = createCanvas(512, 512);
  wkctx.fillStyle = '#9a5f2c';
  wkctx.fillRect(0, 0, 512, 512);
  const plankH = 512 / 3;
  const knotCenters = [
    [168, plankH * 0.52],
    [392, plankH * 1.54],
    [360, plankH * 2.52],
  ];
  for (let p = 0; p < 3; p++) {
    const py = p * plankH;
    const grad = wkctx.createLinearGradient(0, py, 0, py + plankH);
    grad.addColorStop(0, p === 1 ? '#b87638' : '#9d602c');
    grad.addColorStop(0.5, p === 1 ? '#d28f48' : '#b26e32');
    grad.addColorStop(1, p === 1 ? '#9e5d28' : '#854b20');
    wkctx.fillStyle = grad;
    wkctx.fillRect(0, py + 2, 512, plankH - 4);

    for (let g = 0; g < 34; g++) {
      const gy = py + 8 + ((g * 4.8) % (plankH - 16));
      wkctx.strokeStyle = g % 3 === 0 ? 'rgba(64, 32, 11, 0.24)' : 'rgba(232, 178, 108, 0.14)';
      wkctx.lineWidth = 1.5 + (g % 2);
      wkctx.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const kx = knotCenters[p][0];
        const ky = knotCenters[p][1];
        const dist = Math.hypot(x - kx, gy - ky);
        const bulge = Math.exp(-dist * 0.018) * ((gy - ky) >= 0 ? 14 : -14);
        const wy = gy + bulge + Math.sin(x * 0.03 + g) * 2.5;
        if (x === 0) wkctx.moveTo(x, wy);
        else wkctx.lineTo(x, wy);
      }
      wkctx.stroke();
    }

    const [kx, ky] = knotCenters[p];
    const kGrad = wkctx.createRadialGradient(kx, ky, 4, kx, ky, 36);
    kGrad.addColorStop(0, '#1f1006');
    kGrad.addColorStop(0.45, '#4c260f');
    kGrad.addColorStop(1, 'rgba(92, 50, 20, 0)');
    wkctx.fillStyle = kGrad;
    wkctx.beginPath();
    wkctx.ellipse(kx, ky, 38, 22, 0.08, 0, Math.PI * 2);
    wkctx.fill();

    // Dark plank seam
    wkctx.fillStyle = '#241308';
    wkctx.fillRect(0, py, 512, 4);
  }
  const woodWalkway = finalizeTexture(walkwayCanvas, aniso, true, 1, 1);
  woodWalkway.wrapS = THREE.RepeatWrapping;
  woodWalkway.wrapT = THREE.RepeatWrapping;

  const imgLoader = new THREE.ImageLoader();
  imgLoader.load(
    '/assets/aistudio/IMG_55b69b3b-7ae1-41f5-ba55-c64e57f353d6_24599cf6.jpg',
    (img) => {
      wkctx.drawImage(img, 0, 0, walkwayCanvas.width, walkwayCanvas.height);
      woodWalkway.needsUpdate = true;
    },
  );

  // 2. HD Dressed Limestone Sidewalk & Carved Stone Block Texture + Bump Map (512x512)
  const [stoneCanvas, sctx] = createCanvas(512, 512);
  const [stoneBumpCanvas, sbctx] = createCanvas(512, 512);
  sctx.fillStyle = '#50565f';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#383838';
  sbctx.fillRect(0, 0, 512, 512);

  const slabShades = ['#b7b2a8', '#aba59b', '#c1bcb2', '#a39e94', '#b4afa4'];
  const slabH = 128;
  const slabW = 256;
  for (let row = 0; row < 4; row++) {
    const sy = row * slabH;
    const offset = row % 2 === 0 ? 0 : 128;
    for (let cx = -128; cx < 512; cx += slabW) {
      const sx = cx + offset;
      const idx = Math.abs((row * 5 + Math.floor(cx / slabW) * 3) % slabShades.length);
      sctx.fillStyle = slabShades[idx];
      sctx.beginPath();
      sctx.roundRect(sx + 3, sy + 3, slabW - 6, slabH - 6, 4);
      sctx.fill();

      sbctx.fillStyle = '#b4b4b4';
      sbctx.beginPath();
      sbctx.roundRect(sx + 3, sy + 3, slabW - 6, slabH - 6, 4);
      sbctx.fill();

      // Subtle bevel rim highlight + recessed underside shadow
      sctx.fillStyle = 'rgba(255, 252, 244, 0.22)';
      sctx.fillRect(sx + 5, sy + 4, slabW - 10, 4);
      sctx.fillRect(sx + 4, sy + 5, 4, slabH - 12);
      sctx.fillStyle = 'rgba(30, 34, 40, 0.24)';
      sctx.fillRect(sx + 5, sy + slabH - 8, slabW - 10, 4);
      sctx.fillRect(sx + slabW - 8, sy + 5, 4, slabH - 12);

      sbctx.fillStyle = '#dadada';
      sbctx.fillRect(sx + 5, sy + 4, slabW - 10, 4);
      sbctx.fillStyle = '#686868';
      sbctx.fillRect(sx + 5, sy + slabH - 8, slabW - 10, 4);
    }
  }

  for (let i = 0; i < 2400; i++) {
    const x = (i * 97) % 512;
    const y = (i * 179) % 512;
    const bright = i % 2 === 0;
    sctx.fillStyle = bright ? 'rgba(248, 245, 238, 0.09)' : 'rgba(42, 46, 54, 0.10)';
    const w = 2 + (i % 6);
    const h = 2 + (i % 5);
    sctx.fillRect(x, y, w, h);

    const bv = bright ? 196 : 112;
    sbctx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.18)`;
    sbctx.fillRect(x, y, w, h);
  }
  const stoneRuin = finalizeTexture(stoneCanvas, aniso, true, 2, 2);
  const stoneBump = finalizeTexture(stoneBumpCanvas, aniso, false, 2, 2);

  const [sidewalkCanvas, swCtx] = createCanvas(512, 512);
  const [sidewalkBumpCanvas, swbCtx] = createCanvas(512, 512);
  swCtx.drawImage(stoneCanvas, 0, 0);
  swbCtx.drawImage(stoneBumpCanvas, 0, 0);
  const sidewalkStone = finalizeTexture(sidewalkCanvas, aniso, true, 1, 1);
  sidewalkStone.wrapS = THREE.RepeatWrapping;
  sidewalkStone.wrapT = THREE.RepeatWrapping;
  const sidewalkBump = finalizeTexture(sidewalkBumpCanvas, aniso, false, 1, 1);
  sidewalkBump.wrapS = THREE.RepeatWrapping;
  sidewalkBump.wrapT = THREE.RepeatWrapping;

  // 3. Tiered Meadow Grass, Wet Grass, Beach Sand & Wet Sand Textures (with seamless 6% edge-wrap blend)
  const createTierWrappedTexture = (
    w: number,
    h: number,
    assetUrl: string,
    baseHex: string,
    repeatX: number,
    repeatY: number,
    drawFallback?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ): THREE.CanvasTexture => {
    const [canvas, ctx] = createCanvas(w, h);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    if (drawFallback) {
      drawFallback(ctx, w, h);
    } else {
      for (let i = 0; i < 1600; i++) {
        const gx = (i * 113) % w;
        const gy = (i * 71) % h;
        const g = 135 + (i % 65);
        ctx.fillStyle = `rgba(${Math.floor(g * 0.42)}, ${g}, ${Math.floor(g * 0.16)}, 0.48)`;
        ctx.fillRect(gx, gy, 3, 9);
      }
    }
    const tex = finalizeTexture(canvas, aniso, true, repeatX, repeatY);
    imgLoader.load(assetUrl, (img) => {
      ctx.drawImage(img, 0, 0, w, h);
      // Soft toroidal edge-wrap blend (6%) on border strips only to avoid allocating full-canvas RGBA arrays
      const mx = Math.max(8, Math.floor(w * 0.06));
      const my = Math.max(6, Math.floor(h * 0.06));
      const leftData = ctx.getImageData(0, 0, mx, h);
      const rightData = ctx.getImageData(w - mx, 0, mx, h);
      const ld = leftData.data;
      const rd = rightData.data;
      for (let y = 0; y < h; y++) {
        const rowOff = y * mx;
        for (let k = 0; k < mx; k++) {
          const blend = 0.5 * (1 - k / mx);
          const lIdx = (rowOff + k) * 4;
          const rIdx = (rowOff + (mx - 1 - k)) * 4;
          const lr = ld[lIdx];
          const lg = ld[lIdx + 1];
          const lb = ld[lIdx + 2];
          const rr = rd[rIdx];
          const rg = rd[rIdx + 1];
          const rb = rd[rIdx + 2];
          ld[lIdx] = Math.round(lr * (1 - blend) + rr * blend);
          ld[lIdx + 1] = Math.round(lg * (1 - blend) + rg * blend);
          ld[lIdx + 2] = Math.round(lb * (1 - blend) + rb * blend);
          rd[rIdx] = Math.round(rr * (1 - blend) + lr * blend);
          rd[rIdx + 1] = Math.round(rg * (1 - blend) + lg * blend);
          rd[rIdx + 2] = Math.round(rb * (1 - blend) + lb * blend);
        }
      }
      ctx.putImageData(leftData, 0, 0);
      ctx.putImageData(rightData, w - mx, 0);

      const topData = ctx.getImageData(0, 0, w, my);
      const botData = ctx.getImageData(0, h - my, w, my);
      const td = topData.data;
      const bd = botData.data;
      for (let x = 0; x < w; x++) {
        for (let k = 0; k < my; k++) {
          const blend = 0.5 * (1 - k / my);
          const tIdx = (k * w + x) * 4;
          const bIdx = ((my - 1 - k) * w + x) * 4;
          const tr = td[tIdx];
          const tg = td[tIdx + 1];
          const tb = td[tIdx + 2];
          const br = bd[bIdx];
          const bg = bd[bIdx + 1];
          const bb = bd[bIdx + 2];
          td[tIdx] = Math.round(tr * (1 - blend) + br * blend);
          td[tIdx + 1] = Math.round(tg * (1 - blend) + bg * blend);
          td[tIdx + 2] = Math.round(tb * (1 - blend) + bb * blend);
          bd[bIdx] = Math.round(br * (1 - blend) + tr * blend);
          bd[bIdx + 1] = Math.round(bg * (1 - blend) + tg * blend);
          bd[bIdx + 2] = Math.round(bb * (1 - blend) + tb * blend);
        }
      }
      ctx.putImageData(topData, 0, 0);
      ctx.putImageData(botData, 0, h - my);
      tex.needsUpdate = true;
    });
    return tex;
  };

  const createdTierTextures: THREE.CanvasTexture[] = [];
  const createLazyTierCache = <K extends string>(
    builders: Record<K, () => THREE.CanvasTexture>,
  ): Record<K, THREE.CanvasTexture> => {
    const cache = {} as Partial<Record<K, THREE.CanvasTexture>>;
    const target = {} as Record<K, THREE.CanvasTexture>;
    (Object.keys(builders) as K[]).forEach((key) => {
      Object.defineProperty(target, key, {
        enumerable: true,
        get: () => {
          if (!cache[key]) {
            const tex = builders[key]();
            cache[key] = tex;
            createdTierTextures.push(tex);
          }
          return cache[key]!;
        },
      });
    });
    return target;
  };

  const buildGrassTier = (level: GrassDetailLevel): THREE.CanvasTexture => {
    if (level === 'low') {
      return createTierWrappedTexture(
        512,
        256,
        '/assets/aistudio/6390b642213a78e97bdde70b0432ca38d074284ed8ec4039d1a413a18d6799fd__1__89c5a921.webp',
        '#618d2f',
        10,
        10,
      );
    }
    if (level === 'medium') {
      return createTierWrappedTexture(
        isMobileGpu ? 512 : 1024,
        isMobileGpu ? 256 : 512,
        '/assets/aistudio/6390b642213a78e97bdde70b0432ca38d074284ed8ec4039d1a413a18d6799fd_89c5a921.webp',
        '#618d2f',
        10,
        10,
      );
    }
    if (level === 'high' || isMobileGpu) {
      return createTierWrappedTexture(
        isMobileGpu ? 512 : 1024,
        isMobileGpu ? 256 : 512,
        '/assets/aistudio/c3427e629786b544b6226d527db7e14eab71bbac37f8b002ec4669455e93caef_7291f1ee.webp',
        '#4f9627',
        10,
        10,
      );
    }
    return createTierWrappedTexture(
      2048,
      1024,
      '/assets/aistudio/60f26ba0998ddc68ebfbe5b10d60090ecaf2c20d0ffe1769bc69de951d72be86_48d3666e.webp',
      '#448c24',
      10,
      10,
    );
  };

  const terrainGrassByLevel: Record<GrassDetailLevel, THREE.CanvasTexture> = createLazyTierCache<GrassDetailLevel>({
    low: () => buildGrassTier('low'),
    medium: () => buildGrassTier('medium'),
    high: () => buildGrassTier('high'),
    extra: () => (isMobileGpu ? terrainGrassByLevel.high : buildGrassTier('extra')),
  });
  const wetGrassByLevel: Record<'mediumHigh' | 'ultra', THREE.CanvasTexture> = createLazyTierCache<'mediumHigh' | 'ultra'>({
    mediumHigh: () =>
      createTierWrappedTexture(
        isMobileGpu ? 512 : 1024,
        isMobileGpu ? 256 : 512,
        '/assets/aistudio/7faf3bca1687e1e493f5f9eeccf49b6a7ed3fe1f9a20fa37a9042b0b6a6b2b60_1197536b.webp',
        '#356e1d',
        10,
        10,
      ),
    ultra: () =>
      isMobileGpu
        ? wetGrassByLevel.mediumHigh
        : createTierWrappedTexture(
            2048,
            1024,
            '/assets/aistudio/287048b7b7e4af452d501803b2d960d5f40183a6adabafc937a14b810e709965_137e0330.webp',
            '#2e6118',
            10,
            10,
          ),
  });
  const terrainGrass = terrainGrassByLevel.high;

  // 4. HD Granular Island Beach Sand & Bump Texture (512x512)
  const [sandCanvas, actx] = createCanvas(512, 512);
  const [sandBumpCanvas, abctx] = createCanvas(512, 512);
  actx.fillStyle = '#d4b587';
  actx.fillRect(0, 0, 512, 512);
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 512, 512);

  // Subtle natural tonal variation patches (wrapped cleanly)
  for (let i = 0; i < 420; i++) {
    const px = (i * 131) % 512;
    const py = (i * 197) % 512;
    const r = 10 + (i % 18);
    actx.fillStyle =
      i % 2 === 0 ? 'rgba(232, 205, 160, 0.09)' : 'rgba(178, 140, 92, 0.08)';
    actx.beginPath();
    actx.arc(px, py, r, 0, Math.PI * 2);
    actx.fill();
  }

  // Delicate wind-rippled sand dunes underneath grains
  actx.strokeStyle = 'rgba(255, 240, 212, 0.14)';
  actx.lineWidth = 3;
  abctx.strokeStyle = 'rgba(175, 175, 175, 0.22)';
  abctx.lineWidth = 3;
  for (let y = 16; y < 512; y += 32) {
    actx.beginPath();
    abctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const py = y + Math.sin((x / 512) * Math.PI * 4 + y * 0.08) * 3.5;
      if (x === 0) {
        actx.moveTo(x, py);
        abctx.moveTo(x, py);
      } else {
        actx.lineTo(x, py);
        abctx.lineTo(x, py);
      }
    }
    actx.stroke();
    abctx.stroke();
  }

  // High-frequency crisp sand grains (1px - 2px mineral, quartz, ochre & dark flecks)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 18000; i++) {
    const gx = Math.floor(rand() * 512);
    const gy = Math.floor(rand() * 512);
    const kind = rand();
    const size = kind > 0.92 ? 2 : 1;

    if (kind < 0.28) {
      // Bright sunlit quartz grain
      actx.fillStyle = `rgba(250, 236, 205, ${(0.35 + rand() * 0.3).toFixed(2)})`;
      abctx.fillStyle = '#bcbcbc';
    } else if (kind < 0.62) {
      // Warm golden sand grain
      actx.fillStyle = `rgba(222, 184, 126, ${(0.4 + rand() * 0.3).toFixed(2)})`;
      abctx.fillStyle = '#9e9e9e';
    } else if (kind < 0.87) {
      // Deeper amber/ochre grain
      actx.fillStyle = `rgba(182, 140, 88, ${(0.35 + rand() * 0.3).toFixed(2)})`;
      abctx.fillStyle = '#5c5c5c';
    } else if (kind < 0.97) {
      // Fine dark mineral fleck
      actx.fillStyle = `rgba(104, 78, 50, ${(0.28 + rand() * 0.25).toFixed(2)})`;
      abctx.fillStyle = '#3d3d3d';
    } else {
      // Tiny crushed pale shell speck
      actx.fillStyle = 'rgba(255, 250, 240, 0.65)';
      abctx.fillStyle = '#d4d4d4';
    }
    actx.fillRect(gx, gy, size, size);
    abctx.fillRect(gx, gy, size, size);
  }

  const drawSandFallback = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    for (let i = 0; i < 650; i++) {
      const gx = (i * 137) % w;
      const gy = (i * 97) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 236, 205, 0.35)' : 'rgba(170, 130, 82, 0.25)';
      ctx.fillRect(gx, gy, 2, 2);
    }
  };
  const sandShoreByLevel: Record<SandDetailLevel, THREE.CanvasTexture> = createLazyTierCache<SandDetailLevel>({
    low: () =>
      createTierWrappedTexture(
        512,
        256,
        '/assets/aistudio/c45036fe6a9a7d31c4c6b4ade9ae5e7953fd80562f2aa4863181c472ba4b812f_0f3781b4.webp',
        '#d4b587',
        16,
        8,
        drawSandFallback,
      ),
    medium: () =>
      createTierWrappedTexture(
        isMobileGpu ? 512 : 1024,
        isMobileGpu ? 256 : 512,
        '/assets/aistudio/2d7984a3a5b41b8dacc84b880e4ce1645b161009beb87b181b4fd9051e480777_d25b16fc.webp',
        '#cfa976',
        16,
        8,
        drawSandFallback,
      ),
    high: () =>
      createTierWrappedTexture(
        isMobileGpu ? 512 : 1024,
        isMobileGpu ? 256 : 512,
        '/assets/aistudio/217e3805ed7fdaa7159e349d19815be64f95db3d3bf17ee35634855f7ebf9ff0_24f4ea84.webp',
        '#cba26d',
        16,
        8,
        drawSandFallback,
      ),
    ultra: () =>
      isMobileGpu
        ? sandShoreByLevel.high
        : createTierWrappedTexture(
            2048,
            1024,
            '/assets/aistudio/b6eec545f5072598b7c3f88bdc4f224e358be2e78ae8bc3749b544e072c65e2d_c7c349e0.webp',
            '#c79d66',
            16,
            8,
            drawSandFallback,
          ),
  });
  const wetSandByLevel: Record<'mediumHigh' | 'ultra', THREE.CanvasTexture> = createLazyTierCache<'mediumHigh' | 'ultra'>({
    mediumHigh: () =>
      createTierWrappedTexture(
        isMobileGpu ? 512 : 1024,
        isMobileGpu ? 256 : 512,
        '/assets/aistudio/79c03ddcb463d25b6cb6472353ecc6492813f2e0c9c05ae706c2152c9cd3ad7e_e18e7f00.webp',
        '#9e7a4f',
        16,
        8,
        drawSandFallback,
      ),
    ultra: () =>
      isMobileGpu
        ? wetSandByLevel.mediumHigh
        : createTierWrappedTexture(
            2048,
            1024,
            '/assets/aistudio/fe6368e5fea1e536a718b8c010fe3bc1e6c3a3f01f8c543bec84a7d9dfe1efdb_15d9561b.webp',
            '#916f47',
            16,
            8,
            drawSandFallback,
          ),
  });
  const sandShore = sandShoreByLevel.high;
  const sandBump = finalizeTexture(sandBumpCanvas, aniso, false, 16, 8);

  // 4b. Winding Mountain Dirt & Pebble Road Textures (Dry & Rain-Wet across 4 Quality Tiers)
  const buildDirtRoadTexture = (
    size: number,
    isWet: boolean,
    pebbleCount: number,
    grainCount: number,
    puddleCount: number,
    seedBase: number,
  ): THREE.CanvasTexture => {
    const [rc, rctx] = createCanvas(size, size);
    let rSeed = seedBase;
    const nRand = () => {
      rSeed = (rSeed * 1664525 + 1013904223) >>> 0;
      return rSeed / 4294967296;
    };

    // Warm sandy-ochre earth (dry) vs deep rain-soaked mud (wet)
    rctx.fillStyle = isWet ? '#5c4228' : '#bf945b';
    rctx.fillRect(0, 0, size, size);

    // Toroidal sculpted soil undulations matching bumpy dirt trail
    const patchCount = Math.floor(size * 0.28);
    for (let i = 0; i < patchCount; i++) {
      const px = nRand() * size;
      const py = nRand() * size;
      const rad = (size / 512) * (14 + nRand() * 34);
      const bright = nRand() > 0.45;
      const col = isWet
        ? bright
          ? 'rgba(110, 82, 50, 0.24)'
          : 'rgba(54, 38, 22, 0.28)'
        : bright
          ? 'rgba(214, 174, 114, 0.26)'
          : 'rgba(154, 114, 66, 0.22)';
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = px + ox * size;
          const cy = py + oy * size;
          if (cx < -rad || cx > size + rad || cy < -rad || cy > size + rad) continue;
          const g = rctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          rctx.fillStyle = g;
          rctx.beginPath();
          rctx.arc(cx, cy, rad, 0, Math.PI * 2);
          rctx.fill();
        }
      }
    }

    // Subtle trail wear streaks
    for (let s = 0; s < Math.floor(size * 0.08); s++) {
      const sy = nRand() * size;
      const thick = (size / 512) * (4 + nRand() * 10);
      rctx.fillStyle = isWet ? 'rgba(44, 30, 16, 0.14)' : 'rgba(145, 106, 58, 0.10)';
      rctx.fillRect(0, sy, size, thick);
    }

    // Fine mineral soil grains & gravel grit
    const grainScale = Math.max(1, Math.round(size / 512));
    for (let g = 0; g < grainCount; g++) {
      const gx = Math.floor(nRand() * size);
      const gy = Math.floor(nRand() * size);
      const pick = nRand();
      if (isWet) {
        rctx.fillStyle =
          pick < 0.35
            ? 'rgba(42, 28, 16, 0.45)'
            : pick < 0.72
              ? 'rgba(118, 92, 62, 0.35)'
              : 'rgba(150, 134, 112, 0.28)';
      } else {
        rctx.fillStyle =
          pick < 0.35
            ? 'rgba(226, 189, 130, 0.42)'
            : pick < 0.72
              ? 'rgba(166, 124, 72, 0.38)'
              : 'rgba(110, 80, 48, 0.34)';
      }
      rctx.fillRect(gx, gy, grainScale, grainScale);
    }

    // Wet muddy sky-reflective puddle pools during rain
    if (isWet && puddleCount > 0) {
      for (let p = 0; p < puddleCount; p++) {
        const px = nRand() * size;
        const py = nRand() * size;
        const rx = (size / 512) * (24 + nRand() * 44);
        const ry = rx * (0.58 + nRand() * 0.35);
        const rot = nRand() * Math.PI;
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const cx = px + ox * size;
            const cy = py + oy * size;
            if (cx < -rx || cx > size + rx || cy < -rx || cy > size + rx) continue;
            rctx.save();
            rctx.translate(cx, cy);
            rctx.rotate(rot);
            const pg = rctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
            pg.addColorStop(0, 'rgba(66, 86, 102, 0.78)');
            pg.addColorStop(0.7, 'rgba(48, 62, 74, 0.62)');
            pg.addColorStop(1, 'rgba(54, 38, 22, 0)');
            rctx.fillStyle = pg;
            rctx.beginPath();
            rctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            rctx.fill();
            if (size >= 1024 && p % 2 === 0) {
              rctx.strokeStyle = 'rgba(182, 212, 232, 0.28)';
              rctx.lineWidth = Math.max(1.2, size / 700);
              rctx.beginPath();
              rctx.ellipse(-rx * 0.12, ry * 0.08, rx * 0.36, ry * 0.34, 0, 0, Math.PI * 2);
              rctx.stroke();
            }
            rctx.restore();
          }
        }
      }
    }

    // Toroidal 3D-shaded rounded grey & warm tan pebbles matching dirt-trail texture
    for (let st = 0; st < pebbleCount; st++) {
      const sx = nRand() * size;
      const sy = nRand() * size;
      const rx = (size / 512) * (4.0 + Math.pow(nRand(), 1.6) * 11.5);
      const ry = rx * (0.64 + nRand() * 0.28);
      const rot = nRand() * Math.PI;
      const isWarmSandstone = nRand() < 0.38;

      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = sx + ox * size;
          const cy = sy + oy * size;
          if (cx < -rx - 4 || cx > size + rx + 4 || cy < -rx - 4 || cy > size + rx + 4) continue;

          // Subtle ground contact shadow beneath stone
          rctx.save();
          rctx.translate(cx + rx * 0.12, cy + ry * 0.24);
          rctx.rotate(rot);
          rctx.fillStyle = isWet ? 'rgba(20, 14, 8, 0.50)' : 'rgba(92, 64, 34, 0.36)';
          rctx.beginPath();
          rctx.ellipse(0, 0, rx * 1.06, ry * 0.96, 0, 0, Math.PI * 2);
          rctx.fill();
          rctx.restore();

          // Stone body with top sunlit gradient & bottom underside shade
          rctx.save();
          rctx.translate(cx, cy);
          rctx.rotate(rot);
          const sg = rctx.createLinearGradient(0, -ry, 0, ry);
          if (isWarmSandstone) {
            if (isWet) {
              sg.addColorStop(0, '#a68255');
              sg.addColorStop(0.55, '#7c5d39');
              sg.addColorStop(1, '#4b3620');
            } else {
              sg.addColorStop(0, '#e0b882');
              sg.addColorStop(0.55, '#bf9159');
              sg.addColorStop(1, '#825f36');
            }
          } else {
            if (isWet) {
              sg.addColorStop(0, '#8d9299');
              sg.addColorStop(0.55, '#5d6269');
              sg.addColorStop(1, '#33363b');
            } else {
              sg.addColorStop(0, '#c6c9cc');
              sg.addColorStop(0.55, '#8f9398');
              sg.addColorStop(1, '#585b60');
            }
          }
          rctx.fillStyle = sg;
          rctx.beginPath();
          rctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          rctx.fill();

          // Wet glossy highlight glint on top of stone during rain
          if (isWet) {
            rctx.fillStyle = 'rgba(218, 232, 244, 0.34)';
            rctx.beginPath();
            rctx.ellipse(-rx * 0.22, -ry * 0.28, rx * 0.38, ry * 0.22, 0, 0, Math.PI * 2);
            rctx.fill();
          }
          rctx.restore();
        }
      }
    }

    const tex = finalizeTexture(rc, aniso, true, 1, 1);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  };

  const dirtRoadDryByLevel: Record<SandDetailLevel, THREE.CanvasTexture> = createLazyTierCache<SandDetailLevel>({
    low: () => buildDirtRoadTexture(512, false, 52, 2800, 0, 7101),
    medium: () => buildDirtRoadTexture(isMobileGpu ? 512 : 1024, false, 120, 7200, 0, 7202),
    high: () => buildDirtRoadTexture(isMobileGpu ? 512 : 1024, false, isMobileGpu ? 120 : 210, isMobileGpu ? 6400 : 12000, 0, 7303),
    ultra: () =>
      isMobileGpu ? dirtRoadDryByLevel.high : buildDirtRoadTexture(2048, false, 360, 24000, 0, 7404),
  });
  const dirtRoadWetByLevel: Record<SandDetailLevel, THREE.CanvasTexture> = createLazyTierCache<SandDetailLevel>({
    low: () => buildDirtRoadTexture(512, true, 52, 2800, 6, 8101),
    medium: () => buildDirtRoadTexture(isMobileGpu ? 512 : 1024, true, 120, 7200, 10, 8202),
    high: () => buildDirtRoadTexture(isMobileGpu ? 512 : 1024, true, isMobileGpu ? 120 : 210, isMobileGpu ? 6400 : 12000, isMobileGpu ? 10 : 16, 8303),
    ultra: () =>
      isMobileGpu ? dirtRoadWetByLevel.high : buildDirtRoadTexture(2048, true, 360, 24000, 24, 8404),
  });

  // 5. Radiant Portal Swirl Texture (512x512)
  const [portalCanvas, pctx] = createCanvas(512, 512);
  const grad = pctx.createRadialGradient(256, 256, 8, 256, 256, 256);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.22, '#a5f3fc');
  grad.addColorStop(0.52, '#14b8a6');
  grad.addColorStop(0.82, '#312e81');
  grad.addColorStop(1, '#090d16');
  pctx.fillStyle = grad;
  pctx.fillRect(0, 0, 512, 512);
  pctx.save();
  pctx.translate(256, 256);
  for (let arm = 0; arm < 8; arm++) {
    pctx.rotate(Math.PI / 4);
    pctx.beginPath();
    for (let r = 8; r < 245; r += 3) {
      const a = r * 0.036;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (r === 8) pctx.moveTo(px, py);
      else pctx.lineTo(px, py);
    }
    pctx.strokeStyle = arm % 2 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(153, 246, 228, 0.45)';
    pctx.lineWidth = 5;
    pctx.stroke();
  }
  pctx.restore();
  const portalSwirl = finalizeTexture(portalCanvas, aniso, true);

  // 6. Soft Radial Contact Shadow
  const [shadowCanvas, shctx] = createCanvas(128, 128);
  const shGrad = shctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(6, 10, 18, 0.68)');
  shGrad.addColorStop(0.6, 'rgba(6, 10, 18, 0.25)');
  shGrad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  shctx.fillStyle = shGrad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shadowCanvas, aniso, true);

  // 7. HD Rune Halo Ring Texture (512x512)
  const [runeCanvas, rctx] = createCanvas(512, 512);
  rctx.clearRect(0, 0, 512, 512);
  rctx.strokeStyle = '#7ef9e8';
  rctx.lineWidth = 5;
  rctx.beginPath();
  rctx.arc(256, 256, 212, 0, Math.PI * 2);
  rctx.stroke();
  rctx.strokeStyle = '#fde68a';
  rctx.lineWidth = 4;
  rctx.beginPath();
  rctx.arc(256, 256, 176, 0, Math.PI * 2);
  rctx.stroke();
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    rctx.save();
    rctx.translate(256 + Math.cos(angle) * 194, 256 + Math.sin(angle) * 194);
    rctx.rotate(angle);
    rctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#5eead4';
    rctx.fillRect(-7, -3.5, 14, 7);
    rctx.restore();
  }
  const runeHalo = finalizeTexture(runeCanvas, aniso, true);

  // 8. Ringed Fibrous Palm Bark + Bump Texture (256x512)
  const [palmCanvas, pbctx] = createCanvas(256, 512);
  const [palmBumpCanvas, pbbctx] = createCanvas(256, 512);
  pbctx.fillStyle = '#7b5a3c';
  pbctx.fillRect(0, 0, 256, 512);
  pbbctx.fillStyle = '#888888';
  pbbctx.fillRect(0, 0, 256, 512);

  for (let r = 0; r < 512; r += 32) {
    const tone = 104 + ((r * 13) % 24);
    pbctx.fillStyle = `rgb(${tone + 26}, ${Math.floor(tone * 0.78)}, ${Math.floor(tone * 0.52)})`;
    pbctx.fillRect(0, r + 4, 256, 26);

    // Fibrous vertical bark streaks
    for (let s = 0; s < 36; s++) {
      const sx = (s * 43 + r) % 256;
      pbctx.fillStyle = s % 2 === 0 ? 'rgba(54, 34, 18, 0.28)' : 'rgba(180, 145, 108, 0.16)';
      pbctx.fillRect(sx, r + 3, 2 + (s % 2), 26);
      pbbctx.fillStyle = s % 2 === 0 ? '#666666' : '#aaaaaa';
      pbbctx.fillRect(sx, r + 3, 2, 26);
    }

    // Ring scar ridge & deep crease
    pbctx.fillStyle = 'rgba(42, 26, 14, 0.65)';
    pbctx.fillRect(0, r, 256, 4);
    pbctx.fillStyle = 'rgba(205, 170, 130, 0.25)';
    pbctx.fillRect(0, r + 4, 256, 3);

    pbbctx.fillStyle = '#262626';
    pbbctx.fillRect(0, r, 256, 4);
    pbbctx.fillStyle = '#dcdcdc';
    pbbctx.fillRect(0, r + 4, 256, 4);
  }
  const palmBark = finalizeTexture(palmCanvas, aniso, true, 1, 2);
  const palmBarkBump = finalizeTexture(palmBumpCanvas, aniso, false, 1, 2);

  // 9. Dynamic Resident Nameplate Texture Generator for Mailbox Brackets
  const dynamicTextures: THREE.CanvasTexture[] = [];
  const createNameplateTexture = (name: string): THREE.CanvasTexture => {
    const [nc, nctx] = createCanvas(256, 96);
    // Warm cream & honey-wood plaque
    nctx.fillStyle = '#fef3c7';
    nctx.fillRect(0, 0, 256, 96);
    nctx.strokeStyle = '#92400e';
    nctx.lineWidth = 8;
    nctx.strokeRect(6, 6, 244, 84);
    nctx.strokeStyle = '#d97706';
    nctx.lineWidth = 2;
    nctx.strokeRect(14, 14, 228, 68);

    nctx.fillStyle = '#2b190d';
    nctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
    nctx.textAlign = 'center';
    nctx.textBaseline = 'middle';
    nctx.fillText(name, 128, 49);

    const tex = finalizeTexture(nc, aniso, true);
    dynamicTextures.push(tex);
    return tex;
  };

  // 10. Lazy High-Quality Photo Sand Texture (only loaded if subscribed)
  const highListeners: (() => void)[] = [];
  let highSandTex: THREE.Texture | null = null;
  let sandImgTex: THREE.Texture | null = null;
  const loader = new THREE.TextureLoader();

  const notifyHighReady = () => {
    for (let i = 0; i < highListeners.length; i++) {
      highListeners[i]();
    }
  };
  const ensureHighSandLoaded = () => {
    if (sandImgTex || isMobileGpu) return;
    sandImgTex = loader.load(
      '/assets/aistudio/IMG_52bd415e-2fc8-404a-b87c-2648990e7617_e0004864.jpg',
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.anisotropy = aniso;
        loaded.repeat.set(16, 8);
        loaded.needsUpdate = true;
        highSandTex = loaded;
        notifyHighReady();
      },
    );
  };

  // 12. Stylized Painterly Water Surface Texture (CanvasTexture upgraded from user attachment)
  const [waterCanvas, wtrCtx] = createCanvas(512, 512);
  wtrCtx.fillStyle = '#0d7ea8';
  wtrCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 65; i++) {
    const cx = (i * 97) % 512;
    const cy = (i * 151) % 512;
    const rx = 44 + (i % 5) * 14;
    const ry = 16 + (i % 4) * 7;
    wtrCtx.fillStyle = i % 3 === 0 ? '#1192be' : i % 3 === 1 ? '#0a6d94' : '#21a8d1';
    wtrCtx.beginPath();
    wtrCtx.ellipse(cx, cy, rx, ry, 0.1, 0, Math.PI * 2);
    wtrCtx.fill();
  }
  const waterSurface = finalizeTexture(waterCanvas, aniso, true, 1, 1);
  waterSurface.wrapS = THREE.RepeatWrapping;
  waterSurface.wrapT = THREE.RepeatWrapping;

  imgLoader.load(
    '/assets/aistudio/file_00000000de2481f4b01f734043452e8d_bc7f7650.webp',
    (img) => {
      wtrCtx.clearRect(0, 0, 512, 512);
      wtrCtx.drawImage(img, 0, 0, 512, 512);
      waterSurface.needsUpdate = true;
    },
  );

  // 13. Anime Cloud Sprite Texture (black background keyed smoothly to transparent alpha)
  const [cloudCanvas, cldCtx] = createCanvas(512, 512);
  const softCloudGrad = cldCtx.createRadialGradient(256, 260, 30, 256, 260, 190);
  softCloudGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
  softCloudGrad.addColorStop(0.65, 'rgba(220,234,255,0.85)');
  softCloudGrad.addColorStop(1, 'rgba(190,214,252,0)');
  cldCtx.fillStyle = softCloudGrad;
  cldCtx.fillRect(0, 0, 512, 512);
  const cloudSprite = finalizeTexture(cloudCanvas, aniso, true);

  imgLoader.load(
    '/assets/aistudio/file_00000000079081f485b8e57f91c4c171_ff4c761b.webp',
    (img) => {
      const [tmpCanvas, tmpCtx] = createCanvas(512, 512);
      tmpCtx.drawImage(img, 0, 0, 512, 512);
      const imgData = tmpCtx.getImageData(0, 0, 512, 512);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const maxVal = Math.max(r, g, b);
        if (maxVal <= 14) {
          data[i] = 255;
          data[i + 1] = 255;
          data[i + 2] = 255;
          data[i + 3] = 0;
        } else if (maxVal < 58) {
          const alphaNorm = (maxVal - 14) / 44;
          const inv = 1 / Math.max(0.22, alphaNorm);
          data[i] = Math.min(255, Math.round(r * inv));
          data[i + 1] = Math.min(255, Math.round(g * inv));
          data[i + 2] = Math.min(255, Math.round(b * inv));
          data[i + 3] = Math.round(alphaNorm * 255);
        } else {
          data[i + 3] = 255;
        }
      }
      cldCtx.clearRect(0, 0, 512, 512);
      cldCtx.putImageData(imgData, 0, 0);
      cloudSprite.needsUpdate = true;
    },
  );

  // 14. Coastal & Neighborhood Beveled Ashlar Cobblestone Road Texture (512x512)
  const [roadCanvas, rCtx] = createCanvas(512, 512);
  rCtx.fillStyle = '#383d46';
  rCtx.fillRect(0, 0, 512, 512);
  const stonePalette = ['#8b929d', '#7c838f', '#9ba1ab', '#858a92', '#958e82', '#737a86'];
  const rowH = 32;
  for (let row = 0; row < 512 / rowH; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 28;
    let curX = -32 + offset;
    let col = 0;
    while (curX < 512) {
      const stoneW = 48 + (((row * 11 + col * 17) % 3) * 14);
      const idx = Math.abs((row * 7 + col * 13) % stonePalette.length);
      rCtx.fillStyle = stonePalette[idx];
      rCtx.beginPath();
      rCtx.roundRect(curX + 2.5, y + 2.5, stoneW - 5, rowH - 5, 5);
      rCtx.fill();

      // Top & left crisp stone chamfer highlight
      rCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      rCtx.fillRect(curX + 5, y + 3.5, stoneW - 10, 3);
      // Bottom & right mortar shadow
      rCtx.fillStyle = 'rgba(15, 19, 26, 0.28)';
      rCtx.fillRect(curX + 4, y + rowH - 6.5, stoneW - 8, 3);

      curX += stoneW;
      col++;
    }
  }
  // Fine granite mineral grain across pavers
  for (let i = 0; i < 2200; i++) {
    const gx = (i * 107) % 512;
    const gy = (i * 193) % 512;
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(20,24,30,0.08)';
    rCtx.fillRect(gx, gy, 2 + (i % 3), 2);
  }
  const stoneRoad = finalizeTexture(roadCanvas, aniso, true, 1, 1);
  stoneRoad.wrapS = THREE.RepeatWrapping;
  stoneRoad.wrapT = THREE.RepeatWrapping;

  const [roadBumpCanvas, rbCtx] = createCanvas(512, 512);
  rbCtx.drawImage(roadCanvas, 0, 0);
  const stoneRoadBump = finalizeTexture(roadBumpCanvas, aniso, false, 1, 1);
  stoneRoadBump.wrapS = THREE.RepeatWrapping;
  stoneRoadBump.wrapT = THREE.RepeatWrapping;

  // Apply user-supplied mossy flagstone (left strip -> sidewalks) and cobblestone (right strip, perspective-rectified -> roads)
  const makeSeamlessTileAndBump = (
    srcCanvas: HTMLCanvasElement,
    outCtx: CanvasRenderingContext2D,
    bumpCtx: CanvasRenderingContext2D,
    blendFrac = 0.11,
  ) => {
    const size = srcCanvas.width;
    const sCtxTmp = srcCanvas.getContext('2d');
    if (!sCtxTmp) return;
    const src = sCtxTmp.getImageData(0, 0, size, size).data;
    const outImg = outCtx.createImageData(size, size);
    const out = outImg.data;
    const bumpImg = bumpCtx.createImageData(size, size);
    const bump = bumpImg.data;
    const half = size >> 1;
    const margin = Math.max(8, Math.floor(size * blendFrac));

    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) {
      const sy = (y + half) % size;
      const dy = Math.min(y, size - 1 - y);
      const wy = dy < margin ? smooth(dy / margin) : 1;
      for (let x = 0; x < size; x++) {
        const sx = (x + half) % size;
        const dx = Math.min(x, size - 1 - x);
        const wx = dx < margin ? smooth(dx / margin) : 1;
        const w = wx * wy;
        const i0 = (y * size + x) * 4;
        const i1 = (sy * size + sx) * 4;
        const r = Math.round(src[i0] * w + src[i1] * (1 - w));
        const g = Math.round(src[i0 + 1] * w + src[i1 + 1] * (1 - w));
        const b = Math.round(src[i0 + 2] * w + src[i1 + 2] * (1 - w));
        out[i0] = r;
        out[i0 + 1] = g;
        out[i0 + 2] = b;
        out[i0 + 3] = 255;

        const lum = r * 0.299 + g * 0.587 + b * 0.114;
        const bv = Math.max(0, Math.min(255, Math.round((lum - 85) * 1.9 + 128)));
        bump[i0] = bv;
        bump[i0 + 1] = bv;
        bump[i0 + 2] = bv;
        bump[i0 + 3] = 255;
      }
    }
    outCtx.putImageData(outImg, 0, 0);
    bumpCtx.putImageData(bumpImg, 0, 0);
  };

  imgLoader.load(
    '/assets/aistudio/0ce26918-49b4-4eef-acce-c6fa4f3e9b61_ef8048f8.png',
    (img) => {
      const iw = img.width;
      const ih = img.height;
      // Left orthographic panel: mossy fitted flagstone slabs -> sidewalkStone + sidewalkBump
      const [tmpSw, tmpSwCtx] = createCanvas(512, 512);
      const swX = Math.round(iw * 0.036);
      const swY = Math.round(ih * 0.038);
      const swW = Math.round(iw * 0.478);
      const swH = Math.round(ih * 0.922);
      tmpSwCtx.drawImage(img, swX, swY, swW, swH, 0, 0, 512, 512);
      makeSeamlessTileAndBump(tmpSw, swCtx, swbCtx, 0.12);
      sidewalkStone.needsUpdate = true;
      sidewalkBump.needsUpdate = true;

      // Right strip: mossy dark cobblestones, scanline perspective-rectified inside the curb -> stoneRoad + stoneRoadBump
      const [tmpRd, tmpRdCtx] = createCanvas(512, 512);
      const yTop = ih * 0.04;
      const yBot = ih * 0.96;
      const xLeftTop = iw * 0.612;
      const xRightTop = iw * 0.834;
      const xLeftBot = iw * 0.586;
      const xRightBot = iw * 0.878;
      for (let dy = 0; dy < 512; dy++) {
        const v = dy / 511;
        const sy = yTop + (yBot - yTop) * v;
        const xl = xLeftTop + (xLeftBot - xLeftTop) * v;
        const xr = xRightTop + (xRightBot - xRightTop) * v;
        tmpRdCtx.drawImage(img, xl, sy, xr - xl, 2.2, 0, dy, 512, 1.25);
      }
      makeSeamlessTileAndBump(tmpRd, rCtx, rbCtx, 0.12);
      stoneRoad.needsUpdate = true;
      stoneRoadBump.needsUpdate = true;
    },
  );

  // 15. Fractured Cliff & Boulder Rock Surface Texture (upgraded from user attachment)
  const [rockCanvas, rkCtx] = createCanvas(512, 512);
  rkCtx.fillStyle = '#5a606a';
  rkCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const rx = (i * 113) % 512;
    const ry = (i * 179) % 512;
    const shade = 68 + ((i * 31) % 44);
    rkCtx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 8})`;
    rkCtx.fillRect(rx, ry, 14 + (i % 24), 10 + (i % 18));
  }
  rkCtx.strokeStyle = 'rgba(22, 24, 30, 0.55)';
  rkCtx.lineWidth = 2;
  for (let c = 0; c < 18; c++) {
    rkCtx.beginPath();
    rkCtx.moveTo((c * 71) % 512, (c * 43) % 512);
    rkCtx.lineTo(((c * 71 + 140) % 512), ((c * 43 + 95) % 512));
    rkCtx.stroke();
  }
  const rockSurface = finalizeTexture(rockCanvas, aniso, true, 1, 1);
  rockSurface.wrapS = THREE.RepeatWrapping;
  rockSurface.wrapT = THREE.RepeatWrapping;

  imgLoader.load(
    '/assets/aistudio/file_00000000588c8243b12b0ccdfaed83cd_09ddc52d.webp',
    (img) => {
      rkCtx.drawImage(img, 0, 0, 512, 512);
      rockSurface.needsUpdate = true;
    },
  );

  // 16. Valatine UV Character Texture Set (fallback + sliced & edge-dilated from user UV atlas)
  const [valFaceCanvas, vfCtx] = createCanvas(512, 512);
  vfCtx.clearRect(0, 0, 512, 512);
  const valFace = finalizeTexture(valFaceCanvas, aniso, true);
  valFace.minFilter = THREE.LinearFilter;
  valFace.magFilter = THREE.LinearFilter;

  const [valHoodieCanvas, vhCtx] = createCanvas(1024, 1024);
  vhCtx.fillStyle = '#ece6ea';
  vhCtx.fillRect(0, 0, 1024, 1024);
  vhCtx.fillStyle = 'rgba(175, 165, 178, 0.25)';
  vhCtx.fillRect(140, 290, 232, 145);
  vhCtx.fillRect(216, 40, 14, 165);
  vhCtx.fillRect(282, 40, 14, 165);
  const valHoodieBody = finalizeTexture(valHoodieCanvas, aniso, true);

  const [valDenimCanvas, vdCtx] = createCanvas(1024, 512);
  vdCtx.fillStyle = '#79849e';
  vdCtx.fillRect(0, 0, 1024, 512);
  vdCtx.strokeStyle = 'rgba(220, 228, 244, 0.32)';
  vdCtx.lineWidth = 4;
  vdCtx.strokeRect(580, 48, 120, 118);
  vdCtx.strokeRect(830, 48, 120, 118);
  const valDenim = finalizeTexture(valDenimCanvas, aniso, true);

  const [valSneakerCanvas, vsCtx] = createCanvas(512, 512);
  vsCtx.fillStyle = '#f2eff4';
  vsCtx.fillRect(0, 0, 512, 512);
  vsCtx.fillStyle = '#dcd6e0';
  vsCtx.fillRect(0, 410, 512, 102);
  const valSneaker = finalizeTexture(valSneakerCanvas, aniso, true);

  const [valHairCanvas, vhrCtx] = createCanvas(512, 512);
  vhrCtx.fillStyle = '#3e2c2d';
  vhrCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    vhrCtx.fillStyle = i % 2 === 0 ? 'rgba(92, 66, 60, 0.42)' : 'rgba(34, 21, 22, 0.36)';
    vhrCtx.fillRect(i * 12, 0, 6, 512);
  }
  const valHair = finalizeTexture(valHairCanvas, aniso, true);

  const dilateAtlasRegion = (
    srcImg: HTMLImageElement,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dstCtx: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    fallbackRgb: [number, number, number],
    minLuma = 36,
    erodeRadius = 2,
    seamlessHorizontal = false,
  ) => {
    const rw = Math.max(4, Math.round(sw));
    const rh = Math.max(4, Math.round(sh));
    const [tmpCanvas, tCtx] = createCanvas(rw, rh);
    tCtx.drawImage(srcImg, sx, sy, sw, sh, 0, 0, rw, rh);
    const imgData = tCtx.getImageData(0, 0, rw, rh);
    const d = imgData.data;
    const rawValid = new Uint8Array(rw * rh);
    for (let i = 0; i < rw * rh; i++) {
      const o = i * 4;
      const luma = 0.299 * d[o] + 0.587 * d[o + 1] + 0.114 * d[o + 2];
      if (luma >= minLuma && (d[o] > 24 || d[o + 1] > 24 || d[o + 2] > 24)) {
        rawValid[i] = 1;
      }
    }
    // Erode dark anti-aliased silhouette fringes at native crop resolution before upscaling
    const valid = new Uint8Array(rw * rh);
    if (erodeRadius > 0) {
      for (let y = 0; y < rh; y++) {
        const y0 = Math.max(0, y - erodeRadius);
        const y1 = Math.min(rh - 1, y + erodeRadius);
        for (let x = 0; x < rw; x++) {
          const idx = y * rw + x;
          if (!rawValid[idx]) continue;
          const x0 = Math.max(0, x - erodeRadius);
          const x1 = Math.min(rw - 1, x + erodeRadius);
          let ok = 1;
          for (let ny = y0; ny <= y1 && ok; ny++) {
            const row = ny * rw;
            for (let nx = x0; nx <= x1; nx++) {
              if (!rawValid[row + nx]) {
                ok = 0;
                break;
              }
            }
          }
          valid[idx] = ok;
        }
      }
    } else {
      valid.set(rawValid);
    }
    // Horizontal dilation pass (left->right then right->left) so clean interior fabric fills borders
    for (let y = 0; y < rh; y++) {
      let lastIdx = -1;
      for (let x = 0; x < rw; x++) {
        const idx = y * rw + x;
        if (valid[idx]) lastIdx = idx;
        else if (lastIdx >= 0) {
          const lo = lastIdx * 4;
          const co = idx * 4;
          d[co] = d[lo];
          d[co + 1] = d[lo + 1];
          d[co + 2] = d[lo + 2];
          d[co + 3] = 255;
          valid[idx] = 2;
        }
      }
      lastIdx = -1;
      for (let x = rw - 1; x >= 0; x--) {
        const idx = y * rw + x;
        if (valid[idx] === 1) lastIdx = idx;
        else if (!valid[idx] && lastIdx >= 0) {
          const lo = lastIdx * 4;
          const co = idx * 4;
          d[co] = d[lo];
          d[co + 1] = d[lo + 1];
          d[co + 2] = d[lo + 2];
          d[co + 3] = 255;
          valid[idx] = 2;
        }
      }
    }
    // Vertical fallback fill for top/bottom margins
    for (let x = 0; x < rw; x++) {
      let lastIdx = -1;
      for (let y = 0; y < rh; y++) {
        const idx = y * rw + x;
        if (valid[idx]) lastIdx = idx;
        else if (lastIdx >= 0) {
          const lo = lastIdx * 4;
          const co = idx * 4;
          d[co] = d[lo];
          d[co + 1] = d[lo + 1];
          d[co + 2] = d[lo + 2];
          d[co + 3] = 255;
          valid[idx] = 2;
        }
      }
      lastIdx = -1;
      for (let y = rh - 1; y >= 0; y--) {
        const idx = y * rw + x;
        if (valid[idx]) lastIdx = idx;
        else if (!valid[idx]) {
          const co = idx * 4;
          if (lastIdx >= 0) {
            const lo = lastIdx * 4;
            d[co] = d[lo];
            d[co + 1] = d[lo + 1];
            d[co + 2] = d[lo + 2];
          } else {
            d[co] = fallbackRgb[0];
            d[co + 1] = fallbackRgb[1];
            d[co + 2] = fallbackRgb[2];
          }
          d[co + 3] = 255;
        }
      }
    }
    // Seamless horizontal wrap blend so cylindrical sleeves and jeans show zero side-seam stripe
    if (seamlessHorizontal) {
      const margin = Math.max(3, Math.floor(rw * 0.14));
      for (let y = 0; y < rh; y++) {
        const row = y * rw;
        const lo = row * 4;
        const ro = (row + rw - 1) * 4;
        const midR = Math.round((d[lo] + d[ro]) * 0.5);
        const midG = Math.round((d[lo + 1] + d[ro + 1]) * 0.5);
        const midB = Math.round((d[lo + 2] + d[ro + 2]) * 0.5);
        for (let k = 0; k < margin; k++) {
          const t = (1 - k / margin) * 0.88;
          const cLeft = (row + k) * 4;
          d[cLeft] = Math.round(d[cLeft] * (1 - t) + midR * t);
          d[cLeft + 1] = Math.round(d[cLeft + 1] * (1 - t) + midG * t);
          d[cLeft + 2] = Math.round(d[cLeft + 2] * (1 - t) + midB * t);
          const cRight = (row + rw - 1 - k) * 4;
          d[cRight] = Math.round(d[cRight] * (1 - t) + midR * t);
          d[cRight + 1] = Math.round(d[cRight + 1] * (1 - t) + midG * t);
          d[cRight + 2] = Math.round(d[cRight + 2] * (1 - t) + midB * t);
        }
      }
    }
    tCtx.putImageData(imgData, 0, 0);
    dstCtx.drawImage(tmpCanvas, 0, 0, rw, rh, dx, dy, dw, dh);
  };

  imgLoader.load(
    '/assets/aistudio/c34cfeb354bc37ce02a32b01c4253da4eda6f0add632e9822dd65ed047b21917_7cc1ed95.webp',
    (img) => {
      // 1) Face oval patch with crisp expressive eyebrows and sculpted anime nose + elliptical feather
      dilateAtlasRegion(img, 56, 74, 202, 164, vfCtx, 0, 0, 512, 512, [242, 212, 202], 0, 0, false);

      // Expressive arched dark-brown eyebrows sitting cleanly above both eyes
      vfCtx.lineCap = 'round';
      vfCtx.strokeStyle = '#33201e';
      vfCtx.lineWidth = 10;
      vfCtx.beginPath();
      vfCtx.moveTo(100, 128);
      vfCtx.quadraticCurveTo(142, 102, 188, 120);
      vfCtx.stroke();
      vfCtx.beginPath();
      vfCtx.moveTo(324, 120);
      vfCtx.quadraticCurveTo(370, 102, 412, 128);
      vfCtx.stroke();

      // Cute clearly legible anime nose (subtle peach bridge shadow + curved nose line + highlight dot)
      vfCtx.fillStyle = 'rgba(206, 148, 134, 0.55)';
      vfCtx.beginPath();
      vfCtx.ellipse(256, 336, 16, 10, 0, 0, Math.PI * 2);
      vfCtx.fill();
      vfCtx.strokeStyle = '#92584c';
      vfCtx.lineWidth = 5;
      vfCtx.beginPath();
      vfCtx.moveTo(246, 334);
      vfCtx.quadraticCurveTo(256, 344, 266, 333);
      vfCtx.stroke();
      vfCtx.fillStyle = 'rgba(255, 240, 232, 0.85)';
      vfCtx.beginPath();
      vfCtx.arc(254, 326, 4.5, 0, Math.PI * 2);
      vfCtx.fill();

      const fData = vfCtx.getImageData(0, 0, 512, 512);
      const fd = fData.data;
      for (let y = 0; y < 512; y++) {
        for (let x = 0; x < 512; x++) {
          const o = (y * 512 + x) * 4;
          const nx = (x / 512 - 0.5) / 0.44;
          const ny = (y / 512 - 0.50) / 0.45;
          const dist = Math.hypot(nx, ny);
          let alpha = 1.0;
          if (dist > 0.72) {
            alpha = Math.max(0, 1 - (dist - 0.72) / 0.24);
          }
          fd[o + 3] = Math.round(alpha * 255);
        }
      }
      vfCtx.putImageData(fData, 0, 0);
      valFace.needsUpdate = true;

      // 2) Hoodie Body (verified clean interior fabric crops with native-resolution ink erosion)
      dilateAtlasRegion(img, 86, 444, 138, 210, vhCtx, 0, 0, 512, 512, [234, 224, 229], 158, 2, true);
      dilateAtlasRegion(img, 454, 466, 128, 178, vhCtx, 512, 0, 512, 512, [234, 224, 229], 158, 2, true);
      dilateAtlasRegion(img, 722, 476, 36, 156, vhCtx, 0, 512, 512, 512, [234, 224, 229], 165, 1, true);
      dilateAtlasRegion(img, 454, 466, 122, 92, vhCtx, 512, 512, 512, 512, [234, 224, 229], 158, 2, false);
      valHoodieBody.needsUpdate = true;

      // 3) Wide-leg Washed Denim (clean interior front & rear pocket denim)
      dilateAtlasRegion(img, 190, 720, 78, 270, vdCtx, 0, 0, 512, 512, [120, 128, 156], 96, 2, true);
      dilateAtlasRegion(img, 868, 696, 76, 286, vdCtx, 512, 0, 512, 512, [120, 128, 156], 96, 2, true);
      valDenim.needsUpdate = true;

      // 4) Chunky White Sneakers (pure clean white sneaker leather interior)
      dilateAtlasRegion(img, 1248, 820, 62, 168, vsCtx, 0, 0, 512, 512, [244, 244, 248], 178, 2, false);
      valSneaker.needsUpdate = true;

      // 5) Layered Dark-Brown Wavy Hair
      dilateAtlasRegion(img, 964, 120, 102, 260, vhrCtx, 0, 0, 512, 512, [72, 48, 46], 42, 1, false);
      valHair.needsUpdate = true;
    },
  );

  const valatineAtlas: ValatineAtlasTextures = {
    face: valFace,
    hoodieBody: valHoodieBody,
    denim: valDenim,
    sneaker: valSneaker,
    hair: valHair,
  };

  // Bush Leafy Foliage Texture (immediate crisp leaf-cluster fallback -> chroma-keyed bush asset)
  const [bushCanvas, bushCtx] = createCanvas(512, 512);
  bushCtx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const ang = i * 2.39996;
    const rad = Math.sqrt(i / 160) * 198;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 256 + Math.sin(ang) * rad;
    bushCtx.save();
    bushCtx.translate(lx, ly);
    bushCtx.rotate(ang + 0.5);
    bushCtx.fillStyle = i % 3 === 0 ? '#68b82e' : i % 3 === 1 ? '#418a20' : '#2c6817';
    bushCtx.beginPath();
    bushCtx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
    bushCtx.fill();
    bushCtx.restore();
  }
  const bushFoliage = finalizeTexture(bushCanvas, aniso, true);
  imgLoader.load(
    '/assets/aistudio/7d128dc2fc4da519b590d5f9b90fea39a4d5809410f6ab06bdad39e8afe50f45__1__32304d88.webp',
    (bushImg) => {
      bushCtx.clearRect(0, 0, 512, 512);
      bushCtx.drawImage(bushImg, 0, 0, 512, 512);
      const bData = bushCtx.getImageData(0, 0, 512, 512);
      const bd = bData.data;
      for (let i = 0; i < bd.length; i += 4) {
        const r = bd[i];
        const g = bd[i + 1];
        const b = bd[i + 2];
        const maxC = Math.max(r, g, b);
        if (maxC <= 14) {
          bd[i + 3] = 0;
        } else if (maxC < 40 && g - Math.max(r, b) < 12) {
          bd[i + 3] = Math.round(((maxC - 14) / 26) * 255);
        } else {
          bd[i + 3] = 255;
        }
      }
      bushCtx.putImageData(bData, 0, 0);
      bushFoliage.needsUpdate = true;
    },
  );

  // 17. Furrowed Tree Bark & Bump Map (256x512) for Acacia, Apple & Pine Trunks
  const [barkCanvas, bkCtx] = createCanvas(256, 512);
  const [barkBumpCanvas, bkbCtx] = createCanvas(256, 512);
  bkCtx.fillStyle = '#7c4821';
  bkCtx.fillRect(0, 0, 256, 512);
  bkbCtx.fillStyle = '#808080';
  bkbCtx.fillRect(0, 0, 256, 512);

  for (let col = 0; col < 38; col++) {
    const baseX = (col / 38) * 256;
    const w = 5 + (col % 4) * 2;
    const isLight = col % 2 === 0;
    bkCtx.strokeStyle = isLight ? 'rgba(176, 114, 58, 0.55)' : 'rgba(62, 33, 13, 0.65)';
    bkCtx.lineWidth = w;
    bkbCtx.strokeStyle = isLight ? '#c8c8c8' : '#303030';
    bkbCtx.lineWidth = w;

    bkCtx.beginPath();
    bkbCtx.beginPath();
    for (let y = 0; y <= 512; y += 16) {
      const wave = Math.sin(y * 0.032 + col * 1.7) * 5 + Math.cos(y * 0.085 + col * 0.9) * 2.5;
      const px = ((baseX + wave) % 256 + 256) % 256;
      if (y === 0) {
        bkCtx.moveTo(px, y);
        bkbCtx.moveTo(px, y);
      } else {
        bkCtx.lineTo(px, y);
        bkbCtx.lineTo(px, y);
      }
    }
    bkCtx.stroke();
    bkbCtx.stroke();
  }
  // Fine horizontal bark fissures & knots
  for (let k = 0; k < 140; k++) {
    const kx = (k * 67) % 256;
    const ky = (k * 109) % 512;
    bkCtx.fillStyle = k % 3 === 0 ? 'rgba(42, 20, 7, 0.48)' : 'rgba(194, 132, 72, 0.24)';
    bkCtx.fillRect(kx, ky, 3 + (k % 5), 14 + (k % 24));
    bkbCtx.fillStyle = k % 3 === 0 ? '#242424' : '#dedede';
    bkbCtx.fillRect(kx, ky, 3 + (k % 5), 14 + (k % 24));
  }
  const treeBark = finalizeTexture(barkCanvas, aniso, true, 1, 2);
  const treeBarkBump = finalizeTexture(barkBumpCanvas, aniso, false, 1, 2);

  // 18. Acacia Pinnate Compound Leaf Spray Texture (512x512 alpha cutout)
  const [acaciaCanvas, acCtx] = createCanvas(512, 512);
  acCtx.clearRect(0, 0, 512, 512);

  const drawPinnateStem = (
    sx: number,
    sy: number,
    angle: number,
    length: number,
    pairs: number,
    shadeMode: 'dark' | 'mid' | 'bright',
  ) => {
    const palette =
      shadeMode === 'dark'
        ? ['#2d5e13', '#3f7b18', '#52941d']
        : shadeMode === 'mid'
          ? ['#4e961a', '#6cb823', '#84cc2d']
          : ['#74be24', '#94d932', '#b0e84a'];
    acCtx.save();
    acCtx.translate(sx, sy);
    acCtx.rotate(angle);
    // Curved central rachis stem
    acCtx.strokeStyle = shadeMode === 'dark' ? '#3d5818' : '#6f8728';
    acCtx.lineWidth = 3.2;
    acCtx.lineCap = 'round';
    acCtx.beginPath();
    acCtx.moveTo(0, 0);
    acCtx.quadraticCurveTo(length * 0.5, -length * 0.08, length, -length * 0.03);
    acCtx.stroke();

    // Paired oval leaflets along stem + terminal leaflet
    for (let p = 1; p <= pairs; p++) {
      const t = p / (pairs + 0.6);
      const cx = length * t;
      const cy = -length * 0.08 * Math.sin(Math.PI * t);
      const sizeScale = 0.68 + Math.sin(Math.PI * Math.min(0.95, t * 1.05)) * 0.48;
      const lw = 19 * sizeScale;
      const lh = 9.2 * sizeScale;
      [-1, 1].forEach((side) => {
        acCtx.save();
        acCtx.translate(cx, cy + side * 3);
        acCtx.rotate(side * (0.72 - t * 0.18));
        acCtx.fillStyle = palette[(p + (side > 0 ? 1 : 0)) % palette.length];
        acCtx.beginPath();
        acCtx.ellipse(lw * 0.55, 0, lw * 0.58, lh * 0.52, 0, 0, Math.PI * 2);
        acCtx.fill();
        // Crisp central leaflet vein
        acCtx.strokeStyle = 'rgba(220, 250, 120, 0.35)';
        acCtx.lineWidth = 1.1;
        acCtx.beginPath();
        acCtx.moveTo(2, 0);
        acCtx.lineTo(lw * 0.95, 0);
        acCtx.stroke();
        acCtx.restore();
      });
    }
    // Terminal leaflet at tip
    acCtx.fillStyle = palette[2];
    acCtx.beginPath();
    acCtx.ellipse(length + 9, -length * 0.03, 12, 6, -0.05, 0, Math.PI * 2);
    acCtx.fill();
    acCtx.restore();
  };

  // Back shadowed stems -> mid crown stems -> sunlit front stems
  const acaciaStems: [number, number, number, number, number, 'dark' | 'mid' | 'bright'][] = [
    [256, 330, -2.55, 195, 9, 'dark'],
    [256, 330, -0.58, 195, 9, 'dark'],
    [256, 315, -1.95, 205, 10, 'dark'],
    [256, 315, -1.18, 205, 10, 'dark'],
    [256, 370, -2.85, 175, 8, 'mid'],
    [256, 370, -0.28, 175, 8, 'mid'],
    [240, 310, -2.25, 205, 10, 'mid'],
    [272, 310, -0.88, 205, 10, 'mid'],
    [256, 300, -1.57, 215, 10, 'mid'],
    [232, 290, -2.02, 165, 8, 'bright'],
    [280, 290, -1.12, 165, 8, 'bright'],
    [256, 285, -1.57, 175, 9, 'bright'],
    [245, 355, -2.62, 145, 7, 'bright'],
    [268, 355, -0.52, 145, 7, 'bright'],
  ];
  acaciaStems.forEach(([sx, sy, ang, len, pairs, mode]) => {
    drawPinnateStem(sx, sy, ang, len, pairs, mode);
  });
  const acaciaLeafSpray = finalizeTexture(acaciaCanvas, aniso, true);

  // 19. Apple Tree Serrated Ovate Leaf Cluster Texture (512x512 alpha cutout)
  const [appleCanvas, apCtx] = createCanvas(512, 512);
  apCtx.clearRect(0, 0, 512, 512);

  const drawSerratedAppleLeaf = (
    lx: number,
    ly: number,
    rot: number,
    len: number,
    wid: number,
    fillHex: string,
    veinHex: string,
  ) => {
    apCtx.save();
    apCtx.translate(lx, ly);
    apCtx.rotate(rot);
    // Short petiole stem
    apCtx.strokeStyle = '#5c4b1e';
    apCtx.lineWidth = 2.6;
    apCtx.beginPath();
    apCtx.moveTo(-len * 0.12, 0);
    apCtx.lineTo(4, 0);
    apCtx.stroke();

    // Serrated leaf silhouette
    apCtx.fillStyle = fillHex;
    apCtx.beginPath();
    apCtx.moveTo(0, 0);
    const teeth = 8;
    for (let i = 1; i <= teeth; i++) {
      const t = i / (teeth + 1);
      const px = t * len;
      const envelope = Math.sin(Math.PI * Math.pow(t, 0.78));
      const py = -envelope * wid;
      apCtx.lineTo(px - len * 0.025, py * 0.88);
      apCtx.lineTo(px, py * 1.08);
    }
    apCtx.lineTo(len, 0);
    for (let i = teeth; i >= 1; i--) {
      const t = i / (teeth + 1);
      const px = t * len;
      const envelope = Math.sin(Math.PI * Math.pow(t, 0.78));
      const py = envelope * wid;
      apCtx.lineTo(px, py * 1.08);
      apCtx.lineTo(px - len * 0.025, py * 0.88);
    }
    apCtx.closePath();
    apCtx.fill();

    // Crisp central midrib + lateral veins
    apCtx.strokeStyle = veinHex;
    apCtx.lineWidth = 2.1;
    apCtx.beginPath();
    apCtx.moveTo(2, 0);
    apCtx.lineTo(len * 0.92, 0);
    apCtx.stroke();
    apCtx.lineWidth = 1.25;
    for (let v = 1; v <= 4; v++) {
      const vt = v / 5.2;
      const vx = vt * len;
      const vw = Math.sin(Math.PI * Math.pow(vt, 0.8)) * wid * 0.72;
      apCtx.beginPath();
      apCtx.moveTo(vx, 0);
      apCtx.lineTo(vx + len * 0.1, -vw);
      apCtx.moveTo(vx, 0);
      apCtx.lineTo(vx + len * 0.1, vw);
      apCtx.stroke();
    }
    apCtx.restore();
  };

  // Dark inner leaf layer -> rich green mid rosette -> bright sunlit serrated tips
  const appleLeafPalette = [
    { fill: '#174f1b', vein: 'rgba(130, 195, 70, 0.35)' },
    { fill: '#226b20', vein: 'rgba(155, 218, 82, 0.42)' },
    { fill: '#358d24', vein: 'rgba(182, 236, 98, 0.52)' },
    { fill: '#55ad2b', vein: 'rgba(212, 248, 128, 0.62)' },
  ];
  for (let i = 0; i < 42; i++) {
    const layer = i < 14 ? 0 : i < 28 ? 1 : i < 36 ? 2 : 3;
    const ang = i * 2.39996;
    const rad = layer === 0 ? 115 + (i % 4) * 18 : layer === 1 ? 82 + (i % 5) * 18 : 35 + (i % 4) * 26;
    const cx = 256 + Math.cos(ang) * rad;
    const cy = 256 + Math.sin(ang) * rad;
    const pal = appleLeafPalette[layer];
    const len = 76 + (i % 3) * 12;
    const wid = 26 + (i % 3) * 4;
    drawSerratedAppleLeaf(cx, cy, ang + ((i % 2) * 0.25 - 0.12), len, wid, pal.fill, pal.vein);
  }
  const appleLeafSpray = finalizeTexture(appleCanvas, aniso, true);

  // 20. Pine Radiating Needle Bough Spray Texture (512x512 alpha cutout)
  const [pineCanvas, pnCtx] = createCanvas(512, 512);
  pnCtx.clearRect(0, 0, 512, 512);

  const drawPineTwigSpray = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    needleCount: number,
    needleLen: number,
    bright: boolean,
  ) => {
    // Needle fascicles along twig
    const dx = ex - sx;
    const dy = ey - sy;
    const twigAngle = Math.atan2(dy, dx);
    for (let n = 0; n < needleCount; n++) {
      const t = n / Math.max(1, needleCount - 1);
      const bx = sx + dx * t;
      const by = sy + dy * t;
      const nLen = needleLen * (0.62 + Math.sin(Math.PI * Math.min(0.95, t * 0.9 + 0.1)) * 0.45);
      [-1, 1].forEach((side) => {
        for (let k = 0; k < 2; k++) {
          const spread = twigAngle + side * (0.42 + k * 0.34 + (n % 3) * 0.08);
          const nx = bx + Math.cos(spread) * nLen;
          const ny = by + Math.sin(spread) * nLen;
          const nGrad = pnCtx.createLinearGradient(bx, by, nx, ny);
          nGrad.addColorStop(0, bright ? '#1a5e25' : '#0f3d18');
          nGrad.addColorStop(0.55, bright ? '#2e8c33' : '#1b6427');
          nGrad.addColorStop(1, bright ? '#6bc943' : '#3d9936');
          pnCtx.strokeStyle = nGrad;
          pnCtx.lineWidth = bright ? 2.4 : 2.8;
          pnCtx.lineCap = 'round';
          pnCtx.beginPath();
          pnCtx.moveTo(bx, by);
          pnCtx.lineTo(nx, ny);
          pnCtx.stroke();
        }
      });
    }
    // Terminal fan at twig tip
    for (let f = -3; f <= 3; f++) {
      const spread = twigAngle + f * 0.19;
      const nx = ex + Math.cos(spread) * needleLen * 0.85;
      const ny = ey + Math.sin(spread) * needleLen * 0.85;
      pnCtx.strokeStyle = bright ? '#5cc23d' : '#2f8231';
      pnCtx.lineWidth = 2.2;
      pnCtx.beginPath();
      pnCtx.moveTo(ex, ey);
      pnCtx.lineTo(nx, ny);
      pnCtx.stroke();
    }
    // Woody brown pine branchlet spine
    pnCtx.strokeStyle = '#633819';
    pnCtx.lineWidth = 7.5;
    pnCtx.lineCap = 'round';
    pnCtx.beginPath();
    pnCtx.moveTo(sx, sy);
    pnCtx.lineTo(ex, ey);
    pnCtx.stroke();
    pnCtx.strokeStyle = '#8d562d';
    pnCtx.lineWidth = 2.4;
    pnCtx.beginPath();
    pnCtx.moveTo(sx, sy - 1.5);
    pnCtx.lineTo(ex, ey - 1.5);
    pnCtx.stroke();
  };

  // Fan of drooping pine boughs radiating from lower-center stalk outward
  drawPineTwigSpray(256, 470, 128, 295, 22, 74, false);
  drawPineTwigSpray(256, 470, 384, 295, 22, 74, false);
  drawPineTwigSpray(256, 460, 75, 210, 24, 72, false);
  drawPineTwigSpray(256, 460, 437, 210, 24, 72, false);
  drawPineTwigSpray(256, 455, 165, 115, 24, 70, true);
  drawPineTwigSpray(256, 455, 347, 115, 24, 70, true);
  drawPineTwigSpray(256, 465, 256, 95, 26, 76, true);
  const pineNeedleSpray = finalizeTexture(pineCanvas, aniso, true);

  // 21. Medieval Stone-Arched Wooden Door Textures (Single & Double + Split Double Leaves)
  const drawFallbackMedievalDoor = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isDouble: boolean,
  ) => {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    // Stone arch silhouette
    ctx.fillStyle = '#92887b';
    ctx.beginPath();
    ctx.moveTo(w * 0.04, h * 0.99);
    ctx.lineTo(w * 0.04, h * 0.40);
    ctx.quadraticCurveTo(w * 0.06, h * 0.08, w * 0.5, h * 0.02);
    ctx.quadraticCurveTo(w * 0.94, h * 0.08, w * 0.96, h * 0.40);
    ctx.lineTo(w * 0.96, h * 0.99);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3c352d';
    ctx.lineWidth = Math.max(3, w * 0.015);
    ctx.stroke();

    // Inner oak leaf
    ctx.fillStyle = '#733e1c';
    ctx.beginPath();
    ctx.moveTo(w * 0.16, h * 0.95);
    ctx.lineTo(w * 0.16, h * 0.42);
    ctx.quadraticCurveTo(w * 0.18, h * 0.16, w * 0.5, h * 0.10);
    ctx.quadraticCurveTo(w * 0.82, h * 0.16, w * 0.84, h * 0.42);
    ctx.lineTo(w * 0.84, h * 0.95);
    ctx.closePath();
    ctx.fill();

    // Plank lines + iron straps + brass/iron ring handles
    ctx.strokeStyle = '#331908';
    ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const px = w * (0.16 + (0.68 * i) / 6);
      ctx.beginPath();
      ctx.moveTo(px, h * 0.15);
      ctx.lineTo(px, h * 0.95);
      ctx.stroke();
    }
    ctx.fillStyle = '#2d2a29';
    [0.34, 0.56, 0.78].forEach((ry) => {
      ctx.fillRect(w * 0.16, h * ry, w * 0.68, h * 0.045);
    });
    if (isDouble) {
      ctx.fillRect(w * 0.485, h * 0.11, w * 0.03, h * 0.84);
      ctx.strokeStyle = '#474340';
      ctx.lineWidth = Math.max(4, w * 0.018);
      ctx.beginPath();
      ctx.arc(w * 0.41, h * 0.60, w * 0.045, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w * 0.59, h * 0.60, w * 0.045, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#474340';
      ctx.lineWidth = Math.max(4, w * 0.022);
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.59, w * 0.055, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  const [doorSingleCanvas, dsCtx] = createCanvas(512, 768);
  drawFallbackMedievalDoor(dsCtx, 512, 768, false);
  const medievalDoorSingle = finalizeTexture(doorSingleCanvas, aniso, true);
  medievalDoorSingle.wrapS = THREE.ClampToEdgeWrapping;
  medievalDoorSingle.wrapT = THREE.ClampToEdgeWrapping;

  const [doorDoubleCanvas, ddCtx] = createCanvas(640, 768);
  drawFallbackMedievalDoor(ddCtx, 640, 768, true);
  const medievalDoorDouble = finalizeTexture(doorDoubleCanvas, aniso, true);
  medievalDoorDouble.wrapS = THREE.ClampToEdgeWrapping;
  medievalDoorDouble.wrapT = THREE.ClampToEdgeWrapping;

  const drawCleanOakLeaf = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    isRightLeaf: boolean,
  ) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#5a2d12');
    grad.addColorStop(0.5, '#7a421e');
    grad.addColorStop(1, '#522810');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Rich vertical wood planks & dark plank seams
    const plankCount = 5;
    const pw = w / plankCount;
    for (let p = 0; p < plankCount; p++) {
      const px = p * pw;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(255,210,165,0.06)' : 'rgba(20,8,2,0.08)';
      ctx.fillRect(px + 2, 0, pw - 4, h);
      ctx.fillStyle = '#261206';
      ctx.fillRect(px, 0, 3, h);
    }
    // Fine wood grain lines
    ctx.strokeStyle = 'rgba(32,14,5,0.22)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 22; g++) {
      const gx = ((g * 37 + 13) % (w - 16)) + 8;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 3, h * 0.35, gx - 3, h * 0.68, gx, h);
      ctx.stroke();
    }

    // Center meeting stile iron trim on inner edge
    const meetX = isRightLeaf ? 0 : w - 18;
    ctx.fillStyle = '#252427';
    ctx.fillRect(meetX, 0, 18, h);
    ctx.fillStyle = '#47464b';
    for (let ry = 28; ry < h - 20; ry += 56) {
      ctx.beginPath();
      ctx.arc(meetX + 9, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Three wrought-iron horizontal hinge straps with forged pointed tips & rivets
    [0.20, 0.50, 0.80].forEach((ry) => {
      const sy = Math.round(h * ry);
      ctx.fillStyle = '#232328';
      ctx.fillRect(isRightLeaf ? 16 : 6, sy - 16, w - 22, 32);
      ctx.fillStyle = '#3a3a42';
      ctx.fillRect(isRightLeaf ? 16 : 6, sy - 13, w - 22, 6);
      for (let rx = 28; rx < w - 24; rx += 48) {
        ctx.fillStyle = '#52525b';
        ctx.beginPath();
        ctx.arc(rx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Iron ring knocker & keyhole plate
    const ringX = isRightLeaf ? w * 0.34 : w * 0.66;
    const ringY = h * 0.50;
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(ringX, ringY + 18, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ringX - 2, ringY + 16, 22, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#27272a';
    ctx.fillRect(ringX - 11, h * 0.64 - 18, 22, 36);
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(ringX, h * 0.64 - 5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(ringX - 2.5, h * 0.64 - 2, 5, 13);
  };

  const [doorLeafLCanvas, ddlCtx] = createCanvas(256, 512);
  drawCleanOakLeaf(ddlCtx, 256, 512, false);
  const medievalDoorDoubleLeft = finalizeTexture(doorLeafLCanvas, aniso, true);
  medievalDoorDoubleLeft.wrapS = THREE.ClampToEdgeWrapping;
  medievalDoorDoubleLeft.wrapT = THREE.ClampToEdgeWrapping;

  const [doorLeafRCanvas, ddrCtx] = createCanvas(256, 512);
  drawCleanOakLeaf(ddrCtx, 256, 512, true);
  const medievalDoorDoubleRight = finalizeTexture(doorLeafRCanvas, aniso, true);
  medievalDoorDoubleRight.wrapS = THREE.ClampToEdgeWrapping;
  medievalDoorDoubleRight.wrapT = THREE.ClampToEdgeWrapping;

  const keyExteriorWhiteToAlpha = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const total = w * h;
    const visited = new Uint8Array(total);
    const cleared = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qh = 0;
    let qt = 0;

    const isBgPixel = (idx: number) => {
      const o = idx * 4;
      if (d[o + 3] < 24) return true;
      const r = d[o];
      const g = d[o + 1];
      const b = d[o + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      return minC >= 220 && maxC - minC <= 28;
    };

    const enqueue = (idx: number) => {
      if (idx < 0 || idx >= total || visited[idx]) return;
      if (!isBgPixel(idx)) return;
      visited[idx] = 1;
      cleared[idx] = 1;
      queue[qt++] = idx;
    };

    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      enqueue(y * w);
      enqueue(y * w + (w - 1));
    }

    while (qh < qt) {
      const cur = queue[qh++];
      const cx = cur % w;
      const cy = (cur / w) | 0;
      if (cx > 0) enqueue(cur - 1);
      if (cx < w - 1) enqueue(cur + 1);
      if (cy > 0) enqueue(cur - w);
      if (cy < h - 1) enqueue(cur + w);
    }

    // Defringe anti-aliased bright halo pixels directly touching cleared background
    const defringe = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      if (cleared[i]) continue;
      const o = i * 4;
      const minC = Math.min(d[o], d[o + 1], d[o + 2]);
      const maxC = Math.max(d[o], d[o + 1], d[o + 2]);
      if (minC < 194 || maxC - minC > 34) continue;
      const cx = i % w;
      const cy = (i / w) | 0;
      if (
        (cx > 0 && cleared[i - 1]) ||
        (cx < w - 1 && cleared[i + 1]) ||
        (cy > 0 && cleared[i - w]) ||
        (cy < h - 1 && cleared[i + w])
      ) {
        defringe[i] = 1;
      }
    }

    for (let i = 0; i < total; i++) {
      const cx = i % w;
      const cy = (i / w) | 0;
      const isOuterMargin = cx < 3 || cx >= w - 3 || cy < 3 || cy >= h - 2;
      if (cleared[i] || defringe[i] || isOuterMargin) {
        d[i * 4 + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  };

  imgLoader.load(
    '/assets/aistudio/Orta__sr_da__ta_l__qap_lar_9edde2a1.png',
    (img) => {
      const iw = img.width;
      const ih = img.height;
      const [srcCanvas, srcCtx] = createCanvas(iw, ih);
      srcCtx.drawImage(img, 0, 0, iw, ih);
      const srcData = srcCtx.getImageData(0, 0, iw, ih).data;

      const isWhiteCol = (x: number) => {
        for (let y = 0; y < ih; y++) {
          const o = (y * iw + x) * 4;
          const minC = Math.min(srcData[o], srcData[o + 1], srcData[o + 2]);
          const maxC = Math.max(srcData[o], srcData[o + 1], srcData[o + 2]);
          if (srcData[o + 3] > 20 && (minC < 236 || maxC - minC > 24)) {
            return false;
          }
        }
        return true;
      };

      // Locate longest pure-white separator column gap between left single door & right double door
      const xStart = Math.floor(iw * 0.30);
      const xEnd = Math.floor(iw * 0.48);
      let bestRunStart = Math.floor(iw * 0.39);
      let bestRunLen = 0;
      let curRunStart = -1;
      for (let x = xStart; x <= xEnd; x++) {
        if (isWhiteCol(x)) {
          if (curRunStart < 0) curRunStart = x;
          const len = x - curRunStart + 1;
          if (len > bestRunLen) {
            bestRunLen = len;
            bestRunStart = curRunStart;
          }
        } else {
          curRunStart = -1;
        }
      }
      const splitX = bestRunLen > 0 ? Math.floor(bestRunStart + bestRunLen * 0.5) : Math.floor(iw * 0.39);

      const fitCropToCanvas = (
        sx: number,
        sw: number,
        dstCtx: CanvasRenderingContext2D,
        dw: number,
        dh: number,
        tex: THREE.CanvasTexture,
      ) => {
        // Compute tight bounding box of non-white pixels strictly inside [sx .. sx + sw)
        let minX = sx + sw;
        let maxX = sx - 1;
        let minY = ih;
        let maxY = -1;
        for (let y = 0; y < ih; y++) {
          for (let x = sx; x < sx + sw; x++) {
            const o = (y * iw + x) * 4;
            if (srcData[o + 3] < 20) continue;
            const minC = Math.min(srcData[o], srcData[o + 1], srcData[o + 2]);
            const maxC = Math.max(srcData[o], srcData[o + 1], srcData[o + 2]);
            if (minC >= 232 && maxC - minC <= 26) continue;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
        const bx = minX <= maxX ? minX : sx;
        const bw = minX <= maxX ? maxX - minX + 1 : sw;
        const by = minY <= maxY ? minY : 0;
        const bh = minY <= maxY ? maxY - minY + 1 : ih;

        const padX = 8;
        const padTop = 8;
        const padBot = 4;
        dstCtx.clearRect(0, 0, dw, dh);
        dstCtx.fillStyle = '#ffffff';
        dstCtx.fillRect(0, 0, dw, dh);
        const availW = dw - padX * 2;
        const availH = dh - padTop - padBot;
        const scale = Math.min(availW / bw, availH / bh);
        const drawW = bw * scale;
        const drawH = bh * scale;
        const ox = (dw - drawW) * 0.5;
        const oy = dh - padBot - drawH;
        dstCtx.drawImage(srcCanvas, bx, by, bw, bh, ox, oy, drawW, drawH);
        keyExteriorWhiteToAlpha(dstCtx, dw, dh);
        tex.needsUpdate = true;
      };

      fitCropToCanvas(0, splitX, dsCtx, doorSingleCanvas.width, doorSingleCanvas.height, medievalDoorSingle);
      fitCropToCanvas(splitX, iw - splitX, ddCtx, doorDoubleCanvas.width, doorDoubleCanvas.height, medievalDoorDouble);
    },
  );

  return {
    woodPlank,
    woodBump,
    woodWalkway,
    palmBark,
    palmBarkBump,
    stoneRuin,
    stoneBump,
    sidewalkStone,
    sidewalkBump,
    terrainGrass,
    terrainGrassByLevel,
    wetGrassByLevel,
    sandShore,
    sandShoreByLevel,
    wetSandByLevel,
    dirtRoadDryByLevel,
    dirtRoadWetByLevel,
    sandBump,
    get terrainGrassHigh() {
      return terrainGrassByLevel.extra;
    },
    get sandShoreHigh() {
      return sandShoreByLevel.ultra;
    },
    onHighTexturesLoaded: (cb: () => void) => {
      highListeners.push(cb);
      ensureHighSandLoaded();
      if (highSandTex) cb();
    },
    waterSurface,
    cloudSprite,
    stoneRoad,
    stoneRoadBump,
    rockSurface,
    valatineAtlas,
    portalSwirl,
    contactShadow,
    runeHalo,
    bushFoliage,
    treeBark,
    treeBarkBump,
    acaciaLeafSpray,
    appleLeafSpray,
    pineNeedleSpray,
    medievalDoorSingle,
    medievalDoorDouble,
    medievalDoorDoubleLeft,
    medievalDoorDoubleRight,
    createNameplateTexture,
    getSharedTextures: () => {
      const shared = new Set<THREE.Texture>([
        woodPlank,
        woodBump,
        woodWalkway,
        palmBark,
        palmBarkBump,
        stoneRuin,
        stoneBump,
        sidewalkStone,
        sidewalkBump,
        sandBump,
        waterSurface,
        cloudSprite,
        stoneRoad,
        stoneRoadBump,
        rockSurface,
        valFace,
        valHoodieBody,
        valDenim,
        valSneaker,
        valHair,
        portalSwirl,
        contactShadow,
        runeHalo,
        bushFoliage,
        treeBark,
        treeBarkBump,
        acaciaLeafSpray,
        appleLeafSpray,
        pineNeedleSpray,
        medievalDoorSingle,
        medievalDoorDouble,
        medievalDoorDoubleLeft,
        medievalDoorDoubleRight,
      ]);
      for (let i = 0; i < createdTierTextures.length; i++) {
        shared.add(createdTierTextures[i]);
      }
      if (highSandTex) shared.add(highSandTex);
      if (sandImgTex) shared.add(sandImgTex);
      return shared;
    },
    dispose: () => {
      woodPlank.dispose();
      woodBump.dispose();
      woodWalkway.dispose();
      palmBark.dispose();
      palmBarkBump.dispose();
      stoneRuin.dispose();
      stoneBump.dispose();
      sidewalkStone.dispose();
      sidewalkBump.dispose();
      createdTierTextures.forEach((t) => t.dispose());
      createdTierTextures.length = 0;
      sandBump.dispose();
      sandImgTex?.dispose();
      waterSurface.dispose();
      cloudSprite.dispose();
      stoneRoad.dispose();
      stoneRoadBump.dispose();
      rockSurface.dispose();
      valFace.dispose();
      valHoodieBody.dispose();
      valDenim.dispose();
      valSneaker.dispose();
      valHair.dispose();
      portalSwirl.dispose();
      contactShadow.dispose();
      runeHalo.dispose();
      bushFoliage.dispose();
      treeBark.dispose();
      treeBarkBump.dispose();
      acaciaLeafSpray.dispose();
      appleLeafSpray.dispose();
      pineNeedleSpray.dispose();
      medievalDoorSingle.dispose();
      medievalDoorDouble.dispose();
      medievalDoorDoubleLeft.dispose();
      medievalDoorDoubleRight.dispose();
      dynamicTextures.forEach((t) => t.dispose());
      dynamicTextures.length = 0;
    },
  };
}

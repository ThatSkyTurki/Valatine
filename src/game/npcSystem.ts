import * as THREE from 'three';
import { resolveNpcHorizontalCollisions, type CylinderCollider, type WorldCollider } from './collision';
import { getLocale, type GameLanguage } from './i18n';
import type { BeeFolkRig, FishingBoatRig } from './models';
import type { ActiveNpcTalker, NearbyNpcChat } from './types';

export interface BenchSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  isCafeSeat?: boolean;
  isConcertSeat?: boolean;
  isWideBench?: boolean;
  colliderId?: string;
  occupiedBy: string | null;
  companionOccupiedBy?: string | null;
  permissionGrantedBy?: string | null;
}

export interface BeachTowelSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  occupiedBy: string | null;
}

export interface HouseHomeSpot {
  residentName: string;
  insideX: number;
  insideZ: number;
  doorApproachX: number;
  doorApproachZ: number;
  y: number;
  stemColliderId?: string;
  doorPivot?: THREE.Group;
  doorOpenAmount?: number;
}

export interface SailboatSlot {
  id: string;
  rig: FishingBoatRig;
  collider: CylinderCollider;
  dockX: number;
  dockZ: number;
  dockYaw: number;
  boardX: number;
  boardZ: number;
  seaX: number;
  seaZ: number;
  currentX: number;
  currentZ: number;
  currentYaw: number;
  occupiedBy: string | null;
}

export interface ConcertCoordinator {
  stageX: number;
  stageZ: number;
  active: boolean;
  timer: number;
  singerId: string | null;
  pianistId: string | null;
}

export type BeeNpcState =
  | 'wander'
  | 'go_home'
  | 'in_home'
  | 'go_bench'
  | 'sit_bench'
  | 'go_beach'
  | 'sunbathe'
  | 'go_chat'
  | 'chat'
  | 'go_play'
  | 'play'
  | 'go_pier'
  | 'sail_out'
  | 'fish_at_sea'
  | 'sail_back'
  | 'go_concert_stage'
  | 'concert_perform'
  | 'exit_concert_stage'
  | 'go_concert_watch'
  | 'concert_watch'
  | 'exit_concert_seat'
  | 'go_vendor_chat'
  | 'vendor_chat'
  | 'talk_player'
  | 'stationary_vendor';

export type ConcertStagePhase =
  | 'aisle'
  | 'to_stairs'
  | 'climb_step'
  | 'climb_deck'
  | 'bypass_mic'
  | 'to_spot'
  | 'exit_bypass_mic'
  | 'exit_deck_edge'
  | 'exit_step_down'
  | 'exit_ground';

export interface BeeNpcAgent {
  id: string;
  name: string;
  role: string;
  rig: BeeFolkRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: BeeNpcState;
  timer: number;
  stateDuration?: number;
  targetX: number;
  targetZ: number;
  walkPhase: number;
  home?: HouseHomeSpot;
  targetBench?: BenchSpot;
  benchWaypointDone?: boolean;
  benchPhase?: 'to_aisle_entry' | 'along_aisle' | 'to_seat' | 'exit_aisle' | 'exit_clear';
  exitBenchColliderId?: string;
  exitBenchZ?: number;
  lastMoveCheckX?: number;
  lastMoveCheckZ?: number;
  stuckTimer?: number;
  targetTowel?: BeachTowelSpot;
  targetBoat?: SailboatSlot;
  concertRole?: 'singer' | 'pianist' | 'audience';
  concertStagePhase?: ConcertStagePhase;
  partnerId?: string;
  playSide?: -1 | 1;
  chatExchangeIdx?: number;
  vendorChatIdx?: number;
  benchReplyTimer?: number;
  vendorKind?: 'cafe' | 'shop';
  vendorHomeYaw?: number;
  vendorTalkTimer?: number;
  vendorTalkPartnerId?: string;
  vendorTarget?: 'cafe' | 'shop';
  vendorStage?: 'enter_door' | 'to_counter' | 'exit_door';
  dialogueLines: string[];
  lineCursor: number;
  disabled?: boolean;
}

export interface VendorVisitSpot {
  doorX: number;
  doorZ: number;
  spotX: number;
  spotZ: number;
  vendorId: string;
}

export interface TownActivityWorld {
  npcs: BeeNpcAgent[];
  benches: BenchSpot[];
  towels: BeachTowelSpot[];
  homes: HouseHomeSpot[];
  sailboats: SailboatSlot[];
  concert: ConcertCoordinator;
  colliders?: WorldCollider[];
  playBall: THREE.Mesh;
  playCenter: { x: number; z: number };
  waypoints: { x: number; z: number }[];
  vendorSpots?: {
    cafe: VendorVisitSpot;
    shop: VendorVisitSpot;
  };
}

export const RESIDENT_DIALOGUES: Record<string, string[]> = {
  Balca: [
    'Hoş geldin Valatine! Yaşam Kasabası’nın sıcak ahşap yolları sana da huzur verdi mi?',
    'Sabahları Mantar Kafe’den taze kahve alıp limandaki balıkçı teknelerini izlemek harika!',
    'Meydandaki büyük arı heykeli kasabamızın kalbidir; gökyüzünden gelenleri koruduğuna inanırız.',
  ],
  Polen: [
    'Merhaba Valatine! Kıyafet dükkanımızda yeni yazlık elbiseler var, sahilden 1 deniz kabuğu toplayıp alabilirsin!',
    'Öğleden sonra sahile inip kumsalda biraz güneşlenmeyi planlıyorum.',
    'Bu kasabada herkes komşusunun kapısını çalıp sohbet eder, hiç yabancı hissetmezsin.',
  ],
  Vızvız: [
    'Hey Valatine! Limandan teknelerle açılıp balık tutuyoruz, istersen iskeleden izleyebilirsin!',
    'Bazen sahilde arkadaşlarla top oynuyoruz, istersen sen de yanımıza katıl.',
    'Burada denize girince kimse üşümez, turkuaz sular hep ılık ve berraktır!',
  ],
  Mimoza: [
    'Selam tatlım! Saçların rüzgarda çok güzel dalgalanıyor, buraya çok yakıştın.',
    'Sahildeki renkli deniz kabuklarını toplayıp Yaşam Butiği’nde harika kıyafetlerle takas edebilirsin!',
    'Konser sahnesinde akşamları tatlı melodiler yankılanır, meydan ışıl ışıl olur.',
  ],
  Papatya: [
    'Merhaba Valatine! Adım Papatya, posta kutumu kapının önünde görmüşsündür.',
    'Mantar Kafe’nin buz gibi limonatası sıcakta harika gidiyor!',
    'Bazen banklara oturup konser alanını izler, martıların sesini dinlerim.',
  ],
  Zefir: [
    'Güzel bir gün değil mi Valatine? Az sonra ben de tekneyle denize açılıp balık yakalayacağım.',
    'Tepeden inen kıvrımlı ahşap merdivenlerden kasabamız tablo gibi görünür.',
    'Gökyüzündeki arkadaşını aradığını duydum; kalbin ferah olsun, yollar elbet kesişir.',
  ],
  Kovan: [
    'Hoş geldin Valatine! Kıyafetlerin şık ama sahil terzimiz 1 deniz kabuğu karşılığında harika renkler dikiyor.',
    'Konser başladığında sahnenin önündeki banklara oturup şarkılara eşlik ediyoruz!',
    'Kumsaldaki palmiyelerin gölgesi ve uçan martılar öğle sıcağına neşe katıyor.',
  ],
  Çiğdem: [
    'Selam Valatine! Bugün kumsalda biraz oyun oynadık, çok eğlenceliydi!',
    'Yüzmek istersen doğrudan sahilden suya koşabilirsin, dalgalar çok yumuşak.',
    'Evimin önündeki posta kutusuna bak, ismimi oraya özenle yazdık!',
  ],
  Tarçın: [
    'Merhaba gezgin! Yaşam Kasabası’na gökyüzünden bir kapıdan geldiğin söyleniyor, ne büyüleyici!',
    'Banklarda oturup dinlenmeyi unutma, kasaba telaşsız yaşamayı sever.',
    'Kahve kokusunu takip edersen doğruca Mantar Kafe’ye varırsın!',
  ],
  Şeker: [
    'Mantar Kafe’ye hoş geldin Valatine! Taze çekilmiş kahve ya da buzlu limonata ister misin?',
    'Tezgahın önünde ya da masalarda otururken dilediğin içeceği sipariş edebilirsin!',
  ],
  İpek: [
    'Yaşam Butiği’ne hoş geldin Valatine! Sahilden toplayacağın 1 deniz kabuğu ile yeni bir kıyafet seçebilirsin!',
    'İstersen Mercan Yazlık, istersen Bal Çiçeği ya da Lavanta… Seçtiğin anda üzerinde!',
  ],
};

export function getBenchSeatXZ(
  bench: BenchSpot,
  side: 'center' | 'npc' | 'player',
): { x: number; z: number } {
  if (!bench.isWideBench || side === 'center') {
    return { x: bench.x, z: bench.z };
  }
  const offset = side === 'npc' ? -0.38 : 0.38;
  const rx = Math.cos(bench.yaw);
  const rz = -Math.sin(bench.yaw);
  return {
    x: bench.x + rx * offset,
    z: bench.z + rz * offset,
  };
}

function getBenchApproachXZ(bench: BenchSpot, dist = 0.54): { x: number; z: number } {
  // Cafe patio chairs face -Z into their table collider, and concert benches are backless facing -Z toward stage;
  // approaching/exiting from -forward keeps NPCs clear of tables and between-row overlaps.
  const sign = bench.isCafeSeat || bench.isConcertSeat ? -1 : 1;
  return {
    x: bench.x + Math.sin(bench.yaw) * dist * sign,
    z: bench.z + Math.cos(bench.yaw) * dist * sign,
  };
}

export function grantBenchPermission(
  world: TownActivityWorld,
  npcId: string,
): BeeNpcAgent | null {
  const npc = world.npcs.find((n) => n.id === npcId);
  if (!npc || !npc.targetBench) return null;
  if (npc.state !== 'sit_bench' && npc.state !== 'concert_watch') return null;

  npc.timer = Math.max(npc.timer, 15.0);
  npc.benchReplyTimer = 3.2;
  npc.targetBench.permissionGrantedBy = npc.id;
  return npc;
}

export function getNearbyNpcConversation(
  world: TownActivityWorld,
  playerX: number,
  playerZ: number,
  elapsed: number,
  lang: GameLanguage,
): NearbyNpcChat | null {
  const t = getLocale(lang);
  const byId = new Map<string, BeeNpcAgent>();
  for (let i = 0; i < world.npcs.length; i++) {
    byId.set(world.npcs[i].id, world.npcs[i]);
  }

  let best: NearbyNpcChat | null = null;
  let bestDist = 8.5;

  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.disabled) continue;
    if (npc.state === 'chat' && npc.partnerId) {
      const partner = byId.get(npc.partnerId);
      if (!partner || partner.disabled || partner.state !== 'chat' || npc.id > partner.id) continue;

      const midX = (npc.x + partner.x) * 0.5;
      const midZ = (npc.z + partner.z) * 0.5;
      const dist = Math.hypot(playerX - midX, playerZ - midZ);
      if (dist < bestDist) {
        bestDist = dist;
        const pairList = t.npcPairChats;
        const idx = (npc.chatExchangeIdx ?? 0) % pairList.length;
        const pair = pairList[idx];
        const activeTurn: 'A' | 'B' = Math.floor(elapsed / 3.2) % 2 === 0 ? 'A' : 'B';
        best = {
          id: `pair_${npc.id}_${partner.id}_${idx}`,
          speakerA: npc.name,
          speakerB: partner.name,
          textA: pair.textA,
          textB: pair.textB,
          activeTurn,
        };
      }
    } else if (npc.state === 'vendor_chat' && npc.vendorTarget && world.vendorSpots) {
      const spot = world.vendorSpots[npc.vendorTarget];
      const vendor = byId.get(spot.vendorId);
      if (!vendor) continue;
      const midX = (npc.x + vendor.x) * 0.5;
      const midZ = (npc.z + vendor.z) * 0.5;
      const dist = Math.hypot(playerX - midX, playerZ - midZ);
      if (dist < bestDist) {
        bestDist = dist;
        const list = t.vendorChats[npc.vendorTarget];
        const idx = (npc.vendorChatIdx ?? 0) % list.length;
        const pair = list[idx];
        const activeTurn: 'A' | 'B' = Math.floor(elapsed / 3.2) % 2 === 0 ? 'A' : 'B';
        best = {
          id: `vchat_${npc.id}_${vendor.id}_${idx}`,
          speakerA: npc.name,
          speakerB: vendor.name,
          textA: pair.textA,
          textB: pair.textB,
          activeTurn,
        };
      }
    }
  }

  return best;
}

export function getActiveNpcTalkers(
  world: TownActivityWorld,
  elapsed: number,
  lang: GameLanguage,
): ActiveNpcTalker[] {
  const t = getLocale(lang);
  const byId = new Map<string, BeeNpcAgent>();
  for (let i = 0; i < world.npcs.length; i++) {
    byId.set(world.npcs[i].id, world.npcs[i]);
  }
  const out: ActiveNpcTalker[] = [];
  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.disabled) continue;
    if (npc.state === 'chat' && npc.partnerId) {
      const partner = byId.get(npc.partnerId);
      if (!partner || partner.disabled || partner.state !== 'chat' || npc.id > partner.id) continue;
      const pairList = t.npcPairChats;
      const idx = (npc.chatExchangeIdx ?? 0) % pairList.length;
      const pair = pairList[idx];
      const activeTurn: 'A' | 'B' = Math.floor(elapsed / 3.2) % 2 === 0 ? 'A' : 'B';
      if (activeTurn === 'A') {
        out.push({
          id: `pair_${npc.id}_${partner.id}_${idx}_A`,
          speaker: npc.name,
          text: pair.textA,
          x: npc.x,
          y: npc.y + 1.56,
          z: npc.z,
          tone: 'amber',
        });
      } else {
        out.push({
          id: `pair_${npc.id}_${partner.id}_${idx}_B`,
          speaker: partner.name,
          text: pair.textB,
          x: partner.x,
          y: partner.y + 1.56,
          z: partner.z,
          tone: 'teal',
        });
      }
    } else if (npc.state === 'vendor_chat' && npc.vendorTarget && world.vendorSpots) {
      const spot = world.vendorSpots[npc.vendorTarget];
      const vendor = byId.get(spot.vendorId);
      if (!vendor) continue;
      const list = t.vendorChats[npc.vendorTarget];
      const idx = (npc.vendorChatIdx ?? 0) % list.length;
      const pair = list[idx];
      const activeTurn: 'A' | 'B' = Math.floor(elapsed / 3.2) % 2 === 0 ? 'A' : 'B';
      if (activeTurn === 'A') {
        out.push({
          id: `vchat_${npc.id}_${vendor.id}_${idx}_A`,
          speaker: npc.name,
          text: pair.textA,
          x: npc.x,
          y: npc.y + 1.56,
          z: npc.z,
          tone: 'amber',
        });
      } else {
        out.push({
          id: `vchat_${npc.id}_${vendor.id}_${idx}_B`,
          speaker: vendor.name,
          text: pair.textB,
          x: vendor.x,
          y: vendor.y + 1.56,
          z: vendor.z,
          tone: 'teal',
        });
      }
    }
  }
  return out;
}

function releaseClaims(npc: BeeNpcAgent, world?: TownActivityWorld): void {
  if (npc.targetBench && npc.targetBench.occupiedBy === npc.id) {
    npc.targetBench.occupiedBy = null;
    if (npc.targetBench.permissionGrantedBy === npc.id) {
      npc.targetBench.permissionGrantedBy = null;
    }
  }
  npc.targetBench = undefined;
  npc.benchWaypointDone = false;
  npc.benchPhase = undefined;
  npc.exitBenchColliderId = undefined;
  npc.exitBenchZ = undefined;
  npc.stuckTimer = 0;
  npc.benchReplyTimer = 0;

  if (npc.targetTowel && npc.targetTowel.occupiedBy === npc.id) {
    npc.targetTowel.occupiedBy = null;
  }
  npc.targetTowel = undefined;

  if (npc.targetBoat && npc.targetBoat.occupiedBy === npc.id) {
    if (npc.state === 'go_pier') {
      npc.targetBoat.occupiedBy = null;
    }
  }
  if (npc.state === 'go_pier') {
    npc.targetBoat = undefined;
  }

  if (world) {
    if (world.concert.singerId === npc.id) world.concert.singerId = null;
    if (world.concert.pianistId === npc.id) world.concert.pianistId = null;
  }
  npc.concertRole = undefined;
  npc.concertStagePhase = undefined;
}

function setupConcertBenchApproach(
  npc: BeeNpcAgent,
  seat: BenchSpot,
  world: TownActivityWorld,
): void {
  const stageX = world.concert.stageX;
  const stageZ = world.concert.stageZ;
  const app = getBenchApproachXZ(seat, 0.78);
  npc.targetBench = seat;

  if (!seat.isConcertSeat) {
    npc.benchPhase = 'to_seat';
    npc.benchWaypointDone = true;
    npc.targetX = app.x;
    npc.targetZ = app.z;
    return;
  }

  const inCenterAisle =
    Math.abs(npc.x - stageX) <= 0.8 && npc.z >= stageZ + 3.9 && npc.z <= stageZ + 10.6;
  const inSameRowCorridor =
    Math.abs(npc.z - app.z) <= 0.42 &&
    ((app.x < stageX && npc.x <= stageX + 0.6) || (app.x > stageX && npc.x >= stageX - 0.6));

  if (inSameRowCorridor) {
    npc.benchPhase = 'to_seat';
    npc.benchWaypointDone = true;
    npc.targetX = app.x;
    npc.targetZ = app.z;
  } else if (inCenterAisle) {
    npc.benchPhase = 'along_aisle';
    npc.benchWaypointDone = false;
    npc.targetX = stageX;
    npc.targetZ = app.z;
  } else {
    npc.benchPhase = 'to_aisle_entry';
    npc.benchWaypointDone = false;
    npc.targetX = stageX;
    npc.targetZ = npc.z < stageZ + 4.4 ? stageZ + 4.05 : stageZ + 10.0;
  }
}

function beginConcertSeatExit(
  npc: BeeNpcAgent,
  world: TownActivityWorld,
  groundHeightAt: (x: number, z: number) => number,
): void {
  const bench = npc.targetBench;
  if (!bench) {
    pickNextBehavior(npc, world);
    return;
  }
  if (bench.occupiedBy === npc.id) {
    bench.occupiedBy = null;
    if (bench.permissionGrantedBy === npc.id) {
      bench.permissionGrantedBy = null;
    }
  }
  const exitPos = getBenchApproachXZ(bench, 0.78);
  npc.x = exitPos.x;
  npc.z = exitPos.z;
  npc.y = groundHeightAt(npc.x, npc.z);
  npc.exitBenchColliderId = bench.colliderId;
  npc.exitBenchZ = exitPos.z;
  npc.targetBench = undefined;
  npc.benchWaypointDone = false;
  npc.benchReplyTimer = 0;
  npc.concertRole = undefined;
  npc.state = 'exit_concert_seat';
  npc.benchPhase = 'exit_aisle';
  npc.targetX = world.concert.stageX;
  npc.targetZ = exitPos.z;
  npc.timer = 12.0;
  npc.stuckTimer = 0;
}

function resetNpcLimbs(rig: BeeFolkRig): void {
  rig.pelvisGroup.position.set(0, 0.28, 0);
  rig.pelvisGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftArmPivot.rotation.set(0, 0, -0.14);
  rig.rightArmPivot.rotation.set(0, 0, 0.14);
  rig.leftLegPivot.rotation.set(0, 0, 0);
  rig.rightLegPivot.rotation.set(0, 0, 0);
  if (rig.coffeeCup) rig.coffeeCup.visible = false;
  if (rig.teaGlass) rig.teaGlass.visible = false;
  if (rig.lemonadeGlass) rig.lemonadeGlass.visible = false;
  if (rig.forkProp) rig.forkProp.visible = false;
}

const _npcColPos = { x: 0, y: 0, z: 0 };

function moveToward(
  npc: BeeNpcAgent,
  tx: number,
  tz: number,
  speed: number,
  dt: number,
  groundHeightAt: (x: number, z: number) => number,
  world?: TownActivityWorld,
  useGroundHeight = true,
  ignoreHouseStemId?: string,
  ignoreBenchColId?: string,
  steeringSign = 1,
): boolean {
  const dx = tx - npc.x;
  const dz = tz - npc.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.22) {
    return true;
  }

  const prevX = npc.x;
  const prevZ = npc.z;
  const step = Math.min(dist, speed * dt);
  npc.x += (dx / dist) * step;
  npc.z += (dz / dist) * step;
  if (useGroundHeight) {
    npc.y = groundHeightAt(npc.x, npc.z);
  }

  if (world?.colliders && world.colliders.length > 0) {
    _npcColPos.x = npc.x;
    _npcColPos.y = npc.y;
    _npcColPos.z = npc.z;
    const hit = resolveNpcHorizontalCollisions(
      _npcColPos,
      world.colliders,
      0.32,
      1.3,
      ignoreHouseStemId,
      ignoreBenchColId,
    );
    npc.x = _npcColPos.x;
    npc.z = _npcColPos.z;
    if (hit) {
      // Tangential detour assist so Bee-Folk walk smoothly around statues/benches/lamps instead of snagging head-on
      const moved = Math.hypot(npc.x - prevX, npc.z - prevZ);
      if (moved < step * 0.35) {
        const perpX = (-dz / dist) * steeringSign;
        const perpZ = (dx / dist) * steeringSign;
        _npcColPos.x = npc.x + perpX * step * 0.85;
        _npcColPos.z = npc.z + perpZ * step * 0.85;
        resolveNpcHorizontalCollisions(
          _npcColPos,
          world.colliders,
          0.32,
          1.3,
          ignoreHouseStemId,
          ignoreBenchColId,
        );
        npc.x = _npcColPos.x;
        npc.z = _npcColPos.z;
      }
      if (useGroundHeight) {
        npc.y = groundHeightAt(npc.x, npc.z);
      }
    }
  }

  const desiredYaw = Math.atan2(dx, dz);
  let diff = desiredYaw - npc.yaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  npc.yaw += diff * (1 - Math.exp(-9 * dt));
  return false;
}

function pickNextBehavior(npc: BeeNpcAgent, world: TownActivityWorld, isRaining = false): void {
  releaseClaims(npc, world);
  npc.partnerId = undefined;
  npc.rig.root.visible = true;

  // In rain: ~45% of villagers hurry home to shelter, others visit cafe/shop or stroll with umbrellas
  if (isRaining && npc.home && Math.random() < 0.45) {
    npc.state = 'go_home';
    npc.targetX = npc.home.doorApproachX;
    npc.targetZ = npc.home.doorApproachZ;
    npc.timer = 22;
    return;
  }

  // Prioritize joining live concert if roles or audience seats are open (skip in rain)
  if (world.concert.active && !isRaining) {
    if (!world.concert.singerId) {
      world.concert.singerId = npc.id;
      npc.concertRole = 'singer';
      npc.concertStagePhase =
        npc.z > world.concert.stageZ + 4.3 && Math.abs(npc.x - world.concert.stageX) > 0.75
          ? 'aisle'
          : 'to_stairs';
      npc.state = 'go_concert_stage';
      npc.targetX = world.concert.stageX;
      npc.targetZ =
        npc.concertStagePhase === 'aisle'
          ? Math.max(world.concert.stageZ + 4.15, Math.min(npc.z, world.concert.stageZ + 8.8))
          : world.concert.stageZ + 4.05;
      npc.timer = 22;
      return;
    }
    if (!world.concert.pianistId) {
      world.concert.pianistId = npc.id;
      npc.concertRole = 'pianist';
      npc.concertStagePhase =
        npc.z > world.concert.stageZ + 4.3 && Math.abs(npc.x - world.concert.stageX) > 0.75
          ? 'aisle'
          : 'to_stairs';
      npc.state = 'go_concert_stage';
      npc.targetX = world.concert.stageX;
      npc.targetZ =
        npc.concertStagePhase === 'aisle'
          ? Math.max(world.concert.stageZ + 4.15, Math.min(npc.z, world.concert.stageZ + 8.8))
          : world.concert.stageZ + 4.05;
      npc.timer = 22;
      return;
    }
    const freeConcertSeats = world.benches.filter(
      (b) => b.isConcertSeat && !b.occupiedBy && b.companionOccupiedBy !== 'player',
    );
    if (freeConcertSeats.length > 0 && Math.random() < 0.56) {
      const seat = freeConcertSeats[Math.floor(Math.random() * freeConcertSeats.length)];
      seat.occupiedBy = npc.id;
      setupConcertBenchApproach(npc, seat, world);
      npc.concertRole = 'audience';
      npc.state = 'go_concert_watch';
      npc.timer = 22;
      return;
    }
  }

  const roll = Math.random();

  // 1. Board a harbor fishing boat & sail out to catch fish! (clear weather)
  if (!isRaining && roll < 0.16) {
    const freeBoats = world.sailboats.filter((b) => !b.occupiedBy);
    if (freeBoats.length > 0) {
      const boat = freeBoats[Math.floor(Math.random() * freeBoats.length)];
      boat.occupiedBy = npc.id;
      npc.targetBoat = boat;
      npc.targetX = boat.boardX;
      npc.targetZ = boat.boardZ;
      npc.state = 'go_pier';
      npc.timer = 20;
      return;
    }
  }

  // 2. Sit on an unoccupied outdoor wooden bench, cafe patio chair, or concert bench
  if (!isRaining && roll < 0.40) {
    const freeBenches = world.benches.filter(
      (b) =>
        !b.id.startsWith('cafe_in_') &&
        !b.occupiedBy &&
        b.companionOccupiedBy !== 'player',
    );
    if (freeBenches.length > 0) {
      const bench = freeBenches[Math.floor(Math.random() * freeBenches.length)];
      bench.occupiedBy = npc.id;
      setupConcertBenchApproach(npc, bench, world);
      npc.state = 'go_bench';
      npc.timer = 22;
      return;
    }
  }

  // 3. Go sunbathe on Yaşam Sahili beach towel (clear weather)
  if (!isRaining && roll < 0.52) {
    const freeTowels = world.towels.filter((t) => !t.occupiedBy);
    if (freeTowels.length > 0) {
      const towel = freeTowels[Math.floor(Math.random() * freeTowels.length)];
      towel.occupiedBy = npc.id;
      npc.targetTowel = towel;
      npc.targetX = towel.x;
      npc.targetZ = towel.z;
      npc.state = 'go_beach';
      npc.timer = 22;
      return;
    }
  }

  // 4. Visit own Mushroom House (opens wooden door, enters black interior)
  if (roll < 0.66 && npc.home) {
    npc.state = 'go_home';
    npc.targetX = npc.home.doorApproachX;
    npc.targetZ = npc.home.doorApproachZ;
    npc.timer = 20;
    return;
  }

  // 5. Visit Cafe Barista (Şeker) or Boutique Tailor (İpek) for a friendly chat!
  if (roll < 0.80 && world.vendorSpots) {
    const choice: 'cafe' | 'shop' = Math.random() < 0.5 ? 'cafe' : 'shop';
    const spot = world.vendorSpots[choice];
    const busy = world.npcs.some(
      (o) =>
        o.id !== npc.id &&
        (o.state === 'go_vendor_chat' || o.state === 'vendor_chat') &&
        o.vendorTarget === choice,
    );
    if (!busy) {
      npc.state = 'go_vendor_chat';
      npc.vendorTarget = choice;
      npc.vendorStage = 'enter_door';
      npc.vendorChatIdx = Math.floor(Math.random() * 100);
      npc.targetX = spot.doorX;
      npc.targetZ = spot.doorZ;
      npc.timer = 20;
      return;
    }
  }

  // 6. Pair up for chat or beach play with another free wandering NPC
  if (roll < 0.92) {
    const candidates = world.npcs.filter(
      (o) => !o.disabled && o.id !== npc.id && o.state === 'wander' && !o.partnerId,
    );
    if (candidates.length > 0) {
      const partner = candidates[Math.floor(Math.random() * candidates.length)];
      if (roll < 0.87) {
        const mx = (npc.x + partner.x) * 0.5;
        const mz = (npc.z + partner.z) * 0.5;
        const exIdx = Math.floor(Math.random() * 100);
        npc.partnerId = partner.id;
        partner.partnerId = npc.id;
        npc.chatExchangeIdx = exIdx;
        partner.chatExchangeIdx = exIdx;
        npc.state = 'go_chat';
        partner.state = 'go_chat';
        npc.targetX = mx - 0.58;
        npc.targetZ = mz;
        partner.targetX = mx + 0.58;
        partner.targetZ = mz;
        npc.timer = 15;
        partner.timer = 15;
        return;
      } else {
        const playingBusy = world.npcs.some((o) => o.state === 'go_play' || o.state === 'play');
        if (!playingBusy) {
          npc.partnerId = partner.id;
          partner.partnerId = npc.id;
          npc.playSide = -1;
          partner.playSide = 1;
          npc.state = 'go_play';
          partner.state = 'go_play';
          npc.targetX = world.playCenter.x - 1.55;
          npc.targetZ = world.playCenter.z;
          partner.targetX = world.playCenter.x + 1.55;
          partner.targetZ = world.playCenter.z;
          npc.timer = 18;
          partner.timer = 18;
          return;
        }
      }
    }
  }

  // 7. Default: stroll to a random scenic town / harbor / beach waypoint
  const wp = world.waypoints[Math.floor(Math.random() * world.waypoints.length)];
  npc.state = 'wander';
  npc.targetX = wp.x + (Math.random() - 0.5) * 1.4;
  npc.targetZ = wp.z + (Math.random() - 0.5) * 1.4;
  npc.timer = 7 + Math.random() * 6;
}

export function startNpcConversation(
  npc: BeeNpcAgent,
  playerX: number,
  playerZ: number,
  lang: GameLanguage = 'tr',
): string {
  const t = getLocale(lang);
  if (npc.state === 'sail_out' || npc.state === 'fish_at_sea' || npc.state === 'sail_back') {
    return t.story.sailorBusy(npc.name);
  }
  if (npc.state === 'in_home') {
    return t.story.inHomeBusy(npc.name);
  }

  releaseClaims(npc);
  npc.rig.root.visible = true;
  if (npc.state === 'stationary_vendor') {
    npc.vendorTalkTimer = 4.6;
    npc.vendorTalkPartnerId = 'player';
  } else {
    npc.state = 'talk_player';
    npc.timer = 4.6;
  }
  const dx = playerX - npc.x;
  const dz = playerZ - npc.z;
  npc.yaw = Math.atan2(dx, dz);

  const lines = t.npcDialogues[npc.name] ?? npc.dialogueLines;
  const line = lines[npc.lineCursor % lines.length];
  npc.lineCursor += 1;
  return line;
}

export function updateBeeNpcs(
  world: TownActivityWorld,
  elapsed: number,
  dt: number,
  groundHeightAt: (x: number, z: number) => number,
  isRaining = false,
): void {
  const byId = new Map<string, BeeNpcAgent>();
  for (const n of world.npcs) byId.set(n.id, n);

  // Concert cycle coordinator (24s live concert -> 10s intermission -> repeat)
  world.concert.timer -= dt;
  if (world.concert.timer <= 0) {
    world.concert.active = !world.concert.active;
    world.concert.timer = world.concert.active ? 24.0 : 10.0;
    if (!world.concert.active) {
      world.concert.singerId = null;
      world.concert.pianistId = null;
    }
  }

  // Update sailboat slot colliders & idle dock bobbing
  for (let i = 0; i < world.sailboats.length; i++) {
    const slot = world.sailboats[i];
    if (!slot.occupiedBy) {
      slot.currentX = slot.dockX;
      slot.currentZ = slot.dockZ;
      slot.currentYaw = slot.dockYaw;
      slot.rig.fishingRodPivot.visible = false;
      slot.rig.caughtFish.visible = false;
    }
    slot.rig.root.position.x = slot.currentX;
    slot.rig.root.position.z = slot.currentZ;
    slot.rig.root.position.y = slot.rig.baseY + Math.sin(elapsed * 1.6 + slot.rig.phase) * 0.065;
    slot.rig.root.rotation.y = slot.currentYaw;
    slot.rig.root.rotation.z = Math.sin(elapsed * 1.3 + slot.rig.phase) * 0.05;
    slot.rig.root.rotation.x = Math.cos(elapsed * 1.1 + slot.rig.phase) * 0.035;
    slot.collider.cx = slot.currentX;
    slot.collider.cz = slot.currentZ;
  }

  const activeDoorHomes = new Set<HouseHomeSpot>();
  let activePlayers = 0;

  for (let i = 0; i < world.npcs.length; i++) {
    const npc = world.npcs[i];
    if (npc.disabled) {
      npc.rig.root.visible = false;
      continue;
    }
    const rig = npc.rig;
    const steerSign = i % 2 === 0 ? 1 : -1;
    npc.timer -= dt;

    if (npc.benchReplyTimer && npc.benchReplyTimer > 0) {
      npc.benchReplyTimer = Math.max(0, npc.benchReplyTimer - dt);
    }

    // Gentle wing flutter on all bees
    const wingAmp = npc.state === 'sunbathe' ? 0.025 : 0.16;
    const wingSpeed = npc.state === 'play' || npc.state === 'concert_perform' ? 26 : 18;
    const flutter = Math.sin(elapsed * wingSpeed + i * 1.3) * wingAmp;
    rig.leftWing.rotation.z = -0.25 + flutter;
    rig.rightWing.rotation.z = 0.25 - flutter;

    if (npc.state === 'stationary_vendor') {
      rig.umbrellaPivot.visible = false;
      resetNpcLimbs(rig);
      if (npc.vendorTalkTimer && npc.vendorTalkTimer > 0) {
        npc.vendorTalkTimer -= dt;
        const talkPartner =
          npc.vendorTalkPartnerId && npc.vendorTalkPartnerId !== 'player'
            ? byId.get(npc.vendorTalkPartnerId)
            : undefined;
        if (talkPartner) {
          const desiredYaw = Math.atan2(talkPartner.x - npc.x, talkPartner.z - npc.z);
          let diff = desiredYaw - npc.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          npc.yaw += diff * (1 - Math.exp(-8 * dt));
        }
        rig.headGroup.rotation.x = Math.sin(elapsed * 5.2 + i) * 0.11;
        rig.rightArmPivot.rotation.set(-0.85 + Math.sin(elapsed * 6.0 + i) * 0.28, 0, 0.25);
        rig.leftArmPivot.rotation.set(-0.42 + Math.cos(elapsed * 4.8 + i) * 0.18, 0, -0.2);
      } else {
        npc.vendorTalkPartnerId = undefined;
        const homeYaw = npc.vendorHomeYaw ?? 0;
        let diff = homeYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.yaw += diff * (1 - Math.exp(-5 * dt));
        rig.headGroup.rotation.y = Math.sin(elapsed * 1.2 + i) * 0.25;
        rig.rightArmPivot.rotation.z = 0.18 + Math.sin(elapsed * 2.1) * 0.08;
      }
      rig.root.position.set(npc.x, npc.y, npc.z);
      rig.root.rotation.set(0, npc.yaw, 0);
      continue;
    }

    if (npc.state === 'talk_player') {
      resetNpcLimbs(rig);
      rig.rightArmPivot.rotation.set(-1.35 + Math.sin(elapsed * 6.5) * 0.28, 0, 0.35);
      rig.headGroup.rotation.x = Math.sin(elapsed * 4.5) * 0.08;
      if (npc.timer <= 0) {
        pickNextBehavior(npc, world, isRaining);
      }
    } else if (npc.state === 'wander') {
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        isRaining ? 2.15 : 1.85,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      if (arrived || npc.timer <= 0) {
        pickNextBehavior(npc, world, isRaining);
      } else {
        npc.walkPhase += dt * 7.2;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.pelvisGroup.position.y = 0.28 + Math.abs(Math.cos(npc.walkPhase)) * 0.025;
        rig.leftLegPivot.rotation.x = s * 0.45;
        rig.rightLegPivot.rotation.x = -s * 0.45;
        rig.leftArmPivot.rotation.x = -s * 0.38;
        rig.rightArmPivot.rotation.x = s * 0.38;
      }
    } else if (npc.state === 'go_home' && npc.home) {
      const dDoor = Math.hypot(npc.x - npc.home.doorApproachX, npc.z - npc.home.doorApproachZ);
      if (dDoor < 3.4) activeDoorHomes.add(npc.home);

      const arrivedDoor = moveToward(
        npc,
        npc.home.doorApproachX,
        npc.home.doorApproachZ,
        2.05,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      npc.walkPhase += dt * 7.5;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;
      rig.leftArmPivot.rotation.x = -s * 0.35;
      rig.rightArmPivot.rotation.x = s * 0.35;

      if (arrivedDoor || npc.timer <= 0) {
        npc.state = 'in_home';
        npc.targetX = npc.home.insideX;
        npc.targetZ = npc.home.insideZ;
        const dur = 5.5 + Math.random() * 3.5;
        npc.timer = dur;
        npc.stateDuration = dur;
        activeDoorHomes.add(npc.home);
      }
    } else if (npc.state === 'in_home' && npc.home) {
      const dur = npc.stateDuration ?? 6.5;
      const elapsedIn = dur - npc.timer;
      if (elapsedIn < 1.5 || npc.timer < 1.4) {
        activeDoorHomes.add(npc.home);
      }

      const inside = moveToward(
        npc,
        npc.home.insideX,
        npc.home.insideZ,
        1.5,
        dt,
        groundHeightAt,
        world,
        true,
        npc.home.stemColliderId,
      );
      resetNpcLimbs(rig);
      if (!inside) {
        npc.walkPhase += dt * 6.5;
        const s = Math.sin(npc.walkPhase);
        rig.leftLegPivot.rotation.x = s * 0.4;
        rig.rightLegPivot.rotation.x = -s * 0.4;
      }
      rig.root.visible = elapsedIn < 0.7 || npc.timer < 0.8;

      if (npc.timer <= 0) {
        if (isRaining && Math.random() < 0.65) {
          // Stay cozy indoors a bit longer during rain
          npc.timer = 6.0;
          npc.stateDuration = 6.0;
        } else {
          rig.root.visible = true;
          npc.x = npc.home.doorApproachX;
          npc.z = npc.home.doorApproachZ;
          npc.y = groundHeightAt(npc.x, npc.z);
          pickNextBehavior(npc, world, isRaining);
        }
      }
    } else if (npc.state === 'go_bench' && npc.targetBench) {
      const app = getBenchApproachXZ(npc.targetBench, npc.targetBench.isConcertSeat ? 0.78 : 0.56);
      const bPhase = npc.benchPhase ?? 'to_seat';
      const ignoreBench =
        bPhase === 'to_seat' &&
        (npc.targetBench.isConcertSeat
          ? Math.abs(npc.z - app.z) < 0.85
          : Math.hypot(npc.x - npc.targetX, npc.z - npc.targetZ) < 1.35)
          ? npc.targetBench.colliderId
          : undefined;
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.1,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        ignoreBench,
        steerSign,
      );
      npc.walkPhase += dt * 7.4;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;

      if (arrived) {
        if (bPhase === 'to_aisle_entry') {
          npc.benchPhase = 'along_aisle';
          npc.targetX = world.concert.stageX;
          npc.targetZ = app.z;
        } else if (bPhase === 'along_aisle') {
          npc.benchPhase = 'to_seat';
          npc.benchWaypointDone = true;
          npc.targetX = app.x;
          npc.targetZ = app.z;
        } else {
          const seatPos = getBenchSeatXZ(npc.targetBench, 'npc');
          npc.x = seatPos.x;
          npc.z = seatPos.z;
          npc.y = npc.targetBench.y;
          npc.yaw = npc.targetBench.yaw;
          npc.state = 'sit_bench';
          npc.timer = 9.0 + Math.random() * 5.0;
        }
      } else if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'sit_bench') {
      resetNpcLimbs(rig);
      rig.pelvisGroup.position.set(0, 0.05, 0.01);
      rig.leftLegPivot.rotation.x = -1.45;
      rig.rightLegPivot.rotation.x = -1.45;
      rig.leftArmPivot.rotation.set(-0.38, 0, -0.18);
      if (npc.benchReplyTimer && npc.benchReplyTimer > 0) {
        rig.headGroup.rotation.y = -0.45;
        rig.headGroup.rotation.x = Math.sin(elapsed * 6.0) * 0.12;
        rig.rightArmPivot.rotation.set(-1.15 + Math.sin(elapsed * 7.0) * 0.25, 0, 0.32);
      } else if (npc.targetBench?.isCafeSeat && !isRaining) {
        const sipCycle = (elapsed + i * 2.1) % 7.5;
        const propKind = i % 3;
        if (propKind === 0 && rig.coffeeCup) rig.coffeeCup.visible = true;
        else if (propKind === 1 && rig.teaGlass) rig.teaGlass.visible = true;
        else if (rig.lemonadeGlass) rig.lemonadeGlass.visible = true;
        const sip = sipCycle < 3.6 ? 0.5 + 0.5 * Math.sin(elapsed * 3.4 + i) : 0;
        rig.rightArmPivot.rotation.set(-0.62 - sip * 0.42, -0.18, 0.14);
        rig.headGroup.rotation.set(-0.06 * sip, Math.sin(elapsed * 1.1 + i) * 0.22, 0);
      } else {
        rig.rightArmPivot.rotation.set(-0.38, 0, 0.18);
        rig.headGroup.rotation.y = Math.sin(elapsed * 1.1 + i) * 0.28;
      }
      if (npc.timer <= 0 && npc.targetBench) {
        if (npc.targetBench.companionOccupiedBy === 'player') {
          npc.timer = 4.0;
        } else if (npc.targetBench.isConcertSeat) {
          beginConcertSeatExit(npc, world, groundHeightAt);
        } else {
          const exitPos = getBenchApproachXZ(npc.targetBench, 0.68);
          npc.x = exitPos.x;
          npc.z = exitPos.z;
          npc.y = groundHeightAt(npc.x, npc.z);
          pickNextBehavior(npc, world);
        }
      }
    } else if (npc.state === 'go_beach' && npc.targetTowel) {
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.1,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      npc.walkPhase += dt * 7.4;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;
      if (arrived) {
        npc.x = npc.targetTowel.x;
        npc.z = npc.targetTowel.z;
        npc.y = npc.targetTowel.y;
        npc.yaw = npc.targetTowel.yaw;
        npc.state = 'sunbathe';
        npc.timer = 9.0 + Math.random() * 5.5;
      } else if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'sunbathe') {
      resetNpcLimbs(rig);
      rig.pelvisGroup.position.set(0, 0.175, 0.22);
      rig.pelvisGroup.rotation.x = -Math.PI * 0.47;
      rig.leftArmPivot.rotation.set(-0.2, 0, -0.45);
      rig.rightArmPivot.rotation.set(-0.2, 0, 0.45);
      rig.headGroup.rotation.y = Math.sin(elapsed * 0.6 + i) * 0.16;
      if (npc.timer <= 0) {
        npc.y = groundHeightAt(npc.x, npc.z);
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'go_chat') {
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        1.95,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      npc.walkPhase += dt * 7.2;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;
      if (arrived) {
        const partner = npc.partnerId ? byId.get(npc.partnerId) : undefined;
        if (partner) {
          npc.yaw = Math.atan2(partner.x - npc.x, partner.z - npc.z);
        }
        npc.state = 'chat';
        npc.timer = 8.0 + Math.random() * 4.0;
      } else if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'chat') {
      resetNpcLimbs(rig);
      const partner = npc.partnerId ? byId.get(npc.partnerId) : undefined;
      if (partner) {
        npc.yaw = Math.atan2(partner.x - npc.x, partner.z - npc.z);
      }
      rig.headGroup.rotation.x = Math.sin(elapsed * 4.5 + i) * 0.12;
      rig.rightArmPivot.rotation.set(-0.65 + Math.sin(elapsed * 5.2 + i) * 0.25, 0, 0.25);
      rig.leftArmPivot.rotation.set(-0.35 + Math.cos(elapsed * 4.2 + i) * 0.15, 0, -0.2);
      if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'go_play') {
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.35,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      npc.walkPhase += dt * 8.4;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.5;
      rig.rightLegPivot.rotation.x = -s * 0.5;
      if (arrived) {
        const partner = npc.partnerId ? byId.get(npc.partnerId) : undefined;
        if (partner) {
          npc.yaw = Math.atan2(partner.x - npc.x, partner.z - npc.z);
        }
        npc.state = 'play';
        npc.timer = 8.5 + Math.random() * 4.0;
      } else if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'play') {
      activePlayers++;
      resetNpcLimbs(rig);
      const partner = npc.partnerId ? byId.get(npc.partnerId) : undefined;
      if (partner) {
        npc.yaw = Math.atan2(partner.x - npc.x, partner.z - npc.z);
      }
      const hop = Math.abs(Math.sin(elapsed * 5.2 + i * Math.PI * 0.5));
      rig.pelvisGroup.position.y = 0.28 + hop * 0.14;
      rig.leftArmPivot.rotation.set(-1.1 * hop, 0, -0.35);
      rig.rightArmPivot.rotation.set(-1.1 * hop, 0, 0.35);
      if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'go_pier' && npc.targetBoat) {
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.2,
        dt,
        (px, pz) => {
          if (Math.abs(px - 42.0) <= 1.75 && pz >= 11.0 && pz <= 22.9) {
            return 1.54;
          }
          return groundHeightAt(px, pz);
        },
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      npc.walkPhase += dt * 7.8;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;

      if (arrived) {
        const boat = npc.targetBoat;
        npc.x = boat.currentX;
        npc.z = boat.currentZ;
        npc.y = boat.rig.root.position.y + 0.5;
        npc.yaw = boat.currentYaw;
        npc.state = 'sail_out';
        npc.timer = 7.0;
      } else if (npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'sail_out' && npc.targetBoat) {
      const boat = npc.targetBoat;
      const dx = boat.seaX - boat.currentX;
      const dz = boat.seaZ - boat.currentZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.28) {
        const spd = 2.65;
        const step = Math.min(dist, spd * dt);
        boat.currentX += (dx / dist) * step;
        boat.currentZ += (dz / dist) * step;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - boat.currentYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        boat.currentYaw += diff * (1 - Math.exp(-4.5 * dt));
      } else {
        npc.state = 'fish_at_sea';
        const fishDur = 9.0 + Math.random() * 4.0;
        npc.timer = fishDur;
        npc.stateDuration = fishDur;
        boat.rig.fishingRodPivot.visible = true;
        boat.rig.caughtFish.visible = false;
      }

      npc.x = boat.currentX;
      npc.z = boat.currentZ;
      npc.y = boat.rig.root.position.y + 0.5;
      npc.yaw = boat.currentYaw;
      resetNpcLimbs(rig);
      rig.pelvisGroup.position.set(0, 0.04, -0.05);
      rig.leftLegPivot.rotation.x = -1.42;
      rig.rightLegPivot.rotation.x = -1.42;
      rig.leftArmPivot.rotation.set(-0.65 + Math.sin(elapsed * 3.5) * 0.25, 0, -0.2);
      rig.rightArmPivot.rotation.set(-0.65 + Math.sin(elapsed * 3.5) * 0.25, 0, 0.2);
    } else if (npc.state === 'fish_at_sea' && npc.targetBoat) {
      const boat = npc.targetBoat;
      const dur = npc.stateDuration ?? 10.0;
      const elapsedFish = dur - npc.timer;
      const catching = elapsedFish > 3.8 && elapsedFish < dur - 1.2;

      boat.rig.fishingRodPivot.visible = true;
      boat.rig.caughtFish.visible = catching;
      boat.rig.fishingRodPivot.rotation.x = catching
        ? -0.28 + Math.sin(elapsed * 8.0) * 0.09
        : Math.sin(elapsed * 1.4) * 0.05;
      if (catching) {
        boat.rig.caughtFish.position.y = 0.25 + Math.sin(elapsed * 11.0) * 0.14;
        boat.rig.caughtFish.rotation.y = elapsed * 6.0;
      }

      npc.x = boat.currentX;
      npc.z = boat.currentZ;
      npc.y = boat.rig.root.position.y + 0.5;
      npc.yaw = boat.currentYaw;
      resetNpcLimbs(rig);
      rig.pelvisGroup.position.set(0, 0.04, -0.05);
      rig.leftLegPivot.rotation.x = -1.42;
      rig.rightLegPivot.rotation.x = -1.42;
      rig.rightArmPivot.rotation.set(-0.92 + (catching ? Math.sin(elapsed * 7) * 0.16 : 0), 0, 0.12);
      rig.leftArmPivot.rotation.set(-0.72, 0, -0.15);

      if (npc.timer <= 0) {
        boat.rig.fishingRodPivot.visible = false;
        boat.rig.caughtFish.visible = false;
        npc.state = 'sail_back';
        npc.timer = 12.0;
      }
    } else if (npc.state === 'sail_back' && npc.targetBoat) {
      const boat = npc.targetBoat;
      const dx = boat.dockX - boat.currentX;
      const dz = boat.dockZ - boat.currentZ;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const spd = 2.65;
        const step = Math.min(dist, spd * dt);
        boat.currentX += (dx / dist) * step;
        boat.currentZ += (dz / dist) * step;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - boat.currentYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        boat.currentYaw += diff * (1 - Math.exp(-4.5 * dt));

        npc.x = boat.currentX;
        npc.z = boat.currentZ;
        npc.y = boat.rig.root.position.y + 0.5;
        npc.yaw = boat.currentYaw;
        resetNpcLimbs(rig);
        rig.pelvisGroup.position.set(0, 0.04, -0.05);
        rig.leftLegPivot.rotation.x = -1.42;
        rig.rightLegPivot.rotation.x = -1.42;
      } else {
        boat.currentX = boat.dockX;
        boat.currentZ = boat.dockZ;
        boat.currentYaw = boat.dockYaw;
        boat.occupiedBy = null;
        npc.targetBoat = undefined;
        npc.x = boat.boardX;
        npc.z = boat.boardZ;
        npc.y = 1.54;
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'go_concert_stage') {
      const stageX = world.concert.stageX;
      const stageZ = world.concert.stageZ;
      const baseY = groundHeightAt(stageX, stageZ + 4.1);
      const stepFloorY = baseY + 0.32;
      const stageFloorY = baseY + 0.62;
      const phaseStage = npc.concertStagePhase ?? 'to_stairs';

      if (phaseStage === 'aisle' || phaseStage === 'to_stairs') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          2.25,
          dt,
          groundHeightAt,
          world,
          true,
          undefined,
          undefined,
          steerSign,
        );
        npc.walkPhase += dt * 8.0;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.45;
        rig.rightLegPivot.rotation.x = -s * 0.45;
        rig.leftArmPivot.rotation.x = -s * 0.35;
        rig.rightArmPivot.rotation.x = s * 0.35;

        if (arrived) {
          if (phaseStage === 'aisle') {
            npc.concertStagePhase = 'to_stairs';
            npc.targetX = stageX;
            npc.targetZ = stageZ + 4.05;
          } else {
            npc.concertStagePhase = 'climb_step';
            npc.targetX = stageX;
            npc.targetZ = stageZ + 3.45;
          }
        }
      } else if (phaseStage === 'climb_step') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          1.9,
          dt,
          () => stepFloorY,
          undefined,
          false,
        );
        const climbU = THREE.MathUtils.clamp((stageZ + 4.05 - npc.z) / 0.60, 0, 1);
        npc.y = THREE.MathUtils.lerp(baseY, stepFloorY, climbU);
        npc.walkPhase += dt * 8.5;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.52;
        rig.rightLegPivot.rotation.x = -s * 0.52;
        rig.leftArmPivot.rotation.x = -s * 0.35;
        rig.rightArmPivot.rotation.x = s * 0.35;
        if (arrived) {
          npc.y = stepFloorY;
          npc.concertStagePhase = 'climb_deck';
          npc.targetX = stageX;
          npc.targetZ = stageZ + 2.55;
        }
      } else if (phaseStage === 'climb_deck') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          1.9,
          dt,
          () => stageFloorY,
          undefined,
          false,
        );
        const climbU = THREE.MathUtils.clamp((stageZ + 3.45 - npc.z) / 0.90, 0, 1);
        npc.y = THREE.MathUtils.lerp(stepFloorY, stageFloorY, climbU);
        npc.walkPhase += dt * 8.5;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.52;
        rig.rightLegPivot.rotation.x = -s * 0.52;
        rig.leftArmPivot.rotation.x = -s * 0.35;
        rig.rightArmPivot.rotation.x = s * 0.35;
        if (arrived) {
          npc.y = stageFloorY;
          npc.concertStagePhase = 'bypass_mic';
          npc.targetX = stageX + (npc.concertRole === 'pianist' ? -0.72 : 0.50);
          npc.targetZ = stageZ + 2.02;
        }
      } else if (phaseStage === 'bypass_mic') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          2.05,
          dt,
          () => stageFloorY,
          undefined,
          true,
        );
        npc.walkPhase += dt * 7.8;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.42;
        rig.rightLegPivot.rotation.x = -s * 0.42;
        if (arrived) {
          npc.concertStagePhase = 'to_spot';
          npc.targetX = npc.concertRole === 'pianist' ? stageX - 1.35 : stageX;
          npc.targetZ = npc.concertRole === 'pianist' ? stageZ + 1.35 : stageZ + 1.56;
        }
      } else {
        const arrivedSpot = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          2.05,
          dt,
          () => stageFloorY,
          undefined,
          true,
        );
        npc.walkPhase += dt * 7.6;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.42;
        rig.rightLegPivot.rotation.x = -s * 0.42;
        if (arrivedSpot) {
          npc.y = stageFloorY;
          npc.yaw = npc.concertRole === 'pianist' ? -Math.PI + 0.25 : 0;
          npc.state = 'concert_perform';
          npc.timer = Math.max(8.0, Math.min(20.0, world.concert.timer));
        }
      }

      if (!world.concert.active || npc.timer <= 0) {
        if (phaseStage === 'aisle' || phaseStage === 'to_stairs') {
          pickNextBehavior(npc, world);
        } else {
          npc.state = 'exit_concert_stage';
          npc.timer = 14.0;
          if (phaseStage === 'climb_step') {
            npc.concertStagePhase = 'exit_ground';
            npc.targetX = stageX;
            npc.targetZ = stageZ + 4.15;
          } else if (phaseStage === 'climb_deck') {
            npc.concertStagePhase = 'exit_step_down';
            npc.targetX = stageX;
            npc.targetZ = stageZ + 3.45;
          } else {
            npc.concertStagePhase = 'exit_bypass_mic';
            npc.targetX = stageX + (npc.concertRole === 'pianist' ? -0.72 : 0.50);
            npc.targetZ = stageZ + 2.02;
          }
        }
      }
    } else if (npc.state === 'concert_perform') {
      const stageX = world.concert.stageX;
      const stageZ = world.concert.stageZ;
      resetNpcLimbs(rig);
      if (npc.concertRole === 'pianist') {
        npc.yaw = -Math.PI + 0.25;
        rig.bodyGroup.rotation.x = 0.14;
        rig.headGroup.rotation.z = Math.sin(elapsed * 4.2) * 0.13;
        rig.leftArmPivot.rotation.set(-0.98 + Math.sin(elapsed * 12.5) * 0.20, 0, -0.15);
        rig.rightArmPivot.rotation.set(-0.98 + Math.cos(elapsed * 12.5) * 0.20, 0, 0.15);
      } else {
        npc.yaw = 0;
        const bounce = Math.abs(Math.sin(elapsed * 5.8));
        rig.pelvisGroup.position.y = 0.28 + bounce * 0.055;
        rig.bodyGroup.rotation.z = Math.sin(elapsed * 2.8) * 0.06;
        rig.headGroup.rotation.x = -0.05 + Math.sin(elapsed * 6.8) * 0.12;
        rig.headGroup.rotation.y = Math.sin(elapsed * 2.0) * 0.16;
        rig.rightArmPivot.rotation.set(-1.25 + Math.sin(elapsed * 5.4) * 0.26, 0, 0.26);
        rig.leftArmPivot.rotation.set(-0.72 + Math.cos(elapsed * 4.9) * 0.30, 0, -0.34);
      }
      if (!world.concert.active || npc.timer <= 0) {
        npc.state = 'exit_concert_stage';
        npc.concertStagePhase = 'exit_bypass_mic';
        npc.targetX = stageX + (npc.concertRole === 'pianist' ? -0.72 : 0.50);
        npc.targetZ = stageZ + 2.02;
        npc.timer = 14.0;
      }
    } else if (npc.state === 'exit_concert_stage') {
      const stageX = world.concert.stageX;
      const stageZ = world.concert.stageZ;
      const baseY = groundHeightAt(stageX, stageZ + 4.15);
      const stepFloorY = baseY + 0.32;
      const stageFloorY = baseY + 0.62;
      const phaseStage = npc.concertStagePhase ?? 'exit_deck_edge';

      if (npc.timer <= 0) {
        npc.x = stageX;
        npc.z = stageZ + 4.15;
        npc.y = baseY;
        pickNextBehavior(npc, world);
      } else if (phaseStage === 'exit_bypass_mic') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          2.05,
          dt,
          () => stageFloorY,
          undefined,
          true,
        );
        npc.walkPhase += dt * 7.6;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.42;
        rig.rightLegPivot.rotation.x = -s * 0.42;
        if (arrived) {
          npc.concertStagePhase = 'exit_deck_edge';
          npc.targetX = stageX;
          npc.targetZ = stageZ + 2.55;
        }
      } else if (phaseStage === 'exit_deck_edge') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          2.05,
          dt,
          () => stageFloorY,
          undefined,
          true,
        );
        npc.walkPhase += dt * 7.6;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.42;
        rig.rightLegPivot.rotation.x = -s * 0.42;
        if (arrived) {
          npc.concertStagePhase = 'exit_step_down';
          npc.targetX = stageX;
          npc.targetZ = stageZ + 3.45;
        }
      } else if (phaseStage === 'exit_step_down') {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          1.95,
          dt,
          () => stepFloorY,
          undefined,
          false,
        );
        const downU = THREE.MathUtils.clamp((npc.z - (stageZ + 2.55)) / 0.90, 0, 1);
        npc.y = THREE.MathUtils.lerp(stageFloorY, stepFloorY, downU);
        npc.walkPhase += dt * 8.2;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.48;
        rig.rightLegPivot.rotation.x = -s * 0.48;
        if (arrived) {
          npc.y = stepFloorY;
          npc.concertStagePhase = 'exit_ground';
          npc.targetX = stageX;
          npc.targetZ = stageZ + 4.15;
        }
      } else {
        const arrived = moveToward(
          npc,
          npc.targetX,
          npc.targetZ,
          1.95,
          dt,
          () => baseY,
          undefined,
          false,
        );
        const downU = THREE.MathUtils.clamp((npc.z - (stageZ + 3.45)) / 0.70, 0, 1);
        npc.y = THREE.MathUtils.lerp(stepFloorY, baseY, downU);
        npc.walkPhase += dt * 8.2;
        const s = Math.sin(npc.walkPhase);
        resetNpcLimbs(rig);
        rig.leftLegPivot.rotation.x = s * 0.48;
        rig.rightLegPivot.rotation.x = -s * 0.48;
        if (arrived) {
          npc.y = groundHeightAt(npc.x, npc.z);
          pickNextBehavior(npc, world);
        }
      }
    } else if (npc.state === 'go_concert_watch' && npc.targetBench) {
      const app = getBenchApproachXZ(npc.targetBench, 0.78);
      const bPhase = npc.benchPhase ?? 'to_seat';
      const ignoreBench =
        bPhase === 'to_seat' && Math.abs(npc.z - app.z) < 0.85
          ? npc.targetBench.colliderId
          : undefined;
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.2,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        ignoreBench,
        steerSign,
      );
      npc.walkPhase += dt * 7.8;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;
      if (arrived) {
        if (bPhase === 'to_aisle_entry') {
          npc.benchPhase = 'along_aisle';
          npc.targetX = world.concert.stageX;
          npc.targetZ = app.z;
        } else if (bPhase === 'along_aisle') {
          npc.benchPhase = 'to_seat';
          npc.benchWaypointDone = true;
          npc.targetX = app.x;
          npc.targetZ = app.z;
        } else {
          const seatPos = getBenchSeatXZ(npc.targetBench, 'npc');
          npc.x = seatPos.x;
          npc.z = seatPos.z;
          npc.y = npc.targetBench.y;
          npc.yaw = npc.targetBench.yaw;
          npc.state = 'concert_watch';
          npc.timer = 15.0;
        }
      } else if (!world.concert.active || npc.timer <= 0) {
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'concert_watch') {
      resetNpcLimbs(rig);
      rig.pelvisGroup.position.set(0, 0.05, 0.01);
      rig.leftLegPivot.rotation.x = -1.45;
      rig.rightLegPivot.rotation.x = -1.45;
      if (npc.benchReplyTimer && npc.benchReplyTimer > 0) {
        rig.headGroup.rotation.y = -0.45;
        rig.headGroup.rotation.x = Math.sin(elapsed * 6.0) * 0.12;
        rig.rightArmPivot.rotation.set(-1.15 + Math.sin(elapsed * 7.0) * 0.25, 0, 0.32);
        rig.leftArmPivot.rotation.set(-0.38, 0, -0.18);
      } else {
        const clap = Math.sin(elapsed * 9.5 + i);
        rig.leftArmPivot.rotation.set(-0.85, 0.28 + clap * 0.22, -0.1);
        rig.rightArmPivot.rotation.set(-0.85, -0.28 - clap * 0.22, 0.1);
        rig.headGroup.rotation.x = Math.sin(elapsed * 4.5 + i) * 0.1;
      }
      if (!world.concert.active || npc.timer <= 0) {
        if (npc.targetBench?.companionOccupiedBy === 'player') {
          npc.timer = 4.0;
        } else {
          beginConcertSeatExit(npc, world, groundHeightAt);
        }
      }
    } else if (npc.state === 'exit_concert_seat') {
      const bPhase = npc.benchPhase ?? 'exit_aisle';
      const ignoreBench = bPhase === 'exit_aisle' ? npc.exitBenchColliderId : undefined;
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.2,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        ignoreBench,
        steerSign,
      );
      npc.walkPhase += dt * 7.8;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;
      if (arrived) {
        if (bPhase === 'exit_aisle') {
          npc.benchPhase = 'exit_clear';
          npc.exitBenchColliderId = undefined;
          npc.targetX = world.concert.stageX;
          npc.targetZ = world.concert.stageZ + 10.0;
        } else {
          pickNextBehavior(npc, world);
        }
      } else if (npc.timer <= 0) {
        npc.x = world.concert.stageX;
        npc.z = world.concert.stageZ + 10.0;
        npc.y = groundHeightAt(npc.x, npc.z);
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'go_vendor_chat' && world.vendorSpots && npc.vendorTarget) {
      const spot = world.vendorSpots[npc.vendorTarget];
      const arrived = moveToward(
        npc,
        npc.targetX,
        npc.targetZ,
        2.0,
        dt,
        groundHeightAt,
        world,
        true,
        undefined,
        undefined,
        steerSign,
      );
      npc.walkPhase += dt * 7.6;
      const s = Math.sin(npc.walkPhase);
      resetNpcLimbs(rig);
      rig.leftLegPivot.rotation.x = s * 0.45;
      rig.rightLegPivot.rotation.x = -s * 0.45;
      rig.leftArmPivot.rotation.x = -s * 0.35;
      rig.rightArmPivot.rotation.x = s * 0.35;

      if (arrived) {
        if (npc.vendorStage === 'enter_door') {
          npc.vendorStage = 'to_counter';
          npc.targetX = spot.spotX;
          npc.targetZ = spot.spotZ;
          npc.timer = 12;
        } else if (npc.vendorStage === 'to_counter') {
          const vendor = byId.get(spot.vendorId);
          if (vendor) {
            npc.yaw = Math.atan2(vendor.x - npc.x, vendor.z - npc.z);
            const chatDur = 7.5 + Math.random() * 2.5;
            vendor.vendorTalkPartnerId = npc.id;
            vendor.vendorTalkTimer = chatDur;
            npc.timer = chatDur;
          } else {
            npc.timer = 6.0;
          }
          npc.state = 'vendor_chat';
        } else {
          npc.vendorStage = undefined;
          npc.vendorTarget = undefined;
          pickNextBehavior(npc, world);
        }
      } else if (npc.timer <= 0) {
        npc.vendorStage = undefined;
        npc.vendorTarget = undefined;
        pickNextBehavior(npc, world);
      }
    } else if (npc.state === 'vendor_chat' && world.vendorSpots && npc.vendorTarget) {
      const spot = world.vendorSpots[npc.vendorTarget];
      const vendor = byId.get(spot.vendorId);
      resetNpcLimbs(rig);
      if (vendor) {
        npc.yaw = Math.atan2(vendor.x - npc.x, vendor.z - npc.z);
      }
      rig.headGroup.rotation.x = Math.sin(elapsed * 4.6 + i) * 0.11;
      rig.rightArmPivot.rotation.set(-0.72 + Math.sin(elapsed * 5.6 + i) * 0.25, 0, 0.22);
      rig.leftArmPivot.rotation.set(-0.32 + Math.cos(elapsed * 4.4 + i) * 0.14, 0, -0.18);
      if (npc.timer <= 0) {
        npc.state = 'go_vendor_chat';
        npc.vendorStage = 'exit_door';
        npc.targetX = spot.doorX;
        npc.targetZ = spot.doorZ;
        npc.timer = 10;
      }
    }

    // Anti-stuck safeguard for walking NPCs (especially around concert benches & props)
    const isWalkingState =
      npc.state === 'wander' ||
      npc.state === 'go_home' ||
      npc.state === 'go_bench' ||
      npc.state === 'go_beach' ||
      npc.state === 'go_chat' ||
      npc.state === 'go_play' ||
      npc.state === 'go_pier' ||
      npc.state === 'go_concert_watch' ||
      npc.state === 'exit_concert_seat' ||
      npc.state === 'go_vendor_chat';
    if (isWalkingState) {
      if (npc.lastMoveCheckX === undefined || npc.lastMoveCheckZ === undefined) {
        npc.lastMoveCheckX = npc.x;
        npc.lastMoveCheckZ = npc.z;
        npc.stuckTimer = 0;
      } else {
        const distProg = Math.hypot(npc.x - npc.lastMoveCheckX, npc.z - npc.lastMoveCheckZ);
        if (distProg > 0.25) {
          npc.lastMoveCheckX = npc.x;
          npc.lastMoveCheckZ = npc.z;
          npc.stuckTimer = 0;
        } else {
          npc.stuckTimer = (npc.stuckTimer ?? 0) + dt;
          if (npc.stuckTimer > 1.75) {
            npc.stuckTimer = 0;
            const inConcertBlock =
              Math.abs(npc.x - world.concert.stageX) < 5.5 &&
              npc.z > world.concert.stageZ + 3.8 &&
              npc.z < world.concert.stageZ + 10.2;
            if (inConcertBlock) {
              npc.x = world.concert.stageX;
              npc.z = world.concert.stageZ + 10.0;
              npc.y = groundHeightAt(npc.x, npc.z);
            }
            pickNextBehavior(npc, world);
          }
        }
      }
    } else {
      npc.stuckTimer = 0;
      npc.lastMoveCheckX = undefined;
      npc.lastMoveCheckZ = undefined;
    }

    // In sudden rain, redirect beachgoers/players inside or out with an umbrella
    if (
      isRaining &&
      (npc.state === 'go_beach' || npc.state === 'sunbathe' || npc.state === 'go_play' || npc.state === 'play')
    ) {
      pickNextBehavior(npc, world, true);
    }

    const showUmbrella =
      isRaining &&
      rig.root.visible &&
      npc.state !== 'in_home' &&
      npc.state !== 'vendor_chat' &&
      npc.state !== 'sail_out' &&
      npc.state !== 'fish_at_sea' &&
      npc.state !== 'sail_back' &&
      npc.state !== 'concert_perform';
    rig.umbrellaPivot.visible = showUmbrella;
    if (showUmbrella) {
      rig.rightArmPivot.rotation.set(-1.04 + Math.sin(npc.walkPhase) * 0.05, 0, 0.16);
    }

    rig.root.position.set(npc.x, npc.y, npc.z);
    rig.root.rotation.set(0, npc.yaw, 0);
  }

  // Mushroom House wooden doors ONLY open when a resident villager enters or exits
  for (let i = 0; i < world.homes.length; i++) {
    const h = world.homes[i];
    if (!h.doorPivot) continue;
    const shouldOpen = activeDoorHomes.has(h);
    const targetOpen = shouldOpen ? 1.0 : 0.0;
    const cur = h.doorOpenAmount ?? 0;
    const next = THREE.MathUtils.damp(cur, targetOpen, 4.8, dt);
    h.doorOpenAmount = next;
    h.doorPivot.rotation.y = -1.48 * next;
  }

  // Animate shared bright beach ball bouncing back and forth when two Bee-folk are playing!
  if (activePlayers >= 2) {
    world.playBall.visible = true;
    const t = elapsed * 2.1;
    const u = Math.sin(t);
    const bx = world.playCenter.x + u * 1.35;
    const bz = world.playCenter.z + Math.cos(t * 0.5) * 0.2;
    const arc = (1 - u * u) * 1.15;
    const by = groundHeightAt(bx, bz) + 0.24 + arc;
    world.playBall.position.set(bx, by, bz);
    world.playBall.rotation.x += dt * 4.5;
    world.playBall.rotation.z += dt * 3.0;
  } else {
    world.playBall.visible = false;
  }
}

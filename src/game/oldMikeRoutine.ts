import * as THREE from 'three';
import type { MikeHouseInteriorResult } from './mikeHouseAssets';
import type { OldBeeCarpenterRig, TavernSeatRecord } from './models';
import type { WorldInteractable } from './worlds';

export interface OccupiableSeat {
  occupiedBy: string | null;
}

export type MikeLocation = 'exterior' | 'mike_house' | 'cafe' | 'restaurant';

export type MikeRoutineTaskId =
  | 'pick_apples'
  | 'draw_water'
  | 'cook_hearth'
  | 'eat_meal'
  | 'drink_tea'
  | 'eat_fruit'
  | 'shop_market'
  | 'visit_cafe'
  | 'visit_restaurant'
  | 'sleep_bed';

type CarryProp = 'none' | 'apple_basket' | 'grocery_bag' | 'water_bucket' | 'red_apple';

type ActKind =
  | 'pick_apples'
  | 'draw_water'
  | 'place_apples'
  | 'place_water'
  | 'place_groceries'
  | 'cook_hearth'
  | 'sit_eat_home'
  | 'sit_tea_home'
  | 'eat_fruit'
  | 'buy_market'
  | 'sit_cafe'
  | 'sit_rest_patio'
  | 'sit_rest_indoor'
  | 'sleep_bed';

interface Vec2 {
  x: number;
  z: number;
}

interface WalkStep {
  type: 'walk';
  points: Vec2[];
  speed: number;
  carry: CarryProp;
  basketCount?: number;
  endZone?: HouseZone;
  allowPatioHeight?: boolean;
  line: string;
}

interface TransitionStep {
  type: 'transition';
  toLocation: MikeLocation;
  x: number;
  y: number;
  z: number;
  yaw: number;
  houseZone?: HouseZone;
  carry?: CarryProp;
  basketCount?: number;
}

interface ActStep {
  type: 'act';
  kind: ActKind;
  duration: number;
  faceX?: number;
  faceZ?: number;
  faceYaw?: number;
  seatX?: number;
  seatY?: number;
  seatZ?: number;
  seatYaw?: number;
  line: string;
}

type RoutineStep = WalkStep | TransitionStep | ActStep;

type HouseZone = 'door' | 'hearth' | 'prep' | 'chair' | 'loft';

export interface OldMikeRoutineConfig {
  rig: OldBeeCarpenterRig;
  actor: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    waitTimer: number;
    walkPhase: number;
    lines: string[];
  };
  exteriorGroup: THREE.Group;
  mikeHouseGroup: THREE.Group;
  cafeGroup: THREE.Group;
  restaurantGroup: THREE.Group;
  mikeHouseOrigin: { x: number; y: number; z: number };
  cafeOrigin: { x: number; y: number; z: number };
  restaurantOrigin: { x: number; y: number; z: number };
  mikeHouseInterior: MikeHouseInteriorResult;
  exteriorGroundHeightAt: (x: number, z: number) => number;
  villageY: number;
  summitHousePos: { x: number; y: number; z: number };
  waterWellPos: { x: number; y: number; z: number };
  appleTrees: { x: number; z: number }[];
  roadSamples: { x: number; y: number; z: number }[];
  cafeDoorExt: { x: number; z: number };
  cafeDoorLocal: { x: number; z: number };
  cafeSeats: TavernSeatRecord[];
  cafeBenchById: Map<string, OccupiableSeat>;
  restDoorExt: { x: number; z: number };
  restDoorLocal: { x: number; z: number };
  restSeats: TavernSeatRecord[];
  restBenchById: Map<string, OccupiableSeat>;
  restPatioSeat: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    foodX: number;
    foodY: number;
    foodZ: number;
    benchSpot?: OccupiableSeat;
  };
  marketStandExt: { x: number; z: number };
  marketVendorPos: { x: number; z: number };
  onGreetMarketVendor?: (mikeX: number, mikeZ: number) => void;
  triggerWellBucketDraw: () => void;
  extInteractable: WorldInteractable;
  houseInteractable: WorldInteractable;
  cafeInteractable: WorldInteractable;
  restInteractable: WorldInteractable;
}

export interface OldMikeRoutineController {
  getLocation: () => MikeLocation;
  getCurrentTask: () => MikeRoutineTaskId;
  interruptForCutscene: () => void;
  update: (
    elapsed: number,
    dt: number,
    isRaining: boolean,
    timeOfDay: number,
    playerX: number,
    playerZ: number,
    playerInMikeHouse: boolean,
    playerInCafe: boolean,
    playerInRestaurant: boolean,
  ) => void;
}

const TASK_SEQUENCE: MikeRoutineTaskId[] = [
  'pick_apples',
  'draw_water',
  'cook_hearth',
  'eat_meal',
  'drink_tea',
  'eat_fruit',
  'shop_market',
  'visit_cafe',
  'visit_restaurant',
  'sleep_bed',
];

function turnYawToward(cur: number, target: number, rate: number, dt: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * Math.min(1, dt * rate);
}

function makeTableMealPlateProp(): THREE.Group {
  const g = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
  const stewMat = new THREE.MeshStandardMaterial({
    color: 0xc96424,
    emissive: 0x3b1504,
    emissiveIntensity: 0.25,
    roughness: 0.34,
  });
  const potatoMat = new THREE.MeshStandardMaterial({ color: 0xe6c37a, roughness: 0.65 });
  const herbMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.68 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.132, 0.024, 14), plateMat);
  const stew = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.114, 0.022, 12), stewMat);
  stew.position.y = 0.016;
  const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), potatoMat);
  p1.position.set(-0.036, 0.03, 0.02);
  const p2 = p1.clone();
  p2.position.set(0.04, 0.028, -0.018);
  const herb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), herbMat);
  herb.scale.set(1.4, 0.4, 1.0);
  herb.position.y = 0.034;
  g.add(plate, stew, p1, p2, herb);
  g.visible = false;
  return g;
}

function makeTableCafeCupProp(): THREE.Group {
  const g = new THREE.Group();
  const saucerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
  const mugMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.28 });
  const fillMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0e, roughness: 0.14 });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.012, 12), saucerMat);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.092, 10), mugMat);
  mug.position.y = 0.05;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.041, 10), fillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.092;
  g.add(saucer, mug, fill);
  g.visible = false;
  return g;
}

/**
 * Autonomous living daily routine for Old Bee Mike once his hilltop house is completed.
 * Guides him seamlessly along the actual dirt mountain road & cobblestone town streets,
 * orchard apple trees, stone water well, his two-story interior (hearth cooking, dining,
 * tea, fruit, staircase & upstairs loft bed), the greengrocer (Manav), cafe, and restaurant.
 */
export function createOldMikeRoutine(cfg: OldMikeRoutineConfig): OldMikeRoutineController {
  const { rig, actor, mikeHouseInterior } = cfg;

  // Lightweight dedicated tableware props owned solely by Mike's cafe/restaurant visits
  const cafeCupProp = makeTableCafeCupProp();
  cfg.cafeGroup.add(cafeCupProp);
  const restIndoorPlateProp = makeTableMealPlateProp();
  cfg.restaurantGroup.add(restIndoorPlateProp);
  const restPatioPlateProp = makeTableMealPlateProp();
  cfg.exteriorGroup.add(restPatioPlateProp);

  // Exterior anchor points
  const houseDoorExt: Vec2 = { x: cfg.summitHousePos.x - 0.4, z: cfg.summitHousePos.z + 4.1 };
  const yardMid: Vec2 = { x: cfg.summitHousePos.x - 0.8, z: cfg.summitHousePos.z + 7.2 };
  const wellStand: Vec2 = { x: cfg.waterWellPos.x + 1.62, z: cfg.waterWellPos.z + 0.55 };

  // Build exact dirt mountain road polyline directly from MEADOW_ROAD_SAMPLES
  const dirtRoadDown: Vec2[] = [];
  const startIdx = Math.max(0, cfg.roadSamples.length - 5);
  for (let i = startIdx; i >= 0; i -= 4) {
    dirtRoadDown.push({ x: cfg.roadSamples[i].x, z: cfg.roadSamples[i].z });
  }
  const lastSample = cfg.roadSamples[0];
  if (lastSample && (dirtRoadDown.length === 0 || Math.hypot(dirtRoadDown[dirtRoadDown.length - 1].x - lastSample.x, dirtRoadDown[dirtRoadDown.length - 1].z - lastSample.z) > 1.0)) {
    dirtRoadDown.push({ x: lastSample.x, z: lastSample.z });
  }
  const dirtRoadUp: Vec2[] = dirtRoadDown.slice().reverse();

  // Cobblestone central street spine (x = 0) connecting mountain trail exit (-73.5) to shops
  const townSpineSouthToMid: Vec2[] = [
    { x: 0, z: -55.5 },
    { x: 0, z: -37.5 },
    { x: 0, z: -19.5 },
    { x: 0, z: -1.5 },
  ];
  const townSpineMidToNorth: Vec2[] = townSpineSouthToMid.slice().reverse();

  // Market (Manav Nektar) branch following z = -1.5 stone road cleanly in front of stall
  const toMarketFromDoor: Vec2[] = [
    yardMid,
    ...dirtRoadDown,
    ...townSpineSouthToMid,
    { x: 7.5, z: -1.5 },
    { x: cfg.marketStandExt.x, z: -1.5 },
    { x: cfg.marketStandExt.x, z: cfg.marketStandExt.z },
  ];
  const fromMarketToDoor: Vec2[] = [
    { x: cfg.marketStandExt.x, z: -1.5 },
    { x: 7.5, z: -1.5 },
    { x: 0, z: -1.5 },
    ...townSpineMidToNorth.slice(1),
    ...dirtRoadUp,
    yardMid,
    houseDoorExt,
  ];

  // Liman Kafe door branch following x = 0 center boulevard -> harbor promenade z = 12.4
  const toCafeFromDoor: Vec2[] = [
    yardMid,
    ...dirtRoadDown,
    ...townSpineSouthToMid,
    { x: 0, z: 12.4 },
    { x: cfg.cafeDoorExt.x, z: 12.4 },
    { x: cfg.cafeDoorExt.x, z: cfg.cafeDoorExt.z },
  ];
  const fromCafeToDoor: Vec2[] = [
    { x: cfg.cafeDoorExt.x, z: 12.4 },
    { x: 0, z: 12.4 },
    ...townSpineMidToNorth,
    ...dirtRoadUp,
    yardMid,
    houseDoorExt,
  ];

  // Denizci Restoranı covered outdoor terrace & tavern arched doorway branches
  const toRestPatioFromDoor: Vec2[] = [
    yardMid,
    ...dirtRoadDown,
    ...townSpineSouthToMid,
    { x: 0, z: 12.4 },
    { x: cfg.restPatioSeat.x, z: 12.4 },
    { x: cfg.restPatioSeat.x, z: 9.75 },
    { x: cfg.restPatioSeat.x, z: cfg.restPatioSeat.z },
  ];
  const fromRestPatioToDoor: Vec2[] = [
    { x: cfg.restPatioSeat.x, z: 9.75 },
    { x: cfg.restPatioSeat.x, z: 12.4 },
    { x: 0, z: 12.4 },
    ...townSpineMidToNorth,
    ...dirtRoadUp,
    yardMid,
    houseDoorExt,
  ];
  const toRestDoorFromDoor: Vec2[] = [
    yardMid,
    ...dirtRoadDown,
    ...townSpineSouthToMid,
    { x: 0, z: 12.4 },
    { x: cfg.restDoorExt.x, z: 12.4 },
    { x: cfg.restDoorExt.x, z: cfg.restDoorExt.z },
  ];
  const fromRestDoorToDoor: Vec2[] = [
    { x: cfg.restDoorExt.x, z: 12.4 },
    { x: 0, z: 12.4 },
    ...townSpineMidToNorth,
    ...dirtRoadUp,
    yardMid,
    houseDoorExt,
  ];

  // Mike's two-story house interior local coordinates (relative to mikeHouseOrigin)
  const inDoor: Vec2 = { x: 2.45, z: 3.72 };
  const inHallEast: Vec2 = { x: 3.35, z: 2.35 };
  const inHearthCook: Vec2 = { x: 4.20, z: 1.05 };
  const inHearthBucket: Vec2 = { x: 4.05, z: 0.22 };
  const inNorthEast: Vec2 = { x: 2.25, z: -0.25 };
  const inNorthMid: Vec2 = { x: 1.20, z: -2.35 };
  const inPrep: Vec2 = { x: -1.55, z: -3.55 };
  const inChairApproach: Vec2 = { x: -0.33, z: 0.08 };
  const inChairSeat = { x: -0.33, y: 0.24, z: 0.81, yaw: 0 };
  const inSouthMid: Vec2 = { x: 0.25, z: 3.52 };
  const inStairBotTurn: Vec2 = { x: -3.95, z: 3.48 };
  const inStairBot: Vec2 = { x: -5.05, z: 3.25 };
  const inStairTop: Vec2 = { x: -5.05, z: -1.65 };
  const inLoftTurn: Vec2 = { x: -4.65, z: -2.55 };
  const inLoftHall: Vec2 = { x: -1.35, z: -2.45 };
  const inBedSide: Vec2 = { x: -0.58, z: -3.05 };
  const inBedSleep = { x: 0.38, y: 2.66 + 0.78, z: -3.38 };

  // State
  let location: MikeLocation = 'exterior';
  let houseZone: HouseZone = 'door';
  let localX = actor.x;
  let localY = actor.y;
  let localZ = actor.z;
  let yaw = actor.yaw;
  let walkPhase = 0;

  let taskCursor = 0;
  let currentTask: MikeRoutineTaskId = 'pick_apples';
  let appleTreeToggle = 0;
  let restVisitToggle = 0;
  let cafeDrinkIsCoffee = true;
  let storedAppleCount = 2;
  let hasInitialized = false;

  let steps: RoutineStep[] = [];
  let stepIdx = 0;
  let waypointIdx = 0;
  let actTimer = 0;
  let actDuration = 0;
  let wellTriggeredThisAct = false;
  let marketGreetedThisAct = false;
  let currentLine = 'Güzel bir gün evlat, yapacak iş çok.';

  let claimedBench: OccupiableSeat | null = null;
  let activeIndoorSeat: TavernSeatRecord | null = null;
  let indoorSeatReached = false;

  const releaseClaimedSeat = () => {
    if (claimedBench && claimedBench.occupiedBy === 'Yaşlı Mile') {
      claimedBench.occupiedBy = null;
    }
    claimedBench = null;
    activeIndoorSeat = null;
    indoorSeatReached = false;
    cafeCupProp.visible = false;
    restIndoorPlateProp.visible = false;
    restPatioPlateProp.visible = false;
  };

  const hideAllProps = () => {
    rig.carryPlankGroup.visible = false;
    rig.hammerPivot.visible = false;
    rig.canePivot.visible = false;
    rig.appleBasketGroup.visible = false;
    rig.groceryBagGroup.visible = false;
    rig.waterBucketGroup.visible = false;
    rig.ladleProp.visible = false;
    rig.spoonProp.visible = false;
    rig.redAppleProp.visible = false;
    rig.umbrellaPivot.visible = false;
    if (rig.teaGlass) rig.teaGlass.visible = false;
    if (rig.coffeeCup) rig.coffeeCup.visible = false;
    if (rig.lemonadeGlass) rig.lemonadeGlass.visible = false;
    if (rig.forkProp) rig.forkProp.visible = false;
    rig.snackProp.visible = false;
  };

  const setBasketAppleCount = (count: number) => {
    for (let i = 0; i < rig.basketApples.length; i++) {
      rig.basketApples[i].visible = i < count;
    }
  };

  const setLocation = (next: MikeLocation) => {
    if (location === next && rig.root.parent) return;
    rig.root.parent?.remove(rig.root);
    location = next;
    if (next === 'exterior') {
      cfg.exteriorGroup.add(rig.root);
    } else if (next === 'mike_house') {
      cfg.mikeHouseGroup.add(rig.root);
    } else if (next === 'cafe') {
      cfg.cafeGroup.add(rig.root);
    } else {
      cfg.restaurantGroup.add(rig.root);
    }
  };

  const syncInteractablesAndMarker = () => {
    actor.lines[0] = currentLine;
    if (actor.lines.length > 1) actor.lines.length = 1;
    if (location === 'exterior') {
      actor.x = localX;
      actor.y = localY;
      actor.z = localZ;
      actor.yaw = yaw;
      cfg.extInteractable.consumed = false;
      cfg.extInteractable.x = localX;
      cfg.extInteractable.y = localY;
      cfg.extInteractable.z = localZ;
      cfg.extInteractable.storyText = currentLine;
      cfg.houseInteractable.consumed = true;
      cfg.cafeInteractable.consumed = true;
      cfg.restInteractable.consumed = true;
    } else if (location === 'mike_house') {
      // Keep world/minimap anchor at the house front doorway
      actor.x = houseDoorExt.x;
      actor.y = cfg.exteriorGroundHeightAt(houseDoorExt.x, houseDoorExt.z);
      actor.z = houseDoorExt.z;
      actor.yaw = yaw;
      cfg.extInteractable.consumed = true;
      cfg.houseInteractable.consumed = false;
      cfg.houseInteractable.x = cfg.mikeHouseOrigin.x + localX;
      cfg.houseInteractable.y = cfg.mikeHouseOrigin.y + localY + 0.5;
      cfg.houseInteractable.z = cfg.mikeHouseOrigin.z + localZ;
      cfg.houseInteractable.storyText = currentLine;
      cfg.cafeInteractable.consumed = true;
      cfg.restInteractable.consumed = true;
    } else if (location === 'cafe') {
      actor.x = cfg.cafeDoorExt.x;
      actor.y = cfg.villageY;
      actor.z = cfg.cafeDoorExt.z;
      actor.yaw = yaw;
      cfg.extInteractable.consumed = true;
      cfg.houseInteractable.consumed = true;
      cfg.cafeInteractable.consumed = false;
      cfg.cafeInteractable.x = cfg.cafeOrigin.x + localX;
      cfg.cafeInteractable.y = cfg.cafeOrigin.y + localY + 0.5;
      cfg.cafeInteractable.z = cfg.cafeOrigin.z + localZ;
      cfg.cafeInteractable.storyText = currentLine;
      cfg.restInteractable.consumed = true;
    } else {
      actor.x = cfg.restDoorExt.x;
      actor.y = cfg.villageY;
      actor.z = cfg.restDoorExt.z;
      actor.yaw = yaw;
      cfg.extInteractable.consumed = true;
      cfg.houseInteractable.consumed = true;
      cfg.cafeInteractable.consumed = true;
      cfg.restInteractable.consumed = false;
      cfg.restInteractable.x = cfg.restaurantOrigin.x + localX;
      cfg.restInteractable.y = cfg.restaurantOrigin.y + localY + 0.5;
      cfg.restInteractable.z = cfg.restaurantOrigin.z + localZ;
      cfg.restInteractable.storyText = currentLine;
    }
  };

  // Safe collision-free perimeter path between zones inside Mike's two-story house
  const buildHousePath = (from: HouseZone, to: HouseZone): Vec2[] => {
    if (from === to) return [];
    const pts: Vec2[] = [];
    let cur = from;
    if (cur === 'loft') {
      pts.push(inBedSide, inLoftHall, inLoftTurn, inStairTop, inStairBot, inStairBotTurn, inSouthMid, inDoor);
      cur = 'door';
      if (to === 'door') return pts;
    }
    if (cur === 'chair') {
      pts.push(inChairApproach, inNorthEast);
      if (to === 'prep') {
        pts.push(inNorthMid, inPrep);
        return pts;
      }
      if (to === 'hearth') {
        pts.push(inHearthCook);
        return pts;
      }
      pts.push(inHallEast, inDoor);
      cur = 'door';
    } else if (cur === 'prep') {
      pts.push(inNorthMid, inNorthEast);
      if (to === 'chair') {
        pts.push(inChairApproach);
        return pts;
      }
      if (to === 'hearth') {
        pts.push(inHearthCook);
        return pts;
      }
      pts.push(inHallEast, inDoor);
      cur = 'door';
    } else if (cur === 'hearth') {
      if (to === 'prep') {
        pts.push(inNorthEast, inNorthMid, inPrep);
        return pts;
      }
      if (to === 'chair') {
        pts.push(inNorthEast, inChairApproach);
        return pts;
      }
      pts.push(inHallEast, inDoor);
      cur = 'door';
    }
    // Now cur === 'door'
    if (to === 'hearth') pts.push(inHallEast, inHearthCook);
    else if (to === 'prep') pts.push(inHallEast, inNorthEast, inNorthMid, inPrep);
    else if (to === 'chair') pts.push(inHallEast, inNorthEast, inChairApproach);
    else if (to === 'loft') pts.push(inSouthMid, inStairBotTurn, inStairBot, inStairTop, inLoftTurn, inLoftHall, inBedSide);
    return pts;
  };

  const pushEnsureInsideHouse = (out: RoutineStep[], carry: CarryProp, line: string, basketCount?: number): HouseZone => {
    if (location === 'mike_house') return houseZone;
    // Assume caller is in exterior hilltop yard (if somehow elsewhere, go to house door)
    out.push({
      type: 'walk',
      points: [yardMid, houseDoorExt],
      speed: 2.9,
      carry,
      basketCount,
      line,
    });
    out.push({
      type: 'transition',
      toLocation: 'mike_house',
      x: inDoor.x,
      y: 0,
      z: inDoor.z,
      yaw: Math.PI,
      houseZone: 'door',
      carry,
      basketCount,
    });
    return 'door';
  };

  const pushEnsureOutsideDoor = (out: RoutineStep[], carry: CarryProp, line: string): void => {
    if (location === 'exterior') {
      if (Math.hypot(localX - houseDoorExt.x, localZ - houseDoorExt.z) > 2.2) {
        out.push({
          type: 'walk',
          points: [yardMid, houseDoorExt],
          speed: 2.8,
          carry,
          line,
        });
      }
      return;
    }
    if (location === 'mike_house') {
      const toDoor = buildHousePath(houseZone, 'door');
      if (toDoor.length > 0) {
        out.push({
          type: 'walk',
          points: toDoor,
          speed: 1.85,
          carry,
          endZone: 'door',
          line,
        });
      }
      out.push({
        type: 'transition',
        toLocation: 'exterior',
        x: houseDoorExt.x,
        y: cfg.exteriorGroundHeightAt(houseDoorExt.x, houseDoorExt.z),
        z: houseDoorExt.z,
        yaw: 0,
        carry,
      });
    }
  };

  const findFreeSeat = (seats: TavernSeatRecord[], benchMap: Map<string, OccupiableSeat>): TavernSeatRecord | null => {
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      if (s.isStool) continue;
      const b = benchMap.get(s.id);
      if (b && b.occupiedBy && b.occupiedBy !== 'Yaşlı Mile') continue;
      return s;
    }
    return seats[0] ?? null;
  };

  const queueNextTask = (timeOfDay: number) => {
    releaseClaimedSeat();
    mikeHouseInterior.mikeTeaSet.visible = false;
    mikeHouseInterior.mikeMealPlate.visible = false;
    mikeHouseInterior.setCookingActive(false, 0);
    mikeHouseInterior.setSleepingZActive(false, 0);

    const isLateNight = timeOfDay >= 22.0 || timeOfDay < 5.5;
    let task: MikeRoutineTaskId;
    if (isLateNight && currentTask !== 'sleep_bed') {
      task = 'sleep_bed';
    } else {
      task = TASK_SEQUENCE[taskCursor % TASK_SEQUENCE.length];
      taskCursor++;
    }
    currentTask = task;
    const plan: RoutineStep[] = [];

    if (task === 'pick_apples') {
      const tree = cfg.appleTrees[appleTreeToggle % cfg.appleTrees.length];
      appleTreeToggle++;
      const standX = tree.x < cfg.summitHousePos.x ? tree.x + 1.52 : tree.x - 1.52;
      const standZ = tree.z + 0.62;
      const midX = tree.x < cfg.summitHousePos.x ? cfg.summitHousePos.x - 5.4 : cfg.summitHousePos.x + 6.0;
      const midZ = cfg.summitHousePos.z + 7.2;
      const lineOut = 'Bahçedeki ağaçtan birkaç taze elma toplayayım.';
      const lineHome = 'Elmalar kıpkırmızı olmuş, bunları içeri tezgaha bırakayım.';
      if (location === 'mike_house') {
        pushEnsureOutsideDoor(plan, 'apple_basket', lineOut);
      }
      plan.push({
        type: 'walk',
        points: [yardMid, { x: midX, z: midZ }, { x: standX, z: standZ }],
        speed: 2.65,
        carry: 'apple_basket',
        basketCount: 0,
        line: lineOut,
      });
      plan.push({
        type: 'act',
        kind: 'pick_apples',
        duration: 8.5,
        faceX: tree.x,
        faceZ: tree.z,
        line: 'Bu senenin elmaları pek tatlı görünüyor.',
      });
      plan.push({
        type: 'walk',
        points: [{ x: midX, z: midZ }, yardMid, houseDoorExt],
        speed: 2.55,
        carry: 'apple_basket',
        basketCount: 5,
        line: lineHome,
      });
      plan.push({
        type: 'transition',
        toLocation: 'mike_house',
        x: inDoor.x,
        y: 0,
        z: inDoor.z,
        yaw: Math.PI,
        houseZone: 'door',
        carry: 'apple_basket',
        basketCount: 5,
      });
      plan.push({
        type: 'walk',
        points: buildHousePath('door', 'prep'),
        speed: 1.8,
        carry: 'apple_basket',
        basketCount: 5,
        endZone: 'prep',
        line: lineHome,
      });
      plan.push({
        type: 'act',
        kind: 'place_apples',
        duration: 2.4,
        faceYaw: Math.PI,
        line: 'Elmaları kaseye koydum, canın çekerse alabilirsin.',
      });
    } else if (task === 'draw_water') {
      const lineGo = 'Kuyudan biraz soğuk su çekip eve götüreyim.';
      const lineBack = 'Kova doldu, dikkatlice ocağın yanına bırakayım.';
      if (location === 'mike_house') {
        pushEnsureOutsideDoor(plan, 'none', lineGo);
      }
      plan.push({
        type: 'walk',
        points: [yardMid, wellStand],
        speed: 2.6,
        carry: 'none',
        line: lineGo,
      });
      plan.push({
        type: 'act',
        kind: 'draw_water',
        duration: 5.2,
        faceX: cfg.waterWellPos.x,
        faceZ: cfg.waterWellPos.z,
        line: 'Bu tepenin kuyu suyu buz gibidir evlat.',
      });
      plan.push({
        type: 'walk',
        points: [yardMid, houseDoorExt],
        speed: 2.35,
        carry: 'water_bucket',
        line: lineBack,
      });
      plan.push({
        type: 'transition',
        toLocation: 'mike_house',
        x: inDoor.x,
        y: 0,
        z: inDoor.z,
        yaw: Math.PI,
        houseZone: 'door',
        carry: 'water_bucket',
      });
      plan.push({
        type: 'walk',
        points: [inHallEast, inHearthBucket],
        speed: 1.7,
        carry: 'water_bucket',
        endZone: 'hearth',
        line: lineBack,
      });
      plan.push({
        type: 'act',
        kind: 'place_water',
        duration: 2.2,
        faceYaw: Math.PI / 2,
        line: 'Taze suyu ocağın yanına bıraktım.',
      });
    } else if (task === 'cook_hearth') {
      const lineGo = 'Ocakta sıcak bir çorba hazırlama vakti.';
      const zNow = pushEnsureInsideHouse(plan, 'none', lineGo);
      const path = buildHousePath(zNow, 'hearth');
      if (path.length > 0) {
        plan.push({ type: 'walk', points: path, speed: 1.85, carry: 'none', endZone: 'hearth', line: lineGo });
      }
      plan.push({
        type: 'act',
        kind: 'cook_hearth',
        duration: 13.5,
        faceYaw: Math.PI / 2,
        line: 'Ocakta sıcak yahni kaynıyor, kokusu tüm evi sardı.',
      });
    } else if (task === 'eat_meal') {
      const lineGo = 'Karnım acıktı, masaya oturup biraz yemek yiyeyim.';
      const zNow = pushEnsureInsideHouse(plan, 'none', lineGo);
      const path = buildHousePath(zNow, 'chair');
      if (path.length > 0) {
        plan.push({ type: 'walk', points: path, speed: 1.85, carry: 'none', endZone: 'chair', line: lineGo });
      }
      plan.push({
        type: 'act',
        kind: 'sit_eat_home',
        duration: 13.0,
        seatX: inChairSeat.x,
        seatY: inChairSeat.y,
        seatZ: inChairSeat.z,
        seatYaw: inChairSeat.yaw,
        line: 'Sıcak yemek insanın kemiklerini ısıtıyor.',
      });
      plan.push({
        type: 'walk',
        points: [inChairApproach],
        speed: 1.8,
        carry: 'none',
        endZone: 'chair',
        line: 'Çok şükür, ellerime sağlık.',
      });
    } else if (task === 'drink_tea') {
      const lineGo = 'Bir bardak demli çay içip soluklanayım.';
      const zNow = pushEnsureInsideHouse(plan, 'none', lineGo);
      const path = buildHousePath(zNow, 'chair');
      if (path.length > 0) {
        plan.push({ type: 'walk', points: path, speed: 1.85, carry: 'none', endZone: 'chair', line: lineGo });
      }
      plan.push({
        type: 'act',
        kind: 'sit_tea_home',
        duration: 11.5,
        seatX: inChairSeat.x,
        seatY: inChairSeat.y,
        seatZ: inChairSeat.z,
        seatYaw: inChairSeat.yaw,
        line: 'Sıcacık çay gibisi yok, tekneyi düşünmeye devam.',
      });
      plan.push({
        type: 'walk',
        points: [inChairApproach],
        speed: 1.8,
        carry: 'none',
        endZone: 'chair',
        line: 'İçim açıldı doğrusu.',
      });
    } else if (task === 'eat_fruit') {
      const linePrep = 'Tezgahtan bir elma alıp dışarıda hava alayım.';
      const zNow = pushEnsureInsideHouse(plan, 'none', linePrep);
      const toPrep = buildHousePath(zNow, 'prep');
      if (toPrep.length > 0) {
        plan.push({ type: 'walk', points: toPrep, speed: 1.85, carry: 'none', endZone: 'prep', line: linePrep });
      }
      plan.push({
        type: 'walk',
        points: buildHousePath('prep', 'door'),
        speed: 1.85,
        carry: 'red_apple',
        endZone: 'door',
        line: 'Taze elma yemeyi çok severim.',
      });
      plan.push({
        type: 'transition',
        toLocation: 'exterior',
        x: houseDoorExt.x,
        y: cfg.exteriorGroundHeightAt(houseDoorExt.x, houseDoorExt.z),
        z: houseDoorExt.z,
        yaw: 0,
        carry: 'red_apple',
      });
      plan.push({
        type: 'walk',
        points: [{ x: cfg.summitHousePos.x - 1.4, z: cfg.summitHousePos.z + 6.1 }],
        speed: 2.3,
        carry: 'red_apple',
        line: 'Temiz dağ havasında bir elma iyi gider.',
      });
      plan.push({
        type: 'act',
        kind: 'eat_fruit',
        duration: 9.0,
        faceYaw: 0.18,
        line: 'Kıtır kıtır, nefis olmuş bu elma!',
      });
    } else if (task === 'shop_market') {
      const lineDown = 'Toprak yoldan aşağı inip manavdan biraz erzak alacağım.';
      const lineUp = 'Manavdan taze ekmek ve sebze aldım, eve dönüyorum.';
      pushEnsureOutsideDoor(plan, 'none', lineDown);
      plan.push({
        type: 'walk',
        points: toMarketFromDoor,
        speed: 3.65,
        carry: 'none',
        line: lineDown,
      });
      plan.push({
        type: 'act',
        kind: 'buy_market',
        duration: 7.5,
        faceX: cfg.marketVendorPos.x,
        faceZ: cfg.marketVendorPos.z,
        line: 'Kolay gelsin Nektar, bana taze ekmekle birkaç meyve hazırlar mısın?',
      });
      plan.push({
        type: 'walk',
        points: fromMarketToDoor,
        speed: 3.55,
        carry: 'grocery_bag',
        line: lineUp,
      });
      plan.push({
        type: 'transition',
        toLocation: 'mike_house',
        x: inDoor.x,
        y: 0,
        z: inDoor.z,
        yaw: Math.PI,
        houseZone: 'door',
        carry: 'grocery_bag',
      });
      plan.push({
        type: 'walk',
        points: buildHousePath('door', 'prep'),
        speed: 1.75,
        carry: 'grocery_bag',
        endZone: 'prep',
        line: 'Aldıklarımı mutfak tezgahına yerleştireyim.',
      });
      plan.push({
        type: 'act',
        kind: 'place_groceries',
        duration: 2.5,
        faceYaw: Math.PI,
        line: 'Erzakları eve getirdim, birkaç gün yeter.',
      });
    } else if (task === 'visit_cafe') {
      cafeDrinkIsCoffee = !cafeDrinkIsCoffee;
      const lineGo = 'Kasabadaki Liman Kafe’ye inip bir sıcak içecek içeceğim.';
      const lineHome = 'Kafede güzelce dinlendim, şimdi tepeye eve çıkıyorum.';
      pushEnsureOutsideDoor(plan, 'none', lineGo);
      plan.push({
        type: 'walk',
        points: toCafeFromDoor,
        speed: 3.65,
        carry: 'none',
        line: lineGo,
      });
      plan.push({
        type: 'transition',
        toLocation: 'cafe',
        x: cfg.cafeDoorLocal.x,
        y: 0,
        z: cfg.cafeDoorLocal.z,
        yaw: Math.PI,
      });
      plan.push({
        type: 'act',
        kind: 'sit_cafe',
        duration: 20.0,
        line: cafeDrinkIsCoffee
          ? 'Liman Kafe’nin kahvesi yol yorgunluğunu hemen alıyor.'
          : 'Burada şömine başında çay içmek pek keyifli.',
      });
      plan.push({
        type: 'walk',
        points: [{ x: cfg.cafeDoorLocal.x, z: cfg.cafeDoorLocal.z }],
        speed: 1.9,
        carry: 'none',
        line: lineHome,
      });
      plan.push({
        type: 'transition',
        toLocation: 'exterior',
        x: cfg.cafeDoorExt.x,
        y: cfg.villageY,
        z: cfg.cafeDoorExt.z,
        yaw: 0,
      });
      plan.push({
        type: 'walk',
        points: fromCafeToDoor,
        speed: 3.55,
        carry: 'none',
        line: lineHome,
      });
    } else if (task === 'visit_restaurant') {
      const usePatio =
        restVisitToggle % 2 === 0 &&
        (!cfg.restPatioSeat.benchSpot || cfg.restPatioSeat.benchSpot.occupiedBy === null);
      restVisitToggle++;
      const lineGo = 'Bugün yemek pişirmeyeyim, Denizci Restoranı’na gidiyorum.';
      const lineHome = 'Restoranın yemeği şahaneydi, yavaş yavaş eve döneyim.';
      pushEnsureOutsideDoor(plan, 'none', lineGo);
      if (usePatio) {
        plan.push({
          type: 'walk',
          points: toRestPatioFromDoor,
          speed: 3.65,
          carry: 'none',
          allowPatioHeight: true,
          line: lineGo,
        });
        plan.push({
          type: 'act',
          kind: 'sit_rest_patio',
          duration: 20.0,
          seatX: cfg.restPatioSeat.x,
          seatY: cfg.restPatioSeat.y - 0.22,
          seatZ: cfg.restPatioSeat.z,
          seatYaw: cfg.restPatioSeat.yaw,
          line: 'Açık terasta yemek yemek bir başka güzel.',
        });
        plan.push({
          type: 'walk',
          points: fromRestPatioToDoor,
          speed: 3.55,
          carry: 'none',
          allowPatioHeight: true,
          line: lineHome,
        });
      } else {
        plan.push({
          type: 'walk',
          points: toRestDoorFromDoor,
          speed: 3.65,
          carry: 'none',
          line: lineGo,
        });
        plan.push({
          type: 'transition',
          toLocation: 'restaurant',
          x: cfg.restDoorLocal.x,
          y: 0,
          z: cfg.restDoorLocal.z,
          yaw: Math.PI,
        });
        plan.push({
          type: 'act',
          kind: 'sit_rest_indoor',
          duration: 20.0,
          line: 'Denizci Restoranı’nın yahnisi her zamanki gibi nefis.',
        });
        plan.push({
          type: 'walk',
          points: [{ x: cfg.restDoorLocal.x, z: cfg.restDoorLocal.z }],
          speed: 1.9,
          carry: 'none',
          line: lineHome,
        });
        plan.push({
          type: 'transition',
          toLocation: 'exterior',
          x: cfg.restDoorExt.x,
          y: cfg.villageY,
          z: cfg.restDoorExt.z,
          yaw: 0,
        });
        plan.push({
          type: 'walk',
          points: fromRestDoorToDoor,
          speed: 3.55,
          carry: 'none',
          line: lineHome,
        });
      }
    } else {
      // sleep_bed
      const lineGo = 'Gözlerim ağırlaştı, yukarı çıkıp biraz uyuyayım.';
      const zNow = pushEnsureInsideHouse(plan, 'none', lineGo);
      const path = buildHousePath(zNow, 'loft');
      if (path.length > 0) {
        plan.push({ type: 'walk', points: path, speed: 1.75, carry: 'none', endZone: 'loft', line: lineGo });
      }
      plan.push({
        type: 'act',
        kind: 'sleep_bed',
        duration: isLateNight ? 34.0 : 20.0,
        line: 'Zzz... eski tekne... gökyüzü rüzgarı...',
      });
    }

    steps = plan;
    stepIdx = 0;
    waypointIdx = 0;
    actTimer = 0;
    actDuration = 0;
    wellTriggeredThisAct = false;
    marketGreetedThisAct = false;
  };

  const applyCarryPose = (carry: CarryProp, swing: number, showUmbrella: boolean, basketCount = 5) => {
    hideAllProps();
    rig.umbrellaPivot.visible = showUmbrella;
    if (showUmbrella) {
      rig.umbrellaCanopyPivot.scale.set(1, 1, 1);
    }

    if (carry === 'apple_basket') {
      rig.appleBasketGroup.visible = true;
      setBasketAppleCount(basketCount);
      rig.leftArmPivot.rotation.set(-0.78, 0.24, -0.10);
      if (showUmbrella) {
        rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      } else {
        rig.rightArmPivot.rotation.set(-0.78, -0.24, 0.10);
      }
    } else if (carry === 'grocery_bag') {
      rig.canePivot.visible = true;
      rig.leftArmPivot.rotation.set(-0.26 + swing * 0.42, 0, -0.10);
      if (showUmbrella) {
        rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      } else {
        rig.groceryBagGroup.visible = true;
        rig.rightArmPivot.rotation.set(-0.14 - swing * 0.26, 0, 0.16);
      }
    } else if (carry === 'water_bucket') {
      rig.canePivot.visible = true;
      rig.leftArmPivot.rotation.set(-0.24 + swing * 0.36, 0, -0.10);
      if (showUmbrella) {
        rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      } else {
        rig.waterBucketGroup.visible = true;
        rig.rightArmPivot.rotation.set(-0.10 - swing * 0.18, 0, 0.22);
      }
    } else if (carry === 'red_apple') {
      rig.canePivot.visible = true;
      rig.leftArmPivot.rotation.set(-0.26 + swing * 0.44, 0, -0.10);
      if (showUmbrella) {
        rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      } else {
        rig.redAppleProp.visible = true;
        rig.rightArmPivot.rotation.set(-0.62 - swing * 0.16, -0.12, 0.12);
      }
    } else {
      rig.canePivot.visible = true;
      rig.leftArmPivot.rotation.set(-0.28 + swing * 0.48, 0, -0.10);
      if (showUmbrella) {
        rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      } else {
        rig.rightArmPivot.rotation.set(-swing * 0.48, 0, 0.12);
      }
    }
  };

  const interruptForCutscene = () => {
    hasInitialized = false;
    steps = [];
    stepIdx = 0;
    releaseClaimedSeat();
    hideAllProps();
    mikeHouseInterior.mikeTeaSet.visible = false;
    mikeHouseInterior.mikeMealPlate.visible = false;
    mikeHouseInterior.setCookingActive(false, 0);
    mikeHouseInterior.setSleepingZActive(false, 0);
    setLocation('exterior');
    rig.root.rotation.set(0, actor.yaw, 0);
    rig.pelvisGroup.position.y = 0.29;
    rig.bodyGroup.rotation.set(0, 0, 0);
    cfg.houseInteractable.consumed = true;
    cfg.cafeInteractable.consumed = true;
    cfg.restInteractable.consumed = true;
  };

  const computeYForLocation = (x: number, z: number, prevY: number, allowPatioHeight?: boolean): number => {
    if (location === 'exterior') {
      const gy = cfg.exteriorGroundHeightAt(x, z);
      if (allowPatioHeight && x >= 8.9 && x <= 12.2 && z >= 5.2 && z <= 9.85) {
        return Math.max(gy, cfg.villageY + 0.36);
      }
      return gy;
    }
    if (location === 'mike_house') {
      return mikeHouseInterior.groundHeightAt(
        cfg.mikeHouseOrigin.x + x,
        cfg.mikeHouseOrigin.z + z,
        cfg.mikeHouseOrigin.y + prevY,
      ) - cfg.mikeHouseOrigin.y;
    }
    return 0;
  };

  const advanceStep = () => {
    stepIdx++;
    waypointIdx = 0;
    actTimer = 0;
    actDuration = 0;
    wellTriggeredThisAct = false;
    marketGreetedThisAct = false;
  };

  const update = (
    elapsed: number,
    dt: number,
    isRaining: boolean,
    timeOfDay: number,
    playerX: number,
    playerZ: number,
    playerInMikeHouse: boolean,
    playerInCafe: boolean,
    playerInRestaurant: boolean,
  ) => {
    const safeDt = Math.min(dt, 0.1);
    if (!hasInitialized) {
      hasInitialized = true;
      setLocation('exterior');
      localX = actor.x;
      localZ = actor.z;
      localY = cfg.exteriorGroundHeightAt(localX, localZ);
      yaw = actor.yaw;
      houseZone = 'door';
      mikeHouseInterior.setStoredAppleCount(storedAppleCount);
      queueNextTask(timeOfDay);
    }

    if (stepIdx >= steps.length) {
      queueNextTask(timeOfDay);
    }

    const step = steps[stepIdx];
    const showUmbrellaOutdoors = location === 'exterior' && isRaining;

    // Reset dynamic torso/sleep offsets (overridden explicitly during seated/sleep acts)
    rig.pelvisGroup.position.y = 0.29;
    rig.bodyGroup.rotation.set(0, 0, 0);
    rig.leftWing.rotation.y = -0.44 - Math.sin(elapsed * 13.5) * 0.14;
    rig.rightWing.rotation.y = 0.44 + Math.sin(elapsed * 13.5) * 0.14;

    // Gentle conversational pause when player interacts with Mike while he is walking
    const sameRoomAsPlayer =
      (location === 'exterior' && !playerInMikeHouse && !playerInCafe && !playerInRestaurant) ||
      (location === 'mike_house' && playerInMikeHouse) ||
      (location === 'cafe' && playerInCafe) ||
      (location === 'restaurant' && playerInRestaurant);

    if (actor.waitTimer > 0) {
      actor.waitTimer = Math.max(0, actor.waitTimer - safeDt);
      if (step && step.type === 'walk' && sameRoomAsPlayer) {
        const originX =
          location === 'mike_house'
            ? cfg.mikeHouseOrigin.x
            : location === 'cafe'
              ? cfg.cafeOrigin.x
              : location === 'restaurant'
                ? cfg.restaurantOrigin.x
                : 0;
        const originZ =
          location === 'mike_house'
            ? cfg.mikeHouseOrigin.z
            : location === 'cafe'
              ? cfg.cafeOrigin.z
              : location === 'restaurant'
                ? cfg.restaurantOrigin.z
                : 0;
        const targetYaw = Math.atan2(playerX - (originX + localX), playerZ - (originZ + localZ));
        yaw = turnYawToward(yaw, targetYaw, 6.5, safeDt);
        applyCarryPose(step.carry, 0, showUmbrellaOutdoors, step.basketCount ?? 5);
        rig.leftLegPivot.rotation.x = 0;
        rig.rightLegPivot.rotation.x = 0;
        rig.headGroup.rotation.set(0.02 + Math.sin(elapsed * 4.2) * 0.04, 0, 0);
        rig.root.position.set(localX, localY, localZ);
        rig.root.rotation.set(0, yaw, 0);
        syncInteractablesAndMarker();
        return;
      }
    }

    if (!step) return;

    if (step.type === 'transition') {
      releaseClaimedSeat();
      setLocation(step.toLocation);
      localX = step.x;
      localY = step.y;
      localZ = step.z;
      yaw = step.yaw;
      if (step.houseZone) houseZone = step.houseZone;
      rig.root.position.set(localX, localY, localZ);
      rig.root.rotation.set(0, yaw, 0);
      advanceStep();
      syncInteractablesAndMarker();
      return;
    }

    if (step.type === 'walk') {
      currentLine = step.line;
      mikeHouseInterior.setCookingActive(false, elapsed);
      mikeHouseInterior.setSleepingZActive(false, elapsed);
      if (waypointIdx >= step.points.length) {
        if (step.endZone) houseZone = step.endZone;
        advanceStep();
        syncInteractablesAndMarker();
        return;
      }
      const goal = step.points[waypointIdx];
      const dx = goal.x - localX;
      const dz = goal.z - localZ;
      const dist = Math.hypot(dx, dz);
      const reachEps = waypointIdx === step.points.length - 1 ? 0.16 : 0.42;
      if (dist <= reachEps) {
        localX = goal.x;
        localZ = goal.z;
        localY = computeYForLocation(localX, localZ, localY, step.allowPatioHeight);
        waypointIdx++;
        if (waypointIdx >= step.points.length) {
          if (step.endZone) houseZone = step.endZone;
          advanceStep();
        }
      } else {
        const move = Math.min(dist, step.speed * safeDt);
        localX += (dx / dist) * move;
        localZ += (dz / dist) * move;
        localY = computeYForLocation(localX, localZ, localY, step.allowPatioHeight);
        yaw = turnYawToward(yaw, Math.atan2(dx, dz), 7.5, safeDt);
      }

      walkPhase += safeDt * (step.speed * 2.55);
      const swing = Math.sin(walkPhase) * 0.44;
      rig.leftLegPivot.rotation.x = swing;
      rig.rightLegPivot.rotation.x = -swing;
      applyCarryPose(step.carry, swing, showUmbrellaOutdoors, step.basketCount ?? 5);
      rig.pelvisGroup.position.y = 0.29 + Math.abs(Math.cos(walkPhase)) * 0.022;
      rig.headGroup.rotation.set(0.03, Math.sin(elapsed * 1.1) * 0.06, 0);
      rig.root.position.set(localX, localY, localZ);
      rig.root.rotation.set(0, yaw, 0);
      syncInteractablesAndMarker();
      return;
    }

    // Act step
    currentLine = step.line;
    if (actDuration === 0) {
      actDuration = step.duration;
      actTimer = 0;
      indoorSeatReached = false;
      if (step.kind === 'sit_cafe') {
        const seat = findFreeSeat(cfg.cafeSeats, cfg.cafeBenchById);
        if (seat) {
          activeIndoorSeat = seat;
          const bench = cfg.cafeBenchById.get(seat.id);
          if (bench) {
            bench.occupiedBy = 'Yaşlı Mile';
            claimedBench = bench;
          }
          cafeCupProp.position.set(
            seat.foodX - cfg.cafeOrigin.x,
            seat.foodY - cfg.cafeOrigin.y,
            seat.foodZ - cfg.cafeOrigin.z,
          );
        } else {
          indoorSeatReached = true;
        }
      } else if (step.kind === 'sit_rest_indoor') {
        const seat = findFreeSeat(cfg.restSeats, cfg.restBenchById);
        if (seat) {
          activeIndoorSeat = seat;
          const bench = cfg.restBenchById.get(seat.id);
          if (bench) {
            bench.occupiedBy = 'Yaşlı Mile';
            claimedBench = bench;
          }
          restIndoorPlateProp.position.set(
            seat.foodX - cfg.restaurantOrigin.x,
            seat.foodY - cfg.restaurantOrigin.y,
            seat.foodZ - cfg.restaurantOrigin.z,
          );
        } else {
          indoorSeatReached = true;
        }
      } else if (step.kind === 'sit_rest_patio') {
        if (cfg.restPatioSeat.benchSpot) {
          cfg.restPatioSeat.benchSpot.occupiedBy = 'Yaşlı Mile';
          claimedBench = cfg.restPatioSeat.benchSpot;
        }
        restPatioPlateProp.position.set(
          cfg.restPatioSeat.foodX,
          cfg.restPatioSeat.foodY,
          cfg.restPatioSeat.foodZ,
        );
        restPatioPlateProp.visible = true;
      }
    }

    // Walk smoothly inside the cafe or restaurant from the arched door to the claimed chair first
    if ((step.kind === 'sit_cafe' || step.kind === 'sit_rest_indoor') && activeIndoorSeat && !indoorSeatReached) {
      const origin = step.kind === 'sit_cafe' ? cfg.cafeOrigin : cfg.restaurantOrigin;
      const goalX = activeIndoorSeat.x - origin.x;
      const goalZ = activeIndoorSeat.z - origin.z;
      const dx = goalX - localX;
      const dz = goalZ - localZ;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.18) {
        indoorSeatReached = true;
        localX = goalX;
        localY = activeIndoorSeat.y - origin.y - 0.22;
        localZ = goalZ;
        yaw = activeIndoorSeat.yaw;
        if (step.kind === 'sit_rest_indoor') {
          restIndoorPlateProp.visible = true;
        }
      } else {
        const move = Math.min(dist, 1.95 * safeDt);
        localX += (dx / dist) * move;
        localZ += (dz / dist) * move;
        localY = 0;
        yaw = turnYawToward(yaw, Math.atan2(dx, dz), 7.5, safeDt);
        walkPhase += safeDt * 5.4;
        const swing = Math.sin(walkPhase) * 0.40;
        rig.leftLegPivot.rotation.x = swing;
        rig.rightLegPivot.rotation.x = -swing;
        applyCarryPose('none', swing, false);
        rig.headGroup.rotation.set(0.02, Math.sin(elapsed * 1.1) * 0.08, 0);
        rig.root.position.set(localX, localY, localZ);
        rig.root.rotation.set(0, yaw, 0);
        syncInteractablesAndMarker();
        return;
      }
    }

    actTimer += safeDt;
    const progress = THREE.MathUtils.clamp(actTimer / Math.max(0.01, actDuration), 0, 1);

    if (step.faceX !== undefined && step.faceZ !== undefined) {
      yaw = turnYawToward(yaw, Math.atan2(step.faceX - localX, step.faceZ - localZ), 6.5, safeDt);
    } else if (step.faceYaw !== undefined) {
      yaw = turnYawToward(yaw, step.faceYaw, 6.5, safeDt);
    }

    hideAllProps();
    rig.leftLegPivot.rotation.x = 0;
    rig.rightLegPivot.rotation.x = 0;
    rig.root.rotation.set(0, yaw, 0);

    switch (step.kind) {
      case 'pick_apples': {
        const picked = Math.min(5, Math.floor(progress * 5.6));
        rig.appleBasketGroup.visible = true;
        setBasketAppleCount(picked);
        rig.leftArmPivot.rotation.set(-0.78, 0.26, -0.10);
        const cycle = (actTimer * 0.68) % 1;
        const reachUp = Math.sin(cycle * Math.PI);
        rig.redAppleProp.visible = cycle > 0.42 && cycle < 0.88;
        if (showUmbrellaOutdoors && cycle < 0.15) {
          rig.umbrellaPivot.visible = true;
          rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
        } else {
          rig.rightArmPivot.rotation.set(
            THREE.MathUtils.lerp(-0.72, -2.55, reachUp),
            -0.18 + reachUp * 0.14,
            0.16 + reachUp * 0.22,
          );
        }
        rig.headGroup.rotation.set(-0.34 * reachUp, Math.sin(elapsed * 1.8) * 0.12, 0);
        rig.root.position.set(localX, localY, localZ);
        break;
      }
      case 'draw_water': {
        if (!wellTriggeredThisAct && actTimer >= 0.35) {
          wellTriggeredThisAct = true;
          cfg.triggerWellBucketDraw();
        }
        if (actTimer >= 2.9 && actTimer < 3.05) {
          cfg.triggerWellBucketDraw();
        }
        rig.leftArmPivot.rotation.set(-0.88, 0.18, -0.12);
        const crank = elapsed * 5.4;
        rig.rightArmPivot.rotation.set(-1.12 + Math.sin(crank) * 0.48, -0.16, 0.18 + Math.cos(crank) * 0.18);
        rig.bodyGroup.rotation.x = 0.20 + Math.sin(crank) * 0.06;
        rig.headGroup.rotation.set(0.24, 0, 0);
        rig.root.position.set(localX, localY, localZ);
        break;
      }
      case 'place_apples': {
        const leaning = Math.sin(progress * Math.PI);
        rig.appleBasketGroup.visible = progress < 0.58;
        setBasketAppleCount(5);
        if (progress >= 0.58) {
          mikeHouseInterior.setStoredAppleCount(Math.min(6, storedAppleCount + 2));
        }
        rig.leftArmPivot.rotation.set(-0.72 - leaning * 0.38, 0.2, -0.1);
        rig.rightArmPivot.rotation.set(-0.72 - leaning * 0.38, -0.2, 0.1);
        rig.bodyGroup.rotation.x = leaning * 0.24;
        rig.headGroup.rotation.set(leaning * 0.22, 0, 0);
        rig.root.position.set(localX, localY, localZ);
        if (actTimer >= actDuration) {
          storedAppleCount = Math.min(6, storedAppleCount + 2);
        }
        break;
      }
      case 'place_water': {
        const leaning = Math.sin(progress * Math.PI);
        rig.waterBucketGroup.visible = progress < 0.58;
        if (progress >= 0.58) {
          mikeHouseInterior.homeWaterBucket.visible = true;
        }
        rig.canePivot.visible = true;
        rig.leftArmPivot.rotation.set(-0.34, 0, -0.12);
        rig.rightArmPivot.rotation.set(-0.42 - leaning * 0.52, -0.1, 0.2);
        rig.bodyGroup.rotation.x = leaning * 0.32;
        rig.headGroup.rotation.set(leaning * 0.26, 0, 0);
        rig.root.position.set(localX, localY, localZ);
        break;
      }
      case 'place_groceries': {
        const leaning = Math.sin(progress * Math.PI);
        rig.groceryBagGroup.visible = progress < 0.58;
        if (progress >= 0.58) {
          mikeHouseInterior.homeGroceryBag.visible = true;
        }
        rig.canePivot.visible = true;
        rig.leftArmPivot.rotation.set(-0.32, 0, -0.1);
        rig.rightArmPivot.rotation.set(-0.64 - leaning * 0.36, -0.12, 0.16);
        rig.bodyGroup.rotation.x = leaning * 0.22;
        rig.headGroup.rotation.set(leaning * 0.2, 0, 0);
        rig.root.position.set(localX, localY, localZ);
        break;
      }
      case 'cook_hearth': {
        mikeHouseInterior.setCookingActive(true, elapsed);
        rig.ladleProp.visible = true;
        const stir = elapsed * 3.1;
        rig.leftArmPivot.rotation.set(-0.46, 0.12, -0.16);
        rig.rightArmPivot.rotation.set(-1.06 + Math.sin(stir) * 0.18, -0.18 + Math.cos(stir) * 0.26, 0.12);
        rig.bodyGroup.rotation.x = 0.14 + Math.sin(stir * 0.5) * 0.04;
        rig.headGroup.rotation.set(0.22, Math.sin(stir * 0.7) * 0.08, 0);
        rig.root.position.set(localX, localY, localZ);
        if (actTimer >= actDuration) {
          mikeHouseInterior.setCookingActive(false, elapsed);
        }
        break;
      }
      case 'sit_eat_home': {
        localX = step.seatX ?? inChairSeat.x;
        localY = step.seatY ?? inChairSeat.y;
        localZ = step.seatZ ?? inChairSeat.z;
        yaw = step.seatYaw ?? inChairSeat.yaw;
        mikeHouseInterior.mikeMealPlate.visible = true;
        rig.spoonProp.visible = true;
        rig.leftLegPivot.rotation.x = -1.36;
        rig.rightLegPivot.rotation.x = -1.36;
        const bite = 0.5 + 0.5 * Math.sin(elapsed * 2.9);
        rig.leftArmPivot.rotation.set(-0.62, 0.22, -0.14);
        rig.rightArmPivot.rotation.set(-0.68 - bite * 0.58, -0.22, 0.14);
        rig.headGroup.rotation.set(0.18 - bite * 0.16 + Math.sin(elapsed * 11) * (bite > 0.75 ? 0.035 : 0), 0, 0);
        rig.root.position.set(localX, localY, localZ);
        rig.root.rotation.set(0, yaw, 0);
        if (actTimer >= actDuration) {
          mikeHouseInterior.mikeMealPlate.visible = false;
          localY = 0;
        }
        break;
      }
      case 'sit_tea_home': {
        localX = step.seatX ?? inChairSeat.x;
        localY = step.seatY ?? inChairSeat.y;
        localZ = step.seatZ ?? inChairSeat.z;
        yaw = step.seatYaw ?? inChairSeat.yaw;
        const sipWave = Math.sin(elapsed * 1.9);
        const lifting = sipWave > -0.15;
        const sip = lifting ? THREE.MathUtils.clamp((sipWave + 0.15) / 1.15, 0, 1) : 0;
        mikeHouseInterior.mikeTeaSet.visible = !lifting;
        if (rig.teaGlass) rig.teaGlass.visible = lifting;
        rig.leftLegPivot.rotation.x = -1.36;
        rig.rightLegPivot.rotation.x = -1.36;
        rig.leftArmPivot.rotation.set(-0.56, 0.20, -0.14);
        rig.rightArmPivot.rotation.set(-0.68 - sip * 0.56, -0.20, 0.14);
        rig.headGroup.rotation.set(0.08 - sip * 0.12, Math.sin(elapsed * 0.6) * 0.06, 0);
        rig.root.position.set(localX, localY, localZ);
        rig.root.rotation.set(0, yaw, 0);
        if (actTimer >= actDuration) {
          mikeHouseInterior.mikeTeaSet.visible = false;
          localY = 0;
        }
        break;
      }
      case 'eat_fruit': {
        rig.canePivot.visible = true;
        rig.leftArmPivot.rotation.set(-0.28, 0, -0.10);
        if (showUmbrellaOutdoors) {
          rig.umbrellaPivot.visible = true;
          rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
          rig.headGroup.rotation.set(0.02, Math.sin(elapsed * 1.1) * 0.1, 0);
        } else {
          rig.redAppleProp.visible = true;
          const munch = 0.5 + 0.5 * Math.sin(elapsed * 2.7);
          rig.rightArmPivot.rotation.set(-0.82 - munch * 0.44, -0.18, 0.15);
          rig.headGroup.rotation.set(0.08 - munch * 0.09 + Math.sin(elapsed * 12) * (munch > 0.72 ? 0.032 : 0), Math.sin(elapsed * 0.7) * 0.12, 0);
        }
        rig.root.position.set(localX, localY, localZ);
        if (actTimer >= actDuration && storedAppleCount > 1) {
          storedAppleCount--;
          mikeHouseInterior.setStoredAppleCount(storedAppleCount);
        }
        break;
      }
      case 'buy_market': {
        if (!marketGreetedThisAct) {
          marketGreetedThisAct = true;
          cfg.onGreetMarketVendor?.(localX, localZ);
        }
        rig.canePivot.visible = true;
        rig.leftArmPivot.rotation.set(-0.30, 0, -0.10);
        if (showUmbrellaOutdoors) {
          rig.umbrellaPivot.visible = true;
          rig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
        } else {
          rig.groceryBagGroup.visible = progress > 0.68;
          const talkWave = Math.sin(elapsed * 4.4);
          rig.rightArmPivot.rotation.set(
            progress > 0.68 ? -0.22 : -0.72 + talkWave * 0.22,
            -0.14,
            0.16,
          );
        }
        rig.headGroup.rotation.set(Math.sin(elapsed * 3.8) * 0.09, Math.sin(elapsed * 1.6) * 0.08, 0);
        rig.root.position.set(localX, localY, localZ);
        break;
      }
      case 'sit_cafe': {
        const sipWave = Math.sin(elapsed * 1.85);
        const lifting = sipWave > -0.1;
        const sip = lifting ? THREE.MathUtils.clamp((sipWave + 0.1) / 1.1, 0, 1) : 0;
        cafeCupProp.visible = Boolean(activeIndoorSeat) && !lifting;
        if (cafeDrinkIsCoffee && rig.coffeeCup) rig.coffeeCup.visible = lifting;
        else if (rig.teaGlass) rig.teaGlass.visible = lifting;
        rig.leftLegPivot.rotation.x = -1.36;
        rig.rightLegPivot.rotation.x = -1.36;
        rig.leftArmPivot.rotation.set(-0.56, 0.20, -0.14);
        rig.rightArmPivot.rotation.set(-0.68 - sip * 0.54, -0.20, 0.14);
        rig.headGroup.rotation.set(0.06 - sip * 0.12, Math.sin(elapsed * 0.65) * 0.10, 0);
        rig.root.position.set(localX, localY, localZ);
        rig.root.rotation.set(0, yaw, 0);
        if (actTimer >= actDuration) {
          releaseClaimedSeat();
          localY = 0;
        }
        break;
      }
      case 'sit_rest_patio':
      case 'sit_rest_indoor': {
        if (step.kind === 'sit_rest_patio') {
          localX = step.seatX ?? cfg.restPatioSeat.x;
          localY = step.seatY ?? (cfg.restPatioSeat.y - 0.22);
          localZ = step.seatZ ?? cfg.restPatioSeat.z;
          yaw = step.seatYaw ?? cfg.restPatioSeat.yaw;
        }
        rig.spoonProp.visible = true;
        rig.leftLegPivot.rotation.x = -1.36;
        rig.rightLegPivot.rotation.x = -1.36;
        const bite = 0.5 + 0.5 * Math.sin(elapsed * 2.8);
        rig.leftArmPivot.rotation.set(-0.60, 0.22, -0.14);
        rig.rightArmPivot.rotation.set(-0.68 - bite * 0.56, -0.22, 0.14);
        rig.headGroup.rotation.set(0.16 - bite * 0.15 + Math.sin(elapsed * 10.5) * (bite > 0.74 ? 0.032 : 0), Math.sin(elapsed * 0.55) * 0.08, 0);
        rig.root.position.set(localX, localY, localZ);
        rig.root.rotation.set(0, yaw, 0);
        if (actTimer >= actDuration) {
          releaseClaimedSeat();
          localY = step.kind === 'sit_rest_patio' ? cfg.villageY + 0.36 : 0;
        }
        break;
      }
      case 'sleep_bed': {
        mikeHouseInterior.setSleepingZActive(true, elapsed);
        const breath = Math.sin(elapsed * 1.55);
        localX = inBedSleep.x;
        localY = inBedSleep.y + breath * 0.012;
        localZ = inBedSleep.z;
        rig.root.position.set(localX, localY, localZ);
        // -PI/2 around X rests head (+Y) squarely onto north cream pillow (-Z) with face (+Z) upward
        rig.root.rotation.set(-Math.PI / 2, 0, Math.sin(elapsed * 0.4) * 0.03);
        rig.leftArmPivot.rotation.set(0.06, 0, -0.16);
        rig.rightArmPivot.rotation.set(0.06, 0, 0.16);
        rig.leftLegPivot.rotation.x = 0.05;
        rig.rightLegPivot.rotation.x = 0.03;
        rig.headGroup.rotation.set(0.04, Math.sin(elapsed * 0.35) * 0.10, 0);
        rig.leftWing.rotation.y = -0.34;
        rig.rightWing.rotation.y = 0.34;
        if (actTimer >= actDuration) {
          mikeHouseInterior.setSleepingZActive(false, elapsed);
          localX = inBedSide.x;
          localY = 2.66;
          localZ = inBedSide.z;
          yaw = -Math.PI / 2;
          houseZone = 'loft';
          rig.root.rotation.set(0, yaw, 0);
        }
        break;
      }
    }

    if (actTimer >= actDuration) {
      advanceStep();
    }
    syncInteractablesAndMarker();
  };

  return {
    getLocation: () => location,
    getCurrentTask: () => currentTask,
    interruptForCutscene,
    update,
  };
}

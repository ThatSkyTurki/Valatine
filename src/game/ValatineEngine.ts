import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ValatineAudio } from './audio';
import {
  createBoxCollider,
  getSupportShadowY,
  resolveCameraObstruction,
  resolveHorizontalCollisions,
  resolveVerticalCollisions,
} from './collision';
import {
  createCampTentModel,
  createCharacterModel,
  createFlyingBoat,
  SHARED_MODEL_TEXTURES,
  type CharacterRig,
  type FlyingBoatRig,
  type OldBeeCarpenterRig,
} from './models';
import { getLocale, type GameLanguage } from './i18n';
import {
  getActiveNpcTalkers,
  getBenchSeatXZ,
  grantBenchPermission,
  startNpcConversation,
  type BeeNpcAgent,
  type BenchSpot,
} from './npcSystem';
import {
  createProceduralTextures,
  disposeObjectHierarchy,
  isMobileDeviceGpu,
  type ProceduralTextureSet,
} from './textures';
import {
  BAG_CATALOG,
  FRUIT_CATALOG,
  HAT_CATALOG,
  OUTFIT_CATALOG,
  QUEST_REWARD_SHELLS,
  RAINCOAT_CATALOG,
  SHOE_CATALOG,
  SHOP_STANDARD_PRICE,
  SOCK_CATALOG,
  SWORD_CATALOG,
  TENT_FABRIC_COST,
  TENT_SHELL_COST,
  TENT_WOOD_COST,
  WOOD_PER_TREE,
  type ActiveNpcTalker,
  type CameraPoseId,
  type CaptainMikeQuestSnapshot,
  type CraftedHouseKey,
  type DrinkType,
  type GamePhase,
  type GameSettings,
  type GameStateSnapshot,
  type GraphicsPreset,
  type GraphicsQuality,
  type GrassDetailLevel,
  type HouseKeyMaterialId,
  type InteractablePrompt,
  type InventoryItemId,
  type MeadowStoryStage,
  type NearbyNpcChat,
  type NpcDensityLevel,
  type NpcMapMarker,
  type OverheadSpeechBubble,
  type PlacedTentData,
  type RestaurantDishId,
  type SandDetailLevel,
  type ShadowQualityLevel,
  type SideQuestSnapshot,
  type StoryBeat,
  type VirtualInputState,
  type WardrobeColorSlot,
  type WardrobeColors,
  type MiyaStage,
  type SavedGameData,
  type WorldZone,
} from './types';
import {
  hydrateSavedGame,
  persistSavedGame,
  readSyncSavedGame,
} from './saveStorage';
import {
  buildSailorMeadowWorld,
  type SailorMeadowWorldScene,
} from './sailorMeadowWorld';
import {
  buildWhisperingForestWorld,
  type WhisperingForestWorldScene,
} from './whisperingForestWorld';
import { FOREST_CRASH_SPOT } from './worldMapData';
import {
  buildIslandWorld,
  buildOpenWorld,
  buildSkyPrologueScene,
  getSharedWorldGeometries,
  type IslandWorldScene,
  type OpenWorldScene,
  type SkyPrologueScene,
  type WorldGraphicsOptions,
  type WorldInteractable,
} from './worlds';
import {
  createGlobalRainParticles,
  type GlobalRainParticleController,
} from './weatherSystem';
import {
  createFootstepEffects,
  type FootstepEffectsController,
} from './footstepEffects';

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVelocity: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uVelocity;
    varying vec2 vUv;
    void main() {
      float speed = length(uVelocity);
      if (speed < 0.0005) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec4 acc = vec4(0.0);
      const int SAMPLES = 7;
      for (int i = 0; i < SAMPLES; i++) {
        float t = (float(i) / float(SAMPLES - 1)) - 0.5;
        vec2 offset = uVelocity * t;
        acc += texture2D(tDiffuse, clamp(vUv + offset, vec2(0.001), vec2(0.999)));
      }
      gl_FragColor = acc / float(SAMPLES);
    }
  `,
};

const SunRaysShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSunScreenPos: { value: new THREE.Vector2(0.5, 0.5) },
    uSunColor: { value: new THREE.Color(0xffdfa0) },
    uIntensity: { value: 0.0 },
    uAspect: { value: 1.77 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunScreenPos;
    uniform vec3 uSunColor;
    uniform float uIntensity;
    uniform float uAspect;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.002) {
        gl_FragColor = base;
        return;
      }

      vec2 delta = vUv - uSunScreenPos;
      vec2 aspectDelta = vec2(delta.x * uAspect, delta.y);
      float sunDist = length(aspectDelta);

      // Crepuscular volumetric light shafts occluded by hills, trees, ships, and roofs
      vec2 stepUv = delta * (0.86 / 16.0);
      vec2 coord = vUv;
      float illuminationDecay = 1.0;
      float shafts = 0.0;
      for (int i = 0; i < 16; i++) {
        coord -= stepUv;
        vec2 cClamped = clamp(coord, vec2(0.002), vec2(0.998));
        vec3 sCol = texture2D(tDiffuse, cClamped).rgb;
        float lum = dot(sCol, vec3(0.299, 0.587, 0.114));
        float skyMask = smoothstep(0.52, 0.96, lum);
        shafts += skyMask * illuminationDecay * 0.068;
        illuminationDecay *= 0.915;
      }

      float radialFalloff = smoothstep(1.35, 0.04, sunDist);
      float sunCoreHalo = exp(-sunDist * 5.2) * 0.42 + exp(-sunDist * 1.45) * 0.14;
      vec3 rtxLight = uSunColor * (shafts * radialFalloff * 0.95 + sunCoreHalo) * uIntensity;

      // Filmic soft-add composite so bright highlights bloom cleanly without harsh clipping
      vec3 outCol = base.rgb + rtxLight * (1.0 - base.rgb * 0.38);
      gl_FragColor = vec4(outCol, base.a);
    }
  `,
};

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _sunProjVec = new THREE.Vector3();
const _camForwardVec = new THREE.Vector3();
const _skyBgTitle = new THREE.Color(0x23345e);
const _skyBgStorm = new THREE.Color(0x1e1538);
const _skyBgIsland = new THREE.Color(0x1d5873);
const _skyBgOpen = new THREE.Color(0x206885);
const _skyBgCurrent = new THREE.Color(0x23345e);

const _zenithTitle = new THREE.Color(0x142147);
const _zenithStorm = new THREE.Color(0x120d26);
const _zenithIsland = new THREE.Color(0x123e66);
const _zenithOpen = new THREE.Color(0x134e78);

const _horizonTitle = new THREE.Color(0xc96f5b);
const _horizonStorm = new THREE.Color(0x402c5e);
const _horizonIsland = new THREE.Color(0x4ea3ab);
const _horizonOpen = new THREE.Color(0x55b8ad);

const _sunTitle = new THREE.Color(0xe8b868);
const _sunStorm = new THREE.Color(0x7d6eb8);
const _sunOpen = new THREE.Color(0xf0c975);

// Day-Night Cycle Palette (Pre-allocated Zero-GC Colors)
const _bgDawn = new THREE.Color(0xd98772);
const _bgSunset = new THREE.Color(0xc46158);
const _bgNight = new THREE.Color(0x040712);
const _bgOvercastDay = new THREE.Color(0x52677d);
const _bgOvercastNight = new THREE.Color(0x060a14);

const _zenithDawn = new THREE.Color(0x3a4d82);
const _zenithSunset = new THREE.Color(0x282d5e);
const _zenithNight = new THREE.Color(0x02040d);
const _zenithOvercastDay = new THREE.Color(0x36495f);
const _zenithOvercastNight = new THREE.Color(0x040710);

const _horizonDawn = new THREE.Color(0xf6aa78);
const _horizonSunset = new THREE.Color(0xf28258);
const _horizonNight = new THREE.Color(0x091328);
const _horizonOvercastDay = new THREE.Color(0x708498);
const _horizonOvercastNight = new THREE.Color(0x0c1526);

const _sunDawn = new THREE.Color(0xffc878);
const _sunSunset = new THREE.Color(0xff8e53);
const _moonNight = new THREE.Color(0xe2eeff);

const _hemiSkyDay = new THREE.Color(0x7dd3fc);
const _hemiSkySunset = new THREE.Color(0xfba176);
const _hemiSkyNight = new THREE.Color(0x1d2f58);
const _hemiGroundDay = new THREE.Color(0x1b362b);
const _hemiGroundNight = new THREE.Color(0x050912);

const _keyDay = new THREE.Color(0xffdfb0);
const _keyDawn = new THREE.Color(0xffb878);
const _keySunset = new THREE.Color(0xff965a);
const _keyNight = new THREE.Color(0xaac8ff);

const _rimDay = new THREE.Color(0x2dd4bf);
const _rimSunset = new THREE.Color(0xf472b6);
const _rimNight = new THREE.Color(0x2e4a84);

const _tmpBgTarget = new THREE.Color();
const _tmpZenithTarget = new THREE.Color();
const _tmpHorizonTarget = new THREE.Color();
const _tmpSunTarget = new THREE.Color();
const _tmpHemiSky = new THREE.Color();
const _tmpHemiGround = new THREE.Color();
const _tmpKeyColor = new THREE.Color();
const _tmpRimColor = new THREE.Color();
const _lightningKeyColor = new THREE.Color(0xe0f2fe);
const _lightningHorizonColor = new THREE.Color(0xdbeafe);
const _bgPitchForest = new THREE.Color(0x020408);
const _zenithPitchForest = new THREE.Color(0x010205);
const _horizonPitchForest = new THREE.Color(0x04070f);
const _hemiSkyPitchForest = new THREE.Color(0x0a1324);
const _hemiGroundPitchForest = new THREE.Color(0x020407);
const _talkerProjVec = new THREE.Vector3();

type SideQuestKind = 'seashell' | 'npc_talk' | 'cafe_drink' | 'apple' | 'wood_or_break' | 'tettira';
type SideQuestZone = 'open_world' | 'sailor_meadow' | 'whispering_forest';

interface SideQuestDef {
  id: string;
  kind: SideQuestKind;
  target: number;
  rewardShells: number;
}

const SIDE_QUESTS_BY_ZONE: Record<SideQuestZone, SideQuestDef[]> = {
  open_world: [
    { id: 'ow_shells', kind: 'seashell', target: 3, rewardShells: 12 },
    { id: 'ow_npcs', kind: 'npc_talk', target: 3, rewardShells: 12 },
    { id: 'ow_cafe', kind: 'cafe_drink', target: 1, rewardShells: 15 },
  ],
  sailor_meadow: [
    { id: 'sm_apples', kind: 'apple', target: 3, rewardShells: 15 },
    { id: 'sm_residents', kind: 'npc_talk', target: 3, rewardShells: 15 },
    { id: 'sm_shells', kind: 'seashell', target: 3, rewardShells: 15 },
    { id: 'sm_wood_crate', kind: 'wood_or_break', target: 1, rewardShells: 18 },
  ],
  whispering_forest: [
    { id: 'wf_shells', kind: 'seashell', target: 3, rewardShells: 16 },
    { id: 'wf_tettira', kind: 'tettira', target: 2, rewardShells: 20 },
    { id: 'wf_wood', kind: 'wood_or_break', target: 1, rewardShells: 18 },
  ],
};

// Biomechanical Gait Keyframes: [u (0..1), hipX, kneeX, ankleX]
// Negative hipX = swing forward; Positive kneeX = bend shin backward;
// Negative ankleX = dorsiflex (toes up); Positive ankleX = plantarflex (push-off)
const WALK_GAIT_KEYS: readonly [number, number, number, number][] = [
  [0.0, -0.44, 0.06, -0.26], // Heel strike
  [0.12, -0.24, 0.22, 0.04], // Loading response / foot flat
  [0.28, 0.04, 0.07, -0.09], // Mid-stance vault
  [0.44, 0.3, 0.16, 0.14], // Heel-off
  [0.54, 0.36, 0.48, 0.4], // Toe-off push
  [0.68, -0.05, 0.94, -0.04], // Mid-swing ground clearance
  [0.86, -0.46, 0.18, -0.22], // Terminal swing reach
  [1.0, -0.44, 0.06, -0.26],
];

const RUN_GAIT_KEYS: readonly [number, number, number, number][] = [
  [0.0, -0.66, 0.24, -0.14], // Initial contact
  [0.12, -0.18, 0.5, -0.16], // Mid-stance impact absorption
  [0.26, 0.36, 0.24, 0.28], // Propulsion
  [0.38, 0.66, 0.42, 0.56], // Explosive toe-off into flight
  [0.54, 0.18, 1.54, 0.22], // Early swing / high heel tuck
  [0.72, -0.58, 1.18, -0.14], // Forward knee drive
  [0.88, -0.78, 0.32, -0.2], // Terminal swing reach
  [1.0, -0.66, 0.24, -0.14],
];

interface GaitSample {
  hip: number;
  knee: number;
  ankle: number;
}

const _leftLegGait: GaitSample = { hip: 0, knee: 0, ankle: 0 };
const _rightLegGait: GaitSample = { hip: 0, knee: 0, ankle: 0 };

function sampleGaitKeyframes(
  keys: readonly [number, number, number, number][],
  uRaw: number,
  out: GaitSample,
): void {
  const u = ((uRaw % 1) + 1) % 1;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (u >= a[0] && u <= b[0]) {
      const span = b[0] - a[0];
      const linear = span > 0 ? (u - a[0]) / span : 0;
      const t = 0.5 - 0.5 * Math.cos(Math.PI * linear);
      out.hip = a[1] + (b[1] - a[1]) * t;
      out.knee = a[2] + (b[2] - a[2]) * t;
      out.ankle = a[3] + (b[3] - a[3]) * t;
      return;
    }
  }
  const first = keys[0];
  out.hip = first[1];
  out.knee = first[2];
  out.ankle = first[3];
}

function sampleBlendedGait(uRaw: number, runMix: number, strideScale: number, out: GaitSample): void {
  sampleGaitKeyframes(WALK_GAIT_KEYS, uRaw, out);
  if (runMix > 0.001) {
    const wHip = out.hip;
    const wKnee = out.knee;
    const wAnkle = out.ankle;
    sampleGaitKeyframes(RUN_GAIT_KEYS, uRaw, out);
    out.hip = THREE.MathUtils.lerp(wHip, out.hip, runMix);
    out.knee = THREE.MathUtils.lerp(wKnee, out.knee, runMix);
    out.ankle = THREE.MathUtils.lerp(wAnkle, out.ankle, runMix);
  }
  out.hip *= strideScale;
}

export class ValatineEngine {
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private textures!: ProceduralTextureSet;
  private audio: ValatineAudio;

  private isSoftwareGl = false;
  private isMobileGpu = false;
  private contextLost = false;
  private contextLostTimer = 0;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Post-processing (Bloom + RTX Sun Rays + optional directional Motion Blur)
  private composer: EffectComposer | null = null;
  private composerRT: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private sunRaysPass: ShaderPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private useBloomComposer = false;
  private prevBlurCamYaw = 0;
  private prevBlurCamPitch = 0.28;

  // Lighting rig & atmospheric sky dome
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;
  private skyDome!: THREE.Mesh;
  private skyUniforms = {
    uTopColor: { value: new THREE.Color(0x16244f) },
    uHorizonColor: { value: new THREE.Color(0xf0937a) },
    uBottomColor: { value: new THREE.Color(0x16244f) },
    uSunColor: { value: new THREE.Color(0xfde68a) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.35, -0.75).normalize() },
    uSunGlow: { value: 1.0 },
    uRtxMode: { value: 1.0 },
    uNightMix: { value: 0.0 },
    uMoonMode: { value: 0.5 },
    uRainMix: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  // Actors & worlds
  private valatine!: CharacterRig;
  private kael!: CharacterRig;
  private flyingBoat!: FlyingBoatRig;
  private contactShadow!: THREE.Mesh;
  private waterRippleRing!: THREE.Mesh;
  private rainParticles!: GlobalRainParticleController;
  private footstepEffects!: FootstepEffectsController;

  private skyPrologue: SkyPrologueScene | null = null;
  private islandWorld: IslandWorldScene | null = null;
  private openWorld: OpenWorldScene | null = null;
  private sailorMeadowWorld: SailorMeadowWorldScene | null = null;
  private whisperingForestWorld: WhisperingForestWorldScene | null = null;
  private persistedConsumedIds = new Set<string>();
  private isPagePaused = false;
  private loopErrorCount = 0;

  // Game state
  private phase: GamePhase = 'title';
  private introTimer = 0;
  private wakeTimer = 0;
  private doorTimer = 0;
  private transitionTimer = 0;
  private hilltopTimer = 0;
  private voyageTimer = 0;
  private meadowArrivalTimer = 0;
  private meadowArrivalBeat = 0;
  private airshipRepairTimer = 0;
  private airshipRepairBeat = -1;
  private airshipLoadingTimer = 0;
  private forestArrivalTimer = 0;
  private forestArrivalBeat = -1;
  private daysSleptAfterHouse = 0;
  private sleptThisMenu = false;
  private introBeatStage = 0;
  private wakeBeatStage = 0;
  private doorBeatStage = 0;
  private hilltopBeatStage = 0;
  private thunderTriggered = false;
  private slipTriggered = false;
  private islandDoorAppeared = false;
  private doorDiscoverOrigin = new THREE.Vector3();
  private doorDiscoverYaw = Math.PI / 2;
  private screenFade = 0;
  private minimapUnlocked = false;
  private insideRestaurant = false;
  private insideCafe = false;
  private insideMikeHouse = false;

  // Sailors' Meadow story state (Greengrocer -> Hilltop Old Mike -> 4-step House Repair -> Home Unlocked)
  private meadowStoryStage: MeadowStoryStage = 'ask_greengrocer';
  private meadowCutsceneBeat = 0;
  private meadowCutsceneBeatTimer = 0;
  private meadowCutsceneBeatShown = -1;
  private meadowSnapSoundPlayed = false;
  private repairPlanksCarried = 0;
  private repairHasPlank = false;
  private repairNailsDone = 0;
  private repairActionTimer = 0;
  private pendingRepairAdvance: (() => void) | null = null;
  private wellSipAnimTimer = 0;
  private houseSleepFadeTimer = 0;
  private valatineRepairPlank: THREE.Group | null = null;
  private valatineRepairHammer: THREE.Group | null = null;
  private lastAdvanceTapAt = 0;
  private dynamicRepairInteractable: WorldInteractable | null = null;

  // Player physics
  private playerPos = new THREE.Vector3(-11, 0, 0);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private facingAngle = Math.PI / 2; // +X
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpsRemaining = 2;
  private animRunPhase = 0;
  private animLandingSquash = 0;
  private animTurnBank = 0;
  private idleTimer = 0;
  private specialIdleBatDrawn = false;
  private mechanicJacketOnBack = false;
  private blinkCountdown = 2.0;
  private blinkElapsed = -1;
  private blinkDuration = 0.19;
  private blinkDoublePending = false;
  private wetness = 0;
  private swimPhase = 0;
  private swimLimitNoticeCooldown = 0;
  private safeCheckpoint = new THREE.Vector3(2, 2, 0);

  // Town life & interactive state (sitting, drinks, boutique outfits, blacksmith swords, market fruits)
  private isSitting = false;
  private sitBench: BenchSpot | null = null;
  private activeMenu: 'cafe' | 'shop' | 'blacksmith' | 'market' | 'restaurant' | 'locksmith' | 'build' | 'sleep' | null = null;
  private pendingSleepMenuOpen = false;
  private diningAnimStage: 'none' | 'picking_book' | 'reading_menu' | 'ringing_bell' = 'none';
  private diningAnimTimer = 0;
  private pendingBookMenuTimer = 0;
  private restaurantOrderBusy = false;
  private cafeOrderBusy = false;
  private deliveredDishId: RestaurantDishId | null = null;
  private mealEatTimer = 0;
  private activeDrink: DrinkType | null = null;
  private activeFruit: string | null = null;
  private sipTimer = 0;
  private fruitEatTimer = 0;
  private hunger = 100;
  private thirst = 100;
  private vitalsFeedbackTimer = 0;
  private vitalsSyncAccum = 0;
  private mikeCoffeeSipTimer = 0;
  private equippedOutfitId = 'classic';
  private ownedOutfits: string[] = ['classic'];
  private equippedHatId = 'none';
  private ownedHats: string[] = ['none'];
  private equippedBagId = 'none';
  private ownedBags: string[] = ['none'];
  private equippedRaincoatId = 'none';
  private ownedRaincoats: string[] = ['none'];
  private equippedSockId = 'none';
  private ownedSocks: string[] = ['none'];
  private equippedShoeId = 'classic';
  private ownedShoes: string[] = ['classic'];
  private wardrobeColors: WardrobeColors = {};
  private dressingPreviewYaw = 0;
  private preShopState: {
    pos: THREE.Vector3;
    facingAngle: number;
    camYaw: number;
    camPitch: number;
    camDist: number;
  } | null = null;
  private wasShopMenuOpen = false;
  private equippedSwordId: string | null = null;
  private ownedSwords: string[] = [];
  private ownedFruits: string[] = [];
  private woodCount = 0;
  private appleCount = 0;
  private tentFabricCount = 0;
  private treeActionHeld = false;
  private treeHoldElapsed = 0;
  private treeChopProgress = 0;
  private treeActionTargetId: string | null = null;
  private treeChopCompletedInHold = false;
  private nearChoppableTree = false;
  private treeApplesHarvested = 0;
  private treeSoundCooldown = 0;
  private placedTents: PlacedTentData[] = [];
  private spawnedTents: {
    zone: 'island' | 'open_world' | 'sailor_meadow' | 'whispering_forest';
    group: THREE.Group;
    interactableId: string;
    colliderId: string;
  }[] = [];
  private craftedHouseKeys: CraftedHouseKey[] = [];
  private swordFlourishTimer = 0;
  private weaponAttackTimer = 0;
  private weaponAttackKind: 'spear' | 'bat' | 'wrench' | null = null;
  private cheatNoThirst = false;
  private cheatNoHunger = false;
  private equippedInventoryItem: InventoryItemId | null = null;
  private cameraModeActive = false;
  private cameraSelfieMode = false;
  private cameraDroneMode = false;
  private dronePos = new THREE.Vector3();
  private cameraZoomLevel = 1.0;
  private activePoseId: CameraPoseId = 'none';
  private recordCanvas: HTMLCanvasElement | null = null;
  private recordCtx: CanvasRenderingContext2D | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordChunks: Blob[] = [];
  private recordMimeType = 'video/webm';
  private isRecordingVideo = false;
  private seashells = 0;
  private seashellCollectedSeq = 0;
  private gold = 0;
  private goldShards = 0;
  private completedQuestsCount = 0;
  private completedSideQuestsCount = 0;
  private sideQuestIndices: Record<SideQuestZone, number> = {
    open_world: 0,
    sailor_meadow: 0,
    whispering_forest: 0,
  };
  private sideQuestProgress = 0;
  private sideQuestNpcIds = new Set<string>();
  private timeOfDay = 10.5;
  private manualLockedTime: number | null = null;
  private dayNightCycleEnabled = true;
  private lightQualityScale = 1.0;
  private sunWorldDir = new THREE.Vector3(0.55, 0.65, -0.52).normalize();
  private nightCount = 0;
  private wasEveningForMoon = false;
  private moonMode: 'none' | 'half' | 'full' = 'half';
  private currentNightMix = 0;
  private weatherIsRaining = false;
  private weatherTimer = 110.0;
  private rainMix = 0;
  private stormCloudMix = 0;
  private forestLightningFlash = 0;
  private forestThunderTimer = 4.2;
  private rainAccumTime = 0;
  private rainStoppedElapsed = 16.0;
  private dripMix = 0;
  private puddleLevel = 0;
  private rainGrassWet = false;
  private rainSandWet = false;
  private rainWetAccum = 0;
  private rainDryRevertTimer = 0;
  private playerRainState: 'dry' | 'surprised' | 'opening' | 'umbrella' | 'checking' | 'closing' =
    'dry';
  private playerRainStateTimer = 0;
  private seagullSoundTimer = 3.5;
  private concertNoteTimer = 0;
  private concertNoteStep = 0;
  private activeStoryBeat: StoryBeat | null = null;
  private storyBeatTimer = 0;
  private activeInteractable: WorldInteractable | null = null;
  private nearbyNpcChat: NearbyNpcChat | null = null;
  private overheadChats: OverheadSpeechBubble[] = [];
  private language: GameLanguage = 'tr';
  private playerName = 'Meryem';
  private storyLevel = 1;
  private blackScreenText: string | null = null;
  private namePromptOpen = false;
  private miyaStage: MiyaStage = 'waiting';
  private miyaStageTimer = 0;
  private miyaBeatStage = 0;
  private miyaTourIdx = 0;
  private miyaGullsCleared: [boolean, boolean, boolean] = [false, false, false];
  private miyaGullPos: { x: number; y: number; z: number }[] = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];
  private miyaReunionNpcs: BeeNpcAgent[] = [];
  private miyaCafeWaitingReady = false;
  private mikeX = 45.6;
  private mikeY = 0.38;
  private mikeZ = 14.5;
  private mikeYaw = -Math.PI * 0.72;
  private mikeShipProgress = 0;
  private mikeShipDocked = false;
  private mikeQuestIndex = 0;
  private mikeQuestMask: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  private mikeHasCarryItem = false;
  private mikeTalkedNpcs = new Set<string>();
  private mikeBellRingTimer = 0;
  private webglError: string | null = null;

  // 3rd-person behind-character orbit camera state
  private camYaw = 0; // 0 = camera behind character at -X looking toward +X
  private camPitch = 0.28;
  private userCamDist = 7.6;
  private camDist = 7.6;
  private camYawTarget = 0;
  private camPitchTarget = 0.28;
  private camDistTarget = 7.6;
  private isDraggingCam = false;
  private dragPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activeTouchPointers = new Map<number, { x: number; y: number }>();
  private pinchLastDist = 0;
  private camDistPersistTimer = 0;
  private onCameraDistanceChange: ((dist: number) => void) | null = null;
  private cameraSensitivity = 1.0;
  private graphicsQuality: GraphicsQuality = 'high';
  private graphicsPreset: GraphicsPreset = 'high';
  private grassDetail: GrassDetailLevel = 'high';
  private motionBlurEnabled = false;
  private sunRaysEnabled = false;
  private shadowQuality: ShadowQualityLevel = 'high';
  private fogEnabled = true;
  private npcDensity: NpcDensityLevel = 'medium';
  private terrainTexturesEnabled = true;
  private rainEffectsEnabled = true;
  private fpsLimit: 30 | 60 = 60;
  private rainDisabledSetting = false;
  private rainForceStopped = false;
  private originalTexFilters = new WeakMap<
    THREE.Texture,
    {
      minFilter: THREE.TextureFilter;
      magFilter: THREE.MagnificationTextureFilter;
      anisotropy: number;
    }
  >();
  private hasForestLantern = false;
  private forestDiscoveryAlert: { id: 'tettira' | 'villager'; title: string; text: string } | null = null;
  private forestDiscoveryTimer = 0;
  private shownForestAlerts = new Set<'tettira' | 'villager'>();
  private forestCaptureState: {
    active: boolean;
    timer: number;
    hutX: number;
    hutY: number;
    hutZ: number;
    villagerIdx: number;
    startX: number;
    startZ: number;
  } | null = null;
  private deathPrompt: { title: string; buttonLabel: string } | null = null;
  private blackScreenImage: string | null = null;
  private ottoStoryStage:
    | 'none'
    | 'ask_who'
    | 'explaining'
    | 'mile_shock'
    | 'carry_image'
    | 'cabin_day1'
    | 'cabin_day2'
    | 'cabin_day3'
    | 'cabin_healed' = 'none';
  private ottoStoryTimer = 0;
  private ottoCompleted = false;
  private ottoHealedSwitched = false;

  // Input
  private keys: Record<string, boolean> = {};
  private virtualInput: VirtualInputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    moveX: 0,
    moveY: 0,
    jump: false,
    camLeft: false,
    camRight: false,
    zoomIn: false,
    zoomOut: false,
  };
  private prevJumpHeld = false;

  // UI subscriber
  private onStateChange: (snapshot: GameStateSnapshot) => void;
  private uiEmitTimer = 0;

  constructor(container: HTMLElement, onStateChange: (snapshot: GameStateSnapshot) => void) {
    this.container = container;
    this.onStateChange = onStateChange;
    this.audio = new ValatineAudio();

    this.initRendererAndScene();
    if (!this.webglError) {
      this.bindEvents();
      this.setupPhase('title');
      this.startLoop();
    }
    this.emitSnapshot(true);
  }

  private initRendererAndScene(): void {
    try {
      this.isMobileGpu = isMobileDeviceGpu();

      this.isSoftwareGl = (() => {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !this.isMobileGpu,
        powerPreference: this.isMobileGpu ? 'default' : 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.90;
      const maxDpr = this.isSoftwareGl ? 1 : this.isMobileGpu ? 1.15 : 1.75;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      const initW = this.container.clientWidth || window.innerWidth;
      const initH = this.container.clientHeight || window.innerHeight;
      this.renderer.setSize(initW, initH);
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.container.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      _skyBgCurrent.copy(_skyBgTitle);
      this.scene.background = _skyBgCurrent;
      this.fog = new THREE.FogExp2(0x23345e, 0.011);
      this.scene.fog = this.fog;

      const aspect = initW / initH;
      this.camera = new THREE.PerspectiveCamera(46, aspect, 0.24, 560);
      this.camera.position.set(0, 4.2, 13.5);
      _camLookCurrent.set(0, 1.8, 0);
      this.camera.lookAt(_camLookCurrent);

      // Atmospheric Gradient Sky Dome with Sun Disc, Corona & RTX Mie Scattering
      const skyGeo = new THREE.SphereGeometry(540, 32, 20);
      const skyMat = new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `
          varying vec3 vLocalDir;
          void main() {
            vLocalDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uBottomColor;
          uniform vec3 uSunColor;
          uniform vec3 uSunDir;
          uniform float uSunGlow;
          uniform float uRtxMode;
          uniform float uNightMix;
          uniform float uMoonMode;
          uniform float uRainMix;
          uniform float uTime;
          varying vec3 vLocalDir;

          float starHash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          void main() {
            vec3 dir = normalize(vLocalDir);
            vec3 sunDir = normalize(uSunDir);
            float h = dir.y;
            vec3 col = h >= 0.0
              ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.55))
              : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.7));

            float sunDot = max(dot(dir, sunDir), 0.0);
            float dayVis = 1.0 - smoothstep(0.45, 0.92, uNightMix);
            float weatherVis = 1.0 - uRainMix * 0.78;
            float baseHalo = pow(sunDot, 14.0) * 0.14 * uSunGlow * dayVis * weatherVis;
            float baseDisc = smoothstep(0.9972, 0.9994, sunDot) * 0.85 * uSunGlow * dayVis * weatherVis;
            float rtxCorona = (pow(sunDot, 8.0) * 0.18 + pow(sunDot, 52.0) * 0.58 + smoothstep(0.9986, 0.9998, sunDot) * 1.15) * dayVis * uRtxMode * weatherVis;
            float rtxScatter = pow(sunDot, 3.5) * (1.0 - smoothstep(0.0, 0.36, max(h, 0.0))) * 0.16 * dayVis * uRtxMode * weatherVis;
            col += uSunColor * (baseHalo + baseDisc + rtxCorona + rtxScatter);

            // Night Moon Disc (Half Moon or Full Moon on selected nights)
            if (uNightMix > 0.08 && uMoonMode > 0.10 && h > -0.02) {
              vec3 upRef = abs(sunDir.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
              vec3 mRight = normalize(cross(upRef, sunDir));
              vec3 mUp = cross(sunDir, mRight);
              float px = dot(dir, mRight);
              float py = dot(dir, mUp);
              float mDist = length(vec2(px, py));
              float horizonClip = smoothstep(-0.01, 0.07, h);
              float cloudAtten = 1.0 - uRainMix * 0.68;
              float moonVis = uNightMix * horizonClip * cloudAtten;

              // Half moon slices left shadow limb; Full moon lights the whole disc
              float phaseMask = uMoonMode < 0.75 ? smoothstep(-0.006, 0.010, px) : 1.0;
              float discEdge = 1.0 - smoothstep(0.044, 0.049, mDist);
              float craterShade = 0.86 + 0.14 * sin(px * 95.0 + cos(py * 80.0)) * cos(py * 75.0);
              float moonStrength = mix(0.65, 1.0, step(0.75, uMoonMode));
              float moonHalo = (pow(sunDot, 10.0) * 0.15 + pow(sunDot, 58.0) * 0.38) * moonStrength;
              col += vec3(0.78, 0.87, 1.0) * moonHalo * moonVis;
              col += vec3(0.95, 0.97, 1.0) * discEdge * phaseMask * craterShade * 1.18 * moonVis;
            }

            if (uNightMix > 0.01 && h > 0.02) {
              vec2 skyUv = vec2(atan(dir.z, dir.x) * 14.0, asin(clamp(h, 0.0, 1.0)) * 22.0);
              vec2 cell = floor(skyUv);
              vec2 f = fract(skyUv) - 0.5;
              float n = starHash(cell);
              if (n > 0.88) {
                vec2 starOff = vec2(starHash(cell + 13.7), starHash(cell + 29.3)) - 0.5;
                float dStar = length(f - starOff * 0.55);
                float twinkle = 0.55 + 0.45 * sin(uTime * (2.2 + n * 4.5) + n * 40.0);
                float starVal = smoothstep(0.11, 0.015, dStar) * twinkle * smoothstep(0.02, 0.24, h);
                col += vec3(0.86, 0.92, 1.0) * starVal * uNightMix * 0.95 * (1.0 - uRainMix * 0.82);
              }
            }

            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
      });
      this.skyDome = new THREE.Mesh(skyGeo, skyMat);
      this.skyDome.renderOrder = -10;
      this.scene.add(this.skyDome);

      // Mandatory Studio Environment Map via RoomEnvironment + PMREMGenerator
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.62;
      pmremGenerator.dispose();

      // 3-Point Warm/Cool Lighting Rig (<= 3 shadow casters)
      this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1b362b, 0.68);
      this.scene.add(this.hemiLight);

      this.keyLight = new THREE.DirectionalLight(0xffdfb0, 1.45);
      this.keyLight.position.set(16, 26, 18);
      this.keyLight.castShadow = !this.isSoftwareGl;
      const initShadowRes = this.isMobileGpu ? 1024 : 2048;
      this.keyLight.shadow.mapSize.width = initShadowRes;
      this.keyLight.shadow.mapSize.height = initShadowRes;
      this.keyLight.shadow.radius = this.isMobileGpu ? 1.5 : 2.4;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 85;
      const d = 24;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0004;
      this.keyLight.shadow.normalBias = 0.02;
      this.scene.add(this.keyLight);
      this.scene.add(this.keyLight.target);

      this.rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.65);
      this.rimLight.position.set(-14, 12, -16);
      this.scene.add(this.rimLight);

      // Procedural textures & assets (cap anisotropy and max resolution on mobile to save GPU memory)
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures = createProceduralTextures(
        this.isMobileGpu ? Math.min(4, maxAniso) : maxAniso,
        this.isMobileGpu,
      );
      this.valatine = createCharacterModel('valatine', this.textures);
      this.kael = createCharacterModel('kael');
      this.flyingBoat = createFlyingBoat(this.textures);

      this.contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 1.3),
        new THREE.MeshBasicMaterial({
          map: this.textures.contactShadow,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        }),
      );
      this.contactShadow.rotation.x = -Math.PI / 2;

      this.waterRippleRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.45, 24),
        new THREE.MeshBasicMaterial({
          color: 0xe0f7fa,
          transparent: true,
          opacity: 0.48,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      this.waterRippleRing.rotation.x = -Math.PI / 2;
      this.waterRippleRing.visible = false;

      this.scene.add(this.flyingBoat.root);
      this.scene.add(this.valatine.root);
      this.scene.add(this.kael.root);
      this.scene.add(this.contactShadow);
      this.scene.add(this.waterRippleRing);
      this.rainParticles = createGlobalRainParticles(this.scene, this.isMobileGpu);
      this.footstepEffects = createFootstepEffects(this.scene, this.isMobileGpu);

      if (!this.isSoftwareGl && !this.isMobileGpu && this.renderer.capabilities.isWebGL2) {
        const rt = new THREE.WebGLRenderTarget(initW, initH, {
          type: THREE.HalfFloatType,
          samples: 2,
        });
        this.composerRT = rt;
        this.composer = new EffectComposer(this.renderer, rt);
        this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        this.composer.setSize(initW, initH);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          0.18,
          0.38,
          0.95,
        );
        this.bloomPass.enabled = true;
        this.composer.addPass(this.bloomPass);
        this.sunRaysPass = new ShaderPass(SunRaysShader);
        this.sunRaysPass.enabled = this.sunRaysEnabled;
        this.composer.addPass(this.sunRaysPass);
        this.motionBlurPass = new ShaderPass(MotionBlurShader);
        this.motionBlurPass.enabled = false;
        this.composer.addPass(this.motionBlurPass);
        this.composer.addPass(new OutputPass());
        this.useBloomComposer = true;
      }
      if (!this.isSoftwareGl && !this.isMobileGpu) {
        // Pre-compile visible scene programs upfront on desktop so camera cuts never stall
        this.renderer.compile(this.scene, this.camera);
      }
    } catch (err) {
      this.webglError = err instanceof Error ? err.message : 'WebGL başlatılamadı.';
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pagehide', this.handlePageHide);

    const canvas = this.renderer.domElement;
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private handleVisibilityChange = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.isPagePaused = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.clock.stop();
      this.audio.suspend();
    } else if (this.isPagePaused) {
      this.isPagePaused = false;
      this.clock.start();
      this.clock.getDelta();
      this.audio.resume();
      if (!this.contextLost && !this.disposed) {
        this.startLoop();
      }
    }
  };

  private handlePageHide = (): void => {
    if (this.disposed) return;
    this.isPagePaused = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clock.stop();
    this.audio.suspend();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private setPersistentCameraDistance(nextDist: number): void {
    const clamped = THREE.MathUtils.clamp(nextDist, 2.0, 16.5);
    if (Math.abs(clamped - this.userCamDist) < 0.0005) return;
    this.userCamDist = clamped;
    this.camDistTarget = clamped;
    clearTimeout(this.camDistPersistTimer);
    this.camDistPersistTimer = window.setTimeout(() => {
      this.onCameraDistanceChange?.(Number(this.userCamDist.toFixed(2)));
    }, 240);
  }

  public setOnCameraDistanceChange(cb: ((dist: number) => void) | null): void {
    this.onCameraDistanceChange = cb;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (
      this.phase !== 'island' &&
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest' &&
      this.phase !== 'ending'
    ) {
      return;
    }
    if (e.pointerType === 'touch') {
      this.activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPointers.size >= 2) {
        this.isDraggingCam = false;
        this.dragPointerId = null;
        const pts = Array.from(this.activeTouchPointers.values());
        this.pinchLastDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        return;
      }
    }
    this.isDraggingCam = true;
    this.dragPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' && this.activeTouchPointers.has(e.pointerId)) {
      this.activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPointers.size >= 2 && this.activeMenu !== 'shop') {
        const pts = Array.from(this.activeTouchPointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.pinchLastDist > 0) {
          const delta = this.pinchLastDist - dist;
          this.setPersistentCameraDistance(this.userCamDist + delta * 0.025);
        }
        this.pinchLastDist = dist;
        return;
      }
    }

    if (!this.isDraggingCam || e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.activeMenu === 'shop') {
      this.dressingPreviewYaw += dx * 0.011 * this.cameraSensitivity;
      return;
    }

    this.camYawTarget += dx * 0.0065 * this.cameraSensitivity;
    const minPitch = this.cameraModeActive ? -1.05 : 0.06;
    const maxPitch = 1.05;
    this.camPitchTarget = THREE.MathUtils.clamp(
      this.camPitchTarget + dy * 0.005 * this.cameraSensitivity,
      minPitch,
      maxPitch,
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.activeTouchPointers.delete(e.pointerId);
      if (this.activeTouchPointers.size < 2) {
        this.pinchLastDist = 0;
      }
    }
    if (e.pointerId === this.dragPointerId) {
      this.isDraggingCam = false;
      this.dragPointerId = null;
      if (this.renderer) {
        this.renderer.domElement.style.cursor = 'grab';
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (
      this.phase !== 'island' &&
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest' &&
      this.phase !== 'ending'
    ) {
      return;
    }
    this.setPersistentCameraDistance(this.userCamDist + e.deltaY * 0.0045);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    clearTimeout(this.contextLostTimer);

    // Immediately drop heavy post-processing/shadows so restoration succeeds reliably
    this.useBloomComposer = false;
    this.bloomPass = null;
    this.sunRaysPass = null;
    this.motionBlurPass = null;
    this.composer?.dispose();
    this.composer = null;
    this.composerRT?.dispose();
    this.composerRT = null;
    if (this.renderer) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    }
    if (this.keyLight) {
      this.keyLight.castShadow = false;
    }

    this.contextLostTimer = window.setTimeout(() => {
      if (this.contextLost && !this.disposed) {
        this.webglError = 'Grafik bağlamı geçici olarak kesildi.';
        this.emitSnapshot(true);
      }
    }, 4500);
  };

  private handleContextRestored = (): void => {
    clearTimeout(this.contextLostTimer);
    this.contextLost = false;
    this.webglError = null;
    this.applyGraphicsQuality(this.graphicsQuality);
    if (this.skyDome && this.camera) {
      this.skyDome.position.copy(this.camera.position);
    }
    this.emitSnapshot(true);
    if (!this.isPagePaused && !this.disposed) {
      this.startLoop();
    }
  };

  private handleResize = (): void => {
    if (!this.renderer || !this.camera || this.contextLost) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w < 2 || h < 2) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer && this.useBloomComposer) {
      this.composer.setSize(w, h);
      if (this.bloomPass) {
        this.bloomPass.resolution.set(w, h);
      }
      if (this.sunRaysPass) {
        this.sunRaysPass.uniforms.uAspect.value = w / h;
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
    this.audio.unlock();
    if (this.namePromptOpen) return;
    this.keys[e.code] = true;

    if (e.code === 'KeyE' || e.code === 'Enter') {
      this.triggerInteract();
    } else if (e.code === 'KeyF' && !e.repeat) {
      if (
        this.equippedSwordId === 'hunting_spear' ||
        this.equippedSwordId === 'baseball_bat' ||
        this.equippedSwordId === 'pipe_wrench'
      ) {
        this.performWeaponAttack();
      } else {
        this.setTreeActionHeld(true);
      }
    } else if (e.code === 'KeyM') {
      this.audio.toggleMute();
      this.emitSnapshot(true);
    } else if (e.code === 'Space' && this.isAnimationSkippable()) {
      this.skipIntro();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'KeyF') {
      this.setTreeActionHeld(false);
    }
  };

  public setVirtualInput(partial: Partial<VirtualInputState>): void {
    this.audio.unlock();
    Object.assign(this.virtualInput, partial);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const m = this.audio.toggleMute();
    this.emitSnapshot(true);
    return m;
  }

  public applySettings(settings: GameSettings): void {
    this.language = settings.language ?? 'tr';
    this.audio.setMuted(settings.muted);
    this.audio.setVolume(settings.volume);
    this.cameraSensitivity = settings.cameraSensitivity;
    if (typeof settings.cameraDistance === 'number' && Number.isFinite(settings.cameraDistance)) {
      const nextDist = THREE.MathUtils.clamp(settings.cameraDistance, 2.0, 16.5);
      if (Math.abs(nextDist - this.userCamDist) > 0.02) {
        this.userCamDist = nextDist;
        this.camDistTarget = nextDist;
        if (this.phase === 'title') {
          this.camDist = nextDist;
        }
      }
    }
    this.dayNightCycleEnabled = settings.dayNightCycle ?? true;
    if (this.dayNightCycleEnabled) {
      this.manualLockedTime = null;
    }
    this.graphicsQuality = settings.graphicsQuality;
    this.graphicsPreset = settings.graphicsPreset ?? 'high';
    this.grassDetail = settings.grassDetail ?? 'high';
    this.motionBlurEnabled = Boolean(settings.motionBlur);
    this.sunRaysEnabled = Boolean(settings.sunRays);
    this.shadowQuality = settings.shadowQuality ?? 'high';
    this.fogEnabled = settings.fogEnabled ?? true;
    this.npcDensity = settings.npcDensity ?? 'medium';
    this.terrainTexturesEnabled = settings.terrainTextures ?? true;
    this.rainEffectsEnabled = settings.rainEffects !== false;
    this.fpsLimit = settings.fpsLimit === 30 ? 30 : 60;
    const prevRainDisabled = this.rainDisabledSetting;
    this.rainDisabledSetting = Boolean(settings.disableRain);
    if (!this.rainDisabledSetting && prevRainDisabled) {
      this.rainForceStopped = false;
    }
    if (this.isRainDisabled()) {
      this.clearAllRainImmediately();
    } else if (prevRainDisabled) {
      this.rainParticles?.setActive(true);
    }
    this.applyGraphicsQuality(settings.graphicsQuality);
    this.emitSnapshot(true);
  }

  private isRainDisabled(): boolean {
    return this.rainDisabledSetting || this.rainForceStopped;
  }

  private clearAllRainImmediately(): void {
    this.weatherIsRaining = false;
    this.rainMix = 0;
    this.stormCloudMix = 0;
    this.dripMix = 0;
    this.puddleLevel = 0;
    this.rainAccumTime = 0;
    this.rainStoppedElapsed = 16.0;
    this.rainWetAccum = 0;
    this.rainDryRevertTimer = 0;
    this.forestLightningFlash = 0;
    if (this.rainGrassWet || this.rainSandWet) {
      this.rainGrassWet = false;
      this.rainSandWet = false;
      this.islandWorld?.setRainSurfaceWetness(false, false);
      this.openWorld?.setRainSurfaceWetness(false, false);
      this.sailorMeadowWorld?.setRainSurfaceWetness(false, false);
      this.whisperingForestWorld?.setRainSurfaceWetness(false, false);
    }
    this.rainParticles?.setActive(false);
    this.audio.setRainIntensity(0);
  }

  private applyTexturePixelationMode(pixelated: boolean): void {
    const visited = new Set<THREE.Texture>();
    const syncTex = (tex: THREE.Texture | null | undefined) => {
      if (!tex || !(tex as THREE.Texture).isTexture || visited.has(tex)) return;
      visited.add(tex);
      let saved = this.originalTexFilters.get(tex);
      if (!saved) {
        saved = {
          minFilter: tex.minFilter,
          magFilter: tex.magFilter,
          anisotropy: tex.anisotropy,
        };
        this.originalTexFilters.set(tex, saved);
      }
      const nextMin = pixelated ? THREE.NearestFilter : saved.minFilter;
      const nextMag = pixelated ? THREE.NearestFilter : saved.magFilter;
      const nextAniso = pixelated ? 1 : saved.anisotropy;
      if (tex.minFilter !== nextMin || tex.magFilter !== nextMag || tex.anisotropy !== nextAniso) {
        tex.minFilter = nextMin;
        tex.magFilter = nextMag;
        tex.anisotropy = nextAniso;
        tex.needsUpdate = true;
      }
    };

    const scanRecord = (obj: unknown) => {
      if (!obj || typeof obj !== 'object') return;
      for (const val of Object.values(obj as Record<string, unknown>)) {
        if (val && (val as THREE.Texture).isTexture) {
          syncTex(val as THREE.Texture);
        } else if (val && typeof val === 'object' && !Array.isArray(val)) {
          for (const nested of Object.values(val as Record<string, unknown>)) {
            if (nested && (nested as THREE.Texture).isTexture) {
              syncTex(nested as THREE.Texture);
            }
          }
        }
      }
    };

    scanRecord(this.textures);
    scanRecord(SHARED_MODEL_TEXTURES);

    if (this.scene) {
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (let i = 0; i < mats.length; i++) {
          const mat = mats[i] as THREE.MeshStandardMaterial & {
            uniforms?: Record<string, { value?: unknown }>;
          };
          if (!mat) continue;
          syncTex(mat.map);
          syncTex(mat.bumpMap);
          syncTex(mat.roughnessMap);
          syncTex(mat.emissiveMap);
          syncTex(mat.alphaMap);
          if (mat.uniforms) {
            for (const u of Object.values(mat.uniforms)) {
              if (u?.value && (u.value as THREE.Texture).isTexture) {
                syncTex(u.value as THREE.Texture);
              }
            }
          }
        }
      });
    }
  }

  private applyGraphicsQuality(quality: GraphicsQuality): void {
    if (!this.renderer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const isLow = quality === 'low';
    const isMed = quality === 'medium';
    const isHigh = quality === 'high';
    const isUltra = this.grassDetail === 'extra';

    if (this.scene) {
      this.scene.fog = this.fogEnabled ? this.fog : null;
    }

    this.renderer.domElement.style.imageRendering = isLow ? 'pixelated' : '';
    this.applyTexturePixelationMode(isLow);

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(isLow ? 0.35 : 1);
      this.renderer.shadowMap.enabled = false;
      this.useBloomComposer = false;
      this.lightQualityScale = 0.85;
      if (this.keyLight) this.keyLight.castShadow = false;
      const softOpts: WorldGraphicsOptions = {
        highQualityTextures: false,
        treeTextures: false,
        houseTextures: false,
        grassDetail: isLow ? 'low' : 'medium',
        sandDetail: isLow ? 'low' : 'medium',
        terrainTextures: this.terrainTexturesEnabled,
        npcDensity: this.npcDensity,
      };
      this.islandWorld?.setGraphicsOptions(softOpts);
      this.openWorld?.setGraphicsOptions(softOpts);
      this.sailorMeadowWorld?.setGraphicsOptions(softOpts);
      this.whisperingForestWorld?.setGraphicsOptions(softOpts);
      return;
    }

    this.lightQualityScale = isUltra ? 1.10 : isHigh ? 1.08 : isMed ? 0.94 : 0.88;
    const maxPr = this.isMobileGpu
      ? isLow
        ? 0.24
        : isMed
          ? 0.95
          : 1.15
      : isLow
        ? 0.26
        : isMed
          ? 1.15
          : isUltra
            ? 2.0
            : 1.65;
    const pr = Math.min(window.devicePixelRatio || 1, maxPr);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.renderer.toneMappingExposure = isUltra ? 0.94 : isHigh ? 0.96 : isMed ? 0.89 : 0.88;

    const effectiveShadow: ShadowQualityLevel = this.shadowQuality;
    const shadowsOn = effectiveShadow !== 'off';
    const prevShadowsEnabled = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.enabled = shadowsOn;

    if (this.keyLight) {
      this.keyLight.castShadow = shadowsOn;
      this.keyLight.intensity = isHigh ? 1.56 : isMed ? 1.36 : 1.28;
      const desiredShadowSize =
        effectiveShadow === 'high'
          ? this.isMobileGpu
            ? 512
            : 2048
          : effectiveShadow === 'medium'
            ? this.isMobileGpu
              ? 512
              : 1024
            : 512;
      if (this.keyLight.shadow.mapSize.width !== desiredShadowSize) {
        this.keyLight.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
        if (this.keyLight.shadow.map) {
          this.keyLight.shadow.map.dispose();
          this.keyLight.shadow.map = null;
        }
        this.renderer.shadowMap.needsUpdate = true;
      } else if (prevShadowsEnabled !== shadowsOn) {
        this.renderer.shadowMap.needsUpdate = true;
      }
      this.keyLight.shadow.radius =
        effectiveShadow === 'high' && !this.isMobileGpu
          ? 2.4
          : effectiveShadow === 'medium' && !this.isMobileGpu
            ? 1.5
            : 0.8;
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = isHigh ? 0.76 : isMed ? 0.64 : 0.60;
    }
    if (this.rimLight) {
      this.rimLight.intensity = isHigh ? 0.58 : isMed ? 0.46 : 0.42;
    }

    const sandDetail: SandDetailLevel =
      this.grassDetail === 'extra' ? 'ultra' : this.grassDetail;

    const worldOpts: WorldGraphicsOptions = {
      highQualityTextures: (isUltra || isHigh) && !this.isMobileGpu,
      treeTextures: isHigh,
      houseTextures: isHigh,
      grassDetail: this.grassDetail,
      sandDetail,
      terrainTextures: this.terrainTexturesEnabled,
      npcDensity: this.npcDensity,
    };
    this.islandWorld?.setGraphicsOptions(worldOpts);
    this.openWorld?.setGraphicsOptions(worldOpts);
    this.sailorMeadowWorld?.setGraphicsOptions(worldOpts);
    this.whisperingForestWorld?.setGraphicsOptions(worldOpts);

    const allowPostFx = !this.isMobileGpu && !isLow;
    const bloomActive = allowPostFx && (isHigh || isMed || this.sunRaysEnabled);
    const blurActive = allowPostFx && this.motionBlurEnabled;
    const sunRaysActive = allowPostFx && this.sunRaysEnabled;
    this.skyUniforms.uRtxMode.value = !isLow && this.sunRaysEnabled ? 1.0 : 0.0;
    if (this.bloomPass) {
      this.bloomPass.enabled = bloomActive;
      this.bloomPass.strength = sunRaysActive ? 0.25 : isMed ? 0.20 : 0.11;
      this.bloomPass.radius = sunRaysActive ? 0.46 : isMed ? 0.78 : 0.28;
      this.bloomPass.threshold = sunRaysActive ? 0.90 : isMed ? 0.74 : 1.24;
    }
    if (this.sunRaysPass) {
      this.sunRaysPass.enabled = sunRaysActive;
      if (!sunRaysActive) {
        this.sunRaysPass.uniforms.uIntensity.value = 0.0;
      }
    }
    if (this.motionBlurPass) {
      this.motionBlurPass.enabled = blurActive;
      if (!blurActive) {
        this.motionBlurPass.uniforms.uVelocity.value.set(0, 0);
      }
    }
    this.useBloomComposer = !this.isMobileGpu && Boolean(this.composer) && (bloomActive || blurActive || sunRaysActive);
    if (this.composer && this.useBloomComposer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      if (this.bloomPass) {
        this.bloomPass.resolution.set(w, h);
      }
      if (this.sunRaysPass) {
        this.sunRaysPass.uniforms.uAspect.value = w / Math.max(1, h);
      }
    }
  }

  public resetToCheckpoint(): void {
    const t = getLocale(this.language);
    if (this.phase === 'island' && this.islandWorld) {
      this.playerPos.set(-10.5, this.islandWorld.groundHeightAt(-10.5, 0) + 0.1, 0);
      this.playerVel.set(0, 0, 0);
      this.camYawTarget = 0;
      this.camPitchTarget = 0.28;
      this.audio.playDash();
      this.showStoryBeat(t.story.undoTitle, t.story.undoIslandText, t.story.valatine, 3.0);
    } else if (
      this.phase === 'open_world' ||
      this.phase === 'sailor_meadow' ||
      this.phase === 'whispering_forest'
    ) {
      this.playerPos.copy(this.safeCheckpoint);
      this.playerVel.set(0, 0, 0);
      this.camYawTarget = 0;
      this.camPitchTarget = 0.3;
      this.audio.playDash();
      this.showStoryBeat(t.story.undoTitle, t.story.undoOpenText, t.story.valatine, 3.0);
    }
    this.emitSnapshot(true);
  }

  public returnToTitle(): void {
    this.setupPhase('title');
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.persistedConsumedIds.clear();
    this.islandDoorAppeared = false;
    if (this.islandWorld) {
      this.islandWorld.door.root.visible = false;
      this.islandWorld.door.root.scale.setScalar(1);
      this.islandWorld.door.doorLeafGroup.rotation.y = 0;
      this.islandWorld.door.handlePivot.rotation.x = 0;
    }
    if (this.openWorld) {
      this.openWorld.arrivalDoor.root.visible = true;
      this.openWorld.arrivalDoor.root.scale.setScalar(1);
      this.openWorld.arrivalDoor.doorLeafGroup.rotation.y = 0;
      this.openWorld.arrivalDoor.handlePivot.rotation.x = 0;
    }
    this.playerName = 'Meryem';
    this.storyLevel = 1;
    this.blackScreenText = null;
    this.namePromptOpen = false;
    this.pendingSleepMenuOpen = false;
    this.equippedOutfitId = 'classic';
    this.ownedOutfits = ['classic'];
    this.equippedHatId = 'none';
    this.ownedHats = ['none'];
    this.equippedBagId = 'none';
    this.ownedBags = ['none'];
    this.equippedRaincoatId = 'none';
    this.ownedRaincoats = ['none'];
    this.equippedSockId = 'none';
    this.ownedSocks = ['none'];
    this.equippedShoeId = 'classic';
    this.ownedShoes = ['classic'];
    this.wardrobeColors = {};
    this.exitDressingMode(false);
    this.equippedSwordId = null;
    this.ownedSwords = [];
    this.ownedFruits = [];
    this.woodCount = 0;
    this.appleCount = 0;
    this.tentFabricCount = 0;
    this.treeActionHeld = false;
    this.treeHoldElapsed = 0;
    this.treeChopProgress = 0;
    this.treeActionTargetId = null;
    this.placedTents = [];
    this.clearSpawnedTents();
    this.craftedHouseKeys = [];
    this.meadowStoryStage = 'ask_greengrocer';
    this.meadowCutsceneBeat = 0;
    this.meadowCutsceneBeatTimer = 0;
    this.meadowCutsceneBeatShown = -1;
    this.daysSleptAfterHouse = 0;
    this.sleptThisMenu = false;
    this.repairPlanksCarried = 0;
    this.repairHasPlank = false;
    this.repairNailsDone = 0;
    this.repairActionTimer = 0;
    this.pendingRepairAdvance = null;
    this.wellSipAnimTimer = 0;
    this.houseSleepFadeTimer = 0;
    this.activeFruit = null;
    this.fruitEatTimer = 0;
    this.hunger = 100;
    this.thirst = 100;
    this.cheatNoThirst = false;
    this.cheatNoHunger = false;
    this.vitalsFeedbackTimer = 0;
    this.vitalsSyncAccum = 0;
    this.swordFlourishTimer = 0;
    this.weaponAttackTimer = 0;
    this.weaponAttackKind = null;
    this.treeApplesHarvested = 0;
    this.seashells = 0;
    this.seashellCollectedSeq = 0;
    this.gold = 0;
    this.goldShards = 0;
    this.completedQuestsCount = 0;
    this.completedSideQuestsCount = 0;
    this.sideQuestIndices = { open_world: 0, sailor_meadow: 0, whispering_forest: 0 };
    this.sideQuestProgress = 0;
    this.sideQuestNpcIds.clear();
    this.timeOfDay = 10.5;
    this.seagullSoundTimer = 3.5;
    this.concertNoteTimer = 0;
    this.concertNoteStep = 0;
    if (this.openWorld) {
      for (let i = 0; i < this.openWorld.interactables.length; i++) {
        const it = this.openWorld.interactables[i];
        if (it.prompt.kind === 'seashell') {
          it.consumed = false;
          if (it.visual) it.visual.visible = true;
        }
      }
    }
    if (this.sailorMeadowWorld) {
      for (let i = 0; i < this.sailorMeadowWorld.interactables.length; i++) {
        const it = this.sailorMeadowWorld.interactables[i];
        if (it.prompt.kind === 'seashell') {
          it.consumed = false;
          if (it.visual) it.visual.visible = true;
        }
      }
    }
    this.syncWardrobeAppearance();
    this.clearDrink();
    this.clearFruit();
    this.standUp(false);
    this.applyWetness(0);
    this.resetBeachGirl();
    this.setupPhase('intro');
  }

  public jumpDirectlyToChapter(target: 'island' | 'open_world' | 'sailor_meadow' | 'whispering_forest'): void {
    this.audio.unlock();
    this.exitDressingMode(false);
    this.standUp(false);
    this.clearDrink();
    this.blackScreenText = null;
    this.namePromptOpen = false;
    this.screenFade = 0;
    this.activeMenu = null;
    if (target === 'island') {
      this.islandDoorAppeared = false;
      this.setupPhase('island');
      if (this.islandWorld) {
        this.islandWorld.door.root.visible = false;
      }
      return;
    } else if (target === 'sailor_meadow') {
      this.audio.playPortalTransition();
      this.setupPhase('meadow_arrival');
      return;
    } else if (target === 'whispering_forest') {
      this.setupPhase('whispering_forest');
      return;
    }
    this.setupPhase(target);
  }

  public hasSavedGame(): boolean {
    return readSyncSavedGame() !== null;
  }

  public async hydrateSavedGameAsync(): Promise<boolean> {
    const saved = await hydrateSavedGame();
    return saved !== null;
  }

  public saveGameProgress(): boolean {
    if (this.phase === 'title') return false;

    const resolvedPhase: SavedGameData['phase'] =
      this.phase === 'intro' || this.phase === 'island_wake' || this.phase === 'island'
        ? 'island'
        : this.phase === 'ship_voyage' ||
            this.phase === 'meadow_arrival' ||
            this.phase === 'sailor_meadow' ||
            this.phase === 'airship_repair_cutscene'
          ? 'sailor_meadow'
          : this.phase === 'airship_loading' ||
              this.phase === 'forest_arrival' ||
              this.phase === 'whispering_forest'
            ? 'whispering_forest'
            : 'open_world';

    const useLivePos =
      this.phase === 'island' ||
      this.phase === 'open_world' ||
      this.phase === 'sailor_meadow' ||
      this.phase === 'whispering_forest';
    const fallbackPos: [number, number, number] =
      resolvedPhase === 'island'
        ? [-10.5, (this.islandWorld?.groundHeightAt(-10.5, 0) ?? 0.5) + 0.1, 0]
        : resolvedPhase === 'sailor_meadow'
          ? [0.0, this.sailorMeadowWorld?.groundHeightAt(0.0, 25.5) ?? 1.5, 25.5]
          : resolvedPhase === 'whispering_forest'
            ? [2.4, this.whisperingForestWorld?.groundHeightAt(2.4, 83.4) ?? 2.35, 83.4]
            : [5.0, (this.openWorld?.groundHeightAt(5.0, 0) ?? 7.4) + 0.08, 0];
    const savedPos: [number, number, number] = useLivePos
      ? [
          Number(this.playerPos.x.toFixed(3)),
          Number(this.playerPos.y.toFixed(3)),
          Number(this.playerPos.z.toFixed(3)),
        ]
      : fallbackPos;

    let savedMiyaStage = this.miyaStage;
    if (
      savedMiyaStage === 'chasing' ||
      savedMiyaStage === 'seagull_attack' ||
      savedMiyaStage === 'rescue_cutscene' ||
      savedMiyaStage === 'name_input' ||
      savedMiyaStage === 'after_name_cutscene' ||
      savedMiyaStage === 'town_tour' ||
      savedMiyaStage === 'concert_reunion'
    ) {
      savedMiyaStage = 'walk_to_cafe';
    } else if (
      savedMiyaStage === 'cafe_lemonade' ||
      savedMiyaStage === 'mike_spotting' ||
      savedMiyaStage === 'walk_to_shore_for_mike' ||
      savedMiyaStage === 'mike_arrival_hug' ||
      savedMiyaStage === 'mike_intro_deal'
    ) {
      savedMiyaStage = 'mike_quests';
    }

    const consumedSetOut = new Set<string>(this.persistedConsumedIds);
    const collectConsumed = (items?: WorldInteractable[]) => {
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].consumed) consumedSetOut.add(items[i].id);
      }
    };
    collectConsumed(this.islandWorld?.interactables);
    collectConsumed(this.openWorld?.interactables);
    collectConsumed(this.sailorMeadowWorld?.interactables);
    collectConsumed(this.whisperingForestWorld?.interactables);
    const consumedIds = Array.from(consumedSetOut);

    this.storyLevel = Math.max(this.storyLevel, this.computeStoryLevelFromProgress());

    const payload: SavedGameData = {
      version: 1,
      savedAt: Date.now(),
      phase: resolvedPhase,
      playerName: this.playerName,
      playerPos: savedPos,
      facingAngle: Number(this.facingAngle.toFixed(4)),
      safeCheckpoint: useLivePos
        ? [
            Number(this.safeCheckpoint.x.toFixed(3)),
            Number(this.safeCheckpoint.y.toFixed(3)),
            Number(this.safeCheckpoint.z.toFixed(3)),
          ]
        : fallbackPos,
      timeOfDay: Number(this.timeOfDay.toFixed(3)),
      seashells: this.seashells,
      gold: this.gold,
      goldShards: this.goldShards,
      completedQuestsCount: this.completedQuestsCount,
      completedSideQuestsCount: this.completedSideQuestsCount,
      sideQuestState: {
        openWorldIdx: this.sideQuestIndices.open_world,
        meadowIdx: this.sideQuestIndices.sailor_meadow,
        forestIdx: this.sideQuestIndices.whispering_forest,
        progress: this.sideQuestProgress,
        npcIds: Array.from(this.sideQuestNpcIds),
      },
      equippedOutfitId: this.equippedOutfitId,
      ownedOutfits: [...this.ownedOutfits],
      equippedHatId: this.equippedHatId,
      ownedHats: [...this.ownedHats],
      equippedBagId: this.equippedBagId,
      ownedBags: [...this.ownedBags],
      equippedRaincoatId: this.equippedRaincoatId,
      ownedRaincoats: [...this.ownedRaincoats],
      equippedSockId: this.equippedSockId,
      ownedSocks: [...this.ownedSocks],
      equippedShoeId: this.equippedShoeId,
      ownedShoes: [...this.ownedShoes],
      wardrobeColors: { ...this.wardrobeColors },
      equippedSwordId: this.equippedSwordId,
      ownedSwords: [...this.ownedSwords],
      ownedFruits: [...this.ownedFruits],
      woodCount: this.woodCount,
      appleCount: this.appleCount,
      treeApplesHarvested: this.treeApplesHarvested,
      tentFabricCount: this.tentFabricCount,
      placedTents: this.placedTents.map((pt) => ({ ...pt })),
      islandDoorAppeared: this.islandDoorAppeared,
      miyaStage: savedMiyaStage,
      miyaTourIdx: this.miyaTourIdx,
      miyaGullsCleared: [...this.miyaGullsCleared] as [boolean, boolean, boolean],
      mikeShipDocked:
        this.mikeShipDocked ||
        savedMiyaStage === 'mike_quests' ||
        savedMiyaStage === 'mike_all_done' ||
        savedMiyaStage === 'completed',
      mikeQuestIndex: this.mikeQuestIndex,
      mikeQuestMask: [...this.mikeQuestMask] as [boolean, boolean, boolean, boolean],
      mikeHasCarryItem: this.mikeHasCarryItem,
      consumedInteractables: consumedIds,
      craftedHouseKeys: [...this.craftedHouseKeys],
      meadowStoryStage:
        this.meadowStoryStage === 'manav_cutscene'
          ? 'go_to_mike_house'
          : this.meadowStoryStage === 'mike_cutscene'
            ? 'repair_planks'
            : this.meadowStoryStage === 'house_done_cutscene'
              ? 'house_completed'
              : this.meadowStoryStage,
      daysSleptAfterHouse: this.daysSleptAfterHouse,
      storyLevel: this.storyLevel,
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      hasForestLantern: this.hasForestLantern,
      shownForestAlerts: Array.from(this.shownForestAlerts),
      ottoCompleted: this.ottoCompleted,
      ottoHealedSwitched: this.ottoHealedSwitched,
      insideMikeHouse: this.insideMikeHouse,
      insideRestaurant: this.insideRestaurant,
      insideCafe: this.insideCafe,
      weatherIsRaining: this.weatherIsRaining,
      rainMix: Number(this.rainMix.toFixed(3)),
    };

    try {
      persistSavedGame(payload);
      this.audio.playMemoryChime();
      this.emitSnapshot(true);
      return true;
    } catch {
      return false;
    }
  }

  public loadSavedGame(overrideData?: SavedGameData): boolean {
    const parsed = overrideData ?? readSyncSavedGame();
    if (!parsed) {
      return false;
    }

    this.audio.unlock();
    this.exitDressingMode(false);
    this.standUp(false);
    this.clearDrink();
    this.clearFruit();
    this.activeMenu = null;
    this.blackScreenText = null;
    this.blackScreenImage = null;
    this.namePromptOpen = false;
    this.screenFade = 0;
    this.houseSleepFadeTimer = 0;
    this.pendingSleepMenuOpen = false;
    this.sleptThisMenu = false;
    this.forestCaptureState = null;
    this.deathPrompt = null;
    this.forestDiscoveryAlert = null;
    this.forestDiscoveryTimer = 0;
    this.ottoStoryStage = 'none';
    this.ottoStoryTimer = 0;
    this.storyBeatTimer = 0;
    this.activeStoryBeat = null;
    this.treeActionHeld = false;
    this.treeChopProgress = 0;
    this.treeHoldElapsed = 0;
    this.treeActionTargetId = null;
    this.persistedConsumedIds = new Set(
      Array.isArray(parsed.consumedInteractables) ? parsed.consumedInteractables : [],
    );

    this.setupPhase(parsed.phase);

    const rawSavedName = typeof parsed.playerName === 'string' ? parsed.playerName.trim() : '';
    this.playerName = rawSavedName && rawSavedName.toLowerCase() !== 'valatine' ? rawSavedName : 'Meryem';
    this.timeOfDay = typeof parsed.timeOfDay === 'number' ? parsed.timeOfDay : 10.5;
    this.hunger = typeof parsed.hunger === 'number' ? THREE.MathUtils.clamp(parsed.hunger, 0, 100) : 100;
    this.thirst = typeof parsed.thirst === 'number' ? THREE.MathUtils.clamp(parsed.thirst, 0, 100) : 100;
    this.vitalsFeedbackTimer = 0;
    this.vitalsSyncAccum = 0;
    this.seashells = typeof parsed.seashells === 'number' ? Math.max(0, parsed.seashells) : 0;
    this.gold = typeof parsed.gold === 'number' ? Math.max(0, Math.floor(parsed.gold)) : 0;
    this.goldShards = typeof parsed.goldShards === 'number' ? Math.max(0, Math.floor(parsed.goldShards)) : 0;
    this.completedQuestsCount =
      typeof parsed.completedQuestsCount === 'number' ? Math.max(0, Math.floor(parsed.completedQuestsCount)) : 0;
    this.completedSideQuestsCount =
      typeof parsed.completedSideQuestsCount === 'number'
        ? Math.max(0, Math.floor(parsed.completedSideQuestsCount))
        : 0;
    const sqs = parsed.sideQuestState;
    if (sqs && typeof sqs === 'object') {
      this.sideQuestIndices = {
        open_world: typeof sqs.openWorldIdx === 'number' ? Math.max(0, Math.floor(sqs.openWorldIdx)) : 0,
        sailor_meadow: typeof sqs.meadowIdx === 'number' ? Math.max(0, Math.floor(sqs.meadowIdx)) : 0,
        whispering_forest: typeof sqs.forestIdx === 'number' ? Math.max(0, Math.floor(sqs.forestIdx)) : 0,
      };
      this.sideQuestProgress = typeof sqs.progress === 'number' ? Math.max(0, Math.floor(sqs.progress)) : 0;
      this.sideQuestNpcIds = new Set(Array.isArray(sqs.npcIds) ? sqs.npcIds.filter((s): s is string => typeof s === 'string') : []);
    } else {
      this.sideQuestIndices = { open_world: 0, sailor_meadow: 0, whispering_forest: 0 };
      this.sideQuestProgress = 0;
      this.sideQuestNpcIds.clear();
    }
    this.ownedOutfits = Array.isArray(parsed.ownedOutfits) && parsed.ownedOutfits.length > 0 ? [...parsed.ownedOutfits] : ['classic'];
    const rawOutfit = typeof parsed.equippedOutfitId === 'string' ? parsed.equippedOutfitId : 'classic';
    this.equippedOutfitId = OUTFIT_CATALOG.some((o) => o.id === rawOutfit) ? rawOutfit : 'classic';
    this.equippedHatId =
      typeof parsed.equippedHatId === 'string' && HAT_CATALOG.some((h) => h.id === parsed.equippedHatId)
        ? parsed.equippedHatId
        : 'none';
    this.ownedHats = Array.from(new Set(['none', this.equippedHatId, ...(Array.isArray(parsed.ownedHats) ? parsed.ownedHats : [])]));
    this.equippedBagId =
      typeof parsed.equippedBagId === 'string' && BAG_CATALOG.some((b) => b.id === parsed.equippedBagId)
        ? parsed.equippedBagId
        : 'none';
    this.ownedBags = Array.from(new Set(['none', this.equippedBagId, ...(Array.isArray(parsed.ownedBags) ? parsed.ownedBags : [])]));
    this.equippedRaincoatId =
      typeof parsed.equippedRaincoatId === 'string' && RAINCOAT_CATALOG.some((r) => r.id === parsed.equippedRaincoatId)
        ? parsed.equippedRaincoatId
        : 'none';
    this.ownedRaincoats = Array.from(new Set(['none', this.equippedRaincoatId, ...(Array.isArray(parsed.ownedRaincoats) ? parsed.ownedRaincoats : [])]));
    this.equippedSockId =
      typeof parsed.equippedSockId === 'string' && SOCK_CATALOG.some((s) => s.id === parsed.equippedSockId)
        ? parsed.equippedSockId
        : 'none';
    this.ownedSocks = Array.from(new Set(['none', this.equippedSockId, ...(Array.isArray(parsed.ownedSocks) ? parsed.ownedSocks : [])]));
    this.equippedShoeId =
      typeof parsed.equippedShoeId === 'string' && SHOE_CATALOG.some((s) => s.id === parsed.equippedShoeId)
        ? parsed.equippedShoeId
        : 'classic';
    this.ownedShoes = Array.from(new Set(['classic', this.equippedShoeId, ...(Array.isArray(parsed.ownedShoes) ? parsed.ownedShoes : [])]));
    this.wardrobeColors =
      parsed.wardrobeColors && typeof parsed.wardrobeColors === 'object'
        ? { ...parsed.wardrobeColors }
        : {};
    this.syncWardrobeAppearance();

    this.ownedSwords = Array.isArray(parsed.ownedSwords)
      ? parsed.ownedSwords.filter((id) => SWORD_CATALOG.some((s) => s.id === id))
      : [];
    if (
      (this.ownedOutfits.includes('special_thatskyturki') ||
        this.equippedOutfitId === 'special_thatskyturki') &&
      !this.ownedSwords.includes('baseball_bat')
    ) {
      this.ownedSwords = [...this.ownedSwords, 'baseball_bat'];
    }
    if (
      (this.ownedOutfits.includes('special_crimson_mechanic') ||
        this.equippedOutfitId === 'special_crimson_mechanic') &&
      !this.ownedSwords.includes('pipe_wrench')
    ) {
      this.ownedSwords = [...this.ownedSwords, 'pipe_wrench'];
    }
    const rawTool = typeof parsed.equippedSwordId === 'string' ? parsed.equippedSwordId : null;
    this.equippedSwordId = rawTool && SWORD_CATALOG.some((s) => s.id === rawTool) ? rawTool : null;
    if (this.equippedSwordId) {
      const sword = SWORD_CATALOG.find((s) => s.id === this.equippedSwordId);
      if (sword) {
        this.valatine.swordBladeMat?.color.setHex(sword.bladeHex);
        this.valatine.swordGuardMat?.color.setHex(sword.guardHex);
      }
    }
    this.ownedFruits = Array.isArray(parsed.ownedFruits) ? [...parsed.ownedFruits] : [];
    this.woodCount = typeof parsed.woodCount === 'number' ? Math.max(0, Math.floor(parsed.woodCount)) : 0;
    this.appleCount = typeof parsed.appleCount === 'number' ? Math.max(0, Math.floor(parsed.appleCount)) : 0;
    this.treeApplesHarvested =
      typeof parsed.treeApplesHarvested === 'number'
        ? Math.max(0, Math.min(5, Math.floor(parsed.treeApplesHarvested)))
        : 0;
    this.tentFabricCount = typeof parsed.tentFabricCount === 'number' ? Math.max(0, Math.floor(parsed.tentFabricCount)) : 0;
    this.placedTents = Array.isArray(parsed.placedTents)
      ? parsed.placedTents.filter(
          (pt): pt is PlacedTentData =>
            Boolean(pt) &&
            (pt.zone === 'island' ||
              pt.zone === 'open_world' ||
              pt.zone === 'sailor_meadow' ||
              pt.zone === 'whispering_forest') &&
            typeof pt.x === 'number' &&
            typeof pt.y === 'number' &&
            typeof pt.z === 'number' &&
            typeof pt.yaw === 'number',
        )
      : [];
    this.syncSpawnedTents();
    this.pendingSleepMenuOpen = false;
    this.craftedHouseKeys = Array.isArray(parsed.craftedHouseKeys) ? [...parsed.craftedHouseKeys] : [];
    const savedMeadowStage = parsed.meadowStoryStage;
    this.meadowStoryStage =
      savedMeadowStage === 'go_to_mike_house' ||
      savedMeadowStage === 'repair_planks' ||
      savedMeadowStage === 'repair_nails' ||
      savedMeadowStage === 'repair_door' ||
      savedMeadowStage === 'repair_roof' ||
      savedMeadowStage === 'house_completed'
        ? savedMeadowStage
        : 'ask_greengrocer';
    this.daysSleptAfterHouse =
      typeof parsed.daysSleptAfterHouse === 'number' && Number.isFinite(parsed.daysSleptAfterHouse)
        ? Math.max(0, Math.floor(parsed.daysSleptAfterHouse))
        : 0;
    this.sleptThisMenu = false;
    this.repairPlanksCarried = 0;
    this.repairHasPlank = false;
    this.repairNailsDone = 0;
    this.repairActionTimer = 0;
    this.pendingRepairAdvance = null;
    this.syncHouseRepairVisuals();
    this.syncHeldPropVisuals();

    this.islandDoorAppeared = Boolean(parsed.islandDoorAppeared);
    if (parsed.phase === 'island' && this.islandDoorAppeared && this.islandWorld) {
      this.islandWorld.door.root.visible = true;
      this.islandWorld.door.root.scale.setScalar(1);
    }

    const consumedSet = this.persistedConsumedIds;
    const restoreInteractables = (items?: WorldInteractable[]) => {
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.prompt.kind === 'seashell') {
          const isConsumed = consumedSet.has(it.id);
          it.consumed = isConsumed;
          if (it.visual) it.visual.visible = !isConsumed;
        }
      }
    };
    restoreInteractables(this.islandWorld?.interactables);
    restoreInteractables(this.openWorld?.interactables);
    restoreInteractables(this.sailorMeadowWorld?.interactables);
    restoreInteractables(this.whisperingForestWorld?.interactables);

    const [px, py, pz] = parsed.playerPos;
    this.insideRestaurant = false;
    this.insideCafe = false;
    this.insideMikeHouse = false;
    this.restaurantOrderBusy = false;
    this.cafeOrderBusy = false;
    this.sailorMeadowWorld?.setRestaurantInteriorOpen(false);
    this.sailorMeadowWorld?.setCafeInteriorOpen(false);
    this.sailorMeadowWorld?.setMikeHouseInteriorOpen(false);
    const wantRestaurant =
      parsed.phase === 'sailor_meadow' &&
      Boolean(this.sailorMeadowWorld) &&
      (Boolean(parsed.insideRestaurant) ||
        (Math.abs(px - this.sailorMeadowWorld!.interiorOrigin.x) < 14 &&
          Math.abs(pz - this.sailorMeadowWorld!.interiorOrigin.z) < 14));
    const wantCafe =
      parsed.phase === 'sailor_meadow' &&
      Boolean(this.sailorMeadowWorld) &&
      (Boolean(parsed.insideCafe) ||
        (Math.abs(px - this.sailorMeadowWorld!.cafeOrigin.x) < 14 &&
          Math.abs(pz - this.sailorMeadowWorld!.cafeOrigin.z) < 14));
    const wantMikeHouse =
      parsed.phase === 'sailor_meadow' &&
      Boolean(this.sailorMeadowWorld) &&
      (Boolean(parsed.insideMikeHouse) ||
        (Math.abs(px - this.sailorMeadowWorld!.mikeHouseOrigin.x) < 12 &&
          Math.abs(pz - this.sailorMeadowWorld!.mikeHouseOrigin.z) < 12));
    if (wantRestaurant && this.sailorMeadowWorld) {
      this.insideRestaurant = true;
      this.sailorMeadowWorld.setRestaurantInteriorOpen(true);
    } else if (wantCafe && this.sailorMeadowWorld) {
      this.insideCafe = true;
      this.sailorMeadowWorld.setCafeInteriorOpen(true);
    } else if (wantMikeHouse && this.sailorMeadowWorld) {
      this.insideMikeHouse = true;
      this.sailorMeadowWorld.setMikeHouseInteriorOpen(true);
    }
    let safePy = py;
    if (
      parsed.phase === 'sailor_meadow' &&
      this.sailorMeadowWorld &&
      !this.insideRestaurant &&
      !this.insideCafe &&
      !this.insideMikeHouse
    ) {
      const floorH = this.sailorMeadowWorld.groundHeightAt(px, pz);
      if (floorH >= 1.44 && safePy < floorH) {
        safePy = floorH;
      }
    }
    this.playerPos.set(px, safePy, pz);
    if (Array.isArray(parsed.safeCheckpoint) && parsed.safeCheckpoint.length >= 3) {
      this.safeCheckpoint.set(parsed.safeCheckpoint[0], parsed.safeCheckpoint[1], parsed.safeCheckpoint[2]);
    } else {
      this.safeCheckpoint.copy(this.playerPos);
    }
    this.playerVel.set(0, 0, 0);
    this.facingAngle = typeof parsed.facingAngle === 'number' ? parsed.facingAngle : Math.PI * 0.5;
    this.grounded = true;
    this.valatine.root.position.copy(this.playerPos);
    this.valatine.root.rotation.set(0, this.facingAngle, 0);
    this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);

    this.camYaw = this.facingAngle - Math.PI * 0.5;
    this.camYawTarget = this.camYaw;

    if (parsed.phase === 'open_world' && this.openWorld) {
      this.miyaStage = parsed.miyaStage ?? 'waiting';
      this.miyaTourIdx = parsed.miyaTourIdx ?? 0;
      this.miyaGullsCleared = Array.isArray(parsed.miyaGullsCleared) && parsed.miyaGullsCleared.length === 3
        ? ([...parsed.miyaGullsCleared] as [boolean, boolean, boolean])
        : [false, false, false];
      this.mikeShipDocked = Boolean(parsed.mikeShipDocked);
      this.mikeQuestIndex = typeof parsed.mikeQuestIndex === 'number' ? parsed.mikeQuestIndex : 0;
      this.mikeQuestMask = Array.isArray(parsed.mikeQuestMask) && parsed.mikeQuestMask.length === 4
        ? ([...parsed.mikeQuestMask] as [boolean, boolean, boolean, boolean])
        : [false, false, false, false];
      this.mikeHasCarryItem = Boolean(parsed.mikeHasCarryItem);
      this.miyaCafeWaitingReady = this.miyaStage === 'walk_to_cafe';

      const bg = this.openWorld.beachGirl;
      if (this.miyaStage === 'walk_to_cafe') {
        bg.x = 34.9;
        bg.z = -5.0;
        bg.y = this.openWorld.groundHeightAt(bg.x, bg.z);
        bg.rig.root.position.set(bg.x, bg.y, bg.z);
      } else if (this.miyaStage !== 'waiting') {
        bg.x = 45.18;
        bg.z = 13.45;
        bg.y = this.openWorld.groundHeightAt(bg.x, bg.z);
        bg.rig.root.position.set(bg.x, bg.y, bg.z);
      }

      if (this.mikeShipDocked) {
        if (this.openWorld.captainShip) {
          this.openWorld.captainShip.root.visible = true;
          this.openWorld.captainShip.gangplank.visible = true;
          this.openWorld.captainShip.root.position.set(51.2, -0.25, 23.2);
        }
        this.mikeShipProgress = 1;
        this.openWorld.captainShipCollider.minY = -1.5;
        this.openWorld.captainShipCollider.maxY = 5.5;
        if (this.openWorld.captainMike) {
          this.openWorld.captainMike.root.visible = true;
        }
        this.mikeX = 46.0;
        this.mikeZ = 13.7;
        this.mikeY = this.openWorld.groundHeightAt(this.mikeX, this.mikeZ);
      } else {
        if (this.openWorld.captainShip) {
          this.openWorld.captainShip.root.visible = false;
        }
        if (this.openWorld.captainMike) {
          this.openWorld.captainMike.root.visible = false;
        }
        this.openWorld.captainShipCollider.minY = -999;
        this.openWorld.captainShipCollider.maxY = -998;
      }
      this.syncMikeQuestProps();
    } else if (parsed.phase === 'whispering_forest') {
      this.hasForestLantern =
        typeof parsed.hasForestLantern === 'boolean' ? parsed.hasForestLantern : true;
      this.shownForestAlerts = new Set(
        Array.isArray(parsed.shownForestAlerts)
          ? parsed.shownForestAlerts.filter(
              (k): k is 'tettira' | 'villager' => k === 'tettira' || k === 'villager',
            )
          : [],
      );
      this.ottoCompleted = Boolean(parsed.ottoCompleted);
      this.ottoHealedSwitched = Boolean(parsed.ottoHealedSwitched);
      if (this.ottoCompleted || this.ottoHealedSwitched) {
        this.whisperingForestWorld?.setCabinRecoveryMode('healed');
      } else {
        this.whisperingForestWorld?.setCabinRecoveryMode('hidden');
      }
    }

    if (this.isRainDisabled()) {
      this.clearAllRainImmediately();
    } else if (typeof parsed.weatherIsRaining === 'boolean' && parsed.phase !== 'whispering_forest') {
      this.weatherIsRaining = parsed.weatherIsRaining;
      this.rainMix =
        typeof parsed.rainMix === 'number'
          ? THREE.MathUtils.clamp(parsed.rainMix, 0, 1)
          : parsed.weatherIsRaining
            ? 0.75
            : 0;
      this.stormCloudMix = this.rainMix > 0.2 ? Math.max(0.5, this.rainMix) : 0;
      this.rainParticles?.setActive(this.weatherIsRaining || this.rainMix > 0.05);
      this.audio.setRainIntensity(this.rainMix);
    }

    this.storyLevel = Math.max(
      typeof parsed.storyLevel === 'number' && Number.isFinite(parsed.storyLevel)
        ? Math.max(1, Math.floor(parsed.storyLevel))
        : 1,
      this.computeStoryLevelFromProgress(),
    );
    this.activeStoryBeat = null;
    this.storyBeatTimer = 0;
    this.screenFade = 0;
    this.activeMenu = null;
    this.syncHeldPropVisuals(false);
    this.updateDayNightAtmosphere(0, 0.016, false);
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
    return true;
  }

  private isAnimationSkippable(): boolean {
    if (this.deathPrompt || this.forestCaptureState?.active || this.ottoStoryStage !== 'none') {
      return false;
    }
    if (
      this.phase === 'intro' ||
      this.phase === 'island_wake' ||
      this.phase === 'door_discovery' ||
      this.phase === 'portal_transition' ||
      this.phase === 'hilltop_arrival' ||
      this.phase === 'ship_voyage' ||
      this.phase === 'meadow_arrival' ||
      this.phase === 'airship_repair_cutscene' ||
      this.phase === 'airship_loading' ||
      this.phase === 'forest_arrival' ||
      this.phase === 'ending'
    ) {
      return true;
    }
    if (this.isMeadowCutsceneActive()) {
      return true;
    }
    return (
      this.phase === 'open_world' &&
      this.isMiyaCutsceneActive() &&
      this.miyaStage !== 'name_input'
    );
  }

  public confirmDeathRetry(): void {
    if (!this.deathPrompt) return;
    this.deathPrompt = null;
    this.forestCaptureState = null;
    this.blackScreenText = null;
    this.blackScreenImage = null;
    this.screenFade = 0;
    this.playerVel.set(0, 0, 0);
    this.hunger = Math.max(this.hunger, 85);
    this.thirst = Math.max(this.thirst, 85);
    if (this.whisperingForestWorld) {
      const wfY = this.whisperingForestWorld.groundHeightAt(2.4, 83.4);
      this.playerPos.set(2.4, wfY, 83.4);
      this.safeCheckpoint.copy(this.playerPos);
      this.facingAngle = Math.atan2(3.1 - 2.4, 79.6 - 83.4);
      this.grounded = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.resetCharacterPose(this.valatine);
      this.syncHeldPropVisuals(false);
    }
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public advanceDialogueOrCutscene(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastAdvanceTapAt < 220) return;
    this.lastAdvanceTapAt = now;

    if (this.isMeadowCutsceneActive()) {
      this.advanceMeadowCutsceneBeat();
      return;
    }
    if (this.phase === 'intro') {
      const cues = [3.62, 7.22, 11.52, 14.42];
      const next = cues.find((c) => this.introTimer < c - 0.15);
      if (next !== undefined) {
        this.introTimer = next;
      } else {
        this.setupPhase('island_wake');
      }
      return;
    }
    if (this.phase === 'island_wake') {
      const cues = [5.62, 10.62];
      const next = cues.find((c) => this.wakeTimer < c - 0.15);
      if (next !== undefined) {
        this.wakeTimer = next;
      } else {
        this.setupPhase('island');
      }
      return;
    }
    if (this.phase === 'door_discovery') {
      if (this.doorTimer < 0.78) {
        this.doorTimer = 0.86;
      } else {
        this.setupPhase('portal_transition');
      }
      return;
    }
    if (this.phase === 'portal_transition') {
      this.setupPhase('hilltop_arrival');
      return;
    }
    if (this.phase === 'hilltop_arrival') {
      const cues = [3.26, 4.36];
      const next = cues.find((c) => this.hilltopTimer < c - 0.15);
      if (next !== undefined) {
        this.hilltopTimer = next;
      } else {
        this.setupPhase('open_world');
      }
      return;
    }
    if (this.phase === 'ship_voyage') {
      this.setupPhase('meadow_arrival');
      return;
    }
    if (this.phase === 'meadow_arrival') {
      this.setupPhase('sailor_meadow');
      return;
    }
    if (this.phase === 'airship_repair_cutscene') {
      const cues = [2.4, 5.2, 7.6, 12.6];
      const next = cues.find((c) => this.airshipRepairTimer < c - 0.15);
      if (next !== undefined) {
        this.airshipRepairTimer = next;
      } else {
        this.setupPhase('airship_loading');
      }
      return;
    }
    if (this.phase === 'airship_loading') {
      this.setupPhase('forest_arrival');
      return;
    }
    if (this.phase === 'forest_arrival') {
      const cues = [4.4, 9.4];
      const next = cues.find((c) => this.forestArrivalTimer < c - 0.15);
      if (next !== undefined) {
        this.forestArrivalTimer = next;
      } else {
        this.setupPhase('whispering_forest');
      }
      return;
    }
    if (this.phase === 'open_world' && this.isMiyaCutsceneActive() && this.miyaStage !== 'name_input') {
      this.miyaStageTimer += 4.2;
      this.storyBeatTimer = Math.min(this.storyBeatTimer, 0.05);
      return;
    }
    if (this.activeStoryBeat) {
      this.dismissStoryBeat();
    }
  }

  public skipIntro(): void {
    const tLoc = getLocale(this.language);
    if (this.isMeadowCutsceneActive()) {
      this.finishCurrentMeadowCutscene();
      return;
    }
    if (this.phase === 'intro' || this.phase === 'island_wake') {
      this.setupPhase('island');
      return;
    }
    if (this.phase === 'door_discovery' || this.phase === 'portal_transition') {
      this.setupPhase('hilltop_arrival');
      return;
    }
    if (this.phase === 'hilltop_arrival') {
      this.setupPhase('open_world');
      return;
    }
    if (this.phase === 'ship_voyage' || this.phase === 'meadow_arrival') {
      this.setupPhase('sailor_meadow');
      return;
    }
    if (this.phase === 'airship_repair_cutscene') {
      this.setupPhase('airship_loading');
      return;
    }
    if (this.phase === 'airship_loading') {
      this.setupPhase('forest_arrival');
      return;
    }
    if (this.phase === 'forest_arrival') {
      this.setupPhase('whispering_forest');
      return;
    }
    if (this.phase === 'ending') {
      this.continueFreeRoam();
      return;
    }
    if (this.phase === 'open_world' && this.openWorld && this.isMiyaCutsceneActive()) {
      const openWorld = this.openWorld;
      const bg = openWorld.beachGirl;
      if (this.miyaStage === 'rescue_cutscene') {
        this.screenFade = 0;
        this.blackScreenText = null;
        this.activeStoryBeat = null;
        this.miyaStage = 'name_input';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.namePromptOpen = true;
        this.emitSnapshot(true);
        return;
      }
      if (this.miyaStage === 'after_name_cutscene') {
        this.miyaStage = 'town_tour';
        this.miyaStageTimer = 0;
        this.miyaTourIdx = 0;
        this.miyaBeatStage = 0;
        this.showStoryBeat(tLoc.story.miyaName, tLoc.story.tourHarborText, tLoc.story.miyaName, 5.2);
        this.emitSnapshot(true);
        return;
      }
      if (this.miyaStage === 'concert_reunion') {
        bg.rig.candyProp.visible = false;
        for (let i = 0; i < this.miyaReunionNpcs.length; i++) {
          this.miyaReunionNpcs[i].state = 'wander';
          this.miyaReunionNpcs[i].timer = 1.0;
        }
        this.miyaReunionNpcs = [];
        this.miyaStage = 'walk_to_cafe';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.miyaCafeWaitingReady = false;
        this.showStoryBeat(tLoc.story.miyaName, tLoc.story.miyaWalkAwayThirsty, tLoc.story.miyaName, 9.0);
        this.emitSnapshot(true);
        return;
      }
      if (this.miyaStage === 'cafe_lemonade' || this.miyaStage === 'mike_spotting') {
        this.standUp(true);
        this.clearDrink();
        bg.rig.lemonadeGlass.visible = false;
        if (openWorld.captainShip) {
          openWorld.captainShip.root.visible = true;
          openWorld.captainShip.gangplank.visible = true;
          openWorld.captainShip.root.position.set(51.2, -0.25, 23.2);
        }
        this.mikeShipProgress = 1;
        this.mikeShipDocked = true;
        openWorld.captainShipCollider.minY = -1.5;
        openWorld.captainShipCollider.maxY = 5.5;
        if (openWorld.captainMike) {
          openWorld.captainMike.root.visible = true;
        }
        this.mikeX = 46.0;
        this.mikeZ = 13.7;
        this.mikeY = openWorld.groundHeightAt(this.mikeX, this.mikeZ);
        if (this.miyaStage === 'cafe_lemonade') {
          bg.x = 34.9;
          bg.z = -5.0;
          this.playerPos.set(33.3, openWorld.groundHeightAt(33.3, -5.0), -5.0);
        }
        this.miyaStage = 'walk_to_shore_for_mike';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.showStoryBeat(tLoc.story.miyaName, tLoc.story.miyaSpotMikeText, tLoc.story.miyaName, 4.4);
        this.emitSnapshot(true);
        return;
      }
      if (this.miyaStage === 'mike_arrival_hug' || this.miyaStage === 'mike_intro_deal') {
        if (openWorld.captainShip) {
          openWorld.captainShip.root.visible = true;
          openWorld.captainShip.gangplank.visible = true;
          openWorld.captainShip.root.position.set(51.2, -0.25, 23.2);
        }
        this.mikeShipProgress = 1;
        this.mikeShipDocked = true;
        openWorld.captainShipCollider.minY = -1.5;
        openWorld.captainShipCollider.maxY = 5.5;
        if (openWorld.captainMike) {
          openWorld.captainMike.root.visible = true;
        }
        this.mikeX = 46.0;
        this.mikeZ = 13.7;
        this.mikeY = openWorld.groundHeightAt(this.mikeX, this.mikeZ);
        this.playerPos.set(44.32, openWorld.groundHeightAt(44.32, 13.95), 13.95);
        this.valatine.root.visible = true;
        this.valatine.root.position.copy(this.playerPos);
        this.resetCharacterPose(this.valatine);
        bg.x = 45.18;
        bg.z = 13.45;
        bg.y = openWorld.groundHeightAt(bg.x, bg.z);
        bg.rig.root.position.set(bg.x, bg.y, bg.z);
        this.miyaStage = 'mike_quests';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.mikeQuestIndex = 0;
        this.mikeQuestMask = [false, false, false, false];
        this.mikeHasCarryItem = false;
        this.mikeTalkedNpcs.clear();
        this.syncMikeQuestProps();
        this.showStoryBeat(tLoc.story.mikeName, tLoc.story.mikeQuestsStart, tLoc.story.mikeRole, 4.5);
        this.emitSnapshot(true);
      }
    }
  }

  public continueFreeRoam(): void {
    if (this.phase === 'ending') {
      this.phase = 'open_world';
      this.flyingBoat.root.visible = false;
      this.kael.root.visible = false;
      this.emitSnapshot(true);
    }
  }

  public setCheatRain(active: boolean): void {
    if (active) {
      this.rainDisabledSetting = false;
      this.rainForceStopped = false;
      this.weatherIsRaining = true;
      this.weatherTimer = 50.0;
      this.rainMix = Math.max(this.rainMix, 0.36);
      this.stormCloudMix = Math.max(this.stormCloudMix, 0.72);
      this.rainAccumTime = Math.max(this.rainAccumTime, 4.4);
      this.rainStoppedElapsed = 0;
      this.dripMix = 1.0;
      this.puddleLevel = Math.max(this.puddleLevel, 0.25);
      this.rainDryRevertTimer = 0;
      this.rainParticles?.setActive(true);
      this.audio.setRainIntensity(this.rainMix);
    } else {
      this.rainForceStopped = true;
      this.weatherTimer = 155.0;
      this.clearAllRainImmediately();
    }
    this.emitSnapshot(true);
  }

  public setCheatTimeOfDay(hour: number): void {
    const clamped = ((hour % 24) + 24) % 24;
    this.timeOfDay = clamped;
    if (!this.dayNightCycleEnabled) {
      this.manualLockedTime = clamped;
    }
    this.wasEveningForMoon = clamped >= 17.5 || clamped < 6.5;
    this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
    this.emitSnapshot(true);
  }

  public setCheatMoonMode(mode: 'none' | 'half' | 'full'): void {
    this.moonMode = mode;
    this.wasEveningForMoon = true;
    if (this.timeOfDay >= 6.0 && this.timeOfDay < 19.2) {
      this.timeOfDay = 23.25;
      if (!this.dayNightCycleEnabled) {
        this.manualLockedTime = 23.25;
      }
    }
    this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
    this.emitSnapshot(true);
  }

  public addCheatResource(kind: 'seashells' | 'wood' | 'tentFabric' | 'gold', amount = 1200): void {
    const add = Math.max(1, Math.floor(amount));
    if (kind === 'seashells') {
      this.seashells += add;
      this.seashellCollectedSeq += 1;
    } else if (kind === 'wood') {
      this.woodCount += add;
    } else if (kind === 'gold') {
      this.gold += add;
    } else {
      this.tentFabricCount += add;
    }
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public setCheatNoThirst(active: boolean): void {
    this.cheatNoThirst = active;
    if (active) {
      this.thirst = 100;
    }
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public setCheatNoHunger(active: boolean): void {
    this.cheatNoHunger = active;
    if (active) {
      this.hunger = 100;
    }
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public grantCheatTool(toolId: 'wood_axe' | 'hunting_spear' | 'hand_saw'): void {
    const t = getLocale(this.language);
    const sword = SWORD_CATALOG.find((s) => s.id === toolId);
    if (!sword) return;
    if (!this.ownedSwords.includes(sword.id)) {
      this.ownedSwords = [...this.ownedSwords, sword.id];
    }
    this.activeDrink = null;
    this.sipTimer = 0;
    this.activeFruit = null;
    this.fruitEatTimer = 0;
    this.equippedSwordId = sword.id;
    this.swordFlourishTimer = 0.85;
    if (this.valatine.swordBladeMat) {
      this.valatine.swordBladeMat.color.setHex(sword.bladeHex);
    }
    if (this.valatine.swordGuardMat) {
      this.valatine.swordGuardMat.color.setHex(sword.guardHex);
    }
    this.syncHeldPropVisuals();
    this.audio.playMemoryChime();
    const toolName = t.menus.swords[sword.id] ?? sword.name;
    this.showStoryBeat(
      toolName,
      t.story.swordEquippedText(toolName),
      this.playerName,
      3.4,
    );
    this.emitSnapshot(true);
  }

  public submitPlayerName(rawName: string): void {
    const cleaned = rawName.trim().slice(0, 24);
    this.playerName = cleaned || 'Meryem';
    this.namePromptOpen = false;
    if (this.miyaStage === 'name_input') {
      const t = getLocale(this.language);
      this.miyaStage = 'after_name_cutscene';
      this.miyaStageTimer = 0;
      this.miyaBeatStage = 0;
      this.audio.playMemoryChime();
      this.showStoryBeat(
        t.story.miyaName,
        t.story.miyaNiceToMeet(this.playerName),
        t.story.miyaName,
        4.2,
      );
    }
    this.emitSnapshot(true);
  }

  private rewardQuestShells(amount = QUEST_REWARD_SHELLS): void {
    this.seashells += amount;
    this.seashellCollectedSeq += 1;
  }

  private recordQuestCompleted(appendToActiveBeat = false): void {
    this.completedQuestsCount += 1;
    if (this.completedQuestsCount % 3 !== 0) return;
    this.goldShards += 1;
    const tLoc = getLocale(this.language);
    this.audio.playMemoryChime();
    if (appendToActiveBeat && this.activeStoryBeat) {
      this.activeStoryBeat = {
        ...this.activeStoryBeat,
        text: `${this.activeStoryBeat.text} (+1 ${tLoc.menus.goldShardsLabel}!)`,
      };
      return;
    }
    this.showStoryBeat(
      tLoc.menus.goldShardsLabel,
      tLoc.story.goldShardsEarnedText(1, this.goldShards),
      this.playerName,
      4.8,
    );
  }

  private getActiveSideQuestZone(): SideQuestZone | null {
    if (this.phase === 'open_world') {
      if (
        this.miyaStage === 'waiting' ||
        this.miyaStage === 'chasing' ||
        this.miyaStage === 'seagull_attack' ||
        this.miyaStage === 'rescue_cutscene' ||
        this.miyaStage === 'name_input' ||
        this.miyaStage === 'after_name_cutscene'
      ) {
        return null;
      }
      return 'open_world';
    }
    if (this.phase === 'sailor_meadow') {
      if (this.isMeadowCutsceneActive()) return null;
      return 'sailor_meadow';
    }
    if (this.phase === 'whispering_forest') {
      if (this.ottoStoryStage !== 'none' || this.forestCaptureState?.active || this.deathPrompt) return null;
      return 'whispering_forest';
    }
    return null;
  }

  private getActiveSideQuestDef(): { zone: SideQuestZone; def: SideQuestDef } | null {
    const zone = this.getActiveSideQuestZone();
    if (!zone) return null;
    const list = SIDE_QUESTS_BY_ZONE[zone];
    if (!list || list.length === 0) return null;
    const idx = ((this.sideQuestIndices[zone] ?? 0) % list.length + list.length) % list.length;
    return { zone, def: list[idx] };
  }

  private getSideQuestSnapshot(): SideQuestSnapshot | null {
    const active = this.getActiveSideQuestDef();
    if (!active) return null;
    const tLoc = getLocale(this.language);
    const meta = tLoc.hud.sideQuests[active.def.id] ?? { title: active.def.id, desc: '' };
    return {
      id: active.def.id,
      title: meta.title,
      description: meta.desc,
      progress: Math.min(active.def.target, this.sideQuestProgress),
      target: active.def.target,
      rewardShells: active.def.rewardShells,
      shardProgress: this.completedSideQuestsCount % 3,
      shardTarget: 3,
      completedTotal: this.completedSideQuestsCount,
    };
  }

  private advanceSideQuestProgress(kind: SideQuestKind, amount = 1, uniqueId?: string): boolean {
    const active = this.getActiveSideQuestDef();
    if (!active || active.def.kind !== kind) return false;
    if (uniqueId) {
      if (this.sideQuestNpcIds.has(uniqueId)) return false;
      this.sideQuestNpcIds.add(uniqueId);
    }
    this.sideQuestProgress = Math.min(active.def.target, this.sideQuestProgress + Math.max(1, amount));
    if (this.sideQuestProgress < active.def.target) {
      this.emitSnapshot(true);
      return false;
    }

    // Side quest completed!
    const tLoc = getLocale(this.language);
    const meta = tLoc.hud.sideQuests[active.def.id] ?? { title: active.def.id, desc: '' };
    this.rewardQuestShells(active.def.rewardShells);
    this.completedSideQuestsCount += 1;
    this.completedQuestsCount += 1;

    const list = SIDE_QUESTS_BY_ZONE[active.zone];
    this.sideQuestIndices[active.zone] = (this.sideQuestIndices[active.zone] + 1) % list.length;
    this.sideQuestProgress = 0;
    this.sideQuestNpcIds.clear();

    if (this.completedSideQuestsCount % 3 === 0) {
      this.goldShards += 1;
      this.audio.playMemoryChime();
      this.showStoryBeat(
        tLoc.menus.goldShardsLabel,
        tLoc.story.goldShardsEarnedText(1, this.goldShards),
        this.playerName,
        5.2,
      );
    } else {
      const rem = this.completedSideQuestsCount % 3;
      this.audio.playSeashellCollect();
      this.showStoryBeat(
        tLoc.hud.sideQuestBadge,
        tLoc.hud.sideQuestDoneText(meta.title, active.def.rewardShells, rem),
        this.playerName,
        4.4,
      );
    }
    this.emitSnapshot(true);
    return true;
  }

  public mergeGoldShards(): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    if (this.goldShards < 5) {
      this.emitSnapshot(true);
      return;
    }
    this.goldShards -= 5;
    this.gold += 1;
    this.audio.playMemoryChime();
    this.showStoryBeat(
      t.menus.blacksmithTitle,
      t.story.goldShardMergedText(this.gold, this.goldShards),
      t.roles.blacksmith,
      4.4,
    );
    this.emitSnapshot(true);
  }

  private chargeShopShells(price: number, speaker: string): boolean {
    if (price <= 0) return true;
    if (this.seashells < price) {
      this.showStoryBeat(
        '',
        `Bunun için ${price} deniz kabuğu gerekli. (Mevcut: ${this.seashells})`,
        speaker,
        4.0,
      );
      this.emitSnapshot(true);
      return false;
    }
    this.seashells -= price;
    return true;
  }

  private clearSpawnedTents(): void {
    for (let i = 0; i < this.spawnedTents.length; i++) {
      const st = this.spawnedTents[i];
      const world =
        st.zone === 'island'
          ? this.islandWorld
          : st.zone === 'sailor_meadow'
            ? this.sailorMeadowWorld
            : st.zone === 'whispering_forest'
              ? this.whisperingForestWorld
              : this.openWorld;
      if (!world) continue;
      world.group.remove(st.group);
      const iIdx = world.interactables.findIndex((it) => it.id === st.interactableId);
      if (iIdx >= 0) world.interactables.splice(iIdx, 1);
      const cIdx = world.colliders.findIndex((c) => c.id === st.colliderId);
      if (cIdx >= 0) world.colliders.splice(cIdx, 1);
    }
    this.spawnedTents = [];
  }

  private syncSpawnedTents(): void {
    this.clearSpawnedTents();
    for (let i = 0; i < this.placedTents.length; i++) {
      const pt = this.placedTents[i];
      const world =
        pt.zone === 'island'
          ? this.islandWorld
          : pt.zone === 'sailor_meadow'
            ? this.sailorMeadowWorld
            : pt.zone === 'whispering_forest'
              ? this.whisperingForestWorld
              : this.openWorld;
      if (!world) continue;
      const tentGroup = createCampTentModel(this.textures);
      tentGroup.position.set(pt.x, pt.y - 0.02, pt.z);
      tentGroup.rotation.y = pt.yaw;
      world.group.add(tentGroup);
      const interactableId = `camp_tent_sleep_${pt.zone}_${i}`;
      const colliderId = `camp_tent_col_${pt.zone}_${i}`;
      world.colliders.push(
        createBoxCollider({
          id: colliderId,
          cx: pt.x,
          cz: pt.z,
          halfW: 1.25,
          halfD: 1.35,
          minY: pt.y,
          maxY: pt.y + 2.0,
          walkableTop: false,
          cameraBlocking: false,
        }),
      );
      world.interactables.push({
        id: interactableId,
        x: pt.x + Math.sin(pt.yaw) * 1.45,
        y: pt.y,
        z: pt.z + Math.cos(pt.yaw) * 1.45,
        radius: 2.55,
        consumed: false,
        visual: tentGroup,
        prompt: {
          id: interactableId,
          label: 'Çadırda Uyu',
          sublabel: 'Dinlen & Kaydet',
          kind: 'tent_sleep',
        },
        storyTitle: 'Kamp Çadırı',
        storyText: 'Çadırda dinlenip zamanı değiştirebilir ve oyunu kaydedebilirsin.',
        zoneName:
          pt.zone === 'sailor_meadow'
            ? 'Denizciler Çayırı'
            : pt.zone === 'whispering_forest'
              ? 'Fısıldayan Orman'
              : 'Yaşam Kasabası',
      });
      this.spawnedTents.push({ zone: pt.zone, group: tentGroup, interactableId, colliderId });
    }
  }

  public openBuildMenu(): void {
    this.audio.unlock();
    if (
      this.phase !== 'island' &&
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest'
    ) {
      return;
    }
    if (this.cameraModeActive || this.isMiyaCutsceneActive() || this.isMeadowCutsceneActive()) {
      return;
    }
    this.activeMenu = this.activeMenu === 'build' ? null : 'build';
    this.emitSnapshot(true);
  }

  public buyTentFabric(): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    if (!this.chargeShopShells(SHOP_STANDARD_PRICE, t.roles.tailor)) {
      return;
    }
    this.tentFabricCount += 1;
    this.audio.playMemoryChime();
    this.showStoryBeat(
      '',
      `Çadır parçası satın aldın! (Mevcut: ${this.tentFabricCount})`,
      this.playerName,
      3.4,
    );
    this.emitSnapshot(true);
  }

  public buildAndPlaceTent(): void {
    this.audio.unlock();
    if (
      this.phase !== 'island' &&
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest'
    ) {
      return;
    }
    if (this.insideRestaurant || this.insideCafe || this.insideMikeHouse) {
      this.showStoryBeat('', 'Çadırı sadece dışarıda açık alana kurabilirsin.', this.playerName, 3.4);
      this.emitSnapshot(true);
      return;
    }
    if (this.woodCount < TENT_WOOD_COST) {
      this.showStoryBeat(
        '',
        `Çadır kurmak için ${TENT_WOOD_COST} tahta gerekli. (Mevcut: ${this.woodCount})`,
        this.playerName,
        3.6,
      );
      this.emitSnapshot(true);
      return;
    }
    if (this.tentFabricCount < TENT_FABRIC_COST) {
      this.showStoryBeat(
        '',
        'Kıyafet dükkanından çadır parçası satın almalısın.',
        this.playerName,
        3.6,
      );
      this.emitSnapshot(true);
      return;
    }
    if (!this.chargeShopShells(TENT_SHELL_COST, this.playerName)) {
      return;
    }
    const placeDist = 3.15;
    const tx = this.playerPos.x + Math.sin(this.facingAngle) * placeDist;
    const tz = this.playerPos.z + Math.cos(this.facingAngle) * placeDist;
    const groundY =
      this.phase === 'island'
        ? (this.islandWorld?.groundHeightAt(tx, tz) ?? -1)
        : this.phase === 'sailor_meadow' && this.sailorMeadowWorld
          ? this.sailorMeadowWorld.groundHeightAt(tx, tz)
          : this.phase === 'whispering_forest' && this.whisperingForestWorld
            ? this.whisperingForestWorld.groundHeightAt(tx, tz)
            : (this.openWorld?.groundHeightAt(tx, tz) ?? -1);
    if (groundY < 0.02 || (this.phase === 'whispering_forest' && this.whisperingForestWorld?.isSwampAt(tx, tz))) {
      this.seashells += TENT_SHELL_COST;
      this.showStoryBeat('', 'Çadırı kuru ve düz bir zemine kurabilirsin.', this.playerName, 3.4);
      this.emitSnapshot(true);
      return;
    }
    this.woodCount -= TENT_WOOD_COST;
    this.tentFabricCount -= TENT_FABRIC_COST;
    this.placedTents.push({
      zone: this.phase,
      x: Number(tx.toFixed(2)),
      y: Number(groundY.toFixed(2)),
      z: Number(tz.toFixed(2)),
      yaw: Number((this.facingAngle + Math.PI).toFixed(3)),
    });
    this.syncSpawnedTents();
    this.activeMenu = null;
    this.audio.playMemoryChime();
    this.showStoryBeat('', 'Kamp çadırı kuruldu! Yaklaşıp uyuyabilir ve oyunu kaydedebilirsin.', this.playerName, 4.2);
    this.emitSnapshot(true);
  }

  private beginSleep(): void {
    this.activeMenu = null;
    this.standUp(false);
    this.houseSleepFadeTimer = 1.65;
    this.pendingSleepMenuOpen = true;
    this.sleptThisMenu = true;
    if (this.phase === 'sailor_meadow' && this.meadowStoryStage === 'house_completed') {
      this.daysSleptAfterHouse += 1;
    }
    const isNightOrEvening = this.timeOfDay >= 18 || this.timeOfDay < 6.5;
    this.timeOfDay = isNightOrEvening ? 7.5 : 21.5;
    if (isNightOrEvening && this.weatherIsRaining) {
      this.weatherIsRaining = false;
      this.rainMix = 0;
      this.stormCloudMix = 0;
    }
    this.manualLockedTime = null;
    this.vitalsFeedbackTimer = 3.6;
    this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  private findNearbyTree(): { id: string; x: number; z: number } | null {
    if (this.insideRestaurant || this.insideCafe || this.insideMikeHouse) return null;
    if (this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      return this.sailorMeadowWorld.findNearestChoppableTree(this.playerPos.x, this.playerPos.z, 3.7);
    }
    if (this.phase === 'whispering_forest' && this.whisperingForestWorld) {
      return this.whisperingForestWorld.findNearestChoppableTree(this.playerPos.x, this.playerPos.z, 3.7);
    }
    if (this.phase === 'open_world' && this.openWorld) {
      return this.openWorld.findNearestChoppableTree(this.playerPos.x, this.playerPos.z, 3.7);
    }
    return null;
  }

  private isHoldingWoodTool(): boolean {
    return this.equippedSwordId === 'wood_axe' || this.equippedSwordId === 'hand_saw';
  }

  public setTreeActionHeld(held: boolean): void {
    this.audio.unlock();
    if (!this.isHoldingWoodTool()) {
      this.treeActionHeld = false;
      this.treeChopProgress = 0;
      this.treeHoldElapsed = 0;
      this.treeActionTargetId = null;
      return;
    }
    if (this.phase !== 'open_world' && this.phase !== 'sailor_meadow' && this.phase !== 'whispering_forest') return;
    if (this.insideRestaurant || this.insideCafe || this.insideMikeHouse || this.activeMenu !== null) {
      this.treeActionHeld = false;
      this.treeChopProgress = 0;
      return;
    }
    if (held) {
      if (this.treeActionHeld) return;
      this.treeActionHeld = true;
      this.treeHoldElapsed = 0;
      this.treeChopProgress = 0;
      this.treeChopCompletedInHold = false;
      this.treeSoundCooldown = 0;
      const near = this.findNearbyTree();
      this.treeActionTargetId = near ? near.id : null;
      if (near) {
        this.facingAngle = Math.atan2(near.x - this.playerPos.x, near.z - this.playerPos.z);
      }
      this.swordFlourishTimer = 0.55;
      this.audio.playStep();
      return;
    }
    if (!this.treeActionHeld) return;
    const wasShortTap = this.treeHoldElapsed < 0.36 && !this.treeChopCompletedInHold;
    const targetId = this.treeActionTargetId;
    this.treeActionHeld = false;
    this.treeHoldElapsed = 0;
    this.treeChopProgress = 0;
    this.treeActionTargetId = null;
    this.treeChopCompletedInHold = false;

    if (wasShortTap) {
      const near = this.findNearbyTree();
      const hitId = near?.id ?? targetId;
      if (hitId) {
        const shook =
          this.phase === 'sailor_meadow' && this.sailorMeadowWorld
            ? this.sailorMeadowWorld.shakeChoppableTree(hitId)
            : this.phase === 'whispering_forest' && this.whisperingForestWorld
              ? this.whisperingForestWorld.shakeChoppableTree(hitId)
              : (this.openWorld?.shakeChoppableTree(hitId) ?? false);
        if (shook) {
          if (this.treeApplesHarvested >= 5) {
            this.audio.playStep();
            this.showStoryBeat(
              '',
              'Balta veya mişarla ağaçlardan en fazla 5 elma alabilirsin! (5/5)',
              this.playerName,
              2.8,
            );
          } else {
            this.treeApplesHarvested += 1;
            this.appleCount += 1;
            if (!this.ownedFruits.includes('apple')) {
              this.ownedFruits = [...this.ownedFruits, 'apple'];
            }
            const sideDone = this.advanceSideQuestProgress('apple', 1);
            if (!sideDone) {
              this.audio.playSeashellCollect();
              this.showStoryBeat(
                '',
                `+1 Elma topladın! (${this.treeApplesHarvested}/5 · Toplam Elma: ${this.appleCount})`,
                this.playerName,
                2.6,
              );
            }
          }
        }
      }
    }
    this.emitSnapshot(true);
  }

  public performWeaponAttack(): void {
    this.audio.unlock();
    if (
      this.equippedSwordId !== 'hunting_spear' &&
      this.equippedSwordId !== 'baseball_bat' &&
      this.equippedSwordId !== 'pipe_wrench'
    ) {
      return;
    }
    if (this.phase !== 'open_world' && this.phase !== 'sailor_meadow' && this.phase !== 'whispering_forest') return;
    if (
      this.insideRestaurant ||
      this.insideCafe ||
      this.insideMikeHouse ||
      this.isSitting ||
      this.activeMenu !== null ||
      this.isMiyaCutsceneActive() ||
      this.isMeadowCutsceneActive()
    ) {
      return;
    }
    if (this.weaponAttackTimer > 0.14) return;

    const isBat = this.equippedSwordId === 'baseball_bat';
    const isWrench = this.equippedSwordId === 'pipe_wrench';
    const damage = isBat || isWrench ? 150 : 50;
    this.weaponAttackKind = isBat ? 'bat' : isWrench ? 'wrench' : 'spear';
    this.weaponAttackTimer = 0.44;
    this.audio.playDash();

    const result =
      this.phase === 'sailor_meadow' && this.sailorMeadowWorld
        ? this.sailorMeadowWorld.strikeCombatTarget(
            this.playerPos.x,
            this.playerPos.z,
            this.facingAngle,
            2.95,
            damage,
          )
        : this.phase === 'whispering_forest' && this.whisperingForestWorld
          ? this.whisperingForestWorld.strikeCombatTarget(
              this.playerPos.x,
              this.playerPos.z,
              this.facingAngle,
              2.95,
              damage,
            )
          : this.phase === 'open_world' && this.openWorld
            ? this.openWorld.strikeCombatTarget(
                this.playerPos.x,
                this.playerPos.z,
                this.facingAngle,
                2.95,
                damage,
              )
            : null;

    if (result && result.hit) {
      const weaponLabel = isBat
        ? 'Dikenli Beyzbol Sopası'
        : isWrench
          ? 'Kırmızı Siyah Gaz Açarı'
          : 'Avcı Mızrağı';
      if (result.broken) {
        this.seashells += result.rewardShells;
        this.seashellCollectedSeq += 1;
        const sideDone =
          this.phase === 'whispering_forest' && result.targetName.toLowerCase().includes('tettira')
            ? this.advanceSideQuestProgress('tettira', 1)
            : this.advanceSideQuestProgress('wood_or_break', 1);
        if (!sideDone) {
          this.audio.playSeashellCollect();
          const defeatVerb = result.targetName === 'Tettira' ? 'yenildi!' : 'parçalandı!';
          this.showStoryBeat(
            weaponLabel,
            `-${result.damage} Hasar! ${result.targetName} ${defeatVerb} (+${result.rewardShells} Deniz Kabuğu)`,
            this.playerName,
            3.0,
          );
        }
      } else {
        this.audio.playStep();
        this.showStoryBeat(
          weaponLabel,
          `-${result.damage} Hasar! (${result.targetName}: ${result.remainingHp}/${result.maxHp})`,
          this.playerName,
          2.2,
        );
      }
      this.emitSnapshot(true);
    }
  }

  private updateTreeChop(dt: number, isIndoors: boolean, freezeControl: boolean): void {
    const canChopNow =
      !isIndoors &&
      !freezeControl &&
      this.activeMenu === null &&
      this.isHoldingWoodTool() &&
      (this.phase === 'open_world' ||
        this.phase === 'sailor_meadow' ||
        this.phase === 'whispering_forest');
    const near = canChopNow ? this.findNearbyTree() : null;
    const nextNear = Boolean(near);
    if (nextNear !== this.nearChoppableTree) {
      this.nearChoppableTree = nextNear;
      this.emitSnapshot(true);
    }
    if (!this.treeActionHeld || !canChopNow) {
      if (this.treeChopProgress > 0) {
        this.treeChopProgress = 0;
        this.treeHoldElapsed = 0;
        this.treeActionHeld = false;
        this.emitSnapshot(true);
      }
      return;
    }
    this.treeHoldElapsed += dt;
    if (this.treeChopCompletedInHold) return;
    if (!near) {
      this.treeChopProgress = 0;
      return;
    }
    this.treeActionTargetId = near.id;
    this.facingAngle = Math.atan2(near.x - this.playerPos.x, near.z - this.playerPos.z);
    if (this.treeHoldElapsed >= 0.30) {
      const chopDuration = 2.25;
      this.treeChopProgress = THREE.MathUtils.clamp((this.treeHoldElapsed - 0.30) / chopDuration, 0, 1);
      this.treeSoundCooldown -= dt;
      if (this.treeSoundCooldown <= 0) {
        this.treeSoundCooldown = this.equippedSwordId === 'hand_saw' ? 0.28 : 0.44;
        this.audio.playStep();
        if (this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
          this.sailorMeadowWorld.shakeChoppableTree(near.id);
        } else if (this.phase === 'whispering_forest' && this.whisperingForestWorld) {
          this.whisperingForestWorld.shakeChoppableTree(near.id);
        } else {
          this.openWorld?.shakeChoppableTree(near.id);
        }
      }
      if (this.treeChopProgress >= 1) {
        const chopped =
          this.phase === 'sailor_meadow' && this.sailorMeadowWorld
            ? this.sailorMeadowWorld.chopChoppableTree(near.id)
            : this.phase === 'whispering_forest' && this.whisperingForestWorld
              ? this.whisperingForestWorld.chopChoppableTree(near.id)
              : (this.openWorld?.chopChoppableTree(near.id) ?? false);
        if (chopped) {
          this.woodCount += WOOD_PER_TREE;
          this.treeChopCompletedInHold = true;
          this.treeChopProgress = 0;
          const sideDone = this.advanceSideQuestProgress('wood_or_break', 1);
          if (!sideDone) {
            this.audio.playMemoryChime();
            this.showStoryBeat('', `Ağaç kesildi! +${WOOD_PER_TREE} Tahta (Toplam: ${this.woodCount})`, this.playerName, 3.2);
          }
          this.emitSnapshot(true);
        }
      }
    }
  }

  public orderDrink(drink: DrinkType): void {
    const t = getLocale(this.language);
    if (this.phase === 'sailor_meadow' && drink === 'limonata') {
      return;
    }
    this.audio.unlock();
    const isFreeMiyaIntro =
      this.phase === 'open_world' && this.miyaStage === 'walk_to_cafe' && drink === 'limonata';
    if (!isFreeMiyaIntro && !this.chargeShopShells(SHOP_STANDARD_PRICE, t.menus.cafeTitle)) {
      return;
    }
    this.activeFruit = null;
    this.fruitEatTimer = 0;
    this.mealEatTimer = 0;
    this.activeMenu = null;

    if (
      this.phase === 'sailor_meadow' &&
      this.insideCafe &&
      this.isSitting &&
      this.sitBench &&
      this.sailorMeadowWorld
    ) {
      const cafeDrink: 'kahve' | 'cay' = drink === 'cay' ? 'cay' : 'kahve';
      const seatId = this.sitBench.id;
      if (seatId.startsWith('cafe_int_stool_')) {
        this.activeDrink = cafeDrink;
        this.sipTimer = 4.5;
        this.replenishThirst(cafeDrink === 'kahve' ? 60 : 65);
        this.syncHeldPropVisuals();
        this.sailorMeadowWorld.placeCafeBarDrink(seatId, cafeDrink);
        this.audio.playMemoryChime();
        const beatTitle = cafeDrink === 'kahve' ? t.story.coffeeTitle : t.story.teaTitle;
        const beatText = cafeDrink === 'kahve' ? t.story.coffeeText : t.story.teaText;
        this.showStoryBeat(beatTitle, beatText, this.playerName, 4.2);
        this.emitSnapshot(true);
        return;
      }
      if (seatId.startsWith('cafe_int_chair_')) {
        if (this.cafeOrderBusy) {
          this.emitSnapshot(true);
          return;
        }
        this.activeDrink = null;
        this.sipTimer = 0;
        this.syncHeldPropVisuals();
        this.cafeOrderBusy = true;
        this.audio.playServiceBell();
        const dispatched = this.sailorMeadowWorld.dispatchCafeWaiterOrder(
          seatId,
          cafeDrink,
          (waiterName, waiterRole) => {
            if (this.phase !== 'sailor_meadow' || !this.insideCafe || this.disposed) {
              return;
            }
            const curLoc = getLocale(this.language);
            const drinkName = cafeDrink === 'kahve' ? curLoc.menus.coffee : curLoc.menus.tea;
            this.audio.playMemoryChime();
            this.showStoryBeat(waiterName, curLoc.story.waiterTakeOrder(drinkName), waiterRole, 4.0);
          },
          (waiterName, waiterRole) => {
            this.cafeOrderBusy = false;
            if (this.phase !== 'sailor_meadow' || !this.insideCafe || this.disposed) {
              return;
            }
            if (this.isSitting && this.sitBench?.id === seatId) {
              this.activeDrink = cafeDrink;
              this.sipTimer = 4.5;
              this.replenishThirst(cafeDrink === 'kahve' ? 60 : 65);
              this.syncHeldPropVisuals();
            }
            const curLoc = getLocale(this.language);
            this.audio.playMemoryChime();
            this.showStoryBeat(waiterName, curLoc.story.waiterServeEnjoy, waiterRole, 4.6);
            this.emitSnapshot(true);
          },
        );
        if (!dispatched) {
          this.cafeOrderBusy = false;
        }
        this.emitSnapshot(true);
        return;
      }
    }

    this.activeDrink = drink;
    this.sipTimer = 4.5;
    this.replenishThirst(drink === 'limonata' ? 85 : 65);
    this.syncHeldPropVisuals();
    if (this.phase === 'open_world' && this.miyaStage === 'walk_to_cafe' && drink === 'limonata') {
      this.startCafeLemonadeScene();
      return;
    }
    this.audio.playMemoryChime();
    const sideDone = !isFreeMiyaIntro ? this.advanceSideQuestProgress('cafe_drink', 1) : false;
    const beatTitle =
      drink === 'kahve'
        ? t.story.coffeeTitle
        : drink === 'cay'
          ? t.story.teaTitle
          : t.story.lemonadeTitle;
    if (!sideDone) {
      const beatText =
        drink === 'kahve'
          ? t.story.coffeeText
          : drink === 'cay'
            ? t.story.teaText
            : t.story.lemonadeText;
      this.showStoryBeat(beatTitle, beatText, this.playerName, 4.2);
    }
    this.emitSnapshot(true);
  }

  public buyOrEquipSword(swordId: string | null): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    if (!swordId) {
      this.equippedSwordId = null;
      this.swordFlourishTimer = 0;
      this.syncHeldPropVisuals();
      this.showStoryBeat(t.menus.blacksmithTitle, t.story.swordUnequippedText, t.roles.blacksmith, 3.2);
      this.emitSnapshot(true);
      return;
    }
    const sword = SWORD_CATALOG.find((s) => s.id === swordId);
    if (!sword) return;
    const swordName = t.menus.swords[sword.id] ?? sword.name;
    const isOwned = this.ownedSwords.includes(sword.id);
    if (!isOwned) {
      if (this.seashells < sword.priceShells) {
        this.showStoryBeat(
          t.story.needShellTitle,
          t.story.needSwordShellText(sword.priceShells, this.seashells),
          t.roles.blacksmith,
          4.2,
        );
        this.emitSnapshot(true);
        return;
      }
      this.seashells -= sword.priceShells;
      this.ownedSwords = [...this.ownedSwords, sword.id];
    }
    this.activeDrink = null;
    this.sipTimer = 0;
    this.activeFruit = null;
    this.fruitEatTimer = 0;
    this.equippedSwordId = sword.id;
    this.swordFlourishTimer = 0.85;
    if (this.valatine.swordBladeMat) {
      this.valatine.swordBladeMat.color.setHex(sword.bladeHex);
    }
    if (this.valatine.swordGuardMat) {
      this.valatine.swordGuardMat.color.setHex(sword.guardHex);
    }
    this.syncHeldPropVisuals();
    this.audio.playMemoryChime();
    this.showStoryBeat(
      swordName,
      isOwned ? t.story.swordEquippedText(swordName) : t.story.swordBoughtText(swordName),
      this.playerName,
      3.8,
    );
    this.emitSnapshot(true);
  }

  public buyFruit(fruitId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const fruit = FRUIT_CATALOG.find((f) => f.id === fruitId);
    if (!fruit) return;
    const fruitName = t.menus.fruits[fruit.id] ?? fruit.name;
    if (!this.chargeShopShells(SHOP_STANDARD_PRICE, t.roles.greengrocer)) {
      return;
    }
    if (!this.ownedFruits.includes(fruit.id)) {
      this.ownedFruits = [...this.ownedFruits, fruit.id];
    }
    if (fruit.id === 'apple') {
      this.appleCount += 1;
    }
    this.activeDrink = null;
    this.sipTimer = 0;
    this.activeFruit = fruit.id;
    this.fruitEatTimer = 4.2;
    this.replenishHunger(48);
    this.activeMenu = null;
    if (this.valatine.fruitBodyMat) {
      this.valatine.fruitBodyMat.color.setHex(fruit.fruitHex);
    }
    this.syncHeldPropVisuals();
    const sideDone = fruit.id === 'apple' ? this.advanceSideQuestProgress('apple', 1) : false;
    if (!sideDone) {
      this.audio.playMemoryChime();
      this.showStoryBeat(
        t.story.fruitAteTitle,
        t.story.fruitAteText(fruitName),
        this.playerName,
        4.0,
      );
    }
    this.emitSnapshot(true);
  }

  public craftHouseKey(spec: {
    doorLabel: string;
    lengthMm: number;
    thicknessMm: number;
    cutDepthMm: number;
    pins: number;
    material: HouseKeyMaterialId;
  }): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    if (!this.chargeShopShells(SHOP_STANDARD_PRICE, t.menus.locksmithTitle)) {
      return;
    }
    const doorLabel = (spec.doorLabel || '').trim() || t.menus.keyDefaultDoor;
    const lengthMm = Math.round(THREE.MathUtils.clamp(spec.lengthMm, 45, 110));
    const thicknessMm = Number(THREE.MathUtils.clamp(spec.thicknessMm, 1.5, 4.5).toFixed(1));
    const cutDepthMm = Number(THREE.MathUtils.clamp(spec.cutDepthMm, 1.0, 4.0).toFixed(1));
    const pins = Math.round(THREE.MathUtils.clamp(spec.pins, 4, 8));
    const material: HouseKeyMaterialId =
      spec.material === 'steel' || spec.material === 'silver' || spec.material === 'gold'
        ? spec.material
        : 'brass';

    const nextKey: CraftedHouseKey = {
      id: `key_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      doorLabel,
      lengthMm,
      thicknessMm,
      cutDepthMm,
      pins,
      material,
      createdAt: Date.now(),
    };
    this.craftedHouseKeys = [nextKey, ...this.craftedHouseKeys].slice(0, 20);
    this.audio.playMemoryChime();
    this.showStoryBeat(
      t.menus.locksmithTitle,
      t.menus.keyCraftedSuccess(doorLabel, lengthMm, thicknessMm, cutDepthMm, pins),
      t.menus.locksmithTitle,
      4.8,
    );
    this.emitSnapshot(true);
  }

  public equipOutfit(outfitId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const outfit = OUTFIT_CATALOG.find((o) => o.id === outfitId);
    if (!outfit) return;
    const outfitName = t.menus.outfits[outfit.id] ?? outfit.name;
    const isOwned = this.ownedOutfits.includes(outfitId);
    const goldCost = outfit.priceGold ?? 0;
    if (!isOwned) {
      if (goldCost > 0) {
        if (this.gold < goldCost) {
          this.showStoryBeat(
            t.story.needGoldTitle,
            t.story.needGoldText(goldCost, this.gold),
            t.roles.tailor,
            4.2,
          );
          this.emitSnapshot(true);
          return;
        }
        this.gold -= goldCost;
        this.ownedOutfits = [...this.ownedOutfits, outfitId];
      } else {
        if (this.seashells < outfit.priceShells) {
          this.showStoryBeat(
            t.story.needShellTitle,
            t.story.needShellText(outfit.priceShells, this.seashells),
            t.roles.tailor,
            4.2,
          );
          this.emitSnapshot(true);
          return;
        }
        this.seashells -= outfit.priceShells;
        this.ownedOutfits = [...this.ownedOutfits, outfitId];
      }
    }
    this.equippedOutfitId = outfitId;
    if (outfitId !== 'special_crimson_mechanic') {
      this.mechanicJacketOnBack = false;
    }
    if (outfitId === 'special_thatskyturki' && !this.ownedSwords.includes('baseball_bat')) {
      this.ownedSwords = [...this.ownedSwords, 'baseball_bat'];
    }
    if (outfitId === 'special_crimson_mechanic') {
      if (!this.ownedSwords.includes('pipe_wrench')) {
        this.ownedSwords = [...this.ownedSwords, 'pipe_wrench'];
      }
      this.equippedSwordId = 'pipe_wrench';
      if (this.equippedInventoryItem === 'camera') {
        this.equippedInventoryItem = null;
      }
    }
    this.syncHeldPropVisuals();
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    this.showStoryBeat(
      outfitName,
      isOwned ? t.story.outfitEquippedText(outfitName) : t.story.outfitBoughtText(outfitName),
      t.story.valatine,
      3.0,
    );
    this.emitSnapshot(true);
  }

  public equipHat(hatId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const item = HAT_CATALOG.find((h) => h.id === hatId);
    if (!item) return;
    if (!this.ownedHats.includes(hatId)) {
      if (!this.chargeShopShells(item.priceShells, t.roles.tailor)) return;
      this.ownedHats = [...this.ownedHats, hatId];
    }
    this.equippedHatId = hatId;
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    const label = t.menus.hats[hatId] ?? item.name;
    this.showStoryBeat(t.menus.wardrobeTabs.hats, label, this.playerName, 2.6);
    this.emitSnapshot(true);
  }

  public equipBag(bagId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const item = BAG_CATALOG.find((b) => b.id === bagId);
    if (!item) return;
    if (!this.ownedBags.includes(bagId)) {
      if (!this.chargeShopShells(item.priceShells, t.roles.tailor)) return;
      this.ownedBags = [...this.ownedBags, bagId];
    }
    this.equippedBagId = bagId;
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    const label = t.menus.bags[bagId] ?? item.name;
    this.showStoryBeat(t.menus.wardrobeTabs.bags, label, this.playerName, 2.6);
    this.emitSnapshot(true);
  }

  public equipRaincoat(raincoatId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const item = RAINCOAT_CATALOG.find((r) => r.id === raincoatId);
    if (!item) return;
    if (!this.ownedRaincoats.includes(raincoatId)) {
      if (!this.chargeShopShells(item.priceShells, t.roles.tailor)) return;
      this.ownedRaincoats = [...this.ownedRaincoats, raincoatId];
    }
    this.equippedRaincoatId = raincoatId;
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    const label = t.menus.raincoats[raincoatId] ?? item.name;
    this.showStoryBeat(t.menus.wardrobeTabs.raincoats, label, this.playerName, 2.6);
    this.emitSnapshot(true);
  }

  public equipSock(sockId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const item = SOCK_CATALOG.find((s) => s.id === sockId);
    if (!item) return;
    if (!this.ownedSocks.includes(sockId)) {
      if (!this.chargeShopShells(item.priceShells, t.roles.tailor)) return;
      this.ownedSocks = [...this.ownedSocks, sockId];
    }
    this.equippedSockId = sockId;
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    const label = t.menus.socks[sockId] ?? item.name;
    this.showStoryBeat(t.menus.wardrobeTabs.socks, label, this.playerName, 2.6);
    this.emitSnapshot(true);
  }

  public equipShoe(shoeId: string): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    const item = SHOE_CATALOG.find((s) => s.id === shoeId);
    if (!item) return;
    if (!this.ownedShoes.includes(shoeId)) {
      if (!this.chargeShopShells(item.priceShells, t.roles.tailor)) return;
      this.ownedShoes = [...this.ownedShoes, shoeId];
    }
    this.equippedShoeId = shoeId;
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    const label = t.menus.shoes[shoeId] ?? item.name;
    this.showStoryBeat(t.menus.wardrobeTabs.shoes, label, this.playerName, 2.6);
    this.emitSnapshot(true);
  }

  public setWardrobeColor(slot: WardrobeColorSlot, hex: string | null): void {
    this.audio.unlock();
    if (hex) {
      this.wardrobeColors = { ...this.wardrobeColors, [slot]: hex };
    } else {
      const next = { ...this.wardrobeColors };
      delete next[slot];
      this.wardrobeColors = next;
    }
    this.syncWardrobeAppearance();
    this.emitSnapshot(true);
  }

  public resetWardrobeColors(): void {
    this.audio.unlock();
    this.wardrobeColors = {};
    this.syncWardrobeAppearance();
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public rotateDressingPreview(deltaYaw: number): void {
    if (this.activeMenu !== 'shop') return;
    this.dressingPreviewYaw += deltaYaw;
  }

  private enterDressingMode(): void {
    if (
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest'
    ) {
      return;
    }
    const isMeadow = this.phase === 'sailor_meadow';
    const isForest = this.phase === 'whispering_forest';
    if (!this.preShopState) {
      this.preShopState = {
        pos: this.playerPos.clone(),
        facingAngle: this.facingAngle,
        camYaw: this.camYaw,
        camPitch: this.camPitch,
        camDist: this.camDist,
      };
    }
    this.wasShopMenuOpen = true;
    this.dressingPreviewYaw = 0;

    const spot = isForest
      ? this.whisperingForestWorld?.treehouseDressingSpot
      : isMeadow
        ? this.sailorMeadowWorld?.boutiqueDressingSpot
        : this.openWorld?.boutiqueDressingSpot;
    if (spot) {
      this.playerPos.set(spot.x, spot.y, spot.z);
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      this.facingAngle = spot.faceYaw;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.contactShadow.position.set(spot.x, spot.y + 0.03, spot.z);
    }

    if (isMeadow) {
      this.sailorMeadowWorld?.boutiqueMirrorUpdate?.(true);
    } else {
      this.openWorld?.boutiqueMirrorUpdate?.(true);
    }
  }

  private exitDressingMode(restorePosition = true): void {
    this.openWorld?.boutiqueMirrorUpdate?.(false);
    this.sailorMeadowWorld?.boutiqueMirrorUpdate?.(false);
    if (restorePosition && this.preShopState) {
      this.playerPos.copy(this.preShopState.pos);
      this.facingAngle = this.preShopState.facingAngle;
      this.camYaw = this.preShopState.camYaw;
      this.camYawTarget = this.preShopState.camYaw;
      this.camPitch = this.preShopState.camPitch;
      this.camPitchTarget = this.preShopState.camPitch;
      this.camDist = this.userCamDist;
      this.camDistTarget = this.userCamDist;
      this.playerVel.set(0, 0, 0);
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
    }
    this.preShopState = null;
    this.wasShopMenuOpen = false;
    this.dressingPreviewYaw = 0;
  }

  private collectSeashell(item: WorldInteractable): void {
    if (item.consumed) return;
    const t = getLocale(this.language);
    item.consumed = true;
    if (item.visual) item.visual.visible = false;
    const shellCount = Math.max(1, item.rewardShells ?? 1);
    this.seashells += shellCount;
    this.seashellCollectedSeq += 1;
    const sideDone = this.advanceSideQuestProgress('seashell', 1);
    if (!sideDone) {
      this.audio.playSeashellCollect();
      this.showStoryBeat(
        t.story.shellFoundTitle,
        t.story.shellFoundText(this.seashells),
        t.story.valatine,
        3.8,
      );
    }
    this.emitSnapshot(true);
  }

  public closeMenu(): void {
    if (!this.activeMenu) return;
    const shouldTriggerAirship =
      this.activeMenu === 'sleep' &&
      this.sleptThisMenu &&
      this.phase === 'sailor_meadow' &&
      this.meadowStoryStage === 'house_completed' &&
      this.daysSleptAfterHouse >= 3;
    this.sleptThisMenu = false;
    if (this.activeMenu === 'shop') {
      this.exitDressingMode(true);
    }
    if (this.activeMenu === 'restaurant') {
      this.diningAnimStage = 'none';
      this.pendingBookMenuTimer = 0;
      if (this.sitBench && this.sailorMeadowWorld) {
        this.sailorMeadowWorld.setTableMenuBookVisible(this.sitBench.id, true);
      }
    }
    this.activeMenu = null;
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
    if (shouldTriggerAirship) {
      this.setupPhase('airship_repair_cutscene');
    }
  }

  public openCafeMenu(): void {
    if (this.phase !== 'open_world' && this.phase !== 'sailor_meadow') return;
    this.activeMenu = 'cafe';
    this.emitSnapshot(true);
  }

  private isOutdoorRestaurantSeat(): boolean {
    return Boolean(this.sitBench?.id.startsWith('rest_ext_chair_'));
  }

  private isAtRestaurantTableSeat(): boolean {
    return Boolean(
      this.phase === 'sailor_meadow' &&
        this.isSitting &&
        this.sitBench &&
        !this.sitBench.isCafeSeat &&
        (this.insideRestaurant || this.isOutdoorRestaurantSeat()),
    );
  }

  public openRestaurantMenu(): void {
    if (
      !this.isAtRestaurantTableSeat() ||
      !this.sitBench ||
      this.restaurantOrderBusy ||
      !this.sailorMeadowWorld
    ) {
      return;
    }
    this.diningAnimStage = 'reading_menu';
    this.diningAnimTimer = 0;
    this.pendingBookMenuTimer = 0;
    this.sailorMeadowWorld.setTableMenuBookVisible(this.sitBench.id, false);
    this.activeMenu = 'restaurant';
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
  }

  public orderRestaurantDish(dishId: RestaurantDishId): void {
    if (
      !this.isAtRestaurantTableSeat() ||
      !this.sitBench ||
      !this.sailorMeadowWorld
    ) {
      return;
    }
    this.audio.unlock();
    if (!this.chargeShopShells(SHOP_STANDARD_PRICE, 'Restoran')) {
      return;
    }
    const seatId = this.sitBench.id;
    const isOutdoorOrder = seatId.startsWith('rest_ext_chair_');
    this.activeMenu = null;
    this.pendingBookMenuTimer = 0;
    this.sailorMeadowWorld.setTableMenuBookVisible(seatId, true);

    this.diningAnimStage = 'ringing_bell';
    this.diningAnimTimer = 0;
    this.syncHeldPropVisuals();

    this.audio.playServiceBell();
    this.sailorMeadowWorld.ringTableBellVisual(seatId);
    this.deliveredDishId = null;
    this.mealEatTimer = 0;
    this.restaurantOrderBusy = true;

    const dispatched = this.sailorMeadowWorld.dispatchWaiterOrder(
      seatId,
      dishId,
      (waiterName, waiterRole) => {
        if (this.phase !== 'sailor_meadow' || this.insideRestaurant === isOutdoorOrder || this.disposed) {
          return;
        }
        const curLoc = getLocale(this.language);
        const dishName = curLoc.menus.dishes[dishId]?.name ?? dishId;
        this.audio.playMemoryChime();
        this.showStoryBeat(waiterName, curLoc.story.waiterTakeOrder(dishName), waiterRole, 4.2);
      },
      (waiterName, waiterRole) => {
        this.restaurantOrderBusy = false;
        if (this.phase !== 'sailor_meadow' || this.insideRestaurant === isOutdoorOrder || this.disposed) {
          return;
        }
        if (this.isSitting && this.sitBench?.id === seatId) {
          this.deliveredDishId = dishId;
        }
        const curLoc = getLocale(this.language);
        this.audio.playMemoryChime();
        this.showStoryBeat(waiterName, curLoc.story.waiterServeEnjoy, waiterRole, 5.0);
        this.emitSnapshot(true);
      },
    );
    if (!dispatched) {
      this.restaurantOrderBusy = false;
    }
    this.emitSnapshot(true);
  }

  public eatRestaurantMeal(): void {
    if (!this.isAtRestaurantTableSeat() || !this.deliveredDishId) {
      return;
    }
    const dish = this.deliveredDishId;
    this.audio.unlock();
    this.activeDrink = null;
    this.sipTimer = 0;
    this.activeFruit = null;
    this.fruitEatTimer = 0;
    this.mealEatTimer = 4.6;
    this.replenishHunger(100);
    if (dish === 'frothy_ale') {
      this.replenishThirst(75);
    } else if (dish === 'soup') {
      this.replenishThirst(30);
    }
    this.syncHeldPropVisuals();
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public sipActiveDrink(): void {
    if (!this.activeDrink) return;
    if (this.phase !== 'open_world' && this.phase !== 'sailor_meadow') return;
    this.audio.unlock();
    this.sipTimer = 4.2;
    this.replenishThirst(this.activeDrink === 'limonata' ? 45 : 35);
    this.syncHeldPropVisuals();
    this.audio.playMemoryChime();
    this.emitSnapshot(true);
  }

  public standUp(stepForward = true): void {
    if (this.sitBench) {
      const wasOutdoorRestSeat = this.isOutdoorRestaurantSeat();
      const wasOutdoorCafePorch = this.sitBench.id.startsWith('meadow_cafe_seat_');
      if ((this.insideRestaurant || wasOutdoorRestSeat) && this.sailorMeadowWorld) {
        this.sailorMeadowWorld.setTableMenuBookVisible(this.sitBench.id, true);
        this.sailorMeadowWorld.clearSeatDeliveredDish(this.sitBench.id);
      }
      if (this.insideCafe && this.sailorMeadowWorld) {
        this.sailorMeadowWorld.clearCafeDeliveredDrink(this.sitBench.id);
      }
      if (this.sitBench.occupiedBy === 'player') {
        this.sitBench.occupiedBy = null;
      }
      if (this.sitBench.companionOccupiedBy === 'player') {
        this.sitBench.companionOccupiedBy = null;
      }
      if (stepForward) {
        if (wasOutdoorRestSeat) {
          const isLeftTable = this.sitBench.id.startsWith('rest_ext_chair_0_');
          this.playerPos.x = this.sitBench.x + (isLeftTable ? 0.8 : -0.8);
          this.playerPos.z = this.sitBench.z;
          const groundFn =
            this.phase === 'sailor_meadow' && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.groundHeightAt
              : (this.openWorld?.groundHeightAt ?? (() => 0));
          this.playerPos.y = Math.max(
            groundFn(this.playerPos.x, this.playerPos.z),
            this.sitBench.y - 0.42,
          );
        } else if (wasOutdoorCafePorch && this.sailorMeadowWorld) {
          this.playerPos.x = this.sitBench.x;
          this.playerPos.z = this.sitBench.z + 0.72;
          this.playerPos.y = Math.max(
            this.sailorMeadowWorld.groundHeightAt(this.playerPos.x, this.playerPos.z),
            this.sitBench.y - 0.42,
          );
        } else {
          const fx = Math.sin(this.sitBench.yaw);
          const fz = Math.cos(this.sitBench.yaw);
          const isFacingTableOrBar =
            this.sitBench.id.startsWith('cafe_int_') || this.sitBench.id.startsWith('rest_int_');
          const stepSign = isFacingTableOrBar ? -0.68 : 0.62;
          this.playerPos.x = this.sitBench.x + fx * stepSign;
          this.playerPos.z = this.sitBench.z + fz * stepSign;
          const groundFn =
            this.phase === 'sailor_meadow' && this.sailorMeadowWorld
              ? this.insideRestaurant
                ? this.sailorMeadowWorld.interiorGroundHeightAt
                : this.insideCafe
                  ? (x: number, z: number) => this.sailorMeadowWorld!.cafeGroundHeightAt(x, z, this.playerPos.y)
                  : this.insideMikeHouse
                    ? (x: number, z: number) => this.sailorMeadowWorld!.mikeHouseGroundHeightAt(x, z, this.playerPos.y)
                    : this.sailorMeadowWorld.groundHeightAt
              : (this.openWorld?.groundHeightAt ?? (() => 0));
          this.playerPos.y = groundFn(this.playerPos.x, this.playerPos.z);
          if (this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
            const activeCols = this.insideCafe
              ? this.sailorMeadowWorld.cafeColliders
              : this.insideRestaurant
                ? this.sailorMeadowWorld.interiorColliders
                : null;
            if (activeCols) {
              resolveHorizontalCollisions(
                this.playerPos,
                this.playerVel,
                activeCols,
                0.34,
                1.5,
                0.44,
              );
            }
          }
        }
      }
      this.sitBench = null;
    }
    this.isSitting = false;
    this.diningAnimStage = 'none';
    this.diningAnimTimer = 0;
    this.pendingBookMenuTimer = 0;
    this.deliveredDishId = null;
    this.mealEatTimer = 0;
    if (this.activeMenu === 'cafe' || this.activeMenu === 'restaurant') {
      this.activeMenu = null;
    }
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
  }

  private syncHeldPropVisuals(isSwimming = false): void {
    const umbrellaOut = this.playerRainState !== 'dry' && this.playerRainState !== 'surprised';
    const showMenuBook =
      !isSwimming &&
      (this.diningAnimStage === 'picking_book' || this.diningAnimStage === 'reading_menu');
    const showDiningFork = !isSwimming && !showMenuBook && this.mealEatTimer > 0;
    const showDrink = !isSwimming && !showMenuBook && !showDiningFork ? this.activeDrink : null;
    const showFruit =
      !isSwimming && !showMenuBook && !showDiningFork && !showDrink ? this.activeFruit : null;
    const showSword =
      !isSwimming && !showMenuBook && !showDiningFork && !showDrink && !showFruit
        ? this.equippedSwordId ??
          (this.specialIdleBatDrawn
            ? 'baseball_bat'
            : this.equippedOutfitId === 'special_crimson_mechanic'
              ? 'pipe_wrench'
              : null)
        : null;
    const showCamera =
      !isSwimming &&
      !showMenuBook &&
      !showDiningFork &&
      !showDrink &&
      !showFruit &&
      !showSword &&
      this.equippedInventoryItem === 'camera' &&
      !(this.cameraSelfieMode && this.activePoseId !== 'none');

    if (this.valatine.menuBookProp) this.valatine.menuBookProp.visible = showMenuBook;
    if (this.valatine.diningForkProp) this.valatine.diningForkProp.visible = showDiningFork;
    if (this.valatine.coffeeCup) this.valatine.coffeeCup.visible = showDrink === 'kahve';
    if (this.valatine.lemonadeGlass) this.valatine.lemonadeGlass.visible = showDrink === 'limonata';
    if (this.valatine.teaGlass) this.valatine.teaGlass.visible = showDrink === 'cay';
    if (this.valatine.heldFruit) this.valatine.heldFruit.visible = Boolean(showFruit);
    if (this.valatine.swordGroup) this.valatine.swordGroup.visible = Boolean(showSword);
    if (this.valatine.axeGroup) this.valatine.axeGroup.visible = showSword === 'wood_axe';
    if (this.valatine.spearGroup) this.valatine.spearGroup.visible = showSword === 'hunting_spear';
    if (this.valatine.sawGroup) this.valatine.sawGroup.visible = showSword === 'hand_saw';
    if (this.valatine.batGroup) this.valatine.batGroup.visible = showSword === 'baseball_bat';
    if (this.valatine.wrenchGroup) this.valatine.wrenchGroup.visible = showSword === 'pipe_wrench';
    if (this.valatine.cameraProp) this.valatine.cameraProp.visible = Boolean(showCamera);
    if (this.valatine.lanternProp) {
      const showLantern =
        !isSwimming &&
        this.hasForestLantern &&
        this.phase === 'whispering_forest' &&
        !this.forestCaptureState?.active &&
        !this.deathPrompt;
      this.valatine.lanternProp.visible = showLantern;
      this.valatine.lanternProp.position.set(
        umbrellaOut ? -0.075 : 0,
        umbrellaOut ? -0.095 : -0.205,
        0.048,
      );
      if (this.valatine.lanternLight && !showLantern) {
        this.valatine.lanternLight.intensity = 0;
      }
    }
    if (
      this.valatine.wardrobe &&
      (this.equippedOutfitId === 'special_thatskyturki' || this.equippedOutfitId === 'special_crimson_mechanic')
    ) {
      this.syncWardrobeAppearance();
    }
  }

  public toggleInventoryItem(item: InventoryItemId): void {
    this.audio.unlock();
    if (
      this.phase !== 'island' &&
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest'
    ) {
      return;
    }
    if (this.equippedInventoryItem === item) {
      this.closeCameraMode();
      return;
    }
    if (item === 'camera') {
      this.activeDrink = null;
      this.sipTimer = 0;
      this.activeFruit = null;
      this.fruitEatTimer = 0;
      this.mealEatTimer = 0;
      this.equippedSwordId = null;
      this.swordFlourishTimer = 0;
      this.equippedInventoryItem = 'camera';
      this.cameraModeActive = true;
      this.cameraSelfieMode = false;
      this.cameraDroneMode = false;
      this.cameraZoomLevel = 1.0;
      this.activePoseId = 'none';
      this.camPitchTarget = 0.0;
      this.activeMenu = null;
      this.syncHeldPropVisuals();
      this.audio.playMemoryChime();
      this.emitSnapshot(true);
    }
  }

  public closeCameraMode(): void {
    this.equippedInventoryItem = null;
    this.cameraModeActive = false;
    this.cameraSelfieMode = false;
    this.cameraDroneMode = false;
    this.cameraZoomLevel = 1.0;
    this.activePoseId = 'none';
    this.camPitchTarget = THREE.MathUtils.clamp(this.camPitchTarget, 0.06, 1.05);
    if (this.valatine) {
      this.valatine.root.visible = this.phase !== 'title' && this.phase !== 'ship_voyage';
    }
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
  }

  public toggleCameraSelfie(): void {
    if (!this.cameraModeActive) return;
    this.audio.unlock();
    this.cameraDroneMode = false;
    this.cameraSelfieMode = !this.cameraSelfieMode;
    const rawTarget = this.cameraSelfieMode
      ? Math.atan2(-Math.cos(this.facingAngle), -Math.sin(this.facingAngle))
      : Math.atan2(Math.cos(this.facingAngle), Math.sin(this.facingAngle));
    let diff = rawTarget - this.camYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.camYawTarget = this.camYaw + diff;
    this.camPitchTarget = this.cameraSelfieMode ? 0.08 : 0.0;
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
  }

  public toggleCameraDrone(): void {
    if (!this.cameraModeActive) return;
    this.audio.unlock();
    this.cameraDroneMode = !this.cameraDroneMode;
    if (this.cameraDroneMode) {
      this.cameraSelfieMode = false;
      const groundFn =
        this.phase === 'island'
          ? (this.islandWorld?.groundHeightAt ?? (() => 0))
          : this.phase === 'sailor_meadow' && this.sailorMeadowWorld
            ? this.insideRestaurant
              ? this.sailorMeadowWorld.interiorGroundHeightAt
              : this.insideCafe
                ? (x: number, z: number) => this.sailorMeadowWorld!.cafeGroundHeightAt(x, z, this.playerPos.y)
                : this.insideMikeHouse
                  ? (x: number, z: number) => this.sailorMeadowWorld!.mikeHouseGroundHeightAt(x, z, this.playerPos.y)
                  : this.sailorMeadowWorld.groundHeightAt
            : this.phase === 'whispering_forest' && this.whisperingForestWorld
              ? this.whisperingForestWorld.groundHeightAt
              : (this.openWorld?.groundHeightAt ?? (() => 0));
      const dx = -Math.cos(this.camYaw) * 2.4;
      const dz = -Math.sin(this.camYaw) * 2.4;
      const tx = this.playerPos.x + dx;
      const tz = this.playerPos.z + dz;
      const ty = Math.max(groundFn(tx, tz) + 1.4, this.playerPos.y + 3.2);
      this.dronePos.set(tx, ty, tz);
      this.camPitchTarget = THREE.MathUtils.clamp(this.camPitchTarget, -0.4, 0.55);
    } else {
      this.camPitchTarget = 0.0;
    }
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
  }

  public stepCameraZoom(delta: number): void {
    if (!this.cameraModeActive) return;
    this.cameraZoomLevel = THREE.MathUtils.clamp(
      Number((this.cameraZoomLevel + delta).toFixed(2)),
      0.65,
      2.8,
    );
    this.emitSnapshot(true);
  }

  public setCameraPose(poseId: CameraPoseId): void {
    if (!this.cameraModeActive) return;
    this.audio.unlock();
    this.activePoseId = poseId;
    this.syncHeldPropVisuals();
    this.emitSnapshot(true);
  }

  public async capturePhotoBlob(): Promise<Blob | null> {
    if (!this.renderer || this.contextLost) return null;
    this.audio.unlock();
    this.audio.playShutterClick();
    this.renderActiveFrame();
    return new Promise((resolve) => {
      try {
        this.renderer.domElement.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  }

  public startVideoRecording(): boolean {
    if (!this.renderer || this.contextLost || this.isRecordingVideo) return false;
    if (typeof MediaRecorder === 'undefined') return false;
    this.audio.unlock();
    const srcCanvas = this.renderer.domElement;
    const maxW = 1280;
    const aspect = srcCanvas.width > 0 && srcCanvas.height > 0 ? srcCanvas.width / srcCanvas.height : 16 / 9;
    const rw = Math.min(maxW, Math.max(480, srcCanvas.width || 1280));
    const rh = Math.max(270, Math.round(rw / aspect));
    if (!this.recordCanvas) {
      this.recordCanvas = document.createElement('canvas');
      this.recordCtx = this.recordCanvas.getContext('2d');
    }
    this.recordCanvas.width = rw;
    this.recordCanvas.height = rh;
    if (!this.recordCtx) return false;
    this.renderActiveFrame();
    this.recordCtx.drawImage(srcCanvas, 0, 0, rw, rh);

    const streamFn = (this.recordCanvas as HTMLCanvasElement & {
      captureStream?: (fps?: number) => MediaStream;
    }).captureStream;
    if (typeof streamFn !== 'function') return false;
    const stream = streamFn.call(this.recordCanvas, 30);

    const mimeCandidates = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    let chosenMime = '';
    for (let i = 0; i < mimeCandidates.length; i++) {
      if (MediaRecorder.isTypeSupported(mimeCandidates[i])) {
        chosenMime = mimeCandidates[i];
        break;
      }
    }

    try {
      this.recordChunks = [];
      this.mediaRecorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(stream);
      this.recordMimeType = this.mediaRecorder.mimeType || chosenMime || 'video/webm';
      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordChunks.push(ev.data);
        }
      };
      this.mediaRecorder.start(250);
      this.isRecordingVideo = true;
      return true;
    } catch {
      this.mediaRecorder = null;
      this.isRecordingVideo = false;
      this.recordChunks = [];
      return false;
    }
  }

  public async stopVideoRecording(): Promise<Blob | null> {
    const rec = this.mediaRecorder;
    if (!rec || !this.isRecordingVideo) return null;
    this.isRecordingVideo = false;
    return new Promise((resolve) => {
      const finalize = () => {
        const chunks = this.recordChunks;
        const mime = this.recordMimeType;
        this.recordChunks = [];
        this.mediaRecorder = null;
        try {
          rec.stream.getTracks().forEach((tr) => tr.stop());
        } catch {
          // ignore
        }
        resolve(chunks.length > 0 ? new Blob(chunks, { type: mime }) : null);
      };
      if (rec.state === 'inactive') {
        finalize();
        return;
      }
      rec.onstop = finalize;
      rec.onerror = finalize;
      try {
        rec.stop();
      } catch {
        finalize();
      }
    });
  }

  private clearDrink(): void {
    this.activeDrink = null;
    this.sipTimer = 0;
    this.syncHeldPropVisuals();
  }

  private clearFruit(): void {
    this.activeFruit = null;
    this.fruitEatTimer = 0;
    this.syncHeldPropVisuals();
  }

  private replenishHunger(amount: number): void {
    this.hunger = Math.min(100, this.hunger + amount);
    this.vitalsFeedbackTimer = 5.0;
  }

  private replenishThirst(amount: number): void {
    this.thirst = Math.min(100, this.thirst + amount);
    this.vitalsFeedbackTimer = 5.0;
  }

  private syncWardrobeAppearance(): void {
    if (!this.valatine) return;
    if (this.valatine.wardrobe) {
      this.valatine.wardrobe.update(
        {
          outfitId: this.equippedOutfitId,
          hatId: this.equippedHatId,
          bagId: this.equippedBagId,
          raincoatId: this.equippedRaincoatId,
          sockId: this.equippedSockId,
          shoeId: this.equippedShoeId,
        },
        this.wardrobeColors,
        this.wetness,
        this.equippedSwordId === 'baseball_bat' || this.specialIdleBatDrawn,
        this.mechanicJacketOnBack,
      );
      return;
    }
    const outfit = OUTFIT_CATALOG.find((o) => o.id === this.equippedOutfitId) ?? OUTFIT_CATALOG[0];
    this.valatine.tunicMat.color.setHex(outfit.tunicHex);
    this.valatine.cloakMat.color.setHex(outfit.cloakHex);
    this.valatine.bootMat.color.setHex(outfit.bootHex);
    this.applyWetness(this.wetness);
  }

  public triggerInteract(): void {
    const t = getLocale(this.language);
    this.audio.unlock();
    if (
      this.phase !== 'island' &&
      this.phase !== 'open_world' &&
      this.phase !== 'sailor_meadow' &&
      this.phase !== 'whispering_forest'
    ) {
      return;
    }
    if (this.phase === 'open_world' && this.isMiyaCutsceneActive()) return;
    if (this.isMeadowCutsceneActive()) return;

    if (this.isSitting) {
      if (this.sitBench?.isCafeSeat) {
        this.activeMenu = this.activeMenu === 'cafe' ? null : 'cafe';
        this.emitSnapshot(true);
      } else if (this.isAtRestaurantTableSeat() && !this.restaurantOrderBusy) {
        if (this.activeMenu === 'restaurant') {
          this.closeMenu();
        } else {
          this.openRestaurantMenu();
        }
      } else {
        this.standUp(true);
      }
      return;
    }

    if (this.phase === 'open_world' && this.executeMikeQuestInteract()) {
      return;
    }

    if (
      !this.activeInteractable &&
      this.phase === 'open_world' &&
      this.miyaStage === 'walk_to_cafe' &&
      this.miyaCafeWaitingReady &&
      this.openWorld?.beachGirl
    ) {
      const bg = this.openWorld.beachGirl;
      if (Math.hypot(this.playerPos.x - bg.x, this.playerPos.z - bg.z) < 3.0) {
        this.orderDrink('limonata');
        return;
      }
    }

    if (!this.activeInteractable) return;
    const item = this.activeInteractable;

    if (item.prompt.kind === 'door') {
      if (this.phase === 'island') {
        this.audio.playPortalTransition();
        this.setupPhase('portal_transition');
        return;
      }
      if (
        this.phase === 'whispering_forest' &&
        (item.id === 'wf_treehouse_door_1' || item.id === 'wf_treehouse_door_2') &&
        this.whisperingForestWorld
      ) {
        this.whisperingForestWorld.toggleTreehouseDoor(item.id);
        this.audio.playStep();
        this.emitSnapshot(true);
        return;
      }
      this.audio.playMemoryChime();
      this.showStoryBeat(item.storyTitle, item.storyText, item.storyTitle, 4.6);
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'npc' && item.npcAgent) {
      const line = startNpcConversation(
        item.npcAgent,
        this.playerPos.x,
        this.playerPos.z,
        this.language,
      );
      const roleLabel =
        item.npcAgent.vendorKind === 'cafe'
          ? t.roles.barista
          : item.npcAgent.vendorKind === 'shop'
            ? t.roles.tailor
            : t.roles.villager;
      const sideDone = this.advanceSideQuestProgress('npc_talk', 1, item.npcAgent.id);
      if (!sideDone) {
        this.audio.playMemoryChime();
        this.showStoryBeat(item.npcAgent.name, line, roleLabel, 5.5);
      }
      if (item.npcAgent.vendorKind === 'cafe') {
        this.activeMenu = 'cafe';
      } else if (item.npcAgent.vendorKind === 'shop') {
        this.activeMenu = 'shop';
        this.enterDressingMode();
      }
      this.handleMikeQuestNpcTalk(item.npcAgent.id);
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'cafe_counter') {
      this.audio.playMemoryChime();
      this.activeMenu = 'cafe';
      this.showStoryBeat(t.menus.cafeTitle, t.prompts.cafeStoryText, t.roles.barista, 4.5);
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'shop_rack') {
      this.audio.playMemoryChime();
      this.activeMenu = 'shop';
      this.enterDressingMode();
      const isInterior = item.id.startsWith('shop_interior_');
      const isTreehouseWardrobe = item.id === 'wf_treehouse_wardrobe';
      this.showStoryBeat(
        isTreehouseWardrobe ? item.storyTitle : t.menus.shopTitle,
        isTreehouseWardrobe
          ? item.storyText
          : isInterior
            ? t.prompts.shopStoryText
            : t.prompts.shopRackText,
        isTreehouseWardrobe ? t.story.valatine : t.roles.tailor,
        4.5,
      );
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'bench' && item.benchSpot) {
      const bench = item.benchSpot;
      if (bench.occupiedBy && bench.occupiedBy !== 'player') {
        if (!bench.isWideBench) {
          this.showStoryBeat(t.story.busySeatTitle, t.story.busySeatText, t.story.valatine, 3.0);
          return;
        }
        const occupantId = bench.occupiedBy;
        const openOccupant = this.openWorld?.townActivity.npcs.find((n) => n.id === occupantId);
        const meadowOccupantName = this.sailorMeadowWorld?.getBenchOccupantName?.(occupantId) ?? null;
        const occupantName = openOccupant?.name ?? meadowOccupantName ?? t.roles.villager;

        if (openOccupant && this.openWorld && bench.permissionGrantedBy !== occupantId) {
          grantBenchPermission(this.openWorld.townActivity, occupantId);
          this.audio.playMemoryChime();
          this.showStoryBeat(
            occupantName,
            t.story.benchPermGranted(occupantName),
            t.roles.villager,
            4.2,
          );
          this.emitSnapshot(true);
          return;
        }

        // Permission already granted (or friendly sidewalk neighbor): sit right beside them!
        bench.companionOccupiedBy = 'player';
        this.sitBench = bench;
        this.isSitting = true;
        this.playerVel.set(0, 0, 0);
        this.grounded = true;
        const seatXZ = getBenchSeatXZ(bench, 'player');
        this.playerPos.set(seatXZ.x, bench.y - 0.24, seatXZ.z);
        this.facingAngle = bench.yaw;
        this.audio.playStep();
        this.showStoryBeat(
          occupantName,
          t.story.benchSitBeside(occupantName),
          t.story.valatine,
          3.8,
        );
        this.emitSnapshot(true);
        return;
      }

      bench.occupiedBy = 'player';
      bench.companionOccupiedBy = null;
      this.sitBench = bench;
      this.isSitting = true;
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      const seatXZ = getBenchSeatXZ(bench, 'center');
      this.playerPos.set(seatXZ.x, bench.y - 0.24, seatXZ.z);
      this.facingAngle = bench.yaw;
      this.audio.playStep();
      if (bench.isCafeSeat) {
        this.activeMenu = 'cafe';
        this.showStoryBeat(
          t.menus.cafeTitle,
          this.phase === 'sailor_meadow' ? t.prompts.cafeCoffeeTeaDesc : t.story.seatedCafeText,
          t.story.valatine,
          4.2,
        );
      } else if (
        (this.insideRestaurant || bench.id.startsWith('rest_ext_chair_')) &&
        this.phase === 'sailor_meadow' &&
        this.sailorMeadowWorld
      ) {
        this.sailorMeadowWorld.setTableMenuBookVisible(bench.id, false);
        this.diningAnimStage = 'picking_book';
        this.diningAnimTimer = 0;
        this.pendingBookMenuTimer = 0.92;
        this.syncHeldPropVisuals();
      } else if (item.id.startsWith('concert_seat_')) {
        this.showStoryBeat(t.prompts.concertTitle, t.prompts.concertText, t.story.valatine, 3.5);
      } else {
        this.showStoryBeat(t.prompts.benchTitle, t.prompts.benchText, t.story.valatine, 3.5);
      }
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'mailbox') {
      const residentName = item.id.replace('mailbox_', '');
      this.audio.playMemoryChime();
      this.showStoryBeat(
        t.prompts.mailboxTitle(residentName),
        t.prompts.mailboxText(residentName),
        t.prompts.mailboxSub,
        5.0,
      );
      this.emitSnapshot(true);
      return;
    }

    if (
      this.phase === 'sailor_meadow' &&
      this.meadowStoryStage === 'ask_greengrocer' &&
      (item.id === 'meadow_npc_bakkal' || item.id === 'meadow_shop_market')
    ) {
      this.startMeadowCutscene('manav_cutscene');
      return;
    }
    if (
      this.phase === 'sailor_meadow' &&
      this.meadowStoryStage === 'go_to_mike_house' &&
      item.id === 'meadow_npc_usta_cinar'
    ) {
      this.startMeadowCutscene('mike_cutscene');
      return;
    }

    if (item.prompt.kind === 'house_repair' && this.phase === 'sailor_meadow') {
      this.handleHouseRepairInteract();
      return;
    }

    if (item.prompt.kind === 'well_drink' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.sailorMeadowWorld.triggerWellBucketDraw();
      this.wellSipAnimTimer = 2.6;
      const wp = this.sailorMeadowWorld.waterWellPos;
      this.facingAngle = Math.atan2(wp.x - this.playerPos.x, wp.z - this.playerPos.z);
      this.thirst = 100;
      this.vitalsFeedbackTimer = 5.2;
      this.audio.playMemoryChime();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'mike_house_enter' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.standUp(false);
      this.activeMenu = null;
      this.insideRestaurant = false;
      this.insideCafe = false;
      this.sailorMeadowWorld.setRestaurantInteriorOpen(false);
      this.sailorMeadowWorld.setCafeInteriorOpen(false);
      this.insideMikeHouse = true;
      this.sailorMeadowWorld.setMikeHouseInteriorOpen(true);
      const sp = this.sailorMeadowWorld.mikeHouseSpawn;
      this.playerPos.set(sp.x, sp.y, sp.z);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = sp.yaw;
      this.grounded = true;
      this.camYaw = -Math.PI * 0.5;
      this.camYawTarget = -Math.PI * 0.5;
      this.camPitch = 0.24;
      this.camPitchTarget = 0.24;
      this.screenFade = 0.85;
      this.activeInteractable = null;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.camera.position.set(sp.x, sp.y + 1.65, sp.z + 1.15);
      _camLookCurrent.set(sp.x - 1.2, sp.y + 1.25, sp.z - 2.6);
      this.camera.lookAt(_camLookCurrent);
      this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
      this.audio.playStep();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'mike_house_exit' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.standUp(false);
      this.activeMenu = null;
      this.insideMikeHouse = false;
      this.sailorMeadowWorld.setMikeHouseInteriorOpen(false);
      const ret = this.sailorMeadowWorld.mikeHouseExitReturn;
      this.playerPos.set(ret.x, ret.y, ret.z);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = ret.yaw;
      this.grounded = true;
      this.camYaw = Math.PI * 0.5;
      this.camYawTarget = Math.PI * 0.5;
      this.camPitch = 0.26;
      this.camPitchTarget = 0.26;
      this.screenFade = 0.85;
      this.activeInteractable = null;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.camera.position.set(ret.x, ret.y + 2.1, ret.z + 3.4);
      _camLookCurrent.set(ret.x, ret.y + 1.35, ret.z - 1.8);
      this.camera.lookAt(_camLookCurrent);
      this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
      this.audio.playStep();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'mike_house_eat' && this.phase === 'sailor_meadow') {
      if (this.ownedFruits.length > 0) {
        const fruitId = this.ownedFruits[0];
        this.activeFruit = fruitId;
        this.fruitEatTimer = 2.8;
        this.ownedFruits = this.ownedFruits.slice(1);
        this.hunger = 100;
        this.vitalsFeedbackTimer = 5.2;
        this.syncHeldPropVisuals(false);
        this.audio.playMemoryChime();
        this.emitSnapshot(true);
      } else {
        this.showStoryBeat('', 'Manavdan meyve alıp burada yiyebilirsin.', this.playerName, 3.6);
      }
      return;
    }

    if (
      (item.prompt.kind === 'mike_house_sleep' && this.phase === 'sailor_meadow') ||
      item.prompt.kind === 'tent_sleep'
    ) {
      this.beginSleep();
      return;
    }

    if (item.prompt.kind === 'npc' && !item.npcAgent && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      const residentPool = this.insideRestaurant
        ? this.sailorMeadowWorld.interiorResidents
        : this.insideCafe
          ? this.sailorMeadowWorld.cafeResidents
          : this.sailorMeadowWorld.residents;
      const resident = residentPool.find((r) => r.id === item.id);
      if (resident) {
        const line = resident.lines[resident.lineCursor % resident.lines.length];
        resident.lineCursor += 1;
        resident.waitTimer = 3.2;
        resident.yaw = Math.atan2(this.playerPos.x - resident.x, this.playerPos.z - resident.z);
        if (resident.vendorMenu) {
          this.activeMenu = resident.vendorMenu;
          if (resident.vendorMenu === 'shop') {
            this.enterDressingMode();
          }
        }
        const sideDone = this.advanceSideQuestProgress('npc_talk', 1, resident.id);
        if (!sideDone) {
          this.audio.playMemoryChime();
          if (resident.id === 'meadow_npc_usta_cinar') {
            this.showStoryBeat('', line, resident.name, 5.2);
          } else {
            this.showStoryBeat(resident.name, line, resident.role, 5.2);
          }
        }
      } else if (
        item.id === 'meadow_npc_usta_cinar_house' ||
        item.id === 'meadow_npc_usta_cinar_cafe' ||
        item.id === 'meadow_npc_usta_cinar_rest'
      ) {
        this.sailorMeadowWorld.oldMikeActor.waitTimer = 3.2;
        this.audio.playMemoryChime();
        this.showStoryBeat('', item.storyText, 'Yaşlı Mile', 5.2);
      } else {
        this.audio.playMemoryChime();
        this.showStoryBeat(item.storyTitle, item.storyText, t.story.mikeRole, 5.2);
      }
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'npc' && !item.npcAgent && this.phase === 'whispering_forest') {
      this.audio.playMemoryChime();
      if (item.id === 'mike_forest_injured') {
        this.showStoryBeat('', t.story.forestInjuredOldBee, t.story.mikeName, 10.5);
      } else if (item.id === 'wf_forest_boy_talk') {
        if (!this.ottoCompleted && this.ottoStoryStage === 'none') {
          this.standUp(false);
          this.activeMenu = null;
          this.cameraModeActive = false;
          this.ottoStoryStage = 'ask_who';
          this.ottoStoryTimer = 0;
          this.ottoHealedSwitched = false;
          this.showStoryBeat('Otto', 'Sen kimsin?!', 'Otto', 3.0);
        } else {
          this.showStoryBeat(
            'Otto',
            "Mile artık iyileşti! Fısıldayan Orman'da dikkatli ol, gerekirse ağaç eve sığınabilirsin.",
            'Otto',
            5.5,
          );
        }
      } else {
        this.showStoryBeat(item.storyTitle, item.storyText, item.storyTitle, 5.5);
      }
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'blacksmith') {
      this.audio.playMemoryChime();
      this.activeMenu = 'blacksmith';
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'market') {
      this.audio.playMemoryChime();
      if (this.phase === 'sailor_meadow') {
        this.activeMenu = 'market';
      }
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'restaurant_enter' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.standUp(false);
      this.activeMenu = null;
      this.restaurantOrderBusy = false;
      this.deliveredDishId = null;
      this.mealEatTimer = 0;
      this.insideRestaurant = true;
      this.footstepEffects?.clear();
      this.sailorMeadowWorld.setRestaurantInteriorOpen(true);
      const sp = this.sailorMeadowWorld.interiorSpawn;
      this.playerPos.set(sp.x, sp.y, sp.z);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = sp.yaw;
      this.grounded = true;
      this.camYaw = -Math.PI * 0.5;
      this.camYawTarget = -Math.PI * 0.5;
      this.camPitch = 0.22;
      this.camPitchTarget = 0.22;
      this.screenFade = 0.82;
      this.activeInteractable = null;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.camera.position.set(
        sp.x,
        sp.y + 1.65,
        Math.min(sp.z + 1.85, this.sailorMeadowWorld.interiorOrigin.z + 8.2),
      );
      _camLookCurrent.set(sp.x, sp.y + 1.35, sp.z - 2.5);
      this.camera.lookAt(_camLookCurrent);
      this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
      this.audio.playMemoryChime();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'restaurant_exit' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.standUp(false);
      this.activeMenu = null;
      this.restaurantOrderBusy = false;
      this.diningAnimStage = 'none';
      this.pendingBookMenuTimer = 0;
      this.deliveredDishId = null;
      this.mealEatTimer = 0;
      this.sailorMeadowWorld.clearInteriorOrders();
      this.insideRestaurant = false;
      this.sailorMeadowWorld.setRestaurantInteriorOpen(false);
      const ret = this.sailorMeadowWorld.interiorExitReturn;
      this.playerPos.set(ret.x, ret.y, ret.z);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = ret.yaw;
      this.grounded = true;
      this.camYaw = Math.PI * 0.5;
      this.camYawTarget = Math.PI * 0.5;
      this.camPitch = 0.26;
      this.camPitchTarget = 0.26;
      this.screenFade = 0.82;
      this.activeInteractable = null;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.camera.position.set(ret.x, ret.y + 2.2, ret.z - 3.6);
      _camLookCurrent.set(ret.x, ret.y + 1.35, ret.z + 2.0);
      this.camera.lookAt(_camLookCurrent);
      this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
      this.audio.playStep();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'cafe_enter' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.standUp(false);
      this.activeMenu = null;
      this.cafeOrderBusy = false;
      this.insideRestaurant = false;
      this.sailorMeadowWorld.setRestaurantInteriorOpen(false);
      this.insideCafe = true;
      this.footstepEffects?.clear();
      this.sailorMeadowWorld.setCafeInteriorOpen(true);
      const sp = this.sailorMeadowWorld.cafeSpawn;
      this.playerPos.set(sp.x, sp.y, sp.z);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = sp.yaw;
      this.grounded = true;
      this.camYaw = -Math.PI * 0.5;
      this.camYawTarget = -Math.PI * 0.5;
      this.camPitch = 0.22;
      this.camPitchTarget = 0.22;
      this.screenFade = 0.82;
      this.activeInteractable = null;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.camera.position.set(
        sp.x,
        sp.y + 1.65,
        Math.min(sp.z + 1.85, this.sailorMeadowWorld.cafeOrigin.z + 8.0),
      );
      _camLookCurrent.set(sp.x, sp.y + 1.35, sp.z - 2.5);
      this.camera.lookAt(_camLookCurrent);
      this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
      this.audio.playMemoryChime();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'cafe_exit' && this.phase === 'sailor_meadow' && this.sailorMeadowWorld) {
      this.standUp(false);
      this.activeMenu = null;
      this.cafeOrderBusy = false;
      this.sailorMeadowWorld.clearCafeOrders();
      this.insideCafe = false;
      this.sailorMeadowWorld.setCafeInteriorOpen(false);
      const ret = this.sailorMeadowWorld.cafeExitReturn;
      this.playerPos.set(ret.x, ret.y, ret.z);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = ret.yaw;
      this.grounded = true;
      this.camYaw = Math.PI * 0.5;
      this.camYawTarget = Math.PI * 0.5;
      this.camPitch = 0.26;
      this.camPitchTarget = 0.26;
      this.screenFade = 0.82;
      this.activeInteractable = null;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.camera.position.set(ret.x, ret.y + 2.2, ret.z + 3.6);
      _camLookCurrent.set(ret.x, ret.y + 1.35, ret.z - 2.0);
      this.camera.lookAt(_camLookCurrent);
      this.updateDayNightAtmosphere(this.clock.getElapsedTime(), 0.016, false);
      this.audio.playStep();
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'locksmith') {
      this.audio.playMemoryChime();
      this.activeMenu = 'locksmith';
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'restaurant') {
      this.audio.playMemoryChime();
      const titleOut =
        item.id === 'rest_int_kitchen_door_notice' ? t.prompts.kitchenDoorLabel : item.storyTitle;
      const textOut =
        item.id === 'rest_int_kitchen_door_notice' ? t.prompts.kitchenStaffOnly : item.storyText;
      this.showStoryBeat(titleOut, textOut, titleOut, 4.6);
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'bench' && !item.benchSpot && this.phase === 'sailor_meadow') {
      const isCafeSeat = item.id.startsWith('meadow_cafe_seat_');
      const seatYaw = isCafeSeat ? Math.PI : 0;
      this.sitBench = {
        id: item.id,
        x: item.x,
        y: item.y + 0.45,
        z: item.z,
        yaw: seatYaw,
        occupiedBy: 'player',
        isCafeSeat,
      };
      this.isSitting = true;
      this.playerVel.set(0, 0, 0);
      this.grounded = true;
      this.playerPos.set(item.x, item.y + 0.21, item.z);
      this.facingAngle = seatYaw;
      this.audio.playStep();
      if (isCafeSeat) {
        this.activeMenu = 'cafe';
      }
      this.showStoryBeat(item.storyTitle, item.storyText, t.story.valatine, 4.0);
      this.emitSnapshot(true);
      return;
    }

    if (item.prompt.kind === 'seashell' && !item.consumed) {
      this.collectSeashell(item);
    }
  }

  public dismissStoryBeat(): void {
    if (!this.activeStoryBeat) return;
    this.activeStoryBeat = null;
    this.storyBeatTimer = 0;
    this.emitSnapshot(true);
  }

  private showStoryBeat(title: string, text: string, speaker?: string, duration = 10): void {
    this.activeStoryBeat = {
      id: `${Date.now()}`,
      speaker,
      title,
      text,
      duration,
    };
    this.storyBeatTimer = duration;
    this.emitSnapshot(true);
  }

  private setupPhase(next: GamePhase): void {
    const prevPhase = this.phase;
    this.phase = next;
    if (prevPhase !== next) {
      this.sideQuestProgress = 0;
      this.sideQuestNpcIds.clear();
    }
    if (next === 'title') {
      this.hunger = 100;
      this.thirst = 100;
      this.vitalsFeedbackTimer = 0;
      this.vitalsSyncAccum = 0;
    }
    this.minimapUnlocked = next === 'sailor_meadow' || next === 'whispering_forest';
    this.insideRestaurant = false;
    this.insideCafe = false;
    this.insideMikeHouse = false;
    this.restaurantOrderBusy = false;
    this.cafeOrderBusy = false;
    this.diningAnimStage = 'none';
    this.pendingBookMenuTimer = 0;
    this.sailorMeadowWorld?.clearInteriorOrders();
    this.sailorMeadowWorld?.setRestaurantInteriorOpen(false);
    this.sailorMeadowWorld?.clearCafeOrders();
    this.sailorMeadowWorld?.setCafeInteriorOpen(false);
    this.sailorMeadowWorld?.setMikeHouseInteriorOpen(false);
    this.sailorMeadowWorld?.setOldMikeCutsceneControlled(false);
    this.sailorMeadowWorld?.setRepairMarkerPos(null);
    this.audio.setPhaseMood(next);

    this.ensureWorldForPhase(next);
    if (this.skyPrologue) {
      this.skyPrologue.group.visible = next === 'title' || next === 'intro';
    }
    if (this.islandWorld) {
      this.islandWorld.group.visible =
        next === 'island_wake' ||
        next === 'island' ||
        next === 'door_discovery' ||
        next === 'portal_transition';
    }
    if (this.openWorld) {
      this.openWorld.group.visible =
        next === 'hilltop_arrival' || next === 'open_world' || next === 'ending';
    }
    if (this.sailorMeadowWorld) {
      this.sailorMeadowWorld.group.visible =
        next === 'meadow_arrival' || next === 'sailor_meadow' || next === 'airship_repair_cutscene';
    }
    if (this.whisperingForestWorld) {
      this.whisperingForestWorld.group.visible =
        next === 'forest_arrival' || next === 'whispering_forest';
    }

    this.flyingBoat.root.visible = next === 'intro' || next === 'ending';
    this.valatine.root.visible =
      next !== 'title' && next !== 'ship_voyage' && next !== 'airship_loading';
    this.kael.root.visible = next === 'intro' || next === 'ending';
    this.contactShadow.visible =
      next === 'island_wake' ||
      next === 'island' ||
      next === 'door_discovery' ||
      next === 'hilltop_arrival' ||
      next === 'open_world' ||
      next === 'meadow_arrival' ||
      next === 'sailor_meadow' ||
      next === 'airship_repair_cutscene' ||
      next === 'forest_arrival' ||
      next === 'whispering_forest' ||
      next === 'ending';
    if (this.waterRippleRing) {
      this.waterRippleRing.visible = false;
    }
    this.footstepEffects?.clear();
    this.applyWetness(0);
    if (
      next !== 'open_world' &&
      next !== 'sailor_meadow' &&
      next !== 'island' &&
      next !== 'whispering_forest'
    ) {
      this.rainMix = 0;
      this.stormCloudMix = 0;
      this.rainAccumTime = 0;
      this.rainStoppedElapsed = 16.0;
      this.dripMix = 0;
      this.puddleLevel = 0;
      this.weatherIsRaining = false;
      this.weatherTimer = 110.0;
      this.rainGrassWet = false;
      this.rainSandWet = false;
      this.rainWetAccum = 0;
      this.rainDryRevertTimer = 0;
      this.playerRainState = 'dry';
      this.playerRainStateTimer = 0;
      this.islandWorld?.setRainSurfaceWetness(false, false);
      this.openWorld?.setRainSurfaceWetness(false, false);
      this.sailorMeadowWorld?.setRainSurfaceWetness(false, false);
      this.whisperingForestWorld?.setRainSurfaceWetness(false, false);
      this.rainParticles?.setActive(false);
      this.audio.setRainIntensity(0);
    } else {
      this.rainParticles?.setActive(!this.isRainDisabled());
    }

    this.forestCaptureState = null;
    this.deathPrompt = null;
    this.blackScreenImage = null;
    this.forestDiscoveryAlert = null;
    this.forestDiscoveryTimer = 0;
    this.ottoStoryStage = 'none';
    this.ottoStoryTimer = 0;
    this.ottoHealedSwitched = false;
    this.hasForestLantern = next === 'whispering_forest';

    this.exitDressingMode(false);
    this.standUp(false);
    this.equippedInventoryItem = null;
    this.cameraModeActive = false;
    this.cameraSelfieMode = false;
    this.cameraDroneMode = false;
    this.cameraZoomLevel = 1.0;
    this.activePoseId = 'none';
    this.syncHeldPropVisuals(false);
    this.activeMenu = null;
    this.activeInteractable = null;
    this.screenFade = next === 'island_wake' ? 1 : 0;

    if (next === 'title' || next === 'intro') {
      this.introTimer = 0;
      this.introBeatStage = 0;
      this.thunderTriggered = false;
      this.slipTriggered = false;
      const startBoatX = next === 'title' ? -24 : -18.5;
      this.flyingBoat.root.position.set(startBoatX, 0, 0);
      this.flyingBoat.root.rotation.set(0, 0, 0);

      this.resetCharacterPose(this.valatine);
      this.resetCharacterPose(this.kael);

      // Stand Valatine & Kael together at the bow holding inner hands
      this.valatine.root.position.set(startBoatX + 2.35, 0.84, 0.26);
      this.valatine.root.rotation.set(0, Math.PI / 2, 0);
      this.kael.root.position.set(startBoatX + 2.35, 0.84, -0.26);
      this.kael.root.rotation.set(0, Math.PI / 2, 0);

      // Valatine's right arm (inner, +X -> -Z) & Kael's left arm (inner, -X -> +Z)
      this.valatine.rightArmPivot.rotation.set(-0.22, 0, 0.36);
      this.valatine.rightForearmPivot.rotation.set(-0.32, 0, 0);
      this.kael.leftArmPivot.rotation.set(-0.22, 0, -0.36);
      this.kael.leftForearmPivot.rotation.set(-0.32, 0, 0);

      this.fog.density = 0.011;
      this.activeStoryBeat = null;
      if (next !== 'intro') {
        this.camera.position.set(0.4, 3.8, 11.8);
        _camLookCurrent.set(0.6, 9.8, -10.0);
        this.camera.lookAt(_camLookCurrent);
      }
    } else if (next === 'island_wake') {
      this.wakeTimer = 0;
      this.wakeBeatStage = 0;
      this.resetCharacterPose(this.valatine);
      this.animRunPhase = 0;
      this.animLandingSquash = 0;
      this.animTurnBank = 0;
      this.playerPos.set(-10.5, (this.islandWorld?.groundHeightAt(-10.5, 0) ?? 0.5) + 0.1, 0);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.PI / 2;
      this.grounded = true;
      this.fog.density = 0.0085;

      // Blend sky immediately to warm island shore
      _skyBgCurrent.copy(_skyBgIsland);
      this.scene.background = _skyBgCurrent;
      this.fog.color.copy(_skyBgCurrent);
      this.skyUniforms.uTopColor.value.copy(_zenithIsland);
      this.skyUniforms.uHorizonColor.value.copy(_horizonIsland);
      this.skyUniforms.uBottomColor.value.copy(_zenithIsland);
      this.skyUniforms.uSunColor.value.copy(_sunOpen);
      this.skyUniforms.uSunGlow.value = 0.78;

      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.valatine.pelvisGroup.position.set(0, 0.17, 0);
      this.valatine.pelvisGroup.rotation.set(-Math.PI * 0.47, 0, 0);
      this.valatine.bodyGroup.rotation.set(0, 0, 0);
      this.valatine.leftLegPivot.rotation.set(0.06, 0, -0.05);
      this.valatine.rightLegPivot.rotation.set(0.04, 0, 0.06);
      this.valatine.leftKneePivot.rotation.set(0.12, 0, 0);
      this.valatine.rightKneePivot.rotation.set(0.18, 0, 0);
      this.valatine.leftAnklePivot.rotation.set(0.12, 0, 0);
      this.valatine.rightAnklePivot.rotation.set(0.12, 0, 0);
      this.valatine.leftArmPivot.rotation.set(0.15, 0, -0.58);
      this.valatine.rightArmPivot.rotation.set(0.15, 0, 0.58);
      this.valatine.leftForearmPivot.rotation.set(-0.22, 0, 0);
      this.valatine.rightForearmPivot.rotation.set(-0.22, 0, 0);
      this.setEyelidClose(this.valatine, 1.0);
      this.contactShadow.position.set(this.playerPos.x - 0.3, this.playerPos.y + 0.03, this.playerPos.z);

      // Start camera angled down closely at Valatine's face as she lies on the sandy beach
      this.camera.position.set(this.playerPos.x - 0.35, this.playerPos.y + 1.18, this.playerPos.z + 0.92);
      _camLookCurrent.set(this.playerPos.x - 0.82, this.playerPos.y + 0.24, this.playerPos.z);
      this.camera.lookAt(_camLookCurrent);
      this.activeStoryBeat = null;
    } else if (next === 'island') {
      this.resetCharacterPose(this.valatine);
      this.animRunPhase = 0;
      this.animLandingSquash = 0;
      this.animTurnBank = 0;
      this.playerPos.set(-10.5, (this.islandWorld?.groundHeightAt(-10.5, 0) ?? 0.5) + 0.1, 0);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.PI / 2;
      this.grounded = true;
      this.fog.density = 0.0085;
      this.camYaw = 0;
      this.camYawTarget = 0;
      this.camPitch = 0.28;
      this.camPitchTarget = 0.28;
      this.camDist = this.userCamDist;
      this.camDistTarget = this.userCamDist;
      if (prevPhase !== 'island_wake') {
        this.islandDoorAppeared = false;
        if (this.islandWorld) {
          this.islandWorld.door.root.visible = false;
          this.islandWorld.door.root.scale.setScalar(1);
          this.islandWorld.door.doorLeafGroup.rotation.y = 0;
          this.islandWorld.door.handlePivot.rotation.x = 0;
        }
        this.camera.position.set(this.playerPos.x - 6.9, this.playerPos.y + 3.6, 0);
        _camLookCurrent.set(this.playerPos.x + 1.1, this.playerPos.y + 1.45, 0);
        this.camera.lookAt(_camLookCurrent);
        const tLoc = getLocale(this.language);
        this.showStoryBeat(
          tLoc.story.aloneIslandTitle,
          tLoc.story.aloneIslandText,
          tLoc.story.valatine,
          8,
        );
      }
    } else if (next === 'door_discovery') {
      this.doorTimer = 0;
      this.doorBeatStage = 0;
      this.islandDoorAppeared = true;
      this.doorDiscoverOrigin.copy(this.playerPos);
      this.doorDiscoverYaw = this.facingAngle;
      this.playerVel.set(0, 0, 0);
      this.animRunPhase = 0;
      if (this.islandWorld) {
        this.islandWorld.door.root.visible = true;
        this.islandWorld.door.root.scale.setScalar(0.15);
        this.islandWorld.door.doorLeafGroup.rotation.y = 0;
        this.islandWorld.door.handlePivot.rotation.x = 0;
      }
      this.audio.playPortalTransition();
      this.activeStoryBeat = null;
    } else if (next === 'portal_transition') {
      this.transitionTimer = 0;
      this.activeStoryBeat = null;
    } else if (next === 'hilltop_arrival') {
      this.hilltopTimer = 0;
      this.hilltopBeatStage = 0;
      this.resetCharacterPose(this.valatine);
      this.animRunPhase = 0;
      const openWorld = this.openWorld;
      this.playerPos.set(-1.3, (openWorld?.groundHeightAt(-1.3, 0) ?? 0) + 0.04, 0);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.PI / 2;
      this.grounded = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      if (openWorld) {
        openWorld.arrivalDoor.root.visible = true;
        openWorld.arrivalDoor.root.scale.setScalar(1);
        openWorld.arrivalDoor.doorLeafGroup.rotation.y = 1.65;
        openWorld.arrivalDoor.handlePivot.rotation.x = 0;
      }

      this.fog.density = 0.0042;
      _skyBgCurrent.copy(_skyBgOpen);
      this.scene.background = _skyBgCurrent;
      this.fog.color.copy(_skyBgCurrent);
      this.skyUniforms.uTopColor.value.copy(_zenithOpen);
      this.skyUniforms.uHorizonColor.value.copy(_horizonOpen);
      this.skyUniforms.uBottomColor.value.copy(_zenithOpen);
      this.skyUniforms.uSunColor.value.copy(_sunOpen);
      this.skyUniforms.uSunGlow.value = 0.78;

      this.camera.position.set(-4.3, this.playerPos.y + 1.85, 2.1);
      _camLookCurrent.set(2.2, this.playerPos.y + 1.15, 0);
      this.camera.lookAt(_camLookCurrent);
      this.activeStoryBeat = null;
    } else if (next === 'open_world') {
      this.resetCharacterPose(this.valatine);
      if (this.openWorld) {
        this.openWorld.arrivalDoor.root.visible = false;
      }
      if (prevPhase !== 'ending') {
        this.resetBeachGirl();
      }
      this.playerPos.set(5.0, (this.openWorld?.groundHeightAt(5.0, 0) ?? 0) + 0.08, 0);
      this.safeCheckpoint.copy(this.playerPos);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.PI / 2;
      this.grounded = true;
      this.fog.density = 0.0042;
      this.updateDayNightAtmosphere(0, 0.016, false);
      this.camYaw = 0;
      this.camYawTarget = 0;
      this.camPitch = 0.3;
      this.camPitchTarget = 0.3;
      this.camDist = this.userCamDist;
      this.camDistTarget = this.userCamDist;
      this.camera.position.set(this.playerPos.x - 7.4, this.playerPos.y + 3.9, 0);
      _camLookCurrent.set(this.playerPos.x + 1.1, this.playerPos.y + 1.45, 0);
      this.camera.lookAt(_camLookCurrent);
      const tLoc = getLocale(this.language);
      this.showStoryBeat(
        tLoc.story.townWelcomeTitle,
        tLoc.story.townWelcomeText,
        tLoc.story.valatine,
        9,
      );
    } else if (next === 'ship_voyage') {
      this.voyageTimer = 0;
      const tLoc = getLocale(this.language);
      this.showStoryBeat(tLoc.story.meadowArrivalTitle, tLoc.story.sailToMeadowSub, tLoc.story.mikeName, 3.0);
    } else if (next === 'meadow_arrival') {
      this.meadowArrivalTimer = 0;
      this.meadowArrivalBeat = 0;
      this.resetCharacterPose(this.valatine);
      if (this.sailorMeadowWorld) {
        this.sailorMeadowWorld.captainShip.root.position.set(11.4, -0.34, 35.75);
        this.sailorMeadowWorld.captainShip.root.rotation.y = -Math.PI * 0.5;
        this.sailorMeadowWorld.captainShip.gangplank.visible = true;
        this.sailorMeadowWorld.captainMike.root.visible = true;
        this.sailorMeadowWorld.captainMike.root.position.set(9.8, 1.46, 30.8);
        this.sailorMeadowWorld.captainMike.root.rotation.y = -Math.PI * 0.5;
      }
      this.playerPos.set(0.5, 1.50, 30.8);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.atan2(9.8 - 0.5, 30.8 - 30.8);
      this.grounded = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.fog.density = 0.0032;
      this.camera.position.set(-3.8, 3.2, 34.4);
      _camLookCurrent.set(5.8, 2.2, 31.0);
      this.camera.lookAt(_camLookCurrent);
      this.activeStoryBeat = null;
    } else if (next === 'sailor_meadow') {
      this.resetCharacterPose(this.valatine);
      this.isSitting = false;
      this.sitBench = null;
      if (this.seashells < 3) {
        this.seashells = 3;
      }
      if (this.sailorMeadowWorld) {
        this.sailorMeadowWorld.captainShip.root.position.set(11.4, -0.34, 35.75);
        this.sailorMeadowWorld.captainShip.root.rotation.y = -Math.PI * 0.5;
        this.sailorMeadowWorld.captainShip.gangplank.visible = true;
        this.sailorMeadowWorld.captainMike.root.visible = true;
        this.sailorMeadowWorld.captainMike.root.position.set(9.8, 1.46, 30.8);
        this.sailorMeadowWorld.captainMike.root.rotation.y = -Math.PI * 0.5;
      }
      const startY = Math.max(1.50, this.sailorMeadowWorld?.groundHeightAt(0.0, 25.5) ?? 1.50);
      this.playerPos.set(0.0, startY, 25.5);
      this.safeCheckpoint.copy(this.playerPos);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.PI;
      this.grounded = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);
      this.fog.density = 0.0032;
      this.updateDayNightAtmosphere(0, 0.016, false);
      this.camYaw = -Math.PI * 0.5;
      this.camYawTarget = -Math.PI * 0.5;
      this.camPitch = 0.28;
      this.camPitchTarget = 0.28;
      this.camDist = this.userCamDist;
      this.camDistTarget = this.userCamDist;
      this.camera.position.set(0.0, 4.1, 33.4);
      _camLookCurrent.set(0.0, 2.8, 24.4);
      this.camera.lookAt(_camLookCurrent);
      this.activeStoryBeat = null;
      this.syncHouseRepairVisuals();
      this.sailorMeadowWorld?.resetMountainSilhouetteEvent?.();
    } else if (next === 'airship_repair_cutscene') {
      this.airshipRepairTimer = 0;
      this.airshipRepairBeat = -1;
      this.blackScreenText = null;
      this.activeStoryBeat = null;
      this.screenFade = 0;
      this.resetCharacterPose(this.valatine);
      if (this.sailorMeadowWorld) {
        const w = this.sailorMeadowWorld;
        const hp = w.summitHousePos;
        const bp = w.tarpBoatPos;
        w.setOldMikeCutsceneControlled(true);
        w.setHouseRepairStage(5);
        w.tarpBoatCtrl.setVisible(true);
        w.tarpBoatCtrl.setTarpLift(0);
        w.airshipRig.group.visible = false;
        w.airshipRig.group.position.set(w.airshipHomePos.x, w.airshipHomePos.y, w.airshipHomePos.z);
        w.airshipRig.group.rotation.set(0, w.airshipHomePos.yaw, 0);
        w.airshipRig.setWarningLight(false);

        const vx = hp.x + 1.8;
        const vz = hp.z + 4.4;
        this.playerPos.set(vx, w.groundHeightAt(vx, vz), vz);
        this.facingAngle = Math.atan2(bp.x - vx, bp.z - vz);
        this.valatine.root.position.copy(this.playerPos);
        this.valatine.root.rotation.set(0, this.facingAngle, 0);

        const mx = bp.x - 4.2;
        const mz = bp.z + 2.2;
        w.oldMikeActor.x = mx;
        w.oldMikeActor.z = mz;
        w.oldMikeActor.y = w.groundHeightAt(mx, mz);
        w.oldMikeActor.yaw = Math.atan2(bp.x - mx, bp.z - mz);
        w.oldMikeActor.rig.root.visible = true;
        w.oldMikeActor.rig.root.position.set(mx, w.oldMikeActor.y, mz);
        w.oldMikeActor.rig.root.rotation.set(0, w.oldMikeActor.yaw, 0);

        this.camera.position.set(bp.x - 6.8, bp.y + 3.4, bp.z + 9.2);
        _camLookCurrent.set(bp.x, bp.y + 1.3, bp.z);
        this.camera.lookAt(_camLookCurrent);
      }
      this.fog.density = 0.0032;
      this.updateDayNightAtmosphere(0, 0.016, false);
    } else if (next === 'airship_loading') {
      this.airshipLoadingTimer = 0;
      this.blackScreenText = null;
      this.activeStoryBeat = null;
      this.screenFade = 0;
    } else if (next === 'forest_arrival') {
      this.forestArrivalTimer = 0;
      this.forestArrivalBeat = -1;
      this.blackScreenText = null;
      this.activeStoryBeat = null;
      this.screenFade = 0;
      this.resetCharacterPose(this.valatine);
      if (this.whisperingForestWorld) {
        const fw = this.whisperingForestWorld;
        fw.setCutsceneMode('arrival');
        fw.skyAirship.group.position.set(0, 31.5, 136);
        fw.skyAirship.group.rotation.set(0, Math.PI, 0);
        fw.skyAirship.setWarningLight(false);

        const boyStart = fw.treeStairWaypoints[0] ?? new THREE.Vector3(0, fw.groundHeightAt(0, -96), -96);
        fw.forestBoy.root.position.copy(boyStart);
        fw.forestBoy.root.rotation.set(0, 0, 0);

        const ob = fw.injuredOldBee;
        ob.root.visible = true;
        ob.leftLegPivot.rotation.set(0, 0, 0);
        ob.rightLegPivot.rotation.set(0, 0, 0);
        ob.bodyGroup.rotation.set(0, 0, 0);
        ob.headGroup.rotation.set(0, 0, 0);
        ob.leftArmPivot.rotation.set(0, 0, -0.1);
        ob.rightArmPivot.rotation.set(0, 0, 0.1);
        ob.hammerPivot.visible = false;
        ob.canePivot.visible = false;
        ob.carryPlankGroup.visible = false;
        ob.umbrellaPivot.visible = false;

        fw.skyAirship.group.updateMatrixWorld(true);
        _tmpVec.copy(fw.skyAirship.deckLocalPos.valatine).applyMatrix4(fw.skyAirship.group.matrixWorld);
        this.playerPos.copy(_tmpVec);
        this.valatine.root.visible = true;
        this.valatine.root.position.copy(_tmpVec);
        this.valatine.root.rotation.set(0, Math.PI, 0);

        _tmpVec.copy(fw.skyAirship.deckLocalPos.mike).applyMatrix4(fw.skyAirship.group.matrixWorld);
        ob.root.position.copy(_tmpVec);
        ob.root.rotation.set(0, Math.PI, 0);

        this.camera.position.set(8.5, 36.3, 147.5);
        _camLookCurrent.set(0, 32.7, 130);
        this.camera.lookAt(_camLookCurrent);
      }
      this.fog.density = 0.0038;
      this.updateDayNightAtmosphere(0, 0.016, false);
    } else if (next === 'whispering_forest') {
      this.hasForestLantern = true;
      this.shownForestAlerts.clear();
      this.ottoCompleted = false;
      this.whisperingForestWorld?.setCabinRecoveryMode('hidden');
      this.whisperingForestWorld?.setCutsceneMode('gameplay');
      this.resetCharacterPose(this.valatine);
      this.isSitting = false;
      this.sitBench = null;
      this.blackScreenText = null;
      this.blackScreenImage = null;
      this.screenFade = 0;
      if (this.isRainDisabled()) {
        this.clearAllRainImmediately();
      } else {
        this.weatherIsRaining = true;
        this.weatherTimer = 60;
        this.rainMix = Math.max(this.rainMix, 0.84);
        this.stormCloudMix = 1.0;
        this.rainAccumTime = Math.max(this.rainAccumTime, 2.6);
        this.rainStoppedElapsed = 0;
        this.dripMix = 1.0;
        this.puddleLevel = Math.max(this.puddleLevel, 0.48);
        this.forestThunderTimer = 2.8;
        this.forestLightningFlash = 0;
        this.rainParticles?.setActive(true);
      }
      const wfY = this.whisperingForestWorld?.groundHeightAt(2.4, 83.4) ?? 2.35;
      this.playerPos.set(2.4, wfY, 83.4);
      this.safeCheckpoint.copy(this.playerPos);
      this.playerVel.set(0, 0, 0);
      this.facingAngle = Math.atan2(3.1 - 2.4, 79.6 - 83.4);
      this.grounded = true;
      this.valatine.root.visible = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.syncHeldPropVisuals(false);
      this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);
      this.fog.density = 0.0038;
      this.updateDayNightAtmosphere(0, 0.016, false);
      this.camYaw = -Math.PI * 0.5;
      this.camYawTarget = -Math.PI * 0.5;
      this.camPitch = 0.28;
      this.camPitchTarget = 0.28;
      this.camDist = this.userCamDist;
      this.camDistTarget = this.userCamDist;
      this.camera.position.set(2.4, wfY + 2.8, 91.2);
      _camLookCurrent.set(2.6, wfY + 1.4, 81.2);
      this.camera.lookAt(_camLookCurrent);
      const tLoc = getLocale(this.language);
      this.showStoryBeat('', tLoc.story.forestInjuredOldBee, tLoc.story.mikeName, 10.5);
    } else if (next === 'ending') {
      this.flyingBoat.root.position.set(146, 12, -8);
      this.flyingBoat.root.rotation.set(0, Math.PI, 0);
      this.kael.root.position.set(143.6, 12.84, -8);
      this.kael.root.rotation.set(0, -Math.PI / 2, 0);
    }

    this.emitSnapshot(true);
  }

  private restoreWorldConsumedInteractables(items?: WorldInteractable[]): void {
    if (!items || this.persistedConsumedIds.size === 0) return;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.prompt.kind === 'seashell' && this.persistedConsumedIds.has(it.id)) {
        it.consumed = true;
        if (it.visual) it.visual.visible = false;
      }
    }
  }

  private collectConsumedFromWorld(items?: WorldInteractable[]): void {
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].consumed) {
        this.persistedConsumedIds.add(items[i].id);
      }
    }
  }

  private ensureWorldForPhase(next: GamePhase): void {
    const needSky = next === 'title' || next === 'intro';
    const needIsland =
      next === 'island_wake' ||
      next === 'island' ||
      next === 'door_discovery' ||
      next === 'portal_transition';
    const needOpen = next === 'hilltop_arrival' || next === 'open_world' || next === 'ending';
    const needMeadow =
      next === 'ship_voyage' ||
      next === 'meadow_arrival' ||
      next === 'sailor_meadow' ||
      next === 'airship_repair_cutscene';
    const needForest = next === 'forest_arrival' || next === 'whispering_forest';

    if (!needSky && this.skyPrologue) {
      this.scene.remove(this.skyPrologue.group);
      this.skyPrologue.dispose();
      this.skyPrologue = null;
    }
    if (!needIsland && this.islandWorld) {
      this.collectConsumedFromWorld(this.islandWorld.interactables);
      this.scene.remove(this.islandWorld.group);
      this.islandWorld.dispose();
      this.islandWorld = null;
    }
    if (!needOpen && this.openWorld) {
      this.collectConsumedFromWorld(this.openWorld.interactables);
      this.scene.remove(this.openWorld.group);
      this.openWorld.dispose();
      this.openWorld = null;
    }
    if (!needMeadow && this.sailorMeadowWorld) {
      this.collectConsumedFromWorld(this.sailorMeadowWorld.interactables);
      this.scene.remove(this.sailorMeadowWorld.group);
      this.sailorMeadowWorld.dispose();
      this.sailorMeadowWorld = null;
    }
    if (!needForest && this.whisperingForestWorld) {
      this.collectConsumedFromWorld(this.whisperingForestWorld.interactables);
      this.scene.remove(this.whisperingForestWorld.group);
      this.whisperingForestWorld.dispose();
      this.whisperingForestWorld = null;
    }

    let createdWorld = false;
    if (needSky && !this.skyPrologue) {
      this.skyPrologue = buildSkyPrologueScene(this.textures);
      this.scene.add(this.skyPrologue.group);
      createdWorld = true;
    }
    if (needIsland && !this.islandWorld) {
      this.islandWorld = buildIslandWorld(this.textures);
      this.scene.add(this.islandWorld.group);
      this.restoreWorldConsumedInteractables(this.islandWorld.interactables);
      this.islandWorld.setRainSurfaceWetness(this.rainGrassWet, this.rainSandWet);
      this.islandWorld.setNightFactor(this.currentNightMix);
      createdWorld = true;
    }
    if (needOpen && !this.openWorld) {
      this.openWorld = buildOpenWorld(this.textures);
      this.scene.add(this.openWorld.group);
      this.restoreWorldConsumedInteractables(this.openWorld.interactables);
      this.openWorld.setRainSurfaceWetness(this.rainGrassWet, this.rainSandWet);
      this.openWorld.setNightFactor(this.currentNightMix);
      createdWorld = true;
    }
    if (needMeadow && !this.sailorMeadowWorld) {
      this.sailorMeadowWorld = buildSailorMeadowWorld(this.textures);
      this.scene.add(this.sailorMeadowWorld.group);
      this.restoreWorldConsumedInteractables(this.sailorMeadowWorld.interactables);
      this.sailorMeadowWorld.setRainSurfaceWetness(this.rainGrassWet, this.rainSandWet);
      this.sailorMeadowWorld.setNightFactor(this.currentNightMix);
      createdWorld = true;
    }
    if (needForest && !this.whisperingForestWorld) {
      const sandDetail: SandDetailLevel = this.grassDetail === 'extra' ? 'ultra' : this.grassDetail;
      this.whisperingForestWorld = buildWhisperingForestWorld(this.textures, {
        highQualityTextures: this.graphicsQuality === 'high' && !this.isMobileGpu,
        treeTextures: this.graphicsQuality === 'high',
        houseTextures: this.graphicsQuality === 'high',
        grassDetail: this.grassDetail,
        sandDetail,
        terrainTextures: this.terrainTexturesEnabled,
        npcDensity: this.npcDensity,
      });
      this.scene.add(this.whisperingForestWorld.group);
      this.restoreWorldConsumedInteractables(this.whisperingForestWorld.interactables);
      this.whisperingForestWorld.setRainSurfaceWetness(this.rainGrassWet, this.rainSandWet);
      this.whisperingForestWorld.setNightFactor(this.currentNightMix);
      createdWorld = true;
    }

    if (createdWorld) {
      this.syncSpawnedTents();
      this.applyGraphicsQuality(this.graphicsQuality);
      if (!this.isSoftwareGl && !this.isMobileGpu && this.renderer) {
        this.renderer.compile(this.scene, this.camera);
      }
    }
  }

  private getCurrentZone(): WorldZone {
    if (this.phase === 'title' || this.phase === 'intro') return 'Gökyüzü Teknesi';
    if (
      this.phase === 'island_wake' ||
      this.phase === 'island' ||
      this.phase === 'door_discovery' ||
      this.phase === 'portal_transition'
    ) {
      return 'Ufak Ada';
    }
    if (
      this.phase === 'ship_voyage' ||
      this.phase === 'meadow_arrival' ||
      this.phase === 'sailor_meadow' ||
      this.phase === 'airship_repair_cutscene'
    ) {
      return 'Denizciler Çayırı';
    }
    if (
      this.phase === 'airship_loading' ||
      this.phase === 'forest_arrival' ||
      this.phase === 'whispering_forest'
    ) {
      return 'Fısıldayan Orman';
    }
    if (this.phase === 'hilltop_arrival' || this.playerPos.x < 18) return 'Yüksek Tepe';
    return this.playerPos.z > 9.5 || this.playerPos.x > 81 ? 'Yaşam Sahili' : 'Yaşam Kasabası';
  }

  private getObjectiveText(): string {
    const t = getLocale(this.language);
    if (this.phase === 'intro') return t.objectives.intro;
    if (this.phase === 'island_wake') return t.objectives.island_wake;
    if (this.phase === 'door_discovery') return t.objectives.door_discovery;
    if (this.phase === 'hilltop_arrival') return t.objectives.hilltop_arrival;
    if (this.phase === 'island') return t.objectives.island;
    if (this.phase === 'ship_voyage' || this.phase === 'meadow_arrival') return t.story.meadowArrivalText;
    if (
      this.phase === 'airship_repair_cutscene' ||
      this.phase === 'airship_loading' ||
      this.phase === 'forest_arrival' ||
      this.phase === 'whispering_forest'
    ) {
      return t.objectives.whispering_forest;
    }
    if (this.phase === 'sailor_meadow') {
      if (this.meadowStoryStage === 'ask_greengrocer' || this.meadowStoryStage === 'manav_cutscene') {
        return 'Manava gidip Yaşlı Mile’ı sor';
      }
      if (this.meadowStoryStage === 'go_to_mike_house' || this.meadowStoryStage === 'mike_cutscene') {
        return 'Tepedeki inşaatta olan eve git';
      }
      if (this.meadowStoryStage === 'repair_planks') {
        return `Evi inşa et · Tahta taşı (${this.repairPlanksCarried}/2)`;
      }
      if (this.meadowStoryStage === 'repair_nails') {
        return `Evi inşa et · Çivi çak (${this.repairNailsDone}/2)`;
      }
      if (this.meadowStoryStage === 'repair_door') {
        return 'Evi inşa et · Kapıyı tak';
      }
      if (this.meadowStoryStage === 'repair_roof') {
        return 'Evi inşa et · Çatıyı tamir et';
      }
      return t.objectives.sailor_meadow;
    }
    if (this.phase === 'open_world') {
      if (this.miyaStage === 'seagull_attack') {
        const done = this.miyaGullsCleared.filter(Boolean).length;
        return t.story.miyaGullChaseProgress(done, 3);
      }
      if (this.miyaStage === 'town_tour') {
        return t.story.miyaNiceToMeet(this.playerName);
      }
      if (this.miyaStage === 'walk_to_cafe') {
        return this.miyaCafeWaitingReady ? t.story.miyaCafeArriveText : t.story.miyaWalkAwayThirsty;
      }
      if (this.miyaStage === 'mike_spotting' || this.miyaStage === 'walk_to_shore_for_mike') {
        return t.story.mikeWalkToShoreObjective;
      }
      if (this.miyaStage === 'mike_quests') {
        const q = t.story.mikeQuests[this.mikeQuestIndex];
        return q ? `${q.title}: ${q.desc}` : t.objectives.open_world;
      }
      if (this.miyaStage === 'mike_all_done') {
        return t.story.mikeAllDoneText(this.playerName);
      }
      return t.objectives.open_world;
    }
    return t.objectives.title;
  }

  private updatePrologue(elapsed: number, dt: number): void {
    const isTitle = this.phase === 'title';
    if (!isTitle) {
      this.introTimer += dt;
    }

    const t = this.introTimer;
    const stormFactor = isTitle ? 0 : THREE.MathUtils.smoothstep(t, 11.2, 14.0);
    this.audio.setTurbulenceIntensity(stormFactor);

    // Boat enters slowly from the left (-18.5 -> 0) over 0..3.6s, then sails steadily
    const boatEnterProgress = isTitle ? 0 : THREE.MathUtils.smoothstep(t, 0.0, 3.6);
    const boatX = isTitle ? -24 : THREE.MathUtils.lerp(-18.5, 0, boatEnterProgress);
    const bobY = Math.sin(elapsed * 1.4) * 0.24;
    const turbRoll = stormFactor * Math.sin(elapsed * 11.5) * 0.26;
    const turbPitch = stormFactor * Math.cos(elapsed * 8.2) * 0.16;
    const turbY = stormFactor * Math.sin(elapsed * 14) * 0.35;

    this.flyingBoat.root.position.set(boatX, bobY + turbY, 0);
    this.flyingBoat.root.rotation.set(turbRoll, 0, turbPitch);
    this.flyingBoat.propeller.rotation.x += dt * (8 + stormFactor * 16);
    this.flyingBoat.coreCrystal.rotation.y = elapsed * 1.5;

    // Sky background, atmospheric dome & lightning
    _skyBgCurrent.copy(_skyBgTitle).lerp(_skyBgStorm, stormFactor);
    this.scene.background = _skyBgCurrent;
    this.fog.color.copy(_skyBgCurrent);
    this.skyUniforms.uTopColor.value.copy(_zenithTitle).lerp(_zenithStorm, stormFactor);
    this.skyUniforms.uHorizonColor.value.copy(_horizonTitle).lerp(_horizonStorm, stormFactor);
    this.skyUniforms.uBottomColor.value.copy(this.skyUniforms.uTopColor.value);
    this.skyUniforms.uSunColor.value.copy(_sunTitle).lerp(_sunStorm, stormFactor);
    this.skyUniforms.uSunGlow.value = 0.82 - stormFactor * 0.55;
    this.skyUniforms.uNightMix.value = 0;
    this.skyUniforms.uRainMix.value = stormFactor * 0.65;
    this.skyUniforms.uTime.value = elapsed;
    this.scene.environmentIntensity = 0.62;
    this.hemiLight.color.copy(_hemiSkyDay);
    this.hemiLight.groundColor.copy(_hemiGroundDay);
    this.hemiLight.intensity = 0.68 * this.lightQualityScale;
    this.keyLight.color.copy(_keyDay);
    this.keyLight.intensity = 1.45 * this.lightQualityScale;
    this.rimLight.color.copy(_rimDay);
    this.rimLight.intensity = 0.52 * this.lightQualityScale;

    // Trigger story beats across the boat sequence
    if (!isTitle) {
      const tLoc = getLocale(this.language);
      if (t >= 3.6 && this.introBeatStage < 1) {
        this.introBeatStage = 1;
        this.showStoryBeat(tLoc.story.valatine, tLoc.story.valatineBoatAsk, tLoc.story.valatine, 3.5);
      } else if (t >= 7.2 && this.introBeatStage < 2) {
        this.introBeatStage = 2;
        this.showStoryBeat(tLoc.story.kael, tLoc.story.kaelBoatReply, tLoc.story.kael, 4.1);
      } else if (t >= 11.5 && this.introBeatStage < 3) {
        this.introBeatStage = 3;
        this.thunderTriggered = true;
        this.audio.playThunder();
        this.showStoryBeat(tLoc.story.stormTitle, tLoc.story.stormWarn, tLoc.story.kael, 2.9);
      } else if (t >= 14.4 && this.introBeatStage < 4) {
        this.introBeatStage = 4;
        this.slipTriggered = true;
        this.audio.playDash();
        this.showStoryBeat(tLoc.story.fallTitle, tLoc.story.fallScream, tLoc.story.valatine, 4.4);
      }
    }

    // Lightning flash during storm & catch
    if (this.skyPrologue) {
      if (stormFactor > 0.15 && t < 16.5) {
        const flash = Math.sin(elapsed * 23) > 0.92 ? 12 : 0;
        this.skyPrologue.lightningLight.intensity = flash;
      } else {
        this.skyPrologue.lightningLight.intensity = 0;
      }
    }

    // Animate Valatine & Kael on the boat across the story stages
    this.flyingBoat.root.updateMatrixWorld();

    if (isTitle || t < 3.6) {
      // Stage 1: Happy together holding hands on the bow
      _tmpVec.set(2.35, 0.84, 0.26).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.valatine.root.position.copy(_tmpVec);
      this.valatine.root.rotation.set(turbRoll * 0.6, Math.PI * 0.56, turbPitch * 0.6);

      _tmpVec.set(2.35, 0.84, -0.26).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.kael.root.position.copy(_tmpVec);
      this.kael.root.rotation.set(turbRoll * 0.6, Math.PI * 0.44, turbPitch * 0.6);

      this.valatine.headGroup.rotation.set(Math.sin(elapsed * 1.5) * 0.04, -0.15, 0.04);
      this.kael.headGroup.rotation.set(Math.sin(elapsed * 1.5 + 0.6) * 0.04, 0.15, -0.04);
      this.valatine.rightArmPivot.rotation.set(-0.22, 0, 0.36);
      this.valatine.rightForearmPivot.rotation.set(-0.32, 0, 0);
      this.kael.leftArmPivot.rotation.set(-0.22, 0, -0.36);
      this.kael.leftForearmPivot.rotation.set(-0.32, 0, 0);
      this.setEyelidClose(this.valatine, 0);
      this.setEyelidClose(this.kael, 0);
      this.animateHair(elapsed, 2.5);
    } else if (t < 7.2) {
      // Stage 2: Close-up — Valatine looks affectionately at Kael and asks
      const p = THREE.MathUtils.smoothstep(t, 3.6, 4.4);
      _tmpVec.set(2.35, 0.84, THREE.MathUtils.lerp(0.26, 0.22, p)).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.valatine.root.position.copy(_tmpVec);
      this.valatine.root.rotation.set(0, THREE.MathUtils.lerp(Math.PI * 0.56, Math.PI * 0.80, p), 0);

      _tmpVec.set(2.35, 0.84, THREE.MathUtils.lerp(-0.26, -0.22, p)).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.kael.root.position.copy(_tmpVec);
      this.kael.root.rotation.set(0, THREE.MathUtils.lerp(Math.PI * 0.44, Math.PI * 0.20, p), 0);

      this.valatine.headGroup.rotation.set(0.05 + Math.sin(elapsed * 3.0) * 0.03, 0.14, -0.07);
      this.valatine.leftArmPivot.rotation.set(-0.45 * p, 0, -0.22);
      this.valatine.leftForearmPivot.rotation.set(-0.68 * p + Math.sin(elapsed * 4.2) * 0.08, 0, 0);
      this.valatine.rightArmPivot.rotation.set(-0.35, 0, 0.25);

      this.kael.headGroup.rotation.set(0.06, -0.14, 0.04);
      this.kael.leftArmPivot.rotation.set(-0.35, 0, -0.25);
      this.animateHair(elapsed, 2.2);
    } else if (t < 11.4) {
      // Stage 3: Kael embraces Valatine and gently strokes her hair
      const hugMix = THREE.MathUtils.smoothstep(t, 7.2, 8.1);
      const stroke = Math.sin((t - 7.2) * 3.4);

      _tmpVec.set(2.35, 0.84, THREE.MathUtils.lerp(0.22, 0.13, hugMix)).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.valatine.root.position.copy(_tmpVec);
      this.valatine.root.rotation.set(0, Math.PI * 0.80, 0);

      _tmpVec.set(2.35, 0.84, THREE.MathUtils.lerp(-0.22, -0.13, hugMix)).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.kael.root.position.copy(_tmpVec);
      this.kael.root.rotation.set(0, Math.PI * 0.20, 0);

      // Kael wraps left arm around her waist/shoulders & strokes her hair with his right hand
      this.kael.bodyGroup.rotation.set(0.10 * hugMix, 0, 0);
      this.kael.headGroup.rotation.set(0.14 * hugMix, -0.08, 0.06);
      this.kael.leftArmPivot.rotation.set(-1.05 * hugMix, 0.28 * hugMix, 0.16 * hugMix);
      this.kael.leftForearmPivot.rotation.set(-0.78 * hugMix, 0, 0);
      this.kael.rightArmPivot.rotation.set(-1.62 * hugMix + stroke * 0.13 * hugMix, -0.25 * hugMix, -0.18 * hugMix);
      this.kael.rightForearmPivot.rotation.set(-0.62 * hugMix - stroke * 0.18 * hugMix, 0, 0);

      // Valatine leans peacefully into his chest
      this.valatine.bodyGroup.rotation.set(0.12 * hugMix, 0, 0);
      this.valatine.headGroup.rotation.set(-0.08 * hugMix, 0.12, -0.12 * hugMix);
      this.valatine.leftArmPivot.rotation.set(-0.92 * hugMix, 0.15, 0.18 * hugMix);
      this.valatine.leftForearmPivot.rotation.set(-0.72 * hugMix, 0, 0);
      this.valatine.rightArmPivot.rotation.set(-0.92 * hugMix, -0.15, -0.18 * hugMix);
      this.valatine.rightForearmPivot.rotation.set(-0.72 * hugMix, 0, 0);
      this.setEyelidClose(this.valatine, 0.65 * hugMix);
      this.setEyelidClose(this.kael, 0.35 * hugMix);
      this.animateHair(elapsed, 2.0);
    } else if (t < 14.4) {
      // Stage 4: Sudden wind! Valatine tilts over the bow edge; Kael catches her hand!
      const slipOut = THREE.MathUtils.smoothstep(t, 11.4, 12.4);
      const strain = Math.sin(elapsed * 24) * 0.045 * slipOut;

      _tmpVec
        .set(2.35 + slipOut * 0.3, 0.84 - slipOut * 0.14, THREE.MathUtils.lerp(0.13, 0.72, slipOut))
        .applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.valatine.root.position.copy(_tmpVec);
      this.valatine.root.rotation.set(
        0.24 * slipOut + turbRoll,
        THREE.MathUtils.lerp(Math.PI * 0.8, Math.PI * 0.92, slipOut),
        -0.42 * slipOut,
      );
      this.valatine.bodyGroup.rotation.set(-0.18 * slipOut, 0, 0);
      this.valatine.headGroup.rotation.set(-0.28 * slipOut, 0.15, 0);
      this.valatine.leftLegPivot.rotation.set(-0.35 * slipOut, 0, 0);
      this.valatine.rightLegPivot.rotation.set(0.42 * slipOut, 0, 0);
      this.valatine.leftKneePivot.rotation.set(0.45 * slipOut, 0, 0);
      // Left arm reaches up tightly clasped by Kael; right arm flails for balance
      this.valatine.leftArmPivot.rotation.set(-2.15 * slipOut + strain, 0, -0.25);
      this.valatine.leftForearmPivot.rotation.set(-0.15, 0, 0);
      this.valatine.rightArmPivot.rotation.set(-0.9, 0, 0.85 + Math.sin(elapsed * 16) * 0.25);

      _tmpVec
        .set(2.35 + slipOut * 0.12, 0.84, THREE.MathUtils.lerp(-0.13, 0.26, slipOut))
        .applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.kael.root.position.copy(_tmpVec);
      this.kael.root.rotation.set(turbRoll * 0.5, 0.12, turbPitch * 0.5);
      this.kael.bodyGroup.rotation.set(0.36 * slipOut, 0, 0);
      this.kael.headGroup.rotation.set(0.25 * slipOut, 0, 0);
      this.kael.rightArmPivot.rotation.set(-1.45 * slipOut + strain, -0.1, 0.15);
      this.kael.rightForearmPivot.rotation.set(-0.18, 0, 0);
      this.kael.leftArmPivot.rotation.set(-1.35 * slipOut + strain, 0.1, -0.15);
      this.kael.leftForearmPivot.rotation.set(-0.22, 0, 0);

      this.setEyelidClose(this.valatine, 0);
      this.setEyelidClose(this.kael, 0);
      this.animateHair(elapsed, 6.5);
    } else {
      // Stage 5: Hand slips! Valatine screams ("Ahhhhh! Ahhhhh!"), glides briefly in mid-air, then screen fades to black
      const fallT = t - 14.4;
      const glideMix = THREE.MathUtils.smoothstep(fallT, 1.2, 2.3);
      const dropPhaseT = Math.min(fallT, 1.5);
      const extraT = Math.max(0, fallT - 1.5);
      const baseDropY = 0.70 - dropPhaseT * dropPhaseT * 2.55;
      const fallY =
        baseDropY -
        (1.55 * extraT + 2.6 * (1 - Math.exp(-extraT * 2.4))) +
        Math.sin(elapsed * 2.6) * 0.22 * glideMix;

      this.valatine.root.position.set(
        2.65 + fallT * 1.05 + Math.sin(elapsed * 1.9) * 0.28 * glideMix,
        fallY,
        0.72 + fallT * 0.32 + Math.cos(elapsed * 1.7) * 0.35 * glideMix,
      );
      this.valatine.root.rotation.set(
        THREE.MathUtils.lerp(0.35, 0.28, glideMix),
        THREE.MathUtils.lerp(Math.PI * 0.92, Math.PI * 0.72, glideMix),
        THREE.MathUtils.lerp(-0.45, Math.sin(elapsed * 2.2) * 0.18, glideMix),
      );
      this.valatine.bodyGroup.rotation.set(THREE.MathUtils.lerp(-0.18, 0.22, glideMix), 0, 0);
      const armWave = Math.sin(elapsed * 4.5) * 0.12 * glideMix;
      this.valatine.leftArmPivot.rotation.set(
        THREE.MathUtils.lerp(-2.55, -0.35, glideMix),
        0,
        THREE.MathUtils.lerp(-0.35, -1.28 + armWave, glideMix),
      );
      this.valatine.rightArmPivot.rotation.set(
        THREE.MathUtils.lerp(-2.25, -0.35, glideMix),
        0,
        THREE.MathUtils.lerp(0.45, 1.28 - armWave, glideMix),
      );
      this.valatine.leftForearmPivot.rotation.set(-0.2, 0, 0);
      this.valatine.rightForearmPivot.rotation.set(-0.2, 0, 0);
      this.valatine.leftLegPivot.rotation.set(THREE.MathUtils.lerp(-0.35, 0.24, glideMix), 0, 0);
      this.valatine.rightLegPivot.rotation.set(THREE.MathUtils.lerp(0.45, 0.38, glideMix), 0, 0);
      this.valatine.leftKneePivot.rotation.set(THREE.MathUtils.lerp(0.45, 0.32, glideMix), 0, 0);
      this.valatine.rightKneePivot.rotation.set(THREE.MathUtils.lerp(0.25, 0.42, glideMix), 0, 0);
      this.animateHair(elapsed, 10.5, -5.5 + glideMix * 2.5);

      // Kael leans desperately over the edge reaching down after her
      _tmpVec.set(2.55, 0.84, 0.32).applyMatrix4(this.flyingBoat.root.matrixWorld);
      this.kael.root.position.copy(_tmpVec);
      this.kael.root.rotation.set(turbRoll * 0.5, 0.12, 0);
      this.kael.bodyGroup.rotation.set(0.5, 0, 0);
      this.kael.rightArmPivot.rotation.set(-1.75, 0, 0.2);
      this.kael.leftArmPivot.rotation.set(-1.55, 0, -0.2);

      this.screenFade = t >= 18.8 ? THREE.MathUtils.smoothstep(t, 18.8, 20.4) : 0;

      if (t >= 20.7) {
        this.setupPhase('island_wake');
        return;
      }
    }

    this.skyPrologue?.update(elapsed, dt, stormFactor);

    // Camera framing per story beat
    let camRate = 3.5;
    let lookRate = 4.0;
    if (isTitle) {
      _camTargetPos.set(Math.sin(elapsed * 0.16) * 1.1 + 0.4, 3.8 + Math.sin(elapsed * 0.22) * 0.25, 11.8);
      _camLookTarget.set(Math.sin(elapsed * 0.12) * 0.8 + 0.6, 9.8, -10.0);
    } else if (t < 3.6) {
      camRate = t < 2.5 ? 2.1 : 3.2;
      lookRate = t < 2.5 ? 2.2 : 3.5;
      _camTargetPos.set(1.5, 3.2, 10.6);
      _camLookTarget.set(1.4, 1.75, 0);
    } else if (t < 11.4) {
      // Intimate close-up on the couple at the bow
      camRate = 2.6;
      lookRate = 3.0;
      const hugZoom = THREE.MathUtils.smoothstep(t, 7.2, 8.2);
      _camTargetPos.set(
        THREE.MathUtils.lerp(4.2, 3.92, hugZoom),
        THREE.MathUtils.lerp(2.18, 2.15, hugZoom),
        THREE.MathUtils.lerp(2.05, 1.88, hugZoom),
      );
      _camLookTarget.set(2.35, 1.86, 0.0);
    } else if (t < 14.4) {
      // Dramatic catch framing at the railing
      const shake = stormFactor * Math.sin(elapsed * 29) * 0.16;
      camRate = 4.0;
      lookRate = 4.5;
      _camTargetPos.set(4.65 + shake, 2.52 + shake * 0.6, 3.65);
      _camLookTarget.set(2.5, 1.75, 0.3);
    } else {
      const glideMixCam = THREE.MathUtils.smoothstep(t, 15.6, 16.8);
      camRate = 4.2;
      lookRate = 5.2;
      _camTargetPos.set(
        this.valatine.root.position.x + THREE.MathUtils.lerp(1.6, 2.3, glideMixCam),
        this.valatine.root.position.y + THREE.MathUtils.lerp(3.2, 1.35, glideMixCam),
        this.valatine.root.position.z + THREE.MathUtils.lerp(10.8, 6.2, glideMixCam),
      );
      _camLookTarget.set(
        this.valatine.root.position.x,
        this.valatine.root.position.y + 0.35,
        this.valatine.root.position.z,
      );
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, camRate, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, camRate, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, camRate, dt);
    _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, lookRate, dt);
    _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, lookRate, dt);
    _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, lookRate, dt);
    this.camera.lookAt(_camLookCurrent);
  }

  private updateIslandWake(elapsed: number, dt: number): void {
    this.wakeTimer += dt;
    const t = this.wakeTimer;
    this.updateDynamicWeather(elapsed, dt, false);
    this.islandWorld?.update(elapsed);

    // Smooth fade out from black onto the beach
    this.screenFade = 1 - THREE.MathUtils.smoothstep(t, 0.15, 1.5);

    if (t >= 5.6 && this.wakeBeatStage < 1) {
      const tLoc = getLocale(this.language);
      this.wakeBeatStage = 1;
      this.showStoryBeat(tLoc.story.wakeTitle, tLoc.story.wakeAsk, tLoc.story.valatine, 3.6);
    } else if (t >= 10.6 && this.wakeBeatStage < 2) {
      const tLoc = getLocale(this.language);
      this.wakeBeatStage = 2;
      this.showStoryBeat(tLoc.story.resolveTitle, tLoc.story.resolveText, tLoc.story.valatine, 4.6);
    }

    // 1. Lying on the sandy beach, eyelids slowly flutter open (0.9..3.0s)
    let eyeClose = 0;
    if (t < 0.9) {
      eyeClose = 1.0;
    } else if (t < 1.65) {
      eyeClose = THREE.MathUtils.lerp(1.0, 0.52, (t - 0.9) / 0.75);
    } else if (t < 2.0) {
      eyeClose = THREE.MathUtils.lerp(0.52, 0.85, (t - 1.65) / 0.35);
    } else if (t < 2.95) {
      eyeClose = THREE.MathUtils.lerp(0.85, 0.0, (t - 2.0) / 0.95);
    }
    this.setEyelidClose(this.valatine, eyeClose);

    // 2. Physically grounded multi-stage slow get-up:
    //    Stage A (0.0..2.9s): Lying flat on back, eyes slowly opening
    //    Stage B (2.9..4.9s): Bend knees to plant feet on sand + brace elbows/hands behind back
    //    Stage C (4.9..6.6s): Push off palms into seated upright pose & call out (4.9..9.0s)
    //    Stage D (9.0..10.2s): Shift center of mass forward over planted feet (crouch anticipation)
    //    Stage E (9.9..11.9s): Push steadily up through legs into standing posture
    const elbowMix = THREE.MathUtils.smoothstep(t, 2.9, 4.9);
    const sitMix = THREE.MathUtils.smoothstep(t, 4.9, 6.6);
    const crouchMix = THREE.MathUtils.smoothstep(t, 9.0, 10.2);
    const standMix = THREE.MathUtils.smoothstep(t, 9.9, 11.9);

    const pelvisRotX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(-Math.PI * 0.47, -1.16, elbowMix),
        -0.16,
        sitMix,
      ),
      0,
      crouchMix,
    );

    const basePelvisY = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.17, 0.21, elbowMix),
        0.24,
        sitMix,
      ),
      THREE.MathUtils.lerp(0.31, 0.45, standMix),
      crouchMix,
    );

    // Keep legs planted on the sand while sitting up, then drive knees over feet before straightening
    const leftHipX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.06, -0.68, elbowMix),
        -1.18,
        sitMix,
      ),
      THREE.MathUtils.lerp(-0.84, 0, standMix),
      crouchMix,
    );
    const rightHipX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.04, -0.58, elbowMix),
        -1.02,
        sitMix,
      ),
      THREE.MathUtils.lerp(-0.78, 0, standMix),
      crouchMix,
    );
    const leftKneeX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.12, 1.35, elbowMix),
        1.62,
        sitMix,
      ),
      THREE.MathUtils.lerp(1.28, 0, standMix),
      crouchMix,
    );
    const rightKneeX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.18, 1.18, elbowMix),
        1.48,
        sitMix,
      ),
      THREE.MathUtils.lerp(1.18, 0, standMix),
      crouchMix,
    );
    const ankleX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.12, -0.25, elbowMix),
      THREE.MathUtils.lerp(-0.36, 0, standMix),
      crouchMix,
    );

    // Torso curls slightly as she lifts off her back, stabilizes seated, leans forward over feet to rise, then straightens
    const torsoSwayZ =
      (elbowMix * (1 - sitMix) * 0.06) +
      Math.sin(t * 1.8) * 0.025 * sitMix * (1 - standMix);
    const bodyTiltX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0, 0.46, elbowMix),
        0.08,
        sitMix,
      ),
      THREE.MathUtils.lerp(0.46, 0, standMix),
      crouchMix,
    );

    // Head animation: weak side-to-side glance -> look around calling -> dizzy head shake -> steady forward look
    let targetHeadY = 0;
    let targetHeadX = 0;
    let targetHeadZ = 0;
    if (t < 3.0) {
      const lookWave = Math.sin(THREE.MathUtils.clamp((t - 1.3) / 1.7, 0, 1) * Math.PI * 2);
      targetHeadY = lookWave * 0.42;
      targetHeadX = 0.04 * (1 - t / 3.0);
    } else if (t < 5.3) {
      targetHeadX = 0.24 * elbowMix;
      targetHeadY = Math.sin((t - 3.0) * 1.4) * 0.25;
    } else if (t < 8.4) {
      const callT = t - 5.3;
      targetHeadY = Math.sin(callT * 1.9) * 0.62;
      targetHeadX = -0.10;
    } else if (t < 9.2) {
      const shakeT = t - 8.4;
      const decay = 1 - shakeT / 0.8;
      targetHeadY = Math.sin(shakeT * 22) * 0.32 * decay;
      targetHeadZ = Math.cos(shakeT * 22) * 0.08 * decay;
    }

    // Arms physically brace against the sand, push torso upright, then assist balance while standing
    const callRaiseMix = THREE.MathUtils.smoothstep(t, 5.5, 6.4) * (1 - THREE.MathUtils.smoothstep(t, 8.4, 9.2));
    const pushLeftArmX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.15, 0.85, elbowMix),
        0.52,
        sitMix,
      ),
      THREE.MathUtils.lerp(-0.44, 0, standMix),
      crouchMix,
    );
    const pushRightArmX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.15, 0.85, elbowMix),
        0.52,
        sitMix,
      ),
      THREE.MathUtils.lerp(-0.44, 0, standMix),
      crouchMix,
    );
    const targetLeftArmX = pushLeftArmX;
    const targetRightArmX = THREE.MathUtils.lerp(pushRightArmX, -1.25, callRaiseMix);

    const pushForearmX = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(-0.22, -1.05, elbowMix),
        -0.25,
        sitMix,
      ),
      THREE.MathUtils.lerp(-0.55, -0.2, standMix),
      crouchMix,
    );
    const targetLeftForearmX = pushForearmX;
    const targetRightForearmX = THREE.MathUtils.lerp(pushForearmX, -1.02, callRaiseMix);

    const targetLeftArmZ = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(-0.58, -0.34, elbowMix),
        -0.24,
        sitMix,
      ),
      -0.08,
      standMix,
    );
    const targetRightArmZ = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(0.58, 0.34, elbowMix),
        0.24,
        sitMix,
      ),
      0.08,
      standMix,
    );

    const rate = 7.5;
    this.valatine.pelvisGroup.rotation.x = THREE.MathUtils.damp(this.valatine.pelvisGroup.rotation.x, pelvisRotX, rate, dt);
    this.valatine.pelvisGroup.position.y = THREE.MathUtils.damp(this.valatine.pelvisGroup.position.y, basePelvisY, rate, dt);
    this.valatine.bodyGroup.rotation.x = THREE.MathUtils.damp(this.valatine.bodyGroup.rotation.x, bodyTiltX, rate, dt);
    this.valatine.bodyGroup.rotation.z = THREE.MathUtils.damp(this.valatine.bodyGroup.rotation.z, torsoSwayZ, rate, dt);
    this.valatine.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftLegPivot.rotation.x, leftHipX, rate, dt);
    this.valatine.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightLegPivot.rotation.x, rightHipX, rate, dt);
    this.valatine.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftKneePivot.rotation.x, leftKneeX, rate, dt);
    this.valatine.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightKneePivot.rotation.x, rightKneeX, rate, dt);
    this.valatine.leftAnklePivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftAnklePivot.rotation.x, ankleX, rate, dt);
    this.valatine.rightAnklePivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightAnklePivot.rotation.x, ankleX, rate, dt);
    this.valatine.headGroup.rotation.x = THREE.MathUtils.damp(this.valatine.headGroup.rotation.x, targetHeadX, 9, dt);
    this.valatine.headGroup.rotation.y = THREE.MathUtils.damp(this.valatine.headGroup.rotation.y, targetHeadY, 9, dt);
    this.valatine.headGroup.rotation.z = THREE.MathUtils.damp(this.valatine.headGroup.rotation.z, targetHeadZ, 9, dt);
    this.valatine.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftArmPivot.rotation.x, targetLeftArmX, rate, dt);
    this.valatine.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightArmPivot.rotation.x, targetRightArmX, rate, dt);
    this.valatine.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.valatine.leftArmPivot.rotation.z, targetLeftArmZ, rate, dt);
    this.valatine.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.valatine.rightArmPivot.rotation.z, targetRightArmZ, rate, dt);
    this.valatine.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftForearmPivot.rotation.x, targetLeftForearmX, rate, dt);
    this.valatine.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightForearmPivot.rotation.x, targetRightForearmX, rate, dt);
    this.syncCutsceneRainUmbrella(this.valatine, elapsed, t >= 4.9);
    this.contactShadow.position.set(this.playerPos.x - 0.3 * (1 - sitMix), this.playerPos.y + 0.03, this.playerPos.z);
    this.animateHair(elapsed, 1.4);

    // Camera glides smoothly from close-up above her waking face -> medium shot pushing up -> behind-the-shoulder framing
    if (t < 3.2) {
      _camTargetPos.set(this.playerPos.x - 0.35, this.playerPos.y + 1.18, this.playerPos.z + 0.92);
      _camLookTarget.set(this.playerPos.x - 0.82, this.playerPos.y + 0.24, this.playerPos.z);
    } else if (t < 9.3) {
      const liftCam = THREE.MathUtils.smoothstep(t, 3.2, 6.2);
      _camTargetPos.set(
        this.playerPos.x + THREE.MathUtils.lerp(0.35, 1.05, liftCam),
        this.playerPos.y + THREE.MathUtils.lerp(1.32, 1.65, liftCam),
        this.playerPos.z + THREE.MathUtils.lerp(2.15, 2.85, liftCam),
      );
      _camLookTarget.set(
        this.playerPos.x + THREE.MathUtils.lerp(-0.35, 0.08, liftCam),
        this.playerPos.y + THREE.MathUtils.lerp(0.45, 0.88, liftCam),
        this.playerPos.z,
      );
    } else {
      _camTargetPos.set(this.playerPos.x - 6.9, this.playerPos.y + 3.6, 0);
      _camLookTarget.set(this.playerPos.x + 1.1, this.playerPos.y + 1.45, 0);
    }

    const camRate = t >= 9.3 ? 2.6 : 1.9;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, camRate, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, camRate, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, camRate, dt);
    _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, camRate + 0.5, dt);
    _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, camRate + 0.5, dt);
    _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, camRate + 0.5, dt);
    this.camera.lookAt(_camLookCurrent);

    if (t >= 12.2) {
      this.setupPhase('island');
    }
  }

  private updateDoorDiscovery(elapsed: number, dt: number): void {
    this.doorTimer += dt;
    const t = this.doorTimer;
    this.updateDynamicWeather(elapsed, dt, false);
    const islandWorld = this.islandWorld;
    if (!islandWorld) return;
    islandWorld.update(elapsed);

    const door = islandWorld.door;
    const doorTerrainY = islandWorld.groundHeightAt(20, 0);

    // 1. Glass office door suddenly pops into view (0.0 .. 0.30s)
    const popT = THREE.MathUtils.clamp(t / 0.28, 0, 1);
    const popScale = popT < 1 ? 0.15 + Math.sin(popT * Math.PI * 0.72) * 0.96 : 1.0;
    door.root.scale.setScalar(Math.max(0.15, popScale));

    if (t >= 0.85 && this.doorBeatStage < 1) {
      const tLoc = getLocale(this.language);
      this.doorBeatStage = 1;
      this.showStoryBeat(
        tLoc.story.doorShockTitle,
        tLoc.story.doorShockText,
        tLoc.story.valatine,
        3.6,
      );
    }

    // Key coordinates: frightened recoil position -> handle grab spot -> walk through doorway
    const dirX = 20.0 - this.doorDiscoverOrigin.x;
    const dirZ = 0.0 - this.doorDiscoverOrigin.z;
    const distToDoor = Math.max(0.1, Math.hypot(dirX, dirZ));
    const ux = dirX / distToDoor;
    const uz = dirZ / distToDoor;
    const recoilX = THREE.MathUtils.clamp(this.doorDiscoverOrigin.x - ux * 1.4, 12.2, 17.6);
    const recoilZ = THREE.MathUtils.clamp(this.doorDiscoverOrigin.z - uz * 1.4, -3.5, 3.5);
    const handleStopX = 19.02;
    const handleStopZ = 0.44;
    const passX = 20.22;
    const passZ = 0.0;

    if (t < 4.2) {
      // Stage A (0..1.1s): Startled recoil & fall backward onto the ground; (1.1..4.2s): sit stunned on ground
      const fallT = THREE.MathUtils.smoothstep(t, 0.08, 1.05);
      const shockWave = Math.sin(t * 22) * 0.06 * (1 - THREE.MathUtils.smoothstep(t, 0.4, 1.2));
      this.playerPos.x = THREE.MathUtils.lerp(this.doorDiscoverOrigin.x, recoilX, fallT);
      this.playerPos.z = THREE.MathUtils.lerp(this.doorDiscoverOrigin.z, recoilZ, fallT);
      this.playerPos.y = islandWorld.groundHeightAt(this.playerPos.x, this.playerPos.z);

      const lookDoorYaw = Math.atan2(20 - this.playerPos.x, -this.playerPos.z);
      this.facingAngle = THREE.MathUtils.lerp(this.doorDiscoverYaw, lookDoorYaw, THREE.MathUtils.smoothstep(t, 0, 0.35));

      this.valatine.pelvisGroup.position.y = THREE.MathUtils.lerp(0.45, 0.22, fallT);
      this.valatine.pelvisGroup.rotation.x = THREE.MathUtils.lerp(0, -0.58, fallT);
      this.valatine.bodyGroup.rotation.x = THREE.MathUtils.lerp(0, 0.32, fallT) + shockWave;
      this.valatine.headGroup.rotation.set(-0.22 * fallT, Math.sin(t * 2.1) * 0.14 * fallT, 0);
      this.valatine.leftLegPivot.rotation.x = THREE.MathUtils.lerp(0, -1.05, fallT);
      this.valatine.rightLegPivot.rotation.x = THREE.MathUtils.lerp(0, -0.82, fallT);
      this.valatine.leftKneePivot.rotation.x = THREE.MathUtils.lerp(0, 1.38, fallT);
      this.valatine.rightKneePivot.rotation.x = THREE.MathUtils.lerp(0, 1.15, fallT);
      this.valatine.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(0, -0.25, fallT);
      this.valatine.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(0, -0.22, fallT);
      // Brace hands behind/beside on ground while looking in disbelief
      this.valatine.leftArmPivot.rotation.set(0.55 * fallT, 0, -0.42 * fallT - 0.08);
      this.valatine.rightArmPivot.rotation.set(0.52 * fallT, 0, 0.42 * fallT + 0.08);
      this.valatine.leftForearmPivot.rotation.set(-0.35, 0, 0);
      this.valatine.rightForearmPivot.rotation.set(-0.35, 0, 0);
      this.animateHair(elapsed, 2.2);
    } else if (t < 6.2) {
      // Stage B (4.2..6.2s): Realistic physical get-up (shift weight onto feet -> brace crouch -> stand)
      const crouchMix = THREE.MathUtils.smoothstep(t, 4.2, 5.15);
      const standMix = THREE.MathUtils.smoothstep(t, 5.0, 6.18);
      this.playerPos.set(recoilX, islandWorld.groundHeightAt(recoilX, recoilZ), recoilZ);
      this.facingAngle = Math.atan2(20 - recoilX, -recoilZ);

      this.valatine.pelvisGroup.position.y = THREE.MathUtils.lerp(
        0.22,
        THREE.MathUtils.lerp(0.30, 0.45, standMix),
        crouchMix,
      );
      this.valatine.pelvisGroup.rotation.x = THREE.MathUtils.lerp(-0.58, 0, crouchMix);
      this.valatine.bodyGroup.rotation.x = THREE.MathUtils.lerp(
        0.32,
        THREE.MathUtils.lerp(0.44, 0, standMix),
        crouchMix,
      );
      this.valatine.leftLegPivot.rotation.x = THREE.MathUtils.lerp(
        -1.05,
        THREE.MathUtils.lerp(-0.82, 0, standMix),
        crouchMix,
      );
      this.valatine.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
        -0.82,
        THREE.MathUtils.lerp(-0.74, 0, standMix),
        crouchMix,
      );
      this.valatine.leftKneePivot.rotation.x = THREE.MathUtils.lerp(
        1.38,
        THREE.MathUtils.lerp(1.26, 0, standMix),
        crouchMix,
      );
      this.valatine.rightKneePivot.rotation.x = THREE.MathUtils.lerp(
        1.15,
        THREE.MathUtils.lerp(1.16, 0, standMix),
        crouchMix,
      );
      this.valatine.leftAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.25, 0, standMix);
      this.valatine.rightAnklePivot.rotation.x = THREE.MathUtils.lerp(-0.22, 0, standMix);
      this.valatine.leftArmPivot.rotation.set(
        THREE.MathUtils.lerp(0.55, THREE.MathUtils.lerp(-0.42, 0, standMix), crouchMix),
        0,
        THREE.MathUtils.lerp(-0.5, -0.08, standMix),
      );
      this.valatine.rightArmPivot.rotation.set(
        THREE.MathUtils.lerp(0.52, THREE.MathUtils.lerp(-0.42, 0, standMix), crouchMix),
        0,
        THREE.MathUtils.lerp(0.5, 0.08, standMix),
      );
      this.valatine.leftForearmPivot.rotation.set(THREE.MathUtils.lerp(-0.35, -0.2, standMix), 0, 0);
      this.valatine.rightForearmPivot.rotation.set(THREE.MathUtils.lerp(-0.35, -0.2, standMix), 0, 0);
      this.valatine.headGroup.rotation.set(0, 0, 0);
      this.animateHair(elapsed, 1.5);
    } else if (t < 7.55) {
      // Stage C (6.2..7.55s): Walk cautiously right up to the glass door's handle side
      const walkT = THREE.MathUtils.smoothstep(t, 6.2, 7.55);
      this.playerPos.x = THREE.MathUtils.lerp(recoilX, handleStopX, walkT);
      this.playerPos.z = THREE.MathUtils.lerp(recoilZ, handleStopZ, walkT);
      this.playerPos.y = islandWorld.groundHeightAt(this.playerPos.x, this.playerPos.z);

      const walkAngle = Math.atan2(handleStopX - recoilX, handleStopZ - recoilZ);
      const faceDoor = Math.PI / 2;
      const settleRot = THREE.MathUtils.smoothstep(t, 7.15, 7.55);
      this.facingAngle = THREE.MathUtils.lerp(walkAngle, faceDoor, settleRot);

      this.animRunPhase += 6.2 * dt;
      const uL = (this.animRunPhase / (Math.PI * 2)) % 1;
      sampleBlendedGait(uL, 0, 0.85, _leftLegGait);
      sampleBlendedGait((uL + 0.5) % 1, 0, 0.85, _rightLegGait);
      const fadeWalk = 1 - settleRot * 0.85;
      this.valatine.pelvisGroup.position.y = 0.45 - Math.cos(4 * Math.PI * uL) * 0.02 * fadeWalk;
      this.valatine.pelvisGroup.rotation.x = 0;
      this.valatine.bodyGroup.rotation.x = 0.04 * fadeWalk;
      this.valatine.leftLegPivot.rotation.x = _leftLegGait.hip * fadeWalk;
      this.valatine.leftKneePivot.rotation.x = _leftLegGait.knee * fadeWalk;
      this.valatine.leftAnklePivot.rotation.x = _leftLegGait.ankle * fadeWalk;
      this.valatine.rightLegPivot.rotation.x = _rightLegGait.hip * fadeWalk;
      this.valatine.rightKneePivot.rotation.x = _rightLegGait.knee * fadeWalk;
      this.valatine.rightAnklePivot.rotation.x = _rightLegGait.ankle * fadeWalk;
      this.valatine.leftArmPivot.rotation.set(-_leftLegGait.hip * 0.65 * fadeWalk, 0, -0.09);
      this.valatine.rightArmPivot.rotation.set(-_rightLegGait.hip * 0.65 * fadeWalk, 0, 0.09);
      this.valatine.leftForearmPivot.rotation.set(-0.2, 0, 0);
      this.valatine.rightForearmPivot.rotation.set(-0.2, 0, 0);
      this.animateHair(elapsed, 2.5);
    } else if (t < 8.35) {
      // Stage D (7.55..8.35s): Reach out, grab the glass door's handle, and press the lever down!
      const reachMix = THREE.MathUtils.smoothstep(t, 7.55, 7.92);
      const pressWave = Math.sin(THREE.MathUtils.clamp((t - 7.9) / 0.42, 0, 1) * Math.PI);
      this.playerPos.set(handleStopX, islandWorld.groundHeightAt(handleStopX, handleStopZ), handleStopZ);
      this.facingAngle = Math.PI / 2;

      this.valatine.pelvisGroup.position.y = 0.45;
      this.valatine.bodyGroup.rotation.x = 0.08 * reachMix;
      this.valatine.bodyGroup.rotation.y = -0.14 * reachMix;
      this.valatine.leftLegPivot.rotation.x = 0;
      this.valatine.rightLegPivot.rotation.x = 0;
      this.valatine.leftKneePivot.rotation.x = 0;
      this.valatine.rightKneePivot.rotation.x = 0;
      this.valatine.leftAnklePivot.rotation.x = 0;
      this.valatine.rightAnklePivot.rotation.x = 0;
      this.valatine.rightArmPivot.rotation.set(-1.18 * reachMix + pressWave * 0.12, -0.08 * reachMix, 0.06);
      this.valatine.rightForearmPivot.rotation.set(-0.26 * reachMix, 0, 0);
      this.valatine.leftArmPivot.rotation.set(0.05, 0, -0.09);

      door.handlePivot.rotation.x = -0.52 * pressWave;
      this.animateHair(elapsed, 1.8);
    } else {
      // Stage E (8.35..9.35s): Glass door swings wide open and Valatine steps inside
      const openMix = THREE.MathUtils.smoothstep(t, 8.35, 9.05);
      const stepMix = THREE.MathUtils.smoothstep(t, 8.5, 9.32);
      door.handlePivot.rotation.x = 0;
      door.doorLeafGroup.rotation.y = 1.65 * openMix;

      this.playerPos.x = THREE.MathUtils.lerp(handleStopX, passX, stepMix);
      this.playerPos.z = THREE.MathUtils.lerp(handleStopZ, passZ, stepMix);
      this.playerPos.y = islandWorld.groundHeightAt(this.playerPos.x, this.playerPos.z);
      this.facingAngle = Math.PI / 2;

      this.animRunPhase += 6.2 * dt;
      const uL = (this.animRunPhase / (Math.PI * 2)) % 1;
      sampleBlendedGait(uL, 0, 0.85, _leftLegGait);
      sampleBlendedGait((uL + 0.5) % 1, 0, 0.85, _rightLegGait);
      this.valatine.pelvisGroup.position.y = 0.45 - Math.cos(4 * Math.PI * uL) * 0.02;
      this.valatine.bodyGroup.rotation.set(0.06, 0, 0);
      this.valatine.leftLegPivot.rotation.x = _leftLegGait.hip;
      this.valatine.leftKneePivot.rotation.x = _leftLegGait.knee;
      this.valatine.leftAnklePivot.rotation.x = _leftLegGait.ankle;
      this.valatine.rightLegPivot.rotation.x = _rightLegGait.hip;
      this.valatine.rightKneePivot.rotation.x = _rightLegGait.knee;
      this.valatine.rightAnklePivot.rotation.x = _rightLegGait.ankle;
      this.valatine.leftArmPivot.rotation.set(-_leftLegGait.hip * 0.65, 0, -0.09);
      this.valatine.rightArmPivot.rotation.set(
        THREE.MathUtils.lerp(-1.12, -_rightLegGait.hip * 0.65, stepMix),
        0,
        0.09,
      );
      this.valatine.rightForearmPivot.rotation.set(-0.22, 0, 0);
      this.animateHair(elapsed, 2.8);

      if (t >= 9.35) {
        this.setupPhase('portal_transition');
        return;
      }
    }

    this.valatine.root.position.copy(this.playerPos);
    this.valatine.root.rotation.set(0, this.facingAngle, 0);
    this.syncCutsceneRainUmbrella(this.valatine, elapsed, t >= 4.2);
    this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);

    // Camera framing: medium 3/4 shot showing sudden door + startled fall, then close-up on handle grab
    if (t < 6.2) {
      _camTargetPos.set(recoilX - 1.35, doorTerrainY + 1.68, recoilZ + 3.45);
      _camLookTarget.set((recoilX + 20.0) * 0.5, doorTerrainY + 1.15, recoilZ * 0.45);
    } else {
      _camTargetPos.set(17.25, doorTerrainY + 1.72, 2.25);
      _camLookTarget.set(19.75, doorTerrainY + 1.12, 0.24);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.2, dt);
    _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 4.6, dt);
    _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 4.6, dt);
    _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 4.6, dt);
    this.camera.lookAt(_camLookCurrent);
  }

  private updateDynamicWeather(elapsed: number, dt: number, advanceWeather: boolean): void {
    if (this.isRainDisabled()) {
      this.clearAllRainImmediately();
      this.footstepEffects?.update(dt);
      return;
    }
    const isForestZone = this.phase === 'whispering_forest' || this.phase === 'forest_arrival';
    if (advanceWeather) {
      if (isForestZone) {
        // Non-stop torrential storm rain in Whispering Forest
        this.weatherIsRaining = true;
        this.weatherTimer = 60;
      } else {
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0) {
          this.weatherIsRaining = !this.weatherIsRaining;
          this.weatherTimer = this.weatherIsRaining
            ? 36 + Math.random() * 14
            : 130 + Math.random() * 70;
        }
      }

      const targetRain = this.weatherIsRaining ? 1.0 : 0.0;
      const rainRampSpeed = isForestZone && this.weatherIsRaining ? 1.35 : this.weatherIsRaining ? 0.55 : 0.9;
      this.rainMix = THREE.MathUtils.damp(
        this.rainMix,
        targetRain,
        rainRampSpeed,
        dt,
      );

      // Gather & blacken clouds before rainfall starts, holding heavy storm clouds in Whispering Forest
      const anticipationWindow = isForestZone ? 10.0 : 22.0;
      const preRainAnticipation =
        !this.weatherIsRaining && this.weatherTimer < anticipationWindow
          ? THREE.MathUtils.smoothstep(anticipationWindow - this.weatherTimer, 0.0, anticipationWindow - 1.5)
          : 0.0;
      const targetStormCloud = this.weatherIsRaining
        ? 1.0
        : Math.max(preRainAnticipation, this.rainMix, isForestZone ? 0.42 : 0.0);
      this.stormCloudMix = THREE.MathUtils.damp(
        this.stormCloudMix,
        targetStormCloud,
        this.weatherIsRaining || preRainAnticipation > 0.05 ? 1.35 : 0.72,
        dt,
      );

      if (this.weatherIsRaining) {
        this.rainStoppedElapsed = 0;
        this.rainAccumTime += dt;
        const puddleFillRate = isForestZone ? 0.28 : 0.14;
        if (this.rainAccumTime > 0.5) {
          this.puddleLevel = Math.min(1.0, this.puddleLevel + dt * puddleFillRate * Math.max(0.5, this.rainMix));
        }
        this.dripMix = THREE.MathUtils.damp(
          this.dripMix,
          this.rainMix > 0.2 ? 1.0 : this.rainMix * 2.5,
          2.0,
          dt,
        );
      } else {
        this.rainStoppedElapsed += dt;
        if (this.rainStoppedElapsed < 3.0 && this.rainAccumTime > 1.0) {
          // Keep roof/shop/tree drips going briefly after rain stops, then stop completely at 3.0s
          const fadeOut = 1.0 - THREE.MathUtils.smoothstep(this.rainStoppedElapsed, 2.2, 3.0);
          this.dripMix = Math.min(this.dripMix, fadeOut);
        } else {
          this.dripMix = 0;
        }
        if (this.rainStoppedElapsed >= 15.0) {
          // Puddles evaporate completely 15 seconds after rain stops
          this.puddleLevel = 0;
          this.rainAccumTime = 0;
        } else if (this.puddleLevel > 0) {
          const rem = Math.max(0.05, 15.0 - this.rainStoppedElapsed);
          this.puddleLevel = Math.max(0, this.puddleLevel - (this.puddleLevel / rem) * dt);
        }
      }

      // Dynamic wet grass (during rain) & wet sand (shortly after rain begins), reverting 15s after rain ends
      let nextGrassWet = this.rainGrassWet;
      let nextSandWet = this.rainSandWet;
      if (this.weatherIsRaining || this.rainMix > 0.25) {
        this.rainDryRevertTimer = 0;
        this.rainWetAccum += dt;
        if (this.rainMix > 0.22 || this.rainWetAccum > 0.45) {
          nextGrassWet = true;
        }
        if (this.rainWetAccum >= 2.2) {
          nextSandWet = true;
        }
      } else {
        this.rainWetAccum = 0;
        if (this.rainGrassWet || this.rainSandWet) {
          this.rainDryRevertTimer += dt;
          if (this.rainDryRevertTimer >= 15.0) {
            nextGrassWet = false;
            nextSandWet = false;
          }
        }
      }
      if (nextGrassWet !== this.rainGrassWet || nextSandWet !== this.rainSandWet) {
        this.rainGrassWet = nextGrassWet;
        this.rainSandWet = nextSandWet;
        this.islandWorld?.setRainSurfaceWetness(nextGrassWet, nextSandWet);
        this.openWorld?.setRainSurfaceWetness(nextGrassWet, nextSandWet);
        this.sailorMeadowWorld?.setRainSurfaceWetness(nextGrassWet, nextSandWet);
        this.whisperingForestWorld?.setRainSurfaceWetness(nextGrassWet, nextSandWet);
      }
    }

    if (isForestZone && (this.rainMix > 0.35 || this.stormCloudMix > 0.72)) {
      this.forestThunderTimer -= dt;
      if (this.forestThunderTimer <= 0) {
        this.forestThunderTimer = 6.0 + Math.random() * 8.0;
        this.forestLightningFlash = 1.0;
        this.audio.playThunder();
      }
    }
    this.forestLightningFlash = Math.max(0, this.forestLightningFlash - dt * 3.8);

    const isIslandWorld =
      this.phase === 'island_wake' ||
      this.phase === 'island' ||
      this.phase === 'door_discovery' ||
      this.phase === 'portal_transition';
    const isMeadowWorld = this.phase === 'sailor_meadow' || this.phase === 'airship_repair_cutscene';
    const isForestWorld = this.phase === 'whispering_forest' || this.phase === 'forest_arrival';
    const canShowSeaRipples =
      this.rainEffectsEnabled &&
      (isIslandWorld ||
        isMeadowWorld ||
        isForestWorld ||
        this.phase === 'open_world' ||
        this.phase === 'ending');
    const seaWaterLevel = isIslandWorld ? -0.88 : -0.35;
    const seaTerrainHeight = isIslandWorld
      ? (this.islandWorld?.groundHeightAt ?? (() => 0))
      : isMeadowWorld && this.sailorMeadowWorld
        ? this.sailorMeadowWorld.groundHeightAt
        : isForestWorld && this.whisperingForestWorld
          ? this.whisperingForestWorld.groundHeightAt
          : (this.openWorld?.groundHeightAt ?? (() => 0));
    const isCoveredOverWater = isIslandWorld || isForestWorld
      ? undefined
      : isMeadowWorld
        ? (x: number, z: number) =>
            (Math.abs(x) <= 3.7 && z >= 14.8 && z <= 76.7) ||
            (Math.abs(z - 31) <= 1.9 && Math.abs(x) <= 14.6) ||
            (Math.abs(z - 47) <= 1.9 && Math.abs(x) <= 17.6) ||
            (Math.abs(z - 63) <= 1.9 && Math.abs(x) <= 14.6)
        : (x: number, z: number) => Math.abs(x - 42.0) <= 1.85 && z >= 12.0 && z <= 24.4;

    const seaSurfaceHeight = isIslandWorld
      ? (this.islandWorld?.surfaceHeightAt ?? (() => 0))
      : isMeadowWorld && this.sailorMeadowWorld
        ? this.sailorMeadowWorld.surfaceHeightAt
        : isForestWorld && this.whisperingForestWorld
          ? this.whisperingForestWorld.surfaceHeightAt
          : (this.openWorld?.surfaceHeightAt ?? (() => 0));
    const isIndoors = this.insideRestaurant || this.insideCafe || this.insideMikeHouse;
    const forestRainBlockedAt =
      isForestWorld && this.whisperingForestWorld
        ? this.whisperingForestWorld.isRainBlockedAt
        : undefined;
    const forestWaterLevelAt =
      isForestWorld && this.whisperingForestWorld
        ? (x: number, z: number) =>
            this.whisperingForestWorld!.isSwampAt(x, z) ? 1.05 : -0.35
        : undefined;
    this.rainParticles.update(
      elapsed,
      dt,
      isIndoors ? 0 : this.rainMix,
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      canShowSeaRipples && !isIndoors ? seaWaterLevel : undefined,
      canShowSeaRipples && !isIndoors ? seaTerrainHeight : undefined,
      Math.cos(this.camYaw),
      Math.sin(this.camYaw),
      isCoveredOverWater,
      canShowSeaRipples && !isIndoors ? seaSurfaceHeight : undefined,
      isForestWorld ? 3.6 : 1.0,
      forestRainBlockedAt,
      forestWaterLevelAt,
    );
    this.footstepEffects?.update(dt);
    const rainAudioLevel = isIndoors
      ? this.rainMix * 0.18
      : Math.min(1.0, this.rainMix * (isForestWorld ? 1.18 : 1.0));
    this.audio.setRainIntensity(rainAudioLevel);
  }

  private updateDayNightAtmosphere(elapsed: number, dt: number, advanceClock: boolean): void {
    const isIsland =
      this.phase === 'island_wake' ||
      this.phase === 'island' ||
      this.phase === 'door_discovery' ||
      this.phase === 'portal_transition';

    if (advanceClock) {
      if (this.dayNightCycleEnabled) {
        // 20-minute smooth full 24-hour cycle (24 hours / 1200s) for relaxed long days and nights
        this.timeOfDay = (this.timeOfDay + (dt * 24) / 1200) % 24;
      } else {
        const settleTarget = this.manualLockedTime ?? 13.0;
        const diff = settleTarget - this.timeOfDay;
        if (Math.abs(diff) > 0.01) {
          this.timeOfDay += diff * (1 - Math.exp(-3.5 * dt));
        } else {
          this.timeOfDay = settleTarget;
        }
      }
    }

    const h = this.timeOfDay;
    // Rotate moon state per night: some nights have no moon (very dark), others half or full moon!
    if (h >= 7.5 && h < 16.5) {
      this.wasEveningForMoon = false;
    } else if (h >= 17.5 && !this.wasEveningForMoon) {
      this.wasEveningForMoon = true;
      const moonPattern: readonly ('none' | 'half' | 'full')[] = [
        'half',
        'none',
        'full',
        'none',
        'half',
        'full',
        'none',
      ];
      this.moonMode = moonPattern[this.nightCount % moonPattern.length];
      this.nightCount += 1;
    }

    // Solar angle: 06:00 sunrise (+E), 12:00 scenic elevation (+Y), 18:00 sunset (-W), 00:00 nadir
    const sunAngle = ((h - 6.0) / 24.0) * Math.PI * 2;
    const sunY = Math.sin(sunAngle) * 0.56;
    const sunX = Math.cos(sunAngle) * 0.86;
    const sunZ = -0.58;

    if (sunY >= -0.06) {
      this.sunWorldDir.set(sunX, Math.max(0.08, sunY), sunZ).normalize();
    } else {
      // Night moonlight comes gently from the opposite celestial arc
      this.sunWorldDir.set(-sunX * 0.85, Math.max(0.24, -sunY * 1.15), 0.48).normalize();
    }

    // Atmosphere phase weights
    const morningClear = THREE.MathUtils.smoothstep(h, 5.0, 7.2);
    const eveningDark = THREE.MathUtils.smoothstep(h, 18.4, 20.6);
    const nightMix = THREE.MathUtils.clamp(1.0 - morningClear + eveningDark, 0, 1);
    this.currentNightMix = nightMix;

    const dawnBell =
      THREE.MathUtils.smoothstep(h, 4.9, 6.2) * (1 - THREE.MathUtils.smoothstep(h, 6.4, 8.6));
    const sunsetBell =
      THREE.MathUtils.smoothstep(h, 16.5, 18.2) * (1 - THREE.MathUtils.smoothstep(h, 18.5, 20.5));

    const baseBg = isIsland ? _skyBgIsland : _skyBgOpen;
    const baseZenith = isIsland ? _zenithIsland : _zenithOpen;
    const baseHorizon = isIsland ? _horizonIsland : _horizonOpen;
    const rMix = this.rainMix;

    _tmpBgTarget.copy(baseBg).lerp(_bgDawn, dawnBell).lerp(_bgSunset, sunsetBell).lerp(_bgNight, nightMix);
    _tmpZenithTarget
      .copy(baseZenith)
      .lerp(_zenithDawn, dawnBell)
      .lerp(_zenithSunset, sunsetBell)
      .lerp(_zenithNight, nightMix);
    _tmpHorizonTarget
      .copy(baseHorizon)
      .lerp(_horizonDawn, dawnBell)
      .lerp(_horizonSunset, sunsetBell)
      .lerp(_horizonNight, nightMix);

    if (rMix > 0.005) {
      _tmpBgTarget.lerp(nightMix > 0.5 ? _bgOvercastNight : _bgOvercastDay, rMix * 0.72);
      _tmpZenithTarget.lerp(nightMix > 0.5 ? _zenithOvercastNight : _zenithOvercastDay, rMix * 0.78);
      _tmpHorizonTarget.lerp(nightMix > 0.5 ? _horizonOvercastNight : _horizonOvercastDay, rMix * 0.75);
    }

    _tmpSunTarget
      .copy(_sunOpen)
      .lerp(_sunDawn, dawnBell)
      .lerp(_sunSunset, sunsetBell)
      .lerp(_moonNight, nightMix);

    const blend = advanceClock ? 1 - Math.exp(-3.5 * Math.max(dt, 0.016)) : 1.0;
    _skyBgCurrent.lerp(_tmpBgTarget, blend);
    this.scene.background = _skyBgCurrent;
    this.fog.color.copy(_skyBgCurrent);
    const presetFogScale =
      this.graphicsQuality === 'medium'
        ? 2.45
        : this.graphicsPreset === 'high' && this.grassDetail === 'high'
          ? 0.44
          : 1.0;
    this.fog.density =
      (isIsland ? 0.0085 : 0.0042) *
      presetFogScale *
      (1.0 + nightMix * 0.24) *
      (1.0 + rMix * 0.85);

    this.skyUniforms.uTopColor.value.lerp(_tmpZenithTarget, blend);
    this.skyUniforms.uHorizonColor.value.lerp(_tmpHorizonTarget, blend);
    this.skyUniforms.uBottomColor.value.copy(this.skyUniforms.uTopColor.value);
    this.skyUniforms.uSunColor.value.lerp(_tmpSunTarget, blend);
    this.skyUniforms.uSunDir.value.copy(this.sunWorldDir);
    this.skyUniforms.uSunGlow.value = THREE.MathUtils.lerp(0.82, 0.56, nightMix) * (1 - rMix * 0.65);
    this.skyUniforms.uNightMix.value = nightMix;
    this.skyUniforms.uMoonMode.value =
      this.moonMode === 'full' ? 1.0 : this.moonMode === 'half' ? 0.5 : 0.0;
    this.skyUniforms.uRainMix.value = rMix;
    this.skyUniforms.uTime.value = elapsed;

    // 3-Point Rig & IBL intensity balance: genuinely dark on moonless nights, illuminated when Half/Full moon rises
    const q = this.lightQualityScale;
    const moonIllum =
      (this.moonMode === 'full' ? 1.0 : this.moonMode === 'half' ? 0.52 : 0.0) *
      (1 - rMix * 0.65);
    const nightHemi = THREE.MathUtils.lerp(0.11, 0.28, moonIllum);
    const nightKey = THREE.MathUtils.lerp(0.07, 0.60, moonIllum);
    const nightRim = THREE.MathUtils.lerp(0.09, 0.26, moonIllum);
    const nightEnv = THREE.MathUtils.lerp(0.09, 0.24, moonIllum);

    _tmpHemiSky
      .copy(_hemiSkyDay)
      .lerp(_hemiSkySunset, Math.max(dawnBell * 0.7, sunsetBell))
      .lerp(_hemiSkyNight, nightMix);
    _tmpHemiGround.copy(_hemiGroundDay).lerp(_hemiGroundNight, nightMix);
    this.hemiLight.color.lerp(_tmpHemiSky, blend);
    this.hemiLight.groundColor.lerp(_tmpHemiGround, blend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.68, nightHemi, nightMix) * q * (1 - rMix * 0.20);

    _tmpKeyColor
      .copy(_keyDay)
      .lerp(_keyDawn, dawnBell)
      .lerp(_keySunset, sunsetBell)
      .lerp(_keyNight, nightMix);
    this.keyLight.color.lerp(_tmpKeyColor, blend);
    const rtxSunBoost = this.sunRaysEnabled ? 1.0 + (1.0 - nightMix) * 0.14 : 1.0;
    const lightningBoost = this.forestLightningFlash;
    if (lightningBoost > 0.01) {
      this.keyLight.color.lerp(_lightningKeyColor, lightningBoost * 0.85);
      this.skyUniforms.uHorizonColor.value.lerp(_lightningHorizonColor, lightningBoost * 0.45);
    }
    this.keyLight.intensity =
      THREE.MathUtils.lerp(1.45, nightKey, nightMix) * q * rtxSunBoost * (1 - rMix * 0.45) +
      lightningBoost * 4.4 * q;

    _tmpRimColor
      .copy(_rimDay)
      .lerp(_rimSunset, Math.max(dawnBell * 0.5, sunsetBell))
      .lerp(_rimNight, nightMix);
    this.rimLight.color.lerp(_tmpRimColor, blend);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.52, nightRim, nightMix) * q * (1 - rMix * 0.25);

    const clearEnv = THREE.MathUtils.lerp(this.sunRaysEnabled ? 0.78 : 0.62, nightEnv, nightMix);
    const rainChromeEnv = THREE.MathUtils.lerp(1.52, 0.56, nightMix);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(clearEnv, rainChromeEnv, rMix);

    if ((this.insideRestaurant || this.insideCafe || this.insideMikeHouse) && this.phase === 'sailor_meadow') {
      _skyBgCurrent.setHex(0x1b0e07);
      this.scene.background = _skyBgCurrent;
      this.fog.color.copy(_skyBgCurrent);
      this.fog.density = 0.0022;
      this.hemiLight.color.setHex(0xffd29a);
      this.hemiLight.groundColor.setHex(0x4a2815);
      this.hemiLight.intensity = 0.65;
      this.keyLight.color.setHex(0xffcb85);
      this.keyLight.intensity = 0.28;
      this.rimLight.color.setHex(0xffb45c);
      this.rimLight.intensity = 0.16;
      this.scene.environmentIntensity = 0.30;
      return;
    }

    const forestDarkMix =
      this.phase === 'whispering_forest'
        ? 1.0
        : this.phase === 'forest_arrival'
          ? THREE.MathUtils.smoothstep(this.forestArrivalTimer, 5.2, 11.2)
          : 0.0;

    if (forestDarkMix > 0.001) {
      _skyBgCurrent.lerp(_bgPitchForest, forestDarkMix);
      this.scene.background = _skyBgCurrent;
      this.fog.color.copy(_skyBgCurrent);
      this.fog.density = THREE.MathUtils.lerp(this.fog.density, 0.0155, forestDarkMix);

      this.skyUniforms.uTopColor.value.lerp(_zenithPitchForest, forestDarkMix);
      this.skyUniforms.uHorizonColor.value.lerp(_horizonPitchForest, forestDarkMix);
      this.skyUniforms.uBottomColor.value.copy(this.skyUniforms.uTopColor.value);
      this.skyUniforms.uNightMix.value = Math.max(this.skyUniforms.uNightMix.value, forestDarkMix);
      this.skyUniforms.uMoonMode.value = THREE.MathUtils.lerp(
        this.skyUniforms.uMoonMode.value,
        0.0,
        forestDarkMix,
      );
      this.skyUniforms.uSunGlow.value = THREE.MathUtils.lerp(
        this.skyUniforms.uSunGlow.value,
        0.05,
        forestDarkMix,
      );

      this.hemiLight.color.lerp(_hemiSkyPitchForest, forestDarkMix);
      this.hemiLight.groundColor.lerp(_hemiGroundPitchForest, forestDarkMix);
      this.hemiLight.intensity = THREE.MathUtils.lerp(
        this.hemiLight.intensity,
        0.055 * q,
        forestDarkMix,
      );
      this.keyLight.intensity = THREE.MathUtils.lerp(
        this.keyLight.intensity,
        (0.032 + lightningBoost * 4.8) * q,
        forestDarkMix,
      );
      this.rimLight.intensity = THREE.MathUtils.lerp(
        this.rimLight.intensity,
        0.065 * q,
        forestDarkMix,
      );
      this.scene.environmentIntensity = THREE.MathUtils.lerp(
        this.scene.environmentIntensity,
        0.065,
        forestDarkMix,
      );
    }

    const warmTownGlow = THREE.MathUtils.clamp(nightMix * 0.98 + sunsetBell * 0.68 + dawnBell * 0.45, 0, 1);
    this.openWorld?.setNightFactor(warmTownGlow);
    this.islandWorld?.setNightFactor(warmTownGlow);
    this.sailorMeadowWorld?.setNightFactor(warmTownGlow);
    this.whisperingForestWorld?.setNightFactor(Math.max(warmTownGlow, forestDarkMix));
  }

  private updateHilltopArrival(elapsed: number, dt: number): void {
    this.hilltopTimer += dt;
    const t = this.hilltopTimer;
    this.updateDynamicWeather(elapsed, dt, false);
    this.updateDayNightAtmosphere(elapsed, dt, false);
    const openWorld = this.openWorld;
    if (!openWorld) return;
    openWorld.update(
      elapsed,
      dt,
      this.playerPos.x,
      this.playerPos.z,
      undefined,
      this.rainMix,
      this.rainEffectsEnabled ? this.puddleLevel : 0,
      this.dripMix,
      0,
      1,
      this.stormCloudMix,
    );

    const door = openWorld.arrivalDoor;

    // 1. Behind Valatine, the glass door swings shut and vanishes (0.55..1.95s)
    if (t < 1.25) {
      const closeMix = THREE.MathUtils.smoothstep(t, 0.55, 1.25);
      door.doorLeafGroup.rotation.y = THREE.MathUtils.lerp(1.65, 0, closeMix);
      door.root.scale.setScalar(1);
      door.root.visible = true;
    } else if (t < 1.95) {
      const vanishMix = THREE.MathUtils.smoothstep(t, 1.25, 1.95);
      door.doorLeafGroup.rotation.y = 0;
      const sc = Math.max(0.01, 1 - vanishMix);
      door.root.scale.set(sc, sc, sc);
      door.root.visible = sc > 0.03;
    } else {
      door.root.visible = false;
    }

    // 2. Valatine walks forward from doorway (-1.3) onto High Hilltop overlook (5.0)
    const walkT = THREE.MathUtils.smoothstep(t, 0.1, 3.3);
    const vx = THREE.MathUtils.lerp(-1.3, 5.0, walkT);
    const vy = openWorld.groundHeightAt(vx, 0);
    this.playerPos.set(vx, vy, 0);
    this.facingAngle = Math.PI / 2;
    this.valatine.root.position.copy(this.playerPos);
    this.valatine.root.rotation.set(0, this.facingAngle, 0);
    this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);

    if (t < 3.35) {
      const settle = 1 - THREE.MathUtils.smoothstep(t, 3.0, 3.35);
      this.animRunPhase += 6.2 * dt;
      const uL = (this.animRunPhase / (Math.PI * 2)) % 1;
      sampleBlendedGait(uL, 0, 0.85, _leftLegGait);
      sampleBlendedGait((uL + 0.5) % 1, 0, 0.85, _rightLegGait);
      this.valatine.pelvisGroup.position.y = 0.45 - Math.cos(4 * Math.PI * uL) * 0.02 * settle;
      this.valatine.bodyGroup.rotation.x = 0.04 * settle;
      this.valatine.leftLegPivot.rotation.x = _leftLegGait.hip * settle;
      this.valatine.leftKneePivot.rotation.x = _leftLegGait.knee * settle;
      this.valatine.leftAnklePivot.rotation.x = _leftLegGait.ankle * settle;
      this.valatine.rightLegPivot.rotation.x = _rightLegGait.hip * settle;
      this.valatine.rightKneePivot.rotation.x = _rightLegGait.knee * settle;
      this.valatine.rightAnklePivot.rotation.x = _rightLegGait.ankle * settle;
      this.valatine.leftArmPivot.rotation.set(-_leftLegGait.hip * 0.65 * settle, 0, -0.09);
      this.valatine.rightArmPivot.rotation.set(-_rightLegGait.hip * 0.65 * settle, 0, 0.09);
      this.valatine.headGroup.rotation.set(0, 0, 0);
    } else {
      this.resetCharacterPose(this.valatine);
      this.valatine.headGroup.rotation.set(0.08, Math.sin((t - 3.35) * 0.9) * 0.14, 0);
    }
    this.syncCutsceneRainUmbrella(this.valatine, elapsed, true);
    this.animateHair(elapsed, 2.4);

    // Story beats: "Vay canına..." on hilltop -> sudden cut to Yaşam Sahili & Yaşam Kasabası!
    if (t >= 3.25 && this.hilltopBeatStage < 1) {
      const tLoc = getLocale(this.language);
      this.hilltopBeatStage = 1;
      this.showStoryBeat(tLoc.story.highHillTitle, tLoc.story.wow, tLoc.story.valatine, 1.8);
    } else if (t >= 4.35 && this.hilltopBeatStage < 2) {
      const tLoc = getLocale(this.language);
      this.hilltopBeatStage = 2;
      this.showStoryBeat(
        tLoc.story.townArrivalTitle,
        tLoc.story.townArrivalText,
        tLoc.story.valatine,
        5.8,
      );
      // Sudden camera cut straight out over Yaşam Sahili beach and the giant mushroom town
      this.camera.position.set(27.0, 9.8, 22.5);
      _camLookCurrent.set(50.0, 3.2, -1.0);
      this.camera.lookAt(_camLookCurrent);
    }

    if (t < 4.35) {
      // Hilltop framing showing door vanishing behind her -> overlook vista ahead
      const lookMix = THREE.MathUtils.smoothstep(t, 2.2, 4.2);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-4.2, 2.1, lookMix),
        vy + THREE.MathUtils.lerp(1.85, 2.15, lookMix),
        THREE.MathUtils.lerp(2.1, 2.45, lookMix),
      );
      _camLookTarget.set(
        THREE.MathUtils.lerp(1.5, 25.0, lookMix),
        vy + THREE.MathUtils.lerp(1.1, -1.5, lookMix),
        THREE.MathUtils.lerp(0, 2.2, lookMix),
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 3.6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 3.6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 3.6, dt);
      _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 4.0, dt);
      _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 4.0, dt);
      _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 4.0, dt);
      this.camera.lookAt(_camLookCurrent);
    } else if (t < 7.2) {
      // Sweep 1: Along Yaşam Sahili beach looking across palm trees, giant Cafe, Shops & Central Bee Monument
      const p = THREE.MathUtils.smoothstep(t, 4.35, 7.2);
      _camTargetPos.set(THREE.MathUtils.lerp(27.0, 52.0, p), THREE.MathUtils.lerp(9.8, 10.6, p), THREE.MathUtils.lerp(22.5, 19.5, p));
      _camLookTarget.set(THREE.MathUtils.lerp(42.0, 52.0, p), 3.4, THREE.MathUtils.lerp(1.0, -3.5, p));
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.5, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.5 * dt));
      this.camera.lookAt(_camLookCurrent);
    } else if (t < 9.5) {
      // Sweep 2: Pan across Central Bee Monument, Giant Mushroom Houses, Concert Venue & Winding Wooden Stairs
      const p = THREE.MathUtils.smoothstep(t, 7.2, 9.5);
      _camTargetPos.set(THREE.MathUtils.lerp(52.0, 68.0, p), THREE.MathUtils.lerp(10.6, 10.2, p), THREE.MathUtils.lerp(19.5, 8.5, p));
      _camLookTarget.set(THREE.MathUtils.lerp(52.0, 58.0, p), 3.6, THREE.MathUtils.lerp(-3.5, -11.0, p));
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.0, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.0 * dt));
      this.camera.lookAt(_camLookCurrent);
    } else {
      // Return smoothly up the winding wooden stairs to behind Valatine at (5.0, 7.4, 0)
      const p = THREE.MathUtils.smoothstep(t, 9.5, 11.2);
      _camTargetPos.set(THREE.MathUtils.lerp(24.0, -2.4, p), THREE.MathUtils.lerp(10.4, 11.3, p), THREE.MathUtils.lerp(7.5, 0, p));
      _camLookTarget.set(THREE.MathUtils.lerp(26.0, 6.1, p), THREE.MathUtils.lerp(4.0, 8.85, p), 0);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.2, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.5 * dt));
      this.camera.lookAt(_camLookCurrent);
    }

    if (t >= 11.35) {
      this.setupPhase('open_world');
    }
  }

  private updateGameplay(elapsed: number, dt: number): void {
    const isIsland = this.phase === 'island';
    const isMeadow = this.phase === 'sailor_meadow';
    const isForest = this.phase === 'whispering_forest';

    if (isIsland && !this.islandDoorAppeared && Math.hypot(this.playerPos.x - 19.4, this.playerPos.z) < 4.6) {
      this.setupPhase('door_discovery');
      return;
    }

    // Dynamic Weather (rain & puddle accumulation) + Sky, atmospheric dome, day-night cycle
    const meadowCutscene = isMeadow && this.isMeadowCutsceneActive();
    const forestCutscene =
      isForest &&
      Boolean(this.forestCaptureState?.active || this.ottoStoryStage !== 'none' || this.deathPrompt);
    const cutsceneActive =
      (!isIsland && !isMeadow && !isForest && this.isMiyaCutsceneActive()) ||
      meadowCutscene ||
      forestCutscene;
    const dressingMode = !cutsceneActive && this.activeMenu === 'shop' && !isIsland && !isForest;
    const freezeControl =
      cutsceneActive ||
      dressingMode ||
      this.repairActionTimer > 0 ||
      this.houseSleepFadeTimer > 0.3;
    if (this.forestDiscoveryTimer > 0) {
      this.forestDiscoveryTimer = Math.max(0, this.forestDiscoveryTimer - dt);
      if (this.forestDiscoveryTimer === 0 && this.forestDiscoveryAlert) {
        this.forestDiscoveryAlert = null;
        this.emitSnapshot(true);
      }
    }
    if (this.houseSleepFadeTimer > 0) {
      this.houseSleepFadeTimer = Math.max(0, this.houseSleepFadeTimer - dt);
      const u = 1 - this.houseSleepFadeTimer / 1.65;
      this.screenFade = u < 0.35 ? u / 0.35 : u < 0.65 ? 1 : (1 - u) / 0.35;
      if (this.pendingSleepMenuOpen && u >= 0.55) {
        this.pendingSleepMenuOpen = false;
        this.activeMenu = 'sleep';
        this.emitSnapshot(true);
      }
    } else if (!cutsceneActive && this.screenFade > 0) {
      this.screenFade = Math.max(0, this.screenFade - dt * 2.5);
    }
    this.updateDynamicWeather(elapsed, dt, !freezeControl);
    this.updateDayNightAtmosphere(elapsed, dt, true);

    // Optional keyboard / virtual camera rotation & persistent camera zoom
    const camTurnInput = freezeControl
      ? 0
      : (this.keys['KeyC'] || this.virtualInput.camRight ? 1 : 0) -
        (this.keys['KeyQ'] || this.virtualInput.camLeft ? 1 : 0);
    if (camTurnInput !== 0) {
      this.camYawTarget += camTurnInput * 2.1 * this.cameraSensitivity * dt;
    }

    const zoomDir = freezeControl
      ? 0
      : (this.keys['Minus'] || this.keys['NumpadSubtract'] || this.virtualInput.zoomOut ? 1 : 0) -
        (this.keys['Equal'] || this.keys['NumpadAdd'] || this.virtualInput.zoomIn ? 1 : 0);
    if (zoomDir !== 0) {
      this.setPersistentCameraDistance(this.userCamDist + zoomDir * 5.8 * dt);
    }

    // Smooth camera orbit angles & persistent zoom distance
    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.camYawTarget, 14, dt);
    this.camPitch = THREE.MathUtils.damp(this.camPitch, this.camPitchTarget, 14, dt);
    this.camDist = THREE.MathUtils.damp(this.camDist, this.camDistTarget, 10, dt);

    const droneControl = !freezeControl && this.cameraModeActive && this.cameraDroneMode;
    const freezePlayerMove = freezeControl || droneControl;

    // Input aggregation (3rd-person camera-relative keyboard + continuous analog stick)
    const rawKeyForward = freezeControl
      ? 0
      : (this.keys['KeyW'] || this.keys['ArrowUp'] || this.virtualInput.up ? 1 : 0) -
        (this.keys['KeyS'] || this.keys['ArrowDown'] || this.virtualInput.down ? 1 : 0);
    const rawKeyStrafe = freezeControl
      ? 0
      : (this.keys['KeyD'] || this.keys['ArrowRight'] || this.virtualInput.right ? 1 : 0) -
        (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.virtualInput.left ? 1 : 0);
    const rawAnalogY = freezeControl ? 0 : (this.virtualInput.moveY ?? 0);
    const rawAnalogX = freezeControl ? 0 : (this.virtualInput.moveX ?? 0);
    const rawForwardInput = rawKeyForward !== 0 ? rawKeyForward : rawAnalogY;
    const rawStrafeInput = rawKeyStrafe !== 0 ? rawKeyStrafe : rawAnalogX;

    const forwardInput = freezePlayerMove ? 0 : rawForwardInput;
    const strafeInput = freezePlayerMove ? 0 : rawStrafeInput;

    const isHungry =
      (this.phase === 'open_world' || this.phase === 'sailor_meadow' || this.phase === 'whispering_forest') &&
      this.hunger <= 30;
    const jumpHeld = !freezePlayerMove && !isHungry && Boolean(this.keys['Space'] || this.virtualInput.jump);
    const jumpPressed = jumpHeld && !this.prevJumpHeld;
    this.prevJumpHeld = jumpHeld;

    if (isHungry) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
    } else if (jumpPressed) {
      this.jumpBufferTimer = 0.14;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Transform input into camera-relative world XZ vector
    const fwdX = Math.cos(this.camYaw);
    const fwdZ = Math.sin(this.camYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const worldMoveX = fwdX * forwardInput + rightX * strafeInput;
    const worldMoveZ = fwdZ * forwardInput + rightZ * strafeInput;
    const len = Math.hypot(worldMoveX, worldMoveZ);
    const speedScale = Math.min(1, len);
    const normX = len > 0 ? worldMoveX / len : 0;
    const normZ = len > 0 ? worldMoveZ / len : 0;

    const isInTavern = isMeadow && this.insideRestaurant && Boolean(this.sailorMeadowWorld);
    const isInCafe = isMeadow && this.insideCafe && Boolean(this.sailorMeadowWorld);
    const isInMikeHouse = isMeadow && this.insideMikeHouse && Boolean(this.sailorMeadowWorld);
    const isIndoors = isInTavern || isInCafe || isInMikeHouse;
    const waterLevel = isIsland ? -0.88 : isIndoors ? -999 : -0.35;
    const terrainHeightAt = isIsland
      ? (this.islandWorld?.groundHeightAt ?? (() => 0))
      : isInTavern && this.sailorMeadowWorld
        ? this.sailorMeadowWorld.interiorGroundHeightAt
        : isInCafe && this.sailorMeadowWorld
          ? (x: number, z: number) => this.sailorMeadowWorld!.cafeGroundHeightAt(x, z, this.playerPos.y)
          : isInMikeHouse && this.sailorMeadowWorld
            ? (x: number, z: number) => this.sailorMeadowWorld!.mikeHouseGroundHeightAt(x, z, this.playerPos.y)
            : isMeadow && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.groundHeightAt
              : isForest && this.whisperingForestWorld
                ? this.whisperingForestWorld.groundHeightAt
                : (this.openWorld?.groundHeightAt ?? (() => 0));

    if (droneControl) {
      const dMoveX = fwdX * rawForwardInput + rightX * rawStrafeInput;
      const dMoveZ = fwdZ * rawForwardInput + rightZ * rawStrafeInput;
      const dLen = Math.hypot(dMoveX, dMoveZ);
      const dScale = Math.min(1, dLen);
      const dNormX = dLen > 0 ? dMoveX / dLen : 0;
      const dNormZ = dLen > 0 ? dMoveZ / dLen : 0;
      const droneUpInput =
        (this.keys['Space'] || this.virtualInput.droneUp ? 1 : 0) -
        (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.virtualInput.droneDown ? 1 : 0);
      const intOrig =
        isInTavern && this.sailorMeadowWorld
          ? this.sailorMeadowWorld.interiorOrigin
          : isInCafe && this.sailorMeadowWorld
            ? this.sailorMeadowWorld.cafeOrigin
            : isInMikeHouse && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.mikeHouseOrigin
              : null;
      const minDx = intOrig ? intOrig.x - 8.2 : isIsland ? -34 : isMeadow ? -155 : isForest ? -140 : -24;
      const maxDx = intOrig ? intOrig.x + 8.2 : isIsland ? 34 : isMeadow ? 155 : isForest ? 140 : 118;
      const minDz = intOrig ? intOrig.z - 8.2 : isIsland ? -34 : isMeadow ? -330 : isForest ? -145 : -44;
      const maxDz = intOrig ? intOrig.z + 8.2 : isIsland ? 34 : isMeadow ? 92 : isForest ? 130 : 56;
      this.dronePos.x = THREE.MathUtils.clamp(
        this.dronePos.x + dNormX * 12.5 * dScale * dt,
        minDx,
        maxDx,
      );
      this.dronePos.z = THREE.MathUtils.clamp(
        this.dronePos.z + dNormZ * 12.5 * dScale * dt,
        minDz,
        maxDz,
      );
      const droneMinY = Math.max(
        waterLevel + 0.45,
        terrainHeightAt(this.dronePos.x, this.dronePos.z) + 0.85,
      );
      const droneMaxY = intOrig ? intOrig.y + 5.2 : 56.0;
      this.dronePos.y = THREE.MathUtils.clamp(
        this.dronePos.y + droneUpInput * 8.0 * dt,
        droneMinY,
        droneMaxY,
      );
    }

    const preTerrainY = terrainHeightAt(this.playerPos.x, this.playerPos.z);
    const preWaterDepth = waterLevel - preTerrainY;
    const isInSwampPre =
      isForest && Boolean(this.whisperingForestWorld?.isSwampAt(this.playerPos.x, this.playerPos.z)) && this.playerPos.y <= preTerrainY + 0.35;
    const isCurrentlySwimming = preWaterDepth >= 0.68 && this.playerPos.y <= waterLevel - 0.52;
    const isCurrentlyWading = (!isCurrentlySwimming && preWaterDepth > 0.08 && this.playerPos.y <= waterLevel + 0.05) || isInSwampPre;

    const baseSpeed = isHungry
      ? isCurrentlySwimming
        ? 2.85
        : isCurrentlyWading
          ? 2.65
          : 2.75
      : isCurrentlySwimming
        ? 4.35
        : isCurrentlyWading
          ? (isInSwampPre ? 4.35 : 5.3)
          : 6.8;
    const targetVx = normX * baseSpeed * speedScale;
    const targetVz = normZ * baseSpeed * speedScale;

    const accel = isCurrentlySwimming ? 7.5 : this.grounded ? 14 : 8;
    if (freezePlayerMove) {
      this.playerVel.set(0, 0, 0);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accel, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accel, dt);
    }

    // Facing rotation (smooth turn toward movement direction + turn bank feedback)
    let turnStep = 0;
    if (dressingMode) {
      const spot = isForest && this.whisperingForestWorld
        ? this.whisperingForestWorld.treehouseDressingSpot
        : isMeadow && this.sailorMeadowWorld
          ? this.sailorMeadowWorld.boutiqueDressingSpot
          : this.openWorld?.boutiqueDressingSpot;
      if (spot) {
        const targetYaw = spot.faceYaw + this.dressingPreviewYaw;
        let diff = targetYaw - this.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facingAngle += diff * (1 - Math.exp(-14 * dt));
      }
    } else if (!cutsceneActive && !droneControl && len > 0.05) {
      const targetAngle = Math.atan2(normX, normZ);
      let diff = targetAngle - this.facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turnStep = diff * (1 - Math.exp(-14 * dt));
      this.facingAngle += turnStep;
    }
    const turnRate = dt > 0.0001 ? turnStep / dt : 0;

    // Jump & Double Jump (or playful water splash hop while swimming)
    if (this.grounded || isCurrentlySwimming) {
      this.coyoteTimer = 0.12;
      this.jumpsRemaining = 2;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (!freezePlayerMove && !isHungry && this.jumpBufferTimer > 0) {
      if (isCurrentlySwimming) {
        this.playerVel.y = 5.4;
        this.jumpBufferTimer = 0;
        this.jumpsRemaining = 1;
        this.audio.playJump();
      } else if (this.coyoteTimer > 0) {
        this.playerVel.y = 8.4;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpsRemaining = 1;
        this.audio.playJump();
      } else if (this.jumpsRemaining > 0) {
        this.playerVel.y = 7.6;
        this.jumpsRemaining -= 1;
        this.jumpBufferTimer = 0;
        this.audio.playJump();
      }
    }

    // Buoyancy in deep water vs gravity/scarf-glide in air
    const gliding = !freezePlayerMove && !this.grounded && !isCurrentlySwimming && this.playerVel.y < 0 && jumpHeld;
    if (freezeControl) {
      this.playerVel.y = 0;
    } else if (isCurrentlySwimming) {
      const floatY = waterLevel - 0.80 + Math.sin(elapsed * 2.5) * 0.035;
      if (this.playerPos.y <= floatY + 0.18 && this.playerVel.y <= 1.2) {
        const targetBuoyVy = (floatY - this.playerPos.y) * 8.5;
        this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, targetBuoyVy, 12, dt);
      } else {
        this.playerVel.y -= 15.0 * dt;
      }
    } else {
      const gravity = gliding ? 7.5 : 22.0;
      this.playerVel.y -= gravity * dt;
      if (gliding && this.playerVel.y < -2.4) this.playerVel.y = -2.4;
    }

    // Update world animations, Bee-Folk villagers, coastal seagull calls & live concert music
    if (isIsland) {
      this.islandWorld?.update(elapsed, this.stormCloudMix, this.currentNightMix);
      this.nearbyNpcChat = null;
    } else if (isMeadow && this.sailorMeadowWorld) {
      this.sailorMeadowWorld.update(
        elapsed,
        dt,
        this.playerPos.x,
        this.playerPos.z,
        this.rainMix,
        this.rainEffectsEnabled ? this.puddleLevel : 0,
        this.dripMix,
        fwdX,
        fwdZ,
        this.stormCloudMix,
        this.timeOfDay,
      );
      this.nearbyNpcChat = null;
      this.seagullSoundTimer -= dt;
      if (this.seagullSoundTimer <= 0) {
        this.audio.playSeagullCall();
        this.seagullSoundTimer = 5.2 + Math.random() * 5.8;
      }
    } else if (isForest && this.whisperingForestWorld) {
      this.whisperingForestWorld.update(
        elapsed,
        dt,
        this.playerPos.x,
        this.playerPos.z,
        this.rainMix,
        this.rainEffectsEnabled ? this.puddleLevel : 0,
        this.dripMix,
        fwdX,
        fwdZ,
        this.stormCloudMix,
        this.timeOfDay,
        this.playerPos.y,
      );
      this.nearbyNpcChat = null;

      // Tribal capture drag cutscene OR Otto rescue cutscene OR Threat discovery alert
      if (this.forestCaptureState?.active) {
        const cap = this.forestCaptureState;
        cap.timer += dt;
        const tCap = cap.timer;
        const dragMix = THREE.MathUtils.smoothstep(tCap, 0.35, 2.35);
        const curX = THREE.MathUtils.lerp(cap.startX, cap.hutX, dragMix);
        const curZ = THREE.MathUtils.lerp(cap.startZ, cap.hutZ, dragMix);
        const curY = this.whisperingForestWorld.groundHeightAt(curX, curZ);
        this.playerPos.set(curX, curY, curZ);
        this.facingAngle = Math.atan2(cap.hutX - cap.startX, cap.hutZ - cap.startZ) + Math.PI;

        const vil = this.whisperingForestWorld.villagerActors[cap.villagerIdx];
        if (vil) {
          const vYaw = Math.atan2(cap.hutX - curX, cap.hutZ - curZ);
          vil.rig.root.position.set(curX - Math.sin(vYaw) * 0.72, curY, curZ - Math.cos(vYaw) * 0.72);
          vil.rig.root.rotation.y = vYaw;
          vil.rig.leftArmPivot.rotation.set(-1.15, 0, -0.2);
          vil.rig.rightArmPivot.rotation.set(-1.15, 0, 0.2);
        }

        if (tCap >= 2.0) {
          this.screenFade = Math.min(1, (tCap - 2.0) / 0.85);
        }
        if (tCap >= 2.95) {
          this.forestCaptureState = null;
          this.screenFade = 1;
          this.deathPrompt = { title: 'Öldün\nYeniden Dene', buttonLabel: 'OK' };
          this.syncHeldPropVisuals(false);
          this.emitSnapshot(true);
        }
      } else if (this.ottoStoryStage !== 'none') {
        this.ottoStoryTimer += dt;
        const st = this.ottoStoryTimer;
        const wf = this.whisperingForestWorld;
        const spot = wf.treehouseCabinSpot;

        if (this.ottoStoryStage === 'ask_who') {
          this.facingAngle = Math.atan2(
            wf.lookoutSpot.x - this.playerPos.x,
            wf.lookoutSpot.z - this.playerPos.z,
          );
          if (st >= 2.8) {
            this.ottoStoryStage = 'explaining';
            this.ottoStoryTimer = 0;
            this.activeStoryBeat = null;
            this.blackScreenText = 'Olayları anlatıyorsun...';
            this.blackScreenImage = null;
            this.screenFade = 1;
            this.emitSnapshot(true);
          }
        } else if (this.ottoStoryStage === 'explaining') {
          this.screenFade = 1;
          if (st >= 3.2) {
            this.ottoStoryStage = 'mile_shock';
            this.ottoStoryTimer = 0;
            this.blackScreenText = null;
            this.screenFade = 0;
            this.showStoryBeat(
              'Otto',
              'Ne?! Mile yaralı mı?! Hemen onu ağaç eve taşımalıyız!',
              'Otto',
              3.6,
            );
          }
        } else if (this.ottoStoryStage === 'mile_shock') {
          this.screenFade = 0;
          if (st >= 3.6) {
            this.ottoStoryStage = 'carry_image';
            this.ottoStoryTimer = 0;
            this.activeStoryBeat = null;
            this.screenFade = 1;
            this.blackScreenImage = '/assets/aistudio/290bfe9c-56b5-4f65-a2f2-c658a12bfe0e_2b756562.png';
            this.blackScreenText = "Mile'ı Otto ile beraber ağaç eve taşıyorsun...";
            this.emitSnapshot(true);
          }
        } else if (this.ottoStoryStage === 'carry_image') {
          this.screenFade = 1;
          if (st >= 15.0) {
            this.ottoStoryStage = 'cabin_day1';
            this.ottoStoryTimer = 0;
            this.blackScreenImage = null;
            this.blackScreenText = null;
            this.screenFade = 0;
            wf.setCabinRecoveryMode('resting');
            this.playerPos.set(spot.bedX + 0.35, spot.y, spot.bedZ + 1.08);
            this.facingAngle = Math.atan2(spot.bedX - this.playerPos.x, spot.bedZ - this.playerPos.z);
            this.playerVel.set(0, 0, 0);
            this.grounded = true;
            this.showStoryBeat(
              '1. Gün — Ağaç Ev',
              'Otto: "Yaralarını sardık, şimdi dinlenmesi gerek. Ben de şifalı otları hazırlıyorum."',
              'Otto',
              4.0,
            );
          }
        } else if (this.ottoStoryStage === 'cabin_day1') {
          if (st >= 4.0) {
            this.ottoStoryStage = 'cabin_day2';
            this.ottoStoryTimer = 0;
            this.showStoryBeat(
              '2. Gün — Ağaç Ev',
              'Ateşi düşmeye başladı Otto! Yarın daha güçlü uyanacak gibi görünüyor.',
              this.playerName,
              4.0,
            );
          }
        } else if (this.ottoStoryStage === 'cabin_day2') {
          if (st >= 4.0) {
            this.ottoStoryStage = 'cabin_day3';
            this.ottoStoryTimer = 0;
            this.activeStoryBeat = null;
            this.blackScreenText = 'Günler geçiyor... (3 gün sonra)';
            this.screenFade = 1;
            this.emitSnapshot(true);
          }
        } else if (this.ottoStoryStage === 'cabin_day3') {
          this.screenFade = 1;
          if (st >= 1.4 && !this.ottoHealedSwitched) {
            this.ottoHealedSwitched = true;
            wf.setCabinRecoveryMode('healed');
            this.playerPos.set(spot.bedX + 0.15, spot.y, spot.bedZ + 1.35);
            this.facingAngle = Math.atan2(spot.bedX + 1.2 - this.playerPos.x, spot.bedZ + 0.45 - this.playerPos.z);
          }
          if (st >= 3.0) {
            this.ottoStoryStage = 'cabin_healed';
            this.ottoStoryTimer = 0;
            this.blackScreenText = null;
            this.screenFade = 0;
            this.audio.playMemoryChime();
            this.showStoryBeat(
              'Yaşlı Mile',
              'İyileştim evlat! Otto ve sana hayatımı borçluyum. Artık bu ormanın sırrını birlikte çözebiliriz!',
              'Yaşlı Mile',
              6.0,
            );
          }
        } else if (this.ottoStoryStage === 'cabin_healed') {
          if (st >= 4.2) {
            this.ottoStoryStage = 'none';
            this.ottoCompleted = true;
            this.camYaw = Math.PI * 0.5;
            this.camYawTarget = Math.PI * 0.5;
            this.emitSnapshot(true);
          }
        }
      } else if (!cutsceneActive) {
        const threat = this.whisperingForestWorld.checkForestThreatDetection(
          this.playerPos.x,
          this.playerPos.z,
          this.playerPos.y,
        );
        if (threat.captureTarget) {
          this.standUp(false);
          this.activeMenu = null;
          this.cameraModeActive = false;
          this.forestCaptureState = {
            active: true,
            timer: 0,
            hutX: threat.captureTarget.hutX,
            hutY: threat.captureTarget.hutY,
            hutZ: threat.captureTarget.hutZ,
            villagerIdx: threat.captureTarget.villagerIdx,
            startX: this.playerPos.x,
            startZ: this.playerPos.z,
          };
          this.audio.playDash();
          this.showStoryBeat(
            'Yakalandın!',
            'Eyvah! Orman yerlileri seni yakalayıp çadıra götürüyor!',
            this.playerName,
            2.4,
          );
          this.emitSnapshot(true);
        } else if (threat.discoverKind && !this.shownForestAlerts.has(threat.discoverKind)) {
          this.shownForestAlerts.add(threat.discoverKind);
          this.forestDiscoveryTimer = 7.5;
          this.forestDiscoveryAlert =
            threat.discoverKind === 'tettira'
              ? {
                  id: 'tettira',
                  title: 'Tettira',
                  text: "Bu Fısıldayan Orman'ın termit görünümlü yaratığıdır. Hasar verir ama sen de ona karşılık verebilirsin.",
                }
              : {
                  id: 'villager',
                  title: 'Orman Yerlisi',
                  text: "Onlar Fısıldayan Orman'ın pek misafir sevmeyen yerlileri, onlara yakalanma!",
                };
          this.emitSnapshot(true);
        }
      }
    } else if (this.openWorld) {
      const openWorld = this.openWorld;
      openWorld.update(
        elapsed,
        dt,
        this.playerPos.x,
        this.playerPos.z,
        () => {
          this.audio.playSeagullCall();
        },
        this.rainMix,
        this.rainEffectsEnabled ? this.puddleLevel : 0,
        this.dripMix,
        fwdX,
        fwdZ,
        this.stormCloudMix,
      );
      this.updateBeachGirl(elapsed, dt);
      this.updateCaptainMikeAndShip(elapsed, dt);

      this.nearbyNpcChat = null;

      this.seagullSoundTimer -= dt;
      if (this.seagullSoundTimer <= 0) {
        this.audio.playSeagullCall();
        this.seagullSoundTimer = 4.6 + Math.random() * 5.4;
      }

      if (openWorld.townActivity.concert.active) {
        const cDist = Math.hypot(
          this.playerPos.x - openWorld.townActivity.concert.stageX,
          this.playerPos.z - openWorld.townActivity.concert.stageZ,
        );
        if (cDist < 26) {
          this.concertNoteTimer -= dt;
          if (this.concertNoteTimer <= 0) {
            this.audio.playConcertNote(this.concertNoteStep++, 1 - cDist / 26);
            this.concertNoteTimer = 0.42;
          }
        }
      }
    }

    // Hunger & thirst progression + transient bottom-left HUD feedback timer
    {
      const prevShowVitals = this.hunger < 45 || this.thirst < 45 || this.vitalsFeedbackTimer > 0;
      const prevHungry = this.hunger <= 30;
      const prevThirsty = this.thirst <= 30;

      if (this.vitalsFeedbackTimer > 0) {
        this.vitalsFeedbackTimer = Math.max(0, this.vitalsFeedbackTimer - dt);
      }
      if (
        (this.phase === 'open_world' ||
          this.phase === 'sailor_meadow' ||
          this.phase === 'whispering_forest') &&
        !cutsceneActive &&
        !dressingMode &&
        !this.activeMenu
      ) {
        const moveFactor = len > 0.1 ? 1.25 : 0.72;
        if (this.cheatNoHunger) {
          this.hunger = 100;
        } else {
          this.hunger = Math.max(0, this.hunger - 0.10 * moveFactor * dt);
        }
        if (this.cheatNoThirst) {
          this.thirst = 100;
        } else {
          this.thirst = Math.max(0, this.thirst - 0.12 * moveFactor * dt);
        }
      }

      const nowShowVitals = this.hunger < 45 || this.thirst < 45 || this.vitalsFeedbackTimer > 0;
      const nowHungry = this.hunger <= 30;
      const nowThirsty = this.thirst <= 30;

      this.vitalsSyncAccum += dt;
      if (
        prevShowVitals !== nowShowVitals ||
        prevHungry !== nowHungry ||
        prevThirsty !== nowThirsty ||
        (nowShowVitals && this.vitalsSyncAccum >= 0.45)
      ) {
        this.vitalsSyncAccum = 0;
        this.emitSnapshot(true);
      }
    }

    if (this.sipTimer > 0) {
      this.sipTimer = Math.max(0, this.sipTimer - dt);
      if (this.sipTimer === 0) {
        this.clearDrink();
        this.emitSnapshot(true);
      }
    }
    if (this.mealEatTimer > 0) {
      this.mealEatTimer = Math.max(0, this.mealEatTimer - dt);
      if (this.mealEatTimer === 0) {
        this.deliveredDishId = null;
        if (this.sitBench && this.sailorMeadowWorld) {
          this.sailorMeadowWorld.clearSeatDeliveredDish(this.sitBench.id);
        }
        this.syncHeldPropVisuals();
        this.emitSnapshot(true);
      }
    }
    if (this.mikeCoffeeSipTimer > 0) {
      this.mikeCoffeeSipTimer = Math.max(0, this.mikeCoffeeSipTimer - dt);
    }
    if (this.pendingBookMenuTimer > 0) {
      this.pendingBookMenuTimer = Math.max(0, this.pendingBookMenuTimer - dt);
      if (this.pendingBookMenuTimer === 0 && this.isAtRestaurantTableSeat()) {
        this.diningAnimStage = 'reading_menu';
        this.activeMenu = 'restaurant';
        this.syncHeldPropVisuals();
        this.emitSnapshot(true);
      }
    }
    if (this.diningAnimStage !== 'none') {
      this.diningAnimTimer += dt;
      if (this.diningAnimStage === 'ringing_bell' && this.diningAnimTimer >= 0.85) {
        this.diningAnimStage = 'none';
        this.diningAnimTimer = 0;
      }
    }
    if (this.fruitEatTimer > 0) {
      this.fruitEatTimer = Math.max(0, this.fruitEatTimer - dt);
      if (this.fruitEatTimer === 0 && this.activeFruit) {
        this.clearFruit();
        this.emitSnapshot(true);
      }
    }
    if (this.swordFlourishTimer > 0) {
      this.swordFlourishTimer = Math.max(0, this.swordFlourishTimer - dt);
    }
    if (this.weaponAttackTimer > 0) {
      this.weaponAttackTimer = Math.max(0, this.weaponAttackTimer - dt);
      if (this.weaponAttackTimer === 0) {
        this.weaponAttackKind = null;
      }
    }
    this.updateTreeChop(dt, isIndoors, freezeControl);
    if (this.swimLimitNoticeCooldown > 0) {
      this.swimLimitNoticeCooldown = Math.max(0, this.swimLimitNoticeCooldown - dt);
    }

    const interiorOrigin =
      isInTavern && this.sailorMeadowWorld
        ? this.sailorMeadowWorld.interiorOrigin
        : isInCafe && this.sailorMeadowWorld
          ? this.sailorMeadowWorld.cafeOrigin
          : isInMikeHouse && this.sailorMeadowWorld
            ? this.sailorMeadowWorld.mikeHouseOrigin
            : null;
    const colliders = isIsland
      ? (this.islandWorld?.colliders ?? [])
      : isInTavern && this.sailorMeadowWorld
        ? this.sailorMeadowWorld.interiorColliders
        : isInCafe && this.sailorMeadowWorld
          ? this.sailorMeadowWorld.cafeColliders
          : isInMikeHouse && this.sailorMeadowWorld
            ? this.sailorMeadowWorld.mikeHouseColliders
            : isMeadow && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.colliders
              : isForest && this.whisperingForestWorld
                ? this.whisperingForestWorld.colliders
                : (this.openWorld?.colliders ?? []);
    const intLimX = isInMikeHouse ? 5.85 : 8.3;
    const intLimZ = isInMikeHouse ? 4.78 : 8.3;
    const isAllowedXZ = isIsland
      ? (this.islandWorld?.isWalkable ?? (() => false))
      : isForest
        ? (this.whisperingForestWorld?.isWalkable ?? (() => false))
        : interiorOrigin
          ? (x: number, z: number) =>
              x >= interiorOrigin.x - intLimX &&
              x <= interiorOrigin.x + intLimX &&
              z >= interiorOrigin.z - intLimZ &&
              z <= interiorOrigin.z + intLimZ
          : isMeadow
            ? (x: number, z: number) => x >= -94.0 && x <= 94.0 && z >= -257.5 && z <= 84.0
            : (x: number, z: number) => x >= -15.5 && x <= 108.0 && z >= -34.0 && z <= 46.0;

    const PLAYER_RADIUS = 0.34;
    const PLAYER_HEIGHT = 1.5;
    const STEP_UP_HEIGHT = 0.44;

    if (this.isSitting && this.sitBench && !cutsceneActive) {
      if (len > 0.25 || jumpPressed) {
        this.standUp(true);
      } else {
        this.playerVel.set(0, 0, 0);
        const seatXZ = getBenchSeatXZ(
          this.sitBench,
          this.sitBench.companionOccupiedBy === 'player' ? 'player' : 'center',
        );
        const sitFwdX = Math.sin(this.sitBench.yaw) * 0.068;
        const sitFwdZ = Math.cos(this.sitBench.yaw) * 0.068;
        this.playerPos.set(seatXZ.x + sitFwdX, this.sitBench.y - 0.24, seatXZ.z + sitFwdZ);
        this.facingAngle = this.sitBench.yaw;
        this.grounded = true;
      }
    }

    let inWaterNow = false;
    let isSwimmingNow = false;

    if (!this.isSitting && !cutsceneActive) {
      // Proposed horizontal position & world bounds (Buoy swimming perimeter)
      const nextX = this.playerPos.x + this.playerVel.x * dt;
      const nextZ = this.playerPos.z + this.playerVel.z * dt;
      let hitSwimBoundary = false;

      if (isIsland || isForest) {
        const isWalkable = isIsland ? this.islandWorld?.isWalkable : this.whisperingForestWorld?.isWalkable;
        if (!isWalkable || isWalkable(nextX, this.playerPos.z)) {
          this.playerPos.x = nextX;
        } else {
          if (Math.abs(this.playerVel.x) > 0.2) hitSwimBoundary = true;
          this.playerVel.x = 0;
        }
        if (!isWalkable || isWalkable(this.playerPos.x, nextZ)) {
          this.playerPos.z = nextZ;
        } else {
          if (Math.abs(this.playerVel.z) > 0.2) hitSwimBoundary = true;
          this.playerVel.z = 0;
        }
      } else {
        const o = interiorOrigin;
        const minBx = o ? o.x - 8.3 : isMeadow ? -94.0 : -15.5;
        const maxBx = o ? o.x + 8.3 : isMeadow ? 94.0 : 108.0;
        const minBz = o ? o.z - 8.3 : isMeadow ? -257.5 : -34.0;
        const maxBz = o ? o.z + 8.3 : isMeadow ? 84.0 : 46.0;
        const clampedX = THREE.MathUtils.clamp(nextX, minBx, maxBx);
        const clampedZ = THREE.MathUtils.clamp(nextZ, minBz, maxBz);
        if (Math.abs(clampedX - nextX) > 0.0001) {
          this.playerVel.x = 0;
          hitSwimBoundary = true;
        }
        if (Math.abs(clampedZ - nextZ) > 0.0001) {
          this.playerVel.z = 0;
          hitSwimBoundary = true;
        }
        this.playerPos.x = clampedX;
        this.playerPos.z = clampedZ;
      }

      if (hitSwimBoundary && this.swimLimitNoticeCooldown <= 0) {
        const tLoc = getLocale(this.language);
        if (preWaterDepth > 0.15) {
          this.swimLimitNoticeCooldown = 6.0;
          this.showStoryBeat(tLoc.story.swimLimitTitle, tLoc.story.swimLimitText, tLoc.story.valatine, 3.2);
        } else if ((isMeadow || isForest) && !interiorOrigin) {
          this.swimLimitNoticeCooldown = 4.5;
          this.showStoryBeat(tLoc.story.regionLimitTitle, tLoc.story.regionLimitText, tLoc.story.valatine, 2.8);
        }
      }

      // Horizontal solid collision & wall sliding
      resolveHorizontalCollisions(
        this.playerPos,
        this.playerVel,
        colliders,
        PLAYER_RADIUS,
        PLAYER_HEIGHT,
        STEP_UP_HEIGHT,
        isAllowedXZ,
      );

      // Solid body collision against Bee-Folk NPCs, Captain Mike, Miya, and horse-drawn wagons
      let pushedByActor = false;
      const pushFromActor = (ax: number, ay: number, az: number, actorRadius: number, maxVertDiff = 1.85) => {
        if (Math.abs(this.playerPos.y - ay) > maxVertDiff) return;
        const dx = this.playerPos.x - ax;
        const dz = this.playerPos.z - az;
        const minDist = PLAYER_RADIUS + actorRadius;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minDist * minDist) return;
        let nx = 1;
        let nz = 0;
        if (dSq > 1e-6) {
          const dist = Math.sqrt(dSq);
          nx = dx / dist;
          nz = dz / dist;
        } else {
          nx = Math.sin(this.facingAngle + Math.PI);
          nz = Math.cos(this.facingAngle + Math.PI);
        }
        const targetX = ax + nx * minDist;
        const targetZ = az + nz * minDist;
        if (isAllowedXZ(targetX, targetZ)) {
          this.playerPos.x = targetX;
          this.playerPos.z = targetZ;
          pushedByActor = true;
        }
        const vn = this.playerVel.x * nx + this.playerVel.z * nz;
        if (vn < 0) {
          this.playerVel.x -= vn * nx;
          this.playerVel.z -= vn * nz;
        }
      };

      if (isMeadow && this.sailorMeadowWorld) {
        if (isInTavern) {
          const list = this.sailorMeadowWorld.interiorResidents;
          for (let i = 0; i < list.length; i++) {
            const r = list[i];
            if (!r.disabled && r.rig.root.visible) {
              pushFromActor(r.x, r.y, r.z, 0.36);
            }
          }
        } else if (isInCafe) {
          const list = this.sailorMeadowWorld.cafeResidents;
          for (let i = 0; i < list.length; i++) {
            const r = list[i];
            if (!r.disabled && r.rig.root.visible) {
              pushFromActor(r.x, r.y, r.z, 0.36);
            }
          }
        } else if (!isInMikeHouse) {
          const list = this.sailorMeadowWorld.residents;
          for (let i = 0; i < list.length; i++) {
            const r = list[i];
            if (!r.disabled && r.rig.root.visible) {
              pushFromActor(r.x, r.y, r.z, 0.36);
            }
          }
          if (this.sailorMeadowWorld.captainMike.root.visible) {
            const mp = this.sailorMeadowWorld.captainMike.root.position;
            pushFromActor(mp.x, mp.y, mp.z, 0.38);
          }
          const wagons = this.sailorMeadowWorld.wagons;
          if (wagons) {
            for (let i = 0; i < wagons.length; i++) {
              const wg = wagons[i];
              const fwdX = Math.sin(wg.yaw);
              const fwdZ = Math.cos(wg.yaw);
              for (let k = -1; k <= 1; k++) {
                const off = k === -1 ? -1.35 : k === 0 ? 0.0 : 1.45;
                const wx = wg.x + fwdX * off;
                const wz = wg.z + fwdZ * off;
                const wy = this.sailorMeadowWorld.groundHeightAt(wx, wz);
                pushFromActor(wx, wy, wz, 0.78, 2.1);
              }
            }
          }
        }
      } else if (isForest && this.whisperingForestWorld) {
        if (this.whisperingForestWorld.injuredOldBee.root.visible) {
          const obp = this.whisperingForestWorld.injuredOldBee.root.position;
          pushFromActor(obp.x, obp.y + 0.16, obp.z, 0.42);
        }
        if (this.whisperingForestWorld.forestBoy.root.visible) {
          const fbp = this.whisperingForestWorld.forestBoy.root.position;
          pushFromActor(fbp.x, fbp.y, fbp.z, 0.36);
        }
        const tettiras = this.whisperingForestWorld.tettiraActors;
        for (let i = 0; i < tettiras.length; i++) {
          const tc = tettiras[i];
          if (tc.alive) {
            pushFromActor(tc.x, tc.y, tc.z, tc.radius);
          }
        }
        const tettiraHit = this.whisperingForestWorld.consumeTettiraAttack();
        if (tettiraHit && !freezeControl) {
          this.playerVel.x += tettiraHit.pushX;
          this.playerVel.z += tettiraHit.pushZ;
          if (!this.cheatNoHunger) {
            this.hunger = Math.max(5, this.hunger - tettiraHit.damage);
          }
          this.vitalsFeedbackTimer = Math.max(this.vitalsFeedbackTimer, 2.6);
          this.audio.playDash();
          this.showStoryBeat(
            'Tettira Saldırısı!',
            'Dikkat et! Yuvayı koruyan Tettira kıskaçlarıyla saldırdı!',
            this.playerName,
            2.4,
          );
          this.emitSnapshot(true);
        }
      } else if (!isIsland && !isIndoors && this.openWorld) {
        const npcs = this.openWorld.townActivity.npcs;
        for (let i = 0; i < npcs.length; i++) {
          const n = npcs[i];
          if (!n.disabled && n.rig.root.visible) {
            pushFromActor(n.x, n.y, n.z, 0.36);
          }
        }
        if (this.openWorld.captainMike.root.visible) {
          const mp = this.openWorld.captainMike.root.position;
          pushFromActor(mp.x, mp.y, mp.z, 0.38);
        }
        if (this.openWorld.beachGirl.rig.root.visible && !this.isMiyaCutsceneActive()) {
          const bg = this.openWorld.beachGirl;
          pushFromActor(bg.x, bg.y, bg.z, 0.34);
        }
      }

      if (pushedByActor) {
        resolveHorizontalCollisions(
          this.playerPos,
          this.playerVel,
          colliders,
          PLAYER_RADIUS,
          PLAYER_HEIGHT,
          STEP_UP_HEIGHT,
          isAllowedXZ,
        );
      }

      // Vertical movement, ceiling head-bump & walkable surface / terrain landing
      const wasGrounded = this.grounded;
      const prevY = this.playerPos.y;
      const nextY = prevY + this.playerVel.y * dt;
      const impactVelY = this.playerVel.y;
      const landed = resolveVerticalCollisions(
        this.playerPos,
        this.playerVel,
        prevY,
        nextY,
        colliders,
        terrainHeightAt,
        PLAYER_RADIUS,
        PLAYER_HEIGHT,
        STEP_UP_HEIGHT,
      );

      if (landed) {
        if (!wasGrounded && impactVelY < -2.5 && !isCurrentlySwimming) {
          this.animLandingSquash = Math.min(0.11, Math.abs(impactVelY) * 0.0085);
        }
        if (impactVelY < -12 && !isIsland && !isCurrentlySwimming) {
          this.audio.playStep();
        }
        this.grounded = true;
        const terrainY = terrainHeightAt(this.playerPos.x, this.playerPos.z);
        if (!isIsland && terrainY > 0.6) {
          this.safeCheckpoint.set(this.playerPos.x, this.playerPos.y + 0.3, this.playerPos.z);
        }
      } else {
        this.grounded = false;
      }

      // Post-move water & wetness calculation (character never dies in water — gets wet & swims!)
      const postTerrainY = terrainHeightAt(this.playerPos.x, this.playerPos.z);
      const postWaterDepth = waterLevel - postTerrainY;
      const postInSwamp =
        isForest &&
        Boolean(this.whisperingForestWorld?.isSwampAt(this.playerPos.x, this.playerPos.z)) &&
        this.playerPos.y <= postTerrainY + 0.35;
      inWaterNow = (!isIndoors && postWaterDepth > 0.04 && this.playerPos.y <= waterLevel + 0.14) || postInSwamp;
      isSwimmingNow = !isIndoors && postWaterDepth >= 0.68 && this.playerPos.y <= waterLevel - 0.50;
      const rainWetTarget = isIndoors ? 0 : this.rainMix * 0.85;
      const targetWetness = Math.max(inWaterNow ? 1.0 : 0.0, rainWetTarget);
      const nextWetness = THREE.MathUtils.damp(
        this.wetness,
        targetWetness,
        inWaterNow ? 2.6 : targetWetness > this.wetness ? 0.45 : 0.085,
        dt,
      );
      if (Math.abs(nextWetness - this.wetness) > 0.002) {
        this.applyWetness(nextWetness);
      }
      if (isSwimmingNow && (this.activeDrink || this.activeFruit)) {
        this.clearDrink();
        this.clearFruit();
        this.emitSnapshot(true);
      } else {
        this.syncHeldPropVisuals(isSwimmingNow);
      }
    }

    // Apply transform & biomechanically grounded articulated locomotion (or swimming / sitting)
    this.valatine.root.position.copy(this.playerPos);
    this.valatine.root.rotation.set(0, this.facingAngle, 0);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.animLandingSquash = THREE.MathUtils.damp(this.animLandingSquash, 0, 14, dt);
    const targetBank = THREE.MathUtils.clamp(-turnRate * 0.025 * Math.min(1, horizSpeed / 5.5), -0.18, 0.18);
    this.animTurnBank = THREE.MathUtils.damp(this.animTurnBank, targetBank, 10, dt);

    let targetPelvisY = 0.45;
    let targetPelvisX = 0;
    let targetPelvisXRot = 0;
    let targetPelvisYRot = 0;
    let targetPelvisZRot = this.animTurnBank;
    let targetBodyY = 0.27;
    let targetBodyX = 0;
    let targetBodyYRot = 0;
    let targetBodyZRot = 0;
    let targetHeadX = 0;
    let targetHeadY = 0;
    let targetHeadZ = 0;
    let targetLeftHipX = 0;
    let targetRightHipX = 0;
    let targetLeftHipZ = 0;
    let targetRightHipZ = 0;
    let targetLeftKneeX = 0;
    let targetRightKneeX = 0;
    let targetLeftAnkleX = 0;
    let targetRightAnkleX = 0;
    let targetLeftAnkleZ = 0;
    let targetRightAnkleZ = 0;
    let targetLeftArmX = 0;
    let targetRightArmX = 0;
    let targetLeftArmY = 0;
    let targetRightArmY = 0;
    let targetLeftArmZ = -0.09;
    let targetRightArmZ = 0.09;
    let targetLeftForearmX = -0.2;
    let targetRightForearmX = -0.2;

    const isStationaryIdle =
      !freezeControl &&
      !this.isSitting &&
      !isSwimmingNow &&
      this.grounded &&
      horizSpeed <= 0.28 &&
      Math.abs(turnRate) <= 0.15;
    if (isStationaryIdle) {
      this.idleTimer += dt;
    } else {
      this.idleTimer = 0;
    }

    if (this.isSitting) {
      targetPelvisY = 0.342;
      targetBodyX = -0.04 + Math.sin(elapsed * 1.8) * 0.015;
      targetLeftHipX = -1.36;
      targetRightHipX = -1.36;
      targetLeftKneeX = 1.42;
      targetRightKneeX = 1.42;
      targetLeftAnkleX = 0.05;
      targetRightAnkleX = 0.05;
      targetLeftArmX = -0.36;
      targetLeftArmZ = -0.18;
      targetLeftForearmX = -0.82;
      targetRightArmX = -0.36;
      targetRightArmZ = 0.18;
      targetRightForearmX = -0.82;
      targetHeadX = Math.sin(elapsed * 1.1) * 0.03;
      targetHeadY = Math.sin(elapsed * 0.65) * 0.16;

      if (this.diningAnimStage === 'picking_book') {
        const reachMix = THREE.MathUtils.smoothstep(this.diningAnimTimer, 0, 0.44);
        const liftMix = THREE.MathUtils.smoothstep(this.diningAnimTimer, 0.42, 0.90);
        targetBodyX = THREE.MathUtils.lerp(0.14 * reachMix, 0.06, liftMix);
        targetHeadX = THREE.MathUtils.lerp(0.42 * reachMix, 0.34, liftMix);
        targetHeadY = -0.06;
        targetRightArmX = THREE.MathUtils.lerp(-0.96, -0.78, liftMix);
        targetRightArmY = THREE.MathUtils.lerp(-0.1, -0.32, liftMix);
        targetRightArmZ = 0.1;
        targetRightForearmX = THREE.MathUtils.lerp(-0.42, -1.18, liftMix);
      } else if (this.diningAnimStage === 'reading_menu') {
        targetBodyX = 0.05;
        targetHeadX = 0.32;
        targetHeadY = Math.sin(elapsed * 0.9) * 0.06;
        targetRightArmX = -0.76;
        targetRightArmY = -0.34;
        targetRightArmZ = 0.08;
        targetRightForearmX = -1.20;
      } else if (this.diningAnimStage === 'ringing_bell') {
        const bellWave = Math.abs(Math.sin((this.diningAnimTimer / 0.85) * Math.PI * 2));
        targetBodyX = 0.10;
        targetHeadX = 0.24;
        targetHeadY = 0.08;
        targetRightArmX = -0.96 - bellWave * 0.18;
        targetRightArmY = -0.14;
        targetRightArmZ = 0.06;
        targetRightForearmX = -0.32 - bellWave * 0.28;
      } else if (this.mealEatTimer > 0) {
        const biteWave = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
        targetBodyX = 0.06;
        targetHeadX = 0.14 - biteWave * 0.12;
        targetHeadY = 0;
        targetRightArmX = -1.04 - biteWave * 0.24;
        targetRightArmY = -0.22;
        targetRightArmZ = 0.08;
        targetRightForearmX = -1.24 - biteWave * 0.26;
      }
    } else if (isSwimmingNow) {
      const swimMove = THREE.MathUtils.clamp(horizSpeed / 3.4, 0, 1);
      this.swimPhase += dt * THREE.MathUtils.lerp(3.2, 6.2, swimMove);
      if (this.swimPhase > Math.PI * 200) this.swimPhase -= Math.PI * 200;

      targetPelvisY = 0.48;
      targetPelvisXRot = THREE.MathUtils.lerp(0.18, 1.02, swimMove) + Math.sin(this.swimPhase) * 0.05;
      targetPelvisZRot = this.animTurnBank * 0.8 + Math.sin(this.swimPhase) * 0.08 * swimMove;
      targetBodyX = -0.10 * swimMove;
      targetBodyYRot = Math.sin(this.swimPhase) * 0.2 * swimMove;
      // Keep head comfortably lifted above the turquoise surface
      targetHeadX = -targetPelvisXRot * 0.82;
      targetHeadY = -targetBodyYRot * 0.6;

      if (swimMove > 0.22) {
        // Front-crawl swimming strokes
        targetLeftArmX = Math.cos(this.swimPhase) * 1.18 - 0.55;
        targetRightArmX = Math.cos(this.swimPhase + Math.PI) * 1.18 - 0.55;
        targetLeftArmZ = -0.34 - Math.max(0, Math.sin(this.swimPhase)) * 0.25;
        targetRightArmZ = 0.34 + Math.max(0, Math.sin(this.swimPhase + Math.PI)) * 0.25;
        targetLeftForearmX = -0.58;
        targetRightForearmX = -0.58;
      } else {
        // Gentle water-treading scull
        targetLeftArmX = -0.34 + Math.cos(this.swimPhase) * 0.24;
        targetRightArmX = -0.34 + Math.cos(this.swimPhase) * 0.24;
        targetLeftArmZ = -0.62 - Math.sin(this.swimPhase) * 0.22;
        targetRightArmZ = 0.62 + Math.sin(this.swimPhase) * 0.22;
        targetLeftForearmX = -0.42;
        targetRightForearmX = -0.42;
      }

      // Rhythmic flutter kicks
      const kickAmp = THREE.MathUtils.lerp(0.22, 0.44, swimMove);
      targetLeftHipX = Math.sin(this.swimPhase * 2.0) * kickAmp + 0.14;
      targetRightHipX = -Math.sin(this.swimPhase * 2.0) * kickAmp + 0.14;
      targetLeftKneeX = 0.26 + Math.max(0, Math.cos(this.swimPhase * 2.0)) * 0.36;
      targetRightKneeX = 0.26 + Math.max(0, -Math.cos(this.swimPhase * 2.0)) * 0.36;
      targetLeftAnkleX = 0.45;
      targetRightAnkleX = 0.45;
    } else if (this.grounded && horizSpeed > 0.28) {
      // Smoothly blend Walk (0) -> Run (1), plus subtle sprint stride boost
      const runMix = THREE.MathUtils.smoothstep(horizSpeed, 2.0, 5.2);
      const sprintBoost = THREE.MathUtils.clamp((horizSpeed - 6.8) / 5.7, 0, 1);
      const strideScale =
        THREE.MathUtils.lerp(0.75 + Math.min(1, horizSpeed / 2.6) * 0.25, 1.0, runMix) +
        sprintBoost * 0.14;

      const prevStepHalf = Math.floor(this.animRunPhase / Math.PI);
      const omega =
        2.4 + Math.min(horizSpeed, 7.5) * 1.46 + Math.max(0, horizSpeed - 7.5) * 0.72;
      this.animRunPhase += omega * dt;
      const nextStepHalf = Math.floor(this.animRunPhase / Math.PI);
      if (nextStepHalf !== prevStepHalf) {
        this.audio.playStep();
        if (!isIndoors && !inWaterNow && !freezeControl) {
          const surface = isIsland
            ? (this.islandWorld?.surfaceTypeAt(this.playerPos.x, this.playerPos.z) ?? 'sand')
            : isMeadow && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.surfaceTypeAt(this.playerPos.x, this.playerPos.z)
              : isForest && this.whisperingForestWorld
                ? this.whisperingForestWorld.surfaceTypeAt(this.playerPos.x, this.playerPos.z)
                : (this.openWorld?.surfaceTypeAt(this.playerPos.x, this.playerPos.z) ?? 'grass');
          const surfY = isIsland
            ? (this.islandWorld?.surfaceHeightAt(this.playerPos.x, this.playerPos.z) ?? 0)
            : isMeadow && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.surfaceHeightAt(this.playerPos.x, this.playerPos.z)
              : isForest && this.whisperingForestWorld
                ? this.whisperingForestWorld.surfaceHeightAt(this.playerPos.x, this.playerPos.z)
                : (this.openWorld?.surfaceHeightAt(this.playerPos.x, this.playerPos.z) ?? 0);
          const isWetWeather = this.rainMix > 0.14 || this.rainGrassWet || this.puddleLevel > 0.16;
          if (Math.abs(this.playerPos.y - surfY) < 0.35 || isWetWeather) {
            this.footstepEffects?.emitFootstep({
              x: this.playerPos.x,
              y: this.playerPos.y,
              z: this.playerPos.z,
              yaw: this.facingAngle,
              isLeftFoot: Math.abs(nextStepHalf) % 2 === 0,
              runMix,
              surface,
              isWetWeather,
            });
          }
        }
      }
      if (this.animRunPhase > Math.PI * 200) {
        this.animRunPhase -= Math.PI * 200;
      }

      const uLeft = (this.animRunPhase / (Math.PI * 2)) % 1;
      const uRight = (uLeft + 0.5) % 1;

      sampleBlendedGait(uLeft, runMix, strideScale, _leftLegGait);
      sampleBlendedGait(uRight, runMix, strideScale, _rightLegGait);

      targetLeftHipX = _leftLegGait.hip;
      targetLeftKneeX = _leftLegGait.knee;
      targetLeftAnkleX = _leftLegGait.ankle;

      targetRightHipX = _rightLegGait.hip;
      targetRightKneeX = _rightLegGait.knee;
      targetRightAnkleX = _rightLegGait.ankle;

      // Pelvis vertical CoM: walk vaults up at mid-stance; run compresses at mid-stance & lifts in flight
      const walkBob = -Math.cos(4 * Math.PI * uLeft) * 0.024;
      const runBob = -Math.cos(4 * Math.PI * (uLeft - 0.12)) * 0.048 - 0.012;
      const strideDrop = -Math.abs(Math.sin(2 * Math.PI * uLeft)) * 0.012 * (1 - runMix);
      targetPelvisY =
        0.45 +
        THREE.MathUtils.lerp(walkBob, runBob, runMix) * Math.min(1, horizSpeed / 1.5) -
        this.animLandingSquash +
        strideDrop;

      // Subtle lateral weight shift over the stance foot
      targetPelvisX = -Math.sin(2 * Math.PI * uLeft) * THREE.MathUtils.lerp(0.024, 0.016, runMix);

      // Pelvis yaw rotates hips into stride (+Y pushes Left hip -X forward); spine counter-rotates
      const hipTwistAmp = THREE.MathUtils.lerp(0.075, 0.13, runMix) + sprintBoost * 0.03;
      targetPelvisYRot = Math.cos(2 * Math.PI * uLeft) * hipTwistAmp;
      // Pelvic drop (Trendelenburg) toward swing leg + turn banking
      const pelvicDrop = -Math.sin(2 * Math.PI * uLeft) * THREE.MathUtils.lerp(0.045, 0.06, runMix);
      targetPelvisZRot = pelvicDrop + this.animTurnBank;

      // Forward spine lean scales smoothly from upright walk to athletic sprint
      const spineLean = THREE.MathUtils.lerp(0.045, 0.21, runMix) + sprintBoost * 0.09;
      targetBodyX = spineLean + this.animLandingSquash * 1.1;
      // Upper chest counter-twists shoulders cleanly against pelvis rotation
      targetBodyYRot = -targetPelvisYRot * 1.85;
      targetBodyZRot = -pelvicDrop * 0.7 + this.animTurnBank * 0.45;
      targetBodyY = 0.27 - Math.abs(Math.cos(4 * Math.PI * uLeft)) * 0.006 * runMix;

      // Head stabilizes horizon and counters body twist
      targetHeadX = -targetBodyX * 0.72;
      targetHeadY = -targetBodyYRot * 0.48;

      // Natural arm swing opposite legs, with relaxed elbows in walk -> 90° pumping in run
      const armAmp = THREE.MathUtils.lerp(0.72, 1.06, runMix) + sprintBoost * 0.1;
      targetLeftArmX = -targetLeftHipX * armAmp;
      targetRightArmX = -targetRightHipX * armAmp;

      // Aim forearms gently inward toward centerline during run
      targetLeftArmY = 0.24 * runMix;
      targetRightArmY = -0.24 * runMix;
      targetLeftArmZ = -THREE.MathUtils.lerp(0.08, 0.14, runMix);
      targetRightArmZ = THREE.MathUtils.lerp(0.08, 0.14, runMix);

      const walkLeftElbow = -0.18 - Math.max(0, -targetLeftArmX) * 0.34;
      const walkRightElbow = -0.18 - Math.max(0, -targetRightArmX) * 0.34;
      const runLeftElbow = -1.24 - Math.max(0, -targetLeftArmX) * 0.32;
      const runRightElbow = -1.24 - Math.max(0, -targetRightArmX) * 0.32;
      targetLeftForearmX = THREE.MathUtils.lerp(walkLeftElbow, runLeftElbow, runMix);
      targetRightForearmX = THREE.MathUtils.lerp(walkRightElbow, runRightElbow, runMix);
    } else if (!this.grounded) {
      const vy = this.playerVel.y;
      const ascent = THREE.MathUtils.clamp(vy / 8.5, 0, 1);
      const descent = THREE.MathUtils.clamp(-vy / 9.5, 0, 1);
      const glideMix = gliding ? 1 : 0;

      // Graceful dancer-like leap: lead knee tucked softly, trail leg poised behind with pointed toe
      targetLeftHipX = -0.52 * ascent - 0.18 + 0.08 * descent;
      targetRightHipX = 0.38 * ascent + 0.14 - 0.08 * descent;
      targetLeftKneeX = 0.88 * ascent + 0.35 + 0.15 * descent;
      targetRightKneeX = 0.32 + 0.25 * descent;
      targetLeftAnkleX = 0.24 * ascent - 0.12 * descent;
      targetRightAnkleX = 0.38 * ascent + 0.12 * descent;

      const armOut = 0.42 + 0.35 * ascent + 0.55 * glideMix + Math.sin(elapsed * 5.0) * 0.06 * glideMix;
      targetLeftArmZ = -armOut;
      targetRightArmZ = armOut;
      targetLeftArmX = -0.32 * ascent + 0.12 * descent;
      targetRightArmX = -0.18 * ascent + 0.14 * descent;
      targetLeftForearmX = -0.35 - 0.22 * ascent;
      targetRightForearmX = -0.28 - 0.22 * ascent;

      targetPelvisY = 0.45 + 0.03 * ascent;
      targetBodyY = 0.27;
      targetBodyX = -0.08 * ascent + 0.1 * descent;
      targetBodyYRot = 0.08 * ascent;
      targetHeadX = -targetBodyX * 0.55;
      targetHeadY = -targetBodyYRot * 0.5;
    } else {
      const idleBreath = Math.sin(elapsed * 2.0) * 0.014;
      const hasRightProp = Boolean(this.activeDrink || this.activeFruit || this.equippedSwordId);

      targetPelvisY = 0.45 + idleBreath - this.animLandingSquash;
      targetBodyY = 0.27 + idleBreath * 0.4;
      targetBodyX = this.animLandingSquash * 1.4;
      targetBodyYRot = Math.sin(elapsed * 0.7) * 0.03;
      targetLeftHipX = -this.animLandingSquash * 2.4;
      targetRightHipX = -this.animLandingSquash * 2.4;
      targetLeftKneeX = this.animLandingSquash * 5.0;
      targetRightKneeX = this.animLandingSquash * 5.0;
      targetLeftAnkleX = -this.animLandingSquash * 2.5;
      targetRightAnkleX = -this.animLandingSquash * 2.5;
      targetLeftArmX = Math.sin(elapsed * 2.0) * 0.03;
      targetRightArmX = -Math.sin(elapsed * 2.0) * 0.03;
      targetLeftArmZ = -0.09 - Math.sin(elapsed * 2.0) * 0.02;
      targetRightArmZ = 0.09 + Math.sin(elapsed * 2.0) * 0.02;
      targetLeftForearmX = -0.2 - this.animLandingSquash * 1.8;
      targetRightForearmX = -0.2 - this.animLandingSquash * 1.8;
      targetHeadX = Math.sin(elapsed * 1.3) * 0.025;
      targetHeadY = Math.sin(elapsed * 0.7) * 0.04;

      const isSpecialCostumeIdle =
        ((this.equippedOutfitId === 'special_thatskyturki' &&
          (!this.equippedSwordId || this.equippedSwordId === 'baseball_bat')) ||
          (this.equippedOutfitId === 'special_crimson_mechanic' &&
            (!this.equippedSwordId || this.equippedSwordId === 'pipe_wrench'))) &&
        this.equippedRaincoatId === 'none' &&
        this.playerRainState === 'dry' &&
        !cutsceneActive &&
        !dressingMode &&
        !this.activeDrink &&
        !this.activeFruit &&
        this.equippedInventoryItem !== 'camera' &&
        this.repairActionTimer <= 0 &&
        !this.repairHasPlank &&
        this.wellSipAnimTimer <= 0 &&
        this.weaponAttackTimer <= 0 &&
        !this.treeActionHeld;

      // Multi-action expressive idle behaviors once standing calmly > 2.6 seconds (or Special costume custom idle)
      if (!isSpecialCostumeIdle && this.idleTimer > 2.6 && this.playerRainState === 'dry') {
        const loopT = (this.idleTimer - 2.6) % 14.0;
        const smoothPulse = (localT: number, span: number): number => {
          const rise = THREE.MathUtils.smoothstep(localT, 0.0, 1.1);
          const fall = 1.0 - THREE.MathUtils.smoothstep(localT, span - 1.1, span);
          return rise * fall;
        };

        if (loopT < 6.4) {
          // Idle Action 1: Relaxed weight-shift onto left hip + hand-on-hip + scenic left/right look
          const env1 = smoothPulse(loopT, 6.4);
          const lookWave = Math.sin((loopT / 6.4) * Math.PI * 2.0);
          targetPelvisX = -0.026 * env1;
          targetPelvisZRot += 0.048 * env1;
          targetBodyYRot += lookWave * 0.14 * env1;
          targetBodyZRot -= 0.042 * env1;
          targetRightHipX -= 0.08 * env1;
          targetRightKneeX += 0.16 * env1;
          targetLeftArmX = THREE.MathUtils.lerp(targetLeftArmX, 0.12, env1);
          targetLeftArmZ = THREE.MathUtils.lerp(targetLeftArmZ, -0.34, env1);
          targetLeftForearmX = THREE.MathUtils.lerp(targetLeftForearmX, -1.04, env1);
          targetHeadY += lookWave * 0.34 * env1;
          targetHeadX -= 0.06 * env1;
          if (!hasRightProp) {
            // Soft hair-tuck / gentle chin wave on right hand when hands are free
            targetRightArmX = THREE.MathUtils.lerp(targetRightArmX, -0.42, env1 * 0.65);
            targetRightArmZ = THREE.MathUtils.lerp(targetRightArmZ, 0.14, env1 * 0.65);
            targetRightForearmX = THREE.MathUtils.lerp(targetRightForearmX, -0.92, env1 * 0.65);
          }
        } else if (loopT >= 7.2 && loopT < 13.2) {
          // Idle Action 2: Cozy overhead stretch + gentle heel bounce & sky gaze
          const st = loopT - 7.2;
          const env2 = smoothPulse(st, 6.0);
          const heelBounce = Math.max(0, Math.sin((st / 6.0) * Math.PI)) * env2;
          targetPelvisY += 0.028 * heelBounce;
          targetLeftAnkleX += 0.16 * heelBounce;
          targetRightAnkleX += 0.16 * heelBounce;
          targetBodyX -= 0.09 * env2;
          targetHeadX -= 0.14 * env2;
          targetLeftArmX = THREE.MathUtils.lerp(targetLeftArmX, -1.18, env2);
          targetLeftArmZ = THREE.MathUtils.lerp(targetLeftArmZ, -0.38, env2);
          targetLeftForearmX = THREE.MathUtils.lerp(targetLeftForearmX, -0.52, env2);
          if (!hasRightProp) {
            targetRightArmX = THREE.MathUtils.lerp(targetRightArmX, -1.18, env2);
            targetRightArmZ = THREE.MathUtils.lerp(targetRightArmZ, 0.38, env2);
            targetRightForearmX = THREE.MathUtils.lerp(targetRightForearmX, -0.52, env2);
          }
        }
      }
    }

    // Special costume idle emotes: ThatSkyTurki stick-pose + Crimson Mechanic wrench toss/catch & back-slung jacket
    let wantSpecialPoseBat = false;
    let wantMechanicJacketOnBack = false;
    let specialPoseHolding = false;
    let targetSwordRotX = Math.PI * 0.48;
    let targetSwordRotY = 0;
    let targetSwordRotZ = 0;
    let targetBatSlideY = 0;
    let targetWrenchTossY = 0;
    let targetWrenchSpinX = 0;
    const specialPoseCanRun =
      isStationaryIdle &&
      this.equippedOutfitId === 'special_thatskyturki' &&
      this.equippedRaincoatId === 'none' &&
      this.playerRainState === 'dry' &&
      !cutsceneActive &&
      !dressingMode &&
      !this.activeDrink &&
      !this.activeFruit &&
      this.equippedInventoryItem !== 'camera' &&
      this.repairActionTimer <= 0 &&
      !this.repairHasPlank &&
      this.wellSipAnimTimer <= 0 &&
      (!this.equippedSwordId || this.equippedSwordId === 'baseball_bat') &&
      this.weaponAttackTimer <= 0 &&
      !this.treeActionHeld;

    const mechanicIdleCanRun =
      isStationaryIdle &&
      this.equippedOutfitId === 'special_crimson_mechanic' &&
      this.equippedRaincoatId === 'none' &&
      this.playerRainState === 'dry' &&
      !cutsceneActive &&
      !dressingMode &&
      !this.activeDrink &&
      !this.activeFruit &&
      this.equippedInventoryItem !== 'camera' &&
      this.repairActionTimer <= 0 &&
      !this.repairHasPlank &&
      this.wellSipAnimTimer <= 0 &&
      (!this.equippedSwordId || this.equippedSwordId === 'pipe_wrench') &&
      this.weaponAttackTimer <= 0 &&
      !this.treeActionHeld;

    if (specialPoseCanRun && this.idleTimer > 0.55) {
      const tPose = this.idleTimer - 0.55;
      const alreadyEquippedBat = this.equippedSwordId === 'baseball_bat';
      if (!alreadyEquippedBat && tPose < 0.34) {
        const reachT = THREE.MathUtils.smoothstep(tPose, 0, 0.34);
        targetRightArmX = THREE.MathUtils.lerp(0, 0.85, reachT);
        targetRightArmY = THREE.MathUtils.lerp(0, -0.15, reachT);
        targetRightArmZ = THREE.MathUtils.lerp(0.09, 0.42, reachT);
        targetRightForearmX = THREE.MathUtils.lerp(-0.20, -1.10, reachT);
        targetBodyYRot = -0.12 * reachT;
        targetSwordRotX = 2.26;
        targetSwordRotY = 0.31;
        targetSwordRotZ = 1.51;
        targetBatSlideY = -0.08;
        if (this.valatine.swordGroup && !this.valatine.swordGroup.visible) {
          this.valatine.swordGroup.rotation.set(2.26, 0.31, 1.51);
        }
      } else {
        wantSpecialPoseBat = true;
        specialPoseHolding = true;
        const dragStart = alreadyEquippedBat ? 0.0 : 0.34;
        const dragEnd = alreadyEquippedBat ? 1.05 : 1.40;
        const dragT = THREE.MathUtils.smoothstep(tPose, dragStart, dragEnd);
        const stanceT = THREE.MathUtils.smoothstep(tPose, alreadyEquippedBat ? 0.0 : 0.25, dragEnd - 0.15);
        const breath = Math.sin(elapsed * 2.0) * 0.008 * dragT;

        // Wide spread legs, hips shifted right, head tilted left, bat dragged straight up behind neck
        targetPelvisX = THREE.MathUtils.lerp(0, 0.036, stanceT);
        targetPelvisY = THREE.MathUtils.lerp(0.45, 0.436, stanceT) + breath * 0.5;
        targetPelvisZRot = THREE.MathUtils.lerp(0, -0.055, stanceT);

        targetBodyX = THREE.MathUtils.lerp(0, -0.02, stanceT);
        targetBodyYRot = THREE.MathUtils.lerp(alreadyEquippedBat ? 0 : -0.12, -0.04, stanceT);
        targetBodyZRot = THREE.MathUtils.lerp(0, 0.05, stanceT);

        targetHeadX = THREE.MathUtils.lerp(0, 0.05, stanceT);
        targetHeadY = THREE.MathUtils.lerp(0, -0.10, stanceT);
        targetHeadZ = THREE.MathUtils.lerp(0, 0.18, stanceT) + breath * 0.6;

        targetLeftHipZ = THREE.MathUtils.lerp(0, -0.24, stanceT);
        targetRightHipZ = THREE.MathUtils.lerp(0, 0.24, stanceT);
        targetLeftHipX = THREE.MathUtils.lerp(0, -0.04, stanceT);
        targetRightHipX = THREE.MathUtils.lerp(0, -0.04, stanceT);
        targetLeftKneeX = THREE.MathUtils.lerp(0, 0.08, stanceT);
        targetRightKneeX = THREE.MathUtils.lerp(0, 0.08, stanceT);
        targetLeftAnkleZ = THREE.MathUtils.lerp(0, 0.20, stanceT);
        targetRightAnkleZ = THREE.MathUtils.lerp(0, -0.20, stanceT);

        targetLeftArmX = THREE.MathUtils.lerp(0, 0.06, stanceT);
        targetLeftArmY = 0;
        targetLeftArmZ = THREE.MathUtils.lerp(-0.09, -0.44, stanceT);
        targetLeftForearmX = -0.20;

        targetRightArmX = THREE.MathUtils.lerp(0.85, 4.083, dragT);
        targetRightArmY = THREE.MathUtils.lerp(-0.15, 0.18, dragT);
        targetRightArmZ = THREE.MathUtils.lerp(0.42, 1.86, dragT);
        targetRightForearmX = THREE.MathUtils.lerp(-1.10, -2.12, dragT);

        targetSwordRotX = 2.26;
        targetSwordRotY = THREE.MathUtils.lerp(0.31, 3.383, dragT);
        targetSwordRotZ = THREE.MathUtils.lerp(1.51, 0.22, dragT);
        targetBatSlideY = THREE.MathUtils.lerp(-0.08, -0.12, dragT);
      }
    } else if (mechanicIdleCanRun && this.idleTimer > 1.0) {
      const tMech = (this.idleTimer - 1.0) % 12.8;
      if (tMech < 2.2) {
        // Idle 1: One-handed pipe wrench toss straight up + 360 spin + clean catch
        specialPoseHolding = true;
        if (tMech < 0.26) {
          const w = THREE.MathUtils.smoothstep(tMech, 0, 0.26);
          targetRightArmX = THREE.MathUtils.lerp(-0.22, -0.34, w);
          targetRightArmZ = THREE.MathUtils.lerp(0.18, 0.14, w);
          targetRightForearmX = THREE.MathUtils.lerp(-0.42, -0.62, w);
          targetBodyX = 0.04 * w;
        } else if (tMech < 1.62) {
          const flick = THREE.MathUtils.smoothstep(tMech, 0.26, 0.44);
          const settle = 1 - THREE.MathUtils.smoothstep(tMech, 1.46, 1.62);
          targetRightArmX = THREE.MathUtils.lerp(-0.34, -0.62, flick * settle);
          targetRightArmZ = 0.14;
          targetRightForearmX = THREE.MathUtils.lerp(-0.62, -0.88, flick * settle);
          targetBodyX = -0.04 * flick * settle;
          targetHeadX = -0.22 * flick * settle;
          targetSwordRotX = Math.PI * 0.48;
          if (tMech >= 0.40 && tMech <= 1.50) {
            const u = (tMech - 0.40) / 1.10;
            targetWrenchTossY = 0.72 * 4 * u * (1 - u);
            targetWrenchSpinX = u * Math.PI * 2.0;
          }
        } else {
          // Catch cushion
          const catchEnv = Math.sin(THREE.MathUtils.clamp((tMech - 1.62) / 0.58, 0, 1) * Math.PI);
          targetRightArmX = THREE.MathUtils.lerp(-0.22, -0.40, catchEnv);
          targetRightArmZ = 0.18;
          targetRightForearmX = THREE.MathUtils.lerp(-0.42, -0.78, catchEnv);
          targetHeadX = -0.06 * catchEnv;
        }
      } else if (tMech >= 3.4 && tMech < 9.6) {
        // Idle 2: Shrug black jacket off onto back + relaxed side stance with red inner sleeves & wrench by thigh
        specialPoseHolding = true;
        if (tMech < 4.05) {
          const shrug = Math.sin(THREE.MathUtils.clamp((tMech - 3.4) / 0.65, 0, 1) * Math.PI);
          wantMechanicJacketOnBack = tMech >= 3.82;
          targetLeftArmX = 0.58 * shrug;
          targetLeftArmZ = -0.10 - 0.36 * shrug;
          targetLeftForearmX = -0.22 - 1.12 * shrug;
          targetRightArmX = -0.20 + 0.68 * shrug;
          targetRightArmZ = 0.18 + 0.34 * shrug;
          targetRightForearmX = -0.40 - 0.92 * shrug;
          targetBodyX = 0.08 * shrug;
        } else if (tMech < 8.95) {
          wantMechanicJacketOnBack = true;
          const poseIn = THREE.MathUtils.smoothstep(tMech, 4.05, 4.65);
          const poseOut = 1 - THREE.MathUtils.smoothstep(tMech, 8.45, 8.95);
          const env = poseIn * poseOut;
          const breath = Math.sin(elapsed * 2.0) * 0.006 * env;

          targetPelvisY = 0.45 - 0.012 * env + breath * 0.5;
          targetPelvisYRot = -0.18 * env;
          targetBodyYRot = -0.28 * env;
          targetBodyZRot = 0.04 * env;
          targetHeadY = 0.34 * env;
          targetHeadZ = 0.05 * env;

          targetLeftHipX = 0.14 * env;
          targetLeftKneeX = 0.16 * env;
          targetRightHipX = -0.10 * env;
          targetLeftAnkleX = -0.12 * env;

          targetLeftArmX = 0.14 * env;
          targetLeftArmZ = THREE.MathUtils.lerp(-0.09, -0.26, env);
          targetLeftForearmX = THREE.MathUtils.lerp(-0.20, -0.58, env);

          // Casual right hand holding red pipe wrench down beside thigh (exact ref #3 pose)
          targetRightArmX = THREE.MathUtils.lerp(-0.22, 0.06, env);
          targetRightArmY = THREE.MathUtils.lerp(0, 0.06, env);
          targetRightArmZ = THREE.MathUtils.lerp(0.18, 0.26, env);
          targetRightForearmX = THREE.MathUtils.lerp(-0.42, -0.36, env);
          targetSwordRotX = THREE.MathUtils.lerp(Math.PI * 0.48, Math.PI * 0.72, env);
          targetSwordRotY = 0.12 * env;
          targetSwordRotZ = 0.16 * env;
        } else {
          const putBack = Math.sin(THREE.MathUtils.clamp((tMech - 8.95) / 0.65, 0, 1) * Math.PI);
          wantMechanicJacketOnBack = tMech < 9.28;
          targetLeftArmX = 0.58 * putBack;
          targetLeftArmZ = -0.10 - 0.36 * putBack;
          targetLeftForearmX = -0.22 - 1.12 * putBack;
          targetRightArmX = -0.20 + 0.68 * putBack;
          targetRightArmZ = 0.18 + 0.34 * putBack;
          targetRightForearmX = -0.40 - 0.92 * putBack;
          targetBodyX = 0.08 * putBack;
        }
      }
    } else if (this.valatine.rightArmPivot.rotation.x > Math.PI) {
      this.valatine.rightArmPivot.rotation.x -= Math.PI * 2;
      if (this.valatine.swordGroup && this.valatine.swordGroup.rotation.y > Math.PI) {
        this.valatine.swordGroup.rotation.y -= Math.PI * 2;
      }
    }

    if (wantSpecialPoseBat !== this.specialIdleBatDrawn || wantMechanicJacketOnBack !== this.mechanicJacketOnBack) {
      this.specialIdleBatDrawn = wantSpecialPoseBat;
      this.mechanicJacketOnBack = wantMechanicJacketOnBack;
      this.syncHeldPropVisuals(isSwimmingNow);
      this.syncWardrobeAppearance();
    }

    // House repair plank carry / hammer strike / well water sipping pose overlays
    if (this.repairActionTimer > 0) {
      this.repairActionTimer = Math.max(0, this.repairActionTimer - dt);
      this.setValatineRepairProps(false, true);
      const strike = Math.abs(Math.sin(elapsed * 11.5));
      targetRightArmX = -0.68 - strike * 1.05;
      targetRightForearmX = -0.55 - strike * 0.45;
      targetLeftArmX = -0.45;
      targetLeftForearmX = -0.52;
      if (this.repairActionTimer <= 0 && this.pendingRepairAdvance) {
        const cb = this.pendingRepairAdvance;
        this.pendingRepairAdvance = null;
        this.setValatineRepairProps(this.repairHasPlank, false);
        cb();
      }
    } else if (this.repairHasPlank && isMeadow && !isIndoors) {
      this.setValatineRepairProps(true, false);
      targetLeftArmX = -0.78;
      targetLeftArmZ = -0.18;
      targetLeftForearmX = -0.82;
      targetRightArmX = -0.78;
      targetRightArmZ = 0.18;
      targetRightForearmX = -0.82;
    } else {
      this.setValatineRepairProps(false, false);
    }

    if (this.wellSipAnimTimer > 0) {
      this.wellSipAnimTimer = Math.max(0, this.wellSipAnimTimer - dt);
      const sipWave = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
      targetRightArmX = -1.12 - sipWave * 0.25;
      targetRightArmY = -0.24;
      targetRightArmZ = 0.08;
      targetRightForearmX = -1.28 - sipWave * 0.24;
      targetHeadX -= 0.1 * sipWave;
    } else if (this.activeDrink && !isSwimmingNow) {
      if (this.sipTimer > 0) {
        const sipWave = 0.5 + 0.5 * Math.sin(elapsed * 3.8);
        targetRightArmX = -1.08 - sipWave * 0.24;
        targetRightArmY = -0.26;
        targetRightArmZ = 0.08;
        targetRightForearmX = -1.25 - sipWave * 0.24;
        targetHeadX -= 0.08 * sipWave;
      } else {
        targetRightArmX = -0.35;
        targetRightArmY = -0.14;
        targetRightArmZ = 0.12;
        targetRightForearmX = -1.1;
      }
    } else if (this.activeFruit && !isSwimmingNow) {
      const biteWave = 0.5 + 0.5 * Math.sin(elapsed * 4.4);
      targetRightArmX = -1.05 - biteWave * 0.28;
      targetRightArmY = -0.24;
      targetRightArmZ = 0.08;
      targetRightForearmX = -1.22 - biteWave * 0.26;
      targetHeadX -= 0.1 * biteWave;
    } else if (
      (this.equippedSwordId ||
        (this.equippedOutfitId === 'special_crimson_mechanic' && !this.equippedInventoryItem)) &&
      !isSwimmingNow
    ) {
      if (this.weaponAttackTimer > 0) {
        const p = 1 - this.weaponAttackTimer / 0.44;
        if (this.weaponAttackKind === 'bat' || this.weaponAttackKind === 'wrench') {
          if (p < 0.32) {
            const w = p / 0.32;
            targetBodyYRot = -0.35 * w;
            targetRightArmX = -1.35 * w;
            targetRightArmY = -0.68 * w;
            targetRightArmZ = 0.58 * w;
            targetRightForearmX = -0.78 * w;
          } else {
            const s = Math.sin(((p - 0.32) / 0.68) * Math.PI);
            targetBodyYRot = -0.35 + 0.92 * s;
            targetRightArmX = -1.25;
            targetRightArmY = -0.68 + 1.95 * s;
            targetRightArmZ = 0.48 - 0.32 * s;
            targetRightForearmX = -0.35;
          }
        } else {
          // Spear forward thrust lunge
          const lunge = Math.sin(p * Math.PI);
          targetBodyYRot = 0.28 * lunge;
          targetRightArmX = -1.48 * lunge - 0.25;
          targetRightArmY = 0.12 * lunge;
          targetRightArmZ = 0.14;
          targetRightForearmX = -0.18 * (1 - lunge) - 0.08;
        }
      } else if (this.treeActionHeld && this.equippedSwordId === 'hand_saw') {
        const stroke = Math.sin(elapsed * 19.0);
        targetRightArmX = -1.12 + stroke * 0.36;
        targetRightArmY = -0.18;
        targetRightArmZ = 0.22;
        targetRightForearmX = -0.58 - stroke * 0.42;
      } else if (this.treeActionHeld && this.equippedSwordId === 'wood_axe') {
        const chop = 0.5 - 0.5 * Math.cos(elapsed * 14.5);
        targetRightArmX = -2.18 + chop * 1.92;
        targetRightArmY = 0.24 - chop * 0.42;
        targetRightArmZ = 0.36 - chop * 0.22;
        targetRightForearmX = -0.78 + chop * 0.56;
      } else if (this.swordFlourishTimer > 0) {
        const swing = Math.sin((1 - this.swordFlourishTimer / 0.85) * Math.PI);
        targetRightArmX = -1.85 * swing - 0.32;
        targetRightArmY = 0.22 * swing;
        targetRightArmZ = 0.30;
        targetRightForearmX = -0.55;
      } else if (horizSpeed <= 0.28 && !specialPoseHolding) {
        targetRightArmX = this.equippedSwordId === 'baseball_bat' ? -0.38 : -0.22;
        targetRightArmZ = 0.18;
        targetRightForearmX = this.equippedSwordId === 'baseball_bat' ? -0.62 : -0.42;
      }
    } else if (
      this.equippedInventoryItem === 'camera' &&
      !isSwimmingNow &&
      !(this.cameraSelfieMode && this.activePoseId !== 'none')
    ) {
      if (this.cameraSelfieMode) {
        // Holding bellows camera toward self in front
        targetRightArmX = -0.42;
        targetRightArmY = 0.12;
        targetRightArmZ = 0.16;
        targetRightForearmX = -0.68;
      } else {
        // Raising vintage bellows camera forward toward shot subject
        targetRightArmX = -0.78 + Math.sin(elapsed * 1.9) * 0.015;
        targetRightArmY = -0.06;
        targetRightArmZ = 0.08;
        targetRightForearmX = -0.95;
      }
    }

    // Expressive Camera Pose Menu Overrides (active in Photo/Video Camera Mode)
    if (
      this.cameraModeActive &&
      this.activePoseId !== 'none' &&
      !isSwimmingNow &&
      !gliding &&
      !cutsceneActive &&
      !dressingMode &&
      horizSpeed <= 0.45
    ) {
      const sway = Math.sin(elapsed * 2.8);
      if (this.activePoseId === 'wave') {
        targetPelvisZRot = 0.04;
        targetBodyYRot = -0.1;
        targetHeadX = -0.06;
        targetHeadY = 0.14;
        targetLeftArmX = 0.08;
        targetLeftArmZ = -0.24;
        targetLeftForearmX = -0.92;
        targetRightArmX = -2.18;
        targetRightArmZ = 0.56 + sway * 0.24;
        targetRightForearmX = -0.62 + sway * 0.16;
      } else if (this.activePoseId === 'peace') {
        targetPelvisZRot = -0.05;
        targetRightHipX = -0.14;
        targetRightKneeX = 0.28;
        targetBodyYRot = 0.14;
        targetHeadX = -0.05;
        targetHeadY = -0.12;
        targetLeftArmX = 0.1;
        targetLeftArmZ = -0.28;
        targetLeftForearmX = -0.96;
        targetRightArmX = -1.24;
        targetRightArmY = -0.16;
        targetRightArmZ = 0.34;
        targetRightForearmX = -1.28;
      } else if (this.activePoseId === 'heart') {
        targetPelvisY += 0.018;
        targetBodyX = -0.04;
        targetHeadX = -0.08;
        targetHeadY = Math.sin(elapsed * 1.5) * 0.08;
        targetLeftArmX = -2.05;
        targetLeftArmY = -0.18;
        targetLeftArmZ = -0.44;
        targetLeftForearmX = -1.16;
        targetRightArmX = -2.05;
        targetRightArmY = 0.18;
        targetRightArmZ = 0.44;
        targetRightForearmX = -1.16;
      } else if (this.activePoseId === 'hips') {
        targetPelvisZRot = 0.05;
        targetRightHipX = -0.1;
        targetRightKneeX = 0.18;
        targetBodyX = -0.06;
        targetHeadX = -0.04;
        targetLeftArmX = 0.14;
        targetLeftArmZ = -0.42;
        targetLeftForearmX = -1.18;
        targetRightArmX = 0.14;
        targetRightArmZ = 0.42;
        targetRightForearmX = -1.18;
      } else if (this.activePoseId === 'shy') {
        targetPelvisY = 0.43;
        targetLeftHipX = -0.08;
        targetRightHipX = -0.08;
        targetLeftKneeX = 0.16;
        targetRightKneeX = 0.16;
        targetBodyX = 0.06;
        targetHeadX = 0.12;
        targetHeadY = 0.18 + sway * 0.06;
        targetLeftArmX = -0.46;
        targetLeftArmY = 0.32;
        targetLeftArmZ = -0.04;
        targetLeftForearmX = -1.04;
        targetRightArmX = -0.46;
        targetRightArmY = -0.32;
        targetRightArmZ = 0.04;
        targetRightForearmX = -1.04;
      } else if (this.activePoseId === 'star') {
        targetPelvisY = 0.48 + Math.abs(sway) * 0.025;
        targetBodyX = -0.11;
        targetHeadX = -0.16;
        targetLeftHipX = -0.12;
        targetRightHipX = 0.14;
        targetLeftKneeX = 0.12;
        targetRightKneeX = 0.38;
        targetLeftArmX = -1.78;
        targetLeftArmZ = -0.82;
        targetLeftForearmX = -0.22;
        targetRightArmX = -1.78;
        targetRightArmZ = 0.82;
        targetRightForearmX = -0.22;
      }
    }

    // Dynamic rain reaction: '?' look-up -> animated umbrella open (LEFT hand!) -> right hand remains free for bat/axe/saw/spear -> sky check -> close
    const cabinSpot = isForest ? this.whisperingForestWorld?.treehouseCabinSpot : null;
    const underCabinRoof = Boolean(
      cabinSpot &&
        Math.hypot(this.playerPos.x - cabinSpot.x, this.playerPos.z - cabinSpot.z) < 4.2 &&
        this.playerPos.y >= cabinSpot.y - 0.5,
    );
    const underTavernRoof =
      this.insideRestaurant ||
      this.insideCafe ||
      this.insideMikeHouse ||
      underCabinRoof ||
      this.isOutdoorRestaurantSeat() ||
      Boolean(this.sitBench?.id.startsWith('meadow_cafe_seat_'));
    const rainActiveNow = !underTavernRoof && (this.weatherIsRaining || this.rainMix > 0.25);
    const rainStoppedNow = underTavernRoof || (!this.weatherIsRaining && this.rainMix < 0.25);
    const canHoldUmbrella =
      !isSwimmingNow && !gliding && !cutsceneActive && !dressingMode && !underTavernRoof;

    if (!canHoldUmbrella) {
      if (this.playerRainState !== 'dry') {
        this.playerRainState = 'dry';
        this.playerRainStateTimer = 0;
        if (this.valatine.questionMarkSprite) this.valatine.questionMarkSprite.visible = false;
        if (this.valatine.umbrellaPivot) this.valatine.umbrellaPivot.visible = false;
        this.syncHeldPropVisuals(isSwimmingNow);
      }
    } else {
      if (this.playerRainState === 'dry') {
        if (rainActiveNow) {
          this.playerRainState = 'surprised';
          this.playerRainStateTimer = 0;
        }
      } else if (this.playerRainState === 'surprised') {
        this.playerRainStateTimer += dt;
        targetHeadX = -0.44;
        targetHeadY = Math.sin(elapsed * 5.2) * 0.20;
        if (this.valatine.questionMarkSprite) {
          this.valatine.questionMarkSprite.visible = true;
          const pop = Math.min(1, this.playerRainStateTimer / 0.22);
          const s = (0.35 + Math.sin(elapsed * 8.0) * 0.03) * (0.4 + 0.6 * pop);
          this.valatine.questionMarkSprite.scale.set(s, s, 1);
          this.valatine.questionMarkSprite.position.y = 0.40 + Math.sin(elapsed * 7.0) * 0.025;
        }
        if (horizSpeed <= 0.28 && !this.isSitting) {
          targetLeftArmX = -0.30;
          targetLeftArmZ = -0.18;
          targetLeftForearmX = -0.58;
        }
        if (this.playerRainStateTimer >= 1.35) {
          this.playerRainState = 'opening';
          this.playerRainStateTimer = 0;
          if (this.valatine.questionMarkSprite) this.valatine.questionMarkSprite.visible = false;
          this.syncHeldPropVisuals(isSwimmingNow);
        }
      } else if (this.playerRainState === 'opening') {
        this.playerRainStateTimer += dt;
        const openT = THREE.MathUtils.smoothstep(this.playerRainStateTimer, 0, 0.72);
        if (this.valatine.umbrellaPivot) this.valatine.umbrellaPivot.visible = true;
        if (this.valatine.umbrellaCanopyPivot) {
          const cR = THREE.MathUtils.lerp(0.15, 1.0, openT);
          const cH = THREE.MathUtils.lerp(1.32, 1.0, openT);
          this.valatine.umbrellaCanopyPivot.scale.set(cR, cH, cR);
        }
        targetLeftArmX = THREE.MathUtils.lerp(targetLeftArmX, -0.86, openT);
        targetLeftArmY = THREE.MathUtils.lerp(targetLeftArmY, -0.02, openT);
        targetLeftArmZ = THREE.MathUtils.lerp(targetLeftArmZ, -0.12, openT);
        targetLeftForearmX = THREE.MathUtils.lerp(targetLeftForearmX, -0.82, openT);
        if (this.playerRainStateTimer >= 0.72) {
          this.playerRainState = 'umbrella';
          this.playerRainStateTimer = 0;
        }
      } else if (this.playerRainState === 'umbrella') {
        if (this.valatine.umbrellaPivot) this.valatine.umbrellaPivot.visible = true;
        if (this.valatine.umbrellaCanopyPivot) this.valatine.umbrellaCanopyPivot.scale.set(1, 1, 1);
        const holdBob =
          horizSpeed > 0.28 ? Math.sin(this.animRunPhase) * 0.04 : Math.sin(elapsed * 2.0) * 0.015;
        targetLeftArmX = -0.86 + holdBob;
        targetLeftArmY = -0.02;
        targetLeftArmZ = -0.12;
        targetLeftForearmX = -0.82;
        if (rainStoppedNow) {
          this.playerRainState = 'checking';
          this.playerRainStateTimer = 0;
        }
      } else if (this.playerRainState === 'checking') {
        if (rainActiveNow) {
          this.playerRainState = 'umbrella';
          this.playerRainStateTimer = 0;
        } else {
          this.playerRainStateTimer += dt;
          if (this.valatine.umbrellaPivot) this.valatine.umbrellaPivot.visible = true;
          if (this.valatine.umbrellaCanopyPivot) this.valatine.umbrellaCanopyPivot.scale.set(1, 1, 1);
          targetLeftArmX = -0.86;
          targetLeftArmY = -0.02;
          targetLeftArmZ = -0.12;
          targetLeftForearmX = -0.82;

          // Extend free right hand out past the umbrella rim when not holding a weapon/drink/fruit
          if (!this.equippedSwordId && !this.activeDrink && !this.activeFruit && this.equippedInventoryItem !== 'camera') {
            const reachEnv = Math.sin(
              THREE.MathUtils.clamp(this.playerRainStateTimer / 1.95, 0, 1) * Math.PI,
            );
            const checkPulse = Math.sin(this.playerRainStateTimer * 5.2) * 0.05;
            targetRightArmX = THREE.MathUtils.lerp(targetRightArmX, -1.04 + checkPulse, reachEnv);
            targetRightArmY = THREE.MathUtils.lerp(targetRightArmY, 0.32, reachEnv);
            targetRightArmZ = THREE.MathUtils.lerp(targetRightArmZ, 0.52, reachEnv);
            targetRightForearmX = THREE.MathUtils.lerp(targetRightForearmX, -0.14, reachEnv);
            targetHeadX = THREE.MathUtils.lerp(targetHeadX, -0.22, reachEnv);
            targetHeadY = THREE.MathUtils.lerp(targetHeadY, 0.28, reachEnv);
          }

          if (this.playerRainStateTimer >= 1.95) {
            this.playerRainState = 'closing';
            this.playerRainStateTimer = 0;
          }
        }
      } else if (this.playerRainState === 'closing') {
        this.playerRainStateTimer += dt;
        const closeT = THREE.MathUtils.smoothstep(this.playerRainStateTimer, 0, 0.72);
        if (this.valatine.umbrellaPivot) this.valatine.umbrellaPivot.visible = true;
        if (this.valatine.umbrellaCanopyPivot) {
          const cR = THREE.MathUtils.lerp(1.0, 0.15, closeT);
          const cH = THREE.MathUtils.lerp(1.0, 1.32, closeT);
          this.valatine.umbrellaCanopyPivot.scale.set(cR, cH, cR);
        }
        targetLeftArmX = THREE.MathUtils.lerp(-0.86, targetLeftArmX, closeT);
        targetLeftArmY = THREE.MathUtils.lerp(-0.02, targetLeftArmY, closeT);
        targetLeftArmZ = THREE.MathUtils.lerp(-0.12, targetLeftArmZ, closeT);
        targetLeftForearmX = THREE.MathUtils.lerp(-0.82, targetLeftForearmX, closeT);
        if (this.playerRainStateTimer >= 0.72) {
          if (this.valatine.umbrellaPivot) this.valatine.umbrellaPivot.visible = false;
          this.playerRainState = 'dry';
          this.playerRainStateTimer = 0;
          this.syncHeldPropVisuals(isSwimmingNow);
        }
      }
    }

    // Raise left forearm gently forward when carrying Whispering Forest lantern with no umbrella open
    if (
      this.hasForestLantern &&
      this.phase === 'whispering_forest' &&
      (this.playerRainState === 'dry' || this.playerRainState === 'surprised') &&
      !isSwimmingNow &&
      !gliding &&
      !cutsceneActive &&
      !dressingMode &&
      !this.isSitting &&
      !specialPoseHolding
    ) {
      targetLeftArmX = -0.46 + (horizSpeed > 0.28 ? Math.sin(this.animRunPhase) * 0.06 : Math.sin(elapsed * 2.1) * 0.015);
      targetLeftArmY = 0.05;
      targetLeftArmZ = -0.14;
      targetLeftForearmX = -0.88;
    }

    if (this.valatine.lanternLight) {
      this.valatine.lanternLight.intensity = this.valatine.lanternProp?.visible
        ? 4.4 + Math.sin(elapsed * 9.5) * 0.22
        : 0;
    }

    if (!cutsceneActive) {
      const animRate = isSwimmingNow ? 10 : this.grounded && horizSpeed > 0.28 ? 20 : 14;
      this.valatine.pelvisGroup.position.x = THREE.MathUtils.damp(this.valatine.pelvisGroup.position.x, targetPelvisX, animRate, dt);
      this.valatine.pelvisGroup.position.y = THREE.MathUtils.damp(this.valatine.pelvisGroup.position.y, targetPelvisY, animRate, dt);
      this.valatine.pelvisGroup.rotation.x = THREE.MathUtils.damp(this.valatine.pelvisGroup.rotation.x, targetPelvisXRot, animRate, dt);
      this.valatine.pelvisGroup.rotation.y = THREE.MathUtils.damp(this.valatine.pelvisGroup.rotation.y, targetPelvisYRot, animRate, dt);
      this.valatine.pelvisGroup.rotation.z = THREE.MathUtils.damp(this.valatine.pelvisGroup.rotation.z, targetPelvisZRot, animRate, dt);

      this.valatine.bodyGroup.position.y = THREE.MathUtils.damp(this.valatine.bodyGroup.position.y, targetBodyY, animRate, dt);
      this.valatine.bodyGroup.rotation.x = THREE.MathUtils.damp(this.valatine.bodyGroup.rotation.x, targetBodyX, animRate, dt);
      this.valatine.bodyGroup.rotation.y = THREE.MathUtils.damp(this.valatine.bodyGroup.rotation.y, targetBodyYRot, animRate, dt);
      this.valatine.bodyGroup.rotation.z = THREE.MathUtils.damp(this.valatine.bodyGroup.rotation.z, targetBodyZRot, animRate, dt);
      this.valatine.headGroup.rotation.x = THREE.MathUtils.damp(this.valatine.headGroup.rotation.x, targetHeadX, animRate, dt);
      this.valatine.headGroup.rotation.y = THREE.MathUtils.damp(this.valatine.headGroup.rotation.y, targetHeadY, animRate, dt);
      this.valatine.headGroup.rotation.z = THREE.MathUtils.damp(this.valatine.headGroup.rotation.z, targetHeadZ, animRate, dt);

      this.valatine.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftLegPivot.rotation.x, targetLeftHipX, animRate, dt);
      this.valatine.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightLegPivot.rotation.x, targetRightHipX, animRate, dt);
      this.valatine.leftLegPivot.rotation.z = THREE.MathUtils.damp(this.valatine.leftLegPivot.rotation.z, targetLeftHipZ, animRate, dt);
      this.valatine.rightLegPivot.rotation.z = THREE.MathUtils.damp(this.valatine.rightLegPivot.rotation.z, targetRightHipZ, animRate, dt);
      this.valatine.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftKneePivot.rotation.x, targetLeftKneeX, animRate, dt);
      this.valatine.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightKneePivot.rotation.x, targetRightKneeX, animRate, dt);
      this.valatine.leftAnklePivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftAnklePivot.rotation.x, targetLeftAnkleX, animRate, dt);
      this.valatine.rightAnklePivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightAnklePivot.rotation.x, targetRightAnkleX, animRate, dt);
      this.valatine.leftAnklePivot.rotation.z = THREE.MathUtils.damp(this.valatine.leftAnklePivot.rotation.z, targetLeftAnkleZ, animRate, dt);
      this.valatine.rightAnklePivot.rotation.z = THREE.MathUtils.damp(this.valatine.rightAnklePivot.rotation.z, targetRightAnkleZ, animRate, dt);

      this.valatine.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftArmPivot.rotation.x, targetLeftArmX, animRate, dt);
      this.valatine.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightArmPivot.rotation.x, targetRightArmX, animRate, dt);
      this.valatine.leftArmPivot.rotation.y = THREE.MathUtils.damp(this.valatine.leftArmPivot.rotation.y, targetLeftArmY, animRate, dt);
      this.valatine.rightArmPivot.rotation.y = THREE.MathUtils.damp(this.valatine.rightArmPivot.rotation.y, targetRightArmY, animRate, dt);
      this.valatine.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.valatine.leftArmPivot.rotation.z, targetLeftArmZ, animRate, dt);
      this.valatine.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.valatine.rightArmPivot.rotation.z, targetRightArmZ, animRate, dt);
      this.valatine.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.leftForearmPivot.rotation.x, targetLeftForearmX, animRate, dt);
      this.valatine.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.valatine.rightForearmPivot.rotation.x, targetRightForearmX, animRate, dt);
      if (this.valatine.swordGroup) {
        this.valatine.swordGroup.rotation.x = THREE.MathUtils.damp(this.valatine.swordGroup.rotation.x, targetSwordRotX, 12, dt);
        this.valatine.swordGroup.rotation.y = THREE.MathUtils.damp(this.valatine.swordGroup.rotation.y, targetSwordRotY, 12, dt);
        this.valatine.swordGroup.rotation.z = THREE.MathUtils.damp(this.valatine.swordGroup.rotation.z, targetSwordRotZ, 12, dt);
      }
      if (this.valatine.batGroup) {
        this.valatine.batGroup.position.y = THREE.MathUtils.damp(this.valatine.batGroup.position.y, targetBatSlideY, 12, dt);
      }
      if (this.valatine.wrenchGroup) {
        this.valatine.wrenchGroup.position.y = targetWrenchTossY > 0.001
          ? targetWrenchTossY
          : THREE.MathUtils.damp(this.valatine.wrenchGroup.position.y, 0, 18, dt);
      }
      if (this.valatine.wrenchSpinPivot) {
        if (targetWrenchSpinX > 0.001) {
          this.valatine.wrenchSpinPivot.rotation.x = targetWrenchSpinX;
        } else {
          if (this.valatine.wrenchSpinPivot.rotation.x > Math.PI) {
            this.valatine.wrenchSpinPivot.rotation.x -= Math.PI * 2;
          }
          this.valatine.wrenchSpinPivot.rotation.x = THREE.MathUtils.damp(
            this.valatine.wrenchSpinPivot.rotation.x,
            0,
            18,
            dt,
          );
        }
      }
    } else {
      const allowCutsceneUmbrella =
        this.miyaStage !== 'seagull_attack' &&
        !(this.miyaStage === 'rescue_cutscene' && this.miyaStageTimer < 4.4);
      this.syncCutsceneRainUmbrella(this.valatine, elapsed, allowCutsceneUmbrella);
    }

    this.valatine.wardrobe?.animateSkirts(
      this.valatine.leftLegPivot.rotation.x,
      this.valatine.rightLegPivot.rotation.x,
      this.isSitting,
      dt,
    );

    if (!cutsceneActive) {
      this.updatePlayerBlink(dt);
    }

    this.animateHair(
      elapsed,
      cutsceneActive ? 1.5 : 1.5 + horizSpeed * 0.65 + (gliding ? 3.5 : 0),
      cutsceneActive || this.grounded ? 0 : this.playerVel.y,
      cutsceneActive ? 0 : turnRate,
    );

    const hidePlayerForFirstPersonCam =
      this.cameraModeActive &&
      !this.cameraSelfieMode &&
      !this.cameraDroneMode &&
      !dressingMode &&
      !cutsceneActive;
    this.valatine.root.visible = !hidePlayerForFirstPersonCam;

    // Subtle surface ripple ring when wading or swimming in sea
    if (inWaterNow && this.waterRippleRing && !cutsceneActive && !hidePlayerForFirstPersonCam) {
      this.waterRippleRing.visible = true;
      this.waterRippleRing.position.set(this.playerPos.x, waterLevel + 0.04, this.playerPos.z);
      const pulse = 1.0 + Math.sin(elapsed * 4.0) * 0.16 + Math.min(0.45, horizSpeed * 0.08);
      this.waterRippleRing.scale.setScalar(pulse);
    } else if (this.waterRippleRing) {
      this.waterRippleRing.visible = false;
    }

    // Contact shadow grounded directly beneath player (hidden when submerged in water or in 1st-person lens)
    const shadowY = getSupportShadowY(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y,
      colliders,
      terrainHeightAt,
    );
    this.contactShadow.visible = !inWaterNow && !hidePlayerForFirstPersonCam;
    this.contactShadow.position.set(this.playerPos.x, shadowY + 0.03, this.playerPos.z);
    const heightAboveFloor = Math.max(0, this.playerPos.y - shadowY);
    const shadowScale = Math.max(0.45, 1 - heightAboveFloor * 0.14);
    this.contactShadow.scale.setScalar(shadowScale);

    // Interactable proximity check + automatic beach seashell pickup
    if (cutsceneActive) {
      this.activeInteractable = null;
      if (this.forestCaptureState?.active) {
        const cap = this.forestCaptureState;
        _camTargetPos.set(
          this.playerPos.x + 3.6,
          this.playerPos.y + 2.6,
          this.playerPos.z + 4.4,
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(this.playerPos.x, cap.hutX, 0.25),
          this.playerPos.y + 0.95,
          THREE.MathUtils.lerp(this.playerPos.z, cap.hutZ, 0.25),
        );
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 6, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 6, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 6, dt);
        _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-8 * dt));
        this.camera.lookAt(_camLookCurrent);
      } else if (this.ottoStoryStage !== 'none' && this.whisperingForestWorld) {
        const wf = this.whisperingForestWorld;
        const spot = wf.treehouseCabinSpot;
        if (this.ottoStoryStage === 'ask_who' || this.ottoStoryStage === 'mile_shock') {
          _camTargetPos.set(
            wf.lookoutSpot.x + 2.35,
            wf.lookoutSpot.y + 1.85,
            wf.lookoutSpot.z - 2.65,
          );
          _camLookTarget.set(
            (wf.lookoutSpot.x + this.playerPos.x) * 0.5,
            wf.lookoutSpot.y + 1.05,
            (wf.lookoutSpot.z + this.playerPos.z) * 0.5,
          );
        } else {
          _camTargetPos.set(spot.bedX + 1.65, spot.y + 1.95, spot.bedZ + 2.55);
          _camLookTarget.set(spot.bedX + 0.35, spot.y + 0.95, spot.bedZ);
        }
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 6, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 6, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 6, dt);
        _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-8 * dt));
        this.camera.lookAt(_camLookCurrent);
      }
    } else {
      const list = isIsland
        ? (this.islandWorld?.interactables ?? [])
        : isInTavern && this.sailorMeadowWorld
          ? this.sailorMeadowWorld.interiorInteractables
          : isInCafe && this.sailorMeadowWorld
            ? this.sailorMeadowWorld.cafeInteractables
            : isInMikeHouse && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.mikeHouseInteractables
              : isMeadow && this.sailorMeadowWorld
                ? this.sailorMeadowWorld.interactables
                : isForest && this.whisperingForestWorld
                  ? this.whisperingForestWorld.interactables
                  : (this.openWorld?.interactables ?? []);
      let closest: WorldInteractable | null = null;
      let bestDist = Infinity;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (item.consumed) continue;
        if (item.npcAgent?.disabled) continue;
        if (isMeadow && this.sailorMeadowWorld && item.prompt.kind === 'npc') {
          const pool = isInTavern
            ? this.sailorMeadowWorld.interiorResidents
            : isInCafe
              ? this.sailorMeadowWorld.cafeResidents
              : this.sailorMeadowWorld.residents;
          const res = pool.find((r) => r.id === item.id);
          if (res?.disabled) continue;
        }
        const d = Math.hypot(
          this.playerPos.x - item.x,
          this.playerPos.z - item.z,
        );
        if (
          !isIsland &&
          item.prompt.kind === 'seashell' &&
          d < 1.08 &&
          Math.abs(this.playerPos.y - item.y) < 1.8
        ) {
          this.collectSeashell(item);
          continue;
        }
        if (d < item.radius && d < bestDist && Math.abs(this.playerPos.y - item.y) < 3.2) {
          bestDist = d;
          closest = item;
        }
      }
      if (isMeadow && !isIndoors && this.sailorMeadowWorld && this.repairActionTimer <= 0) {
        const repInfo = this.getActiveRepairTarget();
        this.sailorMeadowWorld.setRepairMarkerPos(repInfo ? repInfo.pos : null);
        if (repInfo) {
          const rd = Math.hypot(this.playerPos.x - repInfo.pos.x, this.playerPos.z - repInfo.pos.z);
          if (rd < 2.85) {
            if (!this.dynamicRepairInteractable) {
              this.dynamicRepairInteractable = {
                id: 'meadow_house_repair_step',
                x: repInfo.pos.x,
                y: repInfo.pos.y,
                z: repInfo.pos.z,
                radius: 2.85,
                consumed: false,
                prompt: { id: 'meadow_house_repair_step', label: repInfo.label, kind: 'house_repair' },
                storyTitle: '',
                storyText: '',
                zoneName: 'Denizciler Çayırı',
              };
            } else {
              this.dynamicRepairInteractable.x = repInfo.pos.x;
              this.dynamicRepairInteractable.y = repInfo.pos.y;
              this.dynamicRepairInteractable.z = repInfo.pos.z;
              this.dynamicRepairInteractable.prompt.label = repInfo.label;
            }
            closest = this.dynamicRepairInteractable;
          }
        }
      } else if (isMeadow && this.sailorMeadowWorld) {
        this.sailorMeadowWorld.setRepairMarkerPos(null);
      }
      this.activeInteractable = closest;

      if (
        this.activeMenu &&
        this.activeMenu !== 'build' &&
        this.activeMenu !== 'sleep' &&
        !this.isSitting &&
        !dressingMode &&
        (!closest ||
          (closest.prompt.kind !== 'cafe_counter' &&
            closest.prompt.kind !== 'shop_rack' &&
            closest.prompt.kind !== 'blacksmith' &&
            closest.prompt.kind !== 'market' &&
            closest.prompt.kind !== 'locksmith' &&
            closest.prompt.kind !== 'npc'))
      ) {
        this.activeMenu = null;
        this.emitSnapshot(true);
      }

      const dressSpot = dressingMode
        ? (isForest && this.whisperingForestWorld
            ? this.whisperingForestWorld.treehouseDressingSpot
            : isMeadow && this.sailorMeadowWorld
              ? this.sailorMeadowWorld.boutiqueDressingSpot
              : this.openWorld?.boutiqueDressingSpot)
        : undefined;
      if (dressingMode && dressSpot) {
        // Boutique dressing room camera: landscape frames Valatine on the right half; portrait centers her cleanly below the compact top bar
        const spot = dressSpot;
        const nX = Math.sin(spot.faceYaw);
        const nZ = Math.cos(spot.faceYaw);
        const rX = Math.cos(spot.faceYaw);
        const rZ = -Math.sin(spot.faceYaw);
        const isPortraitAspect = this.camera.aspect < 0.95;
        const dressDist = isPortraitAspect ? 3.25 : 2.48;
        const halfH = dressDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
        const halfW = halfH * this.camera.aspect;
        const camPanLeft = isPortraitAspect ? 0 : THREE.MathUtils.clamp(halfW * 0.22, 0.14, 0.36);
        const lookPanLeft = isPortraitAspect ? 0 : THREE.MathUtils.clamp(halfW * 0.42, 0.24, 0.78);
        const camHeight = isPortraitAspect ? 1.22 : 0.94;
        const lookHeight = isPortraitAspect ? 1.14 : 0.80;

        _camTargetPos.set(
          spot.x + nX * dressDist - rX * camPanLeft,
          spot.y + camHeight,
          spot.z + nZ * dressDist - rZ * camPanLeft,
        );
        _camLookTarget.set(
          spot.x - rX * lookPanLeft,
          spot.y + lookHeight,
          spot.z - rZ * lookPanLeft,
        );

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 12, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 12, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 12, dt);

        _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 14, dt);
        _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 14, dt);
        _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 14, dt);
        this.camera.lookAt(_camLookCurrent);
      } else {
        // Smooth camera optical FOV zoom in Camera Mode
        const targetFov = this.cameraModeActive ? 46 / this.cameraZoomLevel : 46;
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
          this.camera.updateProjectionMatrix();
        }

        if (this.cameraModeActive && this.cameraDroneMode) {
          // Aerial Drone Camera Mode: free 3D flight with upward/downward pitch look
          const lookPitch = -this.camPitch;
          const cosP = Math.cos(lookPitch);
          const lookDirX = cosP * fwdX;
          const lookDirY = Math.sin(lookPitch);
          const lookDirZ = cosP * fwdZ;
          _camTargetPos.copy(this.dronePos);
          _camLookTarget.set(
            this.dronePos.x + lookDirX * 12.0,
            this.dronePos.y + lookDirY * 12.0,
            this.dronePos.z + lookDirZ * 12.0,
          );

          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 14, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 14, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 14, dt);

          _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 16, dt);
          _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 16, dt);
          _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 16, dt);
          this.camera.lookAt(_camLookCurrent);
        } else if (this.cameraModeActive && !this.cameraSelfieMode) {
          // First-Person World Viewfinder: captures surrounding landscape/background with free up/down look
          const lookPitch = -this.camPitch;
          const cosP = Math.cos(lookPitch);
          const lookDirX = cosP * fwdX;
          const lookDirY = Math.sin(lookPitch);
          const lookDirZ = cosP * fwdZ;
          const eyeHeight = this.isSitting ? 1.15 : 1.46;
          _camTargetPos.set(
            this.playerPos.x + fwdX * 0.14,
            this.playerPos.y + eyeHeight,
            this.playerPos.z + fwdZ * 0.14,
          );
          _camLookTarget.set(
            _camTargetPos.x + lookDirX * 12.0,
            _camTargetPos.y + lookDirY * 12.0,
            _camTargetPos.z + lookDirZ * 12.0,
          );

          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 18, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 18, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 18, dt);

          _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 18, dt);
          _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 18, dt);
          _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 18, dt);
          this.camera.lookAt(_camLookCurrent);
        } else {
          // 3rd-Person Behind-Character Orbit Camera (or Selfie Portrait / Interior Close framing)
          let isInsideBuilding = isIndoors;
          if (!isIsland && !isMeadow && this.openWorld) {
            for (let i = 0; i < this.openWorld.buildingCenters.length; i++) {
              const b = this.openWorld.buildingCenters[i];
              if (Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < b.radius) {
                isInsideBuilding = true;
                break;
              }
            }
          }
          const isSelfie = this.cameraModeActive && this.cameraSelfieMode;
          const baseEffectiveDist = isSelfie
            ? 2.85
            : isInsideBuilding
              ? Math.min(this.camDist, 3.65)
              : this.camDist;
          const effectiveDist = baseEffectiveDist;
          const horizDist = Math.cos(this.camPitch) * effectiveDist;
          const vertDist = Math.sin(this.camPitch) * effectiveDist;
          const closeMix = 1.0 - THREE.MathUtils.smoothstep(effectiveDist, 2.0, 4.6);
          const lookAhead = isSelfie ? 0.0 : THREE.MathUtils.lerp(1.15, 0.24, closeMix);
          const lookHeight = isSelfie ? 1.24 : THREE.MathUtils.lerp(1.45, 1.24, closeMix);

          _camTargetPos.set(
            this.playerPos.x - fwdX * horizDist,
            this.playerPos.y +
              (isSelfie
                ? 1.28
                : isInsideBuilding
                  ? 1.45
                  : THREE.MathUtils.lerp(1.65, 1.32, closeMix)) +
              vertDist,
            this.playerPos.z - fwdZ * horizDist,
          );

          _camLookTarget.set(
            this.playerPos.x + fwdX * lookAhead,
            this.playerPos.y + lookHeight,
            this.playerPos.z + fwdZ * lookAhead,
          );

          // Prevent camera from clipping into terrain or tall solid props/doors
          resolveCameraObstruction(_camLookTarget, _camTargetPos, colliders, terrainHeightAt);

          if (interiorOrigin) {
            const camLimX = isInMikeHouse ? 5.82 : 8.35;
            const camLimZ = isInMikeHouse ? 4.72 : 8.35;
            const camMaxY = isInMikeHouse ? interiorOrigin.y + 6.35 : interiorOrigin.y + 5.35;
            _camTargetPos.x = THREE.MathUtils.clamp(_camTargetPos.x, interiorOrigin.x - camLimX, interiorOrigin.x + camLimX);
            _camTargetPos.z = THREE.MathUtils.clamp(_camTargetPos.z, interiorOrigin.z - camLimZ, interiorOrigin.z + camLimZ);
            _camTargetPos.y = THREE.MathUtils.clamp(_camTargetPos.y, interiorOrigin.y + 0.65, camMaxY);
          }

          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 12, dt);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 10, dt);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 12, dt);

          _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 14, dt);
          _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 12, dt);
          _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 14, dt);
          this.camera.lookAt(_camLookCurrent);
        }
      }
    }

    if (isMeadow && this.sailorMeadowWorld) {
      if (this.meadowStoryStage === 'go_to_mike_house' && !isIndoors) {
        const hp = this.sailorMeadowWorld.summitHousePos;
        if (Math.hypot(this.playerPos.x - hp.x, this.playerPos.z - (hp.z + 5.5)) < 13.5) {
          this.startMeadowCutscene('mike_cutscene');
        }
      }
      if (this.isMeadowCutsceneActive()) {
        this.updateMeadowCutscene(elapsed, dt);
      }
    }

    // Project sequential overhead bee speech bubbles from 3D world space into screen space
    if (cutsceneActive || dressingMode || this.activeMenu || this.cameraModeActive || isIndoors || isIsland) {
      this.overheadChats = [];
    } else {
      const rawTalkers: ActiveNpcTalker[] =
        isMeadow && this.sailorMeadowWorld
          ? (this.sailorMeadowWorld.getActiveTalkers?.(elapsed, this.language) ?? [])
          : this.openWorld
            ? getActiveNpcTalkers(this.openWorld.townActivity, elapsed, this.language)
            : [];
      if (rawTalkers.length === 0) {
        this.overheadChats = [];
      } else {
        this.camera.updateMatrixWorld();
        const candidates: { item: OverheadSpeechBubble; distSq: number }[] = [];
        for (let i = 0; i < rawTalkers.length; i++) {
          const tk = rawTalkers[i];
          const dx = tk.x - this.camera.position.x;
          const dy = tk.y - this.camera.position.y;
          const dz = tk.z - this.camera.position.z;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq > 34 * 34) continue;
          _talkerProjVec.set(tk.x, tk.y, tk.z).project(this.camera);
          if (_talkerProjVec.z < -1 || _talkerProjVec.z > 1) continue;
          const sx = (_talkerProjVec.x + 1) * 0.5;
          const sy = (1 - _talkerProjVec.y) * 0.5;
          if (sx < 0.08 || sx > 0.92 || sy < 0.08 || sy > 0.85) continue;
          candidates.push({
            distSq: dSq,
            item: {
              id: tk.id,
              speaker: tk.speaker,
              text: tk.text,
              screenX: sx,
              screenY: sy,
              tone: tk.tone,
            },
          });
        }
        candidates.sort((a, b) => a.distSq - b.distSq);
        this.overheadChats = candidates.slice(0, 4).map((c) => c.item);
      }
    }

    // Move keyLight shadow frustum along with active focus (Valatine or aerial Drone)
    const shadowFocus = droneControl ? this.dronePos : this.playerPos;
    this.keyLight.position.set(
      shadowFocus.x + this.sunWorldDir.x * 32,
      shadowFocus.y + Math.max(10, this.sunWorldDir.y * 34),
      shadowFocus.z + this.sunWorldDir.z * 32,
    );
    this.keyLight.target.position.copy(shadowFocus);
  }

  private updatePortalTransition(elapsed: number, dt: number): void {
    this.transitionTimer += dt;
    this.updateDynamicWeather(elapsed, dt, false);
    const islandWorld = this.islandWorld;
    if (!islandWorld) return;
    islandWorld.update(elapsed);

    // Zoom camera smoothly into the Mysterious Door portal
    _camTargetPos.set(19.9, islandWorld.groundHeightAt(20, 0) + 3.1, 0);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 2.8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 2.8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 0.8, 2.8, dt);
    this.camera.lookAt(20.5, islandWorld.groundHeightAt(20, 0) + 3.1, 0);

    // Walk Valatine into the glowing portal with a gentle walk cycle
    this.valatine.root.position.x = THREE.MathUtils.damp(this.valatine.root.position.x, 20.1, 3.2, dt);
    this.valatine.root.position.z = THREE.MathUtils.damp(this.valatine.root.position.z, 0, 3.2, dt);
    this.animRunPhase += 6.2 * dt;
    const uPortalLeft = (this.animRunPhase / (Math.PI * 2)) % 1;
    sampleBlendedGait(uPortalLeft, 0.1, 0.9, _leftLegGait);
    sampleBlendedGait((uPortalLeft + 0.5) % 1, 0.1, 0.9, _rightLegGait);
    this.valatine.leftLegPivot.rotation.x = _leftLegGait.hip;
    this.valatine.leftKneePivot.rotation.x = _leftLegGait.knee;
    this.valatine.leftAnklePivot.rotation.x = _leftLegGait.ankle;
    this.valatine.rightLegPivot.rotation.x = _rightLegGait.hip;
    this.valatine.rightKneePivot.rotation.x = _rightLegGait.knee;
    this.valatine.rightAnklePivot.rotation.x = _rightLegGait.ankle;
    this.valatine.leftArmPivot.rotation.x = -_leftLegGait.hip * 0.72;
    this.valatine.rightArmPivot.rotation.x = -_rightLegGait.hip * 0.72;
    this.valatine.pelvisGroup.position.y = 0.45 - Math.cos(4 * Math.PI * uPortalLeft) * 0.022;
    this.syncCutsceneRainUmbrella(this.valatine, elapsed, true);
    this.animateHair(elapsed, 5.0);

    if (this.transitionTimer >= 2.8) {
      this.setupPhase('hilltop_arrival');
    }
  }

  private updateShipVoyage(dt: number): void {
    this.voyageTimer += dt;
    if (this.voyageTimer >= 2.8) {
      this.setupPhase('meadow_arrival');
    }
  }

  private updateMeadowArrival(elapsed: number, dt: number): void {
    this.meadowArrivalTimer += dt;
    const t = this.meadowArrivalTimer;
    this.updateDynamicWeather(elapsed, dt, false);
    this.updateDayNightAtmosphere(elapsed, dt, false);
    if (!this.sailorMeadowWorld) return;
    this.sailorMeadowWorld.update(
      elapsed,
      dt,
      this.playerPos.x,
      this.playerPos.z,
      this.rainMix,
      this.rainEffectsEnabled ? this.puddleLevel : 0,
      this.dripMix,
      0,
      -1,
      this.stormCloudMix,
      this.timeOfDay,
    );

    const ship = this.sailorMeadowWorld.captainShip;
    const mike = this.sailorMeadowWorld.captainMike;
    const isRainingNow = this.weatherIsRaining || this.rainMix > 0.25;

    ship.root.position.set(11.4, -0.34 + Math.sin(elapsed * 1.4) * 0.04, 35.75);
    ship.root.rotation.y = -Math.PI * 0.5;
    ship.gangplank.visible = true;
    mike.root.visible = true;
    mike.root.position.set(9.8, 1.46, 30.8);
    mike.root.rotation.y = Math.atan2(0.5 - 9.8, 30.8 - 30.8);
    mike.coffeeCup.visible = false;
    mike.teaGlass.visible = false;
    mike.lemonadeGlass.visible = false;
    mike.snackProp.visible = false;
    if (isRainingNow) {
      mike.umbrellaPivot.visible = true;
      mike.umbrellaCanopyPivot.scale.set(1, 1, 1);
      mike.rightArmPivot.rotation.set(-0.92 + Math.sin(elapsed * 2.1) * 0.02, 0.02, 0.14);
      mike.rightForearmPivot.rotation.set(-0.82, 0, 0);
      mike.leftArmPivot.rotation.set(
        t < 7.2 ? -1.35 + Math.sin(elapsed * 5.0) * 0.16 : 0,
        0,
        -0.12,
      );
      mike.leftForearmPivot.rotation.set(t < 7.2 ? -0.35 : -0.2, 0, 0);
      mike.leftWingPivot.rotation.z = -0.18 + Math.sin(elapsed * 6.0) * 0.08;
      mike.rightWingPivot.rotation.z = 0.18 - Math.sin(elapsed * 6.0) * 0.08;
    } else {
      mike.umbrellaPivot.visible = false;
      mike.leftArmPivot.rotation.set(0, 0, -0.1);
      mike.leftForearmPivot.rotation.set(-0.2, 0, 0);
      if (t < 7.2) {
        mike.rightArmPivot.rotation.set(-1.4 + Math.sin(elapsed * 5.0) * 0.16, -0.15, 0.24);
        mike.rightForearmPivot.rotation.set(-0.4, 0, 0);
        mike.leftWingPivot.rotation.z = -0.18 + Math.sin(elapsed * 6.0) * 0.08;
        mike.rightWingPivot.rotation.z = 0.18 - Math.sin(elapsed * 6.0) * 0.08;
      } else {
        mike.rightArmPivot.rotation.set(0, 0, 0.08);
        mike.rightForearmPivot.rotation.set(0, 0, 0);
      }
    }

    if (t < 29.0) {
      this.playerPos.set(0.5, 1.50, 30.8);
      this.facingAngle = Math.atan2(9.8 - 0.5, 0);
    } else {
      this.playerPos.set(0.0, 1.50, 25.5);
      this.facingAngle = Math.PI;
    }
    this.valatine.root.position.copy(this.playerPos);
    this.valatine.root.rotation.set(0, this.facingAngle, 0);
    this.resetCharacterPose(this.valatine);
    this.syncCutsceneRainUmbrella(this.valatine, elapsed, true);
    this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);
    this.animateHair(elapsed, 2.2);

    const tLoc = getLocale(this.language);
    if (t >= 0.35 && this.meadowArrivalBeat < 1) {
      this.meadowArrivalBeat = 1;
      this.audio.playMemoryChime();
      this.showStoryBeat(
        '',
        tLoc.story.meadowArrivalText,
        tLoc.story.mikeName,
        6.5,
      );
    }

    // Cinematic camera tour: Pier Farewell -> Aerial Harbor -> Town Houses -> Hilltop House -> 6 Town Shops -> Back to Pier
    let dampRate = 3.8;
    if (t < 7.0) {
      const p = THREE.MathUtils.smoothstep(t, 0.0, 7.0);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-3.8, -1.6, p),
        THREE.MathUtils.lerp(3.2, 3.6, p),
        THREE.MathUtils.lerp(34.4, 35.8, p),
      );
      _camLookTarget.set(
        THREE.MathUtils.lerp(5.8, 5.2, p),
        2.2,
        THREE.MathUtils.lerp(31.0, 31.2, p),
      );
    } else if (t < 10.4) {
      const p = THREE.MathUtils.smoothstep(t, 7.0, 10.4);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-1.6, 24.0, p),
        THREE.MathUtils.lerp(3.6, 21.0, p),
        THREE.MathUtils.lerp(35.8, 62.0, p),
      );
      _camLookTarget.set(
        0.0,
        THREE.MathUtils.lerp(2.6, 3.0, p),
        THREE.MathUtils.lerp(32.0, 12.0, p),
      );
    } else if (t < 13.8) {
      const p = THREE.MathUtils.smoothstep(t, 10.4, 13.8);
      _camTargetPos.set(
        THREE.MathUtils.lerp(24.0, -28.0, p),
        THREE.MathUtils.lerp(21.0, 24.5, p),
        THREE.MathUtils.lerp(62.0, -36.0, p),
      );
      _camLookTarget.set(
        THREE.MathUtils.lerp(0.0, 2.0, p),
        THREE.MathUtils.lerp(3.0, 3.2, p),
        THREE.MathUtils.lerp(12.0, -32.0, p),
      );
    } else if (t < 15.8) {
      const p = THREE.MathUtils.smoothstep(t, 13.8, 15.8);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-28.0, -16.0, p),
        THREE.MathUtils.lerp(24.5, 25.0, p),
        THREE.MathUtils.lerp(-36.0, -214.0, p),
      );
      _camLookTarget.set(
        THREE.MathUtils.lerp(2.0, 10.0, p),
        THREE.MathUtils.lerp(3.2, 12.8, p),
        THREE.MathUtils.lerp(-32.0, -248.0, p),
      );
      dampRate = 4.5;
    } else if (t < 17.8) {
      const p = THREE.MathUtils.smoothstep(t, 15.8, 17.8);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-16.0, 24.0, p),
        THREE.MathUtils.lerp(25.0, 19.0, p),
        THREE.MathUtils.lerp(-214.0, -222.0, p),
      );
      _camLookTarget.set(10.0, 12.8, -248.0);
    } else if (t < 20.0) {
      // Liman Kafe (-14, 7.4)
      const p = THREE.MathUtils.smoothstep(t, 17.8, 20.0);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-19.5, -11.0, p),
        THREE.MathUtils.lerp(4.4, 4.1, p),
        15.2,
      );
      _camLookTarget.set(-14.0, 2.8, 7.8);
      dampRate = 4.6;
    } else if (t < 22.2) {
      // Denizci Restoranı (14, 7.4)
      const p = THREE.MathUtils.smoothstep(t, 20.0, 22.2);
      _camTargetPos.set(
        THREE.MathUtils.lerp(10.5, 19.5, p),
        THREE.MathUtils.lerp(4.1, 4.4, p),
        15.2,
      );
      _camLookTarget.set(14.0, 2.8, 7.8);
      dampRate = 4.6;
    } else if (t < 24.8) {
      // Manav & Erzak Marketi (14, -7.8)
      const p = THREE.MathUtils.smoothstep(t, 22.2, 24.8);
      _camTargetPos.set(
        THREE.MathUtils.lerp(19.5, 10.5, p),
        THREE.MathUtils.lerp(4.2, 4.0, p),
        0.2,
      );
      _camLookTarget.set(14.0, 2.8, -7.2);
      dampRate = 4.6;
    } else if (t < 26.9) {
      // Usta Çilingir (-14, -7.8)
      const p = THREE.MathUtils.smoothstep(t, 24.8, 26.9);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-10.5, -19.5, p),
        THREE.MathUtils.lerp(4.0, 4.2, p),
        0.2,
      );
      _camLookTarget.set(-14.0, 2.8, -7.2);
      dampRate = 4.6;
    } else if (t < 29.0) {
      // Çayır Kıyafet Dükkanı (-14, -25.8)
      const p = THREE.MathUtils.smoothstep(t, 26.9, 29.0);
      _camTargetPos.set(
        THREE.MathUtils.lerp(-19.5, -10.5, p),
        THREE.MathUtils.lerp(4.2, 4.0, p),
        -17.4,
      );
      _camLookTarget.set(-14.0, 2.8, -25.2);
      dampRate = 4.6;
    } else if (t < 31.1) {
      // Demirci Ocağı (14, -25.8)
      const p = THREE.MathUtils.smoothstep(t, 29.0, 31.1);
      _camTargetPos.set(
        THREE.MathUtils.lerp(10.5, 19.5, p),
        THREE.MathUtils.lerp(4.0, 4.2, p),
        -17.4,
      );
      _camLookTarget.set(14.0, 2.8, -25.2);
      dampRate = 4.6;
    } else {
      // Return smoothly behind Valatine standing on the pier
      const p = THREE.MathUtils.smoothstep(t, 31.1, 33.4);
      _camTargetPos.set(
        THREE.MathUtils.lerp(19.5, 0.0, p),
        THREE.MathUtils.lerp(4.2, 4.1, p),
        THREE.MathUtils.lerp(-17.4, 33.4, p),
      );
      _camLookTarget.set(
        THREE.MathUtils.lerp(14.0, 0.0, p),
        2.8,
        THREE.MathUtils.lerp(-25.2, 24.4, p),
      );
      dampRate = 4.4;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, dampRate, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, dampRate, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, dampRate, dt);
    _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-(dampRate + 0.4) * dt));
    this.camera.lookAt(_camLookCurrent);

    if (t >= 33.4) {
      this.setupPhase('sailor_meadow');
    }
  }

  private updateAirshipRepairCutscene(elapsed: number, dt: number): void {
    this.airshipRepairTimer += dt;
    const t = this.airshipRepairTimer;
    this.updateDynamicWeather(elapsed, dt, false);
    this.updateDayNightAtmosphere(elapsed, dt, false);
    const world = this.sailorMeadowWorld;
    if (!world) {
      this.setupPhase('airship_loading');
      return;
    }
    world.update(
      elapsed,
      dt,
      this.playerPos.x,
      this.playerPos.z,
      this.rainMix,
      this.rainEffectsEnabled ? this.puddleLevel : 0,
      this.dripMix,
      0,
      -1,
      this.stormCloudMix,
      this.timeOfDay,
    );

    const bp = world.tarpBoatPos;
    const hp = world.summitHousePos;
    const oldMike = world.oldMikeActor;
    const mRig = oldMike.rig as OldBeeCarpenterRig;
    const airship = world.airshipRig;
    const home = world.airshipHomePos;
    const tLoc = getLocale(this.language);

    mRig.carryPlankGroup.visible = false;
    mRig.umbrellaPivot.visible = false;
    mRig.canePivot.visible = false;
    mRig.hammerPivot.visible = false;
    if (mRig.teaGlass) mRig.teaGlass.visible = false;
    if (mRig.coffeeCup) mRig.coffeeCup.visible = false;
    mRig.snackProp.visible = false;
    mRig.leftLegPivot.rotation.set(0, 0, 0);
    mRig.rightLegPivot.rotation.set(0, 0, 0);
    mRig.bodyGroup.rotation.set(0, 0, 0);
    mRig.headGroup.rotation.set(0, 0, 0);
    mRig.leftArmPivot.rotation.set(0, 0, -0.1);
    mRig.rightArmPivot.rotation.set(0, 0, 0.1);
    this.resetCharacterPose(this.valatine);

    const waitVx = hp.x + 1.8;
    const waitVz = hp.z + 4.4;
    const waitVy = world.groundHeightAt(waitVx, waitVz);

    if (t < 2.4) {
      // Phase A: Old Bee walks to tarpBoat & lifts tarp
      world.tarpBoatCtrl.setVisible(true);
      world.tarpBoatCtrl.setTarpLift(THREE.MathUtils.smoothstep(t, 1.1, 2.35));
      airship.group.visible = false;

      const walkMix = THREE.MathUtils.clamp(t / 1.35, 0, 1);
      const mx = THREE.MathUtils.lerp(bp.x - 4.2, bp.x - 1.25, walkMix);
      const mz = THREE.MathUtils.lerp(bp.z + 2.2, bp.z + 2.35, walkMix);
      oldMike.x = mx;
      oldMike.z = mz;
      oldMike.y = world.groundHeightAt(mx, mz);
      oldMike.yaw = Math.atan2(bp.x - mx, bp.z - mz);
      if (walkMix < 0.99) {
        const sw = Math.sin(elapsed * 9.0) * 0.45;
        mRig.leftLegPivot.rotation.x = sw;
        mRig.rightLegPivot.rotation.x = -sw;
      } else {
        mRig.leftArmPivot.rotation.set(-1.15, 0, -0.16);
        mRig.rightArmPivot.rotation.set(-1.15, 0, 0.16);
      }
      oldMike.rig.root.position.set(oldMike.x, oldMike.y, oldMike.z);
      oldMike.rig.root.rotation.set(0, oldMike.yaw, 0);

      this.playerPos.set(waitVx, waitVy, waitVz);
      this.facingAngle = Math.atan2(bp.x - waitVx, bp.z - waitVz);
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);

      _camTargetPos.set(bp.x - 6.2, bp.y + 3.2, bp.z + 8.6);
      _camLookTarget.set(bp.x - 0.3, bp.y + 1.25, bp.z);
    } else if (t < 5.2) {
      // Phase B: Hammering repairs on hull
      world.tarpBoatCtrl.setVisible(true);
      world.tarpBoatCtrl.setTarpLift(1);
      airship.group.visible = false;

      const mx = bp.x - 1.25;
      const mz = bp.z + 2.35;
      oldMike.x = mx;
      oldMike.z = mz;
      oldMike.y = world.groundHeightAt(mx, mz);
      oldMike.yaw = Math.atan2(bp.x - mx, bp.z - mz);
      mRig.hammerPivot.visible = true;
      const tap = Math.abs(Math.sin(elapsed * 8.4));
      mRig.rightArmPivot.rotation.set(-0.75 - tap * 0.85, 0, 0.14);
      mRig.headGroup.rotation.set(0.14 + tap * 0.06, 0, 0);
      oldMike.rig.root.position.set(oldMike.x, oldMike.y, oldMike.z);
      oldMike.rig.root.rotation.set(0, oldMike.yaw, 0);

      this.playerPos.set(waitVx, waitVy, waitVz);
      this.facingAngle = Math.atan2(bp.x - waitVx, bp.z - waitVz);
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);

      _camTargetPos.set(bp.x - 4.4, bp.y + 2.55, bp.z + 6.4);
      _camLookTarget.set(bp.x - 0.2, bp.y + 1.15, bp.z + 0.3);
    } else if (t < 7.6) {
      // Phase C: Fade to black ("3 saat sonra...") -> swap tarpBoat -> airshipRig
      if (t < 6.0) {
        this.screenFade = THREE.MathUtils.smoothstep(t, 5.2, 5.95);
        this.blackScreenText = null;
      } else if (t < 7.15) {
        this.screenFade = 1;
        this.blackScreenText = tLoc.story.airshipBlackThreeHours;
        world.tarpBoatCtrl.setVisible(false);
        airship.group.visible = true;
        airship.group.position.set(home.x, home.y + 0.55, home.z);
        airship.group.rotation.set(0, home.yaw, 0);
        airship.setWarningLight(false);
      } else {
        this.blackScreenText = null;
        this.screenFade = 1 - THREE.MathUtils.smoothstep(t, 7.15, 7.6);
      }

      if (airship.group.visible) {
        airship.group.updateMatrixWorld(true);
        _tmpVec.copy(airship.deckLocalPos.mike).applyMatrix4(airship.group.matrixWorld);
        oldMike.rig.root.position.copy(_tmpVec);
        oldMike.rig.root.rotation.set(0, home.yaw, 0);
      }
      this.playerPos.set(waitVx, waitVy, waitVz);
      this.facingAngle = Math.atan2(home.x - waitVx, home.z - waitVz);
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);

      _camTargetPos.set(home.x - 7.6, home.y + 3.8, home.z + 9.4);
      _camLookTarget.set(home.x, home.y + 2.0, home.z);
    } else if (t < 10.6) {
      // Phase D: Old Bee calls from deck ("Hadi ne bekliyorsun? Atla!"), Valatine runs & leaps aboard
      this.blackScreenText = null;
      this.screenFade = 0;
      world.tarpBoatCtrl.setVisible(false);
      airship.group.visible = true;
      airship.group.position.set(home.x, home.y + 0.55 + Math.sin(elapsed * 2.0) * 0.10, home.z);
      airship.group.rotation.set(0, home.yaw, Math.sin(elapsed * 1.4) * 0.025);
      airship.group.updateMatrixWorld(true);

      _tmpVec.copy(airship.deckLocalPos.mike).applyMatrix4(airship.group.matrixWorld);
      oldMike.rig.root.position.copy(_tmpVec);
      oldMike.rig.root.rotation.set(0, Math.atan2(waitVx - _tmpVec.x, waitVz - _tmpVec.z), 0);
      mRig.rightArmPivot.rotation.set(-1.45 + Math.sin(elapsed * 5.2) * 0.18, 0, 0.22);

      if (this.airshipRepairBeat < 1) {
        this.airshipRepairBeat = 1;
        this.audio.playMemoryChime();
        this.showStoryBeat('', tLoc.story.airshipMikeJumpIn, tLoc.story.mikeName, 3.8);
      }

      _tmpVec2.copy(airship.deckLocalPos.valatine).applyMatrix4(airship.group.matrixWorld);
      if (t < 8.4) {
        this.playerPos.set(waitVx, waitVy, waitVz);
        this.facingAngle = Math.atan2(_tmpVec2.x - waitVx, _tmpVec2.z - waitVz);
      } else if (t < 9.5) {
        const runMix = (t - 8.4) / 1.1;
        const rx = THREE.MathUtils.lerp(waitVx, home.x - 2.6, runMix);
        const rz = THREE.MathUtils.lerp(waitVz, home.z + 2.2, runMix);
        this.playerPos.set(rx, world.groundHeightAt(rx, rz), rz);
        this.facingAngle = Math.atan2(_tmpVec2.x - rx, _tmpVec2.z - rz);
        const sw = Math.sin(elapsed * 11.0) * 0.55;
        this.valatine.leftLegPivot.rotation.x = sw;
        this.valatine.rightLegPivot.rotation.x = -sw;
        this.valatine.leftArmPivot.rotation.x = -sw * 0.7;
        this.valatine.rightArmPivot.rotation.x = sw * 0.7;
      } else if (t < 10.25) {
        const jumpMix = (t - 9.5) / 0.75;
        const jx = THREE.MathUtils.lerp(home.x - 2.6, _tmpVec2.x, jumpMix);
        const jz = THREE.MathUtils.lerp(home.z + 2.2, _tmpVec2.z, jumpMix);
        const jy = THREE.MathUtils.lerp(world.groundHeightAt(home.x - 2.6, home.z + 2.2), _tmpVec2.y, jumpMix) + Math.sin(jumpMix * Math.PI) * 1.45;
        this.playerPos.set(jx, jy, jz);
        this.facingAngle = home.yaw;
        this.valatine.leftArmPivot.rotation.set(-0.85, 0, -0.35);
        this.valatine.rightArmPivot.rotation.set(-0.85, 0, 0.35);
      } else {
        this.playerPos.copy(_tmpVec2);
        this.facingAngle = home.yaw;
      }
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);

      _camTargetPos.set(home.x - 8.8, home.y + 4.4, home.z + 10.6);
      _camLookTarget.set(home.x, home.y + 2.1, home.z);
    } else {
      // Phase E: Ascend forward into sky & fade to black -> airship_loading
      const ascendT = t - 10.6;
      const climbFrac = THREE.MathUtils.clamp(ascendT / 3.2, 0, 1);
      const fwdX = Math.sin(home.yaw);
      const fwdZ = Math.cos(home.yaw);
      const riseDist = climbFrac * climbFrac * 26.0;
      const riseY = climbFrac * climbFrac * 18.0;

      airship.group.visible = true;
      airship.group.position.set(
        home.x + fwdX * riseDist,
        home.y + 0.55 + riseY,
        home.z + fwdZ * riseDist,
      );
      airship.group.rotation.set(-0.14 * climbFrac, home.yaw, Math.sin(elapsed * 1.8) * 0.03);
      airship.group.updateMatrixWorld(true);

      _tmpVec.copy(airship.deckLocalPos.mike).applyMatrix4(airship.group.matrixWorld);
      oldMike.rig.root.position.copy(_tmpVec);
      oldMike.rig.root.rotation.set(-0.14 * climbFrac, home.yaw, 0);

      _tmpVec2.copy(airship.deckLocalPos.valatine).applyMatrix4(airship.group.matrixWorld);
      this.playerPos.copy(_tmpVec2);
      this.facingAngle = home.yaw;
      this.valatine.root.position.copy(_tmpVec2);
      this.valatine.root.rotation.set(-0.14 * climbFrac, home.yaw, 0);

      this.screenFade = THREE.MathUtils.smoothstep(t, 12.6, 13.75);
      _camTargetPos.set(
        airship.group.position.x - fwdX * 11.5 - 3.5,
        airship.group.position.y + 4.8,
        airship.group.position.z - fwdZ * 11.5 + 8.5,
      );
      _camLookTarget.copy(airship.group.position).add(new THREE.Vector3(0, 1.8, 0));
    }

    this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);
    this.animateHair(elapsed, 2.8);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.2, dt);
    _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.6 * dt));
    this.camera.lookAt(_camLookCurrent);

    if (t >= 13.8) {
      this.setupPhase('airship_loading');
    }
  }

  private updateAirshipLoading(dt: number): void {
    this.airshipLoadingTimer += dt;
    if (this.airshipLoadingTimer >= 2.8) {
      this.setupPhase('forest_arrival');
    }
  }

  private updateForestArrival(elapsed: number, dt: number): void {
    this.forestArrivalTimer += dt;
    const t = this.forestArrivalTimer;
    this.updateDynamicWeather(elapsed, dt, false);
    this.updateDayNightAtmosphere(elapsed, dt, false);
    const world = this.whisperingForestWorld;
    if (!world) {
      this.setupPhase('whispering_forest');
      return;
    }
    world.update(
      elapsed,
      dt,
      this.playerPos.x,
      this.playerPos.z,
      this.rainMix,
      this.rainEffectsEnabled ? this.puddleLevel : 0,
      this.dripMix,
      0,
      -1,
      this.stormCloudMix,
      this.timeOfDay,
    );

    const ship = world.skyAirship;
    const boy = world.forestBoy;
    const oldBee = world.injuredOldBee;
    const tLoc = getLocale(this.language);

    ship.group.visible = true;
    this.screenFade = 0;
    this.blackScreenText = null;

    if (t < 4.4) {
      // Shot 1: Aerial flight above vast Whispering Forest canopy
      const p = t / 4.4;
      ship.group.position.set(
        0,
        31.5 + Math.sin(elapsed * 1.8) * 0.35,
        THREE.MathUtils.lerp(136, 98, p),
      );
      ship.group.rotation.set(0, Math.PI, Math.sin(elapsed * 1.4) * 0.04);
      ship.setWarningLight(false);
    } else if (t < 9.4) {
      // Shot 2: Overheat warning light & turbulent descent
      const p2 = (t - 4.4) / 5.0;
      const shakeX = Math.sin(t * 36) * 0.14;
      const shakeY = Math.cos(t * 29) * 0.11;
      ship.group.position.set(
        shakeX,
        THREE.MathUtils.lerp(31.5, 25.0, p2) + shakeY,
        THREE.MathUtils.lerp(98, 88, p2),
      );
      ship.group.rotation.set(p2 * 0.28, Math.PI, Math.sin(t * 22) * 0.12);
      ship.setWarningLight(true, elapsed * 2.4);

      if (t >= 4.7 && this.forestArrivalBeat < 1) {
        this.forestArrivalBeat = 1;
        this.audio.playThunder();
        this.showStoryBeat('', tLoc.story.airshipEngineOverheat, tLoc.story.mikeName, 4.4);
      }
    } else {
      // Shot 3: Cut to Forest Boy at giant tree base -> climbing stairs -> lookout watching crash
      const p3 = THREE.MathUtils.clamp((t - 9.4) / 6.4, 0, 1);
      const diveMix = THREE.MathUtils.smoothstep(t, 13.4, 15.8);
      ship.group.position.set(
        THREE.MathUtils.lerp(0, FOREST_CRASH_SPOT.x, diveMix),
        THREE.MathUtils.lerp(25.0, 2.8, diveMix),
        THREE.MathUtils.lerp(88, FOREST_CRASH_SPOT.z, diveMix),
      );
      ship.group.rotation.set(0.32 + p3 * 0.12, Math.PI, Math.sin(t * 18) * 0.16);
      ship.setWarningLight(true, elapsed * 2.4);
    }

    if (t < 9.4) {
      ship.group.updateMatrixWorld(true);
      _tmpVec.copy(ship.deckLocalPos.valatine).applyMatrix4(ship.group.matrixWorld);
      this.playerPos.copy(_tmpVec);
      this.valatine.root.visible = true;
      this.valatine.root.position.copy(_tmpVec);
      this.valatine.root.rotation.set(ship.group.rotation.x, ship.group.rotation.y, ship.group.rotation.z);
      this.resetCharacterPose(this.valatine);
      this.animateHair(elapsed, 6.2);

      _tmpVec2.copy(ship.deckLocalPos.mike).applyMatrix4(ship.group.matrixWorld);
      oldBee.root.visible = true;
      oldBee.root.position.copy(_tmpVec2);
      oldBee.root.rotation.set(ship.group.rotation.x, ship.group.rotation.y, ship.group.rotation.z);
      oldBee.leftLegPivot.rotation.set(0, 0, 0);
      oldBee.rightLegPivot.rotation.set(0, 0, 0);
      oldBee.bodyGroup.rotation.set(0, 0, 0);
      oldBee.hammerPivot.visible = false;
      oldBee.canePivot.visible = false;
      if (t >= 4.4) {
        oldBee.leftArmPivot.rotation.set(-1.15 + Math.sin(t * 10) * 0.15, 0, -0.2);
        oldBee.rightArmPivot.rotation.set(-1.15 + Math.cos(t * 10) * 0.15, 0, 0.2);
      } else {
        oldBee.leftArmPivot.rotation.set(-0.35, 0, -0.1);
        oldBee.rightArmPivot.rotation.set(-0.35, 0, 0.1);
      }

      if (t < 4.4) {
        _camTargetPos.set(
          ship.group.position.x + 8.5,
          ship.group.position.y + 4.8,
          ship.group.position.z + 11.5,
        );
        _camLookTarget.set(
          ship.group.position.x,
          ship.group.position.y + 1.2,
          ship.group.position.z - 6,
        );
        if (t < 0.08) {
          this.camera.position.copy(_camTargetPos);
          _camLookCurrent.copy(_camLookTarget);
        } else {
          this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-5.0 * dt));
          _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-5.4 * dt));
        }
      } else {
        _camTargetPos.set(
          ship.group.position.x + 2.8,
          ship.group.position.y + 2.6,
          ship.group.position.z - 3.6,
        );
        _camLookTarget.set(
          ship.group.position.x - 0.1,
          ship.group.position.y + 1.7,
          ship.group.position.z - 0.5,
        );
        if (t < 4.5) {
          this.camera.position.copy(_camTargetPos);
          _camLookCurrent.copy(_camLookTarget);
        } else {
          this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-6.5 * dt));
          _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-6.8 * dt));
        }
      }
    } else {
      // Shot 3: Forest boy sniff -> sprint spiral stairs -> lookout watch
      this.valatine.root.visible = false;
      oldBee.root.visible = false;
      const wps = world.treeStairWaypoints;
      if (t < 10.6) {
        const startWp = wps[0] ?? world.lookoutSpot;
        boy.root.position.copy(startWp);
        boy.root.rotation.set(0, 0, 0);
        boy.headGroup.rotation.set(-0.22 + Math.sin(elapsed * 8) * 0.05, Math.sin(elapsed * 3.5) * 0.15, 0);
        boy.leftArmPivot.rotation.set(0, 0, 0.08);
        boy.rightArmPivot.rotation.set(0, 0, -0.08);
        boy.leftLegPivot.rotation.set(0, 0, 0);
        boy.rightLegPivot.rotation.set(0, 0, 0);
        boy.leftKneePivot.rotation.set(0, 0, 0);
        boy.rightKneePivot.rotation.set(0, 0, 0);
      } else if (t < 14.4 && wps.length >= 2) {
        const climbFrac = THREE.MathUtils.clamp((t - 10.6) / 3.8, 0, 1);
        const scaled = climbFrac * (wps.length - 1);
        const idx = Math.min(wps.length - 2, Math.floor(scaled));
        const sub = scaled - idx;
        const a = wps[idx];
        const b = wps[idx + 1];
        boy.root.position.lerpVectors(a, b, sub);
        boy.root.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
        const sw = Math.sin(elapsed * 14) * 0.65;
        boy.leftLegPivot.rotation.x = sw;
        boy.rightLegPivot.rotation.x = -sw;
        boy.leftKneePivot.rotation.x = Math.max(0, -sw * 0.7);
        boy.rightKneePivot.rotation.x = Math.max(0, sw * 0.7);
        boy.leftArmPivot.rotation.set(-sw * 0.75, 0, 0.08);
        boy.rightArmPivot.rotation.set(sw * 0.75, 0, -0.08);
        boy.headGroup.rotation.set(-0.12, 0, 0);
      } else {
        boy.root.position.copy(world.lookoutSpot);
        boy.root.rotation.set(0, 0, 0);
        boy.leftLegPivot.rotation.set(0, 0, 0);
        boy.rightLegPivot.rotation.set(0, 0, 0);
        boy.leftKneePivot.rotation.set(0, 0, 0);
        boy.rightKneePivot.rotation.set(0, 0, 0);
        boy.leftArmPivot.rotation.set(-0.42, 0, 0.1);
        boy.rightArmPivot.rotation.set(-0.42, 0, -0.1);
        boy.headGroup.rotation.set(0.08, 0, 0);
      }

      if (t < 14.4) {
        _camTargetPos.set(
          boy.root.position.x + 5.2,
          boy.root.position.y + 2.4,
          boy.root.position.z + 5.8,
        );
        _camLookTarget.set(
          boy.root.position.x,
          boy.root.position.y + 1.15,
          boy.root.position.z,
        );
        if (t < 9.5) {
          this.camera.position.copy(_camTargetPos);
          _camLookCurrent.copy(_camLookTarget);
        } else {
          this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-6.0 * dt));
          _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-6.5 * dt));
        }
      } else {
        _camTargetPos.set(
          world.lookoutSpot.x - 1.65,
          world.lookoutSpot.y + 2.1,
          world.lookoutSpot.z - 3.6,
        );
        _camLookTarget.set(
          ship.group.position.x,
          Math.max(8, ship.group.position.y),
          ship.group.position.z,
        );
        this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-5.0 * dt));
        _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-5.5 * dt));
      }
    }

    this.camera.lookAt(_camLookCurrent);

    if (t >= 15.8) {
      // Hard cut directly into Whispering Forest gameplay
      this.setupPhase('whispering_forest');
    }
  }

  private updateEnding(elapsed: number, dt: number): void {
    this.updateDynamicWeather(elapsed, dt, false);
    this.updateDayNightAtmosphere(elapsed, dt, false);
    this.openWorld?.update(
      elapsed,
      dt,
      this.playerPos.x,
      this.playerPos.z,
      undefined,
      this.rainMix,
      this.rainEffectsEnabled ? this.puddleLevel : 0,
      this.dripMix,
      0,
      1,
      this.stormCloudMix,
    );

    // Kael's Flying Boat glides gracefully toward the Sky Observatory dock (x = 114)
    const targetBoatX = 122.5;
    const boatY = 8.2 + Math.sin(elapsed * 1.2) * 0.3;
    this.flyingBoat.root.position.x = THREE.MathUtils.damp(this.flyingBoat.root.position.x, targetBoatX, 0.75, dt);
    this.flyingBoat.root.position.y = THREE.MathUtils.damp(this.flyingBoat.root.position.y, boatY, 1.2, dt);
    this.flyingBoat.root.position.z = THREE.MathUtils.damp(this.flyingBoat.root.position.z, -5.0, 1.0, dt);
    this.flyingBoat.propeller.rotation.x += dt * 9;

    this.flyingBoat.root.updateMatrixWorld();
    _tmpVec.set(2.35, 0.84, 0).applyMatrix4(this.flyingBoat.root.matrixWorld);
    this.kael.root.position.copy(_tmpVec);
    this.kael.rightArmPivot.rotation.set(-1.3, 0, 0.2);

    this.valatine.root.rotation.y = THREE.MathUtils.damp(this.valatine.root.rotation.y, Math.PI * 0.65, 4, dt);
    this.valatine.rightArmPivot.rotation.set(-1.1, 0, 0.25);
    this.syncCutsceneRainUmbrella(this.valatine, elapsed, true);
    this.animateHair(elapsed, 2.4);

    _camTargetPos.set(115.5, this.playerPos.y + 4.8, 17.5);
    _camLookTarget.set(117.5, this.playerPos.y + 3.4, -2.0);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 2.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 2.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 2.5, dt);
    _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-3 * dt));
    this.camera.lookAt(_camLookCurrent);
  }

  private applyWetness(level: number): void {
    this.wetness = THREE.MathUtils.clamp(level, 0, 1);
    if (!this.valatine) return;
    const shade = THREE.MathUtils.lerp(1.0, 0.68, this.wetness);
    const hasWardrobe = Boolean(this.valatine.wardrobe);
    for (let i = 0; i < this.valatine.wettableMaterials.length; i++) {
      const entry = this.valatine.wettableMaterials[i];
      if (
        hasWardrobe &&
        (entry.mat === this.valatine.tunicMat ||
          entry.mat === this.valatine.cloakMat ||
          entry.mat === this.valatine.bootMat)
      ) {
        continue;
      }
      if (entry.mat === this.valatine.skinMat) {
        const skinShade = THREE.MathUtils.lerp(1.0, 0.89, this.wetness);
        entry.mat.color.copy(entry.baseColor).multiplyScalar(skinShade);
        entry.mat.roughness = THREE.MathUtils.lerp(entry.baseRoughness, 0.54, this.wetness);
      } else {
        entry.mat.color.copy(entry.baseColor).multiplyScalar(shade);
        entry.mat.roughness = THREE.MathUtils.lerp(entry.baseRoughness, 0.22, this.wetness);
      }
    }
    if (hasWardrobe) {
      this.valatine.wardrobe!.update(
        {
          outfitId: this.equippedOutfitId,
          hatId: this.equippedHatId,
          bagId: this.equippedBagId,
          raincoatId: this.equippedRaincoatId,
          sockId: this.equippedSockId,
          shoeId: this.equippedShoeId,
        },
        this.wardrobeColors,
        this.wetness,
        this.equippedSwordId === 'baseball_bat' || this.specialIdleBatDrawn,
        this.mechanicJacketOnBack,
      );
    }
  }

  private updatePlayerBlink(dt: number): void {
    const step = Math.min(Math.max(dt, 0), 0.1);
    if (this.blinkElapsed >= 0) {
      this.blinkElapsed += step;
      const p = this.blinkElapsed / Math.max(0.08, this.blinkDuration);
      if (p >= 1) {
        this.blinkElapsed = -1;
        this.setEyelidClose(this.valatine, 0);
        if (this.blinkDoublePending) {
          this.blinkDoublePending = false;
          this.blinkCountdown = 0.14;
          this.blinkDuration = 0.16;
        } else {
          this.blinkCountdown = 2.4 + Math.random() * 2.4;
          this.blinkDuration = 0.17 + Math.random() * 0.05;
          this.blinkDoublePending = Math.random() < 0.2;
        }
      } else if (p < 0.34) {
        const k = p / 0.34;
        this.setEyelidClose(this.valatine, k * k);
      } else if (p < 0.54) {
        this.setEyelidClose(this.valatine, 1);
      } else {
        const k = 1 - (p - 0.54) / 0.46;
        this.setEyelidClose(this.valatine, k * k * (3 - 2 * k));
      }
      return;
    }
    this.blinkCountdown -= step;
    if (this.blinkCountdown <= 0) {
      this.blinkElapsed = 0;
    }
  }

  private setEyelidClose(char: CharacterRig, closeAmount: number): void {
    const clamped = THREE.MathUtils.clamp(closeAmount, 0, 1);
    const applyL = char.leftEyelid.userData?.applyShellBlink as ((v: number) => void) | undefined;
    const applyR = char.rightEyelid.userData?.applyShellBlink as ((v: number) => void) | undefined;
    if (applyL && applyR) {
      applyL(clamped);
      applyR(clamped);
      return;
    }
    const rotX = THREE.MathUtils.lerp(-1.38, 0.22, clamped);
    char.leftEyelid.rotation.x = rotX;
    char.rightEyelid.rotation.x = rotX;
  }

  private resetCharacterPose(char: CharacterRig): void {
    char.pelvisGroup.position.set(0, 0.45, 0);
    char.pelvisGroup.rotation.set(0, 0, 0);
    char.bodyGroup.position.set(0, 0.27, 0);
    char.bodyGroup.rotation.set(0, 0, 0);
    char.headGroup.rotation.set(0, 0, 0);
    char.leftArmPivot.rotation.set(0, 0, -0.08);
    char.rightArmPivot.rotation.set(0, 0, 0.08);
    char.leftForearmPivot.rotation.set(-0.2, 0, 0);
    char.rightForearmPivot.rotation.set(-0.2, 0, 0);
    char.leftLegPivot.rotation.set(0, 0, 0);
    char.rightLegPivot.rotation.set(0, 0, 0);
    char.leftKneePivot.rotation.set(0, 0, 0);
    char.rightKneePivot.rotation.set(0, 0, 0);
    char.leftAnklePivot.rotation.set(0, 0, 0);
    char.rightAnklePivot.rotation.set(0, 0, 0);
    if (char.questionMarkSprite) char.questionMarkSprite.visible = false;
    if (char.umbrellaPivot) char.umbrellaPivot.visible = false;
    char.wardrobe?.animateSkirts(0, 0, false, 0);
    this.setEyelidClose(char, 0);
  }

  private syncCutsceneRainUmbrella(
    rig: CharacterRig,
    elapsed: number,
    allowUmbrella: boolean,
  ): void {
    if (!rig.umbrellaPivot) return;
    const isRainingNow =
      !this.insideRestaurant &&
      !this.insideCafe &&
      !this.insideMikeHouse &&
      allowUmbrella &&
      (this.weatherIsRaining || this.rainMix > 0.25);
    if (isRainingNow) {
      rig.umbrellaPivot.visible = true;
      if (rig.umbrellaCanopyPivot) rig.umbrellaCanopyPivot.scale.set(1, 1, 1);
      rig.leftArmPivot.rotation.set(-0.86 + Math.sin(elapsed * 2.0) * 0.015, -0.02, -0.12);
      rig.leftForearmPivot.rotation.set(-0.82, 0, 0);
    } else {
      rig.umbrellaPivot.visible = false;
    }
  }

  private animateHair(elapsed: number, windIntensity: number, velY = 0, turnRate = 0): void {
    const lift = THREE.MathUtils.clamp(-velY * 0.032, -0.16, 0.55);
    const speedFactor = THREE.MathUtils.clamp((windIntensity - 1.4) / 6.5, 0, 1.4);
    const windPush = 0.08 + speedFactor * 0.36 + Math.max(0, lift);
    const turnBias = THREE.MathUtils.clamp(turnRate * 0.045, -0.24, 0.24);

    // Dynamic pitch clearance so looking up or leaning forward never pushes back hair into folded hood or hoodie
    const headPitchComp = Math.max(0, -this.valatine.headGroup.rotation.x) * 0.92;
    const bodyLeanComp = Math.max(0, this.valatine.bodyGroup.rotation.x) * 0.25;

    const chains = this.valatine.hairChains;
    for (let c = 0; c < chains.length; c++) {
      const chain = chains[c];
      const isMantle = chain.kind === 'mantle';
      const isOuterBack = chain.kind === 'back';
      const isSideLock = chain.kind === 'side' || (!chain.kind && chain.segments.length === 2);
      const freq = 3.0 + windIntensity * 0.38;

      for (let s = 0; s < chain.segments.length; s++) {
        const seg = chain.segments[s];
        const wave = Math.sin(elapsed * freq - s * 0.95 + chain.phase);
        const sway = Math.cos(elapsed * (freq * 0.72) - s * 0.75 + chain.phase * 1.3);
        const amp = 0.032 + speedFactor * 0.058 + s * 0.028;

        if (isSideLock) {
          const sideSign = chain.baseX < 0 ? -1 : 1;
          if (s === 0) {
            seg.rotation.x = chain.baseRotX + wave * amp * 0.34;
            seg.rotation.z =
              chain.baseRotZ +
              sideSign * (0.015 + speedFactor * 0.11) +
              sway * amp * 0.36 +
              turnBias * 0.36;
          } else {
            seg.rotation.x = 0.02 + wave * amp * 0.44;
            seg.rotation.z = sideSign * 0.02 + sway * amp * 0.42 + turnBias * 0.52;
          }
        } else if (isMantle) {
          const minSafeRotX = chain.baseRotX + headPitchComp * 0.78 + bodyLeanComp * 0.55;
          seg.rotation.x = Math.max(
            minSafeRotX,
            minSafeRotX + windPush * 0.42 + wave * amp * 0.38,
          );
          seg.rotation.z = sway * amp * 0.28 + turnBias * 0.35;
        } else if (isOuterBack) {
          // Multi-tier articulated back hair ribbons ripple downward from upper skull to trailing feather tips
          if (s === 0) {
            const minSafeRotX = chain.baseRotX + headPitchComp * 0.85 + bodyLeanComp * 0.55;
            seg.rotation.x = Math.max(
              minSafeRotX,
              minSafeRotX + windPush * 0.44 + wave * amp * 0.42,
            );
            seg.rotation.z = chain.baseRotZ + sway * amp * 0.32 + turnBias * 0.32;
          } else {
            const tierMult = s === 1 ? 0.65 : 0.95;
            seg.rotation.x = 0.02 + windPush * (0.22 + s * 0.16) + wave * amp * tierMult;
            seg.rotation.z = sway * amp * (0.42 + s * 0.22) + turnBias * (0.28 + s * 0.24);
          }
        } else {
          if (s === 0) {
            const minSafeRotX = chain.baseRotX + headPitchComp + bodyLeanComp;
            seg.rotation.x = Math.max(
              minSafeRotX,
              minSafeRotX + windPush * 0.62 + wave * amp * 0.85,
            );
            seg.rotation.z = chain.baseRotZ + sway * amp * 0.55 + turnBias * 0.45;
          } else {
            seg.rotation.x = Math.max(0.02, 0.04 + windPush * 0.34 + wave * amp);
            seg.rotation.z = sway * amp * 0.62 + turnBias * (0.45 + s * 0.35);
          }
        }
      }
    }
  }

  private isMiyaCutsceneActive(): boolean {
    return (
      this.phase === 'open_world' &&
      (this.miyaStage === 'rescue_cutscene' ||
        this.miyaStage === 'name_input' ||
        this.miyaStage === 'after_name_cutscene' ||
        this.miyaStage === 'concert_reunion' ||
        this.miyaStage === 'cafe_lemonade' ||
        this.miyaStage === 'mike_spotting' ||
        this.miyaStage === 'mike_arrival_hug' ||
        this.miyaStage === 'mike_intro_deal')
    );
  }

  private resetBeachGirl(): void {
    if (!this.openWorld?.beachGirl) return;
    const bg = this.openWorld.beachGirl;
    const startX = 49.5;
    const startZ = 13.8;
    const startY = this.openWorld.groundHeightAt(startX, startZ);
    bg.x = startX;
    bg.y = startY;
    bg.z = startZ;
    bg.yaw = -Math.PI * 0.25;
    bg.speed = 0;
    bg.phase = 0;
    bg.spottedByPlayer = false;
    bg.fleeCount = 0;
    bg.fleeCooldown = 0;
    bg.startleTimer = 0;
    bg.targetX = startX;
    bg.targetZ = startZ;
    bg.lookingBack = false;
    bg.rig.root.position.set(startX, startY, startZ);
    bg.rig.root.rotation.set(0, bg.yaw, 0);
    bg.rig.pelvisGroup.position.set(0, 0.44, 0);
    bg.rig.bodyGroup.rotation.set(0, 0, 0);
    bg.rig.headGroup.rotation.set(0, 0, 0);
    bg.rig.leftLegPivot.rotation.set(0, 0, 0);
    bg.rig.rightLegPivot.rotation.set(0, 0, 0);
    bg.rig.leftKneePivot.rotation.set(0, 0, 0);
    bg.rig.rightKneePivot.rotation.set(0, 0, 0);
    bg.rig.leftAnklePivot.rotation.set(0, 0, 0);
    bg.rig.rightAnklePivot.rotation.set(0, 0, 0);
    bg.rig.leftArmPivot.rotation.set(0, 0, -0.08);
    bg.rig.rightArmPivot.rotation.set(0, 0, 0.08);
    bg.rig.leftForearmPivot.rotation.set(-0.18, 0, 0);
    bg.rig.rightForearmPivot.rotation.set(-0.18, 0, 0);
    bg.rig.candyProp.visible = false;
    bg.rig.lemonadeGlass.visible = false;

    for (let i = 0; i < this.miyaReunionNpcs.length; i++) {
      const npc = this.miyaReunionNpcs[i];
      if (npc.state === 'talk_player') {
        npc.state = 'wander';
        npc.timer = 1.0;
      }
    }
    this.miyaReunionNpcs = [];
    this.miyaStage = 'waiting';
    this.miyaStageTimer = 0;
    this.miyaBeatStage = 0;
    this.miyaTourIdx = 0;
    this.miyaGullsCleared = [false, false, false];
    this.miyaCafeWaitingReady = false;
    this.blackScreenText = null;
    this.namePromptOpen = false;
    this.openWorld.attackGullsActive = false;

    // Reset Captain Mike, Grand Ship, and 10 Quests
    this.mikeX = 45.6;
    this.mikeZ = 14.5;
    this.mikeY = this.openWorld.groundHeightAt(this.mikeX, this.mikeZ);
    this.mikeYaw = -Math.PI * 0.72;
    this.mikeShipProgress = 0;
    this.mikeShipDocked = false;
    this.mikeQuestIndex = 0;
    this.mikeQuestMask = [false, false, false, false];
    this.mikeHasCarryItem = false;
    this.mikeTalkedNpcs.clear();
    this.mikeBellRingTimer = 0;

    if (this.openWorld.captainShip) {
      this.openWorld.captainShip.root.visible = false;
      this.openWorld.captainShip.root.position.set(88.0, -0.25, 34.0);
      this.openWorld.captainShip.root.rotation.set(0, -Math.PI * 0.48, 0);
      this.openWorld.captainShip.gangplank.visible = false;
      this.openWorld.captainShip.shipBell.rotation.set(0, 0, 0);
    }
    if (this.openWorld.captainShipCollider) {
      this.openWorld.captainShipCollider.minY = -99;
      this.openWorld.captainShipCollider.maxY = -98;
    }
    if (this.openWorld.captainMike) {
      this.openWorld.captainMike.root.visible = false;
      this.openWorld.captainMike.root.position.set(this.mikeX, this.mikeY, this.mikeZ);
      this.openWorld.captainMike.root.rotation.set(0, this.mikeYaw, 0);
    }
    for (let i = 0; i < this.openWorld.questBeacons.length; i++) {
      this.openWorld.questBeacons[i].group.visible = false;
    }
    if (this.openWorld.questCompass) this.openWorld.questCompass.visible = false;
    if (this.openWorld.questFishBasket) this.openWorld.questFishBasket.visible = false;
    if (this.openWorld.mooringRopes) {
      this.openWorld.mooringRopes[0].visible = false;
      this.openWorld.mooringRopes[1].visible = false;
    }
    if (this.openWorld.mikeShoreGull) {
      const g = this.openWorld.mikeShoreGull;
      g.mode = 'walk';
      g.fleeTimer = 0;
      g.root.visible = false;
      const gy = this.openWorld.groundHeightAt(46.95, 14.35);
      g.root.position.set(46.95, gy, 14.35);
    }
  }

  private startCafeLemonadeScene(): void {
    const tLoc = getLocale(this.language);
    this.miyaStage = 'cafe_lemonade';
    this.miyaStageTimer = 0;
    this.miyaBeatStage = 0;
    this.miyaCafeWaitingReady = false;
    this.activeMenu = null;
    this.activeDrink = 'limonata';
    this.sipTimer = 6.2;
    this.replenishThirst(100);
    if (this.valatine.coffeeCup) this.valatine.coffeeCup.visible = false;
    if (this.valatine.lemonadeGlass) this.valatine.lemonadeGlass.visible = true;
    const bg = this.openWorld?.beachGirl;
    if (bg) {
      bg.rig.candyProp.visible = false;
      bg.rig.lemonadeGlass.visible = true;
    }

    const openWorld = this.openWorld;
    const benches = openWorld?.townActivity.benches ?? [];
    const seat0 = benches.find((b) => b.id === 'cafe_patio_seat_0') ?? null;
    if (seat0 && openWorld) {
      if (seat0.occupiedBy && seat0.occupiedBy !== 'player') {
        const occ = openWorld.townActivity.npcs.find((n) => n.id === seat0.occupiedBy);
        if (occ) {
          occ.targetBench = undefined;
          occ.state = 'wander';
          occ.timer = 1.0;
        }
      }
      seat0.occupiedBy = 'player';
      seat0.companionOccupiedBy = null;
      this.sitBench = seat0;
      this.isSitting = true;
    }
    this.audio.playMemoryChime();
    this.showStoryBeat(
      tLoc.story.miyaName,
      tLoc.story.miyaLemonadeToast(this.playerName),
      tLoc.story.miyaName,
      6.0,
    );
    this.emitSnapshot(true);
  }

  private steerBeachGirlToward(tx: number, tz: number, targetSpeed: number, elapsed: number, dt: number): void {
    const openWorld = this.openWorld;
    if (!openWorld) return;
    const bg = openWorld.beachGirl;
    const toTx = tx - bg.x;
    const toTz = tz - bg.z;
    const distTarget = Math.hypot(toTx, toTz);

    if (distTarget > 0.55) {
      bg.speed = THREE.MathUtils.damp(bg.speed, targetSpeed, 10, dt);
      let dirX = toTx / distTarget;
      let dirZ = toTz / distTarget;

      const buildings = openWorld.buildingCenters;
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        const ox = bg.x - b.x;
        const oz = bg.z - b.z;
        const od = Math.hypot(ox, oz);
        const safeR = b.radius + 1.1;
        if (od < safeR && od > 0.01) {
          const push = (safeR - od) * 1.9;
          dirX += (ox / od) * push;
          dirZ += (oz / od) * push;
        }
      }
      const mx = bg.x - 50.0;
      const mz = bg.z;
      const md = Math.hypot(mx, mz);
      if (md < 3.4 && md > 0.01) {
        const push = (3.4 - md) * 2.2;
        dirX += (mx / md) * push;
        dirZ += (mz / md) * push;
      }

      const dirLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dirLen;
      dirZ /= dirLen;

      const nextX = THREE.MathUtils.clamp(bg.x + dirX * bg.speed * dt, 24.0, 79.0);
      const nextZ = THREE.MathUtils.clamp(bg.z + dirZ * bg.speed * dt, -17.5, 16.5);
      if (openWorld.groundHeightAt(nextX, nextZ) >= -0.12) {
        bg.x = nextX;
        bg.z = nextZ;
      } else {
        bg.x = THREE.MathUtils.damp(bg.x, 50.0, 2.0, dt);
        bg.z = THREE.MathUtils.damp(bg.z, 6.0, 2.0, dt);
      }

      const moveYaw = Math.atan2(dirX, dirZ);
      let yawDiff = moveYaw - bg.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      bg.yaw += yawDiff * Math.min(1, 14 * dt);

      const runMix = THREE.MathUtils.smoothstep(bg.speed, 2.2, 6.0);
      bg.phase += (4.0 + bg.speed * 1.38) * dt;
      const u = (bg.phase / (Math.PI * 2)) % 1;
      sampleBlendedGait(u, runMix, 0.85 + runMix * 0.22, _leftLegGait);
      sampleBlendedGait((u + 0.5) % 1, runMix, 0.85 + runMix * 0.22, _rightLegGait);

      bg.rig.pelvisGroup.position.y = 0.44 - Math.cos(4 * Math.PI * (u - 0.12)) * (0.024 + runMix * 0.02);
      bg.rig.bodyGroup.rotation.set(0.06 + runMix * 0.16, -Math.cos(2 * Math.PI * u) * (0.06 + runMix * 0.08), 0);
      bg.rig.headGroup.rotation.set(-0.04 - runMix * 0.08, Math.cos(2 * Math.PI * u) * 0.06, 0);
      bg.rig.leftLegPivot.rotation.x = _leftLegGait.hip;
      bg.rig.leftKneePivot.rotation.x = _leftLegGait.knee;
      bg.rig.leftAnklePivot.rotation.x = _leftLegGait.ankle;
      bg.rig.rightLegPivot.rotation.x = _rightLegGait.hip;
      bg.rig.rightKneePivot.rotation.x = _rightLegGait.knee;
      bg.rig.rightAnklePivot.rotation.x = _rightLegGait.ankle;
      bg.rig.leftArmPivot.rotation.set(-_leftLegGait.hip * (0.72 + runMix * 0.3), 0.14 * runMix, -0.11);
      bg.rig.rightArmPivot.rotation.set(-_rightLegGait.hip * (0.72 + runMix * 0.3), -0.14 * runMix, 0.11);
      bg.rig.leftForearmPivot.rotation.set(-0.26 - runMix * 0.85, 0, 0);
      bg.rig.rightForearmPivot.rotation.set(-0.26 - runMix * 0.85, 0, 0);
    } else {
      bg.speed = THREE.MathUtils.damp(bg.speed, 0, 14, dt);
      const breath = Math.sin(elapsed * 2.4) * 0.014;
      bg.rig.pelvisGroup.position.y = 0.44 + breath;
      bg.rig.bodyGroup.rotation.set(0, Math.sin(elapsed * 1.1) * 0.04, 0);
      bg.rig.headGroup.rotation.set(Math.sin(elapsed * 1.8) * 0.03, Math.sin(elapsed * 1.3) * 0.14, 0);
      bg.rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(bg.rig.leftLegPivot.rotation.x, 0, 12, dt);
      bg.rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(bg.rig.rightLegPivot.rotation.x, 0, 12, dt);
      bg.rig.leftKneePivot.rotation.x = THREE.MathUtils.damp(bg.rig.leftKneePivot.rotation.x, 0, 12, dt);
      bg.rig.rightKneePivot.rotation.x = THREE.MathUtils.damp(bg.rig.rightKneePivot.rotation.x, 0, 12, dt);
      bg.rig.leftAnklePivot.rotation.x = THREE.MathUtils.damp(bg.rig.leftAnklePivot.rotation.x, 0, 12, dt);
      bg.rig.rightAnklePivot.rotation.x = THREE.MathUtils.damp(bg.rig.rightAnklePivot.rotation.x, 0, 12, dt);
      bg.rig.leftArmPivot.rotation.set(Math.sin(elapsed * 2.1) * 0.03, 0, -0.1);
      bg.rig.rightArmPivot.rotation.set(-Math.sin(elapsed * 2.1) * 0.03, 0, 0.1);
      bg.rig.leftForearmPivot.rotation.set(-0.22, 0, 0);
      bg.rig.rightForearmPivot.rotation.set(-0.22, 0, 0);
    }
  }

  private updateBeachGirl(elapsed: number, dt: number): void {
    const openWorld = this.openWorld;
    if (!openWorld?.beachGirl) return;
    const bg = openWorld.beachGirl;

    const dxP = this.playerPos.x - bg.x;
    const dzP = this.playerPos.z - bg.z;
    const dist = Math.hypot(dxP, dzP);
    const tLoc = getLocale(this.language);

    bg.fleeCooldown = Math.max(0, bg.fleeCooldown - dt);
    this.miyaStageTimer += dt;

    if (this.miyaStage === 'waiting' || this.miyaStage === 'chasing') {
      if (
        !bg.spottedByPlayer &&
        this.playerPos.x > 25 &&
        ((this.playerPos.z > 6.0 && dist < 19.0) || (this.playerPos.z > 8.5 && dist < 24.0))
      ) {
        bg.spottedByPlayer = true;
        this.showStoryBeat(tLoc.story.beachGirlSpotTitle, tLoc.story.beachGirlSpotText, this.playerName, 4.8);
      }

      const readyForGullAmbush =
        this.miyaStage === 'chasing' &&
        ((bg.fleeCount >= 2 && bg.fleeCooldown <= 1.25) || (bg.fleeCount >= 1 && this.miyaStageTimer > 6.5)) &&
        dist < 14.5;

      if (readyForGullAmbush) {
        this.miyaStage = 'seagull_attack';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.miyaGullsCleared = [false, false, false];
        bg.x = THREE.MathUtils.clamp(bg.x, 30, 72);
        bg.z = THREE.MathUtils.clamp(bg.z, -10, 14.2);
        bg.y = openWorld.groundHeightAt(bg.x, bg.z);
        bg.targetX = bg.x;
        bg.targetZ = bg.z;
        bg.speed = 0;
        bg.startleTimer = 0;

        openWorld.attackGullsActive = true;
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const gx = bg.x + Math.cos(ang) * 2.1;
          const gz = bg.z + Math.sin(ang) * 2.1;
          const gy = bg.y + 1.45;
          this.miyaGullPos[i].x = gx;
          this.miyaGullPos[i].y = gy;
          this.miyaGullPos[i].z = gz;
          openWorld.attackingGulls[i].root.position.set(gx, gy, gz);
        }
        this.audio.playSeagullCall();
        this.showStoryBeat(tLoc.story.miyaAttackTitle, tLoc.story.miyaAttackText, tLoc.story.beachGirlName, 5.4);
      } else if (dist < 9.5 && bg.fleeCooldown <= 0 && bg.startleTimer <= 0) {
        if (this.miyaStage === 'waiting') {
          this.miyaStage = 'chasing';
          this.miyaStageTimer = 0;
        }
        bg.spottedByPlayer = true;
        bg.startleTimer = 0.28;
        bg.fleeCooldown = 2.6;
        bg.lookingBack = false;

        const fleeWaypoints: readonly [number, number][] = [
          [73.5, 11.8],
          [32.5, 13.4],
          [63.0, 13.8],
          [49.5, 13.5],
          [72.5, 5.5],
        ];
        let bestX = 63.0;
        let bestZ = 13.8;
        let bestScore = -1;
        for (let i = 0; i < fleeWaypoints.length; i++) {
          const [wx, wz] = fleeWaypoints[i];
          const dFromGirl = Math.hypot(wx - bg.x, wz - bg.z);
          if (dFromGirl < 6.0) continue;
          const dFromPlayer = Math.hypot(wx - this.playerPos.x, wz - this.playerPos.z);
          if (dFromPlayer > bestScore) {
            bestScore = dFromPlayer;
            bestX = wx;
            bestZ = wz;
          }
        }
        bg.targetX = bestX;
        bg.targetZ = bestZ;
        bg.fleeCount += 1;
        this.audio.playDash();

        if (bg.fleeCount === 1) {
          this.showStoryBeat(tLoc.story.beachGirlFleeTitle, tLoc.story.beachGirlFleeText, this.playerName, 5.2);
        } else {
          this.showStoryBeat(tLoc.story.beachGirlFleeTitle, tLoc.story.beachGirlAgainText, this.playerName, 3.6);
        }
      }

      if (this.miyaStage === 'waiting' || this.miyaStage === 'chasing') {
        if (bg.startleTimer > 0) {
          bg.startleTimer = Math.max(0, bg.startleTimer - dt);
          bg.speed = 0;
          const facePlayerYaw = Math.atan2(dxP, dzP);
          let yawDiff = facePlayerYaw - bg.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          bg.yaw += yawDiff * Math.min(1, 16 * dt);
          bg.rig.pelvisGroup.position.y = 0.48 + Math.sin(elapsed * 28) * 0.03;
          bg.rig.bodyGroup.rotation.set(-0.14, 0, 0);
          bg.rig.headGroup.rotation.set(-0.12, 0, 0);
          bg.rig.leftArmPivot.rotation.set(-0.95, 0, -0.45);
          bg.rig.rightArmPivot.rotation.set(-0.95, 0, 0.45);
          bg.rig.leftForearmPivot.rotation.set(-0.65, 0, 0);
          bg.rig.rightForearmPivot.rotation.set(-0.65, 0, 0);
        } else {
          this.steerBeachGirlToward(bg.targetX, bg.targetZ, 8.2, elapsed, dt);
          if (Math.hypot(bg.targetX - bg.x, bg.targetZ - bg.z) <= 0.75) {
            const facePlayerYaw = Math.atan2(dxP, dzP);
            let yawDiff = facePlayerYaw - bg.yaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            bg.yaw += yawDiff * Math.min(1, 5.5 * dt);
          }
        }
      }
    } else if (this.miyaStage === 'seagull_attack') {
      // Miya cowers shielding her head while 3 seagulls swoop around her until player chases them all off
      bg.speed = 0;
      bg.rig.pelvisGroup.position.y = 0.37;
      bg.rig.bodyGroup.rotation.set(0.28, Math.sin(elapsed * 5.2) * 0.14, 0);
      bg.rig.headGroup.rotation.set(-0.18, Math.sin(elapsed * 7.5) * 0.25, 0);
      bg.rig.leftLegPivot.rotation.x = -0.35;
      bg.rig.rightLegPivot.rotation.x = -0.35;
      bg.rig.leftKneePivot.rotation.x = 0.55;
      bg.rig.rightKneePivot.rotation.x = 0.55;
      bg.rig.leftArmPivot.rotation.set(-2.25, 0, -0.36);
      bg.rig.rightArmPivot.rotation.set(-2.25, 0, 0.36);
      bg.rig.leftForearmPivot.rotation.set(-1.35, 0, 0);
      bg.rig.rightForearmPivot.rotation.set(-1.35, 0, 0);

      let clearedCount = 0;
      for (let i = 0; i < 3; i++) {
        const g = openWorld.attackingGulls[i];
        const gp = this.miyaGullPos[i];
        if (!this.miyaGullsCleared[i]) {
          const ang = elapsed * (2.6 + i * 0.35) + (i * Math.PI * 2) / 3;
          const r = 1.65 + Math.sin(elapsed * 3.1 + i) * 0.45;
          const targetX = bg.x + Math.cos(ang) * r;
          const targetZ = bg.z + Math.sin(ang) * r;
          const targetY = bg.y + 1.18 + Math.sin(elapsed * 4.4 + i * 1.6) * 0.38;
          gp.x = THREE.MathUtils.damp(gp.x, targetX, 8, dt);
          gp.y = THREE.MathUtils.damp(gp.y, targetY, 8, dt);
          gp.z = THREE.MathUtils.damp(gp.z, targetZ, 8, dt);

          const vx = -Math.sin(ang);
          const vz = Math.cos(ang);
          g.root.position.set(gp.x, gp.y, gp.z);
          g.root.rotation.set(0, Math.atan2(vx, vz), 0);
          g.bodyGroup.rotation.set(0.18, 0, -0.38);

          if (Math.hypot(this.playerPos.x - gp.x, this.playerPos.z - gp.z) < 3.45 && Math.abs(this.playerPos.y - bg.y) < 3.2) {
            this.miyaGullsCleared[i] = true;
            this.audio.playSeagullCall();
            this.audio.playDash();
            const nowDone = this.miyaGullsCleared.filter(Boolean).length;
            this.showStoryBeat(
              tLoc.story.miyaAttackTitle,
              tLoc.story.miyaGullChaseProgress(nowDone, 3),
              this.playerName,
              3.5,
            );
          }
        }
        if (this.miyaGullsCleared[i]) {
          clearedCount += 1;
          gp.y += 9.5 * dt;
          gp.z += 6.5 * dt;
          gp.x += (i - 1) * 4.2 * dt;
          g.root.position.set(gp.x, gp.y, gp.z);
          g.root.rotation.set(0, Math.atan2((i - 1) * 4.2, 6.5), 0);
          g.bodyGroup.rotation.set(-0.32, 0, 0);
        }
        const s = Math.sin(elapsed * 16.0 + i * 1.4);
        const sLag = Math.sin(elapsed * 16.0 + i * 1.4 - 0.7);
        g.leftWingPivot.scale.set(1, 1, 1);
        g.rightWingPivot.scale.set(1, 1, 1);
        g.leftWingPivot.position.set(-0.095, 0.245, 0.04);
        g.rightWingPivot.position.set(0.095, 0.245, 0.04);
        g.leftWingPivot.rotation.set(0, 0, -(s * 0.68 + 0.08));
        g.rightWingPivot.rotation.set(0, 0, s * 0.68 + 0.08);
        g.leftOuterWing.rotation.set(0, 0, -(sLag * 0.4 - 0.14));
        g.rightOuterWing.rotation.set(0, 0, sLag * 0.4 - 0.14);
      }

      if (clearedCount === 3 && this.miyaStageTimer > 0.6) {
        this.rewardQuestShells(QUEST_REWARD_SHELLS);
        openWorld.attackGullsActive = false;
        this.miyaStage = 'rescue_cutscene';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.standUp(false);
        this.showStoryBeat(tLoc.story.miyaName, tLoc.story.miyaRescueThanks, tLoc.story.miyaName, 4.4);
        this.recordQuestCompleted(true);
        this.emitSnapshot(true);
      }
    } else if (this.miyaStage === 'rescue_cutscene' || this.miyaStage === 'name_input' || this.miyaStage === 'after_name_cutscene') {
      // Position Valatine cleanly in front of Miya, well clear of the wooden harbor pier
      bg.speed = 0;
      let targetValX = THREE.MathUtils.clamp(bg.x - 1.75, 25, 76);
      let targetValZ = bg.z + 0.35;
      if (targetValX >= 39.8 && targetValX <= 44.1 && targetValZ >= 10.8 && targetValZ <= 23.0) {
        targetValX = 44.35;
        targetValZ = Math.min(targetValZ, 13.95);
      }
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, targetValX, 8, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, targetValZ, 8, dt);
      this.playerPos.y = this.getOpenWorldSurfaceY(this.playerPos.x, this.playerPos.z);
      this.facingAngle = Math.atan2(bg.x - this.playerPos.x, bg.z - this.playerPos.z);
      bg.yaw = Math.atan2(this.playerPos.x - bg.x, this.playerPos.z - bg.z);

      this.valatine.root.visible = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.resetCharacterPose(this.valatine);

      bg.rig.pelvisGroup.position.y = 0.44;
      bg.rig.leftLegPivot.rotation.x = 0;
      bg.rig.rightLegPivot.rotation.x = 0;
      bg.rig.leftKneePivot.rotation.x = 0;
      bg.rig.rightKneePivot.rotation.x = 0;
      bg.rig.leftAnklePivot.rotation.x = 0;
      bg.rig.rightAnklePivot.rotation.x = 0;
      bg.rig.bodyGroup.rotation.set(0, 0, 0);
      bg.rig.headGroup.rotation.set(0, 0, 0);

      if (this.miyaStage === 'rescue_cutscene') {
        const t = this.miyaStageTimer;
        if (t < 4.4) {
          bg.rig.bodyGroup.rotation.x = 0.08;
          bg.rig.rightArmPivot.rotation.set(-0.95 + Math.sin(elapsed * 5.2) * 0.16, -0.15, 0.25);
          bg.rig.rightForearmPivot.rotation.set(-0.85, 0, 0);
          bg.rig.leftArmPivot.rotation.set(-0.22, 0, -0.14);
          this.screenFade = 0;
          this.blackScreenText = null;
        } else if (t < 7.2) {
          // Valatine explains everything while screen fades to black with centered narrative text
          const talkWave = Math.sin(elapsed * 6.5);
          this.valatine.rightArmPivot.rotation.set(-0.75 + talkWave * 0.18, -0.2, 0.15);
          this.valatine.rightForearmPivot.rotation.set(-0.82, 0, 0);
          this.valatine.leftArmPivot.rotation.set(-0.55 - talkWave * 0.14, 0.2, -0.15);
          this.valatine.leftForearmPivot.rotation.set(-0.75, 0, 0);
          if (t < 5.1) {
            this.screenFade = THREE.MathUtils.smoothstep(t, 4.4, 5.1);
            this.blackScreenText = this.screenFade > 0.35 ? tLoc.story.explainingBlackText : null;
          } else if (t < 6.55) {
            this.screenFade = 1;
            this.blackScreenText = tLoc.story.explainingBlackText;
          } else {
            this.screenFade = 1 - THREE.MathUtils.smoothstep(t, 6.55, 7.2);
            this.blackScreenText = this.screenFade > 0.35 ? tLoc.story.explainingBlackText : null;
          }
          if (this.miyaBeatStage < 1) {
            this.miyaBeatStage = 1;
            this.activeStoryBeat = null;
          }
        } else {
          this.screenFade = 0;
          this.blackScreenText = null;
          if (this.miyaBeatStage < 2) {
            this.miyaBeatStage = 2;
            this.audio.playMemoryChime();
            this.showStoryBeat(tLoc.story.miyaName, tLoc.story.miyaAmazedText, tLoc.story.miyaName, 6.0);
          }
          bg.rig.leftArmPivot.rotation.set(-0.52, 0.25, -0.32);
          bg.rig.rightArmPivot.rotation.set(-0.52, -0.25, 0.32);
          bg.rig.leftForearmPivot.rotation.set(-0.62, 0, 0);
          bg.rig.rightForearmPivot.rotation.set(-0.62, 0, 0);
          bg.rig.headGroup.rotation.x = -0.06;

          if (t >= 12.6) {
            this.miyaStage = 'name_input';
            this.miyaStageTimer = 0;
            this.namePromptOpen = true;
            this.emitSnapshot(true);
          }
        }
      } else if (this.miyaStage === 'name_input') {
        bg.rig.leftArmPivot.rotation.set(-0.22, 0, -0.14);
        bg.rig.rightArmPivot.rotation.set(-0.22, 0, 0.14);
        bg.rig.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.08;
      } else {
        // after_name_cutscene: Miya smiles & beckons to begin the town tour
        bg.rig.rightArmPivot.rotation.set(-2.05, 0, 0.32 + Math.sin(elapsed * 8.5) * 0.25);
        bg.rig.rightForearmPivot.rotation.set(-0.35, 0, 0);
        bg.rig.leftArmPivot.rotation.set(0.04, 0, -0.12);
        if (this.miyaStageTimer >= 3.4) {
          this.miyaStage = 'town_tour';
          this.miyaStageTimer = 0;
          this.miyaTourIdx = 0;
          this.miyaBeatStage = 0;
          this.showStoryBeat(tLoc.story.miyaName, tLoc.story.tourHarborText, tLoc.story.miyaName, 5.2);
          this.emitSnapshot(true);
        }
      }

      // Close conversational 2-shot camera
      const midX = (this.playerPos.x + bg.x) * 0.5;
      const midY = (this.playerPos.y + bg.y) * 0.5 + 1.08;
      const midZ = (this.playerPos.z + bg.z) * 0.5;
      _camTargetPos.set(midX + 0.35, midY + 0.52, midZ + 3.45);
      _camLookTarget.set(midX, midY, midZ);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.5, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-5 * dt));
      this.camera.lookAt(_camLookCurrent);
    } else if (this.miyaStage === 'town_tour') {
      const tourStops: readonly [number, number][] = [
        [44.0, 12.2],
        [40.5, 1.5],
        [51.5, 2.5],
        [66.5, -4.2],
      ];
      const stop = tourStops[Math.min(this.miyaTourIdx, tourStops.length - 1)];
      const distStop = Math.hypot(stop[0] - bg.x, stop[1] - bg.z);

      if (dist > 11.5) {
        // Wait & wave for player to catch up
        bg.speed = THREE.MathUtils.damp(bg.speed, 0, 14, dt);
        const facePlayerYaw = Math.atan2(dxP, dzP);
        let yawDiff = facePlayerYaw - bg.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        bg.yaw += yawDiff * Math.min(1, 7 * dt);
        bg.rig.rightArmPivot.rotation.set(-2.1, 0, 0.3 + Math.sin(elapsed * 7.5) * 0.28);
        bg.rig.rightForearmPivot.rotation.set(-0.3, 0, 0);
      } else {
        this.steerBeachGirlToward(stop[0], stop[1], 5.3, elapsed, dt);
      }

      if (distStop < 1.8 && dist < 11.5) {
        if (this.miyaTourIdx === 0) {
          this.miyaTourIdx = 1;
          this.showStoryBeat(tLoc.story.miyaName, tLoc.story.tourHousesText, tLoc.story.miyaName, 5.4);
        } else if (this.miyaTourIdx === 1) {
          this.miyaTourIdx = 2;
          this.showStoryBeat(tLoc.story.miyaName, tLoc.story.tourMonumentText, tLoc.story.miyaName, 5.4);
        } else if (this.miyaTourIdx === 2) {
          this.miyaTourIdx = 3;
          this.showStoryBeat(tLoc.story.miyaName, tLoc.story.tourConcertHeadingText, tLoc.story.miyaName, 5.0);
        } else {
          // Arrived at Concert Plaza! Gather nearby Bee-Folk villagers for warm reunion
          this.miyaStage = 'concert_reunion';
          this.miyaStageTimer = 0;
          this.miyaBeatStage = 0;
          const candidates = openWorld.townActivity.npcs
            .filter(
              (n) =>
                !n.vendorKind &&
                n.state !== 'sail_out' &&
                n.state !== 'fish_at_sea' &&
                n.state !== 'sail_back' &&
                n.state !== 'in_home' &&
                n.state !== 'concert_perform' &&
                n.state !== 'go_concert_stage' &&
                n.state !== 'exit_concert_stage',
            )
            .sort((a, b) => Math.hypot(a.x - bg.x, a.z - bg.z) - Math.hypot(b.x - bg.x, b.z - bg.z))
            .slice(0, 4);
          for (let i = 0; i < candidates.length; i++) {
            const npc = candidates[i];
            if (npc.targetBench) {
              if (npc.targetBench.occupiedBy === npc.id) npc.targetBench.occupiedBy = null;
              if (npc.targetBench.companionOccupiedBy === npc.id) npc.targetBench.companionOccupiedBy = null;
              npc.targetBench = undefined;
            }
            if (npc.targetTowel) {
              if (npc.targetTowel.occupiedBy === npc.id) npc.targetTowel.occupiedBy = null;
              npc.targetTowel = undefined;
            }
            if (npc.targetBoat) {
              if (npc.targetBoat.occupiedBy === npc.id) npc.targetBoat.occupiedBy = null;
              npc.targetBoat = undefined;
            }
            npc.state = 'talk_player';
            npc.timer = 2.5;
          }
          this.miyaReunionNpcs = candidates;
          this.showStoryBeat(tLoc.story.beesSpotMiyaTitle, tLoc.story.beesSpotMiyaText, tLoc.roles.villager, 3.0);
          this.emitSnapshot(true);
        }
      }
    } else if (this.miyaStage === 'concert_reunion') {
      const t = this.miyaStageTimer;
      // Stand player politely near the reunion circle watching warmly
      const standX = 64.9;
      const standZ = -2.45;
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, standX, 6, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, standZ, 6, dt);
      this.playerPos.y = openWorld.groundHeightAt(this.playerPos.x, this.playerPos.z);
      this.facingAngle = Math.atan2(bg.x - this.playerPos.x, bg.z - this.playerPos.z);
      this.valatine.root.visible = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.resetCharacterPose(this.valatine);

      const slots: readonly [number, number][] = [
        [64.8, -4.6],
        [65.7, -5.8],
        [67.3, -5.8],
        [68.2, -4.6],
      ];
      const npcCount = this.miyaReunionNpcs.length;
      for (let i = 0; i < npcCount; i++) {
        const npc = this.miyaReunionNpcs[i];
        npc.state = 'talk_player';
        npc.timer = 2.0;
        const sx = slots[i % slots.length][0];
        const sz = slots[i % slots.length][1];
        const dxN = sx - npc.x;
        const dzN = sz - npc.z;
        const dn = Math.hypot(dxN, dzN);
        if (dn > 0.25) {
          const step = Math.min(dn, 4.5 * dt);
          npc.x += (dxN / dn) * step;
          npc.z += (dzN / dn) * step;
        }
        npc.y = openWorld.groundHeightAt(npc.x, npc.z);
        npc.yaw = Math.atan2(bg.x - npc.x, bg.z - npc.z);
        npc.rig.root.position.set(npc.x, npc.y + Math.abs(Math.sin(elapsed * 6.5 + i)) * 0.08, npc.z);
        npc.rig.root.rotation.set(0, npc.yaw, 0);
        npc.rig.rightArmPivot.rotation.set(-1.35 + Math.sin(elapsed * 7 + i) * 0.25, 0, 0.25);
        npc.rig.leftArmPivot.rotation.set(-1.15 - Math.sin(elapsed * 7 + i) * 0.25, 0, -0.25);
      }

      if (t < 2.2) {
        this.steerBeachGirlToward(66.5, -4.2, 2.5, elapsed, dt);
        bg.rig.candyProp.visible = false;
      } else if (t < 9.8) {
        if (this.miyaBeatStage < 1) {
          this.miyaBeatStage = 1;
          this.audio.playMemoryChime();
          this.showStoryBeat(tLoc.story.miyaCandyHugTitle, tLoc.story.miyaCandyHugText, tLoc.story.miyaName, 7.2);
        }
        const visitSlot = Math.min(Math.max(npcCount - 1, 0), Math.floor((t - 2.2) / 1.9));
        const activeNpc = this.miyaReunionNpcs[visitSlot];
        if (activeNpc) {
          const hugX = (activeNpc.x + 66.5) * 0.5;
          const hugZ = (activeNpc.z + -4.2) * 0.5;
          this.steerBeachGirlToward(hugX, hugZ, 3.2, elapsed, dt);
          bg.yaw = Math.atan2(activeNpc.x - bg.x, activeNpc.z - bg.z);
          const subT = ((t - 2.2) % 1.9) / 1.9;
          if (subT < 0.55) {
            // Hug + gentle cheek-kiss lean!
            bg.rig.candyProp.visible = false;
            bg.rig.bodyGroup.rotation.x = 0.24;
            bg.rig.headGroup.rotation.set(0.12, 0.14, 0.14);
            bg.rig.leftArmPivot.rotation.set(-1.32, 0.35, -0.15);
            bg.rig.rightArmPivot.rotation.set(-1.32, -0.35, 0.15);
            bg.rig.leftForearmPivot.rotation.set(-0.75, 0, 0);
            bg.rig.rightForearmPivot.rotation.set(-0.75, 0, 0);
          } else {
            // Offer colorful candy!
            bg.rig.candyProp.visible = true;
            bg.rig.bodyGroup.rotation.x = 0.06;
            bg.rig.headGroup.rotation.set(-0.04, 0, 0);
            bg.rig.rightArmPivot.rotation.set(-1.12, -0.1, 0.15);
            bg.rig.rightForearmPivot.rotation.set(-0.35, 0, 0);
            bg.rig.leftArmPivot.rotation.set(-0.1, 0, -0.12);
          }
        }
      } else {
        bg.rig.candyProp.visible = false;
        for (let i = 0; i < this.miyaReunionNpcs.length; i++) {
          this.miyaReunionNpcs[i].state = 'wander';
          this.miyaReunionNpcs[i].timer = 1.0;
        }
        this.miyaReunionNpcs = [];
        this.miyaStage = 'walk_to_cafe';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.miyaCafeWaitingReady = false;
        this.emitSnapshot(true);
      }

      _camTargetPos.set(66.5, 4.4, 2.8);
      _camLookTarget.set(66.5, 2.25, -4.6);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.2, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.6 * dt));
      this.camera.lookAt(_camLookCurrent);
    } else if (this.miyaStage === 'walk_to_cafe') {
      if (this.miyaStageTimer >= 1.8 && this.miyaBeatStage < 1) {
        this.miyaBeatStage = 1;
        if (this.thirst > 40) {
          this.thirst = 40;
          this.vitalsFeedbackTimer = 5.0;
          this.emitSnapshot(true);
        }
        this.showStoryBeat(tLoc.story.miyaName, tLoc.story.miyaWalkAwayThirsty, tLoc.story.miyaName, 9.0);
      }

      const cafePatioX = 37.1;
      const cafePatioZ = -7.2;
      const distCafe = Math.hypot(cafePatioX - bg.x, cafePatioZ - bg.z);
      if (dist > 8.0 && distCafe > 1.8) {
        bg.speed = THREE.MathUtils.damp(bg.speed, 0, 12, dt);
        const facePlayerYaw = Math.atan2(dxP, dzP);
        let yawDiff = facePlayerYaw - bg.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        bg.yaw += yawDiff * Math.min(1, 6 * dt);
        this.steerBeachGirlToward(bg.x, bg.z, 0, elapsed, dt);
      } else {
        this.steerBeachGirlToward(cafePatioX, cafePatioZ, 2.75, elapsed, dt);
      }

      if (distCafe < 1.6 && Math.hypot(this.playerPos.x - 35.5, this.playerPos.z - -8.5) < 6.4) {
        if (!this.miyaCafeWaitingReady) {
          this.miyaCafeWaitingReady = true;
          this.showStoryBeat(tLoc.story.miyaCafeArriveTitle, tLoc.story.miyaCafeArriveText, tLoc.story.miyaName, 6.2);
          this.emitSnapshot(true);
        }
        const facePlayerYaw = Math.atan2(dxP, dzP);
        let yawDiff = facePlayerYaw - bg.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        bg.yaw += yawDiff * Math.min(1, 6 * dt);
      }
    } else if (this.miyaStage === 'cafe_lemonade') {
      const benches = openWorld.townActivity.benches;
      const seat0 = benches.find((b) => b.id === 'cafe_patio_seat_0');
      const seat1 = benches.find((b) => b.id === 'cafe_patio_seat_1');
      const s0x = seat0 ? seat0.x : 33.28;
      const s0y = seat0 ? seat0.y - 0.24 : 1.60;
      const s0z = seat0 ? seat0.z : -6.14;
      const s0yaw = seat0 ? seat0.yaw : Math.PI * 0.5;

      const s1x = seat1 ? seat1.x : 34.76;
      const s1y = seat1 ? seat1.y - 0.24 : 1.60;
      const s1z = seat1 ? seat1.z : -6.14;
      const s1yaw = seat1 ? seat1.yaw : -Math.PI * 0.5;

      this.playerPos.set(s0x, s0y, s0z);
      this.facingAngle = s0yaw;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.resetCharacterPose(this.valatine);
      this.valatine.pelvisGroup.position.y = 0.28;
      this.valatine.leftLegPivot.rotation.x = -1.42;
      this.valatine.rightLegPivot.rotation.x = -1.42;
      this.valatine.leftKneePivot.rotation.x = 1.48;
      this.valatine.rightKneePivot.rotation.x = 1.48;
      this.valatine.leftArmPivot.rotation.set(-0.36, 0, -0.18);
      this.valatine.leftForearmPivot.rotation.set(-0.82, 0, 0);
      const sipA = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
      this.valatine.rightArmPivot.rotation.set(-1.05 - sipA * 0.22, -0.22, 0.08);
      this.valatine.rightForearmPivot.rotation.set(-1.22 - sipA * 0.22, 0, 0);
      this.valatine.headGroup.rotation.set(-0.06 * sipA, 0, 0);

      bg.x = s1x;
      bg.y = s1y;
      bg.z = s1z;
      bg.yaw = s1yaw;
      bg.speed = 0;
      bg.rig.pelvisGroup.position.y = 0.28;
      bg.rig.bodyGroup.rotation.set(-0.04, 0, 0);
      bg.rig.leftLegPivot.rotation.x = -1.42;
      bg.rig.rightLegPivot.rotation.x = -1.42;
      bg.rig.leftKneePivot.rotation.x = 1.48;
      bg.rig.rightKneePivot.rotation.x = 1.48;
      bg.rig.leftArmPivot.rotation.set(-0.36, 0, -0.18);
      bg.rig.leftForearmPivot.rotation.set(-0.82, 0, 0);
      const sipB = 0.5 + 0.5 * Math.sin(elapsed * 3.4 + 1.3);
      bg.rig.rightArmPivot.rotation.set(-1.05 - sipB * 0.22, -0.22, 0.08);
      bg.rig.rightForearmPivot.rotation.set(-1.22 - sipB * 0.22, 0, 0);
      bg.rig.headGroup.rotation.set(-0.06 * sipB, 0, 0);

      _camTargetPos.set(34.02, 3.25, -2.55);
      _camLookTarget.set(34.02, 1.98, -6.14);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.0, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.5 * dt));
      this.camera.lookAt(_camLookCurrent);

      if (this.miyaStageTimer >= 6.2) {
        this.standUp(true);
        this.clearDrink();
        bg.rig.lemonadeGlass.visible = false;
        this.miyaStage = 'mike_spotting';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.mikeShipProgress = 0;
        this.mikeShipDocked = false;
        if (openWorld.captainShip) {
          openWorld.captainShip.root.visible = true;
          openWorld.captainShip.root.position.set(88.0, -0.25, 34.0);
          openWorld.captainShip.gangplank.visible = false;
        }
        bg.x = 34.9;
        bg.z = -5.0;
        this.playerPos.set(33.3, openWorld.groundHeightAt(33.3, -5.0), -5.0);
        this.audio.playMemoryChime();
        this.showStoryBeat(tLoc.story.miyaName, tLoc.story.miyaSpotMikeText, tLoc.story.miyaName, 4.4);
        this.emitSnapshot(true);
      }
    } else if (this.miyaStage === 'mike_spotting') {
      bg.speed = 0;
      const shipNowX = openWorld.captainShip.root.position.x;
      const shipNowZ = openWorld.captainShip.root.position.z;
      bg.yaw = Math.atan2(shipNowX - bg.x, shipNowZ - bg.z);
      this.facingAngle = Math.atan2(shipNowX - this.playerPos.x, shipNowZ - this.playerPos.z);
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.resetCharacterPose(this.valatine);

      bg.rig.pelvisGroup.position.y = 0.44;
      bg.rig.bodyGroup.rotation.set(0.04, 0, 0);
      bg.rig.leftLegPivot.rotation.x = 0;
      bg.rig.rightLegPivot.rotation.x = 0;
      bg.rig.leftKneePivot.rotation.x = 0;
      bg.rig.rightKneePivot.rotation.x = 0;
      bg.rig.leftAnklePivot.rotation.x = 0;
      bg.rig.rightAnklePivot.rotation.x = 0;
      bg.rig.rightArmPivot.rotation.set(-1.42, 0.1, 0.22);
      bg.rig.rightForearmPivot.rotation.set(-0.18, 0, 0);
      bg.rig.leftArmPivot.rotation.set(-0.18, 0, -0.14);
      bg.rig.headGroup.rotation.set(-0.04, 0, 0);

      // Camera frames both standing at Mantar Kafe terrace looking south-east at the approaching ship
      _camTargetPos.set(31.2, 4.6, -9.2);
      _camLookTarget.set(46.0, 2.6, 12.0);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 3.6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 3.6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 3.6, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.0 * dt));
      this.camera.lookAt(_camLookCurrent);

      if (this.miyaStageTimer >= 3.6) {
        this.miyaStage = 'walk_to_shore_for_mike';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.emitSnapshot(true);
      }
    } else if (this.miyaStage === 'walk_to_shore_for_mike') {
      const targetX = 44.5;
      const targetZ = 14.2;
      const dShore = Math.hypot(targetX - bg.x, targetZ - bg.z);
      if (dist > 10.0 && dShore > 2.0) {
        bg.speed = THREE.MathUtils.damp(bg.speed, 0, 12, dt);
        const facePlayerYaw = Math.atan2(dxP, dzP);
        let yawDiff = facePlayerYaw - bg.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        bg.yaw += yawDiff * Math.min(1, 6 * dt);
        this.steerBeachGirlToward(bg.x, bg.z, 0, elapsed, dt);
      } else {
        this.steerBeachGirlToward(targetX, targetZ, 4.8, elapsed, dt);
      }

      if (this.mikeShipDocked && dShore < 1.8) {
        const faceMikeYaw = Math.atan2(this.mikeX - bg.x, this.mikeZ - bg.z);
        let yawDiff = faceMikeYaw - bg.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        bg.yaw += yawDiff * Math.min(1, 8 * dt);
      }

      if (this.mikeShipDocked && Math.hypot(this.playerPos.x - 44.8, this.playerPos.z - 14.4) < 5.5) {
        this.standUp(false);
        this.miyaStage = 'mike_arrival_hug';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.audio.playMemoryChime();
        this.activeStoryBeat = null;
        this.emitSnapshot(true);
      }
    } else if (this.miyaStage === 'mike_arrival_hug') {
      const t = this.miyaStageTimer;
      const isPortrait = this.camera.aspect < 0.95;
      // Stand player clearly visible on open dry sand right of the pier, framed beside Miya & Captain Mike!
      const standX = 44.32;
      const standZ = 13.95;
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, standX, 7, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, standZ, 7, dt);
      this.playerPos.y = this.getOpenWorldSurfaceY(this.playerPos.x, this.playerPos.z);
      this.facingAngle = Math.atan2(this.mikeX - this.playerPos.x, this.mikeZ - this.playerPos.z);
      this.valatine.root.visible = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.contactShadow.visible = true;
      this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);
      this.resetCharacterPose(this.valatine);

      bg.speed = 0;
      bg.rig.pelvisGroup.position.y = 0.44;
      bg.rig.leftLegPivot.rotation.x = 0;
      bg.rig.rightLegPivot.rotation.x = 0;
      bg.rig.leftKneePivot.rotation.x = 0;
      bg.rig.rightKneePivot.rotation.x = 0;
      bg.rig.leftAnklePivot.rotation.x = 0;
      bg.rig.rightAnklePivot.rotation.x = 0;

      if (t < 4.2) {
        // Warm reunion hug between Miya and Captain Mike on dry beach sand!
        bg.x = THREE.MathUtils.damp(bg.x, 45.55, 6, dt);
        bg.z = THREE.MathUtils.damp(bg.z, 13.78, 6, dt);
        bg.yaw = Math.atan2(this.mikeX - bg.x, this.mikeZ - bg.z);
        bg.rig.bodyGroup.rotation.set(0.22, 0, 0);
        bg.rig.headGroup.rotation.set(0.10, 0.14, 0.12);
        bg.rig.leftArmPivot.rotation.set(-1.35, 0.34, -0.14);
        bg.rig.rightArmPivot.rotation.set(-1.35, -0.34, 0.14);
        bg.rig.leftForearmPivot.rotation.set(-0.78, 0, 0);
        bg.rig.rightForearmPivot.rotation.set(-0.78, 0, 0);
      } else {
        // Step slightly left-center and Miya introduces the player to Captain Mike
        bg.x = THREE.MathUtils.damp(bg.x, 45.18, 6, dt);
        bg.z = THREE.MathUtils.damp(bg.z, 13.45, 6, dt);
        bg.yaw = Math.atan2(this.playerPos.x - bg.x, this.playerPos.z - bg.z) * 0.5 +
          Math.atan2(this.mikeX - bg.x, this.mikeZ - bg.z) * 0.5;
        bg.rig.bodyGroup.rotation.set(0, 0, 0);
        bg.rig.headGroup.rotation.set(0, Math.sin(elapsed * 2.5) * 0.22, 0);
        bg.rig.leftArmPivot.rotation.set(-0.65, 0.12, -0.18);
        bg.rig.rightArmPivot.rotation.set(-0.85 + Math.sin(elapsed * 5.0) * 0.16, -0.15, 0.2);
        bg.rig.leftForearmPivot.rotation.set(-0.45, 0, 0);
        bg.rig.rightForearmPivot.rotation.set(-0.45, 0, 0);

        if (this.miyaBeatStage < 1) {
          this.miyaBeatStage = 1;
          this.audio.playMemoryChime();
          this.showStoryBeat(
            tLoc.story.miyaName,
            tLoc.story.miyaIntroduceToMike(this.playerName),
            tLoc.story.miyaName,
            4.5,
          );
        }
      }

      // Beach-side framing camera (clear of pier planks and ship hull) showing Player + Miya + Captain Mike cleanly
      _camTargetPos.set(isPortrait ? 45.15 : 45.15, isPortrait ? 2.48 : 2.35, isPortrait ? 19.3 : 18.2);
      _camLookTarget.set(45.18, 1.42, 13.75);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.0, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.4 * dt));
      this.camera.lookAt(_camLookCurrent);

      if (t >= 8.6) {
        this.miyaStage = 'mike_intro_deal';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.showStoryBeat(tLoc.story.mikeName, tLoc.story.mikeDealOffer, tLoc.story.mikeRole, 4.8);
        this.emitSnapshot(true);
      }
    } else if (this.miyaStage === 'mike_intro_deal') {
      const t = this.miyaStageTimer;
      const isPortrait = this.camera.aspect < 0.95;
      this.playerPos.x = THREE.MathUtils.damp(this.playerPos.x, 44.32, 7, dt);
      this.playerPos.z = THREE.MathUtils.damp(this.playerPos.z, 13.95, 7, dt);
      this.playerPos.y = this.getOpenWorldSurfaceY(this.playerPos.x, this.playerPos.z);
      this.facingAngle = Math.atan2(this.mikeX - this.playerPos.x, this.mikeZ - this.playerPos.z);
      this.valatine.root.visible = true;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.contactShadow.visible = true;
      this.contactShadow.position.set(this.playerPos.x, this.playerPos.y + 0.03, this.playerPos.z);
      this.resetCharacterPose(this.valatine);

      bg.speed = 0;
      bg.x = THREE.MathUtils.damp(bg.x, 45.18, 6, dt);
      bg.z = THREE.MathUtils.damp(bg.z, 13.45, 6, dt);
      bg.yaw = Math.atan2(this.playerPos.x - bg.x, this.playerPos.z - bg.z);
      bg.rig.pelvisGroup.position.y = 0.44;
      bg.rig.bodyGroup.rotation.set(0, 0, 0);
      bg.rig.leftArmPivot.rotation.set(0, 0, -0.1);
      bg.rig.rightArmPivot.rotation.set(0, 0, 0.1);
      bg.rig.leftForearmPivot.rotation.set(-0.2, 0, 0);
      bg.rig.rightForearmPivot.rotation.set(-0.2, 0, 0);

      if (t >= 4.8 && this.miyaBeatStage < 1) {
        this.miyaBeatStage = 1;
        this.audio.playMemoryChime();
        this.showStoryBeat(this.playerName, tLoc.story.playerAcceptDeal, this.playerName, 2.8);
      }
      if (t >= 4.8 && t < 7.4) {
        this.valatine.rightArmPivot.rotation.set(-1.35 + Math.sin(elapsed * 8) * 0.15, -0.15, 0.18);
        this.valatine.rightForearmPivot.rotation.set(-0.65, 0, 0);
        this.valatine.headGroup.rotation.x = Math.sin(elapsed * 7) * 0.12;
      }
      if (t >= 7.4 && this.miyaBeatStage < 2) {
        this.miyaBeatStage = 2;
        this.audio.playMemoryChime();
        this.showStoryBeat(tLoc.story.mikeName, tLoc.story.mikeQuestsStart, tLoc.story.mikeRole, 4.5);
      }

      _camTargetPos.set(isPortrait ? 45.15 : 45.15, isPortrait ? 2.48 : 2.35, isPortrait ? 19.3 : 18.2);
      _camLookTarget.set(45.18, 1.42, 13.75);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.0, dt);
      _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-4.4 * dt));
      this.camera.lookAt(_camLookCurrent);

      if (t >= 9.6) {
        this.miyaStage = 'mike_quests';
        this.miyaStageTimer = 0;
        this.miyaBeatStage = 0;
        this.mikeQuestIndex = 0;
        this.mikeQuestMask = [false, false, false, false];
        this.mikeHasCarryItem = false;
        this.mikeTalkedNpcs.clear();
        this.syncMikeQuestProps();
        this.emitSnapshot(true);
      }
    } else if (
      this.miyaStage === 'mike_quests' ||
      this.miyaStage === 'mike_all_done' ||
      this.miyaStage === 'completed'
    ) {
      // Miya waits cheerfully beside Captain Mike at the harbor shore and waves when player comes close
      this.steerBeachGirlToward(44.4, 14.8, 2.8, elapsed, dt);
      if (dist < 6.0) {
        const facePlayerYaw = Math.atan2(dxP, dzP);
        let yawDiff = facePlayerYaw - bg.yaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        bg.yaw += yawDiff * Math.min(1, 5 * dt);
      }
    }

    const isRainingNow = this.weatherIsRaining || this.rainMix > 0.25;
    bg.rig.coffeeCup.visible = false;
    bg.rig.teaGlass.visible = false;
    bg.rig.snackProp.visible = false;
    if (this.miyaStage !== 'cafe_lemonade') {
      bg.rig.lemonadeGlass.visible = false;
    }

    if (isRainingNow && this.miyaStage !== 'seagull_attack') {
      bg.rig.lemonadeGlass.visible = false;
      bg.rig.candyProp.visible = false;
      bg.rig.umbrellaPivot.visible = true;
      bg.rig.umbrellaCanopyPivot.scale.set(1, 1, 1);
      const bob = bg.speed > 0.25 ? Math.sin(bg.phase) * 0.04 : Math.sin(elapsed * 2.0) * 0.015;
      bg.rig.rightArmPivot.rotation.set(-0.88 + bob, 0.02, 0.12);
      bg.rig.rightForearmPivot.rotation.set(-0.82, 0, 0);
    } else {
      bg.rig.umbrellaPivot.visible = false;
      if (
        (this.miyaStage === 'mike_quests' ||
          this.miyaStage === 'mike_all_done' ||
          this.miyaStage === 'completed') &&
        bg.speed < 0.2
      ) {
        const storySipCycle = elapsed % 22;
        if (this.activeDrink && dist < 5.5) {
          if (this.activeDrink === 'kahve') bg.rig.coffeeCup.visible = true;
          else if (this.activeDrink === 'cay') bg.rig.teaGlass.visible = true;
          else bg.rig.lemonadeGlass.visible = true;
          const sip = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
          bg.rig.rightArmPivot.rotation.set(-1.05 - sip * 0.22, -0.22, 0.08);
          bg.rig.rightForearmPivot.rotation.set(-1.22 - sip * 0.22, 0, 0);
          bg.rig.headGroup.rotation.x = -0.05 * sip;
        } else if (storySipCycle < 5.5) {
          const cycleKind = Math.floor(elapsed / 22) % 3;
          if (cycleKind === 0) bg.rig.teaGlass.visible = true;
          else if (cycleKind === 1) bg.rig.coffeeCup.visible = true;
          else bg.rig.snackProp.visible = true;
          const sip = 0.5 + 0.5 * Math.sin(elapsed * 3.6);
          bg.rig.rightArmPivot.rotation.set(-1.04 - sip * 0.22, -0.22, 0.08);
          bg.rig.rightForearmPivot.rotation.set(-1.20 - sip * 0.22, 0, 0);
          bg.rig.headGroup.rotation.x = -0.06 * sip;
        }
      }
    }

    if (this.miyaStage !== 'cafe_lemonade' && this.miyaStage !== 'seagull_attack') {
      bg.y = openWorld.groundHeightAt(bg.x, bg.z);
    }
    bg.rig.root.position.set(bg.x, bg.y, bg.z);
    bg.rig.root.rotation.set(0, bg.yaw, 0);

    // 4. Bouncy turquoise pigtails & striped bow secondary motion
    const runBounce = Math.min(1, bg.speed / 7.0);
    const pFreq = 3.6 + bg.speed * 0.7;
    const bounceWave = Math.sin(elapsed * pFreq);
    const trailBack = 0.08 + runBounce * 0.42;

    bg.rig.leftPigtailPivot.rotation.set(
      trailBack + bounceWave * (0.04 + runBounce * 0.14),
      0,
      0.24 + Math.cos(elapsed * (pFreq * 0.85)) * (0.03 + runBounce * 0.12),
    );
    bg.rig.rightPigtailPivot.rotation.set(
      trailBack - bounceWave * (0.04 + runBounce * 0.14),
      0,
      -0.24 - Math.cos(elapsed * (pFreq * 0.85)) * (0.03 + runBounce * 0.12),
    );
    bg.rig.leftPigtailTip.rotation.set(
      0.12 + runBounce * 0.25 + Math.sin(elapsed * pFreq - 0.8) * (0.05 + runBounce * 0.16),
      0,
      Math.cos(elapsed * pFreq - 0.8) * (0.04 + runBounce * 0.12),
    );
    bg.rig.rightPigtailTip.rotation.set(
      0.12 + runBounce * 0.25 - Math.sin(elapsed * pFreq - 0.8) * (0.05 + runBounce * 0.16),
      0,
      -Math.cos(elapsed * pFreq - 0.8) * (0.04 + runBounce * 0.12),
    );
    bg.rig.bowPivot.rotation.z = Math.sin(elapsed * pFreq) * (0.04 + runBounce * 0.15);
  }

  private getQuestTargetCoords(qIdx: number): readonly [number, number][] {
    switch (qIdx) {
      case 0:
        // Quest 1: Tie ship's 2 mooring ropes at pier bollards
        return [
          [43.3, 18.0],
          [43.3, 21.0],
        ];
      case 1:
        // Quest 2: Get coffee from Mantar Kafe & deliver to Captain Mike
        return this.mikeHasCarryItem ? [[this.mikeX, this.mikeZ]] : [[35.5, -8.5]];
      case 2:
        // Quest 3: Shoo the seagull standing right next to Captain Mike
        return [[46.95, 14.35]];
      default:
        return [];
    }
  }

  private getQuestPointY(x: number, z: number): number {
    if (x >= 40.2 && x <= 43.8 && z >= 11.2 && z <= 22.8) {
      return 1.54;
    }
    return this.openWorld?.groundHeightAt(x, z) ?? 0;
  }

  private getOpenWorldSurfaceY(x: number, z: number): number {
    if (x >= 40.3 && x <= 43.7 && z >= 11.2 && z <= 22.8) {
      return 1.54;
    }
    return this.openWorld?.groundHeightAt(x, z) ?? 0;
  }

  private syncMikeQuestProps(): void {
    if (!this.openWorld?.questBeacons) return;
    const beacons = this.openWorld.questBeacons;
    for (let i = 0; i < beacons.length; i++) {
      beacons[i].group.visible = false;
    }
    if (this.openWorld.questCompass) this.openWorld.questCompass.visible = false;
    if (this.openWorld.questFishBasket) this.openWorld.questFishBasket.visible = false;

    if (this.openWorld.mikeShoreGull) {
      const showGull = this.miyaStage === 'mike_quests' && this.mikeQuestIndex === 2;
      if (showGull && !this.openWorld.mikeShoreGull.root.visible) {
        const gy = this.openWorld.groundHeightAt(46.95, 14.35);
        this.openWorld.mikeShoreGull.mode = 'walk';
        this.openWorld.mikeShoreGull.fleeTimer = 0;
        this.openWorld.mikeShoreGull.root.position.set(46.95, gy, 14.35);
      }
      if (showGull || this.openWorld.mikeShoreGull.mode === 'flee') {
        this.openWorld.mikeShoreGull.root.visible = true;
      } else {
        this.openWorld.mikeShoreGull.root.visible = false;
      }
    }

    if (this.miyaStage !== 'mike_quests') return;

    const targets = this.getQuestTargetCoords(this.mikeQuestIndex);
    for (let i = 0; i < targets.length && i < beacons.length; i++) {
      if (targets.length > 1 && this.mikeQuestMask[i]) continue;
      const [tx, tz] = targets[i];
      const ty = this.getQuestPointY(tx, tz);
      beacons[i].group.position.set(tx, ty + 0.05, tz);
      beacons[i].group.visible = true;
    }
  }

  private getMikeQuestProgressCount(): number {
    if (this.mikeQuestIndex === 1) {
      return this.mikeHasCarryItem ? 1 : 0;
    }
    if (this.mikeQuestIndex === 2) {
      return 0;
    }
    const targets = this.getQuestTargetCoords(this.mikeQuestIndex);
    let done = 0;
    for (let i = 0; i < targets.length; i++) {
      if (this.mikeQuestMask[i]) done++;
    }
    return done;
  }

  private advanceMikeQuestStep(): void {
    const tLoc = getLocale(this.language);
    const finishedQ = tLoc.story.mikeQuests[this.mikeQuestIndex];
    const completedNum = this.mikeQuestIndex + 1;
    this.rewardQuestShells(QUEST_REWARD_SHELLS);
    this.audio.playSeashellCollect();

    if (this.mikeQuestIndex >= 2) {
      this.miyaStage = 'mike_all_done';
      this.mikeBellRingTimer = 2.8;
      this.mikeHasCarryItem = false;
      this.mikeQuestMask = [false, false, false, false];
      this.syncMikeQuestProps();
      this.audio.playMemoryChime();
      this.showStoryBeat(
        tLoc.story.mikeAllDoneTitle,
        tLoc.story.mikeAllDoneText(this.playerName),
        tLoc.story.mikeName,
        8.0,
      );
      this.recordQuestCompleted(true);
      this.emitSnapshot(true);
      return;
    }

    this.mikeQuestIndex += 1;
    this.mikeQuestMask = [false, false, false, false];
    this.mikeHasCarryItem = false;
    this.mikeTalkedNpcs.clear();
    this.syncMikeQuestProps();
    this.audio.playMemoryChime();
    if (finishedQ) {
      this.showStoryBeat(
        tLoc.story.mikeName,
        tLoc.story.mikeQuestCompleteStep(completedNum, 3, finishedQ.title),
        tLoc.story.mikeRole,
        5.2,
      );
    }
    this.recordQuestCompleted(true);
    this.emitSnapshot(true);
  }

  private handleMikeQuestNpcTalk(_npcId: string): void {
    // All 3 quests are mooring ropes, coffee delivery, and chasing the shore seagull
  }

  private getActiveMikePrompt(): InteractablePrompt | null {
    if (this.phase !== 'open_world') return null;
    const tLoc = getLocale(this.language);

    if (this.miyaStage === 'mike_quests') {
      const q = tLoc.story.mikeQuests[this.mikeQuestIndex];
      if (!q) return null;

      const targets = this.getQuestTargetCoords(this.mikeQuestIndex);
      for (let i = 0; i < targets.length; i++) {
        if (targets.length > 1 && this.mikeQuestMask[i]) continue;
        const [tx, tz] = targets[i];
        if (Math.hypot(this.playerPos.x - tx, this.playerPos.z - tz) < 2.95) {
          return {
            id: `mike_q_${this.mikeQuestIndex}_${i}`,
            label: q.promptLabel,
            sublabel: q.title,
            kind: 'mike_quest',
          };
        }
      }
    }

    if (
      this.miyaStage === 'mike_all_done' &&
      (Math.hypot(this.playerPos.x - this.mikeX, this.playerPos.z - this.mikeZ) < 3.2 ||
        Math.hypot(this.playerPos.x - 47.4, this.playerPos.z - 20.6) < 3.6)
    ) {
      return {
        id: 'sail_to_meadow',
        label: tLoc.story.sailToMeadowLabel,
        sublabel: tLoc.story.sailToMeadowSub,
        kind: 'sail_meadow',
      };
    }

    if (
      this.openWorld?.captainMike?.root.visible &&
      this.miyaStage === 'mike_quests' &&
      Math.hypot(this.playerPos.x - this.mikeX, this.playerPos.z - this.mikeZ) < 2.9
    ) {
      return {
        id: 'talk_captain_mike',
        label: tLoc.prompts.talkTo(tLoc.story.mikeName),
        sublabel: tLoc.story.mikeRole,
        kind: 'mike_quest',
      };
    }

    return null;
  }

  private executeMikeQuestInteract(): boolean {
    const tLoc = getLocale(this.language);

    if (this.miyaStage === 'mike_all_done') {
      if (
        Math.hypot(this.playerPos.x - this.mikeX, this.playerPos.z - this.mikeZ) < 3.2 ||
        Math.hypot(this.playerPos.x - 47.4, this.playerPos.z - 20.6) < 3.6
      ) {
        this.audio.playPortalTransition();
        this.setupPhase('ship_voyage');
        return true;
      }
    }

    if (this.miyaStage === 'mike_quests') {
      const q = tLoc.story.mikeQuests[this.mikeQuestIndex];
      if (!q) return false;

      if (this.mikeQuestIndex === 0) {
        // Quest 1: Tie ship's 2 mooring ropes at pier bollards
        const targets = this.getQuestTargetCoords(0);
        for (let i = 0; i < targets.length; i++) {
          if (this.mikeQuestMask[i]) continue;
          const [tx, tz] = targets[i];
          if (Math.hypot(this.playerPos.x - tx, this.playerPos.z - tz) < 2.95) {
            this.mikeQuestMask[i] = true;
            if (this.openWorld?.mooringRopes?.[i]) {
              this.openWorld.mooringRopes[i].visible = true;
            }
            this.syncMikeQuestProps();
            this.audio.playSeashellCollect();
            if (this.getMikeQuestProgressCount() >= targets.length) {
              this.advanceMikeQuestStep();
            } else {
              this.emitSnapshot(true);
            }
            return true;
          }
        }
      } else if (this.mikeQuestIndex === 1) {
        // Quest 2: Get coffee from Mantar Kafe and bring to Mike
        const targets = this.getQuestTargetCoords(1);
        const [tx, tz] = targets[0];
        if (Math.hypot(this.playerPos.x - tx, this.playerPos.z - tz) < 3.0) {
          if (!this.mikeHasCarryItem) {
            this.mikeHasCarryItem = true;
            this.activeDrink = 'kahve';
            if (this.valatine.coffeeCup) this.valatine.coffeeCup.visible = true;
            if (this.valatine.lemonadeGlass) this.valatine.lemonadeGlass.visible = false;
            this.syncMikeQuestProps();
            this.audio.playMemoryChime();
            this.showStoryBeat(tLoc.story.mikeName, tLoc.story.mikeDeliverToCaptain, tLoc.story.mikeRole, 4.6);
            this.emitSnapshot(true);
            return true;
          }
          this.clearDrink();
          this.mikeCoffeeSipTimer = 8.5;
          this.advanceMikeQuestStep();
          return true;
        }
      } else if (this.mikeQuestIndex === 2) {
        // Quest 3: Chase the seagull beside Captain Mike
        const targets = this.getQuestTargetCoords(2);
        const [tx, tz] = targets[0];
        if (Math.hypot(this.playerPos.x - tx, this.playerPos.z - tz) < 3.0) {
          this.shooMikeShoreGull();
          return true;
        }
      }
    }

    if (
      this.openWorld?.captainMike?.root.visible &&
      this.miyaStage === 'mike_quests' &&
      Math.hypot(this.playerPos.x - this.mikeX, this.playerPos.z - this.mikeZ) < 2.9
    ) {
      this.audio.playMemoryChime();
      const q = tLoc.story.mikeQuests[this.mikeQuestIndex];
      this.showStoryBeat(
        tLoc.story.mikeName,
        q ? `${q.title} — ${q.desc}` : tLoc.story.mikeQuestsStart,
        tLoc.story.mikeRole,
        5.0,
      );
      this.emitSnapshot(true);
      return true;
    }

    return false;
  }

  private shooMikeShoreGull(): void {
    const g = this.openWorld?.mikeShoreGull;
    if (g) {
      g.mode = 'flee';
      g.fleeTimer = 6.5;
      g.vx = 4.4;
      g.vz = 3.2;
    }
    this.audio.playSeagullCall();
    this.audio.playDash();
    this.advanceMikeQuestStep();
  }

  private getMikeQuestSnapshot(): CaptainMikeQuestSnapshot | null {
    if (this.phase !== 'open_world') return null;
    if (this.miyaStage !== 'mike_quests' && this.miyaStage !== 'mike_all_done') return null;
    const tLoc = getLocale(this.language);

    if (this.miyaStage === 'mike_all_done') {
      return {
        index: 3,
        total: 3,
        title: tLoc.story.mikeAllDoneTitle,
        description: tLoc.story.mikeAllDoneText(this.playerName),
        progress: 3,
        target: 3,
        completedAll: true,
        targetX: this.mikeX,
        targetZ: this.mikeZ,
      };
    }

    const q = tLoc.story.mikeQuests[this.mikeQuestIndex];
    if (!q) return null;

    let targetX: number | undefined;
    let targetZ: number | undefined;
    const targets = this.getQuestTargetCoords(this.mikeQuestIndex);
    for (let i = 0; i < targets.length; i++) {
      if (targets.length > 1 && this.mikeQuestMask[i]) continue;
      targetX = targets[i][0];
      targetZ = targets[i][1];
      break;
    }

    return {
      index: this.mikeQuestIndex + 1,
      total: 3,
      title: q.title,
      description: q.desc,
      progress: this.getMikeQuestProgressCount(),
      target: q.target,
      completedAll: false,
      targetX,
      targetZ,
    };
  }

  private updateCaptainMikeAndShip(elapsed: number, dt: number): void {
    const openWorld = this.openWorld;
    const ship = openWorld?.captainShip;
    const mike = openWorld?.captainMike;
    if (!openWorld || !ship || !mike) return;

    if (this.mikeBellRingTimer > 0) {
      this.mikeBellRingTimer = Math.max(0, this.mikeBellRingTimer - dt);
      ship.shipBell.rotation.z = Math.sin(elapsed * 22.0) * 0.28 * (this.mikeBellRingTimer / 2.8);
    } else {
      ship.shipBell.rotation.z = THREE.MathUtils.damp(ship.shipBell.rotation.z, 0, 8, dt);
    }

    if (this.miyaStage === 'mike_spotting' || this.miyaStage === 'walk_to_shore_for_mike') {
      ship.root.visible = true;
      const rate = this.miyaStage === 'mike_spotting' ? 0.11 : 0.14;
      this.mikeShipProgress = Math.min(1, this.mikeShipProgress + dt * rate);
      const ease = THREE.MathUtils.smoothstep(this.mikeShipProgress, 0, 1);
      ship.root.position.set(
        THREE.MathUtils.lerp(88.0, 51.2, ease),
        -0.25 + Math.sin(elapsed * 1.4) * 0.06,
        THREE.MathUtils.lerp(34.0, 23.2, ease),
      );

      if (this.mikeShipProgress >= 0.99 && !this.mikeShipDocked) {
        this.mikeShipDocked = true;
        ship.gangplank.visible = true;
        openWorld.captainShipCollider.minY = -1.5;
        openWorld.captainShipCollider.maxY = 5.5;
        mike.root.visible = true;
        this.mikeX = 46.4;
        this.mikeZ = 16.0;
        this.mikeY = openWorld.groundHeightAt(this.mikeX, this.mikeZ);
        this.audio.playMemoryChime();
      }
      if (this.mikeShipDocked) {
        this.mikeX = THREE.MathUtils.damp(this.mikeX, 45.75, 3.5, dt);
        this.mikeZ = THREE.MathUtils.damp(this.mikeZ, 14.15, 3.5, dt);
        this.mikeY = openWorld.groundHeightAt(this.mikeX, this.mikeZ);
      }
    }

    if (
      this.mikeShipDocked &&
      (this.miyaStage === 'mike_arrival_hug' || this.miyaStage === 'mike_intro_deal')
    ) {
      this.mikeX = THREE.MathUtils.damp(this.mikeX, 46.0, 5.0, dt);
      this.mikeZ = THREE.MathUtils.damp(this.mikeZ, 13.7, 5.0, dt);
      this.mikeY = openWorld.groundHeightAt(this.mikeX, this.mikeZ);
    }

    // Quest 3 proximity check & shore gull animation (standing beside Mike until chased!)
    const shoreGull = openWorld.mikeShoreGull;
    if (shoreGull && shoreGull.root.visible) {
      if (
        this.miyaStage === 'mike_quests' &&
        this.mikeQuestIndex === 2 &&
        shoreGull.mode === 'walk' &&
        Math.hypot(this.playerPos.x - 46.95, this.playerPos.z - 14.35) < 2.2
      ) {
        this.shooMikeShoreGull();
      }
      if (shoreGull.mode === 'flee') {
        shoreGull.fleeTimer -= dt;
        shoreGull.root.position.x += shoreGull.vx * dt;
        shoreGull.root.position.z += shoreGull.vz * dt;
        shoreGull.root.position.y += 4.2 * dt;
        shoreGull.root.rotation.set(0, Math.atan2(shoreGull.vx, shoreGull.vz), 0);
        const s = Math.sin(elapsed * 16.0);
        shoreGull.leftWingPivot.rotation.z = s * 0.65 + 0.1;
        shoreGull.rightWingPivot.rotation.z = -(s * 0.65 + 0.1);
        if (shoreGull.fleeTimer <= 0) {
          shoreGull.root.visible = false;
        }
      } else {
        const gy = openWorld.groundHeightAt(46.95, 14.35);
        shoreGull.root.position.set(46.95, gy, 14.35);
        shoreGull.root.rotation.set(0, -Math.PI * 0.65 + Math.sin(elapsed * 2.2) * 0.25, 0);
        shoreGull.headGroup.rotation.x = Math.max(0, Math.sin(elapsed * 3.8)) * 0.38;
        shoreGull.leftWingPivot.rotation.z = -0.14;
        shoreGull.rightWingPivot.rotation.z = 0.14;
      }
    }

    if (!mike.root.visible) return;

    this.mikeY = openWorld.groundHeightAt(this.mikeX, this.mikeZ);
    const bg = openWorld.beachGirl;
    if (this.miyaStage === 'mike_arrival_hug' && this.miyaStageTimer < 4.2) {
      this.mikeYaw = Math.atan2(bg.x - this.mikeX, bg.z - this.mikeZ);
      mike.pelvisGroup.position.y = 0.45;
      mike.bodyGroup.rotation.set(0.20, 0, 0);
      mike.headGroup.rotation.set(0.08, -0.10, -0.08);
      mike.leftArmPivot.rotation.set(-1.32, 0.34, -0.14);
      mike.rightArmPivot.rotation.set(-1.32, -0.34, 0.14);
      mike.leftForearmPivot.rotation.set(-0.78, 0, 0);
      mike.rightForearmPivot.rotation.set(-0.78, 0, 0);
    } else {
      const lookX = this.miyaStage === 'walk_to_shore_for_mike' ? bg.x : this.playerPos.x;
      const lookZ = this.miyaStage === 'walk_to_shore_for_mike' ? bg.z : this.playerPos.z;
      const dLook = Math.hypot(lookX - this.mikeX, lookZ - this.mikeZ);
      const targetYaw = dLook < 12 ? Math.atan2(lookX - this.mikeX, lookZ - this.mikeZ) : -Math.PI * 0.72;
      let yDiff = targetYaw - this.mikeYaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      this.mikeYaw += yDiff * Math.min(1, 5 * dt);

      const breath = Math.sin(elapsed * 2.1) * 0.015;
      mike.pelvisGroup.position.y = 0.45 + breath;
      mike.bodyGroup.rotation.set(0, Math.sin(elapsed * 0.9) * 0.04, 0);
      mike.headGroup.rotation.set(Math.sin(elapsed * 1.5) * 0.03, Math.sin(elapsed * 0.7) * 0.08, 0);
      mike.leftLegPivot.rotation.set(0, 0, 0);
      mike.rightLegPivot.rotation.set(0, 0, 0);
      mike.leftKneePivot.rotation.set(0, 0, 0);
      mike.rightKneePivot.rotation.set(0, 0, 0);

      if (this.miyaStage === 'mike_all_done' || (this.miyaStage === 'mike_intro_deal' && this.miyaStageTimer < 4.8)) {
        mike.rightArmPivot.rotation.set(-1.45 + Math.sin(elapsed * 6.0) * 0.18, -0.15, 0.25);
        mike.rightForearmPivot.rotation.set(-0.45, 0, 0);
        mike.leftArmPivot.rotation.set(-0.22, 0, -0.15);
        mike.leftForearmPivot.rotation.set(-0.35, 0, 0);
      } else {
        mike.leftArmPivot.rotation.set(Math.sin(elapsed * 2.1) * 0.03, 0, -0.1);
        mike.rightArmPivot.rotation.set(-Math.sin(elapsed * 2.1) * 0.03, 0, 0.1);
        mike.leftForearmPivot.rotation.set(-0.22, 0, 0);
        mike.rightForearmPivot.rotation.set(-0.22, 0, 0);
      }
    }

    const isRainingNow = this.weatherIsRaining || this.rainMix > 0.25;
    mike.coffeeCup.visible = false;
    mike.teaGlass.visible = false;
    mike.lemonadeGlass.visible = false;
    mike.snackProp.visible = false;
    if (isRainingNow) {
      mike.umbrellaPivot.visible = true;
      mike.umbrellaCanopyPivot.scale.set(1, 1, 1);
      mike.rightArmPivot.rotation.set(-0.92 + Math.sin(elapsed * 2.0) * 0.02, 0.02, 0.14);
      mike.rightForearmPivot.rotation.set(-0.82, 0, 0);
    } else {
      mike.umbrellaPivot.visible = false;
      if (this.mikeCoffeeSipTimer > 0) {
        mike.coffeeCup.visible = true;
        const sip = 0.5 + 0.5 * Math.sin(elapsed * 3.4);
        mike.rightArmPivot.rotation.set(-1.02 - sip * 0.22, -0.22, 0.1);
        mike.rightForearmPivot.rotation.set(-1.2 - sip * 0.22, 0, 0);
        mike.headGroup.rotation.x = -0.05 * sip;
      } else if (
        (this.miyaStage === 'mike_all_done' || this.miyaStage === 'completed') &&
        elapsed % 24 < 5.0
      ) {
        if (Math.floor(elapsed / 24) % 2 === 0) mike.teaGlass.visible = true;
        else mike.snackProp.visible = true;
        const sip = 0.5 + 0.5 * Math.sin(elapsed * 3.5);
        mike.rightArmPivot.rotation.set(-1.02 - sip * 0.22, -0.22, 0.1);
        mike.rightForearmPivot.rotation.set(-1.2 - sip * 0.22, 0, 0);
        mike.headGroup.rotation.x = -0.05 * sip;
      }
    }

    mike.leftWingPivot.rotation.z = -0.18 + Math.sin(elapsed * 6.0) * 0.08;
    mike.rightWingPivot.rotation.z = 0.18 - Math.sin(elapsed * 6.0) * 0.08;
    mike.abdomenGroup.rotation.x = 0.25 + Math.sin(elapsed * 2.8) * 0.04;
    mike.root.position.set(this.mikeX, this.mikeY, this.mikeZ);
    mike.root.rotation.set(0, this.mikeYaw, 0);
  }

  private sanitizeFrameTransforms(): void {
    const valid = (v: THREE.Vector3) =>
      Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    if (!valid(this.playerPos)) {
      if (valid(this.safeCheckpoint)) {
        this.playerPos.copy(this.safeCheckpoint);
      } else {
        this.playerPos.set(0, 2, 0);
      }
      this.playerVel.set(0, 0, 0);
    }
    if (!valid(this.playerVel)) {
      this.playerVel.set(0, 0, 0);
    }
    if (!Number.isFinite(this.facingAngle)) this.facingAngle = 0;
    if (!Number.isFinite(this.camYaw)) this.camYaw = 0;
    if (!Number.isFinite(this.camPitch)) this.camPitch = 0.28;
    if (!Number.isFinite(this.camDist)) this.camDist = 7.6;
    if (this.camera && !valid(this.camera.position)) {
      this.camera.position.set(this.playerPos.x - 6, this.playerPos.y + 3.5, this.playerPos.z);
    }
    if (!valid(_camLookCurrent)) {
      _camLookCurrent.set(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
    }
  }

  private startLoop(): void {
    let lastFrameTime = 0;
    const tick = (rafTime?: number) => {
      if (this.disposed || this.isPagePaused || this.contextLost) return;
      const now = typeof rafTime === 'number' && rafTime > 0 ? rafTime : performance.now();
      const targetInterval = 1000 / this.fpsLimit;
      const tolerance = this.fpsLimit >= 60 ? 5.2 : 6.0;
      if (lastFrameTime > 0 && now - lastFrameTime < targetInterval - tolerance) {
        if (this.isSoftwareGl) {
          this.afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
        return;
      }
      if (lastFrameTime === 0 || now - lastFrameTime > targetInterval * 1.75) {
        lastFrameTime = now;
      } else {
        lastFrameTime = Math.min(now, lastFrameTime + targetInterval);
      }
      try {
        const dt = Math.min(0.05, Math.max(0.001, this.clock.getDelta()));
        const elapsed = this.clock.elapsedTime;

        if (this.storyBeatTimer > 0) {
          this.storyBeatTimer -= dt;
          if (this.storyBeatTimer <= 0) {
            this.activeStoryBeat = null;
            this.emitSnapshot(true);
          }
        }

        if (this.phase === 'title' || this.phase === 'intro') {
          this.updatePrologue(elapsed, dt);
        } else if (this.phase === 'island_wake') {
          this.updateIslandWake(elapsed, dt);
        } else if (this.phase === 'door_discovery') {
          this.updateDoorDiscovery(elapsed, dt);
        } else if (
          this.phase === 'island' ||
          this.phase === 'open_world' ||
          this.phase === 'sailor_meadow' ||
          this.phase === 'whispering_forest'
        ) {
          this.updateGameplay(elapsed, dt);
        } else if (this.phase === 'portal_transition') {
          this.updatePortalTransition(elapsed, dt);
        } else if (this.phase === 'hilltop_arrival') {
          this.updateHilltopArrival(elapsed, dt);
        } else if (this.phase === 'ship_voyage') {
          this.updateShipVoyage(dt);
        } else if (this.phase === 'meadow_arrival') {
          this.updateMeadowArrival(elapsed, dt);
        } else if (this.phase === 'airship_repair_cutscene') {
          this.updateAirshipRepairCutscene(elapsed, dt);
        } else if (this.phase === 'airship_loading') {
          this.updateAirshipLoading(dt);
        } else if (this.phase === 'forest_arrival') {
          this.updateForestArrival(elapsed, dt);
        } else if (this.phase === 'ending') {
          this.updateEnding(elapsed, dt);
        }

        if (this.contextLost || this.isPagePaused || this.disposed) return;
        this.sanitizeFrameTransforms();

        if (this.skyDome) {
          this.skyDome.position.copy(this.camera.position);
        }

        if (this.sunRaysPass) {
          if (this.sunRaysEnabled && !this.isSoftwareGl && !this.isMobileGpu) {
            this.camera.getWorldDirection(_camForwardVec);
            const facingSun = _camForwardVec.dot(this.sunWorldDir);
            _sunProjVec.copy(this.camera.position).addScaledVector(this.sunWorldDir, 420).project(this.camera);
            const uSunScreenPos = this.sunRaysPass.uniforms.uSunScreenPos.value as THREE.Vector2;
            uSunScreenPos.set(_sunProjVec.x * 0.5 + 0.5, _sunProjVec.y * 0.5 + 0.5);
            (this.sunRaysPass.uniforms.uSunColor.value as THREE.Color).copy(this.skyUniforms.uSunColor.value);
            const nightFade = 1.0 - Math.min(1.0, (this.skyUniforms.uNightMix.value as number) * 1.25);
            const sunVis = THREE.MathUtils.smoothstep(facingSun, -0.25, 0.35) * nightFade * (1 - this.rainMix * 0.85);
            this.sunRaysPass.uniforms.uIntensity.value = sunVis * 0.55;
          } else {
            this.sunRaysPass.uniforms.uIntensity.value = 0.0;
          }
        }

        if (this.motionBlurPass) {
          const yawDelta = this.camYaw - this.prevBlurCamYaw;
          const pitchDelta = this.camPitch - this.prevBlurCamPitch;
          this.prevBlurCamYaw = this.camYaw;
          this.prevBlurCamPitch = this.camPitch;

          const isActiveWorld =
            this.phase === 'island' ||
            this.phase === 'open_world' ||
            this.phase === 'sailor_meadow' ||
            this.phase === 'whispering_forest';
          const uVel = this.motionBlurPass.uniforms.uVelocity.value as THREE.Vector2;
          if (!this.isMobileGpu && this.motionBlurEnabled && isActiveWorld && this.activeMenu !== 'shop' && !this.namePromptOpen) {
            const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
            const targetVx = THREE.MathUtils.clamp(-yawDelta * 0.36 + horizSpeed * 0.001, -0.024, 0.024);
            const targetVy = THREE.MathUtils.clamp(
              pitchDelta * 0.28 + Math.abs(this.playerVel.y) * 0.0007,
              -0.018,
              0.018,
            );
            uVel.x = THREE.MathUtils.lerp(uVel.x, targetVx, 0.45);
            uVel.y = THREE.MathUtils.lerp(uVel.y, targetVy, 0.45);
          } else {
            uVel.set(0, 0);
          }
        }

        this.renderActiveFrame();
        if (this.isRecordingVideo && this.recordCtx && this.recordCanvas && this.renderer) {
          this.recordCtx.drawImage(
            this.renderer.domElement,
            0,
            0,
            this.recordCanvas.width,
            this.recordCanvas.height,
          );
        }

        this.uiEmitTimer += dt;
        const emitInterval =
          this.phase === 'intro' ||
          this.phase === 'island_wake' ||
          this.phase === 'door_discovery' ||
          this.phase === 'portal_transition' ||
          this.phase === 'hilltop_arrival' ||
          this.phase === 'ship_voyage' ||
          this.phase === 'meadow_arrival' ||
          this.phase === 'airship_repair_cutscene' ||
          this.phase === 'airship_loading' ||
          this.phase === 'forest_arrival'
            ? 0.03
            : 0.1;
        if (this.uiEmitTimer >= emitInterval) {
          this.uiEmitTimer = 0;
          this.emitSnapshot(false);
        }
        this.loopErrorCount = 0;
      } catch (err) {
        this.loopErrorCount += 1;
        if (this.loopErrorCount <= 3) {
          console.error('[ValatineEngine] frame guard caught error:', err);
        }
        if (this.loopErrorCount >= 12) {
          this.webglError = 'Oyun döngüsü beklenmedik bir hata nedeniyle durduruldu.';
          this.emitSnapshot(true);
          return;
        }
      }

      if (this.disposed || this.isPagePaused || this.contextLost) return;
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private renderActiveFrame(): void {
    if (!this.renderer || this.contextLost) return;
    if (!this.isMobileGpu && this.graphicsQuality === 'high') {
      if (this.phase === 'sailor_meadow' || this.phase === 'meadow_arrival') {
        this.camera.updateMatrixWorld();
        this.sailorMeadowWorld?.renderMirrorReflection(this.renderer, this.scene, this.camera);
      } else if (
        this.phase === 'open_world' ||
        this.phase === 'hilltop_arrival' ||
        this.phase === 'ending'
      ) {
        this.camera.updateMatrixWorld();
        this.openWorld?.renderMirrorReflection(this.renderer, this.scene, this.camera);
      }
    }
    if (!this.isSoftwareGl && !this.isMobileGpu && this.useBloomComposer && this.composer) {
      try {
        this.composer.render();
      } catch {
        this.useBloomComposer = false;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, this.fpsLimit === 30 ? 46 : 26);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private getLocalizedPrompt(item: WorldInteractable): InteractablePrompt {
    const t = getLocale(this.language);
    const base = item.prompt;
    switch (base.kind) {
      case 'door':
        return this.phase === 'island'
          ? { ...base, label: t.prompts.doorLabel, sublabel: t.prompts.doorSub }
          : base;
      case 'seashell':
        return { ...base, label: t.prompts.shellCollectLabel, sublabel: t.prompts.shellCollectSub };
      case 'cafe_counter':
        return this.phase === 'sailor_meadow'
          ? { ...base, sublabel: t.prompts.cafeMenuSub }
          : { ...base, label: t.prompts.cafeMenuLabel, sublabel: t.prompts.cafeMenuSub };
      case 'shop_rack': {
        if (this.phase === 'sailor_meadow') {
          return { ...base, sublabel: t.prompts.shopRackSub };
        }
        const isInterior = item.id.startsWith('shop_interior_');
        return {
          ...base,
          label: isInterior ? t.prompts.shopLookLabel : t.prompts.shopRackLabel,
          sublabel: isInterior ? t.prompts.shopLookSub : t.prompts.shopRackSub,
        };
      }
      case 'blacksmith':
        return { ...base, label: t.prompts.blacksmithLabel, sublabel: t.prompts.blacksmithSub };
      case 'market':
        return this.phase === 'sailor_meadow'
          ? { ...base, label: t.prompts.marketLabel, sublabel: t.prompts.marketSub }
          : base;
      case 'restaurant_enter':
        return {
          ...base,
          label: t.prompts.restaurantEnterLabel,
          sublabel: t.prompts.restaurantEnterSub,
        };
      case 'restaurant_exit':
        return {
          ...base,
          label: t.prompts.restaurantExitLabel,
          sublabel: t.prompts.restaurantExitSub,
        };
      case 'cafe_enter':
        return {
          ...base,
          label: t.prompts.cafeEnterLabel,
          sublabel: t.prompts.cafeEnterSub,
        };
      case 'cafe_exit':
        return {
          ...base,
          label: t.prompts.cafeExitLabel,
          sublabel: t.prompts.cafeExitSub,
        };
      case 'restaurant':
        if (item.id === 'rest_int_kitchen_door_notice') {
          return {
            ...base,
            label: t.prompts.kitchenDoorLabel,
            sublabel: t.prompts.kitchenDoorSub,
          };
        }
        return base;
      case 'mailbox': {
        const resName = item.id.replace('mailbox_', '');
        return {
          ...base,
          label: t.prompts.mailboxLabel(resName),
          sublabel: t.prompts.mailboxSub,
        };
      }
      case 'npc': {
        const agent = item.npcAgent;
        if (!agent) return base;
        const sub =
          agent.vendorKind === 'cafe'
            ? t.prompts.baristaSub
            : agent.vendorKind === 'shop'
              ? t.prompts.tailorSub
              : t.prompts.beeVillagerSub;
        return {
          ...base,
          label: t.prompts.talkTo(agent.name),
          sublabel: sub,
        };
      }
      case 'bench': {
        const bench = item.benchSpot;
        if (bench && bench.occupiedBy && bench.occupiedBy !== 'player' && bench.isWideBench) {
          const occupant = this.openWorld?.townActivity.npcs.find((n) => n.id === bench.occupiedBy);
          const meadowOccName = this.sailorMeadowWorld?.getBenchOccupantName?.(bench.occupiedBy) ?? null;
          const occName = occupant?.name ?? meadowOccName ?? t.roles.villager;
          if (!occupant || bench.permissionGrantedBy === bench.occupiedBy) {
            return {
              ...base,
              label: t.prompts.sitBesideLabel,
              sublabel: t.prompts.sitBesideSub(occName),
            };
          }
          return {
            ...base,
            label: t.prompts.askSitLabel,
            sublabel: t.prompts.askSitSub(occName),
          };
        }
        if (item.id.startsWith('rest_int_stool_')) {
          return { ...base, label: t.prompts.restaurantBarstoolLabel, sublabel: t.prompts.restaurantSeatSub };
        }
        if (item.id.startsWith('rest_int_chair_')) {
          return { ...base, label: t.prompts.restaurantSeatLabel, sublabel: t.prompts.restaurantSeatSub };
        }
        if (item.id.startsWith('cafe_int_stool_')) {
          return { ...base, label: t.prompts.cafeStoolLabel, sublabel: t.prompts.cafeCoffeeTeaSub };
        }
        if (item.id.startsWith('cafe_int_chair_') || item.id.startsWith('meadow_cafe_seat_')) {
          return { ...base, label: t.prompts.cafeSeatLabel, sublabel: t.prompts.cafeCoffeeTeaSub };
        }
        if (item.id.startsWith('cafe_patio_')) {
          return { ...base, label: t.prompts.cafeTableSit, sublabel: t.prompts.cafeSeatSub };
        }
        if (item.id.startsWith('cafe_in_')) {
          return { ...base, label: t.prompts.cafeStoolSit, sublabel: t.prompts.cafeSeatSub };
        }
        if (item.id.startsWith('concert_seat_')) {
          return { ...base, label: t.prompts.concertBenchLabel, sublabel: t.prompts.concertBenchSub };
        }
        return { ...base, label: t.prompts.benchLabel, sublabel: t.prompts.benchSub };
      }
      default:
        return base;
    }
  }

  private computeStoryLevelFromProgress(): number {
    if (
      this.phase === 'title' ||
      this.phase === 'intro' ||
      this.phase === 'island_wake' ||
      this.phase === 'island'
    ) {
      return 1;
    }
    if (
      this.phase === 'door_discovery' ||
      this.phase === 'portal_transition' ||
      this.phase === 'hilltop_arrival'
    ) {
      return 2;
    }
    if (this.phase === 'ship_voyage') {
      return 9;
    }
    if (
      this.phase === 'meadow_arrival' ||
      this.phase === 'sailor_meadow' ||
      this.phase === 'ending'
    ) {
      return 10;
    }
    if (
      this.phase === 'airship_repair_cutscene' ||
      this.phase === 'airship_loading' ||
      this.phase === 'forest_arrival' ||
      this.phase === 'whispering_forest'
    ) {
      return 11;
    }
    if (this.phase === 'open_world') {
      if (this.miyaStage === 'waiting' || this.miyaStage === 'chasing') return 2;
      if (
        this.miyaStage === 'seagull_attack' ||
        this.miyaStage === 'rescue_cutscene' ||
        this.miyaStage === 'name_input' ||
        this.miyaStage === 'after_name_cutscene'
      ) {
        return 3;
      }
      if (this.miyaStage === 'town_tour' || this.miyaStage === 'concert_reunion') {
        return 4;
      }
      if (
        this.miyaStage === 'walk_to_cafe' ||
        this.miyaStage === 'cafe_lemonade' ||
        this.miyaStage === 'mike_spotting' ||
        this.miyaStage === 'walk_to_shore_for_mike' ||
        this.miyaStage === 'mike_arrival_hug' ||
        this.miyaStage === 'mike_intro_deal'
      ) {
        return 5;
      }
      if (this.miyaStage === 'mike_quests') {
        return 6 + Math.min(2, Math.max(0, this.mikeQuestIndex));
      }
      if (this.miyaStage === 'mike_all_done' || this.miyaStage === 'completed') {
        return 9;
      }
    }
    return 1;
  }

  private emitSnapshot(force: boolean): void {
    if (!force && this.disposed) return;
    this.storyLevel = Math.max(this.storyLevel, this.computeStoryLevelFromProgress());
    const tLoc = getLocale(this.language);
    const knowsMiya =
      this.miyaStage !== 'waiting' &&
      this.miyaStage !== 'chasing' &&
      this.miyaStage !== 'seagull_attack';
    const mikeQuestSnap = this.getMikeQuestSnapshot();

    const npcMarkers: NpcMapMarker[] =
      this.phase === 'open_world' && this.openWorld
        ? [
            ...this.openWorld.townActivity.npcs
              .filter((n) => !n.disabled && n.state !== 'in_home')
              .map((n) => ({
                id: n.id,
                name: n.name,
                x: Number(n.x.toFixed(1)),
                z: Number(n.z.toFixed(1)),
                isVendor: Boolean(n.vendorKind),
              })),
            {
              id: 'npc_beach_girl',
              name: knowsMiya ? tLoc.story.miyaName : tLoc.story.beachGirlName,
              x: Number(this.openWorld.beachGirl.x.toFixed(1)),
              z: Number(this.openWorld.beachGirl.z.toFixed(1)),
              isVendor: false,
            },
            ...(this.openWorld.captainMike?.root.visible
              ? [
                  {
                    id: 'npc_captain_mike',
                    name: tLoc.story.mikeName,
                    x: Number(this.mikeX.toFixed(1)),
                    z: Number(this.mikeZ.toFixed(1)),
                    isVendor: false,
                  },
                ]
              : []),
            ...(mikeQuestSnap && mikeQuestSnap.targetX !== undefined && mikeQuestSnap.targetZ !== undefined && !mikeQuestSnap.completedAll
              ? [
                  {
                    id: 'quest_target',
                    name: mikeQuestSnap.title,
                    x: Number(mikeQuestSnap.targetX.toFixed(1)),
                    z: Number(mikeQuestSnap.targetZ.toFixed(1)),
                    isVendor: false,
                  },
                ]
              : []),
          ]
        : this.phase === 'sailor_meadow' && this.sailorMeadowWorld
          ? [
              ...this.sailorMeadowWorld.residents
                .filter((r) => !r.disabled)
                .map((r) => ({
                  id: r.id,
                  name: r.name,
                  x: Number(r.x.toFixed(1)),
                  z: Number(r.z.toFixed(1)),
                  isVendor: Boolean(r.vendorMenu),
                })),
              {
                id: 'meadow_captain_mike',
                name: tLoc.story.mikeName,
                x: 9.8,
                z: 30.8,
                isVendor: false,
              },
            ]
          : this.phase === 'whispering_forest' && this.whisperingForestWorld
            ? [
                {
                  id: 'mike_forest_injured',
                  name: tLoc.story.mikeName,
                  x: Number(this.whisperingForestWorld.injuredOldBee.root.position.x.toFixed(1)),
                  z: Number(this.whisperingForestWorld.injuredOldBee.root.position.z.toFixed(1)),
                  isVendor: false,
                },
                {
                  id: 'wf_forest_boy_talk',
                  name: 'Otto',
                  x: Number(this.whisperingForestWorld.lookoutSpot.x.toFixed(1)),
                  z: Number(this.whisperingForestWorld.lookoutSpot.z.toFixed(1)),
                  isVendor: false,
                },
              ]
            : [];

    const mikePrompt = this.getActiveMikePrompt();
    let promptOut = mikePrompt ?? (this.activeInteractable ? this.getLocalizedPrompt(this.activeInteractable) : null);
    if (
      !promptOut &&
      this.phase === 'open_world' &&
      this.openWorld &&
      this.miyaStage === 'walk_to_cafe' &&
      this.miyaCafeWaitingReady &&
      Math.hypot(this.playerPos.x - this.openWorld.beachGirl.x, this.playerPos.z - this.openWorld.beachGirl.z) < 3.0
    ) {
      promptOut = {
        id: 'miya_cafe_drink',
        label: tLoc.menus.lemonade,
        sublabel: tLoc.menus.cafeTitle,
        kind: 'cafe_counter',
      };
    }

    this.onStateChange({
      phase: this.phase,
      zone: this.getCurrentZone(),
      objective: this.getObjectiveText(),
      doorUnlocked: true,
      activePrompt: promptOut,
      storyBeat: this.activeStoryBeat,
      nearbyChat: null,
      overheadChats: this.overheadChats,
      introProgress: this.phase === 'intro' ? Math.min(1, this.introTimer / 20.7) : 0,
      screenFade: this.screenFade,
      muted: this.audio.isMuted(),
      canGlide:
        this.phase === 'open_world' ||
        this.phase === 'sailor_meadow' ||
        this.phase === 'whispering_forest',
      isSitting: this.isSitting,
      isAtCafeSeat: Boolean(this.isSitting && this.sitBench?.isCafeSeat),
      isAtRestaurantTable: this.isAtRestaurantTableSeat(),
      restaurantOrderBusy: this.restaurantOrderBusy,
      hasDeliveredDish: Boolean(this.deliveredDishId),
      isEatingMeal: this.mealEatTimer > 0,
      isSippingDrink: this.sipTimer > 0,
      activeDrink: this.activeDrink,
      activeFruit: this.activeFruit,
      activeMenu: this.activeMenu,
      equippedOutfitId: this.equippedOutfitId,
      ownedOutfits: this.ownedOutfits,
      equippedHatId: this.equippedHatId,
      ownedHats: this.ownedHats,
      equippedBagId: this.equippedBagId,
      ownedBags: this.ownedBags,
      equippedRaincoatId: this.equippedRaincoatId,
      ownedRaincoats: this.ownedRaincoats,
      equippedSockId: this.equippedSockId,
      ownedSocks: this.ownedSocks,
      equippedShoeId: this.equippedShoeId,
      ownedShoes: this.ownedShoes,
      wardrobeColors: { ...this.wardrobeColors },
      equippedSwordId: this.equippedSwordId,
      ownedSwords: this.ownedSwords,
      ownedFruits: this.ownedFruits,
      woodCount: this.woodCount,
      appleCount: this.appleCount,
      tentFabricCount: this.tentFabricCount,
      treeChopProgress: this.treeChopProgress,
      nearChoppableTree: this.nearChoppableTree,
      craftedHouseKeys: this.craftedHouseKeys,
      equippedInventoryItem: this.equippedInventoryItem,
      cameraModeActive: this.cameraModeActive,
      cameraSelfieMode: this.cameraSelfieMode,
      cameraDroneMode: this.cameraDroneMode,
      cameraZoomLevel: this.cameraZoomLevel,
      activePoseId: this.activePoseId,
      seashells: this.seashells,
      seashellCollectedSeq: this.seashellCollectedSeq,
      gold: this.gold,
      goldShards: this.goldShards,
      completedQuestsCount: this.completedQuestsCount,
      completedSideQuestsCount: this.completedSideQuestsCount,
      playerX: Number(this.playerPos.x.toFixed(1)),
      playerZ: Number(this.playerPos.z.toFixed(1)),
      playerYaw: this.facingAngle,
      camYaw: this.camYaw,
      timeOfDay: this.timeOfDay,
      moonMode: this.moonMode,
      isRaining: this.weatherIsRaining,
      minimapUnlocked: this.minimapUnlocked,
      insideRestaurant: this.insideRestaurant,
      insideCafe: this.insideCafe,
      insideMikeHouse: this.insideMikeHouse,
      meadowStoryStage: this.meadowStoryStage,
      isCarryingRepairPlank: this.repairHasPlank,
      repairStepProgress: this.getRepairStepProgress(),
      npcMarkers,
      playerName: this.playerName,
      playerLevel: this.storyLevel,
      blackScreenText: this.blackScreenText,
      blackScreenImage: this.blackScreenImage,
      forestDiscoveryAlert: this.forestDiscoveryAlert,
      deathPrompt: this.deathPrompt,
      namePromptOpen: this.namePromptOpen,
      canSkipAnimation: this.isAnimationSkippable(),
      mikeQuest: mikeQuestSnap,
      sideQuest: this.getSideQuestSnapshot(),
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      cheatNoThirst: this.cheatNoThirst,
      cheatNoHunger: this.cheatNoHunger,
      showVitalsHud:
        (this.phase === 'open_world' ||
          this.phase === 'sailor_meadow' ||
          this.phase === 'whispering_forest') &&
        (this.hunger < 45 || this.thirst < 45 || this.vitalsFeedbackTimer > 0),
      webglError: this.webglError,
    });
  }

  private isMeadowCutsceneActive(): boolean {
    return (
      this.phase === 'sailor_meadow' &&
      (this.meadowStoryStage === 'manav_cutscene' ||
        this.meadowStoryStage === 'mike_cutscene' ||
        this.meadowStoryStage === 'house_done_cutscene')
    );
  }

  private setValatineRepairProps(showPlank: boolean, showHammer: boolean): void {
    if (showPlank && !this.valatineRepairPlank) {
      const pg = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: 0x9e6f43, roughness: 0.8 });
      [-0.03, 0.03].forEach((py, idx) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.14), mat);
        b.position.set(idx * 0.02, py, 0);
        pg.add(b);
      });
      pg.position.set(0, 0.12, 0.34);
      this.valatine.bodyGroup.add(pg);
      this.valatineRepairPlank = pg;
    }
    if (showHammer && !this.valatineRepairHammer) {
      const hg = new THREE.Group();
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.32, 6),
        new THREE.MeshStandardMaterial({ color: 0x7c461f, roughness: 0.78 }),
      );
      handle.rotation.x = Math.PI / 2;
      handle.position.z = 0.12;
      const head = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.13, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.78 }),
      );
      head.rotation.z = Math.PI / 2;
      head.position.z = 0.26;
      hg.add(handle, head);
      hg.position.set(0, -0.22, 0.04);
      this.valatine.rightForearmPivot.add(hg);
      this.valatineRepairHammer = hg;
    }
    if (this.valatineRepairPlank) this.valatineRepairPlank.visible = showPlank;
    if (this.valatineRepairHammer) this.valatineRepairHammer.visible = showHammer;
  }

  private syncHouseRepairVisuals(): void {
    if (!this.sailorMeadowWorld) return;
    const stageMap: Record<MeadowStoryStage, number> = {
      ask_greengrocer: 0,
      manav_cutscene: 0,
      go_to_mike_house: 0,
      mike_cutscene: 0,
      repair_planks: 0,
      repair_nails: 1,
      repair_door: 2,
      repair_roof: 3,
      house_done_cutscene: 4,
      house_completed: 4,
    };
    this.sailorMeadowWorld.setHouseRepairStage(stageMap[this.meadowStoryStage]);
    this.sailorMeadowWorld.setOldMikeRoutineEnabled(this.meadowStoryStage === 'house_completed');
  }

  private getActiveRepairTarget(): { pos: { x: number; y: number; z: number }; label: string } | null {
    if (!this.sailorMeadowWorld) return null;
    const hp = this.sailorMeadowWorld.summitHousePos;
    const gAt = (x: number, z: number) => ({ x, y: this.sailorMeadowWorld!.groundHeightAt(x, z), z });
    if (this.meadowStoryStage === 'repair_planks') {
      return this.repairHasPlank
        ? { pos: gAt(hp.x + 0.9, hp.z + 3.85), label: 'Tahtaları Yerleştir' }
        : { pos: gAt(hp.x + 4.35, hp.z + 6.45), label: 'Tahtaları Al' };
    }
    if (this.meadowStoryStage === 'repair_nails') {
      return this.repairNailsDone === 0
        ? { pos: gAt(hp.x - 1.75, hp.z + 3.85), label: 'Çivi Çak' }
        : { pos: gAt(hp.x + 2.25, hp.z + 3.85), label: 'Çivi Çak' };
    }
    if (this.meadowStoryStage === 'repair_door') {
      return { pos: gAt(hp.x - 0.4, hp.z + 3.65), label: 'Kapıyı Tak' };
    }
    if (this.meadowStoryStage === 'repair_roof') {
      return { pos: gAt(hp.x + 2.35, hp.z + 4.35), label: 'Çatıyı Tamir Et' };
    }
    return null;
  }

  private getRepairStepProgress(): { step: number; total: number; label: string; count: number; target: number } | null {
    if (this.phase !== 'sailor_meadow') return null;
    if (this.meadowStoryStage === 'repair_planks') {
      return { step: 1, total: 4, label: 'Tahta Taşı', count: this.repairPlanksCarried, target: 2 };
    }
    if (this.meadowStoryStage === 'repair_nails') {
      return { step: 2, total: 4, label: 'Çivi Çak', count: this.repairNailsDone, target: 2 };
    }
    if (this.meadowStoryStage === 'repair_door') {
      return { step: 3, total: 4, label: 'Kapıyı Tak', count: 0, target: 1 };
    }
    if (this.meadowStoryStage === 'repair_roof') {
      return { step: 4, total: 4, label: 'Çatıyı Tamir Et', count: 0, target: 1 };
    }
    return null;
  }

  private handleHouseRepairInteract(): void {
    if (this.repairActionTimer > 0) return;
    if (this.meadowStoryStage === 'repair_planks') {
      if (!this.repairHasPlank) {
        this.repairHasPlank = true;
        this.audio.playStep();
      } else {
        this.repairHasPlank = false;
        this.repairPlanksCarried += 1;
        this.audio.playMemoryChime();
        if (this.repairPlanksCarried >= 2) {
          this.rewardQuestShells(QUEST_REWARD_SHELLS);
          this.recordQuestCompleted(false);
          this.meadowStoryStage = 'repair_nails';
          this.repairNailsDone = 0;
          this.syncHouseRepairVisuals();
        }
      }
      this.emitSnapshot(true);
      return;
    }
    if (this.meadowStoryStage === 'repair_nails') {
      this.facingAngle = Math.PI;
      this.repairActionTimer = 1.15;
      this.audio.playStep();
      this.pendingRepairAdvance = () => {
        this.repairNailsDone += 1;
        this.audio.playMemoryChime();
        if (this.repairNailsDone >= 2) {
          this.rewardQuestShells(QUEST_REWARD_SHELLS);
          this.recordQuestCompleted(false);
          this.meadowStoryStage = 'repair_door';
          this.syncHouseRepairVisuals();
        }
        this.emitSnapshot(true);
      };
      return;
    }
    if (this.meadowStoryStage === 'repair_door') {
      this.facingAngle = Math.PI;
      this.repairActionTimer = 1.3;
      this.audio.playStep();
      this.pendingRepairAdvance = () => {
        this.rewardQuestShells(QUEST_REWARD_SHELLS);
        this.recordQuestCompleted(false);
        this.meadowStoryStage = 'repair_roof';
        this.syncHouseRepairVisuals();
        this.audio.playMemoryChime();
        this.emitSnapshot(true);
      };
      return;
    }
    if (this.meadowStoryStage === 'repair_roof') {
      this.facingAngle = Math.PI;
      this.repairActionTimer = 1.4;
      this.audio.playStep();
      this.pendingRepairAdvance = () => {
        this.rewardQuestShells(QUEST_REWARD_SHELLS);
        this.recordQuestCompleted(false);
        this.screenFade = 0.9;
        this.syncHouseRepairVisuals();
        this.audio.playMemoryChime();
        this.startMeadowCutscene('house_done_cutscene');
      };
    }
  }

  private startMeadowCutscene(stage: 'manav_cutscene' | 'mike_cutscene' | 'house_done_cutscene'): void {
    this.standUp(false);
    this.clearDrink();
    this.clearFruit();
    this.activeMenu = null;
    this.activeStoryBeat = null;
    this.blackScreenText = null;
    this.activeInteractable = null;
    this.cameraModeActive = false;
    this.cameraDroneMode = false;
    this.cameraSelfieMode = false;
    if (this.camera.fov !== 46) {
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
    }
    this.meadowStoryStage = stage;
    this.meadowCutsceneBeat = 0;
    this.meadowCutsceneBeatTimer = 0;
    this.meadowCutsceneBeatShown = -1;
    this.meadowSnapSoundPlayed = false;
    this.syncHouseRepairVisuals();
    this.sailorMeadowWorld?.setRepairMarkerPos(null);
    this.sailorMeadowWorld?.setOldMikeCutsceneControlled(stage !== 'manav_cutscene');
    this.emitSnapshot(true);
  }

  private advanceMeadowCutsceneBeat(): void {
    const counts: Record<'manav_cutscene' | 'mike_cutscene' | 'house_done_cutscene', number> = {
      manav_cutscene: 11,
      mike_cutscene: 12,
      house_done_cutscene: 2,
    };
    const st = this.meadowStoryStage;
    if (st !== 'manav_cutscene' && st !== 'mike_cutscene' && st !== 'house_done_cutscene') return;
    if (this.meadowCutsceneBeat + 1 >= counts[st]) {
      this.finishCurrentMeadowCutscene();
    } else {
      this.meadowCutsceneBeat += 1;
      this.meadowCutsceneBeatTimer = 0;
      this.meadowCutsceneBeatShown = -1;
      this.meadowSnapSoundPlayed = false;
      this.blackScreenText = null;
      this.screenFade = 0;
      this.activeStoryBeat = null;
      this.emitSnapshot(true);
    }
  }

  private finishCurrentMeadowCutscene(): void {
    const world = this.sailorMeadowWorld;
    this.blackScreenText = null;
    this.screenFade = 0;
    this.activeStoryBeat = null;
    this.fog.density = 0.0032;
    this.resetCharacterPose(this.valatine);
    world?.setOldMikeCutsceneControlled(false);

    if (this.meadowStoryStage === 'manav_cutscene') {
      const rx = -10.2;
      const rz = -228.5;
      const ry = world ? world.groundHeightAt(rx, rz) : 9.4;
      this.playerPos.set(rx, ry, rz);
      this.safeCheckpoint.set(rx, ry, rz);
      this.facingAngle = Math.atan2((world?.summitHousePos.x ?? 10) - rx, (world?.summitHousePos.z ?? -248) - rz);
      this.camYaw = Math.atan2(rz - (world?.summitHousePos.z ?? -248), rx - (world?.summitHousePos.x ?? 10)) + Math.PI;
      this.camYawTarget = this.camYaw;
      this.valatine.root.position.copy(this.playerPos);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.meadowStoryStage = 'go_to_mike_house';
    } else if (this.meadowStoryStage === 'mike_cutscene') {
      if (world) {
        const hp = world.summitHousePos;
        world.oldMikeActor.x = hp.x - 1.55;
        world.oldMikeActor.z = hp.z + 4.25;
        world.oldMikeActor.y = world.groundHeightAt(world.oldMikeActor.x, world.oldMikeActor.z);
        world.oldMikeActor.yaw = Math.PI * 0.88;
        this.playerPos.set(hp.x - 0.65, world.groundHeightAt(hp.x - 0.65, hp.z + 7.2), hp.z + 7.2);
        this.facingAngle = Math.PI;
        this.valatine.root.position.copy(this.playerPos);
        this.valatine.root.rotation.set(0, this.facingAngle, 0);
      }
      this.repairPlanksCarried = 0;
      this.repairHasPlank = false;
      this.repairNailsDone = 0;
      this.meadowStoryStage = 'repair_planks';
    } else if (this.meadowStoryStage === 'house_done_cutscene') {
      if (world) {
        const hp = world.summitHousePos;
        world.oldMikeActor.x = hp.x + 2.85;
        world.oldMikeActor.z = hp.z + 4.35;
        world.oldMikeActor.y = world.groundHeightAt(world.oldMikeActor.x, world.oldMikeActor.z);
        world.oldMikeActor.yaw = 0;
        this.playerPos.set(hp.x - 0.4, world.groundHeightAt(hp.x - 0.4, hp.z + 5.6), hp.z + 5.6);
        this.facingAngle = Math.PI;
        this.valatine.root.position.copy(this.playerPos);
        this.valatine.root.rotation.set(0, this.facingAngle, 0);
      }
      this.meadowStoryStage = 'house_completed';
      this.syncHouseRepairVisuals();
      this.saveGameProgress();
    }
    this.emitSnapshot(true);
  }

  private updateMeadowCutscene(elapsed: number, dt: number): void {
    const world = this.sailorMeadowWorld;
    if (!world) return;
    this.meadowCutsceneBeatTimer += dt;
    const beat = this.meadowCutsceneBeat;
    const bt = this.meadowCutsceneBeatTimer;
    const isRainingNow = this.weatherIsRaining || this.rainMix > 0.25;

    const showOnce = (text: string | null, speaker?: string, dur = 12) => {
      if (this.meadowCutsceneBeatShown === beat) return;
      this.meadowCutsceneBeatShown = beat;
      if (text) {
        this.showStoryBeat('', text, speaker, dur);
      } else {
        this.activeStoryBeat = null;
        this.emitSnapshot(true);
      }
    };

    const setCam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number, damp = 6.5) => {
      _camTargetPos.set(px, py, pz);
      _camLookTarget.set(lx, ly, lz);
      if (bt <= dt * 1.6 && damp >= 14) {
        this.camera.position.copy(_camTargetPos);
        _camLookCurrent.copy(_camLookTarget);
      } else {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, damp, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, damp, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, damp, dt);
        _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, damp + 1.5, dt);
        _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, damp + 1.5, dt);
        _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, damp + 1.5, dt);
      }
      this.camera.lookAt(_camLookCurrent);
    };

    const manav = world.residents.find((r) => r.id === 'meadow_npc_bakkal');
    const hp = world.summitHousePos;
    const bp = world.tarpBoatPos;
    const wp = world.waterWellPos;
    const oldMike = world.oldMikeActor;
    const mRig = oldMike.rig as OldBeeCarpenterRig;

    // ── CUTSCENE 1: Asking the Greengrocer about Old Bee Mike ──
    if (this.meadowStoryStage === 'manav_cutscene') {
      const mx = manav ? manav.x : 14.85;
      const mz = manav ? manav.z : -9.38;
      const my = manav ? manav.y : 1.54;
      const vx = 14.45;
      const vz = -5.45;
      const vy = world.groundHeightAt(vx, vz);

      if (manav) {
        manav.waitTimer = 4.0;
        manav.yaw = Math.atan2(vx - mx, vz - mz);
        manav.rig.root.rotation.y = manav.yaw;
        const talkWave = Math.sin(elapsed * 5.2) * 0.22;
        if (beat === 1 || beat === 3 || beat === 7 || beat === 9) {
          manav.rig.rightArmPivot.rotation.set(-0.62 + talkWave, 0, beat === 7 ? 0.45 : 0.16);
          manav.rig.leftArmPivot.rotation.set(beat === 7 ? -0.62 - talkWave : -0.25, 0, beat === 7 ? -0.45 : -0.14);
          manav.rig.headGroup.rotation.set(beat === 3 ? 0.08 : 0, Math.sin(elapsed * 2.4) * 0.12, 0);
        }
      }

      this.resetCharacterPose(this.valatine);
      this.valatine.root.visible = true;
      const faceManavYaw = Math.atan2(mx - vx, mz - vz);

      if (beat < 10) {
        this.playerPos.set(vx, vy, vz);
        this.facingAngle = faceManavYaw;
        this.valatine.root.position.copy(this.playerPos);
        this.valatine.root.rotation.set(0, this.facingAngle, 0);
      }

      const durations = [4.6, 4.6, 2.9, 6.8, 4.9, 1.35, 5.8, 5.4, 3.2, 2.8, 4.2];
      this.fog.density = beat === 4 ? 0.0012 : 0.0032;

      if (beat === 0) {
        this.screenFade = 0;
        this.blackScreenText = null;
        this.valatine.rightArmPivot.rotation.set(-0.48 + Math.sin(elapsed * 4.5) * 0.1, -0.12, 0.18);
        this.valatine.rightForearmPivot.rotation.set(-0.68, 0, 0);
        showOnce('Merhaba, kasabada yaşayan yaşlı arıyı arıyorum. Nerede bulabilirim?', this.playerName, 12);
        setCam(vx + 1.95, vy + 1.82, vz + 2.35, mx, my + 1.08, mz + 0.4, 6);
      } else if (beat === 1) {
        this.screenFade = 0;
        this.blackScreenText = null;
        showOnce('Ha, sen Yaşlı Mile diyorsun sanırım... Onu neden arıyorsun?', 'Manav', 12);
        setCam(vx - 1.35, vy + 1.62, vz - 0.55, mx, my + 1.05, mz, 7);
      } else if (beat === 2) {
        this.activeStoryBeat = null;
        this.blackScreenText = 'Her şeyi anlatıyorsun...';
        const fadeIn = THREE.MathUtils.clamp(bt / 0.45, 0, 1);
        const fadeOut = THREE.MathUtils.clamp((durations[2] - bt) / 0.45, 0, 1);
        this.screenFade = Math.min(fadeIn, fadeOut);
        if (this.meadowCutsceneBeatShown !== beat) {
          this.meadowCutsceneBeatShown = beat;
          this.emitSnapshot(true);
        }
      } else if (beat === 3) {
        this.screenFade = THREE.MathUtils.clamp(1 - bt / 0.4, 0, 1);
        this.blackScreenText = null;
        showOnce(
          'Anladım... Başına gelenler için üzüldüm. Ama Mile uzun zamandır uçan tekne kullanmıyor, bıraktım o işleri diyordu. En son ev inşa ediyordu şurada, tepelerin üstünde.',
          'Manav',
          14,
        );
        setCam(vx - 1.25, vy + 1.68, vz - 0.45, mx, my + 1.06, mz, 6.5);
      } else if (beat === 4) {
        // Pure aerial animation gliding up and revealing the hilltop house under construction
        this.blackScreenText = null;
        const p = THREE.MathUtils.smoothstep(bt, 0, durations[4]);
        this.screenFade =
          bt < 0.35 ? 1 - bt / 0.35 : bt > durations[4] - 0.45 ? (bt - (durations[4] - 0.45)) / 0.45 : 0;
        showOnce(null);
        if (bt < 1.35) {
          const lift = THREE.MathUtils.smoothstep(bt, 0, 1.35);
          setCam(vx - 1.5, vy + THREE.MathUtils.lerp(2.6, 15.5, lift), vz + 3.2, hp.x, hp.y + 3.5, hp.z, 4.5);
        } else {
          const glide = THREE.MathUtils.smoothstep(bt, 1.35, durations[4]);
          setCam(
            THREE.MathUtils.lerp(hp.x + 18, hp.x + 8.5, glide),
            THREE.MathUtils.lerp(hp.y + 13.5, hp.y + 7.2, glide),
            THREE.MathUtils.lerp(hp.z + 34, hp.z + 19.5, glide),
            hp.x,
            hp.y + 3.2,
            hp.z,
            bt < 1.55 ? 20 : 3.2,
          );
        }
        void p;
      } else if (beat === 5) {
        this.blackScreenText = null;
        this.screenFade = bt < 0.65 ? THREE.MathUtils.clamp(bt / 0.3, 0, 1) : THREE.MathUtils.clamp((durations[5] - bt) / 0.55, 0, 1);
        showOnce(null);
        setCam(vx + 1.55, vy + 1.52, vz + 1.75, vx, vy + 1.22, vz - 0.35, 18);
      } else if (beat === 6) {
        // Valatine turns slightly sideways thinking (hand on chin), then snaps her fingers & asks!
        this.screenFade = 0;
        this.blackScreenText = null;
        const snapAt = 1.65;
        if (bt < snapAt) {
          this.facingAngle = faceManavYaw + 0.68;
          this.valatine.root.rotation.y = this.facingAngle;
          this.valatine.headGroup.rotation.set(0.12, 0.16, 0.08);
          this.valatine.rightArmPivot.rotation.set(-0.92, -0.32, 0.08);
          this.valatine.rightForearmPivot.rotation.set(-1.38, 0, 0);
          this.valatine.leftArmPivot.rotation.set(-0.34, 0.32, -0.18);
          this.valatine.leftForearmPivot.rotation.set(-1.05, 0, 0);
          setCam(vx + 1.72, vy + 1.48, vz - 0.92, vx, vy + 1.24, vz, 5.2);
        } else {
          if (!this.meadowSnapSoundPlayed) {
            this.meadowSnapSoundPlayed = true;
            this.audio.playMemoryChime();
          }
          const snapPop = Math.exp(-(bt - snapAt) * 5.0);
          this.facingAngle = faceManavYaw;
          this.valatine.root.rotation.y = this.facingAngle;
          this.valatine.headGroup.rotation.set(-0.06 * snapPop, 0, -0.04 * snapPop);
          this.valatine.rightArmPivot.rotation.set(-1.32 - snapPop * 0.32, -0.08, 0.32 + snapPop * 0.18);
          this.valatine.rightForearmPivot.rotation.set(-0.62 + snapPop * 0.25, 0, 0);
          showOnce('Peki Mile amca tek mi yapıyor bunları yoksa yardımcısı var mı?', this.playerName, 12);
          setCam(vx + 1.85, vy + 1.58, vz - 0.95, vx, vy + 1.24, vz - 0.2, 6.5);
        }
      } else if (beat === 7) {
        this.screenFade = 0;
        this.blackScreenText = null;
        showOnce('Hayır tabii ki! Kasabadan kimse cesaret edip Uğultular Ormanı’na girmez ki Yaşlı Mile dışında!', 'Manav', 12);
        setCam(vx - 1.35, vy + 1.62, vz - 0.55, mx, my + 1.05, mz, 7);
      } else if (beat === 8) {
        this.screenFade = 0;
        this.blackScreenText = null;
        this.valatine.bodyGroup.rotation.x = 0.16 * Math.sin(Math.min(1, bt / 0.8) * Math.PI);
        showOnce('Tamam, çok teşekkür ederim.', this.playerName, 10);
        setCam(vx + 1.65, vy + 1.56, vz - 0.85, vx, vy + 1.24, vz, 6.5);
      } else if (beat === 9) {
        this.screenFade = bt > durations[9] - 0.55 ? (bt - (durations[9] - 0.55)) / 0.55 : 0;
        this.blackScreenText = null;
        showOnce('Rica ederim.', 'Manav', 10);
        setCam(vx - 1.3, vy + 1.62, vz - 0.5, mx, my + 1.05, mz, 6.5);
      } else if (beat === 10) {
        // Fade back in standing on the forest trail leading straight up to Mike's hilltop house
        const rx = -10.2;
        const rz = -228.5;
        const ry = world.groundHeightAt(rx, rz);
        this.playerPos.set(rx, ry, rz);
        this.facingAngle = Math.atan2(hp.x - rx, hp.z - rz);
        this.valatine.root.position.copy(this.playerPos);
        this.valatine.root.rotation.set(0, this.facingAngle, 0);
        this.screenFade = bt < 0.65 ? 1 - bt / 0.65 : 0;
        this.blackScreenText = null;
        showOnce('Umarım Mile amcayı bulurum...', this.playerName, 10);
        setCam(rx - 3.6, ry + 2.35, rz + 4.4, hp.x - 1.0, hp.y + 1.9, hp.z + 2.0, bt < 0.1 ? 20 : 4.2);
      }

      this.syncCutsceneRainUmbrella(this.valatine, elapsed, beat !== 6 || bt >= 2.2);
      this.animateHair(elapsed, 1.8);
      if (bt >= durations[beat]) {
        this.advanceMeadowCutsceneBeat();
      }
      return;
    }

    // ── CUTSCENE 2: Meeting Grumpy Old Bee Mike at the Hilltop Construction Site ──
    if (this.meadowStoryStage === 'mike_cutscene') {
      const durations = [5.6, 3.6, 2.7, 5.9, 4.7, 4.7, 4.8, 4.2, 2.9, 5.2, 3.5, 6.4];
      const workX = hp.x - 1.35;
      const workZ = hp.z + 3.95;
      const stackX = hp.x + 2.45;
      const stackZ = hp.z + 5.35;
      const valFarX = hp.x - 0.55;
      const valFarZ = hp.z + 7.75;
      const valNearX = hp.x - 0.72;
      const valNearZ = hp.z + 5.75;

      this.resetCharacterPose(this.valatine);
      this.valatine.root.visible = true;
      mRig.carryPlankGroup.visible = false;
      mRig.umbrellaPivot.visible = false;
      mRig.teaGlass && (mRig.teaGlass.visible = false);
      mRig.coffeeCup && (mRig.coffeeCup.visible = false);
      mRig.snackProp.visible = false;
      mRig.hammerPivot.visible = true;
      mRig.leftLegPivot.rotation.set(0, 0, 0);
      mRig.rightLegPivot.rotation.set(0, 0, 0);
      mRig.headGroup.rotation.set(0, 0, 0);
      mRig.bodyGroup.rotation.set(0, 0, 0);
      mRig.leftArmPivot.rotation.set(-0.22, 0, -0.1);
      mRig.rightArmPivot.rotation.set(-0.22, 0, 0.1);

      const walkMike = (ax: number, az: number, bx: number, bz: number, frac: number, carryPlank: boolean) => {
        const f = THREE.MathUtils.clamp(frac, 0, 1);
        oldMike.x = THREE.MathUtils.lerp(ax, bx, f);
        oldMike.z = THREE.MathUtils.lerp(az, bz, f);
        oldMike.y = world.groundHeightAt(oldMike.x, oldMike.z);
        oldMike.yaw = Math.atan2(bx - ax, bz - az);
        const swing = f < 0.99 ? Math.sin(elapsed * 9.5) * 0.48 : 0;
        mRig.leftLegPivot.rotation.x = swing;
        mRig.rightLegPivot.rotation.x = -swing;
        if (carryPlank) {
          mRig.carryPlankGroup.visible = true;
          mRig.hammerPivot.visible = false;
          mRig.leftArmPivot.rotation.set(-0.88, 0, -0.16);
          mRig.rightArmPivot.rotation.set(-0.88, 0, 0.16);
        }
      };

      const hammerMike = (speed = 5.4) => {
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.PI;
        mRig.hammerPivot.visible = true;
        const tap = Math.abs(Math.sin(elapsed * speed));
        mRig.rightArmPivot.rotation.set(-0.78 - tap * 0.78, 0, 0.12);
        mRig.headGroup.rotation.set(0.14 + tap * 0.05, 0, 0);
      };

      const placeVal = (x: number, z: number, lookX: number, lookZ: number, walking = false) => {
        const y = world.groundHeightAt(x, z);
        this.playerPos.set(x, y, z);
        this.facingAngle = Math.atan2(lookX - x, lookZ - z);
        this.valatine.root.position.set(x, y, z);
        this.valatine.root.rotation.set(0, this.facingAngle, 0);
        if (walking) {
          const sw = Math.sin(elapsed * 8.4) * 0.42;
          this.valatine.leftLegPivot.rotation.x = sw;
          this.valatine.rightLegPivot.rotation.x = -sw;
          this.valatine.leftArmPivot.rotation.x = -sw * 0.7;
          this.valatine.rightArmPivot.rotation.x = sw * 0.7;
        }
      };

      this.screenFade = 0;
      this.blackScreenText = null;

      if (beat === 0) {
        const vf = THREE.MathUtils.clamp(bt / 2.2, 0, 1);
        placeVal(valFarX, THREE.MathUtils.lerp(hp.z + 11.4, valFarZ, vf), workX, workZ, vf < 0.98);
        if (bt < 2.2) {
          walkMike(stackX, stackZ, workX, workZ, bt / 2.2, true);
        } else {
          hammerMike(5.4);
          showOnce('Ne satıyorsan ilgilenmiyorum.', 'Yaşlı Mile', 12);
        }
        setCam(hp.x + 3.2, hp.y + 2.55, hp.z + 10.6, hp.x - 0.6, hp.y + 1.35, hp.z + 4.4, 4.8);
      } else if (beat === 1) {
        placeVal(valFarX, valFarZ - 0.35, workX, workZ, bt < 0.45);
        hammerMike(4.8);
        showOnce('Yaşlı Mile siz misiniz efendim?', this.playerName, 10);
        setCam(valFarX + 1.85, hp.y + 1.55, valFarZ - 2.15, valFarX, hp.y + 1.24, valFarZ, 6.8);
      } else if (beat === 2) {
        // Mike freezes hammering and slowly lifts his head up: "Yaşlı mı?!"
        placeVal(valFarX, valFarZ - 0.35, workX, workZ);
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.PI;
        mRig.hammerPivot.visible = true;
        mRig.rightArmPivot.rotation.set(-0.92, 0, 0.14);
        const lift = THREE.MathUtils.smoothstep(bt, 0.0, 0.75);
        mRig.headGroup.rotation.set(THREE.MathUtils.lerp(0.26, -0.22, lift), Math.sin(lift * Math.PI) * 0.12, 0);
        showOnce('Yaşlı mı?!', 'Yaşlı Mile', 10);
        setCam(workX + 1.65, oldMike.y + 1.18, workZ + 1.25, workX, oldMike.y + 0.98, workZ, 8.5);
      } else if (beat === 3) {
        // Mike spins angrily around with hammer raised and marches up close to Valatine!
        placeVal(valFarX, valFarZ - 0.35, oldMike.x, oldMike.z);
        const marchF = THREE.MathUtils.clamp(bt / 1.15, 0, 1);
        walkMike(workX, workZ, hp.x - 0.85, hp.z + 6.05, marchF, false);
        oldMike.yaw = Math.atan2(valFarX - oldMike.x, valFarZ - 0.35 - oldMike.z);
        mRig.hammerPivot.visible = true;
        const shake = Math.sin(elapsed * 12.5) * 0.32;
        mRig.bodyGroup.rotation.x = 0.16;
        mRig.rightArmPivot.rotation.set(-1.38 + shake, -0.1, 0.18);
        mRig.leftArmPivot.rotation.set(-0.55, 0, -0.26);
        mRig.headGroup.rotation.set(-0.08, Math.sin(elapsed * 8.0) * 0.1, 0);
        showOnce(
          'Bak çocuk, burada yaşlı biri var mı? Yaşlıymış... Benim elim alet tutuyor bir kere!',
          'Yaşlı Mile',
          12,
        );
        setCam(valFarX + 1.45, hp.y + 1.38, valFarZ + 0.45, oldMike.x, oldMike.y + 0.92, oldMike.z, 7.2);
      } else if (beat === 4) {
        // Mike turns back and returns to hammering
        placeVal(valFarX, valFarZ - 0.35, oldMike.x, oldMike.z);
        if (bt < 1.3) {
          walkMike(hp.x - 0.85, hp.z + 6.05, workX, workZ, bt / 1.3, false);
        } else {
          hammerMike(6.4);
        }
        showOnce('Hadi git, işimi yapmalıyım. Yakında kış gelecek.', 'Yaşlı Mile', 12);
        setCam(hp.x - 3.3, hp.y + 1.85, hp.z + 7.4, oldMike.x, oldMike.y + 1.0, oldMike.z, 5.5);
      } else if (beat === 5) {
        // Valatine turns to inspect the tarp-covered flying boat — camera cuts to her POV looking straight at the boat!
        placeVal(valFarX, valFarZ - 0.35, bp.x, bp.z);
        hammerMike(4.6);
        showOnce('O tekne uçabiliyor mu?', this.playerName, 12);
        const zoom = THREE.MathUtils.smoothstep(bt, 0, durations[5]);
        setCam(
          THREE.MathUtils.lerp(valFarX + 1.1, bp.x - 4.4, zoom * 0.45),
          hp.y + THREE.MathUtils.lerp(1.52, 1.95, zoom),
          THREE.MathUtils.lerp(valFarZ - 0.25, bp.z + 4.2, zoom * 0.45),
          bp.x,
          bp.y + 1.15,
          bp.z,
          bt < 0.12 ? 20 : 4.2,
        );
      } else if (beat === 6) {
        placeVal(valFarX, valFarZ - 0.35, workX, workZ);
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.atan2(
          bt < 2.1 ? bp.x - workX : valFarX - workX,
          bt < 2.1 ? bp.z - workZ : valFarZ - workZ,
        );
        mRig.hammerPivot.visible = true;
        mRig.rightArmPivot.rotation.set(-0.28, 0, 0.12);
        showOnce('Uçardı... Bir zamanlar harikaydı. Ama bundan sana ne ki?', 'Yaşlı Mile', 12);
        setCam(workX - 1.55, oldMike.y + 1.25, workZ + 2.35, workX + 0.3, oldMike.y + 0.92, workZ, 6.5);
      } else if (beat === 7) {
        const stepF = THREE.MathUtils.clamp(bt / 1.35, 0, 1);
        placeVal(
          THREE.MathUtils.lerp(valFarX, valNearX, stepF),
          THREE.MathUtils.lerp(valFarZ - 0.35, valNearZ, stepF),
          workX,
          workZ,
          stepF < 0.98,
        );
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.atan2(this.playerPos.x - workX, this.playerPos.z - workZ);
        showOnce('Bakın bayım, sizi rahatsız etmek istemedim, sadece...', this.playerName, 12);
        setCam(valNearX + 2.25, hp.y + 1.58, valNearZ - 1.25, valNearX, hp.y + 1.2, valNearZ, 6);
      } else if (beat === 8) {
        placeVal(valNearX, valNearZ, workX, workZ);
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.atan2(valNearX - workX, valNearZ - workZ);
        this.activeStoryBeat = null;
        this.blackScreenText = 'Olanları anlatıyorsun...';
        const fadeIn = THREE.MathUtils.clamp(bt / 0.45, 0, 1);
        const fadeOut = THREE.MathUtils.clamp((durations[8] - bt) / 0.45, 0, 1);
        this.screenFade = Math.min(fadeIn, fadeOut);
        if (this.meadowCutsceneBeatShown !== beat) {
          this.meadowCutsceneBeatShown = beat;
          this.emitSnapshot(true);
        }
      } else if (beat === 9) {
        this.screenFade = THREE.MathUtils.clamp(1 - bt / 0.4, 0, 1);
        placeVal(valNearX, valNearZ, workX, workZ);
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.atan2(valNearX - workX, valNearZ - workZ);
        mRig.headGroup.rotation.x = 0.1;
        showOnce('Başına gelenlere üzüldüm evlat... Ama o tekne bozuk, hiçbir yere gidemez.', 'Yaşlı Mile', 12);
        setCam(valNearX + 2.35, hp.y + 1.58, valNearZ + 1.35, workX, oldMike.y + 0.96, workZ, 6);
      } else if (beat === 10) {
        placeVal(valNearX, valNearZ, workX, workZ);
        this.valatine.bodyGroup.rotation.x = 0.08;
        this.valatine.rightArmPivot.rotation.set(-0.56, -0.14, 0.16);
        this.valatine.rightForearmPivot.rotation.set(-0.68, 0, 0);
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        oldMike.yaw = Math.atan2(valNearX - workX, valNearZ - workZ);
        showOnce('Belki tamir edilebilir?', this.playerName, 10);
        setCam(workX - 1.55, hp.y + 1.48, workZ + 0.55, valNearX, hp.y + 1.24, valNearZ, 7);
      } else if (beat === 11) {
        placeVal(valNearX, valNearZ, workX, workZ);
        oldMike.x = workX;
        oldMike.z = workZ;
        oldMike.y = world.groundHeightAt(workX, workZ);
        const lookBoat = bt < 1.65;
        oldMike.yaw = Math.atan2(
          lookBoat ? bp.x - workX : valNearX - workX,
          lookBoat ? bp.z - workZ : valNearZ - workZ,
        );
        if (!lookBoat) {
          mRig.rightArmPivot.rotation.set(-0.72 + Math.sin(elapsed * 4.2) * 0.14, 0, 0.2);
          showOnce(
            'Peki... Bir şartım var. Bu evi inşa etmeye bana yardım et, karşılığında ben de ne yapabilirim bir bakayım.',
            'Yaşlı Mile',
            14,
          );
        }
        setCam(hp.x + 2.85, hp.y + 1.92, hp.z + 7.2, hp.x - 0.95, hp.y + 1.15, hp.z + 4.4, 5.2);
      }

      if (isRainingNow && !mRig.carryPlankGroup.visible && beat !== 3) {
        mRig.umbrellaPivot.visible = true;
        mRig.umbrellaCanopyPivot.scale.set(1, 1, 1);
        mRig.hammerPivot.visible = false;
        mRig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      }
      oldMike.rig.root.position.set(oldMike.x, oldMike.y, oldMike.z);
      oldMike.rig.root.rotation.set(0, oldMike.yaw, 0);
      this.syncCutsceneRainUmbrella(this.valatine, elapsed, true);
      this.animateHair(elapsed, 2.0);
      if (bt >= durations[beat]) {
        this.advanceMeadowCutsceneBeat();
      }
      return;
    }

    // ── CUTSCENE 3: House Repair Finished Showcase ──
    if (this.meadowStoryStage === 'house_done_cutscene') {
      const durations = [5.2, 8.2];
      this.blackScreenText = null;
      this.screenFade = beat === 0 ? THREE.MathUtils.clamp(1 - bt / 0.55, 0, 1) : 0;

      const vx = hp.x - 0.6;
      const vz = hp.z + 6.4;
      const vy = world.groundHeightAt(vx, vz);
      this.playerPos.set(vx, vy, vz);
      this.facingAngle = beat === 0 ? Math.atan2(hp.x + 1.4 - vx, hp.z + 5.2 - vz) : Math.PI;
      this.valatine.root.visible = true;
      this.valatine.root.position.set(vx, vy, vz);
      this.valatine.root.rotation.set(0, this.facingAngle, 0);
      this.resetCharacterPose(this.valatine);

      oldMike.x = hp.x + 1.45;
      oldMike.z = hp.z + 5.25;
      oldMike.y = world.groundHeightAt(oldMike.x, oldMike.z);
      oldMike.yaw = Math.atan2(vx - oldMike.x, vz - oldMike.z);
      mRig.carryPlankGroup.visible = false;
      mRig.hammerPivot.visible = !isRainingNow;
      mRig.umbrellaPivot.visible = isRainingNow;
      if (isRainingNow) {
        mRig.umbrellaCanopyPivot.scale.set(1, 1, 1);
        mRig.rightArmPivot.rotation.set(-1.02, 0, 0.16);
      } else {
        mRig.rightArmPivot.rotation.set(-0.52 + Math.sin(elapsed * 4.2) * 0.16, 0, 0.22);
      }
      mRig.leftLegPivot.rotation.set(0, 0, 0);
      mRig.rightLegPivot.rotation.set(0, 0, 0);
      oldMike.rig.root.position.set(oldMike.x, oldMike.y, oldMike.z);
      oldMike.rig.root.rotation.set(0, oldMike.yaw, 0);

      if (beat === 0) {
        showOnce(
          'Sağ ol evlat! Birkaç gün burada kal, ben de o sırada tekneye ne yapabilirim düşüneyim.',
          'Yaşlı Mile',
          12,
        );
        setCam(hp.x - 2.6, hp.y + 2.15, hp.z + 10.6, hp.x + 0.5, hp.y + 1.35, hp.z + 4.8, 5.0);
      } else {
        const pan = THREE.MathUtils.smoothstep(bt, 0, durations[1]);
        showOnce(
          'Artık burası kısa süreli evin. Bu evde uyuyarak oyunu kaydedebilir, eve manavdan yemek alarak karnını doyurabilir, evin yanındaki kuyudan su içerek ya da kafede çay kahve içerek susuzluğunu giderebilirsin.',
          undefined,
          16,
        );
        setCam(
          THREE.MathUtils.lerp(wp.x - 2.5, bp.x + 3.2, pan),
          hp.y + 5.8,
          hp.z + 17.5,
          hp.x + 0.8,
          hp.y + 2.4,
          hp.z + 0.8,
          3.4,
        );
      }
      this.syncCutsceneRainUmbrella(this.valatine, elapsed, true);
      this.animateHair(elapsed, 1.9);
      if (bt >= durations[beat]) {
        this.advanceMeadowCutsceneBeat();
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.isRecordingVideo = false;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
        this.mediaRecorder.stream.getTracks().forEach((tr) => tr.stop());
      } catch {
        // ignore
      }
    }
    this.mediaRecorder = null;
    this.recordChunks = [];
    this.recordCanvas = null;
    this.recordCtx = null;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    clearTimeout(this.contextLostTimer);
    clearTimeout(this.camDistPersistTimer);
    this.activeTouchPointers.clear();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pagehide', this.handlePageHide);

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
      canvas.removeEventListener('pointerdown', this.handlePointerDown);
      window.removeEventListener('pointermove', this.handlePointerMove);
      window.removeEventListener('pointerup', this.handlePointerUp);
      window.removeEventListener('pointercancel', this.handlePointerUp);
      canvas.removeEventListener('wheel', this.handleWheel);
      canvas.removeEventListener('contextmenu', this.handleContextMenu);

      this.skyPrologue?.dispose();
      this.skyPrologue = null;
      this.islandWorld?.dispose();
      this.islandWorld = null;
      this.openWorld?.dispose();
      this.openWorld = null;
      this.sailorMeadowWorld?.dispose();
      this.sailorMeadowWorld = null;
      this.whisperingForestWorld?.dispose();
      this.whisperingForestWorld = null;

      if (this.scene) {
        const protectedTex = new Set<THREE.Texture>(this.textures?.getSharedTextures() ?? []);
        SHARED_MODEL_TEXTURES.forEach((tex) => protectedTex.add(tex));
        disposeObjectHierarchy(this.scene, {
          protectedTextures: protectedTex,
          protectedGeometries: getSharedWorldGeometries(),
        });
      }

      this.composer?.dispose();
      this.composerRT?.dispose();
      this.envRT?.dispose();
      this.textures?.dispose();
      this.renderer.dispose();
      if (canvas.parentElement === this.container) {
        this.container.removeChild(canvas);
      }
    }

    this.audio.dispose();
  }
}

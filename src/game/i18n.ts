import type { DrinkType, RestaurantDishId, WorldZone } from './types';

export type GameLanguage =
  | 'tr'
  | 'az'
  | 'en'
  | 'de'
  | 'it'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'th'
  | 'ar';

export interface LanguageOption {
  code: GameLanguage;
  nativeName: string;
  turkishName: string;
  isRtl?: boolean;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'tr', nativeName: 'Türkçe', turkishName: 'Türkçe' },
  { code: 'az', nativeName: 'Azərbaycanca', turkishName: 'Azerice' },
  { code: 'en', nativeName: 'English', turkishName: 'İngilizce' },
  { code: 'de', nativeName: 'Deutsch', turkishName: 'Almanca' },
  { code: 'it', nativeName: 'Italiano', turkishName: 'İtalyanca' },
  { code: 'ru', nativeName: 'Русский', turkishName: 'Rusça' },
  { code: 'zh', nativeName: '中文', turkishName: 'Çince' },
  { code: 'ja', nativeName: '日本語', turkishName: 'Japonca' },
  { code: 'th', nativeName: 'ไทย', turkishName: 'Tayca' },
  { code: 'ar', nativeName: 'العربية', turkishName: 'Arapça', isRtl: true },
];

export interface ChatExchange {
  textA: string;
  textB: string;
}

export interface LocaleBundle {
  // Boot & Main Menu
  presents: string;
  chooseLanguage: string;
  bootGraphics: {
    title: string;
    subtitle: string;
    previewLabel: string;
    backToLanguage: string;
    confirmBtn: string;
    lowTitle: string;
    lowDesc: string;
    mediumTitle: string;
    mediumDesc: string;
    highTitle: string;
    highDesc: string;
    ultraTitle: string;
    ultraDesc: string;
  };
  tapToStart: string;
  landscapeHint: string;
  offlineMode: string;
  chapter1: string;
  chapterTown: string;
  chapterMeadowTitle: string;
  chapterMeadowSub: string;
  chapterForestTitle: string;
  chapterForestSub: string;

  // Zones
  zones: Record<WorldZone, string>;

  // Objectives
  objectives: {
    title: string;
    intro: string;
    island_wake: string;
    door_discovery: string;
    hilltop_arrival: string;
    island: string;
    open_world: string;
    sailor_meadow: string;
    whispering_forest: string;
  };

  // Story & Cutscenes
  story: {
    narrator: string;
    valatine: string;
    kael: string;
    prologueTitle: string;
    prologueText: string;
    valatineBoatAsk: string;
    kaelBoatReply: string;
    stormTitle: string;
    stormWarn: string;
    fallTitle: string;
    fallScream: string;
    wakeTitle: string;
    wakeAsk: string;
    resolveTitle: string;
    resolveText: string;
    aloneIslandTitle: string;
    aloneIslandText: string;
    doorShockTitle: string;
    doorShockText: string;
    thresholdTitle: string;
    thresholdText: string;
    highHillTitle: string;
    wow: string;
    townArrivalTitle: string;
    townArrivalText: string;
    townWelcomeTitle: string;
    townWelcomeText: string;
    undoTitle: string;
    undoIslandText: string;
    undoOpenText: string;
    coffeeTitle: string;
    coffeeText: string;
    lemonadeTitle: string;
    lemonadeText: string;
    teaTitle: string;
    teaText: string;
    fruitAteTitle: string;
    fruitAteText: (name: string) => string;
    needFruitShellText: (price: number, owned: number) => string;
    needSwordShellText: (price: number, owned: number) => string;
    swordBoughtText: (name: string) => string;
    swordEquippedText: (name: string) => string;
    swordUnequippedText: string;
    needShellTitle: string;
    needShellText: (price: number, owned: number) => string;
    needGoldTitle: string;
    needGoldText: (price: number, owned: number) => string;
    goldShardsEarnedText: (added: number, totalShards: number) => string;
    goldShardMergedText: (goldTotal: number, shardsLeft: number) => string;
    outfitBoughtText: (name: string) => string;
    outfitEquippedText: (name: string) => string;
    shellFoundTitle: string;
    shellFoundText: (total: number) => string;
    seatedCafeText: string;
    busySeatTitle: string;
    busySeatText: string;
    benchPermAsk: (name: string) => string;
    benchPermGranted: (name: string) => string;
    benchSitBeside: (name: string) => string;
    sailorBusy: (name: string) => string;
    inHomeBusy: (name: string) => string;
    swimLimitTitle: string;
    swimLimitText: string;
    regionLimitTitle: string;
    regionLimitText: string;
    beachGirlName: string;
    beachGirlSpotTitle: string;
    beachGirlSpotText: string;
    beachGirlFleeTitle: string;
    beachGirlFleeText: string;
    beachGirlAgainText: string;
    miyaName: string;
    miyaAttackTitle: string;
    miyaAttackText: string;
    miyaGullChaseProgress: (done: number, total: number) => string;
    miyaRescueThanks: string;
    explainingBlackText: string;
    miyaAmazedText: string;
    miyaNiceToMeet: (name: string) => string;
    tourHarborText: string;
    tourHousesText: string;
    tourMonumentText: string;
    tourConcertHeadingText: string;
    beesSpotMiyaTitle: string;
    beesSpotMiyaText: string;
    miyaCandyHugTitle: string;
    miyaCandyHugText: string;
    miyaWalkAwayThirsty: string;
    miyaCafeArriveTitle: string;
    miyaCafeArriveText: string;
    miyaLemonadeToast: (name: string) => string;
    mikeName: string;
    mikeRole: string;
    miyaSpotMikeText: string;
    mikeWalkToShoreObjective: string;
    mikeHugTitle: string;
    mikeHugText: string;
    miyaIntroduceToMike: (name: string) => string;
    mikeDealOffer: string;
    playerAcceptDeal: string;
    mikeQuestsStart: string;
    mikeQuestCompleteStep: (done: number, total: number, title: string) => string;
    mikeAllDoneTitle: string;
    mikeAllDoneText: (name: string) => string;
    mikeDeliverToCaptain: string;
    sailToMeadowLabel: string;
    sailToMeadowSub: string;
    meadowArrivalTitle: string;
    meadowArrivalText: string;
    meadowTourHarbor: string;
    meadowTourHouses: string;
    meadowTourHillHouse: string;
    meadowTourCafe: string;
    meadowTourRestaurant: string;
    meadowTourMarket: string;
    meadowTourLocksmith: string;
    meadowTourClothing: string;
    meadowTourBlacksmith: string;
    meadowWelcomeText: string;
    waiterTakeOrder: (dishName: string) => string;
    waiterServeEnjoy: string;
    airshipBlackThreeHours: string;
    airshipMikeJumpIn: string;
    airshipEngineOverheat: string;
    forestInjuredOldBee: string;
    mikeQuests: { title: string; desc: string; target: number; promptLabel: string }[];
  };

  // HUD & Prompts
  hud: {
    infoTitle: string;
    objectiveLabel: string;
    nearbyInteractLabel: string;
    nearbyChatHeader: string;
    skipScene: string;
    hideControls: string;
    showControls: string;
    mute: string;
    unmute: string;
    settings: string;
    close: string;
    collectedShells: string;
    analogLabel: string;
    rotateLeft: string;
    rotateRight: string;
    zoomIn: string;
    zoomOut: string;
    jumpTown: string;
    jump: string;
    sitOrderBtn: string;
    standUpBtn: string;
    standUpTableBtn: string;
    openFoodMenuBtn: string;
    preparingOrderBadge: string;
    eatMealBtn: string;
    sipDrinkBtn: string;
    endingTitle: string;
    endingText: string;
    exploreTown: string;
    playAgain: string;
    webglError: string;
    nameModalTitle: string;
    nameModalDesc: string;
    nameModalPlaceholder: string;
    nameModalConfirm: string;
    questBadgeLabel: (num: number, total: number) => string;
    questAllCompleteLabel: string;
    questBoardTitle: string;
    questBoardTooltip: string;
    questBoardMainLabel: string;
    questBoardEmpty: string;
    sideQuestBadge: string;
    sideQuestShardHint: (done: number, total: number) => string;
    sideQuestDoneText: (title: string, shells: number, rem: number) => string;
    sideQuests: Record<string, { title: string; desc: string }>;
    installAppTitle: string;
    installAppDesc: string;
    installBtn: string;
    minimapLockedHint: string;
    minimapUnlockedTitle: string;
    hungerLabel: string;
    thirstLabel: string;
  };

  // Character Profile Menu
  profileMenu: {
    buttonLabel: string;
    levelLabel: (level: number) => string;
    storyProgressTitle: string;
    selectPortrait: string;
    charValatine: string;
    charKael: string;
    charMiya: string;
    charMike: string;
    openSettings: string;
    activePortrait: string;
  };

  // Inventory & Vintage Camera Mode
  inventory: {
    buttonLabel: string;
    title: string;
    cameraName: string;
    cameraDesc: string;
    equipBtn: string;
    unequipBtn: string;
    equippedBadge: string;
  };
  camera: {
    takePhoto: string;
    recordVideo: string;
    stopVideo: string;
    recLabel: string;
    flipCamera: string;
    selfieBadge: string;
    worldBadge: string;
    zoomIn: string;
    zoomOut: string;
    posesBtn: string;
    saveGallery: string;
    savedGallery: string;
    discard: string;
    captureReadyTitle: string;
    photoType: string;
    videoType: string;
    closeCamera: string;
    droneMode: string;
    droneUp: string;
    droneDown: string;
    toolsMenu: string;
    poses: Record<'none' | 'wave' | 'peace' | 'heart' | 'hips' | 'shy' | 'star', string>;
  };

  // Cafe, Shop, Blacksmith & Market Menus
  menus: {
    cafeTitle: string;
    cafeDesc: string;
    coffee: string;
    coffeeSub: string;
    lemonade: string;
    lemonadeSub: string;
    tea: string;
    teaSub: string;
    shopTitle: string;
    shopDesc: string;
    blacksmithTitle: string;
    blacksmithDesc: string;
    marketTitle: string;
    marketDesc: string;
    equipped: string;
    wear: string;
    eatFruit: string;
    unequipSword: string;
    shellUnit: string;
    goldUnit: string;
    goldShardsLabel: string;
    mergeGoldShardsTitle: string;
    mergeGoldShardsDesc: string;
    mergeGoldShardsBtn: string;
    outfits: Record<string, string>;
    hats: Record<string, string>;
    bags: Record<string, string>;
    raincoats: Record<string, string>;
    socks: Record<string, string>;
    shoes: Record<string, string>;
    wardrobeTabs: {
      outfits: string;
      special: string;
      hats: string;
      bags: string;
      raincoats: string;
      socks: string;
      shoes: string;
      colors: string;
    };
    colorSectionTitle: string;
    colorSectionDesc: string;
    colorSlotLabels: {
      outfit: string;
      hat: string;
      bag: string;
      raincoat: string;
      socks: string;
      shoes: string;
    };
    customColorLabel: string;
    resetColor: string;
    resetAllColors: string;
    turnLeft: string;
    turnRight: string;
    swords: Record<string, string>;
    fruits: Record<string, string>;
    restaurantTitle: string;
    restaurantDesc: string;
    dishes: Record<RestaurantDishId, { name: string; desc: string }>;
    locksmithTitle: string;
    locksmithDesc: string;
    keyDoorLabel: string;
    keyDoorPlaceholder: string;
    keyDefaultDoor: string;
    keyLengthLabel: string;
    keyThicknessLabel: string;
    keyCutDepthLabel: string;
    keyPinsLabel: string;
    keyMaterialLabel: string;
    keyMaterials: Record<'brass' | 'steel' | 'silver' | 'gold', string>;
    craftKeyBtn: string;
    craftedKeysTitle: string;
    keyCraftedSuccess: (door: string, len: number, thick: number, cut: number, pins: number) => string;
  };

  // Prompts
  prompts: {
    beeVillagerSub: string;
    talkTo: (name: string) => string;
    baristaSub: string;
    tailorSub: string;
    cafeMenuLabel: string;
    cafeMenuSub: string;
    cafeStoryText: string;
    cafeTableSit: string;
    cafeStoolSit: string;
    cafeSeatSub: string;
    cafeTableText: string;
    cafeStoolText: string;
    shopLookLabel: string;
    shopLookSub: string;
    shopStoryText: string;
    shopRackLabel: string;
    shopRackSub: string;
    shopRackText: string;
    blacksmithLabel: string;
    blacksmithSub: string;
    marketLabel: string;
    marketSub: string;
    mailboxLabel: (name: string) => string;
    mailboxSub: string;
    mailboxTitle: (name: string) => string;
    mailboxText: (name: string) => string;
    concertBenchLabel: string;
    concertBenchSub: string;
    concertTitle: string;
    concertText: string;
    benchLabel: string;
    benchSub: string;
    benchTitle: string;
    benchText: string;
    askSitLabel: string;
    askSitSub: (name: string) => string;
    sitBesideLabel: string;
    sitBesideSub: (name: string) => string;
    shellCollectLabel: string;
    shellCollectSub: string;
    shellCollectStory: string;
    doorLabel: string;
    doorSub: string;
    restaurantEnterLabel: string;
    restaurantEnterSub: string;
    restaurantExitLabel: string;
    restaurantExitSub: string;
    restaurantSeatLabel: string;
    restaurantBarstoolLabel: string;
    restaurantSeatSub: string;
    kitchenDoorLabel: string;
    kitchenDoorSub: string;
    kitchenStaffOnly: string;
    cafeEnterLabel: string;
    cafeEnterSub: string;
    cafeExitLabel: string;
    cafeExitSub: string;
    cafeSeatLabel: string;
    cafeStoolLabel: string;
    cafeCoffeeTeaSub: string;
    cafeCoffeeTeaDesc: string;
  };

  // Settings & Controls Guide
  settings: {
    title: string;
    tabSettings: string;
    tabGraphics: string;
    tabControls: string;
    tabSaves: string;
    tabCheats: string;
    languageLabel: string;
    soundStatus: string;
    muted: string;
    on: string;
    off: string;
    volume: string;
    cameraSens: string;
    touchControls: string;
    dayNightCycle: string;
    dayNightCycleHint: string;
    minimapHud: string;
    minimapHudHint: string;
    show: string;
    hide: string;
    graphicsQuality: string;
    graphicsPreset: string;
    presetCustom: string;
    low: string;
    medium: string;
    high: string;
    ultra: string;
    lowBatteryHint: string;
    grassDetailLabel: string;
    grassDetailLow: string;
    grassDetailMedium: string;
    grassDetailHigh: string;
    grassDetailExtra: string;
    motionBlurLabel: string;
    motionBlurHint: string;
    sunRaysLabel: string;
    sunRaysHint: string;
    shadowQualityLabel: string;
    shadowOff: string;
    fogLabel: string;
    fogHint: string;
    npcDensityLabel: string;
    npcDensityHint: string;
    npcLowDesc: string;
    npcMediumDesc: string;
    npcHighDesc: string;
    terrainTexturesLabel: string;
    terrainTexturesHint: string;
    rainEffectsLabel: string;
    rainEffectsHint: string;
    fpsLimitLabel: string;
    fpsLimitHint: string;
    fps30Label: string;
    fps60Label: string;
    disableRainLabel: string;
    disableRainHint: string;
    actionsTitle: string;
    gameTabDesc: string;
    savesTitle: string;
    savesDesc: string;
    saveGame: string;
    loadGame: string;
    restart: string;
    cheatsTitle: string;
    cheatsDesc: string;
    cheatsPasswordLabel: string;
    cheatsPasswordPlaceholder: string;
    cheatsUnlock: string;
    cheatsWrongPassword: string;
    cheatsUnlocked: string;
    teleportMushroom: string;
    teleportMeadow: string;
    cheatWeatherTitle: string;
    cheatRainStart: string;
    cheatRainStop: string;
    cheatTimeTitle: string;
    cheatSunrise: string;
    cheatDay: string;
    cheatSunset: string;
    cheatNight: string;
    cheatMoonTitle: string;
    cheatMoonNone: string;
    cheatMoonHalf: string;
    cheatMoonFull: string;
    cheatResourcesTitle: string;
    cheatAddShells: string;
    cheatAddWood: string;
    cheatAddTentFabric: string;
    cheatAddGold: string;
    cheatVitalsTitle: string;
    cheatNoThirst: string;
    cheatNoHunger: string;
    cheatToolsTitle: string;
    cheatGiveAxe: string;
    cheatGiveSpear: string;
    cheatGiveSaw: string;
    saveSuccess: string;
    loadSuccess: string;
    noSaveFound: string;
    undoPos: string;
    mainMenu: string;
    resetDefaults: string;
    ok: string;
    controlsGuideTitle: string;
    mobileTitle: string;
    dragCam: string;
    analogWalk: string;
    interactShort: string;
    jumpShort: string;
    pcTitle: string;
    moveLabel: string;
    orArrows: string;
    cameraLabel: string;
    mouseDrag: string;
    spaceKey: string;
    jumpGlide: string;
    infoKey: string;
    soundKey: string;
    settingsKey: string;
    mapTitle: string;
    mapLegendPlayer: string;
    mapLegendNpc: string;
    mapLegendVendor: string;
    mapLegendLandmark: string;
    mapHilltop: string;
    mapTown: string;
    mapBeach: string;
    mapHarbor: string;
    mapCafe: string;
    mapBoutique: string;
    mapConcert: string;
    mapMonument: string;
    mapIslandHint: string;
    worldMapTitle: string;
    worldMapSubtitle: string;
    worldMapOpenTooltip: string;
    worldMapIslandsStatus: string;
    worldMapUnlockedBadge: string;
    worldMapLockedBadge: string;
    worldMapCurrentBadge: string;
    worldMapLockedTitle: string;
    worldMapLockedDesc: string;
    worldMapMushroomName: string;
    worldMapMushroomSub: string;
    worldMapMushroomDesc: string;
    worldMapMeadowName: string;
    worldMapMeadowSub: string;
    worldMapMeadowDesc: string;
    worldMapForestName: string;
    worldMapForestSub: string;
    worldMapForestDesc: string;
    worldMapLegendActive: string;
    worldMapLegendLocked: string;
    mapRepairHouse: string;
  };

  // Resident Roles & Sample Dialogues + NPC-to-NPC Chat Exchanges
  roles: {
    villager: string;
    barista: string;
    tailor: string;
    blacksmith: string;
    greengrocer: string;
  };
  npcDialogues: Record<string, string[]>;
  npcPairChats: ChatExchange[];
  vendorChats: { cafe: ChatExchange[]; shop: ChatExchange[] };
}

const TR_BUNDLE: LocaleBundle = {
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'Oyun için dil seç',
  bootGraphics: {
    title: 'Grafik seç',
    subtitle: 'Oyuna başlamadan önce cihazına uygun grafik seviyesini belirle',
    previewLabel: 'Görsel Karşılaştırma',
    backToLanguage: 'Dili Değiştir',
    confirmBtn: 'Devam Et',
    lowTitle: 'Low',
    lowDesc: 'Sadece piksel görünüm, dağlar, karakter ve en düşük çözünürlükte texture',
    mediumTitle: 'Orta',
    mediumDesc: 'Az bitki örtüsü, piksellik yerine uzak yerler bulanık',
    highTitle: 'Yüksek',
    highDesc: 'Uzak mesafe aydın, karakter aydın görünür, textureler ve çiçekler olur',
    ultraTitle: 'Ultra RTX',
    ultraDesc: 'Gün ışığı RTX seçeneği, parlak güneş huzmeleri, böcekler ve yoğun çiçekler',
  },
  tapToStart: 'Başlatmak için dokun',
  landscapeHint: 'Yatay ekran önerilir',
  offlineMode: 'Çevrimdışı mod',
  chapter1: 'Bölüm 1',
  chapterTown: 'Yaşam kasabası',
  chapterMeadowTitle: 'Denizciler Çayırı',
  chapterMeadowSub: 'Yeni İlişkiler',
  chapterForestTitle: 'Fısıldayan Orman',
  chapterForestSub: 'Bölüm 2',
  zones: {
    'Gökyüzü Teknesi': 'Gökyüzü Teknesi',
    'Ufak Ada': 'Ufak Ada',
    'Yüksek Tepe': 'Yüksek Tepe',
    'Yaşam Kasabası': 'Yaşam Kasabası',
    'Yaşam Sahili': 'Yaşam Sahili',
    'Denizciler Çayırı': 'Denizciler Çayırı',
    'Fısıldayan Orman': 'Fısıldayan Orman',
  },
  objectives: {
    title: 'Yolculuğa başlamak için oyuna gir',
    intro: 'Gökyüzündeki yolculuğa ve fırtınaya tanıklık et',
    island_wake: 'Meryem kendine geliyor...',
    door_discovery: 'Aniden beliren cam ofis kapısını incele...',
    hilltop_arrival: 'Yüksek tepeden Yaşam Sahili ve kasabayı izle...',
    island: 'Adanın doğu kıyısına doğru ilerle',
    open_world: 'Yaşam Kasabası’nı keşfet · Kafe, Butik, Liman ve Sahil seni bekliyor',
    sailor_meadow: 'Kasabadaki manava uğrayıp yaşlı adamı sor ve Denizciler Çayırı dükkanlarını keşfet',
    whispering_forest: 'Fısıldayan Orman’daki patikaları, bataklıkları ve en kuzeydeki dev ağaç gözetleme kulesini keşfet',
  },
  story: {
    narrator: 'Anlatıcı',
    valatine: 'Meryem',
    kael: 'Kael',
    prologueTitle: 'Gökyüzü Yolculuğu',
    prologueText: 'Bulutların üzerinde süzülen uçan teknede, Meryem ve Kael el ele mutlu bir şekilde yolculuk ediyordu.',
    valatineBoatAsk: 'Çok mu kaldı evimize canım?',
    kaelBoatReply: 'Hayır bir tanem, yakında evimizde olacağız.',
    stormTitle: 'Ani Rüzgar!',
    stormWarn: 'Sıkı tutun! Elini bırakmayacağım!',
    fallTitle: 'Düşüş',
    fallScream: 'Ahhhhh! Ahhhhh!',
    wakeTitle: 'Uyanış',
    wakeAsk: 'Neredeyim ben? Canım neredesin?',
    resolveTitle: 'Kararlılık',
    resolveText: 'Onu bulmalıyım!',
    aloneIslandTitle: 'Yalnız Ada',
    aloneIslandText: 'Bu ıssız adada neler oluyor? Kael’i bulmak için doğu kıyısına doğru ilerlemeliyim.',
    doorShockTitle: 'Şaşkınlık',
    doorShockText: 'Bu da ne? Bir kapı mı? Böyle bir adada mı ve nereden geldi bu?',
    thresholdTitle: 'Eşik',
    thresholdText: 'Cam kapıdan içeri adım attığın anda adanın sessizliği geride kaldı...',
    highHillTitle: 'Yüksek Tepe',
    wow: 'Vay canına...',
    townArrivalTitle: 'Yaşam Sahili & Yaşam Kasabası',
    townArrivalText: 'Aşağıda palmiyeler, Yaşam Sahili, kocaman mantar evler, konser alanı ve meydandaki büyük arı heykeli uzanıyor!',
    townWelcomeTitle: 'Yaşam Kasabası & Yaşam Sahili',
    townWelcomeText: 'Kıvrımlı ahşap merdivenlerden inerek kasabayı gez. Arı kasabalılarıyla sohbet et, Mantar Kafe’de oturup içecek sipariş ver, butikten yeni kıyafetler dene!',
    undoTitle: 'Konum Geri Alındı',
    undoIslandText: 'Ada kıyısındaki başlangıç noktasına döndün.',
    undoOpenText: 'Son güvenli noktaya geri döndün.',
    coffeeTitle: 'Taze Kahve',
    coffeeText: 'Sıcak kahveni yudumluyorsun, kokusu tüm kasabaya yayılıyor.',
    lemonadeTitle: 'Buzlu Limonata',
    lemonadeText: 'Buz gibi limonatan sıcak sahil havasında içini ferahlattı!',
    teaTitle: 'Demli Çay',
    teaText: 'İnce belli bardaktaki sıcacık çay içini ısıttı, deniz manzarasıyla harika gitti!',
    fruitAteTitle: 'Taze Meyve Keyfi',
    fruitAteText: (name) => `Manavdan aldığın taptaze ${name} meyvesini afiyetle yiyorsun!`,
    needFruitShellText: (price, owned) => `Bu özel meyveyi almak için ${price} deniz kabuğuna ihtiyacın var! (Mevcut: ${owned})`,
    needSwordShellText: (price, owned) => `Bu aleti almak için ${price} deniz kabuğuna ihtiyacın var! (Mevcut: ${owned})`,
    swordBoughtText: (name) => `${name} satın aldın ve eline aldın!`,
    swordEquippedText: (name) => `${name} eline aldın!`,
    swordUnequippedText: 'Aleti çantana kaldırdın.',
    needShellTitle: 'Deniz Kabuğu Gerekli',
    needShellText: (price, owned) => `Bu kıyafeti satın almak için sahilden ${price} deniz kabuğu toplamalısın! (Mevcut: ${owned})`,
    needGoldTitle: 'Altın Gerekli',
    needGoldText: (price, owned) => `Bu özel kıyafeti satın almak için ${price} Altına ihtiyacın var! (Mevcut: ${owned})`,
    goldShardsEarnedText: (added, totalShards) => `3 yan görev tamamlandı! +${added} Altın Parçası kazandın (Toplam: ${totalShards}/5). Demirci’de 5 parçayı 1 Altın yapabilirsin!`,
    goldShardMergedText: (goldTotal, shardsLeft) => `5 Altın Parçası birleştirildi! +1 Altın kazandın (Altın: ${goldTotal} · Kalan Parça: ${shardsLeft}).`,
    outfitBoughtText: (name) => `${name} kıyafetini satın aldın ve giydin!`,
    outfitEquippedText: (name) => `${name} kıyafetini giydin! Yaşam Kasabası’nda harika görünüyorsun.`,
    shellFoundTitle: 'Deniz Kabuğu Bulundu!',
    shellFoundText: (total) => `Sahilden 1 deniz kabuğu topladın (Toplam: ${total}). Yaşam Butiği’nde yeni kıyafet alabilirsin!`,
    seatedCafeText: 'Masaya oturdun. Kahve ya da buz gibi limonata sipariş verebilirsin.',
    busySeatTitle: 'Dolu Koltuk',
    busySeatText: 'Burada şu an bir arı kasabalısı dinleniyor!',
    benchPermAsk: (name) => `Merhaba ${name}, yanına oturabilir miyim?`,
    benchPermGranted: () => `Tabii ki Meryem, yanıma oturabilirsin!`,
    benchSitBeside: (name) => `${name}’ın yanına oturdun ve birlikte manzarayı izliyorsunuz.`,
    sailorBusy: (name) => `${name}: Denize açıldım, taze balık yakalıyorum Meryem!`,
    inHomeBusy: (name) => `${name}: Az sonra dışarı çıkıyorum, kapıda görüşürüz!`,
    swimLimitTitle: 'Yüzme Sınırı',
    swimLimitText: 'Güvenli yüzme dubalarının ötesindeki açık denize daha fazla açılamazsın.',
    regionLimitTitle: 'Bölge Sınırı',
    regionLimitText: 'Denizciler Çayırı sınırına ulaştın, buradan daha ileri gidemezsin.',
    beachGirlName: 'Gizemli Kız',
    beachGirlSpotTitle: 'Sahilde Biri Var!',
    beachGirlSpotText: 'Bir dakika… sahildeki şu turkuaz saçlı, kırmızı kurdeleli kız da kim?',
    beachGirlFleeTitle: 'Kaçıyor!',
    beachGirlFleeText: 'Beni fark edince irkilip hızla kaçmaya başladı! Neden benden kaçıyor?',
    beachGirlAgainText: 'Yine benden uzaklaşıyor! Ona yetişmek çok zor…',
    miyaName: 'Miya',
    miyaAttackTitle: 'Martılar Saldırıyor!',
    miyaAttackText: 'İmdat! Bu martılar etrafımı sardı, gitmiyorlar! Yardım et!',
    miyaGullChaseProgress: (done, total) => `Kızı kurtarmak için etrafındaki martıları kovala! (${done}/${total})`,
    miyaRescueThanks: 'Çok teşekkür ederim! Az kalsın üzerime çullanacaklardı… Ama sen kimsin ve buraya nasıl geldin?',
    explainingBlackText: 'Her şeyi anlatıyorsun...',
    miyaAmazedText: 'Oha! Buraya böyle geldin demek! Sana yardım edebilecek birini tanıyorum ama önce kasabayı tanıtayım. Bu arada benim ismim Miya, ya senin?',
    miyaNiceToMeet: (name) => `${name}, seninle tanıştığıma çok sevindim! Hadi peşimden gel, sana kasabamızı gezdireyim!`,
    tourHarborText: 'Burası Yaşam Sahili ve limanımız! Arı dostlarımız buradan teknelerle balığa açılır.',
    tourHousesText: 'Şu rengarenk mantar evler kasabalılarımızın yuvası; yan tarafta da terzi butiğimiz var!',
    tourMonumentText: 'Ve burası kasabamızın kalbi: Büyük Arı Meydanı! Şimdi en sevdiğim yere, konser alanına gidelim!',
    tourConcertHeadingText: 'İşte konser alanımız! Akşamları burada harika şarkılar söylenir…',
    beesSpotMiyaTitle: 'Arı Kasabalıları',
    beesSpotMiyaText: 'Miya! Arkadaşlar, Miya geldi!',
    miyaCandyHugTitle: 'Sıcak Karşılama',
    miyaCandyHugText: 'Miya arı dostlarına sımsıkı sarılıp onları öpüyor ve hepsine renkli şekerler dağıtıyor!',
    miyaWalkAwayThirsty: 'Çok tatlılar değil mi… Bu arada, susadın mı? Unutma; yemek yediğinde açlık barın dolar ve hızlı koşup zıplayabilirsin, bir şey içtiğinde ise susuzluk barın dolar ve etrafını bulanık görmezsin! Hadi kafeye gidip limonata içelim!',
    miyaCafeArriveTitle: 'Mantar Kafe',
    miyaCafeArriveText: 'Mantar Kafe’ye geldik! Buz gibi limonata içmek için etkileşime geç ya da Kafe Menüsünden Limonata seç!',
    miyaLemonadeToast: (name) => `Ohhh, buz gibi limonata tam ihtiyacımız olan şeydi ${name}! Artık kasabayı da dostlarımızı da tanıyorsun.`,
    mikeName: 'Kaptan Mike',
    mikeRole: 'Koca Gemi Kaptanı',
    miyaSpotMikeText: 'A, bak! Kaptan Mike geldi! Kocaman gemisi sahile yanaşıyor, hadi limana gidelim!',
    mikeWalkToShoreObjective: 'Miya ile birlikte Yaşam İskelesi ve sahile yürü — Kaptan Mike’ın gemisi yanaşıyor!',
    mikeHugTitle: 'Limanda Karşılaşma',
    mikeHugText: 'Kaptan Mike gemiden inip Miya ile hasretle kucaklaşıyor!',
    miyaIntroduceToMike: (name) =>
      `Kaptan Mike, bu yeni arkadaşım ${name}! Fırtınada gökyüzünden düşmüş ve diğer adalara gitmek için yardım arıyor.`,
    mikeDealOffer:
      'Buraya bir şekilde geldin, onu anladım. Seni diğer adalara götürebilirim ama önce bana birkaç işimde yardım etmelisin!',
    playerAcceptDeal: 'Kabul ediyorum Kaptan Mike! Ne iş varsa yaparım, hemen başlayalım!',
    mikeQuestsStart:
      'Harika ruh! Denize açılmadan önce yalnızca 3 küçük işimiz var. İlkiyle başlayalım!',
    mikeQuestCompleteStep: (done, total, title) =>
      `Görev ${done}/${total} tamamlandı: ${title}! Sıradaki işe geçiyoruz!`,
    mikeAllDoneTitle: 'Büyük Gemi Yola Hazır!',
    mikeAllDoneText: (name) =>
      `Helal olsun ${name}! 3 görevi de tamamladın! Şimdi gemiye binelim, seni Denizciler Çayırı adasına götürüyorum!`,
    mikeDeliverToCaptain: 'Kahve hazır! Şimdi limandaki Kaptan Mike’a götür.',
    sailToMeadowLabel: 'Gemiye Bin · Denizciler Çayırı',
    sailToMeadowSub: 'Kaptan Mike ile yeni adaya yelken aç',
    meadowArrivalTitle: 'Denizciler Çayırı',
    meadowArrivalText:
      'Bol şans yeni kız! Buralardan ötesine gidemiyorum ama bu kasabada yaşlı bir adam var; ara sıra kasabaya inip manavdan falan bir şeyler alır. Onu bulursan sana yardım edebilir belki. İsmini ben bilmesem de eminim kasabanın manavı biliyordur, ona sor. Bol şans!',
    meadowTourHarbor:
      'İşte Denizciler Çayırı’nın upuzun iskelesi ve gemilerin demirlediği hareketli limanı!',
    meadowTourHouses:
      'Aşağıda beş mahalleye yayılan sıcak köy evleri ve taş sokaklar uzanıyor.',
    meadowTourHillHouse:
      'Kuzeydeki kıvrımlı dağ yolunun sonunda, tepedeki tamir edilen orman evi görünüyor!',
    meadowTourCafe:
      'Liman Kafe: Sıcak kahve, buzlu limonata ve çay alıp sahil masalarında oturarak burayı kullanabilirsin!',
    meadowTourRestaurant:
      'Denizci Restoranı: Fırından taze lezzetler ve deniz mahsulleri için uğrayıp burayı kullanabilirsin!',
    meadowTourMarket:
      'Manav & Erzak Marketi: Taze meyveler alabilir ve Kaptan Mike’ın bahsettiği yaşlı adamı manava sorabilirsin — burayı da kullanabilirsin!',
    meadowTourLocksmith:
      'Usta Çilingir: Anahtar ve kilit işlerin için ustaya uğrayıp atölyeyi kullanabilirsin!',
    meadowTourClothing:
      'Çayır Kıyafet Dükkanı: Deniz kabuklarıyla kıyafetler, şapkalar, çantalar ve ayakkabılar deneyip kullanabilirsin!',
    meadowTourBlacksmith:
      'Demirci Ocağı: Balta, mızrak ve mişar satın alıp eline alabilirsin!',
    meadowWelcomeText:
      'Mini harita açıldı! Haritadan yolunu kolayca bulabilir, kasabadaki manavı ve tüm dükkanları dilediğin gibi kullanabilirsin!',
    waiterTakeOrder: (dishName) =>
      `${dishName} siparişinizi hemen mutfağa iletiyorum efendim, birazdan hazır olacak!`,
    waiterServeEnjoy: 'Afiyet olsun efendim.',
    airshipBlackThreeHours: '3 saat sonra...',
    airshipMikeJumpIn: 'Hadi ne bekliyorsun? Atla!',
    airshipEngineOverheat: 'Olamaz! Motor aşırı ısındı, sıkı tutun evlat!',
    forestInjuredOldBee:
      'Burası Fısıldayan Orman... Çok tehlikeli bir yerdir. En kötü yerde yaralandım. İlerde ağaç evde yaşayan Otto isimli bir insan var; onu bul, o bize yardımcı olabilir. He, bu arada şu feneri al, etrafını aydınlatır. Tettira ve kabile insanlarına dikkat et, onlar pek dost canlısı değiller...',
    mikeQuests: [
      {
        title: 'Geminin Halatını Bağla',
        desc: 'Yaşam İskelesi’ndeki 2 halat babasına gidip büyük geminin halatlarını sıkıca bağla.',
        target: 2,
        promptLabel: 'Geminin Halatını Bağla',
      },
      {
        title: 'Mike’a Kahve Al ve Getir',
        desc: 'Mantar Kafe tezgahından sıcak kahve al ve limandaki Kaptan Mike’a getir.',
        target: 2,
        promptLabel: 'Mike’a Kahve Al / Teslim Et',
      },
      {
        title: 'Mike’ın Yanındaki Martıyı Kov',
        desc: 'Limanda Kaptan Mike’ın hemen yanında duran yaramaz martıyı kovala!',
        target: 1,
        promptLabel: 'Martıyı Kov',
      },
    ],
  },
  hud: {
    infoTitle: 'Oyun Bilgileri',
    objectiveLabel: 'Hedef',
    nearbyInteractLabel: 'Yakındaki Etkileşim (E)',
    nearbyChatHeader: 'Yakındaki Sohbet',
    skipScene: 'Animasyonu Atla',
    hideControls: 'Kontrolleri Gizle',
    showControls: 'Kontrolleri Göster',
    mute: 'Sesi Kapat',
    unmute: 'Sesi Aç',
    settings: 'Ayarlar',
    close: 'Kapat',
    collectedShells: 'Toplanan Deniz Kabukları',
    analogLabel: 'Hareket Analog Kolu',
    rotateLeft: 'Kamerayı Sola Döndür',
    rotateRight: 'Kamerayı Sağa Döndür',
    zoomIn: 'Kamerayı Yaklaştır',
    zoomOut: 'Kamerayı Uzaklaştır',
    jumpTown: 'Doğrudan Yaşam Kasabasına Geç',
    jump: 'Zıpla',
    sitOrderBtn: 'Sipariş Ver',
    standUpBtn: 'Kalk',
    standUpTableBtn: 'Masadan Kalk',
    openFoodMenuBtn: 'Menüye Bak',
    preparingOrderBadge: 'Siparişin mutfakta hazırlanıyor...',
    eatMealBtn: 'Yemeği Ye',
    sipDrinkBtn: 'İç',
    endingTitle: 'Gökyüzünde Buluşma',
    endingText: 'Meryem’in yeni dostlarıyla birlikte Kael’in uçan teknesi ufuktan dönüyor.',
    exploreTown: 'Kasabada Gez',
    playAgain: 'Tekrar Oyna',
    webglError: '3D sahne başlatılamadı',
    nameModalTitle: 'Adın Ne?',
    nameModalDesc: 'Miya adını soruyor. Karakterine bir isim ver:',
    nameModalPlaceholder: 'Adını yaz...',
    nameModalConfirm: 'Onayla',
    questBadgeLabel: (num, total) => `Kaptan Mike Görevi ${num}/${total}`,
    questAllCompleteLabel: 'Kaptan Mike · Tüm Görevler Tamamlandı!',
    questBoardTitle: 'Görev Panosu',
    questBoardTooltip: 'Görev Panosu (G)',
    questBoardMainLabel: 'Ana Hikaye',
    questBoardEmpty: 'Şu anda aktif bir görev yok.',
    sideQuestBadge: 'Yan Görev',
    sideQuestShardHint: (done, total) => `${done}/${total} Altın Parçası`,
    sideQuestDoneText: (title, shells, rem) => `Yan Görev Tamamlandı: ${title}! +${shells} Deniz Kabuğu · Altın Parçası: ${rem}/3`,
    sideQuests: {
      ow_shells: { title: 'Kıyı Kabukları', desc: 'Sahilden veya kasabadan 3 deniz kabuğu topla.' },
      ow_npcs: { title: 'Kasaba Selamı', desc: 'Arı Kasabası’ndaki 3 sakinle konuş.' },
      ow_cafe: { title: 'Mantar Kafe Molası', desc: 'Mantar Kafe’den 1 içecek al.' },
      sm_apples: { title: 'Elma Hasadı', desc: 'Çayırda ağaçlardan veya manavdan 3 elma topla.' },
      sm_residents: { title: 'Çayır Sohbeti', desc: 'Denizciler Çayırı’ndaki 3 sakinle sohbet et.' },
      sm_shells: { title: 'Çayır Sahili', desc: 'Çayır kıyısından 3 deniz kabuğu topla.' },
      sm_wood_crate: { title: 'Odun veya Sandık', desc: '1 ağaç kes veya sopayla 1 sandık kır.' },
      wf_shells: { title: 'Mantar Kabukları', desc: 'Parlak mantarların yanından 3 kabuk kümesi topla.' },
      wf_tettira: { title: 'Tettira Avı', desc: 'Ormandaki 2 Tettira veya yuvasını yen.' },
      wf_wood: { title: 'Orman Odunu', desc: 'Fısıldayan Orman’da balta veya mişarla 1 ağaç kes.' },
    },
    installAppTitle: 'Oyunu Telefona Yükle (PWA)',
    installAppDesc: 'Tarayıcıdan ana ekrana uygulama olarak kurarak tam ekran oyna.',
    installBtn: 'Oyunu Yükle',
    minimapLockedHint: 'Denizciler Çayırı’na ulaşana kadar kilitli',
    minimapUnlockedTitle: 'Mini Harita Açıldı!',
    hungerLabel: 'Açlık',
    thirstLabel: 'Susuzluk',
  },
  profileMenu: {
    buttonLabel: 'Karakter Menüsü',
    levelLabel: (level) => `Seviye ${level}`,
    storyProgressTitle: 'Hikaye İlerlemesi',
    selectPortrait: 'Karakter Yüzü Seç',
    charValatine: 'Meryem',
    charKael: 'Huri',
    charMiya: 'Miya',
    charMike: 'Kaptan Mike',
    openSettings: 'Ayarlar',
    activePortrait: 'Seçili',
  },
  inventory: {
    buttonLabel: 'Envanter',
    title: 'Envanter',
    cameraName: 'Fotoğraf Kamerası',
    cameraDesc: 'Antika ahşap ve pirinç körüklü fotoğraf makinesi. Fotoğraf ve video çek!',
    equipBtn: 'Eline Al',
    unequipBtn: 'Çantaya Koy',
    equippedBadge: 'Elde',
  },
  camera: {
    takePhoto: 'Fotoğraf Çek',
    recordVideo: 'Video Çek',
    stopVideo: 'Kaydı Durdur',
    recLabel: 'KAYIT',
    flipCamera: 'Kamerayı Çevir',
    selfieBadge: 'Selfie',
    worldBadge: 'Dünya',
    zoomIn: 'Yaklaştır',
    zoomOut: 'Uzaklaştır',
    posesBtn: 'Pozlar',
    saveGallery: 'Galeriye Kaydet',
    savedGallery: 'Galeriye Kaydedildi!',
    discard: 'Vazgeç',
    captureReadyTitle: 'Çekim Hazır',
    photoType: 'Fotoğraf',
    videoType: 'Video',
    closeCamera: 'Kamerayı Kapat',
    droneMode: 'Drone Kamerası',
    droneUp: 'Drone Yükselt',
    droneDown: 'Drone Alçalt',
    toolsMenu: 'Kamera Menüsü',
    poses: {
      none: 'Normal',
      wave: 'El Salla',
      peace: 'Zafer',
      heart: 'Kalp',
      hips: 'Belde El',
      shy: 'Utangaç',
      star: 'Yıldız',
    },
  },
  menus: {
    cafeTitle: 'Sahil Kafe',
    cafeDesc: 'Taze kahve, buzlu limonata veya demli çay sipariş edip hemen içebilirsin.',
    coffee: 'Kahve',
    coffeeSub: 'Sıcak & Taze',
    lemonade: 'Limonata',
    lemonadeSub: 'Buzlu & Ferah',
    tea: 'Çay',
    teaSub: 'Demli & Sıcak',
    shopTitle: 'Kıyafet Butiği',
    shopDesc: 'Ayna karşısında şapka, çanta, yağmurluk, çorap, elbise ve ayakkabılarını dene, renklerini dilediğin gibi değiştir!',
    blacksmithTitle: 'Demirci Ocağı',
    blacksmithDesc: 'Demirci Kaya’nın özenle dövdüğü balta, mızrak ve mişarlardan birini satın al!',
    marketTitle: 'Manav & Meyve Tezgahı',
    marketDesc: 'Yaylalardan gelen taptaze meyvelerden dilediğini alıp hemen tadına bak!',
    equipped: 'Giyildi / Takılı',
    wear: 'Giy / Kuşan',
    eatFruit: 'Al & Ye',
    unequipSword: 'Kılıcı Kaldır',
    shellUnit: 'Deniz Kabuğu',
    goldUnit: 'Altın',
    goldShardsLabel: 'Altın Parçası',
    mergeGoldShardsTitle: 'Altın Parçalarını Birleştir',
    mergeGoldShardsDesc: '5 Altın Parçasını birleştirerek 1 Altın elde et.',
    mergeGoldShardsBtn: 'Yap',
    outfits: {
      classic: 'Klasik Tunik Takım',
      princess: 'Fırfırlı Prenses Elbisesi',
      hoodie_skirt: 'Yıldızlı Hoodie & Pileli Etek',
      academy: 'Kolej Gömlek & Ekose Etek',
      gothic: 'Gotik Korsajlı Elbise',
      beach: 'Sahil Bağlamalı Takım',
      sweater_plaid: 'Örgü Kazak & Ekose Etek',
      special_thatskyturki: 'ThatSkyTurki Special',
      special_crimson_mechanic: 'Kızıl Mekanik Special',
      coral: 'Mercan Yazlık',
      emerald: 'Zümrüt Sahil',
      honey: 'Bal Çiçeği',
      lavender: 'Lavanta Kasaba',
    },
    hats: {
      none: 'Şapka Yok',
      pink_floral_sunhat: 'Pembe Çiçekli Şapka',
      cream_plaid_beret: 'Krema Ekose Bere',
      kitty_beanie: 'Kedi Kulaklı Bere',
      star_witch_hat: 'Yıldızlı Cadı Şapkası',
      sunflower_straw_hat: 'Ayçiçekli Hasır Şapka',
      bear_plush_hat: 'Ayıcıklı Peluş Şapka',
    },
    bags: {
      none: 'Çanta Yok',
      pink_bunny_bag: 'Pembe Tavşanlı Çanta',
      cream_kitty_bag: 'Krema Kedili Çanta',
      lavender_star_bag: 'Lavanta Yıldızlı Çanta',
      bear_plaid_bag: 'Ayıcıklı Ekose Çanta',
      gothic_cross_bag: 'Siyah Gotik Çanta',
    },
    raincoats: {
      none: 'Yağmurluk Yok',
      bunny_pink: 'Pembe Tavşan Yağmurluk',
      kitty_white: 'Beyaz Kedi Yağmurluk',
      star_lavender: 'Lavanta Yıldız Yağmurluk',
      gothic_bear: 'Siyah Ayıcık Yağmurluk',
      bee_yellow: 'Arılı Bal Yağmurluk',
      frog_mint: 'Kurbağa Yağmurluk',
    },
    socks: {
      none: 'Çorapsız / Normal',
      white_pink_bow: 'Pembe Fiyonklu Çorap',
      pink_kitty_stripe: 'Pembe Çizgili Kedi Çorap',
      black_garter_heart: 'Siyah Kalp Jartiyerli Çorap',
      cream_blue_pom: 'Mavi Fiyonk Ponponlu Çorap',
      lavender_lace_up: 'Lavanta Bağcıklı Çorap',
      bear_paw_cream: 'Ayıcıklı Pati Çorap',
    },
    shoes: {
      classic: 'Yalınayak',
      pink_mary_jane: 'Pembe Kalpli Platform',
      white_star_boots: 'Beyaz Yıldızlı Bot',
      black_gothic_boots: 'Siyah Gotik Çizme',
      lavender_flower_platform: 'Lavanta Çiçekli Platform',
      bear_paw_sneakers: 'Ayıcıklı Peluş Spor',
      sky_winged_platform: 'Mavi Kanatlı Platform',
    },
    wardrobeTabs: {
      outfits: 'Elbiseler',
      special: 'Special',
      hats: 'Şapkalar',
      bags: 'Çantalar',
      raincoats: 'Yağmurluklar',
      socks: 'Çoraplar',
      shoes: 'Ayakkabılar',
      colors: 'Renk Değiştir',
    },
    colorSectionTitle: 'Renk Özelleştirme',
    colorSectionDesc: 'Giydiğin tüm parçaların renklerini tek tek dilediğin tona boya.',
    colorSlotLabels: {
      outfit: 'Elbise / Kıyafet',
      hat: 'Şapka',
      bag: 'Çanta',
      raincoat: 'Yağmurluk',
      socks: 'Çorap',
      shoes: 'Ayakkabı',
    },
    customColorLabel: 'Özel Renk',
    resetColor: 'Varsayılana Dön',
    resetAllColors: 'Tüm Renkleri Sıfırla',
    turnLeft: 'Sola Çevir',
    turnRight: 'Sağa Çevir',
    swords: {
      wood_axe: 'Oduncu Baltası',
      hunting_spear: 'Avcı Mızrağı',
      hand_saw: 'Marangoz Mişarı',
      baseball_bat: 'Dikenli Beyzbol Sopası',
      pipe_wrench: 'Kırmızı Siyah Gaz Açarı',
    },
    fruits: {
      apple: 'Kırmızı Elma',
      orange: 'Akdeniz Portakalı',
      pear: 'Bal Armudu',
      plum: 'Yayla Eriği',
    },
    restaurantTitle: 'Denizci Restoranı Menüsü',
    restaurantDesc: 'Masadaki defterden dilediğin yemeği seç; ardından çanı çalarak garsonu çağır!',
    dishes: {
      stew: { name: 'Et Güveç', desc: 'Yavaş pişmiş sebzeli güveç' },
      bread: { name: 'Köy Ekmeği', desc: 'Taş fırından sıcacık ekmek' },
      meat_pie: { name: 'Etli Turta', desc: 'Çıtır kafes hamurlu et turtası' },
      soup: { name: 'Kremalı Çorba', desc: 'Sebzeli sıcak şef çorbası' },
      frothy_ale: { name: 'Köpüklü İçecek', desc: 'Soğuk köpüklü malt içeceği' },
      steak: { name: 'Izgara Biftek', desc: 'Biberiyeli ve fırın patatesli' },
      salad: { name: 'Bahçe Salatası', desc: 'Taze marul, domates ve soğan' },
      berry_cake: { name: 'Orman Meyveli Pasta', desc: 'Çilek ve yaban mersinli' },
      roast_chicken: { name: 'Kızarmış Tavuk', desc: 'Limon ve baharatlı bütün piliç' },
      pancakes: { name: 'Ballı Krep', desc: 'Tereyağı ve meyveli akçaağaç krep' },
    },
    locksmithTitle: 'Çilingir Anahtar Atölyesi',
    locksmithDesc: 'Evinin kilidi için anahtar ölçülerini belirle ve ustaya hemen yeni bir ev anahtarı döktür!',
    keyDoorLabel: 'Ev / Kapı Adı',
    keyDoorPlaceholder: 'Örn: Evim · Ön Kapı',
    keyDefaultDoor: 'Evim · Ana Kapı',
    keyLengthLabel: 'Anahtar Uzunluğu (mm)',
    keyThicknessLabel: 'Dil Kalınlığı (mm)',
    keyCutDepthLabel: 'Diş / Oyuk Derinliği (mm)',
    keyPinsLabel: 'Diş / Pim Sayısı',
    keyMaterialLabel: 'Maden Seçimi',
    keyMaterials: {
      brass: 'Sarı Pirinç',
      steel: 'Temper Çelik',
      silver: 'Gümüş Alaşım',
      gold: 'Altın Kaplama',
    },
    craftKeyBtn: 'Anahtarı Hazırla',
    craftedKeysTitle: 'Hazırlanan Ev Anahtarların',
    keyCraftedSuccess: (door, len, thick, cut, pins) =>
      `${door} için ${len} mm uzunluk, ${thick} mm kalınlık, ${cut} mm oyuk derinliğinde ${pins} pimli anahtar hazırlandı!`,
  },
  prompts: {
    beeVillagerSub: 'Arı Kasabalısı',
    talkTo: (name) => `${name} ile Konuş`,
    baristaSub: 'Barista · Sohbet Et & Sipariş Ver',
    tailorSub: 'Terzi · Sohbet Et & Kıyafet Al',
    cafeMenuLabel: 'Kafe Menüsü',
    cafeMenuSub: 'Kahve, Limonata veya Çay sipariş et',
    cafeStoryText: 'Tezgahtan taze kahve, buzlu limonata ya da demli çay sipariş verebilirsin!',
    cafeTableSit: 'Kafe Masasına Otur',
    cafeStoolSit: 'Kafe Taburesine Otur',
    cafeSeatSub: 'İçecek siparişi verebilirsin',
    cafeTableText: 'Otururken kahve, limonata veya çay sipariş verebilirsin.',
    cafeStoolText: 'İçerdeki sıcak kafe masasına oturdun.',
    shopLookLabel: 'Kıyafet Dükkanına Bak',
    shopLookSub: 'Yeni kıyafetler al ve dene',
    shopStoryText: 'Dükkanın içindeki renkli kıyafetleri seçip hemen giyebilirsin!',
    shopRackLabel: 'Kıyafet Askısını İncele',
    shopRackSub: 'Kıyafet satın al',
    shopRackText: 'Sahil kasabasının renkli kıyafetlerini incele!',
    blacksmithLabel: 'Demirci Ocağı',
    blacksmithSub: 'Balta, mızrak & mişar al',
    marketLabel: 'Manav & Meyve Tezgahı',
    marketSub: 'Taze meyve satın al & ye',
    mailboxLabel: (name) => `Posta Kutusu: ${name}`,
    mailboxSub: 'İsimliği oku',
    mailboxTitle: (name) => `${name}’ın Mantar Evi`,
    mailboxText: (name) => `Posta kutusunun üzerindeki ahşap çıkıntıda özenle kazınmış "${name}" ismi yazıyor.`,
    concertBenchLabel: 'Konser Bankına Otur',
    concertBenchSub: 'Sahneyi izle',
    concertTitle: 'Konser Alanı',
    concertText: 'Sahnenin önündeki ahşap banka oturup kasaba konserini izlemeye başladın.',
    benchLabel: 'Banka Otur',
    benchSub: 'Dinlen ve etrafı izle',
    benchTitle: 'Ahşap Bank',
    benchText: 'Deniz esintisi eşliğinde biraz soluklandın.',
    askSitLabel: 'İzin İste (Yanına Otur)',
    askSitSub: (name) => `${name} oturuyor · İzin iste`,
    sitBesideLabel: 'Yanına Otur',
    sitBesideSub: (name) => `${name} izin verdi · Yanına otur`,
    shellCollectLabel: 'Deniz Kabuğu Topla',
    shellCollectSub: 'Butikte kıyafet almak için kullanılır',
    shellCollectStory: 'Parlak bir deniz kabuğu buldun! Yaşam Butiği’nde 1 deniz kabuğu ile yeni bir kıyafet alabilirsin.',
    doorLabel: 'Kapıyı Aç',
    doorSub: 'Yaşam Sahili’ne geç',
    restaurantEnterLabel: 'Restorana Gir',
    restaurantEnterSub: 'Denizci Restoranı · Sıcak İç Mekan',
    restaurantExitLabel: 'Dışarı Çık',
    restaurantExitSub: 'Denizciler Çayırı’na dön',
    restaurantSeatLabel: 'Masaya Otur',
    restaurantBarstoolLabel: 'Bar Taburesine Otur',
    restaurantSeatSub: 'Sıcak yemek ve içeceklerin tadını çıkar',
    kitchenDoorLabel: 'Mutfak Kapısı',
    kitchenDoorSub: 'Sadece personel girebilir',
    kitchenStaffOnly: 'Sadece garsonlar ve şefler mutfağa girebilir.',
    cafeEnterLabel: 'Kafeye Gir',
    cafeEnterSub: 'Liman Kafe · Sıcak Kahve & Çay',
    cafeExitLabel: 'Kafeden Çık',
    cafeExitSub: 'Denizciler Çayırı’na dön',
    cafeSeatLabel: 'Kafe Masasına Otur',
    cafeStoolLabel: 'Tezgah Taburesine Otur',
    cafeCoffeeTeaSub: 'Taze kahve veya demli çay sipariş et',
    cafeCoffeeTeaDesc: 'Liman Kafe’den taze çekilmiş sıcak kahve veya demli çay sipariş et.',
  },
  settings: {
    title: 'Ayarlar',
    tabSettings: 'AYARLAR',
    tabGraphics: 'GRAFİKLER',
    tabControls: 'KONTROLLER',
    tabSaves: 'OYUN KAYITLARI',
    tabCheats: 'OYUN HİLELERİ',
    languageLabel: 'Oyun Dili',
    soundStatus: 'Ses Durumu',
    muted: 'Sessiz',
    on: 'Açık',
    off: 'Kapalı',
    volume: 'Ses Seviyesi',
    cameraSens: 'Kamera Hassasiyeti',
    touchControls: 'Sanal Tuşlar',
    dayNightCycle: 'Gece / Gündüz Döngüsü',
    dayNightCycleHint: 'Kapalıyken gökyüzü sürekli güneşli öğle saatinde kalır.',
    minimapHud: 'Harita HUD (Sol Üst)',
    minimapHudHint: 'Oyun ekranındaki yuvarlak mini haritayı açıp kapatır.',
    show: 'Göster',
    hide: 'Gizli',
    graphicsQuality: 'Grafik Kalitesi',
    graphicsPreset: 'Grafik Ön Ayarı',
    presetCustom: 'Custom',
    low: 'Düşük',
    medium: 'Orta',
    high: 'Yüksek',
    ultra: 'Ultra RTX',
    lowBatteryHint: 'Ön ayar seç veya aşağıdaki ayarları değiştirerek Custom profil oluştur.',
    grassDetailLabel: 'Grafik Ayarları',
    grassDetailLow: 'Low — Piksel görünüm, dağlar, karakter ve en düşük çözünürlükte texture',
    grassDetailMedium: 'Orta — Az bitki örtüsü, piksellik yerine uzak yerler bulanık',
    grassDetailHigh: 'Yüksek — Uzak mesafe aydın, karakter aydın görünür, textureler ve çiçekler olur',
    grassDetailExtra: 'Ultra RTX — Gün ışığı RTX seçeneği, parlak güneş, böcekler ve yoğun çiçekler',
    motionBlurLabel: 'Motion Blur',
    motionBlurHint: 'Kamera dönüşü ve koşuda akıcı hareket bulanıklığı uygular.',
    sunRaysLabel: 'Güneş Işığı (RTX)',
    sunRaysHint: 'Gökyüzünde parlak güneş, hacimsel ışık huzmeleri ve sıcak RTX parıltısı sağlar.',
    shadowQualityLabel: 'Gölge Kalitesi',
    shadowOff: 'Kapalı',
    fogLabel: 'Sis',
    fogHint: 'Uzak adalar ve ufukta atmosferik derinlik sisi.',
    npcDensityLabel: 'NPC Yoğunluğu',
    npcDensityHint: 'Kasabadaki Arı İnsan ve martı sayısını belirler.',
    npcLowDesc: 'Düşük (7 Arı · 4 Martı)',
    npcMediumDesc: 'Orta (10 Arı · 10 Martı)',
    npcHighDesc: 'Yüksek (20 Arı · 14 Martı)',
    terrainTexturesLabel: 'Toprak, Kum, Kaya Dokusu',
    terrainTexturesHint: 'Zemin, kumsal ve kayalık yüzey dokularını açıp kapatır.',
    rainEffectsLabel: 'Yağmur Damlaları & Su Birikintileri',
    rainEffectsHint: 'Yağmurda su birikintilerinin ve yere/suya vuran damla halkalarının oluşmasını açıp kapatır.',
    fpsLimitLabel: 'FPS Limiti',
    fpsLimitHint: 'Oyun kare hızını 30 FPS (pil tasarrufu) veya 60 FPS (akıcı) olarak ayarlar.',
    fps30Label: '30 FPS',
    fps60Label: '60 FPS',
    disableRainLabel: 'Yağmuru Kapat',
    disableRainHint: 'Aktif edildiğinde tüm bölgelerde yağmur yağışını tamamen durdurur.',
    actionsTitle: 'Oyun Kayıtları & İşlemler',
    gameTabDesc: 'İlerlemeni kaydet, kayıtlı oyunu yükle veya macerayı baştan başlat.',
    savesTitle: 'Oyun Kayıtları',
    savesDesc: 'Kayıt alabilir, önceki kaydını yükleyebilir veya oyunu baştan başlatabilirsin.',
    saveGame: 'Kayıt Al',
    loadGame: 'Kaydı Yükle',
    restart: 'Oyunu Baştan Başlat',
    cheatsTitle: 'Oyun Hileleri',
    cheatsDesc: 'Işınlanma, hava durumu, saat ve ay ayarlarını açmak için hile şifresini gir.',
    cheatsPasswordLabel: 'Şifre',
    cheatsPasswordPlaceholder: 'Şifreyi yaz...',
    cheatsUnlock: 'Kilidi Aç',
    cheatsWrongPassword: 'Hatalı şifre! Hileleri açmak için doğru şifreyi yazmalısın.',
    cheatsUnlocked: 'Hileler Açıldı · Tüm Kontroller Hazır',
    teleportMushroom: 'Mantar Evler Adasına Işınlan',
    teleportMeadow: 'Denizciler Çayırına Işınlan',
    cheatWeatherTitle: 'Hava Durumu (Yağmur)',
    cheatRainStart: 'Yağmuru Başlat',
    cheatRainStop: 'Yağmuru Durdur',
    cheatTimeTitle: 'Günün Saati',
    cheatSunrise: 'Güneş Doğsun',
    cheatDay: 'Gündüz Yap',
    cheatSunset: 'Güneş Batsın',
    cheatNight: 'Gece Yap',
    cheatMoonTitle: 'Gece Ay Durumu',
    cheatMoonNone: 'Ay Olmasın',
    cheatMoonHalf: 'Yarım Ay',
    cheatMoonFull: 'Dolunay',
    cheatResourcesTitle: 'Kaynak Ekle (+1200)',
    cheatAddShells: '+1200 Deniz Kabuğu',
    cheatAddWood: '+1200 Tahta',
    cheatAddTentFabric: '+1200 Çadır Parçası',
    cheatAddGold: '+1200 Altın',
    cheatVitalsTitle: 'Hayati Durumlar',
    cheatNoThirst: 'Susuzluk Yok',
    cheatNoHunger: 'Açlık Yok',
    cheatToolsTitle: 'Alet Ver',
    cheatGiveAxe: 'Balta Ver',
    cheatGiveSpear: 'Mızrak Ver',
    cheatGiveSaw: 'Mişar Ver',
    saveSuccess: 'Oyun başarıyla kaydedildi!',
    loadSuccess: 'Kayıtlı oyun geri yüklendi!',
    noSaveFound: 'Henüz kayıtlı bir oyun bulunamadı.',
    undoPos: 'Konumu Geri Al',
    mainMenu: 'Ana Menü',
    resetDefaults: 'Ayarları Sıfırla',
    ok: 'Devam Et',
    controlsGuideTitle: 'Kontroller Rehberi (Mobil & PC)',
    mobileTitle: 'Mobil Kontroller',
    dragCam: 'Ekranda Sürükle · Kamera',
    analogWalk: 'Analog · Yürü',
    interactShort: 'Etkileşim',
    jumpShort: 'Zıpla',
    pcTitle: 'PC (Klavye & Fare)',
    moveLabel: 'Hareket',
    orArrows: 'veya Yön Tuşları',
    cameraLabel: 'Kamera',
    mouseDrag: 'Fare Sürükle',
    spaceKey: 'Boşluk',
    jumpGlide: 'Zıpla / Süzül',
    infoKey: 'Bilgi',
    soundKey: 'Ses',
    settingsKey: 'Ayarlar',
    mapTitle: 'Yaşam Kasabası & Sahil Haritası',
    mapLegendPlayer: 'Meryem',
    mapLegendNpc: 'Arı Kasabalısı',
    mapLegendVendor: 'Esnaf (Kafe / Butik)',
    mapLegendLandmark: 'Önemli Nokta',
    mapHilltop: 'Yüksek Tepe',
    mapTown: 'Yaşam Kasabası',
    mapBeach: 'Yaşam Sahili',
    mapHarbor: 'Ufak Liman',
    mapCafe: 'Mantar Kafe',
    mapBoutique: 'Yaşam Butiği',
    mapConcert: 'Konser Alanı',
    mapMonument: 'Büyük Arı Heykeli',
    mapIslandHint: 'Ufak Ada kıyısındasın — doğudaki gizemli kapıya ilerle.',
    worldMapTitle: 'Dünya Haritası',
    worldMapSubtitle: '7 Ada Takımadası',
    worldMapOpenTooltip: 'Dünya Haritasını Aç',
    worldMapIslandsStatus: '7 Ada · 2 Ada Keşfedildi',
    worldMapUnlockedBadge: 'Açık Bölge',
    worldMapLockedBadge: 'Kilitli Bölge',
    worldMapCurrentBadge: 'Şu An Buradasın',
    worldMapLockedTitle: 'Bilinmeyen Karanlık Ada',
    worldMapLockedDesc: 'Bu ada henüz keşfedilmediği için haritada karanlık görünüyor. İlerleyen yolculuklarda sisler dağılacak!',
    worldMapMushroomName: 'Mantar Evler Adası',
    worldMapMushroomSub: 'Yaşam Kasabası · Yaşam Sahili · Yüksek Tepe',
    worldMapMushroomDesc: 'Renkli mantar evleri, ahşap yolları, konser alanı, ufak limanı ve altın sahiliyle yaşam dolu ilk ada.',
    worldMapMeadowName: 'Denizciler Çayırı',
    worldMapMeadowSub: 'Büyük Liman · 5 Mahalle · Yaylalar',
    worldMapMeadowDesc: 'Uzun ahşap iskelesi, 5 taş sokaklı mahallesi, dükkanları, demirli gemileri ve dağ yaylalarıyla sahil kenti.',
    worldMapForestName: 'Fısıldayan Orman',
    worldMapForestSub: 'Büyük Bataklıklar · 6 Çadır Ev · Dev Ağaç Kulesi',
    worldMapForestDesc: 'Sık ağaçların altında dar patikaların 6 yuvarlak çadır eve ve en kuzeydeki dev ağaç kulesine çıktığı gizemli orman adası.',
    worldMapLegendActive: 'Keşfedilmiş Ada',
    worldMapLegendLocked: 'Keşfedilmemiş (Siyah)',
    mapRepairHouse: 'Tamirattaki Dağ Evi',
  },
  roles: {
    villager: 'Arı Kasabalısı',
    barista: 'Kafe Baristası',
    tailor: 'Butik Tasarımcısı',
    blacksmith: 'Demirci Ustası',
    greengrocer: 'Manav Ustası',
  },
  npcDialogues: {
    Balca: [
      'Hoş geldin Meryem! Yaşam Kasabası’nın sıcak ahşap yolları sana da huzur verdi mi?',
      'Sabahları Mantar Kafe’den taze kahve alıp limandaki balıkçı teknelerini izlemek harika!',
      'Meydandaki büyük arı heykeli kasabamızın kalbidir; gökyüzünden gelenleri koruduğuna inanırız.',
    ],
    Polen: [
      'Merhaba Meryem! Yaşam Butiği’nde yeni yazlık elbiseler var, sahilden 15 deniz kabuğu toplayıp alabilirsin!',
      'Öğleden sonra sahile inip kumsalda biraz güneşlenmeyi planlıyorum.',
      'Bu kasabada herkes komşusunun kapısını çalıp sohbet eder, hiç yabancı hissetmezsin.',
    ],
    Vızvız: [
      'Hey Meryem! Limandan teknelerle açılıp balık tutuyoruz, istersen iskeleden izleyebilirsin!',
      'Bazen sahilde arkadaşlarla top oynuyoruz, istersen sen de yanımıza katıl.',
      'Burada denize girince kimse üşümez, turkuaz sular hep ılık ve berraktır!',
    ],
    Mimoza: [
      'Selam tatlım! Saçların rüzgarda çok güzel dalgalanıyor, buraya çok yakıştın.',
      'Sahildeki renkli deniz kabuklarını toplayıp Yaşam Butiği’nde harika kıyafetlerle takas edebilirsin!',
      'Konser sahnesinde akşamları tatlı melodiler yankılanır, meydan ışıl ışıl olur.',
    ],
    Papatya: [
      'Merhaba Meryem! Adım Papatya, posta kutumu kapının önünde görmüşsündür.',
      'Mantar Kafe’nin buz gibi limonatası sıcakta harika gidiyor!',
      'Bazen banklara oturup konser alanını izler, martıların sesini dinlerim.',
    ],
    Zefir: [
      'Güzel bir gün değil mi Meryem? Az sonra ben de tekneyle denize açılıp balık yakalayacağım.',
      'Tepeden inen kıvrımlı ahşap merdivenlerden kasabamız tablo gibi görünür.',
      'Gökyüzündeki arkadaşını aradığını duydum; kalbin ferah olsun, yollar elbet kesişir.',
    ],
    Kovan: [
      'Hoş geldin Meryem! Kıyafetlerin şık ama sahil terzimiz 15 deniz kabuğu karşılığında harika renkler dikiyor.',
      'Konser başladığında sahnenin önündeki banklara oturup şarkılara eşlik ediyoruz!',
      'Kumsaldaki palmiyelerin gölgesi ve uçan martılar öğle sıcağına neşe katıyor.',
    ],
    Çiğdem: [
      'Selam Meryem! Bugün kumsalda biraz oyun oynadık, çok eğlenceliydi!',
      'Yüzmek istersen doğrudan sahilden suya koşabilirsin, dalgalar çok yumuşak.',
      'Evimin önündeki posta kutusuna bak, ismimi oraya özenle yazdık!',
    ],
    Tarçın: [
      'Merhaba gezgin! Yaşam Kasabası’na gökyüzünden bir kapıdan geldiğin söyleniyor, ne büyüleyici!',
      'Banklarda oturup dinlenmeyi unutma, kasaba telaşsız yaşamayı sever.',
      'Kahve kokusunu takip edersen doğruca Mantar Kafe’ye varırsın!',
    ],
    Şeker: [
      'Mantar Kafe’ye hoş geldin Meryem! Taze çekilmiş kahve ya da buzlu limonata ister misin?',
      'Tezgahın önünde ya da masalarda otururken dilediğin içeceği sipariş edebilirsin!',
    ],
    İpek: [
      'Yaşam Butiği’ne hoş geldin Meryem! Sahilden toplayacağın 15 deniz kabuğu ile yeni bir kıyafet seçebilirsin!',
      'İstersen Mercan Yazlık, istersen Bal Çiçeği ya da Lavanta… Seçtiğin anda üzerinde!',
    ],
  },
  npcPairChats: [
    {
      textA: 'Bugün deniz çok sakin, balıkçı tekneleri şanslı dönecek gibi!',
      textB: 'Evet! Akşam da meydandaki konserde buluşuruz mutlaka.',
    },
    {
      textA: 'Mantar Kafe’nin yeni limonatası gerçekten harika olmuş.',
      textB: 'Katılıyorum, birazdan sahilde güneşlenirken birer bardak alalım!',
    },
    {
      textA: 'Tepeden gelen misafirimiz Meryem kasabamıza neşe getirdi.',
      textB: 'Kesinlikle! Umarım Kael’i bulana kadar burada kendini evinde hisseder.',
    },
    {
      textA: 'Kumsaldaki martılar bugün çok hareketli, yanlarına yaklaşınca hemen havalanıyorlar!',
      textB: 'Hava güneşli olunca kıyı boyunca süzülmeyi seviyorlar.',
    },
  ],
  vendorChats: {
    cafe: [
      {
        textA: 'Günaydın Şeker! Bugün taze çekilmiş kahve kokusu meydandan duyuluyor.',
        textB: 'Afiyet olsun! Yanında serin bir limonata da ikram edeyim mi?',
      },
      {
        textA: 'Şeker, sahildeki esintiden sonra sıcak bir fincan iyi gelecek.',
        textB: 'Hemen hazırlıyorum, dilediğin masaya geçip keyfine bakabilirsin!',
      },
    ],
    shop: [
      {
        textA: 'Merhaba İpek! Vitrindeki Mercan Yazlık elbise gerçekten çok şık duruyor.',
        textB: 'Teşekkürler! Sahilden bulunan tek bir deniz kabuğuyla dikmeye hazırım!',
      },
      {
        textA: 'İpek, bu renkli kumaşları nereden buluyorsun? Hepsi güneş gibi parlıyor.',
        textB: 'Kasabamızın çiçeklerinden ve deniz kabuklarından ilham alıyorum!',
      },
    ],
  },
};

const AZ_BUNDLE: LocaleBundle = {
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'Oyun üçün dil seç',
  bootGraphics: {
    title: 'Qrafika seç',
    subtitle: 'Oyuna başlamazdan əvvəl cihazına uyğun qrafika keyfiyyətini seç',
    previewLabel: 'Qrafika Müqayisəsi',
    backToLanguage: 'Dili Dəyiş',
    confirmBtn: 'Davam Et',
    lowTitle: 'Low',
    lowDesc: 'Sadəcə piksel görünüş, dağlar, xarakter və ən aşağı çözünürlükdə tekstura',
    mediumTitle: 'Orta',
    mediumDesc: 'Az bitki örtüyü, piksellik yerinə uzaq yerlər bulanıq',
    highTitle: 'Yüksək',
    highDesc: 'Uzaq məsafə aydın, xarakter aydın görünür, teksturalar və çiçəklər olur',
    ultraTitle: 'Ultra RTX',
    ultraDesc: 'Gün işığı RTX seçimi, parlaq günəş şüaları, böcəklər və sıx çiçəklər',
  },
  tapToStart: 'Başlamaq üçün toxun',
  landscapeHint: 'Üfüqi ekran tövsiyə olunur',
  offlineMode: 'Oflayn rejim',
  chapter1: 'Bölüm 1',
  chapterTown: 'Yaşam qəsəbəsi',
  chapterMeadowTitle: 'Dənizçilər Çayırı',
  chapterMeadowSub: 'Yeni Münasibətlər',
  chapterForestTitle: 'Pıçıldayan Meşə',
  chapterForestSub: 'Bölüm 2',
  zones: {
    'Gökyüzü Teknesi': 'Səma Qayığı',
    'Ufak Ada': 'Kiçik Ada',
    'Yüksek Tepe': 'Yüksək Təpə',
    'Yaşam Kasabası': 'Yaşam Qəsəbəsi',
    'Yaşam Sahili': 'Yaşam Sahili',
    'Denizciler Çayırı': 'Dənizçilər Çayırı',
    'Fısıldayan Orman': 'Pıçıldayan Meşə',
  },
  objectives: {
    title: 'Səyahətə başlamaq üçün oyuna daxil ol',
    intro: 'Səmadakı səyahətə və fırtınaya şahid ol',
    island_wake: 'Valatine özünə gəlir...',
    door_discovery: 'Qəfildən görünən şüşə qapını yoxla...',
    hilltop_arrival: 'Yüksək təpədən Yaşam Sahilini və qəsəbəni izlə...',
    island: 'Adanın şərq sahilinə doğru irəlilə',
    open_world: 'Yaşam Qəsəbəsini kəşf et · Kafe, Butik, Liman və Sahil səni gözləyir',
    sailor_meadow: 'Qəsəbə manavından yaşlı adamı soruş və Dənizçilər Çayırı dükanlarını kəşf et',
    whispering_forest: 'Pıçıldayan Meşədəki cığırları, bataqlıqları və ən uzaqdakı nəhəng ağac qülləsini kəşf et',
  },
  story: {
    narrator: 'Nağılçı',
    valatine: 'Meryem',
    kael: 'Kael',
    prologueTitle: 'Səma Səyahəti',
    prologueText: 'Buludların üzərində süzən uçan qayıqda Valatine və Kael əl-ələ xoşbəxt səyahət edirdilər.',
    valatineBoatAsk: 'Evimizə çoxmu qaldı, canım?',
    kaelBoatReply: 'Xeyr, bir dənəm, tezliklə evimizdə olacağıq.',
    stormTitle: 'Ani Külək!',
    stormWarn: 'Möhkəm tut! Əlini buraxmayacağam!',
    fallTitle: 'Düşüş',
    fallScream: 'Ahhhhh! Ahhhhh!',
    wakeTitle: 'Oyanış',
    wakeAsk: 'Mən haradayam? Canım, haradasan?',
    resolveTitle: 'Qərarlılıq',
    resolveText: 'Onu tapmalıyam!',
    aloneIslandTitle: 'Tənha Ada',
    aloneIslandText: 'Bu kimsəsiz adada nə baş verir? Kaeli tapmaq üçün şərq sahilinə getməliyəm.',
    doorShockTitle: 'Təəccüb',
    doorShockText: 'Bu da nədir? Qapı? Belə bir adada və haradan gəldi bu?',
    thresholdTitle: 'Astanada',
    thresholdText: 'Şüşə qapıdan içəri addımladığın anda adanın səssizliyi geridə qaldı...',
    highHillTitle: 'Yüksək Təpə',
    wow: 'Vay canına...',
    townArrivalTitle: 'Yaşam Sahili və Yaşam Qəsəbəsi',
    townArrivalText: 'Aşağıda palmalar, Yaşam Sahili, nəhəng göbələk evlər, konsert meydanı və böyük arı heykəli uzanır!',
    townWelcomeTitle: 'Yaşam Qəsəbəsi və Yaşam Sahili',
    townWelcomeText: 'Dolanbac taxta pilləkənlərdən enib qəsəbəni gəz. Arı sakinlərlə söhbət et, Göbələk Kafedə oturub içki sifariş ver, butikdən yeni geyimlər seç!',
    undoTitle: 'Mövqe Qaytarıldı',
    undoIslandText: 'Ada sahilindəki başlanğıc nöqtəsinə qayıtdın.',
    undoOpenText: 'Son təhlükəsiz nöqtəyə qayıtdın.',
    coffeeTitle: 'Təzə Qəhvə',
    coffeeText: 'İsti qəhvəni qurtumlayırsan, ətri bütün qəsəbəyə yayılır.',
    lemonadeTitle: 'Buzlu Limonad',
    lemonadeText: 'Soyuq limonad isti sahil havasında səni sərinlətdi!',
    teaTitle: 'Dəmli Çay',
    teaText: 'İsti stəkandakı dəmli çay səni isitdi, dəniz mənzərəsi ilə lap yerinə düşdü!',
    fruitAteTitle: 'Təzə Meyvə Dadı',
    fruitAteText: (name) => `Manavdan aldığın təptəzə ${name} meyvəsini nuşla yeyirsən!`,
    needFruitShellText: (price, owned) => `Bu meyvəni almaq üçün ${price} dəniz qabığı lazımdır! (Mövcud: ${owned})`,
    needSwordShellText: (price, owned) => `Bu aləti almaq üçün ${price} dəniz qabığı lazımdır! (Mövcud: ${owned})`,
    swordBoughtText: (name) => `${name} aldın və əlinə götürdün!`,
    swordEquippedText: (name) => `${name} əlinə götürdün!`,
    swordUnequippedText: 'Aləti çantana qoydun.',
    needShellTitle: 'Dəniz Qabığı Lazımdır',
    needShellText: (price, owned) => `Bu geyimi almaq üçün sahildən ${price} dəniz qabığı toplamalısan! (Mövcud: ${owned})`,
    needGoldTitle: 'Qızıl Lazımdır',
    needGoldText: (price, owned) => `Bu xüsusi geyimi almaq üçün ${price} Qızıla ehtiyacın var! (Mövcud: ${owned})`,
    goldShardsEarnedText: (added, totalShards) => `3 əlavə tapşırıq tamamlandı! +${added} Qızıl Parçası qazandın (Cəmi: ${totalShards}/5). Dəmirçidə 5 parçanı 1 Qızıla çevirə bilərsən!`,
    goldShardMergedText: (goldTotal, shardsLeft) => `5 Qızıl Parçası birləşdirildi! +1 Qızıl qazandın (Qızıl: ${goldTotal} · Qalan Parça: ${shardsLeft}).`,
    outfitBoughtText: (name) => `${name} geyimini aldın və geyindin!`,
    outfitEquippedText: (name) => `${name} geyimini geyindin! Çox yaraşır.`,
    shellFoundTitle: 'Dəniz Qabığı Tapıldı!',
    shellFoundText: (total) => `Sahildən 1 dəniz qabığı topladın (Cəmi: ${total}). Yaşam Butikində yeni geyim ala bilərsən!`,
    seatedCafeText: 'Masaya oturdun. Qəhvə və ya buzlu limonad sifariş edə bilərsən.',
    busySeatTitle: 'Dolu Oturacaq',
    busySeatText: 'Burada hazırda bir arı sakini dincəlir!',
    benchPermAsk: (name) => `Salam ${name}, yanına otura bilərəmmi?`,
    benchPermGranted: () => 'Əlbəttə Valatine, yanıma otura bilərsən!',
    benchSitBeside: (name) => `${name} ilə yan-yana oturdunuz və mənzərəni izləyirsiniz.`,
    sailorBusy: (name) => `${name}: Dənizə çıxdım, təzə balıq tuturam Valatine!`,
    inHomeBusy: (name) => `${name}: Az sonra çölə çıxıram, qapıda görüşərik!`,
    swimLimitTitle: 'Üzmə Sərhədi',
    swimLimitText: 'Təhlükəsiz üzmə şamandıralarından o tərəfə açıq dənizə gedə bilməzsən.',
    regionLimitTitle: 'Bölgə Sərhədi',
    regionLimitText: 'Dənizçilər Çayırı sərhədinə çatdın, buradan o tərəfə gedə bilməzsən.',
    beachGirlName: 'Sirli Qız',
    beachGirlSpotTitle: 'Sahildə Biri Var!',
    beachGirlSpotText: 'Bir dəqiqə… sahildəki o firuzəyi saçlı, qırmızı lentli qız kimdir?',
    beachGirlFleeTitle: 'Qaçır!',
    beachGirlFleeText: 'Məni görən kimi diksinib sürətlə qaçmağa başladı! Niyə məndən qaçır?',
    beachGirlAgainText: 'Yenə məndən uzaqlaşır! Ona çatmaq lazımdır…',
    miyaName: 'Miya',
    miyaAttackTitle: 'Qağayılar Hücum Edir!',
    miyaAttackText: 'Kömək edin! Bu qağayılar ətrafımı bürüdü, getmirlər!',
    miyaGullChaseProgress: (done, total) => `Qızı xilas etmək üçün ətrafındakı qağayıları qov! (${done}/${total})`,
    miyaRescueThanks: 'Çox təşəkkür edirəm! Az qala üstümə atılacaqdılar… Bəs sən kimsən və bura necə gəldin?',
    explainingBlackText: 'Hər şeyi danışırsan...',
    miyaAmazedText: 'Oha! Deməli bura belə gəldin! Sənə kömək edə biləcək birini tanıyıram, amma əvvəlcə qəsəbəni tanıdım. Yeri gəlmişkən mənim adım Miyadır, bəs sənin?',
    miyaNiceToMeet: (name) => `${name}, səninlə tanış olduğuma çox sevindim! Gəl ardımca, sənə qəsəbəmizi gəzdirim!`,
    tourHarborText: 'Bura Yaşam Sahili və limanımızdır! Arı dostlarımız buradan qayıqlarla dənizə çıxır.',
    tourHousesText: 'Bu rəngarəng göbələk evlər sakinlərimizin evidir; yan tərəfdə isə dərzi butikimiz var!',
    tourMonumentText: 'Və bura qəsəbəmizin ürəyidir: Böyük Arı Meydanı! İndi ən sevdiyim yerə — konsert meydanına gedək!',
    tourConcertHeadingText: 'Budur konsert meydanımız! Axşamlar burada gözəl mahnılar oxunur…',
    beesSpotMiyaTitle: 'Arı Sakinlər',
    beesSpotMiyaText: 'Miya! Dostlar, Miya gəldi!',
    miyaCandyHugTitle: 'Səmimi Görüş',
    miyaCandyHugText: 'Miya arı dostlarını qucaqlayıb öpür və hamısına rəngli konfetlər paylayır!',
    miyaWalkAwayThirsty: 'Çox şirindirlər, elə deyilmi… Susadınmı? Unutma; yemək yediyində aclıq barın dolar və sürətli qaçıb tullana bilərsən, bir şey içdiyində isə susuzluq barın dolar və ətrafını bulanıq görməzsən! Gəl kafeyə gedib limonad içək!',
    miyaCafeArriveTitle: 'Göbələk Kafe',
    miyaCafeArriveText: 'Göbələk Kafeyə çatdıq! Buzlu limonad içmək üçün qarşılıqlı əlaqəyə bas və ya Kafe Menyusundan Limonad seç!',
    miyaLemonadeToast: (name) => `Ohh, soyuq limonad tam yerinə düşdü ${name}! Artıq qəsəbəmizi də, dostlarımızı da tanıyırsan.`,
    mikeName: 'Kapitan Mayk',
    mikeRole: 'Böyük Gəmi Kapitanı',
    miyaSpotMikeText: 'A, bax! Kapitan Mayk gəldi! Böyük gəmisi sahilə yan alır, gəl limana gedək!',
    mikeWalkToShoreObjective: 'Miya ilə birlikdə Yaşam İskələsinə və sahilə get — Kapitan Mayk gəlir!',
    mikeHugTitle: 'Limanda Görüş',
    mikeHugText: 'Kapitan Mayk gəmidən enib Miya ilə möhkəm qucaqlaşır!',
    miyaIntroduceToMike: (name) =>
      `Kapitan Mayk, bu yeni dostum ${name}! Fırtınada səmadan düşüb və digər adalara keçmək üçün kömək axtarır.`,
    mikeDealOffer:
      'Bura bir şəkildə gəldin, bunu anladım. Səni digər adalara apara bilərəm, amma əvvəlcə mənə bir neçə işdə kömək etməlisən!',
    playerAcceptDeal: 'Qəbul edirəm Kapitan Mayk! Nə iş varsa edərəm, başlayaq!',
    mikeQuestsStart:
      'Əla! Yola çıxmazdan əvvəl yalnız 3 kiçik işimiz var. Birincisi ilə başlayaq!',
    mikeQuestCompleteStep: (done, total, title) =>
      `Tapşırıq ${done}/${total} bitdi: ${title}! Növbəti işə keçək!`,
    mikeAllDoneTitle: 'Böyük Gəmi Yola Hazırdır!',
    mikeAllDoneText: (name) =>
      `Afərin ${name}! Hər 3 tapşırığı tamamladın! İndi gəmiyə minək, səni Dənizçilər Çayırı adasına aparıram!`,
    mikeDeliverToCaptain: 'Qəhvə hazırdır! İndi limandakı Kapitan Mayka çatdır.',
    sailToMeadowLabel: 'Gəmiyə Min · Dənizçilər Çayırı',
    sailToMeadowSub: 'Kapitan Mayk ilə yeni adaya yelkən aç',
    meadowArrivalTitle: 'Dənizçilər Çayırı',
    meadowArrivalText:
      'Uğurlar, yeni qız! Buralardan o tərəfə gedə bilmirəm, amma bu qəsəbədə yaşlı bir kişi var; ara-sıra qəsəbəyə enib manavdan nəsə alır. Onu tapsan, bəlkə sənə kömək edər. Adını mən bilməsəm də, əminəm qəsəbənin manavı bilir, ondan soruş. Uğurlar!',
    meadowTourHarbor:
      'Budur Dənizçilər Çayırının uzun iskələsi və gəmilərin lövbər saldığı limanı!',
    meadowTourHouses:
      'Aşağıda beş məhəlləyə yayılan rahat qəsəbə evləri və daş küçələr uzanır.',
    meadowTourHillHouse:
      'Şimaldakı dolanbac dağ yolunun sonunda təpədə təmir olunan meşə evi görünür!',
    meadowTourCafe:
      'Liman Kafe: İsti qəhvə, buzlu limonad və çay alıb sahil masalarında dincələ, buranı istifadə edə bilərsən!',
    meadowTourRestaurant:
      'Dənizçi Restoranı: Təzə çörək və dəniz məhsulları üçün baş çəkib buranı istifadə edə bilərsən!',
    meadowTourMarket:
      'Manav və Ərzaq Marketi: Təzə meyvələr ala və Kapitan Maykın dediyi yaşlı adamı manavdan soruşa bilərsən — buranı sərbəst istifadə edə bilərsən!',
    meadowTourLocksmith:
      'Usta Çilingər: Açar və kilid işləri üçün emalatxananı ziyarət edib istifadə edə bilərsən!',
    meadowTourClothing:
      'Çayır Geyim Dükanı: Dəniz qabıqları ilə yeni geyimlər, papaqlar və çantalar sınayıb istifadə edə bilərsən!',
    meadowTourBlacksmith:
      'Dəmirçi Ocağı: Möhkəm qılınclara baxıb taxa və ocaqdan istifadə edə bilərsən!',
    meadowWelcomeText:
      'Mini xəritə açıldı! İndi xəritədən rahatlıqla istifadə edib qəsəbə manavını və bütün dükanları gəzə bilərsən!',
    waiterTakeOrder: (dishName) =>
      `${dishName} sifarişinizi dərhal mətbəxə çatdırıram, tezliklə hazır olacaq!`,
    waiterServeEnjoy: 'Nuş olsun efendim.',
    airshipBlackThreeHours: '3 saat sonra...',
    airshipMikeJumpIn: 'Haydı nə gözləyirsən? Tullan!',
    airshipEngineOverheat: 'Olamaz! Mühərrik həddindən artıq qızdı, möhkəm tut övlad!',
    forestInjuredOldBee:
      'Bura Pıçıldayan Meşədir... Çox təhlükəli bir yerdir. Ən pis yerdə yaralandım. İrəlidə ağac evdə yaşayan Otto adlı bir insan var; onu tap, o bizə kömək edə bilər. Hə, bu arada bu fənəri al, ətrafını işıqlandırar. Tettira və qəbilə insanlarına diqqət et, onlar heç də qonaqpərvər deyillər...',
    mikeQuests: [
      {
        title: 'Gəminin Halatını Bağla',
        desc: 'Yaşam İskələsindəki 2 bağlama dirəyinə yaxınlaşıb gəminin halatlarını bərkit.',
        target: 2,
        promptLabel: 'Gəminin Halatını Bağla',
      },
      {
        title: 'Mayka Qəhvə Al və Gətir',
        desc: 'Göbələk Kafedən isti qəhvə götür və limandakı Kapitan Mayka çatdır.',
        target: 2,
        promptLabel: 'Qəhvə Al / Mayka Ver',
      },
      {
        title: 'Maykın Yanındakı Qağayını Qov',
        desc: 'Limanda Kapitan Maykın yanında duran qağayını qov!',
        target: 1,
        promptLabel: 'Qağayını Qov',
      },
    ],
  },
  hud: {
    infoTitle: 'Oyun Məlumatı',
    objectiveLabel: 'Hədəf',
    nearbyInteractLabel: 'Yaxın Qarşılıqlı Əlaqə (E)',
    nearbyChatHeader: 'Yaxındakı Söhbət',
    skipScene: 'Animasiyanı Atla',
    hideControls: 'Düymələri Gizlət',
    showControls: 'Düymələri Göstər',
    mute: 'Səsi Bağla',
    unmute: 'Səsi Aç',
    settings: 'Ayarlar',
    close: 'Bağla',
    collectedShells: 'Toplanan Dəniz Qabıqları',
    analogLabel: 'Hərəkət Analoqu',
    rotateLeft: 'Kameranı Sola Döndər',
    rotateRight: 'Kameranı Sağa Döndər',
    zoomIn: 'Kameranı Yaxınlaşdır',
    zoomOut: 'Kameranı Uzaqlaşdır',
    jumpTown: 'Birbaşa Yaşam Qəsəbəsinə Keç',
    jump: 'Tullan',
    sitOrderBtn: 'Sifariş Ver',
    standUpBtn: 'Qalx',
    standUpTableBtn: 'Masadan Qalx',
    openFoodMenuBtn: 'Menyuya Bax',
    preparingOrderBadge: 'Sifarişin mətbəxdə hazırlanır...',
    eatMealBtn: 'Yeməyi Ye',
    sipDrinkBtn: 'İç',
    endingTitle: 'Səmada Görüş',
    endingText: 'Valatinenin yeni dostları ilə birlikdə Kaelin uçan qayığı üfüqdən qayıdır.',
    exploreTown: 'Qəsəbəni Gəz',
    playAgain: 'Yenidən Oyna',
    webglError: '3D səhnə başladıla bilmədi',
    nameModalTitle: 'Adın Nədir?',
    nameModalDesc: 'Miya adını soruşur. Xarakterinə bir ad ver:',
    nameModalPlaceholder: 'Adını yaz...',
    nameModalConfirm: 'Təsdiq et',
    questBadgeLabel: (num, total) => `Kapitan Mayk Tapşırığı ${num}/${total}`,
    questAllCompleteLabel: 'Kapitan Mayk · Bütün Tapşırıqlar Tamamlandı!',
    questBoardTitle: 'Tapşırıq Lövhəsi',
    questBoardTooltip: 'Tapşırıq Lövhəsi (G)',
    questBoardMainLabel: 'Əsas Hekayə',
    questBoardEmpty: 'Hazırda aktiv tapşırıq yoxdur.',
    sideQuestBadge: 'Əlavə Tapşırıq',
    sideQuestShardHint: (done, total) => `${done}/${total} Qızıl Parçası`,
    sideQuestDoneText: (title, shells, rem) => `Əlavə Tapşırıq Bitdi: ${title}! +${shells} Dəniz Qabığı · Qızıl Parçası: ${rem}/3`,
    sideQuests: {
      ow_shells: { title: 'Sahil Qabıqları', desc: 'Sahildən və ya qəsəbədən 3 dəniz qabığı topla.' },
      ow_npcs: { title: 'Qəsəbə Salamı', desc: 'Arı Qəsəbəsindəki 3 sakinlə danış.' },
      ow_cafe: { title: 'Göbələk Kafe Fasiləsi', desc: 'Göbələk Kafedən 1 içki al.' },
      sm_apples: { title: 'Alma Yığımı', desc: 'Çəmənlikdəki ağaclardan və ya manavdan 3 alma topla.' },
      sm_residents: { title: 'Çəmənlik Söhbəti', desc: 'Dənizçilər Çayırındakı 3 sakinlə danış.' },
      sm_shells: { title: 'Çayır Sahili', desc: 'Çayır sahilindən 3 dəniz qabığı topla.' },
      sm_wood_crate: { title: 'Odun və ya Sandıq', desc: '1 ağac kəs və ya dəyənəklə 1 sandıq sındır.' },
      wf_shells: { title: 'Parlaq Göbələk Qabıqları', desc: 'Parlaq göbələklərin yanından 3 qabıq yığını topla.' },
      wf_tettira: { title: 'Tettira Ovu', desc: 'Meşədəki 2 Tettira və ya yuvasını məğlub et.' },
      wf_wood: { title: 'Meşə Odunu', desc: 'Fısıldayan Meşədə balta və ya mişarla 1 ağac kəs.' },
    },
    installAppTitle: 'Oyunu Telefona Yüklə (PWA)',
    installAppDesc: 'Brauzerdən əsas ekrana quraşdıraraq tam ekran oyna.',
    installBtn: 'Oyunu Yüklə',
    minimapLockedHint: 'Dənizçilər Çayırına çatana qədər kilidlidir',
    minimapUnlockedTitle: 'Mini Xəritə Açıldı!',
    hungerLabel: 'Aclıq',
    thirstLabel: 'Susuzluq',
  },
  profileMenu: {
    buttonLabel: 'Xarakter Menyusu',
    levelLabel: (level) => `Səviyyə ${level}`,
    storyProgressTitle: 'Hekayə İrəliləyişi',
    selectPortrait: 'Xarakter Üzü Seç',
    charValatine: 'Meryem',
    charKael: 'Huri',
    charMiya: 'Miya',
    charMike: 'Kapitan Mayk',
    openSettings: 'Ayarlar',
    activePortrait: 'Seçilmiş',
  },
  inventory: {
    buttonLabel: 'İnventar',
    title: 'İnventar',
    cameraName: 'Fotoaparat',
    cameraDesc: 'Antik taxta və bürünc körüklü fotoaparat. Şəkil və video çək!',
    equipBtn: 'Ələ Götür',
    unequipBtn: 'Çantaya Qoy',
    equippedBadge: 'Əldə',
  },
  camera: {
    takePhoto: 'Şəkil Çək',
    recordVideo: 'Video Çək',
    stopVideo: 'Dayandır',
    recLabel: 'YAZILIR',
    flipCamera: 'Kameranı Çevir',
    selfieBadge: 'Selfi',
    worldBadge: 'Dünya',
    zoomIn: 'Yaxınlaşdır',
    zoomOut: 'Uzaqlaşdır',
    posesBtn: 'Pozalar',
    saveGallery: 'Qalereyaya Saxla',
    savedGallery: 'Qalereyaya Saxlanıldı!',
    discard: 'Ləğv et',
    captureReadyTitle: 'Çəkiliş Hazırdır',
    photoType: 'Fotoşəkil',
    videoType: 'Video',
    closeCamera: 'Kameranı Bağla',
    droneMode: 'Dron Kamerası',
    droneUp: 'Dronu Qaldır',
    droneDown: 'Dronu Endir',
    toolsMenu: 'Kamera Menyusu',
    poses: {
      none: 'Normal',
      wave: 'Əl Salla',
      peace: 'Qələbə',
      heart: 'Ürək',
      hips: 'Beldə Əl',
      shy: 'Utancaq',
      star: 'Ulduz',
    },
  },
  menus: {
    cafeTitle: 'Sahil Kafe',
    cafeDesc: 'Təzə qəhvə, buzlu limonad və ya dəmli çay sifariş edib dərhal içə bilərsən.',
    coffee: 'Qəhvə',
    coffeeSub: 'İsti və Təzə',
    lemonade: 'Limonad',
    lemonadeSub: 'Buzlu və Sərin',
    tea: 'Çay',
    teaSub: 'Dəmli və İsti',
    shopTitle: 'Geyim Butiki',
    shopDesc: 'Güzgü qarşısında papaq, çanta, yağmurluq, corab, don və ayaqqabılarını sına, rənglərini istədiyin kimi dəyiş!',
    blacksmithTitle: 'Dəmirçi Ocağı',
    blacksmithDesc: 'Dəmirçi Kayanın hazırladığı qılınclardan birini seçib əlinə götür!',
    marketTitle: 'Meyvə Bazarı (Manav)',
    marketDesc: 'Yaylalardan gələn təptəzə meyvələrdən seçib dərhal ye!',
    equipped: 'Geyinilib / Taxılı',
    wear: 'Geyin / Götür',
    eatFruit: 'Al və Ye',
    unequipSword: 'Qılıncı Yığışdır',
    shellUnit: 'Dəniz Qabığı',
    goldUnit: 'Qızıl',
    goldShardsLabel: 'Qızıl Parçası',
    mergeGoldShardsTitle: 'Qızıl Parçalarını Birləşdir',
    mergeGoldShardsDesc: '5 Qızıl Parçasını birləşdirərək 1 Qızıl əldə et.',
    mergeGoldShardsBtn: 'Et',
    outfits: {
      classic: 'Klassik Tunik Dəst',
      princess: 'Fırfırlı Şahzadə Donu',
      hoodie_skirt: 'Ulduzlu Hoodie və Yubka',
      academy: 'Kollec Köynək və Ekose Yubka',
      gothic: 'Qotik Korset Don',
      beach: 'Sahil Bağlı Dəst',
      sweater_plaid: 'Toxunma Sviter və Yubka',
      special_thatskyturki: 'ThatSkyTurki Special',
      special_crimson_mechanic: 'Qızıl Mexanik Special',
      coral: 'Mərcan Yaylıq',
      emerald: 'Zümrüd Sahil',
      honey: 'Bal Çiçəyi',
      lavender: 'Lavanda Qəsəbə',
    },
    hats: {
      none: 'Papaq Yoxdur',
      pink_floral_sunhat: 'Çəhrayı Çiçəkli Papaq',
      cream_plaid_beret: 'Krem Ekose Beret',
      kitty_beanie: 'Pişik Qulaqlı Papaq',
      star_witch_hat: 'Ulduzlu Cadı Papağı',
      sunflower_straw_hat: 'Günəbaxanlı Həsir Papaq',
      bear_plush_hat: 'Ayılı Tüklü Papaq',
    },
    bags: {
      none: 'Çanta Yoxdur',
      pink_bunny_bag: 'Çəhrayı Dovşanlı Çanta',
      cream_kitty_bag: 'Krem Pişikli Çanta',
      lavender_star_bag: 'Lavanda Ulduzlu Çanta',
      bear_plaid_bag: 'Ayılı Ekose Çanta',
      gothic_cross_bag: 'Qara Qotik Çanta',
    },
    raincoats: {
      none: 'Yağmurluq Yoxdur',
      bunny_pink: 'Çəhrayı Dovşan Yağmurluq',
      kitty_white: 'Ağ Pişik Yağmurluq',
      star_lavender: 'Lavanda Ulduz Yağmurluq',
      gothic_bear: 'Qara Ayı Yağmurluq',
      bee_yellow: 'Arılı Bal Yağmurluq',
      frog_mint: 'Qurbağa Yağmurluq',
    },
    socks: {
      none: 'Corabsız / Normal',
      white_pink_bow: 'Çəhrayı Bantlı Corab',
      pink_kitty_stripe: 'Zolaqlı Pişik Corab',
      black_garter_heart: 'Qara Ürəkli Corab',
      cream_blue_pom: 'Mavi Bantlı Pompon Corab',
      lavender_lace_up: 'Lavanda İpli Corab',
      bear_paw_cream: 'Ayılı Pəncə Corab',
    },
    shoes: {
      classic: 'Yalınayaq',
      pink_mary_jane: 'Çəhrayı Ürəkli Platforma',
      white_star_boots: 'Ağ Ulduzlu Çəkmə',
      black_gothic_boots: 'Qara Qotik Çəkmə',
      lavender_flower_platform: 'Lavanda Çiçəkli Platforma',
      bear_paw_sneakers: 'Ayılı İdman Ayaqqabısı',
      sky_winged_platform: 'Mavi Qanadlı Platforma',
    },
    wardrobeTabs: {
      outfits: 'Paltarlar',
      special: 'Special',
      hats: 'Papaqlar',
      bags: 'Çantalar',
      raincoats: 'Yağmurluq',
      socks: 'Corablar',
      shoes: 'Ayaqqabı',
      colors: 'Rəng Dəyiş',
    },
    colorSectionTitle: 'Rəng Seçimi',
    colorSectionDesc: 'Geyindiyin bütün parçaların rənglərini istədiyin kimi dəyiş.',
    colorSlotLabels: {
      outfit: 'Paltar / Geyim',
      hat: 'Papaq',
      bag: 'Çanta',
      raincoat: 'Yağmurluq',
      socks: 'Corab',
      shoes: 'Ayaqqabı',
    },
    customColorLabel: 'Xüsusi Rəng',
    resetColor: 'İlkin Rəngə Qayıt',
    resetAllColors: 'Bütün Rəngləri Sıfırla',
    turnLeft: 'Sola Çevir',
    turnRight: 'Sağa Çevir',
    swords: {
      wood_axe: 'Odunçu Baltası',
      hunting_spear: 'Ovçu Nizəsi',
      hand_saw: 'Dülgər Mişarı',
      baseball_bat: 'Tikanlı Beysbol Çubuğu',
      pipe_wrench: 'Qırmızı Qara Qaz Açarı',
    },
    fruits: {
      apple: 'Qırmızı Alma',
      orange: 'Aralıq Portağalı',
      pear: 'Bal Armudu',
      plum: 'Yayla Alçası',
    },
    restaurantTitle: 'Dənizçi Restoranı Menyusu',
    restaurantDesc: 'Masadakı dəftərdən istədiyin yeməyi seç və zəngi basıb ofisiantı çağır!',
    dishes: {
      stew: { name: 'Ət Güvəc', desc: 'Tərəvəzli isti ət yeməyi' },
      bread: { name: 'Kənd Çörəyi', desc: 'Daş sobadan təzə çıxmış çörək' },
      meat_pie: { name: 'Ətli Piroq', desc: 'Xırtıldayan xəmirdə ət piroqu' },
      soup: { name: 'Krem Şorba', desc: 'İsti tərəvəzli aşbaz şorbası' },
      frothy_ale: { name: 'Köpüklü İçki', desc: 'Sərin köpüklü içki' },
      steak: { name: 'Qızardılmış Bifşteks', desc: 'Kartofla qızardılmış bifşteks' },
      salad: { name: 'Bağ Salatı', desc: 'Təzə tərəvəz salatı' },
      berry_cake: { name: 'Giləmeyvəli Tort', desc: 'Çiyələk və qaragiləli tort' },
      roast_chicken: { name: 'Qızardılmış Toyuq', desc: 'Limon və ədviyyatlı bütöv toyuq' },
      pancakes: { name: 'Ballı Pankek', desc: 'Kərə yağı və giləmeyvəli pankek' },
    },
    locksmithTitle: 'Çilingər Açar Emalatxanası',
    locksmithDesc: 'Ev kilidin üçün açar ölçülərini daxil et və ustaya dərhal yeni ev açarı düzəltdir!',
    keyDoorLabel: 'Ev / Qapı Adı',
    keyDoorPlaceholder: 'Məs: Evim · Ön Qapı',
    keyDefaultDoor: 'Evim · Əsas Qapı',
    keyLengthLabel: 'Açar Uzunluğu (mm)',
    keyThicknessLabel: 'Dil Qalınlığı (mm)',
    keyCutDepthLabel: 'Diş / Oyma Dərinliyi (mm)',
    keyPinsLabel: 'Diş / Pim Sayı',
    keyMaterialLabel: 'Metal Seçimi',
    keyMaterials: {
      brass: 'Sarı Latun',
      steel: 'Möhkəm Polad',
      silver: 'Gümüş Alaşım',
      gold: 'Qızıl Üzlük',
    },
    craftKeyBtn: 'Açarı Hazırla',
    craftedKeysTitle: 'Hazırlanan Ev Açarların',
    keyCraftedSuccess: (door, len, thick, cut, pins) =>
      `${door} üçün ${len} mm uzunluq, ${thick} mm qalınlıq, ${cut} mm oyma dərinlikli ${pins} pimli açar hazırlandı!`,
  },
  prompts: {
    beeVillagerSub: 'Arı Sakini',
    talkTo: (name) => `${name} ilə Danış`,
    baristaSub: 'Barista · Söhbət et və Sifariş ver',
    tailorSub: 'Dərzi · Söhbət et və Geyim al',
    cafeMenuLabel: 'Kafe Menyusu',
    cafeMenuSub: 'Qəhvə, Limonad və ya Çay sifariş et',
    cafeStoryText: 'Piştaxtadan təzə qəhvə, soyuq limonad və ya dəmli çay sifariş verə bilərsən!',
    cafeTableSit: 'Kafe Masasına Otur',
    cafeStoolSit: 'Kafe Oturacağına Otur',
    cafeSeatSub: 'İçki sifariş edə bilərsən',
    cafeTableText: 'Oturarkən qəhvə, limonad və ya çay sifariş verə bilərsən.',
    cafeStoolText: 'İçəridəki isti kafe masasına oturdun.',
    shopLookLabel: 'Geyim Mağazasına Bax',
    shopLookSub: 'Yeni geyimlər al və sına',
    shopStoryText: 'Mağazanın içindəki rəngarəng geyimləri seçib dərhal geyinə bilərsən!',
    shopRackLabel: 'Geyim Asılqanına Bax',
    shopRackSub: 'Geyim al',
    shopRackText: 'Sahil qəsəbəsinin rəngarəng geyimlərini yoxla!',
    blacksmithLabel: 'Dəmirçi Ocağı',
    blacksmithSub: 'Qılınc al və götür',
    marketLabel: 'Manav və Meyvə',
    marketSub: 'Təzə meyvə al və ye',
    mailboxLabel: (name) => `Poçt Qutusu: ${name}`,
    mailboxSub: 'Adlığı oxu',
    mailboxTitle: (name) => `${name} Göbələk Evi`,
    mailboxText: (name) => `Poçt qutusunun üzərindəki taxta lövhədə "${name}" adı həkk olunub.`,
    concertBenchLabel: 'Konsert Skamyasına Otur',
    concertBenchSub: 'Səhnəni izlə',
    concertTitle: 'Konsert Meydanı',
    concertText: 'Səhnənin qarşısındakı skamyaya oturub qəsəbə konsertini izləməyə başladın.',
    benchLabel: 'Skamyaya Otur',
    benchSub: 'Dincəl və ətrafı izlə',
    benchTitle: 'Taxta Skamya',
    benchText: 'Dəniz mehi ilə bir az dincəldin.',
    askSitLabel: 'İcazə İstə (Yanına Otur)',
    askSitSub: (name) => `${name} oturub · İcazə al`,
    sitBesideLabel: 'Yanına Otur',
    sitBesideSub: (name) => `${name} icazə verdi · Yanına otur`,
    shellCollectLabel: 'Dəniz Qabığı Topla',
    shellCollectSub: 'Butikdə geyim almaq üçün istifadə olunur',
    shellCollectStory: 'Parlaq bir dəniz qabığı tapdın! Yaşam Butikində 1 dəniz qabığı ilə yeni geyim ala bilərsən.',
    doorLabel: 'Qapını Aç',
    doorSub: 'Yaşam Sahilinə keç',
    restaurantEnterLabel: 'Restorana Gir',
    restaurantEnterSub: 'Dənizçi Restoranı · İsti Daxili Məkan',
    restaurantExitLabel: 'Çölə Çıx',
    restaurantExitSub: 'Dənizçilər Çayırına qayıt',
    restaurantSeatLabel: 'Masaya Otur',
    restaurantBarstoolLabel: 'Bar Taburesinə Otur',
    restaurantSeatSub: 'İsti yemək və içkilərin dadını çıxar',
    kitchenDoorLabel: 'Mətbəx Qapısı',
    kitchenDoorSub: 'Yalnız işçi heyəti üçündür',
    kitchenStaffOnly: 'Mətbəxə yalnız ofisiantlar və aşpazlar daxil ola bilər.',
    cafeEnterLabel: 'Kafeyə Gir',
    cafeEnterSub: 'Liman Kafe · İsti Qəhvə və Çay',
    cafeExitLabel: 'Kafedən Çıx',
    cafeExitSub: 'Dənizçilər Çayırına qayıt',
    cafeSeatLabel: 'Kafe Masasına Otur',
    cafeStoolLabel: 'Stolüstü Tabureyə Otur',
    cafeCoffeeTeaSub: 'İsti qəhvə və ya dəmli çay sifariş et',
    cafeCoffeeTeaDesc: 'Liman Kafedən təzə çəkilmiş isti qəhvə və ya dəmli çay sifariş et.',
  },
  settings: {
    title: 'Ayarlar',
    tabSettings: 'AYARLAR',
    tabGraphics: 'QRAFİKA',
    tabControls: 'İDARƏETMƏ',
    tabSaves: 'OYUN QEYDLƏRİ',
    tabCheats: 'OYUN HİLƏLƏRİ',
    languageLabel: 'Oyun Dili',
    soundStatus: 'Səs Vəziyyəti',
    muted: 'Səssiz',
    on: 'Açıq',
    off: 'Bağlı',
    volume: 'Səs Səviyyəsi',
    cameraSens: 'Kamera Həssaslığı',
    touchControls: 'Ekran Düymələri',
    dayNightCycle: 'Gecə / Gündüz Dövrü',
    dayNightCycleHint: 'Bağlı olduqda səma daima günəşli günorta vaxtında qalır.',
    minimapHud: 'Xəritə HUD (Sol Üst)',
    minimapHudHint: 'Oyun ekranındakı dairəvi mini xəritəni göstərir və ya gizlədir.',
    show: 'Göstər',
    hide: 'Gizli',
    graphicsQuality: 'Qrafika Keyfiyyəti',
    graphicsPreset: 'Qrafika Profili',
    presetCustom: 'Custom',
    low: 'Aşağı',
    medium: 'Orta',
    high: 'Yüksək',
    ultra: 'Ultra RTX',
    lowBatteryHint: 'Hazır profil seç və ya aşağıdakı seçimlərlə Custom profil yarat.',
    grassDetailLabel: 'Qrafika Ayarları',
    grassDetailLow: 'Low — Piksel görünüş, dağlar, xarakter və ən aşağı çözünürlükdə tekstura',
    grassDetailMedium: 'Orta — Az bitki örtüyü, piksellik yerinə uzaq yerlər bulanıq',
    grassDetailHigh: 'Yüksək — Uzaq məsafə aydın, xarakter aydın görünür, teksturalar və çiçəklər olur',
    grassDetailExtra: 'Ultra RTX — Gün işığı RTX seçimi, parlaq günəş, böcəklər və sıx çiçəklər',
    motionBlurLabel: 'Motion Blur',
    motionBlurHint: 'Kamera dönüşü və qaçışda axıcı hərəkət bulanıqlığı.',
    sunRaysLabel: 'Günəş İşığı (RTX)',
    sunRaysHint: 'Səmada parlaq günəş, həcmli işıq şüaları və isti RTX parıltısı yaradır.',
    shadowQualityLabel: 'Kölgə Keyfiyyəti',
    shadowOff: 'Bağlı',
    fogLabel: 'Duman',
    fogHint: 'Uzaq adalar və üfüqdə atmosferik dərinlik dumanı.',
    npcDensityLabel: 'NPC Sıxlığı',
    npcDensityHint: 'Qəsəbədəki Arı İnsan və qağayı sayını tənzimləyir.',
    npcLowDesc: 'Aşağı (7 Arı · 4 Qağayı)',
    npcMediumDesc: 'Orta (10 Arı · 10 Qağayı)',
    npcHighDesc: 'Yüksək (20 Arı · 14 Qağayı)',
    terrainTexturesLabel: 'Torpaq, Qum, Qaya Dokusu',
    terrainTexturesHint: 'Torpaq, çimərlik və qaya səthi dokularını açıb bağlayır.',
    rainEffectsLabel: 'Yağış Damcıları & Su Gölməçələri',
    rainEffectsHint: 'Yağışda su gölməçələrinin və yerə dəyən damcı halqalarının yaranmasını açıb bağlayır.',
    fpsLimitLabel: 'FPS Limiti',
    fpsLimitHint: 'Oyun kadr sürətini 30 FPS (enerjiyə qənaət) və ya 60 FPS (axıcı) olaraq tənzimləyir.',
    fps30Label: '30 FPS',
    fps60Label: '60 FPS',
    disableRainLabel: 'Yağışı Bağla',
    disableRainHint: 'Aktiv edildikdə bütün bölgələrdə yağışı tamamilə dayandırır.',
    actionsTitle: 'Oyun Qeydləri və Əməliyyatlar',
    gameTabDesc: 'İrəliləyişini yadda saxla, qeydi yüklə və ya oyunu yenidən başlat.',
    savesTitle: 'Oyun Qeydləri',
    savesDesc: 'Oyunu yadda saxla, qeydi yüklə və ya yenidən başla.',
    saveGame: 'Qeyd Al',
    loadGame: 'Qeydi Yüklə',
    restart: 'Oyunu Yenidən Başlat',
    cheatsTitle: 'Oyun Hilələri',
    cheatsDesc: 'Adalara ışınlanma, yağış, saat və ay seçimlərini açmaq üçün şifrəni daxil et.',
    cheatsPasswordLabel: 'Şifrə',
    cheatsPasswordPlaceholder: 'Şifrəni yaz...',
    cheatsUnlock: 'Kilidi Aç',
    cheatsWrongPassword: 'Yanlış şifrə! Doğru şifrəni daxil et.',
    cheatsUnlocked: 'Hilələr Aktivdir',
    teleportMushroom: 'Göbələk Evlər Adasına Işınlan',
    teleportMeadow: 'Dənizçilər Çayırına Işınlan',
    cheatWeatherTitle: 'Hava (Yağış)',
    cheatRainStart: 'Yağışı Başlat',
    cheatRainStop: 'Yağışı Dayandır',
    cheatTimeTitle: 'Günün Saatı',
    cheatSunrise: 'Günəş Doğsun',
    cheatDay: 'Gündüz Et',
    cheatSunset: 'Günəş Batsın',
    cheatNight: 'Gecə Et',
    cheatMoonTitle: 'Gecə Ay Vəziyyəti',
    cheatMoonNone: 'Ay Olmasın',
    cheatMoonHalf: 'Yarım Ay',
    cheatMoonFull: 'Bütöv Ay',
    cheatResourcesTitle: 'Resurs Əlavə Et (+1200)',
    cheatAddShells: '+1200 Dəniz Qabığı',
    cheatAddWood: '+1200 Taxta',
    cheatAddTentFabric: '+1200 Çadır Parçası',
    cheatAddGold: '+1200 Qızıl',
    cheatVitalsTitle: 'Həyati Vəziyyətlər',
    cheatNoThirst: 'Susuzluq Yoxdur',
    cheatNoHunger: 'Aclıq Yoxdur',
    cheatToolsTitle: 'Alət Ver',
    cheatGiveAxe: 'Balta Ver',
    cheatGiveSpear: 'Nizə Ver',
    cheatGiveSaw: 'Mişar Ver',
    saveSuccess: 'Oyun uğurla yadda saxlanıldı!',
    loadSuccess: 'Yadda saxlanılmış oyun geri yükləndi!',
    noSaveFound: 'Hələ yadda saxlanılmış oyun tapılmadı.',
    undoPos: 'Mövqeyi Qaytar',
    mainMenu: 'Əsas Menyu',
    resetDefaults: 'Ayarları Sıfırla',
    ok: 'Davam Et',
    controlsGuideTitle: 'İdarəetmə Bələdçisi (Mobil və PC)',
    mobileTitle: 'Mobil İdarəetmə',
    dragCam: 'Ekranda Sürüşdür · Kamera',
    analogWalk: 'Analoq · Yerimə',
    interactShort: 'Əlaqə',
    jumpShort: 'Tullan',
    pcTitle: 'PC (Klaviatura və Siçan)',
    moveLabel: 'Hərəkət',
    orArrows: 'və ya Ox Düymələri',
    cameraLabel: 'Kamera',
    mouseDrag: 'Siçanla Sürüşdür',
    spaceKey: 'Boşluq',
    jumpGlide: 'Tullan / Süz',
    infoKey: 'Məlumat',
    soundKey: 'Səs',
    settingsKey: 'Ayarlar',
    mapTitle: 'Yaşam Qəsəbəsi və Sahil Xəritəsi',
    mapLegendPlayer: 'Meryem',
    mapLegendNpc: 'Arı Sakini',
    mapLegendVendor: 'Satıcı (Kafe / Butik)',
    mapLegendLandmark: 'Mühüm Nöqtə',
    mapHilltop: 'Yüksək Təpə',
    mapTown: 'Yaşam Qəsəbəsi',
    mapBeach: 'Yaşam Sahili',
    mapHarbor: 'Kiçik Liman',
    mapCafe: 'Göbələk Kafe',
    mapBoutique: 'Yaşam Butiki',
    mapConcert: 'Konsert Meydanı',
    mapMonument: 'Böyük Arı Heykəli',
    mapIslandHint: 'Kiçik Ada sahilindəsən — şərqdəki sirli qapıya irəlilə.',
    worldMapTitle: 'Dünya Xəritəsi',
    worldMapSubtitle: '7 Ada Arxipelaqı',
    worldMapOpenTooltip: 'Dünya Xəritəsini Aç',
    worldMapIslandsStatus: '7 Ada · 2 Ada Kəşf Edildi',
    worldMapUnlockedBadge: 'Açıq Bölgə',
    worldMapLockedBadge: 'Bağlı Bölgə',
    worldMapCurrentBadge: 'Buradasan',
    worldMapLockedTitle: 'Bilinməyən Qaranlıq Ada',
    worldMapLockedDesc: 'Bu ada hələ kəşf olunmadığı üçün xəritədə qara görünür.',
    worldMapMushroomName: 'Göbələk Evlər Adası',
    worldMapMushroomSub: 'Yaşam Qəsəbəsi · Sahil · Yüksək Təpə',
    worldMapMushroomDesc: 'Göbələk evləri, taxta yolları, konsert meydanı və qızılı çimərliyi ilə ilk kəşf edilən ada.',
    worldMapMeadowName: 'Dənizçilər Çayırı',
    worldMapMeadowSub: 'Böyük Liman · 5 Məhəllə · Yaylalar',
    worldMapMeadowDesc: 'Uzun taxta körpüsü, 5 daş küçəli məhəlləsi, dükanları və yaşıl yaylaları ilə sahil şəhəri.',
    worldMapForestName: 'Pıçıldayan Meşə',
    worldMapForestSub: 'Bataqlıqlar · 6 Çadır Ev · Nəhəng Ağac Qülləsi',
    worldMapForestDesc: 'Sıx meşənin altındakı dar cığırların 6 yuvarlaq çadır evə və nəhəng ağac qülləsinə apardığı sirli ada.',
    worldMapLegendActive: 'Kəşf Edilmiş Ada',
    worldMapLegendLocked: 'Kəşf Edilməmiş (Qara)',
    mapRepairHouse: 'Təmirdəki Dağ Evi',
  },
  roles: {
    villager: 'Arı Sakini',
    barista: 'Kafe Baristası',
    tailor: 'Butik Dizayneri',
    blacksmith: 'Dəmirçi Ustası',
    greengrocer: 'Manav Ustası',
  },
  npcDialogues: TR_BUNDLE.npcDialogues,
  npcPairChats: [
    {
      textA: 'Bu gün dəniz çox sakitdir, balıqçı qayıqları bol ovla qayıdacaq!',
      textB: 'Elədir! Axşam da meydandakı konsertdə görüşərik.',
    },
    {
      textA: 'Göbələk Kafenin təzə limonadı doğrudan da əla olub.',
      textB: 'Razıyam, az sonra sahildə günəşlənəndə bir stəkan içək!',
    },
    {
      textA: 'Təpədən gələn qonağımız Valatine qəsəbəmizə sevinc gətirdi.',
      textB: 'Mütləq! Ümid edirəm Kaeli tapana qədər özünü evindəki kimi hiss edər.',
    },
    {
      textA: 'Sahildəki qağayılar bu gün çox cəlddir, yaxınlaşan kimi uçurlar!',
      textB: 'Günəşli havada sahil boyu süzməyi sevirlər.',
    },
  ],
  vendorChats: {
    cafe: [
      {
        textA: 'Sabahın xeyir Şəkər! Təzə qəhvə ətri bütün meydanı bürüyüb.',
        textB: 'Nuş olsun! Yanında sərin bir limonad da verimmi?',
      },
      {
        textA: 'Şəkər, sahil mehindən sonra isti bir fincan qəhvə yaxşı gedər.',
        textB: 'Dərhal hazırlayıram, istədiyin masaya keçib dincələ bilərsən!',
      },
    ],
    shop: [
      {
        textA: 'Salam İpək! Vitrindəki Mərcan Yaylıq paltar çox zərif görünür.',
        textB: 'Təşəkkür edirəm! Sahildən tapılan tək dəniz qabığı ilə tikməyə hazıram!',
      },
      {
        textA: 'İpək, bu rəngli parçaları haradan tapırsan? Hamısı günəş kimi parlayır.',
        textB: 'Qəsəbəmizin çiçəklərindən və dəniz qabıqlarından ilham alıram!',
      },
    ],
  },
};

const EN_BUNDLE: LocaleBundle = {
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'Choose language for the game',
  bootGraphics: {
    title: 'Select graphics',
    subtitle: 'Choose the visual preset that fits your device before entering the world',
    previewLabel: 'Visual Comparison',
    backToLanguage: 'Change Language',
    confirmBtn: 'Continue',
    lowTitle: 'Low',
    lowDesc: 'Pixelated look, mountains, character, and lowest-resolution textures only',
    mediumTitle: 'Medium',
    mediumDesc: 'Sparse vegetation, smooth foreground with softly blurred distant scenery',
    highTitle: 'High',
    highDesc: 'Crystal-clear horizon, luminous character, detailed textures, and wildflowers',
    ultraTitle: 'Ultra RTX',
    ultraDesc: 'Sunlight RTX rays, golden radiance, fluttering insects, and lush flowers',
  },
  tapToStart: 'Tap to start',
  landscapeHint: 'Landscape orientation recommended',
  offlineMode: 'Offline mode',
  chapter1: 'Chapter 1',
  chapterTown: 'Life Town',
  chapterMeadowTitle: "Sailors' Meadow",
  chapterMeadowSub: 'New Connections',
  chapterForestTitle: 'Whispering Forest',
  chapterForestSub: 'Chapter 2',
  zones: {
    'Gökyüzü Teknesi': 'Sky Boat',
    'Ufak Ada': 'Small Island',
    'Yüksek Tepe': 'High Hill',
    'Yaşam Kasabası': 'Life Town',
    'Yaşam Sahili': 'Life Shore',
    'Denizciler Çayırı': "Sailors' Meadow",
    'Fısıldayan Orman': 'Whispering Forest',
  },
  objectives: {
    title: 'Enter the game to begin your journey',
    intro: 'Witness the voyage in the sky and the sudden storm',
    island_wake: 'Valatine is waking up...',
    door_discovery: 'Inspect the mysterious glass door...',
    hilltop_arrival: 'Look out over Life Shore and the village from the hilltop...',
    island: 'Head toward the eastern shore of the island',
    open_world: 'Explore Life Town · Cafe, Boutique, Harbor, and Shore await',
    sailor_meadow: "Ask the town greengrocer about the old man and explore Sailors' Meadow shops",
    whispering_forest: 'Explore the trails, swamps, round huts, and colossal treehouse lookout in Whispering Forest',
  },
  story: {
    narrator: 'Narrator',
    valatine: 'Meryem',
    kael: 'Kael',
    prologueTitle: 'Sky Voyage',
    prologueText: 'Aboard the flying boat gliding above the clouds, Valatine and Kael traveled happily hand in hand.',
    valatineBoatAsk: 'Are we almost home, darling?',
    kaelBoatReply: 'Not far now, my love—we will be home soon.',
    stormTitle: 'Sudden Wind!',
    stormWarn: 'Hold tight! I won’t let go of your hand!',
    fallTitle: 'Falling',
    fallScream: 'Ahhhhh! Ahhhhh!',
    wakeTitle: 'Awakening',
    wakeAsk: 'Where am I? Darling, where are you?',
    resolveTitle: 'Determination',
    resolveText: 'I have to find him!',
    aloneIslandTitle: 'Lonely Island',
    aloneIslandText: 'What happened on this deserted island? I must head toward the eastern shore to find Kael.',
    doorShockTitle: 'Astonishment',
    doorShockText: 'What is that? A door? On an island like this—where did it come from?',
    thresholdTitle: 'Threshold',
    thresholdText: 'As soon as you step through the glass door, the silence of the island fades behind...',
    highHillTitle: 'High Hill',
    wow: 'Whoa...',
    townArrivalTitle: 'Life Shore & Life Town',
    townArrivalText: 'Below stretch palm trees, Life Shore, giant mushroom houses, the concert plaza, and the grand bee monument!',
    townWelcomeTitle: 'Life Town & Life Shore',
    townWelcomeText: 'Descend the winding wooden stairs to explore the town. Chat with Bee-folk, order drinks at Mushroom Cafe, and try outfits at the Boutique!',
    undoTitle: 'Position Restored',
    undoIslandText: 'Returned to the starting shore on the island.',
    undoOpenText: 'Returned to your last safe spot.',
    coffeeTitle: 'Fresh Coffee',
    coffeeText: 'You sip your warm coffee as its aroma drifts across town.',
    lemonadeTitle: 'Iced Lemonade',
    lemonadeText: 'Chilled lemonade refreshes you in the sunny coastal breeze!',
    teaTitle: 'Hot Tea',
    teaText: 'Warm brewed tea in a classic tulip glass pairs wonderfully with the sea breeze!',
    fruitAteTitle: 'Fresh Fruit Snack',
    fruitAteText: (name) => `You enjoy eating a fresh, juicy ${name} straight from the stand!`,
    needFruitShellText: (price, owned) => `Collect ${price} seashell to buy this fruit! (Owned: ${owned})`,
    needSwordShellText: (price, owned) => `You need ${price} seashells for this tool! (Owned: ${owned})`,
    swordBoughtText: (name) => `You bought ${name} and equipped it!`,
    swordEquippedText: (name) => `You equipped ${name}!`,
    swordUnequippedText: 'You stowed your tool.',
    needShellTitle: 'Seashell Needed',
    needShellText: (price, owned) => `Collect ${price} seashell from the beach to unlock this outfit! (Owned: ${owned})`,
    needGoldTitle: 'Gold Needed',
    needGoldText: (price, owned) => `You need ${price} Gold to unlock this Special outfit! (Owned: ${owned})`,
    goldShardsEarnedText: (added, totalShards) => `3 side quests completed! Earned +${added} Gold Shard (Total: ${totalShards}/5). Forge 5 shards into 1 Gold at the Blacksmith!`,
    goldShardMergedText: (goldTotal, shardsLeft) => `Merged 5 Gold Shards into +1 Gold! (Gold: ${goldTotal} · Shards left: ${shardsLeft}).`,
    outfitBoughtText: (name) => `You unlocked and equipped ${name}!`,
    outfitEquippedText: (name) => `You equipped ${name}! Looking wonderful in Life Town.`,
    shellFoundTitle: 'Seashell Found!',
    shellFoundText: (total) => `Picked up 1 seashell (Total: ${total}). Visit Life Boutique for a new outfit!`,
    seatedCafeText: 'You took a seat. Feel free to order coffee or iced lemonade.',
    busySeatTitle: 'Seat Occupied',
    busySeatText: 'A Bee-folk resident is resting here right now!',
    benchPermAsk: (name) => `Hello ${name}, may I sit next to you?`,
    benchPermGranted: () => 'Of course, Valatine! Come sit right beside me!',
    benchSitBeside: (name) => `You sat beside ${name} to enjoy the coastal view together.`,
    sailorBusy: (name) => `${name}: Out at sea catching fresh fish, Valatine!`,
    inHomeBusy: (name) => `${name}: Coming back outside soon—see you by the door!`,
    swimLimitTitle: 'Swimming Boundary',
    swimLimitText: 'You cannot swim out beyond the safety buoys into the open ocean.',
    regionLimitTitle: 'Region Boundary',
    regionLimitText: 'You have reached the border of Sailor’s Meadow and cannot go any further.',
    beachGirlName: 'Mysterious Girl',
    beachGirlSpotTitle: 'Someone on the Beach!',
    beachGirlSpotText: 'Wait… who is that turquoise-haired girl with the striped bow down on the shore?',
    beachGirlFleeTitle: 'She’s Running Away!',
    beachGirlFleeText: 'As soon as she saw me, she bolted down the coast! Why is she running from me?',
    beachGirlAgainText: 'She’s dashing away again! Who is she?',
    miyaName: 'Miya',
    miyaAttackTitle: 'Seagull Ambush!',
    miyaAttackText: 'Help! These seagulls surrounded me and won’t back off!',
    miyaGullChaseProgress: (done, total) => `Chase away the seagulls attacking Miya! (${done}/${total})`,
    miyaRescueThanks: 'Thank you so much! They nearly took my things… Who are you, and how did you get here?',
    explainingBlackText: 'You tell her everything...',
    miyaAmazedText: 'Whoa! You really came here like that?! I know someone who can help you, but let me show you our town first! By the way, I’m Miya—what’s your name?',
    miyaNiceToMeet: (name) => `Nice to meet you, ${name}! Come follow me, let me show you around Life Town!`,
    tourHarborText: 'This is Life Shore and our harbor! Our Bee-folk friends sail out from here.',
    tourHousesText: 'These cozy mushroom houses are home to our neighbors, and that’s our tailor boutique!',
    tourMonumentText: 'And this is the heart of town: the Grand Bee Plaza! Now let’s head to my favorite place—the concert stage!',
    tourConcertHeadingText: 'Here’s our concert plaza! Everyone sings together here in the evenings…',
    beesSpotMiyaTitle: 'Bee Villagers',
    beesSpotMiyaText: 'Miya! Everyone, Miya is here!',
    miyaCandyHugTitle: 'Warm Reunion',
    miyaCandyHugText: 'Miya hugs and kisses her Bee-folk friends and shares colorful candies with everyone!',
    miyaWalkAwayThirsty: 'Aren’t they sweet… Hey, are you thirsty? Remember: eating fills your hunger bar so you can run fast and jump, and drinking fills your thirst bar so your view doesn’t get blurry! Let’s head to the cafe for lemonade!',
    miyaCafeArriveTitle: 'Mushroom Cafe',
    miyaCafeArriveText: 'We’re at Mushroom Cafe! Interact here or order Iced Lemonade from the Cafe Menu!',
    miyaLemonadeToast: (name) => `Ahhh, ice-cold lemonade really hits the spot, ${name}! Now you know our town and friends.`,
    mikeName: 'Captain Mike',
    mikeRole: 'Grand Ship Captain',
    miyaSpotMikeText: 'Oh, look! Captain Mike is here! His big ship is pulling into the harbor—let’s head to the shore!',
    mikeWalkToShoreObjective: 'Walk down to Life Harbor Pier with Miya — Captain Mike’s ship is docking!',
    mikeHugTitle: 'Harbor Reunion',
    mikeHugText: 'Captain Mike steps ashore and shares a warm hug with Miya!',
    miyaIntroduceToMike: (name) =>
      `Captain Mike, meet my new friend ${name}! They fell from the sky during a storm and are looking for a way to reach the other islands.`,
    mikeDealOffer:
      'I understand you somehow ended up here. I can sail you to the other islands, but first you must help me with a few tasks!',
    playerAcceptDeal: 'Deal, Captain Mike! Tell me what needs doing and I’ll help right away!',
    mikeQuestsStart:
      'That’s the spirit! We just have 3 quick tasks before setting sail. Let’s start with the first!',
    mikeQuestCompleteStep: (done, total, title) =>
      `Task ${done}/${total} complete: ${title}! On to the next job!`,
    mikeAllDoneTitle: 'The Grand Ship Is Ready!',
    mikeAllDoneText: (name) =>
      `Well done, ${name}! You finished all 3 tasks! Come aboard now—let’s sail to Sailors’ Meadow!`,
    mikeDeliverToCaptain: 'Coffee ready! Now bring it to Captain Mike down at the harbor.',
    sailToMeadowLabel: "Board Ship · Sailors' Meadow",
    sailToMeadowSub: 'Set sail with Captain Mike to the new island',
    meadowArrivalTitle: "Sailors' Meadow",
    meadowArrivalText:
      "Good luck, new girl! I can't sail beyond these waters, but there's an old man in this town who comes down now and then to pick up things from the greengrocer. If you find him, maybe he can help you. I don't know his name myself, but I'm sure the town greengrocer knows—ask him. Good luck!",
    meadowTourHarbor:
      "Look out over Sailors' Meadow's sweeping wooden pier and bustling harbor fleet!",
    meadowTourHouses:
      'Down below, cozy neighborhood homes line the five cobblestone districts.',
    meadowTourHillHouse:
      'At the top of the winding woodland road stands a hillside cottage under repair!',
    meadowTourCafe:
      'Harbor Cafe: You can grab fresh coffee, iced lemonade, or hot tea and relax by the seaside!',
    meadowTourRestaurant:
      'Sailor Restaurant: You can visit for warm baked bread and coastal seafood dishes!',
    meadowTourMarket:
      "Greengrocer & Market: You can buy fresh fruit and ask the greengrocer about the old man Captain Mike mentioned!",
    meadowTourLocksmith:
      'Master Locksmith: You can stop by the workshop whenever you need keys or lock craft!',
    meadowTourClothing:
      'Meadow Clothing Shop: You can try on and wear colorful outfits, hats, bags, and shoes!',
    meadowTourBlacksmith:
      'Blacksmith Forge: You can browse and equip fine sailor blades forged on the anvil!',
    meadowWelcomeText:
      'Minimap unlocked! You can now use the radar map to find the greengrocer and explore all town shops!',
    waiterTakeOrder: (dishName) =>
      `I have your order for ${dishName}! Taking it straight to the kitchen now.`,
    waiterServeEnjoy: 'Enjoy your meal.',
    airshipBlackThreeHours: '3 hours later...',
    airshipMikeJumpIn: 'Come on, what are you waiting for? Hop aboard!',
    airshipEngineOverheat: 'Oh no! The engine is overheating—hold tight, kid!',
    forestInjuredOldBee:
      'This is the Whispering Forest... It is a dangerous place. I got hurt at the worst moment. Ahead lives a human named Otto in a treehouse—find him, he can help us. Oh, and take this lantern to light your path. Watch out for Tettiras and the forest tribe; they are not friendly at all...',
    mikeQuests: [
      {
        title: "Tie the Ship's Mooring Ropes",
        desc: 'Walk to the 2 pier bollards and tie the ship’s mooring lines tightly.',
        target: 2,
        promptLabel: 'Tie Mooring Rope',
      },
      {
        title: 'Bring Coffee to Mike',
        desc: 'Pick up fresh hot coffee from Mushroom Cafe counter and bring it to Captain Mike.',
        target: 2,
        promptLabel: 'Get / Deliver Coffee',
      },
      {
        title: 'Shoo the Seagull Beside Mike',
        desc: 'Chase off the cheeky seagull standing right next to Captain Mike on the shore!',
        target: 1,
        promptLabel: 'Shoo Seagull',
      },
    ],
  },
  hud: {
    infoTitle: 'Game Info',
    objectiveLabel: 'Objective',
    nearbyInteractLabel: 'Nearby Action (E)',
    nearbyChatHeader: 'Nearby Chat',
    skipScene: 'Skip Animation',
    hideControls: 'Hide Controls',
    showControls: 'Show Controls',
    mute: 'Mute Audio',
    unmute: 'Unmute Audio',
    settings: 'Settings',
    close: 'Close',
    collectedShells: 'Collected Seashells',
    analogLabel: 'Movement Stick',
    rotateLeft: 'Rotate Camera Left',
    rotateRight: 'Rotate Camera Right',
    zoomIn: 'Zoom Camera In',
    zoomOut: 'Zoom Camera Out',
    jumpTown: 'Jump to Life Town',
    jump: 'Jump',
    sitOrderBtn: 'Order Drink',
    standUpBtn: 'Stand Up',
    standUpTableBtn: 'Leave Table',
    openFoodMenuBtn: 'Open Menu',
    preparingOrderBadge: 'Preparing your meal in the kitchen...',
    eatMealBtn: 'Eat Meal',
    sipDrinkBtn: 'Sip Drink',
    endingTitle: 'Reunion in the Sky',
    endingText: 'With Valatine’s new friends cheering, Kael’s flying boat returns across the horizon.',
    exploreTown: 'Explore Town',
    playAgain: 'Play Again',
    webglError: 'Could not start 3D scene',
    nameModalTitle: 'What Is Your Name?',
    nameModalDesc: 'Miya asks for your name. Choose a name for your character:',
    nameModalPlaceholder: 'Enter your name...',
    nameModalConfirm: 'Confirm',
    questBadgeLabel: (num, total) => `Captain Mike Quest ${num}/${total}`,
    questAllCompleteLabel: 'Captain Mike · All 10 Quests Complete!',
    questBoardTitle: 'Quest Board',
    questBoardTooltip: 'Quest Board (G)',
    questBoardMainLabel: 'Main Story',
    questBoardEmpty: 'No active quests right now.',
    sideQuestBadge: 'Side Quest',
    sideQuestShardHint: (done, total) => `${done}/${total} Gold Shard`,
    sideQuestDoneText: (title, shells, rem) => `Side Quest Done: ${title}! +${shells} Seashells · Gold Shard: ${rem}/3`,
    sideQuests: {
      ow_shells: { title: 'Shoreline Shells', desc: 'Collect 3 seashells from the town or beach.' },
      ow_npcs: { title: 'Town Greetings', desc: 'Talk with 3 Bee villagers around Life Town.' },
      ow_cafe: { title: 'Mushroom Cafe Break', desc: 'Order 1 refreshing drink at Mushroom Cafe.' },
      sm_apples: { title: 'Orchard Apple Harvest', desc: 'Gather 3 apples from trees or the market.' },
      sm_residents: { title: 'Meadow Neighbors', desc: 'Chat with 3 residents in Sailors’ Meadow.' },
      sm_shells: { title: 'Meadow Coast Shells', desc: 'Collect 3 seashells along the Meadow shore.' },
      sm_wood_crate: { title: 'Timber or Crate', desc: 'Chop 1 tree or smash 1 wooden crate.' },
      wf_shells: { title: 'Mushroom Shells', desc: 'Pick up 3 seashell clusters beside glowing mushrooms.' },
      wf_tettira: { title: 'Tettira Patrol', desc: 'Defeat 2 Tettiras or their nests in the forest.' },
      wf_wood: { title: 'Forest Timber', desc: 'Chop 1 tree in Whispering Forest with an axe or saw.' },
    },
    installAppTitle: 'Install Game App (PWA)',
    installAppDesc: 'Install directly to your phone home screen for full-screen play.',
    installBtn: 'Install Game',
    minimapLockedHint: "Locked until you reach Sailors' Meadow",
    minimapUnlockedTitle: 'Minimap Unlocked!',
    hungerLabel: 'Hunger',
    thirstLabel: 'Thirst',
  },
  profileMenu: {
    buttonLabel: 'Character Menu',
    levelLabel: (level) => `Level ${level}`,
    storyProgressTitle: 'Story Progress',
    selectPortrait: 'Choose Character Face',
    charValatine: 'Meryem',
    charKael: 'Huri',
    charMiya: 'Miya',
    charMike: 'Captain Mike',
    openSettings: 'Settings',
    activePortrait: 'Selected',
  },
  inventory: {
    buttonLabel: 'Inventory',
    title: 'Inventory',
    cameraName: 'Photo Camera',
    cameraDesc: 'Vintage walnut & brass bellows camera. Capture photos and videos!',
    equipBtn: 'Equip',
    unequipBtn: 'Put Away',
    equippedBadge: 'Held',
  },
  camera: {
    takePhoto: 'Take Photo',
    recordVideo: 'Record Video',
    stopVideo: 'Stop Rec',
    recLabel: 'REC',
    flipCamera: 'Flip Camera',
    selfieBadge: 'Selfie',
    worldBadge: 'World',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    posesBtn: 'Poses',
    saveGallery: 'Save to Gallery',
    savedGallery: 'Saved to Gallery!',
    discard: 'Discard',
    captureReadyTitle: 'Capture Ready',
    photoType: 'Photo',
    videoType: 'Video',
    closeCamera: 'Close Camera',
    droneMode: 'Drone Camera',
    droneUp: 'Drone Ascend',
    droneDown: 'Drone Descend',
    toolsMenu: 'Camera Menu',
    poses: {
      none: 'Normal',
      wave: 'Wave',
      peace: 'Peace',
      heart: 'Heart',
      hips: 'Hands on Hips',
      shy: 'Shy',
      star: 'Star',
    },
  },
  menus: {
    cafeTitle: 'Coastal Cafe',
    cafeDesc: 'Order fresh coffee, iced lemonade, or hot brewed tea right away.',
    coffee: 'Coffee',
    coffeeSub: 'Warm & Fresh',
    lemonade: 'Lemonade',
    lemonadeSub: 'Iced & Crisp',
    tea: 'Tea',
    teaSub: 'Hot & Brewed',
    shopTitle: 'Clothing Boutique',
    shopDesc: 'Try on dresses, hats, handbags, raincoats, socks, and shoes in front of the mirror and customize every color.',
    blacksmithTitle: "Blacksmith's Forge",
    blacksmithDesc: 'Buy and equip finely forged blades from Master Kaya.',
    marketTitle: 'Fresh Fruit Market',
    marketDesc: 'Pick orchard-fresh fruits from the greengrocer stand and eat right away!',
    equipped: 'Equipped',
    wear: 'Equip',
    eatFruit: 'Buy & Eat',
    unequipSword: 'Sheathe Sword',
    shellUnit: 'Seashell',
    goldUnit: 'Gold',
    goldShardsLabel: 'Gold Shard',
    mergeGoldShardsTitle: 'Combine Gold Shards',
    mergeGoldShardsDesc: 'Forge 5 Gold Shards into 1 Gold.',
    mergeGoldShardsBtn: 'Craft',
    outfits: {
      classic: 'Classic Tunic Set',
      princess: 'Ruffled Princess Dress',
      hoodie_skirt: 'Star Hoodie & Pleated Skirt',
      academy: 'Academy Blouse & Plaid Skirt',
      gothic: 'Gothic Corset Ribbon Dress',
      beach: 'Coastal Tie Halter Set',
      sweater_plaid: 'Knit Sweater & Plaid Skirt',
      special_thatskyturki: 'ThatSkyTurki Special',
      special_crimson_mechanic: 'Crimson Mechanic Special',
      coral: 'Coral Summer',
      emerald: 'Emerald Coast',
      honey: 'Honey Blossom',
      lavender: 'Lavender Town',
    },
    hats: {
      none: 'No Hat',
      pink_floral_sunhat: 'Pink Floral Sunhat',
      cream_plaid_beret: 'Cream Plaid-Bow Beret',
      kitty_beanie: 'Kitty Ears Beanie',
      star_witch_hat: 'Starry Witch Hat',
      sunflower_straw_hat: 'Sunflower Straw Hat',
      bear_plush_hat: 'Fluffy Bear Ear Hat',
    },
    bags: {
      none: 'No Bag',
      pink_bunny_bag: 'Pink Bunny Charm Bag',
      cream_kitty_bag: 'Cream Kitty Handbag',
      lavender_star_bag: 'Lavender Star Purse',
      bear_plaid_bag: 'Teddy Plaid Handbag',
      gothic_cross_bag: 'Black Gothic Handbag',
    },
    raincoats: {
      none: 'No Raincoat',
      bunny_pink: 'Pink Bunny Raincoat',
      kitty_white: 'White Kitty Raincoat',
      star_lavender: 'Lavender Star Raincoat',
      gothic_bear: 'Black Bear Raincoat',
      bee_yellow: 'Honey Bee Raincoat',
      frog_mint: 'Mint Frog Raincoat',
    },
    socks: {
      none: 'No Socks',
      white_pink_bow: 'Pink Ribbon Ruffle Socks',
      pink_kitty_stripe: 'Pink Striped Kitty Socks',
      black_garter_heart: 'Black Garter Heart Socks',
      cream_blue_pom: 'Blue Bow Pompom Socks',
      lavender_lace_up: 'Lavender Lace-Up Socks',
      bear_paw_cream: 'Bear Paw Print Socks',
    },
    shoes: {
      classic: 'Barefoot',
      pink_mary_jane: 'Pink Heart Platform Shoes',
      white_star_boots: 'White Star Buckle Boots',
      black_gothic_boots: 'Black Gothic Platform Boots',
      lavender_flower_platform: 'Lavender Floral Platforms',
      bear_paw_sneakers: 'Teddy Bear Sneakers',
      sky_winged_platform: 'Sky Winged Platforms',
    },
    wardrobeTabs: {
      outfits: 'Dresses',
      special: 'Special',
      hats: 'Hats',
      bags: 'Bags',
      raincoats: 'Raincoats',
      socks: 'Socks',
      shoes: 'Shoes',
      colors: 'Colors',
    },
    colorSectionTitle: 'Color Customizer',
    colorSectionDesc: 'Pick any garment category below and customize its color live.',
    colorSlotLabels: {
      outfit: 'Dress / Outfit',
      hat: 'Hat',
      bag: 'Handbag',
      raincoat: 'Raincoat',
      socks: 'Socks',
      shoes: 'Shoes',
    },
    customColorLabel: 'Custom Color',
    resetColor: 'Reset Color',
    resetAllColors: 'Reset All Colors',
    turnLeft: 'Turn Left',
    turnRight: 'Turn Right',
    swords: {
      wood_axe: "Woodcutter's Axe",
      hunting_spear: 'Hunting Spear',
      hand_saw: 'Hand Saw',
      baseball_bat: 'Spiked Baseball Bat',
      pipe_wrench: 'Red-Black Pipe Wrench',
    },
    fruits: {
      apple: 'Crisp Red Apple',
      orange: 'Sweet Sun Orange',
      pear: 'Honey Pear',
      plum: 'Highland Plum',
    },
    restaurantTitle: "Sailors' Tavern Menu",
    restaurantDesc: 'Pick a dish from the table menu book and ring the bell to summon your waiter!',
    dishes: {
      stew: { name: 'Beef Stew', desc: 'Slow-cooked savory meat & veggies' },
      bread: { name: 'Artisan Bread', desc: 'Warm stone-baked country loaf' },
      meat_pie: { name: 'Meat Pie', desc: 'Golden lattice pastry meat pie' },
      soup: { name: 'Creamy Soup', desc: 'Steaming garden vegetable soup' },
      frothy_ale: { name: 'Frothy Mug', desc: 'Chilled foam tavern brew' },
      steak: { name: 'Grilled Steak', desc: 'Seared cut with roasted potatoes' },
      salad: { name: 'Fresh Salad', desc: 'Crisp greens, tomato & red onion' },
      berry_cake: { name: 'Berry Cake', desc: 'Layered cake with cream & berries' },
      roast_chicken: { name: 'Roast Chicken', desc: 'Whole herb-roasted golden chicken' },
      pancakes: { name: 'Honey Pancakes', desc: 'Golden stack with butter & berries' },
    },
    locksmithTitle: 'Locksmith Key Workshop',
    locksmithDesc: 'Specify exact key dimensions for your home lock and have the master smith forge your custom key!',
    keyDoorLabel: 'Home / Door Label',
    keyDoorPlaceholder: 'e.g. My Home · Front Door',
    keyDefaultDoor: 'My Home · Main Door',
    keyLengthLabel: 'Key Length (mm)',
    keyThicknessLabel: 'Blade Thickness (mm)',
    keyCutDepthLabel: 'Bitting Cut Depth (mm)',
    keyPinsLabel: 'Pin / Teeth Count',
    keyMaterialLabel: 'Key Alloy',
    keyMaterials: {
      brass: 'Warm Brass',
      steel: 'Hardened Steel',
      silver: 'Silver Alloy',
      gold: 'Gold Plated',
    },
    craftKeyBtn: 'Forge House Key',
    craftedKeysTitle: 'Your Crafted House Keys',
    keyCraftedSuccess: (door, len, thick, cut, pins) =>
      `Crafted ${door} key (${len} mm length, ${thick} mm blade, ${cut} mm cut depth, ${pins} pins)!`,
  },
  prompts: {
    beeVillagerSub: 'Bee Villager',
    talkTo: (name) => `Talk to ${name}`,
    baristaSub: 'Barista · Chat & Order',
    tailorSub: 'Tailor · Chat & Outfits',
    cafeMenuLabel: 'Cafe Menu',
    cafeMenuSub: 'Order Coffee, Lemonade or Tea',
    cafeStoryText: 'Order fresh coffee, iced lemonade, or hot tea right at the counter!',
    cafeTableSit: 'Sit at Cafe Table',
    cafeStoolSit: 'Sit on Cafe Stool',
    cafeSeatSub: 'Order drinks while seated',
    cafeTableText: 'You can order coffee, lemonade, or tea from your table.',
    cafeStoolText: 'You sat down inside the cozy cafe.',
    shopLookLabel: 'Browse Boutique',
    shopLookSub: 'Buy & try new outfits',
    shopStoryText: 'Pick any vibrant outfit inside the boutique and wear it right away!',
    shopRackLabel: 'Inspect Clothing Rack',
    shopRackSub: 'Buy outfits',
    shopRackText: 'Check out our sunny coastal town styles!',
    blacksmithLabel: 'Blacksmith Forge',
    blacksmithSub: 'Buy & equip swords',
    marketLabel: 'Fruit Market Stand',
    marketSub: 'Buy & eat fresh fruits',
    mailboxLabel: (name) => `Mailbox: ${name}`,
    mailboxSub: 'Read nameplate',
    mailboxTitle: (name) => `${name}’s Mushroom House`,
    mailboxText: (name) => `The carved wooden nameplate on the mailbox reads "${name}".`,
    concertBenchLabel: 'Sit at Concert Bench',
    concertBenchSub: 'Watch the stage',
    concertTitle: 'Concert Plaza',
    concertText: 'You sat down on the wooden bench to enjoy the live village concert.',
    benchLabel: 'Sit on Bench',
    benchSub: 'Rest & watch the view',
    benchTitle: 'Wooden Bench',
    benchText: 'You paused for a breather in the sea breeze.',
    askSitLabel: 'Ask to Sit Beside',
    askSitSub: (name) => `${name} is sitting · Ask permission`,
    sitBesideLabel: 'Sit Beside',
    sitBesideSub: (name) => `${name} agreed · Sit together`,
    shellCollectLabel: 'Collect Seashell',
    shellCollectSub: 'Used to buy boutique outfits',
    shellCollectStory: 'Found a shiny seashell! Trade 1 seashell at Life Boutique for a new outfit.',
    doorLabel: 'Open Door',
    doorSub: 'Cross to Life Shore',
    restaurantEnterLabel: 'Enter Restaurant',
    restaurantEnterSub: "Sailors' Tavern · Warm Interior",
    restaurantExitLabel: 'Exit Restaurant',
    restaurantExitSub: "Return to Sailors' Meadow",
    restaurantSeatLabel: 'Sit at Table',
    restaurantBarstoolLabel: 'Sit at Barstool',
    restaurantSeatSub: 'Enjoy warm tavern dishes & drinks',
    kitchenDoorLabel: 'Kitchen Door',
    kitchenDoorSub: 'Staff access only',
    kitchenStaffOnly: 'Only waiters and chefs may enter the kitchen.',
    cafeEnterLabel: 'Enter Cafe',
    cafeEnterSub: 'Harbor Cafe · Warm Coffee & Tea',
    cafeExitLabel: 'Exit Cafe',
    cafeExitSub: "Return to Sailors' Meadow",
    cafeSeatLabel: 'Sit at Cafe Table',
    cafeStoolLabel: 'Sit at Coffee Barstool',
    cafeCoffeeTeaSub: 'Order fresh coffee or brewed tea',
    cafeCoffeeTeaDesc: 'Order freshly brewed coffee or hot tea at Harbor Cafe.',
  },
  settings: {
    title: 'Settings',
    tabSettings: 'SETTINGS',
    tabGraphics: 'GRAPHICS',
    tabControls: 'CONTROLS',
    tabSaves: 'GAME SAVES',
    tabCheats: 'GAME CHEATS',
    languageLabel: 'Game Language',
    soundStatus: 'Audio',
    muted: 'Muted',
    on: 'On',
    off: 'Off',
    volume: 'Volume',
    cameraSens: 'Camera Sensitivity',
    touchControls: 'Virtual Touch Controls',
    dayNightCycle: 'Day / Night Cycle',
    dayNightCycleHint: 'When off, the world stays in bright sunny afternoon.',
    minimapHud: 'Minimap HUD (Top-Left)',
    minimapHudHint: 'Show or hide the circular radar map on the game screen.',
    show: 'Show',
    hide: 'Hidden',
    graphicsQuality: 'Graphics Quality',
    graphicsPreset: 'Graphics Preset',
    presetCustom: 'Custom',
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    ultra: 'Ultra RTX',
    lowBatteryHint: 'Select a preset or customize any option below to switch to Custom.',
    grassDetailLabel: 'Graphics Settings',
    grassDetailLow: 'Low — Pixelated look, mountains, character & lowest-res textures',
    grassDetailMedium: 'Medium — Sparse vegetation & softly blurred distant scenery',
    grassDetailHigh: 'High — Clear distant view, luminous character, textures & flowers',
    grassDetailExtra: 'Ultra RTX — Sunlight RTX rays, fluttering insects & lush flowers',
    motionBlurLabel: 'Motion Blur',
    motionBlurHint: 'Adds smooth directional blur when sprinting or turning camera.',
    sunRaysLabel: 'Sunlight (RTX)',
    sunRaysHint: 'Enables radiant sky sun, volumetric god-rays, and warm RTX solar bloom.',
    shadowQualityLabel: 'Shadow Quality',
    shadowOff: 'Off',
    fogLabel: 'Fog',
    fogHint: 'Atmospheric depth mist across distant islands and horizon.',
    npcDensityLabel: 'NPC Density',
    npcDensityHint: 'Controls active Bee-Folk villagers and seagulls.',
    npcLowDesc: 'Low (7 Bees · 4 Gulls)',
    npcMediumDesc: 'Medium (10 Bees · 10 Gulls)',
    npcHighDesc: 'High (20 Bees · 14 Gulls)',
    terrainTexturesLabel: 'Soil, Sand & Rock Textures',
    terrainTexturesHint: 'Toggles surface textures for soil, beach sand, and rocks.',
    rainEffectsLabel: 'Raindrops & Puddles',
    rainEffectsHint: 'Toggles rain puddle formation and raindrop splash ripples on surfaces.',
    fpsLimitLabel: 'FPS Limit',
    fpsLimitHint: 'Caps frame rate to 30 FPS (battery saver) or 60 FPS (smooth).',
    fps30Label: '30 FPS',
    fps60Label: '60 FPS',
    disableRainLabel: 'Disable Rain',
    disableRainHint: 'When enabled, completely stops rainfall across all regions.',
    actionsTitle: 'Game Saves & Actions',
    gameTabDesc: 'Save progress, load a previous save, or restart from the beginning.',
    savesTitle: 'Game Saves',
    savesDesc: 'Save your current progress, load a saved game, or restart the adventure.',
    saveGame: 'Save Game',
    loadGame: 'Load Save',
    restart: 'Restart Game',
    cheatsTitle: 'Game Cheats',
    cheatsDesc: 'Enter the cheat password to unlock teleports, weather, time, and moon controls.',
    cheatsPasswordLabel: 'Password',
    cheatsPasswordPlaceholder: 'Enter password...',
    cheatsUnlock: 'Unlock',
    cheatsWrongPassword: 'Incorrect password! Enter the valid cheat password.',
    cheatsUnlocked: 'Cheats Unlocked · Controls Ready',
    teleportMushroom: 'Teleport to Mushroom Houses Island',
    teleportMeadow: 'Teleport to Sailor’s Meadow',
    cheatWeatherTitle: 'Weather (Rain)',
    cheatRainStart: 'Start Rain',
    cheatRainStop: 'Stop Rain',
    cheatTimeTitle: 'Time of Day',
    cheatSunrise: 'Sunrise',
    cheatDay: 'Daytime',
    cheatSunset: 'Sunset',
    cheatNight: 'Night',
    cheatMoonTitle: 'Night Moon Mode',
    cheatMoonNone: 'No Moon',
    cheatMoonHalf: 'Half Moon',
    cheatMoonFull: 'Full Moon',
    cheatResourcesTitle: 'Add Resources (+1200)',
    cheatAddShells: '+1200 Seashells',
    cheatAddWood: '+1200 Wood',
    cheatAddTentFabric: '+1200 Tent Fabric',
    cheatAddGold: '+1200 Gold',
    cheatVitalsTitle: 'Survival Vitals',
    cheatNoThirst: 'No Thirst',
    cheatNoHunger: 'No Hunger',
    cheatToolsTitle: 'Grant Tools',
    cheatGiveAxe: 'Give Axe',
    cheatGiveSpear: 'Give Spear',
    cheatGiveSaw: 'Give Saw',
    saveSuccess: 'Game progress saved!',
    loadSuccess: 'Saved game restored!',
    noSaveFound: 'No saved game found yet.',
    undoPos: 'Reset Position',
    mainMenu: 'Main Menu',
    resetDefaults: 'Reset Settings',
    ok: 'Resume',
    controlsGuideTitle: 'Controls Guide (Mobile & PC)',
    mobileTitle: 'Mobile Controls',
    dragCam: 'Drag Screen · Camera',
    analogWalk: 'Stick · Move',
    interactShort: 'Interact',
    jumpShort: 'Jump',
    pcTitle: 'PC (Keyboard & Mouse)',
    moveLabel: 'Move',
    orArrows: 'or Arrow Keys',
    cameraLabel: 'Camera',
    mouseDrag: 'Drag Mouse',
    spaceKey: 'Space',
    jumpGlide: 'Jump / Glide',
    infoKey: 'Info',
    soundKey: 'Audio',
    settingsKey: 'Settings',
    mapTitle: 'Life Town & Shore Map',
    mapLegendPlayer: 'Meryem',
    mapLegendNpc: 'Bee Villager',
    mapLegendVendor: 'Shopkeeper',
    mapLegendLandmark: 'Landmark',
    mapHilltop: 'High Hill',
    mapTown: 'Life Town',
    mapBeach: 'Life Shore',
    mapHarbor: 'Harbor Pier',
    mapCafe: 'Mushroom Cafe',
    mapBoutique: 'Life Boutique',
    mapConcert: 'Concert Stage',
    mapMonument: 'Bee Monument',
    mapIslandHint: 'On Small Island — head toward the eastern glass door.',
    worldMapTitle: 'World Map',
    worldMapSubtitle: '7-Island Archipelago',
    worldMapOpenTooltip: 'Open World Map',
    worldMapIslandsStatus: '7 Islands · 2 Explored',
    worldMapUnlockedBadge: 'Explored',
    worldMapLockedBadge: 'Locked Region',
    worldMapCurrentBadge: 'Current Location',
    worldMapLockedTitle: 'Uncharted Dark Island',
    worldMapLockedDesc: 'This mysterious island lies shrouded in black shadow for now. Future journeys will lift the mist!',
    worldMapMushroomName: 'Mushroom Houses Island',
    worldMapMushroomSub: 'Life Town · Life Shore · High Hill',
    worldMapMushroomDesc: 'Lush mushroom homes, warm wooden paths, concert plaza, harbor pier, and sunlit golden shore.',
    worldMapMeadowName: 'Sailor’s Meadow',
    worldMapMeadowSub: 'Grand Harbor · 5 Neighborhoods · Highlands',
    worldMapMeadowDesc: 'Expansive port city with a long timber pier, 5 cobblestone quarters, bustling shops, ships, and green highlands.',
    worldMapForestName: 'Whispering Forest',
    worldMapForestSub: 'Swamps · 6 Round Huts · Giant Tree Tower',
    worldMapForestDesc: 'A vast emerald-canopy island with narrow trails linking murky swamps, 6 round tent huts, and a towering ancient treehouse lookout.',
    worldMapLegendActive: 'Explored Island',
    worldMapLegendLocked: 'Unexplored (Black)',
    mapRepairHouse: 'Mountain Cottage Under Repair',
  },
  roles: {
    villager: 'Bee Villager',
    barista: 'Cafe Barista',
    tailor: 'Boutique Designer',
    blacksmith: 'Master Blacksmith',
    greengrocer: 'Greengrocer',
  },
  npcDialogues: {
    Balca: [
      'Welcome, Valatine! Don’t the warm wooden boardwalks of Life Town feel peaceful?',
      'Grabbing fresh coffee at Mushroom Cafe and watching the harbor boats is the best morning!',
      'The grand bee statue in the square is our heart—we believe it watches over travelers from the sky.',
    ],
    Polen: [
      'Hi Valatine! Life Boutique has sunny dresses—just pick up 1 seashell on the shore!',
      'I’m planning to head down to the sand and sunbathe this afternoon.',
      'Everyone knocks on neighbors’ doors to chat here; you’ll never feel like a stranger.',
    ],
    Vızvız: [
      'Hey Valatine! We sail our fishing boats out from the pier—watch us from the dock!',
      'Sometimes we play beach ball by the shore; join us anytime.',
      'Nobody ever gets cold swimming here—the turquoise water stays warm and clear!',
    ],
    Mimoza: [
      'Hi sweetie! Your hair looks lovely in the breeze—you fit right in here.',
      'Gather colorful seashells on the beach and trade them at Life Boutique for bright outfits!',
      'Sweet melodies echo from the concert stage in the evenings!',
    ],
    Papatya: [
      'Hello Valatine! I’m Papatya—you probably saw my name on my mailbox.',
      'Mushroom Cafe’s iced lemonade is pure magic on a sunny day!',
      'I love resting on benches, watching the concert, and listening to seagulls.',
    ],
    Zefir: [
      'Lovely day, isn’t it? Soon I’ll take a boat out to sea to catch some fish.',
      'From the winding wooden hilltop stairs, our little town looks like a painting.',
      'I heard you’re searching for your friend from the sky—keep heart, your paths will cross again.',
    ],
    Kovan: [
      'Welcome Valatine! Our coastal tailor sews wonderful outfits for just 1 seashell.',
      'When the concert begins, we sit on the front benches and clap along!',
      'Palm shade and gliding seagulls bring so much joy to the shore.',
    ],
    Çiğdem: [
      'Hi Valatine! We played ball on the warm sand earlier—so much fun!',
      'Feel free to run right into the gentle turquoise waves whenever you want to swim.',
      'Check the mailbox in front of my mushroom house—we carved my name neatly on it!',
    ],
    Tarçın: [
      'Greetings traveler! Word is you arrived through a sky door on an island—how enchanting!',
      'Don’t forget to rest on the wooden benches; our town loves an unhurried pace.',
      'Follow the scent of roasted coffee and you’ll walk straight into Mushroom Cafe!',
    ],
    Şeker: [
      'Welcome to Mushroom Cafe, Valatine! Would you like fresh coffee or iced lemonade?',
      'You can order right here at the counter or while relaxing at any cafe table!',
    ],
    İpek: [
      'Welcome to Life Boutique, Valatine! Pick any outfit for just 1 seashell from the beach!',
      'Coral Summer, Honey Blossom, or Lavender Town—whichever you pick, you’ll wear it right away!',
    ],
  },
  npcPairChats: [
    {
      textA: 'The sea looks calm today—the fishing boats should have a great catch!',
      textB: 'True! Let’s meet at the town concert square later too.',
    },
    {
      textA: 'Mushroom Cafe’s chilled lemonade really hits the spot today.',
      textB: 'Agreed! Let’s grab a glass before heading down to sunbathe.',
    },
    {
      textA: 'Our visitor Valatine from the hilltop brings such warm energy to town.',
      textB: 'Indeed! Hope she feels right at home until she reunites with Kael.',
    },
    {
      textA: 'Those beach seagulls are quick—they fly straight up as soon as anyone walks close!',
      textB: 'They love soaring along the sunlit waves whenever startled.',
    },
  ],
  vendorChats: {
    cafe: [
      {
        textA: 'Morning Şeker! You can smell your fresh coffee across the entire square.',
        textB: 'Enjoy! Would you like an iced lemonade to go with the sea breeze?',
      },
      {
        textA: 'Şeker, a warm mug of coffee sounds perfect after strolling the pier.',
        textB: 'Coming right up—take a seat at any cozy table inside or out!',
      },
    ],
    shop: [
      {
        textA: 'Hi İpek! That Coral Summer dress in the display looks gorgeous.',
        textB: 'Thank you! Just bring a single seashell from the shore and it’s yours!',
      },
      {
        textA: 'İpek, where do you find such bright fabrics? Every stitch glows!',
        textB: 'I take inspiration from our coastal flowers and seashells!',
      },
    ],
  },
};

type VariantOverrides = Omit<
  Partial<LocaleBundle>,
  'menus' | 'story' | 'hud' | 'prompts' | 'settings' | 'roles' | 'zones' | 'objectives' | 'bootGraphics'
> & {
  presents?: string;
  chooseLanguage: string;
  bootGraphics?: Partial<LocaleBundle['bootGraphics']>;
  tapToStart: string;
  landscapeHint: string;
  offlineMode: string;
  chapter1: string;
  chapterTown: string;
  chapterMeadowTitle?: string;
  chapterMeadowSub?: string;
  chapterForestTitle?: string;
  chapterForestSub?: string;
  zones?: Partial<LocaleBundle['zones']>;
  objectives?: Partial<LocaleBundle['objectives']>;
  story?: Partial<LocaleBundle['story']>;
  hud?: Partial<LocaleBundle['hud']>;
  menus?: Partial<Omit<LocaleBundle['menus'], 'outfits' | 'swords' | 'fruits' | 'dishes'>> & {
    outfits?: Record<string, string>;
    swords?: Record<string, string>;
    fruits?: Record<string, string>;
    dishes?: Partial<LocaleBundle['menus']['dishes']>;
  };
  prompts?: Partial<LocaleBundle['prompts']>;
  settings?: Partial<LocaleBundle['settings']>;
  roles?: Partial<LocaleBundle['roles']>;
};

function makeVariantBundle(overrides: VariantOverrides): LocaleBundle {
  return {
    ...EN_BUNDLE,
    ...overrides,
    bootGraphics: { ...EN_BUNDLE.bootGraphics, ...(overrides.bootGraphics ?? {}) },
    zones: { ...EN_BUNDLE.zones, ...(overrides.zones ?? {}) },
    objectives: { ...EN_BUNDLE.objectives, ...(overrides.objectives ?? {}) },
    story: { ...EN_BUNDLE.story, ...(overrides.story ?? {}) },
    hud: { ...EN_BUNDLE.hud, ...(overrides.hud ?? {}) },
    inventory: { ...EN_BUNDLE.inventory, ...(overrides.inventory ?? {}) },
    camera: {
      ...EN_BUNDLE.camera,
      ...(overrides.camera ?? {}),
      poses: { ...EN_BUNDLE.camera.poses, ...(overrides.camera?.poses ?? {}) },
    },
    menus: {
      ...EN_BUNDLE.menus,
      ...(overrides.menus ?? {}),
      outfits: { ...EN_BUNDLE.menus.outfits, ...(overrides.menus?.outfits ?? {}) },
      hats: { ...EN_BUNDLE.menus.hats, ...(overrides.menus?.hats ?? {}) },
      bags: { ...EN_BUNDLE.menus.bags, ...(overrides.menus?.bags ?? {}) },
      raincoats: { ...EN_BUNDLE.menus.raincoats, ...(overrides.menus?.raincoats ?? {}) },
      socks: { ...EN_BUNDLE.menus.socks, ...(overrides.menus?.socks ?? {}) },
      shoes: { ...EN_BUNDLE.menus.shoes, ...(overrides.menus?.shoes ?? {}) },
      wardrobeTabs: { ...EN_BUNDLE.menus.wardrobeTabs, ...(overrides.menus?.wardrobeTabs ?? {}) },
      colorSlotLabels: { ...EN_BUNDLE.menus.colorSlotLabels, ...(overrides.menus?.colorSlotLabels ?? {}) },
      swords: { ...EN_BUNDLE.menus.swords, ...(overrides.menus?.swords ?? {}) },
      fruits: { ...EN_BUNDLE.menus.fruits, ...(overrides.menus?.fruits ?? {}) },
      dishes: { ...EN_BUNDLE.menus.dishes, ...(overrides.menus?.dishes ?? {}) },
    },
    prompts: { ...EN_BUNDLE.prompts, ...(overrides.prompts ?? {}) },
    settings: { ...EN_BUNDLE.settings, ...(overrides.settings ?? {}) },
    roles: { ...EN_BUNDLE.roles, ...(overrides.roles ?? {}) },
    npcDialogues: { ...EN_BUNDLE.npcDialogues, ...(overrides.npcDialogues ?? {}) },
    npcPairChats: overrides.npcPairChats ?? EN_BUNDLE.npcPairChats,
    vendorChats: overrides.vendorChats ?? EN_BUNDLE.vendorChats,
  };
}

const DE_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'Sprache für das Spiel wählen',
  tapToStart: 'Zum Starten tippen',
  landscapeHint: 'Querformat empfohlen',
  offlineMode: 'Offline-Modus',
  chapter1: 'Kapitel 1',
  chapterTown: 'Lebensstadt',
  chapterMeadowTitle: 'Seemannswiese',
  chapterMeadowSub: 'Neue Beziehungen',
  zones: {
    'Gökyüzü Teknesi': 'Himmelsboot',
    'Ufak Ada': 'Kleine Insel',
    'Yüksek Tepe': 'Hoher Hügel',
    'Yaşam Kasabası': 'Lebensstadt',
    'Yaşam Sahili': 'Lebensstrand',
    'Denizciler Çayırı': 'Seemannswiese',
  },
  objectives: {
    title: 'Tippe, um die Reise zu beginnen',
    intro: 'Erlebe die Himmelsreise und den plötzlichen Sturm',
    island_wake: 'Valatine wacht langsam auf...',
    door_discovery: 'Untersuche die geheimnisvolle Glastür...',
    hilltop_arrival: 'Blicke vom Hügel auf den Strand und das Dorf...',
    island: 'Gehe zur Ostküste der Insel',
    open_world: 'Erkunde Lebensstadt · Café, Boutique, Hafen und Strand',
    sailor_meadow: 'Erkunde die Seemannswiese · Hafen, 5 Viertel und Läden',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: 'Erzähler',
    prologueTitle: 'Himmelsreise',
    prologueText: 'Auf dem fliegenden Boot über den Wolken reisten Valatine und Kael glücklich Hand in Hand.',
    valatineBoatAsk: 'Sind wir bald zu Hause, Schatz?',
    kaelBoatReply: 'Nicht mehr weit, mein Herz – bald sind wir daheim.',
    stormTitle: 'Plötzlicher Sturm!',
    stormWarn: 'Halt dich fest! Ich lasse deine Hand nicht los!',
    fallTitle: 'Sturz',
    fallScream: 'Ahhhhh! Ahhhhh!',
    wakeTitle: 'Erwachen',
    wakeAsk: 'Wo bin ich? Schatz, wo bist du?',
    resolveTitle: 'Entschlossenheit',
    resolveText: 'Ich muss ihn finden!',
    aloneIslandTitle: 'Einsame Insel',
    aloneIslandText: 'Was ist auf dieser Insel passiert? Ich muss zur Ostküste gehen, um Kael zu finden.',
    doorShockTitle: 'Überraschung',
    doorShockText: 'Was ist das? Eine Tür? Auf so einer Insel – woher kommt sie?',
    thresholdTitle: 'Schwelle',
    thresholdText: 'Als du durch die Glastür trittst, bleibt die Stille der Insel zurück...',
    highHillTitle: 'Hoher Hügel',
    wow: 'Wow...',
    townArrivalTitle: 'Lebensstrand & Lebensstadt',
    townArrivalText: 'Unten liegen Palmen, Strand, riesige Pilzhäuser, die Konzertbühne und die große Bienenstatue!',
    townWelcomeTitle: 'Lebensstadt',
    townWelcomeText: 'Steige die geschwungenen Holztreppen hinab. Sprich mit Bienenbewohnern, bestelle im Café oder probiere Outfits!',
    undoTitle: 'Position zurückgesetzt',
    undoIslandText: 'Zurück am Startstrand der Insel.',
    undoOpenText: 'Zurück zum letzten sicheren Punkt.',
    coffeeTitle: 'Frischer Kaffee',
    coffeeText: 'Du genießt heißen Kaffee am Meer.',
    lemonadeTitle: 'Eis-Limonade',
    lemonadeText: 'Eiskalte Limonade erfrischt dich in der Brise!',
    needShellTitle: 'Muschel benötigt',
    needShellText: (p, o) => `Sammle ${p} Muschel am Strand! (Vorhanden: ${o})`,
    outfitBoughtText: (n) => `${n} für 1 Muschel gekauft und angezogen!`,
    outfitEquippedText: (n) => `${n} angezogen! Sieht toll aus.`,
    shellFoundTitle: 'Muschel gefunden!',
    shellFoundText: (t) => `1 Muschel gesammelt (Gesamt: ${t}). Besuche die Boutique!`,
    seatedCafeText: 'Du sitzt am Tisch. Bestelle gerne Kaffee oder Limonade.',
    busySeatTitle: 'Platz besetzt',
    busySeatText: 'Hier ruht gerade ein Bienenbewohner.',
    benchPermAsk: (n) => `Hallo ${n}, darf ich mich neben dich setzen?`,
    benchPermGranted: () => 'Natürlich, Valatine! Setz dich gern zu mir!',
    benchSitBeside: (n) => `Du sitzt jetzt neben ${n} und genießt die Aussicht.`,
    sailorBusy: (n) => `${n}: Ich fange draußen frische Fische, Valatine!`,
    inHomeBusy: (n) => `${n}: Ich komme gleich wieder heraus!`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: 'Spielinfo',
    objectiveLabel: 'Ziel',
    nearbyInteractLabel: 'Aktion (E)',
    nearbyChatHeader: 'Gespräch in der Nähe',
    skipScene: 'Überspringen',
    hideControls: 'Steuerung ausblenden',
    showControls: 'Steuerung zeigen',
    mute: 'Stumm',
    unmute: 'Ton an',
    settings: 'Einstellungen',
    close: 'Schließen',
    sitOrderBtn: 'Bestellen',
    standUpBtn: 'Aufstehen',
    standUpTableBtn: 'Tisch verlassen',
    endingTitle: 'Wiedersehen am Himmel',
    endingText: 'Kaels Flugboot kehrt über den Horizont zurück.',
    exploreTown: 'Stadt erkunden',
    playAgain: 'Nochmal spielen',
  },
  menus: {
    cafeTitle: 'Pilz-Café',
    cafeDesc: 'Wähle ein frisches Getränk von Barista Şeker.',
    coffee: 'Kaffee',
    coffeeSub: 'Warm & Frisch',
    lemonade: 'Limonade',
    lemonadeSub: 'Eiskalt & Klar',
    shopTitle: 'Lebens-Boutique',
    shopDesc: 'Tausche Strandmuscheln gegen bunte Kleider von İpek.',
    equipped: 'Angezogen',
    wear: 'Anziehen',
    shellUnit: 'Muschel',
    outfits: {
      classic: 'Klassik-Matrose',
      coral: 'Korallen-Sommer',
      emerald: 'Smaragd-Küste',
      honey: 'Honigblüte',
      lavender: 'Lavendel-Stadt',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    beeVillagerSub: 'Bienenbewohner',
    talkTo: (n) => `Mit ${n} sprechen`,
    baristaSub: 'Barista · Plaudern & Bestellen',
    tailorSub: 'Schneiderin · Plaudern & Kleidung',
    cafeMenuLabel: 'Pilz-Café Menü',
    cafeMenuSub: 'Kaffee oder Limonade bestellen',
    cafeTableSit: 'An Cafétisch setzen',
    cafeStoolSit: 'Auf Barhocker setzen',
    shopLookLabel: 'Boutique ansehen',
    shopRackLabel: 'Kleiderständer ansehen',
    mailboxLabel: (n) => `Briefkasten: ${n}`,
    mailboxSub: 'Namensschild lesen',
    concertBenchLabel: 'Auf Konzertbank setzen',
    benchLabel: 'Auf Bank setzen',
    askSitLabel: 'Erlaubnis fragen',
    askSitSub: (n) => `${n} sitzt hier · Fragen`,
    sitBesideLabel: 'Daneben setzen',
    sitBesideSub: (n) => `${n} stimmt zu · Setzen`,
    shellCollectLabel: 'Muschel sammeln',
    doorLabel: 'Tür öffnen',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: 'Einstellungen',
    tabSettings: 'EINSTELLUNGEN',
    tabGraphics: 'GRAFIK',
    tabControls: 'STEUERUNG',
    tabSaves: 'SPEICHERN',
    tabCheats: 'CHEATS',
    languageLabel: 'Sprache',
    soundStatus: 'Ton',
    muted: 'Stumm',
    on: 'Ein',
    off: 'Aus',
    volume: 'Lautstärke',
    cameraSens: 'Kameraempfindlichkeit',
    touchControls: 'Touch-Steuerung',
    dayNightCycle: 'Tag-Nacht-Zyklus',
    minimapHud: 'Minikarte HUD',
    show: 'Anzeigen',
    hide: 'Ausgeblendet',
    graphicsQuality: 'Grafikqualität',
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
    lowBatteryHint: 'Niedrig spart Akku auf Mobilgeräten.',
    actionsTitle: 'Aktionen & Zurücksetzen',
    teleportMeadow: 'Zur Seemannswiese teleportieren',
    undoPos: 'Position zurück',
    restart: 'Neu starten',
    mainMenu: 'Hauptmenü',
    resetDefaults: 'Zurücksetzen',
    ok: 'Fortsetzen',
    controlsGuideTitle: 'Steuerung (Mobil & PC)',
    mobileTitle: 'Mobil-Steuerung',
    dragCam: 'Wischen · Kamera',
    analogWalk: 'Stick · Bewegen',
    interactShort: 'Aktion',
    jumpShort: 'Springen',
    pcTitle: 'PC (Tastatur & Maus)',
    moveLabel: 'Bewegen',
    orArrows: 'oder Pfeiltasten',
    cameraLabel: 'Kamera',
    mouseDrag: 'Maus ziehen',
    spaceKey: 'Leertaste',
    jumpGlide: 'Springen / Gleiten',
    infoKey: 'Info',
    soundKey: 'Ton',
    settingsKey: 'Menü',
  },
  roles: { villager: 'Bienenbewohner', barista: 'Café-Barista', tailor: 'Designerin' },
  npcPairChats: [
    {
      textA: 'Das Meer ist heute ruhig – die Fischerboote bringen sicher viel mit!',
      textB: 'Ja! Bis heute Abend beim Konzert auf dem Platz.',
    },
    {
      textA: 'Die Limonade im Pilz-Café schmeckt heute herrlich frisch.',
      textB: 'Unbedingt! Holen wir uns gleich eine für den Strand.',
    },
  ],
});

const IT_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'Scegli la lingua del gioco',
  tapToStart: 'Tocca per iniziare',
  landscapeHint: 'Schermo orizzontale consigliato',
  offlineMode: 'Modalità offline',
  chapter1: 'Capitolo 1',
  chapterTown: 'Borgo della Vita',
  chapterMeadowTitle: 'Prato dei Marinai',
  chapterMeadowSub: 'Nuovi Legami',
  zones: {
    'Gökyüzü Teknesi': 'Barca Celeste',
    'Ufak Ada': 'Piccola Isola',
    'Yüksek Tepe': 'Alta Collina',
    'Yaşam Kasabası': 'Borgo della Vita',
    'Yaşam Sahili': 'Spiaggia della Vita',
    'Denizciler Çayırı': 'Prato dei Marinai',
  },
  objectives: {
    title: 'Entra nel gioco per iniziare',
    intro: 'Assisti al viaggio nel cielo e alla tempesta',
    island_wake: 'Valatine si sta svegliando...',
    door_discovery: 'Esamina la misteriosa porta di vetro...',
    hilltop_arrival: 'Ammira la spiaggia e il borgo dalla collina...',
    island: 'Dirigiti verso la riva est dell’isola',
    open_world: 'Esplora il Borgo · Caffè, Boutique, Porto e Spiaggia',
    sailor_meadow: 'Esplora il Prato dei Marinai · Porto, 5 Quartieri e Negozi',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: 'Narratore',
    prologueTitle: 'Viaggio nel Cielo',
    prologueText: 'Sulla barca volante tra le nuvole, Valatine e Kael viaggiavano felici mano nella mano.',
    valatineBoatAsk: 'Manca molto a casa, tesoro?',
    kaelBoatReply: 'No amore mio, saremo presto a casa.',
    stormTitle: 'Vento Improvviso!',
    stormWarn: 'Tieniti forte! Non lascerò la tua mano!',
    fallTitle: 'Caduta',
    fallScream: 'Ahhhhh! Ahhhhh!',
    wakeTitle: 'Risveglio',
    wakeAsk: 'Dove sono? Tesoro, dove sei?',
    resolveTitle: 'Determinazione',
    resolveText: 'Devo trovarlo!',
    aloneIslandTitle: 'Isola Solitaria',
    aloneIslandText: 'Cosa sta succedendo qui? Devo andare a est per trovare Kael.',
    doorShockTitle: 'Stupore',
    doorShockText: 'Cos’è? Una porta? Su quest’isola—da dove è arrivata?',
    highHillTitle: 'Alta Collina',
    wow: 'Wow...',
    townArrivalTitle: 'Spiaggia & Borgo della Vita',
    townArrivalText: 'Sotto si estendono palme, case fungo giganti, l’area concerti e la grande statua dell’ape!',
    townWelcomeTitle: 'Borgo della Vita',
    townWelcomeText: 'Scendi le scale a curve in legno, parla con le api, ordina al Caffè Fungo o prova nuovi abiti!',
    coffeeTitle: 'Caffè Fresco',
    lemonadeTitle: 'Limonata Ghiacciata',
    needShellTitle: 'Conchiglia Richiesta',
    needShellText: (p, o) => `Raccogli ${p} conchiglia in spiaggia! (Hai: ${o})`,
    outfitBoughtText: (n) => `Hai preso ${n} con 1 conchiglia!`,
    outfitEquippedText: (n) => `Hai indossato ${n}!`,
    shellFoundTitle: 'Conchiglia Trovata!',
    shellFoundText: (t) => `Trovata 1 conchiglia (Totale: ${t}).`,
    benchPermAsk: (n) => `Ciao ${n}, posso sedermi accanto a te?`,
    benchPermGranted: () => 'Certo Valatine, siediti pure qui vicino!',
    benchSitBeside: (n) => `Ti sei seduta accanto a ${n} per guardare il mare.`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: 'Info Gioco',
    objectiveLabel: 'Obiettivo',
    nearbyChatHeader: 'Dialogo Vicino',
    skipScene: 'Salta',
    settings: 'Impostazioni',
    close: 'Chiudi',
    sitOrderBtn: 'Ordina',
    standUpBtn: 'Alzati',
    standUpTableBtn: 'Lascia Tavolo',
    endingTitle: 'Incontro nel Cielo',
    exploreTown: 'Esplora il Borgo',
    playAgain: 'Gioca Ancora',
  },
  menus: {
    cafeTitle: 'Caffè Fungo',
    cafeDesc: 'Scegli una bevanda fresca da Barista Şeker.',
    coffee: 'Caffè',
    coffeeSub: 'Caldo & Fresco',
    lemonade: 'Limonata',
    lemonadeSub: 'Ghiacciata',
    shopTitle: 'Boutique della Vita',
    shopDesc: 'Scambia conchiglie per i vestiti di İpek.',
    equipped: 'Indossato',
    wear: 'Indossa',
    shellUnit: 'Conchiglia',
    outfits: {
      classic: 'Marinaio Classico',
      coral: 'Estate Corallo',
      emerald: 'Costa Smeraldo',
      honey: 'Fiore di Miele',
      lavender: 'Borgo Lavanda',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    talkTo: (n) => `Parla con ${n}`,
    cafeMenuLabel: 'Menu Caffè Fungo',
    cafeTableSit: 'Siediti al Tavolo',
    cafeStoolSit: 'Siediti sullo Sgabello',
    shopLookLabel: 'Guarda Boutique',
    shopRackLabel: 'Esamina Vestiti',
    mailboxLabel: (n) => `Cassetta: ${n}`,
    concertBenchLabel: 'Siediti al Concerto',
    benchLabel: 'Siediti sulla Panca',
    askSitLabel: 'Chiedi Permesso',
    askSitSub: (n) => `${n} è seduto · Chiedi`,
    sitBesideLabel: 'Siediti Accanto',
    sitBesideSub: (n) => `${n} acconsente · Siediti`,
    shellCollectLabel: 'Raccogli Conchiglia',
    doorLabel: 'Apri Porta',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: 'Impostazioni',
    languageLabel: 'Lingua',
    soundStatus: 'Audio',
    muted: 'Muto',
    on: 'Attivo',
    volume: 'Volume',
    cameraSens: 'Sensibilità Camera',
    touchControls: 'Comandi Touch',
    show: 'Mostra',
    hide: 'Nascosti',
    graphicsQuality: 'Qualità Grafica',
    low: 'Bassa',
    medium: 'Media',
    high: 'Alta',
    teleportMeadow: 'Vai a Prato dei Marinai',
    undoPos: 'Ripristina Posizione',
    restart: 'Ricomincia',
    mainMenu: 'Menu Principale',
    resetDefaults: 'Ripristina',
    ok: 'Fatto',
    controlsGuideTitle: 'Guida Comandi (Mobile & PC)',
    mobileTitle: 'Comandi Mobile',
    pcTitle: 'PC (Tastiera & Mouse)',
  },
  roles: { villager: 'Ape Abitante', barista: 'Barista', tailor: 'Sarta' },
});

const RU_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'Выберите язык для игры',
  tapToStart: 'Нажмите, чтобы начать',
  landscapeHint: 'Рекомендуется альбомный экран',
  offlineMode: 'Офлайн-режим',
  chapter1: 'Глава 1',
  chapterTown: 'Городок Жизни',
  chapterMeadowTitle: 'Луг Моряков',
  chapterMeadowSub: 'Новые связи',
  zones: {
    'Gökyüzü Teknesi': 'Небесная Лодка',
    'Ufak Ada': 'Маленький Остров',
    'Yüksek Tepe': 'Высокий Холм',
    'Yaşam Kasabası': 'Городок Жизни',
    'Yaşam Sahili': 'Берег Жизни',
    'Denizciler Çayırı': 'Луг Моряков',
  },
  objectives: {
    title: 'Войдите в игру, чтобы начать путь',
    intro: 'Станьте свидетелем небесного полёта и бури',
    island_wake: 'Валатин приходит в себя...',
    door_discovery: 'Осмотрите внезапно появившуюся дверь...',
    hilltop_arrival: 'Оглядите берег и городок с высокого холма...',
    island: 'Идите к восточному берегу острова',
    open_world: 'Исследуйте Городок Жизни · Кафе, Бутик, Причал и Пляж',
    sailor_meadow: 'Исследуйте Луг Моряков · Порт, 5 районов и лавки',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: 'Рассказчик',
    valatine: 'Валатин',
    kael: 'Каэль',
    prologueTitle: 'Небесный Полёт',
    prologueText: 'На летучей лодке над облаками Валатин и Каэль счастливо плыли рука об руку.',
    valatineBoatAsk: 'Долго ещё до нашего дома, милый?',
    kaelBoatReply: 'Нет, родная, мы скоро будем дома.',
    stormTitle: 'Внезапный Ветер!',
    stormWarn: 'Держись крепче! Я не отпущу твою руку!',
    fallTitle: 'Падение',
    fallScream: 'Ааааа! Ааааа!',
    wakeTitle: 'Пробуждение',
    wakeAsk: 'Где я? Милый, где ты?',
    resolveTitle: 'Решимость',
    resolveText: 'Я должна найти его!',
    aloneIslandTitle: 'Одинокий Остров',
    aloneIslandText: 'Что происходит на этом острове? Нужно идти к восточному берегу за Каэлем.',
    doorShockTitle: 'Изумление',
    doorShockText: 'Что это? Дверь? На таком острове — и откуда она взялась?',
    thresholdTitle: 'Порог',
    thresholdText: 'Едва вы шагнули в стеклянную дверь, тишина острова осталась позади...',
    highHillTitle: 'Высокий Холм',
    wow: 'Ничего себе...',
    townArrivalTitle: 'Берег Жизни и Городок Жизни',
    townArrivalText: 'Внизу раскинулись пальмы, пляж, огромные грибные дома, сцена для концертов и статуя пчелы!',
    townWelcomeTitle: 'Городок Жизни',
    townWelcomeText: 'Спускайтесь по изогнутой деревянной лестнице, общайтесь с пчёлами, загляните в Грибное Кафе и Бутик!',
    coffeeTitle: 'Свежий Кофе',
    coffeeText: 'Аромат тёплого кофе разливается по всему городку.',
    lemonadeTitle: 'Ледяной Лимонад',
    lemonadeText: 'Прохладный лимонад освежает в жаркий день!',
    needShellTitle: 'Нужна Ракушка',
    needShellText: (p, o) => `Соберите ${p} ракушку на пляже! (Есть: ${o})`,
    outfitBoughtText: (n) => `Вы обменяли 1 ракушку на наряд «${n}»!`,
    outfitEquippedText: (n) => `Наряд «${n}» надет!`,
    shellFoundTitle: 'Ракушка найдена!',
    shellFoundText: (t) => `Вы нашли 1 ракушку (Всего: ${t}). Загляните в Бутик!`,
    seatedCafeText: 'Вы сели за столик. Закажите кофе или лимонад!',
    benchPermAsk: (n) => `Привет, ${n}, можно присесть рядом?`,
    benchPermGranted: () => 'Конечно, Валатин! Присаживайся рядом!',
    benchSitBeside: (n) => `Вы сели рядом с ${n} полюбоваться видом.`,
    sailorBusy: (n) => `${n}: Я вышел в море ловить свежую рыбу, Валатин!`,
    inHomeBusy: (n) => `${n}: Скоро выйду, встретимся у двери!`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: 'Информация',
    objectiveLabel: 'Цель',
    nearbyInteractLabel: 'Рядом (E)',
    nearbyChatHeader: 'Разговор рядом',
    skipScene: 'Пропустить',
    hideControls: 'Скрыть кнопки',
    showControls: 'Показать кнопки',
    mute: 'Без звука',
    unmute: 'Включить звук',
    settings: 'Настройки',
    close: 'Закрыть',
    jump: 'Прыжок',
    sitOrderBtn: 'Заказать',
    standUpBtn: 'Встать',
    standUpTableBtn: 'Встать со стола',
    endingTitle: 'Встреча в Небесах',
    exploreTown: 'Гулять по городу',
    playAgain: 'Играть снова',
  },
  menus: {
    cafeTitle: 'Грибное Кафе',
    cafeDesc: 'Выберите свежий напиток у бариста Шекер.',
    coffee: 'Кофе',
    coffeeSub: 'Тёплый',
    lemonade: 'Лимонад',
    lemonadeSub: 'Со льдом',
    shopTitle: 'Бутик Жизни',
    shopDesc: 'Обменивайте пляжные ракушки на наряды от Ипек.',
    equipped: 'Надето',
    wear: 'Надеть',
    shellUnit: 'Ракушка',
    outfits: {
      classic: 'Классик Моряк',
      coral: 'Коралловое Лето',
      emerald: 'Изумрудный Берег',
      honey: 'Медовый Цветок',
      lavender: 'Лавандовый Город',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    beeVillagerSub: 'Пчела-житель',
    talkTo: (n) => `Поговорить: ${n}`,
    baristaSub: 'Бариста · Чат и заказ',
    tailorSub: 'Портниха · Чат и наряды',
    cafeMenuLabel: 'Меню Кафе',
    cafeTableSit: 'Сесть за столик',
    cafeStoolSit: 'Сесть на табурет',
    shopLookLabel: 'Выбрать наряд',
    shopRackLabel: 'Посмотреть вешалку',
    mailboxLabel: (n) => `Почта: ${n}`,
    mailboxSub: 'Прочитать имя',
    concertBenchLabel: 'Сесть у сцены',
    benchLabel: 'Сесть на скамью',
    askSitLabel: 'Попросить разрешения',
    askSitSub: (n) => `${n} сидит · Спросить`,
    sitBesideLabel: 'Сесть рядом',
    sitBesideSub: (n) => `${n} разрешил(а) · Сесть`,
    shellCollectLabel: 'Взять ракушку',
    doorLabel: 'Открыть дверь',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: 'Настройки',
    tabSettings: 'НАСТРОЙКИ',
    tabGraphics: 'ГРАФИКА',
    tabControls: 'УПРАВЛЕНИЕ',
    tabSaves: 'СОХРАНЕНИЯ',
    tabCheats: 'ЧИТЫ',
    languageLabel: 'Язык игры',
    soundStatus: 'Звук',
    muted: 'Выкл',
    on: 'Вкл',
    off: 'Выкл',
    volume: 'Громкость',
    cameraSens: 'Чувств. камеры',
    touchControls: 'Экранные кнопки',
    dayNightCycle: 'Смена дня и ночи',
    minimapHud: 'Мини-карта HUD',
    show: 'Показать',
    hide: 'Скрыть',
    graphicsQuality: 'Качество графики',
    low: 'Низкое',
    medium: 'Среднее',
    high: 'Высокое',
    lowBatteryHint: 'Низкий режим экономит заряд на телефоне.',
    actionsTitle: 'Действия',
    teleportMeadow: 'Телепорт на Луг Моряков',
    undoPos: 'Вернуть позицию',
    restart: 'Начать заново',
    mainMenu: 'Главное меню',
    resetDefaults: 'Сбросить',
    ok: 'Продолжить',
    controlsGuideTitle: 'Управление (Телефон и ПК)',
    mobileTitle: 'Телефон',
    dragCam: 'Проведите · Камера',
    analogWalk: 'Стик · Ходьба',
    interactShort: 'Действие',
    jumpShort: 'Прыжок',
    pcTitle: 'ПК (Клавиатура и мышь)',
    moveLabel: 'Движение',
    orArrows: 'или стрелки',
    cameraLabel: 'Камера',
    mouseDrag: 'Мышь',
    spaceKey: 'Пробел',
    jumpGlide: 'Прыжок / Парение',
    infoKey: 'Инфо',
    soundKey: 'Звук',
    settingsKey: 'Меню',
  },
  roles: { villager: 'Пчела-житель', barista: 'Бариста', tailor: 'Дизайнер' },
  npcPairChats: [
    {
      textA: 'Море сегодня спокойное — рыбаки вернутся с богатым уловом!',
      textB: 'Верно! А вечером встретимся на концерте на площади.',
    },
    {
      textA: 'Лимонад в Грибном Кафе сегодня просто восхитительный.',
      textB: 'Согласна, возьмём по стаканчику перед походом на пляж!',
    },
  ],
});

const ZH_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: '选择游戏语言',
  tapToStart: '点击开始',
  landscapeHint: '建议使用横屏',
  offlineMode: '离线模式',
  chapter1: '第1章',
  chapterTown: '生命小镇',
  chapterMeadowTitle: '水手草甸',
  chapterMeadowSub: '新的羁绊',
  zones: {
    'Gökyüzü Teknesi': '天空之舟',
    'Ufak Ada': '小岛',
    'Yüksek Tepe': '高丘',
    'Yaşam Kasabası': '生命小镇',
    'Yaşam Sahili': '生命海滩',
    'Denizciler Çayırı': '水手草甸',
  },
  objectives: {
    title: '进入游戏开始旅程',
    intro: '见证天空航行与突如其来的风暴',
    island_wake: '瓦拉汀正在醒来...',
    door_discovery: '查看突然出现的玻璃门...',
    hilltop_arrival: '从山顶俯瞰海滩与小镇...',
    island: '前往小岛东岸',
    open_world: '探索生命小镇 · 咖啡馆、服装店、港口与海滩',
    sailor_meadow: '探索水手草甸 · 绵长港湾、五大街区与商店',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: '旁白',
    valatine: '瓦拉汀',
    kael: '凯尔',
    prologueTitle: '云端航行',
    prologueText: '在云海之上滑行的飞船上，瓦拉汀与凯尔手牵手幸福地旅行着。',
    valatineBoatAsk: '亲爱的，还要多久才到家呀？',
    kaelBoatReply: '快了，宝贝，我们很快就能到家了。',
    stormTitle: '突来狂风！',
    stormWarn: '抓紧了！我不会放开你的手！',
    fallTitle: '坠落',
    fallScream: '啊——！啊——！',
    wakeTitle: '苏醒',
    wakeAsk: '我在哪里？亲爱的你在哪？',
    resolveTitle: '决心',
    resolveText: '我一定要找到他！',
    aloneIslandTitle: '孤岛',
    aloneIslandText: '这座无人岛发生了什么？我必须前往东岸寻找凯尔。',
    doorShockTitle: '惊奇',
    doorShockText: '这是什么？一扇门？在这座岛上怎么会突然出现？',
    highHillTitle: '高丘',
    wow: '哇……',
    townArrivalTitle: '生命海滩与生命小镇',
    townArrivalText: '下方是棕榈树、海滩、巨大的蘑菇屋、演唱会广场和中央大蜜蜂雕像！',
    townWelcomeTitle: '生命小镇',
    townWelcomeText: '走下弯弯的木楼梯探索小镇吧！和蜜蜂居民聊天、点饮品、换新衣！',
    coffeeTitle: '香浓咖啡',
    lemonadeTitle: '冰镇柠檬水',
    needShellTitle: '需要贝壳',
    needShellText: (p, o) => `去海滩收集 ${p} 个贝壳吧！(已有: ${o})`,
    outfitBoughtText: (n) => `用 1 个贝壳换取了「${n}」并穿上啦！`,
    outfitEquippedText: (n) => `已换上「${n}」！`,
    shellFoundTitle: '找到贝壳！',
    shellFoundText: (t) => `获得 1 个贝壳 (共 ${t} 个)，可去精品店换服装！`,
    benchPermAsk: (n) => `你好 ${n}，我可以坐在你旁边吗？`,
    benchPermGranted: () => '当然可以，瓦拉汀！快坐到我身边来吧！',
    benchSitBeside: (n) => `你坐在了 ${n} 身边一起吹海风。`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: '游戏信息',
    objectiveLabel: '目标',
    nearbyChatHeader: '附近对话',
    skipScene: '跳过',
    settings: '设置',
    close: '关闭',
    jump: '跳跃',
    sitOrderBtn: '点单',
    standUpBtn: '起身',
    standUpTableBtn: '离开座位',
    endingTitle: '云端重逢',
    exploreTown: '继续游览',
    playAgain: '再玩一次',
  },
  menus: {
    cafeTitle: '蘑菇咖啡馆',
    cafeDesc: '选择咖啡师雪克准备的新鲜饮品。',
    coffee: '咖啡',
    coffeeSub: '温热香浓',
    lemonade: '柠檬水',
    lemonadeSub: '冰爽清甜',
    shopTitle: '生命精品店',
    shopDesc: '用海滩贝壳向裁缝伊佩克换取漂亮服装。',
    equipped: '已穿戴',
    wear: '换上',
    shellUnit: '贝壳',
    outfits: {
      classic: '经典水手',
      coral: '珊瑚夏日',
      emerald: '翡翠海岸',
      honey: '蜜糖花语',
      lavender: '薰衣草镇',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    talkTo: (n) => `与 ${n} 交谈`,
    cafeMenuLabel: '咖啡馆菜单',
    cafeTableSit: '坐到咖啡桌',
    cafeStoolSit: '坐上吧台凳',
    shopLookLabel: '浏览服装店',
    shopRackLabel: '查看衣架',
    mailboxLabel: (n) => `信箱：${n}`,
    concertBenchLabel: '坐到音乐会长椅',
    benchLabel: '坐上长椅',
    askSitLabel: '请求同坐',
    askSitSub: (n) => `${n} 正坐着 · 征求同意`,
    sitBesideLabel: '坐到旁边',
    sitBesideSub: (n) => `${n} 已同意 · 坐下`,
    shellCollectLabel: '拾取贝壳',
    doorLabel: '打开门',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: '设置',
    languageLabel: '语言',
    soundStatus: '声音',
    muted: '静音',
    on: '开启',
    volume: '音量',
    cameraSens: '视角灵敏度',
    touchControls: '屏幕按钮',
    show: '显示',
    hide: '隐藏',
    graphicsQuality: '画质',
    low: '低',
    medium: '中',
    high: '高',
    teleportMeadow: '传送到水手草甸',
    undoPos: '重置位置',
    restart: '重新开始',
    mainMenu: '主菜单',
    resetDefaults: '恢复默认',
    ok: '完成',
    controlsGuideTitle: '操作指南 (手机 & 电脑)',
    mobileTitle: '手机触控',
    dragCam: '滑动屏幕 · 视角',
    analogWalk: '摇杆 · 移动',
    interactShort: '互动',
    jumpShort: '跳跃',
    pcTitle: '电脑 (键盘 & 鼠标)',
    moveLabel: '移动',
    orArrows: '或方向键',
    cameraLabel: '视角',
    mouseDrag: '鼠标拖拽',
    spaceKey: '空格',
    jumpGlide: '跳跃 / 滑翔',
  },
  roles: { villager: '蜜蜂居民', barista: '咖啡师', tailor: '服装设计师' },
});

const JA_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'ゲームの言語を選択',
  tapToStart: 'タップして開始',
  landscapeHint: '横向き画面を推奨',
  offlineMode: 'オフライン',
  chapter1: '第1章',
  chapterTown: 'ライフタウン',
  chapterMeadowTitle: '船乗りの草原',
  chapterMeadowSub: '新たな出会い',
  zones: {
    'Gökyüzü Teknesi': '空の船',
    'Ufak Ada': '小さな島',
    'Yüksek Tepe': '高い丘',
    'Yaşam Kasabası': 'ライフタウン',
    'Yaşam Sahili': 'ライフビーチ',
    'Denizciler Çayırı': '船乗りの草原',
  },
  objectives: {
    title: 'ゲームを始めて旅に出よう',
    intro: '空の旅と突然の嵐を見届けよう',
    island_wake: 'ヴァラティンが目を覚ます...',
    door_discovery: '突然現れたガラス扉を調べよう...',
    hilltop_arrival: '丘の上からビーチと町を見渡そう...',
    island: '島の東海岸へ向かおう',
    open_world: 'ライフタウンを探索 · カフェ、ブティック、港、ビーチ',
    sailor_meadow: '船乗りの草原を探索 · 長い桟橋、5つの街区とお店',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: '語り手',
    valatine: 'ヴァラティン',
    kael: 'カエル',
    prologueTitle: '空の航海',
    prologueText: '雲の上を進む空飛ぶ船で、ヴァラティンとカエルは手をつないで幸せに旅をしていた。',
    valatineBoatAsk: 'お家まではまだ遠いの、あなた？',
    kaelBoatReply: 'もう少しだよ、すぐに着くからね。',
    stormTitle: '突風！',
    stormWarn: 'しっかりつかまって！手は離さない！',
    fallTitle: '落下',
    fallScream: 'あああっ！あああっ！',
    wakeTitle: '目覚め',
    wakeAsk: 'ここはどこ？あなた、どこにいるの？',
    resolveTitle: '決意',
    resolveText: '彼を見つけなきゃ！',
    aloneIslandTitle: '孤島',
    aloneIslandText: 'この島で何が起きているの？カエルを探すため東の岸へ行こう。',
    doorShockTitle: '驚き',
    doorShockText: '何これ？ドア？こんな島にどこから現れたの？',
    highHillTitle: '高い丘',
    wow: 'わあ…',
    townArrivalTitle: 'ライフビーチ＆ライフタウン',
    townArrivalText: '眼下にはヤシの木、キノコの家々、コンサート広場、大きなハチの像が広がっている！',
    townWelcomeTitle: 'ライフタウン',
    townWelcomeText: '木の階段を下りて町を歩こう！ハチの住人と話したり、カフェやブティックを楽しもう！',
    coffeeTitle: '淹れたてコーヒー',
    lemonadeTitle: '冷たいレモネード',
    needShellTitle: '貝殻が必要',
    needShellText: (p, o) => `砂浜で貝殻を${p}個集めてね！(所持: ${o})`,
    outfitBoughtText: (n) => `貝殻1個で「${n}」を手に入れた！`,
    outfitEquippedText: (n) => `「${n}」に着替えた！`,
    shellFoundTitle: '貝殻を発見！',
    shellFoundText: (t) => `貝殻を1個拾った (合計: ${t})。ブティックで使えます！`,
    benchPermAsk: (n) => `こんにちは ${n}、隣に座ってもいい？`,
    benchPermGranted: () => 'もちろんヴァラティン！隣にどうぞ！',
    benchSitBeside: (n) => `${n} の隣に座って景色を眺めています。`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: 'ゲーム情報',
    objectiveLabel: '目標',
    nearbyChatHeader: '近くの会話',
    skipScene: 'スキップ',
    settings: '設定',
    close: '閉じる',
    jump: 'ジャンプ',
    sitOrderBtn: '注文する',
    standUpBtn: '立つ',
    standUpTableBtn: '席を立つ',
    endingTitle: '空での再会',
    exploreTown: '町を歩く',
    playAgain: 'もう一度',
  },
  menus: {
    cafeTitle: 'キノコカフェ',
    cafeDesc: 'バリスタ・シェケルのドリンクを選べます。',
    coffee: 'コーヒー',
    coffeeSub: '温かく香り高い',
    lemonade: 'レモネード',
    lemonadeSub: 'ひんやり爽快',
    shopTitle: 'ライフブティック',
    shopDesc: '砂浜の貝殻でイペクの洋服を手に入れよう。',
    equipped: '着用中',
    wear: '着替える',
    shellUnit: '貝殻',
    outfits: {
      classic: 'クラシックセーラー',
      coral: 'コーラルサマー',
      emerald: 'エメラルドコースト',
      honey: 'ハニーブロッサム',
      lavender: 'ラベンダータウン',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    talkTo: (n) => `${n} と話す`,
    cafeMenuLabel: 'カフェメニュー',
    cafeTableSit: 'テーブルに座る',
    cafeStoolSit: 'スツールに座る',
    shopLookLabel: 'ブティックを見る',
    shopRackLabel: '服を見る',
    mailboxLabel: (n) => `郵便受け: ${n}`,
    concertBenchLabel: 'コンサート席に座る',
    benchLabel: 'ベンチに座る',
    askSitLabel: '許可を求める',
    askSitSub: (n) => `${n} が座っている · 聞く`,
    sitBesideLabel: '隣に座る',
    sitBesideSub: (n) => `${n} が承諾 · 座る`,
    shellCollectLabel: '貝殻を拾う',
    doorLabel: 'ドアを開ける',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: '設定',
    languageLabel: '言語',
    soundStatus: 'サウンド',
    muted: 'ミュート',
    on: 'オン',
    volume: '音量',
    cameraSens: 'カメラ感度',
    touchControls: '画面操作',
    show: '表示',
    hide: '非表示',
    graphicsQuality: '画質',
    low: '低',
    medium: '中',
    high: '高',
    teleportMeadow: '船乗りの草原へワープ',
    undoPos: '位置を戻す',
    restart: '最初から',
    mainMenu: 'メインメニュー',
    resetDefaults: 'リセット',
    ok: '完了',
    controlsGuideTitle: '操作ガイド (モバイル & PC)',
    mobileTitle: 'モバイル操作',
    dragCam: '画面ドラッグ · カメラ',
    analogWalk: 'スティック · 移動',
    interactShort: '決定',
    jumpShort: 'ジャンプ',
    pcTitle: 'PC (キーボード & マウス)',
    moveLabel: '移動',
    orArrows: 'または矢印キー',
    cameraLabel: 'カメラ',
    mouseDrag: 'マウスドラッグ',
    spaceKey: 'Space',
    jumpGlide: 'ジャンプ / 滑空',
  },
  roles: { villager: 'ハチの住人', barista: 'バリスタ', tailor: 'デザイナー' },
});

const TH_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'เลือกภาษาสำหรับเกม',
  tapToStart: 'แตะเพื่อเริ่มเกม',
  landscapeHint: 'แนะนำให้เล่นในแนวนอน',
  offlineMode: 'โหมดออฟไลน์',
  chapter1: 'บทที่ 1',
  chapterTown: 'เมืองแห่งชีวิต',
  chapterMeadowTitle: 'ทุ่งหญ้าชาวเรือ',
  chapterMeadowSub: 'ความสัมพันธ์ใหม่',
  zones: {
    'Gökyüzü Teknesi': 'เรือเหาะเวหา',
    'Ufak Ada': 'เกาะเล็ก',
    'Yüksek Tepe': 'เนินสูง',
    'Yaşam Kasabası': 'เมืองแห่งชีวิต',
    'Yaşam Sahili': 'หาดแห่งชีวิต',
    'Denizciler Çayırı': 'ทุ่งกะลาสี',
  },
  objectives: {
    title: 'เข้าสู่เกมเพื่อเริ่มการผจญภัย',
    intro: 'ชมการเดินทางบนท้องฟ้าและพายุฉับพลัน',
    island_wake: 'วาลาทีนกำลังฟื้นตัว...',
    door_discovery: 'สำรวจประตูกระจกลึกลับ...',
    hilltop_arrival: 'ชมวิวชายหาดและเมืองจากยอดเนิน...',
    island: 'มุ่งหน้าไปยังชายฝั่งตะวันออกของเกาะ',
    open_world: 'สำรวจเมืองแห่งชีวิต · คาเฟ่ บูติก ท่าเรือ และชายหาด',
    sailor_meadow: 'สำรวจทุ่งกะลาสี · ท่าเรือยาว 5 ย่าน และร้านค้า',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: 'ผู้บรรยาย',
    valatine: 'วาลาทีน',
    kael: 'คาเอล',
    prologueTitle: 'การเดินทางบนฟ้า',
    prologueText: 'บนเรือเหาะเหนือหมู่เมฆ วาลาทีนและคาเอลจับมือเดินทางไปด้วยกันอย่างมีความสุข',
    valatineBoatAsk: 'อีกนานไหมกว่าจะถึงบ้านของเราจ๊ะ?',
    kaelBoatReply: 'อีกไม่ไกลแล้วที่รัก อีกเดี๋ยวเราก็จะถึงบ้านแล้ว',
    stormTitle: 'ลมพายุฉับพลัน!',
    stormWarn: 'จับไว้ให้แน่น! ฉันจะไม่ปล่อยมือเธอ!',
    fallTitle: 'ร่วงหล่น',
    fallScream: 'อ๊าาาา! อ๊าาาา!',
    wakeTitle: 'ตื่นขึ้น',
    wakeAsk: 'ฉันอยู่ที่ไหนเนี่ย? ที่รักอยู่ไหน?',
    resolveTitle: 'ความมุ่งมั่น',
    resolveText: 'ฉันต้องตามหาเขาให้เจอ!',
    aloneIslandTitle: 'เกาะร้าง',
    doorShockTitle: 'ตกใจ',
    doorShockText: 'นี่อะไรเนี่ย? ประตูเหรอ? มาอยู่บนเกาะแบบนี้ได้ยังไง?',
    highHillTitle: 'เนินสูง',
    wow: 'ว้าว...',
    townArrivalTitle: 'หาดแห่งชีวิต และ เมืองแห่งชีวิต',
    coffeeTitle: 'กาแฟสด',
    lemonadeTitle: 'น้ำมะนาวเย็น',
    needShellTitle: 'ต้องใช้เปลือกหอย',
    needShellText: (p, o) => `เก็บเปลือกหอย ${p} ชิ้นจากชายหาด! (มี: ${o})`,
    outfitBoughtText: (n) => `แลกเปลือกหอย 1 ชิ้นเพื่อรับชุด ${n} แล้ว!`,
    outfitEquippedText: (n) => `สวมใส่ชุด ${n} แล้ว!`,
    shellFoundTitle: 'พบเปลือกหอย!',
    shellFoundText: (t) => `เก็บได้ 1 ชิ้น (รวม: ${t}) นำไปแลกชุดได้ที่ร้านบูติก!`,
    benchPermAsk: (n) => `สวัสดี ${n} ขอนั่งข้างๆ ได้ไหม?`,
    benchPermGranted: () => 'ได้เลยวาลาทีน! มานั่งข้างๆ ฉันสิ!',
    benchSitBeside: (n) => `คุณนั่งลงข้างๆ ${n} เพื่อชมวิวด้วยกัน`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: 'ข้อมูลเกม',
    objectiveLabel: 'เป้าหมาย',
    nearbyChatHeader: 'บทสนทนาใกล้เคียง',
    skipScene: 'ข้าม',
    settings: 'ตั้งค่า',
    close: 'ปิด',
    jump: 'กระโดด',
    sitOrderBtn: 'สั่งเครื่องดื่ม',
    standUpBtn: 'ลุกขึ้น',
    standUpTableBtn: 'ลุกจากโต๊ะ',
    endingTitle: 'พบกันบนท้องฟ้า',
    exploreTown: 'เดินเล่นต่อ',
    playAgain: 'เล่นอีกครั้ง',
  },
  menus: {
    cafeTitle: 'คาเฟ่เห็ด',
    cafeDesc: 'เลือกเครื่องดื่มสดใหม่จากบาริสต้าเชเคร์',
    coffee: 'กาแฟ',
    coffeeSub: 'อุ่นและหอมกรุ่น',
    lemonade: 'น้ำมะนาว',
    lemonadeSub: 'เย็นสดชื่น',
    shopTitle: 'บูติกแห่งชีวิต',
    shopDesc: 'ใช้เปลือกหอยแลกชุดสวยจากช่างตัดเสื้ออีเปก',
    equipped: 'สวมใส่อยู่',
    wear: 'สวมใส่',
    shellUnit: 'เปลือกหอย',
    outfits: {
      classic: 'กะลาสีคลาสสิก',
      coral: 'ปะการังฤดูร้อน',
      emerald: 'ชายฝั่งมรกต',
      honey: 'ดอกน้ำผึ้ง',
      lavender: 'เมืองลาเวนเดอร์',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    talkTo: (n) => `คุยกับ ${n}`,
    cafeMenuLabel: 'เมนูคาเฟ่เห็ด',
    cafeTableSit: 'นั่งโต๊ะคาเฟ่',
    cafeStoolSit: 'นั่งเก้าอี้คาเฟ่',
    shopLookLabel: 'ดูเสื้อผ้าในร้าน',
    shopRackLabel: 'ดูราวแขวนเสื้อ',
    mailboxLabel: (n) => `ตู้จดหมาย: ${n}`,
    concertBenchLabel: 'นั่งชมคอนเสิร์ต',
    benchLabel: 'นั่งม้านั่ง',
    askSitLabel: 'ขออนุญาตนั่งด้วย',
    askSitSub: (n) => `${n} นั่งอยู่ · ขออนุญาต`,
    sitBesideLabel: 'นั่งข้างๆ',
    sitBesideSub: (n) => `${n} อนุญาตแล้ว · นั่งลง`,
    shellCollectLabel: 'เก็บเปลือกหอย',
    doorLabel: 'เปิดประตู',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: 'ตั้งค่า',
    languageLabel: 'ภาษา',
    soundStatus: 'เสียง',
    muted: 'ปิดเสียง',
    on: 'เปิด',
    volume: 'ระดับเสียง',
    cameraSens: 'ความไวกล้อง',
    touchControls: 'ปุ่มบนหน้าจอ',
    show: 'แสดง',
    hide: 'ซ่อน',
    graphicsQuality: 'คุณภาพกราฟิก',
    low: 'ต่ำ',
    medium: 'กลาง',
    high: 'สูง',
    teleportMeadow: 'วาร์ปไปทุ่งกะลาสี',
    undoPos: 'กลับจุดปลอดภัย',
    restart: 'เริ่มใหม่',
    mainMenu: 'เมนูหลัก',
    resetDefaults: 'รีเซ็ตค่า',
    ok: 'ตกลง',
    controlsGuideTitle: 'คู่มือการควบคุม (มือถือ & PC)',
    mobileTitle: 'ควบคุมบนมือถือ',
    pcTitle: 'PC (คีย์บอร์ด & เมาส์)',
  },
  roles: { villager: 'ชาวผึ้ง', barista: 'บาริสต้า', tailor: 'ดีไซเนอร์' },
});

const AR_BUNDLE: LocaleBundle = makeVariantBundle({
  presents: 'ThatSkyTurki presents',
  chooseLanguage: 'اختر لغة اللعبة',
  tapToStart: 'اضغط للبدء',
  landscapeHint: 'يُفضل الوضع الأفقي للشاشة',
  offlineMode: 'وضع عدم الاتصال',
  chapter1: 'الفصل الأول',
  chapterTown: 'بلدة الحياة',
  chapterMeadowTitle: 'مرج البحارة',
  chapterMeadowSub: 'علاقات جديدة',
  zones: {
    'Gökyüzü Teknesi': 'قارب السماء',
    'Ufak Ada': 'الجزيرة الصغيرة',
    'Yüksek Tepe': 'التل العالي',
    'Yaşam Kasabası': 'بلدة الحياة',
    'Yaşam Sahili': 'شاطئ الحياة',
    'Denizciler Çayırı': 'مرج البحارة',
  },
  objectives: {
    title: 'ادخل اللعبة لتبدأ المغامرة',
    intro: 'شاهد الرحلة السماوية والعاصفة المفاجئة',
    island_wake: 'فالانتين تستعيد وعيها...',
    door_discovery: 'افحص الباب الزجاجي الغامض...',
    hilltop_arrival: 'تأمل الشاطئ والبلدة من أعلى التل...',
    island: 'توجّه نحو الساحل الشرقي للجزيرة',
    open_world: 'استكشف بلدة الحياة · المقهى، المتجر، الميناء والشاطئ',
    sailor_meadow: 'استكشف مرج البحارة · الميناء الطويل، 5 أحياء والمتاجر',
  },
  story: {
    ...EN_BUNDLE.story,
    narrator: 'الراوي',
    valatine: 'فالانتين',
    kael: 'كايل',
    prologueTitle: 'رحلة السماء',
    prologueText: 'على متن القارب الطائر فوق الغيوم، كانت فالانتين وكايل يسافران بسعادة يداً بيد.',
    valatineBoatAsk: 'هل بقي الكثير للوصول إلى بيتنا يا عزيزي؟',
    kaelBoatReply: 'لا يا حبيبتي، سنكون في بيتنا قريباً.',
    stormTitle: 'رياح مفاجئة!',
    stormWarn: 'تمسكي جيداً! لن أترك يدك!',
    fallTitle: 'السقوط',
    fallScream: 'آآآآه! آآآآه!',
    wakeTitle: 'الاستيقاظ',
    wakeAsk: 'أين أنا؟ حبيبي أين أنت؟',
    resolveTitle: 'العزيمة',
    resolveText: 'يجب أن أجده!',
    aloneIslandTitle: 'الجزيرة المهجورة',
    aloneIslandText: 'ماذا يحدث هنا؟ يجب أن أتجه شرقاً للبحث عن كايل.',
    doorShockTitle: 'دهشة',
    doorShockText: 'ما هذا؟ باب؟ على جزيرة كهذه، ومن أين أتى؟',
    thresholdTitle: 'العتبة',
    thresholdText: 'عند دخولك عبر الباب الزجاجي تلاشى صمت الجزيرة خلفك...',
    highHillTitle: 'التل العالي',
    wow: 'يا إلهي...',
    townArrivalTitle: 'شاطئ الحياة وبلدة الحياة',
    townArrivalText: 'في الأسفل تمتد أشجار النخيل، ومنازل الفطر العملاقة، وساحة الحفلات، وتمثال النحلة الكبير!',
    townWelcomeTitle: 'بلدة الحياة',
    townWelcomeText: 'انزل عبر السلالم الخشبية وتجول في البلدة. تحدث مع سكان النحل واطلب القهوة من المقهى!',
    coffeeTitle: 'قهوة طازجة',
    lemonadeTitle: 'عصير ليمون مثلج',
    needShellTitle: 'تحتاج إلى صدفة',
    needShellText: (p, o) => `اجمع ${p} صدفة من الشاطئ! (لديك: ${o})`,
    outfitBoughtText: (n) => `حصلت على زي ${n} مقابل صدفة واحدة!`,
    outfitEquippedText: (n) => `تم ارتداء ${n}!`,
    shellFoundTitle: 'تم العثور على صدفة!',
    shellFoundText: (t) => `التقطت صدفة (الإجمالي: ${t}). يمكنك شراء ملابس جديدة من المتجر!`,
    benchPermAsk: (n) => `مرحباً ${n}، هل يمكنني الجلوس بجانبك؟`,
    benchPermGranted: () => 'بالتأكيد يا فالانتين! تفضلي بالجلوس بجانبي!',
    benchSitBeside: (n) => `جلستِ بجانب ${n} للاستمتاع بالمنظر.`,
    sailorBusy: (n) => `${n}: أنا في البحر أصطاد السمك الطازج يا فالانتين!`,
    inHomeBusy: (n) => `${n}: سأخرج بعد قليل، نلتقي عند الباب!`,
  },
  hud: {
    ...EN_BUNDLE.hud,
    infoTitle: 'معلومات اللعبة',
    objectiveLabel: 'الهدف',
    nearbyInteractLabel: 'تفاعل قريب (E)',
    nearbyChatHeader: 'حديث قريب',
    skipScene: 'تخطي',
    hideControls: 'إخفاء الأزرار',
    showControls: 'إظهار الأزرار',
    mute: 'كتم الصوت',
    unmute: 'تشغيل الصوت',
    settings: 'الإعدادات',
    close: 'إغلاق',
    jump: 'قفز',
    sitOrderBtn: 'اطلب مشروباً',
    standUpBtn: 'انهض',
    standUpTableBtn: 'غادر الطاولة',
    endingTitle: 'اللقاء في السماء',
    exploreTown: 'تجول في البلدة',
    playAgain: 'العب مجدداً',
  },
  menus: {
    cafeTitle: 'مقهى الفطر',
    cafeDesc: 'اختر مشروباً طازجاً من الباريستا شكر.',
    coffee: 'قهوة',
    coffeeSub: 'ساخنة وطازجة',
    lemonade: 'ليموناضة',
    lemonadeSub: 'مثلجة ومنعشة',
    shopTitle: 'متجر الحياة',
    shopDesc: 'استبدل أصداف الشاطئ بملابس المصممة إيبك.',
    equipped: 'مرتدى',
    wear: 'ارتداء',
    shellUnit: 'صدفة',
    outfits: {
      classic: 'بحار كلاسيكي',
      coral: 'صيف المرجان',
      emerald: 'ساحل الزمرد',
      honey: 'زهرة العسل',
      lavender: 'بلدة اللافندر',
    },
  },
  prompts: {
    ...EN_BUNDLE.prompts,
    beeVillagerSub: 'من سكان النحل',
    talkTo: (n) => `تحدث مع ${n}`,
    baristaSub: 'باريستا · تحدث واطلب',
    tailorSub: 'مصممة · تحدث واختر ملابس',
    cafeMenuLabel: 'قائمة المقهى',
    cafeTableSit: 'اجلس على الطاولة',
    cafeStoolSit: 'اجلس على المقعد',
    shopLookLabel: 'تصفح المتجر',
    shopRackLabel: 'تفقد حامل الملابس',
    mailboxLabel: (n) => `صندوق بريد: ${n}`,
    mailboxSub: 'اقرأ الاسم',
    concertBenchLabel: 'اجلس في الحفل',
    benchLabel: 'اجلس على المقعد',
    askSitLabel: 'اطلب الإذن بالجلوس',
    askSitSub: (n) => `${n} جالس · استأذن أولاً`,
    sitBesideLabel: 'اجلس بجانبه',
    sitBesideSub: (n) => `${n} وافق · اجلس الآن`,
    shellCollectLabel: 'التقط الصدفة',
    doorLabel: 'افتح الباب',
  },
  settings: {
    ...EN_BUNDLE.settings,
    title: 'الإعدادات',
    tabSettings: 'الإعدادات',
    tabGraphics: 'الرسومات',
    tabControls: 'التحكم',
    tabSaves: 'حفظ اللعبة',
    tabCheats: 'الغش',
    languageLabel: 'لغة اللعبة',
    soundStatus: 'حالة الصوت',
    muted: 'صامت',
    on: 'مُفعّل',
    off: 'مُعطل',
    volume: 'مستوى الصوت',
    cameraSens: 'حساسية الكاميرا',
    touchControls: 'أزرار اللمس',
    dayNightCycle: 'دورة الليل والنهار',
    minimapHud: 'الخريطة المصغرة',
    show: 'إظهار',
    hide: 'مخفي',
    graphicsQuality: 'جودة الرسومات',
    low: 'منخفضة',
    medium: 'متوسطة',
    high: 'عالية',
    lowBatteryHint: 'الوضع المنخفض يحسن عمر البطارية على الجوال.',
    actionsTitle: 'إجراءات اللعبة',
    teleportMeadow: 'الانتقال إلى مرج البحارة',
    undoPos: 'إرجاع الموقع',
    restart: 'إعادة البدء',
    mainMenu: 'القائمة الرئيسية',
    resetDefaults: 'إعادة ضبط',
    ok: 'متابعة',
    controlsGuideTitle: 'دليل التحكم (الجوال والكمبيوتر)',
    mobileTitle: 'تحكم الجوال',
    dragCam: 'اسحب الشاشة · الكاميرا',
    analogWalk: 'عصا التحكم · تحرك',
    interactShort: 'تفاعل',
    jumpShort: 'قفز',
    pcTitle: 'الكمبيوتر (لوحة المفاتيح والفأرة)',
    moveLabel: 'تحرك',
    orArrows: 'أو الأسهم',
    cameraLabel: 'الكاميرا',
    mouseDrag: 'سحب الفأرة',
    spaceKey: 'مسافة',
    jumpGlide: 'قفز / تحليق',
    infoKey: 'معلومات',
    soundKey: 'صوت',
    settingsKey: 'إعدادات',
  },
  roles: { villager: 'نحلة قروية', barista: 'باريستا', tailor: 'مصممة أزياء' },
  npcPairChats: [
    {
      textA: 'البحر هادئ اليوم، ستعود قوارب الصيد بصيد وفير!',
      textB: 'نعم! ولنلتقِ مساءً في الحفل الموسيقي بالساحة.',
    },
    {
      textA: 'عصير الليمون في مقهى الفطر منعش جداً اليوم.',
      textB: 'أتفق معك، لنشرب كوباً قبل التوجه إلى الشاطئ!',
    },
  ],
});

const LOCALES: Record<GameLanguage, LocaleBundle> = {
  tr: TR_BUNDLE,
  az: AZ_BUNDLE,
  en: EN_BUNDLE,
  de: DE_BUNDLE,
  it: IT_BUNDLE,
  ru: RU_BUNDLE,
  zh: ZH_BUNDLE,
  ja: JA_BUNDLE,
  th: TH_BUNDLE,
  ar: AR_BUNDLE,
};

export function getLocale(lang: GameLanguage | undefined): LocaleBundle {
  return LOCALES[lang ?? 'tr'] ?? TR_BUNDLE;
}

export function isRtlLanguage(lang: GameLanguage | undefined): boolean {
  return lang === 'ar';
}

export function getDrinkLabel(drink: DrinkType, lang: GameLanguage): string {
  const t = getLocale(lang);
  if (drink === 'kahve') return t.menus.coffee;
  if (drink === 'cay') return t.menus.tea;
  return t.menus.lemonade;
}

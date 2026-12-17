import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ValatineEngine } from './game/ValatineEngine';
import { getLocale, isRtlLanguage, LANGUAGE_OPTIONS, type GameLanguage } from './game/i18n';
import { readSyncSavedGame } from './game/saveStorage';
import {
  DEFAULT_SETTINGS,
  GRAPHICS_PRESET_CONFIGS,
  normalizeGameSettings,
  type CameraPoseId,
  type DrinkType,
  type GameSettings,
  type GameStateSnapshot,
  type HouseKeyMaterialId,
  type InventoryItemId,
  type RestaurantDishId,
  type VirtualInputState,
  type WardrobeColorSlot,
} from './game/types';

const SETTINGS_STORAGE_KEY = 'valatine_settings_v1';

function loadSavedSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return normalizeGameSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const INITIAL_STATE: GameStateSnapshot = {
  phase: 'title',
  zone: 'Gökyüzü Teknesi',
  objective: 'Yolculuğa başlamak için oyuna gir',
  doorUnlocked: true,
  activePrompt: null,
  storyBeat: null,
  nearbyChat: null,
  overheadChats: [],
  introProgress: 0,
  screenFade: 0,
  muted: false,
  canGlide: false,
  isSitting: false,
  isAtCafeSeat: false,
  isAtRestaurantTable: false,
  restaurantOrderBusy: false,
  hasDeliveredDish: false,
  isEatingMeal: false,
  isSippingDrink: false,
  activeDrink: null,
  activeFruit: null,
  activeMenu: null,
  equippedOutfitId: 'classic',
  ownedOutfits: ['classic'],
  equippedHatId: 'none',
  ownedHats: ['none'],
  equippedBagId: 'none',
  ownedBags: ['none'],
  equippedRaincoatId: 'none',
  ownedRaincoats: ['none'],
  equippedSockId: 'none',
  ownedSocks: ['none'],
  equippedShoeId: 'classic',
  ownedShoes: ['classic'],
  wardrobeColors: {},
  equippedSwordId: null,
  ownedSwords: [],
  ownedFruits: [],
  craftedHouseKeys: [],
  woodCount: 0,
  appleCount: 0,
  tentFabricCount: 0,
  treeChopProgress: 0,
  nearChoppableTree: false,
  equippedInventoryItem: null,
  cameraModeActive: false,
  cameraSelfieMode: false,
  cameraDroneMode: false,
  cameraZoomLevel: 1.0,
  activePoseId: 'none',
  seashells: 0,
  seashellCollectedSeq: 0,
  gold: 0,
  goldShards: 0,
  completedQuestsCount: 0,
  completedSideQuestsCount: 0,
  playerX: 0,
  playerZ: 0,
  playerYaw: Math.PI / 2,
  camYaw: 0,
  timeOfDay: 10.5,
  moonMode: 'half',
  isRaining: false,
  minimapUnlocked: false,
  npcMarkers: [],
  playerName: 'Meryem',
  playerLevel: 1,
  blackScreenText: null,
  blackScreenImage: null,
  forestDiscoveryAlert: null,
  deathPrompt: null,
  namePromptOpen: false,
  canSkipAnimation: false,
  mikeQuest: null,
  sideQuest: null,
  hunger: 100,
  thirst: 100,
  showVitalsHud: false,
  cheatNoThirst: false,
  cheatNoHunger: false,
  webglError: null,
};

type BootStage = 'splash' | 'black' | 'language' | 'graphics' | 'ready';

const GRAPHICS_COMPARISON_IMAGE = '/assets/aistudio/Alma_ba__nda_qrafika_s_viyy_l_ri_c4292068.png';

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ValatineEngine | null>(null);
  const [gameState, setGameState] = useState<GameStateSnapshot>(INITIAL_STATE);
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings());
  const [bootStage, setBootStage] = useState<BootStage>('splash');
  const [bootGfxImgFailed, setBootGfxImgFailed] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => readSyncSavedGame() !== null);

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setBootStage('black');
    }, 20000);
    const t2 = window.setTimeout(() => {
      setBootStage('language');
    }, 20500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ValatineEngine(container, (snapshot) => {
      setGameState(snapshot);
    });
    engine.applySettings(settings);
    engine.setOnCameraDistanceChange((cameraDistance) => {
      setSettings((prev) => {
        if (Math.abs(prev.cameraDistance - cameraDistance) < 0.02) return prev;
        const next = normalizeGameSettings({ ...prev, cameraDistance });
        try {
          localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    });
    engineRef.current = engine;
    setHasSavedGame(engine.hasSavedGame());

    let cancelled = false;
    void engine.hydrateSavedGameAsync().then((found) => {
      if (!cancelled && found) {
        setHasSavedGame(true);
      }
    });

    return () => {
      cancelled = true;
      engine.setOnCameraDistanceChange(null);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = normalizeGameSettings({ ...prev, ...partial });
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  const handleSelectBootLanguage = useCallback(
    (lang: GameLanguage) => {
      handleUpdateSettings({ language: lang });
      setBootStage('graphics');
    },
    [handleUpdateSettings],
  );

  const handleSelectBootGraphics = useCallback(
    (preset: 'low' | 'medium' | 'high' | 'ultra') => {
      handleUpdateSettings({
        graphicsPreset: preset,
        ...GRAPHICS_PRESET_CONFIGS[preset],
      });
    },
    [handleUpdateSettings],
  );

  const handleConfirmBootGraphics = useCallback(() => {
    setBootStage('ready');
  }, []);

  const handleResetSettings = useCallback(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch {
      // ignore
    }
    setSettings(DEFAULT_SETTINGS);
    engineRef.current?.applySettings(DEFAULT_SETTINGS);
  }, []);

  const handleStartGame = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  const handleSkipIntro = useCallback(() => {
    engineRef.current?.skipIntro();
  }, []);

  const handleJumpChapter = useCallback((target: 'island' | 'open_world' | 'sailor_meadow') => {
    engineRef.current?.jumpDirectlyToChapter(target);
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleContinueFreeRoam = useCallback(() => {
    engineRef.current?.continueFreeRoam();
  }, []);

  const handleUndoPosition = useCallback(() => {
    engineRef.current?.resetToCheckpoint();
  }, []);

  const handleSaveGame = useCallback((): boolean => {
    const ok = engineRef.current?.saveGameProgress() ?? false;
    if (ok) setHasSavedGame(true);
    return ok;
  }, []);

  const handleLoadGame = useCallback((): boolean => {
    const engine = engineRef.current;
    if (!engine) return false;
    const ok = engine.loadSavedGame();
    if (ok) {
      setHasSavedGame(true);
      return true;
    }
    void engine.hydrateSavedGameAsync().then((found) => {
      if (found) {
        setHasSavedGame(true);
        engine.loadSavedGame();
      }
    });
    return false;
  }, []);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleVirtualInput = useCallback((partial: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(partial);
  }, []);

  const handleDismissStoryBeat = useCallback(() => {
    engineRef.current?.dismissStoryBeat();
  }, []);

  const handleAdvanceCutscene = useCallback(() => {
    engineRef.current?.advanceDialogueOrCutscene();
  }, []);

  const handleConfirmDeathRetry = useCallback(() => {
    engineRef.current?.confirmDeathRetry();
  }, []);

  const handleOrderDrink = useCallback((drink: DrinkType) => {
    engineRef.current?.orderDrink(drink);
  }, []);

  const handleOrderRestaurantDish = useCallback((dishId: RestaurantDishId) => {
    engineRef.current?.orderRestaurantDish(dishId);
  }, []);

  const handleEquipOutfit = useCallback((outfitId: string) => {
    engineRef.current?.equipOutfit(outfitId);
  }, []);

  const handleEquipHat = useCallback((hatId: string) => {
    engineRef.current?.equipHat(hatId);
  }, []);

  const handleEquipBag = useCallback((bagId: string) => {
    engineRef.current?.equipBag(bagId);
  }, []);

  const handleEquipRaincoat = useCallback((raincoatId: string) => {
    engineRef.current?.equipRaincoat(raincoatId);
  }, []);

  const handleEquipSock = useCallback((sockId: string) => {
    engineRef.current?.equipSock(sockId);
  }, []);

  const handleEquipShoe = useCallback((shoeId: string) => {
    engineRef.current?.equipShoe(shoeId);
  }, []);

  const handleSetWardrobeColor = useCallback((slot: WardrobeColorSlot, hex: string | null) => {
    engineRef.current?.setWardrobeColor(slot, hex);
  }, []);

  const handleResetWardrobeColors = useCallback(() => {
    engineRef.current?.resetWardrobeColors();
  }, []);

  const handleRotateDressing = useCallback((deltaYaw: number) => {
    engineRef.current?.rotateDressingPreview(deltaYaw);
  }, []);

  const handleBuySword = useCallback((swordId: string | null) => {
    engineRef.current?.buyOrEquipSword(swordId);
  }, []);

  const handleMergeGoldShards = useCallback(() => {
    engineRef.current?.mergeGoldShards();
  }, []);

  const handleBuyFruit = useCallback((fruitId: string) => {
    engineRef.current?.buyFruit(fruitId);
  }, []);

  const handleCraftHouseKey = useCallback(
    (spec: {
      doorLabel: string;
      lengthMm: number;
      thicknessMm: number;
      cutDepthMm: number;
      pins: number;
      material: HouseKeyMaterialId;
    }) => {
      engineRef.current?.craftHouseKey(spec);
    },
    [],
  );

  const handleCloseMenu = useCallback(() => {
    engineRef.current?.closeMenu();
  }, []);

  const handleOpenCafeMenu = useCallback(() => {
    engineRef.current?.openCafeMenu();
  }, []);

  const handleOpenRestaurantMenu = useCallback(() => {
    engineRef.current?.openRestaurantMenu();
  }, []);

  const handleOpenBuildMenu = useCallback(() => {
    engineRef.current?.openBuildMenu();
  }, []);

  const handleBuyTentFabric = useCallback(() => {
    engineRef.current?.buyTentFabric();
  }, []);

  const handleBuildTent = useCallback(() => {
    engineRef.current?.buildAndPlaceTent();
  }, []);

  const handleTreeActionHeld = useCallback((held: boolean) => {
    engineRef.current?.setTreeActionHeld(held);
  }, []);

  const handleEatRestaurantMeal = useCallback(() => {
    engineRef.current?.eatRestaurantMeal();
  }, []);

  const handleSipDrink = useCallback(() => {
    engineRef.current?.sipActiveDrink();
  }, []);

  const handleStandUp = useCallback(() => {
    engineRef.current?.standUp(true);
  }, []);

  const handleSubmitPlayerName = useCallback((name: string) => {
    engineRef.current?.submitPlayerName(name);
  }, []);

  const handleCheatRain = useCallback(
    (active: boolean) => {
      handleUpdateSettings({ disableRain: !active });
      engineRef.current?.setCheatRain(active);
    },
    [handleUpdateSettings],
  );

  const handleCheatTimeOfDay = useCallback((hour: number) => {
    engineRef.current?.setCheatTimeOfDay(hour);
  }, []);

  const handleCheatMoonMode = useCallback((mode: 'none' | 'half' | 'full') => {
    engineRef.current?.setCheatMoonMode(mode);
  }, []);

  const handleCheatAddResource = useCallback((kind: 'seashells' | 'wood' | 'tentFabric' | 'gold') => {
    engineRef.current?.addCheatResource(kind, 1200);
  }, []);

  const handleCheatNoThirst = useCallback((active: boolean) => {
    engineRef.current?.setCheatNoThirst(active);
  }, []);

  const handleCheatNoHunger = useCallback((active: boolean) => {
    engineRef.current?.setCheatNoHunger(active);
  }, []);

  const handleWeaponAttack = useCallback(() => {
    engineRef.current?.performWeaponAttack();
  }, []);

  const handleCheatGrantTool = useCallback((toolId: 'wood_axe' | 'hunting_spear' | 'hand_saw') => {
    engineRef.current?.grantCheatTool(toolId);
  }, []);

  const handleToggleInventoryItem = useCallback((item: InventoryItemId) => {
    engineRef.current?.toggleInventoryItem(item);
  }, []);

  const handleCloseCameraMode = useCallback(() => {
    engineRef.current?.closeCameraMode();
  }, []);

  const handleToggleCameraSelfie = useCallback(() => {
    engineRef.current?.toggleCameraSelfie();
  }, []);

  const handleToggleCameraDrone = useCallback(() => {
    engineRef.current?.toggleCameraDrone();
  }, []);

  const handleStepCameraZoom = useCallback((delta: number) => {
    engineRef.current?.stepCameraZoom(delta);
  }, []);

  const handleSetCameraPose = useCallback((poseId: CameraPoseId) => {
    engineRef.current?.setCameraPose(poseId);
  }, []);

  const handleCapturePhoto = useCallback(async () => {
    return (await engineRef.current?.capturePhotoBlob()) ?? null;
  }, []);

  const handleStartVideoRecording = useCallback(() => {
    return engineRef.current?.startVideoRecording() ?? false;
  }, []);

  const handleStopVideoRecording = useCallback(async () => {
    return (await engineRef.current?.stopVideoRecording()) ?? null;
  }, []);

  const thirstyOverlayOpacity =
    bootStage === 'ready' &&
    (gameState.phase === 'open_world' ||
      gameState.phase === 'sailor_meadow' ||
      gameState.phase === 'whispering_forest') &&
    !gameState.cameraModeActive &&
    !gameState.canSkipAnimation &&
    gameState.activeMenu !== 'shop' &&
    gameState.thirst <= 30
      ? Math.min(0.65, 0.2 + ((30 - Math.max(0, gameState.thirst)) / 30) * 0.45)
      : 0;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b101b]">
      {/* Dedicated isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />
      {thirstyOverlayOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[5] transition-opacity duration-500"
          style={{
            opacity: thirstyOverlayOpacity,
            background:
              'radial-gradient(circle at 50% 50%, rgba(12, 18, 32, 0) 46%, rgba(8, 13, 24, 0.72) 86%, rgba(5, 8, 16, 0.92) 100%)',
          }}
        />
      )}

      {/* Semantic HUD Overlay (revealed after language selection) */}
      {bootStage === 'ready' && (
        <GameHud
          state={gameState}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSettings={handleResetSettings}
          onStartGame={handleStartGame}
          onSkipIntro={handleSkipIntro}
          onJumpChapter={handleJumpChapter}
          onInteract={handleInteract}
          onContinueFreeRoam={handleContinueFreeRoam}
          onUndoPosition={handleUndoPosition}
          onSaveGame={handleSaveGame}
          onLoadGame={handleLoadGame}
          hasSavedGame={hasSavedGame}
          onReturnToTitle={handleReturnToTitle}
          onVirtualInput={handleVirtualInput}
          onDismissStoryBeat={handleDismissStoryBeat}
          onAdvanceCutscene={handleAdvanceCutscene}
          onConfirmDeathRetry={handleConfirmDeathRetry}
          onOrderDrink={handleOrderDrink}
          onOrderRestaurantDish={handleOrderRestaurantDish}
          onEquipOutfit={handleEquipOutfit}
          onEquipHat={handleEquipHat}
          onEquipBag={handleEquipBag}
          onEquipRaincoat={handleEquipRaincoat}
          onEquipSock={handleEquipSock}
          onEquipShoe={handleEquipShoe}
          onSetWardrobeColor={handleSetWardrobeColor}
          onResetWardrobeColors={handleResetWardrobeColors}
          onRotateDressing={handleRotateDressing}
          onBuySword={handleBuySword}
          onMergeGoldShards={handleMergeGoldShards}
          onBuyFruit={handleBuyFruit}
          onCraftHouseKey={handleCraftHouseKey}
          onCloseMenu={handleCloseMenu}
          onOpenCafeMenu={handleOpenCafeMenu}
          onOpenRestaurantMenu={handleOpenRestaurantMenu}
          onOpenBuildMenu={handleOpenBuildMenu}
          onBuyTentFabric={handleBuyTentFabric}
          onBuildTent={handleBuildTent}
          onTreeActionHeld={handleTreeActionHeld}
          onWeaponAttack={handleWeaponAttack}
          onEatRestaurantMeal={handleEatRestaurantMeal}
          onSipDrink={handleSipDrink}
          onStandUp={handleStandUp}
          onSubmitPlayerName={handleSubmitPlayerName}
          onCheatRain={handleCheatRain}
          onCheatTimeOfDay={handleCheatTimeOfDay}
          onCheatMoonMode={handleCheatMoonMode}
          onCheatAddResource={handleCheatAddResource}
          onCheatNoThirst={handleCheatNoThirst}
          onCheatNoHunger={handleCheatNoHunger}
          onCheatGrantTool={handleCheatGrantTool}
          onToggleInventoryItem={handleToggleInventoryItem}
          onCloseCameraMode={handleCloseCameraMode}
          onToggleCameraSelfie={handleToggleCameraSelfie}
          onToggleCameraDrone={handleToggleCameraDrone}
          onStepCameraZoom={handleStepCameraZoom}
          onSetCameraPose={handleSetCameraPose}
          onCapturePhoto={handleCapturePhoto}
          onStartVideoRecording={handleStartVideoRecording}
          onStopVideoRecording={handleStopVideoRecording}
        />
      )}

      {/* Boot Sequence: ThatSkyTurki presents -> pure black -> Language -> Graphics -> Ready */}
      {bootStage !== 'ready' && (
        <div
          dir={bootStage === 'graphics' && isRtlLanguage(settings.language) ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05070e] px-4 py-4 overflow-y-auto select-none"
          style={{
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            paddingTop: 'max(1rem, env(safe-area-inset-top))',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          {(bootStage === 'splash' || bootStage === 'black') && (
            <div
              className={`text-center transition-opacity duration-500 ${
                bootStage === 'splash' ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <p className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold tracking-[0.14em] text-slate-100">
                ThatSkyTurki presents
              </p>
            </div>
          )}

          {bootStage === 'language' && (
            <div className="w-full max-w-2xl text-center my-auto">
              <div className="flex justify-end mb-3">
                <PWAInstallButton compact />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-amber-200 mb-4 sm:mb-5">
                Oyun için dil seç
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-2.5">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => handleSelectBootLanguage(opt.code)}
                    className="group flex flex-col items-center justify-center gap-0.5 px-3 py-2.5 sm:py-3 rounded-xl border border-white/15 bg-[#0e1628] hover:bg-amber-300/18 hover:border-amber-300/65 text-slate-100 transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-50 group-hover:text-amber-200">
                      {opt.nativeName}
                    </span>
                    <span className="text-[10px] text-slate-400">{opt.turkishName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {bootStage === 'graphics' && (() => {
            const bootT = getLocale(settings.language).bootGraphics;
            const activePreset: 'low' | 'medium' | 'high' | 'ultra' =
              settings.grassDetail === 'low'
                ? 'low'
                : settings.grassDetail === 'medium'
                  ? 'medium'
                  : settings.grassDetail === 'extra'
                    ? 'ultra'
                    : 'high';

            return (
              <div className="w-full max-w-xl my-auto flex flex-col items-center gap-4 rounded-2xl border border-white/12 bg-[#0a1020]/95 p-4 sm:p-6 shadow-2xl">
                <div className="w-full flex items-center justify-between gap-2">
                  <div className="w-24 hidden sm:block" />
                  <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-wide text-amber-200 text-center flex-1">
                    {bootT.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setBootStage('language')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0f182e] hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer shrink-0"
                  >
                    {bootT.backToLanguage}
                  </button>
                </div>

                {/* Tap-to-select 4-Quadrant Comparison Artwork */}
                <div className="relative aspect-square w-full max-w-[420px] rounded-xl overflow-hidden border border-white/15 bg-[#0e1628] shadow-xl">
                  {!bootGfxImgFailed ? (
                    <img
                      src={GRAPHICS_COMPARISON_IMAGE}
                      alt={bootT.title}
                      referrerPolicy="no-referrer"
                      onError={() => setBootGfxImgFailed(true)}
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-full grid grid-cols-2 grid-rows-2 text-xs font-semibold text-slate-200">
                      <div className="flex items-center justify-center bg-slate-800">1</div>
                      <div className="flex items-center justify-center bg-slate-700">2</div>
                      <div className="flex items-center justify-center bg-emerald-900">3</div>
                      <div className="flex items-center justify-center bg-amber-900">4</div>
                    </div>
                  )}
                  <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                    {(['low', 'medium', 'high', 'ultra'] as const).map((quadPreset) => {
                      const isSelected = activePreset === quadPreset;
                      return (
                        <button
                          key={quadPreset}
                          type="button"
                          aria-label={quadPreset}
                          onClick={() => handleSelectBootGraphics(quadPreset)}
                          className={`cursor-pointer transition-all ${
                            isSelected
                              ? 'ring-3 ring-inset ring-amber-300 bg-transparent'
                              : 'bg-[#05070e]/42 hover:bg-[#05070e]/15'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmBootGraphics}
                  className="w-full max-w-[420px] min-h-[46px] px-4 py-3 rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer"
                >
                  {bootT.confirmBtn}
                </button>
              </div>
            );
          })()}
        </div>
      )}
    </main>
  );
}

export default App;

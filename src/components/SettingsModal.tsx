import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CloudFog,
  CloudRain,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Gamepad2,
  Globe,
  Hammer,
  Home,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  Mountain,
  RotateCcw,
  Save,
  Ship,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
  Undo2,
  Unlock,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { getLocale, isRtlLanguage, LANGUAGE_OPTIONS } from '../game/i18n';
import { STANDALONE_GAME_URL, usePWAInstall } from '../hooks/usePWAInstall';
import {
  GRAPHICS_PRESET_CONFIGS,
  type GamePhase,
  type GameSettings,
  type GrassDetailLevel,
  type NpcDensityLevel,
  type ShadowQualityLevel,
  type WorldZone,
} from '../game/types';
import { formatGameClock } from '../game/worldMapData';

type SettingsTab = 'settings' | 'graphics' | 'controls' | 'saves' | 'cheats';
type SettingRowKey =
  | 'language'
  | 'sound'
  | 'volume'
  | 'camera'
  | 'dayNight'
  | 'touchControls'
  | 'minimap';

type GraphicsRowKey =
  | 'grass'
  | 'fpsLimit'
  | 'motionBlur'
  | 'sunRays'
  | 'shadows'
  | 'fog'
  | 'disableRain'
  | 'rainEffects'
  | 'npcDensity'
  | 'terrainTextures';

interface SettingsModalProps {
  open: boolean;
  phase: GamePhase;
  zone?: WorldZone;
  timeOfDay?: number;
  isRaining?: boolean;
  moonMode?: 'none' | 'half' | 'full';
  minimapUnlocked?: boolean;
  cheatNoThirst?: boolean;
  cheatNoHunger?: boolean;
  settings: GameSettings;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetDefaults: () => void;
  onUndoPosition: () => void;
  onSaveGame: () => boolean;
  onLoadGame: () => boolean;
  hasSavedGame: boolean;
  onTeleportMushroom: () => void;
  onTeleportMeadow: () => void;
  onCheatRain: (active: boolean) => void;
  onCheatTimeOfDay: (hour: number) => void;
  onCheatMoonMode: (mode: 'none' | 'half' | 'full') => void;
  onCheatAddResource: (kind: 'seashells' | 'wood' | 'tentFabric' | 'gold') => void;
  onCheatNoThirst: (active: boolean) => void;
  onCheatNoHunger: (active: boolean) => void;
  onCheatGrantTool: (toolId: 'wood_axe' | 'hunting_spear' | 'hand_saw') => void;
  onRestartGame: () => void;
  onReturnToTitle: () => void;
}

const KeyCap: React.FC<{ label: string; wide?: boolean; accent?: 'amber' | 'teal' }> = ({
  label,
  wide = false,
  accent,
}) => (
  <span
    className={`inline-flex items-center justify-center rounded border text-[10px] font-semibold leading-none select-none shadow-[0_2px_0_0_rgba(15,23,42,0.9)] ${
      wide ? 'px-3 h-6' : 'min-w-[24px] h-6 px-1.5'
    } ${
      accent === 'amber'
        ? 'bg-amber-300/20 border-amber-300/55 text-amber-200'
        : accent === 'teal'
          ? 'bg-teal-400/20 border-teal-400/55 text-teal-200'
          : 'bg-[#172136] border-white/20 text-slate-100'
    }`}
  >
    {label}
  </span>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  phase,
  zone = 'Gökyüzü Teknesi',
  timeOfDay = 10.5,
  isRaining = false,
  moonMode = 'half',
  minimapUnlocked = true,
  cheatNoThirst = false,
  cheatNoHunger = false,
  settings,
  onClose,
  onUpdateSettings,
  onResetDefaults,
  onUndoPosition,
  onSaveGame,
  onLoadGame,
  hasSavedGame,
  onTeleportMushroom,
  onTeleportMeadow,
  onCheatRain,
  onCheatTimeOfDay,
  onCheatMoonMode,
  onCheatAddResource,
  onCheatNoThirst,
  onCheatNoHunger,
  onCheatGrantTool,
  onRestartGame,
  onReturnToTitle,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('settings');
  const [focusedRow, setFocusedRow] = useState<SettingRowKey>('language');
  const [focusedGfxRow, setFocusedGfxRow] = useState<GraphicsRowKey>('grass');
  const [cheatPassword, setCheatPassword] = useState('');
  const [cheatsUnlocked, setCheatsUnlocked] = useState(false);
  const [cheatError, setCheatError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      const tabs: SettingsTab[] = ['settings', 'graphics', 'controls', 'saves', 'cheats'];
      const idx = tabs.indexOf(activeTab);
      if (e.code === 'KeyQ') {
        setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length]);
      } else if (e.code === 'KeyE') {
        setActiveTab(tabs[(idx + 1) % tabs.length]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeTab]);

  if (!open) return null;

  const t = getLocale(settings.language);
  const rtl = isRtlLanguage(settings.language);
  const isInPlayableWorld =
    phase === 'island' ||
    phase === 'open_world' ||
    phase === 'sailor_meadow' ||
    phase === 'whispering_forest';
  const isInGame = phase !== 'title';
  const isNight = timeOfDay < 6 || timeOfDay >= 19;

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'settings', label: t.settings.tabSettings, icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'graphics', label: t.settings.tabGraphics, icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'controls', label: t.settings.tabControls, icon: <Gamepad2 className="w-3.5 h-3.5" /> },
    { id: 'saves', label: t.settings.tabSaves, icon: <Save className="w-3.5 h-3.5" /> },
    { id: 'cheats', label: t.settings.tabCheats, icon: <KeyRound className="w-3.5 h-3.5" /> },
  ];

  const cycleLanguage = (dir: -1 | 1) => {
    const idx = LANGUAGE_OPTIONS.findIndex((l) => l.code === settings.language);
    const nextIdx = (idx + dir + LANGUAGE_OPTIONS.length) % LANGUAGE_OPTIONS.length;
    onUpdateSettings({ language: LANGUAGE_OPTIONS[nextIdx].code });
  };

  const currentLang =
    LANGUAGE_OPTIONS.find((l) => l.code === settings.language) ?? LANGUAGE_OPTIONS[0];

  const rowInspector: Record<SettingRowKey, { title: string; hint: string }> = {
    language: {
      title: t.settings.languageLabel,
      hint: currentLang.nativeName,
    },
    sound: {
      title: t.settings.soundStatus,
      hint: settings.muted ? t.settings.muted : t.settings.on,
    },
    volume: {
      title: t.settings.volume,
      hint: `${Math.round(settings.volume * 100)}%`,
    },
    camera: {
      title: t.settings.cameraSens,
      hint: `${settings.cameraSensitivity.toFixed(1)}x`,
    },
    dayNight: {
      title: t.settings.dayNightCycle,
      hint: t.settings.dayNightCycleHint,
    },
    touchControls: {
      title: t.settings.touchControls,
      hint: settings.showTouchControls ? t.settings.show : t.settings.hide,
    },
    minimap: {
      title: t.settings.minimapHud,
      hint: minimapUnlocked ? t.settings.minimapHudHint : t.hud.minimapLockedHint,
    },
  };

  const grassOptions: { id: GrassDetailLevel; label: string }[] = [
    { id: 'low', label: t.settings.low },
    { id: 'medium', label: t.settings.medium },
    { id: 'high', label: t.settings.high },
    { id: 'extra', label: t.settings.ultra },
  ];

  const shadowOptions: { id: ShadowQualityLevel; label: string }[] = [
    { id: 'off', label: t.settings.shadowOff },
    { id: 'low', label: t.settings.low },
    { id: 'medium', label: t.settings.medium },
    { id: 'high', label: t.settings.high },
  ];

  const npcOptions: { id: NpcDensityLevel; label: string }[] = [
    { id: 'low', label: t.settings.low },
    { id: 'medium', label: t.settings.medium },
    { id: 'high', label: t.settings.high },
  ];

  const grassDescMap: Record<GrassDetailLevel, string> = {
    low: t.settings.grassDetailLow,
    medium: t.settings.grassDetailMedium,
    high: t.settings.grassDetailHigh,
    extra: t.settings.grassDetailExtra,
  };

  const npcDescMap: Record<NpcDensityLevel, string> = {
    low: t.settings.npcLowDesc,
    medium: t.settings.npcMediumDesc,
    high: t.settings.npcHighDesc,
  };

  const gfxInspector: Record<GraphicsRowKey, { title: string; hint: string }> = {
    grass: {
      title: t.settings.grassDetailLabel,
      hint: grassDescMap[settings.grassDetail],
    },
    fpsLimit: {
      title: t.settings.fpsLimitLabel,
      hint: t.settings.fpsLimitHint,
    },
    motionBlur: {
      title: t.settings.motionBlurLabel,
      hint: t.settings.motionBlurHint,
    },
    sunRays: {
      title: t.settings.sunRaysLabel,
      hint: t.settings.sunRaysHint,
    },
    shadows: {
      title: t.settings.shadowQualityLabel,
      hint: shadowOptions.find((s) => s.id === settings.shadowQuality)?.label ?? t.settings.medium,
    },
    fog: {
      title: t.settings.fogLabel,
      hint: t.settings.fogHint,
    },
    disableRain: {
      title: t.settings.disableRainLabel,
      hint: t.settings.disableRainHint,
    },
    rainEffects: {
      title: t.settings.rainEffectsLabel,
      hint: t.settings.rainEffectsHint,
    },
    npcDensity: {
      title: t.settings.npcDensityLabel,
      hint: `${npcDescMap[settings.npcDensity]} (${t.settings.npcDensityHint})`,
    },
    terrainTextures: {
      title: t.settings.terrainTexturesLabel,
      hint: t.settings.terrainTexturesHint,
    },
  };

  const handleUnlockCheats = (e: React.FormEvent) => {
    e.preventDefault();
    if (cheatPassword.trim() === 'turki') {
      setCheatsUnlocked(true);
      setCheatError(false);
    } else {
      setCheatError(true);
    }
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/90 p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        dir={rtl ? 'rtl' : 'ltr'}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#0a0f1c] border border-white/15 rounded-lg overflow-hidden shadow-2xl text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="bg-[#0e1526] border-b border-white/12 px-4 pt-3 pb-0">
          <div className="flex items-center justify-between gap-3 pb-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-display text-xl sm:text-2xl font-bold tracking-wider text-amber-300 leading-none">
                VALATINE
              </span>
              <span className="h-4 w-px bg-white/15" />
              <span className="text-xs font-medium text-slate-300 truncate">
                {t.zones[zone]}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-200 bg-[#070b14] border border-white/12 px-2.5 py-1 rounded">
                {isNight ? (
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span className="font-mono-num tabular-nums">{formatGameClock(timeOfDay)}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="flex items-center justify-center w-8 h-8 rounded text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Horizontal Tabs */}
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar" aria-label={t.settings.title}>
            <span className="hidden md:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-semibold bg-white/10 text-slate-300 rounded mr-1">
              Q
            </span>
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold tracking-wider uppercase border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-amber-300 bg-white/10 text-amber-200'
                      : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/5'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <span className="hidden md:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-semibold bg-white/10 text-slate-300 rounded ml-1">
              E
            </span>
          </nav>
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {/* TAB 1: AYARLAR (SETTINGS) */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3.5">
              <div className="space-y-1 bg-[#0d1424] border border-white/10 rounded p-1.5">
                {/* 1. Language */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFocusedRow('language')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setFocusedRow('language');
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'language'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{t.settings.languageLabel}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedRow('language');
                        cycleLanguage(-1);
                      }}
                      className="p-0.5 rounded hover:bg-black/15 cursor-pointer"
                      aria-label="Previous language"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs min-w-[80px] text-center">{currentLang.nativeName}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFocusedRow('language');
                        cycleLanguage(1);
                      }}
                      className="p-0.5 rounded hover:bg-black/15 cursor-pointer"
                      aria-label="Next language"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 2. Sound On/Muted */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedRow('sound');
                    onUpdateSettings({ muted: !settings.muted });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedRow('sound');
                      onUpdateSettings({ muted: !settings.muted });
                    }
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'sound'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs">
                    {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{t.settings.soundStatus}</span>
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-black/20">
                    {settings.muted ? t.settings.muted : t.settings.on}
                  </span>
                </div>

                {/* 3. Volume Slider */}
                <div
                  onClick={() => setFocusedRow('volume')}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'volume'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="text-xs shrink-0">{t.settings.volume}</span>
                  <div className="flex items-center gap-2 w-36 sm:w-44">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(settings.volume * 100)}
                      onChange={(e) =>
                        onUpdateSettings({
                          volume: Number(e.target.value) / 100,
                          muted: Number(e.target.value) === 0 ? true : settings.muted,
                        })
                      }
                      className="w-full h-1.5 accent-amber-500 bg-black/30 rounded cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-num tabular-nums w-9 text-right">
                      {Math.round(settings.volume * 100)}%
                    </span>
                  </div>
                </div>

                {/* 4. Camera Sensitivity */}
                <div
                  onClick={() => setFocusedRow('camera')}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'camera'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="text-xs shrink-0">{t.settings.cameraSens}</span>
                  <div className="flex items-center gap-2 w-36 sm:w-44">
                    <input
                      type="range"
                      min={5}
                      max={20}
                      value={Math.round(settings.cameraSensitivity * 10)}
                      onChange={(e) =>
                        onUpdateSettings({ cameraSensitivity: Number(e.target.value) / 10 })
                      }
                      className="w-full h-1.5 accent-teal-500 bg-black/30 rounded cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-num tabular-nums w-9 text-right">
                      {settings.cameraSensitivity.toFixed(1)}x
                    </span>
                  </div>
                </div>

                {/* 5. Day-Night Cycle Toggle */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedRow('dayNight');
                    onUpdateSettings({ dayNightCycle: !settings.dayNightCycle });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedRow('dayNight');
                      onUpdateSettings({ dayNightCycle: !settings.dayNightCycle });
                    }
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'dayNight'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs">
                    <Sun className="w-3.5 h-3.5" />
                    <span>{t.settings.dayNightCycle}</span>
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-black/20">
                    {settings.dayNightCycle ? t.settings.on : t.settings.off}
                  </span>
                </div>

                {/* 6. Virtual Touch Controls Toggle */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedRow('touchControls');
                    onUpdateSettings({ showTouchControls: !settings.showTouchControls });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedRow('touchControls');
                      onUpdateSettings({ showTouchControls: !settings.showTouchControls });
                    }
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'touchControls'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs">
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>{t.settings.touchControls}</span>
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-black/20">
                    {settings.showTouchControls ? t.settings.show : t.settings.hide}
                  </span>
                </div>

                {/* 7. Minimap HUD Toggle */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedRow('minimap');
                    onUpdateSettings({ minimapVisible: !settings.minimapVisible });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedRow('minimap');
                      onUpdateSettings({ minimapVisible: !settings.minimapVisible });
                    }
                  }}
                  className={`flex items-center justify-between px-3 py-2.5 rounded transition-colors cursor-pointer ${
                    focusedRow === 'minimap'
                      ? 'bg-amber-300 text-slate-950 font-semibold'
                      : 'text-slate-200 hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs">
                    {minimapUnlocked ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    <span>{t.settings.minimapHud}</span>
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-black/20">
                    {!minimapUnlocked
                      ? t.hud.minimapLockedHint
                      : settings.minimapVisible
                        ? t.settings.show
                        : t.settings.hide}
                  </span>
                </div>
              </div>

              {/* Right Inspector & 10-Language Grid */}
              <div className="flex flex-col justify-between gap-3 bg-[#0e1526] border border-white/10 rounded p-3.5">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    {t.settings.tabSettings}
                  </div>
                  <h3 className="text-base font-bold text-slate-50 mt-1">
                    {rowInspector[focusedRow].title}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    {rowInspector[focusedRow].hint}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <div className="text-[11px] font-semibold text-slate-300 mb-2">
                    {t.settings.languageLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LANGUAGE_OPTIONS.map((opt) => {
                      const active = settings.language === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => {
                            setFocusedRow('language');
                            onUpdateSettings({ language: opt.code });
                          }}
                          className={`px-2 py-1.5 rounded border text-[11px] text-left transition-colors cursor-pointer truncate ${
                            active
                              ? 'bg-amber-300 text-slate-950 border-amber-200 font-semibold'
                              : 'bg-[#080d18] border-white/12 text-slate-200 hover:bg-white/8'
                          }`}
                        >
                          {opt.nativeName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: GRAFİKLER (GRAPHICS) */}
          {activeTab === 'graphics' && (
            <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-3.5">
              <div className="space-y-2.5 bg-[#0d1424] border border-white/10 rounded p-2.5">
                {/* 1. Grafik Ayarları */}
                <div
                  onClick={() => setFocusedGfxRow('grass')}
                  className={`rounded border px-3 py-2 transition-colors ${
                    focusedGfxRow === 'grass'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                      <Sprout className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{t.settings.grassDetailLabel}</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {grassOptions.map((opt) => {
                      const active = settings.grassDetail === opt.id;
                      const presetKey = opt.id === 'extra' ? 'ultra' : opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFocusedGfxRow('grass');
                            onUpdateSettings({
                              graphicsPreset: presetKey,
                              ...GRAPHICS_PRESET_CONFIGS[presetKey],
                            });
                          }}
                          className={`py-1 px-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-white/6 text-slate-300 hover:bg-white/12'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1b. FPS Limiti (30 / 60 FPS) */}
                <div
                  onClick={() => setFocusedGfxRow('fpsLimit')}
                  className={`rounded border px-3 py-2 transition-colors ${
                    focusedGfxRow === 'fpsLimit'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                      <Monitor className="w-3.5 h-3.5 text-amber-300" />
                      <span>{t.settings.fpsLimitLabel}</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-amber-200">
                      {settings.fpsLimit === 30 ? t.settings.fps30Label : t.settings.fps60Label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([30, 60] as const).map((fpsVal) => {
                      const active = settings.fpsLimit === fpsVal;
                      return (
                        <button
                          key={fpsVal}
                          type="button"
                          onClick={() => {
                            setFocusedGfxRow('fpsLimit');
                            onUpdateSettings({
                              fpsLimit: fpsVal,
                            });
                          }}
                          className={`py-1 px-2 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-300 text-slate-950'
                              : 'bg-white/6 text-slate-300 hover:bg-white/12'
                          }`}
                        >
                          {fpsVal === 30 ? t.settings.fps30Label : t.settings.fps60Label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Motion Blur */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedGfxRow('motionBlur');
                    onUpdateSettings({
                      graphicsPreset: 'custom',
                      motionBlur: !settings.motionBlur,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedGfxRow('motionBlur');
                      onUpdateSettings({
                        graphicsPreset: 'custom',
                        motionBlur: !settings.motionBlur,
                      });
                    }
                  }}
                  className={`flex items-center justify-between rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                    focusedGfxRow === 'motionBlur'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d] hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                    <Wind className="w-3.5 h-3.5 text-sky-300" />
                    <span>{t.settings.motionBlurLabel}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                      settings.motionBlur
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.motionBlur ? t.settings.on : t.settings.off}
                  </span>
                </div>

                {/* 2b. Güneş Işığı (RTX) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedGfxRow('sunRays');
                    onUpdateSettings({
                      graphicsPreset: 'custom',
                      sunRays: !settings.sunRays,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedGfxRow('sunRays');
                      onUpdateSettings({
                        graphicsPreset: 'custom',
                        sunRays: !settings.sunRays,
                      });
                    }
                  }}
                  className={`flex items-center justify-between rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                    focusedGfxRow === 'sunRays'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d] hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                    <span>{t.settings.sunRaysLabel}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                      settings.sunRays
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.sunRays ? t.settings.on : t.settings.off}
                  </span>
                </div>

                {/* 3. Gölge Kalitesi */}
                <div
                  onClick={() => setFocusedGfxRow('shadows')}
                  className={`rounded border px-3 py-2 transition-colors ${
                    focusedGfxRow === 'shadows'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                      <Sun className="w-3.5 h-3.5 text-amber-300" />
                      <span>{t.settings.shadowQualityLabel}</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {shadowOptions.map((opt) => {
                      const active = settings.shadowQuality === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFocusedGfxRow('shadows');
                            onUpdateSettings({
                              graphicsPreset: 'custom',
                              shadowQuality: opt.id,
                            });
                          }}
                          className={`py-1 px-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-300 text-slate-950'
                              : 'bg-white/6 text-slate-300 hover:bg-white/12'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Sis (Fog) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedGfxRow('fog');
                    onUpdateSettings({
                      graphicsPreset: 'custom',
                      fogEnabled: !settings.fogEnabled,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedGfxRow('fog');
                      onUpdateSettings({
                        graphicsPreset: 'custom',
                        fogEnabled: !settings.fogEnabled,
                      });
                    }
                  }}
                  className={`flex items-center justify-between rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                    focusedGfxRow === 'fog'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d] hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                    <CloudFog className="w-3.5 h-3.5 text-indigo-300" />
                    <span>{t.settings.fogLabel}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                      settings.fogEnabled
                        ? 'bg-indigo-300 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.fogEnabled ? t.settings.on : t.settings.off}
                  </span>
                </div>

                {/* 4a. Yağmuru Kapat */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedGfxRow('disableRain');
                    onUpdateSettings({
                      disableRain: !settings.disableRain,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedGfxRow('disableRain');
                      onUpdateSettings({
                        disableRain: !settings.disableRain,
                      });
                    }
                  }}
                  className={`flex items-center justify-between rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                    focusedGfxRow === 'disableRain'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d] hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                    <CloudRain className="w-3.5 h-3.5 text-amber-300" />
                    <span>{t.settings.disableRainLabel}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                      settings.disableRain
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.disableRain ? t.settings.on : t.settings.off}
                  </span>
                </div>

                {/* 4b. Yağmur Damlaları & Su Birikintileri */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedGfxRow('rainEffects');
                    onUpdateSettings({
                      graphicsPreset: 'custom',
                      rainEffects: !settings.rainEffects,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedGfxRow('rainEffects');
                      onUpdateSettings({
                        graphicsPreset: 'custom',
                        rainEffects: !settings.rainEffects,
                      });
                    }
                  }}
                  className={`flex items-center justify-between rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                    focusedGfxRow === 'rainEffects'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d] hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                    <CloudRain className="w-3.5 h-3.5 text-sky-300" />
                    <span>{t.settings.rainEffectsLabel}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                      settings.rainEffects
                        ? 'bg-sky-300 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.rainEffects ? t.settings.on : t.settings.off}
                  </span>
                </div>

                {/* 5. NPC Yoğunluğu */}
                <div
                  onClick={() => setFocusedGfxRow('npcDensity')}
                  className={`rounded border px-3 py-2 transition-colors ${
                    focusedGfxRow === 'npcDensity'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                      <Users className="w-3.5 h-3.5 text-teal-300" />
                      <span>{t.settings.npcDensityLabel}</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-teal-200">
                      {npcDescMap[settings.npcDensity]}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {npcOptions.map((opt) => {
                      const active = settings.npcDensity === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFocusedGfxRow('npcDensity');
                            onUpdateSettings({
                              graphicsPreset: 'custom',
                              npcDensity: opt.id,
                            });
                          }}
                          className={`py-1 px-1.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-teal-300 text-slate-950'
                              : 'bg-white/6 text-slate-300 hover:bg-white/12'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 6. Toprak, Kum, Kaya Dokusu */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setFocusedGfxRow('terrainTextures');
                    onUpdateSettings({
                      graphicsPreset: 'custom',
                      terrainTextures: !settings.terrainTextures,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setFocusedGfxRow('terrainTextures');
                      onUpdateSettings({
                        graphicsPreset: 'custom',
                        terrainTextures: !settings.terrainTextures,
                      });
                    }
                  }}
                  className={`flex items-center justify-between rounded border px-3 py-2.5 transition-colors cursor-pointer ${
                    focusedGfxRow === 'terrainTextures'
                      ? 'border-amber-300/60 bg-[#121c32]'
                      : 'border-white/10 bg-[#090f1d] hover:bg-white/6'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-medium text-slate-100">
                    <Mountain className="w-3.5 h-3.5 text-amber-200" />
                    <span>{t.settings.terrainTexturesLabel}</span>
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded ${
                      settings.terrainTextures
                        ? 'bg-amber-300 text-slate-950'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {settings.terrainTextures ? t.settings.on : t.settings.off}
                  </span>
                </div>
              </div>

              {/* Graphics Inspector Card */}
              <div className="flex flex-col justify-between gap-3 bg-[#0e1526] border border-white/10 rounded p-3.5">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    {t.settings.tabGraphics}
                  </div>
                  <h3 className="text-base font-bold text-slate-50 mt-1">
                    {gfxInspector[focusedGfxRow].title}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    {gfxInspector[focusedGfxRow].hint}
                  </p>
                </div>

                {/* Interactive Graphics Comparison Visual */}
                <div className="relative aspect-square w-full max-w-[200px] mx-auto rounded-lg overflow-hidden border border-white/12 bg-[#090f1d]">
                  <img
                    src="/assets/aistudio/Alma_ba__nda_qrafika_s_viyy_l_ri_c4292068.png"
                    alt={t.bootGraphics.previewLabel}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover select-none pointer-events-none"
                  />
                  <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                    {(['low', 'medium', 'high', 'ultra'] as const).map((quadPreset) => {
                      const expectedGrass = quadPreset === 'ultra' ? 'extra' : quadPreset;
                      const isActive = settings.grassDetail === expectedGrass;
                      return (
                        <button
                          key={quadPreset}
                          type="button"
                          aria-label={quadPreset}
                          onClick={() => {
                            setFocusedGfxRow('grass');
                            onUpdateSettings({
                              graphicsPreset: quadPreset,
                              ...GRAPHICS_PRESET_CONFIGS[quadPreset],
                            });
                          }}
                          className={`cursor-pointer transition-all ${
                            isActive
                              ? 'ring-2 ring-inset ring-emerald-300 bg-transparent'
                              : 'bg-[#05070e]/45 hover:bg-[#05070e]/15'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-white/10 text-[11px] text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.grassDetailLabel}</span>
                    <span className="font-semibold text-emerald-300">
                      {grassOptions.find((g) => g.id === settings.grassDetail)?.label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.shadowQualityLabel}</span>
                    <span className="font-semibold text-amber-200">
                      {shadowOptions.find((s) => s.id === settings.shadowQuality)?.label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.npcDensityLabel}</span>
                    <span className="font-semibold text-teal-200">{npcDescMap[settings.npcDensity]}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.motionBlurLabel}</span>
                    <span className="font-semibold text-sky-200">
                      {settings.motionBlur ? t.settings.on : t.settings.off}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.fogLabel}</span>
                    <span className="font-semibold text-indigo-200">
                      {settings.fogEnabled ? t.settings.on : t.settings.off}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.fpsLimitLabel}</span>
                    <span className="font-semibold text-amber-200">
                      {settings.fpsLimit === 30 ? t.settings.fps30Label : t.settings.fps60Label}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.disableRainLabel}</span>
                    <span className="font-semibold text-amber-200">
                      {settings.disableRain ? t.settings.on : t.settings.off}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.rainEffectsLabel}</span>
                    <span className="font-semibold text-sky-200">
                      {settings.rainEffects ? t.settings.on : t.settings.off}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{t.settings.terrainTexturesLabel}</span>
                    <span className="font-semibold text-amber-200">
                      {settings.terrainTextures ? t.settings.on : t.settings.off}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KONTROLLER (CONTROLS) */}
          {activeTab === 'controls' && (
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                {t.settings.controlsGuideTitle}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5" dir="ltr">
                {/* Mobile Touch Controls Visual Card */}
                <div className="rounded border border-white/12 bg-[#0d1424] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-200 mb-2.5">
                    <Smartphone className="w-4 h-4 text-teal-300" />
                    <span>{t.settings.mobileTitle}</span>
                  </div>

                  <div className="relative h-32 rounded border border-white/15 bg-[#070b14] px-3 py-2.5 flex items-end justify-between overflow-hidden">
                    <div className="absolute inset-x-0 top-2 flex flex-col items-center pointer-events-none">
                      <svg viewBox="0 0 120 26" className="w-28 h-6 text-slate-300/75" fill="none">
                        <path
                          d="M18 14 C42 4, 78 4, 102 14"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeDasharray="3 3"
                        />
                        <path d="M23 9 L16 14 L23 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M97 9 L104 14 L97 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="text-[10px] text-slate-400">{t.settings.dragCam}</span>
                    </div>

                    <div className="flex flex-col items-center gap-1">
                      <div className="relative w-12 h-12 rounded-full border border-white/25 bg-white/5 flex items-center justify-center">
                        <div className="w-5 h-5 rounded-full bg-amber-300/75 border border-amber-200" />
                        <span className="absolute top-0.5 text-[7px] text-slate-400">▲</span>
                        <span className="absolute bottom-0.5 text-[7px] text-slate-400">▼</span>
                        <span className="absolute left-1 text-[7px] text-slate-400">◀</span>
                        <span className="absolute right-1 text-[7px] text-slate-400">▶</span>
                      </div>
                      <span className="text-[10px] text-slate-300 font-medium">{t.settings.analogWalk}</span>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-full border border-white/25 bg-white/8 flex items-center justify-center text-[9px] text-slate-200">
                          ↺
                        </div>
                        <div className="w-6 h-6 rounded-full border border-white/25 bg-white/8 flex items-center justify-center text-[9px] text-slate-200">
                          ↻
                        </div>
                      </div>
                      <div className="flex items-end gap-2">
                        <div className="flex flex-col items-center gap-0.5">
                          <div className="w-8 h-8 rounded-full border border-amber-300/60 bg-amber-400/20 flex items-center justify-center text-[10px] font-bold text-amber-200">
                            E
                          </div>
                          <span className="text-[9px] text-amber-200">{t.settings.interactShort}</span>
                        </div>
                        <div className="flex flex-col items-center gap-0.5">
                          <div className="w-10 h-10 rounded-full border border-teal-300/55 bg-teal-400/18 flex items-center justify-center text-xs text-teal-200">
                            ▲
                          </div>
                          <span className="text-[9px] text-teal-200">{t.settings.jumpShort}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PC Keyboard & Mouse Card */}
                <div className="rounded border border-white/12 bg-[#0d1424] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 mb-2.5">
                    <Monitor className="w-4 h-4 text-amber-300" />
                    <span>{t.settings.pcTitle}</span>
                  </div>

                  <div className="space-y-3 text-xs text-slate-300">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex flex-col items-center gap-0.5">
                          <KeyCap label="W" />
                          <div className="flex gap-0.5">
                            <KeyCap label="A" />
                            <KeyCap label="S" />
                            <KeyCap label="D" />
                          </div>
                        </div>
                        <div className="leading-tight">
                          <div className="font-medium text-slate-100">{t.settings.moveLabel}</div>
                          <div className="text-[10px] text-slate-400">{t.settings.orArrows}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="flex gap-0.5">
                          <KeyCap label="Q" />
                          <KeyCap label="C" />
                        </div>
                        <div className="leading-tight text-right">
                          <div className="font-medium text-slate-100">{t.settings.cameraLabel}</div>
                          <div className="text-[10px] text-slate-400">{t.settings.mouseDrag}</div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <KeyCap label={t.settings.spaceKey} wide accent="teal" />
                        <span className="text-slate-200">{t.settings.jumpGlide}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <KeyCap label="E" accent="amber" />
                        <span className="text-slate-200">{t.settings.interactShort}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                      <span className="flex items-center gap-1">
                        <KeyCap label="H" /> {t.settings.infoKey}
                      </span>
                      <span className="flex items-center gap-1">
                        <KeyCap label="M" /> {t.settings.soundKey}
                      </span>
                      <span className="flex items-center gap-1">
                        <KeyCap label="Esc" /> {t.settings.settingsKey}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: OYUN KAYITLARI (SAVES) */}
          {activeTab === 'saves' && (
            <SavesTabSection
              t={t}
              zone={zone}
              timeOfDay={timeOfDay}
              isInPlayableWorld={isInPlayableWorld}
              isInGame={isInGame}
              hasSavedGame={hasSavedGame}
              onSaveGame={onSaveGame}
              onLoadGame={onLoadGame}
              onUndoPosition={onUndoPosition}
              onRestartGame={onRestartGame}
              onReturnToTitle={onReturnToTitle}
              onResetDefaults={onResetDefaults}
              onClose={onClose}
            />
          )}

          {/* TAB 5: OYUN HİLELERİ (CHEATS - PASSWORD: turki) */}
          {activeTab === 'cheats' && (
            <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3.5">
              <div className="rounded border border-white/10 bg-[#0d1424] p-4 flex flex-col justify-center gap-3">
                <div className="flex items-center gap-2 text-amber-300">
                  {cheatsUnlocked ? (
                    <Unlock className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-300" />
                  )}
                  <h3 className="text-sm font-bold uppercase tracking-wider">
                    {t.settings.cheatsTitle}
                  </h3>
                </div>

                {!cheatsUnlocked ? (
                  <form onSubmit={handleUnlockCheats} className="space-y-3">
                    <div>
                      <label
                        htmlFor="valatine-cheat-password"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        {t.settings.cheatsPasswordLabel}
                      </label>
                      <input
                        id="valatine-cheat-password"
                        type="password"
                        value={cheatPassword}
                        onChange={(e) => {
                          setCheatPassword(e.target.value);
                          if (cheatError) setCheatError(false);
                        }}
                        onKeyDown={(e) => e.stopPropagation()}
                        onKeyUp={(e) => e.stopPropagation()}
                        placeholder={t.settings.cheatsPasswordPlaceholder}
                        className="w-full rounded border border-white/20 bg-[#070b14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                      />
                    </div>

                    {cheatError && (
                      <div className="px-3 py-2 rounded border border-rose-400/40 bg-rose-500/15 text-[11px] font-medium text-rose-200">
                        {t.settings.cheatsWrongPassword}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-amber-300 hover:bg-amber-200 text-slate-950 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{t.settings.cheatsUnlock}</span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    <div className="px-3 py-2 rounded border border-emerald-400/40 bg-emerald-500/15 text-[11px] font-semibold text-emerald-200 flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{t.settings.cheatsUnlocked}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onTeleportMushroom();
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded bg-pink-500/15 hover:bg-pink-400 hover:text-slate-950 border border-pink-400/45 text-xs font-semibold text-pink-200 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span className="text-left">{t.settings.teleportMushroom}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 opacity-70 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onTeleportMeadow();
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded bg-amber-400/15 hover:bg-amber-300 hover:text-slate-950 border border-amber-300/45 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Ship className="w-4 h-4 shrink-0" />
                          <span className="text-left">{t.settings.teleportMeadow}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 opacity-70 shrink-0" />
                      </button>
                    </div>

                    {/* Weather Control (Rain Start / Stop) */}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                        <CloudRain className="w-3.5 h-3.5" />
                        <span>{t.settings.cheatWeatherTitle}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onCheatRain(true)}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                            isRaining
                              ? 'bg-sky-400 text-slate-950 border-sky-300'
                              : 'bg-sky-500/15 hover:bg-sky-400 hover:text-slate-950 border-sky-400/40 text-sky-200'
                          }`}
                        >
                          <CloudRain className="w-3.5 h-3.5" />
                          <span>{t.settings.cheatRainStart}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatRain(false)}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                            !isRaining
                              ? 'bg-amber-300 text-slate-950 border-amber-200'
                              : 'bg-[#080d18] hover:bg-white/12 border-white/15 text-slate-200'
                          }`}
                        >
                          <Sun className="w-3.5 h-3.5" />
                          <span>{t.settings.cheatRainStop}</span>
                        </button>
                      </div>
                    </div>

                    {/* Time of Day Control (Sunrise / Day / Sunset / Night) */}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5" />
                        <span>{t.settings.cheatTimeTitle}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCheatTimeOfDay(6.1)}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-orange-400/40 bg-orange-500/15 hover:bg-orange-400 hover:text-slate-950 text-xs font-semibold text-orange-200 transition-colors cursor-pointer"
                        >
                          <Sunrise className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatSunrise}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatTimeOfDay(13.0)}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-amber-300/40 bg-amber-400/15 hover:bg-amber-300 hover:text-slate-950 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
                        >
                          <Sun className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatDay}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatTimeOfDay(18.1)}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-rose-400/40 bg-rose-500/15 hover:bg-rose-400 hover:text-slate-950 text-xs font-semibold text-rose-200 transition-colors cursor-pointer"
                        >
                          <Sunset className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatSunset}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatTimeOfDay(23.25)}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-indigo-400/45 bg-indigo-500/20 hover:bg-indigo-400 hover:text-slate-950 text-xs font-semibold text-indigo-200 transition-colors cursor-pointer"
                        >
                          <Moon className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatNight}</span>
                        </button>
                      </div>
                    </div>

                    {/* Moon Mode Control (No Moon / Half Moon / Full Moon) */}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                        <Moon className="w-3.5 h-3.5" />
                        <span>{t.settings.cheatMoonTitle}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { mode: 'none' as const, label: t.settings.cheatMoonNone },
                            { mode: 'half' as const, label: t.settings.cheatMoonHalf },
                            { mode: 'full' as const, label: t.settings.cheatMoonFull },
                          ]
                        ).map((opt) => {
                          const active = moonMode === opt.mode;
                          return (
                            <button
                              key={opt.mode}
                              type="button"
                              onClick={() => onCheatMoonMode(opt.mode)}
                              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-indigo-300 text-slate-950 border-indigo-200'
                                  : 'bg-indigo-500/15 hover:bg-indigo-400 hover:text-slate-950 border-indigo-400/40 text-indigo-200'
                              }`}
                            >
                              <Moon className="w-3.5 h-3.5 shrink-0" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Resource Cheats (+1200 Seashells / Wood / Tent Fabric / Gold) */}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t.settings.cheatResourcesTitle}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCheatAddResource('seashells')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-400 hover:text-slate-950 text-xs font-semibold text-cyan-200 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatAddShells}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatAddResource('wood')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-amber-400/40 bg-amber-500/15 hover:bg-amber-400 hover:text-slate-950 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatAddWood}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatAddResource('tentFabric')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-400 hover:text-slate-950 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatAddTentFabric}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatAddResource('gold')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-yellow-400/45 bg-yellow-500/15 hover:bg-yellow-400 hover:text-slate-950 text-xs font-semibold text-yellow-200 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatAddGold}</span>
                        </button>
                      </div>
                    </div>

                    {/* Survival Vitals Cheats (No Thirst / No Hunger) */}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{t.settings.cheatVitalsTitle}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCheatNoThirst(!cheatNoThirst)}
                          className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                            cheatNoThirst
                              ? 'bg-sky-400 text-slate-950 border-sky-300'
                              : 'bg-sky-500/15 hover:bg-sky-400 hover:text-slate-950 border-sky-400/40 text-sky-200'
                          }`}
                        >
                          {cheatNoThirst && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{t.settings.cheatNoThirst}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatNoHunger(!cheatNoHunger)}
                          className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                            cheatNoHunger
                              ? 'bg-lime-400 text-slate-950 border-lime-300'
                              : 'bg-lime-500/15 hover:bg-lime-400 hover:text-slate-950 border-lime-400/40 text-lime-200'
                          }`}
                        >
                          {cheatNoHunger && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{t.settings.cheatNoHunger}</span>
                        </button>
                      </div>
                    </div>

                    {/* Tool Cheats (Axe / Spear / Saw) */}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-orange-300 flex items-center gap-1.5">
                        <Hammer className="w-3.5 h-3.5" />
                        <span>{t.settings.cheatToolsTitle}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCheatGrantTool('wood_axe')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-slate-300/40 bg-slate-400/15 hover:bg-slate-200 hover:text-slate-950 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
                        >
                          <Hammer className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatGiveAxe}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatGrantTool('hunting_spear')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-orange-400/40 bg-orange-500/15 hover:bg-orange-400 hover:text-slate-950 text-xs font-semibold text-orange-200 transition-colors cursor-pointer"
                        >
                          <Hammer className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatGiveSpear}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCheatGrantTool('hand_saw')}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded border border-teal-400/40 bg-teal-500/15 hover:bg-teal-400 hover:text-slate-950 text-xs font-semibold text-teal-200 transition-colors cursor-pointer"
                        >
                          <Hammer className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.settings.cheatGiveSaw}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded border border-white/10 bg-[#0e1526] p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    {t.settings.tabCheats}
                  </div>
                  <h3 className="text-base font-bold text-slate-50 mt-1">
                    {t.settings.cheatsTitle}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    {t.settings.cheatsDesc}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
                  <span>{t.zones[zone]}</span>
                  <span className="font-mono-num tabular-nums text-amber-200">
                    {formatGameClock(timeOfDay)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Strip */}
        <div className="bg-[#0e1526] border-t border-white/12 px-4 py-2.5 flex items-center justify-between">
          <div className="text-[11px] text-slate-400 hidden sm:block">
            Esc · {t.hud.close}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-950 bg-amber-300 hover:bg-amber-200 rounded transition-colors cursor-pointer ml-auto"
          >
            {t.settings.ok}
          </button>
        </div>
      </div>
    </div>
  );
};

interface SavesTabSectionProps {
  t: ReturnType<typeof getLocale>;
  zone: WorldZone;
  timeOfDay: number;
  isInPlayableWorld: boolean;
  isInGame: boolean;
  hasSavedGame: boolean;
  onSaveGame: () => boolean;
  onLoadGame: () => boolean;
  onUndoPosition: () => void;
  onRestartGame: () => void;
  onReturnToTitle: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

const SavesTabSection: React.FC<SavesTabSectionProps> = ({
  t,
  zone,
  timeOfDay,
  isInPlayableWorld,
  isInGame,
  hasSavedGame,
  onSaveGame,
  onLoadGame,
  onUndoPosition,
  onRestartGame,
  onReturnToTitle,
  onResetDefaults,
  onClose,
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);

  const handleInstallClick = () => {
    if (isInstallable && !isInIframe) {
      void install().then((accepted) => {
        if (!accepted) {
          setShowInstallGuide(true);
        }
      });
      return;
    }
    setShowInstallGuide((prev) => !prev);
  };

  const handleCopyLink = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(STANDALONE_GAME_URL).then(() => {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2200);
      });
    }
  };

  const handleSaveClick = () => {
    const ok = onSaveGame();
    setSaveFeedback(
      ok
        ? { kind: 'ok', text: t.settings.saveSuccess }
        : { kind: 'warn', text: t.settings.noSaveFound },
    );
  };

  const handleLoadClick = () => {
    const ok = onLoadGame();
    if (ok) {
      onClose();
    } else {
      setSaveFeedback({ kind: 'warn', text: t.settings.noSaveFound });
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3.5">
      <div className="space-y-1.5 bg-[#0d1424] border border-white/10 rounded p-2">
        <button
          type="button"
          disabled={!isInGame}
          onClick={handleSaveClick}
          className={`w-full flex items-center justify-between px-3.5 py-3 rounded border text-xs font-semibold transition-colors ${
            isInGame
              ? 'bg-emerald-500/15 hover:bg-emerald-400 hover:text-slate-950 border-emerald-400/40 text-emerald-200 cursor-pointer'
              : 'bg-[#080d18] border-white/10 text-slate-500 cursor-not-allowed'
          }`}
        >
          <span className="flex items-center gap-2">
            <Save className="w-4 h-4" />
            <span>{t.settings.saveGame}</span>
          </span>
          <ChevronRight className="w-4 h-4 opacity-70" />
        </button>

        <button
          type="button"
          onClick={handleLoadClick}
          className={`w-full flex items-center justify-between px-3.5 py-3 rounded border text-xs font-semibold transition-colors cursor-pointer ${
            hasSavedGame
              ? 'bg-sky-500/15 hover:bg-sky-400 hover:text-slate-950 border-sky-400/40 text-sky-200'
              : 'bg-[#080d18] border-white/10 text-slate-400 hover:bg-white/6'
          }`}
        >
          <span className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span>{t.settings.loadGame}</span>
          </span>
          <ChevronRight className="w-4 h-4 opacity-70" />
        </button>

        <button
          type="button"
          onClick={() => {
            onRestartGame();
            onClose();
          }}
          className="w-full flex items-center justify-between px-3.5 py-3 rounded bg-[#080d18] hover:bg-amber-300 hover:text-slate-950 border border-white/10 text-xs font-semibold text-slate-100 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-amber-300" />
            <span>{t.settings.restart}</span>
          </span>
          <ChevronRight className="w-4 h-4 opacity-70" />
        </button>

        {saveFeedback && (
          <div
            className={`px-3 py-2 rounded border text-[11px] font-medium ${
              saveFeedback.kind === 'ok'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
            }`}
          >
            {saveFeedback.text}
          </div>
        )}

        {isInPlayableWorld && (
          <button
            type="button"
            onClick={() => {
              onUndoPosition();
              onClose();
            }}
            className="w-full flex items-center justify-between px-3.5 py-3 rounded bg-[#080d18] hover:bg-amber-300 hover:text-slate-950 border border-white/10 text-xs font-semibold text-teal-200 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Undo2 className="w-4 h-4" />
              <span>{t.settings.undoPos}</span>
            </span>
            <ChevronRight className="w-4 h-4 opacity-70" />
          </button>
        )}

        {isInGame && (
          <button
            type="button"
            onClick={() => {
              onReturnToTitle();
              onClose();
            }}
            className="w-full flex items-center justify-between px-3.5 py-3 rounded bg-[#080d18] hover:bg-amber-300 hover:text-slate-950 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Home className="w-4 h-4" />
              <span>{t.settings.mainMenu}</span>
            </span>
            <ChevronRight className="w-4 h-4 opacity-70" />
          </button>
        )}

        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="w-full flex items-center justify-between px-3.5 py-3 rounded bg-teal-950/75 hover:bg-teal-400 hover:text-slate-950 border border-teal-400/35 text-xs font-semibold text-teal-100 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>{t.hud.installBtn}</span>
            </span>
            <ChevronRight className="w-4 h-4 opacity-70" />
          </button>
        )}

        <button
          type="button"
          onClick={onResetDefaults}
          className="w-full flex items-center justify-between px-3.5 py-3 rounded bg-[#080d18] hover:bg-white/12 border border-white/10 text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Undo2 className="w-4 h-4 text-slate-400" />
            <span>{t.settings.resetDefaults}</span>
          </span>
          <ChevronRight className="w-4 h-4 opacity-70" />
        </button>
      </div>

      <div className="rounded border border-white/10 bg-[#0e1526] p-3.5 flex flex-col justify-between gap-3">
        <div className="space-y-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              {t.settings.savesTitle}
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              {t.settings.savesDesc}
            </p>
          </div>

          <div className="rounded border border-teal-400/25 bg-[#091220] p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-200">
              <Smartphone className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span>{t.hud.installAppTitle}</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
              {t.hud.installAppDesc}
            </p>
            {showInstallGuide && !isInstalled && (
              <div className="mt-2 pt-2 border-t border-white/10 space-y-2 text-[10px] text-amber-200 leading-relaxed">
                {isInIframe ? (
                  <>
                    <p>
                      Önizleme içinden yükleme yapılamaz. Oyunu yeni sekmede açıp kur:
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={STANDALONE_GAME_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-teal-400 text-slate-950 font-semibold hover:bg-teal-300"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Yeni Sekmede Aç</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-white/20 bg-[#172136] text-slate-100 hover:bg-white/12 cursor-pointer"
                      >
                        {copiedUrl ? <Check className="w-3 h-3 text-teal-300" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedUrl ? 'Kopyalandı' : 'Linki Kopyala'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <p>
                    {isIOS
                      ? 'Safari → Paylaş → Ana Ekrana Ekle'
                      : 'Android Chrome / Edge → ⋮ Menü → Uygulamayı Yükle / Ana Ekrana Ekle'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
          <span>{t.zones[zone]}</span>
          <span className="font-mono-num tabular-nums text-amber-200">
            {formatGameClock(timeOfDay)}
          </span>
        </div>
      </div>
    </div>
  );
};

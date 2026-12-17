import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Apple,
  Armchair,
  Backpack,
  Camera,
  Check,
  Citrus,
  ClipboardList,
  Coffee,
  Compass,
  DoorOpen,
  Download,
  Droplets,
  FastForward,
  Hammer,
  Info,
  KeyRound,
  Mail,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Palette,
  RotateCcw,
  RotateCw,
  Settings,
  Ship,
  Shirt,
  ShoppingBag,
  Smile,
  Sparkles,
  Square,
  Store,
  Sun,
  SwitchCamera,
  Utensils,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getLocale, isRtlLanguage } from '../game/i18n';
import { loadRestaurantDishIcons } from '../game/dishIcons';
import {
  BAG_CATALOG,
  FRUIT_CATALOG,
  HAT_CATALOG,
  OUTFIT_CATALOG,
  QUEST_REWARD_SHELLS,
  RAINCOAT_CATALOG,
  RESTAURANT_DISHES,
  SHOE_CATALOG,
  SHOP_STANDARD_PRICE,
  SOCK_CATALOG,
  SWORD_CATALOG,
  TENT_FABRIC_COST,
  TENT_SHELL_COST,
  TENT_WOOD_COST,
  WARDROBE_COLOR_SWATCHES,
  type CameraPoseId,
  type DrinkType,
  type GameSettings,
  type GameStateSnapshot,
  type HouseKeyMaterialId,
  type InteractablePrompt,
  type InventoryItemId,
  type RestaurantDishId,
  type VirtualInputState,
  type WardrobeColorSlot,
  type WardrobePieceOption,
} from '../game/types';
import { formatGameClock } from '../game/worldMapData';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  AIRSHIP_LOADING_IMAGE_SRC,
  DOOR_LOADING_IMAGE_SRC,
  DoorLoadingOverlay,
  VOYAGE_LOADING_IMAGE_SRC,
} from './DoorLoadingOverlay';
import {
  CharacterProfileMenu,
  PROFILE_MENU_BUTTON_IMAGE_SRC,
} from './CharacterProfileMenu';
import { PWAInstallButton } from './PWAInstallButton';
import { RoundMinimap } from './RoundMinimap';
import { SettingsModal } from './SettingsModal';
import { WorldMapModal } from './WorldMapModal';
import {
  WardrobeCategoryIcon,
  WardrobeItemIcon,
  type WardrobeIconCategory,
} from './WardrobeIcons';

const JumpIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12.5" cy="4.5" r="1.7" />
    <path d="M8 8.5l4.2-1.1 4.3 1.4" />
    <path d="M12.2 7.4l-.4 4.8-3.3 3.3" />
    <path d="M11.8 12.2l3.4 2.4.8 3.1" />
    <path d="M5 20.5c2.2-1.2 4.6-1.8 7-1.8s4.8.6 7 1.8" />
    <path d="M12 18.2v-2.2" strokeDasharray="1.5 2" />
  </svg>
);

const ShellIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 20c4.8 0 8.5-3.2 8.5-7.8C20.5 7.4 16.8 4 12 4S3.5 7.4 3.5 12.2C3.5 16.8 7.2 20 12 20Z" />
    <path d="M12 20V4" />
    <path d="M12 20 7.2 6" />
    <path d="M12 20 16.8 6" />
  </svg>
);

const GoldCoinIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" fill="#fbbf24" fillOpacity="0.24" stroke="#facc15" strokeWidth="1.9" />
    <circle cx="12" cy="12" r="5.2" stroke="#fde047" strokeWidth="1.2" strokeOpacity="0.85" />
    <path d="M12 9.2v5.6M10.2 11l1.8-1.8 1.8 1.8" stroke="#fef08a" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const GoldShardIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3.2 17.6 8.8 14.8 19.6 7.4 16.4 6.2 8.2 12 3.2Z"
      fill="#f59e0b"
      fillOpacity="0.28"
      stroke="#fbbf24"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path d="M12 3.4 11.4 12l3.3 7.2M6.5 8.5l4.9 3.5 6-3" stroke="#fef08a" strokeWidth="1.15" strokeOpacity="0.85" />
  </svg>
);

const TeaGlassIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M7.5 6h9c-.4 3-1.4 4.2-1.4 6.5 0 2.1 1.4 3.4 1.1 6-.2 1.1-1.3 1.5-4.2 1.5s-4-.4-4.2-1.5c-.3-2.6 1.1-3.9 1.1-6 0-2.3-1-3.5-1.4-6.5Z" />
    <path d="M5.5 21h13" />
    <path d="M10.5 3.5c.3-.8.9-1.2.9-2" />
    <path d="M13.5 3.5c.3-.8.9-1.2.9-2" />
  </svg>
);

const DroneIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M3 7h5M16 7h5" />
    <path d="M5.5 7v2.4L9 11.5h6l3.5-2.1V7" />
    <circle cx="12" cy="13.5" r="2.2" fill="currentColor" stroke="none" />
    <path d="M8.5 14.5l-1.3 4M15.5 14.5l1.3 4" />
  </svg>
);

const DroneUpIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 7.5V2.8M9.6 5.1L12 2.7l2.4 2.4" />
    <path d="M3.5 11.2h4.5M16 11.2h4.5" />
    <path d="M5.8 11.2v2l3.4 1.8h5.6l3.4-1.8v-2" />
    <circle cx="12" cy="16.4" r="1.8" fill="currentColor" stroke="none" />
    <path d="M8.8 17.4l-1.1 3.3M15.2 17.4l1.1 3.3" />
  </svg>
);

const DroneDownIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M12 2.7v4.7M9.6 5.2L12 7.6l2.4-2.4" />
    <path d="M3.5 11.2h4.5M16 11.2h4.5" />
    <path d="M5.8 11.2v2l3.4 1.8h5.6l3.4-1.8v-2" />
    <circle cx="12" cy="16.4" r="1.8" fill="currentColor" stroke="none" />
    <path d="M8.8 17.4l-1.1 3.3M15.2 17.4l1.1 3.3" />
  </svg>
);

interface VirtualAnalogStickProps {
  ariaLabel: string;
  onChange: (moveX: number, moveY: number) => void;
  alwaysVisible?: boolean;
}

const STICK_MAX_RADIUS = 32;
const STICK_DEADZONE = 0.12;

const VirtualAnalogStick: React.FC<VirtualAnalogStickProps> = ({
  ariaLabel,
  onChange,
  alwaysVisible = false,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [knob, setKnob] = useState({ x: 0, y: 0, originX: 0, originY: 0, active: false });

  useEffect(() => {
    return () => {
      onChangeRef.current(0, 0);
    };
  }, []);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2 + originRef.current.x;
    const cy = rect.top + rect.height / 2 + originRef.current.y;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > STICK_MAX_RADIUS) {
      const scale = STICK_MAX_RADIUS / dist;
      dx *= scale;
      dy *= scale;
    }

    setKnob({
      x: dx,
      y: dy,
      originX: originRef.current.x,
      originY: originRef.current.y,
      active: true,
    });

    const normX = dx / STICK_MAX_RADIUS;
    const normY = -dy / STICK_MAX_RADIUS;
    const mag = Math.hypot(normX, normY);

    if (mag < STICK_DEADZONE) {
      onChangeRef.current(0, 0);
    } else {
      onChangeRef.current(normX, normY);
    }
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    originRef.current = { x: 0, y: 0 };
    setKnob({ x: 0, y: 0, originX: 0, originY: 0, active: false });
    onChangeRef.current(0, 0);
  };

  return (
    <div
      ref={padRef}
      role="application"
      aria-label={ariaLabel}
      className="pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 touch-none select-none flex items-center justify-center cursor-pointer"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        const rect = e.currentTarget.getBoundingClientRect();
        const rawOx = e.clientX - (rect.left + rect.width / 2);
        const rawOy = e.clientY - (rect.top + rect.height / 2);
        originRef.current = {
          x: Math.max(-22, Math.min(22, rawOx)),
          y: Math.max(-22, Math.min(22, rawOy)),
        };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Pointer capture may fail in synthetic events
        }
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) {
          resetStick();
        }
      }}
    >
      {/* Revealed while touched or when alwaysVisible (e.g. Drone Camera Mode) */}
      <div
        className={`pointer-events-none relative w-24 h-24 sm:w-[104px] sm:h-[104px] rounded-full border flex items-center justify-center transition-opacity duration-100 bg-white/10 border-teal-200/55 ${
          alwaysVisible || knob.active ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          transform: `translate3d(${knob.originX}px, ${knob.originY}px, 0)`,
        }}
      >
        <div className="pointer-events-none absolute inset-3 rounded-full border border-white/15" />
        <div className="pointer-events-none absolute top-1.5 w-1 h-1 rounded-full bg-white/35" />
        <div className="pointer-events-none absolute bottom-1.5 w-1 h-1 rounded-full bg-white/35" />
        <div className="pointer-events-none absolute left-1.5 w-1 h-1 rounded-full bg-white/35" />
        <div className="pointer-events-none absolute right-1.5 w-1 h-1 rounded-full bg-white/35" />

        <div
          className="pointer-events-none w-10 h-10 rounded-full border bg-teal-300/28 border-teal-200/80"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>
    </div>
  );
};

interface GameHudProps {
  state: GameStateSnapshot;
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetSettings: () => void;
  onStartGame: () => void;
  onSkipIntro: () => void;
  onJumpChapter: (target: 'island' | 'open_world' | 'sailor_meadow') => void;
  onInteract: () => void;
  onContinueFreeRoam: () => void;
  onUndoPosition: () => void;
  onSaveGame: () => boolean;
  onLoadGame: () => boolean;
  hasSavedGame: boolean;
  onReturnToTitle: () => void;
  onVirtualInput: (partial: Partial<VirtualInputState>) => void;
  onDismissStoryBeat?: () => void;
  onAdvanceCutscene: () => void;
  onConfirmDeathRetry: () => void;
  onOrderDrink: (drink: DrinkType) => void;
  onOrderRestaurantDish: (dishId: RestaurantDishId) => void;
  onEquipOutfit: (outfitId: string) => void;
  onEquipHat: (hatId: string) => void;
  onEquipBag: (bagId: string) => void;
  onEquipRaincoat: (raincoatId: string) => void;
  onEquipSock: (sockId: string) => void;
  onEquipShoe: (shoeId: string) => void;
  onSetWardrobeColor: (slot: WardrobeColorSlot, hex: string | null) => void;
  onResetWardrobeColors: () => void;
  onRotateDressing: (deltaYaw: number) => void;
  onBuySword: (swordId: string | null) => void;
  onMergeGoldShards: () => void;
  onBuyFruit: (fruitId: string) => void;
  onCraftHouseKey: (spec: {
    doorLabel: string;
    lengthMm: number;
    thicknessMm: number;
    cutDepthMm: number;
    pins: number;
    material: HouseKeyMaterialId;
  }) => void;
  onCloseMenu: () => void;
  onOpenCafeMenu: () => void;
  onOpenRestaurantMenu: () => void;
  onOpenBuildMenu: () => void;
  onBuyTentFabric: () => void;
  onBuildTent: () => void;
  onTreeActionHeld: (held: boolean) => void;
  onWeaponAttack: () => void;
  onEatRestaurantMeal: () => void;
  onSipDrink: () => void;
  onStandUp: () => void;
  onSubmitPlayerName: (name: string) => void;
  onCheatRain: (active: boolean) => void;
  onCheatTimeOfDay: (hour: number) => void;
  onCheatMoonMode: (mode: 'none' | 'half' | 'full') => void;
  onCheatAddResource: (kind: 'seashells' | 'wood' | 'tentFabric' | 'gold') => void;
  onCheatNoThirst: (active: boolean) => void;
  onCheatNoHunger: (active: boolean) => void;
  onCheatGrantTool: (toolId: 'wood_axe' | 'hunting_spear' | 'hand_saw') => void;
  onToggleInventoryItem: (item: InventoryItemId) => void;
  onCloseCameraMode: () => void;
  onToggleCameraSelfie: () => void;
  onToggleCameraDrone: () => void;
  onStepCameraZoom: (delta: number) => void;
  onSetCameraPose: (poseId: CameraPoseId) => void;
  onCapturePhoto: () => Promise<Blob | null>;
  onStartVideoRecording: () => boolean;
  onStopVideoRecording: () => Promise<Blob | null>;
}

const CutTreeStumpIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    {/* Trunk body with flared roots */}
    <path
      d="M7 11.5L6.2 20.2C5.2 21.4 4.1 22.3 3.2 22.8H9.2L10.6 21.1L12.6 22.8H16.2L17.8 21.2L19.4 22.8H24.8C23.7 22.1 22.5 21.1 21.7 19.9L20.9 15.6L16.8 14L20.7 12.1L20.5 11.5H7Z"
      fill="#8b5a2b"
      stroke="#fde68a"
      strokeWidth="1.25"
      strokeLinejoin="round"
    />
    {/* Bark grooves */}
    <path d="M10.2 14.5V19.6M14 14.8V20.2M17.5 16.4V19.4" stroke="#5c3616" strokeWidth="1.2" strokeLinecap="round" />
    {/* Freshly sawn flat wood top */}
    <ellipse cx="13.8" cy="11.2" rx="6.9" ry="2.7" fill="#f3d299" stroke="#fde68a" strokeWidth="1.25" />
    <ellipse cx="13.8" cy="11.2" rx="4.2" ry="1.5" stroke="#b98345" strokeWidth="1" />
    <ellipse cx="13.8" cy="11.2" rx="1.6" ry="0.6" fill="#9a642c" />
    {/* Small flying wood chips */}
    <path d="M22.2 10.2L24.7 9.1M22.8 13.6L25.1 14.3" stroke="#fde68a" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

const WoodLogIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M5.5 8.5H17.5C19.2 8.5 20.5 10.1 20.5 12C20.5 13.9 19.2 15.5 17.5 15.5H5.5"
      fill="#8c5828"
      stroke="#eab676"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <ellipse cx="5.5" cy="12" rx="2.6" ry="3.5" fill="#f2cf94" stroke="#eab676" strokeWidth="1.35" />
    <ellipse cx="5.5" cy="12" rx="1.1" ry="1.5" stroke="#9e642d" strokeWidth="1" />
    <path d="M10.5 10.6H16.5M12.2 13.4H17.4" stroke="#5c3615" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const TentIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 4.5L3 19.5H21L12 4.5Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path d="M12 4.5L10.3 2.5M12 4.5L13.7 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M9.2 19.5L12 13L14.8 19.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

const ToolKindIcon: React.FC<{
  kind?: 'axe' | 'spear' | 'saw' | 'bat' | 'wrench';
  className?: string;
  style?: React.CSSProperties;
}> = ({ kind = 'axe', className = 'w-4 h-4', style }) => {
  if (kind === 'wrench') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
        <path
          d="M5 19l8.6-8.6"
          stroke="#dc2626"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M7.4 16.6l4-4"
          stroke="#18181b"
          strokeWidth="2.2"
          strokeDasharray="1.8 2.2"
        />
        <path
          d="M12.2 7.6c1.5-2.6 4.6-3.3 7.2-1.8l-3.1 2.2 1.8 2 3-1.4c.5 2.5-.8 5.2-3.2 6.1-1.9.7-3.7.1-4.8-1l-1.9-1.9c-.4-1.2-.1-2.8 1-4.2Z"
          fill="#dc2626"
          stroke="#18181b"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'bat') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
        <path
          d="M4.5 19.5L8.2 15.8"
          stroke="#9333ea"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M8 16L18.5 5.5C19.6 4.4 20.6 5.4 19.5 6.5L9.4 17.4L8 16Z"
          fill="#18181b"
          stroke="#a855f7"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M13.5 8.5L12 6.8M16.2 6.8L15 5M16.5 11.2L18.3 12.2M14 13.5L15.8 14.5" stroke="#e2e8f0" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'spear') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
        <path d="M4 20L16 8" stroke="#c8945c" strokeWidth="2" strokeLinecap="round" />
        <path d="M14.5 6.5L20.5 3.5L17.5 9.5L14.5 6.5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'saw') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
        <path
          d="M3.5 14.5L7 11L9.2 13.2L6.2 16.8L3.5 14.5Z"
          fill="#c88546"
          stroke="#fde68a"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M7.6 10.4L18.2 4.6L20.6 7L19 8.6L17.4 8.2L16.5 9.8L14.9 9.4L14 11L12.4 10.6L11.5 12.2L9.4 12.4L7.6 10.4Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} style={style} aria-hidden="true">
      <path d="M5 19L16 8" stroke="#c88c52" strokeWidth="2.1" strokeLinecap="round" />
      <path
        d="M12.5 5.2C15 4.2 18.2 5.4 19.6 7.8C17.8 9.2 16.4 10.8 15.6 12.6L11.8 8.8L12.5 5.2Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
};

function renderInteractIcon(kind: InteractablePrompt['kind']) {
  switch (kind) {
    case 'door':
      return <DoorOpen className="w-5 h-5" />;
    case 'npc':
      return <MessageCircle className="w-5 h-5" />;
    case 'bench':
      return <Armchair className="w-5 h-5" />;
    case 'cafe_counter':
    case 'cafe_enter':
      return <Coffee className="w-5 h-5" />;
    case 'cafe_exit':
      return <DoorOpen className="w-5 h-5" />;
    case 'shop_rack':
      return <ShoppingBag className="w-5 h-5" />;
    case 'blacksmith':
      return <Hammer className="w-5 h-5" />;
    case 'mailbox':
      return <Mail className="w-5 h-5" />;
    case 'seashell':
      return <ShellIcon className="w-5 h-5" />;
    case 'mike_quest':
      return <Anchor className="w-5 h-5" />;
    case 'sail_meadow':
      return <Ship className="w-5 h-5" />;
    case 'restaurant':
    case 'restaurant_enter':
      return <Utensils className="w-5 h-5" />;
    case 'restaurant_exit':
      return <DoorOpen className="w-5 h-5" />;
    case 'locksmith':
      return <KeyRound className="w-5 h-5" />;
    case 'market':
      return <Store className="w-5 h-5" />;
    case 'well_drink':
      return <Droplets className="w-5 h-5" />;
    case 'mike_house_enter':
    case 'mike_house_exit':
      return <DoorOpen className="w-5 h-5" />;
    case 'mike_house_sleep':
      return <Moon className="w-5 h-5" />;
    case 'tent_sleep':
      return <TentIcon className="w-5 h-5" />;
    case 'mike_house_eat':
      return <Utensils className="w-5 h-5" />;
    case 'house_repair':
      return <Hammer className="w-5 h-5" />;
    default:
      return <Sparkles className="w-5 h-5" />;
  }
}

export const GameHud: React.FC<GameHudProps> = ({
  state,
  settings,
  onUpdateSettings,
  onResetSettings,
  onStartGame,
  onSkipIntro,
  onJumpChapter,
  onInteract,
  onContinueFreeRoam,
  onUndoPosition,
  onSaveGame,
  onLoadGame,
  hasSavedGame,
  onReturnToTitle,
  onVirtualInput,
  onAdvanceCutscene,
  onConfirmDeathRetry,
  onOrderDrink,
  onOrderRestaurantDish,
  onEquipOutfit,
  onEquipHat,
  onEquipBag,
  onEquipRaincoat,
  onEquipSock,
  onEquipShoe,
  onSetWardrobeColor,
  onResetWardrobeColors,
  onRotateDressing,
  onBuySword,
  onMergeGoldShards,
  onBuyFruit,
  onCraftHouseKey,
  onCloseMenu,
  onOpenCafeMenu,
  onOpenRestaurantMenu,
  onOpenBuildMenu,
  onBuyTentFabric,
  onBuildTent,
  onTreeActionHeld,
  onWeaponAttack,
  onEatRestaurantMeal,
  onSipDrink,
  onStandUp,
  onSubmitPlayerName,
  onCheatRain,
  onCheatTimeOfDay,
  onCheatMoonMode,
  onCheatAddResource,
  onCheatNoThirst,
  onCheatNoHunger,
  onCheatGrantTool,
  onToggleInventoryItem,
  onCloseCameraMode,
  onToggleCameraSelfie,
  onToggleCameraDrone,
  onStepCameraZoom,
  onSetCameraPose,
  onCapturePhoto,
  onStartVideoRecording,
  onStopVideoRecording,
}) => {
  const [infoOpen, setInfoOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const [questBoardOpen, setQuestBoardOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [cameraToolsOpen, setCameraToolsOpen] = useState(false);
  const [poseMenuOpen, setPoseMenuOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [capturedMedia, setCapturedMedia] = useState<{
    kind: 'photo' | 'video';
    blob: Blob;
    url: string;
    mimeType: string;
    saved: boolean;
  } | null>(null);
  const capturedUrlRef = useRef<string | null>(null);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [shellHudVisible, setShellHudVisible] = useState(false);
  const [sleepSavedNotice, setSleepSavedNotice] = useState(false);

  useEffect(() => {
    if (state.activeMenu !== 'sleep') {
      setSleepSavedNotice(false);
    }
  }, [state.activeMenu]);
  const [nameDraft, setNameDraft] = useState('');
  const [wardrobeTab, setWardrobeTab] = useState<
    'outfits' | 'special' | 'hats' | 'bags' | 'raincoats' | 'socks' | 'shoes' | 'colors'
  >('outfits');
  const [activeColorSlot, setActiveColorSlot] = useState<WardrobeColorSlot>('outfit');
  const [keyDoorLabel, setKeyDoorLabel] = useState('');
  const [keyLengthMm, setKeyLengthMm] = useState(72);
  const [keyThicknessMm, setKeyThicknessMm] = useState(2.4);
  const [keyCutDepthMm, setKeyCutDepthMm] = useState(2.2);
  const [keyPins, setKeyPins] = useState(5);
  const [keyMaterial, setKeyMaterial] = useState<HouseKeyMaterialId>('brass');
  const [dishIcons, setDishIcons] = useState<Partial<Record<RestaurantDishId, string>>>({});
  const isOnline = useOnlineStatus();
  const isDressingShop = state.activeMenu === 'shop';
  const controlsVisible = settings.showTouchControls && !isDressingShop;

  useEffect(() => {
    void loadRestaurantDishIcons().then((icons) => {
      setDishIcons(icons);
    });
  }, []);
  const t = getLocale(settings.language);
  const rtl = isRtlLanguage(settings.language);

  useEffect(() => {
    if (state.namePromptOpen) {
      setNameDraft('');
    }
  }, [state.namePromptOpen]);

  useEffect(() => {
    if (state.phase === 'title') {
      setInfoOpen(false);
      setProfileMenuOpen(false);
      setWorldMapOpen(false);
      setQuestBoardOpen(false);
      setInventoryOpen(false);
      setCameraToolsOpen(false);
      setPoseMenuOpen(false);
      setShellHudVisible(false);
      setJumpPressed(false);
    }
  }, [state.phase]);

  useEffect(() => {
    if (!state.minimapUnlocked) {
      setWorldMapOpen(false);
    }
  }, [state.minimapUnlocked]);

  useEffect(() => {
    if (state.cameraModeActive) {
      setProfileMenuOpen(false);
      setInfoOpen(false);
      setWorldMapOpen(false);
      setQuestBoardOpen(false);
      setInventoryOpen(false);
    } else {
      setCameraToolsOpen(false);
      setPoseMenuOpen(false);
      onVirtualInput({ droneUp: false, droneDown: false });
      if (isRecording) {
        setIsRecording(false);
        void onStopVideoRecording();
      }
    }
  }, [state.cameraModeActive, isRecording, onStopVideoRecording, onVirtualInput]);

  useEffect(() => {
    if (!state.cameraDroneMode) {
      onVirtualInput({ droneUp: false, droneDown: false });
    }
  }, [state.cameraDroneMode, onVirtualInput]);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    capturedUrlRef.current = capturedMedia?.url ?? null;
  }, [capturedMedia]);

  useEffect(() => {
    return () => {
      if (capturedUrlRef.current) {
        URL.revokeObjectURL(capturedUrlRef.current);
      }
    };
  }, []);

  const clearCapturedMedia = () => {
    setCapturedMedia((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  const handleTakePhoto = async () => {
    if (isRecording) return;
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);
    const blob = await onCapturePhoto();
    if (!blob) return;
    clearCapturedMedia();
    const url = URL.createObjectURL(blob);
    setCapturedMedia({
      kind: 'photo',
      blob,
      url,
      mimeType: blob.type || 'image/png',
      saved: false,
    });
  };

  const handleToggleVideoRecord = async () => {
    if (!isRecording) {
      const ok = onStartVideoRecording();
      if (ok) {
        setCameraToolsOpen(false);
        setPoseMenuOpen(false);
        setIsRecording(true);
      }
      return;
    }
    setIsRecording(false);
    const blob = await onStopVideoRecording();
    if (!blob) return;
    clearCapturedMedia();
    const url = URL.createObjectURL(blob);
    setCapturedMedia({
      kind: 'video',
      blob,
      url,
      mimeType: blob.type || 'video/webm',
      saved: false,
    });
  };

  const handleSaveToPhoneGallery = async () => {
    if (!capturedMedia) return;
    const isPhoto = capturedMedia.kind === 'photo';
    const ext = isPhoto
      ? 'png'
      : capturedMedia.mimeType.includes('mp4')
        ? 'mp4'
        : 'webm';
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `Valatine_${stamp}.${ext}`;
    let sharedOk = false;

    try {
      if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && 'share' in navigator) {
        const file = new File([capturedMedia.blob], filename, { type: capturedMedia.mimeType });
        const nav = navigator as Navigator & {
          canShare?: (data: ShareData) => boolean;
        };
        if (!nav.canShare || nav.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: isPhoto ? t.camera.photoType : t.camera.videoType,
          });
          sharedOk = true;
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      sharedOk = false;
    }

    if (!sharedOk) {
      const a = document.createElement('a');
      a.href = capturedMedia.url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    setCapturedMedia((prev) => (prev ? { ...prev, saved: true } : null));
  };

  useEffect(() => {
    if (!controlsVisible) {
      setJumpPressed(false);
      onVirtualInput({ jump: false });
    }
  }, [controlsVisible, onVirtualInput]);

  // Show top-left Seashell Counter only when a seashell is collected, then hide automatically
  useEffect(() => {
    if (state.seashellCollectedSeq <= 0) {
      setShellHudVisible(false);
      return;
    }
    setShellHudVisible(true);
    const timer = window.setTimeout(() => {
      setShellHudVisible(false);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [state.seashellCollectedSeq]);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 1024);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  const [forestBannerVisible, setForestBannerVisible] = useState(false);

  useEffect(() => {
    if (state.phase === 'whispering_forest') {
      setForestBannerVisible(true);
      const timer = window.setTimeout(() => {
        setForestBannerVisible(false);
      }, 5400);
      return () => window.clearTimeout(timer);
    }
    setForestBannerVisible(false);
  }, [state.phase]);

  useEffect(() => {
    const img = new Image();
    img.src = DOOR_LOADING_IMAGE_SRC;
    const voyageImg = new Image();
    voyageImg.src = VOYAGE_LOADING_IMAGE_SRC;
    const airshipImg = new Image();
    airshipImg.src = AIRSHIP_LOADING_IMAGE_SRC;
  }, []);

  // Keyboard shortcut H to hide/show touch controls, Escape to close menus or toggle Settings
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (state.namePromptOpen || document.activeElement?.tagName === 'INPUT') {
        return;
      }
      if (e.code === 'KeyH') {
        onUpdateSettings({ showTouchControls: !settings.showTouchControls });
      } else if (e.code === 'KeyG' && !e.repeat && state.phase !== 'title' && !state.cameraModeActive && !isDressingShop) {
        setQuestBoardOpen((prev) => {
          const next = !prev;
          if (next) setInfoOpen(false);
          return next;
        });
      } else if (e.code === 'Escape') {
        if (profileMenuOpen) {
          setProfileMenuOpen(false);
        } else if (questBoardOpen) {
          setQuestBoardOpen(false);
        } else if (inventoryOpen) {
          setInventoryOpen(false);
        } else if (worldMapOpen) {
          setWorldMapOpen(false);
        } else if (state.cameraModeActive) {
          onCloseCameraMode();
        } else if (state.activeMenu) {
          onCloseMenu();
        } else {
          setSettingsOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    onUpdateSettings,
    settings.showTouchControls,
    state.activeMenu,
    state.namePromptOpen,
    state.cameraModeActive,
    state.phase,
    isDressingShop,
    onCloseCameraMode,
    onCloseMenu,
    profileMenuOpen,
    questBoardOpen,
    inventoryOpen,
    worldMapOpen,
  ]);

  if (state.webglError) {
    return (
      <div dir={rtl ? 'rtl' : 'ltr'} className="fixed inset-0 z-20 flex items-center justify-center bg-[#0b101b] p-4">
        <div className="max-w-sm border border-white/15 bg-[#121929] p-5 text-slate-100 rounded-xl">
          <h1 className="font-display text-2xl font-semibold text-amber-200 mb-1.5">Valatine</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {t.hud.webglError} {state.webglError}
          </p>
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ graphicsQuality: 'low' });
              window.location.reload();
            }}
            className="mt-4 w-full py-2.5 rounded-lg bg-amber-300 hover:bg-amber-200 text-slate-950 text-xs font-semibold cursor-pointer transition-colors"
          >
            {t.hud.playAgain}
          </button>
        </div>
      </div>
    );
  }

  const isMeadowCutscene =
    state.phase === 'sailor_meadow' &&
    (state.meadowStoryStage === 'manav_cutscene' ||
      state.meadowStoryStage === 'mike_cutscene' ||
      state.meadowStoryStage === 'house_done_cutscene');

  const isPlaying =
    !isMeadowCutscene &&
    (state.phase === 'island' ||
      state.phase === 'open_world' ||
      state.phase === 'sailor_meadow' ||
      state.phase === 'whispering_forest');

  const isCutsceneTapActive =
    state.canSkipAnimation &&
    !state.namePromptOpen &&
    !state.activeMenu &&
    !state.cameraModeActive &&
    !infoOpen &&
    !profileMenuOpen &&
    !settingsOpen &&
    !worldMapOpen &&
    !inventoryOpen &&
    state.phase !== 'portal_transition' &&
    state.phase !== 'ship_voyage' &&
    state.phase !== 'airship_loading';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between"
      style={{
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Full-screen Tap-to-Advance Layer during Active Cutscenes (below header buttons & modals) */}
      {isCutsceneTapActive && (
        <div
          role="button"
          tabIndex={0}
          aria-label="Devam etmek için dokun"
          onClick={onAdvanceCutscene}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onAdvanceCutscene();
            }
          }}
          className="pointer-events-auto fixed inset-0 z-25 cursor-pointer select-none focus:outline-none"
        />
      )}

      {/* 3D Overhead Sequential Bee Speech Bubbles */}
      {isPlaying &&
        state.overheadChats &&
        state.overheadChats.length > 0 &&
        !state.activeMenu &&
        !state.storyBeat && (
          <div className="pointer-events-none fixed inset-0 z-15 overflow-hidden">
            {state.overheadChats.map((chat) => (
              <div
                key={chat.id}
                dir={rtl ? 'rtl' : 'ltr'}
                style={{
                  left: `${(chat.screenX * 100).toFixed(2)}%`,
                  top: `${(chat.screenY * 100).toFixed(2)}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-full max-w-[190px] sm:max-w-[230px] px-2.5 py-1.5 rounded-xl bg-[#0a0f1c]/88 border border-amber-200/45 shadow-lg text-center"
              >
                <div
                  className={`text-[9px] font-bold tracking-wide leading-tight ${
                    chat.tone === 'amber' ? 'text-amber-300' : 'text-teal-300'
                  }`}
                >
                  {chat.speaker}
                </div>
                <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-100 leading-snug">
                  “{chat.text}”
                </p>
              </div>
            ))}
          </div>
        )}

      {/* Cinematic Black Screen Fade (Fall -> Beach Wake, Carry Rescue Image & Story Explanation) */}
      <div
        className="pointer-events-none fixed inset-0 z-35 flex flex-col items-center justify-center bg-black transition-opacity duration-100 px-6"
        style={{ opacity: state.screenFade }}
      >
        {(state.blackScreenText || state.blackScreenImage) && state.screenFade > 0.25 && (
          <>
            {state.blackScreenImage && (
              <img
                src={state.blackScreenImage}
                alt=""
                className="w-full max-w-2xl max-h-[60vh] object-contain rounded-2xl border border-white/15 shadow-2xl mb-5"
                draggable={false}
              />
            )}
            {state.blackScreenText && (
              <p
                dir={rtl ? 'rtl' : 'ltr'}
                className="font-display text-lg sm:text-2xl font-medium tracking-wide text-slate-100 text-center max-w-xl leading-relaxed"
              >
                {state.blackScreenText}
              </p>
            )}
            {isCutsceneTapActive && (
              <span className="mt-4 text-[11px] tracking-wide text-slate-300/75">
                Devam etmek için dokun
              </span>
            )}
          </>
        )}
      </div>

      {/* Tribal Capture Death / Retry Prompt */}
      {state.deathPrompt && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-between bg-black py-12 px-6 select-none"
        >
          <div />
          <div className="text-center max-w-md space-y-2">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-rose-400">
              Öldün
            </h2>
            <p className="text-base sm:text-lg font-medium text-slate-200">
              Yeniden Dene
            </p>
          </div>
          <button
            type="button"
            onClick={onConfirmDeathRetry}
            className="w-48 max-w-full rounded-xl bg-amber-400 hover:bg-amber-300 active:bg-amber-200 py-3 px-8 text-sm font-bold tracking-wider text-slate-950 shadow-xl transition-colors cursor-pointer"
          >
            {state.deathPrompt.buttonLabel}
          </button>
        </div>
      )}

      {/* Interactive Player Name Prompt Modal (Miya Introduction) */}
      {isPlaying && state.namePromptOpen && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className="pointer-events-auto fixed inset-0 z-45 flex items-center justify-center bg-black/55 p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitPlayerName(nameDraft.trim() || 'Meryem');
            }}
            onKeyDown={(e) => e.stopPropagation()}
            onKeyUp={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-teal-300/45 bg-[#0b101b]/95 p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-teal-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <h2 className="font-display text-lg font-semibold text-amber-200 leading-tight">
                {t.hud.nameModalTitle}
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              {t.hud.nameModalDesc}
            </p>
            <input
              type="text"
              autoFocus
              maxLength={24}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
              placeholder={t.hud.nameModalPlaceholder}
              className="mt-3.5 w-full rounded-xl border border-white/20 bg-[#131d31] px-3.5 py-2.5 text-sm text-slate-50 placeholder:text-slate-400 focus:border-teal-300 focus:outline-none"
            />
            <button
              type="submit"
              className="mt-3.5 w-full rounded-xl bg-teal-400 hover:bg-teal-300 active:bg-teal-200 py-2.5 text-xs font-semibold tracking-wide text-slate-950 transition-colors cursor-pointer"
            >
              {t.hud.nameModalConfirm}
            </button>
          </form>
        </div>
      )}

      {/* Door Portal, Ship Voyage & Airship Loading Overlay (Image + Flying Bee Underneath) */}
      <DoorLoadingOverlay
        visible={
          state.phase === 'portal_transition' ||
          state.phase === 'ship_voyage' ||
          state.phase === 'airship_loading'
        }
        imageSrc={
          state.phase === 'airship_loading'
            ? AIRSHIP_LOADING_IMAGE_SRC
            : state.phase === 'ship_voyage'
              ? VOYAGE_LOADING_IMAGE_SRC
              : DOOR_LOADING_IMAGE_SRC
        }
      />

      {/* TOP BAR OVERLAY (Hidden while Camera Mode is active so viewfinder stays clean) */}
      {state.phase !== 'title' && !state.cameraModeActive && (
        <header className={`relative ${state.canSkipAnimation ? 'z-40' : 'z-30'} pointer-events-none flex items-start justify-between gap-2 px-3 sm:px-5 pt-2.5 sm:pt-4`}>
          {/* Top-Left: Profile Menu Image Button (left of Minimap), Round Minimap HUD, 'i' Info Button & Transient Seashell Counter */}
          <div className="pointer-events-none flex flex-col items-start gap-2">
            <div className="pointer-events-none flex items-start gap-2">
              <button
                type="button"
                onClick={() => setProfileMenuOpen(true)}
                className="pointer-events-auto relative w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full overflow-hidden border border-amber-200/80 hover:border-amber-200 active:scale-95 bg-[#091220] shadow-lg transition-transform cursor-pointer"
                aria-label={t.profileMenu.buttonLabel}
                title={t.profileMenu.buttonLabel}
              >
                <img
                  src={PROFILE_MENU_BUTTON_IMAGE_SRC}
                  alt={t.profileMenu.buttonLabel}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              </button>

              {isPlaying && !isDressingShop && (
                <button
                  type="button"
                  onClick={() => {
                    setQuestBoardOpen((v) => {
                      const next = !v;
                      if (next) setInfoOpen(false);
                      return next;
                    });
                  }}
                  className={`pointer-events-auto relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl border font-display text-sm sm:text-base font-extrabold tracking-tight shadow-lg transition-colors cursor-pointer ${
                    questBoardOpen
                      ? 'bg-teal-400/28 border-teal-200 text-teal-100'
                      : 'bg-[#091220]/90 hover:bg-[#15233b] border-amber-300/60 text-amber-200'
                  }`}
                  aria-label={t.hud.questBoardTitle}
                  title={t.hud.questBoardTooltip}
                >
                  <span>G</span>
                  {(state.sideQuest || state.mikeQuest || state.repairStepProgress) && !questBoardOpen && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-teal-400 border border-[#091220]"
                    />
                  )}
                </button>
              )}

              {isPlaying &&
                state.minimapUnlocked &&
                !state.insideRestaurant &&
                !state.insideCafe &&
                !state.insideMikeHouse &&
                settings.minimapVisible &&
                !isDressingShop && (
                <RoundMinimap
                  phase={state.phase}
                  zone={state.zone}
                  playerX={state.playerX}
                  playerZ={state.playerZ}
                  playerYaw={state.playerYaw}
                  camYaw={state.camYaw}
                  npcMarkers={state.npcMarkers}
                  onClick={() => setWorldMapOpen(true)}
                  title={t.settings.worldMapOpenTooltip}
                />
              )}

              <div className="pointer-events-none flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setInfoOpen((v) => {
                      const next = !v;
                      if (next) setQuestBoardOpen(false);
                      return next;
                    });
                  }}
                  className={`pointer-events-auto flex items-center justify-center w-8 h-8 rounded-full border transition-colors cursor-pointer ${
                    infoOpen
                      ? 'bg-amber-300/22 border-amber-200/55 text-amber-100'
                      : state.storyBeat
                        ? 'bg-teal-300/14 hover:bg-teal-300/25 border-teal-200/55 text-teal-100'
                        : 'bg-[#091220]/75 hover:bg-white/18 border-white/22 text-slate-100'
                  }`}
                  aria-label={t.hud.infoTitle}
                  title={t.hud.infoTitle}
                >
                  <Info className="w-4 h-4" />
                </button>

                {(state.phase === 'open_world' ||
                  state.phase === 'sailor_meadow' ||
                  state.phase === 'whispering_forest') &&
                  shellHudVisible &&
                  state.seashellCollectedSeq > 0 && (
                    <div
                      className="flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-[#091220]/88 border border-amber-300/55 text-amber-100 text-xs font-semibold shadow-lg transition-opacity duration-300"
                      title={t.hud.collectedShells}
                    >
                      <ShellIcon className="w-3.5 h-3.5 text-amber-300" />
                      <span className="font-mono-num tabular-nums">{state.seashells}</span>
                    </div>
                  )}
              </div>
            </div>

            {/* Quest Board Panel (opened via 'G' button left of minimap or 'G' hotkey) */}
            {isPlaying && questBoardOpen && !isDressingShop && (
              <div
                dir={rtl ? 'rtl' : 'ltr'}
                className="pointer-events-auto w-[272px] sm:w-[308px] max-w-[88vw] max-h-[66vh] overflow-y-auto rounded-xl bg-[#091220]/94 border border-teal-300/50 p-3 text-slate-100 shadow-2xl space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/12">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ClipboardList className="w-4 h-4 text-amber-300 shrink-0" />
                    <h2 className="font-display text-sm font-bold text-amber-200 truncate">
                      {t.hud.questBoardTitle}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuestBoardOpen(false)}
                    className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                    aria-label={t.hud.close}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {state.objective && (
                  <div className="rounded-lg bg-white/5 border border-white/10 px-2.5 py-2">
                    <div className="text-[10px] font-semibold tracking-wide text-teal-300">
                      {t.hud.questBoardMainLabel}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-100 leading-snug">
                      {state.objective}
                    </p>
                  </div>
                )}

                {state.mikeQuest && (
                  <div className="rounded-lg bg-[#0d182b] border border-amber-300/45 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide text-amber-300">
                        <Anchor className="w-3 h-3 shrink-0" />
                        <span>
                          {state.mikeQuest.completedAll
                            ? t.hud.questAllCompleteLabel
                            : t.hud.questBadgeLabel(state.mikeQuest.index, state.mikeQuest.total)}
                        </span>
                      </span>
                      {!state.mikeQuest.completedAll && (
                        <span className="font-mono-num tabular-nums text-[10px] font-semibold text-teal-300">
                          {state.mikeQuest.progress}/{state.mikeQuest.target}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-slate-50 leading-snug">
                      {state.mikeQuest.title}
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-300 leading-snug">
                      {state.mikeQuest.description}
                    </p>
                    {!state.mikeQuest.completedAll && (
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                        <div
                          className="h-full bg-amber-300 transition-all duration-200"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((state.mikeQuest.progress / Math.max(1, state.mikeQuest.target)) * 100),
                            )}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}

                {state.phase === 'sailor_meadow' && state.repairStepProgress && (
                  <div className="rounded-lg bg-[#0d182b] border border-amber-300/45 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide text-amber-300">
                        <Hammer className="w-3 h-3 shrink-0" />
                        <span className="font-mono-num tabular-nums">
                          {state.repairStepProgress.step}/{state.repairStepProgress.total}
                        </span>
                      </span>
                      <span className="font-mono-num tabular-nums text-[10px] font-semibold text-teal-300">
                        {state.repairStepProgress.count}/{state.repairStepProgress.target}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-slate-50 leading-snug">
                      {state.repairStepProgress.label}
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                      <div
                        className="h-full bg-amber-300 transition-all duration-200"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (state.repairStepProgress.count / Math.max(1, state.repairStepProgress.target)) * 100,
                            ),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {state.sideQuest && (
                  <div className="rounded-lg bg-[#0d182b] border border-teal-300/45 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wide text-teal-300">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>{t.hud.sideQuestBadge}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono-num tabular-nums text-[10px] font-semibold">
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          <GoldShardIcon className="w-3 h-3" />
                          <span>{state.sideQuest.shardProgress}/{state.sideQuest.shardTarget}</span>
                        </span>
                        <span className="text-teal-300">
                          {state.sideQuest.progress}/{state.sideQuest.target}
                        </span>
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-slate-50 leading-snug">
                      {state.sideQuest.title}
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-300 leading-snug">
                      {state.sideQuest.description}
                    </p>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                      <div
                        className="h-full bg-teal-300 transition-all duration-200"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((state.sideQuest.progress / Math.max(1, state.sideQuest.target)) * 100),
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {!state.objective && !state.mikeQuest && !state.repairStepProgress && !state.sideQuest && (
                  <p className="text-[11px] text-slate-400 text-center py-2">
                    {t.hud.questBoardEmpty}
                  </p>
                )}
              </div>
            )}

            {isPlaying && state.forestDiscoveryAlert && !isDressingShop && (
              <div
                dir={rtl ? 'rtl' : 'ltr'}
                className={`pointer-events-none w-full max-w-[260px] sm:max-w-[300px] rounded-xl bg-[#091220]/92 border px-3 py-2.5 text-slate-100 shadow-xl ${
                  state.forestDiscoveryAlert.id === 'villager'
                    ? 'border-rose-400/65'
                    : 'border-amber-400/65'
                }`}
              >
                <div
                  className={`text-[11px] font-bold tracking-wide ${
                    state.forestDiscoveryAlert.id === 'villager'
                      ? 'text-rose-300'
                      : 'text-amber-300'
                  }`}
                >
                  {state.forestDiscoveryAlert.title}
                </div>
                <p className="mt-1 text-[11px] text-slate-200 leading-snug">
                  {state.forestDiscoveryAlert.text}
                </p>
              </div>
            )}

            {infoOpen && (
              <div
                dir={rtl ? 'rtl' : 'ltr'}
                className={`pointer-events-auto w-60 sm:w-72 max-h-[60vh] overflow-y-auto bg-[#0b101b]/92 border border-white/18 rounded-xl p-3 ${
                  rtl ? 'text-right' : 'text-left'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-amber-200">
                    <span className="font-display text-sm font-semibold text-slate-100">
                      {state.playerName || 'Meryem'}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span>{t.zones[state.zone]}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInfoOpen(false)}
                    className="p-0.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                    aria-label={t.hud.close}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="mt-2 space-y-2">
                  <div>
                    <div className="text-[10px] font-medium text-teal-300">
                      {t.hud.objectiveLabel}
                    </div>
                    <p className="text-[11px] text-slate-100 leading-snug mt-0.5">
                      {state.objective}
                    </p>
                  </div>

                  {state.storyBeat && (
                    <div className="pt-2 border-t border-white/10">
                      {state.storyBeat.speaker && (
                        <div className="text-[10px] font-medium text-amber-300">
                          {state.storyBeat.speaker}
                        </div>
                      )}
                      <p className="text-[11px] text-slate-200 leading-snug mt-0.5">
                        {state.storyBeat.text}
                      </p>
                    </div>
                  )}

                  {state.activePrompt && (
                    <div className="pt-2 border-t border-white/10">
                      <div className="text-[10px] font-medium text-teal-200">
                        {t.hud.nearbyInteractLabel} (E)
                      </div>
                      <p className="text-[11px] text-slate-100 leading-snug mt-0.5">
                        {state.activePrompt.label}
                        {state.activePrompt.sublabel ? ` — ${state.activePrompt.sublabel}` : ''}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Top-Right: Inventory Bag + Day-Night Clock (HH:MM) + Skip Animation */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5">
              {isPlaying && !isDressingShop && (
                <>
                  <button
                    type="button"
                    onClick={onOpenBuildMenu}
                    className={`flex items-center gap-1.5 px-2.5 h-9 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-md ${
                      state.activeMenu === 'build'
                        ? 'bg-amber-300/22 border-amber-300/65 text-amber-100'
                        : 'bg-[#091220]/88 hover:bg-[#15233b] border-white/22 text-slate-100'
                    }`}
                    aria-label="Yapı Menüsü"
                    title="Yapı Menüsü"
                  >
                    <Hammer className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="hidden sm:inline">Yapı</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInventoryOpen(true)}
                    className={`flex items-center gap-1.5 px-2.5 h-9 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-md ${
                      state.equippedInventoryItem === 'camera'
                        ? 'bg-amber-300/22 border-amber-300/65 text-amber-100'
                        : 'bg-[#091220]/88 hover:bg-[#15233b] border-white/22 text-slate-100'
                    }`}
                    aria-label={t.inventory.buttonLabel}
                    title={t.inventory.buttonLabel}
                  >
                    <Backpack className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="hidden sm:inline">{t.inventory.buttonLabel}</span>
                  </button>
                </>
              )}

              {(state.phase === 'island' ||
                state.phase === 'open_world' ||
                state.phase === 'sailor_meadow' ||
                state.phase === 'meadow_arrival' ||
                state.phase === 'whispering_forest' ||
                state.phase === 'forest_arrival' ||
                state.phase === 'hilltop_arrival' ||
                state.phase === 'ending') && (
                <div className="flex items-center gap-1.5 px-2.5 h-9 rounded-full bg-[#091220]/82 border border-white/20 text-slate-100 text-xs font-medium">
                  {state.timeOfDay < 6 || state.timeOfDay >= 19 ? (
                    <Moon className="w-3.5 h-3.5 text-sky-300" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span className="font-mono-num tabular-nums">
                    {formatGameClock(state.timeOfDay)}
                  </span>
                </div>
              )}
            </div>

            {state.canSkipAnimation && (
              <button
                type="button"
                onClick={onSkipIntro}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full text-xs font-semibold text-amber-200 bg-[#091220]/88 hover:bg-amber-300 hover:text-slate-950 border border-amber-300/45 shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                aria-label={t.hud.skipScene}
                title={t.hud.skipScene}
              >
                <FastForward className="w-3.5 h-3.5 shrink-0" />
                <span>{t.hud.skipScene}</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* TITLE SCREEN OVERLAY (Clean Cinematic Layout for Mobile Landscape & Desktop) */}
      {state.phase === 'title' && (
        <div
          role="button"
          tabIndex={0}
          onClick={onStartGame}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onStartGame();
            }
          }}
          aria-label={t.tapToStart}
          className="pointer-events-auto fixed inset-0 flex flex-col justify-between cursor-pointer select-none"
          style={{
            paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
            paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
            paddingTop: 'max(1rem, env(safe-area-inset-top))',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          {/* Top Row: Left Medium Title + Right Settings Icon */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1
                className="font-display text-2xl sm:text-3xl md:text-4xl font-semibold text-slate-50 tracking-wide leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]"
                style={{ textWrap: 'balance' }}
              >
                Valatine
              </h1>
              {(isPortrait || !isOnline) && (
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-amber-200/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                  {isPortrait && <span>{t.landscapeHint}</span>}
                  {!isOnline && <span>{t.offlineMode}</span>}
                </div>
              )}
            </div>

            <div
              className="flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-[#0b101b]/45 hover:bg-white/15 active:bg-white/25 border border-white/22 text-amber-200 transition-colors cursor-pointer"
                aria-label={t.hud.settings}
                title={`${t.hud.settings} (Esc)`}
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bottom Row: Pixel-Centered Tap Prompt + Bottom-Right ThatSkyTurki Badge */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div />

            <div className="justify-self-center pb-1 sm:pb-2 flex flex-col items-center gap-2 text-center">
              {hasSavedGame && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLoadGame();
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-1.5 rounded-full bg-sky-500/80 hover:bg-sky-400 active:bg-sky-300 border border-sky-200/70 text-xs sm:text-sm font-semibold tracking-wide text-slate-950 shadow-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t.settings.loadGame}</span>
                </button>
              )}
              <span
                dir={rtl ? 'rtl' : 'ltr'}
                className="inline-block whitespace-nowrap px-4 py-1.5 rounded-full bg-[#0b101b]/35 border border-white/18 text-xs sm:text-sm font-medium tracking-wider text-slate-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
              >
                {t.tapToStart}
              </span>
            </div>

            <div
              className="justify-self-end flex flex-col items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src="/assets/aistudio/InShot_20261126_185843087_c8a57fb7.jpg"
                alt="ThatSkyTurki"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover border border-white/25 shadow-lg"
                draggable={false}
              />
              <span className="text-[11px] font-semibold tracking-wide text-slate-100 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
                ThatSkyTurki
              </span>
            </div>
          </div>
        </div>
      )}

      {/* KAFE ORDER PANEL (Kahve, Limonata, Çay) */}
      {isPlaying && state.activeMenu === 'cafe' && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-10 left-2 right-2 z-40 bg-[#0b101b]/95 border border-amber-300/35 rounded-xl p-2 text-slate-100 shadow-2xl'
              : 'pointer-events-auto fixed top-14 right-3 sm:right-5 z-30 w-72 sm:w-84 bg-[#0b101b]/95 border border-amber-300/30 rounded-xl p-3.5 text-slate-100'
          }
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Coffee className="w-4 h-4 text-amber-300 shrink-0" />
              <h2 className="font-display text-base font-semibold text-amber-200 leading-none truncate">
                {t.menus.cafeTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-200 tabular-nums">
                <ShellIcon className="w-3 h-3" />
                <span>{state.seashells}</span>
              </span>
              <button
                type="button"
                onClick={onCloseMenu}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!isPortrait && (
            <p className="mt-2 text-[11px] text-slate-300 leading-snug">
              {state.phase === 'sailor_meadow' ? t.prompts.cafeCoffeeTeaDesc : t.menus.cafeDesc}
            </p>
          )}
          <div
            className={
              isPortrait
                ? 'mt-2 flex flex-row gap-2 overflow-x-auto pb-1 snap-x'
                : `mt-2.5 grid gap-2 ${
                    state.phase === 'sailor_meadow' ? 'grid-cols-2' : 'grid-cols-3'
                  }`
            }
          >
            <button
              type="button"
              onClick={() => onOrderDrink('kahve')}
              className={`${isPortrait ? 'w-[122px] shrink-0 snap-start ' : ''}flex flex-col items-center gap-1 p-2 rounded-lg border text-center transition-colors cursor-pointer ${
                state.activeDrink === 'kahve'
                  ? 'bg-amber-400/20 border-amber-300/65 text-amber-100'
                  : 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
              }`}
            >
              <Coffee className="w-5 h-5 text-amber-300" />
              <span className="text-xs font-semibold">{t.menus.coffee}</span>
              <span className="text-[10px] text-slate-300 line-clamp-1">{t.menus.coffeeSub}</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
                <ShellIcon className="w-2.5 h-2.5" />
                <span>{SHOP_STANDARD_PRICE}</span>
              </span>
            </button>
            {state.phase !== 'sailor_meadow' && (
              <button
                type="button"
                onClick={() => onOrderDrink('limonata')}
                className={`${isPortrait ? 'w-[122px] shrink-0 snap-start ' : ''}flex flex-col items-center gap-1 p-2 rounded-lg border text-center transition-colors cursor-pointer ${
                  state.activeDrink === 'limonata'
                    ? 'bg-amber-300/22 border-amber-200/70 text-amber-100'
                    : 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
                }`}
              >
                <Citrus className="w-5 h-5 text-yellow-300" />
                <span className="text-xs font-semibold">{t.menus.lemonade}</span>
                <span className="text-[10px] text-slate-300 line-clamp-1">{t.menus.lemonadeSub}</span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
                  <ShellIcon className="w-2.5 h-2.5" />
                  <span>{SHOP_STANDARD_PRICE}</span>
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOrderDrink('cay')}
              className={`${isPortrait ? 'w-[122px] shrink-0 snap-start ' : ''}flex flex-col items-center gap-1 p-2 rounded-lg border text-center transition-colors cursor-pointer ${
                state.activeDrink === 'cay'
                  ? 'bg-rose-400/22 border-rose-300/70 text-rose-100'
                  : 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
              }`}
            >
              <TeaGlassIcon className="w-5 h-5 text-rose-300" />
              <span className="text-xs font-semibold">{t.menus.tea}</span>
              <span className="text-[10px] text-slate-300 line-clamp-1">{t.menus.teaSub}</span>
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-200 tabular-nums">
                <ShellIcon className="w-2.5 h-2.5" />
                <span>{SHOP_STANDARD_PRICE}</span>
              </span>
            </button>
          </div>
          {state.isSitting && (
            <button
              type="button"
              onClick={onStandUp}
              className="mt-2 w-full min-h-[38px] py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-medium text-slate-200 cursor-pointer transition-colors"
            >
              {t.hud.standUpTableBtn}
            </button>
          )}
        </div>
      )}

      {/* TAVERN RESTAURANT FOOD MENU (10 DISHES FROM TABLE NOTEBOOK) */}
      {isPlaying && state.activeMenu === 'restaurant' && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-12 left-2 right-2 z-40 flex flex-col bg-[#1b110a]/96 border-2 border-amber-400/50 rounded-2xl p-2.5 text-amber-50 shadow-2xl'
              : 'pointer-events-auto fixed top-12 sm:top-14 left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-xl max-h-[80vh] flex flex-col bg-[#1b110a]/96 border-2 border-amber-400/50 rounded-2xl p-3.5 sm:p-4 text-amber-50 shadow-2xl'
          }
        >
          <div className="flex items-center justify-between pb-2 border-b border-amber-300/20 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Utensils className="w-4 h-4 text-amber-300 shrink-0" />
              <h2 className="font-display text-base sm:text-lg font-semibold text-amber-200 leading-none truncate">
                {t.menus.restaurantTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-200 tabular-nums">
                <ShellIcon className="w-3 h-3" />
                <span>{state.seashells}</span>
              </span>
              <button
                type="button"
                onClick={onCloseMenu}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-amber-200/70 hover:text-amber-50 cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!isPortrait && (
            <p className="mt-2 text-[11px] sm:text-xs text-amber-100/85 leading-snug shrink-0">
              {t.menus.restaurantDesc}
            </p>
          )}
          <div
            className={
              isPortrait
                ? 'mt-2 flex flex-row gap-2 overflow-x-auto pb-1 snap-x'
                : 'mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2 overflow-y-auto pr-0.5'
            }
          >
            {RESTAURANT_DISHES.map((dish) => {
              const info = t.menus.dishes[dish.id];
              const iconSrc = dishIcons[dish.id];
              const canAfford = state.seashells >= dish.priceShells;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => onOrderRestaurantDish(dish.id)}
                  className={`${
                    isPortrait ? 'w-[122px] shrink-0 snap-start ' : ''
                  }group flex flex-col items-center gap-1 p-2 rounded-xl bg-[#2a1a0f]/90 hover:bg-[#3a2314] border border-amber-300/25 hover:border-amber-300/75 text-center transition-colors cursor-pointer`}
                >
                  <div className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center rounded-lg bg-[#140c06]/65 border border-amber-200/15 overflow-hidden">
                    {iconSrc ? (
                      <img
                        src={iconSrc}
                        alt={info?.name ?? dish.id}
                        className="w-10 h-10 sm:w-14 sm:h-14 object-contain group-hover:scale-105 transition-transform"
                        draggable={false}
                      />
                    ) : (
                      <Utensils className="w-6 h-6 text-amber-300/70" />
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-amber-100 leading-tight line-clamp-1">
                    {info?.name ?? dish.id}
                  </span>
                  {!isPortrait && (
                    <span className="text-[9.5px] text-amber-200/70 leading-tight line-clamp-2">
                      {info?.desc ?? ''}
                    </span>
                  )}
                  <span
                    className={`mt-auto inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums ${
                      canAfford ? 'text-amber-300' : 'text-amber-200/45'
                    }`}
                  >
                    <ShellIcon className="w-2.5 h-2.5" />
                    <span>{dish.priceShells}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {state.isSitting && (
            <button
              type="button"
              onClick={onStandUp}
              className="mt-2 w-full min-h-[38px] py-1.5 rounded-lg bg-amber-200/10 hover:bg-amber-200/20 border border-amber-300/30 text-[11px] font-medium text-amber-100 cursor-pointer transition-colors shrink-0"
            >
              {t.hud.standUpTableBtn}
            </button>
          )}
        </div>
      )}

      {/* CLOTHING BOUTIQUE & DRESSING ROOM PANEL (COMPACT TOP HORIZONTAL IN PORTRAIT, LEFT-DOCKED IN LANDSCAPE) */}
      {isPlaying && state.activeMenu === 'shop' && (
        <>
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className={
              isPortrait
                ? 'pointer-events-auto fixed top-9 left-2 right-2 z-30 flex flex-col max-h-[28vh] bg-[#0b101b]/95 border border-pink-300/35 rounded-xl p-1.5 text-slate-100 shadow-2xl'
                : 'pointer-events-auto fixed top-12 sm:top-14 left-3 sm:left-4 z-30 w-[308px] sm:w-[356px] max-h-[78vh] flex flex-col bg-[#0b101b]/95 border border-pink-300/35 rounded-xl p-3 text-slate-100 shadow-2xl'
            }
          >
            {/* Header */}
            <div className={`flex items-center justify-between ${isPortrait ? 'pb-1' : 'pb-1.5'} border-b border-white/10 shrink-0`}>
              <div className="flex items-center gap-1.5 min-w-0">
                <Shirt className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-pink-300 shrink-0" />
                <h2 className="font-display text-sm sm:text-base font-semibold text-amber-200 leading-none truncate">
                  {t.menus.shopTitle}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-semibold text-yellow-200 tabular-nums"
                  title={t.menus.goldUnit}
                >
                  <GoldCoinIcon className="w-3 h-3" />
                  <span>{state.gold}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-medium text-amber-200 tabular-nums">
                  <ShellIcon className="w-3 h-3" />
                  <span>{state.seashells}</span>
                </span>
                <button
                  type="button"
                  onClick={onCloseMenu}
                  className={
                    isPortrait
                      ? 'min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer'
                      : 'min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer'
                  }
                  aria-label={t.hud.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isPortrait && (
              <p className="mt-1.5 text-[10.5px] text-slate-300 leading-snug shrink-0">
                {t.menus.shopDesc}
              </p>
            )}

            {/* Category Tabs + Tent Piece + Colors (Compact horizontal scrolling bar in portrait) */}
            {isPortrait ? (
              <div className="mt-1 flex flex-row items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
                <button
                  type="button"
                  onClick={onBuyTentFabric}
                  className="shrink-0 whitespace-nowrap flex items-center gap-1 px-2 min-h-[28px] rounded-lg border border-emerald-300/40 bg-emerald-400/12 hover:bg-emerald-400/20 text-[10px] font-semibold text-emerald-100 cursor-pointer"
                >
                  <TentIcon className="w-3 h-3 text-emerald-300 shrink-0" />
                  <span>Çadır ({state.tentFabricCount})</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-200 tabular-nums">
                    <ShellIcon className="w-2.5 h-2.5" />
                    <span>{SHOP_STANDARD_PRICE}</span>
                  </span>
                </button>
                {(
                  [
                    { id: 'outfits', label: t.menus.wardrobeTabs.outfits },
                    { id: 'special', label: t.menus.wardrobeTabs.special },
                    { id: 'hats', label: t.menus.wardrobeTabs.hats },
                    { id: 'bags', label: t.menus.wardrobeTabs.bags },
                    { id: 'raincoats', label: t.menus.wardrobeTabs.raincoats },
                    { id: 'socks', label: t.menus.wardrobeTabs.socks },
                    { id: 'shoes', label: t.menus.wardrobeTabs.shoes },
                  ] as readonly { id: WardrobeIconCategory; label: string }[]
                ).map(({ id, label }) => {
                  const active = wardrobeTab === id;
                  const isSpecial = id === 'special';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setWardrobeTab(id)}
                      className={`shrink-0 whitespace-nowrap flex items-center gap-1 px-2 min-h-[28px] rounded-lg border text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? isSpecial
                            ? 'bg-purple-500/30 border-purple-300/80 text-purple-100'
                            : 'bg-pink-400/25 border-pink-300/75 text-pink-100'
                          : isSpecial
                            ? 'bg-purple-500/14 hover:bg-purple-500/22 border-purple-300/40 text-purple-200'
                            : 'bg-white/6 hover:bg-white/12 border-white/12 text-slate-300'
                      }`}
                    >
                      <WardrobeCategoryIcon category={id} className="w-3 h-3 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    if (wardrobeTab !== 'colors') {
                      const slotMap: Partial<Record<typeof wardrobeTab, WardrobeColorSlot>> = {
                        outfits: 'outfit',
                        special: 'outfit',
                        hats: 'hat',
                        bags: 'bag',
                        raincoats: 'raincoat',
                        socks: 'socks',
                        shoes: 'shoes',
                      };
                      if (slotMap[wardrobeTab]) setActiveColorSlot(slotMap[wardrobeTab]!);
                    }
                    setWardrobeTab('colors');
                  }}
                  className={`shrink-0 whitespace-nowrap flex items-center gap-1 px-2 min-h-[28px] rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer ${
                    wardrobeTab === 'colors'
                      ? 'bg-amber-400/25 border-amber-300/75 text-amber-100'
                      : 'bg-amber-400/12 hover:bg-amber-400/20 border-amber-300/40 text-amber-200'
                  }`}
                >
                  <Palette className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>{t.menus.wardrobeTabs.colors}</span>
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onBuyTentFabric}
                  className="mt-1.5 w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-emerald-300/35 bg-emerald-400/10 hover:bg-emerald-400/18 text-left transition-colors cursor-pointer shrink-0"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <TentIcon className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span className="text-[11px] font-semibold text-emerald-100 truncate">
                      Çadır Parçası
                    </span>
                    <span className="text-[10px] text-emerald-200/75 tabular-nums">
                      · Mevcut: {state.tentFabricCount}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 text-[10.5px] font-semibold tabular-nums ${
                      state.seashells >= SHOP_STANDARD_PRICE ? 'text-amber-200' : 'text-slate-400'
                    }`}
                  >
                    <ShellIcon className="w-3 h-3" />
                    <span>{SHOP_STANDARD_PRICE}</span>
                  </span>
                </button>

                <div className="mt-2 grid grid-cols-3 gap-1 shrink-0">
                  {(
                    [
                      { id: 'outfits', label: t.menus.wardrobeTabs.outfits },
                      { id: 'special', label: t.menus.wardrobeTabs.special },
                      { id: 'hats', label: t.menus.wardrobeTabs.hats },
                      { id: 'bags', label: t.menus.wardrobeTabs.bags },
                      { id: 'raincoats', label: t.menus.wardrobeTabs.raincoats },
                      { id: 'socks', label: t.menus.wardrobeTabs.socks },
                      { id: 'shoes', label: t.menus.wardrobeTabs.shoes },
                    ] as readonly { id: WardrobeIconCategory; label: string }[]
                  ).map(({ id, label }) => {
                    const active = wardrobeTab === id;
                    const isSpecial = id === 'special';
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setWardrobeTab(id)}
                        className={`flex items-center justify-center gap-1.5 px-1.5 py-1.5 rounded-lg border text-[10.5px] font-medium transition-colors cursor-pointer ${
                          active
                            ? isSpecial
                              ? 'bg-purple-500/28 border-purple-300/80 text-purple-100'
                              : 'bg-pink-400/22 border-pink-300/70 text-pink-100'
                            : isSpecial
                              ? 'bg-purple-500/12 hover:bg-purple-500/22 border-purple-300/40 text-purple-200'
                              : 'bg-white/6 hover:bg-white/12 border-white/12 text-slate-300'
                        }`}
                      >
                        <WardrobeCategoryIcon category={id} className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 pt-2 border-t border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (wardrobeTab !== 'colors') {
                        const slotMap: Partial<Record<typeof wardrobeTab, WardrobeColorSlot>> = {
                          outfits: 'outfit',
                          special: 'outfit',
                          hats: 'hat',
                          bags: 'bag',
                          raincoats: 'raincoat',
                          socks: 'socks',
                          shoes: 'shoes',
                        };
                        if (slotMap[wardrobeTab]) setActiveColorSlot(slotMap[wardrobeTab]!);
                      }
                      setWardrobeTab('colors');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      wardrobeTab === 'colors'
                        ? 'bg-amber-400/25 border-amber-300/75 text-amber-100'
                        : 'bg-amber-400/12 hover:bg-amber-400/20 border-amber-300/40 text-amber-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-amber-300" />
                      <span>{t.menus.wardrobeTabs.colors}</span>
                    </span>
                    {Object.keys(state.wardrobeColors).length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-300/25 text-[10px] font-mono-num">
                        {Object.keys(state.wardrobeColors).length}
                      </span>
                    )}
                  </button>
                </div>
              </>
            )}

            {/* Scrollable Catalog or Color Customizer View */}
            <div
              className={
                isPortrait
                  ? wardrobeTab === 'colors'
                    ? 'mt-1 overflow-y-auto min-h-0'
                    : 'mt-1 flex flex-row gap-1.5 overflow-x-auto pb-0.5 snap-x min-h-0'
                  : 'mt-2 flex-1 overflow-y-auto space-y-1.5 pr-0.5 min-h-0'
              }
            >
              {(wardrobeTab === 'outfits' || wardrobeTab === 'special') &&
                OUTFIT_CATALOG.filter((outfit) =>
                  wardrobeTab === 'special'
                    ? outfit.silhouette === 'special' || outfit.silhouette === 'special_mechanic'
                    : outfit.silhouette !== 'special' && outfit.silhouette !== 'special_mechanic',
                ).map((outfit) => {
                  const isEquipped = state.equippedOutfitId === outfit.id;
                  const goldCost = outfit.priceGold ?? 0;
                  const isOwned =
                    (outfit.priceShells === 0 && goldCost === 0) ||
                    state.ownedOutfits.includes(outfit.id);
                  const canAfford =
                    goldCost > 0
                      ? state.gold >= goldCost
                      : state.seashells >= outfit.priceShells;
                  const localizedName = t.menus.outfits[outfit.id] ?? outfit.name;
                  const isSpecialOutfit = outfit.silhouette === 'special' || outfit.silhouette === 'special_mechanic';
                  return (
                    <button
                      key={outfit.id}
                      type="button"
                      onClick={() => onEquipOutfit(outfit.id)}
                      className={
                        isPortrait
                          ? `w-[100px] shrink-0 snap-start flex flex-col items-center justify-between gap-1 p-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                              isEquipped
                                ? isSpecialOutfit
                                  ? 'bg-purple-500/28 border-purple-300/75 text-purple-100'
                                  : 'bg-pink-400/22 border-pink-300/65 text-pink-100'
                                : isSpecialOutfit
                                  ? 'bg-purple-500/14 hover:bg-purple-500/22 border-purple-300/45 text-purple-100'
                                  : isOwned || canAfford
                                    ? 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-100'
                                    : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                            }`
                          : `w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                              isEquipped
                                ? isSpecialOutfit
                                  ? 'bg-purple-500/28 border-purple-300/75 text-purple-100'
                                  : 'bg-pink-400/22 border-pink-300/65 text-pink-100'
                                : isSpecialOutfit
                                  ? 'bg-purple-500/14 hover:bg-purple-500/22 border-purple-300/45 text-purple-100'
                                  : isOwned || canAfford
                                    ? 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-100'
                                    : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                            }`
                      }
                    >
                      <div className={isPortrait ? 'flex flex-col items-center gap-0.5 min-w-0 w-full' : 'flex items-center gap-2.5 min-w-0'}>
                        <WardrobeItemIcon
                          category={isSpecialOutfit ? 'special' : 'outfits'}
                          itemId={outfit.id}
                          primaryColor={
                            state.wardrobeColors.outfit && isEquipped
                              ? state.wardrobeColors.outfit
                              : outfit.swatchHex
                          }
                          accentColor={outfit.accentHex}
                        />
                        <span className="text-[10.5px] sm:text-xs font-medium truncate w-full">{localizedName}</span>
                      </div>
                      <span className="shrink-0 text-[10px] font-medium flex items-center gap-1 text-amber-200">
                        {isEquipped ? (
                          <>
                            <Check className="w-3 h-3 text-pink-300" />
                            <span>{t.menus.equipped}</span>
                          </>
                        ) : isOwned ? (
                          t.menus.wear
                        ) : goldCost > 0 ? (
                          <span className={`inline-flex items-center gap-1 tabular-nums font-semibold ${canAfford ? 'text-yellow-300' : 'text-slate-400'}`}>
                            <GoldCoinIcon className="w-3 h-3" />
                            <span>{goldCost} {t.menus.goldUnit}</span>
                          </span>
                        ) : (
                          <span className={`inline-flex items-center gap-1 tabular-nums ${canAfford ? 'text-amber-200' : 'text-slate-400'}`}>
                            <ShellIcon className="w-3 h-3" />
                            <span>{outfit.priceShells}</span>
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}

              {wardrobeTab !== 'outfits' &&
                wardrobeTab !== 'special' &&
                wardrobeTab !== 'colors' &&
                (() => {
                  const listMap: Record<
                    'hats' | 'bags' | 'raincoats' | 'socks' | 'shoes',
                    {
                      items: WardrobePieceOption[];
                      activeId: string;
                      ownedIds: string[];
                      labels: Record<string, string>;
                      onSelect: (id: string) => void;
                      colorOverride?: string;
                    }
                  > = {
                    hats: {
                      items: HAT_CATALOG,
                      activeId: state.equippedHatId,
                      ownedIds: state.ownedHats,
                      labels: t.menus.hats,
                      onSelect: onEquipHat,
                      colorOverride: state.wardrobeColors.hat,
                    },
                    bags: {
                      items: BAG_CATALOG,
                      activeId: state.equippedBagId,
                      ownedIds: state.ownedBags,
                      labels: t.menus.bags,
                      onSelect: onEquipBag,
                      colorOverride: state.wardrobeColors.bag,
                    },
                    raincoats: {
                      items: RAINCOAT_CATALOG,
                      activeId: state.equippedRaincoatId,
                      ownedIds: state.ownedRaincoats,
                      labels: t.menus.raincoats,
                      onSelect: onEquipRaincoat,
                      colorOverride: state.wardrobeColors.raincoat,
                    },
                    socks: {
                      items: SOCK_CATALOG,
                      activeId: state.equippedSockId,
                      ownedIds: state.ownedSocks,
                      labels: t.menus.socks,
                      onSelect: onEquipSock,
                      colorOverride: state.wardrobeColors.socks,
                    },
                    shoes: {
                      items: SHOE_CATALOG,
                      activeId: state.equippedShoeId,
                      ownedIds: state.ownedShoes,
                      labels: t.menus.shoes,
                      onSelect: onEquipShoe,
                      colorOverride: state.wardrobeColors.shoes,
                    },
                  };
                  const cfg = listMap[wardrobeTab];
                  return cfg.items.map((item) => {
                    const isEquipped = cfg.activeId === item.id;
                    const isOwned = item.priceShells === 0 || cfg.ownedIds.includes(item.id);
                    const canAfford = state.seashells >= item.priceShells;
                    const localizedName = cfg.labels[item.id] ?? item.name;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => cfg.onSelect(item.id)}
                        className={
                          isPortrait
                            ? `w-[100px] shrink-0 snap-start flex flex-col items-center justify-between gap-1 p-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                                isEquipped
                                  ? 'bg-pink-400/22 border-pink-300/65 text-pink-100'
                                  : isOwned || canAfford
                                    ? 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-100'
                                    : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                              }`
                            : `w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                                isEquipped
                                  ? 'bg-pink-400/22 border-pink-300/65 text-pink-100'
                                  : isOwned || canAfford
                                    ? 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-100'
                                    : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                              }`
                        }
                      >
                        <div className={isPortrait ? 'flex flex-col items-center gap-0.5 min-w-0 w-full' : 'flex items-center gap-2.5 min-w-0'}>
                          <WardrobeItemIcon
                            category={wardrobeTab}
                            itemId={item.id}
                            primaryColor={
                              isEquipped && item.id !== 'none' && cfg.colorOverride
                                ? cfg.colorOverride
                                : item.swatchHex
                            }
                            accentColor={item.accentSwatchHex}
                          />
                          <span className="text-[10.5px] sm:text-xs font-medium truncate w-full">{localizedName}</span>
                        </div>
                        <span className="shrink-0 text-[10px] font-medium flex items-center gap-1 text-amber-200">
                          {isEquipped ? (
                            <>
                              <Check className="w-3 h-3 text-pink-300" />
                              <span>{t.menus.equipped}</span>
                            </>
                          ) : isOwned ? (
                            t.menus.wear
                          ) : (
                            <span className={`inline-flex items-center gap-1 tabular-nums ${canAfford ? 'text-amber-200' : 'text-slate-400'}`}>
                              <ShellIcon className="w-3 h-3" />
                              <span>{item.priceShells}</span>
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  });
                })()}

              {wardrobeTab === 'colors' && (
                <div className={isPortrait ? 'space-y-1.5' : 'space-y-2.5 pt-0.5'}>
                  {!isPortrait && (
                    <div>
                      <div className="text-xs font-semibold text-amber-200">
                        {t.menus.colorSectionTitle}
                      </div>
                      <p className="text-[10.5px] text-slate-300 leading-snug mt-0.5">
                        {t.menus.colorSectionDesc}
                      </p>
                    </div>
                  )}

                  {/* Slot selector */}
                  <div className={isPortrait ? 'flex flex-row gap-1.5 overflow-x-auto pb-1' : 'grid grid-cols-2 gap-1'}>
                    {(
                      [
                        { slot: 'outfit', cat: 'outfits' },
                        { slot: 'hat', cat: 'hats' },
                        { slot: 'bag', cat: 'bags' },
                        { slot: 'raincoat', cat: 'raincoats' },
                        { slot: 'socks', cat: 'socks' },
                        { slot: 'shoes', cat: 'shoes' },
                      ] as readonly { slot: WardrobeColorSlot; cat: WardrobeIconCategory }[]
                    ).map(({ slot, cat }) => {
                      const active = activeColorSlot === slot;
                      const customHex = state.wardrobeColors[slot];
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setActiveColorSlot(slot)}
                          className={`${
                            isPortrait ? 'shrink-0 whitespace-nowrap ' : ''
                          }flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-amber-400/22 border-amber-300/75 text-amber-100'
                              : 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-200'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <WardrobeCategoryIcon category={cat} className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{t.menus.colorSlotLabels[slot]}</span>
                          </span>
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: customHex ?? '#94a3b8' }}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Swatch Row / Grid */}
                  <div
                    className={
                      isPortrait
                        ? 'flex flex-row items-center gap-1.5 overflow-x-auto p-1.5 rounded-lg bg-white/5 border border-white/10'
                        : 'grid grid-cols-6 gap-1.5 p-2 rounded-lg bg-white/5 border border-white/10'
                    }
                  >
                    {WARDROBE_COLOR_SWATCHES.map((sw) => {
                      const isSel =
                        state.wardrobeColors[activeColorSlot]?.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() => onSetWardrobeColor(activeColorSlot, sw.hex)}
                          className={`${
                            isPortrait ? 'w-6 h-6 shrink-0 ' : 'w-full aspect-square '
                          }rounded-lg border transition-transform cursor-pointer ${
                            isSel
                              ? 'border-white ring-2 ring-amber-300 scale-105'
                              : 'border-white/25 hover:scale-105'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                          title={sw.label}
                          aria-label={sw.label}
                        />
                      );
                    })}
                  </div>

                  {/* Custom color input & reset controls */}
                  {isPortrait ? (
                    <div className="flex flex-row items-center gap-1.5 overflow-x-auto pb-0.5">
                      <label className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/6 border border-white/14 text-[11px] font-medium text-slate-200 cursor-pointer">
                        <span>{t.menus.customColorLabel}</span>
                        <input
                          type="color"
                          value={state.wardrobeColors[activeColorSlot] ?? '#f472b6'}
                          onChange={(e) => onSetWardrobeColor(activeColorSlot, e.target.value)}
                          className="w-7 h-5 rounded border border-white/30 bg-transparent cursor-pointer"
                          aria-label={t.menus.customColorLabel}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => onSetWardrobeColor(activeColorSlot, null)}
                        disabled={!state.wardrobeColors[activeColorSlot]}
                        className="shrink-0 whitespace-nowrap py-1.5 px-2.5 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 disabled:opacity-40 text-[11px] font-medium text-slate-200 cursor-pointer transition-colors"
                      >
                        {t.menus.resetColor}
                      </button>
                      <button
                        type="button"
                        onClick={onResetWardrobeColors}
                        disabled={Object.keys(state.wardrobeColors).length === 0}
                        className="shrink-0 whitespace-nowrap py-1.5 px-2.5 rounded-lg border border-rose-300/35 bg-rose-400/12 hover:bg-rose-400/22 disabled:opacity-40 text-[11px] font-medium text-rose-100 cursor-pointer transition-colors"
                      >
                        {t.menus.resetAllColors}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-white/6 border border-white/14">
                        <span className="text-[11px] font-medium text-slate-200">
                          {t.menus.customColorLabel}
                        </span>
                        <input
                          type="color"
                          value={state.wardrobeColors[activeColorSlot] ?? '#f472b6'}
                          onChange={(e) => onSetWardrobeColor(activeColorSlot, e.target.value)}
                          className="w-9 h-6 rounded border border-white/30 bg-transparent cursor-pointer"
                          aria-label={t.menus.customColorLabel}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSetWardrobeColor(activeColorSlot, null)}
                          disabled={!state.wardrobeColors[activeColorSlot]}
                          className="py-1.5 px-2 rounded-lg border border-white/15 bg-white/8 hover:bg-white/14 disabled:opacity-40 text-[11px] font-medium text-slate-200 cursor-pointer transition-colors"
                        >
                          {t.menus.resetColor}
                        </button>
                        <button
                          type="button"
                          onClick={onResetWardrobeColors}
                          disabled={Object.keys(state.wardrobeColors).length === 0}
                          className="py-1.5 px-2 rounded-lg border border-rose-300/35 bg-rose-400/12 hover:bg-rose-400/22 disabled:opacity-40 text-[11px] font-medium text-rose-100 cursor-pointer transition-colors"
                        >
                          {t.menus.resetAllColors}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Character Turn Controls docked cleanly below dressing frame */}
          <div
            className={`pointer-events-auto fixed bottom-4 z-30 flex items-center gap-2 ${
              isPortrait ? 'left-1/2 -translate-x-1/2' : 'right-4 sm:right-6'
            }`}
          >
            <button
              type="button"
              onClick={() => onRotateDressing(-0.52)}
              className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full bg-[#0b101b]/90 hover:bg-[#151e33] border border-white/25 text-[11px] font-medium text-slate-100 cursor-pointer transition-colors shadow-lg whitespace-nowrap"
              aria-label={t.menus.turnLeft}
            >
              <RotateCcw className="w-3.5 h-3.5 text-pink-300" />
              <span>{t.menus.turnLeft}</span>
            </button>
            <button
              type="button"
              onClick={() => onRotateDressing(0.52)}
              className="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full bg-[#0b101b]/90 hover:bg-[#151e33] border border-white/25 text-[11px] font-medium text-slate-100 cursor-pointer transition-colors shadow-lg whitespace-nowrap"
              aria-label={t.menus.turnRight}
            >
              <span>{t.menus.turnRight}</span>
              <RotateCw className="w-3.5 h-3.5 text-pink-300" />
            </button>
          </div>
        </>
      )}

      {/* DEMİRCİ OCAĞI (BLACKSMITH SWORD + GOLD SHARD FORGE PANEL) */}
      {isPlaying && state.activeMenu === 'blacksmith' && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-10 left-2 right-2 z-40 bg-[#0b101b]/95 border border-orange-300/35 rounded-xl p-2 text-slate-100 shadow-2xl'
              : 'pointer-events-auto fixed top-14 right-3 sm:right-5 z-30 w-72 sm:w-80 max-h-[72vh] overflow-y-auto bg-[#0b101b]/95 border border-orange-300/35 rounded-xl p-3.5 text-slate-100'
          }
        >
          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
            <div className="flex items-center gap-1.5 min-w-0">
              <Hammer className="w-4 h-4 text-orange-300 shrink-0" />
              <h2 className="font-display text-sm sm:text-base font-semibold text-amber-200 leading-none truncate">
                {t.menus.blacksmithTitle}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-yellow-400/15 border border-yellow-300/35 text-[10.5px] font-semibold text-yellow-200"
                title={t.menus.goldUnit}
              >
                <GoldCoinIcon className="w-3 h-3" />
                <span className="tabular-nums">{state.gold}</span>
              </span>
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/15 border border-amber-300/35 text-[10.5px] font-semibold text-amber-200"
                title={t.menus.goldShardsLabel}
              >
                <GoldShardIcon className="w-3 h-3" />
                <span className="tabular-nums">{state.goldShards}/5</span>
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-300/15 border border-amber-200/35 text-[10.5px] font-medium text-amber-200">
                <ShellIcon className="w-3 h-3" />
                <span className="tabular-nums">{state.seashells}</span>
              </span>
              <button
                type="button"
                onClick={onCloseMenu}
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!isPortrait && (
            <p className="mt-2 text-[11px] text-slate-300 leading-snug">{t.menus.blacksmithDesc}</p>
          )}
          <div
            className={
              isPortrait
                ? 'mt-1.5 flex flex-row gap-2 overflow-x-auto pb-1 snap-x'
                : 'mt-2.5 space-y-1.5'
            }
          >
            {SWORD_CATALOG.filter((sword) => !sword.specialOnly).map((sword) => {
              const isEquipped = state.equippedSwordId === sword.id;
              const isOwned = state.ownedSwords.includes(sword.id);
              const canAfford = state.seashells >= sword.priceShells;
              const localizedName = t.menus.swords[sword.id] ?? sword.name;
              return (
                <button
                  key={sword.id}
                  type="button"
                  onClick={() => onBuySword(isEquipped ? null : sword.id)}
                  className={
                    isPortrait
                      ? `w-[116px] shrink-0 snap-start flex flex-col items-center justify-between gap-1 p-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-orange-400/20 border-orange-300/65 text-orange-100'
                            : isOwned || canAfford
                              ? 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
                              : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                        }`
                      : `w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-orange-400/20 border-orange-300/65 text-orange-100'
                            : isOwned || canAfford
                              ? 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
                              : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                        }`
                  }
                >
                  <div className={isPortrait ? 'flex flex-col items-center gap-1 min-w-0 w-full' : 'flex items-center gap-2 min-w-0'}>
                    <span
                      className="flex items-center justify-center w-7 h-7 sm:w-6 sm:h-6 rounded border border-white/25 shrink-0"
                      style={{ backgroundColor: `${sword.swatchHex}28` }}
                    >
                      <ToolKindIcon kind={sword.kind} className="w-4 h-4" style={{ color: sword.swatchHex }} />
                    </span>
                    <span className="text-[10.5px] sm:text-xs font-medium truncate w-full">{localizedName}</span>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium flex items-center gap-1 text-amber-200">
                    {isEquipped ? (
                      <>
                        <Check className="w-3 h-3 text-orange-300" />
                        <span>{t.menus.unequipSword}</span>
                      </>
                    ) : isOwned ? (
                      t.menus.wear
                    ) : (
                      <span className={`inline-flex items-center gap-1 ${canAfford ? 'text-amber-200' : 'text-slate-400'}`}>
                        <ShellIcon className="w-3 h-3" />
                        <span>
                          {sword.priceShells} {isPortrait ? '' : t.menus.shellUnit}
                        </span>
                      </span>
                    )}
                  </span>
                </button>
              );
            })}

            {/* Gold Shards -> Gold Forging Card (available when >= 5 shards, shows progress otherwise) */}
            <div
              className={
                isPortrait
                  ? 'w-[178px] shrink-0 snap-start flex flex-col justify-between gap-1 p-2 rounded-lg border border-yellow-300/45 bg-yellow-500/12 text-left'
                  : 'mt-2 pt-2 border-t border-white/10 flex flex-col gap-2 p-2.5 rounded-lg border border-yellow-300/45 bg-yellow-500/12'
              }
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-yellow-200 truncate">
                  <GoldShardIcon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.menus.mergeGoldShardsTitle}</span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-yellow-300 tabular-nums shrink-0">
                  <span>{state.goldShards}/5</span>
                </span>
              </div>
              {!isPortrait && (
                <p className="text-[10.5px] text-amber-100/80 leading-snug">
                  {t.menus.mergeGoldShardsDesc}
                </p>
              )}
              <button
                type="button"
                onClick={onMergeGoldShards}
                disabled={state.goldShards < 5}
                className="w-full min-h-[30px] py-1 px-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:bg-white/10 disabled:text-slate-400 text-slate-950 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <GoldCoinIcon className="w-3.5 h-3.5" />
                <span>{t.menus.mergeGoldShardsBtn}</span>
                <span aria-hidden="true">·</span>
                <span>+1 {t.menus.goldUnit}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANAV & MEYVE TEZGAHI (GREENGROCER FRUIT PANEL) */}
      {isPlaying && state.activeMenu === 'market' && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-10 left-2 right-2 z-40 bg-[#0b101b]/95 border border-emerald-300/35 rounded-xl p-2 text-slate-100 shadow-2xl'
              : 'pointer-events-auto fixed top-14 right-3 sm:right-5 z-30 w-68 sm:w-76 max-h-[68vh] overflow-y-auto bg-[#0b101b]/95 border border-emerald-300/35 rounded-xl p-3.5 text-slate-100'
          }
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Apple className="w-4 h-4 text-emerald-300 shrink-0" />
              <h2 className="font-display text-base font-semibold text-amber-200 leading-none truncate">
                {t.menus.marketTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-300/15 border border-amber-200/35 text-[11px] font-medium text-amber-200">
                <ShellIcon className="w-3 h-3" />
                <span className="tabular-nums">{state.seashells}</span>
              </span>
              <button
                type="button"
                onClick={onCloseMenu}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!isPortrait && (
            <p className="mt-2 text-[11px] text-slate-300 leading-snug">{t.menus.marketDesc}</p>
          )}
          <div
            className={
              isPortrait
                ? 'mt-2 flex flex-row gap-2 overflow-x-auto pb-1 snap-x'
                : 'mt-2.5 space-y-1.5'
            }
          >
            {FRUIT_CATALOG.map((fruit) => {
              const canAfford = state.seashells >= fruit.priceShells;
              const localizedName = t.menus.fruits[fruit.id] ?? fruit.name;
              return (
                <button
                  key={fruit.id}
                  type="button"
                  onClick={() => onBuyFruit(fruit.id)}
                  className={
                    isPortrait
                      ? `w-[120px] shrink-0 snap-start flex flex-col items-center justify-between gap-1.5 p-2 rounded-lg border text-center transition-colors cursor-pointer ${
                          state.activeFruit === fruit.id
                            ? 'bg-emerald-400/20 border-emerald-300/65 text-emerald-100'
                            : canAfford
                              ? 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
                              : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                        }`
                      : `w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          state.activeFruit === fruit.id
                            ? 'bg-emerald-400/20 border-emerald-300/65 text-emerald-100'
                            : canAfford
                              ? 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-100'
                              : 'bg-white/4 hover:bg-white/8 border-white/10 text-slate-400'
                        }`
                  }
                >
                  <div className={isPortrait ? 'flex flex-col items-center gap-1.5 min-w-0 w-full' : 'flex items-center gap-2 min-w-0'}>
                    <span
                      className="w-6 h-6 sm:w-4 sm:h-4 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: fruit.swatchHex }}
                    />
                    <span className="text-[11px] sm:text-xs font-medium truncate w-full">{localizedName}</span>
                  </div>
                  <span className="shrink-0 text-[10px] font-medium flex items-center gap-1">
                    <span className={`inline-flex items-center gap-1 tabular-nums ${canAfford ? 'text-amber-200' : 'text-slate-400'}`}>
                      <ShellIcon className="w-3 h-3" />
                      <span>
                        {fruit.priceShells} {isPortrait ? '' : t.menus.shellUnit}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ÇİLİNGİR ANAHTAR ATÖLYESİ (LOCKSMITH KEY WORKSHOP) */}
      {isPlaying && state.activeMenu === 'locksmith' && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-10 left-2 right-2 z-40 max-h-[38vh] flex flex-col bg-[#0b101b]/95 border border-amber-300/35 rounded-xl p-2 text-slate-100 shadow-2xl'
              : 'pointer-events-auto fixed top-14 right-3 sm:right-5 z-30 w-76 sm:w-84 max-h-[76vh] overflow-y-auto bg-[#0b101b]/95 border border-amber-300/35 rounded-xl p-3.5 text-slate-100'
          }
        >
          <div className="flex items-center justify-between pb-2 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <KeyRound className="w-4 h-4 text-amber-300 shrink-0" />
              <h2 className="font-display text-base font-semibold text-amber-200 leading-none truncate">
                {t.menus.locksmithTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-200 tabular-nums">
                <ShellIcon className="w-3 h-3" />
                <span>{state.seashells}</span>
              </span>
              <button
                type="button"
                onClick={onCloseMenu}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!isPortrait && (
            <p className="mt-2 text-[11px] text-slate-300 leading-snug">{t.menus.locksmithDesc}</p>
          )}

          {(() => {
            const alloyHex =
              keyMaterial === 'gold'
                ? '#facc15'
                : keyMaterial === 'silver'
                  ? '#e2e8f0'
                  : keyMaterial === 'steel'
                    ? '#94a3b8'
                    : '#d4a12a';
            const bladeLenPx = 54 + ((keyLengthMm - 45) / 65) * 68;
            const bladeH = 6 + ((keyThicknessMm - 1.5) / 3.0) * 6;
            const teethStep = (bladeLenPx - 14) / keyPins;
            const cutPx = 2.2 + ((keyCutDepthMm - 1.0) / 3.0) * 5.2;
            const keyTopY = 26 - bladeH * 0.5;
            const startX = 48;
            let teethPath = `M ${startX} ${keyTopY} L ${startX + bladeLenPx} ${keyTopY} `;
            for (let p = 0; p < keyPins; p++) {
              const x1 = startX + bladeLenPx - p * teethStep;
              const xMid = x1 - teethStep * 0.5;
              const x2 = x1 - teethStep;
              const notchDepth = cutPx * (0.65 + ((p % 3) * 0.22));
              teethPath += `L ${x1.toFixed(1)} ${(keyTopY + bladeH + notchDepth).toFixed(1)} L ${xMid.toFixed(1)} ${(keyTopY + bladeH * 0.72).toFixed(1)} L ${x2.toFixed(1)} ${(keyTopY + bladeH + notchDepth * 0.85).toFixed(1)} `;
            }
            teethPath += `L ${startX} ${(keyTopY + bladeH).toFixed(1)} Z`;

            const previewCard = (
              <div className="rounded-lg bg-[#070b14] border border-amber-300/20 px-2.5 py-2">
                <svg viewBox="0 0 185 52" className="w-full h-14" aria-hidden="true">
                  <circle cx="29" cy="26" r="14" fill="none" stroke={alloyHex} strokeWidth="5.5" />
                  <circle cx="29" cy="26" r="6" fill="#070b14" />
                  <path d={teethPath} fill={alloyHex} stroke="#0f172a" strokeWidth="0.8" />
                  <line
                    x1={startX}
                    y1="46"
                    x2={startX + bladeLenPx}
                    y2="46"
                    stroke="#64748b"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <text x={startX + bladeLenPx * 0.5} y="44" textAnchor="middle" fill="#cbd5e1" fontSize="6.5">
                    {keyLengthMm}mm · {keyThicknessMm.toFixed(1)}mm
                  </text>
                </svg>
              </div>
            );

            const doorLabelInput = (
              <div>
                <label className="block text-[10px] font-medium text-amber-200/90 mb-1">
                  {t.menus.keyDoorLabel}
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={keyDoorLabel}
                  onChange={(e) => setKeyDoorLabel(e.target.value)}
                  placeholder={t.menus.keyDoorPlaceholder}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/15 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-300/70"
                />
              </div>
            );

            const slidersBlock = (
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-0.5">
                    <span className="text-slate-300">{t.menus.keyLengthLabel}</span>
                    <span className="font-semibold text-amber-200 tabular-nums">{keyLengthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={110}
                    step={1}
                    value={keyLengthMm}
                    onChange={(e) => setKeyLengthMm(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-0.5">
                    <span className="text-slate-300">{t.menus.keyThicknessLabel}</span>
                    <span className="font-semibold text-amber-200 tabular-nums">
                      {keyThicknessMm.toFixed(1)} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={4.5}
                    step={0.1}
                    value={keyThicknessMm}
                    onChange={(e) => setKeyThicknessMm(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-0.5">
                    <span className="text-slate-300">{t.menus.keyCutDepthLabel}</span>
                    <span className="font-semibold text-amber-200 tabular-nums">
                      {keyCutDepthMm.toFixed(1)} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={4.0}
                    step={0.1}
                    value={keyCutDepthMm}
                    onChange={(e) => setKeyCutDepthMm(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            );

            const pinsAndMetalBlock = (
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-300">{t.menus.keyPinsLabel}</span>
                    <span className="font-semibold text-amber-200 tabular-nums">{keyPins}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[4, 5, 6, 7, 8].map((pinCount) => (
                      <button
                        key={pinCount}
                        type="button"
                        onClick={() => setKeyPins(pinCount)}
                        className={`py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                          keyPins === pinCount
                            ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                            : 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-300'
                        }`}
                      >
                        {pinCount}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-300 mb-1">{t.menus.keyMaterialLabel}</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['brass', 'steel', 'silver', 'gold'] as const).map((matId) => {
                      const swatch =
                        matId === 'gold'
                          ? '#facc15'
                          : matId === 'silver'
                            ? '#e2e8f0'
                            : matId === 'steel'
                              ? '#94a3b8'
                              : '#d4a12a';
                      return (
                        <button
                          key={matId}
                          type="button"
                          onClick={() => setKeyMaterial(matId)}
                          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            keyMaterial === matId
                              ? 'bg-amber-400/22 border-amber-300 text-amber-100'
                              : 'bg-white/6 hover:bg-white/12 border-white/14 text-slate-200'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: swatch }}
                          />
                          <span className="truncate">{t.menus.keyMaterials[matId]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onCraftHouseKey({
                      doorLabel: keyDoorLabel.trim() || t.menus.keyDefaultDoor,
                      lengthMm: keyLengthMm,
                      thicknessMm: Number(keyThicknessMm.toFixed(1)),
                      cutDepthMm: Number(keyCutDepthMm.toFixed(1)),
                      pins: keyPins,
                      material: keyMaterial,
                    })
                  }
                  className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{t.menus.craftKeyBtn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                    <ShellIcon className="w-3 h-3" />
                    <span>{SHOP_STANDARD_PRICE}</span>
                  </span>
                </button>
              </div>
            );

            if (isPortrait) {
              return (
                <div className="mt-2 flex flex-row gap-2.5 overflow-x-auto pb-1 snap-x items-stretch">
                  <div className="w-[216px] shrink-0 snap-start space-y-2 p-2 rounded-lg bg-white/5 border border-white/10">
                    {previewCard}
                    {doorLabelInput}
                  </div>
                  <div className="w-[216px] shrink-0 snap-start p-2 rounded-lg bg-white/5 border border-white/10">
                    {slidersBlock}
                  </div>
                  <div className="w-[228px] shrink-0 snap-start p-2 rounded-lg bg-white/5 border border-white/10">
                    {pinsAndMetalBlock}
                  </div>
                  {state.craftedHouseKeys.length > 0 && (
                    <div className="w-[205px] shrink-0 snap-start p-2 rounded-lg bg-white/5 border border-white/10 flex flex-col">
                      <h3 className="text-[11px] font-semibold text-amber-200/90 mb-1.5">
                        {t.menus.craftedKeysTitle} ({state.craftedHouseKeys.length})
                      </h3>
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {state.craftedHouseKeys.map((k) => (
                          <div
                            key={k.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/6 border border-white/10 text-[10px]"
                          >
                            <span className="font-medium text-slate-100 truncate">{k.doorLabel}</span>
                            <span className="text-amber-200/90 shrink-0 tabular-nums">
                              {k.lengthMm}×{k.thicknessMm}mm · {k.pins}p
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <>
                <div className="mt-2.5">{previewCard}</div>
                <div className="mt-2.5 space-y-2.5">
                  {doorLabelInput}
                  {slidersBlock}
                  {pinsAndMetalBlock}
                </div>
                {state.craftedHouseKeys.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-white/10">
                    <h3 className="text-[11px] font-semibold text-amber-200/90 mb-1.5">
                      {t.menus.craftedKeysTitle} ({state.craftedHouseKeys.length})
                    </h3>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {state.craftedHouseKeys.map((k) => (
                        <div
                          key={k.id}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/6 border border-white/10 text-[10px]"
                        >
                          <span className="font-medium text-slate-100 truncate">{k.doorLabel}</span>
                          <span className="text-amber-200/90 shrink-0 tabular-nums">
                            {k.lengthMm}×{k.thicknessMm}mm · {k.pins}p
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* YAPI MENÜSÜ (BUILD MENU — Top horizontal in portrait, modal in landscape) */}
      {isPlaying && state.activeMenu === 'build' && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-12 left-2 right-2 z-40 rounded-2xl bg-[#0d182b]/96 border border-[#d3bc8e]/45 p-2.5 text-slate-100 shadow-2xl'
              : 'pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4'
          }
        >
          <div className={isPortrait ? 'w-full' : 'w-full max-w-md rounded-2xl bg-[#0d182b] border border-[#d3bc8e]/45 p-4 text-slate-100 shadow-2xl'}>
            <div className={`flex items-center justify-between gap-2 ${isPortrait ? 'pb-2' : 'pb-3'} border-b border-white/10`}>
              <div className="flex items-center gap-2 min-w-0">
                <Hammer className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#f6e2b3] truncate">
                  Yapı Menüsü
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 tabular-nums">
                  <WoodLogIcon className="w-4 h-4 shrink-0" />
                  <span>{state.woodCount}</span>
                </span>
                <button
                  type="button"
                  onClick={onCloseMenu}
                  className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                  aria-label={t.hud.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isPortrait ? (
              <div className="mt-2 flex flex-row gap-2.5 overflow-x-auto pb-1 snap-x">
                <div className="min-w-[270px] flex-1 shrink-0 snap-start p-2.5 rounded-xl bg-[#091220] border border-amber-300/30 flex items-center gap-2.5">
                  <div className="w-11 h-11 shrink-0 rounded-xl bg-amber-950/60 border border-amber-300/40 flex items-center justify-center text-amber-300">
                    <TentIcon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-slate-50 truncate">Kamp Çadırı</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] font-medium tabular-nums">
                      <span className={state.woodCount >= TENT_WOOD_COST ? 'text-emerald-300' : 'text-slate-300'}>
                        {state.woodCount}/{TENT_WOOD_COST} Tahta
                      </span>
                      <span className={state.tentFabricCount >= TENT_FABRIC_COST ? 'text-emerald-300' : 'text-slate-300'}>
                        {state.tentFabricCount}/{TENT_FABRIC_COST} Parça
                      </span>
                      <span className={state.seashells >= TENT_SHELL_COST ? 'text-amber-200' : 'text-rose-300'}>
                        {TENT_SHELL_COST} Kabuk
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onBuildTent}
                    disabled={
                      state.woodCount < TENT_WOOD_COST ||
                      state.tentFabricCount < TENT_FABRIC_COST ||
                      state.seashells < TENT_SHELL_COST ||
                      state.insideRestaurant ||
                      state.insideCafe ||
                      state.insideMikeHouse
                    }
                    className="shrink-0 px-3 min-h-[40px] rounded-xl bg-amber-300 hover:bg-amber-200 disabled:bg-white/10 disabled:text-slate-400 text-slate-950 text-[11px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    Çadır Kur
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 p-3.5 rounded-xl bg-[#091220] border border-amber-300/30">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 shrink-0 rounded-xl bg-amber-950/60 border border-amber-300/40 flex items-center justify-center text-amber-300">
                    <TentIcon className="w-8 h-8" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-slate-50">Kamp Çadırı</h3>
                    <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                      Çadır parçası kıyafet dükkanından alınır. Gece uyuyup havayı gündüz yapabilir ve oyunu kaydedebilirsin.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium tabular-nums">
                      <span className={state.woodCount >= TENT_WOOD_COST ? 'text-emerald-300' : 'text-slate-300'}>
                        {state.woodCount}/{TENT_WOOD_COST} Tahta
                      </span>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span className={state.tentFabricCount >= TENT_FABRIC_COST ? 'text-emerald-300' : 'text-slate-300'}>
                        {state.tentFabricCount}/{TENT_FABRIC_COST} Çadır Parçası
                      </span>
                      <span aria-hidden="true" className="text-slate-500">·</span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          state.seashells >= TENT_SHELL_COST ? 'text-amber-200' : 'text-rose-300'
                        }`}
                      >
                        <ShellIcon className="w-3 h-3" />
                        <span>
                          {TENT_SHELL_COST} Deniz Kabuğu (Mevcut: {state.seashells})
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onBuildTent}
                  disabled={
                    state.woodCount < TENT_WOOD_COST ||
                    state.tentFabricCount < TENT_FABRIC_COST ||
                    state.seashells < TENT_SHELL_COST ||
                    state.insideRestaurant ||
                    state.insideCafe ||
                    state.insideMikeHouse
                  }
                  className="mt-3 w-full min-h-[44px] rounded-xl bg-amber-300 hover:bg-amber-200 disabled:bg-white/10 disabled:text-slate-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Çadır Kur · {TENT_SHELL_COST} Deniz Kabuğu
                </button>
                <p className="mt-2 text-[10.5px] text-slate-400 text-center">
                  Ağaç kesmek için demirciden balta veya mişar al. Görevler +{QUEST_REWARD_SHELLS} deniz kabuğu kazandırır.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UYKU MENÜSÜ (SLEEP MENU — Save / Load + Updated Time) */}
      {isPlaying && state.activeMenu === 'sleep' && (() => {
        const isDaytime = state.timeOfDay >= 6 && state.timeOfDay < 18;
        return (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className="pointer-events-auto fixed inset-0 z-45 flex items-center justify-center bg-black/68 p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#0d182b] border border-[#d3bc8e]/50 p-5 text-slate-100 shadow-2xl text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-amber-300/15 border border-amber-300/40 flex items-center justify-center mb-3">
                {isDaytime ? (
                  <Sun className="w-6 h-6 text-amber-300" />
                ) : (
                  <Moon className="w-6 h-6 text-sky-300" />
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-[#f6e2b3]">
                {isDaytime ? 'Sabah Oldu' : 'Gece Oldu'}
              </h2>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                Saat {formatGameClock(state.timeOfDay)} · Dinlendin
              </p>

              {sleepSavedNotice && (
                <p className="mt-2.5 text-xs font-medium text-emerald-300">
                  Oyun kaydedildi.
                </p>
              )}

              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    if (onSaveGame()) setSleepSavedNotice(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-amber-300 hover:bg-amber-200 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  Oyunu Kaydet
                </button>
                <button
                  type="button"
                  disabled={!hasSavedGame}
                  onClick={() => {
                    onLoadGame();
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-sky-400/20 hover:bg-sky-400/30 disabled:opacity-40 border border-sky-300/45 text-sky-100 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  Kaydı Yükle
                </button>
                <button
                  type="button"
                  onClick={onCloseMenu}
                  className="w-full min-h-[44px] rounded-xl bg-white/8 hover:bg-white/15 border border-white/18 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Uyan
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ALWAYS-VISIBLE CUT-TREE STUMP ACTION BUTTON (Axe / Hand Saw outdoors) */}
      {isPlaying &&
        !isDressingShop &&
        !state.insideRestaurant &&
        !state.insideCafe &&
        !state.insideMikeHouse &&
        !state.isSitting &&
        !state.cameraModeActive &&
        state.activeMenu === null &&
        (state.phase === 'open_world' ||
          state.phase === 'sailor_meadow' ||
          state.phase === 'whispering_forest') &&
        (state.equippedSwordId === 'wood_axe' || state.equippedSwordId === 'hand_saw') && (
          <div className="pointer-events-auto fixed right-5 bottom-24 sm:bottom-28 z-25 flex flex-col items-center gap-1 select-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore if unsupported
                }
                onTreeActionHeld(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onTreeActionHeld(false);
              }}
              onPointerCancel={() => onTreeActionHeld(false)}
              onLostPointerCapture={() => onTreeActionHeld(false)}
              className={`relative w-16 h-16 flex items-center justify-center rounded-full bg-[#1a130b]/92 border-2 touch-none cursor-pointer shadow-xl active:scale-95 transition-transform ${
                state.nearChoppableTree
                  ? 'border-amber-300 shadow-amber-400/25'
                  : 'border-amber-200/45 opacity-80'
              }`}
              aria-label="Ağaç kes veya elma topla"
              title="Dokun: Elma topla · Basılı tut: Ağacı kes (F)"
            >
              <svg
                viewBox="0 0 64 64"
                className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  fill="none"
                  stroke="rgba(253,230,138,0.16)"
                  strokeWidth="4"
                />
                {state.treeChopProgress > 0 && (
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 28}
                    strokeDashoffset={2 * Math.PI * 28 * (1 - Math.min(1, state.treeChopProgress))}
                    className="transition-[stroke-dashoffset] duration-100"
                  />
                )}
              </svg>
              <CutTreeStumpIcon className="w-8 h-8 relative z-10" />
            </button>
            <span className="text-[10px] font-medium text-amber-100/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] whitespace-nowrap">
              Dokun: Elma · Tut: Kes
            </span>
          </div>
        )}

      {/* COMBAT WEAPON STRIKE BUTTON (Hunting Spear: 50 / Spiked Baseball Bat: 150) */}
      {isPlaying &&
        !isDressingShop &&
        !state.insideRestaurant &&
        !state.insideCafe &&
        !state.insideMikeHouse &&
        !state.isSitting &&
        !state.cameraModeActive &&
        state.activeMenu === null &&
        (state.phase === 'open_world' ||
          state.phase === 'sailor_meadow' ||
          state.phase === 'whispering_forest') &&
        (state.equippedSwordId === 'hunting_spear' ||
          state.equippedSwordId === 'baseball_bat' ||
          state.equippedSwordId === 'pipe_wrench') && (
          <div className="pointer-events-auto fixed right-5 bottom-24 sm:bottom-28 z-25 flex flex-col items-center gap-1 select-none">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onWeaponAttack();
              }}
              className={`relative w-16 h-16 flex items-center justify-center rounded-full border-2 touch-none cursor-pointer shadow-xl active:scale-90 transition-transform ${
                state.equippedSwordId === 'baseball_bat'
                  ? 'bg-[#190c2b]/92 border-purple-400 shadow-purple-500/35 text-purple-200'
                  : state.equippedSwordId === 'pipe_wrench'
                    ? 'bg-[#250b0e]/92 border-red-400 shadow-red-500/35 text-red-200'
                    : 'bg-[#1a130b]/92 border-amber-300 shadow-amber-400/25 text-amber-200'
              }`}
              aria-label="Saldır"
              title="Saldır (F)"
            >
              <ToolKindIcon
                kind={
                  state.equippedSwordId === 'baseball_bat'
                    ? 'bat'
                    : state.equippedSwordId === 'pipe_wrench'
                      ? 'wrench'
                      : 'spear'
                }
                className="w-7 h-7"
              />
              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-rose-600 border border-rose-300/70 text-[10px] font-bold text-white shadow tabular-nums">
                {state.equippedSwordId === 'baseball_bat' || state.equippedSwordId === 'pipe_wrench' ? '150' : '50'}
              </span>
            </button>
            <span className="text-[10px] font-semibold text-slate-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] whitespace-nowrap">
              Saldır ({state.equippedSwordId === 'baseball_bat' || state.equippedSwordId === 'pipe_wrench' ? '150' : '50'})
            </span>
          </div>
        )}

      {/* CENTER-BOTTOM STORY SUBTITLES, NEARBY VILLAGER CHATS, ENDING CARD & CONTROLS */}
      <div className="pointer-events-none flex flex-col items-center gap-2 px-3 pb-2.5 sm:pb-3.5">

        {/* Ending Action Card */}
        {state.phase === 'ending' && (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className="pointer-events-auto max-w-md w-full bg-[#0b101b]/92 border border-amber-300/35 rounded-xl p-4 text-center"
          >
            <h2 className="font-display text-2xl font-semibold text-amber-200">
              {t.hud.endingTitle}
            </h2>
            <p className="mt-1.5 text-xs text-slate-200 leading-relaxed">{t.hud.endingText}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onContinueFreeRoam}
                className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-950 bg-teal-300 hover:bg-teal-200 rounded-lg transition-colors cursor-pointer"
              >
                {t.hud.exploreTown}
              </button>
              <button
                type="button"
                onClick={onStartGame}
                className="px-3.5 py-1.5 text-[11px] font-medium text-slate-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer"
              >
                {t.hud.playAgain}
              </button>
            </div>
          </div>
        )}


        {/* Story Subtitle (Background-free, small text, bottom-center when not inside dual-thumb row) */}
        {state.storyBeat && state.phase !== 'title' && state.phase !== 'ending' && (!isPlaying || !controlsVisible) && (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            onClick={(e) => {
              e.stopPropagation();
              onAdvanceCutscene();
            }}
            className={`pointer-events-auto relative z-30 max-w-xs sm:max-w-lg text-center px-3 cursor-pointer select-none ${
              isDressingShop ? 'mb-14 sm:mb-16' : ''
            }`}
          >
            {state.storyBeat.speaker && (
              <div className="text-[10px] sm:text-[11px] font-semibold text-amber-200/95 tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                {state.storyBeat.speaker}
              </div>
            )}
            <p className="mt-0.5 text-[11px] sm:text-[13px] text-slate-100 leading-snug drop-shadow-[0_1px_5px_rgba(0,0,0,0.98)]">
              {state.storyBeat.text}
            </p>
            {isCutsceneTapActive && state.screenFade <= 0.25 && (
              <div className="mt-1 text-[9px] sm:text-[10px] text-slate-200/70 tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                Devam etmek için dokun
              </div>
            )}
            {state.phase === 'intro' && (
              <div className="mt-1.5 mx-auto w-24 h-0.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-300/90 transition-all duration-150"
                  style={{ width: `${Math.round(state.introProgress * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* BOTTOM-LEFT REGION TITLE ('Bölüm 1' + 'Yaşam kasabası' ONLY during arrival animation) */}
        {state.phase === 'hilltop_arrival' && (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className="pointer-events-none fixed left-4 sm:left-6 bottom-3 sm:bottom-4 z-20 select-none text-left"
            style={{
              paddingLeft: 'env(safe-area-inset-left)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <div className="font-display text-lg sm:text-xl font-semibold tracking-wide text-slate-50 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]">
              {t.chapter1}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs font-medium tracking-wide text-amber-200/95 leading-none drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              {t.chapterTown}
            </div>
          </div>
        )}

        {/* BOTTOM-LEFT REGION TITLE ('Denizciler Çayırı' + 'Yeni İlişkiler' ONLY during meadow arrival) */}
        {state.phase === 'meadow_arrival' && (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className="pointer-events-none fixed left-4 sm:left-6 bottom-3 sm:bottom-4 z-20 select-none text-left"
            style={{
              paddingLeft: 'env(safe-area-inset-left)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <div className="font-display text-lg sm:text-xl font-semibold tracking-wide text-slate-50 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]">
              {t.chapterMeadowTitle}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs font-medium tracking-wide text-amber-200/95 leading-none drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              {t.chapterMeadowSub}
            </div>
          </div>
        )}

        {/* BOTTOM-LEFT REGION TITLE ('Fısıldayan Orman · Bölüm 2' upon arriving in Chapter 2) */}
        {state.phase === 'whispering_forest' && forestBannerVisible && !state.activeMenu && (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className={`pointer-events-none fixed left-4 sm:left-6 z-20 select-none text-left ${
              controlsVisible ? 'bottom-28 sm:bottom-32' : 'bottom-3 sm:bottom-4'
            }`}
            style={{
              paddingLeft: 'env(safe-area-inset-left)',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            <div className="font-display text-lg sm:text-xl font-semibold tracking-wide text-slate-50 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]">
              {t.chapterForestTitle}
            </div>
            <div className="mt-1 text-[11px] sm:text-xs font-medium tracking-wide text-emerald-300/95 leading-none drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
              {t.chapterForestSub}
            </div>
          </div>
        )}

        {/* BOTTOM-LEFT MINIMAL THIN HUNGER & THIRST BARS (Only visible when hungry, thirsty, or eating/drinking) */}
        {isPlaying && state.showVitalsHud && !state.cameraModeActive && !isDressingShop && (
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className={`pointer-events-none fixed left-3 sm:left-5 z-20 flex flex-col gap-1.5 select-none ${
              controlsVisible ? 'bottom-28 sm:bottom-32' : 'bottom-3 sm:bottom-4'
            }`}
            style={{
              marginLeft: 'env(safe-area-inset-left)',
              marginBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            {(state.hunger < 45 || state.thirst >= 45 || state.showVitalsHud) && (
              <div
                className="flex items-center gap-1.5"
                title={`${t.hud.hungerLabel}: ${Math.round(state.hunger)}%`}
                aria-label={`${t.hud.hungerLabel}: ${Math.round(state.hunger)}%`}
              >
                <Utensils
                  className={`w-3 h-3 shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                    state.hunger <= 30 ? 'text-rose-400 animate-pulse' : 'text-amber-300'
                  }`}
                />
                <div className="w-24 sm:w-28 h-1.5 rounded-full bg-black/55 border border-white/15 overflow-hidden shadow">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      state.hunger <= 30 ? 'bg-rose-400' : 'bg-amber-300'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, state.hunger))}%` }}
                  />
                </div>
              </div>
            )}

            {(state.thirst < 45 || state.hunger >= 45 || state.showVitalsHud) && (
              <div
                className="flex items-center gap-1.5"
                title={`${t.hud.thirstLabel}: ${Math.round(state.thirst)}%`}
                aria-label={`${t.hud.thirstLabel}: ${Math.round(state.thirst)}%`}
              >
                <Droplets
                  className={`w-3 h-3 shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${
                    state.thirst <= 30 ? 'text-sky-200 animate-pulse' : 'text-sky-300'
                  }`}
                />
                <div className="w-24 sm:w-28 h-1.5 rounded-full bg-black/55 border border-white/15 overflow-hidden shadow">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      state.thirst <= 30 ? 'bg-sky-200' : 'bg-sky-400'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, state.thirst))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* SEATED ACTION BAR (Stand Up / Order at Cafe Seat / Look at Restaurant Food Menu) */}
        {isPlaying && state.isSitting && !state.activeMenu && (
          <div dir={rtl ? 'rtl' : 'ltr'} className="pointer-events-auto flex items-center gap-2">
            {state.isAtCafeSeat && (
              <button
                type="button"
                onClick={onOpenCafeMenu}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b101b]/90 hover:bg-[#151e33] border border-amber-300/45 text-[11px] font-medium text-amber-200 cursor-pointer transition-colors"
              >
                <Coffee className="w-3.5 h-3.5" />
                <span>{t.hud.sitOrderBtn}</span>
              </button>
            )}
            {state.isAtRestaurantTable && !state.restaurantOrderBusy && (
              <button
                type="button"
                onClick={onOpenRestaurantMenu}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b110a]/92 hover:bg-[#2c1b10] border border-amber-300/55 text-[11px] font-medium text-amber-200 cursor-pointer transition-colors"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>{t.hud.openFoodMenuBtn}</span>
              </button>
            )}
            {state.isAtRestaurantTable && state.restaurantOrderBusy && (
              <span className="px-3 py-1.5 rounded-lg bg-[#1b110a]/88 border border-amber-300/35 text-[11px] font-medium text-amber-200/90">
                {t.hud.preparingOrderBadge}
              </span>
            )}
            {state.isAtRestaurantTable && state.hasDeliveredDish && !state.isEatingMeal && (
              <button
                type="button"
                onClick={onEatRestaurantMeal}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-300/55 text-[11px] font-medium text-emerald-100 cursor-pointer transition-colors"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>{t.hud.eatMealBtn}</span>
              </button>
            )}
            {state.activeDrink && !state.isSippingDrink && !state.cameraModeActive && (
              <button
                type="button"
                onClick={onSipDrink}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b101b]/90 hover:bg-[#151e33] border border-amber-300/55 text-[11px] font-medium text-amber-200 cursor-pointer transition-colors"
              >
                <Coffee className="w-3.5 h-3.5" />
                <span>{t.hud.sipDrinkBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStandUp}
              className="px-3 py-1.5 rounded-lg bg-[#0b101b]/90 hover:bg-[#151e33] border border-white/25 text-[11px] font-medium text-slate-100 cursor-pointer transition-colors"
            >
              {t.hud.standUpBtn}
            </button>
          </div>
        )}

        {/* MOBILE LANDSCAPE TRANSPARENT ANALOG STICK + COMPACT ICON BUTTONS */}
        {isPlaying && controlsVisible && (
          <div
            dir="ltr"
            className="pointer-events-none w-full flex items-end justify-between gap-2 px-2 sm:px-4 pb-1"
          >
            {/* LEFT THUMB: Transparent Analog Stick */}
            <div>
              <VirtualAnalogStick
                ariaLabel={t.hud.analogLabel}
                onChange={(moveX, moveY) => onVirtualInput({ moveX, moveY })}
              />
            </div>

            {/* CENTER: Contextual Interact Button + Background-Free Story Text */}
            <div className="flex flex-col items-center gap-1.5 mb-0.5 min-w-0 max-w-[240px] sm:max-w-sm">
              {state.activePrompt && !state.isSitting && (
                <button
                  type="button"
                  onClick={onInteract}
                  dir={rtl ? 'rtl' : 'ltr'}
                  className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-full bg-teal-300/18 hover:bg-teal-300/30 active:bg-teal-300/42 border border-teal-200/55 text-teal-100 transition-colors cursor-pointer"
                  aria-label={state.activePrompt.label}
                  title={`${state.activePrompt.label} (E)`}
                >
                  {renderInteractIcon(state.activePrompt.kind)}
                  <span className="text-[11px] font-medium whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                    {state.activePrompt.label}
                  </span>
                </button>
              )}

              {state.activeDrink && !state.isSitting && !state.isSippingDrink && !state.cameraModeActive && (
                <button
                  type="button"
                  onClick={onSipDrink}
                  dir={rtl ? 'rtl' : 'ltr'}
                  className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-300/18 hover:bg-amber-300/30 active:bg-amber-300/42 border border-amber-200/55 text-amber-100 transition-colors cursor-pointer"
                  aria-label={t.hud.sipDrinkBtn}
                  title={t.hud.sipDrinkBtn}
                >
                  <Coffee className="w-4 h-4" />
                  <span className="text-[11px] font-medium whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                    {t.hud.sipDrinkBtn}
                  </span>
                </button>
              )}

              {state.storyBeat && (
                <div
                  dir={rtl ? 'rtl' : 'ltr'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAdvanceCutscene();
                  }}
                  className="pointer-events-auto text-center px-1 cursor-pointer select-none"
                >
                  {state.storyBeat.speaker && (
                    <div className="text-[9px] sm:text-[10px] font-semibold text-amber-200/95 tracking-wide drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                      {state.storyBeat.speaker}
                    </div>
                  )}
                  <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-100 leading-snug drop-shadow-[0_1px_5px_rgba(0,0,0,0.98)]">
                    {state.storyBeat.text}
                  </p>
                </div>
              )}
            </div>

            {/* RIGHT THUMB: Compact Transparent Icon Buttons (Jump) */}
            <div className="pointer-events-none flex flex-col items-end gap-2">
              {state.phase === 'island' && (
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onJumpChapter('open_world')}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-teal-300/10 hover:bg-teal-300/22 active:bg-teal-300/30 border border-teal-200/35 text-teal-100 touch-none select-none cursor-pointer transition-colors"
                    aria-label={t.hud.jumpTown}
                    title={t.hud.jumpTown}
                  >
                    <Compass className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="pointer-events-auto flex items-center">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore if pointer capture is unsupported
                    }
                    setJumpPressed(true);
                    onVirtualInput({ jump: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    setJumpPressed(false);
                    onVirtualInput({ jump: false });
                  }}
                  onPointerCancel={() => {
                    setJumpPressed(false);
                    onVirtualInput({ jump: false });
                  }}
                  onLostPointerCapture={() => {
                    setJumpPressed(false);
                    onVirtualInput({ jump: false });
                  }}
                  className={`w-14 h-14 flex items-center justify-center rounded-full bg-amber-300/24 border border-amber-200/65 text-amber-100 touch-none select-none cursor-pointer transition-opacity duration-100 ${
                    jumpPressed ? 'opacity-100' : 'opacity-0'
                  }`}
                  aria-label={t.hud.jump}
                  title={`${t.hud.jump} (${t.settings.spaceKey})`}
                >
                  <JumpIcon className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Still show interact button when touch controls are hidden */}
        {isPlaying && !controlsVisible && !isDressingShop && state.activePrompt && !state.isSitting && (
          <button
            type="button"
            onClick={onInteract}
            dir={rtl ? 'rtl' : 'ltr'}
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-full bg-teal-300/18 hover:bg-teal-300/30 active:bg-teal-300/42 border border-teal-200/55 text-teal-100 transition-colors cursor-pointer"
            aria-label={state.activePrompt.label}
            title={`${state.activePrompt.label} (E)`}
          >
            {renderInteractIcon(state.activePrompt.kind)}
            <span className="text-[11px] font-medium whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              {state.activePrompt.label}
            </span>
          </button>
        )}
      </div>

      {/* HANDHELD VINTAGE CAMERA VIEWFINDER HUD (Right Icon Shutters + Left 3-Dot Tools Menu + Drone Flight) */}
      {isPlaying && state.cameraModeActive && !isDressingShop && (
        <>
          {/* White shutter flash */}
          {shutterFlash && (
            <div className="pointer-events-none fixed inset-0 z-40 bg-white/80 transition-opacity duration-150" />
          )}

          {/* Crisp Viewfinder Framing Corners & Live Mode / REC Readout */}
          <div className="pointer-events-none fixed inset-4 sm:inset-7 z-20">
            <div className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-amber-200/75" />
            <div className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-amber-200/75" />
            <div className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-amber-200/75" />
            <div className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-amber-200/75" />

            <div className="flex items-center justify-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#091220]/85 border border-amber-300/45 text-[11px] font-semibold text-amber-100">
                {state.cameraDroneMode
                  ? t.camera.droneMode
                  : state.cameraSelfieMode
                    ? t.camera.selfieBadge
                    : t.camera.worldBadge}
              </span>
              {isRecording && (
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-950/95 border border-rose-400/70 text-[11px] font-bold text-rose-100">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  <span className="font-mono-num tabular-nums">
                    {t.camera.recLabel} {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                    {String(recordSeconds % 60).padStart(2, '0')}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Top-Right Camera Exit (X) Button */}
          <button
            type="button"
            onClick={onCloseCameraMode}
            className="pointer-events-auto fixed top-3.5 right-3.5 sm:top-5 sm:right-6 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-black/82 hover:bg-rose-600/92 active:scale-95 border-2 border-white/90 text-white shadow-2xl transition-all cursor-pointer"
            style={{
              marginTop: 'env(safe-area-inset-top)',
              marginRight: 'env(safe-area-inset-right)',
            }}
            aria-label={t.camera.closeCamera}
            title={t.camera.closeCamera}
          >
            <X className="w-6 h-6" />
          </button>

          {/* Left-Side 3-Dot Button (•••) Opening Floating Camera Tools & Poses Menu */}
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className="pointer-events-auto fixed left-3 sm:left-5 top-[42%] -translate-y-1/2 z-30 flex items-start gap-2.5"
          >
            <button
              type="button"
              onClick={() => {
                setCameraToolsOpen((prev) => {
                  const next = !prev;
                  if (!next) setPoseMenuOpen(false);
                  return next;
                });
              }}
              className={`w-12 h-12 flex items-center justify-center rounded-full border-2 shadow-xl transition-all cursor-pointer active:scale-95 ${
                cameraToolsOpen
                  ? 'bg-amber-300 border-white text-slate-950'
                  : 'bg-black/82 hover:bg-black/95 border-white/90 text-white'
              }`}
              aria-label={t.camera.toolsMenu}
              title={t.camera.toolsMenu}
            >
              <MoreHorizontal className="w-6 h-6" />
            </button>

            {cameraToolsOpen && (
              <div className="flex items-start gap-2">
                <div className="w-48 rounded-2xl bg-[#091220]/94 border border-amber-300/45 p-2 shadow-2xl space-y-1.5">
                  <div className="flex items-center justify-between px-1 pb-1 border-b border-white/10">
                    <span className="text-[11px] font-semibold text-amber-200">
                      {t.camera.toolsMenu}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraToolsOpen(false);
                        setPoseMenuOpen(false);
                      }}
                      className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      aria-label={t.hud.close}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Flip / Selfie */}
                  <button
                    type="button"
                    onClick={() => {
                      onToggleCameraSelfie();
                    }}
                    className={`w-full min-h-[38px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      state.cameraSelfieMode
                        ? 'bg-teal-300/25 border-teal-200 text-teal-100'
                        : 'bg-white/6 hover:bg-white/14 border-white/12 text-slate-100'
                    }`}
                  >
                    <SwitchCamera className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t.camera.flipCamera}</span>
                  </button>

                  {/* Drone Camera Mode */}
                  <button
                    type="button"
                    onClick={() => {
                      onToggleCameraDrone();
                      setPoseMenuOpen(false);
                    }}
                    className={`w-full min-h-[38px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      state.cameraDroneMode
                        ? 'bg-amber-300/26 border-amber-200 text-amber-100'
                        : 'bg-white/6 hover:bg-white/14 border-white/12 text-slate-100'
                    }`}
                  >
                    <DroneIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t.camera.droneMode}</span>
                  </button>

                  {/* Zoom - / 1.0x / + */}
                  <div className="flex items-center justify-between gap-1 p-1 rounded-xl bg-white/6 border border-white/12">
                    <button
                      type="button"
                      onClick={() => onStepCameraZoom(-0.35)}
                      className="w-9 h-8 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/18 text-slate-100 cursor-pointer"
                      aria-label={t.camera.zoomOut}
                      title={t.camera.zoomOut}
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <span className="font-mono-num tabular-nums text-[11px] font-bold text-amber-200">
                      {state.cameraZoomLevel.toFixed(1)}x
                    </span>
                    <button
                      type="button"
                      onClick={() => onStepCameraZoom(0.35)}
                      className="w-9 h-8 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/18 text-slate-100 cursor-pointer"
                      aria-label={t.camera.zoomIn}
                      title={t.camera.zoomIn}
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Poses Menu Toggle */}
                  <button
                    type="button"
                    onClick={() => setPoseMenuOpen((v) => !v)}
                    className={`w-full min-h-[38px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      poseMenuOpen || state.activePoseId !== 'none'
                        ? 'bg-amber-300/24 border-amber-200 text-amber-100'
                        : 'bg-white/6 hover:bg-white/14 border-white/12 text-slate-100'
                    }`}
                  >
                    <Smile className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t.camera.posesBtn}</span>
                  </button>
                </div>

                {poseMenuOpen && (
                  <div className="w-40 rounded-2xl bg-[#0b1222]/96 border border-amber-300/45 p-2 shadow-2xl">
                    <div className="flex items-center justify-between px-1 pb-1.5 mb-1.5 border-b border-white/10">
                      <span className="text-[11px] font-semibold text-amber-200">
                        {t.camera.posesBtn}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPoseMenuOpen(false)}
                        className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                        aria-label={t.hud.close}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {(['none', 'wave', 'peace', 'heart', 'hips', 'shy', 'star'] as CameraPoseId[]).map(
                        (poseId) => {
                          const active = state.activePoseId === poseId;
                          return (
                            <button
                              key={poseId}
                              type="button"
                              onClick={() => {
                                onSetCameraPose(poseId);
                                setPoseMenuOpen(false);
                              }}
                              className={`w-full min-h-[34px] px-2.5 py-1 rounded-lg text-left text-[11px] font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'bg-amber-300 text-slate-950 font-semibold'
                                  : 'bg-white/6 hover:bg-white/14 text-slate-100'
                              }`}
                            >
                              {t.camera.poses[poseId]}
                            </button>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Left-Side Drone Up / Down Flight Controls + Visible Drone Analog Stick */}
          {state.cameraDroneMode && (
            <>
              <div className="pointer-events-auto fixed left-3 sm:left-5 bottom-40 sm:bottom-44 z-30 flex flex-col gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    onVirtualInput({ droneUp: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onVirtualInput({ droneUp: false });
                  }}
                  onPointerCancel={() => onVirtualInput({ droneUp: false })}
                  onLostPointerCapture={() => onVirtualInput({ droneUp: false })}
                  className="w-12 h-12 flex items-center justify-center rounded-full bg-black/82 active:bg-amber-300/30 border-2 border-white text-white shadow-xl touch-none select-none cursor-pointer"
                  aria-label={t.camera.droneUp}
                  title={t.camera.droneUp}
                >
                  <DroneUpIcon className="w-6 h-6" />
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    onVirtualInput({ droneDown: true });
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onVirtualInput({ droneDown: false });
                  }}
                  onPointerCancel={() => onVirtualInput({ droneDown: false })}
                  onLostPointerCapture={() => onVirtualInput({ droneDown: false })}
                  className="w-12 h-12 flex items-center justify-center rounded-full bg-black/82 active:bg-amber-300/30 border-2 border-white text-white shadow-xl touch-none select-none cursor-pointer"
                  aria-label={t.camera.droneDown}
                  title={t.camera.droneDown}
                >
                  <DroneDownIcon className="w-6 h-6" />
                </button>
              </div>

              <div className="pointer-events-auto fixed left-2 sm:left-4 bottom-3 sm:bottom-4 z-30">
                <VirtualAnalogStick
                  alwaysVisible
                  ariaLabel={t.hud.analogLabel}
                  onChange={(moveX, moveY) => onVirtualInput({ moveX, moveY })}
                />
              </div>
            </>
          )}

          {/* Right-Side Large Icon-Only Photo & Video Shutter Buttons (No Text Labels) */}
          <div className="pointer-events-auto fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={() => void handleTakePhoto()}
              disabled={isRecording}
              className="w-16 h-16 sm:w-[70px] sm:h-[70px] flex items-center justify-center rounded-full bg-black/82 hover:bg-black/95 active:scale-95 disabled:opacity-45 border-[3px] border-white text-white shadow-2xl transition-all cursor-pointer"
              aria-label={t.camera.takePhoto}
              title={t.camera.takePhoto}
            >
              <Camera className="w-8 h-8 sm:w-9 sm:h-9" />
            </button>

            <button
              type="button"
              onClick={() => void handleToggleVideoRecord()}
              className={`w-16 h-16 sm:w-[70px] sm:h-[70px] flex items-center justify-center rounded-full border-[3px] border-white text-white shadow-2xl transition-all cursor-pointer active:scale-95 ${
                isRecording
                  ? 'bg-rose-600/95 hover:bg-rose-500 animate-pulse'
                  : 'bg-black/82 hover:bg-black/95'
              }`}
              aria-label={isRecording ? t.camera.stopVideo : t.camera.recordVideo}
              title={isRecording ? t.camera.stopVideo : t.camera.recordVideo}
            >
              {isRecording ? (
                <Square className="w-7 h-7 fill-current" />
              ) : (
                <Video className="w-8 h-8 sm:w-9 sm:h-9" />
              )}
            </button>
          </div>
        </>
      )}

      {/* INVENTORY MODAL (Top horizontal in portrait, modal in landscape) */}
      {inventoryOpen && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className={
            isPortrait
              ? 'pointer-events-auto fixed top-12 left-2 right-2 z-45 rounded-2xl bg-[#0d182b]/96 border border-[#d3bc8e]/45 p-2.5 text-slate-100 shadow-2xl'
              : 'pointer-events-auto fixed inset-0 z-45 flex items-center justify-center bg-black/60 p-4'
          }
        >
          <div className={isPortrait ? 'w-full' : 'w-full max-w-md rounded-2xl bg-[#0d182b] border border-[#d3bc8e]/45 p-4 text-slate-100 shadow-2xl'}>
            <div className={`flex items-center justify-between gap-2 ${isPortrait ? 'pb-2' : 'pb-3'} border-b border-white/10`}>
              <div className="flex items-center gap-2 min-w-0">
                <Backpack className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#f6e2b3] truncate">
                  {t.inventory.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isPortrait && (
                  <span className="text-[10px] font-medium text-amber-100/90 tabular-nums whitespace-nowrap">
                    {state.woodCount}T · {state.appleCount}E · {state.tentFabricCount}Ç
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setInventoryOpen(false)}
                  className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                  aria-label={t.hud.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isPortrait ? (
              <div className="mt-2 flex flex-row gap-2 overflow-x-auto pb-1 snap-x">
                <div className="w-[196px] shrink-0 snap-start flex flex-col justify-between gap-2 p-2.5 rounded-xl bg-[#091220] border border-amber-300/35">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 shrink-0 rounded-lg bg-amber-950/60 border border-amber-300/40 flex items-center justify-center">
                      <Camera className="w-5 h-5 text-amber-300" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-50 truncate">
                        {t.inventory.cameraName}
                      </div>
                      {state.equippedInventoryItem === 'camera' && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/45 text-[9px] font-bold text-emerald-200">
                          {t.inventory.equippedBadge}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleInventoryItem('camera');
                      setInventoryOpen(false);
                    }}
                    className={`w-full min-h-[38px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      state.equippedInventoryItem === 'camera'
                        ? 'bg-rose-500/22 hover:bg-rose-500/35 border border-rose-300/50 text-rose-100'
                        : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                    }`}
                  >
                    {state.equippedInventoryItem === 'camera'
                      ? t.inventory.unequipBtn
                      : t.inventory.equipBtn}
                  </button>
                </div>

                {SWORD_CATALOG.filter((tool) => state.ownedSwords.includes(tool.id)).map((tool) => {
                  const isEquipped = state.equippedSwordId === tool.id;
                  const localizedName = t.menus.swords[tool.id] ?? tool.name;
                  const takeLabel =
                    tool.id === 'baseball_bat'
                      ? 'Beyzbol Sopasını Al'
                      : tool.id === 'pipe_wrench'
                        ? 'Gaz Açarını Al'
                        : 'Eline Al';
                  return (
                    <div
                      key={tool.id}
                      className="w-[162px] shrink-0 snap-start flex flex-col justify-between gap-2 p-2.5 rounded-xl bg-[#091220] border border-white/15"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ToolKindIcon
                          kind={tool.kind}
                          className="w-5 h-5 shrink-0"
                          style={{ color: tool.swatchHex }}
                        />
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-medium text-slate-100 truncate">
                            {localizedName}
                          </span>
                          {tool.damage && (
                            <span
                              className={`block text-[10px] font-semibold ${
                                tool.id === 'pipe_wrench' ? 'text-red-300' : 'text-purple-300'
                              }`}
                            >
                              {tool.damage} Hasar
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onBuySword(isEquipped ? null : tool.id);
                          setInventoryOpen(false);
                        }}
                        className={`w-full min-h-[38px] rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-rose-500/22 hover:bg-rose-500/35 border border-rose-300/45 text-rose-100'
                            : tool.id === 'baseball_bat'
                              ? 'bg-purple-500 hover:bg-purple-400 text-white'
                              : tool.id === 'pipe_wrench'
                                ? 'bg-red-600 hover:bg-red-500 text-white'
                                : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                        }`}
                      >
                        {isEquipped ? 'Kaldır' : takeLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#091220] border border-amber-300/35">
                  <div className="w-14 h-14 shrink-0 rounded-xl bg-amber-950/60 border border-amber-300/40 flex items-center justify-center">
                    <Camera className="w-7 h-7 text-amber-300" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-50">
                        {t.inventory.cameraName}
                      </span>
                      {state.equippedInventoryItem === 'camera' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-400/20 border border-emerald-300/45 text-[10px] font-bold text-emerald-200">
                          {t.inventory.equippedBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                      {t.inventory.cameraDesc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onToggleInventoryItem('camera');
                    setInventoryOpen(false);
                  }}
                  className={`w-full min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    state.equippedInventoryItem === 'camera'
                      ? 'bg-rose-500/22 hover:bg-rose-500/35 border border-rose-300/50 text-rose-100'
                      : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                  }`}
                >
                  {state.equippedInventoryItem === 'camera'
                    ? t.inventory.unequipBtn
                    : t.inventory.equipBtn}
                </button>

                {/* Materials Summary */}
                <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-amber-100 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <WoodLogIcon className="w-3.5 h-3.5" />
                    <span>Tahta: {state.woodCount}</span>
                  </span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Elma: {state.appleCount}</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>Çadır Parçası: {state.tentFabricCount}</span>
                </div>

                {/* Owned Blacksmith Tools */}
                {SWORD_CATALOG.filter((tool) => state.ownedSwords.includes(tool.id)).length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <h3 className="text-[11px] font-semibold text-amber-200/90">Aletler</h3>
                    {SWORD_CATALOG.filter((tool) => state.ownedSwords.includes(tool.id)).map((tool) => {
                      const isEquipped = state.equippedSwordId === tool.id;
                      const localizedName = t.menus.swords[tool.id] ?? tool.name;
                      const takeLabel =
                        tool.id === 'baseball_bat'
                          ? 'Beyzbol Sopasını Al'
                          : tool.id === 'pipe_wrench'
                            ? 'Gaz Açarını Al'
                            : 'Eline Al';
                      return (
                        <div
                          key={tool.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#091220] border border-white/15"
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <ToolKindIcon
                              kind={tool.kind}
                              className="w-4 h-4 shrink-0"
                              style={{ color: tool.swatchHex }}
                            />
                            <span className="text-xs font-medium text-slate-100 truncate">
                              {localizedName}
                            </span>
                            {tool.damage && (
                              <span
                                className={`text-[10px] font-semibold shrink-0 ${
                                  tool.id === 'pipe_wrench' ? 'text-red-300' : 'text-purple-300'
                                }`}
                              >
                                ({tool.damage} Hasar)
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onBuySword(isEquipped ? null : tool.id);
                              setInventoryOpen(false);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                              isEquipped
                                ? 'bg-rose-500/22 hover:bg-rose-500/35 border border-rose-300/45 text-rose-100'
                                : tool.id === 'baseball_bat'
                                  ? 'bg-purple-500 hover:bg-purple-400 text-white'
                                  : tool.id === 'pipe_wrench'
                                    ? 'bg-red-600 hover:bg-red-500 text-white'
                                    : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                            }`}
                          >
                            {isEquipped ? 'Kaldır' : takeLabel}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CAPTURED PHOTO / VIDEO PREVIEW + SAVE TO PHONE GALLERY MODAL */}
      {capturedMedia && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#0d182b] border border-amber-300/50 p-4 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                {capturedMedia.kind === 'photo' ? (
                  <Camera className="w-4 h-4 text-amber-300" />
                ) : (
                  <Video className="w-4 h-4 text-rose-400" />
                )}
                <h3 className="font-display text-base font-bold text-amber-100">
                  {t.camera.captureReadyTitle}
                </h3>
                <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-slate-200">
                  {capturedMedia.kind === 'photo' ? t.camera.photoType : t.camera.videoType}
                </span>
              </div>
              <button
                type="button"
                onClick={clearCapturedMedia}
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                aria-label={t.hud.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl border border-white/15 bg-black flex items-center justify-center max-h-[55vh]">
              {capturedMedia.kind === 'photo' ? (
                <img
                  src={capturedMedia.url}
                  alt={t.camera.photoType}
                  className="max-h-[55vh] w-auto object-contain"
                />
              ) : (
                <video
                  src={capturedMedia.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[55vh] w-auto object-contain"
                />
              )}
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={clearCapturedMedia}
                className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t.camera.discard}
              </button>
              <button
                type="button"
                onClick={() => void handleSaveToPhoneGallery()}
                className={`flex items-center gap-2 min-h-[42px] px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  capturedMedia.saved
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-amber-300 hover:bg-amber-200 text-slate-950'
                }`}
              >
                {capturedMedia.saved ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <Download className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {capturedMedia.saved ? t.camera.savedGallery : t.camera.saveGallery}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHARACTER PROFILE MENU (Opened by clicking top-left avatar button next to minimap) */}
      <CharacterProfileMenu
        open={profileMenuOpen}
        language={settings.language}
        playerName={state.playerName}
        playerLevel={state.playerLevel}
        zone={state.zone}
        selectedAvatarId={settings.profileAvatarId}
        onSelectAvatar={(profileAvatarId) => onUpdateSettings({ profileAvatarId })}
        onOpenSettings={() => {
          setProfileMenuOpen(false);
          setSettingsOpen(true);
        }}
        onClose={() => setProfileMenuOpen(false)}
      />

      {/* FULLSCREEN 7-ISLAND WORLD MAP MODAL (Opened by clicking top-left minimap) */}
      <WorldMapModal
        open={worldMapOpen}
        language={settings.language}
        phase={state.phase}
        zone={state.zone}
        playerX={state.playerX}
        playerZ={state.playerZ}
        playerYaw={state.playerYaw}
        npcMarkers={state.npcMarkers}
        onClose={() => setWorldMapOpen(false)}
      />

      {/* SETTINGS MODAL (GTA V Style Pause/Settings Accessible from Main Menu and In-Game) */}
      <SettingsModal
        open={settingsOpen}
        phase={state.phase}
        zone={state.zone}
        timeOfDay={state.timeOfDay}
        isRaining={state.isRaining}
        moonMode={state.moonMode}
        minimapUnlocked={state.minimapUnlocked}
        cheatNoThirst={state.cheatNoThirst}
        cheatNoHunger={state.cheatNoHunger}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={onUpdateSettings}
        onResetDefaults={onResetSettings}
        onUndoPosition={onUndoPosition}
        onSaveGame={onSaveGame}
        onLoadGame={onLoadGame}
        hasSavedGame={hasSavedGame}
        onTeleportMushroom={() => onJumpChapter('open_world')}
        onTeleportMeadow={() => onJumpChapter('sailor_meadow')}
        onCheatRain={onCheatRain}
        onCheatTimeOfDay={onCheatTimeOfDay}
        onCheatMoonMode={onCheatMoonMode}
        onCheatAddResource={onCheatAddResource}
        onCheatNoThirst={onCheatNoThirst}
        onCheatNoHunger={onCheatNoHunger}
        onCheatGrantTool={onCheatGrantTool}
        onRestartGame={onStartGame}
        onReturnToTitle={onReturnToTitle}
      />
    </div>
  );
};

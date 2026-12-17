import React, { useEffect, useState } from 'react';
import { Check, Settings, User, X } from 'lucide-react';
import { getLocale, isRtlLanguage, type GameLanguage } from '../game/i18n';
import type { ProfileAvatarId, WorldZone } from '../game/types';

export const PROFILE_MENU_BUTTON_IMAGE_SRC =
  '/assets/aistudio/file_00000000106081f4bf89620a25585361_81d7e8e1.webp';

const PORTRAIT_IMAGE_URLS: Record<ProfileAvatarId, string> = {
  valatine: '/assets/aistudio/file_000000002cc881f49a1a31fad0ee0cd5_6e366bc2.webp',
  kael: '/assets/aistudio/file_000000009f4481f4b9b5001a64a8aacc_07dee40d.webp',
  miya: '/assets/aistudio/file_000000004c7881f4896cd9925a174844_b3cf6a34.webp',
  mike: '/assets/aistudio/file_0000000013688210abfbe67b0a4b4033_21c51977.webp',
};

interface FaceCropSpec {
  sxRatio: number;
  syRatio: number;
  sizeWidthRatio: number;
}

const PORTRAIT_FACE_CROPS: Record<ProfileAvatarId, FaceCropSpec> = {
  // Mery (1536x1024 sheet, front-facing figure on the left)
  valatine: { sxRatio: 0.082, syRatio: 0.025, sizeWidthRatio: 0.186 },
  // Huri (1254x1254 sheet, close-up bust in top-left)
  kael: { sxRatio: 0.02, syRatio: 0.035, sizeWidthRatio: 0.42 },
  // Miya (1254x1254 sheet, close-up bust in top-left)
  miya: { sxRatio: 0.02, syRatio: 0.04, sizeWidthRatio: 0.43 },
  // Captain Mike (1254x1254 sheet, large portrait in top-left)
  mike: { sxRatio: 0.015, syRatio: 0.005, sizeWidthRatio: 0.46 },
};

const croppedFaceCache = new Map<ProfileAvatarId, string>();

function useCroppedPortrait(id: ProfileAvatarId): {
  src: string | null;
  failed: boolean;
} {
  const [src, setSrc] = useState<string | null>(() => croppedFaceCache.get(id) ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cached = croppedFaceCache.get(id);
    if (cached) {
      setSrc(cached);
      setFailed(false);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      try {
        const spec = PORTRAIT_FACE_CROPS[id];
        const cropSize = Math.max(64, Math.round(img.naturalWidth * spec.sizeWidthRatio));
        const sx = Math.max(0, Math.min(img.naturalWidth - cropSize, Math.round(img.naturalWidth * spec.sxRatio)));
        const sy = Math.max(0, Math.min(img.naturalHeight - cropSize, Math.round(img.naturalHeight * spec.syRatio)));

        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setSrc(PORTRAIT_IMAGE_URLS[id]);
          return;
        }
        ctx.fillStyle = '#0d1424';
        ctx.fillRect(0, 0, 256, 256);
        ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, 256, 256);
        const dataUrl = canvas.toDataURL('image/png');
        croppedFaceCache.set(id, dataUrl);
        setSrc(dataUrl);
        setFailed(false);
      } catch {
        setSrc(PORTRAIT_IMAGE_URLS[id]);
      }
    };
    img.onerror = () => {
      if (!cancelled) setFailed(true);
    };
    img.src = PORTRAIT_IMAGE_URLS[id];

    return () => {
      cancelled = true;
    };
  }, [id]);

  return { src, failed };
}

interface CharacterProfileMenuProps {
  open: boolean;
  language: GameLanguage;
  playerName: string;
  playerLevel: number;
  zone: WorldZone;
  selectedAvatarId: ProfileAvatarId;
  onSelectAvatar: (avatarId: ProfileAvatarId) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

interface PortraitOption {
  id: ProfileAvatarId;
  accentClass: string;
  fallbackBg: string;
}

const PORTRAIT_OPTIONS: PortraitOption[] = [
  {
    id: 'valatine',
    accentClass: 'border-amber-300/75',
    fallbackBg: 'from-amber-900/70 to-slate-900',
  },
  {
    id: 'kael',
    accentClass: 'border-sky-300/75',
    fallbackBg: 'from-slate-800 to-indigo-950',
  },
  {
    id: 'miya',
    accentClass: 'border-cyan-300/75',
    fallbackBg: 'from-cyan-900/70 to-slate-900',
  },
  {
    id: 'mike',
    accentClass: 'border-yellow-300/75',
    fallbackBg: 'from-amber-800/70 to-slate-900',
  },
];

const PortraitThumbnail: React.FC<{
  id: ProfileAvatarId;
  alt: string;
  className?: string;
  iconClassName?: string;
}> = ({ id, alt, className = 'w-full h-full object-cover', iconClassName = 'w-6 h-6' }) => {
  const { src, failed } = useCroppedPortrait(id);
  if (failed || !src) {
    return (
      <div className="w-full h-full flex items-center justify-center text-amber-200/80">
        <User className={iconClassName} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      draggable={false}
    />
  );
};

export const CharacterProfileMenu: React.FC<CharacterProfileMenuProps> = ({
  open,
  language,
  playerName,
  playerLevel,
  zone,
  selectedAvatarId,
  onSelectAvatar,
  onOpenSettings,
  onClose,
}) => {
  if (!open) return null;

  const t = getLocale(language);
  const rtl = isRtlLanguage(language);

  const labelForAvatar = (id: ProfileAvatarId): string => {
    switch (id) {
      case 'kael':
        return t.profileMenu.charKael;
      case 'miya':
        return t.profileMenu.charMiya;
      case 'mike':
        return t.profileMenu.charMike;
      default:
        return t.profileMenu.charValatine;
    }
  };

  const activePortrait =
    PORTRAIT_OPTIONS.find((item) => item.id === selectedAvatarId) ?? PORTRAIT_OPTIONS[0];
  const displayName = playerName.trim() || 'Meryem';

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="pointer-events-auto fixed inset-0 z-45 flex items-center justify-center bg-black/55 p-3 sm:p-5"
      onClick={onClose}
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.profileMenu.buttonLabel}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-amber-300/35 bg-[#0b101b]/95 p-4 sm:p-5 text-slate-100 shadow-2xl"
      >
        {/* Top Profile Header: Active Cropped Face + Player Name + Level + Close */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-2xl overflow-hidden border-2 ${activePortrait.accentClass} bg-gradient-to-br ${activePortrait.fallbackBg} shadow-lg`}
            >
              <PortraitThumbnail
                id={activePortrait.id}
                alt={displayName}
                iconClassName="w-7 h-7"
              />
            </div>

            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-amber-100 leading-tight truncate">
                {displayName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-semibold text-amber-300 tabular-nums">
                <span>{t.profileMenu.levelLabel(playerLevel)}</span>
                <span aria-hidden="true" className="text-slate-500 font-normal">
                  ·
                </span>
                <span className="font-normal text-slate-300 truncate">{t.zones[zone]}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                {labelForAvatar(selectedAvatarId)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label={t.hud.close}
            title={t.hud.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Character Face / Portrait Selector */}
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-200 mb-2.5">
            {t.profileMenu.selectPortrait}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {PORTRAIT_OPTIONS.map((option) => {
              const isSelected = option.id === selectedAvatarId;
              const label = labelForAvatar(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectAvatar(option.id)}
                  className={`group flex items-center gap-2.5 p-2 min-h-[56px] rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-300/16 border-amber-300/75 text-amber-100'
                      : 'bg-white/5 hover:bg-white/10 border-white/12 text-slate-200'
                  }`}
                >
                  <div
                    className={`relative w-11 h-11 shrink-0 rounded-xl overflow-hidden border bg-gradient-to-br ${option.fallbackBg} ${
                      isSelected ? 'border-amber-200' : 'border-white/20'
                    }`}
                  >
                    <PortraitThumbnail
                      id={option.id}
                      alt={label}
                      iconClassName="w-5 h-5"
                    />
                    {isSelected && (
                      <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-amber-300 text-slate-950 flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold leading-snug truncate">{label}</div>
                    {isSelected && (
                      <div className="text-[10px] text-amber-300/95 font-medium truncate">
                        {t.profileMenu.activePortrait}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Settings Action Inside Character Menu */}
        <div className="mt-4 pt-3.5 border-t border-white/10">
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-300 hover:bg-amber-200 active:bg-amber-400 text-slate-950 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{t.profileMenu.openSettings}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

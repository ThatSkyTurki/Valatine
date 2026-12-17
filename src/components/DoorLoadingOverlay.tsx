import React from 'react';

export const DOOR_LOADING_IMAGE_SRC =
  '/assets/aistudio/file_0000000020708210ad9e74da146b9dbf_f11e827d.webp';

export const VOYAGE_LOADING_IMAGE_SRC =
  '/assets/aistudio/file_00000000dce88210a029780ca0ad6593_3525f240.webp';

export const AIRSHIP_LOADING_IMAGE_SRC =
  '/assets/aistudio/Sehrli_S_ma_S_yah_ti_7b9036d8.png';

interface DoorLoadingOverlayProps {
  visible: boolean;
  imageSrc?: string;
}

export const DoorLoadingOverlay: React.FC<DoorLoadingOverlayProps> = ({
  visible,
  imageSrc = DOOR_LOADING_IMAGE_SRC,
}) => {
  if (!visible) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0b101b] px-4 py-3 sm:px-8 sm:py-5 select-none"
      style={{
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Loading Illustration */}
      <div className="relative flex-1 min-h-0 w-full max-w-4xl flex items-center justify-center">
        <img
          src={imageSrc}
          alt="Valatine"
          draggable={false}
          className="max-h-full max-w-full w-auto h-auto object-contain rounded-2xl border border-amber-200/30 shadow-[0_18px_56px_rgba(0,0,0,0.82)]"
        />
      </div>

      {/* Flying Bee Track Underneath the Picture */}
      <div className="relative shrink-0 mt-3 sm:mt-4 w-full max-w-2xl h-12 sm:h-14 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-4 top-1/2 -translate-y-1/2 border-t-2 border-dashed border-amber-200/30"
        />
        <div className="bee-flight-track absolute top-1/2 left-0">
          <div className="bee-flight-bob">
            <svg
              viewBox="0 0 64 52"
              className="w-11 h-9 sm:w-12 sm:h-10 drop-shadow-[0_4px_10px_rgba(251,191,36,0.45)]"
              aria-hidden="true"
            >
              {/* Soft motion trail behind the bee */}
              <path
                d="M2 28 Q8 24 14 28"
                fill="none"
                stroke="#fde68a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="3 3"
                opacity="0.7"
              />

              {/* Back wing */}
              <ellipse
                cx="30"
                cy="15"
                rx="8"
                ry="11"
                transform="rotate(-18 30 15)"
                fill="#fef3c7"
                fillOpacity="0.72"
                stroke="#fde68a"
                strokeWidth="1.2"
                className="bee-wing-back"
              />

              {/* Stinger */}
              <polygon points="15,28 21,25 21,31" fill="#291c14" />

              {/* Body */}
              <ellipse cx="32" cy="28" rx="13" ry="10" fill="#fbbf24" stroke="#291c14" strokeWidth="1.6" />

              {/* Honey-bee stripes */}
              <path
                d="M25 19.5 C23.5 25 23.5 31 25 36.5"
                fill="none"
                stroke="#291c14"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M32 18.2 C30.8 25 30.8 31 32 37.8"
                fill="none"
                stroke="#291c14"
                strokeWidth="3.2"
                strokeLinecap="round"
              />

              {/* Head */}
              <circle cx="44" cy="27" r="7.5" fill="#fde047" stroke="#291c14" strokeWidth="1.6" />

              {/* Antennae */}
              <path
                d="M44 20 Q46 13 49 12"
                fill="none"
                stroke="#291c14"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="49.5" cy="12" r="1.6" fill="#291c14" />
              <path
                d="M47 21 Q51 15 54 15"
                fill="none"
                stroke="#291c14"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="54.5" cy="15" r="1.6" fill="#291c14" />

              {/* Cute eye, rosy cheek, and smile */}
              <circle cx="46.5" cy="25.8" r="1.5" fill="#1e140e" />
              <circle cx="47" cy="25.3" r="0.5" fill="#ffffff" />
              <ellipse cx="44.2" cy="28.6" rx="1.7" ry="1" fill="#fb7185" opacity="0.75" />
              <path
                d="M45.5 29.8 Q47.5 31.3 49.2 29.6"
                fill="none"
                stroke="#291c14"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Front wing */}
              <ellipse
                cx="35"
                cy="14"
                rx="9"
                ry="12"
                transform="rotate(14 35 14)"
                fill="#ffffff"
                fillOpacity="0.86"
                stroke="#fde68a"
                strokeWidth="1.3"
                className="bee-wing-front"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

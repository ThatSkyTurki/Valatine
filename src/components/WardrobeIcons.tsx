import React from 'react';

export type WardrobeIconCategory = 'outfits' | 'special' | 'hats' | 'bags' | 'raincoats' | 'socks' | 'shoes';

interface CategoryIconProps {
  category: WardrobeIconCategory;
  className?: string;
}

export const WardrobeCategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  className = 'w-4 h-4',
}) => {
  switch (category) {
    case 'outfits':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.5 4.2 6.2 7.5l2.1 1.4 1.1-1.3-.9 3.6L5.5 19.5h13l-3-8.3-.9-3.6 1.1 1.3 2.1-1.4-2.3-3.3c-.9 1.1-2.1 1.6-3.5 1.6s-2.6-.5-3.5-1.6Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8.6 11.4h6.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'special':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="m12 3.2 2.4 5.1 5.6.8-4.1 3.9 1 5.6L12 15.9l-4.9 2.7 1-5.6L4 9.1l5.6-.8L12 3.2Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'hats':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6.5 14c0-3.9 2.4-6.8 5.5-6.8s5.5 2.9 5.5 6.8"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <ellipse
            cx="12"
            cy="15.2"
            rx="9"
            ry="2.6"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M9.6 12.2h4.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'bags':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.5 9.2V7.8a3.5 3.5 0 0 1 7 0v1.4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect
            x="5.2"
            y="9.2"
            width="13.6"
            height="10.2"
            rx="2.6"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M9.5 13.6h5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'raincoats':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M8.8 6.4a3.2 3.2 0 0 1 6.4 0l3.4 4.2-1.9 1.6-1.3-1.4V19.6H8.6v-8.8L7.3 12.2 5.4 10.6l3.4-4.2Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M12 8.8v10.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'socks':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M9 4.2h5.2v9.4l2.7 1.8a2.3 2.3 0 0 1-1.3 4.2H11a2.6 2.6 0 0 1-2-2.5V4.2Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M9.2 7.2h4.8" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'shoes':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6.2 8.2v6.6h11.6a2.4 2.4 0 0 1 2.2 2.4v.8H5.4a1.2 1.2 0 0 1-1.2-1.2v-7.4c0-.7.6-1.2 1.2-1.2h.8Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M5.6 15.8h14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
};

interface WardrobeItemIconProps {
  category: WardrobeIconCategory;
  itemId: string;
  primaryColor: string;
  accentColor: string;
}

const NoneBadgeIcon: React.FC = () => (
  <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6" aria-hidden="true">
    <circle cx="14" cy="14" r="8.5" stroke="#94a3b8" strokeWidth="1.8" strokeDasharray="3 2.2" />
    <path d="M8.5 19.5 19.5 8.5" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const WardrobeItemIcon: React.FC<WardrobeItemIconProps> = ({
  category,
  itemId,
  primaryColor,
  accentColor,
}) => {
  if (itemId === 'none') {
    return (
      <div className="w-8 h-8 rounded-lg bg-white/6 border border-white/15 flex items-center justify-center shrink-0">
        <NoneBadgeIcon />
      </div>
    );
  }

  return (
    <div className="w-8 h-8 rounded-lg bg-[#162033] border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
      {(category === 'outfits' || category === 'special') && (
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6" aria-hidden="true">
          {itemId === 'special_thatskyturki' ? (
            <>
              {/* Horned "vala" cap silhouette */}
              <path d="M10.5 7.2 7 4.2l1.8 4.4" fill="#18181b" stroke="#c084fc" strokeWidth="0.9" strokeLinejoin="round" />
              <path d="M21.5 7.2 25 4.2l-1.8 4.4" fill="#18181b" stroke="#c084fc" strokeWidth="0.9" strokeLinejoin="round" />
              {/* Open striped black/purple jacket over bare midriff */}
              <path
                d="M10.2 8.2 7 11.6l2.2 1.8 1.2-1.2v6.6h3.2V9.8h4.8v9h3.2v-6.6l1.2 1.2L25 11.6l-3.2-3.4H10.2Z"
                fill="#18181b"
                stroke="#a855f7"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              {/* Baggy black pants with purple outer stripes */}
              <path
                d="M10.2 19h11.6l1.4 8.6h-4.6l-2.6-4.5-2.6 4.5H8.8L10.2 19Z"
                fill="#111116"
                stroke="#9333ea"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M10.5 19.6 9.3 27M21.5 19.6l1.2 7.4" stroke="#c084fc" strokeWidth="1.2" strokeLinecap="round" />
            </>
          ) : itemId === 'special_crimson_mechanic' ? (
            <>
              {/* Red cap with white emblem circle + M */}
              <path d="M11 7.4a5 4 0 0 1 10 0H11Z" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
              <circle cx="16" cy="5.6" r="1.8" fill="#ffffff" />
              {/* Black cropped tactical jacket over crimson red shirt */}
              <path
                d="M10 8.5 7 11.8l2.2 1.8 1.2-1.1v6.2h2.7V9.8h5.8v8.9h2.7v-6.2l1.2 1.1L25 11.8l-3-3.3H10Z"
                fill="#14141a"
                stroke="#dc2626"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <rect x="13.2" y="10" width="5.6" height="8.5" rx="1" fill="#dc2626" />
              {/* Black cargo pants with red thigh inserts & hanging straps */}
              <path
                d="M10.2 19h11.6l1.3 8.8h-4.5l-2.6-4.4-2.6 4.4H8.9L10.2 19Z"
                fill="#131318"
                stroke="#52525b"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <path d="M10.6 20.5 10 25M21.4 20.5l.6 4.5" stroke="#dc2626" strokeWidth="1.4" strokeLinecap="round" />
            </>
          ) : itemId === 'classic' ? (
            <>
              {/* Hoodie + Jeans */}
              <path
                d="M11 6.5c1.2 1.2 2.8 1.5 5 1.5s3.8-.3 5-1.5l3.5 3.6-2 2.2-1.5-1.5v5.8H11v-5.8L9.5 12.3l-2-2.2 3.5-3.6Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M12.5 5.2a3.5 3.5 0 0 1 7 0" stroke="#0f172a" strokeWidth="1.2" fill={primaryColor} />
              <path
                d="M11 16.8h10l1 9.5h-4.1l-.9-5.5-.9 5.5H10l1-9.5Z"
                fill={accentColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
            </>
          ) : itemId === 'princess' ? (
            <>
              {/* Frilly Princess Gown */}
              <path
                d="M12 6.2 9.2 9l2.1 1.8.8-1v4.4h7.8V9.8l.8 1L22.8 9 20 6.2c-1 1.2-2.4 1.8-4 1.8s-3-.6-4-1.8Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path
                d="M12.1 14.2 6.8 25c2.2 1.2 4.5-.6 6.2.8 1.8-1.1 4.2-1.1 6 0 1.7-1.4 4 .4 6.2-.8l-5.3-10.8h-7.8Z"
                fill={accentColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="14.5" r="1.4" fill={primaryColor} stroke="#0f172a" strokeWidth="0.8" />
            </>
          ) : itemId === 'hoodie_skirt' ? (
            <>
              {/* Starry Hoodie + Pleated Skirt */}
              <path
                d="M10.8 6.4 7.5 10l2.1 2 1.3-1.4v5.2h10.2v-5.2L22.4 12l2.1-2-3.3-3.6c-1.3 1.2-3 1.6-5.2 1.6s-3.9-.4-5.2-1.6Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path
                d="m16 10 .5 1.1 1.2.2-.9.8.2 1.2-1-.6-1 .6.2-1.2-.9-.8 1.2-.2.5-1.1Z"
                fill="#fef08a"
              />
              <path
                d="M10.9 16h10.2l2.6 8.8H8.3L10.9 16Z"
                fill={accentColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M13.5 16.6 12.2 24.4M16 16.6v7.8M18.5 16.6l1.3 7.8" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="0.9" />
            </>
          ) : itemId === 'academy' || itemId === 'sweater_plaid' ? (
            <>
              {/* Academy Shirt / Knit Sweater + Plaid Skirt */}
              <path
                d="M11 6.4 7.4 10l2.2 2 1.4-1.4v5.4h10v-5.4L22.4 12l2.2-2L21 6.4c-1.1 1.2-2.8 1.7-5 1.7s-3.9-.5-5-1.7Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M16 8.3v4.4" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
              <path
                d="M11 16h10l2.8 8.8H8.2L11 16Z"
                fill={accentColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M9.6 20.5h12.8M13.2 16.5l-1 8M18.8 16.5l1 8" stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="0.9" />
            </>
          ) : itemId === 'gothic' ? (
            <>
              {/* Gothic Corset Dress */}
              <path
                d="M12.2 6.2 9.4 9.2l2 1.6.9-.8v5h7.4v-5l.9.8 2-1.6-2.8-3c-.9 1.2-2.2 1.8-3.8 1.8s-2.9-.6-3.8-1.8Z"
                fill={primaryColor}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <path d="M14.2 10.6 17.8 13M17.8 10.6 14.2 13" stroke={accentColor} strokeWidth="1.1" />
              <path
                d="M12.3 15 7.4 25h17.2l-4.9-10h-7.4Z"
                fill={primaryColor}
                stroke={accentColor}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path d="M8.8 22.8c2.4 1 4.8-1 7.2 0 2.4-1 4.8 1 7.2 0" stroke={accentColor} strokeWidth="1.2" />
            </>
          ) : (
            <>
              {/* Beach Tie-Front Two-Piece */}
              <path
                d="M11.6 6.4 9.5 12h13l-2.1-5.6c-1.1 1-2.5 1.5-4.4 1.5s-3.3-.5-4.4-1.5Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M14.4 12.2 16 14l1.6-1.8" stroke={accentColor} strokeWidth="1.3" strokeLinecap="round" />
              <path
                d="M10.4 15.6h11.2l2.4 9.2H8l2.4-9.2Z"
                fill={accentColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
            </>
          )}
        </svg>
      )}

      {category === 'hats' && (
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6" aria-hidden="true">
          {itemId === 'star_witch_hat' ? (
            <>
              <path
                d="M16 4.5 9.2 19.5h13.6L16 4.5Z"
                fill={primaryColor}
                stroke="#94a3b8"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <ellipse cx="16" cy="20.4" rx="11.5" ry="3.2" fill={primaryColor} stroke="#94a3b8" strokeWidth="1.1" />
              <path d="M10.5 17.5h11" stroke={accentColor} strokeWidth="2.2" />
              <circle cx="16" cy="14" r="1.4" fill="#fde047" />
            </>
          ) : itemId === 'kitty_beanie' || itemId === 'bear_plush_hat' ? (
            <>
              {itemId === 'kitty_beanie' ? (
                <>
                  <path d="M8.5 13 7.2 6.8 12.4 10" fill={primaryColor} stroke="#0f172a" strokeWidth="1.1" strokeLinejoin="round" />
                  <path d="M23.5 13 24.8 6.8 19.6 10" fill={primaryColor} stroke="#0f172a" strokeWidth="1.1" strokeLinejoin="round" />
                </>
              ) : (
                <>
                  <circle cx="9.2" cy="9.4" r="3" fill={primaryColor} stroke="#0f172a" strokeWidth="1.1" />
                  <circle cx="22.8" cy="9.4" r="3" fill={primaryColor} stroke="#0f172a" strokeWidth="1.1" />
                  <circle cx="9.2" cy="9.4" r="1.5" fill={accentColor} />
                  <circle cx="22.8" cy="9.4" r="1.5" fill={accentColor} />
                </>
              )}
              <path
                d="M7.5 21.5c0-6.2 3.5-10.5 8.5-10.5s8.5 4.3 8.5 10.5H7.5Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
              />
              <rect x="7" y="19.5" width="18" height="3.6" rx="1.6" fill={accentColor} stroke="#0f172a" strokeWidth="1" />
            </>
          ) : itemId === 'cream_plaid_beret' ? (
            <>
              <path d="M15.8 7.5v2" stroke={accentColor} strokeWidth="1.6" strokeLinecap="round" />
              <ellipse
                cx="16.2"
                cy="15.4"
                rx="10.2"
                ry="5.8"
                transform="rotate(-10 16.2 15.4)"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
              />
              <path d="M9.5 15.8c3.6-2.2 8.8-2.4 13.4-.8M13 10.2l2.5 9.8M18.6 9.8l2 9.4" stroke={accentColor} strokeOpacity="0.65" strokeWidth="1" />
              <path d="M8.8 19.8c4.4 1.6 9.8 1.6 14.4 0" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
            </>
          ) : (
            <>
              {/* Sunhat / Straw Hat */}
              <path
                d="M9.5 17.5c0-5 2.7-8.2 6.5-8.2s6.5 3.2 6.5 8.2"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
              />
              <ellipse cx="16" cy="19.5" rx="11.6" ry="3.3" fill={primaryColor} stroke="#0f172a" strokeWidth="1.1" />
              <path d="M9.6 16.8h12.8" stroke={accentColor} strokeWidth="2.2" />
              <circle cx="20.6" cy="16.6" r="2.1" fill={accentColor} stroke="#0f172a" strokeWidth="0.8" />
            </>
          )}
        </svg>
      )}

      {category === 'bags' && (
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6" aria-hidden="true">
          <path d="M11.5 12v-2a4.5 4.5 0 0 1 9 0v2" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
          <rect
            x="6.5"
            y="11.8"
            width="19"
            height="13.8"
            rx="4"
            fill={primaryColor}
            stroke={itemId === 'gothic_cross_bag' ? '#94a3b8' : '#0f172a'}
            strokeWidth="1.2"
          />
          {itemId === 'pink_bunny_bag' ? (
            <>
              <ellipse cx="13" cy="9.5" rx="1.6" ry="3.2" fill={primaryColor} stroke="#0f172a" strokeWidth="0.9" />
              <ellipse cx="19" cy="9.5" rx="1.6" ry="3.2" fill={primaryColor} stroke="#0f172a" strokeWidth="0.9" />
              <circle cx="13.5" cy="18" r="1.1" fill="#0f172a" />
              <circle cx="18.5" cy="18" r="1.1" fill="#0f172a" />
              <circle cx="16" cy="19.8" r="1" fill={accentColor} />
            </>
          ) : itemId === 'lavender_star_bag' ? (
            <path
              d="m16 14.5 1.1 2.4 2.6.4-1.9 1.8.5 2.6-2.3-1.2-2.3 1.2.5-2.6-1.9-1.8 2.6-.4 1.1-2.4Z"
              fill={accentColor}
              stroke="#0f172a"
              strokeWidth="0.8"
            />
          ) : itemId === 'gothic_cross_bag' ? (
            <path d="M16 14.6v7.4M13.2 17.6h5.6" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
          ) : (
            <>
              <path d="M7.2 16.5c4.5 2.4 13.1 2.4 17.6 0" stroke={accentColor} strokeWidth="1.6" />
              <circle cx="16" cy="18.2" r="2.2" fill={accentColor} />
            </>
          )}
        </svg>
      )}

      {category === 'raincoats' && (
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6" aria-hidden="true">
          {itemId === 'bunny_pink' && (
            <>
              <ellipse cx="13" cy="6.2" rx="1.6" ry="3.4" fill={primaryColor} stroke="#0f172a" strokeWidth="1" />
              <ellipse cx="19" cy="6.2" rx="1.6" ry="3.4" fill={primaryColor} stroke="#0f172a" strokeWidth="1" />
            </>
          )}
          {(itemId === 'gothic_bear' || itemId === 'frog_mint' || itemId === 'bee_yellow') && (
            <>
              <circle cx="12" cy="7.4" r="2.2" fill={accentColor} stroke="#0f172a" strokeWidth="0.9" />
              <circle cx="20" cy="7.4" r="2.2" fill={accentColor} stroke="#0f172a" strokeWidth="0.9" />
            </>
          )}
          <path
            d="M11.6 9.5a4.4 4.4 0 0 1 8.8 0l5.1 5.6-2.6 2.1-1.9-2v10.6H11V15.2l-1.9 2-2.6-2.1 5.1-5.6Z"
            fill={primaryColor}
            stroke={itemId === 'gothic_bear' ? '#94a3b8' : '#0f172a'}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M16 11.8v14" stroke={accentColor} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="16" cy="16" r="1" fill={accentColor} />
          <circle cx="16" cy="20" r="1" fill={accentColor} />
        </svg>
      )}

      {category === 'socks' && (
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6" aria-hidden="true">
          {/* Left Knee Sock */}
          <path
            d="M7.8 5.2h5.2v12.2l2.3 1.6a2.3 2.3 0 0 1-1.3 4.2H9.6a2.2 2.2 0 0 1-1.8-2.2V5.2Z"
            fill={primaryColor}
            stroke="#0f172a"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Right Knee Sock */}
          <path
            d="M16.8 5.2H22v12.2l2.3 1.6a2.3 2.3 0 0 1-1.3 4.2h-4.4a2.2 2.2 0 0 1-1.8-2.2V5.2Z"
            fill={primaryColor}
            stroke="#0f172a"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path d="M8.1 8.2h4.6M17.1 8.2h4.6" stroke={accentColor} strokeWidth="2" />
          <path d="M8.1 11h4.6M17.1 11h4.6" stroke={accentColor} strokeWidth="1.3" />
        </svg>
      )}

      {category === 'shoes' && (
        <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6" aria-hidden="true">
          {itemId === 'white_star_boots' || itemId === 'black_gothic_boots' ? (
            <>
              <path
                d="M9.5 6.8h6.2v9.4l6.2 1.8a3.2 3.2 0 0 1 2.4 3.1v2.1H8.2a1.4 1.4 0 0 1-1.4-1.4V8.2c0-.8.6-1.4 1.4-1.4h1.3Z"
                fill={primaryColor}
                stroke={itemId === 'black_gothic_boots' ? '#94a3b8' : '#0f172a'}
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <rect x="6.8" y="21.4" width="17.6" height="3.2" rx="1.2" fill={accentColor} stroke="#0f172a" strokeWidth="1" />
            </>
          ) : (
            <>
              <path
                d="M8.5 12.2h4.2l1.8 3.2 7.2 1.6a3 3 0 0 1 2.4 2.9v2.2H7.2a1.4 1.4 0 0 1-1.4-1.4v-7.1c0-.8.6-1.4 1.4-1.4h1.3Z"
                fill={primaryColor}
                stroke="#0f172a"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path d="M8.2 15.8h6.2" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
              <rect x="5.8" y="20.6" width="18.4" height="3.8" rx="1.4" fill={accentColor} stroke="#0f172a" strokeWidth="1" />
            </>
          )}
        </svg>
      )}
    </div>
  );
};

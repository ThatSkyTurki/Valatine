import type { GameLanguage } from './i18n';

export type { GameLanguage };

export type GamePhase =
  | 'title'
  | 'intro'
  | 'island_wake'
  | 'island'
  | 'door_discovery'
  | 'portal_transition'
  | 'hilltop_arrival'
  | 'open_world'
  | 'ship_voyage'
  | 'meadow_arrival'
  | 'sailor_meadow'
  | 'airship_repair_cutscene'
  | 'airship_loading'
  | 'forest_arrival'
  | 'whispering_forest'
  | 'ending';

export type WorldZone =
  | 'Gökyüzü Teknesi'
  | 'Ufak Ada'
  | 'Yüksek Tepe'
  | 'Yaşam Kasabası'
  | 'Yaşam Sahili'
  | 'Denizciler Çayırı'
  | 'Fısıldayan Orman';

export type SurfaceType = 'sand' | 'wood' | 'stone' | 'grass';

export type DrinkType = 'kahve' | 'limonata' | 'cay';

export type RestaurantDishId =
  | 'stew'
  | 'bread'
  | 'meat_pie'
  | 'soup'
  | 'frothy_ale'
  | 'steak'
  | 'salad'
  | 'berry_cake'
  | 'roast_chicken'
  | 'pancakes';

export const SHOP_STANDARD_PRICE = 15;
export const TENT_WOOD_COST = 30;
export const TENT_FABRIC_COST = 1;
export const TENT_SHELL_COST = 2;
export const QUEST_REWARD_SHELLS = 10;
export const WOOD_PER_TREE = 10;

export interface PlacedTentData {
  zone: 'island' | 'open_world' | 'sailor_meadow' | 'whispering_forest';
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface RestaurantDishCatalogItem {
  id: RestaurantDishId;
  iconCol: number;
  iconRow: number;
  priceShells: number;
}

export const RESTAURANT_DISHES: readonly RestaurantDishCatalogItem[] = [
  { id: 'stew', iconCol: 0, iconRow: 0, priceShells: SHOP_STANDARD_PRICE },
  { id: 'bread', iconCol: 1, iconRow: 0, priceShells: SHOP_STANDARD_PRICE },
  { id: 'meat_pie', iconCol: 2, iconRow: 0, priceShells: SHOP_STANDARD_PRICE },
  { id: 'soup', iconCol: 3, iconRow: 0, priceShells: SHOP_STANDARD_PRICE },
  { id: 'frothy_ale', iconCol: 4, iconRow: 0, priceShells: SHOP_STANDARD_PRICE },
  { id: 'steak', iconCol: 0, iconRow: 1, priceShells: SHOP_STANDARD_PRICE },
  { id: 'salad', iconCol: 1, iconRow: 1, priceShells: SHOP_STANDARD_PRICE },
  { id: 'berry_cake', iconCol: 2, iconRow: 1, priceShells: SHOP_STANDARD_PRICE },
  { id: 'roast_chicken', iconCol: 3, iconRow: 1, priceShells: SHOP_STANDARD_PRICE },
  { id: 'pancakes', iconCol: 4, iconRow: 1, priceShells: SHOP_STANDARD_PRICE },
];

export type OutfitSilhouette =
  | 'classic'
  | 'princess'
  | 'hoodie_skirt'
  | 'academy'
  | 'gothic'
  | 'beach'
  | 'sweater_plaid'
  | 'special'
  | 'special_mechanic';

export type WardrobeColorSlot = 'outfit' | 'hat' | 'bag' | 'raincoat' | 'socks' | 'shoes';

export type ProfileAvatarId = 'valatine' | 'kael' | 'miya' | 'mike';

export type WardrobeColors = Partial<Record<WardrobeColorSlot, string>>;

export const WARDROBE_COLOR_SWATCHES: readonly { hex: string; label: string }[] = [
  { hex: '#ffffff', label: 'Kar Beyazı' },
  { hex: '#fdf2f8', label: 'İnci Pembe' },
  { hex: '#f472b6', label: 'Şeker Pembe' },
  { hex: '#e11d48', label: 'Kiraz Kırmızı' },
  { hex: '#fb7185', label: 'Mercan' },
  { hex: '#fdba74', label: 'Şeftali' },
  { hex: '#fde047', label: 'Bal Sarısı' },
  { hex: '#86efac', label: 'Nane Yeşili' },
  { hex: '#2dd4bf', label: 'Turkuaz' },
  { hex: '#93c5fd', label: 'Gökyüzü Mavi' },
  { hex: '#6366f1', label: 'Çivit Mavi' },
  { hex: '#c084fc', label: 'Lavanta' },
  { hex: '#7e22ce', label: 'Mor Kadife' },
  { hex: '#e7d5be', label: 'Krem Bej' },
  { hex: '#9a6b49', label: 'Karamel' },
  { hex: '#5c3a28', label: 'Çikolata' },
  { hex: '#475569', label: 'Antrasit' },
  { hex: '#1e1b24', label: 'Gece Siyahı' },
];

export interface OutfitOption {
  id: string;
  name: string;
  silhouette: OutfitSilhouette;
  priceShells: number;
  priceGold?: number;
  tunicHex: number;
  cloakHex: number;
  bootHex: number;
  swatchHex: string;
  accentHex: string;
}

export const OUTFIT_CATALOG: OutfitOption[] = [
  {
    id: 'classic',
    name: 'Klasik Tunik Takım',
    silhouette: 'classic',
    priceShells: 0,
    tunicHex: 0xffffff,
    cloakHex: 0xffffff,
    bootHex: 0xffffff,
    swatchHex: '#d4dcdf',
    accentHex: '#34373c',
  },
  {
    id: 'princess',
    name: 'Fırfırlı Prenses Elbisesi',
    silhouette: 'princess',
    priceShells: 15,
    tunicHex: 0xfff7fb,
    cloakHex: 0xf9a8d4,
    bootHex: 0xfff8fb,
    swatchHex: '#fff7fb',
    accentHex: '#f9a8d4',
  },
  {
    id: 'hoodie_skirt',
    name: 'Yıldızlı Hoodie & Pileli Etek',
    silhouette: 'hoodie_skirt',
    priceShells: 15,
    tunicHex: 0xf2a7be,
    cloakHex: 0x20242e,
    bootHex: 0xfbcfe8,
    swatchHex: '#f2a7be',
    accentHex: '#20242e',
  },
  {
    id: 'academy',
    name: 'Kolej Gömlek & Ekose Etek',
    silhouette: 'academy',
    priceShells: 15,
    tunicHex: 0xfafafa,
    cloakHex: 0x7a1c33,
    bootHex: 0x241c1d,
    swatchHex: '#fafafa',
    accentHex: '#7a1c33',
  },
  {
    id: 'gothic',
    name: 'Gotik Korsajlı Elbise',
    silhouette: 'gothic',
    priceShells: 15,
    tunicHex: 0x211d29,
    cloakHex: 0x7c3aed,
    bootHex: 0x1e1b24,
    swatchHex: '#211d29',
    accentHex: '#7c3aed',
  },
  {
    id: 'beach',
    name: 'Sahil Bağlamalı Takım',
    silhouette: 'beach',
    priceShells: 15,
    tunicHex: 0x9ec5f8,
    cloakHex: 0xeaf4ff,
    bootHex: 0xf8fafc,
    swatchHex: '#9ec5f8',
    accentHex: '#eaf4ff',
  },
  {
    id: 'sweater_plaid',
    name: 'Örgü Kazak & Ekose Etek',
    silhouette: 'sweater_plaid',
    priceShells: 15,
    tunicHex: 0xf7eedd,
    cloakHex: 0x6b4c3b,
    bootHex: 0x4b3328,
    swatchHex: '#f7eedd',
    accentHex: '#6b4c3b',
  },
  {
    id: 'special_thatskyturki',
    name: 'ThatSkyTurki Special',
    silhouette: 'special',
    priceShells: 0,
    priceGold: 15,
    tunicHex: 0x14141b,
    cloakHex: 0x9333ea,
    bootHex: 0x121217,
    swatchHex: '#18181f',
    accentHex: '#9333ea',
  },
  {
    id: 'special_crimson_mechanic',
    name: 'Kızıl Mekanik Special',
    silhouette: 'special_mechanic',
    priceShells: 0,
    priceGold: 25,
    tunicHex: 0xdc2626,
    cloakHex: 0x14141a,
    bootHex: 0x101014,
    swatchHex: '#dc2626',
    accentHex: '#14141a',
  },
];

export interface WardrobePieceOption {
  id: string;
  name: string;
  priceShells: number;
  primaryHex: number;
  accentHex: number;
  swatchHex: string;
  accentSwatchHex: string;
}

export const HAT_CATALOG: WardrobePieceOption[] = [
  {
    id: 'none',
    name: 'Şapka Yok',
    priceShells: 0,
    primaryHex: 0xffffff,
    accentHex: 0xcbd5e1,
    swatchHex: '#475569',
    accentSwatchHex: '#94a3b8',
  },
  {
    id: 'pink_floral_sunhat',
    name: 'Pembe Çiçekli Şapka',
    priceShells: 15,
    primaryHex: 0xf7a4c4,
    accentHex: 0xfff5fa,
    swatchHex: '#f7a4c4',
    accentSwatchHex: '#fff5fa',
  },
  {
    id: 'cream_plaid_beret',
    name: 'Krema Ekose Bere',
    priceShells: 15,
    primaryHex: 0xfbf2e8,
    accentHex: 0x6f4a37,
    swatchHex: '#fbf2e8',
    accentSwatchHex: '#6f4a37',
  },
  {
    id: 'kitty_beanie',
    name: 'Kedi Kulaklı Bere',
    priceShells: 15,
    primaryHex: 0xfdf8fb,
    accentHex: 0xf9a8d4,
    swatchHex: '#fdf8fb',
    accentSwatchHex: '#f9a8d4',
  },
  {
    id: 'star_witch_hat',
    name: 'Yıldızlı Cadı Şapkası',
    priceShells: 15,
    primaryHex: 0x2c2438,
    accentHex: 0x8b5cf6,
    swatchHex: '#2c2438',
    accentSwatchHex: '#8b5cf6',
  },
  {
    id: 'sunflower_straw_hat',
    name: 'Ayçiçekli Hasır Şapka',
    priceShells: 15,
    primaryHex: 0xe6b972,
    accentHex: 0x5d3b27,
    swatchHex: '#e6b972',
    accentSwatchHex: '#f59e0b',
  },
  {
    id: 'bear_plush_hat',
    name: 'Ayıcıklı Peluş Şapka',
    priceShells: 15,
    primaryHex: 0xfff9fc,
    accentHex: 0x9c6c52,
    swatchHex: '#fff9fc',
    accentSwatchHex: '#9c6c52',
  },
];

export const BAG_CATALOG: WardrobePieceOption[] = [
  {
    id: 'none',
    name: 'Çanta Yok',
    priceShells: 0,
    primaryHex: 0xffffff,
    accentHex: 0xcbd5e1,
    swatchHex: '#475569',
    accentSwatchHex: '#94a3b8',
  },
  {
    id: 'pink_bunny_bag',
    name: 'Pembe Tavşanlı Çanta',
    priceShells: 15,
    primaryHex: 0xf9b4cf,
    accentHex: 0xfff6fa,
    swatchHex: '#f9b4cf',
    accentSwatchHex: '#fff6fa',
  },
  {
    id: 'cream_kitty_bag',
    name: 'Krema Kedili Çanta',
    priceShells: 15,
    primaryHex: 0xfff5f8,
    accentHex: 0xf48fb1,
    swatchHex: '#fff5f8',
    accentSwatchHex: '#f48fb1',
  },
  {
    id: 'lavender_star_bag',
    name: 'Lavanta Yıldızlı Çanta',
    priceShells: 15,
    primaryHex: 0xc4a5f7,
    accentHex: 0xfde68a,
    swatchHex: '#c4a5f7',
    accentSwatchHex: '#fde68a',
  },
  {
    id: 'bear_plaid_bag',
    name: 'Ayıcıklı Ekose Çanta',
    priceShells: 15,
    primaryHex: 0xf9ebd8,
    accentHex: 0x724934,
    swatchHex: '#f9ebd8',
    accentSwatchHex: '#724934',
  },
  {
    id: 'gothic_cross_bag',
    name: 'Siyah Gotik Çanta',
    priceShells: 15,
    primaryHex: 0x221f26,
    accentHex: 0xcbd5e1,
    swatchHex: '#221f26',
    accentSwatchHex: '#cbd5e1',
  },
];

export const RAINCOAT_CATALOG: WardrobePieceOption[] = [
  {
    id: 'none',
    name: 'Yağmurluk Yok',
    priceShells: 0,
    primaryHex: 0xffffff,
    accentHex: 0xcbd5e1,
    swatchHex: '#475569',
    accentSwatchHex: '#94a3b8',
  },
  {
    id: 'bunny_pink',
    name: 'Pembe Tavşan Yağmurluk',
    priceShells: 15,
    primaryHex: 0xf9a8c9,
    accentHex: 0xfff7fb,
    swatchHex: '#f9a8c9',
    accentSwatchHex: '#fff7fb',
  },
  {
    id: 'kitty_white',
    name: 'Beyaz Kedi Yağmurluk',
    priceShells: 15,
    primaryHex: 0xfff8fc,
    accentHex: 0xf49ec1,
    swatchHex: '#fff8fc',
    accentSwatchHex: '#f49ec1',
  },
  {
    id: 'star_lavender',
    name: 'Lavanta Yıldız Yağmurluk',
    priceShells: 15,
    primaryHex: 0xb794f4,
    accentHex: 0xfef08a,
    swatchHex: '#b794f4',
    accentSwatchHex: '#fef08a',
  },
  {
    id: 'gothic_bear',
    name: 'Siyah Ayıcık Yağmurluk',
    priceShells: 15,
    primaryHex: 0x292430,
    accentHex: 0x9333ea,
    swatchHex: '#292430',
    accentSwatchHex: '#9333ea',
  },
  {
    id: 'bee_yellow',
    name: 'Arılı Bal Yağmurluk',
    priceShells: 15,
    primaryHex: 0xfde68a,
    accentHex: 0x78350f,
    swatchHex: '#fde68a',
    accentSwatchHex: '#78350f',
  },
  {
    id: 'frog_mint',
    name: 'Kurbağa Yağmurluk',
    priceShells: 15,
    primaryHex: 0xb5e8d5,
    accentHex: 0x4d7c0f,
    swatchHex: '#b5e8d5',
    accentSwatchHex: '#4d7c0f',
  },
];

export const SOCK_CATALOG: WardrobePieceOption[] = [
  {
    id: 'none',
    name: 'Çorapsız / Normal',
    priceShells: 0,
    primaryHex: 0xffffff,
    accentHex: 0xcbd5e1,
    swatchHex: '#475569',
    accentSwatchHex: '#94a3b8',
  },
  {
    id: 'white_pink_bow',
    name: 'Pembe Fiyonklu Çorap',
    priceShells: 15,
    primaryHex: 0xfff6fa,
    accentHex: 0xf48fb1,
    swatchHex: '#fff6fa',
    accentSwatchHex: '#f48fb1',
  },
  {
    id: 'pink_kitty_stripe',
    name: 'Pembe Çizgili Kedi Çorap',
    priceShells: 15,
    primaryHex: 0xf9b4cf,
    accentHex: 0xfffafc,
    swatchHex: '#f9b4cf',
    accentSwatchHex: '#fffafc',
  },
  {
    id: 'black_garter_heart',
    name: 'Siyah Kalp Jartiyerli Çorap',
    priceShells: 15,
    primaryHex: 0x262129,
    accentHex: 0xa855f7,
    swatchHex: '#262129',
    accentSwatchHex: '#a855f7',
  },
  {
    id: 'cream_blue_pom',
    name: 'Mavi Fiyonk Ponponlu Çorap',
    priceShells: 15,
    primaryHex: 0xfcf7fc,
    accentHex: 0x93c5fd,
    swatchHex: '#fcf7fc',
    accentSwatchHex: '#93c5fd',
  },
  {
    id: 'lavender_lace_up',
    name: 'Lavanta Bağcıklı Çorap',
    priceShells: 15,
    primaryHex: 0xfdf8ff,
    accentHex: 0xb392f0,
    swatchHex: '#fdf8ff',
    accentSwatchHex: '#b392f0',
  },
  {
    id: 'bear_paw_cream',
    name: 'Ayıcıklı Pati Çorap',
    priceShells: 15,
    primaryHex: 0xfaeee2,
    accentHex: 0x6f4a37,
    swatchHex: '#faeee2',
    accentSwatchHex: '#6f4a37',
  },
];

export const SHOE_CATALOG: WardrobePieceOption[] = [
  {
    id: 'classic',
    name: 'Klasik Spor Ayakkabı',
    priceShells: 0,
    primaryHex: 0xffffff,
    accentHex: 0xe2e8f0,
    swatchHex: '#f8fafc',
    accentSwatchHex: '#cbd5e1',
  },
  {
    id: 'pink_mary_jane',
    name: 'Pembe Kalpli Platform',
    priceShells: 15,
    primaryHex: 0xfff7fb,
    accentHex: 0xf9a8d4,
    swatchHex: '#fff7fb',
    accentSwatchHex: '#f9a8d4',
  },
  {
    id: 'white_star_boots',
    name: 'Beyaz Yıldızlı Bot',
    priceShells: 15,
    primaryHex: 0xfff9fc,
    accentHex: 0xf4a8c8,
    swatchHex: '#fff9fc',
    accentSwatchHex: '#f4a8c8',
  },
  {
    id: 'black_gothic_boots',
    name: 'Siyah Gotik Çizme',
    priceShells: 15,
    primaryHex: 0x211e24,
    accentHex: 0xd1d5db,
    swatchHex: '#211e24',
    accentSwatchHex: '#d1d5db',
  },
  {
    id: 'lavender_flower_platform',
    name: 'Lavanta Çiçekli Platform',
    priceShells: 15,
    primaryHex: 0xd8c3fa,
    accentHex: 0xf5eeff,
    swatchHex: '#d8c3fa',
    accentSwatchHex: '#f5eeff',
  },
  {
    id: 'bear_paw_sneakers',
    name: 'Ayıcıklı Peluş Spor',
    priceShells: 15,
    primaryHex: 0xfaeee3,
    accentHex: 0x7c503a,
    swatchHex: '#faeee3',
    accentSwatchHex: '#7c503a',
  },
  {
    id: 'sky_winged_platform',
    name: 'Mavi Kanatlı Platform',
    priceShells: 15,
    primaryHex: 0xf6f9ff,
    accentHex: 0x9ec5f8,
    swatchHex: '#f6f9ff',
    accentSwatchHex: '#9ec5f8',
  },
];

export interface SwordOption {
  id: string;
  name: string;
  kind: 'axe' | 'spear' | 'saw' | 'bat' | 'wrench';
  priceShells: number;
  damage?: number;
  specialOnly?: boolean;
  bladeHex: number;
  guardHex: number;
  gripHex: number;
  swatchHex: string;
}

export const SWORD_CATALOG: SwordOption[] = [
  {
    id: 'wood_axe',
    name: 'Oduncu Baltası',
    kind: 'axe',
    priceShells: SHOP_STANDARD_PRICE,
    bladeHex: 0xcbd5e1,
    guardHex: 0x475569,
    gripHex: 0x6b3f21,
    swatchHex: '#cbd5e1',
  },
  {
    id: 'hunting_spear',
    name: 'Avcı Mızrağı',
    kind: 'spear',
    priceShells: SHOP_STANDARD_PRICE,
    damage: 50,
    bladeHex: 0xe2e8f0,
    guardHex: 0xc8963e,
    gripHex: 0x7c4a26,
    swatchHex: '#d97706',
  },
  {
    id: 'hand_saw',
    name: 'Marangoz Mişarı',
    kind: 'saw',
    priceShells: SHOP_STANDARD_PRICE,
    bladeHex: 0xdbe4ef,
    guardHex: 0xb45309,
    gripHex: 0x5c361e,
    swatchHex: '#94a3b8',
  },
  {
    id: 'baseball_bat',
    name: 'Dikenli Beyzbol Sopası',
    kind: 'bat',
    priceShells: 0,
    damage: 150,
    specialOnly: true,
    bladeHex: 0x111116,
    guardHex: 0x9333ea,
    gripHex: 0x6b21a8,
    swatchHex: '#a855f7',
  },
  {
    id: 'pipe_wrench',
    name: 'Kırmızı Siyah Gaz Açarı',
    kind: 'wrench',
    priceShells: 0,
    damage: 150,
    specialOnly: true,
    bladeHex: 0xdc2626,
    guardHex: 0x18181b,
    gripHex: 0x991b1b,
    swatchHex: '#dc2626',
  },
];

export interface FruitOption {
  id: string;
  name: string;
  priceShells: number;
  fruitHex: number;
  leafHex: number;
  swatchHex: string;
}

export const FRUIT_CATALOG: FruitOption[] = [
  {
    id: 'apple',
    name: 'Kırmızı Elma',
    priceShells: SHOP_STANDARD_PRICE,
    fruitHex: 0xef4444,
    leafHex: 0x22c55e,
    swatchHex: '#ef4444',
  },
  {
    id: 'orange',
    name: 'Akdeniz Portakalı',
    priceShells: SHOP_STANDARD_PRICE,
    fruitHex: 0xf97316,
    leafHex: 0x16a34a,
    swatchHex: '#f97316',
  },
  {
    id: 'pear',
    name: 'Bal Armudu',
    priceShells: SHOP_STANDARD_PRICE,
    fruitHex: 0xfacc15,
    leafHex: 0x4ade80,
    swatchHex: '#facc15',
  },
  {
    id: 'plum',
    name: 'Yayla Eriği',
    priceShells: SHOP_STANDARD_PRICE,
    fruitHex: 0xa855f7,
    leafHex: 0x22c55e,
    swatchHex: '#a855f7',
  },
];

export interface StoryBeat {
  id: string;
  speaker?: string;
  title: string;
  text: string;
  duration?: number;
}

export interface NearbyNpcChat {
  id: string;
  speakerA: string;
  speakerB: string;
  textA: string;
  textB: string;
  activeTurn: 'A' | 'B';
}

export interface ActiveNpcTalker {
  id: string;
  speaker: string;
  text: string;
  x: number;
  y: number;
  z: number;
  tone: 'amber' | 'teal';
}

export interface OverheadSpeechBubble {
  id: string;
  speaker: string;
  text: string;
  screenX: number;
  screenY: number;
  tone: 'amber' | 'teal';
}

export interface InteractablePrompt {
  id: string;
  label: string;
  sublabel?: string;
  kind:
    | 'door'
    | 'npc'
    | 'bench'
    | 'cafe_counter'
    | 'cafe_enter'
    | 'cafe_exit'
    | 'shop_rack'
    | 'blacksmith'
    | 'mailbox'
    | 'seashell'
    | 'mike_quest'
    | 'sail_meadow'
    | 'restaurant'
    | 'restaurant_enter'
    | 'restaurant_exit'
    | 'locksmith'
    | 'market'
    | 'well_drink'
    | 'mike_house_enter'
    | 'mike_house_exit'
    | 'mike_house_sleep'
    | 'mike_house_eat'
    | 'house_repair'
    | 'tent_sleep';
}

export type MeadowStoryStage =
  | 'ask_greengrocer'
  | 'manav_cutscene'
  | 'go_to_mike_house'
  | 'mike_cutscene'
  | 'repair_planks'
  | 'repair_nails'
  | 'repair_door'
  | 'repair_roof'
  | 'house_done_cutscene'
  | 'house_completed';

export interface NpcMapMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  isVendor?: boolean;
}

export interface CaptainMikeQuestSnapshot {
  index: number;
  total: number;
  title: string;
  description: string;
  progress: number;
  target: number;
  completedAll: boolean;
  targetX?: number;
  targetZ?: number;
}

export interface SideQuestSnapshot {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  rewardShells: number;
  shardProgress: number;
  shardTarget: number;
  completedTotal: number;
}

export type InventoryItemId = 'camera';
export type CameraPoseId = 'none' | 'wave' | 'peace' | 'heart' | 'hips' | 'shy' | 'star';

export type HouseKeyMaterialId = 'brass' | 'steel' | 'silver' | 'gold';

export interface CraftedHouseKey {
  id: string;
  doorLabel: string;
  lengthMm: number;
  thicknessMm: number;
  cutDepthMm: number;
  pins: number;
  material: HouseKeyMaterialId;
  createdAt: number;
}

export interface GameStateSnapshot {
  phase: GamePhase;
  zone: WorldZone;
  objective: string;
  doorUnlocked: boolean;
  activePrompt: InteractablePrompt | null;
  storyBeat: StoryBeat | null;
  nearbyChat: NearbyNpcChat | null;
  overheadChats?: OverheadSpeechBubble[];
  introProgress: number;
  screenFade: number;
  muted: boolean;
  canGlide: boolean;
  isSitting: boolean;
  isAtCafeSeat: boolean;
  isAtRestaurantTable?: boolean;
  restaurantOrderBusy?: boolean;
  hasDeliveredDish?: boolean;
  isEatingMeal?: boolean;
  isSippingDrink?: boolean;
  activeDrink: DrinkType | null;
  activeFruit: string | null;
  activeMenu: 'cafe' | 'shop' | 'blacksmith' | 'market' | 'restaurant' | 'locksmith' | 'build' | 'sleep' | null;
  equippedOutfitId: string;
  ownedOutfits: string[];
  equippedHatId: string;
  ownedHats: string[];
  equippedBagId: string;
  ownedBags: string[];
  equippedRaincoatId: string;
  ownedRaincoats: string[];
  equippedSockId: string;
  ownedSocks: string[];
  equippedShoeId: string;
  ownedShoes: string[];
  wardrobeColors: WardrobeColors;
  equippedSwordId: string | null;
  ownedSwords: string[];
  ownedFruits: string[];
  woodCount: number;
  appleCount: number;
  tentFabricCount: number;
  treeChopProgress: number;
  nearChoppableTree: boolean;
  craftedHouseKeys: CraftedHouseKey[];
  equippedInventoryItem: InventoryItemId | null;
  cameraModeActive: boolean;
  cameraSelfieMode: boolean;
  cameraDroneMode: boolean;
  cameraZoomLevel: number;
  activePoseId: CameraPoseId;
  seashells: number;
  gold: number;
  goldShards: number;
  completedQuestsCount: number;
  completedSideQuestsCount: number;
  seashellCollectedSeq: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  camYaw: number;
  timeOfDay: number;
  moonMode: 'none' | 'half' | 'full';
  isRaining: boolean;
  minimapUnlocked: boolean;
  insideRestaurant?: boolean;
  insideCafe?: boolean;
  insideMikeHouse?: boolean;
  meadowStoryStage?: MeadowStoryStage;
  isCarryingRepairPlank?: boolean;
  repairStepProgress?: { step: number; total: number; label: string; count: number; target: number } | null;
  npcMarkers: NpcMapMarker[];
  playerName: string;
  playerLevel: number;
  blackScreenText: string | null;
  blackScreenImage?: string | null;
  forestDiscoveryAlert?: { id: 'tettira' | 'villager'; title: string; text: string } | null;
  deathPrompt?: { title: string; buttonLabel: string } | null;
  namePromptOpen: boolean;
  canSkipAnimation: boolean;
  mikeQuest: CaptainMikeQuestSnapshot | null;
  sideQuest: SideQuestSnapshot | null;
  hunger: number;
  thirst: number;
  showVitalsHud: boolean;
  cheatNoThirst?: boolean;
  cheatNoHunger?: boolean;
  webglError: string | null;
}

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  moveX?: number;
  moveY?: number;
  jump: boolean;
  camLeft?: boolean;
  camRight?: boolean;
  zoomIn?: boolean;
  zoomOut?: boolean;
  droneUp?: boolean;
  droneDown?: boolean;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type GraphicsPreset = 'custom' | 'low' | 'medium' | 'high' | 'ultra';
export type GrassDetailLevel = 'low' | 'medium' | 'high' | 'extra';
export type SandDetailLevel = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQualityLevel = 'off' | 'low' | 'medium' | 'high';
export type NpcDensityLevel = 'low' | 'medium' | 'high';

export interface GraphicsSettingsFields {
  graphicsPreset: GraphicsPreset;
  grassDetail: GrassDetailLevel;
  motionBlur: boolean;
  sunRays: boolean;
  shadowQuality: ShadowQualityLevel;
  fogEnabled: boolean;
  npcDensity: NpcDensityLevel;
  terrainTextures: boolean;
  rainEffects: boolean;
}

export const GRAPHICS_PRESET_CONFIGS: Record<
  Exclude<GraphicsPreset, 'custom'>,
  Omit<GraphicsSettingsFields, 'graphicsPreset'>
> = {
  low: {
    grassDetail: 'low',
    motionBlur: false,
    sunRays: false,
    shadowQuality: 'off',
    fogEnabled: false,
    npcDensity: 'low',
    terrainTextures: true,
    rainEffects: false,
  },
  medium: {
    grassDetail: 'medium',
    motionBlur: false,
    sunRays: false,
    shadowQuality: 'low',
    fogEnabled: true,
    npcDensity: 'medium',
    terrainTextures: true,
    rainEffects: true,
  },
  high: {
    grassDetail: 'high',
    motionBlur: false,
    sunRays: false,
    shadowQuality: 'medium',
    fogEnabled: true,
    npcDensity: 'medium',
    terrainTextures: true,
    rainEffects: true,
  },
  ultra: {
    grassDetail: 'extra',
    motionBlur: true,
    sunRays: true,
    shadowQuality: 'high',
    fogEnabled: true,
    npcDensity: 'high',
    terrainTextures: true,
    rainEffects: true,
  },
};

export const NPC_DENSITY_COUNTS: Record<NpcDensityLevel, { bees: number; gulls: number }> = {
  low: { bees: 10, gulls: 4 },
  medium: { bees: 18, gulls: 10 },
  high: { bees: 34, gulls: 14 },
};

export interface GameSettings extends GraphicsSettingsFields {
  language: GameLanguage;
  muted: boolean;
  volume: number; // 0.0 - 1.0
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number; // 0.5 - 2.0
  cameraDistance: number; // 2.0 - 16.5 (persistent user zoom)
  showTouchControls: boolean;
  dayNightCycle: boolean;
  minimapVisible: boolean;
  profileAvatarId: ProfileAvatarId;
  fpsLimit: 30 | 60;
  disableRain: boolean;
}

export type MiyaStage =
  | 'waiting'
  | 'chasing'
  | 'seagull_attack'
  | 'rescue_cutscene'
  | 'name_input'
  | 'after_name_cutscene'
  | 'town_tour'
  | 'concert_reunion'
  | 'walk_to_cafe'
  | 'cafe_lemonade'
  | 'mike_spotting'
  | 'walk_to_shore_for_mike'
  | 'mike_arrival_hug'
  | 'mike_intro_deal'
  | 'mike_quests'
  | 'mike_all_done'
  | 'completed';

export interface SavedGameData {
  version: 1;
  savedAt: number;
  phase: 'island' | 'open_world' | 'sailor_meadow' | 'whispering_forest';
  playerName: string;
  playerPos: [number, number, number];
  facingAngle: number;
  safeCheckpoint: [number, number, number];
  timeOfDay: number;
  seashells: number;
  gold?: number;
  goldShards?: number;
  completedQuestsCount?: number;
  completedSideQuestsCount?: number;
  sideQuestState?: {
    openWorldIdx: number;
    meadowIdx: number;
    forestIdx: number;
    progress: number;
    npcIds: string[];
  };
  equippedOutfitId: string;
  ownedOutfits: string[];
  equippedHatId?: string;
  ownedHats?: string[];
  equippedBagId?: string;
  ownedBags?: string[];
  equippedRaincoatId?: string;
  ownedRaincoats?: string[];
  equippedSockId?: string;
  ownedSocks?: string[];
  equippedShoeId?: string;
  ownedShoes?: string[];
  wardrobeColors?: WardrobeColors;
  equippedSwordId: string | null;
  ownedSwords: string[];
  ownedFruits: string[];
  woodCount?: number;
  appleCount?: number;
  treeApplesHarvested?: number;
  tentFabricCount?: number;
  placedTents?: PlacedTentData[];
  islandDoorAppeared: boolean;
  miyaStage: MiyaStage;
  miyaTourIdx: number;
  miyaGullsCleared: [boolean, boolean, boolean];
  mikeShipDocked: boolean;
  mikeQuestIndex: number;
  mikeQuestMask: [boolean, boolean, boolean, boolean];
  mikeHasCarryItem: boolean;
  consumedInteractables: string[];
  craftedHouseKeys?: CraftedHouseKey[];
  meadowStoryStage?: MeadowStoryStage;
  daysSleptAfterHouse?: number;
  storyLevel?: number;
  hunger?: number;
  thirst?: number;
  hasForestLantern?: boolean;
  shownForestAlerts?: ('tettira' | 'villager')[];
  ottoCompleted?: boolean;
  ottoHealedSwitched?: boolean;
  insideMikeHouse?: boolean;
  insideRestaurant?: boolean;
  insideCafe?: boolean;
  weatherIsRaining?: boolean;
  rainMix?: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'tr',
  muted: false,
  volume: 0.75,
  graphicsQuality: 'high',
  graphicsPreset: 'high',
  grassDetail: 'high',
  motionBlur: false,
  sunRays: false,
  shadowQuality: 'medium',
  fogEnabled: true,
  npcDensity: 'medium',
  terrainTextures: true,
  rainEffects: true,
  cameraSensitivity: 1.0,
  cameraDistance: 7.6,
  showTouchControls: true,
  dayNightCycle: true,
  minimapVisible: true,
  profileAvatarId: 'valatine',
  fpsLimit: 60,
  disableRain: false,
};

export function normalizeGameSettings(raw?: Partial<GameSettings> | null): GameSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  const validPreset =
    merged.graphicsPreset === 'custom' ||
    merged.graphicsPreset === 'low' ||
    merged.graphicsPreset === 'medium' ||
    merged.graphicsPreset === 'high' ||
    merged.graphicsPreset === 'ultra'
      ? merged.graphicsPreset
      : 'high';
  const validGrass =
    merged.grassDetail === 'low' ||
    merged.grassDetail === 'medium' ||
    merged.grassDetail === 'high' ||
    merged.grassDetail === 'extra'
      ? merged.grassDetail
      : 'high';
  const validShadow =
    merged.shadowQuality === 'off' ||
    merged.shadowQuality === 'low' ||
    merged.shadowQuality === 'medium' ||
    merged.shadowQuality === 'high'
      ? merged.shadowQuality
      : 'medium';
  const validNpc =
    merged.npcDensity === 'low' ||
    merged.npcDensity === 'medium' ||
    merged.npcDensity === 'high'
      ? merged.npcDensity
      : 'medium';

  const derivedQuality: GraphicsQuality =
    validGrass === 'low'
      ? 'low'
      : validGrass === 'medium'
        ? 'medium'
        : 'high';

  const derivedPresetFromGrass: GraphicsPreset =
    validGrass === 'extra' ? 'ultra' : validGrass;
  const syncedPreset: GraphicsPreset =
    validPreset === 'custom' ? 'custom' : derivedPresetFromGrass;

  const validCamDist =
    typeof merged.cameraDistance === 'number' && Number.isFinite(merged.cameraDistance)
      ? Math.min(16.5, Math.max(2.0, merged.cameraDistance))
      : DEFAULT_SETTINGS.cameraDistance;

  const validAvatar: ProfileAvatarId =
    merged.profileAvatarId === 'valatine' ||
    merged.profileAvatarId === 'kael' ||
    merged.profileAvatarId === 'miya' ||
    merged.profileAvatarId === 'mike'
      ? merged.profileAvatarId
      : 'valatine';

  return {
    ...merged,
    graphicsPreset: syncedPreset,
    grassDetail: validGrass,
    motionBlur: Boolean(merged.motionBlur),
    sunRays: Boolean(merged.sunRays),
    shadowQuality: validShadow,
    fogEnabled: merged.fogEnabled !== false,
    npcDensity: validNpc,
    terrainTextures: merged.terrainTextures !== false,
    rainEffects: merged.rainEffects !== false,
    fpsLimit: merged.fpsLimit === 30 ? 30 : 60,
    disableRain: Boolean(merged.disableRain),
    cameraDistance: validCamDist,
    profileAvatarId: validAvatar,
    graphicsQuality: derivedQuality,
  };
}

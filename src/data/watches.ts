export type WatchCategory = 'Мужские' | 'Женские' | 'Унисекс';
export type WatchCollection =
  | WatchCategory
  | 'Классика'
  | 'Ультратонкие'
  | 'Хронографы';
export type StrapMaterial = 'Кожа' | 'Металл' | 'Текстиль';
export type CaseSizeGroup = 'all' | 'compact' | 'medium' | 'large';
export type SortOption = 'popular' | 'price-asc' | 'price-desc';

export interface StrapVariant {
  id: string;
  label: string;
  material: StrapMaterial;
  swatchHex: string;
  priceDelta: number;
}

export interface WatchSpecs {
  movement: string;
  diameterMm: number;
  thicknessMm: number;
  crystal: string;
  waterResistance: string;
  strapWidthMm: number;
  caseMaterial: string;
}

export interface Watch {
  id: string;
  sku: string;
  name: string;
  collection: WatchCollection;
  basePriceByn: number;
  shortNote: string;
  description: string;
  image: string;
  imageAlt: string;
  galleryImages?: string[];
  inStock: boolean;
  stockNote: string;
  featuredRank: number;
  defaultStrapMaterial: StrapMaterial;
  specs: WatchSpecs;
  straps: StrapVariant[];
  isPublished: boolean;
  ownerId?: string;
}

export interface StoreSettings {
  brandName: string;
  telegramUsername: string;
  city: string;
  deliverySummary: string;
  pickupAddress: string;
  workingHours: string;
  freeDeliveryThresholdByn: number;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  brandName: 'ПОЛДЕНЬ',
  telegramUsername: '',
  city: 'Волковыск',
  deliverySummary:
    'Курьер по Волковыску в день заказа. Бесплатная доставка по городу при сумме от 500 BYN.',
  pickupAddress: 'Волковыск, встреча и примерка по договорённости в Telegram',
  workingHours: 'ежедневно 10:00–20:00',
  freeDeliveryThresholdByn: 500,
};

export const TELEGRAM_USERNAME_REGEX = /^[a-zA-Z0-9_]*$/;
export const IMAGE_URL_REGEX = /^(https:\/\/|\/).+$/;
export const DOC_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function normalizeTelegramUsername(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\/(www\.)?t\.me\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim();
}

export function buildTelegramUrl(
  username: string,
  message?: string
): string | null {
  const clean = normalizeTelegramUsername(username);
  if (!clean || !TELEGRAM_USERNAME_REGEX.test(clean)) return null;
  if (!message) return `https://t.me/${clean}`;
  return `https://t.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function buildWatchInquiryMessage(
  watch: Watch,
  strap?: StrapVariant
): string {
  const chosenStrap = strap ?? watch.straps[0];
  const price = watch.basePriceByn + (chosenStrap?.priceDelta ?? 0);
  const parts = [
    `Здравствуйте! Интересуют часы «${watch.name}» (${watch.sku}).`,
    chosenStrap ? `Ремешок: ${chosenStrap.label}.` : '',
    `Диаметр: ${watch.specs.diameterMm} мм.`,
    `Цена: ${formatByn(price)}.`,
    'Подскажите, пожалуйста, наличие и время доставки по Волковыску.',
  ].filter(Boolean);
  return parts.join(' ');
}

export function formatByn(amount: number): string {
  return `${new Intl.NumberFormat('ru-BY').format(amount)} BYN`;
}

export function resolveAssetUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('/src/assets/')) {
    const base = import.meta.env.BASE_URL.endsWith('/')
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;
    return `${base}${url.slice(1)}`;
  }
  return url;
}

export function getWatchGallery(watch: Watch): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const extras = Array.isArray(watch.galleryImages) ? watch.galleryImages : [];
  for (const candidate of [watch.image, ...extras]) {
    if (typeof candidate !== 'string') continue;
    const clean = candidate.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result.slice(0, 8);
}

export function getWatchCategory(
  watch: Pick<Watch, 'collection' | 'specs'>
): WatchCategory {
  if (
    watch.collection === 'Мужские' ||
    watch.collection === 'Женские' ||
    watch.collection === 'Унисекс'
  ) {
    return watch.collection;
  }
  if (watch.collection === 'Ультратонкие') return 'Унисекс';
  if (watch.specs?.diameterMm <= 35) return 'Женские';
  return 'Мужские';
}

export const STUDIO_IMAGE_PRESETS = [
  {
    label: 'Lanweins — спереди',
    url: '/src/assets/images/lanweins_front_silver_1798571079882.jpg',
  },
  {
    label: 'Lanweins — на руке',
    url: '/src/assets/images/lanweins_wrist_1798572383902.jpg',
  },
  {
    label: 'Lanweins — под углом',
    url: '/src/assets/images/lanweins_angle_silver_1798571079886.jpg',
  },
  {
    label: 'Lanweins — профиль',
    url: '/src/assets/images/lanweins_side_1798570875993.jpg',
  },
  {
    label: 'Lanweins — застёжка',
    url: '/src/assets/images/lanweins_clasp_1798570876779.jpg',
  },
  {
    label: 'Bendian — спереди',
    url: '/src/assets/images/bendian_front_v2_1798569867923.jpg',
  },
  {
    label: 'Bendian — на руке',
    url: '/src/assets/images/bendian_wrist_1798572384980.jpg',
  },
  {
    label: 'Bendian — профиль',
    url: '/src/assets/images/bendian_side_1798569843775.jpg',
  },
  {
    label: 'Bendian — застёжка',
    url: '/src/assets/images/bendian_clasp_1798569841986.jpg',
  },
  {
    label: 'Bendian — задняя крышка',
    url: '/src/assets/images/bendian_back_1798569842710.jpg',
  },
  {
    label: 'Bindley — спереди',
    url: '/src/assets/images/bindley_front_1798568097352.jpg',
  },
  {
    label: 'Bindley — на руке',
    url: '/src/assets/images/bindley_wrist_1798572385319.jpg',
  },
  {
    label: 'Bindley — под углом',
    url: '/src/assets/images/bindley_angle_1798568097674.jpg',
  },
  {
    label: 'Bindley — профиль',
    url: '/src/assets/images/bindley_side_1798568099154.jpg',
  },
  {
    label: 'Bindley — задняя крышка',
    url: '/src/assets/images/bindley_back_1798568099648.jpg',
  },
  {
    label: 'Классика, чёрная кожа',
    url: '/src/assets/images/watch_pol_01_1798482368740.jpg',
  },
  {
    label: 'Ультратонкие, стальной браслет',
    url: '/src/assets/images/watch_pol_02_1798482369623.jpg',
  },
  {
    label: 'Унисекс, серая замша',
    url: '/src/assets/images/watch_pol_03_1798482370279.jpg',
  },
  {
    label: 'Хронограф, графитовая кожа',
    url: '/src/assets/images/watch_pol_04_1798482370526.jpg',
  },
  {
    label: 'Текстильный ремешок',
    url: '/src/assets/images/watch_pol_05_1798482371164.jpg',
  },
  {
    label: 'Компактные, перламутр',
    url: '/src/assets/images/watch_pol_06_1798482371535.jpg',
  },
];

export const LANWEINS_TEMPLATE_WATCH: Watch = {
  id: 'lanweins-silver',
  sku: 'LW-0340',
  name: 'Lanweins Silver',
  collection: 'Мужские',
  basePriceByn: 360,
  shortNote: 'Серебристый циферблат · день и дата · стальной браслет · 40 мм',
  description:
    'Классические наручные часы Lanweins с переливающимся серебристым циферблатом, окошком дня недели и даты, кристальными метками и светонакопительными точками. Полированный корпус и фигурный стальной браслет оснащены скрытой кнопочной застёжкой.',
  image: '/src/assets/images/lanweins_front_silver_1798571079882.jpg',
  imageAlt:
    'Классические стальные наручные часы Lanweins с серебристым циферблатом, днём недели и датой',
  galleryImages: [
    '/src/assets/images/lanweins_wrist_1798572383902.jpg',
    '/src/assets/images/lanweins_angle_silver_1798571079886.jpg',
    '/src/assets/images/lanweins_side_1798570875993.jpg',
    '/src/assets/images/lanweins_clasp_1798570876779.jpg',
  ],
  inStock: true,
  stockNote: 'В наличии',
  featuredRank: 1,
  defaultStrapMaterial: 'Металл',
  isPublished: true,
  specs: {
    movement: 'Кварцевый механизм',
    diameterMm: 40,
    thicknessMm: 8.5,
    crystal: 'Минеральное стекло',
    waterResistance: '3 ATM (повседневная защита от брызг)',
    strapWidthMm: 20,
    caseMaterial: 'Нержавеющая сталь, полировка',
  },
  straps: [
    {
      id: 'steel-link',
      label: 'Полированный стальной браслет',
      material: 'Металл',
      swatchHex: '#D0D2D4',
      priceDelta: 0,
    },
  ],
};

export const BENDIAN_TEMPLATE_WATCH: Watch = {
  id: 'bendian-rose-gold',
  sku: 'BD-0240',
  name: 'Bendian Two-Tone',
  collection: 'Мужские',
  basePriceByn: 420,
  shortNote: 'Розовое золото и сталь · дата · индикатор дня и ночи · 40 мм',
  description:
    'Эффектные двухцветные часы Bendian в корпусе цвета розового золота на комбинированном стальном браслете с раскладывающейся застёжкой. Тёмный текстурированный циферблат дополнен кристальными метками, римскими цифрами, окошком даты, индикатором дня и ночи и дополнительными шкалами.',
  image: '/src/assets/images/bendian_front_v2_1798569867923.jpg',
  imageAlt:
    'Двухцветные наручные часы Bendian с тёмным циферблатом, корпусом цвета розового золота и стальным браслетом',
  galleryImages: [
    '/src/assets/images/bendian_wrist_1798572384980.jpg',
    '/src/assets/images/bendian_side_1798569843775.jpg',
    '/src/assets/images/bendian_clasp_1798569841986.jpg',
    '/src/assets/images/bendian_back_1798569842710.jpg',
  ],
  inStock: true,
  stockNote: 'В наличии',
  featuredRank: 2,
  defaultStrapMaterial: 'Металл',
  isPublished: true,
  specs: {
    movement: 'Кварцевый механизм',
    diameterMm: 40,
    thicknessMm: 9.0,
    crystal: 'Минеральное стекло',
    waterResistance: '3 ATM (повседневная защита от брызг)',
    strapWidthMm: 20,
    caseMaterial: 'Сталь, покрытие цвета розового золота',
  },
  straps: [
    {
      id: 'two-tone-steel',
      label: 'Сталь и розовое золото, раскладная застёжка',
      material: 'Металл',
      swatchHex: '#D1A084',
      priceDelta: 0,
    },
  ],
};

export const BINDLEY_TEMPLATE_WATCH: Watch = {
  id: 'bindley-moonphase',
  sku: 'BN-0140',
  name: 'Bindley Moonphase',
  collection: 'Мужские',
  basePriceByn: 390,
  shortNote: 'Римские цифры · индикатор дня и ночи · 40 мм',
  description:
    'Классические наручные часы Bindley с текстурированным светлым циферблатом, римскими цифрами, окошком даты, индикатором дня и ночи и стальным миланским браслетом. Задняя крышка из нержавеющей стали, водозащита 30M.',
  image: '/src/assets/images/bindley_front_1798568097352.jpg',
  imageAlt:
    'Наручные часы Bindley с белым текстурированным циферблатом и миланским браслетом — вид спереди',
  galleryImages: [
    '/src/assets/images/bindley_wrist_1798572385319.jpg',
    '/src/assets/images/bindley_angle_1798568097674.jpg',
    '/src/assets/images/bindley_side_1798568099154.jpg',
    '/src/assets/images/bindley_back_1798568099648.jpg',
  ],
  inStock: true,
  stockNote: 'В наличии',
  featuredRank: 3,
  defaultStrapMaterial: 'Металл',
  isPublished: true,
  specs: {
    movement: 'Кварцевый механизм',
    diameterMm: 40,
    thicknessMm: 8.5,
    crystal: 'Минеральное стекло',
    waterResistance: '30M (3 ATM, защита от брызг)',
    strapWidthMm: 20,
    caseMaterial: 'Сталь, задняя крышка Stainless Steel',
  },
  straps: [
    {
      id: 'milan-steel',
      label: 'Серебристый миланский браслет',
      material: 'Металл',
      swatchHex: '#C9CBCD',
      priceDelta: 0,
    },
  ],
};

export const DEFAULT_WATCHES: Watch[] = [
  LANWEINS_TEMPLATE_WATCH,
  BENDIAN_TEMPLATE_WATCH,
  BINDLEY_TEMPLATE_WATCH,
  {
    id: 'polden-01',
    sku: 'PL-0138',
    name: 'Полдень 01',
    collection: 'Мужские',
    basePriceByn: 490,
    shortNote: 'Матовый белый циферблат · 38 мм',
    description:
      'Базовая модель на каждый день с идеально чистым белым циферблатом и тонкими графитовыми метками. Сапфировое стекло с антибликовым покрытием и сатинированный корпус из стали 316L спокойно переносят ритм офиса и прогулок.',
    image: '/src/assets/images/watch_pol_01_1798482368740.jpg',
    imageAlt:
      'Минималистичные наручные часы Полдень 01 с белым циферблатом и чёрным кожаным ремешком на белом постаменте',
    inStock: true,
    stockNote: 'В наличии',
    featuredRank: 4,
    defaultStrapMaterial: 'Кожа',
    isPublished: true,
    specs: {
      movement: 'Японский кварц Miyota 2025',
      diameterMm: 38,
      thicknessMm: 7.2,
      crystal: 'Сапфировое, антиблик',
      waterResistance: '5 ATM (защита от дождя и брызг)',
      strapWidthMm: 20,
      caseMaterial: 'Сталь 316L, сатинирование',
    },
    straps: [
      {
        id: 'black-calf',
        label: 'Чёрная телячья кожа',
        material: 'Кожа',
        swatchHex: '#1C1C1B',
        priceDelta: 0,
      },
      {
        id: 'slate-calf',
        label: 'Графитовая кожа',
        material: 'Кожа',
        swatchHex: '#63686E',
        priceDelta: 0,
      },
      {
        id: 'silver-mesh',
        label: 'Миланский браслет, сталь',
        material: 'Металл',
        swatchHex: '#C5C7C9',
        priceDelta: 45,
      },
    ],
  },
  {
    id: 'ton-02',
    sku: 'TN-0240',
    name: 'Тон 02 Милан',
    collection: 'Унисекс',
    basePriceByn: 540,
    shortNote: 'Тонкий корпус · 40 мм',
    description:
      'Монохромное сочетание полированной стали и мелкоплетеного миланского браслета. Корпус толщиной всего 6 мм легко прячется под манжету рубашки и почти не ощущается на запястье.',
    image: '/src/assets/images/watch_pol_02_1798482369623.jpg',
    imageAlt:
      'Ультратонкие часы Тон 02 Милан с белым циферблатом и серебристым миланским браслетом',
    inStock: true,
    stockNote: 'В наличии',
    featuredRank: 5,
    defaultStrapMaterial: 'Металл',
    isPublished: true,
    specs: {
      movement: 'Японский кварц Miyota GL20',
      diameterMm: 40,
      thicknessMm: 6.0,
      crystal: 'Сапфировое, плоское',
      waterResistance: '3 ATM (повседневная влагозащита)',
      strapWidthMm: 20,
      caseMaterial: 'Сталь 316L, полировка',
    },
    straps: [
      {
        id: 'milan-steel',
        label: 'Серебристый миланский браслет',
        material: 'Металл',
        swatchHex: '#C9CBCD',
        priceDelta: 0,
      },
      {
        id: 'dove-leather',
        label: 'Светло-серая кожа',
        material: 'Кожа',
        swatchHex: '#A7A6A0',
        priceDelta: -30,
      },
      {
        id: 'black-calf',
        label: 'Чёрная гладкая кожа',
        material: 'Кожа',
        swatchHex: '#1C1C1B',
        priceDelta: -30,
      },
    ],
  },
  {
    id: 'siluet-03',
    sku: 'SL-0336',
    name: 'Силуэт 03',
    collection: 'Унисекс',
    basePriceByn: 460,
    shortNote: 'Сатинированный серебристый · 36 мм',
    description:
      'Универсальный диаметр 36 мм одинаково гармонично смотрится на мужском и женском запястье. Мягкая замша песочно-серого оттенка добавляет тактильного тепла к холодному блеску корпуса.',
    image: '/src/assets/images/watch_pol_03_1798482370279.jpg',
    imageAlt:
      'Часы унисекс Силуэт 03 с серебристо-белым циферблатом и песочно-серым замшевым ремешком',
    inStock: true,
    stockNote: 'В наличии',
    featuredRank: 6,
    defaultStrapMaterial: 'Кожа',
    isPublished: true,
    specs: {
      movement: 'Японский кварц Seiko VJ20',
      diameterMm: 36,
      thicknessMm: 6.4,
      crystal: 'Сапфировое, антиблик',
      waterResistance: '3 ATM (повседневная влагозащита)',
      strapWidthMm: 18,
      caseMaterial: 'Сталь 316L, матовая',
    },
    straps: [
      {
        id: 'sand-suede',
        label: 'Песочно-серая замша',
        material: 'Кожа',
        swatchHex: '#ACA79E',
        priceDelta: 0,
      },
      {
        id: 'dove-textile',
        label: 'Светло-серый текстиль',
        material: 'Текстиль',
        swatchHex: '#C2C5C7',
        priceDelta: -20,
      },
      {
        id: 'silver-mesh',
        label: 'Миланский браслет, сталь',
        material: 'Металл',
        swatchHex: '#C9CBCD',
        priceDelta: 40,
      },
    ],
  },
  {
    id: 'hrono-04',
    sku: 'HR-0442',
    name: 'Хроно 04',
    collection: 'Мужские',
    basePriceByn: 690,
    shortNote: 'Два утопленных счётчика · 42 мм',
    description:
      'Сдержанный хронограф без визуальной перегрузки: фарфорово-белый циферблат, утопленные серые малые диски и чёткие стальные кнопки с мягким ходом.',
    image: '/src/assets/images/watch_pol_04_1798482370526.jpg',
    imageAlt:
      'Минималистичный хронограф Хроно 04 с белым циферблатом и графитовым кожаным ремешком',
    inStock: true,
    stockNote: 'Осталось 4 шт.',
    featuredRank: 7,
    defaultStrapMaterial: 'Кожа',
    isPublished: true,
    specs: {
      movement: 'Кварцевый хронограф Seiko VK64',
      diameterMm: 42,
      thicknessMm: 9.4,
      crystal: 'Сапфировое, купольное',
      waterResistance: '5 ATM (защита от дождя и брызг)',
      strapWidthMm: 22,
      caseMaterial: 'Сталь 316L, сатинирование',
    },
    straps: [
      {
        id: 'slate-calf',
        label: 'Графитовая кожа',
        material: 'Кожа',
        swatchHex: '#63686E',
        priceDelta: 0,
      },
      {
        id: 'black-calf',
        label: 'Чёрная телячья кожа',
        material: 'Кожа',
        swatchHex: '#1C1C1B',
        priceDelta: 0,
      },
      {
        id: 'milan-steel',
        label: 'Стальной браслет, плетение',
        material: 'Металл',
        swatchHex: '#C5C7C9',
        priceDelta: 55,
      },
    ],
  },
  {
    id: 'kontur-05',
    sku: 'KT-0540',
    name: 'Контур 05',
    collection: 'Унисекс',
    basePriceByn: 420,
    shortNote: 'Рельефные метки тон-в-тон · 40 мм',
    description:
      'Лёгкие повседневные часы с объёмными белыми метками на меловом циферблате и износостойким текстильным ремешком. Удобны в поездках, на прогулках и в свободном городском гардеробе.',
    image: '/src/assets/images/watch_pol_05_1798482371164.jpg',
    imageAlt:
      'Повседневные часы Контур 05 с белым циферблатом и светло-серым текстильным ремешком',
    inStock: true,
    stockNote: 'В наличии',
    featuredRank: 8,
    defaultStrapMaterial: 'Текстиль',
    isPublished: true,
    specs: {
      movement: 'Японский кварц Miyota 2035',
      diameterMm: 40,
      thicknessMm: 7.8,
      crystal: 'Минеральное с сапфировым напылением',
      waterResistance: '5 ATM (защита от дождя и брызг)',
      strapWidthMm: 20,
      caseMaterial: 'Сталь 316L, матовая',
    },
    straps: [
      {
        id: 'dove-nylon',
        label: 'Светло-серый текстиль',
        material: 'Текстиль',
        swatchHex: '#BFC2C4',
        priceDelta: 0,
      },
      {
        id: 'charcoal-nylon',
        label: 'Тёмно-серый текстиль',
        material: 'Текстиль',
        swatchHex: '#4E5053',
        priceDelta: 0,
      },
      {
        id: 'black-calf',
        label: 'Чёрная гладкая кожа',
        material: 'Кожа',
        swatchHex: '#1C1C1B',
        priceDelta: 35,
      },
    ],
  },
  {
    id: 'luch-06',
    sku: 'LC-0634',
    name: 'Луч 06',
    collection: 'Женские',
    basePriceByn: 510,
    shortNote: 'Перламутровый циферблат · 34 мм',
    description:
      'Компактная классическая модель с деликатным перламутровым отливом и тонким стальным безелем. Создана для узкого запястья, делового костюма и лаконичных вечерних образов.',
    image: '/src/assets/images/watch_pol_06_1798482371535.jpg',
    imageAlt:
      'Классические компактные часы Луч 06 с перламутровым циферблатом и тёмно-серым кожаным ремешком',
    inStock: true,
    stockNote: 'В наличии',
    featuredRank: 9,
    defaultStrapMaterial: 'Кожа',
    isPublished: true,
    specs: {
      movement: 'Японский кварц Miyota 1L22',
      diameterMm: 34,
      thicknessMm: 6.2,
      crystal: 'Сапфировое, плоское',
      waterResistance: '3 ATM (повседневная влагозащита)',
      strapWidthMm: 16,
      caseMaterial: 'Сталь 316L, полировка',
    },
    straps: [
      {
        id: 'charcoal-calf',
        label: 'Антрацитовая кожа',
        material: 'Кожа',
        swatchHex: '#3B3D3F',
        priceDelta: 0,
      },
      {
        id: 'sand-suede',
        label: 'Песочно-серая замша',
        material: 'Кожа',
        swatchHex: '#ACA79E',
        priceDelta: 0,
      },
      {
        id: 'milan-steel',
        label: 'Тонкий миланский браслет',
        material: 'Металл',
        swatchHex: '#C9CBCD',
        priceDelta: 45,
      },
    ],
  },
];

export const COLLECTIONS: Array<'Все' | WatchCategory> = [
  'Все',
  'Мужские',
  'Женские',
  'Унисекс',
];

export const WATCH_COLLECTION_OPTIONS: WatchCategory[] = [
  'Мужские',
  'Женские',
  'Унисекс',
];

export const STRAP_FILTERS: Array<'Все' | StrapMaterial> = [
  'Все',
  'Кожа',
  'Металл',
  'Текстиль',
];

export const STRAP_MATERIAL_OPTIONS: StrapMaterial[] = [
  'Кожа',
  'Металл',
  'Текстиль',
];

export const SIZE_FILTERS: Array<{ id: CaseSizeGroup; label: string }> = [
  { id: 'all', label: 'Любой' },
  { id: 'compact', label: '34–36 мм' },
  { id: 'medium', label: '38–40 мм' },
  { id: 'large', label: '42 мм' },
];

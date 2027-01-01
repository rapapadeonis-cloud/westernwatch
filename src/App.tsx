import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  Search,
  Send,
  Settings2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import {
  COLLECTIONS,
  CaseSizeGroup,
  DEFAULT_STORE_SETTINGS,
  DEFAULT_WATCHES,
  SIZE_FILTERS,
  STRAP_FILTERS,
  SortOption,
  StoreSettings,
  StrapMaterial,
  Watch,
  WatchCategory,
  buildTelegramUrl,
  buildWatchInquiryMessage,
  formatByn,
  getWatchCategory,
  getWatchGallery,
} from './data/watches';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  testConnection,
} from './firebase';
import { Header } from './components/Header';
import { WatchImage } from './components/WatchImage';
import { WatchDetailModal } from './components/WatchDetailModal';
import { AdminPanel } from './components/AdminPanel';
import { TelegramMissingModal } from './components/TelegramMissingModal';
import { LoadingScreen } from './components/LoadingScreen';
import { Snowfall } from './components/Snowfall';

const STORE_CACHE_KEY = 'polden_store_cache_v1';
const SNOW_PREF_KEY = 'polden_winter_snow';

function readSnowPreference(): boolean {
  try {
    const raw = window.localStorage.getItem(SNOW_PREF_KEY);
    if (raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

interface StoreCache {
  settings: StoreSettings;
  watches: Watch[];
}

function readStoreCache(): StoreCache | null {
  try {
    const raw = window.localStorage.getItem(STORE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoreCache>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.settings ||
      typeof parsed.settings.brandName !== 'string' ||
      !Array.isArray(parsed.watches) ||
      parsed.watches.length === 0
    ) {
      return null;
    }
    return {
      settings: parsed.settings,
      watches: parsed.watches,
    };
  } catch {
    return null;
  }
}

function writeStoreCache(nextSettings: StoreSettings | null, nextWatches: Watch[] | null) {
  try {
    if (!nextSettings && !nextWatches) return;
    const prev = readStoreCache();
    const mergedSettings = nextSettings ?? prev?.settings;
    const mergedWatches = nextWatches ?? prev?.watches;
    if (!mergedSettings || !mergedWatches || mergedWatches.length === 0) return;
    window.localStorage.setItem(
      STORE_CACHE_KEY,
      JSON.stringify({
        settings: mergedSettings,
        watches: mergedWatches,
      })
    );
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export default function App() {
  const [initialCache] = useState<StoreCache | null>(() => readStoreCache());

  const [collectionFilter, setCollectionFilter] = useState<
    'Все' | WatchCategory
  >('Все');
  const [strapFilter, setStrapFilter] = useState<'Все' | StrapMaterial>('Все');
  const [sizeFilter, setSizeFilter] = useState<CaseSizeGroup>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [cloudWatches, setCloudWatches] = useState<Watch[]>(
    () => initialCache?.watches ?? []
  );
  const [hasCloudWatches, setHasCloudWatches] = useState(
    () => Boolean(initialCache?.watches.length)
  );
  const [settings, setSettings] = useState<StoreSettings>(
    () => initialCache?.settings ?? DEFAULT_STORE_SETTINGS
  );
  const [dataLoading, setDataLoading] = useState(() => !initialCache);
  const [initialLoaded, setInitialLoaded] = useState(() => Boolean(initialCache));
  const [loaderMounted, setLoaderMounted] = useState(() => !initialCache);

  const [selectedWatch, setSelectedWatch] = useState<Watch | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'watches' | 'settings'>('watches');
  const [tgModalOpen, setTgModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() =>
    readSnowPreference()
  );

  const toggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SNOW_PREF_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        if (nextUser.email === ADMIN_EMAIL) {
          setIsAdmin(true);
        } else {
          try {
            const marker = await getDoc(doc(db, 'admins', nextUser.uid));
            setIsAdmin(marker.exists());
          } catch {
            setIsAdmin(false);
          }
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadStoreData = useCallback(
    async (adminMode: boolean, showSkeleton = false, retryOnError = false) => {
      if (showSkeleton) {
        setDataLoading(true);
      }
      try {
        const watchesQuery = adminMode
          ? query(collection(db, 'watches'), limit(50))
          : query(
              collection(db, 'watches'),
              where('isPublished', '==', true),
              limit(50)
            );

        let [settingsResult, watchesResult] = await Promise.allSettled([
          getDoc(doc(db, 'storeSettings', 'public')),
          getDocs(watchesQuery),
        ]);

        if (
          retryOnError &&
          (settingsResult.status === 'rejected' ||
            watchesResult.status === 'rejected')
        ) {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          [settingsResult, watchesResult] = await Promise.allSettled([
            settingsResult.status === 'rejected'
              ? getDoc(doc(db, 'storeSettings', 'public'))
              : Promise.resolve(settingsResult.value),
            watchesResult.status === 'rejected'
              ? getDocs(watchesQuery)
              : Promise.resolve(watchesResult.value),
          ]);
        }

        let loadedSettings: StoreSettings | null = null;
        if (settingsResult.status === 'fulfilled') {
          const settingsSnap = settingsResult.value;
          if (settingsSnap.exists()) {
            const raw = settingsSnap.data() as Partial<StoreSettings>;
            loadedSettings = {
              brandName: raw.brandName || DEFAULT_STORE_SETTINGS.brandName,
              telegramUsername: raw.telegramUsername ?? '',
              city: raw.city || DEFAULT_STORE_SETTINGS.city,
              deliverySummary:
                raw.deliverySummary || DEFAULT_STORE_SETTINGS.deliverySummary,
              pickupAddress: raw.pickupAddress ?? '',
              workingHours: raw.workingHours ?? '',
              freeDeliveryThresholdByn:
                typeof raw.freeDeliveryThresholdByn === 'number'
                  ? raw.freeDeliveryThresholdByn
                  : DEFAULT_STORE_SETTINGS.freeDeliveryThresholdByn,
            };
            setSettings(loadedSettings);
          }
        } else {
          try {
            handleFirestoreError(
              settingsResult.reason,
              OperationType.GET,
              'storeSettings/public'
            );
          } catch {
            // Logged by handleFirestoreError; continue loading catalog gracefully
          }
        }

        let loadedPublicWatches: Watch[] | null = null;
        if (watchesResult.status === 'fulfilled') {
          const snapshot = watchesResult.value;
          if (!snapshot.empty) {
            const loaded: Watch[] = snapshot.docs.map((docSnap) => {
              const data = docSnap.data() as Omit<Watch, 'id'>;
              return {
                ...data,
                id: docSnap.id,
              };
            });
            loaded.sort((a, b) => a.featuredRank - b.featuredRank);
            setCloudWatches(loaded);
            setHasCloudWatches(true);
            loadedPublicWatches = loaded.filter((watch) => watch.isPublished);
          } else {
            setCloudWatches([]);
            setHasCloudWatches(false);
          }
        } else {
          try {
            handleFirestoreError(
              watchesResult.reason,
              OperationType.LIST,
              'watches'
            );
          } catch {
            // Logged by handleFirestoreError; fallback to starter catalog if empty
          }
        }

        if (loadedSettings || loadedPublicWatches) {
          writeStoreCache(loadedSettings, loadedPublicWatches);
        }
      } finally {
        setDataLoading(false);
        setInitialLoaded(true);
      }
    },
    []
  );

  // Start loading public settings and published catalog immediately on mount
  // without waiting for Firebase Auth to resolve.
  useEffect(() => {
    void loadStoreData(false, false, true);
  }, [loadStoreData]);

  // Once auth confirms the owner, silently load hidden/draft watches too.
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    void loadStoreData(true, false, false);
  }, [authReady, isAdmin, loadStoreData]);

  // Long safety fallback solely for fully offline / blocked networks so a
  // normal 5-8s cold load never flashes default brand name or old prices.
  useEffect(() => {
    if (initialLoaded) return;
    const fallbackTimer = window.setTimeout(() => {
      setInitialLoaded(true);
      setDataLoading(false);
    }, 15000);
    return () => window.clearTimeout(fallbackTimer);
  }, [initialLoaded]);

  useEffect(() => {
    if (!initialLoaded) return;
    const fadeTimer = window.setTimeout(() => {
      setLoaderMounted(false);
    }, 520);
    return () => window.clearTimeout(fadeTimer);
  }, [initialLoaded]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const allWatches = hasCloudWatches ? cloudWatches : DEFAULT_WATCHES;
  const visibleStoreWatches = useMemo(
    () => allWatches.filter((watch) => watch.isPublished),
    [allWatches]
  );

  const filteredWatches = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const matches = visibleStoreWatches.filter((watch) => {
      if (
        collectionFilter !== 'Все' &&
        getWatchCategory(watch) !== collectionFilter
      ) {
        return false;
      }

      if (strapFilter !== 'Все') {
        const hasStrap = watch.straps.some(
          (strap) => strap.material === strapFilter
        );
        if (!hasStrap) return false;
      }

      if (sizeFilter === 'compact' && watch.specs.diameterMm > 36) return false;
      if (
        sizeFilter === 'medium' &&
        (watch.specs.diameterMm < 38 || watch.specs.diameterMm > 40)
      ) {
        return false;
      }
      if (sizeFilter === 'large' && watch.specs.diameterMm < 42) return false;

      if (normalizedQuery) {
        const haystack = [
          watch.name,
          getWatchCategory(watch),
          watch.sku,
          watch.shortNote,
          watch.specs.caseMaterial,
          ...watch.straps.map((strap) => strap.label),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'price-asc') return a.basePriceByn - b.basePriceByn;
      if (sortBy === 'price-desc') return b.basePriceByn - a.basePriceByn;
      return a.featuredRank - b.featuredRank;
    });
  }, [
    visibleStoreWatches,
    collectionFilter,
    strapFilter,
    sizeFilter,
    sortBy,
    searchQuery,
  ]);

  const hasActiveFilters =
    collectionFilter !== 'Все' ||
    strapFilter !== 'Все' ||
    sizeFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    sortBy !== 'popular';

  const resetFilters = () => {
    setCollectionFilter('Все');
    setStrapFilter('Все');
    setSizeFilter('all');
    setSortBy('popular');
    setSearchQuery('');
  };

  const openAdmin = (targetTab: 'watches' | 'settings' = 'watches') => {
    setAdminTab(targetTab);
    setAdminOpen(true);
  };

  const flagship = visibleStoreWatches[0] ?? DEFAULT_WATCHES[0];
  const minPriceByn = visibleStoreWatches.length
    ? Math.min(...visibleStoreWatches.map((w) => w.basePriceByn))
    : 420;
  const generalTelegramUrl = buildTelegramUrl(
    settings.telegramUsername,
    `Здравствуйте! Подскажите, пожалуйста, по наличию часов и доставке по г. ${settings.city}.`
  );

  const getCountWord = (count: number) => {
    if (count === 1) return 'модель';
    if (count >= 2 && count <= 4) return 'модели';
    return 'моделей';
  };

  return (
    <div id="top" className="min-h-screen bg-white text-[#141413]">
      {loaderMounted && <LoadingScreen visible={!initialLoaded} />}
      {initialLoaded && (
        <>
          <Snowfall active={snowEnabled} />
          <Header
            brandName={settings.brandName}
            city={settings.city}
            telegramUsername={settings.telegramUsername}
            snowEnabled={snowEnabled}
            onToggleSnow={toggleSnow}
            onTelegramUnconfigured={() => setTgModalOpen(true)}
            onSelectCollectionShortcut={() => setCollectionFilter('Все')}
          />

          <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-[1240px] px-5 pt-12 pb-16 sm:px-8 sm:pt-16 sm:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-5">
              <div className="flex items-center gap-3 text-[13px] text-[#6b6b68]">
                <span
                  aria-hidden="true"
                  className="inline-block h-px w-7 bg-[#b89862]"
                />
                <span>{settings.city} · Новогодняя подборка</span>
              </div>
              <h1 className="mt-4 font-display text-[clamp(2.65rem,4.8vw,4.25rem)] font-normal leading-[1.06] tracking-[-0.01em] text-[#141413]">
                Классика в подарок к Новому году
              </h1>
              <p className="mt-6 max-w-md text-[15px] leading-[1.65] text-[#4a4d52]">
                Наручные часы на стальных, миланских и двухцветных браслетах:
                римские цифры, календарь дня и даты, индикатор дня и ночи и
                выразительные циферблаты. Цены в белорусских рублях, заказ и
                примерка через Telegram в г. {settings.city}.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <a
                  href="#catalog"
                  className="inline-flex min-h-[48px] items-center justify-center bg-[#1b342b] px-7 py-3 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#25463a] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b342b] focus-visible:ring-offset-2"
                >
                  Смотреть каталог
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedWatch(flagship)}
                  className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-medium text-[#1b342b] transition-colors hover:text-[#25463a] hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>О модели {flagship.name}</span>
                  <ArrowDown
                    className="h-4 w-4 -rotate-90 stroke-[1.5]"
                    aria-hidden="true"
                  />
                </button>
              </div>
              <dl className="mt-12 grid grid-cols-3 gap-6 border-t border-[#dde4e1] pt-6">
                <div>
                  <dt className="text-[12px] text-[#6b6b68]">Корпус</dt>
                  <dd className="mt-1 text-[15px] font-medium tabular-nums text-[#141413]">
                    34–42 мм
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#6b6b68]">От</dt>
                  <dd className="mt-1 text-[15px] font-medium tabular-nums text-[#141413]">
                    {formatByn(minPriceByn)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] text-[#6b6b68]">Доставка</dt>
                  <dd className="mt-1 text-[15px] font-medium text-[#141413]">
                    {settings.city}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7">
              <button
                type="button"
                onClick={() => setSelectedWatch(flagship)}
                className="group relative block h-full min-h-[340px] w-full overflow-hidden bg-[#f3f3f1] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-4"
                aria-label={`Открыть карточку ${flagship.name}`}
              >
                <WatchImage
                  src={flagship.image}
                  alt={flagship.imageAlt}
                  title={flagship.name}
                  priority
                  className="aspect-[4/3] h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.02] lg:aspect-auto"
                />
              </button>
            </div>
          </div>
        </section>

        {/* Catalog Section */}
        <section
          id="catalog"
          className="scroll-mt-20 border-t border-[#e5e5e2] bg-white py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="font-display text-[clamp(2rem,3.4vw,2.75rem)] font-normal leading-tight text-[#141413]">
                  Каталог часов
                </h2>
                <p className="mt-2 text-[14px] text-[#6b6b68]">
                  Выберите модель и напишите в Telegram, чтобы уточнить наличие
                  и договориться о примерке в г. {settings.city}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openAdmin('watches')}
                    className="inline-flex min-h-[38px] items-center gap-2 border border-[#141413] px-3.5 py-1.5 text-[13px] font-medium text-[#141413] transition-colors hover:bg-[#141413] hover:text-white whitespace-nowrap"
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Добавить или изменить часы</span>
                  </button>
                )}
                <p className="text-[13px] tabular-nums text-[#6b6b68]">
                  Показано: {filteredWatches.length}{' '}
                  {getCountWord(filteredWatches.length)}
                </p>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="mt-8 border-y border-[#e5e5e2] py-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div
                  role="tablist"
                  aria-label="Фильтр по категории"
                  className="flex items-center gap-1 overflow-x-auto bg-[#f3f3f1] p-1"
                >
                  {COLLECTIONS.map((entry) => {
                    const active = collectionFilter === entry;
                    return (
                      <button
                        key={entry}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setCollectionFilter(entry)}
                        className={`min-h-[38px] px-3.5 py-1.5 text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                          active
                            ? 'bg-white text-[#141413]'
                            : 'text-[#6b6b68] hover:text-[#141413]'
                        }`}
                      >
                        {entry}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative flex-1 lg:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-[#6b6b68]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Поиск модели или артикула"
                      aria-label="Поиск по каталогу"
                      className="h-10 w-full border border-[#e5e5e2] bg-white pl-9 pr-3 text-[13px] text-[#141413] placeholder:text-[#9a9a95] focus:border-[#141413] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    aria-expanded={mobileFiltersOpen}
                    className="inline-flex h-10 items-center gap-2 border border-[#e5e5e2] px-3.5 text-[13px] font-medium text-[#141413] whitespace-nowrap shrink-0 lg:hidden"
                  >
                    <SlidersHorizontal
                      className="h-4 w-4 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <span>Фильтры</span>
                  </button>
                </div>
              </div>

              <div
                className={`mt-4 flex-col gap-4 border-t border-[#efefe9] pt-4 lg:flex lg:flex-row lg:items-center lg:justify-between ${
                  mobileFiltersOpen ? 'flex' : 'hidden lg:flex'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#6b6b68]">Ремешок:</span>
                    {STRAP_FILTERS.map((material) => {
                      const active = strapFilter === material;
                      return (
                        <button
                          key={material}
                          type="button"
                          onClick={() => setStrapFilter(material)}
                          className={`min-h-[34px] px-2.5 py-1 transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#1b342b] text-white'
                              : 'text-[#4a4d52] hover:bg-[#f6f8f7] hover:text-[#1b342b]'
                          }`}
                        >
                          {material}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#6b6b68]">Диаметр:</span>
                    {SIZE_FILTERS.map((size) => {
                      const active = sizeFilter === size.id;
                      return (
                        <button
                          key={size.id}
                          type="button"
                          onClick={() => setSizeFilter(size.id)}
                          className={`min-h-[34px] px-2.5 py-1 tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#1b342b] text-white'
                              : 'text-[#4a4d52] hover:bg-[#f6f8f7] hover:text-[#1b342b]'
                          }`}
                        >
                          {size.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-5 lg:justify-end">
                  <label className="flex items-center gap-2 text-[13px] text-[#6b6b68]">
                    <span className="whitespace-nowrap">Сортировка:</span>
                    <select
                      value={sortBy}
                      onChange={(event) =>
                        setSortBy(event.target.value as SortOption)
                      }
                      className="h-9 border border-[#e5e5e2] bg-white px-2.5 text-[13px] text-[#141413] focus:border-[#141413] focus:outline-none"
                    >
                      <option value="popular">По популярности</option>
                      <option value="price-asc">Сначала дешевле</option>
                      <option value="price-desc">Сначала дороже</option>
                    </select>
                  </label>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex min-h-[34px] items-center gap-1 text-[13px] text-[#6b6b68] transition-colors hover:text-[#141413] whitespace-nowrap shrink-0"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Сбросить</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Product Grid */}
            {dataLoading ? (
              <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((slot) => (
                  <div key={slot} className="animate-pulse">
                    <div className="aspect-[4/3] w-full bg-[#f3f3f1]" />
                    <div className="mt-4 h-3 w-28 bg-[#f3f3f1]" />
                    <div className="mt-2 h-5 w-44 bg-[#f3f3f1]" />
                    <div className="mt-2 h-3 w-36 bg-[#f3f3f1]" />
                  </div>
                ))}
              </div>
            ) : filteredWatches.length === 0 ? (
              <div className="my-16 flex flex-col items-center justify-center border border-[#dde4e1] bg-[#f6f8f7] px-6 py-16 text-center">
                <p className="font-display text-3xl text-[#141413]">
                  По вашим параметрам ничего не найдено
                </p>
                <p className="mt-2 max-w-md text-[14px] text-[#6b6b68]">
                  Попробуйте выбрать другой материал ремешка, диаметр корпуса
                  или сбросить активные фильтры.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-6 min-h-[44px] bg-[#1b342b] px-6 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#25463a]"
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {filteredWatches.map((watch) => {
                  const cardTelegramUrl = buildTelegramUrl(
                    settings.telegramUsername,
                    buildWatchInquiryMessage(watch)
                  );
                  const photoCount = getWatchGallery(watch).length;
                  return (
                    <article
                      key={watch.id}
                      className="group flex flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedWatch(watch)}
                        className="block w-full overflow-hidden bg-[#f3f3f1] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-4"
                        aria-label={`Подробнее о часах ${watch.name}`}
                      >
                        <WatchImage
                          src={watch.image}
                          alt={watch.imageAlt}
                          title={watch.name}
                          className="aspect-[4/3] w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                        />
                      </button>

                      <div className="mt-4 flex flex-1 flex-col">
                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#6b6b68]">
                          <span>{getWatchCategory(watch)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {watch.specs.diameterMm} мм
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{watch.defaultStrapMaterial}</span>
                          {photoCount > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {photoCount} фото
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-1.5 flex items-baseline justify-between gap-4">
                          <h3 className="text-[17px] font-semibold text-[#141413]">
                            <button
                              type="button"
                              onClick={() => setSelectedWatch(watch)}
                              className="text-left transition-colors hover:text-[#4a4d52] focus-visible:outline-none focus-visible:underline"
                            >
                              {watch.name}
                            </button>
                          </h3>
                          <span className="text-[15px] font-medium tabular-nums text-[#141413] whitespace-nowrap shrink-0">
                            {formatByn(watch.basePriceByn)}
                          </span>
                        </div>

                        <p className="mt-1 text-[13px] text-[#6b6b68]">
                          {watch.shortNote}
                        </p>

                        <div className="mt-4 flex items-center gap-4 border-t border-[#efefe9] pt-3.5">
                          {cardTelegramUrl ? (
                            <a
                              href={cardTelegramUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[38px] items-center gap-1.5 bg-[#1b342b] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#25463a] whitespace-nowrap shrink-0"
                            >
                              <Send
                                className="h-3.5 w-3.5 stroke-[1.75]"
                                aria-hidden="true"
                              />
                              <span>Написать в Telegram</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setTgModalOpen(true)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 bg-[#1b342b] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#25463a] whitespace-nowrap shrink-0"
                            >
                              <Send
                                className="h-3.5 w-3.5 stroke-[1.75]"
                                aria-hidden="true"
                              />
                              <span>Написать в Telegram</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedWatch(watch)}
                            className="min-h-[38px] text-[13px] font-medium text-[#4a4d52] transition-colors hover:text-[#141413] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                          >
                            Подробнее
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Craftsmanship & Delivery Section */}
        <section
          id="about"
          className="scroll-mt-20 border-t border-[#dde4e1] bg-[#f6f8f7] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-[clamp(2rem,3.2vw,2.65rem)] font-normal leading-tight text-[#141413]">
                  Детали, которые заметны вживую
                </h2>
              </div>
              <div className="lg:col-span-7">
                <p className="max-w-2xl text-[15px] leading-[1.7] text-[#4a4d52]">
                  В каталоге собраны выразительные классические и повседневные
                  часы — от сдержанных серебристых и светлых циферблатов до
                  двухцветных моделей с тёмным оформлением. Надёжные стальные и
                  миланские браслеты и продуманные акценты одинаково хорошо
                  смотрятся и с рубашкой, и в повседневном образе.
                </p>
              </div>
            </div>

            <div
              id="delivery"
              className="mt-14 grid scroll-mt-24 grid-cols-1 gap-8 border-t border-[#dde4e1] pt-10 md:grid-cols-3 md:gap-12"
            >
              <div>
                <h3 className="text-[15px] font-semibold text-[#141413]">
                  01. Механизм и оформление
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6b6b68]">
                  Кварцевые механизмы, прочное минеральное стекло, стальные
                  корпуса и браслеты с удобной застёжкой. В моделях встречаются
                  календарь дня и даты, римские цифры и индикатор дня и ночи.
                </p>
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-[#141413]">
                  02. Доставка: {settings.city}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6b6b68]">
                  {settings.deliverySummary}
                  {settings.pickupAddress && (
                    <span className="mt-1 block text-[13px] text-[#4a4d52]">
                      {settings.pickupAddress}
                    </span>
                  )}
                </p>
              </div>
              <div>
                <h3 className="text-[15px] font-semibold text-[#141413]">
                  03. Заказ и оплата
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6b6b68]">
                  Напишите в Telegram — подскажу наличие, при необходимости
                  пришлю дополнительные фото или видео и договоримся о встрече и
                  примерке. Оплата при получении картой или наличными.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#e5e5e2] bg-white py-12">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-display text-2xl tracking-[0.14em] text-[#141413]">
              {settings.brandName}
            </p>
            <p className="mt-1.5 text-[13px] text-[#6b6b68]">
              {settings.city}
              {settings.workingHours ? ` · ${settings.workingHours}` : ''}
              {settings.telegramUsername
                ? ` · @${settings.telegramUsername}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[13px] text-[#4a4d52]">
            <a href="#catalog" className="hover:text-[#141413]">
              Каталог
            </a>
            <a href="#about" className="hover:text-[#141413]">
              О бренде
            </a>
            <a href="#delivery" className="hover:text-[#141413]">
              Доставка
            </a>
            {generalTelegramUrl ? (
              <a
                href={generalTelegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#141413]"
              >
                Telegram
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setTgModalOpen(true)}
                className="hover:text-[#141413]"
              >
                Telegram
              </button>
            )}
            <button
              type="button"
              onClick={() => openAdmin('watches')}
              className="text-[#6b6b68] hover:text-[#141413]"
            >
              Управление магазином
            </button>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-[1240px] flex-col gap-2 border-t border-[#dde4e1] px-5 pt-6 text-[12px] text-[#6b6b68] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>
            © 2027 {settings.brandName}. {settings.city}. Все цены указаны в
            белорусских рублях (BYN).
          </span>
          <span className="text-[#1b342b]">
            С Новым годом и тёплых праздников
          </span>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] border border-[#141413] bg-white px-5 py-3.5 text-[13px] font-medium text-[#141413] shadow-sm"
        >
          {toast}
        </div>
      )}

      {/* Detail Modal */}
      <WatchDetailModal
        watch={selectedWatch}
        settings={settings}
        onClose={() => setSelectedWatch(null)}
        onTelegramUnconfigured={() => {
          setSelectedWatch(null);
          setTgModalOpen(true);
        }}
      />

      {/* Telegram Not Set Modal */}
      <TelegramMissingModal
        open={tgModalOpen}
        isAdmin={isAdmin}
        onClose={() => setTgModalOpen(false)}
        onOpenAdminSettings={() => openAdmin('settings')}
      />

          {/* Owner Admin Panel */}
          <AdminPanel
            open={adminOpen}
            initialTab={adminTab}
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            watches={allWatches}
            hasCloudWatches={hasCloudWatches}
            settings={settings}
            onClose={() => setAdminOpen(false)}
            onRefreshData={() => loadStoreData(isAdmin)}
            onNotify={(message) => setToast(message)}
          />
        </>
      )}
    </div>
  );
}

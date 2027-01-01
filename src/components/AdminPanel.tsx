import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BENDIAN_TEMPLATE_WATCH,
  BINDLEY_TEMPLATE_WATCH,
  DOC_ID_REGEX,
  HEX_COLOR_REGEX,
  IMAGE_URL_REGEX,
  LANWEINS_TEMPLATE_WATCH,
  STRAP_MATERIAL_OPTIONS,
  STUDIO_IMAGE_PRESETS,
  StoreSettings,
  StrapMaterial,
  StrapVariant,
  TELEGRAM_USERNAME_REGEX,
  WATCH_COLLECTION_OPTIONS,
  Watch,
  WatchCategory,
  buildTelegramUrl,
  formatByn,
  getWatchCategory,
  normalizeTelegramUsername,
  resolveAssetUrl,
} from '../data/watches';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import { WatchImage } from './WatchImage';

interface AdminPanelProps {
  open: boolean;
  initialTab?: 'watches' | 'settings';
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  watches: Watch[];
  hasCloudWatches: boolean;
  settings: StoreSettings;
  onClose: () => void;
  onRefreshData: () => Promise<void>;
  onNotify: (message: string) => void;
}

interface WatchFormState {
  id: string;
  isEditing: boolean;
  sku: string;
  name: string;
  collection: WatchCategory;
  basePriceByn: string;
  shortNote: string;
  description: string;
  image: string;
  imageAlt: string;
  galleryImages: string[];
  inStock: boolean;
  stockNote: string;
  featuredRank: string;
  defaultStrapMaterial: StrapMaterial;
  isPublished: boolean;
  movement: string;
  diameterMm: string;
  thicknessMm: string;
  crystal: string;
  waterResistance: string;
  strapWidthMm: string;
  caseMaterial: string;
  straps: StrapVariant[];
}

function makeSlugId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return base ? `${base}-${suffix}` : `watch-${Date.now()}`;
}

function createEmptyWatchForm(nextRank: number): WatchFormState {
  return {
    id: `watch-${Date.now()}`,
    isEditing: false,
    sku: `PL-${Math.floor(1000 + Math.random() * 8999)}`,
    name: '',
    collection: 'Мужские',
    basePriceByn: '450',
    shortNote: 'Серебристый циферблат · стальной браслет · 40 мм',
    description: '',
    image: STUDIO_IMAGE_PRESETS[0].url,
    imageAlt: '',
    galleryImages: [],
    inStock: true,
    stockNote: 'В наличии',
    featuredRank: String(nextRank),
    defaultStrapMaterial: 'Металл',
    isPublished: true,
    movement: 'Кварцевый механизм',
    diameterMm: '40',
    thicknessMm: '8.5',
    crystal: 'Минеральное стекло',
    waterResistance: '3 ATM',
    strapWidthMm: '20',
    caseMaterial: 'Нержавеющая сталь',
    straps: [
      {
        id: 'strap-1',
        label: 'Чёрная гладкая кожа',
        material: 'Кожа',
        swatchHex: '#1C1C1B',
        priceDelta: 0,
      },
    ],
  };
}

function watchToForm(watch: Watch): WatchFormState {
  return {
    id: watch.id,
    isEditing: true,
    sku: watch.sku,
    name: watch.name,
    collection: getWatchCategory(watch),
    basePriceByn: String(watch.basePriceByn),
    shortNote: watch.shortNote,
    description: watch.description,
    image: watch.image,
    imageAlt: watch.imageAlt,
    galleryImages: [...(watch.galleryImages ?? [])],
    inStock: watch.inStock,
    stockNote: watch.stockNote,
    featuredRank: String(watch.featuredRank),
    defaultStrapMaterial: watch.defaultStrapMaterial,
    isPublished: watch.isPublished,
    movement: watch.specs.movement,
    diameterMm: String(watch.specs.diameterMm),
    thicknessMm: String(watch.specs.thicknessMm),
    crystal: watch.specs.crystal,
    waterResistance: watch.specs.waterResistance,
    strapWidthMm: String(watch.specs.strapWidthMm),
    caseMaterial: watch.specs.caseMaterial,
    straps: watch.straps.map((s) => ({ ...s })),
  };
}

export function AdminPanel({
  open,
  initialTab = 'watches',
  user,
  authReady,
  isAdmin,
  watches,
  hasCloudWatches,
  settings,
  onClose,
  onRefreshData,
  onNotify,
}: AdminPanelProps) {
  const [tab, setTab] = useState<'watches' | 'settings'>(initialTab);
  const [editingForm, setEditingForm] = useState<WatchFormState | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const [brandName, setBrandName] = useState(settings.brandName);
  const [telegramInput, setTelegramInput] = useState(settings.telegramUsername);
  const [city, setCity] = useState(settings.city);
  const [deliverySummary, setDeliverySummary] = useState(
    settings.deliverySummary
  );
  const [pickupAddress, setPickupAddress] = useState(settings.pickupAddress);
  const [workingHours, setWorkingHours] = useState(settings.workingHours);
  const [threshold, setThreshold] = useState(
    String(settings.freeDeliveryThresholdByn)
  );
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setFormError('');
      setSettingsError('');
      setSettingsSaved(false);
      setConfirmDeleteId(null);
      setEditingForm(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    setBrandName(settings.brandName);
    setTelegramInput(settings.telegramUsername);
    setCity(settings.city);
    setDeliverySummary(settings.deliverySummary);
    setPickupAddress(settings.pickupAddress);
    setWorkingHours(settings.workingHours);
    setThreshold(String(settings.freeDeliveryThresholdByn));
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSignIn = async () => {
    setAuthBusy(true);
    setFormError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Google Sign-In failed:', error);
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/unauthorized-domain') {
        setFormError(
          `Домен «${window.location.hostname}» не добавлен в разрешённые домены Firebase Authentication (Authentication → Settings → Authorized domains).`
        );
      } else if (code === 'auth/popup-blocked') {
        setFormError(
          'Браузер заблокировал всплывающее окно входа Google. Разрешите всплывающие окна для этого сайта и повторите попытку.'
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setFormError('Окно входа было закрыто. Нажмите кнопку ещё раз.');
      } else if (code === 'auth/network-request-failed') {
        setFormError(
          'Нет связи с сервисами Google. Проверьте интернет или VPN.'
        );
      } else {
        setFormError(
          `Не удалось войти через Google${code ? ` (${code})` : ''}. Попробуйте ещё раз.`
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setEditingForm(null);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSeedBaseWatches = async () => {
    if (!user || !isAdmin) return;
    setSaving(true);
    setFormError('');
    try {
      await Promise.all(
        watches.map(async (item) => {
          const watchDocRef = doc(db, 'watches', item.id);
          await setDoc(watchDocRef, {
            sku: item.sku,
            name: item.name,
            collection: item.collection,
            basePriceByn: item.basePriceByn,
            shortNote: item.shortNote,
            description: item.description,
            image: item.image,
            imageAlt: item.imageAlt,
            ...(item.galleryImages && item.galleryImages.length > 0
              ? { galleryImages: item.galleryImages.slice(0, 7) }
              : {}),
            inStock: item.inStock,
            stockNote: item.stockNote,
            featuredRank: item.featuredRank,
            defaultStrapMaterial: item.defaultStrapMaterial,
            specs: item.specs,
            straps: item.straps,
            isPublished: item.isPublished,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        })
      );
      await onRefreshData();
      onNotify('Базовые модели перенесены в базу магазина');
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : String(error);
      setFormError(`Не удалось сохранить в базу: ${msg}`);
      try {
        handleFirestoreError(error, OperationType.WRITE, 'watches');
      } catch {
        // Logged by handleFirestoreError; surfaced visibly in formError above
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWatch = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingForm || !user || !isAdmin) return;

    const name = editingForm.name.trim().slice(0, 80);
    const sku = editingForm.sku.trim().slice(0, 40);
    const shortNote = editingForm.shortNote.trim().slice(0, 120);
    const description = editingForm.description.trim().slice(0, 1500);
    const image = editingForm.image.trim().slice(0, 500);
    const imageAlt = (
      editingForm.imageAlt.trim() || `Наручные часы ${name}`
    ).slice(0, 200);
    const stockNote = editingForm.stockNote.trim().slice(0, 60);
    const basePriceByn = Math.round(Number(editingForm.basePriceByn));
    const featuredRank = Math.max(
      0,
      Math.min(10000, Math.round(Number(editingForm.featuredRank) || 0))
    );
    const diameterMm = Number(editingForm.diameterMm);
    const thicknessMm = Number(editingForm.thicknessMm);
    const strapWidthMm = Number(editingForm.strapWidthMm);

    if (!name) {
      setFormError('Укажите название модели.');
      return;
    }
    if (!sku) {
      setFormError('Укажите артикул (SKU).');
      return;
    }
    if (!Number.isFinite(basePriceByn) || basePriceByn < 1 || basePriceByn > 100000) {
      setFormError('Цена должна быть от 1 до 100 000 BYN.');
      return;
    }
    if (!shortNote) {
      setFormError('Добавьте краткую подпись для карточки.');
      return;
    }
    if (!description) {
      setFormError('Добавьте описание модели.');
      return;
    }
    if (!IMAGE_URL_REGEX.test(image)) {
      setFormError('Ссылка на фото должна начинаться с https:// или /.');
      return;
    }
    if (!Number.isFinite(diameterMm) || diameterMm < 20 || diameterMm > 60) {
      setFormError('Диаметр должен быть от 20 до 60 мм.');
      return;
    }
    if (!Number.isFinite(thicknessMm) || thicknessMm < 2 || thicknessMm > 25) {
      setFormError('Толщина должна быть от 2 до 25 мм.');
      return;
    }
    if (!Number.isFinite(strapWidthMm) || strapWidthMm < 8 || strapWidthMm > 32) {
      setFormError('Ширина ремешка должна быть от 8 до 32 мм.');
      return;
    }
    if (editingForm.straps.length === 0) {
      setFormError('Добавьте хотя бы один вариант ремешка.');
      return;
    }

    const sanitizedStraps: StrapVariant[] = editingForm.straps
      .slice(0, 8)
      .map((strap, index) => ({
        id: DOC_ID_REGEX.test(strap.id) ? strap.id : `strap-${index + 1}`,
        label: (strap.label.trim() || `Ремешок ${index + 1}`).slice(0, 80),
        material: strap.material,
        swatchHex: HEX_COLOR_REGEX.test(strap.swatchHex)
          ? strap.swatchHex
          : '#1C1C1B',
        priceDelta: Math.max(
          -5000,
          Math.min(5000, Math.round(Number(strap.priceDelta) || 0))
        ),
      }));

    const specs = {
      movement: (editingForm.movement.trim() || 'Кварцевый механизм').slice(0, 100),
      diameterMm,
      thicknessMm,
      crystal: (editingForm.crystal.trim() || 'Минеральное стекло').slice(0, 100),
      waterResistance: (editingForm.waterResistance.trim() || '3 ATM').slice(
        0,
        100
      ),
      strapWidthMm,
      caseMaterial: (editingForm.caseMaterial.trim() || 'Нержавеющая сталь').slice(
        0,
        100
      ),
    };

    const sanitizedGallery = editingForm.galleryImages
      .map((url) => url.trim().slice(0, 500))
      .filter((url) => url.length > 0 && url !== image);

    for (const url of sanitizedGallery) {
      if (!IMAGE_URL_REGEX.test(url)) {
        setFormError(
          'Каждая ссылка в галерее должна начинаться с https:// или /.'
        );
        return;
      }
    }

    const payloadBase = {
      sku,
      name,
      collection: editingForm.collection,
      basePriceByn,
      shortNote,
      description,
      image,
      imageAlt,
      galleryImages: Array.from(new Set(sanitizedGallery)).slice(0, 7),
      inStock: editingForm.inStock,
      stockNote,
      featuredRank,
      defaultStrapMaterial: editingForm.defaultStrapMaterial,
      specs,
      straps: sanitizedStraps,
      isPublished: editingForm.isPublished,
      updatedAt: serverTimestamp(),
    };

    const docId = editingForm.isEditing
      ? editingForm.id
      : DOC_ID_REGEX.test(editingForm.id)
      ? editingForm.id
      : makeSlugId(name);

    setSaving(true);
    setFormError('');
    try {
      const watchRef = doc(db, 'watches', docId);
      if (editingForm.isEditing && hasCloudWatches) {
        await updateDoc(watchRef, payloadBase);
        onNotify(`Модель «${name}» обновлена`);
      } else if (!hasCloudWatches) {
        // Keep all starter models when the owner edits or adds for the first time
        const editedOrNewWatch = {
          ...payloadBase,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
        };
        const matchedExisting = watches.some((item) => item.id === docId);
        await Promise.all(
          watches.map(async (item) => {
            const targetRef = doc(db, 'watches', item.id);
            if (item.id === docId) {
              await setDoc(targetRef, editedOrNewWatch);
            } else {
              await setDoc(targetRef, {
                sku: item.sku,
                name: item.name,
                collection: item.collection,
                basePriceByn: item.basePriceByn,
                shortNote: item.shortNote,
                description: item.description,
                image: item.image,
                imageAlt: item.imageAlt,
                ...(item.galleryImages && item.galleryImages.length > 0
                  ? { galleryImages: item.galleryImages.slice(0, 7) }
                  : {}),
                inStock: item.inStock,
                stockNote: item.stockNote,
                featuredRank: item.featuredRank,
                defaultStrapMaterial: item.defaultStrapMaterial,
                specs: item.specs,
                straps: item.straps,
                isPublished: item.isPublished,
                ownerId: user.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          })
        );
        if (!matchedExisting) {
          await setDoc(watchRef, editedOrNewWatch);
        }
        onNotify(
          editingForm.isEditing
            ? `Модель «${name}» обновлена`
            : `Модель «${name}» добавлена в каталог`
        );
      } else {
        await setDoc(watchRef, {
          ...payloadBase,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
        });
        onNotify(`Модель «${name}» добавлена в каталог`);
      }
      await onRefreshData();
      setEditingForm(null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setFormError(`Не удалось сохранить модель: ${msg}`);
      try {
        handleFirestoreError(
          error,
          editingForm.isEditing ? OperationType.UPDATE : OperationType.CREATE,
          `watches/${docId}`
        );
      } catch {
        // Logged by handleFirestoreError; surfaced visibly in formError above
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWatch = async (watchId: string) => {
    if (!user || !isAdmin || !hasCloudWatches) return;
    setSaving(true);
    setFormError('');
    try {
      await deleteDoc(doc(db, 'watches', watchId));
      setConfirmDeleteId(null);
      await onRefreshData();
      onNotify('Модель удалена из каталога');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setFormError(`Не удалось удалить модель: ${msg}`);
      try {
        handleFirestoreError(error, OperationType.DELETE, `watches/${watchId}`);
      } catch {
        // Logged by handleFirestoreError; surfaced visibly in formError above
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !isAdmin) return;

    const cleanBrand = brandName.trim().slice(0, 60);
    const cleanTelegram = normalizeTelegramUsername(telegramInput).slice(0, 64);
    const cleanCity = city.trim().slice(0, 60);
    const cleanDelivery = deliverySummary.trim().slice(0, 300);
    const cleanPickup = pickupAddress.trim().slice(0, 200);
    const cleanHours = workingHours.trim().slice(0, 100);
    const cleanThreshold = Math.max(
      0,
      Math.min(100000, Math.round(Number(threshold) || 0))
    );

    if (!cleanBrand) {
      setSettingsError('Укажите название магазина.');
      return;
    }
    if (!TELEGRAM_USERNAME_REGEX.test(cleanTelegram)) {
      setSettingsError(
        'Ник Telegram может содержать только латинские буквы, цифры и _.'
      );
      return;
    }
    if (!cleanCity) {
      setSettingsError('Укажите город доставки.');
      return;
    }
    if (!cleanDelivery) {
      setSettingsError('Добавьте краткое описание условий доставки.');
      return;
    }

    setSaving(true);
    setSettingsError('');
    setSettingsSaved(false);
    try {
      const settingsRef = doc(db, 'storeSettings', 'public');
      await setDoc(settingsRef, {
        brandName: cleanBrand,
        telegramUsername: cleanTelegram,
        city: cleanCity,
        deliverySummary: cleanDelivery,
        pickupAddress: cleanPickup,
        workingHours: cleanHours,
        freeDeliveryThresholdByn: cleanThreshold,
        ownerId: user.uid,
        updatedAt: serverTimestamp(),
      });
      await onRefreshData();
      setTelegramInput(cleanTelegram);
      setSettingsSaved(true);
      onNotify('Настройки Telegram и доставки сохранены');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setSettingsError(`Не удалось сохранить настройки: ${msg}`);
      try {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          'storeSettings/public'
        );
      } catch {
        // Logged by handleFirestoreError; surfaced visibly in settingsError above
      }
    } finally {
      setSaving(false);
    }
  };

  const addStrapRow = () => {
    if (!editingForm || editingForm.straps.length >= 8) return;
    setEditingForm({
      ...editingForm,
      straps: [
        ...editingForm.straps,
        {
          id: `strap-${Date.now().toString(36)}`,
          label: 'Новый ремешок',
          material: 'Кожа',
          swatchHex: '#63686E',
          priceDelta: 0,
        },
      ],
    });
  };

  const updateStrapRow = (index: number, patch: Partial<StrapVariant>) => {
    if (!editingForm) return;
    setEditingForm({
      ...editingForm,
      straps: editingForm.straps.map((strap, idx) =>
        idx === index ? { ...strap, ...patch } : strap
      ),
    });
  };

  const removeStrapRow = (index: number) => {
    if (!editingForm || editingForm.straps.length <= 1) return;
    setEditingForm({
      ...editingForm,
      straps: editingForm.straps.filter((_, idx) => idx !== index),
    });
  };

  const previewTelegramUrl = buildTelegramUrl(telegramInput);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Управление магазином"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-[720px] flex-col bg-white"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#e5e5e2] px-6">
          <div>
            <h2 className="font-display text-2xl font-normal text-[#141413]">
              Управление магазином
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authBusy}
                className="inline-flex h-9 items-center gap-1.5 border border-[#e5e5e2] px-3 text-[12px] text-[#4a4d52] hover:border-[#141413] hover:text-[#141413]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Выйти</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть панель управления"
              className="flex h-10 w-10 items-center justify-center text-[#141413] hover:bg-[#f3f3f1]"
            >
              <X className="h-5 w-5 stroke-[1.5]" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!authReady ? (
            <p className="py-12 text-center text-[14px] text-[#6b6b68]">
              Проверяем вход…
            </p>
          ) : !user ? (
            <div className="flex flex-col items-start py-12">
              <h3 className="font-display text-3xl text-[#141413]">
                Вход для владельца магазина
              </h3>
              <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[#6b6b68]">
                Войдите через Google-аккаунт владельца, чтобы добавлять и
                редактировать часы, характеристики, ремешки, а также указать ваш
                Telegram и условия доставки по Волковыску.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authBusy}
                className="mt-6 min-h-[46px] bg-[#141413] px-6 py-3 text-[14px] font-medium text-white transition-colors hover:bg-[#2b2b29] disabled:opacity-60"
              >
                {authBusy ? 'Открываем окно входа…' : 'Войти через Google'}
              </button>
              {formError && (
                <p className="mt-4 text-[13px] text-[#7a2323]">{formError}</p>
              )}
            </div>
          ) : !isAdmin ? (
            <div className="flex flex-col items-start py-12">
              <h3 className="font-display text-3xl text-[#141413]">
                Нет доступа к редактированию
              </h3>
              <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[#6b6b68]">
                Вы вошли как <span className="text-[#141413]">{user.email}</span>
                . Редактировать каталог и настройки Telegram может только
                владелец магазина.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-6 min-h-[44px] border border-[#141413] px-5 py-2.5 text-[13px] font-medium text-[#141413] hover:bg-[#f3f3f1]"
              >
                Сменить аккаунт
              </button>
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Разделы управления"
                className="mb-6 flex items-center gap-1 bg-[#f3f3f1] p-1"
              >
                <button
                  role="tab"
                  aria-selected={tab === 'watches'}
                  type="button"
                  onClick={() => {
                    setTab('watches');
                    setEditingForm(null);
                  }}
                  className={`flex-1 min-h-[40px] px-4 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    tab === 'watches'
                      ? 'bg-white text-[#141413]'
                      : 'text-[#6b6b68] hover:text-[#141413]'
                  }`}
                >
                  Часы ({watches.length})
                </button>
                <button
                  role="tab"
                  aria-selected={tab === 'settings'}
                  type="button"
                  onClick={() => {
                    setTab('settings');
                    setEditingForm(null);
                  }}
                  className={`flex-1 min-h-[40px] px-4 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                    tab === 'settings'
                      ? 'bg-white text-[#141413]'
                      : 'text-[#6b6b68] hover:text-[#141413]'
                  }`}
                >
                  Telegram и доставка
                </button>
              </div>

              {tab === 'watches' && !editingForm && (
                <div>
                  {!hasCloudWatches && (
                    <div className="mb-6 border border-[#e5e5e2] bg-[#f8f8f6] p-4">
                      <p className="text-[13px] leading-relaxed text-[#4a4d52]">
                        Сейчас на сайте показаны стартовые демонстрационные
                        модели. Вы можете перенести их в свою базу одним
                        нажатием и менять прямо здесь, либо сразу добавить свои
                        часы.
                      </p>
                      <button
                        type="button"
                        onClick={handleSeedBaseWatches}
                        disabled={saving}
                        className="mt-3 min-h-[38px] border border-[#141413] bg-white px-4 py-1.5 text-[12px] font-medium text-[#141413] hover:bg-[#141413] hover:text-white disabled:opacity-60"
                      >
                        {saving
                          ? 'Сохраняем…'
                          : `Сохранить стартовые ${watches.length} моделей в базу`}
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                    <p className="text-[13px] text-[#6b6b68]">
                      Все изменения сразу видны покупателям.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFormError('');
                          setEditingForm({
                            ...watchToForm(LANWEINS_TEMPLATE_WATCH),
                            id: `lanweins-${Date.now().toString(36)}`,
                            isEditing: false,
                            featuredRank: String(watches.length + 1),
                          });
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#141413] bg-white px-3.5 py-2 text-[12px] font-medium text-[#141413] hover:bg-[#f3f3f1] whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Lanweins (5 фото)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormError('');
                          setEditingForm({
                            ...watchToForm(BENDIAN_TEMPLATE_WATCH),
                            id: `bendian-${Date.now().toString(36)}`,
                            isEditing: false,
                            featuredRank: String(watches.length + 1),
                          });
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#141413] bg-white px-3.5 py-2 text-[12px] font-medium text-[#141413] hover:bg-[#f3f3f1] whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bendian (5 фото)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormError('');
                          setEditingForm({
                            ...watchToForm(BINDLEY_TEMPLATE_WATCH),
                            id: `bindley-${Date.now().toString(36)}`,
                            isEditing: false,
                            featuredRank: String(watches.length + 1),
                          });
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#141413] bg-white px-3.5 py-2 text-[12px] font-medium text-[#141413] hover:bg-[#f3f3f1] whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bindley (5 фото)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormError('');
                          setEditingForm(
                            createEmptyWatchForm(watches.length + 1)
                          );
                        }}
                        className="inline-flex min-h-[40px] items-center gap-2 bg-[#141413] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#2b2b29] whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Добавить часы</span>
                      </button>
                    </div>
                  </div>

                  <ul className="divide-y divide-[#e5e5e2] border-t border-[#e5e5e2]">
                    {watches.map((item) => (
                      <li key={item.id} className="flex items-center gap-4 py-4">
                        <div className="h-16 w-20 shrink-0 bg-[#f3f3f1]">
                          <WatchImage
                            src={item.image}
                            alt={item.imageAlt}
                            title={item.name}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-medium text-[#141413]">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#6b6b68]">
                            {getWatchCategory(item)} ·{' '}
                            <span className="tabular-nums">{item.sku}</span> ·{' '}
                            <span className="tabular-nums text-[#141413]">
                              {formatByn(item.basePriceByn)}
                            </span>
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#6b6b68]">
                            {item.isPublished ? (
                              <>
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>Видно на сайте</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" aria-hidden="true" />
                                <span>Скрыто</span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError('');
                              setEditingForm(watchToForm(item));
                            }}
                            aria-label={`Редактировать ${item.name}`}
                            className="flex h-9 w-9 items-center justify-center border border-[#e5e5e2] text-[#141413] hover:border-[#141413]"
                          >
                            <Pencil className="h-3.5 w-3.5 stroke-[1.5]" />
                          </button>
                          {hasCloudWatches &&
                            (confirmDeleteId === item.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteWatch(item.id)}
                                disabled={saving}
                                className="min-h-[36px] bg-[#7a2323] px-3 text-[12px] font-medium text-white hover:bg-[#5e1a1a]"
                              >
                                Удалить?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Удалить ${item.name}`}
                                className="flex h-9 w-9 items-center justify-center border border-[#e5e5e2] text-[#6b6b68] hover:border-[#7a2323] hover:text-[#7a2323]"
                              >
                                <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                              </button>
                            ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === 'watches' && editingForm && (
                <form
                  onSubmit={handleSaveWatch}
                  className="flex flex-col gap-5"
                  noValidate
                >
                  <div className="flex items-center justify-between border-b border-[#e5e5e2] pb-3">
                    <h3 className="text-[16px] font-semibold text-[#141413]">
                      {editingForm.isEditing
                        ? `Редактирование: ${editingForm.name || 'Модель'}`
                        : 'Новая модель часов'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingForm(null);
                        setFormError('');
                      }}
                      className="text-[13px] text-[#6b6b68] hover:text-[#141413]"
                    >
                      К списку
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[12px] font-medium text-[#141413]">
                        Название
                      </label>
                      <input
                        type="text"
                        value={editingForm.name}
                        onChange={(e) =>
                          setEditingForm({ ...editingForm, name: e.target.value })
                        }
                        placeholder="Полдень 07"
                        className="mt-1.5 h-10 w-full border border-[#e5e5e2] px-3 text-[13px] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#141413]">
                        Артикул (SKU)
                      </label>
                      <input
                        type="text"
                        value={editingForm.sku}
                        onChange={(e) =>
                          setEditingForm({ ...editingForm, sku: e.target.value })
                        }
                        placeholder="PL-0740"
                        className="mt-1.5 h-10 w-full border border-[#e5e5e2] px-3 text-[13px] tabular-nums focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#141413]">
                        Категория
                      </label>
                      <select
                        value={editingForm.collection}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            collection: e.target.value as WatchCategory,
                          })
                        }
                        className="mt-1.5 h-10 w-full border border-[#e5e5e2] bg-white px-3 text-[13px] focus:border-[#141413] focus:outline-none"
                      >
                        {WATCH_COLLECTION_OPTIONS.map((col) => (
                          <option key={col} value={col}>
                            {col}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium text-[#141413]">
                        Цена (BYN)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={editingForm.basePriceByn}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            basePriceByn: e.target.value,
                          })
                        }
                        className="mt-1.5 h-10 w-full border border-[#e5e5e2] px-3 text-[13px] tabular-nums focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#141413]">
                      Краткая подпись на карточке
                    </label>
                    <input
                      type="text"
                      value={editingForm.shortNote}
                      onChange={(e) =>
                        setEditingForm({
                          ...editingForm,
                          shortNote: e.target.value,
                        })
                      }
                      placeholder="Матовый белый циферблат · 38 мм"
                      className="mt-1.5 h-10 w-full border border-[#e5e5e2] px-3 text-[13px] focus:border-[#141413] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#141413]">
                      Подробное описание
                    </label>
                    <textarea
                      rows={3}
                      value={editingForm.description}
                      onChange={(e) =>
                        setEditingForm({
                          ...editingForm,
                          description: e.target.value,
                        })
                      }
                      placeholder="Опишите корпус, циферблат и ощущения на запястье…"
                      className="mt-1.5 w-full border border-[#e5e5e2] p-3 text-[13px] focus:border-[#141413] focus:outline-none"
                    />
                  </div>

                  {/* Photo Section */}
                  <div className="border-t border-[#e5e5e2] pt-5">
                    <label className="block text-[12px] font-medium text-[#141413]">
                      Фотография (ссылка https:// или выберите студийный снимок)
                    </label>
                    <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
                      <div className="h-24 w-32 shrink-0 bg-[#f3f3f1]">
                        <WatchImage
                          src={editingForm.image}
                          alt={editingForm.imageAlt || editingForm.name}
                          title={editingForm.name || 'Фото'}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="flex-1 space-y-2">
                        <input
                          type="text"
                          value={editingForm.image}
                          onChange={(e) =>
                            setEditingForm({
                              ...editingForm,
                              image: e.target.value,
                            })
                          }
                          placeholder="https://example.com/watch.jpg"
                          className="h-10 w-full border border-[#e5e5e2] px-3 text-[13px] focus:border-[#141413] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editingForm.imageAlt}
                          onChange={(e) =>
                            setEditingForm({
                              ...editingForm,
                              imageAlt: e.target.value,
                            })
                          }
                          placeholder="Краткое описание фото (для доступности)"
                          className="h-10 w-full border border-[#e5e5e2] px-3 text-[13px] focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {STUDIO_IMAGE_PRESETS.map((preset) => {
                        const isMain = editingForm.image === preset.url;
                        const inGallery = editingForm.galleryImages.includes(
                          preset.url
                        );
                        return (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => {
                              if (!editingForm.image.trim()) {
                                setEditingForm({
                                  ...editingForm,
                                  image: preset.url,
                                  imageAlt:
                                    editingForm.imageAlt ||
                                    `Наручные часы — ${preset.label}`,
                                });
                              } else if (!isMain && !inGallery && editingForm.galleryImages.length < 7) {
                                setEditingForm({
                                  ...editingForm,
                                  galleryImages: [
                                    ...editingForm.galleryImages,
                                    preset.url,
                                  ],
                                });
                              } else {
                                setEditingForm({
                                  ...editingForm,
                                  image: preset.url,
                                  galleryImages: editingForm.galleryImages.filter(
                                    (u) => u !== preset.url
                                  ),
                                });
                              }
                            }}
                            title={`${preset.label} (нажмите, чтобы добавить в галерею или сделать главным)`}
                            className={`relative overflow-hidden border p-0.5 transition-colors ${
                              isMain
                                ? 'border-[#141413]'
                                : inGallery
                                ? 'border-[#4a4d52]'
                                : 'border-[#e5e5e2] hover:border-[#6b6b68]'
                            }`}
                          >
                            <img
                              src={resolveAssetUrl(preset.url)}
                              alt={preset.label}
                              className="aspect-[4/3] w-full object-cover"
                            />
                            {(isMain || inGallery) && (
                              <span className="mt-0.5 block bg-[#f3f3f1] px-1 py-0.5 text-center text-[10px] text-[#141413] truncate">
                                {isMain ? 'Главное' : 'В галерее'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Additional gallery photos */}
                    <div className="mt-5 border-t border-[#efefe9] pt-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-[#141413]">
                          Дополнительные фото ({editingForm.galleryImages.length}
                          /7)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingForm.galleryImages.length >= 7) return;
                            setEditingForm({
                              ...editingForm,
                              galleryImages: [...editingForm.galleryImages, ''],
                            });
                          }}
                          disabled={editingForm.galleryImages.length >= 7}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#141413] hover:underline disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Добавить фото</span>
                        </button>
                      </div>

                      {editingForm.galleryImages.length === 0 ? (
                        <p className="mt-1.5 text-[12px] text-[#6b6b68]">
                          Нажмите на любой студийный снимок выше или «Добавить
                          фото», чтобы вставить дополнительные ссылки (например,
                          профиль, угол и заднюю крышку).
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {editingForm.galleryImages.map((photoUrl, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2"
                            >
                              <div className="h-10 w-14 shrink-0 bg-[#f3f3f1]">
                                {photoUrl.trim() && (
                                  <WatchImage
                                    src={photoUrl}
                                    alt={`Фото галереи ${idx + 1}`}
                                    title={`${idx + 1}`}
                                    className="h-full w-full"
                                  />
                                )}
                              </div>
                              <input
                                type="text"
                                value={photoUrl}
                                onChange={(e) => {
                                  const next = [...editingForm.galleryImages];
                                  next[idx] = e.target.value;
                                  setEditingForm({
                                    ...editingForm,
                                    galleryImages: next,
                                  });
                                }}
                                placeholder="https://example.com/watch-side.jpg"
                                className="h-9 flex-1 border border-[#e5e5e2] px-2.5 text-[12px] focus:border-[#141413] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const chosen = photoUrl.trim();
                                  if (!chosen) return;
                                  const rest = editingForm.galleryImages.filter(
                                    (_, i) => i !== idx
                                  );
                                  const prevMain = editingForm.image.trim();
                                  setEditingForm({
                                    ...editingForm,
                                    image: chosen,
                                    galleryImages:
                                      prevMain && prevMain !== chosen
                                        ? [prevMain, ...rest].slice(0, 7)
                                        : rest,
                                  });
                                }}
                                className="h-9 border border-[#e5e5e2] px-2.5 text-[11px] text-[#4a4d52] hover:border-[#141413] hover:text-[#141413] whitespace-nowrap"
                              >
                                Главным
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingForm({
                                    ...editingForm,
                                    galleryImages:
                                      editingForm.galleryImages.filter(
                                        (_, i) => i !== idx
                                      ),
                                  })
                                }
                                aria-label="Удалить фото из галереи"
                                className="flex h-9 w-9 shrink-0 items-center justify-center text-[#6b6b68] hover:text-[#7a2323]"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Specs */}
                  <div className="border-t border-[#e5e5e2] pt-5">
                    <h4 className="text-[13px] font-medium text-[#141413]">
                      Характеристики
                    </h4>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] text-[#6b6b68]">
                          Механизм
                        </label>
                        <input
                          type="text"
                          value={editingForm.movement}
                          onChange={(e) =>
                            setEditingForm({
                              ...editingForm,
                              movement: e.target.value,
                            })
                          }
                          className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6b6b68]">
                          Материал корпуса
                        </label>
                        <input
                          type="text"
                          value={editingForm.caseMaterial}
                          onChange={(e) =>
                            setEditingForm({
                              ...editingForm,
                              caseMaterial: e.target.value,
                            })
                          }
                          className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6b6b68]">
                          Стекло
                        </label>
                        <input
                          type="text"
                          value={editingForm.crystal}
                          onChange={(e) =>
                            setEditingForm({
                              ...editingForm,
                              crystal: e.target.value,
                            })
                          }
                          className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6b6b68]">
                          Водозащита
                        </label>
                        <input
                          type="text"
                          value={editingForm.waterResistance}
                          onChange={(e) =>
                            setEditingForm({
                              ...editingForm,
                              waterResistance: e.target.value,
                            })
                          }
                          className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                        <div>
                          <label className="block text-[11px] text-[#6b6b68]">
                            Диаметр, мм
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            value={editingForm.diameterMm}
                            onChange={(e) =>
                              setEditingForm({
                                ...editingForm,
                                diameterMm: e.target.value,
                              })
                            }
                            className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] tabular-nums focus:border-[#141413] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#6b6b68]">
                            Толщина, мм
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            value={editingForm.thicknessMm}
                            onChange={(e) =>
                              setEditingForm({
                                ...editingForm,
                                thicknessMm: e.target.value,
                              })
                            }
                            className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] tabular-nums focus:border-[#141413] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#6b6b68]">
                            Ширина рем., мм
                          </label>
                          <input
                            type="number"
                            value={editingForm.strapWidthMm}
                            onChange={(e) =>
                              setEditingForm({
                                ...editingForm,
                                strapWidthMm: e.target.value,
                              })
                            }
                            className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] tabular-nums focus:border-[#141413] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Straps */}
                  <div className="border-t border-[#e5e5e2] pt-5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[13px] font-medium text-[#141413]">
                        Варианты ремешка ({editingForm.straps.length}/8)
                      </h4>
                      <button
                        type="button"
                        onClick={addStrapRow}
                        disabled={editingForm.straps.length >= 8}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#141413] hover:underline disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Добавить ремешок</span>
                      </button>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {editingForm.straps.map((strap, idx) => (
                        <div
                          key={strap.id}
                          className="grid grid-cols-12 items-center gap-2"
                        >
                          <input
                            type="text"
                            value={strap.label}
                            onChange={(e) =>
                              updateStrapRow(idx, { label: e.target.value })
                            }
                            placeholder="Название"
                            className="col-span-5 h-9 border border-[#e5e5e2] px-2.5 text-[12px] focus:border-[#141413] focus:outline-none"
                          />
                          <select
                            value={strap.material}
                            onChange={(e) =>
                              updateStrapRow(idx, {
                                material: e.target.value as StrapMaterial,
                              })
                            }
                            className="col-span-3 h-9 border border-[#e5e5e2] bg-white px-2 text-[12px] focus:border-[#141413] focus:outline-none"
                          >
                            {STRAP_MATERIAL_OPTIONS.map((mat) => (
                              <option key={mat} value={mat}>
                                {mat}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            value={strap.priceDelta}
                            onChange={(e) =>
                              updateStrapRow(idx, {
                                priceDelta: Number(e.target.value) || 0,
                              })
                            }
                            title="Доплата или скидка к цене в BYN"
                            className="col-span-2 h-9 border border-[#e5e5e2] px-2 text-[12px] tabular-nums focus:border-[#141413] focus:outline-none"
                          />
                          <input
                            type="color"
                            value={strap.swatchHex}
                            onChange={(e) =>
                              updateStrapRow(idx, { swatchHex: e.target.value })
                            }
                            aria-label="Цвет ремешка"
                            className="col-span-1 h-9 w-full cursor-pointer border border-[#e5e5e2] bg-white p-0.5"
                          />
                          <button
                            type="button"
                            onClick={() => removeStrapRow(idx)}
                            disabled={editingForm.straps.length <= 1}
                            aria-label="Удалить ремешок"
                            className="col-span-1 flex h-9 items-center justify-center text-[#6b6b68] hover:text-[#7a2323] disabled:opacity-30"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Status & Visibility */}
                  <div className="grid grid-cols-1 gap-3 border-t border-[#e5e5e2] pt-5 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] text-[#6b6b68]">
                        Основной материал
                      </label>
                      <select
                        value={editingForm.defaultStrapMaterial}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            defaultStrapMaterial: e.target.value as StrapMaterial,
                          })
                        }
                        className="mt-1 h-9 w-full border border-[#e5e5e2] bg-white px-2 text-[13px]"
                      >
                        {STRAP_MATERIAL_OPTIONS.map((mat) => (
                          <option key={mat} value={mat}>
                            {mat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6b6b68]">
                        Подпись наличия
                      </label>
                      <input
                        type="text"
                        value={editingForm.stockNote}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            stockNote: e.target.value,
                          })
                        }
                        placeholder="В наличии"
                        className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6b6b68]">
                        Порядок в каталоге
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={editingForm.featuredRank}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            featuredRank: e.target.value,
                          })
                        }
                        className="mt-1 h-9 w-full border border-[#e5e5e2] px-2.5 text-[13px] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 text-[13px] text-[#141413]">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={editingForm.inStock}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            inStock: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#141413]"
                      />
                      <span>В наличии</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={editingForm.isPublished}
                        onChange={(e) =>
                          setEditingForm({
                            ...editingForm,
                            isPublished: e.target.checked,
                          })
                        }
                        className="h-4 w-4 accent-[#141413]"
                      />
                      <span>Показывать на сайте</span>
                    </label>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="border border-[#c9b2b2] bg-[#faf6f6] px-3.5 py-2.5 text-[13px] text-[#7a2323]"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex min-h-[46px] flex-1 items-center justify-center bg-[#141413] px-6 py-3 text-[14px] font-medium text-white hover:bg-[#2b2b29] disabled:opacity-60"
                    >
                      {saving
                        ? 'Сохраняем…'
                        : editingForm.isEditing
                        ? 'Сохранить изменения'
                        : 'Добавить часы в каталог'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingForm(null);
                        setFormError('');
                      }}
                      className="min-h-[46px] border border-[#e5e5e2] px-5 py-3 text-[13px] font-medium text-[#141413] hover:border-[#141413]"
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              )}

              {tab === 'settings' && (
                <form
                  onSubmit={handleSaveSettings}
                  className="flex flex-col gap-5"
                  noValidate
                >
                  <div>
                    <label className="block text-[13px] font-medium text-[#141413]">
                      Ваш Telegram (без @ или ссылка t.me/...)
                    </label>
                    <input
                      type="text"
                      value={telegramInput}
                      onChange={(e) => setTelegramInput(e.target.value)}
                      placeholder="username"
                      className="mt-1.5 h-11 w-full border border-[#e5e5e2] px-3.5 text-[14px] focus:border-[#141413] focus:outline-none"
                    />
                    {previewTelegramUrl && (
                      <a
                        href={previewTelegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-[#4a4d52] underline underline-offset-4 hover:text-[#141413]"
                      >
                        <Send className="h-3 w-3" aria-hidden="true" />
                        <span>Проверить ссылку: {previewTelegramUrl}</span>
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[13px] font-medium text-[#141413]">
                        Название бренда
                      </label>
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        className="mt-1.5 h-11 w-full border border-[#e5e5e2] px-3.5 text-[14px] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#141413]">
                        Город доставки
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Волковыск"
                        className="mt-1.5 h-11 w-full border border-[#e5e5e2] px-3.5 text-[14px] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium text-[#141413]">
                      Условия доставки
                    </label>
                    <textarea
                      rows={2}
                      value={deliverySummary}
                      onChange={(e) => setDeliverySummary(e.target.value)}
                      className="mt-1.5 w-full border border-[#e5e5e2] p-3 text-[14px] focus:border-[#141413] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-[13px] font-medium text-[#141413]">
                        Самовывоз / встреча
                      </label>
                      <input
                        type="text"
                        value={pickupAddress}
                        onChange={(e) => setPickupAddress(e.target.value)}
                        className="mt-1.5 h-11 w-full border border-[#e5e5e2] px-3.5 text-[14px] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[13px] font-medium text-[#141413]">
                        Часы работы
                      </label>
                      <input
                        type="text"
                        value={workingHours}
                        onChange={(e) => setWorkingHours(e.target.value)}
                        placeholder="ежедневно 10:00–20:00"
                        className="mt-1.5 h-11 w-full border border-[#e5e5e2] px-3.5 text-[14px] focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[13px] font-medium text-[#141413]">
                      Бесплатная доставка от (BYN)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={threshold}
                      onChange={(e) => setThreshold(e.target.value)}
                      className="mt-1.5 h-11 w-full border border-[#e5e5e2] px-3.5 text-[14px] tabular-nums focus:border-[#141413] focus:outline-none"
                    />
                  </div>

                  {settingsError && (
                    <p
                      role="alert"
                      className="border border-[#c9b2b2] bg-[#faf6f6] px-3.5 py-2.5 text-[13px] text-[#7a2323]"
                    >
                      {settingsError}
                    </p>
                  )}

                  {settingsSaved && (
                    <p className="flex items-center gap-2 text-[13px] text-[#141413]">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Настройки сохранены и уже работают на сайте.</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[46px] bg-[#141413] px-6 py-3 text-[14px] font-medium text-white hover:bg-[#2b2b29] disabled:opacity-60"
                  >
                    {saving ? 'Сохраняем…' : 'Сохранить настройки'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

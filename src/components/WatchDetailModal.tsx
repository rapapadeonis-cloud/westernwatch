import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Send, X } from 'lucide-react';
import {
  StoreSettings,
  Watch,
  buildTelegramUrl,
  buildWatchInquiryMessage,
  formatByn,
  getWatchCategory,
  getWatchGallery,
  resolveAssetUrl,
} from '../data/watches';
import { WatchImage } from './WatchImage';

interface WatchDetailModalProps {
  watch: Watch | null;
  settings: StoreSettings;
  onClose: () => void;
  onTelegramUnconfigured: () => void;
}

export function WatchDetailModal({
  watch,
  settings,
  onClose,
  onTelegramUnconfigured,
}: WatchDetailModalProps) {
  const [selectedStrapId, setSelectedStrapId] = useState<string>('');
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    if (watch) {
      setSelectedStrapId(watch.straps[0]?.id ?? '');
      setActivePhotoIndex(0);
    }
  }, [watch]);

  const photos = watch ? getWatchGallery(watch) : [];
  const safeIndex = photos.length > 0 ? activePhotoIndex % photos.length : 0;

  useEffect(() => {
    if (!watch) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowRight' && photos.length > 1) {
        setActivePhotoIndex((prev) => (prev + 1) % photos.length);
      } else if (event.key === 'ArrowLeft' && photos.length > 1) {
        setActivePhotoIndex(
          (prev) => (prev - 1 + photos.length) % photos.length
        );
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [watch, onClose, photos.length]);

  if (!watch) return null;

  const selectedStrap =
    watch.straps.find((strap) => strap.id === selectedStrapId) ?? watch.straps[0];
  const currentPrice = watch.basePriceByn + (selectedStrap?.priceDelta ?? 0);
  const qualifiesFreeDelivery =
    currentPrice >= settings.freeDeliveryThresholdByn;
  const telegramMessage = buildWatchInquiryMessage(watch, selectedStrap);
  const telegramUrl = buildTelegramUrl(
    settings.telegramUsername,
    telegramMessage
  );
  const currentPhoto = photos[safeIndex] ?? watch.image;

  const showPrevPhoto = () => {
    setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const showNextPhoto = () => {
    setActivePhotoIndex((prev) => (prev + 1) % photos.length);
  };

  const specRows = [
    { label: 'Механизм', value: watch.specs.movement },
    { label: 'Диаметр корпуса', value: `${watch.specs.diameterMm} мм` },
    { label: 'Толщина корпуса', value: `${watch.specs.thicknessMm} мм` },
    { label: 'Материал корпуса', value: watch.specs.caseMaterial },
    { label: 'Стекло', value: watch.specs.crystal },
    { label: 'Водозащита', value: watch.specs.waterResistance },
    { label: 'Ширина ремешка', value: `${watch.specs.strapWidthMm} мм` },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#141413]/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-detail-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[94vh] w-full max-w-[980px] flex-col overflow-hidden bg-white md:grid md:grid-cols-2"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть карточку модели"
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center bg-white/90 text-[#141413] transition-colors hover:bg-[#f3f3f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
        >
          <X className="h-5 w-5 stroke-[1.5]" />
        </button>

        {/* Gallery Column */}
        <div className="flex flex-col bg-[#f3f3f1]">
          <div className="relative flex-1 min-h-[260px] sm:min-h-[340px] md:min-h-[440px]">
            <WatchImage
              key={currentPhoto}
              src={currentPhoto}
              alt={`${watch.imageAlt} — фото ${safeIndex + 1} из ${photos.length}`}
              title={watch.name}
              priority
              className="aspect-[4/3] h-full w-full md:aspect-auto"
            />

            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={showPrevPhoto}
                  aria-label="Предыдущее фото"
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-white/85 text-[#141413] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
                >
                  <ChevronLeft className="h-5 w-5 stroke-[1.5]" />
                </button>
                <button
                  type="button"
                  onClick={showNextPhoto}
                  aria-label="Следующее фото"
                  className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-white/85 text-[#141413] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
                >
                  <ChevronRight className="h-5 w-5 stroke-[1.5]" />
                </button>
                <span className="absolute bottom-3 right-3 bg-white/90 px-2.5 py-1 text-[12px] font-medium tabular-nums text-[#141413]">
                  {safeIndex + 1} / {photos.length}
                </span>
              </>
            )}
          </div>

          {photos.length > 1 && (
            <div
              className="flex gap-2 overflow-x-auto border-t border-[#e5e5e2] bg-white px-4 py-3"
              aria-label="Миниатюры фотографий"
            >
              {photos.map((photoUrl, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={`${photoUrl}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`Показать фото ${idx + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`h-14 w-[72px] shrink-0 overflow-hidden border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                      isActive
                        ? 'border-[#141413]'
                        : 'border-[#e5e5e2] opacity-75 hover:opacity-100 hover:border-[#6b6b68]'
                    }`}
                  >
                    <img
                      src={resolveAssetUrl(photoUrl)}
                      alt={`${watch.name} — миниатюра ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[12px] text-[#6b6b68]">
            <span>{getWatchCategory(watch)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Артикул {watch.sku}</span>
            {watch.stockNote && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#141413]">{watch.stockNote}</span>
              </>
            )}
          </div>

          <h2
            id="watch-detail-title"
            className="mt-2 font-display text-4xl font-normal tracking-tight text-[#141413]"
          >
            {watch.name}
          </h2>

          <p className="mt-2 text-2xl font-medium tabular-nums text-[#141413]">
            {formatByn(currentPrice)}
          </p>

          <p className="mt-4 text-[14px] leading-relaxed text-[#4a4d52]">
            {watch.description}
          </p>

          {watch.straps.length > 0 && selectedStrap && (
            <div className="mt-6 border-t border-[#e5e5e2] pt-5">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[13px] font-medium text-[#141413]">
                  Ремешок
                </span>
                <span className="text-[13px] text-[#6b6b68]">
                  {selectedStrap.label}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {watch.straps.map((strap) => {
                  const isSelected = strap.id === selectedStrap.id;
                  return (
                    <button
                      key={strap.id}
                      type="button"
                      onClick={() => setSelectedStrapId(strap.id)}
                      className={`inline-flex min-h-[40px] items-center gap-2.5 border px-3 py-2 text-[13px] transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b342b] ${
                        isSelected
                          ? 'border-[#1b342b] bg-[#1b342b] text-white'
                          : 'border-[#e5e5e2] bg-white text-[#141413] hover:border-[#1b342b]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: strap.swatchHex }}
                        aria-hidden="true"
                      />
                      <span>{strap.material}</span>
                      {strap.priceDelta !== 0 && (
                        <span
                          className={`tabular-nums text-[12px] ${
                            isSelected ? 'text-white/80' : 'text-[#6b6b68]'
                          }`}
                        >
                          {strap.priceDelta > 0
                            ? `+${strap.priceDelta}`
                            : strap.priceDelta}{' '}
                          BYN
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6">
            {telegramUrl ? (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#1b342b] px-6 py-3 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#25463a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b342b] focus-visible:ring-offset-2"
              >
                <Send className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                <span>Написать в Telegram — {formatByn(currentPrice)}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={onTelegramUnconfigured}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#1b342b] px-6 py-3 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#25463a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b342b] focus-visible:ring-offset-2"
              >
                <Send className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                <span>Написать в Telegram — {formatByn(currentPrice)}</span>
              </button>
            )}
            <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-[#6b6b68]">
              <Check className="h-3.5 w-3.5 text-[#1b342b]" aria-hidden="true" />
              <span>
                {qualifiesFreeDelivery
                  ? `Бесплатная доставка по г. ${settings.city}`
                  : `Бесплатная доставка по г. ${settings.city} от ${formatByn(
                      settings.freeDeliveryThresholdByn
                    )}`}
              </span>
            </p>
            {settings.telegramUsername && (
              <p className="mt-1 text-[12px] text-[#6b6b68]">
                Сообщение откроется в чате @{settings.telegramUsername} с
                выбранной моделью и ремешком.
              </p>
            )}
          </div>

          <div className="mt-7 border-t border-[#e5e5e2] pt-5">
            <h3 className="text-[13px] font-medium text-[#141413]">
              Характеристики
            </h3>
            <dl className="mt-3 divide-y divide-[#efefe9] text-[13px]">
              {specRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-4 py-2.5"
                >
                  <dt className="text-[#6b6b68]">{row.label}</dt>
                  <dd className="text-right tabular-nums text-[#141413]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

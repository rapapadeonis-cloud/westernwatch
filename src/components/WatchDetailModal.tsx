import { useEffect, useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import {
  StoreSettings,
  Watch,
  buildTelegramUrl,
  buildWatchInquiryMessage,
  formatByn,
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

  useEffect(() => {
    if (watch) {
      setSelectedStrapId(watch.straps[0]?.id ?? '');
    }
  }, [watch]);

  useEffect(() => {
    if (!watch) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [watch, onClose]);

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
        className="relative flex max-h-[94vh] w-full max-w-[960px] flex-col overflow-hidden bg-white md:grid md:grid-cols-2"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть карточку модели"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center bg-white/90 text-[#141413] transition-colors hover:bg-[#f3f3f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
        >
          <X className="h-5 w-5 stroke-[1.5]" />
        </button>

        <div className="bg-[#f3f3f1] md:min-h-[540px]">
          <WatchImage
            src={watch.image}
            alt={watch.imageAlt}
            title={watch.name}
            priority
            className="h-64 w-full sm:h-80 md:h-full"
          />
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[12px] text-[#6b6b68]">
            <span>{watch.collection}</span>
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
                      className={`inline-flex min-h-[40px] items-center gap-2.5 border px-3 py-2 text-[13px] transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${
                        isSelected
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#e5e5e2] bg-white text-[#141413] hover:border-[#141413]'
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
                className="flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#141413] px-6 py-3 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#2b2b29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
              >
                <Send className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                <span>Написать в Telegram — {formatByn(currentPrice)}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={onTelegramUnconfigured}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#141413] px-6 py-3 text-[14px] font-medium text-white transition-colors duration-150 hover:bg-[#2b2b29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
              >
                <Send className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                <span>Написать в Telegram — {formatByn(currentPrice)}</span>
              </button>
            )}
            <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-[#6b6b68]">
              <Check className="h-3.5 w-3.5 text-[#141413]" aria-hidden="true" />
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

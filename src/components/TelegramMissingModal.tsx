import { useEffect } from 'react';
import { Send, Settings2, X } from 'lucide-react';

interface TelegramMissingModalProps {
  open: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onOpenAdminSettings: () => void;
}

export function TelegramMissingModal({
  open,
  isAdmin,
  onClose,
  onOpenAdminSettings,
}: TelegramMissingModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/40 p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Настройка Telegram"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center text-[#141413] hover:bg-[#f3f3f1]"
        >
          <X className="h-4 w-4 stroke-[1.5]" />
        </button>

        <div className="flex h-10 w-10 items-center justify-center bg-[#f3f3f1] text-[#141413]">
          <Send className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
        </div>

        <h2 className="mt-4 font-display text-3xl font-normal text-[#141413]">
          Telegram ещё не указан
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-[#6b6b68]">
          {isAdmin
            ? 'Укажите ваш Telegram-никнейм в панели управления, чтобы покупатели сразу переходили в личные сообщения.'
            : 'Владелец магазина ещё не указал ссылку на Telegram. Если это ваш магазин, откройте «Управление магазином» внизу страницы.'}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdminSettings();
            }}
            className="inline-flex min-h-[42px] items-center gap-2 bg-[#141413] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#2b2b29]"
          >
            <Settings2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            <span>{isAdmin ? 'Указать Telegram' : 'Открыть управление'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] border border-[#e5e5e2] px-4 py-2.5 text-[13px] font-medium text-[#141413] hover:border-[#141413]"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
}

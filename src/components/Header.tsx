import { useState } from 'react';
import { Menu, Send, X } from 'lucide-react';
import { buildTelegramUrl } from '../data/watches';

interface HeaderProps {
  brandName: string;
  telegramUsername: string;
  onTelegramUnconfigured: () => void;
  onSelectCollectionShortcut: () => void;
}

export function Header({
  brandName,
  telegramUsername,
  onTelegramUnconfigured,
  onSelectCollectionShortcut,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const telegramUrl = buildTelegramUrl(
    telegramUsername,
    'Здравствуйте! Подскажите, пожалуйста, по наличию часов.'
  );

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#e5e5e2] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-5 sm:px-8">
        <a
          href="#top"
          className="font-display text-[26px] font-medium tracking-[0.14em] text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-4"
        >
          {brandName}
        </a>

        <nav
          aria-label="Основная навигация"
          className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#4a4d52]"
        >
          <a
            href="#catalog"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#141413] hover:underline underline-offset-4"
          >
            Каталог
          </a>
          <a
            href="#catalog"
            onClick={onSelectCollectionShortcut}
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#141413] hover:underline underline-offset-4"
          >
            Коллекции
          </a>
          <a
            href="#about"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#141413] hover:underline underline-offset-4"
          >
            О бренде
          </a>
          <a
            href="#delivery"
            className="whitespace-nowrap shrink-0 transition-colors duration-150 hover:text-[#141413] hover:underline underline-offset-4"
          >
            Доставка
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {telegramUrl ? (
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 bg-[#141413] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#2b2b29] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
            >
              <Send className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>Telegram</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={onTelegramUnconfigured}
              className="inline-flex min-h-[40px] items-center gap-2 bg-[#141413] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#2b2b29] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
            >
              <Send className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>Telegram</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center text-[#141413] transition-colors hover:bg-[#f3f3f1] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5 stroke-[1.5]" />
            ) : (
              <Menu className="h-5 w-5 stroke-[1.5]" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Мобильная навигация"
          className="border-t border-[#e5e5e2] bg-white px-5 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1 text-[15px] font-medium text-[#141413]">
            <a
              href="#catalog"
              onClick={closeMenu}
              className="py-2.5 transition-colors hover:text-[#6b6b68]"
            >
              Каталог
            </a>
            <a
              href="#catalog"
              onClick={() => {
                onSelectCollectionShortcut();
                closeMenu();
              }}
              className="py-2.5 transition-colors hover:text-[#6b6b68]"
            >
              Коллекции
            </a>
            <a
              href="#about"
              onClick={closeMenu}
              className="py-2.5 transition-colors hover:text-[#6b6b68]"
            >
              О бренде
            </a>
            <a
              href="#delivery"
              onClick={closeMenu}
              className="py-2.5 transition-colors hover:text-[#6b6b68]"
            >
              Доставка
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { CountryFlagIcon } from './FlagIcons';

interface LanguageSwitcherProps {
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ className = '' }) => {
  const { language, setLanguage, languageOption, options, t } = useI18n();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative inline-block text-start ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('lang.selectLabel')}
        title={languageOption.label}
        className="btn-pastel-spring min-h-[40px] sm:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-xs border border-sky-200 hover:border-[#38BDF8] hover:bg-[#F0F9FF] text-[#1E293B] shadow-[0_6px_18px_rgba(148,163,184,0.2)] inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200/70"
      >
        <CountryFlagIcon code={languageOption.code} className="w-5 h-3.5 sm:w-5 sm:h-3.5" />
        <span className="tracking-wide">{languageOption.shortCode}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0284C7] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('lang.menuTitle')}
          className="absolute right-0 top-full mt-2 w-60 sm:w-64 max-h-[70vh] overflow-y-auto rounded-3xl bg-white/98 backdrop-blur-md border border-sky-200 shadow-[0_20px_48px_rgba(148,163,184,0.34)] p-2 z-[999] animate-pastel-pop"
        >
          <p className="px-3 pt-1 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
            {t('lang.menuTitle')}
          </p>
          <div className="space-y-1">
            {options.map((opt) => {
              const selected = opt.code === language;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  dir={opt.dir}
                  onClick={() => {
                    setLanguage(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-2xl text-start text-xs sm:text-sm font-bold inline-flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] border border-sky-300 shadow-xs'
                      : 'text-[#1E293B] hover:bg-[#F0F9FF] border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <CountryFlagIcon code={opt.code} className="w-5 h-3.5 shrink-0" />
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {selected && (
                    <span className="w-5 h-5 rounded-full bg-[#0284C7] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

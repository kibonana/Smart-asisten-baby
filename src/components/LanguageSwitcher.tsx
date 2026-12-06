import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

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
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('lang.selectLabel')}
        className="btn-pastel-spring min-h-[44px] px-3.5 sm:px-4 py-2 rounded-full bg-white/95 backdrop-blur-xs border border-sky-200 hover:border-[#38BDF8] hover:bg-[#F0F9FF] text-[#1E293B] shadow-[0_8px_24px_rgba(148,163,184,0.22)] inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200/70"
      >
        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#BAE6FD] to-[#A7F3D0] flex items-center justify-center shrink-0">
          <Globe className="w-3.5 h-3.5 text-[#0369A1]" aria-hidden="true" />
        </span>
        <span className="hidden sm:inline">{languageOption.label}</span>
        <span className="sm:hidden">{languageOption.shortCode}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#0284C7] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('lang.menuTitle')}
          className="absolute right-0 mt-2 w-56 sm:w-64 rounded-3xl bg-white/98 backdrop-blur-md border border-sky-200 shadow-[0_20px_48px_rgba(148,163,184,0.3)] p-2 z-50 animate-pastel-pop origin-top-right"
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
                  onClick={() => {
                    setLanguage(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-2xl text-left text-xs sm:text-sm font-bold inline-flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-gradient-to-r from-[#E0F2FE] via-[#ECFDF5] to-[#FEF9C3] text-[#1E293B] border border-sky-300 shadow-xs'
                      : 'text-[#1E293B] hover:bg-[#F0F9FF] border border-transparent'
                  }`}
                >
                  <span>{opt.label}</span>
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

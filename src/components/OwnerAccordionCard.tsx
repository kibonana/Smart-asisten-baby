import React from 'react';
import { ChevronDown } from 'lucide-react';

interface OwnerAccordionCardProps {
  isOpen: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  iconContainerClassName?: string;
  title: string;
  summary?: React.ReactNode;
  badge?: React.ReactNode;
  cardClassName?: string;
  children: React.ReactNode;
}

export const OwnerAccordionCard: React.FC<OwnerAccordionCardProps> = ({
  isOpen,
  onToggle,
  icon,
  iconContainerClassName = 'bg-[#E0F2FE] border border-sky-200 text-[#0284C7]',
  title,
  summary,
  badge,
  cardClassName = 'bg-white/95 rounded-3xl border border-sky-200 shadow-[0_14px_36px_rgba(148,163,184,0.14)] overflow-hidden min-w-0',
  children,
}) => {
  return (
    <section className={cardClassName}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC]/80 active:bg-[#F0F9FF]/70 transition-colors cursor-pointer"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <span
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconContainerClassName}`}
          >
            {icon}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-extrabold text-[#1E293B] leading-snug break-words">
                {title}
              </h3>
              {badge}
            </div>
            {summary && (
              <div className="text-xs text-[#475569] leading-snug break-words">{summary}</div>
            )}
          </div>
        </div>

        <span
          aria-hidden="true"
          className={`w-8 h-8 rounded-full border border-sky-200 bg-[#F0F9FF] text-[#0369A1] flex items-center justify-center shrink-0 transition-transform duration-300 ${
            isOpen ? 'rotate-180 bg-[#E0F2FE]' : 'rotate-0'
          }`}
        >
          <ChevronDown className="w-4 h-4" />
        </span>
      </button>

      <div
        aria-hidden={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
        }`}
      >
        <div className="overflow-hidden min-w-0">
          <div className="px-4 sm:px-6 pb-5 pt-4 border-t border-sky-100 space-y-4 min-w-0">
            {children}
          </div>
        </div>
      </div>
    </section>
  );
};

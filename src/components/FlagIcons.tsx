import React from 'react';
import type { AppLanguage } from '../i18n/types';

interface CountryFlagIconProps {
  code: AppLanguage;
  className?: string;
}

export const CountryFlagIcon: React.FC<CountryFlagIconProps> = ({
  code,
  className = 'w-5 h-3.5',
}) => {
  const sharedClass = `${className} rounded-[3px] shadow-[0_0_0_1px_rgba(15,23,42,0.14)] shrink-0 overflow-hidden`;

  switch (code) {
    case 'id':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#CE1126" />
          <rect width="24" height="8" y="8" fill="#FFFFFF" />
        </svg>
      );

    case 'en':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.4" />
          <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.6" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.6" />
        </svg>
      );

    case 'de':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="5.34" y="0" fill="#111827" />
          <rect width="24" height="5.34" y="5.33" fill="#DD0000" />
          <rect width="24" height="5.34" y="10.66" fill="#FFCE00" />
        </svg>
      );

    case 'vi':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#DA251D" />
          <polygon
            points="12,3.1 13.1,6.5 16.7,6.5 13.8,8.6 14.9,12 12,9.9 9.1,12 10.2,8.6 7.3,6.5 10.9,6.5"
            fill="#FFFF00"
          />
        </svg>
      );

    case 'tl':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="8" y="0" fill="#0038A8" />
          <rect width="24" height="8" y="8" fill="#CE1126" />
          <polygon points="0,0 11.5,8 0,16" fill="#FFFFFF" />
          <circle cx="4.3" cy="8" r="1.7" fill="#FCD116" />
          <circle cx="1.8" cy="3.2" r="0.7" fill="#FCD116" />
          <circle cx="1.8" cy="12.8" r="0.7" fill="#FCD116" />
          <circle cx="8.6" cy="8" r="0.7" fill="#FCD116" />
        </svg>
      );

    case 'ko':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <path d="M12,4 A4,4 0 0,1 12,12 A2,2 0 0,1 12,8 A2,2 0 0,0 12,4 Z" fill="#CD2E3A" />
          <path d="M12,12 A4,4 0 0,1 12,4 A2,2 0 0,1 12,8 A2,2 0 0,0 12,12 Z" fill="#0047A0" />
          <g stroke="#0F172A" strokeWidth="1.1" strokeLinecap="round">
            <line x1="4.2" y1="5.2" x2="6.6" y2="3" />
            <line x1="5.3" y1="6.3" x2="7.7" y2="4.1" />
            <line x1="17.4" y1="3" x2="19.8" y2="5.2" />
            <line x1="16.3" y1="4.1" x2="18.7" y2="6.3" />
            <line x1="4.2" y1="10.8" x2="6.6" y2="13" />
            <line x1="5.3" y1="9.7" x2="7.7" y2="11.9" />
            <line x1="17.4" y1="13" x2="19.8" y2="10.8" />
            <line x1="16.3" y1="11.9" x2="18.7" y2="9.7" />
          </g>
        </svg>
      );

    case 'ja':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.4" fill="#BC002D" />
        </svg>
      );

    case 'ar':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#006C35" />
          <path
            d="M5.5 6.2H18.5M6.8 4.4V6.2M9.5 4.2V6.2M12.3 4.3V6.2M15.1 4.1V6.2M17.6 4.6V6.2"
            stroke="#FFFFFF"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path d="M6.2 10.6H17.8L16.4 11.7" stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'zh':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#DE2910" />
          <polygon
            points="5,2.4 5.7,4.5 7.9,4.5 6.1,5.8 6.8,7.9 5,6.6 3.2,7.9 3.9,5.8 2.1,4.5 4.3,4.5"
            fill="#FFDE00"
          />
          <circle cx="9.6" cy="2.6" r="0.65" fill="#FFDE00" />
          <circle cx="10.9" cy="4.2" r="0.65" fill="#FFDE00" />
          <circle cx="10.9" cy="6.4" r="0.65" fill="#FFDE00" />
          <circle cx="9.6" cy="8.0" r="0.65" fill="#FFDE00" />
        </svg>
      );

    case 'pt':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="9.6" height="16" x="0" fill="#006600" />
          <rect width="14.4" height="16" x="9.6" fill="#FF0000" />
          <circle cx="9.6" cy="8" r="3.4" fill="#FFCC00" />
          <rect x="8.1" y="6.3" width="3" height="3.3" rx="1.2" fill="#FFFFFF" stroke="#B91C1C" strokeWidth="0.8" />
        </svg>
      );

    case 'ms':
      return (
        <svg viewBox="0 0 24 16" className={sharedClass} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="0" width="24" height="2" fill="#CC0001" />
          <rect y="4" width="24" height="2" fill="#CC0001" />
          <rect y="8" width="24" height="2" fill="#CC0001" />
          <rect y="12" width="24" height="2" fill="#CC0001" />
          <rect width="12.5" height="9" fill="#010066" />
          <circle cx="5.2" cy="4.5" r="2.6" fill="#FFCC00" />
          <circle cx="6.2" cy="4.5" r="2.1" fill="#010066" />
          <circle cx="8.6" cy="4.5" r="1.35" fill="#FFCC00" />
        </svg>
      );
  }
};

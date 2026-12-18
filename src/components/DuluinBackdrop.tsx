import React from 'react';
import { useI18n } from '../i18n/I18nContext';
import type { AppLanguage } from '../i18n/types';

const QUEUE_SIGN_COPY: Record<AppLanguage, { regular: string; priority: string }> = {
  id: { regular: 'Antrean Biasa', priority: 'Jalur Prioritas' },
  en: { regular: 'Regular Queue', priority: 'Priority Lane' },
  de: { regular: 'Normale Kasse', priority: 'Prioritätsspur' },
  vi: { regular: 'Xếp hàng thường', priority: 'Làn ưu tiên' },
  tl: { regular: 'Karaniwang Pila', priority: 'Priority Lane' },
  ko: { regular: '일반 대기줄', priority: '우선 패스트트랙' },
  ja: { regular: '通常レジ列', priority: '優先レーン' },
  ar: { regular: 'طابور عادي', priority: 'مسار الأولوية' },
  zh: { regular: '普通结账队列', priority: '优先通道' },
  pt: { regular: 'Fila Normal', priority: 'Via Prioritária' },
  ms: { regular: 'Barisan Biasa', priority: 'Laluan Keutamaan' },
};

const ShelfUnit: React.FC<{ x: number; y: number; scale?: number; tint?: 'rose' | 'mint' }> = ({
  x,
  y,
  scale = 1,
  tint = 'rose',
}) => {
  const frameColor = tint === 'rose' ? '#FECACA' : '#BBF7D0';
  const shelfBg = tint === 'rose' ? '#FFF1F2' : '#F0FDF4';
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <rect x="0" y="0" width="140" height="176" rx="8" fill={frameColor} opacity="0.6" />
      <rect x="8" y="10" width="124" height="32" rx="4" fill={shelfBg} />
      <rect x="8" y="50" width="124" height="32" rx="4" fill={shelfBg} />
      <rect x="8" y="90" width="124" height="32" rx="4" fill={shelfBg} />
      <rect x="8" y="130" width="124" height="34" rx="4" fill={shelfBg} />
      {/* Neat product silhouettes */}
      <rect x="14" y="16" width="20" height="22" rx="3" fill={tint === 'rose' ? '#FCA5A5' : '#86EFAC'} />
      <rect x="40" y="18" width="18" height="20" rx="3" fill="#FDE68A" />
      <rect x="64" y="15" width="24" height="23" rx="3" fill="#CBD5E1" />
      <rect x="94" y="17" width="28" height="21" rx="3" fill={tint === 'rose' ? '#FDBA74' : '#6EE7B7'} />

      <rect x="14" y="56" width="24" height="22" rx="3" fill="#CBD5E1" />
      <rect x="44" y="56" width="16" height="22" rx="4" fill={tint === 'rose' ? '#F87171' : '#34D399'} />
      <rect x="66" y="58" width="26" height="20" rx="3" fill="#BAE6FD" />
      <rect x="98" y="55" width="24" height="23" rx="3" fill="#FDE68A" />

      <rect x="16" y="96" width="18" height="22" rx="3" fill="#FDE68A" />
      <rect x="40" y="96" width="28" height="22" rx="3" fill="#CBD5E1" />
      <rect x="74" y="95" width="22" height="23" rx="3" fill={tint === 'rose' ? '#FCA5A5' : '#86EFAC'} />
      <rect x="102" y="97" width="20" height="21" rx="3" fill="#BAE6FD" />
    </g>
  );
};

const QueueShopper: React.FC<{
  x: number;
  y: number;
  shirt: string;
  pants?: string;
  skin?: string;
  hair?: string;
  hasBasket?: boolean;
  hasBag?: boolean;
  scale?: number;
}> = ({
  x,
  y,
  shirt,
  pants = '#334155',
  skin = '#FDBA74',
  hair = '#1E293B',
  hasBasket = false,
  hasBag = false,
  scale = 1,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <ellipse cx="0" cy="110" rx="18" ry="5" fill="#94A3B8" opacity="0.25" />
    <rect x="-10" y="68" width="8.5" height="40" rx="4" fill={pants} />
    <rect x="2" y="68" width="8.5" height="40" rx="4" fill={pants} />
    <rect x="-14" y="30" width="28" height="42" rx="10" fill={shirt} />
    <path d="M8 38 L20 55" stroke={shirt} strokeWidth="6.5" strokeLinecap="round" />
    <circle cx="0" cy="14" r="12" fill={skin} />
    <path d="M-12 13 C-12 1, 12 1, 12 13 C7 8, -7 8, -12 13 Z" fill={hair} />
    {hasBasket && (
      <g transform="translate(-22, 56)">
        <rect x="0" y="6" width="22" height="16" rx="3.5" fill="#DC2626" opacity="0.9" />
        <path d="M4 6 L8 0 M18 6 L14 0" stroke="#7F1D1D" strokeWidth="2" strokeLinecap="round" />
      </g>
    )}
    {hasBag && (
      <g transform="translate(12, 48)">
        <rect x="0" y="4" width="18" height="22" rx="3" fill="#D97706" />
        <rect x="3" y="0" width="6" height="6" rx="1" fill="#86EFAC" />
        <rect x="10" y="1" width="5" height="5" rx="1" fill="#FCA5A5" />
      </g>
    )}
  </g>
);

/** Shared architectural supermarket scene (used both as subtle app backdrop and clean hero centerpiece on login) */
export const SupermarketQueueIllustration: React.FC<{ className?: string }> = ({
  className = 'w-full h-full',
}) => {
  const { language } = useI18n();
  const sign = QUEUE_SIGN_COPY[language] || QUEUE_SIGN_COPY.id;

  return (
    <svg
      className={className}
      viewBox="0 0 900 420"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="splitWallGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFF1F2" />
          <stop offset="48%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#ECFDF5" />
        </linearGradient>
        <linearGradient id="floorTileGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Store interior wall & ceiling */}
      <rect width="900" height="420" fill="url(#splitWallGrad)" />

      {/* Ceiling perspective & LED panels */}
      <g opacity="0.55">
        <line x1="450" y1="0" x2="450" y2="165" stroke="#CBD5E1" strokeWidth="1.5" />
        <line x1="180" y1="0" x2="340" y2="165" stroke="#CBD5E1" strokeWidth="1.2" />
        <line x1="720" y1="0" x2="560" y2="165" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="190" y="28" width="90" height="16" rx="4" fill="#FFFFFF" />
        <rect x="330" y="54" width="76" height="14" rx="4" fill="#FFFFFF" />
        <rect x="494" y="54" width="76" height="14" rx="4" fill="#FFFFFF" />
        <rect x="620" y="28" width="90" height="16" rx="4" fill="#FFFFFF" />
      </g>

      {/* Perspective floor */}
      <polygon points="0,245 900,245 900,420 0,420" fill="url(#floorTileGrad)" />
      <g stroke="#CBD5E1" strokeWidth="1" opacity="0.5">
        <line x1="0" y1="245" x2="900" y2="245" />
        <line x1="0" y1="290" x2="900" y2="290" />
        <line x1="0" y1="345" x2="900" y2="345" />
        <line x1="450" y1="245" x2="450" y2="420" />
        <line x1="320" y1="245" x2="120" y2="420" />
        <line x1="580" y1="245" x2="780" y2="420" />
      </g>

      {/* Left & right supermarket shelves */}
      <ShelfUnit x={12} y={82} scale={0.92} tint="rose" />
      <ShelfUnit x={148} y={108} scale={0.74} tint="rose" />
      <ShelfUnit x={650} y={108} scale={0.74} tint="mint" />
      <ShelfUnit x={762} y={82} scale={0.92} tint="mint" />

      {/* ======================================================= */}
      {/* LEFT SIDE: REGULAR QUEUE (LONG RED QUEUE)               */}
      {/* ======================================================= */}
      <g>
        {/* Red Cashier Counter */}
        <g transform="translate(260, 178)">
          <circle cx="88" cy="22" r="10" fill="#FDBA74" />
          <rect x="76" y="34" width="24" height="32" rx="6" fill="#B91C1C" />
          {/* Counter body */}
          <polygon points="0,56 128,44 128,96 0,116" fill="#F87171" stroke="#DC2626" strokeWidth="2" />
          <polygon points="0,56 128,44 146,50 18,64" fill="#FEE2E2" />
          <rect x="28" y="34" width="24" height="20" rx="3" fill="#1E293B" />
          {/* Signboard Regular Queue */}
          <line x1="74" y1="-22" x2="74" y2="48" stroke="#DC2626" strokeWidth="3" />
          <rect x="8" y="-44" width="134" height="26" rx="7" fill="#DC2626" />
          <text x="75" y="-27" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="sans-serif">
            {sign.regular}
          </text>
        </g>

        {/* Long line of 6 shoppers waiting (front to back) */}
        <QueueShopper x={392} y={196} shirt="#D97706" pants="#475569" scale={0.72} />
        <QueueShopper x={338} y={208} shirt="#DC2626" pants="#334155" scale={0.78} />
        <QueueShopper x={278} y={220} shirt="#B91C1C" hair="#78350F" pants="#1E293B" scale={0.85} />
        <QueueShopper x={228} y={232} shirt="#7F1D1D" pants="#334155" scale={0.92} />
        <QueueShopper x={176} y={244} shirt="#EA580C" hair="#92400E" pants="#334155" scale={0.98} />
        <QueueShopper x={122} y={258} shirt="#DC2626" pants="#1E293B" hasBasket scale={1.06} />
      </g>

      {/* ======================================================= */}
      {/* RIGHT SIDE: DULUIN PRIORITY LANE (1 SHOPPER, GREEN)     */}
      {/* ======================================================= */}
      <g>
        {/* Light-Green Priority Floor Path */}
        <polygon points="528,266 544,266 648,420 622,420" fill="#4ADE80" opacity="0.88" />

        {/* Light-Green Cashier Counter */}
        <g transform="translate(596, 178)">
          {/* Smiling Cashier */}
          <circle cx="88" cy="20" r="11" fill="#FDBA74" />
          <path d="M77 18 C77 8, 99 8, 99 18 Z" fill="#1E293B" />
          <rect x="74" y="33" width="28" height="36" rx="8" fill="#16A34A" />
          {/* Counter body */}
          <polygon points="10,48 166,68 166,126 10,96" fill="#4ADE80" stroke="#16A34A" strokeWidth="2.5" />
          <polygon points="10,48 166,68 186,60 30,42" fill="#ECFDF5" />
          {/* POS screen */}
          <rect x="44" y="28" width="26" height="20" rx="3" fill="#0F172A" />
          {/* Traffic light (Green lit) */}
          <line x1="12" y1="-26" x2="12" y2="54" stroke="#475569" strokeWidth="3.5" />
          <rect x="1" y="-42" width="22" height="52" rx="6" fill="#1E293B" />
          <circle cx="12" cy="-30" r="5" fill="#7F1D1D" opacity="0.45" />
          <circle cx="12" cy="-16" r="5" fill="#78350F" opacity="0.45" />
          <circle cx="12" cy="-2" r="5.5" fill="#4ADE80" />
          {/* Signboard Priority Lane + Duluin */}
          <rect x="30" y="-44" width="130" height="22" rx="7" fill="#22C55E" />
          <text x="95" y="-29" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily="sans-serif">
            {sign.priority}
          </text>
          <text x="95" y="-4" textAnchor="middle" fill="#15803D" fontSize="18" fontWeight="900" fontFamily="sans-serif">
            Duluin
          </text>
        </g>

        {/* ONLY 1 Light-Green Priority Shopper checking out quickly */}
        <QueueShopper
          x={566}
          y={202}
          shirt="#22C55E"
          pants="#1E293B"
          hasBag
          scale={0.95}
        />
      </g>
    </svg>
  );
};

export const DuluinBackdrop: React.FC = () => {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#F6F3EE]"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-[#F6F3EE] via-[#EFECE6]/75 to-[#F6F3EE]" />
      <div className="hidden md:block absolute -top-24 -right-24 w-[380px] h-[380px] rounded-full bg-[#9E1B24]/[0.04] blur-3xl" />
      <div className="hidden md:block absolute -bottom-24 -left-24 w-[380px] h-[380px] rounded-full bg-[#E5DFD6]/55 blur-3xl" />
    </div>
  );
};

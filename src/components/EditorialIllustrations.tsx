import React from 'react';

export const ProgressRing: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  accentColor?: string;
}> = ({ percent, size = 44, strokeWidth = 4, accentColor = '#EA580C' }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#ECE7DF"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={accentColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute text-[10px] font-semibold font-mono-tabular text-[#18181B]">
        {clamped}%
      </span>
    </div>
  );
};

export const EditorialThumb: React.FC<{
  tint: 'apricot' | 'butter' | 'sky' | 'sage';
  variant: 'coffee' | 'story' | 'exam' | 'transit';
}> = ({ tint, variant }) => {
  const bgMap = {
    apricot: 'bg-[#FFEDD5]',
    butter: 'bg-[#FEF3C7]',
    sky: 'bg-[#E0F2FE]',
    sage: 'bg-[#DCFCE7]',
  };

  return (
    <div
      className={`w-14 h-14 rounded-2xl ${bgMap[tint]} flex items-center justify-center shrink-0 overflow-hidden`}
      aria-hidden="true"
    >
      {variant === 'coffee' && (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect x="11" y="18" width="22" height="19" rx="5" fill="#EA580C" />
          <path d="M33 22 H37 A4 4 0 0 1 37 30 H33" stroke="#EA580C" strokeWidth="3" fill="none" />
          <path d="M17 13 C17 10, 20 10, 20 7" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M24 13 C24 10, 27 10, 27 7" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      )}
      {variant === 'story' && (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect x="9" y="11" width="30" height="26" rx="4" fill="#18181B" />
          <rect x="13" y="15" width="22" height="18" rx="2" fill="#FFFBF5" />
          <path d="M17 20 H31 M17 25 H27 M17 30 H23" stroke="#EA580C" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      )}
      {variant === 'exam' && (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <circle cx="24" cy="24" r="14" fill="#059669" />
          <path d="M18 24.5 L22.5 29 L31 19.5" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      )}
      {variant === 'transit' && (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect x="12" y="10" width="24" height="24" rx="6" fill="#0284C7" />
          <rect x="16" y="14" width="16" height="9" rx="2" fill="#E0F2FE" />
          <circle cx="18" cy="29" r="2" fill="#FFFFFF" />
          <circle cx="30" cy="29" r="2" fill="#FFFFFF" />
          <path d="M15 37 L19 34 M33 37 L29 34" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { BadgeCheck } from 'lucide-react';

interface ClubCrestProps {
  shortName: string;
  logoData?: string | null;
  featured?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  shortName,
  logoData,
  featured = true,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);
  const dimensions =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-20 h-20' : 'w-13 h-13';
  const bg = featured ? '#0A0A0A' : '#262626';
  const code = (shortName || 'TL').slice(0, 3);

  if (logoData && !imgError && logoData.startsWith('data:image/')) {
    return (
      <div
        className={`${dimensions} shrink-0 rounded border border-neutral-300 bg-white overflow-hidden select-none`}
      >
        <img
          src={logoData}
          alt={shortName}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover block"
        />
      </div>
    );
  }

  return (
    <div className={`${dimensions} shrink-0 select-none`}>
      <svg viewBox="0 0 64 64" className="w-full h-full block" aria-hidden="true">
        <path
          d="M32 4 L56 13 V32 C56 46.5 45.5 55.8 32 60 C18.5 55.8 8 46.5 8 32 V13 Z"
          fill={bg}
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <path
          d="M32 9 L50 16 V31.5 C50 43 41.8 50.5 32 54.2 C22.2 50.5 14 43 14 31.5 V16 Z"
          fill="none"
          stroke="#A3A3A3"
          strokeWidth="1"
        />
        <text
          x="32"
          y="38"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Cairo, Arial, sans-serif"
          fontWeight="800"
          fontSize="16"
        >
          {code}
        </text>
      </svg>
    </div>
  );
};

export const VerifiedBadge: React.FC<{ inverted?: boolean }> = ({ inverted = false }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-extrabold rounded border whitespace-nowrap shrink-0 ${
      inverted
        ? 'bg-white text-[#0A0A0A] border-white'
        : 'bg-[#0A0A0A] text-white border-[#0A0A0A]'
    }`}
  >
    <BadgeCheck className="w-3.5 h-3.5" />
    <span>موثق</span>
  </span>
);

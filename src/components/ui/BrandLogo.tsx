import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export function BrandLogo({ size = 'md', showWordmark = true }: BrandLogoProps) {
  const iconDims =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';
  const textClass =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
        ? 'text-2xl tracking-tight'
        : 'text-lg tracking-tight';

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <div
        className={`${iconDims} relative flex items-center justify-center rounded-xl bg-gradient-to-br from-[#EF233C] to-[#7D0A18] shadow-[0_0_20px_rgba(181,18,38,0.35)] border border-[#EF233C]/30`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="w-[58%] h-[58%]"
          aria-hidden="true"
        >
          <path
            d="M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="#090909" stroke="#FFFFFF" strokeWidth="1.4" />
        </svg>
      </div>
      {showWordmark && (
        <span className={`font-display font-bold text-white whitespace-nowrap ${textClass}`}>
          CONNECT<span className="text-[#EF233C]">X</span>
        </span>
      )}
    </div>
  );
}

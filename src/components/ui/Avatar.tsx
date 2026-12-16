import React, { useState } from 'react';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
};

const DOT_MAP = {
  xs: 'h-2 w-2 right-0 bottom-0',
  sm: 'h-2.5 w-2.5 right-0 bottom-0',
  md: 'h-2.5 w-2.5 right-0 bottom-0',
  lg: 'h-3 w-3 right-0.5 bottom-0.5',
  xl: 'h-3.5 w-3.5 right-0.5 bottom-0.5',
};

export function Avatar({ src, name, size = 'md', isOnline, className = '' }: AvatarProps) {
  const [imgError, setImgError] = useState(false);

  const initials = name
    .trim()
    .split(/[\s_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'CX';

  const showImage = Boolean(src && !imgError);

  return (
    <div className={`relative inline-flex shrink-0 ${SIZE_MAP[size]} ${className}`}>
      <div className="h-full w-full rounded-xl overflow-hidden bg-[#202020] border border-[#292929] flex items-center justify-center font-display font-semibold text-white">
        {showImage ? (
          <img
            src={src!}
            alt={`${name} avatar`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="bg-gradient-to-br from-[#2A1014] to-[#171717] w-full h-full flex items-center justify-center text-white/90">
            {initials}
          </span>
        )}
      </div>
      {isOnline && (
        <span
          title="Online"
          className={`absolute ${DOT_MAP[size]} rounded-full bg-[#22C55E] ring-2 ring-[#090909] cx-online-pulse`}
        />
      )}
    </div>
  );
}

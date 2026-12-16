import React from 'react';

export function GroupListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex items-center gap-3 p-3 rounded-xl bg-[#171717]/60 border border-[#292929]/50 animate-pulse"
        >
          <div className="h-10 w-10 rounded-xl bg-[#202020] shrink-0" />
          <div className="flex-1 space-y-2 min-w-0">
            <div className="h-3.5 w-2/3 rounded bg-[#202020]" />
            <div className="h-2.5 w-1/2 rounded bg-[#202020]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MessageListSkeleton() {
  return (
    <div className="space-y-5 p-6">
      {[0, 1, 2, 3, 4].map((i) => {
        const alignRight = i % 2 === 1;
        return (
          <div
            key={i}
            className={`flex items-end gap-3 animate-pulse ${
              alignRight ? 'justify-end' : 'justify-start'
            }`}
          >
            {!alignRight && <div className="h-9 w-9 rounded-xl bg-[#202020] shrink-0" />}
            <div
              className={`space-y-2 max-w-[65%] ${
                alignRight ? 'items-end flex flex-col' : ''
              }`}
            >
              <div className="h-3 w-20 rounded bg-[#202020]" />
              <div
                className={`h-12 rounded-2xl ${
                  alignRight ? 'w-48 bg-[#B51226]/20' : 'w-60 bg-[#171717]'
                }`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

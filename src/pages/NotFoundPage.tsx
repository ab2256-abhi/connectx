import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';

export function NotFoundPage() {
  return (
    <div className="min-h-[100dvh] bg-[#090909] text-white flex flex-col items-center justify-center px-6 text-center">
      <BrandLogo size="md" />
      <div className="mt-8 h-14 w-14 rounded-2xl bg-[#171717] border border-[#292929] flex items-center justify-center text-[#EF233C]">
        <Compass className="h-6 w-6" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-bold text-white">Page not found</h1>
      <p className="mt-2 text-sm text-[#A1A1AA] max-w-md">
        The ConnectX room or page you requested does not exist or may have moved.
      </p>
      <Link
        to="/dashboard"
        className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Go to Dashboard
      </Link>
    </div>
  );
}

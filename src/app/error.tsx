'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-16 bg-[#F7FBF8]">
      <div className="max-w-md w-full bg-white rounded-3xl border border-red-100 shadow-xl p-8 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Something Went Wrong
          </h1>
          <p className="text-xs text-gray-600 leading-relaxed">
            {error?.message || 'An unexpected error occurred while loading this page.'}
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={reset}
            className="px-5 py-2.5 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-black rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 bg-white hover:bg-emerald-50 text-gray-800 text-xs font-bold rounded-xl border border-emerald-200 transition-colors flex items-center gap-2"
          >
            <Home className="w-4 h-4 text-emerald-600" />
            <span>Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

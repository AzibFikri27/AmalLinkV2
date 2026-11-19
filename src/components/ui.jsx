import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * The three states every data view needs (R-27): loading, empty and error.
 * They are shared so every screen reads the same way.
 */

export function LoadingBlock({ label = 'Loading', rows = 3 }) {
  return (
    <div className="space-y-2.5" aria-busy="true" aria-live="polite">
      <p className="sr-only">{label}</p>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col gap-2"
          aria-hidden="true"
        >
          <div className="h-3.5 w-2/5 bg-gray-200 rounded" />
          <div className="h-3 w-1/4 bg-gray-100 rounded" />
        </div>
      ))}
    </div>
  );
}

export function ErrorBlock({ title = 'Could not load this', message, onRetry }) {
  return (
    <div role="alert" className="bg-amal-burgundyLight border border-amal-burgundy/25 rounded-2xl p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-5 h-5 text-amal-burgundy shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-amal-burgundy">{title}</p>
          {message ? <p className="text-xs text-gray-700 mt-1 break-words">{message}</p> : null}
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-xs font-semibold transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Try again</span>
        </button>
      ) : null}
    </div>
  );
}

export function EmptyBlock({ title, message, action = null, icon = null }) {
  return (
      <div className="bg-white rounded-lg border border-dashed border-gray-300 p-5 sm:p-6 text-center">
      {icon ? (
        <div className="w-12 h-12 rounded-full bg-amal-burgundyLight text-amal-burgundy flex items-center justify-center mx-auto mb-3">
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-base font-semibold text-gray-900 mb-1">{title}</h3>
      {message ? (
        <p className="text-xs text-gray-600 mb-4 max-w-sm mx-auto leading-relaxed">{message}</p>
      ) : (
        <div className="mb-3" />
      )}
      {action}
    </div>
  );
}

export function StatusBadge({ meta }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

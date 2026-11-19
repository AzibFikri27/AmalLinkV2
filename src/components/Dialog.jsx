import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared modal shell: focus trap, Escape to close, focus returned to the
 * element that opened it.
 */
export default function Dialog({ isOpen, title, description, onClose, children, labelledBy, variant = 'dialog' }) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    openerRef.current = document.activeElement;

    const focusables = () =>
      Array.from(dialogRef.current?.querySelectorAll(FOCUSABLE) || []).filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );

    const frame = window.requestAnimationFrame(() => {
      const items = focusables();
      (items[0] || dialogRef.current)?.focus();
    });

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;

      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      const opener = openerRef.current;
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus();
      }
      openerRef.current = null;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const titleId = labelledBy || 'dialog-title';

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-black/60 overflow-y-auto p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] sm:items-center sm:p-4 ${
        variant === 'sheet' ? 'items-end' : 'items-start'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-amal-cream border border-[#E7DACD] max-w-lg w-full shadow-card relative text-gray-800 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain ${
          variant === 'sheet' ? 'rounded-t-2xl p-5' : 'rounded-2xl p-5 my-auto'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute top-3 right-3 p-2.5 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-gray-200/70 text-gray-500 hover:text-gray-800 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <h2 id={titleId} className="font-display text-base font-semibold text-gray-900 leading-tight pr-8">
          {title}
        </h2>
        {description ? (
          <p className="text-[11px] text-gray-600 mt-0.5 mb-4">{description}</p>
        ) : (
          <div className="mb-3" />
        )}

        {children}
      </div>
    </div>
  );
}

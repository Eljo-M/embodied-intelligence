import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { CadAsset } from '../data/projectData';

function formatSourceSlide(slide?: number): string | null {
  if (typeof slide !== 'number' || Number.isNaN(slide)) return null;
  return `Source: Slide ${String(slide).padStart(2, '0')}`;
}

export interface CadPlateLightboxProps {
  assets: readonly CadAsset[];
  activeIndex: number;
  isOpen?: boolean;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export function CadPlateLightbox({
  assets,
  activeIndex,
  isOpen = true,
  onClose,
  onNavigate,
}: CadPlateLightboxProps): JSX.Element | null {
  const [zoomed, setZoomed] = useState<boolean>(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const visible = isOpen && assets.length > 0;
  const safeIndex =
    assets.length > 0
      ? ((activeIndex % assets.length) + assets.length) % assets.length
      : 0;
  const current = visible ? assets[safeIndex] : undefined;
  const hasMultiple = assets.length > 1;

  const handlePrev = useCallback((): void => {
    if (!hasMultiple) return;
    onNavigate((safeIndex - 1 + assets.length) % assets.length);
  }, [assets.length, hasMultiple, onNavigate, safeIndex]);

  const handleNext = useCallback((): void => {
    if (!hasMultiple) return;
    onNavigate((safeIndex + 1) % assets.length);
  }, [assets.length, hasMultiple, onNavigate, safeIndex]);

  useEffect(() => {
    setZoomed(false);
  }, [safeIndex, visible]);

  useEffect(() => {
    if (!visible) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowLeft' && hasMultiple) {
        event.preventDefault();
        handlePrev();
        return;
      }
      if (event.key === 'ArrowRight' && hasMultiple) {
        event.preventDefault();
        handleNext();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [handleNext, handlePrev, hasMultiple, onClose, visible]);

  if (!visible || !current) return null;

  const sourceSlideText = formatSourceSlide(current.sourceSlide);

  const handleStageBackdropClick = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cad-lightbox-title"
      className="fixed inset-0 z-50 flex flex-col bg-[#07090D]/[0.96]"
    >
      {/* Top inspector toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.11] bg-[#0C1017] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7FAEE3] tabular-nums">
            {current.plateCode}
          </span>
          <span aria-hidden="true" className="h-3 w-[1px] bg-white/[0.16]" />
          <h2
            id="cad-lightbox-title"
            className="truncate text-[13px] font-medium tracking-[-0.01em] text-[#F2F5F9] sm:text-[14px]"
          >
            {current.label}
          </h2>
          {sourceSlideText && (
            <>
              <span
                aria-hidden="true"
                className="hidden h-3 w-[1px] bg-white/[0.16] sm:inline-block"
              />
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#9CA7B8] tabular-nums">
                {sourceSlideText}
              </span>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasMultiple && (
            <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#9CA7B8] tabular-nums">
              {String(safeIndex + 1).padStart(2, '0')} /{' '}
              {String(assets.length).padStart(2, '0')}
            </span>
          )}

          <button
            type="button"
            aria-pressed={zoomed}
            onClick={() => setZoomed((prev) => !prev)}
            className={`rounded-[2px] border px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] tabular-nums transition-colors ${
              zoomed
                ? 'border-[#7FAEE3] bg-[#161E2C] text-[#7FAEE3]'
                : 'border-white/[0.14] bg-[#111722] text-[#F2F5F9] hover:border-[#7FAEE3]'
            }`}
          >
            {zoomed ? '1.6× Zoom' : '1× Fit'}
          </button>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close plate inspector"
            className="rounded-[2px] border border-white/[0.14] bg-[#111722] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:text-[#7FAEE3]"
          >
            Close [ESC]
          </button>
        </div>
      </div>

      {/* Main drafting stage */}
      <div
        onClick={handleStageBackdropClick}
        className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
      >
        <div
          className={`relative max-h-full w-full max-w-[1180px] overflow-auto rounded-[2px] border border-white/[0.16] bg-[#E2E6EC] p-4 sm:p-8 ${
            zoomed ? 'cursor-zoom-out' : 'flex cursor-zoom-in items-center justify-center'
          }`}
          onClick={() => setZoomed((prev) => !prev)}
        >
          {/* Corner registration ticks */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3 h-3 w-3 border-l border-t border-[#0C1017]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-3 h-3 w-3 border-r border-t border-[#0C1017]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l border-[#0C1017]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 border-b border-r border-[#0C1017]/35"
          />

          <div
            className={
              zoomed
                ? 'mx-auto flex w-[160%] items-center justify-center'
                : 'flex w-full items-center justify-center'
            }
          >
            <img
              key={current.id}
              src={current.src}
              alt={current.caption}
              className={`block object-contain ${
                zoomed
                  ? 'h-auto w-full max-w-none'
                  : 'max-h-[calc(100vh-228px)] w-auto max-w-full'
              } ${current.blendMultiply ? 'mix-blend-multiply' : ''}`}
            />
          </div>
        </div>
      </div>

      {/* Bottom caption and Prev/Next navigation bar */}
      <div className="flex flex-col gap-3 border-t border-white/[0.11] bg-[#0C1017] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-[13px] leading-[1.5] text-[#9CA7B8]">{current.caption}</p>

        {hasMultiple && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous plate"
              className="rounded-[2px] border border-white/[0.14] bg-[#111722] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:text-[#7FAEE3]"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next plate"
              className="rounded-[2px] border border-white/[0.14] bg-[#111722] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:text-[#7FAEE3]"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default CadPlateLightbox;

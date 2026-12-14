import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  TouchEvent as ReactTouchEvent,
} from 'react';
import { PROJECT_DATA } from '../data/projectData';
import type { CadAsset } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

export interface ValidationProps {
  onInspect: (assets: CadAsset[], index: number) => void;
}

const DEFAULT_SPLIT = 52;

function clampPercent(value: number): number {
  if (Number.isNaN(value)) return DEFAULT_SPLIT;
  return Math.min(100, Math.max(0, value));
}

function getStageBadgeStyle(status: string): {
  dot: string;
  badge: string;
} {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'ACTIVE DEVELOPMENT') {
    return {
      dot: 'bg-[#10B981]',
      badge: 'border-[#10B981]/35 bg-[#10B981]/[0.08] text-[#34D399]',
    };
  }
  if (normalized === 'DEVELOPMENT PREVIEW') {
    return {
      dot: 'bg-[#7FAEE3]',
      badge: 'border-[#5B8EC9]/45 bg-[#5B8EC9]/[0.12] text-[#7FAEE3]',
    };
  }
  if (normalized === 'PROTOTYPE IN DEVELOPMENT') {
    return {
      dot: 'bg-[#D97706]',
      badge: 'border-[#D97706]/45 bg-[#D97706]/[0.10] text-[#F59E0B]',
    };
  }
  return {
    dot: 'bg-[#7C889C]',
    badge: 'border-white/[0.14] bg-white/[0.03] text-[#9CA7B8]',
  };
}

function getMetricsGridClass(count: number): string {
  if (count >= 5) return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
  if (count === 4) return 'grid-cols-2 lg:grid-cols-4';
  if (count === 3) return 'grid-cols-1 sm:grid-cols-3';
  return 'grid-cols-1 sm:grid-cols-2';
}

function CornerCrosshairs({ tone = 'light' }: { tone?: 'light' | 'dark' }): JSX.Element {
  const stroke = tone === 'dark' ? 'rgba(7, 9, 13, 0.34)' : 'rgba(127, 174, 227, 0.55)';
  const positions = [
    'top-2 left-2',
    'top-2 right-2',
    'bottom-2 left-2',
    'bottom-2 right-2',
  ];

  return (
    <>
      {positions.map((pos) => (
        <svg
          key={pos}
          aria-hidden="true"
          viewBox="0 0 13 13"
          className={`pointer-events-none absolute z-10 h-3.5 w-3.5 ${pos}`}
          fill="none"
        >
          <line x1="6.5" y1="0" x2="6.5" y2="13" stroke={stroke} strokeWidth="1" />
          <line x1="0" y1="6.5" x2="13" y2="6.5" stroke={stroke} strokeWidth="1" />
        </svg>
      ))}
    </>
  );
}

export function Validation({ onInspect }: ValidationProps): JSX.Element {
  const { headline, stages, bom } = PROJECT_DATA.engineeringValidation;
  const feaStudies = PROJECT_DATA.feaStudies;

  const [activeStudyIndex, setActiveStudyIndex] = useState<number>(0);
  const [split, setSplit] = useState<number>(DEFAULT_SPLIT);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSweeping, setIsSweeping] = useState<boolean>(false);
  const prefersReduced = Boolean(useReducedMotion());

  useEffect(() => {
    if (!isSweeping || prefersReduced) return;
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number): void => {
      const elapsed = (now - start) * 0.001;
      setSplit(50 + Math.sin(elapsed * 1.45) * 38);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isSweeping, prefersReduced]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activePointerIdRef = useRef<number | null>(null);

  const safeStudyIndex =
    feaStudies.length > 0
      ? Math.min(Math.max(activeStudyIndex, 0), feaStudies.length - 1)
      : 0;
  const study = feaStudies[safeStudyIndex];
  const roundedSplit = Math.round(split);
  const feaPercent = 100 - roundedSplit;

  const allocatedRatio =
    bom.budgetLimitUsd > 0
      ? Math.min(100, (bom.estimatedTotalUsd / bom.budgetLimitUsd) * 100)
      : 0;

  const updateSplitFromClientX = useCallback((clientX: number): void => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const next = ((clientX - rect.left) / rect.width) * 100;
    setSplit(clampPercent(next));
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      activePointerIdRef.current = event.pointerId;
      setIsSweeping(false);
      setIsDragging(true);
      try {
        viewportRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture can throw on synthetic events.
      }
      updateSplitFromClientX(event.clientX);
    },
    [updateSplitFromClientX]
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      if (activePointerIdRef.current !== event.pointerId) return;
      updateSplitFromClientX(event.clientX);
    },
    [updateSplitFromClientX]
  );

  const handlePointerUpOrCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      if (activePointerIdRef.current !== event.pointerId) return;
      activePointerIdRef.current = null;
      setIsDragging(false);
      try {
        if (viewportRef.current?.hasPointerCapture(event.pointerId)) {
          viewportRef.current.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore release errors when pointer was already dropped.
      }
    },
    []
  );

  const handleTouchMove = useCallback(
    (event: ReactTouchEvent<HTMLDivElement>): void => {
      const touch = event.touches[0];
      if (!touch) return;
      updateSplitFromClientX(touch.clientX);
    },
    [updateSplitFromClientX]
  );

  const handleSliderKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>): void => {
      const step = event.shiftKey ? 10 : 3;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setIsSweeping(false);
        setSplit((prev) => clampPercent(prev - step));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setIsSweeping(false);
        setSplit((prev) => clampPercent(prev + step));
      } else if (event.key === 'Home') {
        event.preventDefault();
        setSplit(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setSplit(100);
      }
    },
    []
  );

  const handleTabKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>, index: number): void => {
      if (feaStudies.length === 0) return;
      let next: number | null = null;
      if (event.key === 'ArrowRight') {
        next = (index + 1) % feaStudies.length;
      } else if (event.key === 'ArrowLeft') {
        next = (index - 1 + feaStudies.length) % feaStudies.length;
      } else if (event.key === 'Home') {
        next = 0;
      } else if (event.key === 'End') {
        next = feaStudies.length - 1;
      }
      if (next !== null) {
        event.preventDefault();
        setIsSweeping(false);
        setActiveStudyIndex(next);
        setSplit(DEFAULT_SPLIT);
        tabRefs.current[next]?.focus();
      }
    },
    [feaStudies.length]
  );

  return (
    <section
      id="validation"
      aria-labelledby="validation-heading"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
            04 / ENGINEERING &amp; VALIDATION
          </p>

          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <h2
              id="validation-heading"
              className="text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9]"
            >
              {headline}
            </h2>
            <p className="max-w-[540px] text-[15px] leading-[1.6] text-[#9CA7B8]">
              Scrub directly between SolidWorks setup geometry and linear static FEA
              outputs, review the six-stage development ledger, and track preliminary
              hardware budget allocation.
            </p>
          </div>
        </ClipReveal>

        {study && (
          <ClipReveal delay={0.06} className="mt-10 md:mt-12">
            <div className="rounded-[2px] border border-white/[0.09] bg-[#0C1017]">
              <div
                role="tablist"
                aria-label="CAD to FEA simulation comparison studies"
                className="flex overflow-x-auto border-b border-white/[0.09]"
              >
                {feaStudies.map((item, index) => {
                  const isActive = index === safeStudyIndex;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`fea-tab-${item.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`fea-panel-${item.id}`}
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => {
                        setIsSweeping(false);
                        setActiveStudyIndex(index);
                        setSplit(DEFAULT_SPLIT);
                      }}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      className={`relative shrink-0 whitespace-nowrap border-r border-white/[0.09] px-4 py-3.5 text-left font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums transition-colors last:border-r-0 ${
                        isActive
                          ? 'bg-[#111722] text-[#F2F5F9]'
                          : 'bg-[#0C1017] text-[#7C889C] hover:bg-[#111722]/60 hover:text-[#F2F5F9]'
                      }`}
                    >
                      <span className="mr-2 text-[#7FAEE3]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span>{item.tabLabel}</span>
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 bottom-0 h-[2px] transition-colors ${
                          isActive ? 'bg-[#7FAEE3]' : 'bg-transparent'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div
                id={`fea-panel-${study.id}`}
                role="tabpanel"
                aria-labelledby={`fea-tab-${study.id}`}
                className="p-3 sm:p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-[14px] font-medium text-[#F2F5F9]">
                      {study.component}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#7C889C] tabular-nums">
                      {study.beforeAsset.plateCode} → {study.afterAsset.plateCode}
                    </span>
                  </div>
                  <span className="rounded-[2px] border border-[#5B8EC9]/45 bg-[#5B8EC9]/[0.12] px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.07em] text-[#7FAEE3] tabular-nums">
                    {study.metricBadge}
                  </span>
                </div>

                <div className="relative">
                  <div
                    ref={viewportRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUpOrCancel}
                    onPointerCancel={handlePointerUpOrCancel}
                    onTouchMove={handleTouchMove}
                    className="relative aspect-[16/9] sm:aspect-[16/8.6] cursor-ew-resize select-none overflow-hidden rounded-[2px] border border-white/[0.11] bg-[#E2E6EC] touch-none"
                  >
                    {/* Base (right) layer: FEA simulation output */}
                    <img
                      src={study.afterAsset.src}
                      alt={study.afterAsset.caption}
                      draggable={false}
                      className={`pointer-events-none h-full w-full select-none object-contain p-3 sm:p-5 ${
                        study.afterAsset.blendMultiply ? 'mix-blend-multiply' : ''
                      }`}
                    />

                    {/* Top (left) clipped layer: CAD setup geometry */}
                    <div
                      className="pointer-events-none absolute inset-0 bg-[#E2E6EC]"
                      style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                    >
                      <img
                        src={study.beforeAsset.src}
                        alt={study.beforeAsset.caption}
                        draggable={false}
                        className={`pointer-events-none h-full w-full select-none bg-[#E2E6EC] object-contain p-3 sm:p-5 ${
                          study.beforeAsset.blendMultiply ? 'mix-blend-multiply' : ''
                        }`}
                      />
                    </div>

                    <CornerCrosshairs tone="dark" />

                    {/* Pinned plate identification tags */}
                    <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[44%] truncate rounded-[2px] border border-white/[0.14] bg-[#07090D]/90 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F2F5F9]">
                      BEFORE · {study.beforeAsset.label}
                    </div>
                    <div className="pointer-events-none absolute right-3 top-3 z-10 max-w-[44%] truncate rounded-[2px] border border-white/[0.14] bg-[#07090D]/90 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F2F5F9]">
                      AFTER · {study.afterAsset.label}
                    </div>

                    {/* Draggable 1px vertical steel-blue divider + accessible slider grip */}
                    <div
                      className="absolute inset-y-0 z-20 -translate-x-1/2"
                      style={{ left: `${split}%` }}
                    >
                      <div
                        aria-hidden="true"
                        className="mx-auto h-full w-px bg-[#5B8EC9]"
                      />
                      <div
                        role="slider"
                        tabIndex={0}
                        aria-label="Compare CAD setup and FEA simulation"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={roundedSplit}
                        aria-valuetext={`CAD ${roundedSplit} percent, FEA ${feaPercent} percent`}
                        onKeyDown={handleSliderKeyDown}
                        onPointerDown={handlePointerDown}
                        className={`absolute left-1/2 top-1/2 flex h-12 w-7 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-[2px] border bg-[#07090D] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#7FAEE3] ${
                          isDragging
                            ? 'border-[#F2F5F9]'
                            : 'border-[#7FAEE3] hover:border-[#F2F5F9]'
                        }`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 18 16"
                          className="h-4 w-[18px]"
                          fill="none"
                        >
                          <polyline
                            points="6,4 2.5,8 6,12"
                            stroke="#7FAEE3"
                            strokeWidth="1.25"
                          />
                          <line
                            x1="9"
                            y1="3"
                            x2="9"
                            y2="13"
                            stroke="#F2F5F9"
                            strokeWidth="1"
                          />
                          <polyline
                            points="12,4 15.5,8 12,12"
                            stroke="#7FAEE3"
                            strokeWidth="1.25"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Live readout + quick preset bar (overlaid bottom-center on sm+, docked below on narrow screens) */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-white/[0.14] bg-[#07090D]/90 px-2.5 py-1.5 sm:absolute sm:bottom-3 sm:left-1/2 sm:z-20 sm:mt-0 sm:w-auto sm:-translate-x-1/2 sm:flex-nowrap sm:justify-center sm:gap-1.5">
                    <span className="px-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#F2F5F9] tabular-nums">
                      CAD {roundedSplit}% / FEA {feaPercent}%
                    </span>
                    <span aria-hidden="true" className="hidden h-3.5 w-px bg-white/[0.16] sm:block" />
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => { setIsSweeping(false); setSplit(100); }}
                        className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                          roundedSplit === 100
                            ? 'border-[#7FAEE3] bg-[#5B8EC9]/20 text-[#F2F5F9]'
                            : 'border-white/[0.12] bg-[#0C1017] text-[#9CA7B8] hover:border-white/[0.25] hover:text-[#F2F5F9]'
                        }`}
                      >
                        CAD
                      </button>
                      <button
                        type="button"
                        onClick={() => { setIsSweeping(false); setSplit(50); }}
                        className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em] tabular-nums transition-colors ${
                          roundedSplit === 50
                            ? 'border-[#7FAEE3] bg-[#5B8EC9]/20 text-[#F2F5F9]'
                            : 'border-white/[0.12] bg-[#0C1017] text-[#9CA7B8] hover:border-white/[0.25] hover:text-[#F2F5F9]'
                        }`}
                      >
                        50/50
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSweeping(false);
                          setSplit(0);
                        }}
                        className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                          !isSweeping && roundedSplit === 0
                            ? 'border-[#7FAEE3] bg-[#5B8EC9]/20 text-[#F2F5F9]'
                            : 'border-white/[0.12] bg-[#0C1017] text-[#9CA7B8] hover:border-white/[0.25] hover:text-[#F2F5F9]'
                        }`}
                      >
                        FEA
                      </button>
                      <button
                        type="button"
                        aria-pressed={isSweeping}
                        onClick={() => {
                          if (prefersReduced) {
                            setSplit((prev) => (prev > 50 ? 20 : 80));
                          } else {
                            setIsSweeping((prev) => !prev);
                          }
                        }}
                        className={`rounded-[2px] border px-2 py-1 font-mono text-[11px] uppercase tracking-[0.06em] transition-colors ${
                          isSweeping
                            ? 'border-[#7FAEE3] bg-[#5B8EC9]/25 text-[#7FAEE3]'
                            : 'border-white/[0.12] bg-[#0C1017] text-[#9CA7B8] hover:border-white/[0.25] hover:text-[#F2F5F9]'
                        }`}
                      >
                        {isSweeping ? 'Stop' : 'Sweep'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onInspect(
                            [study.beforeAsset, study.afterAsset],
                            roundedSplit >= 50 ? 0 : 1
                          )
                        }
                        className="rounded-[2px] border border-[#5B8EC9]/55 bg-[#111722] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.05em] text-[#7FAEE3] transition-colors hover:border-[#7FAEE3] hover:text-[#F2F5F9]"
                      >
                        Expand Plates [+]
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Synchronized hairline telemetry bar */}
              <div
                className={`grid gap-px border-t border-white/[0.09] bg-white/[0.09] ${getMetricsGridClass(study.metrics.length)}`}
              >
                {study.metrics.map((metric) => (
                  <div key={metric.label} className="bg-[#111722] px-4 py-3.5 sm:px-5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#7C889C]">
                      {metric.label}
                    </p>
                    <p className="mt-1 font-mono text-[13.5px] font-medium leading-[1.35] text-[#F2F5F9] tabular-nums">
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              {study.note && (
                <div className="border-t border-white/[0.08] bg-[#0C1017] px-4 py-2.5 sm:px-5">
                  <p className="font-mono text-[11px] leading-[1.55] text-[#7C889C]">
                    NOTE · {study.note}
                  </p>
                </div>
              )}
            </div>
          </ClipReveal>
        )}

        {/* 6-Stage Engineering Process Ledger */}
        <div className="mt-14">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7C889C] tabular-nums">
            <span>ENGINEERING PROCESS LEDGER</span>
            <span>01 — {String(stages.length).padStart(2, '0')}</span>
          </div>

          <ClipReveal>
            <ol className="divide-y divide-white/[0.09] border-b border-t border-white/[0.09] bg-[#0C1017]">
              {stages.map((stage) => {
                const badgeStyle = getStageBadgeStyle(stage.status);
                return (
                  <li
                    key={stage.index}
                    className="grid grid-cols-1 items-start gap-2.5 px-4 py-4 transition-colors hover:bg-[#111722] sm:px-6 md:grid-cols-[44px_minmax(190px,250px)_1fr_auto] md:items-center md:gap-6"
                  >
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
                      {stage.index}
                    </span>
                    <h3 className="text-[15px] font-medium leading-[1.3] tracking-[-0.015em] text-[#F2F5F9]">
                      {stage.title}
                    </h3>
                    <p className="text-[13.5px] leading-[1.58] text-[#9CA7B8]">
                      {stage.detail}
                    </p>
                    <span
                      className={`mt-1 inline-flex items-center gap-1.5 self-start whitespace-nowrap rounded-[2px] border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.06em] md:mt-0 md:self-center md:justify-self-end ${badgeStyle.badge}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-[1px] ${badgeStyle.dot}`}
                      />
                      <span>{stage.status}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </ClipReveal>
        </div>

        {/* Preliminary BOM Summary Bar paired with inline Spring 2027 validation status strip */}
        <ClipReveal delay={0.05} className="mt-10">
          <div className="overflow-hidden rounded-[2px] border border-white/[0.09] bg-[#0C1017]">
            <div className="p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-4 sm:items-center sm:gap-0 sm:divide-x sm:divide-white/[0.09]">
              <div className="sm:pr-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.13em] text-[#7FAEE3]">
                  PRELIMINARY BOM
                </p>
                <p className="mt-1 text-[14px] text-[#9CA7B8]">
                  Hardware budget summary
                </p>
              </div>
              <div className="sm:px-6">
                <p className="font-mono text-[24px] font-medium leading-none tracking-[-0.02em] text-[#F2F5F9] tabular-nums">
                  ${bom.estimatedTotalUsd}
                </p>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.09em] text-[#7C889C]">
                  ESTIMATED TOTAL
                </p>
              </div>
              <div className="sm:px-6">
                <p className="font-mono text-[24px] font-medium leading-none tracking-[-0.02em] text-[#F2F5F9] tabular-nums">
                  ${bom.budgetLimitUsd}
                </p>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.09em] text-[#7C889C]">
                  BUDGET LIMIT
                </p>
              </div>
              <div className="sm:pl-6">
                <p className="font-mono text-[24px] font-medium leading-none tracking-[-0.02em] text-[#7FAEE3] tabular-nums">
                  ${bom.remainingUsd}
                </p>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.09em] text-[#7C889C]">
                  REMAINING MARGIN
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-white/[0.08] pt-4">
              <div className="flex items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.09em] tabular-nums">
                <span className="text-[#7C889C]">BUDGET ALLOCATION</span>
                <span className="text-[#F2F5F9]">
                  {allocatedRatio.toFixed(1)}% ALLOCATED
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Preliminary BOM budget allocation"
                aria-valuemin={0}
                aria-valuemax={bom.budgetLimitUsd}
                aria-valuenow={bom.estimatedTotalUsd}
                className="mt-2 w-full border border-white/[0.14] bg-[#07090D] p-[2px]"
              >
                <div
                  className="h-[3px] bg-[#5B8EC9]"
                  style={{ width: `${allocatedRatio}%` }}
                />
              </div>
            </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-white/[0.09] bg-[#090D14] px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[#D97706]"
                />
                <span className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#9CA7B8]">
                  SPRING 2027 FABRICATION &amp; BENCH-TEST INSTRUMENTATION — VALIDATION PENDING
                </span>
              </div>
              <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.09em] text-[#7FAEE3] tabular-nums">
                ${bom.estimatedTotalUsd} / ${bom.budgetLimitUsd} BOM
              </span>
            </div>
          </div>
        </ClipReveal>
      </div>
    </section>
  );
}

export default Validation;

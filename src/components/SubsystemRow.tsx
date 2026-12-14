import { useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { CadAsset, Subsystem } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

function formatSourceSlide(slide?: number): string | null {
  if (typeof slide !== 'number' || Number.isNaN(slide)) return null;
  return `Slide ${String(slide).padStart(2, '0')}`;
}

export interface SubsystemRowProps {
  subsystem: Subsystem;
  reverse?: boolean;
  onInspect: (assets: CadAsset[], initialIndex: number) => void;
}

export function SubsystemRow({
  subsystem,
  reverse = false,
  onInspect,
}: SubsystemRowProps): JSX.Element {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [blueprintMode, setBlueprintMode] = useState<boolean>(false);
  const plateBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handlePlateKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    idx: number
  ): void => {
    if (subsystem.assets.length <= 1) return;
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (idx + 1) % subsystem.assets.length;
    else if (event.key === 'ArrowLeft')
      next = (idx - 1 + subsystem.assets.length) % subsystem.assets.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = subsystem.assets.length - 1;
    if (next !== null) {
      event.preventDefault();
      setActiveIdx(next);
      plateBtnRefs.current[next]?.focus();
    }
  };

  const assets = subsystem.assets;
  const safeIdx = assets.length > 0 ? Math.min(activeIdx, assets.length - 1) : 0;
  const activeAsset = assets[safeIdx];
  const slideLabel = activeAsset ? formatSourceSlide(activeAsset.sourceSlide) : null;
  const allowBlueprint = Boolean(activeAsset?.blendMultiply);
  const isBlueprintActive = allowBlueprint && blueprintMode;

  const handleOpenLightbox = (): void => {
    if (assets.length === 0) return;
    onInspect([...assets], safeIdx);
  };

  return (
    <article id={subsystem.id} className="scroll-mt-20 py-14 md:py-20">
      <div
        className={`grid grid-cols-1 items-start gap-8 lg:gap-12 ${
          reverse
            ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
            : 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
        }`}
      >
        {/* 60% CAD visual plate column */}
        <div className={reverse ? 'lg:order-2' : 'lg:order-1'}>
          <ClipReveal>
            <div className="rounded-[2px] border border-white/[0.11] bg-[#0C1017]">
              {activeAsset ? (
                <>
                  {/* Top plate metadata micro-strip */}
                  <div className="flex items-center justify-between gap-3 border-b border-white/[0.09] px-3.5 py-2.5 sm:px-4">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.1em] text-[#7FAEE3] tabular-nums">
                        {activeAsset.plateCode}
                      </span>
                      <span
                        aria-hidden="true"
                        className="h-3 w-[1px] shrink-0 bg-white/[0.14]"
                      />
                      <span className="truncate font-mono text-[11px] text-[#9CA7B8]">
                        {activeAsset.label}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!allowBlueprint}
                        aria-pressed={isBlueprintActive}
                        onClick={() => setBlueprintMode((prev) => !prev)}
                        className={`rounded-[2px] border px-2 py-1 font-mono text-[10.5px] uppercase tracking-[0.06em] transition-colors ${
                          !allowBlueprint
                            ? 'cursor-not-allowed border-white/[0.06] bg-[#07090D] text-[#7C889C]/50'
                            : isBlueprintActive
                              ? 'border-[#7FAEE3] bg-[#111722] text-[#7FAEE3]'
                              : 'border-white/[0.12] bg-[#07090D] text-[#9CA7B8] hover:border-[#7FAEE3] hover:text-[#F2F5F9]'
                        }`}
                      >
                        Blueprint
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenLightbox}
                        aria-label={`Expand ${activeAsset.label}`}
                        className="rounded-[2px] border border-white/[0.12] bg-[#111722] px-2.5 py-1 font-mono text-[11px] tracking-[0.04em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:text-[#7FAEE3]"
                      >
                        Expand [+]
                      </button>
                    </div>
                  </div>

                  {/* Calibrated SolidWorks CAD drafting viewport */}
                  <button
                    type="button"
                    onClick={handleOpenLightbox}
                    aria-label={`Inspect ${activeAsset.label} full screen`}
                                        className={`group relative flex aspect-[4/3] w-full cursor-zoom-in items-center justify-center overflow-hidden p-4 transition-colors duration-300 sm:p-6 ${
                      isBlueprintActive ? 'bg-[#0A1322]' : 'bg-[#E2E6EC]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-2.5 top-2.5 h-2.5 w-2.5 border-l border-t border-[#0C1017]/30"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-2.5 h-2.5 w-2.5 border-r border-t border-[#0C1017]/30"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b border-l border-[#0C1017]/30"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r border-[#0C1017]/30"
                    />

                    <img
                      key={activeAsset.id}
                      src={activeAsset.src}
                      alt={activeAsset.caption}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-contain transition-all duration-300 ease-out group-hover:scale-[1.015] ${
                        isBlueprintActive
                          ? 'mix-blend-screen [filter:invert(0.92)_hue-rotate(184deg)_saturate(1.45)_contrast(1.16)_brightness(0.94)]'
                          : activeAsset.blendMultiply
                            ? 'mix-blend-multiply'
                            : ''
                      }`}
                    />
                  </button>

                  {/* Caption bar */}
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-white/[0.09] px-3.5 py-2.5 sm:px-4">
                    <p className="text-[12.5px] leading-[1.45] text-[#9CA7B8]">
                      {activeAsset.caption}
                    </p>
                    <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-[#7C889C] tabular-nums">
                      {slideLabel ? `${slideLabel} · ` : ''}
                      {String(safeIdx + 1).padStart(2, '0')} /{' '}
                      {String(assets.length).padStart(2, '0')}
                    </span>
                  </div>

                  {/* Sleek 44px-tall horizontal numbered plate selector strip */}
                  {assets.length > 1 && (
                    <div
                      role="group"
                      aria-label={`${subsystem.title} CAD plates`}
                      className="flex h-[44px] items-stretch divide-x divide-white/[0.09] overflow-x-auto border-t border-white/[0.09] bg-[#07090D]"
                    >
                      {assets.map((asset, idx) => {
                        const isSelected = idx === safeIdx;
                        const plateNum = String(idx + 1).padStart(2, '0');
                        return (
                          <button
                            key={asset.id}
                            ref={(el) => {
                              plateBtnRefs.current[idx] = el;
                            }}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={`Select ${plateNum} ${asset.label}`}
                            onClick={() => setActiveIdx(idx)}
                            onKeyDown={(event) => handlePlateKeyDown(event, idx)}
                            className={`relative flex h-full shrink-0 items-center gap-2 whitespace-nowrap px-3.5 font-mono text-[11px] tracking-[0.04em] transition-colors sm:px-4 ${
                              isSelected
                                ? 'bg-[#111722] text-[#F2F5F9]'
                                : 'bg-[#07090D] text-[#9CA7B8] hover:bg-[#0C1017] hover:text-[#F2F5F9]'
                            }`}
                          >
                            <span
                              className={`tabular-nums ${
                                isSelected ? 'text-[#7FAEE3]' : 'text-[#7C889C]'
                              }`}
                            >
                              {plateNum}
                            </span>
                            <span>{asset.label}</span>
                            {isSelected && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 bottom-0 h-[2px] bg-[#7FAEE3]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-[#0C1017] font-mono text-[11px] uppercase tracking-[0.12em] text-[#7C889C]">
                  {subsystem.status}
                </div>
              )}
            </div>
          </ClipReveal>
        </div>

        {/* 40% editorial spec column */}
        <div className={reverse ? 'lg:order-1' : 'lg:order-2'}>
          <ClipReveal delay={0.07}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
                {subsystem.index} / {subsystem.title.toUpperCase()}
              </p>
              <span className="rounded-[2px] border border-white/[0.11] bg-[#0C1017] px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#9CA7B8]">
                {subsystem.status}
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-4 border-b border-white/[0.09] pb-4">
              <h3 className="text-[clamp(1.5rem,2.4vw,2.05rem)] font-medium leading-[1.12] tracking-[-0.028em] text-[#F2F5F9]">
                {subsystem.title}
              </h3>
              <span className="shrink-0 font-mono text-[13px] font-medium uppercase tracking-[0.06em] text-[#7FAEE3] tabular-nums">
                {subsystem.dof} DOF
              </span>
            </div>

            <p className="mt-4 text-[14px] leading-[1.65] text-[#9CA7B8] sm:text-[15px]">
              {subsystem.summary}
            </p>

            <ul className="mt-6 space-y-2.5">
              {subsystem.highlights.map((highlight) => (
                <li
                  key={highlight}
                  className="flex items-start gap-3 text-[13.5px] leading-[1.5] text-[#F2F5F9]/90 sm:text-[14px]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-[0.65em] block h-[1px] w-3.5 shrink-0 border-t border-dashed border-[#7FAEE3]/80"
                  />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-7 border-t border-white/[0.12]">
              {subsystem.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-baseline justify-between gap-4 border-b border-white/[0.09] py-2.5"
                >
                  <dt className="text-[11px] uppercase leading-[1.4] tracking-[0.06em] text-[#9CA7B8]">
                    {spec.label}
                  </dt>
                  <dd className="text-right font-mono text-[12px] leading-[1.4] text-[#F2F5F9] tabular-nums">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </ClipReveal>
        </div>
      </div>
    </article>
  );
}

export default SubsystemRow;

import { useCallback, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { PROJECT_DATA } from '../data/projectData';
import type { CadAsset } from '../data/projectData';
import { CadViewport } from './CadViewport';
import { ClipReveal } from './ClipReveal';
import { SubsystemRow } from './SubsystemRow';

function getOverviewTabLabel(asset: CadAsset, index: number): string {
  const lower = `${asset.src} ${asset.label}`.toLowerCase();
  if (lower.includes('iso') || index === 0) return '01 Isometric · Slide 09';
  if (lower.includes('extended') || index === 1) return '02 Extended Reach · Slide 10';
  return asset.label;
}

export interface TechnologyProps {
  onInspect: (assets: CadAsset[], initialIndex: number) => void;
}

export function Technology({ onInspect }: TechnologyProps): JSX.Element {
  const [overviewIdx, setOverviewIdx] = useState<number>(0);
  const [overviewBlueprint, setOverviewBlueprint] = useState<boolean>(false);
  const [selectedSubsystemId, setSelectedSubsystemId] = useState<string>(
    PROJECT_DATA.subsystems[0]?.id ?? ''
  );
  const prefersReduced = useReducedMotion();

  const { eyebrow, headline, summary } = PROJECT_DATA.technology;
  const overviewPlates = PROJECT_DATA.cadViewer.overviewPlates;
  const safeOverviewIdx =
    overviewPlates.length > 0 ? Math.min(overviewIdx, overviewPlates.length - 1) : 0;
  const activePlate = overviewPlates[safeOverviewIdx];

  const handleSelectSubsystem = useCallback(
    (subsystemId: string): void => {
      setSelectedSubsystemId(subsystemId);
      const target = document.getElementById(subsystemId);
      if (target) {
        target.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    },
    [prefersReduced]
  );

  const handleInspectOverview = (): void => {
    if (overviewPlates.length === 0) return;
    onInspect([...overviewPlates], safeOverviewIdx);
  };

  return (
    <section
      id="technology"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
            {eyebrow}
          </p>

          <h2 className="mt-4 text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9]">
            {headline}
          </h2>

          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-[560px] text-[15px] leading-[1.6] text-[#9CA7B8] sm:text-[16px]">
              {summary}
            </p>

            <p className="inline-flex w-fit flex-wrap items-center gap-x-1.5 rounded-[2px] border border-white/[0.11] bg-[#0C1017] px-3.5 py-2 font-mono text-[11px] tracking-[0.02em] text-[#9CA7B8] tabular-nums sm:text-[12px]">
              <span>15 Hand + 3 Wrist/Forearm + 1 Elbow + 3 Shoulder =</span>
              <span className="font-medium text-[#7FAEE3]">22 DOF</span>
            </p>
          </div>
        </ClipReveal>

        {/* Interactive 3D Kinematic Viewport + Subsystem Jump Index */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:mt-12 lg:grid-cols-12 lg:items-stretch">
          <div className="min-w-0 lg:col-span-9">
            <CadViewport
              modelUrl={PROJECT_DATA.cadViewer.modelUrl}
              onSelectSubsystem={handleSelectSubsystem}
            />
          </div>

          <aside className="flex flex-col justify-between rounded-[2px] border border-white/[0.11] bg-[#0C1017] lg:col-span-3">
            <div>
              <div className="border-b border-white/[0.09] px-4 py-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7FAEE3]">
                22-DOF Architecture
              </div>
              <p className="border-b border-white/[0.08] px-4 py-3 text-[12.5px] leading-[1.55] text-[#9CA7B8]">
                Select any subsystem below or click a joint callout in the 3D viewport to inspect its SolidWorks CAD plates and mechanical specifications.
              </p>
            </div>

            <nav
              aria-label="Jump to subsystem breakdown"
              className="flex-1 bg-[#07090D]/50"
            >
              <div className="border-b border-white/[0.08] px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7C889C]">
                Subsystems · Jump Index
              </div>
              <ul className="divide-y divide-white/[0.08]">
                {PROJECT_DATA.subsystems.map((subsystem) => {
                  const isSelected = selectedSubsystemId === subsystem.id;
                  return (
                    <li key={subsystem.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectSubsystem(subsystem.id)}
                        className={`relative flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#111722] text-[#F2F5F9]'
                            : 'text-[#9CA7B8] hover:bg-[#111722]/70 hover:text-[#F2F5F9]'
                        }`}
                      >
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 w-[2px] bg-[#7FAEE3]"
                          />
                        )}
                        <span className="flex min-w-0 items-center gap-2.5 font-mono text-[11px] tracking-[0.03em]">
                          <span className="shrink-0 text-[#7FAEE3] tabular-nums">
                            {subsystem.index}
                          </span>
                          <span className="truncate font-sans text-[12.5px] font-medium tracking-[-0.01em]">
                            {subsystem.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-[#9CA7B8] tabular-nums">
                          {subsystem.dof} DOF ↓
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="border-t border-white/[0.09] px-4 py-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#7C889C] tabular-nums">
              4 Subsystems · 22 DOF Total
            </div>
          </aside>
        </div>

        {/* Prominent Architectural Full-Arm CAD Reference Block (Slide 09 / Slide 10) */}
        {activePlate && (
          <ClipReveal delay={0.05}>
            <div className="mt-10 rounded-[2px] border border-white/[0.11] bg-[#0C1017] md:mt-12">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.09] px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7FAEE3] tabular-nums">
                    {activePlate.plateCode}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-3 w-[1px] shrink-0 bg-white/[0.14]"
                  />
                  <h3 className="truncate font-mono text-[11px] uppercase tracking-[0.1em] text-[#F2F5F9]">
                    Full-Arm SolidWorks CAD Reference
                  </h3>
                  {typeof activePlate.sourceSlide === 'number' && (
                    <span className="hidden rounded-[2px] border border-white/[0.1] bg-[#111722] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#9CA7B8] tabular-nums sm:inline-block">
                      Slide {String(activePlate.sourceSlide).padStart(2, '0')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {overviewPlates.length > 1 && (
                    <div
                      role="group"
                      aria-label="Full-arm CAD view toggle"
                      className="inline-flex h-[32px] divide-x divide-white/[0.11] overflow-hidden rounded-[2px] border border-white/[0.11] bg-[#07090D]"
                    >
                      {overviewPlates.slice(0, 2).map((plate, idx) => {
                        const isActive = idx === safeOverviewIdx;
                        return (
                          <button
                            key={plate.id}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setOverviewIdx(idx)}
                            className={`relative px-3 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors ${
                              isActive
                                ? 'bg-[#111722] text-[#F2F5F9]'
                                : 'bg-[#07090D] text-[#9CA7B8] hover:bg-[#0C1017] hover:text-[#F2F5F9]'
                            }`}
                          >
                            {getOverviewTabLabel(plate, idx)}
                            {isActive && (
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

                  <button
                    type="button"
                    aria-pressed={overviewBlueprint}
                    onClick={() => setOverviewBlueprint((prev) => !prev)}
                    className={`inline-flex h-[32px] shrink-0 items-center rounded-[2px] border px-3 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors ${
                      overviewBlueprint
                        ? 'border-[#7FAEE3] bg-[#111722] text-[#7FAEE3]'
                        : 'border-white/[0.14] bg-[#07090D] text-[#9CA7B8] hover:border-[#7FAEE3] hover:text-[#F2F5F9]'
                    }`}
                  >
                    Blueprint
                  </button>

                  <button
                    type="button"
                    onClick={handleInspectOverview}
                    aria-label={`Inspect ${activePlate.label} in lightbox`}
                    className="inline-flex h-[32px] shrink-0 items-center rounded-[2px] border border-white/[0.14] bg-[#111722] px-3 font-mono text-[11px] tracking-[0.04em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:text-[#7FAEE3]"
                  >
                    Inspect [+]
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleInspectOverview}
                aria-label={`Inspect ${activePlate.label} full screen`}
                className={`group relative flex w-full cursor-zoom-in items-center justify-center overflow-hidden px-6 py-8 transition-colors duration-300 sm:px-10 sm:py-10 ${
                  overviewBlueprint ? 'bg-[#0A1322]' : 'bg-[#E2E6EC]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3 h-3 w-3 border-l border-t border-[#0C1017]/30"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-3 h-3 w-3 border-r border-t border-[#0C1017]/30"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l border-[#0C1017]/30"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 border-b border-r border-[#0C1017]/30"
                />

                <img
                  key={activePlate.id}
                  src={activePlate.src}
                  alt={activePlate.caption}
                  loading="lazy"
                  decoding="async"
                  className={`h-[300px] w-full object-contain transition-all duration-300 ease-out group-hover:scale-[1.015] sm:h-[380px] lg:h-[440px] ${
                    overviewBlueprint
                      ? 'mix-blend-screen [filter:invert(0.92)_hue-rotate(184deg)_saturate(1.45)_contrast(1.16)_brightness(0.94)]'
                      : activePlate.blendMultiply
                        ? 'mix-blend-multiply'
                        : ''
                  }`}
                />
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] px-4 py-2.5 sm:px-5">
                <p className="text-[12.5px] leading-[1.45] text-[#9CA7B8]">
                  {activePlate.caption}
                </p>
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-[#7C889C] tabular-nums">
                  {activePlate.label} · {String(safeOverviewIdx + 1).padStart(2, '0')} /{' '}
                  {String(overviewPlates.length).padStart(2, '0')}
                </span>
              </div>
            </div>
          </ClipReveal>
        )}

        {/* Four alternating subsystem breakdowns */}
        <div className="mt-12 divide-y divide-white/[0.09] border-t border-white/[0.09] md:mt-16">
          {PROJECT_DATA.subsystems.map((subsystem, idx) => (
            <SubsystemRow
              key={subsystem.id}
              subsystem={subsystem}
              reverse={idx % 2 === 1}
              onInspect={onInspect}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default Technology;

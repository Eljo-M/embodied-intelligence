import { useCallback, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PROJECT_DATA } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function getStepStatusDotColor(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'ACTIVE DEVELOPMENT') return 'bg-[#10B981]';
  if (normalized === 'IN DEVELOPMENT') return 'bg-[#5B8EC9]';
  if (normalized === 'PLANNED') return 'bg-[#D97706]';
  return 'bg-[#7C889C]';
}

interface SignalConnectorProps {
  index: number;
  highlighted: boolean;
  prefersReduced: boolean;
}

function HorizontalConnector({
  index,
  highlighted,
  prefersReduced,
}: SignalConnectorProps): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="hidden lg:flex lg:w-9 xl:w-12 shrink-0 items-center justify-center"
    >
      <svg
        viewBox="0 0 48 16"
        className="w-full h-4 overflow-visible"
        fill="none"
      >
        <line
          x1="0"
          y1="8"
          x2="41"
          y2="8"
          stroke={highlighted ? 'rgba(127, 174, 227, 0.45)' : 'rgba(255, 255, 255, 0.18)'}
          strokeWidth="1"
        />
        {!prefersReduced && (
          <line
            x1="0"
            y1="8"
            x2="41"
            y2="8"
            stroke="#7FAEE3"
            strokeWidth="1.5"
            className="signal-pulse-line"
            style={{ animationDelay: `${index * 0.42}s` }}
          />
        )}
        <polygon
          points="40,4.5 47,8 40,11.5"
          fill={highlighted ? '#7FAEE3' : 'rgba(156, 167, 184, 0.55)'}
        />
      </svg>
    </div>
  );
}

function VerticalConnector({
  index,
  highlighted,
  prefersReduced,
}: SignalConnectorProps): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="flex lg:hidden h-7 w-full items-center justify-center"
    >
      <svg
        viewBox="0 0 16 28"
        className="w-4 h-7 overflow-visible"
        fill="none"
      >
        <line
          x1="8"
          y1="0"
          x2="8"
          y2="21"
          stroke={highlighted ? 'rgba(127, 174, 227, 0.45)' : 'rgba(255, 255, 255, 0.18)'}
          strokeWidth="1"
        />
        {!prefersReduced && (
          <line
            x1="8"
            y1="0"
            x2="8"
            y2="21"
            stroke="#7FAEE3"
            strokeWidth="1.5"
            className="signal-pulse-line"
            style={{ animationDelay: `${index * 0.42}s` }}
          />
        )}
        <polygon
          points="4.5,20 8,27 11.5,20"
          fill={highlighted ? '#7FAEE3' : 'rgba(156, 167, 184, 0.55)'}
        />
      </svg>
    </div>
  );
}

export function Intelligence(): JSX.Element {
  const { headline, status, summary, pipeline } = PROJECT_DATA.intelligence;
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const prefersReduced = Boolean(useReducedMotion());

  const safeIndex =
    pipeline.length > 0 ? Math.min(Math.max(activeIndex, 0), pipeline.length - 1) : 0;
  const activeStage = pipeline[safeIndex];

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>, index: number): void => {
      if (pipeline.length === 0) return;
      let next: number | null = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        next = (index + 1) % pipeline.length;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        next = (index - 1 + pipeline.length) % pipeline.length;
      } else if (event.key === 'Home') {
        next = 0;
      } else if (event.key === 'End') {
        next = pipeline.length - 1;
      }
      if (next !== null) {
        event.preventDefault();
        setActiveIndex(next);
        buttonRefs.current[next]?.focus();
      }
    },
    [pipeline.length]
  );

  return (
    <section
      id="intelligence"
      aria-labelledby="intelligence-heading"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
              03 / INTELLIGENCE
            </p>
            <div className="inline-flex items-center gap-2 self-start rounded-[2px] border border-white/[0.12] bg-[#0C1017] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#F2F5F9] md:self-auto">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[#D97706]"
              />
              <span>{status}</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end lg:gap-8">
            <h2
              id="intelligence-heading"
              className="text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9] lg:col-span-5"
            >
              {headline}
            </h2>
            <p className="max-w-[640px] text-[15px] leading-[1.65] text-[#9CA7B8] sm:text-[16px] lg:col-span-7 lg:justify-self-end">
              {summary}
            </p>
          </div>
        </ClipReveal>

        <ClipReveal delay={0.08} className="mt-10 md:mt-14">
          <div className="cad-grid-bg rounded-[2px] border border-white/[0.09] bg-[#0C1017] p-4 sm:p-6 lg:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.09] pb-3.5 font-mono text-[11px] uppercase tracking-[0.11em] text-[#7C889C] tabular-nums">
              <span>SIGNAL-FLOW ARCHITECTURE · {pipeline.length} STAGES</span>
              <span>SELECT STAGE TO INSPECT INTERFACE</span>
            </div>

            <div
              role="group"
              aria-label="Intelligence and control signal-flow pipeline"
              className="flex flex-col lg:flex-row lg:items-stretch"
            >
              {pipeline.map((stage, index) => {
                const isSelected = index === safeIndex;
                const isConnectorHighlighted =
                  index === safeIndex || index + 1 === safeIndex;

                return (
                  <div
                    key={stage.step}
                    className="flex flex-col lg:flex-1 lg:flex-row lg:items-stretch"
                  >
                    <button
                      ref={(el) => {
                        buttonRefs.current[index] = el;
                      }}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setActiveIndex(index)}
                      onFocus={() => setActiveIndex(index)}
                      onKeyDown={(event) => handleKeyDown(event, index)}
                      className={`group relative flex w-full flex-1 flex-col justify-between rounded-[2px] border p-5 text-left transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-[#7FAEE3] ${
                        isSelected
                          ? 'border-[#5B8EC9] bg-[#111722]'
                          : 'border-white/[0.09] bg-[#07090D] hover:border-white/[0.2] hover:bg-[#111722]/70'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-0 h-[2px] transition-colors ${
                          isSelected ? 'bg-[#7FAEE3]' : 'bg-transparent'
                        }`}
                      />

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-[11px] uppercase tracking-[0.14em] tabular-nums ${
                              isSelected ? 'text-[#7FAEE3]' : 'text-[#7C889C]'
                            }`}
                          >
                            {stage.step}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#9CA7B8]">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-[1px] ${getStepStatusDotColor(stage.status)}`}
                            />
                            <span className="truncate">{stage.status}</span>
                          </span>
                        </div>

                        <h3 className="mt-4 text-[17px] font-medium leading-[1.25] tracking-[-0.02em] text-[#F2F5F9]">
                          {stage.label}
                        </h3>
                        <p className="mt-2 text-[13.5px] leading-[1.58] text-[#9CA7B8]">
                          {stage.detail}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-3 font-mono text-[11px] uppercase tracking-[0.09em]">
                        <span className={isSelected ? 'text-[#7FAEE3]' : 'text-[#7C889C] group-hover:text-[#9CA7B8]'}>
                          {isSelected ? 'SELECTED STAGE' : 'INTERFACE NOTE'}
                        </span>
                        <span aria-hidden="true" className={isSelected ? 'text-[#7FAEE3]' : 'text-[#7C889C]'}>
                          {isSelected ? '—' : '→'}
                        </span>
                      </div>
                    </button>

                    {index < pipeline.length - 1 && (
                      <>
                        <HorizontalConnector
                          index={index}
                          highlighted={isConnectorHighlighted}
                          prefersReduced={prefersReduced}
                        />
                        <VerticalConnector
                          index={index}
                          highlighted={isConnectorHighlighted}
                          prefersReduced={prefersReduced}
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Closed-loop return telemetry bus (Actuation -> Sensing) */}
            <div
              aria-hidden="true"
              className="mt-4 flex items-center gap-3 rounded-[2px] border border-white/[0.08] bg-[#07090D]/80 px-3.5 py-2"
            >
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-[#7FAEE3]">
                ← FEEDBACK LOOP
              </span>
              <svg viewBox="0 0 400 10" className="h-2.5 flex-1 overflow-visible" fill="none" preserveAspectRatio="none">
                <line x1="0" y1="5" x2="400" y2="5" stroke="rgba(127, 174, 227, 0.24)" strokeWidth="1" strokeDasharray="4 4" />
                {!prefersReduced && (
                  <line
                    x1="400"
                    y1="5"
                    x2="0"
                    y2="5"
                    stroke="#7FAEE3"
                    strokeWidth="1.4"
                    className="signal-pulse-line"
                  />
                )}
              </svg>
              <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C889C] sm:inline">
                ACTUATION → POSITIONING &amp; END STOPS
              </span>
            </div>

            {activeStage && (
              <div
                aria-live="polite"
                className="mt-5 rounded-[2px] border border-white/[0.09] bg-[#111722] px-4 py-3.5 sm:px-5"
              >
                <motion.div
                  key={activeStage.step}
                  initial={prefersReduced ? false : { opacity: 0.72, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { duration: 0.22, ease: EDITORIAL_EASE }
                  }
                  className="flex flex-col gap-2 md:flex-row md:items-baseline md:gap-5"
                >
                  <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.11em] text-[#7FAEE3] tabular-nums">
                    <span>STAGE {activeStage.step}</span>
                    <span aria-hidden="true" className="text-white/25">/</span>
                    <span>{activeStage.label}</span>
                  </div>
                  <p className="text-[13.5px] leading-[1.58] text-[#F2F5F9]/90">
                    {activeStage.interfaceNote}
                  </p>
                </motion.div>
              </div>
            )}
          </div>
        </ClipReveal>
      </div>
    </section>
  );
}

export default Intelligence;

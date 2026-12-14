import { PROJECT_DATA } from '../data/projectData';
import type { RoadmapPhase } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

function getPhaseStatusTextColor(status: RoadmapPhase['status']): string {
  switch (status) {
    case 'Completed':
      return 'text-[#34D399]';
    case 'Active Development':
      return 'text-[#7FAEE3]';
    case 'Upcoming':
      return 'text-[#F59E0B]';
    case 'Planned':
      return 'text-[#9CA7B8]';
  }
}

export function Roadmap(): JSX.Element {
  const phases = PROJECT_DATA.roadmap;
  const total = phases.length;

  const activeIndex = phases.findIndex((p) => p.status === 'Active Development');
  const completedCount = phases.filter((p) => p.status === 'Completed').length;

  const colWidthPct = total > 0 ? 100 / total : 0;
  const completedSegmentPct =
    activeIndex > 0 ? activeIndex * colWidthPct : completedCount * colWidthPct;
  const activeSegmentPct = activeIndex >= 0 ? colWidthPct * 0.55 : 0;

  return (
    <section
      id="roadmap"
      aria-labelledby="roadmap-heading"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
            05 / DEVELOPMENT ROADMAP
          </p>
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <h2
              id="roadmap-heading"
              className="text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9]"
            >
              Development roadmap.
            </h2>
            <p className="font-mono text-[11px] uppercase tracking-[0.11em] text-[#7C889C] tabular-nums">
              FALL 2026 — SPRING 2027 · {total} PHASES
            </p>
          </div>
        </ClipReveal>

        <div className="relative mt-12 md:mt-16">
          {/* Desktop continuous 1px horizontal hairline rule + highlighted progress segments */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-[10px] hidden h-px bg-white/[0.14] lg:block"
          >
            {completedSegmentPct > 0 && (
              <div
                className="absolute left-0 top-0 h-px bg-[#10B981]"
                style={{ width: `${Math.min(100, completedSegmentPct)}%` }}
              />
            )}
            {activeSegmentPct > 0 && (
              <div
                className="absolute top-0 h-px bg-[#7FAEE3]"
                style={{
                  left: `${Math.min(100, completedSegmentPct)}%`,
                  width: `${Math.min(100 - completedSegmentPct, activeSegmentPct)}%`,
                }}
              />
            )}
          </div>

          <ol className="grid grid-cols-1 lg:grid-cols-5">
            {phases.map((item, index) => {
              const isCompleted = item.status === 'Completed';
              const isActive = item.status === 'Active Development';
              const isUpcoming = item.status === 'Upcoming';
              const isLast = index === phases.length - 1;

              return (
                <li
                  key={item.phase}
                  className={`relative flex flex-col pl-7 lg:pl-0 lg:pr-5 lg:last:pr-0 ${
                    isLast ? 'pb-0' : 'pb-6 lg:pb-0'
                  } ${
                    isCompleted
                      ? 'border-l border-[#10B981]/60 lg:border-l-0'
                      : isActive
                        ? 'border-l border-[#7FAEE3]/60 lg:border-l-0'
                        : 'border-l border-white/[0.14] lg:border-l-0'
                  }`}
                >
                  {/* Timeline node */}
                  <div className="absolute -left-[10.5px] top-0 flex h-[21px] w-[21px] items-center justify-center bg-[#07090D] lg:static lg:mb-6 lg:justify-start">
                    {isCompleted ? (
                      <span
                        aria-hidden="true"
                        className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#10B981] bg-[#07090D]"
                      >
                        <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                      </span>
                    ) : isActive ? (
                      <span
                        aria-hidden="true"
                        className="flex h-5 w-5 items-center justify-center rounded-full border border-[#7FAEE3] bg-[#07090D]"
                      >
                        <span className="status-dot-pulse h-2 w-2 rounded-full bg-[#7FAEE3] text-[#7FAEE3]" />
                      </span>
                    ) : isUpcoming ? (
                      <span
                        aria-hidden="true"
                        className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white/[0.28] bg-[#07090D]"
                      >
                        <span className="h-1 w-1 rounded-full bg-[#9CA7B8]" />
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 rounded-full border border-white/[0.22] bg-[#07090D]"
                      />
                    )}
                  </div>

                  <ClipReveal delay={index * 0.05} className="flex flex-1">
                    <div
                      className={`flex w-full flex-col rounded-[2px] border p-5 transition-colors ${
                        isActive
                          ? 'border-[#5B8EC9] bg-[#111722]'
                          : 'border-white/[0.09] bg-[#0C1017] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.1em] tabular-nums">
                        <span className={isActive ? 'text-[#7FAEE3]' : 'text-[#9CA7B8]'}>
                          {item.phase}
                        </span>
                        <span className="text-[#7C889C]">{item.timeframe}</span>
                      </div>

                      <p
                        className={`mt-2 font-mono text-[11px] uppercase tracking-[0.07em] ${getPhaseStatusTextColor(item.status)}`}
                      >
                        {item.status}
                      </p>

                      <h3 className="mt-4 text-[16px] font-medium leading-[1.28] tracking-[-0.018em] text-[#F2F5F9]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-[13.5px] leading-[1.58] text-[#9CA7B8]">
                        {item.detail}
                      </p>
                    </div>
                  </ClipReveal>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

export default Roadmap;

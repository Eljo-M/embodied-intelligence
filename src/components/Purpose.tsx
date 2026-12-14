import { PROJECT_DATA } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

export function Purpose(): JSX.Element {
  const { eyebrow, headline, summary, objectives } = PROJECT_DATA.purpose;

  return (
    <section
      id="purpose"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
            {eyebrow}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end lg:gap-8">
            <h2 className="text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9] lg:col-span-6">
              {headline}
            </h2>
            <p className="max-w-[560px] text-[15px] leading-[1.65] text-[#9CA7B8] sm:text-[16px] lg:col-span-6 lg:justify-self-end">
              {summary}
            </p>
          </div>
        </ClipReveal>

        <div className="mt-12 grid grid-cols-1 border-t border-white/[0.09] md:mt-16 md:grid-cols-3">
          {objectives.map((objective, idx) => (
            <div
              key={objective.index}
              className="border-b border-white/[0.09] py-7 last:border-b-0 md:border-b-0 md:border-r md:border-white/[0.09] md:px-8 md:py-9 md:first:pl-0 md:last:border-r-0 md:last:pr-0"
            >
              <ClipReveal delay={idx * 0.06}>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
                  {objective.index}
                </span>
                <h3 className="mt-4 text-[18px] font-medium leading-[1.25] tracking-[-0.02em] text-[#F2F5F9]">
                  {objective.title}
                </h3>
                <p className="mt-2.5 text-[14px] leading-[1.65] text-[#9CA7B8] sm:text-[15px]">
                  {objective.description}
                </p>
              </ClipReveal>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Purpose;

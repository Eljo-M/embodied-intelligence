import { PROJECT_DATA } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

export function Applications(): JSX.Element {
  const { disclaimer } = PROJECT_DATA.applicationsSection;
  const items = PROJECT_DATA.applications;

  return (
    <section
      id="applications"
      aria-labelledby="applications-heading"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
            06 / POTENTIAL APPLICATIONS
          </p>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end lg:gap-8">
            <h2
              id="applications-heading"
              className="text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9] lg:col-span-6"
            >
              Potential future applications.
            </h2>
            <p className="max-w-[540px] border-l border-[#5B8EC9]/60 pl-4 text-[14px] leading-[1.6] text-[#9CA7B8] sm:text-[15px] lg:col-span-6 lg:justify-self-end">
              {disclaimer}
            </p>
          </div>
        </ClipReveal>

        <ClipReveal delay={0.07} className="mt-10 md:mt-14">
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[2px] border border-white/[0.09] bg-white/[0.09] md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.index}
                className="flex min-h-[188px] flex-col justify-between bg-[#0C1017] p-6 transition-colors hover:bg-[#111722] sm:p-8 lg:p-9"
              >
                <div className="flex items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.12em] tabular-nums">
                  <span className="text-[#7FAEE3]">{item.index}</span>
                  <span className="text-[#7C889C]">PROSPECTIVE DOMAIN</span>
                </div>

                <div className="mt-7">
                  <h3 className="text-[19px] font-medium leading-[1.25] tracking-[-0.022em] text-[#F2F5F9] sm:text-[21px]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 max-w-[48ch] text-[14.5px] leading-[1.62] text-[#9CA7B8]">
                    {item.detail}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </ClipReveal>
      </div>
    </section>
  );
}

export default Applications;

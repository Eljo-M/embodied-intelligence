import { PROJECT_DATA } from '../data/projectData';

export function Footer(): JSX.Element {
  const { name, status, institution } = PROJECT_DATA.brand;

  return (
    <footer className="border-t border-white/[0.09] bg-[#07090D] py-12">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-8 px-5 sm:px-8 md:flex-row md:items-end md:justify-between">
        <div>
          <a
            href="#hero"
            aria-label="Embodied Intelligence home"
            className="text-[20px] font-medium tracking-[-0.025em] text-[#F2F5F9] transition-colors hover:text-[#7FAEE3]"
          >
            {name}
          </a>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7C889C] tabular-nums">
            {status}
          </p>
        </div>

        <div className="text-[13px] leading-[1.65] text-[#9CA7B8]">
          <p className="font-medium text-[#F2F5F9]">{institution.university}</p>
          <p>{institution.school}</p>
          <p>
            {institution.department} — {institution.program}
          </p>
          <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.09em] text-[#7C889C]">
            {institution.location}
          </p>
        </div>

        <a
          href="#hero"
          className="inline-flex items-center gap-1.5 self-start rounded-[2px] border border-white/[0.14] bg-[#0C1017] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.11em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:text-[#7FAEE3] md:self-auto"
        >
          ↑ Top
        </a>
      </div>
    </footer>
  );
}

export default Footer;

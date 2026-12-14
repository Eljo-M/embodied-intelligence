import { PROJECT_DATA, TEAM_MEMBERS } from '../data/projectData';
import { ClipReveal } from './ClipReveal';

export interface TeamProps {
  onNotify?: (msg: string) => void;
}

export function Team(_props: TeamProps): JSX.Element {
  return (
    <section
      id="team"
      aria-labelledby="team-heading"
      className="scroll-mt-16 border-t border-white/[0.09] bg-[#07090D] py-20 md:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ClipReveal>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7FAEE3] tabular-nums">
            {PROJECT_DATA.team.eyebrow}
          </p>
          <h2
            id="team-heading"
            className="mt-4 text-[clamp(1.9rem,3.4vw,3rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[#F2F5F9]"
          >
            {PROJECT_DATA.team.headline}
          </h2>
        </ClipReveal>

        <ClipReveal delay={0.06}>
          <ul className="mt-12 grid grid-cols-1 gap-px border border-[rgba(210,224,245,0.11)] bg-[rgba(210,224,245,0.11)] sm:grid-cols-2 lg:grid-cols-3 md:mt-14">
            {TEAM_MEMBERS.map((member) => (
              <li
                key={member.id}
                className="flex min-h-[112px] items-center bg-[#07090D] px-6 py-8 transition-colors duration-300 hover:bg-[#0C1017] sm:min-h-[124px] sm:px-8 sm:py-9"
              >
                <span className="block text-[clamp(1.35rem,2.1vw,1.85rem)] font-medium leading-[1.15] tracking-[-0.028em] text-[#F2F5F9]">
                  {member.name}
                </span>
              </li>
            ))}
          </ul>
        </ClipReveal>
      </div>
    </section>
  );
}

export default Team;

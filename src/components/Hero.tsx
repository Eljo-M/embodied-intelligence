import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { PROJECT_DATA } from '../data/projectData';

interface HeroChapter {
  readonly index: string;
  readonly title: string;
  readonly tag: string;
  readonly metric: string;
  readonly detail: string;
  readonly scrollTarget: number;
}

const HERO_CHAPTERS: readonly HeroChapter[] = [
  {
    index: '01',
    title: 'Hand Dexterity',
    tag: '15 DOF · TSA TENDONS',
    metric: '0.405 MPa',
    detail:
      'Five articulated fingers with twisted-string actuation and 1:1 knuckle bevel pivots.',
    scrollTarget: 0.06,
  },
  {
    index: '02',
    title: 'Proximal Roll',
    tag: '±180° · ELBOW-MOUNTED',
    metric: '288 N LINEAR',
    detail:
      'Stationary forearm roll actuator relocated near the elbow above a 12 V linear flexion drive.',
    scrollTarget: 0.5,
  },
  {
    index: '03',
    title: 'Differential FEA',
    tag: '3 DOF · BEVEL TRIAD',
    metric: 'FOS 2.986',
    detail:
      'Dual NEMA 23 shoulder differential verified at 20.09 MPa peak stress and 0.481 mm URES.',
    scrollTarget: 0.94,
  },
] as const;

const MAX_TILT_DEG = 2.8;
const MAX_SHIFT_X_PX = 9;
const MAX_SHIFT_Y_PX = 6;

const POINTER_SPRING = {
  stiffness: 110,
  damping: 24,
  mass: 0.6,
};

const SCROLL_SPRING = {
  stiffness: 160,
  damping: 30,
  mass: 0.3,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function Hero(): JSX.Element {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();

  const [activeChapter, setActiveChapter] = useState<number>(0);
  const [progressPct, setProgressPct] = useState<number>(0);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawShiftX = useMotionValue(0);
  const rawShiftY = useMotionValue(0);

  const pointerRotateX = useSpring(rawRotateX, POINTER_SPRING);
  const pointerRotateY = useSpring(rawRotateY, POINTER_SPRING);
  const pointerShiftX = useSpring(rawShiftX, POINTER_SPRING);
  const pointerShiftY = useSpring(rawShiftY, POINTER_SPRING);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, SCROLL_SPRING);

  const armScale = useTransform(smoothProgress, [0, 0.5, 1], [1.0, 1.09, 1.17]);
  const armScrollX = useTransform(smoothProgress, [0, 0.5, 1], [0, -18, -32]);
  const armScrollY = useTransform(smoothProgress, [0, 0.5, 1], [0, -18, 22]);
  const armScrollRotateZ = useTransform(smoothProgress, [0, 0.5, 1], [0, -1.6, 1.35]);
  const armScrollRotateY = useTransform(smoothProgress, [0, 0.5, 1], [0, -3.4, 3.1]);
  const glowScale = useTransform(smoothProgress, [0, 0.5, 1], [1.0, 1.12, 1.06]);
  const progressBarScaleX = useTransform(smoothProgress, [0, 1], [0.06, 1]);

  useMotionValueEvent(smoothProgress, 'change', (latest: number) => {
    const clamped = clamp(latest, 0, 1);
    const nextPct = Math.round(clamped * 100);
    setProgressPct((prev) => (prev === nextPct ? prev : nextPct));
    const nextChapter = clamped < 0.34 ? 0 : clamped < 0.68 ? 1 : 2;
    setActiveChapter((prev) => (prev === nextChapter ? prev : nextChapter));
  });

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      if (prefersReduced || event.pointerType === 'touch') return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const normX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      const normY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);

      rawRotateY.set(clamp(normX * MAX_TILT_DEG, -MAX_TILT_DEG, MAX_TILT_DEG));
      rawRotateX.set(clamp(-normY * MAX_TILT_DEG, -MAX_TILT_DEG, MAX_TILT_DEG));
      rawShiftX.set(normX * MAX_SHIFT_X_PX);
      rawShiftY.set(normY * MAX_SHIFT_Y_PX);
    },
    [prefersReduced, rawRotateX, rawRotateY, rawShiftX, rawShiftY]
  );

  const handlePointerLeave = useCallback((): void => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawShiftX.set(0);
    rawShiftY.set(0);
  }, [rawRotateX, rawRotateY, rawShiftX, rawShiftY]);

  const scrollToChapter = useCallback(
    (index: number, targetFraction: number): void => {
      setActiveChapter(index);
      const el = sectionRef.current;
      if (!el) return;
      const maxScroll = Math.max(el.offsetHeight - window.innerHeight, 0);
      if (maxScroll <= 0) return;
      const sectionTop = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: sectionTop + maxScroll * targetFraction,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
    },
    [prefersReduced]
  );

  const currentChapter = HERO_CHAPTERS[activeChapter] ?? HERO_CHAPTERS[0];
  const formattedProgress = `${String(progressPct).padStart(2, '0')}%`;

  return (
    <section
      id="hero"
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={
        prefersReduced
          ? 'relative min-h-[100svh] bg-[#07090D]'
          : 'relative min-h-[260vh] bg-[#07090D]'
      }
      style={{ opacity: 1 }}
    >
      {/* Sticky full-viewport stage for pinned scroll-choreographed presentation */}
      <div className="sticky top-0 flex h-screen min-h-[600px] flex-col justify-between overflow-hidden bg-[#07090D] pt-[60px]">
        {/* Obsidian-to-steel-slate studio radial background */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            scale: prefersReduced ? 1 : glowScale,
            background:
              'radial-gradient(ellipse 68% 60% at 64% 46%, rgba(36, 56, 86, 0.30) 0%, rgba(12, 16, 23, 0.66) 55%, #07090D 100%)',
          }}
        />

        {/* Subtle architectural engineering coordinate grid */}
        <div
          aria-hidden="true"
          className="cad-grid-bg pointer-events-none absolute inset-0"
          style={{
            maskImage:
              'linear-gradient(180deg, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.7) 72%, rgba(0, 0, 0, 0.15) 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.7) 72%, rgba(0, 0, 0, 0.15) 100%)',
          }}
        />

        {/* Top micro-telemetry rail with live scroll scrub readout */}
        <div className="relative z-10 mx-auto hidden w-full max-w-[1320px] items-center justify-between px-8 pt-5 lg:flex">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7C889C] tabular-nums">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 border-l border-t border-white/[0.24]"
            />
            <span>22-DOF HUMANOID ARM · CCNY SENIOR DESIGN</span>
          </div>

          <div className="flex items-center gap-3.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#9CA7B8] tabular-nums">
            <span className="text-[#7FAEE3]">
              {currentChapter.index} · {currentChapter.title}
            </span>
            <span
              aria-hidden="true"
              className="relative h-px w-20 overflow-hidden bg-white/[0.16]"
            >
              <motion.span
                className="absolute inset-0 origin-left bg-[#7FAEE3]"
                style={{ scaleX: prefersReduced ? 1 : progressBarScaleX }}
              />
            </span>
            <span>SCRUB {formattedProgress}</span>
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 border-r border-t border-white/[0.24]"
            />
          </div>
        </div>

        {/* Hero stage housing scroll-zoomed radial-feathered arm render, headline, and chapter callouts */}
        <div className="relative flex min-h-0 flex-1 flex-col justify-end">
          <div
            className="pointer-events-none absolute inset-0 flex items-start justify-center pt-3 md:items-center md:justify-end md:pt-0"
            style={{ perspective: '1200px' }}
          >
            <motion.div
              className="w-[104%] max-w-[490px] sm:w-[88%] sm:max-w-[640px] md:w-[80%] md:max-w-[1020px] md:translate-x-[2%] md:-translate-y-[4%] lg:w-[74%] lg:max-w-[1120px] lg:-translate-x-[2%] lg:-translate-y-[3%]"
              style={
                prefersReduced
                  ? { opacity: 1 }
                  : {
                      scale: armScale,
                      x: armScrollX,
                      y: armScrollY,
                      rotateZ: armScrollRotateZ,
                      rotateY: armScrollRotateY,
                      opacity: 1,
                      transformStyle: 'preserve-3d',
                      willChange: 'transform',
                    }
              }
            >
              <motion.div
                style={
                  prefersReduced
                    ? undefined
                    : {
                        rotateX: pointerRotateX,
                        rotateY: pointerRotateY,
                        x: pointerShiftX,
                        y: pointerShiftY,
                        transformStyle: 'preserve-3d',
                        willChange: 'transform',
                      }
                }
              >
                <img
                  src={PROJECT_DATA.hero.image}
                  alt={PROJECT_DATA.hero.imageAlt}
                  loading="eager"
                  decoding="async"
                  className="block h-auto w-full select-none object-contain mix-blend-lighten contrast-[1.06] brightness-[1.04]"
                  style={{
                    maskImage:
                      'radial-gradient(ellipse 84% 82% at 54% 48%, #000 58%, rgba(0, 0, 0, 0.76) 78%, transparent 100%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 84% 82% at 54% 48%, #000 58%, rgba(0, 0, 0, 0.76) 78%, transparent 100%)',
                  }}
                />
              </motion.div>
            </motion.div>
          </div>

          {/* Localized obsidian readability scrims */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 md:hidden"
            style={{
              background:
                'linear-gradient(180deg, rgba(7, 9, 13, 0) 0%, rgba(7, 9, 13, 0.22) 30%, rgba(7, 9, 13, 0.86) 56%, rgba(7, 9, 13, 0.97) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden md:block"
            style={{
              background:
                'linear-gradient(90deg, rgba(7, 9, 13, 0.88) 0%, rgba(7, 9, 13, 0.56) 34%, rgba(7, 9, 13, 0.08) 58%, rgba(7, 9, 13, 0.52) 100%)',
            }}
          />

          {/* Foreground headline (left) + live scroll-linked scrub chapter callouts (right) */}
          <div className="relative z-10 mx-auto grid w-full max-w-[1320px] grid-cols-1 items-end gap-5 px-5 pb-5 sm:px-8 sm:pb-7 lg:grid-cols-[minmax(0,560px)_minmax(290px,340px)] lg:justify-between lg:gap-10 lg:pb-10">
            <div style={{ opacity: 1 }}>
              <div className="mb-3.5 inline-flex items-center gap-2.5 rounded-[2px] border border-white/[0.11] bg-[#0C1017]/95 px-3 py-1.5 sm:mb-4">
                <span
                  aria-hidden="true"
                  className="status-dot-pulse h-[6px] w-[6px] shrink-0 rounded-full bg-[#10B981] text-[#10B981]"
                />
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#F2F5F9]/90 tabular-nums">
                  {PROJECT_DATA.brand.status}
                </span>
              </div>

              <h1 className="text-[clamp(2.45rem,5.4vw,5.1rem)] font-medium leading-[1.0] tracking-[-0.036em] text-[#F2F5F9]">
                {PROJECT_DATA.hero.headline}
              </h1>

              <p className="mt-3.5 max-w-[500px] text-[14.5px] leading-[1.58] text-[#9CA7B8] sm:mt-4 sm:text-[16px]">
                {PROJECT_DATA.hero.tagline}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mt-7">
                <a
                  href="#technology"
                  className="group inline-flex items-center gap-2.5 rounded-[2px] border border-white/[0.18] bg-[#0C1017] px-4 py-2.5 font-mono text-[12px] tracking-[0.03em] text-[#F2F5F9] transition-colors hover:border-[#7FAEE3] hover:bg-[#111722]"
                >
                  <span>Inspect 3D Architecture</span>
                  <span
                    aria-hidden="true"
                    className="text-[#7FAEE3] transition-transform duration-200 group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </a>

                <a
                  href="#validation"
                  className="inline-flex items-center border-b border-white/[0.22] pb-1 font-mono text-[12px] tracking-[0.03em] text-[#9CA7B8] transition-colors hover:border-[#7FAEE3] hover:text-[#F2F5F9]"
                >
                  FEA Validation
                </a>
              </div>
            </div>

            {/* Desktop vertical scrub chapter rail */}
            <aside
              aria-label="Scroll architecture chapters"
              className="hidden rounded-[2px] border border-white/[0.11] bg-[#07090D]/92 lg:block"
            >
              <div className="flex items-center justify-between border-b border-white/[0.09] px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.13em] tabular-nums">
                <span className="text-[#7C889C]">
                  CHAPTER {currentChapter.index} / 0{HERO_CHAPTERS.length}
                </span>
                <span className="text-[#7FAEE3]">{formattedProgress}</span>
              </div>

              <div className="divide-y divide-white/[0.08]">
                {HERO_CHAPTERS.map((chapter, idx) => {
                  const isActive = idx === activeChapter;
                  return (
                    <button
                      key={chapter.index}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => scrollToChapter(idx, chapter.scrollTarget)}
                      className={`relative block w-full px-4 py-3 text-left transition-colors ${
                        isActive
                          ? 'bg-[#0E141F] text-[#F5F7FA]'
                          : 'bg-transparent text-[#8B97A8] hover:bg-[#0C1017] hover:text-[#DCE3EC]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-y-0 left-0 w-[2px] transition-colors ${
                          isActive ? 'bg-[#7FAEE3]' : 'bg-transparent'
                        }`}
                      />
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="flex items-baseline gap-2.5">
                          <span className="font-mono text-[10.5px] tracking-[0.12em] text-[#7FAEE3] tabular-nums">
                            {chapter.index}
                          </span>
                          <span className="text-[13.5px] font-medium tracking-[-0.015em]">
                            {chapter.title}
                          </span>
                        </span>
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#7C889C] tabular-nums">
                          {chapter.metric}
                        </span>
                      </div>

                      {isActive && (
                        <div className="mt-2 pl-6">
                          <p className="font-mono text-[10px] uppercase tracking-[0.11em] text-[#7FAEE3]/90">
                            {chapter.tag}
                          </p>
                          <p className="mt-1 text-[12px] leading-[1.48] text-[#9CA7B8]">
                            {chapter.detail}
                          </p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Compact mobile/tablet horizontal scrub chapter strip */}
            <div className="rounded-[2px] border border-white/[0.11] bg-[#07090D]/95 p-3 lg:hidden">
              <div className="flex items-center justify-between gap-2 pb-2 font-mono text-[10px] uppercase tracking-[0.12em] tabular-nums">
                <span className="truncate text-[#7FAEE3]">
                  {currentChapter.index} · {currentChapter.tag}
                </span>
                <span className="shrink-0 text-[#9CA7B8]">{formattedProgress}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {HERO_CHAPTERS.map((chapter, idx) => {
                  const isActive = idx === activeChapter;
                  return (
                    <button
                      key={chapter.index}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => scrollToChapter(idx, chapter.scrollTarget)}
                      className={`truncate rounded-[2px] border px-2 py-1.5 font-mono text-[10px] tracking-[0.02em] transition-colors ${
                        isActive
                          ? 'border-[#7FAEE3] bg-[#111722] text-[#F5F7FA]'
                          : 'border-white/[0.1] bg-[#0C1017] text-[#8B97A8]'
                      }`}
                    >
                      {chapter.title}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 4-stat architectural hairline bar */}
        <div className="relative z-10 w-full border-t border-white/[0.09] bg-[#07090D]/95">
          <div
            aria-hidden="true"
            className="h-px w-full overflow-hidden bg-white/[0.05]"
          >
            <motion.div
              className="h-full w-full origin-left bg-[#5B8EC9]"
              style={{ scaleX: prefersReduced ? 1 : progressBarScaleX }}
            />
          </div>
          <dl className="mx-auto grid max-w-[1320px] grid-cols-2 px-5 sm:px-8 md:grid-cols-4">
            {PROJECT_DATA.hero.stats.map((stat, idx) => (
              <div
                key={stat.label}
                className={`flex flex-col py-3 sm:py-4 lg:py-5 ${
                  idx < 2 ? 'border-b border-white/[0.09] md:border-b-0' : ''
                } ${
                  idx % 2 === 0
                    ? 'border-r border-white/[0.09] pr-4'
                    : 'pl-5 md:border-r md:border-white/[0.09]'
                } md:px-7 md:first:pl-0 md:last:border-r-0 md:last:pr-0`}
              >
                <dt className="order-2 mt-1 font-mono text-[10.5px] uppercase leading-[1.35] tracking-[0.07em] text-[#9CA7B8] sm:text-[11px]">
                  {stat.label}
                </dt>
                <dd className="order-1 font-mono text-[22px] font-medium leading-none tracking-[-0.03em] text-[#F2F5F9] tabular-nums sm:text-[28px]">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

export default Hero;

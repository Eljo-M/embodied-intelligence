import { useEffect, useRef, useState } from 'react';
import { PROJECT_DATA } from '../data/projectData';

const TRACKED_SECTION_IDS = ['purpose', 'technology', 'roadmap', 'team'] as const;

export function Navbar(): JSX.Element {
  const [activeId, setActiveId] = useState<string>('');
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  const navItems = PROJECT_DATA.nav;

  useEffect(() => {
    const ids = navItems
      .map((item) => item.href.replace(/^#/, ''))
      .filter((id) => id.length > 0);
    const observedIds = ids.length > 0 ? ids : [...TRACKED_SECTION_IDS];

    const elements = observedIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const heroEl = document.getElementById('hero');

    const resolveActiveSection = (): void => {
      if (window.scrollY < 160) {
        setActiveId('');
        return;
      }

      const focalY = window.innerHeight * 0.34;
      let current = '';

      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= focalY) {
          current = el.id;
        }
      }

      setActiveId(current);
    };

    const observer = new IntersectionObserver(
      () => {
        resolveActiveSection();
      },
      {
        rootMargin: '-24% 0px -56% 0px',
        threshold: [0, 0.1, 0.25, 0.5, 0.75],
      }
    );

    if (heroEl) observer.observe(heroEl);
    for (const el of elements) {
      observer.observe(el);
    }

    // Observe intermediate bands too so tall transitions stay synchronized
    const intermediateIds = ['intelligence', 'validation', 'applications'];
    for (const id of intermediateIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    resolveActiveSection();

    return () => {
      observer.disconnect();
    };
  }, [navItems]);

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        toggleRef.current?.focus();
      }
    };

    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const handleMediaChange = (event: MediaQueryListEvent): void => {
      if (event.matches) {
        setMobileOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    mediaQuery.addEventListener('change', handleMediaChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      mediaQuery.removeEventListener('change', handleMediaChange);
    };
  }, [mobileOpen]);

  const handleNavClick = (href: string): void => {
    const id = href.replace(/^#/, '');
    if (id && id !== 'hero') {
      setActiveId(id);
    } else {
      setActiveId('');
    }
    setMobileOpen(false);
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-[2px] focus:border focus:border-[#7FAEE3] focus:bg-[#111722] focus:px-3.5 focus:py-2 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.1em] focus:text-[#F2F5F9]"
      >
        Skip to content
      </a>

      <header className="fixed inset-x-0 top-0 z-40 h-[60px] border-b border-white/[0.09] bg-[#07090D]/95">
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between px-5 sm:px-8">
          <a
            href="#hero"
            aria-label="Embodied Intelligence home"
            onClick={() => handleNavClick('#hero')}
            className="text-[15px] font-medium tracking-[-0.025em] text-[#F2F5F9] transition-colors hover:text-[#7FAEE3]"
          >
            {PROJECT_DATA.brand.name}
          </a>

          <nav aria-label="Primary navigation" className="hidden h-full items-center gap-8 md:flex">
            {navItems.map((item) => {
              const targetId = item.href.replace(/^#/, '');
              const isActive = activeId === targetId;

              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => handleNavClick(item.href)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`relative flex h-full items-center text-[13px] tracking-[-0.01em] transition-colors ${
                    isActive
                      ? 'text-[#F2F5F9]'
                      : 'text-[#9CA7B8] hover:text-[#F2F5F9]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-[-1px] h-[1px] origin-left bg-[#7FAEE3] transition-transform duration-300 ease-out ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          <button
            ref={toggleRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-white/[0.12] bg-[#0C1017] text-[#F2F5F9] transition-colors hover:border-white/[0.24] hover:bg-[#111722] md:hidden"
          >
            {mobileOpen ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="square"
                />
              </svg>
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2.5 5.5H13.5M2.5 10.5H13.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="square"
                />
              </svg>
            )}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div
          id="mobile-nav-panel"
          className="fixed inset-x-0 top-[60px] z-30 border-b border-white/[0.12] bg-[#07090D] md:hidden"
        >
          <nav aria-label="Mobile navigation" className="divide-y divide-white/[0.08]">
            {navItems.map((item, idx) => {
              const targetId = item.href.replace(/^#/, '');
              const isActive = activeId === targetId;

              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => handleNavClick(item.href)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`flex items-center justify-between px-5 py-4 transition-colors ${
                    isActive
                      ? 'bg-[#0C1017] text-[#F2F5F9]'
                      : 'text-[#9CA7B8] hover:bg-[#0C1017] hover:text-[#F2F5F9]'
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <span className="font-mono text-[11px] tracking-[0.12em] text-[#7C889C] tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[15px] font-medium tracking-[-0.015em]">
                      {item.label}
                    </span>
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-[1px] w-5 bg-[#7FAEE3]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 border-t border-white/[0.09] bg-[#0C1017] px-5 py-3">
            <span
              aria-hidden="true"
              className="h-[6px] w-[6px] rounded-full bg-[#10B981]"
            />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#9CA7B8]">
              {PROJECT_DATA.brand.status}
            </span>
          </div>
        </div>
      )}
    </>
  );
}

export default Navbar;

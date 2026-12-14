import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type { CadAsset } from './data/projectData';
import { Applications } from './components/Applications';
import { CadPlateLightbox } from './components/CadPlateLightbox';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Intelligence } from './components/Intelligence';
import { Navbar } from './components/Navbar';
import { Purpose } from './components/Purpose';
import { Roadmap } from './components/Roadmap';
import { Team } from './components/Team';
import { Technology } from './components/Technology';
import { Validation } from './components/Validation';

const TOAST_DURATION_MS = 3200;
const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface LightboxState {
  assets: CadAsset[];
  index: number;
}

export function App(): JSX.Element {
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const clearToastTimer = useCallback((): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const handleDismissToast = useCallback((): void => {
    clearToastTimer();
    setToastMessage(null);
  }, [clearToastTimer]);

  const handleNotify = useCallback(
    (msg: string): void => {
      clearToastTimer();
      setToastMessage(msg);
      toastTimerRef.current = window.setTimeout(() => {
        setToastMessage(null);
        toastTimerRef.current = null;
      }, TOAST_DURATION_MS);
    },
    [clearToastTimer]
  );

  useEffect(() => {
    return () => {
      clearToastTimer();
    };
  }, [clearToastTimer]);

  const handleInspect = useCallback((assets: CadAsset[], index: number): void => {
    if (assets.length === 0) return;
    setLightbox({ assets, index });
  }, []);

  const handleCloseLightbox = useCallback((): void => {
    setLightbox(null);
  }, []);

  const handleNavigateLightbox = useCallback((nextIndex: number): void => {
    setLightbox((prev) => (prev ? { ...prev, index: nextIndex } : null));
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#07090D] text-[#F2F5F9]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[2px] focus:border focus:border-[#7FAEE3] focus:bg-[#07090D] focus:px-3.5 focus:py-2 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.1em] focus:text-[#F2F5F9]"
        >
          Skip to main content
        </a>

        <Navbar />

        <main id="main-content">
          <Hero />
          <Purpose />
          <Technology onInspect={handleInspect} />
          <Intelligence />
          <Validation onInspect={handleInspect} />
          <Roadmap />
          <Applications />
          <Team onNotify={handleNotify} />
        </main>

        <Footer />

        <CadPlateLightbox
          assets={lightbox?.assets ?? []}
          activeIndex={lightbox?.index ?? 0}
          isOpen={lightbox !== null}
          onClose={handleCloseLightbox}
          onNavigate={handleNavigateLightbox}
        />

        <div
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed bottom-5 right-5 z-50 max-w-sm"
        >
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                key={toastMessage}
                role="status"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
                className="pointer-events-auto flex items-start gap-3 rounded-[2px] border border-[#5B8EC9] bg-[#111722] px-4 py-3 text-[#F2F5F9]"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[#7FAEE3]"
                />
                <span className="font-mono text-[11px] leading-[1.5]">
                  {toastMessage}
                </span>
                <button
                  type="button"
                  onClick={handleDismissToast}
                  aria-label="Dismiss status notice"
                  className="ml-1 shrink-0 font-mono text-[12px] leading-none text-[#7C889C] transition-colors hover:text-[#F2F5F9]"
                >
                  ×
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;

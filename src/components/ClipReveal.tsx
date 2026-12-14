import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface ClipRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Progressive-enhancement architectural clip-path reveal.
 * Opacity remains 1 at all times so content can never stall invisible.
 */
export function ClipReveal({
  children,
  className,
  delay = 0,
}: ClipRevealProps): JSX.Element {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      style={{ opacity: 1 }}
      initial={prefersReduced ? false : { clipPath: 'inset(3% 2% 3% 2%)' }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      viewport={{ once: true, amount: 0.08 }}
      transition={
        prefersReduced
          ? { duration: 0 }
          : {
              duration: 0.55,
              delay,
              ease: EDITORIAL_EASE,
            }
      }
    >
      {children}
    </motion.div>
  );
}

export default ClipReveal;

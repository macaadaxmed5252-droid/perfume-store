import { motion } from 'motion/react';
import { Link } from 'react-router';
import { BRAND } from '../lib/brand.ts';

/** The letter U is an open flacon; one drop of perfume falls into it. */
export function LogoMark({ light, className = 'size-9' }: { light?: boolean | undefined; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <path d="M10 17v9a14 14 0 0 0 28 0v-9" fill="none" stroke={light ? '#fbf7f4' : '#4a1d5c'} strokeWidth="6" strokeLinecap="round" />
      <motion.path d="M24 4c4.200 6 7 9.800 7 14a7 7 0 0 1-14 0c0-4.200 2.800-8 7-14z" fill="#c9a46a" initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 11, delay: 0.15 }} />
    </svg>
  );
}
export const Logo = ({ light }: { light?: boolean }) => (
  <Link to="/" aria-label={`${BRAND.name}, home`} className={`flex items-center gap-2 ${light ? 'text-ivory' : 'text-plum-700'}`}><LogoMark light={light} /><span className="display text-2xl leading-none">{BRAND.name}</span></Link>
);

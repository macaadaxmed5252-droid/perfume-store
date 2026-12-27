import { useId } from 'react';
import type { Product } from '@shared/types.ts';
import { BRAND } from '../lib/brand.ts';

const BODY: Record<Product['art']['shape'], { d: string; level: number; cap: [x: number, w: number, h: number] }> = {
  tall: { d: 'M62 92h76a10 10 0 0 1 10 10v148a14 14 0 0 1-14 14H66a14 14 0 0 1-14-14V102a10 10 0 0 1 10-10z', level: 122, cap: [78, 44, 46] },
  square: { d: 'M44 116h112a10 10 0 0 1 10 10v124a14 14 0 0 1-14 14H48a14 14 0 0 1-14-14V126a10 10 0 0 1 10-10z', level: 142, cap: [72, 56, 48] },
  round: { d: 'M100 104c46 0 76 34 76 78s-26 82-44 82H68c-18 0-44-38-44-82s30-78 76-78z', level: 150, cap: [80, 40, 44] },
  flask: { d: 'M84 92h32v26c0 12 48 40 48 100 0 32-18 46-34 46H70c-16 0-34-14-34-46 0-60 48-88 48-100z', level: 168, cap: [82, 36, 40] },
  arch: { d: 'M100 98c40 0 58 30 58 66v86a14 14 0 0 1-14 14H56a14 14 0 0 1-14-14v-86c0-36 18-66 58-66z', level: 146, cap: [76, 48, 42] },
};
/** The house illustration for a perfume without photos. Shape and liquid come from the product. */
export function Bottle({ art, name, className = '' }: { art: Product['art']; name: string; className?: string }) {
  const id = useId(), { d, level, cap: [x, w, h] } = BODY[art.shape];
  const top = art.shape === 'square' ? 116 : art.shape === 'round' ? 106 : art.shape === 'arch' ? 100 : 92;
  return (
    <svg viewBox="0 0 200 280" role="img" aria-label={`Illustration of the ${name} bottle`} className={className}>
      <defs>
        <clipPath id={`${id}c`}><path d={d} /></clipPath>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={art.tint} stopOpacity=".72" /><stop offset="1" stopColor={art.tint} /></linearGradient>
        <linearGradient id={`${id}g`} x1="0" x2="1"><stop offset="0" stopColor="#8f6b34" /><stop offset=".35" stopColor="#ecd3a2" /><stop offset=".6" stopColor="#c9a46a" /><stop offset="1" stopColor="#7d5a22" /></linearGradient>
      </defs>
      <ellipse cx="100" cy="268" rx="74" ry="7" fill="#1f0a29" opacity=".16" />
      <rect x={x + 7} y={top - 14} width={w - 14} height="18" fill="#b08c52" />
      <rect x={x} y={top - 12 - h} width={w} height={h} rx="5" fill={`url(#${id}g)`} />
      <path d={d} fill="#fff" fillOpacity=".55" />
      <g clipPath={`url(#${id}c)`}>
        <path d={`M0 ${level}q50-7 100 0t100 0v140H0z`} fill={`url(#${id}l)`} />
        <path d={`M0 ${level}q50-7 100 0t100 0v5q-50-7-100 0t-100 0z`} fill="#fff" opacity=".35" />
        <rect x="52" y="90" width="10" height="170" fill="#fff" opacity=".3" /><path d="M150 90h14v180h-22z" fill="#1f0a29" opacity=".08" />
      </g>
      <path d={d} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="3" /><path d={d} fill="none" stroke="#1f0a29" strokeOpacity=".18" strokeWidth="1" />
      <rect x="66" y="188" width="68" height="44" rx="2" fill="#fbf7f4" /><rect x="69" y="191" width="62" height="38" rx="1" fill="none" stroke="#c9a46a" strokeWidth=".8" />
      <text x="100" y="208" textAnchor="middle" fontFamily="Bodoni Moda Variable, Georgia, serif" fontSize={name.length > 13 ? 7 : 9} fill="#2e1139">{name}</text>
      <text x="100" y="221" textAnchor="middle" fontFamily="Hanken Grotesk Variable, sans-serif" fontSize="5" fill="#6c5d72">{BRAND.name}</text>
    </svg>
  );
}
export const tintBackground = (tint: string, strength = 26) => ({ backgroundColor: `color-mix(in oklab, ${tint} ${strength}%, #fbf7f4)` });
export function ProductVisual({ item, className = '', pad = 'p-[12%]', eager = false }: { eager?: boolean; item: { name: string; art: Product['art']; image: string | null }; className?: string; pad?: string }) {
  return <div className={`grid place-items-center overflow-hidden ${className}`} style={tintBackground(item.art.tint)}>{item.image ? <img src={item.image} alt={item.name} loading={eager ? 'eager' : 'lazy'} decoding="async" className="size-full object-cover" /> : <Bottle art={item.art} name={item.name} className={`size-full ${pad}`} />}</div>;
}

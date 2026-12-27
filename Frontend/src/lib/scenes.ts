import type { FAMILIES } from '@shared/schemas.ts';

type Family = (typeof FAMILIES)[number];
/** `bg` is the colour at the edge of each picture, so the page around it continues the same light. */
export interface Scene { img: string; bg: string; dark: boolean }
export const FAMILY: Record<Family, Scene & { line: string }> = {
  Floral: { img: '/scenes/family-floral.webp', bg: '#e4c5d6', dark: false, line: 'Rose, iris and jasmine in full bloom' },
  Woody: { img: '/scenes/family-woody.webp', bg: '#c58e67', dark: false, line: 'Cedar, vetiver, sandalwood' },
  Amber: { img: '/scenes/family-amber.webp', bg: '#eeb86f', dark: false, line: 'Warm resins and beeyo' },
  Fresh: { img: '/scenes/family-fresh.webp', bg: '#d5c6bf', dark: false, line: 'Sea salt and clean air' },
  Citrus: { img: '/scenes/family-citrus.webp', bg: '#eed69a', dark: false, line: 'Neroli, lemon, blood orange' },
  Gourmand: { img: '/scenes/family-gourmand.webp', bg: '#c78e72', dark: false, line: 'Vanilla, cocoa and praline' },
  Oud: { img: '/scenes/family-oud.webp', bg: '#894729', dark: true, line: 'Deep wood, slow smoke' },
  Musk: { img: '/scenes/family-musk.webp', bg: '#d9bad2', dark: false, line: 'Soft skin, white petals' },
};
export const isFamily = (v: string): v is Family => v in FAMILY;

export interface Campaign extends Scene { to: string; nav: string; title: string; text: string }
export const CAMPAIGN = {
  all: { img: '/scenes/all.webp', bg: '#d3b5d3', dark: false, to: '/shop', nav: 'All perfumes', title: 'Every bottle on one shelf', text: 'Start with a scent you already love, then let the notes lead you to the next one.' },
  women: { img: '/scenes/women.webp', bg: '#ecd0d1', dark: false, to: '/shop?gender=women', nav: 'Women', title: 'The icons she never forgets', text: 'Miss Dior, Coco Mademoiselle, No. 5 and Libre. The famous names, together on one shelf.' },
  men: { img: '/scenes/men.webp', bg: '#2b2e37', dark: true, to: '/shop?gender=men', nav: 'Men', title: 'The names men ask for first', text: 'Sauvage, Bleu de Chanel, Eros and Ombré Leather. Fresh, bold and made to be noticed.' },
  oud: { img: '/scenes/oud.webp', bg: '#4b2219', dark: true, to: '/shop?category=oud-collection', nav: 'Oud', title: 'Oud, the way we wear it', text: 'Oud Satin Mood, Oud for Glory and Amber Oud. Made for Fridays, weddings and long evenings with guests.' },
} satisfies Record<string, Campaign>;

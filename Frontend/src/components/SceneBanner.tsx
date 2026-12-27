import { motion } from 'motion/react';
import type { ReactNode } from 'react';

const ease = [0.22, 1, 0.36, 1] as const;
/** Full-width picture with the page title. `tall` is an optional crop for phones. */
export function SceneBanner({ img, tall, bg, dark, title, text, size = 'min-h-[30rem] lg:min-h-[clamp(25rem,29vw,34rem)]', children }: { size?: string; img: string; tall?: string; bg: string; dark: boolean; title: string; text: string; children?: ReactNode }) {
  return (
    <section className="relative -mt-19 overflow-hidden" style={{ backgroundColor: bg }}>
      <picture>{tall && <source media="(max-width: 39.99rem)" srcSet={tall} />}<motion.img key={img} src={img} alt="" fetchPriority="high" initial={{ scale: 1.06, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1, ease }} className="absolute inset-x-0 bottom-0 h-[17rem] w-full object-cover object-[82%_100%] mask-[linear-gradient(transparent,black_22%)] sm:h-full sm:object-[78%_100%] sm:mask-none lg:left-auto lg:w-auto lg:max-w-none lg:mask-[linear-gradient(90deg,transparent,black_24%)]" /></picture>
      <motion.div key={img} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }} className={`wrap relative flex flex-col pt-28 sm:justify-center sm:pt-19 ${size} ${dark ? 'text-ivory' : 'text-plum-950'}`}>
        <h1 className="display max-w-[13ch] text-[2.3rem] leading-[1.04] wrap-break-word sm:max-w-[9.5ch] sm:text-[2.6rem] lg:max-w-[42%] lg:text-[3.2rem]">{title}</h1>
        <p className="mt-3 max-w-sm text-pretty sm:max-w-[17rem] lg:max-w-sm">{text}</p>
        {children}
      </motion.div>
    </section>
  );
}

import { AnimatePresence, motion } from 'motion/react';
import { Check, CircleAlert, Info } from 'lucide-react';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Kind = 'success' | 'error' | 'info';
type Push = (message: string, kind?: Kind) => void;
const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);
const ICON = { success: Check, error: CircleAlert, info: Info };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; message: string; kind: Kind }[]>([]);
  const next = useRef(0);
  const push = useCallback<Push>((message, kind = 'success') => {
    const id = ++next.current;
    setItems((l) => [...l.filter((t) => t.message !== message).slice(-2), { id, message, kind }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <Ctx value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {items.map(({ id, message, kind }) => {
            const Icon = ICON[kind];
            return (
              <motion.div key={id} layout initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className={`flex max-w-md items-center gap-3 rounded-full py-2.5 pr-5 pl-3 text-sm font-medium text-white shadow-lg ${kind === 'error' ? 'bg-danger' : 'bg-plum-900'}`}>
                <Icon className="size-5 shrink-0" aria-hidden /> {message}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </Ctx>
  );
}

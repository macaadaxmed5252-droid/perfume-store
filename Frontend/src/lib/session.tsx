import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Cart, Me, Product } from '@shared/types.ts';
import { cartItemsSchema, MAX_QTY } from '@shared/schemas.ts';
import { api, ApiError, messageOf } from './api.ts';
import { useToast } from '../components/toast.tsx';

interface GuestItem { productId: string; variantId: string; quantity: number }
const KEY = 'guest-bag:v1';
/** Kept on sign-out. Everything else belongs to the person who signed out and is dropped. */
const PUBLIC = new Set(['me', 'products', 'catalog', 'reviews']);
function readGuest(): GuestItem[] {
  try { return cartItemsSchema.parse({ items: JSON.parse(localStorage.getItem(KEY) ?? '[]') }).items; } catch { return []; }
}
const EMPTY: Cart = { items: [], subtotalCents: 0, shippingCents: 0, totalCents: 0, count: 0 };

interface Session {
  user: Me | null; loading: boolean; failed: boolean; retry: () => void; setUser: (u: Me | null) => void; logout: () => Promise<void>; leaving: boolean;
  cart: Cart; cartReady: boolean; cartError: unknown; reloadCart: () => void;
  add: (p: Product, variantId: string, quantity: number) => Promise<boolean>;
  setQuantity: (productId: string, variantId: string, quantity: number) => Promise<void>;
  remove: (productId: string, variantId: string) => Promise<void>;
  saveForLater: (productId: string, variantId: string) => Promise<void>;
  wished: Set<string>; toggleWish: (id: string) => void;
}
const Ctx = createContext<Session | null>(null);
export const useSession = () => { const v = useContext(Ctx); if (!v) throw new Error('SessionProvider is missing'); return v; };

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient(), toast = useToast();
  const [guest, setGuest] = useState(readGuest);
  const [leaving, setLeaving] = useState(false);
  const me = useQuery({ queryKey: ['me'], queryFn: () => api.get<{ user: Me | null }>('/auth/me').then((r) => r.user), staleTime: 60_000 });
  const user = me.data ?? null;
  const shopper = user?.role === 'user' && !user.mustChangePassword;
  const saveGuest = useCallback((items: GuestItem[]) => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage may be blocked: the bag still works in memory */ } setGuest(items); }, []);
  useEffect(() => { const sync = (e: StorageEvent) => { if (e.key === KEY) setGuest(readGuest()); }; addEventListener('storage', sync); return () => removeEventListener('storage', sync); }, []);

  // After sign-in the guest bag joins the account bag, then the browser copy is cleared.
  const merge = useMutation({ mutationFn: (items: GuestItem[]) => api.post<Cart>('/cart/merge', { items }), onSuccess: (cart) => { saveGuest([]); qc.setQueryData(['cart', user?.id], cart); }, onError: (e) => toast(messageOf(e), 'error') });
  const mustMerge = shopper && guest.length > 0;
  const { mutate, isIdle } = merge;
  useEffect(() => { if (mustMerge && isIdle) mutate(guest); }, [mustMerge, isIdle, guest, mutate]);

  const cartKey = useMemo(() => (shopper ? ['cart', user.id] : ['cart', 'guest', guest]), [shopper, user, guest]);
  const cartQuery = useQuery({
    queryKey: cartKey, enabled: !me.isPending && !(mustMerge && !merge.isError) && (shopper || (!user && guest.length > 0)),
    queryFn: () => (shopper ? api.get<Cart>('/cart') : api.post<Cart>('/cart/preview', { items: guest })), placeholderData: (old) => old,
  });
  const hasCart = shopper || (!user && guest.length > 0);
  const cart = hasCart ? (cartQuery.data ?? EMPTY) : EMPTY;

  const wish = useQuery({ queryKey: ['wishlist', user?.id], enabled: shopper, queryFn: () => api.get<{ items: Product[] }>('/wishlist').then((r) => r.items) });
  const wished = useMemo(() => new Set(shopper ? (wish.data ?? []).map((p) => p.id) : []), [shopper, wish.data]);

  const run = async (work: () => Promise<Cart>) => {
    try { qc.setQueryData(cartKey, await work()); return true; }
    catch (e) { toast(messageOf(e), 'error'); if (e instanceof ApiError && e.status === 401) void qc.invalidateQueries({ queryKey: ['me'] }); void qc.invalidateQueries({ queryKey: ['cart'] }); return false; }
  };
  const value: Session = {
    user, loading: me.isPending, failed: me.isError, retry: () => void me.refetch(),
    setUser: (u) => { qc.setQueryData(['me'], u); merge.reset(); },
    leaving,
    logout: async () => { setLeaving(true); try { await api.post('/auth/logout'); } catch (e) { toast(messageOf(e), 'error'); return; } finally { setLeaving(false); } qc.setQueryData(['me'], null); merge.reset(); qc.removeQueries({ predicate: (q) => !PUBLIC.has(String(q.queryKey[0])) }); },
    cart, cartReady: !me.isPending && (!hasCart || cartQuery.isSuccess) && !(mustMerge && !merge.isError), cartError: hasCart ? cartQuery.error : null, reloadCart: () => void cartQuery.refetch(),
    add: async (p, variantId, quantity) => {
      if (user && !shopper) { toast('Use a customer account to shop', 'error'); return false; }
      if (shopper) return run(() => api.post<Cart>('/cart/items', { productId: p.id, variantId, quantity }));
      const stock = p.variants.find((v) => v.id === variantId)?.stock ?? 0;
      const same = (i: GuestItem) => i.productId === p.id && i.variantId === variantId;
      const next = (guest.find(same)?.quantity ?? 0) + quantity;
      if (next > Math.min(stock, MAX_QTY)) { toast(next > stock ? `Only ${stock} left in stock` : `You can order at most ${MAX_QTY} of one size`, 'error'); return false; }
      if (!guest.some(same) && guest.length >= 30) { toast('Your bag is full', 'error'); return false; }
      saveGuest(guest.some(same) ? guest.map((i) => (same(i) ? { ...i, quantity: next } : i)) : [...guest, { productId: p.id, variantId, quantity }]);
      return true;
    },
    setQuantity: async (productId, variantId, quantity) => {
      if (shopper) { await run(() => api.put<Cart>(`/cart/items/${productId}/${variantId}`, { quantity })); return; }
      saveGuest(guest.map((i) => (i.productId === productId && i.variantId === variantId ? { ...i, quantity } : i)));
    },
    remove: async (productId, variantId) => {
      if (shopper) { await run(() => api.del<Cart>(`/cart/items/${productId}/${variantId}`)); return; }
      saveGuest(guest.filter((i) => !(i.productId === productId && i.variantId === variantId)));
    },
    saveForLater: async (productId, variantId) => {
      if (!shopper) { toast('Sign in to save perfumes for later', 'info'); return; }
      try { await api.put(`/wishlist/${productId}`); } catch (e) { toast(messageOf(e), 'error'); return; }
      if (await run(() => api.del<Cart>(`/cart/items/${productId}/${variantId}`))) toast('Saved in your wishlist');
      void qc.invalidateQueries({ queryKey: ['wishlist'] });
    },
    wished,
    toggleWish: (id) => {
      if (!shopper) { toast(user ? 'Use a customer account to save perfumes' : 'Sign in to save perfumes to your wishlist', 'info'); return; }
      const had = wished.has(id);
      (had ? api.del(`/wishlist/${id}`) : api.put(`/wishlist/${id}`)).then(() => { toast(had ? 'Removed from wishlist' : 'Saved to wishlist'); return qc.invalidateQueries({ queryKey: ['wishlist'] }); }).catch((e: unknown) => toast(messageOf(e), 'error'));
    },
  };
  return <Ctx value={value}>{children}</Ctx>;
}

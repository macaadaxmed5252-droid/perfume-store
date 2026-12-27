import { useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { reviewSchema } from '@shared/schemas.ts';
import { api } from '../lib/api.ts';
import { useForm } from '../lib/form.ts';
import { useToast } from './toast.tsx';
import { Button, Field, FormError } from './ui.tsx';

const WORD = ['', 'Not for me', 'Could be better', 'Good', 'Very good', 'I love it'];
/** The words stay hidden until stars are chosen: one tap is enough to start. */
export function ReviewForm({ productId, name }: { productId: string; name: string }) {
  const qc = useQueryClient(), toast = useToast();
  const f = useForm(reviewSchema, { rating: 0, title: '', comment: '' }, async (data) => {
    await api.post(`/products/${productId}/reviews`, data);
    toast('Thank you for your review');
    await Promise.all([['reviews', productId], ['product'], ['my-reviews']].map((queryKey) => qc.invalidateQueries({ queryKey })));
  });
  const { rating } = f.values;
  return (
    <form noValidate onSubmit={f.onSubmit} className="space-y-4">
      <fieldset><legend className="sr-only">Stars for {name}</legend>
        <div className="-ml-1.5 flex flex-wrap items-center">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="cursor-pointer p-1.5"><input type="radio" name={`rating-${productId}`} className="peer sr-only" checked={rating === n} onChange={() => f.set('rating', n)} /><Star className={`size-8 rounded transition peer-focus-visible:outline-2 peer-focus-visible:outline-orchid-500 hover:scale-110 ${n <= rating ? 'fill-champagne text-champagne' : 'text-orchid-300'}`} aria-hidden /><span className="sr-only">{n} of 5</span></label>)}<span className="ml-2 text-sm text-muted" aria-live="polite">{rating ? WORD[rating] : 'Tap a star'}</span></div>
        {f.errors['rating'] && <p className="text-sm text-danger">Choose from 1 to 5 stars</p>}</fieldset>
      {rating > 0 && <><Field label="Title (optional)" maxLength={80} {...f.text('title')} /><Field label="Your review (optional)" rows={3} maxLength={1000} {...f.text('comment')} />
        <FormError>{f.errors['form']}</FormError><Button type="submit" busy={f.busy}>Post review</Button></>}
    </form>
  );
}

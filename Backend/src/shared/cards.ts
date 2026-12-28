import { z } from 'zod';

/**
 * TEST MODE. There is no card gateway yet, so only these published Mastercard test numbers work. A real card is refused in
 * the browser, and even for a test card the API receives nothing but the last four digits.
 */
export const TEST_CARDS = { '5555555555554444': 'approved', '2223003122003222': 'approved', '5105105105105100': 'declined' } as const;
export const CARD_ENDINGS = ['4444', '3222', '5100'] as const;
export const DECLINED_ENDING = '5100';
/** A real bank sends its own code by SMS or in its app. */
export const TEST_BANK_CODE = '123456';

/** Mastercard numbers start with 51 to 55, or 2221 to 2720. */
export const isMastercard = (n: string) => /^5[1-5]\d{14}$/.test(n) || (/^\d{16}$/.test(n) && +n.slice(0, 4) >= 2221 && +n.slice(0, 4) <= 2720);
/** The check digit catches a mistyped number before anything is sent. */
export const passesLuhn = (n: string) => [...n].reverse().reduce((s, d, i) => { const v = +d * (i % 2 ? 2 : 1); return s + (v > 9 ? v - 9 : v); }, 0) % 10 === 0;

const digits = z.string().transform((v) => v.replace(/\s/g, ''));
export const cardFormSchema = z.strictObject({
  number: digits.superRefine((n, ctx) => {
    const message = !n ? 'Enter the card number' : /^\d{0,15}$/.test(n) ? 'The card number has 16 digits' : !isMastercard(n) ? 'Only Mastercard is accepted' : !passesLuhn(n) ? 'Check the card number, one digit is wrong'
      : !(n in TEST_CARDS) ? 'Real cards are not accepted yet. Please use the test card.' : '';
    if (message) ctx.addIssue({ code: 'custom', message });
  }),
  name: z.string().trim().regex(/^\p{L}[\p{L} .'’-]{1,59}$/u, 'Enter the name on the card'),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Write the date as MM/YY').refine((v) => { const [m, y] = v.split('/').map(Number); return new Date(2000 + y!, m!, 1).getTime() > Date.now(); }, 'This card has expired'),
  cvc: z.string().regex(/^\d{3}$/, 'Enter the 3 digits on the back'),
});
export const bankCode = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');

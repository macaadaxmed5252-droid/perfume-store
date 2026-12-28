import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Visit } from '../src/models/index.ts';
import { cardFormSchema } from '../src/shared/cards.ts';
import { admin, buy, Client, product, shopper, useApi } from './helpers.ts';

useApi();
const card = { number: '5555 5555 5555 4444', name: 'Hodan Ali', expiry: '12/79', cvc: '123' };
const why = (over: object) => cardFormSchema.safeParse({ ...card, ...over }).error?.issues[0]?.message;
describe('card form', () => {
  it('accepts the test cards of both Mastercard ranges', () => { expect(why({})).toBeUndefined(); expect(why({ number: '2223003122003222' })).toBeUndefined(); });
  it.each([
    [{ number: '' }, 'Enter the card number'], [{ number: '5555' }, 'The card number has 16 digits'], [{ number: '4242424242424242' }, 'Only Mastercard is accepted'],
    [{ number: '5555555555554445' }, 'Check the card number, one digit is wrong'], [{ number: '5454545454545454' }, 'Real cards are not accepted yet. Please use the test card.'],
    [{ expiry: '13/79' }, 'Write the date as MM/YY'], [{ expiry: '01/20' }, 'This card has expired'], [{ cvc: '12' }, 'Enter the 3 digits on the back'], [{ name: '1234' }, 'Enter the name on the card'],
  ])('refuses %o', (over, message) => { expect(why(over)).toBe(message); });
});
describe('paying by card', () => {
  const pay = (over: object = {}) => ({ payment: { method: 'card_test', last4: '4444', bankCode: '123456', ...over } });
  it('needs the bank code, then takes and refunds the payment', async () => {
    const s = await shopper(true), p = await product('white-oud'), stock = async () => (await product('white-oud')).variants[0]!.stock, at = p.variants[0]!.stock;
    expect((await buy(s, p, 1, pay({ bankCode: '000000' }))).body.error.code).toBe('BANK_CODE_WRONG');
    await s.c.del(`/cart/items/${p.id}/${p.variants[0]!.id}`);
    expect((await buy(s, p, 1, pay({ last4: '5100' }))).body.error.code).toBe('PAYMENT_DECLINED');
    expect(await stock()).toBe(at);
    await s.c.del(`/cart/items/${p.id}/${p.variants[0]!.id}`);
    const { order } = (await buy(s, p, 1, pay())).body;
    expect(order.payment).toMatchObject({ method: 'card_test', status: 'paid', provider: 'Mastercard', last4: '4444' });
    expect((await s.c.get('/payments')).body.items[0]).toMatchObject({ provider: 'Mastercard', last4: '4444' });
    expect((await (await admin()).get('/admin/stats?days=7')).body.byPayment.map((x: { name: string }) => x.name)).toContain('Mastercard');
    expect((await s.c.post(`/orders/${order.id}/cancel`, { reason: 'Changed my mind' })).body.order.payment.status).toBe('refunded');
    expect(await stock()).toBe(at);
  });
  it('never takes a full card number', async () => {
    const s = await shopper(true), p = await product('white-oud');
    for (const over of [{ last4: '5555555555554444' }, { number: '5555555555554444' }, { last4: '1234' }]) expect((await buy(s, p, 1, pay(over))).status).toBe(422);
  });
});
it('counts each visitor once a day, knows customers, and leaves admins out', async () => {
  const guest = new Client(), s = await shopper(), a = await admin(), id = randomUUID(), other = randomUUID(), kpis = async () => (await a.get('/admin/stats?days=7')).body;
  expect(await Promise.all([1, 2, 3, 4].map(() => guest.post('/visits', { visitor: id }).then((r) => r.status)))).toEqual([204, 204, 204, 204]);
  await a.post('/visits', { visitor: randomUUID() });
  expect((await kpis()).kpis).toMatchObject({ visitors: 1, signedInVisitors: 0 });
  await s.c.post('/visits', { visitor: id });
  await guest.post('/visits', { visitor: other });
  const row = (await Visit.findOne({ customer: true }).lean())!;
  expect(row.visitor).not.toContain(id);
  await Visit.create({ day: new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10), visitor: row.visitor }, { day: new Date(Date.now() - 9 * 86_400_000).toISOString().slice(0, 10), visitor: row.visitor });
  const st = await kpis();
  expect(st.kpis).toMatchObject({ visitors: 2, signedInVisitors: 1, prevVisitors: 1 });
  expect(st.daily.at(-1).visitors).toBe(2);
  expect((await guest.post('/visits', { visitor: 'me' })).status).toBe(422);
});

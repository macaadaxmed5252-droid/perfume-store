import express, { Router } from 'express';
import { currentUser, endSession, startSession } from '../lib/auth.ts';
import { hashSecret, verifySecret } from '../lib/crypto.ts';
import { AppError, conflict, notFound } from '../lib/errors.ts';
import { idParam, parse, rateLimit } from '../lib/http.ts';
import { Session, User, type UserDoc } from '../models/index.ts';
import { meDto } from '../services/dto.ts';
import { deleteImages, MAX_IMAGE_BYTES, saveImage } from '../services/images.ts';
import { setPin } from '../services/orders.ts';
import { addressSchema, changePasswordSchema, loginSchema, profileSchema, registerSchema, setPinSchema } from '../shared/schemas.ts';

const TRIES = 8, LOCK_MS = 15 * 60_000;
let decoy: Promise<string> | undefined;

/** Counts the attempt first, then verifies, so parallel guesses cannot slip past the lock. */
async function checkPassword(user: UserDoc | null, password: string, fail: AppError) {
  if (!user) { await verifySecret(password, await (decoy ??= hashSecret('decoy'))); throw fail; }
  await User.updateOne({ _id: user._id, loginLockedUntil: { $ne: null, $lte: new Date() } }, { $set: { loginFails: 0, loginLockedUntil: null } });
  const claimed = await User.findOneAndUpdate({ _id: user._id, loginFails: { $lt: TRIES } }, { $inc: { loginFails: 1 } }, { returnDocument: 'after' });
  if (!claimed) throw new AppError(429, 'ACCOUNT_LOCKED', 'Too many attempts. Try again in 15 minutes.');
  if (await verifySecret(password, claimed.passwordHash)) {
    await User.updateOne({ _id: user._id }, { $set: { loginFails: 0, loginLockedUntil: null } });
    return;
  }
  if (claimed.loginFails >= TRIES) await User.updateOne({ _id: user._id }, { $set: { loginLockedUntil: new Date(Date.now() + LOCK_MS) } });
  throw fail;
}
const wrongPassword = (field: string) => new AppError(403, 'PASSWORD_WRONG', 'That password is not correct', { [field]: 'That password is not correct' });

export function authRoutes(limits: boolean) {
  const r = Router();
  const slow = rateLimit(limits ? 20 : 10_000, 10 * 60_000);

  r.get('/me', (req, res) => { res.json({ user: req.user ? meDto(req.user) : null }); });
  r.post('/register', slow, async (req, res) => {
    const input = parse(registerSchema, req.body);
    if (await User.exists({ email: input.email })) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists', { email: 'This email is already registered' });
    const user = await User.create({ name: input.name, email: input.email, passwordHash: await hashSecret(input.password) });
    await endSession(req, res);
    await startSession(req, res, user);
    res.status(201).json({ user: meDto(user) });
  });
  r.post('/login', slow, async (req, res) => {
    const input = parse(loginSchema, req.body);
    const user = await User.findOne({ email: input.email });
    const fail = new AppError(401, 'BAD_CREDENTIALS', 'Email or password is not correct');
    await checkPassword(user, input.password, fail);
    if (!user!.isActive) throw new AppError(403, 'ACCOUNT_DISABLED', 'This account is disabled. Please contact the store.');
    await endSession(req, res);
    await startSession(req, res, user!);
    res.json({ user: meDto(user!) });
  });
  r.post('/logout', async (req, res) => { await endSession(req, res); res.status(204).end(); });
  r.post('/password', slow, async (req, res) => {
    const user = currentUser(req);
    const input = parse(changePasswordSchema, req.body);
    await checkPassword(user, input.currentPassword, wrongPassword('currentPassword'));
    await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashSecret(input.newPassword), mustChangePassword: false } });
    await Session.deleteMany({ user: user._id });
    await startSession(req, res, user);
    res.json({ user: meDto((await User.findById(user._id))!) });
  });
  return r;
}

export function accountRoutes(limits: boolean) {
  const r = Router();
  r.use((req, _res, next) => {
    if (currentUser(req).mustChangePassword) throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Choose a new password before you continue');
    next();
  });
  const send = async (res: express.Response, user: UserDoc) => { res.json({ user: meDto((await User.findById(user._id))!) }); };

  r.patch('/', async (req, res) => {
    const user = currentUser(req);
    await User.updateOne({ _id: user._id }, { $set: parse(profileSchema, req.body) });
    await send(res, user);
  });
  r.put('/pin', rateLimit(limits ? 20 : 10_000, 10 * 60_000), async (req, res) => {
    const user = currentUser(req);
    const input = parse(setPinSchema, req.body);
    await checkPassword(user, input.password, wrongPassword('password'));
    await setPin(user, input.pin);
    await send(res, user);
  });
  r.put('/avatar', rateLimit(30, 10 * 60_000), express.raw({ type: ['image/webp', 'image/jpeg', 'image/png'], limit: MAX_IMAGE_BYTES }), async (req, res) => {
    const user = currentUser(req);
    const image = await saveImage(req.body, 'avatar', user._id);
    await User.updateOne({ _id: user._id }, { $set: { avatar: image._id } });
    await deleteImages({ owner: user._id, kind: 'avatar', _id: { $ne: image._id } });
    await send(res, user);
  });
  r.delete('/avatar', async (req, res) => {
    const user = currentUser(req);
    await User.updateOne({ _id: user._id }, { $set: { avatar: null } });
    await deleteImages({ owner: user._id, kind: 'avatar' });
    await send(res, user);
  });
  r.post('/addresses', async (req, res) => {
    const user = currentUser(req);
    const input = parse(addressSchema, req.body);
    if (user.addresses.length >= 10) throw conflict('ADDRESS_LIMIT', 'You can save at most 10 addresses');
    if (input.isDefault) for (const a of user.addresses) a.isDefault = false;
    user.addresses.push({ ...input, isDefault: input.isDefault || user.addresses.length === 0 });
    await user.save();
    await send(res, user);
  });
  r.put('/addresses/:id', async (req, res) => {
    const user = currentUser(req);
    const input = parse(addressSchema, req.body);
    const address = user.addresses.id(idParam(req));
    if (!address) throw notFound('The address');
    const isDefault = input.isDefault || address.isDefault;
    if (isDefault) for (const a of user.addresses) a.isDefault = false;
    address.set({ ...input, isDefault });
    await user.save();
    await send(res, user);
  });
  r.delete('/addresses/:id', async (req, res) => {
    const user = currentUser(req);
    const address = user.addresses.id(idParam(req));
    if (!address) throw notFound('The address');
    const wasDefault = address.isDefault;
    address.deleteOne();
    if (wasDefault && user.addresses[0]) user.addresses[0].isDefault = true;
    await user.save();
    await send(res, user);
  });
  return r;
}

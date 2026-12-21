// Who made this account, and their OK to the privacy policy. One record per signed-in account: key "consent:<user id>".
//
// SIGNUP_MODE picks how kids under 13 get an account:
//   parent (default)  A parent or guardian makes the account with their own email, Google or Apple sign-in,
//                     says they are the parent and agrees to the privacy policy. Students 13 and up make their own.
//   13plus            Only students 13 and older can make an account. Under-13s are told to wait.
// Nothing that keeps a player's data (leagues, uploads, XP) works until the account has a record.
const { wrap } = require('./util');

const MODES = ['parent', '13plus'];

module.exports = function consent(ctx) {
  const { app, store } = ctx;
  const mode = process.env.SIGNUP_MODE || 'parent';
  if (!MODES.includes(mode)) throw new Error('SIGNUP_MODE must be parent or 13plus');
  const policy = process.env.PRIVACY_UPDATED || 'draft';
  const kinds = mode === 'parent' ? ['parent', 'teen'] : ['teen'];
  const on = () => ctx.authMode === 'clerk'; // local testing has no accounts, so nothing to agree to

  const get = uid => store.get('consent:' + uid);

  app.get('/api/me/consent', wrap(async (req, res) => {
    const uid = ctx.userOf(req); if (!uid) return ctx.bad(res, 'Sign in first', 401);
    const c = await get(uid);
    res.set('Cache-Control', 'no-store').json({ mode, kinds, done: !!c, kind: c ? c.kind : null });
  }));

  app.post('/api/me/consent', wrap(async (req, res) => {
    const uid = ctx.userOf(req); if (!uid) return ctx.bad(res, 'Sign in first', 401);
    const b = req.body || {};
    if (!kinds.includes(b.kind)) return ctx.bad(res, mode === '13plus' ? 'Blitz Grade is for players 13 and older for now.' : 'Pick who is making this account');
    if (b.agree !== true) return ctx.bad(res, 'Check the boxes to agree first');
    // What was agreed and when. No IP address, name or birthday is kept.
    const rec = { kind: b.kind, policy, at: new Date().toISOString() };
    await store.set('consent:' + uid, rec);
    res.json({ mode, kinds, done: true, kind: rec.kind });
  }));

  // Put in front of every route that keeps a player's data
  const need = wrap(async (req, res, next) => {
    if (!on()) return next();
    const uid = ctx.userOf(req); if (!uid) return next(); // the route itself asks them to sign in
    if (await get(uid)) return next();
    ctx.bad(res, 'Finish setting up your account first: open Blitz Grade and answer who is making the account.', 403);
  });
  app.post(['/api/league', '/api/league/:code/join', '/api/packs/build', '/api/packs', '/api/me/progress'], need);

  return { mode, kinds, get, forget: uid => store.del('consent:' + uid) };
};

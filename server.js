// Blitz Grade: retro football study game with live friends leagues.
// Wires the pieces together. The real work is in src/.
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const QB = require('./public/questions.js');
const STARTER = require('./public/starter.js'); // built-in subjects beyond Math
const { limiter } = require('./src/util');

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e5, pingTimeout: 20000 });

app.set('trust proxy', 1); // Render sits behind a proxy; this makes req.ip the real visitor
app.disable('x-powered-by');
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' }); next(); });
app.use('/api/packs/build', express.json({ limit: '30mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  setHeaders: (res, file) => res.set('Cache-Control', /\.(html|js|css)$/.test(file) ? 'no-cache' : 'public, max-age=300'), // code always revalidates, so updates show up right away
}));
app.get('/healthz', (req, res) => res.send('ok'));

// Commissioner sign-in with Clerk. Only the adult who creates a league signs in (with an email);
// players join with the league code and a nickname, no account.
const CLERK = !!(process.env.CLERK_SECRET_KEY && process.env.CLERK_PUBLISHABLE_KEY);
const authMode = CLERK ? 'clerk' : process.env.RENDER ? 'off' : 'dev';
let getAuth = null;
if (CLERK) { const ck = require('@clerk/express'); getAuth = ck.getAuth; app.use('/api', ck.clerkMiddleware()); }
app.get('/api/config', (req, res) => res.set('Cache-Control', 'no-store').json({ auth: authMode, clerkKey: CLERK ? process.env.CLERK_PUBLISHABLE_KEY : null }));

// Shared context the modules use to reach each other
const ctx = {
  app, io, QB, STARTER, store: require('./src/store')(),
  bad: (res, msg, code = 400) => res.status(code).json({ error: msg }),
  tokenOf: req => req.get('x-player-token') || (req.body && req.body.token) || '',
  authMode, userOf: req => { try { return getAuth ? getAuth(req).userId || null : null; } catch (e) { return null; } },
  emitLeague: L => io.to('L:' + L.code).emit('league-changed'),
  limits: { create: limiter(10, 3600e3), join: limiter(40, 3600e3), build: limiter(30, 3600e3), save: limiter(40, 3600e3), buildUser: limiter(20, 24 * 3600e3), challenge: limiter(6, 60e3), progress: limiter(30, 3600e3) },
};
ctx.progress = require('./src/progress')(ctx);
ctx.packs = require('./src/packs')(ctx);
ctx.leagues = require('./src/league')(ctx);
ctx.game = require('./src/game')(ctx);
require('./src/routes')(ctx);

app.use('/api', (req, res) => ctx.bad(res, 'Not found', 404));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return ctx.bad(res, 'That upload is too big. Try fewer or smaller files.', 413);
  if (err.type === 'entity.parse.failed') return ctx.bad(res, 'Bad request');
  console.error(err); ctx.bad(res, 'Something went wrong on the server', 500);
});
process.on('unhandledRejection', e => console.error('unhandled', e));

// Every 20 s: no-show forfeits, expired challenges, playoffs
setInterval(() => { for (const L of ctx.leagues.all()) { try { ctx.leagues.tick(L); } catch (e) { console.error('tick', e); } } }, 20000).unref();

// Render sends SIGTERM on every deploy: write anything still waiting first
let stopping = false;
async function shutdown() {
  if (stopping) return; stopping = true;
  await ctx.leagues.flushAll(); await ctx.store.flush();
  process.exit(0);
}
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);

server.listen(PORT, () => console.log(`Blitz Grade on http://localhost:${PORT} (storage: ${ctx.store.kind})`));

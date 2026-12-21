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
const schoolMode=process.env.BLITZ_MODE==='school';
if(process.env.BLITZ_MODE && !['school','friends'].includes(process.env.BLITZ_MODE)) throw new Error('Unknown BLITZ_MODE');
const io = new Server(server, { cors: { origin: false }, maxHttpBufferSize: 1e5, pingTimeout: 20000 });
// School mode keeps only the Castle Riot namespace (a student against the computer). The main namespace carries the
// friends leagues (live games, chat emotes, who's online), so nobody can connect to it there.
if (schoolMode) io.use((_sock, next) => next(new Error('Not available')));

app.set('trust proxy', 1); // Render sits behind a proxy; this makes req.ip the real visitor
app.disable('x-powered-by');
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' }); next(); });
app.use('/api/packs/build', express.json({ limit: '30mb' }));
app.use(/^\/api\/class\/t\/[^/]+\/(build|import)$/, express.json({ limit: '30mb' })); // teacher uploads and plan imports
app.use(express.json({ limit: '1mb' }));
if(schoolMode){
  const landing=(_req,res)=>res.set('Cache-Control','no-store').sendFile(path.join(__dirname,'public/school.html'));
  app.get(['/','/index','/index.html'],landing);
  app.get(['/teach','/teach.html'],(_req,res)=>res.set('Cache-Control','no-store').sendFile(path.join(__dirname,'public/teach.html')));
  // The games, opened from a student's class page: football practice vs the computer, and Castle Riot vs the bot
  app.get(['/football','/football.html'],(_req,res)=>res.set('Cache-Control','no-store').sendFile(path.join(__dirname,'public/index.html')));
  const open=['/healthz','/api/config','/api/school','/js/school.js','/js/week.js','/js/teach.js','/js/auth.js','/css/app.css','/css/portal.css','/plan.js','/api/lane/info','/api/lane/ticket',
    '/lane','/css/field.css','/questions.js','/starter.js','/rules.js','/plays.js','/progress.js','/plays.webp','/roster.webp','/stands.webp','/privacy','/privacy.html'];
  const football=/^\/js\/(core|audio|gameday|auth|solo|league|upload|levels|study|training|main|broadcast|field|classgame)\.js$/;
  app.use((req,res,next)=>open.includes(req.path)||req.path.startsWith('/api/class/')||football.test(req.path)||/^\/(lane|audio)\//.test(req.path)?next():res.sendStatus(404));
}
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
if(schoolMode){
  if(!CLERK || !process.env.SCHOOL_ROSTER_FILE)throw new Error('School mode requires Clerk and an approved roster');
  const fs=require('node:fs'),file=fs.realpathSync(process.env.SCHOOL_ROSTER_FILE);
  if(file.startsWith(fs.realpathSync(path.join(__dirname,'public'))+path.sep))throw new Error('Move roster outside public');
  const roster=JSON.parse(fs.readFileSync(file,'utf8'));
  require('./src/school').mount(ctx,roster);
  ctx.classGames=require('./src/classroom').mount(ctx,roster); // teacher planner, "this week", smart practice, class games
  ctx.lane=require('./src/lane')(ctx); // Castle Riot with class questions only
}else{
ctx.progress = require('./src/progress')(ctx);
ctx.packs = require('./src/packs')(ctx);
ctx.leagues = require('./src/league')(ctx);
ctx.game = require('./src/game')(ctx);
ctx.lane = require('./src/lane')(ctx); // Kingdom Riot (second game)
require('./src/routes')(ctx);
}

app.use('/api', (req, res) => ctx.bad(res, 'Not found', 404));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return ctx.bad(res, 'That upload is too big. Try fewer or smaller files.', 413);
  if (err.type === 'entity.parse.failed') return ctx.bad(res, 'Bad request');
  console.error(err); ctx.bad(res, 'Something went wrong on the server', 500);
});
process.on('unhandledRejection', e => console.error('unhandled', e));

// Every 20 s: no-show forfeits, expired challenges, playoffs
if(!schoolMode)setInterval(() => { for (const L of ctx.leagues.all()) { try { ctx.leagues.tick(L); } catch (e) { console.error('tick', e); } } }, 20000).unref();

// Render sends SIGTERM on every deploy: write anything still waiting first
let stopping = false;
async function shutdown() {
  if (stopping) return; stopping = true;
  if(ctx.leagues)await ctx.leagues.flushAll(); await ctx.store.flush();
  process.exit(0);
}
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);

server.listen(PORT, () => console.log(`Blitz Grade on http://localhost:${PORT} (storage: ${ctx.store.kind})`));

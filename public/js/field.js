// Presentation only. The solo and live clocks still own answer deadlines.
const matchApp = document.querySelector('.app');
const gameMenu = document.querySelector('#gameMenu');
function setGameMenu(open) {
  matchApp.classList.toggle('menu-open', open);
  gameMenu.setAttribute('aria-expanded', String(open));
  gameMenu.textContent = open ? 'Close' : 'Menu';
}
gameMenu.onclick = () => setGameMenu(!matchApp.classList.contains('menu-open'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && matchApp.classList.contains('menu-open')) {
    setGameMenu(false);
    gameMenu.focus();
  }
});

function syncMatchLayout() {
  const active = !!((G && G.phase !== 'over' && SCR !== 'account') ||
    (HG && HG.st && ['h2h','watch'].includes(SCR)));
  matchApp.classList.toggle('match', active);
  gameMenu.hidden = !active;
  setGameMenu(false);
  if (active) window.scrollTo(0,0);
}
new MutationObserver(syncMatchLayout).observe(P, {childList:true});

function mountPlayCard(mode, current) {
  const tag = P.querySelector('.tag');
  const clock = P.querySelector('.clock');
  const prompt = P.querySelector('.qp');
  const show = P.querySelector('.show');
  const choices = P.querySelector('.choices');
  const summary = document.createElement('div');
  summary.className = 'play-summary';
  const portrait = document.createElement('div');
  portrait.className = 'portrait ' + mode;
  const caption = document.createElement('strong');
  caption.textContent = mode === 'bomb' ? 'Deep pass' : LBL[mode] || mode;
  portrait.append(caption);
  const question = document.createElement('div');
  question.className = 'question';
  question.append(prompt);
  if (show) question.append(show);
  const timer = document.createElement('div');
  timer.className = 'play-time';
  const digits = document.createElement('span');
  digits.setAttribute('role','timer');
  timer.append(digits,clock);
  summary.append(question,timer);
  if (choices) {
    choices.style.setProperty('--count',choices.children.length);
    for (const button of choices.children) {
      const key = button.querySelector('.k');
      if (key) key.textContent = 'ABCD'[Number(button.dataset.i)] || key.textContent;
      if (button.textContent.length > 10) choices.classList.add('wordy');
    }
  }
  const body = document.createElement('div');
  body.className = 'play-body';
  body.append(summary);
  for (const child of [...P.children]) {
    if (child !== tag && child.id !== 'fbx') body.append(child);
  }
  body.append(tag);
  P.prepend(portrait,body);
  function tick() {
    if (!digits.isConnected) return;
    const seconds = Math.ceil(Math.max(0, Math.min(current.lim, current.lim + current.t0 - performance.now()))/1000);
    digits.textContent = String(seconds).padStart(2,'0') + ' s';
    if (!current.done && seconds) setTimeout(tick,100);
  }
  tick();
}

// Change the view in yards, never the game coordinates or the play clock.
new ResizeObserver(([entry])=>{
  const {width,height}=entry.contentRect;
  if(!width || !height)return;
  const next=matchApp.classList.contains('match')
    ? clamp(Math.round(width*H/height),150,480) : 320;
  if(W===next)return;
  cam=clamp(cam+(W-next)/2,0,960-next);
  W=next;
  cv.width=W*S;
  cx.setTransform(S,0,0,S,0,0);
  cx.imageSmoothingEnabled=false;
  VIG=null;
  draw();
}).observe(cv);

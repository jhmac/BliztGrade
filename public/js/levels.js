/* Question level (difficulty) and player level (XP, title, study streak) on the device.
   The numbers come from /progress.js, shared with the server. */
let MYDIFF=ls('mb-diff','varsity');if(!PROG.DIFF[MYDIFF])MYDIFF='varsity';
let ME_PROG=null;
const setDiff=v=>{if(!PROG.DIFF[v])return;MYDIFF=v;try{localStorage.setItem('mb-diff',JSON.stringify(v))}catch(e){}};
const localDay=()=>{const d=new Date();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const progOk=()=>AUTH.mode==='dev'||signedIn();
async function loadProgress(){if(!progOk())return null;try{ME_PROG=await api('/api/me/progress')}catch(e){}return ME_PROG}
// Buttons to pick the question level. act = the button action that re-draws the screen.
const diffRow=act=>`<div class="row">${Object.values(PROG.DIFF).map(d=>`<button class="tog" data-a="${act}" data-v="${d.id}" aria-pressed="${MYDIFF===d.id}" title="${esc(d.d)}">${esc(d.n)}</button>`).join('')}</div><p class="note">${esc(PROG.diffOf(MYDIFF).d)}.${MYDIFF!=='rookie'?` Earns ${PROG.diffOf(MYDIFF).xp}× XP.`:''}</p>`;
// The player's level card on the start screen
function progressCard(){const p=ME_PROG;if(!p)return'';const pct=Math.round(100*p.into/Math.max(1,p.need));
 return`<div class="card lvl"><div class="lvlh"><b>Level ${p.lv} · ${esc(p.title)}</b>${p.streak?`<span class="note">Study streak: ${p.streak} day${p.streak===1?'':'s'}</span>`:''}</div>
 <div class="xpb" role="progressbar" aria-valuemin="0" aria-valuemax="${p.need}" aria-valuenow="${p.into}" aria-label="XP toward the next level"><i style="width:${pct}%"></i></div>
 <p class="note">${p.xp} XP · ${p.left} XP to ${esc(p.next)}. Every right answer earns XP, and a win earns more.</p></div>`}
async function fillProgress(){const el=$('#prog');if(!el)return;await loadProgress();if($('#prog')===el)el.innerHTML=progressCard()}
// A finished solo or practice game: count it, then say how much XP it earned
async function reportGame(right,total,won){if(!progOk()||!total)return;try{const before=ME_PROG&&ME_PROG.lv;const r=await api('/api/me/progress',{right,total,won,diff:MYDIFF,day:localDay()});ME_PROG=r;
 toast(r.levelUp?`<b>LEVEL UP!</b> Level ${r.lv}: ${esc(r.title)}`:`+${r.gained} XP · ${r.left} to ${esc(r.next)}`,r.levelUp?4500:3000);if(r.levelUp&&before!==r.lv)say(`LEVEL UP! ${esc(r.title).toUpperCase()}`)}catch(e){}}
// A league game is counted by the server: show what it earned
async function leagueXp(gained){if(!gained)return;const before=ME_PROG&&ME_PROG.lv;await new Promise(r=>setTimeout(r,800));await loadProgress();const up=ME_PROG&&before&&ME_PROG.lv>before;
 toast(up?`<b>LEVEL UP!</b> Level ${ME_PROG.lv}: ${esc(ME_PROG.title)}`:`+${gained} XP`,up?4500:3000)}
Object.assign(ACT,{diff:v=>{setDiff(v);homeScreen()},sdiff:v=>{setDiff(v);title()}});

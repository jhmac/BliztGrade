/* Blitz Grade core: helpers, teams, sound, pixel engine, worked solutions, saving */
const $=s=>document.querySelector(s),P=$('#panel');
const{R,pick,shuffle,gcd,red,fr,dec,pct,esc,V,CAT,POOL,G_}=QB;
const wait=ms=>new Promise(r=>setTimeout(r,ms)),lerp=(a,b,p)=>a+(b-a)*p,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- teams (ratings are made up for the game) ---------- */
const TEAMS=[
['ALA','Alabama','SEC','#9E1B32','#FFFFFF',92],['ARK','Arkansas','SEC','#9D2235','#FFFFFF',74],['AUB','Auburn','SEC','#0C2340','#E87722',78],['FLA','Florida','SEC','#0021A5','#FA4616',80],['UGA','Georgia','SEC','#BA0C2F','#000000',94],['UK','Kentucky','SEC','#0033A0','#FFFFFF',72],['LSU','LSU','SEC','#461D7C','#FDD023',87],['MSST','Mississippi State','SEC','#660000','#FFFFFF',71],['MIZ','Missouri','SEC','#F1B82D','#000000',82],['OU','Oklahoma','SEC','#841617','#FDF9D8',81],['MISS','Ole Miss','SEC','#CE1126','#14213D',88],['SCAR','South Carolina','SEC','#73000A','#000000',80],['TENN','Tennessee','SEC','#FF8200','#FFFFFF',86],['TEX','Texas','SEC','#BF5700','#FFFFFF',93],['TAMU','Texas A&M','SEC','#500000','#FFFFFF',85],['VAN','Vanderbilt','SEC','#000000','#CFAE70',73],
['ILL','Illinois','B1G','#E84A27','#13294B',82],['IU','Indiana','B1G','#990000','#FFFFFF',90],['IOWA','Iowa','B1G','#FFCD00','#000000',81],['MD','Maryland','B1G','#E03A3E','#FFD520',72],['MICH','Michigan','B1G','#00274C','#FFCB05',87],['MSU','Michigan State','B1G','#18453B','#FFFFFF',74],['MINN','Minnesota','B1G','#7A0019','#FFCC33',77],['NEB','Nebraska','B1G','#E41C38','#FFFFFF',79],['NU','Northwestern','B1G','#4E2A84','#FFFFFF',71],['OSU','Ohio State','B1G','#BB0000','#666666',94],['ORE','Oregon','B1G','#154733','#FEE123',92],['PSU','Penn State','B1G','#041E42','#FFFFFF',89],['PUR','Purdue','B1G','#CEB888','#000000',66],['RUT','Rutgers','B1G','#CC0033','#FFFFFF',73],['UCLA','UCLA','B1G','#2D68C4','#F2A900',70],['USC','USC','B1G','#990000','#FFC72C',84],['UW','Washington','B1G','#4B2E83','#B7A57A',78],['WIS','Wisconsin','B1G','#C5050C','#FFFFFF',75]
].map(([id,n,c,p,s,r])=>({id,n,c,p,s,r}));
const TM=Object.fromEntries(TEAMS.map(t=>[t.id,t])),CONF={SEC:'SEC',B1G:'Big Ten'};
const home=t=>({h:t.p,j:t.p,n:t.s,p:'#e8e8e8'}),away=t=>({h:t.p,j:'#f4f4f4',n:t.p,p:t.p});

/* ---------- worked-solution popup ---------- */
const stp=(i,h,note)=>`<div class="stp" style="--i:${i}"><span class="sn">${i+1}</span><div class="sb"><div class="sv">${h}</div>${note?`<div class="snote">${note}</div>`:''}</div></div>`;
const hop=(dg,a,b)=>`<span class="hop" style="--a:${a};--m:${(a+b)/2};--b:${b}">${[...dg].map(c=>`<span class="dg">${c}</span>`).join('')}<i class="dot"></i></span>`;
const grid=p=>{const k=Math.round(Math.min(p,100));return`<span class="grid">${Array.from({length:100},(_,j)=>`<i${j<k?` class="f" style="--j:${j}"`:''}></i>`).join('')}</span>`};
const bars=(w,f)=>`<span class="bars">${Array.from({length:w},(_,j)=>`<span class="bx" style="--j:${j};--w:100%"><i></i><small>100%</small></span>`).join('')}<span class="bx" style="--j:${w};--w:${f}%"><i></i><small>${f}%</small></span></span>`;
const nline=items=>{const mx=Math.max(...items.map(x=>x.p))*1.15||1,s=[...items].sort((a,b)=>a.p-b.p);
 return`<div class="nl"><div class="ln"></div><span class="z0">0</span>${s.map((x,k)=>`<div class="mk ${k%2?'dn':'up'}" style="--x:${(s.length>2?6+k*88/(s.length-1):x.p/mx*100).toFixed(1)}%;--k:${k}"><b>${x.h}</b><i></i><small>${pct(x.p)}</small></div>`).join('')}</div>`};
function decHop(p){const s=dec(p);let[I,F='']=s.split('.');F=F.padEnd(2,'0');return hop(I+F,I.length,I.length+2)}
function work(q){const w=q.w||{};let S=[];
 switch(q.cat){
  case 'bench':{const c=w.c;S=[[grid(c[0]),`${c[0]} out of 100 squares are shaded`],[`${c[0]}% = ${fr(c[1],c[2])} = ${c[3]}`,'Same amount, three ways to write it']];break}
  case 'd2p':S=[[dec(w.h),'Start with the decimal'],[decHop(w.h),'Hop the decimal point 2 places right. That is × 100.'],[pct(w.h),'Add the % sign. Zeros in front drop off.']];break;
  case 'p2d':{const[I0,F0='']=String(+w.h).split('.'),I=I0.padStart(3,'0');S=[[`${pct(w.h)} → ${String(+w.h)}.`,'Every whole number has a hidden decimal point at the end'],[hop(I+F0,I.length,I.length-2),'Hop the decimal point 2 places left. That is ÷ 100.'],[dec(w.h),'Drop the % sign. Zeros hold the empty places.']];break}
  case 'p2f':case 'simp':{const p=w.p,[n,d]=red(p,100),g=100/d;S=[[p<=100?grid(p):pct(p),p<=100?`${p}% means ${p} out of 100`:`${p}% means ${p} out of 100 (more than a whole)`],[`${pct(p)} = ${fr(p,100)}`,'Put the number over 100']];
   S.push(g>1?[`<span class="fr"><b>${p}<em>÷${g}</em></b><i>100<em>÷${g}</em></i></span> = ${fr(n,d)}`,`${g} is the biggest number that goes into both. Divide top and bottom by ${g}.`]:[fr(p,100),'Nothing divides both evenly, so it is already as simple as it gets']);break}
  case 'f2p':{const{n,d,p}=w;if(100%d===0){const k=100/d;S=[[fr(n,d),'Goal: make the bottom number 100'],[`<span class="fr"><b>${n}<em>×${k}</em></b><i>${d}<em>×${k}</em></i></span> = ${fr(p,100)}`,`${d} × ${k} = 100, so multiply top and bottom by ${k}`],[pct(p),'Out of 100 is a percent']]}
   else S=[[`${fr(n,d)} = ${n} ÷ ${d}`,'The fraction bar means divide'],[`${n} ÷ ${d} = ${dec(p)}`,'Do the division'],[decHop(p),'Hop the decimal point 2 places right'],[pct(p),'That is the percent']];break}
  case 'mixed':{const{w:wh,n,d,f}=w;S=[[bars(wh,f),`${wh} whole${wh>1?'s':''} and ${fr(n,d)} of another`],[`${wh} = ${wh*100}%`,'Each whole is 100%'],[`${fr(n,d)} = ${f}%`,'Change the fraction part to a percent'],[`${wh*100}% + ${f}% = ${pct(wh*100+f)}`,'Add them together']];break}
  case 'compare':S=[[`${q.a.h} = ${pct(q.a.p)}`,'Change the first number to a percent'],[`${q.b.h} = ${pct(q.b.p)}`,'Change the second number to a percent'],[nline([q.a,q.b]),'Farther right on the number line means bigger']];break;
  case 'order':S=[[`<span class="cv">${q.items.map(x=>`<span>${x.h} = ${pct(x.p)}</span>`).join('')}</span>`,'Change every number to a percent'],[nline(q.items),'Line them up. Left is least, right is greatest.']];break;
  case 'vocab':S=[[`<span class="vt">${w.t}</span>`,''],[`<span class="vd">${w.d}</span>`,'Say it in your own words three times']];break}
 if(w.pk){S=[];if(w.t)S.push([`<span class="vt">${w.t}</span>`,''],[`<span class="vd">${w.d}</span>`,'']);
  if(q.kind==='ord')S.push([`<span class="cv">${[...q.items].sort((a,b)=>a.p-b.p).map((x,i)=>`<span>${i+1}. ${x.h}</span>`).join('')}</span>`,'The correct order, first to last']);
  (w.steps||[]).forEach(x=>S.push([`<span class="vd">${x}</span>`,'']));if(w.why&&!(w.steps||[]).length&&!w.t)S.push([`<span class="vd">${w.why}</span>`,'']);if(!S.length)S.push([`<span class="vd">${q.why}</span>`,''])}
 const ans=q.kind==='mc'?q.choices[q.ans]:q.kind==='cmp'?`${q.a.h} <span class="sg">${esc(q.ans)}</span> ${q.b.h}`:q.ans.map(i=>q.items[i].h).join(' <span class="sg">&lt;</span> ');
 return S.map((x,i)=>stp(i,x[0],x[1])).join('')+`<div class="stp ans" style="--i:${S.length}"><span class="sn">✓</span><div class="sb"><div class="sv">${ans}</div></div></div>`}
let wkQ=null;
function openWork(q,picked,timeout){wkQ=[q,picked,timeout];const show=q.kind==='cmp'?`${q.a.h} <span class="sg">?</span> ${q.b.h}`:q.kind==='ord'?q.items.map(x=>x.h).join(', '):q.show;
 $('#wkH').innerHTML=`<div class="wq"><span class="note2">${q.prompt}</span><div class="wshow">${show}</div></div><div class="wpk">${timeout?'Time ran out.':picked!=null?`You picked <span class="bad2">${picked}</span>`:''}</div>`;
 $('#wkS').innerHTML=work(q);$('#wk').hidden=false;$('#wkX').focus({preventScroll:true})}

/* ---------- sound ---------- */
let AC,muted=false;const ac=()=>{if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}return AC};
function tone(f,d,type='square',v=.05,t0=0,f2){if(scene&&scene.silent)return;const a=ac();if(!a||muted)return;const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+t0;o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(a.destination);o.start(t);o.stop(t+d)}
function noise(len,v){if(scene&&scene.silent)return;const a=ac();if(!a||muted)return;const n=a.sampleRate*len,b=a.createBuffer(1,n,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime;s.buffer=b;f.type='bandpass';f.frequency.value=1000;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(v,t+.2);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(f).connect(g).connect(a.destination);s.start()}
const sfx={hut(){tone(180,.08,'square',.06);tone(180,.08,'square',.06,.14)},whistle(kind){if(typeof refWhistle==='function')refWhistle(kind);else{tone(2600,.12,'square',.03);tone(2350,.35,'square',.03,.14)}},good(){tone(660,.08);tone(990,.12,'square',.05,.08)},cheer(x){cheer(x)},groan(){groan()},bad(){tone(200,.35,'sawtooth',.06,0,70)},hit(){noise(.25,.25);tone(90,.15,'square',.08)},throw(){tone(500,.4,'triangle',.05,0,1400)},td(team){cheer(1);setTimeout(()=>sfx.whistle('long'),120);if(team)setTimeout(()=>fightSong(team),350);else[523,659,784,1047,1319].forEach((f,i)=>tone(f,.18,'square',.06,i*.11))}};

/* ---------- pixel engine ---------- */
const cv=$('#cv'),cx=cv.getContext('2d'),W=320,H=180,FY0=28,FY1=176,MID=102;cx.imageSmoothingEnabled=false;
const wx=y=>80+y*8,SK=['#f1c7a0','#c68a5d','#8d5a3b','#5c3a24'];
const BODY=["...hhh...","..hhhhh..","..hhhkm..","..hhhkm..","...kk....",".jjjjjj..","jjjnnjjj.","kjjnnjjk.",".jjjjjj..","..pppp...","..pppp..."],LA=["..p..p...","..k..k...",".ss..ss.."],LB=["...pp....","...kk....","..sss...."];
const SPR={};
/* avatars: a player's own look (skin, visor, cleats, sleeves) on their pixel player */
const VISOR={none:null,clear:'#9fd8ff',dark:'#2b2b2b',gold:'#ffcc33'};
const AVDEF={skin:0,num:7,visor:'none',cleat:'#1a1a1a',sleeve:'skin',celebrate:'jump'};
const AVOPT={skin:[0,1,2,3],visor:['none','clear','dark','gold'],cleat:['#1a1a1a','#f4f4f4','#e4002b','#2f7bff','#ffd21f','#22c55e'],sleeve:['skin','#1a1a1a','#f4f4f4','#e4002b','#2f7bff'],celebrate:['jump','spin','flex']};
function sprite(kit,skin,f,av){const key=kit.h+kit.j+kit.n+kit.p+skin+f+(av?av.visor+av.cleat+av.sleeve:'');if(SPR[key])return SPR[key];const c=document.createElement('canvas');c.width=9;c.height=14;const g=c.getContext('2d'),col={h:kit.h,m:'#bbbbbb',k:skin,j:kit.j,n:kit.n,p:kit.p,s:av?av.cleat:'#1a1a1a'};
 [...BODY,...(f?LB:LA)].forEach((r,y)=>[...r].forEach((ch,x)=>{let cl=col[ch];if(av&&ch==='k'){if((y===2||y===3)&&x===5&&VISOR[av.visor])cl=VISOR[av.visor];else if(y===7&&av.sleeve!=='skin')cl=av.sleeve}if(cl){g.fillStyle=cl;g.fillRect(x,y,1,1)}}));return SPR[key]=c}
// A small picture of someone's player, for lists
const AVIMG={};
function avImg(team,av,cls='av'){const t=TM[team]||TEAMS[0],a=Object.assign({},AVDEF,av||{}),key=team+JSON.stringify(a);
 if(!AVIMG[key]){const s=sprite(home(t),SK[a.skin]||SK[0],0,a),c=document.createElement('canvas');c.width=18;c.height=28;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(s,0,0,18,28);AVIMG[key]=c.toDataURL()}
 return`<img class="${cls}" src="${AVIMG[key]}" alt="">`}
let SOLO_AV=Object.assign({},AVDEF);
function celebrate(sc){const c=sc.ball.carrier;if(c)c.celeb={k:(c.av&&c.av.celebrate)||'jump',t0:performance.now()}}
let crowdC=null,crowdKey='';
function makeCrowd(cols){crowdC=document.createElement('canvas');crowdC.width=960;crowdC.height=24;const g=crowdC.getContext('2d');g.fillStyle='#262626';g.fillRect(0,0,960,24);const pal=['#888','#5a5a5a','#bbb',...cols,...cols];for(let y=1;y<20;y+=3)for(let x=(y%2)*2;x<960;x+=4){if(Math.random()<.85){g.fillStyle=pick(pal);g.fillRect(x,y,2,2)}}g.fillStyle='#555';g.fillRect(0,21,960,3)}
let NOW=performance.now(),cam=0,scene=null,fx=[],G=null,SEA=null;

function makeScene(o){const sc={...o,actors:[],mode:'pre',banner:null},{d,x0}=o,kick=o.type==='kick';
 const A=(k,role,x,y,face)=>{const a={k,role,sx:x,sy:y,x,y,lx:x,ly:y,face,down:0,skin:pick(SK),tw:null};sc.actors.push(a);return a};
 sc.ol=[0,1,2,3,4].map(i=>A(o.off,'ol',x0-d*8,MID-24+i*12,d));
 sc.qb=A(o.off,'qb',x0-d*(kick?56:14),MID,d);sc.rb=A(o.off,'rb',x0-d*(kick?72:30),kick?MID-6:MID,d);
 sc.wr=[A(o.off,'wr',x0-d*4,MID-54,d),A(o.off,'wr',x0-d*4,MID+54,d)];
 sc.dl=[0,1,2,3].map(i=>A(o.def,'dl',x0+d*8,MID-18+i*12,-d));sc.lb=[0,1,2].map(i=>A(o.def,'lb',x0+d*30,MID-30+i*30,-d));
 sc.cb=[A(o.def,'cb',x0+d*16,MID-50,-d),A(o.def,'cb',x0+d*16,MID+50,-d)];sc.s=[A(o.def,'s',x0+d*72,MID-26,-d),A(o.def,'s',x0+d*72,MID+26,-d)];
 const putAv=(a,av)=>{if(av){a.av=Object.assign({},AVDEF,av);a.skin=SK[a.av.skin]||a.skin}};putAv(o.type==='run'?sc.rb:sc.qb,o.avOff);putAv(sc.dl[1],o.avDef);
 sc.ball={x:sc.qb.x,y:MID,z:0,carrier:sc.qb,fly:null};const hk=o.L.id+o.R.id+(o.home||'');if(crowdKey!==hk){crowdKey=hk;const H_=o.home==='R'?o.R:o.L,A_=o.home==='R'?o.L:o.R;makeCrowd(o.home?[H_.p,H_.s,H_.p,H_.s,H_.p,A_.p]:[o.L.p,o.R.p])}return sc}
function live(sc,t){const{d,qb,rb,type:ty}=sc;if(ty==='kickoff')return;
 if(ty==='kick'){sc.dl.forEach((a,i)=>{a.x=lerp(a.sx,qb.x+d*10,t*.5);a.y=lerp(a.sy,MID+(i-1.5)*6,t*.5)});sc.ol.forEach(a=>a.x=a.sx-d*4*t);return}
 const pass=ty!=='run';
 if(pass){qb.x=qb.sx-d*20*Math.min(1,t/.15);rb.x=rb.sx+d*8*t;rb.y=rb.sy+10*Math.min(1,t*3)}
 else{if(t>.05)sc.ball.carrier=rb;rb.x=rb.sx+d*20*t;rb.y=rb.sy+Math.sin(t*14)*3;qb.x=qb.sx-d*6*t}
 sc.wr.forEach((a,i)=>{const s=i?1:-1;if(ty==='bomb'){a.x=a.sx+d*150*t;a.y=a.sy-s*8*t}else if(pass){a.x=a.sx+d*Math.min(1,t*1.5)*70;a.y=a.sy-s*Math.max(0,t-.55)*40}else a.x=a.sx+d*24*t});
 sc.ol.forEach(a=>a.x=a.sx+d*(pass?-8:5)*t);
 const car=sc.ball.carrier||qb;
 sc.dl.forEach((a,i)=>{const p=t**1.4;a.x=lerp(a.sx,car.x+d*8,p);a.y=lerp(a.sy,car.y+(i-1.5)*8,p)});
 sc.lb.forEach((a,i)=>{const p=.65*t**1.2;a.x=lerp(a.sx,car.x+d*8,p);a.y=lerp(a.sy,car.y+(i-1)*8,p)});
 sc.cb.forEach((a,i)=>{const w=sc.wr[i],p=Math.min(1,t*1.3);a.x=lerp(a.sx,w.x+d*8,p);a.y=lerp(a.sy,w.y+(i?-4:4),p)});
 sc.s.forEach(a=>a.x=a.sx+d*(ty==='bomb'?40:6)*t)}
const tw=(a,x,y,dur,delay=0)=>{a.tw={fx:null,tx:x,ty:y,t0:performance.now()+delay,dur}};
function throwBall(sc,tx,ty,dur,h){const b=sc.ball;b.fly={fx:b.x,fy:b.y,tx,ty,t0:performance.now(),dur,h};b.carrier=null;sfx.throw()}
function ban(t,c='#fff',sc=scene){if(!sc)return;sc.banner={t,c,t0:performance.now()};if(sc.silent||typeof cheer!=='function')return;
 // the crowd reacts to what just happened
 const n=+(/^\+(\d+)/.exec(t)||[])[1];if(/^TOUCHDOWN/.test(t)&&c==='#ff6060')groan();else if(/SACK|INTERCEPT|PICKED|STUFFED/.test(t))cheer(.6);else if(/FIRST DOWN/.test(t))cheer(.35);else if(n>=15)cheer(.7);else if(/IT'S GOOD|2 POINTS/.test(t))cheer(.55);else if(/NO GOOD|BLOCKED/.test(t))groan()}
function chase(sc,F,fy,dur,skip){[...sc.cb,...sc.s,...sc.lb,...sc.dl].forEach(a=>{if(a!==skip)tw(a,F-sc.d*R(10,44),fy+R(-34,34),dur+R(100,300))})}

async function catchAnim(sc,g,td){const d=sc.d,x0=sc.x0,rec=sc.wr[0],bomb=sc.type==='bomb';
 const cx_=x0+d*clamp(g-4,4,bomb?40:16)*8,cy=MID-34,F=td?wx(d>0?100:0)+d*20:x0+d*g*8,fy=MID-28;
 tw(rec,cx_,cy,550);throwBall(sc,cx_,cy,550,bomb?46:24);await wait(560);if(scene!==sc)return;sc.ball.carrier=rec;
 const rd=250+Math.abs(F-cx_)*5,tk=sc.s[0];tw(rec,F,fy,rd);chase(sc,F,fy,rd,td?null:tk);if(!td)tw(tk,F+d*4,fy-2,rd);
 await wait(rd+30);if(!td){rec.down=1;tk.down=1;sfx.hit()}else celebrate(sc);await wait(300)}
async function runAnim(sc,g,td){const d=sc.d,rb=sc.rb;sc.ball.carrier=rb;const F=td?wx(d>0?100:0)+d*20:sc.x0+d*g*8,fy=clamp(rb.y+R(-14,14),FY0+10,FY1-6),rd=300+Math.abs(F-rb.x)*5,tk=sc.lb[1];
 tw(rb,F,fy,rd);chase(sc,F,fy,rd,td?null:tk);if(!td)tw(tk,F+d*4,fy+2,rd);await wait(rd+30);if(!td){rb.down=1;tk.down=1;sfx.hit()}else celebrate(sc);await wait(300)}
async function sackAnim(sc){const d=sc.d,qb=sc.qb,tk=sc.dl[1];tw(qb,qb.x-d*6,qb.y,300);tw(tk,qb.x-d*2,qb.y-2,300);sc.dl.forEach((a,i)=>{if(a!==tk)tw(a,qb.x+d*R(4,10),qb.y+(i-1.5)*6,320)});await wait(320);qb.down=1;tk.down=1;sfx.hit();await wait(600)}
async function stuffAnim(sc){const d=sc.d,rb=sc.rb;sc.ball.carrier=rb;tw(rb,sc.x0-d*4,rb.y,300);tw(sc.dl[1],sc.x0-d*2,rb.y-3,300);tw(sc.lb[1],sc.x0,rb.y+4,330);await wait(340);rb.down=1;sc.dl[1].down=1;sfx.hit();await wait(600)}
async function intAnim(sc){const d=sc.d,s=sc.s[0],px=sc.x0+d*110,py=MID-30;tw(sc.wr[0],px-d*12,py+4,600);tw(s,px,py,600);throwBall(sc,px,py,600,44);await wait(610);if(scene!==sc)return;sc.ball.carrier=s;tw(s,px-d*80,py+12,850);tw(sc.wr[0],px-d*70,py+14,950);await wait(1000)}
async function kickAnim(sc,good){const d=sc.d,k=sc.rb,h=sc.qb;tw(k,h.x-d*3,h.y-2,300);await wait(320);sfx.hit();throwBall(sc,d>0?954:6,good?MID:MID+pick([-38,38]),1100,70);await wait(1250)}
async function puntAnim(sc){throwBall(sc,clamp(sc.x0+sc.d*320,90,870),MID+R(-20,20),1300,80);await wait(1400)}

function update(){
 if(scene){const sc=scene;
  if(sc.mode==='live'&&sc.lt0!=null){const t=clamp((NOW-sc.lt0)/sc.ld,0,1);live(sc,t)}
  for(const a of sc.actors){if(a.tw){const w=a.tw,p=(NOW-w.t0)/w.dur;if(p>=0){if(w.fx==null){w.fx=a.x;w.fy=a.y}const q=Math.min(1,p);a.x=lerp(w.fx,w.tx,q);a.y=lerp(w.fy,w.ty,q);if(q>=1)a.tw=null}}a.mv=Math.hypot(a.x-a.lx,a.y-a.ly)>.04;a.lx=a.x;a.ly=a.y}
  const b=sc.ball;if(b.fly){const f=b.fly,p=Math.min(1,(NOW-f.t0)/f.dur);b.x=lerp(f.fx,f.tx,p);b.y=lerp(f.fy,f.ty,p);b.z=f.h*4*p*(1-p);if(p>=1){b.fly=null;b.z=0}}else if(b.carrier){b.x=b.carrier.x+b.carrier.face*6;b.y=b.carrier.y;b.z=0}
  cam+=(clamp(b.x-W/2,0,960-W)-cam)*.12}
 if(G&&G.cur&&!G.cur.done){const c=G.cur,t=(NOW-c.t0)/c.lim,k=$('#ck');if(k){k.style.width=clamp((1-t)*100,0,100)+'%';k.classList.toggle('low',t>.75)}if(t>=1)finish(false,null,true)}
 if(HG&&HG.cur&&!HG.cur.done){const c=HG.cur,t=(NOW-c.t0)/c.lim,k=$('#ck');if(k){k.style.width=clamp((1-t)*100,0,100)+'%';k.classList.toggle('low',t>.75)}if(t>=1)h2Answer(null,null)}
 fx=fx.filter(p=>p.l-->0);for(const p of fx){p.vy+=.08;p.x+=p.vx;p.y+=p.vy}
}
function draw(){const sc=scene,ox=-Math.round(cam);cx.fillStyle='#1a1a1a';cx.fillRect(0,0,W,H);
 if(crowdC)cx.drawImage(crowdC,ox,2);
 for(let y=0;y<100;y+=5){cx.fillStyle=(y/5)%2?'#3e8d38':'#46993f';cx.fillRect(ox+wx(y),FY0,40,FY1-FY0)}
 const L=sc?sc.L:TEAMS[0],Rt=sc?sc.R:TEAMS[1];
 cx.fillStyle=L.p;cx.fillRect(ox,FY0,80,FY1-FY0);cx.fillStyle=Rt.p;cx.fillRect(ox+880,FY0,80,FY1-FY0);
 cx.font='8px "Press Start 2P",monospace';cx.textAlign='center';cx.textBaseline='middle';
 [[L,40],[Rt,920]].forEach(([t,x])=>{cx.fillStyle=t.s;[...t.id].forEach((ch,i,a)=>cx.fillText(ch,ox+x,MID+(i-(a.length-1)/2)*11))});
 cx.fillStyle='#fff';for(let y=0;y<=100;y+=5)cx.fillRect(ox+wx(y)-(y%50===0&&y%100?0:0),FY0,y%100?1:2,FY1-FY0);
 for(let y=1;y<100;y++){cx.fillRect(ox+wx(y),MID-22,1,2);cx.fillRect(ox+wx(y),MID+20,1,2);cx.fillRect(ox+wx(y),FY0+1,1,2);cx.fillRect(ox+wx(y),FY1-3,1,2)}
 cx.fillRect(0,FY0,W,1);cx.fillRect(0,FY1-1,W,1);
 cx.fillStyle='#ffffffd0';for(let y=10;y<100;y+=10){const n=y>50?100-y:y;cx.fillText(n,ox+wx(y),FY0+12);cx.fillText(n,ox+wx(y),FY1-11)}
 cx.fillStyle='#ffd21f';[6,952].forEach(x=>{cx.fillRect(ox+x,MID-14,2,28);cx.fillRect(ox+x-2,MID-14,6,2);cx.fillRect(ox+x-2,MID+12,6,2)});
 if(sc){if(sc.los!=null){cx.fillStyle='rgba(70,150,255,.85)';cx.fillRect(ox+sc.los,FY0,2,FY1-FY0)}if(sc.fd!=null&&sc.fd<=wx(100)){cx.fillStyle='rgba(255,225,60,.9)';cx.fillRect(ox+sc.fd,FY0,2,FY1-FY0)}
  if(typeof gdField==='function')gdField(sc,ox);
  const fr_=Math.floor(NOW/110)%2;
  for(const a of [...sc.actors].sort((p,q)=>p.y-q.y)){let yo=0,xo=0,face=a.face;
   if(a.celeb){const t=(NOW-a.celeb.t0)/1000;if(t>1.8)a.celeb=null;else if(a.celeb.k==='jump')yo=-Math.round(Math.abs(Math.sin(t*9))*10);else if(a.celeb.k==='spin')face=Math.sin(t*25)>0?1:-1;else{xo=Math.round(Math.sin(t*30)*1.5);yo=-2}}
   const s=sprite(a.k,a.skin,a.mv||(a.celeb&&a.celeb.k==='flex')?fr_:0,a.av),x=Math.round(a.x)+ox+xo,y=Math.round(a.y)+yo;
   cx.fillStyle='rgba(0,0,0,.3)';cx.fillRect(x-8,y-1,18,3);
   if(a.down){cx.save();cx.translate(x,y-8);cx.rotate(a.face*Math.PI/2);cx.drawImage(s,-9,-14,18,28);cx.restore()}
   else if(face<0){cx.save();cx.translate(x,0);cx.scale(-1,1);cx.drawImage(s,-9,y-27,18,28);cx.restore()}else cx.drawImage(s,x-9,y-27,18,28)}
  const b=sc.ball,bx=Math.round(b.x)+ox,by=Math.round(b.y-12-b.z);if(b.z>1){cx.fillStyle='rgba(0,0,0,.35)';cx.fillRect(bx-2,Math.round(b.y),5,2)}
  cx.fillStyle='#000';cx.fillRect(bx-4,by-1,8,5);cx.fillStyle='#8a4319';cx.fillRect(bx-3,by,6,3);cx.fillStyle='#fff';cx.fillRect(bx-1,by+1,2,1);
  if(typeof gdTop==='function')gdTop(sc,ox);
  if(sc.banner){const age=NOW-sc.banner.t0;if(age<1800&&(age>600||Math.floor(age/120)%2===0)){cx.font='16px "Press Start 2P",monospace';cx.lineWidth=5;cx.strokeStyle='#000';cx.strokeText(sc.banner.t,W/2,78);cx.fillStyle=sc.banner.c;cx.fillText(sc.banner.t,W/2,78)}}}
 for(const p of fx){cx.fillStyle=p.c;cx.fillRect(Math.round(p.x),Math.round(p.y),2,2)}
}
function boom(cols){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;for(let i=0;i<120;i++)fx.push({x:W/2,y:70,vx:(Math.random()-.5)*5,vy:Math.random()*-4-1,c:pick(cols),l:R(60,110)})}
function frame(t){NOW=t;update();draw();requestAnimationFrame(frame)}requestAnimationFrame(frame);

/* ---------- attract mode ---------- */
let atk=0,attracting=false;
async function attract(){if(attracting)return;attracting=true;const tok=++atk;
 while(tok===atk){const a=pick(TEAMS),b=pick(TEAMS.filter(x=>x!==a)),y=R(20,60),type=pick(['pass','run','bomb']);
  const sc=makeScene({off:home(a),def:away(b),d:1,x0:wx(y),type,L:a,R:b,los:wx(y),fd:wx(y+10)});sc.silent=1;scene=sc;cam=clamp(wx(y)-W/2,0,640);
  await wait(700);if(tok!==atk)break;sc.mode='live';sc.lt0=performance.now();sc.ld=2400;await wait(2300);if(tok!==atk)break;sc.mode='out';
  const r=Math.random();let t,c='#ff6060';
  if(type==='run'){if(r<.6){const g=R(5,20);await runAnim(sc,g,false);t=`+${g} YDS`;c='#fff'}else{await stuffAnim(sc);t='STUFFED!'}}
  else if(r<.55){const g=type==='bomb'?R(30,45):R(10,18),td=y+g>=100;await catchAnim(sc,td?100-y:g,td);t=td?'TOUCHDOWN!':`+${g} YDS`;c=td?'#ffe14d':'#fff'}
  else if(r<.85){await sackAnim(sc);t='SACKED!'}else{await intAnim(sc);t='PICKED OFF!'}
  if(tok!==atk)break;ban(t,c,sc);await wait(1500)}
 if(tok===atk)attracting=false}

/* ---------- state & storage ---------- */
const KEY='math-bowl-season';
const opt={team:null,conf:'SEC',games:6,len:2,clock:'normal',subjects:['math']};
const KG='math-bowl-game',KH='math-bowl-history',KAT='math-bowl-at';
const ls=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
SEA=ls(KEY,null);SOLO_AV=Object.assign({},AVDEF,ls('mb-av',{}));let HIST=ls(KH,[]),savedG=SEA?ls(KG,null):null;
const gJSON=()=>G&&G.phase!=='over'?JSON.stringify(G,(k,v)=>k==='next'||k==='cur'||k==='sel'?undefined:v):null;
const today=()=>{const d=new Date();return`${d.getMonth()+1}/${d.getDate()}/${d.getFullYear()}`};
function writeLocal(at,sea,game,hist){try{localStorage.setItem(KEY,sea);game?localStorage.setItem(KG,game):localStorage.removeItem(KG);localStorage.setItem(KH,hist);localStorage.setItem(KAT,String(at))}catch(e){}}
function persist(){if(PRAC)return;const at=Date.now(),sea=JSON.stringify(SEA),game=gJSON(),hist=JSON.stringify(HIST);writeLocal(at,sea,game,hist)}
const saveSea=persist;

const PBP=[];const say=h=>{$('#call').innerHTML=h;if(scene&&scene.silent)return;const t=String(h).replace(/<[^>]*>/g,'');if(!t||PBP[0]===t)return;PBP.unshift(t);PBP.length=Math.min(PBP.length,40);const l=$('#pbpL');if(l)l.innerHTML=PBP.map((x,i)=>`<li${i?'':' class="new"'}>${esc(x)}</li>`).join('')};
const pbpClear=()=>{PBP.length=0;const l=$('#pbpL');if(l)l.innerHTML=''};
function hud(){const me=SEA&&TM[SEA.team];
 if(!G){$('#hA').textContent=me?me.id:'BLITZ';$('#hB').textContent='GRADE';$('#hS1').textContent=me?SEA.rec[me.id].w:'0';$('#hS2').textContent=me?SEA.rec[me.id].l:'0';$('#hQ').textContent=me?'RECORD':'16-BIT';$('#hD').textContent=me?(SEA.phase==='season'?`WEEK ${Math.min(SEA.week+1,SEA.games)}/${SEA.games}`:'PLAYOFFS'):'EDITION';return}
 const op=TM[G.opp];$('#hA').textContent=rk(me.id)+me.id;$('#hB').textContent=rk(op.id)+op.id;$('#hA').style.background=me.p;$('#hB').style.background=op.p;
 $('#hS1').textContent=G.me;$('#hS2').textContent=G.them;$('#hQ').textContent=G.q>G.len0?'OT':`Q${G.q}`;
 $('#hD').textContent=G.phase==='off'?`${ord(G.down)} & ${G.fd>=100?'GOAL':G.fd-G.ball} · ${spot(G.ball)}`:G.phase==='def'?`DEFENSE ${G.dq}/3`:G.phase==='pat'?'EXTRA PT':G.phase==='toss'?'COIN TOSS':G.phase==='kr'?'OPENING KICKOFF':'FINAL'}
const ord=n=>['','1ST','2ND','3RD','4TH'][n]||'4TH',spot=y=>y<50?`OWN ${y}`:y===50?'50':`OPP ${100-y}`;
const hm=t=>`<span class="hm" style="background:${t.p}"></span>`;
document.documentElement.style.setProperty('--team',SEA?TM[SEA.team].p:'#9e1b32');


/* ---------- shared: actions, server calls, toasts ---------- */
// Buttons say what they do with data-a="name"; each part of the app adds its handlers to ACT
const ACT={};
// Talks to the server. Sends the player's and commissioner's keys in headers, never in the address.
async function api(path,body){const h={};if(typeof LME!=='undefined'&&LME){h['X-Player-Token']=LME.token;if(LME.admin)h['X-Admin-Token']=LME.admin}
 if(body)h['Content-Type']='application/json';
 let r;try{r=await fetch(path,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined})}catch(e){throw new Error('Could not reach the server. Check your internet.')}
 const j=await r.json().catch(()=>({error:'Could not reach the server'}));if(!r.ok)throw new Error(j.error||'Something went wrong');return j}
let toastT=0;function toast(html,ms=2600){const t=$('#toast');if(!t)return;t.innerHTML=html;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true},ms)}
function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),l=document.createElement('a');l.href=u;l.download=name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
const pad=n=>String(n).padStart(2,'0');

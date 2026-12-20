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
const sfx={hut(){tone(180,.08,'square',.06);tone(180,.08,'square',.06,.14)},whistle(kind){if(typeof refWhistle==='function')refWhistle(kind);else{tone(2600,.12,'square',.03);tone(2350,.35,'square',.03,.14)}},good(){tone(660,.08);tone(990,.12,'square',.05,.08)},cheer(x){cheer(x)},groan(){groan()},bad(){tone(200,.35,'sawtooth',.06,0,70)},hit(){noise(.25,.25);tone(90,.15,'square',.08)},throw(){tone(500,.4,'triangle',.05,0,1400)},td(team){const c=typeof playClip==='function'?playClip('tdCrowd',1):null;if(!c)cheer(1);setTimeout(()=>sfx.whistle('long'),120);
  // the stadium erupts, then the band strikes up the fight song as the roar settles
  if(team)setTimeout(()=>{if(c){const a=ac();c.g.gain.setTargetAtTime(.45,a.currentTime,.5)}fightSong(team)},c?2600:350);else[523,659,784,1047,1319].forEach((f,i)=>tone(f,.18,'square',.06,i*.11))}};

/* ---------- pixel engine ---------- */
const cv=$('#cv'),cx=cv.getContext('2d'),H=180,FY0=28,FY1=176,MID=102,S=3;
let W=320;
// Everything is laid out on a 320×180 field, drawn at 3× (960×540) for 32-bit detail
cv.width=W*S;cv.height=H*S;cx.setTransform(S,0,0,S,0,0);cx.imageSmoothingEnabled=false;
const wx=y=>80+y*8,SK=['#f1c7a0','#c68a5d','#8d5a3b','#5c3a24'];
const BODY=["...hhh...","..hhhhh..","..hhhkm..","..hhhkm..","...kk....",".jjjjjj..","jjjnnjjj.","kjjnnjjk.",".jjjjjj..","..pppp...","..pppp..."],LA=["..p..p...","..k..k...",".ss..ss.."],LB=["...pp....","...kk....","..sss...."];
const SPR={};
/* avatars: a player's own look (skin, visor, cleats, sleeves) on their pixel player */
const VISOR={none:null,clear:'#9fd8ff',dark:'#2b2b2b',gold:'#ffcc33'};
const AVDEF={skin:0,num:7,visor:'none',cleat:'#1a1a1a',sleeve:'skin',celebrate:'jump'};
const AVOPT={skin:[0,1,2,3],visor:['none','clear','dark','gold'],cleat:['#1a1a1a','#f4f4f4','#e4002b','#2f7bff','#ffd21f','#22c55e'],sleeve:['skin','#1a1a1a','#f4f4f4','#e4002b','#2f7bff'],celebrate:['jump','spin','flex']};
/* 32-bit style players: 27×42 pixel sprites with shading, facemask, jersey number, pant stripe and an outline.
   They're drawn into the same 18×28 box as before, which the 3× canvas shows at 2 screen pixels per sprite pixel. */
const hx=c=>{c=String(c||'#000').replace('#','');if(c.length===3)c=[...c].map(x=>x+x).join('');return[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)||0)};
const mixc=(c,t,a)=>{const A=hx(c),B=hx(t);return'#'+A.map((v,i)=>Math.round(v+(B[i]-v)*a).toString(16).padStart(2,'0')).join('')};
const dk=(c,a=.3)=>mixc(c,'#000000',a),lt=(c,a=.3)=>mixc(c,'#ffffff',a);
const DIG3={0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001011001111',4:'101101111001001',5:'111100111001111',6:'111100111101111',7:'111001010010010',8:'111101111101111',9:'111101111001111'};
function outline(c){const g=c.getContext('2d'),w=c.width,h=c.height,d=g.getImageData(0,0,w,h),s=d.data,o=new Uint8ClampedArray(s);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(s[i+3])continue;let n=0;for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<w&&Y<h&&s[(Y*w+X)*4+3]>200)n++}
  if(n){o[i]=12;o[i+1]=12;o[i+2]=16;o[i+3]=235}}
 d.data.set(o);g.putImageData(d,0,0)}
function sprite(kit,skin,f,av,num,mir){const key=[kit.h,kit.j,kit.n,kit.p,skin,f,av?av.visor+av.cleat+av.sleeve:'',num==null?'':num,mir?1:0].join('|');if(SPR[key])return SPR[key];
 const c=document.createElement('canvas');c.width=27;c.height=42;const g=c.getContext('2d');
 const R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const ell=(cx0,cy0,rx,ry,base)=>{for(let y=Math.floor(cy0-ry);y<=Math.ceil(cy0+ry);y++)for(let x=Math.floor(cx0-rx);x<=Math.ceil(cx0+rx);x++){const dx=(x+.5-cx0)/rx,dy=(y+.5-cy0)/ry;if(dx*dx+dy*dy>1)continue;const v=dx*.6-dy*.8;R(x,y,1,1,v>.62?lt(base,.38):v<-.5?dk(base,.3):base)}};
 const cleat=av?av.cleat:'#1a1a1a',sock=kit.h===kit.j?lt(kit.j,.85):kit.h,glove=dk(skin,.1),sleeve=av&&av.sleeve!=='skin'?av.sleeve:skin;
 // legs and cleats (behind everything)
 const leg=(pts,col)=>pts.forEach(([x,y,w])=>R(x,y,w,1,col));
 if(!f){leg([[8,33,4],[8,34,4],[8,35,4],[8,36,4],[8,37,4],[8,38,4]],dk(sock,.25));leg([[15,33,4],[15,34,4],[15,35,4],[15,36,4],[15,37,4],[15,38,4]],sock);
  R(7,39,6,2,dk(cleat,.2));R(14,39,7,2,cleat);R(15,39,3,1,lt(cleat,.35));R(7,41,6,1,'#0a0a0a');R(14,41,7,1,'#0a0a0a')}
 else{for(let i=0;i<6;i++){R(10-i,33+i,4,1,dk(sock,.25));R(15+i,33+i,4,1,sock)}
  R(2,38,6,2,dk(cleat,.2));R(2,40,6,1,'#0a0a0a');R(19,39,7,2,cleat);R(20,39,3,1,lt(cleat,.35));R(19,41,7,1,'#0a0a0a')}
 // back arm
 R(4,18,3,7,dk(kit.j,.35));R(4,25,3,2,dk(glove,.3));
 // pants with a side stripe and knee pads
 R(7,27,13,6,kit.p);R(7,27,2,6,dk(kit.p,.22));R(18,27,2,6,lt(kit.p,.18));R(13,27,1,6,kit.n);R(9,31,3,2,lt(kit.p,.12));R(15,31,3,2,lt(kit.p,.12));
 R(7,26,13,1,'#1c1c1c');
 // jersey and shoulder pads
 ell(13.5,18,9,4.2,kit.j);R(6,19,15,7,kit.j);R(6,19,2,7,dk(kit.j,.25));R(19,19,2,7,lt(kit.j,.18));
 const n=num==null?(av?av.num:null):num;if(n!=null){const d=String(Math.max(0,Math.min(99,n|0))),x0=d.length>1?9:11;const ds=mir?[...d].reverse():[...d];ds.forEach((ch,k)=>{const m=DIG3[ch];for(let i=0;i<15;i++)if(m[i]==='1')R(x0+k*4+(mir?2-(i%3):i%3),20+((i/3)|0),1,1,kit.n)})}
 else R(10,20,7,5,kit.n);
 // front arm: sleeve with a stripe, forearm, glove
 R(17,17,4,5,kit.j);R(20,17,1,5,lt(kit.j,.2));R(17,21,4,1,kit.n);R(18,22,3,4,sleeve);R(20,22,1,4,lt(sleeve,.15));R(18,26,3,2,glove);
 // neck and helmet
 R(12,13,4,2,dk(skin,.2));
 ell(14,7,6.6,6.3,kit.h);
 for(let x=8;x<=18;x++){const t=Math.ceil(7-6.3*Math.sqrt(Math.max(0,1-((x+.5-14)/6.6)**2)));R(x,t+1,1,1,kit.n)}
 R(16,6,4,5,skin);R(16,6,1,5,dk(skin,.2));
 const vz=av&&VISOR[av.visor];if(vz){R(16,5,5,2,vz);R(19,5,1,1,lt(vz,.5))}
 R(11,7,1,2,dk(kit.h,.55));
 R(21,5,1,7,'#cfcfcf');R(17,8,5,1,'#cfcfcf');R(17,10,5,1,'#cfcfcf');R(22,6,1,5,'#8f8f8f');
 outline(c);return SPR[key]=c}
// The referee, front-facing, without arms (arms are drawn live for his signals)
const REFS={};
function refSprite(skin){if(REFS[skin])return REFS[skin];const c=document.createElement('canvas');c.width=27;c.height=42;const g=c.getContext('2d'),R=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 R(9,38,4,2,'#111');R(14,38,4,2,'#111');R(9,33,4,5,'#1a1a1a');R(14,33,4,5,'#1a1a1a');R(9,40,4,1,'#000');R(14,40,4,1,'#000');
 R(8,26,11,7,'#1b1b1b');R(8,26,11,1,'#000');R(17,26,1,7,'#333');
 for(let x=7;x<20;x++)R(x,14,1,12,((x-7)>>1)%2?'#111':'#f4f4f4');R(7,14,13,1,'#f4f4f4');
 R(12,12,3,2,dk(skin,.2));R(10,5,7,7,skin);R(10,5,1,7,dk(skin,.18));R(16,6,1,5,lt(skin,.12));R(11,8,1,1,'#222');R(15,8,1,1,'#222');R(12,10,3,1,dk(skin,.35));
 R(9,2,9,4,'#fafafa');R(8,5,11,1,'#e6e6e6');R(9,2,9,1,'#ffffff');R(13,1,1,1,'#ddd');
 outline(c);return REFS[skin]=c}
// A small picture of someone's player, for lists
const AVIMG={};
function avImg(team,av,cls='av'){const t=TM[team]||TEAMS[0],a=Object.assign({},AVDEF,av||{}),key=team+JSON.stringify(a);
 if(!AVIMG[key]){const s=sprite(home(t),SK[a.skin]||SK[0],0,a,a.num),c=document.createElement('canvas');c.width=54;c.height=84;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(s,0,0,54,84);AVIMG[key]=c.toDataURL()}
 return`<img class="${cls}" src="${AVIMG[key]}" alt="">`}
let SOLO_AV=Object.assign({},AVDEF);
function celebrate(sc){const c=sc.ball.carrier;if(c)c.celeb={k:(c.av&&c.av.celebrate)||'jump',t0:performance.now()}}
let crowdC=null,crowdKey='';
/* The stadium, drawn once per matchup at 3× resolution, then scrolled with the camera */
let FIELD=null,FIELD_KEY='',CROWD=null;
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{FIELD_KEY=''});
function buildField(L,Rt){const c=document.createElement('canvas');c.width=960*S;c.height=H*S;const g=c.getContext('2d');g.setTransform(S,0,0,S,0,0);g.imageSmoothingEnabled=false;
 const px=1/S,rnd=(a,b)=>a+Math.random()*(b-a);
 let gr=g.createLinearGradient(0,0,0,FY0);gr.addColorStop(0,'#0b0e15');gr.addColorStop(1,'#20252e');g.fillStyle=gr;g.fillRect(0,0,960,FY0);
 // the wall in front of the stands, with sponsor-style boards
 g.fillStyle='#14171c';g.fillRect(0,22,960,FY0-22);g.fillStyle='#2b313a';g.fillRect(0,22,960,px*2);
 g.font='5px "Press Start 2P",monospace';g.textBaseline='middle';const ads=['BLITZ GRADE','HIT THE BOOKS','STUDY HALL','GAME DAY',L.n.toUpperCase(),Rt.n.toUpperCase()];
 for(let x=4,i=0;x<960;i++){const t=ads[i%ads.length],w=g.measureText(t).width+10;g.fillStyle=i%2?'#073525':'#183920';g.fillRect(x,23,w-2,4);g.fillStyle=i%3?'#e8e8e8':'#ffd21f';g.fillText(t,x+4,25.2);x+=w}
 // sideline apron and track
 g.fillStyle='#2b5c28';g.fillRect(0,FY1,960,H-FY1);g.fillStyle='#6b3b2a';g.fillRect(0,H-2,960,2);
 // grass: mowed 5-yard stripes, a cross-cut, and speckle
 for(let y=-10;y<110;y+=5){const x=wx(y),A=((Math.floor(y/5)%2)+2)%2;gr=g.createLinearGradient(0,FY0,0,FY1);gr.addColorStop(0,A?'#548b30':'#6da534');gr.addColorStop(.5,A?'#669e36':'#7cb238');gr.addColorStop(1,A?'#4f862d':'#649f30');g.fillStyle=gr;g.fillRect(x,FY0,40,FY1-FY0)}
 for(let y=FY0;y<FY1;y+=12){g.fillStyle='rgba(255,255,255,.035)';g.fillRect(80,y,800,6)}
 for(let i=0;i<28000;i++){g.fillStyle=Math.random()<.5?'rgba(0,0,0,.07)':'rgba(255,255,255,.05)';g.fillRect(rnd(0,960),rnd(FY0,FY1),px*2,px*2)}
 // end zones: team color, diagonal stripes, school name
 const ez=(t,x0,rot)=>{g.save();g.beginPath();g.rect(x0,FY0,80,FY1-FY0);g.clip();g.fillStyle=t.p;g.fillRect(x0,FY0,80,FY1-FY0);g.strokeStyle=dk(t.p,.18);g.lineWidth=3;for(let k=-200;k<200;k+=9){g.beginPath();g.moveTo(x0+k,FY0);g.lineTo(x0+k+160,FY1);g.stroke()}
  const gg=g.createLinearGradient(x0,0,x0+80,0);gg.addColorStop(0,'rgba(0,0,0,.18)');gg.addColorStop(.5,'rgba(0,0,0,0)');gg.addColorStop(1,'rgba(0,0,0,.18)');g.fillStyle=gg;g.fillRect(x0,FY0,80,FY1-FY0);
  g.translate(x0+40,MID);g.rotate(rot);const name=t.n.toUpperCase(),sz=Math.min(14,Math.floor(120/Math.max(4,name.length)*1.15));g.font=`${sz}px "Press Start 2P",monospace`;g.textAlign='center';g.textBaseline='middle';
  g.lineWidth=3;g.strokeStyle=dk(t.p,.55);g.strokeText(name,0,0);g.fillStyle=t.s;g.fillText(name,0,0);g.restore()};
 ez(L,0,-Math.PI/2);ez(Rt,880,Math.PI/2);
 // lines: sidelines, goal lines, yard lines, hash marks
 g.fillStyle='#fff';g.fillRect(0,FY0,960,1);g.fillRect(0,FY1-1,960,1);g.fillRect(0,FY0,1,FY1-FY0);g.fillRect(959,FY0,1,FY1-FY0);
 for(let y=0;y<=100;y+=5){const x=wx(y);g.fillStyle='rgba(255,255,255,.92)';g.fillRect(x-(y%100?px:px*2),FY0,y%100?px*2:px*5,FY1-FY0)}
 g.fillStyle='rgba(255,255,255,.9)';for(let y=1;y<100;y++){if(y%5===0)continue;const x=wx(y);for(const hy of[FY0+1,MID-22,MID+20,FY1-3])g.fillRect(x-px,hy,px*2,2)}
 // yard numbers with arrows pointing to the nearer goal
 g.font='1000 12px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
 for(let y=10;y<100;y+=10){const n=y>50?100-y:y,x=wx(y);for(const[ty,flip]of[[FY0+13,false],[FY1-12,false]]){g.save();g.translate(x,ty);if(flip)g.rotate(Math.PI);g.fillStyle='rgba(0,0,0,.25)';g.fillText(n,.6,.6);g.fillStyle='rgba(255,255,255,.93)';g.fillText(n,0,0);
   if(n!==50){const d=(y<50)!==flip?-1:1;g.beginPath();g.moveTo(d*12,-1.5);g.lineTo(d*12+d*3,0);g.lineTo(d*12,1.5);g.fill()}g.restore()}}
 // midfield logo
 g.save();
 g.translate(wx(50),MID);
 g.scale(1.2,1);
 g.strokeStyle=g.fillStyle='rgba(255,244,207,.46)';
 g.lineWidth=1.8;
 g.beginPath();g.arc(0,0,22,0,Math.PI*2);g.stroke();
 g.beginPath();g.moveTo(4,-17);g.lineTo(14,-17);g.lineTo(1,-3);
 g.lineTo(11,-3);g.lineTo(-14,18);g.lineTo(-4,3);g.lineTo(-13,3);g.fill();
 g.restore();
 // goal posts
 for(const x of[3,957]){g.fillStyle='#1d1d1d';g.fillRect(x-1.5,MID-2.5,4,5);g.fillStyle='#d9b000';g.fillRect(x,MID-15,2,30);g.fillStyle='#ffe14d';g.fillRect(x,MID-15,1,30);g.fillStyle='#d9b000';g.fillRect(x-2,MID-15,6,1.5);g.fillRect(x-2,MID+13.5,6,1.5)}
 return c}
// The stands: three tiers of fans in team colors, two frames so the crowd can bounce
function makeCrowd(cols){const fr=[0,1].map(k=>{const c=document.createElement('canvas');c.width=960*S;c.height=22*S;const g=c.getContext('2d');g.setTransform(S,0,0,S,0,0);return{c,g}}),px=1/S;
 const seat=['#164333','#0c3424','#092c20'];
 for(const{g}of fr){for(let t=0;t<3;t++){g.fillStyle=seat[t];g.fillRect(0,1+t*7,960,7)}g.fillStyle='#3a404a';for(let t=1;t<3;t++)g.fillRect(0,1+t*7,960,px)}
 const sk=['#f1c7a0','#c68a5d','#8d5a3b','#5c3a24','#e0ac80'];
 for(let t=0;t<3;t++)for(let row=0;row<2;row++)for(let x=(row?.9:0)+Math.random();x<960;x+=1.75+Math.random()*.4){if(Math.random()<.08)continue;
  const y=1+t*7+row*3.3+.6,body=pick(cols),skin=pick(sk),dim=t*.12+row*.06,up=Math.random()<.45;
  fr.forEach(({g},k)=>{const j=k&&up?-px*2:0;g.fillStyle=dk(body,dim);g.fillRect(x,y+1.3+j,1.2,1.7);g.fillStyle=dk(skin,dim);g.fillRect(x+px,y+j+px,px*2,px*2);if(k&&up){g.fillStyle=dk(skin,dim);g.fillRect(x-px,y-px+j,px,px*3);g.fillRect(x+1.2,y-px+j,px,px*3)}})}
 CROWD=[fr[0].c,fr[1].c];crowdC=CROWD[0]}
function drawStadium(sc,ox){const L=sc?sc.L:TEAMS[0],Rt=sc?sc.R:TEAMS[1],k=L.id+'|'+Rt.id;if(FIELD_KEY!==k){FIELD=buildField(L,Rt);FIELD_KEY=k}
 const sx=Math.round(-ox)*S;cx.drawImage(FIELD,sx,0,W*S,H*S,0,0,W,H);
 if(!CROWD)makeCrowd([L.p,Rt.p,'#ddd']);
 const loud=sc&&!sc.silent&&(sc.mode==='live'||(sc.banner&&NOW-sc.banner.t0<1800)||!!sc.band);cx.drawImage(CROWD[loud&&Math.floor(NOW/170)%2?1:0],sx,0,W*S,22*S,0,0,W,22)}
let VIG=null;
function vignette(){if(!VIG){VIG=cx.createRadialGradient(W/2,H/2,H*.45,W/2,H/2,W*.62);VIG.addColorStop(0,'rgba(0,0,0,0)');VIG.addColorStop(1,'rgba(0,0,0,.28)')}cx.fillStyle=VIG;cx.fillRect(0,0,W,H)}
function drawBall(sc,ox){const b=sc.ball,bx=b.x+ox,by=b.y-12-b.z;
 if(b.z>1){cx.fillStyle='rgba(0,0,0,.3)';cx.beginPath();cx.ellipse(bx,b.y,2.6,1,0,0,7);cx.fill()}
 cx.save();cx.translate(bx,by);if(b.fly)cx.rotate((NOW/70)%6.283);
 cx.beginPath();cx.ellipse(0,0,3.3,2.1,0,0,7);cx.fillStyle='#6e3410';cx.fill();cx.lineWidth=.45;cx.strokeStyle='#1d0c03';cx.stroke();
 cx.beginPath();cx.ellipse(-.4,-.5,2.2,1,0,0,7);cx.fillStyle='#9a5524';cx.fill();
 cx.fillStyle='#f4f4f4';cx.fillRect(-1.2,-.2,2.4,.4);for(let i=-1;i<=1;i++)cx.fillRect(i*.8-.15,-.6,.3,1.2);cx.restore()}
function drawBanner(sc){const b=sc.banner;if(!b)return;const age=NOW-b.t0;if(age>=1800||(age<600&&Math.floor(age/120)%2))return;
 cx.font='16px "Press Start 2P",monospace';cx.textAlign='center';cx.textBaseline='middle';const y=78,sc2=Math.min((W-14)/cx.measureText(b.t).width,age<200?1+(200-age)/600:1);
 cx.save();cx.translate(W/2,y);cx.scale(sc2,sc2);cx.fillStyle='rgba(0,0,0,.55)';cx.fillText(b.t,2,2.4);cx.lineWidth=4;cx.lineJoin='round';cx.strokeStyle='#0a0a0a';cx.strokeText(b.t,0,0);
 const gr=cx.createLinearGradient(0,-8,0,8);gr.addColorStop(0,'#ffffff');gr.addColorStop(.45,b.c);gr.addColorStop(1,dk(b.c,.35));cx.fillStyle=gr;cx.fillText(b.t,0,0);cx.restore()}
let NOW=performance.now(),cam=0,scene=null,fx=[],G=null,SEA=null;

function makeScene(o){const sc={...o,actors:[],mode:'pre',banner:null},{d,x0}=o,kick=o.type==='kick';
 const NUMS={ol:[50,79],qb:[1,19],rb:[20,45],wr:[80,89],dl:[90,99],lb:[40,59],cb:[20,39],s:[20,49]};
 const cnt={},hsh=t=>[...t].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
 // Jersey numbers fit the position and stay the same for a team from play to play
 const A=(k,role,x,y,face)=>{const nr=NUMS[role]||[1,99],i=cnt[k.j+role]=(cnt[k.j+role]||0)+1,a={k,role,sx:x,sy:y,x,y,lx:x,ly:y,face,down:0,skin:SK[(hsh(k.j+role)+i*3)%SK.length],num:nr[0]+(hsh(k.h+k.j+role)+i*7)%(nr[1]-nr[0]+1),tw:null};sc.actors.push(a);return a};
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
 const n=+(/^\+(\d+)/.exec(t)||[])[1];crowdReact(t,c,n)}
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
  cam+=(clamp(b.x+(sc.mode==='live'?(sc.d||0)*W*.13:0)-W/2,0,960-W)-cam)*.12}
 if(G&&G.cur&&!G.cur.done){const c=G.cur,t=(NOW-c.t0)/c.lim,k=$('#ck');if(k){k.style.width=clamp((1-t)*100,0,100)+'%';k.classList.toggle('low',t>.75)}if(t>=1)finish(false,null,true)}
 if(typeof HG!=='undefined'&&HG&&HG.cur&&!HG.cur.done){const c=HG.cur,t=(NOW-c.t0)/c.lim,k=$('#ck');if(k){k.style.width=clamp((1-t)*100,0,100)+'%';k.classList.toggle('low',t>.75)}if(t>=1)h2Answer(null,null)}
 fx=fx.filter(p=>p.l-->0);for(const p of fx){p.vy+=.08;p.x+=p.vx;p.y+=p.vy}
}
function draw(){const sc=scene,ox=-Math.round(cam);cx.fillStyle='#111';cx.fillRect(0,0,W,H);
 if(typeof broadcast!=="undefined"&&broadcast.draw(sc))return;
 drawStadium(sc,ox);cx.font='8px "Press Start 2P",monospace';cx.textAlign='center';cx.textBaseline='middle';
 if(sc){if(sc.los!=null){cx.fillStyle='rgba(60,140,255,.3)';cx.fillRect(ox+sc.los-1,FY0,3,FY1-FY0);cx.fillStyle='rgba(90,170,255,.95)';cx.fillRect(ox+sc.los,FY0,1,FY1-FY0)}if(sc.fd!=null&&sc.fd<=wx(100)){cx.fillStyle='rgba(255,220,40,.3)';cx.fillRect(ox+sc.fd-1,FY0,3,FY1-FY0);cx.fillStyle='rgba(255,228,60,.98)';cx.fillRect(ox+sc.fd,FY0,1,FY1-FY0)}
  if(typeof gdField==='function')gdField(sc,ox);
  const fr_=Math.floor(NOW/110)%2;
  for(const a of [...sc.actors].sort((p,q)=>p.y-q.y)){let yo=0,xo=0,face=a.face;
   if(a.celeb){const t=(NOW-a.celeb.t0)/1000;if(t>1.8)a.celeb=null;else if(a.celeb.k==='jump')yo=-Math.round(Math.abs(Math.sin(t*9))*10);else if(a.celeb.k==='spin')face=Math.sin(t*25)>0?1:-1;else{xo=Math.round(Math.sin(t*30)*1.5);yo=-2}}
   const s=sprite(a.k,a.skin,a.mv||(a.celeb&&a.celeb.k==='flex')?fr_:0,a.av,a.av?a.av.num:a.num,face<0&&!a.down),x=Math.round(a.x)+ox+xo,y=Math.round(a.y)+yo;
   cx.fillStyle='rgba(8,39,18,.53)';
   cx.beginPath();cx.ellipse(x-4,y+1,11,2.8,-.18,0,7);cx.fill();
   if(sc.ball.carrier===a && !sc.silent && !a.down && sc.mode!=='out'){
     cx.beginPath();cx.moveTo(x-4,y-36);cx.lineTo(x+4,y-36);cx.lineTo(x,y-30);cx.closePath();
     cx.fillStyle='#ff640d';cx.strokeStyle='#172218';cx.lineWidth=.7;cx.fill();cx.stroke();
   }
   if(a.down){cx.save();cx.translate(x,y-8);cx.rotate(a.face*Math.PI/2);cx.drawImage(s,-9,-14,18,28);cx.restore()}
   else {
     cx.save();cx.translate(x,y);cx.scale(face<0?-1:1,1);
     if(a.mv)cx.transform(1,0,-.15,1,0,0);
     cx.drawImage(s,-9,-27,18,28);cx.restore();
   }}
  drawBall(sc,ox);
  if(typeof gdTop==='function')gdTop(sc,ox);
  drawBanner(sc)}
 for(const p of fx){cx.fillStyle=p.c;cx.fillRect(p.x,p.y,1.6,1.6)}
 vignette()}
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
muted=ls("bg-muted",false);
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
 $('#hS1').textContent=G.me;$('#hS2').textContent=G.them;$('#hQ').textContent=G.until?studyClock(G.until):G.q>G.len0?'OT':`Q${G.q}`;
 $('#hD').textContent=G.phase==='off'?`${ord(G.down)} & ${G.fd>=100?'GOAL':G.fd-G.ball} · ${spot(G.ball)}`:G.phase==='def'?`DEFENSE ${G.dq}/3`:G.phase==='pat'?'EXTRA PT':G.phase==='toss'?'COIN TOSS':G.phase==='kr'?'OPENING KICKOFF':'FINAL'}
const ord=n=>['','1ST','2ND','3RD','4TH'][n]||'4TH',spot=y=>y<50?`OWN ${y}`:y===50?'50':`OPP ${100-y}`;
const hm=t=>`<span class="hm" style="background:${t.p}"></span>`;
document.documentElement.style.setProperty('--team',SEA?TM[SEA.team].p:'#9e1b32');


/* ---------- shared: actions, server calls, toasts ---------- */
// Buttons say what they do with data-a="name"; each part of the app adds its handlers to ACT
const ACT={};
// Talks to the server. Sends the player's and commissioner's keys in headers, never in the address.
async function api(path,body){const h=typeof authHeader==='function'?await authHeader():{};if(typeof LME!=='undefined'&&LME){h['X-Player-Token']=LME.token;if(LME.admin)h['X-Admin-Token']=LME.admin}
 if(body)h['Content-Type']='application/json';
 let r;try{r=await fetch(path,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined})}catch(e){throw new Error('Could not reach the server. Check your internet.')}
 const j=await r.json().catch(()=>({error:'Could not reach the server'}));if(!r.ok)throw new Error(j.error||'Something went wrong');return j}
let toastT=0;function toast(html,ms=2600){const t=$('#toast');if(!t)return;t.innerHTML=html;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true},ms)}
function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type})),l=document.createElement('a');l.href=u;l.download=name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
const pad=n=>String(n).padStart(2,'0');

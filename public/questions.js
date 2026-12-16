/* Blitz Grade question bank. Works in the browser (window.QB) and in Node (require).
   To add a subject: add an entry to SUBJECTS with its own generators and tiers. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.QB=factory()})(typeof self!=='undefined'?self:this,function(){
const R=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const gcd=(a,b)=>{while(b)[a,b]=[b,a%b];return a},red=(n,d)=>{const g=gcd(n,d);return[n/g,d/g]};
const fr=(n,d)=>`<span class="fr"><b>${n}</b><i>${d}</i></span>`,dec=p=>String(+(p/100).toFixed(4)),pct=p=>`${+(+p).toFixed(2)}%`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ---------- questions ---------- */
const V=[['Product','The result of multiplying numbers'],['Sum','The total when numbers are added together'],['Difference','The result of subtracting one number from another'],['Quotient','The answer to a division problem'],['Dividend','The number being divided'],['Divisor','The number you divide by'],['Factor','A number that divides evenly into another number'],['Multiples','Numbers like 10, 20, 30, 40 (what you get multiplying a number by 1, 2, 3…)'],['Prime factorization','Writing a whole number as a product of only prime numbers'],['Prime number','A number greater than 1 with exactly two factors: 1 and itself'],['Composite number','A number with more than two factors'],['Squared','A number multiplied by itself'],['Cubed','A number multiplied by itself three times (the third power)'],['Base','In an exponent problem, the number that gets multiplied by itself'],['Exponent','Tells how many times the base is multiplied by itself'],['Integers','Whole numbers that can be positive, negative, or zero'],['Number line','A picture of numbers in order along a line'],['Inequality','A statement comparing two amounts that are not equal, using < or >'],['Positive number','Any number greater than zero'],['Negative number','Any number less than zero'],['Opposite','The number the same distance from zero, but on the other side'],['Absolute value','How far a number is from zero, no matter which direction'],['Tick mark','A small line on a number line marking evenly spaced spots'],['Interval','The space between two numbers on a number line, shown by tick marks'],['Mixed number','A whole number and a fraction together, like 4 ½'],['Improper fraction','A fraction whose numerator is bigger than (or equal to) its denominator'],['Origin','Zero on a number line'],['Point','An exact location or position in space'],['Vertical','Up and down'],['Horizontal','Side to side'],['Numerator','The top number of a fraction: how many equal parts are counted'],['Denominator','The bottom number of a fraction: how many parts make the whole'],['Reciprocal','A fraction flipped upside down; a fraction times its reciprocal equals 1'],['Probability','How likely an event is to happen'],['Simplify','Divide the numerator and denominator by their greatest common factor'],['Ratio','A comparison of two or more quantities'],['Percent','Per hundred'],['Perfect square','The square of a whole number, like 9 = 3 × 3'],['Perfect cube','The cube of a whole number, like 8 = 2 × 2 × 2'],['Unit rate','A ratio comparing a quantity to one unit of another, like 60 miles per 1 hour']];
const CAT={bench:'Big six %',vocab:'Vocabulary',d2p:'Decimal → %',p2d:'% → decimal',p2f:'% → fraction',f2p:'Fraction → %',mixed:'Mixed # → %',simp:'Simplify',compare:'Compare < >',order:'Order it'};
const POOL={easy:['bench','vocab'],med:['d2p','p2d','p2f','compare'],hard:['f2p','mixed','simp','order']};POOL.any=[...POOL.easy,...POOL.med,...POOL.hard];
function mc(cat,prompt,show,correct,wrongs,why){const seen=new Set([correct]),w=[];for(const x of wrongs)if(x!=null&&!seen.has(x)){seen.add(x);w.push(x)}const ch=shuffle([correct,...w.slice(0,3)]);return{cat,kind:'mc',prompt,show,choices:ch,ans:ch.indexOf(correct),why}}
function fracFor(p){const ds=[2,4,5,8,10,20,25,40,50,60,100].filter(d=>p*d%100===0&&p*d/100>=1),d=pick(ds.length?ds:[100]),n=p*d/100;return{h:fr(n,d),t:`${n}/${d}`}}
function val(p,f){if(f==='p')return{p,h:pct(p)};if(f==='d'){let s=dec(p);if(Math.random()<.4&&s.startsWith('0.'))s=s.slice(1);return{p,h:s}}return{p,...fracFor(p)}}
const Wd=(q,w)=>(q.w=w,q);
const G_={
 bench(){const B=[[50,1,2,'0.5'],[25,1,4,'0.25'],[75,3,4,'0.75'],[20,1,5,'0.2'],[10,1,10,'0.1'],[33.3,1,3,'0.333…']],F=['p','f','d'],a=pick(F),b=pick(F.filter(x=>x!==a));
  const sh=(x,k)=>k==='p'?x[0]+'%':k==='f'?fr(x[1],x[2]):x[3],nm={p:'a percent',f:'a fraction',d:'a decimal'},c=pick(B);
  return Wd(mc('bench',`Write this as ${nm[b]}`,sh(c,a),sh(c,b),shuffle(B.filter(x=>x!==c)).map(x=>sh(x,b)),`${c[0]}% = ${fr(c[1],c[2])} = ${c[3]}. One of the big six: memorize it.`),{c})},
 vocab(){const i=R(0,V.length-1),[t,d]=V[i],o=shuffle(V.filter((_,j)=>j!==i)).slice(0,3),why=`<b>${t}:</b> ${d}.`;
  if(Math.random()<.5)return Wd(mc('vocab','Which word matches this?',`<span class="def">${d}</span>`,t,o.map(x=>x[0]),why),{t,d});
  const q=mc('vocab','What does this word mean?',`<span class="term">${t}</span>`,d,o.map(x=>x[1]),why);q.txt=1;return Wd(q,{t,d})},
 d2p(){const h=Math.random()<.35?pick([85,76,125,545]):pick([R(11,99),R(101,650),R(1,9)*10,R(1,9)]);
  return Wd(mc('d2p','Write this decimal as a percent',dec(h),pct(h),[pct(h/10),pct(h*10),pct(h/100)],`Slide the decimal point 2 places right (× 100): ${dec(h)} → ${pct(h)}.`),{h})},
 p2d(){const h=Math.random()<.35?pick([13,126,8,50]):pick([R(11,99),R(101,300),R(1,9)]);
  return Wd(mc('p2d','Write this percent as a decimal',pct(h),dec(h),[dec(h*10),dec(h/10),String(h)],`Slide the decimal point 2 places left (÷ 100): ${pct(h)} → ${dec(h)}.${h<10?' The 0 after the point holds the tenths place.':''}`),{h})},
 p2f(){let p=Math.random()<.35?pick([82,145,19,28]):R(1,199);if(p%100===0)p+=7;const[n,d]=red(p,100),rv=+String(p).split('').reverse().join('');
  const w=[[p,10],[p,1000],[100,p],[rv,100],[p+10,100]].filter(([a,b])=>a*100!==p*b).map(([a,b])=>fr(...red(a,b)));
  return Wd(mc('p2f','Write this percent as a fraction',pct(p),fr(n,d),w,`${p}% means ${p} out of 100 → ${fr(p,100)}${d!==100?` → divide top and bottom by ${100/d} → ${fr(n,d)}`:''}.`),{p})},
 simp(){let p;if(Math.random()<.35)p=pick([65,125,92]);else do p=R(2,199);while(p%100===0||gcd(p,100)===1);
  const g=gcd(p,100),[n,d]=red(p,100);let f=2;while(g%f)f++;const w=[fr(p,100)];if(f<g)w.push(fr(p/f,100/f));w.push(fr(...red(p,10)),fr(...red(p+5,100)));
  return Wd(mc('simp','Write as a fraction in simplest form',pct(p),fr(n,d),shuffle(w),`${p}% = ${fr(p,100)}. The greatest common factor of ${p} and 100 is ${g}, so divide both by ${g} → ${fr(n,d)}. ${fr(p,100)} is equal, but not simplified.`),{p})},
 f2p(){let n,d,p;if(Math.random()<.35)[n,d]=pick([[65,500],[14,25],[13,50],[81,450]]);else{d=pick([2,4,5,10,20,25,50,200,250,500]);const ok=[];for(let x=1;x<=150;x++)if(x*d%100===0)ok.push(x);p=pick(ok);n=p*d/100}
  p=n*100/d;return Wd(mc('f2p','Write this fraction as a percent',fr(n,d),pct(p),[n!==p?pct(n):null,pct(p*10),pct(p/10),p<100?pct(100-p):null,pct(p+R(1,9))],`${n} ÷ ${d} = ${dec(p)}, then × 100 → ${pct(p)}.`),{n,d,p})},
 mixed(){let w,n,d;if(Math.random()<.35)[w,n,d]=pick([[7,1,2],[3,3,4],[8,2,25]]);else{w=R(1,9);d=pick([2,4,5,10,20,25]);do n=R(1,d-1);while(gcd(n,d)>1)}
  const f=n*100/d,p=w*100+f;return Wd(mc('mixed','Write this mixed number as a percent',`${w}${fr(n,d)}`,pct(p),[pct(w*100+n),pct(f),pct(w+f/100),pct(p/10)],`Each whole is 100%, so ${w} = ${w*100}%. Then ${fr(n,d)} = ${f}%. Add them: ${pct(p)}.`),{w,n,d,f})},
 compare(){let a,b;if(Math.random()<.3)[a,b]=pick([[{p:70,h:'.7'},{p:65,h:fr(65,100)}],[{p:25,h:'.25'},{p:30,h:'30%'}],[{p:40,h:fr(24,60)},{p:60,h:'60%'}]]);
  else{const p=R(5,120),q=Math.random()<.15?p:Math.max(1,p+pick([-1,1])*R(1,15)),F=shuffle(['p','d','f']);a=val(p,F[0]);b=val(q,F[1])}
  const s=a.p<b.p?'<':a.p>b.p?'>':'=',e={'<':'&lt;','>':'&gt;','=':'='}[s];
  return{cat:'compare',kind:'cmp',prompt:'Which sign goes in the blank?',a,b,ans:s,w:{},why:`Make both percents: ${a.h} = ${pct(a.p)} and ${b.h} = ${pct(b.p)}. So ${a.h} ${e} ${b.h}.`}},
 order(){let it;if(Math.random()<.3)it=[{p:80,h:'.8'},{p:75,h:fr(3,4)},{p:81,h:'.81'},{p:960,h:'9.6'},{p:78,h:'78%'},{p:3,h:'3%'}];
  else{const s=new Set(),base=R(15,85);while(s.size<5){const p=Math.random()<.75?base+R(-12,12):pick([R(1,9),R(101,400)]);if(p>0)s.add(p)}it=[...s].map(p=>val(p,pick(['p','d','f'])))}
  it=shuffle(it);const ans=it.map((_,i)=>i).sort((x,y)=>it[x].p-it[y].p);
  return{cat:'order',kind:'ord',prompt:'Tap them in order from least to greatest',items:it,ans,w:{},why:'As percents: '+ans.map(i=>it[i].h===pct(it[i].p)?it[i].h:`${it[i].h} (${pct(it[i].p)})`).join(' &lt; ')}}
};


const SUBJECTS={math:{name:'Math',tiers:POOL,gen:G_}};
/* ---- study packs: questions made from uploaded material ----
   pack = {id, subject, title, items:[...]}; item types:
   {type:'term', t, d}                       term and definition
   {type:'mc', q, a, wrong:[...]}            multiple choice
   {type:'tf', s, a:true|false}              true or false
   {type:'order', prompt, items:[...]}       items in the correct order
   every item may have diff ('easy'|'med'|'hard'), why (one line) and steps (short lines) */
const TYPES={term:'terms',mc:'questions',tf:'true or false',order:'put in order'};
function okItem(it){if(!it||typeof it!=='object')return false;const s=x=>typeof x==='string'&&x.trim().length>0;
 if(it.type==='term')return s(it.t)&&s(it.d);if(it.type==='mc')return s(it.q)&&s(it.a)&&Array.isArray(it.wrong)&&it.wrong.filter(s).length>=1;
 if(it.type==='tf')return s(it.s)&&typeof it.a==='boolean';if(it.type==='order')return s(it.prompt)&&Array.isArray(it.items)&&it.items.filter(s).length>=2;return false}
const byTier=(arr,tier)=>{const m=arr.filter(x=>(x.diff||'med')===tier);return pick(m.length?m:arr)};
const wk=(it,extra)=>Object.assign({pk:1,steps:(it.steps||[]).slice(0,4).map(esc),why:it.why?esc(it.why):''},extra||{});
function addPack(pk){if(!pk||!pk.id)return null;const id='pack:'+pk.id,base='pk_'+pk.id,by={term:[],mc:[],tf:[],order:[]};
 (pk.items||[]).filter(okItem).forEach(it=>by[it.type].push(it));const subj=esc(pk.subject||'Study'),gen={};
 const why=(it,fallback)=>it.why?esc(it.why):fallback;
 if(by.term.length>=2){const c=base+'_term';CAT[c]=`${pk.subject||'Study'}: terms`;gen[c]=tier=>{const it=byTier(by.term,tier),o=shuffle(by.term.filter(x=>x!==it)).slice(0,3);
  const w=wk(it,{t:esc(it.t),d:esc(it.d)}),y=`<b>${esc(it.t)}:</b> ${esc(it.d)}`;
  if(Math.random()<.5){const q=mc(c,'Which word matches this?',`<span class="def">${esc(it.d)}</span>`,esc(it.t),o.map(x=>esc(x.t)),why(it,y));q.w=w;return q}
  const q=mc(c,'What does this mean?',`<span class="term">${esc(it.t)}</span>`,esc(it.d),o.map(x=>esc(x.d)),why(it,y));q.txt=1;q.w=w;return q}}
 if(by.mc.length){const c=base+'_mc';CAT[c]=`${pk.subject||'Study'}: questions`;gen[c]=tier=>{const it=byTier(by.mc,tier);const q=mc(c,esc(it.q),'',esc(it.a),it.wrong.slice(0,3).map(esc),why(it,`The answer is <b>${esc(it.a)}</b>.`));q.txt=1;q.w=wk(it);return q}}
 if(by.tf.length){const c=base+'_tf';CAT[c]=`${pk.subject||'Study'}: true or false`;gen[c]=tier=>{const it=byTier(by.tf,tier);const ch=['True','False'],q={cat:c,kind:'mc',prompt:'True or false?',show:`<span class="def">${esc(it.s)}</span>`,choices:ch,ans:it.a?0:1,why:why(it,`It is <b>${it.a?'true':'false'}</b>.`)};q.w=wk(it);return q}}
 if(by.order.length){const c=base+'_order';CAT[c]=`${pk.subject||'Study'}: put in order`;gen[c]=tier=>{const it=byTier(by.order,tier),its=it.items.slice(0,6).map((h,i)=>({h:esc(h),p:i}));const sh=shuffle(its),ans=sh.map((_,i)=>i).sort((x,y)=>sh[x].p-sh[y].p);
  return{cat:c,kind:'ord',prompt:esc(it.prompt)+' (first to last)',items:sh,ans,why:why(it,'Correct order: '+its.map(x=>x.h).join(' → ')),w:wk(it,{order:1})}}}
 const cats=Object.keys(gen);if(!cats.length)return null;const has=t=>cats.filter(c=>c.endsWith(t));
 const tiers={easy:[...has('_term'),...has('_tf'),...has('_mc')],med:[...has('_mc'),...has('_term'),...has('_tf'),...has('_order')],hard:[...has('_order'),...has('_mc'),...has('_term')]};
 for(const k in tiers)if(!tiers[k].length)tiers[k]=cats;tiers.any=cats;
 SUBJECTS[id]={name:`${pk.subject||'Study'}${pk.title?' · '+pk.title:''}`,tiers,gen,count:(pk.items||[]).length};return id}
// Turn pasted lines like "Product - the result of multiplying" into a pack (no AI needed)
function parseText(text){const items=[];for(let line of String(text||'').split(/\r?\n/)){line=line.replace(/^\s*(\d+[.)]|[-*•])\s*/,'').trim();if(!line)continue;
 const m=line.match(/^(.{1,60}?)\s*(?:[-–—:=]|\s-\s)\s*(.{3,300})$/);if(m&&!/^\d+$/.test(m[1].trim()))items.push({type:'term',t:m[1].trim(),d:m[2].trim(),diff:'easy'})}return items}
// Make one question for a subject and tier ('easy','med','hard','any'). avoid = last category used.
function make(subject,tier,avoid){const S=SUBJECTS[subject]||SUBJECTS.math,pool=S.tiers[tier]||S.tiers.any;let c,n=0;do c=pick(pool);while(c===avoid&&pool.length>1&&n++<10);const q=S.gen[c](tier);q.subject=subject in SUBJECTS?subject:'math';return q}
function check(q,ans){if(q.kind==='mc')return ans===q.ans;if(q.kind==='cmp')return ans===q.ans;if(q.kind==='ord')return Array.isArray(ans)&&ans.length===q.ans.length&&ans.every((x,k)=>x===q.ans[k]);return false}
// What a player may see before answering (no answer, no values that give it away)
function pub(q){const o={cat:q.cat,kind:q.kind,prompt:q.prompt,show:q.show,txt:q.txt,subject:q.subject};if(q.kind==='mc')o.choices=q.choices;if(q.kind==='cmp'){o.a={h:q.a.h};o.b={h:q.b.h}}if(q.kind==='ord')o.items=q.items.map(x=>({h:x.h}));return o}
return{R,pick,shuffle,gcd,red,fr,dec,pct,esc,V,CAT,POOL,G_,SUBJECTS,make,check,pub,val,fracFor,mc,addPack,okItem,parseText,TYPES};
});

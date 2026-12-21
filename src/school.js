// Single-process pilot. The approved school roster lives outside the web root.
// No public joins, player tokens, student directory, messaging or live sockets.
const { createHash } = require('node:crypto');
const { wrap } = require('./util');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const valid = s => typeof s==='string' && !!s.trim() && s.length<=200;
function check(condition) { if (!condition) throw new Error('Invalid school pilot roster'); }

function prepare(config) {
  const {school,grade,term,expires,classes,round,questions,scope}=config;
  check([school,grade,term,round].every(valid) && Number.isFinite(Date.parse(expires)));
  check(['class','grade'].includes(scope) && Array.isArray(classes) && classes.length);
  check(Array.isArray(questions) && questions.length>0 && questions.length<=100);
  for(const q of questions) {
    check(valid(q.prompt) && Array.isArray(q.choices) && q.choices.length>=2 && q.choices.length<=6);
    check(q.choices.every(valid) && new Set(q.choices).size===q.choices.length);
    check(Number.isInteger(q.answer) && q.answer>=0 && q.answer<q.choices.length);
  }
  const staff=new Set(), students=new Map(), names=new Set();
  for(const c of classes) {
    check(valid(c.name) && !names.has(c.name) && valid(c.teacher));
    names.add(c.name); staff.add(c.teacher);
    if(c.students===undefined)c.students=[]; // students can also join by email invitation (src/classroom.js)
    check(Array.isArray(c.students));
    const seats=new Set();
    for(const student of c.students){
      check(valid(student.uid) && valid(student.seat) && !seats.has(student.seat) && !students.has(student.uid));
      seats.add(student.seat); students.set(student.uid,{c,student});
    }
  }
  for(const id of staff) check(!students.has(id));
  return {students,staff};
}

// Where a seat's invitation and progress are kept. The class planner checks the same record.
const seatKey=({school,grade,term},c,student)=>'pilot:'+hash([school,grade,term,c.name,c.teacher,student.uid,student.seat]);

function pilot(config,store) {
  const {students,staff}=prepare(config);
  const {school,grade,term,round,questions,classes,scope}=config;
  const version=hash([round,questions]);
  const session=require('node:crypto').randomUUID();
  const key=(c,student)=>seatKey(config,c,student);
  const get=async(c,s)=>(await store.get(key(c,s)))||{status:'waiting'};
  const fail=(message,status=403)=>{throw Object.assign(new Error(message),{pilotStatus:status})};
  const denied=()=>fail('Access unavailable. Check with your teacher.');
  async function perform(uid,body){
    if(!uid || !(Date.now()<Date.parse(config.expires)))denied();
    const base={school,grade,term,round,count:questions.length};
    const action=body.action;
    if(staff.has(uid)){
      const own=classes.filter(c=>c.teacher===uid);
      if(action==='invite'||action==='remove'){
        const c=own.find(x=>x.name===body.group);
        const s=c?.students.find(x=>x.seat===body.seat);
        if(!s)denied();
        const entry=await get(c,s);
        if(action==='invite' && entry.status==='active')denied();
        entry.status=action==='invite'?'invited':'removed';
        entry.until=Date.now()+48*3600000;
        await store.set(key(c,s),entry);
      }else if(action!=='view')denied();
      const groups=[];
      for(const c of own){
        const seats=await Promise.all(c.students.map(async s=>{
          const e=await get(c,s);
          return {seat:s.seat,status:e.status==='invited' && Date.now()>=e.until?'expired':e.status};
        }));
        groups.push({name:c.name,seats});
      }
      return {...base,role:'teacher',groups};
    }
    const row=students.get(uid);
    if(!row)denied();
    const {c,student}=row, entry=await get(c,student);
    if(entry.status==='invited' && entry.until>Date.now()){
      if(action==='view')return {...base,role:'invite',group:c.name};
      if(action!=='accept')denied();
      entry.status='active';
      await store.set(key(c,student),entry);
    }else if(entry.status!=='active'||!['view','answer'].includes(action))denied();
    const progress=entry.version===version?entry:{status:'active',version,index:0,right:0};
    const view={...base,role:'student',group:c.name};
    if(action==='answer'){
      const q=questions[progress.index];
      if(!q || body.version!==session || body.index!==progress.index ||
         !Number.isInteger(body.choice)||body.choice<0||body.choice>=q.choices.length)
        fail('This play has changed. Refresh to continue.',409);
      view.feedback={correct:q.answer===body.choice,answer:q.choices[q.answer]};
      if(view.feedback.correct)progress.right++;
      progress.index++;
      await store.set(key(c,student),progress);
    }
    const {index,right}=progress;
    if(index<questions.length){
      const {prompt,choices}=questions[index];
      return {...view,index,right,version:session,prompt,choices};
    }
    // Show only rounded team scores, once every participating class meets the minimum.
    const teams=scope==='grade'?classes:[c];
    const scores=await Promise.all(teams.map(async group=>{
      const entries=await Promise.all(group.students.map(s=>get(group,s)));
      const done=entries.filter(e=>e.status==='active'&&e.version===version&&e.index===questions.length);
      if(done.length<5)return null;
      return {name:group.name,percent:Math.round(100*done.reduce((sum,e)=>sum+e.right,0)/(done.length*questions.length))};
    }));
    return {...view,index,right,scores:scores.every(Boolean)?scores:[]};
  }
  // Serialize invites, removals and answers so duplicate taps cannot score twice.
  let queue=Promise.resolve();
  return (uid,body)=>{
    const result=queue.then(()=>perform(uid,body));
    queue=result.catch(()=>{});
    return result;
  };
}

function mount(ctx,config){
  const transact=pilot(config,ctx.store);
  ctx.app.post('/api/school',wrap(async(req,res)=>{
    res.set('Cache-Control','no-store');
    try {res.json(await transact(ctx.userOf(req),req.body||{}))}
    catch(e){if(!e.pilotStatus)throw e;ctx.bad(res,e.message,e.pilotStatus)}
  }));
}
module.exports={pilot,mount,prepare,seatKey,hash};

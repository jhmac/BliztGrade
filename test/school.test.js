const test=require('node:test');
const assert=require('node:assert/strict');
const {pilot}=require('../src/school');
const fixture=()=>structuredClone(require('../docs/school.example.json'));
const store=()=>{const m=new Map();return {get:k=>structuredClone(m.get(k)),set:(k,v)=>m.set(k,structuredClone(v))}};
const view={action:'view'},accept={action:'accept'};
const invite={action:'invite',group:'Green',seat:'Desk 01'};
const staff='demo_staff', student='demo_student_01';
function setup(){
  const config=fixture();
  config.expires=new Date(Date.now()+100000).toISOString();
  return config;
}
test('teacher approval is bound to one roster account and can be withdrawn',async()=>{
  const run=pilot(setup(),store());
  for(const id of [null,'visitor',student])await assert.rejects(run(id,view));
  await assert.rejects(run(student,invite));
  await run(staff,invite);
  await assert.rejects(run('demo_student_02',accept));
  const r=await run(student,accept);
  assert.equal(r.role,'student');
  assert.equal(r.groups,undefined);
  assert.equal(r.answer,undefined);
  await assert.rejects(run(student,accept));
  await assert.rejects(run(staff,{action:'answer'}));
  await run(staff,{...invite,action:'remove'});
  await assert.rejects(run(student,view));
});
test('changing school, grade, teacher or term requires fresh approval',async()=>{
  const config=setup(),s=store(),run=pilot(config,s);
  await run(staff,invite);
  await run(student,accept);
  for(const field of ['school','grade','term'])await assert.rejects(pilot({...config,[field]:'different'},s)(student,view));
  config.classes[0].teacher='new_teacher';
  await assert.rejects(pilot(config,s)(student,view));
  assert.throws(()=>pilot({...config,classes:[{...config.classes[0],teacher:student}]},s));
  await assert.rejects(pilot({...config,expires:'2000-01-01'},s)(staff,view));
});
test('one scored attempt per question, no small group scores',async()=>{
  const run=pilot(setup(),store());
  await run(staff,invite);
  const {version}=await run(student,accept);
  const submit=index=>run(student,{action:'answer',version,index,choice:1});
  const results=await Promise.allSettled([submit(0),submit(0)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  await submit(1);
  const end=await submit(2);
  assert.equal(end.right,1);
  assert.deepEqual(end.scores,[]);
});
test('grade compares only rostered groups, each teacher controls just their own seats',async()=>{
  const config=setup();
  config.scope='grade';
  const other=structuredClone(config.classes[0]);
  other.name='Blue';other.teacher='blue_staff';
  other.students.forEach(s=>s.uid+='blue');
  config.classes.push(other);
  const run=pilot(config,store());
  await assert.rejects(run(other.teacher,invite));
  for(const c of config.classes)for(const s of c.students){
    await run(c.teacher,{action:'invite',group:c.name,seat:s.seat});
    const {version}=await run(s.uid,accept);
    for(const [index,q] of config.questions.entries())await run(s.uid,{action:'answer',version,index,choice:q.answer});
  }
  assert.deepEqual((await run(student,view)).scores,[{name:'Green',percent:100},{name:'Blue',percent:100}]);
});

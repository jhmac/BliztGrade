"""The 24 players as painted athletes: uniform, hair, a few pieces of gear. Rival crews share a uniform."""
from poses import *
K=lambda a,b,shoe,n,w,**k: dict(a=a,b=b,s=a,shoe=shoe,n=n,w=w,**k)
HALL=('#0e5c4a','#ffc94a','#ffc94a'); PIG=('#2c2466','#9ff5e0','#ff5fa8'); GULL=('#ee7a12','#fff4d8','#f3efe2'); PLOW=('#5c1a42','#e9f3fb','#7fc4ff')
KIT=dict(zuri=K('#12899a','#f6f1e4','#f0641f','3','RAPID'),juno=K('#a5142a','#f7cf68','#e02a36','14','HUM'),amara=K('#cfe3f2','#1b3f86','#1c86d8','21','LOOP'),
 tater=K('#33323e','#ff9a2e','#ff9a2e','55','NOPE'),nana=K('#7b2fb0','#ffd25a','#ffffff','61','SINCE'),books=K('#1f5fa8','#ffe08a','#ffe08a','31','PI'),
 pogo=K('#f0503a','#ffe08a','#ffd25a','11','UP'),mika=K('#2246c9','#8fe6f0','#f4f1ea','8','FAR'),cricket=K('#8fc41e','#3a1a78','#3a1a78','2','MINE'),
 moss=K('#c2561f','#f6e4b8','#5d6b35','42','LATER'),rizo=K('#6a35f0','#5ff0e0','#ff4fa0','12','SIDE B'),fig=K('#e0a01e','#26335a','#26335a','10','QED'),
 sash=K(*HALL,'4','HALL'),pike=K(*HALL,'50','HALL'),hallie=K(*HALL,'16','HALL'),coo=K(*PIG,'9','COO'),ledge=K(*PIG,'44','COO'),feather=K(*PIG,'1','COO'),
 salty=K(*GULL,'22','FRY'),beak=K(*GULL,'33','FRY'),dune=K(*GULL,'7','FRY'),flurry=K(*PLOW,'30','PLOW'),drift=K(*PLOW,'99','PLOW'),slush=K(*PLOW,'13','PLOW'))
OV=dict(zuri=dict(),juno=dict(wear={'wrist':1}),amara=dict(wear={'wrist':1}),tater=dict(wear={'wrist':1}),nana=dict(wear={'wrist':1}),books=dict(glasses='#14121c'),pogo=dict(wear={'knee':1}),mika=dict(),
 cricket=dict(),moss=dict(),rizo=dict(wear={'knee':1}),fig=dict(),sash=dict(wear={'wrist':1}),pike=dict(wear={'wrist':1}),hallie=dict(),coo=dict(wear={'wrist':1}),ledge=dict(hair='crop',hc='#3a2a22'),feather=dict(wear={'knee':1}),
 salty=dict(hair='tousle'),beak=dict(wear={'wrist':1}),dune=dict(),flurry=dict(wear={'wrist':1}),drift=dict(wear={'wrist':1}),slush=dict(wear={'knee':1}))
for k_,v_ in face_v2.SKIN_.items(): B.CAST[k_]['skin']=v_
def member(id):
    k=B.CAST[id]
    for q in('phones','hood','hat'): k.pop(q,None)
    if id not in('books','nana'): k.pop('glasses',None)
    o=dict(OV[id]); w=o.pop('wear',{}); m=dict(k.get('mouth',{})); m.update(dict(t='closed',up=.35)); return spec(id,wear=w,mouth=m,**o)
ALL=list(KIT)

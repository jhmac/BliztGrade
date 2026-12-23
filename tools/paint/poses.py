from athl import *
def mir(p):
    o={}
    for k,v in p.items():
        k2=k if k in('hp','hr','cr','nr','hair') else (k[:-1]+{'R':'L','L':'R'}[k[-1]] if k[-1] in'LR' else k)
        o[k2]=(-v[0],v[1],v[2]) if k in('hp','hair') or (k2!=k and k[0] not in 'ty') else (v[0],-v[1],-v[2]) if k in('hr','cr','nr') else (-v if k[0]=='y' else v)
    return o
# weight thrown forward, right foot landing, left leg kicked back, ball low on the left hand
drive=dict(hp=(0,3.42,0),hr=(.16,-.28,.05),cr=(.40,.30,-.10),nr=(.30,-.25,.04),hL=(1.45,3.25,1.05),wL=(.1,-1,.05),dL=(.25,-.25,1),eL=(1,.1,-.5),hR=(-1.35,4.05,.35),eR=(-.7,-.35,-1),wR=(.2,-.6,.7),fR=(-.10,.62,1.15),kR=(-.12,.1,1),tR=.05,yR=-.1,fL=(.34,1.75,-1.45),kL=(.12,-.1,1),tL=1.25,hair=(0,0,-.8))
# off the floor, ball cocked back over the head
dunk=dict(hp=(0,3.6,0),hr=(.02,.35,.10),cr=(-.05,-.20,.16),nr=(.42,.18,-.05),hR=(-.95,7.35,.35),wR=(.1,-.6,.8),dR=(.1,.8,.55),eR=(-1,.1,.3),hL=(1.35,3.95,1.15),eL=(.8,-.7,-.4),wL=(0,-1,.2),dL=(.8,-.1,.6),fL=(.62,1.55,.75),kL=(.55,.15,1),tL=.75,fR=(-.42,.55,-.95),kR=(-.25,.0,1),tR=1.1,hair=(0,.0,-.7))
# chasing the play, long arm stretched up for the block
chase=dict(hp=(0,3.45,0),hr=(.10,.30,-.06),cr=(.10,.05,-.22),nr=(.05,.50,.0),hR=(-1.35,6.95,.75),eR=(-1,0,-.2),wR=(-.2,-.2,1),dR=(-.15,1,.1),hL=(1.30,3.55,-.35),eL=(.9,-.1,-.9),wL=(-.6,-.5,.3),fL=(.16,.55,1.05),kL=(.15,.1,1),tL=.10,fR=(-.36,1.45,-1.45),kR=(-.12,-.1,1),tR=1.2,hair=(0,0,-.7))
# reaching for the steal
swipe=dict(hp=(0,3.15,0),hr=(.20,-.25,.04),cr=(.48,-.45,.06),nr=(.02,-.22,0),hR=(-1.75,3.65,1.35),eR=(-.8,-.2,-.8),wR=(.3,-.3,1),dR=(-.75,.1,.65),hL=(1.50,3.9,-.10),eL=(.6,-.3,-1),wL=(0,-1,.3),fL=(.45,.45,1.05),kL=(.3,.1,1),tL=.05,yL=.15,fR=(-.40,.95,-1.55),kR=(-.2,0,1),tR=1.05,hair=(0,0,-.7))
KJ=dict(a='#a5142a',b='#f7cf68',s='#a5142a',shoe='#e02a36',n='14',w='HUM'); KZ=dict(a='#12899a',b='#f6f1e4',s='#12899a',shoe='#f0641f',n='3',w='RAPID'); KD=dict(a='#ee7a12',b='#fff4d8',s='#ee7a12',shoe='#f3efe2',n='7',w='TIDE'); KR=dict(a='#cfe3f2',b='#1b3f86',s='#cfe3f2',shoe='#1c86d8',n='21',w='LOOP')

FACES=dict(zuri=dict(cut=.12,liner=0,brow={'a':.02,'h':.15,'t':.85,'arch':.55},mouth={'t':'closed','w':.95,'up':.25}),juno=dict(cut=.2,scar=0,brow={'a':.05,'h':.1,'t':.95,'arch':.4}),dune=dict(cut=.2,mouth={'t':'closed','w':.9,'up':.15}),amara=dict(cut=.12,mole=None,mouth={'t':'closed','w':.9,'up':.15}))
def cast_(id,**w):
    f=dict(FACES[id]); k=B.CAST[id]
    if f.get('mole',1) is None: f.pop('mole'); k.pop('mole',None)
    return spec(id,wear=w,**f)

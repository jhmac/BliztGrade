"""Every move in the game as key poses. Local space: the player faces +z, sizes are for hips 3.6 high, then fitted to each body."""
from team import *; from play import run,lerp,keys,sig
YR,YL=.92,-.92; BR=.43
STAND=dict(hp=(0,3.05,0),hr=(.22,-.25,0),cr=(.42,-.15,.02),nr=(-.30,-.10,0),hL=(1.25,3.65,.95),eL=(.8,-.4,-.7),fL=(.72,.30,.80),kL=(.35,.1,1),tL=0.,yL=.2,fR=(-.62,.30,-.75),kR=(-.3,.1,1),tR=.15,yR=-.15,hair=(0,0,-.08))
GUARD=dict(hp=(0,2.92,0),hr=(.25,0,0),cr=(.38,0,.0),nr=(-.35,.0,0),hR=(-1.65,4.25,.85),hL=(1.65,3.7,.95),eR=(-.7,-.7,-.3),eL=(.7,-.7,-.3),wR=(.3,-.1,1),wL=(-.3,-.1,1),dR=(-.4,.8,.3),dL=(.5,.6,.3),fL=(.85,.29,.35),fR=(-.85,.29,.10),kL=(.6,.1,1),kR=(-.6,.1,1),tL=.05,tR=.05,yL=.25,yR=-.25,hair=(0,0,0))
READY=dict(GUARD,hp=(0,3.12,0),hr=(.14,0,0),cr=(.22,0,0),nr=(-.12,.25,0),hR=(-.95,3.95,.95),hL=(.95,4.0,1.0),wR=(.55,.1,.8),wL=(-.55,.1,.8),dR=(-.1,.9,.35),dL=(.1,.9,.35),eR=(-.8,-.7,-.4),eL=(.8,-.7,-.4),fL=(.62,.29,.30),fR=(-.62,.29,-.10),kL=(.4,.1,1),kR=(-.4,.1,1))
def ballat(p,off): return ('at',np.array(p['hR'])+np.array(off))
def mv_drib():
    for i in range(8):
        t=i/8; b=.5+.5*np.cos(2*np.pi*t); p=dict(STAND,hp=(0,3.05+.05*np.sin(2*np.pi*t),0),hR=(-1.18,2.85+.55*b,.95),wR=(0,-1,.1),dR=(.1,-.2,1),eR=(-1,.1,-.6)); y=BR+(2.98-BR)*abs(np.cos(np.pi*t))**.8; yield p,YR-.06,('at',(-1.16,y,1.15))
def mv_ready():
    for i in range(6): s=np.sin(2*np.pi*i/6); yield dict(READY,hp=(.04*s,3.12+.045*np.cos(2*np.pi*i/6),0)),YR-.15,None
def mv_guard():
    for i in range(6): s=np.sin(2*np.pi*i/6); yield dict(GUARD,hp=(.09*s,2.92+.05*np.cos(4*np.pi*i/6),0),hR=(-1.65+.08*s,4.25+.10*s,.85)),YL,None
def mv_slide():
    for i in range(6):
        f=2*np.pi*i/6; yield dict(GUARD,hp=(0,2.88+.07*np.cos(2*f),0),fL=(.72+.36*np.cos(f),.29+.34*max(0,np.sin(f)),.30),fR=(-.72+.36*np.cos(f),.29+.34*max(0,-np.sin(f)),.05)),YL-.15,None
def mv_runR(y=1.18):
    for i in range(8): p=run(i/8,h=3.38); yield p,y,None
def mv_runL(): yield from mv_runR(-1.18)
def mv_dribR():
    for i in range(8):
        ph=i/8; p=run(ph,h=3.36); by=.5+.5*np.cos(2*np.pi*(ph-.08)); p['hR']=(-1.02,2.72+.60*by,1.10); p['wR']=(0,-1,.1); p['dR']=(.1,-.2,1); p['eR']=(-1,.1,-.7); hy=3.32-.45; y=BR+(hy-BR)*abs(np.cos(np.pi*(ph-.08)))**.8; yield p,1.12,('at',(-1.0,y,1.32))
def mv_cross():
    for i in range(7):
        t=i/6; q=np.sin(np.pi*t); x=-1.2+2.45*sig(.08,.72,t); low=abs(np.cos(np.pi*np.clip(t*1.15,0,1))); a=dict(STAND,hp=(.34*np.sin(2*np.pi*t),2.72+.25*(1-q),0),hr=(.28,-.4+.9*t,0),cr=(.55,-.35+.75*t,.10-.2*t),nr=(-.42,.1-.2*t,0)); k=sig(.3,.6,t); a['hR']=tuple(np.array((-1.15,2.7,.95))*(1-k)+np.array((-1.35,3.3,.35))*k) if t<.95 else (-1.3,3.3,.4); a['hL']=tuple(np.array((1.3,3.4,.6))*(1-k)+np.array((1.15,2.7,1.0))*k); a['wR']=(.4,-1,.1); a['dR']=(.2,-.4,1); a['wL']=(-.4,-1,.1); a['dL']=(-.2,-.4,1); a['eR']=(-1,.1,-.6); a['eL']=(1,.1,-.6)
        a['fL']=(.95,.30,.70-.2*t); a['fR']=(-.80,.30+.25*q,-.55+.3*t); yield a,YR,('at',(x,BR+2.0*low**1.1,1.12))
def mv_pass():
    A=dict(READY,hR=(-.36,4.1,.72),hL=(.36,4.1,.72),wR=(.8,0,.35),wL=(-.8,0,.35),dR=(.1,.5,.8),dL=(-.1,.5,.8),eR=(-1,-.4,-.2),eL=(1,-.4,-.2),fL=(.42,.29,.75),fR=(-.5,.29,-.6),nr=(-.1,0,0)); C=dict(A,hR=(-.30,4.35,1.95),hL=(.30,4.35,1.95),wR=(.1,-.5,1),wL=(-.1,-.5,1),dR=(-.2,.3,.9),dL=(.2,.3,.9),cr=(.34,0,0),hp=(0,3.05,.18))
    for i,t in enumerate((0,.45,1,1)): yield lerp2(A,C,t),YR+.1,('at',(0,4.15+.1*t,1.05+.9*t)) if i<2 else None
def lerp2(a,b,w): return {k:(tuple(np.array(a.get(k,b.get(k)),float)*(1-w)+np.array(b.get(k,a.get(k)),float)*w) if np.ndim(a.get(k,b.get(k))) else a.get(k,b.get(k))*(1-w)+b.get(k,a.get(k))*w) for k in {*a,*b}}
def mv_shoot():
    G=dict(STAND,hp=(0,2.82,0),hr=(.22,-.1,0),cr=(.36,-.1,0),nr=(-.30,.1,0),hR=(-.42,3.35,.98),hL=(.40,3.35,.98),wR=(.7,.3,.4),wL=(-.9,.1,.2),dR=(.1,.3,1),dL=(-.1,.4,1),eR=(-1,-.4,-.3),eL=(1,-.4,-.3),fL=(.42,.29,.10),fR=(-.40,.29,.30),tR=0.,yL=.05,yR=-.05,kL=(.15,.1,1),kR=(-.15,.1,1)); U=dict(G,hp=(0,3.40,0),hr=(.02,-.1,0),cr=(-.04,-.1,0),nr=(-.10,.1,0),hR=(-.42,5.75,.78),hL=(.22,5.70,.80),wR=(.0,.55,.85),wL=(-1,.1,.2),dR=(.05,.8,-.35),dL=(-.1,1,.1),eR=(-.35,-.6,.7),eL=(.8,-.5,.5),fL=(.36,.40,-.12),fR=(-.36,.40,.06),tL=.65,tR=.65); F=dict(U,hR=(-.45,6.95,1.05),hL=(.45,6.0,.85),wR=(0,-.9,.45),dR=(.02,.05,1),eR=(-.6,0,-.2),hp=(0,3.45,0),tL=.95,tR=.95,cr=(-.02,-.12,0),fL=(.34,.45,-.30),fR=(-.36,.45,-.12)); H=dict(F,hR=(-.48,6.9,1.12),hL=(.75,5.2,.75),dR=(.02,-.45,.9),wR=(0,-1,-.1),hp=(0,3.38,0))
    T=[0,.28,.62,1.,1.55]
    for i in range(12):
        t=i/7 if i<8 else 1+(i-7)*.14; p=keys(T,[G,G,U,F,H],t); w=np.array(p['wR'])/np.linalg.norm(p['wR']); yield p,YR+.05,('palm',.42) if i<7 else None
kA=dict(hp=(0,3.40,0),hr=(.10,.0,0),cr=(.10,-.1,0),nr=(-.25,.0,0),hR=(-.40,4.3,1.05),hL=(.45,4.3,1.0),eR=(-1,-.1,-.4),eL=(1,-.2,-.4),wR=(.5,-.3,.6),wL=(-.5,-.3,.6),dR=(.1,.3,1),dL=(-.1,.3,1),fL=(.22,.38,-.55),kL=(.12,.1,1),tL=.7,fR=(-.28,2.15,.95),kR=(-.2,.3,1),tR=.45,hair=(0,0,-.5))
kB=dict(kA,hr=(.02,-.25,.05),cr=(-.16,-.62,.14),nr=(-.05,.45,0),hR=(-1.55,6.55,-.55),hL=(1.25,4.75,1.25),eR=(-1,.1,-.2),eL=(.9,-.5,-.3),wR=(.3,.2,1),dR=(-.3,.9,-.1),wL=(0,-1,.2),dL=(.6,.2,.7),fL=(.40,1.35,-1.15),kL=(.25,.05,1),tL=1.1,fR=(-.42,1.75,.70),kR=(-.4,.2,1),tR=.85,hair=(0,0,-.3))
kC=dict(kB,hr=(.12,.10,-.02),cr=(.22,.22,-.05),nr=(.30,-.10,0),hR=(-.30,7.55,.95),hL=(1.45,4.35,.35),eR=(-1,.1,.2),eL=(.9,-.3,-.7),wR=(.1,-1,.3),dR=(0,.0,1),fL=(.45,1.30,-.35),kL=(.35,.2,1),tL=.95,fR=(-.42,1.70,.30),kR=(-.4,.3,1),tR=.9,hair=(0,0,.35))
kB2=dict(kB,hr=(.06,-.10,.02),cr=(-.10,-.50,.10),fL=(.42,1.70,-.75),fR=(-.42,1.35,.20),hR=(-1.40,6.85,-.45),hair=(0,0,-.1))
kW=dict(kB,cr=(.05,-.75,.10),hR=(-1.75,2.75,-1.05),eR=(-1,.2,-.4),wR=(.5,-.6,.6),dR=(-.4,-.8,-.3),nr=(.05,.5,0)); kW2=dict(kB,hR=(-1.35,6.75,-1.0))
kT=dict(kB,cr=(-.38,0,0),hr=(-.05,0,0),nr=(-.05,.0,0),hR=(-.42,6.45,-.75),hL=(.42,6.45,-.75),eR=(-1,.3,.3),eL=(1,.3,.3),wR=(.9,.1,.2),wL=(-.9,.1,.2),dR=(.1,.9,-.4),dL=(-.1,.9,-.4),fL=(.42,1.55,-1.1),fR=(-.42,1.60,-1.0),kR=(-.3,.05,1),tR=1.1); kTC=dict(kC,cr=(.30,0,0),hr=(.12,0,0),nr=(.25,0,0),hR=(-.42,7.45,.95),hL=(.42,7.45,.95),eL=(1,.1,.2),wL=(-.1,-1,.3),dL=(0,0,1),fR=(-.45,1.40,.35),fL=(.45,1.30,.10))
def hold(p,t): return ('palm',.42)
def mv_dunkA(n=18):
    for i in range(n): t=i/(n-1); yield keys([0,.30,.78,1.],[kA,kB,kB2,kC],t),YR+.14-.32*sig(.08,.5,t)+.30*sig(.68,1.,t),('palm',.42)
def mv_dunkW(n=14):
    for i in range(n): t=i/(n-1); yield keys([0,.30,.62,.82,1.],[kA,kW,kW2,kB,kC],t),YR+.14-.34*sig(.05,.4,t)+.34*sig(.7,1.,t),('palm',.42)
def mv_dunkT(n=14):
    for i in range(n): t=i/(n-1); yield keys([0,.34,.76,1.],[kA,kT,kT,kTC],t),YR-.10+.12*sig(.6,1.,t),('mid',.10)
def mv_hang():
    for i in range(4): s=np.sin(i/4*2*np.pi)*.8; yield dict(kC,cr=(.10,.30,-.08),hr=(-.12+.30*s,.1,0),fL=(.40,.75,.30+.8*s),fR=(-.35,1.05,.55+.8*s),nr=(.32,-.35,0),hair=(0,0,.1+.4*s),hL=(1.30,3.55,.45),hR=(-.30,7.35,1.0)),YR+.12,None
UP=dict(GUARD,hp=(0,3.45,0),hr=(.0,.10,-.05),cr=(-.08,.15,-.18),nr=(-.30,.1,0),hR=(-.95,7.25,.65),hL=(1.45,4.6,.55),eR=(-1,0,-.1),eL=(.9,-.4,-.5),fL=(.35,.75,-.45),fR=(-.30,1.15,-.30),kL=(.25,.1,1),kR=(-.25,.1,1),tL=.95,tR=1.05,wR=(0,.0,1),dR=(0,1,.1),wL=(0,-.5,.8),dL=(.6,.6,.3),yL=0.,yR=0.,hair=(0,0,.25)); CR=dict(GUARD,hp=(0,2.55,0),hr=(.35,0,0),cr=(.55,0,0),hR=(-1.2,2.9,.3),hL=(1.2,2.9,.3))
def mv_jump():
    for i in range(8): yield keys([0,.10,.36,.70,1.],[CR,CR,UP,UP,GUARD],i/7),YL+.15,None
SW=dict(hp=(0,2.95,.15),hr=(.20,-.25,.04),cr=(.52,-.55,.06),nr=(-.22,-.05,0),hR=(-.75,3.05,2.05),eR=(-.8,-.2,-.8),wR=(.6,-.5,.5),dR=(.1,.0,1),hL=(1.50,3.9,-.30),eL=(.6,-.3,-1),wL=(0,-1,.3),dL=(.6,.1,.5),fL=(.45,.30,1.05),kL=(.3,.1,1),tL=.0,yL=.15,fR=(-.40,.45,-1.30),kR=(-.2,0,1),tR=.8,yR=0.,hair=(0,0,-.5))
def mv_lunge():
    for t in(0,.45,.85,1,.75): yield keys([0,1],[GUARD,SW],t),YL,None
S1=dict(GUARD,hp=(.1,2.75,-.35),hr=(-.30,.1,.18),cr=(-.45,.1,.22),nr=(.30,0,0),hR=(-1.75,4.9,.20),hL=(1.85,4.4,.10),fL=(.65,.75,.75),fR=(-.65,.32,.35),wR=(.2,-.2,1),wL=(-.2,-.2,1),dR=(-.7,.7,.1),dL=(.7,.7,.1),tL=-.45); S2=dict(S1,hp=(0,.72,-.75),hr=(-.35,0,0),cr=(-.28,0,.05),nr=(.35,.1,0),hR=(-1.15,.30,-1.35),hL=(1.15,.30,-1.35),eR=(-1,.2,-.4),eL=(1,.2,-.4),wR=(0,-1,0),wL=(0,-1,0),dR=(-.4,0,-.8),dL=(.4,0,-.8),fL=(.70,.42,1.75),fR=(-.62,.30,1.20),kL=(.35,1,.2),kR=(-.35,1,.2),tL=-.35,tR=0.,yL=.2,yR=-.2)
def mv_stum():
    for t in(0,.10,.20,.34,.5,.64,.76,.88,1.): yield keys([0,.14,.34,.66,.86,1.],[GUARD,S1,S2,S2,CR,READY],t),-.55,None
CH=dict(READY,hp=(0,3.42,0),hr=(0,0,0),cr=(-.10,0,0),nr=(-.12,.0,0),hR=(-1.05,6.6,.45),hL=(1.25,5.0,.85),eR=(-1,.1,.1),eL=(1,-.6,.1),wR=(.3,.1,1),wL=(-.5,.3,.6),dR=(.1,1,.1),dL=(-.3,1,.1),fL=(.52,.45,-.15),fR=(-.50,.60,-.35),tL=.6,tR=.8); CH0=dict(READY,hp=(0,3.0,0),hR=(-.9,4.2,.8),hL=(.9,4.1,.8),cr=(.25,0,0))
def mv_cheer():
    for i in range(10): t=i/10; w=.5-.5*np.cos(2*np.pi*t); p=lerp2(CH0,CH,w); p['hR']=(p['hR'][0]+.25*np.sin(4*np.pi*t)*w,p['hR'][1],p['hR'][2]); yield p,.22,None
MOVES=dict(drib=mv_drib,ready=mv_ready,guard=mv_guard,slide=mv_slide,runR=mv_runR,runL=mv_runL,dribR=mv_dribR,cross=mv_cross,**{'pass':mv_pass},shoot=mv_shoot,dunkA=mv_dunkA,dunkB=mv_dunkW,hang=mv_hang,jump=mv_jump,lunge=mv_lunge,stum=mv_stum,cheer=mv_cheer)
BIG=('tater','pike','drift','coo','salty','beak','pogo','ledge')
def moves(id): m=dict(MOVES); m['dunkB']=mv_dunkT if id in BIG else mv_dunkW; return m
def fitpose(r,p):
    J=r['J']; s=J['hips'][1]/3.6; wide=max(1.,J['armL'][0]/.78); o=dict(p)
    for k in('hp','hL','hR','fL','fR'): v=np.array(p[k],float)*s; o[k]=tuple(v)
    for k in('fL','fR'): v=o[k]; o[k]=(v[0]*(1+.25*(wide-1)),max(v[1],J['footL'][1]) if p[k][1]<.33 else v[1],v[2])
    for k in('hL','hR'): v=o[k]; o[k]=(v[0]*wide,v[1],v[2]*(1+.35*(wide-1)))
    return o,s

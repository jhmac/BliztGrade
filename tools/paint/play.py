from hoop import *
from scipy.interpolate import PchipInterpolator
RIM=np.array([4.75,9.35,-.2]); FACE_=(-1,0,.42); SJ=1.0
def keys(T,K,t):
    """smoothly blend between key poses"""
    ks=sorted({k for p in K for k in p}); o={}
    for k in ks:
        v=[np.atleast_1d(np.array(p[k],float)) for p in K]; q=PchipInterpolator(T,np.array(v),axis=0)(np.clip(t,T[0],T[-1])); o[k]=tuple(q) if len(q)>1 else float(q[0])
    return o
def run(ph,hand=1.,lean=.34,h=3.32):
    """one running stride; ph in turns"""
    p=dict(hp=(0,h+.13*np.cos(4*np.pi*ph+.6),0),hr=(.16,.20*np.sin(2*np.pi*ph),.03),cr=(lean,-.32*np.sin(2*np.pi*ph),0),nr=(.02,.10*np.sin(2*np.pi*ph),0),hair=(0,0,-.8))
    for e,m,o in(('R',-1,0),('L',1,.5)):
        q=(ph+o)%1.
        if q<.40: s=q/.40; z=1.35-2.65*s; y=.34+.10*max(0,s-.7)/.3; t=.05+.75*max(0,s-.55)
        else: s=(q-.40)/.60; z=-1.30+2.65*(s-.10*np.sin(2*np.pi*s)); y=.44+1.55*np.sin(np.pi*min(1,s*1.02))**1.1*(1-.35*s); t=.80+.65*np.sin(np.pi*s)-1.0*s
        p['f'+e]=(m*.24,y,z-.15); p['k'+e]=(m*.10,.12,1); p['t'+e]=t
        a=-np.cos(2*np.pi*(q-.05)); p['h'+e]=(m*(1.02-.18*a),3.75+.55*max(a,0)+.15*a,.35+1.15*a); p['e'+e]=(m*.55,-.25,-1)
    return p
sig=lambda a,b,t:(lambda x:x*x*(3-2*x))(np.clip((t-a)/(b-a),0,1))
def lerp(a,b,w): return {k:(tuple(np.array(a.get(k,b.get(k)),float)*(1-w)+np.array(b.get(k,a.get(k)),float)*w) if np.ndim(a.get(k,b.get(k))) else a.get(k,b.get(k))*(1-w)+b.get(k,a.get(k))*w) for k in {*a,*b} if k[0] not in'wd'}
# ---- timeline (seconds): 0 question, 2.0 answered, drive 2.0-3.45, take off 3.45, slam 4.10, hang to 4.75, land 5.15
T0,TO,SL,HG,LD=2.0,3.38,4.05,4.70,5.10
X0,XO,XS=-7.6,1.25,3.95
def juno(t):
    """returns pose, place, turn and ball position for the ball handler"""
    if t<T0:
        b=.5+.5*np.cos(2*np.pi*t*1.65); p=dict(hp=(0,3.05+.05*np.sin(2*np.pi*t*1.65),0),hr=(.22,-.25,0),cr=(.42,-.15,.02),nr=(-.30,-.10,0),hR=(-1.18,2.85+.55*b,.95),wR=(0,-1,.1),dR=(.1,-.2,1),eR=(-1,.1,-.6),hL=(1.25,3.65,.95),eL=(.8,-.4,-.7),fL=(.72,.30,.80),kL=(.35,.1,1),tL=0.,yL=.2,fR=(-.62,.30,-.75),kR=(-.3,.1,1),tR=.15,yR=-.15,hair=(0,0,-.08)); at=np.array([X0,0,.35]); yaw=.86
        w=np.array([X0,0,.35])+Rm(0,yaw,0)@np.array([-1.16,0,1.15]); hy=2.85-.42; y=.43+(hy+.55-.43)*abs(np.cos(np.pi*t*1.65))**.8; return p,at,yaw,np.array([w[0],y,w[2]])
    if t<TO:
        u=(t-T0)/(TO-T0); x=X0+(XO-X0)*(.35*u+.65*u*u*(1.6-.6*u)); d=x-X0; ph=d/5.6+.62; p=run(ph); st=juno(T0-1e-6)[0]; w=sig(0,.16,u)
        if w<1: p=lerp(st,p,w)
        gather=sig(.80,1.,u); by=.5+.5*np.cos(2*np.pi*(d/5.0)); hR=np.array([-1.0,2.75+.55*by,1.15]); hR=hR*(1-gather)+np.array([-.45,3.7,.95])*gather; p['hR']=tuple(hR); p['wR']=(0.35*gather,-1+.7*gather,.1+.4*gather); p['dR']=(.1,-.2,1); p['eR']=(-1,.1,-.7)
        if gather>0: hL=np.array(p['hL'])*(1-gather)+np.array([.42,3.75,.95])*gather; p['hL']=tuple(hL)
        yaw=.86+.34*w-.15*gather; at=np.array([x,0,.35-.3*u]); R_=Rm(0,yaw,0); hw=at+R_@hR; fl=.43+(hw[1]-.50-.43)*abs(np.cos(np.pi*(d/5.0)))**.8; b=np.array([hw[0],fl,hw[2]])+R_@np.array([0,0,.10]); held=at+R_@(np.array([-.02,3.68,1.05])); return p,at,yaw,b*(1-gather)+held*gather
    # airborne: a real jump arc, then hanging on the rim
    a=(t-TO)/(SL-TO); air=lambda a:2.72*(1-(1-min(a,1.02)/1.02)**2)
    kA=dict(hp=(0,3.40,0),hr=(.10,.0,0),cr=(.10,-.1,0),nr=(-.25,.0,0),hR=(-.40,4.3,1.05),hL=(.45,4.3,1.0),eR=(-1,-.1,-.4),eL=(1,-.2,-.4),wR=(.5,-.3,.6),dR=(.1,.3,1),fL=(.22,.38,-.55),kL=(.12,.1,1),tL=.7,fR=(-.28,2.15,.95),kR=(-.2,.3,1),tR=.45,hair=(0,0,-.5))
    kB=dict(hp=(0,3.40,0),hr=(.02,-.25,.05),cr=(-.16,-.62,.14),nr=(-.05,.45,0),hR=(-1.55,6.55,-.55),hL=(1.25,4.75,1.25),eR=(-1,.1,-.2),eL=(.9,-.5,-.3),wR=(.3,.2,1),dR=(-.3,.9,-.1),fL=(.40,1.35,-1.15),kL=(.25,.05,1),tL=1.1,fR=(-.42,1.75,.70),kR=(-.4,.2,1),tR=.85,hair=(0,0,-.3))
    yaw=1.05-.35*sig(.1,.6,a)+.30*sig(.62,1.,a); x=XO+(XS-XO)*min(a,1.)**.92; y=air(a) if a<1 else 2.72
    if t>HG: q=(t-HG)/(LD-HG); y=2.72*max(0,1-q*q)
    at=np.array([x,y,.05-.05*min(a,1)]); R_=Rm(0,yaw,0); loc=lambda w:R_.T@(np.array(w,float)-at); rimh=RIM+np.array([-.42,.30,.40])
    sw=np.sin((t-SL)*7)*np.exp(-(t-SL)*1.2) if t>SL else 0.
    top=loc(RIM+[-.10,1.15,.18]); grab=loc(rimh)
    kC=dict(hp=(0,3.40,0),hr=(.12,.10,-.02),cr=(.22,.22,-.05),nr=(.30,-.10,0),hR=tuple(top),hL=(1.45,4.35,.35),eR=(-1,.1,.2),eL=(.9,-.3,-.7),wR=(.1,-1,.3),dR=(0,.0,1),fL=(.45,1.30,-.35),kL=(.35,.2,1),tL=.95,fR=(-.42,1.70,.30),kR=(-.4,.3,1),tR=.9,hair=(0,0,.35))
    kD={**kC,'hR':tuple(grab),'cr':(.10,.30,-.08),'hr':(-.12+.35*sw,.1,0),'fL':(.40,.75,.30+.9*sw),'fR':(-.35,1.05,.55+.9*sw),'nr':(.32,-.35,0),'hair':(0,0,.1+.4*sw),'hL':(1.30,3.55,.45)}
    kE=dict(kC,hp=(0,2.75,0),hr=(.25,0,0),cr=(.38,0,0),nr=(-.2,-.5,0),hR=(-1.2,3.2,.7),hL=(1.3,3.1,.7),fL=(.55,.30,.35),fR=(-.55,.30,-.10),tL=0.,tR=.1,kL=(.4,.1,1),kR=(-.4,.1,1),eR=(-.8,-.2,-.8),wR=(0,-1,.2),hair=(0,0,-.1)); kF=dict(kE,hp=(0,3.40,0),hr=(.02,0,0),cr=(-.10,.0,0),nr=(.0,-.55,0),hR=(-1.35,5.1,.65),hL=(1.35,5.0,.6),eR=(-1,-.5,-.1),eL=(1,-.5,-.1),wR=(.3,.1,1),dR=(0,1,.1),fL=(.50,.30,.15),fR=(-.50,.30,-.15))
    p=keys([TO,TO+.36*(SL-TO),TO+.86*(SL-TO),SL+.06,HG,LD+.05,LD+.45],[kA,kB,kC,kD,kD,kE,kF],t)
    if t>HG: yaw-=.55*sig(HG,LD+.4,t)
    R2=Rm(0,yaw,0)
    if t<SL: h=solve(rest('juno'),p)['handR']; b=at+R2@((h[1])+h[0]@(u1(rest('juno')['knk']['R']-rest('juno')['J']['handR'])*.42)+R2.T@np.array([0,.12,0]))+R2@(np.array(p['wR'])/np.linalg.norm(p['wR'])*.40)
    else:
        q=t-SL; y0=RIM[1]+.35; y=y0-5.5*q-16*q*q; b=np.array([RIM[0],y,RIM[2]]); fl=.43
        if y<fl:
            tf=(-5.5+np.sqrt(5.5**2+4*16*(y0-fl)))/(32); q2=q-tf; vy=13.; b=np.array([RIM[0]-1.6*q2,fl+max(0,vy*q2-16*q2*q2) if vy*q2-16*q2*q2>0 else fl+abs(np.sin((q2-vy/16)*6))*1.4*np.exp(-(q2-vy/16)*1.2),RIM[2]+1.2*q2])
    return p,at,yaw,b
def dune(t):
    st=dict(hp=(0,2.92,0),hr=(.25,0,0),cr=(.38,0,.0),nr=(-.35,.0,0),hR=(-1.65,4.25,.85),hL=(1.65,3.7,.95),eR=(-.7,-.7,-.3),eL=(.7,-.7,-.3),wR=(.3,-.1,1),wL=(-.3,-.1,1),dR=(-.4,.8,.3),dL=(.5,.6,.3),fL=(.85,.29,.35),fR=(-.85,.29,.10),kL=(.6,.1,1),kR=(-.6,.1,1),tL=.05,tR=.05,yL=.25,yR=-.25,hair=(0,0,0))
    cr=dict(st,hp=(0,2.55,0),hr=(.35,0,0),cr=(.55,0,0),hR=(-1.2,2.7,.1),hL=(1.2,2.7,.1)); up=dict(st,hp=(0,3.45,0),hr=(.0,.10,-.05),cr=(-.08,.15,-.18),nr=(-.30,.1,0),hR=(-.95,7.25,.65),hL=(1.45,4.6,.55),eR=(-1,0,-.1),eL=(.9,-.4,-.5),fL=(.35,.75,-.45),fR=(-.30,1.15,-.30),kL=(.25,.1,1),kR=(-.25,.1,1),tL=.95,tR=1.05,wR=(0,.0,1),dR=(0,1,.1),wL=(0,-.5,.8),dL=(.6,.6,.3),yL=0.,yR=0.,hair=(0,0,.25)); dn=dict(st,hp=(0,2.8,0),nr=(-.55,.35,0),hR=(-1.0,3.0,.45),hL=(1.0,2.95,.45),wR=(.6,-.6,.2),wL=(-.6,-.6,.2),dR=(-.1,-.7,.7),dL=(.1,-.7,.7),cr=(.25,0,0))
    TJ=TO+.12; p=keys([0,T0+.7,TJ-.02,TJ+.30,TJ+.62,TJ+.92,TJ+1.5],[st,st,cr,up,up,dn,dn],t); a=(t-TJ)/.78; y=1.55*4*a*(1-a) if 0<a<1 else 0.
    if t<T0+.7: q=np.sin(2*np.pi*t*1.3); p['hp']=(.10*q,2.92+.05*np.cos(4*np.pi*t*1.3),0)
    x=-2.4+4.6*sig(T0+.15,TJ,t); 
    if T0+.15<t<TJ-.1: f=(x+2.4)/1.9*2*np.pi; p['fL']=(.62+.35*np.cos(f),.29+.32*max(0,np.sin(f)),.35); p['fR']=(-.62+.35*np.cos(f),.29+.32*max(0,-np.sin(f)),.10)
    yaw=-.95+.55*sig(T0+.3,TJ+.2,t)+1.15*sig(TJ+.5,TJ+1.1,t); return p,np.array([x+.5*sig(TJ,TJ+.7,t),y,-1.75]),yaw

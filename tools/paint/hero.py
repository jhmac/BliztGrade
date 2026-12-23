"""Pushes each natural head into a bold comic-book head: overhanging brow, sunk eyes, cut cheekbones, big jaw, sharp nose.
Every brush is placed on the shared template head, so the same brush lands on the same feature for everyone."""
from wear import *
X_,Y_,Z_=RB[:,0],RB[:,1],RB[:,2]; AX=np.abs(X_); SG=np.sign(X_); HWT=np.clip(W0[:,BI['head']]+W0[:,BI['neck']]*sst(4.92,5.06,Y_),0,1)*(Y_>4.85)
EYEV=[np.unique(tris(f'helper-{s}-eye')) for s in 'lr']; ISEYE=np.zeros(NV,bool); ISEYE[np.concatenate(EYEV)]=True
ISLASH=np.zeros(NV,bool); ISLASH[np.unique(np.concatenate([tris(f'helper-{s}-eyelashes-{j}') for s in 'lr' for j in(1,2)]))]=True
BR='brow sock ex ey tilt es eyeup sp cheek hollow jaw jawl chinf chinw chinl nosel noset noseup nosew hook mw md muz lipl skull long neck temple'.split()
TYPE={
 'bruiser':dict(brow=1.15,sock=1.0,ex=.98,ey=.80,tilt=.12,cheek=1.0,hollow=1.0,jaw=1.05,jawl=1.0,chinf=.9,chinw=.9,chinl=.05,nosel=.5,noset=.5,nosew=.7,md=.5,muz=.5,skull=.90,long=.05,neck=.35,ink=1.,slash=1.,naso=1.,furrow=1.,lines=.5),
 'slick':  dict(brow=.85,sock=.75,ex=1.08,ey=.88,tilt=.20,cheek=.8,hollow=.8,jaw=.45,jawl=.4,chinf=.6,chinw=.1,chinl=.05,nosel=.75,noset=.6,nosew=-.1,md=.0,muz=.1,skull=.94,long=.04,neck=.10,ink=.85,slash=.65,naso=.35,furrow=.6,lines=0),
 'hero':   dict(brow=1.0,sock=.9,ex=1.04,ey=.82,tilt=.18,cheek=.95,hollow=1.0,jaw=.75,jawl=.7,chinf=.9,chinw=.5,chinl=.06,nosel=.8,noset=.6,nosew=.1,md=.25,muz=.25,skull=.92,long=.05,neck=.25,ink=1.,slash=.95,naso=.6,furrow=.8,lines=0),
 'heroine':dict(brow=.15,sock=.25,ex=1.24,ey=1.10,tilt=.26,es=1.12,cheek=.45,hollow=.55,jaw=-.25,jawl=-.3,chinf=.35,chinw=-.55,chinl=.02,nosel=.35,noset=.45,noseup=.5,nosew=-.55,mw=.88,md=.05,muz=.1,skull=.97,long=0,neck=-.05,ink=.6,slash=.0,naso=.0,furrow=.25,lines=0),
}
def params(id):
    from cast import HERO
    t,o=HERO[id]; p={**dict.fromkeys(BR,0.),'ex':1.,'ey':1.,'es':1.,'mw':1.,'skull':1.,**TYPE[t],**o}; p['type']=t; return p
def hero(V,p):
    D=np.zeros((NV,3))
    def B(k,cx,cy,cz,rx,ry,rz,dx,dy,dz):
        if not k: return
        w=np.exp(-((AX-cx)/rx)**2-((Y_-cy)/ry)**2-((Z_-cz)/rz)**2)*k*HWT; D[:,0]+=w*dx*SG; D[:,1]+=w*dy; D[:,2]+=w*dz
    g=p.get
    B(g('brow'),.075,5.458,.53,.070,.028,.12,0,-.017,.023); B(g('brow'),.150,5.462,.46,.055,.028,.12,.006,-.006,.019); B(g('brow'),0,5.445,.53,.034,.030,.10,0,-.010,.012); B(g('brow'),0,5.62,.50,.20,.09,.14,0,0,-.010)
    B(g('sock'),.100,5.412,.48,.060,.026,.10,0,0,-.026); B(g('sock'),.040,5.395,.50,.018,.030,.10,0,0,-.018); B(g('sock'),.107,5.385,.45,.055,.035,.09,0,0,-.012)
    B(g('temple'),.23,5.50,.22,.07,.08,.14,-.024,0,0)
    B(g('cheek'),.195,5.335,.36,.060,.036,.13,.020,.004,.018); B(g('cheek'),.130,5.315,.45,.05,.030,.10,0,0,.010); B(g('hollow'),.170,5.215,.38,.060,.050,.13,-.024,0,-.022)
    B(g('jaw'),.190,5.115,.24,.075,.070,.17,.042,-.018,0); B(g('jawl'),.115,5.030,.37,.075,.045,.13,.020,-.014,.006); B(g('chinf'),0,5.035,.50,.070,.042,.10,0,-.010,.036); B(g('chinw'),.055,5.030,.46,.045,.050,.11,.026,-.006,.006)
    B(g('nosel'),0,5.365,.55,.026,.075,.09,0,0,.026); B(g('noset'),0,5.278,.585,.036,.032,.09,0,-.006,.028); B(g('noseup'),0,5.270,.57,.045,.035,.10,0,.014,0); B(g('nosew'),.042,5.262,.53,.024,.028,.09,.017,-.002,.002); B(g('hook'),0,5.340,.57,.024,.028,.09,0,0,.026); B(g('hook'),0,5.262,.59,.030,.024,.09,0,-.016,-.004)
    B(g('md'),.082,5.150,.49,.030,.026,.10,.004,-.016,0); B(g('muz'),0,5.150,.54,.095,.065,.11,0,0,.020); B(g('lipl'),0,5.128,.55,.050,.018,.08,0,-.002,.016)
    w=np.exp(-(X_/.13)**4-((Y_-5.153)/.045)**2)*(Z_>.3)*HWT; D[:,0]+=X_*(g('mw')-1)*w
    # the eye opening: wider, narrower, tilted; the eyeball follows whole
    q=np.exp(-((AX-.107)/.085)**4-((Y_-5.392)/.050)**4)*(Z_>.25)*HWT; D[:,0]+=SG*(AX-.107)*(g('ex')-1)*q+SG*g('sp')*.012*q; D[:,1]+=((Y_-5.389)*(g('ey')-1)+(AX-.107)*g('tilt'))*q+g('eyeup')*.010*q
    t=sst(5.42,5.80,Y_)*HWT; s=g('skull')-1; D[:,0]+=X_*s*.8*t; D[:,2]+=(Z_-.20)*s*t; D[:,1]+=np.clip(Y_-5.46,0,1)*s*1.3*HWT
    D[:,1]-=np.clip(5.37-Y_,0,1)*g('long')*HWT; D[:,1]-=np.clip(5.17-Y_,0,1)*g('chinl')*HWT
    nk=np.exp(-((Y_-4.96)/.10)**4)*(W0[:,BI['neck']]+W0[:,BI['head']]+W0[:,BI['chest']]*.5)*(AX<.5); D[:,0]+=X_*g('neck')*.55*nk; D[:,2]+=(Z_-.08)*g('neck')*.30*nk*(Z_<.30)
    c0=[]
    for i,s in zip(EYEV,'LR'): m=RB[i].mean(0); c0.append(joint(V,f'eye.{s}____head')); d=(D[i]).mean(0); d[2]=-.012*g('sock'); d[0]*=1.; D[i]=d+(RB[i]-joint(RB,f'eye.{s}____head'))*(g('es')-1)
    for s in 'LR': j=SK['joints'][f'eye.{s}____head']; D[j]=D[EYEV[0 if s=='L' else 1]].mean(0)
    V=V+D
    # lids lie on the eyeball, lashes lie on the lids
    for i,s in zip(EYEV,'LR'):
        c=joint(V,f'eye.{s}____head'); r=np.linalg.norm(V[i]-c,axis=1).max(); near=(~ISEYE)&(np.linalg.norm(RB-joint(RB,f'eye.{s}____head'),axis=1)<.135)&(Z_>.36)&(AX>.02)
        for m,f in((near&~ISLASH,1.10),(near&ISLASH,1.19)): d=V[m]-c; l=np.linalg.norm(d,axis=1,keepdims=True); V[m]=c+d*np.where(l<r*f,r*f/l,1.)
    return V

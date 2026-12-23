from impasto import *; from athl import SKIN,FACE,TOP,SHORT,SOCK,SHOE,SOLE,LACE,HAIR,EYE,DARK,TEETH,BEARD,MOUTH,WRIST,BAND
SZ={SKIN+1:(.36,.115),FACE+1:(.105,.040),TOP+1:(.46,.150),SHORT+1:(.52,.170),SOCK+1:(.26,.095),SHOE+1:(.26,.085),SOLE+1:(.24,.06),LACE+1:(.10,.035),HAIR+1:(.22,.055),WRIST+1:(.16,.06),BAND+1:(.18,.06),41:(.30,.10)}
def figure(c,b,im,i,passes=((1.,1.0,.95),(.62,1.5,.9),(.34,1.6,.7)),punch=1.16,seed=0):
    """paints one player over what's already on the canvas"""
    g=c.g; m=(np.round(b['oi'])==i); h,w=m.shape; ys,xs=np.where(m)
    if not len(ys): return
    G=np.round(b['G']).astype(int); px=np.median(b['px'][m]); lum=im@np.array([.3,.59,.11],np.float32); mid=.42; I=np.clip((im-mid)*punch+mid*.98,0,1).astype(np.float32); a=m.astype(np.float32); bl=cv2.GaussianBlur(I*a[...,None],(0,0),px*.075)/np.maximum(cv2.GaussianBlur(a,(0,0),px*.075),.02)[...,None]; sk_=np.isin(G,(SKIN+1,))[...,None]; I=np.clip(bl+(I-bl)*np.where(sk_,1.45,np.isin(G,(TOP+1,SHORT+1))[...,None]*.25+1.),0,1).astype(np.float32); sa=cv2.GaussianBlur(a,(0,0),px*.016)
    B=[cv2.GaussianBlur(I*a[...,None],(0,0),max(.6,s))/np.maximum(cv2.GaussianBlur(a,(0,0),max(.6,s)),.02)[...,None] for s in(px*.030,px*.016,px*.007)]
    u=np.clip(sa*1.25-.12,0,1)[...,None]; c.C[:]=c.C*(1-u)+(B[0]*.80)*u; c.H[:]=c.H*(1-.86*u[...,0]); c.A is not None and np.maximum(c.A,np.clip(sa*1.6-.3,0,1),out=c.A)
    L=B[2]@np.array([.3,.59,.11],np.float32); gx=cv2.Sobel(L,5,1,0,ksize=3); gy=cv2.Sobel(L,5,0,1,ksize=3); f=lambda q:cv2.GaussianBlur(q,(0,0),px*.03); A,D,E=f(gx*gx),f(gx*gy),f(gy*gy); th=.5*np.arctan2(2*D,A-E)+np.pi/2; co=np.sqrt((A-E)**2+4*D*D)/(A+E+1e-5); en=np.sqrt(A+E)
    for pi,(sc,den,al) in enumerate(passes):
        base=np.array([SZ.get(k,(.12,.05)) for k in range(60)])*px*sc; ln0,wd0=base[G,0],base[G,1]; ln0=np.maximum(ln0,5*c.u); wd0=np.maximum(wd0,2.3*c.u); clm=np.isin(G,(TOP+1,SHORT+1)); p=den/(ln0*wd0*.55)*m*np.where(clm,(1.,.75,.0)[pi],1.); trm=(b['tm']>.4)&m; p=np.where(trm,p*(0 if pi==0 else 3.),p); r=g.random(m.shape)<p; Y,X=np.where(r); o=g.permutation(len(Y)); Y,X=Y[o],X[o]; n=len(Y); k=G[Y,X]; ln=ln0[Y,X]*g.uniform(.7,1.3,n); wd=wd0[Y,X]*g.uniform(.75,1.2,n)
        ang=b['ang'][Y,X].copy(); cl=np.isin(k,(TOP+1,SHORT+1)); q=np.clip(co[Y,X]*np.clip(en[Y,X]*9,0,1),0,1)*np.where(cl,.95,.75); t=th[Y,X]; dd=(t-ang+np.pi/2)%np.pi-np.pi/2; tq=trm[Y,X]; ang=np.where(tq,t,ang+dd*q)+g.normal(0,.12+.10*cl,n); ln=np.where(tq,px*.11,ln); wd=np.where(tq,px*.036,wd); TH=np.where(cl&~tq,1.9,1.)
        src=B[min(pi,2)]; C0=src[Y,X]; ok=np.ones(n,bool); hs=np.ones(n)
        for it in range(3): # shrink until the stroke stays on one shape and one color
            bad=np.zeros(n,bool)
            for e in(-.46,-.24,.24,.46):
                x2=np.clip((X+np.cos(ang)*ln*e).astype(int),0,w-1); y2=np.clip((Y+np.sin(ang)*ln*e).astype(int),0,h-1); bad|=(~m[y2,x2])&(np.abs(e)>(.30 if pi==0 else .2))|(np.abs(src[y2,x2]-C0).max(1)>(.20,.16,.13)[pi]*TH)
            for e in(-.45,.45): x2=np.clip((X-np.sin(ang)*wd*e).astype(int),0,w-1); y2=np.clip((Y+np.cos(ang)*wd*e).astype(int),0,h-1); bad|=(np.abs(src[y2,x2]-C0).max(1)>(.22,.17,.13)[pi]*TH)
            ln=np.where(bad,ln*.60,ln); wd=np.where(bad,wd*.74,wd)
        ok=(ln>4.2*c.u)&(wd>1.7*c.u); 
        if pi==2: ok&=(en[Y,X]>.012)|(g.random(n)<.25)
        Y,X,ang,ln,wd,k,C0,cl=[z[ok] for z in(Y,X,ang,ln,wd,k,C0,cl)]; n=len(Y); fc=k==FACE+1; C1=src[np.clip((Y+np.sin(ang)*ln*.35-np.cos(ang)*wd*.5).astype(int),0,h-1),np.clip((X+np.cos(ang)*ln*.35+np.sin(ang)*wd*.5).astype(int),0,w-1)]
        v=g.normal(0,1,(n,1)); wm=g.normal(0,1,(n,1)); amp=np.where(fc,.35,1.)[:,None]*(1.,.8,.5)[pi]; C0=C0*(1+.075*v*amp)+wm*np.array([.022,.004,-.024])*amp; l=C0@np.array([.3,.59,.11]); sk=(k==SKIN+1); ac=(g.random(n)<.11)&(~fc)&(pi<2); pal=np.array([hx('#4f86a8'),hx('#d9793a'),hx('#e9b98a'),hx('#6a3a6a'),hx('#2c5f7a')]); ap=pal[g.integers(0,5,n)]; ap=ap*(l[:,None]/np.maximum(ap@np.array([.3,.59,.11]),.05)[:,None]); C0=np.where(ac[:,None],C0*.45+ap*.55,C0); C1=C1*(1+.10*g.normal(0,1,(n,1))*amp)
        c.lay(X,Y,ang,ln,wd,C0,C1,g.normal(0,.12,n),np.where(fc,.55,np.where(cl,1.9,1.2))*c.u*(1.,.85,.6)[pi]*g.uniform(.7,1.3,n),np.where(fc,.05,.18))
    tx=np.clip(b['tx'],0,1)*m; k=np.zeros(m.shape,np.float32)
    for r_,v_ in((SKIN,.46),(FACE,.70),(TOP,.22),(SHORT,.20),(SOCK,.30),(SHOE,.62),(SOLE,.55),(LACE,.6),(HAIR,.45),(WRIST,.45),(BAND,.45),(40,.45)): k[G==r_+1]=v_
    k=np.maximum(np.maximum(k,tx*.93),trm*.5)*m; S=I; det=np.clip(S+(S-B[1])*.55,0,1) ; k=cv2.GaussianBlur(k,(0,0),.7*c.u)*cv2.erode(m.astype(np.float32),np.ones((3,3),np.uint8)); gr=1+.10*(cv2.GaussianBlur(g.normal(0,1,m.shape).astype(np.float32),(0,0),2.2*c.u)*6*tx); c.C[:]=c.C*(1-k[...,None])+(det*gr[...,None])*k[...,None]; c.H[:]=c.H*(1-.55*(k*np.isin(G,(SKIN+1,FACE+1)))-.7*tx)+1.5*c.u*cv2.GaussianBlur((tx>.5).astype(np.float32),(0,0),.8*c.u)
    # thick lights and quick darks on top
    hi=(L>np.quantile(L[m],.86))&m&(en>.004)&(G!=FACE+1); Y,X=np.where(hi&(tx<.05)&~trm&(g.random(m.shape)<.007/c.u**2*1.0)); n=len(Y)
    if n: k=G[Y,X]; ln=base_len(k,px)*g.uniform(.25,.6,n); c.lay(X,Y,b['ang'][Y,X]+g.normal(0,.2,n),np.maximum(ln,6*c.u),np.maximum(ln*.26,2.4*c.u),(lambda q,l:np.clip(q*(1.12-.13*l)+.05*(1-l),0,1))(B[2][Y,X],(B[2][Y,X]@np.array([.3,.59,.11]))[:,None]),B[1][Y,X],0,2.4*c.u,.35)
base_len=lambda k,px:np.array([SZ.get(int(q),(.12,.05))[0] for q in k])*px
def fling(c,pts,cols,dirs,ln,wd,n=26,spread=.35,load=3.):
    """paint torn off a moving edge"""
    g=c.g
    for p,co,d in zip(pts,cols,dirs): a=np.arctan2(d[1],d[0])+g.normal(0,spread,n); t=g.uniform(0,1,n)**1.3; x=p[0]+np.cos(a)*t*ln*1.5+g.normal(0,wd*.8,n); y=p[1]+np.sin(a)*t*ln*1.5+g.normal(0,wd*.8,n); co=np.array(co); k=co[g.integers(0,len(co),n)]*(1+g.normal(0,.12,(n,1))); c.lay(x,y,a,ln*g.uniform(.3,1.,n)*(1-.5*t),wd*g.uniform(.4,1.2,n)*(1-.5*t),k,co[g.integers(0,len(co),n)],g.normal(0,.3,n),load*c.u*g.uniform(.6,1.3,n),np.clip(.4+.5*t,0,1))

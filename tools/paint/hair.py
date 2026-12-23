"""Hair grown lock by lock from each person's own scalp, brows and beard."""
import numpy as np
from wear import *
import trimesh
ZC=.20                                            # the vertical axis faces and scalps are unwrapped around
def theta(p): return np.arctan2(p[:,0],p[:,2]-ZC)
HL=np.array([(0,5.628),(18,5.625),(34,5.60),(48,5.55),(58,5.50),(65,5.44),(80,5.43),(88,5.47),(94,5.505),(114,5.505),(124,5.38),(140,5.24),(180,5.16)])
def hairline(p,lift=0.): a=np.degrees(np.abs(theta(p))); return p[:,1]-np.interp(a,HL[:,0],HL[:,1])-lift*np.exp(-(a/50)**2)
hd=(W0[:,BI['head']]+W0[:,BI['neck']]>.5)&body
def mask(f): f=np.asarray(f,float).copy(); f[~hd]=-1; return f
FT=trimesh.Trimesh(RB[:NB],FB,process=False); FR=trimesh.ray.ray_pyembree.RayMeshIntersector(FT)
def front(xy):                                    # template face points straight behind these x,y positions, as blends of body vertices
    xy=np.asarray(xy,float); o=np.c_[xy,np.full(len(xy),3.)]; loc,ri,ti=FR.intersects_location(o,np.tile([0,0,-1.],(len(xy),1)),multiple_hits=False); k=np.argsort(ri); ri=ri[k];ti=ti[k];loc=loc[k]
    b=trimesh.triangles.points_to_barycentric(RB[FB[ti]],loc); return FB[ti],b
def sample(cut,V,n,seed=0,relax=3):               # evenly spread roots on a cut piece
    r=np.random.default_rng(seed); P=cut.M@V; T=P[cut.F]; a=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); m=n*relax; i=r.choice(len(a),m,p=a/a.sum()); u=np.sqrt(r.random(m)); v=r.random(m); b=np.c_[1-u,u*(1-v),u*v]; X=np.einsum('ij,ijk->ik',b,T[i])
    keep=[0]; d=np.linalg.norm(X-X[0],axis=1)
    for _ in range(n-1): j=d.argmax(); keep.append(j); d=np.minimum(d,np.linalg.norm(X-X[j],axis=1))
    N=normals(P,cut.F); R=cut.M@RB; pick=lambda A: np.einsum('ij,ijk->ik',b[keep],A[cut.F[i[keep]]]); nn=pick(N); return X[keep],nn/np.linalg.norm(nn,axis=1,keepdims=True),pick(R)
nz=lambda v: v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
class Solid:                                      # what hair may not pass through
    def __init__(s,parts):
        X=[];N=[]
        for P,F in parts: n=normals(P,F); c=P[F].mean(1); X+=[P[np.unique(F)],c]; N+=[n[np.unique(F)],nz(n[F].mean(1))]
        s.X=np.concatenate(X); s.N=np.concatenate(N); s.t=cKDTree(s.X)
    def push(s,P,m):
        d,i=s.t.query(P); n=s.N[i]; h=np.einsum('ij,ij->i',P-s.X[i],n); s.h=h; k=np.clip(m-h,0,.4)*(d<.5); return P+n*k[:,None],n
def grow(S,X,N,want,L,w,rings=6,grav=0.,lift=.3,stiff=.45,curl=0.,freq=9.,margin=.012,layer=.02,flat=.5,tip=.12,seed=1,root=.6,hug=1.,noise=.12,taper=.65,cling=0.,low=-9.):
    """each lock is a flat tapered ribbon-tube. want(P,N,t) gives the combing direction."""
    r=np.random.default_rng(seed); n=len(X); L=np.broadcast_to(L,(n,)).astype(float); w=np.broadcast_to(w,(n,)).astype(float)*1.12; D=nz(N*lift+want(X,N,0.)*(1-lift*.5)); P=X.copy(); path=[P-N*.01]; nr=[N]; lay=r.random(n)*layer; ph=r.random(n)*6.28; jit=r.normal(0,noise,(n,3)); sub=3; h=L/(rings*sub)
    for i in range(rings):
        for j in range(sub):
            t=(i+(j+1)/sub)/rings; tgt=nz(want(P,N,t)+jit); D=nz(D*(1-stiff/sub)+tgt*stiff/sub+np.array([0,-1.,0])*grav*t/sub); side=nz(np.cross(D,N)); q=D
            if curl: up=np.cross(side,D); a=ph+t*freq*L/.3; q=nz(D+curl*(side*np.cos(a)[:,None]+up*np.sin(a)[:,None]))
            P=P+q*h[:,None]
            if hug: m0=margin+lay+w*flat*.5; P2,Nn=S.push(P,m0); P=P+(P2-P)*hug; P=P-Nn*(np.clip(S.h-m0,0,.16)*cling*(P[:,1]>low))[:,None] if cling else P; N=nz(N*.6+Nn*.4)
        path.append(P.copy()); nr.append(N.copy())
    path=np.array(path); nr=np.array(nr); K=len(path); T=nz(np.gradient(path,axis=0)); V=[];U=[];Tn=[];Q=[]; rnd=r.random(n)
    for k in range(K):
        t=k/(K-1); prof=root+(1-root)*sst(0,.25,t); prof=prof*(1-(1-tip)*sst(taper,1.,t)) if k<K-1 else tip*.5; s=nz(np.cross(T[k],nr[k])); u=np.cross(s,T[k]); 
        for a,b in((1,-.25),(0,1),(-1,-.25)): V.append(path[k]+s*(a*w*prof*.5)[:,None]+u*(b*w*prof*.5*flat)[:,None]); Tn.append(T[k]); U.append(np.c_[rnd,np.full(n,t)])
    V=np.array(V).reshape(K*3,n,3).transpose(1,0,2).reshape(-1,3); U=np.array(U).transpose(1,0,2).reshape(-1,2); Tn=np.array(Tn).transpose(1,0,2).reshape(-1,3); f=[]
    for k in range(K-1):
        for a in range(3): A=k*3+a; B_=k*3+(a+1)%3; f+=[[A,A+3,B_],[B_,A+3,B_+3]]
    e=(K-1)*3; f+=[[e,e+2,e+1]]; f=np.array(f); F=(f[None]+np.arange(n)[:,None,None]*K*3).reshape(-1,3); return V,F,U,Tn
def join(*M):
    V=[];F=[];U=[];T=[];o=0
    for v,f,u,t in M: V.append(v);F.append(f+o);U.append(u);T.append(t);o+=len(v)
    return np.concatenate(V),np.concatenate(F),np.concatenate(U),np.concatenate(T)
class Head:
    """measurements and shortcuts for one person's head"""
    def __init__(s,V,solid):
        s.V=V; s.S=solid; c=Cut(FB,mask(hairline(RB))); s.scalp=c; P=c.M@V; s.top=P[:,1].max(); s.eye=(joint(V,'eye.L____head')+joint(V,'eye.R____head'))/2; s.j=joint(V,'head____head'); k=P[:,1]>s.eye[1]+.15; s.wx=np.abs(P[k,0]).max(); s.zb=P[:,2].min(); s.zf=P[:,2].max(); s.zc=(s.zb+s.zf)/2; s.c=np.array([0,s.top,s.zc-.02]); s.H=s.top-s.eye[1]
    def cut(s,f): return Cut(FB,mask(f))
    def shell(s,f,o,sub=1):                         # a skin-tight cap under the locks
        c=s.cut(f).sub(sub)
        P=c.M@s.V; N=normals(smooth(P,c.F,3),c.F); e=np.clip(bdist(c.F,P)/.06,0,1); P=P+N*(o*(.15+.85*e))[:,None]; d=nz(P-s.c); T=nz(d-N*np.einsum('ij,ij->i',d,N)[:,None]); return P,c.F,np.c_[(np.sin(theta(P)*47)*.5+.5),np.full(len(P),.12)],T
    def away(s,part=0.):                            # combed away from the crown
        def f(P,N,t): d=nz(P-(s.c+[part,0,0])); return nz(d-N*np.einsum('ij,ij->i',d,N)[:,None])
        return f
def tan(d,N): d=np.broadcast_to(np.asarray(d,float),N.shape); return nz(d-N*np.einsum('ij,ij->i',d,N)[:,None])
def ball(h,c,r,n,L,w,seed,curl=.9,freq=8.,rings=5,squash=1.):      # a puff or bun made of locks
    g=np.random.default_rng(seed); i=np.arange(n)+.5; ph=np.arccos(1-2*i/n); th=np.pi*(1+5**.5)*i; d=np.c_[np.cos(th)*np.sin(ph),np.cos(ph)*squash,np.sin(th)*np.sin(ph)]; X=c+d*r*.62; e=nz(np.cross(d,g.normal(0,1,(n,3))))
    return grow(h.S,X,nz(d),lambda P,N,t:nz(e+N*.35),L,w,rings=rings,lift=.75,curl=curl,freq=freq,hug=0.,seed=seed,noise=.4)
def wrapbun(h,c,r,n,w,seed):                      # hair wound round and round
    g=np.random.default_rng(seed); th=g.random(n)*6.28; el=g.uniform(-.9,1.0,n); d=np.c_[np.cos(th)*np.cos(el),np.sin(el),np.sin(th)*np.cos(el)]; X=c+d*r
    def want(P,N,t): q=nz(P-c); return nz(np.cross([.25,1.,.1],q)+(c+q*r-P)*6)
    return grow(h.S,X,d,want,r*2.6,w,rings=6,lift=.0,stiff=1.6,hug=0.,seed=seed,noise=.05,layer=0)
def toward(c,down=0.): return lambda P,N,t: tan(nz(c-P)+[0,-down,0],N)
def tube(pts,rad,seed=0,sides=5,bump=0.,nb=0):       # braids, locs, straps
    pts=np.asarray(pts,float); K=len(pts); rad=np.broadcast_to(rad,(K,)).astype(float); T=nz(np.gradient(pts,axis=0)); up=np.array([0,0,1.]); V=[];U=[];Tn=[]
    for k in range(K):
        s=nz(np.cross(T[k],up)); u=np.cross(s,T[k]); q=rad[k]*(1+bump*np.sin(k/(K-1)*nb*6.283))
        for a in range(sides): A=a/sides*6.283; V.append(pts[k]+(s*np.cos(A)+u*np.sin(A))*q); U.append([(seed*.37+a*.13)%1,k/(K-1)]); Tn.append(nz(T[k]+(-s*np.sin(A)+u*np.cos(A))*(.8 if bump else .2)*(1 if k%2 else -1)))
    F=[]
    for k in range(K-1):
        for a in range(sides): A=k*sides+a;B_=k*sides+(a+1)%sides; F+=[[A,A+sides,B_],[B_,A+sides,B_+sides]]
    for a in range(1,sides-1): F+=[[0,a,a+1],[(K-1)*sides,(K-1)*sides+a+1,(K-1)*sides+a]]
    return np.array(V),np.array(F),np.array(U),np.array(Tn)
def ropes(h,X,N,want,L,rad,K=9,grav=.6,seed=0,bump=.18,nb=9,lift=.3,cl=.5):
    """locs and braids: round, heavy, hanging off the head and shoulders"""
    g=np.random.default_rng(seed); o=[]; L=np.broadcast_to(L,(len(X),)); P=X.copy(); D=nz(N*lift+want(X,N,0)); path=[P-N*.01]; sub=4; nn=N; jit=g.normal(0,.06,(len(X),3))
    for i in range(K-1):
        for j in range(sub):
            t=(i+1)/(K-1); D=nz(D*.7+nz(want(P,nn,t)+jit)*.3+np.array([0,-1,0])*grav*t); P=P+D*(L/(K-1)/sub)[:,None]; P,nn=h.S.push(P,rad*1.05); P=P-nn*(np.clip(h.S.h-rad*1.05,0,.16)*cl*(P[:,1]>h.eye[1]+.02))[:,None]
        path.append(P.copy())
    path=np.array(path); return join(*[tube(path[:,i],rad*np.r_[.8,np.ones(K-2),.45],i,bump=bump,nb=nb,sides=5) for i in range(len(X))])
def style(name,h,V,seed=3):
    """returns locks for one hairstyle, all measured from this person's own head"""
    c=h.c; H=h.H; line=hairline(RB); e=h.eye; aw=h.away(); g=np.random.default_rng(seed); S=h.S
    if name=='bald': return None
    if name=='buzz': return h.shell(line,.018)
    if name in('beanie','cap'):                       # what shows below a hat
        X,N,R=sample(h.scalp,V,70,seed); k=R[:,1]<5.585; X,N=X[k],N[k]; return join(h.shell(np.minimum(line,5.60-RB[:,1]),.012),grow(S,X,N,lambda P,N,t:tan([0,-1,-.15],N),.16*H/.42,.045,rings=3,lift=.12,seed=seed))
    if name=='crop':                                  # a ginger mop that lost an argument with the wind
        X,N,R=sample(h.scalp,V,150,seed); f=R[:,1]>5.60
        return join(h.shell(line,.02),grow(S,X[~f],N[~f],lambda P,N,t:nz(aw(P,N,t)+tan([0,-.6,.1],N)*.6),.19,.05,rings=4,lift=.25,seed=seed),grow(S,X[f],N[f],lambda P,N,t:nz(tan([.75,.05,.75],N)+N*.35),g.uniform(.24,.42,f.sum()),.062,rings=6,lift=.75,stiff=.5,seed=seed+1,noise=.30,curl=.25,freq=5,hug=.7))
    if name=='bob':
        X,N,R=sample(h.scalp,V,150,seed); a=np.degrees(np.abs(theta(R))); fr=(a<46)&(R[:,1]>5.56); by=e[1]-.36*H/.42; ln=np.clip(X[:,1]-by+np.hypot(X[:,0],X[:,2]-h.zc)*.25,.2,.9)
        fringe=grow(S,X[fr],N[fr],lambda P,N,t:nz(tan([0,-1,.35],N)+N*.05),np.clip(X[fr,1]-e[1]-.055,.12,.5)*1.12,.06,rings=6,lift=.12,stiff=.9,seed=seed,noise=.03,layer=.012,taper=.92,tip=.7,cling=.3,low=e[1]+.12)
        return join(h.shell(line,.02),fringe,grow(S,X[~fr],N[~fr],lambda P,N,t:nz(tan([0,-1,0],N)*(1+t)+aw(P,N,t)*.45*(1-t)-np.c_[P[:,0],0*P[:,0],P[:,2]-h.zc]*1.5*t),ln[~fr]*1.05,.085,rings=6,lift=.02,stiff=1.1,seed=seed,noise=.03,layer=.03,cling=.45,low=e[1]+.02,taper=.93,tip=.7))
    if name in('curls','puffs','mop'):
        n=165; X,N,R=sample(h.scalp,V,n,seed); up=np.clip((R[:,1]-5.3)/.4,0,1); return join(h.shell(line,.035),grow(S,X,N,lambda P,N,t:nz(N*(.55-.5*t)+aw(P,N,t)*.6+np.array([0,.1,0])),(.17+.22*up),.062,rings=7,lift=.85,stiff=.6,curl=1.5,freq=9.5,seed=seed,noise=.4,hug=.6,layer=.05,tip=.4,taper=.8))
    if name=='puff':                                  # two round puffs, high on the head
        cs=[np.array([m*h.wx*.78,h.top+.05,h.zc]) for m in(1,-1)]; X,N,R=sample(h.scalp,V,120,seed); w=lambda P,N,t: tan(np.where(P[:,:1]>0,cs[0]-P,cs[1]-P),N); ln=np.minimum(np.linalg.norm(X-cs[0],axis=1),np.linalg.norm(X-cs[1],axis=1))
        return join(h.shell(line,.018),grow(S,X,N,w,ln*.8,.055,rings=4,lift=.05,stiff=1.2,seed=seed,noise=.04,layer=.008,tip=.5),*[ball(h,q,.21,84,.17,.052,seed+i,curl=1.5,freq=9) for i,q in enumerate(cs)])
    if name=='twin':
        cs=[np.array([m*(h.wx+.02),e[1]+.20*H/.42,h.zc-.12]) for m in(1,-1)]; X,N,R=sample(h.scalp,V,120,seed); w=lambda P,N,t: tan(np.where(P[:,:1]>0,cs[0]-P,cs[1]-P),N); ln=np.minimum(np.linalg.norm(X-cs[0],axis=1),np.linalg.norm(X-cs[1],axis=1)); o=[h.shell(line,.018),grow(S,X,N,w,ln*.85,.055,rings=5,lift=.05,stiff=1.2,seed=seed,noise=.03,layer=.008,tip=.5)]
        for i,q in enumerate(cs): m=1 if i==0 else -1; k=50; d=nz(g.normal(0,1,(k,3))*[.6,1,1]+[m*1.1,0,0]); o.append(grow(S,q+d*.045,d,lambda P,N,t:nz(np.array([m*.8*(1-t),-.35-1.1*t,-.2])+N*.35),g.uniform(.45,.66,k),.062,rings=7,lift=.8,curl=1.2,freq=7,seed=seed+i,noise=.25,hug=.8,tip=.35))
        return join(*o)
    if name in('topknot','bun'):
        q=np.array([0,h.top+(.07 if name=='topknot' else -.01),h.zc-(.02 if name=='topknot' else .10)]); X,N,R=sample(h.scalp,V,150,seed); ln=np.linalg.norm(X-q,axis=1); o=[h.shell(line,.018)]
        if name=='bun': return join(*o,grow(S,X,N,toward(q),ln*.95,.06,rings=6,lift=.0,stiff=1.1,seed=seed,noise=.05,layer=.014,tip=.6,curl=.10,cling=.4),wrapbun(h,q+[0,.12,-.02],.165,52,.062,seed))
        k=sample(h.scalp,V,46,seed+4); r=ropes(h,k[0],k[1],toward(q),np.linalg.norm(k[0]-q,axis=1)*1.0,.026,K=6,grav=0,seed=seed,lift=.05,nb=5,cl=0.); a=np.linspace(0,6.283,15)[:-1]; o.append(r)
        for i,t in enumerate(a): d=np.array([np.cos(t),0,np.sin(t)]); R0=.10+.05*g.random(); o.append(tube([q+d*.05,q+d*.10+[0,.08,0],q+d*R0*1.3+[0,.17+.05*g.random(),0],q+d*R0*1.9+[0,.16,0],q+d*(R0*2.3)+[0,.06-.10*g.random(),0]],.031*np.r_[1,1.05,1,.95,.5],i,bump=.15,nb=5,sides=5))
        return join(*o)
    if name=='hightop':
        X,N,R=sample(h.scalp,V,230,seed); t_=R[:,1]>5.61; o=[h.shell(line,.018)]; Y=X[t_]; top=h.top+.24; hgt=top-Y[:,1]; o.append(grow(S,Y,N[t_],lambda P,N,t:np.tile([0,1.,.0],(len(P),1))+np.c_[P[:,0]*.35,0*P[:,0],(P[:,2]-h.zc)*.35],hgt,.075,rings=5,lift=.1,stiff=1.6,hug=0,seed=seed,noise=.05,curl=.35,freq=16,tip=.95,taper=.95,flat=.9)); return join(*o)
    if name=='spike':
        X,N,R=sample(h.scalp,V,150,seed); t_=R[:,1]>5.50; u=np.clip((R[t_,1]-5.5)/.3,0,1); return join(h.shell(line,.025),grow(S,X[~t_],N[~t_],lambda P,N,t:nz(aw(P,N,t)+tan([0,-.4,-.6],N)),.13,.05,rings=3,lift=.2,seed=seed),grow(S,X[t_],N[t_],lambda P,N,t:nz(N*1.0+np.array([0,.55,-.10])+aw(P,N,t)*.25),.15+.22*u,.088,rings=5,lift=1.,stiff=.35,seed=seed,noise=.20,hug=.3,tip=.03,taper=.25,flat=.75))
    if name in('long','veil','mane'):
        X,N,R=sample(h.scalp,V,185 if name!='mane' else 165,seed); a=np.degrees(np.abs(theta(R))); by=h.j[1]-{'long':.62,'veil':.78,'mane':.45}[name]; sd=np.sign(X[:,0]); part=.0 if name=='long' else (.11 if name=='veil' else -.10)
        vs=((X[:,0]<-.105)&(X[:,0]>-.20)&(a<54)) if name=='veil' else np.zeros(len(X),bool)       # one curtain falls over one eye
        ln=np.clip(X[:,1]-by,.25,1.7)*(1.08 if name!='mane' else 1.15)
        def w(P,N,t):
            s=np.where(X[:,0]>part,1.,-1.); f0=np.clip((75-a)/45,0,1); near=np.clip((h.wx*1.02-np.abs(P[:,0]))/.12,0,1)*f0; d=np.c_[s*np.where(vs,.10*(1-t),(1.3 if name=='mane' else .42)*(1-t)**2+near*1.5),np.full(len(P),-1.),np.where(vs,.30*(1-t),-.12-.55*f0*(1-t))]; return nz(tan(d,N)*(1-.35*t)+d*.35*t+(N*.30 if name=='mane' else 0))
        return join(h.shell(line,.022),grow(S,X,N,w,ln,.066 if name!='mane' else .078,rings=7,cling=.22 if name=='mane' else .5,low=e[1]+.05,lift=.12 if name=='mane' else .0,grav=.25,stiff=.7,curl={'long':.32,'veil':.05,'mane':1.0}[name],freq={'long':3.2,'veil':2,'mane':4.0}[name],seed=seed,noise=.05 if name=='veil' else .14,layer=.035 if name!='mane' else .11,tip=.25,taper=.6))
    if name in('waves','sleek'):                      # long and loose with a side part, or long and straight tucked behind the shoulders
        wv=name=='waves'; X,N,R=sample(h.scalp,V,250,seed); a=np.degrees(np.abs(theta(R))); by=h.j[1]-(.60 if wv else .66); part=-.10 if wv else .09; ln=np.clip(X[:,1]-by,.3,1.7)*1.08
        def w(P,N,t):
            s=np.where(X[:,0]>part,1.,-1.); f0=np.clip((80-a)/45,0,1); near=np.clip((h.wx*1.05-np.abs(P[:,0]))/.12,0,1)*f0; d=np.c_[s*((1.5 if wv else 1.1)*(1-t)**2+near*1.9),np.full(len(P),-1.),(.10 if wv else -.05)*f0*(1-t)**2-.10-.70*f0*(1-t)]; return nz(tan(d,N)*(1-.35*t)+d*.35*t+(N*.06*(1-t) if wv else 0))
        return join(h.shell(line,.024),grow(S,X,N,w,ln,.072 if wv else .066,rings=8,cling=.38 if wv else .5,low=e[1]+.02,lift=.10 if wv else .03,grav=.25,stiff=.8,curl=.46 if wv else .04,freq=3.0 if wv else 2,seed=seed,noise=.05 if wv else .03,layer=.07 if wv else .03,tip=.25,taper=.65))
    if name in('sweep','back','tousle','quiff'):      # short sides, longer on top
        X,N,R=sample(h.scalp,V,{'back':260,'sweep':240}.get(name,190),seed); up=R[:,1]>(5.50 if name=='back' else 5.585); a=np.degrees(np.abs(theta(R))); fr=np.clip((60-a)/45,0,1); sg=np.sign(X[:,0]+1e-6)
        if name=='sweep': d=lambda P,N,t: nz(tan(np.c_[np.full(len(P),.95),np.full(len(P),.10),np.full(len(P),-.75-.2*t)],N)); L=.26+.12*fr[up]; q=dict(lift=.10,curl=.06,freq=4,noise=.05,layer=.075,cling=.45); wd=.058
        elif name=='back': d=lambda P,N,t: nz(tan(np.c_[sg[up]*.22,np.full(len(P),-.10-1.1*t),np.full(len(P),-1.)],N)); L=.62+.18*fr[up]; q=dict(lift=.08,curl=.16,freq=4,noise=.05,layer=.08,cling=.45); wd=.060
        elif name=='quiff': d=lambda P,N,t: nz(tan(np.c_[np.full(len(P),.25),np.full(len(P),.2),np.full(len(P),-.8)],N)+N*(.45*(1-t)**2)); L=.17+.15*fr[up]; q=dict(lift=.45,curl=.08,freq=5,noise=.08,layer=.05,cling=.25); wd=.056
        else: d=lambda P,N,t: nz(tan(np.c_[.55-1.0*(X[up,0]<-.04),-.15-.7*t*(1-fr[up]),-.35-.5*(1-fr[up])],N)+N*.20*(1-t)); L=.30+.14*g.random(up.sum()); q=dict(lift=.35,curl=.55,freq=4.5,noise=.14,layer=.08,cling=.22); wd=.058
        k=~up; low_=np.clip((R[k,1]-5.2)/.35,0,1)
        return join(h.shell(line,.022),grow(S,X[k],N[k],lambda P,N,t:nz(aw(P,N,t)*.5+tan([0,-.8,-.55],N)),(.10 if name!='back' else .22)+(.10 if name=='tousle' else .05)*low_,.05,rings=4,lift=.15,curl=.3 if name=='tousle' else 0.,seed=seed,noise=.08,layer=.015),grow(S,X[up],N[up],d,L,wd,rings=7,stiff=.55,seed=seed+1,hug=.95,tip=.2,taper=.6,**q))
    if name=='braids':
        X,N,R=sample(h.scalp,V,46,seed); q=np.array([0,h.top-.10,h.zb]); a=np.degrees(np.abs(theta(R)))
        def w(P,N,t): s=np.sign(X[:,0])*(np.abs(X[:,0])>.06); d=np.c_[s*.30*(1-t),np.full(len(P),-.9*t-.15),np.full(len(P),-1.1*(1-t)**1.5)]; return tan(d,N)*(1-.4*t)+d*.4*t
        return join(h.shell(line,.018),ropes(h,X,N,w,np.clip(X[:,1]-h.j[1]+.62,.5,1.5)*1.15,.030,K=9,grav=.5,seed=seed,nb=14,lift=.05))
    if name=='locs':
        X,N,R=sample(h.scalp,V,54,seed)
        def w(P,N,t): s=np.where(X[:,0]>.0,1.,-1.); d=np.c_[s*(1-t)**2*1.0,np.full(len(P),-.9),np.full(len(P),-.35*(1-t))]; return tan(d,N)*(1-.35*t)+d*.35*t
        return join(h.shell(line,.02),ropes(h,X,N,w,np.clip(X[:,1]-h.j[1]+.40,.45,1.4)*g.uniform(.9,1.12,len(X)),.042,K=7,grav=.45,seed=seed,nb=6,bump=.10,lift=.35))
    if name=='horseshoe':
        f=np.minimum(line,5.565-RB[:,1]+.0*x); c2=h.cut(f); X,N,R=sample(c2,V,120,seed); o=[h.shell(f,.02),grow(S,X,N,lambda P,N,t:nz(tan([0,-.25,-1.],N)+N*.4),g.uniform(.14,.24,len(X)),.05,rings=5,lift=.7,curl=.6,freq=8,seed=seed,noise=.3,hug=.7)]
        X=[];N=[]; P=h.scalp.M@V; nn=normals(P,h.scalp.F); R=h.scalp.M@RB
        for q in np.linspace(.02,.24,7): i=np.argmin(np.linalg.norm(R-[-.225,5.66,ZC+q-.06],axis=1)); X.append(P[i]);N.append(nn[i])
        o.append(grow(S,np.array(X),np.array(N),lambda P,N,t:tan([1.,.06,.12],N),.60,.030,rings=9,lift=.0,stiff=1.2,seed=seed,noise=.05,layer=.006,taper=.5,tip=.1,cling=.8)); return join(*o)
    if name=='paper': 
        X,N,R=sample(h.scalp,V,110,seed); k=R[:,1]<5.555; return join(h.shell(np.minimum(line,5.60-RB[:,1]),.02),grow(S,X[k],N[k],lambda P,N,t:nz(tan([0,-.8,.25],N)+N*.25),.15,.05,rings=4,lift=.4,curl=.5,freq=7,seed=seed,noise=.25))
    raise KeyError(name)
def hang(P,h,long):                                 # long hair swings on two springs below the ears
    W=np.zeros((len(P),len(BONES))); 
    if not long: W[:,BI['head']]=1; return W
    a=sst(h.eye[1]-.02,h.eye[1]-.42,P[:,1]); b=sst(h.eye[1]-.40,h.eye[1]-.95,P[:,1]); W[:,BI['head']]=1-a; W[:,BI['hair1']]=a*(1-b); W[:,BI['hair2']]=a*b; return W
# ---- brows, moustaches and beards ----
def rows(h,V,pts,n,seed,spread):                    # roots scattered along a line on the face
    g=np.random.default_rng(seed); pts=np.asarray(pts,float); t=np.sort(g.random(n)); s=np.linspace(0,1,len(pts)); xy=np.c_[np.interp(t,s,pts[:,0]),np.interp(t,s,pts[:,1])]+g.uniform(-1,1,(n,2))*np.interp(t,s,pts[:,2])[:,None]*[.3,1]*spread; f,b=front(xy); X=np.einsum('ij,ijk->ik',b,V[f]); a=V[f]; N=nz(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0])); return X,N,t,xy
def brows(h,V,B,seed=5):
    o=[]; th=B.get('t',1)*.72
    if th<=0: return None
    for m in(1,-1):
        up=B.get('h',0)*.012+(.018 if B.get('one') and m>0 else 0); ar=B.get('arch',.5); a=B.get('a',0); L=[(.042,5.452+up-a*.012,.015),(.085,5.470+up+.006*ar,.018),(.135,5.480+up+.014*ar,.013),(.19,5.462+up+a*.006,.004)]; n=int(26+16*th); X,N,t,xy=rows(h,V,[(m*q[0],q[1],q[2]*th) for q in L],n,seed+(m>0),1.)
        o.append(grow(h.S,X,N,lambda P,N,u:tan(np.c_[np.full(len(P),m*1.),.75-1.25*t,0*t],N),(.052+.018*np.sin(t*3.1))*(.7+.3*th),.0145*(.75+.35*th),rings=2,lift=.14,seed=seed,noise=.10,margin=.002,layer=.006,tip=.1,taper=.4,root=.8,hug=1.))
    return join(*o)
def fmask(name):
    a=np.degrees(np.abs(theta(RB))); X,Y=ax,y; lips=np.hypot(X/.090,(Y-5.153)/.040)-1
    if name=='stash': return mask(np.minimum.reduce([(5.232-X*.35-Y),lips*.05+(Y-5.17)*.6,(Y-5.165),.125-X,z-.35])*1.)
    if name=='beard': up=np.interp(a,[0,12,24,36,50,64,74,82],[5.24,5.225,5.160,5.150,5.185,5.28,5.40,5.35]); return mask(np.minimum.reduce([up-Y,lips*.09,Y-4.985,(84-a)*.01,z-.12]))
    if name=='goatee': return mask(np.minimum.reduce([np.minimum(5.225-Y,.115-X*np.where(Y<5.12,1.25,1)),lips*.09,Y-5.0,z-.36,np.where((Y>5.13)&(X<.02)&(Y<5.17),-1,1)]))
    if name=='chops': return mask(np.minimum.reduce([a-40,82-a,np.interp(a,[40,55,66,76,84],[5.16,5.27,5.42,5.45,5.36])-Y,Y-5.06]))
    if name=='soul': return mask(np.minimum.reduce([.026-X,5.118-Y,Y-5.055,z-.4]))
def beard(name,h,V,seed=9):
    f=fmask({'big':'beard','big_stash':'stash'}.get(name,name)); c=Cut(FB,f); g=np.random.default_rng(seed)
    n={'big':150,'stash':64,'big_stash':60,'beard':210,'goatee':120,'chops':80,'soul':26}[name]; X,N,R=sample(c,V,n,seed); s=np.sign(X[:,0]+1e-6); a=np.abs(R[:,0])
    if name in('stash','big_stash'): d=lambda P,N,t: np.c_[s*(.35+a*9+.6*t),-.95+a*3.5+.35*t,np.full(len(P),.12)]; L=(.085+a*.65)*(1. if name=='stash' else .80); wd=.03; q=dict(rings=5,lift=.45,stiff=.6,curl=.12,layer=.02)
    elif name=='big': low=np.clip((5.22-R[:,1])/.2,0,1); L=.12+.30*low*np.exp(-(a/.2)**2)+.10*low; wd=.062; d=lambda P,N,t: np.c_[P[:,0]*(.6-1.3*t),np.full(len(P),-1.),.42*(1-t)*np.ones(len(P))]; q=dict(rings=6,lift=.5,stiff=.55,curl=.42,freq=5,layer=.035,grav=.1)
    else: L=(.055 if name!='beard' else .048+.045*np.exp(-(a/.12)**2)*(R[:,1]<5.11)) if name!='goatee' else np.where(R[:,1]>5.16,.030,.055)+.09*np.exp(-(a/.05)**2)*(R[:,1]<5.09); wd=.019 if name!='beard' else .030; d=lambda P,N,t: np.c_[P[:,0]*.3+np.where(R[:,1]>5.16,np.sign(X[:,0])*.9,0),np.full(len(P),-1.),np.full(len(P),.15)]; q=dict(rings=3 if name!='goatee' else 4,lift=.3,layer=.008)
    P=c.M@V; Nn=normals(P,c.F); e=np.clip(bdist(c.F,P)/.03,0,1); sh=(P+Nn*(.012*e+.001)[:,None],c.F,np.c_[np.full(len(P),.5),np.full(len(P),.1)],tan([0,-1,0],Nn)); return join(sh,grow(h.S,X,N,d,L,wd,seed=seed,margin=.006,noise=.16,tip=.15,taper=.5,**q))

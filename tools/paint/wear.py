import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Clothes: cut from the body surface, let out, then draped with a small cloth simulation so they hang on each person."""
import numpy as np, ctypes
from scipy.spatial import cKDTree
from scipy import sparse
from mh import *
C=ctypes.CDLL(HERE+'cloth.so'); fp=np.ctypeslib.ndpointer(np.float32,flags='C'); ip=np.ctypeslib.ndpointer(np.int32,flags='C')
C.drape.argtypes=[ctypes.c_int,fp,fp,fp,ctypes.c_int,ip,fp,fp,fp,ip,fp,ctypes.c_float,ctypes.c_int,ctypes.c_int,ctypes.c_float,ctypes.c_float]
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
NB=13380
def norm_scale(V): return 1.66/(joint(V,'upperarm01.L____head')[1]-joint(V,'upperleg01.L____head')[1])
def norm(V):
    s=norm_scale(V); return (V-[0,V[:NB,1].min(),0])*s
RB=norm(BASE); FB=tris('body')
# which of our bones moves each vertex
MAPB={'hips':('root','pelvis','spine05'),'spine':('spine04','spine03'),'chest':('spine02','spine01','breast'),'neck':('neck01','neck02','neck03'),'clav':('clavicle','shoulder01'),'arm':('upperarm',),'fore':('lowerarm',),'hand':('wrist','metacarpal','finger'),'thigh':('upperleg',),'shin':('lowerleg',),'foot':('foot','toe')}
BONES=['hips','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR','hair1','hair2']; BI={n:i for i,n in enumerate(BONES)}
W0=np.zeros((NV,len(BONES)))
for b,l in WT.items():
    nm,sd=(b[:-2],b[-1]) if b[-2:] in('.L','.R') else (b,''); t='head'
    for k,v in MAPB.items():
        if any(nm.startswith(q) for q in v): t=k+(sd if k in('clav','arm','fore','hand','thigh','shin','foot') else ''); break
    a=np.array(l); idx=a[:,0].astype(int)
    if nm=='lowerarm02': np.add.at(W0[:,BI[t]],idx,a[:,1]*.7); np.add.at(W0[:,BI['hand'+sd]],idx,a[:,1]*.3)
    else: np.add.at(W0[:,BI[t]],idx,a[:,1])
W0/=np.maximum(W0.sum(1,keepdims=True),1e-9)
wsum=lambda names:sum(W0[:,BI[n+s]] for n in names for s in 'LR')
class Cut:
    """a piece of the body surface, cut along f>=0. Every point is a blend of two body vertices, so it fits everyone."""
    def __init__(s,F,f):
        f=np.asarray(f,float); keep={}; A=[];Bv=[];T=[]; out=[]
        def vid(a,b=None):
            k=(a,a) if b is None else (min(a,b),max(a,b))
            if k in keep: return keep[k]
            keep[k]=len(A)
            if b is None: A.append(a);Bv.append(a);T.append(0.)
            else: a,b=k; A.append(a);Bv.append(b);T.append(f[a]/(f[a]-f[b]))
            return keep[k]
        for t in F[(f[F]>0).any(1)]:
            poly=[]
            for i in range(3):
                a,b=t[i],t[(i+1)%3]
                if f[a]>0: poly.append(vid(a))
                if (f[a]>0)!=(f[b]>0): poly.append(vid(a,b))
            for i in range(1,len(poly)-1): out.append([poly[0],poly[i],poly[i+1]])
        n=len(A); r=np.arange(n); s.M=sparse.csr_matrix((np.r_[1-np.array(T),np.array(T)],(np.r_[r,r],np.r_[A,Bv])),shape=(n,NV)); s.F=np.array(out)
    def refine(s,f):                                # finer triangles only where f>0, with no gaps at the border
        F=s.F; v=(s.M@np.asarray(f,float))>0; hit=v[F].all(1); E=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,inv=np.unique(E,axis=0,return_inverse=True); inv=inv.ravel(); m=np.zeros(len(u),bool); m[inv.reshape(3,-1)[:,hit].ravel()]=True; id=np.full(len(u),-1); n=s.M.shape[0]; k=int(m.sum()); id[m]=n+np.arange(k); q=u[m]; r=np.arange(k); S=sparse.csr_matrix((np.full(2*k,.5),(np.r_[r,r],np.r_[q[:,0],q[:,1]])),shape=(k,n)); s.M=sparse.vstack([s.M,S@s.M]).tocsr(); o=[]; e=id[inv.reshape(3,-1)]
        for t in range(len(F)):
            a,b,c=F[t]; x_,y_,z_=e[:,t]; w=[x_>=0,y_>=0,z_>=0]; k_=sum(w)
            if k_==0: o.append([a,b,c]); continue
            if k_==3: o+=[[a,x_,z_],[x_,b,y_],[z_,y_,c],[x_,y_,z_]]; continue
            while not(w[0] and (k_==1 or w[1])): a,b,c=b,c,a; x_,y_,z_=y_,z_,x_; w=[w[1],w[2],w[0]]
            if k_==1: o+=[[a,x_,c],[x_,b,c]]
            else: o+=[[x_,b,y_],[a,x_,y_],[a,y_,c]]
        s.F=np.array(o); return s
    def sub(s,k=1):
        s.F0=s.F; s.n0=s.M.shape[0]
        for _ in range(k):
            F=s.F; e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,inv=np.unique(e,axis=0,return_inverse=True); inv=inv.ravel(); n=s.M.shape[0]; m=len(u); r=np.arange(m)
            S=sparse.csr_matrix((np.full(2*m,.5),(np.r_[r,r],np.r_[u[:,0],u[:,1]])),shape=(m,n)); s.M=sparse.vstack([s.M,S@s.M]).tocsr(); a,b,c=[n+inv[i*len(F):(i+1)*len(F)] for i in range(3)]
            s.F=np.concatenate([np.stack([F[:,0],a,c],1),np.stack([a,F[:,1],b],1),np.stack([c,b,F[:,2]],1),np.stack([a,b,c],1)])
        return s
def edges(F):
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); return u,u[c==1]
def bends(F):
    d={}; o=[]
    for t in F:
        for i in range(3):
            k=(min(t[i],t[(i+1)%3]),max(t[i],t[(i+1)%3])); q=t[(i+2)%3]
            if k in d: o.append((d[k],q))
            else: d[k]=q
    return np.array(o)
def smooth(P,F,it,lam=.5,fix=None):
    u,_=edges(F); n=len(P); A=sparse.csr_matrix((np.ones(2*len(u)),(np.r_[u[:,0],u[:,1]],np.r_[u[:,1],u[:,0]])),shape=(n,n)); d=np.asarray(A.sum(1)).ravel(); P=P.copy()
    for _ in range(it):
        Q=P+lam*(A@P/np.maximum(d,1)[:,None]-P); P=Q if fix is None else np.where(fix[:,None],P,Q)
    return P
def bdist(F,P):           # distance to the cut edge along the surface, roughly
    _,b=edges(F); ends=P[np.unique(b)]; return cKDTree(ends).query(P)[0]
class Sdf:
    def __init__(s,V,F,h=.04):
        c=(np.abs(V[:NB,0])<1.35)&(V[:NB,1]>.75); lo=V[:NB][c].min(0)-.35; hi=V[:NB][c].max(0)+.35; hi[1]=joint(V,"neck01____head")[1]+.75
        s.h=h; s.lo=np.array(lo,np.float32); s.n=np.ceil((np.array(hi)-lo)/h).astype(np.int32)+1; N=normals(V,F); g=np.stack(np.meshgrid(*[s.lo[i]+np.arange(s.n[i])*h for i in range(3)],indexing='ij'),-1).reshape(-1,3)
        fc=(V[F[:,0]]+V[F[:,1]]+V[F[:,2]])/3; fn=N[F].mean(1); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-9; idx=np.unique(F); X=np.r_[V[idx],fc]; NN=np.r_[N[idx],fn]; d,i=cKDTree(X).query(g,k=3); sd=(np.einsum('ijk,ijk->ij',g[:,None]-X[i],NN[i])).mean(1); s.g=np.where(sd>0,d[:,0],-d[:,0]).astype(np.float32); near=d[:,0]<.12; s.g[near]=np.einsum('ij,ij->i',g-X[i[:,0]],NN[i[:,0]])[near]; s.g=s.g.reshape(s.n); import scipy.ndimage as nd; s.g=np.ascontiguousarray(nd.gaussian_filter(s.g,.7)).astype(np.float32)
    def drape(s,P,F,off,pin,steps=70,iters=46,grav=9.,fric=.25,shrink=1.,bend=.12):
        u,_=edges(F); b=bends(F); E=np.r_[u,b].astype(np.int32); L=np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1)*shrink; K=np.r_[np.full(len(u),.9),np.full(len(b),bend)]; o=np.random.default_rng(0).permutation(len(E)); Q=np.ascontiguousarray(P,np.float32).copy()
        C.drape(len(Q),Q,np.ascontiguousarray(pin,np.float32),np.ascontiguousarray(off,np.float32),len(E),np.ascontiguousarray(E[o]),L[o].astype(np.float32),K[o].astype(np.float32),s.g.ravel(),s.n,s.lo,s.h,steps,iters,grav,fric); return Q.astype(float)
# ---- cutting patterns, in the shared base pose ----
x,y,z=RB[:,0],RB[:,1],RB[:,2]; ax=np.abs(x); warm=wsum(['arm','fore','hand']); body=np.arange(NV)<NB
def neckline(rx=.225,cy=5.02,ryf=.42,ryb=.18): return np.minimum(np.hypot(x/rx,(y-cy)/np.where(z>.10,ryf,ryb))-1,np.where(y>cy,-1,9))*.25
limit=.405+.055*sst(4.66,4.36,y)+.22*sst(4.30,4.10,y)+.25*sst(3.62,3.5,y)
f_jersey=np.minimum.reduce([neckline(),limit-ax,y-2.86]); f_jersey[~body]=-1
f_shorts=np.minimum.reduce([3.42-y,y-1.72,.95-ax]); f_shorts[~body]=-1
armax=(lambda s:((ax-s[0])*.64-(y-s[1])*.77))(RB[SK['joints']['upperarm01.L____head']].mean(0))
f_tee=np.minimum.reduce([neckline(.21,4.99,.22,.10),np.where((ax>.40)&(y>3.3),.42-armax,1.),np.where((y<4.12)&(ax<.62),y-3.7,1.),y-3.2]); f_tee[~body]=-1
JER=Cut(FB,f_jersey).refine(y-4.02).sub(1); SHO=Cut(FB,f_shorts).sub(1); TEE=Cut(FB,f_tee)
def soft(cut,V,off,it=14):
    P0=cut.M@V; Ps=smooth(P0,cut.F,it); return Ps+normals(Ps,cut.F)*np.broadcast_to(off,(len(Ps),))[:,None]
def over(Q,A,FA,gap,reach=.35):      # keep a top layer outside the one below it
    n=normals(A,FA); t=cKDTree(A)
    for _ in range(3):
        d,i=t.query(Q,k=4); s=np.einsum('ijk,ijk->ij',Q[:,None]-A[i],n[i]).mean(1); m=np.clip(gap-s,0,reach)*(d[:,0]<reach); Q=Q+n[i].mean(1)*m[:,None]
    return Q
def ease(P,F):                      # iron out the tiny puckers where the body mesh is very dense
    u,_=edges(F); n=len(P); l=np.linalg.norm(P[u[:,0]]-P[u[:,1]],axis=1); A=sparse.csr_matrix((np.ones(2*len(u)),(np.r_[u[:,0],u[:,1]],np.r_[u[:,1],u[:,0]])),shape=(n,n)); d=np.asarray(A.sum(1)).ravel(); m=np.zeros(n); np.add.at(m,u[:,0],l); np.add.at(m,u[:,1],l); m/=d; w=(m<.42*np.median(m)).astype(float)
    for _ in range(7): w=np.maximum(w,(A@w/d)*1.0)
    w=np.clip(w*2.2,0,1)[:,None]
    for _ in range(90): P=P+(A@P/d[:,None]-P)*.6*w
    return P
def uniform(V,S,loose=0.):
    R=SHO.M@RB; P=soft(SHO,V,.045+.15*sst(3.2,1.8,R[:,1])); sh=S.drape(P,SHO.F,np.full(len(R),.03),(R[:,1]>3.33)*.7)
    R=JER.M@RB; ry=R[:,1]; P=soft(JER,V,.05+(.10+.12*loose)*sst(4.6,3.2,ry)); je=S.drape(P,JER.F,.03+.05*sst(3.7,3.3,ry),(ry>4.74)*.5); je=ease(over(je,sh,SHO.F,.03),JER.F); return sh,je
if __name__=='__main__':
    from look import view; import cv2,time,sys
    from cast import make
    ims=[]
    for id in (sys.argv[1] if len(sys.argv)>1 else 'juno,tater,zuri,drift,pike,beak,nana,ledge').split(','):
        V=norm(make(id)); N=normals(V,FB); S=Sdf(V,FB); t=time.time(); sh,je=uniform(V,S); hide=(f_jersey<.10)&(f_shorts<.12); Fb=FB[hide[FB].any(1)]
        m=[(V,Fb,N,(150,180,225)),(sh,SHO.F,normals(sh,SHO.F),(90,160,60)),(je,JER.F,normals(je,JER.F),(60,80,220))]; ims.append(view(m,(430,820),.35,(0,3.25,0),6.7))
    print(time.time()-t); cv2.imwrite(HERE+'t1.png',np.vstack([np.hstack(ims[:4]),np.hstack(ims[4:8])]))

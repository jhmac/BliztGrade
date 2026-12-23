import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
import numpy as np,cv2,ctypes
L=ctypes.CDLL(HERE+'knife.so'); SD=np.dtype([('x','f4'),('y','f4'),('ang','f4'),('len','f4'),('wid','f4'),('curv','f4'),('load','f4'),('dry','f4'),('c0','f4',3),('c1','f4',3),('seed','i4'),('kind','i4')]); fp=lambda a:a.ctypes.data_as(ctypes.c_void_p)
hx=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],np.float32)/255
class Canvas:
    def __init__(s,w,h,seed=1): s.w,s.h=w,h; s.C=np.ones((h,w,3),np.float32)*np.array([.955,.945,.93],np.float32); s.H=np.zeros((h,w),np.float32); s.g=np.random.default_rng(seed); s.u=h/1000.
    avoid=None; A=None
    def lay(s,x,y,ang,ln,wd,c0,c1=None,curv=0.,load=1.,dry=.3,kind=0):
        if kind==1 and s.avoid is not None:
            k=~s.avoid[np.clip(y.astype(int),0,s.h-1),np.clip(x.astype(int),0,s.w-1)]; f=lambda v:v[k] if isinstance(v,np.ndarray) and v.ndim and len(v)==len(k) else v; x,y,ang,ln,wd,c0,c1,curv,load=[f(v) for v in(x,y,ang,ln,wd,c0,c1,curv,load)]
        n=len(x); a=np.zeros(n,SD); a['x'],a['y'],a['ang'],a['len'],a['wid'],a['curv'],a['load'],a['dry']=x,y,ang,ln,wd,curv,load,dry; a['c0']=np.clip(c0,0,1); a['c1']=np.clip(c0 if c1 is None else c1,0,1); a['seed']=s.g.integers(1,60000,n); a['kind']=kind; L.lay(fp(s.C),fp(s.H),None if s.A is None else fp(s.A),s.w,s.h,fp(a),n)
    def ground(s):
        """white canvas, troweled"""
        g,u=s.g,s.u
        for ln,wd,n in((230,90,260),(150,52,420),(90,30,420)):
            x=g.uniform(0,s.w,n); y=g.uniform(0,s.h,n); a=1.2*np.sin(x/s.w*4.1+1)+1.1*np.cos(y/s.h*3.3)+g.normal(0,.55,n); b=np.array([.955,.945,.93]); t=g.normal(0,1,(n,1)); c0=b+t*np.array([.018,.018,.020]); c1=c0-np.abs(g.normal(0,.030,(n,1)))*np.array([1.2,1.,.7]); s.lay(x,y,a,ln*u*g.uniform(.6,1.3,n),wd*u*g.uniform(.6,1.2,n),c0,c1,g.normal(0,.18,n),2.3*u*g.uniform(.6,1.3,n),.25)
    def burst(s,cx,cy,r,pal,n=900,squash=.85,aim=None,spread=9.,tip='#fdf6ea',core=None,load=3.4,inner=.02,ret=False):
        """color thrown outward from a point: long ragged strokes, dark and saturated inside, bright at the tips"""
        g,u=s.g,s.u; P=np.array([hx(c) for c in pal]); t=np.sort(g.uniform(inner,1.,n)**.72)[::-1]; an=g.uniform(-np.pi,np.pi,n)
        if aim is not None: an=aim+g.normal(0,spread,n)
        lob=1+.34*np.sin(an*3+g.uniform(0,6))+.22*np.sin(an*7+g.uniform(0,6))+.12*np.sin(an*13+g.uniform(0,6)); rr=r*t*lob; x=cx+np.cos(an)*rr; y=cy+np.sin(an)*rr*squash; tw=np.arctan2(np.sin(an)*squash,np.cos(an))+g.normal(0,.30,n)+.25*np.sin(rr/r*4+an*2)
        i=np.clip((an/np.pi*.5+.5)*len(P)*1.0+g.normal(0,.7,n),0,len(P)-1e-3).astype(int); c0=P[i]; c1=P[np.clip(i+g.integers(-1,2,n),0,len(P)-1)]; w=np.clip((t-.62)/.38,0,1)[:,None]*g.uniform(0,.85,(n,1)); c0=c0*(1-w)+hx(tip)*w; dk=np.clip((.42-t)/.42,0,1)[:,None]*g.uniform(.1,.7,(n,1)); c0=c0*(1-dk)+(hx(core) if core else c0*.45)*dk; c0=c0*(1+g.normal(0,.09,(n,1))); c1=c1*(1+g.normal(0,.12,(n,1)))
        big=g.random(n)<.22; ln=r*g.uniform(.12,.36,n)*(.55+.6*t)*np.where(big,1.15,1); wd=r*g.uniform(.030,.105,n)*(1.15-.55*t)*np.where(big,1.7,1); q=(x,y,tw,ln,wd,c0,c1,g.normal(0,.22,n),load*u*g.uniform(.6,1.4,n),np.clip(.15+.65*t+g.normal(0,.12,n),0,1))
        if ret: return q
        s.lay(*q)
    def spatter(s,cx,cy,r,pal,n=420,aim=None,spread=1.,load=2.6,big=1.,squash=1.):
        g,u=s.g,s.u; P=np.array([hx(c) if isinstance(c,str) else c for c in pal]); an=g.uniform(-np.pi,np.pi,n) if aim is None else aim+g.normal(0,spread,n); d=r*(.45+g.gamma(2.2,.24,n)); x=cx+np.cos(an)*d; y=cy+np.sin(an)*d*squash; sz=np.clip(g.pareto(2.1,n)*2.2+1.1,1.1,15)*u*big; e=g.uniform(1,2.6,n); s.lay(x,y,an+g.normal(0,.25,n),sz*e,sz,P[g.integers(0,len(P),n)]*(1+g.normal(0,.08,(n,1))),None,0,load*u*g.uniform(.6,1.4,n)*np.clip(sz/(5*u),.4,1.6),0,1)
    def finish(s,keep=None,amt=.34,spec=.22,light=(-.62,-.78)):
        o=np.zeros_like(s.C); H=cv2.GaussianBlur(s.H,(0,0),.55*max(1,s.u)); K=None if keep is None else np.ascontiguousarray(keep.astype(np.float32)); L.relief(fp(s.C),fp(np.ascontiguousarray(H)),None if K is None else fp(K),fp(o),s.w,s.h,ctypes.c_float(light[0]),ctypes.c_float(light[1]),ctypes.c_float(amt/s.u),ctypes.c_float(spec)); return o

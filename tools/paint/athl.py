import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Natural athletes, posed mid-action and lit like a studio photo. Gives the painter color, light, shape and stroke directions."""
import sys
import numpy as np,trimesh,cv2,pickle,os
os.makedirs(HERE+'work',exist_ok=True); import build as B; from build import *; import bodies as cast_v2,face as face_v2
from PIL import Image,ImageDraw,ImageFont
B.hero=lambda V,p:V; B.make=cast_v2.make; B.params=lambda id:{'ey':1.}
hexc=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)])/255.
def spec(id,**o):
    k=B.CAST[id]; k['wear']=o.pop('wear',{}); k.update(o); return k
def rest(id):
    f=HERE+f'work/{id}.pkl'
    if os.path.exists(f): return pickle.load(open(f,'rb'))
    k,V,raw,parts,h,us,hv,base,eyes,hm=B.assemble(id); J={'hips':(joint(V,'upperleg01.L____head')+joint(V,'upperleg01.R____head'))/2+[0,.10,0],'spine':joint(V,'spine04____head'),'chest':joint(V,'spine02____head'),'neck':joint(V,'neck01____head'),'head':joint(V,'head____head')}
    for s_ in 'LR':
        for a,b in(('clav','clavicle'),('arm','upperarm01'),('fore','lowerarm01'),('hand','wrist'),('thigh','upperleg01'),('shin','lowerleg01'),('foot','foot')): J[a+s_]=joint(V,f'{b}.{s_}____head')
    J['hair1']=np.array([0,h.eye[1]+.05,h.zc-.10]); J['hair2']=np.array([0,h.eye[1]-.42,h.zb]); knk={s_:joint(V,f'finger3-1.{s_}____head') for s_ in 'LR'}; side={s_:joint(V,f'finger2-1.{s_}____head')-joint(V,f'finger5-1.{s_}____head') for s_ in 'LR'}
    r=dict(k=k,parts=[{a:p[a] for a in('P','F','W','R','uv','trim','flow')} for p in parts],J=J,knk=knk,side=side,face=face_v2.paint(id)[:,:,::-1]); pickle.dump(r,open(f,'wb')); return r
def Rm(x=0,y=0,z=0): # order YXZ
    cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z); return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
u1=lambda v:np.asarray(v,float)/(np.linalg.norm(v)+1e-9)
def basis(x,y): x=u1(x); y=u1(y-x*(y@x)); return np.c_[x,y,np.cross(x,y)]
def slerpR(a,b,t):
    from scipy.spatial.transform import Rotation as Q; d=Q.from_matrix(b@a.T).as_rotvec()*t; return Q.from_rotvec(d).as_matrix()@a
def solve(r,p):
    """p: hips, chest, look rotations; hand, foot targets; elbow and knee directions"""
    J=r['J']; rel=lambda a,b:J[a]-J[b]; T={}; hq=Rm(*p.get('hr',(0,0,0))); cq=Rm(*p.get('cr',(0,0,0))); hp=np.array(p['hp'],float); T['hips']=(hq,hp); sq=slerpR(hq,cq,.5); sp=hp+hq@rel('spine','hips'); T['spine']=(sq,sp); cp=sp+sq@rel('chest','spine'); T['chest']=(cq,cp); npos=cp+cq@rel('neck','chest'); hdq=cq@Rm(*p.get('nr',(0,0,0))); nq=slerpR(cq,hdq,.5); T['neck']=(nq,npos); hd=npos+nq@rel('head','neck'); T['head']=(hdq,hd)
    def limb(up,lo,S,W,pole,l1,l2,restax):
        v=W-S; d=np.linalg.norm(v); mx=l1+l2-.012
        if d>mx: W=S+v*mx/d; d=mx
        v=u1(W-S); q=np.asarray(pole,float); q=q-v*(q@v); q=u1(q); a=(l1*l1-l2*l2+d*d)/(2*d); h=np.sqrt(max(0,l1*l1-a*a)); K=S+v*a+q*h; axis=u1(np.cross(-q,v)); A=basis(K-S,axis)@restax[up].T; Bq=basis(W-K,axis)@restax[lo].T; T[up]=(A,S); T[lo]=(Bq,K); return W
    for e,m in(('L',1),('R',-1)):
        W=np.array(p['h'+e],float); up_=np.clip((W[1]-4.4)/2.4,-.12,1); fw=np.clip(W[2]/2.2,-.5,1); cl=cp+cq@rel('clav'+e,'chest'); cqv=cq@Rm(0,-m*fw*.28,m*up_*.5); T['clav'+e]=(cqv,cl); S=cl+cqv@rel('arm'+e,'clav'+e)
        ua,lo=rel('fore'+e,'arm'+e),rel('hand'+e,'fore'+e); y=np.cross(lo,ua); y=y if y@np.cross([0,0,1.],ua)>0 else -y; ra={'arm'+e:basis(ua,y),'fore'+e:basis(lo,y)}; W=limb('arm'+e,'fore'+e,S,W,p.get('e'+e,(m*.6,-.5,-.6)),np.linalg.norm(ua),np.linalg.norm(lo),ra); fq=T['fore'+e][0]; q=fq
        x=u1(r['knk'][e]-J['hand'+e]); pn=u1(np.cross(x,u1(r['side'][e]))); pn=pn if pn[1]<0 else -pn; w=p.get('w'+e)
        if w is not None:
            n=u1(w[:3]); fd=p.get('d'+e); fd=np.array(fd,float) if fd is not None else fq@u1(lo); x2=u1(fd-n*(fd@n)); q=basis(x2,-m*n)@basis(x,-m*pn).T
        T['hand'+e]=(q,W)
        A=np.array(p['f'+e],float); hj=hp+hq@rel('thigh'+e,'hips'); th,sn=rel('shin'+e,'thigh'+e),rel('foot'+e,'shin'+e); fr=lambda d:basis(d,np.cross([0,0,1.],-d)) ; ax_=lambda d:basis(d,np.cross(d,[0,0,1.])); y=np.cross([0,0,-1.],th); ra={'thigh'+e:basis(th,np.cross([0,0,-1.],th)),'shin'+e:basis(sn,np.cross([0,0,-1.],sn))}; A=limb('thigh'+e,'shin'+e,hj,A,p.get('k'+e,(m*.12,.15,1)),np.linalg.norm(th),np.linalg.norm(sn),ra); T['foot'+e]=(Rm(p.get('t'+e,0),p.get('y'+e,0),0),A)
    hl=np.array(p.get('hair',(0,0,0)),float); h1=hd+hdq@rel('hair1','head'); q1=Rm(-hl[2],0,hl[0])@hdq; T['hair1']=(q1,h1); T['hair2']=(Rm(-hl[2]*1.5,0,hl[0]*1.5)@hdq,h1+q1@rel('hair2','hair1')); return T
def number(col,num,word,fg,stroke):
    im=Image.new('RGBA',(1024,1024),(0,0,0,0)); d=ImageDraw.Draw(im); F=lambda s:ImageFont.truetype(HERE+'archivo-heavy.ttf',s)
    d.text((512,395),word,font=F(int(118*min(1,5/len(word)))),fill=fg,anchor='mm'); d.text((512,560),num,font=F(210),fill=fg,anchor='mm',stroke_width=12,stroke_fill=stroke); return np.asarray(im).astype(np.float32)/255
def noise(P,f,seed): # smooth 3d noise from a few turned waves
    g=np.random.default_rng(seed); o=0
    for i in range(5): v=u1(g.normal(size=3))*f*(1+.35*i); o=o+np.sin(P@v+g.uniform(0,6.3))/(1+.35*i)
    return o/3.2
def fine(p,n=1):
    p={a:p[a] for a in p}
    for _ in range(n):
        F=p['F']; e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); ue,iv=np.unique(e,axis=0,return_inverse=True); iv=iv.reshape(3,-1); N0=len(p['P'])
        for a in('P','W','uv','trim','flow'): x=np.asarray(p[a],float); p[a]=np.concatenate([x,(x[ue[:,0]]+x[ue[:,1]])/2])
        p['R']=np.concatenate([p['R'],p['R'][ue[:,0]]]); a,b,c=iv[0]+N0,iv[1]+N0,iv[2]+N0; p['F']=np.concatenate([np.c_[F[:,0],a,c],np.c_[F[:,1],b,a],np.c_[F[:,2],c,b],np.c_[a,b,c]])
    return p
def crease(P,f,seed): n=noise(P,f,seed); return (.62-np.abs(n)**.75)
def person(id,pose,kit,at=(0,0,0),yaw=0.,s=1.,lag=(0,0,0),seed=1):
    """returns posed mesh with per-corner color data"""
    r=rest(id); T=solve(r,pose); JJ=np.array([r['J'][b] for b in BONES]); Rb=np.array([T[b][0] for b in BONES]); Tb=np.array([T[b][1] for b in BONES]); k=r['k']; out=dict(P=[],F=[],C=[],G=[],D=[],N=[]); o=0; Ry=Rm(0,yaw,0); lag=np.array(lag,float)
    hy=r['J']['hips'][1]
    for p in r['parts']:
        r0=p['R'][0]
        if r0==TOP: p=fine(p,1); p['F']=p['F'][(p['P'][p['F']][:,:,1]>hy+.06).all(1)]
        if r0==SHORT: p=fine(p,2)
        P,W,R,F=p['P'],p['W'],p['R'],p['F']; q=np.einsum('nb,bij,nbj->ni',W,Rb,P[:,None]-JJ[None])+W@Tb; D=np.einsum('nb,bij,nj->ni',W,Rb,p['flow']); N=normals(q,F); r0=R[0]
        if r0 in(TOP,SHORT):
            y=P[:,1]; c0=np.clip((hy+.9-y)/.8,0,1); bl=np.exp(-((y-(hy+.30))/.13)**2)
            if r0==TOP: t=c0; am=.045*c0+.012; dr=P@np.array([.35,1.,.2]); sk_=P+np.c_[P[:,1]*.55,0*y,P[:,1]*.3]; f=crease(sk_*[1,.42,1],4.2,seed)*am*1.35+crease(sk_*[1.2,.45,1.2],8.5,seed+3)*am*.55; off=f+.045*bl+.012
            else: t=np.clip((hy+.35-y)/1.55,0,1); sk_=P+np.c_[np.sign(P[:,0])*y*.45,0*y,0*y]; f=crease(sk_*[1,.30,1],4.6,seed)*(.04+.10*t)+crease(sk_*[1,.38,1],9.5,seed+3)*(.018+.035*t); off=f+.020+.10*t*t
            q=q+N*off[:,None]+lag*(t**1.7*(1. if r0==SHORT else .25))[:,None]*(1+.7*noise(P,2.6,seed+5))[:,None]; q=smooth(q,F,1); N=normals(q,F)
        n=len(P); C=np.zeros((n,3)); tr=p['trim']
        sk=hexc(k['skin']); base={SKIN:sk,FACE:sk,TOP:hexc(kit['a']),SHORT:hexc(kit['s']),SOCK:hexc(kit.get('sock','#f2efe8')),SHOE:hexc(kit['shoe']),SOLE:hexc('#f4f1ea'),LACE:hexc(kit.get('lace','#f4f1ea')),HAIR:hexc(k['hc']),EYE:np.array([.06,.04,.04]),DARK:np.array([.04,.03,.04]),TEETH:np.array([.9,.87,.8]),BEARD:hexc(k['hc']),MOUTH:np.array([.16,.04,.05]),WRIST:hexc(kit['b']),BAND:hexc(kit['b']),23:hexc(kit['b']),18:np.array([.10,.08,.12]),19:hexc(kit['b'])}
        for c in np.unique(R): C[R==c]=base.get(int(c),np.array([.5,.5,.5]))
        TR=(tr-.55 if r0==TOP else tr-.42 if r0==SHORT else np.ones(n)); CB=np.tile(hexc(kit['b']),(n,1))
        G=R.astype(float).copy()
        q=(Ry@(q*s).T).T+np.array(at); out['P'].append(q); out['F'].append(F+o); out['C'].append(C); out['G'].append(G); out['D'].append((Ry@D.T).T); out.setdefault('U',[]).append(p['uv']); out.setdefault('TR',[]).append(np.asarray(TR,float)[:,None]); out.setdefault('CB',[]).append(CB); o+=n
    m={a:np.concatenate(b) for a,b in out.items() if b}; m['tex']=number(None,kit['n'],kit['w'],kit['b'],kit.get('o',kit['a'])); m['face']=r['face'][:,:,:3]/(255. if r['face'].max()>2 else 1.); m['N']=normals(m['P'],m['F']); m['T']={b:(Ry@(T[b][1]*s))+np.array(at) for b in BONES}; m['s']=s; return m
def ball(at,r=.40,rt=(.4,.3,.2)):
    b=trimesh.creation.icosphere(5,r); P=np.asarray(b.vertices); n=P/r; R=Rm(*rt); l=n@R; d=np.minimum.reduce([np.abs(l[:,0]),np.abs(l[:,1]),np.abs(np.hypot(l[:,0]-.0,l[:,1])*0+np.abs(l[:,2])-.0)*1.+9*0,np.abs(np.linalg.norm(l-np.array([1.25,0,0]),axis=1)-.95),np.abs(np.linalg.norm(l+np.array([1.25,0,0]),axis=1)-.95)]); d=np.minimum.reduce([np.abs(l[:,0]),np.abs(l[:,1]),np.abs(np.linalg.norm(l-np.array([1.3,0,0]),axis=1)-1.02),np.abs(np.linalg.norm(l+np.array([1.3,0,0]),axis=1)-1.02)]); C=np.where((d<.030)[:,None],[.07,.03,.03],[.86,.30,.07]); D=np.cross(n,[0,0,1.])+1e-4; return dict(P=P+np.array(at),F=np.asarray(b.faces),C=C,G=np.full(len(P),40.),D=u1(D),U=np.zeros((len(P),3)),TR=np.ones((len(P),1)),CB=C,N=n,tex=None,face=None)
def shoot(objs,w,h,eye,at,fov,key=(-.55,.75,.55),rim=((.8,.35,-.65),(-.75,.2,-.75)),ao=24,ss=1,f=None,off=(0,0)):
    """ray traced buffers: rgb light and color, object id, region, stroke direction on screen, scale"""
    w,h=int(w*ss),int(h*ss); eye,at=np.array(eye,float),np.array(at,float); cz=u1(at-eye); cx=u1(np.cross(cz,[0,1.,0])); cy=np.cross(cx,cz); f=f or 2*np.tan(np.radians(fov)/2)
    X,Y=np.meshgrid((np.arange(w)+.5-w/2+off[0])/h*f,-(np.arange(h)+.5-h/2+off[1])/h*f); D=cz+X.reshape(-1,1)*cx+Y.reshape(-1,1)*cy; D/=np.linalg.norm(D,axis=1,keepdims=True)
    P=np.concatenate([o['P'] for o in objs]); off=np.cumsum([0]+[len(o['P']) for o in objs]); F=np.concatenate([o['F']+off[i] for i,o in enumerate(objs)]); foff=np.cumsum([0]+[len(o['F']) for o in objs]); I=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(P,F,process=False),scale_to_box=False)
    ti=np.concatenate([I.intersects_first(np.tile(eye,(len(d),1)),d) for d in np.array_split(D,max(1,len(D)//400000))]); hit=np.where(ti>=0)[0]; ti=ti[hit]; d=D[hit]; tri=P[F[ti]]; n0=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); t=np.einsum('ij,ij->i',tri[:,0]-eye,n0)/(np.einsum('ij,ij->i',d,n0)+1e-12); L=eye+d*t[:,None]; b=trimesh.triangles.points_to_barycentric(tri,L); b=np.clip(np.nan_to_num(b),0,1); b/=b.sum(1,keepdims=True)
    g=lambda k:np.einsum('ij,ijk->ik',b,np.concatenate([o[k] for o in objs])[F[ti]]); N=g('N'); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; N=np.where((np.einsum('ij,ij->i',N,d)>0)[:,None],-N,N); C=np.where(g('TR')<0,g('CB'),g('C')); txm=np.zeros(len(C)); trm=(g('TR')[:,0]<0).astype(float); U=g('U'); G=np.concatenate([o['G'] for o in objs])[F[ti][:,0]]; oi=np.searchsorted(foff,ti,side='right')-1; fl=g('D')
    for i,o in enumerate(objs):
        if o.get('tex') is None: continue
        m=(oi==i)&(G==TOP); th=np.arctan2(U[m,0],U[m,2]); fr=U[m,2]>-.1; u_=th/np.pi*1.05+.5; v_=1-(U[m,1]*2.35-.35)/1.75; ok=fr&(u_>0)&(u_<1)&(v_>0)&(v_<1); q=np.where(m)[0][ok]; tx=o['tex']; c=tx[(v_[ok]*1023).astype(int),(u_[ok]*1023).astype(int)]; C[q]=C[q]*(1-c[:,3:])+c[:,:3]*c[:,3:]; txm[q]=c[:,3]
        m=(oi==i)&(G==FACE); th=np.degrees(np.arctan2(U[m,0],U[m,2])); a=np.abs(th); u_=np.where(a<80,a/80*.4,.4+(a-80)*.001)*np.sign(th)+.5; S=o['face'].shape[0]; c=o['face'][(np.clip(U[m,1],0,.999)*S).astype(int),(np.clip(u_,0,.999)*S).astype(int)]; nk=np.clip((U[m,1]-.84)/.09,0,1)[:,None]; C[np.where(m)[0]]=c*(1-nk)+C[m]*nk
    so=L+N*.012; key=u1(key); occ=I.intersects_any(so,np.tile(key,(len(so),1))); sh=1-occ.astype(float); kd=np.clip(N@key,0,1)*sh; rg=np.random.default_rng(0); A=np.zeros(len(L)); 
    for i in range(ao):
        v=rg.normal(size=3); v=u1(v); v=np.where((N@v)[:,None]<0,-v,v); A+=(~I.intersects_any(so,v))*np.abs(np.einsum('ij,ij->i',N,v))*2
    A/=ao; r1=sum(np.clip(N@u1(q),0,1)**1.6*np.clip(1.15+np.einsum('ij,ij->i',d,N),0,1) for q in rim); hv=u1(key-0*cz); H=(key-d); H/=np.linalg.norm(H,axis=1,keepdims=True); sp=np.clip(np.einsum('ij,ij->i',H,N),0,1)
    B_=dict(w=w,h=h); im=lambda v,c=None:(lambda z:(z.__setitem__(hit,v),z.reshape(h,w,*(v.shape[1:])))[1])(np.zeros((w*h,*v.shape[1:]),np.float32)); depth=np.einsum('ij,j->i',L-eye,cz); px=h/(depth*f); sx=np.einsum('ij,j->i',fl,cx); sy=-np.einsum('ij,j->i',fl,cy)
    B_.update(alb=im(C),kd=im(kd),ao=im(np.clip(A,0,1.2)),rim=im(r1),sp=im(sp),tx=im(txm),tm=im(trm),G=im(G+1),oi=im(oi+1.),ang=im(np.arctan2(sy,sx)),up=im(N[:,1]),px=im(px),z=im(depth),a=im(np.ones(len(L))))
    proj=lambda q:(lambda v:(w/2-off[0]+(v@cx)/(v@cz)/f*h,h/2-off[1]-(v@cy)/(v@cz)/f*h,h/((v@cz)*f)))(np.asarray(q,float)-eye); B_['proj']=proj; return B_
def light(b,warm=(1.,.93,.82),lift=0.,rimk=.55):
    """dramatic but readable: warm key, cool shadow, bright rims"""
    fm=(np.round(b['G'])==FACE+1).astype(np.float32); s_=max(1.,float(np.median(b['px'][fm>0]))*.030) if fm.any() else 1.; kb=cv2.GaussianBlur(b['kd'].astype(np.float32)*fm,(0,0),s_)/np.maximum(cv2.GaussianBlur(fm,(0,0),s_),.05); kf=b['kd']*(1-fm*.75)+kb*fm*.75; b=dict(b,kd=kf); a=b['alb']**2.2*(1+.22*fm[...,None]); k=b['kd'][...,None]; lu=b['alb']@np.array([.3,.59,.11]); q_=np.clip((lu-.50)/.32,0,1); pal=(1-.40*q_*q_*(3-2*q_)*np.isin(np.round(b['G'])-1,(SKIN,FACE)))[...,None]; k=k*pal; lift=lift*(pal*2.2-1.2 if np.ndim(lift)==0 else lift); A=np.clip(b['ao'],0,1)[...,None]; sk=np.isin(b['G']-1,(SKIN,FACE))[...,None]; sp=(b['sp'][...,None]**22*.55*sk+b['sp'][...,None]**9*.10*sk)*k; c=a*(k*np.array(warm)*2.5+(.10+.9*A**1.4)*np.array([.32,.35,.46]))+sp*np.array([1.,.86,.70])+b['rim'][...,None]*(.10+a)*np.array([1.1,.95,.85])*rimk*A+lift*a*(fm[...,None]*.55+.18)*np.array([1.,.90,.82])+lift*fm[...,None]*.012; return np.clip(c/(1+.18*c),0,1)**(1/2.2)

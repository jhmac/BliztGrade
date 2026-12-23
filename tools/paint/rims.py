import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""One hoop per court: board, pole and rim painted once, the net painted as a short swish."""
import cv2; cv2.setNumThreads(1)
from hoop import *; from figure import *; import json,os
from place import hx as _h
OUT=HERE+'../../public/court/art/'; PR=88.; PX=64.; DIST=115.; EY=np.array([-14.,20.,DIST]); RIMC=np.array([0,10.,0]); FC=(-1,0,.40)
ST=dict(yard=dict(board='#b8161c',line='#f6efe2',edge='#e9dcc4',rim='#f0541e',pole='#24305c',pad='#8f1a1a',net='#fbf6ea'),palm=dict(board='#129a90',line='#fff0cf',edge='#ffd06a',rim='#f0502e',pole='#a83f62',pad='#0f6f6a',net='#fff6e2'),
 roof=dict(board='#2b1d70',line='#ff5fb0',edge='#5ff5e0',rim='#ff4fa0',pole='#3a2a92',pad='#a8307f',net='#e6fff8'),pier=dict(board='#fff2d4',line='#1a5f8f',edge='#e8482a',rim='#e8482a',pole='#1a5578',pad='#b83a22',net='#fffaf0'),aurora=dict(board='#cfe8f8',line='#d8274e',edge='#1f4f9a',rim='#e0284e',pole='#22488a',pad='#8f1a3c',net='#ffffff',snow=1))
def parts(st,swing=(0,0,0),flare=0.):
    hc=lambda s:tuple(hx(s)); c=RIMC; f=u1(FC); s=u1(np.cross([0,1,0],f)); R=.78; t=np.linspace(0,2*np.pi,33); ring=[c+R*(np.cos(a)*f+np.sin(a)*s) for a in t]; seg=list(zip(ring[:-1],ring[1:])); front=[q for q in seg if (q[0]+q[1])[2]/2-c[2]>.05]; bc=c-f*(R+.62)
    rim=obj(*tubes(seg,.062,8),hc(st['rim']),s); rf=obj(*tubes(front,.062,8),hc(st['rim']),s); neck=obj(*tubes([(c-f*R,bc+[0,-.10,0]),(c-f*R+s*.32,bc+s*.32+[0,-.10,0]),(c-f*R-s*.32,bc-s*.32+[0,-.10,0])],.07),hc(st['rim']))
    def slab(ctr,w,h,d,col):
        q=trimesh.creation.box((w,h,d)); v=np.asarray(q.vertices); q=trimesh.Trimesh(np.asarray(ctr)+v[:,:1]*s+v[:,1:2]*[0,1,0]+v[:,2:]*f,q.faces); P=q.triangles.reshape(-1,3); return obj(P,np.arange(len(P)).reshape(-1,3),hc(col),s)
    e=bc+[0,1.15,0]; b=[slab(e,4.3,2.9,.12,st['board'])]
    def frame_(w,h,y,th,col,off): return [slab(e+[0,y+h/2,0]+f*off,w+th,th,.03,col),slab(e+[0,y-h/2,0]+f*off,w+th,th,.03,col),slab(e+s*w/2+[0,y,0]+f*off,th,h,.03,col),slab(e-s*w/2+[0,y,0]+f*off,th,h,.03,col)]
    b+=frame_(3.75,2.35,0,.16,st['line'],.08)+frame_(1.5,1.12,-.32,.13,st['line'],.085); b+=[slab(e+[0,1.48,0],4.5,.13,.17,st['edge']),slab(e-[0,1.48,0],4.5,.13,.17,st['edge']),slab(e+s*2.2,.13,3.0,.17,st['edge']),slab(e-s*2.2,.13,3.0,.17,st['edge'])]
    if st.get('snow'): b.append(slab(e+[0,1.66,0],4.55,.26,.32,'#ffffff'))
    pole=bc-f*2.9; pole[2]=bc[2]-1.0; P2=lambda y:np.array([pole[0],y,pole[2]]); b.append(obj(*tubes([(bc-f*.1+[0,.95,0],P2(10.2)),(bc-f*.1+[0,.0,0],P2(8.6)),(P2(10.6),P2(-.05))],.20,12),hc(st['pole']),(0,1,0))); b.append(obj(*tubes([(P2(0.),P2(5.6))],.36,12),hc(st['pad']),(0,1,0)))
    N=12; sw=np.array(swing,float); lv=[(0,R),(-.40,R*.86),(-.78,R*.68),(-1.14,R*.54),(-1.52,R*.50)]; pt=lambda i,j:(lambda y,r:c+[0,y*(1+.14*flare),0]+(r+flare*.32*(-y))*(np.cos((i+.5*(j%2))/N*2*np.pi)*f+np.sin((i+.5*(j%2))/N*2*np.pi)*s)+sw*(y/1.4)**2)(*lv[j]); net=[]
    for j in range(4):
        for i in range(N): a=pt(i,j); net+=[(a,pt(i,j+1)),(a,pt(i-1 if j%2==0 else i+1,j+1))]
    net=obj(*tubes(net,.034,4),hc(st['net'])); return merge([rim,neck]+b),rf,net
def pic(O,seed,px=PR,slab=False):
    P=np.concatenate([o['P'] for o in O]); sc=DIST/(DIST-P[:,2]); X=EY[0]+(P[:,0]-EY[0])*sc; Y=20+(P[:,1]-20)*sc; x0,x1,y0,y1=X.min()-.25,X.max()+.25,Y.min()-.2,Y.max()+.25; w,h=int((x1-x0)*px),int((y1-y0)*px); cx,cy=(x0+x1)/2-EY[0],(y0+y1)/2
    b=shoot(O,w,h,tuple(EY),(EY[0],20.,0),0,ao=8,f=h/(px*DIST),off=(cx*px,-(cy-20)*px)); im=light(b,lift=.5); c=Canvas(w,h,seed); c.u=1.2; c.A=np.zeros((h,w),np.float32); m=b['a']; bl=cv2.GaussianBlur(im*m[...,None],(0,0),8); wt=cv2.GaussianBlur(m,(0,0),8)[...,None]; c.C[:]=np.where(wt>.004,bl/np.maximum(wt,.004),.5)
    for i in range(1,len(O)+1): figure(c,b,im,i)
    a=np.clip(c.A,0,1)
    if slab: # old paint, scraped on in slabs
        t=Canvas(w,h,seed+7); t.u=1.; t.C[:]=.86; g=t.g; n=int(w*h/1500); v=np.clip(g.normal(.96,.17,(n,1)),.45,1.35)*np.array([1.,1.,1.])+g.normal(0,.05,(n,3)); t.lay(g.uniform(0,w,n),g.uniform(0,h,n),g.choice([0.,.06,1.57],n,p=[.45,.3,.25])+g.normal(0,.12,n),px*g.uniform(.5,1.5,n),px*g.uniform(.12,.34,n),v,v*g.uniform(.72,1.2,(n,1)),g.normal(0,.1,n),3.2*g.uniform(.6,1.4,n),g.uniform(.2,.7,n)); c.C[:]=np.clip(c.C*(t.C*1.04),0,1.2); c.H+=t.H*.85*a
    c.H*=cv2.GaussianBlur(a,(0,0),.8); o=c.finish(None,amt=.34); k=PX/px; W2,H2=int(round(w*k)),int(round(h*k)); q=cv2.resize(np.dstack([o[:,:,::-1]*255*a[...,None],a*255]).astype(np.float32),(W2,H2),interpolation=cv2.INTER_AREA); al=q[:,:,3:]/255; return np.dstack([np.clip(np.where(al>.004,q[:,:,:3]/np.maximum(al,.004),0),0,255),q[:,:,3]]).astype(np.uint8),(-x0*PX*W2/(w*k),y1*PX*H2/(h*k))
if __name__=='__main__':
    for id,st in ST.items():
        A=[]; b,rf,net=parts(st); A.append(pic([b],3,slab=True)); 
        for i in range(9): q=i/12.; b,rf,net=parts(st,(.40*np.sin(q*11)*np.exp(-q*2.4),0,.14*np.sin(q*9)*np.exp(-q*2)) if i else (0,0,0),np.exp(-((q-.12)/.10)**2) if i else 0.); A.append(pic([net,rf],5+i))
        W=max(sum(a[0].shape[1]+2 for a in A[1:]),A[0][0].shape[1]); h0=A[0][0].shape[0]; H=h0+2+max(a[0].shape[0] for a in A[1:]); im=np.zeros((H,W,4),np.uint8); im[:h0,:A[0][0].shape[1]]=A[0][0]; m=[[0,0,0,A[0][0].shape[1],h0,round(A[0][1][0],1),round(A[0][1][1],1)]]; x=0
        for a,org in A[1:]: im[h0+2:h0+2+a.shape[0],x:x+a.shape[1]]=a; m.append([0,x,h0+2,a.shape[1],a.shape[0],round(org[0],1),round(org[1],1)]); x+=a.shape[1]+2
        cv2.imwrite(f'{OUT}hoop-{id}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,80]); json.dump(m,open(f'{OUT}hoop-{id}.json','w'),separators=(',',':')); print(id,im.shape,os.path.getsize(f'{OUT}hoop-{id}.webp')//1024,'KB',flush=True)

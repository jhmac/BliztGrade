import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
"""Exports the finished courts, their menu pictures, the ball and the floor marks."""
from bits import *; import json,sys
from athl import ball as mkball,shoot,light; from figure import figure
def balls():
    o=np.zeros((112,112*8,4),np.uint8)
    for i in range(8):
        n=224; b=shoot([mkball((0,0,0),.43,(i*np.pi/4,.4,.35))],n,n,(0,0,40),(0,0,0),0,ao=8,f=1.0/40); im=light(b,lift=.6); c=Canvas(n,n,i+2); c.u=1.6; c.A=np.zeros((n,n),np.float32); m=b['a']; bl=cv2.GaussianBlur(im*m[...,None],(0,0),9); w=cv2.GaussianBlur(m,(0,0),9)[...,None]; c.C[:]=np.where(w>.004,bl/np.maximum(w,.004),.5); figure(c,b,im,1); a=np.clip(c.A,0,1); f=c.finish(None,amt=.34); q=cv2.resize(np.dstack([f[:,:,::-1]*a[...,None]*255,a*255]).astype(np.float32),(112,112),interpolation=cv2.INTER_AREA); al=q[:,:,3:]/255; o[:,i*112:(i+1)*112]=np.dstack([np.clip(np.where(al>.004,q[:,:,:3]/np.maximum(al,.004),0),0,255),q[:,:,3]]).astype(np.uint8)
    cv2.imwrite(OUT+'ball.webp',o,[cv2.IMWRITE_WEBP_QUALITY,84])
def marks():
    w=h=320; o=np.zeros((h,w*2,4),np.uint8); g=np.random.default_rng(3)
    for j in range(2):
        c=Canvas(w,h,j+3); c.u=1.; c.C[:]=.9; c.A=np.zeros((h,w),np.float32)
        if j==0: n=74; t=np.linspace(0,2*np.pi,n)+g.normal(0,.03,n); r=126+g.normal(0,5,n); v=g.uniform(.82,1.,(n,1))*np.ones(3); c.lay(w/2+np.cos(t)*r,h/2+np.sin(t)*r,t+np.pi/2,g.uniform(34,62,n),g.uniform(11,22,n),v,v*.85,.25,1.6,.45)
        else: n=90; r=np.sqrt(g.random(n))*112; t=g.uniform(0,6.28,n); v=np.ones((n,3)); c.lay(w/2+np.cos(t)*r,h/2+np.sin(t)*r,g.normal(0,.2,n),g.uniform(40,90,n),g.uniform(20,40,n),v,None,0.,.4,.35)
        a=np.clip(c.A,0,1); a=cv2.GaussianBlur(a,(0,0),1. if j==0 else 5.); f=c.finish(None,amt=.25)[:,:,::-1] if j==0 else np.ones((h,w,3)); o[:,j*w:(j+1)*w]=np.dstack([f*255,a*255]).astype(np.uint8)
    cv2.imwrite(OUT+'marks.webp',o,[cv2.IMWRITE_WEBP_QUALITY,84])
def courts():
    for k in('yard','palm','roof','pier','aurora'):
        im=cv2.imread(HERE+f'work/{k}.png'); cv2.imwrite(OUT+f'court-{k}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,86]); t=im[int((20-13.5)*44):int((20+3.4)*44),int((22+3)*44):int((22+3+22)*44)]; h=cv2.imread(OUT+f'hoop-{k}.webp',-1).astype(np.float32); m=json.load(open(OUT+f'hoop-{k}.json')); t=t.astype(np.float32)
        for i in(0,1): f=m[i]; s=44/64; a=h[f[2]:f[2]+f[4],f[1]:f[1]+f[3]]; a=cv2.resize(np.dstack([a[:,:,:3]*a[:,:,3:]/255,a[:,:,3]]),None,fx=s,fy=s,interpolation=cv2.INTER_AREA); X=int((41-22)*44-f[5]*s); Y=int(13.5*44-f[6]*s); hh=min(a.shape[0],t.shape[0]-max(0,Y)); y0=max(0,-Y); ww=min(a.shape[1],t.shape[1]-X); q=a[y0:y0+hh,:ww]; r=t[max(0,Y):max(0,Y)+q.shape[0],X:X+ww]; r[:]=r*(1-q[:,:,3:]/255)+q[:,:,:3]
        cv2.imwrite(OUT+f'{k}.webp',cv2.resize(np.clip(t,0,255).astype(np.uint8),(520,int(520*t.shape[0]/t.shape[1])),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,76]); print(k,os.path.getsize(OUT+f'court-{k}.webp')//1024,'KB')
if __name__=='__main__': balls(); marks(); courts()

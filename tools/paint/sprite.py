from moves import *; from figure import *; import time,json
PX=64.; DIST=115.; EYE=(0,20.,DIST)
def handball(r,p,mode,s):
    T=solve(r,p); 
    if mode[0]=='at': q=np.array(mode[1],float)*s; q[1]=max(q[1],BR); return q
    h,at=T['handR']; k=u1(r['knk']['R']-r['J']['handR']); w=np.array(p['wR'],float); w/=np.linalg.norm(w); c=at+h@(k*.46)+w*(BR-.02)
    if mode[0]=='mid': c=(T['handR'][1]+T['handL'][1])/2+np.array([0,.30,.12])*s
    return c
def frame(id,p,yaw,ball_,seed,ao=8,fl=None,px=PX,debug=False,lag=(0,0,0),pad=.32):
    r=rest(id); p,s=fitpose(r,p); O=[person(id,p,KIT[id],yaw=yaw,seed=3,lag=lag)]; bw=None
    if ball_ is not None: bw=Rm(0,yaw,0)@handball(r,p,ball_,s); O.append(ball(bw,BR,(seed*.8,.4,.2)))
    P=np.concatenate([o['P'] for o in O]); sc=DIST/(DIST-P[:,2]); X=P[:,0]*sc; Y=20+(P[:,1]-20)*sc; x0,x1,y0,y1=X.min()-pad,X.max()+pad,Y.min()-.22,Y.max()+pad; w,h=int(np.ceil((x1-x0)*px)),int(np.ceil((y1-y0)*px)); cx,cy=(x0+x1)/2,(y0+y1)/2
    b=shoot(O,w,h,EYE,(0,20.,0),0,ao=ao,f=h/(px*DIST),off=(cx*px,-(cy-20)*px)); im=light(b,lift=1.,rimk=.95); org=(-x0*px,y1*px) # where the feet stand inside the picture
    if debug: return im,b,org,bw
    c=Canvas(w,h,seed+11); c.u=max(.55,px/72); c.A=np.zeros((h,w),np.float32); m=b['a']; e=max(2.,px*.10); bl=cv2.GaussianBlur(im*m[...,None],(0,0),e); wt=cv2.GaussianBlur(m,(0,0),e)[...,None]; c.C[:]=np.where(wt>.004,bl/np.maximum(wt,.004),hx(KIT[id]['a']))
    if fl is not None:
        T=O[0]['T']; k=hx(KIT[id]['a']); q=lambda n,d=(0,0,0):np.array(b['proj'](T[n]+np.array(d))[:2]); col=[k,k*.62,np.clip(k*.8+.2,0,1)]; sh=hx(KIT[id]['shoe']); d=np.array(fl,float); fling(c,[q('hips',(0,-.2,0)),q('shinR',(0,.3,0)),q('shinL',(0,.3,0))],[col]*3,[d]*3,px*.55,px*.13,7,.45,2.4); fling(c,[q('footL'),q('footR')],[[sh,sh*.6]]*2,[d]*2,px*.35,px*.08,5,.5,2.)
    for i in range(1,len(O)+1): figure(c,b,im,i)
    G=np.round(b['G']); K=1-.62*cv2.GaussianBlur((G==FACE+1).astype(np.float32),(0,0),2.)
    a=np.clip(c.A,0,1); e2=cv2.erode((a>.5).astype(np.uint8),np.ones((3,3),np.uint8)); c.H*=cv2.GaussianBlur(np.maximum(a,0),(0,0),.8); o=c.finish(K,amt=.30); out=np.dstack([o[:,:,::-1]*255,a*255]).astype(np.uint8); hp=b['proj'](bw)[:2] if bw is not None else None
    return out,org,(None if bw is None else (float(bw[0]),float(bw[1])))
def on_white(o,col=(.93,.945,.955)): a=o[:,:,3:]/255.; return (o[:,:,:3]*a+np.array(col)*255*(1-a)).astype(np.uint8)

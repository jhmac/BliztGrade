import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
import cv2; cv2.setNumThreads(1)
from sprite import *; import sys,os
OUT=HERE+'../../public/court/people/'; os.makedirs(OUT,exist_ok=True); PR=88.; FL=dict(runR=(-1,-.1),runL=(1,-.1),dribR=(-1,-.1),dunkA=(-.75,.65),dunkB=(-.75,.65),jump=(.15,1),lunge=(1,-.05),cross=(-.7,-.1),shoot=(0,1))
def build(id):
    t=time.time(); member(id); S=[]; meta={}
    for mv,f in moves(id).items():
        for i,(p,y,b) in enumerate(f()):
            o,org,bw=frame(id,p,y,b,(i//2 if mv in('ready','guard','drib') else i),px=PR,fl=FL.get(mv)); k=PX/PR; h,w=int(round(o.shape[0]*k)),int(round(o.shape[1]*k)); a=o[:,:,3:].astype(np.float32)/255; q=cv2.resize(np.dstack([o[:,:,:3]*a,o[:,:,3]]).astype(np.float32),(w,h),interpolation=cv2.INTER_AREA); al=q[:,:,3:]/255; rgb=np.where(al>.004,q[:,:,:3]/np.maximum(al,.004),0); S.append((mv,i,np.dstack([np.clip(rgb,0,255),q[:,:,3]]).astype(np.uint8),(org[0]*w/o.shape[1],org[1]*h/o.shape[0]),bw))
    order=sorted(range(len(S)),key=lambda j:-S[j][2].shape[0]); W=2048; pages=[]; x=y=rowh=0; pos={}
    cur=[]; 
    for j in order:
        h,w=S[j][2].shape[:2]
        if x+w+2>W: x=0; y+=rowh+2; rowh=0
        if y+h>W: pages.append(cur); cur=[]; x=y=rowh=0
        pos[j]=(len(pages),x,y); cur.append(j); x+=w+2; rowh=max(rowh,h)
    pages.append(cur); info=[]
    for n,pg in enumerate(pages):
        H=max(pos[j][2]+S[j][2].shape[0] for j in pg); im=np.zeros((H,W,4),np.uint8)
        for j in pg: q=S[j][2]; _,x,y=pos[j]; im[y:y+q.shape[0],x:x+q.shape[1]]=q
        cv2.imwrite(f'{OUT}{id}-{n}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,76]); info.append(H)
    for j,(mv,i,q,org,bw) in enumerate(S): meta.setdefault(mv,[]).append([*pos[j],q.shape[1],q.shape[0],round(org[0],1),round(org[1],1)]+([round(bw[0],2),round(bw[1],2)] if bw else []))
    r=rest(id); json.dump(dict(px=PX,pages=info,top=round(float(max(p['P'][:,1].max() for p in r['parts'])),2),m=meta),open(f'{OUT}{id}.json','w'),separators=(',',':')); print(id,len(S),len(pages),round(sum(os.path.getsize(f'{OUT}{id}-{n}.webp') for n in range(len(pages)))/1e6,2),'MB',round(time.time()-t),'s',flush=True)
for id in sys.argv[1].split(','):
    build(id)

// position-based cloth: gcc -O3 -march=native -ffast-math -shared -fPIC cloth.c -o cloth.so -lm
#include <math.h>
#include <string.h>
typedef float F;
static inline F samp(const F*g,const int*n,const F*lo,F h,const F*p,F*gr){ // trilinear distance and gradient
  F q[3];int i[3];F f[3];for(int a=0;a<3;a++){q[a]=(p[a]-lo[a])/h;if(q[a]<0.5f)q[a]=0.5f;if(q[a]>n[a]-2.5f)q[a]=n[a]-2.5f;i[a]=(int)q[a];f[a]=q[a]-i[a];}
#define G(x,y,z) g[((i[0]+(x))*n[1]+(i[1]+(y)))*n[2]+(i[2]+(z))]
  F c[8];for(int k=0;k<8;k++)c[k]=G((k>>2)&1,(k>>1)&1,k&1);
  F x0=c[0]*(1-f[0])+c[4]*f[0],x1=c[1]*(1-f[0])+c[5]*f[0],x2=c[2]*(1-f[0])+c[6]*f[0],x3=c[3]*(1-f[0])+c[7]*f[0];
  F d=(x0*(1-f[1])+x2*f[1])*(1-f[2])+(x1*(1-f[1])+x3*f[1])*f[2];
  gr[0]=((c[4]-c[0])*(1-f[1])+(c[6]-c[2])*f[1])*(1-f[2])+((c[5]-c[1])*(1-f[1])+(c[7]-c[3])*f[1])*f[2];
  gr[1]=(x2-x0)*(1-f[2])+(x3-x1)*f[2]; gr[2]=(x1-x0)*(1-f[1])+(x3-x2)*f[1];
  F l=sqrtf(gr[0]*gr[0]+gr[1]*gr[1]+gr[2]*gr[2])+1e-9f;gr[0]/=l;gr[1]/=l;gr[2]/=l;return d;}
void drape(int nv,F*P,const F*pin,const F*off,int ne,const int*E,const F*L,const F*K,const F*grid,const int*n,const F*lo,F h,int steps,int iters,F grav,F fric){
  static F V[200000*3],Q[200000*3],P0[200000*3];memset(V,0,sizeof(F)*nv*3);memcpy(P0,P,sizeof(F)*nv*3);F dt=1.f/60;
  for(int s=0;s<steps;s++){memcpy(Q,P,sizeof(F)*nv*3);for(int i=0;i<nv;i++){if(pin[i]>=1)continue;V[i*3+1]-=grav*dt;for(int a=0;a<3;a++){V[i*3+a]*=.965f;P[i*3+a]+=V[i*3+a]*dt;}}
    for(int t=0;t<iters;t++){for(int e=0;e<ne;e++){int a=E[e*2],b=E[e*2+1];F wa=pin[a]>=1?0:1,wb=pin[b]>=1?0:1;if(wa+wb==0)continue;F dx=P[b*3]-P[a*3],dy=P[b*3+1]-P[a*3+1],dz=P[b*3+2]-P[a*3+2],l=sqrtf(dx*dx+dy*dy+dz*dz)+1e-9f,k=K[e]*(l-L[e])/l/(wa+wb);if(K[e]<.5f&&l>L[e])k*=.2f;P[a*3]+=dx*k*wa;P[a*3+1]+=dy*k*wa;P[a*3+2]+=dz*k*wa;P[b*3]-=dx*k*wb;P[b*3+1]-=dy*k*wb;P[b*3+2]-=dz*k*wb;}
      for(int i=0;i<nv;i++){if(pin[i]>0&&pin[i]<1)for(int a=0;a<3;a++)P[i*3+a]+=(P0[i*3+a]-P[i*3+a])*pin[i];F g[3];F d=samp(grid,n,lo,h,P+i*3,g);if(d<off[i]){F m=off[i]-d;for(int a=0;a<3;a++)P[i*3+a]+=g[a]*m;F mv[3],nn=0;for(int a=0;a<3;a++){mv[a]=P[i*3+a]-Q[i*3+a];nn+=mv[a]*g[a];}for(int a=0;a<3;a++)P[i*3+a]-=(mv[a]-nn*g[a])*fric;}}}
    for(int i=0;i<nv*3;i++)V[i]=(P[i]-Q[i])/dt;}
}

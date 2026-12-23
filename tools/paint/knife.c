// A palette knife in software. Every stroke lays streaked paint with thickness; the finished surface is lit from the side.
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct{float x,y,ang,len,wid,curv,load,dry,c0[3],c1[3];int seed,kind;}St; // kind 0 knife, 1 drop, 2 soft dab
static inline float h1(int n){n=(n<<13)^n;n=n*(n*n*15731+789221)+1376312589;return ((n&0x7fffffff)/2147483648.0f);}
static inline float n1(float x,int s){int i=(int)floorf(x);float f=x-i;f=f*f*(3-2*f);return h1(i*57+s*131)*(1-f)+h1((i+1)*57+s*131)*f;}
static inline float n2(float x,float y,int s){int i=(int)floorf(x),j=(int)floorf(y);float f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);float a=h1(i*57+j*113+s*131),b=h1((i+1)*57+j*113+s*131),c=h1(i*57+(j+1)*113+s*131),d=h1((i+1)*57+(j+1)*113+s*131);return (a*(1-f)+b*f)*(1-g)+(c*(1-f)+d*f)*g;}
static inline float ss(float a,float b,float x){float t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);}
void lay(float*C,float*H,float*A,int w,int h,const St*S,int n){ for(int k=0;k<n;k++){ const St*s=S+k; float ca=cosf(s->ang),sa=sinf(s->ang),L=s->len,W=s->wid*.5f,R=L*.5f+W+fabsf(s->curv)*L*.25f+2; int x0=(int)(s->x-R),x1=(int)(s->x+R)+1,y0=(int)(s->y-R),y1=(int)(s->y+R)+1; if(x0<0)x0=0;if(y0<0)y0=0;if(x1>w)x1=w;if(y1>h)y1=h; int sd=s->seed; float sm=h1(sd+771); sm=sm<.55f?.22f+.5f*sm:1.f; float fq=(s->wid>18?9:s->wid>9?6:3.5f)*(sm<.9f?.45f:1.f);
  for(int y=y0;y<y1;y++)for(int x=x0;x<x1;x++){ float dx=x-s->x,dy=y-s->y,u=(dx*ca+dy*sa)/L+.5f,v=(-dx*sa+dy*ca); int i=y*w+x;
    if(s->kind==1){ float a=(u-.5f)*2,b=v/W,r=sqrtf(a*a+b*b)*(1+.25f*(n1(atan2f(b,a)*1.6f+4,sd)-.5f)); if(r>=1)continue; float hh=s->load*sqrtf(1-r*r)*1.1f,al=ss(1.f,.86f,r); if(A)A[i]+=(1-A[i])*al; for(int c=0;c<3;c++)C[i*3+c]+=(s->c0[c]-C[i*3+c])*al; H[i]=H[i]*(1-.6f*al)+hh*al+H[i]*.3f*al*0; continue; }
    if(u<-.06f||u>1.06f)continue; v-=s->curv*L*((u-.5f)*(u-.5f)-.083f); float t=v/W; if(t<-1.1f||t>1.1f)continue;
    float el=1-.20f*n1(u*4+3,sd+1)*n1(u*17,sd+2)*1.6f, er=1-.20f*n1(u*4+9,sd+3)*n1(u*15,sd+4)*1.6f; if(t<-el||t>er)continue;
    float ta=n1(t*fq+7,sd+5),tb=n1(t*fq*2.7f,sd+6),st=.6f*ta+.4f*tb; float u0=.05f*n1(t*3,sd+7)+.03f*tb,u1=1-(.10f+.30f*s->dry)*n1(t*2.4f+5,sd+8)-(.08f+.25f*s->dry)*tb; if(u<u0||u>u1)continue;
    float dryk=s->dry*ss(.35f,1.f,u); if(dryk>0&&n2(u*L*.05f,t*fq*1.7f,sd+9)<dryk*.75f)continue;
    float edge=ss(0,.10f,u-u0)*1.f, al=ss(0,.03f,u-u0)*ss(0,.03f,u1-u)*ss(0,.10f,el+t)*ss(0,.10f,er-t); al=al>.02f?(.35f+.65f*al):al;
    float mixv=ss(.38f,.66f,st+.10f*(n1(u*3,sd+10)-.5f)); float ridge=.75f*expf(-(el+t)*(el+t)*70)+.75f*expf(-(er-t)*(er-t)*70)+.9f*expf(-(u1-u)*(u1-u)*L*L/(W*W)*7.f); float wav=.16f*n1(u*L/(W*1.1f+3),sd+11);
    float hh=s->load*(.42f+.46f*(.5f+(st-.5f)*sm)+(sm<.9f?.95f:.55f)*ridge*(1-.6f*s->dry)+wav)*(.55f+.45f*edge); float hp=H[i]*.42f+hh; H[i]+=(hp-H[i])*al; if(A)A[i]+=(1-A[i])*al; float br=1+.10f*sm*(st-.5f); for(int c=0;c<3;c++){ float q=(s->c0[c]*(1-mixv)+s->c1[c]*mixv)*br; C[i*3+c]+=(q-C[i*3+c])*al; } } } }
// light the relief: slope shading, small cast shadows, a wet glint on the ridges
void relief(const float*C,const float*H,const float*K,float*O,int w,int h,float lx,float ly,float amt,float spec){ float l=sqrtf(lx*lx+ly*ly);lx/=l;ly/=l;
  #pragma omp parallel for
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){ int i=y*w+x; int xa=x>0?x-1:x,xb=x<w-1?x+1:x,ya=y>0?y-1:y,yb=y<h-1?y+1:y; float gx=(H[y*w+xb]-H[y*w+xa])*.5f,gy=(H[yb*w+x]-H[ya*w+x])*.5f; float k=K?K[i]:1; float sl=-(gx*lx+gy*ly); float d=sl*amt*k; d=d>.42f?.42f:d<-.50f?-.50f:d; float sh=0; for(int j=1;j<=7;j++){ int X=(int)(x+lx*j*1.5f),Y=(int)(y+ly*j*1.5f); if(X<0||Y<0||X>=w||Y>=h)break; float e=H[Y*w+X]-H[i]-j*.85f; if(e>sh)sh=e; } sh=1-.34f*k*ss(0,3.2f,sh); float g=1/sqrtf(1+(gx*gx+gy*gy)*.5f); float hx=-gx*.55f,hy=-gy*.55f,nn=1/sqrtf(hx*hx+hy*hy+1),hd=(hx*lx*.62f+hy*ly*.62f+.78f)*nn; float sp=powf(hd>0?hd:0,26.f)*spec*k*ss(.05f,.35f,sl); (void)g;
    for(int c=0;c<3;c++){ float q=C[i*3+c]*(1+d)*sh; q=q+sp*(1-q*.4f)+(d>0?d*.10f*k:0); O[i*3+c]=q<0?0:q>1?1:q; } } }

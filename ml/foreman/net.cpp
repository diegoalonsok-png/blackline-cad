// Blackline · la red del capataz en C++, compilada a WebAssembly para el navegador.
// Los pesos salen de train.py (PyTorch). Las dos primeras capas quedan fijas; la última se ajusta en la computadora de cada persona.
#include "weights.h"
enum{N=42,A=48,B=24};
static float x[N],a[A],b[B],own[B+1];   // own: lo aprendido acá, sumado a la última capa
static const float*const W1=W,*const b1=W1+N*A,*const W2=b1+A,*const b2=W2+A*B,*const W3=b2+B,*const b3=W3+B;
static float sig(float z){                // 1/(1+e^-z) sin biblioteca matemática
  if(z>30)return 1;if(z<-30)return 0;
  float t=-z*1.44269504f;int k=(int)(t<0?t-.5f:t+.5f);float r=(t-k)*.69314718f;
  float e=1+r*(1+r*(.5f+r*(1.f/6+r*(1.f/24+r*(1.f/120+r/720)))));
  union{int i;float f;}p;p.i=(k+127)<<23;return 1/(1+e*p.f);}
#define EXPORT(n) __attribute__((export_name(n))) extern "C"
EXPORT("cut") float cut(){return CUT;}
EXPORT("input") float*input(){return x;}
EXPORT("learned") float*learned(){return own;}
EXPORT("score") float score(){
  for(int i=0;i<A;i++){float s=b1[i];const float*w=W1+i*N;for(int j=0;j<N;j++)s+=w[j]*x[j];a[i]=s>0?s:0;}
  for(int i=0;i<B;i++){float s=b2[i];const float*w=W2+i*A;for(int j=0;j<A;j++)s+=w[j]*a[j];b[i]=s>0?s:0;}
  float z=b3[0]+own[B];for(int j=0;j<B;j++)z+=(W3[j]+own[j])*b[j];return sig(z);}
// Un paso de aprendizaje con lo que la persona decidió: y=1 está bien ahí, y=0 no. Acotado, para que nadie la desarme con unos clics.
EXPORT("learn") float learn(float y,float rate){
  float n=1;score();for(int j=0;j<B;j++)n+=b[j]*b[j];
  float g=(score()-y)*rate/n;
  for(int j=0;j<=B;j++){own[j]-=g*(j<B?b[j]:1);float m=j<B?.6f:1.5f;own[j]=own[j]>m?m:own[j]<-m?-m:own[j];}
  return score();}

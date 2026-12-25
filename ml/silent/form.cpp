// Pensar sin palabras, primer motor: mira la forma de un ambiente (20 números) y la convierte en un pensamiento de 24 números.
#include "form.h"
enum{F=20,H=32,D=24};
static float X[F],V[D];
#define API(n) extern "C" __attribute__((export_name(#n)))
static float soft(float v){return v/(1.f+(v<0?-v:v));}
API(input) float*input(){return X;}
API(output) float*output(){return V;}
API(look) void look(){float h[H];const float*w=FORM;
 for(int j=0;j<H;j++){float s=0;for(int i=0;i<F;i++)s+=*w++*X[i];h[j]=s;}for(int j=0;j<H;j++)h[j]=soft(h[j]+*w++);
 for(int j=0;j<D;j++){float s=0;for(int i=0;i<H;i++)s+=*w++*h[i];V[j]=s;}for(int j=0;j<D;j++)V[j]=soft(V[j]+*w++);}

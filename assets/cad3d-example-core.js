/* Blackline · Render IA por ejemplo — inference core (browser worker and Node tests).
   Runs the PyTorch model exported by ml/render/example/train_example.py.
   Image only: camera picture + example picture → new painting. Nothing is uploaded. */
(function(global){
'use strict';
function b64(s){
 if(typeof atob==='function'){var bin=atob(s),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
 return new Uint8Array(Buffer.from(s,'base64'));
}
function unpack(model){
 if(!model||model.format!=='blackline-example-render-v1')throw Error('Modelo de render IA no válido');
 if(model._w)return model._w;
 var W={};
 model.layers.forEach(function(L){
  var n=L.shape.reduce(function(a,b){return a*b;},1),out=new Float32Array(n);
  if(L.q){var q=new Int8Array(b64(L.q).buffer);if(q.length!==n)throw Error('Capa dañada: '+L.name);for(var i=0;i<n;i++)out[i]=q[i]*L.scale;}
  else{var f=b64(L.f),dv=new DataView(f.buffer,f.byteOffset,f.byteLength);if(f.length!==n*4)throw Error('Capa dañada: '+L.name);for(var j=0;j<n;j++)out[j]=dv.getFloat32(j*4,true);}
  W[L.name]={shape:L.shape,data:out};
 });
 Object.defineProperty(model,'_w',{value:W,enumerable:false});
 return W;
}
/* tensors: {c,h,w,data:Float32Array CHW} */
function conv3(x,Wt,bias,stride){
 var co=Wt.shape[0],ci=Wt.shape[1],w=Wt.data,s=stride||1;
 var H=x.h,Wd=x.w,oh=Math.floor((H+2-3)/s)+1,ow=Math.floor((Wd+2-3)/s)+1,out=new Float32Array(co*oh*ow),inp=x.data,plane=H*Wd,op=oh*ow;
 for(var o=0;o<co;o++){
  var ob=o*op,bv=bias?bias.data[o]:0;
  for(var p=0;p<op;p++)out[ob+p]=bv;
  for(var c=0;c<ci;c++){
   var ib=c*plane,wb=(o*ci+c)*9;
   for(var ky=0;ky<3;ky++)for(var kx=0;kx<3;kx++){
    var k=w[wb+ky*3+kx];if(k===0)continue;
    for(var y=0;y<oh;y++){
     var iy=y*s+ky-1;if(iy<0||iy>=H)continue;
     var row=ib+iy*Wd,orow=ob+y*ow;
     if(s===1){
      var x0=kx===0?1:0,x1=kx===2?ow-1:ow,off=row+kx-1;
      for(var xx=x0;xx<x1;xx++)out[orow+xx]+=k*inp[off+xx];
     }else{
      for(var x2=0;x2<ow;x2++){var ix=x2*s+kx-1;if(ix>=0&&ix<Wd)out[orow+x2]+=k*inp[row+ix];}
     }
    }
   }
  }
 }
 return {c:co,h:oh,w:ow,data:out};
}
function lrelu(t){var d=t.data;for(var i=0;i<d.length;i++)if(d[i]<0)d[i]*=.2;return t;}
function linear(v,Wt,b){var o=Wt.shape[0],n=Wt.shape[1],out=new Float32Array(o);for(var i=0;i<o;i++){var s=b?b.data[i]:0,r=i*n;for(var j=0;j<n;j++)s+=Wt.data[r+j]*v[j];out[i]=s;}return out;}
function stats(t){
 var out=new Float32Array(t.c*2),n=t.h*t.w;
 for(var c=0;c<t.c;c++){var s=0,s2=0,b=c*n;for(var i=0;i<n;i++){var v=t.data[b+i];s+=v;s2+=v*v;}var m=s/n,va=Math.max(0,(s2-n*m*m)/Math.max(1,n-1));out[c]=m;out[t.c+c]=Math.sqrt(va);}
 return out;
}
function cat(a,b){var d=new Float32Array(a.data.length+b.data.length);d.set(a.data,0);d.set(b.data,a.data.length);return {c:a.c+b.c,h:a.h,w:a.w,data:d};}
/* bilinear, half-pixel centres (PyTorch align_corners=False / TF halfPixelCenters) */
function upTo(t,h,w){
 var out=new Float32Array(t.c*h*w),fy=t.h/h,fx=t.w/w,X0=new Int32Array(w),X1=new Int32Array(w),AX=new Float32Array(w);
 for(var x=0;x<w;x++){var sx=Math.max(0,(x+.5)*fx-.5),x0=Math.min(t.w-1,Math.floor(sx));X0[x]=x0;X1[x]=Math.min(t.w-1,x0+1);AX[x]=sx-x0;}
 for(var y=0;y<h;y++){
  var sy=Math.max(0,(y+.5)*fy-.5),y0=Math.min(t.h-1,Math.floor(sy)),y1=Math.min(t.h-1,y0+1),ay=sy-y0;
  for(var c=0;c<t.c;c++){var r0=(c*t.h+y0)*t.w,r1=(c*t.h+y1)*t.w,o=(c*h+y)*w,d=t.data;
   for(x=0;x<w;x++){var a=d[r0+X0[x]]+(d[r0+X1[x]]-d[r0+X0[x]])*AX[x],b=d[r1+X0[x]]+(d[r1+X1[x]]-d[r1+X0[x]])*AX[x];out[o+x]=a+(b-a)*ay;}}
 }
 return {c:t.c,h:h,w:w,data:out};
}
function fromRGBA(px,w,h){var n=w*h,d=new Float32Array(3*n);for(var i=0;i<n;i++){d[i]=px[i*4]/255;d[n+i]=px[i*4+1]/255;d[2*n+i]=px[i*4+2]/255;}return {c:3,h:h,w:w,data:d};}
/* Style code of an example image (any size; it is read at ≤256 px by the caller). */
function styleCode(model,px,w,h){
 var W=unpack(model),x=fromRGBA(px,w,h),feats=[stats(x)];
 for(var i=0;i<4;i++){x=lrelu(conv3(x,W['style.convs.'+i+'.weight'],W['style.convs.'+i+'.bias'],2));feats.push(stats(x));}
 var n=feats.reduce(function(a,f){return a+f.length;},0),v=new Float32Array(n),o=0;
 feats.forEach(function(f){v.set(f,o);o+=f.length;});
 var hdn=linear(v,W['style.head.0.weight'],W['style.head.0.bias']);for(var k=0;k<hdn.length;k++)if(hdn[k]<0)hdn[k]*=.2;
 return Array.from(linear(hdn,W['style.head.2.weight'],W['style.head.2.bias']));
}
function film(W,name,x,s,stride){
 var t=conv3(x,W['painter.'+name+'.conv.weight'],W['painter.'+name+'.conv.bias'],stride);
 var gb=linear(s,W['painter.'+name+'.film.weight'],W['painter.'+name+'.film.bias']),n=t.h*t.w;
 for(var c=0;c<t.c;c++){var g=1+gb[c],b=gb[t.c+c],o=c*n;for(var i=0;i<n;i++){var v=t.data[o+i]*g+b;t.data[o+i]=v<0?v*.2:v;}}
 return t;
}
/* Paint: camera RGBA (w×h) + style code → RGBA. progress(f) optional. */
function paint(model,px,w,h,code,progress){
 var W=unpack(model),s=Float32Array.from(code),x=fromRGBA(px,w,h),step=function(f){if(progress)progress(f);};
 var e1=film(W,'e1',x,s);step(.12);var e2=film(W,'e2',e1,s,2);step(.2);var e3=film(W,'e3',e2,s,2);var e4=film(W,'e4',e3,s,2);
 var m=film(W,'m2',film(W,'m1',e4,s),s);for(var i=0;i<m.data.length;i++)m.data[i]+=e4.data[i];step(.3);
 var d3=film(W,'d3',cat(upTo(m,e3.h,e3.w),e3),s);step(.4);
 var d2=film(W,'d2',cat(upTo(d3,e2.h,e2.w),e2),s);step(.6);
 var d1=film(W,'d1',cat(upTo(d2,e1.h,e1.w),e1),s);step(.9);
 var y=conv3(cat(d1,x),W['painter.out.weight'],W['painter.out.bias'],1),n=w*h,out=new Uint8ClampedArray(n*4);
 for(var p=0;p<n;p++){for(var c=0;c<3;c++)out[p*4+c]=255/(1+Math.exp(-y.data[c*n+p]));out[p*4+3]=255;}
 step(1);return out;
}
/* GPU path (TensorFlow.js, WebGL backend in the worker; CPU backend as fallback).
   Same network, same numbers: explicit 1-pixel padding like PyTorch, nearest upsampling. */
function tfWeights(tf,model){
 if(model._tf)return model._tf;
 var W=unpack(model),T={};
 Object.keys(W).forEach(function(k){
  var L=W[k];
  if(L.shape.length===4){ // PyTorch OIHW → TF HWIO
   var o=L.shape[0],i=L.shape[1],d=new Float32Array(L.data.length);
   for(var a=0;a<o;a++)for(var b=0;b<i;b++)for(var y=0;y<3;y++)for(var x=0;x<3;x++)d[((y*3+x)*i+b)*o+a]=L.data[((a*i+b)*3+y)*3+x];
   T[k]=tf.tensor4d(d,[3,3,i,o]);
  }else if(L.shape.length===2){ // Linear [out,in] → [in,out]
   var ro=L.shape[0],ri=L.shape[1],t=new Float32Array(L.data.length);
   for(var r=0;r<ro;r++)for(var c=0;c<ri;c++)t[c*ro+r]=L.data[r*ri+c];
   T[k]=tf.tensor2d(t,[ri,ro]);
  }else T[k]=tf.tensor1d(L.data);
 });
 Object.defineProperty(model,'_tf',{value:T,enumerable:false});
 return T;
}
function paintTF(tf,model,px,w,h,code){
 var T=tfWeights(tf,model),P=[[0,0],[1,1],[1,1],[0,0]];
 var out=tf.tidy(function(){
  var s=tf.tensor2d(Float32Array.from(code),[1,code.length]);
  var rgb=new Float32Array(w*h*3);for(var i=0;i<w*h;i++){rgb[i*3]=px[i*4]/255;rgb[i*3+1]=px[i*4+1]/255;rgb[i*3+2]=px[i*4+2]/255;}
  var x=tf.tensor4d(rgb,[1,h,w,3]);
  function film(name,t,stride){
   var c=tf.add(tf.conv2d(t,T['painter.'+name+'.conv.weight'],stride||1,P),T['painter.'+name+'.conv.bias']);
   var gb=tf.add(tf.matMul(s,T['painter.'+name+'.film.weight']),T['painter.'+name+'.film.bias']),n=c.shape[3];
   var g=tf.reshape(tf.add(tf.slice(gb,[0,0],[1,n]),1),[1,1,1,n]),b=tf.reshape(tf.slice(gb,[0,n],[1,n]),[1,1,1,n]);
   return tf.leakyRelu(tf.add(tf.mul(c,g),b),.2);
  }
  var up=function(t,ref){return tf.image.resizeBilinear(t,[ref.shape[1],ref.shape[2]],false,true);};
  var e1=film('e1',x),e2=film('e2',e1,2),e3=film('e3',e2,2),e4=film('e4',e3,2);
  var m=tf.add(film('m2',film('m1',e4)),e4);
  var d3=film('d3',tf.concat([up(m,e3),e3],3)),d2=film('d2',tf.concat([up(d3,e2),e2],3)),d1=film('d1',tf.concat([up(d2,e1),e1],3));
  var y=tf.sigmoid(tf.add(tf.conv2d(tf.concat([d1,x],3),T['painter.out.weight'],1,P),T['painter.out.bias']));
  return tf.mul(tf.squeeze(y,[0]),255);
 });
 return out.data().then(function(d){
  out.dispose();var o=new Uint8ClampedArray(w*h*4);
  for(var i=0;i<w*h;i++){o[i*4]=d[i*3];o[i*4+1]=d[i*3+1];o[i*4+2]=d[i*3+2];o[i*4+3]=255;}
  return o;
 });
}
var api={version:'1.1.0',unpack:unpack,styleCode:styleCode,paint:paint,paintTF:paintTF};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(global)global.BlacklineExampleRender=api;
})(typeof self!=='undefined'?self:(typeof globalThis!=='undefined'?globalThis:this));

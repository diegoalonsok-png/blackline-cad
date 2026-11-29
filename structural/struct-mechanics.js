/* Experimental analytical mechanics. Units: m, kN, kN/m², m⁴, kg.
 * Not a member design, wind code or stability approval. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BlacklineMechanics=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function real(v,label){if(typeof v!=='number'||!Number.isFinite(v))throw new RangeError(label+' must be finite');return v;}
 function pos(v,label){real(v,label);if(v<=0)throw new RangeError(label+' must be positive');return v;}
 function result(values){if(!Object.values(values).every(Number.isFinite))throw new RangeError('Numerical overflow');return Object.freeze({status:'experimental-analytical-only',...values});}
 const TF=9.80665;
 function toKN(v,unit){real(v,'force');if(unit!=='kN'&&unit!=='tf')throw new RangeError('Force unit must be kN or tf');return real(v*(unit==='tf'?TF:1),'converted force');}
 function fromKN(v,unit){real(v,'force');if(unit!=='kN'&&unit!=='tf')throw new RangeError('Force unit must be kN or tf');return real(v/(unit==='tf'?TF:1),'converted force');}
 // Solid circular homogeneous isotropic section, linear elasticity, constant torque.
 // Free Saint-Venant torsion; no warping, buckling, cracking or anisotropy.
 function circularSection({radius,L,G,N,Mx,My,T}){
  pos(radius,'radius');pos(L,'length');pos(G,'shear modulus');[N,Mx,My,T].forEach((v,i)=>real(v,['N','Mx','My','T'][i]));
  const A=Math.PI*radius**2,I=Math.PI*radius**4/4,J=2*I;
  if(!(A>0&&I>0&&J>0&&Number.isFinite(A)&&Number.isFinite(I)&&Number.isFinite(J)))throw new RangeError('Section outside numerical range');
  const axial=N/A,bending=Math.hypot(Mx,My)*radius/I,shear=Math.abs(T)*radius/J;
  const minNormal=axial-bending,maxNormal=axial+bending;
  return result({areaM2:A,inertiaM4:I,torsionConstantM4:J,minNormalKPa:minNormal,maxNormalKPa:maxNormal,maxTorsionalShearKPa:shear,maxVonMisesKPa:Math.hypot(Math.max(Math.abs(minNormal),Math.abs(maxNormal)),Math.sqrt(3)*shear),twistRad:T*L/(G*J)});
 }
 // Euler elastic flexural bifurcation; K supplied, not a code resistance.
 function eulerCritical({E,I,L,K}){pos(E,'E');pos(I,'I');pos(L,'L');pos(K,'K');return result({effectiveLengthM:K*L,idealElasticCriticalLoadKN:Math.PI**2*E*I/(K*L)**2});}
 // Reference kinetic pressure alone, not design wind pressure.
 function windKineticPressure({density,speed}){pos(density,'density kg/m³');real(speed,'speed m/s');if(speed<0)throw new RangeError('Negative speed');return result({kineticPressureKPa:0.5*density*speed**2/1000});}
 // Simply supported span, one static moving unit load; influence ordinate
 // of reactions and bending moment at a chosen section, not bridge design.
 function influenceLine({length,section,position}){pos(length,'span');real(section,'section');real(position,'position');if(section<0||section>length||position<0||position>length)throw new RangeError('Outside span');const left=(length-position)/length,right=position/length;return result({leftReaction:left,rightReaction:right,momentOrdinateM:position<=section?position*(length-section)/length:section*(length-position)/length});}
 return Object.freeze({TF,toKN,fromKN,circularSection,eulerCritical,windKineticPressure,influenceLine});
});
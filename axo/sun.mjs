/* Blackline Axo · sol. Posición por latitud, mes y hora solar, y la caja de luz para la sombra. Aproximación de declinación, suficiente para ver asoleamiento. */
const D=Math.PI/180;
/** x al este, y al norte, z arriba; `north` gira el norte del dibujo en sentido horario. */
export function sunAt({hour=15,month=3,lat=-34.6,north=0}={}){const day=(month-1)*30.4+21,dec=-23.44*Math.cos((day+10)*2*Math.PI/365)*D,h=(hour-12)*15*D,p=lat*D,alt=Math.asin(Math.sin(p)*Math.sin(dec)+Math.cos(p)*Math.cos(dec)*Math.cos(h)),e=-Math.cos(dec)*Math.sin(h),n=Math.sin(dec)*Math.cos(p)-Math.cos(dec)*Math.cos(h)*Math.sin(p),az=Math.atan2(e,n)+north*D;return {alt:alt/D,az:((az/D)%360+360)%360,dir:[Math.sin(az)*Math.cos(alt),Math.cos(az)*Math.cos(alt),Math.sin(alt)],up:alt>.5*D}}
export function dayOf(o){let a=null,b=null;for(let h=0;h<24;h+=1/12)if(sunAt({...o,hour:h}).alt>0){a??=h;b=h}return [a,b]}

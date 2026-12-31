/* Notas generales y abreviaturas de la lámina, según el país del plano. */
const NOTES={
 US:[['Do not scale drawings. Written dimensions govern.','No medir sobre el plano. Valen las cotas escritas.'],
  ['Verify all dimensions and conditions in the field before starting work.','Verificar medidas y condiciones en obra antes de empezar.'],
  ['Report discrepancies to the architect before proceeding.','Informar toda diferencia al arquitecto antes de seguir.'],
  ['Dimensions are to face of wall or grid line, U.N.O.','Las cotas son a cara de muro o a eje, salvo indicación.'],
  ['Door and window sizes per schedule. Confirm rough openings with manufacturer.','Aberturas según planilla. Confirmar vanos con el fabricante.'],
  ['All work shall comply with the codes adopted by the local jurisdiction.','Todo trabajo cumple los códigos adoptados por la jurisdicción.']],
 AR:[['Dimensions in metres. Written dimensions govern over scaled ones.','Cotas en metros. Valen las cotas escritas sobre las medidas en el plano.'],
  ['Verify all dimensions on site before starting work.','Verificar todas las medidas en obra antes de ejecutar.'],
  ['Report discrepancies to the site architect before proceeding.','Informar toda diferencia a la dirección de obra antes de seguir.'],
  ['Levels refer to the ±0.00 shown on the drawings.','Los niveles se refieren al ±0,00 indicado en los planos.'],
  ['Openings per schedule. Check the opening on site before manufacture.','Carpinterías según planilla. Rectificar el vano en obra antes de fabricar.'],
  ['All work complies with the building code in force at the site.','Los trabajos cumplen el código de edificación vigente en el lugar.']]};
NOTES.EU=NOTES.AR;
const ABBR={
 US:[['A.F.F.','Above finished floor','Sobre piso terminado'],['CMU','Concrete masonry unit','Bloque de hormigón'],['CONC.','Concrete','Hormigón'],['DN / UP','Down / up','Baja / sube'],['EL.','Elevation','Nivel'],['EXT.','Exterior','Exterior'],['F.F.E.','Finished floor elevation','Nivel de piso terminado'],['GYP. BD.','Gypsum board','Placa de yeso'],['INT.','Interior','Interior'],['MAX. / MIN.','Maximum / minimum','Máximo / mínimo'],['N.T.S.','Not to scale','Sin escala'],['R.D.','Roof drain','Desagüe de techo'],['S.F.','Square feet','Pies cuadrados'],['TYP.','Typical','Típico'],['U.N.O.','Unless noted otherwise','Salvo indicación']],
 AR:[['NPT','Finished floor level','Nivel de piso terminado'],['ANT.','Sill','Antepecho'],['P / V','Door / window','Puerta / ventana'],['EPS','Expanded polystyrene','Poliestireno expandido'],['H°A°','Reinforced concrete','Hormigón armado'],['BDT','Roof drain','Boca de desagüe de techo'],['M.L.','Linear metres','Metros lineales'],['S/E','Not to scale','Sin escala'],['TÍP.','Typical','Típico']]};
ABBR.EU=ABBR.AR.filter(q=>q[0]!=='BDT').concat([['SUM.','Roof drain','Sumidero']]);
/** Dos tablas listas para la lámina: [{title,w,rows,W,H}]. dt(en,es) elige el idioma del plano. */
export function noteTables(region,dt,{notes=true}={}){
 const R=NOTES[region]?region:'AR',out=[],add=(title,w,rows)=>out.push({title,w,rows,W:w.reduce((a,b)=>a+b,0),H:(rows.length+1)*5});
 if(notes)add(dt('GENERAL NOTES','NOTAS GENERALES'),[10,128],[[dt('No.','N.º'),dt('Note','Nota')],...NOTES[R].map((q,i)=>[String(i+1),dt(...q)])]);
 const A=ABBR[R],n=Math.ceil(A.length/3),h=[dt('Abbr.','Abrev.'),dt('Meaning','Significado')],rows=[[...h,...h,...h]];
 for(let i=0;i<n;i++)rows.push([0,1,2].flatMap(k=>{const q=A[i+k*n];return q?[q[0],dt(q[1],q[2])]:['','']}));
 add(dt('ABBREVIATIONS','ABREVIATURAS'),[20,42,20,42,20,42],rows);return out;
}

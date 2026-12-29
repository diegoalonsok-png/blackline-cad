// Reuse Blackline Convert's existing vector-only PDF→DXF path. No image trace, OCR or remote conversion.
let engine;
async function getEngine(){return engine||(engine=(async()=>{
 await import('/convert/cad.js?v=20261213-verified-v2');
 const m=await import('/convert/vendor/pdf.min.mjs');
 m.GlobalWorkerOptions.workerSrc='/convert/vendor/pdf.worker.min.mjs';
 globalThis.BC.pdfjs=m;return m;
})().catch(e=>{engine=null;throw e}))}
export const MAX_SCALE=100000;
export function validPdfScale(n){return Number.isFinite(n)&&n>0&&n<=MAX_SCALE}
export function referenceScale(modelMetres,paperMm){const n=modelMetres*1000/paperMm;return modelMetres>0&&paperMm>0&&validPdfScale(n)?n:null}
export async function openVectorPdf(file){
 const m=await getEngine();
 const doc=await m.getDocument({data:new Uint8Array(await file.arrayBuffer()),standardFontDataUrl:new URL('/convert/vendor/standard_fonts/',location.origin).href,isEvalSupported:false}).promise;
 if(doc.numPages>200){await doc.destroy();throw Error('PDF has more than 200 pages; split it before opening')}
 return doc;
}
export async function inspectVectorPage(doc,no){
 const m=await getEngine(),page=await doc.getPage(no),vp=page.getViewport({scale:1}),ops=await page.getOperatorList();
 const O=m.OPS,img=new Set(Object.keys(O).filter(k=>/^paint(?:Image|InlineImage|Jpeg|SolidColorImage)/.test(k)).map(k=>O[k])),curves=new Set([O.curveTo,O.curveTo2,O.curveTo3]);
 let images=0,curvePaths=0,clipping=0;
 for(let i=0;i<ops.fnArray.length;i++){const fn=ops.fnArray[i];if(img.has(fn))images++;if(fn===O.constructPath&&Array.from(ops.argsArray[i]?.[0]||[]).some(c=>curves.has(c)))curvePaths++;if(fn===O.clip||fn===O.eoClip)clipping++}
 return {widthMm:vp.width*25.4/72,heightMm:vp.height*25.4/72,images,curvePaths,clipping,rotate:page.rotate};
}
export async function vectorDxf(doc,page,scale=null){
 await getEngine();
 if(scale!==null&&!validPdfScale(scale))throw Error('Invalid PDF scale');
 // Importer emits mm for source-paper preview, and metres only after user-confirmed scale.
 const dxf=await globalThis.BC.pdfToDXF(doc,page,scale===null?1:scale/1000,scale===null?4:6);
 // The shared vector importer emits legacy AC1009; INSUNITS is a later DXF header.
 // Promote only the version marker so the local native DWG converter preserves the explicit units; LINE/POLYLINE/TEXT entities are valid in AC1015.
 return dxf.replace(/(\$ACADVER\r?\n1\r?\n)AC1009(?=\r?\n)/,'$1AC1015');
}
export function hasVectorGeometry(parsed){return (parsed?.entities||[]).some(e=>e.type==='line'||(e.type==='polyline'&&e.pts?.length>1))}

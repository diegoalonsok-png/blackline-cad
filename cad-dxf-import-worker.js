/* Local file processing only. No uploads. */
importScripts('cad-dxf-proxy-2d.js?v=20261203-aec-v2','cad-hatch-patterns.js?v=20261224-lib1','cad-dxf-parser.js?v=20261229-import-report-1');
self.onmessage=function(e){
 try{const {text,options,style}=e.data;const result=self.CAD2DDxfParser.parse(text,options,style);self.postMessage({result});}
 catch(err){self.postMessage({error:String(err?.message||err),fatal:!!err?.cadImportFatal});}
};

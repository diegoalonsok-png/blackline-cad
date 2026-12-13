"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const source=fs.readFileSync("convert/cad-transfer.js","utf8");
const classify=new Function("const MAX=100*1024*1024;"+source.slice(source.indexOf("async function classify("),source.indexOf("if(ch)ch.onmessage"))+";return classify")();
test("CAD transfer rejects false DXF headers and accepts real ASCII group codes",async()=>{
 const blob=s=>new Blob([s]);
 for(const s of ["0\nSECTION\n2\nHEADER\n","999\r\ncomment\r\n  0\r\nSECTION\r\n","\uFEFF0\nSECTION\n"])assert.equal(await classify("plan.dxf",blob(s)),"2d");
 for(const s of ["Some SECTION text","1\nSECTION\n","AutoCAD Binary DXF\r\n\u001a\0SECTION","999\nSECTION\n"])assert.equal(await classify("fake.dxf",blob(s)),null);
 assert.equal(await classify("dxf",blob("0\nSECTION\n")),null);
});
test("clearing transfers while validation is pending does not restore old records",async()=>{
 let release;
 class Channel {postMessage(){throw Error("unexpected transfer")}}
 const win={},doc={readyState:"loading",addEventListener(){},createElement(){throw Error("stale control")}};
 vm.runInNewContext(source,{window:win,document:doc,BroadcastChannel:Channel,Blob,crypto:require("node:crypto").webcrypto});
 const blob=new Blob(["0\nSECTION\n"]);
 blob.slice=()=>({text:()=>new Promise(resolve=>{release=resolve})});
 const pending=win.BlacklineConvertTransfer.attach({isConnected:true},"plan.dxf",blob);
 win.BlacklineConvertTransfer.clear();release("0\nSECTION\n");
 assert.equal(await pending,false);
});
const meaning=require("../search/meaning.js"),win={BlacklineMeaning:meaning};
vm.runInNewContext(fs.readFileSync("search/summary-ai.js","utf8"),{window:win});
test("AI evidence preserves signed and decimal quantities and rejects negation flips",()=>{
 const quote="El rendimiento del sistema es 12,5% y la variación registrada es -3,2.";
 const doc={content:quote,url:"https://example.org/source"};
 const check=text=>win.BlacklineSummary.validate({claims:[{id:0,text,quote}]},[doc]).length;
 assert.equal(check(quote),1);
 for(const s of [quote.replace("12,5%","12,0%"),quote.replace("-3,2","3,2"),quote.replace("12,5%","12%"),quote.replace("es 12","no es 12")])assert.equal(check(s),0,s);
 assert.equal(win.BlacklineSummary.validate({claims:[{id:0,text:quote,quote}]},[{...doc,content:null}]).length,0);
});
test("malformed and non-web URLs do not crash constrained search",()=>{
 const f=meaning.analyze("plano site:example.org").constraints;
 assert.equal(meaning.accepts(f,{url:"not a url"}),false);
 assert.equal(meaning.accepts(f,{url:"ftp://example.org/a",title:"plano"}),false);
 assert.equal(meaning.accepts(f,{url:"https://example.org/a",title:"plano"}),true);
});

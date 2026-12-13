import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const js=readFileSync("search/search.js","utf8");
const module=readFileSync("search/documentary-discovery.js","utf8");
const image=(title,host="upload.wikimedia.org",license="CC BY-SA 4.0")=>({title:"File:"+title+".jpg",imageinfo:[{mime:"image/jpeg",thumburl:"https://"+host+"/image/"+encodeURIComponent(title)+".jpg",descriptionurl:"https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(title)+".jpg",extmetadata:{LicenseShortName:{value:license},Artist:{value:"Documented photographer"},ImageDescription:{value:title}}}]});
test("documentary gallery uses Vitruvia ranking, Wikimedia attribution and safe image hosts",async()=>{
 const context={window:{},fold:v=>String(v||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim(),URL,URLSearchParams,AbortController,clean(raw){try{return new URL(raw)}catch{return null}},fetch:async()=>({ok:true,json:async()=>({query:{pages:[image("Pink Floyd live concert"),image("Unrelated landscape"),image("Pink Floyd concert unsafe host","other.example"),image("Pink Floyd concert without license","upload.wikimedia.org","")]}})})};
 vm.runInNewContext(module,context);
 vm.runInNewContext(js.slice(js.indexOf("async function documentaryGallery("),js.indexOf("async function startVisuals("))+";globalThis.gallery=documentaryGallery;",context);
 const result=await context.gallery("Pink Floyd",{title:"Pink Floyd",description:"English rock band"},new AbortController().signal);
 assert.equal(result.length,1);assert.match(result[0].title,/Pink Floyd live/);assert.equal(result[0].license,"CC BY-SA 4.0");
});
test("separate visual lifecycle, privacy and media permissions",()=>{
 assert.match(js,/visualRun\?\.abort\(\)/);assert.match(js,/ticket!==epoch\|\|c\.signal\.aborted\|\|\$\("localOnly"\)\.checked/);
 assert.match(js,/void startVisuals\(q,ticket,direct\.find/);
 const html=readFileSync("search/index.html","utf8"),headers=readFileSync("_headers","utf8");
 assert.match(html,/documentary-discovery\.js/);assert.match(html,/connect-src[^;]*https:\/\/commons\.wikimedia\.org/);
 assert.match(headers,/connect-src[^;]*https:\/\/commons\.wikimedia\.org/);
});

test("an image of another artist mentioning Mozart in its description is rejected",async()=>{
 const wrong=image("Pier Paolo Pasolini portrait");wrong.imageinfo[0].extmetadata.ImageDescription.value="An exhibition featuring Mozart and Pasolini";
 const context={window:{},fold:v=>String(v||"").toLowerCase(),URL,URLSearchParams,AbortController,clean(raw){try{return new URL(raw)}catch{return null}},fetch:async()=>({ok:true,json:async()=>({query:{pages:[image("Wolfgang Amadeus Mozart portrait"),wrong]}})})};
 vm.runInNewContext(module,context);vm.runInNewContext(js.slice(js.indexOf("async function documentaryGallery("),js.indexOf("async function startVisuals("))+";globalThis.gallery=documentaryGallery;",context);
 const result=await context.gallery("Mozart",{title:"Wolfgang Amadeus Mozart",description:"composer"},new AbortController().signal);
 assert.equal(result.length,1);assert.match(result[0].title,/Mozart/);
});

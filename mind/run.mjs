/* Blackline Mind · prueba de programas. Corre el código que escribió un modelo en un marco aislado, sin red ni acceso a la página, y lo corta si no termina. */
const same=(a,b)=>{if(typeof a==='number'&&typeof b==='number')return a===b||Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(a),Math.abs(b));if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>same(v,b[i]));if(a&&b&&typeof a==='object'&&typeof b==='object'){const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>x in b&&same(a[x],b[x]))}return a===b};
/* Python de verdad (CPython en WebAssembly) en un proceso aislado. Sólo puede bajar el propio intérprete y numpy; el resto de la red está cerrado. */
const CDN='https://cdn.jsdelivr.net/pyodide/v0.28.3/full/',PY=`let P;onmessage=async e=>{const say=r=>postMessage(r);try{if(!P){importScripts('${CDN}pyodide.js');P=await loadPyodide({indexURL:'${CDN}'})}await P.loadPackagesFromImports(e.data.code);postMessage('ready');self.fetch=self.XMLHttpRequest=self.WebSocket=self.importScripts=undefined;P.globals.set('_calls',JSON.stringify(e.data.calls));P.globals.set('_code',e.data.code);say(JSON.parse(await P.runPythonAsync(\`
import json,traceback
_o=[]
def _plain(v):
    if hasattr(v,'tolist'): return v.tolist()
    if isinstance(v,(set,tuple)): return list(v)
    return str(v)
try:
    _g={'__name__':'program'}
    exec(compile(_code,'program.py','exec'),_g)
    for a in json.loads(_calls):
        try: _o.append({'out':json.loads(json.dumps(_g['run'](*a),default=_plain))})
        except Exception as x: _o.append({'error':''.join(traceback.format_exception_only(type(x),x)).strip()})
except Exception as x:
    _o=[{'error':''.join(traceback.format_exception_only(type(x),x)).strip()} for _ in json.loads(_calls)]
json.dumps(_o)
\`)))}catch(x){say(e.data.calls.map(()=>({error:'Python: '+String(x.message||x).split('\\n').slice(-2).join(' ')})))}}`;
/** Ejecuta run(...args) por cada lista de argumentos. Devuelve [{out}|{error}]. */
export function execute(code,calls,ms=3000,lang='js'){const py=lang==='py';return new Promise(done=>{const f=document.createElement('iframe'),id=crypto.randomUUID();f.setAttribute('sandbox','allow-scripts');f.hidden=true;
 const inner=py?PY:`onmessage=e=>{let run_;const r=[];try{run_=(0,()=>{${code}\n;return run})()}catch(x){postMessage(e.data.calls.map(()=>({error:String(x)})));return}for(const a of e.data.calls){try{const v=run_(...a);r.push({out:v===undefined?null:JSON.parse(JSON.stringify(v))})}catch(x){r.push({error:String(x&&x.stack||x).split('\\n').slice(0,2).join(' ')})}}postMessage(r)}`;
 // El programa viaja como dato y recién adentro del marco se vuelve un proceso aparte.
 f.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline' blob:${py?" 'wasm-unsafe-eval' "+CDN:''};worker-src blob:${py?';connect-src '+CDN:''}"><script>onmessage=e=>{const d=e.data,say=r=>parent.postMessage({id:d.id,r},'*');let w;try{w=new Worker(URL.createObjectURL(new Blob([d.code],{type:'text/javascript'})))}catch(x){return say([{error:String(x)}])}const stop=()=>{w.terminate();say(d.calls.map(()=>({error:'It did not finish in ${ms/1000} seconds'})))};let t=setTimeout(stop,${py?90000:ms});w.onmessage=m=>{clearTimeout(t);if(m.data==='ready'){t=setTimeout(stop,${ms});return}w.terminate();say(m.data)};w.onerror=x=>{clearTimeout(t);w.terminate();say(d.calls.map(()=>({error:x.message||'Syntax error'})))};w.postMessage({calls:d.calls,code:d.src})}<\/script>`;
 const end=r=>{removeEventListener('message',on);clearTimeout(T);f.remove();done(r)},on=e=>{if(e.source===f.contentWindow&&e.data?.id===id)end(e.data.r)},T=setTimeout(()=>end(calls.map(()=>({error:'The test frame did not answer'}))),(py?92000:0)+ms+2500);addEventListener('message',on);f.onload=()=>f.contentWindow.postMessage({id,code:inner,src:py?code:'',calls},'*');document.body.append(f)})}
/** Pasa las pruebas. {ok, results, report}: report es lo que se le manda al modelo para que corrija. */
export async function verify(s){const R=await execute(s.code,s.tests.map(t=>t.in),s.lang==='py'?15000:3000,s.lang),results=s.tests.map((t,i)=>({...t,...R[i],ok:!R[i]?.error&&same(R[i]?.out,t.out)}));return {ok:results.every(r=>r.ok),results,report:results.filter(r=>!r.ok).map(r=>`run(${r.in.map(v=>JSON.stringify(v)).join(', ')}) ${r.error?'threw '+r.error:'returned '+JSON.stringify(r.out)}; expected ${JSON.stringify(r.out===undefined?null:s.tests.find(t=>t.in===r.in).out)}`).join('\n').slice(0,1400)}}
export {same};

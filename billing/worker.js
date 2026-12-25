/* CAD2D · Servidor de cuentas y suscripciones (Cloudflare Worker + D1 + Stripe).
 * PLANTILLA NO DESPLEGADA. Ver billing/README.md antes de publicar.
 *
 * Variables (wrangler secret put …): STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SESSION_SECRET, RESEND_API_KEY
 * Variables (wrangler.toml [vars]):    APP_ORIGIN, APP_PATH ('/' en Cloudflare Pages), API_ORIGIN, PRICE_PRO_MONTHLY, PRICE_PRO_YEARLY, PRICE_STUDIO_MONTHLY, PRICE_STUDIO_YEARLY, STRIPE_TAX ('1' = IVA automático),
 *                                      TRIAL_DAYS (90 = 3 meses), MAIL_FROM, COOKIE_DOMAIN
 * Base de datos D1 enlazada como DB (schema.sql).
 *
 * Endpoints
 *   GET  /auth/login              formulario de acceso por enlace mágico (sin contraseñas)
 *   POST /auth/request            {email} → envía enlace de un solo uso (15 min)
 *   GET  /auth/verify?token=      paso de confirmación (no consume el token; evita que antivirus de correo lo gasten)
 *   POST /auth/verify             crea la sesión (cookie HttpOnly, Secure, SameSite=Lax) y vuelve a la app
 *   POST /auth/code               {email, code} → mismo acceso con el código de 8 cifras del correo (app de escritorio:
 *                                 el enlace se abre en el navegador del sistema y la sesión no llegaría a la app)
 *
 * Protecciones: cabeceras de seguridad y CSP en todas las respuestas, POST solo desde la app (anti-CSRF),
 * límite de tamaño, máx. 3 enlaces vigentes por correo, límites por IP opcionales (AUTH_LIMITER, API_LIMITER).
 *   POST /auth/logout
 *   GET  /api/status              {plan:'trial'|'free'|'pro'|'studio', trialEndsAt, email, teamOf?}
 *   POST /api/checkout            {plan:'pro'|'pro-yearly'|'studio'|'studio-yearly'} → {url} de Stripe Checkout
 *   GET  /api/xref/projects       XREF: mis proyectos + los de mi equipo (solo lectura) · GET /api/xref/projects/<id> · GET /api/xref/stamps?ids=a,b
 *   GET  /api/team                plan Estudio: {members:[email], max} · POST /api/team/add {email} · POST /api/team/remove {email}
 *   POST /api/portal              → {url} del portal de facturación de Stripe
 *   POST /api/stripe-webhook      eventos firmados de Stripe (fuente de verdad del plan)
 *   GET  /api/projects            lista de proyectos en la nube · POST /api/projects {id?,name,data} guarda (crea o actualiza; guarda 10 versiones)
 *   GET  /api/projects/<id>       abre · POST …/rename · POST …/delete · POST …/share {on} · GET …/versions[/<n>]
 *   GET  /api/share/<shareId>     proyecto compartido de solo lectura (sin sesión)
 *   GET  /api/share/<shareId>/comments · POST {name,text,x?,y?}  comentarios de quien recibe el enlace (dueño Pro/Estudio/prueba)
 *   GET  /api/projects/<id>/comments · POST /api/projects/<id>/comments/<n>/delete   el dueño lee y borra comentarios
 *   Versiones: 30 por proyecto en Pro y Estudio (también durante la prueba), 10 en el plan gratis.
 *
 * Mercado Pago (cobro en pesos para Argentina; se activa solo si están MP_ACCESS_TOKEN y los precios MP_PRICE_*)
 *   POST /api/mp-checkout         {plan} → {url} de suscripción automática (preapproval) de Mercado Pago
 *   POST /api/mp-cancel           cancela la renovación; el plan sigue hasta el fin del período pagado
 *   POST /api/mp-webhook          avisos firmados de Mercado Pago (x-signature con MP_WEBHOOK_SECRET)
 *   Secretos: MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET · Vars: MP_PRICE_PRO_MONTHLY, MP_PRICE_PRO_YEARLY, MP_PRICE_STUDIO_MONTHLY, MP_PRICE_STUDIO_YEARLY (ARS, IVA incl.)
 *
 * Estudiantes (50 % con correo universitario, válido 1 año)
 *   POST /api/student/request     {email} → envía un código de 6 dígitos a ese correo universitario
 *   POST /api/student/verify      {code}  → activa el descuento (Mercado Pago: 50 % del precio; Stripe: cupón STRIPE_STUDENT_COUPON)
 *   Vars opcionales: STUDENT_DOMAINS (dominios extra separados por coma), STUDENT_DISCOUNT (por defecto 50)
 */
const enc=new TextEncoder();
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8',...headers}});
const now=()=>Math.floor(Date.now()/1000);
const b64url=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const randomToken=(n=32)=>b64url(crypto.getRandomValues(new Uint8Array(n)));
async function hmac(secret,data){
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(data)));
}
const hex=u8=>[...u8].map(b=>b.toString(16).padStart(2,'0')).join('');
function safeEqual(a,b){if(a.length!==b.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return r===0}
async function sha256(s){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))))}

/* ---------- Sesión firmada ---------- */
async function makeSession(env,userId){
 const payload=userId+'.'+(now()+60*60*24*30);
 return payload+'.'+b64url(await hmac(env.SESSION_SECRET,payload));
}
async function readSession(env,req){
 const raw=(req.headers.get('cookie')||'').split(/;\s*/).find(c=>c.startsWith('cad2d_session='));
 if(!raw)return null;
 const [id,exp,sig]=decodeURIComponent(raw.slice(14)).split('.');
 if(!id||!exp||!sig||Number(exp)<now())return null;
 const expected=b64url(await hmac(env.SESSION_SECRET,id+'.'+exp));
 return safeEqual(sig,expected)?id:null;
}
const cookie=(env,value,maxAge)=>`cad2d_session=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}${env.COOKIE_DOMAIN?'; Domain='+env.COOKIE_DOMAIN:''}`;

/* ---------- Protecciones ---------- */
const SEC_HEADERS={'x-content-type-options':'nosniff','referrer-policy':'same-origin','x-frame-options':'DENY',
 'strict-transport-security':'max-age=31536000; includeSubDomains','cache-control':'no-store','cross-origin-opener-policy':'same-origin',
 'permissions-policy':'camera=(), microphone=(), geolocation=(), payment=()'};
const PAGE_CSP="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self' https://blackline-cad.org https://www.blackline-cad.org; frame-ancestors 'none'; base-uri 'none'";
function secure(res){
 const r=new Response(res.body,res);
 for(const [k,v] of Object.entries(SEC_HEADERS))if(!r.headers.has(k))r.headers.set(k,v);
 if((r.headers.get('content-type')||'').startsWith('text/html'))r.headers.set('content-security-policy',PAGE_CSP);
 return r;
}
const html=(body,status=200)=>new Response(body,{status,headers:{'content-type':'text/html; charset=utf-8'}});
const escHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Solo la app y la propia API pueden hacer POST (anti-CSRF); el webhook de Stripe va firmado.
// El sitio abre con y sin «www»: los dos son la misma app.
const appOrigins=env=>env.APP_ORIGIN?[env.APP_ORIGIN,env.APP_ORIGIN.replace('://','://www.')]:[];
const returnOrigin=(env,req)=>{const o=req.headers.get('origin');return appOrigins(env).includes(o)?o:env.APP_ORIGIN};
function originAllowed(env,req){
 const o=req.headers.get('origin');if(!o)return false;
 return [...appOrigins(env),env.API_ORIGIN].filter(Boolean).includes(o);
}
function tooLarge(req,max){const n=Number(req.headers.get('content-length')||0);return n>max}
const clientIp=req=>req.headers.get('cf-connecting-ip')||'0.0.0.0';
// Límite por IP con la API de Rate Limiting de Cloudflare (binding opcional AUTH_LIMITER / API_LIMITER en wrangler.toml).
async function limited(binding,key){try{if(!binding)return false;const {success}=await binding.limit({key});return !success}catch(e){return false}}

/* ---------- CORS (solo el origen de la app, con credenciales) ---------- */
function cors(env,req,res){
 const origin=req.headers.get('origin');
 if(origin&&appOrigins(env).includes(origin)){
  res.headers.set('access-control-allow-origin',origin);res.headers.set('access-control-allow-credentials','true');
  res.headers.set('access-control-allow-headers','content-type');res.headers.set('access-control-allow-methods','GET,POST,OPTIONS');res.headers.set('vary','origin');
 }
 return res;
}

/* ---------- Compresión de proyectos (gzip + base64) ---------- */
async function zip(text){const s=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));const u8=new Uint8Array(await new Response(s).arrayBuffer());let bin='';for(let i=0;i<u8.length;i+=0x8000)bin+=String.fromCharCode(...u8.subarray(i,i+0x8000));return btoa(bin)}
async function unzip(b64){const bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);return await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text()}

/* ---------- Stripe ---------- */
async function stripe(env,path,params){
 const body=new URLSearchParams();
 const add=(prefix,value)=>{if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))add(prefix?`${prefix}[${k}]`:k,v);else if(value!==undefined&&value!==null)body.append(prefix,String(value))};
 add('',params);
 const r=await fetch('https://api.stripe.com/v1/'+path,{method:'POST',headers:{authorization:'Bearer '+env.STRIPE_SECRET_KEY,'content-type':'application/x-www-form-urlencoded'},body});
 const j=await r.json();if(!r.ok)throw Error(j.error?.message||'Stripe '+r.status);return j;
}
// Guarda el estado de una suscripción de Stripe. Los avisos pueden llegar desordenados: la persona se busca por
// cliente de Stripe y, si todavía no está vinculado, por metadata.user_id (lo pone /api/checkout).
// Se consulta el estado real a Stripe para que un aviso viejo no pise uno nuevo; si esa consulta falla, se usa el del aviso.
async function stripeSync(env,subId,fallback,deleted){
 let o=null,code=0;
 try{
  const r=await fetch('https://api.stripe.com/v1/subscriptions/'+encodeURIComponent(subId),{headers:{authorization:'Bearer '+env.STRIPE_SECRET_KEY}});
  code=r.status;if(r.ok)o=await r.json();else console.error('stripeSync: Stripe respondió',r.status);
 }catch(e){console.error('stripeSync:',e&&e.message)}
 if(!o&&!fallback&&(code===401||code===403))return; // clave sin permiso de lectura: alcanzan los avisos customer.subscription.*
 if(!o&&!fallback)throw Error('no se pudo leer la suscripción '+subId); // 500 → Stripe reintenta
 o=o||fallback;
 const metaId=o.metadata?.user_id||'',customer=typeof o.customer==='string'?o.customer:o.customer?.id||'';
 let user=customer?await env.DB.prepare('SELECT id FROM users WHERE stripe_customer_id=?').bind(customer).first():null;
 if(!user&&metaId){
  user=await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(metaId).first();
  if(user&&customer)await env.DB.prepare('UPDATE users SET stripe_customer_id=? WHERE id=? AND stripe_customer_id IS NULL').bind(customer,user.id).run();
 }
 if(!user){console.error('stripeSync: suscripción sin cuenta asociada',subId);return}
 const price=o.items?.data?.[0]?.price?.id,plan=PLAN_BY_PRICE(env)[price]||(o.metadata?.plan==='studio'?'studio':'pro');
 await env.DB.prepare(`INSERT INTO subscriptions(id,user_id,plan,status,current_period_end,updated_at) VALUES(?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET plan=excluded.plan,status=excluded.status,current_period_end=excluded.current_period_end,updated_at=excluded.updated_at`)
  .bind(o.id,user.id,plan,deleted?'canceled':o.status,o.current_period_end||o.items?.data?.[0]?.current_period_end||0,now()).run();
 // El regalo no puede frenar el registro del cobro: si falla, queda en /api/suite-license.
 if(!deleted&&o.status==='active'&&yearlyStripe(env,o))await suiteMail(env,o.id,user.id).catch(e=>console.error('suite:',e&&e.message));
}
async function verifyStripe(env,req,raw){
 const header=req.headers.get('stripe-signature')||'';
 const parts=Object.fromEntries(header.split(',').map(x=>x.split('=')));
 const t=Number(parts.t);if(!t||Math.abs(now()-t)>300)return false; // tolerancia 5 min contra repeticiones
 const sig=hex(await hmac(env.STRIPE_WEBHOOK_SECRET,t+'.'+raw));
 return header.split(',').filter(x=>x.startsWith('v1=')).some(x=>safeEqual(x.slice(3),sig));
}
/* ---------- Mercado Pago (pesos argentinos) ---------- */
const MP_PLANS={pro:['pro',1,'MP_PRICE_PRO_MONTHLY'],'pro-yearly':['pro',12,'MP_PRICE_PRO_YEARLY'],studio:['studio',1,'MP_PRICE_STUDIO_MONTHLY'],'studio-yearly':['studio',12,'MP_PRICE_STUDIO_YEARLY']};
const mpPrice=(env,key)=>{const n=Number(String(env[MP_PLANS[key]?.[2]]||'').replace(',','.'));return Number.isFinite(n)&&n>0?n:0};
const mpReady=env=>!!env.MP_ACCESS_TOKEN&&Object.keys(MP_PLANS).some(k=>mpPrice(env,k));
const discountPct=env=>{const n=Number(env.STUDENT_DISCOUNT||50);return n>0&&n<100?n:50};
async function mp(env,path,method='GET',body){
 const r=await fetch('https://api.mercadopago.com'+path,{method,headers:{authorization:'Bearer '+env.MP_ACCESS_TOKEN,'content-type':'application/json',...(method==='POST'?{'x-idempotency-key':crypto.randomUUID()}:{})},body:body?JSON.stringify(body):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok){const err=Error([j.message,j.error,(j.cause||[]).map(c=>c.description||c.code).join('; ')].filter(Boolean).join(' · ')||'Mercado Pago '+r.status);err.status=r.status;throw err}return j;
}
// Firma de Mercado Pago: x-signature "ts=…,v1=…" sobre "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
async function verifyMp(env,req,dataId){
 if(!env.MP_WEBHOOK_SECRET)return false;
 const parts=Object.fromEntries(String(req.headers.get('x-signature')||'').split(',').map(x=>x.trim().split('=')));
 const ts=parts.ts,v1=parts.v1;if(!ts||!v1)return false;
 const t=Number(ts)>1e11?Math.floor(Number(ts)/1000):Number(ts);if(!t||Math.abs(now()-t)>600)return false;
 const id=/^[a-z0-9]+$/i.test(dataId)?String(dataId).toLowerCase():String(dataId);
 let manifest='';if(id)manifest+='id:'+id+';';const rid=req.headers.get('x-request-id');if(rid)manifest+='request-id:'+rid+';';manifest+='ts:'+ts+';';
 return safeEqual(hex(await hmac(env.MP_WEBHOOK_SECRET,manifest)),v1);
}
// Guarda el estado de una suscripción de Mercado Pago (id con prefijo mp_ en la tabla subscriptions).
async function mpSync(env,pre){
 const [userId,key]=String(pre.external_reference||'').split('|');const def=MP_PLANS[key];
 if(!userId||!def)return;
 const user=await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(userId).first();if(!user)return;
 const id='mp_'+pre.id,row=await env.DB.prepare('SELECT current_period_end FROM subscriptions WHERE id=?').bind(id).first();
 const next=Math.floor(Date.parse(pre.next_payment_date||'')/1000)||0;
 let status,end;
 if(pre.status==='authorized'){status='active';end=Math.max(next,row?.current_period_end||0,now()+86400)}
 else if(pre.status==='cancelled'||pre.status==='paused'){end=row?.current_period_end||0;status=end>now()?'active':'canceled'} // lo pagado se respeta hasta el fin del período
 else{status='incomplete';end=row?.current_period_end||0}
 await env.DB.prepare(`INSERT INTO subscriptions(id,user_id,plan,status,current_period_end,updated_at) VALUES(?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET plan=excluded.plan,status=excluded.status,current_period_end=excluded.current_period_end,updated_at=excluded.updated_at`)
  .bind(id,userId,def[0],status,end,now()).run();
}

/* ---------- Estudiantes: correo universitario verificado con un código ---------- */
let studentsReady=false;
async function ensureStudents(env){
 if(studentsReady)return;
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS students (user_id TEXT PRIMARY KEY, email TEXT NOT NULL, code_hash TEXT, code_expires INTEGER, tries INTEGER NOT NULL DEFAULT 0, verified_until INTEGER NOT NULL DEFAULT 0)').run();
 studentsReady=true;
}
const STUDENT_BASE=['uba.ar','usp.br','unicamp.br','ufrj.br','ufmg.br','unesp.br','ufrgs.br','ufsc.br','unb.br','ucm.es','upm.es','upc.edu','ub.edu','us.es','ugr.es','uv.es','unam.mx','uchile.cl','udelar.edu.uy'];
function universityEmail(env,mail){
 const dom=String(mail).split('@')[1]||'';if(!dom)return false;
 if(/(^|\.)(edu|ac)(\.[a-z]{2})?$/.test(dom))return true;            // .edu, .edu.ar, .ac.uk…
 if(/^(alumnos?|estudiantes?|alu|students?|alunos?|est|mail\.edu)\./.test(dom))return true;
 const extra=String(env.STUDENT_DOMAINS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 return [...STUDENT_BASE,...extra].some(d=>dom===d||dom.endsWith('.'+d));
}
async function studentUntil(env,userId){try{await ensureStudents(env);return (await env.DB.prepare('SELECT verified_until FROM students WHERE user_id=?').bind(userId).first())?.verified_until||0}catch(e){return 0}}

/* ---------- Nube: versiones por plan y comentarios en enlaces compartidos ---------- */
const PAID=new Set(['pro','studio','trial']);
const versionsFor=plan=>PAID.has(plan)?30:10;
let commentsReady=false;
async function ensureComments(env){
 if(commentsReady)return;
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS share_comments (id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, author TEXT NOT NULL, text TEXT NOT NULL, x REAL, y REAL, created_at INTEGER NOT NULL)').run();
 await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_comments_project ON share_comments(project_id, id)').run();
 commentsReady=true;
}
const commentRows=async(env,pid)=>((await env.DB.prepare('SELECT id,author,text,x,y,created_at FROM share_comments WHERE project_id=? ORDER BY id LIMIT 300').bind(pid).all()).results||[]).map(r=>({id:r.id,author:r.author,text:r.text,x:r.x,y:r.y,createdAt:r.created_at}));

const PLAN_BY_PRICE=env=>({[env.PRICE_PRO_MONTHLY]:'pro',[env.PRICE_PRO_YEARLY]:'pro',[env.PRICE_STUDIO_MONTHLY]:'studio',[env.PRICE_STUDIO_YEARLY]:'studio'});

/* ---------- Equipo del plan Estudio: el titular + hasta 4 correos invitados, que pasan a Pro ---------- */
const TEAM_MAX=4;
let teamReady=false;
async function ensureTeam(env){
 if(teamReady)return;
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS team_members (owner_id TEXT NOT NULL, email TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(owner_id,email))').run();
 await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_team_email ON team_members(email)').run();
 teamReady=true;
}
const ACTIVE_SUB="status IN ('active','trialing','past_due') AND current_period_end>?";

/* ---------- Estado del usuario ---------- */
/* ---------- Blackline OS Pro: pago único, sin cuenta ----------
 * POST /api/os-checkout {lang}            → {url} de Stripe Checkout (un solo pago; el precio es OS_PRO_CENTS, en céntimos de euro con impuestos incluidos)
 * GET  /api/os-license?session=cs_…       → {license,email} si Stripe confirma ese pago; 202 si todavía se está acreditando
 * GET  /api/os-key                        → clave pública que el sistema lleva incluida
 * La licencia es BLOS1.<datos>.<firma Ed25519>, sin vencimiento, y se comprueba sin conexión. El Worker crea su propio par de claves
 * la primera vez y guarda la privada en D1: no pasa por el repositorio ni por ninguna persona. */
const OS_FOREVER=4102444800; // 1/1/2100
let osKeyCache=null;
async function osKey(env){
 if(osKeyCache)return osKeyCache;
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS os_keys (id INTEGER PRIMARY KEY CHECK(id=1), pkcs8 TEXT NOT NULL, public_key TEXT NOT NULL, created_at INTEGER NOT NULL)').run();
 const read=()=>env.DB.prepare('SELECT pkcs8,public_key FROM os_keys WHERE id=1').first();
 let row=await read();
 if(!row){
  const k=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
  await env.DB.prepare('INSERT OR IGNORE INTO os_keys(id,pkcs8,public_key,created_at) VALUES(1,?,?,?)')
   .bind(b64url(await crypto.subtle.exportKey('pkcs8',k.privateKey)),b64url(await crypto.subtle.exportKey('raw',k.publicKey)),now()).run();
  row=await read(); // si dos pedidos llegaron juntos, vale la primera
 }
 return osKeyCache=row;
}
async function osLicense(pkcs8,email){
 const raw=Uint8Array.from(atob(pkcs8.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('pkcs8',raw,{name:'Ed25519'},false,['sign']);
 const body='BLOS1.'+b64url(enc.encode(JSON.stringify({plan:'pro',email,exp:OS_FOREVER})));
 return body+'.'+b64url(await crypto.subtle.sign({name:'Ed25519'},key,enc.encode(body)));
}
/* Suite: el plan anual del CAD (Pro o Estudio) incluye la licencia de Blackline OS Pro, sin vencimiento.
 * GET /api/suite-license (con sesión) → {license,email}; 202 mientras sigue la prueba gratis, 402 si el plan no es anual.
 * Se consulta el estado real a Stripe o a Mercado Pago: la tabla subscriptions no guarda si el plan es mensual o anual. */
const yearlyStripe=(env,o)=>{const p=o?.items?.data?.[0]?.price;return !!p&&(p.recurring?.interval==='year'||[env.PRICE_PRO_YEARLY,env.PRICE_STUDIO_YEARLY].includes(p.id))};
async function suiteState(env,userId){
 const {results=[]}=await env.DB.prepare("SELECT id,status FROM subscriptions WHERE user_id=? AND status IN ('active','trialing') AND current_period_end>?").bind(userId,now()).all();
 let trial=false;
 for(const s of results){
  if(s.id.startsWith('mp_')){
   const pre=await mp(env,'/preapproval/'+encodeURIComponent(s.id.slice(3)));if(!/-yearly$/.test(String(pre.external_reference||'').split('|')[1]||''))continue;
   if(Number(pre.summarized?.charged_quantity)>0)return {paid:s.id};trial=true;
  }else{
   const r=await fetch('https://api.stripe.com/v1/subscriptions/'+encodeURIComponent(s.id),{headers:{authorization:'Bearer '+env.STRIPE_SECRET_KEY}});if(!r.ok)throw Error('Stripe '+r.status);
   const o=await r.json();if(!yearlyStripe(env,o))continue;if(o.status==='active')return {paid:s.id};if(o.status==='trialing')trial=true;
  }
 }
 return {trial};
}
async function suiteMail(env,subId,userId){
 const user=await env.DB.prepare('SELECT email FROM users WHERE id=?').bind(userId).first();if(!user?.email)return;
 const id='suite:'+subId;await ensureOsOrders(env);
 await env.DB.prepare('INSERT OR IGNORE INTO os_orders(session_id,email,paid,created_at) VALUES(?,?,1,?)').bind(id,user.email,now()).run();
 const first=await env.DB.prepare('UPDATE os_orders SET mailed=1 WHERE session_id=? AND mailed=0').bind(id).run();if(!first?.meta?.changes)return;
 const link=env.APP_ORIGIN+'/os/licencia/?suite=1',license=await osLicense((await osKey(env)).pkcs8,user.email);
 const ok=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json'},body:JSON.stringify({from:env.MAIL_FROM,to:user.email,
  subject:'Blackline OS Pro is included in your yearly plan · Está incluido en tu plan anual',
  html:`<p>Your yearly CAD2D3D BIM plan includes a Blackline OS Pro licence. It does not expire and works on all your devices. Activate or download it here: <a href="${link}">${link}</a>. The file licencia.txt is attached.</p><p lang="es">Tu plan anual de CAD2D3D BIM incluye una licencia de Blackline OS Pro. No vence y sirve en todos tus equipos. Activala o bajala desde esa misma página. El archivo licencia.txt va adjunto.</p>`,
  attachments:[{filename:'licencia.txt',content:btoa(license)}]})}).then(r=>r.ok).catch(()=>false);
 if(!ok){console.error('suite: no salió el correo',subId);await env.DB.prepare('UPDATE os_orders SET mailed=0 WHERE session_id=?').bind(id).run()}
}
let osOrdersReady=false;
async function ensureOsOrders(env){
 if(osOrdersReady)return;
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS os_orders (session_id TEXT PRIMARY KEY, email TEXT NOT NULL, paid INTEGER NOT NULL DEFAULT 0, mailed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)').run();
 osOrdersReady=true;
}
const isOsSession=o=>o?.object==='checkout.session'&&o.mode==='payment'&&o.metadata?.product==='blackline-os';
// Registra el pago confirmado y manda la licencia por correo una sola vez.
async function osPaid(env,o){
 const email=String(o.customer_details?.email||'').toLowerCase();
 await ensureOsOrders(env);
 await env.DB.prepare('INSERT INTO os_orders(session_id,email,paid,created_at) VALUES(?,?,1,?) ON CONFLICT(session_id) DO UPDATE SET paid=1').bind(o.id,email,now()).run();
 const license=await osLicense((await osKey(env)).pkcs8,email);
 const first=await env.DB.prepare('UPDATE os_orders SET mailed=1 WHERE session_id=? AND mailed=0').bind(o.id).run();
 if(email&&first?.meta?.changes){
  const es=o.metadata.lang!=='en',link=`${env.APP_ORIGIN}/os/licencia/?session=${encodeURIComponent(o.id)}`;
  const ok=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json'},body:JSON.stringify({from:env.MAIL_FROM,to:email,
   subject:es?'Tu licencia de Blackline OS Pro':'Your Blackline OS Pro licence',
   html:es?`<p>Gracias por tu compra de Blackline OS Pro.</p><p>Tu licencia no vence y sirve en todos tus equipos. Podés activarla o descargarla cuando quieras desde esta página:</p><p><a href="${link}">${link}</a></p><p>El archivo licencia.txt va adjunto. Guardá este correo.</p>`
    :`<p>Thank you for buying Blackline OS Pro.</p><p>Your licence does not expire and works on all your devices. You can activate or download it at any time from this page:</p><p><a href="${link}">${link}</a></p><p>The file licencia.txt is attached. Keep this email.</p>`,
   attachments:[{filename:'licencia.txt',content:btoa(license)}]})}).then(r=>r.ok).catch(()=>false);
  if(!ok){console.error('os: no salió el correo de la licencia',o.id);await env.DB.prepare('UPDATE os_orders SET mailed=0 WHERE session_id=?').bind(o.id).run()}
 }
 return {license,email};
}
async function planFor(env,userId){
 const user=await env.DB.prepare('SELECT id,email,trial_ends_at FROM users WHERE id=?').bind(userId).first();
 if(!user)return null;
 const sub=await env.DB.prepare("SELECT id,plan,status,current_period_end FROM subscriptions WHERE user_id=? AND status IN ('active','trialing','past_due') AND current_period_end>? ORDER BY plan='studio' DESC, current_period_end DESC LIMIT 1").bind(userId,now()-3*86400).first(); // 3 días de gracia
 const trialEndsAt=new Date(user.trial_ends_at*1000).toISOString();
 if(sub)return {plan:sub.plan,email:user.email,trialEndsAt,billing:sub.id.startsWith('mp_')?'mercadopago':'stripe'};
 // Invitado por un titular del plan Estudio con la suscripción vigente → Pro
 await ensureTeam(env);
 const team=await env.DB.prepare(`SELECT u.email AS owner FROM team_members t JOIN users u ON u.id=t.owner_id JOIN subscriptions s ON s.user_id=t.owner_id
  WHERE t.email=? AND s.plan='studio' AND s.${ACTIVE_SUB} LIMIT 1`).bind(user.email,now()-3*86400).first();
 if(team)return {plan:'pro',email:user.email,trialEndsAt,teamOf:team.owner};
 return {plan:user.trial_ends_at>now()?'trial':'free',email:user.email,trialEndsAt};
}

/* ---------- Código de acceso (app de escritorio) ----------
   El correo trae, además del enlace, un código de 8 cifras de un solo uso (15 min, 5 intentos).
   Se guarda solo su hash. Sirve para iniciar sesión dentro de la app de escritorio sin copiar cookies. */
let codesReady=false;
async function ensureCodes(env){
 if(codesReady)return;
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS login_codes (code_hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0)').run();
 await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_login_codes_email ON login_codes(email)').run();
 codesReady=true;
}
function randomCode(){
 const u=new Uint32Array(1),lim=Math.floor(0x100000000/1e8)*1e8;
 do{crypto.getRandomValues(u)}while(u[0]>=lim);
 return String(u[0]%1e8).padStart(8,'0');
}
// Una cuenta por correo; la prueba de TRIAL_DAYS empieza la primera vez y nunca se reinicia.
async function userForEmail(env,email){
 let user=await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
 if(!user){
  const id=crypto.randomUUID(),trial=now()+86400*Number(env.TRIAL_DAYS||90);
  await env.DB.prepare('INSERT INTO users(id,email,created_at,trial_ends_at) VALUES(?,?,?,?)').bind(id,email,now(),trial).run();user={id};
 }
 return user;
}

// Idioma de la persona (encabezado Accept-Language): español si lo pide, si no inglés.
const isEs=req=>/^es\b/i.test(String(req.headers.get('accept-language')||'').trim());
const loginPage=(env,es)=>`<!doctype html><html lang="${es?'es':'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CAD2D · ${es?'Acceso':'Sign in'}</title>
<body style="font-family:system-ui;background:#111821;color:#e5eef7;display:grid;place-items:center;min-height:100vh;margin:0">
<form id="f" style="background:#18222c;padding:24px;border-radius:12px;border:1px solid #3c5262;width:min(360px,90vw)">
<h2 style="margin-top:0">CAD2D</h2><p>${es?'Te enviamos un enlace de acceso a tu correo. Sin contraseñas.':'We will email you a sign-in link. No passwords.'}</p>
<input name="email" type="email" required placeholder="${es?'tu@correo.com':'you@email.com'}" style="width:100%;padding:10px;box-sizing:border-box">
<button style="margin-top:10px;width:100%;padding:10px">${es?'Enviar enlace':'Send link'}</button><p id="m"></p></form>
<form id="c" hidden style="background:#18222c;padding:24px;border-radius:12px;border:1px solid #3c5262;width:min(360px,90vw);margin-top:12px">
<p style="margin-top:0">${es?'¿Estás en la app de escritorio? Escribí acá el código de 8 cifras del correo.':'Using the desktop app? Type the 8-digit code from the email here.'}</p>
<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="9" required placeholder="1234 5678" style="width:100%;padding:10px;box-sizing:border-box;font-size:18px;letter-spacing:3px;text-align:center">
<button style="margin-top:10px;width:100%;padding:10px">${es?'Ingresar':'Sign in'}</button><p id="cm"></p></form>
<script>f.onsubmit=async e=>{e.preventDefault();const r=await fetch('/auth/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.email.value})});m.textContent=r.ok?${es?"'Revisá tu correo: abrí el enlace o usá el código.'":"'Check your inbox: open the link or use the code.'"}:${es?"'No se pudo enviar.'":"'Could not send the email.'"};if(r.ok){c.hidden=false;c.code.focus()}};
c.onsubmit=async e=>{e.preventDefault();const r=await fetch('/auth/code',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.email.value,code:c.code.value})});const j=await r.json().catch(()=>({}));if(r.ok&&j.next){location.replace(j.next)}else{cm.textContent=j.error||${es?"'Código incorrecto o vencido.'":"'Wrong or expired code.'"}}}</script>`;

export default {
 async fetch(req,env){return secure(await handle(req,env))}
};
async function handle(req,env){
  {const url=new URL(req.url),path=url.pathname;
  if(req.method==='OPTIONS')return cors(env,req,new Response(null,{status:204}));
  try{
   if(req.method!=='GET'&&req.method!=='POST')return json({error:'método no permitido'},405);
   if(req.method==='POST'&&path!=='/api/stripe-webhook'&&path!=='/api/mp-webhook'){
    if(!originAllowed(env,req))return cors(env,req,json({error:'origen no permitido'},403));
    if(tooLarge(req,path.startsWith('/api/projects')?8*1024*1024:16*1024))return cors(env,req,json({error:'demasiado grande'},413));
   }
   if((path==='/api/stripe-webhook'||path==='/api/mp-webhook')&&tooLarge(req,512*1024))return json({error:'demasiado grande'},413);
   if(path.startsWith('/api/')&&path!=='/api/stripe-webhook'&&path!=='/api/mp-webhook'&&await limited(env.API_LIMITER,clientIp(req)))return cors(env,req,json({error:'demasiados pedidos'},429));
   if(path==='/auth/login'&&req.method==='GET')return new Response(loginPage(env,isEs(req)),{headers:{'content-type':'text/html; charset=utf-8'}});
   if(path==='/auth/request'&&req.method==='POST'){
    const {email}=await req.json().catch(()=>({}));
    const mail=String(email||'').trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)||mail.length>200)return json({error:'email inválido'},400);
    if(!(req.headers.get('content-type')||'').includes('application/json'))return json({error:'formato inválido'},415);
    if(await limited(env.AUTH_LIMITER,clientIp(req)))return json({error:'demasiados pedidos, probá en unos minutos'},429);
    const recent=await env.DB.prepare('SELECT COUNT(*) AS n FROM login_tokens WHERE email=? AND expires_at>?').bind(mail,now()).first();
    if((recent?.n||0)>=3)return json({ok:true}); // máx. 3 enlaces vigentes por correo (evita spam); misma respuesta
    const token=randomToken();
    await env.DB.prepare('INSERT INTO login_tokens(token_hash,email,expires_at) VALUES(?,?,?)').bind(await sha256(token),mail,now()+900).run();
    const link=`${env.API_ORIGIN}/auth/verify?token=${token}`;
    await ensureCodes(env);
    const code=randomCode(),shown=code.slice(0,4)+' '+code.slice(4);
    await env.DB.prepare('INSERT INTO login_codes(code_hash,email,expires_at) VALUES(?,?,?)').bind(await sha256(mail+'|'+code),mail,now()+900).run();
    const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json'},
     body:JSON.stringify({from:env.MAIL_FROM,to:mail,...(isEs(req)?{subject:'Tu acceso a CAD2D',html:`<p>Ingresá a CAD2D con este enlace (vence en 15 minutos):</p><p><a href="${link}">${link}</a></p><p>¿Usás la app de escritorio? Escribí este código en la ventana de acceso:</p><p style="font-size:22px;letter-spacing:4px"><b>${shown}</b></p>`}:{subject:'Your CAD2D sign-in link',html:`<p>Sign in to CAD2D with this link (it expires in 15 minutes):</p><p><a href="${link}">${link}</a></p><p>Using the desktop app? Type this code in the sign-in window:</p><p style="font-size:22px;letter-spacing:4px"><b>${shown}</b></p>`})})});
    if(!sent.ok){console.error('Resend:',sent.status);return cors(env,req,json({error:isEs(req)?'No pudimos enviar el correo. Probá de nuevo en unos minutos.':'We could not send the email. Please try again in a few minutes.'},502))}
    return json({ok:true}); // misma respuesta exista o no la cuenta
   }
   if(path==='/auth/verify'&&req.method==='GET'){
    // Los antivirus de correo abren los enlaces: el GET no consume el token, solo muestra un paso que se confirma solo.
    const token=(url.searchParams.get('token')||'').slice(0,100),es=isEs(req);
    return html(`<!doctype html><html lang="${es?'es':'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CAD2D</title>
<body style="font-family:system-ui;background:#111821;color:#e5eef7;display:grid;place-items:center;min-height:100vh;margin:0">
<form id="f" method="POST" action="/auth/verify" style="background:#18222c;padding:24px;border-radius:12px;border:1px solid #3c5262;width:min(360px,90vw);text-align:center">
<input type="hidden" name="token" value="${escHtml(token)}"><p>${es?'Ingresando a CAD2D…':'Signing in to CAD2D…'}</p><button style="padding:10px 18px">${es?'Continuar':'Continue'}</button></form>
<script>document.getElementById('f').submit()</script>`);
   }
   if(path==='/auth/verify'&&req.method==='POST'){
    const form=await req.formData().catch(()=>null);
    const token=String(form?.get('token')||'').slice(0,100),h=await sha256(token);
    const row=await env.DB.prepare('SELECT email,expires_at,used FROM login_tokens WHERE token_hash=?').bind(h).first();
    if(!row||row.used||row.expires_at<now())return html('<p style="font-family:system-ui">'+(isEs(req)?'Enlace vencido o usado. Pedí uno nuevo.':'Link expired or already used. Request a new one.')+'</p>',400);
    const upd=await env.DB.prepare('UPDATE login_tokens SET used=1 WHERE token_hash=? AND used=0').bind(h).run();
    if(upd?.meta&&upd.meta.changes===0)return html('<p>'+(isEs(req)?'Enlace ya usado.':'Link already used.')+'</p>',400);
    const user=await userForEmail(env,row.email);
    return new Response(null,{status:302,headers:{location:env.APP_ORIGIN+(env.APP_PATH||'/'),'set-cookie':cookie(env,await makeSession(env,user.id),60*60*24*30)}});
   }
   if(path==='/auth/code'&&req.method==='POST'){
    const es=isEs(req);
    if(!(req.headers.get('content-type')||'').includes('application/json'))return json({error:'formato inválido'},415);
    if(await limited(env.AUTH_LIMITER,clientIp(req)))return json({error:es?'Demasiados intentos, probá en unos minutos.':'Too many attempts, try again in a few minutes.'},429);
    const {email,code}=await req.json().catch(()=>({}));
    const mail=String(email||'').trim().toLowerCase(),digits=String(code||'').replace(/\D/g,'');
    const bad=()=>json({error:es?'Código incorrecto o vencido. Pedí uno nuevo si hace falta.':'Wrong or expired code. Request a new one if needed.'},400);
    if(!mail||mail.length>200||digits.length!==8)return bad();
    await ensureCodes(env);
    const h=await sha256(mail+'|'+digits);
    const row=await env.DB.prepare('SELECT email,expires_at,attempts,used FROM login_codes WHERE code_hash=?').bind(h).first();
    if(!row||row.used||row.expires_at<now()||row.attempts>=5){
     // Cada error cuenta contra todos los códigos vigentes de ese correo: 5 errores y quedan anulados.
     await env.DB.prepare('UPDATE login_codes SET attempts=attempts+1 WHERE email=? AND used=0 AND expires_at>?').bind(mail,now()).run();
     return bad();
    }
    const upd=await env.DB.prepare('UPDATE login_codes SET used=1 WHERE code_hash=? AND used=0').bind(h).run();
    if(upd?.meta&&upd.meta.changes===0)return bad();
    await env.DB.prepare('UPDATE login_codes SET used=1 WHERE email=? AND used=0').bind(mail).run(); // un acceso anula los demás códigos
    const user=await userForEmail(env,row.email);
    return json({ok:true,next:env.APP_ORIGIN+(env.APP_PATH||'/')},200,{'set-cookie':cookie(env,await makeSession(env,user.id),60*60*24*30)});
   }
   if(path==='/auth/logout'&&req.method==='POST')return cors(env,req,json({ok:true},200,{'set-cookie':cookie(env,'',0)}));
   if(path==='/api/stripe-webhook'&&req.method==='POST'){
    const raw=await req.text();if(!await verifyStripe(env,req,raw))return new Response('firma inválida',{status:400});
    let event;try{event=JSON.parse(raw)}catch(e){return json({error:'json inválido'},400)}const o=event?.data?.object||{};
    const seen=await env.DB.prepare('SELECT id FROM stripe_events WHERE id=?').bind(event.id).first();if(seen)return json({ok:true});
    if(event.type==='checkout.session.completed'&&o.client_reference_id){
     if(o.customer)await env.DB.prepare('UPDATE users SET stripe_customer_id=? WHERE id=?').bind(o.customer,o.client_reference_id).run();
     const subId=typeof o.subscription==='string'?o.subscription:o.subscription?.id;
     if(subId)await stripeSync(env,subId);
    }
    if(/^checkout\.session\.(completed|async_payment_succeeded)$/.test(event.type||'')&&isOsSession(o)&&o.payment_status==='paid')await osPaid(env,o);
    if(event.type?.startsWith('customer.subscription.'))await stripeSync(env,o.id,o,event.type==='customer.subscription.deleted');
    // Se marca como procesado recién al final: si algo falla antes, Stripe reintenta y no se pierde el aviso.
    await env.DB.prepare('INSERT OR IGNORE INTO stripe_events(id,type,created_at) VALUES(?,?,?)').bind(event.id,event.type,now()).run();
    return json({ok:true});
   }
   if(path==='/api/mp-webhook'&&req.method==='POST'){
    const raw=await req.text();let body={};try{body=JSON.parse(raw||'{}')}catch(e){}
    const dataId=url.searchParams.get('data.id')||String(body?.data?.id||'');
    if(!dataId||!await verifyMp(env,req,dataId))return new Response('firma inválida',{status:400});
    const type=url.searchParams.get('type')||body.type||body.topic||'';
    // Nunca se confía en el cuerpo del aviso: se consulta el estado real a Mercado Pago.
    if(type==='subscription_preapproval'||type==='preapproval')await mpSync(env,await mp(env,'/preapproval/'+encodeURIComponent(dataId)));
    else if(type==='subscription_authorized_payment'){const pay=await mp(env,'/authorized_payments/'+encodeURIComponent(dataId));if(pay.preapproval_id)await mpSync(env,await mp(env,'/preapproval/'+encodeURIComponent(pay.preapproval_id)))}
    return json({ok:true});
   }
   // Comentarios de un enlace compartido (sin sesión; solo si el dueño tiene Pro, Estudio o la prueba vigente)
   {const cm=path.match(/^\/api\/share\/([A-Za-z0-9_-]{4,40})\/comments$/);
    if(cm){
     const row=await env.DB.prepare('SELECT id,user_id FROM projects WHERE share_id=?').bind(cm[1]).first();
     if(!row)return cors(env,req,json({error:'enlace no válido o desactivado'},404));
     const owner=(await planFor(env,row.user_id))?.plan||'free';
     if(!PAID.has(owner))return cors(env,req,json({error:isEs(req)?'Los comentarios son parte de los planes Pro y Estudio.':'Comments are part of the Pro and Studio plans.',disabled:true},402));
     await ensureComments(env);
     if(req.method==='GET')return cors(env,req,json({comments:await commentRows(env,row.id)}));
     const b=await req.json().catch(()=>({}));
     const text=String(b.text||'').replace(/[\u0000-\u0008\u000b-\u001f]/g,'').trim().slice(0,1000);
     const author=String(b.name||'').replace(/[\u0000-\u001f]/g,'').trim().slice(0,60)||(isEs(req)?'Invitado':'Guest');
     if(!text)return cors(env,req,json({error:isEs(req)?'Escribí un comentario.':'Write a comment.'},400));
     const x=Number.isFinite(Number(b.x))&&Math.abs(b.x)<1e12?Number(b.x):null,y=Number.isFinite(Number(b.y))&&Math.abs(b.y)<1e12?Number(b.y):null;
     const n=(await env.DB.prepare('SELECT COUNT(*) AS n FROM share_comments WHERE project_id=?').bind(row.id).first())?.n||0;
     if(n>=300)return cors(env,req,json({error:isEs(req)?'Este plano llegó al máximo de 300 comentarios.':'This drawing reached the 300-comment limit.'},400));
     await env.DB.prepare('INSERT INTO share_comments(project_id,author,text,x,y,created_at) VALUES(?,?,?,?,?,?)').bind(row.id,author,text,x,y,now()).run();
     return cors(env,req,json({ok:true,comments:await commentRows(env,row.id)}));
    }
   }
   // Proyecto compartido (solo lectura, sin sesión): GET /api/share/<id>
   if(path.startsWith('/api/share/')&&req.method==='GET'){
    const sid=path.slice(11).replace(/[^A-Za-z0-9_-]/g,'').slice(0,40);
    const row=sid&&await env.DB.prepare('SELECT name,data,updated_at FROM projects WHERE share_id=?').bind(sid).first();
    if(!row)return cors(env,req,json({error:'enlace no válido o desactivado'},404));
    return cors(env,req,json({name:row.name,data:await unzip(row.data),updatedAt:row.updated_at,readOnly:true}));
   }
   // Blackline OS Pro (sin cuenta)
   if(path==='/api/os-key'&&req.method==='GET')return cors(env,req,json({publicKey:(await osKey(env)).public_key}));
   if(path==='/api/os-checkout'&&req.method==='POST'){
    const cents=Number(env.OS_PRO_CENTS??1999);if(!Number.isInteger(cents)||cents<100)return cors(env,req,json({error:'no disponible'},404));
    const {lang}=await req.json().catch(()=>({})),en=lang==='en',back=returnOrigin(env,req)+'/os/';
    const session=await stripe(env,'checkout/sessions',{mode:'payment',locale:'auto',line_items:{0:{quantity:1,price_data:{currency:'eur',unit_amount:cents,tax_behavior:'inclusive',product_data:{name:'Blackline OS Pro',tax_code:'txcd_10202000',
      description:en?'One-time payment, no expiry, on all your devices':'Pago único, sin vencimiento, en todos tus equipos'}}}},metadata:{product:'blackline-os',lang:en?'en':'es'},
     payment_intent_data:{metadata:{product:'blackline-os'}},billing_address_collection:'required',
     success_url:back+'licencia/?session={CHECKOUT_SESSION_ID}'+(en?'&lang=en':''),cancel_url:back+'?pago=cancelado'+(en?'&lang=en':'')+'#pro'});
    return cors(env,req,json({url:session.url}));
   }
   if(path==='/api/os-license'&&req.method==='GET'){
    const id=url.searchParams.get('session')||'';
    if(!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(id))return cors(env,req,json({error:'compra no válida'},400));
    const r=await fetch('https://api.stripe.com/v1/checkout/sessions/'+id+'?expand[]=payment_intent.latest_charge',{headers:{authorization:'Bearer '+env.STRIPE_SECRET_KEY}}),o=await r.json().catch(()=>({}));
    if(r.ok){
     if(!isOsSession(o))return cors(env,req,json({error:'compra no encontrada'},404));
     if(o.payment_status!=='paid')return cors(env,req,json({pending:o.status==='complete',error:'el pago todavía no figura acreditado'},202));
     if(o.payment_intent?.latest_charge?.refunded)return cors(env,req,json({error:'esta compra fue reembolsada'},410));
     return cors(env,req,json(await osPaid(env,o)));
    }
    if(r.status===404)return cors(env,req,json({error:'compra no encontrada'},404));
    // Sin respuesta útil de Stripe: alcanza con el aviso firmado que ya registró ese pago.
    await ensureOsOrders(env);
    const row=await env.DB.prepare('SELECT email FROM os_orders WHERE session_id=? AND paid=1').bind(id).first();
    if(row)return cors(env,req,json({license:await osLicense((await osKey(env)).pkcs8,row.email),email:row.email}));
    console.error('os-license: Stripe respondió',r.status);return cors(env,req,json({error:'no se pudo consultar el pago, probá en un minuto'},502));
   }
   // A partir de aquí, endpoints de la app (requieren sesión)
   const userId=await readSession(env,req);
   if(path==='/api/status'&&req.method==='GET'){
    // Mercado Pago se ofrece en Argentina (país de la conexión según Cloudflare) y solo si está configurado.
    const pct=discountPct(env),ar=(req.cf?.country||'')==='AR'||url.searchParams.get('pais')==='AR';
    const extra={};
    if(ar&&mpReady(env))extra.mercadoPago={currency:'ARS',prices:Object.fromEntries(Object.keys(MP_PLANS).map(k=>[k,mpPrice(env,k)]).filter(x=>x[1]))};
    // El descuento solo se ofrece donde de verdad se aplica (pesos, o euros si hay cupón en Stripe).
    extra.studentEuro=!!env.STRIPE_STUDENT_COUPON;extra.studentDiscount=extra.mercadoPago||extra.studentEuro?pct:0;
    if(!userId)return cors(env,req,json({plan:'free',email:null,trialEndsAt:null,anonymous:true,...extra}));
    const st=await studentUntil(env,userId);if(st>now())extra.studentUntil=new Date(st*1000).toISOString();
    return cors(env,req,json({...(await planFor(env,userId)||{plan:'free'}),...extra}));
   }
   if(!userId)return cors(env,req,json({error:'iniciá sesión'},401));
   if(path==='/api/suite-license'&&req.method==='GET'){
    const s=await suiteState(env,userId);
    if(!s.paid)return cors(env,req,s.trial?json({pending:true,error:'la licencia se entrega con el primer pago'},202):json({error:'el plan anual la incluye'},402));
    const {email}=await env.DB.prepare('SELECT email FROM users WHERE id=?').bind(userId).first();
    return cors(env,req,json({license:await osLicense((await osKey(env)).pkcs8,email),email}));
   }
   // Nunca dos suscripciones a la vez (por ejemplo, Stripe y Mercado Pago): evita el doble cobro.
   if((path==='/api/checkout'||path==='/api/mp-checkout')&&req.method==='POST'){
    const live=await env.DB.prepare(`SELECT id FROM subscriptions WHERE user_id=? AND ${ACTIVE_SUB} LIMIT 1`).bind(userId,now()).first();
    if(live)return cors(env,req,json({error:isEs(req)?'Ya tenés una suscripción activa. Para cambiar de plan, cancelala primero o usá «Administrar suscripción».':'You already have an active subscription. To change plans, cancel it first or use “Manage subscription”.',active:true},409));
   }
   if(path==='/api/checkout'&&req.method==='POST'){
    const {plan='pro'}=await req.json().catch(()=>({}));
    const price={pro:env.PRICE_PRO_MONTHLY,'pro-yearly':env.PRICE_PRO_YEARLY,studio:env.PRICE_STUDIO_MONTHLY,'studio-yearly':env.PRICE_STUDIO_YEARLY}[plan];
    if(!price)return cors(env,req,json({error:'plan inválido'},400));
    const user=await env.DB.prepare('SELECT email,stripe_customer_id,trial_ends_at FROM users WHERE id=?').bind(userId).first();
    // Compra durante la prueba: Stripe empieza a cobrar recién al terminar los días gratis (mínimo 48 h, regla de Stripe).
    const trialEnd=Math.min(Number(user.trial_ends_at)||0,now()+720*86400),keepTrial=trialEnd>now()+2*86400+300;
    // Métodos de pago dinámicos: tarjeta, PayPal, SEPA, Apple/Google Pay… se activan desde el Dashboard
    // (Configuración → Métodos de pago) sin tocar este código (a propósito no se fija una lista de métodos).
    const tax=env.STRIPE_TAX==='1';
    // Estudiante verificado: cupón del 50 % (STRIPE_STUDENT_COUPON); Stripe no admite cupón y códigos promocionales a la vez.
    const studentCoupon=env.STRIPE_STUDENT_COUPON&&await studentUntil(env,userId)>now()?env.STRIPE_STUDENT_COUPON:'';
    const create=customer=>stripe(env,'checkout/sessions',{mode:'subscription',client_reference_id:userId,locale:'auto',
     ...(customer?{customer,customer_update:{address:'auto',name:'auto'}}:{customer_email:user.email}),
     line_items:{0:{price,quantity:1}},...(studentCoupon?{discounts:{0:{coupon:studentCoupon}}}:{allow_promotion_codes:'true'}),billing_address_collection:'required',
     ...(tax?{automatic_tax:{enabled:'true'},tax_id_collection:{enabled:'true'}}:{}),
     subscription_data:{metadata:{user_id:userId,plan:plan.startsWith('studio')?'studio':'pro'},...(keepTrial?{trial_end:trialEnd}:{})},
     success_url:returnOrigin(env,req)+(env.APP_PATH||'/')+'?pago=ok',cancel_url:returnOrigin(env,req)+(env.APP_PATH||'/')+'?pago=cancelado'});
    let session;
    try{session=await create(user.stripe_customer_id)}
    catch(err){
     if(!user.stripe_customer_id)throw err;
     console.error('checkout: el cliente guardado de Stripe no sirve, se crea uno nuevo:',err&&err.message);
     session=await create(null);
    }
    return cors(env,req,json({url:session.url}));
   }
   // ---------- Mercado Pago: suscripción automática en pesos ----------
   if(path==='/api/mp-checkout'&&req.method==='POST'){
    if(!mpReady(env))return cors(env,req,json({error:'Mercado Pago no está activado'},400));
    const {plan='pro',payerEmail}=await req.json().catch(()=>({}));const def=MP_PLANS[plan];let amount=def&&mpPrice(env,plan);
    if(!amount)return cors(env,req,json({error:'plan inválido'},400));
    const user=await env.DB.prepare('SELECT email,trial_ends_at FROM users WHERE id=?').bind(userId).first();
    const student=await studentUntil(env,userId)>now();
    if(student)amount=Math.round(amount*(100-discountPct(env)))/100;
    // Si todavía tiene días de prueba, el primer débito se hace al terminar la prueba.
    // Mercado Pago no acepta un primer débito muy lejano: la prueba se respeta hasta un máximo de 1 año.
    const trialEnd=Math.min(Number(user.trial_ends_at)||0,now()+360*86400),start=trialEnd>now()+86400?new Date(trialEnd*1000).toISOString():undefined;
    const label=(def[0]==='studio'?'CAD2D3D Estudio':'CAD2D3D Pro')+(def[1]===12?' · anual':' · mensual')+(student?' · estudiante':'');
    // Mercado Pago rechaza el pago si este correo no es el de la cuenta que paga: la persona puede indicar otro.
    const payer=String(payerEmail||user.email).trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payer)||payer.length>200)return cors(env,req,json({error:'email inválido'},400));
    let pre;
    try{
     pre=await mp(env,'/preapproval','POST',{reason:label,external_reference:userId+'|'+plan,payer_email:payer,status:'pending',
      back_url:returnOrigin(env,req)+(env.APP_PATH||'/')+'?pago=ok',
      auto_recurring:{frequency:def[1],frequency_type:'months',transaction_amount:amount,currency_id:'ARS',...(start?{start_date:start}:{})}});
    }catch(err){
     // El motivo de Mercado Pago (sin datos secretos) se muestra a la persona en lugar de un "error interno".
     console.error('mp-checkout:',err&&err.message);
     return cors(env,req,json({error:'Mercado Pago: '+String(err&&err.message||'no disponible').slice(0,200)},502));
    }
    await mpSync(env,pre);
    return cors(env,req,json({url:pre.init_point}));
   }
   if(path==='/api/mp-cancel'&&req.method==='POST'){
    const {results}=await env.DB.prepare("SELECT id FROM subscriptions WHERE user_id=? AND id LIKE 'mp_%' AND status IN ('active','incomplete')").bind(userId).all();
    if(!results?.length)return cors(env,req,json({error:'sin suscripción de Mercado Pago'},400));
    // Una suscripción vieja que Mercado Pago ya no deja tocar no debe impedir que se cancele la vigente.
    let failed=0;
    for(const r of results){
     const ref='/preapproval/'+encodeURIComponent(r.id.slice(3));
     try{
      let pre=await mp(env,ref);
      if(pre.status!=='cancelled'&&pre.status!=='finished')pre=await mp(env,ref,'PUT',{status:'cancelled'});
      await mpSync(env,pre);
     }catch(err){if(err?.status!==404){failed++;console.error('mp-cancel:',r.id,err&&err.message)}}
    }
    if(failed)return cors(env,req,json({error:isEs(req)?'Mercado Pago no confirmó la cancelación. Probá de nuevo en unos minutos o cancelala desde Mercado Pago → Suscripciones.':'Mercado Pago did not confirm the cancellation. Try again in a few minutes or cancel it in Mercado Pago → Subscriptions.'},502));
    return cors(env,req,json({ok:true}));
   }
   // ---------- Estudiantes ----------
   if(path==='/api/student/request'&&req.method==='POST'){
    await ensureStudents(env);
    const {email}=await req.json().catch(()=>({}));const mail=String(email||'').trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)||mail.length>200)return cors(env,req,json({error:'email inválido'},400));
    if(!universityEmail(env,mail))return cors(env,req,json({error:isEs(req)?'Ese correo no parece de una universidad. Usá el de tu facultad.':'That does not look like a university email. Use your school address.'},400));
    if(await limited(env.AUTH_LIMITER,clientIp(req)))return cors(env,req,json({error:'demasiados pedidos, probá en unos minutos'},429));
    const taken=await env.DB.prepare('SELECT user_id FROM students WHERE email=? AND verified_until>? AND user_id<>?').bind(mail,now(),userId).first();
    if(taken)return cors(env,req,json({error:isEs(req)?'Ese correo ya se usó en otra cuenta.':'That email is already used by another account.'},400));
    const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
    await env.DB.prepare(`INSERT INTO students(user_id,email,code_hash,code_expires,tries) VALUES(?,?,?,?,0)
     ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,code_hash=excluded.code_hash,code_expires=excluded.code_expires,tries=0`).bind(userId,mail,await sha256(userId+':'+code),now()+900).run();
    const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:'Bearer '+env.RESEND_API_KEY,'content-type':'application/json'},
     body:JSON.stringify({from:env.MAIL_FROM,to:mail,...(isEs(req)?{subject:'Tu código de estudiante CAD2D3D',html:`<p>Tu código para el descuento de estudiante es <b style="font-size:20px">${code}</b> (vence en 15 minutos).</p>`}:{subject:'Your CAD2D3D student code',html:`<p>Your student discount code is <b style="font-size:20px">${code}</b> (it expires in 15 minutes).</p>`})})});
    if(!sent.ok){console.error('Resend:',sent.status);return cors(env,req,json({error:isEs(req)?'No pudimos enviar el correo. Probá de nuevo en unos minutos.':'We could not send the email. Please try again in a few minutes.'},502))}
    return cors(env,req,json({ok:true}));
   }
   if(path==='/api/student/verify'&&req.method==='POST'){
    await ensureStudents(env);
    const {code}=await req.json().catch(()=>({}));const c=String(code||'').replace(/\D/g,'').slice(0,6);
    const row=await env.DB.prepare('SELECT code_hash,code_expires,tries FROM students WHERE user_id=?').bind(userId).first();
    if(!row||!row.code_hash||row.code_expires<now()||row.tries>=5)return cors(env,req,json({error:isEs(req)?'Código vencido. Pedí uno nuevo.':'Code expired. Request a new one.'},400));
    if(!safeEqual(await sha256(userId+':'+c),row.code_hash)){await env.DB.prepare('UPDATE students SET tries=tries+1 WHERE user_id=?').bind(userId).run();return cors(env,req,json({error:isEs(req)?'Código incorrecto.':'Wrong code.'},400))}
    const until=now()+365*86400;
    await env.DB.prepare('UPDATE students SET verified_until=?,code_hash=NULL WHERE user_id=?').bind(until,userId).run();
    return cors(env,req,json({ok:true,studentUntil:new Date(until*1000).toISOString(),discount:discountPct(env)}));
   }
   // ---------- Equipo (plan Estudio) ----------
   if(path==='/api/team'||path==='/api/team/add'||path==='/api/team/remove'){
    const me=await planFor(env,userId);
    if(me?.plan!=='studio'||me.teamOf)return cors(env,req,json({error:'El equipo es parte del plan Estudio.',upgrade:true},402));
    await ensureTeam(env);
    const list=async()=>((await env.DB.prepare('SELECT email FROM team_members WHERE owner_id=? ORDER BY created_at').bind(userId).all()).results||[]).map(r=>r.email);
    if(path==='/api/team'&&req.method==='GET')return cors(env,req,json({members:await list(),max:TEAM_MAX}));
    if(req.method!=='POST')return cors(env,req,json({error:'método no permitido'},405));
    const b=await req.json().catch(()=>({}));
    const mail=String(b.email||'').trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)||mail.length>200)return cors(env,req,json({error:'email inválido'},400));
    if(path==='/api/team/add'){
     if(mail===me.email)return cors(env,req,json({error:'Vos ya estás incluido como titular.'},400));
     const cur=await list();
     if(!cur.includes(mail)){
      if(cur.length>=TEAM_MAX)return cors(env,req,json({error:'El plan Estudio incluye hasta '+TEAM_MAX+' personas además del titular.'},400));
      await env.DB.prepare('INSERT OR IGNORE INTO team_members(owner_id,email,created_at) VALUES(?,?,?)').bind(userId,mail,now()).run();
     }
    }else await env.DB.prepare('DELETE FROM team_members WHERE owner_id=? AND email=?').bind(userId,mail).run();
    return cors(env,req,json({ok:true,members:await list(),max:TEAM_MAX}));
   }
   // ---------- XREF en la nube: leer (nunca modificar) proyectos propios y del equipo Estudio ----------
   if(path.startsWith('/api/xref/')&&req.method==='GET'){
    const me=await planFor(env,userId);await ensureTeam(env);
    let owner=null;
    if(me?.plan==='studio'&&!me.teamOf)owner=userId;
    else if(me?.teamOf)owner=(await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(me.teamOf).first())?.id||null;
    let ids=[userId];
    if(owner){const {results}=await env.DB.prepare('SELECT u.id FROM team_members t JOIN users u ON u.email=t.email WHERE t.owner_id=?').bind(owner).all();ids=[...new Set([userId,owner,...(results||[]).map(r=>r.id)])]}
    const marks=ids.map(()=>'?').join(',');
    if(path==='/api/xref/projects'){
     const {results}=await env.DB.prepare(`SELECT p.id,p.name,p.size,p.updated_at,p.user_id,u.email FROM projects p JOIN users u ON u.id=p.user_id WHERE p.user_id IN (${marks}) ORDER BY p.updated_at DESC LIMIT 300`).bind(...ids).all();
     return cors(env,req,json({team:!!owner,projects:(results||[]).map(r=>({id:r.id,name:r.name,size:r.size,updatedAt:r.updated_at,owner:r.email,mine:r.user_id===userId}))}));
    }
    if(path==='/api/xref/stamps'){
     const want=String(url.searchParams.get('ids')||'').split(',').map(x=>x.replace(/[^A-Za-z0-9-]/g,'')).filter(Boolean).slice(0,50);
     if(!want.length)return cors(env,req,json({stamps:{}}));
     const {results}=await env.DB.prepare(`SELECT id,updated_at FROM projects WHERE id IN (${want.map(()=>'?').join(',')}) AND user_id IN (${marks})`).bind(...want,...ids).all();
     return cors(env,req,json({stamps:Object.fromEntries((results||[]).map(r=>[r.id,r.updated_at]))}));
    }
    const m=path.match(/^\/api\/xref\/projects\/([A-Za-z0-9-]{8,40})$/);
    if(m){const r=await env.DB.prepare(`SELECT id,name,data,updated_at FROM projects WHERE id=? AND user_id IN (${marks})`).bind(m[1],...ids).first();
     if(!r)return cors(env,req,json({error:'no encontrado o sin acceso'},404));
     return cors(env,req,json({id:r.id,name:r.name,updatedAt:r.updated_at,data:await unzip(r.data)}));}
    return cors(env,req,json({error:'no encontrado'},404));
   }
   // ---------- Proyectos en la nube ----------
   if(path==='/api/projects'&&req.method==='GET'){
    const {results}=await env.DB.prepare('SELECT id,name,size,updated_at,share_id FROM projects WHERE user_id=? ORDER BY updated_at DESC LIMIT 200').bind(userId).all();
    return cors(env,req,json({projects:(results||[]).map(r=>({id:r.id,name:r.name,size:r.size,updatedAt:r.updated_at,shareId:r.share_id||null}))}));
   }
   if(path==='/api/projects'&&req.method==='POST'){
    const body=await req.json().catch(()=>null);
    if(!body||typeof body.data!=='string'||body.data.length<2)return cors(env,req,json({error:'proyecto inválido'},400));
    try{const j=JSON.parse(body.data);if(!Array.isArray(j.entities)||!Array.isArray(j.layers))throw 0}catch(e){return cors(env,req,json({error:'proyecto inválido'},400))}
    const name=String(body.name||'Dibujo').replace(/[\u0000-\u001f]/g,'').trim().slice(0,80)||'Dibujo';
    const packed=await zip(body.data);if(packed.length>1900000)return cors(env,req,json({error:'proyecto demasiado grande para la nube (máx. ~1,9 MB comprimido)'},413));
    const plan=(await planFor(env,userId))?.plan||'free';
    let id=String(body.id||'').replace(/[^A-Za-z0-9-]/g,'').slice(0,40);
    const own=id&&await env.DB.prepare('SELECT id,data FROM projects WHERE id=? AND user_id=?').bind(id,userId).first();
    if(!own){
     const n=(await env.DB.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id=?').bind(userId).first())?.n||0;
     if(plan==='free'&&n>=3)return cors(env,req,json({error:'El plan gratis guarda hasta 3 proyectos en la nube. Pasá a Pro para guardar más.',upgrade:true},402));
     if(n>=500)return cors(env,req,json({error:'límite de proyectos alcanzado'},400));
     id=crypto.randomUUID();
     await env.DB.prepare('INSERT INTO projects(id,user_id,name,data,size,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').bind(id,userId,name,packed,body.data.length,now(),now()).run();
    }else{
     await env.DB.prepare('INSERT INTO project_versions(project_id,data,created_at) VALUES(?,?,?)').bind(id,own.data,now()).run();
     await env.DB.prepare('DELETE FROM project_versions WHERE project_id=? AND id NOT IN (SELECT id FROM project_versions WHERE project_id=? ORDER BY id DESC LIMIT ?)').bind(id,id,versionsFor(plan)).run();
     await env.DB.prepare('UPDATE projects SET name=?,data=?,size=?,updated_at=? WHERE id=? AND user_id=?').bind(name,packed,body.data.length,now(),id,userId).run();
    }
    return cors(env,req,json({ok:true,id,updatedAt:now()}));
   }
   {const m=path.match(/^\/api\/projects\/([A-Za-z0-9-]{8,40})(?:\/(share|delete|versions|rename|comments))?(?:\/(\d+))?(\/delete)?$/);
    if(m){
     const [,pid,action,vid,del]=m;
     const own=await env.DB.prepare('SELECT id,name,data,share_id FROM projects WHERE id=? AND user_id=?').bind(pid,userId).first();
     if(!own)return cors(env,req,json({error:'no encontrado'},404));
     if(!action&&req.method==='GET')return cors(env,req,json({id:pid,name:own.name,data:await unzip(own.data)}));
     if(action==='comments'){
      await ensureComments(env);
      if(req.method==='GET'&&!vid)return cors(env,req,json({comments:await commentRows(env,pid)}));
      if(req.method==='POST'&&vid&&del){await env.DB.prepare('DELETE FROM share_comments WHERE id=? AND project_id=?').bind(Number(vid),pid).run();return cors(env,req,json({ok:true,comments:await commentRows(env,pid)}))}
      return cors(env,req,json({error:'no encontrado'},404));
     }
     if(action==='delete'&&req.method==='POST'){try{await ensureComments(env);await env.DB.prepare('DELETE FROM share_comments WHERE project_id=?').bind(pid).run()}catch(e){}await env.DB.prepare('DELETE FROM project_versions WHERE project_id=?').bind(pid).run();await env.DB.prepare('DELETE FROM projects WHERE id=? AND user_id=?').bind(pid,userId).run();return cors(env,req,json({ok:true}))}
     if(action==='rename'&&req.method==='POST'){const b=await req.json().catch(()=>({}));const nm=String(b.name||'').trim().slice(0,80);if(!nm)return cors(env,req,json({error:'nombre vacío'},400));await env.DB.prepare('UPDATE projects SET name=? WHERE id=? AND user_id=?').bind(nm,pid,userId).run();return cors(env,req,json({ok:true}))}
     if(action==='share'&&req.method==='POST'){
      const b=await req.json().catch(()=>({}));
      if(b.on===false){await env.DB.prepare('UPDATE projects SET share_id=NULL WHERE id=? AND user_id=?').bind(pid,userId).run();return cors(env,req,json({ok:true,shareId:null}))}
      const sid=own.share_id||randomToken(12);await env.DB.prepare('UPDATE projects SET share_id=? WHERE id=? AND user_id=?').bind(sid,pid,userId).run();return cors(env,req,json({ok:true,shareId:sid}));
     }
     if(action==='versions'&&req.method==='GET'){
      if(vid){const v=await env.DB.prepare('SELECT data,created_at FROM project_versions WHERE id=? AND project_id=?').bind(Number(vid),pid).first();if(!v)return cors(env,req,json({error:'no encontrado'},404));return cors(env,req,json({name:own.name,data:await unzip(v.data),createdAt:v.created_at}))}
      const keep=versionsFor((await planFor(env,userId))?.plan||'free');
      const {results}=await env.DB.prepare('SELECT id,created_at,length(data) AS bytes FROM project_versions WHERE project_id=? ORDER BY id DESC LIMIT ?').bind(pid,keep).all();
      return cors(env,req,json({keep,versions:(results||[]).map(r=>({id:r.id,createdAt:r.created_at,bytes:r.bytes}))}));
     }
    }
   }
   if(path==='/api/portal'&&req.method==='POST'){
    const user=await env.DB.prepare('SELECT stripe_customer_id FROM users WHERE id=?').bind(userId).first();
    if(!user?.stripe_customer_id)return cors(env,req,json({error:'sin suscripción'},400));
    const portal=await stripe(env,'billing_portal/sessions',{customer:user.stripe_customer_id,return_url:returnOrigin(env,req)+(env.APP_PATH||'/')});
    return cors(env,req,json({url:portal.url}));
   }
   return cors(env,req,json({error:'no encontrado'},404));
  }catch(error){
   console.error('cad2d-billing:',error&&error.message,error);return cors(env,req,json({error:'error interno'},500));
  }
 }
}

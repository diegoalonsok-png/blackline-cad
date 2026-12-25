// Cuentas exactas escritas en texto. La usan Search, Mind en el servidor y Mind en la computadora de la persona.
export function calc(text){
 const s=String(text||"").toLowerCase().replace(/\s+/g,"").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-");if(!s||s.length>200||!/[-+*\/^%]|sqrt/.test(s)||/[^\d.+\-*\/^%()a-z]/.test(s))return null;let i=0;
 const atom=()=>{if(s[i]==="("){i++;const v=sum();if(s[i++]!==")")throw 0;return v}if(s.startsWith("sqrt(",i)){i+=5;const v=sum();if(s[i++]!==")")throw 0;return Math.sqrt(v)}if(s.startsWith("pi",i)){i+=2;return Math.PI}const m=s.slice(i).match(/^\d+(?:\.\d+)?|^\.\d+/);if(!m)throw 0;i+=m[0].length;return +m[0]};
 const post=()=>{let v=atom();while(s[i]==="%"){i++;v/=100}return v},pow=()=>{const v=post();if(s[i]==="^"){i++;return v**unary()}return v},unary=()=>s[i]==="-"?(i++,-unary()):pow();
 const mul=()=>{let v=unary();while(s[i]==="*"||s[i]==="/"){const o=s[i++],b=unary();v=o==="*"?v*b:v/b}return v},sum=()=>{let v=mul();while(s[i]==="+"||s[i]==="-"){const o=s[i++],b=mul();v=o==="+"?v+b:v-b}return v};
 try{const v=sum();return i===s.length&&Number.isFinite(v)?+v.toPrecision(12):null}catch{return null}
}

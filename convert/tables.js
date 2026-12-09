/* Blackline Convert: strict, local CSV / TSV / JSON table conversion. */
(function(root){'use strict';
const MAX=200000;
function parse(text,sep=','){
if(sep!==','&&sep!=='\t')throw Error('Unsupported delimiter');
text=String(text).replace(/^\uFEFF/,'');let rows=[],row=[],field='',quoted=false,closed=false,started=false;
function endField(){row.push(field);if(row.length>10000)throw Error('Too many columns');field='';closed=false;started=false}
function endRow(){endField();rows.push(row);row=[];if(rows.length>MAX)throw Error('Too many rows')}
for(let i=0;i<text.length;i++){let c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
if(c===sep){endField();continue}if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue}if(closed)throw Error('Unexpected characters after quoted field');if(c==='"'){if(started)throw Error('Unexpected quote');quoted=true;started=true}else{field+=c;started=true}}
if(quoted)throw Error('Unclosed quoted field');if(started||closed||field||row.length)endRow();if(!rows.length)throw Error('Empty table');return rows}
function csvToJSON(text,sep=','){const [headers,...rows]=parse(text,sep);if(headers.some(h=>!h.trim())||new Set(headers).size!==headers.length)throw Error('Header names must be unique and nonempty');return rows.map((row,i)=>{if(row.length!==headers.length)throw Error('Column count mismatch at row '+(i+2));return Object.fromEntries(headers.map((h,j)=>[h,row[j]]))})}
function encode(rows,sep=','){return rows.map(row=>row.map(v=>{let s=String(v??'');if(s.includes(sep)||/["\r\n]/.test(s))s='"'+s.replace(/"/g,'""')+'"';return s}).join(sep)).join('\r\n')+'\r\n'}
function jsonToCSV(value,sep=','){if(!Array.isArray(value)||!value.length||value.length>MAX||value.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Expected a nonempty array of flat objects');let headers=[...new Set(value.flatMap(Object.keys))];if(!headers.length||headers.length>10000||headers.some(h=>!h.trim()))throw Error('Invalid headers');let rows=value.map(x=>headers.map(h=>{let v=Object.prototype.hasOwnProperty.call(x,h)?x[h]:null;if(v!==null&&typeof v==='object')throw Error('Nested JSON is not supported');return v}));return encode([headers,...rows],sep)}
root.BlacklineTables={parse,csvToJSON,jsonToCSV,encode};
})(globalThis);
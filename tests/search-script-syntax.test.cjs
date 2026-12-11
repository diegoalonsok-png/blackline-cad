// The search page is one script: a syntax error disables every search silently.
const fs=require('fs'),path=require('path'),vm=require('vm'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..');
new vm.Script(fs.readFileSync(path.join(root,'search/search.js'),'utf8'),{filename:'search/search.js'});
execFileSync(process.execPath,['--check','--input-type=module'],{input:fs.readFileSync(path.join(root,'functions/search/api.js'))});
console.log('search-script-syntax: ok');

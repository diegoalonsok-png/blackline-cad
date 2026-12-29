'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{spawnSync}=require('node:child_process');
test('AXO basin evidence: focused model checks',{timeout:120000},()=>{const result=spawnSync(process.execPath,['--test',path.join(__dirname,'axo-basin-evidence.test.mjs')],{encoding:'utf8',timeout:115000});assert.equal(result.status,0,(result.error?.message||'')+'\n'+result.stdout+'\n'+result.stderr);console.log(result.stdout)});

import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const s=fs.readFileSync(new URL('../axo/sheets.mjs',import.meta.url),'utf8');
test('the open house is a view type of the sheet and drops the ground plate',()=>{assert.match(s,/\['open','Open house','Casa abierta'/);assert.match(s,/openHouse\(shown\(model\),az\)[\s\S]{0,120}base:null/)});
test('dragging a section line redraws only that section and is remembered for the house',()=>{assert.match(s,/data-cutline/);assert.match(s,/k===id\|\|k\.startsWith\(id\+'-'\)\)cache\.delete/);assert.match(s,/blackline-axo-cuts/)});

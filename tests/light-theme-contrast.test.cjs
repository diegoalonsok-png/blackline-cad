'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('blackline-modern.css','utf8');
test('light and chalk themes repaint the elements that stayed black',()=>{
 assert.match(css,/:is\(\.app\.bl-light,\.app\[data-bl-chalk\]\) :is\(\.palette-actions button,#paperSpaceTab span,#cadArqInstructionBar :is\(input,textarea\),#cadQuickBar \.qb-toggle\)/);
 assert.match(css,/button\[aria-pressed="true"\],\n:is\(\.app\.bl-light,\.app\[data-bl-chalk\]\) \.cad-space-tab\.active/);
 assert.match(css,/var\(--chalk-button,#eef2f5\)/);
});

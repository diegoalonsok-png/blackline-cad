'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('Search cover profiles reuse Mind assets and palettes with Search-specific composition and legible controls',async()=>{
 const M=await import('../mind/covers.mjs'),S=await import('../search/cover-themes.mjs');
 assert.equal(S.searchCovers.length,M.COVERS.length);assert.equal(new Set(S.searchCovers.map(c=>c.id)).size,M.COVERS.length);
 for(const c of S.searchCovers){assert.equal(c.wallpaper,M.image(c.id));assert.equal(c.thumb,M.image(c.id,1));assert.ok(!c.wallpaper||c.wallpaper.startsWith('/mind/covers/'));const p=S.coverPresentation(c);assert.match(p['--cover-veil'],/^#[0-9a-f]{8}$/i);assert.ok(p['--cover-title-font']&&p['--cover-title-weight']&&p['--cover-radius']);}
 assert.equal(S.coverById('untrusted/path'),null);
 const a=S.coverPresentation(S.coverById('blueprint')),b=S.coverPresentation(S.coverById('board')),c=S.coverPresentation(S.coverById('minimal'));
 assert.match(a['--cover-title-font'],/mono/i);assert.match(b['--cover-title-font'],/Georgia|serif/i);assert.notEqual(a['--cover-title-font'],b['--cover-title-font']);assert.equal(a['--cover-title-part'],'block');assert.equal(c['--cover-title-part'],'inline');assert.notEqual(a['--cover-radius'],c['--cover-radius']);
 assert.equal(S.coverPresentation(S.coverById('search'))['--cover-image'],'none');
});

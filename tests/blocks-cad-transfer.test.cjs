// Blackline Blocks → CAD2D3D: fast first paint and drag/insert of blocks into the 2D drawing or 3D model.
const fs=require('fs'),path=require('path'),assert=require('assert');
const root=path.join(__dirname,'..');
const blocks=fs.readFileSync(path.join(root,'blocks/index.html'),'utf8');
const cad=fs.readFileSync(path.join(root,'index.html'),'utf8');
const lab=fs.readFileSync(path.join(root,'cad3d-lab.js'),'utf8');
// The ~1 MB of native generators must not block the first paint of the gallery.
assert(!/<script src="\/assets\/cad2d-arq-generators\.js"><\/script>/.test(blocks),'native generators must load on demand');
assert(/LIBRARY_SCRIPTS=\[/.test(blocks)&&/s\.async=false/.test(blocks),'library scripts keep their execution order');
// Same MIME and channel on both sides.
for(const s of [blocks,cad])assert(s.includes("application/x-blackline-block")&&s.includes("'blackline-block-transfer'"),'shared transfer contract');
assert(/makeDraggable\(a,x\)/.test(blocks)&&/Insertar en CAD/.test(blocks),'cards are draggable and have an insert button');
assert(/insertBlock/.test(cad)&&/cadInsertDxfPlan\(null,p\.name/.test(cad),'CAD inserts dropped DXF as a block');
assert(/insertLibraryBlock:cad3dInsertLibraryBlock/.test(lab),'3D API accepts library models');
// No third-party trademarks introduced.
assert(!/autocad|autodesk/i.test(blocks),'no third-party marks on the Blocks page');
console.log('blocks-cad-transfer: ok');

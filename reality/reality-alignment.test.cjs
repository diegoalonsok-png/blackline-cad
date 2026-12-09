const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validate}=require('./reality-alignment.js');
const report={engine:'COLMAP',mode:'alignment',status:'completed',input_image_count:10,alignment_models:[{model:'0',registered_images:8,points:42,mean_reprojection_error_px:.7,preview:'alignment-0.ply'},{model:'1',registered_images:3}]};
test('per-component metrics, no aggregation of disconnected components',()=>{
 const r=validate(report);assert.equal(r.models.length,2);assert.equal(r.models[0].ratio,.8);assert.equal(r.models[1].ratio,.3);assert.equal(r.models[1].error,null);
});
test('reject inconsistent counts and duplicate ids',()=>{
 assert.throws(()=>validate({...report,alignment_models:[{model:'0',registered_images:11}]}));
 assert.throws(()=>validate({...report,alignment_models:[{model:'0'},{model:'0'}]}));
});
test('reject negative errors and foreign format',()=>{
 assert.throws(()=>validate({...report,alignment_models:[{model:'0',mean_reprojection_error_px:-1}]}));
 assert.throws(()=>validate({...report,engine:'other'}));
});
test('do not trust preview paths or provided percentages',()=>{
 const r=validate({...report,alignment_models:[{model:'0',registered_images:5,registration_fraction:99,preview:'../outside.ply'}]});
 assert.equal(r.models[0].ratio,.5);assert.equal(r.models[0].preview,null);
});
test('running or failed report can have no components',()=>{
 assert.deepEqual(validate({...report,status:'running',alignment_models:undefined}).models,[]);
});

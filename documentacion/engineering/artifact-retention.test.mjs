import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,classify} from './artifact-retention.mjs';
const now=Date.parse('2026-12-08T12:00:00Z');
const a=(id,run,name,hours=1,branch='develop')=>({id,name,created_at:new Date(now-hours*3600000).toISOString(),workflow_run:{id:run,head_branch:branch},expired:false,size_in_bytes:100});
const completed=new Set([1,2,3,4,5,6]);
test('visual keep newest run, preserve both browsers, expire after one day',()=>{
 const data=[a(1,1,'engineering-visual-1',4),a(2,2,'engineering-visual-2',1),a(3,2,'engineering-visual-2',2),a(4,3,'engineering-visual-3',25)];
 assert.deepEqual(plan(data,{now,completed}).remove.map(x=>x.id).sort(),[1,4]);
});
test('preflight reserves space for next visual execution',()=>{
 const data=[a(1,1,'engineering-visual-1')];
 assert.deepEqual(plan(data,{now,completed,reserve:['visual']}).remove.map(x=>x.id),[1]);
});
test('unknown and ongoing are never deleted; reservation blocked',()=>{
 const data=[a(1,9,'engineering-visual-9',40),a(2,1,'verified-security-lockfile',100),a(3,1,'release-v1.2.3',100)];
 const r=plan(data,{now,completed,reserve:['visual']});assert.equal(r.remove.length,0);assert.deepEqual(r.blocked,['visual']);assert.equal(classify(data[1]),undefined);
});
test('keep three distinct build versions and two coverages',()=>{
 const data=[1,2,3,4].map(i=>a(i,i,'engineering-build-v1.0.'+i,5-i));
 data.push(...[1,2,3].map(i=>a(i+4,i,'engineering-coverage-'+i,4-i)));
 assert.deepEqual(plan(data,{now,completed}).remove.map(x=>x.id).sort(),[1,5]);
});
test('feature artifact older than a day is removed',()=>{
 assert.equal(plan([a(1,1,'engineering-feature-build-1',25,'feature/x')],{now,completed}).remove.length,1);
});
test('current run is never deleted',()=>assert.equal(plan([a(1,1,'engineering-visual-1',30)],{now,completed,currentRun:1}).remove.length,0));

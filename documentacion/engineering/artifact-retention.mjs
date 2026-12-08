import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export const config=JSON.parse(readFileSync(new URL('artifact-policy.json',import.meta.url),'utf8'));
export function classify(a,policy=config){
  const found=Object.entries(policy.classes).filter(([,v])=>v.patterns.some(p=>new RegExp(p).test(a.name)));
  if(found.length>1)throw Error('Ambiguous managed artifact: '+a.name);
  return found[0]?.[0];
}
function key(a,kind){return kind==='build'?a.name:kind==='coverage'&&/^coverage-[a-f0-9]{40}$/.test(a.name)?a.name:String(a.workflow_run?.id??a.id);}
export function plan(artifacts,{policy=config,now=Date.now(),reserve=[],completed=new Set(),currentRun=0}={}){
  const remove=[], blocked=[];
  for(const [kind,rule] of Object.entries(policy.classes)){
    const managed=artifacts.filter(a=>!a.expired&&classify(a,policy)===kind&&Number.isSafeInteger(a.id)&&Number.isSafeInteger(a.workflow_run?.id));
    const groups=new Map();
    for(const a of managed.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id-a.id)){
      const k=key(a,kind);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a);
    }
    const limit=Math.max(0,rule.keep-(reserve.includes(kind)?1:0));
    let retained=0;
    for(const group of groups.values()){
      const a=group[0];const age=(now-Date.parse(a.created_at))/3600000;
      const feature=/^(feature|fix|dependabot|chore)\//.test(a.workflow_run?.head_branch??'');
      const expiry=feature?Math.min(rule.maxAgeHours,24):rule.maxAgeHours;
      const eligible=group.every(x=>completed.has(x.workflow_run.id)&&x.workflow_run.id!==currentRun);
      const old=Number.isFinite(age)&&age>=expiry;
      if((old||retained>=limit)&&eligible){remove.push(...group.map(x=>({id:x.id,name:x.name,kind,run:x.workflow_run.id,bytes:x.size_in_bytes??0})));continue;}
      retained++;
    }
    if(reserve.includes(kind)&&retained>=rule.keep)blocked.push(kind);
  }
  return {remove,blocked};
}
function gh(args){return execFileSync('gh',args,{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});}
function main(){
 const repo=process.env.GITHUB_REPOSITORY;
 if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo??''))throw Error('GITHUB_REPOSITORY required');
 const apply=process.argv.includes('--apply');
 const reserve=process.argv.find(x=>x.startsWith('--reserve='))?.slice(10).split(',').filter(Boolean)??[];
 if(reserve.some(x=>!Object.hasOwn(config.classes,x)))throw Error('Unknown reservation class');
 const root='repos/'+repo+'/actions';
 const pages=JSON.parse(gh(['api','--paginate','--slurp',root+'/artifacts?per_page=100']));
 const artifacts=pages.flatMap(x=>x.artifacts??[]);
 const currentRun=Number(process.env.GITHUB_RUN_ID??0);
 const completed=new Set();
 for(const id of new Set(artifacts.filter(a=>!a.expired&&classify(a)&&Number.isSafeInteger(a.workflow_run?.id)).map(a=>a.workflow_run.id))){
   if(id===currentRun)continue;
   try{if(JSON.parse(gh(['api',root+'/runs/'+id])).status==='completed')completed.add(id);}catch{console.warn('Cannot verify run '+id+'; preserving its artifacts');}
 }
 const result=plan(artifacts,{reserve,completed,currentRun});
 let bytes=0;
 for(const a of result.remove){
   console.log((apply?'Delete ':'Would delete ')+a.name+' ('+a.id+')');
   if(apply){try{gh(['api','--method','DELETE',root+'/artifacts/'+a.id]);bytes+=a.bytes;}catch(e){if(!String(e.stderr??'').includes('HTTP 404'))throw e;}}
 }
 const summary='Managed artifacts: '+result.remove.length+' selected; '+bytes+' bytes deleted; '+(result.blocked.length?'reserved slots unavailable: '+result.blocked.join(', '):'reservation available')+'. Unknown names, active runs and GitHub Releases preserved.';
 console.log(summary);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
 if(result.blocked.length)process.exitCode=1;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main();

import {execFileSync} from 'node:child_process';
import {mkdtempSync,existsSync,mkdirSync,copyFileSync,readFileSync,writeFileSync,readdirSync,rmSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const pin='94f81b463b7617e06d873ac71323ce71644c8399';
const root=resolve(import.meta.dirname,'../..');
const base=join(root,'documentacion/engineering'),out=join(root,'floorplan');
const env={...process.env,FLOORPLAN_UNATTENDED:'1',FLOORPLAN_AGENT:'none'};
const temp=mkdtempSync(join(tmpdir(),'alitio-floorplan-'));
const check=process.argv.includes('--check');
const userTool=process.argv.find(x=>!x.startsWith('--')&&x!==process.argv[0]&&x!==process.argv[1]);
const tool=userTool?resolve(userTool):join(temp,'tool');
function git(args,cwd=root){return execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
function run(name){const raw=execFileSync(process.execPath,[join(tool,'skills/floorplan/scripts',name+'.mjs'),root,'--json','--unattended'],{cwd:root,env,encoding:'utf8',maxBuffer:64*1024*1024});const r=JSON.parse(raw);if(!r.ok)throw Error(name+' failed: '+JSON.stringify(r.errors));return r;}
try{
 if(existsSync(out))throw Error('Use an isolated checkout without floorplan/; existing map preserved.');
 if(!userTool){mkdirSync(tool);git(['init'],tool);git(['fetch','--depth=1','https://github.com/haydenschmitty/floorplan.git',pin],tool);git(['checkout','--detach','FETCH_HEAD'],tool);}
 if(git(['rev-parse','HEAD'],tool)!==pin||git(['status','--porcelain'],tool))throw Error('Unapproved Floorplan source');
 mkdirSync(out);copyFileSync(join(base,'floorplan-architecture.json'),join(out,'architecture.json'));
 run('scan');run('build');run('describe');
 const reviewedPath=join(base,'floorplan-descriptions.json');
 const known=existsSync(reviewedPath)?JSON.parse(readFileSync(reviewedPath,'utf8')):{};
 const descriptions=join(out,'descriptions');
 for(const name of existsSync(descriptions)?readdirSync(descriptions):[]){
   if(!name.endsWith('.json'))continue;const path=join(descriptions,name),d=JSON.parse(readFileSync(path,'utf8'));
   for(const [file,entry] of Object.entries(d.files??{}))if(known[file])Object.assign(entry,{name:known[file][0],description:known[file][1]});
   writeFileSync(path,JSON.stringify(d,null,2)+'\n');
 }
 writeFileSync(join(out,'recent-work.json'),JSON.stringify({tasks:[]}));
 const result=run('build');
 const summary={sourceCommit:git(['rev-parse','HEAD']),floorplan:pin,files:result.files,links:result.links,descriptions:result.descriptions,screens:result.screens,notMapped:result.notMapped,warningCount:result.warnings?.length,limitations:'Static analysis; verify custom routes, unsupported languages and runtime connections manually. Descriptions may be incomplete.'};
 console.log(JSON.stringify(summary,null,2));if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'Floorplan architecture check (no uploaded map)\n\n'+JSON.stringify(summary,null,2)+'\n');
 if(result.files?.total===0||!(result.files?.unassignedPercent<10))throw Error('Insufficient mapped file coverage');
 if(!check)execFileSync(process.execPath,[join(out,'serve.mjs'),'--export',join(out,'review.html')],{cwd:root,env,stdio:'inherit'});
}finally{rmSync(temp,{recursive:true,force:true});}

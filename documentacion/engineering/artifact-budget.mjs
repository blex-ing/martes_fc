import {statSync,readdirSync,lstatSync,existsSync,appendFileSync} from 'node:fs';
import {join,basename} from 'node:path';
const [kind,...paths]=process.argv.slice(2);
const limits={visual:30,coverage:10,quality:10,build:50,feature:30};
if(!Object.hasOwn(limits,kind)||!paths.length)throw Error('Invalid artifact budget');
function bytes(p){if(!existsSync(p))return 0;const s=lstatSync(p);if(s.isSymbolicLink()||basename(p).startsWith('.'))return 0;if(s.isDirectory())return readdirSync(p).reduce((n,x)=>n+bytes(join(p,x)),0);if(kind==='visual'&&/\.(zip|webm|mp4)$/i.test(p))return 0;return s.isFile()?statSync(p).size:0;}
const total=paths.reduce((n,p)=>n+bytes(p),0),allowed=total>0&&total<=limits[kind]*1024*1024;
const msg='Optional '+kind+' evidence: '+total+' bytes; '+(allowed?'within budget':'skipped (empty or exceeds '+limits[kind]+' MiB)')+'. Tests are unchanged.';
console.log(msg);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,msg+'\n');if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,'allowed='+allowed+'\n');

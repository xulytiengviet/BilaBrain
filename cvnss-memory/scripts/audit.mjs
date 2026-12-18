import { inspectIntegrity,PROFILES,symbolToTrits,tritsToSymbol,ring108,join108 } from '../src/core.mjs';
import { listTools,openAITools,claudeTools,safeInvoke } from '../src/tools.mjs';
import { spawnSync } from 'node:child_process';
const root=new URL('..',import.meta.url);
const status=inspectIntegrity();
const run=spawnSync(process.execPath,['--test','tests/conformance.test.mjs','tests/worker.test.mjs'],{cwd:root,encoding:'utf8',env:process.env,timeout:30000});
const parse=(label)=>Number(new RegExp('(?:#|ℹ)\\s+'+label+'\\s+(\\d+)').exec(run.stdout)?.[1]??0);
let symbols=0,crt=0,slots=0;
for(const [p,{alphabet}] of Object.entries(PROFILES))for(const symbol of alphabet){if(tritsToSymbol(symbolToTrits(symbol,p).trits,p).symbol===symbol)symbols++;}
for(let n=0;n<108;n++){const v=ring108(n);if(join108(v.mod4,v.mod27)===n)crt++;slots+=Number(v.coordinates.valid_lattice_slot);}
const oracle=safeInvoke('cvnss_oracle_audit');
const report={...status,scope:'local reference conformance; not independent certification or vendor end-to-end',runtime:process.version,
  tests:{total:parse('tests'),passed:parse('pass'),failed:parse('fail'),exit:run.status,output:run.stdout.trim().split('\n').filter(x=>/^(#|ℹ) (tests|pass|fail|duration_ms)/.test(x))},
  mathematics:{base27_cases:symbols,base27_total:54,crt_cases:crt,crt_total:108,valid_slots:slots},
  adapters:{mcp:listTools().length,openai:openAITools().length,claude:claudeTools().length},
  oracle:oracle.ok?{checked:true,...oracle.data}:{checked:false,reason:oracle.error},unverified:['independent linguistic/security audit','real vendor account MCP/Action connection','live hosted tool invocation in an authenticated chat','upstream OwnBrain full regression','live raw source hash re-fetch outside connector']};
console.log(JSON.stringify(report,null,2));
if(run.status!==0||report.tests.total===0||report.tests.passed!==report.tests.total||symbols!==54||crt!==108||slots!==72||(process.env.CVNSS_ORACLE&&!oracle.ok))process.exitCode=1;

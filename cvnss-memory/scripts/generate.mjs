import { writeFileSync } from 'node:fs';
import { listTools,openAITools,claudeTools } from '../src/tools.mjs';
import { bootstrap,VERSION,DIGEST } from '../src/core.mjs';
const write=(path,v)=>writeFileSync(new URL('../'+path,import.meta.url),typeof v==='string'?v:JSON.stringify(v,null,2)+'\n');
write('plugins/mcp.tools.json',listTools());write('plugins/openai.tools.json',openAITools());write('plugins/claude.tools.json',claudeTools());
const paths=Object.fromEntries(listTools().map(t=>['/v1/tools/'+t.name,{post:{operationId:t.name,summary:t.description,requestBody:{required:true,content:{'application/json':{schema:t.inputSchema}}},responses:{'200':{description:'Versioned knowledge response',content:{'application/json':{schema:{type:'object',properties:{ok:{type:'boolean'},tool:{type:'string'},knowledge_version:{type:'string'},knowledge_sha256:{type:'string'},data:{}},required:['ok','tool','knowledge_version','data']}}}},'400':{description:'Validation or tool error'},'401':{description:'Authentication required'}}}}]));
write('plugins/openapi.json',{openapi:'3.1.0',info:{title:'BilaBrain CVNSS4.0 Memory',version:VERSION,description:'Read-only, provenance-aware knowledge. Configure your own HTTPS server before importing.'},servers:[{url:'https://YOUR-OWNER-CONTROLLED-HOST'}],security:[{bearerAuth:[]}],components:{securitySchemes:{bearerAuth:{type:'http',scheme:'bearer'}}},paths});
const b=bootstrap({language:'both',maxBytes:38000});write('plugins/KNOWLEDGE_CONTEXT.md','# CVNSS4.0 agent bootstrap\n\nSnapshot '+VERSION+' · SHA-256 '+DIGEST+'\n\n'+b.content);

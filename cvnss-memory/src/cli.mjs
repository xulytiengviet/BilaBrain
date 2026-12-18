#!/usr/bin/env node
import { invoke,listTools } from './tools.mjs';
import { status,search,getCard,bootstrap } from './core.mjs';
import { stdio } from './mcp.mjs';
import { serve } from './http.mjs';
const [command,...args]=process.argv.slice(2);
const print=o=>console.log(JSON.stringify(o,null,2));
try{
  if(command==='mcp')await stdio();
  else if(command==='serve'){const s=await serve();console.error('BilaBrain read-only knowledge listening on '+s.address().address+':'+s.address().port);}
  else if(command==='status')print(status());
  else if(command==='tools')print(listTools());
  else if(command==='search')print(search(args.join(' ')));
  else if(command==='get')print(getCard(args[0]));
  else if(command==='bootstrap')console.log(bootstrap({language:args[0]??'vi'}).content);
  else if(command==='call')print(invoke(args[0],JSON.parse(args[1]??'{}')));
  else console.log('Usage: bilabrain-memory status | search QUERY | get ID | bootstrap [vi|en|both] | tools | call NAME JSON | mcp | serve');
}catch(err){console.error(String(err?.message??'Error'));process.exitCode=1;}

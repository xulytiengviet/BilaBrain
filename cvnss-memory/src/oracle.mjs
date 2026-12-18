import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const EXPECTED='8137cdf0949444f5e7cec215befc9391d768701c9dafc5f93adcf3d0e58ba708';
let cached;
export function loadOracle(path=process.env.CVNSS_ORACLE){
  if(!path)throw new Error('ORACLE_NOT_CONFIGURED: supply an authorized converter via CVNSS_ORACLE');
  if(cached?.path===path)return cached.api;
  const bytes=readFileSync(path);
  if(createHash('sha256').update(bytes).digest('hex')!==EXPECTED)throw new Error('ORACLE_HASH_MISMATCH');
  // Only the exact pinned oracle is executed. vm is not a sandbox for arbitrary code.
  const ctx={module:{exports:{}}};vm.runInNewContext(bytes.toString('utf8'),ctx,{timeout:2000,filename:'authorized-cvnss-oracle.js'});
  const a=ctx.module.exports;
  if(a.VERSION!=='5.0.0-audit-safe'||!a.selfTest().ok||a.selfTest().tests!==23)throw new Error('ORACLE_SELFTEST_FAILED');
  cached={path,api:a};return a;
}
export function oracleCall(operation,{text,mode='cqn'}={}){
  const a=loadOracle();
  if(operation==='audit')return {version:a.VERSION,sha256:EXPECTED,audit:a.audit(),self_test:a.selfTest()};
  if(typeof text!=='string'||text.length===0||text.length>4096||!['cqn','cvn','cvss'].includes(mode))throw new RangeError('Invalid text or source mode');
  if(operation==='convert')return {version:a.VERSION,sha256:EXPECTED,mode,output:a.convert(text,mode),note:'CVN field follows this oracle API; it need not equal historical accented CVN. Reverse is canonical, not guaranteed lossless.'};
  if(operation==='inspect'){
    if(text.length>128||/\s/u.test(text)||mode==='cqn')throw new RangeError('Inspect one CVN/CVSS token with mode cvn or cvss');
    return {version:a.VERSION,sha256:EXPECTED,inspection:a.inspectWord(text,mode),candidates:a.candidatesForWord(text,mode)};
  }
  throw new RangeError('Invalid oracle operation');
}

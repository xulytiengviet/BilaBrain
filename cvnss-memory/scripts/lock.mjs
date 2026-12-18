import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const url=n=>new URL('../data/'+n,import.meta.url);
const digest=n=>createHash('sha256').update(readFileSync(url(n))).digest('hex');
const version=JSON.parse(readFileSync(url('cards.json'))).version;
writeFileSync(url('lock.json'),JSON.stringify({schema:'bilabrain.lock/1',version,sha256:{'cards.json':digest('cards.json'),'catalog.json':digest('catalog.json')}},null,2)+'\n');

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {apartment,FLOORS,PANES} from '../src/tower.js';
import {layoutFor} from '../src/layouts.js';
import {MODELS,modelURL} from '../src/assets.js';
const signatures=new Set(),variants=new Set();
for(let f=1;f<=FLOORS;f++)for(let p=0;p<PANES;p++){
 const a=apartment(f,p),l=layoutFor(a);assert(l.rooms.some(r=>r.id===a.room));
 assert(l.rooms.every(r=>r.w>0&&r.d>0&&r.b.every(v=>v>=0&&v<=1)));
 if(a.kind==='residence'){variants.add(l.index);signatures.add(JSON.stringify(l.rooms.map(r=>[r.type,r.b])));}
 if(f<=2)assert.equal(l.kind,'lobby');
 if(f>=52)assert.equal(l.kind,'roof');
}
assert.equal(variants.size,6);assert(signatures.size>=12);
for(const k of Object.keys(MODELS))await fs.access(new URL('../public/'+modelURL(k).slice(2),import.meta.url));
console.log('PASS:',variants.size,'different residence typologies,',signatures.size,'mirrored floor-plan signatures, separate rooftop and lobby, and all supplied model assets available.');

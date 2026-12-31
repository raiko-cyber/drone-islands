// Скаты крыш: контур сдвигается внутрь, узкие дома отбрасываются. node tests/city.mjs
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'vite';
const s=await createServer({server:{port:0},logLevel:'error'});await s.listen();const b=await chromium.launch({channel:'chrome'}),p=await b.newPage();
try{await p.goto(s.resolvedUrls.local[0]);const[q,n]=await p.evaluate(async()=>{const{inset}=await import('/src/city.js');return[inset([[0,0],[10,0],[10,10],[0,10]],2),inset([[0,0],[10,0],[10,3],[0,3]],2)]});
assert.deepEqual(q,[[2,2],[8,2],[8,8],[2,8]]);assert.equal(n,null);console.log('КРЫШИ ВЕРНЫ')}finally{await b.close();await s.close()}

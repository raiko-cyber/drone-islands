// Глобус: солнце, дуга перелёта, камера доезжает до страны. node tests/globe.mjs [папка для снимков]
import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'vite';
const out=process.argv[2],s=await createServer({server:{port:0},logLevel:'error'});await s.listen();const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1280,height:760}}),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,600)));
const shot=n=>out&&p.screenshot({path:out+'/'+n+'.png'}),G=f=>p.evaluate(f);
try{await p.goto(s.resolvedUrls.local[0]);await p.waitForFunction(()=>window.DI);
const q=await G(async()=>{const{subsolar:f}=await import('/src/earth.js');return[f(new Date('2026-06-21T12:00Z')),f(new Date('2026-12-21T06:00Z'))]});assert(Math.abs(q[0].lat-23.4)<.5&&Math.abs(q[0].lon)<1);assert(Math.abs(q[1].lat+23.4)<.5&&Math.abs(q[1].lon-90)<1);
await p.click('[data-a=earth]');await p.waitForTimeout(6000);await shot('g0');
await G(()=>DI.ui.country('FR'));await p.waitForTimeout(1700);await shot('g1');await p.waitForTimeout(4500);await shot('g2');const r=await G(()=>({a:DI.globe.arc.visible,f:DI.globe.fly,lat:DI.globe.lat,to:DI.globe.sel.lat}));assert(r.a&&r.f===1&&Math.abs(r.lat-r.to)<1,JSON.stringify(r));
await G(()=>DI.ui.country('US'));await p.waitForTimeout(2300);await shot('g3');
await G(()=>DI.ui.country('KZ'));await p.waitForTimeout(500);assert.equal(await G(()=>DI.globe.arc.visible),false);
console.log('кадров/с',await G(()=>new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>2000?r(Math.round(n/2)):requestAnimationFrame(f)};f()})));
assert.deepEqual(errs.filter(e=>!/Failed to load|ERR_/.test(e)),[]);console.log('ГЛОБУС РАБОТАЕТ')}finally{await b.close();await s.close()}

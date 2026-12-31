// Снимки городов: node tests/city-shot.mjs папка FR US ...
import {chromium} from 'playwright-core';
const [out,...cs]=process.argv.slice(2),b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1280,height:760}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>['error','warning'].includes(m.type())&&console.log(m.type(),m.text().slice(0,400)));
await p.goto(new URL('../Drone%20Islands.html',import.meta.url).href);await p.waitForFunction(()=>window.DI);
for(const c of cs){await p.evaluate(a=>{DI.app.leave('earth');DI.ui.country(a)},c);const names=await p.locator('[data-a=spot]').allTextContents();await p.click('[data-a=spot][data-i="0"]');
 await p.waitForFunction(()=>DI.E&&DI.E.ready,null,{timeout:60000}).catch(()=>console.log('не готово',c));await p.waitForTimeout(12000);
 console.log(c,names.join(', '),JSON.stringify(await p.evaluate(()=>({sub:DI.E.sub,city:!!DI.E.city,fake:DI.E.city&&DI.E.city.fake,tiles:DI.E.city&&DI.E.city.tiles.size,pos:DI.E.f.pos.toArray().map(Math.round),q:DI.S.set.q}))));
 await p.screenshot({path:out+'/'+c+'-1.png'});
 await p.evaluate(()=>{const f=DI.E.f;f.place(f.pos.clone().setY(DI.E.ground(f.pos.x,f.pos.z)+110),f.yaw)});await p.waitForTimeout(1500);await p.screenshot({path:out+'/'+c+'-2.png'})}
await b.close();

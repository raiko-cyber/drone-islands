// Уроки программирования: разбор команд и прохождение через настоящую физику. npm run build && node tests/code.mjs [папка для снимков]
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {parse} from '../src/code.js';
const err=(s,l,re)=>assert.throws(()=>parse(s),e=>e.line===l&&re.test(e.message),s);
assert.equal(parse('Взлет(5)\n\n# шаг\nповтори 2:\n\tповтори 3:\n\t\tвперёд(2.5) # комментарий\nпосадка()').n,5);
err('',1,/хотя бы одну/);err('взлёт(5)\nвперет(3)',2,/«вперёд»/);err('вперёд 10',1,/скобки/);err('вперёд()',1,/сколько метров/);err('вперёд(-3)',1,/от 1 до 100/);err('вперёд(2,5)',1,/точку/);err('посадка(1)',1,/пустые/);err('повтори 4',1,/двоеточия/);err('повтори 4:',1,/нет команд/);err('повтори 4:\nвверх(2)',2,/4 пробела/);err('взлёт(5)\n  вверх(2)',2,/Лишние/);err('повтори 2:\n    вверх(2)\n  вниз(2)',3,/не совпадает/);err('constructor(1)',1,/Не знаю/);
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1280,height:760}}),errs=[],dir=process.argv[2];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const shot=async n=>{if(dir){await p.waitForTimeout(900);await p.screenshot({path:dir+'/'+n+'.png'})}};
await p.goto(new URL('../Drone%20Islands.html',import.meta.url).href);await p.waitForFunction(()=>window.DI);
await shot('menu');await p.click('[data-a=prog]');assert.equal(await p.locator('[data-a=code]:not([disabled])').count(),1);await shot('list');
const sim=async()=>{await p.evaluate(()=>{DI.manual(true);DI.run(60*200)});await p.waitForTimeout(80)},status=()=>p.textContent('#cd-st');
const run=async src=>{if(src!==undefined)await p.fill('#cd',src);await p.click('#cd-go');await sim()};
const ok=['взлёт(5)\nпосадка()','взлёт(5)\nвперёд(20)\nнаправо(90)\nвперёд(15)\nпосадка()','взлёт(5)\nповтори 4:\n    вперёд(16)\n    направо(90)\nпосадка()'];
await p.click('[data-a=code][data-i="0"]');
for(let i=0;i<3;i++){
 await run();assert.match(await status(),/ещё не выполнено/,'начальный код урока '+(i+1)+' не должен проходить сам');
 if(i===0){await run('вперёд(5)');assert.match(await status(),/Строка 1\. Дрон стоит на земле/);await run('взлёт(5)\nвнис(2)');assert.match(await status(),/Строка 2.*«вниз»/);await shot('error');await run('взлёт(20)\nпосадка()');assert.match(await status(),/не выполнено/)}
 if(i===2){await run('взлёт(5)\n'+'вперёд(16)\nнаправо(90)\n'.repeat(4)+'посадка()');assert.match(await p.textContent('#over'),/уложитесь в 5 строк/);await p.click('#over [data-a=again]')}
 await run(ok[i]);assert.match(await p.textContent('#over h1'),/пройдено/);assert.equal(await p.evaluate(i=>DI.S.prog[i],i),3);assert.equal(await p.evaluate(()=>DI.G.hits),0);console.log('ok   код, урок '+(i+1));
 if(i<2)await p.click('#over [data-a=next]')}
// разные дроны: автопилот учитывает скорость и поворотливость каждого
for(const id of await p.evaluate(()=>['atlas','zenith'])){await p.evaluate(id=>{DI.S.sel=id;DI.app.fly('code',{i:2})},id);await run(ok[2]);assert.match(await p.textContent('#over h1'),/пройдено/,id)}
// ввод с клавиатуры: отступ после двоеточия, буквы не управляют игрой; остановка; код сохраняется
await p.evaluate(()=>DI.app.fly('code',{i:2}));await p.fill('#cd','');await p.click('#cd');await p.keyboard.type('взлёт(5)\nповтори 4:\nвперёд(16)');assert.equal(await p.inputValue('#cd'),'взлёт(5)\nповтори 4:\n    вперёд(16)');
await p.evaluate(()=>DI.manual(false));await p.click('#cd-go');await p.waitForTimeout(5000);assert(await p.evaluate(()=>DI.G.f.agl>1),'дрон летит в обычном режиме');await shot('fly');await p.click('#cd-go');assert.match(await status(),/остановлена/);
await p.setViewportSize({width:390,height:844});await shot('phone');await p.setViewportSize({width:1280,height:760});
await p.click('#code [data-a=toprog]');assert(await p.locator('#code').isHidden());
// овцы убегают от дрона
await p.evaluate(()=>{DI.app.fly('free',{at:'base'});const s=DI.w.flock[0];DI.G.f.place({x:s.x+2,y:DI.ground(s.x,s.z)+3,z:s.z})});const far=()=>p.evaluate(()=>{const s=DI.w.flock[0],q=DI.G.f.pos;return Math.hypot(s.x-q.x,s.z-q.z)}),d0=await far();await p.waitForTimeout(3500);const d1=await far();assert(d1>d0+3,'овца убегает: '+d0+' -> '+d1);
// жители машут дрону и не заходят друг в друга, собака прибегает
const folk=await p.evaluate(async()=>{const L=DI.w.life,s=L.folk[0];DI.G.f.place({x:s.x+5,y:DI.ground(s.x,s.z)+3,z:s.z});const q=DI.G.f.pos;{/* по другую сторону посёлка, но в пределах слуха (32 м) */const h=L.home,k=27/(Math.hypot(h.x-q.x,h.z-q.z)||1);L.pup.x=q.x+(h.x-q.x)*k;L.pup.z=q.z+(h.z-q.z)*k}const far=()=>Math.hypot(L.pup.x-q.x,L.pup.z-q.z),d0=far();await new Promise(r=>setTimeout(r,9000));let gap=9;L.folk.forEach((a,i)=>L.folk.slice(i+1).forEach(b=>gap=Math.min(gap,Math.hypot(a.x-b.x,a.z-b.z))));return{wave:s.w,d0,d1:far(),gap}});assert(folk.wave>.8,'житель машет: '+JSON.stringify(folk));assert(folk.d1<8.5,'собака прибежала: '+JSON.stringify(folk));assert(folk.gap>.5,'жители не слиплись: '+JSON.stringify(folk));console.log('ok   остров: овцы, жители, собака');
await p.reload();await p.waitForFunction(()=>window.DI);assert.match(await p.evaluate(()=>DI.S.code[2]),/повтори 4/);
assert.deepEqual(errs,[]);await b.close();console.log('КОД: ВСЁ ПРОЙДЕНО');

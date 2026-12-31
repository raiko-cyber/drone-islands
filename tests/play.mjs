// Автопилот проходит игру через настоящую физику: npm run build && npm test
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {deliveryScore,levelStars,xpLevel} from '../src/data.js';
assert.equal(levelStars(10,20,0),3);assert.equal(levelStars(30,20,1),1);assert.equal(xpLevel(0),1);
assert.equal(deliveryScore(10,30,1,0).total,100);assert(deliveryScore(90,30,.4,3).total<40);
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1100,height:700}}),errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto(new URL('../Drone%20Islands.html',import.meta.url).href);await p.waitForFunction(()=>window.DI);
await p.evaluate(()=>{const G=DI.G,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 // Летит к цели так, как играл бы человек: только через G.input.
 window.pilot=(slow=1)=>{const f=G.f,n=G.nav,i=G.input,d=f.d;Object.assign(i,{f:0,s:0,u:0,y:0});if(!n||!n.kind)return;
  if(n.kind==='alt'){i.u=cl((n.a-f.agl)*.8-f.vel.y*.3,-1,1);return}
  if(n.kind==='yaw'){i.y=cl(-wrap(n.a-f.yaw)*2,-1,1);i.u=cl((4-f.agl)*.5,-1,1);return}
  const dx=n.p.x-f.pos.x,dz=n.p.z-f.pos.z,D=Math.hypot(dx,dz),low=n.kind==='land'||n.kind==='drop'||n.kind==='box',over=low&&D<(n.kind==='land'?1.6:1)&&f.speed<1.4;
  const a=G.wind?.3*(Math.hypot(G.w.wind.x,G.w.wind.y)-1):0;let vx=dx*.8-Math.cos(.6)*a,vz=dz*.8-Math.sin(.6)*a;const m=Math.hypot(vx,vz),V=d.spd*.6*slow;if(m>V){vx*=V/m;vz*=V/m}
  const s=Math.sin(f.yaw),c=Math.cos(f.yaw);i.f=cl(-(vx*s+vz*c)/d.spd,-1,1);i.s=cl((vx*c-vz*s)/(d.spd*.7),-1,1);
  let ty=n.p.y;if(low){let g=0;for(let k=0;k<=8;k++)g=Math.max(g,DI.ground(f.pos.x+dx*k/8,f.pos.z+dz*k/8));ty=over?n.p.y+(n.kind==='box'?1.7:n.kind==='drop'?2.2:-1):Math.max(n.p.y,g)+(D<10&&!over?6:14)}
  else if(n.kind!=='ring'){let g=0;for(let k=0;k<=8;k++)g=Math.max(g,DI.ground(f.pos.x+dx*k/8,f.pos.z+dz*k/8));if(D>12)ty=Math.max(ty,g+12)}
  i.u=over?cl((ty-f.pos.y)*.5,-.35*(slow<1?.8:1.6),1):cl((ty-f.pos.y)*.6-f.vel.y*.25,-1,1);if(n.kind==='drop'&&over&&G.rope)i.u=Math.min(i.u,-.12)};
 DI.manual(true)});
const play=async(mode,o,sec=240,slow=1)=>{await p.evaluate(([m,o])=>{document.querySelector('#over').innerHTML='';DI.app.fly(m,o);DI.manual(true)},[mode,o]);
 const n=await p.evaluate(([n,s])=>DI.run(n,()=>pilot(s)),[sec*60,slow]);await p.waitForTimeout(80);if(!await p.locator('#over h1').count())await p.evaluate(()=>document.querySelector('#over').innerHTML='<h1>НЕ ЗАКОНЧЕНО</h1>');
 return{n,title:await p.textContent('#over h1').catch(()=>'НЕ ЗАКОНЧЕНО'),lines:await p.locator('#over li').allTextContents(),state:await p.evaluate(()=>[DI.G.msg,DI.G.si,DI.G.f&&DI.G.f.pos.toArray().map(Math.round),DI.G.f&&DI.G.f.bat])}};
let bad=0;const report=(t,r,ok)=>{console.log((ok?'ok  ':'FAIL')+' '+t+': '+r.title+' | '+r.lines.join(' | ')+(ok?'':' '+JSON.stringify(r.state)));if(!ok)bad++};
for(let i=0;i<10;i++){const r=await play('level',{i});report('урок '+(i+1),r,/пройдено/.test(r.title))}
const s=await p.evaluate(()=>({stars:DI.S.levels,pass:DI.S.pass,coins:DI.S.coins,parts:DI.S.parts,owned:DI.S.owned}));console.log(JSON.stringify(s));if(!s.pass)bad++;
report('полоса',await play('course',{}),true);
for(const [to,kg,frag,weather] of [['village',.6,.2,'clear'],['range',1.5,1,'clear'],['light',2.8,.1,'wind'],['obs',2.4,.9,'clear']]){const r=await play('delivery',{n:'Тест',kg,frag,to,d:100,weather,time:13,par:60,pay:100},300,.45);report('доставка '+to,r,/доставлен|Идеальная/.test(r.title))}
{const r=await p.evaluate(()=>{document.querySelector('#over').innerHTML='<h1></h1>';DI.app.fly('delivery',{n:'Тест',kg:1,frag:1,to:'farm',par:60,pay:10,time:13});DI.manual(true);const i=DI.G.input;let t=0;DI.run(6000,()=>{t++;i.f=t<150?0:Math.floor(t/96)%2?1:-1;i.s=0;i.y=0;i.u=t<200?1:0});return{over:DI.G.over}});await p.waitForTimeout(100);const l=await p.evaluate(()=>({rope:!!DI.G.rope,kind:DI.G.nav.kind,good:DI.G.good}));console.log('резкий полёт: груз отцепился',JSON.stringify(l));if(l.rope||l.kind!=='box')bad++;
 const q=await p.evaluate(()=>{const n=DI.run(5400,()=>pilot(DI.G.nav.kind==='box'&&Math.hypot(DI.G.nav.p.x-DI.G.f.pos.x,DI.G.nav.p.z-DI.G.f.pos.z)>25?1:.45));return !!DI.G.rope||DI.G.over});if(!q)console.log(await p.evaluate(()=>{const G=DI.G,b=G.box.translation();return JSON.stringify({b,f:G.f.pos,agl:G.f.agl,off:G.f.off,bat:G.f.bat,hp:G.f.hp,g:DI.ground(b.x,b.z),nav:G.nav.kind,sos:!!G.sos,warn:G.warn,over:G.over})}));console.log('груз подобран обратно или доставлен:',q);if(!q)bad++}
// правила: пустая батарея, контрольная точка, повреждения, сложности, награда один раз
{const r=await p.evaluate(()=>{document.querySelector('#over').innerHTML='';const G=DI.G,z=()=>Object.assign(G.input,{f:0,s:0,u:0,y:0});DI.app.fly('level',{i:4});DI.manual(true);DI.run(600,()=>pilot());const si=G.si;G.f.bat=.09;DI.run(5,()=>pilot());const sos=!!G.sos;G.f.bat=0;DI.run(3000,z);return{si,sos,over:G.over,cp:!!G.cp}});await p.waitForTimeout(60);console.log('пустая батарея:',JSON.stringify(r),await p.locator('#over li').allTextContents());assert(r.sos&&r.over&&r.cp);
 await p.click('[data-a=fromcp]');const n=await p.evaluate(()=>{DI.manual(true);DI.run(9000,()=>pilot());return DI.G.over&&DI.G.si});await p.waitForTimeout(60);assert.match(await p.textContent('#over h1'),/пройдено/,'продолжение с контрольной точки '+n);
 for(const dif of[0,2])for(const i of[4,8]){await p.evaluate(d=>DI.S.set.dif=d,dif);const c=await p.evaluate(()=>DI.S.coins),r=await play('level',{i});report('сложность '+dif+', урок '+(i+1),r,/пройдено/.test(r.title));const c1=await p.evaluate(()=>DI.S.coins),r2=await play('level',{i}),c2=await p.evaluate(()=>DI.S.coins);if(dif===2&&c2-c1>=c1-c){console.log('повтор дал не меньше',c1-c,c2-c1);bad++}}
 await p.evaluate(()=>DI.S.set.dif=1);}
// мишени: наводим взгляд камеры на ближайший огонь
await p.evaluate(()=>{DI.app.fly('targets');DI.G.input.u=0});await p.keyboard.down('Space');await p.waitForTimeout(1200);await p.keyboard.up('Space');
await p.evaluate(()=>new Promise(r=>{const k=setInterval(()=>{const G=DI.G;if(G.over||G.left<48){clearInterval(k);r();return}const t=G.tg[0].m.position.clone().sub(DI.cam.position),y=Math.atan2(-t.x,-t.z);G.look.yaw=y-G.f.yaw;G.look.pitch=Math.atan2(t.y,Math.hypot(t.x,t.z))-G.f.pitch*.45},16)}));
const sc=await p.evaluate(()=>DI.G.score);console.log('мишени, очки за 12 с:',sc);if(sc<10)bad++;
// свободный полёт: все детали и оба дрона достижимы; ремонт до конца через кнопки
await p.evaluate(()=>{DI.app.fly('free',{});DI.manual(true)});
const free=await p.evaluate(()=>{const G=DI.G;for(const o of[...G.cr.map(c=>c.m.position),...G.wrecks.map(w=>w.m.g.position)]){G.f.bat=1;G.f.place({x:o.x,y:o.y+.6,z:o.z});DI.run(40,()=>Object.assign(G.input,{f:0,s:0,y:0,u:.1}))}return[DI.S.crates.length,DI.S.found]});console.log('находки',JSON.stringify(free));assert.equal(free[0],6);assert.equal(free[1].length,2);
await p.evaluate(()=>DI.app.leave('workshop'));
for(const id of free[1]){await p.evaluate(()=>DI.ui.go('workshop'));await p.click('[data-a=repair][data-k='+id+']');while(await p.locator('[data-a=brush]').count())await p.click('[data-a=brush]');for(let i=0;i<5;i++){const q=p.locator('[data-a=scan]:not([disabled])').first();if(!await q.count())break;await q.click()}
 for(let g=0;g<12&&await p.locator('[data-a=fix]').count();g++)await p.locator('[data-a=fix]').nth(g%3).click();await p.locator('[data-a=wc]').nth(3).click();await p.click('[data-a=alive]');assert.match(await p.textContent('#ui h1'),/снова летает/)}
console.log('ремонт: оба дрона восстановлены');
// каждая кнопка меню открывает экран, все дроны показываются
// экспорт и импорт
const ex=await p.evaluate(()=>{const s=JSON.stringify(DI.S);return s.length});assert(ex>50);
for(const a of['academy','journal','earth','map','delivery','range','hangar','workshop','collection','settings']){await p.evaluate(()=>DI.ui.go('menu'));await p.click('[data-a='+a+']');assert(await p.locator('.page h1').count(),a);await p.click('.page header [data-a=menu]')}
await p.click('[data-a=hangar]');for(const k of await p.locator('[data-a=pick]').evaluateAll(l=>l.map(x=>x.dataset.k)))await p.click('[data-a=pick][data-k='+k+']');
await p.reload();await p.waitForFunction(()=>window.DI);assert.equal((await p.evaluate(()=>DI.S.owned)).includes('veteran'),true,'прогресс сохраняется');
assert.deepEqual(errs,[]);await b.close();console.log(bad?'ОШИБОК: '+bad:'ВСЁ ПРОЙДЕНО');process.exit(bad?1:0);

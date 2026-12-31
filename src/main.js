import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import '@fontsource-variable/rubik/index.css';
import './style.css';
import {S,save,paintOf,newAch} from './save.js';
import {DRONES,SITES} from './data.js';
import {buildWorld,ground} from './world.js';
import {buildDrone} from './drone.js';
import {Game,fmt} from './game.js';
import {Hangar} from './hangar.js';
import {makeUI} from './ui.js';
import {Globe,Earth} from './earth.js';
import {Post} from './post.js';
import {initAudio,engine,ambient,level} from './audio.js';
const $=s=>document.querySelector(s),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
async function boot(){
 await R.init();
 const cv=$('#cv'),rd=new T.WebGLRenderer({canvas:cv,/* без прозрачности холста: иначе края листвы просвечивают до фона страницы */context:cv.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})||undefined,antialias:true,powerPreference:'high-performance'});rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFShadowMap;rd.toneMapping=T.ACESFilmicToneMapping;rd.toneMappingExposure=.62;
 const post=new Post(rd),draw=(s,c,o)=>{if(S.set.q==='low')rd.render(s,c);else{post.high=S.set.q==='high';post.render(s,c,o)}};
 const shot=dt=>P===E&&state==='fly'?draw(E.scene,cam,{dt}):draw(scene,cam,{sun:w.sun,color:w.sunC,haze:w.weather==='rain'?.0042:.0011,blur:RM||paused?0:1,near:cm===1||cm===3?.6:7*zoom,dt});
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,6000);cam.layers.enable(1);
 const phys=new R.World({x:0,y:-9.81,z:0}),w=buildWorld(scene,rd,R,phys),hangar=new Hangar(rd);phys.step();
 let state='menu',paused=false,cm=0,zoom=1,intro=0,show=null,W=1,Hh=1,acc=0,last=performance.now(),slow=0,fr=0,lookT=0,cineT=9,hudT=0;
 const CAMS=['Вид сзади','Из кабины','Кино','Свободная камера'],eye=new T.Vector3(0,40,150),at=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3(),fc={yaw:0,pitch:0};
 // Чёткость держим по экрану и снижаем её мелкими шагами, только если кадров мало.
 let ratio=1;const top=()=>Math.min(devicePixelRatio,{low:1,med:1.5,high:2}[S.set.q]),low=()=>Math.min(top(),S.set.q==='low'?.75:1);
 const pace=dt=>{if(paused||document.hidden||navigator.webdriver)return;fr++;slow+=dt;if(slow<3)return;const fps=fr/slow;fr=slow=0;if(fps<30&&ratio>low()){ratio=Math.max(low(),ratio-.15);rd.setPixelRatio(ratio);resize()}else if(fps<20&&S.set.q!=='low'){S.set.q=S.set.q==='high'?'med':'low';save();app.setQuality();ui.toast('Снизили графику, чтобы игра шла плавно. Вернуть можно в настройках',4)}};
 const resize=()=>{W=innerWidth;Hh=innerHeight;rd.setSize(W,Hh,false);cam.aspect=W/Hh;view()};addEventListener('resize',resize);
 // Панель кода закрывает часть экрана, поэтому сдвигаем дрон в центр свободной части.
 const view=()=>{const e=$('#code'),r=e.getBoundingClientRect();if(e.hidden)cam.clearViewOffset();else W>760?cam.setViewOffset(W,Hh,-r.width/2,0,W,Hh):cam.setViewOffset(W,Hh,0,r.height/2,W,Hh);cam.updateProjectionMatrix()};
 const hud=on=>{$('#code').hidden=true;$('#hud').classList.remove('code');view();$('#hud').hidden=!on;$('#hud').classList.remove('dim');$('#over').hidden=true;$('#ui').hidden=on;$('#sticks').hidden=!on||!matchMedia('(pointer:coarse)').matches};
 const dropShow=()=>{if(show){show.dispose();show=null}};
 let globe=null;const gnd=ground,near0=cam.near;
 const app={w,hangar,get P(){return P},get globe(){return globe},get earth(){return E},
  setQuality(){w.quality(S.set.q);ratio=top();rd.setPixelRatio(ratio);resize()},
  menuScene(){stopAll();cam.near=near0;cam.updateProjectionMatrix();hud(false);hangar.clear();if(state!=='menu'||!show||show.id!==S.sel){dropShow();const d=DRONES.find(d=>d.id===S.sel);show=buildDrone(d,paintOf(d));show.id=S.sel;scene.add(show.g);if(w.weather!=='clear')w.setWeather('clear');w.setTime(17.2,true);w.wind.set(1.6,1)}state='menu'},
  hangarScene(d,dirty){stopAll();hud(false);dropShow();state='hangar';if(!hangar.m||hangar.d!==d||hangar.dirty!==dirty||!hangar.work)hangar.show(d,dirty);hangar.dirty=dirty},
  globeScene(){stopAll();hud(false);dropShow();hangar.clear();if(!globe)globe=new Globe();globe.load();state='globe'},
  earth3(spot){dropShow();hangar.clear();stopAll();if(!E){E=new Earth(rd,R,{toast:(...a)=>ui.toast(...a)});}E.scene.environment=scene.environment;E.scene.environmentIntensity=.6;P=E;cam.near=.6;state='fly';paused=false;hud(true);app.last=['earth',spot];cm=0;E.freeCam=false;zoom=1;keys.clear();acc=0;E.setTime(app.last2===spot?E.hour:10);app.last2=spot;E.start(spot);$('#credit').hidden=false;$('#load2').hidden=false;$('#load2').textContent='Летим: '+spot.n+'…';E.onReady=()=>{$('#load2').hidden=true;intro=RM||navigator.webdriver?0:1;const p=E.f.pos;eye.set(p.x+260,p.y+420,p.z+420);at.copy(p);ui.toast(E.city?E.city.fake?'Карта города недоступна, дома придуманы игрой':'Дома и улицы стоят как в жизни. Фасады, деревья и машины придуманы игрой':'Рельеф и снимки настоящие. Деревья расставлены приблизительно',5)};camLabel()},
  fly(mode,o){if(mode==='earth')return app.earth3(o);dropShow();stopAll();P=G;cam.near=near0;hangar.clear();state='fly';paused=false;hud(true);app.last=[mode,o];cm=mode==='targets'?1:0;G.freeCam=false;G.start(mode,o);intro=RM||navigator.webdriver?0:1;zoom=mode==='code'?2.2:1;camLabel();keys.clear();acc=0;if(mode==='code'){$('#code').hidden=false;$('#hud').classList.add('code');$('#sticks').hidden=true;ui.codeUI(o.i);view()}
   const p=G.f.pos;eye.set(p.x+38,p.y+34,p.z+46);at.copy(p);if(mode==='free')ui.toast('Ищите жёлтые детали и старые дроны. V меняет камеру, Esc открывает погоду',5);else if(mode==='level'||mode==='course')ui.toast(coarse&&G.L.it||G.L.i,5);else if(mode==='targets')ui.toast('Осматривайтесь мышью или пальцем, чтобы навести прицел',4)},
  again(){app.fly(...app.last)},leave(s){hud(false);state='';paused=false;stopAll();$('#toast').hidden=true;save();ui.go(s)},
  pause(v){if(state!=='fly'||P.over)return;save();paused=v;$('#over').hidden=!v;$('#hud').classList.toggle('dim',v);if(v){ui.pauseUI();$('#over h1').focus({preventScroll:true})}},
  nextCam(){const fr4=P.mode==='free'||P.mode==='earth';cm=(cm+1)%(fr4?4:3);P.freeCam=cm===3;cineT=9;if(cm===3){fc.yaw=P.f.yaw;fc.pitch=-.1}camLabel();ui.toast(CAMS[cm],1.2)},
  photo(){S.stat.photos++;const hr=P===E?E.hour:w.hour;if(hr>20||hr<5)S.stat.night++;ach();shot(.016);cv.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='drone-islands-'+Date.now()+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);ui.toast('Фото сохранено в загрузки',2)})}};
 const coarse=matchMedia('(pointer:coarse)').matches,ach=()=>{const n=newAch();if(n.length)ui.toast('Достижение: '+n.map(a=>a[1]).join(', ')+'. +'+n.length*50+' монет',4)},stopAll=()=>{G.stop();if(E)E.stop();$('#credit').hidden=$('#load2').hidden=true};
 const camLabel=()=>{$('#cambtn').textContent='Камера: '+CAMS[cm].toLowerCase();$('#ret').hidden=!(G.mode==='targets')};
 const G=new Game(w,R,phys,scene,{toast:(...a)=>ui.toast(...a),code:(...a)=>ui.codeMsg(...a),done:r=>setTimeout(()=>{if(state==='fly'){ui.done(r);ach()}},navigator.webdriver?0:500)});app.G=G;let P=G,E=null;const ui=makeUI(app);app.setQuality();
 /* управление */
 const keys=new Set(),stick={l:[0,0],r:[0,0]};
 addEventListener('keydown',e=>{if(e.target.matches('input,textarea')||G.mode==='code'&&e.code==='Space')return;if(state==='fly'){if(e.code==='Escape'){app.pause(!paused);return}if(paused||P.over)return;if(e.code==='KeyV'&&!e.repeat)app.nextCam();if(e.code==='KeyP'&&!e.repeat)app.photo();if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();if(document.activeElement!==document.body)document.activeElement.blur()}initAudio();keys.add(e.code)}else if(e.code==='Escape'&&ui.screen!=='menu')ui.act.menu()});
 addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();if(state==='fly'&&!navigator.webdriver)app.pause(true)});
 const ax=(p,n)=>(p.some(k=>keys.has(k))?1:0)-(n.some(k=>keys.has(k))?1:0);
 const readInput=()=>{const i=P.input;i.f=ax(['KeyW','ArrowUp'],['KeyS','ArrowDown'])||stick.r[1];i.s=ax(['KeyE'],['KeyQ'])||stick.r[0];i.y=ax(['KeyD','ArrowRight'],['KeyA','ArrowLeft'])||stick.l[0];i.u=ax(['Space'],['KeyC','ShiftLeft'])||stick.l[1]};
 for(const k of['l','r']){const el=$('#s'+k),kn=el.firstElementChild;let id=null;const mv=e=>{if(e.pointerId!==id)return;const r=el.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/m,y=-(e.clientY-r.top-m)/m;const n=Math.max(1,Math.hypot(x,y));x/=n;y/=n;const dz=v=>Math.abs(v)<.16?0:v;stick[k]=[dz(x),dz(y)];kn.style.transform='translate('+x*m*.6+'px,'+-y*m*.6+'px)'},up=e=>{if(e.pointerId!==id)return;id=null;stick[k]=[0,0];kn.style.transform=''};el.addEventListener('pointerdown',e=>{id=e.pointerId;el.setPointerCapture(id);initAudio();mv(e)});el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
 let drag=null;
 cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};cv.setPointerCapture(e.pointerId);if(state==='hangar'){hangar.hold=true;brush(e,true)}if(state==='globe'){globe.hold=true;drag.m=0}});
 const brush=(e,down)=>{if(!hangar.work)return false;const h=hangar.touch(e.clientX/W,e.clientY/Hh);if(!h)return false;if(h.dirt){drag.brush=true;ui.cleaned()}else if(down&&h.node!==undefined)ui.scan(h.node);return true};
 cv.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(state==='hangar'){if(brush(e)||drag.brush)return;hangar.a-=dx*.008;hangar.e=cl(hangar.e+dy*.006,-.12,1.2);return}
  if(state==='globe'){globe.to=null;const q=.13*(globe.dist-1);drag.m+=Math.abs(dx)+Math.abs(dy);globe.lon-=dx*q;globe.lat=cl(globe.lat+dy*q,-80,80);return}
  const G=P,k=.0042*S.set.sens;if(cm===3){fc.yaw-=dx*k;fc.pitch=cl(fc.pitch-dy*k,-1.5,1.5)}else{const f=cm===1?1:-1;G.look.yaw-=dx*k;G.look.pitch=cl(G.look.pitch-dy*k*f*(cm===1?1:-1),-1.1,1.1)}lookT=0});
 const end=e=>{if(state==='globe'&&drag&&drag.m<7&&e.type==='pointerup'){const c=globe.pick(e.clientX/W,e.clientY/Hh);if(c)ui.country(c.a)}if(globe)globe.hold=false;drag=null;hangar.hold=false};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
 cv.addEventListener('wheel',e=>{e.preventDefault();if(state==='globe'){globe.to=null;globe.dist=cl(globe.dist*(1+e.deltaY*.0008),1.25,5);return}zoom=cl(zoom*(1+e.deltaY*.001),.6,2.6)},{passive:false});
 /* камера */
 function camera(dt){const G=P,far=P.mode==='earth',ground=far?(x,z)=>P.ground(x,z):gnd,f=G.f,p=f.model.g.position,E=k=>1-Math.exp(-dt*k),L=G.look;lookT+=dt;if(lookT>1.6&&!drag&&G.mode!=='targets'){L.yaw*=1-E(2.5);L.pitch*=1-E(2.5)}
  let fov=60,kick=G.shake||0;G.shake=Math.max(0,kick-dt*2.5);
  if(cm===1){cam.rotation.order='YXZ';v1.set(-Math.sin(f.yaw),0,-Math.cos(f.yaw));cam.position.copy(p).addScaledVector(v1,.62);cam.position.y-=.02;cam.rotation.set(f.pitch*.45+L.pitch,f.yaw+L.yaw,f.roll*.7);fov=78;eye.copy(p).addScaledVector(v1,-5);eye.y+=2;at.copy(p)}
  else if(cm===2){cineT+=dt;if(cineT>8||eye.distanceTo(p)>75){cineT=0;const a=f.yaw+Math.PI+(Math.random()-.5)*2,d=11+Math.random()*12;eye.set(p.x+Math.sin(a)*d+f.vel.x*2,0,p.z+Math.cos(a)*d+f.vel.z*2);eye.y=Math.max(ground(eye.x,eye.z)+1.4,p.y-3+Math.random()*7)}at.lerp(p,E(7));cam.position.copy(eye);cam.lookAt(at);fov=cl(900/Math.max(12,eye.distanceTo(p)),22,58)}
  else if(cm===3){cam.rotation.order='YXZ';const i=G.input,s=dt*(keys.has('ShiftLeft')?4:18);v1.set(i.s,0,-i.f).applyEuler(cam.rotation);eye.addScaledVector(v1,s*(far?5:1));eye.y=Math.max(ground(eye.x,eye.z)+.4,eye.y+i.u*s*(far?5:1));fc.yaw-=i.y*dt*1.4;cam.position.copy(eye);cam.rotation.set(fc.pitch,fc.yaw,0)}
  else{const y=f.yaw+L.yaw,pi=.3-L.pitch,d=4.3*zoom*(1+f.speed*.008);v1.set(p.x+Math.sin(y)*Math.cos(pi)*d,p.y+Math.sin(pi)*d+.2,p.z+Math.cos(y)*Math.cos(pi)*d);v1.y=Math.max(v1.y,ground(v1.x,v1.z)+.6);intro=Math.max(0,intro-dt/2.6);eye.lerp(v1,E(intro>0?1+4*(1-intro)**2*3:9));eye.y=Math.max(eye.y,ground(eye.x,eye.z)+.5);v2.copy(p).addScaledVector(f.vel,.06);v2.y+=.55;at.lerp(v2,E(14));cam.position.copy(eye);
   // Камера не прячется внутрь деревьев и домов.
   if((!far||P.city)&&!intro){v1.copy(eye).sub(p);const D=v1.length();v1.divideScalar(D);const h=(far?P.phys:phys).castRay(new R.Ray(p,v1),D+.3,true,undefined,0xffff0003,undefined,f.body);if(h)cam.position.copy(p).addScaledVector(v1,Math.max(1.3,h.timeOfImpact-.35))}
   cam.lookAt(at);if(!RM)cam.rotateZ(f.roll*.22);fov=60+f.speed*.6}
  // Камера живая: чуть дрожит от винтов и ветра, на скорости сильнее.
  if(!RM&&cm<2){const t=performance.now()/1000,k=.0012+f.speed*.00022;cam.rotateX((Math.sin(t*7.3)+Math.sin(t*12.7+1)*.6)*k);cam.rotateY((Math.sin(t*6.1+2)+Math.sin(t*10.9)*.6)*k)}
  if(kick&&!RM){cam.position.x+=(Math.random()-.5)*kick*.25;cam.position.y+=(Math.random()-.5)*kick*.25}
  cam.fov+=(fov-cam.fov)*E(4);cam.updateProjectionMatrix()}
 /* приборы */
 const hv=$('#hv'),els={alt:$('#h-alt'),spd:$('#h-spd'),bat:$('#h-bat'),bb:$('#h-bb'),msg:$('#h-msg'),sub:$('#h-sub'),arr:$('#h-arr'),dist:$('#h-dist'),time:$('#h-time'),nav:$('#h-nav'),warn:$('#h-warn')};
 function drawHud(){const G=P,f=G.f,n=G.sos||G.nav;const ks=G===E?E.K:1;els.alt.textContent=(f.agl*ks).toFixed(f.agl<10&&ks===1?1:0);els.spd.textContent=Math.round(f.speed*3.6*ks);const b=Math.round(f.bat*100);els.bat.textContent=b;els.bb.style.width=b+'%';els.bb.className=b<20?'low':'';els.msg.textContent=G.msg;els.sub.textContent=G.sub;els.time.textContent=G.timer&&G.mode!=='targets'?fmt(G.t):'';els.warn.textContent=G.warn||'';
  els.nav.hidden=!(n&&n.p)||S.set.dif===2&&!G.sos&&n.kind!=='box'&&G.mode==='level'&&n.kind==='ring';if(n&&n.p){v1.copy(n.p).sub(f.pos);const a=Math.atan2(v1.x,-v1.z)+(cm===3?fc.yaw:f.yaw+G.look.yaw);els.arr.style.transform='rotate('+a+'rad)';els.dist.textContent=n.kind==='yaw'?'поверните':Math.round(Math.hypot(v1.x,v1.z))+' м'}
  if(G.mode==='targets')$('#ret').style.setProperty('--p',G.aim||0)}
 const tick=dt=>{if(state!=='fly'||paused)return;P.tick(dt,cam);if(P===E&&E.f)S.stat.km+=E.f.speed*E.K*dt/1000};
 function frame(now){requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1000);last=now;
  if(state==='hangar'){hangar.update(dt,W,Hh,Math.min(440,W*.4));draw(hangar.scene,hangar.cam,{dt});engine(0,0,0,false);return}
  if(state==='globe'){globe.update(dt,W,Hh,Math.min(440,W*.4));rd.render(globe.scene,globe.cam);engine(0,0,0,false);return}
  if(state==='fly'&&P===E&&E.f){if(!paused){readInput();acc+=dt;let n=0;while(acc>=1/60&&n++<6){tick(1/60);acc-=1/60}if(n>6)acc=0;if(E.ready){E.f.draw(dt);camera(dt)}}drawHud();E.update(paused?0:dt,cam);engine(E.f.thr,E.f.speed,0,!paused,cam,E.f.pos);shot(dt);pace(dt);return}
  let focus=v2;
  if(state==='fly'&&G.f){if(!paused){readInput();acc+=dt;let n=0;while(acc>=1/60&&n++<6){tick(1/60);acc-=1/60;if(!G.f)break}if(n>6)acc=0;if(!G.f)return;G.f.draw(dt);camera(dt);if(G.mode==='free'){const h=w.hour+dt/75;hudT+=dt;if(hudT>.5){hudT=0;w.setTime(w.hour+.5/75)}}}
   drawHud();engine(G.f.thr,G.f.speed,G.wind,!paused&&!G.over,cam,G.f.pos);focus=G.f.pos;
   pace(dt)}
  else if(show){const t=now/1000,b=w.pads.base;show.g.position.set(b.x,b.y+3.6+Math.sin(t*.8)*.18,b.z);show.g.rotation.y=2.7+Math.sin(t*.3)*.25;show.tilt.rotation.set(Math.sin(t*.7)*.05,0,Math.cos(t*.6)*.06);show.anim(dt,.9);const a=.35+(RM?0:Math.sin(t*.07)*.3),wide=W>760;cam.fov=46;cam.position.set(b.x+Math.sin(a)*5.6,b.y+3.9,b.z+Math.cos(a)*5.6);v1.set(Math.cos(a),0,-Math.sin(a));v2.copy(show.g.position).addScaledVector(v1,wide?-1.5:0);v2.y+=wide?.1:-1.3;cam.lookAt(v2);cam.updateProjectionMatrix();engine(0,0,1,false)}
  w.update(paused?0:dt,cam,focus);ambient(paused?0:dt,w,cam,ground,state==='fly'?focus:null);shot(dt)}
 $('#load').remove();ui.go('menu');requestAnimationFrame(frame);
 window.DI={G,level,DR:DRONES,get E(){return E},get globe(){return globe},get state(){return state},w,app,ui,cam,S,SITES,hangar,ground,post,info:()=>S.set.q==='low'?rd.info.render:{calls:post.calls},run(n,f){for(let i=0;i<n;i++){f&&f();if(!G.f||G.over)return i;G.tick(1/60,cam)}return n},manual(v){paused=v}};
}
boot().catch(e=>{console.error(e);const l=$('#load');if(l)l.textContent='Игра не запустилась: '+e.message+'. Попробуйте Chrome или Edge и проверьте, что включено аппаратное ускорение.'});

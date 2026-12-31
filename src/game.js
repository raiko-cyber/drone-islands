import * as T from 'three';
import {SITES,LEVELS,COURSE,CODE,CRATES,DRONES,levelStars,deliveryScore} from './data.js';
import {S,save,own,givePart,checkStars,paintOf} from './save.js';
import {Flight,buildDrone} from './drone.js';
import {H,ground} from './world.js';
import {sfx} from './audio.js';
import {parse,Program} from './code.js';
const D2=180/Math.PI,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
/* Полёт в одном из режимов: level, course, delivery, targets, free. ui: toast(текст), done(результат). */
export class Game{
 constructor(w,R,phys,scene,ui){Object.assign(this,{w,R,phys,scene,ui});this.input={f:0,s:0,u:0,y:0};this.look={yaw:0,pitch:0};this.f=null;this.tmp=[];this.cols=[];this.mat=new T.MeshStandardMaterial({color:'#ffb02e',emissive:'#ff8a1e',emissiveIntensity:1.8});this.mat2=new T.MeshStandardMaterial({color:'#5a7f96',emissive:'#2a5f80',emissiveIntensity:.8,transparent:true,opacity:.7});
  this.beam=new T.Mesh(new T.CylinderGeometry(1,1,60,28,1,true).translate(0,30,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{c:{value:new T.Color('#ffb02e')}},vertexShader:'varying float y;void main(){y=position.y/60.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;varying float y;void main(){gl_FragColor=vec4(c,.42*pow(1.-y,1.6));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));this.beam.visible=false;scene.add(this.beam);
  this.mark=new T.Mesh(new T.IcosahedronGeometry(.9,0),this.mat);this.mark.visible=false;scene.add(this.mark)}
 keep(o){this.scene.add(o);this.tmp.push(o);return o}
 stop(){this.tmp.forEach(o=>{o.removeFromParent();o.geometry&&o.geometry.dispose()});this.tmp=[];this.cols.forEach(c=>this.phys.removeCollider(c,true));this.cols=[];if(this.rope){this.phys.removeImpulseJoint(this.rope,true);this.rope=null}if(this.box){this.phys.removeRigidBody(this.box);this.box=null}(this.wrecks||[]).forEach(x=>x.m.dispose());this.wrecks=null;if(this.f){this.f.dispose();this.f=null}this.beam.visible=this.mark.visible=false;this.mode=null;this.nav=null}
 start(mode,o={}){this.stop();const w=this.w;this.mode=mode;this.o=o;this.t=0;this.hits=0;this.over=false;this.msg='';this.sub='';this.timer=false;this.steps=[];this.si=-1;this.wind=0;this.dead=0;this.sos=null;this.cp=null;this.lost=false;this.dif=mode==='code'?1:S.set.dif;this.prog=null;this.wx=0;this.auto=mode==='free';S.stat.flights++;this.look.yaw=this.look.pitch=0;
  const d=DRONES.find(d=>d.id===S.sel);this.f=new Flight(d,paintOf(d),this.R,this.phys,this.scene);this.f.ease=[.78,1,1][this.dif];this.f.onHit=j=>{this.hits++;sfx.hit();this.shake=Math.min(1,j/12);const f=this.f;f.hp=Math.max(0,f.hp-Math.min(.5,j*.03)*[.6,1,1.3][this.dif]);if(f.hp<=0&&!this.over){if(mode==='free'){f.hp=1;f.place(w.pads[this.home]);this.ui.toast('Дрон сильно повреждён. Вернули на базу и починили, находки сохранены',4)}else this.fail('Дрон сильно повреждён.')}else this.ui.toast('Удар! Прочность '+Math.round(f.hp*100)+'%',1.4)};
  let at='base',time=11,weather='clear',yaw=0;
  if(mode==='level'||mode==='course'){const L=this.L=mode==='course'?COURSE:LEVELS[o.i];at=L.at||'base';time=L.time;weather=L.weather||'clear';this.wind=L.wind||0;this.f.bat=L.bat||1;this.steps=[...L.lesson.map(s=>({...s})),...L.test.map(s=>({...s,test:1}))];(L.poles||[]).forEach(p=>this.pole(...p))}
  if(mode==='code'){this.L=CODE[o.i];time=10;this.steps=this.L.steps}
  if(mode==='delivery'){time=o.time||13;weather=o.weather||'clear';this.wind=weather==='wind'?5:0;this.setupBox()}
  if(mode==='targets'){at='range';time=17.5;this.setupTargets()}
  if(mode==='free'){at=o.at||'base';time=o.at||o.keep?w.hour:11;weather=w.weather;this.wind=weather==='wind'?6:weather==='rain'?3:0;this.setupFree();this.timer=false}
  this.wind*=[.5,1,1.35][this.dif];w.setTime(time,true);w.setWeather(weather);this.f.place(w.pads[at],yaw);this.home=at;
  if(mode==='level'||mode==='course'||mode==='code')this.next();else this.refresh()}
 /* --- программирование --- */
 run(src){const a=parse(src);this.start('code',this.o);this.prog=new Program(a,this.f)}
 stepProg(dt){const p=this.prog,l=p.line;try{if(p.step(dt,this.f,this.input))return this.halt('Программа закончилась, а задание ещё не выполнено: «'+this.msg+'». Измените код и запустите снова.')}catch(e){if(!e.line)throw e;return this.halt(e.message,e.line)}if(p.line!==l)this.ui.code('Выполняется строка '+p.line,p.line)}
 halt(why,line){this.prog=null;this.over=true;sfx.bad();this.ui.code(why,line,true)}
 setWind(v){this.wind=v}
 pole(x,z){const y=ground(x,z),m=this.keep(new T.Mesh(new T.CylinderGeometry(.35,.45,12,14),new T.MeshStandardMaterial({color:'#e8eef2',roughness:.5})));m.position.set(x,y+6,z);m.castShadow=true;for(let i=0;i<4;i++){const r=this.keep(new T.Mesh(new T.CylinderGeometry(.43,.43,.7,14),this.mat));r.position.set(x,y+2+i*2.8,z)}this.cols.push(this.phys.createCollider(this.R.ColliderDesc.cylinder(6,.45).setTranslation(x,y+6,z)))}
 /* --- шаги урока --- */
 next(){this.si++;this.cp=this.f.pos.clone();this.cy=this.f.yaw;this.hold=0;(this.rings||[]).forEach(r=>r.m.visible=false);this.rings=null;const s=this.steps[this.si];if(!s)return this.finishLevel();
  if(s.test&&!this.timer){this.timer=true;this.t=0;this.hits=0;if(this.si)this.ui.toast('Практический тест! Время пошло',2.5)}
  if(s.rings){let prev=this.f.pos.clone();this.rings=s.rings.map(([x,z,a])=>{const p=new T.Vector3(x,ground(x,z)+a,z),m=this.keep(new T.Mesh(new T.TorusGeometry([3.6,2.7,2][this.dif],.16,12,48),this.mat2));m.position.copy(p);m.lookAt(prev.x,p.y,prev.z);prev=p;return{p,m}});this.ri=0;this.rings[0].m.material=this.mat}
  this.refresh()}
 // nav: куда ведёт стрелка интерфейса. kind нужен и автопилоту в тесте.
 refresh(){const s=this.steps[this.si],n=this.nav={kind:null,p:null,r:0};this.beam.visible=this.mark.visible=false;if(!s)return;this.msg=s.t;
  const beam=(p,r)=>{this.beam.visible=true;this.beam.position.set(p.x,ground(p.x,p.z)-.5,p.z);this.beam.scale.set(r,1,r)};
  if(s.alt)Object.assign(n,{kind:'alt',a:s.alt});
  if(s.yaw!==undefined){n.kind='yaw';n.a=-s.yaw/D2;n.p=this.f.pos.clone().add(new T.Vector3(-Math.sin(n.a),0,-Math.cos(n.a)).multiplyScalar(26));n.p.y=Math.max(this.f.pos.y,ground(n.p.x,n.p.z)+2);beam(n.p,1.2);this.mark.visible=true;this.mark.position.copy(n.p)}
  if(s.rings)Object.assign(n,{kind:'ring',p:this.rings[this.ri].p,r:[3.3,2.5,1.9][this.dif]});
  if(s.reach||s.hold){const[x,z,a]=s.reach||s.hold;Object.assign(n,{kind:s.hold?'hold':'reach',p:new T.Vector3(x,ground(x,z)+a,z),r:s.r||4.5});beam(n.p,n.r)}
  if(s.land)Object.assign(n,{kind:'land',p:Array.isArray(s.land)?new T.Vector3(s.land[0],ground(...s.land),s.land[1]):this.w.pads[s.land],r:4}),beam(n.p,3.6)}
 stepLevel(dt){const s=this.steps[this.si],f=this.f,n=this.nav;if(!s)return;let inside=false,need=0;this.sub='';
  if(n.kind==='alt'){need=s.h;inside=Math.abs(f.agl-s.alt)<1.2;this.sub='Высота '+f.agl.toFixed(1)+' из '+s.alt+' м'}
  if(n.kind==='yaw'){need=.7;inside=Math.abs(wrap(f.yaw-n.a))<.14}
  if(n.kind==='reach'){need=0;inside=Math.hypot(f.pos.x-n.p.x,f.pos.z-n.p.z)<n.r&&Math.abs(f.pos.y-n.p.y)<16}
  if(n.kind==='hold'){need=s.h;inside=Math.hypot(f.pos.x-n.p.x,f.pos.z-n.p.z)<n.r&&f.agl>1.5}
  if(n.kind==='land'){need=.6;inside=f.grounded&&Math.hypot(f.pos.x-n.p.x,f.pos.z-n.p.z)<4.2}
  if(n.kind==='ring'){this.sub='Кольцо '+(this.ri+1)+' из '+this.rings.length;if(f.pos.distanceTo(n.p)<n.r){sfx.ok();this.cp=f.pos.clone();this.cy=f.yaw;const r=this.rings[this.ri];r.m.visible=false;if(++this.ri>=this.rings.length)return this.next();this.rings[this.ri].m.material=this.mat;this.refresh()}return}
  this.hold=inside?this.hold+dt:Math.max(0,this.hold-dt*2);if(need>1&&this.hold>0)this.sub='Держите: '+Math.max(0,need-this.hold).toFixed(1)+' с';
  if(inside&&this.hold>=need){sfx.ok();this.next()}}
 reward(coins,xp,part){S.coins+=coins;S.xp+=xp;const r={coins,xp};if(part){const p=givePart();if(p)r.part=p}return r}
 end(res){if(this.over)return;this.over=true;this.beam.visible=this.mark.visible=false;save();(res.ok?sfx.win:sfx.bad)();this.ui.done(res)}
 par(p){return Math.round(p*[1.5,1,.7][this.dif])}
 finishLevel(){const t=this.t,hits=this.hits,course=this.mode==='course';
  if(course){const st=levelStars(t,this.par(COURSE.par),hits),b=S.best.course,rec=!b||t<b;if(rec)S.best.course=t;return this.end({ok:true,title:'Полоса пройдена',stars:st,lines:['Время '+fmt(t)+(rec?' — рекорд!':', рекорд '+fmt(b)),'Ударов: '+hits],r:this.reward(b?(rec?40:10):30+st*20,rec?30:10)})}
  if(this.mode==='code'){const i=this.o.i,L=this.L,n=this.prog.n,st=n<=L.best?3:n<=L.best+2?2:1,old=S.prog[i]||0,gain=Math.max(0,st-old);if(gain)S.prog[i]=st;this.prog=null;return this.end({ok:true,title:L.n+': пройдено',stars:st,next:i+1<CODE.length?i+1:null,lines:['Строк в программе: '+n,...(st<3?['Три звезды: уложитесь в '+L.best+' строк']:[])],r:this.reward(old?gain*30+10:40+st*30,old?15:60+st*20)})}
  const i=this.o.i,L=LEVELS[i],par=this.par(L.par),st=levelStars(t,par,hits),old=S.levels[i]||0,gain=Math.max(0,st-old);if(gain)S.levels[i]=st;
  const bk='l'+i,rec=S.best[bk]&&t<S.best[bk]-.5,ex=this.dif===2&&!S.expert[i];if(!S.best[bk]||t<S.best[bk])S.best[bk]=t;if(ex)S.expert[i]=1;
  const r=this.reward((old?gain*30+10:40+st*30)+(rec?20:0)+(ex?60:0),old?15:60+st*20,st===3&&old<3),z=checkStars();if(z)r.drone=z;if(i===LEVELS.length-1&&!S.pass){S.pass=true;r.pass=true}
  this.end({ok:true,title:L.n+': пройдено',stars:st,next:i+1<LEVELS.length?i+1:null,lines:['Время '+fmt(t)+', цель '+fmt(par)+(rec?'. Новый личный рекорд: +20':''),...(ex?['Первое прохождение на «Эксперте»: +60']:[]),'Ударов: '+hits,...(st<3?['Три звезды: уложитесь в цель без ударов']:[])],r})}
 fail(why){if(this.mode==='code')return this.halt(why);const cp=!!this.cp&&this.mode!=='delivery'&&this.mode!=='targets';this.end({ok:false,title:'Не получилось',cp,lines:[why,cp?'Можно продолжить с контрольной точки.':'Можно начать заново. Монеты и награды не пропали.']})}
 resume(){const f=this.f;this.over=false;this.dead=0;f.hp=1;f.bat=Math.max(.5,f.bat);f.place(this.cp.clone().setY(Math.max(this.cp.y,ground(this.cp.x,this.cp.z)+.4)),this.cy);this.refresh()}
 /* --- доставка --- */
 setupBox(){const o=this.o,R=this.R,s=.34+Math.min(.3,o.kg*.06),p=this.w.pads.base;this.box=this.phys.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y+s+.05,p.z-1.7).setLinearDamping(.25).setAngularDamping(1.2).setCanSleep(false).setCcdEnabled(true));
  this.phys.createCollider(R.ColliderDesc.cuboid(s,s,s).setMass(Math.min(2.2,.4+o.kg*.35)).setFriction(1).setCollisionGroups(0x0002fffe),this.box);this.boxS=s;
  const m=this.boxM=this.keep(new T.Mesh(new T.BoxGeometry(s*2,s*2,s*2),new T.MeshStandardMaterial({color:o.frag>.7?'#e6eef5':'#b98a55',roughness:.85})));m.castShadow=true;for(const a of[0,1]){const t=new T.Mesh(new T.BoxGeometry(a?s*2.02:s*.4,s*2.02,a?s*.4:s*2.02),new T.MeshStandardMaterial({color:o.frag>.7?'#ff5a4d':'#e8d7b8',roughness:.6}));m.add(t)}
  this.line=this.keep(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:'#e9f3fa'})));this.line.frustumCulled=false;
  this.tie();this.good=1;this.swing=0;this.rest=0;this.bv=new T.Vector3();
  this.steps=[{t:'Доставьте груз: '+o.n+' → '+SITES[o.to].n+'. Поставьте ящик в центр площадки'}];this.si=0;this.timer=true}
 tie(){this.rope=this.phys.createImpulseJoint(this.R.JointData.rope(2.3,{x:0,y:-.2,z:0},{x:0,y:this.boxS,z:0}),this.f.body,this.box,true);this.line.visible=true;this.f.kg=this.o.kg;this.swing=0}
 stepBox(dt){const b=this.box.translation(),v=this.box.linvel(),o=this.o,f=this.f,to=this.w.pads[o.to];
  const dv=Math.hypot(v.x-this.bv.x,v.y-this.bv.y,v.z-this.bv.z);this.bv.set(v.x,v.y,v.z);const lim=3.4-o.frag*1.5;if(this.t>1.5&&dv>lim){this.good=Math.max(.1,this.good-(dv-lim)*(.05+o.frag*.14));if(dv>lim+1)this.ui.toast('Груз ударился',1)}
  this.boxM.position.set(b.x,b.y,b.z);const q=this.box.rotation();this.boxM.quaternion.set(q.x,q.y,q.z,q.w);
  const d=Math.hypot(b.x-to.x,b.z-to.z);
  if(this.rope){const a=this.line.geometry.attributes.position;a.setXYZ(0,f.pos.x,f.pos.y-.2,f.pos.z);a.setXYZ(1,b.x,b.y+this.boxS*.9,b.z);a.needsUpdate=true;
   const ang=Math.atan2(Math.hypot(b.x-f.pos.x,b.z-f.pos.z),f.pos.y-b.y),hang=f.agl>3;this.swing=hang&&ang>.95?this.swing+dt:Math.max(0,this.swing-dt*.5);
   if(this.swing>.15)this.msg='Груз сильно качается! Сбавьте скорость';else this.msg=this.steps[0].t;
   
   if(this.swing>.75){this.drop();this.good=Math.max(.1,this.good-.1);this.ui.toast('Трос отцепился. Подлетите к ящику сверху, чтобы забрать груз',4)}}
  // Потерянный груз остаётся на месте, его можно подобрать.
  else if(!this.over){this.msg='Заберите груз: зависните прямо над ящиком';if(Math.hypot(b.x-f.pos.x,b.z-f.pos.z)<1.3&&f.pos.y-b.y>.5&&f.pos.y-b.y<2.7&&f.speed<3){this.tie();sfx.ok()}else if(b.y<.15&&H(b.x,b.z)<0)return this.fail('Груз утонул.')}
  this.sub='Сохранность '+Math.round(this.good*100)+'% · вес '+o.kg+' кг';
  const still=Math.hypot(v.x,v.y,v.z)<.6&&b.y-to.y<this.boxS+.5;
  if(d<4.2&&still){this.rest+=dt;if(this.rest>.8){this.drop();const s=deliveryScore(this.t,o.par,this.good,d),perfect=s.total>=90,coins=Math.round(o.pay*(.4+s.total/160))+(perfect?40:0);S.stat.deliv++;if(this.good>.97)S.stat.perfect++;this.end({ok:true,title:perfect?'Идеальная доставка!':'Груз доставлен',stars:s.total>=90?3:s.total>=70?2:1,lines:['Время '+fmt(this.t)+', цель '+fmt(o.par),'Сохранность груза '+Math.round(this.good*100)+'%','До центра '+d.toFixed(1)+' м','Оценка '+s.total+' из 100'],r:this.reward(coins,40+Math.round(s.total/3),perfect&&Math.random()<.35)})}}
  else this.rest=0;
  if(!this.rope&&!this.over){const q=new T.Vector3(b.x,b.y,b.z);Object.assign(this.nav,{kind:'box',p:q,r:1.2});this.beam.visible=true;this.beam.position.set(b.x,b.y-.5,b.z);this.beam.scale.set(1.2,1,1.2);return}
  Object.assign(this.nav,{kind:'drop',p:to,r:4});this.beam.visible=true;this.beam.position.set(to.x,to.y-.5,to.z);this.beam.scale.set(3.6,1,3.6)}
 drop(){if(this.rope){this.phys.removeImpulseJoint(this.rope,true);this.rope=null;this.line.visible=false;this.f.kg=0}}
 /* --- мишени --- */
 setupTargets(){this.score=0;this.left=60;this.aim=0;this.tg=[];const s=SITES.range;for(let i=0;i<10;i++){const m=this.keep(new T.Mesh(new T.IcosahedronGeometry(.75,1),new T.MeshStandardMaterial({color:'#4df0ff',emissive:'#18c8ff',emissiveIntensity:2.2,wireframe:i%2===1})));this.tg.push({m,i});this.moveTarget(this.tg[i],s)}this.msg='Взлетите и держите прицел камеры на огнях';this.steps=[]}
 moveTarget(t){const s=SITES.range,a=Math.random()*6.28,r=12+Math.random()*16;t.c=new T.Vector3(s.x+Math.cos(a)*r,s.y+3+Math.random()*9,s.z+Math.sin(a)*r);t.a=Math.random()*6;t.w=t.i%2?.7+Math.random():0;t.m.position.copy(t.c)}
 stepTargets(dt,cam){if(this.f.agl>1||this.timer)this.timer=true;if(!this.timer)return;this.left-=dt;let best=null,ba=.075;const dir=cam.getWorldDirection(new T.Vector3());
  for(const t of this.tg){t.a+=dt*t.w;t.m.position.set(t.c.x+Math.sin(t.a)*4,t.c.y+Math.sin(t.a*1.7)*1.2,t.c.z+Math.cos(t.a)*4);t.m.rotation.y+=dt;const v=t.m.position.clone().sub(cam.position),a=v.angleTo(dir);if(a<ba+.5/v.length()){ba=a;best=t}}
  if(best&&best===this.on){this.aim+=dt/.45;if(this.aim>=1){this.score+=best.w?15:10;sfx.ok();this.moveTarget(best);this.aim=0;this.on=null}}else{this.on=best;this.aim=0}
  this.sub='Очки '+this.score+' · осталось '+Math.max(0,Math.ceil(this.left))+' с';
  if(this.left<=0){const b=S.best.targets||0,st=this.score>=160?3:this.score>=80?2:1;if(this.score>b)S.best.targets=this.score;this.end({ok:true,title:'Время вышло',stars:st,lines:['Очки: '+this.score+(this.score>b?' — рекорд!':', рекорд '+b),'Движущийся огонь даёт 15, неподвижный 10'],r:this.reward(this.score>b?Math.round((this.score-b)*.6)+10:10,this.score>b?40:10)})}}
 /* --- свободный полёт: находки --- */
 setupFree(){this.f.drain=true;this.cr=CRATES.map(([x,z,a],i)=>{if(S.crates.includes(i))return null;const m=this.keep(new T.Mesh(new T.OctahedronGeometry(.7),new T.MeshStandardMaterial({color:'#ffd35a',emissive:'#ff9d1e',emissiveIntensity:1.6,metalness:.4,roughness:.3})));m.position.set(x,ground(x,z)+a,z);return{m,i}}).filter(Boolean);
  const spots={old:[8,-2],light:[9,8]};this.wrecks=DRONES.filter(d=>d.get.wreck&&!S.found.includes(d.id)&&!S.owned.includes(d.id)).map(d=>{const s=SITES[d.get.wreck],[a,b]=spots[d.get.wreck],m=buildDrone(d,paintOf(d),1);m.g.position.set(s.x+a,H(s.x+a,s.z+b)+.3,s.z+b);m.g.rotation.set(.2,1,.35);m.g.scale.setScalar(1.3);this.scene.add(m.g);return{d,m}});this.steps=[]}
 stepFree(dt){const f=this.f;this.msg='';this.sub='Детали: '+S.crates.length+' из '+CRATES.length+' · Старые дроны: '+S.found.length+' из '+DRONES.filter(d=>d.get.wreck).length;
  for(const c of this.cr){if(!c.m.visible)continue;c.m.rotation.y+=dt*1.5;if(c.m.position.distanceTo(f.pos)<2.4){c.m.visible=false;S.crates.push(c.i);const p=givePart();if(!p)S.coins+=100;save();sfx.win();this.ui.toast(p?(p.open?'Собран дрон «'+p.d.n+'»!':'Деталь для дрона «'+p.d.n+'»: '+p.n+' из 4'):'+100 монет',3)}}
  for(const w of this.wrecks){if(w.got)continue;if(w.m.g.position.distanceTo(f.pos)<5){w.got=true;w.m.g.visible=false;S.found.push(w.d.id);save();sfx.win();this.ui.toast('Найден старый дрон «'+w.d.n+'». Он ждёт вас в мастерской',4)}}}
 /* --- шаг мира --- */
 tick(dt,cam){const f=this.f;if(!f)return;const w=this.w,g=this.wind*(.75+.35*Math.sin(this.t*.9)+.2*Math.sin(this.t*2.3)),a=.6;w.wind.set(Math.cos(a)*(g+1),Math.sin(a)*(g+1));
  if(this.prog&&!this.over)this.stepProg(dt);
  const inp=this.over||this.mode==='code'&&!this.prog||this.freeCam?{f:0,s:0,u:0,y:0}:this.input;
  f.step(dt,inp,{x:Math.cos(a)*g,y:Math.sin(a)*g});this.phys.timestep=dt;this.phys.step();f.after();
  const p=f.pos;if(this.over)return;
  if(this.timer)this.t+=dt;else this.t+=this.mode==='free'?dt:0;
  for(const k in w.pads)if(f.grounded&&p.distanceTo(w.pads[k])<4.4)f.bat=Math.min(1,f.bat+dt*.14);
  const r=Math.hypot(p.x,p.z);if(r>345){const k=(r-345)*.06;f.body.setLinvel({x:f.vel.x-p.x/r*k,y:f.vel.y,z:f.vel.z-p.z/r*k},true);this.warn='Дальше только море. Возвращайтесь'}else this.warn=p.y>190?'Слишком высоко, опуститесь':'';this.sos=null;if(f.bat<.2&&!f.grounded){this.warn='Осталось меньше 20% заряда';if(f.bat<.1){let k0=null,m=1e9;for(const k in w.pads){const q=w.pads[k].distanceTo(p);if(q<m){m=q;k0=k}}this.sos={kind:'land',p:w.pads[k0],r:4};this.warn=f.bat>0?'Заряд на исходе! Ближайшая площадка: '+SITES[k0].n:'Аварийная посадка'}}
  S.stat.km+=f.speed*dt/1000;if(this.mode==='free'&&this.auto&&(this.wx+=dt)>150){this.wx=0;const n={clear:'wind',wind:'rain',rain:'fog',fog:'clear'}[w.weather];w.setWeather(n);this.wind=n==='wind'?6:n==='rain'?3:0;this.ui.toast({wind:'Поднимается ветер',rain:'Начинается дождь',fog:'Опускается туман',clear:'Небо проясняется'}[n],3)}
  if(p.y>195)f.body.setLinvel({x:f.vel.x,y:Math.min(f.vel.y,0),z:f.vel.z},true);
  if(p.y<.45&&H(p.x,p.z)<0||p.y<-3)this.dead+=dt*3;else if(f.off)this.dead+=dt;else if(!f.off)this.dead=0;
  if(this.dead>1){this.dead=0;const wet=p.y<.6,why=wet?'Дрон упал в воду.':'Батарея разрядилась, дрон сел аварийно.';if(this.mode==='free'){this.ui.toast(why+' Вернули на базу, находки сохранены',4);f.bat=1;f.place(w.pads[this.home])}else return this.fail(why)}
  if(this.mode==='level'||this.mode==='course'||this.prog)this.stepLevel(dt);if(this.mode==='delivery')this.stepBox(dt);if(this.mode==='targets')this.stepTargets(dt,cam);if(this.mode==='free')this.stepFree(dt)}
}

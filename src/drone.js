import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const tex=(w,h,f,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;return t};
let TX;
const textures=()=>TX||=(()=>({
 carbon:tex(64,64,(x,n)=>{for(let i=0;i<8;i++)for(let j=0;j<8;j++){const a=(i+j)%4<2,g=x.createLinearGradient(i*8,j*8,i*8+(a?8:0),j*8+(a?0:8));g.addColorStop(0,a?'#23272b':'#0d0f11');g.addColorStop(.5,a?'#4a5157':'#1b1f23');g.addColorStop(1,a?'#23272b':'#0d0f11');x.fillStyle=g;x.fillRect(i*8,j*8,8,8)}},1),
 label:tex(512,256,(x,w,h)=>{x.fillStyle='#15181b';x.fillRect(0,0,w,h);x.fillStyle='#f0b81e';x.fillRect(0,0,w,26);x.fillRect(0,h-14,w,14);x.fillStyle='#f3f3ee';x.font='900 92px Arial';x.fillText('6S',26,126);x.font='700 40px Arial';x.fillText('5200 mAh',170,92);x.font='400 25px Arial';x.fillStyle='#b9bec2';x.fillText('LiPo 22.2V  120C',172,128);x.font='400 17px Arial';for(let i=0;i<3;i++)x.fillText('Не прокалывать. Не нагревать выше 60 °C.',28,168+i*22)}),
 pcb:tex(256,256,(x,n)=>{x.fillStyle='#10241c';x.fillRect(0,0,n,n);x.strokeStyle='#2f6a4c';x.lineWidth=2;for(let i=0;i<46;i++){let a=(i*53)%n,b=(i*97)%n;x.beginPath();x.moveTo(a,b);x.lineTo(a+30,b);x.lineTo(a+46,b+16);x.stroke();x.fillStyle='#d8c07a';x.fillRect(a-3,b-3,6,6)}for(const[a,b,w,h]of[[88,88,78,78],[22,30,40,34],[190,40,36,52],[30,180,52,34],[180,184,44,44]]){x.fillStyle='#08090a';x.fillRect(a,b,w,h);x.fillStyle='#9aa0a4';for(let k=4;k<w;k+=8){x.fillRect(a+k,b-5,3,5);x.fillRect(a+k,b+h,3,5)}}}),
 // Вращающийся винт глаз видит как полупрозрачный диск с полосами.
 disc:tex(256,256,(x,n)=>{const c=n/2;for(let i=0;i<220;i++){const a=i*.0286*2,k=.35+.65*Math.abs(Math.sin(a*1.5+.4))**3;x.strokeStyle='rgba(120,126,132,'+(.03+.13*k)+')';x.lineWidth=5;x.beginPath();x.moveTo(c+Math.cos(a)*12,c+Math.sin(a)*12);x.lineTo(c+Math.cos(a)*(c-3),c+Math.sin(a)*(c-3));x.stroke()}x.strokeStyle='rgba(235,240,245,.22)';x.lineWidth=2;x.beginPath();x.arc(c,c,c-4,0,7);x.stroke()})}))();
// Лопасть с круткой: у ступицы круче, к концу тоньше и отогнута назад.
const bladeGeo=(R,dir)=>{const N=14,M=6,p=[],ix=[];for(let i=0;i<=N;i++){const u=i/N,r=R*(.07+.93*u),ch=R*(.14+.2*Math.sin(Math.min(1,u*1.35)*Math.PI*.62))*(u>.93?1-(u-.93)*9:1),tw=(.62-.45*u)*dir,sw=-.12*R*u*u*dir;for(let j=0;j<=M;j++){const v=j/M-.5,x=sw+v*ch*Math.cos(tw),y=v*ch*Math.sin(tw)+(.25-v*v)*ch*.22;p.push(x,y,r)}if(i<N)for(let j=0;j<M;j++){const a=i*(M+1)+j,b=a+M+1;ix.push(a,b,a+1,a+1,b,b+1)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g};
// Модель дрона. Нос смотрит в -z. dirty=1 — старый, грязный и без света.
export function buildDrone(d,paint,dirty=0){
 const X=textures(),g=new T.Group(),tilt=new T.Group();g.add(tilt);const S=(o)=>new T.MeshStandardMaterial(o),P=o=>new T.MeshPhysicalMaterial(o);
 const M={body:P({color:paint.c,roughness:.38,metalness:.1,clearcoat:.7,clearcoatRoughness:.22}),carbon:P({map:X.carbon,color:'#cfd4d8',roughness:.42,metalness:.25,clearcoat:.6,clearcoatRoughness:.25}),dark:S({color:'#17191c',roughness:.62,metalness:.15}),rubber:S({color:'#0e0f10',roughness:.95}),metal:S({color:'#b9bfc4',roughness:.3,metalness:1}),steel:S({color:'#5d6266',roughness:.35,metalness:1}),copper:S({color:'#b8622c',roughness:.4,metalness:.9}),accent:S({color:paint.c,roughness:.35,metalness:.75}),label:S({map:X.label,roughness:.42}),pcb:S({map:X.pcb,roughness:.5,metalness:.1}),yellow:S({color:'#f0b01a',roughness:.5}),red:S({color:'#b3160f',roughness:.45}),white:S({color:'#dcdcd6',roughness:.55}),lens:P({color:'#05070d',roughness:.02,metalness:.4,clearcoat:1,iridescence:.8,iridescenceIOR:1.6}),led:S({color:'#111',emissive:paint.l,emissiveIntensity:3})};
 const{body,led}=M;if(dirty){for(const k of['body','accent','carbon','label','yellow','metal','dark']){M[k].color.lerp(new T.Color('#6b5138'),.55);M[k].roughness=1;M[k].metalness*=.3;if(M[k].clearcoat)M[k].clearcoat=0}led.emissiveIntensity=0}
 // Мелкие детали складываем в одну сетку на материал: рисуется быстро, сколько бы их ни было.
 const bag={},own=[],Q=new T.Matrix4(),e=new T.Euler(),q=new T.Quaternion(),v=new T.Vector3(),one=new T.Vector3(1,1,1);
 const add=(geo,m,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{geo=geo.index?geo.toNonIndexed():geo;geo.applyMatrix4(Q.compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),one));if(!geo.attributes.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));if(m==='carbon'){const p=geo.attributes.position,n=geo.attributes.normal,u=geo.attributes.uv;for(let i=0;i<p.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));b>a&&b>c?u.setXY(i,p.getX(i)*11,p.getZ(i)*11):a>c?u.setXY(i,p.getZ(i)*11,p.getY(i)*11):u.setXY(i,p.getX(i)*11,p.getY(i)*11)}}(bag[m]||=[]).push(geo)};
 const flush=(to,b=bag)=>{for(const k in b){const o=new T.Mesh(mergeGeometries(b[k]),M[k]);o.castShadow=true;o.receiveShadow=true;to.add(o);own.push(o);delete b[k]}};
 const box=(w,h,l)=>new T.BoxGeometry(w,h,l),rb=(w,h,l,r=.02)=>new RoundedBoxGeometry(w,h,l,3,r),cyl=(a,b,h,n=20)=>new T.CylinderGeometry(a,b,h,n),ball=(r,sx=1,sy=1,sz=1)=>new T.SphereGeometry(r,28,18).scale(sx,sy,sz);
 const wire=(m,r,...p)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(a=>new T.Vector3(...a))),18,r,7),m);
 const bolt=(x,y,z)=>{add(cyl(.0095,.0095,.008,12),'steel',x,y,z);add(cyl(.0045,.0045,.009,6),'dark',x,y+.001,z)};
 const plate=(w,l,h,y,cut=.05)=>{const s=new T.Shape(),a=w/2,b=l/2;s.moveTo(-a+cut,-b);s.lineTo(a-cut,-b);s.lineTo(a,-b+cut);s.lineTo(a*.78,0);s.lineTo(a,b-cut);s.lineTo(a-cut,b);s.lineTo(-a+cut,b);s.lineTo(-a,b-cut);s.lineTo(-a*.78,0);s.lineTo(-a,-b+cut);s.closePath();for(const z of[-.16,.16]){const o=new T.Path();o.absellipse(0,z*l*1.6,w*.17,l*.07,0,Math.PI*2);s.holes.push(o)}add(new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:1}).rotateX(-Math.PI/2).translate(0,y,0),'carbon')};
 const wide=d.body==='cargo'?.34:d.body==='slim'?.2:.25,len=d.body==='cargo'?.66:.62,L=.62+(d.arms-4)*.05,top=.115,pr=d.arms>6?.2:d.arms>4?.24:.29;
 /* рама: две карбоновые пластины на стойках, между ними платы */
 plate(wide+.04,len,.014,-.03);plate(wide,len*.94,.01,top);
 for(const s of[-1,1])for(const z of[-.42,-.14,.14,.42]){const x=s*wide*.4,Z=z*len;add(cyl(.0115,.0115,top+.018,14),'accent',x,(top-.018)/2,Z);bolt(x,top+.016,Z)}
 [0,.034,.066].forEach((y,i)=>{add(rb(.15,.007,.15,.003),'pcb',0,y,.0);for(const a of[-1,1])for(const b of[-1,1])add(cyl(.006,.006,.034,8),i?'white':'steel',a*.062,y+.012,b*.062)});add(box(.05,.012,.05),'dark',0,.078,0);add(box(.036,.016,.022),'white',.05,.075,.055);
 for(let i=0;i<6;i++)wire(['red','dark','yellow','white','red','dark'][i],.0034,[-.045+i*.017,.07,.065],[-.05+i*.019,.095,.12],[-.04+i*.014,.06,.19],[-.03+i*.01,.03,.24]);
 add(rb(.07,.045,.09,.008),'dark',0,.03,len*.33);add(cyl(.018,.018,.02,16),'copper',.045,.02,len*.28,0,0,Math.PI/2);
 /* аккумулятор: наклейка, ремень, жёлтый разъём и силовые провода */
 const bw=d.body==='cargo'?.2:.145,bz=d.body==='delta'||d.body==='pod'?.1:.03,by=top+.075,bl=.34;add(rb(bw,.105,bl,.014),'dark',0,by,bz);{const t=new T.PlaneGeometry(bl*.94,.092);for(const s of[-1,1])add(t.clone(),'label',s*(bw/2+.0012),by,bz,0,s*Math.PI/2);add(new T.PlaneGeometry(bl*.94,bw*.9),'label',0,by+.0537,bz,-Math.PI/2,0,Math.PI/2)}
 for(const z of[-.085,.085]){add(rb(bw+.012,.117,.036,.012),'rubber',0,by,bz+z);add(rb(.05,.008,.04,.003),'body',bw*.12,by+.06,bz+z)}
 wire('red',.0095,[.03,by+.02,bz+bl/2-.01],[.035,by+.04,bz+bl/2+.06],[.05,by-.03,bz+bl/2+.09],[.03,.07,len*.4],[.02,.03,len*.33]);wire('dark',.0095,[-.02,by+.02,bz+bl/2-.01],[-.02,by+.035,bz+bl/2+.065],[0,by-.04,bz+bl/2+.1],[0,.07,len*.41],[-.01,.03,len*.33]);add(rb(.045,.026,.05,.006),'yellow',.03,by-.03,bz+bl/2+.09,.5);wire('white',.004,[-.05,by,bz+bl/2-.01],[-.075,by+.02,bz+bl/2+.04],[-.085,by-.05,bz+bl/2+.02]);
 /* антенны и приёмник спутников */
 for(const s of[-1,1]){wire('rubber',.005,[s*.06,.09,len*.42],[s*.12,.14,len*.52],[s*.19,.27,len*.6]);add(cyl(.0085,.0085,.09,10),'dark',s*.205,.305,len*.615,-.12,0,-s*.38)}add(cyl(.045,.048,.022,28),'dark',0,top+.04,-len*.4);add(cyl(.034,.034,.002,28),'white',0,top+.052,-len*.4);
 /* корпус: у каждой серии свой */
 if(d.body==='pod'){add(new T.SphereGeometry(.16,36,18,0,Math.PI*2,0,Math.PI/2).scale(.86,.85,1.45).translate(0,top+.012,-.13),'body');add(new T.SphereGeometry(.1,28,14,0,Math.PI*2,0,Math.PI/2).scale(.8,.75,1.2).translate(0,top+.065,-.235),'lens');add(rb(.012,.012,.2,.005),'led',0,top+.152,-.08)}
 if(d.body==='slim')for(const s of[-1,1]){add(rb(.012,.1,.5,.005),'body',s*(wide/2+.004),.045,0);add(rb(.006,.014,.44,.003),'led',s*(wide/2+.012),.06,0)}
 if(d.body==='cargo'){for(const s of[-1,1]){add(rb(.04,.12,.6,.014),'body',s*(wide/2+.02),.04,0);add(rb(.008,.026,.36,.004),'led',s*(wide/2+.043),.05,0);add(cyl(.009,.009,.5,10),'metal',s*.13,-.1,0,Math.PI/2)}for(const z of[-.18,0,.18])add(cyl(.007,.007,.26,10),'metal',0,-.1,z,0,0,Math.PI/2)}
 if(d.body==='delta'){const s=new T.Shape();s.moveTo(0,.44);s.lineTo(.15,.02);s.lineTo(.12,-.1);s.lineTo(-.12,-.1);s.lineTo(-.15,.02);s.closePath();add(new T.ExtrudeGeometry(s,{depth:.05,bevelEnabled:true,bevelSize:.02,bevelThickness:.03,bevelSegments:4}).rotateX(-Math.PI/2).translate(0,top+.04,-.02),'body');add(ball(.07,.8,.6,1.7),'lens',0,top+.1,-.17);for(const s of[-1,1]){add(rb(.008,.12,.15,.004),'body',s*.1,top+.09,.29,-.3,0,-s*.25);add(rb(.008,.01,.3,.003),'led',s*.105,top+.1,-.12,0,s*.3)}}
 if(d.body==='ring'){add(new T.TorusGeometry(.17,.032,16,48).rotateX(Math.PI/2),'body',0,top+.01,0);add(new T.TorusGeometry(.17,.006,8,56).rotateX(Math.PI/2),'led',0,top+.043,0)}
 /* лучи, моторы, винты */
 const props=[];
 for(let i=0;i<d.arms;i++){const a=(i+.5)/d.arms*Math.PI*2,x=Math.sin(a)*L,z=-Math.cos(a)*L*(d.arms===4?.86:1),ln=Math.hypot(x,z),ya=Math.atan2(x,z),ux=x/ln,uz=z/ln,at=(r,s,y)=>[ux*r+uz*s,y,uz*r-ux*s];
  const sh=new T.Shape();sh.moveTo(-.044,.06);sh.lineTo(-.027,ln*.45);sh.lineTo(-.03,ln-.08);sh.absarc(0,ln,.062,Math.PI*.85,Math.PI*.15,true);sh.lineTo(.03,ln-.08);sh.lineTo(.027,ln*.45);sh.lineTo(.044,.06);sh.closePath();add(new T.ExtrudeGeometry(sh,{depth:.018,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2}).rotateX(Math.PI/2).translate(0,.006,0),'carbon',0,0,0,0,ya);
  for(const r of[.12,.19]){const p=at(r,0,.013);bolt(...p)}[-1,0,1].forEach((s,k)=>wire(['red','dark','yellow'][k],.0042,at(.09,s*.012,.02),at(ln*.45,s*.012,.0145),at(ln-.075,s*.012,.0145),at(ln-.035,s*.014,.03)));for(const r of[.42,.72])add(rb(.062,.03,.022,.005),'rubber',ux*ln*r,-.002,uz*ln*r,0,ya);
  add(cyl(.05,.054,.012,28),'steel',x,.016,z);add(cyl(.036,.036,.034,20),'dark',x,.038,z);for(let k=0;k<12;k++){const b=k*.5236;add(new T.TorusGeometry(.0085,.0052,6,10),'copper',x+Math.sin(b)*.036,.038,z+Math.cos(b)*.036,0,b)}for(let k=0;k<4;k++){const b=k*1.571+.78;bolt(x+Math.sin(b)*.045,.026,z+Math.cos(b)*.045)}
  add(cyl(.05,.05,.008,24),'led',x,-.02,z);add(cyl(.026,.018,.05,16),'rubber',x,-.045,z);
  if(d.body==='ring'){add(new T.LatheGeometry([[pr+.02,-.045],[pr+.012,0],[pr+.022,.05],[pr+.036,.056],[pr+.042,.03],[pr+.036,-.045],[pr+.02,-.045]].map(([r,y])=>new T.Vector2(r,y)),48),'body',x,.1,z);for(let k=0;k<3;k++)add(rb(.012,.008,pr,.003),'carbon',x+Math.sin(k*2.094+a)*pr/2,.022,z+Math.cos(k*2.094+a)*pr/2,0,k*2.094+a)}
  const p=new T.Group(),dir=i%2?1:-1,own2={};p.position.set(x,.066,z);p.userData.s=dir;
  const put=(geo,m,y=0,ry=0,X0=0,Z0=0)=>{geo=geo.index?geo.toNonIndexed():geo;geo.rotateY(ry).translate(X0,y,Z0);if(!geo.attributes.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));(own2[m]||=[]).push(geo)};
  put(new T.CylinderGeometry(.053,.053,.026,32,1,true),'accent',-.004);put(cyl(.053,.053,.004,32),'steel',.0105);for(let k=0;k<6;k++)put(rb(.012,.007,.036,.003),'accent',.0145,k*1.047,Math.sin(k*1.047)*.03,Math.cos(k*1.047)*.03);put(cyl(.0085,.0085,.05,12),'metal',.03);put(new T.CylinderGeometry(.0165,.0165,.013,6),'accent',.052);put(cyl(.03,.03,.016,20),'dark',.034);for(let k=0;k<3;k++)put(bladeGeo(pr,dir),'blade',.034,k*2.094);
  M.blade||=S({color:dirty?'#4a4036':'#22262a',roughness:.35,side:2,transparent:true});M.blur||=new T.MeshBasicMaterial({map:X.disc,transparent:true,opacity:0,side:2,depthWrite:false});flush(p,own2);
  const disc=new T.Mesh(new T.CircleGeometry(pr,40).rotateX(-Math.PI/2),M.blur);disc.position.y=.036;p.add(disc);own.push(disc);tilt.add(p);props.push(p)}
 /* ноги с мягкими подошвами */
 for(const s of[-1,1]){for(const z of[-.16,.18])wire('carbon',.0105,[s*wide*.42,-.03,z],[s*(wide*.42+.07),-.12,z*1.05],[s*.215,-.228,z*1.1]);add(new T.CapsuleGeometry(.011,.46,4,10).rotateX(Math.PI/2),'carbon',s*.216,-.236,.01);for(const z of[-.2,.22])add(new T.CapsuleGeometry(.018,.06,4,10).rotateX(Math.PI/2),'rubber',s*.216,-.24,z)}
 flush(tilt);
 /* камера в защитной скобе */
 const cam=new T.Group();cam.position.set(0,.02,-len/2-.03);tilt.add(cam);for(const s of[-1,1])add(rb(.007,.125,.12,.003),'carbon',s*.058,.01,.02);add(rb(.095,.085,.075,.01),'dark',0,.01,0,.18);add(cyl(.036,.04,.036,28),'steel',0,.018,-.052,Math.PI/2+.18);add(new T.TorusGeometry(.034,.005,10,32),'accent',0,.0215,-.071,.18);add(ball(.03,1,1,.45),'lens',0,.021,-.069);add(cyl(.0055,.0055,.128,8),'steel',0,.01,0,0,0,Math.PI/2);add(cyl(.006,.006,.004,10),'led',.034,.045,-.041,Math.PI/2);flush(cam);
 let spin=0;const{blade,blur}=M;
 return{g,tilt,cam,body,led,dirty,
  anim(dt,power){spin+=(power-spin)*Math.min(1,dt*4);for(const p of props)p.rotation.y+=p.userData.s*spin*dt*46;blur.opacity=cl(spin*1.5-.2,0,.85);blade.opacity=1-cl((spin-.3)*1.6,0,.88);blade.depthWrite=blade.opacity>.9;if(!dirty)led.emissiveIntensity=2.6+Math.sin(performance.now()/260)*.7},
  paint(c,l){body.color.set(c);M.accent.color.set(c);led.emissive.set(l)},
  dispose(){own.forEach(o=>o.geometry.dispose());Object.values(M).forEach(m=>m.dispose());g.removeFromParent()}};
}
// Физика полёта: твёрдое тело Rapier, скорость тянется к заданной с ограниченным ускорением, поэтому есть инерция.
export class Flight{
 constructor(d,paint,R,phys,scene){Object.assign(this,{d,R,phys});this.ease=1;this.model=buildDrone(d,paint);scene.add(this.model.g);
  this.body=phys.createRigidBody(R.RigidBodyDesc.dynamic().lockRotations().setCanSleep(false).setCcdEnabled(true));
  this.col=phys.createCollider(R.ColliderDesc.cuboid(.5,.26,.5).setMass(4).setFriction(.9).setCollisionGroups(0x0001fffd),this.body);
  this.yaw=0;this.yr=0;this.bat=1;this.kg=0;this.grounded=true;this.off=false;this.hitCd=0;this.hp=1;this.pitch=this.roll=0;this.thr=0;this.speed=0;this.pos=new T.Vector3();this.vel=new T.Vector3();this.agl=0;this.drain=true;this.onHit=null;this.ray=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0})}
 place(p,yaw=0){this.body.setTranslation({x:p.x,y:p.y+.3,z:p.z},true);this.body.setLinvel({x:0,y:0,z:0},true);this.body.setGravityScale(1,true);this.yaw=yaw;this.yr=0;this.off=false;this.pitch=this.roll=0;this.sync()}
 sync(){const p=this.body.translation(),v=this.body.linvel();this.pos.set(p.x,p.y,p.z);this.vel.set(v.x,v.y,v.z);this.speed=Math.hypot(v.x,v.z)}
 step(dt,i,wind){const d=this.d,v=this.body.linvel(),p=this.body.translation();this.hitCd-=dt;
  this.ray.origin={x:p.x,y:p.y,z:p.z};if(this.gf)this.agl=Math.max(0,p.y-this.gf(p.x,p.z)-.26);else{const h=this.phys.castRay(this.ray,200,true,undefined,0xffff0001,undefined,this.body);this.agl=Math.max(0,(h?h.timeOfImpact:p.y)-.26)}
  // Пустая батарея: дрон сам медленно садится, рулить можно в четверть силы.
  if(this.bat<=0){i={f:i.f*.25,s:i.s*.25,y:i.y*.5,u:-1};if(this.agl<.14)this.off=true}
  this.grounded=this.agl<.14&&i.u<=0;
  const load=this.ease/(1+this.kg/d.cargo*.55),idle=this.grounded||this.off;
  this.yr+=((idle?0:-i.y*d.turn)-this.yr)*Math.min(1,dt*6);this.yaw=wrap(this.yaw+this.yr*dt);
  let ax=0,az=0,vy=v.y;const s=Math.sin(this.yaw),c=Math.cos(this.yaw);
  if(!idle){const n=Math.max(1,Math.hypot(i.f,i.s)),f=i.f/n*d.spd*load*(i.f<0?.55:1),r=i.s/n*d.spd*load*.7,k=i.f||i.s?1.5:1.25;
   // Снос: ветер толкает, автопилот гасит его только частично.
   const tx=-s*f+c*r+wind.x*.3,tz=-c*f-s*r+wind.y*.3,A=d.acc*load;ax=(tx-v.x)*k;az=(tz-v.z)*k;const m=Math.hypot(ax,az);if(m>A){ax*=A/m;az*=A/m}
   let uy=i.u*(i.u<0?.26:.36)*d.spd*load;if(uy<0&&this.agl<4)uy=Math.max(uy,-.55-this.agl*.8);
   vy+=cl((uy-v.y)*5,-14,14)*dt;this.body.setGravityScale(0,false)}
  else{this.body.setGravityScale(1,false);if(this.grounded){ax=-v.x*8;az=-v.z*8}}
  this.want={x:v.x+ax*dt,y:vy,z:v.z+az*dt};this.body.setLinvel(this.want,true);
  const af=-(ax*s+az*c),ar=ax*c-az*s,vf=-(v.x*s+v.z*c),vr=v.x*c-v.z*s,e=Math.min(1,dt*7);
  this.pitch+=((idle?0:cl(-(af*.036+vf*.02),-.8,.8))-this.pitch)*e;this.roll+=((idle?0:cl(-(ar*.042+vr*.022)+this.yr*.12*Math.min(1,this.speed/8),-.85,.85))-this.roll)*e;
  this.thr+=((this.off?0:this.grounded?.22:.55+Math.max(0,i.u)*.25+Math.hypot(ax,az)*.012+this.speed*.008)-this.thr)*Math.min(1,dt*5);
  if(this.drain&&!this.grounded&&!this.off)this.bat=Math.max(0,this.bat-dt/d.bat*(.75+this.speed/d.spd*.4+(1-load)*.7))}
 after(){if(this.gf){const p=this.body.translation(),g=this.gf(p.x,p.z)+.26;if(p.y<g){const v=this.body.linvel(),k=Math.max(-v.y,Math.hypot(v.x,v.z)*.5);this.body.setTranslation({x:p.x,y:g,z:p.z},true);this.body.setLinvel({x:v.x*.4,y:Math.max(0,v.y),z:v.z*.4},true);this.want=this.body.linvel();if(k>5&&this.hitCd<=0){this.hitCd=.7;this.onHit&&this.onHit(k)}}}const v=this.body.linvel(),w=this.want,j=Math.hypot(v.x-w.x,v.y-w.y,v.z-w.z);this.sync();let touch=false;if(j>2.2&&this.hitCd<=0)this.phys.contactPairsWith(this.col,()=>{touch=true}); // рывок троса ударом не считается
  if(touch){this.hitCd=.7;this.onHit&&this.onHit(j)}}
 draw(dt){const m=this.model;m.g.position.copy(this.pos);if(!this.grounded&&!this.off)m.g.position.y+=Math.sin(performance.now()/420)*.025;m.g.rotation.y=this.yaw;m.tilt.rotation.set(this.pitch,0,this.roll);m.anim(dt,this.thr*1.6)}
 dispose(){this.model.dispose();this.phys.removeRigidBody(this.body)}
}

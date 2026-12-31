import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {buildDrone} from './drone.js';
import {paintOf} from './save.js';
export const NODES=[['motor','Мотор','Обмотка оборвана, вал не крутится','Новый мотор'],['prop','Пропеллер','Лопасть треснула, дрон будет трясти','Новый пропеллер'],['bat','Аккумулятор','Не держит заряд','Новый аккумулятор'],['cam','Камера','Объектив разбит, картинки нет','Новая камера'],['brain','Контроллер','Не отвечает на команды','Новый контроллер']];
/* Отдельная сцена: витрина дронов и мастерская. */
export class Hangar{
 constructor(renderer){this.scene=new T.Scene();this.scene.background=new T.Color('#16222d');this.scene.fog=new T.Fog('#16222d',7,17);const pm=new T.PMREMGenerator(renderer);this.scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;this.scene.environmentIntensity=.55;
  const fl=new T.Mesh(new T.CircleGeometry(16,60).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#2c3a45',roughness:.35,metalness:.3}));fl.receiveShadow=true;this.scene.add(fl);
  const st=new T.Mesh(new T.CylinderGeometry(1.35,1.5,.22,64),new T.MeshStandardMaterial({color:'#dfe7ec',roughness:.4}));st.position.y=.11;st.receiveShadow=true;this.scene.add(st);this.ring=new T.Mesh(new T.TorusGeometry(1.38,.022,8,80).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:'#38d6ff'}));this.ring.position.y=.225;this.scene.add(this.ring);
  for(let i=0;i<7;i++){const a=(i-3)*.42,m=new T.Mesh(new T.BoxGeometry(.5,6,.4),new T.MeshStandardMaterial({color:'#3a4a56',roughness:.6}));m.position.set(Math.sin(a)*9,3,-Math.cos(a)*9);m.rotation.y=-a;this.scene.add(m);const l=new T.Mesh(new T.BoxGeometry(.06,5,.05),new T.MeshBasicMaterial({color:i%2?'#ffcf8a':'#8fe4ff'}));l.position.set(Math.sin(a)*8.75,2.8,-Math.cos(a)*8.75);l.rotation.y=-a;this.scene.add(l)}
  const k=new T.SpotLight('#fff1dc',70,14,.6,.6);k.position.set(2.5,5,3);k.castShadow=true;k.shadow.mapSize.set(1024,1024);k.shadow.bias=-.0005;this.scene.add(k,k.target);k.target.position.y=.6;const b=new T.SpotLight('#6fc8ff',50,14,.8,.8);b.position.set(-3.5,3,-3);this.scene.add(b,b.target);
  this.cam=new T.PerspectiveCamera(38,1,.05,60);this.a=.6;this.e=.32;this.ray=new T.Raycaster();this.work=null}
 show(d,dirty=0){this.clear();this.d=d;this.m=buildDrone(d,paintOf(d),dirty);this.m.g.position.y=.98;this.m.g.scale.setScalar(1.25);this.scene.add(this.m.g);this.live=dirty?0:.5}
 clear(){if(this.m)this.m.dispose();this.m=null;this.endWork()}
 endWork(){if(this.work){[...this.work.dirt,...this.work.nodes].forEach(o=>o.removeFromParent());this.work=null}}
 startWork(){this.scene.updateMatrixWorld(true);const g=this.m.g,dirt=[],geo=new T.IcosahedronGeometry(.075,2),mt=new T.MeshStandardMaterial({color:'#5a4026',roughness:1}),q=geo.attributes.position;for(let i=0;i<q.count;i++){const k=.75+.5*Math.abs(Math.sin(q.getX(i)*70+q.getZ(i)*90));q.setXYZ(i,q.getX(i)*k,q.getY(i)*k*.6,q.getZ(i)*k)}geo.computeVertexNormals();
  for(let i=0;i<400&&dirt.length<26;i++){const a=i*2.399,u=(i%13)/13*1.1-.1,o=g.position.clone().add(new T.Vector3(Math.cos(a)*(1-u),.35+u,Math.sin(a)*(1-u)).multiplyScalar(2.4)),t=g.position.clone().add(new T.Vector3(Math.sin(i*5)*.55,0,Math.cos(i*3)*.55));this.ray.set(o,t.sub(o).normalize());const h=this.ray.intersectObject(this.m.tilt,true)[0];if(!h)continue;const m=new T.Mesh(geo,mt);m.position.copy(g.worldToLocal(h.point.clone()));m.rotation.set(a,a*2,0);m.castShadow=true;g.add(m);dirt.push(m)}
  const mot=(i,y)=>{const a=(i+.5)/this.d.arms*6.283,L=.62+(this.d.arms-4)*.05;return[Math.sin(a)*L,y,-Math.cos(a)*L*(this.d.arms===4?.86:1)]},pos=[mot(0,.24),mot(this.d.arms>>1,.24),[0,.28,.2],[0,-.02,-.55],[0,.32,-.08]];
  const nodes=pos.map((p,i)=>{const m=new T.Mesh(new T.SphereGeometry(.05,18,12),new T.MeshBasicMaterial({color:'#38d6ff',depthTest:false,transparent:true,opacity:.95}));m.renderOrder=9;m.position.set(...p);m.visible=false;m.userData.i=i;g.add(m);return m});
  const k=[0,1,2,3,4].sort(()=>Math.random()-.5).slice(0,2);this.work={stage:'clean',dirt,total:dirt.length,nodes,bad:new Set(k),seen:new Set(),fixed:new Set()}}
 // Возвращает {dirt:сколько снято} или {node:номер}.
 touch(x,y){if(!this.work)return null;this.ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),this.cam);const W=this.work;
  if(W.stage==='clean'){const h=this.ray.intersectObjects(W.dirt,false)[0];if(!h)return null;return{dirt:this.scrub([h.object,...W.dirt.filter(o=>o!==h.object&&o.getWorldPosition(new T.Vector3()).distanceTo(h.point)<.12)])}}
  if(W.stage==='scan'){let b=null,bd=.16;for(const n of W.nodes){const d=this.ray.ray.distanceToPoint(n.getWorldPosition(new T.Vector3()));if(d<bd){bd=d;b=n}}return b&&{node:b.userData.i}}return null}
 scrub(list){list.forEach(o=>o.removeFromParent());this.work.dirt=this.work.dirt.filter(o=>!list.includes(o));return list.length}
 stage(s){this.work.stage=s;this.work.nodes.forEach(n=>n.visible=s==='scan'||s==='fix')}
 mark(i,c){this.work.nodes[i].material.color.set(c)}
 update(dt,w,h,left){this.cam.aspect=w/h;const wide=w>760;this.cam.setViewOffset(w,h,wide?-left/2:0,wide?0:h*.2,w,h);this.cam.updateProjectionMatrix();if(!this.hold&&!this.work)this.a+=dt*.25;const r=(wide?4.4:5.6);this.cam.position.set(Math.sin(this.a)*Math.cos(this.e)*r,.9+Math.sin(this.e)*r,Math.cos(this.a)*Math.cos(this.e)*r);this.cam.lookAt(0,.95,0);
  if(this.m){this.m.anim(dt,this.live);if(this.live)this.m.g.position.y=1.04+Math.sin(performance.now()/700)*.035}}
}

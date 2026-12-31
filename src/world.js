import * as T from 'three';
import {Water} from 'three/addons/objects/Water.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SITES} from './data.js';
import {surf,clouds,CLOUD,TURF,detailUniforms} from './detail.js';
import {buildLife} from './life.js';
import {leafTex,needleTex,barkTex,birchBarkTex,birchGeo,oakGeo,pineGeo,rockGeo,metric,plasterTex,tileTex,plankTex,facadeTex} from './flora.js';
export const SIZE=640,SEG=320;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),ss=(a,b,v)=>{const t=cl((v-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;
const h2=(x,z)=>{let n=Math.imul(x,374761393)+Math.imul(z,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967295};
const noise=(x,z)=>{const a=Math.floor(x),b=Math.floor(z);let u=x-a,v=z-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(h2(a,b),h2(a+1,b),u),mix(h2(a,b+1),h2(a+1,b+1),u),v)};
export const fbm=(x,z,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,z);x=x*2.03+17;z=z*2.03-9;a*=.5}return s};
const LAKE=[-20,-70],RIVER=[[-20,-70],[30,-10],[110,20],[180,30],[300,70]];
const segDist=(x,z)=>{let d=1e9;for(let i=1;i<RIVER.length;i++){const[a,b]=RIVER[i-1],[c,e]=RIVER[i],t=cl(((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2),0,1);d=Math.min(d,Math.hypot(x-a-t*(c-a),z-b-t*(e-b)))}return d};
function raw(x,z){
 const r=Math.hypot(x,z*1.05),m=ss(292,205,r+70*(fbm(x*.012+5,z*.012,3)-.45));
 let h=-16+m*(20+fbm(x*.014,z*.014)*16);
 const ridge=1-Math.abs(2*fbm(x*.021+40,z*.021,4)-.95);
 h+=m*92*Math.exp(-((x+125)**2+(z+135)**2)/4300)*(.45+.75*ridge);
 h+=m*44*Math.exp(-((x-140)**2+(z+150)**2)/2600)*(.7+.4*ridge);
 const w=fbm(x*.05,z*.05,2)*7;
 h=mix(h,-6,ss(43,31,Math.hypot(x-LAKE[0],z-LAKE[1])+w-3));
 return mix(h,Math.min(h,-3.5),ss(15,7,segDist(x,z)+w-3));
}
for(const s of Object.values(SITES))s.y=Math.max(3.4,raw(s.x,s.z));
export function H(x,z){let h=raw(x,z);for(const k in SITES){const s=SITES[k],d=Math.hypot(x-s.x,z-s.z);if(d<s.r+18)h=mix(h,s.y,ss(s.r+18,s.r,d))}return h}
export const ground=(x,z)=>Math.max(0,H(x,z));
const std=(c,r=.7,m=0,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});

export function buildWorld(scene,renderer,R,phys){
 const time={value:0},fall={value:1},lit={uS:{value:new T.Vector3(0,1,0)},uSC:{value:new T.Color()}},chimneys=[],gold=[],wind={value:new T.Vector2(1,0)},spin=[];
 /* земля */
 const g=new T.PlaneGeometry(SIZE,SIZE,SEG,SEG).rotateX(-Math.PI/2),p=g.attributes.position,col=new Float32Array(p.count*3),c=new T.Color(),c2=new T.Color(),c3=new T.Color();
 for(let i=0;i<p.count;i++)p.setY(i,H(p.getX(i),p.getZ(i)));
 g.computeVertexNormals();
 const tex=new Uint16Array(p.count*4),half=T.DataUtils.toHalfFloat,ctex=new Uint16Array(p.count*4);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=g.attributes.normal.getY(i),f=fbm(x*.03+9,z*.03,3);
  c.set('#53692b').lerp(c2.set('#877d42'),ss(.4,.72,f)*.75).lerp(c2.set('#38501f'),ss(.5,.75,fbm(x*.011,z*.011+30,3))*.7);
  c.lerp(c2.set('#c9b48a'),ss(3.6,1.9,y+f*1.4-.6));c.lerp(c2.set('#69635a').lerp(c3.set('#8a7a66'),ss(.35,.7,fbm(x*.02+y*.05,y*.22+z*.02,3))*.7).multiplyScalar(.75+.5*fbm(x*.09,z*.09+y*.1,3)),Math.max(ss(.86,.7,n),ss(44,62,y)*.8));c.lerp(c2.set('#f3f7fa'),ss(66,78,y+f*12)*ss(.5,.72,n));
  if(y<.3)c.lerp(c2.set('#5b7a6d'),ss(.3,-5,y));
  col.set([c.r,c.g,c.b],i*3);
  let grass=ss(2.6,4,y)*ss(48,38,y)*ss(.8,.9,n);for(const k in SITES){const s=SITES[k];if(Math.hypot(x-s.x,z-s.z)<s.r*.8&&k!=='farm')grass=0}
  tex.set([half(y),half(grass),0,half(1)],i*4);ctex.set([half(c.r),half(c.g),half(c.b),half(1)],i*4);
 }
 g.setAttribute('color',new T.BufferAttribute(col,3));
 // Мелкие детали поверхности видны только вблизи.
 const gm=surf(std('#fff',.95,0,{vertexColors:true}),.16,.42);
 const land=new T.Mesh(g,gm);land.receiveShadow=true;scene.add(land);
 phys.createCollider(R.ColliderDesc.trimesh(new Float32Array(p.array),new Uint32Array(g.index.array)).setFriction(1));
 /* вода */
 const N=256,nd=new Uint8Array(N*N*4),wh=(x,y)=>{let s=0;for(let i=0;i<14;i++){const a=i*2.399,k=1+i%7+(i>6?5:0);s+=Math.sin(2*Math.PI*(Math.round(Math.cos(a)*k)*x+Math.round(Math.sin(a)*k)*y)/N+i*1.7)/k}return s};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=new T.Vector3((wh(x-1,y)-wh(x+1,y))*2.2,(wh(x,y-1)-wh(x,y+1))*2.2,1).normalize();nd.set([v.x*127+128,v.y*127+128,v.z*127+128,255],(y*N+x)*4)}
 const wn=new T.DataTexture(nd,N,N);wn.wrapS=wn.wrapT=T.RepeatWrapping;wn.magFilter=T.LinearFilter;wn.minFilter=T.LinearMipmapLinearFilter;wn.generateMipmaps=true;wn.needsUpdate=true;
 const wg=new T.PlaneGeometry(6000,6000);
 const water=new Water(wg,{textureWidth:512,textureHeight:512,waterNormals:wn,sunDirection:new T.Vector3(),sunColor:0xffffff,waterColor:0x2a8c94,distortionScale:1.6,fog:true});
 water.rotation.x=-Math.PI/2;water.material.uniforms.size.value=5;scene.add(water);
 const flat=new T.Mesh(wg,std('#1c6574',.12,.1,{normalMap:wn,transparent:true,opacity:.9}));wn.repeat.set(1,1);flat.rotation.x=-Math.PI/2;scene.add(flat);
 /* водопад */
 {const u=[-.857,-.514],pts=[],uv=[],idx=[];const n=26;for(let i=0;i<=n;i++){const d=56-i/n*30,x=LAKE[0]+u[0]*d,z=LAKE[1]+u[1]*d;for(const s of[-1,1]){const X=x-u[1]*4.5*s,Z=z+u[0]*4.5*s;pts.push(X-u[0]*.9,Math.max(-.2,H(x,z))+.9,Z-u[1]*.9);uv.push((s+1)/2,i/n)}if(i<n){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}}
  const f=new T.BufferGeometry();f.setAttribute('position',new T.Float32BufferAttribute(pts,3));f.setAttribute('uv',new T.Float32BufferAttribute(uv,2));f.setIndex(idx);
  scene.add(new T.Mesh(f,new T.ShaderMaterial({uniforms:{t:time,b:fall},side:2,transparent:true,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float t,b;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float a=n(vec2(u.x*14.,u.y*9.-t*3.))*.6+n(vec2(u.x*34.,u.y*22.-t*6.))*.4;float e=smoothstep(0.,.16,u.x)*smoothstep(1.,.84,u.x);gl_FragColor=vec4(mix(vec3(.75,1.15,1.3),vec3(2.3),a)*b,e*(.75+a*.25));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'})))}
 /* твёрдые предметы */
 const solid=(geo,mat,x,y,z,o={})=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=o.ry||0;m.castShadow=o.cast!==false;m.receiveShadow=true;scene.add(m);
  if(o.col){const q=new T.Quaternion().setFromEuler(m.rotation);phys.createCollider((o.cyl?R.ColliderDesc.cylinder(o.col[1]/2,o.col[0]):R.ColliderDesc.cuboid(o.col[0]/2,o.col[1]/2,o.col[2]/2)).setTranslation(x,y,z).setRotation(q).setFriction(1))}return m};
 const box=(w,h,d,mat,x,y,z,ry=0,col=true)=>solid(new T.BoxGeometry(w,h,d),mat,x,y,z,{ry,col:col&&[w,h,d]});
 const cyl=(a,b,h,mat,x,y,z,col=true,n=24)=>solid(new T.CylinderGeometry(a,b,h,n),mat,x,y,z,{cyl:1,col:col&&[Math.max(a,b),h]});
 const metricBox=(w,h,d,x,y,z)=>solid(metric(new T.BoxGeometry(w,h,d)),facade,x,y,z,{col:[w,h,d]});
 const white=std('#eef2f4',.5),dark=std('#2b343c',.6,.3),glass=new T.MeshPhysicalMaterial({color:'#7fb9cf',roughness:.06,metalness:.55,envMapIntensity:1.6}),wood=std('#8a6242',.9),rust=std('#7b5137',.95,.2),conc=surf(std('#8f918d',.9),.3,.25),roof=std('#a34e38',.85),facade=std('#fff',.12,.35,{map:facadeTex()}),pane=std('#26343c',.08,.3);
 // Дома собираются по материалам: весь посёлок рисуется за несколько вызовов.
 const lots={wall:std('#fff',.95,0,{map:plasterTex()}),cream:std('#f0d9a8',.95,0,{map:plasterTex()}),sky:std('#a9cbe0',.95,0,{map:plasterTex()}),rose:std('#eeb39c',.95,0,{map:plasterTex()}),barn:std('#8f4030',.9,0,{map:plankTex()}),tile:std('#fff',.85,0,{map:tileTex()}),slate:std('#4a5258',.8,0,{map:plankTex()}),stone:conc,door:std('#6d4a30',.8,0,{map:plankTex()}),trim:white,pane},built={};
 const house=(x,y,z,ry,W,D,h,wall,rf)=>{const m=new T.Matrix4().makeRotationY(ry).setPosition(x,y,z),put=(k,g)=>{g=g.applyMatrix4(m);g.clearGroups();(built[k]||=[]).push(g)},b=(w,h,d,x,y,z)=>metric(new T.BoxGeometry(w,h,d)).translate(x,y,z),rh=D*.36,a=Math.atan2(rh,D/2),len=Math.hypot(rh,D/2)+.55;chimneys.push(new T.Vector3(W*.27,h+rh*.95+.9,-D*.1).applyMatrix4(m));
  put(wall,b(W,h,D,0,h/2,0));put('stone',b(W+.1,.45,D+.1,0,.2,0));put(wall,metric(new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-D/2,0),new T.Vector2(D/2,0),new T.Vector2(0,rh)]),{depth:W,bevelEnabled:false})).rotateY(Math.PI/2).translate(-W/2,h,0));
  for(const s of[0,Math.PI]){put(rf,metric(new T.BoxGeometry(W+.9,.14,len)).translate(0,.07,len/2).rotateX(a).rotateY(s).translate(0,h+rh,0));put('trim',b(W+.92,.2,.08,0,0,0).translate(0,-.02,len).rotateX(a).rotateY(s).translate(0,h+rh,0))}
  put('stone',b(.65,1.7,.65,W*.27,h+rh*.95,-D*.1));put('trim',b(1.35,2.35,.1,0,1.3,D/2));put('door',b(1.1,2.1,.16,0,1.25,D/2));
  const win=(x,y,z,r)=>{for(const[k,w,h,d]of[['trim',1.4,1.4,.1],['pane',1.16,1.16,.15],['trim',.07,1.16,.2],['trim',1.16,.07,.2]])put(k,b(w,h,d,0,0,0).rotateY(r).translate(x,y,z));put('stone',b(1.6,.1,.3,0,-.75,.05).rotateY(r).translate(x,y,z))};
  for(const s of[-1,1]){win(s*W*.31,h*.52,D/2,0);win(s*W*.24,h*.52,-D/2,Math.PI);win(s*W/2,h*.52,0,s*Math.PI/2)}
  phys.createCollider(R.ColliderDesc.cuboid(W/2,h/2,D/2).setTranslation(x,y+h/2,z).setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry)).setFriction(1))};
 const pads={};
 const padTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#39434c';x.fillRect(0,0,256,256);x.strokeStyle='#fff';x.lineWidth=8;x.beginPath();x.arc(128,128,104,0,7);x.stroke();x.strokeStyle='#ffb02e';x.lineWidth=5;x.beginPath();x.arc(128,128,52,0,7);x.stroke();x.fillStyle='#fff';x.font='bold 74px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('D',128,133);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t})();
 const pad=(k,x,z)=>{const y=SITES[k].y;cyl(4,4.3,.4,conc,x,y+.2,z);const t=new T.Mesh(new T.CircleGeometry(3.9,40).rotateX(-Math.PI/2),std('#fff',.8,0,{map:padTex}));t.position.set(x,y+.41,z);t.receiveShadow=true;scene.add(t);const l=new T.Mesh(new T.TorusGeometry(4.1,.07,6,48).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:'#6fe3ff'}));l.position.set(x,y+.42,z);scene.add(l);pads[k]=new T.Vector3(x,y+.4,z)};
 for(const k in SITES)pad(k,SITES[k].x,SITES[k].z);
 const at=k=>[SITES[k].x,SITES[k].y,SITES[k].z];
 {const[x,y,z]=at('base');metricBox(22,5,9,x+2,y+2.5,z+20);box(24,.7,11,white,x+2,y+5.3,z+20);metricBox(9,9,9,x-14,y+4.5,z+19);box(10,.6,10,white,x-14,y+9.2,z+19);cyl(.25,.4,14,white,x+18,y+7,z+14);cyl(2.2,1.2,1.6,glass,x+18,y+14.5,z+14,false);for(let i=0;i<5;i++)box(.3,3.4,.3,white,x-20+i*2,y+1.7,z+6,0,false);box(10,.15,4,std('#1c3550',.25,.7),x-16,y+3.4,z+6,0,false);for(const s of[-1,1])cyl(.12,.12,2.2,white,x+s*7,y+1.1,z+6,false)}
 {const[x,y,z]=at('village');[[-14,-12,.3],[2,-17,0],[16,-10,-.5],[18,8,1.4],[-16,10,.9],[4,18,.1]].forEach(([a,b,r],i)=>{house(x+a,y,z+b,r,6+i%2*1.5,6,3.6,['cream','sky','wall','rose','wall','sky'][i],'tile')})}
 {const[x,y,z]=at('light');cyl(1.8,2.9,17,white,x-8,y+8.5,z);for(const h of[4,9,14])cyl(2.95-h*.066,2.98-h*.06,1.6,roof,x-8,y+h,z,false);cyl(1.6,1.6,2.2,glass,x-8,y+18.1,z);cyl(.2,2.1,1.6,roof,x-8,y+20,z,false);const b=new T.Mesh(new T.ConeGeometry(3,34,20,1,true).translate(0,-17,0).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:'#fff2c4',transparent:true,opacity:.07,depthWrite:false,side:2}));b.position.set(x-8,y+18,z);scene.add(b);spin.push([b,'y',.5])}
 {const[x,y,z]=at('farm');house(x-10,y,z-9,.3,9,6,5,'barn','slate');cyl(1.8,1.8,8,conc,x-2,y+4,z-13);cyl(.1,1.9,1.4,dark,x-2,y+8.7,z-13,false);for(let i=0;i<6;i++)box(14,.5,1,std(i%2?'#c9a63b':'#7da33a',1),x+9,y+.2,z+5+i*2,0,false)}
 {const[x,y,z]=at('obs');cyl(5,5,4,white,x-8,y+2,z-3);solid(new T.SphereGeometry(5,28,14,0,7,0,Math.PI/2),std('#dfe6ea',.35,.5),x-8,y+4,z-3,{cyl:1,col:[3.8,7]});box(.9,3,2,dark,x-5,y+7.3,z-3,0,false)}
 {const[x,y,z]=at('camp');for(const[a,b,r]of[[-7,-5,.4],[7,-6,-.5],[-8,6,2.4]])solid(new T.CylinderGeometry(.05,2.6,2.4,4).rotateY(Math.PI/4),std('#a9713a',.95),x+a,y+1.2,z+b,{ry:r,col:[3,2,3]});for(let i=0;i<5;i++)cyl(.12,.12,1.2,wood,x+7+Math.cos(i*1.26)*.5,y+.4,z+6+Math.sin(i*1.26)*.5,false)}
 {const[x,y,z]=at('old');box(12,4,7,rust,x-9,y+2,z-7,.2);box(13,.5,8,conc,x-9,y+4.2,z-7,.24);cyl(.3,.4,11,rust,x+9,y+5.5,z-7);const d=solid(new T.SphereGeometry(3,20,10,0,7,0,1.1),rust,x+9,y+9,z-7,{});d.material=rust.clone();d.material.side=2;d.rotation.set(2.2,0,.4);for(let i=0;i<7;i++)box(1.4,1,1.2,i%2?rust:conc,x+Math.sin(i*2)*11,y+.4,z+6+Math.cos(i*3)*4,i)}
 {const[x,y,z]=at('range');for(let i=0;i<8;i++){const a=i/8*6.283;box(.5,3,.5,dark,x+Math.cos(a)*24,y+1.5,z+Math.sin(a)*24,a);const l=box(.2,2.4,.56,new T.MeshBasicMaterial({color:'#4df0ff'}),x+Math.cos(a)*23.9,y+1.6,z+Math.sin(a)*23.9,a,false);l.castShadow=false}box(7,3.4,5,dark,x+14,y+1.7,z+14,.7)}
 for(const k in built){const m=new T.Mesh(mergeGeometries(built[k]),lots[k]);m.castShadow=m.receiveShadow=true;scene.add(m)}
 /* парк трасс: тоннель и постоянные кольца */
 const parkRings=[];
 {const[x,y,z]=at('park'),tm=std('#d9e2e8',.45,.3,{side:2});for(let i=0;i<9;i++){const a=solid(new T.TorusGeometry(3.4,.28,8,28,Math.PI),i%2?tm:std('#ff7a3d',.6),x+14,y,z-14+i*3,{});a.castShadow=true}
  for(const s of[-1,1])box(.4,3,26,glass,x+14+s*3.5,y+1.5,z-2);box(7.4,.3,26,white,x+14,y+3.6,z-2);
  for(const[a,b,h]of[[-14,-12,5],[-20,4,8],[-10,16,6],[4,20,10],[2,-20,7]]){const r=new T.Mesh(new T.TorusGeometry(2.6,.14,10,40),new T.MeshStandardMaterial({color:'#38d6ff',emissive:'#1aa0d0',emissiveIntensity:1.6}));r.position.set(x+a,y+h,z+b);r.rotation.y=Math.atan2(a,b)+Math.PI/2;scene.add(r);parkRings.push(r)}}
 /* ветряки */
 for(const[x,z]of[[190,-90],[205,-60],[180,-120]]){const y=H(x,z);if(y<2)continue;cyl(.35,.7,22,white,x,y+11,z);const r=new T.Group();for(let i=0;i<3;i++){const b=new T.Mesh(new T.BoxGeometry(.6,9,.12).translate(0,4.7,0),white);b.rotation.z=i*2.094;b.castShadow=true;r.add(b)}r.position.set(x,y+22,z+.8);scene.add(r);spin.push([r,'z',1.1])}
 /* деревья */
 let seed=7;const rnd=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 const sway=(m,leaf)=>{m.onBeforeCompile=s=>{s.uniforms.uT=time;s.uniforms.uW=wind;s.vertexShader='uniform float uT;uniform vec2 uW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z;transformed.xz+=uW*(.6+.4*sin(uT*1.7+ph)+.12*sin(uT*5.+ph+position.x*3.))*.0055*position.y*position.y;'+(leaf?'transformed+=normal*sin(uT*3.1+ph+position.x*5.+position.y*4.)*.035*(.5+length(uW)*.2);':''));
  // Обе стороны листа освещены одинаково; вдали прозрачность усиливаем, чтобы кроны не редели.
  if(leaf)Object.assign(s.uniforms,lit),s.fragmentShader=('uniform vec3 uS,uSC;\n'+s.fragmentShader).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.1,.6)*uSC*pow(max(0.,dot(-normalize(vViewPosition),normalize(mat3(viewMatrix)*uS))),4.);').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <map_fragment>','#include <map_fragment>\nvec2 lx=fwidth(vMapUv)*512.;diffuseColor.a*=1.+max(0.,log2(max(lx.x,lx.y)))*.28;');else s.vertexShader=s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb/=max(instanceColor.rgb,vec3(.01));');/* оттенок кроны не красит ствол */};m.customProgramCacheKey=()=>leaf?'leaf':'bark';return m};
 const lists=[[],[]];
 for(let i=0;i<5200&&lists[0].length+lists[1].length<1250;i++){const x=(rnd()-.5)*540,z=(rnd()-.5)*540,y=H(x,z);if(y<3.6||y>50||Math.abs(H(x+1.5,z)-y)>1.4||Math.abs(H(x,z+1.5)-y)>1.4)continue;if(fbm(x*.016+70,z*.016,3)<.43+rnd()*.1)continue;let ok=true;for(const k in SITES)if(Math.hypot(x-SITES[k].x,z-SITES[k].z)<SITES[k].r+7)ok=false;
  // Коридор учебных трасс к северу от базы и подходы к полигону остаются свободными.
  if(Math.abs(x)<62&&z>-45&&z<70)ok=ok&&Math.abs(x)>30&&rnd()<.0;if(ok)lists[y>22||rnd()<.4?0:1].push([x,y,z,.8+rnd()*.9,rnd()*6.28])}
 const M=new T.Matrix4(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0);
 const bark=sway(std('#fff',.95,0,{map:barkTex(),vertexColors:true}));
 const lt=leafTex(),mk=(geo,map,wood,n)=>{const im=new T.InstancedMesh(geo,[wood,sway(std('#fff',1,0,{map,envMapIntensity:.6,vertexColors:true,alphaTest:.4,alphaToCoverage:true,side:2}),1)],n);im.count=0;im.castShadow=im.receiveShadow=true;return im};
 const pines=mk(pineGeo(),needleTex(),bark,lists[0].length),oaks=mk(oakGeo(),lt,bark,lists[1].length),birches=mk(birchGeo(),lt,sway(std('#fff',.9,0,{map:birchBarkTex(),vertexColors:true})),lists[1].length);
 lists.forEach((l,k)=>l.forEach(([x,y,z,s,r],i)=>{c.setHSL(.17+rnd()*.12,.3,.82+rnd()*.18);const v=h2(i,77),g=h2(i,5),im=k?v<.36?birches:oaks:pines;if(im===birches)c.multiply(c2.setRGB(1.5,1.4,.9));if(k&&g<.17)gold.push([x,y,z,s]),c.setRGB(...(g<.09?[2.9,1.55,.45]:[3,1,.45]));
  im.setMatrixAt(im.count,M.compose(new T.Vector3(x,y-.15,z),Q.setFromAxisAngle(UP,r),new T.Vector3(s,s*(.9+.25*g),s)));im.setColorAt(im.count++,c);phys.createCollider(R.ColliderDesc.cylinder(2.9*s,.75*s).setTranslation(x,y+2.9*s,z));/* крона: её видит только камера */phys.createCollider(R.ColliderDesc.cylinder(2.4*s,1.8*s).setTranslation(x,y+3.8*s,z).setSensor(true).setCollisionGroups(0x0002ffff))}));
 for(const im of[pines,oaks,birches]){im.computeBoundingSphere();scene.add(im)}
 /* камни */
 {const im=new T.InstancedMesh(rockGeo(),surf(std('#6f6a62',.95),.45,.5),160);let n=0;while(n<160){const x=(rnd()-.5)*520,z=(rnd()-.5)*520,y=H(x,z);if(y<-1||(y>4&&y<30&&rnd()<.8))continue;let ok=!(Math.abs(x)<30&&z>-45&&z<70);for(const k in SITES)if(Math.hypot(x-SITES[k].x,z-SITES[k].z)<SITES[k].r+3)ok=false;if(!ok)continue;const s=.5+rnd()*1.9;im.setMatrixAt(n++,M.compose(new T.Vector3(x,y,z),Q.setFromAxisAngle(UP,rnd()*6),new T.Vector3(s,s*.7,s)));phys.createCollider(R.ColliderDesc.ball(s*.75).setTranslation(x,y,z))}im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();scene.add(im)}
 /* трава: окно 80×80 м вокруг камеры, пучки по три травинки, высота берётся из текстуры */
 const ht=new T.DataTexture(tex,SEG+1,SEG+1,T.RGBAFormat,T.HalfFloatType);ht.magFilter=ht.minFilter=T.LinearFilter;ht.needsUpdate=true;
 const GN=90000,off=new Float32Array(GN*3);for(let i=0;i<GN;i++)off.set([rnd()*80,rnd()*80,rnd()],i*3);
 const bg=new T.InstancedBufferGeometry();{const p=[],ix=[];for(let b=0;b<3;b++){const a=b*2.2+.4,c=Math.cos(a),s=Math.sin(a),h=[1,.78,.62][b],X=c*.07*b,Z=s*.07*b;for(const[w,y]of[[-.017,0],[.017,0],[-.013,.5],[.013,.5],[0,1]]){const l=.2*(b+1)*.6*y*y;p.push(X-s*w+c*l,y*h,Z+c*w+s*l)}const k=b*5;ix.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)}bg.setAttribute('position',new T.Float32BufferAttribute(p,3));bg.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===1?1:0),3));bg.setIndex(ix)}bg.setAttribute('off',new T.InstancedBufferAttribute(off,3));
 const ct=new T.DataTexture(ctex,SEG+1,SEG+1,T.RGBAFormat,T.HalfFloatType);ct.magFilter=ct.minFilter=T.LinearFilter;ct.needsUpdate=true;
 const gu={uK:{value:ct},uH:{value:ht},uC:{value:new T.Vector3()},uT:time,uW:wind,/* ветер от винтов: где дрон и как сильно дует */uDr:{value:new T.Vector4()}};
 // Обычный материал: трава получает тот же свет, тени и туман, что и земля под ней.
 const uvG='p/'+SIZE+'.*'+(SEG/(SEG+1)).toFixed(6)+'+.5',FL='float fk=fract(off.z*7.);float fp=sin(p.x*.13+sin(p.y*.07)*2.)*sin(p.y*.11+sin(p.x*.05)*2.);';
 const blades=fl=>{const m=new T.MeshLambertMaterial({side:2});m.customProgramCacheKey=()=>'blades'+fl;m.onBeforeCompile=s=>{Object.assign(s.uniforms,gu,clouds);detailUniforms(s.uniforms);s.vertexShader='attribute vec3 off;uniform sampler2D uH,uK,uD;uniform vec3 uC;uniform float uT;uniform vec2 uW;uniform vec4 uDr;varying vec3 gk;'+CLOUD+TURF+'\n'+s.vertexShader.replace('#include <begin_vertex>','vec2 p=mod(off.xy-uC.xz+40.,80.)-40.+uC.xz;vec4 h=texture2D(uH,'+uvG+');'+FL+'float d=length(p-uC.xz),s=(.2+off.z*.34)*smoothstep(.6,.95,h.g)*smoothstep(40.,'+(fl?'30.':'14.')+',d)*smoothstep(1.2,3.,length(vec3(p.x,h.r,p.y)-uC))'+(fl?'*step(.12,fp+fk*.2)':'')+',a=off.z*50.;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xz*(1.+d*.05)'+(fl?'*step(.02,s)':'')+';vec2 dv=p-uDr.xz;float dw=uDr.w*exp(-dot(dv,dv)*.09);q+=dv/(length(dv)+.3)*dw*.95*position.y*(1.+.3*sin(uT*27.+p.x*9.+p.y*7.));s*=1.-.35*dw;q+=uW*(sin(uT*2.2+p.x*.25+p.y*.18)*.5+.6)*.04*position.y*position.y;gk='+(fl?'(fp>.45?mix(vec3(.75,.05,.03),vec3(.9,.16,.05),fk):fk<.4?vec3(.88,.88,.82):fk<.7?vec3(.92,.66,.05):vec3(.36,.2,.8))*(normal.y>.95?1.:.8)':'turf(texture2D(uK,'+uvG+').rgb,p,textureLod(uD,p*.0083,2.).rgb,textureLod(uD,p*.0317+.4,2.).rgb,textureLod(uD,p*.0931,2.).rgb)*mix(.6,1.3,position.y)*mix(vec3(.85,.95,.8),vec3(1.2,1.12,.85),fk)')+'*cloudSh(uD,p);vec3 transformed=vec3(p.x+q.x,h.r+position.y*s'+(fl?'+.06*step(.02,s)':'')+'-.03,p.y+q.y);');
  s.fragmentShader='varying vec3 gk;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=gk;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};return m};
 const grass=new T.Mesh(bg,blades(0));grass.receiveShadow=true;
 {const p=[],n=[];for(let i=0;i<6;i++){const a=i*1.047,b=a+.78;p.push(0,1,0,Math.cos(a)*.056,1.04,Math.sin(a)*.056,Math.cos(b)*.056,1.04,Math.sin(b)*.056);n.push(0,1,0,0,1,0,0,1,0)}const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('off',new T.InstancedBufferAttribute(Float32Array.from({length:21000},(_,i)=>h2(i,913)*(i%3===2?1:80)),3));const m=new T.Mesh(g,blades(1));m.frustumCulled=false;m.receiveShadow=true;m.layers.set(1);scene.add(m)}
 grass.frustumCulled=false;grass.layers.set(1);scene.add(grass);
 /* небо, солнце, облака, дождь */
 const sky=new Sky();/* небо чуть темнее, чтобы голубой цвет и облака не выгорали */sky.material.fragmentShader=sky.material.fragmentShader.replace('void main()','uniform float uB,uNi;\nvoid main()').replace('#include <tonemapping_fragment>','gl_FragColor.rgb=gl_FragColor.rgb*uB+uNi*mix(vec3(.05,.085,.19),vec3(.008,.016,.055),smoothstep(0.,.55,direction.y));\n#include <tonemapping_fragment>');sky.scale.setScalar(4500);const su=sky.material.uniforms;su.uB={value:.55};su.uNi={value:0};su.rayleigh.value=1.3;su.mieCoefficient.value=.004;su.mieDirectionalG.value=.8;scene.add(sky);
 const sun=new T.DirectionalLight('#fff',3);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-75,right:75,top:75,bottom:-75,near:1,far:420});sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;scene.add(sun,sun.target);
 const hemi=new T.HemisphereLight('#bfe0ff','#5d6b3f',.5);scene.add(hemi);scene.fog=new T.FogExp2('#bcd5e6',.0016);
 const RN=2200,rp=new Float32Array(RN*6);for(let i=0;i<RN;i++){const x=(rnd()-.5)*50,y=rnd()*30,z=(rnd()-.5)*50;rp.set([x,y,z,x,y+.7,z],i*6)}
 const rain=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(rp,3)),new T.LineBasicMaterial({color:'#cfe4f2',transparent:true,opacity:.35}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 // Круги от капель на воде вокруг камеры.
 const rip=new T.InstancedMesh(new T.RingGeometry(.8,1,18).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#e6f4fb',transparent:true,opacity:.3,depthWrite:false}),160),ripD=Array.from({length:160},()=>[0,0,rnd()]);rip.frustumCulled=false;rip.visible=false;scene.add(rip);
 const life=buildLife({scene,renderer,H,SITES,time,wind,gu,uvG,gold,LAKE,chimneys,falls:new T.Vector3(LAKE[0]-.857*28,.4,LAKE[1]-.514*28)});
 /* птицы: три стаи кружат и разлетаются от дрона */
 const bgeo=new T.BufferGeometry();bgeo.setAttribute('position',new T.Float32BufferAttribute([0,0,-.3,0,0,.3,-.9,0,.05,0,0,-.3,.9,0,.05,0,0,.3],3));bgeo.computeVertexNormals();
 const BN=42,birds=new T.InstancedMesh(bgeo,new T.MeshStandardMaterial({color:'#e8ecef',side:2,roughness:1}),BN);birds.frustumCulled=false;birds.material.onBeforeCompile=s=>{s.uniforms.uT=time;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=abs(position.x)*sin(uT*9.+instanceMatrix[3].x*.2+float(gl_InstanceID))*.55;')};scene.add(birds);
 const fl=[[-20,-60,24],[-150,150,18],[150,40,30]].map(([x,z,r],k)=>({x,z,r,k,a:k*2,s:0})),bd=Array.from({length:BN},(_,i)=>({f:i%3,o:new T.Vector3((rnd()-.5)*16,(rnd()-.5)*6,(rnd()-.5)*16)})),bp=new T.Vector3(),be=new T.Euler();
 const pm=new T.PMREMGenerator(renderer),es=new T.Scene();let env=null,hour=10,weather='clear',envAt=-99;const sd=new T.Vector3(),md=new T.Vector3();let nightK=0;
 function setTime(h,force){hour=((h%24)+24)%24;const el=Math.sin((hour-5)/15*Math.PI),day=ss(-.06,.3,el),a=(hour-12)/12*Math.PI*.9;
  sd.setFromSphericalCoords(1,Math.PI/2-Math.max(-.12,el)*1.05,a+.5);const cloudy=weather==='rain'?.35:weather==='fog'?.6:weather==='wind'?.85:1;
  su.sunPosition.value.copy(sd);su.rayleigh.value=mix(2.4,1.3,ss(0,.5,el));water.material.uniforms.sunDirection.value.copy(sd);
  const night=1-ss(-.1,.05,el);const mt=Math.min(1,((hour-18+24)%24)/12);md.setFromSphericalCoords(1,Math.PI/2-.04-.13*Math.sin(mt*Math.PI),2.5+mt*1.4);nightK=night;su.uNi.value=night*(cloudy===1?1:.5);life.light(sd,md,day,night,el,cloudy===1?1:weather==='wind'?.7:0);
  // Ночью светит луна; высоту света держим выше, чтобы тени не тянулись через весь остров.
  if(night>.5){water.material.uniforms.sunDirection.value.copy(md);sd.copy(md);sd.y=Math.max(sd.y,.5);sd.normalize()}
  sun.color.set('#ff7f3a').lerp(c.set('#ffedcd'),ss(.03,.5,el)).lerp(c.set('#8fb0ff'),night);sun.intensity=Math.max(1.1*night,3*day*cloudy);
  hemi.intensity=.16+.65*night;scene.environmentIntensity=(.34+.04*day)/mix(.5,1,ss(.12,.5,el));
  glass.emissive.set('#ffc472');glass.emissiveIntensity=night*.55;pane.emissive.set('#ffb765');pane.emissiveIntensity=night*1.4;scene.fog.color.setRGB(.035,.06,.14).lerp(c.set('#c08a78'),ss(-.12,.08,el)).lerp(c.set(cloudy<.7?'#a9b6be':'#b9d3e6'),ss(.1,.45,el));
  scene.fog.density=weather==='fog'?.011:weather==='rain'?.0042:mix(.0024,.0015,ss(.05,.4,el));
  [su.cloudCoverage.value,su.cloudDensity.value,su.uB.value]={clear:[.36,.35,.55],wind:[.55,.45,.5],rain:[.95,.8,.27],fog:[.8,.5,.4]}[weather];su.uB.value*=mix(.5,1,ss(.12,.5,el));fall.value=.06+.94*day*cloudy;
  water.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(day*cloudy+night*.6);water.material.uniforms.waterColor.value.set('#2a8c94').multiplyScalar(.06+.94*day);lit.uS.value.copy(sd);lit.uSC.value.copy(sun.color).multiplyScalar(sun.intensity*.42);clouds.uWet.value=weather==='rain'?1:0;clouds.uCl.value.z=(weather==='clear'?.42:weather==='wind'?.45:0)*day;
  if(force||Math.abs(envAt-hour)>.4){envAt=hour;es.add(sky);const n=pm.fromScene(es,0,1,9000);scene.add(sky);if(env)env.dispose();env=n;scene.environment=n.texture}}
 function setWeather(w){weather=w;rain.visible=rip.visible=w==='rain';setTime(hour,true)}
 function quality(q){const hi=q!=='low';water.visible=hi;flat.visible=!hi;grass.visible=true;bg.instanceCount=q==='low'?12000:q==='med'?52000:GN;const s=q==='low'?1024:2048;if(sun.shadow.mapSize.x!==s){sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}}
 function update(dt,cam,focus){time.value+=dt;clouds.uCl.value.x-=dt*(3+wind.value.x*2);clouds.uCl.value.y-=dt*(1+wind.value.y*2);life.update(dt,cam,focus);water.material.uniforms.time.value+=dt*(weather==='rain'||weather==='wind'?.8:.45);wn.offset.x=time.value*.0004;
  gu.uC.value.copy(cam.position);gu.uDr.value.set(focus.x,focus.y,focus.z,cl(1.15-(focus.y-ground(focus.x,focus.z))/7,0,1));su.time.value=time.value*2;
  sun.position.copy(focus).addScaledVector(sd,190);sun.target.position.copy(focus);
  for(const f of fl){f.a+=dt*(.22+f.s*.4);const X=f.x+Math.cos(f.a)*f.r,Z=f.z+Math.sin(f.a)*f.r,Y=ground(X,Z)+17;if(Math.hypot(focus.x-X,focus.y-Y,focus.z-Z)<20)f.s=1;f.s=Math.max(0,f.s-dt*.12);for(let i=f.k;i<BN;i+=3){const o=bd[i].o,q=1+f.s*2.6;birds.setMatrixAt(i,M.makeRotationFromEuler(be.set(0,-f.a+Math.PI,0)).setPosition(bp.set(X+o.x*q,Y+o.y*q+f.s*14+Math.sin(time.value+i)*.8,Z+o.z*q)))}}birds.instanceMatrix.needsUpdate=true;
  for(const[o,a,v]of spin)o.rotation[a]+=v*dt*(a==='z'?.6+wind.value.length()*.2:1);
  if(rain.visible){rain.position.set(cam.position.x,cam.position.y-12-(time.value*26)%14,cam.position.z);for(let i=0;i<160;i++){const r=ripD[i];r[2]+=dt*1.4;if(r[2]>1){r[0]=cam.position.x+(Math.random()-.5)*50;r[1]=cam.position.z+(Math.random()-.5)*50;r[2]=0;if(H(r[0],r[1])>-.3)r[0]=9999}const s=.05+r[2]*.5;rip.setMatrixAt(i,M.makeScale(s,1,s).setPosition(r[0],.06,r[1]))}rip.instanceMatrix.needsUpdate=true}}
 setTime(10,true);
 return{sun:lit.uS.value,sunC:lit.uSC.value,trees:lists,river:RIVER,update,setTime,setWeather,quality,pads,wind:wind.value,solid,parkRings,get hour(){return hour},get weather(){return weather},get night(){return nightK},flock:life.flock,folk:life.folk,gold,life};
}

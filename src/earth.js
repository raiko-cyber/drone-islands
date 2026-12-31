import * as T from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {Water} from 'three/addons/objects/Water.js';
import {feature,mesh as topoMesh} from 'topojson-client';
import {geoCentroid,geoContains,geoArea,geoMercator,geoPath} from 'd3-geo';
import atlas from 'world-atlas/countries-50m.json';
import codes from 'i18n-iso-countries/codes.json';
import ru from 'i18n-iso-countries/langs/ru.json';
import {S,save,paintOf} from './save.js';
import {DRONES} from './data.js';
import {Flight} from './drone.js';
import {fbm} from './world.js';
import {sfx} from './audio.js';
import {detailUniforms,DETAIL} from './detail.js';
import {City} from './city.js';
import {CAPITALS} from './capitals.js';
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),R2=Math.PI/180;
// Снимки: Sentinel-2 cloudless 2016 от EOX, CC BY 4.0. Рельеф: Terrain Tiles на AWS (формат Terrarium).
const IMG=(z,x,y)=>'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/'+z+'/'+y+'/'+x+'.jpg',ELE=(z,x,y)=>'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+x+'/'+y+'.png';
const bitmap=async(u,again=1)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error(r.status);return await createImageBitmap(await r.blob())}catch(e){if(!again||!navigator.onLine)throw e;return bitmap(u,0)}finally{clearTimeout(t)}};
const A2=Object.fromEntries(codes.map(c=>[c[2],c[0]]));
const SHORT={RU:'Россия',CN:'Китай',US:'США',KR:'Южная Корея'},name=a=>{const n=ru.countries[a];return SHORT[a]||(Array.isArray(n)?n[0]:n)};
const ALSO={US:'америка соединенные штаты',AE:'дубай объединенные арабские эмираты',GB:'англия шотландия',KG:'кыргызстан',NL:'голландия',KR:'корея'};
const plain=s=>s.toLowerCase().replaceAll('ё','е');
export const findCountries=q=>COUNTRIES.filter(c=>plain([c.n,ru.countries[c.a],ALSO[c.a]||'',...spotsOf(c.a).slice(0,-1).map(s=>s.n)].flat().join(' ')).includes(plain(q.trim())));
// [страна, место, широта, долгота, вид]
export const SPOTS=[['JP','Гора Фудзи и озеро Кавагути',35.505,138.755],['JP','Токио',35.68,139.76,'city'],['CH','Маттерхорн',46.0,7.70],['CH','Долина Лаутербруннен',46.59,7.908],['NO','Гейрангер-фьорд',62.108,7.13,'',0],['NO','Лофотенские острова',68.13,13.45],['AE','Дубай',25.197,55.274,'city'],['AE','Дюны Лива',23.05,53.78],['KZ','Большое Алматинское озеро',43.06,76.985],['KZ','Чарынский каньон',43.355,79.075],['KZ','Хан-Тенгри',42.23,80.17],['KZ','Алматы',43.24,76.93,'city'],['KZ','Шымкент',42.32,69.59,'city'],['IS','Вулкан Эйяфьядлайёкюдль',63.60,-19.60],['IS','Ландманналёйгар',63.99,-19.06],['US','Гранд-Каньон',36.10,-112.11],['US','Нью-Йорк',40.75,-73.985,'city'],['NP','Эверест',27.96,86.86],['IT','Доломиты',46.42,11.85],['FR','Монблан',45.86,6.87],['NZ','Милфорд-Саунд',-44.64,167.90],['BR','Рио-де-Жанейро',-22.95,-43.17,'city'],['ZA','Столовая гора',-33.95,18.40],['TZ','Килиманджаро',-3.08,37.35],['PE','Мачу-Пикчу',-13.16,-72.545],['TR','Каппадокия',38.64,34.84],['CN','Карстовые горы Яншо',24.78,110.49],['RU','Эльбрус',43.34,42.45],['CA','Банф',51.32,-116.18],['EG','Гиза',29.98,31.14],['GR','Санторини',36.40,25.43]].map(([c,n,lat,lon,k,yaw])=>({c,n,lat,lon,k,yaw}));
export const COUNTRIES=feature(atlas,atlas.objects.countries).features.map(f=>{const a=A2[f.id],n=a&&name(a);if(!n)return null;
 // Точка «центр страны» берётся по самому большому куску суши.
 let g=f.geometry;if(g.type==='MultiPolygon'){let m=-1,b=null;for(const c of g.coordinates){const q={type:'Polygon',coordinates:c},s=geoArea(q);if(s>m){m=s;b=q}}g=b}
 const[lon,lat]=geoCentroid(g);return{a,n,f,lat,lon}}).filter(c=>c&&Math.abs(c.lat)<80).sort((x,y)=>x.n.localeCompare(y.n,'ru'));
export const spotsOf=a=>{const c=COUNTRIES.find(c=>c.a===a);const L=[...CAPITALS.filter(s=>s.c===a&&!SPOTS.some(q=>q.c===a&&q.n===s.n)),...SPOTS.filter(s=>s.c===a)];return[...L.filter(s=>s.k),...L.filter(s=>!s.k),{c:a,n:'Природа в центре страны',lat:c.lat,lon:c.lon}]};
const onS=(lat,lon,r=1)=>new T.Vector3(Math.cos(lat*R2)*Math.sin(lon*R2),Math.sin(lat*R2),Math.cos(lat*R2)*Math.cos(lon*R2)).multiplyScalar(r);
const mercY=lat=>.5-Math.log(Math.tan(Math.PI/4+cl(lat,-85,85)*R2/2))/(2*Math.PI);

// Лёгкая резкость: снимок со спутника сам по себе мягкий.
function sharpen(cv){const w=cv.width,x=cv.getContext('2d'),I=x.getImageData(0,0,w,w),d=I.data,s=new Uint8ClampedArray(d);for(let j=1;j<w-1;j++)for(let i=1;i<w-1;i++){const k=(j*w+i)*4;for(let c=0;c<3;c++){const q=k+c;d[q]=s[q]*2.4-(s[q-4]+s[q+4]+s[q-w*4]+s[q+w*4])*.35}}x.putImageData(I,0,0)}
// Высоты для города: данные z13 ловят крыши домов и дают бугры, поэтому берём сглаженный слой z11 через границы плиток.
const EZ=11,eMemo=new Map();
const eTile=(x,y)=>{const k=x+'/'+y;if(!eMemo.has(k)){if(eMemo.size>40)eMemo.delete(eMemo.keys().next().value);eMemo.set(k,bitmap(ELE(EZ,((x%2**EZ)+2**EZ)%2**EZ,y)).then(b=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0);return g.getImageData(0,0,256,256).data}).catch(()=>{eMemo.delete(k);return null}))}return eMemo.get(k)};
async function smooth(q,x,y,N){const k=2**(EZ-q)*256,X=x*k-.5,Y=y*k-.5,m=new Map(),t=v=>Math.floor(v/256);for(let j=t(Math.floor(Y));j<=t(Math.floor(Y+k)+1);j++)for(let i=t(Math.floor(X));i<=t(Math.floor(X+k)+1);i++)m.set(i+'/'+j,await eTile(i,j));if([...m.values()].some(v=>!v))return null;
 const at=(i,j)=>{const d=m.get(t(i)+'/'+t(j)),o=((j-t(j)*256)*256+i-t(i)*256)*4;return d[o]*256+d[o+1]+d[o+2]/256-32768};return(i,j)=>{const u=X+i/N*k,v=Y+j/N*k,a=Math.floor(u),b=Math.floor(v),f=u-a,g=v-b;return(at(a,b)*(1-f)+at(a+1,b)*f)*(1-g)+(at(a,b+1)*(1-f)+at(a+1,b+1)*f)*g}}
/* Глобус */
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,HOME={lat:51.13,lon:71.43};
// Точка Земли, над которой сейчас солнце в зените (точность около градуса).
export const subsolar=(d=new Date())=>({lat:-23.44*Math.cos((d-Date.UTC(d.getUTCFullYear(),0,1))/864e5*2*Math.PI/365.25+.172),lon:180-(d.getUTCHours()+d.getUTCMinutes()/60)*15});
const CLOUD=`varying vec3 p;uniform vec3 sun;uniform float t,op;float h(vec3 q){q=fract(q*.3183+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 q=p*vec3(3.2,5.,3.2)+9.;q+=1.3*vec3(ns(q+t),ns(q+31.),ns(q+57.-t));float a=0.,k=.5;for(int i=0;i<4;i++){a+=k*ns(q);q=q*2.1+3.7;k*=.5;}a=smoothstep(.47,.72,a);float d=smoothstep(-.12,.3,dot(p,sun));gl_FragColor=vec4(mix(vec3(.05,.07,.12),vec3(1.),d),a*op*mix(.45,.85,d));}`;
export class Globe{
 constructor(){const sc=this.scene=new T.Scene();sc.background=new T.Color('#040a14');this.cam=new T.PerspectiveCamera(40,1,.01,60);this.lat=35;this.lon=60;this.dist=3.4;this.to=null;this.dive=0;
  const g=new T.SphereGeometry(1,128,96),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const lon=(uv.getX(i)-.5)*360,lat=(uv.getY(i)-.5)*180,v=onS(lat,lon);p.setXYZ(i,v.x,v.y,v.z);uv.setY(i,1-mercY(lat))}g.computeVertexNormals();
  const c=this.cv=document.createElement('canvas');this.big=!matchMedia('(pointer:coarse)').matches;const Q=c.width=c.height=this.big?4096:2048;const x=c.getContext('2d');x.fillStyle='#0d3350';x.fillRect(0,0,Q,Q);
  const pr=geoMercator().scale(Q/(2*Math.PI)).translate([Q/2,Q/2]),gp=geoPath(pr,x);x.fillStyle='#5f7f4b';x.beginPath();gp(feature(atlas,atlas.objects.land||atlas.objects.countries));x.fill();
  this.tex=new T.CanvasTexture(c);this.tex.colorSpace=T.SRGBColorSpace;this.tex.anisotropy=8;this.ball=new T.Mesh(g,new T.MeshBasicMaterial({map:this.tex}));sc.add(this.ball);
  sc.add(new T.Mesh(new T.SphereGeometry(1.045,64,48),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec3 n;varying vec3 v;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',fragmentShader:'varying vec3 n;varying vec3 v;void main(){float a=pow(clamp(-dot(n,v)*2.6,0.,1.),2.);gl_FragColor=vec4(.25,.55,1.,a*.75);}'})));
  const bl=[];for(const l of topoMesh(atlas,atlas.objects.countries).coordinates)for(let i=1;i<l.length;i++)bl.push(onS(l[i-1][1],l[i-1][0],1.0012),onS(l[i][1],l[i][0],1.0012));sc.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(bl),new T.LineBasicMaterial({color:'#ffffff',transparent:true,opacity:.28})));
  this.hi=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:'#ffb02e'}));sc.add(this.hi);
  const st=[];for(let i=0;i<1800;i++){const v=new T.Vector3().randomDirection().multiplyScalar(30);st.push(v)}sc.add(new T.Points(new T.BufferGeometry().setFromPoints(st),new T.PointsMaterial({color:'#dfeaff',size:.07})));
  this.pins=SPOTS.map(s=>{const m=new T.Mesh(new T.SphereGeometry(.0085,10,8),new T.MeshBasicMaterial({color:'#ffb02e'}));m.position.copy(onS(s.lat,s.lon,1.006));sc.add(m);return m});
  const sv={value:new T.Vector3()};this.ball.material.onBeforeCompile=s=>{s.uniforms.sun=sv;s.vertexShader='varying vec3 gP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngP=position;');s.fragmentShader='varying vec3 gP;uniform vec3 sun;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat sd=dot(normalize(gP),sun);diffuseColor.rgb*=mix(vec3(.3,.38,.6),mix(vec3(1.25,1.02,.85),vec3(1.3),smoothstep(.05,.4,sd)),smoothstep(-.14,.16,sd));')};this.sv=sv.value;this.setSun();
  // Облака, огни столиц на ночной стороне и дуга перелёта из Астаны.
  this.clouds=new T.Mesh(new T.SphereGeometry(1.016,96,64),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{sun:sv,t:{value:0},op:{value:1}},vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:CLOUD}));sc.add(this.clouds);
  sc.add(new T.Points(new T.BufferGeometry().setFromPoints([...CAPITALS,...SPOTS.filter(s=>s.k)].map(s=>onS(s.lat,s.lon,1.004))),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{sun:sv},vertexShader:'uniform vec3 sun;varying float a;void main(){a=smoothstep(.08,-.12,dot(normalize(position),sun));vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=40./-m.z;}',fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.72,.36,a*pow(max(0.,1.-d),2.));}'})));
  this.arc=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{k:{value:0}},vertexShader:'varying float u;void main(){u=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float u;uniform float k;void main(){if(u>k)discard;float g=exp(-(k-u)*14.);gl_FragColor=vec4(mix(vec3(1.,.62,.12),vec3(1.,.97,.85),g),.8+.2*g);}'}));this.arc.visible=false;this.dot=new T.Mesh(new T.SphereGeometry(.008,16,12),new T.MeshBasicMaterial({color:'#fff6da'}));this.dot.visible=false;sc.add(this.arc,this.dot);this.ray=new T.Raycaster()}
 // Сначала быстрый грубый слой, поверх него чёткий.
 async load(){if(this.loaded)return;this.loaded=true;const x=this.cv.getContext('2d'),Q=this.cv.width,layer=async z=>{const n=2**z,s=Q/n,L=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)L.push([i,j]);L.sort((a,b)=>Math.abs(a[1]-n*.4)-Math.abs(b[1]-n*.4));await Promise.all(Array.from({length:10},async()=>{while(L.length){const[i,j]=L.shift();try{x.drawImage(await bitmap(IMG(z,i,j)),i*s,j*s,s,s);this.dirty=true}catch{this.loaded=false}}}))};await layer(3);if(this.big&&this.loaded)await layer(4)}
 select(c){this.sel=c;const l=[],G=c.f.geometry,P=G.type==='Polygon'?[G.coordinates]:G.coordinates;for(const p of P)for(const r of p)for(let i=1;i<r.length;i++)l.push(onS(r[i-1][1],r[i-1][0],1.003),onS(r[i][1],r[i][0],1.003));this.hi.geometry.dispose();this.hi.geometry=new T.BufferGeometry().setFromPoints(l);this.look(c.lat,c.lon,cl(1.6+Math.sqrt(geoArea(c.f))*1.6,1.7,3));this.route(c)}
 look(lat,lon,d){this.to={lat,lon,d}}
 setSun(){const s=subsolar();this.sv.copy(onS(s.lat,s.lon))}
 // Дуга по кратчайшему пути. Камера сначала показывает весь маршрут, потом подлетает к стране.
 route(c){this.next=null;this.arc.visible=this.dot.visible=false;if(c.a==='KZ')return;const s=spotsOf(c.a)[0],a=onS(HOME.lat,HOME.lon),b=onS(s.lat,s.lon),w=a.angleTo(b),P=[];for(let i=0;i<=64;i++){const u=i/64;P.push(a.clone().multiplyScalar(Math.sin((1-u)*w)).addScaledVector(b,Math.sin(u*w)).divideScalar(Math.sin(w)).multiplyScalar(1.006+Math.sin(u*Math.PI)*.16*w))}
  this.path=new T.CatmullRomCurve3(P);this.arc.geometry.dispose();this.arc.geometry=new T.TubeGeometry(this.path,120,.0028,8);this.arc.visible=this.dot.visible=true;this.fly=RM?1:0;if(!RM){this.next={...this.to,at:.8};const m=P[32].clone().normalize();this.look(Math.asin(m.y)/R2,Math.atan2(m.x,m.z)/R2,2.6+w*.4)}}
 pick(x,y){this.ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),this.cam);const h=this.ray.intersectObject(this.ball)[0];if(!h)return null;const p=h.point.normalize(),ll=[Math.atan2(p.x,p.z)/R2,Math.asin(p.y)/R2];return COUNTRIES.find(c=>geoContains(c.f,ll))||null}
 update(dt,w,h,left){this.up=(this.up||0)+dt;if(this.dirty&&this.up>.7){this.up=0;this.dirty=false;this.tex.needsUpdate=true}if(!this.sel)this.arc.visible=this.dot.visible=false;if(!this.to)this.next=null;
  if(this.arc.visible){this.fly=Math.min(1,this.fly+dt/2.4);const k=this.fly*this.fly*(3-2*this.fly);this.arc.material.uniforms.k.value=k;this.dot.position.copy(this.path.getPointAt(k));if(this.next&&this.fly>this.next.at){this.to=this.next;this.next=null}}
  const cu=this.clouds.material.uniforms;this.clouds.visible=S.set.q!=='low';if(!RM)cu.t.value+=dt*.012;cu.op.value=cl((this.dist-1.35)/1.1,.12,1);if((this.sk=(this.sk||0)+dt)>30){this.sk=0;this.setSun()}
  const e=1-Math.exp(-dt*3.2);if(this.to){const t=this.to;this.lon+=(((t.lon-this.lon+540)%360+360)%360-180)*e;this.lat+=(t.lat-this.lat)*e;this.dist+=(t.d-this.dist)*e}else if(!this.hold&&!this.sel)this.lon+=dt*2.2;
  this.cam.aspect=w/h;const wide=w>760;this.cam.setViewOffset(w,h,wide?-left/2:0,wide?0:h*.2,w,h);const v=onS(this.lat,this.lon,this.dist*(wide?1:1.25));this.cam.position.copy(v);this.cam.lookAt(0,0,0);this.cam.updateProjectionMatrix()}
}

/* Полёт над настоящей местностью. 1 единица = K метров: в горах 5, чтобы за минуты облететь хребет, в городе 1, чтобы дома и улицы были в натуральную величину. */
const Z=13,ZF=10,NR=3;
export class Earth{
 constructor(renderer,R,ui){Object.assign(this,{R,ui,rd:renderer});this.mode='earth';this.scene=new T.Scene();this.phys=new R.World({x:0,y:-9.81,z:0});this.input={f:0,s:0,u:0,y:0};this.look={yaw:0,pitch:0};this.nav=null;this.steps=[];this.over=false;this.timer=false;this.wind=0;this.t=0;
  const sc=this.scene,sky=this.sky=new Sky();sky.scale.setScalar(5000);sky.material.uniforms.cloudCoverage&&(sky.material.uniforms.cloudCoverage.value=0);sky.material.uniforms.rayleigh.value=1.2;sc.add(sky);this.sun=new T.DirectionalLight('#fff2df',4);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);Object.assign(this.sun.shadow.camera,{left:-170,right:170,top:170,bottom:-170,near:1,far:900});this.sun.shadow.bias=-.0006;this.sun.shadow.normalBias=.25;sc.add(this.sun,this.sun.target);this.hemi=new T.HemisphereLight('#cfe4ff','#6a6a50',.9);sc.add(this.hemi);sc.fog=new T.FogExp2('#bcd2e4',.00024);
  this.mask=new T.DataTexture(new Uint8Array(4096*4),64,64);this.mask.needsUpdate=true;this.sd=new T.Vector3();
  this.tree=new T.ConeGeometry(.55,2.6,6).translate(0,1.2,0);this.treeM=new T.MeshStandardMaterial({color:'#fff',roughness:1});
  this.night={value:0};
  const N=128,nd=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const a=x/N*6.283,b=y/N*6.283,v=new T.Vector3(Math.cos(a*3+b*2)*.35+Math.cos(a*7-b*5)*.2,Math.cos(b*4-a)*.35+Math.sin(b*9+a*4)*.2,1.6).normalize();nd.set([v.x*127+128,v.y*127+128,v.z*127+128,255],(y*N+x)*4)}const wn=new T.DataTexture(nd,N,N);wn.wrapS=wn.wrapT=T.RepeatWrapping;wn.magFilter=T.LinearFilter;wn.minFilter=T.LinearMipmapLinearFilter;wn.generateMipmaps=true;wn.needsUpdate=true;
  this.water=new Water(new T.PlaneGeometry(9000,9000),{textureWidth:512,textureHeight:512,waterNormals:wn,sunDirection:new T.Vector3(),sunColor:0xffffff,waterColor:0x1b6275,distortionScale:2,fog:true});this.water.rotation.x=-Math.PI/2;this.water.position.y=.25;this.water.material.uniforms.size.value=2;sc.add(this.water);this.setTime(10)}
 setTime(h){this.hour=((h%24)+24)%24;const el=Math.sin((this.hour-5)/15*Math.PI),day=cl((el+.06)/.36,0,1);this.sd.setFromSphericalCoords(1,Math.PI/2-Math.max(-.12,el)*1.05,(this.hour-12)/12*2.8+.5);this.sky.material.uniforms.sunPosition.value.copy(this.sd);this.water.material.uniforms.sunDirection.value.copy(this.sd);const n=day<.08;if(n)this.sd.set(.4,.7,.3).normalize();this.sun.intensity=n?.4:3.5*day;this.sun.color.set(n?'#8fb0ff':'#ff9a55').lerp(new T.Color('#fff3e0'),n?0:cl(el/.45,0,1));this.hemi.intensity=.2+1.1*day;this.night.value=1-cl(el/.25,0,1);this.scene.fog.color.set('#0c1626').lerp(new T.Color('#e3b08c'),cl((el+.12)/.2,0,1)).lerp(new T.Color('#bfd6e8'),cl((el-.1)/.3,0,1))}
 toTile(x,z,q){const n=2**q;return[(this.mx+x/this.W)*n,(this.my+z/this.W)*n]}
 start(spot,first=true){this.stop();this.spot=spot;const gen=this.gen=(this.gen||0)+1;this.mx=(spot.lon+180)/360;this.my=mercY(spot.lat);this.K=spot.k==='city'?1:5;this.W=40075016*Math.cos(spot.lat*R2)/this.K;this.scene.fog.density=this.K===1?.0004:.00024;this.tiles=new Map();this.data=new Map();this.busy=0;this.fake=0;this.msg=spot.n;this.sub='Загружаем местность…';this.ready=false;this.warn='';this.freeCam=false;this.dead=0;this.look.yaw=this.look.pitch=0;
  const d=DRONES.find(d=>d.id===S.sel);this.f=new Flight({...d,bat:d.bat*3},paintOf(d),this.R,this.phys,this.scene);this.f.gf=(x,z)=>Math.max(.25,this.ground(x,z));this.f.onHit=()=>{sfx.hit();this.shake=.5};this.f.place(new T.Vector3(0,900,0));this.f.bat=1;if(spot.k==='city')this.city=new City(this);
  this.stream();
  const[tx,ty]=this.toTile(0,0,Z),wait=()=>{if(gen!==this.gen||!this.f)return;const X=Math.floor(tx)>>3,Y=Math.floor(ty)>>3,all=[-1,0,1].every(i=>[-1,0,1].every(j=>this.data.has(ZF+'/'+(X+i)+'/'+(Y+j))));if(!this.data.has(Z+'/'+Math.floor(tx)+'/'+Math.floor(ty))||!all){this.stream();return void setTimeout(wait,100)}
   if(this.city&&!this.city.ready){this.stream();this.city.stream(this.f.pos);return void setTimeout(wait,100)}
   // Старт на 40 единиц выше самой высокой точки рядом.
   let m=0;for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)m=Math.max(m,this.ground(i*14,j*14));// Нос дрона смотрит на самую заметную гору вокруг.
   let yaw=0,best=.03;for(let a=0;a<48;a++)for(let r=300;r<4200;r+=150){const A=a/48*Math.PI*2,s=(this.ground(-Math.sin(A)*r,-Math.cos(A)*r)-m-40)/(r+600);if(s>best){best=s;yaw=A}}yaw=spot.yaw??yaw;this.home=new T.Vector3(0,m+40,0);
   // В городе старт прямо над улицей, между домами.
   const st=this.city&&this.city.street();if(st){yaw=st.yaw;this.home.set(st.x,this.ground(st.x,st.z)+9,st.z)}this.f.place(this.home,yaw);this.yaw=yaw;this.ready=true;this.onReady&&this.onReady();
   if(first&&!S.world.includes(spot.c)){S.world.push(spot.c);S.coins+=50;S.xp+=30;save();sfx.win();this.ui.toast('Новая страна в дневнике: +50 монет',3)}};wait()}
 stop(){this.gen=(this.gen||0)+1;this.mask.image.data.fill(0);this.mask.needsUpdate=true;if(this.city){this.city.dispose();this.city=null}if(this.tiles)for(const t of this.tiles.values())this.kill(t);this.tiles=null;this.data=null;if(this.f){this.f.dispose();this.f=null}}
 kill(t){t.dead=true;if(t.m){t.m.removeFromParent();t.m.geometry.dispose();t.m.material.map&&t.m.material.map.dispose();t.m.material.dispose()}(t.ex||[]).forEach(o=>{o.removeFromParent();o.dispose()})}
 // Высота земли в единицах мира с билинейной интерполяцией по сетке плитки.
 ground(x,z){if(!this.data)return 0;for(const q of[Z,ZF]){const[tx,ty]=this.toTile(x,z,q),d=this.data.get(q+'/'+Math.floor(tx)+'/'+Math.floor(ty));if(!d)continue;const N=d.N,u=(tx%1)*N,v=(ty%1)*N,i=Math.min(N-1,u|0),j=Math.min(N-1,v|0),a=u-i,b=v-j,g=(i,j)=>d[j*(N+1)+i];/* те же треугольники, что в сетке, иначе улицы уходят под землю */return Math.max(0,a+b<1?g(i,j)*(1-a-b)+g(i+1,j)*a+g(i,j+1)*b:g(i+1,j+1)*(a+b-1)+g(i,j+1)*(1-a)+g(i+1,j)*(1-b))}return 0}
 stream(){const p=this.f.pos,want=new Set(),gen=this.gen;for(const[q,r]of[[Z,NR],[ZF,1]]){const[tx,ty]=this.toTile(p.x,p.z,q).map(Math.floor);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)want.add([q,tx+i,ty+j,q===ZF?-1:Math.hypot(i,j)].join('/'))}
  const keys=[...want].map(k=>k.split('/').map(Number)).sort((a,b)=>a[3]-b[3]),ids=new Set(keys.map(k=>k.slice(0,3).join('/')));
  for(const[k,t]of this.tiles)if(!ids.has(k)){this.kill(t);this.tiles.delete(k);this.data.delete(k);if(k.startsWith(Z+'/'))this.setMask(t.x,t.y,0)}
  for(const[q,x,y,D]of keys){const k=q+'/'+x+'/'+y,old=this.tiles.get(k);if(this.busy>=8)break;if(y<0||y>=2**q)continue;
   // Плитки рядом с дроном перестраиваем вдвое подробнее.
   if(old){if(q===Z&&D<1.5&&old.m&&!old.hi&&!old.wait){old.wait=true;this.busy++;this.build({q,x,y,hi:true,old,k},gen).catch(e=>console.warn(e)).finally(()=>{if(gen===this.gen)this.busy--})}continue}const t={q,x,y};this.tiles.set(k,t);this.busy++;this.build(t,gen).catch(e=>console.warn(e)).finally(()=>{if(gen===this.gen)this.busy--})}}
 setMask(x,y,v){this.mask.image.data[(((y%64+64)%64)*64+(x%64+64)%64)*4]=v;this.mask.needsUpdate=true}
 async build(t,gen){const{q,x,y}=t,n=2**q,wx=((x%n)+n)%n,hi=t.hi,N=hi?128:64,N1=N+1,[im,el,...sub]=await Promise.all([bitmap(IMG(q,wx,y)).catch(()=>null),bitmap(ELE(q,wx,y)).catch(()=>null),...(hi?[0,1,2,3].map(i=>bitmap(IMG(q+1,wx*2+(i&1),y*2+(i>>1))).catch(()=>null)):[])]);const sm=this.K===1&&q===Z?await smooth(q,x,y,N):null;if(gen!==this.gen||t.dead)return;if(hi&&(t.old.dead||!im||!el)){t.old.rough=true;return}
  const s=this.W/n,ox=(x/n-this.mx)*this.W,oz=(y/n-this.my)*this.W,h=new Float32Array(N1*N1),cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d',{willReadFrequently:true});
  const paint=()=>{c.fillStyle='#75804f';c.fillRect(0,0,256,256);if(im)c.drawImage(im,0,0);return c.getImageData(0,0,256,256).data},px=paint();
  // Вода только там, где и высота около нуля, и снимок синий: на плоских берегах данные высот шумят.
  if(el){c.drawImage(el,0,0);const d=c.getImageData(0,0,256,256).data;for(let j=0;j<N1;j++)for(let i=0;i<N1;i++){const k=(Math.min(255,j*256/N)*256+Math.min(255,i*256/N))*4,e=d[k]*256+d[k+1]+d[k+2]/256-32768,blue=!im||px[k+2]>px[k]+8&&px[k]<95;h[j*N1+i]=(e<=2&&blue||e<-12)&&e>-12000?-3:Math.max(1.1,(sm?sm(i,j):e)/this.K)}paint()}
  else{this.fake++;for(let j=0;j<N1;j++)for(let i=0;i<N1;i++){const X=(x+i/N)*8192/n*1.3,Y=(y+j/N)*8192/n*1.3;h[j*N1+i]=Math.max(.5,(fbm(X,Y,5)-.35)*420)}}
  h.N=N;this.data.set(q+'/'+x+'/'+y,h);
  if(!im&&el)this.fake++;
  // Сетка с юбкой по краям: она закрывает щели между плитками.
  const pos=[],uv=[],idx=[],G=N+3;for(let j=-1;j<N+2;j++)for(let i=-1;i<N+2;i++){const a=cl(i,0,N),b=cl(j,0,N),sk=a!==i||b!==j;pos.push(ox+a/N*s,h[b*N1+a]-(sk?60:0),oz+b/N*s);uv.push(a/N,1-b/N)}
  for(let j=0;j<G-1;j++)for(let i=0;i<G-1;i++){const a=j*G+i;idx.push(a,a+G,a+1,a+1,a+G,a+G+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const nm=new Float32Array(G*G*3),cell=s/N,v=new T.Vector3();for(let j=0;j<G;j++)for(let i=0;i<G;i++){const a=cl(i-1,0,N),b=cl(j-1,0,N),l=Math.max(0,a-1),r=Math.min(N,a+1),u=Math.max(0,b-1),d=Math.min(N,b+1);v.set((h[b*N1+l]-h[b*N1+r])/((r-l)*cell),1,(h[u*N1+a]-h[d*N1+a])/((d-u)*cell)).normalize();nm.set([v.x,v.y,v.z],(j*G+i)*3)}g.setAttribute('normal',new T.BufferAttribute(nm,3));
  let pic=cv;if(hi&&sub.every(Boolean)){pic=document.createElement('canvas');pic.width=pic.height=512;const X=pic.getContext('2d');sub.forEach((b,i)=>X.drawImage(b,(i&1)*256,(i>>1)*256))}if(im)sharpen(pic);const tex=new T.CanvasTexture(pic);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=16;const m=new T.MeshStandardMaterial({map:tex,roughness:.95}),far=q===ZF,mask=this.mask,mxy=[this.mx*2**Z,this.my*2**Z];
  m.onBeforeCompile=S=>{S.uniforms.uM={value:mask};detailUniforms(S.uniforms);S.uniforms.uO={value:new T.Vector3((mxy[0]%64),(mxy[1]%64),2**Z/this.W)};S.vertexShader='varying vec3 wP;\n'+S.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwP=position;');
   S.fragmentShader='varying vec3 wP;uniform sampler2D uM;uniform vec3 uO;float mk(vec2 q){return texture2D(uM,(floor(mod(q,64.))+.5)/64.).r;}float dH=0.;'+DETAIL+'\n'+S.fragmentShader.replace('#include <map_fragment>',(far?'vec2 tq=uO.xy+wP.xz*uO.z;if(mk(tq+vec2(.05))*mk(tq+vec2(-.05))*mk(tq+vec2(.05,-.05))*mk(tq+vec2(-.05,.05))>.0)discard;\n':'')+'#include <map_fragment>\nfloat dd=length(vViewPosition);diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.9))*1.25;'+(far?'':'dH=detail(wP,diffuseColor.rgb,.13)*smoothstep(900.,60.,dd);diffuseColor.rgb*=1.+dH*1.5;')).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(far?'':'normal=normalize(normal-mat3(viewMatrix)*grain(wP,diffuseColor.rgb,.13)*.45*smoothstep(260.,20.,dd));'))};m.customProgramCacheKey=()=>far?'far':'near';
  const o=t.m=new T.Mesh(g,m);o.receiveShadow=true;o.castShadow=!far;this.scene.add(o);if(far)return;if(hi){const p=t.old;o.updateMatrixWorld();this.scatter(t,p.h,p.px,ox,oz,s);this.kill(p);this.tiles.set(t.k,t)}else{t.h=h;t.px=px;this.setMask(x,y,255);this.scatter(t,h,px,ox,oz,s)}}
 // Деревья ставим там, где снимок тёмно-зелёный. Это реконструкция, не точные объекты.
 scatter(t,h,px,ox,oz,s){t.ex=[];if(this.city)return;let r=((t.x*73856093)^(t.y*19349663))>>>0||1;const rnd=()=>((r=(r*1103515245+12345)>>>0)/4294967296),tr=[],M=new T.Matrix4(),c=new T.Color(),top=S.set.q==='low'?900:S.set.q==='med'?3200:5000;
  for(let i=0;i<top*3;i++){const u=rnd(),v=rnd(),k=((v*255|0)*256+(u*255|0))*4,R=px[k],G=px[k+1],B=px[k+2],X=ox+u*s,Z2=oz+v*s,a=Math.min(63,u*64|0),b=Math.min(63,v*64|0),y=h[b*65+a],sl=Math.abs(h[b*65+a+1]-y)+Math.abs(h[(b+1)*65+a]-y);if(y<.8)continue;
   if(tr.length<top&&G>=R-2&&G>B+4&&R+G+B<235&&sl<14)tr.push([X,this.ground(X,Z2)-.2,Z2,.75+rnd()*.9,R,G,B])}
  if(tr.length){const im=new T.InstancedMesh(this.tree,this.treeM,tr.length);tr.forEach(([x,y,z,k,R,G,B],i)=>{im.setMatrixAt(i,M.makeScale(k,k,k).setPosition(x,y,z));im.setColorAt(i,c.setRGB(R/255,G/255*1.1,B/255,T.SRGBColorSpace).multiplyScalar(1.2))});im.castShadow=true;im.computeBoundingSphere();this.scene.add(im);t.ex.push(im)}}
 tick(dt){const f=this.f;if(!f||!this.ready)return;this.t+=dt;f.step(dt,this.freeCam?{f:0,s:0,u:0,y:0}:this.input,{x:0,y:0});this.phys.timestep=dt;this.phys.step();f.after();
  const g=this.ground(f.pos.x,f.pos.z);if(f.pos.y>g+520)f.body.setLinvel({x:f.vel.x,y:Math.min(0,f.vel.y),z:f.vel.z},true);
  this.warn=f.bat<.1?'Батарея почти пуста. Сядьте, иначе дрон сядет сам':f.bat<.2?'Осталось меньше 20% заряда':'';
  if(f.grounded)f.bat=Math.min(1,f.bat+dt*.1);
  if(f.off){this.dead+=dt;if(this.dead>1.5){this.dead=0;f.bat=1;f.place(this.home,this.yaw);this.ui.toast('Аварийная посадка. Дрон возвращён на старт, прогресс сохранён',4)}}else this.dead=0;
  this.st=(this.st||0)+dt;if(this.st>.35){this.st=0;this.stream();const n=[...this.tiles.values()].filter(t=>!t.m).length,H=Math.round(this.ground(f.pos.x,f.pos.z)*this.K);this.sub=(this.city?(this.city.fake?'Реконструкция: карта города недоступна':'Город по карте OpenStreetMap'):this.fake?'Реконструкция: часть карты недоступна':'Земля здесь: '+H+' м над морем')+(n?' · загрузка '+n:'')}}
 update(dt,cam){this.water.material.uniforms.time.value+=dt*.5;const p=this.f?this.f.pos:cam.position;if(this.city&&this.ready)this.city.update(dt,p);this.sky.position.copy(cam.position);this.water.position.x=cam.position.x;this.water.position.z=cam.position.z;this.sun.position.copy(p).addScaledVector(this.sd,420);this.sun.target.position.copy(p)}
}

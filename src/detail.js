import * as T from 'three';
// Бесшовная текстура мелких деталей: R трава, G камень, B песок. Вторая текстура хранит наклоны рельефа:
// их нельзя считать через dFdx, иначе земля рябит квадратами 2 на 2 пикселя.
const N=512;let tex,ntex;
const h=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1442695041)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967295};
const vn=(x,y,p,s)=>{const a=Math.floor(x),b=Math.floor(y);let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);const q=(i,j)=>h((i%p+p)%p,(j%p+p)%p,s);return(q(a,b)*(1-u)+q(a+1,b)*u)*(1-v)+(q(a,b+1)*(1-u)+q(a+1,b+1)*u)*v};
const data=(d,o)=>{const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t};
function make(){if(tex)return;const f=[0,1,2].map(()=>new Float32Array(N*N));
 // Дёрн из штрихов-травинок.
 for(let i=0;i<34000;i++){const a=h(i,1,1)*6.283,l=10+h(i,2,1)*20,v=.3+.7*h(i,3,1),x=h(i,4,1)*N,y=h(i,5,1)*N,c=Math.cos(a),s=Math.sin(a);for(let t=0;t<l;t++){const k=((y+s*t|0)+N)%N*N+((x+c*t|0)+N)%N,z=v*(.35+.65*t/l);if(z>f[0][k])f[0][k]=z}}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,k=y*N+x,w=vn(u*5,v*5,5,8)*.12,q=vn(u*5,v*5,5,9)*.12;let r=0,a=.5;for(const p of[5,10,20,40,80,160]){r+=a*(1-Math.abs(2*vn((u+w)*p,(v+q)*p,p,p)-1));a*=.62}f[1][k]=r;f[2][k]=vn(u*16,v*16,16,6)*.4+vn(u*200,v*200,200,6)*.6}
 const d=new Uint8Array(N*N*4).fill(255);for(let c=0;c<3;c++){let m=0,q=0;for(const v of f[c])m+=v;m/=N*N;for(const v of f[c])q+=(v-m)**2;q=Math.sqrt(q/(N*N));for(let i=0;i<N*N;i++){f[c][i]=(f[c][i]-m)/q;d[i*4+c]=Math.max(0,Math.min(255,128+f[c][i]*46))}}
 const g=new Uint8Array(N*N*4),e=v=>Math.max(0,Math.min(255,128+v*64));for(let y=0;y<N;y++)for(let x=0;x<N;x++){const X=(x+1)%N,W=(x+N-1)%N,Y=(y+1)%N,Z=(y+N-1)%N;g.set([0,1].flatMap(c=>[e(f[c][y*N+X]-f[c][y*N+W]),e(f[c][Y*N+x]-f[c][Z*N+x])]),(y*N+x)*4)}
 tex=data(d);ntex=data(g)}
export const detailUniforms=u=>{make();u.uD={value:tex};u.uN={value:ntex}};
// p: точка мира, c: цвет земли, s: масштаб. Зелёное получает траву, серое камень, светлое песок.
// detail возвращает высоту мелкого рельефа около нуля, grain его наклон в мировых осях.
export const DETAIL=String.raw`
uniform sampler2D uD,uN;
vec3 facing(vec3 p){vec3 n=abs(normalize(cross(dFdx(p),dFdy(p))));n=pow(n,vec3(6.));return n/(n.x+n.y+n.z);}
float greenish(vec3 c){return smoothstep(.0,.04,c.g-max(c.r,c.b));}
float detail(vec3 p,vec3 c,float s){
 vec3 n=facing(p);vec2 a=p.xz*s,b=mat2(.8,-.6,.6,.8)*p.xz*s*.23+.37;
 vec3 t=texture2D(uD,a).rgb*.55+texture2D(uD,b).rgb*.45-.5;
 float side=(texture2D(uD,p.zy*s*.4).g*.5+texture2D(uD,p.zy*s*.09).g*.5)*n.x+(texture2D(uD,p.xy*s*.4).g*.5+texture2D(uD,p.xy*s*.09).g*.5)*n.z+t.g*n.y+.5*n.y-.5;
 float light=smoothstep(.25,.6,min(c.r,c.g));
 return mix(mix(side,t.b*.6,light*n.y),t.r,greenish(c)*n.y);}
vec3 grain(vec3 p,vec3 c,float s){
 vec3 n=facing(p);float g=greenish(c);vec4 q=texture2D(uN,p.xz*s)*2.-1.,x=texture2D(uN,p.zy*s*.4)*2.-1.,z=texture2D(uN,p.xy*s*.4)*2.-1.;
 return vec3(mix(q.b,q.r,g),0.,mix(q.a,q.g,g))*n.y+vec3(0.,x.a,x.b)*n.x+vec3(z.b,z.a,0.)*n.z;}
`;
/* Добавляет обычному материалу мелкий рельеф в мировых координатах. */
// Тени облаков плывут по земле: uCl хранит сдвиг и силу.
export const clouds={uCl:{value:new T.Vector3()},uWet:{value:0}},
// Луг неровный: сухие пятна, тёмный клевер, проплешины почвы. Общая функция для земли и травинок, чтобы цвета совпадали.
TURF='vec3 turf(vec3 c,vec2 p,vec3 a,vec3 b,vec3 e){float k=smoothstep(.0,.04,c.g-max(c.r,c.b)),d=smoothstep(.47,.66,a.g*.6+b.g*.4),q=smoothstep(.5,.68,b.r*.35+a.b*.65),s=smoothstep(.6,.72,b.g*.55+e.g*.45);vec3 o=mix(c,vec3(.27,.225,.085),d*.6);o=mix(o,c*vec3(.5,.66,.55),q*.6);o=mix(o,vec3(.115,.078,.045),s*.7);return mix(c,o*(.72+e.g*.56),k);}',CLOUD='uniform vec3 uCl;float cloudSh(sampler2D t,vec2 p){return 1.-uCl.z*smoothstep(.49,.57,textureLod(t,(p+uCl.xy)/1000.,5.).g);}';
export const surf=(m,s,k,far=700)=>{m.onBeforeCompile=S=>{detailUniforms(S.uniforms);Object.assign(S.uniforms,clouds);
  S.vertexShader=S.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;');
  S.fragmentShader=S.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uWet;'+DETAIL+CLOUD+TURF)
  .replace('#include <color_fragment>','#include <color_fragment>\nfloat dd=length(vViewPosition);vec3 base=diffuseColor.rgb;float pud=0.;'+(s===.16?'vec2 tp=vW.xz;vec3 T3=texture2D(uD,tp*.0931).rgb;base=turf(base,tp,texture2D(uD,tp*.0083).rgb,texture2D(uD,tp*.0317+.4).rgb,T3);float lit=1.-smoothstep(.0,.04,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));float crk=texture2D(uD,vW.xy*.021+vW.zy*.017).g;base*=mix(1.,.55+crk*.95,lit*smoothstep(.95,.8,facing(vW).y));diffuseColor.rgb=base;pud=uWet*smoothstep(170.,60.,dd)*smoothstep(.56,.62,texture2D(uD,tp*.021+.7).b*.5+texture2D(uD,tp*.0083).g*.5)*smoothstep(.97,.995,facing(vW).y);':'')+'diffuseColor.rgb*=1.+detail(vW,base,'+s.toFixed(3)+')*smoothstep('+far.toFixed(1)+',60.,dd)*1.5;diffuseColor.rgb*=cloudSh(uD,vW.xz)*(1.-.3*uWet);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35+vec3(.006),pud);')
  // Мокрое блестит, в лужах отражается небо.
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.5,.04,pud),uWet);')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal-mat3(viewMatrix)*grain(vW,base,'+s.toFixed(3)+')*'+k.toFixed(3)+'*smoothstep(160.,10.,dd)*(1.-pud));normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),pud));')};m.customProgramCacheKey=()=>'surf'+s+'|'+k+'|'+far;return m};

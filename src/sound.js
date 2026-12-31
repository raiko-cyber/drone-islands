// Звуки острова рассчитываются по акустике источника: лопасти, пузырьки воды, вспышки в моторе, форманты голоса.
// Чистые функции: возвращают {sr, a}, их можно слушать и проверять без браузера.
const PI2=Math.PI*2,rnd=(a=0,b=1)=>a+Math.random()*(b-a),make=(s,sr)=>new Float32Array(Math.round(s*sr));
const rms=a=>{let s=0;for(const v of a)s+=v*v;return Math.sqrt(s/a.length)},scale=(a,k)=>{for(let i=0;i<a.length;i++)a[i]*=k;return a};
const loud=(a,r)=>{scale(a,r/(rms(a)||1));for(let i=0;i<a.length;i++)a[i]=Math.tanh(a[i]);return a},peak=(a,p)=>{let m=0;for(const v of a)m=Math.max(m,Math.abs(v));return scale(a,p/(m||1))};
const white=(s,sr)=>{const a=make(s,sr);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;return a};
// Розовый шум: у ветра и воды низа больше, чем верха.
const pink=(s,sr)=>{const a=white(s,sr);let x=0,y=0,z=0;for(let i=0;i<a.length;i++){const w=a[i];x=.99765*x+w*.099;y=.963*y+w*.2965;z=.57*z+w*1.0527;a[i]=(x+y+z+w*.1848)*.2}return a};
const filt=(a,sr,type,f,q=.7)=>{const w=PI2*f/sr,c=Math.cos(w),al=Math.sin(w)/2/q,n=1+al,[b0,b1,b2]=type==='lp'?[(1-c)/2,1-c,(1-c)/2]:type==='hp'?[(1+c)/2,-1-c,(1+c)/2]:[al,0,-al];let x1=0,x2=0,y1=0,y2=0;const o=new Float32Array(a.length);for(let i=0;i<a.length;i++){const x=a[i],y=(b0*x+b1*x1+b2*x2+2*c*y1-(1-al)*y2)/n;x2=x1;x1=x;y2=y1;y1=y;o[i]=y}return o};
// Конец плавно переходит в начало, поэтому стыка в петле не слышно.
const seam=(a,sr,s=.5)=>{const f=Math.round(s*sr),n=a.length-f,o=a.slice(0,n);for(let i=0;i<f;i++){const k=i/f;o[i]=a[i]*Math.sqrt(k)+a[n+i]*Math.sqrt(1-k)}return o};
const sum=(...p)=>{const o=new Float32Array(p[0][0].length);for(const[a,k]of p)for(let i=0;i<o.length;i++)o[i]+=(a[i]||0)*(typeof k==='function'?k(i):k);return o};
// Событие по кругу: хвост в конце петли попадает в её начало.
const burst=(o,at,len,f)=>{for(let i=0;i<len;i++)o[(at+i)%o.length]+=f(i)};
const bubbles=(o,sr,n,f1,f2,v)=>{for(let k=0;k<n;k++){const f=f1*(f2/f1)**Math.random(),t=rnd(6,14)/f,up=rnd(.2,1.2),g=v*rnd()**2;let p=0;burst(o,Math.random()*o.length|0,t*4*sr|0,i=>{p+=PI2*f*(1+up*i/sr/t*.12)/sr;return Math.sin(p)*g*Math.exp(-i/sr/t)*Math.min(1,i/20)})}return o};
/* голос: сумма гармоник, форманты задают тембр глотки */
const voice=(sr,{d,f0,F,tilt=1,air=.1,trem=[0,0],rough=0,env})=>{const a=make(d,sr),n=a.length;let ph=0,am=[],jit=0;const no=F.reduce((s,[f,b,g])=>{const q=filt(white(d,sr),sr,'bp',f,f/b/2);for(let i=0;i<n;i++)s[i]+=q[i]*g*3;return s},new Float32Array(n));
 for(let i=0;i<n;i++){const u=i/n,t=i/sr;if(i%48===0){jit+=(rnd(-.02,.02)-jit)*.5;const f=f0(u);am=[];for(let h=1;h*f<Math.min(9000,sr*.45);h++)am.push(F.reduce((s,[c,b,g])=>s+g/(1+((h*f-c)/b)**2),.02)/h**(tilt-1))}ph+=PI2*f0(u)*(1+jit)/sr;let s=0;for(let h=0;h<am.length;h++)s+=Math.sin(ph*(h+1))*am[h];
  const e=(env||(u=>Math.min(1,u*12)*Math.min(1,(1-u)*5)))(u),tr=1-trem[1]*(.5+.5*Math.sin(PI2*trem[0]*t)),ro=1-rough*(.5+.5*Math.sin(ph/2));a[i]=(s*(1-air)+no[i]*air*4)*e*tr*ro}return peak(a,1)};
const chain=(sr,s,l)=>{const o=make(s,sr);for(const[at,a,g=1]of l){const k=at*sr|0;for(let i=0;i<a.length&&k+i<o.length;i++)o[k+i]+=a[i]*g}return o};
// Отражения от деревьев и склонов: без них птицы звучат как в наушнике.
const outdoors=(a,sr,v=.3)=>{const o=make(a.length/sr+.5,sr);o.set(a);for(let k=0;k<16;k++){const t=rnd(.02,.45),g=v*Math.exp(-t*6)*rnd(.4,1),n=t*sr|0;let y=0;for(let i=0;i<a.length&&i+n<o.length;i++){y+=(a[i]-y)*.45;o[i+n]+=y*g}}return o};
const notes=(sr,l)=>{const o=[];let t=0;for(const[d,gap,f1,f2,v=1,bend=1]of l){const a=make(d,sr);let p=0;const w=rnd(0,6);for(let i=0;i<a.length;i++){const u=i/a.length;p+=PI2*f1*(f2/f1)**(u**bend)*(1+.004*Math.sin(w+u*30))/sr;a[i]=(Math.sin(p)+.07*Math.sin(2*p)+.02*Math.sin(3*p))*v*Math.sin(Math.PI*Math.min(1,u*1.02))**.7}o.push([t,a]);t+=d+gap}return outdoors(chain(sr,t+.05,o),sr)};
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).flat();
const V=24000,L=32000,one=(a,p=.6)=>({sr:V,a:peak(a,p)}),/* самый низ динамики ноутбука не играют, он только съедает громкость */lp=(a,r=.1)=>{const t=Math.min(a.length,L/2|0),w=new Float32Array(a.length+t);w.set(a.subarray(a.length-t));w.set(a,t);return{sr:L,a:loud(filt(filt(w,L,'hp',95),L,'hp',70).slice(t),r)}};
export const SOUNDS={
 /* дрон: четыре винта с чуть разными оборотами, писк моторов и шум воздуха в такт лопастям */
 rotor(){const T=4,o=make(T,L),no=seam(filt(filt(white(T+.5,L),L,'hp',900),L,'lp',5200),L);[0,.013,-.017,.027].forEach((k,r)=>{const f=Math.round(132*(1+k)*T)/T,A=Array.from({length:18},(_,h)=>rnd(.6,1)/(h+1)**.75),w=[rnd(0,6),rnd(0,6)];for(let i=0;i<o.length;i++){const t=i/L,p=PI2*f*t+.9*Math.sin(PI2*t/T*3+w[0])+.35*Math.sin(PI2*t/T*11+w[1]);let s=.22*Math.sin(p/2*2-p/1+PI2*Math.round(f*T/2)/T*t);for(let h=0;h<18;h++)s+=A[h]*Math.sin(p*(h+1)+h*r);s+=.075*Math.sin(p*7)*(.7+.3*Math.sin(p))+.04*Math.sin(p*14);o[i]+=s*.3+no[i]*(.55+.45*Math.sin(p))*.55}});return lp(o)},
 falls(){const s=7,p=pink(s,L),m=filt(p,L,'lp',4200),o=seam(sum([m,.9],[filt(p,L,'lp',170),1.3],[filt(white(s,L),L,'bp',2600,.6),.12]),L);return lp(bubbles(o,L,900,250,1400,.16))},
 stream(){const o=seam(sum([filt(pink(6.5,L),L,'bp',900,.5),.35]),L);return lp(bubbles(o,L,520,420,2600,.42),.08)},
 surf(){const T=17,s=T+1,W=[[0,1],[5.2,.65],[10.6,.85]],e=(i,at,rise,fall)=>{let v=0;for(const[t,g]of W)for(const k of[-T,0,T]){const x=i/L-t-at-k;v+=g*(x<0?0:x<rise?(x/rise)**2:Math.exp(-(x-rise)/fall))}return v};const E=(at,r,f)=>{const c=Float32Array.from({length:Math.ceil(s*50)+2},(_,j)=>e(j*L/50,at,r,f));return i=>{const x=i/L*50,j=x|0;return c[j]+(c[j+1]-c[j])*(x-j)}},p=pink(s,L);return lp(seam(sum([filt(p,L,'lp',320),E(0,1.6,1.3)],[filt(p,L,'bp',1100,.5),E(.9,.8,1.5)],[filt(white(s,L),L,'hp',2400),(f=>i=>f(i)*.16)(E(1.5,.7,2.2))],[p,.05]),L,1))},
 rain(){const o=seam(sum([filt(white(5.5,L),L,'hp',1500),.3],[pink(5.5,L),.35]),L);for(let k=0;k<420;k++){const f=rnd(1500,6500),g=.5*rnd()**3,t=rnd(.001,.005);burst(o,Math.random()*o.length|0,t*5*L|0,i=>Math.sin(PI2*f*i/L)*g*Math.exp(-i/L/t))}return lp(o)},
 wind(){const s=14,g=k=>{const w=[rnd(0,6),rnd(0,6),rnd(0,6)];return i=>{const t=i/L;return k*(.45+.25*Math.sin(t*.45+w[0])+.2*Math.sin(t*1.07+w[1])+.1*Math.sin(t*2.9+w[2]))}},p=pink(s,L);return lp(seam(sum([filt(p,L,'lp',260),g(1.3)],[filt(p,L,'bp',430,1.1),g(1)],[filt(p,L,'bp',900,1.4),g(.4)]),L,2))},
 leaves(){const s=11,o=sum([filt(filt(white(s,L),L,'hp',1800),L,'lp',7500),i=>{const t=i/L;return .3+.3*Math.max(0,Math.sin(t*.8+1))+.25*Math.max(0,Math.sin(t*2.1))+.15*Math.sin(t*5.3)}]);return lp(seam(o,L,1),.07)},
 fire(){const T=7,o=seam(sum([filt(pink(T+.5,L),L,'lp',240),.8],[filt(pink(T+.5,L),L,'bp',700,.6),.18]),L);for(let k=0;k<110;k++){const g=2.6*rnd()**5+.06,f=rnd(900,5200),t=rnd(.0008,.006);burst(o,Math.random()*o.length|0,t*7*L|0,i=>(rnd(-1,1)*.6+Math.sin(PI2*f*i/L)*.6)*g*Math.exp(-i/L/t))}return lp(o,.07)},
 /* дизель: отдельные вспышки в четырёх цилиндрах */
 tractor(){const T=4,o=make(T,L),n=T*24,cy=[1,.82,.94,.75];for(let k=0;k<n;k++){const g=cy[k%4]*rnd(.85,1.1),at=(k/n*o.length+rnd(0,40))|0;let y=0;burst(o,at,.12*L|0,i=>{const t=i/L;y+=(rnd(-1,1)-y)*.16;return g*(Math.sin(PI2*72*t)*Math.exp(-t/.022)+.6*Math.sin(PI2*155*t)*Math.exp(-t/.014)+y*1.6*Math.exp(-t/.011))*Math.min(1,i/25)});burst(o,at+300,.01*L|0,i=>rnd(-.12,.12)*Math.exp(-i/60))}return lp(o)},
 cricket(){const o=make(3.6,V);let t=.05;while(t<3.3){for(let k=0;k<3;k++){const at=(t+k*.036)*V|0,f=rnd(4480,4560);burst(o,at,.021*V|0,i=>Math.sin(PI2*f*i/V)*Math.sin(Math.PI*i/(.021*V))**2*(.7+k*.15))}t+=rnd(.36,.44)}return one(o,.4)},
 sheep(k=1){const d=rnd(.75,1.1),b=165*k;return one(outdoors(voice(V,{d,f0:u=>b*(1+.16*Math.sin(Math.PI*u**.7)-.12*u),F:[[620*k**.3,130,1],[1550,190,.75],[2500,260,.5],[3500,420,.22]],air:.16,trem:[rnd(8,10.5),.62],rough:.25,env:u=>Math.min(1,u*7)*Math.min(1,(1-u)*3.2)}),V,.15))},
 lamb(){return SOUNDS.sheep(1.9)},
 dog(){const b=()=>voice(V,{d:rnd(.15,.2),f0:u=>250+260*Math.sin(Math.PI*Math.min(1,u*1.25))**1.2-60*u,F:[[640,200,1],[1250,260,.85],[2550,420,.4]],air:.38,rough:.55,env:u=>Math.min(1,u*16)*Math.exp(-u*3)*Math.min(1,(1-u)*6)});return one(outdoors(chain(V,1,[[0,b()],[rnd(.27,.36),b(),.85]].slice(0,Math.random()<.35?1:2)),V,.22),.7)},
 duck(){const n=3+Math.random()*4|0;return one(outdoors(chain(V,n*.24+.1,rep(n,i=>[[i*rnd(.2,.23),voice(V,{d:.15,f0:u=>215-35*u-i*4,F:[[1150,170,1],[1950,230,.8],[2900,380,.4]],air:.22,rough:.6}),1-i*.11]])),V,.15))},
 gull(){const n=3+Math.random()*4|0;return one(outdoors(chain(V,n*.36+.3,rep(n,i=>{const h=i?1:1.7;return[[i*.33+(i?.22:0),voice(V,{d:.26*h,f0:u=>(620+560*Math.sin(Math.PI*u**.6))*(1-i*.02),F:[[1300,500,1],[2600,600,.8],[4200,900,.35]],air:.1,rough:.2}),1-i*.1]]})),V,.35))},
 tit(){const a=rnd(3700,4300),b=a*.79;return one(notes(V,rep(3+Math.random()*3|0,()=>[[.09,.035,a,a*.97],[.13,.06,b,b*1.01,.85]])),.5)},
 finch(){return one(notes(V,[...rep(7,i=>[[.055,.03,5000-i*60,3300-i*40,.6+i*.05]]),...rep(6,i=>[[.07,.025,4100-i*70,2500,.95]]),[.06,.02,2600,4700],[.16,0,4900,2500,1,.6]]),.5)},
 blackbird(){return one(notes(V,[...rep(4+Math.random()*3|0,()=>{const f=rnd(1650,2750);return[[rnd(.12,.3),rnd(.02,.09),f,f*rnd(.8,1.25),rnd(.7,1),rnd(.5,2)]]}),...rep(5,()=>[[rnd(.03,.05),.015,rnd(4200,6200),rnd(3600,6500),.22]])]),.5)},
 warbler(){return one(notes(V,rep(12+Math.random()*10|0,()=>[[rnd(.03,.08),rnd(.01,.04),rnd(2900,6300),rnd(2900,6300),rnd(.4,1)]])),.4)},
 cuckoo(){return one(notes(V,rep(3+Math.random()*3|0,()=>[[.17,.12,690,672],[.26,.62,565,548,.9]])),.5)},
 owl(){const h=(d,g,v)=>[d,g,365,345,v,1];return one(notes(V,[h(.55,1.1,1),h(.12,.1,.5),h(.1,.08,.6),h(.12,.08,.7),h(.95,.1,1)]),.5)},
 /* удар: пластик корпуса звенит на своих частотах */
 hit(){const o=make(.4,V),M=[[95,.05,1],[430,.03,.5],[810,.022,.4],[1370,.016,.3],[2260,.01,.22]];for(let i=0;i<o.length;i++){const t=i/V;for(const[f,k,g]of M)o[i]+=Math.sin(PI2*f*t)*g*Math.exp(-t/k);o[i]+=rnd(-.8,.8)*Math.exp(-t/.006)}return one(o,.8)}};

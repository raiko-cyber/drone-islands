import {S} from './save.js';
import {SOUNDS} from './sound.js';
let A=null,mg,amb,meter,live=0;const buf={},loops={},wait={},cam={x:0,y:0,z:0};
const rr=(a,b)=>a+Math.random()*(b-a),any=l=>l[Math.random()*l.length|0],far=p=>Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z);
const VOX={sheep:3,lamb:2,dog:3,duck:3,gull:3,tit:2,finch:2,blackbird:4,warbler:3,cuckoo:1,owl:1,hit:3};
export function initAudio(){if(A){if(!document.hidden)A.resume();return}try{A=new AudioContext()}catch{return}
 const lim=A.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;meter=A.createAnalyser();meter.fftSize=16384;mg=A.createGain();mg.connect(lim).connect(meter).connect(A.destination);amb=A.createGain();amb.gain.value=0;amb.connect(mg);volume();
 document.addEventListener('visibilitychange',()=>document.hidden?A.suspend():A.resume());
 // Считаем по одному звуку за раз, чтобы игра не замерла на первом нажатии.
 const jobs=Object.keys(SOUNDS).flatMap(k=>Array(VOX[k]||1).fill(k));(function step(){const k=jobs.shift();if(!k)return;const{sr,a}=SOUNDS[k](),b=A.createBuffer(1,a.length,sr);b.copyToChannel(a,0);(buf[k]||=[]).push(b);setTimeout(step,8)})()}
export const volume=()=>{if(mg)mg.gain.value=S.set.vol*1.6};
export const level=()=>{if(!A)return null;const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);let s=0,p=0;for(const v of a){s+=v*v;p=Math.max(p,Math.abs(v))}return{rms:Math.sqrt(s/a.length),peak:p,ready:Object.keys(buf).length,state:A.state,loops:Object.fromEntries(Object.entries(loops).map(([k,l])=>[k,+l.v.toFixed(3)]))}};
const set=(p,v,s=.05)=>p.setTargetAtTime(v,A.currentTime,s),move=(p,o)=>{if(p.positionX){set(p.positionX,o.x,.02);set(p.positionY,o.y,.02);set(p.positionZ,o.z,.02)}else p.setPosition(o.x,o.y,o.z)};
// Источник в точке острова: тише с расстоянием, а верхние частоты гаснут в воздухе первыми.
const spot=(o,ref,out)=>{const p=A.createPanner(),f=A.createBiquadFilter();p.panningModel=ref<0?'equalpower':'HRTF';p.refDistance=Math.abs(ref);f.type='lowpass';f.frequency.value=air(o);if(p.positionX){p.positionX.value=o.x;p.positionY.value=o.y;p.positionZ.value=o.z}else p.setPosition(o.x,o.y,o.z);f.connect(p).connect(out);return{p,f}},air=o=>Math.max(700,18000*Math.exp(-far(o)/110));
// Петля. o: где звучит (без него звук вокруг), v: громкость, rate: обороты.
const loop=(id,k,v,o,ref=6,rate=1,out=amb)=>{let l=loops[id];if(!l){if(!buf[k]||v<.001)return;const n=A.createBufferSource(),g=A.createGain();n.buffer=buf[k][0];n.loop=true;g.gain.value=0;n.connect(g);l=loops[id]={n,g,v:0};if(o){Object.assign(l,spot(o,ref,out));g.connect(l.f)}else g.connect(out);n.start(0,Math.random()*n.buffer.duration)}
 l.v=v;set(l.g.gain,v,out===amb?.4:.07);set(l.n.playbackRate,rate,.06);if(o){move(l.p,o);set(l.f.frequency,air(o),.1)}};
const say=(k,o,v,ref=7,rate=1)=>{if(!A||!buf[k])return;const n=A.createBufferSource(),g=A.createGain();n.buffer=any(buf[k]);n.playbackRate.value=rate*rr(.95,1.05);g.gain.value=v;n.connect(g);if(o){const s=spot(o,ref,amb);g.connect(s.f);n.onended=()=>s.p.disconnect()}else g.connect(mg);n.start()};
const due=(id,a,b,dt)=>{wait[id]=(wait[id]??rr(0,b))-dt;if(wait[id]>0)return false;wait[id]=rr(a,b);return true};
const listen=c=>{const m=c.matrixWorld.elements,L=A.listener,t=[m[12],m[13],m[14]];cam.x=t[0];cam.y=t[1];cam.z=t[2];if(L.positionX){[L.positionX,L.positionY,L.positionZ].forEach((p,i)=>set(p,t[i],.02));[L.forwardX,L.forwardY,L.forwardZ].forEach((p,i)=>set(p,-m[8+i],.02));[L.upX,L.upY,L.upZ].forEach((p,i)=>set(p,m[4+i],.02))}else{L.setPosition(...t);L.setOrientation(-m[8],-m[9],-m[10],m[4],m[5],m[6])}};
let last=0,dop=1;
// Вызывается каждый кадр на любом экране. c и pos есть только в полёте.
export function engine(thr,speed,wind,on,c,pos){if(!A)return;set(amb.gain,live>0?1.6:0,.3);live--;if(c)listen(c);
 if(on&&pos){const f=far(pos),now=A.currentTime,vr=(f-last)/Math.max(.008,now-(engine.t||0));last=f;engine.t=now;dop+=(1-Math.max(-.12,Math.min(.12,vr/343))-dop)*.15}
 if(pos||loops.me)loop('me','rotor',on&&thr>.02?.08+thr*.4:0,pos||cam,4,(.62+thr*.62+speed*.006)*dop,mg);
 loop('air','wind',on?Math.min(.9,.04+speed*.02+wind*.02):0,null,0,.9+Math.min(.5,speed*.015),mg)}
/* природа вокруг камеры */
const shore={x:0,y:0,z:0,d:1e9},bugs=[];let woods=0;
const scan=(H,trees)=>{let b=null,m=1e9;for(let r=0;r<=160;r+=16)for(let k=0;k<(r?14:1);k++){const x=cam.x+Math.cos(k*.4488)*r,z=cam.z+Math.sin(k*.4488)*r;if(r<m&&Math.hypot(x,z)>150&&H(x,z)<.05){m=r;b={x,z}}}shore.d=m;if(b){shore.x=b.x;shore.z=b.z}woods=0;for(const l of trees)for(const t of l)if(Math.hypot(t[0]-cam.x,t[2]-cam.z)<26)woods++};
const river=(R)=>{let b={d:1e9};for(let i=1;i<R.length;i++){const[a,c]=R[i-1],[e,f]=R[i],t=Math.max(0,Math.min(1,((cam.x-a)*(e-a)+(cam.z-c)*(f-c))/((e-a)**2+(f-c)**2))),x=a+(e-a)*t,z=c+(f-c)*t,d=Math.hypot(x-cam.x,z-cam.z);if(d<b.d)b={x,y:0,z,d}}return b};
export function ambient(dt,w,c,H,drone){if(!A||!dt)return;live=2;listen(c);const L=w.life,wet=w.weather==='rain',n=w.night,sun=n<.4&&!wet,up=Math.max(0,cam.y-H(cam.x,cam.z)),low=Math.max(0,1-up/70);if(due('scan',.4,.4,dt))scan(H,w.trees);
 loop('falls','falls',1.8,L.falls,13);loop('fire','fire',1.3,L.fire,3.5);loop('stream','stream',.8,river(w.river),6);loop('tractor','tractor',n<.6?1.1:0,L.tracAt,7);
 loop('surf','surf',shore.d<170?1.7:0,shore,17);loop('rain','rain',wet?1.1:0);loop('breeze','wind',.12+w.wind.length()*.05+up*.002);loop('leaves','leaves',Math.min(1,woods/14)*low*(.25+w.wind.length()*.14));
 {const m=L.cou.instanceMatrix.array;for(let i=0;i<4;i++)loop('cou'+i,'rotor',.42,{x:m[i*16+12],y:m[i*16+13],z:m[i*16+14]},-5,1.24+i*.05)}
 // Сверчки сидят в траве рядом; улетели далеко, слышно других.
 for(let i=0;i<4;i++){let b=bugs[i];if(!b||Math.hypot(b.x-cam.x,b.z-cam.z)>34){const a=rr(0,6.28),r=rr(7,26),x=cam.x+Math.cos(a)*r,z=cam.z+Math.sin(a)*r;b=bugs[i]={x,y:H(x,z)+.2,z,k:H(x,z)>3?1:0}}loop('bug'+i,'cricket',n>.4&&!wet?b.k*.3*n:0,b,-6,.93+i*.045)}
 const near=(x,z)=>drone&&Math.hypot(drone.x-x,drone.z-z)<16&&drone.y-H(x,z)<18;
 if(due('sheep',1.4,4.5,dt)){const l=L.flock.filter(s=>far({x:s.x,y:cam.y,z:s.z})<95),s=l.length&&(l.find(s=>s.v>2)||any(l));if(s&&(n<.6||s.v>2))say(s.s<.85?'lamb':'sheep',{x:s.x,y:H(s.x,s.z)+.9,z:s.z},.75,7,.9+(s.ph%1)*.22)}
 if(due('dog',2,near(L.pup.x,L.pup.z)?4:16,dt)&&(n<.6||near(L.pup.x,L.pup.z)))say('dog',{x:L.pup.x,y:H(L.pup.x,L.pup.z)+.6,z:L.pup.z},.9,8);
 if(due('duck',4,13,dt)&&n<.7)say('duck',{x:L.lake[0]+rr(-14,14),y:.3,z:L.lake[1]+rr(-14,14)},.6,8);
 if(due('gull',4,13,dt)&&sun&&shore.d<120)say('gull',{x:shore.x+rr(-30,30),y:rr(12,28),z:shore.z+rr(-30,30)},.6,12);
 // Птицы поют с настоящих деревьев, если они есть поблизости.
 if(due('bird',.7,woods>4?2.4:4.5,dt)&&sun){const l=w.trees[Math.random()*2|0].filter(t=>Math.hypot(t[0]-cam.x,t[2]-cam.z)<75);if(l.length){const t=any(l);say(any(['tit','finch','blackbird','blackbird','warbler','warbler']),{x:t[0],y:t[1]+5*t[3],z:t[2]},.42,9)}}
 if(due(n>.5?'owl':'cuckoo',16,45,dt)&&!wet){const t=any(w.trees[0].concat(w.trees[1]));if(far({x:t[0],y:t[1],z:t[2]})<230)say(n>.5?'owl':'cuckoo',{x:t[0],y:t[1]+6,z:t[2]},.6,28)}}
export function blip(...fs){if(!A)return;fs.forEach((f,i)=>{const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+i*.09;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g).connect(mg);o.start(t);o.stop(t+.27)})}
export const sfx={ok:()=>blip(740,988),win:()=>blip(523,659,784,1047),hit:()=>say('hit',null,.7),bad:()=>blip(220,165),tick:()=>blip(1200)};

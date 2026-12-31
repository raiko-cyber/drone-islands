import {DRONES,LEVELS} from './data.js';
const KEY='drone-islands-1';
const fresh=()=>({coins:0,xp:0,levels:{},prog:{},code:{},parts:{},owned:['cadet'],sel:'cadet',paint:{},found:[],crates:[],best:{},pass:false,expert:{},world:[],ach:[],stat:{km:0,flights:0,deliv:0,perfect:0,photos:0,night:0},set:{q:'med',v:2,vol:.6,sens:1,dif:1}});
// Чужой или старый файл не должен сломать игру: берём только поля знакомого типа.
const merge=s=>{const f=fresh();if(!s||typeof s!=='object')return f;for(const k in f){const a=f[k],b=s[k];if(b===undefined||b===null||typeof a!==typeof b||Array.isArray(a)!==Array.isArray(b))continue;f[k]=a&&typeof a==='object'&&!Array.isArray(a)?{...a,...b}:b}
 const ids=DRONES.map(d=>d.id);f.owned=[...new Set(['cadet',...f.owned.filter(i=>ids.includes(i))])];f.found=f.found.filter(i=>ids.includes(i));if(!f.owned.includes(f.sel))f.sel='cadet';const hex=/^#[0-9a-f]{6}$/i;for(const k in f.paint){const p=f.paint[k]||{};f.paint[k]={...(hex.test(p.c)?{c:p.c}:{}),...(hex.test(p.l)?{l:p.l}:{})}}
 const num=(o,d)=>{for(const k in o)if(typeof o[k]!=='number'||!isFinite(o[k]))d[k]===undefined?delete o[k]:o[k]=d[k]};const z=fresh();for(const k of['levels','prog','parts','best','stat'])num(f[k],z[k]);for(const k of['coins','xp'])if(!isFinite(f[k]))f[k]=0;for(const k in f.code)if(typeof f.code[k]!=='string'||f.code[k].length>5000)delete f.code[k];f.world=f.world.filter(c=>/^[A-Z]{2}$/.test(c));f.ach=f.ach.filter(a=>/^\w+$/.test(a));/* раньше игра сама снижала графику и не возвращала */if(s.set?.v!==2&&f.set.q==='low')f.set.q='med';f.set.v=2;if(!['low','med','high'].includes(f.set.q))f.set.q='med';if(![0,1,2].includes(f.set.dif))f.set.dif=1;return f};
const load=()=>{try{return merge(JSON.parse(localStorage.getItem(KEY)))}catch{return fresh()}};
export const exportSave=()=>JSON.stringify({game:'drone-islands',v:1,save:S});
export const importSave=t=>{let o;try{o=JSON.parse(t)}catch{return false}if(!o||o.game!=='drone-islands'||!o.save)return false;S=merge(o.save);save();return true};
export const ACH=[['first','Первый полёт','Пройти первый урок',s=>s.levels[0]],['school','Выпускник','Пройти все 10 уроков',s=>Object.keys(s.levels).length>=10],['expert','Эксперт','Пройти 5 уроков на сложности «Эксперт»',s=>Object.keys(s.expert).length>=5],['courier','Курьер','Доставить 5 грузов',s=>s.stat.deliv>=5],['master','Мастер доставки','20 доставок без повреждений',s=>s.stat.perfect>=20],['restore','Вторая жизнь','Восстановить старый дрон',s=>DRONES.some(d=>d.get.wreck&&s.owned.includes(d.id))],['collector','Коллекционер','Собрать 5 дронов',s=>s.owned.length>=5],['trav','Путешественник','Полетать в 3 странах',s=>s.world.length>=3],['world','Исследователь мира','Полетать в 10 странах',s=>s.world.length>=10],['far','Дальний полёт','Пролететь 50 км',s=>s.stat.km>=50],['night','Ночной фотограф','Сделать 3 фото ночью',s=>s.stat.night>=3]];
// Награда за достижение выдаётся один раз.
export const newAch=()=>{const n=ACH.filter(a=>!S.ach.includes(a[0])&&a[3](S));n.forEach(a=>{S.ach.push(a[0]);S.coins+=50});if(n.length)save();return n};
export let S=load();
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
export const reset=()=>{const set=S.set;S=fresh();S.set=set;save()};
export const stars=()=>LEVELS.reduce((n,_,i)=>n+(S.levels[i]||0),0);
export const own=id=>{if(S.owned.includes(id))return false;S.owned.push(id);return true};
// Деталь идёт в первую несобранную коллекцию; четыре детали открывают дрон.
export function givePart(){const d=DRONES.find(d=>d.get.parts&&!S.owned.includes(d.id));if(!d)return null;const n=S.parts[d.id]=(S.parts[d.id]||0)+1;return{d,n,open:n>=4&&own(d.id)}}
export function checkStars(){const d=DRONES.find(d=>d.get.stars);return stars()>=d.get.stars&&own(d.id)?d:null}
export const paintOf=d=>({c:d.c,l:d.l,...S.paint[d.id]});

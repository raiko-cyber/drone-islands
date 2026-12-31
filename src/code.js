// Уроки программирования: разбор команд и автопилот, который их выполняет через обычное управление дроном.
const M='метров',D='градусов',CMD={'взлет':['взлёт',M,1,50],'посадка':['посадка'],'вперед':['вперёд',M,1,100],'назад':['назад',M,1,100],'вверх':['вверх',M,1,50],'вниз':['вниз',M,1,50],'направо':['направо',D,1,360],'налево':['налево',D,1,360]};
const norm=s=>s.toLowerCase().replaceAll('ё','е'),bad=(line,msg)=>Object.assign(new Error(msg),{line}),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const apart=(a,b)=>{let r=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,r[j]+1,r[j-1]+(a[i-1]!==b[j-1]));r=q}return r[b.length]};
const near=w=>{const k=['повтори',...Object.keys(CMD)].map(k=>[apart(w,k),k]).sort((a,b)=>a[0]-b[0])[0];return k[0]<=2?' Может быть, «'+(CMD[k[1]]?.[0]||k[1])+'»?':' Посмотрите список команд выше.'};
function line(t,l){
 const w=(t.match(/^[a-zа-яё_]+/i)||[''])[0],k=norm(w),rest=t.slice(w.length).trim();
 if(k==='повтори'){const m=rest.match(/^(\d+)\s*(:?)$/);if(!m)throw bad(l,'После «повтори» нужны целое число и двоеточие: повтори 4:');if(!m[2])throw bad(l,'В конце строки не хватает двоеточия: повтори '+m[1]+':');if(+m[1]<1||+m[1]>100)throw bad(l,'Повторять можно от 1 до 100 раз.');return{n:+m[1],body:[],l}}
 const c=Object.hasOwn(CMD,k)&&CMD[k];if(!c)throw bad(l,(w?'Не знаю команду «'+w+'».':'Строка должна начинаться с команды.')+near(k));
 const [n,unit,min,max]=c,ex=n+(unit?unit===D?'(90)':'(10)':'()'),m=rest.match(/^\(\s*(.*?)\s*\)$/);
 if(!m)throw bad(l,'После команды нужны скобки, и больше в строке ничего: '+ex);
 if(!unit){if(m[1])throw bad(l,'У этой команды скобки пустые: '+ex);return{c:k,l}}
 if(!m[1])throw bad(l,'Напишите в скобках, на сколько '+unit+': '+ex);
 if(/^\d+,\d+$/.test(m[1]))throw bad(l,'Дробное число пишут через точку: '+n+'('+m[1].replace(',','.')+')');
 const v=/^\d+(\.\d+)?$/.test(m[1])?+m[1]:NaN;if(!(v>=min&&v<=max))throw bad(l,'В скобках нужно число от '+min+' до '+max+': '+ex);
 return{c:k,v,l}}
/* Текст программы -> {body, n: сколько строк с командами}. Ошибка несёт номер строки в поле line. */
export function parse(src){const root=[],st=[{ind:0,list:root}];let rep=null,n=0;
 src.split('\n').forEach((s,i)=>{s=s.replace(/#.*/,'').replaceAll('\t','    ').trimEnd();if(!s.trim())return;n++;const l=i+1,ind=s.length-s.trimStart().length;let top=st.at(-1);
  if(rep){if(ind<=top.ind)throw bad(l,'Сдвиньте строку на 4 пробела вправо, чтобы она была внутри «повтори».');st.push(top={ind,list:rep.body});rep=null}
  else if(ind>top.ind)throw bad(l,'Лишние пробелы в начале строки. Отступ нужен только внутри «повтори».');
  while(ind<top.ind){st.pop();top=st.at(-1)}
  if(ind!==top.ind)throw bad(l,'Отступ не совпадает с соседними строками.');
  const c=line(s.trim(),l);top.list.push(c);if(c.body)rep=c});
 if(rep)throw bad(rep.l,'Внутри «повтори» нет команд. Напишите их ниже с отступом в 4 пробела.');
 if(!n)throw bad(1,'Напишите хотя бы одну команду.');return{body:root,n}}
function*walk(b){for(const c of b)if(c.body)for(let k=0;k<c.n;k++)yield*walk(c.body);else yield c}
export class Program{
 constructor({body,n},f){Object.assign(this,{it:walk(body),n,x:f.pos.x,z:f.pos.z,y:0,ty:f.yaw,a:f.yaw,py:f.yaw,air:false,land:false,cur:null,line:0,t:0,still:0,end:0,wait:.5})}
 begin(c,f){this.cur=c;this.line=c.l;this.t=this.still=0;const v=c.v,k=c.c;
  if(k==='взлет'){if(this.air)throw bad(c.l,'Дрон уже в воздухе. Чтобы подняться выше, напишите вверх(5).');this.base=f.pos.y-f.agl;this.y=this.base+v;this.air=true;return}
  if(!this.air)throw bad(c.l,k==='посадка'?'Дрон уже стоит на земле.':'Дрон стоит на земле. Сначала нужна команда взлёт(5).');
  if(k==='посадка')this.land=true;
  if(k==='вперед'||k==='назад'){const s=k==='назад'?-v:v;this.x-=Math.sin(this.ty)*s;this.z-=Math.cos(this.ty)*s}
  if(k==='вверх')this.y+=v;
  if(k==='вниз'){if(this.y-v<this.base+1)throw bad(c.l,'Так дрон ударится о землю. Чтобы сесть, напишите посадка().');this.y-=v}
  if(k==='направо')this.ty-=v*Math.PI/180;if(k==='налево')this.ty+=v*Math.PI/180}
 reached(f){if(this.land)return f.grounded;return Math.hypot(this.x-f.pos.x,this.z-f.pos.z)<.25&&Math.abs(this.y-f.pos.y)<.25&&f.speed<.5&&Math.abs(f.vel.y)<.4&&Math.abs(this.ty-this.a)<.03&&Math.abs(f.yr)<.15}
 // Один шаг: пишет в input то же, что писали бы клавиши. true, когда программа закончилась.
 step(dt,f,i){Object.assign(i,{f:0,s:0,u:0,y:0});this.a+=wrap(f.yaw-this.py);this.py=f.yaw;if((this.wait-=dt)>0)return false;
  if(this.cur){this.t+=dt;this.still=this.reached(f)?this.still+dt:0;if(this.still>.2){if(this.land)this.land=this.air=false;this.cur=null}
   else if(this.t>(this.land?90:15+this.cur.v))throw bad(this.line,'Дрон не может выполнить эту команду: что-то мешает.')}
  if(!this.cur){const q=this.it.next();if(q.done)this.end+=dt;else this.begin(q.value,f)}
  if(this.air)this.fly(f,i);return this.end>1.2}
 fly(f,i){const V=f.d.spd*f.ease,s=Math.sin(f.yaw),c=Math.cos(f.yaw);let vx=(this.x-f.pos.x)*1.1,vz=(this.z-f.pos.z)*1.1;const m=Math.max(1,Math.hypot(vx,vz)/6);vx/=m;vz/=m;
  // Команда с запасом компенсирует инерцию, чтобы дрон не проскакивал точку.
  const X=f.vel.x+(vx-f.vel.x)*2.2,Z=f.vel.z+(vz-f.vel.z)*2.2,a=-(X*s+Z*c)/V,b=(X*c-Z*s)/V/.7;
  i.f=cl(a<0?a/.55:a,-1,1);i.s=cl(b,-1,1);i.y=cl(-(this.ty-this.a)*2.5/f.d.turn,-1,1);
  const up=cl((this.y-f.pos.y)*1.5,-2,3);i.u=this.land?-1:cl(up/((up<0?.26:.36)*V),-1,1)}
}

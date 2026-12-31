// Звуки: без сбоев и перегруза, петли без щелчка на стыке, высота голоса на месте.
import assert from 'node:assert/strict';
import {SOUNDS} from '../src/sound.js';
const LOOPS=['rotor','falls','stream','surf','rain','wind','leaves','fire','tractor'];
for(const k in SOUNDS){const{sr,a}=SOUNDS[k]();let p=0,s=0,j=0;for(let i=0;i<a.length;i++){assert(Number.isFinite(a[i]),k+': не число');p=Math.max(p,Math.abs(a[i]));s+=a[i]**2;if(i)j=Math.max(j,Math.abs(a[i]-a[i-1]))}assert(p<=1&&s/a.length>1e-4,k+': громкость '+p);if(LOOPS.includes(k))assert(Math.abs(a[0]-a.at(-1))<=j*1.05,k+': щелчок на стыке')}
const pitch=(k,lo,hi)=>{const{sr,a}=SOUNDS[k](),n=2048,o=sr*.25|0;let b=0,f=0;for(let q=100;q<6000;q+=5){let x=0,y=0;for(let i=0;i<n;i++){const w=6.28319*q*i/sr;x+=a[o+i]*Math.cos(w);y+=a[o+i]*Math.sin(w)}if(x*x+y*y>b){b=x*x+y*y;f=q}}assert(f>lo&&f<hi,k+': '+f+' Гц')};
pitch('owl',330,390);pitch('finch',2300,5100);
console.log('ЗВУК: ВСЁ ПРОЙДЕНО');

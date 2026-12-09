import type { Observation } from "./types";
export const median=(x:number[]):number=>{if(!x.length)return NaN;const a=[...x].sort((p,q)=>p-q),m=a.length>>1;return a.length%2?a[m]!:((a[m-1]!+a[m]!)/2)};
export const mad=(x:number[]):number=>{const m=median(x);return median(x.map(v=>Math.abs(v-m)))*1.4826};
export const quantile=(x:number[],q:number):number=>{if(!x.length)return NaN;const a=[...x].sort((p,b)=>p-b),i=(a.length-1)*Math.max(0,Math.min(1,q)),lo=Math.floor(i);return a[lo]!+(a[Math.ceil(i)]!-a[lo]!)*(i-lo)};
export const clean=(x:Observation[]):Observation[]=>x.filter(p=>Number.isFinite(p.t)&&Number.isFinite(p.value)&&p.value>0).sort((a,b)=>a.t-b.t).filter((p,i,a)=>i===0||p.t!==a[i-1]!.t);
export const slope=(x:Observation[]):number=>{if(x.length<2)return 0;const mt=x.reduce((s,p)=>s+p.t,0)/x.length,mv=x.reduce((s,p)=>s+p.value,0)/x.length;const d=x.reduce((s,p)=>s+(p.t-mt)**2,0);return d?x.reduce((s,p)=>s+(p.t-mt)*(p.value-mv),0)/d:0};
export const residuals=(x:Observation[]):number[]=>{const b=slope(x),mt=x.reduce((s,p)=>s+p.t,0)/x.length,mv=x.reduce((s,p)=>s+p.value,0)/x.length;return x.map(p=>p.value-(mv+b*(p.t-mt)))};

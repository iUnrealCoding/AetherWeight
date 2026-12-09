import type {Observation,ForecastPoint} from "./types";import {quantile,slope} from "./statistics";
export interface ForecastOptions{horizonDays?:number;simulations?:number;seed?:number;blockLength?:number}
function rng(seed:number){let s=seed>>>0;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}}
export function bootstrapForecast(data:Observation[],o:ForecastOptions={}):ForecastPoint[]{
 if(data.length<4)return [];
 const h=Math.max(1,o.horizonDays??30),n=Math.max(100,o.simulations??3000),block=Math.max(1,Math.floor(o.blockLength??3)),base=slope(data),last=data[data.length-1]!;
 const res=data.slice(1).map((p,i)=>{const dt=Math.max(1e-6,p.t-data[i]!.t);return(p.value-data[i]!.value)/dt-base});
 const rand=rng(o.seed??20261209);
 const paths:number[][]=Array.from({length:n},()=>{let v=last.value,blockStart=0,blockOffset=block;const out:number[]=[];for(let d=1;d<=h;d++){if(blockOffset>=block){blockStart=Math.floor(rand()*res.length);blockOffset=0}const e=res[(blockStart+blockOffset)%res.length]??0;blockOffset++;v=Math.max(.01,v+base+e);out.push(v)}return out});
 return Array.from({length:h},(_,i)=>{const vals=paths.map(p=>p[i]!);return{t:last.t+i+1,median:quantile(vals,.5),lower:quantile(vals,.1),upper:quantile(vals,.9)}});
}
/** Inflate bootstrap bands using out-of-sample absolute residuals.
 * Supply errors from prior expanding-window replay only; never calibrate on the
 * same observations used to score the resulting forecast. */
/** Conformal widening from prior, held-out absolute forecast errors. */
export function calibrateForecastIntervals(points:ForecastPoint[],outOfSampleErrors:number[],coverage=.8):ForecastPoint[]{
 if(!outOfSampleErrors.length)return points;
 const q=Math.min(.999,Math.max(.01,coverage)),sorted=outOfSampleErrors.map(Math.abs).filter(Number.isFinite).sort((a,b)=>a-b);
 const rank=Math.min(sorted.length-1,Math.ceil((sorted.length+1)*q)-1),radius=sorted[Math.max(0,rank)]??0;
 return points.map(p=>{const half=Math.max(p.median-p.lower,p.upper-p.median,radius);return{...p,lower:Math.max(.01,p.median-half),upper:p.median+half}});
}

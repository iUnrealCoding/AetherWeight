import type {Observation,ForecastPoint} from "./types";import {quantile,slope} from "./statistics";
export interface ForecastOptions{horizonDays?:number;simulations?:number;seed?:number;blockLength?:number}
function rng(seed:number){let s=seed>>>0;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}}
export function bootstrapForecast(data:Observation[],o:ForecastOptions={}):ForecastPoint[]{if(data.length<4)return[];const h=o.horizonDays??30,n=o.simulations??3000,block=o.blockLength??3,base=slope(data),last=data[data.length-1]!,res=data.slice(1).map((p,i)=>p.value-data[i]!.value-base*(p.t-data[i]!.t)),rand=rng(o.seed??20261209),paths:number[][]=Array.from({length:n},()=>{let v=last.value,out:number[]=[];for(let d=1;d<=h;d++){for(let k=0;k<block;k++){const e=res[Math.floor(rand()*res.length)]??0;v+=base+e/Math.sqrt(block)}out.push(Math.max(.01,v))}return out});return Array.from({length:h},(_,i)=>{const vals=paths.map(p=>p[i]!);return{t:last.t+i+1,median:quantile(vals,.5),lower:quantile(vals,.1),upper:quantile(vals,.9)}})}

/** Inflate bootstrap bands using out-of-sample absolute residuals.
 * Supply errors from prior expanding-window replay only; never calibrate on the
 * same observations used to score the resulting forecast. */
export function calibrateForecastIntervals(points:ForecastPoint[],outOfSampleErrors:number[],coverage=.8):ForecastPoint[]{
  if(!outOfSampleErrors.length)return points;
  const scale=Math.max(1,quantile(outOfSampleErrors.map(Math.abs),Math.min(.999,coverage)));
  return points.map(p=>{const half=Math.max(p.median-p.lower,p.upper-p.median)*scale;return{...p,lower:Math.max(.01,p.median-half),upper:p.median+half}});
}

import type {Observation,ReplayScore} from "./types";import {bootstrapForecast} from "./forecast";import {ensembleForecast} from "./ensemble";
export const MAX_REPLAY_WINDOWS=120;
function targetAtOrAfter(data:Observation[],start:number,horizonDays:number):number{
 const targetTime=data[start-1]!.t+horizonDays;let lo=start,hi=data.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(data[mid]!.t<targetTime)lo=mid+1;else hi=mid}
 return lo<data.length?lo:-1;
}
/** Expanding-window replay: every forecast uses only observations before its origin.
 * The target is selected by elapsed calendar days, not by row count, so sparse
 * and irregular measurement schedules do not silently change the horizon.
 * Large histories use evenly spaced origins to cap CPU and memory work. */
export function expandingReplay(data:Observation[],horizon=14,minTrain=30):ReplayScore[]{
 const scores:ReplayScore[]=[],h=Math.max(1,Number.isFinite(horizon)?horizon:14),minimum=Math.max(4,Math.floor(minTrain));
 const originStride=Math.max(1,Math.ceil(data.length/MAX_REPLAY_WINDOWS));
 for(let origin=minimum;origin<data.length;){
  const targetIndex=targetAtOrAfter(data,origin,h);if(targetIndex<0)break;
  const train=data.slice(0,origin),test=data[targetIndex]!,f=bootstrapForecast(train,{horizonDays:h,simulations:500,seed:origin}),p=f.at(-1);
  if(p)scores.push({origin,horizon:h,targetTime:test.t,actual:test.value,predicted:p.median,error:test.value-p.median,lower:p.lower,upper:p.upper});
  origin=targetIndex+originStride;
 }
 return scores;
}
export function ensembleReplay(data:Observation[],horizon=14,minTrain=30):ReplayScore[]{
 const scores:ReplayScore[]=[],h=Math.max(1,Number.isFinite(horizon)?horizon:14),minimum=Math.max(4,Math.floor(minTrain));
 const originStride=Math.max(1,Math.ceil(data.length/MAX_REPLAY_WINDOWS));
 for(let origin=minimum;origin<data.length;){
  const targetIndex=targetAtOrAfter(data,origin,h);if(targetIndex<0)break;
  const train=data.slice(0,origin),test=data[targetIndex]!,p=ensembleForecast(train,h).points.at(-1);
  if(p)scores.push({origin,horizon:h,actual:test.value,predicted:p.median,error:test.value-p.median,lower:p.lower,upper:p.upper});
  origin=targetIndex+originStride;
 }
 return scores;
}
export function tournament(scores:ReplayScore[]){
 if(!scores.length)return{count:0,mae:NaN,coverage:NaN,bias:NaN};
 return{count:scores.length,mae:scores.reduce((s,p)=>s+Math.abs(p.error),0)/scores.length,coverage:scores.filter(p=>p.actual>=p.lower&&p.actual<=p.upper).length/scores.length,bias:scores.reduce((s,p)=>s+p.error,0)/scores.length};
}

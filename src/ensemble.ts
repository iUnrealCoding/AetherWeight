import type {Observation,ForecastPoint} from "./types";import {quantile,slope,mad} from "./statistics";import {kalmanRts} from "./kalman";
export interface ModelScore{model:string;mae:number;bias:number;weight:number}
export interface EnsembleForecast{points:ForecastPoint[];scores:ModelScore[]}
type Predictor=(x:Observation[],t:number)=>number;
const predictors:Record<string,Predictor>={drift:x=>x.at(-1)!.value,linear:(x,t)=>{const b=slope(x),mt=x.reduce((s,p)=>s+p.t,0)/x.length,mv=x.reduce((s,p)=>s+p.value,0)/x.length;return mv+b*(t-mt)},kalman:(x,t)=>{const s=kalmanRts(x),last=s.at(-1)!;const v=s.length>1?(last.value-s[s.length-2]!.value)/(last.t-s[s.length-2]!.t):0;return last.value+v*(t-last.t)},medianDrift:(x,t)=>{const a=x.slice(-Math.min(14,x.length)),d=a.slice(1).map((p,i)=>(p.value-a[i]!.value)/(p.t-a[i]!.t)).sort((u,v)=>u-v),v=d[Math.floor(d.length/2)]??0;return x.at(-1)!.value+v*(t-x.at(-1)!.t)}};
export function evaluateModels(data:Observation[],horizon=7,minTrain=28):ModelScore[]{
 const errors:Record<string,number[]>={};for(const name of Object.keys(predictors))errors[name]=[];
 const h=Math.max(1,Number.isFinite(horizon)?horizon:7);let origin=Math.max(4,Math.floor(minTrain));
 while(origin<data.length){
  const targetTime=data[origin-1]!.t+h;let lo=origin,hi=data.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(data[mid]!.t<targetTime)lo=mid+1;else hi=mid}
  if(lo>=data.length)break;
  const train=data.slice(0,origin),target=data[lo]!;
  for(const [name,predict] of Object.entries(predictors))errors[name]!.push(target.value-predict(train,target.t));
  origin=lo+1;
 }
 const raw=Object.entries(errors).map(([model,e])=>({model,mae:e.length?e.reduce((s,v)=>s+Math.abs(v),0)/e.length:Infinity,bias:e.length?e.reduce((s,v)=>s+v,0)/e.length:0}));
 const finite=raw.filter(x=>Number.isFinite(x.mae));
 if(!finite.length)return raw.map(x=>({...x,mae:NaN,bias:NaN,weight:1/raw.length}));
 const scale=Math.max(1e-6,quantile(finite.map(x=>x.mae),.5)),weights=raw.map(x=>Math.exp(-Math.min(50,x.mae/scale))),total=weights.reduce((a,b)=>a+b,0)||1;
 return raw.map((x,i)=>({...x,weight:weights[i]!/total}));
}
export function ensembleForecast(data:Observation[],horizon=30,validationHorizon=7):EnsembleForecast{if(data.length<8)return{points:[],scores:[]};const scores=evaluateModels(data,validationHorizon,Math.max(8,Math.floor(data.length*.45))),active=scores.filter(s=>s.weight>0),points=Array.from({length:horizon},(_,i)=>{const t=data.at(-1)!.t+i+1;let value=0,total=0;for(const s of active){value+=predictors[s.model]!(data,t)*s.weight;total+=s.weight}const median=total?value/total:data.at(-1)!.value,spread=quantile(active.map(s=>s.mae).filter(Number.isFinite),.5)||Math.max(.05,mad(data.slice(-Math.min(30,data.length)).map(p=>p.value)));return{t,median,lower:Math.max(.01,median-1.28*spread),upper:median+1.28*spread}});return{points,scores}}

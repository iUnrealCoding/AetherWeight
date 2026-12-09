import type { Observation, ChangePoint, Regime } from "./types";
import { mad, median, slope } from "./statistics";
const cost = (x:number[], a:number, b:number) => {
  const part=x.slice(a,b), m=median(part), scale=Math.max(1e-8,mad(part));
  return part.reduce((v,z)=>v+Math.min(((z-m)/scale)**2,9),0);
};
export function pelt(data:Observation[], penalty=6, minSegment=4):ChangePoint[] {
  const x=data.map(d=>d.value), n=x.length;
  if(n<2*minSegment) return [];
  const F:number[]=Array(n+1).fill(Infinity), prev:number[]=Array(n+1).fill(-1);
  F[0]=-penalty;
  let candidates:number[]=[0];
  for(let t=minSegment;t<=n;t++){
    for(const s of candidates){
      if(t-s<minSegment) continue;
      const v=(F[s]??Infinity)+cost(x,s,t)+penalty;
      if(v<(F[t]??Infinity)){F[t]=v;prev[t]=s;}
    }
    const ft=F[t]??Infinity;
    candidates=candidates.filter(s=>(F[s]??Infinity)+cost(x,s,t)<ft+penalty);
    candidates.push(t-minSegment);
  }
  const cps:ChangePoint[]=[];let k=n;
  while(k>0 && (prev[k]??-1)>0){
    const j=prev[k]??0;
    const left=x.slice(Math.max(0,j-minSegment),j),right=x.slice(j,Math.min(n,j+minSegment));
    const delta=Math.abs(median(left)-median(right)),scale=Math.max(1e-8,mad(x));
    cps.push({index:j,score:delta/scale,confidence:1-Math.exp(-delta/scale)});k=j;
  }
  return cps.reverse();
}
export function regimes(data:Observation[],points:ChangePoint[]):Regime[]{
  const edges=[0,...points.map(p=>p.index),data.length];
  return edges.slice(0,-1).map((s,i)=>{
    const a=data.slice(s,edges[i+1]??data.length),vals=a.map(p=>p.value);
    return {start:s,end:edges[i+1]??data.length,slope:slope(a),mean:median(vals),volatility:mad(vals),confidence:Math.min(1,a.length/12)};
  });
}
// Approximate Bayesian online change probability under a constant hazard and Gaussian predictive model.
export function bayesianChangeProbability(data:Observation[],hazard=1/30):number[]{
  if(!data.length)return [];
  const out:number[]=[];let run=[1],means=[data[0]!.value],vars=[1];
  for(let i=0;i<data.length;i++){
    const y=data[i]!.value;let cp=0;const next:number[]=[],nm:number[]=[],nv:number[]=[];
    for(let r=0;r<run.length;r++){
      const variance=(vars[r]??1)+0.05,err=y-(means[r]??y);
      const pred=Math.exp(-.5*err*err/variance)/Math.sqrt(2*Math.PI*variance),mass=(run[r]??0)*pred;
      cp+=mass*hazard;next.push(mass*(1-hazard));nm.push((means[r]??y)+err/(i+2));nv.push(Math.max(.01,variance*.98));
    }
    next.unshift(cp);nm.unshift(y);nv.unshift(1);
    const total=next.reduce((a,b)=>a+b,0)||1;
    run=next.map(v=>v/total).slice(0,200);means=nm.slice(0,200);vars=nv.slice(0,200);out.push(run[0]??0);
  }
  return out;
}

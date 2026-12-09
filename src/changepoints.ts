import type { Observation, ChangePoint, Regime } from "./types";
import { mad, median, slope } from "./statistics";
/** PELT with robustly winsorized SSE segment costs and O(1) prefix-sum cost queries. */
export function pelt(data:Observation[],penalty=6,minSegment=4):ChangePoint[]{
 const x=data.map(d=>d.value),n=x.length;if(n<2*minSegment)return[];
 const center=median(x),scale=Math.max(1e-8,mad(x)),clipped=x.map(v=>(Math.max(center-4*scale,Math.min(center+4*scale,v))-center)/scale);
 const sum:number[]=Array(n+1).fill(0),sq:number[]=Array(n+1).fill(0);
 for(let i=0;i<n;i++){sum[i+1]=sum[i]!+clipped[i]!;sq[i+1]=sq[i]!+clipped[i]!*clipped[i]!}
 const cost=(a:number,b:number)=>{const count=b-a,s=sum[b]!-sum[a]!,ss=sq[b]!-sq[a]!;return Math.max(0,ss-s*s/count)};
 const F:number[]=Array(n+1).fill(Infinity),prev:number[]=Array(n+1).fill(-1);F[0]=-penalty;
 let candidates:number[]=[0];
 for(let t=minSegment;t<=n;t++){
  let best=Infinity,bestStart=-1;
  for(const s of candidates){if(t-s<minSegment)continue;const v=F[s]!+cost(s,t)+penalty;if(v<best){best=v;bestStart=s}}
  F[t]=best;prev[t]=bestStart;
  if(Number.isFinite(best)){candidates=candidates.filter(s=>F[s]!+cost(s,t)<best+1e-10);candidates.push(t)}
 }
 const cps:ChangePoint[]=[];let k=n;
 while(k>0&&(prev[k]??-1)>0){const j=prev[k]!,left=x.slice(Math.max(0,j-minSegment),j),right=x.slice(j,Math.min(n,j+minSegment));const delta=Math.abs(median(left)-median(right)),score=delta/scale;cps.push({index:j,score,confidence:1-Math.exp(-score)});k=j}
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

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
/**
 * Bayesian online change-point detection with a Gaussian likelihood and known
 * robustly estimated observation variance. Each run-length hypothesis carries
 * its own conjugate Normal posterior for the local mean. Probabilities are
 * normalized in log space and the oldest run lengths are truncated to bound
 * worker memory.
 */
export function bayesianChangeProbability(data:Observation[],hazard=1/30):number[]{
 if(!data.length)return [];
 if(data.some(p=>!Number.isFinite(p.value)))return [];
 const h=Math.min(.5,Math.max(1e-4,Number.isFinite(hazard)?hazard:1/30));
 const differences=data.slice(1).map((p,i)=>p.value-data[i]!.value);
 const center=median(differences),noiseScale=Math.max(.01,mad(differences)/.6745/Math.SQRT2);
 const observationVariance=noiseScale*noiseScale;
 const priorMean=data[0]!.value,priorVariance=Math.max(observationVariance*4,1e-4);
 const logPdf=(y:number,m:number,v:number)=>-.5*(Math.log(2*Math.PI*v)+(y-m)*(y-m)/v);
 const update=(y:number,m:number,v:number)=>{const total=v+observationVariance,k=v/total;return{mean:m+k*(y-m),variance:Math.max(1e-12,(1-k)*v)}};
 let probabilities=[1],means=[priorMean],variances=[priorVariance];
 const out=[0],maxRunLength=200;
 for(let i=1;i<data.length;i++){
  const y=data[i]!.value,priorLog=logPdf(y,priorMean,priorVariance+observationVariance);
  const logs=[Math.log(h)+priorLog,...probabilities.map((prob,r)=>Math.log(Math.max(prob,1e-300))+Math.log1p(-h)+logPdf(y,means[r]!,variances[r]!+observationVariance))];
  const maxLog=Math.max(...logs),masses=logs.map(v=>Math.exp(v-maxLog)),sum=masses.reduce((a,b)=>a+b,0)||1;
  const cp=update(y,priorMean,priorVariance),nextMeans=[cp.mean],nextVariances=[cp.variance];
  for(let r=0;r<probabilities.length;r++){const s=update(y,means[r]!,variances[r]!);nextMeans.push(s.mean);nextVariances.push(s.variance)}
  probabilities=masses.map(v=>v/sum).slice(0,maxRunLength);
  const kept=probabilities.reduce((a,b)=>a+b,0)||1;probabilities=probabilities.map(v=>v/kept);
  means=nextMeans.slice(0,maxRunLength);variances=nextVariances.slice(0,maxRunLength);
  out.push(probabilities[0]??0);
 }
 return out;
}

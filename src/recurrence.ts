export interface Rqa{recurrenceRate:number;determinism:number;meanDiagonal:number;recurrencePoints:number}
export const MAX_RQA_SAMPLES=1200;
/**
 * Phase-space recurrence quantification for a univariate series. Delay vectors
 * are compared with Euclidean distance; the main diagonal and its immediate
 * neighbours are excluded (Theiler window = 1). Long inputs are deterministically
 * sampled to bound O(n² × embeddingDimension) browser work.
 */
export function recurrenceQuantification(x:number[],radius?:number,minDiagonal=2,embeddingDimension=3,delay=1):Rqa{
 const finite=x.filter(Number.isFinite),n0=finite.length;
 const dim=Math.max(1,Math.min(8,Math.floor(Number.isFinite(embeddingDimension)?embeddingDimension:3)));
 const lag=Math.max(1,Math.floor(Number.isFinite(delay)?delay:1));
 const sampled=n0>MAX_RQA_SAMPLES?Array.from({length:MAX_RQA_SAMPLES},(_,i)=>finite[Math.round(i*(n0-1)/(MAX_RQA_SAMPLES-1))]!):finite;
 const n=sampled.length-(dim-1)*lag;
 if(n<3)return{recurrenceRate:0,determinism:0,meanDiagonal:0,recurrencePoints:0};
 const mean=sampled.reduce((s,v)=>s+v,0)/sampled.length;
 const variance=sampled.reduce((s,v)=>s+(v-mean)**2,0)/sampled.length;
 const threshold=Number.isFinite(radius)&&radius!>0?radius!:Math.max(1e-9,.2*Math.sqrt(variance*dim));
 const vectors=Array.from({length:n},(_,i)=>Array.from({length:dim},(_,j)=>sampled[i+j*lag]!));
 const minLine=Math.max(2,Math.floor(Number.isFinite(minDiagonal)?minDiagonal:2));
 let total=0,diagonalPoints=0,lineCount=0,lineSum=0;
 // Each recurrence pair is visited once. Diagonal runs correspond to parallel
 // segments in the recurrence plot and are the basis of determinism.
 for(let offset=2;offset<n;offset++){
  let run=0;
  for(let i=0;i<n-offset;i++){
   let d2=0;for(let j=0;j<dim;j++){const d=vectors[i]![j]!-vectors[i+offset]![j]!;d2+=d*d}
   if(Math.sqrt(d2)<=threshold){total++;run++}
   else{if(run>=minLine){diagonalPoints+=run;lineCount++;lineSum+=run}run=0}
  }
  if(run>=minLine){diagonalPoints+=run;lineCount++;lineSum+=run}
 }
 const pairs=(n-1)*(n-2)/2;
 return{recurrenceRate:pairs?total/pairs:0,determinism:total?Math.min(1,diagonalPoints/total):0,meanDiagonal:lineCount?lineSum/lineCount:0,recurrencePoints:total};
}

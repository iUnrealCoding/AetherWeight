export interface Rqa{recurrenceRate:number;determinism:number;meanDiagonal:number;recurrencePoints:number}
export const MAX_RQA_SAMPLES=2500;
/**
 * Recurrence quantification using an upper-triangular scan. The default radius
 * is based on centered standard deviation (not RMS around zero), so changing
 * the absolute weight level does not make every point recurrent. Large series
 * are deterministically downsampled to bound quadratic work and memory.
 */
export function recurrenceQuantification(x:number[],radius?:number,minDiagonal=2):Rqa{
 const finite=x.filter(Number.isFinite),n0=finite.length;
 if(n0<3)return{recurrenceRate:0,determinism:0,meanDiagonal:0,recurrencePoints:0};
 const values=n0>MAX_RQA_SAMPLES?Array.from({length:MAX_RQA_SAMPLES},(_,i)=>finite[Math.round(i*(n0-1)/(MAX_RQA_SAMPLES-1))]!):finite;
 const n=values.length,mean=values.reduce((s,v)=>s+v,0)/n;
 const variance=values.reduce((s,v)=>s+(v-mean)**2,0)/n;
 const threshold=Number.isFinite(radius)&&radius!>0?radius!:Math.max(1e-9,.2*Math.sqrt(variance));
 const minLine=Math.max(2,Math.floor(Number.isFinite(minDiagonal)?minDiagonal:2));
 let total=0,diagonalPoints=0,lineCount=0,lineSum=0;
 // Only positive offsets are scanned, so each unordered pair is counted once.
 for(let offset=1;offset<n;offset++){
  let run=0;
  for(let i=0;i<n-offset;i++){
   if(Math.abs(values[i]!-values[i+offset]!)<=threshold){total++;run++}
   else{if(run>=minLine){diagonalPoints+=run;lineCount++;lineSum+=run}run=0}
  }
  if(run>=minLine){diagonalPoints+=run;lineCount++;lineSum+=run}
 }
 const pairs=n*(n-1)/2;
 return{recurrenceRate:total/pairs,determinism:total?Math.min(1,diagonalPoints/total):0,meanDiagonal:lineCount?lineSum/lineCount:0,recurrencePoints:total};
}

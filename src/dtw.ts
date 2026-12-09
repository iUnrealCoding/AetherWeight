export const MAX_DTW_SAMPLES=500;
function bounded(values:number[]):number[]{return values.length<=MAX_DTW_SAMPLES?values:Array.from({length:MAX_DTW_SAMPLES},(_,i)=>values[Math.round(i*(values.length-1)/(MAX_DTW_SAMPLES-1))]!)}
/** Sakoe-Chiba constrained DTW, rolling-row memory, normalized by path length. */
export function dtw(a0:number[],b0:number[],window=Math.ceil(Math.max(a0.length,b0.length)*.1)):number{
 if(!a0.length||!b0.length||a0.some(v=>!Number.isFinite(v))||b0.some(v=>!Number.isFinite(v)))return Infinity;
 const a=bounded(a0),b=bounded(b0),w=Math.max(Math.floor(Number.isFinite(window)?window:0),Math.abs(a.length-b.length));
 let prev=Array(b.length+1).fill(Infinity) as number[];prev[0]=0;
 for(let i=1;i<=a.length;i++){
  const cur=Array(b.length+1).fill(Infinity) as number[];
  for(let j=Math.max(1,i-w);j<=Math.min(b.length,i+w);j++)cur[j]=Math.abs(a[i-1]!-b[j-1]!)+Math.min(cur[j-1]!,prev[j]!,prev[j-1]!);
  prev=cur;
 }
 return prev[b.length]!/Math.max(a.length,b.length);
}

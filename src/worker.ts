/// <reference lib="webworker" />
import {kalmanRts} from "./kalman";import {pelt,bayesianChangeProbability,regimes} from "./changepoints";import {lombScargle} from "./cycles";import {bootstrapForecast,calibrateForecastIntervals} from "./forecast";import {recurrenceQuantification} from "./recurrence";import {dtw} from "./dtw";import {haarWavelet,waveletDenoise} from "./wavelet";import {ensembleForecast} from "./ensemble";import {expandingReplay,tournament} from "./replay";import type {Observation} from "./types";import {MAX_ANALYSIS_OBSERVATIONS} from "./limits";
type Request={id:string;data:Observation[];compare?:number[]};
function validate(data:Observation[]){
 if(!Array.isArray(data)||data.length<4)throw new Error("At least four valid measurements are required for analysis.");
 if(data.length>MAX_ANALYSIS_OBSERVATIONS)throw new Error(`Analysis is limited to ${MAX_ANALYSIS_OBSERVATIONS.toLocaleString()} observations to keep browser processing responsive. Narrow the date range or split the import.`);
 for(let i=0;i<data.length;i++){
  const p=data[i]!;
  if(!Number.isFinite(p.t)||!Number.isFinite(p.value)||p.value<=0)throw new Error(`Measurement ${i+1} has an invalid date or weight.`);
  if(i>0&&p.t<=data[i-1]!.t)throw new Error("Measurements must have unique dates and be sorted from oldest to newest.");
 }
}
self.onmessage=(event:MessageEvent<Request>)=>{
 const{id,data,compare=[]}=event.data;
 try{
  validate(data);
  if(!Array.isArray(compare)||compare.some(v=>!Number.isFinite(v)))throw new Error("Comparison series must contain only finite numbers.");
  const cp=pelt(data),replay=expandingReplay(data,30,30),mc=calibrateForecastIntervals(bootstrapForecast(data),replay.map(p=>p.error),.8);
  const half=Math.floor(data.length/2),reference=data.slice(0,half).map(p=>p.value),recent=data.slice(-half).map(p=>p.value);
  const normalize=(values:number[])=>{const mean=values.reduce((s,v)=>s+v,0)/values.length,sd=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/values.length)||1;return values.map(v=>(v-mean)/sd)};
  const similarity=compare.length?dtw(normalize(data.map(p=>p.value)),normalize(compare)):half>=4?dtw(normalize(recent),normalize(reference)):null;
  self.postMessage({id,ok:true,result:{smooth:kalmanRts(data),changePoints:cp,bayesianChange:bayesianChangeProbability(data),regimes:regimes(data,cp),cycles:lombScargle(data),wavelets:haarWavelet(data.map(p=>p.value)),denoised:waveletDenoise(data.map(p=>p.value)),forecast:mc,calibrationSamples:replay.length,replay,tournament:tournament(replay),ensemble:ensembleForecast(data),recurrence:recurrenceQuantification(data.map(p=>p.value)),dtw:similarity}});
 }catch(e){self.postMessage({id,ok:false,error:e instanceof Error?e.message:String(e)})}
};
export {};

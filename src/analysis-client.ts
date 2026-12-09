import type {Observation} from "./types";
export interface AnalysisResult {smooth:unknown[];changePoints:unknown[];bayesianChange:number[];regimes:unknown[];cycles:unknown[];wavelets:unknown[];denoised:number[];forecast:unknown[];calibrationSamples:number;replay:{origin:number;horizon:number;targetTime:number;actual:number;predicted:number;error:number;lower:number;upper:number}[];tournament:{count:number;mae:number;coverage:number;bias:number};ensemble:unknown;recurrence:unknown;dtw:number|null}
type WorkerReply={id:string;ok:boolean;result?:AnalysisResult;error?:string};
export class AnalysisWorkerClient{
 private worker:Worker;private pending=new Map<string,{resolve:(v:AnalysisResult)=>void;reject:(e:Error)=>void}>();
 constructor(worker:Worker){this.worker=worker;worker.addEventListener("message",this.onMessage);worker.addEventListener("error",this.onError);worker.addEventListener("messageerror",this.onMessageError)}
 private onMessage=(event:MessageEvent<WorkerReply>)=>{const p=this.pending.get(event.data.id);if(!p)return;this.pending.delete(event.data.id);if(event.data.ok&&event.data.result)p.resolve(event.data.result);else p.reject(new Error(event.data.error??"Analysis worker failed"))};
 private onError=(event:ErrorEvent)=>{for(const p of this.pending.values())p.reject(new Error(event.message||"Analysis worker crashed"));this.pending.clear()};
 private onMessageError=()=>{for(const p of this.pending.values())p.reject(new Error("Analysis worker returned an unreadable message"));this.pending.clear()};
 analyze(data:Observation[],compare:number[]=[]):Promise<AnalysisResult>{const id=typeof crypto!=="undefined"&&"randomUUID"in crypto?crypto.randomUUID():String(Date.now())+"-"+Math.random();return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});try{this.worker.postMessage({id,data,compare})}catch(error){this.pending.delete(id);reject(error instanceof Error?error:new Error(String(error)))}})}
 dispose(){this.worker.removeEventListener("message",this.onMessage);this.worker.removeEventListener("error",this.onError);this.worker.removeEventListener("messageerror",this.onMessageError);this.worker.terminate();for(const p of this.pending.values())p.reject(new Error("Analysis worker disposed"));this.pending.clear()}
}
export function createAnalysisWorker():AnalysisWorkerClient{return new AnalysisWorkerClient(new Worker(new URL("./worker.ts",import.meta.url),{type:"module",name:"aetherweight-analysis"}))}

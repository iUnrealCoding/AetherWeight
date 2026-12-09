import {describe,it,expect} from "vitest";
import {kalmanRts,haarWavelet,waveletDenoise,ensembleForecast,evaluateModels,ensembleReplay,expandingReplay,tournament,calibrateForecastIntervals,bootstrapForecast} from "../src";
const series=(n:number,fn:(i:number)=>number)=>Array.from({length:n},(_,i)=>({t:i,value:fn(i)}));
describe("extended forecasting and signal analysis",()=>{
 it("RTS smoother estimates latent velocity and finite uncertainty",()=>{const s=kalmanRts(series(60,i=>80-.04*i+(i%2?.15:-.15)));expect(s.at(-1)!.velocity).toBeCloseTo(-.04,1);expect(s.every(p=>Number.isFinite(p.variance)&&p.variance>=0)).toBe(true)});
 it("decomposes a signal into Haar detail levels",()=>{const w=haarWavelet([1,1,1,1,2,2,2,2]);expect(w.length).toBe(3);expect(w[0]!.detail).toHaveLength(4)});
 it("denoises without changing signal length",()=>{const x=[1,1,1.1,10,1,1,1];expect(waveletDenoise(x)).toHaveLength(x.length)});
 it("produces normalized model weights",()=>{const s=evaluateModels(series(100,i=>80-.02*i+Math.sin(i/5)),7,30);expect(s.reduce((a,b)=>a+b.weight,0)).toBeCloseTo(1,6);expect(s.every(v=>v.weight>=0)).toBe(true)});
 it("uses a stable equal-weight ensemble before validation windows exist",()=>{const e=ensembleForecast(series(12,i=>80-.02*i),7);expect(e.points).toHaveLength(7);expect(e.scores.every(s=>Number.isFinite(s.weight))).toBe(true);expect(e.scores.reduce((s,p)=>s+p.weight,0)).toBeCloseTo(1,6);expect(e.points.every(p=>p.lower<=p.median&&p.median<=p.upper)).toBe(true)});
 it("block bootstrap preserves daily drift instead of multiplying it by block length",()=>{const x=series(50,i=>80-.02*i);const f=bootstrapForecast(x,{horizonDays:1,simulations:200,blockLength:4});expect(f[0]!.median).toBeCloseTo(79,2)});
it("creates an ensemble forecast",()=>{const e=ensembleForecast(series(80,i=>80-.02*i),14);expect(e.points).toHaveLength(14);expect(e.scores.length).toBeGreaterThan(1)});
 it("replay evaluates the calendar-day horizon on irregular dates",()=>{const x=Array.from({length:60},(_,i)=>({t:i*2+(i%3),value:80+i}));const r=expandingReplay(x,5,20);expect(r[0]!.targetTime).toBeGreaterThanOrEqual(x[19]!.t+5);expect(r[0]!.targetTime).toBe(x.find(p=>p.t>=x[19]!.t+5)!.t)});
 it("runs the ensemble tournament out of sample",()=>{const r=ensembleReplay(series(80,i=>80-.01*i),7,30);expect(tournament(r).count).toBe(r.length)});
 it("widens forecast intervals by held-out absolute residual quantile",()=>{const f=bootstrapForecast(series(40,i=>80+i*.01),{horizonDays:2,simulations:100});const c=calibrateForecastIntervals(f,[2,3,4,5]);expect(c[0]!.upper-c[0]!.median).toBeGreaterThanOrEqual(4)});
});

import {describe,it,expect} from "vitest";
import {recurrenceQuantification,MAX_RQA_SAMPLES} from "../src/recurrence";
import {MAX_IMPORT_FILE_BYTES,MAX_IMPORT_RECORDS,parseJson,parseRows,readMeasurementFile} from "../src/import";
import {pelt,bayesianChangeProbability} from "../src/changepoints";
import type {Observation} from "../src/types";

describe("bounded analysis and import hardening",()=>{
 it("uses a centered recurrence threshold independent of absolute measurement level",()=>{
  const values=Array.from({length:80},(_,i)=>80+Math.sin(i/4));
  const shifted=values.map(v=>v+1000);
  expect(recurrenceQuantification(shifted).recurrenceRate).toBeCloseTo(recurrenceQuantification(values).recurrenceRate,8);
 });
 it("keeps determinism bounded and recurrence counts in the upper triangle",()=>{
  const result=recurrenceQuantification(Array.from({length:80},(_,i)=>Math.sin(i/3)));
  expect(result.determinism).toBeGreaterThanOrEqual(0);
  expect(result.determinism).toBeLessThanOrEqual(1);
  expect(result.recurrencePoints).toBeLessThanOrEqual(80*79/2);
 });
 it("caps quadratic recurrence work by deterministic sampling",()=>{
  const result=recurrenceQuantification(Array.from({length:3000},(_,i)=>Math.sin(i/9)));
  expect(result.recurrencePoints).toBeLessThanOrEqual(MAX_RQA_SAMPLES*(MAX_RQA_SAMPLES-1)/2);
 });
 it("makes PELT segmentation invariant to a change of weight units",()=>{
  const data:Observation[]=Array.from({length:100},(_,i)=>({t:i,value:70+Math.sin(i*.7)*.12+(i>=50?3:0)}));
  const pounds=data.map(p=>({...p,value:p.value*2.20462262}));
  expect(pelt(pounds).map(p=>p.index)).toEqual(pelt(data).map(p=>p.index));
 });
 it("produces bounded Bayesian change probabilities and reacts to a sustained level shift",()=>{
  const data:Observation[]=Array.from({length:80},(_,i)=>({t:i,value:i<40?70:74}));
  const probabilities=bayesianChangeProbability(data);
  expect(probabilities).toHaveLength(data.length);
  expect(probabilities.every(p=>Number.isFinite(p)&&p>=0&&p<=1)).toBe(true);
  expect(probabilities[40]!).toBeGreaterThan(probabilities[10]!);
 });
 it("rejects imports with more than the supported measurement count",()=>{
  const rows=Array.from({length:MAX_IMPORT_RECORDS+1},(_,i)=>({date:`2024-01-${String(i%28+1).padStart(2,"0")}`,weight_kg:80}));
  expect(()=>parseRows(rows)).toThrow(/Import limit exceeded/);
 });
 it("rejects malformed JSON measurement arrays instead of throwing on null rows",()=>{\n  expect(()=>parseJson("[null]")).toThrow(/Every JSON measurement must be an object/);\n });\n it("rejects oversized files before attempting to read them",async()=>{
  const file={name:"large.csv",size:MAX_IMPORT_FILE_BYTES+1} as File;
  await expect(readMeasurementFile(file)).rejects.toThrow(/25 MB/);
 });
 it("rejects unsupported file types explicitly",async()=>{
  const file=new File(["data"],"measurements.exe",{type:"application/octet-stream"});
  await expect(readMeasurementFile(file)).rejects.toThrow(/Unsupported file type/);
 });
});

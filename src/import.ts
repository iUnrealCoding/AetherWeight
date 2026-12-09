import Papa from "papaparse";
import JSZip from "jszip";
import type {Observation} from "./types";
import {MAX_ANALYSIS_OBSERVATIONS} from "./limits";
import {median} from "./statistics";
const DAY=86400000;
export const MAX_IMPORT_FILE_BYTES=250*1024*1024;
export const MAX_IMPORT_EXPANDED_BYTES=500*1024*1024;
export const MAX_IMPORT_ENTRY_BYTES=250*1024*1024;
export const MAX_IMPORT_ZIP_ENTRIES=200;
export const MAX_IMPORT_RECORDS=MAX_ANALYSIS_OBSERVATIONS;

/** Collapse same-calendar-day readings deterministically using the median.
 * This avoids letting ZIP entry order decide which measurement survives and
 * limits the influence of accidental duplicate or anomalous same-day values. */
export function collapseDailyObservations(data:Observation[]):Observation[]{
 const groups=new Map<number,number[]>();
 for(const point of data){
  if(!Number.isFinite(point.t)||!Number.isFinite(point.value)||point.value<=0)continue;
  const day=Math.floor(point.t),values=groups.get(day)??[];
  values.push(point.value);groups.set(day,values);
 }
 return [...groups].map(([t,values])=>({t,value:median(values)})).sort((a,b)=>a.t-b.t);
}

/**
 * Parse Apple Health's "YYYY-MM-DD HH:mm:ss +HHMM" timestamps.
 * The space separator and colonless timezone are accepted by Chromium but
 * are not consistently parsed by Safari. Normalize to ISO-8601 first.
 */
export function parseDateMilliseconds(raw:string):number{
 const value=raw.trim();
 const apple=value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)(?:\s*(Z|[+-]\d{2}:?\d{2}))?$/i);
 if(apple){
  let zone=apple[3]??"Z";
  if(zone!=="Z"&&!zone.includes(":"))zone=zone.slice(0,3)+":"+zone.slice(3);
  return Date.parse(apple[1]+"T"+apple[2]+zone);
 }
 return Date.parse(value);
}
/** Preserve the calendar date written by the source for day-level records.
 * Converting a local timestamp to UTC before flooring can move readings just
 * after local midnight onto the previous day. */
export function parseDateDay(raw:string):number{
 const value=raw.trim(),calendar=value.match(/^(\\d{4}-\\d{2}-\\d{2})[ T]/);
 if(calendar){const day=Date.parse(calendar[1]+"T00:00:00Z")/DAY;return Number.isFinite(day)?Math.floor(day):NaN}
 const milliseconds=parseDateMilliseconds(value);return Number.isFinite(milliseconds)?Math.floor(milliseconds/DAY):NaN;
}
const supported=(name:string)=>/\.(csv|tsv|json|xml)$/i.test(name);
function enforceTextSize(text:string,name:string){if(new TextEncoder().encode(text).byteLength>MAX_IMPORT_ENTRY_BYTES)throw new Error(`The expanded file ${name} exceeds the 250 MB per-file import limit.`)}
export function parseRows(rows:Record<string,unknown>[]):Observation[]{
 if(rows.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} measurements can be analyzed at once.`);
 const out:Observation[]=[];
 for(const row of rows){
  const keys=Object.keys(row),find=(terms:string[])=>keys.find(k=>terms.some(t=>k.toLowerCase().includes(t))),dateKey=find(["date","time","timestamp","datetime"]),weightKey=find(["weight","mass","value"]),unitKey=find(["unit"]);
  if(!dateKey||!weightKey)continue;
  const rawDate=row[dateKey],rawText=String(rawDate).trim(),numeric=Number(rawDate),rawValue=Number(row[weightKey]);let t:number;
  if((typeof rawDate==="number"||/^\d+(\.\d+)?$/.test(rawText))&&Number.isFinite(numeric)){t=numeric>1e12?numeric/DAY:numeric>1e9?numeric/86400:numeric>20000&&numeric<100000?numeric-25569:numeric}
  else{t=parseDateDay(rawText)}
  const unit=String(unitKey?row[unitKey]:weightKey.toLowerCase().includes("lb")?"lb":"kg").toLowerCase(),value=unit.includes("lb")||unit.includes("pound")?rawValue*.45359237:rawValue;
  if(Number.isFinite(t)&&Number.isFinite(value)&&value>0)out.push({t:Math.floor(t),value});
  if(out.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} valid measurements can be analyzed at once.`);
 }
 return out;
}
export function parseJson(text:string):Observation[]{const parsed=JSON.parse(text) as unknown;const rows=Array.isArray(parsed)?parsed:parsed&&typeof parsed==="object"&&"records"in parsed?(parsed as {records:unknown}).records:[];if(!Array.isArray(rows))throw new Error("JSON import must be an array of measurements or an object containing a records array.");const objects=rows.filter((row):row is Record<string,unknown>=>!!row&&typeof row==="object"&&!Array.isArray(row));if(objects.length!==rows.length)throw new Error("Every JSON measurement must be an object with date and weight fields.");return parseRows(objects)}
export function parseTabular(text:string,name:string):Observation[]{const parsed=Papa.parse<Record<string,unknown>>(text,{header:true,skipEmptyLines:true,delimiter:name.toLowerCase().endsWith(".tsv")?"\t":""});const fatal=parsed.errors.find(e=>e.type==="Quotes"||e.type==="Delimiter");if(fatal)throw new Error(`Could not parse ${name}: ${fatal.message}`);return parseRows(parsed.data)}
function parseAppleHealthXml(text:string):Observation[]{
 // Apple Health exports commonly include a harmless <!DOCTYPE HealthData> declaration.
 // This parser never resolves external entities or builds a DOM, so allow DOCTYPE but reject entity declarations.
 if(/<!ENTITY\b/i.test(text))throw new Error("XML entity declarations are not accepted.");
 // Scan Record tags directly instead of constructing a full DOM tree. Apple Health
 // exports can be hundreds of MB, and DOMParser multiplies their memory footprint.
 const out:Observation[]=[];
 let bodyMassRecords=0;
 const records=/<Record\b([^>]*)\/?\s*>/gi;
 for(const match of text.matchAll(records)){
  const attributes:Record<string,string>={};
  for(const attr of match[1]!.matchAll(/([\w:.-]+)\s*=\s*(["'])(.*?)\2/g))attributes[attr[1]!]=attr[3]!;
  if(attributes.type!=="HKQuantityTypeIdentifierBodyMass")continue;
  bodyMassRecords++;
  const t=parseDateDay(attributes.startDate??""),v=Number(attributes.value),unit=attributes.unit??"kg",value=unit.toLowerCase().includes("lb")?v*.45359237:v;
  if(Number.isFinite(t)&&Number.isFinite(value)&&value>0)out.push({t:Math.floor(t),value});
  if(out.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} measurements can be analyzed at once.`);
 }
 if(bodyMassRecords>0&&out.length===0)throw new Error(`Found ${bodyMassRecords} Apple Health body-mass records, but none had a valid timestamp and positive weight. The export may be malformed or its date format may be unsupported.`);
 return out;
}
export async function readMeasurementFile(file:File):Promise<Observation[]>{
 if(file.size>MAX_IMPORT_FILE_BYTES)throw new Error("Import file exceeds the 250 MB upload limit.");
 const name=file.name.toLowerCase();
 if(name.endsWith(".zip")){
  const zip=await JSZip.loadAsync(file),entries=Object.values(zip.files).filter(entry=>!entry.dir&&supported(entry.name));
  if(entries.length>MAX_IMPORT_ZIP_ENTRIES)throw new Error(`ZIP imports may contain at most ${MAX_IMPORT_ZIP_ENTRIES} supported files.`);
  const declaredSizes=entries.map(entry=>(entry as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize);
  if(declaredSizes.every((size):size is number=>typeof size==="number")&&declaredSizes.reduce((sum,size)=>sum+size,0)>MAX_IMPORT_EXPANDED_BYTES)throw new Error("Expanded ZIP contents exceed the 500 MB total import limit.");
  const all:Observation[]=[];let expanded=0;
  for(const entry of entries){
   const declared=(entry as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize;
   if(typeof declared==="number"&&declared>MAX_IMPORT_ENTRY_BYTES)throw new Error(`Expanded ZIP entry ${entry.name} exceeds the 250 MB per-file limit.`);
   const bytes=await entry.async("uint8array");expanded+=bytes.byteLength;
   if(bytes.byteLength>MAX_IMPORT_ENTRY_BYTES)throw new Error(`Expanded ZIP entry ${entry.name} exceeds the 250 MB per-file limit.`);
   if(expanded>MAX_IMPORT_EXPANDED_BYTES)throw new Error("Expanded ZIP contents exceed the 500 MB total import limit.");
   const text=new TextDecoder("utf-8",{fatal:false}).decode(bytes);
   all.push(...(entry.name.toLowerCase().endsWith(".json")?parseJson(text):entry.name.toLowerCase().endsWith(".xml")?parseAppleHealthXml(text):parseTabular(text,entry.name)));
   if(all.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} measurements can be analyzed at once.`);
  }
  return all;
 }
 if(!supported(name))throw new Error("Unsupported file type. Use CSV, TSV, JSON, Apple Health XML, or ZIP.");
 const text=await file.text();enforceTextSize(text,name);
 if(name.endsWith(".json"))return parseJson(text);
 if(name.endsWith(".xml"))return parseAppleHealthXml(text);
 return parseTabular(text,name);
}

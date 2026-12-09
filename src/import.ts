import Papa from "papaparse";
import JSZip from "jszip";
import type {Observation} from "./types";
const DAY=86400000;
export const MAX_IMPORT_FILE_BYTES=100*1024*1024;
export const MAX_IMPORT_EXPANDED_BYTES=250*1024*1024;
export const MAX_IMPORT_ENTRY_BYTES=50*1024*1024;
export const MAX_IMPORT_ZIP_ENTRIES=100;
export const MAX_IMPORT_RECORDS=10000;
const supported=(name:string)=>/\.(csv|tsv|json|xml)$/i.test(name);
function enforceTextSize(text:string,name:string){if(new TextEncoder().encode(text).byteLength>MAX_IMPORT_ENTRY_BYTES)throw new Error(`The expanded file ${name} exceeds the 50 MB per-file import limit.`)}
export function parseRows(rows:Record<string,unknown>[]):Observation[]{
 if(rows.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} measurements can be analyzed at once.`);
 const out:Observation[]=[];
 for(const row of rows){
  const keys=Object.keys(row),find=(terms:string[])=>keys.find(k=>terms.some(t=>k.toLowerCase().includes(t))),dateKey=find(["date","time","timestamp","datetime"]),weightKey=find(["weight","mass","value"]),unitKey=find(["unit"]);
  if(!dateKey||!weightKey)continue;
  const rawDate=row[dateKey],rawText=String(rawDate).trim(),numeric=Number(rawDate),rawValue=Number(row[weightKey]);let t:number;
  if((typeof rawDate==="number"||/^\d+(\.\d+)?$/.test(rawText))&&Number.isFinite(numeric)){t=numeric>1e12?numeric/DAY:numeric>1e9?numeric/86400:numeric>20000&&numeric<100000?numeric-25569:numeric}
  else{const parsed=Date.parse(rawText);t=Number.isFinite(parsed)?parsed/DAY:NaN}
  const unit=String(unitKey?row[unitKey]:weightKey.toLowerCase().includes("lb")?"lb":"kg").toLowerCase(),value=unit.includes("lb")||unit.includes("pound")?rawValue*.45359237:rawValue;
  if(Number.isFinite(t)&&Number.isFinite(value)&&value>0)out.push({t:Math.floor(t),value});
  if(out.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} valid measurements can be analyzed at once.`);
 }
 return out;
}
export function parseJson(text:string):Observation[]{const parsed=JSON.parse(text) as unknown;const rows=Array.isArray(parsed)?parsed:parsed&&typeof parsed==="object"&&"records"in parsed?(parsed as {records:unknown}).records:[];if(!Array.isArray(rows))throw new Error("JSON import must be an array of measurements or an object containing a records array.");const objects=rows.filter((row):row is Record<string,unknown>=>!!row&&typeof row==="object"&&!Array.isArray(row));if(objects.length!==rows.length)throw new Error("Every JSON measurement must be an object with date and weight fields.");return parseRows(objects)}
export function parseTabular(text:string,name:string):Observation[]{const parsed=Papa.parse<Record<string,unknown>>(text,{header:true,skipEmptyLines:true,delimiter:name.toLowerCase().endsWith(".tsv")?"\t":""});const fatal=parsed.errors.find(e=>e.type==="Quotes"||e.type==="Delimiter");if(fatal)throw new Error(`Could not parse ${name}: ${fatal.message}`);return parseRows(parsed.data)}
function parseAppleHealthXml(text:string):Observation[]{
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw new Error("XML document types and entity declarations are not accepted.");
 const doc=new DOMParser().parseFromString(text,"application/xml");
 if(doc.querySelector("parsererror"))throw new Error("The XML file could not be parsed.");
 const records=Array.from(doc.querySelectorAll('Record[type="HKQuantityTypeIdentifierBodyMass"]'));
 if(records.length>MAX_IMPORT_RECORDS)throw new Error(`Import limit exceeded: at most ${MAX_IMPORT_RECORDS.toLocaleString()} measurements can be analyzed at once.`);
 return records.flatMap(n=>{const t=Date.parse(n.getAttribute("startDate")??"")/DAY,v=Number(n.getAttribute("value")),unit=n.getAttribute("unit")??"kg",value=unit.toLowerCase().includes("lb")?v*.45359237:v;return Number.isFinite(t)&&Number.isFinite(value)&&value>0?[{t:Math.floor(t),value}]:[]});
}
export async function readMeasurementFile(file:File):Promise<Observation[]>{
 if(file.size>MAX_IMPORT_FILE_BYTES)throw new Error("Import file exceeds the 100 MB upload limit.");
 const name=file.name.toLowerCase();
 if(name.endsWith(".zip")){
  const zip=await JSZip.loadAsync(file),entries=Object.values(zip.files).filter(entry=>!entry.dir&&supported(entry.name));
  if(entries.length>MAX_IMPORT_ZIP_ENTRIES)throw new Error(`ZIP imports may contain at most ${MAX_IMPORT_ZIP_ENTRIES} supported files.`);
  const declaredSizes=entries.map(entry=>(entry as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize);
  if(declaredSizes.every((size):size is number=>typeof size==="number")&&declaredSizes.reduce((sum,size)=>sum+size,0)>MAX_IMPORT_EXPANDED_BYTES)throw new Error("Expanded ZIP contents exceed the 250 MB total import limit.");
  const all:Observation[]=[];let expanded=0;
  for(const entry of entries){
   const declared=(entry as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize;
   if(typeof declared==="number"&&declared>MAX_IMPORT_ENTRY_BYTES)throw new Error(`Expanded ZIP entry ${entry.name} exceeds the 50 MB per-file limit.`);
   const bytes=await entry.async("uint8array");expanded+=bytes.byteLength;
   if(bytes.byteLength>MAX_IMPORT_ENTRY_BYTES)throw new Error(`Expanded ZIP entry ${entry.name} exceeds the 50 MB per-file limit.`);
   if(expanded>MAX_IMPORT_EXPANDED_BYTES)throw new Error("Expanded ZIP contents exceed the 250 MB total import limit.");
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

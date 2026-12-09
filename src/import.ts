import Papa from "papaparse";
import JSZip from "jszip";
import type {Observation} from "./types";
const DAY=86400000;
export function parseRows(rows:Record<string,unknown>[]):Observation[]{
 const out:Observation[]=[];
 for(const row of rows){
  const keys=Object.keys(row),find=(terms:string[])=>keys.find(k=>terms.some(t=>k.toLowerCase().includes(t))),dateKey=find(["date","time","timestamp","datetime"]),weightKey=find(["weight","mass","value"]),unitKey=find(["unit"]);
  if(!dateKey||!weightKey)continue;
  const rawDate=row[dateKey],rawText=String(rawDate).trim(),numeric=Number(rawDate),rawValue=Number(row[weightKey]);let t:number;
  if((typeof rawDate==="number"||/^\d+(\.\d+)?$/.test(rawText))&&Number.isFinite(numeric)){t=numeric>1e12?numeric/DAY:numeric>1e9?numeric/86400:numeric>20000&&numeric<100000?numeric-25569:numeric}
  else{const parsed=Date.parse(rawText);t=Number.isFinite(parsed)?parsed/DAY:NaN}
  const unit=String(unitKey?row[unitKey]:weightKey.toLowerCase().includes("lb")?"lb":"kg").toLowerCase(),value=unit.includes("lb")||unit.includes("pound")?rawValue*.45359237:rawValue;
  if(Number.isFinite(t)&&Number.isFinite(value)&&value>0)out.push({t:Math.floor(t),value});
 }
 return out;
}
export function parseJson(text:string):Observation[]{const parsed=JSON.parse(text) as unknown;const rows=Array.isArray(parsed)?parsed:parsed&&typeof parsed==="object"&&"records"in parsed?(parsed as {records:unknown}).records:[];return Array.isArray(rows)?parseRows(rows as Record<string,unknown>[]):[]}
export function parseTabular(text:string,name:string):Observation[]{const parsed=Papa.parse<Record<string,unknown>>(text,{header:true,skipEmptyLines:true,delimiter:name.toLowerCase().endsWith(".tsv")?"\t":""});return parseRows(parsed.data)}
export async function readMeasurementFile(file:File):Promise<Observation[]>{
 const name=file.name.toLowerCase();
 if(name.endsWith(".zip")){const zip=await JSZip.loadAsync(file),all:Observation[]=[];for(const entry of Object.values(zip.files)){if(!entry.dir&&/\.(csv|tsv|json)$/i.test(entry.name)){const text=await entry.async("text");all.push(...(entry.name.toLowerCase().endsWith(".json")?parseJson(text):parseTabular(text,entry.name)))}}return all}
 const text=await file.text();
 if(name.endsWith(".json"))return parseJson(text);
 if(name.endsWith(".xml")){const doc=new DOMParser().parseFromString(text,"application/xml");if(doc.querySelector("parsererror"))throw new Error("The XML file could not be parsed.");return Array.from(doc.querySelectorAll('Record[type="HKQuantityTypeIdentifierBodyMass"]')).flatMap(n=>{const t=Date.parse(n.getAttribute("startDate")??"")/DAY,v=Number(n.getAttribute("value")),unit=n.getAttribute("unit")??"kg",value=unit.toLowerCase().includes("lb")?v*.45359237:v;return Number.isFinite(t)&&Number.isFinite(value)&&value>0?[{t:Math.floor(t),value}]:[]})}
 return parseTabular(text,name);
}

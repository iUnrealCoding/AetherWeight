import {describe,it,expect} from "vitest";
import JSZip from "jszip";
import {parseRows,parseJson,parseTabular,readMeasurementFile,MAX_IMPORT_FILE_BYTES,MAX_IMPORT_EXPANDED_BYTES,MAX_IMPORT_ENTRY_BYTES,MAX_IMPORT_ZIP_ENTRIES,MAX_IMPORT_RECORDS} from "../src/import";
describe("measurement ingestion",()=>{
 it("exposes the expanded upload and dataset capacity limits",()=>{expect(MAX_IMPORT_FILE_BYTES).toBe(250*1024*1024);expect(MAX_IMPORT_EXPANDED_BYTES).toBe(500*1024*1024);expect(MAX_IMPORT_ENTRY_BYTES).toBe(250*1024*1024);expect(MAX_IMPORT_ZIP_ENTRIES).toBe(200);expect(MAX_IMPORT_RECORDS).toBe(50000)});
 it("normalizes kilograms and pounds and removes invalid values",()=>{const r=parseRows([{date:"2024-01-01",weight_kg:"80"},{date:"2024-01-02",weight_lb:"176.3698"},{date:"bad",weight_kg:82},{date:"2024-01-03",weight_kg:-4}]);expect(r).toHaveLength(2);expect(r[0]!.value).toBe(80);expect(r[1]!.value).toBeCloseTo(80,1)});
 it("recognizes Unix seconds, milliseconds and Excel serial dates",()=>{const r=parseRows([{date:1704067200,weight_kg:80},{date:1704067200000,weight_kg:81},{date:45292,weight_kg:82}]);expect(r.map(p=>p.t)).toEqual([19723,19723,19723])});
 it("parses CSV with headers and quoted fields",()=>{const r=parseTabular('date,weight_kg,notes\n2024-01-01,80,"morning, fasted"\n',"data.csv");expect(r).toHaveLength(1);expect(r[0]!.value).toBe(80)});
 it("parses JSON record arrays",()=>{const r=parseJson(JSON.stringify({records:[{date:"2024-01-01",weight:80,unit:"kg"}]}));expect(r).toHaveLength(1)});
 it("supports tab-separated input",()=>{const r=parseTabular("date\tweight_kg\n2024-01-01\t79.5\n","data.tsv");expect(r[0]!.value).toBe(79.5)});

 it("imports supported CSV files from ZIP archives",async()=>{const zip=new JSZip();zip.file("weights.csv","date,weight_kg\n2024-01-01,80\n");const blob=await zip.generateAsync({type:"blob"});const file=new File([blob],"measurements.zip");const rows=await readMeasurementFile(file);expect(rows).toHaveLength(1);expect(rows[0]!.value).toBe(80)});
 it("parses Apple Health body-mass records without DOM parsing",async()=>{const xml='<HealthData><Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Health" unit="kg" value="81.2" startDate="2024-01-02 08:00:00 +0100" endDate="2024-01-02 08:00:00 +0100"/></HealthData>';const file=new File([xml],"export.xml");const rows=await readMeasurementFile(file);expect(rows).toHaveLength(1);expect(rows[0]!.value).toBe(81.2)});
 it("rejects XML DTD and entity declarations",async()=>{const file=new File(['<!DOCTYPE x [<!ENTITY e "x">]><HealthData/>'],"unsafe.xml");await expect(readMeasurementFile(file)).rejects.toThrow(/DOCTYPE|entity declarations/)});
 it("rejects DTD payloads nested inside ZIP archives",async()=>{const zip=new JSZip();zip.file("unsafe.xml",'<!DOCTYPE x [<!ENTITY e "x">]><HealthData/>');const blob=await zip.generateAsync({type:"blob"});const file=new File([blob],"unsafe.zip");await expect(readMeasurementFile(file)).rejects.toThrow(/DOCTYPE|entity declarations/)});
});

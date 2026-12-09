import {describe,it,expect} from "vitest";
import JSZip from "jszip";\nimport {parseRows,parseJson,parseTabular,readMeasurementFile,MAX_IMPORT_ENTRY_BYTES} from "../src/import";
describe("measurement ingestion",()=>{
 it("normalizes kilograms and pounds and removes invalid values",()=>{const r=parseRows([{date:"2024-01-01",weight_kg:"80"},{date:"2024-01-02",weight_lb:"176.3698"},{date:"bad",weight_kg:82},{date:"2024-01-03",weight_kg:-4}]);expect(r).toHaveLength(2);expect(r[0]!.value).toBe(80);expect(r[1]!.value).toBeCloseTo(80,1)});
 it("recognizes Unix seconds, milliseconds and Excel serial dates",()=>{const r=parseRows([{date:1704067200,weight_kg:80},{date:1704067200000,weight_kg:81},{date:45292,weight_kg:82}]);expect(r.map(p=>p.t)).toEqual([19723,19723,19723])});
 it("parses CSV with headers and quoted fields",()=>{const r=parseTabular('date,weight_kg,notes\n2024-01-01,80,"morning, fasted"\n',"data.csv");expect(r).toHaveLength(1);expect(r[0]!.value).toBe(80)});
 it("parses JSON record arrays",()=>{const r=parseJson(JSON.stringify({records:[{date:"2024-01-01",weight:80,unit:"kg"}]}));expect(r).toHaveLength(1)});
 it("supports tab-separated input",()=>{const r=parseTabular("date\tweight_kg\n2024-01-01\t79.5\n","data.tsv");expect(r[0]!.value).toBe(79.5)});
});

import {it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {renderReportHtml,safeCsvCell} from "../src";
it("ships restrictive security headers in Vercel configuration",()=>{
 const config=JSON.parse(readFileSync(new URL("../vercel.json",import.meta.url),"utf8")) as {headers:{source:string;headers:{key:string;value:string}[]}[]};
 const headers=config.headers.find(h=>h.source==="/(.*)")?.headers??[];
 const value=(key:string)=>headers.find(h=>h.key===key)?.value??"";
 expect(value("Content-Security-Policy")).toContain("default-src 'self'");
 expect(value("Content-Security-Policy")).toContain("worker-src 'self' blob:");
 expect(value("X-Content-Type-Options")).toBe("nosniff");
 expect(value("X-Frame-Options")).toBe("DENY");
 expect(value("Strict-Transport-Security")).toContain("max-age=63072000");
});
it("escapes untrusted report strings",()=>{const html=renderReportHtml({title:"<script>alert(1)</script>",observations:[{t:1,value:80}],notes:["<img src=x>"]});expect(html).not.toContain("<script>alert");expect(html).toContain("&lt;script&gt;")});
it("neutralizes spreadsheet formulas",()=>{expect(safeCsvCell("=1+1")).toBe("\"'=1+1\"")});

it("includes advanced analysis and replay sections in the printable report",()=>{
 const html=renderReportHtml({observations:[{t:1,value:80}],bayesianChange:[0,.2],cycles:[{period:7,power:.8}],wavelets:[{level:1,energy:2}],recurrence:{recurrenceRate:.2,determinism:.5,meanDiagonal:3},dtw:.4,replay:[{origin:30,horizon:30,targetTime:60,actual:79,predicted:80,error:-1,lower:78,upper:82}],tournament:{count:1,mae:1,coverage:1,bias:-1}});
 expect(html).toContain("Bayesian online change probability");
 expect(html).toContain("Wavelet detail energy");
 expect(html).toContain("Leakage-free historical replay");
 expect(html).toContain("Normalized DTW distance");
});

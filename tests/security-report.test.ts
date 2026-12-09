import {it,expect} from "vitest";
import {renderReportHtml,safeCsvCell} from "../src";
it("escapes untrusted report strings",()=>{const html=renderReportHtml({title:"<script>alert(1)</script>",observations:[{t:1,value:80}],notes:["<img src=x>"]});expect(html).not.toContain("<script>alert");expect(html).toContain("&lt;script&gt;")});
it("neutralizes spreadsheet formulas",()=>{expect(safeCsvCell("=1+1")).toBe("\"'=1+1\"")});

it("includes advanced analysis and replay sections in the printable report",()=>{
 const html=renderReportHtml({observations:[{t:1,value:80}],bayesianChange:[0,.2],cycles:[{period:7,power:.8}],wavelets:[{level:1,energy:2}],recurrence:{recurrenceRate:.2,determinism:.5,meanDiagonal:3},dtw:.4,replay:[{origin:30,horizon:30,targetTime:60,actual:79,predicted:80,error:-1,lower:78,upper:82}],tournament:{count:1,mae:1,coverage:1,bias:-1}});
 expect(html).toContain("Bayesian online change probability");
 expect(html).toContain("Wavelet detail energy");
 expect(html).toContain("Leakage-free historical replay");
 expect(html).toContain("Normalized DTW distance");
});

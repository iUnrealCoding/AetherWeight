import {it,expect} from "vitest";
import {renderReportHtml,safeCsvCell} from "../src";
it("escapes untrusted report strings",()=>{const html=renderReportHtml({title:"<script>alert(1)</script>",observations:[{t:1,value:80}],notes:["<img src=x>"]});expect(html).not.toContain("<script>alert");expect(html).toContain("&lt;script&gt;")});
it("neutralizes spreadsheet formulas",()=>{expect(safeCsvCell("=1+1")).toBe("\"'=1+1\"")});

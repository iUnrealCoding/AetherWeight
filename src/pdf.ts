import {jsPDF} from "jspdf";
import type {IntelligenceReport} from "./report";
/** Build an actual PDF binary in the browser without uploading measurements. */
export function buildIntelligencePdf(report:IntelligenceReport):Uint8Array{
 const pdf=new jsPDF({unit:"mm",format:"a4"}),left=16,right=194;let y=20;
 const line=(s:string)=>{const wrapped=pdf.splitTextToSize(s,right-left);for(const row of wrapped){if(y>278){pdf.addPage();y=18}pdf.text(row,left,y);y+=6}};
 pdf.setFont("helvetica","bold");pdf.setFontSize(19);line(report.title??"AetherWeight Intelligence Report");
 pdf.setFont("helvetica","normal");pdf.setFontSize(9);line("Generated: "+(report.generatedAt??new Date().toISOString()));line("Observations: "+report.observations.length);y+=3;
 pdf.setFont("helvetica","bold");pdf.setFontSize(12);line("Forecast");pdf.setFont("helvetica","normal");pdf.setFontSize(9);
 for(const p of report.forecast??[])line(`Day ${p.t}: median ${p.median.toFixed(2)}, interval ${p.lower.toFixed(2)} to ${p.upper.toFixed(2)}`);
 y+=3;pdf.setFont("helvetica","bold");pdf.setFontSize(12);line("Regimes");pdf.setFont("helvetica","normal");pdf.setFontSize(9);
 for(const r of report.regimes??[])line(`Index ${r.start+1}-${r.end}: mean ${r.mean.toFixed(2)}, slope ${r.slope.toFixed(4)}/day, volatility ${r.volatility.toFixed(2)}, confidence ${(r.confidence*100).toFixed(0)}%`);
 y+=3;pdf.setFont("helvetica","bold");pdf.setFontSize(12);line("Change points");pdf.setFont("helvetica","normal");pdf.setFontSize(9);
 for(const p of report.changePoints??[])line(`Index ${p.index}: score ${p.score.toFixed(2)}, confidence ${(p.confidence*100).toFixed(0)}%`);
 y+=3;pdf.setFont("helvetica","bold");pdf.setFontSize(12);line("Notes");pdf.setFont("helvetica","normal");pdf.setFontSize(9);for(const n of report.notes??[])line("• "+n);
 y+=3;pdf.setFont("helvetica","bold");pdf.setFontSize(12);line("Measurements");pdf.setFont("helvetica","normal");pdf.setFontSize(9);
 for(const p of report.observations)line(`Day ${p.t}: ${p.value.toFixed(2)}`);
 y+=5;pdf.setFont("helvetica","italic");pdf.setFontSize(8);line("Statistical information only. Not medical advice. Forecasts are uncertain and depend on data quality and model assumptions.");
 return new Uint8Array(pdf.output("arraybuffer"));
}

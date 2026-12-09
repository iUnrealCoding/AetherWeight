import {jsPDF} from "jspdf";
import type {IntelligenceReport} from "./report";
/** Build a multi-section PDF binary in the browser without uploading measurements. */
export function buildIntelligencePdf(report:IntelligenceReport):Uint8Array{
 const pdf=new jsPDF({unit:"mm",format:"a4"}),left=16,right=194;let y=20;
 const line=(s:string)=>{const wrapped=pdf.splitTextToSize(s,right-left);for(const row of wrapped){if(y>278){pdf.addPage();y=18}pdf.text(row,left,y);y+=6}};
 const heading=(s:string)=>{y+=3;pdf.setFont("helvetica","bold");pdf.setFontSize(12);line(s);pdf.setFont("helvetica","normal");pdf.setFontSize(9)};
 const num=(v:number)=>Number.isFinite(v)?v.toFixed(2):"n/a";
 pdf.setFont("helvetica","bold");pdf.setFontSize(19);line(report.title??"AetherWeight Intelligence Report");
 pdf.setFont("helvetica","normal");pdf.setFontSize(9);line("Generated: "+(report.generatedAt??new Date().toISOString()));line("Observations: "+report.observations.length);line("Statistical information only. Not medical advice. Forecasts are uncertain and depend on data quality and model assumptions.");
 heading("Forecast");for(const p of report.forecast??[])line(`Day ${p.t}: median ${num(p.median)}, interval ${num(p.lower)} to ${num(p.upper)}`);
 heading("Regimes");for(const r of report.regimes??[])line(`Index ${r.start+1}-${r.end}: mean ${num(r.mean)}, slope ${num(r.slope)}/day, volatility ${num(r.volatility)}, support ${(r.confidence*100).toFixed(0)}%`);
 heading("Change points");for(const p of report.changePoints??[])line(`Index ${p.index}: score ${num(p.score)}, confidence ${(p.confidence*100).toFixed(0)}%`);
 const cp=report.bayesianChange?.length?Math.max(...report.bayesianChange):NaN;line("Highest Bayesian online change probability: "+(Number.isFinite(cp)?(cp*100).toFixed(1)+"%":"n/a"));
 heading("Cycle spectrum");for(const p of (report.cycles??[]).slice().sort((a,b)=>b.power-a.power).slice(0,10))line(`Period ${num(p.period)} days, power ${num(p.power)}`);
 heading("Wavelet detail energy");for(const p of report.wavelets??[])line(`Level ${p.level}: energy ${num(p.energy)}`);
 heading("Recurrence and sequence similarity");if(report.recurrence)line(`Recurrence rate ${num(report.recurrence.recurrenceRate*100)}%, determinism ${num(report.recurrence.determinism*100)}%, mean diagonal ${num(report.recurrence.meanDiagonal)}`);line("Normalized DTW distance: "+(report.dtw===null||report.dtw===undefined?"n/a":num(report.dtw)));
 heading("Leakage-free historical replay");const t=report.tournament;line(`Windows ${t?.count??0}, MAE ${t?num(t.mae):"n/a"}, interval coverage ${t?num(t.coverage*100)+"%":"n/a"}, bias ${t?num(t.bias):"n/a"}`);
 for(const p of report.replay??[])line(`Target ${p.targetTime??"n/a"}: actual ${num(p.actual)}, predicted ${num(p.predicted)}, error ${num(p.error)}, interval ${num(p.lower)} to ${num(p.upper)}`);
 heading("Notes");for(const n of report.notes??[])line("• "+n);
 heading("Measurements");for(const p of report.observations)line(`Day ${p.t}: ${num(p.value)}`);
 return new Uint8Array(pdf.output("arraybuffer"));
}

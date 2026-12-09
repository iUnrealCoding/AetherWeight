import {test,expect} from "@playwright/test";
import JSZip from "jszip";
import AxeBuilder from "@axe-core/playwright";
test.beforeEach(async({page})=>{await page.goto("/");await expect(page).toHaveTitle(/AetherWeight/);});
test("dashboard runs worker analysis and navigates to every workspace",async({page})=>{
 await expect(page.getByRole("heading",{name:"Overview"})).toBeVisible();
 await expect(page.locator(".pipeline-row").filter({hasText:"Statistical engine"})).toContainText("Complete",{timeout:20000});
 for(const tab of ["Analysis","Discoveries","Forecast lab","Reports","Import"]){await page.getByRole("button",{name:tab,exact:true}).click();await expect(page.getByRole("heading",{name:tab})).toBeVisible()}
 await page.getByRole("button",{name:"Forecast lab",exact:true}).click();
 await expect(page.getByText("Calibrated Monte Carlo projection")).toBeVisible();
});
test("imports CSV locally and exports a PDF report",async({page})=>{
 await page.getByRole("button",{name:"Import",exact:true}).click();
 await page.locator('input[type="file"]').setInputFiles({name:"weights.csv",mimeType:"text/csv",buffer:Buffer.from("date,weight_kg\n2026-01-01,82\n2026-01-02,81.9\n2026-01-03,81.8\n2026-01-04,81.7\n2026-01-05,81.6")});
 await expect(page.getByText(/Imported 5 unique measurements/)).toBeVisible();
 await page.getByRole("button",{name:"Reports",exact:true}).click();
 const download=page.waitForEvent("download");
 await page.getByRole("button",{name:/Generate PDF/}).click();
 const file=await download;expect(file.suggestedFilename()).toBe("aetherweight-intelligence-report.pdf");
});
test("keeps the mobile layout within the viewport",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const dimensions=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
 expect(dimensions.document).toBeLessThanOrEqual(dimensions.width);
 expect(dimensions.body).toBeLessThanOrEqual(dimensions.width);
});
test("passes automated WCAG 2.1 AA axe checks on the overview",async({page})=>{
 const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
 expect(results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length}))).toEqual([]);
});

test("workspace views remain accessible across navigation",async({page})=>{
 for(const tab of ["Analysis","Discoveries","Forecast lab","Reports","Import"]){
  await page.getByRole("button",{name:tab,exact:true}).click();
  const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  expect(results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length})),tab).toEqual([]);
 }
});
test("initial document reaches DOM ready within the performance budget",async({page})=>{
 const timing=await page.evaluate(()=>{const n=performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;return{domReady:n.domContentLoadedEventEnd,response:n.responseEnd,transfer:n.transferSize}});
 expect(timing.domReady).toBeLessThan(2500);
 expect(timing.response).toBeLessThan(2000);
 expect(timing.transfer).toBeLessThan(1_000_000);
});

test("exposes advanced discoveries, regime confidence and historical replay",async({page})=>{
 await page.getByRole("button",{name:"Discoveries",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Bayesian change probability"})).toBeVisible();
 const dtw=page.locator(".discovery").filter({hasText:"Sequence similarity (DTW)"}).locator("strong");
 await expect(dtw).not.toHaveText("—");
 await page.getByRole("button",{name:"Analysis",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Regime segmentation and support"})).toBeVisible();
 await expect(page.locator(".table-scroll").last().locator("tbody tr").first()).toBeVisible();
 await page.getByRole("button",{name:"Forecast lab",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Leakage-free expanding-window replay"})).toBeVisible();
 await expect(page.getByText("REPLAY WINDOWS")).toBeVisible();
});

test("imports Apple Health body-mass XML and rejects entity declarations",async({page})=>{
 await page.getByRole("button",{name:"Import",exact:true}).click();
 const xml='<?xml version="1.0"?><!DOCTYPE HealthData [<!ELEMENT HealthData ANY><!ELEMENT Record EMPTY><!ATTLIST Record type CDATA #REQUIRED unit CDATA #IMPLIED value CDATA #IMPLIED startDate CDATA #IMPLIED>]><HealthData><Record type="HKQuantityTypeIdentifierStepCount" value="9000" unit="count" startDate="2026-01-01T08:00:00Z"/><Record type="HKQuantityTypeIdentifierBodyMass" value="82.1" unit="kg" startDate="2026-01-01T08:00:00Z"/><Record type="HKQuantityTypeIdentifierBodyMass" value="81.9" unit="kg" startDate="2026-01-02T08:00:00Z"/></HealthData>';
 await page.locator('input[type="file"]').setInputFiles({name:"export.xml",mimeType:"application/xml",buffer:Buffer.from(xml)});
 await expect(page.getByText(/Imported 2 unique measurements/)).toBeVisible();
 await page.getByRole("button",{name:"Import",exact:true}).click();
 const zip=new JSZip();zip.file("apple-health.xml",xml);const archive=await zip.generateAsync({type:"nodebuffer"});
 await page.locator('input[type="file"]').setInputFiles({name:"health-export.zip",mimeType:"application/zip",buffer:archive});
 await expect(page.getByText(/Imported 2 unique measurements/)).toBeVisible();
 await page.getByRole("button",{name:"Import",exact:true}).click();
 const unsafe='<!DOCTYPE x [<!ENTITY e "x">]><HealthData/>';
 await page.locator('input[type="file"]').setInputFiles({name:"unsafe.xml",mimeType:"application/xml",buffer:Buffer.from(unsafe)});
 await expect(page.getByRole("alert")).toContainText("XML entity declarations are not accepted.");
});

test("keeps imported measurements in-browser without sending them to remote services",async({page})=>{
 const requests:Array<{url:string;method:string}>=[];
 page.on("request",request=>requests.push({url:request.url(),method:request.method()}));
 await page.getByRole("button",{name:"Import",exact:true}).click();
 await page.locator('input[type="file"]').setInputFiles({name:"private-measurements.csv",mimeType:"text/csv",buffer:Buffer.from("date,weight_kg\n2026-02-01,80.2\n2026-02-02,80.1\n2026-02-03,80.0\n2026-02-04,79.9")});
 await expect(page.getByText(/Imported 4 unique measurements/)).toBeVisible();
 const appOrigin=new URL("http://127.0.0.1:4173").origin;
 expect(requests.every(request=>new URL(request.url).origin===appOrigin&&request.method==="GET")).toBe(true);
});

test("chart ranges use elapsed calendar days for irregular measurement histories",async({page})=>{
 await page.getByRole("button",{name:"Import",exact:true}).click();
 await page.locator('input[type="file"]').setInputFiles({name:"irregular-history.csv",mimeType:"text/csv",buffer:Buffer.from("date,weight_kg\n2026-01-01,82\n2026-01-10,81.9\n2026-02-01,81.8\n2026-02-10,81.7")});
 await expect(page.getByText(/Imported 4 unique measurements/)).toBeVisible();
 const range=page.getByLabel("Chart history range");
 await range.selectOption("30");
 await expect(page.getByText("2 displayed records")).toBeVisible();
 await range.selectOption("all");
 await expect(page.getByText("4 displayed records")).toBeVisible();
});

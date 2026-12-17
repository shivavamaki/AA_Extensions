"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const ctx={Date,Set,Map};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../src/features/home-med/opd-research-context.js"),"utf8"),ctx);
const R=ctx.BKNOpdResearchContext;
const index=R.indexTime("15-05-2025 10:00");
const old="2025-05-14T03:00:00Z",future="2025-05-15T04:00:00Z";
const patientuid="a".repeat(24),patientvisituid="b".repeat(24);
const context={patientuid,patientvisituid};

test("labs are restricted to selected analytes recorded before the order",()=>{
  const labs=R.normalizeLabs([
    {at:old,rows:[{name:"Creatinine",value:"1.1",unit:"mg/dL",comment:"Patient Patientname 48-12-123456"}]},
    {at:future,rows:[{name:"Creatinine",value:"99",unit:"mg/dL"}]},
    {at:old,rows:[{name:"Unapproved panel",value:"32"}]},
  ],index);
  assert.equal(labs.length,1);assert.equal(labs[0].test,"creatinine");assert.equal(labs[0].value,"1.1");
  assert.equal(JSON.stringify(labs).includes("Patientname"),false);
  assert.equal(R.indexTime("31-04-2025 10:00"),null);
});

test("prior visit history is capped at five and removes exact timestamps and visit identifiers",()=>{
  const orders=Array.from({length:7},(_,i)=>({
    patientuid,patientvisituid:"visit"+i,orderdate:new Date(index-(i+1)*86400000).toISOString(),
    patientorderitems:[{ordercattype:"MEDICINE",orderitemname:"Paracetamol",dosage:500,dosageUOM:{valuedescription:"mg"}}],
  }));
  orders.push({...orders[0],patientvisituid,orderdate:old});
  orders.push({...orders[0],patientvisituid:"future",orderdate:future});
  const history=R.historyGroups(orders,[],context,index);
  assert.equal(history.length,5);assert.equal(history[0].days_before_order,1);
  assert.equal(JSON.stringify(history).includes("visit0"),false);
  assert.equal(JSON.stringify(history).includes("2025-"),false);
});

test("doctor-note projection uses fixed medical mentions and codes without source note text",()=>{
  const result=R.findings("<p>Mr. Sample Patient HN 48-12-123456. CKD N18.3; no pregnancy.</p>");
  assert.ok(result.concepts.includes("chronic_kidney_disease"));
  assert.ok(result.concepts.includes("pregnancy"));
  assert.ok(result.diagnosis_codes.includes("N18.3"));
  assert.equal(JSON.stringify(result).includes("Sample Patient"),false);
});

test("episode fallback queries the selected visit and excludes future, cancelled and unrelated orders",async()=>{
  ctx.BKNOpdLabs={dateKey:v=>new Date(v+7*3600000).toISOString().slice(0,10)};
  const number="O1234567890";
  const order=(suffix,extra={})=>({patientuid,patientvisituid,ordernumber:"O223456789"+suffix,orderdate:"2025-05-15T02:00:00Z",
    patientorderitems:{_id:suffix,ordercattype:"MEDICINE",orderitemname:"Paracetamol",statusuid:{valuedescription:"Dispensed"},startdate:"2025-05-15T02:00:00Z"},...extra});
  const orders=[order(0,{ordernumber:number}),order(1),order(2,{orderdate:future}),order(3,{patientvisituid:"x".repeat(24)}),
    order(4,{patientorderitems:{_id:"4",ordercattype:"MEDICINE",orderitemname:"Example",statusuid:{valuedescription:"Cancelled"}}})];
  const result=await R.loadEpisode(context,{},async message=>{
    assert.equal(message.body.patientvisituid,patientvisituid);
    return {ok:true,json:{orderitems:orders}};
  },index,number);
  assert.equal(result.medications.length,1);
  assert.equal(result.medications[0].drug_name,"Paracetamol");
  assert.equal(JSON.stringify(result).includes("O2234567891"),false);
});

test("unavailable sources produce explicit statuses instead of rejecting the case",async()=>{
  ctx.BKNOpdLabs={load:async()=>{throw Error("Unavailable");}};
  const result=await R.load(context,{},async()=>({ok:false}),index);
  assert.equal(result.labs_status,"unavailable");
  assert.equal(result.history_status,"unavailable");
  assert.equal(result.notes_status,"unavailable");
  assert.equal(result.labs.length,0);assert.equal(result.history.length,0);
});

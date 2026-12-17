"use strict";
(() => {
  // The research bridge projects existing Arcus clinical responses into a small
  // structured payload. It never returns source identifiers, free-text notes,
  // staff names, locations, exact dates or session credentials.
  const DAY = 86400000;
  const uid = value => String(typeof value==="string"?value:value?._id||"");
  const first = value => Array.isArray(value)?value[0]:value;
  const norm = value => String(value??"").replace(/\s+/g," ").trim();
  const time = value => {const result=Date.parse(value);return Number.isFinite(result)?result:null;};
  const days = (value,cutoff) => Math.floor((cutoff-value)/DAY);
  const safe = (value,max=160) => {
    const s=norm(value);
    return s && s.length<=max && !/(?:\b\d{7,}\b|\b[IO]?\d{2}-\d{2}-\d{6}\b|\b[A-Z]\d{8,}\b|\b[a-f0-9]{24}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{2}:\d{2}\b|@|\b(?:HN|MRN|VN|DOB|phone|address)\b|(?:นาย|นางสาว|นาง|นพ\.|พญ\.)\s*[\u0e01-\u0e5b]+|\b(?:Mr|Mrs|Ms|Miss|Dr)\.?\s+[a-z]+\s+[a-z]+\b)/iu.test(s)?s:null;
  };
  const analytes = [
    ["egfr",/\be\s*gfr\b|estimated glomerular filtration/i],["crcl",/\bcrcl\b|creatinine clearance/i],
    ["creatinine",/\b(?:serum )?creatinine\b|\bscr\b/i],["bun",/\bbun\b|blood urea nitrogen/i],
    ["urea",/\burea\b/i],["ast",/\b(?:ast|sgot)\b/i],["alt",/\b(?:alt|sgpt)\b/i],
    ["bilirubin",/bilirubin/i],["albumin",/\balbumin\b/i],["alkaline_phosphatase",/alkaline phosphatase|\balp\b/i],
    ["potassium",/potassium|^K\+?$/i],["sodium",/sodium|^Na\+?$/i],["magnesium",/magnesium|^Mg$/i],
    ["calcium",/calcium|^Ca$/i],["glucose",/glucose|blood sugar|\bfbs\b/i],["hba1c",/hba1c|hemoglobin a1c/i],
    ["inr",/\binr\b/i],["platelets",/platelet/i],["hemoglobin",/ha?emoglobin|^Hb$/i],["wbc",/\bwbc\b|white blood cell/i],
  ];
  // These are mentions only (including negated mentions), not inferred diagnoses.
  const concepts = [
    ["acute_kidney_injury",/\bAKI\b|acute kidney injury|acute renal failure|ไตวายเฉียบพลัน/i],
    ["chronic_kidney_disease",/\bCKD\b|chronic kidney disease|ไตเรื้อรัง/i],
    ["renal_impairment",/renal impairment|renal insufficiency|kidney failure|ไตเสื่อม|ไตวาย/i],
    ["dialysis",/dialysis|hemodialysis|haemodialysis|ฟอกไต/i],
    ["hepatic_impairment",/hepatic impairment|liver failure|ตับวาย/i],["cirrhosis",/cirrhosis|ตับแข็ง/i],
    ["pregnancy",/pregnan|gestation|ตั้งครรภ์/i],["lactation",/lactat|breastfeed|ให้นม/i],
    ["drug_allergy",/drug allerg|แพ้ยา/i],["diabetes",/diabetes|เบาหวาน/i],["hypertension",/hypertension|ความดันโลหิตสูง/i],
    ["heart_failure",/heart failure|หัวใจล้มเหลว/i],["asthma",/asthma|หอบหืด/i],["copd",/\bCOPD\b|chronic obstructive pulmonary/i],
    ["bleeding",/bleeding|เลือดออก/i],["infection",/infection|ติดเชื้อ/i],["hypokalemia",/hypokalemia|hypokalaemia/i],["hyperkalemia",/hyperkalemia|hyperkalaemia/i],
  ];
  function findings(value) {
    const text=norm(String(value??"").replace(/<[^>]*>/g," "));
    return {concepts:concepts.filter(([,pattern])=>pattern.test(text)).map(([name])=>name),
      diagnosis_codes:[...new Set(text.toUpperCase().match(/\b[A-Z]\d{2}(?:\.\d{1,4})?\b/g)||[])]};
  }
  function indexTime(value) {
    const m=norm(value).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return null;
    const year=+m[3]>2400?+m[3]-543:+m[3];
    const stamp=Date.UTC(year,+m[2]-1,+m[1],+m[4]-7,+m[5],+(m[6]||0));
    const local=new Date(stamp+7*3600000);
    return local.getUTCFullYear()===year&&local.getUTCMonth()+1===+m[2]&&local.getUTCDate()===+m[1]&&+m[4]<24&&+m[5]<60&&+(m[6]||0)<60?stamp:null;
  }
  function normalizeLabs(reports,cutoff) {
    const latest=new Map();
    for(const report of reports||[]){
      const at=time(report.at);
      if(at===null||at>cutoff)continue;
      for(const row of report.rows||[]){
        const test=analytes.find(([,p])=>p.test(row.name||""))?.[0];
        const value=norm(row.value);
        if(!test||!/^\s*[<>]?\s*-?\d{1,4}(?:\.\d{1,5})?\s*$/.test(value))continue;
        if(latest.has(test)&&latest.get(test).at>=at)continue;
        latest.set(test,{at,value:value.replace(/\s/g,""),test,unit:safe(row.unit,35),flag:["H","L"].includes(row.flag)?row.flag:null,days_before_order:days(at,cutoff)});
      }
    }
    return [...latest.values()].map(({at,...row})=>row);
  }
  function historyGroups(orders,visits,context,cutoff) {
    const groups=new Map();
    const get=(id,at)=>{
      if(!groups.has(id))groups.set(id,{at,medications:[],note_concepts:[],diagnosis_codes:[]});
      const g=groups.get(id);g.at=Math.max(g.at,at);return g;
    };
    for(const v of visits||[]){
      const id=uid(v._id),at=time(v.visitcareproviders?.startdate||v.startdate);
      if(!id||id===context.patientvisituid||at===null||at>=cutoff)continue;
      // All dates and provider identities stay within this function.
      const g=get(id,at),f=findings(v.visitcareproviders?.comments);
      g.note_concepts.push(...f.concepts);g.diagnosis_codes.push(...f.diagnosis_codes);
    }
    for(const order of orders||[]){
      const id=uid(order.patientvisituid),at=time(order.orderdate||order.createdat);
      if(!id||id===context.patientvisituid||at===null||at>=cutoff||(order.patientuid&&uid(order.patientuid)!==context.patientuid))continue;
      const g=get(id,at);
      for(const item of order.patientorderitems||[]){
        if(String(item.ordercattype||"").toUpperCase()!=="MEDICINE")continue;
        const name=safe(item.orderitemname);
        if(!name)continue;
        const dosage=safe(item.dosage,32),unit=safe(first(item.dosageUOM)?.valuedescription,32);
        const route=safe(first(item.routeuid)?.valuedescription,80),freq=safe(first(item.frequencyuid)?.name,80);
        const regimen=safe([dosage,unit,route,freq].filter(Boolean).join(" "),240);
        g.medications.push({drug_name:name,regimen});
      }
    }
    return [...groups.values()].sort((a,b)=>b.at-a.at).slice(0,5).map(g=>({
      days_before_order:days(g.at,cutoff),medications:g.medications.slice(0,100),
      note_concepts:[...new Set(g.note_concepts)],diagnosis_codes:[...new Set(g.diagnosis_codes)],
    }));
  }
  async function loadEpisode(context,headers,request,cutoff,orderNumber) {
    const hdr={"content-type":"application/json;charset=UTF-8",appname:"ARCUSAIR",utcoffset:"420"};
    for(const key of ["incus-token","departmentuid","orguid","parentorguid","roleuid","useruid"])if(headers[key])hdr[key]=headers[key];
    const seen=new Set(),medications=[];
    let uncertain=0,confirmedCurrent=false;
    const active=/^(ordered|dispensed|partially dispensed|allocated|verified|active|pending|in progress|requested)$/i;
    for(let page=1;page<=20;page++){
      const response=await request({type:"BKN_SERVER_PROXY",url:"https://arcusair.bdms.co.th/ordermanagement/patientorder/getallorderitem",
        method:"POST",headers:hdr,body:{patientuid:context.patientuid,patientvisituid:context.patientvisituid,pagesize:500,pagenumber:page,isactive:true,sortorder:"-orderdate"}});
      const orders=response?.json?.orderitems;
      if(!response?.ok||!Array.isArray(orders))return null;
      for(const order of orders){
        if((order.patientuid&&uid(order.patientuid)!==context.patientuid)||(order.patientvisituid&&uid(order.patientvisituid)!==context.patientvisituid))continue;
        const item=first(order.patientorderitems);
        if(!item||typeof item!=="object")continue;
        const ref=norm(order.ordernumber).toUpperCase();
        if(ref===orderNumber) {confirmedCurrent=true;continue;}
        const category=norm(item.ordercattype||order.ordercattype||first(item.orderitemuid)?.ordercatuid?.name).toUpperCase();
        if(category!=="MEDICINE")continue;
        const status=norm(first(item.statusuid)?.valuedescription);
        if(!active.test(status))continue;
        const id=uid(item._id);
        if(id&&seen.has(id))continue;
        if(id)seen.add(id);
        const ordered=time(order.orderdate),start=time(item.startdate)??ordered;
        let end=time(item.enddate||item.stopdate||item.discontinueddate);
        const duration=Number(item.duration),durationUnit=norm(first(item.durationunituid||item.durationuomuid||item.durationUOM)?.valuedescription||item.durationunit);
        if(end===null&&start!==null&&duration>0&&duration<=3650){
          if(/^days?$/i.test(durationUnit))end=start+duration*DAY;
          if(/^hours?$/i.test(durationUnit))end=start+duration*3600000;
        }
        if(ordered!==null&&ordered>cutoff||start!==null&&start>cutoff||end!==null&&end<cutoff)continue;
        if(!ref||ordered===null||start===null||end===null&&BKNOpdLabs.dateKey(start)!==BKNOpdLabs.dateKey(cutoff)&&!(item.isactive===true&&/^(active|ordered)$/i.test(status))){uncertain++;continue;}
        const drug_name=safe(item.orderitemname||first(item.orderitemuid)?.name);
        if(!drug_name){uncertain++;continue;}
        const dose=safe(item.dosage,60),dose_unit=safe(first(item.dosageUOM)?.valuedescription,40);
        const route=safe(first(item.routeuid)?.valuedescription,80),frequency=safe(first(item.frequencyuid)?.name,100);
        const durationText=duration>0?safe([duration,durationUnit].filter(Boolean).join(" "),60):null;
        medications.push({drug_name,regimen:safe([dose,dose_unit,route,frequency,durationText].filter(Boolean).join(" "),240),
          quantity:safe(item.quantity,60),dose,dose_unit,route,frequency,duration:durationText,
          start_offset_days:Math.trunc((start-cutoff)/DAY),end_offset_days:end===null?null:Math.trunc((end-cutoff)/DAY),
          status:status.toLowerCase(),source:"same_episode"});
      }
      if(orders.length<500)return confirmedCurrent?{medications,uncertain_related_count:uncertain}:null;
    }
    return null;
  }
  async function load(context,headers,request,cutoff) {
    const hdr={"content-type":"application/json;charset=UTF-8",appname:"ARCUSAIR",utcoffset:"420",hasanonymouspermission:"false"};
    for(const key of ["incus-token","departmentuid","orguid","parentorguid","roleuid","useruid"])if(headers[key])hdr[key]=headers[key];
    const post=async(path,body)=>{
      const result=await request({type:"BKN_SERVER_PROXY",url:"https://arcusair.bdms.co.th"+path,method:"POST",headers:hdr,body});
      if(!result?.ok)throw Error("Clinical source unavailable");
      return result.json;
    };
    const out={labs_status:"unavailable",labs:[],history_status:"unavailable",history:[],notes_status:"unavailable",note_concepts:[],note_diagnosis_codes:[],vitals:{}};
    const visitQuery=post("/emr/summary/getemrsummaryvisit",{patientuid:context.patientuid,pagenumber:1,notentypeuid:"5b3c67b88c9df34c3e943525",isnotipd:true})
      .then(r=>Array.isArray(r?.emrpatientvisits)?r.emrpatientvisits:null).catch(()=>null);
    await Promise.all([
      (async()=>{
        const raw=await post("/emr/observation/getlatestemrbannervitalsigns",{patientuid:context.patientuid,patientvisituid:context.patientvisituid}).catch(()=>null);
        const mapping={WT:"weight_kg",HT:"height_cm",BMI:"bmi",BSA:"bsa",SBP:"sbp",DBP:"dbp"},latest={};
        for(const entry of raw?.result?.observationbyvisit||[]){
          const r=entry.result||{},key=mapping[norm(r.shorttext).toUpperCase()],at=time(r.observationdate||r.createdat);
          if(!key||at===null||at>cutoff||!/^\d{1,4}(?:\.\d+)?$/.test(norm(r.resultvalue))||latest[key]>=at)continue;
          latest[key]=at;out.vitals[key]=Number(r.resultvalue);
        }
      })(),
      (async()=>{
        let reports=await BKNOpdLabs.load(context,headers,request,{asOf:cutoff}).catch(()=>null);
        let partial=reports===null;
        out.labs=normalizeLabs(reports,cutoff);
        // A recent renal result may be recorded at a preceding visit. Search
        // at most five prior visits, newest first, only if the index visit
        // lacks a renal measurement. Retain renal results only from history.
        const renal=new Set(["creatinine","egfr","crcl","bun","urea"]);
        if(!out.labs.some(x=>["creatinine","egfr","crcl"].includes(x.test))){
          const visits=await visitQuery;
          partial ||= visits===null;
          const prior=(visits||[]).map(v=>({id:uid(v._id),at:time(v.visitcareproviders?.startdate||v.startdate)}))
            .filter(v=>/^[a-f0-9]{24}$/i.test(v.id)&&v.id!==context.patientvisituid&&v.at!==null&&v.at<cutoff)
            .sort((a,b)=>b.at-a.at).filter((v,i,a)=>a.findIndex(x=>x.id===v.id)===i).slice(0,5);
          for(const v of prior){
            const data=await BKNOpdLabs.load({...context,patientvisituid:v.id},headers,request,{asOf:cutoff}).catch(()=>null);
            if(data===null){partial=true;continue;}
            const candidates=normalizeLabs(data,cutoff).filter(l=>renal.has(l.test));
            for(const candidate of candidates)if(!out.labs.some(l=>l.test===candidate.test))out.labs.push(candidate);
            if(out.labs.some(l=>["creatinine","egfr","crcl"].includes(l.test)))break;
          }
        }
        out.labs_status=partial?(out.labs.length?"partial":"unavailable"):(out.labs.length?"available":"none");
      })(),
      (async()=>{
        const [visits,orders]=await Promise.all([visitQuery,post("/ordermanagement/patientorder/search",{patientuid:context.patientuid,ordercattype:["MEDICINE"],pagenumber:1,issummary:false}).then(r=>Array.isArray(r?.patientorders)?r.patientorders:null).catch(()=>null)]);
        if(!visits&&!orders)return;
        out.history=historyGroups(orders,visits,context,cutoff);
        out.history_status=visits&&orders?(out.history.length?"available":"none"):"partial";
      })(),
      (async()=>{
        const visits=await visitQuery;
        const dept=visits?.find(v=>uid(v._id)===context.patientvisituid)?.visitcareproviders?.departmentuid;
        if(!uid(dept))return;
        const raw=await post("/emr/doctornote/search",{patientuid:context.patientuid,patientvisituid:context.patientvisituid,departmentuid:uid(dept)}).catch(()=>null);
        if(!Array.isArray(raw?.doctornote))return;
        const notes=raw.doctornote.filter(n=>{
          const at=time(n.modifiedat||n.createdat);
          return at!==null&&at<=cutoff&&n.statusflag!=="D"&&(!n.patientuid||uid(n.patientuid)===context.patientuid)&&(!n.patientvisituid||uid(n.patientvisituid)===context.patientvisituid);
        });
        const f=findings(notes.map(n=>n.notetext||"").join(" "));
        out.notes_status=notes.length?"available":"none";out.note_concepts=f.concepts;out.note_diagnosis_codes=f.diagnosis_codes;
      })(),
    ]);
    return out;
  }
  globalThis.BKNOpdResearchContext={indexTime,normalizeLabs,historyGroups,findings,load,loadEpisode};
})();

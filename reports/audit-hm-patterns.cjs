const fs=require('fs'),vm=require('vm');const c={console:{log(){}}};c.window=c;vm.createContext(c);
vm.runInContext(fs.readFileSync('BKNPharmacyPortal/src/shared/medical-glossary.js','utf8'),c);
let core=fs.readFileSync('BKNPharmacyPortal/src/shared/translate-core.js','utf8').replace('  function escapeRegex(str) {','  window.auditNormalize = normalizePrescription;\n  function escapeRegex(str) {');vm.runInContext(core,c);
const counts=new Map();let files=0,rows=0;
for(const dir of ['pharmacy_server/data/report-sessions','pharmacy_server/data/home-med-prebuilt']){
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json')).slice(-600)){
  let doc;try{doc=JSON.parse(fs.readFileSync(dir+'/'+file,'utf8'));}catch{continue;}files++;
  for(const med of (doc.source?.meds||doc.result?.meds||[])){
   const raw=med.instruction || med.comment;if(typeof raw!=='string'||!raw.trim())continue;rows++;
   const text=c.auditNormalize(raw);counts.set(text,(counts.get(text)||0)+1);
  }
 }
}
const missing=[...counts].filter(([s])=>/^(Take|Spray|Apply|Insert|Use|Instill|Inhale|Place|Put|Patch|Chew|Drink)\b/i.test(s)&&!c.matchMedicalPattern(s,'th')).sort((a,b)=>b[1]-a[1]);
console.log(JSON.stringify({files,rows,unique:counts.size,unmatchedGenericInstructions:missing.length,examples:missing.slice(0,28)},null,2));


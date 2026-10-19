const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
class Element {
 constructor(){this.attrs={};this.childNodes=[];}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k]||null;}
 closest(selector){if(selector==='[data-freq-th]' && this.attrs['data-freq-th'])return this;return null;}
 set textContent(v){this.childNodes=[{nodeType:3,nodeValue:v,parentElement:this}];}
 get textContent(){return this.childNodes.map(n=>n.nodeValue).join('');}
}
const ctx={console:{log(){}},Node:{TEXT_NODE:3},document:{createElement:()=>new Element()}};ctx.window=ctx;
vm.createContext(ctx);
for(const name of ['medical-glossary.js','translate-core.js'])vm.runInContext(fs.readFileSync('BKNPharmacyPortal/src/shared/'+name,'utf8'),ctx);
const source=fs.readFileSync('BKNPharmacyPortal/src/features/home-med/page-home-med.js','utf8');
vm.runInContext(source.slice(source.indexOf('async function _hmTranslateText'),source.indexOf('async function _applyTranslate')),ctx);
(async()=>{
 const raw='Take 1 Tablet Once Daily After Breakfast';
 const thai=await ctx._hmTranslateText(raw,'th');
 assert(/[ก-๙]/.test(thai));
 const english=await ctx._hmTranslateText(raw,'en');
 assert(/take/i.test(english));
 assert.equal(await ctx._hmTranslateText(raw,'th'),thai,'switching languages must not accumulate translations');
 let q=ctx._hmQuantity('10 เม็ด','en');assert.equal(q.thai,'10 เม็ด');assert.match(q.unit,/tablet/i);
 q=ctx._hmQuantity('10 Tablet','');assert.equal(q.thai,'10 เม็ด');assert.equal(q.unit,'');
 q=ctx._hmQuantity('2 Bottle','en');assert.equal(q.thai,'2 ขวด');assert.match(q.unit,/bottle/i);
 q=ctx._hmQuantity('10 เม็ด','zh-CN');assert.equal(q.thai,'10 เม็ด');assert.equal(q.unit,'片');
 q=ctx._hmQuantity('2.5 ml','en');assert(q.thai.startsWith('2.5'));assert(!/\d/.test(q.unit));
 const html=fs.readFileSync('BKNPharmacyPortal/src/features/home-med/page-home-med.html','utf8');
 assert(html.includes('Thai only (ไทยเท่านั้น)'));
 const note=await ctx._hmSecondaryText('วันจันทร์\nTake as prescribed; swallow with water.','en');
 assert.equal(note,'Monday\nTake as prescribed; swallow with water.');
 assert.equal(await ctx._hmSecondaryText('ทานเฉพาะเวลาวิงเวียนศีรษะ','en'),'Take only when dizzy.');
 const missing=await ctx._hmSecondaryText('ข้อความที่ไม่มีในพจนานุกรม\nVitamin supplement.','en');
 assert(missing.includes('ยังไม่มีคำแปลออฟไลน์'));
 assert(missing.includes('Vitamin supplement.'));
 assert(!missing.includes('ข้อความที่ไม่มีในพจนานุกรม'));
 assert.equal(await ctx._hmSecondaryText('Take 1 Tablet For 7 Days','en'),'Take 1 Tablet For 7 Days');
 for (const page of ['page-home-med.html','OPD-Sheet.html']) {
   const html=fs.readFileSync('BKNPharmacyPortal/src/features/home-med/'+page,'utf8');
   assert(!html.includes('option value="tl"'));assert(!html.includes('option value="bn"'));
 }
 for (const lang of ['lo','my','km','vi','id','ms','zh-CN','zh-TW','ja','ko','hi','ar','fr','ru']) {
   assert.notEqual(ctx._freq('once daily',lang),'once daily',lang+' must have offline frequency support');
   assert(ctx.matchQtyNoLabel('10 Tablet',lang),lang+' must support quantity translation');
 }
 ctx._medDbByCode={sample:{instructions:[{type:'Patient Instruction',EN:'Take as prescribed; swallow with water.',LO:'ຮັບປະທານຕາມຄຳສັ່ງແພດ; ກືນຢາພ້ອມນ້ຳ.',LO_status:'translated',LO_source_EN:'Take as prescribed; swallow with water.'}]}};
 assert.equal(await ctx._hmSecondaryText('Take as prescribed; swallow with water.','lo'),ctx._medDbByCode.sample.instructions[0].LO);
 assert.equal(ctx._hmLaoPatientInstruction('unrelated instruction'),'');
 ctx._medDbByCode={sample:{instructions:[{type:'Patient Instruction',EN:'changed instruction',LO:'ຢາ',LO_source_EN:'old instruction'}]}};
 assert.equal(ctx._hmLaoPatientInstruction('changed instruction'),'','stale Lao must not be used after source edit');
 const japanese=JSON.parse(fs.readFileSync('pharmacy_server/data/rx/japanese-patient-instruction-phrases.json','utf8'));
 for (const [english,jp] of Object.entries(japanese)) {
   assert.equal(await ctx._hmTranslateText(english,'ja'),jp,'Japanese core exact label');
   assert.equal(await ctx._hmSecondaryText(english,'ja'),jp,'Japanese page exact label');
 }
 ctx._medDbByCode={sample:{instructions:[{type:'Patient Instruction',EN:'custom source',JA:'個別の指示',JA_status:'translated',JA_source_EN:'custom source'}]}};
 assert.equal(await ctx._hmSecondaryText('custom source','ja'),'個別の指示');
 assert.equal(ctx._hmStoredPatientInstruction('custom source','lo'),'','language caches remain separate');
 ctx._medDbByCode={sample:{instructions:[{type:'Patient Instruction',EN:'changed source',JA:'古い指示',JA_source_EN:'old source'}]}};
 assert.equal(ctx._hmStoredPatientInstruction('changed source','ja'),'','stale Japanese must not be used');
 assert.match(await ctx._hmSecondaryText('unknown instruction without a pattern','ja'),/ยังไม่มีคำแปลออฟไลน์/);
 const chinese=JSON.parse(fs.readFileSync('pharmacy_server/data/rx/chinese-simplified-patient-instruction-phrases.json','utf8'));
 for (const [english,zh] of Object.entries(chinese)) {
   assert.equal(await ctx._hmTranslateText(english,'zh-CN'),zh,'Chinese core exact label');
   assert.equal(await ctx._hmSecondaryText(english,'zh-CN'),zh,'Chinese page exact label');
   assert.equal(ctx.matchChinesePatientInstruction(english,'zh-TW'),null,'Simplified labels must not override Traditional');
 }
 ctx._medDbByCode={sample:{instructions:[{type:'Patient Instruction',EN:'custom source',ZH_CN:'个别说明',ZH_CN_status:'translated',ZH_CN_source_EN:'custom source'}]}};
 assert.equal(await ctx._hmSecondaryText('custom source','zh-CN'),'个别说明');
 assert.equal(ctx._hmStoredPatientInstruction('custom source','ja'),'');
 ctx._medDbByCode={sample:{instructions:[{type:'Patient Instruction',EN:'changed source',ZH_CN:'旧说明',ZH_CN_source_EN:'old source'}]}};
 assert.equal(ctx._hmStoredPatientInstruction('changed source','zh-CN'),'');
 assert.match(await ctx._hmSecondaryText('unknown instruction without a pattern','zh-CN'),/ยังไม่มีคำแปลออฟไลน์/);
 const review=JSON.parse(fs.readFileSync('reports/lao-complete-integration-review.json','utf8'));
 const md=fs.readFileSync('reports/medicine_instructions_EN_LAO_COMPLETE.md','utf8');
 let checked=0;
 for(const line of md.split(/\r?\n/)) {
   if(!/^\|\s*\d+\s*\|/.test(line))continue;
   const cols=line.split('|').slice(1,-1).map(x=>x.trim());
   const id=Number(cols[0]);
   if(review.heldRows.some(row=>row.row===id)) {
     assert.equal(ctx.matchLaoPatientInstruction(cols[1],'lo'),null,'held row '+id);
   } else {
     assert.equal(ctx.matchLaoPatientInstruction(cols[1],'lo'),cols[2],'import row '+id);
     assert.equal(await ctx._hmTranslateText(cols[1],'lo'),cols[2],'core preserves exact label '+id);
     checked++;
   }
 }
 assert.equal(checked,review.usablePhrases);
 assert.equal(ctx.matchLaoPatientInstruction('D','lo'),null);
 assert.equal(ctx.matchLaoPatientInstruction('EXTERNAL USE ONLY','en'),null);
 console.log('PASS: Thai default, repeatable independent translations, Thai/English quantity input, Chinese units, decimal quantity');
})().catch(e=>{console.error(e);process.exitCode=1;});

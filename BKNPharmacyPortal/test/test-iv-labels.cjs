const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function load() {
 let printed='';
 const doc={open(){},write(value){printed=value;},close(){}};
 const document={getElementById(){return null;},body:{appendChild(){}},createElement(){return {style:{},setAttribute(){},contentDocument:doc};}};
 const window={};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/features/iv-worklist/iv-sticker-print.js'),'utf8'),{window,document,setTimeout(){},console});
 return {S:window.IVSticker,html:()=>printed};
}
const row={hn:'DEMO',name:'Demo Patient',room:'801',slot:'18:00:00',preparedAt:'2026-10-15T01:00:00Z',expiresAt:'2026-10-16T01:00:00Z',drug:{name:'Demo IV',dose:'1 Gram',solvent:'NSS 100 mL',stabilityHours:24}};
test('global mix time applies to both labels and preserves stored preparation',()=>{
 const {S}=load();S.setMixTime('2026-10-15T06:00:00Z');
 const printed=S.labelRow(row);
 assert.equal(printed.expiresAt,'2026-10-16T06:00:00.000Z');
 assert.equal(row.preparedAt,'2026-10-15T01:00:00Z');
 for(const build of [S.buildIpdLabel,S.buildSmallLabel])assert(build(row).includes(S.fmtDatetime(printed.expiresAt)));
 assert(!S.buildIpdLabel(row).includes('18:00:00:00'));
 S.setMixTime(null);assert.equal(S.labelRow(row),row);
});
test('department print job contains one patient and prep label per dose',()=>{
 const {S,html}=load();S.printBoth([row,{...row,slot:'22:00'}]);
 assert.equal((html().match(/class="label-ipd"/g)||[]).length,2);
 assert.equal((html().match(/class="label-sm"/g)||[]).length,2);
 assert(html().indexOf('class="label-ipd"')<html().indexOf('class="label-sm"'));
 assert(html().includes('size: 8cm 3.5cm'));
});
test('each medicine uses its own stability duration',()=>{
 const {S}=load();S.setMixTime('2026-10-15T06:00:00Z');
 assert.equal(S.labelRow({...row,drug:{...row.drug,stabilityHours:4}}).expiresAt,'2026-10-15T10:00:00.000Z');
 assert.throws(()=>S.labelRow({...row,drug:{name:'Unknown'}}),/Missing stability rule/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function load() {
 let printed='';
 const doc={open(){},write(value){printed=value;},close(){}};
 const document={baseURI:'chrome-extension://synthetic/src/features/iv-worklist/page-iv-worklist.html',getElementById(){return null;},body:{appendChild(){}},createElement(){return {style:{},setAttribute(){},contentDocument:doc};}};
 const window={};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/features/iv-worklist/iv-sticker-print.js'),'utf8'),{window,document,URL,setTimeout(){},clearTimeout(){},console});
 return {S:window.IVSticker,html:()=>printed};
}
const row={hn:'DEMO',name:'Demo Patient',room:'801',slot:'18:00:00',preparedAt:'2026-10-15T01:00:00Z',expiresAt:'2026-10-16T01:00:00Z',drug:{name:'Demo IV',dose:'1 Gram',solvent:'NSS 100 mL',stabilityHours:24}};
test('both labels preserve stored preparation and expiry with a global default',()=>{
 const {S}=load();S.setMixTime('2026-10-15T06:00:00Z');
 const printed=S.labelRow(row);
 assert.equal(printed.expiresAt,row.expiresAt);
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
 assert(html().includes('chrome-extension://synthetic/src/assets/fonts/Sarabun-Regular.ttf'));
 assert(!html().includes('fonts.googleapis.com'));
});
test('global time cannot silently replace stored preparation or invent unsaved expiry',()=>{
 const {S}=load();S.setMixTime('2026-10-15T06:00:00Z');
 assert.equal(S.labelRow(row),row);
 assert.throws(()=>S.labelRow({...row,preparedAt:null,expiresAt:null}),/Save the mix time/);
});
const C=require('../src/features/iv-worklist/iv-worklist-core.js');
test('queue slot display normalizes seconds once',()=>{
 assert.equal(C.slotTime('18:00'),'18:00:00');
 assert.equal(C.slotTime('18:00:00'),'18:00:00');
 assert.equal(C.slotTime('23:59:30'),'23:59:30');
 assert.equal(C.slotTime(null),'—');
});
test('UI blocks expired send and same-person check',()=>{
 const checked={status:'checked',preparedBy:'A',checkedBy:'B',expiresAt:'2000-01-01T00:00:00Z'};
 assert.match(C.transitionError(checked,'sent'),/Expired/);
 assert.match(C.transitionError({...checked,checkedBy:'A'},'sent'),/differ/);
 assert.match(C.transitionError({...checked,status:'preparing',checkedBy:'A'},'checked'),/differ/);
});

test('manual and scanned rows for the same admission share one patient card',()=>{
 const base={hn:'TEST',visitNo:'I48-26-000001',room:'410',ward:'Ward 4',name:'Synthetic',status:'ordered',drug:{name:'IV'}};
 const rows=[{...base,id:'manual',patientvisituid:'',slot:'14:00'}, {...base,id:'scanned',patientvisituid:'known-visit',slot:'23:59'}];
 const cards=C.groupByPatient(rows,Date.now());
 assert.equal(cards.length,1);assert.equal(cards[0].rows.length,2);
 assert.equal(C.groupByPatient([...rows,{...base,id:'other',visitNo:'I48-26-000002',patientvisituid:'another-visit'}],Date.now()).length,2);
});

test('delivery report marks dispatched doses with sender and timestamp',()=>{
 const {S}=load();
 const html=S.buildSendReport([{ward:'Ward 4',room:'401',rows:[{...row,status:'sent',sentBy:'Synthetic sender',sentAt:'2026-10-19T07:00:00Z'}]}],{});
 assert(html.includes('Sent · Synthetic sender'));
 assert(html.includes(S.fmtDatetime('2026-10-19T07:00:00Z')));
});

'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const nonce='a'.repeat(32), origin='https://arcusair.bdms.co.th';
let listener, received=[];
let keydown;
const classes = new Set();
const sent=[];
const filters=[];
let revealed=0;
const list={scrollTop:32,getBoundingClientRect:()=>({top:5,bottom:80})};
const row={isConnected:true,getBoundingClientRect:()=>({left:4,right:144,top:10,bottom:30}),
  scrollIntoView(){revealed++;list.scrollTop=0;}};
const note = {querySelector:()=>({setAttribute(){}})};
const noteDocument = {
  URL:'chrome-extension://example/opd-note.html#opdNote='+nonce,
  body:{append(node){node.ownerDocument=noteDocument;}},
};
const parent={postMessage:(data,target)=>sent.push({data,target}),frames:[{document:noteDocument}]};
const sandbox={URL,URLSearchParams,location:{
  hash:'#opdEmbed='+nonce,href:'chrome-extension://example/OPD-Sheet.html#opdEmbed='+nonce,
},parent,innerHeight:100,
  document:{
    body:{classList:{
      add:(...names)=>names.forEach(name=>classes.add(name)),
      toggle:(name,enabled)=>enabled ? classes.add(name) : classes.delete(name),
      contains:name=>classes.has(name),
    }},
    head:{append(){}},createElement:()=>({}),getElementById:id=>id==='histNoteBlock' ? note : id==='histList' ? list : null,
    addEventListener:(type,fn)=>{if(type==='keydown') keydown=fn;},
  },
  addEventListener:(type,fn)=>{if(type==='message') listener=fn;}};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/features/home-med/opd-embed.js'),'utf8'),sandbox);
sandbox.HMEmbed.subscribe('', '', msg=>received.push(msg));
assert.equal(sent[0].data.type,'BKN_OPD_READY');
const data={type:'BKN_OPD_CONTEXT',nonce,context:{patientuid:'b'.repeat(24),patientvisituid:'c'.repeat(24)}};
listener({origin:'https://unrelated.test',source:parent,data});
listener({origin,source:{},data});
listener({origin,source:parent,data:{...data,nonce:'wrong'}});
assert.equal(received.length,0,'untrusted handoffs must be rejected');
listener({origin,source:parent,data});
listener({origin,source:parent,data});
assert.equal(received.length,1,'context must be accepted exactly once');
assert.equal(received[0].context.mode,'opd');
sandbox.HMEmbed.summary({vitals:[]});
assert.equal(sent[1].data.type,'BKN_OPD_SUMMARY');
assert.equal(sent[1].target,origin);
const mount={type:'BKN_OPD_MOUNT_NOTE',nonce,index:0};
listener({origin,source:parent,data:{...mount,nonce:'wrong'}});
assert.equal(note.ownerDocument,undefined);
listener({origin,source:parent,data:mount});
assert.equal(note.ownerDocument,noteDocument);
const view={type:'BKN_OPD_VIEW',nonce,history:true};
listener({origin:'https://unrelated.test',source:parent,data:view});
listener({origin,source:{},data:view});
listener({origin,source:parent,data:{...view,nonce:'wrong'}});
assert.equal(classes.has('opd-history-only'),false);
listener({origin,source:parent,data:view});
assert.equal(classes.has('opd-history-only'),true);
sandbox.HMEmbed.bindHistoryHover(medicine=>{
  filters.push(medicine);
  return medicine?.code==='123' ? row : null;
});
const hover={type:'BKN_OPD_HISTORY_HOVER',nonce,requestId:3,medicine:{code:'123',name:'Synthetic medicine'}};
listener({origin,source:parent,data:{...hover,nonce:'wrong'}});
assert.equal(filters.length,0);
listener({origin,source:parent,data:hover});
assert.equal(filters[0],hover.medicine);
assert.equal(revealed,1);
assert.equal(sent.at(-1).data.type,'BKN_OPD_HISTORY_TARGET');
assert.equal(sent.at(-1).data.requestId,3);
assert.equal(sent.at(-1).data.target.right,144);
assert.equal(sent.at(-1).data.target.top,10);
listener({origin,source:parent,data:{...hover,requestId:4,medicine:{code:'456',name:'Unmatched medicine'}}});
assert.equal(sent.at(-1).data.target,null);
listener({origin,source:parent,data:{...hover,requestId:5,medicine:null}});
assert.equal(filters.at(-1),null);
assert.equal(list.scrollTop,32);
listener({origin,source:parent,data:hover});
listener({origin,source:parent,data:{...view,history:false}});
assert.equal(classes.has('opd-history-only'),false);
assert.equal(filters.at(-1),null);
const count=sent.length;
listener({origin,source:parent,data:hover});
assert.equal(sent.length,count);
sandbox.HMEmbed.medicationTags([{key:'123',rm:true,adjusted:true}]);
assert.equal(sent.at(-1).data.type,'BKN_OPD_TAGS');
assert.equal(sent.at(-1).target,origin);
keydown({key:'Escape'});
assert.equal(sent.at(-1).data.type,'BKN_OPD_CLOSE');
assert.equal(received.length,1,'changing views must preserve the loaded context');
console.log('PASS: authenticated embed context, summary, history view, arrow, badges and close');

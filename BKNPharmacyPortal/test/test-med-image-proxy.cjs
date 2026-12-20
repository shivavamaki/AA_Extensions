'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../background.js'),'utf8');
const start=source.indexOf("        if (msg.responseType === 'imageDataUrl')");
const end=source.indexOf('        const text = await res.text();',start);
const code=source.slice(start,end);
async function run(mime,bytes,url='http://10.134.110.81:8765/med-image/SYNTHETIC') {
 let response;
 const ctx={URL,Uint8Array,String,btoa,method:'GET',msg:{responseType:'imageDataUrl',url},
  res:{ok:true,status:200,headers:{get:()=>mime},arrayBuffer:async()=>bytes.buffer},sendResponse:r=>{response=r;}};
 await vm.runInNewContext('(async()=>{'+code+'})()',ctx);
 return response;
}
(async()=>{
 const bytes=new Uint8Array([0,1,127,128,255]);
 const good=await run('image/png',bytes);
 assert.equal(good.dataUrl,'data:image/png;base64,AAF/gP8=');
 assert.equal((await run('text/html',bytes)).ok,false);
 assert.equal((await run('image/png',bytes,'http://10.134.110.81:8765/api/auth')).ok,false);
 const large=new Uint8Array(5*1024*1024+1);
 assert.equal((await run('image/png',large,'http://10.134.110.81:8765/med-image/SYNTHETIC?size=512')).status,413);
 assert.equal((await run('image/png',large)).ok,true);
 assert.equal((await run('image/png',new Uint8Array(8*1024*1024+1))).status,413);
 console.log('PASS: medicine image binary transport, MIME/path validation and size limit');
})().catch(e=>{console.error(e);process.exitCode=1});

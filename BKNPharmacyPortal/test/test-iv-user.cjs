const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('missing portal session never fetches extension-origin auth and preserves explicit identity', async () => {
  let localFetches = 0, finishAuth;
  const window = {location:{protocol:'chrome-extension:'}, BKNData:{serverFetch:async route => {
    if(route === '/api/iv-staff') return {ok:true,json:[]};
    return new Promise(resolve => { finishAuth = () => resolve({ok:false,status:401}); });
  }}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/features/iv-worklist/iv-user.js'),'utf8'), {
    window, document:{querySelector(){return null;},querySelectorAll(){return [];}},
    localStorage:{getItem(){return '';},setItem(){}}, fetch(){localFetches++;throw Error('Wrong origin');}
  });
  const pending = window.IVUser.init();
  window.IVUser.setPreparedBy('Explicit preparer');
  finishAuth(); await pending;
  assert.equal(localFetches, 0);
  assert.equal(window.IVUser.state.preparedBy, 'Explicit preparer');
});

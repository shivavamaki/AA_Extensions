"use strict";
(() => {
  const uid = value => { if (Array.isArray(value)) value = value[0]; return typeof value === 'string' ? value : value?._id || ''; };
  const validId = value => /^[a-f0-9]{24}$/i.test(value || '');
  function dateKey(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  }
  function normalize(raw, context, today = dateKey(Date.now()), asOf = null) {
    if (!Array.isArray(raw?.labresult)) throw Error('Invalid lab result response.');
    const seen = new Set();
    return raw.labresult.filter(report => {
      if (report.statusflag === 'D') return false;
      if (report.patientuid && uid(report.patientuid) !== context.patientuid) return false;
      if (report.patientvisituid && uid(report.patientvisituid) !== context.patientvisituid) return false;
      const recorded = Date.parse(report.resultdate);
      return Number.isFinite(asOf) ? Number.isFinite(recorded) && recorded <= asOf : dateKey(report.resultdate) === today;
    }).map(report => {
      const rows = (Array.isArray(report.resultvalues) ? report.resultvalues : []).map(item => ({
        name:String(item.name || item.shorttext || 'Test'),
        value:String(item.resultvalue ?? '').trim(),
        unit:String(item.uomuid?.valuedescription || ''),
        flag:['H','L'].includes(item.HLN) ? item.HLN : '',
        comment:String(item.comments || ''),
      })).filter(item => item.value);
      const key = report._id || JSON.stringify([report.orderitemuid?.name,report.resultdate,rows]);
      if (seen.has(key)) return null;
      seen.add(key);
      return {name:String(report.orderitemuid?.name || 'Laboratory results'),at:report.resultdate,rows};
    }).filter(report => report && report.rows.length).sort((a,b) => new Date(b.at)-new Date(a.at));
  }
  async function load(context, liveHeaders, request, {asOf = null} = {}) {
    if (!validId(context.patientuid) || !validId(context.patientvisituid)) throw Error('Patient visit context is unavailable.');
    const headers = {'content-type':'application/json;charset=UTF-8',appname:'ARCUSAIR',utcoffset:'420'};
    for (const [key,value] of Object.entries(liveHeaders || {})) {
      if (['incus-token','departmentuid','orguid','parentorguid','roleuid','useruid'].includes(key.toLowerCase()) && value) headers[key.toLowerCase()] = value;
    }
    if (!headers['incus-token']) throw Error('ArcusAir session unavailable. Refresh the page.');
    const post = async (path, body) => {
      const result = await request({type:'BKN_SERVER_PROXY',url:'https://arcusair.bdms.co.th'+path,method:'POST',headers,body});
      if (!result?.ok) throw Error('Unable to load lab results. Click Reload.');
      return result.json;
    };
    // Discover the visit's order-item IDs without guessing a laboratory category
    // code. The lab endpoint returns only results matching those item IDs.
    const ids = new Set();
    for (let page=1;page<=20;page++) {
      const raw = await post('/ordermanagement/patientorder/getallorderitem', {
        patientuid:context.patientuid,patientvisituid:context.patientvisituid,
        pagesize:500,pagenumber:page,isactive:true,sortorder:'-orderdate',
      });
      if (!Array.isArray(raw?.orderitems)) throw Error('Unable to read patient order items.');
      for (const item of raw.orderitems) {
        if (item.patientuid && uid(item.patientuid) !== context.patientuid) continue;
        if (item.patientvisituid && uid(item.patientvisituid) !== context.patientvisituid) continue;
        const id = uid(item.patientorderitems);
        if (validId(id)) ids.add(id);
      }
      if (raw.orderitems.length < 500) break;
      if (page===20) throw Error('Too many order items. Check the ArcusAir Lab page.');
    }
    if (!ids.size) return [];
    const reports = [], list = [...ids];
    for (let offset=0;offset<list.length;offset+=100) {
      const raw = await post('/lab/labresult/getresultitem', {
        patientvisituid:context.patientvisituid,patientorderitemuid:list.slice(offset,offset+100),
        discontinuedstatusuid:'579b0bcbf3fd3fa90b83e330',
      });
      if (!Array.isArray(raw?.labresult)) throw Error('Invalid lab result response.');
      reports.push(...raw.labresult);
    }
    return normalize({labresult:reports}, context, undefined, asOf);
  }
  globalThis.BKNOpdLabs = {dateKey,normalize,load};
})();

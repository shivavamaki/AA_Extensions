(function(root) {
  'use strict';
  const compare = (a,b) => String(a || '').localeCompare(String(b || ''), 'en', {numeric:true});
  const stages = [
    ['Accepted','acceptedAt',null,'Accepted into worklist'],
    ['Prepared','preparedAt','preparedBy','Started preparing'],
    ['Checked','checkedAt','checkedBy','Checked (second person)'],
    ['Sent','sentAt','sentBy','Sent to ward'],
  ];
  function process(row, stage) {
    const [,field,userField,action] = stage;
    const entry = (row.auditLog || []).find(e => e.action === action);
    return {ts:row[field] || entry?.ts, user:(userField && row[userField]) || entry?.user || 'Unrecorded'};
  }
  function acknowledgements(rows) {
    const result=[];
    for(const row of rows) {
      const accepted=process(row,stages[0]);
      if(accepted.ts) result.push({row,...accepted,action:'Accepted into worklist',kind:'acceptance'});
      for(const event of row.orderAlerts || []) if(event.acknowledgedAt) result.push({row,ts:event.acknowledgedAt,user:event.acknowledgedBy || 'Unrecorded',action:event.label + ': ' + JSON.stringify(event.from) + ' → ' + JSON.stringify(event.to),kind:'acknowledgement'});
      for(const event of Object.values(row.queueAlertAcknowledgements || {}))result.push({row,ts:event.acknowledgedAt,user:event.acknowledgedBy || 'Unrecorded',action:event.label,kind:'acknowledgement'});
      if(row.cancellationAcknowledgedAt) result.push({row,ts:row.cancellationAcknowledgedAt,user:row.cancellationAcknowledgedBy || 'Unrecorded',action:'Cancellation acknowledged',kind:'acknowledgement'});
    }
    return result.sort((a,b)=>(Date.parse(b.ts) || 0)-(Date.parse(a.ts) || 0));
  }
  function workload(rows) {
    const users=new Map();
    function user(name) {name=name || 'Unrecorded';if(!users.has(name))users.set(name,{name,Accepted:0,Prepared:0,Checked:0,Sent:0,acknowledgements:0});return users.get(name);}
    for(const row of rows) for(const stage of stages) {const event=process(row,stage);if(event.ts)user(event.user)[stage[0]]++;}
    for(const event of acknowledgements(rows)) if(event.kind==='acknowledgement')user(event.user).acknowledgements++;
    return [...users.values()].sort((a,b)=>compare(a.name,b.name));
  }
  function activity(rows) {
    const events=[];
    for(const row of rows) {
      for(const event of row.auditLog || [])events.push({row,...event});
      for(const event of row.arcusCheckLog || [])events.push({row,ts:event.ts,user:'ArcusAir automatic check',action:event.ok ? 'Checked orders · '+event.alerts+' new alerts' : 'Check failed · '+event.error});
      if(!row.arcusCheckLog?.length && row.arcusCheckedAt)events.push({row,ts:row.arcusCheckedAt,user:'ArcusAir',action:'Last saved order check (legacy)'});
      for(const event of row.orderAlerts || [])events.push({row,ts:event.ts,user:'ArcusAir',action:event.label+': '+JSON.stringify(event.from)+' → '+JSON.stringify(event.to)});
    }
    return events.sort((a,b)=>(Date.parse(b.ts) || 0)-(Date.parse(a.ts) || 0));
  }
  function tracking(rows) {return [...rows].sort((a,b)=>compare(a.ward,b.ward)||compare(a.room,b.room)||compare(a.hn,b.hn)||compare(a.date,b.date)||compare(a.slot,b.slot));}
  const api={stages,process,acknowledgements,workload,activity,tracking};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.IVDashboardCore=api;
})(typeof window!=='undefined'?window:globalThis);

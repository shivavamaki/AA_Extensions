"use strict";
(() => {
  function build(snapshot, staffText, previous, now = Date.now(), uuid = () => crypto.randomUUID()) {
    if (!snapshot?.active || snapshot.busy || snapshot.pendingFinal || !/^[IOE][A-Za-z0-9._/-]{1,159}$/.test(snapshot.prescription || ""))
      throw Error("Scan an order in an idle checker before exporting.");
    const captured = Date.parse(snapshot.updatedAt);
    if (!Number.isFinite(captured) || Math.abs(now-captured)>30000) throw Error("Refresh the current checker snapshot first.");
    if (!Array.isArray(snapshot.medicines) || !snapshot.medicines.length || snapshot.medicines.length>200)
      throw Error("Current medicine rows are required.");
    const staff = [...new Set(staffText.split(",").map(s=>s.trim()).filter(Boolean))];
    if (!staff.length || staff.length>40 || staff.some(s=>s.length>100 || /[\u0000-\u001f]/.test(s)))
      throw Error("Enter 1–40 exact pharmacy usernames separated by commas.");
    const day = new Date(now+7*3600000).toISOString().slice(0,10);
    const key = day+":"+snapshot.prescription;
    const existing = previous?.key===key ? previous : null;
    if (existing && (!/^pkg_[a-f0-9]{32}$/.test(existing.packageId) || !Number.isSafeInteger(existing.revision) || existing.revision<1 || existing.revision>=Number.MAX_SAFE_INTEGER))
      throw Error("Invalid saved mobile package identity.");
    const packageId=existing?.packageId || "pkg_"+uuid().replaceAll("-", "");
    const revision=(existing?.revision || 0)+1;
    const medicineRows=snapshot.medicines.map((m,index)=>{
      if(typeof m.code!=="string" || !m.code || m.code.length>80 || /[\u0000-\u001f]/.test(m.code) || typeof m.checked!=="boolean") throw Error("Invalid current medicine row.");
      return {rowId:String(index+1),code:m.code,sourceChecked:m.checked};
    });
    return {identity:{key,packageId,revision},package:{schemaVersion:1,packageId,revision,orderNumber:snapshot.prescription,
      sourceCapturedAt:new Date(captured).toISOString(),medicineRows,assignedStaffIds:staff}};
  }
  if (typeof module!=="undefined") module.exports={build};
  else window.BknMobilePackage={build};
})();

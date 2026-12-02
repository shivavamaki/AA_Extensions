const ARCUS_ORIGINS = chrome.runtime.getManifest().host_permissions.map((pattern) => new URL(pattern).origin);
const SHEET = chrome.runtime.getURL("src/features/home-med/page-home-med.html");
const launchKey = (id) => 'launch:' + id;

async function arcus(tabId, request) {
  const [frame] = await chrome.scripting.executeScript({
    target: {tabId}, world: "MAIN", func: arcusRead, args: [request, ARCUS_ORIGINS]
  });
  if (!frame?.result) throw new Error("Open the IPD discharge workbench in Arcus AIR.");
  if (frame.result.error) throw new Error(frame.result.error);
  return frame.result;
}

// Runs inside the Arcus AIR tab. The app's $http interceptors supply its live session.
async function arcusRead(request, allowedOrigins) {
  try {
    if (!allowedOrigins.includes(location.origin)) throw new Error("Open Arcus AIR.");
    const isDischarge = Array.from(document.querySelectorAll("td.md-cell")).some((cell) =>
      cell.getClientRects().length && cell.textContent.trim().toUpperCase() === "DISCHARGE MEDICATION");
    if (!isDischarge) throw new Error("Open the selected patient's Discharge Medication view.");
    const root = angular.element(document.documentElement);
    const injector = root.injector();
    const state = injector.get("$state");
    const params = state.params || {};
    const idOf = (value) => typeof value === "string" ? value : value?._id || "";
    const panels = Array.from(document.querySelectorAll('md-content[ng-if="vm.showdetailspanel"]'))
      .filter((panel) => panel.getClientRects().length);
    let selected;
    for (const panel of panels) {
      for (let scope = angular.element(panel).scope(); scope; scope = scope.$parent) {
        if (scope.vm?.selecteddispense) {
          const candidate = scope.vm.selecteddispense;
          if (selected && selected !== candidate) throw new Error("Select one discharge encounter.");
          selected = candidate;
          break;
        }
      }
    }
    const patient = selected?.patientuid;
    const visit = selected?.patientvisituid;
    const patientuid = idOf(patient ?? params.patientuid ?? params.patientUid);
    const patientvisituid = idOf(visit ?? params.patientvisituid ?? params.patientVisitUid ?? params.visituid);
    if (![patientuid, patientvisituid].every((id) => /^[a-f0-9]{24}$/i.test(id))) {
      throw new Error("Select a discharge encounter with a patient and visit.");
    }
    const context = {
      patientuid, patientvisituid,
      hn: patient?.mrn || "",
      an: visit?.visitid || selected?.visitid || "",
      diagnosis: document.querySelector("patient-emr-banner .sec-first-section .overme")?.textContent.trim() || ""
    };
    if (request.kind === "context") return {context};
    if (patientuid !== request.context.patientuid || patientvisituid !== request.context.patientvisituid) {
      throw new Error("The selected Arcus AIR encounter changed. Open a new sheet for this encounter.");
    }

    const http = injector.get("$http");
    const user = root.scope()?.$root?.UserContext || {};
    const departmentuid = user.DepartmentUID || params.departmentuid || params.logindepartmentuid || "";
    const read = async (path, body, timeoutMs = 12000) => {
      // Arcus AIR request interceptors can copy the config before $http uses it.
      // A numeric timeout survives that copy and lets Angular cancel the XHR.
      const response = await http.post(path, body, {timeout: timeoutMs});
      if (!response.data || typeof response.data !== "object") throw new Error("Unexpected Arcus AIR response.");
      return response.data;
    };
    const reconcile = async () => {
      const uid = idOf(selected?.medreconcileuid ?? params.medreconcileuid);
      if (!/^[a-f0-9]{24}$/i.test(uid)) return null;
      return read("/ordermanagement/medreconcile/getdetail", {medreconcileuid: uid});
    };
    if (request.kind === "reconcile") return {reconcile: await reconcile()};
    if (request.kind !== "report") throw new Error("Unknown sheet request.");
    const orderitems = [];
    const deadline = Date.now() + 26000;
    const orders = async () => {
      for (let pagenumber = 1; pagenumber <= 20; pagenumber += 1) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error("Arcus AIR discharge order request timed out.");
        const response = await read("/ordermanagement/patientorder/getallorderitem", {
          pagesize: 200, pagenumber, patientuid, patientvisituid,
          ordertype: "DISCHARGEMEDICATION", ordertypeuid: "57ce9bc44ac9670b1c439ba9",
          filtersearch: true, isactive: true, sortorder: "-orderdate"
        }, Math.min(12000, remaining));
        if (!Array.isArray(response.orderitems)) throw new Error("Arcus AIR returned no discharge order list.");
        for (const item of response.orderitems) {
          const id = (value) => idOf(Array.isArray(value) ? value[0] : value);
          if ((id(item.patientuid) && id(item.patientuid) !== patientuid) ||
              (id(item.patientvisituid) && id(item.patientvisituid) !== patientvisituid)) {
            throw new Error("Arcus AIR returned an order for a different encounter.");
          }
          orderitems.push(item);
        }
        if (response.orderitems.length < 200 || orderitems.length >= Number(response.totalcount || Infinity)) return;
      }
      throw new Error("The discharge order list exceeded the page limit.");
    };
    const [, allergies] = await Promise.all([
      orders(),
      read("/emr/drugalergy/getallergies", {departmentuid, patientuid, patientvisituid, isdrugallergydoc: true}).catch(() => null)
    ]);
    return {orderitems, allergies};
  } catch (error) {
    if (error.xhrStatus === "timeout") return {error: "Arcus AIR request timed out. Please try again."};
    return {error: error.status > 0 ? "Arcus AIR returned HTTP " + error.status + "." :
      error.message || "Arcus AIR did not respond. Check the signed-in tab and try again."};
  }
}

async function launch(tab) {
  const {context} = await arcus(tab.id, {kind: "context"});
  const sheet = await chrome.tabs.create({url: "about:blank", active: false});
  try {
    await chrome.storage.session.set({[launchKey(sheet.id)]: {sourceTab: tab.id, context}});
    await chrome.tabs.update(sheet.id, {url: SHEET, active: true});
  } catch (error) {
    await chrome.tabs.remove(sheet.id);
    throw error;
  }
}

chrome.tabs.onRemoved.addListener((id) => { void chrome.storage.session.remove(launchKey(id)); });
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await launch(tab);
    await chrome.action.setBadgeText({tabId: tab.id, text: ""});
  } catch (error) {
    await chrome.action.setBadgeText({tabId: tab.id, text: "!"});
    await chrome.action.setTitle({tabId: tab.id, title: error.message});
  }
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.kind === "launch" && ARCUS_ORIGINS.includes(sender.origin) && sender.tab && sender.frameId === 0) {
    launch(sender.tab).then(() => respond({ok: true}), (error) => respond({error: error.message}));
    return true;
  }
  if (sender.url !== SHEET || !sender.tab || !["context", "report", "reconcile"].includes(message?.kind)) return;
  const key = launchKey(sender.tab.id);
  (async () => {
    const data = (await chrome.storage.session.get(key))[key];
    if (!data) throw new Error("Open the sheet from Arcus AIR.");
    if (message.kind === "context") return {context: data.context};
    return arcus(data.sourceTab, {kind: message.kind, context: data.context});
  })().then(respond, (error) => respond({error: error.message}));
  return true;
});

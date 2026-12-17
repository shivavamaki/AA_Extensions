(() => {
  if (window.__ARCUS_PANEL_LOADED__) return;
  window.__ARCUS_PANEL_LOADED__ = true;

  const {
    PANEL_STORAGE_KEY,
    ORDER_FILTERS,
    state,
    clamp,
    escapeHtml,
    setPanelDismissed,
    getSelectedRowFilters,
    getSelectedRowFilterLabel,
    detectPharmacyType,
    getEffectivePharmacyType,
  } = window.ArcusShared;

  const TURBO_LABELS = {
    on: "on",
    off: "off",
    connecting: "connecting...",
    unavailable: "unavailable",
    paused: "paused",
  };

  function setAutoOverrideState(mode, detail) {
    const el = document.querySelector("#arcus-auto-override-state");
    if (!el) return;
    el.textContent = TURBO_LABELS[mode] || mode;
    el.className = "arcus-turbo-state arcus-turbo-" + mode;
    el.title = detail || "";
  }

  function setTurboState(mode, detail) {
    const el = document.querySelector("#arcus-turbo-state");
    if (!el) return;
    el.textContent = TURBO_LABELS[mode] || mode;
    el.className = "arcus-turbo-state arcus-turbo-" + mode;
    el.title = detail || "";
  }

  // The driver announces its own downgrades (lost debugger session, refused
  // attach), so the panel stays truthful without polling.
  window.addEventListener("arcus-driver:mode", (event) => {
    const mode = event.detail?.mode === "turbo" ? "on" : "off";
    setTurboState(event.detail?.reason ? "unavailable" : mode, event.detail?.reason);
    const toggle = document.querySelector("#arcus-turbo");
    if (toggle) toggle.checked = event.detail?.mode === "turbo";
  });

  function setReasonValue(control, value) {
    if (!Array.from(control.options).some(option => option.value === value)) control.add(new Option(value, value));
    control.value = value;
  }
  function mountPanel(panel, running) {
    const menu = document.querySelector("tri-menu > md-content");
    const dock = menu && menu.getBoundingClientRect().width >= 180 ? menu : null;
    panel.classList.toggle("arcus-menu-panel", !!dock);
    const parent = dock || (running ? document.documentElement : document.body);
    if (parent && (panel.parentNode !== parent || (dock && parent.lastElementChild !== panel))) parent.appendChild(panel);
  }
  function syncOverrideControls() {
    const override = window.ArcusAutoOverride;
    const enabled = !!override?.isEnabled();
    const mode = document.querySelector("#arcus-override-mode");
    if (mode) {
      mode.value = enabled ? "auto" : state.settings.waitManualOverride ? "manual" : "off";
      mode.disabled = state.isRunning || !!override?.state.busy;
    }
    setAutoOverrideState(enabled ? (override.state.suspended ? "paused" : "on") : "off");
    const reason = document.querySelector("#arcus-override-reason");
    if (reason) {
      if (document.activeElement !== reason) setReasonValue(reason, override?.state.reason || "Medically needed");
      reason.disabled = !enabled || state.isRunning || !!override?.state.busy;
    }
    const row = document.querySelector("#arcus-override-reason-row");
    if (row) row.hidden = !enabled;
  }

  function syncManualState() {
    syncOverrideControls();
  }

  window.addEventListener("arcus-override:state", syncOverrideControls);

  function setStatus(message) {
    const el = document.querySelector("#arcus-auto-status");
    if (el) {
      el.textContent = message;
      el.hidden = !message || message === "Ready" || message === document.querySelector("#arcus-current-step")?.textContent;
    }
    console.log("[Arcus Panel]", message);
  }

  function setStep(stepName, detail = "") {
    const stepEl = document.querySelector("#arcus-current-step");
    const detailEl = document.querySelector("#arcus-current-detail");
    if (stepEl) stepEl.textContent = stepName || "Ready";
    if (detailEl) detailEl.textContent = detail || "";
    if (stepEl) stepEl.title = detail;
  }

  function renderStats() {
    const processed = document.querySelector("#arcus-stat-processed");
    const success = document.querySelector("#arcus-stat-success");
    const fail = document.querySelector("#arcus-stat-fail");
    if (processed) processed.textContent = String(state.stats.processed);
    if (success) success.textContent = String(state.stats.success);
    if (fail) fail.textContent = String(state.stats.fail);
  }

  function pushLog(type, message, meta = "") {
    const time = new Date().toLocaleTimeString();
    state.logItems.unshift({ type, message, meta, time });
    state.logItems = state.logItems.slice(0, 250);
    // Logs are intentionally kept in memory only. The UI is compact and does not show log list.
  }

  function renderLog() {
    // no visible log in compact v3.8.0 panel
  }

  function normalizeSelectedFilters(selected) {
    const arr = Array.isArray(selected) ? selected.filter(Boolean) : [selected || "all"];
    if (!arr.length || arr.includes("all")) return ["all"];
    return Array.from(new Set(arr.filter((v) => v !== "all")));
  }

  function readSelectedFilters(panel = document) {
    const boxes = Array.from(panel.querySelectorAll(".arcus-order-type-check"));
    const checked = boxes.filter((box) => box.checked).map((box) => box.value);
    return normalizeSelectedFilters(checked);
  }

  function applySelectedFilters(panel, selected) {
    const normalized = normalizeSelectedFilters(selected);
    panel.querySelectorAll(".arcus-order-type-check").forEach((box) => {
      box.checked = normalized.includes("all") ? box.value === "all" : normalized.includes(box.value);
    });
    state.settings.rowFilters = normalized;
    state.settings.rowFilter = normalized.includes("all") ? "all" : normalized[0] || "all";
  }

  function updateButtonState() {
    window.ArcusPanelHost.refresh();
    const running = state.isRunning;

    // Fade the panel only while idle. During a run it must stay fully legible,
    // since that is when its status actually matters.
    const panelEl = document.querySelector("#arcus-auto-panel");
    if (panelEl) panelEl.classList.toggle("is-idle", !running);

    const allocateBtn = document.querySelector("#arcus-btn-allocate");
    const dispenseBtn = document.querySelector("#arcus-btn-dispense");
    const stopBtn = document.querySelector("#arcus-btn-stop");
    const filterBoxes = document.querySelectorAll(".arcus-order-type-check");

    if (allocateBtn) allocateBtn.disabled = running;
    if (dispenseBtn) dispenseBtn.disabled = running;
    if (stopBtn) stopBtn.disabled = !running;
    const billingCondition = document.querySelector("#arcus-require-billing");
    if (billingCondition) billingCondition.disabled = running;
    syncOverrideControls();
    syncManualState();
    filterBoxes.forEach((box) => (box.disabled = running));
  }

  function savePanelState(panel) {
    const minimized = panel.classList.contains("is-minimized");
    const rowFilters = readSelectedFilters(panel);

    // Reloading the extension while this page stays open invalidates the
    // context: chrome.storage still exists, but calling it throws. The optional
    // chaining above only guards absence, not a dead connection.
    try {
      window.ArcusTabSettings?.set({
      [PANEL_STORAGE_KEY]: {
        top: panel.style.top || "",
        left: panel.style.left || "",
        right: panel.style.right || "",
        bottom: panel.style.bottom || "",
        minimized,
        width: panel.style.width || "",
        rowFilter: rowFilters.includes("all") ? "all" : rowFilters[0] || "all",
        rowFilters,
        waitManualOverride: state.settings.waitManualOverride,
        requireBillingCompleted: state.settings.requireBillingCompleted,
        automationMode: "auto",
        pharmacyType: "auto",
      },
      });
    } catch (_) {
      // Panel position is a convenience; losing it is not worth an exception.
    }
  }

  function updateLocationLabel(panel) {
    const detected = detectPharmacyType();
    const label = panel.querySelector("#arcus-location-detected");
    const text = window.ArcusShared.getSelectedStoreLabel() || (detected === "outpatient" ? "Outpatient" : detected === "inpatient" ? "Inpatient" : "Not detected");
    if (label && label.textContent !== text) label.textContent = text;
    const conditions = panel.querySelector("#arcus-row-conditions");
    if (conditions) conditions.hidden = detected !== "outpatient";
    const type = getEffectivePharmacyType();
    if (panel.dataset.pharmacyType !== type && !state.isRunning) {
      panel.dataset.pharmacyType = type;
      renderOrderTypeSection(panel, state.settings.rowFilters);
    }
  }

  // Headings can appear after the workbench or change without recreating it.
  let locationUpdatePending = false;
  new MutationObserver(() => {
    if (locationUpdatePending) return;
    locationUpdatePending = true;
    setTimeout(() => {
      locationUpdatePending = false;
      const panel = document.querySelector("#arcus-auto-panel");
      if (panel) updateLocationLabel(panel);
    }, 100);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-label"] });

  function restorePanelState(panel) {
    try {
      window.ArcusTabSettings?.get(PANEL_STORAGE_KEY, (data) => {
      const saved = data?.[PANEL_STORAGE_KEY];
      state.settings.automationMode = "auto";
      state.settings.requireBillingCompleted = saved?.requireBillingCompleted !== false;
      const billing = panel.querySelector("#arcus-require-billing");
      if (billing) billing.checked = state.settings.requireBillingCompleted;

      updateLocationLabel(panel);

      if (!saved) {
        renderOrderTypeSection(panel, state.settings.rowFilters || [state.settings.rowFilter || "all"]);
        state.settings.waitManualOverride = true;
        syncManualState();
        return;
      }

      if (saved.top) panel.style.top = saved.top;
      if (saved.left) panel.style.left = saved.left;
      if (saved.right) panel.style.right = saved.right;
      if (saved.bottom) panel.style.bottom = saved.bottom;
      // Use the current compact width instead of stale saved widths.

      state.settings.waitManualOverride = saved.waitManualOverride !== false;
      state.settings.automationMode = "auto";
      state.settings.pharmacyType = "auto";
      syncManualState();

      renderOrderTypeSection(panel, normalizeSelectedFilters(saved.rowFilters || saved.rowFilter || "all"));

      if (saved.minimized) {
        panel.classList.add("is-minimized");
        const btn = panel.querySelector("#arcus-btn-minimize");
        if (btn) btn.textContent = "+";
      }
      });
    } catch (_) {
      // Dead extension context; the panel just opens with its defaults.
      updateLocationLabel(panel);
    }
  }

  function removePanel() {
    if (state.isRunning) { window.ArcusPanelHost.restore("arcus-auto-panel"); return; }
    const panel = document.querySelector("#arcus-auto-panel");
    if (panel) panel.remove();
  }

  function attachOrderTypeListeners(panel) {
    panel.querySelectorAll(".arcus-order-type-check").forEach((box) => {
      box.addEventListener("change", () => {
        const boxes = Array.from(panel.querySelectorAll(".arcus-order-type-check"));
        let selected;
        if (box.value === "all" && box.checked) {
          selected = ["all"];
        } else {
          selected = boxes
            .filter((item) => item.value !== "all" && item.checked)
            .map((item) => item.value);
        }
        if (!selected.length) selected = ["all"];
        applySelectedFilters(panel, selected);
        pushLog("info", `Order type changed to ${getSelectedRowFilterLabel()}`, "Settings");
        setStep("Ready", `Order type: ${getSelectedRowFilterLabel()}`);
        savePanelState(panel);
      });
    });
  }

  function renderOrderTypeSection(panel, filtersToRestore) {
    const container = panel.querySelector("#arcus-order-type-container");
    if (!container) return;

    const isOpd = getEffectivePharmacyType() === "outpatient";

    if (isOpd) {
      container.innerHTML = `
        <label><input class="arcus-order-type-check" type="checkbox" value="all" /> ALL</label>
        <label><input class="arcus-order-type-check" type="checkbox" value="stat" /> STAT</label>
        <label><input class="arcus-order-type-check" type="checkbox" value="routine" /> ROUTINE</label>
      `;
    } else {
      container.innerHTML = `
        <label><input class="arcus-order-type-check" type="checkbox" value="all" /> ALL</label>
        <label><input class="arcus-order-type-check" type="checkbox" value="daily" /> DAILY</label>
        <label><input class="arcus-order-type-check" type="checkbox" value="continuous" /> CONT.</label>
        <label><input class="arcus-order-type-check" type="checkbox" value="discharge" /> D/C</label>
      `;
    }

    const boxes = Array.from(container.querySelectorAll(".arcus-order-type-check"));
    const validValues = new Set(boxes.map((b) => b.value));

    let effective = ["all"];
    if (filtersToRestore && filtersToRestore.length) {
      const compatible = filtersToRestore.filter((f) => validValues.has(f));
      if (compatible.length && !compatible.includes("all")) {
        effective = compatible;
      }
    }
    applySelectedFilters(panel, effective);
    boxes.forEach((box) => { box.disabled = state.isRunning; });
    setStep("Ready", `Order type: ${getSelectedRowFilterLabel()}`);
    attachOrderTypeListeners(panel);
  }

  function attachPanelInteractions(panel) {
    restorePanelState(panel);

    const header = panel.querySelector("#arcus-auto-header");
    const recordBtn = panel.querySelector("#arcus-btn-record");
    let recording = false;

    // Recording captures real selectors, disabled states and timings, so
    // automation steps can be built from what the app actually does instead of
    // from guesses at its markup.
    recordBtn?.addEventListener("click", () => {
      recording = !recording;
      recordBtn.textContent = recording ? "Stop rec" : "Record";
      recordBtn.style.background = recording ? "#c62828" : "";
      try {
        window.postMessage(
          { source: "arcus-content", type: recording ? "recStart" : "recStop", redact: true },
          location.origin
        );
      } catch (_) {}
      setStatus(recording
        ? "Recording. Do the steps by hand, then press Stop rec and Export."
        : "Recording stopped. Press Export to copy it.");
    });

    panel.querySelector("#arcus-btn-export-rec")?.addEventListener("click", () => {
      const onMessage = (event) => {
        if (event.origin && event.origin !== location.origin) return;
        const data = event.data;
        if (!data || data.source !== "arcus-page-hook" || data.type !== "recording") return;
        window.removeEventListener("message", onMessage);

        const payload = JSON.stringify({
          capturedAt: new Date().toISOString(),
          redacted: data.redacted,
          events: data.events,
        }, null, 2);

        navigator.clipboard?.writeText(payload)
          .then(() => setStatus("Copied " + data.events.length + " events to the clipboard."))
          .catch(() => {
            console.log("[Arcus recording]", payload);
            setStatus("Clipboard blocked. The recording is in the console instead.");
          });
      };
      window.addEventListener("message", onMessage);
      try {
        window.postMessage({ source: "arcus-content", type: "recDump" }, location.origin);
      } catch (_) {}
    });

    const minimizeBtn = panel.querySelector("#arcus-btn-minimize");
    const closeBtn = panel.querySelector("#arcus-btn-close");
    const turboToggle = panel.querySelector("#arcus-turbo");
    const overrideMode = panel.querySelector("#arcus-override-mode");

    if (overrideMode) {
      const AutoOverride = window.ArcusAutoOverride;
      const live = AutoOverride?.isEnabled?.() || false;
      syncOverrideControls();
      const reasonInput = panel.querySelector("#arcus-override-reason");
      if (reasonInput) {
        setReasonValue(reasonInput, AutoOverride?.state.reason || "Medically needed");
        reasonInput.addEventListener("change", () => {
          if (!AutoOverride || state.isRunning || AutoOverride.state.busy) {
            setReasonValue(reasonInput, AutoOverride?.state.reason || "Medically needed");
            return;
          }
          const reason = reasonInput.value.trim() || AutoOverride.DEFAULT_REASON;
          AutoOverride.setEnabled(AutoOverride.isEnabled(), reason);
          reasonInput.value = reason;
        });
      }
      setAutoOverrideState(live ? "on" : "off");

      overrideMode.addEventListener("change", () => {
        if (!AutoOverride || state.isRunning || AutoOverride.state.busy) {
          syncOverrideControls();
          return;
        }
        const requested = overrideMode.value;
        if (requested === "auto" && !AutoOverride.isEnabled()) {
          const accepted = window.confirm(
            "Use \"" + AutoOverride.state.reason + "\" and save override dialogs automatically?\nAllergy alerts still require manual review."
          );
          if (!accepted) { syncOverrideControls(); return; }
        }
        if (requested !== "auto") state.settings.waitManualOverride = requested === "manual";
        AutoOverride.setEnabled(requested === "auto");
        savePanelState(panel);
        syncOverrideControls();
      });
    }

    if (turboToggle) {
      // The driver attaches before the panel is built, so its mode event has
      // already fired by now. Read the live state instead of trusting the
      // markup default, which otherwise leaves the badge reading "off" while
      // turbo is actually running.
      const turboLive = window.ArcusDriver?.isTurbo() || false;
      turboToggle.checked = turboLive;
      setTurboState(turboLive ? "on" : "off");

      turboToggle.addEventListener("change", async () => {
        // Turbo attaches chrome.debugger, which makes Chrome display a banner
        // across the tab for as long as it is on. Confirm before doing that, so
        // the banner is never a surprise.
        if (turboToggle.checked) {
          const accepted = window.confirm(
            "Enable Turbo for this tab? Chrome will show its debugging banner."
          );
          if (!accepted) {
            turboToggle.checked = false;
            setTurboState("off");
            return;
          }
        }

        const requested = turboToggle.checked;
        turboToggle.disabled = true;
        setTurboState(requested ? "connecting" : "off");
        try {
          const result = await window.ArcusDriver?.setTurboPreference(requested);
          turboToggle.checked = !!window.ArcusDriver?.isTurbo();
          if (!result?.ok) setTurboState("unavailable", result?.error || "Turbo unavailable");
          else setTurboState(turboToggle.checked ? "on" : "off");
        } catch (error) {
          turboToggle.checked = !!window.ArcusDriver?.isTurbo();
          setTurboState("unavailable", error.message);
        } finally {
          turboToggle.disabled = false;
        }
      });
    }

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;

    // A dragged position is persisted, so a panel parked over the search fields
    // stays there across sessions. Double-clicking the header snaps it back to
    // the default bottom-right corner.
    header?.addEventListener("dblclick", (event) => {
      if (event.target.closest("button")) return;
      panel.style.left = "auto";
      panel.style.top = "auto";
      panel.style.right = "24px";
      panel.style.bottom = "24px";
      savePanelState(panel);
    });

    header?.addEventListener("mousedown", (event) => {
      if (panel.classList.contains("arcus-menu-panel")) return;
      if (event.target.closest("button")) return;
      const rect = panel.getBoundingClientRect();
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      panel.classList.add("is-dragging");
      panel.style.left = `${rect.left}px`;
      panel.style.top = `${rect.top}px`;
      panel.style.right = "auto";
      panel.style.bottom = "auto";
      event.preventDefault();
    });

    window.addEventListener("mousemove", (event) => {
      if (!dragging) return;
      const nextLeft = clamp(startLeft + (event.clientX - startX), 8, window.innerWidth - panel.offsetWidth - 8);
      const nextTop = clamp(startTop + (event.clientY - startY), 8, window.innerHeight - panel.offsetHeight - 8);
      panel.style.left = `${nextLeft}px`;
      panel.style.top = `${nextTop}px`;
    });

    window.addEventListener("mouseup", () => {
      if (!dragging) return;
      dragging = false;
      panel.classList.remove("is-dragging");
      savePanelState(panel);
    });

    minimizeBtn?.addEventListener("click", () => {
      const minimized = panel.classList.toggle("is-minimized");
      minimizeBtn.textContent = minimized ? "+" : "—";
      savePanelState(panel);
    });

    closeBtn?.addEventListener("click", () => {
      setPanelDismissed(true);
      removePanel();
    });

    attachOrderTypeListeners(panel);

    panel.querySelector("#arcus-require-billing")?.addEventListener("change", event => {
      if (state.isRunning) return;
      state.settings.requireBillingCompleted = event.target.checked;
      savePanelState(panel);
    });

    window.addEventListener("resize", () => {
      if (panel.classList.contains("arcus-menu-panel")) return;
      const rect = panel.getBoundingClientRect();
      const nextLeft = clamp(rect.left, 8, Math.max(8, window.innerWidth - panel.offsetWidth - 8));
      const nextTop = clamp(rect.top, 8, Math.max(8, window.innerHeight - panel.offsetHeight - 8));
      panel.style.left = `${nextLeft}px`;
      panel.style.top = `${nextTop}px`;
      panel.style.right = "auto";
      panel.style.bottom = "auto";
      savePanelState(panel);
    });
  }

  function createPanel() {
    if (window.ArcusPanelHost.restore("arcus-auto-panel")) return;
    if (document.querySelector("#arcus-auto-panel")) return;

    const panel = document.createElement("div");
    panel.id = "arcus-auto-panel";
    panel.className = "arcus-compact-panel";
    panel.innerHTML = `
      <div id="arcus-auto-header" class="arcus-panel-header compact">
        <div class="arcus-panel-title-wrap">
          <div class="title">Arcus Auto</div>
        </div>
        <div class="arcus-panel-actions">
          <button id="arcus-btn-minimize" class="icon-btn" title="Minimize / Restore">—</button>
          <button id="arcus-btn-close" class="icon-btn" title="Close">✕</button>
        </div>
      </div>

      <div id="arcus-auto-body" class="arcus-panel-body compact-body">
        <div class="arcus-settings-grid">
        <div class="field-group compact-field arcus-location-field">
          <div class="section-title">Location</div>
          <div id="arcus-location-detected" class="compact-select" role="status">Not detected</div>
        </div>

        </div>
        <div class="field-group compact-field">
          <div class="section-title">Orders</div>
          <div id="arcus-order-type-container" class="arcus-check-grid">
            <label><input class="arcus-order-type-check" type="checkbox" value="all" checked /> ALL</label>
            <label><input class="arcus-order-type-check" type="checkbox" value="daily" /> DAILY</label>
            <label><input class="arcus-order-type-check" type="checkbox" value="continuous" /> CONT.</label>
            <label><input class="arcus-order-type-check" type="checkbox" value="discharge" /> D/C</label>
          </div>
        </div>

        <div id="arcus-row-conditions" hidden>
        <div class="section-title">Conditions</div>
        <label class="checkbox-line compact-check" title="Skip rows without the Billing Completed icon before Allocate or Dispense.">
          <input id="arcus-require-billing" type="checkbox" checked />
          <span>Billing completed</span>
        </label>
        </div>

        <div class="field-group compact-field">
          <label class="section-title" for="arcus-override-mode">Override <span id="arcus-auto-override-state" class="arcus-turbo-state">off</span></label>
          <select id="arcus-override-mode" class="select compact-select" title="Manual waits for review; Automatic saves the selected reason. Allergy alerts require manual review. No wait leaves overrides for review without waiting.">
            <option value="manual">Manual</option>
            <option value="auto">Automatic</option>
            <option value="off">No wait</option>
          </select>
        </div>

        <div id="arcus-override-reason-row" class="arcus-reason-row">
        <label class="field-label" for="arcus-override-reason">Reason</label>
        <select id="arcus-override-reason"><option>Doctor is Aware</option><option>For extra stock</option><option selected>Medically needed</option></select>
        </div>


        <div class="btn-row compact-buttons">
          <button id="arcus-btn-allocate" class="btn">Allocate</button>
          <button id="arcus-btn-dispense" class="btn">Dispense</button>
          <button id="arcus-btn-stop" class="btn" disabled>Stop</button>
        </div>
        <button id="arcus-queue-link" type="button" class="btn" aria-pressed="false" aria-controls="bkn-dispensing-mode" hidden>Dispensing mode</button>

        <div class="arcus-step-card">
          <div id="arcus-current-step" class="arcus-step-name">Ready</div>
          <div id="arcus-current-detail" class="arcus-step-detail" hidden>Order type: ALL ROW</div>
        </div>

        <div id="arcus-auto-status" class="status compact-status" role="status" hidden>Ready</div>

        <div class="summary compact-summary">
          <div class="metric"><div class="label">Done</div><div id="arcus-stat-processed" class="value">0</div></div>
          <div class="metric"><div class="label">OK</div><div id="arcus-stat-success" class="value">0</div></div>
          <div class="metric"><div class="label">Fail</div><div id="arcus-stat-fail" class="value">0</div></div>
        </div>

        <details class="arcus-tools"><summary>Tools</summary>
        <label class="checkbox-line compact-check" title="Uses Chrome DevTools Protocol for trusted clicks and network-idle waits. Chrome shows a debugging banner while active.">
          <input id="arcus-turbo" type="checkbox" />
          <span>Turbo mode <span id="arcus-turbo-state" class="arcus-turbo-state">off</span></span>
        </label>
        <div class="btn-row compact-buttons">
          <button id="arcus-btn-record" class="btn" title="Record what you click, so automation steps can be built from real selectors and timings instead of guesses. Patient identifiers are redacted.">Record</button>
          <button id="arcus-btn-export-rec" class="btn" title="Copy the recording to the clipboard as JSON">Export</button>
        </div>

        </details>
      </div>
    `;

    mountPanel(panel, state.isRunning);
    window.ArcusPanelHost.register(panel, () => state.isRunning, {
      mount: mountPanel,
      shouldRestore: () => !window.ArcusShared.getPanelDismissed() && window.ArcusShared.isWorkbenchPage() && !window.ArcusPaperless?.active,
    });
    attachPanelInteractions(panel);
    renderStats();
    updateButtonState();
    setStep("Ready", `Order type: ${getSelectedRowFilterLabel()}`);


  }

  window.ArcusPanel = {
    setStatus,
    setStep,
    renderStats,
    pushLog,
    renderLog,
    updateButtonState,
    savePanelState,
    restorePanelState,
    removePanel,
    createPanel,
  };
})();

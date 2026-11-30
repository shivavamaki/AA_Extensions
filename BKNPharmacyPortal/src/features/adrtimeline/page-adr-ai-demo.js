"use strict";

(() => {
  const get = id => document.getElementById(`adr-demo-${id}`);
  const run = get("run");
  const status = get("status");
  const review = get("review");
  const form = get("form");
  const draft = get("draft");
  const note = get("note");
  let extraction;
  let choices = [];

  function clearDraft() {
    draft.hidden = true;
    note.value = "";
  }

  function render(result) {
    const sources = get("sources");
    const findings = get("findings");
    sources.replaceChildren();
    findings.replaceChildren();
    for (const source of result.case.sources) {
      const row = document.createElement("li");
      row.textContent = source.state === "loaded"
        ? `[${source.id}] ${source.kind} · ${source.at}${source.modifiedAt ? ` (edited ${source.modifiedAt})` : ""} · ${source.text}`
        : `${source.kind} · ${source.state}`;
      sources.append(row);
    }
    choices = result.findings.map(finding => {
      const row = document.createElement("div");
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      const onset = finding.onsetText ? ` · reported timing: ${finding.onsetText}` : "";
      label.append(input, document.createTextNode(
        ` Confirm ${finding.symptom}${onset} · “${finding.quote}” [${finding.sourceId}]`
      ));
      const classification = document.createElement("select");
      for (const [value, text] of [["reported", "Reported"], ["negated", "Negated"],
        ["uncertain", "Uncertain"], ["omit", "Omitted"]]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        classification.append(option);
      }
      classification.value = finding.certainty;
      const classificationLabel = document.createElement("label");
      classificationLabel.append(`Classification for ${finding.symptom} (AI: ${finding.certainty}) `, classification);
      row.append(label, classificationLabel);
      findings.append(row);
      return { input, classification, finding };
    });
    if (!choices.length) findings.textContent = "No findings were extracted. Review the note before confirming.";
    review.hidden = false;
  }

  run.addEventListener("click", async () => {
    run.disabled = true;
    clearDraft();
    form.reset();
    review.hidden = true;
    extraction = null;
    status.textContent = "Extracting evidence with the local model…";
    try {
      const base = await window.BKNData.getServerUrl();
      const response = await fetch(new URL("/api/adr-ai/demo/extract", base), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(135000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || `Extraction unavailable (HTTP ${response.status}).`);
      render(result);
      extraction = result;
      status.textContent = "Review each finding against the quoted source before confirming.";
    } catch (error) {
      status.textContent = error instanceof TypeError ? "Could not reach the pharmacy server. Try again." : error.message;
    } finally {
      run.disabled = false;
    }
  });

  form.addEventListener("input", () => {
    if (draft.hidden) return;
    clearDraft();
    status.textContent = "Review changed. Confirm the updated assessment to draft SOAP again.";
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!extraction) return;
    const assessment = form.elements.assessment.value.trim();
    if (!assessment) {
      status.textContent = "Enter the pharmacist assessment before confirming.";
      form.elements.assessment.focus();
      return;
    }
    const selected = choices.filter(({ input }) => input.checked);
    const omitted = selected.find(({ classification }) => classification.value === "omit");
    if (omitted) {
      status.textContent = "Choose a classification before confirming an omitted finding.";
      omitted.classification.focus();
      return;
    }
    const confirmed = selected.map(({ finding, classification }) => ({ ...finding, certainty: classification.value }));
    const describe = finding => `${finding.quote} (${finding.certainty}) [${finding.sourceId}]`;
    const correction = form.elements.correction.value.trim();
    const { sources, id, revision } = extraction.case;
    const timeline = sources.filter(source => source.state === "loaded").sort((a, b) => a.at.localeCompare(b.at));
    const objective = timeline.filter(source => source.kind === "eMAR").map(source => `${source.text} [${source.id}]`);
    note.value = [
      `Synthetic ADR SOAP draft | Case ${id} | Revision ${revision}`,
      `Extraction: ${extraction.model} / v${extraction.extractionVersion}`,
      "",
      "S — Subjective",
      ...(confirmed.length ? confirmed.map(describe) : ["No model findings confirmed."]),
      ...(correction ? [`Pharmacist verification: ${correction}`] : []),
      "",
      "O — Objective",
      ...objective,
      "",
      "A — Pharmacist assessment",
      assessment,
      "",
      "P — Confirmed plan",
      form.elements.plan.value.trim() || "Pending pharmacist review.",
      "",
      "ADR evidence timeline (Bangkok time)",
      ...timeline.map(source => `${source.at} · ${source.kind} · ${source.text} [${source.id}]`),
      ...confirmed.map(finding =>
        `Reviewed symptom evidence · ${describe(finding)} · reported onset: ${finding.onsetText || "unspecified"}`),
      ...(correction ? [`Pharmacist onset or finding clarification: ${correction}`] : []),
      "Doctor note timestamps indicate when the note was recorded.",
      `Unavailable sources: ${sources.filter(source => source.state !== "loaded").map(source => source.kind).join(", ")}.`,
    ].join("\n");
    draft.hidden = false;
    status.textContent = "Review the editable SOAP draft before downloading.";
    note.focus();
  });

  get("export").addEventListener("click", () => {
    if (draft.hidden || !note.value.trim()) return;
    const url = URL.createObjectURL(new Blob([note.value], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "synthetic-adr-soap-and-timeline.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();

# ADR Local AI — VS Code Codex handoff

Date: 2026-11-30 (Asia/Bangkok)
Repository: shivavamaki/AA_Extensions
Code inspected during this conversation: main, tree/commit 98dc6701657016ac1fe8fb575987a4f0132fa110.
Status: design and source inspection only. No AI implementation, hospital deployment, live HIS validation, or clinical model validation has been performed by this handoff.

This is a development handoff distilled from the conversation, including the user's key instructions below. It is not a verbatim export of the entire chat. Re-read current source before implementing; identifiers and paths below are inspection findings, not guarantees about live HIS availability.

## 1. User's agreed scope

Build on the existing **ADR Drug Timeline** feature, with two stages:

1. Automatically collect relevant HIS data and prepare an evidence-linked drug/symptom timeline and ADR evaluation workspace for the pharmacist.
2. After pharmacist review, create a physician-facing **SOAP note plus ADR timeline** based on the confirmed evaluation.

The pharmacist identifies/confirms the suspected ADR and makes the professional assessment. AI extracts and organizes potential symptoms/onset from the available notes, retrieves relevant ADR knowledge, and drafts summaries. Do not require duplicate manual entry of information already available in HIS. Pharmacist correction and confirmation remain available.

**Exclude nurse notes for the first implementation.** Doctor notes, MAR/eMAR, medication orders, relevant labs, vitals and allergy history are the initial sources, subject to verified availability.

**Deployment:** AI runs on the hospital PC that already runs pharmacy_server. It does NOT run on the user's personal PC. Hospital CPU, RAM, OS, GPU/VRAM and spare capacity are unknown. Do not reuse previously mentioned personal-PC specifications.

**Privacy requirement:** local AI only. Local inference, local embeddings, local retrieval and local databases; no external inference, embedding, cloud fallback or web search with patient content. Local execution supports the user's privacy goal but does not itself establish legal compliance.

### Key user messages, preserved for intent

> Basically, using ai create adr time line, analysis with onset of adr (adr identify by pharmacist) and do summarize report + adr timeline for contribute physicians decisions

> About input, not need manually input, get data from HIS , ex nurse note, doctor note. Medicine administration data.
> Separate in to two step, get data for pharmacist for adr evaluation, including drugs timeline and symptoms of each adr data( from ai database I already setup)
> Two step is do summarize report for physicians (SOAP note)

> Except for nurses for now. Let work on ai model,
> Need to local ai only, pdpa reason. Ultra lightweight, focus on Thai language proficiency. And support vector database.or local database for ai.

> This case not run in my PC, it will run on hospital PC. Same PC running pharmacy server.

Latest instruction for this turn: save this conversation context to the repo so the user can continue in VS Code Codex. This document fulfills that request; it does not authorize deploying an unvalidated model into live care.

## 2. Existing source and reusable data access

### ADR Timeline

Directory: BKNPharmacyPortal/src/features/adrtimeline/

- content-adrtimeline.js: reads patient context, loads medication-review Jasper XLS, falls back to the visible HTML order table, constructs journey data, and loads eMAR crosstab into journey.adminTimes.
- adrtimeline-core.js: builds Jasper report URLs and normalizes timeline data.
  - Medication review report unit: /BDMS/Pharmacy/medicationreview.
  - buildEmarCrosstabUrl(): /BDMS/Pharmacy/emarprint_crosstab.
  - eMAR range uses admission date when available, otherwise a recent default range.
- adrtimeline-jasper.js:
  - parseBiff8ToSheets().
  - parseEmarCrosstabAdminTimes(): crosstab and flat-table strategies; currently returns drugName and adminDatetimes.
- page-adrtimeline.js: editable timeline rendering, ADR events, multiple medication segments, persistence, and administration-time matching.
- Existing saved ADR state includes customEvents, customMedications and adrEvents.
- Existing persistence uses BKNData.saveAdrTimeline and PUT /api/patients/{puid}/adr-timeline.

**Keep the existing internal MedicationJourney / MJ_* contracts:** this feature uses historical identifiers shared with other scripts. It is distinct from the separate med-journey feature. Follow its README before changing names.

### HIS access on pharmacy_server/bkn_ks_server.py

Found actual request-building code for:

| Data | Existing function / endpoint | Scope limitation to address |
| --- | --- | --- |
| Medication orders | fetch_arcus_all_orders(); POST /ordermanagement/patientorder/getallorderitem | Current helper requests page 1, pagesize 500, isactive true. Verify pagination and stopped/historical order semantics. |
| Doctor notes | fetch_arcus_doctor_notes(); POST /emr/doctornote/search | Current usage is visit/department scoped in an OPD workflow; complete IPD/multiple-department coverage is unverified. |
| CC/HPI | fetch_today_cc_hpi(); POST /emr/cchpi/getlist | Current helper filters to today's entries. |
| Vitals | fetch_arcus_vitals(); POST /emr/observation/getlatestemrbannervitalsigns | Latest banner values, not a full longitudinal series. |
| Visit summary | fetch_arcus_visit_summary(); POST /emr/summary/getemrsummaryvisit | Current wrapper includes isnotipd true and page 1; cannot assume complete IPD history. |
| Allergy history | fetch_arcus_allergies(); POST /emr/drugalergy/getallergies | Reuse as historical context, not automatic proof of current ADR. |
| Medication reconciliation | /ordermanagement/medreconcile/getdetail and captured emr/medicationhistory/getdetails response | Examine actual schemas; existing fallback documentation notes uncertainty about snapshot shape. |

Reusable transport: _arcus_post_json(), _arcus_headers(), existing extension/server request flow.
Do not send Arcus session tokens to a model or store them in AI reports/logs.

Doctor-note normalization currently uses build_doctor_notes() to return provider, at and sanitized HTML. The at field prefers modifiedat over createdat. For ADR, retain original source ID, created time, modified time and separately extracted clinical event time. A note edit timestamp is NOT symptom onset.

### Laboratory results

BKNPharmacyPortal/src/features/home-med/opd-labs.js:

- Discovers order-item IDs through /ordermanagement/patientorder/getallorderitem.
- Calls /lab/labresult/getresultitem with visit and order-item IDs.
- Uses BKN_SERVER_PROXY and an allowlist of current Arcus headers.
- Normalizer checks patient/visit identity, excludes deleted reports and filters to today's Bangkok date.
- Adapt the date range for ADR and retain original report/item IDs and result timestamps.

### Existing IV queue/eMAR-related code

pharmacy_server/iv_atb_scan.py and iv-worklist features also handle scheduled administration timings. **Do not treat scheduled times, prepared bags, queue completion or pharmacy dispatch as evidence of actual drug administration.**

### Existing ADR AI knowledge database

The user reports an ADR AI knowledge database already exists. Its exact files, location, format, retrieval service, model and embedding configuration have NOT been confirmed in this repository inspection.

Find and reuse the actual source when available. Do not claim the existing knowledge hub or medication instruction database is the same ADR database. If old vectors were made with another embedding model, re-embed the original documents locally before switching models; vectors are not interchangeable.

## 3. Source issues to fix before clinical AI use

1. **eMAR status parsing:** crosstab parser currently interprets many non-empty cells as administered by excluding a few negative strings. Flat-table parsing also excludes only selected states. Replace this with a verified, explicit status mapping; unknown/held/refused/missed/cancelled states must not silently become administered.
2. **Medication matching:** findAdminTimes() falls back to the first meaningful word in a drug name. For ADR, use stable order-item/administration identities plus drug code, formulation, dose and route where available. Flag ambiguity instead of attaching another medicine's administrations.
3. **Report filtering:** eMAR request includes searchstring "Active,". Verify coverage of stopped drugs, since stopping a suspected drug is important evidence.
4. **Time and precision:** preserve timezone, exact versus date-only precision, recorded versus event time, and uncertain onset intervals.
5. **Partial fetches:** current eMAR loading catches failure silently. Show explicit source states: loaded, empty, partial, unavailable, stale. No data is not evidence that no administration or symptom occurred.
6. **Pagination/history:** avoid silently truncated notes, orders and labs; verify the full selected visit/date range.
7. **Evidence preservation:** retain source IDs, type, timestamp, text span and extraction/model version. Sanitization alone is not de-identification or protection against instructions embedded in source text.
8. **Case isolation:** bind requests/results to patient + visit + immutable input revision. Reject stale model results after switching cases or editing the timeline.

## 4. Proposed local stack — candidates, not final selection

The lightweight candidates discussed:

| Component | Proposed baseline | Notes |
| --- | --- | --- |
| Thai/English LLM | Typhoon2.5-Qwen3-4B Q4_K_M | Publisher Ollama distribution approximately 2.5 GB of model files; NOT total runtime RAM. |
| Smaller comparison | Llama3.2-Typhoon2-3B-Instruct Q4_K_M | Approximately 2.0 GB model files; consider first on constrained shared hardware. |
| Runtime | Ollama local-only | Model/embedding assets provisioned locally before patient-data processing. |
| Lightweight embeddings | intfloat/multilingual-e5-small | 384 dimensions; 512-token input limit; query:/passage: prefixes. Validate Thai medical retrieval. |
| Storage | SQLite plus sqlite-vec | Local structured tables and knowledge vector search; pin versions because sqlite-vec is pre-v1. |

No clinical Thai benchmark has been run for these candidates. Do not promise 3B/4B accuracy, RAM usage or response speed from download size.

Start with one loaded generation model, one inference job at a time, roughly 4K context initially (increase to 8K only after measuring), bounded output, chunked notes, and cached local knowledge embeddings. No fine-tuning initially; use retrieval from the curated ADR knowledge.

Use a separate AI worker/service process so CPU-heavy generation cannot block pharmacy_server. Bound queue size, support timeout/cancellation, keep existing non-AI workflows usable when the AI service is unavailable, and measure actual hospital-PC load.

Local-only runtime settings discussed:
- Bind inference to localhost; clients call the pharmacy server rather than exposing Ollama to workstations.
- OLLAMA_NO_CLOUD=1, no cloud models or web-search fallback.
- Provision dependencies/models separately, then restrict inference-service outbound network access.
- Load embedding assets from local paths in offline mode.
- Do not record patient note content in ordinary debugging logs.
- Specify access controls, retention and backups for case data; keep knowledge files separate from patient data.

Model/runtime references checked during discussion:
- https://ollama.com/scb10x/typhoon2.5-qwen3-4b
- https://huggingface.co/typhoon-ai/typhoon2.5-qwen3-4b
- https://ollama.com/scb10x/llama3.2-typhoon2-3b-instruct
- https://huggingface.co/intfloat/multilingual-e5-small
- https://github.com/asg017/sqlite-vec
- https://docs.ollama.com/faq

## 5. Data flow and responsibilities

### Stage 1 — pharmacist evaluation workspace

HIS sources → validated case bundle → local extraction into a strict schema → deterministic chronology → local ADR knowledge retrieval → pharmacist review.

Suggested extracted event fields:
- event_id, case_id, visit_id, source_id, source_type.
- recorded_at, modified_at, event_at or onset interval, time_precision.
- symptom/clinical finding, negation, uncertainty, experiencer (patient versus someone else), evidence text span.
- drug/order/administration identities and given/not-given/unknown status.
- separate source observations, model inferences and pharmacist-confirmed fields.

Treat identifiers as internal app metadata, not prompt content unless necessary. Do not send the entire patient record to the LLM at once. Process notes by source and merge/deduplicate with provenance.

Retrieve ADR information by normalized drug identity and relevant symptoms, with source/document/version/page or chunk IDs. Distinguish:
- observed patient symptoms;
- literature-described possible symptoms/onset;
- AI interpretation;
- pharmacist's confirmed assessment.

Use deterministic code for date arithmetic, exposure intervals, medication identity and graph rendering. The LLM does language extraction and contextual synthesis. It must not invent missing dose, administration time, onset, laboratory value or reference.

### Pharmacist review gate

The pharmacist verifies/corrects extracted symptoms and onset, considers implicated medicines and alternative explanations, and records the final ADR assessment. Do not automatically write drug-allergy status or alter orders.

WHO-UMC can structure the evidence, but do not generate a calibrated probability percentage from timeline proximity. Preserve unknowns and conflicting information.
Reference: https://www.who.int/docs/default-source/medicines/pharmacovigilance/whocausality-assessment.pdf

### Stage 2 — physician SOAP and timeline

Generate only from the confirmed case revision plus supporting source evidence:
- S: patient/family-reported symptoms documented in HIS, with provenance.
- O: observed findings, labs, vitals, actual administrations and timeline.
- A: pharmacist-confirmed assessment, supporting/opposing evidence and alternative causes.
- P: pharmacist-confirmed recommendations for physician consideration and monitoring. If no plan is confirmed, state pending review; keep model suggestions separate.

Draft → pharmacist edits/approval → export or explicit clinical handoff. Do not implement automatic HIS note publishing as part of this initial scope.
Invalidate/mark SOAP stale when its underlying evidence or pharmacist evaluation changes.

## 6. Suggested implementation sequence for VS Code Codex

1. Read repository instructions and current ADR/server source; work on a feature branch, for example feature/adr-local-ai.
2. Confirm hospital hardware (CPU/RAM/OS/GPU/VRAM) before choosing model and concurrency. This does not block schema, fixture, UI or adapter work.
3. Locate the user's existing ADR knowledge documents/database and inspect its schema without exposing private data.
4. Add a case-bundle schema and data adapters reusing existing doctor-note/order/lab/eMAR access. Nurse notes remain excluded.
5. Correct eMAR status/matching, time provenance, source coverage and failure visibility.
6. Implement an optional local worker, model configuration and queue, disabled by default until configured. No production model install or live requests during fixture development.
7. Add local knowledge ingestion/retrieval and provenance. Re-embed source documents when changing embedding model.
8. Implement stage-1 structured extraction with schema validation, source-span checking, explicit unknowns and pharmacist corrections.
9. Add stage-2 SOAP generation from the confirmed revision, editable draft and timeline export.
10. Run meaningful synthetic tests, benchmark candidate models locally and document deployment/resource limits. Stage hospital acceptance separately.

### Suggested future routes, NOT existing APIs

- POST /api/adr-ai/cases — assemble a validated source bundle.
- POST /api/adr-ai/cases/{id}/extract — enqueue stage 1.
- GET /api/adr-ai/jobs/{id} — status/result.
- POST /api/adr-ai/cases/{id}/review — save pharmacist-confirmed evaluation.
- POST /api/adr-ai/cases/{id}/soap — enqueue stage 2 against a confirmed revision.

Adapt naming to repository conventions. New routes need authorization and case/visit checks; do not assume an extension origin proves clinical access rights.

## 7. Meaningful acceptance tests and evaluation

Use synthetic fixtures in the repository; never commit real notes, HN, credentials, session headers or case exports.

Test:
- Thai negation ("ไม่มีผื่น"), uncertain/suspected symptoms and copied-forward notes.
- Relative onset ("เมื่อคืน") versus note edit time, date-only uncertainty, Thai/English mixed notes, Bangkok date boundaries.
- Held/refused/missed doses and stopped-drug history.
- Same drug name with multiple formulations, regimens, routes or admissions.
- Empty versus failed sources, pagination limits, conflicting facts.
- Malformed model JSON, fabricated source IDs/quotes, timeout and offline operation.
- Case switching, edited evidence while a job runs, stale SOAP and cross-case retrieval isolation.
- Pharmacy-server responsiveness while the AI worker is busy.

For HA evaluation, compare the existing timeline workflow with AI assistance on the same defined task:
- Time to produce a reviewed timeline and SOAP.
- Extraction accuracy for events/onset; explicit error counts for negation, timing, drug identity and unsupported statements.
- Completeness of the pharmacist-approved report.
- Pharmacist editing burden and physician-rated usefulness.
- Resource use and latency on the actual hospital PC.

Use independently reviewed reference cases and record model/prompt/knowledge versions. No measured improvement or clinical performance is available yet; do not write invented outcomes.

## 8. HA context

Working project title:
"การใช้ AI สร้างเส้นเวลายาและสรุป ADR เพื่อสนับสนุนการตัดสินใจของแพทย์"

The intended fit is Digital Innovation & Learning Health Systems. Existing Medication Journey submission A1337 is a separate patient-safety project; do not duplicate it under another category. This project focuses on ADR review and physician communication, not discharge counseling.

## 9. Copyable VS Code Codex starter prompt

Read docs/adr-local-ai-handoff-2026-11-30.md and applicable repository instructions. Continue the ADR Local AI feature on a new feature branch. First inspect current source and the existing local ADR knowledge integration, then implement a synthetic-data vertical slice for stage 1 (source bundle, strict event extraction contract, evidence-linked timeline and pharmacist review), followed by stage 2 (SOAP from confirmed assessment). Reuse existing HIS adapters, exclude nurse notes, keep all model/embedding/retrieval processing local on the hospital pharmacy-server PC, and preserve non-AI server operation. Do not assume hospital hardware, call live clinical services, publish notes to HIS, or claim clinical validation. Address the eMAR status/matching/time issues documented here. Run targeted tests and report commits, remaining integration gaps and the hospital hardware/configuration needed for acceptance.

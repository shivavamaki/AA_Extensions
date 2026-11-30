# BKN ADR Knowledge Base v1.0.0 — RAG seed dataset
2026-11-30 | Thai–English | Draft for pharmacist validation | No patient data

## 1. What to import
- `adr_knowledge.jsonl`: UTF-8, one independent record per line, fields `id`, `title`, `text`, `metadata`. Embed only `text`; keep the rest for filtering and citation. No need to split these seed chunks again. Stable IDs allow upsert. Metadata includes source URLs, category, drug names, review status and version. Local design records (lexicon/workflow) intentionally have no external citation; they are implementation suggestions, not literature claims.
- `adr_knowledge.sqlite`: identical corpus and structured lookup tables, NOT a vector index. No model-specific dependencies.
- `cross_reactivity_rules.jsonl`: candidate clinical pair rules, not exhaustive; every rule disabled for production pending validation. A class token like `penicillin class` requires a separately approved formulary-to-class mapping. Combination drugs require ingredient decomposition. No match means unknown, not safe. A low_expected rule never authorizes administration. Reaction phenotype and SCAR override require pharmacist review.
- `thai_symptom_terms.jsonl`: candidate search terms (not diagnoses); negation/historical/uncertain status must be assessed separately.
- `naranjo_rules.json`: scoring map (not a diagnostic tool); do not challenge solely for scoring. Unknown is 0; all unknown -> not assessed. Review each item and drug-event pair.
- `sources.json`: bibliography; `manifest.json`: counts and version.
- `build_embeddings.py`, `search_vectors.py`: optional local Ollama embedding and retrieval examples; stdlib only.
- `import_local_labels.py`: optional offline expansion from user-downloaded openFDA product label JSON. Verify reuse rights and Thai product applicability; raw extracts are drafts, not reviewed knowledge.

## 2. Generate vectors locally
The Typhoon 2 3B model is the generator; use a separate multilingual embedding model. Example with Ollama and bge-m3 (1024 dense dimensions in the original model; script records actual dimensions). Test Thai retrieval on hospital hardware; CPU/RAM demand may differ by quantization. Use a verified local-only installation, disable cloud features/outbound network, and obtain the model via approved IT channels. No patient records in this corpus. Python 3.9+ is needed.

```sh
# Model acquisition (approved internet access only; skip if already installed)
ollama pull bge-m3
# On the hospital machine with local Ollama running:
python build_embeddings.py --model bge-m3 --batch-size 8
python search_vectors.py "แพ้ amoxicillin ใช้ cefadroxil ได้ไหม" --category cross
python search_vectors.py "ผื่น ไข้ หน้าบวม eosinophil สูง"
```
The scripts talk only to 127.0.0.1:11434 with environment proxies bypassed; the server must itself be configured for local inference. No cloud model tags. Generated `adr_vectors.jsonl` includes embedding array, model and dimension, together with the original metadata. Store in a vector engine such as Chroma/Qdrant/FAISS or use the included small-corpus exact cosine example. Keep the same embedding model and preprocessing at query and ingestion time. For Chroma, pass `ids`, `documents`, `embeddings`; flatten metadata (JSON-encode lists/objects, as needed). For Qdrant use stable UUID derived from record ID and payload with original record. For production, include only locally approved records in the clinically trusted collection and maintain an explicit review workflow. This seed has no approved records yet.

## 3. Retrieval strategy
1. Normalize generic ingredients against the verified hospital formulary. Preserve MAR vs order timestamps; never assume administration from an order.
2. Search exact drug names/class memberships and structured cross rules before semantic retrieval. The SQLite `chunk_drugs`, `cross_rules`, `symptom_terms` tables help exact lookup. Apply context and pharmacist-reviewed exceptions. No automatic alert suppression.
3. Embed Thai clinical query locally, retrieve 3–6 short relevant chunks, filter by category/drug where useful. Preserve original evidence source IDs and URLs in the prompt. Similarity is NOT clinical probability or proof.
4. For each suspected drug show source evidence, onset compatibility, alternatives, dechallenge and missing data. Score Naranjo in code after pharmacist confirms responses. Red flags must not depend on RAG retrieval.
5. After review, generate draft SOAP with links to HIS evidence and literature. Never invent dates, doses, labs, allergies or diagnoses. Do not automatically prescribe, delabel or update allergy records.

## 4. Formulary-wide expansion
Download openFDA labeling through approved nonclinical internet access (https://open.fda.gov/apis/drug/label/download/) or export product label API results. On an approved machine, use:
```sh
python import_local_labels.py openfda_labels.json label_chunks.jsonl
```
This creates separate product-specific draft records for selected label sections. Review local product match, formulation, source version and applicable reuse terms. Do not assume US labels match Thai labels. Merge approved records with the seed into a new JSONL, rebuild vectors, version and test. No FAERS frequency inference. The seed has 12 drug-specific summaries, not an all-drug monograph database; Thai Algorithm/ALDEN/RegiSCAR/RUCAM full scoring implementations are not included. No actual vectors are included because your local embedding model has not been run here.

## 5. Validation and use restriction
Clinical validation has NOT been performed. Literature summaries are concise Thai paraphrases, not copies of whole guideline texts. Check sources, versions, drug pair mapping, labels and legal reuse before production. Test sensitivity for SCAR/anaphylaxis, negation, false reassurance, cross-allergy, and missing data using de-identified cases with independent pharmacist review. Source access date is 2026-11-30. Bibliography is targeted, not a systematic review. The example scripts are checked for syntax and with mock responses; no live hospital server or embedding model test was possible. No PHI is stored or included.

## 6. Suggested synthetic retrieval tests
See `retrieval_tests.jsonl` for example queries and expected relevant IDs. These are retrieval checks, not clinical test cases or proven performance. Inspect results manually; test exact rules independently of embedding ranking.

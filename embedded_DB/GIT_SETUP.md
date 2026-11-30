# Local ADR Knowledge Base setup

See `../docs/BKN_ADR_Local_AI_Coding_Handoff.txt` and `README.md`. This folder stores the source corpus and scripts, not binary ZIP/SQLite artifacts or generated vectors. Run from this directory:

```sh
python rebuild_sqlite.py
python build_embeddings.py --model bge-m3 --batch-size 8
python search_vectors.py "แพ้ amoxicillin ใช้ cefadroxil ได้ไหม"
```

Use an approved local-only Ollama instance, with the embedding model installed. SQLite rebuild was tested against the original database: all seven tables match by row content. Clinical validation and real embedding generation remain pending. Do not put PHI, HIS extracts, secrets, credentials, or patient-derived embeddings in this public repository. Do not use draft rules for automated clinical decisions.

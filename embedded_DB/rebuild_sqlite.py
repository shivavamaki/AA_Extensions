"""Rebuild the local ADR SQLite lookup database from versioned JSON sources."""
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def read_json(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))

def read_jsonl(name):
    return [json.loads(line) for line in (ROOT / name).read_text(encoding="utf-8").splitlines() if line.strip()]

def main():
    out = ROOT / "adr_knowledge.sqlite"
    if out.exists():
        raise SystemExit(f"Refusing to overwrite {out}; move the existing file first.")
    with sqlite3.connect(out) as db:
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript("""
CREATE TABLE chunks(id TEXT PRIMARY KEY,title TEXT NOT NULL,text TEXT NOT NULL,category TEXT NOT NULL,metadata_json TEXT NOT NULL);
CREATE TABLE sources(source_id TEXT PRIMARY KEY,record_json TEXT NOT NULL);
CREATE TABLE cross_rules(rule_id TEXT PRIMARY KEY,drug_a TEXT NOT NULL COLLATE NOCASE,drug_b TEXT NOT NULL COLLATE NOCASE,relationship TEXT NOT NULL,context TEXT NOT NULL,record_json TEXT NOT NULL);
CREATE TABLE symptom_terms(term TEXT,concept TEXT,record_json TEXT,PRIMARY KEY(term,concept));
CREATE TABLE naranjo_questions(id INTEGER PRIMARY KEY,question_th TEXT,yes INTEGER,no INTEGER,unknown INTEGER);
CREATE TABLE chunk_drugs(chunk_id TEXT REFERENCES chunks(id),drug_name TEXT COLLATE NOCASE,PRIMARY KEY(chunk_id,drug_name));
CREATE TABLE chunk_sources(chunk_id TEXT REFERENCES chunks(id),source_id TEXT REFERENCES sources(source_id),PRIMARY KEY(chunk_id,source_id));
CREATE INDEX cross_a ON cross_rules(drug_a);
CREATE INDEX cross_b ON cross_rules(drug_b);
CREATE INDEX drug_idx ON chunk_drugs(drug_name);
""")
        dump = lambda obj: json.dumps(obj, ensure_ascii=False)
        for s in read_json("sources.json"):
            db.execute("INSERT INTO sources VALUES (?,?)", (s["source_id"], dump(s)))
        for c in read_jsonl("adr_knowledge.jsonl"):
            m = c["metadata"]
            db.execute("INSERT INTO chunks VALUES (?,?,?,?,?)", (c["id"], c["title"], c["text"], m["category"], dump(m)))
            db.executemany("INSERT OR IGNORE INTO chunk_drugs VALUES (?,?)", [(c["id"], d) for d in m["drug_names"]])
            db.executemany("INSERT OR IGNORE INTO chunk_sources VALUES (?,?)", [(c["id"], s) for s in m["source_ids"]])
        for r in read_jsonl("cross_reactivity_rules.jsonl"):
            db.execute("INSERT INTO cross_rules VALUES (?,?,?,?,?,?)", (r["rule_id"], r["drug_a"], r["drug_b"], r["relationship"], r["context"], dump(r)))
        for t in read_jsonl("thai_symptom_terms.jsonl"):
            db.execute("INSERT INTO symptom_terms VALUES (?,?,?)", (t["term"], t["concept"], dump(t)))
        for q in read_json("naranjo_rules.json")["questions"]:
            db.execute("INSERT INTO naranjo_questions VALUES (?,?,?,?,?)", tuple(q[k] for k in ("id", "question_th", "yes", "no", "unknown")))
        assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
    print(f"Created {out}")

if __name__ == "__main__":
    main()

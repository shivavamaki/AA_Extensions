"""Offline local retrieval smoke test; do not enter identifiable patient data."""
import argparse, pathlib, json, math
from build_embeddings import embed, P

def cosine(a,b):
    if len(a)!=len(b): raise ValueError('Embedding dimensions differ')
    return sum(x*y for x,y in zip(a,b))/(math.sqrt(sum(x*x for x in a))*math.sqrt(sum(y*y for y in b)))

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('query'); ap.add_argument('--vectors',type=pathlib.Path,default=P/'adr_vectors.jsonl'); ap.add_argument('--top-k',type=int,default=5); ap.add_argument('--category'); args=ap.parse_args()
    rows=[json.loads(l) for l in args.vectors.read_text(encoding='utf-8').splitlines() if l.strip()]
    if not rows: raise ValueError('No vectors')
    models={r['embedding_model'] for r in rows}; dims={r['embedding_dim'] for r in rows}
    if len(models)!=1 or len(dims)!=1: raise ValueError('Mixed model/dimension; rebuild vectors')
    q=embed([args.query],models.pop())[0]
    candidates=[r for r in rows if not args.category or r['metadata']['category']==args.category]
    hits=sorted(((cosine(q,r['embedding']),r) for r in candidates),key=lambda x:x[0],reverse=True)[:args.top_k]
    for score,r in hits: print(json.dumps({'similarity':round(score,4),'id':r['id'],'text':r['text'],'metadata':r['metadata']},ensure_ascii=False))
if __name__=='__main__': main()

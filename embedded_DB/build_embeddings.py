"""Generate vectors from the public knowledge corpus using a local Ollama server.
Requires Python 3.9+ and a locally installed embedding model. No patient records.
"""
import argparse, json, math, pathlib, urllib.request, hashlib, os
P = pathlib.Path(__file__).resolve().parent
BASE = 'http://127.0.0.1:11434/api/embed'
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def embed(texts, model):
    if 'cloud' in model.lower() or '/' in model: raise ValueError('Use a verified local model tag, not a cloud model')
    req=urllib.request.Request(BASE, data=json.dumps({'model':model,'input':texts,'truncate':False}).encode(),headers={'Content-Type':'application/json'},method='POST')
    with OPENER.open(req,timeout=180) as res:
        out=json.load(res)['embeddings']
    if len(out)!=len(texts) or not out or not out[0]: raise ValueError('Unexpected embedding count')
    if any(len(v)!=len(out[0]) or any(not math.isfinite(x) for x in v) or not any(v) for v in out): raise ValueError('Invalid embedding')
    return out

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--model',default='bge-m3'); ap.add_argument('--input',type=pathlib.Path,default=P/'adr_knowledge.jsonl'); ap.add_argument('--output',type=pathlib.Path,default=P/'adr_vectors.jsonl'); ap.add_argument('--batch-size',type=int,default=8); args=ap.parse_args()
    if args.batch_size<1: ap.error('batch-size must be positive')
    if args.input.resolve()==args.output.resolve(): ap.error('input and output must differ')
    records=[json.loads(x) for x in args.input.read_text(encoding='utf-8').splitlines() if x.strip()]
    if not records or len({r['id'] for r in records})!=len(records): raise ValueError('Empty corpus or duplicate ids')
    temp=args.output.with_suffix(args.output.suffix+'.tmp'); dim=None
    try:
        with temp.open('w',encoding='utf-8') as f:
            for i in range(0,len(records),args.batch_size):
                group=records[i:i+args.batch_size]; vecs=embed([r['text'] for r in group],args.model)
                for r,v in zip(group,vecs):
                    if dim is None: dim=len(v)
                    if len(v)!=dim: raise ValueError('Mixed vector dimensions')
                    f.write(json.dumps(dict(r,embedding=v,embedding_model=args.model,embedding_dim=dim),ensure_ascii=False)+'\n')
                print(f'{min(i+len(group),len(records))}/{len(records)}')
        os.replace(temp,args.output)
    finally:
        if temp.exists(): temp.unlink()
    manifest={'model':args.model,'dimension':dim,'count':len(records),'input_sha256':hashlib.sha256(args.input.read_bytes()).hexdigest()}
    args.output.with_suffix('.manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
if __name__=='__main__': main()

"""Convert user-supplied openFDA label JSON (results list) into draft chunks.
No web access. Product-specific US labeling; verify local Thai labeling and reuse rights.
"""
import argparse, json, pathlib, hashlib, re
FIELDS=('adverse_reactions','boxed_warning','warnings','warnings_and_cautions','contraindications','drug_interactions')
def chunks(text,limit=1400):
    # Keep words whole; split long sections at whitespace, retaining sequential provenance.
    words=re.findall(r'\S+',text); buf=[]; n=0
    for word in words:
        if buf and n+len(word)+1>limit:
            yield ' '.join(buf); buf=[]; n=0
        buf.append(word); n+=len(word)+1
    if buf: yield ' '.join(buf)
def main():
    ap=argparse.ArgumentParser(); ap.add_argument('input',type=pathlib.Path); ap.add_argument('output',type=pathlib.Path); args=ap.parse_args()
    if args.input.resolve()==args.output.resolve(): ap.error('input and output must differ')
    obj=json.loads(args.input.read_text(encoding='utf-8')); rows=obj['results']; seen=set(); count=0
    with args.output.open('x',encoding='utf-8') as f:
        for r in rows:
            spl=r.get('set_id'); label_id=r.get('id'); version=r.get('version'); effective=r.get('effective_time'); of=r.get('openfda',{}); drugs=of.get('generic_name',[])
            if not spl or not label_id or not drugs: continue
            url='https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid='+spl
            for field in FIELDS:
                for n,section in enumerate(r.get(field,[])):
                    if not isinstance(section,str): continue
                    for i,chunk in enumerate(chunks(section)):
                        key='label.'+hashlib.sha256(f'{label_id}|{field}|{n}|{i}'.encode()).hexdigest()[:24]
                        if key in seen: continue
                        seen.add(key); title='; '.join(drugs)+' / '+field
                        rec={'id':key,'title':title,'text':title+'\n'+chunk,'metadata':{'category':'drug_label','language':'en','source_urls':[url,'https://open.fda.gov/apis/drug/label/'],'source_ids':['FDA'],'drug_names':drugs,'phenotypes':[],'tags':['raw_label','US_label'],'record_kind':'source_extract','review_status':'pending_pharmacist_validation','clinical_use':'decision_support_only','version':'1.0.0','label_id':label_id,'set_id':spl,'label_version':version,'effective_time':effective,'section':field,'section_index':n,'chunk_index':i}}
                        f.write(json.dumps(rec,ensure_ascii=False)+'\n'); count+=1
    print(f'{count} draft label chunks created; check product match and clinical review.')
if __name__=='__main__': main()

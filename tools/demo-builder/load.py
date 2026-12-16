import json,sys
v=json.load(open(sys.argv[1]))['values']
G={}
for row in v[1:]:
    if not row or not row[0].startswith('{'): continue
    try: o=json.loads(row[0])
    except: continue
    i=str(o.get('i'))
    if o.get('err') and i in G: continue
    if not o.get('err') or i not in G:
        if o.get('err') or not o.get('n','').startswith('Sponsored'): G[i]=o
json.dump(G,open('google.json','w'))
ok=[k for k,o in G.items() if not o.get('err')]
print(len(G),'leads,',len(ok),'ok; no photos:',sum(1 for k in ok if not G[k].get('ph')))

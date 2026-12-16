import json
from gen import NOT_FIT
b=json.load(open('built.json'))
rows=[["Demo check (17 Dec)"]]
for i,slug,ph,nq,notes,key in b:
    if i in NOT_FIT: s='DON\'T PITCH: '+NOT_FIT[i]
    else:
        parts=[]
        parts.append('Ready' if (ph and nq) else 'Ready (basic)')
        parts.append('their Google photos' if ph else 'sample photos')
        parts.append(f'{nq} review quotes' if nq else 'no review quotes')
        s=', '.join(parts)
        extra=[n for n in notes if not n.startswith('Google category')]
        if extra: s+=' | '+'; '.join(extra)
    rows.append([s])
json.dump(rows,open('report.json','w'))
from collections import Counter
print(Counter(r[0].split(',')[0].split(':')[0] for r in rows[1:]))

await new Promise(r=>setTimeout(r,2500));
(()=>{const m=document.querySelector('div[role="main"]');if(!m)return {err:'nomain',u:location.href.slice(0,80)};
const t=m.innerText;const L=t.split('\n').map(s=>s.trim()).filter(Boolean);
const ph=[...new Set([...document.querySelectorAll('img,[style*="googleusercontent"]')].map(e=>e.src||((e.getAttribute('style')||'').match(/url\("?([^")]+)/)||[])[1]||'').filter(s=>/lh\d\.googleusercontent\.com\/(gps-cs-s|gps-proxy|p)\//.test(s)).map(s=>s.split('=')[0]))].slice(0,14);
const q=L.filter(s=>/^".{15,200}"$/.test(s)).map(s=>s.slice(1,-1));
const rv=[...document.querySelectorAll('[data-review-id]')].map(e=>{const n=e.querySelector('.d4r55');const x=e.querySelector('.wiI7pd');return n&&x?{n:n.innerText.trim(),t:x.innerText.replace(/\s*…\s*More$/,'').trim()}:null}).filter(Boolean);
const seen=new Set();const rev=rv.filter(r=>!seen.has(r.t)&&seen.add(r.t)).slice(0,6);
let topics=[];const i=L.indexOf('All');if(i>0){for(let k=i+1;k<i+20&&k+1<L.length;k+=2){if(/^\d+$/.test(L[k+1]))topics.push(L[k]);else break;}}
const cat=(m.querySelector('button[jsaction*="category"]')||{}).innerText||'';
const hrs=(L.find(s=>/^(Open|Closed|Opens)/.test(s))||'');
const addr=(m.querySelector('button[data-item-id="address"]')||{}).innerText||'';
const web=(m.querySelector('a[data-item-id="authority"]')||{}).href||'';
return {u:location.href.split('/@')[0].slice(-60),name:(m.querySelector('h1')||{}).innerText||'',cat:cat.trim(),addr:addr.trim(),hrs,web,ph,q,rev,topics};})()

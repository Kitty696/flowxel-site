(function(){
  var d=document,w=window,h=d.querySelector('.hd'),reduce=w.matchMedia('(prefers-reduced-motion: reduce)').matches,fine=w.matchMedia('(pointer: fine)').matches;
  var b=d.querySelector('.burger'),n=d.querySelector('.nav');
  b&&b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)});

  // kinetic headline: split hero h1 into words, keep <em> colour
  var h1=d.querySelector('.hero h1');
  // no highlighted word? set the last one in the serif accent
  if(h1&&!h1.querySelector('em')){var tn=h1.lastChild;if(tn&&tn.nodeType===3){var mm=tn.textContent.match(/^([\s\S]*?)(\S+?)([.!?]?)\s*$/);
    if(mm&&mm[2]){var em=d.createElement('em');em.textContent=mm[2];tn.textContent=mm[1];em.textContent=mm[2]+mm[3];h1.appendChild(em)}}}
  if(h1&&!reduce){var i=0;
    (function split(node){[].slice.call(node.childNodes).forEach(function(c){
      if(c.nodeType===3){var f=d.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(t){
        if(!t)return; if(/^\s+$/.test(t)){f.appendChild(d.createTextNode(t));return}
        var o=d.createElement('span');o.className='w';var s=d.createElement('span');s.style.setProperty('--i',i++);s.textContent=t;o.appendChild(s);f.appendChild(o)});
        node.replaceChild(f,c)}else if(c.nodeType===1)split(c)})})(h1)}

  // Motion (motion.dev) for smoother reveals, accordions and form steps. Loaded beside this file;
  // everything still works with plain CSS if it is slow or blocked.
  var M=function(){return !reduce&&w.Motion&&w.Motion.animate?w.Motion:null};
  if(!reduce&&!w.Motion){var me=d.currentScript&&d.currentScript.src,ms=d.createElement('script');
    ms.src=(me?me.replace(/site\.js(\?.*)?$/,''):'/demo/_/')+'motion.js?v=1';ms.async=true;
    ms.onload=function(){d.documentElement.classList.add('mo')};d.head.appendChild(ms)}
  var EASE=[.22,1,.36,1];
  function settle(els){els.forEach(function(el){el.style.transition='none';el.classList.add('in');el.style.removeProperty('opacity');el.style.removeProperty('transform');
    el.getAnimations&&el.getAnimations().forEach(function(a){a.cancel()});void el.offsetWidth;el.style.removeProperty('transition')})}

  // reveal on scroll: things that come into view together arrive one after another
  if('IntersectionObserver' in w){d.documentElement.classList.add('rv-on');
    var io=new IntersectionObserver(function(es){var batch=[];es.forEach(function(e){if(e.isIntersecting){batch.push(e.target);io.unobserve(e.target)}});
      if(!batch.length)return;var m=M();
      if(!m){batch.forEach(function(el){el.classList.add('in')});return}
      m.animate(batch,{opacity:[0,1],transform:['translateY(28px) scale(.985)','none']},{duration:.8,ease:EASE,delay:m.stagger(.09)})
        .then(function(){settle(batch)},function(){settle(batch)})},{rootMargin:'0px 0px -8% 0px'});
    d.querySelectorAll('.r').forEach(function(el){io.observe(el)})}

  // FAQ: open and close smoothly
  d.querySelectorAll('details').forEach(function(dt){var sm=dt.querySelector('summary'),bd=dt.querySelector('summary~*');if(!sm||!bd)return;
    sm.addEventListener('click',function(e){var m=M();if(!m||dt.dataset.busy)return;e.preventDefault();dt.dataset.busy=1;
      var done=function(){delete dt.dataset.busy;bd.style.removeProperty('height');bd.style.removeProperty('opacity');bd.style.removeProperty('overflow')};
      bd.style.overflow='hidden';
      if(!dt.open){dt.open=true;m.animate(bd,{height:['0px',bd.scrollHeight+'px'],opacity:[0,1]},{duration:.35,ease:EASE}).then(done,done)}
      else m.animate(bd,{height:[bd.offsetHeight+'px','0px'],opacity:[1,0]},{duration:.25,ease:EASE}).then(function(){dt.open=false;done()},function(){dt.open=false;done()})})});

  // count up
  d.querySelectorAll('[data-count]').forEach(function(el){var t=parseFloat(el.dataset.count),dec=(el.dataset.count.split('.')[1]||'').length,s=null;
    function f(ts){if(!s)s=ts;var p=Math.min((ts-s)/1400,1),e=1-Math.pow(1-p,3);el.textContent=(t*e).toFixed(dec);if(p<1)requestAnimationFrame(f)}
    var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){requestAnimationFrame(f);o.disconnect()}});o.observe(el)});

  // scroll-driven: hero parallax, header, timeline fill, floating CTA
  var hero=d.querySelector('.hero'),bg=hero&&hero.querySelector('.bg'),hw=hero&&hero.querySelector('.wrap'),
      tl=d.querySelector('.steps.tl'),tlf=tl&&tl.querySelector('.tl-line i'),stepsEls=tl?tl.querySelectorAll('.step'):[],fc=d.querySelector('.fcta'),tick=false;
  function onScroll(){tick=false;var y=w.scrollY,vh=w.innerHeight;
    h&&h.classList.toggle('s',y>8);
    if(hero&&!reduce){var r=hero.getBoundingClientRect(),p=Math.min(Math.max(-r.top/r.height,0),1);
      if(bg)bg.style.transform='translateY('+(p*18)+'%) scale('+(1.08+p*.08)+')';
      if(hw){hw.style.opacity=1-p*1.1;hw.style.transform='translateY('+(p*-40)+'px)'}}
    if(tl){var tr=tl.getBoundingClientRect(),tp=Math.min(Math.max((vh*.75-tr.top)/(tr.height+vh*.25),0),1);
      tlf&&tl.style.setProperty('--p',(tp*100)+'%');if(tlf)tlf.style.width=(tp*100)+'%';
      [].forEach.call(stepsEls,function(s,k){s.classList.toggle('on',tp>=(k+.5)/stepsEls.length)})}
    if(fc){var past=hero?hero.getBoundingClientRect().bottom<0:y>500,nearEnd=y+vh>d.body.scrollHeight-700;fc.classList.toggle('on',past&&!nearEnd)}}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(onScroll)}},{passive:true});onScroll();

  // pointer effects (desktop only)
  if(fine&&!reduce){
    d.querySelectorAll('.card').forEach(function(c){var g=d.createElement('span');g.className='glow';c.appendChild(g);
      c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
        c.style.setProperty('--ry',((x-.5)*8)+'deg');c.style.setProperty('--rx',((.5-y)*8)+'deg');c.style.setProperty('--mx',x*100+'%');c.style.setProperty('--my',y*100+'%')});
      c.addEventListener('pointerleave',function(){c.style.setProperty('--rx','0deg');c.style.setProperty('--ry','0deg')})});
    d.querySelectorAll('.hero .btn,.cta .btn,.fcta').forEach(function(bt){bt.classList.add('mag');
      bt.addEventListener('pointermove',function(e){var r=bt.getBoundingClientRect();bt.style.transform='translate('+((e.clientX-r.left-r.width/2)*.18)+'px,'+((e.clientY-r.top-r.height/2)*.25)+'px)'});
      bt.addEventListener('pointerleave',function(){bt.style.transform=''})});
    d.querySelectorAll('section.dark').forEach(function(s){s.addEventListener('pointermove',function(e){var r=s.getBoundingClientRect();
      s.style.setProperty('--sx',(e.clientX-r.left)+'px');s.style.setProperty('--sy',(e.clientY-r.top)+'px')})});
  }

  // lightbox
  var lb=d.querySelector('.lb');
  d.querySelectorAll('.gal button').forEach(function(x){x.addEventListener('click',function(){lb.querySelector('img').src=x.dataset.full;lb.classList.add('on')})});
  lb&&lb.addEventListener('click',function(){lb.classList.remove('on')});

  // quote wizard
  d.querySelectorAll('form.wiz').forEach(function(f){
    var sets=f.querySelectorAll('fieldset'),nx=f.querySelector('[data-next]'),bk=f.querySelector('[data-back]'),sb=f.querySelector('[type=submit]'),no=f.querySelector('.stepno b');
    function go(k){var dir=k>+f.dataset.step?1:-1;f.dataset.step=k;[].forEach.call(sets,function(s){s.hidden=s.dataset.s!=k});bk.hidden=k==1;nx.hidden=k==3;sb.hidden=k!=3;no.textContent=k;
      var m=M(),cur=f.querySelector('fieldset[data-s="'+k+'"]');if(m&&cur)m.animate(cur,{opacity:[0,1],transform:['translateX('+(dir*24)+'px)','none']},{duration:.45,ease:EASE});
      var first=f.querySelector('fieldset[data-s="'+k+'"] input');first&&k>1&&first.focus({preventScroll:true})}
    nx.addEventListener('click',function(){go(+f.dataset.step+1)});
    bk.addEventListener('click',function(){go(+f.dataset.step-1)});
    f.querySelectorAll('.opt input').forEach(function(r){r.addEventListener('change',function(){if(f.dataset.step==1)setTimeout(function(){go(2)},220)})});
    // prefill from the home page's problem picker or booking card (?j=&d=&s=&u=)
    var q=new URLSearchParams(location.search);
    if(q.get('j')){var pick=function(n,v){var hit=null;f.querySelectorAll('[name='+n+']').forEach(function(r){if(r.value==v)hit=r});if(hit)hit.checked=true;return hit};
      var dj=q.get('d')||'';if(!pick('j',q.get('j'))){pick('j','Something else');dj=q.get('j')+(dj?': '+dj:'')}
      if(q.get('u'))pick('u',q.get('u'));['s','d'].forEach(function(n){var v=n=='d'?dj:q.get(n),el=f.querySelector('[name='+n+']');if(v&&el)el.value=v});go(2)}
    f.addEventListener('submit',function(e){e.preventDefault();var ok=true;
      ['n','p'].forEach(function(nm){var el=f.querySelector('[name='+nm+']');var bad=!el.value.trim()||(nm=='p'&&el.value.replace(/\D/g,'').length<8);
        el.classList.toggle('bad',bad);if(bad)ok=false});
      if(!ok)return;
      if(f.dataset.action){var b=new URLSearchParams(new FormData(f));b.set('site',f.dataset.site||'');b.set('page',location.href);
        try{fetch(f.dataset.action,{method:'POST',mode:'no-cors',body:b}).catch(function(){})}catch(x){}}
      else if(f.dataset.sms){var v=function(n){var el=f.querySelector('[name='+n+']:checked')||f.querySelector('[name='+n+']');return el?el.value:''};
        location.href='sms:'+f.dataset.sms+'?&body='+encodeURIComponent('Quote request: '+v('j')+' ('+v('u')+'), '+v('s')+'. '+v('d')+' - '+v('n')+' '+v('p'))}
      f.classList.add('done');var m=M();if(m)m.animate(f.querySelectorAll('.ok h3,.ok p'),{opacity:[0,1],transform:['translateY(10px)','none']},{duration:.5,ease:EASE,delay:m.stagger(.08,{startDelay:.2})})});
  });

  // ---- v5 motion: premium touches. All skipped with "reduce motion". ----
  if(!reduce&&'IntersectionObserver' in w){
    var once=function(els,fn,rm){if(!els.length)return;var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){fn(e.target);o.unobserve(e.target)}})},{rootMargin:rm||'0px 0px -12% 0px'});[].forEach.call(els,function(el){o.observe(el)})};
    // scroll progress line under the header
    var pg=d.createElement('div');pg.className='spg';d.body.appendChild(pg);
    // section headlines rise in word by word
    d.querySelectorAll('section.s h2').forEach(function(el){if(el.closest('form,.qf,.cta,.sos'))return;var k=0;
      (function split(node){[].slice.call(node.childNodes).forEach(function(c){
        if(c.nodeType===3){var f=d.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(t){if(!t)return;
          if(/^\s+$/.test(t)){f.appendChild(d.createTextNode(t));return}
          var o=d.createElement('span');o.className='w';var sp=d.createElement('span');sp.style.setProperty('--i',k++);sp.textContent=t;o.appendChild(sp);f.appendChild(o)});node.replaceChild(f,c)}
        else if(c.nodeType===1)split(c)})})(el);el.classList.add('hw')});
    once(d.querySelectorAll('.hw'),function(el){el.classList.add('in')});
    // Lucide icons draw themselves in
    var ics=d.querySelectorAll('.ti .ic,.step .ic,.ig .ic,.prob .ic,.fact .ic,.qinc li>svg,.ig li svg');
    [].forEach.call(ics,function(ic){ic.classList.add('draw');ic.querySelectorAll('path,line,circle,rect,polyline,polygon,ellipse').forEach(function(p){p.setAttribute('pathLength','1')})});
    once(ics,function(el){el.classList.add('in')},'0px 0px -6% 0px');
    // photos open like a curtain
    var cl=d.querySelectorAll('.bento .b,.st .ph,.gal button');[].forEach.call(cl,function(el){el.classList.add('clip')});
    once(cl,function(el){el.classList.add('in')},'0px 0px -4% 0px');
    // outdoor photo strip: nudge to show it scrolls, progress bar, drag on desktop
    d.querySelectorAll('.strip-in').forEach(function(sc){var bar=d.createElement('div');bar.className='sbar';bar.innerHTML='<i></i>';sc.parentNode.appendChild(bar);var bi=bar.firstChild;
      var upd=function(){var m=sc.scrollWidth-sc.clientWidth;bi.style.width=(m>0?Math.max(sc.clientWidth/sc.scrollWidth,.12)+(1-Math.max(sc.clientWidth/sc.scrollWidth,.12))*sc.scrollLeft/m:1)*100+'%'};
      sc.addEventListener('scroll',upd,{passive:true});upd();
      once([sc],function(){setTimeout(function(){sc.scrollBy({left:90,behavior:'smooth'});setTimeout(function(){sc.scrollBy({left:-90,behavior:'smooth'})},650)},500)},'0px 0px -30% 0px');
      if(fine){var down=false,x0=0,l0=0,moved=false;
        sc.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse')return;down=true;moved=false;x0=e.clientX;l0=sc.scrollLeft;sc.classList.add('drag')});
        w.addEventListener('pointermove',function(e){if(!down)return;var dx=e.clientX-x0;if(Math.abs(dx)>4)moved=true;sc.scrollLeft=l0-dx});
        w.addEventListener('pointerup',function(){if(!down)return;down=false;sc.classList.remove('drag')});
        sc.addEventListener('click',function(e){if(moved){e.preventDefault();moved=false}},true);
        sc.addEventListener('dragstart',function(e){e.preventDefault()})}});
    // craft bento: tiles drift at different speeds
    var bt=[].slice.call(d.querySelectorAll('.bento .b'));
    var spd=[-.05,.07,-.03],ticking=false;
    function par(){ticking=false;var y=w.scrollY,mx=d.body.scrollHeight-w.innerHeight;pg.style.transform='scaleX('+(mx>0?y/mx:0)+')';
      bt.forEach(function(b,k){var r=b.getBoundingClientRect(),c=r.top+r.height/2-w.innerHeight/2;b.style.setProperty('--py',(c*spd[k%3]).toFixed(1)+'px')})}
    addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(par)}},{passive:true});par();
    // spotlight border that follows the pointer
    if(fine)d.querySelectorAll('.ig,.st,.prob,.qinc li,.ti,.fact').forEach(function(el){el.classList.add('spot');
      el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect();el.style.setProperty('--mx',(e.clientX-r.left)+'px');el.style.setProperty('--my',(e.clientY-r.top)+'px')})});
  }

  // ---- v6 cinematic layer: hero video and the scroll film. ----
  var save=!!(navigator.connection&&navigator.connection.saveData),still=reduce||save;
  // hero video loop: fades in over the photo once it plays, pauses off screen, skipped for reduce motion or data saver
  d.querySelectorAll('video.bgv').forEach(function(v){
    if(still){v.parentNode.removeChild(v);return}
    var lit=function(){v.classList.add('on')};v.addEventListener('playing',lit);v.addEventListener('timeupdate',lit);if(!v.paused&&v.readyState>2)lit();
    if(!v.closest('.band')){var p=v.play();p&&p.catch&&p.catch(function(){})}
    if('IntersectionObserver' in w)new IntersectionObserver(function(es){es[0].isIntersecting?(v.play()||{catch:function(){}}).catch(function(){}):v.pause()}).observe(v)});
  // scroll film: the section pins and plays frames (or drifts through photos) as you scroll, one chapter at a time
  d.querySelectorAll('section.film').forEach(function(f){
    var cv=f.querySelector('canvas'),cx=cv&&cv.getContext('2d'),lis=[].slice.call(f.querySelectorAll('.film-ch li')),bar=f.querySelector('.film-bar i');
    if(!cx)return;
    var src=f.getAttribute('data-src'),phs=(f.getAttribute('data-ph')||'').split('|').filter(Boolean),n=src?(+f.getAttribute('data-n')||0):phs.length;
    if(!n)return;
    var imgs=[],cw=0,ch=0,raf=0,p=0,on=false,started=false;
    function url(i){return src?src+'f'+(i<9?'0':'')+(i+1)+'.webp':phs[i]}
    function load(i){if(imgs[i])return;var im=new Image();im.decoding='async';im.onload=function(){im.ok=1;req()};im.src=url(i);imgs[i]=im}
    function size(){var r=cv.getBoundingClientRect(),dp=Math.min(w.devicePixelRatio||1,1.5);cw=cv.width=Math.round(r.width*dp);ch=cv.height=Math.round(r.height*dp);req()}
    function cover(im,z,dx,dy,a){if(!im||!im.ok)return false;var s=Math.max(cw/im.naturalWidth,ch/im.naturalHeight)*z,iw=im.naturalWidth*s,ih=im.naturalHeight*s;
      cx.globalAlpha=a;cx.drawImage(im,(cw-iw)/2+dx*cw,(ch-ih)/2+dy*ch,iw,ih);cx.globalAlpha=1;return true}
    function near(i){for(var k=0;k<n;k++){if(imgs[i-k]&&imgs[i-k].ok)return imgs[i-k];if(imgs[i+k]&&imgs[i+k].ok)return imgs[i+k]}return null}
    function draw(){raf=0;if(!cw)return;
      if(src){var im=near(Math.round(p*(n-1)));if(im){cx.clearRect(0,0,cw,ch);cover(im,1.02+p*.06,0,0,1)}}
      else{var x=p*n,i=Math.min(Math.floor(x),n-1),t=x-i,z=1.06+t*.12;cx.clearRect(0,0,cw,ch);
        cover(imgs[i],z,(i%2?-1:1)*t*.03,-t*.02,1);if(t>.7&&i<n-1)cover(imgs[i+1],1.06,0,0,(t-.7)/.3)}
      var k=Math.min(Math.floor(p*lis.length*1.02),lis.length-1);
      lis.forEach(function(li,j){li.classList.toggle('on',j===k);li.classList.toggle('done',j<k)});
      if(bar)bar.style.transform='scaleX('+p+')'}
    function req(){if(!raf)raf=requestAnimationFrame(draw)}
    function prog(){var r=f.getBoundingClientRect(),run=r.height-w.innerHeight;p=run>0?Math.min(Math.max(-r.top/run,0),1):0;req()}
    function start(){if(started)return;started=true;
      // first and last frames, then fill in coarse to fine so scrubbing works before everything has loaded
      var order=[0,n-1];[8,4,2,1].forEach(function(st){for(var i=0;i<n;i+=st)if(order.indexOf(i)<0)order.push(i)});
      var q=0;(function next(){var b=Math.min(q+6,order.length);for(;q<b;q++)load(order[q]);if(q<order.length)setTimeout(next,120)})()}
    lis.length&&lis[0].classList.add('on');
    if(still){f.classList.add('still');load(src?Math.floor(n/2):0);size();addEventListener('resize',size);return}
    f.classList.add('live');f.style.setProperty('--n',lis.length||4);size();
    if('IntersectionObserver' in w)new IntersectionObserver(function(es){es.forEach(function(e){on=e.isIntersecting;if(on){start();prog()}})},{rootMargin:'120% 0px'}).observe(f);else{start();on=true}
    addEventListener('scroll',function(){if(on)prog()},{passive:true});addEventListener('resize',function(){size();prog()});prog()});

  // v7 showreel opener: the first screen pins and plays the trade's before-to-after film as you scroll. Frames are eased
  // and cross-faded so the film moves smoothly between them; the title gives way to four chapter captions.
  d.querySelectorAll('section.open').forEach(function(f){
    var st=f.querySelector('.open-stage'),cv=f.querySelector('canvas'),cx=cv&&cv.getContext('2d'),tt=f.querySelector('.open-t'),
      lis=[].slice.call(f.querySelectorAll('.open-ch li')),bar=f.querySelector('.open-rail i'),hd=d.querySelector('.hd');
    var src=f.getAttribute('data-src'),n=+f.getAttribute('data-n')||0;
    if(!cx||!src||!n)return;
    var imgs=[],cw=0,ch=0,raf=0,p=0,sp=0,k0=-2;
    function url(i){return src+'f'+(i<9?'0':'')+(i+1)+'.webp'}
    function lit(){if(hd)hd.classList.toggle('lit',f.getBoundingClientRect().bottom<90)}
    if(still){f.classList.add('still');st.style.backgroundImage='url('+url(n-1)+')';lit();addEventListener('scroll',lit,{passive:true});return}
    f.classList.add('live');
    function load(i){if(imgs[i])return;var im=new Image();im.decoding='async';im.onload=function(){im.ok=1;req()};im.src=url(i);imgs[i]=im}
    var order=[0,n-1];[16,8,4,2,1].forEach(function(s){for(var i=0;i<n;i+=s)if(order.indexOf(i)<0)order.push(i)});
    var q=0;(function next(){var b=Math.min(q+6,order.length);for(;q<b;q++)load(order[q]);if(q<order.length)setTimeout(next,90)})();
    function size(){var r=cv.getBoundingClientRect(),dp=Math.min(w.devicePixelRatio||1,1.5);cw=cv.width=Math.round(r.width*dp);ch=cv.height=Math.round(r.height*dp);req()}
    function cover(im,a){var s=Math.max(cw/im.naturalWidth,ch/im.naturalHeight)*1.02,iw=im.naturalWidth*s,ih=im.naturalHeight*s;
      cx.globalAlpha=a;cx.drawImage(im,(cw-iw)/2,(ch-ih)/2,iw,ih);cx.globalAlpha=1}
    function ok(i){return imgs[i]&&imgs[i].ok?imgs[i]:null}
    function near(i){for(var k=0;k<n;k++){if(ok(i-k))return ok(i-k);if(ok(i+k))return ok(i+k)}return null}
    function draw(){raf=0;sp+=(p-sp)*.16;if(Math.abs(p-sp)<.0004)sp=p;
      var fp=Math.min(Math.max((sp-.08)/.9,0),1);
      if(cw){var x=fp*(n-1),i=Math.floor(x),t=x-i,a=ok(i),b=ok(i+1);
        if(a){cover(a,1);if(b&&t>.01)cover(b,t)}else{var m=near(Math.round(x));if(m)cover(m,1)}}
      if(tt){var o=Math.max(0,1-sp/.09);tt.style.opacity=o;tt.style.transform='translateY('+(-sp*260).toFixed(1)+'px)';tt.style.visibility=o?'':'hidden'}
      var k=sp<.1?-1:Math.min(lis.length-1,Math.floor(fp*lis.length));
      if(k!==k0){k0=k;lis.forEach(function(li,j){li.classList.toggle('on',j===k);li.classList.toggle('done',j<k)})}
      if(bar)bar.style.transform='scaleY('+sp.toFixed(4)+')';
      f.classList.toggle('past',sp>.02);
      if(sp!==p)req()}
    function req(){if(!raf)raf=requestAnimationFrame(draw)}
    function prog(){var r=f.getBoundingClientRect(),run=r.height-w.innerHeight;p=run>0?Math.min(Math.max(-r.top/run,0),1):0;lit();req()}
    size();addEventListener('scroll',prog,{passive:true});addEventListener('resize',function(){size();prog()});prog()});

  // hide broken photos
  d.querySelectorAll('img').forEach(function(i){i.addEventListener('error',function(){var p=i.closest('.gal button,.photo');if(p)p.style.display='none'})});
})();

// Demo view alerts: tells Flowxel when a lead looks at their demo, so Evan can call while it is open.
// Only runs on demo pages. Open any demo with ?me=1 once to stop counting your own views on that browser.
(function(){
  var w=window,d=document,l=location;
  var m=l.hostname==='demo.flowxel.com'?l.pathname.match(/^\/([a-z0-9-]+)/):((/(^|\.)flowxel\.com$/.test(l.hostname))?l.pathname.match(/^\/demo\/([a-z0-9-]+)/):null);
  if(!m||m[1]==='_')return;
  var slug=m[1],END='https://n8n-7dy6.srv2284570.hstgr.cloud/webhook/flowxel-demo-event';
  try{if(/[?&]me=1\b/.test(l.search))localStorage.setItem('fx_me','1');if(localStorage.getItem('fx_me'))return}catch(x){}
  function send(e){var b=new URLSearchParams({s:slug,e:e,u:l.href,t:String(Math.round(shown/1000))});
    try{if(!(navigator.sendBeacon&&navigator.sendBeacon(END,b)))fetch(END,{method:'POST',body:b,mode:'no-cors',keepalive:true}).catch(function(){})}catch(x){}}
  // A view counts once the page has been on screen for 6 seconds or they scroll, once per visit.
  var shown=0,last=d.visibilityState==='visible'?Date.now():0,sent=false,key='fx_v_'+slug;
  try{sent=!!sessionStorage.getItem(key)}catch(x){}
  function view(){if(sent)return;sent=true;try{sessionStorage.setItem(key,'1')}catch(x){}send('view')}
  var tick=setInterval(function(){if(d.visibilityState==='visible'){var n=Date.now();if(last)shown+=n-last;last=n}else last=0;
    if(shown>=6000){view();clearInterval(tick)}},1000);
  w.addEventListener('scroll',function s(){if(w.scrollY>300){if(shown>=1500)view();w.removeEventListener('scroll',s)}},{passive:true});
  // Clicks that show they are close to buying.
  d.addEventListener('click',function(ev){var a=ev.target.closest&&ev.target.closest('a,button');if(!a)return;var h=a.getAttribute('href')||'';
    if(/flowxel\.com\/pay/.test(h))send('pay_click');else if(/^tel:/.test(h))send('call_click');else if(/\/contact\/?$/.test(h)||a.closest('form'))send('quote_click')},true);
})();

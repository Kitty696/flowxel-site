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
  // Two short steps, like Luxe Cleaning's form: tap one of three jobs, then leave a name and phone number.
  d.querySelectorAll('form.wiz').forEach(function(f){
    var S=function(k){return f.querySelector('fieldset[data-s="'+k+'"]')},s1=S(1),old=S(2),s2=S(3),nx=f.querySelector('[data-next]'),bk=f.querySelector('[data-back]'),sb=f.querySelector('[type=submit]'),no=f.querySelector('.stepno');
    var opts=[].slice.call(s1.querySelectorAll('.opt')),more=null,mk=function(t,c,x){var e=d.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
    // start with nothing chosen: a job or a time the visitor never picked shouldn't be sent as their answer
    f.querySelectorAll('[name=j],[name=u]').forEach(function(r){r.checked=false});
    var urg=old.querySelector('.opts');urg.hidden=true;s2.appendChild(urg);
    var ds=mk('details','more-d');ds.appendChild(mk('summary','','Add a note (optional)'));old.querySelectorAll(':scope>label').forEach(function(l){ds.appendChild(l)});s2.appendChild(ds);old.remove();
    s2.dataset.s=2;f.classList.add('two-s');s1.querySelector('legend').tabIndex=s2.querySelector('legend').tabIndex=-1;
    var job=mk('p','job');s2.querySelector('legend').after(job);
    var open=function(){opts.forEach(function(o){o.hidden=false});if(more)more.remove()};
    if(opts.length>4){opts.slice(3).forEach(function(o){o.hidden=true});more=mk('button','else','Something else?');more.type='button';s1.appendChild(more);more.addEventListener('click',function(){open();opts[3].querySelector('input').focus()})}
    var got=function(){return f.querySelector('[name=j]:checked')};
    function go(k,quiet){var dir=k>+f.dataset.step?1:-1,g=got();f.dataset.step=k;s1.hidden=k!=1;s2.hidden=k!=2;bk.hidden=k==1;nx.hidden=k==2||!g;sb.hidden=k!=2;no.textContent='Step '+k+' of 2';job.textContent=g?g.value:'';
      if(quiet)return;var m=M(),cur=k==1?s1:s2;if(m)m.animate(cur,{opacity:[0,1],transform:['translateX('+(dir*24)+'px)','none']},{duration:.45,ease:EASE});
      cur.querySelector('legend').focus({preventScroll:true});if(f.getBoundingClientRect().top<0)f.scrollIntoView({block:'start'})}
    nx.addEventListener('click',function(){go(2)});
    bk.addEventListener('click',function(){go(1)});
    // a tap moves on by itself; arrow keys only choose, then Next or Enter moves on
    var tap=0;s1.addEventListener('pointerup',function(){tap=Date.now()});
    opts.forEach(function(o){o.querySelector('input').addEventListener('click',function(){if(Date.now()-tap<700)setTimeout(function(){go(2)},220);else nx.hidden=false})});
    // prefill from the home page's problem picker or booking card (?j=&d=&s=&u=)
    var q=new URLSearchParams(location.search);
    if(q.get('j')){var pick=function(n,v){var hit=null;f.querySelectorAll('[name='+n+']').forEach(function(r){if(r.value==v)hit=r});if(hit)hit.checked=true;return hit};
      var dj=q.get('d')||'';if(!pick('j',q.get('j'))){pick('j','Something else');dj=q.get('j')+(dj?': '+dj:'')}
      if(q.get('u'))pick('u',q.get('u'));['s','d'].forEach(function(n){var v=n=='d'?dj:q.get(n),el=f.querySelector('[name='+n+']');if(v&&el){el.value=v;ds.open=true}});
      if(got()&&opts.indexOf(got().closest('.opt'))>2)open();go(2,true)}
    else go(1,true);
    f.addEventListener('submit',function(e){e.preventDefault();if(f.dataset.step==1){if(got())go(2);return}var ok=true;
      ['n','p'].forEach(function(nm){var el=f.querySelector('[name='+nm+']');var bad=!el.value.trim()||(nm=='p'&&el.value.replace(/\D/g,'').length<8);
        el.classList.toggle('bad',bad);if(bad)ok=false});
      if(!ok)return;
      var fin=function(){f.classList.add('done');var m=M();if(m)m.animate(f.querySelectorAll('.ok h3,.ok p'),{opacity:[0,1],transform:['translateY(10px)','none']},{duration:.5,ease:EASE,delay:m.stagger(.08,{startDelay:.2})})};
      if(f.dataset.action){var b=new URLSearchParams(new FormData(f));b.set('site',f.dataset.site||'');b.set('page',location.href);
        // Only say it went once it has. If not, keep what they typed and give them the number.
        var bt=f.querySelector('[type=submit]'),er=f.querySelector('.qerr');if(bt)bt.disabled=true;if(er)er.remove();
        fetch(f.dataset.action,{method:'POST',body:b}).then(function(r){if(!r.ok)throw 0;fin()}).catch(function(){
          if(bt)bt.disabled=false;var t=d.querySelector('a[href^="tel:"]'),p=d.createElement('p');p.className='qerr';p.setAttribute('role','alert');p.style.cssText='margin:12px 0 0;font-weight:600;color:#B42318';
          p.textContent="That didn't send. Please try again shortly"+(t?', or call us on ':'.');if(t){var a=d.createElement('a');a.href=t.getAttribute('href');a.textContent=decodeURIComponent(a.getAttribute('href').slice(4));a.style.textDecoration='underline';p.appendChild(a);p.appendChild(d.createTextNode('.'))}
          if(bt&&bt.parentNode)bt.parentNode.insertBefore(p,bt.nextSibling);else f.appendChild(p)});return}
      else if(f.dataset.sms){var v=function(n){var el=f.querySelector('[name='+n+']:checked')||f.querySelector('[name='+n+']:not([type=radio])');return el?el.value:''};
        location.href='sms:'+f.dataset.sms+'?&body='+encodeURIComponent('Quote request: '+v('j')+(v('u')?' ('+v('u')+')':'')+(v('s')?', '+v('s'):'')+'. '+(v('d')?v('d')+' - ':'')+v('n')+' '+v('p'))}
      fin()});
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
    var imgs=[],cw=0,ch=0,raf=0,p=0,sp=0,k0=-2,tall=w.innerWidth<w.innerHeight*.9;
    // phones held upright get the sharp 540x960 centre crop in m/, wide screens the 1600x900 set
    function url(i){return src+(tall?'m/':'')+'f'+(i<9?'0':'')+(i+1)+'.webp'}
    function lit(){if(hd)hd.classList.toggle('lit',f.getBoundingClientRect().bottom<90)}
    if(still){f.classList.add('still');st.style.backgroundImage='url('+url(n-1)+')';lit();addEventListener('scroll',lit,{passive:true});return}
    f.classList.add('live');
    function load(i){if(imgs[i])return;var im=new Image();im.decoding='async';im.onload=function(){im.ok=1;req()};im.src=url(i);imgs[i]=im}
    var order=[0,n-1];[16,8,4,2,1].forEach(function(s){for(var i=0;i<n;i+=s)if(order.indexOf(i)<0)order.push(i)});
    var q=0;(function next(){var b=Math.min(q+(tall?4:6),order.length);for(;q<b;q++)load(order[q]);if(q<order.length)setTimeout(next,tall?140:90)})();
    var lw=0,lh=0;
    function size(){var r=cv.getBoundingClientRect();
      // phones show and hide the address bar while scrolling; ignore those small height changes so the canvas never blanks
      if(r.width===lw&&Math.abs(r.height-lh)<160&&cw)return;lw=r.width;lh=r.height;
      var dp=Math.min(w.devicePixelRatio||1,tall?2:1.75);cw=cv.width=Math.round(r.width*dp);ch=cv.height=Math.round(r.height*dp);
      cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';sp=-1;draw()}
    function cover(im,a){var s=Math.max(cw/im.naturalWidth,ch/im.naturalHeight)*1.02,iw=im.naturalWidth*s,ih=im.naturalHeight*s;
      cx.globalAlpha=a;cx.drawImage(im,(cw-iw)/2,(ch-ih)/2,iw,ih);cx.globalAlpha=1}
    function ok(i){return imgs[i]&&imgs[i].ok?imgs[i]:null}
    function near(i){for(var k=0;k<n;k++){if(ok(i-k))return ok(i-k);if(ok(i+k))return ok(i+k)}return null}
    function draw(){raf=0;sp=sp<0?p:sp+(p-sp)*.22;if(Math.abs(p-sp)<.0004)sp=p;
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


  // ---- v8: the whole page moves. Smooth scrolling, a moving services ticker, the video band opens out as it arrives,
  // inner page heroes play the trade's film, service rows show their photo under the pointer, photos drift inside
  // their frames, and pages fade between each other. All skipped with "reduce motion" or data saver. ----
  if(!still&&'IntersectionObserver' in w){
    var html=d.documentElement;html.classList.add('v8');
    var fx8=[],q8=false;function on8(fn){fx8.push(fn)}
    addEventListener('scroll',function(){if(!q8){q8=true;requestAnimationFrame(function(){q8=false;fx8.forEach(function(f){f()})})}},{passive:true});
    var clamp=function(x){return x<0?0:x>1?1:x};
    // services ticker: big serif names running across the page, faster while you scroll
    var names=[].map.call(d.querySelectorAll('.ft ul')[0]?d.querySelectorAll('.ft ul')[0].querySelectorAll('a'):[],function(a){return a.textContent.trim()}).filter(Boolean);
    var tickAfter=d.querySelector('.hero.after,.ph-hero');
    if(names.length&&tickAfter){var tk=d.createElement('div');tk.className='mq';tk.setAttribute('aria-hidden','true');
      var row=names.map(function(n){return '<span>'+n.replace(/[&<>]/g,'')+'</span><i></i>'}).join('');tk.innerHTML='<div class="mq-in">'+row+row+row+row+'</div>';
      tickAfter.parentNode.insertBefore(tk,tickAfter.nextSibling);
      var ti=tk.firstChild,tx=0,last=w.scrollY,boost=0,tw=0;
      var tvis=false,tr=0;function roll(){tr=0;if(!tvis)return;var y=w.scrollY;boost+=(Math.abs(y-last)*.25-boost)*.1;last=y;tw=tw||ti.scrollWidth/4;
        tx-=(.6+Math.min(boost,8));if(tw&&-tx>=tw)tx+=tw;ti.style.transform='translate3d('+tx.toFixed(1)+'px,0,0)';tr=requestAnimationFrame(roll)}
      new IntersectionObserver(function(es){tvis=es[0].isIntersecting;if(tvis&&!tr)tr=requestAnimationFrame(roll)}).observe(tk)}
    // inner page heroes: the trade's film loop behind the title, title rises word by word, everything eases away on scroll
    d.querySelectorAll('.ph-hero').forEach(function(sec){var v=sec.getAttribute('data-v'),h=sec.querySelector('h1');
      if(v){var vd=d.createElement('video');vd.className='bgv';vd.muted=true;vd.loop=true;vd.autoplay=true;vd.playsInline=true;vd.setAttribute('playsinline','');vd.setAttribute('aria-hidden','true');
        vd.src=v;vd.addEventListener('playing',function(){vd.classList.add('on')});sec.insertBefore(vd,sec.firstChild);var pp=vd.play();pp&&pp.catch&&pp.catch(function(){});sec.classList.add('vid')}
      if(h){var k=0;h.innerHTML=h.textContent.split(/\s+/).map(function(t){return '<span class="w"><span style="--i:'+(k++)+'">'+t.replace(/[&<>]/g,'')+'</span></span>'}).join(' ');h.classList.add('kin')}
      var bgs=sec.querySelector('.bg'),wr=sec.querySelector('.wrap');
      on8(function(){var r=sec.getBoundingClientRect();if(r.bottom<0)return;var pr=clamp(-r.top/r.height);
        if(wr){wr.style.transform='translateY('+(pr*-60).toFixed(1)+'px)';wr.style.opacity=(1-pr*1.2).toFixed(3)}
        if(bgs)bgs.style.transform='scale('+(1.06+pr*.1).toFixed(3)+') translateY('+(pr*12).toFixed(1)+'%)'})});
    // video band opens out from a rounded card to full width as it scrolls in; its line lights up word by word
    var band=d.querySelector('.band');
    if(band){var bq=band.querySelector('.band-q'),bw=[];
      if(bq){var k2=0;(function split(node){[].slice.call(node.childNodes).forEach(function(c){
        if(c.nodeType===3){var f=d.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(t){if(!t)return;if(/^\s+$/.test(t)){f.appendChild(d.createTextNode(t));return}
          var o=d.createElement('span');o.className='lw';o.textContent=t;bw.push(o);f.appendChild(o)});node.replaceChild(f,c)}else if(c.nodeType===1)split(c)})})(bq);bq.classList.remove('r');bq.classList.add('in')}
      var bv=band.querySelector('video');
      on8(function(){var r=band.getBoundingClientRect(),vh=w.innerHeight;if(r.top>vh||r.bottom<0)return;var pin=clamp((vh-r.top)/(vh*.9)),lt=clamp((vh*.85-r.top)/(r.height*.8));
        var ins=(1-pin)*Math.min(w.innerWidth*.08,110);band.style.clipPath='inset('+(ins*.7).toFixed(1)+'px '+ins.toFixed(1)+'px round '+((1-pin)*32).toFixed(1)+'px)';
        if(bv)bv.style.transform='scale('+(1.18-pin*.18).toFixed(3)+')';
        bw.forEach(function(o,i){o.classList.toggle('lit',lt>(i+.5)/(bw.length+1))})})}
    // photos drift inside their frames as the page moves
    var drift=[].slice.call(d.querySelectorAll('.st .ph,.gal button img'));
    if(drift.length&&fine)on8(function(){var vh=w.innerHeight;drift.forEach(function(el){var r=el.getBoundingClientRect();if(r.bottom<0||r.top>vh)return;
      el.style.setProperty('--dy',(((r.top+r.height/2)/vh-.5)*-26).toFixed(1)+'px')})});
    // steps light up one after another as the section passes
    d.querySelectorAll('.steps:not(.tl)').forEach(function(sg){var ss=sg.querySelectorAll('.step');
      on8(function(){var r=sg.getBoundingClientRect(),pr=clamp((w.innerHeight*.8-r.top)/(r.height+w.innerHeight*.2));
        [].forEach.call(ss,function(s,k){s.classList.toggle('on',pr>=(k+.5)/ss.length)})})});
    // service rows: the job's photo follows the pointer on desktop
    if(fine){var rows=d.querySelectorAll('.list a[data-img]');
      if(rows.length){var fl=d.createElement('div');fl.className='flimg';d.body.appendChild(fl);var fx=0,fy=0,gx=0,gy=0,live=false;
        var mr=0;function mv(){fx+=(gx-fx)*.18;fy+=(gy-fy)*.18;fl.style.transform='translate3d('+fx.toFixed(1)+'px,'+fy.toFixed(1)+'px,0) translate(-50%,-50%) rotate('+((gx-fx)*.04).toFixed(2)+'deg)';mr=(live||Math.abs(gx-fx)>.5)?requestAnimationFrame(mv):0}
        [].forEach.call(rows,function(a){a.addEventListener('pointerenter',function(e){fl.style.backgroundImage='url("'+a.getAttribute('data-img')+'")';if(!live){fx=gx=e.clientX;fy=gy=e.clientY}live=true;fl.classList.add('on')});
          a.addEventListener('pointerleave',function(){live=false;fl.classList.remove('on')})});
        addEventListener('pointermove',function(e){gx=e.clientX+190;gy=e.clientY-20;if(live&&!mr)mr=requestAnimationFrame(mv)})}}
    // free quote card: a slow light moves across it
    d.querySelectorAll('.cta').forEach(function(c){c.classList.add('aur')});
    // footer: the business name, huge, slides up into view
    var ft=d.querySelector('footer.ft .wrap'),bn=d.querySelector('.hd .brand>span:last-child');
    if(ft&&bn){var big=d.createElement('div');big.className='ftbig';big.setAttribute('aria-hidden','true');big.textContent=(bn.childNodes[0]||bn).textContent.trim();ft.appendChild(big);
      var fit=function(){big.style.fontSize='';var cs=parseFloat(getComputedStyle(big).fontSize),k=big.clientWidth/big.scrollWidth;if(k<1)big.style.fontSize=(cs*k*.96).toFixed(1)+'px'};fit();addEventListener('resize',fit);d.fonts&&d.fonts.ready.then(fit);
      on8(function(){var r=big.getBoundingClientRect();if(r.top>w.innerHeight)return;big.style.setProperty('--fp',clamp((w.innerHeight-r.top)/(r.height*2.2)).toFixed(3))})}
    fx8.forEach(function(f){f()});
  }


  // trade cursor (desktop): the normal pointer stays; the trade's tool rides just beside it and gets to work over anything clickable
  var cur=d.querySelector('i.cur');
  if(cur&&fine&&!reduce){d.documentElement.classList.add('has-cur');
    var cx2=0,cy2=0,gx2=0,gy2=0,seen=false,cr=0;
    function fol(){cx2+=(gx2-cx2)*.35;cy2+=(gy2-cy2)*.35;cur.style.transform='translate3d('+cx2.toFixed(1)+'px,'+cy2.toFixed(1)+'px,0)';cr=(Math.abs(gx2-cx2)+Math.abs(gy2-cy2)>.3)?requestAnimationFrame(fol):0}
    addEventListener('pointermove',function(e){if(e.pointerType!=='mouse')return;gx2=e.clientX+22;gy2=e.clientY+24;
      if(!seen){seen=true;cx2=gx2;cy2=gy2;cur.classList.add('on')}
      var t=e.target,hot=t.closest&&t.closest('a,button,label,summary,.opt,[role=button]'),typ=t.closest&&t.closest('input,textarea,select,iframe,form');
      cur.classList.toggle('hot',!!hot);cur.classList.toggle('off',!!typ);if(!cr)cr=requestAnimationFrame(fol)},{passive:true});
    d.addEventListener('pointerleave',function(){cur.classList.remove('on');seen=false})}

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

// For people using a keyboard or a screen reader: a link that jumps past the menu. And on demos (not customers' own sites),
// a link to Flowxel's privacy page, because Flowxel runs the demo and counts when it is opened.
// A map that waits for a press (UK sites) loads here too. Added by script so every demo already built gets it.
(function(){
  var d=document,m=d.querySelector('main');
  if(m&&!d.querySelector('.skip')){
    if(!m.id)m.id='main';
    m.tabIndex=-1;
    var s=d.createElement('a');s.className='skip';s.href='#'+m.id;s.textContent='Skip to content';
    s.addEventListener('click',function(){m.focus()});
    d.body.insertBefore(s,d.body.firstChild);
  }
  var by=[].filter.call(d.querySelectorAll('.ft .base span'),function(x){return /^Preview by/.test(x.textContent.trim())})[0];
  if(by){
    var link=function(t){var a=d.createElement('a');a.href='https://flowxel.com/privacy';a.textContent=t;a.style.textDecoration='underline';return a};
    by.appendChild(d.createTextNode(' '));by.appendChild(link('Privacy'));
    d.querySelectorAll('form.qf .note').forEach(function(n){n.appendChild(d.createTextNode(' '));n.appendChild(link('How Flowxel handles details'))});
  }
  d.querySelectorAll('.mapb').forEach(function(b){b.addEventListener('click',function(){
    var f=d.createElement('iframe');f.title='Map';f.src=b.getAttribute('data-map');f.style.cssText='width:100%;min-height:280px;border:0';b.replaceWith(f)})});
})();

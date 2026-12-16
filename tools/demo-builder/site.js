(function(){
  var d=document,w=window,h=d.querySelector('.hd'),reduce=w.matchMedia('(prefers-reduced-motion: reduce)').matches,fine=w.matchMedia('(pointer: fine)').matches;
  var b=d.querySelector('.burger'),n=d.querySelector('.nav');
  b&&b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)});

  // kinetic headline: split hero h1 into words, keep <em> colour
  var h1=d.querySelector('.hero h1');
  if(h1&&!reduce){var i=0;
    (function split(node){[].slice.call(node.childNodes).forEach(function(c){
      if(c.nodeType===3){var f=d.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(t){
        if(!t)return; if(/^\s+$/.test(t)){f.appendChild(d.createTextNode(t));return}
        var o=d.createElement('span');o.className='w';var s=d.createElement('span');s.style.setProperty('--i',i++);s.textContent=t;o.appendChild(s);f.appendChild(o)});
        node.replaceChild(f,c)}else if(c.nodeType===1)split(c)})})(h1)}

  // reveal on scroll
  if('IntersectionObserver' in w){d.documentElement.classList.add('rv-on');
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
    d.querySelectorAll('.r').forEach(function(el){io.observe(el)})}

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
    function go(k){f.dataset.step=k;[].forEach.call(sets,function(s){s.hidden=s.dataset.s!=k});bk.hidden=k==1;nx.hidden=k==3;sb.hidden=k!=3;no.textContent=k;
      var first=f.querySelector('fieldset[data-s="'+k+'"] input');first&&k>1&&first.focus({preventScroll:true})}
    nx.addEventListener('click',function(){go(+f.dataset.step+1)});
    bk.addEventListener('click',function(){go(+f.dataset.step-1)});
    f.querySelectorAll('.opt input').forEach(function(r){r.addEventListener('change',function(){if(f.dataset.step==1)setTimeout(function(){go(2)},220)})});
    f.addEventListener('submit',function(e){e.preventDefault();var ok=true;
      ['n','p'].forEach(function(nm){var el=f.querySelector('[name='+nm+']');var bad=!el.value.trim()||(nm=='p'&&el.value.replace(/\D/g,'').length<8);
        el.classList.toggle('bad',bad);if(bad)ok=false});
      if(!ok)return;
      if(f.dataset.action){var b=new URLSearchParams(new FormData(f));b.set('site',f.dataset.site||'');b.set('page',location.href);
        try{fetch(f.dataset.action,{method:'POST',mode:'no-cors',body:b}).catch(function(){})}catch(x){}}
      else if(f.dataset.sms){var v=function(n){var el=f.querySelector('[name='+n+']:checked')||f.querySelector('[name='+n+']');return el?el.value:''};
        location.href='sms:'+f.dataset.sms+'?&body='+encodeURIComponent('Quote request: '+v('j')+' ('+v('u')+'), '+v('s')+'. '+v('d')+' - '+v('n')+' '+v('p'))}
      f.classList.add('done')});
  });

  // hide broken photos
  d.querySelectorAll('img').forEach(function(i){i.addEventListener('error',function(){var p=i.closest('.gal button,.photo');if(p)p.style.display='none'})});
})();

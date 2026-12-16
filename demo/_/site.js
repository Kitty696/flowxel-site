(function(){
  var d=document,h=d.querySelector('.hd');
  addEventListener('scroll',function(){h&&h.classList.toggle('s',scrollY>8)},{passive:true});
  var b=d.querySelector('.burger'),n=d.querySelector('.nav');
  b&&b.addEventListener('click',function(){var o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)});
  // reveal on scroll
  if('IntersectionObserver' in window){d.documentElement.classList.add('rv-on');
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
    d.querySelectorAll('.r').forEach(function(el){io.observe(el)});}
  // count up
  d.querySelectorAll('[data-count]').forEach(function(el){var t=parseFloat(el.dataset.count),dec=(el.dataset.count.split('.')[1]||'').length,s=null;
    function f(ts){if(!s)s=ts;var p=Math.min((ts-s)/1400,1),e=1-Math.pow(1-p,3);el.textContent=(t*e).toFixed(dec);if(p<1)requestAnimationFrame(f)}
    var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){requestAnimationFrame(f);o.disconnect()}});o.observe(el)});
  // lightbox
  var lb=d.querySelector('.lb');
  d.querySelectorAll('.gal button').forEach(function(x){x.addEventListener('click',function(){lb.querySelector('img').src=x.dataset.full;lb.classList.add('on')})});
  lb&&lb.addEventListener('click',function(){lb.classList.remove('on')});
  // demo quote form
  d.querySelectorAll('form.qf').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();f.classList.add('done')})});
  // hide broken photos
  d.querySelectorAll('img').forEach(function(i){i.addEventListener('error',function(){var p=i.closest('.gal button,.photo');if(p)p.style.display='none'})});
})();

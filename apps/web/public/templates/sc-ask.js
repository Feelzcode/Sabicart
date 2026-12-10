/* KobaCart: "Ask the seller" WhatsApp links for buyers.
   Opens the buyer's own WhatsApp with a message already written to the seller.
   Free for everyone: no WhatsApp API, nothing charged to KobaCart or the seller. */
(function(){
  var NUM=(window.SC_WA||'2348160486223').replace(/\D/g,'');
  var store=(document.querySelector('meta[property="og:site_name"]')||{}).content||document.title.split(/\s[–|-]\s/)[0].trim();
  var vis=function(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(el).visibility!='hidden'};
  /* The product the buyer is looking at: an open product sheet first, then a product page heading. */
  function product(){
    var sel='[aria-modal="true"] h1,[aria-modal="true"] h2,[role="dialog"] h1,[role="dialog"] h2,dialog[open] h1,dialog[open] h2,.sheet.on h2,.sheet.on h3,.on .pn,.qv h2,.pdp h1,.pdp h2,[class*="prod"] h1,[class*="pd"] h1';
    var c=[].slice.call(document.querySelectorAll(sel)).filter(vis);
    var t=c.length?c[0].textContent.trim():'';
    if(!t&&/#p-|\/p\//.test(location.href)){var h=[].slice.call(document.querySelectorAll('main h1,h1')).filter(vis);if(h.length&&h[0].textContent.trim()!=store)t=h[0].textContent.trim()}
    if(/^(your )?(bag|cart|basket|checkout|order)/i.test(t))t='';
    return t.length>2&&t.length<90?t:'';
  }
  function orderRef(){var m=(document.body.innerText||'').match(/\b[A-Z]{2,4}-\d{3,6}\b/);return m?m[0]:''}
  function go(text){var a=document.createElement('a');a.href='https://wa.me/'+NUM+'?text='+encodeURIComponent(text);a.target='_blank';a.rel='noopener';window.__scaLast=a.href;document.body.appendChild(a);a.click();a.remove()}
  var css=document.createElement('style');
  css.textContent='.sca{position:fixed;left:16px;bottom:22px;z-index:2147483000;font:600 14px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}'+
   '.sca>button{display:flex;align-items:center;gap:8px;border:0;border-radius:999px;background:#25D366;color:#fff;padding:11px 16px 11px 12px;box-shadow:0 8px 22px rgba(0,0,0,.18);cursor:pointer;font:inherit}'+
   '.sca>button svg{width:20px;height:20px}'+
   '.sca .scm{position:absolute;left:0;bottom:54px;width:270px;background:#fff;color:#111;border-radius:16px;box-shadow:0 18px 44px rgba(0,0,0,.22);padding:8px;display:none}'+
   '.sca.on .scm{display:block}.sca .scm b{display:block;padding:8px 10px 6px;font-size:13px;color:#555;font-weight:600}'+
   '.sca .scm button{display:block;width:100%;text-align:left;border:0;background:none;padding:11px 10px;border-radius:10px;font:600 14.5px/1.3 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;cursor:pointer}'+
   '.sca .scm button small{display:block;font-weight:500;color:#666;font-size:12.5px;margin-top:2px}.sca .scm button:hover{background:#F2F4F7}'+
   '.sca-in{display:block;width:100%;margin:12px 0 4px;border:0;background:none;color:#128C4A;font:700 14px/1.3 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:8px}'+
   '@media(max-width:700px){.sca{bottom:88px;left:12px}.sca>button span{display:none}.sca>button{padding:12px}}';
  document.head.appendChild(css);
  var w=document.createElement('div');w.className='sca';
  w.innerHTML='<button type="button" aria-haspopup="true" aria-expanded="false" aria-label="Ask the seller on WhatsApp"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.2-.7-2.7-1.1-4.4-3.8-4.5-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9.9-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg><span>Ask the seller</span></button>'+
   '<div class="scm" role="menu"><b>Message '+store.replace(/</g,'&lt;')+' on WhatsApp</b>'+
   '<button type="button" role="menuitem" data-sca="p">Ask about a product<small>Size, colour, stock or delivery</small></button>'+
   '<button type="button" role="menuitem" data-sca="o">A question about my order<small>Where it is, changes, returns</small></button>'+
   '<button type="button" role="menuitem" data-sca="t">I’ve paid by bank transfer<small>Send your receipt to the seller</small></button>'+
   '<button type="button" role="menuitem" data-sca="x">Something else</button></div>';
  document.body.appendChild(w);
  var tg=w.firstChild;
  /* Templates with their own chat button (Ìmọ́lẹ̀ Resort) keep it: it opens this menu instead. */
  var ex=document.querySelector('a.chat[href*="wa.me"]');
  if(ex){tg.style.display='none';w.style.left='auto';w.style.right='16px';w.querySelector('.scm').style.left='auto';w.querySelector('.scm').style.right='0';
    ex.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();var on=!w.classList.contains('on');w.classList.toggle('on',on)})}
  function shut(){w.classList.remove('on');tg.setAttribute('aria-expanded','false')}
  tg.addEventListener('click',function(e){e.stopPropagation();var on=!w.classList.contains('on');w.classList.toggle('on',on);tg.setAttribute('aria-expanded',on)});
  document.addEventListener('click',function(e){if(!w.contains(e.target))shut()});
  document.addEventListener('keydown',function(e){if(e.key=='Escape')shut()});

  /* When a product sheet is open, the floating button would cover its buttons:
     hide it and put an "ask about this" link inside the sheet instead. */
  function sheet(){var c=[].slice.call(document.querySelectorAll('[aria-modal="true"],[role="dialog"],dialog[open],.sheet.on,.qv.on')).filter(vis);
    for(var i=0;i<c.length;i++){var tx=c[i].innerText||'';if(/add to (bag|cart)|buy now|quick buy|pay ₦|order now/i.test(tx)&&!/^\s*(your )?(bag|cart|basket|checkout)/i.test(tx))return c[i]}return null}
  setInterval(function(){var sh=sheet();w.style.display=sh&&!ex?'none':'';if(!sh)return;var p=product();if(!p||sh.querySelector('.sca-in'))return;
    var a=document.createElement('button');a.type='button';a.className='sca-in';a.textContent='Ask the seller about this on WhatsApp';
    a.addEventListener('click',function(e){e.stopPropagation();go('Hi '+store+', I have a question about '+(product()||p)+'.\n'+location.href)});sh.appendChild(a)},600);
  w.querySelector('.scm').addEventListener('click',function(e){var b=e.target.closest('[data-sca]');if(!b)return;var k=b.getAttribute("data-sca"),p=product(),o=orderRef(),hi='Hi '+store+', ';
    go(k=='p'?(p?hi+'I have a question about '+p+'.\n'+location.href:hi+'I have a question about one of your products.'):
         k=='o'?hi+'I have a question about my order'+(o?' '+o:' (order number: )')+'.':
         k=='t'?hi+'I’ve paid by bank transfer for my order'+(o?' '+o:'')+'. I’ll send the receipt here.':hi);
    shut()});
})();

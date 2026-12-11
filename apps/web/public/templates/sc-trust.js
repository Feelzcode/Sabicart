/* KobaCart: verified reviews and the Trusted seller badge on every store template.
   Only real data from KobaCart: reviews come from buyers whose order was delivered. */
(function(){
  var T=window.SC_TRUST;if(!T||!(T.count||T.trusted))return;
  var APP=(window.SC_APP||'https://www.kobacart.com').replace(/\/$/,'');
  var e=function(s){return String(s||'').replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})};
  var st=function(n){return'<span class="sct-s" aria-label="'+n+' out of 5 stars">'+'★★★★★'.slice(0,n)+'<i>'+'★★★★★'.slice(0,5-n)+'</i></span>'};
  var css=document.createElement('style');
  css.textContent='.sct{max-width:1100px;margin:40px auto;padding:0 20px;font:15px/1.5 inherit;color:inherit}'+
   '.sct h2{font-size:24px;margin:0 0 6px}.sct-top{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-bottom:16px}'+
   '.sct-big{font-size:28px;font-weight:800}.sct-s{color:#F5A524;letter-spacing:1px}.sct-s i{color:#CBD2DC;font-style:normal}'+
   '.sct-b{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:5px 11px;font-size:13px;font-weight:700;background:#E8F7EF;color:#0B6B3A}'+
   '.sct-b.n{background:#EEF2F7;color:#1F2A37}.sct ul{list-style:none;margin:0;padding:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}'+
   '.sct li{border:1px solid rgba(128,128,128,.28);border-radius:14px;padding:14px;background:rgba(128,128,128,.07)}.sct li small{display:block;opacity:.65;font-size:12.5px}'+
   '.sct li p{margin:8px 0 0}.sct-r{margin-top:10px;padding:10px;border-radius:10px;background:rgba(128,128,128,.12);font-size:14px}'+
   '.sct-more{margin-top:14px;border:1px solid currentColor;background:none;color:inherit;border-radius:999px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer}'+
   '.sct-f{margin-top:14px;font-size:13px;opacity:.7}.sct-f a{color:inherit}';
  document.head.appendChild(css);
  var sec=document.createElement('section');sec.className='sct';sec.id='reviews';sec.setAttribute('aria-label','Reviews');
  var show=4;
  function draw(){
    var rv=T.reviews||[];
    sec.innerHTML='<h2>Reviews</h2><div class="sct-top">'+
      (T.rating?'<span class="sct-big">'+T.rating.toFixed(1)+'</span>'+st(Math.round(T.rating)):'')+
      (T.count?'<span>'+T.count+' verified review'+(T.count==1?'':'s')+'</span>':'')+
      (T.trusted?'<span class="sct-b" title="Earned from completed orders, reviews and few complaints, checked by KobaCart">★ Trusted seller</span>':'')+
      (T.completed>=5?'<span class="sct-b n">'+T.completed+' orders delivered</span>':'')+'</div>'+
      (rv.length?'<ul>'+rv.slice(0,show).map(function(r){return'<li>'+st(r.stars)+'<b> '+e(r.who)+'</b><small>'+e(r.date)+(r.product?' · '+e(r.product):'')+' · Verified purchase</small>'+(r.text?'<p>'+e(r.text)+'</p>':'')+(r.reply?'<div class="sct-r"><b>Seller’s reply</b><br>'+e(r.reply)+'</div>':'')+'</li>'}).join('')+'</ul>':'')+
      (rv.length>show?'<button type="button" class="sct-more">Show more reviews</button>':'')+
      '<p class="sct-f">Only buyers with a delivered order can review. <a href="'+APP+'/legal#reviews" target="_blank" rel="noopener">How reviews work</a></p>';
    var m=sec.querySelector('.sct-more');if(m)m.onclick=function(){show+=8;draw()};
  }
  draw();
  var f=document.querySelector('footer');
  if(f&&f.parentNode)f.parentNode.insertBefore(sec,f);else document.body.appendChild(sec);
})();

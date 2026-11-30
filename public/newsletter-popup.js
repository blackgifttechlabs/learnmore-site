(function(){
'use strict';
if(window.__ltNP||/\/admin/i.test(location.pathname))return;window.__ltNP=1;
var DELAY=5*60*1000,SK='lt_np_start',DK='lt_np_done';
function rd(s,k){try{return s.getItem(k);}catch(e){return null;}}
function wr(s,k,v){try{s.setItem(k,v);}catch(e){}}
function snoozed(){return Number(rd(localStorage,DK)||0)>Date.now();}
if(snoozed())return;
var start=Number(rd(sessionStorage,SK)||0);
if(!start){start=Date.now();wr(sessionStorage,SK,String(start));}
setTimeout(show,Math.max(0,DELAY-(Date.now()-start)));
function show(){
  if(snoozed()||document.getElementById('lt-np'))return;
  var css=document.createElement('style');
  css.textContent='#lt-np{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(8,17,27,.6);padding:16px;font-family:Inter,system-ui,sans-serif}#lt-np .lt-np-box{position:relative;width:100%;max-width:420px;background:#fff;color:#0f172a;border-radius:14px;padding:28px 24px 22px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.35)}#lt-np h2{margin:0 0 8px;font-size:1.4rem}#lt-np p{margin:0 0 16px;font-size:.92rem;line-height:1.5;color:#475569}#lt-np .lt-np-x{position:absolute;top:8px;right:12px;border:0;background:none;font-size:1.7rem;line-height:1;color:#64748b;cursor:pointer}#lt-np form{display:flex;gap:8px;flex-wrap:wrap}#lt-np input{flex:1 1 180px;min-width:0;padding:12px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px}#lt-np form button{flex:0 0 auto;padding:12px 18px;border:0;border-radius:8px;background:#2563eb;color:#fff;font-weight:700;font-size:.95rem;cursor:pointer}#lt-np form button:disabled{opacity:.6}#lt-np .lt-np-s{margin:12px 0 0;min-height:1.2em;font-size:.85rem}';
  document.head.appendChild(css);
  var o=document.createElement('div');o.id='lt-np';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-labelledby','lt-np-t');
  o.innerHTML='<div class="lt-np-box"><button type="button" class="lt-np-x" aria-label="Close">&times;</button><h2 id="lt-np-t">Stay in the loop</h2><p>Sign up for the latest deals, product news and more from LEARNOTECH.</p><form novalidate><input type="email" placeholder="Enter your email here" aria-label="Email address" required autocomplete="email"><button type="submit">Sign me up!</button></form><p class="lt-np-s" aria-live="polite"></p></div>';
  document.body.appendChild(o);
  var inp=o.querySelector('input'),btn=o.querySelector('form button'),msg=o.querySelector('.lt-np-s');
  function close(days){wr(localStorage,DK,String(Date.now()+days*864e5));o.remove();css.remove();}
  o.querySelector('.lt-np-x').addEventListener('click',function(){close(7);});
  o.addEventListener('click',function(e){if(e.target===o)close(7);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&document.getElementById('lt-np'))close(7);});
  o.querySelector('form').addEventListener('submit',function(e){
    e.preventDefault();var email=inp.value.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){msg.style.color='#b91c1c';msg.textContent='Enter a valid email address.';return;}
    btn.disabled=true;msg.style.color='#475569';msg.textContent='Signing you up\u2026';
    fetch('/api/newsletter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email,source:'popup'})})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(d){return {ok:r.ok,d:d};});})
      .then(function(x){if(x.ok){msg.style.color='#15803d';msg.textContent=x.d.message||'You are subscribed.';setTimeout(function(){close(365);},1800);}else{btn.disabled=false;msg.style.color='#b91c1c';msg.textContent=x.d.detail||'Something went wrong. Please try again.';}})
      .catch(function(){btn.disabled=false;msg.style.color='#b91c1c';msg.textContent='Network error. Please try again.';});
  });
  setTimeout(function(){inp.focus();},100);
}
})();
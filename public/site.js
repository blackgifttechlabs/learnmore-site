(function(){
window.ltFetchContent=function(apiPath,staticPath,options){
options=options||{};
if(staticPath.charAt(0)!=='/')staticPath='/'+staticPath;
return fetch(apiPath,Object.assign({},options,{cache:'no-store'})).then(function(r){
if(r.ok)return r;
if(r.status===404)return fetch(staticPath,options);
throw new Error('Content request failed ('+r.status+').');
}).catch(function(e){if(e instanceof TypeError)return fetch(staticPath,options);throw e;});
};
var h='';
try{var x=new XMLHttpRequest();x.open('GET','header.html',false);x.send();if(x.status===200)h=x.responseText}catch(e){}
if(!h)return;
document.write(h);
var p=location.pathname.split('/').pop()||'index.html';
var s=document.createElement('style');
s.textContent='#site-header .nav>a[aria-current="page"]{color:#0057b8;border-bottom-color:#0057b8}';
document.head.appendChild(s);
document.addEventListener('DOMContentLoaded',function(){
document.querySelectorAll('#site-header .nav > a').forEach(function(a){
if((a.getAttribute('href')||'').split('#')[0]===p)a.setAttribute('aria-current','page')})});
})();
;(function(){try{var p=location.pathname;if(p.indexOf('/admin')===0)return;
var id=(Math.random().toString(36).slice(2,10)+Date.now().toString(36)).replace(/[^a-z0-9]/g,'');
var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){}
var vid='';try{vid=localStorage.getItem('lt_vid')||'';if(!/^[a-z0-9]{12,32}$/.test(vid)){vid=(Math.random().toString(36).slice(2,12)+Date.now().toString(36)+Math.random().toString(36).slice(2,8)).replace(/[^a-z0-9]/g,'').slice(0,32);localStorage.setItem('lt_vid',vid);}}catch(e){vid='';}var q='/api/track?p='+encodeURIComponent(p)+'&vid='+vid+'&r='+encodeURIComponent(document.referrer||'')+'&pv='+id+'&w='+screen.width+'&h='+screen.height+'&l='+encodeURIComponent(navigator.language||'')+'&tz='+encodeURIComponent(tz)+'&q='+encodeURIComponent((location.search||'').slice(0,300));
fetch(q,{keepalive:true,credentials:'omit'}).catch(function(){});
var vis=0,t0=document.hidden?0:Date.now(),sent=0;
function stop(){if(t0){vis+=Date.now()-t0;t0=0;}}
function send(){stop();var s=Math.round(vis/1000);if(s<1||s===sent)return;sent=s;fetch('/api/track?e=dur&pv='+id+'&s='+Math.min(s,3600),{keepalive:true,credentials:'omit'}).catch(function(){});}
document.addEventListener('visibilitychange',function(){if(document.hidden)send();else if(!t0)t0=Date.now();});
window.addEventListener('pagehide',send);
}catch(e){}})();
;(function(){try{
if(location.pathname.indexOf('/admin')===0)return;
try{if(localStorage.getItem('lt_cookies')==='1')return;}catch(e){}
function init(){
if(document.getElementById('cookie-bar'))return;
var s=document.createElement('style');
s.textContent='#cookie-bar{position:fixed;left:0;right:0;bottom:0;z-index:99999;transform:translateY(110%);transition:transform 2.4s cubic-bezier(.22,.61,.36,1);background:#1c1b1d;color:#fff;box-shadow:0 -4px 20px rgba(0,0,0,.35);font-family:inherit}#cookie-bar.ck-show{transform:translateY(0)}@media(prefers-reduced-motion:reduce){#cookie-bar{transition:none}}#cookie-bar .ck-in{max-width:1200px;margin:0 auto;padding:18px 24px;display:flex;align-items:center;justify-content:space-between;gap:24px}#cookie-bar .ck-t{font-size:1.1rem;margin-bottom:6px}#cookie-bar p{margin:0;font-size:.88rem;line-height:1.5;color:#e5e5e5}#cookie-bar a{color:#fff;text-decoration:underline}#cookie-bar .ck-b{flex-shrink:0;border:0;background:#2563eb;color:#fff;padding:11px 26px;border-radius:6px;font-size:.9rem;cursor:pointer;font-family:inherit}#cookie-bar .ck-b:hover{background:#1d4ed8}@media(max-width:640px){#cookie-bar .ck-in{flex-direction:column;align-items:stretch;gap:14px;padding:16px}#cookie-bar .ck-b{width:100%}}';
document.head.appendChild(s);
var b=document.createElement('div');b.id='cookie-bar';b.setAttribute('role','dialog');b.setAttribute('aria-label','Cookie Policy');
b.innerHTML='<div class="ck-in"><div class="ck-tx"><div class="ck-t">Cookie Policy</div><p>This website uses cookies to make sure you get the best experience possible.</p></div><button type="button" class="ck-b">Accept cookies</button></div>';
b.querySelector('.ck-b').addEventListener('click',function(){try{localStorage.setItem('lt_cookies','1');}catch(e){}b.classList.remove("ck-show");setTimeout(function(){if(b.parentNode)b.parentNode.removeChild(b);},2400);});
document.body.appendChild(b);void b.offsetWidth;setTimeout(function(){b.classList.add("ck-show");},500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
}catch(e){}})();
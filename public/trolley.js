(function(){
'use strict';
if(window.__ltTrolley||location.pathname.indexOf('/admin')===0)return;window.__ltTrolley=1;
var WA='263783060943',KEY='lt_trolley',cart=[],prods={},ALL=[],cat='All';
var onAcc=/accessories/i.test(location.pathname),onHome=location.pathname==="/"||/\/index\.html$/i.test(location.pathname),limit=onAcc?0:8;
try{cart=JSON.parse(localStorage.getItem(KEY)||'[]')||[];}catch(e){cart=[];}
if(!Array.isArray(cart))cart=[];
function save(){try{localStorage.setItem(KEY,JSON.stringify(cart));}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function img(u){u=String(u||'').trim();if(!u)return '';return (/^(https?:)?\/\//i.test(u)||u.charAt(0)==='/')?u:'/'+u;}
function pr(x){var n=Number(x.price);return (x.price!==null&&x.price!==undefined&&x.price!==''&&isFinite(n)&&n>=0)?n:null;}
function money(n,c){return (c?c+' ':'')+Number(n).toFixed(2);}
var css=[
'#tr-shop{background:#0f172a;color:#fff;padding:26px 16px}',
'.tr-in{max-width:1100px;margin:0 auto}',
'.tr-hd{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px}',
'.tr-hd h2{margin:0;font-size:1.5rem;line-height:1.1;font-weight:700;color:#fff}',
'.tr-hd p{margin:4px 0 0;font-size:.7rem;color:#94a3b8}',
'.tr-all{font-size:.72rem;font-weight:700;color:#3b82f6;text-decoration:none}.tr-all:hover{color:#60a5fa}',
'.tr-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}',
'.tr-chip{border:1px solid #334155;background:transparent;color:#cbd5e1;padding:5px 12px;border-radius:999px;font-size:.7rem;font-weight:600;cursor:pointer;font-family:inherit}',
'.tr-chip.on{background:#2563eb;border-color:#2563eb;color:#fff}',
'.tr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
'.tr-card{display:flex;flex-direction:column;gap:6px;background:#1e293b;border-radius:8px;padding:10px}',
'.tr-im{aspect-ratio:1/1;background:#0f172a;border-radius:6px;overflow:hidden}',
'.tr-im img{width:100%;height:100%;object-fit:cover;display:block}',
'.tr-nm{font-size:.74rem;font-weight:600;line-height:1.3;min-height:2.6em;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;color:#fff}',
'.tr-pr{font-size:.72rem;color:#e2e8f0}.tr-pr s{color:#64748b;margin-left:4px}.tr-ask{color:#94a3b8}',
'.tr-add{border:0;background:#2563eb;color:#fff;padding:7px 8px;border-radius:6px;font-size:.7rem;font-weight:700;cursor:pointer;margin-top:auto;font-family:inherit}',
'.tr-add:hover{background:#1d4ed8}.tr-add.ok{background:#16a34a}',
'.tr-note{font-size:.76rem;color:#94a3b8;margin:0}',
'#tr-fab{position:fixed;right:16px;bottom:84px;z-index:99990;width:48px;height:48px;border-radius:50%;border:0;background:#2563eb;color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;transition:opacity .2s ease,transform .2s ease}',
'#tr-fab:hover{background:#1d4ed8}#tr-fab svg{width:22px;height:22px}',
'#tr-cnt{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#fff;color:#0f172a;font-size:.65rem;font-weight:700;display:flex;align-items:center;justify-content:center;box-sizing:border-box}',
'#tr-ov{position:fixed;inset:0;z-index:99991;background:rgba(0,0,0,.5);opacity:0;pointer-events:none;transition:opacity .25s}',
'#tr-ov.on{opacity:1;pointer-events:auto}',
'#tr-dr{position:fixed;top:0;right:0;bottom:0;z-index:99992;width:min(380px,100%);background:#0f172a;color:#fff;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .3s ease}',
'#tr-dr.on{transform:none}',
'.tr-dh{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid #1e293b;font-size:.9rem}',
'.tr-dh button{border:0;background:transparent;color:#cbd5e1;font-size:1.4rem;line-height:1;cursor:pointer}',
'#tr-ls{flex:1;overflow-y:auto;padding:8px 16px}',
'.tr-li{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid #1e293b}',
'.tr-th{flex-shrink:0;width:54px;height:54px;background:#1e293b;border-radius:6px;overflow:hidden}',
'.tr-th img{width:100%;height:100%;object-fit:cover;display:block}',
'.tr-in2{flex:1;min-width:0}',
'.tr-ln{font-size:.76rem;font-weight:600;line-height:1.3;color:#fff}',
'.tr-lp{font-size:.7rem;color:#94a3b8;margin:2px 0 6px}',
'.tr-qt{display:flex;align-items:center;gap:8px;font-size:.74rem}',
'.tr-qt button{width:24px;height:24px;border:1px solid #334155;background:#1e293b;color:#fff;border-radius:4px;cursor:pointer;font-size:.9rem;line-height:1}',
'.tr-qt .tr-rm{width:auto;height:auto;border:0;background:transparent;color:#94a3b8;font-size:.68rem;margin-left:auto;text-decoration:underline}',
'.tr-df{padding:14px 16px;border-top:1px solid #1e293b;display:flex;flex-direction:column;gap:10px}',
'.tr-tt{display:flex;justify-content:space-between;font-size:.84rem}',
'.tr-send{display:block;text-align:center;background:#16a34a;color:#fff;padding:11px;border-radius:6px;font-size:.78rem;font-weight:700;text-decoration:none}',
'.tr-send:hover{background:#15803d}.tr-send.off{opacity:.4;pointer-events:none}',
'#tr-clr{border:0;background:transparent;color:#94a3b8;font-size:.7rem;text-decoration:underline;cursor:pointer;font-family:inherit}',
'.tr-empty{padding:30px 0;text-align:center;font-size:.76rem;color:#94a3b8}',
'#tr-fab.lt-footer-visible{opacity:0;pointer-events:none;transform:translateY(12px)}',
'.site-footer{scroll-margin-bottom:64px}',
' @media(max-width:900px){#tr-shop{padding:22px 12px}.tr-grid{grid-template-columns:repeat(2,1fr)}}'
].join('');
function priceHtml(x){var n=pr(x);if(n===null)return '<span class="tr-ask">Ask for price</span>';var o=Number(x.old_price),h='<b>'+esc(money(n,x.currency))+'</b>';if(isFinite(o)&&o>n&&n>0)h+='<s>'+esc(money(o,x.currency))+'</s>';return h;}
function card(x){var u=img(x.image_url);return '<div class="tr-card"><div class="tr-im">'+(u?'<img src="'+esc(u)+'" alt="'+esc(x.name)+'" loading="lazy">':'')+'</div><div class="tr-nm">'+esc(x.name)+'</div><div class="tr-pr">'+priceHtml(x)+'</div><button type="button" class="tr-add" data-id="'+esc(x.id)+'">Add to trolley</button></div>';}
function grid(){var g=document.getElementById('tr-grid');if(!g)return;var list=ALL.filter(function(x){return cat==='All'||x.category===cat;});if(limit)list=list.slice(0,limit);g.innerHTML=list.length?list.map(card).join(''):'<p class="tr-note">No products to show yet.</p>';}
function chips(){var c=document.getElementById('tr-chips');if(!c)return;var seen={},cs=['All'];ALL.forEach(function(x){var k=String(x.category||'').trim();if(k&&!seen[k]){seen[k]=1;cs.push(k);}});if(cs.length<3){c.innerHTML='';return;}c.innerHTML=cs.map(function(k){return '<button type="button" class="tr-chip'+(k===cat?' on':'')+'" data-cat="'+esc(k)+'">'+esc(k)+'</button>';}).join('');}
function draw(){var c=0,tot={},unp=0,h='',m='Hello LEARNOTECH, I would like to order:\n';
cart.forEach(function(it,i){c+=it.q;if(it.price===null)unp++;else tot[it.cur]=(tot[it.cur]||0)+it.price*it.q;
h+='<div class="tr-li"><div class="tr-th">'+(it.img?'<img src="'+esc(it.img)+'" alt="">':'')+'</div><div class="tr-in2"><div class="tr-ln">'+esc(it.name)+'</div><div class="tr-lp">'+(it.price===null?'Ask for price':esc(money(it.price,it.cur)))+'</div><div class="tr-qt"><button type="button" data-a="dec" data-i="'+i+'" aria-label="Less">-</button><span>'+it.q+'</span><button type="button" data-a="inc" data-i="'+i+'" aria-label="More">+</button><button type="button" class="tr-rm" data-a="rm" data-i="'+i+'">Remove</button></div></div></div>';
m+=(i+1)+'. '+it.q+' x '+it.name+(it.price===null?' (price on request)':' - '+money(it.price,it.cur)+' each = '+money(it.price*it.q,it.cur))+'\n';});
var tk=Object.keys(tot),tt=tk.length?tk.map(function(k){return money(tot[k],k);}).join(' + '):(cart.length?'Price on request':'0.00');
if(tk.length)m+='Total: '+tt+'\n';if(unp)m+='(Some items need a price quote)\n';m+='Please confirm availability.';
var ls=document.getElementById('tr-ls'),cn=document.getElementById('tr-cnt'),tl=document.getElementById('tr-tot'),wa=document.getElementById('tr-wa');
if(ls)ls.innerHTML=cart.length?h:'<div class="tr-empty">Your trolley is empty.</div>';
if(cn){cn.textContent=c;cn.style.display=c?'flex':'none';}var hn=document.getElementById('hdr-cart-n');if(hn){hn.textContent=c;hn.style.display=c?'flex':'none';}
if(tl)tl.textContent=tt;
if(wa){wa.href='https://wa.me/'+WA+'?text='+encodeURIComponent(m);wa.className='tr-send'+(cart.length?'':' off');}}
function add(id){var x=prods[id];if(!x)return;for(var i=0;i<cart.length;i++){if(String(cart[i].id)===id){cart[i].q++;save();draw();return;}}cart.push({id:id,name:String(x.name||'Item'),price:pr(x),cur:String(x.currency||''),img:img(x.image_url),q:1});save();draw();}
window.ltTrolleyAddItem=function(o){if(!o||o.id==null)return;prods[String(o.id)]=o;add(String(o.id));};function open(o){var d=document.getElementById('tr-dr'),v=document.getElementById('tr-ov');if(d)d.classList.toggle('on',o);if(v)v.classList.toggle('on',o);}
function ltHdrCart(){var tries=0;(function go(){
if(document.getElementById('hdr-cart'))return;
var box=document.querySelector('.header-actions');
if(!box){if(++tries<50)setTimeout(go,200);return;}
var b=document.createElement('button');b.type='button';b.id='hdr-cart';b.className='hdr-btn hdr-btn-icon';b.setAttribute('aria-label','Open trolley');b.title='Trolley';b.style.position='relative';
b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg><span id="hdr-cart-n" style="display:none;position:absolute;top:-2px;right:-2px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#ef4444;color:#fff;font:700 11px/1 system-ui,sans-serif;align-items:center;justify-content:center;box-sizing:border-box">0</span>';
box.appendChild(b);
var st=document.createElement('style');st.textContent='#tr-fab{display:none!important}';document.head.appendChild(st);
draw();
})();}
function init(){
var st=document.createElement('style');st.id='tr-style';st.textContent=css;document.head.appendChild(st);
var w=document.createElement('div');
w.innerHTML='<button type="button" id="tr-fab" aria-label="Open trolley"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg><span id="tr-cnt">0</span></button><div id="tr-ov"></div><aside id="tr-dr" aria-label="Trolley"><div class="tr-dh"><b>Your trolley</b><button type="button" id="tr-x" aria-label="Close">&times;</button></div><div id="tr-ls"></div><div class="tr-df"><div class="tr-tt"><span>Total</span><b id="tr-tot">0.00</b></div><a id="tr-wa" class="tr-send off" target="_blank" rel="noopener noreferrer">Send order on WhatsApp</a><button type="button" id="tr-clr">Clear trolley</button></div></aside>';
while(w.firstChild)document.body.appendChild(w.firstChild);
document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;
var b=t.closest('.tr-add');if(b){add(b.getAttribute('data-id'));b.classList.add('ok');b.textContent='Added';setTimeout(function(){b.classList.remove('ok');b.textContent='Add to trolley';},1200);return;}
var ch=t.closest('.tr-chip');if(ch){cat=ch.getAttribute('data-cat');chips();grid();return;}
var a=t.closest('[data-a]');if(a){var i=parseInt(a.getAttribute('data-i'),10),k=a.getAttribute('data-a');if(cart[i]){if(k==='inc')cart[i].q++;else if(k==='dec'){cart[i].q--;if(cart[i].q<1)cart.splice(i,1);}else cart.splice(i,1);save();draw();}return;}
if(t.closest('#tr-fab,#hdr-cart')){open(true);return;}
if(t.closest('#tr-x')||t.id==='tr-ov'){open(false);return;}
if(t.closest('#tr-clr')){cart=[];save();draw();}});
document.addEventListener('keydown',function(e){if(e.key==='Escape')open(false);});ltHdrCart();
draw();
var ft=document.querySelector('footer.site-footer')||document.querySelector('footer');
if(ft&&ft.parentNode&&!onAcc&&!onHome){var sec=document.createElement('section');sec.id='tr-shop';sec.setAttribute('aria-label','Our products');
sec.innerHTML='<div class="tr-in"><div class="tr-hd"><div><h2>Shop our products</h2><p>Tap Add to trolley, then send your whole order on WhatsApp.</p></div>'+(onAcc?'':'<a class="tr-all" href="accessories.html">View all products &rsaquo;</a>')+'</div><div class="tr-chips" id="tr-chips"></div><div class="tr-grid" id="tr-grid"><p class="tr-note">Loading products...</p></div></div>';
ft.parentNode.insertBefore(sec,ft);}
if(ft&&'IntersectionObserver' in window){var fab=document.getElementById('tr-fab');if(fab){var footerObserver=new IntersectionObserver(function(entries){fab.classList.toggle('lt-footer-visible',entries.some(function(entry){return entry.isIntersecting;}));},{threshold:.05});footerObserver.observe(ft);}}
ltFetchContent('/api/accessories','assets/data/accessories.json',{headers:{Accept:'application/json'}}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();}).then(function(a){
ALL=(Array.isArray(a)?a:[]).filter(function(x){return x&&x.name&&x.is_active!==0&&x.is_active!==false&&x.is_active!=='0';});
ALL.forEach(function(x){prods[String(x.id)]=x;});chips();grid();}).catch(function(){var g=document.getElementById('tr-grid');if(g)g.innerHTML='<p class="tr-note">Products could not be loaded right now.</p>';});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
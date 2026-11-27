/* LEARNOTECH article editor (admin). Self-contained: no external libraries. */
(function () {
  'use strict';
  var tab = document.getElementById('tab-articles');
  if (!tab || tab.getAttribute('data-ae-ready')) return;
  tab.setAttribute('data-ae-ready', '1');

  var FONTS = [['Arial', 'Arial, Helvetica, sans-serif'], ['Georgia', 'Georgia, serif'], ['Times New Roman', 'Times New Roman, Times, serif'], ['Verdana', 'Verdana, Geneva, sans-serif'], ['Trebuchet MS', 'Trebuchet MS, sans-serif'], ['Tahoma', 'Tahoma, Geneva, sans-serif'], ['Palatino', 'Palatino Linotype, Palatino, serif'], ['Courier New', 'Courier New, monospace']];
  var SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64];
  var MAX_IMG = 5 * 1024 * 1024, MAX_VID = 40 * 1024 * 1024;

  var CSS = [
    '#tab-articles:not([hidden]){display:block;height:100%;overflow-y:auto;padding:22px;box-sizing:border-box}',
    '.ae-admin{max-width:1060px;margin:0 auto;color:var(--text,#0f172a)}',
    '.ae-admin [hidden]{display:none!important}',
    '.ae-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px}',
    '.ae-head h2{margin:0;font-size:1.25rem;letter-spacing:-.02em}',
    '.ae-head p{margin:4px 0 0;font-size:.82rem;color:var(--text-muted,#64748b)}',
    '.ae-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border:1px solid var(--border,#e2e8f0);border-radius:8px;background:var(--surface,#fff);color:var(--text,#0f172a);font:inherit;font-size:.82rem;font-weight:600;text-decoration:none;cursor:pointer}',
    '.ae-btn:hover{background:var(--surface-hover,#e2e8f0)}',
    '.ae-btn.ae-primary{background:var(--supabase,#10b981);border-color:var(--supabase,#10b981);color:#fff}',
    '.ae-btn.ae-primary:hover{background:var(--supabase-dark,#059669)}',
    '.ae-btn.ae-danger{color:var(--danger,#ef4444)}',
    '.ae-btn[disabled]{opacity:.55;cursor:default}',
    '.ae-card{border:1px solid var(--border,#e2e8f0);border-radius:12px;background:var(--surface,#fff);padding:16px;margin-bottom:14px}',
    '.ae-row{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:10px;padding:12px 14px;border:1px solid var(--border,#e2e8f0);border-radius:12px;background:var(--surface,#fff)}',
    '.ae-thumb{width:64px;height:48px;flex:0 0 auto;border-radius:8px;object-fit:cover;background:var(--surface-elevated,#f1f5f9)}',
    '.ae-row-main{flex:1 1 220px;min-width:0}',
    '.ae-row-title{overflow:hidden;font-size:.92rem;font-weight:700;text-overflow:ellipsis;white-space:nowrap}',
    '.ae-row-sub{margin-top:3px;font-size:.74rem;color:var(--text-muted,#64748b)}',
    '.ae-pill{display:inline-block;padding:2px 8px;border-radius:999px;background:var(--supabase-soft,rgba(16,185,129,.12));color:var(--supabase-dark,#059669);font-size:.66rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase}',
    '.ae-pill.draft{background:var(--surface-elevated,#f1f5f9);color:var(--text-muted,#64748b)}',
    '.ae-actions{display:flex;flex-wrap:wrap;gap:8px}',
    '.ae-empty-list{padding:34px 16px;border:1px dashed var(--border,#e2e8f0);border-radius:12px;color:var(--text-muted,#64748b);font-size:.86rem;text-align:center}',
    '.ae-meta{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
    '.ae-meta .ae-full{grid-column:1/-1}',
    '.ae-field label{display:block;margin-bottom:4px;color:var(--text-muted,#64748b);font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase}',
    '.ae-in{width:100%;box-sizing:border-box;min-height:38px;padding:8px 11px;border:1px solid var(--border,#e2e8f0);border-radius:8px;background:var(--surface,#fff);color:var(--text,#0f172a);font:inherit;font-size:.9rem}',
    '.ae-in:focus{outline:0;border-color:var(--border-focus,#10b981);box-shadow:0 0 0 3px var(--supabase-soft,rgba(16,185,129,.12))}',
    'textarea.ae-in{min-height:62px;resize:vertical}',
    '.ae-check{display:flex;align-items:center;gap:8px;min-height:38px;font-size:.88rem}',
    '.ae-cover{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
    '.ae-cover img{width:96px;height:64px;border:1px solid var(--border,#e2e8f0);border-radius:8px;object-fit:cover}',
    '.ae-bars{position:sticky;top:0;z-index:30;margin:0 -4px 14px;padding:4px;background:var(--bg,#f8fafc)}',
    '.ae-toolbar,.ae-ctx{display:flex;flex-wrap:wrap;align-items:center;gap:6px 4px;padding:7px 8px;border:1px solid var(--border,#e2e8f0);border-radius:12px;background:var(--surface,#fff)}',
    '.ae-ctx{margin-top:6px;border-color:var(--supabase,#10b981)}',
    '.ae-tg{display:flex;align-items:center;gap:2px;margin-right:4px;padding-right:8px;border-right:1px solid var(--border,#e2e8f0)}',
    '.ae-tg:last-child{margin-right:0;padding-right:0;border-right:0}',
    '.ae-toolbar.ae-off>.ae-tg:not(.ae-keep){opacity:.4;pointer-events:none}',
    '.ae-tb{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:34px;padding:0 7px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--text,#0f172a);font:inherit;font-size:.84rem;cursor:pointer}',
    '.ae-tb:hover{background:var(--surface-hover,#e2e8f0)}',
    '.ae-tb.on{border-color:var(--supabase,#10b981);background:var(--supabase-soft,rgba(16,185,129,.12));color:var(--supabase-dark,#059669)}',
    '.ae-tb svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.ae-sel{height:34px;max-width:150px;padding:0 8px;border:1px solid var(--border,#e2e8f0);border-radius:7px;background:var(--surface,#fff);color:var(--text,#0f172a);font:inherit;font-size:.82rem}',
    '.ae-color{position:relative;display:inline-flex;align-items:center;justify-content:center;width:36px;height:34px;border-radius:7px;font-size:.95rem;font-weight:800;cursor:pointer}',
    '.ae-color:hover{background:var(--surface-hover,#e2e8f0)}',
    '.ae-color input{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;opacity:0;cursor:pointer}',
    '.ae-color i{position:absolute;right:6px;bottom:3px;left:6px;height:4px;border-radius:2px}',
    '.ae-range{width:110px}',
    '.ae-count{color:var(--text-muted,#64748b);font-size:.76rem}',
    '.ae-stage{position:relative;padding:18px 10px 40px;border:1px solid var(--border,#e2e8f0);border-radius:12px;background:var(--surface-elevated,#f1f5f9)}',
    '.ae-device{position:relative;width:100%;max-width:784px;margin:0 auto;padding:36px 32px 44px;box-sizing:border-box;border-radius:6px;background:#fff;color:#1b2433;box-shadow:0 2px 18px rgba(15,23,42,.1);transition:max-width .25s ease}',
    '.ae-device.ae-mobile{max-width:390px;padding:28px 20px 36px}',
    '.ae-canvas{min-height:380px;outline:0}',
    '.ae-canvas.ae-editing{caret-color:#2563eb}',
    '.ae-canvas.ae-blank:before{content:attr(data-ph);position:absolute;top:0;left:0;color:#94a3b8;pointer-events:none}',
    '.ae-canvas.ae-editing .ae-fig iframe,.ae-canvas.ae-editing .ae-fig video{pointer-events:none}',
    '.ae-canvas.ae-editing .ae-fig{cursor:pointer;outline:2px solid transparent;outline-offset:3px;border-radius:4px}',
    '.ae-canvas.ae-editing .ae-fig:hover{outline-color:rgba(37,99,235,.35)}',
    '.ae-canvas.ae-editing .ae-fig.ae-selected{outline-color:#2563eb}',
    '.ae-canvas.ae-editing .ae-fig figcaption{min-height:1.4em;outline:0;cursor:text}',
    '.ae-canvas.ae-editing .ae-fig figcaption:empty{display:block}',
    '.ae-canvas.ae-editing .ae-fig figcaption:empty:before{content:"Add a caption (optional)";color:#94a3b8}',
    '.ae-drop{position:absolute;z-index:5;height:3px;border-radius:2px;background:#2563eb;pointer-events:none}',
    '.ae-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:14px}',
    '.ae-modal{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.55)}',
    '.ae-dlg{width:100%;max-width:440px;max-height:92vh;overflow:auto;padding:20px;border-radius:14px;background:var(--surface,#fff);color:var(--text,#0f172a);box-shadow:0 20px 60px rgba(0,0,0,.35)}',
    '.ae-dlg h3{margin:0 0 14px;font-size:1.05rem}',
    '.ae-dlg .ae-field{margin-bottom:12px}',
    '.ae-dlg small{display:block;margin-top:4px;color:var(--text-muted,#64748b);font-size:.72rem}',
    '.ae-dlg-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}',
    '.ae-or{margin:2px 0 12px;color:var(--text-muted,#64748b);font-size:.72rem;letter-spacing:.08em;text-align:center;text-transform:uppercase}',
    '.ae-toast{position:fixed;left:50%;bottom:24px;z-index:3000;max-width:90vw;padding:11px 16px;border-radius:10px;background:#0f172a;color:#fff;font-size:.84rem;transform:translateX(-50%)}',
    '.ae-toast.err{background:#b91c1c}',
    '@media (max-width:700px){#tab-articles:not([hidden]){padding:12px}.ae-meta{grid-template-columns:1fr}.ae-device{padding:24px 18px 34px}.ae-stage{padding:10px 6px 28px}.ae-sel{max-width:118px}}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  function q(s) { return tab.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var P = {
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
    left: 'M3 6h18M3 10h12M3 14h18M3 18h12', center: 'M3 6h18M6 10h12M3 14h18M6 18h12', right: 'M3 6h18M9 10h12M3 14h18M9 18h12', full: 'M3 6h18M3 10h18M3 14h18M3 18h18',
    ul: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
    link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
    unlink: 'M4 4l16 16M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-3-5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 3 5',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3',
    bl: 'M3 6h8v12H3z', bc: 'M8 6h8v12H8z', br: 'M13 6h8v12h-8z',
    fl: 'M3 5h8v7H3zM14 6h7M14 10h7M3 16h18M3 20h18', fr: 'M13 5h8v7h-8zM3 6h7M3 10h7M3 16h18M3 20h18',
    up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M19 12l-7 7-7-7',
    move: 'M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3'
  };
  function tbtn(attr, title, inner) { return '<button type="button" class="ae-tb" ' + attr + ' title="' + esc(title) + '" aria-label="' + esc(title) + '">' + inner + '</button>'; }
  var fontOpts = FONTS.map(function (f) { return '<option value="' + esc(f[1]) + '">' + esc(f[0]) + '</option>'; }).join('');
  var sizeOpts = SIZES.map(function (s) { return '<option value="' + s + '">' + s + ' px</option>'; }).join('');

  var tbHTML =
    '<div class="ae-tg">' + tbtn('data-c="undo"', 'Undo', ic(P.undo)) + tbtn('data-c="redo"', 'Redo', ic(P.redo)) + '</div>' +
    '<div class="ae-tg"><select class="ae-sel" id="ae-block" title="Paragraph style"><option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="h4">Heading 4</option><option value="blockquote">Quote</option></select>' +
    '<select class="ae-sel" id="ae-font" title="Font"><option value="">Font</option>' + fontOpts + '</select>' +
    '<select class="ae-sel" id="ae-size" title="Font size (select text first)"><option value="">Size</option>' + sizeOpts + '</select></div>' +
    '<div class="ae-tg">' + tbtn('data-c="bold"', 'Bold (Ctrl+B)', '<b>B</b>') + tbtn('data-c="italic"', 'Italic (Ctrl+I)', '<i>I</i>') + tbtn('data-c="underline"', 'Underline (Ctrl+U)', '<u>U</u>') + tbtn('data-c="strikeThrough"', 'Strikethrough', '<s>S</s>') + '</div>' +
    '<div class="ae-tg"><label class="ae-color" title="Text colour">A<i id="ae-fbar" style="background:#1b2433"></i><input type="color" id="ae-fore" value="#1b2433"></label>' +
    '<label class="ae-color" title="Highlight colour"><span style="background:#fff59d;padding:0 3px;border-radius:3px;color:#1b2433">ab</span><i id="ae-bbar" style="background:#fff59d"></i><input type="color" id="ae-back" value="#fff59d"></label></div>' +
    '<div class="ae-tg">' + tbtn('data-c="justifyLeft"', 'Align left', ic(P.left)) + tbtn('data-c="justifyCenter"', 'Centre text', ic(P.center)) + tbtn('data-c="justifyRight"', 'Align right', ic(P.right)) + tbtn('data-c="justifyFull"', 'Justify', ic(P.full)) + '</div>' +
    '<div class="ae-tg">' + tbtn('data-c="insertUnorderedList"', 'Bulleted list', ic(P.ul)) + tbtn('data-c="insertOrderedList"', 'Numbered list', '<b>1.</b>') + '</div>' +
    '<div class="ae-tg">' + tbtn('data-a="link"', 'Insert link', ic(P.link)) + tbtn('data-c="unlink"', 'Remove link', ic(P.unlink)) + tbtn('data-a="image"', 'Insert image', ic(P.image)) + tbtn('data-a="video"', 'Insert video', ic(P.video)) +
    '<select class="ae-sel" id="ae-hr" title="Insert a divider line"><option value="">Line</option><option value="thin">Thin line</option><option value="bold">Bold line</option><option value="dashed">Dashed line</option><option value="dotted">Dotted line</option><option value="double">Double line</option><option value="short">Short accent line</option></select>' +
    tbtn('data-a="clear"', 'Clear formatting', 'Tx') + '</div>' +
    '<div class="ae-tg ae-keep">' + tbtn('data-a="desktop"', 'Desktop width', 'Desktop').replace('class="ae-tb"', 'class="ae-tb on"') + tbtn('data-a="mobile"', 'Mobile width', 'Mobile') + tbtn('data-a="preview"', 'Preview exactly as visitors see it', 'Preview') + '</div>';

  var ctxHTML =
    '<span class="ae-pill" id="ae-ctx-kind">Image</span>' +
    '<div class="ae-tg">' + tbtn('data-p="left"', 'Align left (no text wrap)', ic(P.bl)) + tbtn('data-p="center"', 'Centre (no text wrap)', ic(P.bc)) + tbtn('data-p="right"', 'Align right (no text wrap)', ic(P.br)) + tbtn('data-p="float-left"', 'On the left, text wraps around it', ic(P.fl)) + tbtn('data-p="float-right"', 'On the right, text wraps around it', ic(P.fr)) + '</div>' +
    '<div class="ae-tg"><span class="ae-count">Size</span><input type="range" class="ae-range" id="ae-w" min="15" max="100" step="1" value="100"><span class="ae-count" id="ae-wv" style="min-width:34px">100%</span>' + tbtn('data-w="33"', 'One third width', '33%') + tbtn('data-w="50"', 'Half width', '50%') + tbtn('data-w="75"', 'Three quarter width', '75%') + tbtn('data-w="100"', 'Full width', '100%') + '</div>' +
    '<div class="ae-tg">' + tbtn('data-m="up"', 'Move up', ic(P.up)) + tbtn('data-m="down"', 'Move down', ic(P.down)) + '<button type="button" class="ae-tb" id="ae-drag" title="Drag to move (works with touch too)" aria-label="Drag to move" style="touch-action:none;cursor:grab">' + ic(P.move) + '</button></div>' +
    '<div class="ae-tg"><button type="button" class="ae-tb" id="ae-alt" title="Describe the image for accessibility">Alt text</button><button type="button" class="ae-tb" data-x="del" title="Remove from article" style="color:#ef4444">Delete</button><button type="button" class="ae-tb" data-x="done">Done</button></div>';

  tab.innerHTML =
    '<div class="ae-admin">' +
    '<div class="ae-head"><div><h2>Articles</h2><p>Write, format and publish articles. The editor shows exactly how the article will look on the website.</p></div><button type="button" class="ae-btn ae-primary" id="ae-new">+ New article</button></div>' +
    '<div id="ae-list-view"><div id="ae-list"></div></div>' +
    '<div id="ae-edit-view" hidden>' +
      '<div class="ae-card ae-meta">' +
        '<div class="ae-field ae-full"><label for="ae-title">Title *</label><input class="ae-in" id="ae-title" maxlength="160" placeholder="Article headline"></div>' +
        '<div class="ae-field"><label for="ae-tag">Category</label><input class="ae-in" id="ae-tag" maxlength="40" value="Article" placeholder="Article, News, Guide"></div>' +
        '<div class="ae-field"><label>Visibility</label><label class="ae-check"><input type="checkbox" id="ae-pub" checked> Published (visible on the website)</label></div>' +
        '<div class="ae-field ae-full"><label for="ae-excerpt">Short summary (shown on the article list)</label><textarea class="ae-in" id="ae-excerpt" maxlength="300" placeholder="One or two sentences. Leave empty to use the start of the article."></textarea></div>' +
        '<div class="ae-field ae-full"><label>Cover image (optional)</label><div class="ae-cover" id="ae-cover"></div></div>' +
      '</div>' +
      '<div class="ae-bars"><div class="ae-toolbar" id="ae-toolbar">' + tbHTML + '</div><div class="ae-ctx" id="ae-ctx" hidden>' + ctxHTML + '</div></div>' +
      '<div class="ae-stage"><div class="ae-device" id="ae-device"><div class="ae-canvas ae-content ae-editing ae-blank" id="ae-canvas" contenteditable="true" spellcheck="true" data-ph="Start writing your article here..."></div></div></div>' +
      '<div class="ae-foot"><span class="ae-count" id="ae-words"></span><div class="ae-actions"><button type="button" class="ae-btn" id="ae-cancel">Cancel</button><button type="button" class="ae-btn ae-primary" id="ae-save">Save article</button></div></div>' +
    '</div></div>';

  var listView = q('#ae-list-view'), editView = q('#ae-edit-view'), canvas = q('#ae-canvas'), device = q('#ae-device'), tb = q('#ae-toolbar'), ctx = q('#ae-ctx'), blockSel = q('#ae-block');
  var ind = document.createElement('div'); ind.className = 'ae-drop'; ind.hidden = true; device.appendChild(ind);
  var selFig = null, saved = null, editingId = null, coverUrl = '', dirty = false, preview = false, drag = null;
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}

  /* ---------- helpers ---------- */
  var toastEl, toastT;
  function toast(msg, err, ms) {
    if (!toastEl) { toastEl = document.createElement('div'); document.body.appendChild(toastEl); }
    toastEl.className = 'ae-toast' + (err ? ' err' : ''); toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, ms || 3600);
  }
  function req(url, opts) {
    opts = opts || {}; opts.credentials = 'same-origin';
    return fetch(url, opts).then(function (r) {
      return r.text().then(function (t) {
        var d = {}; try { d = JSON.parse(t); } catch (e) {}
        if (!r.ok) {
          var error = new Error(d.error || d.detail || d.message || (r.status === 401 ? 'Sign in to the Admin page first.' : 'Request failed (' + r.status + ')'));
          error.status = r.status;
          throw error;
        }
        return d;
      });
    });
  }
  function fmt(d) { try { return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  function ask(title, fields, ok) {
    return new Promise(function (resolve) {
      var m = document.createElement('div'); m.className = 'ae-modal';
      var h = '<form class="ae-dlg" novalidate><h3>' + esc(title) + '</h3>';
      fields.forEach(function (f) {
        if (f.or) { h += '<div class="ae-or">or</div>'; return; }
        h += '<div class="ae-field"><label for="aeq-' + f.id + '">' + esc(f.label) + '</label><input class="ae-in" id="aeq-' + f.id + '" type="' + (f.type || 'text') + '"' + (f.accept ? ' accept="' + f.accept + '"' : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + (f.value ? ' value="' + esc(f.value) + '"' : '') + '>' + (f.hint ? '<small>' + esc(f.hint) + '</small>' : '') + '</div>';
      });
      h += '<div class="ae-dlg-foot"><button type="button" class="ae-btn" data-x="cancel">Cancel</button><button type="submit" class="ae-btn ae-primary">' + esc(ok || 'OK') + '</button></div></form>';
      m.innerHTML = h; document.body.appendChild(m);
      var form = m.firstChild, first = form.querySelector('input');
      setTimeout(function () { if (first && first.type !== 'file') first.focus(); }, 30);
      function done(v) { m.remove(); resolve(v); }
      form.addEventListener('submit', function (e) {
        e.preventDefault(); var v = {};
        fields.forEach(function (f) { if (f.or) return; var i = form.querySelector('#aeq-' + f.id); v[f.id] = i.type === 'file' ? (i.files[0] || null) : i.value.trim(); });
        done(v);
      });
      form.querySelector('[data-x="cancel"]').onclick = function () { done(null); };
      m.addEventListener('mousedown', function (e) { if (e.target === m) done(null); });
      m.addEventListener('keydown', function (e) { if (e.key === 'Escape') done(null); });
    });
  }

  /* ---------- article list ---------- */
  function rowHTML(r) {
    var pub = !!r.published;
    return '<div class="ae-row">' + (r.cover_url ? '<img class="ae-thumb" src="' + esc(r.cover_url) + '" alt="">' : '<div class="ae-thumb"></div>') +
      '<div class="ae-row-main"><div class="ae-row-title">' + esc(r.title) + '</div><div class="ae-row-sub"><span class="ae-pill' + (pub ? '' : ' draft') + '">' + (pub ? 'Published' : 'Draft') + '</span> &nbsp;' + esc(r.tag) + ' &middot; ' + esc(fmt(r.created_at)) + '</div></div>' +
      '<div class="ae-actions">' + (pub ? '<a class="ae-btn" target="_blank" rel="noopener" href="article.html?id=' + encodeURIComponent(r.id) + '">View</a>' : '') +
      '<button type="button" class="ae-btn" data-act="edit" data-id="' + esc(r.id) + '">Edit</button><button type="button" class="ae-btn ae-danger" data-act="del" data-id="' + esc(r.id) + '">Delete</button></div></div>';
  }
  function loadList() {
    var box = q('#ae-list'); box.innerHTML = '<div class="ae-empty-list">Loading articles...</div>';
    req('/api/admin/articles').then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) { box.innerHTML = '<div class="ae-empty-list">No articles yet. Click "+ New article" to write your first one.</div>'; return; }
      box.innerHTML = rows.map(rowHTML).join('');
    }).catch(function (e) { box.innerHTML = '<div class="ae-empty-list">' + esc(e.message) + '</div>'; });
  }
  q('#ae-list').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return;
    var id = b.getAttribute('data-id');
    if (b.getAttribute('data-act') === 'edit') openEditor(id);
    else if (confirm('Delete this article permanently?')) req('/api/admin/articles/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () { toast('Article deleted.'); loadList(); }).catch(function (er) { toast(er.message, true); });
  });
  q('#ae-new').onclick = function () { openEditor(null); };

  /* ---------- editor state ---------- */
  function words() { var n = (canvas.innerText || '').trim().split(/\s+/).filter(Boolean).length; q('#ae-words').textContent = n + (n === 1 ? ' word' : ' words'); }
  function refreshBlank() { var has = canvas.querySelector('img,video,iframe,hr,li'); canvas.classList.toggle('ae-blank', !canvas.textContent.trim() && !has && canvas.children.length <= 1); }
  function touch() { dirty = true; refreshBlank(); words(); updateState(); }
  function ensureTrailing() { var l = canvas.lastElementChild; if (!l || l.tagName !== 'P') { var p = document.createElement('p'); p.innerHTML = '<br>'; canvas.appendChild(p); } }
  function decorate() {
    [].forEach.call(canvas.querySelectorAll('figure.ae-fig'), function (f) {
      f.setAttribute('contenteditable', 'false');
      var c = f.querySelector('figcaption'); if (!c) { c = document.createElement('figcaption'); f.appendChild(c); }
      c.setAttribute('contenteditable', preview ? 'false' : 'true');
    });
  }
  function getHTML() {
    var c = canvas.cloneNode(true);
    [].forEach.call(c.querySelectorAll('[contenteditable]'), function (e) { e.removeAttribute('contenteditable'); });
    [].forEach.call(c.querySelectorAll('.ae-selected'), function (e) { e.classList.remove('ae-selected'); });
    [].forEach.call(c.querySelectorAll('figcaption'), function (fc) { if (!fc.textContent.trim()) fc.innerHTML = ''; });
    [].forEach.call(c.querySelectorAll('[class=""]'), function (e) { e.removeAttribute('class'); });
    while (c.lastElementChild && c.lastElementChild.tagName === 'P' && !c.lastElementChild.textContent.trim() && !c.lastElementChild.querySelector('img,video,iframe')) c.lastElementChild.remove();
    return c.innerHTML.trim();
  }
  function setPreview(on) {
    preview = on; canvas.setAttribute('contenteditable', on ? 'false' : 'true'); canvas.classList.toggle('ae-editing', !on);
    tb.classList.toggle('ae-off', on); q('[data-a="preview"]').classList.toggle('on', on);
    if (on) selectFig(null);
    decorate();
  }
  function renderCover() {
    q('#ae-cover').innerHTML = (coverUrl ? '<img src="' + esc(coverUrl) + '" alt="">' : '') +
      '<button type="button" class="ae-btn" data-k="pick">' + (coverUrl ? 'Change cover' : 'Add cover image') + '</button>' +
      (coverUrl ? '<button type="button" class="ae-btn ae-danger" data-k="del">Remove</button>' : '') +
      '<input type="file" id="ae-cover-file" accept="image/jpeg,image/png,image/webp" hidden>';
  }
  q('#ae-cover').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-k]'); if (!b) return;
    if (b.getAttribute('data-k') === 'pick') q('#ae-cover-file').click(); else { coverUrl = ''; renderCover(); dirty = true; }
  });
  q('#ae-cover').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Use a JPG, PNG or WebP photo.', true); return; }
    upload(f, MAX_IMG, 'Photos').then(function (r) { coverUrl = r.url; renderCover(); dirty = true; toast('Cover image added.'); }).catch(function (er) { toast(er.message, true); });
  });
  function openEditor(id) {
    function go(row) {
      editingId = row ? row.id : null;
      q('#ae-title').value = row ? row.title : ''; q('#ae-tag').value = row ? row.tag : 'Article'; q('#ae-excerpt').value = row ? row.excerpt : ''; q('#ae-pub').checked = row ? !!row.published : true;
      coverUrl = (row && row.cover_url) || ''; renderCover();
      setPreview(false); device.classList.remove('ae-mobile');
      [].forEach.call(tb.querySelectorAll('[data-a="desktop"],[data-a="mobile"]'), function (b) { b.classList.toggle('on', b.getAttribute('data-a') === 'desktop'); });
      canvas.innerHTML = (row && row.content_html) ? row.content_html : '<p><br></p>';
      decorate(); ensureTrailing(); refreshBlank(); words(); selectFig(null); saved = null; dirty = false;
      listView.hidden = true; editView.hidden = false; q('#ae-new').hidden = true; tab.scrollTop = 0;
    }
    if (id) req('/api/admin/articles/' + encodeURIComponent(id)).then(go).catch(function (e) { toast(e.message, true); }); else go(null);
  }
  function closeEditor() { editView.hidden = true; listView.hidden = false; q('#ae-new').hidden = false; selectFig(null); dirty = false; }
  q('#ae-cancel').onclick = function () { if (dirty && !confirm('Discard your unsaved changes?')) return; closeEditor(); loadList(); };
  q('#ae-save').onclick = function () {
    var title = q('#ae-title').value.trim();
    if (!title) { toast('Enter a title first.', true); q('#ae-title').focus(); return; }
    var html = getHTML();
    if (!canvas.textContent.trim() && !/<(img|video|iframe)\b/i.test(html)) { toast('Write some content first.', true); return; }
    var body = { title: title, tag: q('#ae-tag').value.trim() || 'Article', excerpt: q('#ae-excerpt').value.trim(), coverUrl: coverUrl, content: html, published: q('#ae-pub').checked };
    var btn = q('#ae-save'); btn.disabled = true; btn.textContent = 'Saving...';
    req(editingId ? '/api/admin/articles/' + encodeURIComponent(editingId) : '/api/admin/articles', { method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function () { dirty = false; toast(body.published ? 'Article saved and published.' : 'Draft saved.'); closeEditor(); loadList(); })
      .catch(function (e) { toast(e.message, true); })
      .then(function () { btn.disabled = false; btn.textContent = 'Save article'; });
  };
  window.addEventListener('beforeunload', function (e) { if (dirty && !editView.hidden) { e.preventDefault(); e.returnValue = ''; } });
  var navBtn = document.querySelector('[data-tab="tab-articles"]');
  if (navBtn) navBtn.addEventListener('click', function () { if (editView.hidden) loadList(); });

  /* ---------- selection and commands ---------- */
  document.addEventListener('selectionchange', function () {
    var s = window.getSelection();
    if (s && s.rangeCount && canvas.contains(s.anchorNode)) { saved = s.getRangeAt(0).cloneRange(); updateState(); }
  });
  function restore() {
    canvas.focus({ preventScroll: true });
    if (saved) { try { var s = window.getSelection(); s.removeAllRanges(); s.addRange(saved); } catch (e) {} }
  }
  function inCaption() { var n = saved && saved.startContainer; if (n && n.nodeType === 3) n = n.parentNode; return !!(n && n.closest && n.closest('figcaption')); }
  function exec(cmd, val, css) {
    if (preview) return;
    restore();
    try { document.execCommand('styleWithCSS', false, !!css); } catch (e) {}
    document.execCommand(cmd, false, val == null ? null : val);
    touch();
  }
  function updateState() {
    if (preview) return;
    ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].forEach(function (c) {
      var b = tb.querySelector('[data-c="' + c + '"]'); if (!b) return;
      var on = false; try { on = document.queryCommandState(c); } catch (e) {}
      b.classList.toggle('on', on);
    });
    try {
      var v = (document.queryCommandValue('formatBlock') || '').toLowerCase().replace(/[<>]/g, '');
      blockSel.value = ['p', 'h1', 'h2', 'h3', 'h4', 'blockquote'].indexOf(v) > -1 ? v : 'p';
    } catch (e) {}
  }
  function applySize(px) {
    restore();
    if (window.getSelection().isCollapsed) { toast('Select some text first, then choose a size.', true); return; }
    try { document.execCommand('styleWithCSS', false, false); } catch (e) {}
    document.execCommand('fontSize', false, '7');
    [].forEach.call(canvas.querySelectorAll('font[size="7"]'), function (f) {
      var s = document.createElement('span'); s.style.fontSize = px + 'px';
      while (f.firstChild) s.appendChild(f.firstChild);
      [].forEach.call(s.querySelectorAll('[style*="font-size"]'), function (n) { n.style.removeProperty('font-size'); if (!n.getAttribute('style')) n.removeAttribute('style'); });
      f.parentNode.replaceChild(s, f);
    });
    touch();
  }
  tb.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
  tb.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var a = b.getAttribute('data-a'), c = b.getAttribute('data-c');
    if (a === 'desktop' || a === 'mobile') {
      device.classList.toggle('ae-mobile', a === 'mobile');
      [].forEach.call(tb.querySelectorAll('[data-a="desktop"],[data-a="mobile"]'), function (x) { x.classList.toggle('on', x === b); });
      return;
    }
    if (a === 'preview') { setPreview(!preview); return; }
    if (preview) return;
    if (a === 'link') return doLink();
    if (a === 'image') return doImage();
    if (a === 'video') return doVideo();
    if (a === 'clear') return exec('removeFormat', null, false);
    if (!c) return;
    if ((c === 'insertUnorderedList' || c === 'insertOrderedList') && inCaption()) { toast('Lists cannot be used inside a caption.', true); return; }
    exec(c, null, /^justify/.test(c));
  });
  blockSel.addEventListener('change', function () { if (inCaption()) { toast('Paragraph styles do not apply to captions.', true); return; } exec('formatBlock', '<' + blockSel.value + '>', false); });
  q('#ae-font').addEventListener('change', function (e) { var v = e.target.value; e.target.value = ''; if (v) exec('fontName', v, true); });
  q('#ae-size').addEventListener('change', function (e) { var v = parseInt(e.target.value, 10); e.target.value = ''; if (v) applySize(v); });
  q('#ae-hr').addEventListener('change', function (e) { var v = e.target.value; e.target.value = ''; if (v) { var hr = document.createElement('hr'); hr.className = 'ae-hr-' + v; insertBlock(hr); } });
  q('#ae-fore').addEventListener('change', function (e) { q('#ae-fbar').style.background = e.target.value; exec('foreColor', e.target.value, true); });
  q('#ae-back').addEventListener('change', function (e) { q('#ae-bbar').style.background = e.target.value; exec('backColor', e.target.value, true); });

  /* ---------- inserting blocks, images, video, links ---------- */
  function insertBlock(node) {
    restore();
    var s = window.getSelection(), ref = null;
    if (s.rangeCount && canvas.contains(s.anchorNode)) { ref = s.anchorNode; while (ref && ref.parentNode !== canvas) ref = ref.parentNode; }
    if (!ref && selFig) ref = selFig;
    if (ref && ref.nodeType === 1 && ref.tagName === 'P' && !ref.textContent.trim() && !ref.querySelector('img,video,iframe')) ref.replaceWith(node);
    else if (ref) ref.after(node); else canvas.appendChild(node);
    ensureTrailing(); decorate(); touch();
  }
  function makeFigure(kind, src, alt) {
    var f = document.createElement('figure'); f.className = 'ae-fig ae-pos-center'; f.style.width = '100%';
    if (kind === 'image') { var im = document.createElement('img'); im.src = src; im.alt = alt || ''; f.appendChild(im); }
    else if (kind === 'video') { var v = document.createElement('video'); v.src = src; v.controls = true; v.setAttribute('playsinline', ''); v.preload = 'metadata'; f.appendChild(v); }
    else { var w = document.createElement('div'); w.className = 'ae-embed'; var fr = document.createElement('iframe'); fr.src = src; fr.title = 'Video'; fr.setAttribute('allowfullscreen', ''); w.appendChild(fr); f.appendChild(w); }
    f.appendChild(document.createElement('figcaption'));
    return f;
  }
  function place(f) { insertBlock(f); selectFig(f); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  function upload(file, max, label) {
    if (file.size > max) return Promise.reject(new Error(label + ' must be ' + Math.round(max / 1048576) + ' MB or smaller.'));
    toast('Uploading ' + file.name + '...', false, 120000);
    return req('/api/admin/media/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: file.type, size: file.size })
    }).then(function (signed) {
      return fetch(signed.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }).then(function (r) {
        if (!r.ok) throw new Error('Storage upload failed (' + r.status + ').');
        return { url: signed.publicUrl };
      });
    }).catch(function (error) {
      if (error.status !== 503 || error.message !== 'Direct uploads require Supabase Storage.') throw error;
      var fd = new FormData(); fd.append('file', file);
      return req('/api/admin/article-media', { method: 'POST', body: fd });
    });
  }
  function addImageFile(file, alt) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast('Use a JPG, PNG or WebP photo.', true); return; }
    upload(file, MAX_IMG, 'Photos').then(function (r) { place(makeFigure('image', r.url, alt)); toast('Image added. Use the green bar to size, align, wrap and move it.'); }).catch(function (e) { toast(e.message, true); });
  }
  function doImage() {
    restore();
    ask('Insert image', [
      { id: 'file', label: 'Upload a photo', type: 'file', accept: 'image/jpeg,image/png,image/webp', hint: 'JPG, PNG or WebP, up to 5 MB.' },
      { or: true },
      { id: 'url', label: 'Paste an image link', placeholder: 'https://...' },
      { id: 'alt', label: 'Alt text (describes the image)', placeholder: 'e.g. Technician replacing a phone screen' }
    ], 'Insert image').then(function (v) {
      if (!v) return;
      if (v.file) return addImageFile(v.file, v.alt);
      if (v.url && /^https?:\/\//i.test(v.url)) return place(makeFigure('image', v.url, v.alt));
      toast('Choose a photo or paste a link starting with https://', true);
    });
  }
  function parseVideo(u) {
    var m;
    if ((m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{6,15})/i.exec(u))) return { embed: 'https://www.youtube-nocookie.com/embed/' + m[1] };
    if ((m = /vimeo\.com\/(?:video\/)?(\d+)/i.exec(u))) return { embed: 'https://player.vimeo.com/video/' + m[1] };
    if (/^https?:\/\/.+\.(mp4|webm)(\?.*)?$/i.test(u)) return { file: u };
    return null;
  }
  function doVideo() {
    restore();
    ask('Insert video', [
      { id: 'file', label: 'Upload a video', type: 'file', accept: 'video/mp4,video/webm', hint: 'MP4 or WebM, up to 40 MB.' },
      { or: true },
      { id: 'url', label: 'Paste a YouTube, Vimeo or .mp4 link', placeholder: 'https://www.youtube.com/watch?v=...' }
    ], 'Insert video').then(function (v) {
      if (!v) return;
      if (v.file) {
        if (!/^video\/(mp4|webm)$/.test(v.file.type)) { toast('Use an MP4 or WebM video.', true); return; }
        return upload(v.file, MAX_VID, 'Videos').then(function (r) { place(makeFigure('video', r.url)); toast('Video added.'); }).catch(function (e) { toast(e.message, true); });
      }
      var p = v.url ? parseVideo(v.url) : null;
      if (!p) { toast('Upload a file, or paste a YouTube, Vimeo or direct .mp4/.webm link.', true); return; }
      place(p.embed ? makeFigure('embed', p.embed) : makeFigure('video', p.file));
    });
  }
  function doLink() {
    restore();
    var collapsed = window.getSelection().isCollapsed;
    ask('Insert link', [{ id: 'url', label: 'Web address', placeholder: 'https://example.com' }], 'Insert link').then(function (v) {
      if (!v || !v.url) return;
      var u = v.url; if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(u)) u = 'https://' + u;
      restore();
      if (collapsed) document.execCommand('insertHTML', false, '<a href="' + esc(u) + '">' + esc(u) + '</a>'); else document.execCommand('createLink', false, u);
      [].forEach.call(canvas.querySelectorAll('a[href]'), function (a) { if (/^https?:/i.test(a.getAttribute('href')) && !a.target) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } });
      touch();
    });
  }

  /* ---------- selected image / video controls ---------- */
  function selectFig(f) {
    if (selFig && selFig !== f) selFig.classList.remove('ae-selected');
    selFig = f || null;
    if (selFig) selFig.classList.add('ae-selected');
    updateCtx();
  }
  function updateCtx() {
    if (!selFig) { ctx.hidden = true; return; }
    ctx.hidden = false;
    var isVid = !!selFig.querySelector('video,iframe');
    q('#ae-ctx-kind').textContent = isVid ? 'Video' : 'Image';
    q('#ae-alt').hidden = isVid;
    var pos = 'center'; [].forEach.call(selFig.classList, function (c) { if (c.indexOf('ae-pos-') === 0) pos = c.slice(7); });
    [].forEach.call(ctx.querySelectorAll('[data-p]'), function (b) { b.classList.toggle('on', b.getAttribute('data-p') === pos); });
    var w = Math.round(parseFloat(selFig.style.width) || 100);
    q('#ae-w').value = w; q('#ae-wv').textContent = w + '%';
  }
  function setPos(p) {
    if (!selFig) return;
    [].slice.call(selFig.classList).forEach(function (c) { if (c.indexOf('ae-pos-') === 0) selFig.classList.remove(c); });
    selFig.classList.add('ae-pos-' + p);
    if (p.indexOf('float') === 0 && (parseFloat(selFig.style.width) || 100) > 60) selFig.style.width = '45%';
    updateCtx(); touch();
  }
  function setWidth(n) { if (!selFig) return; selFig.style.width = n + '%'; updateCtx(); dirty = true; }
  function moveFig(dir) {
    if (!selFig) return;
    var sib = dir === 'up' ? selFig.previousElementSibling : selFig.nextElementSibling;
    if (!sib) return;
    if (dir === 'up') sib.before(selFig); else sib.after(selFig);
    ensureTrailing(); touch(); selFig.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  ctx.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
  ctx.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !selFig) return;
    if (b.hasAttribute('data-p')) return setPos(b.getAttribute('data-p'));
    if (b.hasAttribute('data-w')) return setWidth(parseInt(b.getAttribute('data-w'), 10));
    if (b.hasAttribute('data-m')) return moveFig(b.getAttribute('data-m'));
    if (b.getAttribute('data-x') === 'done') return selectFig(null);
    if (b.getAttribute('data-x') === 'del') { if (confirm('Remove this item from the article?')) { selFig.remove(); selectFig(null); ensureTrailing(); touch(); } return; }
    if (b.id === 'ae-alt') {
      var img = selFig.querySelector('img'); if (!img) return;
      ask('Alt text', [{ id: 'alt', label: 'Describe this image for people using screen readers', value: img.getAttribute('alt') || '' }], 'Save').then(function (v) { if (v) { img.setAttribute('alt', v.alt); touch(); } });
    }
  });
  q('#ae-w').addEventListener('input', function (e) { setWidth(parseInt(e.target.value, 10)); });

  function dropTarget(y) {
    var kids = [].filter.call(canvas.children, function (c) { return c !== selFig; });
    if (!kids.length) return null;
    for (var i = 0; i < kids.length; i++) { var r = kids[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return { el: kids[i], before: true }; }
    return { el: kids[kids.length - 1], before: false };
  }
  function showInd(t) {
    if (!t) { ind.hidden = true; return; }
    var dr = device.getBoundingClientRect(), r = t.el.getBoundingClientRect();
    ind.hidden = false; ind.style.top = ((t.before ? r.top : r.bottom) - dr.top - 1) + 'px'; ind.style.left = (r.left - dr.left) + 'px'; ind.style.width = r.width + 'px';
  }
  function autoScroll(y) {
    var d = 0; if (y < 190) d = -16; else if (y > window.innerHeight - 80) d = 16;
    if (!d) return;
    if (tab.scrollHeight > tab.clientHeight + 2) tab.scrollTop += d; else window.scrollBy(0, d);
  }
  function endDrag(commit) {
    if (!drag) return;
    var t = drag.t; drag = null; ind.hidden = true;
    if (commit && t && selFig) { if (t.before) t.el.before(selFig); else t.el.after(selFig); ensureTrailing(); touch(); selFig.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  var dragBtn = q('#ae-drag');
  dragBtn.addEventListener('pointerdown', function (e) { if (!selFig) return; e.preventDefault(); try { dragBtn.setPointerCapture(e.pointerId); } catch (er) {} drag = { t: null }; });
  dragBtn.addEventListener('pointermove', function (e) { if (!drag) return; drag.t = dropTarget(e.clientY); showInd(drag.t); autoScroll(e.clientY); });
  dragBtn.addEventListener('pointerup', function () { endDrag(true); });
  dragBtn.addEventListener('pointercancel', function () { endDrag(false); });

  /* ---------- canvas events ---------- */
  canvas.addEventListener('click', function (e) {
    if (preview) return;
    var f = e.target.closest && e.target.closest('figure.ae-fig');
    selectFig(f && canvas.contains(f) ? f : null);
  });
  canvas.addEventListener('input', function () { if (!canvas.firstChild) canvas.innerHTML = '<p><br></p>'; touch(); });
  canvas.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.closest && e.target.closest('figcaption')) e.preventDefault(); });
  canvas.addEventListener('paste', function (e) {
    var cd = e.clipboardData; if (!cd || preview) return;
    e.preventDefault();
    var t = cd.getData('text/plain');
    if (t) { document.execCommand('insertText', false, t); return; }
    var imgs = [].filter.call(cd.files || [], function (f) { return /^image\//.test(f.type); });
    if (imgs.length) addImageFile(imgs[0], '');
  });
  canvas.addEventListener('dragstart', function (e) { if (e.target.closest && e.target.closest('figure.ae-fig')) e.preventDefault(); });
  canvas.addEventListener('dragover', function (e) { e.preventDefault(); });
  canvas.addEventListener('drop', function (e) {
    var fl = e.dataTransfer && e.dataTransfer.files;
    if (fl && fl.length) { e.preventDefault(); if (/^image\//.test(fl[0].type)) addImageFile(fl[0], ''); else toast('Only photos can be dropped here. Use the video button for videos.', true); }
  });
})();
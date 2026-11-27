(function () {
  var $ = function (id) { return document.getElementById(id); };
  var state = { hero: null, cats: [] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function msg(t, bad) { var m = $('rp-msg'); if (!m) return; m.textContent = t; m.style.color = bad ? '#f87171' : '#34d399'; clearTimeout(msg.t); msg.t = setTimeout(function () { m.textContent = ''; }, 5000); }
  function call(path, opt) {
    opt = opt || {}; opt.credentials = 'same-origin';
    return fetch(path, opt).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) { var e = new Error(d.error || d.detail || ('HTTP ' + r.status)); e.status = r.status; throw e; } return d; }); });
  }
  function post(body) { return call('/api/admin/repair-content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  function upload(file) {
    return call('/api/admin/media/upload-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contentType: file.type, size: file.size }) }).then(function (signed) {
      return fetch(signed.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file }).then(function (r) {
        if (!r.ok) throw new Error('Storage upload failed (' + r.status + ').');
        return { url: signed.publicUrl };
      });
    }).catch(function (error) {
      if (error.status !== 503 || error.message !== 'Direct uploads require Supabase Storage.') throw error;
      return call('/api/admin/repair-content/upload', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
    });
  }
  function withImage(fileInput, urlInput) {
    var f = fileInput.files && fileInput.files[0];
    if (!f) return Promise.resolve(urlInput.value.trim());
    return upload(f).then(function (d) { urlInput.value = d.url; fileInput.value = ''; return d.url; });
  }
  function fillHero() {
    var h = state.hero || {};
    $('rp-h-title').value = h.title || '';
    $('rp-h-sub').value = h.description || '';
    $('rp-h-btn').value = h.button_label || '';
    $('rp-h-link').value = h.link_url || '';
    $('rp-h-img').value = h.image_url || '';
  }
  function renderList() {
    var t = $('rp-list');
    if (!state.cats.length) { t.innerHTML = '<p style="color:var(--text-dim);font-size:.85rem">No categories yet. Add one above, or use "Add default categories".</p>'; return; }
    t.innerHTML = '<div style="overflow:auto"><table class="inv-table" style="width:100%"><thead><tr><th>Photo</th><th>Title</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
      state.cats.map(function (c) {
        return '<tr><td>' + (c.image_url ? '<img src="' + esc(c.image_url) + '" alt="" style="width:48px;height:48px;object-fit:cover;border-radius:8px">' : '-') + '</td><td>' + esc(c.title) + '</td><td>' + c.sort_order + '</td><td>' + (c.is_active ? 'Live' : 'Hidden') + '</td><td><button type="button" class="btn btn-secondary btn-sm" data-act="edit" data-id="' + esc(c.id) + '">Edit</button> <button type="button" class="btn btn-danger btn-sm" data-act="del" data-id="' + esc(c.id) + '">Delete</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function load() {
    return call('/api/admin/repair-content').then(function (d) { state.hero = d.hero; state.cats = d.categories || []; fillHero(); renderList(); }).catch(function (e) { msg(e.message, true); });
  }
  function resetForm() {
    ['rp-c-id', 'rp-c-title', 'rp-c-desc', 'rp-c-img', 'rp-c-link', 'rp-c-order'].forEach(function (i) { $(i).value = ''; });
    $('rp-c-file').value = ''; $('rp-c-active').checked = true; $('rp-c-heading').textContent = 'Add a category'; $('rp-c-cancel').hidden = true;
  }
  document.addEventListener('DOMContentLoaded', function () {
    if (!$('tab-repairs')) return;
    document.querySelectorAll('[data-tab="tab-repairs"]').forEach(function (b) {
      b.addEventListener('click', function () { var bl = $('breadcrumb-label'); if (bl) bl.textContent = 'Repairs Page'; load(); });
    });
    $('rp-hero-save').addEventListener('click', function () {
      withImage($('rp-h-file'), $('rp-h-img')).then(function (img) {
        return post({ kind: 'hero', title: $('rp-h-title').value, description: $('rp-h-sub').value, button_label: $('rp-h-btn').value, link_url: $('rp-h-link').value, image_url: img });
      }).then(function () { msg('Hero saved.'); load(); }).catch(function (e) { msg(e.message, true); });
    });
    $('rp-c-save').addEventListener('click', function () {
      withImage($('rp-c-file'), $('rp-c-img')).then(function (img) {
        return post({ kind: 'category', id: $('rp-c-id').value || undefined, title: $('rp-c-title').value, description: $('rp-c-desc').value, image_url: img, link_url: $('rp-c-link').value, sort_order: $('rp-c-order').value, is_active: $('rp-c-active').checked });
      }).then(function () { msg('Category saved.'); resetForm(); load(); }).catch(function (e) { msg(e.message, true); });
    });
    $('rp-c-cancel').addEventListener('click', resetForm);
    $('rp-seed').addEventListener('click', function () {
      call('/api/admin/repair-content/seed', { method: 'POST' }).then(function (d) { msg(d.added ? 'Default categories added.' : 'You already have categories.'); load(); }).catch(function (e) { msg(e.message, true); });
    });
    $('rp-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var id = b.getAttribute('data-id'), c = state.cats.filter(function (x) { return x.id === id; })[0];
      if (b.getAttribute('data-act') === 'edit' && c) {
        $('rp-c-id').value = c.id; $('rp-c-title').value = c.title; $('rp-c-desc').value = c.description; $('rp-c-img').value = c.image_url; $('rp-c-link').value = c.link_url; $('rp-c-order').value = c.sort_order; $('rp-c-active').checked = c.is_active;
        $('rp-c-heading').textContent = 'Edit category'; $('rp-c-cancel').hidden = false; $('rp-c-title').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (b.getAttribute('data-act') === 'del' && c && confirm('Delete "' + c.title + '"?')) {
        call('/api/admin/repair-content/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () { msg('Deleted.'); load(); }).catch(function (er) { msg(er.message, true); });
      }
    });
  });
})();
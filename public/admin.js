(() => {
  // Authentication & Layout Screens
  const loginScreen = document.getElementById("login-screen");
  const appLayout = document.getElementById("app-layout");
  const toast = document.getElementById("toast");

  // Login form elements
  const loginForm = document.getElementById("login-form");
  const loginSubmitBtn = document.getElementById("login-submit-btn");
  const forgotPasswordButton = document.getElementById("forgot-password");
  const loginHelp = document.getElementById("login-help");
  const signOutBtn = document.getElementById("sign-out");
  const signedInUserText = document.getElementById("signed-in-user-text");

  // Sidebar & Navigation
  const appSidebar = document.getElementById("app-sidebar");
  const sidebarOverlay = document.getElementById("sidebar-overlay");
  const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
  const navItems = document.querySelectorAll(".sidebar-nav .nav-item[data-tab]");
  const breadcrumbLabel = document.getElementById("breadcrumb-label");
  const advertsCountBadge = document.getElementById("adverts-count-badge");
  const accessoriesCountBadge = document.getElementById("accessories-count-badge");
  const newsletterCountBadge = document.getElementById("newsletter-count-badge");
  const newsletterList = document.getElementById("newsletter-list");
  const newsletterRefresh = document.getElementById("newsletter-refresh");

  // Theme Toggles (both on login screen and header)
  const loginThemeToggle = document.getElementById("login-theme-toggle");
  const headerThemeToggle = document.getElementById("header-theme-toggle");

  // System status
  const dbDot = document.getElementById("db-dot");
  const dbStatusText = document.getElementById("db-status-text");
  const supabaseStatusDetail = document.getElementById("supabase-status-detail");
  const copySqlBtn = document.getElementById("copy-sql-btn");
  const copyEnvBtn = document.getElementById("copy-env-btn");

  // Forms and lists
  const advertForm = document.getElementById("advert-form");
  const accessoryForm = document.getElementById("accessory-form");
  const postList = document.getElementById("post-list");
  const accessoryList = document.getElementById("accessory-list");
  const saveAdvert = document.getElementById("save-advert");
  const saveAccessory = document.getElementById("save-accessory");
  const cancelEdit = document.getElementById("cancel-edit");
  const cancelAccessoryEdit = document.getElementById("cancel-accessory-edit");

  // Advert inputs
  const advertTag = document.getElementById("advert-tag");
  const advertTitle = document.getElementById("advert-title");
  const advertBody = document.getElementById("advert-body");
  const advertImage = document.getElementById("advert-image");
  const advertButtonLabel = document.getElementById("advert-button-label");
  const advertButtonUrl = document.getElementById("advert-button-url");
  const advertPublished = document.getElementById("advert-published");
  const advertCharCount = document.getElementById("advert-char-count");
  const advertDropzone = document.getElementById("advert-dropzone");
  const advertFileInfo = document.getElementById("advert-file-info");

  // Accessory inputs
  const accessoryDropzone = document.getElementById("accessory-dropzone");
  const accessoryImage = document.getElementById("accessory-image");
  const accessoryFileInfo = document.getElementById("accessory-file-info");

  // Live preview elements
  const previewCard = document.getElementById("preview-card");
  const previewPhotoWrap = document.getElementById("preview-photo-wrap");
  const previewPhoto = document.getElementById("preview-photo");
  const previewTag = document.getElementById("preview-tag");
  const previewTitle = document.getElementById("preview-title");
  const previewBody = document.getElementById("preview-body");
  const previewLink = document.getElementById("preview-link");
  const previewLinkText = document.getElementById("preview-link-text");

  let editingAdvert = null;
  let editingAccessory = null;
  let adverts = [];
  let accessories = [];
  let newsletterSubscribers = [];
  let toastTimer = null;
  let previewPhotoBlobUrl = null;

  // =========================================================
  // THEME SWITCHING (LIGHT DEFAULT, WORKS ON LOGIN & STUDIO)
  // =========================================================
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("learnotech_theme", theme);

    const isDark = theme === "dark";
    document.querySelectorAll(".theme-sun-icon").forEach(icon => icon.hidden = !isDark);
    document.querySelectorAll(".theme-moon-icon").forEach(icon => icon.hidden = isDark);
    document.querySelectorAll(".theme-text").forEach(txt => txt.textContent = isDark ? "Light" : "Dark");
  }

  const initialTheme = localStorage.getItem("learnotech_theme") || "light";
  applyTheme(initialTheme);

  [loginThemeToggle, headerThemeToggle].forEach(btn => {
    if (btn) {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") || "light";
        applyTheme(current === "dark" ? "light" : "dark");
      });
    }
  });

  // =========================================================
  // MOBILE DRAWER TOGGLE
  // =========================================================
  function toggleMobileSidebar(open) {
    if (appSidebar) appSidebar.classList.toggle("open", open);
    if (sidebarOverlay) sidebarOverlay.classList.toggle("open", open);
  }

  if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener("click", () => {
      const isOpen = appSidebar.classList.contains("open");
      toggleMobileSidebar(!isOpen);
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener("click", () => {
      toggleMobileSidebar(false);
    });
  }

  // =========================================================
  // NAVIGATION TAB SWITCHING VIA FIXED SIDEBAR
  // =========================================================
  const tabTitles = {
    "tab-overview": "Overview",
    "tab-adverts": "Updates & Adverts",
    "tab-accessories": "Sale Items & Catalog",
    "tab-newsletter": "Newsletter Subscribers",
    "tab-articles": "Articles",
    "tab-analytics": "Analytics",
    "tab-settings": "Settings"
  };

  function switchTab(tabId) {
    navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabId);
    });
    document.querySelectorAll(".tab-content").forEach((section) => {
      section.hidden = section.id !== tabId;
    });
    if (breadcrumbLabel && tabTitles[tabId]) {
      breadcrumbLabel.textContent = tabTitles[tabId];
    }
    toggleMobileSidebar(false);
  }

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchTab(btn.dataset.tab);
      if (btn.dataset.tab === "tab-overview") loadOverview();
    });
  });

  document.querySelectorAll("[data-open-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.querySelector(`.sidebar-nav .nav-item[data-tab="${button.dataset.openTab}"]`);
      if (target) target.click();
    });
  });

  // Notification Toast Helper
  function showToast(message, type = "info") {
    if (!message) {
      toast.hidden = true;
      return;
    }
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.className = `toast-box ${type}`;
    toast.hidden = false;
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 4000);
  }

  // Button loader helper
  function setButtonState(button, isLoading, loadingText = "Saving…", normalText = "Submit") {
    button.disabled = isLoading;
    const spinner = button.querySelector(".btn-spinner");
    const textSpan = button.querySelector(".btn-text");
    if (spinner) spinner.hidden = !isLoading;
    if (textSpan) textSpan.textContent = isLoading ? loadingText : normalText;
  }

  // API helper
  async function api(url, options = {}) {
    const settings = { ...options };
    settings.credentials = "same-origin";
    settings.headers = { Accept: "application/json", ...(settings.headers || {}) };
    const response = await fetch(url, settings);
    let result = null;
    try { result = await response.json(); } catch (_) {}
    if (!response.ok) {
      const msg = (result && (result.detail || result.message || result.error)) || `Server returned ${response.status}.`;
      const error = new Error(msg);
      error.status = response.status;
      throw error;
    }
    return result;
  }

  // Toggle authentication views (completely separate blank login vs 100vh app layout)
  function setSignedIn(signedIn) {
    loginScreen.hidden = signedIn;
    appLayout.hidden = !signedIn;
    if (signedInUserText) signedInUserText.textContent = signedIn ? "Admin session" : "Guest";
    const label = document.getElementById("signed-in-as");
    if (label) label.textContent = signedIn ? "Authenticated" : "";
  }

  // Live Preview Updating Engine
  function updateLivePreview() {
    if (!previewCard) return;

    // Tag
    const tagVal = advertTag.value.trim() || "What's new";
    previewTag.textContent = tagVal;

    // Title
    const titleVal = advertTitle.value.trim() || "Your Headline Appears Here";
    previewTitle.textContent = titleVal;

    // Body & Char count
    const bodyVal = advertBody.value;
    advertCharCount.textContent = `${bodyVal.length} / 600`;
    previewBody.textContent = bodyVal.trim() || "Type in the form to see your update rendered live exactly as customers will see it.";

    // Action button
    const btnText = advertButtonLabel.value.trim();
    const btnUrl = advertButtonUrl.value.trim();
    if (btnText || btnUrl) {
      previewLinkText.textContent = btnText || "Learn more";
      previewLink.href = btnUrl || "#";
      previewLink.hidden = false;
    } else {
      previewLinkText.textContent = "Learn more";
      previewLink.href = "#";
      previewLink.hidden = false;
    }

    // Photo preview
    let displayImageUrl = null;
    if (advertImage.files && advertImage.files[0]) {
      if (!previewPhotoBlobUrl) {
        previewPhotoBlobUrl = URL.createObjectURL(advertImage.files[0]);
      }
      displayImageUrl = previewPhotoBlobUrl;
    } else if (editingAdvert && editingAdvert.image_url) {
      displayImageUrl = editingAdvert.image_url;
    }

    if (displayImageUrl) {
      previewPhoto.src = displayImageUrl;
      previewPhotoWrap.hidden = false;
      previewCard.classList.add("has-photo");
    } else {
      previewPhotoWrap.hidden = true;
      previewCard.classList.remove("has-photo");
    }
  }

  // Forgot password toggle
  if (forgotPasswordButton && loginHelp) {
    forgotPasswordButton.addEventListener("click", () => {
      loginHelp.hidden = !loginHelp.hidden;
      forgotPasswordButton.setAttribute("aria-expanded", String(!loginHelp.hidden));
    });
  }

  // File dropzone handlers
  function setupDropzone(dropzone, fileInput, infoElement, onFileChanged) {
    if (!dropzone || !fileInput) return;
    
    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        infoElement.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
        infoElement.style.display = "block";
      } else {
        infoElement.textContent = "";
        infoElement.style.display = "none";
      }
      if (onFileChanged) onFileChanged();
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
      });
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
      });
    });

    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files.length) {
        fileInput.files = e.dataTransfer.files;
        fileInput.dispatchEvent(new Event('change'));
      }
    });
  }

  setupDropzone(advertDropzone, advertImage, advertFileInfo, () => {
    if (previewPhotoBlobUrl) {
      URL.revokeObjectURL(previewPhotoBlobUrl);
      previewPhotoBlobUrl = null;
    }
    updateLivePreview();
  });

  setupDropzone(accessoryDropzone, accessoryImage, accessoryFileInfo);

  // Live preview input events
  [advertTag, advertTitle, advertBody, advertButtonLabel, advertButtonUrl].forEach((elem) => {
    elem.addEventListener("input", updateLivePreview);
  });

  // Copy button helper with icon state transition
  function setupCopyButton(btn, targetElementId, successToast) {
    if (!btn) return;
    const targetElem = document.getElementById(targetElementId);
    if (!targetElem) return;
    const copySvg = btn.querySelector(".copy-svg");
    const checkSvg = btn.querySelector(".check-svg");
    const label = btn.querySelector(".copy-label");
    const originalLabel = label ? label.textContent : "";

    btn.addEventListener("click", async () => {
      const textToCopy = targetElem.textContent;
      try {
        await navigator.clipboard.writeText(textToCopy);
        btn.classList.add("copied");
        if (copySvg) copySvg.hidden = true;
        if (checkSvg) checkSvg.hidden = false;
        if (label) label.textContent = "Copied!";
        showToast(successToast, "success");
        setTimeout(() => {
          btn.classList.remove("copied");
          if (copySvg) copySvg.hidden = false;
          if (checkSvg) checkSvg.hidden = true;
          if (label) label.textContent = originalLabel;
        }, 2200);
      } catch (_) {
        showToast("Could not access clipboard. Please copy manually.", "error");
      }
    });
  }

  setupCopyButton(copySqlBtn, "sql-code-display", "Supabase SQL script copied to clipboard!");
  setupCopyButton(copyEnvBtn, "env-code-display", ".env configuration template copied to clipboard!");

  function invEsc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function renderInventory(items, target) {
    var searchEl = document.getElementById("inv-search");
    var catSel = document.getElementById("inv-cat");
    var q = searchEl ? searchEl.value.trim().toLowerCase() : "";
    var cat = catSel ? catSel.value : "";
    if (catSel) {
      var cats = Array.from(new Set(items.map(function (i) { return i.category; }).filter(Boolean))).sort();
      catSel.innerHTML = '<option value="">All categories</option>' + cats.map(function (c) { return '<option value="' + invEsc(c) + '">' + invEsc(c) + '</option>'; }).join("");
      catSel.value = cats.indexOf(cat) >= 0 ? cat : "";
      cat = catSel.value;
    }
    var shown = items.filter(function (i) {
      if (cat && i.category !== cat) return false;
      if (!q) return true;
      return ((i.name || "") + " " + (i.category || "") + " " + (i.description || "")).toLowerCase().indexOf(q) >= 0;
    });
    var count = document.getElementById("inv-count");
    if (count) count.textContent = shown.length + " of " + items.length + " items";
    if (!shown.length) { target.innerHTML = '<div class="inv-empty">No items found.</div>'; return; }
    var rows = shown.map(function (i) {
      var cur = i.currency || "USD";
      var price = (i.price === null || i.price === "" || i.price === undefined) ? "-" : cur + " " + Number(i.price).toFixed(2);
      var old = (i.old_price !== null && i.old_price !== undefined && i.old_price !== "") ? '<span class="inv-old">' + invEsc(cur + " " + Number(i.old_price).toFixed(2)) + '</span>' : "-";
      var rating = (i.rating !== null && i.rating !== undefined && i.rating !== "") ? "&#9733; " + Number(i.rating).toFixed(1) : "-";
      var reviews = (i.reviews !== null && i.reviews !== undefined && i.reviews !== "") ? invEsc(i.reviews) : "-";
      var photo = i.image_url ? '<img src="' + invEsc(i.image_url) + '" alt="" loading="lazy">' : "";
      var tag = '<span class="status-tag ' + (i.is_active ? "active" : "inactive") + '">' + (i.is_active ? "In Stock" : "Hidden") + '</span>';
      var id = invEsc(i.id);
      return '<tr><td>' + photo + '</td><td class="inv-name">' + invEsc(i.name) + '</td><td>' + invEsc(i.category) + '</td><td>' + invEsc(price) + '</td><td>' + old + '</td><td>' + rating + '</td><td>' + reviews + '</td>'
        + '<td><div class="inv-acts">' + tag + '<button type="button" class="btn btn-secondary btn-sm" data-kind="accessory" data-action="edit" data-id="' + id + '">Edit</button><button type="button" class="btn btn-danger btn-sm" data-kind="accessory" data-action="delete" data-id="' + id + '">Delete</button></div></td></tr>';
    }).join("");
    target.innerHTML = '<div class="inv-scroll"><table class="inv-table"><thead><tr><th>Photo</th><th>Name</th><th>Category</th><th>Price</th><th>Old price</th><th>Rating</th><th>Reviews</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  // Render Table Rows
  function renderRows(items, target, kind) {
    if (kind === "accessory") { renderInventory(items, target); return; }
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "data-empty";
      empty.textContent = kind === "advert" 
        ? "No adverts published yet. Fill in the form above to post your first update." 
        : "No sale items yet. Add accessories or parts using the form above.";
      target.replaceChildren(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    items.forEach((item) => {
      const row = document.createElement("article");
      row.className = "data-row";

      // Thumbnail
      if (item.image_url) {
        const image = document.createElement("img");
        image.className = "data-thumb";
        image.src = item.image_url;
        image.alt = item.title || item.name || "";
        image.loading = "lazy";
        row.appendChild(image);
      } else {
        const blank = document.createElement("div");
        blank.className = "data-thumb-empty";
        blank.textContent = "No photo";
        row.appendChild(blank);
      }

      // Details
      const details = document.createElement("div");
      details.className = "data-info";

      const titleRow = document.createElement("div");
      titleRow.className = "data-name-line";

      const title = document.createElement("h4");
      title.className = "data-name";
      title.textContent = item.title || item.name || "Item";

      const badge = document.createElement("span");
      badge.className = "status-tag " + (kind === "advert" 
        ? (item.published ? "published" : "draft") 
        : (item.is_active ? "active" : "inactive"));
      badge.textContent = kind === "advert"
        ? (item.published ? "Published" : "Draft")
        : (item.is_active ? "In Stock" : "Hidden");

      titleRow.append(title, badge);

      const meta = document.createElement("p");
      meta.className = "data-meta";
      if (kind === "advert") {
        meta.textContent = `${item.tag || "What's new"} · ${new Date(item.created_at).toLocaleDateString()}`;
      } else {
        const price = item.price === null || item.price === "" 
          ? "Price on request" 
          : `${item.currency || "USD"} ${Number(item.price).toFixed(2)}`;
        meta.textContent = `${item.category || "General"} · ${price}`;
      }

      details.append(titleRow, meta);
      row.appendChild(details);

      // Actions
      const actions = document.createElement("div");
      actions.className = "data-actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary btn-sm";
      editBtn.textContent = "Edit";
      editBtn.dataset.kind = kind;
      editBtn.dataset.action = "edit";
      editBtn.dataset.id = item.id;

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-danger btn-sm";
      deleteBtn.textContent = "Delete";
      deleteBtn.dataset.kind = kind;
      deleteBtn.dataset.action = "delete";
      deleteBtn.dataset.id = item.id;

      actions.append(editBtn, deleteBtn);
      row.appendChild(actions);

      fragment.appendChild(row);
    });

    target.replaceChildren(fragment);
  }

  function renderNewsletter() {
    if (!newsletterList) return;
    if (!newsletterSubscribers.length) {
      newsletterList.innerHTML = '<tr><td colspan="4" style="padding:24px;color:var(--text-muted);text-align:center">No newsletter subscribers yet.</td></tr>';
      return;
    }
    newsletterList.replaceChildren();
    newsletterSubscribers.forEach((subscriber) => {
      const row = document.createElement("tr");
      row.style.borderBottom = "1px solid var(--border)";
      const emailCell = document.createElement("td");
      emailCell.style.padding = "10px";
      emailCell.textContent = subscriber.email;
      const sourceCell = document.createElement("td");
      sourceCell.style.padding = "10px";
      sourceCell.textContent = subscriber.source || "website";
      const dateCell = document.createElement("td");
      dateCell.style.padding = "10px";
      dateCell.textContent = subscriber.created_at ? new Date(subscriber.created_at).toLocaleString() : "";
      const actionCell = document.createElement("td");
      actionCell.style.padding = "10px";
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn btn-danger btn-sm";
      deleteBtn.textContent = "Delete";
      deleteBtn.dataset.newsletterId = subscriber.id;
      actionCell.appendChild(deleteBtn);
      row.append(emailCell, sourceCell, dateCell, actionCell);
      newsletterList.appendChild(row);
    });
  }

  if (newsletterRefresh) {
    newsletterRefresh.addEventListener("click", async () => {
      try {
        newsletterSubscribers = await api("/api/admin/newsletter");
        if (newsletterCountBadge) newsletterCountBadge.textContent = String(newsletterSubscribers.length);
        renderNewsletter();
        showToast("Newsletter subscribers refreshed.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  if (newsletterList) {
    newsletterList.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-newsletter-id]");
      if (!button) return;
      if (!confirm("Remove this newsletter subscriber?")) return;
      try {
        await api(`/api/admin/newsletter/${encodeURIComponent(button.dataset.newsletterId)}`, { method: "DELETE" });
        newsletterSubscribers = await api("/api/admin/newsletter");
        if (newsletterCountBadge) newsletterCountBadge.textContent = String(newsletterSubscribers.length);
        renderNewsletter();
        showToast("Subscriber removed.", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  // Load Data
  async function loadData() {
    try {
      const [advs, accs, subscribers] = await Promise.all([
        api("/api/admin/adverts"),
        api("/api/admin/accessories"),
        api("/api/admin/newsletter")
      ]);
      adverts = Array.isArray(advs) ? advs : [];
      accessories = Array.isArray(accs) ? accs : [];
      newsletterSubscribers = Array.isArray(subscribers) ? subscribers : [];
      advertsCountBadge.textContent = String(adverts.length);
      accessoriesCountBadge.textContent = String(accessories.length);
      if (newsletterCountBadge) newsletterCountBadge.textContent = String(newsletterSubscribers.length);
      renderRows(adverts, postList, "advert");
      renderRows(accessories, accessoryList, "accessory");
      renderNewsletter();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function ovWavePath(pts, w, h, padY) {
    if (!pts.length) return { line: '', area: '', coords: [] };
    const max = Math.max(1, ...pts);
    const coords = pts.map((v, i) => {
      const x = pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w;
      const y = h - padY - ((Number(v) || 0) / max) * (h - padY * 2);
      return [x, y];
    });
    let d = `M ${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const [x1, y1] = coords[i];
      const [x2, y2] = coords[i + 1];
      const mx = ((x1 + x2) / 2).toFixed(1);
      d += ` C ${mx},${y1.toFixed(1)} ${mx},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
    }
    const area = `${d} L ${coords[coords.length - 1][0].toFixed(1)},${h} L ${coords[0][0].toFixed(1)},${h} Z`;
    return { line: d, area, coords };
  }

  function ovRingSvg(pct, color) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    const r = 28, c = 2 * Math.PI * r;
    return `<svg viewBox="0 0 68 68" aria-hidden="true"><circle class="ov-ring-bg" cx="34" cy="34" r="${r}"/><circle class="ov-ring-fg" cx="34" cy="34" r="${r}" stroke="${color}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p / 100)).toFixed(1)}"/></svg><div class="ov-ring-num">${p}%</div>`;
  }

  function ovDotsHtml(filled, colorClass) {
    const count = Math.max(0, Math.min(5, Math.round(filled)));
    let html = '';
    for (let i = 0; i < 5; i++) html += `<i class="${i < count ? colorClass : ''}"></i>`;
    return html;
  }

  function renderOverviewChart(series) {
    const points = Array.isArray(series) ? series.slice(-7) : [];
    const barsTarget = document.getElementById("ov-pill-bars");
    const dualTarget = document.getElementById("ov-wave-dual");
    const miniTarget = document.getElementById("ov-mini-waves");

    if (!points.length) {
      if (barsTarget) barsTarget.innerHTML = '<div class="ov-empty" style="grid-column:1/-1;padding:18px">No traffic recorded in the last 7 days.</div>';
      if (dualTarget) dualTarget.innerHTML = '<div class="ov-empty" style="padding:24px">No traffic recorded in the last 7 days.</div>';
      if (miniTarget) miniTarget.innerHTML = '<div class="ov-empty" style="padding:18px">No daily breakdown yet.</div>';
      return;
    }

    const maxViews = Math.max(1, ...points.map((p) => Number(p.views) || 0));
    if (barsTarget) {
      barsTarget.innerHTML = points.map((p) => {
        const v = Number(p.views) || 0;
        const pct = v > 0 ? Math.max(10, Math.round((v / maxViews) * 100)) : 0;
        const lbl = escapeHtml(String(p.day || "").slice(5) || String(p.day || ""));
        return `<div class="ov-cap-col" title="${escapeHtml(p.day)}: ${v} views"><div class="ov-cap-track"><div class="ov-cap-fill" style="height:${pct}%"></div></div><span class="ov-cap-lbl">${lbl}</span></div>`;
      }).join("");
    }

    const viewsArr = points.map((p) => Number(p.views) || 0);
    const visArr = points.map((p) => Number(p.visitors) || 0);
    const hasAnyTraffic = viewsArr.some((v) => v > 0) || visArr.some((v) => v > 0);
    const axisHtml = points.map((p) => `<span>${escapeHtml(String(p.day || "").slice(5))}</span>`).join("");

    if (dualTarget) {
      if (!hasAnyTraffic) {
        dualTarget.innerHTML = '<div class="ov-empty" style="padding:24px">No visits recorded in the last 7 days.</div>';
      } else {
        const w = 320, h = 128;
        const w1 = ovWavePath(viewsArr, w, h, 18);
        const w2 = ovWavePath(visArr, w, h, 18);
        const peakVal = Math.max(...viewsArr);
        const peakIdx = viewsArr.indexOf(peakVal);
        const peakPt = w1.coords[peakIdx] || [w / 2, h / 2];
        const lastPt = w2.coords[w2.coords.length - 1] || [w, h - 18];
        const lastVis = visArr[visArr.length - 1] || 0;
        dualTarget.innerHTML = `<svg class="ov-wave-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Traffic and visitors trend"><defs><linearGradient id="ov-g-pur" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a87cff" stop-opacity=".55"/><stop offset="100%" stop-color="#a87cff" stop-opacity=".04"/></linearGradient><linearGradient id="ov-g-pnk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff5a91" stop-opacity=".55"/><stop offset="100%" stop-color="#ff5a91" stop-opacity=".04"/></linearGradient></defs><path d="${w1.area}" fill="url(#ov-g-pur)"/><path d="${w1.line}" fill="none" stroke="#9d6bff" stroke-width="2.2"/><path d="${w2.area}" fill="url(#ov-g-pnk)"/><path d="${w2.line}" fill="none" stroke="#ff5a91" stroke-width="2.2"/><circle cx="${peakPt[0].toFixed(1)}" cy="${Math.max(14, peakPt[1]).toFixed(1)}" r="12" fill="#fff" stroke="#e2e8f0"/><text x="${peakPt[0].toFixed(1)}" y="${(Math.max(14, peakPt[1]) + 3.5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="800" fill="#334155">${peakVal}</text><circle cx="${Math.min(w - 14, lastPt[0]).toFixed(1)}" cy="${Math.max(14, lastPt[1]).toFixed(1)}" r="11" fill="#fff" stroke="#e2e8f0"/><text x="${Math.min(w - 14, lastPt[0]).toFixed(1)}" y="${(Math.max(14, lastPt[1]) + 3.5).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#ff4685">${lastVis}</text></svg><div class="ov-wave-axis">${axisHtml}</div><div class="ov-wave-legend"><span><i style="background:#9d6bff"></i>Views</span><span><i style="background:#ff5a91"></i>Visitors</span></div>`;
      }
    }

    if (miniTarget) {
      if (!hasAnyTraffic) {
        miniTarget.innerHTML = '<div class="ov-empty" style="padding:18px">No daily traffic yet.</div>';
      } else {
        const mw = 280, mh = 54;
        const m1 = ovWavePath(viewsArr, mw, mh, 6);
        const m2 = ovWavePath(visArr, mw, mh, 6);
        const sumViews = viewsArr.reduce((a, b) => a + b, 0);
        const sumVis = visArr.reduce((a, b) => a + b, 0);
        miniTarget.innerHTML = `<div><div class="ov-mini-wave-lbl"><span>Daily Views (7d)</span><b>${sumViews.toLocaleString()}</b></div><svg class="ov-mini-svg" viewBox="0 0 ${mw} ${mh}"><defs><linearGradient id="ov-mg-yel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f7c927" stop-opacity=".6"/><stop offset="100%" stop-color="#f7c927" stop-opacity=".05"/></linearGradient></defs><path d="${m1.area}" fill="url(#ov-mg-yel)"/><path d="${m1.line}" fill="none" stroke="#eab308" stroke-width="2"/></svg></div><div><div class="ov-mini-wave-lbl"><span>Daily Visitors (7d)</span><b>${sumVis.toLocaleString()}</b></div><svg class="ov-mini-svg" viewBox="0 0 ${mw} ${mh}"><defs><linearGradient id="ov-mg-mnt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#20d997" stop-opacity=".6"/><stop offset="100%" stop-color="#20d997" stop-opacity=".05"/></linearGradient></defs><path d="${m2.area}" fill="url(#ov-mg-mnt)"/><path d="${m2.line}" fill="none" stroke="#10b981" stroke-width="2"/></svg></div>`;
      }
    }
  }

  async function loadOverview() {
    const status = document.getElementById("overview-status");
    const content = document.getElementById("overview-content");
    if (!status || !content) return;
    status.hidden = false;
    status.className = "ov-loading";
    status.textContent = "Loading your dashboard…";
    content.hidden = true;
    try {
      const [overviewAdverts, overviewAccessories, overviewSubscribers, overviewArticles] = await Promise.all([
        api("/api/admin/adverts"),
        api("/api/admin/accessories"),
        api("/api/admin/newsletter"),
        api("/api/admin/articles").catch(() => [])
      ]);
      const advertsList = Array.isArray(overviewAdverts) ? overviewAdverts : [];
      const accessoriesList = Array.isArray(overviewAccessories) ? overviewAccessories : [];
      const subscribersList = Array.isArray(overviewSubscribers) ? overviewSubscribers : [];
      const articlesList = Array.isArray(overviewArticles) ? overviewArticles : [];

      const publishedAdverts = advertsList.filter((item) => item.published === 1 || item.published === true || item.published === "1").length;
      const activeAccessories = accessoriesList.filter((item) => item.is_active === 1 || item.is_active === true || item.is_active === "1").length;
      const publishedArticles = articlesList.filter((item) => item.published === 1 || item.published === true || item.published === "1").length;
      const number = (value) => Number(value || 0).toLocaleString();

      const advPct = advertsList.length ? Math.round((publishedAdverts / advertsList.length) * 100) : 0;
      const accPct = accessoriesList.length ? Math.round((activeAccessories / accessoriesList.length) * 100) : 0;
      const artPct = articlesList.length ? Math.round((publishedArticles / articlesList.length) * 100) : 0;

      document.getElementById("ov-adverts").textContent = `${number(publishedAdverts)} of ${number(advertsList.length)} published`;
      document.getElementById("ov-products").textContent = `${number(activeAccessories)} of ${number(accessoriesList.length)} active`;
      document.getElementById("ov-subscribers").textContent = number(subscribersList.length);
      document.getElementById("ov-articles").textContent = number(articlesList.length);

      document.getElementById("ov-dots-adv").innerHTML = ovDotsHtml(Math.round(advPct / 20), "mint");
      document.getElementById("ov-dots-acc").innerHTML = ovDotsHtml(Math.round(accPct / 20), "purple");

      document.getElementById("ov-pct-adv").textContent = `${advPct}%`;
      document.getElementById("ov-lbl-adv").textContent = `Published adverts (${number(publishedAdverts)}/${number(advertsList.length)})`;
      document.getElementById("ov-bar-adv").style.width = `${advPct}%`;

      document.getElementById("ov-pct-acc").textContent = `${accPct}%`;
      document.getElementById("ov-lbl-acc").textContent = `Active catalog (${number(activeAccessories)}/${number(accessoriesList.length)})`;
      document.getElementById("ov-bar-acc").style.width = `${accPct}%`;

      document.getElementById("ov-ring-adv").innerHTML = ovRingSvg(advPct, "#f7c927");
      document.getElementById("ov-ring-acc").innerHTML = ovRingSvg(accPct, "#1ee09c");
      document.getElementById("ov-ring-art").innerHTML = ovRingSvg(artPct, "#8b5cf6");

      content.hidden = false;
      status.hidden = true;

      try {
        const analytics = await api("/api/admin/analytics?days=7");
        const totals = analytics.totals || {};
        document.getElementById("ov-views").textContent = number(totals.views);
        document.getElementById("ov-visitors").textContent = number(totals.visitors);
        document.getElementById("ov-today").textContent = number(totals.todayViews);
        document.getElementById("ov-today-note").textContent = `${number(totals.todayVisitors)} visitors today`;
        renderOverviewChart(analytics.series);

        const devices = Array.isArray(analytics.devices) ? analytics.devices : [];
        const pages = Array.isArray(analytics.pages) ? analytics.pages.slice(0, 5) : [];
        const arcSource = devices.length ? devices.slice(0, 3) : pages.slice(0, 3);
        const arcCaption = document.getElementById("ov-arc-caption");
        if (arcCaption) arcCaption.textContent = devices.length ? "Top device" : "Top page";

        const totalArc = Math.max(1, arcSource.reduce((s, x) => s + (Number(x.n) || 0), 0));
        const arcColors = ["#9d6bff", "#ff5a91", "#f7c927"];
        const arcsList = document.getElementById("ov-arcs-list");
        const arcsSvg = document.getElementById("ov-arcs-svg");
        const topShareEl = document.getElementById("ov-top-share");

        if (arcsList && arcsSvg && topShareEl) {
          if (!arcSource.length) {
            arcsList.innerHTML = '<div class="ov-empty" style="padding:8px">No visitor device data yet.</div>';
            arcsSvg.innerHTML = '';
            topShareEl.textContent = '0%';
          } else {
            arcsList.innerHTML = arcSource.map((d, idx) => {
              const pct = Math.round(((Number(d.n) || 0) / totalArc) * 100);
              return `<div class="ov-arc-row"><div class="ov-arc-name"><i class="ov-arc-dot" style="background:${arcColors[idx]}"></i><span>${escapeHtml(d.name)}</span></div><span class="ov-arc-val">${pct}%</span></div>`;
            }).join("");
            topShareEl.textContent = `${Math.round(((Number(arcSource[0].n) || 0) / totalArc) * 100)}%`;
            const radii = [50, 38, 26];
            arcsSvg.innerHTML = arcSource.map((d, idx) => {
              const r = radii[idx];
              const semi = Math.PI * r;
              const ratio = (Number(d.n) || 0) / totalArc;
              return `<path d="M ${60 - r},64 A ${r},${r} 0 0,1 ${60 + r},64" fill="none" stroke="#e9eef7" stroke-width="5" stroke-linecap="round"/><path d="M ${60 - r},64 A ${r},${r} 0 0,1 ${60 + r},64" fill="none" stroke="${arcColors[idx]}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${semi.toFixed(1)}" stroke-dashoffset="${(semi * (1 - ratio)).toFixed(1)}"/>`;
            }).join("");
          }
        }

        const pbTarget = document.getElementById("ov-pages-bars");
        if (pbTarget) {
          if (!pages.length) {
            pbTarget.innerHTML = '<div class="ov-empty" style="grid-column:1/-1;padding:12px">No page visits recorded yet.</div>';
          } else {
            const maxP = Math.max(1, ...pages.map((p) => Number(p.n) || 0));
            pbTarget.innerHTML = pages.map((p) => {
              const v = Number(p.n) || 0;
              const pct = v > 0 ? Math.max(10, Math.round((v / maxP) * 100)) : 0;
              const shortName = String(p.name || "/").replace(/^\//, "").replace(/\.html$/i, "") || "home";
              return `<div class="ov-pb-col" title="${escapeHtml(p.name)}: ${v} views"><div class="ov-pb-track"><div class="ov-pb-fill" style="height:${pct}%"></div></div><span class="ov-pb-lbl">${escapeHtml(shortName)}</span></div>`;
            }).join("");
          }
        }
      } catch (analyticsError) {
        document.getElementById("ov-views").textContent = "—";
        document.getElementById("ov-visitors").textContent = "—";
        document.getElementById("ov-today").textContent = "—";
        document.getElementById("ov-today-note").textContent = "Analytics unavailable";
        renderOverviewChart([]);
        const arcsList = document.getElementById("ov-arcs-list");
        const pbTarget = document.getElementById("ov-pages-bars");
        if (arcsList) arcsList.innerHTML = `<div class="ov-error" style="padding:8px">${escapeHtml(analyticsError.message)}</div>`;
        if (pbTarget) pbTarget.innerHTML = `<div class="ov-error" style="grid-column:1/-1;padding:8px">Analytics unavailable</div>`;
      }
    } catch (error) {
      status.className = "ov-error";
      status.textContent = `Dashboard data could not be loaded: ${error.message}`;
    }
  }

  const overviewRefresh = document.getElementById("overview-refresh");
  if (overviewRefresh) overviewRefresh.addEventListener("click", loadOverview);

  // Check Supabase / SQLite System Status
  async function checkSystemStatus() {
    try {
      const status = await api("/api/admin/system-status");
      if (status.database === "supabase") {
        dbDot.className = "db-dot active";
        dbStatusText.textContent = "Supabase Connected";
        if (supabaseStatusDetail) {
          supabaseStatusDetail.innerHTML = `
            <div style="display:flex; align-items:center; gap:8px; color:var(--supabase); margin-bottom:6px">
              <span style="font-weight:600">● Connected to Supabase PostgreSQL &amp; Cloud Storage</span>
            </div>
            <div><strong>Endpoint:</strong> <code>${status.supabaseUrl || 'Configured'}</code></div>
            <div><strong>Storage Bucket:</strong> <code>${status.supabaseBucket}</code></div>
          `;
        }
      } else {
        dbDot.className = "db-dot";
        dbStatusText.textContent = "Local SQLite Mode";
        if (supabaseStatusDetail) {
          supabaseStatusDetail.innerHTML = `
            <div style="display:flex; align-items:center; gap:8px; color:var(--text-muted); margin-bottom:6px">
              <span style="font-weight:600">● Running in Local SQLite &amp; Local Storage Mode</span>
            </div>
          `;
        }
      }
    } catch (_) {
      dbStatusText.textContent = "Server Online";
    }
  }

  async function uploadMediaDirect(file) {
    let signed;
    try {
      signed = await api("/api/admin/media/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size })
      });
    } catch (error) {
      if (error.status === 503 && error.message === "Direct uploads require Supabase Storage.") return null;
      throw error;
    }

    const response = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file
    });
    if (!response.ok) throw new Error(`Storage upload failed (${response.status}).`);
    return signed.publicUrl;
  }

  async function getItemRequestData(fields, imageFile, currentImageUrl) {
    fields.imageUrl = currentImageUrl || null;
    if (imageFile) {
      const imageUrl = await uploadMediaDirect(imageFile);
      if (imageUrl) {
        fields.imageUrl = imageUrl;
        return { body: JSON.stringify(fields), headers: { "Content-Type": "application/json" } };
      }

      const formData = new FormData();
      Object.entries(fields).forEach(([key, value]) => formData.append(key, value == null ? "" : String(value)));
      formData.append("image", imageFile);
      return { body: formData };
    }
    return { body: JSON.stringify(fields), headers: { "Content-Type": "application/json" } };
  }

  function getAdvertFormData() {
    return getItemRequestData({
      tag: advertTag.value.trim() || "What's new",
      title: advertTitle.value.trim(),
      body: advertBody.value.trim(),
      buttonLabel: advertButtonLabel.value.trim(),
      buttonUrl: advertButtonUrl.value.trim(),
      published: advertPublished.checked
    }, advertImage.files && advertImage.files[0], editingAdvert && editingAdvert.image_url);
  }

  function getAccessoryFormData() {
    return getItemRequestData({
      name: document.getElementById("accessory-name").value.trim(),
      category: document.getElementById("accessory-category").value,
      description: document.getElementById("accessory-description").value.trim(),
      price: document.getElementById("accessory-price").value,
      currency: document.getElementById("accessory-currency").value.trim() || "USD",
      oldPrice: document.getElementById("accessory-old-price").value,
      rating: document.getElementById("accessory-rating").value,
      reviews: document.getElementById("accessory-reviews").value,
      sortOrder: document.getElementById("accessory-sort-order").value || "0",
      isActive: document.getElementById("accessory-active").checked
    }, accessoryImage.files && accessoryImage.files[0], editingAccessory && editingAccessory.image_url);
  }

  function resetAdvert() {
    editingAdvert = null;
    advertForm.reset();
    advertTag.value = "What's new";
    advertPublished.checked = true;
    advertFileInfo.style.display = "none";
    advertFileInfo.textContent = "";
    document.getElementById("editor-title").textContent = "Create an advert";
    setButtonState(saveAdvert, false, "Publishing…", "Publish update");
    cancelEdit.hidden = true;
    if (previewPhotoBlobUrl) {
      URL.revokeObjectURL(previewPhotoBlobUrl);
      previewPhotoBlobUrl = null;
    }
    updateLivePreview();
  }

  function resetAccessory() {
    var invM = document.getElementById("inv-modal"); if (invM) invM.classList.remove("inv-open");
    editingAccessory = null;
    accessoryForm.reset();
    document.getElementById("accessory-currency").value = "USD";
  document.getElementById("accessory-old-price").value = ""; document.getElementById("accessory-rating").value = ""; document.getElementById("accessory-reviews").value = "";
    document.getElementById("accessory-sort-order").value = "0";
    document.getElementById("accessory-active").checked = true;
    accessoryFileInfo.style.display = "none";
    accessoryFileInfo.textContent = "";
    document.getElementById("accessory-editor-title").textContent = "Add an item for sale";
    setButtonState(saveAccessory, false, "Saving…", "Save item");
    cancelAccessoryEdit.hidden = true;
  }

  // Login handler
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setButtonState(loginSubmitBtn, true, "Signing In…", "Sign In");
    try {
      await api("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: document.getElementById("login-username").value.trim(),
          password: document.getElementById("login-password").value
        })
      });
      setSignedIn(true);
      await loadData();
      await loadOverview();
      await checkSystemStatus();
      showToast("Signed in successfully.", "success");
    } catch (error) {
      setSignedIn(false);
      showToast(error.message, "error");
    } finally {
      setButtonState(loginSubmitBtn, false, "Signing In…", "Sign In");
    }
  });

  // Advert submit handler (with loader feedback)
  advertForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const isEdit = Boolean(editingAdvert);
    setButtonState(saveAdvert, true, isEdit ? "Updating advert…" : "Publishing advert…", isEdit ? "Save changes" : "Publish update");
    try {
      const url = isEdit ? `/api/admin/adverts/${encodeURIComponent(editingAdvert.id)}` : "/api/admin/adverts";
      const requestData = await getAdvertFormData();
      await api(url, {
        method: isEdit ? "PUT" : "POST",
        ...requestData
      });
      resetAdvert();
      await loadData();
      showToast(isEdit ? "Advert updated in Supabase." : "Update published to Supabase.", "success");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setButtonState(saveAdvert, false, isEdit ? "Updating advert…" : "Publishing advert…", isEdit ? "Save changes" : "Publish update");
    }
  });

  // Accessory submit handler (with loader feedback)
  accessoryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const isEdit = Boolean(editingAccessory);
    setButtonState(saveAccessory, true, isEdit ? "Updating item…" : "Saving item…", isEdit ? "Save changes" : "Save item");
    try {
      if (!isEdit && (!accessoryImage.files || !accessoryImage.files[0])) {
        throw new Error("Choose a photo for this item.");
      }
      const url = isEdit ? `/api/admin/accessories/${encodeURIComponent(editingAccessory.id)}` : "/api/admin/accessories";
      const requestData = await getAccessoryFormData();
      await api(url, {
        method: isEdit ? "PUT" : "POST",
        ...requestData
      });
      resetAccessory();
      await loadData();
      showToast(isEdit ? "Item updated in Supabase." : "Item added to Supabase.", "success");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setButtonState(saveAccessory, false, isEdit ? "Updating item…" : "Saving item…", isEdit ? "Save changes" : "Save item");
    }
  });

  // Edit Handlers
  function editAdvert(item) {
    editingAdvert = item;
    advertTag.value = item.tag || "What's new";
    advertTitle.value = item.title || "";
    advertBody.value = item.body || "";
    advertButtonLabel.value = item.button_label || "";
    advertButtonUrl.value = item.button_url || "";
    advertPublished.checked = Boolean(item.published);
    advertImage.value = "";
    if (item.image_url) {
      advertFileInfo.textContent = "Current image will be kept unless replaced.";
      advertFileInfo.style.display = "block";
    } else {
      advertFileInfo.style.display = "none";
    }
    document.getElementById("editor-title").textContent = "Edit Advert";
    setButtonState(saveAdvert, false, "Saving…", "Save changes");
    cancelEdit.hidden = false;

    switchTab("tab-adverts");
    updateLivePreview();
  }

  function editAccessory(item) {
    editingAccessory = item;
    document.getElementById("accessory-name").value = item.name || "";
    const categorySelect = document.getElementById("accessory-category");
    if (item.category && !Array.from(categorySelect.options).some(o => o.value === item.category)) {
      const opt = document.createElement("option");
      opt.value = item.category;
      opt.textContent = item.category;
      categorySelect.appendChild(opt);
    }
    categorySelect.value = item.category || "Other";
    document.getElementById("accessory-description").value = item.description || "";
    document.getElementById("accessory-price").value = item.price ?? "";
    document.getElementById("accessory-currency").value = item.currency || "USD";
  document.getElementById("accessory-old-price").value = item.old_price ?? ""; document.getElementById("accessory-rating").value = item.rating ?? ""; document.getElementById("accessory-reviews").value = item.reviews ?? "";
    document.getElementById("accessory-sort-order").value = item.sort_order ?? 0;
    document.getElementById("accessory-active").checked = Boolean(item.is_active);
    accessoryImage.value = "";
    if (item.image_url) {
      accessoryFileInfo.textContent = "Current photo will be kept unless replaced.";
      accessoryFileInfo.style.display = "block";
    } else {
      accessoryFileInfo.style.display = "none";
    }
    document.getElementById("accessory-editor-title").textContent = "Edit Item";
    setButtonState(saveAccessory, false, "Saving…", "Save changes");
    cancelAccessoryEdit.hidden = false;

    switchTab("tab-accessories");
  }

  cancelEdit.addEventListener("click", resetAdvert);
  cancelAccessoryEdit.addEventListener("click", resetAccessory);

  // Sign out handler
  signOutBtn.addEventListener("click", async () => {
    try { await api("/api/admin/logout", { method: "POST" }); } catch (_) {}
    setSignedIn(false);
    resetAdvert();
    resetAccessory();
    showToast("Signed out of Studio.");
  });

  // Table action delegation (Edit & Delete)
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-kind]");
    if (!button) return;
    const kind = button.dataset.kind;
    const action = button.dataset.action;
    const id = button.dataset.id;
    const list = kind === "advert" ? adverts : accessories;
    const item = list.find(entry => entry.id === id);
    if (!item) return;

    if (action === "edit") {
      if (kind === "advert") editAdvert(item);
      else editAccessory(item);
      return;
    }

    if (action === "delete") {
      const title = item.title || item.name || "this item";
      if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;
      button.disabled = true;
      try {
        const resource = kind === "advert" ? "adverts" : "accessories";
        await api(`/api/admin/${resource}/${encodeURIComponent(item.id)}`, { method: "DELETE" });
        await loadData();
        showToast(kind === "advert" ? "Advert deleted." : "Item removed.", "success");
      } catch (error) {
        button.disabled = false;
        showToast(error.message, "error");
      }
    }
  });

  // Inventory top bar + pop-up form
  (function () {
    var m = document.getElementById("inv-modal");
    function $(id) { return document.getElementById(id); }
    $("inv-search").addEventListener("input", function () { renderInventory(accessories, accessoryList); });
    $("inv-cat").addEventListener("change", function () { renderInventory(accessories, accessoryList); });
    $("inv-refresh").addEventListener("click", function () { loadData(); });
    $("inv-add").addEventListener("click", function () { resetAccessory(); m.classList.add("inv-open"); });
    $("inv-close").addEventListener("click", function () { resetAccessory(); });
    m.addEventListener("click", function (e) { if (e.target === m) resetAccessory(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && m.classList.contains("inv-open")) resetAccessory(); });
    document.addEventListener("click", function (e) {
      var b = e.target.closest('button[data-kind="accessory"][data-action="edit"]');
      if (b) m.classList.add("inv-open");
    });
  })();

  // Initialization
  async function initialize() {
    updateLivePreview();
    checkSystemStatus();
    try {
      const state = await api("/api/admin/session");
      if (state.authenticated) {
        setSignedIn(true);
        await loadData();
        await loadOverview();
      } else {
        setSignedIn(false);
      }
    } catch (_) {
      setSignedIn(false);
    }
  }

  initialize();
})();

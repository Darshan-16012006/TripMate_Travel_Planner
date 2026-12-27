/**
 * TripMate Admin Dashboard Logic (Redesigned Theme-Safe Edition)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const ui = window.TripMateUI;
  const loadingEl = document.getElementById('admin-loading');
  const appEl = document.getElementById('admin-app');

  const user = await window.TripMateAuth.loadUser();
  if (!user) {
    window.location.href = '/login?next=/admin';
    return;
  }
  if (user.role !== 'admin') {
    loadingEl.innerHTML = `
      <div class="max-w-md mx-auto p-8 rounded-3xl tm-surface border border-rose-500/35 shadow-xl text-center">
        <h2 class="font-display text-2xl font-extrabold text-rose-500">Access Denied</h2>
        <p class="mt-2 text-sm tm-muted">This portal is restricted to TripMate Administrators only.</p>
        <a href="/dashboard" class="mt-5 inline-block tm-btn-primary px-6 py-2.5 rounded-2xl font-bold text-sm">Go to User Dashboard</a>
      </div>`;
    return;
  }

  document.getElementById('admin-email-label').textContent = user.email;
  loadingEl.classList.add('hidden');
  appEl.classList.remove('hidden');

  let categories = [];
  let destinations = [];

  function switchTab(tabName) {
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.adminTab === tabName);
    });
    document.querySelectorAll('.admin-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
    });
    if (tabName === 'overview') loadStats();
    if (tabName === 'destinations') loadDestinations();
    if (tabName === 'categories') loadCategories();
    if (tabName === 'users') loadUsers();
    if (tabName === 'trips') loadAllTrips();
    if (tabName === 'messages') loadMessages();
  }

  document.querySelectorAll('.admin-tab-btn').forEach((btn) =>
    btn.addEventListener('click', () => switchTab(btn.dataset.adminTab))
  );

  async function loadStats() {
    const grid = document.getElementById('admin-stats-grid');
    try {
      const res = await ui.apiFetch('/api/admin/stats');
      const s = res.stats;
      const badge = document.getElementById('nav-unread-badge');
      badge.textContent = s.unread_messages;
      badge.classList.toggle('hidden', !s.unread_messages);

      const cards = [
        { label: 'Total Destinations', value: s.total_destinations, sub: 'Live in Explore', grad: 'from-sky-500 to-cyan-500', tab: 'destinations' },
        { label: 'Total Users', value: s.total_users, sub: 'Registered accounts', grad: 'from-indigo-500 to-blue-600', tab: 'users' },
        { label: 'Total Trips', value: s.total_trips, sub: 'Planned by travelers', grad: 'from-teal-500 to-emerald-500', tab: 'trips' },
        { label: 'Categories', value: s.total_categories, sub: 'Active travel themes', grad: 'from-cyan-500 to-sky-600', tab: 'categories' },
        { label: 'Contact Messages', value: `${s.total_messages}`, sub: `${s.unread_messages} unread`, grad: 'from-rose-500 to-pink-600', tab: 'messages' },
        { label: 'Total Planned Budget', value: ui.formatCurrency(s.total_planned_budget), sub: 'Across all trips', grad: 'from-amber-500 to-orange-500', tab: 'trips' },
      ];

      grid.innerHTML = cards
        .map(
          (c) => `
          <button type="button" data-jump-tab="${c.tab}" class="tm-card text-left rounded-3xl p-6 cursor-pointer relative overflow-hidden">
            <div class="h-1.5 w-14 rounded-full bg-gradient-to-r ${c.grad}"></div>
            <p class="mt-4 text-xs font-bold uppercase tracking-wider tm-muted">${ui.escapeHtml(c.label)}</p>
            <p class="mt-1 font-display text-3xl font-extrabold tm-heading">${ui.escapeHtml(String(c.value))}</p>
            <p class="mt-1 text-xs font-semibold text-sky-500">${ui.escapeHtml(c.sub)} &rarr;</p>
          </button>`
        )
        .join('');

      grid.querySelectorAll('[data-jump-tab]').forEach((b) =>
        b.addEventListener('click', () => switchTab(b.dataset.jumpTab))
      );
    } catch (err) {
      grid.innerHTML = `<p class="col-span-full text-rose-500 text-sm font-bold">${ui.escapeHtml(err.message)}</p>`;
    }
  }

  // Destination Modal & CRUD
  const destModal = document.getElementById('dest-modal');
  const destForm = document.getElementById('dest-form');
  const imgFileInput = document.getElementById('df-image-file');
  const imgPreview = document.getElementById('df-img-preview');
  const imgUrlInput = document.getElementById('df-image-url');
  const dfSaveBtn = document.getElementById('df-save-btn');

  function populateCategoryOptions() {
    document.getElementById('df-category').innerHTML = categories
      .map((c) => `<option value="${ui.escapeHtml(c.id)}">${ui.escapeHtml(c.name)}</option>`)
      .join('');
  }

  const closeDestModal = () => destModal.classList.add('hidden');
  document.getElementById('close-dest-modal').addEventListener('click', closeDestModal);
  document.getElementById('cancel-dest-modal').addEventListener('click', closeDestModal);

  imgFileInput.addEventListener('change', () => {
    const file = imgFileInput.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      ui.showToast('Image must be 4 MB or smaller.', 'warning');
      imgFileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => (imgPreview.src = e.target.result);
    reader.readAsDataURL(file);
  });

  imgUrlInput.addEventListener('input', () => {
    if (!imgFileInput.files?.length && imgUrlInput.value.trim()) {
      imgPreview.src = imgUrlInput.value.trim();
    }
  });

  async function openDestModal(editId = null) {
    if (!categories.length) await loadCategories();
    populateCategoryOptions();
    destForm.reset();
    document.getElementById('df-id').value = '';
    imgFileInput.value = '';

    if (editId) {
      const d = destinations.find((x) => x.id === editId);
      if (!d) return;
      document.getElementById('dest-modal-title').textContent = `Edit Destination: ${d.name}`;
      dfSaveBtn.textContent = 'Update Destination';
      document.getElementById('df-id').value = d.id;
      document.getElementById('df-name').value = d.name;
      document.getElementById('df-category').value = d.category_id || '';
      document.getElementById('df-country').value = d.country || 'India';
      document.getElementById('df-state').value = d.state || '';
      document.getElementById('df-city').value = d.city || '';
      document.getElementById('df-best-time').value = d.best_time_to_visit || '';
      document.getElementById('df-budget').value = d.estimated_budget ?? 0;
      document.getElementById('df-attractions').value = d.tourist_attractions || '';
      document.getElementById('df-description').value = d.description || '';
      imgUrlInput.value = d.image_url || '';
      imgPreview.src = d.image_url || ui.FALLBACK_IMAGE;
    } else {
      document.getElementById('dest-modal-title').textContent = 'Add New Destination';
      dfSaveBtn.textContent = 'Add Destination';
      document.getElementById('df-country').value = 'India';
      imgPreview.src = ui.FALLBACK_IMAGE;
    }
    destModal.classList.remove('hidden');
  }

  document.getElementById('open-add-dest-btn').addEventListener('click', () => openDestModal(null));
  document.getElementById('quick-add-dest-btn').addEventListener('click', () => {
    switchTab('destinations');
    openDestModal(null);
  });

  destForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('df-id').value;
    const file = imgFileInput.files?.[0];
    const urlVal = imgUrlInput.value.trim();

    if (!editId && !file && !urlVal) {
      return ui.showToast('Please upload a destination image or provide an image URL.', 'warning');
    }

    const formData = new FormData();
    formData.append('name', document.getElementById('df-name').value.trim());
    formData.append('category_id', document.getElementById('df-category').value);
    formData.append('country', document.getElementById('df-country').value.trim());
    formData.append('state', document.getElementById('df-state').value.trim());
    formData.append('city', document.getElementById('df-city').value.trim());
    formData.append('best_time_to_visit', document.getElementById('df-best-time').value.trim());
    formData.append('estimated_budget', document.getElementById('df-budget').value);
    formData.append('tourist_attractions', document.getElementById('df-attractions').value.trim());
    formData.append('description', document.getElementById('df-description').value.trim());

    if (file) formData.append('image', file);
    else if (urlVal) formData.append('image_url', urlVal);

    ui.setButtonLoading(dfSaveBtn, true, file ? 'Uploading Image...' : 'Saving...');
    try {
      const res = await ui.apiFetch(
        editId ? `/api/admin/destinations/${editId}` : '/api/admin/destinations',
        { method: editId ? 'PUT' : 'POST', body: formData }
      );
      ui.showToast(res.message, 'success');
      closeDestModal();
      await loadDestinations();
      loadStats();
    } catch (err) {
      ui.showToast(err.message, 'error');
    } finally {
      ui.setButtonLoading(dfSaveBtn, false);
    }
  });

  async function loadDestinations() {
    const tbody = document.getElementById('admin-destinations-tbody');
    tbody.innerHTML = '<tr><td colspan="6" class="px-5 py-8 text-center tm-muted">Loading destinations...</td></tr>';
    try {
      const res = await ui.apiFetch('/api/destinations?limit=100');
      destinations = res.destinations || [];
      if (!destinations.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-5 py-10 text-center tm-muted">No destinations yet. Click "+ Add Destination" above.</td></tr>';
        return;
      }

      tbody.innerHTML = destinations
        .map(
          (d) => `
          <tr class="tm-table-row transition">
            <td class="px-5 py-3.5">
              <div class="flex items-center gap-3">
                <img src="${ui.safeImgSrc(d.image_url)}" alt="${ui.escapeHtml(d.name)}" onerror="this.onerror=null;this.src='${ui.FALLBACK_IMAGE}';" class="w-14 h-10 rounded-xl object-cover shrink-0 border tm-border" />
                <div>
                  <a href="/destination?slug=${encodeURIComponent(d.slug)}" target="_blank" class="font-bold tm-heading hover:text-sky-500">${ui.escapeHtml(d.name)}</a>
                  <p class="text-[11px] tm-muted line-clamp-1 max-w-[180px]">${ui.escapeHtml(d.tourist_attractions)}</p>
                </div>
              </div>
            </td>
            <td class="px-4 py-3.5 tm-text-secondary">${ui.escapeHtml(d.city)}, ${ui.escapeHtml(d.country)}</td>
            <td class="px-4 py-3.5"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-600 dark:text-sky-300">${ui.escapeHtml(d.categories?.name || '—')}</span></td>
            <td class="px-4 py-3.5 font-bold tm-heading">${ui.formatCurrency(d.estimated_budget)}</td>
            <td class="px-4 py-3.5 text-xs tm-muted">${ui.escapeHtml(d.best_time_to_visit)}</td>
            <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
              <button type="button" data-edit-dest="${d.id}" class="px-3 py-1 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-300 text-xs font-bold hover:bg-sky-500/25 cursor-pointer">Edit / Image</button>
              <button type="button" data-del-dest="${d.id}" class="px-3 py-1 rounded-lg bg-rose-500/15 text-rose-500 text-xs font-bold hover:bg-rose-500/25 cursor-pointer">Delete</button>
            </td>
          </tr>`
        )
        .join('');

      tbody.querySelectorAll('[data-edit-dest]').forEach((b) =>
        b.addEventListener('click', () => openDestModal(b.dataset.editDest))
      );
      tbody.querySelectorAll('[data-del-dest]').forEach((b) => {
        b.addEventListener('click', async () => {
          const d = destinations.find((x) => x.id === b.dataset.delDest);
          const ok = await ui.confirmDialog({
            title: 'Delete Destination?',
            message: `Permanently delete "${d?.name}" and remove its image from Supabase Storage?`,
            confirmText: 'Delete',
          });
          if (!ok) return;
          try {
            const res = await ui.apiFetch(`/api/admin/destinations/${b.dataset.delDest}`, { method: 'DELETE' });
            ui.showToast(res.message, 'success');
            await loadDestinations();
            loadStats();
          } catch (err) {
            ui.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="px-5 py-6 text-center text-rose-500">${ui.escapeHtml(err.message)}</td></tr>`;
    }
  }

  // Categories CRUD
  const catForm = document.getElementById('category-form');
  const catCancelBtn = document.getElementById('cat-cancel-edit');
  const resetCategoryForm = () => {
    catForm.reset();
    document.getElementById('cat-id').value = '';
    document.getElementById('cat-form-title').textContent = 'Add New Category';
    catCancelBtn.classList.add('hidden');
  };
  catCancelBtn.addEventListener('click', resetCategoryForm);

  async function loadCategories() {
    const tbody = document.getElementById('admin-categories-tbody');
    try {
      const res = await ui.apiFetch('/api/categories');
      categories = res.categories || [];
      populateCategoryOptions();
      tbody.innerHTML = categories
        .map(
          (c) => `
          <tr class="tm-table-row transition">
            <td class="px-5 py-3.5 font-bold tm-heading">${ui.escapeHtml(c.name)}</td>
            <td class="px-4 py-3.5 text-xs tm-muted"><code>${ui.escapeHtml(c.slug)}</code></td>
            <td class="px-4 py-3.5 text-xs tm-text-secondary">${ui.escapeHtml(c.description || '—')}</td>
            <td class="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
              <button type="button" data-edit-cat="${c.id}" class="px-3 py-1 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-300 text-xs font-bold cursor-pointer">Edit</button>
              <button type="button" data-del-cat="${c.id}" class="px-3 py-1 rounded-lg bg-rose-500/15 text-rose-500 text-xs font-bold cursor-pointer">Delete</button>
            </td>
          </tr>`
        )
        .join('');

      tbody.querySelectorAll('[data-edit-cat]').forEach((b) => {
        b.addEventListener('click', () => {
          const c = categories.find((x) => x.id === b.dataset.editCat);
          if (!c) return;
          document.getElementById('cat-id').value = c.id;
          document.getElementById('cat-name').value = c.name;
          document.getElementById('cat-desc').value = c.description || '';
          document.getElementById('cat-form-title').textContent = `Edit Category: ${c.name}`;
          catCancelBtn.classList.remove('hidden');
        });
      });

      tbody.querySelectorAll('[data-del-cat]').forEach((b) => {
        b.addEventListener('click', async () => {
          const c = categories.find((x) => x.id === b.dataset.delCat);
          const ok = await ui.confirmDialog({
            title: 'Delete Category?',
            message: `Delete "${c?.name}"? Destinations remain safe.`,
            confirmText: 'Delete',
          });
          if (!ok) return;
          try {
            const res = await ui.apiFetch(`/api/admin/categories/${b.dataset.delCat}`, { method: 'DELETE' });
            ui.showToast(res.message, 'success');
            await loadCategories();
            loadStats();
          } catch (err) {
            ui.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="4" class="px-5 py-6 text-center text-rose-500">${ui.escapeHtml(err.message)}</td></tr>`;
    }
  }

  catForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('cat-id').value;
    const btn = document.getElementById('cat-save-btn');
    ui.setButtonLoading(btn, true, 'Saving...');
    try {
      const res = await ui.apiFetch(
        id ? `/api/admin/categories/${id}` : '/api/admin/categories',
        {
          method: id ? 'PUT' : 'POST',
          body: {
            name: document.getElementById('cat-name').value.trim(),
            description: document.getElementById('cat-desc').value.trim(),
          },
        }
      );
      ui.showToast(res.message, 'success');
      resetCategoryForm();
      await loadCategories();
      loadStats();
    } catch (err) {
      ui.showToast(err.message, 'error');
    } finally {
      ui.setButtonLoading(btn, false);
    }
  });

  // Users
  async function loadUsers() {
    const tbody = document.getElementById('admin-users-tbody');
    tbody.innerHTML = '<tr><td colspan="5" class="px-5 py-8 text-center tm-muted">Loading users...</td></tr>';
    try {
      const res = await ui.apiFetch('/api/admin/users');
      tbody.innerHTML = (res.users || [])
        .map(
          (u) => `
          <tr class="tm-table-row transition">
            <td class="px-5 py-3.5">
              <p class="font-bold tm-heading">${ui.escapeHtml(u.name)}</p>
              ${u.username ? `<p class="text-[11px] font-semibold text-sky-500">@${ui.escapeHtml(u.username)}</p>` : ''}
            </td>
            <td class="px-4 py-3.5 tm-text-secondary">${ui.escapeHtml(u.email)}</td>
            <td class="px-4 py-3.5 tm-text-secondary">${ui.escapeHtml(u.contact_number)}</td>
            <td class="px-4 py-3.5"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${u.role === 'admin' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'}">${ui.escapeHtml(u.role)}</span></td>
            <td class="px-5 py-3.5 text-xs tm-muted">${ui.formatDate(u.created_at)}</td>
          </tr>`
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-5 py-6 text-center text-rose-500">${ui.escapeHtml(err.message)}</td></tr>`;
    }
  }

  // All Trips
  async function loadAllTrips() {
    const tbody = document.getElementById('admin-trips-tbody');
    tbody.innerHTML = '<tr><td colspan="6" class="px-5 py-8 text-center tm-muted">Loading trips...</td></tr>';
    try {
      const res = await ui.apiFetch('/api/admin/trips');
      const trips = res.trips || [];
      if (!trips.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-5 py-8 text-center tm-muted">No user trips created yet.</td></tr>';
        return;
      }
      tbody.innerHTML = trips
        .map(
          (t) => `
          <tr class="tm-table-row transition">
            <td class="px-5 py-3.5">
              <p class="font-bold tm-heading">${ui.escapeHtml(t.title)}</p>
              <p class="text-xs font-semibold text-sky-500">${ui.escapeHtml(t.destination_name)}</p>
            </td>
            <td class="px-4 py-3.5">
              <p class="font-semibold text-xs tm-heading">${ui.escapeHtml(t.users?.name || 'Unknown')}${t.users?.username ? ` <span class="text-sky-500">(@${ui.escapeHtml(t.users.username)})</span>` : ''}</p>
              <p class="text-[11px] tm-muted">${ui.escapeHtml(t.users?.email || '')}</p>
            </td>
            <td class="px-4 py-3.5 text-xs tm-text-secondary">${ui.formatDate(t.travel_date)}</td>
            <td class="px-4 py-3.5 text-xs tm-text-secondary">${t.num_days}d / ${t.num_people}p</td>
            <td class="px-4 py-3.5 font-bold tm-heading">${ui.formatCurrency(t.estimated_budget)}</td>
            <td class="px-5 py-3.5">${ui.statusBadge(t.status)}</td>
          </tr>`
        )
        .join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="px-5 py-6 text-center text-rose-500">${ui.escapeHtml(err.message)}</td></tr>`;
    }
  }

  // Contact Messages
  async function loadMessages() {
    const list = document.getElementById('admin-messages-list');
    list.innerHTML = '<div class="h-24 rounded-3xl tm-skeleton"></div>';
    try {
      const res = await ui.apiFetch('/api/admin/messages');
      const messages = res.messages || [];
      if (!messages.length) {
        list.innerHTML = '<div class="p-10 text-center tm-surface border rounded-3xl tm-muted">No contact messages yet.</div>';
        return;
      }

      list.innerHTML = messages
        .map(
          (m) => `
          <article class="tm-surface border rounded-3xl p-6 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="font-display font-bold text-lg tm-heading">${ui.escapeHtml(m.subject)}</h3>
                  ${ui.statusBadge(m.status)}
                </div>
                <p class="text-xs tm-muted mt-0.5">
                  <strong class="tm-heading">${ui.escapeHtml(m.name)}</strong> (${ui.escapeHtml(m.email)})${m.contact_number ? ` &bull; ${ui.escapeHtml(m.contact_number)}` : ''} &bull; ${ui.formatDate(m.created_at)}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <select data-msg-status="${m.id}" class="tm-input px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer">
                  <option value="new" ${m.status === 'new' ? 'selected' : ''}>New</option>
                  <option value="read" ${m.status === 'read' ? 'selected' : ''}>Read</option>
                  <option value="replied" ${m.status === 'replied' ? 'selected' : ''}>Replied</option>
                </select>
                <button type="button" data-del-msg="${m.id}" class="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold hover:bg-rose-500/25 cursor-pointer">Delete</button>
              </div>
            </div>
            <p class="text-sm tm-text-secondary leading-relaxed whitespace-pre-line">${ui.escapeHtml(m.message)}</p>
          </article>`
        )
        .join('');

      list.querySelectorAll('[data-msg-status]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            await ui.apiFetch(`/api/admin/messages/${sel.dataset.msgStatus}`, {
              method: 'PATCH',
              body: { status: sel.value },
            });
            ui.showToast('Message status updated.', 'success');
            loadMessages();
            loadStats();
          } catch (err) {
            ui.showToast(err.message, 'error');
          }
        });
      });

      list.querySelectorAll('[data-del-msg]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await ui.confirmDialog({
            title: 'Delete Message?',
            message: 'Permanently delete this contact message?',
            confirmText: 'Delete',
          });
          if (!ok) return;
          try {
            await ui.apiFetch(`/api/admin/messages/${btn.dataset.delMsg}`, { method: 'DELETE' });
            ui.showToast('Message deleted.', 'success');
            loadMessages();
            loadStats();
          } catch (err) {
            ui.showToast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      list.innerHTML = `<p class="text-rose-500 text-sm">${ui.escapeHtml(err.message)}</p>`;
    }
  }

  await Promise.all([loadStats(), loadCategories()]);
});

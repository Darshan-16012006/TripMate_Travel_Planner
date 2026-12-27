/**
 * TripMate Frontend API & UI Utilities
 * All application data comes from the Express/Supabase backend via /api/*.
 * NO Supabase keys or permanent app data are stored in the browser.
 */
(function () {
  const FALLBACK_IMAGE = '/images/placeholder.svg';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    const num = Number(amount) || 0;
    return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  async function apiFetch(endpoint, options = {}) {
    const config = {
      method: options.method || 'GET',
      credentials: 'include',
      headers: { ...(options.headers || {}) },
    };

    if (options.body instanceof FormData) {
      config.body = options.body;
    } else if (options.body !== undefined) {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(options.body);
    }

    const res = await fetch(endpoint, config);
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = { success: false, message: 'Invalid response from server.' };
    }

    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  function getToastContainer() {
    let container = document.getElementById('tm-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'tm-toast-container';
      container.className = 'fixed bottom-5 right-5 z-[120] flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none';
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'success', duration = 3800) {
    const container = getToastContainer();
    const styles = {
      success: 'bg-emerald-600 text-white border-emerald-500',
      error: 'bg-rose-600 text-white border-rose-500',
      warning: 'bg-amber-500 text-white border-amber-400',
      info: 'bg-sky-600 text-white border-sky-500',
    };
    const icons = {
      success: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>',
      error: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>',
      warning: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>',
      info: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>',
    };

    const toast = document.createElement('div');
    toast.className = `tm-toast pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl border shadow-xl text-sm font-medium ${styles[type] || styles.info}`;
    toast.innerHTML = `
      <svg class="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">${icons[type] || icons.info}</svg>
      <span class="flex-1 leading-snug">${escapeHtml(message)}</span>
      <button type="button" class="opacity-80 hover:opacity-100 text-white ml-1" aria-label="Close">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    `;

    const close = () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('button').addEventListener('click', close);
    container.appendChild(toast);
    setTimeout(close, duration);
  }

  function confirmDialog({
    title = 'Are you sure?',
    message = 'This action cannot be undone.',
    confirmText = 'Delete',
    cancelText = 'Cancel',
    danger = true,
  } = {}) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'fixed inset-0 z-[130] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4';
      overlay.innerHTML = `
        <div class="tm-modal-card tm-surface border rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl">
          <div class="flex items-start gap-4">
            <div class="w-12 h-12 rounded-2xl ${danger ? 'bg-rose-500/15 text-rose-500' : 'bg-sky-500/15 text-sky-500'} flex items-center justify-center shrink-0">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
              </svg>
            </div>
            <div class="flex-1">
              <h3 class="text-lg font-bold tm-heading">${escapeHtml(title)}</h3>
              <p class="mt-1.5 text-sm tm-muted leading-relaxed">${escapeHtml(message)}</p>
            </div>
          </div>
          <div class="mt-6 flex items-center justify-end gap-3">
            <button type="button" data-cancel class="tm-btn-outline px-4 py-2.5 text-sm font-semibold rounded-xl">
              ${escapeHtml(cancelText)}
            </button>
            <button type="button" data-confirm class="px-5 py-2.5 text-sm font-bold rounded-xl text-white ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'tm-btn-primary'} transition shadow-sm">
              ${escapeHtml(confirmText)}
            </button>
          </div>
        </div>
      `;

      const cleanup = (result) => {
        overlay.remove();
        resolve(result);
      };

      overlay.querySelector('[data-cancel]').addEventListener('click', () => cleanup(false));
      overlay.querySelector('[data-confirm]').addEventListener('click', () => cleanup(true));
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) cleanup(false);
      });

      document.body.appendChild(overlay);
    });
  }

  function setButtonLoading(button, isLoading, loadingText = 'Please wait...') {
    if (!button) return;
    if (isLoading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.classList.add('opacity-80', 'cursor-not-allowed');
      button.innerHTML = `
        <svg class="animate-spin -ml-1 mr-2 h-4 w-4 inline text-current" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
        <span>${escapeHtml(loadingText)}</span>
      `;
    } else {
      button.disabled = false;
      button.classList.remove('opacity-80', 'cursor-not-allowed');
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
      }
    }
  }

  function safeImgSrc(url) {
    if (!url || typeof url !== 'string') return FALLBACK_IMAGE;
    return escapeHtml(url);
  }

  function splitAttractions(str) {
    return String(str || '')
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function statusBadge(status) {
    const map = {
      planned: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/25',
      ongoing: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/25',
      completed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
      cancelled: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/25',
      new: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/25',
      read: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/25',
      replied: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
    };
    const cls = map[status] || map.read;
    const label = String(status || 'unknown').replace(/^\w/, (c) => c.toUpperCase());
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold ${cls}">${escapeHtml(label)}</span>`;
  }

  /**
   * Premium Destination Card
   */
  function renderDestinationCard(dest, { isFav = false, showFavBtn = true } = {}) {
    const catName = dest.categories?.name || 'Destination';
    const cityCountry = [dest.city, dest.country].filter(Boolean).join(', ');
    const detailUrl = `/destination?slug=${encodeURIComponent(dest.slug || dest.id)}`;
    return `
      <article class="tm-card group rounded-3xl overflow-hidden flex flex-col">
        <div class="relative h-56 overflow-hidden bg-slate-800">
          <a href="${detailUrl}" class="block w-full h-full">
            <img
              src="${safeImgSrc(dest.image_url)}"
              alt="${escapeHtml(dest.name)} - ${escapeHtml(cityCountry)}"
              loading="lazy"
              onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';"
              class="tm-card-img w-full h-full object-cover"
            />
          </a>
          <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-slate-950/15"></div>

          <span class="absolute top-3.5 left-3.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase bg-white/90 text-slate-900 shadow-sm backdrop-blur-sm">
            ${escapeHtml(catName)}
          </span>

          ${
            showFavBtn
              ? `<button
                  type="button"
                  data-fav-btn="${escapeHtml(dest.id)}"
                  aria-label="${isFav ? 'Remove from favourites' : 'Add to favourites'}"
                  title="${isFav ? 'Remove from favourites' : 'Add to favourites'}"
                  class="tm-heart-badge absolute top-3.5 right-3.5 w-9 h-9 rounded-full flex items-center justify-center shadow-md hover:scale-110 transition ${isFav ? 'text-rose-500' : 'text-slate-600 hover:text-rose-500'}"
                >
                  <svg class="w-4.5 h-4.5 w-[18px] h-[18px]" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
                  </svg>
                </button>`
              : ''
          }

          <div class="absolute bottom-3.5 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
            <div class="min-w-0">
              <h3 class="text-xl font-bold leading-tight truncate drop-shadow">
                <a href="${detailUrl}" class="hover:underline">${escapeHtml(dest.name)}</a>
              </h3>
              <p class="mt-0.5 text-xs text-slate-200 flex items-center gap-1 truncate">
                <svg class="w-3.5 h-3.5 text-teal-300 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                </svg>
                ${escapeHtml(cityCountry)}
              </p>
            </div>
            <div class="shrink-0 px-2.5 py-1 rounded-xl bg-teal-500/90 text-white text-xs font-extrabold shadow-sm backdrop-blur-sm">
              ${formatCurrency(dest.estimated_budget)}
            </div>
          </div>
        </div>

        <div class="p-5 flex-1 flex flex-col">
          <p class="text-sm tm-muted line-clamp-2 flex-1 leading-relaxed">
            ${escapeHtml(dest.description)}
          </p>

          <div class="mt-4 pt-4 border-t tm-border flex items-center justify-between gap-3">
            <div class="min-w-0">
              <span class="block text-[10px] uppercase tracking-wider font-bold tm-muted">Best Time</span>
              <span class="block text-xs font-semibold tm-heading truncate">${escapeHtml(dest.best_time_to_visit)}</span>
            </div>
            <a href="${detailUrl}" class="tm-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shrink-0">
              View Details
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
              </svg>
            </a>
          </div>
        </div>
      </article>
    `;
  }

  window.TripMateUI = {
    FALLBACK_IMAGE,
    escapeHtml,
    formatCurrency,
    formatDate,
    apiFetch,
    showToast,
    confirmDialog,
    setButtonLoading,
    safeImgSrc,
    splitAttractions,
    statusBadge,
    renderDestinationCard,
  };
})();

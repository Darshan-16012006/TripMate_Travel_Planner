/**
 * TripMate Shared Navbar, Footer, Auth Loader & Scroll-Reveal
 * Ensures cohesive luxury-travel navigation & working Light/Dark toggle everywhere.
 */
(function () {
  const LOGO_SVG = `
    <svg class="w-10 h-10 shrink-0 drop-shadow-sm" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="tmBrandGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0284c7" />
          <stop offset="55%" stop-color="#0ea5e9" />
          <stop offset="100%" stop-color="#0d9488" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#tmBrandGrad)" />
      <circle cx="32" cy="32" r="20" stroke="white" stroke-opacity="0.32" stroke-width="2" />
      <path d="M17.5 34L46.5 18.5L35.5 47.5L30.5 35.5L17.5 34Z" fill="white" />
      <circle cx="32" cy="32" r="2.2" fill="#0284c7" />
    </svg>
  `;

  let currentUser = null;
  let authLoadedPromise = null;

  function getActiveKey() {
    const p = window.location.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    if (p === '/' || p === '/index') return 'home';
    if (p.startsWith('/explore') || p.startsWith('/destination')) return 'explore';
    if (p.startsWith('/plan-trip')) return 'plan';
    if (p.startsWith('/budget-calculator')) return 'budget';
    if (p.startsWith('/my-trips')) return 'trips';
    if (p.startsWith('/favourites')) return 'favourites';
    if (p.startsWith('/dashboard')) return 'dashboard';
    if (p.startsWith('/admin')) return 'admin';
    if (p.startsWith('/contact')) return 'contact';
    if (p.startsWith('/about')) return 'about';
    return '';
  }

  function renderNavbar(user) {
    const header = document.getElementById('tm-navbar');
    if (!header) return;

    const ui = window.TripMateUI;
    const active = getActiveKey();
    const linkCls = (key) =>
      `tm-nav-link px-3.5 py-2 rounded-xl text-sm font-semibold ${active === key ? 'active' : ''}`;

    const displayName = user
      ? ((user.name && !String(user.name).includes('@') ? user.name : user.username) || 'Traveler')
      : '';

    const authDesktop = user
      ? `
        <div class="relative" id="tm-user-menu-wrapper">
          <button type="button" id="tm-user-menu-btn" class="tm-btn-outline flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full">
            <span class="w-7 h-7 rounded-full bg-gradient-to-br from-sky-600 to-teal-500 text-white text-xs font-extrabold flex items-center justify-center uppercase">
              ${ui.escapeHtml(displayName.charAt(0))}
            </span>
            <span class="text-sm font-bold tm-heading max-w-[120px] truncate">${ui.escapeHtml(displayName)}</span>
            <svg class="w-4 h-4 tm-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
            </svg>
          </button>
          <div id="tm-user-dropdown" class="hidden tm-dropdown absolute right-0 mt-2.5 w-60 rounded-2xl py-2 z-50">
            <div class="px-4 py-2.5 border-b tm-border">
              <p class="text-sm font-bold tm-heading truncate">${ui.escapeHtml(displayName)}</p>
              <p class="text-xs tm-muted truncate">${ui.escapeHtml(user.email)}</p>
              <span class="mt-1.5 inline-block text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-0.5 rounded-full ${user.role === 'admin' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'}">${ui.escapeHtml(user.role)}</span>
            </div>
            <div class="py-1">
              <a href="/dashboard" class="block px-4 py-2 text-sm tm-text-secondary hover:bg-sky-500/10 hover:text-sky-500 font-medium transition">User Dashboard</a>
              <a href="/my-trips" class="block px-4 py-2 text-sm tm-text-secondary hover:bg-sky-500/10 hover:text-sky-500 font-medium transition">My Trips</a>
              <a href="/favourites" class="block px-4 py-2 text-sm tm-text-secondary hover:bg-sky-500/10 hover:text-sky-500 font-medium transition">My Favourites</a>
              <a href="/plan-trip" class="block px-4 py-2 text-sm tm-text-secondary hover:bg-sky-500/10 hover:text-sky-500 font-medium transition">Plan My Trip</a>
            </div>
            ${user.role === 'admin' ? `<div class="border-t tm-border py-1"><a href="/admin" class="block px-4 py-2 text-sm font-bold text-amber-500 hover:bg-amber-500/10 transition">Admin Dashboard</a></div>` : ''}
            <div class="border-t tm-border pt-1">
              <button type="button" data-logout-btn class="w-full text-left px-4 py-2 text-sm font-bold text-rose-500 hover:bg-rose-500/10 transition">Logout</button>
            </div>
          </div>
        </div>
      `
      : `
        <a href="/login" class="px-3.5 py-2 rounded-xl text-sm font-semibold tm-nav-link">Login</a>
        <a href="/register" class="tm-btn-primary px-4 py-2 rounded-xl text-sm font-bold">Sign Up</a>
      `;

    const authMobile = user
      ? `
        <div class="pt-3 mt-3 border-t tm-border space-y-1">
          <p class="px-3 py-1 text-xs tm-muted">Signed in as <strong class="tm-heading">${ui.escapeHtml(displayName)}</strong></p>
          <a href="/dashboard" class="block ${linkCls('dashboard')}">User Dashboard</a>
          <a href="/my-trips" class="block ${linkCls('trips')}">My Trips</a>
          <a href="/favourites" class="block ${linkCls('favourites')}">My Favourites</a>
          ${user.role === 'admin' ? `<a href="/admin" class="block px-3.5 py-2 rounded-xl text-sm font-bold text-amber-500 hover:bg-amber-500/10">Admin Dashboard</a>` : ''}
          <button type="button" data-logout-btn class="w-full text-left px-3.5 py-2 rounded-xl text-sm font-bold text-rose-500 hover:bg-rose-500/10">Logout</button>
        </div>
      `
      : `
        <div class="pt-3 mt-3 border-t tm-border flex gap-2">
          <a href="/login" class="tm-btn-outline flex-1 text-center px-4 py-2.5 rounded-xl text-sm font-semibold">Login</a>
          <a href="/register" class="tm-btn-primary flex-1 text-center px-4 py-2.5 rounded-xl text-sm font-bold">Sign Up</a>
        </div>
      `;

    header.className = 'sticky top-0 z-50 tm-navbar';
    header.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="h-[72px] flex items-center justify-between gap-4">
          <a href="/" class="flex items-center gap-3 group shrink-0">
            ${LOGO_SVG}
            <div class="leading-tight">
              <span class="block font-display text-xl font-extrabold tracking-tight tm-heading">Trip<span class="text-sky-500">Mate</span></span>
              <span class="hidden sm:block text-[10px] font-bold uppercase tracking-[0.18em] tm-muted -mt-0.5">Smart Travel</span>
            </div>
          </a>

          <nav class="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
            <a href="/" class="${linkCls('home')}">Home</a>
            <a href="/explore" class="${linkCls('explore')}">Explore</a>
            <a href="/plan-trip" class="${linkCls('plan')}">Plan Trip</a>
            <a href="/budget-calculator" class="${linkCls('budget')}">Budget Calc</a>
            <a href="/my-trips" class="${linkCls('trips')}">My Trips</a>
            <a href="/about" class="${linkCls('about')}">About</a>
            <a href="/contact" class="${linkCls('contact')}">Contact</a>
          </nav>

          <div class="flex items-center gap-2.5">
            <!-- Clearly Visible Light / Dark Mode Toggle Button -->
            <button type="button" data-theme-toggle class="tm-theme-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold cursor-pointer" aria-label="Toggle Light and Dark Mode">
              <svg data-theme-sun class="w-4 h-4 text-amber-400 hidden" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
              </svg>
              <svg data-theme-moon class="w-4 h-4 text-sky-600" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
              </svg>
              <span data-theme-label class="hidden sm:inline">Dark</span>
            </button>

            <div class="hidden lg:flex items-center gap-2">
              ${authDesktop}
            </div>

            <button type="button" id="tm-mobile-menu-btn" class="lg:hidden tm-theme-btn w-10 h-10 rounded-xl flex items-center justify-center" aria-label="Open navigation menu">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- Mobile Drawer -->
      <div id="tm-mobile-menu" class="hidden lg:hidden tm-dropdown border-x-0 border-b px-4 py-4 space-y-1">
        <a href="/" class="block ${linkCls('home')}">Home</a>
        <a href="/explore" class="block ${linkCls('explore')}">Explore Destinations</a>
        <a href="/plan-trip" class="block ${linkCls('plan')}">Plan My Trip</a>
        <a href="/budget-calculator" class="block ${linkCls('budget')}">Budget Calculator</a>
        <a href="/about" class="block ${linkCls('about')}">About Us</a>
        <a href="/contact" class="block ${linkCls('contact')}">Contact Us</a>
        ${authMobile}
      </div>
    `;

    // Bind Theme Toggle
    header.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => window.TripMateTheme.toggle());
    });
    window.TripMateTheme.syncIcons();

    const mobileBtn = document.getElementById('tm-mobile-menu-btn');
    const mobileMenu = document.getElementById('tm-mobile-menu');
    if (mobileBtn && mobileMenu) {
      mobileBtn.addEventListener('click', () => mobileMenu.classList.toggle('hidden'));
    }

    const userMenuBtn = document.getElementById('tm-user-menu-btn');
    const userDropdown = document.getElementById('tm-user-dropdown');
    if (userMenuBtn && userDropdown) {
      userMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        userDropdown.classList.toggle('hidden');
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#tm-user-menu-wrapper')) {
          userDropdown.classList.add('hidden');
        }
      });
    }

    header.querySelectorAll('[data-logout-btn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await ui.apiFetch('/api/auth/logout', { method: 'POST' });
          ui.showToast('Logged out successfully.', 'success');
          currentUser = null;
          setTimeout(() => {
            window.location.href = '/';
          }, 400);
        } catch (err) {
          ui.showToast(err.message, 'error');
        }
      });
    });
  }

  function renderFooter() {
    const footer = document.getElementById('tm-footer');
    if (!footer) return;
    const year = new Date().getFullYear();

    footer.className = 'tm-footer mt-auto';
    footer.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div class="md:col-span-5 space-y-4">
            <a href="/" class="inline-flex items-center gap-3">
              ${LOGO_SVG}
              <div>
                <span class="block font-display text-2xl font-extrabold text-white tracking-tight">Trip<span class="text-sky-400">Mate</span></span>
                <span class="block text-[10px] font-bold uppercase tracking-[0.2em] text-teal-300">Smart Travel Planner</span>
              </div>
            </a>
            <p class="text-sm text-slate-400 max-w-sm leading-relaxed">
              Your modern companion to discover unforgettable destinations, estimate accurate trip budgets, organize itineraries, and track every expense effortlessly.
            </p>
            <div class="flex flex-wrap gap-2 pt-1">
              <span class="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/5 border border-white/10 text-slate-300">Curated Guides</span>
              <span class="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/5 border border-white/10 text-slate-300">Smart Budgets</span>
              <span class="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/5 border border-white/10 text-slate-300">Supabase Cloud</span>
            </div>
          </div>

          <div class="md:col-span-2">
            <h4 class="text-xs font-extrabold uppercase tracking-[0.18em] text-white">Explore</h4>
            <ul class="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><a href="/explore" class="hover:text-sky-400 transition">All Destinations</a></li>
              <li><a href="/explore?category=beach" class="hover:text-sky-400 transition">Beaches</a></li>
              <li><a href="/explore?category=mountains" class="hover:text-sky-400 transition">Mountains</a></li>
              <li><a href="/explore?category=heritage" class="hover:text-sky-400 transition">Heritage</a></li>
            </ul>
          </div>

          <div class="md:col-span-2">
            <h4 class="text-xs font-extrabold uppercase tracking-[0.18em] text-white">Planner</h4>
            <ul class="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><a href="/plan-trip" class="hover:text-teal-400 transition">Plan My Trip</a></li>
              <li><a href="/budget-calculator" class="hover:text-teal-400 transition">Budget Calculator</a></li>
              <li><a href="/my-trips" class="hover:text-teal-400 transition">My Trips</a></li>
              <li><a href="/favourites" class="hover:text-teal-400 transition">My Favourites</a></li>
            </ul>
          </div>

          <div class="md:col-span-3">
            <h4 class="text-xs font-extrabold uppercase tracking-[0.18em] text-white">Company &amp; Support</h4>
            <ul class="mt-4 space-y-2.5 text-sm text-slate-400">
              <li><a href="/about" class="hover:text-sky-400 transition">About TripMate</a></li>
              <li><a href="/contact" class="hover:text-sky-400 transition">Contact Us</a></li>
              <li><a href="/login" class="hover:text-sky-400 transition">User / Admin Login</a></li>
              <li><a href="/register" class="hover:text-sky-400 transition">Create Free Account</a></li>
            </ul>
          </div>
        </div>

        <div class="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>&copy; ${year} TripMate – Smart Travel Planner. Crafted for smarter journeys.</p>
          <p>Powered by Express.js &bull; Supabase PostgreSQL &amp; Storage &bull; Vercel</p>
        </div>
      </div>
    `;
  }

  function initScrollReveal() {
    const items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('tm-revealed'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('tm-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    items.forEach((el) => observer.observe(el));
  }

  async function loadCurrentUser(force = false) {
    if (authLoadedPromise && !force) return authLoadedPromise;
    authLoadedPromise = (async () => {
      try {
        const res = await window.TripMateUI.apiFetch('/api/auth/me');
        currentUser = res.user || null;
      } catch {
        currentUser = null;
      }
      renderNavbar(currentUser);
      return currentUser;
    })();
    return authLoadedPromise;
  }

  function bindFavouriteButtons(container, favIdSet, onChange) {
    if (!container) return;
    container.querySelectorAll('[data-fav-btn]').forEach((btn) => {
      if (btn.dataset.favBound) return;
      btn.dataset.favBound = '1';
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const user = await loadCurrentUser();
        if (!user) {
          window.TripMateUI.showToast('Please log in to save favourite destinations.', 'info');
          setTimeout(() => {
            window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
          }, 550);
          return;
        }

        const destId = btn.dataset.favBtn;
        const isFav = favIdSet.has(destId);

        try {
          if (isFav) {
            await window.TripMateUI.apiFetch(`/api/favourites/${destId}`, { method: 'DELETE' });
            favIdSet.delete(destId);
            window.TripMateUI.showToast('Removed from favourites.', 'info');
          } else {
            await window.TripMateUI.apiFetch('/api/favourites', {
              method: 'POST',
              body: { destination_id: destId },
            });
            favIdSet.add(destId);
            window.TripMateUI.showToast('Saved to your favourites!', 'success');
          }

          const nowFav = favIdSet.has(destId);
          btn.classList.toggle('text-rose-500', nowFav);
          btn.classList.toggle('text-slate-600', !nowFav);
          const svg = btn.querySelector('svg');
          if (svg) svg.setAttribute('fill', nowFav ? 'currentColor' : 'none');

          if (typeof onChange === 'function') onChange(destId, nowFav);
        } catch (err) {
          window.TripMateUI.showToast(err.message, 'error');
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderNavbar(null);
    renderFooter();
    initScrollReveal();
    loadCurrentUser();
  });

  window.TripMateAuth = {
    loadUser: loadCurrentUser,
    getUser: () => currentUser,
    bindFavouriteButtons,
    refreshNavbar: () => renderNavbar(currentUser),
    initScrollReveal,
  };
})();

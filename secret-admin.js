(function () {
  let clicks = 0;
  let timer = null;

  function goAdmin() {
    window.location.href = 'admin.html';
  }

  // 1. Secret Keyboard Shortcut: Ctrl + Shift + A
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      goAdmin();
    }
  });

  // 2. Secret 5-click trigger on Footer Copyright
  function attachSecretTap(el) {
    if (!el) return;
    el.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') return;
      clicks += 1;
      clearTimeout(timer);
      timer = setTimeout(() => {
        clicks = 0;
      }, 2500);
      if (clicks >= 5) {
        clicks = 0;
        goAdmin();
      }
    });
  }

  // 3. Track page visits across all customer pages
  function trackVisit() {
    try {
      const path = window.location.pathname.split('/').pop() || 'index.html';
      if (path === 'admin.html' || path === 'admin') return;
      const pageKey = ['index.html', 'products.html', 'products', 'categories.html', 'categories', 'team.html', 'team', 'recover.html', 'recover'].includes(path)
        ? path.replace(/\.html$/, '')
        : 'index';
      const raw = JSON.parse(localStorage.getItem('another_tales_analytics') || 'null') || {
        daily: {},
        pages: {},
      };
      const today = new Date().toISOString().slice(0, 10);
      raw.daily[today] = (raw.daily[today] || 0) + 1;
      raw.pages[pageKey] = (raw.pages[pageKey] || 0) + 1;
      localStorage.setItem('another_tales_analytics', JSON.stringify(raw));
    } catch (e) {}
  }

  // 4. Apply shared Site CMS branding on secondary pages
  function applySharedBranding() {
    try {
      const cfg = JSON.parse(localStorage.getItem('another_tales_site_config') || 'null');
      if (!cfg) return;
      if (cfg.brandTitle) {
        document.querySelectorAll('.brand-title').forEach((el) => (el.textContent = cfg.brandTitle));
      }
      if (cfg.brandSub) {
        document.querySelectorAll('.brand-sub').forEach((el) => (el.textContent = cfg.brandSub));
      }
      if (cfg.youtubeUrl) {
        document.querySelectorAll('a[href*="youtube.com/@AnotherTales"]').forEach((a) => (a.href = cfg.youtubeUrl));
      }
      if (cfg.tiktokUrl) {
        document.querySelectorAll('a[href*="tiktok.com/@anothertales"]').forEach((a) => (a.href = cfg.tiktokUrl));
      }
    } catch (e) {}
  }

  function injectCustomNavPages(pages) {
    if (!Array.isArray(pages)) return;
    const navPages = pages.filter((p) => p && p.slug && p.showInNav);
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const curPage = new URLSearchParams(window.location.search).get('page');

    ['.nav-links', '.mobile-nav'].forEach((sel) => {
      const container = document.querySelector(sel);
      if (!container) return;
      container.querySelectorAll('.dynamic-custom-page-link').forEach((el) => el.remove());
      navPages.forEach((pg) => {
        const a = document.createElement('a');
        a.href = `/products?page=${encodeURIComponent(pg.slug)}`;
        a.textContent = pg.title;
        a.className = 'dynamic-custom-page-link' + (curPage === pg.slug ? ' active' : '');
        container.appendChild(a);
      });
    });
  }

  async function syncCustomNavPages() {
    const localPages = JSON.parse(localStorage.getItem('another_tales_pages') || '[]');
    injectCustomNavPages(localPages);
    const tryFirestore = async () => {
      if (!window.FirebaseStore || typeof window.FirebaseStore.getSettingDoc !== 'function') return;
      try {
        const doc = await window.FirebaseStore.getSettingDoc('pages');
        if (doc && Array.isArray(doc.items)) {
          localStorage.setItem('another_tales_pages', JSON.stringify(doc.items));
          injectCustomNavPages(doc.items);
        }
      } catch (e) {}
    };
    if (window.FirebaseStore) tryFirestore();
    else window.addEventListener('firebase-store-ready', tryFirestore, { once: true });
  }

  window.addEventListener('DOMContentLoaded', () => {
    attachSecretTap(document.querySelector('.footer-bottom p'));
    attachSecretTap(document.getElementById('secret-admin-trigger'));
    applySharedBranding();
    trackVisit();
    syncCustomNavPages();
  });
})();

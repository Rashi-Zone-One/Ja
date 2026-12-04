// Dedicated Page Script for /categories (Store Directory)
(function (global) {
  const core = global.AnotherTalesCore;
  const media = global.AnotherTalesMedia;
  const esc = core ? core.escapeHtml : (s) => String(s || '');

  const RETIRED_CATS = new Set(['apparel', 'collectibles', 'digital']);
  const CORE_CATS = new Set(['minecraft-skin', 'emoji', 'figure', 'artwork']);

  const DEFAULT_PRODUCTS_META = [
    { id: 'ac-skin-pack', collection: 'another-company', category: 'minecraft-skin' },
    { id: 'ac-emoji-pack', collection: 'another-company', category: 'emoji' },
    { id: 'ac-figure-don', collection: 'another-company', category: 'figure' },
    { id: 'ac-artwork-crimson', collection: 'another-company', category: 'artwork' },
    { id: 'gg-skin-pack', collection: 'guildgate', category: 'minecraft-skin' },
    { id: 'gg-emoji-pack', collection: 'guildgate', category: 'emoji' },
    { id: 'gg-figure-mage', collection: 'guildgate', category: 'figure' },
    { id: 'gg-artwork-commission', collection: 'guildgate', category: 'artwork' },
  ];

  const BANNER_FALLBACKS = {
    'all': 'assets/hero-banner.jpg',
    'another-company': 'assets/hero-banner.jpg',
    'guildgate': 'assets/product-deskmat.jpg',
    'minecraft-skin': 'assets/product-skin.jpg',
    'emoji': 'assets/product-emoji.jpg',
    'figure': 'assets/product-figure.jpg',
    'artwork': 'assets/product-artwork.jpg',
  };

  function inferGroup(c) {
    if (c.group) return c.group;
    if (c.id === 'all') return 'all';
    if (c.id === 'another-company' || c.id === 'guildgate') return 'collection';
    return 'category';
  }

  function migrateCats(list) {
    const defaults = core ? core.DEFAULT_SHARED_CATEGORIES : [];
    if (!Array.isArray(list) || list.length === 0) return defaults.map((c) => ({ ...c }));
    const hasCore = list.some((c) => CORE_CATS.has(c.id));
    const catRows = list.filter((c) => inferGroup(c) === 'category');
    if (!hasCore && catRows.length > 0 && catRows.every((c) => RETIRED_CATS.has(c.id))) {
      return [...list.filter((c) => !RETIRED_CATS.has(c.id)), ...defaults.filter((c) => CORE_CATS.has(c.id))];
    }
    return list;
  }

  function isLegacyProds(list) {
    return Array.isArray(list) && list.length > 0 && !list.some((p) => CORE_CATS.has(p.category)) && list.every((p) => RETIRED_CATS.has(p.category));
  }

  let activeCatsState = [];
  let activeProdsState = [];
  let catSearchQuery = '';

  function renderCategories(list, products = []) {
    activeCatsState = migrateCats(list).map((c) => ({
      ...c,
      group: inferGroup(c),
      bannerImage: c.bannerImage || BANNER_FALLBACKS[c.id] || 'assets/hero-banner.jpg',
    }));
    activeProdsState = products;

    const totalEl = document.getElementById('all-prods-total');
    if (totalEl) totalEl.textContent = String(products.length || 0);

    const q = catSearchQuery.trim().toLowerCase();
    const cats = q
      ? activeCatsState.filter((c) =>
          String(c.title || '').toLowerCase().includes(q) ||
          String(c.description || '').toLowerCase().includes(q) ||
          String(c.id || '').toLowerCase().includes(q)
        )
      : activeCatsState;

    const countFor = (c) => {
      if (!Array.isArray(products) || products.length === 0) return 0;
      if (c.id === 'all' || c.group === 'all') return products.length;
      return products.filter((p) => p.collection === c.id || p.category === c.id).length;
    };

    const toCard = (c) => {
      const cnt = countFor(c);
      const refId = media ? media.parseMediaRef(c.bannerImage) : '';
      const imgSrc = media ? media.resolveMediaUrl(c.bannerImage, 'assets/hero-banner.jpg') : c.bannerImage;
      return `
        <a class="cat-dir-card store-dir-card" href="/products?cat=${encodeURIComponent(c.id)}">
          <div class="store-dir-banner">
            <img src="${esc(imgSrc)}"${refId ? ` data-at-media="${esc(refId)}"` : ''} alt="${esc(c.title)}" loading="lazy" onerror="this.src='assets/hero-banner.jpg'" />
            <span class="store-dir-badge">${esc(c.icon || '✦')} ${esc(c.group === 'collection' ? 'คอลเลกชัน' : 'ร้านค้า')}</span>
            <span class="store-dir-count">${cnt} รายการ</span>
          </div>
          <div class="store-dir-body">
            <div class="store-dir-title">${esc(c.title)}</div>
            <p class="store-dir-desc">${esc(c.description || c.notice || 'คลิกเพื่อเข้าชมสินค้าทั้งหมดในหมวดนี้')}</p>
            <span class="store-enter-cta">คลิกเพื่อเข้าร้าน →</span>
          </div>
        </a>`;
    };

    const groups = {
      all: [],
      collection: cats.filter((c) => c.group === 'collection'),
      category: cats.filter((c) => c.group === 'category'),
    };

    const renderGroup = (secId, gridId, items) => {
      const sec = document.getElementById(secId);
      const grid = document.getElementById(gridId);
      if (!sec || !grid) return;
      sec.classList.toggle('hidden', items.length === 0);
      grid.innerHTML = items.map(toCard).join('');
    };

    renderGroup('cat-section-all', 'categories-grid-all', groups.all);
    renderGroup('cat-section-collections', 'categories-grid-collections', groups.collection);
    renderGroup('cat-section-categories', 'categories-grid-categories', groups.category);
    if (media) media.hydrateMediaElements();
  }

  const catSearchInput = document.getElementById('cat-search-input');
  if (catSearchInput) {
    catSearchInput.addEventListener('input', (e) => {
      catSearchQuery = e.target.value;
      renderCategories(activeCatsState, activeProdsState);
    });
  }

  const rawCustomCats = JSON.parse(localStorage.getItem('another_tales_categories') || 'null');
  const customCats = migrateCats(rawCustomCats);
  const storedProds = JSON.parse(localStorage.getItem('another_tales_products_override') || '[]');
  const localProds = Array.isArray(storedProds) && storedProds.length > 0 && !isLegacyProds(storedProds)
    ? storedProds
    : DEFAULT_PRODUCTS_META;
  renderCategories(customCats, localProds);

  let firestoreLoaded = false;
  async function syncCategoriesFromFirestore() {
    if (firestoreLoaded) return;
    firestoreLoaded = true;
    let cats = [...customCats];
    let activeProducts = [...localProds];

    if (global.FirebaseStore) {
      try {
        const [doc, products] = await Promise.all([
          global.FirebaseStore.getSettingDoc('categories').catch(() => null),
          global.FirebaseStore.getProducts().catch(() => []),
        ]);
        if (doc && Array.isArray(doc.items) && doc.items.length > 0) {
          cats = migrateCats(doc.items);
          localStorage.setItem('another_tales_categories', JSON.stringify(cats));
        }
        if (Array.isArray(products) && products.length > 0 && !isLegacyProds(products)) {
          activeProducts = products;
          localStorage.setItem('another_tales_products_override', JSON.stringify(products));
        }
      } catch (err) {
        console.warn('Firestore categories fallback:', err);
      }
    }

    const rawGas = (() => {
      try { return localStorage.getItem('another_tales_sheets_url') || ''; } catch (_) { return ''; }
    })();
    const gasUrl = rawGas === 'off' ? '' : (rawGas || (core && core.DEFAULT_GAS_URL) || '');
    if (gasUrl && gasUrl.startsWith('https://script.google.com/')) {
      try {
        const [shCats, shProds] = await Promise.all([
          fetch(`${gasUrl}?action=categories`).then((r) => r.json()).catch(() => null),
          fetch(`${gasUrl}?action=products`).then((r) => r.json()).catch(() => null),
        ]);
        if (shCats && shCats.ok && Array.isArray(shCats.categories) && shCats.categories.length > 0) {
          const byId = new Map(cats.map((c) => [c.id, c]));
          cats = shCats.categories.map((sc) => ({
            ...(byId.get(sc.id) || {}),
            id: sc.id,
            title: sc.title || byId.get(sc.id)?.title || sc.id,
            icon: sc.icon || byId.get(sc.id)?.icon || '✦',
            description: sc.description || byId.get(sc.id)?.description || '',
            group: inferGroup(byId.get(sc.id) || sc),
            bannerImage: byId.get(sc.id)?.bannerImage || BANNER_FALLBACKS[sc.id] || 'assets/hero-banner.jpg',
          }));
          localStorage.setItem('another_tales_categories', JSON.stringify(cats));
        }
        if (shProds && shProds.ok && Array.isArray(shProds.products) && shProds.products.length > 0 && !isLegacyProds(shProds.products)) {
          const curById = new Map(activeProducts.map((p) => [p.id, p]));
          activeProducts = shProds.products.map((sp) => ({
            ...(curById.get(sp.id) || {}),
            ...sp,
            image: curById.get(sp.id)?.image || sp.image || '',
          }));
        }
      } catch (err) {
        console.warn('Google Sheets categories sync warning:', err);
      }
    }

    renderCategories(cats, activeProducts);
  }

  syncCategoriesFromFirestore();
  global.addEventListener('firebase-store-ready', () => {
    firestoreLoaded = false;
    syncCategoriesFromFirestore();
  }, { once: true });
})(window);

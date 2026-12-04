// Shared Storefront Layout, Navigation Bar Sync (Matches User Reference), Toast & Formatting Helpers
(function (global) {
  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbxr6bFpI6S69h6b8F6M4g4NrsLt2yeupi0dcdnPtoOYwFZTeojxyr0yza6c_Ce4SAM2kw/exec';
  const EXCLUDED_TEAM_NAMES = new Set(['tataee', 'zygardteal']);
  const EXCLUDED_TEAM_URL_PARTS = ['@mavexick', '@zygardteal'];

  function isExcludedTeamMember(member) {
    if (!member) return true;
    const name = String(member.name || '').trim().toLowerCase();
    const url = String(member.url || '').trim().toLowerCase();
    if (!name) return true;
    if (EXCLUDED_TEAM_NAMES.has(name)) return true;
    return EXCLUDED_TEAM_URL_PARTS.some((part) => url.includes(part));
  }

  const DEFAULT_NAV_ITEMS = [
    { id: 'nav-home', label: 'หน้าแรก', href: '/', visible: true },
    { id: 'nav-products', label: 'สินค้า', href: '/products', visible: true },
    { id: 'nav-categories', label: 'หมวดหมู่สินค้า', href: '/categories', visible: true },
    { id: 'nav-howto', label: 'วิธีการใช้งาน', href: '/howto', visible: true },
    { id: 'nav-reviews', label: 'รีวิวร้าน', href: '/#reviews', visible: true },
    { id: 'nav-team', label: 'ทีมงาน', href: '/team', visible: true },
    { id: 'nav-recover', label: 'ลืมหมายเลขคำสั่งซื้อ?', href: '/recover', visible: true },
  ];

  const DEFAULT_SHARED_CATEGORIES = [
    {
      id: 'all',
      title: 'สินค้าทั้งหมด',
      icon: '✦',
      group: 'all',
      showOnHome: true,
      bannerImage: 'assets/hero-banner.jpg',
      description: 'ดูสินค้าทั้งหมดในร้าน',
      notice: 'รวมสินค้า Official Merch และงานดิจิทัลจากทุกจักรวาลในร้าน Another Tales — กดที่สินค้าแต่ละชิ้นเพื่อดูรายละเอียดและตัวเลือกสินค้า',
    },
    {
      id: 'another-company',
      title: 'Another Company',
      icon: '⏳',
      group: 'collection',
      showOnHome: true,
      bannerImage: 'assets/hero-banner.jpg',
      description: 'Season II • คอลเลกชันดาร์กแฟนตาซี',
      notice: 'คอลเลกชันจักรวาล Another Company (Season II) โทน Crimson & Antique Gold รวมสกิน อิโมจิ ฟิกเกอร์ และภาพวาดประจำบท',
    },
    {
      id: 'guildgate',
      title: 'GuildGate',
      icon: '⚔️',
      group: 'collection',
      showOnHome: true,
      bannerImage: 'assets/product-deskmat.jpg',
      description: 'Season I • คอลเลกชันนีออนแฟนตาซี',
      notice: 'คอลเลกชันจักรวาล GuildGate (Season I) โทน Obsidian & Neon Gold รวมสินค้าและงานสะสมธีมกิลด์แฟนตาซี',
    },
    {
      id: 'minecraft-skin',
      title: 'สกิน Minecraft',
      icon: '🎮',
      group: 'category',
      showOnHome: true,
      bannerImage: 'assets/product-skin.jpg',
      description: 'HD Skin • สกินตัวละคร Roleplay & คัตซีน',
      notice: 'ไฟล์สกิน Minecraft ความละเอียด HD (64x64 / 128x128 .png) พร้อมคู่มือการติดตั้ง — กรุณาตรวจสอบตัวเลือกโมเดล Steve / Alex ก่อนยืนยันรายการ',
    },
    {
      id: 'emoji',
      title: 'อิโมจิ',
      icon: '😄',
      group: 'category',
      showOnHome: true,
      bannerImage: 'assets/product-emoji.jpg',
      description: 'Emotes • ชุดอิโมจิ Discord & สตรีม',
      notice: 'ชุดไฟล์ PNG พื้นหลังโปร่งใสหลายขนาดสำหรับ Discord Nitro & YouTube Membership สามารถนำไปตั้งค่าใช้งานได้ทันทีหลังได้รับไฟล์',
    },
    {
      id: 'figure',
      title: 'ฟิกเกอร์',
      icon: '♟️',
      group: 'category',
      showOnHome: true,
      bannerImage: 'assets/product-figure.jpg',
      description: 'Collector • ฟิกเกอร์โมเดลตัวละครสะสม',
      notice: 'ฟิกเกอร์โมเดลสะสมผลิตแบบ Pre-order & Limited Run กรุณาตรวจสอบขนาด วัสดุ และรอบการจัดส่งในรายละเอียดสินค้าให้ครบถ้วนก่อนสั่งซื้อ',
    },
    {
      id: 'artwork',
      title: 'ภาพวาด',
      icon: '🎨',
      group: 'category',
      showOnHome: true,
      bannerImage: 'assets/product-artwork.jpg',
      description: 'Illustration • ภาพวาดออริจินัล & คอมมิชชัน',
      notice: 'ไฟล์ภาพอาร์ตเวิร์คความละเอียดสูงและงานพรินต์สะสม ใช้สำหรับสะสมส่วนตัวเท่านั้น ห้ามนำไปใช้เชิงพาณิชย์หรือฝึก AI โดยไม่ได้รับอนุญาต',
    },
  ];

  const DEFAULT_TEAM_CREATORS = [
    { name: 'Tokiwa Night', role: 'ครีเอเตอร์ • ผู้สร้างโลก Another Tales', subscribers: 'ผู้ติดตาม 2.97 พัน คน', url: 'https://www.youtube.com/@Tokiwa_night', initials: 'TN', avatarImage: '' },
    { name: '_GzzK_', role: 'ครีเอเตอร์ • สตรีมเมอร์ Roleplay', subscribers: 'ผู้ติดตาม 274 คน', url: 'https://www.youtube.com/@_gzzk_9284', initials: 'GZ', avatarImage: '' },
    { name: '_AnniaChibi', role: 'นักวาด & ครีเอเตอร์ตัวละคร', subscribers: 'ผู้ติดตาม 2.54 พัน คน', url: 'https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4', initials: 'AC', avatarImage: '' },
    { name: 'SAMVERLATE', role: 'นักพากย์ & ครีเอเตอร์สตอรี่', subscribers: 'ผู้ติดตาม 2.5 พัน คน', url: 'https://www.youtube.com/@samverlate', initials: 'SV', avatarImage: '' },
    { name: 'Kingjasdax TV', role: 'ครีเอเตอร์หลัก • คัตซีน & เกมเพลย์', subscribers: 'ผู้ติดตาม 1.05 หมื่น คน', url: 'https://www.youtube.com/@KingjasdaxTV', initials: 'KJ', avatarImage: '' },
    { name: 'MultiNa_RP', role: 'Roleplay & ไลฟ์สตรีมเมอร์', subscribers: 'ผู้ติดตาม 4.97 พัน คน', url: 'https://www.youtube.com/@MultiNa_Ch', initials: 'MN', avatarImage: '' },
    { name: 'Amosim', role: 'Roleplay & ทีมนักพากย์', subscribers: 'ผู้ติดตาม 584 คน', url: 'https://www.youtube.com/@Amosim-0', initials: 'AM', avatarImage: '' },
    { name: 'RIN_CH', role: 'นักพากย์ & คลิปไฮไลท์', subscribers: 'ผู้ติดตาม 2.29 พัน คน', url: 'https://www.youtube.com/@RIN_CH_15', initials: 'RC', avatarImage: '' },
    { name: 'Ken_kenta', role: 'ทีมสร้างเนื้อหา Roleplay', subscribers: 'ผู้ติดตาม 467 คน', url: 'https://www.youtube.com/@Goodnight-as', initials: 'KK', avatarImage: '' },
    { name: 'MayGamerTH', role: 'ครีเอเตอร์ & สตรีมเมอร์หลัก', subscribers: 'ผู้ติดตาม 6.13 พัน คน', url: 'https://www.youtube.com/@MayGamerTH', initials: 'MG', avatarImage: '' },
    { name: 'THE Ak Auto gamer', role: 'นักแคสต์ & ทีมสร้างแมพ', subscribers: 'ผู้ติดตาม 3.23 พัน คน', url: 'https://www.youtube.com/@theakautogamer7843', initials: 'AK', avatarImage: '' },
    { name: 'MuMaMi_', role: 'ครีเอเตอร์ & สตรีมเมอร์', subscribers: 'ผู้ติดตาม 492 คน', url: 'https://www.youtube.com/@MuMaMi05', initials: 'MM', avatarImage: '' },
    { name: 'KeinaShark', role: 'นักพากย์ & คอนเทนต์ครีเอเตอร์', subscribers: 'ผู้ติดตาม 1 พัน คน', url: 'https://www.youtube.com/@keinashark7021', initials: 'KS', avatarImage: '' },
    { name: 'MrBearOne', role: 'ทีมสร้างเนื้อหา Another Tales', subscribers: 'ผู้ติดตาม 788 คน', url: 'https://www.youtube.com/@BearOnlyOne', initials: 'MB', avatarImage: '' },
    { name: 'KaijuFour', role: 'นักแสดงและครีเอเตอร์สตูดิโอ', subscribers: 'ผู้ติดตาม 549 คน', url: 'https://www.youtube.com/@kaijufour', initials: 'KF', avatarImage: '' },
  ];

  function sanitizeSafeUrl(rawUrl, fallback = '#') {
    const str = String(rawUrl || '').trim();
    if (!str) return fallback;
    if (/^(javascript|data|vbscript|file):/i.test(str) || str.startsWith('//')) return fallback;
    if (str.startsWith('/') || str.startsWith('#') || str.startsWith('assets/') || /^[a-zA-Z0-9_-]+\.html([?#].*)?$/i.test(str)) {
      return str;
    }
    try {
      if (typeof URL === 'function') {
        const parsed = new URL(str);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return str;
        return fallback;
      }
    } catch (_) {
      return fallback;
    }
    return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(str) ? str : fallback;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTHB(n) {
    return `฿${(Number(n) || 0).toLocaleString('th-TH')}`;
  }

  function showToast(msg) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function normalizePath(href) {
    const raw = String(href || '/').split('#')[0].split('?')[0].trim();
    if (!raw || raw === 'index.html' || raw === '/index.html') return '/';
    return raw.startsWith('/') ? raw.replace(/\.html$/, '') : `/${raw.replace(/\.html$/, '')}`;
  }

  function isNavActive(href) {
    if (String(href || '').includes('#')) return false;
    const target = normalizePath(href);
    const current = normalizePath(global.location.pathname);
    return target === current;
  }

  function getStoredNavItems() {
    try {
      const saved = JSON.parse(localStorage.getItem('another_tales_nav_items') || 'null');
      if (Array.isArray(saved) && saved.length > 0) {
        return saved.map((n, idx) => ({
          id: n.id || `nav-${idx}`,
          label: String(n.label || '').trim() || 'เมนู',
          href: String(n.href || '/').trim() || '/',
          visible: n.visible !== false,
        }));
      }
    } catch (_) {}
    return DEFAULT_NAV_ITEMS.map((n) => ({ ...n }));
  }

  function renderSharedNavbar(customItems) {
    const items = (Array.isArray(customItems) && customItems.length > 0 ? customItems : getStoredNavItems()).filter(
      (i) => i.visible !== false
    );
    const desktopNav = document.querySelector('header.navbar .nav-links');
    const mobileNav = document.getElementById('mobile-nav');
    if (!desktopNav && !mobileNav) return;

    const linksHtml = items
      .map((item) => {
        const safeHref = sanitizeSafeUrl(item.href, '/');
        const active = isNavActive(safeHref);
        return `<a href="${escapeHtml(safeHref)}"${active ? ' class="active"' : ''}>${escapeHtml(item.label)}</a>`;
      })
      .join('');

    if (desktopNav) desktopNav.innerHTML = linksHtml;
    if (mobileNav) mobileNav.innerHTML = linksHtml;
  }

  function bindSharedMobileNav() {
    const btn = document.getElementById('mobile-menu-btn');
    const nav = document.getElementById('mobile-nav');
    if (btn && nav && !btn.dataset.sharedBound) {
      btn.dataset.sharedBound = '1';
      btn.setAttribute('aria-expanded', nav.classList.contains('open') ? 'true' : 'false');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const isOpen = nav.classList.toggle('open');
        btn.classList.toggle('open', isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
      nav.addEventListener('click', (e) => {
        if (e.target.closest('a')) {
          nav.classList.remove('open');
          btn.classList.remove('open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  function applySharedSiteChrome(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    if (cfg.brandTitle) {
      document.querySelectorAll('.brand-title').forEach((el) => (el.textContent = cfg.brandTitle));
    }
    if (cfg.brandSub) {
      document.querySelectorAll('.brand-sub').forEach((el) => (el.textContent = cfg.brandSub));
    }
    if (cfg.announcementText) {
      const bar = document.querySelector('.announcement-bar span:nth-child(2)');
      if (bar) bar.textContent = cfg.announcementText;
    }
    if (cfg.youtubeUrl) {
      document.querySelectorAll('a[href*="youtube.com/@AnotherTales"]').forEach((a) => (a.href = cfg.youtubeUrl));
    }
    if (cfg.tiktokUrl) {
      document.querySelectorAll('a[href*="tiktok.com/@anothertales"]').forEach((a) => (a.href = cfg.tiktokUrl));
    }
    if (cfg.discordUrl) {
      document.querySelectorAll('a[href*="discord.gg/"]').forEach((a) => (a.href = cfg.discordUrl));
    }
    if (cfg.facebookUrl) {
      document.querySelectorAll('a[href*="facebook.com/"]').forEach((a) => (a.href = cfg.facebookUrl));
    }
  }

  function filterTeamCreators(rawList, extraMetaList) {
    const source = Array.isArray(rawList) && rawList.length > 0 ? rawList : DEFAULT_TEAM_CREATORS;
    const byName = new Map(DEFAULT_TEAM_CREATORS.map((d) => [d.name.toLowerCase(), d]));
    const extraByName = new Map(
      (Array.isArray(extraMetaList) ? extraMetaList : []).map((x) => [String(x?.name || '').trim().toLowerCase(), x])
    );
    const seen = new Set();
    const out = [];
    for (const raw of source) {
      if (isExcludedTeamMember(raw)) continue;
      const key = String(raw.name || '').trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const def = byName.get(key) || {};
      const extra = extraByName.get(key) || {};
      out.push({
        ...def,
        ...extra,
        ...raw,
        name: String(raw.name || def.name || '').trim(),
        subscribers: String(raw.subscribers || def.subscribers || '').trim(),
        url: String(raw.url || def.url || '').trim(),
        initials: String(raw.initials || def.initials || 'AT').trim().toUpperCase(),
        role: raw.role || extra.role || def.role || 'ทีมงาน Another Tales Studio',
        avatarImage: raw.avatarImage || raw.avatar || extra.avatarImage || extra.avatar || def.avatarImage || '',
        secondaryUrl: raw.secondaryUrl || extra.secondaryUrl || def.secondaryUrl || '',
      });
    }
    return out;
  }

  function getMergedTeamCreators(rawList, extraMetaList) {
    return filterTeamCreators(rawList, extraMetaList);
  }

  async function syncTeamWithGoogleSheetsFirst(firestoreItems) {
    const rawGas = (() => {
      try { return localStorage.getItem('another_tales_sheets_url') || ''; } catch (_) { return ''; }
    })();
    const sheetsUrl = rawGas === 'off' ? '' : (rawGas || DEFAULT_GAS_URL);
    if (sheetsUrl && sheetsUrl.startsWith('https://script.google.com/') && typeof fetch === 'function') {
      try {
        const res = await fetch(`${sheetsUrl}?action=team`).then((r) => r.json());
        if (res && res.ok && Array.isArray(res.team) && res.team.length > 0) {
          const clean = filterTeamCreators(res.team, firestoreItems);
          try {
            localStorage.setItem('another_tales_team', JSON.stringify(clean));
          } catch (_) {}
          return { source: 'sheets', items: clean };
        }
      } catch (_) {}
    }
    if (Array.isArray(firestoreItems) && firestoreItems.length > 0) {
      const clean = filterTeamCreators(firestoreItems);
      try {
        localStorage.setItem('another_tales_team', JSON.stringify(clean));
      } catch (_) {}
      return { source: 'firestore', items: clean };
    }
    return { source: 'defaults', items: DEFAULT_TEAM_CREATORS.map((m) => ({ ...m })) };
  }

  function renderTeamCardsGrid(containerEl, countLabelEl, list) {
    if (!containerEl) return;
    const creators = getMergedTeamCreators(list);
    if (countLabelEl) {
      countLabelEl.textContent = `✦ ทีมงาน & ครีเอเตอร์ทั้งหมด (${creators.length} ช่อง)`;
    }
    const api = global.AnotherTalesMedia;
    const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    containerEl.innerHTML = creators
      .map((m) => {
        const initials = escapeHtml(m.initials || (m.name || 'AT').slice(0, 2).toUpperCase());
        const rawAvatar = String(m.avatarImage || '').trim();
        const refId = api && rawAvatar ? api.parseMediaRef(rawAvatar) : '';
        const resolvedAvatar = rawAvatar && api ? api.resolveMediaUrl(rawAvatar, '') : rawAvatar;
        let avatarHtml = `<span class="team-avatar-fallback">${initials}</span>`;
        if (rawAvatar) {
          if (resolvedAvatar) {
            avatarHtml = `<img src="${escapeHtml(resolvedAvatar)}"${refId ? ` data-at-media="${escapeHtml(refId)}"` : ''} alt="${escapeHtml(m.name)}" class="team-avatar-img" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='grid';" /><span class="team-avatar-fallback" style="display:none;">${initials}</span>`;
          } else if (refId) {
            avatarHtml = `<img src="${BLANK_PIXEL}" data-at-media="${escapeHtml(refId)}" alt="${escapeHtml(m.name)}" class="team-avatar-img hidden" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='grid';" /><span class="team-avatar-fallback">${initials}</span>`;
          }
        }
        const safeUrl = sanitizeSafeUrl(m.url, '#');
        const safeSecUrl = m.secondaryUrl ? sanitizeSafeUrl(m.secondaryUrl, '') : '';
        const extraBadge = m.role ? `<span class="team-role-tag">${escapeHtml(m.role)}</span>` : '';
        return `
          <div class="team-card">
            <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="team-card-link">
              <span class="team-avatar">${avatarHtml}</span>
              <div class="team-info">
                <strong>${escapeHtml(m.name)}</strong>
                <span>${escapeHtml(m.subscribers || '')}</span>
                ${extraBadge}
              </div>
            </a>
            ${safeSecUrl && safeSecUrl !== '#' ? `<a href="${escapeHtml(safeSecUrl)}" target="_blank" rel="noopener noreferrer" class="team-extra-link" title="โปรไฟล์เพิ่มเติม">🔗 โปรไฟล์เพิ่มเติม</a>` : ''}
          </div>`;
      })
      .join('');
    if (api && typeof api.hydrateMediaElements === 'function') api.hydrateMediaElements();
  }

  async function initSharedLayout() {
    if (global.location.pathname.includes('/admin')) return;
    renderSharedNavbar();
    bindSharedMobileNav();
    try {
      const localCfg = JSON.parse(localStorage.getItem('another_tales_site_config') || 'null');
      if (localCfg) applySharedSiteChrome(localCfg);
    } catch (_) {}

    if (!global.FirebaseStore) return;
    try {
      const [navDoc, siteCfg] = await Promise.all([
        global.FirebaseStore.getSettingDoc('nav').catch(() => null),
        global.FirebaseStore.getSiteConfig().catch(() => null),
      ]);
      if (navDoc && Array.isArray(navDoc.items) && navDoc.items.length > 0) {
        localStorage.setItem('another_tales_nav_items', JSON.stringify(navDoc.items));
        renderSharedNavbar(navDoc.items);
      }
      if (siteCfg) applySharedSiteChrome(siteCfg);
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSharedLayout);
  } else {
    initSharedLayout();
  }
  global.addEventListener('firebase-store-ready', initSharedLayout, { once: true });

  global.AnotherTalesCore = {
    DEFAULT_GAS_URL,
    DEFAULT_NAV_ITEMS,
    DEFAULT_SHARED_CATEGORIES,
    DEFAULT_TEAM_CREATORS,
    EXCLUDED_TEAM_NAMES,
    isExcludedTeamMember,
    filterTeamCreators,
    escapeHtml,
    sanitizeSafeUrl,
    formatTHB,
    showToast,
    getStoredNavItems,
    renderSharedNavbar,
    applySharedSiteChrome,
    getMergedTeamCreators,
    syncTeamWithGoogleSheetsFirst,
    renderTeamCardsGrid,
  };
})(window);

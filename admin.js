const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbxr6bFpI6S69h6b8F6M4g4NrsLt2yeupi0dcdnPtoOYwFZTeojxyr0yza6c_Ce4SAM2kw/exec';

const STORAGE_KEYS = {
  sheetsUrl: 'another_tales_sheets_url',
  orders: 'another_tales_orders',
  adminToken: 'another_tales_admin_token',
  adminMode: 'another_tales_admin_mode',
  auditLocal: 'another_tales_local_audit',
};

const rawAdminGasUrl = localStorage.getItem(STORAGE_KEYS.sheetsUrl);

sessionStorage.removeItem(STORAGE_KEYS.adminToken);
sessionStorage.removeItem(STORAGE_KEYS.adminMode);

let hasAuthenticatedThisVisit = false;

const adminState = {
  sheetsUrl: rawAdminGasUrl === 'off' ? '' : (rawAdminGasUrl || DEFAULT_GAS_URL),
  token: '',
  isSandbox: false,
  isFirebaseAdmin: false,
  orders: [],
  products: [],
  auditLogs: [],
  orderFilter: 'all',
  orderSearch: '',
  prodStatusFilter: 'all',
  prodSearch: '',
  emailHistory: JSON.parse(localStorage.getItem('another_tales_email_history') || '[]'),
};

const ORDER_STATUSES = ['รอดำเนินการ', 'กำลังดำเนินการ', 'กำลังจัดส่ง', 'สินค้าส่งแล้ว', 'สำเร็จ', 'ยกเลิก'];
const PRODUCT_STATUSES = ['พร้อมส่ง', 'กำลังดำเนินการ', 'สินค้าส่งแล้ว', 'ยังไม่ส่ง', 'พรีออเดอร์', 'สินค้าหมด', 'หยุดขายชั่วคราว'];

function getStatusClass(st) {
  if (!st) return 'st-available';
  if (st.includes('ส่งแล้ว') || st === 'สำเร็จ' || st === 'พร้อมส่ง') return 'st-shipped';
  if (st.includes('กำลัง')) return 'st-processing';
  if (st.includes('พรีออเดอร์')) return 'st-preorder';
  if (st.includes('ยกเลิก') || st.includes('หมด') || st.includes('หยุด')) return 'st-out';
  return 'st-pending';
}

function renderStatusPill(status) {
  const st = status || 'พร้อมส่ง';
  return `<span class="status-pill ${getStatusClass(st)}">${escapeHtml(st)}</span>`;
}

// ป้องกัน XSS เมื่อนำข้อมูลจากผู้ใช้มาแสดงผลใน DOM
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
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function getTimeSlotInfo(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const h = Number.isNaN(d.getTime()) ? new Date().getHours() : d.getHours();
  if (h >= 5 && h < 12) return { key: 'เช้า', label: 'เช้า (05:00–11:59)', icon: '🌅', cls: 'slot-morning' };
  if (h >= 12 && h < 17) return { key: 'บ่าย', label: 'บ่าย (12:00–16:59)', icon: '☀️', cls: 'slot-afternoon' };
  if (h >= 17 && h < 21) return { key: 'เย็น', label: 'เย็น (17:00–20:59)', icon: '🌇', cls: 'slot-evening' };
  return { key: 'ดึก', label: 'ดึก (21:00–04:59)', icon: '🌙', cls: 'slot-night' };
}

function getCurrentActorMeta() {
  const user = window.FirebaseStore && typeof window.FirebaseStore.getCurrentUser === 'function'
    ? window.FirebaseStore.getCurrentUser()
    : null;
  if (user) {
    return {
      actorUid: user.uid || '',
      actorEmail: user.email || '',
      actorName: user.displayName || (user.email ? user.email.split('@')[0] : 'Admin'),
      actorPhoto: user.photoURL || '',
    };
  }
  return {
    actorUid: '',
    actorEmail: adminState.isSandbox ? 'sandbox@local' : 'admin@anothertales',
    actorName: adminState.isSandbox ? 'Sandbox Admin' : 'Another Tales Admin',
    actorPhoto: '',
  };
}

function logLocalAudit(event, detail, status = 'OK', meta = {}) {
  const logs = JSON.parse(localStorage.getItem(STORAGE_KEYS.auditLocal) || '[]');
  const nowIso = meta.timestamp || new Date().toISOString();
  const slot = meta.timeSlot || getTimeSlotInfo(nowIso).label;
  const actor = meta.actorEmail || meta.actorName ? meta : getCurrentActorMeta();
  const entry = {
    timestamp: nowIso,
    event,
    detail,
    status,
    actorUid: actor.actorUid || '',
    actorEmail: actor.actorEmail || '',
    actorName: actor.actorName || 'Admin',
    section: meta.section || inferEditSection(event),
    targetName: meta.targetName || '',
    timeSlot: slot,
    beforeSummary: meta.beforeSummary || '',
    afterSummary: meta.afterSummary || '',
  };
  logs.unshift(entry);
  const trimmed = logs.slice(0, 200);
  localStorage.setItem(STORAGE_KEYS.auditLocal, JSON.stringify(trimmed));
  adminState.auditLogs = trimmed;
  return entry;
}

function inferEditSection(eventName) {
  const ev = String(eventName || '').toUpperCase();
  if (ev.includes('PRODUCT') || ev.includes('SEED_PRODUCTS')) return 'สินค้า & สต็อก';
  if (ev.includes('CATEGORY')) return 'หมวดหมู่สินค้า';
  if (ev.includes('TEAM')) return 'ทีมงาน & โปรไฟล์';
  if (ev.includes('NAV')) return 'เมนูนำทาง (Navbar)';
  if (ev.includes('BANNER')) return 'แบนเนอร์หน้าแรก';
  if (ev.includes('BGM')) return 'เพลงพื้นหลัง';
  if (ev.includes('BG_') || ev.includes('MEDIA')) return 'คลังรูปภาพ & พื้นหลัง';
  if (ev.includes('HOWTO')) return 'วิดีโอวิธีใช้งาน';
  if (ev.includes('PAGE')) return 'หน้าสินค้าแยก';
  if (ev.includes('COUPON')) return 'คูปองส่วนลด';
  if (ev.includes('CMS')) return 'แก้ไขหน้าบ้าน (CMS)';
  if (ev.includes('ORDER') || ev.includes('SLIP') || ev.includes('EMAIL')) return 'คำสั่งซื้อ & จัดส่ง';
  return 'ระบบหลังบ้าน';
}

async function recordSiteEdit({ event, section, targetName = '', detail = '', beforeSummary = '', afterSummary = '', status = 'OK' }) {
  const actor = getCurrentActorMeta();
  const timeSlot = getTimeSlotInfo(new Date()).label;
  const meta = {
    actorUid: actor.actorUid,
    actorEmail: actor.actorEmail,
    actorName: actor.actorName,
    section: section || inferEditSection(event),
    targetName,
    timeSlot,
    beforeSummary,
    afterSummary,
  };
  logLocalAudit(event, detail, status, meta);
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    try {
      await window.FirebaseStore.addAuditLogAdmin(event, detail, status, meta);
    } catch (err) {
      console.warn('Audit history sync warning:', err);
    }
  }
  if (typeof renderAuditListSecurity === 'function') renderAuditListSecurity();
  if (typeof renderHistoryTab === 'function') renderHistoryTab();
}

async function sheetsPost(payload) {
  const res = await fetch(adminState.sheetsUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

async function sheetsPostAuth(payload) {
  if (!adminState.sheetsUrl || !adminState.sheetsUrl.startsWith('https://script.google.com/')) return null;
  const firebaseIdToken =
    window.FirebaseStore && typeof window.FirebaseStore.getIdToken === 'function'
      ? await window.FirebaseStore.getIdToken().catch(() => '')
      : '';
  return sheetsPost({
    ...payload,
    adminToken: adminState.token || '',
    firebaseIdToken,
  });
}

function updateAdminActorBadge() {
  const badge = document.getElementById('admin-actor-badge');
  const avatar = document.getElementById('admin-actor-avatar');
  const nameEl = document.getElementById('admin-actor-name');
  if (!badge || !nameEl) return;
  const actor = getCurrentActorMeta();
  if (adminState.isFirebaseAdmin || adminState.token || adminState.isSandbox) {
    badge.classList.remove('hidden');
    nameEl.textContent = actor.actorEmail ? `${actor.actorName} (${actor.actorEmail})` : actor.actorName;
    if (avatar) {
      if (actor.actorPhoto) {
        avatar.src = actor.actorPhoto;
        avatar.classList.remove('hidden');
      } else {
        avatar.classList.add('hidden');
      }
    }
  } else {
    badge.classList.add('hidden');
  }
}

function updateHeaderStatus() {
  const dot = document.getElementById('admin-db-dot');
  const label = document.getElementById('admin-mode-label');
  updateAdminActorBadge();
  if (adminState.isFirebaseAdmin) {
    dot.classList.add('connected');
    label.textContent = 'Firebase Firestore (Secure)';
  } else if (adminState.sheetsUrl && !adminState.isSandbox && adminState.token) {
    dot.classList.add('connected');
    label.textContent = 'Google Sheets (Secure)';
  } else if (adminState.isSandbox) {
    dot.classList.remove('connected');
    label.textContent = 'Sandbox Mode (Local)';
  } else {
    dot.classList.remove('connected');
    label.textContent = 'Firebase + Sheets Ready';
  }
}

async function loadDashboardData() {
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    try {
      const [orders, products, auditLogs, siteCfg, catsDoc, teamDoc, couponsDoc, pagesDoc, bannersDoc, howtoDoc, bgDoc, bgmDoc, mediaIdxDoc, navDoc] = await Promise.all([
        window.FirebaseStore.getAllOrdersAdmin(),
        window.FirebaseStore.getProducts(),
        window.FirebaseStore.getAuditLogsAdmin(),
        window.FirebaseStore.getSiteConfig().catch(() => null),
        window.FirebaseStore.getSettingDoc('categories').catch(() => null),
        window.FirebaseStore.getSettingDoc('team').catch(() => null),
        window.FirebaseStore.getSettingDoc('coupons').catch(() => null),
        window.FirebaseStore.getSettingDoc('pages').catch(() => null),
        window.FirebaseStore.getSettingDoc('banners').catch(() => null),
        window.FirebaseStore.getSettingDoc('howto').catch(() => null),
        window.FirebaseStore.getSettingDoc('backgrounds').catch(() => null),
        window.FirebaseStore.getSettingDoc('bgm').catch(() => null),
        window.FirebaseStore.getSettingDoc('media_index').catch(() => null),
        window.FirebaseStore.getSettingDoc('nav').catch(() => null),
      ]);
      adminState.orders = orders;
      adminState.products = products;
      adminState.auditLogs = Array.isArray(auditLogs) && auditLogs.length > 0
        ? auditLogs
        : (JSON.parse(localStorage.getItem(STORAGE_KEYS.auditLocal) || '[]') || []);
      if (products.length === 0 && typeof DEFAULT_SEED_PRODUCTS !== 'undefined') {
        for (const p of DEFAULT_SEED_PRODUCTS) {
          await window.FirebaseStore.saveProductAdmin(p).catch(() => {});
        }
        adminState.products = [...DEFAULT_SEED_PRODUCTS];
      }
      if (siteCfg) {
        localStorage.setItem('another_tales_site_config', JSON.stringify(siteCfg));
        if (siteCfg.sheetsUrl && siteCfg.sheetsUrl.startsWith('https://script.google.com/') && !adminState.sheetsUrl) {
          adminState.sheetsUrl = siteCfg.sheetsUrl;
          localStorage.setItem(STORAGE_KEYS.sheetsUrl, siteCfg.sheetsUrl);
        }
        loadCmsForm();
      } else {
        await window.FirebaseStore.saveSiteConfigAdmin(DEFAULT_SITE_CONFIG).catch(() => {});
      }
      if (catsDoc && Array.isArray(catsDoc.items)) {
        const migrated = migrateLegacyCategoriesAdmin(catsDoc.items);
        localStorage.setItem('another_tales_categories', JSON.stringify(migrated));
        if (migrated.some((c) => CORE_CATEGORY_IDS_ADMIN.has(c.id)) && !catsDoc.items.some((c) => CORE_CATEGORY_IDS_ADMIN.has(c.id))) {
          await window.FirebaseStore.saveSettingDocAdmin('categories', { items: migrated }).catch(() => {});
        }
      } else {
        await window.FirebaseStore.saveSettingDocAdmin('categories', { items: DEFAULT_CATEGORIES }).catch(() => {});
      }
      const cleanedTeam = window.AnotherTalesCore
        ? await window.AnotherTalesCore.syncTeamWithGoogleSheetsFirst(teamDoc && Array.isArray(teamDoc.items) ? teamDoc.items : null)
        : { items: DEFAULT_TEAM };
      const finalTeam = cleanedTeam && Array.isArray(cleanedTeam.items) && cleanedTeam.items.length > 0
        ? cleanedTeam.items
        : [...DEFAULT_TEAM];
      localStorage.setItem('another_tales_team', JSON.stringify(finalTeam));
      if (!teamDoc || !Array.isArray(teamDoc.items) || teamDoc.items.some((m) => window.AnotherTalesCore?.isExcludedTeamMember?.(m))) {
        await window.FirebaseStore.saveSettingDocAdmin('team', { items: finalTeam }).catch(() => {});
      }
      if (couponsDoc && Array.isArray(couponsDoc.items)) {
        localStorage.setItem('another_tales_coupons', JSON.stringify(couponsDoc.items));
      } else {
        await window.FirebaseStore.saveSettingDocAdmin('coupons', { items: DEFAULT_COUPONS }).catch(() => {});
      }
      if (pagesDoc && Array.isArray(pagesDoc.items)) {
        localStorage.setItem('another_tales_pages', JSON.stringify(pagesDoc.items));
      } else {
        await window.FirebaseStore.saveSettingDocAdmin('pages', { items: [] }).catch(() => {});
      }
      if (bannersDoc && Array.isArray(bannersDoc.items) && bannersDoc.items.length > 0) {
        localStorage.setItem('another_tales_banners', JSON.stringify({
          items: bannersDoc.items,
          intervalMs: Number(bannersDoc.intervalMs) || 3500,
        }));
      } else if (window.AnotherTalesMedia) {
        await window.FirebaseStore.saveSettingDocAdmin('banners', {
          items: window.AnotherTalesMedia.DEFAULT_BANNER_SLIDES,
          intervalMs: window.AnotherTalesMedia.DEFAULT_BANNER_INTERVAL_MS,
        }).catch(() => {});
      }
      if (howtoDoc && Array.isArray(howtoDoc.items) && howtoDoc.items.length > 0) {
        localStorage.setItem('another_tales_howto_videos', JSON.stringify(howtoDoc.items));
      } else if (window.AnotherTalesMedia) {
        await window.FirebaseStore.saveSettingDocAdmin('howto', {
          items: window.AnotherTalesMedia.DEFAULT_HOWTO_VIDEOS,
        }).catch(() => {});
      }
      if (bgDoc) {
        const cleanBg = { ...bgDoc };
        delete cleanBg.updatedAt;
        localStorage.setItem('another_tales_backgrounds', JSON.stringify(cleanBg));
      } else if (window.AnotherTalesMedia) {
        await window.FirebaseStore.saveSettingDocAdmin('backgrounds', window.AnotherTalesMedia.DEFAULT_BACKGROUNDS).catch(() => {});
      }
      if (bgmDoc) {
        const cleanBgm = { ...bgmDoc };
        delete cleanBgm.updatedAt;
        localStorage.setItem('another_tales_bgm', JSON.stringify(cleanBgm));
      } else if (window.AnotherTalesMedia) {
        await window.FirebaseStore.saveSettingDocAdmin('bgm', window.AnotherTalesMedia.DEFAULT_BGM_CONFIG).catch(() => {});
      }
      if (mediaIdxDoc && Array.isArray(mediaIdxDoc.items) && window.AnotherTalesMedia) {
        localStorage.setItem('another_tales_media_index', JSON.stringify(mediaIdxDoc.items));
      }
      if (navDoc && Array.isArray(navDoc.items) && navDoc.items.length > 0) {
        localStorage.setItem('another_tales_nav_items', JSON.stringify(navDoc.items));
      } else if (window.AnotherTalesCore) {
        await window.FirebaseStore.saveSettingDocAdmin('nav', {
          items: window.AnotherTalesCore.DEFAULT_NAV_ITEMS,
        }).catch(() => {});
      }
    } catch (err) {
      showToast('ไม่สามารถโหลดข้อมูลจาก Firestore ได้ (ตรวจสอบสิทธิ์ role: admin)');
      return;
    }
  } else if (adminState.sheetsUrl && !adminState.isSandbox && adminState.token) {
    try {
      const res = await sheetsPost({
        action: 'adminDashboard',
        adminToken: adminState.token,
      });
      if (!res || !res.ok) {
        showToast(res?.error || 'Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');
        logoutAdmin();
        return;
      }
      adminState.orders = res.orders || [];
      adminState.products = isPureLegacyCatalogAdmin(res.products) ? [...DEFAULT_SEED_PRODUCTS] : (res.products || []);
      adminState.auditLogs = res.auditLogs || [];
    } catch (err) {
      showToast('ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้');
      return;
    }
  } else {
    adminState.orders = [];
    adminState.products = [];
    adminState.auditLogs = [];
  }
  renderDashboard();
}

function updateHealthStrip() {
  const pendingOrders = adminState.orders.filter((o) => !o.status || o.status === 'รอดำเนินการ' || o.status === 'ยังไม่ส่ง').length;
  const emailPill = document.getElementById('health-email-pill');
  const ordersPill = document.getElementById('health-orders-pill');
  const catalogPill = document.getElementById('health-catalog-pill');
  const teamPill = document.getElementById('health-team-pill');
  const gasUrlInput = document.getElementById('email-gas-url');
  if (gasUrlInput && adminState.sheetsUrl) gasUrlInput.value = adminState.sheetsUrl;
  if (emailPill) {
    const hasGas = adminState.sheetsUrl && adminState.sheetsUrl.startsWith('https://script.google.com/');
    emailPill.className = `health-pill ${hasGas ? 'ok' : 'warn'}`;
    emailPill.textContent = hasGas ? '📧 อีเมลแจ้งเตือน: Apps Script พร้อมส่งอัตโนมัติ' : '📧 อีเมลแจ้งเตือน: พร้อมส่งผ่าน Mail / ยังไม่ผูก Apps Script';
  }
  if (catalogPill) {
    const totalProds = adminState.products.length;
    const readyProds = adminState.products.filter((p) => {
      const st = p.status || 'พร้อมส่ง';
      return (Number(p.stock) || 0) > 0 && st !== 'สินค้าหมด' && st !== 'หยุดขายชั่วคราว';
    }).length;
    catalogPill.className = `health-pill ${readyProds === totalProds && totalProds > 0 ? 'ok' : 'warn'}`;
    catalogPill.textContent = `🛍️ สินค้าพร้อมขาย: ${readyProds}/${totalProds}`;
  }
  if (teamPill) {
    const team = typeof getTeamLocal === 'function' ? getTeamLocal() : [];
    const withAv = team.filter((m) => String(m.avatarImage || '').trim()).length;
    teamPill.className = `health-pill ${withAv > 0 ? 'ok' : 'warn'}`;
    teamPill.textContent = `👥 โปรไฟล์ทีมงานมีรูป: ${withAv}/${team.length}`;
  }
  if (ordersPill) {
    ordersPill.className = `health-pill ${pendingOrders > 0 ? 'warn' : 'ok'}`;
    ordersPill.textContent = `📦 ออเดอร์รอดำเนินการ: ${pendingOrders}`;
  }
}

function renderOrdersTable() {
  const ordersTbody = document.getElementById('admin-orders-tbody');
  if (!ordersTbody) return;
  const q = adminState.orderSearch.trim().toLowerCase();
  const filtered = adminState.orders.filter((o) => {
    const st = o.status || 'รอดำเนินการ';
    const matchStatus = adminState.orderFilter === 'all' || st === adminState.orderFilter;
    const matchQ =
      !q ||
      String(o.orderId || '').toLowerCase().includes(q) ||
      String(o.email || '').toLowerCase().includes(q) ||
      String(o.customerName || '').toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  if (filtered.length === 0) {
    ordersTbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);">ไม่พบคำสั่งซื้อในเงื่อนไขนี้</td></tr>';
    return;
  }

  ordersTbody.innerHTML = filtered
    .map(
      (o) => `
      <tr>
        <td>
          <strong>${escapeHtml(o.orderId)}</strong>
          <div style="margin-top:4px;">${renderStatusPill(o.status || 'รอดำเนินการ')}</div>
        </td>
        <td>
          <div><strong>${escapeHtml(o.customerName)}</strong></div>
          <div class="muted" style="font-size:0.78rem;">✉️ ${escapeHtml(o.email)}</div>
        </td>
        <td><strong style="color:var(--gold-soft);">${formatTHB(o.total)}</strong></td>
        <td>
          ${o.slipDataUrl
            ? `<button type="button" class="coupon-btn" data-view-slip="${escapeHtml(o.orderId)}" style="padding:4px 10px;font-size:0.76rem;">🖼️ ดูสลิป</button><div class="muted" style="font-size:0.74rem;margin-top:3px;">${escapeHtml(o.slipStatus || 'รอตรวจสลิป')}</div>`
            : `<span class="muted" style="font-size:0.78rem;">${escapeHtml(o.slipStatus || 'ยังไม่แนบสลิป')}</span>`}
        </td>
        <td>${escapeHtml(o.createdAt ? new Date(o.createdAt).toLocaleDateString('th-TH') : '-')}</td>
        <td>
          <div style="display:flex;gap:4px;align-items:center;">
            <input type="text" class="status-select-inline" data-track-input="${escapeHtml(o.orderId)}" value="${escapeHtml(o.trackingCode || '')}" placeholder="เลขพัสดุ / ลิงก์ส่งงาน" style="width:145px;" />
            <button type="button" class="coupon-btn" data-save-track="${escapeHtml(o.orderId)}" style="padding:4px 8px;font-size:0.72rem;">บันทึก</button>
          </div>
          ${o.emailNotifiedAt ? `<div class="muted" style="font-size:0.7rem;color:#6ee7a0;margin-top:3px;">✓ แจ้งอีเมลแล้ว</div>` : ''}
        </td>
        <td style="white-space:nowrap;">
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <select class="status-select" data-order-status="${escapeHtml(o.orderId)}">
              ${ORDER_STATUSES
                .map((st) => `<option value="${st}" ${(o.status || 'รอดำเนินการ') === st ? 'selected' : ''}>${st}</option>`)
                .join('')}
            </select>
            <button type="button" class="coupon-btn" data-email-order="${escapeHtml(o.orderId)}" style="padding:4px 8px;font-size:0.74rem;" title="แจ้งเตือนสถานะเข้าอีเมลลูกค้า">📧 แจ้งอีเมล</button>
            <button type="button" class="cart-remove" data-del-order="${escapeHtml(o.orderId)}">ลบ</button>
          </div>
        </td>
      </tr>`
    )
    .join('');
}

function renderProductsTable() {
  const prodTbody = document.getElementById('admin-products-tbody');
  if (!prodTbody) return;
  const q = adminState.prodSearch.trim().toLowerCase();
  const filtered = adminState.products.filter((p) => {
    const st = p.status || (Number(p.stock) === 0 ? 'สินค้าหมด' : 'พร้อมส่ง');
    const matchSt = adminState.prodStatusFilter === 'all' || st === adminState.prodStatusFilter;
    const matchQ =
      !q ||
      String(p.id || '').toLowerCase().includes(q) ||
      String(p.title || '').toLowerCase().includes(q);
    return matchSt && matchQ;
  });

  if (filtered.length === 0) {
    prodTbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">ไม่พบสินค้าตามเงื่อนไข</td></tr>';
    return;
  }

  prodTbody.innerHTML = filtered
    .map((p) => {
      const st = p.status || (Number(p.stock) === 0 ? 'สินค้าหมด' : 'พร้อมส่ง');
      const rawImg = p.image || p.imageUrl || '';
      const resolvedThumb = rawImg && window.AnotherTalesMedia ? window.AnotherTalesMedia.resolveMediaUrl(rawImg, 'assets/hero-banner.jpg') : rawImg;
      const refId = rawImg && window.AnotherTalesMedia ? window.AnotherTalesMedia.parseMediaRef(rawImg) : '';
      const thumbHtml = rawImg
        ? `<img src="${escapeHtml(resolvedThumb)}"${refId ? ` data-at-media="${escapeHtml(refId)}"` : ''} alt="${escapeHtml(p.title)}" style="width:46px;height:46px;object-fit:cover;border-radius:8px;border:1px solid var(--gold-border);flex-shrink:0;" onerror="this.src='assets/hero-banner.jpg'" />`
        : `<span style="width:46px;height:46px;border-radius:8px;background:var(--bg-surface);border:1px dashed var(--border-subtle);display:grid;place-items:center;font-size:0.75rem;color:var(--text-muted);flex-shrink:0;">SVG</span>`;
      return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            ${thumbHtml}
            <div>
              <strong>${escapeHtml(p.title)}</strong>
              <div class="muted" style="font-size:0.74rem;"><code>${escapeHtml(p.id)}</code>${p.creatorName ? ` • 👤 ${escapeHtml(p.creatorName)}` : ''}${p.externalUrl ? ` • 🔗 มีลิงก์เสริม` : ''}${p.statusNote ? ` • ${escapeHtml(p.statusNote)}` : ''}</div>
            </div>
          </div>
        </td>
        <td>
          <div>${escapeHtml(p.collectionLabel || p.collection)}</div>
          <div class="muted" style="font-size:0.75rem;">${escapeHtml(getCategoryTitleAdmin(p.category))}</div>
        </td>
        <td>
          <strong style="color:var(--gold-soft);">${formatTHB(p.price)}</strong>
          <div class="muted" style="font-size:0.75rem;">สต็อก: ${escapeHtml(p.stock ?? 50)}</div>
        </td>
        <td>
          <div style="display:flex;flex-direction:column;gap:5px;align-items:flex-start;">
            ${renderStatusPill(st)}
            <select class="status-select-inline" data-prod-status="${escapeHtml(p.id)}">
              ${PRODUCT_STATUSES.map((opt) => `<option value="${opt}" ${st === opt ? 'selected' : ''}>${opt}</option>`).join('')}
            </select>
          </div>
        </td>
        <td style="white-space:nowrap;">
          <button type="button" class="coupon-btn" data-edit-prod="${escapeHtml(p.id)}" style="padding:4px 9px;font-size:0.76rem;margin-right:4px;">✏️ แก้ไข</button>
          <button type="button" class="coupon-btn" data-jump-media="true" style="padding:4px 8px;font-size:0.74rem;margin-right:4px;" title="เปิดคลังรูปภาพ">📸 คลังรูป</button>
          ${rawImg ? `<button type="button" class="admin-del-img-btn" data-clear-prod-img="${escapeHtml(p.id)}" style="padding:4px 8px;font-size:0.74rem;margin-right:4px;" title="ลบรูปสินค้านี้ออก">🗑️ ลบรูป</button>` : ''}
          <button type="button" class="coupon-btn" data-email-prod="${escapeHtml(p.id)}" style="padding:4px 9px;font-size:0.76rem;margin-right:4px;" title="ส่งอีเมลแจ้งจัดส่งสินค้านี้">📧</button>
          <button type="button" class="cart-remove" data-del-prod="${escapeHtml(p.id)}">ลบ</button>
        </td>
      </tr>`;
    })
    .join('');
}

function renderDashboard() {
  const revenue = adminState.orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const pending = adminState.orders.filter((o) => !o.status || o.status === 'รอดำเนินการ' || o.status === 'ยังไม่ส่ง').length;

  document.getElementById('kpi-revenue').textContent = formatTHB(revenue);
  document.getElementById('kpi-orders').textContent = String(adminState.orders.length);
  document.getElementById('kpi-pending').textContent = String(pending);
  document.getElementById('kpi-products').textContent = String(adminState.products.length);

  updateHealthStrip();
  renderOrdersTable();
  renderProductsTable();

  // Audit Logs & Edit History
  renderAuditListSecurity();
  if (typeof renderHistoryTab === 'function') renderHistoryTab();

  renderAnalyticsCharts();
  loadCmsForm();
  renderExtraManage();
  renderCouponsAdmin();
  loadReviewsAdmin();
  if (typeof renderEmailHistory === 'function') renderEmailHistory();
}

function showDashboardView() {
  document.getElementById('admin-login-section').classList.add('hidden');
  document.getElementById('admin-dashboard-section').classList.remove('hidden');
  document.getElementById('admin-logout-btn').classList.remove('hidden');
  updateHeaderStatus();
  loadDashboardData();
}

function logoutAdmin(clearAuth = true) {
  hasAuthenticatedThisVisit = false;
  adminState.token = '';
  adminState.isSandbox = false;
  adminState.isFirebaseAdmin = false;
  sessionStorage.removeItem(STORAGE_KEYS.adminToken);
  sessionStorage.removeItem(STORAGE_KEYS.adminMode);
  const emailEl = document.getElementById('admin-email');
  const passEl = document.getElementById('admin-password');
  if (emailEl) emailEl.value = '';
  if (passEl) passEl.value = '';
  document.getElementById('admin-login-section').classList.remove('hidden');
  document.getElementById('admin-dashboard-section').classList.add('hidden');
  document.getElementById('admin-logout-btn').classList.add('hidden');
  if (clearAuth && window.FirebaseStore && typeof window.FirebaseStore.enforcePerVisitAuth === 'function') {
    window.FirebaseStore.enforcePerVisitAuth().catch(() => {});
  } else if (clearAuth && window.FirebaseStore && typeof window.FirebaseStore.logout === 'function') {
    window.FirebaseStore.logout().catch(() => {});
  }
  updateHeaderStatus();
}

// Login Events (Firebase Email + Password — Strict per-visit auth)
document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('admin-login-error');
  errEl.classList.add('hidden');

  const email = document.getElementById('admin-email').value.trim();
  const password = document.getElementById('admin-password').value;

  if (!window.FirebaseStore) {
    errEl.textContent = 'กำลังโหลดระบบ Firebase กรุณารอสักครู่แล้วลองใหม่';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    if (typeof window.FirebaseStore.enforcePerVisitAuth === 'function') {
      await window.FirebaseStore.enforcePerVisitAuth();
    }
    const profile = await window.FirebaseStore.loginWithEmail(email, password);
    if (profile.role !== 'admin') {
      await window.FirebaseStore.logout().catch(() => {});
      errEl.textContent = `บัญชี ${profile.email} ไม่มีสิทธิ์แอดมิน`;
      errEl.classList.remove('hidden');
      return;
    }
    hasAuthenticatedThisVisit = true;
    adminState.isFirebaseAdmin = true;
    adminState.isSandbox = false;
    await window.FirebaseStore.addAuditLogAdmin('ADMIN_LOGIN_OK', `เข้าสู่ระบบด้วยอีเมล ${profile.email}`, 'OK');
    document.getElementById('admin-password').value = '';
    showToast(`เข้าสู่ระบบแอดมินสำเร็จ (${profile.displayName})`);
    showDashboardView();
  } catch (err) {
    errEl.textContent = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง (หากใช้บัญชี Google ให้กดปุ่ม "เข้าสู่ระบบด้วย Google" ด้านล่าง)';
    errEl.classList.remove('hidden');
  }
});

document.getElementById('admin-google-btn').addEventListener('click', async () => {
  const errEl = document.getElementById('admin-login-error');
  errEl.classList.add('hidden');
  if (!window.FirebaseStore) {
    errEl.textContent = 'กำลังโหลด Firebase SDK กรุณาลองอีกครั้ง';
    errEl.classList.remove('hidden');
    return;
  }
  try {
    if (typeof window.FirebaseStore.enforcePerVisitAuth === 'function') {
      await window.FirebaseStore.enforcePerVisitAuth();
    }
    const profile = await window.FirebaseStore.loginWithGoogle();
    if (profile.role !== 'admin') {
      await window.FirebaseStore.logout().catch(() => {});
      errEl.textContent = `บัญชี ${profile.email} มีสิทธิ์เป็น "${profile.role}" (ต้องตั้ง role: "admin" ใน Firestore > users > ${profile.uid} ก่อน)`;
      errEl.classList.remove('hidden');
      return;
    }
    hasAuthenticatedThisVisit = true;
    adminState.isFirebaseAdmin = true;
    adminState.isSandbox = false;
    await window.FirebaseStore.addAuditLogAdmin('ADMIN_LOGIN_OK', `เข้าสู่ระบบด้วย ${profile.email}`, 'OK');
    showToast(`เข้าสู่ระบบแอดมินสำเร็จ (${profile.displayName})`);
    showDashboardView();
  } catch (err) {
    errEl.textContent = err.message || 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้';
    errEl.classList.remove('hidden');
  }
});

// Real-only login (Sandbox demo removed)

document.getElementById('admin-logout-btn').addEventListener('click', () => {
  logoutAdmin();
  showToast('ออกจากระบบแอดมินแล้ว');
});

// Tabs
document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.adminTab;
    document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.toggle('active', b === btn));
    ['orders', 'products', 'categories', 'coupons', 'team', 'pages', 'howto', 'media', 'bgm', 'email', 'reviews', 'analytics', 'cms', 'history', 'security'].forEach((t) => {
      const el = document.getElementById(`tab-${t}`);
      if (el) el.classList.toggle('hidden', t !== target);
    });
    if (target === 'email' && typeof runSystemDiagnostics === 'function') runSystemDiagnostics();
    if (target === 'history' && typeof renderHistoryTab === 'function') renderHistoryTab();
  });
});

// Orders Filter & Search
const ordersFilterBar = document.getElementById('orders-status-filter');
if (ordersFilterBar) {
  ordersFilterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter-order]');
    if (!btn) return;
    adminState.orderFilter = btn.dataset.filterOrder;
    ordersFilterBar.querySelectorAll('[data-filter-order]').forEach((b) => b.classList.toggle('active', b === btn));
    renderOrdersTable();
  });
}
const ordersSearchInput = document.getElementById('orders-search-input');
if (ordersSearchInput) {
  ordersSearchInput.addEventListener('input', (e) => {
    adminState.orderSearch = e.target.value;
    renderOrdersTable();
  });
}

// Products Filter & Search
const prodFilterBar = document.getElementById('products-status-filter');
if (prodFilterBar) {
  prodFilterBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter-prod-status]');
    if (!btn) return;
    adminState.prodStatusFilter = btn.dataset.filterProdStatus;
    prodFilterBar.querySelectorAll('[data-filter-prod-status]').forEach((b) => b.classList.toggle('active', b === btn));
    renderProductsTable();
  });
}
const prodSearchInput = document.getElementById('products-search-input');
if (prodSearchInput) {
  prodSearchInput.addEventListener('input', (e) => {
    adminState.prodSearch = e.target.value;
    renderProductsTable();
  });
}

// Slip Review Modal, Tracking Save, Email Prompt & Order Delete
let activeSlipOrderId = null;
const slipModal = document.getElementById('slip-modal');

document.getElementById('admin-orders-tbody').addEventListener('click', async (e) => {
  const slipBtn = e.target.closest('[data-view-slip]');
  if (slipBtn) {
    const order = adminState.orders.find((o) => o.orderId === slipBtn.dataset.viewSlip);
    if (!order) return;
    activeSlipOrderId = order.orderId;
    document.getElementById('slip-modal-info').textContent = `${order.orderId} • ${order.customerName} • ${formatTHB(order.total)} (${order.slipStatus || 'รอตรวจสลิป'})`;
    document.getElementById('slip-modal-img').src = order.slipDataUrl || '';
    slipModal.classList.remove('hidden');
    return;
  }

  const trackBtn = e.target.closest('[data-save-track]');
  if (trackBtn) {
    const orderId = trackBtn.dataset.saveTrack;
    const input = document.querySelector(`[data-track-input="${CSS.escape(orderId)}"]`);
    const trackingCode = input ? input.value.trim() : '';
    const order = adminState.orders.find((o) => o.orderId === orderId);
    if (order) order.trackingCode = trackingCode;
    if (adminState.isFirebaseAdmin && window.FirebaseStore && order?.docId) {
      await window.FirebaseStore.updateOrderDetailsAdmin(order.docId, { trackingCode });
      await window.FirebaseStore.addAuditLogAdmin('ORDER_TRACKING', `บันทึกเลขพัสดุ/ลิงก์ ${orderId}`, 'OK');
    }
    await sheetsPostAuth({ action: 'adminUpdateOrderStatus', orderId, status: order?.status || 'รอดำเนินการ', trackingCode }).catch(() => {});
    showToast(`บันทึกพัสดุ/ลิงก์ของ ${orderId} แล้ว`);
    return;
  }

  const emailBtn = e.target.closest('[data-email-order]');
  if (emailBtn && typeof openEmailNotifyModal === 'function') {
    const order = adminState.orders.find((o) => o.orderId === emailBtn.dataset.emailOrder);
    if (order) openEmailNotifyModal({ order });
    return;
  }

  const delBtn = e.target.closest('[data-del-order]');
  if (!delBtn) return;
  const orderId = delBtn.dataset.delOrder;
  const order = adminState.orders.find((o) => o.orderId === orderId);
  if (adminState.isFirebaseAdmin && window.FirebaseStore && order?.docId) {
    await window.FirebaseStore.deleteOrderAdmin(order.docId);
    await window.FirebaseStore.addAuditLogAdmin('ORDER_DELETE', `ลบคำสั่งซื้อ ${orderId}`, 'OK');
  } else {
    logLocalAudit('ORDER_DELETE', `ลบคำสั่งซื้อ ${orderId}`, 'OK');
  }
  await sheetsPostAuth({ action: 'adminDeleteOrder', orderId }).catch(() => {});
  const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]').filter((o) => o.orderId !== orderId);
  localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
  adminState.orders = adminState.orders.filter((o) => o.orderId !== orderId);
  showToast(`ลบคำสั่งซื้อ ${orderId} แล้ว`);
  renderDashboard();
});

// Order Status Update
document.getElementById('admin-orders-tbody').addEventListener('change', async (e) => {
  const select = e.target.closest('[data-order-status]');
  if (!select) return;
  const orderId = select.dataset.orderStatus;
  const status = select.value;
  const order = adminState.orders.find((o) => o.orderId === orderId);
  if (order) order.status = status;

  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    if (order && order.docId) {
      const updates = status === 'สินค้าส่งแล้ว' ? { status, shippedAt: new Date().toISOString() } : { status };
      await window.FirebaseStore.updateOrderDetailsAdmin(order.docId, updates);
      await window.FirebaseStore.addAuditLogAdmin('ORDER_STATUS', `อัปเดต ${orderId} -> ${status}`, 'OK');
      await sheetsPostAuth({ action: 'adminUpdateOrderStatus', orderId, status }).catch(() => {});
      showToast(`อัปเดต ${orderId} -> ${status} (Firestore)`);
      renderDashboard();
    }
  } else if (adminState.sheetsUrl && !adminState.isSandbox) {
    const res = await sheetsPostAuth({
      action: 'adminUpdateOrderStatus',
      orderId,
      status,
    });
    if (res && res.ok) {
      showToast(`อัปเดต ${orderId} -> ${status}`);
      renderDashboard();
    } else {
      showToast(res?.error || 'อัปเดตไม่สำเร็จ');
    }
  } else {
    const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]');
    const target = orders.find((o) => o.orderId === orderId);
    if (target) target.status = status;
    localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
    logLocalAudit('ORDER_STATUS', `อัปเดต ${orderId} -> ${status}`, 'OK');
    showToast(`อัปเดต ${orderId} -> ${status}`);
    renderDashboard();
  }

  if (status === 'สินค้าส่งแล้ว' && order && typeof openEmailNotifyModal === 'function') {
    openEmailNotifyModal({ order });
  }
});

// Add / Update Product
document.getElementById('admin-add-product-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const col = document.getElementById('new-prod-col').value;
  const cat = document.getElementById('new-prod-cat').value;
  const cats = getCategoriesLocal();
  const colObj = cats.find((c) => c.id === col);
  const prodId = document.getElementById('new-prod-id').value.trim();
  const existing = adminState.products.find((x) => x.id === prodId);
  const descVal = document.getElementById('new-prod-desc')?.value.trim() || '';
  const excerptVal = document.getElementById('new-prod-excerpt').value.trim();
  const variantsRaw = document.getElementById('new-prod-variants')?.value.trim() || '';
  const parsedVariants = variantsRaw
    ? variantsRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : (existing?.variants || ['Standard']);
  const rankRaw = document.getElementById('new-prod-rank')?.value;
  const parsedRank = rankRaw ? Number(rankRaw) : existing?.newestRank;
  const product = {
    ...(existing || {}),
    id: prodId,
    title: document.getElementById('new-prod-title').value.trim(),
    collection: col,
    collectionLabel: colObj ? colObj.title : (col === 'guildgate' ? 'GuildGate' : 'Another Company'),
    category: cat,
    price: Number(document.getElementById('new-prod-price').value),
    stock: Number(document.getElementById('new-prod-stock').value),
    status: document.getElementById('new-prod-status')?.value || 'พร้อมส่ง',
    statusNote: document.getElementById('new-prod-status-note')?.value.trim() || '',
    badge: document.getElementById('new-prod-badge').value.trim() || 'NEW',
    badgeType: document.getElementById('new-prod-badge-type')?.value || (col === 'guildgate' ? 'neon' : 'crimson'),
    image: document.getElementById('new-prod-image').value.trim(),
    excerpt: excerptVal || existing?.excerpt || 'สินค้าใหม่จาก Another Tales Studio',
    description: descVal || existing?.description || excerptVal || '',
    variants: parsedVariants.length > 0 ? parsedVariants : ['Standard'],
    creatorName: document.getElementById('new-prod-creator')?.value.trim() || '',
    externalUrl: document.getElementById('new-prod-external-url')?.value.trim() || '',
    externalLabel: document.getElementById('new-prod-external-label')?.value.trim() || '',
  };
  if (parsedRank && Number.isFinite(parsedRank)) product.newestRank = parsedRank;

  const beforeSummary = existing
    ? `${existing.title} • ฿${existing.price} • ${existing.status || 'พร้อมส่ง'} (${existing.category})`
    : 'เพิ่มสินค้าใหม่';
  const afterSummary = `${product.title} • ฿${product.price} • ${product.status} (${product.category})`;

  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    await window.FirebaseStore.saveProductAdmin(product);
    await recordSiteEdit({
      event: existing ? 'PRODUCT_UPDATE' : 'PRODUCT_CREATE',
      section: 'สินค้า & สต็อก',
      targetName: product.title,
      detail: `${existing ? 'แก้ไข' : 'เพิ่ม'}สินค้า ${product.id} (${product.status})`,
      beforeSummary,
      afterSummary,
    });
    await sheetsPostAuth({ action: 'adminSaveProduct', product }).catch(() => {});
    localStorage.setItem('another_tales_products_override', JSON.stringify(adminState.products));
    showToast('บันทึกสินค้าลง Firestore แล้ว');
    e.target.reset();
    if (typeof updateProdImagePreview === 'function') updateProdImagePreview('');
    loadDashboardData();
  } else if (adminState.sheetsUrl && !adminState.isSandbox) {
    const res = await sheetsPostAuth({
      action: 'adminSaveProduct',
      product,
    });
    if (res && res.ok) {
      await recordSiteEdit({
        event: existing ? 'PRODUCT_UPDATE' : 'PRODUCT_CREATE',
        section: 'สินค้า & สต็อก',
        targetName: product.title,
        detail: `${existing ? 'แก้ไข' : 'เพิ่ม'}สินค้า ${product.id}`,
        beforeSummary,
        afterSummary,
      });
      showToast('บันทึกสินค้าลง Google Sheets แล้ว');
      e.target.reset();
      if (typeof updateProdImagePreview === 'function') updateProdImagePreview('');
      loadDashboardData();
    } else {
      showToast(res?.error || 'บันทึกไม่สำเร็จ');
    }
  } else {
    const idx = adminState.products.findIndex((x) => x.id === product.id);
    if (idx >= 0) {
      adminState.products[idx] = product;
      showToast(`อัปเดตสินค้า ${product.id} แล้ว`);
    } else {
      adminState.products.push(product);
      showToast('เพิ่มสินค้าแล้ว');
    }
    await recordSiteEdit({
      event: idx >= 0 ? 'PRODUCT_UPDATE' : 'PRODUCT_CREATE',
      section: 'สินค้า & สต็อก',
      targetName: product.title,
      detail: `${idx >= 0 ? 'แก้ไข' : 'เพิ่ม'}สินค้า ${product.id}`,
      beforeSummary,
      afterSummary,
    });
    localStorage.setItem('another_tales_products_override', JSON.stringify(adminState.products));
    e.target.reset();
    if (typeof updateProdImagePreview === 'function') updateProdImagePreview('');
    renderDashboard();
  }
});

// Edit, Quick Status Change, Email & Delete Product
const adminProdTbody = document.getElementById('admin-products-tbody');
adminProdTbody.addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-prod-status]');
  if (!sel) return;
  const prodId = sel.dataset.prodStatus;
  const p = adminState.products.find((x) => x.id === prodId);
  if (!p) return;
  const prevStatus = p.status || 'พร้อมส่ง';
  p.status = sel.value;
  localStorage.setItem('another_tales_products_override', JSON.stringify(adminState.products));
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    await window.FirebaseStore.saveProductAdmin(p);
  }
  await recordSiteEdit({
    event: 'PRODUCT_STATUS',
    section: 'สินค้า & สต็อก',
    targetName: p.title || p.id,
    detail: `เปลี่ยนสถานะสินค้า ${p.id} -> ${p.status}`,
    beforeSummary: prevStatus,
    afterSummary: p.status,
  });
  await sheetsPostAuth({ action: 'adminSaveProduct', product: p }).catch(() => {});
  showToast(`อัปเดตสถานะ "${p.title}" -> ${p.status}`);
  renderDashboard();
});

adminProdTbody.addEventListener('click', async (e) => {
  const jumpMedia = e.target.closest('[data-jump-media]');
  if (jumpMedia) {
    document.querySelector('[data-admin-tab="media"]')?.click();
    return;
  }

  const editBtn = e.target.closest('[data-edit-prod]');
  if (editBtn) {
    const p = adminState.products.find((x) => x.id === editBtn.dataset.editProd);
    if (!p) return;
    document.getElementById('new-prod-id').value = p.id || '';
    document.getElementById('new-prod-title').value = p.title || '';
    document.getElementById('new-prod-col').value = p.collection || 'another-company';
    document.getElementById('new-prod-cat').value = p.category || 'minecraft-skin';
    document.getElementById('new-prod-price').value = p.price ?? 0;
    document.getElementById('new-prod-stock').value = p.stock ?? 50;
    if (document.getElementById('new-prod-status')) document.getElementById('new-prod-status').value = p.status || 'พร้อมส่ง';
    if (document.getElementById('new-prod-status-note')) document.getElementById('new-prod-status-note').value = p.statusNote || '';
    document.getElementById('new-prod-badge').value = p.badge || 'NEW';
    if (document.getElementById('new-prod-badge-type')) document.getElementById('new-prod-badge-type').value = p.badgeType || 'crimson';
    if (document.getElementById('new-prod-rank')) document.getElementById('new-prod-rank').value = p.newestRank || '';
    if (document.getElementById('new-prod-variants')) {
      document.getElementById('new-prod-variants').value = Array.isArray(p.variants) ? p.variants.join(', ') : '';
    }
    if (document.getElementById('new-prod-creator')) document.getElementById('new-prod-creator').value = p.creatorName || '';
    if (document.getElementById('new-prod-external-url')) document.getElementById('new-prod-external-url').value = p.externalUrl || '';
    if (document.getElementById('new-prod-external-label')) document.getElementById('new-prod-external-label').value = p.externalLabel || '';
    document.getElementById('new-prod-image').value = p.image || '';
    if (typeof updateProdImagePreview === 'function') updateProdImagePreview(p.image || '');
    document.getElementById('new-prod-excerpt').value = p.excerpt || '';
    if (document.getElementById('new-prod-desc')) document.getElementById('new-prod-desc').value = p.description || '';
    showToast(`โหลดข้อมูล "${p.title}" ขึ้นฟอร์มแก้ไขแล้ว`);
    return;
  }

  const clearImgBtn = e.target.closest('[data-clear-prod-img]');
  if (clearImgBtn) {
    const p = adminState.products.find((x) => x.id === clearImgBtn.dataset.clearProdImg);
    if (!p) return;
    const prevImg = p.image || p.imageUrl || '-';
    p.image = '';
    p.imageUrl = '';
    localStorage.setItem('another_tales_products_override', JSON.stringify(adminState.products));
    if (adminState.isFirebaseAdmin && window.FirebaseStore) {
      await window.FirebaseStore.saveProductAdmin(p);
    }
    await recordSiteEdit({
      event: 'PRODUCT_IMG_CLEAR',
      section: 'สินค้า & สต็อก',
      targetName: p.title || p.id,
      detail: `ลบรูปสินค้า ${p.id}`,
      beforeSummary: prevImg,
      afterSummary: 'SVG สำรอง',
    });
    await sheetsPostAuth({ action: 'adminSaveProduct', product: p }).catch(() => {});
    showToast(`ลบรูปภาพของ "${p.title}" แล้ว (สลับเป็นภาพ SVG สำรอง)`);
    renderDashboard();
    return;
  }

  const emailProdBtn = e.target.closest('[data-email-prod]');
  if (emailProdBtn && typeof openEmailNotifyModal === 'function') {
    const p = adminState.products.find((x) => x.id === emailProdBtn.dataset.emailProd);
    if (p) openEmailNotifyModal({ product: p });
    return;
  }

  const btn = e.target.closest('[data-del-prod]');
  if (!btn) return;
  const productId = btn.dataset.delProd;
  const targetProd = adminState.products.find((p) => p.id === productId);

  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    await window.FirebaseStore.deleteProductAdmin(productId);
    await recordSiteEdit({
      event: 'PRODUCT_DELETE',
      section: 'สินค้า & สต็อก',
      targetName: targetProd?.title || productId,
      detail: `ลบสินค้า ${productId}`,
      beforeSummary: targetProd ? `${targetProd.title} • ฿${targetProd.price}` : productId,
      afterSummary: 'ถูกลบออก',
    });
    await sheetsPostAuth({ action: 'adminDeleteProduct', productId }).catch(() => {});
    showToast(`ลบสินค้า ${productId} จาก Firestore แล้ว`);
    loadDashboardData();
  } else if (adminState.sheetsUrl && !adminState.isSandbox) {
    const res = await sheetsPostAuth({
      action: 'adminDeleteProduct',
      productId,
    });
    if (res && res.ok) {
      await recordSiteEdit({
        event: 'PRODUCT_DELETE',
        section: 'สินค้า & สต็อก',
        targetName: targetProd?.title || productId,
        detail: `ลบสินค้า ${productId}`,
        beforeSummary: targetProd?.title || productId,
        afterSummary: 'ถูกลบออก',
      });
      showToast(`ลบสินค้า ${productId} แล้ว`);
      loadDashboardData();
    } else {
      showToast(res?.error || 'ลบไม่สำเร็จ');
    }
  } else {
    adminState.products = adminState.products.filter((p) => p.id !== productId);
    localStorage.setItem('another_tales_products_override', JSON.stringify(adminState.products));
    await recordSiteEdit({
      event: 'PRODUCT_DELETE',
      section: 'สินค้า & สต็อก',
      targetName: targetProd?.title || productId,
      detail: `ลบสินค้า ${productId}`,
      beforeSummary: targetProd?.title || productId,
      afterSummary: 'ถูกลบออก',
    });
    showToast(`ลบสินค้า ${productId} แล้ว`);
    renderDashboard();
  }
});

// Export Orders CSV (Google Sheets Ready)
document.getElementById('export-csv-btn').addEventListener('click', () => {
  if (adminState.orders.length === 0) {
    showToast('ยังไม่มีคำสั่งซื้อสำหรับ Export');
    return;
  }
  const headers = ['orderId', 'createdAt', 'customerName', 'email', 'deliveryMethod', 'paymentMethod', 'total', 'slipStatus', 'status'];
  const csvRows = [
    headers.join(','),
    ...adminState.orders.map((o) =>
      headers
        .map((h) => `"${String(o[h] ?? '').replace(/"/g, '""')}"`)
        .join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `another-tales-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('ดาวน์โหลดไฟล์ CSV สำหรับ Google Sheets แล้ว');
});

// Sync Orders to script.google.com
document.getElementById('sync-sheets-btn').addEventListener('click', async () => {
  if (!adminState.sheetsUrl) {
    showToast('กรุณาใส่ Web App URL ของ script.google.com ในหน้า Login หรือ Sheets DB ก่อน');
    return;
  }
  if (adminState.orders.length === 0) {
    showToast('ยังไม่มีคำสั่งซื้อให้ซิงค์');
    return;
  }
  let synced = 0;
  for (const o of adminState.orders) {
    try {
      const res = await sheetsPost({ action: 'createOrder', ...o });
      if (res && res.ok) synced += 1;
    } catch (err) {
      console.warn(err);
    }
  }
  showToast(synced > 0 ? `ซิงค์ ${synced} ออเดอร์เข้า Google Sheets สำเร็จ!` : 'ซิงค์ไม่สำเร็จ กรุณาตรวจสอบ Code.gs ใน Apps Script');
});

// Seed Default Products & Categories to Firestore (+ optional Sheets sync)
const DEFAULT_SEED_PRODUCTS = [
  { id: 'ac-skin-pack', title: 'Another Company — Minecraft Skin Pack (Ch.1–6)', collection: 'another-company', collectionLabel: 'Another Company', category: 'minecraft-skin', price: 290, newestRank: 1, badge: 'BESTSELLER', badgeType: 'crimson', image: 'assets/product-skin.jpg', svgType: 'skinpack', excerpt: 'ชุดสกินตัวละคร Another Company 6 แบบความละเอียด HD สำหรับ Roleplay & คัตซีน', description: 'ชุดสกิน Minecraft ความละเอียด HD ครบ 6 ตัวละครจากคัตซีน Another Company (ดอนกิโฆเต้, ออริเอล, โรเดียน และทีมตัวละครหลัก)\n• รองรับทั้ง Java Edition และ Bedrock Edition (.png)\n• พร้อมคู่มือการติดตั้งและไฟล์ตัวอย่างโพสท่า', variants: ['Java + Bedrock Pack', 'HD 128×128 Pack'], stock: 999 },
  { id: 'ac-emoji-pack', title: 'Another Company — Chibi Emoji Pack (24 ลาย)', collection: 'another-company', collectionLabel: 'Another Company', category: 'emoji', price: 190, newestRank: 2, badge: 'NEW CH.6', badgeType: 'crimson', image: 'assets/product-emoji.jpg', svgType: 'emoji', excerpt: 'ชุดอิโมจิและรีแอ็กชันจิบิ 24 ลาย สำหรับ Discord, YouTube Member และไลฟ์สตรีม', description: 'แพ็กอิโมจิตัวละครจิบิจาก Another Company รวมอารมณ์ตลก ตกใจ ไฟลุก และมีมประจำบท 24 ลาย\n• ไฟล์ PNG พื้นหลังโปร่งใสหลายขนาด (128px / 256px / 512px)\n• นำไปใช้ในเซิร์ฟเวอร์ Discord หรือสตรีมได้ทันที', variants: ['24 Emoji Pack (PNG)', 'Static + Animated GIF'], stock: 999 },
  { id: 'ac-figure-don', title: 'Don Quixote & Dante — Collector Figure (Ch.6)', collection: 'another-company', collectionLabel: 'Another Company', category: 'figure', price: 1590, newestRank: 3, badge: 'LIMITED DROP', badgeType: 'crimson', image: 'assets/product-figure.jpg', svgType: 'figure', excerpt: 'ฟิกเกอร์สะสมดอนกิโฆเต้ใต้แสงจันทร์สีเลือด ฐานนาฬิกาเพลิง ความสูง 18 ซม.', description: 'ฟิกเกอร์ลงสีสำเร็จพร้อมฐานดีไซน์นาฬิกาเพลิง Crimson Clockwork สูง 18 ซม. แรงบันดาลใจจากคัตซีนบทที่ 6 นามของข้าคือดอนกิโฆเต้\n• วัสดุเรซิน/PVC เกรดสะสม พร้อมกล่องพิมพ์ลายทอง', variants: ['Standard 18cm', 'Deluxe LED Base'], stock: 20 },
  { id: 'ac-artwork-crimson', title: 'Another Company: Blood Moon — Art Print & 4K', collection: 'another-company', collectionLabel: 'Another Company', category: 'artwork', price: 450, newestRank: 4, badge: 'ORIGINAL ART', badgeType: 'crimson', image: 'assets/product-artwork.jpg', svgType: 'artwork', excerpt: 'ภาพวาดดิจิทัลออริจินัลฉากพระจันทร์สีเลือด & หอนาฬิกา ความละเอียด 4K + ภาพพิมพ์ A3', description: 'ผลงานภาพวาด Fanart & Key Visual ประจำซีซัน Another Company บทที่ 1–6\n• รับไฟล์ดิจิทัลความละเอียด 4K (ไม่มีลายน้ำ) หรือชุดพร้อมภาพพิมพ์อาร์ตการ์ด A3 300gsm', variants: ['Digital 4K File', 'A3 Art Print + 4K File'], stock: 45 },
  { id: 'gg-skin-pack', title: 'GuildGate — Mage Guilds Skin Collection', collection: 'guildgate', collectionLabel: 'GuildGate', category: 'minecraft-skin', price: 320, newestRank: 5, badge: 'SEASON I', badgeType: 'neon', svgType: 'skinpack2', excerpt: 'ชุดสกินจอมเวทย์ทั้ง 5 กิลด์ แนวแฟนตาซีนีออนจากโปรเจกต์ GuildGate', description: 'สกินตัวละครชุดจอมเวทย์ 5 กิลด์ในจักรวาล GuildGate SS1 ดีไซน์ผ้าคลุมเวทมนตร์และตราประจำกิลด์\n• ไฟล์ .png พร้อมสลับใช้งานได้ทั้ง Java & Bedrock Edition', variants: ['5 Guilds Full Set', 'Custom Color Variant'], stock: 999 },
  { id: 'gg-emoji-pack', title: 'GuildGate — Neon Chibi Emoji Set (18 ลาย)', collection: 'guildgate', collectionLabel: 'GuildGate', category: 'emoji', price: 160, newestRank: 6, badge: 'DIGITAL', badgeType: 'neon', svgType: 'emojiNeon', excerpt: 'เซ็ตอิโมจิจอมเวทย์และสัตว์อัญเชิญโทนสีฟ้า Cyan–ชมพู Neon จาก GuildGate', description: 'อิโมจิลายเส้นน่ารักคมชัด 18 ลาย ธีม 5 กิลด์จอมเวทย์แห่ง GuildGate พร้อมเวอร์ชันมีแสง Glow ใช้แต่งห้องแชท Discord และ OBS Overlay', variants: ['18 Neon Emoji Pack', 'Stream Chat Bundle'], stock: 999 },
  { id: 'gg-figure-mage', title: 'GuildGate Portal Guardian — Display Figure', collection: 'guildgate', collectionLabel: 'GuildGate', category: 'figure', price: 1390, newestRank: 7, badge: 'PRE-ORDER', badgeType: 'neon', svgType: 'figureNeon', excerpt: 'ฟิกเกอร์ผู้พิทักษ์ประตูมิติแห่ง GuildGate โทนสีฟ้า-ม่วง เอฟเฟกต์โปร่งแสง 16 ซม.', description: 'ฟิกเกอร์ตัวละครกิลด์จอมเวทย์ยืนบนแท่นประตูมิติ GuildGate เอฟเฟกต์ออร่าโปร่งแสง ความสูง 16 ซม. สำหรับตั้งโชว์คู่คอลเลกชัน Another Tales', variants: ['Standard 16cm', 'Collector Edition'], stock: 15 },
  { id: 'gg-artwork-commission', title: 'GuildGate & Team OC — Portrait Commission', collection: 'guildgate', collectionLabel: 'GuildGate', category: 'artwork', price: 690, newestRank: 8, badge: 'COMMISSION', badgeType: 'neon', svgType: 'artwork2', excerpt: 'บริการภาพวาดตัวละครสไตล์ Another Tales Full-Color ระดับปกคลิป & แฟนอาร์ต OC', description: 'สั่งวาดภาพตัวละคร OC / สกิน Minecraft ในสไตล์อนิเมะกึ่งดาร์กแฟนตาซีแบบจัดเต็มแสงเงา สำหรับทำปกคลิป YouTube, โปรไฟล์ หรือสะสม', variants: ['Bust-Up Full Color', 'Half-Body + BG Scene'], stock: 30 },
];

document.getElementById('seed-firestore-btn').addEventListener('click', async () => {
  if (!adminState.isFirebaseAdmin || !window.FirebaseStore) {
    showToast('กรุณาเข้าสู่ระบบแอดมินด้วย Google (Firebase) ก่อน');
    return;
  }
  const defaults = DEFAULT_SEED_PRODUCTS;
  const retiredIds = ['ac-hoodie', 'ac-keychain', 'gg-deskmat', 'ac-standee-ch6', 'ac-tee-crimson', 'gg-map-pack', 'at-sticker-set'];
  for (const oldId of retiredIds) {
    await window.FirebaseStore.deleteProductAdmin(oldId).catch(() => {});
    await sheetsPostAuth({ action: 'adminDeleteProduct', productId: oldId }).catch(() => {});
  }
  for (const p of defaults) {
    await window.FirebaseStore.saveProductAdmin(p);
    await sheetsPostAuth({ action: 'adminSaveProduct', product: p }).catch(() => {});
  }
  localStorage.setItem('another_tales_categories', JSON.stringify(DEFAULT_CATEGORIES));
  localStorage.setItem('another_tales_products_override', JSON.stringify(defaults));
  await syncSettingToFirestore('categories', DEFAULT_CATEGORIES, 'CATEGORY_SYNC', 'ซิงค์ 4 หมวดหมู่ใหม่ (สกิน Minecraft, อิโมจิ, ฟิกเกอร์, ภาพวาด)');
  await window.FirebaseStore.addAuditLogAdmin('SEED_PRODUCTS', `ซิงค์สินค้า ${defaults.length} ชิ้นและ 4 หมวดหมู่ใหม่ขึ้น Firestore`, 'OK');
  showToast('ซิงค์สินค้า 8 ชิ้น + 4 หมวดใหม่ขึ้น Firestore สำเร็จ!');
  loadDashboardData();
});

// Site CMS Config & Analytics
const DEFAULT_SITE_CONFIG = {
  brandTitle: 'ANOTHER TALES',
  brandSub: 'OFFICIAL STUDIO STORE',
  announcementText: 'ANOTHER COMPANY: CHAPTER VI — ใช้โค้ด ANOTHER10 ลดทันที 10% • จัดส่งสินค้าผ่านอีเมลทันที (ฟรี)',
  heroPill: 'SEASON II : ANOTHER COMPANY',
  heroImage: 'assets/hero-banner.jpg',
  heroDesc: 'สัมผัสสกิน Minecraft, อิโมจิ, ฟิกเกอร์ และภาพวาดออริจินัลจากจักรวาล Another Tales แรงบันดาลใจจากคัตซีน Another Company และ GuildGate',
  aboutBadge: 'STUDIO STORY & DELIVERY',
  aboutTitle: 'เกี่ยวกับร้าน Another Tales & การจัดส่งสินค้า',
  aboutParagraph: 'สินค้าทั้ง 4 หมวดหมู่ (สกิน Minecraft, อิโมจิ, ฟิกเกอร์ และภาพวาด) ออกแบบและดูแลโดยทีมงาน Another Tales Studio โดยตรง พร้อมแจ้งเตือนสถานะและลิงก์รับงานเข้าอีเมลลูกค้า (สามารถติดต่อสอบถามเพิ่มเติมได้ตลอดเวลาทาง Discord อย่างเป็นทางการ)',
  youtubeUrl: 'https://www.youtube.com/@AnotherTalesporject',
  tiktokUrl: 'https://www.tiktok.com/@anothertales_studio',
  discordUrl: 'https://discord.gg/xdbUvJxaX',
  facebookUrl: 'https://web.facebook.com/profile.php?id=61550865576054',
  freeShippingThreshold: 1500,
  shippingFee: 50,
  sheetsUrl: DEFAULT_GAS_URL,
};

function getSiteConfigLocal() {
  try {
    return { ...DEFAULT_SITE_CONFIG, ...JSON.parse(localStorage.getItem('another_tales_site_config') || '{}') };
  } catch (e) {
    return { ...DEFAULT_SITE_CONFIG };
  }
}

function loadCmsForm() {
  const cfg = getSiteConfigLocal();
  document.getElementById('cms-brand-title').value = cfg.brandTitle;
  document.getElementById('cms-brand-sub').value = cfg.brandSub;
  document.getElementById('cms-announcement').value = cfg.announcementText;
  document.getElementById('cms-hero-pill').value = cfg.heroPill;
  document.getElementById('cms-hero-image').value = cfg.heroImage || '';
  const heroPrev = document.getElementById('cms-hero-preview');
  if (heroPrev) {
    const rawH = String(cfg.heroImage || '').trim();
    if (!rawH || rawH === 'none') {
      heroPrev.classList.add('hidden');
    } else {
      heroPrev.classList.remove('hidden');
      const refId = window.AnotherTalesMedia ? window.AnotherTalesMedia.parseMediaRef(rawH) : '';
      if (refId) heroPrev.setAttribute('data-at-media', refId);
      else heroPrev.removeAttribute('data-at-media');
      heroPrev.src = window.AnotherTalesMedia ? window.AnotherTalesMedia.resolveMediaUrl(rawH, 'assets/hero-banner.jpg') : rawH;
    }
  }
  document.getElementById('cms-hero-desc').value = cfg.heroDesc;
  if (document.getElementById('cms-about-title')) document.getElementById('cms-about-title').value = cfg.aboutTitle || '';
  if (document.getElementById('cms-about-badge')) document.getElementById('cms-about-badge').value = cfg.aboutBadge || '';
  if (document.getElementById('cms-about-paragraph')) document.getElementById('cms-about-paragraph').value = cfg.aboutParagraph || '';
  document.getElementById('cms-youtube-url').value = cfg.youtubeUrl;
  document.getElementById('cms-tiktok-url').value = cfg.tiktokUrl;
  if (document.getElementById('cms-discord-url')) document.getElementById('cms-discord-url').value = cfg.discordUrl || 'https://discord.gg/xdbUvJxaX';
  if (document.getElementById('cms-facebook-url')) document.getElementById('cms-facebook-url').value = cfg.facebookUrl || 'https://web.facebook.com/profile.php?id=61550865576054';
  document.getElementById('cms-free-shipping').value = cfg.freeShippingThreshold;
  document.getElementById('cms-shipping-fee').value = cfg.shippingFee;
}

document.getElementById('cms-hero-image').addEventListener('input', (e) => {
  const heroPrev = document.getElementById('cms-hero-preview');
  if (!heroPrev) return;
  const val = e.target.value.trim();
  if (!val || val === 'none') {
    heroPrev.classList.add('hidden');
    return;
  }
  heroPrev.classList.remove('hidden');
  heroPrev.src = window.AnotherTalesMedia ? window.AnotherTalesMedia.resolveMediaUrl(val, 'assets/hero-banner.jpg') : val;
});

document.getElementById('admin-cms-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const cfg = {
    brandTitle: document.getElementById('cms-brand-title').value.trim(),
    brandSub: document.getElementById('cms-brand-sub').value.trim(),
    announcementText: document.getElementById('cms-announcement').value.trim(),
    heroPill: document.getElementById('cms-hero-pill').value.trim(),
    heroImage: document.getElementById('cms-hero-image').value.trim(),
    heroDesc: document.getElementById('cms-hero-desc').value.trim(),
    aboutTitle: document.getElementById('cms-about-title')?.value.trim() || '',
    aboutBadge: document.getElementById('cms-about-badge')?.value.trim() || '',
    aboutParagraph: document.getElementById('cms-about-paragraph')?.value.trim() || '',
    youtubeUrl: document.getElementById('cms-youtube-url').value.trim(),
    tiktokUrl: document.getElementById('cms-tiktok-url').value.trim(),
    discordUrl: document.getElementById('cms-discord-url')?.value.trim() || 'https://discord.gg/xdbUvJxaX',
    facebookUrl: document.getElementById('cms-facebook-url')?.value.trim() || 'https://web.facebook.com/profile.php?id=61550865576054',
    freeShippingThreshold: Number(document.getElementById('cms-free-shipping').value) || 1500,
    shippingFee: Number(document.getElementById('cms-shipping-fee').value) || 50,
    sheetsUrl: adminState.sheetsUrl || '',
  };
  const prevCfg = getSiteConfigLocal();
  localStorage.setItem('another_tales_site_config', JSON.stringify(cfg));
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    await window.FirebaseStore.saveSiteConfigAdmin(cfg);
  }
  await sheetsPostAuth({ action: 'adminSaveSiteConfig', config: cfg }).catch((err) => {
    console.warn('Sheets CMS sync skipped:', err);
  });
  await recordSiteEdit({
    event: 'CMS_UPDATE',
    section: 'แก้ไขหน้าบ้าน (CMS)',
    targetName: cfg.brandTitle || 'Site Config',
    detail: 'อัปเดตข้อความ รูป Hero และลิงก์โซเชียลหน้าบ้าน',
    beforeSummary: `${prevCfg.brandTitle} • Hero: ${prevCfg.heroImage || 'default'}`,
    afterSummary: `${cfg.brandTitle} • Hero: ${cfg.heroImage || 'ซ่อน'}`,
    status: adminState.isFirebaseAdmin ? 'OK' : 'DEMO',
  });
  showToast('บันทึกการตั้งค่าหน้าบ้านสำเร็จ! รีเฟรชหน้าร้านเพื่อดูผล');
});

document.getElementById('cms-reset-btn').addEventListener('click', () => {
  localStorage.removeItem('another_tales_site_config');
  loadCmsForm();
  showToast('คืนค่าเริ่มต้นหน้าบ้านแล้ว');
});

function renderAnalyticsCharts() {
  const analytics = JSON.parse(localStorage.getItem('another_tales_analytics') || 'null') || {
    daily: {},
    pages: {},
  };
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = `${d.getDate()}/${d.getMonth() + 1}`;
    const count = analytics.daily[key] || 0;
    days.push({ key, label, count });
  }

  const todayCount = days[days.length - 1].count;
  const total7d = days.reduce((s, d) => s + d.count, 0);
  const conv = total7d > 0 ? ((adminState.orders.length / total7d) * 100).toFixed(1) : '0.0';

  document.getElementById('kpi-visitors-today').textContent = String(todayCount);
  document.getElementById('kpi-visitors-7d').textContent = String(total7d);
  document.getElementById('kpi-conversion').textContent = `${conv}%`;

  const maxVal = Math.max(...days.map((d) => d.count), 10);
  const chartW = 520;
  const chartH = 200;
  const barW = 40;
  const gap = (chartW - days.length * barW) / (days.length + 1);

  const barsSvg = days
    .map((d, idx) => {
      const h = Math.max(8, Math.round((d.count / maxVal) * 140));
      const x = Math.round(gap + idx * (barW + gap));
      const y = 165 - h;
      const isToday = idx === days.length - 1;
      return `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${isToday ? '#d4af37' : '#9e1b2a'}" opacity="${isToday ? '1' : '0.85'}"/>
          <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="#f3efe6" font-size="11" font-weight="600">${d.count}</text>
          <text x="${x + barW / 2}" y="186" text-anchor="middle" fill="#a6a2ad" font-size="11">${d.label}</text>
        </g>`;
    })
    .join('');

  document.getElementById('visitors-chart').innerHTML = `
    <svg viewBox="0 0 ${chartW} ${chartH}" style="width:100%;height:auto;display:block;">
      <line x1="12" y1="165" x2="${chartW - 12}" y2="165" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      ${barsSvg}
    </svg>`;

  const pageEntries = Object.entries(analytics.pages || {});
  const maxPage = Math.max(...pageEntries.map(([, v]) => v), 1);
  const pageLabels = {
    'index.html': 'หน้าแรก & ร้านค้า',
    'categories.html': 'หมวดหมู่สินค้า',
    'team.html': 'ทีมงาน & โปรเจค',
    'recover.html': 'ลืมหมายเลขสั่งซื้อ',
  };

  document.getElementById('pages-chart').innerHTML = pageEntries
    .map(([k, v]) => {
      const pct = Math.round((v / maxPage) * 100);
      return `
        <div>
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;margin-bottom:4px;">
            <span>${escapeHtml(pageLabels[k] || k)}</span>
            <strong style="color:var(--gold-soft);">${v} ครั้ง</strong>
          </div>
          <div class="shipping-track" style="margin-top:0;">
            <div class="shipping-fill" style="width:${pct}%;"></div>
          </div>
        </div>`;
    })
    .join('');

  const breakdownEl = document.getElementById('status-breakdown-chart');
  if (breakdownEl) {
    const prodCounts = {};
    adminState.products.forEach((p) => {
      const st = p.status || (Number(p.stock) === 0 ? 'สินค้าหมด' : 'พร้อมส่ง');
      prodCounts[st] = (prodCounts[st] || 0) + 1;
    });
    const orderCounts = {};
    adminState.orders.forEach((o) => {
      const st = o.status || 'รอดำเนินการ';
      orderCounts[st] = (orderCounts[st] || 0) + 1;
    });
    const renderBars = (title, map, total) => {
      const entries = Object.entries(map);
      if (entries.length === 0) return `<div><h5 style="color:var(--gold-soft);margin-bottom:8px;">${title}</h5><p class="muted">ยังไม่มีข้อมูล</p></div>`;
      return `<div><h5 style="color:var(--gold-soft);margin-bottom:10px;">${title} (${total})</h5><div style="display:flex;flex-direction:column;gap:8px;">${entries
        .map(([label, val]) => {
          const pct = Math.round((val / Math.max(total, 1)) * 100);
          return `<div><div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:4px;"><span>${renderStatusPill(label)}</span><strong>${val} (${pct}%)</strong></div><div class="shipping-track" style="margin-top:0;"><div class="shipping-fill" style="width:${pct}%;"></div></div></div>`;
        })
        .join('')}</div></div>`;
    };
    breakdownEl.innerHTML =
      renderBars('🛍️ สัดส่วนสถานะสินค้า', prodCounts, adminState.products.length) +
      renderBars('📦 สัดส่วนสถานะคำสั่งซื้อ', orderCounts, adminState.orders.length);
  }
}

// Categories & Team CRUD
const DEFAULT_CATEGORIES = [
  { id: 'all', title: 'สินค้าทั้งหมด', icon: '✦', group: 'all', showOnHome: true, bannerImage: 'assets/hero-banner.jpg', description: 'ดูสินค้าทั้งหมดในร้าน', notice: 'รวมสินค้า Official Merch และงานดิจิทัลจากทุกจักรวาลในร้าน Another Tales — กดที่สินค้าแต่ละชิ้นเพื่อดูรายละเอียดและตัวเลือกสินค้า' },
  { id: 'another-company', title: 'Another Company', icon: '⏳', group: 'collection', showOnHome: true, bannerImage: 'assets/hero-banner.jpg', description: 'Season II • คอลเลกชันดาร์กแฟนตาซี', notice: 'คอลเลกชันจักรวาล Another Company (Season II) โทน Crimson & Antique Gold รวมสกิน อิโมจิ ฟิกเกอร์ และภาพวาดประจำบท' },
  { id: 'guildgate', title: 'GuildGate', icon: '⚔️', group: 'collection', showOnHome: true, bannerImage: 'assets/product-deskmat.jpg', description: 'Season I • คอลเลกชันนีออนแฟนตาซี', notice: 'คอลเลกชันจักรวาล GuildGate (Season I) โทน Obsidian & Neon Gold รวมสินค้าและงานสะสมธีมกิลด์แฟนตาซี' },
  { id: 'minecraft-skin', title: 'สกิน Minecraft', icon: '🎮', group: 'category', showOnHome: true, bannerImage: 'assets/product-skin.jpg', description: 'HD Skin • สกินตัวละคร Roleplay & คัตซีน', notice: 'ไฟล์สกิน Minecraft ความละเอียด HD (64x64 / 128x128 .png) พร้อมคู่มือการติดตั้ง — กรุณาตรวจสอบตัวเลือกโมเดล Steve / Alex ก่อนยืนยันรายการ' },
  { id: 'emoji', title: 'อิโมจิ', icon: '😄', group: 'category', showOnHome: true, bannerImage: 'assets/product-emoji.jpg', description: 'Emotes • ชุดอิโมจิ Discord & สตรีม', notice: 'ชุดไฟล์ PNG พื้นหลังโปร่งใสหลายขนาดสำหรับ Discord Nitro & YouTube Membership สามารถนำไปตั้งค่าใช้งานได้ทันทีหลังได้รับไฟล์' },
  { id: 'figure', title: 'ฟิกเกอร์', icon: '♟️', group: 'category', showOnHome: true, bannerImage: 'assets/product-figure.jpg', description: 'Collector • ฟิกเกอร์โมเดลตัวละครสะสม', notice: 'ฟิกเกอร์โมเดลสะสมผลิตแบบ Pre-order & Limited Run กรุณาตรวจสอบขนาด วัสดุ และรอบการจัดส่งในรายละเอียดสินค้าให้ครบถ้วนก่อนสั่งซื้อ' },
  { id: 'artwork', title: 'ภาพวาด', icon: '🎨', group: 'category', showOnHome: true, bannerImage: 'assets/product-artwork.jpg', description: 'Illustration • ภาพวาดออริจินัล & คอมมิชชัน', notice: 'ไฟล์ภาพอาร์ตเวิร์คความละเอียดสูงและงานพรินต์สะสม ใช้สำหรับสะสมส่วนตัวเท่านั้น ห้ามนำไปใช้เชิงพาณิชย์หรือฝึก AI โดยไม่ได้รับอนุญาต' },
];

const ADMIN_CAT_FALLBACKS = Object.fromEntries(
  DEFAULT_CATEGORIES.map((c) => [c.id, { bannerImage: c.bannerImage, notice: c.notice }])
);

const RETIRED_CATEGORY_IDS_ADMIN = new Set(['apparel', 'collectibles', 'digital']);
const CORE_CATEGORY_IDS_ADMIN = new Set(['minecraft-skin', 'emoji', 'figure', 'artwork']);

function normalizeCategoryItem(c) {
  if (!c) return c;
  let group = c.group;
  if (!group) {
    if (c.id === 'all') group = 'all';
    else if (c.id === 'another-company' || c.id === 'guildgate') group = 'collection';
    else group = 'category';
  }
  const fb = ADMIN_CAT_FALLBACKS[c.id] || {};
  return {
    ...c,
    group,
    showOnHome: c.showOnHome !== false,
    bannerImage: c.bannerImage || c.image || fb.bannerImage || 'assets/hero-banner.jpg',
    notice: c.notice || fb.notice || '',
  };
}

function isPureLegacyCatalogAdmin(list) {
  if (!Array.isArray(list) || list.length === 0) return false;
  const hasCore = list.some((p) => CORE_CATEGORY_IDS_ADMIN.has(p.category));
  const allRetired = list.every((p) => RETIRED_CATEGORY_IDS_ADMIN.has(p.category));
  return !hasCore && allRetired;
}

function getCategoryTitleAdmin(catId) {
  const found = getCategoriesLocal().find((c) => c.id === catId);
  return found ? found.title : (catId || '-');
}

function migrateLegacyCategoriesAdmin(list) {
  if (!Array.isArray(list) || list.length === 0) return [...DEFAULT_CATEGORIES];
  const normalized = list.map(normalizeCategoryItem);
  const hasCore = normalized.some((c) => CORE_CATEGORY_IDS_ADMIN.has(c.id));
  const catRows = normalized.filter((c) => c.group === 'category');
  if (!hasCore && catRows.length > 0 && catRows.every((c) => RETIRED_CATEGORY_IDS_ADMIN.has(c.id))) {
    return [
      ...normalized.filter((c) => !RETIRED_CATEGORY_IDS_ADMIN.has(c.id)),
      ...DEFAULT_CATEGORIES.filter((c) => CORE_CATEGORY_IDS_ADMIN.has(c.id)),
    ];
  }
  return normalized;
}

const DEFAULT_TEAM = [
  { name: 'Tokiwa Night', subscribers: 'ผู้ติดตาม 2.97 พัน คน', url: 'https://www.youtube.com/@Tokiwa_night', initials: 'TN' },
  { name: '_GzzK_', subscribers: 'ผู้ติดตาม 274 คน', url: 'https://www.youtube.com/@_gzzk_9284', initials: 'GZ' },
  { name: '_AnniaChibi', subscribers: 'ผู้ติดตาม 2.54 พัน คน', url: 'https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4', initials: 'AC' },
  { name: 'SAMVERLATE', subscribers: 'ผู้ติดตาม 2.5 พัน คน', url: 'https://www.youtube.com/@samverlate', initials: 'SV' },
  { name: 'Kingjasdax TV', subscribers: 'ผู้ติดตาม 1.05 หมื่น คน', url: 'https://www.youtube.com/@KingjasdaxTV', initials: 'KJ' },
  { name: 'MultiNa_RP', subscribers: 'ผู้ติดตาม 4.97 พัน คน', url: 'https://www.youtube.com/@MultiNa_Ch', initials: 'MN' },
  { name: 'Amosim', subscribers: 'ผู้ติดตาม 584 คน', url: 'https://www.youtube.com/@Amosim-0', initials: 'AM' },
  { name: 'RIN_CH', subscribers: 'ผู้ติดตาม 2.29 พัน คน', url: 'https://www.youtube.com/@RIN_CH_15', initials: 'RC' },
  { name: 'Ken_kenta', subscribers: 'ผู้ติดตาม 467 คน', url: 'https://www.youtube.com/@Goodnight-as', initials: 'KK' },
  { name: 'MayGamerTH', subscribers: 'ผู้ติดตาม 6.13 พัน คน', url: 'https://www.youtube.com/@MayGamerTH', initials: 'MG' },
  { name: 'THE Ak Auto gamer', subscribers: 'ผู้ติดตาม 3.23 พัน คน', url: 'https://www.youtube.com/@theakautogamer7843', initials: 'AK' },
  { name: 'MuMaMi_', subscribers: 'ผู้ติดตาม 492 คน', url: 'https://www.youtube.com/@MuMaMi05', initials: 'MM' },
  { name: 'KeinaShark', subscribers: 'ผู้ติดตาม 1 พัน คน', url: 'https://www.youtube.com/@keinashark7021', initials: 'KS' },
  { name: 'MrBearOne', subscribers: 'ผู้ติดตาม 788 คน', url: 'https://www.youtube.com/@BearOnlyOne', initials: 'MB' },
  { name: 'KaijuFour', subscribers: 'ผู้ติดตาม 549 คน', url: 'https://www.youtube.com/@kaijufour', initials: 'KF' },
];

function getCategoriesLocal() {
  const raw = JSON.parse(localStorage.getItem('another_tales_categories') || 'null');
  return migrateLegacyCategoriesAdmin(raw);
}

function getTeamLocal() {
  const saved = JSON.parse(localStorage.getItem('another_tales_team') || 'null');
  if (window.AnotherTalesCore && typeof window.AnotherTalesCore.filterTeamCreators === 'function') {
    return window.AnotherTalesCore.filterTeamCreators(saved);
  }
  const blocked = new Set(['tataee', 'zygardteal']);
  const list = Array.isArray(saved) && saved.length > 0 ? saved : [...DEFAULT_TEAM];
  return list.filter((m) => m && !blocked.has(String(m.name || '').trim().toLowerCase()));
}

function countProductsInCategory(cat) {
  const products = adminState.products || [];
  if (cat.id === 'all' || cat.group === 'all') return products.length;
  return products.filter((p) => p.collection === cat.id || p.category === cat.id).length;
}

const GROUP_LABELS = {
  all: '✦ ภาพรวม',
  collection: '⚔️ คอลเลกชัน',
  category: '🗂️ ประเภทสินค้า',
};

function renderExtraManage() {
  const cats = getCategoriesLocal();
  const team = getTeamLocal();
  const products = adminState.products || [];

  const collections = cats.filter((c) => c.group === 'collection');
  const productCats = cats.filter((c) => c.group === 'category');

  const prodColSelect = document.getElementById('new-prod-col');
  if (prodColSelect && collections.length > 0) {
    const cur = prodColSelect.value;
    prodColSelect.innerHTML = collections.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`).join('');
    if (collections.some((c) => c.id === cur)) prodColSelect.value = cur;
  }
  const prodCatSelect = document.getElementById('new-prod-cat');
  if (prodCatSelect && productCats.length > 0) {
    const cur = prodCatSelect.value;
    prodCatSelect.innerHTML = productCats.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`).join('');
    if (productCats.some((c) => c.id === cur)) prodCatSelect.value = cur;
  }

  document.getElementById('admin-cats-tbody').innerHTML = cats
    .map(
      (c, idx) => `
    <tr>
      <td>${escapeHtml(c.icon)}</td>
      <td>
        <strong>${escapeHtml(c.title)}</strong>
        <div class="muted" style="font-size:0.74rem;">${escapeHtml(c.id)}${c.showOnHome === false ? ' • ซ่อนจากหน้าร้าน' : ''}</div>
      </td>
      <td><span class="status-badge" style="font-size:0.74rem;">${GROUP_LABELS[c.group] || '🗂️ ประเภทสินค้า'}</span></td>
      <td>${countProductsInCategory(c)}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="coupon-btn" data-move-cat="${idx}" data-dir="-1" title="เลื่อนขึ้น" style="padding:3px 6px;font-size:0.72rem;" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="coupon-btn" data-move-cat="${idx}" data-dir="1" title="เลื่อนลง" style="padding:3px 6px;font-size:0.72rem;" ${idx === cats.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="coupon-btn" data-edit-cat="${escapeHtml(c.id)}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
        <button type="button" class="cart-remove" data-del-cat="${escapeHtml(c.id)}">ลบ</button>
      </td>
    </tr>`
    )
    .join('');

  const assignTbody = document.getElementById('admin-assign-tbody');
  if (assignTbody) {
    if (products.length === 0) {
      assignTbody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;">ยังไม่มีสินค้าในระบบ (เพิ่มสินค้าในแท็บสินค้าก่อน)</td></tr>';
    } else {
      assignTbody.innerHTML = products
        .map(
          (p) => `
        <tr data-assign-row="${escapeHtml(p.id)}">
          <td><strong>${escapeHtml(p.title)}</strong><div class="muted" style="font-size:0.72rem;">${escapeHtml(p.id)}</div></td>
          <td>
            <select data-assign-col="${escapeHtml(p.id)}" style="padding:4px 8px;border-radius:6px;background:var(--bg-surface);color:var(--text-main);border:1px solid var(--gold-border);">
              ${collections.map((c) => `<option value="${escapeHtml(c.id)}" ${p.collection === c.id ? 'selected' : ''}>${escapeHtml(c.title)}</option>`).join('')}
            </select>
          </td>
          <td>
            <select data-assign-cat="${escapeHtml(p.id)}" style="padding:4px 8px;border-radius:6px;background:var(--bg-surface);color:var(--text-main);border:1px solid var(--gold-border);">
              ${productCats.map((c) => `<option value="${escapeHtml(c.id)}" ${p.category === c.id ? 'selected' : ''}>${escapeHtml(c.title)}</option>`).join('')}
            </select>
          </td>
          <td><button type="button" class="coupon-btn" data-save-assign="${escapeHtml(p.id)}" style="padding:4px 10px;font-size:0.76rem;">บันทึก</button></td>
        </tr>`
        )
        .join('');
    }
  }

  const teamSummaryEl = document.getElementById('team-avatar-summary');
  if (teamSummaryEl) {
    const withAvCount = team.filter((m) => String(m.avatarImage || '').trim()).length;
    teamSummaryEl.innerHTML = `
      <span>📸 โปรไฟล์ที่มีรูปแล้ว: <strong>${withAvCount} / ${team.length} ช่อง</strong></span>
      <span class="muted">คลิกปุ่ม "📤 เพิ่มรูป" ที่แถวของทีมงานแต่ละคนได้ทันที หรือส่งรูปจากแท็บ 📸 คลังรูปภาพ</span>`;
  }

  document.getElementById('admin-team-tbody').innerHTML = team
    .map((m, idx) => {
      const api = window.AnotherTalesMedia;
      const rawAv = String(m.avatarImage || '').trim();
      const refId = api && rawAv ? api.parseMediaRef(rawAv) : '';
      const resolvedAv = api && rawAv ? api.resolveMediaUrl(rawAv, '') : rawAv;
      const blankPx = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      const avThumb = rawAv
        ? (resolvedAv
            ? `<img src="${escapeHtml(resolvedAv)}"${refId ? ` data-at-media="${escapeHtml(refId)}"` : ''} alt="${escapeHtml(m.name)}" style="width:42px;height:42px;border-radius:999px;object-fit:cover;border:1px solid var(--gold-border);flex-shrink:0;" onerror="this.style.display='none'" />`
            : `<img src="${blankPx}" data-at-media="${escapeHtml(refId)}" alt="${escapeHtml(m.name)}" style="width:42px;height:42px;border-radius:999px;object-fit:cover;border:1px solid var(--gold-border);flex-shrink:0;" class="hidden" />`)
        : `<span style="width:42px;height:42px;border-radius:999px;background:rgba(158,27,42,0.35);border:1px solid var(--gold-border);display:grid;place-items:center;font-weight:700;color:#fff3d1;flex-shrink:0;">${escapeHtml(m.initials || 'AT')}</span>`;
      return `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:10px;">
          ${avThumb}
          <div>
            <strong>${escapeHtml(m.name)}</strong>
            <div class="muted" style="font-size:0.74rem;">${escapeHtml(m.initials || '')} • ${rawAv ? '<span style="color:#6ee7a0;">✓ มีรูปโปรไฟล์</span>' : '<span>ใช้อักษรย่อ</span>'}${m.secondaryUrl ? ' • 🔗 มีลิงก์เสริม' : ''}</div>
          </div>
        </div>
      </td>
      <td>
        <div>${escapeHtml(m.subscribers)}</div>
        <div class="muted" style="font-size:0.75rem;">${escapeHtml(m.role || 'ทีมงาน Another Tales Studio')}</div>
      </td>
      <td style="white-space:nowrap;">
        <button type="button" class="coupon-btn" data-move-team="${idx}" data-dir="-1" title="เลื่อนขึ้น" style="padding:3px 6px;font-size:0.72rem;" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="coupon-btn" data-move-team="${idx}" data-dir="1" title="เลื่อนลง" style="padding:3px 6px;font-size:0.72rem;" ${idx === team.length - 1 ? 'disabled' : ''}>↓</button>
        <label class="admin-upload-btn" style="padding:3px 8px;font-size:0.74rem;display:inline-flex;margin:0 2px;vertical-align:middle;" title="อัปโหลดรูปโปรไฟล์ของ ${escapeHtml(m.name)}">
          <span>📤 ${rawAv ? 'เปลี่ยนรูป' : 'เพิ่มรูป'}</span>
          <input type="file" accept="image/*" data-quick-team-avatar="${idx}" hidden />
        </label>
        <button type="button" class="coupon-btn" data-edit-team="${idx}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
        ${rawAv ? `<button type="button" class="admin-del-img-btn" data-clear-team-avatar="${idx}" style="padding:3px 8px;font-size:0.74rem;" title="ลบรูปโปรไฟล์">🗑️</button>` : ''}
        <button type="button" class="cart-remove" data-del-team="${idx}">ลบ</button>
      </td>
    </tr>`;
    })
    .join('');

  updateHealthStrip();
  if (typeof renderPagesAdmin === 'function') renderPagesAdmin();
  if (typeof renderBannersAdmin === 'function') renderBannersAdmin();
  if (typeof renderHowtoAdmin === 'function') renderHowtoAdmin();
  if (typeof renderBackgroundsFormAdmin === 'function') renderBackgroundsFormAdmin();
  if (typeof renderMediaGridAdmin === 'function') renderMediaGridAdmin();
  if (typeof renderBgmAdmin === 'function') renderBgmAdmin();
  if (typeof renderNavMenuAdmin === 'function') renderNavMenuAdmin();
  if (window.AnotherTalesMedia) window.AnotherTalesMedia.hydrateMediaElements();
}

async function syncSettingToFirestore(docId, items, eventName, detail) {
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    try {
      await window.FirebaseStore.saveSettingDocAdmin(docId, { items });
    } catch (err) {
      console.warn(`Firestore ${docId} sync failed:`, err);
    }
  }
  await recordSiteEdit({
    event: eventName,
    section: inferEditSection(eventName),
    targetName: docId,
    detail,
    afterSummary: `${Array.isArray(items) ? items.length : 1} รายการ`,
  });
  if (docId === 'categories') {
    await sheetsPostAuth({ action: 'adminSaveCategories', categories: items }).catch(() => {});
  } else if (docId === 'team') {
    await sheetsPostAuth({ action: 'adminSaveTeam', team: items }).catch(() => {});
  }
}

document.getElementById('admin-cat-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const cats = getCategoriesLocal();
  const item = normalizeCategoryItem({
    id: document.getElementById('cat-id').value.trim(),
    title: document.getElementById('cat-title').value.trim(),
    icon: document.getElementById('cat-icon').value.trim() || '✦',
    group: document.getElementById('cat-group')?.value || 'category',
    showOnHome: (document.getElementById('cat-visible')?.value ?? 'true') === 'true',
    description: document.getElementById('cat-desc').value.trim(),
    bannerImage: document.getElementById('cat-image')?.value.trim() || '',
    notice: document.getElementById('cat-notice')?.value.trim() || '',
  });
  const idx = cats.findIndex((c) => c.id === item.id);
  if (idx >= 0) cats[idx] = item;
  else cats.push(item);
  localStorage.setItem('another_tales_categories', JSON.stringify(cats));
  await syncSettingToFirestore('categories', cats, 'CATEGORY_SAVE', `บันทึกหมวดหมู่ ${item.title} (${item.group})`);
  if (!adminState.isFirebaseAdmin) logLocalAudit('CATEGORY_SAVE', `บันทึกหมวดหมู่ ${item.title}`, 'OK');
  showToast(`บันทึกหมวดหมู่ "${item.title}" แล้ว`);
  e.target.reset();
  renderExtraManage();
});

document.getElementById('admin-cats-tbody').addEventListener('click', async (e) => {
  const move = e.target.closest('[data-move-cat]');
  if (move) {
    const idx = Number(move.dataset.moveCat);
    const dir = Number(move.dataset.dir);
    const cats = getCategoriesLocal();
    const target = idx + dir;
    if (target < 0 || target >= cats.length) return;
    [cats[idx], cats[target]] = [cats[target], cats[idx]];
    localStorage.setItem('another_tales_categories', JSON.stringify(cats));
    await syncSettingToFirestore('categories', cats, 'CATEGORY_REORDER', `จัดลำดับหมวดหมู่ ${cats[target].title}`);
    renderExtraManage();
    return;
  }
  const edit = e.target.closest('[data-edit-cat]');
  if (edit) {
    const c = normalizeCategoryItem(getCategoriesLocal().find((x) => x.id === edit.dataset.editCat));
    if (!c) return;
    document.getElementById('cat-id').value = c.id;
    document.getElementById('cat-title').value = c.title;
    document.getElementById('cat-icon').value = c.icon;
    const grpEl = document.getElementById('cat-group');
    if (grpEl) grpEl.value = c.group || 'category';
    const visEl = document.getElementById('cat-visible');
    if (visEl) visEl.value = String(c.showOnHome !== false);
    document.getElementById('cat-desc').value = c.description;
    const imgEl = document.getElementById('cat-image');
    if (imgEl) imgEl.value = c.bannerImage || '';
    if (typeof updateImagePreviewEl === 'function') updateImagePreviewEl('cat-image-preview', c.bannerImage || '');
    const noticeEl = document.getElementById('cat-notice');
    if (noticeEl) noticeEl.value = c.notice || '';
    return;
  }
  const del = e.target.closest('[data-del-cat]');
  if (del) {
    const cats = getCategoriesLocal().filter((x) => x.id !== del.dataset.delCat);
    localStorage.setItem('another_tales_categories', JSON.stringify(cats));
    await syncSettingToFirestore('categories', cats, 'CATEGORY_DELETE', `ลบหมวดหมู่ ${del.dataset.delCat}`);
    if (!adminState.isFirebaseAdmin) logLocalAudit('CATEGORY_DELETE', `ลบหมวดหมู่ ${del.dataset.delCat}`, 'OK');
    showToast('ลบหมวดหมู่แล้ว');
    renderExtraManage();
  }
});

async function saveProductAssignment(productId) {
  const p = adminState.products.find((x) => x.id === productId);
  if (!p) return false;
  const colSel = document.querySelector(`[data-assign-col="${CSS.escape(productId)}"]`);
  const catSel = document.querySelector(`[data-assign-cat="${CSS.escape(productId)}"]`);
  if (!colSel || !catSel) return false;
  const cats = getCategoriesLocal();
  const colObj = cats.find((c) => c.id === colSel.value);
  p.collection = colSel.value;
  p.collectionLabel = colObj ? colObj.title : colSel.value;
  p.category = catSel.value;
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    await window.FirebaseStore.saveProductAdmin(p);
    await window.FirebaseStore.addAuditLogAdmin('PRODUCT_ASSIGN', `ย้ายสินค้า ${p.id} -> ${p.collection} / ${p.category}`, 'OK');
  }
  await sheetsPostAuth({ action: 'adminSaveProduct', product: p }).catch(() => {});
  localStorage.setItem('another_tales_products_override', JSON.stringify(adminState.products));
  return true;
}

const assignTbodyEl = document.getElementById('admin-assign-tbody');
if (assignTbodyEl) {
  assignTbodyEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-save-assign]');
    if (!btn) return;
    btn.disabled = true;
    const ok = await saveProductAssignment(btn.dataset.saveAssign);
    btn.disabled = false;
    if (ok) {
      showToast('บันทึกตำแหน่งหมวดหมู่สินค้าแล้ว!');
      renderProductsTable();
      renderExtraManage();
    }
  });
}

const saveAllAssignBtn = document.getElementById('save-all-assign-btn');
if (saveAllAssignBtn) {
  saveAllAssignBtn.addEventListener('click', async () => {
    saveAllAssignBtn.disabled = true;
    for (const p of adminState.products) {
      await saveProductAssignment(p.id);
    }
    saveAllAssignBtn.disabled = false;
    showToast('บันทึกการจัดวางสินค้าเข้าหมวดหมู่ทั้งหมดแล้ว!');
    renderProductsTable();
    renderExtraManage();
  });
}

document.getElementById('admin-team-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const team = getTeamLocal();
  const existingIdx = team.findIndex((m) => m.name.toLowerCase() === document.getElementById('team-name').value.trim().toLowerCase());
  const prevMember = existingIdx >= 0 ? team[existingIdx] : null;
  const member = {
    ...(prevMember || {}),
    name: document.getElementById('team-name').value.trim(),
    subscribers: document.getElementById('team-subs').value.trim(),
    role: document.getElementById('team-role')?.value.trim() || 'ทีมงาน Another Tales Studio',
    url: document.getElementById('team-url').value.trim(),
    secondaryUrl: document.getElementById('team-secondary-url')?.value.trim() || '',
    initials: document.getElementById('team-initials').value.trim().toUpperCase(),
    avatarImage: document.getElementById('team-avatar-image')?.value.trim() || '',
  };
  if (window.AnotherTalesCore?.isExcludedTeamMember?.(member)) {
    showToast('ช่องนี้อยู่ในรายการที่ถูกลบออกถาวรแล้ว');
    return;
  }
  if (existingIdx >= 0) team[existingIdx] = member;
  else team.push(member);
  localStorage.setItem('another_tales_team', JSON.stringify(team));
  await syncSettingToFirestore('team', team, 'TEAM_SAVE', `บันทึกทีมงาน ${member.name} (${member.role})`);
  showToast(`บันทึกทีมงาน "${member.name}" แล้ว`);
  e.target.reset();
  if (typeof updateImagePreviewEl === 'function') updateImagePreviewEl('team-avatar-preview', '');
  renderExtraManage();
});

document.getElementById('team-pull-sheets-btn')?.addEventListener('click', async () => {
  if (!window.AnotherTalesCore) return;
  showToast('กำลังดึงข้อมูลทีมงานล่าสุดจาก Google Sheets...');
  const res = await window.AnotherTalesCore.syncTeamWithGoogleSheetsFirst(getTeamLocal());
  const clean = res?.items || getTeamLocal();
  localStorage.setItem('another_tales_team', JSON.stringify(clean));
  await syncSettingToFirestore('team', clean, 'TEAM_PULL_SHEETS', `ดึงทีมงาน ${clean.length} ช่องจาก Google Sheets (${res?.source || 'sheets'})`);
  showToast(`อัปเดตทีมงานตรงตาม Google Sheets (${clean.length} ช่อง) แล้ว!`);
  renderExtraManage();
});

document.getElementById('team-restore-btn')?.addEventListener('click', async () => {
  const defTeam = window.AnotherTalesCore
    ? window.AnotherTalesCore.DEFAULT_TEAM_CREATORS.map((m) => ({ ...m }))
    : [...DEFAULT_TEAM];
  localStorage.setItem('another_tales_team', JSON.stringify(defTeam));
  await syncSettingToFirestore('team', defTeam, 'TEAM_RESTORE', 'คืนค่ารายชื่อทีมงานเริ่มต้น 15 ช่อง');
  showToast('คืนค่ารายชื่อทีมงานทั้ง 15 ช่องแล้ว');
  renderExtraManage();
});

document.getElementById('admin-team-tbody').addEventListener('click', async (e) => {
  const move = e.target.closest('[data-move-team]');
  if (move) {
    const idx = Number(move.dataset.moveTeam);
    const dir = Number(move.dataset.dir);
    const team = getTeamLocal();
    const target = idx + dir;
    if (target < 0 || target >= team.length) return;
    [team[idx], team[target]] = [team[target], team[idx]];
    localStorage.setItem('another_tales_team', JSON.stringify(team));
    await syncSettingToFirestore('team', team, 'TEAM_REORDER', `จัดลำดับทีมงาน ${team[target].name}`);
    renderExtraManage();
    return;
  }
  const clearAv = e.target.closest('[data-clear-team-avatar]');
  if (clearAv) {
    const idx = Number(clearAv.dataset.clearTeamAvatar);
    const team = getTeamLocal();
    if (!team[idx]) return;
    if (team[idx].avatarImage?.startsWith('atmedia:') && window.AnotherTalesMedia) {
      await window.AnotherTalesMedia.deleteMediaFromVault(team[idx].avatarImage).catch(() => {});
    }
    team[idx].avatarImage = '';
    localStorage.setItem('another_tales_team', JSON.stringify(team));
    await syncSettingToFirestore('team', team, 'TEAM_AVATAR_CLEAR', `ลบรูปโปรไฟล์ ${team[idx].name}`);
    showToast(`ลบรูปโปรไฟล์ของ ${team[idx].name} แล้ว`);
    renderExtraManage();
    return;
  }
  const edit = e.target.closest('[data-edit-team]');
  if (edit) {
    const m = getTeamLocal()[Number(edit.dataset.editTeam)];
    if (!m) return;
    document.getElementById('team-name').value = m.name || '';
    document.getElementById('team-subs').value = m.subscribers || '';
    if (document.getElementById('team-role')) document.getElementById('team-role').value = m.role || '';
    document.getElementById('team-url').value = m.url || '';
    if (document.getElementById('team-secondary-url')) document.getElementById('team-secondary-url').value = m.secondaryUrl || '';
    document.getElementById('team-initials').value = m.initials || '';
    if (document.getElementById('team-avatar-image')) document.getElementById('team-avatar-image').value = m.avatarImage || '';
    if (typeof updateImagePreviewEl === 'function') updateImagePreviewEl('team-avatar-preview', m.avatarImage || '');
    showToast(`โหลดข้อมูลทีมงาน "${m.name}" ขึ้นฟอร์มแก้ไขแล้ว`);
    return;
  }
  const del = e.target.closest('[data-del-team]');
  if (del) {
    const team = getTeamLocal();
    const removed = team.splice(Number(del.dataset.delTeam), 1);
    localStorage.setItem('another_tales_team', JSON.stringify(team));
    await syncSettingToFirestore('team', team, 'TEAM_DELETE', `ลบทีมงาน ${removed[0]?.name || ''}`);
    showToast('ลบรายชื่อทีมงานแล้ว');
    renderExtraManage();
  }
});

document.getElementById('admin-team-tbody')?.addEventListener('change', async (e) => {
  const fileInput = e.target.closest('[data-quick-team-avatar]');
  if (!fileInput) return;
  const idx = Number(fileInput.dataset.quickTeamAvatar);
  const file = fileInput.files?.[0];
  if (!file || !window.AnotherTalesMedia) return;
  const team = getTeamLocal();
  const targetMember = team[idx];
  if (!targetMember) return;
  showToast(`กำลังอัปโหลดรูปโปรไฟล์ของ "${targetMember.name}"...`);
  try {
    const res = await window.AnotherTalesMedia.uploadMediaToVault(file, { category: 'team', maxDim: 512 });
    const prevAv = targetMember.avatarImage || 'ไม่มีรูป';
    targetMember.avatarImage = res.ref;
    localStorage.setItem('another_tales_team', JSON.stringify(team));
    await syncSettingToFirestore('team', team, 'TEAM_AVATAR_UPLOAD', `อัปโหลดรูปโปรไฟล์ ${targetMember.name}`);
    await recordSiteEdit({
      event: 'TEAM_AVATAR_UPLOAD',
      section: 'ทีมงาน & โปรไฟล์',
      targetName: targetMember.name,
      detail: `เพิ่ม/อัปเดตรูปโปรไฟล์ของ ${targetMember.name}`,
      beforeSummary: prevAv,
      afterSummary: res.ref,
    });
    showToast(`อัปโหลดรูปโปรไฟล์ของ "${targetMember.name}" สำเร็จ!`);
    renderExtraManage();
  } catch (err) {
    showToast(`อัปโหลดรูปไม่สำเร็จ: ${err.message}`);
  } finally {
    fileInput.value = '';
  }
});

// Coupons CRUD with Expiration Enforcement
const DEFAULT_COUPONS = [
  { code: 'ANOTHER10', type: 'percent', value: 10, minSubtotal: 0, expiresAt: '2027-12-31', active: true },
  { code: 'CRIMSON100', type: 'fixed', value: 100, minSubtotal: 800, expiresAt: '2027-12-31', active: true },
];

function getCouponsLocal() {
  return JSON.parse(localStorage.getItem('another_tales_coupons') || 'null') || [...DEFAULT_COUPONS];
}

function renderCouponsAdmin() {
  const coupons = getCouponsLocal();
  const today = new Date().toISOString().slice(0, 10);
  const tbody = document.getElementById('admin-coupons-tbody');
  if (!tbody) return;

  tbody.innerHTML = coupons
    .map((c) => {
      const isExpired = c.expiresAt && c.expiresAt < today;
      const statusHtml = isExpired
        ? '<span style="color:#ff6b7d;font-weight:600;">หมดอายุแล้ว</span>'
        : c.active
          ? '<span style="color:#6ee7a0;font-weight:600;">ใช้งานได้</span>'
          : '<span style="color:var(--text-muted);">ปิดชั่วคราว</span>';
      return `
      <tr>
        <td><strong>${escapeHtml(c.code)}</strong></td>
        <td>${c.type === 'percent' ? `${escapeHtml(c.value)}%` : formatTHB(c.value)}</td>
        <td>${formatTHB(c.minSubtotal)}</td>
        <td>${escapeHtml(c.expiresAt || '-')}</td>
        <td>${statusHtml}</td>
        <td>
          <button type="button" class="coupon-btn" data-edit-cp="${escapeHtml(c.code)}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
          <button type="button" class="cart-remove" data-del-cp="${escapeHtml(c.code)}">ลบ</button>
        </td>
      </tr>`;
    })
    .join('');
}

document.getElementById('admin-coupon-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const coupons = getCouponsLocal();
  const item = {
    code: document.getElementById('cp-code').value.trim().toUpperCase(),
    type: document.getElementById('cp-type').value,
    value: Number(document.getElementById('cp-value').value) || 0,
    minSubtotal: Number(document.getElementById('cp-min').value) || 0,
    expiresAt: document.getElementById('cp-expires').value,
    active: document.getElementById('cp-active').value === 'true',
  };
  const idx = coupons.findIndex((c) => c.code === item.code);
  if (idx >= 0) coupons[idx] = item;
  else coupons.push(item);
  localStorage.setItem('another_tales_coupons', JSON.stringify(coupons));
  await syncSettingToFirestore('coupons', coupons, 'COUPON_SAVE', `บันทึกคูปอง ${item.code} (หมดอายุ ${item.expiresAt})`);
  if (!adminState.isFirebaseAdmin) logLocalAudit('COUPON_SAVE', `บันทึกคูปอง ${item.code} (หมดอายุ ${item.expiresAt})`, 'OK');
  showToast(`บันทึกคูปอง "${item.code}" แล้ว`);
  e.target.reset();
  renderCouponsAdmin();
});

document.getElementById('admin-coupons-tbody').addEventListener('click', async (e) => {
  const edit = e.target.closest('[data-edit-cp]');
  if (edit) {
    const c = getCouponsLocal().find((x) => x.code === edit.dataset.editCp);
    if (!c) return;
    document.getElementById('cp-code').value = c.code;
    document.getElementById('cp-type').value = c.type;
    document.getElementById('cp-value').value = c.value;
    document.getElementById('cp-min').value = c.minSubtotal;
    document.getElementById('cp-expires').value = c.expiresAt;
    document.getElementById('cp-active').value = String(c.active);
    return;
  }
  const del = e.target.closest('[data-del-cp]');
  if (del) {
    const coupons = getCouponsLocal().filter((x) => x.code !== del.dataset.delCp);
    localStorage.setItem('another_tales_coupons', JSON.stringify(coupons));
    await syncSettingToFirestore('coupons', coupons, 'COUPON_DELETE', `ลบคูปอง ${del.dataset.delCp}`);
    if (!adminState.isFirebaseAdmin) logLocalAudit('COUPON_DELETE', `ลบคูปอง ${del.dataset.delCp}`, 'OK');
    showToast(`ลบคูปอง ${del.dataset.delCp} แล้ว`);
    renderCouponsAdmin();
  }
});

document.getElementById('slip-close-btn').addEventListener('click', () => slipModal.classList.add('hidden'));
slipModal.addEventListener('click', (e) => {
  if (e.target === slipModal) slipModal.classList.add('hidden');
});

async function handleSlipDecision(approved) {
  if (!activeSlipOrderId) return;
  const orders = JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]');
  const target = orders.find((o) => o.orderId === activeSlipOrderId);
  const newSlipStatus = approved ? 'สลิปถูกต้อง ✓' : 'สลิปไม่ผ่าน ✕';
  if (target) {
    target.slipStatus = newSlipStatus;
    if (approved) target.status = 'กำลังจัดส่ง';
  }
  localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));

  const memTarget = adminState.orders.find((o) => o.orderId === activeSlipOrderId);
  if (memTarget) {
    memTarget.slipStatus = newSlipStatus;
    if (approved) memTarget.status = 'กำลังจัดส่ง';
  }

  if (adminState.isFirebaseAdmin && window.FirebaseStore && memTarget?.docId) {
    await window.FirebaseStore
      .updateOrderDetailsAdmin(memTarget.docId, {
        slipStatus: newSlipStatus,
        ...(approved ? { status: 'กำลังจัดส่ง' } : {}),
      })
      .catch(() => {});
    await window.FirebaseStore
      .addAuditLogAdmin(approved ? 'SLIP_APPROVED' : 'SLIP_REJECTED', `${activeSlipOrderId} -> ${newSlipStatus}`, approved ? 'OK' : 'ALERT')
      .catch(() => {});
  } else {
    logLocalAudit(approved ? 'SLIP_APPROVED' : 'SLIP_REJECTED', `${activeSlipOrderId} -> ${newSlipStatus}`, approved ? 'OK' : 'ALERT');
  }

  await sheetsPostAuth({
    action: 'adminUpdateSlipStatus',
    orderId: activeSlipOrderId,
    slipStatus: newSlipStatus,
    approved,
    status: approved ? 'กำลังจัดส่ง' : undefined,
    email: memTarget?.email || '',
    paymentMethod: memTarget?.paymentMethod || 'promptpay',
    amount: Number(memTarget?.total) || 0,
    slipFileName: memTarget?.slipFileName || '',
  }).catch(() => {});

  showToast(`${activeSlipOrderId}: ${newSlipStatus}`);
  slipModal.classList.add('hidden');
  renderDashboard();
}

document.getElementById('slip-approve-btn').addEventListener('click', () => handleSlipDecision(true));
document.getElementById('slip-reject-btn').addEventListener('click', () => handleSlipDecision(false));

// Analytics Reset & Reviews Moderation
const resetAnalyticsBtn = document.getElementById('reset-analytics-btn');
if (resetAnalyticsBtn) {
  resetAnalyticsBtn.addEventListener('click', () => {
    localStorage.setItem('another_tales_analytics', JSON.stringify({ daily: {}, pages: {} }));
    renderAnalyticsCharts();
    showToast('รีเซ็ตสถิติผู้เข้าชมเป็น 0 เรียบร้อย (เริ่มนับข้อมูลจริงใหม่)');
  });
}

async function loadReviewsAdmin() {
  const listEl = document.getElementById('admin-reviews-list');
  if (!listEl) return;
  if (!window.FirebaseStore) {
    listEl.innerHTML = '<p class="muted">ยังไม่มีรีวิวในระบบ</p>';
    return;
  }
  try {
    const [fsReviews, sheetRes] = await Promise.all([
      window.FirebaseStore ? window.FirebaseStore.getReviews().catch(() => []) : Promise.resolve([]),
      fetch('https://docs.google.com/spreadsheets/d/13Atqe_O3C9XLi02tqnHJep5r8GK80LNYK99Qpm_0a5c/gviz/tq?tqx=out:json&gid=698257401', { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : ''))
        .catch(() => ''),
    ]);
    const sheetReviews = [];
    if (sheetRes) {
      const s = sheetRes.indexOf('{');
      const e = sheetRes.lastIndexOf('}');
      if (s !== -1 && e !== -1) {
        const json = JSON.parse(sheetRes.slice(s, e + 1));
        (json?.table?.rows || []).forEach((row, idx) => {
          const c = row.c || [];
          const firstVal = String(c[0]?.v ?? '').trim();
          if (idx === 0 && (firstVal === 'ประทับเวลา' || firstVal.toLowerCase() === 'timestamp')) return;
          const ign = String(c[2]?.v ?? c[1]?.v ?? '').trim();
          const ratingMatch = String(c[4]?.v ?? c[4]?.f ?? 5).match(/[1-5]/);
          const rating = ratingMatch ? Number(ratingMatch[0]) : 5;
          const feedback = String(c[7]?.v ?? c[6]?.v ?? '').trim();
          if (!ign && !feedback) return;
          sheetReviews.push({
            id: `sheet-${idx}`,
            authorName: ign || 'ลูกค้า (Google Form)',
            rating,
            productTitle: 'Google Form (ไม่สามารถลบจากเว็บได้ ต้องลบใน Sheet)',
            comment: feedback || 'รีวิวจากแบบสอบถามลูกค้า',
            fromSheet: true,
          });
        });
      }
    }
    const reviews = [...sheetReviews.reverse(), ...(Array.isArray(fsReviews) ? fsReviews : [])];
    if (sheetReviews.length === 0 && adminState.sheetsUrl && adminState.sheetsUrl.startsWith('https://script.google.com/')) {
      try {
        const gasRevRes = await fetch(`${adminState.sheetsUrl}?action=reviews`).then((r) => r.json());
        if (gasRevRes && gasRevRes.ok && Array.isArray(gasRevRes.reviews)) {
          gasRevRes.reviews.forEach((r) => reviews.unshift({ ...r, fromSheet: true }));
        }
      } catch (e) {}
    }
    if (reviews.length === 0) {
      listEl.innerHTML = '<p class="muted">ยังไม่มีรีวิวจากลูกค้า</p>';
      return;
    }
    listEl.innerHTML = reviews
      .map(
        (r) => `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${escapeHtml(r.authorName)} • ${'★'.repeat(Number(r.rating) || 5)}</span>
          ${r.fromSheet ? '<span style="font-size:0.75rem;color:var(--gold-soft);">Google Sheet</span>' : `<button type="button" class="cart-remove" data-del-review="${escapeHtml(r.id)}">ลบรีวิว</button>`}
        </div>
        <div style="font-size:0.78rem;color:#ff8a98;margin-bottom:4px;">${escapeHtml(r.productTitle)}</div>
        <div class="muted">${escapeHtml(r.comment)}</div>
      </div>`
      )
      .join('');
  } catch (err) {
    listEl.innerHTML = '<p class="muted">ไม่สามารถโหลดรีวิวได้</p>';
  }
}

const adminReviewsList = document.getElementById('admin-reviews-list');
if (adminReviewsList) {
  adminReviewsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del-review]');
    if (!btn || !window.FirebaseStore) return;
    await window.FirebaseStore.deleteReviewAdmin(btn.dataset.delReview);
    showToast('ลบรีวิวแล้ว');
    loadReviewsAdmin();
  });
}

// Custom Product Pages CRUD
function getPagesLocal() {
  return JSON.parse(localStorage.getItem('another_tales_pages') || '[]');
}

function togglePageFilterModeUI() {
  const mode = document.getElementById('page-filter-mode')?.value || 'manual';
  const catWrap = document.getElementById('page-cat-wrap');
  const manWrap = document.getElementById('page-manual-wrap');
  if (catWrap) catWrap.style.display = mode === 'category' ? 'block' : 'none';
  if (manWrap) manWrap.style.display = mode === 'manual' ? 'block' : 'none';
}

function renderPagesAdmin(selectedIds = []) {
  const cats = getCategoriesLocal().filter((c) => c.id !== 'all');
  const catSel = document.getElementById('page-category-select');
  if (catSel) {
    const cur = catSel.value;
    catSel.innerHTML = cats.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.title)}</option>`).join('');
    if (cats.some((c) => c.id === cur)) catSel.value = cur;
  }

  const checklist = document.getElementById('page-products-checklist');
  const products = adminState.products && adminState.products.length > 0 ? adminState.products : DEFAULT_SEED_PRODUCTS;
  if (checklist) {
    checklist.innerHTML = products
      .map(
        (p) => `
      <label style="display:flex;align-items:center;gap:6px;font-size:0.82rem;cursor:pointer;">
        <input type="checkbox" name="page-prod-pick" value="${escapeHtml(p.id)}" ${selectedIds.includes(p.id) ? 'checked' : ''} />
        <span>${escapeHtml(p.title)}</span>
      </label>`
      )
      .join('');
  }

  const tbody = document.getElementById('admin-pages-tbody');
  if (!tbody) return;
  const pages = getPagesLocal();
  if (pages.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="muted" style="text-align:center;">ยังไม่มีหน้าสินค้าแยกเพิ่มเติม — สร้างหน้าใหม่ได้จากฟอร์มด้านบนเลยครับ</td></tr>';
    return;
  }
  tbody.innerHTML = pages
    .map((pg, idx) => {
      const modeLabel =
        pg.filterMode === 'category'
          ? `ตามหมวดหมู่: ${pg.categoryId}`
          : 'เลือกสินค้าเอง';
      const count =
        pg.filterMode === 'category'
          ? products.filter((p) => p.collection === pg.categoryId || p.category === pg.categoryId).length
          : (pg.productIds || []).length;
      return `
      <tr>
        <td>
          <strong>${escapeHtml(pg.title)}</strong>
          <div class="muted" style="font-size:0.74rem;">/products?page=${escapeHtml(pg.slug)}</div>
        </td>
        <td><span class="status-badge" style="font-size:0.74rem;">${escapeHtml(modeLabel)}</span></td>
        <td>${count} รายการ</td>
        <td>${pg.showInNav ? '✅ บนเมนู' : 'เฉพาะ /products'}</td>
        <td style="white-space:nowrap;">
          <a href="/products?page=${encodeURIComponent(pg.slug)}" target="_blank" rel="noopener noreferrer" class="coupon-btn" style="padding:3px 8px;font-size:0.74rem;text-decoration:none;">🔗 เปิดดู</a>
          <button type="button" class="coupon-btn" data-move-page="${idx}" data-dir="-1" style="padding:3px 6px;font-size:0.72rem;" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="coupon-btn" data-move-page="${idx}" data-dir="1" style="padding:3px 6px;font-size:0.72rem;" ${idx === pages.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="coupon-btn" data-edit-page="${escapeHtml(pg.slug)}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
          <button type="button" class="cart-remove" data-del-page="${escapeHtml(pg.slug)}">ลบ</button>
        </td>
      </tr>`;
    })
    .join('');
}

const pageFilterModeSel = document.getElementById('page-filter-mode');
if (pageFilterModeSel) pageFilterModeSel.addEventListener('change', togglePageFilterModeUI);

const pageResetBtn = document.getElementById('page-reset-btn');
if (pageResetBtn) {
  pageResetBtn.addEventListener('click', () => {
    document.getElementById('admin-page-form')?.reset();
    togglePageFilterModeUI();
    renderPagesAdmin([]);
  });
}

const adminPageForm = document.getElementById('admin-page-form');
if (adminPageForm) {
  adminPageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawSlug = document.getElementById('page-slug').value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!rawSlug) {
      showToast('กรุณากรอกรหัส URL (Slug) ภาษาอังกฤษหรือตัวเลข');
      return;
    }
    const filterMode = document.getElementById('page-filter-mode').value;
    const pickedIds = Array.from(adminPageForm.querySelectorAll('input[name="page-prod-pick"]:checked')).map((cb) => cb.value);
    const item = {
      slug: rawSlug,
      title: document.getElementById('page-title').value.trim(),
      eyebrow: document.getElementById('page-eyebrow').value.trim() || 'CUSTOM SHOWCASE',
      description: document.getElementById('page-desc').value.trim(),
      filterMode,
      categoryId: document.getElementById('page-category-select')?.value || '',
      productIds: pickedIds,
      showInNav: document.getElementById('page-nav').value === 'true',
    };
    const pages = getPagesLocal();
    const idx = pages.findIndex((p) => p.slug === item.slug);
    if (idx >= 0) pages[idx] = item;
    else pages.push(item);
    localStorage.setItem('another_tales_pages', JSON.stringify(pages));
    await syncSettingToFirestore('pages', pages, 'PAGE_SAVE', `บันทึกหน้าสินค้าแยก ${item.title} (${item.slug})`);
    showToast(`สร้าง / บันทึกหน้า "${item.title}" (/products?page=${item.slug}) แล้ว!`);
    adminPageForm.reset();
    togglePageFilterModeUI();
    renderPagesAdmin([]);
  });
}

const adminPagesTbody = document.getElementById('admin-pages-tbody');
if (adminPagesTbody) {
  adminPagesTbody.addEventListener('click', async (e) => {
    const move = e.target.closest('[data-move-page]');
    if (move) {
      const idx = Number(move.dataset.movePage);
      const dir = Number(move.dataset.dir);
      const pages = getPagesLocal();
      const target = idx + dir;
      if (target < 0 || target >= pages.length) return;
      [pages[idx], pages[target]] = [pages[target], pages[idx]];
      localStorage.setItem('another_tales_pages', JSON.stringify(pages));
      await syncSettingToFirestore('pages', pages, 'PAGE_REORDER', `จัดลำดับหน้าสินค้าแยก ${pages[target].title}`);
      renderPagesAdmin([]);
      return;
    }
    const edit = e.target.closest('[data-edit-page]');
    if (edit) {
      const pg = getPagesLocal().find((p) => p.slug === edit.dataset.editPage);
      if (!pg) return;
      document.getElementById('page-slug').value = pg.slug;
      document.getElementById('page-title').value = pg.title;
      document.getElementById('page-eyebrow').value = pg.eyebrow || '';
      document.getElementById('page-desc').value = pg.description || '';
      document.getElementById('page-nav').value = String(Boolean(pg.showInNav));
      document.getElementById('page-filter-mode').value = pg.filterMode || 'manual';
      togglePageFilterModeUI();
      if (pg.categoryId && document.getElementById('page-category-select')) {
        document.getElementById('page-category-select').value = pg.categoryId;
      }
      renderPagesAdmin(pg.productIds || []);
      return;
    }
    const del = e.target.closest('[data-del-page]');
    if (del) {
      const pages = getPagesLocal().filter((p) => p.slug !== del.dataset.delPage);
      localStorage.setItem('another_tales_pages', JSON.stringify(pages));
      await syncSettingToFirestore('pages', pages, 'PAGE_DELETE', `ลบหน้าสินค้าแยก ${del.dataset.delPage}`);
      showToast('ลบหน้าสินค้าแยกแล้ว');
      renderPagesAdmin([]);
    }
  });
}

// Email Notification & Live System Diagnostics
const emailNotifyModal = document.getElementById('email-notify-modal');
const emailNotifyForm = document.getElementById('email-notify-form');

function renderEmailHistory() {
  const listEl = document.getElementById('email-history-list');
  if (!listEl) return;
  const list = adminState.emailHistory || [];
  if (list.length === 0) {
    listEl.innerHTML = '<p class="muted">ยังไม่มีประวัติการส่งอีเมลในเซสชันนี้</p>';
    return;
  }
  listEl.innerHTML = list
    .map(
      (item) => `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${escapeHtml(item.orderId)} → ${escapeHtml(item.to)}</span>
          ${renderStatusPill(item.status)}
        </div>
        <div class="muted" style="font-size:0.78rem;">${escapeHtml(item.methodLabel)} • ${escapeHtml(new Date(item.sentAt).toLocaleString('th-TH'))}</div>
      </div>`
    )
    .join('');
}

function updateMailtoFallback() {
  const link = document.getElementById('notify-mailto-fallback');
  if (!link) return;
  const orderId = document.getElementById('notify-order-id')?.value.trim() || '-';
  const status = document.getElementById('notify-status')?.value || 'สินค้าส่งแล้ว';
  const to = document.getElementById('notify-to-email')?.value.trim() || '';
  const name = document.getElementById('notify-customer-name')?.value.trim() || 'ลูกค้าคนสำคัญ';
  const tracking = document.getElementById('notify-tracking')?.value.trim() || '-';
  const note = document.getElementById('notify-note')?.value.trim() || '';
  const subject = `[ANOTHER TALES Store] แจ้งอัปเดตสถานะ ${orderId} — ${status}`;
  const body = `เรียนคุณ ${name}\n\nหมายเลขคำสั่งซื้อ: ${orderId}\nสถานะล่าสุด: ${status}\nรหัสพัสดุ / ลิงก์รับสินค้า: ${tracking}\n\n${note}\n\nติดต่อสอบถามทาง Discord: https://discord.gg/xdbUvJxaX`;
  link.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function openEmailNotifyModal({ order = null, product = null } = {}) {
  if (!emailNotifyModal) return;
  const hasGas = adminState.sheetsUrl && adminState.sheetsUrl.startsWith('https://script.google.com/');
  const hint = document.getElementById('email-notify-mode-hint');
  if (hint) {
    hint.textContent = hasGas
      ? '✅ เชื่อมต่อ Apps Script แล้ว — กดส่งเพื่อส่งอีเมลอัตโนมัติจากระบบและบันทึกลง Google Sheet ทันที'
      : 'ℹ️ ยังไม่ผูก Apps Script URL — สามารถกดปุ่ม "เปิดแอป Mail/Gmail สำรอง" เพื่อส่งอีเมลได้ทันที หรือผูก URL ในแท็บ "📧 แจ้งเตือนอีเมล"';
  }
  if (order) {
    document.getElementById('notify-order-id').value = order.orderId || '';
    document.getElementById('notify-status').value = order.status || 'สินค้าส่งแล้ว';
    document.getElementById('notify-to-email').value = order.email || '';
    document.getElementById('notify-customer-name').value = order.customerName || '';
    document.getElementById('notify-tracking').value = order.trackingCode || '';
    document.getElementById('notify-note').value = order.deliveryNote || `สินค้าของคุณในคำสั่งซื้อ ${order.orderId} อัปเดตสถานะเป็น "${order.status || 'สินค้าส่งแล้ว'}" เรียบร้อยแล้วครับ`;
  } else if (product) {
    document.getElementById('notify-order-id').value = `สินค้า: ${product.title}`;
    document.getElementById('notify-status').value = product.status === 'สินค้าส่งแล้ว' ? 'สินค้าส่งแล้ว' : 'กำลังดำเนินการ';
    document.getElementById('notify-to-email').value = '';
    document.getElementById('notify-customer-name').value = '';
    document.getElementById('notify-tracking').value = '';
    document.getElementById('notify-note').value = `แจ้งเตือนอัปเดตสถานะสินค้า "${product.title}" (${product.status || 'พร้อมส่ง'})${product.statusNote ? ` — ${product.statusNote}` : ''}`;
  } else {
    document.getElementById('notify-order-id').value = '#AT-';
    document.getElementById('notify-status').value = 'สินค้าส่งแล้ว';
    document.getElementById('notify-to-email').value = '';
    document.getElementById('notify-customer-name').value = '';
    document.getElementById('notify-tracking').value = '';
    document.getElementById('notify-note').value = '';
  }
  updateMailtoFallback();
  emailNotifyModal.classList.remove('hidden');
}

const emailCloseBtn = document.getElementById('email-notify-close-btn');
if (emailCloseBtn && emailNotifyModal) {
  emailCloseBtn.addEventListener('click', () => emailNotifyModal.classList.add('hidden'));
  emailNotifyModal.addEventListener('click', (e) => {
    if (e.target === emailNotifyModal) emailNotifyModal.classList.add('hidden');
  });
}

if (emailNotifyForm) {
  emailNotifyForm.addEventListener('input', updateMailtoFallback);
  emailNotifyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const orderId = document.getElementById('notify-order-id').value.trim();
    const status = document.getElementById('notify-status').value;
    const to = document.getElementById('notify-to-email').value.trim();
    const customerName = document.getElementById('notify-customer-name').value.trim() || 'ลูกค้าคนสำคัญ';
    const trackingOrLink = document.getElementById('notify-tracking').value.trim();
    const note = document.getElementById('notify-note').value.trim();
    const sendBtn = document.getElementById('notify-send-btn');

    const order = adminState.orders.find((o) => o.orderId === orderId);
    const hasGas = adminState.sheetsUrl && adminState.sheetsUrl.startsWith('https://script.google.com/');

    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = 'กำลังส่ง...';
    }

    let sentViaAppsScript = false;
    if (hasGas) {
      try {
        const firebaseIdToken = window.FirebaseStore ? await window.FirebaseStore.getIdToken() : '';
        const firebaseApiKey = window.FirebaseStore ? window.FirebaseStore.getApiKey() : '';
        const res = await sheetsPost({
          action: 'sendDeliveryEmail',
          adminToken: adminState.token,
          firebaseIdToken,
          firebaseApiKey,
          to,
          orderId,
          status,
          customerName,
          trackingOrLink,
          note,
          items: order?.items || [],
        });
        if (res && res.ok) sentViaAppsScript = true;
        else if (res?.error) showToast(`Apps Script: ${res.error}`);
      } catch (err) {
        console.warn('Apps Script email failed:', err);
      }
    }

    if (adminState.isFirebaseAdmin && window.FirebaseStore && order?.docId) {
      const nowIso = new Date().toISOString();
      await window.FirebaseStore
        .updateOrderDetailsAdmin(order.docId, {
          status,
          trackingCode: trackingOrLink,
          deliveryNote: note,
          emailNotifiedAt: nowIso,
          ...(status === 'สินค้าส่งแล้ว' ? { shippedAt: nowIso } : {}),
        })
        .catch(() => {});
      order.status = status;
      order.trackingCode = trackingOrLink;
      order.emailNotifiedAt = nowIso;
    }

    if (!sentViaAppsScript) {
      updateMailtoFallback();
      const mailtoHref = document.getElementById('notify-mailto-fallback')?.href;
      if (mailtoHref) window.open(mailtoHref, '_blank', 'noopener');
    }

    adminState.emailHistory.unshift({
      orderId,
      to,
      status,
      sentAt: new Date().toISOString(),
      methodLabel: sentViaAppsScript ? 'ส่งอัตโนมัติ (Apps Script + Sheets)' : 'เปิดร่างอีเมล (Mail/Gmail Fallback)',
    });
    adminState.emailHistory = adminState.emailHistory.slice(0, 30);
    localStorage.setItem('another_tales_email_history', JSON.stringify(adminState.emailHistory));
    if (adminState.isFirebaseAdmin && window.FirebaseStore) {
      await window.FirebaseStore.addAuditLogAdmin('EMAIL_NOTIFY', `แจ้งส่ง ${orderId} -> ${to} (${status})`, sentViaAppsScript ? 'OK' : 'MAILTO').catch(() => {});
    }

    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = '📧 ส่งอีเมลแจ้งเตือนทันที';
    }
    showToast(sentViaAppsScript ? `ส่งอีเมลแจ้งเตือนไปยัง ${to} สำเร็จ!` : `เปิดหน้าต่างส่งอีเมลไปยัง ${to} แล้ว (บันทึกประวัติเรียบร้อย)`);
    emailNotifyModal.classList.add('hidden');
    renderDashboard();
  });
}

const openComposeEmailBtn = document.getElementById('open-compose-email-btn');
if (openComposeEmailBtn) openComposeEmailBtn.addEventListener('click', () => openEmailNotifyModal());

const emailGasForm = document.getElementById('email-gas-config-form');
if (emailGasForm) {
  emailGasForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = document.getElementById('email-gas-url').value.trim();
    if (!url.startsWith('https://script.google.com/')) {
      showToast('URL ต้องขึ้นต้นด้วย https://script.google.com/');
      return;
    }
    adminState.sheetsUrl = url;
    localStorage.setItem(STORAGE_KEYS.sheetsUrl, url);
    if (adminState.isFirebaseAdmin && window.FirebaseStore) {
      await window.FirebaseStore.saveSiteConfigAdmin({ sheetsUrl: url }).catch(() => {});
      await window.FirebaseStore.addAuditLogAdmin('SHEETS_URL_SAVED', 'บันทึก Apps Script URL ลง Firestore', 'OK').catch(() => {});
    }
    updateHeaderStatus();
    updateHealthStrip();
    showToast('บันทึก Apps Script Web App URL เรียบร้อย กำลังทดสอบการเชื่อมต่อ...');
    await runSystemDiagnostics();
  });
}

async function runSystemDiagnostics() {
  const listEl = document.getElementById('system-diagnostics-list');
  if (!listEl) return;
  listEl.innerHTML = '<p class="muted">กำลังตรวจสอบสถานะทุกระบบ...</p>';

  const checks = [];
  checks.push({
    name: '🔐 Firebase Admin Authentication',
    ok: adminState.isFirebaseAdmin,
    detail: adminState.isFirebaseAdmin ? 'ยืนยันตัวตนแอดมินผ่าน Firebase Auth สำเร็จ' : 'เข้าสู่ระบบแบบ Local / Sheets',
  });

  if (window.FirebaseStore) {
    try {
      const [prods, cats, pages, banners, howto, bg, bgm, mediaIdx] = await Promise.all([
        window.FirebaseStore.getProducts(),
        window.FirebaseStore.getSettingDoc('categories'),
        window.FirebaseStore.getSettingDoc('pages'),
        window.FirebaseStore.getSettingDoc('banners').catch(() => null),
        window.FirebaseStore.getSettingDoc('howto').catch(() => null),
        window.FirebaseStore.getSettingDoc('backgrounds').catch(() => null),
        window.FirebaseStore.getSettingDoc('bgm').catch(() => null),
        window.FirebaseStore.getSettingDoc('media_index').catch(() => null),
      ]);
      checks.push({
        name: '🔥 Cloud Firestore (ข้อมูลจริง)',
        ok: true,
        detail: `สินค้า ${prods.length} • หมวด ${cats?.items?.length || 0} • แบนเนอร์ ${banners?.items?.length || 0} • วิดีโอ /howto ${howto?.items?.length || 0} • คลังสื่อ ${(mediaIdx?.items?.length || 0)} • เพลง ${bgm?.tracks?.length || 0}${bg?.pageBgImage ? ' • พื้นหลังเปิดใช้' : ''}`,
      });
    } catch (err) {
      checks.push({ name: '🔥 Cloud Firestore', ok: false, detail: err.message });
    }
  }

  let revOk = false;
  let revDetail = 'เชื่อมต่อไม่ได้';
  try {
    const revRes = await fetch('https://docs.google.com/spreadsheets/d/13Atqe_O3C9XLi02tqnHJep5r8GK80LNYK99Qpm_0a5c/gviz/tq?tqx=out:json&gid=698257401', { cache: 'no-store' });
    if (revRes.ok) {
      revOk = true;
      revDetail = 'เชื่อมต่อ Google Form & Sheet รีวิว (gid=698257401) ได้ปกติ';
    } else {
      revDetail = `gviz HTTP ${revRes.status}`;
    }
  } catch (err) {}

  const hasGas = adminState.sheetsUrl && adminState.sheetsUrl.startsWith('https://script.google.com/');
  if (!revOk && hasGas) {
    try {
      const gasRev = await fetch(`${adminState.sheetsUrl}?action=reviews`).then((r) => r.json());
      if (gasRev && gasRev.ok) {
        revOk = true;
        revDetail = `อ่านรีวิวผ่าน Apps Script สำเร็จ (${(gasRev.reviews || []).length} รายการ)`;
      }
    } catch (e) {}
  }
  checks.push({
    name: '⭐ Google Form & Sheet รีวิว (gid=698257401)',
    ok: revOk,
    detail: revDetail,
  });

  if (hasGas) {
    try {
      const health = await fetch(`${adminState.sheetsUrl}?action=health`).then((r) => r.json());
      checks.push({
        name: '📧 ระบบส่งอีเมล & Google Sheets (รวม PaymentSlips)',
        ok: Boolean(health?.ok),
        detail: health?.ok ? `เชื่อมต่อ "${health.spreadsheetName}" พร้อมส่งอีเมล MailApp` : 'ตอบกลับไม่ถูกต้อง',
      });
    } catch (err) {
      checks.push({ name: '📧 ระบบส่งอีเมล Apps Script', ok: false, detail: 'ไม่สามารถเรียก URL ได้' });
    }
  } else {
    checks.push({
      name: '📧 ระบบส่งอีเมลแจ้งเตือน',
      ok: false,
      detail: 'ใช้โหมดสำรอง (Mail/Gmail) — ใส่ Apps Script Web App URL เพื่อส่งอัตโนมัติในคลิกเดียว',
    });
  }

  checks.push({
    name: '💳 ระบบชำระเงินออนไลน์ (หน้าร้าน & /recover)',
    ok: true,
    detail: 'ปิดให้บริการชั่วคราวตามคำสั่ง (ลูกค้าติดต่อสั่งซื้อทาง Discord)',
  });

  // Backend & Catalog Data Integrity Self-Audit
  const invalidProds = adminState.products.filter((p) => !p.id || !p.title || !(Number(p.price) >= 0) || !(Number(p.stock) >= 0) || !Array.isArray(p.variants) || p.variants.length === 0);
  const teamList = getTeamLocal();
  const teamAvCount = teamList.filter((m) => String(m.avatarImage || '').trim()).length;
  const leakedExcluded = teamList.filter((m) => window.AnotherTalesCore?.isExcludedTeamMember?.(m));
  checks.push({
    name: '🛡️ ตรวจความรัดกุมสินค้า ทีมงาน และเมนู (Preflight Audit)',
    ok: invalidProds.length === 0 && leakedExcluded.length === 0,
    detail: `สินค้าผ่านตรวจ ${adminState.products.length - invalidProds.length}/${adminState.products.length} ชิ้น • ทีมงาน ${teamList.length} ช่อง (มีรูปโปรไฟล์ ${teamAvCount}/${teamList.length}) • บัญชีต้องห้ามหลุด ${leakedExcluded.length} • เมนูบนสุด ${getNavItemsAdmin().length} รายการ`,
  });

  if (hasGas) {
    try {
      const [shT, shC, shP] = await Promise.all([
        fetch(`${adminState.sheetsUrl}?action=team`).then((r) => r.json()).catch(() => null),
        fetch(`${adminState.sheetsUrl}?action=categories`).then((r) => r.json()).catch(() => null),
        fetch(`${adminState.sheetsUrl}?action=products`).then((r) => r.json()).catch(() => null),
      ]);
      const cleanSheetTeam = window.AnotherTalesCore ? window.AnotherTalesCore.filterTeamCreators(shT?.team || []) : (shT?.team || []);
      const sheetHasTataee = Array.isArray(shT?.team) && shT.team.some((x) => window.AnotherTalesCore?.isExcludedTeamMember?.(x));
      checks.push({
        name: '📊 Google Sheets Master Parity',
        ok: Boolean(shT?.ok && shC?.ok && shP?.ok),
        detail: `ทีมงานตรงหน้าเว็บ ${cleanSheetTeam.length} ช่อง • หมวด ${shC?.categories?.length || 0} • สินค้า ${shP?.products?.length || 0}${sheetHasTataee ? ' (พบ Tataee ค้างใน Sheet จริง แต่หน้าเว็บกรองออกให้แล้ว — กดปุ่มดึง/บันทึกเพื่อล้าง)' : ''}`,
      });
    } catch (_) {}
  }

  listEl.innerHTML = checks
    .map(
      (c) => `
    <div class="order-history-card">
      <div class="order-history-top">
        <span>${escapeHtml(c.name)}</span>
        <span class="status-pill ${c.ok ? 'st-shipped' : 'st-pending'}">${c.ok ? 'พร้อมใช้งาน' : 'รอดำเนินการ/ตั้งค่า'}</span>
      </div>
      <div class="muted">${escapeHtml(c.detail)}</div>
    </div>`
    )
    .join('');
}

const runDiagBtn = document.getElementById('run-diagnostics-btn');
if (runDiagBtn) runDiagBtn.addEventListener('click', runSystemDiagnostics);

const checkAllTopBtn = document.getElementById('check-all-status-btn');
if (checkAllTopBtn) {
  checkAllTopBtn.addEventListener('click', () => {
    const emailTabBtn = document.querySelector('[data-admin-tab="email"]');
    if (emailTabBtn) emailTabBtn.click();
    showToast('กำลังตรวจสอบสถานะทุกระบบ...');
  });
}

// Homepage Auto-Sliding Banner Slides CRUD
function getBannerConfigAdmin() {
  return window.AnotherTalesMedia
    ? window.AnotherTalesMedia.getStoredBannerConfig()
    : { items: [], intervalMs: 3500 };
}

async function saveBannerConfigAdmin(items, intervalMs, eventName, detail) {
  const cleanInterval = Math.max(1500, Number(intervalMs) || 3500);
  const payload = { items, intervalMs: cleanInterval };
  localStorage.setItem('another_tales_banners', JSON.stringify(payload));
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    try {
      await window.FirebaseStore.saveSettingDocAdmin('banners', payload);
      await window.FirebaseStore.addAuditLogAdmin(eventName, detail, 'OK');
    } catch (err) {
      console.warn('Firestore banners sync failed:', err);
    }
  } else {
    logLocalAudit(eventName, detail, 'OK');
  }
}

function renderBannersAdmin() {
  const tbody = document.getElementById('admin-banners-tbody');
  if (!tbody) return;
  const cfg = getBannerConfigAdmin();
  const secInput = document.getElementById('banner-interval-sec');
  if (secInput) secInput.value = String((cfg.intervalMs / 1000).toFixed(1));

  if (!cfg.items || cfg.items.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;">ยังไม่มีภาพแบนเนอร์ — เพิ่มสไลด์ใหม่หรือคืนค่าเริ่มต้นด้านบน</td></tr>';
    return;
  }

  tbody.innerHTML = cfg.items
    .map(
      (b, idx) => {
        const api = window.AnotherTalesMedia;
        const refId = api ? api.parseMediaRef(b.image) : '';
        const imgSrc = api ? api.resolveMediaUrl(b.image, 'assets/hero-banner.jpg') : (b.image || 'assets/hero-banner.jpg');
        return `
    <tr>
      <td><img src="${escapeHtml(imgSrc)}"${refId ? ` data-at-media="${escapeHtml(refId)}"` : ''} alt="${escapeHtml(b.title || '')}" style="width:120px;height:44px;object-fit:cover;border-radius:6px;border:1px solid var(--gold-border);" onerror="this.src='assets/hero-banner.jpg'" /></td>
      <td>
        <strong>${escapeHtml(b.title || '(ไม่มีหัวข้อ)')}</strong>
        <div class="muted" style="font-size:0.75rem;">${escapeHtml(b.badge ? `${b.badge} • ` : '')}${escapeHtml(b.subtitle || '')}</div>
      </td>
      <td><span class="status-badge" style="font-size:0.74rem;">${escapeHtml(b.link || '/products')}</span></td>
      <td style="white-space:nowrap;">
        <button type="button" class="coupon-btn" data-move-banner="${idx}" data-dir="-1" style="padding:3px 6px;font-size:0.72rem;" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="coupon-btn" data-move-banner="${idx}" data-dir="1" style="padding:3px 6px;font-size:0.72rem;" ${idx === cfg.items.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="coupon-btn" data-edit-banner="${idx}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
        <button type="button" class="cart-remove" data-del-banner="${idx}">ลบ</button>
      </td>
    </tr>`;
      }
    )
    .join('');
}

const bannerImageInput = document.getElementById('banner-image');
if (bannerImageInput) {
  bannerImageInput.addEventListener('input', (e) => {
    const prev = document.getElementById('banner-preview-img');
    const val = e.target.value.trim();
    if (prev) {
      prev.src = window.AnotherTalesMedia ? window.AnotherTalesMedia.resolveMediaUrl(val, 'assets/hero-banner.jpg') : (val || 'assets/hero-banner.jpg');
    }
  });
}

const bannerForm = document.getElementById('admin-banner-form');
if (bannerForm) {
  bannerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cfg = getBannerConfigAdmin();
    const editIdxRaw = document.getElementById('banner-edit-idx')?.value;
    const editIdx = editIdxRaw !== '' ? Number(editIdxRaw) : -1;
    const slide = {
      id: (editIdx >= 0 && cfg.items[editIdx]?.id) || `slide-${Date.now()}`,
      image: document.getElementById('banner-image').value.trim(),
      badge: document.getElementById('banner-badge')?.value.trim() || '',
      title: document.getElementById('banner-title')?.value.trim() || '',
      subtitle: document.getElementById('banner-subtitle')?.value.trim() || '',
      link: document.getElementById('banner-link')?.value.trim() || '/products',
      ctaLabel: document.getElementById('banner-cta')?.value.trim() || 'ดูสินค้า →',
    };
    const nextItems = [...cfg.items];
    if (editIdx >= 0 && editIdx < nextItems.length) {
      nextItems[editIdx] = slide;
    } else {
      nextItems.push(slide);
    }
    await saveBannerConfigAdmin(nextItems, cfg.intervalMs, 'BANNER_SAVE', `บันทึกแบนเนอร์สไลด์ ${slide.title || slide.image}`);
    showToast(`บันทึกแบนเนอร์สไลด์แล้ว (${nextItems.length} ภาพ)`);
    bannerForm.reset();
    document.getElementById('banner-edit-idx').value = '';
    const prev = document.getElementById('banner-preview-img');
    if (prev) prev.src = 'assets/hero-banner.jpg';
    renderBannersAdmin();
  });
}

document.getElementById('banner-form-reset-btn')?.addEventListener('click', () => {
  bannerForm?.reset();
  if (document.getElementById('banner-edit-idx')) document.getElementById('banner-edit-idx').value = '';
  const prev = document.getElementById('banner-preview-img');
  if (prev) prev.src = 'assets/hero-banner.jpg';
});

document.getElementById('banner-interval-save-btn')?.addEventListener('click', async () => {
  const cfg = getBannerConfigAdmin();
  const secVal = parseFloat(document.getElementById('banner-interval-sec')?.value || '3.5');
  const nextMs = Math.max(1500, Math.round((Number.isFinite(secVal) ? secVal : 3.5) * 1000));
  await saveBannerConfigAdmin(cfg.items, nextMs, 'BANNER_SPEED', `ตั้งความเร็วเลื่อนแบนเนอร์ ${(nextMs / 1000).toFixed(1)} วินาที`);
  showToast(`ตั้งความเร็วสไลด์เป็น ${(nextMs / 1000).toFixed(1)} วินาที/ภาพ แล้ว`);
  renderBannersAdmin();
});

document.getElementById('banner-restore-defaults-btn')?.addEventListener('click', async () => {
  if (!window.AnotherTalesMedia) return;
  const items = window.AnotherTalesMedia.DEFAULT_BANNER_SLIDES.map((s) => ({ ...s }));
  const ms = window.AnotherTalesMedia.DEFAULT_BANNER_INTERVAL_MS;
  await saveBannerConfigAdmin(items, ms, 'BANNER_RESET', 'คืนค่าภาพแบนเนอร์สไลด์เริ่มต้น 5 ภาพ');
  showToast('คืนค่าภาพแบนเนอร์สไลด์เริ่มต้น 5 ภาพแล้ว');
  renderBannersAdmin();
});

document.getElementById('admin-banners-tbody')?.addEventListener('click', async (e) => {
  const cfg = getBannerConfigAdmin();
  const items = [...cfg.items];
  const move = e.target.closest('[data-move-banner]');
  if (move) {
    const idx = Number(move.dataset.moveBanner);
    const target = idx + Number(move.dataset.dir);
    if (target < 0 || target >= items.length) return;
    [items[idx], items[target]] = [items[target], items[idx]];
    await saveBannerConfigAdmin(items, cfg.intervalMs, 'BANNER_REORDER', 'จัดลำดับภาพแบนเนอร์สไลด์');
    renderBannersAdmin();
    return;
  }
  const edit = e.target.closest('[data-edit-banner]');
  if (edit) {
    const idx = Number(edit.dataset.editBanner);
    const s = items[idx];
    if (!s) return;
    document.getElementById('banner-edit-idx').value = String(idx);
    document.getElementById('banner-image').value = s.image || '';
    document.getElementById('banner-badge').value = s.badge || '';
    document.getElementById('banner-title').value = s.title || '';
    document.getElementById('banner-subtitle').value = s.subtitle || '';
    document.getElementById('banner-link').value = s.link || '';
    document.getElementById('banner-cta').value = s.ctaLabel || '';
    const prev = document.getElementById('banner-preview-img');
    if (prev) updateImagePreviewEl('banner-preview-img', s.image || '');
    document.getElementById('banner-image').focus();
    return;
  }
  const del = e.target.closest('[data-del-banner]');
  if (del) {
    const idx = Number(del.dataset.delBanner);
    if (items.length <= 1) {
      showToast('ควรมีภาพแบนเนอร์อย่างน้อย 1 ภาพครับ');
      return;
    }
    items.splice(idx, 1);
    await saveBannerConfigAdmin(items, cfg.intervalMs, 'BANNER_DELETE', 'ลบภาพแบนเนอร์สไลด์ 1 รายการ');
    showToast('ลบสไลด์แบนเนอร์แล้ว');
    renderBannersAdmin();
  }
});

// How-To Video Tutorials CRUD (/howto)
function getHowtoVideosAdmin() {
  return window.AnotherTalesMedia ? window.AnotherTalesMedia.getStoredHowtoVideos() : [];
}

function updateHowtoLivePreview(rawUrl, title) {
  const badge = document.getElementById('howto-source-badge');
  const box = document.getElementById('howto-admin-preview');
  const api = window.AnotherTalesMedia;
  if (!api) return;
  const info = api.parseVideoSource(rawUrl);
  if (badge) {
    badge.className = `status-pill ${info.type === 'none' ? 'st-pending' : 'st-shipped'}`;
    badge.textContent = info.label;
  }
  if (box) {
    if (info.type === 'none') {
      box.innerHTML = '';
      box.classList.add('hidden');
    } else {
      box.innerHTML = api.renderVideoPlayerMarkup(rawUrl, title || 'ตัวอย่างวิดีโอวิธีการใช้งาน');
      box.classList.remove('hidden');
    }
  }
}

function renderHowtoAdmin() {
  const tbody = document.getElementById('admin-howto-tbody');
  if (!tbody) return;
  const list = getHowtoVideosAdmin();
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="muted" style="text-align:center;">ยังไม่มีวิดีโอวิธีการใช้งาน — เพิ่มคลิปใหม่ด้านบนได้เลย</td></tr>';
    return;
  }
  tbody.innerHTML = list
    .map((v, idx) => {
      const info = window.AnotherTalesMedia ? window.AnotherTalesMedia.parseVideoSource(v.videoUrl) : { label: 'Video', thumbUrl: 'assets/hero-banner.jpg' };
      return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="${escapeHtml(info.thumbUrl || 'assets/hero-banner.jpg')}" alt="${escapeHtml(v.title)}" style="width:84px;height:48px;object-fit:cover;border-radius:6px;border:1px solid var(--gold-border);flex-shrink:0;" onerror="this.src='assets/hero-banner.jpg'" />
            <div>
              <strong>${escapeHtml(v.title)}</strong>
              <div class="muted" style="font-size:0.74rem;">/howto?video=${escapeHtml(v.id)}</div>
            </div>
          </div>
        </td>
        <td>
          <span class="badge-gold" style="font-size:0.72rem;">${escapeHtml(v.category || 'คู่มือ')}</span>
          <div class="muted" style="font-size:0.74rem;margin-top:3px;">${escapeHtml(info.label)}${v.duration ? ` • ${escapeHtml(v.duration)}` : ''}</div>
        </td>
        <td style="max-width:260px;"><div class="muted" style="font-size:0.78rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(v.description || '-')}</div></td>
        <td style="white-space:nowrap;">
          <a href="/howto?video=${encodeURIComponent(v.id)}" target="_blank" rel="noopener noreferrer" class="coupon-btn" style="padding:3px 8px;font-size:0.74rem;text-decoration:none;">▶ ดู</a>
          <button type="button" class="coupon-btn" data-move-howto="${idx}" data-dir="-1" style="padding:3px 6px;font-size:0.72rem;" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="coupon-btn" data-move-howto="${idx}" data-dir="1" style="padding:3px 6px;font-size:0.72rem;" ${idx === list.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="coupon-btn" data-edit-howto="${idx}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
          <button type="button" class="cart-remove" data-del-howto="${idx}">ลบ</button>
        </td>
      </tr>`;
    })
    .join('');
}

document.getElementById('howto-url')?.addEventListener('input', (e) => {
  updateHowtoLivePreview(e.target.value, document.getElementById('howto-title')?.value);
});

const howtoForm = document.getElementById('admin-howto-form');
if (howtoForm) {
  howtoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const list = [...getHowtoVideosAdmin()];
    const editIdxRaw = document.getElementById('howto-edit-idx')?.value;
    const editIdx = editIdxRaw !== '' ? Number(editIdxRaw) : -1;
    const rawId = document.getElementById('howto-id')?.value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    const id = rawId || (editIdx >= 0 && list[editIdx]?.id) || `howto-${Date.now()}`;
    const item = {
      id,
      title: document.getElementById('howto-title').value.trim(),
      category: document.getElementById('howto-category')?.value.trim() || 'การสั่งซื้อสินค้า',
      duration: document.getElementById('howto-duration')?.value.trim() || '',
      videoUrl: document.getElementById('howto-url').value.trim(),
      description: document.getElementById('howto-desc')?.value.trim() || '',
    };
    if (editIdx >= 0 && editIdx < list.length) {
      list[editIdx] = item;
    } else {
      const existingIdx = list.findIndex((v) => v.id === id);
      if (existingIdx >= 0) list[existingIdx] = item;
      else list.push(item);
    }
    localStorage.setItem('another_tales_howto_videos', JSON.stringify(list));
    await syncSettingToFirestore('howto', list, 'HOWTO_SAVE', `บันทึกวิดีโอวิธีใช้งาน ${item.title}`);
    if (!adminState.isFirebaseAdmin) logLocalAudit('HOWTO_SAVE', `บันทึกวิดีโอวิธีใช้งาน ${item.title}`, 'OK');
    showToast(`บันทึกวิดีโอ "${item.title}" ลงหน้า /howto แล้ว!`);
    howtoForm.reset();
    document.getElementById('howto-edit-idx').value = '';
    updateHowtoLivePreview('');
    renderHowtoAdmin();
  });
}

document.getElementById('howto-form-reset-btn')?.addEventListener('click', () => {
  howtoForm?.reset();
  if (document.getElementById('howto-edit-idx')) document.getElementById('howto-edit-idx').value = '';
  updateHowtoLivePreview('');
});

document.getElementById('howto-restore-defaults-btn')?.addEventListener('click', async () => {
  if (!window.AnotherTalesMedia) return;
  const list = window.AnotherTalesMedia.DEFAULT_HOWTO_VIDEOS.map((v) => ({ ...v }));
  localStorage.setItem('another_tales_howto_videos', JSON.stringify(list));
  await syncSettingToFirestore('howto', list, 'HOWTO_RESET', 'คืนค่าวิดีโอวิธีการใช้งานเริ่มต้น');
  showToast('คืนค่าวิดีโอวิธีการใช้งานเริ่มต้นแล้ว');
  renderHowtoAdmin();
});

document.getElementById('admin-howto-tbody')?.addEventListener('click', async (e) => {
  const list = [...getHowtoVideosAdmin()];
  const move = e.target.closest('[data-move-howto]');
  if (move) {
    const idx = Number(move.dataset.moveHowto);
    const target = idx + Number(move.dataset.dir);
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    localStorage.setItem('another_tales_howto_videos', JSON.stringify(list));
    await syncSettingToFirestore('howto', list, 'HOWTO_REORDER', 'จัดลำดับวิดีโอวิธีการใช้งาน');
    renderHowtoAdmin();
    return;
  }
  const edit = e.target.closest('[data-edit-howto]');
  if (edit) {
    const idx = Number(edit.dataset.editHowto);
    const v = list[idx];
    if (!v) return;
    document.getElementById('howto-edit-idx').value = String(idx);
    document.getElementById('howto-id').value = v.id || '';
    document.getElementById('howto-title').value = v.title || '';
    document.getElementById('howto-category').value = v.category || '';
    document.getElementById('howto-duration').value = v.duration || '';
    document.getElementById('howto-url').value = v.videoUrl || '';
    document.getElementById('howto-desc').value = v.description || '';
    updateHowtoLivePreview(v.videoUrl, v.title);
    document.getElementById('howto-title').focus();
    return;
  }
  const del = e.target.closest('[data-del-howto]');
  if (del) {
    const idx = Number(del.dataset.delHowto);
    const removed = list[idx];
    list.splice(idx, 1);
    localStorage.setItem('another_tales_howto_videos', JSON.stringify(list));
    await syncSettingToFirestore('howto', list, 'HOWTO_DELETE', `ลบวิดีโอวิธีใช้งาน ${removed?.title || idx}`);
    if (!adminState.isFirebaseAdmin) logLocalAudit('HOWTO_DELETE', `ลบวิดีโอวิธีใช้งาน ${removed?.title || idx}`, 'OK');
    showToast('ลบวิดีโอวิธีการใช้งานแล้ว');
    renderHowtoAdmin();
  }
});

// ==================== Admin Reusable Image Upload & Delete Bindings ====================
function updateImagePreviewEl(previewId, rawUrl) {
  const el = document.getElementById(previewId);
  if (!el) return;
  const val = String(rawUrl || '').trim();
  if (!val || val === 'none') {
    el.src = '';
    el.classList.add('hidden');
    el.removeAttribute('data-at-media');
    return;
  }
  el.classList.remove('hidden');
  const api = window.AnotherTalesMedia;
  const refId = api ? api.parseMediaRef(val) : '';
  if (refId) el.setAttribute('data-at-media', refId);
  else el.removeAttribute('data-at-media');
  el.src = api ? api.resolveMediaUrl(val, 'assets/hero-banner.jpg') : val;
}

function updateProdImagePreview(rawUrl) {
  updateImagePreviewEl('new-prod-image-preview', rawUrl);
}

function bindImageUploadPair({ textId, fileId, clearId, previewId, category, onAfterChange }) {
  const textEl = document.getElementById(textId);
  const fileEl = document.getElementById(fileId);
  const clearEl = document.getElementById(clearId);

  if (textEl && previewId) {
    textEl.addEventListener('input', () => {
      updateImagePreviewEl(previewId, textEl.value);
      if (typeof onAfterChange === 'function') onAfterChange(textEl.value.trim());
    });
  }

  if (fileEl && textEl) {
    fileEl.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!window.AnotherTalesMedia) {
        showToast('ไม่พบโมดูลจัดการรูปภาพ');
        return;
      }
      showToast('กำลังปรับขนาดและอัปโหลดรูปภาพ...');
      try {
        const res = await window.AnotherTalesMedia.uploadMediaToVault(file, { category });
        textEl.value = res.ref;
        if (previewId) updateImagePreviewEl(previewId, res.ref);
        if (typeof onAfterChange === 'function') onAfterChange(res.ref);
        renderMediaGridAdmin();
        showToast(`อัปโหลด "${file.name}" สำเร็จ! อย่าลืมกดบันทึกฟอร์มนะครับ`);
      } catch (err) {
        showToast(`อัปโหลดไม่สำเร็จ: ${err.message}`);
      } finally {
        fileEl.value = '';
      }
    });
  }

  if (clearEl && textEl) {
    clearEl.addEventListener('click', () => {
      textEl.value = '';
      if (previewId) updateImagePreviewEl(previewId, '');
      if (typeof onAfterChange === 'function') onAfterChange('');
      showToast('ล้างรูปภาพในช่องแล้ว (กดบันทึกเพื่อยืนยัน)');
    });
  }
}

bindImageUploadPair({
  textId: 'new-prod-image',
  fileId: 'new-prod-image-file',
  clearId: 'new-prod-image-clear',
  previewId: 'new-prod-image-preview',
  category: 'product',
});
bindImageUploadPair({
  textId: 'cat-image',
  fileId: 'cat-image-file',
  clearId: 'cat-image-clear',
  previewId: 'cat-image-preview',
  category: 'category',
});
bindImageUploadPair({
  textId: 'team-avatar-image',
  fileId: 'team-avatar-file',
  clearId: 'team-avatar-clear',
  previewId: 'team-avatar-preview',
  category: 'team',
});
bindImageUploadPair({
  textId: 'cms-hero-image',
  fileId: 'cms-hero-file',
  clearId: 'cms-hero-clear',
  previewId: 'cms-hero-preview',
  category: 'background',
});
bindImageUploadPair({
  textId: 'banner-image',
  fileId: 'banner-image-file',
  clearId: 'banner-image-clear',
  previewId: 'banner-preview-img',
  category: 'banner',
});
bindImageUploadPair({
  textId: 'bg-page-image',
  fileId: 'bg-page-file',
  clearId: 'bg-page-clear',
  previewId: 'bg-page-preview',
  category: 'background',
});
bindImageUploadPair({
  textId: 'bg-shop-image',
  fileId: 'bg-shop-file',
  clearId: 'bg-shop-clear',
  previewId: 'bg-shop-preview',
  category: 'background',
});

// ==================== Admin Site Backgrounds Manager ====================
function renderBackgroundsFormAdmin() {
  const api = window.AnotherTalesMedia;
  if (!api) return;
  const bg = api.getStoredBackgrounds();
  const pageEl = document.getElementById('bg-page-image');
  const shopEl = document.getElementById('bg-shop-image');
  const opEl = document.getElementById('bg-page-opacity');
  const blurEl = document.getElementById('bg-page-blur');
  const heroOvEl = document.getElementById('bg-hero-overlay');

  if (pageEl) pageEl.value = bg.pageBgImage || '';
  if (shopEl) shopEl.value = bg.shopBgImage || '';
  if (opEl) opEl.value = String(Math.round((bg.pageBgOpacity ?? 0.16) * 100));
  if (document.getElementById('bg-opacity-label') && opEl) {
    document.getElementById('bg-opacity-label').textContent = `${opEl.value}%`;
  }
  if (blurEl) blurEl.value = String(bg.pageBgBlur ?? 0);
  if (document.getElementById('bg-blur-label') && blurEl) {
    document.getElementById('bg-blur-label').textContent = `${blurEl.value} px`;
  }
  if (heroOvEl) heroOvEl.value = String(Math.round((bg.heroOverlayOpacity ?? 0.72) * 100));
  if (document.getElementById('bg-hero-overlay-label') && heroOvEl) {
    document.getElementById('bg-hero-overlay-label').textContent = `${heroOvEl.value}%`;
  }
  updateImagePreviewEl('bg-page-preview', bg.pageBgImage || '');
  updateImagePreviewEl('bg-shop-preview', bg.shopBgImage || '');
}

document.getElementById('bg-page-opacity')?.addEventListener('input', (e) => {
  const lbl = document.getElementById('bg-opacity-label');
  if (lbl) lbl.textContent = `${e.target.value}%`;
});
document.getElementById('bg-page-blur')?.addEventListener('input', (e) => {
  const lbl = document.getElementById('bg-blur-label');
  if (lbl) lbl.textContent = `${e.target.value} px`;
});
document.getElementById('bg-hero-overlay')?.addEventListener('input', (e) => {
  const lbl = document.getElementById('bg-hero-overlay-label');
  if (lbl) lbl.textContent = `${e.target.value}%`;
});

async function saveBackgroundsConfigAdmin(payload, logDetail) {
  const prev = window.AnotherTalesMedia ? window.AnotherTalesMedia.getStoredBackgrounds() : {};
  localStorage.setItem('another_tales_backgrounds', JSON.stringify(payload));
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    try {
      await window.FirebaseStore.saveSettingDocAdmin('backgrounds', payload);
    } catch (err) {
      console.warn('Firestore backgrounds save failed:', err);
    }
  }
  await recordSiteEdit({
    event: 'BG_UPDATE',
    section: 'คลังรูปภาพ & พื้นหลัง',
    targetName: 'Site Backgrounds',
    detail: logDetail,
    beforeSummary: `page=${prev.pageBgImage || '-'}, shop=${prev.shopBgImage || '-'}`,
    afterSummary: `page=${payload.pageBgImage || '-'}, shop=${payload.shopBgImage || '-'}`,
  });
  renderBackgroundsFormAdmin();
}

document.getElementById('admin-bg-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    pageBgImage: document.getElementById('bg-page-image')?.value.trim() || '',
    shopBgImage: document.getElementById('bg-shop-image')?.value.trim() || '',
    pageBgOpacity: (Number(document.getElementById('bg-page-opacity')?.value) || 16) / 100,
    pageBgBlur: Number(document.getElementById('bg-page-blur')?.value) || 0,
    heroOverlayOpacity: (Number(document.getElementById('bg-hero-overlay')?.value) || 72) / 100,
  };
  await saveBackgroundsConfigAdmin(payload, 'อัปเดตรูปพื้นหลังเว็บไซต์และโซนสินค้า');
  showToast('บันทึกการตั้งค่าพื้นหลังเว็บไซต์แล้ว!');
});

document.getElementById('bg-clear-all-btn')?.addEventListener('click', async () => {
  const defaults = window.AnotherTalesMedia ? { ...window.AnotherTalesMedia.DEFAULT_BACKGROUNDS } : { pageBgImage: '', pageBgOpacity: 0.16, pageBgBlur: 0, shopBgImage: '', heroOverlayOpacity: 0.72 };
  await saveBackgroundsConfigAdmin(defaults, 'ล้างรูปพื้นหลังเว็บไซต์ทั้งหมด');
  showToast('ล้างรูปพื้นหลังเว็บไซต์ทั้งหมดแล้ว');
});

// ==================== Admin Media Vault Grid ====================
const BUILTIN_STORE_ASSETS = [
  { id: 'assets/hero-banner.jpg', name: 'Hero Banner Key Visual (Built-in)', category: 'banner / bg', builtin: true },
  { id: 'assets/product-skin.jpg', name: 'Minecraft Skin Art (Built-in)', category: 'product', builtin: true },
  { id: 'assets/product-emoji.jpg', name: 'Chibi Emoji Pack (Built-in)', category: 'product', builtin: true },
  { id: 'assets/product-figure.jpg', name: 'Collector Figure (Built-in)', category: 'product', builtin: true },
  { id: 'assets/product-artwork.jpg', name: 'Blood Moon Artwork (Built-in)', category: 'product', builtin: true },
  { id: 'assets/product-deskmat.jpg', name: 'GuildGate Portal Art (Built-in)', category: 'banner / bg', builtin: true },
];

function renderMediaGridAdmin() {
  const grid = document.getElementById('admin-media-grid');
  if (!grid || !window.AnotherTalesMedia) return;
  const api = window.AnotherTalesMedia;
  const uploaded = api.getStoredMediaIndex().filter((m) => !String(m.id || '').startsWith('bgm_file_'));
  const combined = [
    ...uploaded.map((m) => ({
      ...m,
      ref: `atmedia:${m.id}`,
      previewSrc: api.resolveMediaUrl(`atmedia:${m.id}`, 'assets/hero-banner.jpg'),
      builtin: false,
    })),
    ...BUILTIN_STORE_ASSETS.map((a) => ({
      ...a,
      ref: a.id,
      previewSrc: a.id,
      builtin: true,
    })),
  ];

  const teamOpts = getTeamLocal()
    .map((t, ti) => `<option value="${ti}">${escapeHtml(t.name)}</option>`)
    .join('');

  grid.innerHTML = combined
    .map((m) => {
      const sizeKb = m.sizeBytes ? `${Math.round(m.sizeBytes / 1024)} KB` : 'Static Asset';
      return `
      <div class="admin-media-card">
        <div class="admin-media-thumb">
          <img src="${escapeHtml(m.previewSrc)}"${!m.builtin ? ` data-at-media="${escapeHtml(m.id)}"` : ''} alt="${escapeHtml(m.name)}" loading="lazy" onerror="this.src='assets/hero-banner.jpg'" />
        </div>
        <div class="admin-media-body">
          <strong style="color:#fff3d1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(m.name)}</strong>
          <div class="muted" style="font-size:0.72rem;">${escapeHtml(m.category || 'media')} • ${escapeHtml(sizeKb)}</div>
          <div class="admin-media-actions">
            <button type="button" class="coupon-btn" data-use-media-prod="${escapeHtml(m.ref)}" style="padding:3px 7px;font-size:0.72rem;">ใช้กับสินค้า</button>
            <button type="button" class="coupon-btn" data-use-media-banner="${escapeHtml(m.ref)}" style="padding:3px 7px;font-size:0.72rem;">ใช้กับแบนเนอร์</button>
            <button type="button" class="coupon-btn" data-use-media-bg="${escapeHtml(m.ref)}" style="padding:3px 7px;font-size:0.72rem;">ตั้งพื้นหลัง</button>
            <button type="button" class="coupon-btn" data-copy-media="${escapeHtml(m.ref)}" style="padding:3px 7px;font-size:0.72rem;">📋</button>
            ${!m.builtin ? `<button type="button" class="admin-del-img-btn" data-del-vault-media="${escapeHtml(m.id)}" style="padding:3px 7px;font-size:0.72rem;">🗑️</button>` : ''}
          </div>
          <div style="display:flex;gap:4px;margin-top:6px;align-items:center;">
            <select data-media-team-target="${escapeHtml(m.ref)}" style="flex:1;min-width:90px;padding:3px 6px;border-radius:6px;background:var(--bg-surface);color:var(--text-main);border:1px solid var(--border-subtle);font-size:0.72rem;">${teamOpts}</select>
            <button type="button" class="coupon-btn" data-use-media-team="${escapeHtml(m.ref)}" style="padding:3px 7px;font-size:0.72rem;white-space:nowrap;">👤 ใส่โปรไฟล์</button>
          </div>
        </div>
      </div>`;
    })
    .join('');
}

document.getElementById('media-vault-upload-file')?.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0 || !window.AnotherTalesMedia) return;
  const cat = document.getElementById('media-vault-cat')?.value || 'general';
  showToast(`กำลังอัปโหลดรูปภาพ ${files.length} ไฟล์...`);
  let done = 0;
  for (const file of files) {
    try {
      await window.AnotherTalesMedia.uploadMediaToVault(file, { category: cat });
      done += 1;
    } catch (err) {
      showToast(`ข้าม ${file.name}: ${err.message}`);
    }
  }
  e.target.value = '';
  renderMediaGridAdmin();
  if (done > 0) showToast(`อัปโหลดเข้าคลังสื่อ ${done} รูปสำเร็จ!`);
});

document.getElementById('admin-media-grid')?.addEventListener('click', async (e) => {
  const prodBtn = e.target.closest('[data-use-media-prod]');
  if (prodBtn) {
    const ref = prodBtn.dataset.useMediaProd;
    const input = document.getElementById('new-prod-image');
    if (input) {
      input.value = ref;
      updateProdImagePreview(ref);
    }
    document.querySelector('[data-admin-tab="products"]')?.click();
    showToast('นำรูปไปใส่ช่องรูปสินค้าแล้ว (เลือก/กรอกรายละเอียดแล้วกดบันทึก)');
    return;
  }
  const bannerBtn = e.target.closest('[data-use-media-banner]');
  if (bannerBtn) {
    const ref = bannerBtn.dataset.useMediaBanner;
    const input = document.getElementById('banner-image');
    if (input) {
      input.value = ref;
      updateImagePreviewEl('banner-preview-img', ref);
    }
    document.querySelector('[data-admin-tab="cms"]')?.click();
    showToast('นำรูปไปใส่ฟอร์มแบนเนอร์สไลด์แล้ว (กดบันทึกเพื่อเพิ่มสไลด์)');
    return;
  }
  const bgBtn = e.target.closest('[data-use-media-bg]');
  if (bgBtn) {
    const ref = bgBtn.dataset.useMediaBg;
    const input = document.getElementById('bg-page-image');
    if (input) {
      input.value = ref;
      updateImagePreviewEl('bg-page-preview', ref);
    }
    showToast('ใส่เป็นรูปพื้นหลังเว็บแล้ว — กด "บันทึกการตั้งค่าพื้นหลัง" เพื่อใช้งาน');
    return;
  }
  const copyBtn = e.target.closest('[data-copy-media]');
  if (copyBtn) {
    const ref = copyBtn.dataset.copyMedia;
    try { await navigator.clipboard?.writeText(ref); } catch (_) {}
    showToast(`คัดลอกรหัสรูปแล้ว: ${ref}`);
    return;
  }
  const teamAssignBtn = e.target.closest('[data-use-media-team]');
  if (teamAssignBtn) {
    const ref = teamAssignBtn.dataset.useMediaTeam;
    const card = teamAssignBtn.closest('.admin-media-body');
    const sel = card?.querySelector('[data-media-team-target]');
    const idx = Number(sel?.value ?? -1);
    const team = getTeamLocal();
    if (team[idx]) {
      team[idx].avatarImage = ref;
      localStorage.setItem('another_tales_team', JSON.stringify(team));
      await syncSettingToFirestore('team', team, 'TEAM_AVATAR_ASSIGN', `ตั้งรูปโปรไฟล์ทีมงาน ${team[idx].name}`);
      await recordSiteEdit({
        event: 'TEAM_AVATAR_ASSIGN',
        section: 'ทีมงาน & โปรไฟล์',
        targetName: team[idx].name,
        detail: `กำหนดรูปโปรไฟล์ของ ${team[idx].name} จากคลังสื่อ`,
        afterSummary: ref,
      });
      showToast(`ตั้งรูปโปรไฟล์ให้ "${team[idx].name}" แล้ว!`);
      renderExtraManage();
    }
    return;
  }
  const delBtn = e.target.closest('[data-del-vault-media]');
  if (delBtn && window.AnotherTalesMedia) {
    const mediaId = delBtn.dataset.delVaultMedia;
    const ref = `atmedia:${mediaId}`;
    await window.AnotherTalesMedia.deleteMediaFromVault(mediaId);
    const bg = window.AnotherTalesMedia.getStoredBackgrounds();
    if (bg.pageBgImage === ref || bg.shopBgImage === ref) {
      const nextBg = {
        ...bg,
        pageBgImage: bg.pageBgImage === ref ? '' : bg.pageBgImage,
        shopBgImage: bg.shopBgImage === ref ? '' : bg.shopBgImage,
      };
      await saveBackgroundsConfigAdmin(nextBg, `ลบรูปสื่อ ${mediaId} ออกจากพื้นหลัง`);
    }
    const bCfg = getBannerConfigAdmin();
    if (bCfg.items.some((b) => b.image === ref)) {
      const nextBanners = bCfg.items.filter((b) => b.image !== ref);
      if (nextBanners.length > 0) {
        await saveBannerConfigAdmin(nextBanners, bCfg.intervalMs, 'BANNER_MEDIA_DEL', `ลบแบนเนอร์ที่ใช้รูป ${mediaId}`);
      }
    }
    await recordSiteEdit({
      event: 'MEDIA_DELETE',
      section: 'คลังรูปภาพ & พื้นหลัง',
      targetName: mediaId,
      detail: `ลบรูป ${mediaId} ถาวรออกจากคลัง`,
      beforeSummary: ref,
      afterSummary: 'ถูกลบถาวร',
    });
    showToast('ลบรูปภาพออกจากคลังและลบไฟล์ต้นฉบับแล้ว');
    renderMediaGridAdmin();
    renderBannersAdmin();
  }
});

// ==================== Admin Background Music (BGM) CRUD & Preview ====================
function getBgmConfigAdmin() {
  return window.AnotherTalesMedia
    ? window.AnotherTalesMedia.getStoredBgmConfig()
    : { enabled: true, autoplayOnInteract: true, volume: 0.35, activeTrackId: '', tracks: [] };
}

async function saveBgmConfigAdmin(nextCfg, eventName, detail) {
  localStorage.setItem('another_tales_bgm', JSON.stringify(nextCfg));
  if (window.AnotherTalesMedia?.bgm) {
    window.AnotherTalesMedia.bgm.applyConfig(nextCfg);
  }
  if (adminState.isFirebaseAdmin && window.FirebaseStore) {
    try {
      await window.FirebaseStore.saveSettingDocAdmin('bgm', nextCfg);
    } catch (err) {
      console.warn('Firestore bgm save failed:', err);
    }
  }
  await recordSiteEdit({
    event: eventName,
    section: 'เพลงพื้นหลัง',
    targetName: nextCfg.activeTrackId || 'BGM',
    detail,
    beforeSummary: `loop=${cfg?.loopMode || 'single'}`,
    afterSummary: `enabled=${nextCfg.enabled !== false}, loop=${nextCfg.loopMode || 'single'}, track=${nextCfg.activeTrackId || '-'}`,
  });
  renderBgmAdmin();
}

function renderBgmAdmin() {
  const cfg = getBgmConfigAdmin();
  const enSel = document.getElementById('bgm-enabled');
  const autoSel = document.getElementById('bgm-autoplay');
  const loopSel = document.getElementById('bgm-loop-mode');
  const volSlider = document.getElementById('bgm-default-vol');
  const volLbl = document.getElementById('bgm-vol-label');
  const activeSel = document.getElementById('bgm-active-track');
  const tbody = document.getElementById('admin-bgm-tbody');

  if (enSel) enSel.value = String(cfg.enabled !== false);
  if (autoSel) autoSel.value = String(cfg.autoplayOnInteract !== false);
  if (loopSel) loopSel.value = cfg.loopMode === 'playlist' ? 'playlist' : 'single';
  if (volSlider) volSlider.value = String(Math.round((cfg.volume ?? 0.35) * 100));
  if (volLbl && volSlider) volLbl.textContent = `${volSlider.value}%`;

  const tracks = cfg.tracks || [];
  if (activeSel) {
    activeSel.innerHTML = tracks.map((t) => `<option value="${escapeHtml(t.id)}"${t.id === cfg.activeTrackId ? ' selected' : ''}>${escapeHtml(t.title)}</option>`).join('');
  }

  if (tbody) {
    tbody.innerHTML = tracks
      .map((t, idx) => {
        const isCurrent = t.id === cfg.activeTrackId;
        const srcBadge = String(t.url || '').startsWith('synth:')
          ? '🎹 Studio Fantasy Synth'
          : (String(t.url || '').startsWith('atmedia:') ? '📁 ไฟล์เสียงอัปโหลด' : '🔗 Audio URL');
        return `
        <tr>
          <td>
            <strong>${escapeHtml(t.title)}</strong>
            <div class="muted" style="font-size:0.74rem;">${escapeHtml(t.artist || 'Another Tales Studio')}</div>
          </td>
          <td><span class="badge-gold" style="font-size:0.72rem;">${srcBadge}</span></td>
          <td>${isCurrent ? '<span class="status-pill st-shipped">★ เพลงหลักที่ใช้อยู่</span>' : '<span class="muted" style="font-size:0.78rem;">สำรองในลิสต์</span>'}</td>
          <td style="white-space:nowrap;">
            <button type="button" class="coupon-btn" data-bgm-preview="${idx}" style="padding:3px 8px;font-size:0.74rem;">▶ ฟัง</button>
            <button type="button" class="coupon-btn" data-bgm-select="${escapeHtml(t.id)}" style="padding:3px 8px;font-size:0.74rem;" ${isCurrent ? 'disabled' : ''}>✓ ตั้งเป็นหลัก</button>
            <button type="button" class="cart-remove" data-bgm-del="${idx}">ลบ</button>
          </td>
        </tr>`;
      })
      .join('');
  }
}

document.getElementById('bgm-default-vol')?.addEventListener('input', (e) => {
  const lbl = document.getElementById('bgm-vol-label');
  if (lbl) lbl.textContent = `${e.target.value}%`;
});

document.getElementById('admin-bgm-test-play')?.addEventListener('click', () => {
  const cfg = getBgmConfigAdmin();
  const activeId = document.getElementById('bgm-active-track')?.value || cfg.activeTrackId;
  const track = cfg.tracks.find((t) => t.id === activeId) || cfg.tracks[0];
  if (track && window.AnotherTalesMedia?.bgm) {
    window.AnotherTalesMedia.bgm.setVolume((Number(document.getElementById('bgm-default-vol')?.value) || 35) / 100);
    window.AnotherTalesMedia.bgm.startTrack(track);
    showToast(`กำลังทดลองเล่นเพลง: ${track.title}`);
  }
});

document.getElementById('admin-bgm-test-stop')?.addEventListener('click', () => {
  window.AnotherTalesMedia?.bgm?.stop();
  showToast('หยุดเสียงทดลองแล้ว');
});

document.getElementById('admin-bgm-settings-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cfg = getBgmConfigAdmin();
  const loopMode = document.getElementById('bgm-loop-mode')?.value === 'playlist' ? 'playlist' : 'single';
  const nextCfg = {
    ...cfg,
    enabled: (document.getElementById('bgm-enabled')?.value ?? 'true') === 'true',
    autoplayOnInteract: (document.getElementById('bgm-autoplay')?.value ?? 'true') === 'true',
    loopMode,
    volume: (Number(document.getElementById('bgm-default-vol')?.value) || 35) / 100,
    activeTrackId: document.getElementById('bgm-active-track')?.value || cfg.activeTrackId,
  };
  await saveBgmConfigAdmin(nextCfg, 'BGM_SETTINGS', `อัปเดตเพลงพื้นหลัง (${nextCfg.enabled ? 'เปิด' : 'ปิด'} • โหมดวน ${loopMode === 'playlist' ? 'ทั้งลิสต์' : 'เพลงเดิมไม่รู้จบ'})`);
  showToast('บันทึกการตั้งค่าเพลงพื้นหลังเรียบร้อยแล้ว!');
});

document.getElementById('bgm-track-file')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!window.AnotherTalesMedia || typeof window.AnotherTalesMedia.uploadAudioToVault !== 'function') {
    showToast('ไม่พบระบบอัปโหลดไฟล์เสียง (กรุณารีเฟรชหน้า)');
    e.target.value = '';
    return;
  }
  showToast(`กำลังอัปโหลดไฟล์เสียง "${file.name}"...`);
  try {
    const res = await window.AnotherTalesMedia.uploadAudioToVault(file);
    const urlInput = document.getElementById('bgm-track-url');
    const titleInput = document.getElementById('bgm-track-title');
    if (urlInput) urlInput.value = res.ref;
    if (titleInput && !titleInput.value.trim()) {
      titleInput.value = file.name.replace(/\.[^.]+$/, '');
    }
    showToast(`อัปโหลดไฟล์เสียง "${file.name}" (${res.chunks || 1} ส่วน) สำเร็จ! กด "+ เพิ่มเพลงเข้า Playlist" ต่อได้เลย`);
  } catch (err) {
    showToast(`อัปโหลดเสียงไม่สำเร็จ: ${err.message}`);
  } finally {
    e.target.value = '';
  }
});

document.getElementById('admin-bgm-track-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cfg = getBgmConfigAdmin();
  const rawUrl = document.getElementById('bgm-track-url').value.trim();
  const track = {
    id: `bgm-${Date.now()}`,
    title: document.getElementById('bgm-track-title').value.trim(),
    artist: document.getElementById('bgm-track-artist')?.value.trim() || 'Custom Soundtrack',
    sourceType: rawUrl.startsWith('synth:') ? 'synth' : 'audio',
    url: rawUrl,
  };
  const nextTracks = [...(cfg.tracks || []), track];
  const nextCfg = { ...cfg, tracks: nextTracks, activeTrackId: cfg.activeTrackId || track.id };
  await saveBgmConfigAdmin(nextCfg, 'BGM_ADD_TRACK', `เพิ่มเพลงพื้นหลัง ${track.title}`);
  showToast(`เพิ่มเพลง "${track.title}" เข้า Playlist แล้ว!`);
  e.target.reset();
});

document.getElementById('bgm-restore-defaults-btn')?.addEventListener('click', async () => {
  if (!window.AnotherTalesMedia) return;
  const def = window.AnotherTalesMedia.DEFAULT_BGM_CONFIG;
  const nextCfg = { ...def, tracks: def.tracks.map((t) => ({ ...t })) };
  await saveBgmConfigAdmin(nextCfg, 'BGM_RESET', 'คืนค่าเพลงพื้นหลังสตูดิโอเริ่มต้น');
  showToast('คืนค่าเพลงพื้นหลังเริ่มต้น 3 เพลงแล้ว');
});

document.getElementById('admin-bgm-tbody')?.addEventListener('click', async (e) => {
  const cfg = getBgmConfigAdmin();
  const tracks = [...(cfg.tracks || [])];
  const prevBtn = e.target.closest('[data-bgm-preview]');
  if (prevBtn) {
    const t = tracks[Number(prevBtn.dataset.bgmPreview)];
    if (t && window.AnotherTalesMedia?.bgm) {
      window.AnotherTalesMedia.bgm.startTrack(t);
      showToast(`กำลังเล่นตัวอย่าง: ${t.title}`);
    }
    return;
  }
  const selBtn = e.target.closest('[data-bgm-select]');
  if (selBtn) {
    const id = selBtn.dataset.bgmSelect;
    await saveBgmConfigAdmin({ ...cfg, activeTrackId: id }, 'BGM_SELECT', `เลือกเพลงหลัก ${id}`);
    showToast('เปลี่ยนเพลงพื้นหลังหลักของร้านแล้ว!');
    return;
  }
  const delBtn = e.target.closest('[data-bgm-del]');
  if (delBtn) {
    const idx = Number(delBtn.dataset.bgmDel);
    if (tracks.length <= 1) {
      showToast('ควรมีเพลงอย่างน้อย 1 เพลงในลิสต์ครับ');
      return;
    }
    const [removed] = tracks.splice(idx, 1);
    if (removed?.url?.startsWith('atmedia:') && window.AnotherTalesMedia) {
      await window.AnotherTalesMedia.deleteMediaFromVault(removed.url).catch(() => {});
    }
    const nextActive = cfg.activeTrackId === removed?.id ? (tracks[0]?.id || '') : cfg.activeTrackId;
    await saveBgmConfigAdmin({ ...cfg, tracks, activeTrackId: nextActive }, 'BGM_DEL_TRACK', `ลบเพลง ${removed?.title || idx}`);
    showToast('ลบเพลงออกจาก Playlist แล้ว');
  }
});

// ==================== Security Audit List + Edit History & Time Slot Tracker ====================
function renderAuditListSecurity() {
  const auditList = document.getElementById('admin-audit-list');
  if (!auditList) return;
  if (!Array.isArray(adminState.auditLogs) || adminState.auditLogs.length === 0) {
    auditList.innerHTML = '<p class="muted">ยังไม่มีบันทึกกิจกรรม</p>';
    return;
  }
  auditList.innerHTML = adminState.auditLogs
    .slice(0, 40)
    .map(
      (a) => `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${escapeHtml(a.event)}</span>
          <span>${escapeHtml(a.status || 'OK')}</span>
        </div>
        <div class="muted">${escapeHtml(a.detail)} • ${escapeHtml(a.actorName || a.actorEmail || 'Admin')} • ${escapeHtml(new Date(a.timestamp).toLocaleString('th-TH'))}</div>
      </div>`
    )
    .join('');
}

function getAllAuditHistoryRecords() {
  const cloud = Array.isArray(adminState.auditLogs) ? adminState.auditLogs : [];
  const local = JSON.parse(localStorage.getItem(STORAGE_KEYS.auditLocal) || '[]') || [];
  const merged = [...cloud];
  const seen = new Set(cloud.map((x) => `${x.timestamp}_${x.event}_${x.detail}`));
  local.forEach((x) => {
    const key = `${x.timestamp}_${x.event}_${x.detail}`;
    if (!seen.has(key)) merged.push(x);
  });
  return merged
    .map((item) => {
      const slot = getTimeSlotInfo(item.timestamp);
      return {
        ...item,
        actorDisplay: item.actorName || item.actorEmail || 'Admin Console',
        sectionDisplay: item.section || inferEditSection(item.event),
        slotInfo: slot,
        timeSlot: item.timeSlot || slot.label,
      };
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

function renderHistoryTab() {
  const tbody = document.getElementById('admin-history-tbody');
  if (!tbody) return;

  const all = getAllAuditHistoryRecords();
  const totalEl = document.getElementById('hist-total-count');
  const todayEl = document.getElementById('hist-today-count');
  const actorsEl = document.getElementById('hist-actors-count');

  const todayStr = new Date().toISOString().slice(0, 10);
  const actorsSet = new Set(all.map((r) => r.actorEmail || r.actorDisplay).filter(Boolean));
  const sectionsSet = new Set(all.map((r) => r.sectionDisplay).filter(Boolean));

  if (totalEl) totalEl.textContent = String(all.length);
  if (todayEl) todayEl.textContent = String(all.filter((r) => String(r.timestamp || '').startsWith(todayStr)).length);
  if (actorsEl) actorsEl.textContent = String(actorsSet.size || 1);

  const actorSel = document.getElementById('hist-actor-filter');
  if (actorSel) {
    const prev = actorSel.value;
    const opts = Array.from(actorsSet);
    actorSel.innerHTML = `<option value="all">👤 ผู้แก้ไขทั้งหมด (${opts.length})</option>` +
      opts.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
    if (opts.includes(prev)) actorSel.value = prev;
  }

  const secSel = document.getElementById('hist-section-filter');
  if (secSel) {
    const prevSec = secSel.value;
    const secs = Array.from(sectionsSet);
    secSel.innerHTML = `<option value="all">🗂️ หมวดที่แก้ไขทั้งหมด (${secs.length})</option>` +
      secs.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    if (secs.includes(prevSec)) secSel.value = prevSec;
  }

  const q = (document.getElementById('hist-search-input')?.value || '').trim().toLowerCase();
  const fActor = actorSel?.value || 'all';
  const fSec = secSel?.value || 'all';
  const fSlot = document.getElementById('hist-timeslot-filter')?.value || 'all';
  const fFrom = document.getElementById('hist-date-from')?.value || '';
  const fTo = document.getElementById('hist-date-to')?.value || '';

  const filtered = all.filter((r) => {
    if (fActor !== 'all' && (r.actorEmail || r.actorDisplay) !== fActor) return false;
    if (fSec !== 'all' && r.sectionDisplay !== fSec) return false;
    if (fSlot !== 'all' && !String(r.timeSlot || '').includes(fSlot)) return false;
    const isoDay = String(r.timestamp || '').slice(0, 10);
    if (fFrom && isoDay && isoDay < fFrom) return false;
    if (fTo && isoDay && isoDay > fTo) return false;
    if (q) {
      const hay = `${r.event} ${r.detail} ${r.targetName || ''} ${r.actorDisplay} ${r.actorEmail || ''} ${r.sectionDisplay} ${r.beforeSummary || ''} ${r.afterSummary || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">ไม่พบประวัติการแก้ไขตามตัวกรองที่เลือก</td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .slice(0, 200)
    .map((r) => {
      const dt = new Date(r.timestamp);
      const formattedDt = Number.isNaN(dt.getTime()) ? '-' : dt.toLocaleString('th-TH');
      const diffHtml = r.beforeSummary || r.afterSummary
        ? `<div class="history-diff-text">${r.beforeSummary ? `เดิม: ${escapeHtml(r.beforeSummary)}<br>` : ''}${r.afterSummary ? `ใหม่: <strong style="color:#fff3d1;">${escapeHtml(r.afterSummary)}</strong>` : ''}</div>`
        : '';
      return `
      <tr>
        <td style="white-space:nowrap;"><strong>${escapeHtml(formattedDt)}</strong></td>
        <td><span class="timeslot-pill ${r.slotInfo.cls}">${r.slotInfo.icon} ${escapeHtml(r.timeSlot)}</span></td>
        <td>
          <strong>${escapeHtml(r.actorDisplay)}</strong>
          ${r.actorEmail ? `<div class="muted" style="font-size:0.74rem;">${escapeHtml(r.actorEmail)}</div>` : ''}
        </td>
        <td>
          <span class="status-badge" style="font-size:0.74rem;">${escapeHtml(r.sectionDisplay)}</span>
          ${r.targetName ? `<div style="font-size:0.78rem;margin-top:3px;"><strong>${escapeHtml(r.targetName)}</strong></div>` : ''}
        </td>
        <td>
          <div>${escapeHtml(r.detail)}</div>
          <div class="muted" style="font-size:0.72rem;"><code>${escapeHtml(r.event)}</code></div>
          ${diffHtml}
        </td>
        <td><span class="status-pill ${r.status === 'ALERT' ? 'st-out' : 'st-shipped'}">${escapeHtml(r.status || 'OK')}</span></td>
      </tr>`;
    })
    .join('');
}

['hist-search-input', 'hist-actor-filter', 'hist-section-filter', 'hist-timeslot-filter', 'hist-date-from', 'hist-date-to'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener(id === 'hist-search-input' ? 'input' : 'change', renderHistoryTab);
});

document.getElementById('hist-export-btn')?.addEventListener('click', () => {
  const rows = getAllAuditHistoryRecords();
  if (rows.length === 0) {
    showToast('ยังไม่มีประวัติการแก้ไขสำหรับ Export');
    return;
  }
  const headers = ['timestamp', 'timeSlot', 'actorName', 'actorEmail', 'section', 'targetName', 'event', 'detail', 'beforeSummary', 'afterSummary', 'status'];
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `another-tales-edit-history-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  showToast(`Export ประวัติการแก้ไข ${rows.length} รายการเป็น CSV แล้ว`);
});

// ==================== Global Navbar Menu Manager ====================
function getNavItemsAdmin() {
  const defaults = window.AnotherTalesCore
    ? window.AnotherTalesCore.DEFAULT_NAV_ITEMS.map((n) => ({ ...n }))
    : [];
  try {
    const saved = JSON.parse(localStorage.getItem('another_tales_nav_items') || 'null');
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch (_) {}
  return defaults;
}

function renderNavMenuAdmin() {
  const tbody = document.getElementById('admin-nav-tbody');
  if (!tbody) return;
  const items = getNavItemsAdmin();
  tbody.innerHTML = items
    .map(
      (n, idx) => `
      <tr>
        <td><strong>${escapeHtml(n.label)}</strong></td>
        <td><code>${escapeHtml(n.href)}</code></td>
        <td>${n.visible !== false ? '<span class="status-pill st-shipped">👁️ แสดง</span>' : '<span class="status-pill st-out">🙈 ซ่อน</span>'}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="coupon-btn" data-move-nav="${idx}" data-dir="-1" style="padding:3px 6px;font-size:0.72rem;" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="coupon-btn" data-move-nav="${idx}" data-dir="1" style="padding:3px 6px;font-size:0.72rem;" ${idx === items.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="coupon-btn" data-edit-nav="${idx}" style="padding:3px 8px;font-size:0.74rem;">✏️</button>
          <button type="button" class="cart-remove" data-del-nav="${idx}">ลบ</button>
        </td>
      </tr>`
    )
    .join('');
}

document.getElementById('admin-nav-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const items = getNavItemsAdmin();
  const editId = document.getElementById('nav-edit-id')?.value.trim();
  const item = {
    id: editId || `nav-${Date.now()}`,
    label: document.getElementById('nav-item-label').value.trim(),
    href: document.getElementById('nav-item-href').value.trim(),
    visible: (document.getElementById('nav-item-visible')?.value ?? 'true') === 'true',
  };
  const idx = items.findIndex((x) => x.id === item.id);
  if (idx >= 0) items[idx] = item;
  else items.push(item);
  localStorage.setItem('another_tales_nav_items', JSON.stringify(items));
  await syncSettingToFirestore('nav', items, 'NAV_SAVE', `บันทึกเมนูนำทาง ${item.label} (${item.href})`);
  showToast(`บันทึกเมนู "${item.label}" แล้ว (ซิงค์ทุกหน้า)`);
  if (document.getElementById('nav-edit-id')) document.getElementById('nav-edit-id').value = '';
  e.target.reset();
  renderNavMenuAdmin();
});

document.getElementById('nav-restore-defaults-btn')?.addEventListener('click', async () => {
  if (!window.AnotherTalesCore) return;
  const items = window.AnotherTalesCore.DEFAULT_NAV_ITEMS.map((n) => ({ ...n }));
  localStorage.setItem('another_tales_nav_items', JSON.stringify(items));
  await syncSettingToFirestore('nav', items, 'NAV_RESET', 'คืนค่าเมนูนำทาง 7 รายการเริ่มต้น');
  showToast('คืนค่าแถบเมนูหลัก 7 รายการเรียบร้อยแล้ว');
  renderNavMenuAdmin();
});

document.getElementById('admin-nav-tbody')?.addEventListener('click', async (e) => {
  const items = getNavItemsAdmin();
  const move = e.target.closest('[data-move-nav]');
  if (move) {
    const idx = Number(move.dataset.moveNav);
    const dir = Number(move.dataset.dir);
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    [items[idx], items[target]] = [items[target], items[idx]];
    localStorage.setItem('another_tales_nav_items', JSON.stringify(items));
    await syncSettingToFirestore('nav', items, 'NAV_REORDER', `จัดลำดับเมนู ${items[target].label}`);
    renderNavMenuAdmin();
    return;
  }
  const edit = e.target.closest('[data-edit-nav]');
  if (edit) {
    const n = items[Number(edit.dataset.editNav)];
    if (!n) return;
    if (document.getElementById('nav-edit-id')) document.getElementById('nav-edit-id').value = n.id || '';
    document.getElementById('nav-item-label').value = n.label || '';
    document.getElementById('nav-item-href').value = n.href || '';
    if (document.getElementById('nav-item-visible')) document.getElementById('nav-item-visible').value = String(n.visible !== false);
    showToast(`โหลดเมนู "${n.label}" ขึ้นฟอร์มแก้ไขแล้ว`);
    return;
  }
  const del = e.target.closest('[data-del-nav]');
  if (del) {
    const idx = Number(del.dataset.delNav);
    const removed = items.splice(idx, 1);
    localStorage.setItem('another_tales_nav_items', JSON.stringify(items));
    await syncSettingToFirestore('nav', items, 'NAV_DELETE', `ลบเมนู ${removed[0]?.label || idx}`);
    showToast('ลบเมนูนำทางแล้ว');
    renderNavMenuAdmin();
  }
});

// Init — Always require explicit Admin login on every page entry/reload
function enforceStrictLoginGate() {
  if (!hasAuthenticatedThisVisit) {
    logoutAdmin(true);
  }
}

enforceStrictLoginGate();
if (window.FirebaseStore) {
  enforceStrictLoginGate();
} else {
  window.addEventListener('firebase-store-ready', enforceStrictLoginGate, { once: true });
}

// Re-lock immediately if returned via browser back/forward cache or page exit
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    logoutAdmin(true);
  }
});
window.addEventListener('pagehide', () => {
  logoutAdmin(true);
});

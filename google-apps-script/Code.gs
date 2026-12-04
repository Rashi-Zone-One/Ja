// ANOTHER TALES STORE - รหัส.gs (Google Apps Script Backend ฉบับสมบูรณ์)
// โปรเจกต์: เว็ปขายของ (เชื่อมต่อ Spreadsheet "ระบบร้านค้า" ID: 13Atqe_O3C9XLi02tqnHJep5r8GK80LNYK99Qpm_0a5c)
// รองรับ: Products, Categories, Team, Orders, OrderItems, PaymentSlips, Customers, SiteConfig, EmailNotifications, AuditLogs
// Auth: Salted SHA-256 + HMAC Token (2 ชม.) + Firebase Admin ID Token Verification

const SPREADSHEET_ID = '13Atqe_O3C9XLi02tqnHJep5r8GK80LNYK99Qpm_0a5c';
const SHEET_PRODUCTS = 'Products';
const SHEET_CATEGORIES = 'Categories';
const SHEET_TEAM = 'Team';
const SHEET_ORDERS = 'Orders';
const SHEET_ORDER_ITEMS = 'OrderItems';
const SHEET_PAYMENT_SLIPS = 'PaymentSlips';
const SHEET_CUSTOMERS = 'Customers';
const SHEET_SITE_CONFIG = 'SiteConfig';
const SHEET_EMAILS = 'EmailNotifications';
const SHEET_AUDIT = 'AuditLogs';
const REVIEW_FORM_SHEET_GID = 698257401;
const REVIEW_FORM_SHEET_NAME = 'การตอบแบบฟอร์ม 1';

const FIREBASE_ADMIN_UID = '9AeVW1LHFhhfDOGtoWjLyZcTIw92';
const FIREBASE_ADMIN_EMAIL = 'aocymsmoitrn@gmail.com';
const FIREBASE_WEB_API_KEY = 'AIzaSyBDhXUWSENBmXzpOn1xDZs6PmlQor_8B5w';

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 ชั่วโมง
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 900; // 15 นาที

const PRODUCT_HEADERS = [
  'id', 'title', 'collection', 'collectionLabel', 'category',
  'price', 'newestRank', 'badge', 'badgeType', 'image',
  'svgType', 'excerpt', 'description', 'variants', 'stock',
  'status', 'statusNote'
];

const TEAM_HEADERS = ['name', 'subscribers', 'url', 'initials', 'role', 'avatarImage', 'secondaryUrl'];
const EXCLUDED_TEAM_SET = { tataee: true, zygardteal: true };

function filterTeamRowsGs(rows) {
  return (Array.isArray(rows) ? rows : []).filter((m) => {
    if (!m) return false;
    var nm = String(m.name || '').trim().toLowerCase();
    var ul = String(m.url || '').trim().toLowerCase();
    return Boolean(nm) && !EXCLUDED_TEAM_SET[nm] && ul.indexOf('@mavexick') === -1 && ul.indexOf('@zygardteal') === -1;
  });
}

const ORDER_HEADERS = [
  'orderId', 'createdAt', 'customerEmail', 'customerName', 'deliveryMethod',
  'paymentMethod', 'couponCode', 'discount', 'subtotal', 'shipping',
  'total', 'status', 'slipStatus', 'trackingCode', 'deliveryNote'
];

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function ensureSheetHeaders(sheet, requiredHeaders) {
  if (!sheet || !requiredHeaders || requiredHeaders.length === 0) return;
  const lastCol = Math.max(1, sheet.getLastColumn());
  const existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h || '').trim());
  if (existing.every((h) => !h)) {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return;
  }
  const missing = requiredHeaders.filter((h) => existing.indexOf(h) === -1);
  if (missing.length > 0) {
    let lastHeaderCol = 0;
    existing.forEach((h, idx) => {
      if (h) lastHeaderCol = idx + 1;
    });
    const startCol = lastHeaderCol + 1;
    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]).setFontWeight('bold');
  }
}

function setupSheets() {
  const ss = getSpreadsheet();
  const prodSheet = getOrCreateSheet(ss, SHEET_PRODUCTS, PRODUCT_HEADERS);
  ensureSheetHeaders(prodSheet, PRODUCT_HEADERS);

  getOrCreateSheet(ss, SHEET_CATEGORIES, ['id', 'title', 'icon', 'description', 'count']);
  const teamSheet = getOrCreateSheet(ss, SHEET_TEAM, TEAM_HEADERS);
  ensureSheetHeaders(teamSheet, TEAM_HEADERS);
  const ordersSheet = getOrCreateSheet(ss, SHEET_ORDERS, ORDER_HEADERS);
  ensureSheetHeaders(ordersSheet, ORDER_HEADERS);
  getOrCreateSheet(ss, SHEET_ORDER_ITEMS, [
    'orderId', 'createdAt', 'productId', 'productTitle', 'variant',
    'qty', 'unitPrice', 'lineTotal'
  ]);
  getOrCreateSheet(ss, SHEET_PAYMENT_SLIPS, [
    'orderId', 'submittedAt', 'customerEmail', 'paymentMethod', 'amount',
    'slipStatus', 'slipFileName', 'giftUrl', 'verifiedAt'
  ]);
  getOrCreateSheet(ss, SHEET_CUSTOMERS, [
    'email', 'name', 'phone', 'address', 'createdAt', 'lastLogin'
  ]);
  getOrCreateSheet(ss, SHEET_SITE_CONFIG, ['key', 'value']);
  getOrCreateSheet(ss, SHEET_EMAILS, [
    'sentAt', 'orderId', 'recipientEmail', 'status', 'subject', 'trackingOrLink', 'note', 'result'
  ]);
  getOrCreateSheet(ss, SHEET_AUDIT, ['timestamp', 'event', 'detail', 'status']);
  return ss;
}

/**
 * กดเลือก initOnce แล้วกด "เรียกใช้ (Run)" 1 ครั้งเพื่อเตรียมชีตทั้งหมดและขอสิทธิ์ใช้งาน
 * หากยังไม่มีรหัสผ่านแอดมิน ระบบจะสุ่มรหัสผ่านแบบปลอดภัยให้ในบันทึกการดำเนินการ (Execution Log)
 * หรือสามารถเรียก setupAdminPassword('รหัสผ่านที่ต้องการ') แยกต่างหากได้
 */
function initOnce() {
  setupSheets();
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('ADMIN_HASH') && props.getProperty('TOKEN_SECRET')) {
    Logger.log('เตรียมแท็บใน Google Sheet และตรวจสอบสิทธิ์เรียบร้อยแล้ว (รหัสผ่านแอดมินตั้งค่าไว้แล้ว)');
    return 'OK';
  }
  const entropy = Utilities.getUuid() + ':' + Date.now() + ':' + Math.random();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, entropy, Utilities.Charset.UTF_8);
  const generated = 'AT!' + Utilities.base64EncodeWebSafe(digest).slice(0, 18);
  const msg = setupAdminPassword(generated);
  Logger.log(msg + ' | รหัสผ่านชั่วคราว (สำหรับโหมด Sheets): ' + generated);
  return msg;
}

function setupAdminPassword(plainPassword) {
  if (!plainPassword || String(plainPassword).length < 8) {
    throw new Error('รหัสผ่านแอดมินต้องมีอย่างน้อย 8 ตัวอักษร');
  }
  const props = PropertiesService.getScriptProperties();
  const salt = Utilities.getUuid();
  const tokenSecret = Utilities.getUuid() + Utilities.getUuid();
  const hash = sha256Hex(salt + ':' + plainPassword);

  props.setProperties({
    ADMIN_SALT: salt,
    ADMIN_HASH: hash,
    TOKEN_SECRET: tokenSecret,
  });
  logAudit('ADMIN_SETUP', 'ตั้งค่ารหัสผ่านแอดมินสำเร็จ', 'OK');
  return 'ตั้งค่ารหัสผ่านแอดมินเรียบร้อยแล้ว';
}

function sha256Hex(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return bytes.map((b) => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join('');
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function createAdminToken() {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('TOKEN_SECRET');
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  }));
  const sigBytes = Utilities.computeHmacSha256Signature(payload, secret);
  const sig = Utilities.base64EncodeWebSafe(sigBytes);
  return payload + '.' + sig;
}

function verifyAdminToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('TOKEN_SECRET');
  if (!secret) return false;

  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const payload = parts[0];
  const sig = parts[1];

  const expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payload, secret)
  );
  if (!constantTimeEqual(sig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(payload)).getDataAsString());
    return decoded && decoded.role === 'admin' && Date.now() < decoded.exp;
  } catch (e) {
    return false;
  }
}

function verifyFirebaseAdminToken(idToken) {
  if (!idToken || typeof idToken !== 'string') return false;
  try {
    const url = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(FIREBASE_WEB_API_KEY);
    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) return false;
    const data = JSON.parse(res.getContentText() || '{}');
    const u = data.users && data.users[0];
    if (!u) return false;
    return (
      u.localId === FIREBASE_ADMIN_UID ||
      (String(u.email || '').toLowerCase() === FIREBASE_ADMIN_EMAIL && u.emailVerified === true)
    );
  } catch (e) {
    return false;
  }
}

function isAdminAuthorized(body) {
  return verifyAdminToken(body.adminToken) || verifyFirebaseAdminToken(body.firebaseIdToken);
}

function sanitizeCell(val) {
  const str = String(val == null ? '' : val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function escapeHtmlStr(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\n/g, '<br>');
}

function logAudit(event, detail, status) {
  try {
    const ss = setupSheets();
    const sheet = ss.getSheetByName(SHEET_AUDIT);
    if (sheet) {
      sheet.appendRow([new Date().toISOString(), sanitizeCell(event), sanitizeCell(detail), sanitizeCell(status)]);
    }
  } catch (e) {}
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheetToObjects(sheet) {
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  return values
    .slice(1)
    .filter((row) => row.some((cell) => cell !== '' && cell != null))
    .map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        if (h !== '') obj[h] = row[i];
      });
      return obj;
    });
}

function formatProductRow(p) {
  const stockVal = p.stock === '' || p.stock == null ? 99 : Number(p.stock);
  const variantsVal = Array.isArray(p.variants)
    ? p.variants
    : typeof p.variants === 'string' && p.variants.trim()
      ? p.variants.split(',').map((s) => s.trim()).filter(Boolean)
      : ['Standard'];

  return {
    id: p.id,
    title: p.title,
    collection: p.collection,
    collectionLabel: p.collectionLabel,
    category: p.category,
    price: Number(p.price) || 0,
    newestRank: Number(p.newestRank) || 99,
    badge: p.badge || '',
    badgeType: p.badgeType || 'crimson',
    image: p.image || '',
    svgType: p.svgType || '',
    excerpt: p.excerpt || '',
    description: p.description || '',
    variants: variantsVal.length > 0 ? variantsVal : ['Standard'],
    stock: Number.isNaN(stockVal) ? 99 : stockVal,
    status: p.status || (stockVal > 0 ? 'พร้อมส่ง' : 'สินค้าหมด'),
    statusNote: p.statusNote || '',
  };
}

function formatOrderRow(o) {
  const emailVal = String(o.customerEmail || o.email || '').trim();
  return {
    orderId: o.orderId,
    createdAt: o.createdAt,
    email: emailVal,
    customerEmail: emailVal,
    customerName: o.customerName || 'Guest',
    deliveryMethod: o.deliveryMethod || 'email',
    paymentMethod: o.paymentMethod || 'promptpay',
    couponCode: o.couponCode || '',
    discount: Number(o.discount) || 0,
    subtotal: Number(o.subtotal) || 0,
    shipping: Number(o.shipping) || 0,
    total: Number(o.total) || 0,
    status: o.status || 'รอดำเนินการ',
    slipStatus: o.slipStatus || 'ยังไม่แนบสลิป',
    trackingCode: o.trackingCode || '',
    deliveryNote: o.deliveryNote || '',
  };
}

function doGet(e) {
  try {
    const ss = setupSheets();
    const action = (e && e.parameter && e.parameter.action) || 'health';

    if (action === 'health') {
      const hasAdmin = Boolean(PropertiesService.getScriptProperties().getProperty('ADMIN_HASH'));
      return jsonResponse({
        ok: true,
        service: 'Another Tales Secure Sheets API',
        spreadsheetName: ss.getName(),
        adminConfigured: hasAdmin,
        emailReady: true,
      });
    }

    if (action === 'products') {
      const rows = sheetToObjects(ss.getSheetByName(SHEET_PRODUCTS)).map(formatProductRow);
      return jsonResponse({ ok: true, products: rows });
    }

    if (action === 'categories') {
      return jsonResponse({ ok: true, categories: sheetToObjects(ss.getSheetByName(SHEET_CATEGORIES)) });
    }

    if (action === 'team') {
      return jsonResponse({ ok: true, team: filterTeamRowsGs(sheetToObjects(ss.getSheetByName(SHEET_TEAM))) });
    }

    if (action === 'reviews') {
      const sheets = ss.getSheets();
      let revSheet = ss.getSheetByName(REVIEW_FORM_SHEET_NAME);
      if (!revSheet) {
        revSheet = sheets.find((s) => s.getSheetId() === REVIEW_FORM_SHEET_GID) || null;
      }
      if (!revSheet) return jsonResponse({ ok: true, reviews: [] });
      const values = revSheet.getDataRange().getValues();
      const reviews = [];
      for (let i = 1; i < values.length; i++) {
        const row = values[i];
        const ign = String(row[2] || row[1] || '').trim();
        const channel = String(row[3] || '').trim();
        const ratingMatch = String(row[4] || 5).match(/[1-5]/);
        const rating = ratingMatch ? Number(ratingMatch[0]) : 5;
        const speedRaw = String(row[5] || '').trim();
        const improve = String(row[6] || '').trim();
        const feedback = String(row[7] || '').trim();
        const parts = [];
        if (feedback) parts.push(feedback);
        if (improve && improve !== feedback) parts.push('ข้อเสนอแนะ: ' + improve);
        if (speedRaw) parts.push('ความรวดเร็ว/การใช้งาน: ' + speedRaw);
        if (channel) parts.push('รู้จักร้านจาก: ' + channel);
        if (!ign && parts.length === 0) continue;
        const ts = row[0] ? new Date(row[0]) : new Date();
        reviews.push({
          id: 'sheet-rev-' + i,
          authorName: ign || 'ลูกค้า Another Tales',
          rating: rating,
          productTitle: 'รีวิวจากแบบสอบถามลูกค้า (Google Form)',
          comment: parts.join(' • ') || 'ประทับใจบริการของร้าน Another Tales',
          createdAtIso: Number.isNaN(ts.getTime()) ? new Date().toISOString() : ts.toISOString(),
          source: 'google-form',
        });
      }
      return jsonResponse({ ok: true, reviews: reviews.reverse() });
    }

    if (action === 'siteConfig') {
      const rows = sheetToObjects(ss.getSheetByName(SHEET_SITE_CONFIG));
      const config = {};
      rows.forEach((r) => {
        if (!r.key) return;
        if (r.key === 'freeShippingThreshold' || r.key === 'shippingFee') {
          config[r.key] = r.value !== '' && !Number.isNaN(Number(r.value)) ? Number(r.value) : 0;
        } else {
          config[r.key] = r.value;
        }
      });
      return jsonResponse({ ok: true, config: config });
    }

    if (action === 'orders') {
      const email = ((e.parameter && e.parameter.email) || '').trim().toLowerCase();
      const orderIdQ = ((e.parameter && e.parameter.orderId) || '').trim().toLowerCase();
      if (!email && !orderIdQ) {
        return jsonResponse({ ok: false, error: 'Email or orderId required' });
      }
      const orders = sheetToObjects(ss.getSheetByName(SHEET_ORDERS))
        .filter((o) => {
          const rowEmail = String(o.customerEmail || o.email || '').trim().toLowerCase();
          const rowId = String(o.orderId || '').trim().toLowerCase();
          if (email && orderIdQ) return rowEmail === email && rowId === orderIdQ;
          if (email) return rowEmail === email;
          return rowId === orderIdQ;
        })
        .map((o) => ({
          orderId: o.orderId,
          createdAt: o.createdAt,
          total: Number(o.total) || 0,
          status: o.status || 'รอดำเนินการ',
          slipStatus: o.slipStatus || '-',
          trackingCode: o.trackingCode || '',
        }))
        .reverse();
      return jsonResponse({ ok: true, orders: orders });
    }

    return jsonResponse({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

function doPost(e) {
  try {
    const ss = setupSheets();
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;

    if (action === 'createOrder') {
      const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      const itemsSheet = ss.getSheetByName(SHEET_ORDER_ITEMS);
      const slipsSheet = ss.getSheetByName(SHEET_PAYMENT_SLIPS);
      const orderId = sanitizeCell(body.orderId || ('#AT-' + Math.floor(1000 + Math.random() * 9000)));
      const now = sanitizeCell(body.createdAt || new Date().toISOString());
      const customerEmail = sanitizeCell(body.email || body.customerEmail || '');
      const statusVal = sanitizeCell(body.status || 'รอดำเนินการ');
      const slipStatus = sanitizeCell(body.slipStatus || 'ยังไม่แนบสลิป');

      // ป้องกันการสร้างแถวซ้ำเมื่อแอดมินกดซิงค์ออเดอร์จาก Firestore
      const existingRows = ordersSheet.getDataRange().getValues();
      for (let i = 1; i < existingRows.length; i++) {
        if (String(existingRows[i][0]) === String(orderId)) {
          if (body.status) ordersSheet.getRange(i + 1, 12).setValue(statusVal);
          if (body.slipStatus) ordersSheet.getRange(i + 1, 13).setValue(slipStatus);
          return jsonResponse({ ok: true, orderId: orderId, updated: true });
        }
      }

      // 1. บันทึกหัวใบสั่งซื้อลงชีต Orders
      ordersSheet.appendRow([
        orderId,
        now,
        customerEmail,
        sanitizeCell(body.customerName || 'Guest'),
        sanitizeCell(body.deliveryMethod || 'email'),
        sanitizeCell(body.paymentMethod || 'promptpay'),
        sanitizeCell(body.couponCode || ''),
        Number(body.discount) || 0,
        Number(body.subtotal) || 0,
        Number(body.shipping) || 0,
        Number(body.total) || 0,
        statusVal,
        slipStatus,
        sanitizeCell(body.trackingCode || ''),
        sanitizeCell(body.deliveryNote || ''),
      ]);

      // 2. แยกรายการสินค้าแต่ละชิ้นลงชีต OrderItems
      const items = Array.isArray(body.items) ? body.items : [];
      items.forEach((item) => {
        const qty = Number(item.qty) || 1;
        const unitPrice = Number(item.price) || 0;
        itemsSheet.appendRow([
          orderId,
          now,
          sanitizeCell(item.id || ''),
          sanitizeCell(item.title || ''),
          sanitizeCell(item.variant || 'Standard'),
          qty,
          unitPrice,
          qty * unitPrice,
        ]);
      });

      // 3. แยกข้อมูลสลิป/หลักฐานการชำระเงินลงชีต PaymentSlips (ถ้ามี)
      if (body.slipFileName || body.giftUrl || body.slipDataUrl) {
        slipsSheet.appendRow([
          orderId,
          now,
          customerEmail,
          sanitizeCell(body.paymentMethod || 'promptpay'),
          Number(body.total) || 0,
          slipStatus,
          sanitizeCell(body.slipFileName || ''),
          sanitizeCell(body.giftUrl || ''),
          '',
        ]);
      }

      return jsonResponse({ ok: true, orderId: orderId, createdAt: now });
    }

    if (action === 'submitPaymentSlip') {
      const slipsSheet = ss.getSheetByName(SHEET_PAYMENT_SLIPS);
      const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      const orderId = sanitizeCell(body.orderId || '-');
      const now = new Date().toISOString();
      const customerEmail = sanitizeCell(body.email || body.customerEmail || '');
      const paymentMethod = sanitizeCell(body.paymentMethod || 'bank');
      const amount = Number(body.amount) || 0;
      const slipStatus = sanitizeCell(body.slipStatus || 'รอตรวจสลิป');
      const slipFileName = sanitizeCell(body.slipFileName || '');
      const giftUrl = sanitizeCell(body.giftUrl || '');

      if (!slipFileName && !giftUrl) {
        return jsonResponse({ ok: false, error: 'กรุณาแนบไฟล์สลิปหรือลิงก์ซองของขวัญ' });
      }

      if (slipsSheet) {
        slipsSheet.appendRow([
          orderId,
          now,
          customerEmail,
          paymentMethod,
          amount,
          slipStatus,
          slipFileName,
          giftUrl,
          '',
        ]);
      }

      if (ordersSheet && String(orderId) && String(orderId) !== '-') {
        const rows = ordersSheet.getDataRange().getValues();
        for (let i = 1; i < rows.length; i++) {
          if (String(rows[i][0]) === String(orderId)) {
            ordersSheet.getRange(i + 1, 13).setValue(slipStatus);
            break;
          }
        }
      }

      logAudit('SLIP_SUBMITTED', 'ลูกค้าส่งหลักฐานการชำระเงิน ' + orderId + ' (' + paymentMethod + ')', 'OK');
      return jsonResponse({ ok: true, orderId: orderId, submittedAt: now, slipStatus: slipStatus });
    }

    if (action === 'loginOrRegister') {
      const custSheet = ss.getSheetByName(SHEET_CUSTOMERS);
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) return jsonResponse({ ok: false, error: 'Email is required' });

      const rows = custSheet.getDataRange().getValues();
      const now = new Date().toISOString();
      let foundRow = -1;

      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]).trim().toLowerCase() === email) {
          foundRow = i + 1;
          break;
        }
      }

      if (foundRow > 0) {
        custSheet.getRange(foundRow, 6).setValue(now);
        const existing = custSheet.getRange(foundRow, 1, 1, 6).getValues()[0];
        return jsonResponse({
          ok: true,
          user: { email: existing[0], name: existing[1], phone: existing[2], address: existing[3] },
        });
      }

      const safeName = sanitizeCell(body.name || email.split('@')[0]);
      custSheet.appendRow([sanitizeCell(email), safeName, '', '', now, now]);
      return jsonResponse({ ok: true, user: { email: email, name: safeName, phone: '', address: '' } });
    }

    if (action === 'seedProducts') {
      const prodSheet = ss.getSheetByName(SHEET_PRODUCTS);
      if (prodSheet.getLastRow() > 1) {
        return jsonResponse({ ok: true, seeded: false, message: 'Products already exist' });
      }
      const items = Array.isArray(body.products) ? body.products : [];
      items.forEach((p) => {
        prodSheet.appendRow([
          sanitizeCell(p.id),
          sanitizeCell(p.title),
          sanitizeCell(p.collection),
          sanitizeCell(p.collectionLabel),
          sanitizeCell(p.category),
          Number(p.price) || 0,
          Number(p.newestRank) || 99,
          sanitizeCell(p.badge),
          sanitizeCell(p.badgeType),
          sanitizeCell(p.image || ''),
          sanitizeCell(p.svgType || ''),
          sanitizeCell(p.excerpt),
          sanitizeCell(p.description),
          sanitizeCell(Array.isArray(p.variants) ? p.variants.join(', ') : (p.variants || 'Standard')),
          Number(p.stock) || 50,
          sanitizeCell(p.status || 'พร้อมส่ง'),
          sanitizeCell(p.statusNote || ''),
        ]);
      });
      return jsonResponse({ ok: true, seeded: true, count: items.length });
    }

    if (action === 'adminLogin') {
      const cache = CacheService.getScriptCache();
      const lockKey = 'admin_lockout';
      const failKey = 'admin_fail_count';

      if (cache.get(lockKey)) {
        logAudit('ADMIN_LOGIN_BLOCKED', 'บัญชีถูกล็อกชั่วคราว', 'BLOCKED');
        return jsonResponse({ ok: false, error: 'ใส่รหัสผ่านผิดเกินกำหนด ระบบล็อกชั่วคราว 15 นาที' });
      }

      const props = PropertiesService.getScriptProperties();
      const salt = props.getProperty('ADMIN_SALT');
      const storedHash = props.getProperty('ADMIN_HASH');

      if (!salt || !storedHash) {
        return jsonResponse({ ok: false, error: 'กรุณารันฟังก์ชัน initOnce() ใน Apps Script ก่อน' });
      }

      const inputHash = sha256Hex(salt + ':' + String(body.password || ''));
      if (!constantTimeEqual(inputHash, storedHash)) {
        const fails = Number(cache.get(failKey) || 0) + 1;
        cache.put(failKey, String(fails), LOCKOUT_SECONDS);
        if (fails >= MAX_LOGIN_ATTEMPTS) {
          cache.put(lockKey, '1', LOCKOUT_SECONDS);
          logAudit('ADMIN_LOCKOUT', 'ใส่รหัสผิดครบ 5 ครั้ง ล็อก 15 นาที', 'ALERT');
          return jsonResponse({ ok: false, error: 'ใส่รหัสผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 15 นาที' });
        }
        logAudit('ADMIN_LOGIN_FAIL', 'รหัสผ่านไม่ถูกต้อง', 'FAIL');
        return jsonResponse({ ok: false, error: 'รหัสผ่านไม่ถูกต้อง (เหลือโอกาส ' + (MAX_LOGIN_ATTEMPTS - fails) + ' ครั้ง)' });
      }

      cache.remove(failKey);
      const token = createAdminToken();
      logAudit('ADMIN_LOGIN_OK', 'เข้าสู่ระบบแอดมินสำเร็จ', 'OK');
      return jsonResponse({ ok: true, token: token, expiresInMs: TOKEN_TTL_MS });
    }

    if (!isAdminAuthorized(body)) {
      logAudit('UNAUTHORIZED_ADMIN_CALL', 'พยายามเรียก ' + action + ' โดยไม่มีสิทธิ์', 'BLOCKED');
      return jsonResponse({ ok: false, error: 'Unauthorized: Token ไม่ถูกต้องหรือหมดอายุ' });
    }

    if (action === 'sendDeliveryEmail') {
      const to = String(body.to || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return jsonResponse({ ok: false, error: 'อีเมลผู้รับไม่ถูกต้อง' });
      }

      const rawOrderId = String(body.orderId || '-').trim();
      const orderId = sanitizeCell(rawOrderId);
      const status = sanitizeCell(body.status || 'สินค้าส่งแล้ว');
      const customerName = sanitizeCell(body.customerName || 'ลูกค้าคนสำคัญ');
      const trackingOrLink = String(body.trackingOrLink || '').trim();
      const customNote = String(body.note || '').trim();
      const itemsSummary = Array.isArray(body.items) && body.items.length > 0
        ? body.items.map((it) => (it.title || it.productTitle || 'สินค้า') + ' x ' + (Number(it.qty) || 1)).join(', ')
        : String(body.itemsText || '-');

      const subject = String(body.subject || ('[ANOTHER TALES Store] แจ้งอัปเดตสถานะ ' + rawOrderId + ' — ' + status));
      const isHttpLink = /^https?:\/\//i.test(trackingOrLink);
      const trackingHtml = isHttpLink
        ? '<a href="' + escapeHtmlStr(trackingOrLink) + '" style="color:#f0cf7b;text-decoration:underline;">' + escapeHtmlStr(trackingOrLink) + '</a>'
        : '<span style="color:#f0cf7b;">' + escapeHtmlStr(trackingOrLink) + '</span>';

      const htmlBody =
        '<div style="font-family:sans-serif;background:#0d0d11;color:#f3efe6;padding:24px;border-radius:12px;border:1px solid #d4af37;max-width:600px;margin:auto;">' +
        '<h2 style="color:#f0cf7b;margin:0 0 8px;">ANOTHER TALES — Official Store</h2>' +
        '<p style="color:#a6a2ad;margin:0 0 18px;">แจ้งอัปเดตสถานะคำสั่งซื้อและการจัดส่งสินค้า</p>' +
        '<div style="background:#15151c;padding:16px;border-radius:10px;border:1px solid rgba(212,175,55,0.28);margin-bottom:16px;">' +
        '<p style="margin:4px 0;"><strong>เรียนคุณ:</strong> ' + escapeHtmlStr(customerName) + '</p>' +
        '<p style="margin:4px 0;"><strong>หมายเลขคำสั่งซื้อ:</strong> ' + escapeHtmlStr(rawOrderId) + '</p>' +
        '<p style="margin:4px 0;"><strong>สถานะล่าสุด:</strong> <span style="color:#6ee7a0;font-weight:bold;">' + escapeHtmlStr(status) + '</span></p>' +
        '<p style="margin:4px 0;"><strong>รายการสินค้า:</strong> ' + escapeHtmlStr(itemsSummary) + '</p>' +
        (trackingOrLink ? '<p style="margin:8px 0;"><strong>ลิงก์รับสินค้า / รหัสพัสดุ:</strong> ' + trackingHtml + '</p>' : '') +
        (customNote ? '<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);"><strong>ข้อความจากร้านค้า:</strong><br>' + escapeHtmlStr(customNote) + '</div>' : '') +
        '</div>' +
        '<p style="font-size:13px;color:#a6a2ad;">หากมีข้อสงสัยหรือต้องการความช่วยเหลือ สามารถติดต่อทีมงานได้ทาง Discord: <a href="https://discord.gg/xdbUvJxaX" style="color:#f0cf7b;">https://discord.gg/xdbUvJxaX</a></p>' +
        '</div>';

      const nowIso = new Date().toISOString();
      const emailSheet = ss.getSheetByName(SHEET_EMAILS);

      try {
        MailApp.sendEmail({
          to: to,
          subject: subject,
          htmlBody: htmlBody,
          name: 'ANOTHER TALES Studio Store',
        });

        const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
        if (ordersSheet && rawOrderId && rawOrderId !== '-') {
          ensureSheetHeaders(ordersSheet, ORDER_HEADERS);
          const orderRows = ordersSheet.getDataRange().getValues();
          for (let i = 1; i < orderRows.length; i++) {
            if (String(orderRows[i][0]) === rawOrderId) {
              ordersSheet.getRange(i + 1, 12).setValue(status);
              if (trackingOrLink) ordersSheet.getRange(i + 1, 14).setValue(sanitizeCell(trackingOrLink));
              if (customNote) ordersSheet.getRange(i + 1, 15).setValue(sanitizeCell(customNote));
              break;
            }
          }
        }

        if (emailSheet) {
          emailSheet.appendRow([nowIso, orderId, sanitizeCell(to), status, sanitizeCell(subject), sanitizeCell(trackingOrLink), sanitizeCell(customNote), 'SENT']);
        }
        logAudit('EMAIL_NOTIFY_SENT', 'ส่งอีเมลแจ้งสถานะ ' + rawOrderId + ' -> ' + to + ' (' + status + ')', 'OK');
        return jsonResponse({ ok: true, sentAt: nowIso, recipient: to });
      } catch (mailErr) {
        if (emailSheet) {
          emailSheet.appendRow([nowIso, orderId, sanitizeCell(to), status, sanitizeCell(subject), sanitizeCell(trackingOrLink), sanitizeCell(customNote), sanitizeCell('ERROR: ' + mailErr.message)]);
        }
        logAudit('EMAIL_NOTIFY_FAIL', 'ส่งอีเมลไม่สำเร็จ ' + rawOrderId + ': ' + mailErr.message, 'FAIL');
        return jsonResponse({ ok: false, error: 'ส่งอีเมลไม่สำเร็จ: ' + mailErr.message });
      }
    }

    if (action === 'adminDashboard') {
      return jsonResponse({
        ok: true,
        orders: sheetToObjects(ss.getSheetByName(SHEET_ORDERS)).map(formatOrderRow).reverse(),
        products: sheetToObjects(ss.getSheetByName(SHEET_PRODUCTS)).map(formatProductRow),
        categories: sheetToObjects(ss.getSheetByName(SHEET_CATEGORIES)),
        team: sheetToObjects(ss.getSheetByName(SHEET_TEAM)),
        paymentSlips: sheetToObjects(ss.getSheetByName(SHEET_PAYMENT_SLIPS)).reverse(),
        emailNotifications: sheetToObjects(ss.getSheetByName(SHEET_EMAILS)).slice(-30).reverse(),
        auditLogs: sheetToObjects(ss.getSheetByName(SHEET_AUDIT)).slice(-30).reverse(),
      });
    }

    if (action === 'adminUpdateSlipStatus') {
      const targetId = String(body.orderId || '').trim();
      if (!targetId) return jsonResponse({ ok: false, error: 'ต้องระบุ orderId' });
      const newSlipStatus = sanitizeCell(body.slipStatus || (body.approved ? 'สลิปถูกต้อง ✓' : 'สลิปไม่ผ่าน ✕'));
      const newOrderStatus = body.status ? sanitizeCell(body.status) : (body.approved ? 'กำลังจัดส่ง' : '');
      const nowIso = new Date().toISOString();

      const ordersSheet = ss.getSheetByName(SHEET_ORDERS);
      if (ordersSheet) {
        const orderRows = ordersSheet.getDataRange().getValues();
        for (let i = 1; i < orderRows.length; i++) {
          if (String(orderRows[i][0]) === targetId) {
            ordersSheet.getRange(i + 1, 13).setValue(newSlipStatus);
            if (newOrderStatus) ordersSheet.getRange(i + 1, 12).setValue(newOrderStatus);
            break;
          }
        }
      }

      const slipsSheet = ss.getSheetByName(SHEET_PAYMENT_SLIPS);
      let updatedSlipRow = false;
      if (slipsSheet) {
        const slipRows = slipsSheet.getDataRange().getValues();
        for (let i = slipRows.length - 1; i >= 1; i--) {
          if (String(slipRows[i][0]) === targetId) {
            slipsSheet.getRange(i + 1, 6).setValue(newSlipStatus);
            slipsSheet.getRange(i + 1, 9).setValue(nowIso);
            updatedSlipRow = true;
            break;
          }
        }
        if (!updatedSlipRow) {
          slipsSheet.appendRow([
            sanitizeCell(targetId),
            nowIso,
            sanitizeCell(body.email || ''),
            sanitizeCell(body.paymentMethod || 'promptpay'),
            Number(body.amount) || 0,
            newSlipStatus,
            sanitizeCell(body.slipFileName || ''),
            sanitizeCell(body.giftUrl || ''),
            nowIso,
          ]);
        }
      }

      logAudit(body.approved ? 'SLIP_APPROVED' : 'SLIP_REJECTED', targetId + ' -> ' + newSlipStatus, body.approved ? 'OK' : 'ALERT');
      return jsonResponse({ ok: true, orderId: targetId, slipStatus: newSlipStatus, verifiedAt: nowIso });
    }

    if (action === 'adminSaveCategories') {
      const list = Array.isArray(body.categories) ? body.categories : [];
      const products = sheetToObjects(ss.getSheetByName(SHEET_PRODUCTS));
      const sheet = ss.getSheetByName(SHEET_CATEGORIES);
      if (sheet) {
        const lastRow = sheet.getLastRow();
        if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, Math.max(5, sheet.getLastColumn())).clearContent();
        if (list.length > 0) {
          const rows = list.map((c) => {
            const cnt = (c.id === 'all' || c.group === 'all')
              ? products.length
              : products.filter((p) => p.collection === c.id || p.category === c.id).length;
            return [sanitizeCell(c.id), sanitizeCell(c.title), sanitizeCell(c.icon || '✦'), sanitizeCell(c.description || ''), cnt];
          });
          sheet.getRange(2, 1, rows.length, 5).setValues(rows);
        }
      }
      logAudit('CATEGORY_SYNC', 'ซิงค์หมวดหมู่ ' + list.length + ' รายการลง Google Sheets', 'OK');
      return jsonResponse({ ok: true, count: list.length });
    }

    if (action === 'adminSaveTeam') {
      const list = filterTeamRowsGs(Array.isArray(body.team) ? body.team : []);
      const sheet = ss.getSheetByName(SHEET_TEAM);
      if (sheet) {
        ensureSheetHeaders(sheet, TEAM_HEADERS);
        const lastRow = sheet.getLastRow();
        if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, TEAM_HEADERS.length).clearContent();
        if (list.length > 0) {
          const rows = list.map((m) => [
            sanitizeCell(m.name),
            sanitizeCell(m.subscribers),
            sanitizeCell(m.url),
            sanitizeCell(m.initials),
            sanitizeCell(m.role || ''),
            sanitizeCell(m.avatarImage || ''),
            sanitizeCell(m.secondaryUrl || ''),
          ]);
          sheet.getRange(2, 1, rows.length, TEAM_HEADERS.length).setValues(rows);
        }
      }
      logAudit('TEAM_SYNC', 'ซิงค์ทีมงาน ' + list.length + ' รายการลง Google Sheets', 'OK');
      return jsonResponse({ ok: true, count: list.length });
    }

    if (action === 'adminUpdateOrderStatus') {
      const sheet = ss.getSheetByName(SHEET_ORDERS);
      ensureSheetHeaders(sheet, ORDER_HEADERS);
      const rows = sheet.getDataRange().getValues();
      const targetId = String(body.orderId || '');
      const newStatus = sanitizeCell(body.status || 'รอดำเนินการ');
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === targetId) {
          if (body.status) sheet.getRange(i + 1, 12).setValue(newStatus);
          if (body.slipStatus) sheet.getRange(i + 1, 13).setValue(sanitizeCell(body.slipStatus));
          if (body.trackingCode !== undefined) sheet.getRange(i + 1, 14).setValue(sanitizeCell(body.trackingCode));
          if (body.deliveryNote !== undefined) sheet.getRange(i + 1, 15).setValue(sanitizeCell(body.deliveryNote));
          logAudit('ORDER_STATUS', 'อัปเดต ' + targetId + ' -> ' + (body.status || 'tracking'), 'OK');
          return jsonResponse({ ok: true });
        }
      }
      return jsonResponse({ ok: false, error: 'ไม่พบคำสั่งซื้อ' });
    }

    if (action === 'adminDeleteOrder') {
      const sheet = ss.getSheetByName(SHEET_ORDERS);
      const rows = sheet.getDataRange().getValues();
      const targetId = String(body.orderId || '');
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === targetId) {
          sheet.deleteRow(i + 1);
          logAudit('ORDER_DELETE', 'ลบคำสั่งซื้อ ' + targetId, 'OK');
          return jsonResponse({ ok: true });
        }
      }
      return jsonResponse({ ok: false, error: 'ไม่พบคำสั่งซื้อ' });
    }

    if (action === 'adminSaveProduct') {
      const p = body.product || {};
      const sheet = ss.getSheetByName(SHEET_PRODUCTS);
      ensureSheetHeaders(sheet, PRODUCT_HEADERS);
      const rows = sheet.getDataRange().getValues();
      const stockNum = p.stock === '' || p.stock == null ? 0 : Number(p.stock);
      const rowData = [
        sanitizeCell(p.id),
        sanitizeCell(p.title),
        sanitizeCell(p.collection || 'another-company'),
        sanitizeCell(p.collectionLabel || 'Another Company'),
        sanitizeCell(p.category || 'collectibles'),
        Number(p.price) || 0,
        Number(p.newestRank) || 1,
        sanitizeCell(p.badge || 'NEW'),
        sanitizeCell(p.badgeType || 'crimson'),
        sanitizeCell(p.image || ''),
        sanitizeCell(p.svgType || 'standee'),
        sanitizeCell(p.excerpt || ''),
        sanitizeCell(p.description || ''),
        sanitizeCell(Array.isArray(p.variants) ? p.variants.join(', ') : (p.variants || 'Standard')),
        Number.isNaN(stockNum) ? 0 : stockNum,
        sanitizeCell(p.status || (stockNum > 0 ? 'พร้อมส่ง' : 'สินค้าหมด')),
        sanitizeCell(p.statusNote || ''),
      ];

      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(p.id)) {
          sheet.getRange(i + 1, 1, 1, rowData.length).setValues([rowData]);
          logAudit('PRODUCT_UPDATE', 'แก้ไขสินค้า ' + p.id, 'OK');
          return jsonResponse({ ok: true, updated: true });
        }
      }
      sheet.appendRow(rowData);
      logAudit('PRODUCT_CREATE', 'เพิ่มสินค้าใหม่ ' + p.id, 'OK');
      return jsonResponse({ ok: true, created: true });
    }

    if (action === 'adminDeleteProduct') {
      const sheet = ss.getSheetByName(SHEET_PRODUCTS);
      const rows = sheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(body.productId)) {
          sheet.deleteRow(i + 1);
          logAudit('PRODUCT_DELETE', 'ลบสินค้า ' + body.productId, 'OK');
          return jsonResponse({ ok: true });
        }
      }
      return jsonResponse({ ok: false, error: 'ไม่พบสินค้า' });
    }

    if (action === 'adminSaveSiteConfig') {
      const cfg = body.config || {};
      const sheet = ss.getSheetByName(SHEET_SITE_CONFIG);
      sheet.clearContents();
      sheet.appendRow(['key', 'value']);
      sheet.getRange(1, 1, 1, 2).setFontWeight('bold');
      sheet.setFrozenRows(1);
      Object.keys(cfg).forEach((k) => {
        sheet.appendRow([sanitizeCell(k), sanitizeCell(cfg[k])]);
      });
      logAudit('CMS_UPDATE', 'อัปเดต SiteConfig ใน Google Sheets', 'OK');
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message });
  }
}

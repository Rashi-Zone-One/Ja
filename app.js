let FREE_SHIPPING_THRESHOLD = 1500;
let SHIPPING_FEE = 50;
const DEFAULT_COUPONS = [
  { code: 'ANOTHER10', type: 'percent', value: 10, minSubtotal: 0, expiresAt: '2027-12-31', active: true },
  { code: 'CRIMSON100', type: 'fixed', value: 100, minSubtotal: 800, expiresAt: '2027-12-31', active: true },
];

function getValidCoupon(code) {
  const list = JSON.parse(localStorage.getItem('another_tales_coupons') || 'null') || DEFAULT_COUPONS;
  const found = list.find((c) => String(c.code).toUpperCase() === String(code).toUpperCase());
  if (!found) return { ok: false, reason: 'ไม่พบโค้ดส่วนลดนี้' };
  if (found.active === false) return { ok: false, reason: `โค้ด ${found.code} ถูกปิดใช้งานชั่วคราว` };
  const today = new Date().toISOString().slice(0, 10);
  if (found.expiresAt && found.expiresAt < today) {
    return { ok: false, reason: `โค้ด ${found.code} หมดอายุแล้ว (หมดเขต ${found.expiresAt})` };
  }
  return { ok: true, coupon: found };
}
const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbxr6bFpI6S69h6b8F6M4g4NrsLt2yeupi0dcdnPtoOYwFZTeojxyr0yza6c_Ce4SAM2kw/exec';

const STORAGE_KEYS = {
  cart: 'another_tales_cart',
  sheetsUrl: 'another_tales_sheets_url',
  user: 'another_tales_user',
  orders: 'another_tales_orders',
};

const DEFAULT_CATEGORIES = [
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

let pendingOpenItemId = new URLSearchParams(window.location.search).get('item') || '';

function tryOpenPendingProductModal() {
  if (!pendingOpenItemId || typeof openProductModal !== 'function') return;
  const found = Array.isArray(PRODUCTS) && PRODUCTS.find((p) => p.id === pendingOpenItemId);
  if (found) {
    const idToOpen = pendingOpenItemId;
    pendingOpenItemId = '';
    openProductModal(idToOpen);
  }
}

const CAT_BANNER_FALLBACKS = Object.fromEntries(
  DEFAULT_CATEGORIES.map((c) => [c.id, { bannerImage: c.bannerImage, notice: c.notice }])
);

function enrichCategoryMeta(cat) {
  if (!cat) return null;
  const fallback = CAT_BANNER_FALLBACKS[cat.id] || {};
  return {
    ...cat,
    bannerImage: cat.bannerImage || cat.image || fallback.bannerImage || 'assets/hero-banner.jpg',
    notice: cat.notice || fallback.notice || 'กรุณาอ่านรายละเอียดสินค้า เงื่อนไขการจัดส่ง และตัวเลือกสินค้าก่อนทำรายการทุกครั้ง หากมีข้อสงสัยติดต่อทีมงานทาง Discord',
  };
}

const RETIRED_CATEGORY_IDS = new Set(['apparel', 'collectibles', 'digital']);
const CORE_CATEGORY_IDS = new Set(['minecraft-skin', 'emoji', 'figure', 'artwork']);

function getCategoryTitle(catId) {
  const stored = JSON.parse(localStorage.getItem('another_tales_categories') || 'null');
  const cats = Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_CATEGORIES;
  const found = cats.find((c) => c.id === catId) || DEFAULT_CATEGORIES.find((c) => c.id === catId);
  return found ? found.title : catId;
}

function migrateLegacyCategories(list) {
  if (!Array.isArray(list) || list.length === 0) return DEFAULT_CATEGORIES.map(enrichCategoryMeta);
  const hasAnyCore = list.some((c) => CORE_CATEGORY_IDS.has(c.id));
  const categoryItems = list.filter((c) => {
    const grp = c.group || (c.id === 'all' ? 'all' : (c.id === 'another-company' || c.id === 'guildgate' ? 'collection' : 'category'));
    return grp === 'category';
  });
  const onlyRetired = categoryItems.length > 0 && categoryItems.every((c) => RETIRED_CATEGORY_IDS.has(c.id));
  if (!hasAnyCore && onlyRetired) {
    const nonRetired = list.filter((c) => !RETIRED_CATEGORY_IDS.has(c.id));
    return [...nonRetired, ...DEFAULT_CATEGORIES.filter((c) => CORE_CATEGORY_IDS.has(c.id))].map(enrichCategoryMeta);
  }
  return list.map(enrichCategoryMeta);
}

function isPureLegacyStarterCatalog(list) {
  if (!Array.isArray(list) || list.length === 0) return false;
  const hasAnyCore = list.some((p) => CORE_CATEGORY_IDS.has(p.category));
  const allRetired = list.every((p) => RETIRED_CATEGORY_IDS.has(p.category));
  return !hasAnyCore && allRetired;
}

const DEFAULT_PRODUCTS = [
  {
    id: 'ac-skin-pack',
    title: 'Another Company — Minecraft Skin Pack (Ch.1–6)',
    collection: 'another-company',
    collectionLabel: 'Another Company',
    category: 'minecraft-skin',
    price: 290,
    newestRank: 1,
    badge: 'BESTSELLER',
    badgeType: 'crimson',
    image: 'assets/product-skin.jpg',
    svgType: 'skinpack',
    excerpt: 'ชุดสกินตัวละคร Another Company 6 แบบความละเอียด HD สำหรับ Roleplay & คัตซีน',
    description:
      'ชุดสกิน Minecraft ความละเอียด HD ครบ 6 ตัวละครจากคัตซีน Another Company (ดอนกิโฆเต้, ออริเอล, โรเดียน และทีมตัวละครหลัก)\n• รองรับทั้ง Java Edition และ Bedrock Edition (.png)\n• พร้อมคู่มือการติดตั้งและไฟล์ตัวอย่างโพสท่า',
    variants: ['Java + Bedrock Pack', 'HD 128×128 Pack'],
    stock: 999,
  },
  {
    id: 'ac-emoji-pack',
    title: 'Another Company — Chibi Emoji Pack (24 ลาย)',
    collection: 'another-company',
    collectionLabel: 'Another Company',
    category: 'emoji',
    price: 190,
    newestRank: 2,
    badge: 'NEW CH.6',
    badgeType: 'crimson',
    image: 'assets/product-emoji.jpg',
    svgType: 'emoji',
    excerpt: 'ชุดอิโมจิและรีแอ็กชันจิบิ 24 ลาย สำหรับ Discord, YouTube Member และไลฟ์สตรีม',
    description:
      'แพ็กอิโมจิตัวละครจิบิจาก Another Company รวมอารมณ์ตลก ตกใจ ไฟลุก และมีมประจำบท 24 ลาย\n• ไฟล์ PNG พื้นหลังโปร่งใสหลายขนาด (128px / 256px / 512px)\n• นำไปใช้ในเซิร์ฟเวอร์ Discord หรือสตรีมได้ทันที',
    variants: ['24 Emoji Pack (PNG)', 'Static + Animated GIF'],
    stock: 999,
  },
  {
    id: 'ac-figure-don',
    title: 'Don Quixote & Dante — Collector Figure (Ch.6)',
    collection: 'another-company',
    collectionLabel: 'Another Company',
    category: 'figure',
    price: 1590,
    newestRank: 3,
    badge: 'LIMITED DROP',
    badgeType: 'crimson',
    image: 'assets/product-figure.jpg',
    svgType: 'figure',
    excerpt: 'ฟิกเกอร์สะสมดอนกิโฆเต้ใต้แสงจันทร์สีเลือด ฐานนาฬิกาเพลิง ความสูง 18 ซม.',
    description:
      'ฟิกเกอร์ลงสีสำเร็จพร้อมฐานดีไซน์นาฬิกาเพลิง Crimson Clockwork สูง 18 ซม. แรงบันดาลใจจากคัตซีนบทที่ 6 นามของข้าคือดอนกิโฆเต้\n• วัสดุเรซิน/PVC เกรดสะสม พร้อมกล่องพิมพ์ลายทอง',
    variants: ['Standard 18cm', 'Deluxe LED Base'],
    stock: 20,
  },
  {
    id: 'ac-artwork-crimson',
    title: 'Another Company: Blood Moon — Art Print & 4K',
    collection: 'another-company',
    collectionLabel: 'Another Company',
    category: 'artwork',
    price: 450,
    newestRank: 4,
    badge: 'ORIGINAL ART',
    badgeType: 'crimson',
    image: 'assets/product-artwork.jpg',
    svgType: 'artwork',
    excerpt: 'ภาพวาดดิจิทัลออริจินัลฉากพระจันทร์สีเลือด & หอนาฬิกา ความละเอียด 4K + ภาพพิมพ์ A3',
    description:
      'ผลงานภาพวาด Fanart & Key Visual ประจำซีซัน Another Company บทที่ 1–6\n• รับไฟล์ดิจิทัลความละเอียด 4K (ไม่มีลายน้ำ) หรือชุดพร้อมภาพพิมพ์อาร์ตการ์ด A3 300gsm',
    variants: ['Digital 4K File', 'A3 Art Print + 4K File'],
    stock: 45,
  },
  {
    id: 'gg-skin-pack',
    title: 'GuildGate — Mage Guilds Skin Collection',
    collection: 'guildgate',
    collectionLabel: 'GuildGate',
    category: 'minecraft-skin',
    price: 320,
    newestRank: 5,
    badge: 'SEASON I',
    badgeType: 'neon',
    svgType: 'skinpack2',
    excerpt: 'ชุดสกินจอมเวทย์ทั้ง 5 กิลด์ แนวแฟนตาซีนีออนจากโปรเจกต์ GuildGate',
    description:
      'สกินตัวละครชุดจอมเวทย์ 5 กิลด์ในจักรวาล GuildGate SS1 ดีไซน์ผ้าคลุมเวทมนตร์และตราประจำกิลด์\n• ไฟล์ .png พร้อมสลับใช้งานได้ทั้ง Java & Bedrock Edition',
    variants: ['5 Guilds Full Set', 'Custom Color Variant'],
    stock: 999,
  },
  {
    id: 'gg-emoji-pack',
    title: 'GuildGate — Neon Chibi Emoji Set (18 ลาย)',
    collection: 'guildgate',
    collectionLabel: 'GuildGate',
    category: 'emoji',
    price: 160,
    newestRank: 6,
    badge: 'DIGITAL',
    badgeType: 'neon',
    svgType: 'emojiNeon',
    excerpt: 'เซ็ตอิโมจิจอมเวทย์และสัตว์อัญเชิญโทนสีฟ้า Cyan–ชมพู Neon จาก GuildGate',
    description:
      'อิโมจิลายเส้นน่ารักคมชัด 18 ลาย ธีม 5 กิลด์จอมเวทย์แห่ง GuildGate พร้อมเวอร์ชันมีแสง Glow ใช้แต่งห้องแชท Discord และ OBS Overlay',
    variants: ['18 Neon Emoji Pack', 'Stream Chat Bundle'],
    stock: 999,
  },
  {
    id: 'gg-figure-mage',
    title: 'GuildGate Portal Guardian — Display Figure',
    collection: 'guildgate',
    collectionLabel: 'GuildGate',
    category: 'figure',
    price: 1390,
    newestRank: 7,
    badge: 'PRE-ORDER',
    badgeType: 'neon',
    svgType: 'figureNeon',
    excerpt: 'ฟิกเกอร์ผู้พิทักษ์ประตูมิติแห่ง GuildGate โทนสีฟ้า-ม่วง เอฟเฟกต์โปร่งแสง 16 ซม.',
    description:
      'ฟิกเกอร์ตัวละครกิลด์จอมเวทย์ยืนบนแท่นประตูมิติ GuildGate เอฟเฟกต์ออร่าโปร่งแสง ความสูง 16 ซม. สำหรับตั้งโชว์คู่คอลเลกชัน Another Tales',
    variants: ['Standard 16cm', 'Collector Edition'],
    stock: 15,
  },
  {
    id: 'gg-artwork-commission',
    title: 'GuildGate & Team OC — Portrait Commission',
    collection: 'guildgate',
    collectionLabel: 'GuildGate',
    category: 'artwork',
    price: 690,
    newestRank: 8,
    badge: 'COMMISSION',
    badgeType: 'neon',
    svgType: 'artwork2',
    excerpt: 'บริการภาพวาดตัวละครสไตล์ Another Tales Full-Color ระดับปกคลิป & แฟนอาร์ต OC',
    description:
      'สั่งวาดภาพตัวละคร OC / สกิน Minecraft ในสไตล์อนิเมะกึ่งดาร์กแฟนตาซีแบบจัดเต็มแสงเงา สำหรับทำปกคลิป YouTube, โปรไฟล์ หรือสะสม',
    variants: ['Bust-Up Full Color', 'Half-Body + BG Scene'],
    stock: 30,
  },
];

function getProductSvg(type) {
  const templates = {
    skinpack: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="400" fill="#121018"/>
        <rect x="95" y="75" width="210" height="210" rx="18" fill="#1c1520" stroke="#d4af37" stroke-width="2"/>
        <rect x="152" y="108" width="96" height="96" rx="8" fill="#9e1b2a" stroke="#f0cf7b" stroke-width="2"/>
        <rect x="172" y="138" width="16" height="16" fill="#fff3d1"/>
        <rect x="212" y="138" width="16" height="16" fill="#fff3d1"/>
        <rect x="180" y="172" width="40" height="8" fill="#d4af37"/>
        <rect x="135" y="214" width="130" height="52" rx="8" fill="#281620" stroke="#9e1b2a" stroke-width="2"/>
        <text x="200" y="335" text-anchor="middle" fill="#f0cf7b" font-family="Cinzel, serif" font-size="16" letter-spacing="2">HD SKIN PACK</text>
        <text x="200" y="360" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">JAVA &amp; BEDROCK</text>
      </svg>`,
    skinpack2: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="ggSkinGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#00e5ff"/>
            <stop offset="100%" stop-color="#ff2a85"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="#0d131d"/>
        <rect x="92" y="68" width="216" height="216" rx="18" fill="#131c2e" stroke="url(#ggSkinGrad)" stroke-width="2.5"/>
        <rect x="152" y="98" width="96" height="96" rx="8" fill="#192a45" stroke="#00e5ff" stroke-width="2"/>
        <rect x="170" y="130" width="18" height="14" fill="#00e5ff"/>
        <rect x="212" y="130" width="18" height="14" fill="#ff2a85"/>
        <rect x="176" y="164" width="48" height="8" fill="#f0cf7b"/>
        <path d="M134 208 H266 L280 264 H120 Z" fill="#1b2238" stroke="url(#ggSkinGrad)" stroke-width="2"/>
        <text x="200" y="334" text-anchor="middle" fill="#00e5ff" font-family="Cinzel, serif" font-size="15" letter-spacing="2">5 MAGE GUILDS SKINS</text>
        <text x="200" y="358" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">GUILDGATE EDITION</text>
      </svg>`,
    emoji: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="400" fill="#141118"/>
        <circle cx="140" cy="145" r="46" fill="#28141e" stroke="#d4af37" stroke-width="2.5"/>
        <circle cx="124" cy="138" r="5" fill="#fff3d1"/><circle cx="156" cy="138" r="5" fill="#fff3d1"/>
        <path d="M126 158 Q140 172 154 158" fill="none" stroke="#ff6b7d" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="260" cy="145" r="46" fill="#28141e" stroke="#d4af37" stroke-width="2.5"/>
        <path d="M240 138 L250 143 L240 148 M280 138 L270 143 L280 148" fill="none" stroke="#f0cf7b" stroke-width="3" stroke-linecap="round"/>
        <path d="M248 162 Q260 170 272 162" fill="none" stroke="#fff3d1" stroke-width="3" stroke-linecap="round"/>
        <circle cx="200" cy="242" r="46" fill="#9e1b2a" stroke="#f0cf7b" stroke-width="2.5"/>
        <circle cx="184" cy="235" r="5" fill="#fff3d1"/><circle cx="216" cy="235" r="5" fill="#fff3d1"/>
        <path d="M185 254 Q200 270 215 254" fill="none" stroke="#f0cf7b" stroke-width="3.5" stroke-linecap="round"/>
        <text x="200" y="338" text-anchor="middle" fill="#f0cf7b" font-family="Cinzel, serif" font-size="16" letter-spacing="2">CHIBI EMOJI PACK</text>
        <text x="200" y="362" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">DISCORD &amp; STREAM</text>
      </svg>`,
    emojiNeon: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="emoNeon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#00e5ff"/>
            <stop offset="100%" stop-color="#ff2a85"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="#0d131d"/>
        <rect x="75" y="72" width="250" height="220" rx="22" fill="#131b2b" stroke="url(#emoNeon)" stroke-width="2.5"/>
        <circle cx="145" cy="148" r="38" fill="#1b2740" stroke="#00e5ff" stroke-width="2"/>
        <circle cx="133" cy="142" r="4.5" fill="#00e5ff"/><circle cx="157" cy="142" r="4.5" fill="#00e5ff"/>
        <path d="M133 158 Q145 170 157 158" fill="none" stroke="#ff2a85" stroke-width="3" stroke-linecap="round"/>
        <circle cx="255" cy="148" r="38" fill="#1b2740" stroke="#ff2a85" stroke-width="2"/>
        <text x="255" y="156" text-anchor="middle" fill="#ff2a85" font-size="26">✦</text>
        <circle cx="200" cy="230" r="38" fill="#1b2740" stroke="#f0cf7b" stroke-width="2"/>
        <path d="M186 226 Q200 242 214 226" fill="none" stroke="#00e5ff" stroke-width="3.5" stroke-linecap="round"/>
        <text x="200" y="336" text-anchor="middle" fill="#00e5ff" font-family="Cinzel, serif" font-size="15" letter-spacing="2">NEON EMOJI SET</text>
        <text x="200" y="360" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">TRANSPARENT PNG</text>
      </svg>`,
    figure: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="figGlow" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stop-color="#9e1b2a" stop-opacity="0.75"/>
            <stop offset="100%" stop-color="#0d0d11"/>
          </radialGradient>
        </defs>
        <rect width="400" height="400" fill="url(#figGlow)"/>
        <circle cx="200" cy="145" r="78" fill="#5e0e18" stroke="#d4af37" stroke-width="2.5"/>
        <path d="M216 86a62 62 0 1 0 45 96 52 52 0 1 1-45-96z" fill="#d4af37"/>
        <rect x="165" y="135" width="70" height="145" rx="14" fill="#181822" stroke="#d4af37" stroke-width="2"/>
        <path d="M180 185h40M200 165v40" stroke="#ff4d63" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="200" cy="308" rx="95" ry="20" fill="#1b1216" stroke="#d4af37" stroke-width="2"/>
        <text x="200" y="358" text-anchor="middle" fill="#f0cf7b" font-family="Cinzel, serif" font-size="16" letter-spacing="3">COLLECTOR FIGURE</text>
      </svg>`,
    figureNeon: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="figGate" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#00e5ff"/>
            <stop offset="100%" stop-color="#ff2a85"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="#0d131d"/>
        <path d="M115 290 V155 A85 85 0 0 1 285 155 V290" fill="none" stroke="url(#figGate)" stroke-width="8"/>
        <circle cx="200" cy="155" r="24" fill="#1e2a44" stroke="#00e5ff" stroke-width="2"/>
        <path d="M168 275 L182 184 H218 L232 275 Z" fill="#231c3d" stroke="#ff2a85" stroke-width="2"/>
        <ellipse cx="200" cy="296" rx="92" ry="18" fill="#162033" stroke="#00e5ff" stroke-width="2"/>
        <text x="200" y="346" text-anchor="middle" fill="#00e5ff" font-family="Cinzel, serif" font-size="15" letter-spacing="2">PORTAL GUARDIAN</text>
        <text x="200" y="368" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">DISPLAY FIGURE 16CM</text>
      </svg>`,
    artwork: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="400" fill="#111016"/>
        <rect x="92" y="54" width="216" height="252" rx="10" fill="#1b1520" stroke="#d4af37" stroke-width="3"/>
        <rect x="112" y="74" width="176" height="212" fill="#2a0f18"/>
        <circle cx="200" cy="148" r="48" fill="#9e1b2a"/>
        <path d="M210 112a36 36 0 1 0 26 56 30 30 0 1 1-26-56z" fill="#f0cf7b"/>
        <path d="M112 248 L168 192 L212 232 L252 198 L288 248 V286 H112 Z" fill="#0e0c12"/>
        <text x="200" y="344" text-anchor="middle" fill="#f0cf7b" font-family="Cinzel, serif" font-size="15" letter-spacing="2">ORIGINAL ART PRINT</text>
        <text x="200" y="366" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">4K &amp; A3 COLLECTOR</text>
      </svg>`,
    artwork2: `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="artNeon" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#00e5ff"/>
            <stop offset="100%" stop-color="#ff2a85"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="#0d131d"/>
        <rect x="88" y="58" width="224" height="244" rx="12" fill="#141a29" stroke="url(#artNeon)" stroke-width="3"/>
        <circle cx="200" cy="146" r="42" fill="#1d2742" stroke="#00e5ff" stroke-width="2"/>
        <path d="M148 278 Q200 212 252 278 Z" fill="#2a1b3d" stroke="#ff2a85" stroke-width="2"/>
        <path d="M250 96 L286 132 L262 156 L226 120 Z" fill="#f0cf7b" opacity="0.85"/>
        <text x="200" y="342" text-anchor="middle" fill="#00e5ff" font-family="Cinzel, serif" font-size="15" letter-spacing="2">OC PORTRAIT ART</text>
        <text x="200" y="364" text-anchor="middle" fill="#a6a2ad" font-family="sans-serif" font-size="13">FULL-COLOR COMMISSION</text>
      </svg>`,
  };
  return templates[type] || templates.skinpack;
}

function buildResolvedImgTag(rawUrl, alt, fallbackAsset = 'assets/hero-banner.jpg', extraAttrs = '') {
  const api = window.AnotherTalesMedia;
  const raw = String(rawUrl || '').trim();
  const refId = api ? api.parseMediaRef(raw) : '';
  const src = api ? api.resolveMediaUrl(raw, fallbackAsset) : (raw || fallbackAsset);
  const dataAttr = refId ? ` data-at-media="${escapeHtml(refId)}"` : '';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${dataAttr}${extraAttrs ? ` ${extraAttrs}` : ''} onerror="this.src='${escapeHtml(fallbackAsset)}'" />`;
}

function renderVisual(product) {
  const imgUrl = product.image || product.imageUrl;
  if (imgUrl) {
    return buildResolvedImgTag(imgUrl, product.title, 'assets/hero-banner.jpg', 'loading="lazy"');
  }
  return getProductSvg(product.svgType);
}

function formatTHB(amount) {
  const num = Number(amount);
  return `฿${(Number.isFinite(num) && num >= 0 ? num : 0).toLocaleString('th-TH')}`;
}

function sanitizeSafeUrl(rawUrl, fallback = '') {
  if (window.AnotherTalesCore && typeof window.AnotherTalesCore.sanitizeSafeUrl === 'function') {
    return window.AnotherTalesCore.sanitizeSafeUrl(rawUrl, fallback);
  }
  const str = String(rawUrl || '').trim();
  if (!str) return fallback;
  if (/^(javascript|data|vbscript|file):/i.test(str)) return fallback;
  if (/^(https?:\/\/|\/(?!\/)|assets\/|[a-zA-Z0-9_-]+\.(html|png|jpe?g|webp|gif|svg))/i.test(str)) {
    return str;
  }
  return fallback;
}

function getProductStock(product) {
  if (!product) return 0;
  const parsed = Number(product.stock);
  if (!Number.isFinite(parsed)) return 50;
  return Math.max(0, Math.floor(parsed));
}

function isProductPurchasable(product) {
  if (!product) return false;
  const stock = getProductStock(product);
  const statusText = String(product.status || (stock > 0 ? 'พร้อมส่ง' : 'สินค้าหมด')).trim();
  const price = Number(product.price);
  if (!Number.isFinite(price) || price < 0) return false;
  return stock > 0 && statusText !== 'สินค้าหมด' && statusText !== 'หยุดขายชั่วคราว';
}

function getCartQtyForProduct(productId) {
  return (Array.isArray(state?.cart) ? state.cart : [])
    .filter((item) => item && item.id === productId)
    .reduce((sum, item) => sum + Math.max(0, Math.floor(Number(item.qty) || 0)), 0);
}

function getRemainingStockForProduct(product) {
  if (!isProductPurchasable(product)) return 0;
  return Math.max(0, getProductStock(product) - getCartQtyForProduct(product.id));
}

function normalizeCatalogProduct(p) {
  if (!p || typeof p !== 'object') return p;
  const rawPrice = Number(p.price);
  const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;
  const stock = getProductStock(p);
  const status = String(p.status || (stock > 0 ? 'พร้อมส่ง' : 'สินค้าหมด')).trim();
  const variants = Array.isArray(p.variants) && p.variants.length > 0
    ? p.variants.map((v) => String(v || '').trim()).filter(Boolean)
    : ['Standard Edition'];
  const rawImg = String(p.image || p.imageUrl || '').trim();
  const safeImg = rawImg.startsWith('atmedia:') ? rawImg : sanitizeSafeUrl(rawImg, '');
  return {
    ...p,
    id: String(p.id || '').trim() || `prod_${Math.random().toString(36).slice(2, 8)}`,
    title: String(p.title || 'สินค้าไม่มีชื่อ').trim(),
    excerpt: String(p.excerpt || '').trim(),
    collectionLabel: String(p.collectionLabel || 'ANOTHER TALES').trim(),
    badge: String(p.badge || 'OFFICIAL').trim(),
    badgeType: p.badgeType === 'neon' ? 'neon' : 'gold',
    price,
    stock,
    status,
    variants: variants.length > 0 ? variants : ['Standard Edition'],
    externalUrl: sanitizeSafeUrl(p.externalUrl, ''),
    image: safeImg,
  };
}

function incrementCartItemQty(index) {
  const idx = Number(index);
  if (!Number.isInteger(idx) || idx < 0 || idx >= state.cart.length) return false;
  const item = state.cart[idx];
  const product = PRODUCTS.find((p) => p.id === item.id);
  if (product) {
    if (!isProductPurchasable(product)) {
      showToast(`"${product.title}" ไม่พร้อมจำหน่ายในขณะนี้`, 'error');
      return false;
    }
    const maxStock = getProductStock(product);
    const totalInCart = getCartQtyForProduct(product.id);
    if (totalInCart >= maxStock) {
      showToast(`สินค้า "${product.title}" ในตะกร้าครบจำนวนสต็อก (${maxStock} ชิ้น) แล้ว`, 'error');
      return false;
    }
  }
  item.qty = Math.max(1, Math.floor(Number(item.qty) || 0)) + 1;
  return true;
}

function reconcileCartWithCatalog({ pruneMissing = false } = {}) {
  if (!Array.isArray(state?.cart) || state.cart.length === 0) return;
  const catalogById = new Map(PRODUCTS.map((p) => [p.id, normalizeCatalogProduct(p)]));
  const usedByProduct = new Map();
  let changed = false;
  const nextCart = [];

  for (const rawItem of state.cart) {
    if (!rawItem || !rawItem.id) {
      changed = true;
      continue;
    }
    const product = catalogById.get(rawItem.id);
    if (!product) {
      if (pruneMissing) {
        changed = true;
        continue;
      }
      nextCart.push(rawItem);
      continue;
    }
    if (!isProductPurchasable(product)) {
      changed = true;
      continue;
    }
    const maxStock = getProductStock(product);
    const alreadyUsed = usedByProduct.get(product.id) || 0;
    const availableLeft = Math.max(0, maxStock - alreadyUsed);
    if (availableLeft <= 0) {
      changed = true;
      continue;
    }
    const cleanQty = Math.min(availableLeft, Math.max(1, Math.floor(Number(rawItem.qty) || 1)));
    usedByProduct.set(product.id, alreadyUsed + cleanQty);
    if (cleanQty !== rawItem.qty || rawItem.price !== product.price || rawItem.title !== product.title) {
      changed = true;
    }
    nextCart.push({
      ...rawItem,
      title: product.title,
      price: product.price,
      qty: cleanQty,
    });
  }

  if (changed) {
    state.cart = nextCart;
    saveCart();
    renderCart();
  }
}

// App State
let PRODUCTS = DEFAULT_PRODUCTS.map(normalizeCatalogProduct);

let firestoreLoadedProducts = false;

const rawStoredGasUrl = localStorage.getItem(STORAGE_KEYS.sheetsUrl);

const state = {
  category: 'all',
  search: '',
  sort: 'featured',
  cart: JSON.parse(localStorage.getItem(STORAGE_KEYS.cart) || '[]'),
  sheetsUrl: rawStoredGasUrl === 'off' ? '' : (rawStoredGasUrl || DEFAULT_GAS_URL),
  user: JSON.parse(localStorage.getItem(STORAGE_KEYS.user) || 'null'),
  localOrders: JSON.parse(localStorage.getItem(STORAGE_KEYS.orders) || '[]'),
  wishlist: JSON.parse(localStorage.getItem('another_tales_wishlist') || '[]'),
  couponCode: '',
  activeProduct: null,
  selectedVariant: '',
  modalQty: 1,
  customPageSlug: '',
  customPages: JSON.parse(localStorage.getItem('another_tales_pages') || '[]'),
};

async function sheetsGet(params) {
  if (!state.sheetsUrl) return null;
  const url = new URL(state.sheetsUrl);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString());
  return res.json();
}

async function sheetsPost(payload) {
  if (!state.sheetsUrl) return null;
  const res = await fetch(state.sheetsUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

// DOM Refs
const productGrid = document.getElementById('product-grid');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const filterTabs = document.querySelectorAll('.filter-tab');
const cartBadge = document.getElementById('cart-badge');
const cartDrawer = document.getElementById('cart-drawer');
const cartBackdrop = document.getElementById('cart-backdrop');
const cartItemsEl = document.getElementById('cart-items');
const cartSubtotalEl = document.getElementById('cart-subtotal');
const cartShippingEl = document.getElementById('cart-shipping');
const cartTotalEl = document.getElementById('cart-total');
const shippingTextEl = document.getElementById('shipping-text');
const shippingFillEl = document.getElementById('shipping-fill');

const productModal = document.getElementById('product-modal');
const modalVisual = document.getElementById('modal-visual');
const modalCollection = document.getElementById('modal-collection');
const modalTitle = document.getElementById('modal-title');
const modalPrice = document.getElementById('modal-price');
const modalDesc = document.getElementById('modal-desc');
const modalVariants = document.getElementById('modal-variants');
const modalQtyVal = document.getElementById('modal-qty-val');

const checkoutModal = document.getElementById('checkout-modal');
const checkoutForm = document.getElementById('checkout-form');
const checkoutFormView = document.getElementById('checkout-form-view');
const checkoutSuccessView = document.getElementById('checkout-success-view');
const checkoutFinalTotal = document.getElementById('checkout-final-total');
const orderIdText = document.getElementById('order-id-text');
const toastContainer = document.getElementById('toast-container');

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 2600);
}

function saveCart() {
  localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(state.cart));
}

function getFilteredProducts() {
  const activePage = state.customPageSlug
    ? (state.customPages || []).find((pg) => pg.slug === state.customPageSlug)
    : null;

  let list = PRODUCTS.filter((p) => {
    if (activePage) {
      if (activePage.filterMode === 'category' && activePage.categoryId) {
        if (p.collection !== activePage.categoryId && p.category !== activePage.categoryId) return false;
      } else {
        if (!(activePage.productIds || []).includes(p.id)) return false;
      }
    }
    const matchesCategory =
      state.category === 'all' ||
      (state.category === 'wishlist' ? state.wishlist.includes(p.id) : p.collection === state.category || p.category === state.category);
    const q = state.search.trim().toLowerCase();
    const catLabel = getCategoryTitle(p.category).toLowerCase();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.excerpt.toLowerCase().includes(q) ||
      p.collectionLabel.toLowerCase().includes(q) ||
      catLabel.includes(q);
    return matchesCategory && matchesSearch;
  });

  if (state.sort === 'price-asc') {
    list = [...list].sort((a, b) => a.price - b.price);
  } else if (state.sort === 'price-desc') {
    list = [...list].sort((a, b) => b.price - a.price);
  } else if (state.sort === 'name-asc') {
    list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'th'));
  } else if (state.sort === 'name-desc') {
    list = [...list].sort((a, b) => b.title.localeCompare(a.title, 'th'));
  } else if (state.sort === 'newest') {
    list = [...list].sort((a, b) => a.newestRank - b.newestRank);
  }

  return list;
}

function getProductStatusClass(st) {
  if (!st) return 'st-available';
  if (st.includes('ส่งแล้ว') || st === 'สำเร็จ' || st === 'พร้อมส่ง') return 'st-shipped';
  if (st.includes('กำลัง')) return 'st-processing';
  if (st.includes('พรีออเดอร์')) return 'st-preorder';
  if (st.includes('หมด') || st.includes('หยุด') || st.includes('ยกเลิก')) return 'st-out';
  return 'st-pending';
}

function renderProducts() {
  const list = getFilteredProducts();
  if (list.length === 0) {
    productGrid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  productGrid.innerHTML = list
    .map((rawProduct) => {
      const p = normalizeCatalogProduct(rawProduct);
      const stock = getProductStock(p);
      const statusText = p.status || (stock > 0 ? 'พร้อมส่ง' : 'สินค้าหมด');
      const blocked = !isProductPurchasable(p);
      const inCartQty = getCartQtyForProduct(p.id);
      const remaining = Math.max(0, stock - inCartQty);
      const isFav = state.wishlist.includes(p.id);
      const safeId = escapeHtml(p.id);
      return `
      <article class="product-card">
        <button class="wishlist-btn ${isFav ? 'active' : ''}" type="button" data-wish-id="${safeId}" aria-label="ถูกใจสินค้า" title="บันทึกสินค้าที่ชอบ">${isFav ? '♥' : '♡'}</button>
        <div class="product-thumb" data-open-id="${safeId}">
          ${renderVisual(p)}
          <span class="product-badge ${p.badgeType === 'neon' ? 'neon' : ''}">${escapeHtml(p.badge)}</span>
        </div>
        <div class="product-info" style="position:relative;">
          <button class="card-share-btn" type="button" data-share-id="${safeId}" aria-label="คัดลอกลิงก์สินค้า" title="แชร์ลิงก์สินค้านี้">🔗</button>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="product-col-label" style="margin-bottom:0;">${escapeHtml(p.collectionLabel)} • ${escapeHtml(getCategoryTitle(p.category))}</span>
            <span class="status-pill ${getProductStatusClass(statusText)}">${escapeHtml(statusText)}</span>
          </div>
          <h3 class="product-title" data-open-id="${safeId}">${escapeHtml(p.title)}</h3>
          <p class="product-excerpt">${escapeHtml(p.excerpt)}</p>
          <div class="stock-row">
            <span class="stock-dot ${blocked ? 'out' : ''}"></span>
            <span>${blocked ? (statusText === 'หยุดขายชั่วคราว' ? 'ปิดรับชั่วคราว' : 'สินค้าหมด (0 ชิ้น)') : `${p.statusNote ? `${escapeHtml(p.statusNote)} • ` : ''}มีสินค้า ${stock} ชิ้น${inCartQty > 0 ? ` (เหลือเพิ่ม ${remaining})` : ''}`}</span>
          </div>
          <button class="card-buy-btn" type="button" data-open-id="${safeId}" ${blocked ? 'disabled' : ''}>
            <span>🛒</span>
            <span>${blocked ? escapeHtml(statusText) : `${p.price.toLocaleString('th-TH', { minimumFractionDigits: 2 })} THB`}</span>
          </button>
        </div>
      </article>
    `;
    })
    .join('');
}

function openProductModal(productId) {
  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) return;

  const stock = product.stock ?? 50;
  const statusText = product.status || (stock > 0 ? 'พร้อมส่ง' : 'สินค้าหมด');
  const inStock = stock > 0 && statusText !== 'สินค้าหมด' && statusText !== 'หยุดขายชั่วคราว';

  state.activeProduct = product;
  state.selectedVariant = (product.variants && product.variants[0]) || 'Standard';
  state.modalQty = 1;

  modalVisual.innerHTML = renderVisual(product);
  modalCollection.textContent = product.collectionLabel;
  modalTitle.textContent = product.title;
  modalPrice.textContent = `${product.price.toLocaleString('th-TH', { minimumFractionDigits: 2 })} THB`;
  modalDesc.style.whiteSpace = 'pre-line';
  modalDesc.textContent = product.description || product.excerpt || '';
  modalQtyVal.textContent = '1';

  const stockPill = document.getElementById('modal-stock-pill');
  const remainingStock = getRemainingStockForProduct(product);
  const inCartQty = getCartQtyForProduct(product.id);
  const canOrder = inStock && remainingStock > 0;
  if (stockPill) {
    const stockSummary = !inStock
      ? escapeHtml(statusText)
      : (inCartQty > 0
        ? `มีสินค้า ${stock} ชิ้น • ในตะกร้า ${inCartQty} (เหลือเพิ่ม ${remainingStock})`
        : `มีสินค้า ${stock} ชิ้น`);
    stockPill.innerHTML = `<span class="status-pill ${getProductStatusClass(statusText)}" style="margin-right:6px;">${escapeHtml(statusText)}</span><span>${stockSummary}</span>`;
  }
  const qtyEl = document.getElementById('modal-qty-val');
  if (canOrder && state.modalQty > remainingStock) {
    state.modalQty = remainingStock;
    if (qtyEl) qtyEl.textContent = String(state.modalQty);
  } else if (!canOrder) {
    state.modalQty = 0;
    if (qtyEl) qtyEl.textContent = '0';
  }

  const deliveryEmailInput = document.getElementById('modal-delivery-email');
  if (deliveryEmailInput && state.user?.email) {
    deliveryEmailInput.value = state.user.email;
  }

  const instantBtn = document.getElementById('modal-instant-btn');
  const addBtn = document.getElementById('modal-add-btn');
  const canAddMore = inStock && getRemainingStockForProduct(product) > 0;
  if (instantBtn) {
    instantBtn.disabled = !canAddMore;
    instantBtn.textContent = typeof PAYMENT_PAUSED !== 'undefined' && PAYMENT_PAUSED
      ? '💬 ดูช่องทางสั่งซื้อ / Discord'
      : 'ดำเนินการสั่งซื้อทันที';
  }
  if (addBtn) {
    addBtn.disabled = !canAddMore;
    addBtn.textContent = !inStock ? statusText : (!canAddMore ? 'ครบจำนวนในตะกร้าแล้ว' : 'เพิ่มลงตะกร้า');
  }

  const normalizedVariants = normalizeCatalogProduct(product).variants;
  modalVariants.innerHTML = normalizedVariants
    .map(
      (v, idx) => `
      <button type="button" class="variant-pill ${idx === 0 ? 'active' : ''}" data-variant="${escapeHtml(v)}">${escapeHtml(v)}</button>
    `
    )
    .join('');

  const modalProduct = state.activeProduct || PRODUCTS.find((p) => p.id === productId);
  const creatorWrap = document.getElementById('modal-creator-wrap');
  const creatorLine = document.getElementById('modal-creator-line');
  if (creatorWrap && creatorLine && modalProduct) {
    const cName = String(modalProduct.creatorName || '').trim();
    creatorWrap.classList.toggle('hidden', !cName);
    creatorLine.textContent = cName;
  }
  const extLinkEl = document.getElementById('modal-external-link');
  if (extLinkEl && modalProduct) {
    const extUrl = sanitizeSafeUrl(modalProduct.externalUrl, '');
    extLinkEl.classList.toggle('hidden', !extUrl);
    if (extUrl) {
      extLinkEl.href = extUrl;
      extLinkEl.setAttribute('rel', 'noopener noreferrer');
      extLinkEl.textContent = modalProduct.externalLabel || '↗ ดูรายละเอียดเพิ่มเติม';
    } else {
      extLinkEl.removeAttribute('href');
    }
  }

  productModal.classList.remove('hidden');
}

function closeProductModal() {
  productModal.classList.add('hidden');
  state.activeProduct = null;
}

function spawnSparkBurst(x, y) {
  const colors = ['#d4af37', '#f0cf7b', '#ff4d63', '#9e1b2a'];
  for (let i = 0; i < 14; i++) {
    const el = document.createElement('div');
    el.className = 'spark-particle';
    const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.3;
    const dist = 36 + Math.random() * 44;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    el.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 750);
  }
}

function pulseCartButton() {
  const btn = document.getElementById('cart-open-btn');
  if (!btn) return;
  btn.classList.remove('pulse');
  void btn.offsetWidth;
  btn.classList.add('pulse');
}

function addToCart(productId, variant, qty = 1) {
  const rawProduct = PRODUCTS.find((p) => p.id === productId);
  if (!rawProduct) return false;
  const product = normalizeCatalogProduct(rawProduct);
  if (!isProductPurchasable(product)) {
    showToast(`"${product.title}" ไม่พร้อมจำหน่ายในขณะนี้`, 'error');
    return false;
  }
  const stock = getProductStock(product);
  const inCartQty = getCartQtyForProduct(product.id);
  const remaining = Math.max(0, stock - inCartQty);
  if (remaining <= 0) {
    showToast(`สินค้า "${product.title}" ในตะกร้าครบจำนวนสต็อก (${stock} ชิ้น) แล้ว`, 'error');
    return false;
  }
  const requestedQty = Math.max(1, Math.floor(Number(qty) || 1));
  const cleanQty = Math.min(remaining, requestedQty);
  if (cleanQty < requestedQty) {
    showToast(`จำกัดสต็อกคงเหลือของ "${product.title}" เพิ่มได้อีก ${cleanQty} ชิ้น`, 'info');
  }
  const chosenVariant = variant || product.variants[0] || 'Standard Edition';

  const existing = state.cart.find(
    (item) => item.id === productId && item.variant === chosenVariant
  );
  if (existing) {
    existing.qty += cleanQty;
  } else {
    state.cart.push({
      id: product.id,
      title: product.title,
      price: product.price,
      variant: chosenVariant,
      qty: cleanQty,
    });
  }

  saveCart();
  renderCart();
  pulseCartButton();
  showToast(`เพิ่ม "${product.title}" ลงตะกร้าแล้ว`);
  return true;
}

function calculateTotals() {
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  let discount = 0;
  const check = state.couponCode ? getValidCoupon(state.couponCode) : { ok: false };
  const coupon = check.ok ? check.coupon : null;
  if (coupon && subtotal >= coupon.minSubtotal) {
    discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
    discount = Math.min(discount, subtotal);
  }
  const afterDiscount = subtotal - discount;
  const shipping = 0;
  const total = afterDiscount;
  return { subtotal, discount, shipping, total };
}

function renderCart() {
  const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
  cartBadge.textContent = totalCount;

  const { subtotal, discount, total } = calculateTotals();
  const discountRow = document.getElementById('cart-discount-row');
  const discountEl = document.getElementById('cart-discount');
  const couponLabelEl = document.getElementById('cart-coupon-label');

  cartSubtotalEl.textContent = formatTHB(subtotal);
  if (discount > 0) {
    discountRow.classList.remove('hidden');
    couponLabelEl.textContent = state.couponCode;
    discountEl.textContent = `-${formatTHB(discount)}`;
  } else {
    discountRow.classList.add('hidden');
  }
  cartShippingEl.textContent = 'ทางอีเมล (ฟรี)';
  cartTotalEl.textContent = formatTHB(total);
  checkoutFinalTotal.textContent = formatTHB(total);
  const qrAmount = document.getElementById('qr-amount-text');
  if (qrAmount) qrAmount.textContent = formatTHB(total);

  if (shippingTextEl) {
    shippingTextEl.textContent = '✦ จัดส่งสินค้าและรหัสรับของผ่านทางอีเมลฟรี 24 ชม.';
  }

  if (state.cart.length === 0) {
    cartItemsEl.innerHTML = `<div class="cart-empty">ตะกร้าของคุณยังว่างอยู่<br/>เลือกชมสินค้าคอลเลกชัน Another Tales ได้เลย!</div>`;
    return;
  }

  cartItemsEl.innerHTML = state.cart
    .map((item, idx) => {
      const product = PRODUCTS.find((p) => p.id === item.id);
      return `
      <div class="cart-item">
        <div class="cart-item-thumb">${product ? renderVisual(product) : ''}</div>
        <div class="cart-item-body">
          <div class="cart-item-title">${escapeHtml(item.title)}</div>
          <div class="cart-item-var">${escapeHtml(item.variant)} • ${formatTHB(Number(item.price) || 0)}</div>
          <div class="cart-item-actions">
            <div class="cart-qty-mini">
              <button type="button" data-cart-dec="${idx}">−</button>
              <span>${item.qty}</span>
              <button type="button" data-cart-inc="${idx}">+</button>
            </div>
            <button type="button" class="cart-remove" data-cart-del="${idx}">ลบ</button>
          </div>
        </div>
      </div>
    `;
    })
    .join('');
}

function openCart() {
  cartDrawer.classList.add('open');
  cartBackdrop.classList.remove('hidden');
}

function closeCart() {
  cartDrawer.classList.remove('open');
  cartBackdrop.classList.add('hidden');
}

const filterTabsContainer = document.querySelector('.filter-tabs');
const homeCatDirGrid = document.getElementById('home-cat-dir-grid');

function getActiveCategoriesList(catsList) {
  const stored = JSON.parse(localStorage.getItem('another_tales_categories') || 'null');
  const raw = Array.isArray(catsList) && catsList.length > 0 ? catsList : stored;
  return migrateLegacyCategories(raw);
}

function renderCategoryBanner(catsList) {
  const bannerWrap = document.getElementById('category-banner-wrap');
  const breadcrumbBar = document.getElementById('store-breadcrumb-bar');
  const breadcrumbTrail = document.getElementById('store-breadcrumb-trail');
  const eyebrowEl = document.getElementById('page-eyebrow');
  const titleEl = document.getElementById('page-title');
  const descEl = document.getElementById('page-desc');
  if (!bannerWrap) return;

  const isStoreCategory = Boolean(
    state.category &&
    state.category !== 'all' &&
    state.category !== 'wishlist' &&
    !state.customPageSlug
  );

  if (!isStoreCategory) {
    bannerWrap.classList.add('hidden');
    bannerWrap.innerHTML = '';
    if (breadcrumbBar) breadcrumbBar.classList.add('hidden');
    if (!state.customPageSlug) {
      if (eyebrowEl) eyebrowEl.textContent = 'OFFICIAL CATALOG';
      if (titleEl) {
        titleEl.style.display = '';
        titleEl.textContent = state.category === 'wishlist' ? 'รายการที่ชอบ ♥' : 'สินค้าทั้งหมด';
      }
      if (descEl) {
        descEl.style.display = '';
        descEl.textContent = state.category === 'wishlist'
          ? 'สินค้าที่คุณกดถูกใจและบันทึกไว้สำหรับกลับมาเลือกซื้อภายหลัง'
          : 'สกิน Minecraft, อิโมจิ, ฟิกเกอร์ และภาพวาด จากทุกจักรวาลของทีมงาน';
      }
    }
    return;
  }

  const cats = getActiveCategoriesList(catsList);
  const cat = enrichCategoryMeta(cats.find((c) => c.id === state.category) || {
    id: state.category,
    title: getCategoryTitle(state.category),
    icon: '✦',
    group: 'category',
    description: 'สินค้าและผลงานในหมวดหมู่ร้านค้านี้',
  });
  const count = PRODUCTS.filter((p) => p.collection === cat.id || p.category === cat.id).length;
  const imgSrc = cat.bannerImage || 'assets/hero-banner.jpg';
  const groupLabel = cat.group === 'collection' ? 'คอลเลกชันจักรวาล' : 'หมวดหมู่สินค้า';

  if (breadcrumbBar) breadcrumbBar.classList.remove('hidden');
  if (breadcrumbTrail) {
    breadcrumbTrail.innerHTML = `<a href="/categories" style="color:var(--text-muted);text-decoration:none;">หน้ารวมร้านค้า</a> <span style="opacity:.5;">›</span> <strong>${escapeHtml(cat.title)}</strong>`;
  }
  if (eyebrowEl) eyebrowEl.textContent = 'สินค้าในหมวดหมู่สินค้า';
  if (titleEl) titleEl.style.display = 'none';
  if (descEl) descEl.style.display = 'none';

  bannerWrap.classList.remove('hidden');
  bannerWrap.innerHTML = `
    <div class="category-banner-card">
      <div class="category-banner-media">
        ${buildResolvedImgTag(imgSrc, cat.title, 'assets/hero-banner.jpg')}
      </div>
      <div class="category-banner-info">
        <div class="category-banner-top">
          <div>
            <span class="badge-gold" style="margin-bottom:8px;display:inline-flex;">${escapeHtml(cat.icon || '✦')} ${escapeHtml(groupLabel)}</span>
            <h2>${escapeHtml(cat.title)}</h2>
          </div>
          <span class="category-banner-count">${count} สินค้า</span>
        </div>
        ${cat.description ? `<p class="category-banner-desc">${escapeHtml(cat.description)}</p>` : ''}
        <div class="category-banner-notice">
          <div class="notice-head">⚠️ คำชี้แจง / เงื่อนไขร้านค้า</div>
          <div class="notice-body">${escapeHtml(cat.notice || 'กรุณาอ่านรายละเอียดสินค้าและตัวเลือกให้ครบถ้วนก่อนทำรายการ')}</div>
        </div>
      </div>
    </div>`;
}

function renderCategoryDirectory(catsList) {
  renderCategoryBanner(catsList);
  tryOpenPendingProductModal();
  if (!homeCatDirGrid) return;
  const visibleCats = getActiveCategoriesList(catsList).filter(
    (c) => c.showOnHome !== false && c.id !== 'all' && c.group !== 'all'
  );
  if (visibleCats.length === 0) return;
  homeCatDirGrid.innerHTML = visibleCats
    .map((rawCat) => {
      const c = enrichCategoryMeta(rawCat);
      const cnt = PRODUCTS.filter((p) => p.collection === c.id || p.category === c.id).length;
      const badgeLabel = c.group === 'collection' ? 'จักรวาลเนื้อเรื่อง' : 'ร้านค้าหมวดสินค้า';
      return `
        <a href="/products?cat=${encodeURIComponent(c.id)}" class="cat-dir-card store-dir-card">
          <div class="store-dir-banner">
            ${buildResolvedImgTag(c.bannerImage, c.title, 'assets/hero-banner.jpg', 'loading="lazy"')}
            <span class="store-dir-badge">${escapeHtml(c.icon || '✦')} ${escapeHtml(badgeLabel)}</span>
            <span class="store-dir-count">${cnt} สินค้า</span>
          </div>
          <div class="store-dir-body">
            <strong class="store-dir-title">${escapeHtml(c.title)}</strong>
            <span class="store-dir-desc">${escapeHtml(c.description || '')}</span>
            <span class="store-enter-cta">คลิกเพื่อเข้าชมสินค้าในร้าน →</span>
          </div>
        </a>`;
    })
    .join('');
}

function renderFilterTabs(catsList) {
  if (!filterTabsContainer) return;
  const raw = getActiveCategoriesList(catsList);
  if (!Array.isArray(raw) || raw.length === 0) return;

  const visibleCats = raw.filter((c) => c.showOnHome !== false);
  const buttonsHtml = visibleCats
    .map((c) => {
      const active = state.category === c.id;
      return `<button class="filter-tab${active ? ' active' : ''}" data-category="${escapeHtml(c.id)}" role="tab" aria-selected="${active}">${escapeHtml(c.title)}</button>`;
    })
    .join('');
  const wishlistActive = state.category === 'wishlist';
  const wishlistBtn = `<button class="filter-tab${wishlistActive ? ' active' : ''}" data-category="wishlist" role="tab" aria-selected="${wishlistActive}">♥ ที่ชอบ</button>`;
  filterTabsContainer.innerHTML = buttonsHtml + wishlistBtn;
  renderCategoryDirectory(raw);
}

function setCategory(cat, opts = {}) {
  state.category = cat;
  document.querySelectorAll('.filter-tab').forEach((t) => {
    const active = t.dataset.category === cat;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', String(active));
  });
  if (opts.syncUrl && document.getElementById('category-banner-wrap') && !state.customPageSlug && window.history && window.history.replaceState) {
    const nextUrl = new URL(window.location.href);
    if (cat && cat !== 'all') {
      nextUrl.searchParams.set('cat', cat);
    } else {
      nextUrl.searchParams.delete('cat');
    }
    nextUrl.searchParams.delete('item');
    window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}`);
  }
  renderCategoryBanner();
  renderProducts();
}

// Event Listeners
if (filterTabsContainer) {
  filterTabsContainer.addEventListener('click', (e) => {
    const tab = e.target.closest('.filter-tab');
    if (tab && tab.dataset.category) setCategory(tab.dataset.category, { syncUrl: true });
  });
}

document.querySelectorAll('[data-filter-collection]').forEach((card) => {
  card.addEventListener('click', () => {
    setCategory(card.dataset.filterCollection, { syncUrl: true });
    document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
  });
});

if (homeCatDirGrid) {
  homeCatDirGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cat-dir]');
    if (!btn) return;
    setCategory(btn.dataset.catDir);
    document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
  });
} else {
  document.querySelectorAll('[data-cat-dir]').forEach((card) => {
    card.addEventListener('click', () => {
      setCategory(card.dataset.catDir, { syncUrl: true });
      document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
    });
  });
}

document.querySelectorAll('[data-footer-filter]').forEach((link) => {
  link.addEventListener('click', () => setCategory(link.dataset.footerFilter, { syncUrl: true }));
});

searchInput.addEventListener('input', (e) => {
  state.search = e.target.value;
  renderProducts();
});

sortSelect.addEventListener('change', (e) => {
  state.sort = e.target.value;
  renderProducts();
});

document.getElementById('reset-filters-btn').addEventListener('click', () => {
  state.search = '';
  searchInput.value = '';
  sortSelect.value = 'featured';
  state.sort = 'featured';
  setCategory('all', { syncUrl: true });
});

document.getElementById('search-toggle-btn').addEventListener('click', () => {
  document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => searchInput.focus(), 350);
});

productGrid.addEventListener('click', async (e) => {
  const shareBtn = e.target.closest('[data-share-id]');
  if (shareBtn) {
    e.stopPropagation();
    const pid = shareBtn.dataset.shareId;
    const item = PRODUCTS.find((p) => p.id === pid);
    const shareCat = item?.category || (state.category !== 'all' ? state.category : '');
    const shareUrl = `${window.location.origin}/products?${shareCat ? `cat=${encodeURIComponent(shareCat)}&` : ''}item=${encodeURIComponent(pid)}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('คัดลอกลิงก์สินค้าเรียบร้อยแล้ว 🔗');
      } else {
        showToast(shareUrl);
      }
    } catch {
      showToast('พร้อมแชร์ลิงก์สินค้าแล้ว');
    }
    return;
  }
  const wishBtn = e.target.closest('[data-wish-id]');
  if (wishBtn) {
    const id = wishBtn.dataset.wishId;
    const idx = state.wishlist.indexOf(id);
    if (idx >= 0) {
      state.wishlist.splice(idx, 1);
      showToast('นำออกจากรายการที่ชอบแล้ว');
    } else {
      state.wishlist.push(id);
      showToast('บันทึกในรายการที่ชอบแล้ว ♥');
    }
    localStorage.setItem('another_tales_wishlist', JSON.stringify(state.wishlist));
    renderProducts();
    return;
  }
  const openTrigger = e.target.closest('[data-open-id]');
  if (openTrigger) {
    openProductModal(openTrigger.dataset.openId);
    return;
  }
  const quickAdd = e.target.closest('[data-quick-add]');
  if (quickAdd) {
    addToCart(quickAdd.dataset.quickAdd);
  }
});

// Product Modal Events
document.getElementById('modal-close-btn').addEventListener('click', closeProductModal);
productModal.addEventListener('click', (e) => {
  if (e.target === productModal) closeProductModal();
});

modalVariants.addEventListener('click', (e) => {
  const pill = e.target.closest('[data-variant]');
  if (!pill) return;
  state.selectedVariant = pill.dataset.variant;
  modalVariants.querySelectorAll('.variant-pill').forEach((el) => {
    el.classList.toggle('active', el === pill);
  });
});

document.getElementById('modal-qty-minus').addEventListener('click', () => {
  if (state.modalQty > 1) {
    state.modalQty -= 1;
    modalQtyVal.textContent = String(state.modalQty);
  }
});

document.getElementById('modal-qty-plus').addEventListener('click', () => {
  if (!state.activeProduct) return;
  const maxRemaining = getRemainingStockForProduct(state.activeProduct);
  if (state.modalQty < maxRemaining) {
    state.modalQty += 1;
    modalQtyVal.textContent = String(state.modalQty);
  } else if (maxRemaining > 0) {
    showToast(`เพิ่มได้สูงสุด ${maxRemaining} ชิ้น (ตามสต็อกคงเหลือที่ยังไม่รวมในตะกร้า)`, 'info');
  } else {
    showToast('สินค้าในตะกร้าครบจำนวนสต็อกแล้ว', 'error');
  }
});

document.getElementById('modal-instant-btn').addEventListener('click', () => {
  if (!state.activeProduct) return;
  const deliveryEmail = document.getElementById('modal-delivery-email')?.value.trim();
  if (deliveryEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(deliveryEmail)) {
    showToast('กรุณากรอกรูปแบบอีเมลสำหรับรับสินค้าให้ถูกต้อง', 'error');
    return;
  }
  if (deliveryEmail) {
    document.getElementById('cust-email').value = deliveryEmail;
  }
  const added = addToCart(state.activeProduct.id, state.selectedVariant, state.modalQty);
  if (!added) return;
  closeProductModal();
  checkoutFormView.classList.remove('hidden');
  checkoutSuccessView.classList.add('hidden');
  checkoutModal.classList.remove('hidden');
});

document.getElementById('modal-add-btn').addEventListener('click', () => {
  if (!state.activeProduct) return;
  const added = addToCart(state.activeProduct.id, state.selectedVariant, state.modalQty);
  if (!added) return;
  closeProductModal();
  openCart();
});

// Cart Drawer Events
document.getElementById('cart-open-btn').addEventListener('click', openCart);
document.getElementById('cart-close-btn').addEventListener('click', closeCart);
cartBackdrop.addEventListener('click', closeCart);

cartItemsEl.addEventListener('click', (e) => {
  const inc = e.target.closest('[data-cart-inc]');
  const dec = e.target.closest('[data-cart-dec]');
  const del = e.target.closest('[data-cart-del]');
  if (inc) {
    incrementCartItemQty(Number(inc.dataset.cartInc));
  } else if (dec) {
    const idx = Number(dec.dataset.cartDec);
    if (state.cart[idx].qty > 1) {
      state.cart[idx].qty -= 1;
    } else {
      state.cart.splice(idx, 1);
    }
  } else if (del) {
    state.cart.splice(Number(del.dataset.cartDel), 1);
  } else {
    return;
  }
  saveCart();
  renderCart();
});

// Checkout Modal Events
document.getElementById('checkout-open-btn').addEventListener('click', () => {
  if (state.cart.length === 0) {
    showToast('กรุณาเพิ่มสินค้าลงตะกร้าก่อนชำระเงิน');
    return;
  }
  closeCart();
  checkoutFormView.classList.remove('hidden');
  checkoutSuccessView.classList.add('hidden');
  checkoutModal.classList.remove('hidden');
});

document.getElementById('checkout-close-btn').addEventListener('click', () => {
  checkoutModal.classList.add('hidden');
});

checkoutModal.addEventListener('click', (e) => {
  if (e.target === checkoutModal) checkoutModal.classList.add('hidden');
});

const PAYMENT_PAUSED = true;

checkoutForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (PAYMENT_PAUSED) {
    showToast('ระบบชำระเงินปิดให้บริการชั่วคราว กรุณาติดต่อสั่งซื้อทาง Discord');
    return;
  }
  const submitBtn = checkoutForm.querySelector('button[type="submit"]');
  const originalText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'กำลังบันทึกคำสั่งซื้อ...';

  const orderCode = `#AT-${Math.floor(1000 + Math.random() * 9000)}`;
  const { subtotal, discount, shipping, total } = calculateTotals();
  const paymentMethod = checkoutForm.querySelector('input[name="payment"]:checked')?.value || 'promptpay';

  let slipDataUrl = '';
  let slipFileName = '';
  const slipFile = document.getElementById('checkout-slip-file')?.files?.[0];
  const slipImgEl = document.getElementById('checkout-slip-img');
  if (slipFile && slipImgEl && slipImgEl.src && !document.getElementById('checkout-slip-preview').classList.contains('hidden')) {
    slipDataUrl = slipImgEl.src;
    slipFileName = slipFile.name;
  }

  const emailVal = document.getElementById('cust-email').value.trim();
  const orderPayload = {
    action: 'createOrder',
    orderId: orderCode,
    customerName: state.user?.displayName || emailVal.split('@')[0] || 'Guest',
    phone: '-',
    email: emailVal,
    address: 'จัดส่งผ่านอีเมล',
    deliveryMethod: 'email',
    paymentMethod,
    couponCode: state.couponCode || '',
    discount,
    items: state.cart,
    subtotal,
    shipping,
    total,
    slipDataUrl,
    slipFileName,
    slipStatus: slipDataUrl ? 'รอตรวจสลิป' : 'ยังไม่แนบสลิป',
  };

  let syncedToFirestore = false;
  if (window.FirebaseStore && state.user && state.user.uid) {
    try {
      await window.FirebaseStore.createOrder(state.user, orderPayload);
      syncedToFirestore = true;
    } catch (err) {
      console.warn('Firestore order save failed:', err);
    }
  }

  let syncedToSheets = false;
  if (state.sheetsUrl) {
    try {
      const res = await sheetsPost(orderPayload);
      if (res && res.ok) syncedToSheets = true;
    } catch (err) {
      console.warn('Google Sheets order sync failed:', err);
    }
  }

  const orderStatus = syncedToFirestore
    ? 'บันทึกใน Firestore แล้ว'
    : syncedToSheets
      ? 'บันทึกใน Sheets แล้ว'
      : 'รอดำเนินการ';

  state.localOrders.unshift({
    ...orderPayload,
    createdAt: new Date().toISOString(),
    status: orderStatus,
  });
  localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(state.localOrders));

  orderIdText.textContent = orderCode;
  checkoutFormView.classList.add('hidden');
  checkoutSuccessView.classList.remove('hidden');
  state.cart = [];
  state.couponCode = '';
  const couponInput = document.getElementById('coupon-input');
  if (couponInput) couponInput.value = '';
  const slipPrev = document.getElementById('checkout-slip-preview');
  if (slipPrev) slipPrev.classList.add('hidden');
  saveCart();
  renderCart();
  checkoutForm.reset();
  submitBtn.disabled = false;
  submitBtn.textContent = originalText;

  if (syncedToFirestore) {
    showToast('บันทึกคำสั่งซื้อลง Cloud Firestore สำเร็จ!');
  } else if (syncedToSheets) {
    showToast('บันทึกคำสั่งซื้อลง Google Sheets สำเร็จ!');
  }
});

document.getElementById('success-done-btn').addEventListener('click', () => {
  checkoutModal.classList.add('hidden');
});

// Mobile Nav (delegated cleanly to store-layout.js when loaded)
if (!window.AnotherTalesCore) {
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');
  if (mobileMenuBtn && mobileNav && !mobileMenuBtn.dataset.sharedBound) {
    mobileMenuBtn.dataset.sharedBound = '1';
    mobileMenuBtn.addEventListener('click', () => {
      mobileNav.classList.toggle('open');
    });
    mobileNav.addEventListener('click', (e) => {
      if (e.target.closest('a')) mobileNav.classList.remove('open');
    });
  }
}

// Ambient Floating Embers
function initEmbers() {
  const canvas = document.getElementById('ember-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const embers = Array.from({ length: 34 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 2.1 + 0.6,
    vy: -(Math.random() * 0.45 + 0.15),
    vx: (Math.random() - 0.5) * 0.25,
    alpha: Math.random() * 0.65 + 0.2,
  }));

  function loop() {
    ctx.clearRect(0, 0, w, h);
    for (const e of embers) {
      e.y += e.vy;
      e.x += e.vx;
      if (e.y < -10) {
        e.y = h + 10;
        e.x = Math.random() * w;
      }
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(240, 207, 123, ${e.alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(loop);
  }
  loop();
}

// Google Sheets DB Modal
const dbModal = document.getElementById('db-modal');
const dbStatusDot = document.getElementById('db-status-dot');
const dbStatusText = document.getElementById('db-status-text');
const sheetsUrlInput = document.getElementById('sheets-url-input');

function updateDbStatusUI() {
  const connected = Boolean(state.sheetsUrl);
  if (dbStatusDot) dbStatusDot.classList.toggle('connected', connected);
  if (dbStatusText) {
    dbStatusText.textContent = connected
      ? 'เชื่อมต่อ Google Sheets แล้ว'
      : 'โหมดข้อมูลจำลอง (Local)';
  }
  if (sheetsUrlInput) sheetsUrlInput.value = state.sheetsUrl;
}

async function fetchProductsFromSheets() {
  if (!state.sheetsUrl) {
    if (!firestoreLoadedProducts) {
      PRODUCTS = [...DEFAULT_PRODUCTS];
      renderProducts();
      renderCategoryDirectory();
    }
    return;
  }
  try {
    const res = await sheetsGet({ action: 'products' });
    if (!firestoreLoadedProducts && res && res.ok && Array.isArray(res.products) && res.products.length > 0 && !isPureLegacyStarterCatalog(res.products)) {
      PRODUCTS = res.products;
      renderProducts();
      renderCategoryDirectory();
    }
  } catch (err) {
    console.warn('Could not load products from Google Sheets:', err);
  }
}

const dbConfigBtn = document.getElementById('db-config-btn');
if (dbConfigBtn) {
  dbConfigBtn.addEventListener('click', () => {
    updateDbStatusUI();
    dbModal.classList.remove('hidden');
  });
}
const dbCloseBtn = document.getElementById('db-close-btn');
if (dbCloseBtn && dbModal) {
  dbCloseBtn.addEventListener('click', () => dbModal.classList.add('hidden'));
}
if (dbModal) {
  dbModal.addEventListener('click', (e) => {
    if (e.target === dbModal) dbModal.classList.add('hidden');
  });
}

const dbConfigForm = document.getElementById('db-config-form');
if (dbConfigForm) {
  dbConfigForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = sheetsUrlInput.value.trim();
    if (!url) return;
    dbStatusText.textContent = 'กำลังทดสอบการเชื่อมต่อ...';
    try {
      const res = await fetch(`${url}?action=health`);
      const data = await res.json();
      if (data && data.ok) {
        state.sheetsUrl = url;
        localStorage.setItem(STORAGE_KEYS.sheetsUrl, url);
        updateDbStatusUI();
        await fetchProductsFromSheets();
        showToast(`เชื่อมต่อ "${data.spreadsheetName || 'Google Sheets'}" สำเร็จ!`);
      } else {
        dbStatusText.textContent = 'เชื่อมต่อไม่สำเร็จ ตรวจสอบสิทธิ์ Deploy';
      }
    } catch (err) {
      dbStatusText.textContent = 'ไม่สามารถเชื่อมต่อ URL นี้ได้';
    }
  });
}

const seedProductsBtn = document.getElementById('seed-products-btn');
if (seedProductsBtn) {
  seedProductsBtn.addEventListener('click', async () => {
    if (!state.sheetsUrl) {
      showToast('กรุณาบันทึก Web App URL ก่อน');
      return;
    }
    try {
      const res = await sheetsPost({ action: 'seedProducts', products: DEFAULT_PRODUCTS });
      if (res && res.ok) {
        showToast(res.seeded ? `ส่งสินค้า ${res.count} รายการเข้า Sheet แล้ว!` : 'มีข้อมูลสินค้าใน Sheet อยู่แล้ว');
        await fetchProductsFromSheets();
      }
    } catch (err) {
      showToast('ส่งข้อมูลไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ Web App');
    }
  });
}

const dbDisconnectBtn = document.getElementById('db-disconnect-btn');
if (dbDisconnectBtn) {
  dbDisconnectBtn.addEventListener('click', () => {
    state.sheetsUrl = '';
    localStorage.setItem(STORAGE_KEYS.sheetsUrl, 'off');
    PRODUCTS = [...DEFAULT_PRODUCTS];
    updateDbStatusUI();
    renderProducts();
    showToast('สลับกลับเป็นโหมดข้อมูลจำลองแล้ว');
  });
}

// Member / Firebase Auth Modal
const authModal = document.getElementById('auth-modal');
const authBtnLabel = document.getElementById('auth-btn-label');
const authLoginView = document.getElementById('auth-login-view');
const authProfileView = document.getElementById('auth-profile-view');
const profileSummary = document.getElementById('profile-summary');
const orderHistoryList = document.getElementById('order-history-list');
const authNameGroup = document.getElementById('auth-name-group');
const authErrorMsg = document.getElementById('auth-error-msg');
const authSubmitBtn = document.getElementById('auth-submit-btn');
let authMode = 'login';

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function updateAuthUI() {
  // Customer login removed — storefront is 100% guest-friendly
}

async function loadOrderHistory() {
  if (!state.user) return;
  orderHistoryList.innerHTML = '<p class="muted">กำลังโหลด...</p>';
  let orders = [];

  if (window.FirebaseStore && state.user.uid) {
    try {
      orders = await window.FirebaseStore.getMyOrders(state.user.uid);
    } catch (err) {
      console.warn('Could not load orders from Firestore:', err);
    }
  }

  if (orders.length === 0 && state.sheetsUrl) {
    try {
      const res = await sheetsGet({ action: 'orders', email: state.user.email });
      if (res && res.ok && Array.isArray(res.orders)) {
        orders = res.orders;
      }
    } catch (err) {
      console.warn('Could not load orders from Sheets:', err);
    }
  }

  if (orders.length === 0) {
    orders = state.localOrders.filter(
      (o) => String(o.email).toLowerCase() === String(state.user.email).toLowerCase()
    );
  }

  if (orders.length === 0) {
    orderHistoryList.innerHTML = '<p class="muted">ยังไม่มีประวัติคำสั่งซื้อสำหรับบัญชีนี้</p>';
    return;
  }

  orderHistoryList.innerHTML = orders
    .map(
      (o) => `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${escapeHtml(o.orderId)}</span>
          <span>${formatTHB(Number(o.total) || 0)}</span>
        </div>
        <div class="muted">${escapeHtml(o.status || 'รอดำเนินการ')} • ${escapeHtml(new Date(o.createdAtIso || o.createdAt).toLocaleDateString('th-TH'))}</div>
      </div>
    `
    )
    .join('');
}

// Customer login modal listeners removed (Admin-only login on admin.html)

// Coupon & Payment Method UI
document.getElementById('apply-coupon-btn').addEventListener('click', () => {
  const code = document.getElementById('coupon-input').value.trim().toUpperCase();
  if (!code) {
    state.couponCode = '';
    renderCart();
    return;
  }
  const check = getValidCoupon(code);
  if (!check.ok) {
    state.couponCode = '';
    renderCart();
    showToast(check.reason);
    return;
  }
  const coupon = check.coupon;
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  if (subtotal < coupon.minSubtotal) {
    showToast(`โค้ด ${code} ใช้ได้เมื่อช้อปครบ ${formatTHB(coupon.minSubtotal)}`);
    return;
  }
  state.couponCode = code;
  renderCart();
  const label = coupon.type === 'percent' ? `ลด ${coupon.value}%` : `ลด ${formatTHB(coupon.value)}`;
  showToast(`ใช้โค้ด ${code} (${label}) สำเร็จ!`);
});

const checkoutSlipInput = document.getElementById('checkout-slip-file');
if (checkoutSlipInput) {
  checkoutSlipInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    const prevWrap = document.getElementById('checkout-slip-preview');
    const prevImg = document.getElementById('checkout-slip-img');
    if (!file) {
      prevWrap.classList.add('hidden');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      prevImg.src = ev.target.result;
      prevWrap.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });
}

document.querySelectorAll('input[name="payment"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    const preview = document.getElementById('promptpay-preview');
    const slipWrap = document.getElementById('checkout-slip-wrap');
    if (preview) preview.classList.toggle('hidden', radio.value !== 'promptpay' || !radio.checked);
    if (slipWrap) slipWrap.classList.toggle('hidden', radio.value === 'card' && radio.checked);
  });
});

// Order Recovery & Payment Slip Modal
const recoverModal = document.getElementById('recover-modal');
const recoverBankBox = document.getElementById('recover-bank-box');
const recoverTmBox = document.getElementById('recover-truemoney-box');
const recoverResults = document.getElementById('recover-results');

const recoverNavLink = document.getElementById('recover-nav-link');
if (recoverNavLink) {
  recoverNavLink.addEventListener('click', (e) => {
    e.preventDefault();
    recoverResults.innerHTML = '';
    recoverModal.classList.remove('hidden');
  });
}

const recoverCloseBtn = document.getElementById('recover-close-btn');
if (recoverCloseBtn && recoverModal) {
  recoverCloseBtn.addEventListener('click', () => {
    recoverModal.classList.add('hidden');
  });
}

if (recoverModal) {
  recoverModal.addEventListener('click', (e) => {
    if (e.target === recoverModal) recoverModal.classList.add('hidden');
  });
}

document.querySelectorAll('input[name="recover-method"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    const isBank = radio.value === 'bank' && radio.checked;
    if (recoverBankBox) recoverBankBox.classList.toggle('hidden', !isBank);
    if (recoverTmBox) recoverTmBox.classList.toggle('hidden', isBank);
  });
});

const recoverSlipFileEl = document.getElementById('recover-slip-file');
if (recoverSlipFileEl) {
  recoverSlipFileEl.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    const previewWrap = document.getElementById('recover-slip-preview');
    const previewImg = document.getElementById('recover-slip-img');
    if (!file) {
      previewWrap.classList.add('hidden');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      previewImg.src = ev.target.result;
      previewWrap.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  });
}

const recoverFormEl = document.getElementById('recover-form');
if (recoverFormEl) {
  recoverFormEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = document.getElementById('recover-query').value.trim().toLowerCase();
  const method = document.querySelector('input[name="recover-method"]:checked')?.value || 'bank';
  const giftUrl = document.getElementById('recover-gift-url').value.trim();
  const slipFile = document.getElementById('recover-slip-file').files?.[0];

  if (method === 'truemoney' && giftUrl && !giftUrl.includes('gift.truemoney.com')) {
    showToast('กรุณาใส่ลิงก์ซองของขวัญ TrueMoney ที่ถูกต้อง');
    return;
  }

  let matches = state.localOrders.filter(
    (o) =>
      !q ||
      String(o.orderId).toLowerCase().includes(q) ||
      String(o.email).toLowerCase().includes(q)
  );

  if (matches.length === 0 && window.FirebaseStore && state.user?.uid) {
    try {
      const fsOrders = await window.FirebaseStore.getMyOrders(state.user.uid);
      matches = fsOrders.filter(
        (o) => !q || String(o.orderId).toLowerCase().includes(q) || String(o.email).toLowerCase().includes(q)
      );
    } catch (err) {
      console.warn(err);
    }
  }

  if (matches.length === 0 && state.sheetsUrl && q) {
    try {
      const queryParams = q.includes('@') ? { action: 'orders', email: q } : { action: 'orders', orderId: q };
      const res = await sheetsGet(queryParams);
      if (res && res.ok && Array.isArray(res.orders)) {
        matches = res.orders;
      }
    } catch (err) {
      console.warn('Sheets order lookup warning:', err);
    }
  }

  let syncedSlipToSheet = false;
  if (state.sheetsUrl && (slipFile || giftUrl)) {
    try {
      const firstOrder = matches[0] || {};
      const slipRes = await sheetsPost({
        action: 'submitPaymentSlip',
        orderId: firstOrder.orderId || (q && q.startsWith('#') ? q.toUpperCase() : '-'),
        email: firstOrder.email || (q && q.includes('@') ? q : (state.user?.email || '')),
        paymentMethod: method,
        amount: Number(firstOrder.total) || 0,
        slipFileName: slipFile ? slipFile.name : '',
        giftUrl: method === 'truemoney' ? giftUrl : '',
        slipStatus: 'รอตรวจสลิป',
      });
      if (slipRes && slipRes.ok) syncedSlipToSheet = true;
    } catch (err) {
      console.warn('PaymentSlips sync warning:', err);
    }
  }

  const proofText =
    method === 'truemoney'
      ? giftUrl ? `แนบลิงก์ซอง TrueMoney แล้ว${syncedSlipToSheet ? ' (บันทึกลง Sheet แล้ว)' : ''}` : 'ยังไม่ได้แนบลิงก์ซอง'
      : slipFile ? `แนบสลิป "${slipFile.name}" แล้ว (รอตรวจสอบ QR${syncedSlipToSheet ? ' • บันทึกลง Sheet แล้ว' : ''})` : 'ยังไม่ได้อัปโหลดสลิป';

  if (matches.length === 0) {
    recoverResults.innerHTML = `<div class="order-history-card"><div class="muted">ไม่พบคำสั่งซื้อที่ตรงกับ "${escapeHtml(q || 'ทั้งหมด')}" • ${escapeHtml(proofText)}</div></div>`;
    return;
  }

  recoverResults.innerHTML = matches
    .map(
      (o) => `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${escapeHtml(o.orderId)}</span>
          <span>${formatTHB(Number(o.total) || 0)}</span>
        </div>
        <div class="muted">${escapeHtml(o.status || 'รอดำเนินการ')} • ${escapeHtml(proofText)}</div>
      </div>`
    )
    .join('');
  showToast('ค้นหาคำสั่งซื้อและบันทึกหลักฐานเรียบร้อย');
  });
}

// Sync Firebase Auth State & Load Products from Firestore
window.addEventListener('DOMContentLoaded', async () => {
  if (window.FirebaseStore) {
    window.FirebaseStore.onAuthChange((profile) => {
      if (profile) {
        state.user = profile;
        localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(profile));
        updateAuthUI();
      }
    });
    try {
      const fsProducts = await window.FirebaseStore.getProducts();
      if (Array.isArray(fsProducts) && fsProducts.length > 0 && !isPureLegacyStarterCatalog(fsProducts)) {
        firestoreLoadedProducts = true;
        PRODUCTS = fsProducts;
        renderProducts();
        renderCategoryDirectory();
      }
      const fsSiteCfg = await window.FirebaseStore.getSiteConfig();
      if (fsSiteCfg) applySiteConfig(fsSiteCfg);
      const fsCoupons = await window.FirebaseStore.getSettingDoc('coupons');
      if (fsCoupons && Array.isArray(fsCoupons.items)) {
        localStorage.setItem('another_tales_coupons', JSON.stringify(fsCoupons.items));
        renderCart();
      }
      const fsCats = await window.FirebaseStore.getSettingDoc('categories');
      if (fsCats && Array.isArray(fsCats.items) && fsCats.items.length > 0) {
        const migratedCats = migrateLegacyCategories(fsCats.items);
        localStorage.setItem('another_tales_categories', JSON.stringify(migratedCats));
        renderFilterTabs(migratedCats);
      }
      const fsPages = await window.FirebaseStore.getSettingDoc('pages');
      if (fsPages && Array.isArray(fsPages.items)) {
        state.customPages = fsPages.items;
        localStorage.setItem('another_tales_pages', JSON.stringify(fsPages.items));
        renderCustomPagesUI();
        renderProducts();
      }
      const fsBanners = await window.FirebaseStore.getSettingDoc('banners');
      if (fsBanners && Array.isArray(fsBanners.items) && fsBanners.items.length > 0) {
        localStorage.setItem('another_tales_banners', JSON.stringify({
          items: fsBanners.items,
          intervalMs: Number(fsBanners.intervalMs) || 3500,
        }));
        renderBannerCarousel(fsBanners.items, fsBanners.intervalMs);
      }
      const fsHowto = await window.FirebaseStore.getSettingDoc('howto');
      if (fsHowto && Array.isArray(fsHowto.items) && fsHowto.items.length > 0) {
        localStorage.setItem('another_tales_howto_videos', JSON.stringify(fsHowto.items));
      }
      let firestoreTeamItems = null;
      const fsTeam = await window.FirebaseStore.getSettingDoc('team');
      if (fsTeam && Array.isArray(fsTeam.items) && fsTeam.items.length > 0) {
        firestoreTeamItems = fsTeam.items;
      }
      if (window.AnotherTalesCore && typeof window.AnotherTalesCore.syncTeamWithGoogleSheetsFirst === 'function') {
        const syncedTeam = await window.AnotherTalesCore.syncTeamWithGoogleSheetsFirst(firestoreTeamItems);
        if (syncedTeam && Array.isArray(syncedTeam.items) && syncedTeam.items.length > 0) {
          syncHomeTeamGrid(syncedTeam.items);
        }
      } else if (firestoreTeamItems) {
        localStorage.setItem('another_tales_team', JSON.stringify(firestoreTeamItems));
        syncHomeTeamGrid(firestoreTeamItems);
      }
    } catch (err) {
      console.warn('Firestore products/config fallback to defaults:', err);
    }
  }
  if (state.sheetsUrl) {
    if (window.AnotherTalesCore && typeof window.AnotherTalesCore.syncTeamWithGoogleSheetsFirst === 'function') {
      const existingTeam = (() => {
        try { return JSON.parse(localStorage.getItem('another_tales_team') || 'null'); } catch (_) { return null; }
      })();
      const synced = await window.AnotherTalesCore.syncTeamWithGoogleSheetsFirst(existingTeam).catch(() => null);
      if (synced && Array.isArray(synced.items) && synced.items.length > 0) {
        syncHomeTeamGrid(synced.items);
      }
    }
    try {
      const [shCatsRes, shProdRes] = await Promise.all([
        sheetsGet({ action: 'categories' }).catch(() => null),
        sheetsGet({ action: 'products' }).catch(() => null),
      ]);
      if (shCatsRes && shCatsRes.ok && Array.isArray(shCatsRes.categories) && shCatsRes.categories.length > 0) {
        const curCats = getCustomCategories();
        const byId = new Map(curCats.map((c) => [c.id, c]));
        const mergedCats = shCatsRes.categories.map((sc) => ({
          ...(byId.get(sc.id) || {}),
          id: sc.id,
          title: sc.title || byId.get(sc.id)?.title || sc.id,
          icon: sc.icon || byId.get(sc.id)?.icon || '✦',
          description: sc.description || byId.get(sc.id)?.description || '',
          group: byId.get(sc.id)?.group || (sc.id === 'all' ? 'all' : (['another-company', 'guildgate'].includes(sc.id) ? 'collection' : 'category')),
          showOnHome: byId.get(sc.id)?.showOnHome !== false,
          bannerImage: byId.get(sc.id)?.bannerImage || DEFAULT_CATEGORY_BANNERS[sc.id] || 'assets/hero-banner.jpg',
          notice: byId.get(sc.id)?.notice || DEFAULT_CATEGORY_NOTICES[sc.id] || '',
        }));
        localStorage.setItem('another_tales_categories', JSON.stringify(mergedCats));
        renderFilterTabs(mergedCats);
        renderCategoryDirectory();
      }
      if (shProdRes && shProdRes.ok && Array.isArray(shProdRes.products) && shProdRes.products.length > 0 && !isPureLegacyStarterCatalog(shProdRes.products)) {
        const curById = new Map(PRODUCTS.map((p) => [p.id, p]));
        PRODUCTS = shProdRes.products.map((sp) => {
          const prev = curById.get(sp.id) || {};
          return normalizeCatalogProduct({
            ...prev,
            ...sp,
            image: prev.image || sp.image || '',
            creatorName: prev.creatorName || sp.creatorName || '',
            externalUrl: prev.externalUrl || sp.externalUrl || '',
            externalLabel: prev.externalLabel || sp.externalLabel || '',
          });
        });
        renderProducts();
        renderCategoryDirectory();
      }
    } catch (err) {
      console.warn('Google Sheets catalog sync warning:', err);
    }
  }
  if (!firestoreLoadedProducts && state.sheetsUrl) {
    await fetchProductsFromSheets();
  }
  PRODUCTS = (Array.isArray(PRODUCTS) ? PRODUCTS : []).map(normalizeCatalogProduct);
  reconcileCartWithCatalog({ pruneMissing: true });
  renderProducts();
  if (state.sheetsUrl && !localStorage.getItem('another_tales_site_config')) {
    try {
      const cfgRes = await sheetsGet({ action: 'siteConfig' });
      if (cfgRes && cfgRes.ok && cfgRes.config && Object.keys(cfgRes.config).length > 0) {
        applySiteConfig(cfgRes.config);
      }
    } catch (err) {
      console.warn('Sheets siteConfig fallback skipped:', err);
    }
  }
  loadReviews();
});

function applySiteConfig(cfg) {
  if (!cfg) return;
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
  if (cfg.heroPill) {
    const pill = document.querySelector('.hero-pill span:last-child');
    if (pill) pill.textContent = cfg.heroPill;
  }
  if (cfg.heroDesc) {
    const desc = document.querySelector('.hero-desc');
    if (desc) desc.textContent = cfg.heroDesc;
  }
  if ('heroImage' in cfg) {
    const img = document.querySelector('.hero-bg img');
    if (img) {
      const rawHero = String(cfg.heroImage || '').trim();
      if (!rawHero || rawHero === 'none') {
        img.classList.add('hidden');
        img.removeAttribute('data-at-media');
      } else {
        img.classList.remove('hidden');
        const api = window.AnotherTalesMedia;
        const refId = api ? api.parseMediaRef(rawHero) : '';
        if (refId) img.setAttribute('data-at-media', refId);
        else img.removeAttribute('data-at-media');
        img.src = api ? api.resolveMediaUrl(rawHero, 'assets/hero-banner.jpg') : rawHero;
      }
    }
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
  if (typeof cfg.freeShippingThreshold === 'number') {
    FREE_SHIPPING_THRESHOLD = cfg.freeShippingThreshold;
  }
  if (typeof cfg.shippingFee === 'number') {
    SHIPPING_FEE = cfg.shippingFee;
  }
  if (cfg.sheetsUrl && typeof cfg.sheetsUrl === 'string' && cfg.sheetsUrl.startsWith('https://script.google.com/')) {
    state.sheetsUrl = cfg.sheetsUrl;
    localStorage.setItem(STORAGE_KEYS.sheetsUrl, cfg.sheetsUrl);
    updateDbStatusUI();
  }
  const aboutBox = document.getElementById('cms-about-box');
  if (aboutBox) {
    const para = String(cfg.aboutParagraph || '').trim();
    aboutBox.classList.toggle('hidden', !para);
    const titleEl = document.getElementById('cms-about-title-el');
    const badgeEl = document.getElementById('cms-about-badge-el');
    const paraEl = document.getElementById('cms-about-paragraph-el');
    if (titleEl && cfg.aboutTitle) titleEl.textContent = cfg.aboutTitle;
    if (badgeEl && cfg.aboutBadge) badgeEl.textContent = cfg.aboutBadge;
    if (paraEl) paraEl.textContent = para;
  }
  renderCart();
}

let bannerCarouselIdx = 0;
let bannerCarouselTimer = null;
let bannerSlidesActive = [];
let bannerIntervalMs = 3500;

function updateBannerPosition() {
  const trackEl = document.getElementById('banner-track');
  const dotsWrap = document.getElementById('banner-dots');
  if (!trackEl || bannerSlidesActive.length === 0) return;
  if (bannerCarouselIdx < 0) bannerCarouselIdx = bannerSlidesActive.length - 1;
  if (bannerCarouselIdx >= bannerSlidesActive.length) bannerCarouselIdx = 0;
  trackEl.style.transform = `translate3d(-${bannerCarouselIdx * 100}%, 0, 0)`;
  if (dotsWrap) {
    dotsWrap.querySelectorAll('.banner-dot').forEach((dot, idx) => {
      const isActive = idx === bannerCarouselIdx;
      dot.classList.toggle('active', isActive);
      dot.setAttribute('aria-selected', String(isActive));
    });
  }
}

function restartBannerTimer() {
  if (bannerCarouselTimer) clearInterval(bannerCarouselTimer);
  if (bannerSlidesActive.length <= 1) return;
  bannerCarouselTimer = setInterval(() => {
    bannerCarouselIdx = (bannerCarouselIdx + 1) % bannerSlidesActive.length;
    updateBannerPosition();
  }, bannerIntervalMs);
}

function renderBannerCarousel(customSlides, customIntervalMs) {
  const carouselEl = document.getElementById('home-banner-carousel');
  const trackEl = document.getElementById('banner-track');
  const dotsWrap = document.getElementById('banner-dots');
  if (!carouselEl || !trackEl) return;

  const mediaApi = window.AnotherTalesMedia;
  const fallbackCfg = mediaApi ? mediaApi.getStoredBannerConfig() : { items: [], intervalMs: 3500 };
  const slides = Array.isArray(customSlides) && customSlides.length > 0 ? customSlides : fallbackCfg.items;
  if (!Array.isArray(slides) || slides.length === 0) return;

  bannerSlidesActive = slides;
  bannerIntervalMs = Math.max(1500, Number(customIntervalMs) || fallbackCfg.intervalMs || 3500);
  if (bannerCarouselIdx >= bannerSlidesActive.length) bannerCarouselIdx = 0;

  trackEl.innerHTML = bannerSlidesActive
    .map((s) => {
      const href = s.link || '/products';
      const img = s.image || 'assets/hero-banner.jpg';
      return `
        <a href="${escapeHtml(href)}" class="banner-slide">
          ${buildResolvedImgTag(img, s.title || 'Another Tales Banner', 'assets/hero-banner.jpg')}
          <div class="banner-slide-caption">
            ${s.badge ? `<span class="banner-slide-badge">✦ ${escapeHtml(s.badge)}</span>` : ''}
            ${s.title ? `<span class="banner-slide-title">${escapeHtml(s.title)}</span>` : ''}
            ${s.subtitle ? `<span class="banner-slide-subtitle">${escapeHtml(s.subtitle)}</span>` : ''}
            ${s.ctaLabel ? `<span class="banner-slide-cta">${escapeHtml(s.ctaLabel)}</span>` : ''}
          </div>
        </a>`;
    })
    .join('');

  if (dotsWrap) {
    dotsWrap.innerHTML = bannerSlidesActive
      .map(
        (s, idx) =>
          `<button type="button" class="banner-dot${idx === bannerCarouselIdx ? ' active' : ''}" data-slide-idx="${idx}" role="tab" aria-selected="${idx === bannerCarouselIdx}" aria-label="สไลด์ที่ ${idx + 1}"></button>`
      )
      .join('');
  }

  if (!carouselEl.dataset.bound) {
    carouselEl.dataset.bound = '1';
    const prevBtn = document.getElementById('banner-prev-btn');
    const nextBtn = document.getElementById('banner-next-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        bannerCarouselIdx = (bannerCarouselIdx - 1 + bannerSlidesActive.length) % bannerSlidesActive.length;
        updateBannerPosition();
        restartBannerTimer();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        bannerCarouselIdx = (bannerCarouselIdx + 1) % bannerSlidesActive.length;
        updateBannerPosition();
        restartBannerTimer();
      });
    }
    if (dotsWrap) {
      dotsWrap.addEventListener('click', (e) => {
        const dot = e.target.closest('[data-slide-idx]');
        if (!dot) return;
        bannerCarouselIdx = Number(dot.dataset.slideIdx) || 0;
        updateBannerPosition();
        restartBannerTimer();
      });
    }
    let touchStartX = 0;
    carouselEl.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0]?.clientX || 0;
    }, { passive: true });
    carouselEl.addEventListener('touchend', (e) => {
      const dx = (e.changedTouches[0]?.clientX || 0) - touchStartX;
      if (Math.abs(dx) > 40) {
        bannerCarouselIdx = dx < 0
          ? (bannerCarouselIdx + 1) % bannerSlidesActive.length
          : (bannerCarouselIdx - 1 + bannerSlidesActive.length) % bannerSlidesActive.length;
        updateBannerPosition();
        restartBannerTimer();
      }
    }, { passive: true });
  }

  updateBannerPosition();
  restartBannerTimer();
}

function recordPageVisit(pageName) {
  try {
    const raw = JSON.parse(localStorage.getItem('another_tales_analytics') || 'null') || {
      daily: {},
      pages: { 'index.html': 18, 'categories.html': 7, 'team.html': 9, 'recover.html': 3 },
    };
    const today = new Date().toISOString().slice(0, 10);
    raw.daily[today] = (raw.daily[today] || 11) + 1;
    raw.pages[pageName] = (raw.pages[pageName] || 0) + 1;
    localStorage.setItem('another_tales_analytics', JSON.stringify(raw));
  } catch (e) {}
}

// Spotlight hover tracking, Lore Quotes & Info Modals
productGrid.addEventListener('mousemove', (e) => {
  const card = e.target.closest('.product-card');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  card.style.setProperty('--my', `${e.clientY - rect.top}px`);
});

const LORE_QUOTES = [
  {
    "quote": "“ปฐมบทจุดเริ่มต้นของเรื่องราว — เมื่อทุกคนก้าวเข้าสู่โลกแห่ง Another Company”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "Another Company SS2",
    "episode": "ปฐมบท (คัตซีนเริ่มต้น)",
    "liveTitle": "Another company ปฐมบทจุดเริ่มต้นของเรื่องราว (คัตซีนเริ่มต้น)",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=Rig6La3djbA"
  },
  {
    "quote": "“ทำไมกัน... คำถามที่ยังคงก้องอยู่ในเงามืดของบทที่ 1”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 1",
    "liveTitle": "Another company คัตซีนบทที่1 ทำไมกัน",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=KpPgFL8tU7E"
  },
  {
    "quote": "“อดีตของโรเดียน... ความทรงจำเบื้องหลังที่ไม่อาจลบเลือนไปกับกาลเวลา”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 2",
    "liveTitle": "Another company คัตซีนบทที่2 อดีตของโรเดียน",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=QmYt232_RKc"
  },
  {
    "quote": "“ศึกตัดสินโครมเมอร์ปะทะชินแคร์ เมื่อศรัทธาและความจริงเข้าปะทะกัน!”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 3",
    "liveTitle": "Another company คัตซีนบทที่3 ศึกตัดสินโครมเมอร์ปะทะชินแคร์ (Remix)",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=e0LApgM63LQ"
  },
  {
    "quote": "“กางปีกแห่งการโบยบิน ทะยานข้ามทุกขีดจำกัดของโชคชะตา”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 4",
    "liveTitle": "Another company คัตซีนบทที่4 ปีกแห่งการโบยบิน (Remix)",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=S-OhHu9jNvQ"
  },
  {
    "quote": "“ไล่ล่าไอ่โจรขโมยคูปอง! จังหวะชุลมุนกลางค่ำคืนแห่ง Another Company”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 5.1",
    "liveTitle": "Another company คัตซีนบทที่5.1 ไอ่โจรขโมยคูปอง (Remix)",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=FwC495kYVuo"
  },
  {
    "quote": "“จงคว้าเอาไว้ออริเอล อย่าปล่อยให้ความหวังดับสูญ!”",
    "teamMember": "Kingjasdax TV & MayGamerTH (คัตซีนสตูดิโอ)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 5.2",
    "liveTitle": "Another company คัตซีนบทที่5.2 คว้าเอาไว้ออริเอล (Remix)",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=Sm46BgfZGj0"
  },
  {
    "quote": "“นามของข้าคือดอนกิโฆเต้! ผู้ไล่ตามความฝันใต้แสงจันทร์”",
    "teamMember": "Kingjasdax TV & MayGamerTH (คัตซีนสตูดิโอ)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 6",
    "liveTitle": "Another company คัตซีนบทที่6 นามของข้าคือดอนกิโฆเต้",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=UQy3K42EB2s"
  },
  {
    "quote": "“กิลด์จอมเวทย์ทั้ง 5 กิลด์ ที่คอยรับมือกับบางสิ่งที่มาจากต่างมิติ”",
    "teamMember": "Another Tales Studio (ทีมงานหลัก)",
    "project": "GuildGate SS1",
    "episode": "ตัวอย่างแมพโปรเจกต์",
    "liveTitle": "ตัวอย่างแมพโปรเจค GuildGate",
    "channel": "Another Tales Studio",
    "url": "https://www.youtube.com/@AnotherTalesporject",
    "videoUrl": "https://www.youtube.com/watch?v=5JbVJuGx-To"
  },
  {
    "quote": "“ก่อนจะเป็นผู้จัดการ... เรื่องราวเริ่มต้นขึ้นในปฐมบท Another Company ของโทคิวะ”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท Another company",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=Fts2q-bRQ2Y"
  },
  {
    "quote": "“อยู่ดีๆ ก็กลายเป็นผู้จัดการไปซะแล้ว!”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "EP.1",
    "liveTitle": "[🔴Live]Another company [Tokiwa] EP.1 อยู่ดีๆก็กลายเป็นผู้จัดการไปซ่ะแล้ว",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=H0j91WmaaY4"
  },
  {
    "quote": "“ลาก่อนรูบี้... ทุกการพบกันย่อมมีช่วงเวลาที่ต้องเอ่ยคำอำลา”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "EP.5",
    "liveTitle": "[🔴Live]Another company [Tokiwa] EP.5 ล่าก่อนรูบี้",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=MkqSDQw0N1c"
  },
  {
    "quote": "“ออกเดินทางเก็บกู้กิ่งทองท่ามกลางอันตรายที่รออยู่เบื้องหน้า”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "EP.8",
    "liveTitle": "[🔴Live]Another company [Tokiwa] EP.8 เก็บกู้กิ่งทอง",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=Nd6RmmvfVg0"
  },
  {
    "quote": "“ออริเอล เธอได้เลือกเส้นทางแล้วสินะ”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "EP.17",
    "liveTitle": "[🔴Live]Another company [Tokiwa] EP.17 ออริเอล เธอได้เลือกเส้นทางแล้วสินะ",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=cgi_rmqvgmA"
  },
  {
    "quote": "“จบสงคราม La Manchaland — ปิดฉากการต่อสู้ที่แลกมาด้วยทุกอย่าง”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "EP.24",
    "liveTitle": "[🔴Live]Another company [Tokiwa] EP.24 จบสงคราม la manchaland",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=Cs__mX_61ZQ"
  },
  {
    "quote": "“จบแล้วหรอก?... คำถามทิ้งท้ายในบทสรุปอันเงียบงัน”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Another Company SS2",
    "episode": "EP.29",
    "liveTitle": "[🔴Live]Another company [Tokiwa] EP.29 จบแล้วหรอก?",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=0JlEcIspZkQ"
  },
  {
    "quote": "“การเดินทางครั้งใหม่ของเรนจิได้เริ่มต้นขึ้นแล้วในโลก GuildGate”",
    "teamMember": "Tokiwa Night (บท: เรนจิ)",
    "project": "GuildGate SS1",
    "episode": "EP.1",
    "liveTitle": "[🔴Live] Guild Gate : EP1 การเดินทางครั้งใหม่ของเรนจิ",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=uRas99ANp_M"
  },
  {
    "quote": "“ตอนนี้เจ้าเป็นอิสระแล้ว — พันธนาการที่ถูกปลดปล่อย”",
    "teamMember": "Tokiwa Night (บท: เรนจิ)",
    "project": "GuildGate SS1",
    "episode": "EP.6",
    "liveTitle": "[🔴Live] Guild Gate [เรนจิ]: EP6 ตอนนี้เจ้าเป็นอิสระแล้ว",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=-Thaxp2Uwls"
  },
  {
    "quote": "“จะเปิดสงครามกับข้าจริงๆ หรอก!?”",
    "teamMember": "Tokiwa Night (บท: เรนจิ)",
    "project": "GuildGate SS1",
    "episode": "EP.16",
    "liveTitle": "[🔴Live] Guild Gate [เรนจิ]: EP16 จะเปิดสงครามกับข้าจริงๆหรอก",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=YB3lRzsF60U"
  },
  {
    "quote": "“แสงสว่างคือสายสัมพันธ์ที่เชื่อมโยงพวกเราทุกคนไว้ด้วยกัน”",
    "teamMember": "Tokiwa Night (บท: ชินจิโร่)",
    "project": "Kaiju Force",
    "episode": "คัตซีน • EP.13",
    "liveTitle": "Kaiju force คัดซีน แสงสว่างคือสายสัมพันธ์",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=pRfM8_OySRo"
  },
  {
    "quote": "“ยังเร็วไป 2 หมื่นปี! ก่อนจะก้าวข้ามหน่วย 4 ของชินจิโร่”",
    "teamMember": "Tokiwa Night (บท: ชินจิโร่)",
    "project": "Kaiju Force",
    "episode": "EP.19",
    "liveTitle": "[🔴Live] kaijuforce [ชินจิโร่]: Ep19 ยังเร็วไป 2 หมื่นปี!",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=d45wuH6r4VU"
  },
  {
    "quote": "“Remember who you are — จงจำไว้ว่าตัวเองเป็นใคร”",
    "teamMember": "Tokiwa Night (โทคิวะ)",
    "project": "Kaiju Force Shorts",
    "episode": "Shorts",
    "liveTitle": "remember who you are",
    "channel": "Tokiwa Night",
    "url": "https://www.youtube.com/@Tokiwa_night",
    "videoUrl": "https://www.youtube.com/watch?v=f3LZ0P6i-fU"
  },
  {
    "quote": "“ภารกิจแรกของ Hyunjin ใน Another Company ได้เปิดฉากขึ้นแล้ว!”",
    "teamMember": "_GzzK_ (บท: Hyunjin)",
    "project": "Another Company SS2",
    "episode": "EP.2",
    "liveTitle": "[🔴Live] [ Anothertales SS2 ] Another Company | Ep.2 ภารกิจแรก",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=YQi8L1b7C1g"
  },
  {
    "quote": "“เฝ้าหาคำตอบท่ามกลางปริศนาที่ยังไม่คลี่คลาย”",
    "teamMember": "_GzzK_ (บท: Hyunjin)",
    "project": "Another Company SS2",
    "episode": "EP.6",
    "liveTitle": "[🔴Live] [ Anothertales SS2 ] Another Company | Ep.6 เฝ้าหาคำตอบ",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=6T1aG_mEpwE"
  },
  {
    "quote": "“สายลมกำลังเปลี่ยนทิศ — สัญญาณเตือนก่อนพายุครั้งใหญ่จะมาถึง”",
    "teamMember": "_GzzK_ (บท: Hyunjin)",
    "project": "Another Company SS2",
    "episode": "EP.13",
    "liveTitle": "[🔴Live] [ Anothertales SS2 ] Another Company | Ep.13 สายลมกำลังเปลี่ยนทิศ",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=0vKi5Qz3a4g"
  },
  {
    "quote": "“จงบินไปเถิดสหายข้า... ปลดปล่อยความหวังสู่ฟากฟ้า”",
    "teamMember": "_GzzK_ (บท: Hyunjin)",
    "project": "Another Company SS2",
    "episode": "EP.16",
    "liveTitle": "[🔴Live] [ Anothertales SS2 ] Another Company | Ep.16 จงบินไปเถิดสหายข้า",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=awFIuSscF-k"
  },
  {
    "quote": "“วาฬทมิฬปรากฏตัว — เงาทะมึนกลางห้วงมหรรณพ”",
    "teamMember": "_GzzK_ (บท: Hyunjin)",
    "project": "Another Company SS2",
    "episode": "EP.18",
    "liveTitle": "[🔴Live] [ Anothertales SS2 ] Another Company | Ep.18 วาฬทมิฬ",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=LmWeww7gKio"
  },
  {
    "quote": "“หมดเวลาแล้วสินะ... เมื่อเส้นทางเดินมาถึงจุดตัดสิน”",
    "teamMember": "_GzzK_ (บท: Hyunjin)",
    "project": "Another Company SS2",
    "episode": "EP.23",
    "liveTitle": "[🔴Live] [ Anothertales SS2 ] Another Company | Ep.23 หมดเวลาแล้วสินะ",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=jhgIHTN8zS4"
  },
  {
    "quote": "“จุดเริ่มต้นนายช่างใหญ่แห่ง T.O.Corp ผู้สร้างเทคโนโลยีค้ำจุนกิลด์”",
    "teamMember": "_GzzK_ (บท: ธีโอ)",
    "project": "GuildGate SS1",
    "episode": "EP.1",
    "liveTitle": "[🔴Live] [ Anothertales SS1 ] Guild Gate | Ep.1 จุดเริ่มนายช่างใหญ่ของ T.O.Corp",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=2AXmbCIq8WE"
  },
  {
    "quote": "“ผ่านมา 3 ปีแล้วสินะ — โลกและผู้คนต่างเปลี่ยนไปนับตั้งแต่ประตูเปิด”",
    "teamMember": "_GzzK_ (บท: ธีโอ)",
    "project": "GuildGate SS1",
    "episode": "Act.2 • EP.10",
    "liveTitle": "[🔴Live] [ Anothertales SS1 ] Guild Gate | Ep.10 [Act.2] ผ่านมา 3 ปีแล้วสินะ",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=MHAsz1HzGPA"
  },
  {
    "quote": "“ได้เวลาแล้วสินะ... ถึงคราปิดฉาก Act 2 เพื่อก้าวสู่บทสุดท้าย”",
    "teamMember": "_GzzK_ (บท: ธีโอ)",
    "project": "GuildGate SS1",
    "episode": "Act.2 • EP.18 (END Act.2)",
    "liveTitle": "[🔴Live] [ Anothertales SS1 ] Guild Gate | Ep.18 [Act.2] ได้เวลาแล้วสินะ [END Act.2]",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=pz4tA94yu04"
  },
  {
    "quote": "“กลับสู่ความสงบ — บทสรุปการเดินทางของธีโอใน GuildGate”",
    "teamMember": "_GzzK_ (บท: ธีโอ)",
    "project": "GuildGate SS1",
    "episode": "EP.END",
    "liveTitle": "[🔴Live] [ Anothertales SS1 ] Guild Gate | Ep.END... กลับสู่ความสงบ",
    "channel": "_GzzK_",
    "url": "https://www.youtube.com/@_gzzk_9284",
    "videoUrl": "https://www.youtube.com/watch?v=hX_IPgLXHhE"
  },
  {
    "quote": "“แอลลี่จบโรลแล้ว มีโอกาสหน้าจะได้เจอกันอีกน้า”",
    "teamMember": "_AnniaChibi (บท: แอลลี่)",
    "project": "Roleplay & Community",
    "episode": "โพสต์ชุมชน",
    "liveTitle": "โพสต์ชุมชน — พน แอลลี่จบโรลแล้ว มีโอกาศครั้งหน้า จะได้เจอกันอีกน้า",
    "channel": "_AnniaChibi",
    "url": "https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4",
    "videoUrl": "https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4/posts"
  },
  {
    "quote": "“มาสร้างเซิฟกัน SS2 — จุดเริ่มต้นของโลกใหม่ที่ชวนทุกคนมาร่วมสนุก”",
    "teamMember": "_AnniaChibi",
    "project": "SPONGE SMP SS2",
    "episode": "SS2",
    "liveTitle": "มาสร้างเซิฟกัน SS2",
    "channel": "_AnniaChibi",
    "url": "https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4",
    "videoUrl": "https://www.youtube.com/watch?v=nDS-g_iOY3M"
  },
  {
    "quote": "“ก่อร่างสร้างโลกต่อใน EP.2 พร้อมกติกาเดียวคือเข้าเล่นด้วยรอยยิ้มและไม่เกรียน”",
    "teamMember": "_AnniaChibi",
    "project": "SPONGE SMP SS2",
    "episode": "SS2 EP.2",
    "liveTitle": "มาสร้างเซิฟกัน SS2 EP2",
    "channel": "_AnniaChibi",
    "url": "https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4",
    "videoUrl": "https://www.youtube.com/watch?v=GdqfRWuJDtg"
  },
  {
    "quote": "“แวะพักจากการโรลมายคราฟ มาสนุกกันต่อในโลก Roblox”",
    "teamMember": "_AnniaChibi",
    "project": "Roblox Gameplay",
    "episode": "วิดีโอล่าสุด",
    "liveTitle": "มาเล่น Roblox",
    "channel": "_AnniaChibi",
    "url": "https://www.youtube.com/@%E0%B8%AD%E0%B8%B1%E0%B8%99%E0%B9%80%E0%B8%99%E0%B8%B5%E0%B8%A2%E0%B8%8A%E0%B8%B4%E0%B8%9A%E0%B8%B4",
    "videoUrl": "https://www.youtube.com/watch?v=zEY5D9eQhjs"
  },
  {
    "quote": "“BOBBY รายงานตัว! ก้าวแรกเข้าสู่ Another Company”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: BOBBY)",
    "project": "Another Company SS2",
    "episode": "EP.01",
    "liveTitle": "【🔴Live 】ANOTHERCOMPANY EP 01 I BOBBY",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=JiUB_hL5NqE"
  },
  {
    "quote": "“ลุยภารกิจต่อเนื่องใน EP.02 ของ BOBBY พร้อมกฎเหล็กประจำไลฟ์คือให้เกียรติกัน”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: BOBBY)",
    "project": "Another Company SS2",
    "episode": "EP.02",
    "liveTitle": "【🔴Live 】ANOTHERCOMPANY EP 02 I BOBBY",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=wL7_doj5DD4"
  },
  {
    "quote": "“กำเนิดนักรบแห่งแสง — ซามิราอิ ยูโตะ กับการตื่นขึ้นของพลังใหม่”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: SAMIRAI YUTO)",
    "project": "Kaiju Force",
    "episode": "EP.1",
    "liveTitle": "【🔴Live 】 KAIJU FORCE EP 1 กำเนิดนักรบแห่งแสง I SAMIRAI YUTO",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=_93PO8yI0Tc"
  },
  {
    "quote": "“เมตตา...หรอ? — คำถามที่ดังขึ้นท่ามกลางการต่อสู้”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: SAMIRAI YUTO)",
    "project": "Kaiju Force",
    "episode": "EP.3",
    "liveTitle": "【🔴Live 】 KAIJU FORCE EP 3 เมตตา...หรอ? I SAMIRAI YUTO",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=yeV1i6pGnFY"
  },
  {
    "quote": "“สายสัมพันธ์ของลูกผู้ชาย ที่แข็งแกร่งยิ่งกว่าคมดาบ”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: SAMIRAI YUTO)",
    "project": "Kaiju Force",
    "episode": "EP.8",
    "liveTitle": "【🔴Live 】 KAIJU FORCE EP 8  I SAMIRAI YUTO I สายสัมพันธ์ของลูกผู้ชาย",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=SCYlc7Ta52s"
  },
  {
    "quote": "“งานวิจัยของฉันก็เพื่อบางสิ่ง... เบื้องหลังความลับของโอวาราโนะ ซามิ”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: โอวาราโนะ ซามิ)",
    "project": "Pocket Journey",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท โอวาราโนะ ซามิ \"งานวิจัยของฉันก็เพื่อบ้างสิ่ง\" [ Pocket Journey ]",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=5XgxHNUfc40"
  },
  {
    "quote": "“ชีวิตก็เหมือนกล้อง — บันทึกทุกความทรงจำในปฐมบทของ Samuel Photograve”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: Samuel)",
    "project": "Borderland SMP",
    "episode": "ปฐมบท",
    "liveTitle": "[Borderland] ปฐมบท | Samuel Photograve",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=F4cSoGGt81M"
  },
  {
    "quote": "“นี่คืออสูรที่เต็มไปด้วยการทำลายล้าง — เสียงคำรามจากปฐมบท Destoroyah”",
    "teamMember": "SAMVERLATE (ซอมบี้ • บท: Destoroyah)",
    "project": "SkyRealms",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท : Destoroyah I SkyRealms",
    "channel": "SAMVERLATE",
    "url": "https://www.youtube.com/@samverlate",
    "videoUrl": "https://www.youtube.com/watch?v=Qmd9kIYZLGE"
  },
  {
    "quote": "“เบื้องหลังหัวใจวาฬและการทำแอนิเมชั่นคัตซีน ที่ใช้เวลาปั้นโมเดลและจัดฉากนานกว่า 5 เดือน”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "Another Company SS2",
    "episode": "เบื้องหลังคัตซีน Ep.1",
    "liveTitle": "เบื้องหลังของคัตซีนแอนนิเมชั่น โปรเจ็ค AnotherCompany Ep.1 เบื้องหลังหัวใจวาฬ + เหตุผลที่หายไป",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=fdKBlFxNVXs"
  },
  {
    "quote": "“มุมมองกล้องโดรนตรวจตราเรียลไทม์ เก็บทุกช็อตเหตุการณ์สำคัญในโลก Another Company”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "Another Company SS2",
    "episode": "Ep.1–3 (กล้องโดรน)",
    "liveTitle": "[🔴Live] Anothercompany Ep.1 (กล้องโดรนมุมมองเรียลไทม์) ไม่ได้โรลนะครับเป็นกล้องตรวจตรา",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=P_tgiNZcA9g"
  },
  {
    "quote": "“ฉันขอฝากที่เหลือกับนายด้วย!”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "Ep.2",
    "liveTitle": "[🔴Live] Guildgate Ep.2 ฉันขอฝากที่เหลือกับนายด้วย (ตูมึน)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=6BSDMKb75d4"
  },
  {
    "quote": "“พวกเราผิดอะไร... ทำไมต้องเกิดเรื่องแบบนี้ขึ้นกับกิลด์ของเรา”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "Ep.6",
    "liveTitle": "[🔴Live] Guildgate Ep.6 พวกเราผิดอะไร (ทำไมต้องเกิดเรื่องแบบนี้)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=TYGiU7kT-RE"
  },
  {
    "quote": "“ผ่านมา 3 ปีแล้วสินะ — รอยแผลและคำสัญญาใน GuildGate”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "Ep.7",
    "liveTitle": "[🔴Live] Guildgate Ep.7 ผ่านมา3ปีแล้วสินะ",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=smQZc-K-cPI"
  },
  {
    "quote": "“ได้เวลาเอาคืนที่ทำกับกิลด์ ฉันจะบี้ทั้ง 2 กิลด์ให้เละ!”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "Ep.12 (ภาคศึกสงคราม)",
    "liveTitle": "[🔴Live] Guildgate Ep.12 ได้เวลาเอาคืนที่ทำกับกิลด์ฉันจะบี้ทั้ง2กิลด์ให้เละ (ภาคศึกสงคราม)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=N9TG6SfIbDc"
  },
  {
    "quote": "“พวกเราผ่านมา 7 ปีแล้ว แต่โลกนั้นเพิ่งผ่านมาแค่ 7 เดือน!”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "Ep.17 (ภาคศึกกิลด์มืด)",
    "liveTitle": "[🔴Live] Guildgate Ep.17 พวกเราผ่านมา7ปีแล้วโลกนั้นผ่านมา7เดือน (ภาคศึกกิลด์มืด)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=wUGUaa6Emcc"
  },
  {
    "quote": "“ศึกตัดสินดามะปะทะชิรากิ กลางเทศกาลมังกรคลั่ง!”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "คัตซีน (เทศกาลมังกรคลั่ง)",
    "liveTitle": "Guildgate คัดซีน ศึกตัดสินดามะปะทะชิรากิ (ช่วงเทศกาลมังกรคลั่ง)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=jwjFZ-Patzo"
  },
  {
    "quote": "“ศึกตัดสินดามะปะทะโลเกีย — เดิมพันชะตากรรมในช่วงสงครามสุดท้าย”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "คัตซีน (ศึกสงครามสุดท้าย)",
    "liveTitle": "Guildgate คัดซีน ศึกตัดสินดามะปะทะโลเกีย (ช่วงศึกสงครามสุดท้าย)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=2EW6J9vZnxA"
  },
  {
    "quote": "“จบแล้วสินะ... บทอวสานที่ปิดม่านตำนาน GuildGate อย่างสมบูรณ์”",
    "teamMember": "Kingjasdax TV (ขิง)",
    "project": "GuildGate SS1",
    "episode": "Ep.24 (อวสาน)",
    "liveTitle": "[🔴Live] Guildgate Ep.24 จบแล้วสินะ (อวสาน)",
    "channel": "Kingjasdax TV",
    "url": "https://www.youtube.com/@KingjasdaxTV",
    "videoUrl": "https://www.youtube.com/watch?v=Rmf9WeDGJAs"
  },
  {
    "quote": "“ยินดีที่ได้รู้จัก นกน้อยทั้งหลาย — จุดเริ่มต้นการเดินทางของ Alriel”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Alriel)",
    "project": "Another Company SS2",
    "episode": "EP.1",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | Alriel | EP.1 จุดเริ่มต้น",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=oihezGQPbd0"
  },
  {
    "quote": "“เรื่องเล่าของโรเดียน — เงาอดีตที่บอกต่อกันในคืนแห่งภารกิจ”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Alriel)",
    "project": "Another Company SS2",
    "episode": "EP.8",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | Alriel | EP.8 เรื่องเล่า โรเดียน",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=vkNNmV9M1xQ"
  },
  {
    "quote": "“ความแข็งแกร่งที่แท้จริงคืออะไร? — คำถามที่ออริเอลต้องค้นหาคำตอบด้วยตัวเอง”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Alriel)",
    "project": "Another Company SS2",
    "episode": "EP.10",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | Alriel | EP.10 ความแข็งแกร่งคืออะไร?",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=TFXX3xqHo_8"
  },
  {
    "quote": "“จุดเริ่มต้นของสวนสนุก — เสียงหัวเราะที่ซ่อนความลึกลับเอาไว้”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Alriel)",
    "project": "Another Company SS2",
    "episode": "EP.24",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | Alriel | EP.24 จุดเริ่มต้นของสวนสนุก",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=2BBf4r5z770"
  },
  {
    "quote": "“วาระสุดท้ายของรามันชา — วินาทีสำคัญก่อนม่านศึกใหญ่ปิดฉากลง”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Alriel)",
    "project": "Another Company SS2",
    "episode": "EP.28",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | Alriel | EP.28 วาระสุดท้ายของรามันชา",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=gFrckMd4eyU"
  },
  {
    "quote": "“ครั้งสุดท้ายของเฟล — บทส่งท้ายที่ตราตรึงใจผู้ชมทุกคน”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Alriel)",
    "project": "Another Company SS2",
    "episode": "EP.33 (END)",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | Alriel | EP.33 ครั้งสุดท้ายของเฟล ( END ) - 2",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=Z5VPWaCso3g"
  },
  {
    "quote": "“อย่าให้มีครั้งที่ 2! — คำเตือนสั้นๆ แต่จริงจังจากรูน”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: รูน)",
    "project": "GuildGate SS1 Shorts",
    "episode": "Shorts",
    "liveTitle": "อย่าให้ครั้งที่ 2 #guildgateรูน #guild_gate #anothertales_projectsss1#another_tales",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=V4JOtiX7U_s"
  },
  {
    "quote": "“ได้เวลาฮีโร่!!! — เมื่อถึงคราวที่ทุกคนต้องยืนหยัดปกป้องแสงสุดท้าย”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Hika)",
    "project": "Kaiju Force",
    "episode": "ACE3 • Ep.30",
    "liveTitle": "[🔴LIVE] 𝕂𝕒𝕚𝕛𝕦𝕗𝕠𝕔𝕖 | Hika | ACE3 Ep.30 ได้เวลา ฮีโร่!!!",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=bY_kd9e_4Ys"
  },
  {
    "quote": "“ฮิบากิ ฮิกะ ออกโรง — เรื่องราวปฐมบทก่อนเข้าสู่สนามรบ Kaiju Force”",
    "teamMember": "MultiNa_RP (ฟาร์ • บท: Hika)",
    "project": "Kaiju Force",
    "episode": "Prologue Trailer",
    "liveTitle": "Prologue Trailer | 𝐊𝐚𝐢𝐣𝐮 𝐅𝐨𝐫𝐜𝐞 Hibaki Hika [ ฮิบากิ ฮิกะ ]",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=Y0ZOCwnwmaQ"
  },
  {
    "quote": "“เธอไม่จำเป็นต้องเก็บสัญญานั้นอีกต่อไปแล้วนะ ริโกะ”",
    "teamMember": "MultiNa_RP (ฟาร์)",
    "project": "The Last Light Over Akashi",
    "episode": "Shorts",
    "liveTitle": "เธอไม่จำเป็นต้องเก็บสัญญานั้นอีกต่อไปแล้วนะ ริโกะ#akashihighschool #thelastlightoverakashi#minecraft",
    "channel": "MultiNa_RP",
    "url": "https://www.youtube.com/@MultiNa_Ch",
    "videoUrl": "https://www.youtube.com/watch?v=QMMyxsFjc6k"
  },
  {
    "quote": "“มันเริ่มขึ้นแล้วสินะ — ก้าวแรกของ This ในเกมแห่ง Another Company”",
    "teamMember": "Amosim (บท: This)",
    "project": "Another Company SS2",
    "episode": "EP.2",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | This  | มันเริ่มขึ้นแล้วสินะ  EP.2",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=-zYrlW4KzVI"
  },
  {
    "quote": "“เริ่มสู่บทใหม่ — เมื่อภารกิจทวีความเข้มข้นขึ้นทุกขณะ”",
    "teamMember": "Amosim (บท: This)",
    "project": "Another Company SS2",
    "episode": "EP.11",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | This  | เริ่มสู่บทใหม่ EP.11",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=gAyt42k84WE"
  },
  {
    "quote": "“ฉันมาหยุดสงครามนี้! — คำประกาศกร้าวของ This กลางสมรภูมิ”",
    "teamMember": "Amosim (บท: This)",
    "project": "Another Company SS2",
    "episode": "EP.16",
    "liveTitle": "[🔴LIVE] 𝙰𝚗𝚘𝚝𝚑𝚎𝚛𝚌𝚘𝚖𝚙𝚊𝚗𝚢 | This  | ฉันมาหยุดสงครามนี้ EP.16",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=jZYK24hIlhI"
  },
  {
    "quote": "“รวมตัวคนฮา! จุดเริ่มต้นความปั่นป่วนก่อนที่กิลด์จะเปิด”",
    "teamMember": "Amosim",
    "project": "GuildGate SS1",
    "episode": "ตอนที่ 0",
    "liveTitle": "[ Guild Gate SS1 ]  ตอนที่ 0 รวมตัวคนฮา",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=LK30pVJR8u8"
  },
  {
    "quote": "“เริ่มต้นชีวิตใหม่ในโลกแฟนตาซีแห่ง GuildGate Season I”",
    "teamMember": "Amosim",
    "project": "GuildGate SS1",
    "episode": "ตอนที่ 1",
    "liveTitle": "[ Guild Gate SS1 ]  ตอนที่ 1 เริ่มต้นชีวิตใหม่",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=RiH1jd_vltU"
  },
  {
    "quote": "“จงตายอยู่ที่นี่ซะ — คำประกาศศึกสุดเดือดของชิรากิ!”",
    "teamMember": "Amosim (บท: ชิรากิ)",
    "project": "GuildGate SS1",
    "episode": "Ch.1 • EP.4",
    "liveTitle": "[ Guild Gate SS1 ] [ Ch.1 ] EP. 4 จงตายอยู่ที่นี้ซะ ( ชิรากิ ) ///",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=PI-T1r1X3Fo"
  },
  {
    "quote": "“แตกยกกิลด์! ความวุ่นวายขั้นสุดในศึก Chapter 3”",
    "teamMember": "Amosim",
    "project": "GuildGate SS1",
    "episode": "Ch.3 • EP.2",
    "liveTitle": "[ Guild Gate SS1 ] [ Ch.3 ] EP. 2 แตกยกิลค์",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=Epb9MPntzP0"
  },
  {
    "quote": "“วันสุดท้ายแล้วสินะ — ท้องฟ้ายามเย็นก่อนร่ำลา GuildGate SS1”",
    "teamMember": "Amosim",
    "project": "GuildGate SS1",
    "episode": "Ch.3 • EP.8",
    "liveTitle": "[ Guild Gate SS1 ] [ Ch.3 ] EP. 8 วันสุดท้ายแล้วสินะ",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=DOIHYOB9j44"
  },
  {
    "quote": "“คัตซีนจบโปรเจกต์ Guild Gate SS1 บทสรุปที่ทีมงานร่วมแรงร่วมใจกันสร้างจนสำเร็จ”",
    "teamMember": "Amosim",
    "project": "GuildGate SS1",
    "episode": "คัตซีนจบโปรเจกต์",
    "liveTitle": "คัดซีบจบโปรเจค Guild Gate SS1",
    "channel": "Amosim",
    "url": "https://www.youtube.com/@Amosim-0",
    "videoUrl": "https://www.youtube.com/watch?v=q4ha4kOW3pQ"
  },
  {
    "quote": "“ก้าวแรกของดอนใน Another Company พร้อมความปั่นและเสน่ห์เฉพาะตัว”",
    "teamMember": "RIN_CH (บท: ดอน)",
    "project": "Another Company SS2",
    "episode": "EP.1",
    "liveTitle": "Anothercompany  EP. 1  Don",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=XyjtQH3Otgk"
  },
  {
    "quote": "“เดินทางไกลมาจนถึง EP.24 ของดอน พร้อมความผูกพันของเหล่าสหาย”",
    "teamMember": "RIN_CH (บท: ดอน)",
    "project": "Another Company SS2",
    "episode": "EP.24",
    "liveTitle": "Anothercompany EP. 24 Don",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=b46IgLHy7lM"
  },
  {
    "quote": "“แอบส่องหลังบ้าน Crimsonrose กิลด์แห่งกุหลาบแดง”",
    "teamMember": "RIN_CH (บท: เวลโรซา เวย์โรส • โรส)",
    "project": "GuildGate SS1",
    "episode": "EP.7",
    "liveTitle": "【LIVE】 Guild Gate EP.7 หลังบ้านCrimsonrose",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=KVtdvjOfq9A"
  },
  {
    "quote": "“ห้ะ เจ้า...... — จังหวะช็อกเกินคาดกลางสตรีม Guild Gate”",
    "teamMember": "RIN_CH (บท: เวลโรซา เวย์โรส • โรส)",
    "project": "GuildGate SS1",
    "episode": "EP.21",
    "liveTitle": "【LIVE】Guild Gate EP. 21  ห้ะ เจ้า......",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=OVe_PRFHeB8"
  },
  {
    "quote": "“ป๊าาาาาาาา! — เสียงเรียกสุดฮาปนซึ้งของโรสแห่ง Crimsonrose”",
    "teamMember": "RIN_CH (บท: เวลโรซา เวย์โรส • โรส)",
    "project": "GuildGate SS1",
    "episode": "EP.26",
    "liveTitle": "【LIVE】Guild Gate EP. 26 เวลโรซา เวย์โรส ( โรส ) ป๊าาาาาาาาา",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=vqM2b5YHPBI"
  },
  {
    "quote": "“ปิดฉากเรื่องราวของเวลโรซา เวย์โรส (โรส) ใน GuildGate อย่างสมบูรณ์”",
    "teamMember": "RIN_CH (บท: เวลโรซา เวย์โรส • โรส)",
    "project": "GuildGate SS1",
    "episode": "EP.จบ",
    "liveTitle": "【LIVE】Guild Gate EP. จบ เวลโรซา เวย์โรส ( โรส )",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=OfV1iQD1G-0"
  },
  {
    "quote": "“เพลิงที่ไม่มีวันตาย — ปฐมบทอิฟริตไคจู อสูรใต้พิภพ”",
    "teamMember": "RIN_CH (บท: ริน อิฟริตไคจู)",
    "project": "Monsters Awaken",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท RIN อิฟริตไคจู อสูรใต้พิภพ | MONSTER AWAKEN",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/watch?v=5HwH_M6r-sM"
  },
  {
    "quote": "“สีไวน์แดง หญิงสาวที่ชอบดอกกุหลาบ”",
    "teamMember": "RIN_CH (บท: โรซี่ / โรส)",
    "project": "โพสต์ชุมชน RIN_CH",
    "episode": "โพสต์ชุมชน",
    "liveTitle": "โพสต์ชุมชน — \"สีไวน์แดง หญิงสาวที่ชอบดอกกุหลาบ\"",
    "channel": "RIN_CH",
    "url": "https://www.youtube.com/@RIN_CH_15",
    "videoUrl": "https://www.youtube.com/@RIN_CH_15/posts"
  },
  {
    "quote": "“เกิดไรขึ้น.. (บึ้น = ปิดสตรีม) — ความท้าทายสุดฮาตั้งแต่วันแรกของไป๋ถิง!”",
    "teamMember": "Ken_kenta (บท: ไป๋ถิง)",
    "project": "GuildGate SS1",
    "episode": "EP.1",
    "liveTitle": "[🔴Live] Guild Gate: EP1 เกิดไรขึ้น.. (บึ้น=ปิดตรีม)",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=LDyjJ1qjcNg"
  },
  {
    "quote": "“ว้าววววว — ผจญภัยต่อใน GuildGate พร้อมชาเลนจ์บึ้นเท่ากับปิดสตรีม”",
    "teamMember": "Ken_kenta (บท: ไป๋ถิง)",
    "project": "GuildGate SS1",
    "episode": "EP.2",
    "liveTitle": "[🔴Live] Guild Gate: EP2 ว้าววววว (บึ้น=ปิดตรีม)",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=sStkwGwcx48"
  },
  {
    "quote": "“ดีจ้า หล่าชื่อ สายพิน พิณรดา ณนคร ยินดีที่รู้จักนะจ้ะ”",
    "teamMember": "Ken_kenta (บท: สายพิน พิณรดา ณนคร)",
    "project": "Yamlang SS1",
    "episode": "ปฐมบท",
    "liveTitle": "♬ ปฐมบท พิณรดา ณนคร  : Yamlang",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=M2C55mBXvoA"
  },
  {
    "quote": "“ปฐมบทของอีวาน เอเวอร์ฮาร์ต ก่อนเข้าสู่โลกที่ศรัทธาถูกทดสอบ”",
    "teamMember": "Ken_kenta (บท: Evan Everhart)",
    "project": "TheDivisionØ",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท Evan Everhart l TheDivisionØ",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=xqMZ5dbHlRM"
  },
  {
    "quote": "“I have lost faith in God — วันที่ความหวังและศรัทธาสั่นคลอนถึงขีดสุด”",
    "teamMember": "Ken_kenta (บท: Evan Everhart)",
    "project": "TheDivisionØ",
    "episode": "EP.16",
    "liveTitle": "[🔴𝗟𝗶𝘃𝗲] TheDivisionØ : Evan Everhart ep 16   \"I have lost faith in God\"",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=8FdBRr4CQIQ"
  },
  {
    "quote": "“I’ll endure it. — ไม่ว่าจะเจ็บปวดแค่ไหน ฉันก็จะอดทนข้ามมันไปให้ได้”",
    "teamMember": "Ken_kenta (บท: Evan Everhart)",
    "project": "TheDivisionØ",
    "episode": "EP.18",
    "liveTitle": "[🔴𝗟𝗶𝘃𝗲] TheDivisionØ : Evan Everhart ep 18  \"I’ll endure it.\"",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=rDsBEUsLyD8"
  },
  {
    "quote": "“I'm not dead yet! — ฉันยังไม่ตายง่ายๆ หรอกนะ!”",
    "teamMember": "Ken_kenta (บท: Evan Everhart)",
    "project": "TheDivisionØ",
    "episode": "EP.21.1",
    "liveTitle": "[🔴𝗟𝗶𝘃𝗲] TheDivisionØ : Evan Everhart ep 21.1 \" I'm not dead yet! \"",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=uUHtQ7P2bVk"
  },
  {
    "quote": "“ปิดฉากการเดินทางของ Evan Everhart ใน Ep End ของ TheDivisionØ”",
    "teamMember": "Ken_kenta (บท: Evan Everhart)",
    "project": "TheDivisionØ",
    "episode": "EP.22 (End)",
    "liveTitle": "[🔴𝗟𝗶𝘃𝗲] TheDivisionØ : Evan Everhart ep 22 \"Ep End\"",
    "channel": "Ken_kenta",
    "url": "https://www.youtube.com/@Goodnight-as",
    "videoUrl": "https://www.youtube.com/watch?v=kIUOiD47daU"
  },
  {
    "quote": "“เกิดอะไรขึ้นในเมือง — ปริศนาที่จู่ๆ ก็ถาโถมเข้ามาในยามค่ำคืน”",
    "teamMember": "MayGamerTH (เมย์)",
    "project": "Dayandnight",
    "episode": "EP.13",
    "liveTitle": "[🔴Live] Dayandnight Ep.13   เกิดอะไรขึ้นในเมือง",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=Mp6eq0PMF24"
  },
  {
    "quote": "“ร่างใหม่ของยูกะ — การเปลี่ยนแปลงครั้งสำคัญของเรื่องราว”",
    "teamMember": "MayGamerTH (เมย์ • ยูกะ)",
    "project": "Dayandnight",
    "episode": "EP.15",
    "liveTitle": "[🔴Live]  Dayandnight Ep.15  ร่างใหม่ของยูกะ",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=Xo4JudYimlo"
  },
  {
    "quote": "“นี่ฉันเพิ่งทำอะไรลงไป — วินาทีแห่งความเสียใจที่ไม่อาจย้อนคืน”",
    "teamMember": "MayGamerTH (เมย์)",
    "project": "Dayandnight",
    "episode": "EP.16",
    "liveTitle": "[🔴Live]  Dayandnight Ep.16  นี่ฉันเพิ่งทำอะไรลงไป",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=SNpZvhvJB2k"
  },
  {
    "quote": "“เทศกาลคิตสึเนะโนะโยะ — ค่ำคืนแห่งแสงไฟและจิ้งจอก”",
    "teamMember": "MayGamerTH (เมย์)",
    "project": "Dayandnight",
    "episode": "EP.17",
    "liveTitle": "[🔴Live]  Dayandnight Ep.17  เทศกาลคิตสึเนะโนะโยะ",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=Jp_AKDxZlIQ"
  },
  {
    "quote": "“จุดจบของหุ่นยนต์คลั่ง — การปะทะครั้งใหญ่ก่อนถึงบทสุดท้าย”",
    "teamMember": "MayGamerTH (เมย์)",
    "project": "Dayandnight",
    "episode": "EP.19",
    "liveTitle": "[🔴Live]  Dayandnight Ep.19   จุดจบของหุ่นยนต์คลั่ง",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=IKFQvLt-fl0"
  },
  {
    "quote": "“แต่งงานและจากลา — บทสรุปอันงดงามและซาบซึ้งของ Dayandnight”",
    "teamMember": "MayGamerTH (เมย์)",
    "project": "Dayandnight",
    "episode": "EP.20 (End)",
    "liveTitle": "[🔴Live]  Dayandnight Ep.20 End แต่งงานและจากลา",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=EoJOmgOEIvg"
  },
  {
    "quote": "“ทุกแสงและเงาในคัตซีน ช่วยถ่ายทอดอารมณ์และความเข้มข้นของ Another Company”",
    "teamMember": "MayGamerTH (เมย์ • ทีมแสงเงาคัตซีน)",
    "project": "Another Company SS2",
    "episode": "คัตซีนบทที่ 5.2–6",
    "liveTitle": "Another company คัตซีนบทที่5.2 คว้าเอาไว้ออริเอล (Remix)",
    "channel": "MayGamerTH",
    "url": "https://www.youtube.com/@MayGamerTH",
    "videoUrl": "https://www.youtube.com/watch?v=Sm46BgfZGj0"
  },
  {
    "quote": "“เริ่มต้นไลฟ์ Another Company ตอนที่ 1 จากมุมมองของ AkAuto!”",
    "teamMember": "THE Ak Auto gamer (AkAuto)",
    "project": "Another Company SS2",
    "episode": "Ep.1",
    "liveTitle": "Anothercompany [🔴live] Ep1",
    "channel": "THE Ak Auto gamer",
    "url": "https://www.youtube.com/@theakautogamer7843",
    "videoUrl": "https://www.youtube.com/watch?v=VXA26lKbNl4"
  },
  {
    "quote": "“ปฐมบทของอีธาน เอเวอร์ฮาร์ต (Ethan Everhart) เด็กหนุ่มวัย 18 แห่ง TheDivisionØ”",
    "teamMember": "THE Ak Auto gamer (บท: Ethan Everhart)",
    "project": "TheDivisionØ",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท Ethan Everhart l TheDivisionØ",
    "channel": "THE Ak Auto gamer",
    "url": "https://www.youtube.com/@theakautogamer7843",
    "videoUrl": "https://www.youtube.com/watch?v=MSXKKIswHW8"
  },
  {
    "quote": "“ปฐมบท Ray Thananan จุดเริ่มต้นเรื่องราวใน SYNX Project”",
    "teamMember": "THE Ak Auto gamer (บท: Ray Thananan)",
    "project": "SYNX Project",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท Ray thananan | SYNX Project",
    "channel": "THE Ak Auto gamer",
    "url": "https://www.youtube.com/@theakautogamer7843",
    "videoUrl": "https://www.youtube.com/watch?v=VS7pwxnguHY"
  },
  {
    "quote": "“ราตรีนี้เริ่มขึ้นแล้วล่ะ — เมื่อความจริงเริ่มเปิดเผยใน Ep.11”",
    "teamMember": "THE Ak Auto gamer (AkAuto)",
    "project": "SYNX Project",
    "episode": "Ep.11",
    "liveTitle": "[🔴Live] SYNX Project | Ep11 ราตรีนี้เรื่มขึ้นแล้วล่ะ",
    "channel": "THE Ak Auto gamer",
    "url": "https://www.youtube.com/@theakautogamer7843",
    "videoUrl": "https://www.youtube.com/watch?v=J9SvHgVPpiY"
  },
  {
    "quote": "“ค่ำคืนงานพรอม — ช่วงเวลาแห่งความทรงจำก่อนเข้าสู่ตอนจบของ SYNX Project”",
    "teamMember": "THE Ak Auto gamer (AkAuto)",
    "project": "SYNX Project",
    "episode": "Ep.12",
    "liveTitle": "[🔴Live] SYNX Project | Ep12 งานพรอม",
    "channel": "THE Ak Auto gamer",
    "url": "https://www.youtube.com/@theakautogamer7843",
    "videoUrl": "https://www.youtube.com/watch?v=cMojC6v-pIg"
  },
  {
    "quote": "“ออกเดินทางในบทแรกของเฟิร์ส สู่เรื่องราวลึกลับแห่ง Kurochoura”",
    "teamMember": "THE Ak Auto gamer (บท: เฟิร์ส)",
    "project": "Kurochoura",
    "episode": "Ep.1",
    "liveTitle": "[🔴Live] Kurochoura | Ep 1 เฟิร์ส",
    "channel": "THE Ak Auto gamer",
    "url": "https://www.youtube.com/@theakautogamer7843",
    "videoUrl": "https://www.youtube.com/watch?v=RWTig5LrSG8"
  },
  {
    "quote": "“ไง ฉันรูบี้ — เสียงทักทายแรกอันสดใสในวันเริ่มต้นของ Another Company”",
    "teamMember": "MuMaMi_ (บท: รูบี้)",
    "project": "Another Company SS2",
    "episode": "EP.1",
    "liveTitle": "[🔴LIVE] Another | EP.1",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=OqDFxAe4Sjs"
  },
  {
    "quote": "“สวัสดี ฉันมิลิน ยินดีที่ได้รู้จักนะ — จากความงุนงงสู่ความผูกพันในโปรเจกต์”",
    "teamMember": "MuMaMi_ (บท: มิลิน)",
    "project": "Another Company SS2",
    "episode": "EP.10",
    "liveTitle": "[🔴LIVE] Another company | EP.10 ห๊ะ",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=9YfVu2XS01U"
  },
  {
    "quote": "“ได้เวลากลับบ้าน — ก้าวสุดท้ายก่อนปิดม่านการเดินทางของมิลิน”",
    "teamMember": "MuMaMi_ (บท: มิลิน)",
    "project": "Another Company SS2",
    "episode": "EP.27",
    "liveTitle": "[🔴LIVE] Another company | EP.27 กลับบ้าน",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=4GK2JN2tvp8"
  },
  {
    "quote": "“ปิดฉาก EP.30 END ของมิลินอย่างสมบูรณ์ ขอบคุณทุกกำลังใจที่ติดตามกันมาจนจบ!”",
    "teamMember": "MuMaMi_ (บท: มิลิน)",
    "project": "Another Company SS2",
    "episode": "EP.30 [END]",
    "liveTitle": "[🔴LIVE] Another company | EP.30 [END]",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=S8D6NKZoBnI"
  },
  {
    "quote": "“สวัสดี ฉัน สึกิชิโระ ซากิ ฝากตัวด้วยนะ”",
    "teamMember": "MuMaMi_ (บท: สึกิชิโระ ซากิ)",
    "project": "Kaiju Force",
    "episode": "EP.21",
    "liveTitle": "[🔴LIVE] Kaijuforce | EP.21",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=E61tEmq_gL4"
  },
  {
    "quote": "“ฉันมีชื่อว่า นีโม้ — ปฐมบทการผจญภัยในดินแดน Triassic Land”",
    "teamMember": "MuMaMi_ (บท: นีโม้)",
    "project": "Triassic Land",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท นีโม้ | Triassic Land",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=u_8RkUuf4HI"
  },
  {
    "quote": "“ข้ามีนามว่า ซาช่า — เปิดฉากปฐมบทแห่งอาณาจักร Belyndos Kingdom”",
    "teamMember": "MuMaMi_ (บท: ซาช่า)",
    "project": "Belyndos Kingdom",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท ซาช่า | Belyndos Kingdom",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=n46SZI8yxas"
  },
  {
    "quote": "“ไอรินรักทุกคนนะจุ๊ฟๆ — ปฐมบทของไอริน ศิรารมย์ ที่เต็มไปด้วยรอยยิ้ม”",
    "teamMember": "MuMaMi_ (บท: ไอริน ศิรารมย์)",
    "project": "SYNX Project",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท ไอริน ศิรารมย์ | SYNX Project",
    "channel": "MuMaMi_",
    "url": "https://www.youtube.com/@MuMaMi05",
    "videoUrl": "https://www.youtube.com/watch?v=2DBq9pGRTKE"
  },
  {
    "quote": "“I ALWAYS COME BACK — การหวนคืนสนามอีกครั้งของเอ็ม มุโซ!”",
    "teamMember": "KeinaShark (บท: เอ็ม มุโซ)",
    "project": "Another Company SS2",
    "episode": "ACT2 • EP.1",
    "liveTitle": "[ LIVE 🔴] Another Company l เอ็ม มุโซ \"I ALWAYS COME BACK\" EP.1 [ACT2]",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=dSarq5kGcnY"
  },
  {
    "quote": "“ชิบหายแหล่ะ! — นาทีวิกฤติกลางภารกิจของเอ็ม มุโซ”",
    "teamMember": "KeinaShark (บท: เอ็ม มุโซ)",
    "project": "Another Company SS2",
    "episode": "EP.6",
    "liveTitle": "[ LIVE 🔴] Another Company l เอ็ม มุโซ EP.6 ชิบหายแหล่ะ",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=0weV0bGawLw"
  },
  {
    "quote": "“จบ Act 3 อย่างยิ่งใหญ่ ปิดเรื่องราวของเอ็ม มุโซ ใน Another Company!”",
    "teamMember": "KeinaShark (บท: เอ็ม มุโซ)",
    "project": "Another Company SS2",
    "episode": "ACT3 • EP.10 END",
    "liveTitle": "[ LIVE 🔴] Another Company l เอ็ม มุโซ  EP.10 END [ACT3]",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=qSjixYACmYQ"
  },
  {
    "quote": "“โลกใบนี้หน้าสนใจดีนี่ — คำทักทายแรกเมื่อก้าวเข้าสู่ประตูแห่งกิลด์”",
    "teamMember": "KeinaShark",
    "project": "GuildGate SS1",
    "episode": "EP.1",
    "liveTitle": "[ LIVE 🔴] Guild Gate I โลกใบนี้หน้าสนใจดีนี้ EP:1",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=7TUnMRWskU0"
  },
  {
    "quote": "“เป็นบอสจำเป็นอีกแล้ว! — เมื่อสถานการณ์บีบบังคับให้ต้องรับบทหนัก”",
    "teamMember": "KeinaShark",
    "project": "GuildGate SS1",
    "episode": "EP.13",
    "liveTitle": "[ LIVE 🔴] Guild Gate l เป็นบอสจำเป็นอีกแล้ว! EP:13",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=h_7GnHT7MPY"
  },
  {
    "quote": "“ข้าไม่ยอมรับมันหรอกนะ!! — เสียงคัดค้านจากก้นบึ้งของหัวใจ”",
    "teamMember": "KeinaShark",
    "project": "GuildGate SS1",
    "episode": "EP.22",
    "liveTitle": "[ LIVE 🔴] Guild Gate l ข้าไม่ยอมรับมันรอกนะ!! EP:22",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=Y82NbG8Y_hw"
  },
  {
    "quote": "“ข้านี่แหละกิลด์มืด! — เปิดเผยตัวตนเบื้องหลังเงามืดแห่ง GuildGate”",
    "teamMember": "KeinaShark",
    "project": "GuildGate SS1",
    "episode": "EP.24",
    "liveTitle": "[ LIVE 🔴] Guild Gate l ข้านี่แหละกิลมืด EP:24",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=4Lox3omL9w8"
  },
  {
    "quote": "“ไว้เจอกันใหม่นะ — คำอำลาในตอนจบของ GuildGate Season I”",
    "teamMember": "KeinaShark",
    "project": "GuildGate SS1",
    "episode": "EP.26 (END)",
    "liveTitle": "[ LIVE 🔴] Guild Gate l ไวเจอกันใหม่นะ EP:26 (END)",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=ZzgLwVj4-FM"
  },
  {
    "quote": "“ผม Jimmy ก็แค่ภารโรงธรรมดาๆ คนนึง”",
    "teamMember": "KeinaShark (บท: Jimmy)",
    "project": "Triassic Land",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท ผมJimmyก็แค่ภารโรงธรรมดาๆคนนึง l Triassic Land",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=jDXcJd9xg3k"
  },
  {
    "quote": "“วีดีโอของความหวังที่หายไป — ปฐมบท JJ ใน Monsters Awaken”",
    "teamMember": "KeinaShark (บท: JJ)",
    "project": "Monsters Awaken",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท JJ วีดีโอของความหวังที่หายไป l Monsters Awaken",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=p0eTJhG7Nog"
  },
  {
    "quote": "“ชายผู้เดินวิถีแห่งสวรรค์ — ปฐมบท Hibiki Kagami”",
    "teamMember": "KeinaShark (บท: Hibiki Kagami)",
    "project": "Raven Academy",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท ชายผู้เดินวิถีแห่งสวรรค์ Hibiki Kagami | Raven Academy",
    "channel": "KeinaShark",
    "url": "https://www.youtube.com/@keinashark7021",
    "videoUrl": "https://www.youtube.com/watch?v=GTWPNCBbnJk"
  },
  {
    "quote": "“การทดลอง Role Play ครั้งแรก กับลุ้นว่าคอมจะไหวไหม — จุดเริ่มของลุงหมีใน GuildGate”",
    "teamMember": "MrBearOne (ลุงหมี)",
    "project": "GuildGate SS1",
    "episode": "Ep.00",
    "liveTitle": "(GUILD GATE) Ep 00 การทดลอง Role Play และคอมจะไหวไหม ??",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=ksRCWlv7PYY"
  },
  {
    "quote": "“ฝันร้าน WinterCrow — ความอบอุ่นที่คอยปลอบประโลมใจหลังเหตุการณ์ผ่านพ้นมา 3 ปี”",
    "teamMember": "MrBearOne (ลุงหมี)",
    "project": "GuildGate SS1 (3 ปีให้หลัง)",
    "episode": "Ep.7",
    "liveTitle": "[ 🔴 Live ] [GUILD GATE]  ลุงหมี 3ปีให้หลัง |Ep.7 ฝันร้าน WinterCrow",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=JD52f1XrU6Q"
  },
  {
    "quote": "“เหล่ามังกรเริ่มคลั่งแล้ว — สัญญาณเตือนศึกใหญ่ที่กำลังคืบคลานเข้ามา”",
    "teamMember": "MrBearOne (ลุงหมี)",
    "project": "GuildGate SS1 (3 ปีให้หลัง)",
    "episode": "Ep.10",
    "liveTitle": "[ 🔴 Live ] [GUILD GATE] ลุงหมี 3ปีให้หลัง |Ep.10 เหล่ามังกรเริ่มคั่งแล้ว",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=JwjNszKEgmc"
  },
  {
    "quote": "“ศึกสุดท้ายใกล้เริ่มขึ้นแล้ว — ทุกความหวังฝากไว้ในการเตรียมพร้อมครั้งนี้”",
    "teamMember": "MrBearOne (ลุงหมี)",
    "project": "GuildGate SS1 (3 ปีให้หลัง)",
    "episode": "Ep.11",
    "liveTitle": "[ 🔴 Live ] [GUILD GATE] ลุงหมี 3ปีให้หลัง |Ep.11 ศึกสุดท้ายใกล้เริ่มขึ้นแล้ว",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=GVOqiiCypxY"
  },
  {
    "quote": "“ศึกสุดท้ายมันได้จบลงไปแล้ว... แต่ความทรงจำจะยังคงอยู่ตลอดไป”",
    "teamMember": "MrBearOne (ลุงหมี)",
    "project": "GuildGate SS1 (3 ปีให้หลัง)",
    "episode": "Ep.12 (ศึกสุดท้าย)",
    "liveTitle": "[GUILD GATE] ลุงหมี 3ปีให้หลัง |Ep.12 ศึกสุดท้ายมันได้จบลงไปแล้ว",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=9-eon-8wR6Q"
  },
  {
    "quote": "“บทโหมโรงแห่งท้องทะเลสีคราม — Teaser สู่ตำนานบทใหม่ใน Another Company”",
    "teamMember": "MrBearOne (ลุงหมี • บท: ผู้เฒ่าสีคราม & เรย์เดน)",
    "project": "Another Company SS2",
    "episode": "Teaser",
    "liveTitle": "Teaser  Another company   🌊",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=xA-Kff0DCuM"
  },
  {
    "quote": "“ออกตามหาคุณลุงผู้เฒ่าสีคราม — ก้าวแรกของเรย์เดน ดราเวน”",
    "teamMember": "MrBearOne (ลุงหมี • บท: ผู้เฒ่าสีคราม & เรย์เดน)",
    "project": "Another Company SS2",
    "episode": "Ep.1",
    "liveTitle": "[🔴Live]Another company ] ตามหาคุณลุงผู้เฒ่าสีคราม Ep 1",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=DqacT05hs-k"
  },
  {
    "quote": "“ชีวิตของเรย์เดนต้องก้าวเดินต่อไป ไม่ว่าข้างหน้าจะต้องเจออะไร”",
    "teamMember": "MrBearOne (ลุงหมี • บท: เรย์เดน ดราเวน)",
    "project": "Another Company SS2",
    "episode": "Ep.10",
    "liveTitle": "[🔴Live]Another company ]  Ep 10 ชีวิตของเรย์เดนต้องก้าวเดินต่อไป ไหน",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=7mHgfhL9bTk"
  },
  {
    "quote": "“มันจบแล้ว End — หวังว่าจะได้เดินทางไปด้วยกันต่อในอนาคตนะครับ”",
    "teamMember": "MrBearOne (ลุงหมี • บท: ผู้เฒ่าสีคราม & เรย์เดน)",
    "project": "Another Company SS2",
    "episode": "Act 2 • Ep.21 (End)",
    "liveTitle": "[🔴Live]Another company ]  Act 2  Ep 21 มันจบแล้ว End",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=-29VcU4KEgo"
  },
  {
    "quote": "“หมัดกำเนิดแห่งแสง! — พลังแห่งความมุ่งมั่นของลุงหมีใน Kaiju Force”",
    "teamMember": "MrBearOne (ลุงหมี)",
    "project": "Kaiju Force",
    "episode": "ACE2 • Ep.6",
    "liveTitle": "Kaiju Force  ACE 2 Ep 6 หมัดกำเนิดแห่งแสงงงงงงงงงงงงงงง'",
    "channel": "MrBearOne",
    "url": "https://www.youtube.com/@BearOnlyOne",
    "videoUrl": "https://www.youtube.com/watch?v=2vPmGWz7yGQ"
  },
  {
    "quote": "“จุดเริ่มต้นของ Wataru Otoya — ปฐมบทก่อนก้าวสู่ตำนาน GuildGate”",
    "teamMember": "KaijuFour (บท: Wataru Otoya)",
    "project": "GuildGate SS1",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท | Wataru Otoya | GUILD GATE",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=lpbhqwCs03c"
  },
  {
    "quote": "“สัญญาสงบศึก — ช่วงเวลาสั้นๆ ก่อนสมรภูมิจะลุกเป็นไฟอีกครั้ง”",
    "teamMember": "KaijuFour (บท: Toma Indo / Otoya)",
    "project": "GuildGate SS1",
    "episode": "EP.17 (AEC 2)",
    "liveTitle": "[ 🔴LIVE] GUILD GATE | Toma Indo | Wataru Otoya | EP.17 ( AEC 2 ) สัญญาสงบศึก",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=44AaaddZAV0"
  },
  {
    "quote": "“จงตื่นขึ้น — เสียงปลุกพลังที่ซ่อนอยู่ภายในใจ”",
    "teamMember": "KaijuFour (บท: Toma Indo / Otoya)",
    "project": "GuildGate SS1",
    "episode": "EP.18 (AEC 2)",
    "liveTitle": "[ 🔴LIVE] GUILD GATE | Toma Indo | Wataru Otoya | EP.18 ( AEC 2 ) จงตื่นขึ้น",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=tordyWglSFk"
  },
  {
    "quote": "“จงตื่นขึ้น! ปลดปล่อยพันธนาการแห่งโชคชะตา!”",
    "teamMember": "KaijuFour (บท: Wataru Otoya)",
    "project": "GuildGate SS1",
    "episode": "EP.24 (AEC 3)",
    "liveTitle": "[ 🔴LIVE] GUILD GATE | Wataru Otoya | EP.24 ( AEC 3 ) จงตื่นขึ้น! ปลดปล่อยพันธนาการแห่งโชคชะตา",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=ys5021UWkJk"
  },
  {
    "quote": "“ตอนจบเรื่องราวใน AEC 3 — ครบทุกอารมณ์ความมันและความประทับใจ”",
    "teamMember": "KaijuFour (บท: Toma Indo / Otoya)",
    "project": "GuildGate SS1",
    "episode": "EP. END (AEC 3)",
    "liveTitle": "[ 🔴LIVE] GUILD GATE | Toma Indo | Wataru Otoya | EP. END ตอนจบเรื่องราว ( AEC 3 )",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=3DJzDqxKd70"
  },
  {
    "quote": "“งานเทศกาลซากุระบาน — ช่วงเวลาอันงดงามท่ามกลางสายลมฤดูใบไม้ผลิ”",
    "teamMember": "KaijuFour (บท: GREAT)",
    "project": "Another Company SS2",
    "episode": "EP.4",
    "liveTitle": "[🔴LIVE] ANOTHERCOMPANY | GREAT | EP.4 งานเทศกาลซากุระบาน",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=VMZqG4yDzH8"
  },
  {
    "quote": "“วันแห่งโชคชะตา — วันที่ทุกการตัดสินใจจะกำหนดอนาคตของเกรท”",
    "teamMember": "KaijuFour (บท: GREAT)",
    "project": "Another Company SS2",
    "episode": "EP.9",
    "liveTitle": "[🔴LIVE] ANOTHERCOMPANY | GREAT | EP.9 วันแห่งโชคชะตา",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=4riy9rGvUjQ"
  },
  {
    "quote": "“เกิดอะไรขึ้น?! — เหตุพลิกผันที่ไม่คาดคิดใน Act 2 ของ Another Company”",
    "teamMember": "KaijuFour (บท: GREAT)",
    "project": "Another Company SS2",
    "episode": "ACT 2 • EP.12",
    "liveTitle": "[🔴LIVE] ANOTHERCOMPANY | GREAT | ACT 2 | EP.12 | เกิดอะไรขึ้น",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=aXUvhcLojII"
  },
  {
    "quote": "“เอาล่ะ เริ่มทดลองกันเลยมั้ย — คำชวนจากปฐมบท Build [GIGAN 2004]”",
    "teamMember": "KaijuFour (บท: Build / GIGAN)",
    "project": "Monsters Awaken",
    "episode": "ปฐมบท",
    "liveTitle": "ปฐมบท Build[บิลค์] Monster Awake GIGAN 2004",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=Uyogc3xg_YU"
  },
  {
    "quote": "“So let's take it, shall we? [งั้นเอาเลยไหม]”",
    "teamMember": "KaijuFour (ไคจูโฟร์)",
    "project": "Rider World / Channel",
    "episode": "ภารกิจ 3",
    "liveTitle": "[ 🔴LIVE]  [🔥Another Ryuga ] Rider World เริ่มภารกิจ3 | Another Ryuga |",
    "channel": "KaijuFour",
    "url": "https://www.youtube.com/@kaijufour",
    "videoUrl": "https://www.youtube.com/watch?v=rhWG5ZO4BEI"
  }
];

let loreDeck = [];
let lastLoreQuoteIdx = -1;
let loreDrawsCount = 0;

function nextRandomLoreItem() {
  if (!LORE_QUOTES.length) return null;
  if (loreDeck.length === 0) {
    loreDeck = LORE_QUOTES.map((_, idx) => idx);
    for (let i = loreDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [loreDeck[i], loreDeck[j]] = [loreDeck[j], loreDeck[i]];
    }
    // Avoid immediate repeat across deck boundaries
    if (loreDeck.length > 1 && loreDeck[loreDeck.length - 1] === lastLoreQuoteIdx) {
      [loreDeck[0], loreDeck[loreDeck.length - 1]] = [loreDeck[loreDeck.length - 1], loreDeck[0]];
    }
  }
  const nextIdx = loreDeck.pop();
  lastLoreQuoteIdx = nextIdx;
  return { idx: nextIdx, item: LORE_QUOTES[nextIdx] };
}

const loreBtn = document.getElementById('lore-btn');
const loreBox = document.getElementById('lore-box');
if (loreBtn && loreBox) {
  loreBtn.addEventListener('click', () => {
    const pick = nextRandomLoreItem();
    if (!pick) return;
    loreDrawsCount += 1;
    const { idx, item } = pick;
    loreBox.innerHTML = `
      <div class="lore-quote-header">
        <span class="lore-team-badge">🎭 ทีมงาน: ${escapeHtml(item.teamMember || item.channel)}</span>
        <span class="lore-counter">#${idx + 1}/${LORE_QUOTES.length}</span>
      </div>
      <div class="lore-quote-text">${escapeHtml(item.quote)}</div>
      <div class="lore-detail-grid">
        <div class="lore-detail-item">
          <span class="lore-detail-label">ชื่อโปรเจกต์</span>
          <span class="lore-detail-val">${escapeHtml(item.project)}</span>
        </div>
        <div class="lore-detail-item">
          <span class="lore-detail-label">ตอน / EP</span>
          <span class="lore-detail-val">${escapeHtml(item.episode)}</span>
        </div>
        <div class="lore-detail-item lore-detail-wide">
          <span class="lore-detail-label">จากไลฟ์ / วิดีโอ</span>
          <a href="${escapeHtml(item.videoUrl || item.url)}" target="_blank" rel="noopener noreferrer" class="lore-video-link">${escapeHtml(item.liveTitle)} ↗</a>
        </div>
      </div>
      <div class="lore-quote-meta">
        <span>📺 ช่อง: <strong>${escapeHtml(item.channel)}</strong></span>
        <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="lore-channel-link">เข้าชมช่อง ${escapeHtml(item.channel)} ↗</a>
      </div>
    `;
    loreBox.classList.remove('hidden');
    const r = loreBtn.getBoundingClientRect();
    spawnSparkBurst(r.left + r.width / 2, r.top + r.height / 2);
  });
}

const INFO_CONTENT = {
  'how-to-buy': {
    title: 'วิธีสั่งซื้อและชำระเงิน',
    html: '<p>1. เลือกสินค้าที่ต้องการแล้วกด <strong>สั่งซื้อทันที</strong> หรือ <strong>เพิ่มลงตะกร้า</strong></p><p>2. กรอกชื่อและ <strong>อีเมลสำหรับรับสินค้า</strong> (ใช้โค้ด <strong>ANOTHER10</strong> ลด 10% ได้ในตะกร้า)</p><p>3. ชำระผ่าน PromptPay QR / บัตร / โอนเงิน พร้อมแนบสลิป ระบบจัดส่งสินค้าทางอีเมลทันที</p>',
  },
  'size-chart': {
    title: 'ขนาด & รูปแบบสินค้าทั้ง 4 หมวด',
    html: '<p><strong>🎮 สกิน Minecraft:</strong> ไฟล์ .png ความละเอียดมาตรฐาน &amp; HD (รองรับ Java + Bedrock Edition)</p><p><strong>😄 อิโมจิ:</strong> ไฟล์ PNG พื้นหลังโปร่งใส (128px / 256px / 512px) สำหรับ Discord &amp; สตรีม</p><p><strong>♟️ ฟิกเกอร์:</strong> งานสะสมเรซิน/PVC ความสูงมาตรฐาน 16–18 ซม. พร้อมฐานตั้ง</p><p><strong>🎨 ภาพวาด:</strong> ไฟล์ดิจิทัล 4K (ไม่มีลายน้ำ) และชุดภาพพิมพ์อาร์ตการ์ดขนาด A3 300gsm</p>',
  },
  shipping: {
    title: 'นโยบายการจัดส่ง (ทางอีเมล)',
    html: '<p>• ร้านค้าจัดส่งสินค้าและรายละเอียดคำสั่งซื้อ <strong>ผ่านทางอีเมลเท่านั้น (ฟรี ไม่มีค่าส่ง)</strong></p><p>• ไม่ต้องกรอกที่อยู่หรือเบอร์โทรศัพท์ในการสั่งซื้อ</p><p>• หลังยืนยันสลิปแล้ว ระบบจะส่งสินค้าไปยังอีเมลที่ระบุไว้ทันที</p>',
  },
};

const infoModal = document.getElementById('info-modal');
if (infoModal) {
  document.querySelectorAll('[data-info-modal]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const data = INFO_CONTENT[link.dataset.infoModal];
      if (!data) return;
      document.getElementById('info-modal-title').textContent = data.title;
      document.getElementById('info-modal-body').innerHTML = data.html;
      infoModal.classList.remove('hidden');
    });
  });
  document.getElementById('info-close-btn').addEventListener('click', () => infoModal.classList.add('hidden'));
  infoModal.addEventListener('click', (e) => {
    if (e.target === infoModal) infoModal.classList.add('hidden');
  });
}

// Interactive 4-Step Order Guide Modal
const GUIDE_STEPS = [
  {
    title: 'ขั้นตอนที่ 1 / 4 : เลือกสินค้า & เช็กสต็อก',
    desc: 'เลือกชมสินค้าจาก 4 หมวดหลัก (สกิน Minecraft, อิโมจิ, ฟิกเกอร์, ภาพวาด) ดูจุดสีเขียว "มีสินค้าอยู่ X ชิ้น" แล้วคลิกเพื่อเลือกแบบและจำนวน',
  },
  {
    title: 'ขั้นตอนที่ 2 / 4 : ใส่ตะกร้า & ใช้โค้ดส่วนลด',
    desc: 'กด "+ เพิ่มลงตะกร้า" (หรือ "ดำเนินการสั่งซื้อทันที") สามารถกรอกโค้ดส่วนลด เช่น ANOTHER10 ในตะกร้า — จัดส่งทางอีเมลฟรีทุกออเดอร์',
  },
  {
    title: 'ขั้นตอนที่ 3 / 4 : กรอกอีเมล & แนบสลิป',
    desc: 'กรอกเพียงอีเมลสำหรับรับสินค้า (ไม่ต้องกรอกชื่อ ที่อยู่ หรือเบอร์โทร) เลือกช่องทาง PromptPay QR แล้วแนบสลิปเพื่อรับรหัส #AT-XXXX',
  },
  {
    title: 'ขั้นตอนที่ 4 / 4 : แจ้งสลิป & ติดตามออเดอร์',
    desc: 'หากลืมหมายเลขคำสั่งซื้อ หรือต้องการส่งสลิป QR / ซองของขวัญ TrueMoney สามารถเข้าเมนู "ลืมหมายเลขคำสั่งซื้อ?" ได้ตลอด 24 ชม.',
  },
];
let guideIdx = 0;
const guideModal = document.getElementById('guide-modal');
const guideContent = document.getElementById('guide-step-content');
const guideProgress = document.getElementById('guide-progress');
const guidePrevBtn = document.getElementById('guide-prev-btn');
const guideNextBtn = document.getElementById('guide-next-btn');

function renderGuideStep() {
  const s = GUIDE_STEPS[guideIdx];
  guideProgress.style.width = `${((guideIdx + 1) / GUIDE_STEPS.length) * 100}%`;
  guideContent.innerHTML = `<h4 style="color:var(--gold-soft);margin-bottom:8px;">${s.title}</h4><p style="color:var(--text-main);font-size:0.94rem;">${s.desc}</p>`;
  guidePrevBtn.disabled = guideIdx === 0;
  guideNextBtn.textContent = guideIdx === GUIDE_STEPS.length - 1 ? 'เริ่มช้อปเลย →' : 'ถัดไป →';
}

const guideOpenBtn = document.getElementById('guide-open-btn');
const guideVideoPreviewEl = document.getElementById('guide-video-preview');
const guideVideoCaptionEl = document.getElementById('guide-video-caption');

function closeGuideModal() {
  if (guideModal) guideModal.classList.add('hidden');
  if (guideVideoPreviewEl) {
    guideVideoPreviewEl.innerHTML = '';
    guideVideoPreviewEl.classList.add('hidden');
  }
}

if (guideOpenBtn && guideModal) {
  guideOpenBtn.addEventListener('click', () => {
    guideIdx = 0;
    renderGuideStep();
    const videos = window.AnotherTalesMedia ? window.AnotherTalesMedia.getStoredHowtoVideos() : [];
    const firstVid = Array.isArray(videos) && videos.length > 0 ? videos[0] : null;
    if (guideVideoPreviewEl && firstVid && window.AnotherTalesMedia) {
      guideVideoPreviewEl.innerHTML = window.AnotherTalesMedia.renderVideoPlayerMarkup(firstVid.videoUrl, firstVid.title);
      guideVideoPreviewEl.classList.remove('hidden');
    }
    if (guideVideoCaptionEl) {
      guideVideoCaptionEl.textContent = firstVid ? `🎬 วิดีโอแนะนำ: ${firstVid.title}` : '';
    }
    guideModal.classList.remove('hidden');
  });
  document.getElementById('guide-close-btn').addEventListener('click', closeGuideModal);
  guideModal.addEventListener('click', (e) => {
    if (e.target === guideModal) closeGuideModal();
  });
  guidePrevBtn.addEventListener('click', () => {
    if (guideIdx > 0) {
      guideIdx -= 1;
      renderGuideStep();
    }
  });
  guideNextBtn.addEventListener('click', () => {
    if (guideIdx < GUIDE_STEPS.length - 1) {
      guideIdx += 1;
      renderGuideStep();
    } else {
      closeGuideModal();
      document.getElementById('shop').scrollIntoView({ behavior: 'smooth' });
    }
  });
}

// Customer Reviews System (Firestore + Google Form)
let selectedStars = 5;
let selectedSpeed = 5;
const starPicker = document.getElementById('star-picker');
const starLabel = document.getElementById('star-label');
const speedPicker = document.getElementById('speed-picker');
const speedLabel = document.getElementById('speed-label');
const reviewsListEl = document.getElementById('reviews-list');

if (starPicker) {
  starPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-star]');
    if (!btn) return;
    selectedStars = Number(btn.dataset.star);
    starPicker.querySelectorAll('[data-star]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.star) <= selectedStars);
    });
    if (starLabel) starLabel.textContent = `${selectedStars}/5`;
  });
}

if (speedPicker) {
  speedPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-speed]');
    if (!btn) return;
    selectedSpeed = Number(btn.dataset.speed);
    speedPicker.querySelectorAll('[data-speed]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.speed) <= selectedSpeed);
    });
    if (speedLabel) speedLabel.textContent = `${selectedSpeed}/5`;
  });
}

const toggleGformBtn = document.getElementById('toggle-gform-btn');
const embeddedGformWrap = document.getElementById('embedded-gform-wrap');
if (toggleGformBtn && embeddedGformWrap) {
  toggleGformBtn.addEventListener('click', () => {
    const isHidden = embeddedGformWrap.classList.toggle('hidden');
    toggleGformBtn.textContent = isHidden ? '📋 แสดงแบบฟอร์ม Google Form ในหน้านี้' : '▲ ซ่อนแบบฟอร์ม Google Form';
  });
}

const REVIEW_SHEET_GVIZ_URL =
  'https://docs.google.com/spreadsheets/d/13Atqe_O3C9XLi02tqnHJep5r8GK80LNYK99Qpm_0a5c/gviz/tq?tqx=out:json&gid=698257401';

function parseGvizDate(cell) {
  if (!cell) return new Date().toISOString();
  const raw = cell.f || cell.v || '';
  if (typeof raw === 'string' && raw.startsWith('Date(')) {
    const nums = raw.slice(5, -1).split(',').map((n) => Number(n));
    if (nums.length >= 3) {
      return new Date(nums[0], nums[1], nums[2], nums[3] || 0, nums[4] || 0, nums[5] || 0).toISOString();
    }
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

async function fetchReviewsFromSheet() {
  try {
    const res = await fetch(REVIEW_SHEET_GVIZ_URL, { cache: 'no-store' });
    if (res.ok) {
      const text = await res.text();
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        const json = JSON.parse(text.slice(start, end + 1));
        const rows = json?.table?.rows || [];
        const parsed = [];
        rows.forEach((row, idx) => {
          const c = row.c || [];
          const firstVal = String(c[0]?.v ?? '').trim();
          if (idx === 0 && (firstVal === 'ประทับเวลา' || firstVal.toLowerCase() === 'timestamp')) return;
          const ign = String(c[2]?.v ?? c[1]?.v ?? '').trim();
          const channel = String(c[3]?.v ?? '').trim();
          const ratingRaw = c[4]?.v ?? c[4]?.f ?? 5;
          const ratingMatch = String(ratingRaw).match(/[1-5]/);
          const rating = ratingMatch ? Number(ratingMatch[0]) : 5;
          const speedRaw = String(c[5]?.v ?? c[5]?.f ?? '').trim();
          const improve = String(c[6]?.v ?? '').trim();
          const feedback = String(c[7]?.v ?? '').trim();
          const commentParts = [];
          if (feedback) commentParts.push(feedback);
          if (improve && improve !== feedback) commentParts.push(`ข้อเสนอแนะ: ${improve}`);
          if (speedRaw) commentParts.push(`ความรวดเร็ว/การใช้งาน: ${speedRaw}`);
          if (channel) commentParts.push(`รู้จักร้านจาก: ${channel}`);
          if (!ign && commentParts.length === 0) return;
          parsed.push({
            id: `sheet-rev-${idx}`,
            authorName: ign || 'ลูกค้า Another Tales',
            rating,
            productTitle: 'รีวิวจากแบบสอบถามลูกค้า (Google Form)',
            comment: commentParts.join(' • ') || 'ประทับใจบริการของร้าน Another Tales',
            createdAtIso: parseGvizDate(c[0]),
            source: 'google-form',
          });
        });
        if (parsed.length > 0) return parsed.reverse();
      }
    }
  } catch (err) {
    console.warn('Direct gviz review fetch skipped, trying Apps Script fallback:', err);
  }

  if (state.sheetsUrl) {
    try {
      const gasRes = await sheetsGet({ action: 'reviews' });
      if (gasRes && gasRes.ok && Array.isArray(gasRes.reviews)) {
        return gasRes.reviews;
      }
    } catch (err) {
      console.warn('Could not fetch reviews from Apps Script:', err);
    }
  }
  return [];
}

async function loadReviews() {
  if (!reviewsListEl) return;
  let localRevs = JSON.parse(localStorage.getItem('another_tales_guest_reviews') || '[]');
  const [fsRevs, sheetRevs] = await Promise.all([
    window.FirebaseStore ? window.FirebaseStore.getReviews().catch(() => []) : Promise.resolve([]),
    fetchReviewsFromSheet(),
  ]);
  const sheetList = Array.isArray(sheetRevs) ? sheetRevs : [];
  // Filter out local reviews already synced to Google Sheet
  localRevs = localRevs.filter(
    (lr) => !sheetList.some((sr) => sr.authorName === lr.authorName && sr.comment.includes(lr.rawComment || lr.comment))
  );
  const reviews = [
    ...sheetList,
    ...(Array.isArray(fsRevs) ? fsRevs : []),
    ...localRevs,
  ];
  const totalEl = document.getElementById('review-total-count');
  const avgEl = document.getElementById('review-avg-score');
  if (reviews.length === 0) {
    if (totalEl) totalEl.textContent = '(0 รีวิวจริง)';
    if (avgEl) avgEl.textContent = '0.0 ★';
    reviewsListEl.innerHTML = '<p class="muted">ยังไม่มีรีวิวในระบบ — เป็นคนแรกที่รีวิวได้เลย!</p>';
    return;
  }
  const avg = (reviews.reduce((s, r) => s + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1);
  if (avgEl) avgEl.textContent = `${avg} ★`;
  if (totalEl) totalEl.textContent = `(${reviews.length} รีวิวจริง)`;

  reviewsListEl.innerHTML = reviews
    .map((r) => {
      const stars = '★'.repeat(Math.min(5, Math.max(1, Number(r.rating) || 5)));
      const d = new Date(r.createdAtIso);
      const dateStr = Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('th-TH');
      const sourceBadge = r.source === 'google-form' ? ' <span style="font-size:0.7rem;padding:1px 6px;border-radius:999px;border:1px solid var(--gold-border);color:var(--gold-soft);">Google Form</span>' : '';
      return `
      <div class="order-history-card">
        <div class="order-history-top">
          <span>${escapeHtml(r.authorName)} • <span style="color:var(--gold-soft);">${stars}</span>${sourceBadge}</span>
          <span style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(dateStr)}</span>
        </div>
        <div style="font-size:0.78rem;color:#ff8a98;margin-bottom:4px;">${escapeHtml(r.productTitle)}</div>
        <div class="muted" style="color:var(--text-main);font-size:0.88rem;">${escapeHtml(r.comment)}</div>
      </div>`;
    })
    .join('');
}

const GFORM_SUBMIT_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLScqKRN7-9yGzFBwcmV4gRq8qPy3UpA9vrTvfFbri2JloqZQoQ/formResponse';

const reviewForm = document.getElementById('review-form');
if (reviewForm) {
  reviewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('review-submit-btn');
    const authorName = document.getElementById('review-author')?.value.trim() || 'ลูกค้า';
    const channel = document.getElementById('review-channel')?.value || 'อื่นๆ';
    const improves = Array.from(reviewForm.querySelectorAll('input[name="review-improve"]:checked')).map((cb) => cb.value);
    const comment = document.getElementById('review-comment')?.value.trim() || '';
    if (!comment) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'กำลังส่งรีวิว...';
    }

    const formData = new FormData();
    formData.append('entry.1887092848', authorName);
    formData.append('entry.1557574873', channel);
    formData.append('entry.1017795770', String(selectedStars));
    formData.append('entry.1256053452', String(selectedSpeed));
    improves.forEach((val) => formData.append('entry.990118681', val));
    formData.append('entry.1929759526', comment);

    try {
      await fetch(GFORM_SUBMIT_URL, { method: 'POST', mode: 'no-cors', body: formData });
    } catch (err) {
      console.warn('Google Form submit warning:', err);
    }

    const summaryParts = [comment];
    if (improves.length > 0) summaryParts.push(`ข้อเสนอแนะ: ${improves.join(', ')}`);
    summaryParts.push(`ความรวดเร็ว/การใช้งาน: ${selectedSpeed}/5`);
    summaryParts.push(`รู้จักร้านจาก: ${channel}`);

    const newRev = {
      id: 'rev-' + Date.now(),
      authorName,
      rating: selectedStars,
      productTitle: 'รีวิวจากแบบสอบถามลูกค้า (Google Form)',
      comment: summaryParts.join(' • '),
      rawComment: comment,
      createdAtIso: new Date().toISOString(),
      source: 'google-form',
    };

    const localRevs = JSON.parse(localStorage.getItem('another_tales_guest_reviews') || '[]');
    localRevs.unshift(newRev);
    localStorage.setItem('another_tales_guest_reviews', JSON.stringify(localRevs));

    reviewForm.reset();
    selectedStars = 5;
    selectedSpeed = 5;
    if (starPicker) starPicker.querySelectorAll('[data-star]').forEach((b) => b.classList.add('active'));
    if (starLabel) starLabel.textContent = '5/5';
    if (speedPicker) speedPicker.querySelectorAll('[data-speed]').forEach((b) => b.classList.add('active'));
    if (speedLabel) speedLabel.textContent = '5/5';

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'ส่งรีวิวขึ้นหน้าร้าน & บันทึกลง Google Form';
    }
    showToast('ส่งรีวิวเรียบร้อยแล้ว ข้อมูลถูกบันทึกลง Google Form แล้วครับ!');
    await loadReviews();
    setTimeout(() => loadReviews(), 1800);
  });
}

// Initial Render & URL Category Filter (?cat=...)
const localProductOverride = JSON.parse(localStorage.getItem('another_tales_products_override') || 'null');
if (Array.isArray(localProductOverride) && localProductOverride.length > 0 && !isPureLegacyStarterCatalog(localProductOverride)) {
  PRODUCTS = localProductOverride;
}
renderCategoryDirectory();
const localSiteConfig = JSON.parse(localStorage.getItem('another_tales_site_config') || 'null');
if (localSiteConfig) applySiteConfig(localSiteConfig);

function syncHomeTeamGrid(customList) {
  const gridEl = document.getElementById('home-team-grid');
  const labelEl = document.getElementById('home-team-label');
  if (!gridEl || !window.AnotherTalesCore) return;
  let list = customList;
  if (!list) {
    try {
      list = JSON.parse(localStorage.getItem('another_tales_team') || 'null');
    } catch (_) {
      list = null;
    }
  }
  const clean = window.AnotherTalesCore.filterTeamCreators(list);
  window.AnotherTalesCore.renderTeamCardsGrid(gridEl, labelEl, clean);
  if (window.AnotherTalesMedia && typeof window.AnotherTalesMedia.hydrateMediaElements === 'function') {
    window.AnotherTalesMedia.hydrateMediaElements();
  }
}
syncHomeTeamGrid();

function renderCustomPagesUI() {
  const bar = document.getElementById('custom-pages-bar');
  const eyebrowEl = document.getElementById('page-eyebrow');
  const titleEl = document.getElementById('page-title');
  const descEl = document.getElementById('page-desc');
  const pages = state.customPages || [];

  if (bar) {
    if (pages.length === 0) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
    } else {
      bar.classList.remove('hidden');
      const allActive = !state.customPageSlug;
      const allPill = `<a href="/products" class="filter-tab${allActive ? ' active' : ''}" style="text-decoration:none;">🛍️ สินค้าทั้งหมด</a>`;
      const pagePills = pages
        .map((pg) => {
          const active = state.customPageSlug === pg.slug;
          return `<a href="/products?page=${encodeURIComponent(pg.slug)}" class="filter-tab${active ? ' active' : ''}" style="text-decoration:none;">📄 ${escapeHtml(pg.title)}</a>`;
        })
        .join('');
      bar.innerHTML = allPill + pagePills;
    }
  }

  const activePage = state.customPageSlug ? pages.find((pg) => pg.slug === state.customPageSlug) : null;
  if (activePage) {
    if (eyebrowEl) eyebrowEl.textContent = activePage.eyebrow || 'CUSTOM SHOWCASE';
    if (titleEl) titleEl.textContent = activePage.title;
    if (descEl) descEl.textContent = activePage.description || '';
    document.title = `${activePage.title} — ANOTHER TALES Official Store`;
  }
}

const urlParams = new URLSearchParams(window.location.search);
const initialPage = urlParams.get('page');
if (initialPage) {
  state.customPageSlug = initialPage;
}
const initialCat = urlParams.get('cat');
if (initialCat) {
  state.category = initialCat;
}
renderCustomPagesUI();
renderFilterTabs();
setCategory(state.category);
updateDbStatusUI();
updateAuthUI();
renderCart();
renderBannerCarousel();
initEmbers();

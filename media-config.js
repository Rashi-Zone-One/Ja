// Shared Banner Carousel, How-To Videos, Media Vault (Upload/Delete), Site Backgrounds & BGM Engine
(function (global) {
  const DEFAULT_BANNER_INTERVAL_MS = 3500;

  const DEFAULT_BANNER_SLIDES = [
    {
      id: 'slide-ac-hero',
      image: 'assets/hero-banner.jpg',
      badge: 'SEASON II • FEATURED',
      title: 'ANOTHER COMPANY — CHAPTER VI',
      subtitle: 'คอลเลกชันดาร์กแฟนตาซี สกิน Minecraft อิโมจิ ฟิกเกอร์ และภาพวาดออริจินัล',
      link: '/products?cat=another-company',
      ctaLabel: 'ช้อป Another Company →',
    },
    {
      id: 'slide-skin',
      image: 'assets/product-skin.jpg',
      badge: 'MINECRAFT SKIN',
      title: 'สกิน Minecraft HD Roleplay & คัตซีน',
      subtitle: 'รองรับทั้ง Java และ Bedrock Edition ดีไซน์ตรงปกจากตัวละครหลัก',
      link: '/products?cat=minecraft-skin',
      ctaLabel: 'ดูร้านสกิน Minecraft →',
    },
    {
      id: 'slide-emoji',
      image: 'assets/product-emoji.jpg',
      badge: 'DISCORD & STREAM',
      title: 'ชุดอิโมจิ Chibi Emotes สำหรับ Discord & ไลฟ์',
      subtitle: 'ไฟล์ PNG พื้นหลังโปร่งใสหลายขนาด นำไปใช้ในเซิร์ฟเวอร์ได้ทันที',
      link: '/products?cat=emoji',
      ctaLabel: 'ดูร้านอิโมจิ →',
    },
    {
      id: 'slide-figure',
      image: 'assets/product-figure.jpg',
      badge: 'COLLECTOR DROP',
      title: 'ฟิกเกอร์โมเดลตัวละคร Limited Collector',
      subtitle: 'งานปั้นสะสมฐานนาฬิกาเพลิงและความละเอียดระดับตั้งโชว์',
      link: '/products?cat=figure',
      ctaLabel: 'ดูร้านฟิกเกอร์ →',
    },
    {
      id: 'slide-artwork',
      image: 'assets/product-artwork.jpg',
      badge: 'ORIGINAL ART',
      title: 'ภาพวาดอาร์ตเวิร์ค 4K & คอมมิชชันตัวละคร',
      subtitle: 'งานภาพประกอบแสงเงาแฟนตาซีและสั่งวาดตัวละคร OC เฉพาะคุณ',
      link: '/products?cat=artwork',
      ctaLabel: 'ดูร้านภาพวาด →',
    },
  ];

  const DEFAULT_HOWTO_VIDEOS = [
    {
      id: 'howto-order-guide',
      title: 'แนะนำจักรวาล Another Tales & วิธีเลือกซื้อสินค้าในร้าน',
      category: 'การสั่งซื้อสินค้า',
      duration: 'วิดีโอแนะนำหลัก',
      videoUrl: 'https://www.youtube.com/watch?v=UQy3K42EB2s',
      description: 'ตัวอย่างวิดีโอวิธีการใช้งานร้านค้า — คลิกเลือกหมวดหมู่ที่ต้องการจากหน้ารวมร้านค้า, เช็กสต็อกและตัวเลือกสินค้า แล้วกดบันทึกหรือสั่งซื้อผ่านช่องทางที่แอดมินกำหนด (แอดมินสามารถเปลี่ยนหรือเพิ่มคลิปสอนใหม่ได้จาก /admin)',
    },
    {
      id: 'howto-skin-install',
      title: 'วิธีใช้งานและติดตั้งสกิน Minecraft (.png) & ไฟล์ดิจิทัล',
      category: 'การใช้งานสินค้า',
      duration: 'คู่มือไฟล์ดิจิทัล',
      videoUrl: 'https://www.youtube.com/watch?v=5JbVJuGx-To',
      description: 'แนวทางเตรียมตัวก่อนติดตั้งไฟล์สกิน Minecraft 64x64 / 128x128 สำหรับ Java Edition & Bedrock Edition รวมถึงการใช้งานไฟล์ภาพ PNG สำหรับอิโมจิ Discord และภาพวาด 4K',
    },
    {
      id: 'howto-order-support',
      title: 'วิธีตรวจสอบสถานะคำสั่งซื้อ & ติดต่อทีมงานผ่าน Discord',
      category: 'ติดตาม & สอบถาม',
      duration: 'บริการลูกค้า',
      videoUrl: 'https://www.youtube.com/watch?v=QmYt232_RKc',
      description: 'วิธีนำหมายเลขคำสั่งซื้อ (#AT-XXXX) หรืออีเมลมาค้นหาที่หน้า "ลืมหมายเลขคำสั่งซื้อ?" และขั้นตอนทักติดต่อทีมงานทาง Discord อย่างเป็นทางการ',
    },
  ];

  const DEFAULT_BACKGROUNDS = {
    pageBgImage: '',
    pageBgOpacity: 0.16,
    pageBgBlur: 0,
    shopBgImage: '',
    heroOverlayOpacity: 0.72,
  };

  const DEFAULT_BGM_CONFIG = {
    enabled: true,
    autoplayOnInteract: true,
    loopMode: 'single',
    volume: 0.35,
    activeTrackId: 'bgm-crimson-nocturne',
    tracks: [
      {
        id: 'bgm-crimson-nocturne',
        title: 'Crimson Nocturne (Dark Fantasy Ambient)',
        artist: 'Another Tales Studio Synth',
        sourceType: 'synth',
        url: 'synth:crimson-nocturne',
      },
      {
        id: 'bgm-guildhall-harp',
        title: 'GuildHall Tavern (Mystic Fantasy Harp)',
        artist: 'Another Tales Studio Synth',
        sourceType: 'synth',
        url: 'synth:guildhall-harp',
      },
      {
        id: 'bgm-arcane-portal',
        title: 'Arcane Portal (GuildGate Celestial Pad)',
        artist: 'Another Tales Studio Synth',
        sourceType: 'synth',
        url: 'synth:arcane-portal',
      },
    ],
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==================== Media Vault (Upload / Compress / Cache / Hydrate / Delete) ====================
  const MEDIA_CACHE_KEY = 'another_tales_media_cache';
  const MEDIA_INDEX_KEY = 'another_tales_media_index';
  const memoryMediaCache = new Map();
  const pendingMediaFetches = new Map();

  function loadMediaCacheMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(MEDIA_CACHE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveMediaToCache(mediaId, dataUrl) {
    if (!mediaId || !dataUrl) return;
    memoryMediaCache.set(mediaId, dataUrl);
    try {
      const map = loadMediaCacheMap();
      map[mediaId] = dataUrl;
      const serialized = JSON.stringify(map);
      localStorage.setItem(MEDIA_CACHE_KEY, serialized);
    } catch (_) {
      // Keep only the most recent 6 images in localStorage if storage quota is tight
      try {
        const entries = Array.from(memoryMediaCache.entries()).slice(-6);
        const compact = Object.fromEntries(entries);
        localStorage.setItem(MEDIA_CACHE_KEY, JSON.stringify(compact));
      } catch (__) {}
    }
  }

  function removeMediaFromCache(mediaId) {
    if (!mediaId) return;
    memoryMediaCache.delete(mediaId);
    try {
      const map = loadMediaCacheMap();
      delete map[mediaId];
      localStorage.setItem(MEDIA_CACHE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function getMediaDataUrl(mediaId) {
    if (!mediaId) return '';
    if (memoryMediaCache.has(mediaId)) return memoryMediaCache.get(mediaId);
    const map = loadMediaCacheMap();
    if (map[mediaId]) {
      memoryMediaCache.set(mediaId, map[mediaId]);
      return map[mediaId];
    }
    return '';
  }

  function parseMediaRef(rawUrl) {
    const str = String(rawUrl || '').trim();
    if (str.startsWith('atmedia:')) return str.slice('atmedia:'.length).trim();
    return '';
  }

  function resolveMediaUrl(rawUrl, fallbackAsset) {
    const str = String(rawUrl || '').trim();
    const refId = parseMediaRef(str);
    if (!refId) return str || (fallbackAsset || '');
    const cached = getMediaDataUrl(refId);
    if (cached) return cached;
    fetchSingleMediaDoc(refId);
    return fallbackAsset || '';
  }

  async function fetchSingleMediaDoc(mediaId) {
    if (!mediaId || getMediaDataUrl(mediaId)) return getMediaDataUrl(mediaId);
    if (pendingMediaFetches.has(mediaId)) return pendingMediaFetches.get(mediaId);
    const p = (async () => {
      if (!global.FirebaseStore || typeof global.FirebaseStore.getSettingDoc !== 'function') return '';
      try {
        const doc = await global.FirebaseStore.getSettingDoc(mediaId);
        if (!doc) return '';
        let fullDataUrl = doc.dataUrl || '';
        if (!fullDataUrl && Array.isArray(doc.chunkIds) && doc.chunkIds.length > 0) {
          const partDocs = await Promise.all(
            doc.chunkIds.map((cid) => global.FirebaseStore.getSettingDoc(cid).catch(() => null))
          );
          fullDataUrl = partDocs.map((pd) => (pd && pd.chunk ? pd.chunk : '')).join('');
        }
        if (fullDataUrl) {
          saveMediaToCache(mediaId, fullDataUrl);
          hydrateMediaElements();
          return fullDataUrl;
        }
      } catch (_) {}
      return '';
    })();
    pendingMediaFetches.set(mediaId, p);
    const res = await p;
    pendingMediaFetches.delete(mediaId);
    return res;
  }

  function hydrateMediaElements() {
    document.querySelectorAll('[data-at-media]').forEach((img) => {
      const id = img.getAttribute('data-at-media');
      const dataUrl = getMediaDataUrl(id);
      if (dataUrl) {
        if (img.src !== dataUrl) img.src = dataUrl;
        img.classList.remove('hidden');
        img.style.display = '';
        if (img.nextElementSibling && img.nextElementSibling.classList.contains('team-avatar-fallback')) {
          img.nextElementSibling.style.display = 'none';
        }
      } else if (id && global.FirebaseStore) {
        fetchSingleMediaDoc(id);
      }
    });
    document.querySelectorAll('[data-at-bg]').forEach((el) => {
      const id = el.getAttribute('data-at-bg');
      const dataUrl = getMediaDataUrl(id);
      if (dataUrl) {
        el.style.backgroundImage = `url("${dataUrl}")`;
      } else if (id && global.FirebaseStore) {
        fetchSingleMediaDoc(id);
      }
    });
  }

  function getStoredMediaIndex() {
    try {
      const list = JSON.parse(localStorage.getItem(MEDIA_INDEX_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function setStoredMediaIndex(items) {
    try {
      localStorage.setItem(MEDIA_INDEX_KEY, JSON.stringify(items || []));
    } catch (_) {}
  }

  function compressImageFile(file, opts = {}) {
    const maxDim = Number(opts.maxDim) || 1280;
    const maxBytes = Number(opts.maxBytes) || 260000;
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file provided'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
      reader.onload = () => {
        const rawData = String(reader.result || '');
        if (file.type === 'image/gif' && file.size <= 550000) {
          return resolve({
            dataUrl: rawData,
            mimeType: 'image/gif',
            width: 0,
            height: 0,
            sizeBytes: rawData.length,
            name: file.name,
          });
        }
        const img = new Image();
        img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
        img.onload = () => {
          let w = img.naturalWidth || 800;
          let h = img.naturalHeight || 800;
          const ratio = Math.min(1, maxDim / Math.max(w, h));
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          const preferPng = file.type === 'image/png' || file.type === 'image/webp';
          let mime = 'image/webp';
          let quality = 0.86;
          let out = canvas.toDataURL(mime, quality);
          if (!out.startsWith('data:image/webp')) {
            mime = preferPng ? 'image/png' : 'image/jpeg';
            out = canvas.toDataURL(mime, quality);
          }

          while (out.length > maxBytes && quality > 0.42) {
            quality -= 0.1;
            mime = 'image/webp';
            out = canvas.toDataURL(mime, quality);
            if (!out.startsWith('data:image/webp')) {
              mime = 'image/jpeg';
              out = canvas.toDataURL(mime, quality);
            }
          }

          if (out.length > maxBytes) {
            const scale2 = Math.sqrt(maxBytes / out.length) * 0.92;
            canvas.width = Math.max(240, Math.round(w * scale2));
            canvas.height = Math.max(240, Math.round(h * scale2));
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            out = canvas.toDataURL('image/jpeg', 0.78);
            w = canvas.width;
            h = canvas.height;
          }

          resolve({
            dataUrl: out,
            mimeType: mime,
            width: w,
            height: h,
            sizeBytes: out.length,
            name: file.name,
          });
        };
        img.src = rawData;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadMediaToVault(file, opts = {}) {
    const category = opts.category || 'general';
    const maxDim = opts.maxDim || (category === 'background' || category === 'banner' ? 1600 : 1024);
    const compressed = await compressImageFile(file, { maxDim, maxBytes: 280000 });
    const mediaId = `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const meta = {
      id: mediaId,
      name: compressed.name,
      category,
      width: compressed.width,
      height: compressed.height,
      sizeBytes: compressed.sizeBytes,
      mimeType: compressed.mimeType,
      updatedAtIso: new Date().toISOString(),
    };

    saveMediaToCache(mediaId, compressed.dataUrl);
    const indexList = getStoredMediaIndex();
    indexList.unshift(meta);
    setStoredMediaIndex(indexList);

    if (global.FirebaseStore && typeof global.FirebaseStore.saveSettingDocAdmin === 'function') {
      try {
        await global.FirebaseStore.saveSettingDocAdmin(mediaId, {
          ...meta,
          dataUrl: compressed.dataUrl,
        });
        await global.FirebaseStore.saveSettingDocAdmin('media_index', { items: indexList });
      } catch (err) {
        console.warn('Firestore media upload warning:', err);
      }
    }

    return {
      ...meta,
      ref: `atmedia:${mediaId}`,
      dataUrl: compressed.dataUrl,
    };
  }

  async function uploadAudioToVault(file) {
    if (!file) throw new Error('ไม่ได้เลือกไฟล์เสียง');
    if (file.size > 3400000) {
      throw new Error('ไฟล์เสียงใหญ่เกิน 3.2 MB — แนะนำบีบอัดเป็น MP3 ขนาดเล็กลงหรือวางลิงก์ URL โดยตรง');
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('อ่านไฟล์เสียงไม่สำเร็จ'));
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(file);
    });

    const audioId = `bgm_file_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    saveMediaToCache(audioId, dataUrl);

    if (global.FirebaseStore && typeof global.FirebaseStore.saveSettingDocAdmin === 'function') {
      const CHUNK_LEN = 500000;
      if (dataUrl.length <= CHUNK_LEN) {
        await global.FirebaseStore.saveSettingDocAdmin(audioId, {
          id: audioId,
          name: file.name,
          mimeType: file.type || 'audio/mpeg',
          sizeBytes: dataUrl.length,
          dataUrl,
        });
      } else {
        const chunkIds = [];
        for (let offset = 0, part = 0; offset < dataUrl.length; offset += CHUNK_LEN, part += 1) {
          const cid = `${audioId}_p${part}`;
          chunkIds.push(cid);
          await global.FirebaseStore.saveSettingDocAdmin(cid, {
            parentId: audioId,
            part,
            chunk: dataUrl.slice(offset, offset + CHUNK_LEN),
          });
        }
        await global.FirebaseStore.saveSettingDocAdmin(audioId, {
          id: audioId,
          name: file.name,
          mimeType: file.type || 'audio/mpeg',
          sizeBytes: dataUrl.length,
          chunkIds,
        });
      }
    }

    return {
      id: audioId,
      ref: `atmedia:${audioId}`,
      name: file.name,
      sizeBytes: dataUrl.length,
      dataUrl,
    };
  }

  async function deleteMediaFromVault(mediaIdOrRef) {
    const mediaId = parseMediaRef(mediaIdOrRef) || String(mediaIdOrRef || '').trim();
    if (!mediaId) return;
    removeMediaFromCache(mediaId);
    const nextIndex = getStoredMediaIndex().filter((m) => m.id !== mediaId);
    setStoredMediaIndex(nextIndex);
    if (global.FirebaseStore) {
      try {
        const doc = await global.FirebaseStore.getSettingDoc(mediaId).catch(() => null);
        if (doc && Array.isArray(doc.chunkIds)) {
          for (const cid of doc.chunkIds) {
            if (typeof global.FirebaseStore.deleteSettingDocAdmin === 'function') {
              await global.FirebaseStore.deleteSettingDocAdmin(cid).catch(() => {});
            }
          }
        }
        if (typeof global.FirebaseStore.deleteSettingDocAdmin === 'function') {
          await global.FirebaseStore.deleteSettingDocAdmin(mediaId).catch(() => {});
        }
        await global.FirebaseStore.saveSettingDocAdmin('media_index', { items: nextIndex });
      } catch (err) {
        console.warn('Firestore media delete warning:', err);
      }
    }
  }

  async function syncMediaIndexFromFirestore() {
    if (!global.FirebaseStore) return getStoredMediaIndex();
    try {
      const idxDoc = await global.FirebaseStore.getSettingDoc('media_index');
      if (idxDoc && Array.isArray(idxDoc.items)) {
        setStoredMediaIndex(idxDoc.items);
        return idxDoc.items;
      }
    } catch (_) {}
    return getStoredMediaIndex();
  }

  // ==================== Site Backgrounds Engine ====================
  function getStoredBackgrounds() {
    try {
      const saved = JSON.parse(localStorage.getItem('another_tales_backgrounds') || 'null');
      if (saved && typeof saved === 'object') {
        return { ...DEFAULT_BACKGROUNDS, ...saved };
      }
    } catch (_) {}
    return { ...DEFAULT_BACKGROUNDS };
  }

  function applySiteBackgrounds(customCfg) {
    const cfg = customCfg && typeof customCfg === 'object'
      ? { ...DEFAULT_BACKGROUNDS, ...customCfg }
      : getStoredBackgrounds();
    let layer = document.getElementById('site-bg-layer');
    const pageRaw = String(cfg.pageBgImage || '').trim();
    const pageRefId = parseMediaRef(pageRaw);
    const resolvedPageBg = pageRaw ? resolveMediaUrl(pageRaw, '') : '';

    if (!pageRaw) {
      if (layer) layer.remove();
    } else {
      if (!layer) {
        layer = document.createElement('div');
        layer.id = 'site-bg-layer';
        layer.className = 'site-bg-layer';
        layer.setAttribute('aria-hidden', 'true');
        document.body.prepend(layer);
      }
      if (pageRefId) layer.setAttribute('data-at-bg', pageRefId);
      else layer.removeAttribute('data-at-bg');

      layer.style.backgroundImage = resolvedPageBg ? `url("${resolvedPageBg}")` : 'none';
      const op = Math.max(0.04, Math.min(0.85, Number(cfg.pageBgOpacity ?? 0.16)));
      const blur = Math.max(0, Math.min(18, Number(cfg.pageBgBlur ?? 0)));
      layer.style.opacity = String(op);
      layer.style.filter = blur > 0 ? `blur(${blur}px)` : 'none';
      if (pageRefId && !resolvedPageBg) fetchSingleMediaDoc(pageRefId);
    }

    const shopRaw = String(cfg.shopBgImage || '').trim();
    const shopSection = document.getElementById('shop');
    if (shopSection) {
      if (!shopRaw) {
        shopSection.style.backgroundImage = '';
        shopSection.removeAttribute('data-at-bg');
      } else {
        const shopRefId = parseMediaRef(shopRaw);
        const resolvedShopBg = resolveMediaUrl(shopRaw, '');
        if (shopRefId) shopSection.setAttribute('data-at-bg', shopRefId);
        else shopSection.removeAttribute('data-at-bg');
        if (resolvedShopBg) {
          shopSection.style.backgroundImage = `linear-gradient(180deg, rgba(13,13,17,0.88), rgba(13,13,17,0.92)), url("${resolvedShopBg}")`;
          shopSection.style.backgroundSize = 'cover';
          shopSection.style.backgroundPosition = 'center';
        }
        if (shopRefId && !resolvedShopBg) fetchSingleMediaDoc(shopRefId);
      }
    }

    const heroOverlay = document.querySelector('.hero-overlay');
    if (heroOverlay && typeof cfg.heroOverlayOpacity === 'number') {
      const overlayVal = Math.max(0.15, Math.min(0.95, cfg.heroOverlayOpacity));
      heroOverlay.style.opacity = String(overlayVal);
    }
  }

  // ==================== Video Guide Parser ====================
  function extractYouTubeId(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return '';
    const patterns = [
      /(?:youtube\.com\/watch\?.*?\bv=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
      /^([A-Za-z0-9_-]{11})$/,
    ];
    for (const rx of patterns) {
      const m = url.match(rx);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function extractGoogleDriveId(rawUrl) {
    const url = String(rawUrl || '').trim();
    const m = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
    return m && m[1] ? m[1] : '';
  }

  function parseVideoSource(rawUrl) {
    const url = String(rawUrl || '').trim();
    if (!url) return { type: 'none', url: '', embedUrl: '', thumbUrl: '', label: 'ไม่มีวิดีโอ' };

    const ytId = extractYouTubeId(url);
    if (ytId) {
      return {
        type: 'youtube',
        id: ytId,
        url: `https://www.youtube.com/watch?v=${ytId}`,
        embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0&modestbranding=1`,
        thumbUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        label: 'YouTube Video',
      };
    }

    const gdId = extractGoogleDriveId(url);
    if (gdId) {
      return {
        type: 'drive',
        id: gdId,
        url,
        embedUrl: `https://drive.google.com/file/d/${gdId}/preview`,
        thumbUrl: 'assets/hero-banner.jpg',
        label: 'Google Drive Video',
      };
    }

    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url) || url.startsWith('blob:') || url.startsWith('data:video')) {
      return {
        type: 'mp4',
        url,
        embedUrl: url,
        thumbUrl: 'assets/hero-banner.jpg',
        label: 'Direct Video (MP4)',
      };
    }

    return {
      type: 'iframe',
      url,
      embedUrl: url,
      thumbUrl: 'assets/hero-banner.jpg',
      label: 'Embedded Video',
    };
  }

  function renderVideoPlayerMarkup(rawUrl, title) {
    const info = parseVideoSource(rawUrl);
    if (info.type === 'none') {
      return '<div class="howto-empty-player">ยังไม่มีลิงก์วิดีโอสำหรับรายการนี้</div>';
    }
    if (info.type === 'mp4') {
      return `<video controls playsinline preload="metadata" class="howto-native-video" title="${esc(title || 'วิดีโอวิธีการใช้งาน')}">
        <source src="${esc(info.embedUrl)}" />
        เบราว์เซอร์ของคุณไม่รองรับการเล่นวิดีโอนี้
      </video>`;
    }
    return `<iframe
      src="${esc(info.embedUrl)}"
      title="${esc(title || 'วิดีโอวิธีการใช้งาน')}"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen
      loading="lazy"
    ></iframe>`;
  }

  // ==================== Storefront Banner & HowTo Config Readers ====================
  function getStoredBannerConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem('another_tales_banners') || 'null');
      if (saved && Array.isArray(saved.items) && saved.items.length > 0) {
        return {
          items: saved.items,
          intervalMs: Math.max(1500, Number(saved.intervalMs) || DEFAULT_BANNER_INTERVAL_MS),
        };
      }
    } catch (_) {}
    return {
      items: DEFAULT_BANNER_SLIDES.map((s) => ({ ...s })),
      intervalMs: DEFAULT_BANNER_INTERVAL_MS,
    };
  }

  function getStoredHowtoVideos() {
    try {
      const saved = JSON.parse(localStorage.getItem('another_tales_howto_videos') || 'null');
      if (Array.isArray(saved) && saved.length > 0) {
        return saved;
      }
    } catch (_) {}
    return DEFAULT_HOWTO_VIDEOS.map((v) => ({ ...v }));
  }

  // ==================== Background Music Engine (Synth + MP3 / Uploaded Audio + Floating Controller) ====================
  const BGM_STORAGE_KEY = 'another_tales_bgm';
  const BGM_USER_PREF_KEY = 'another_tales_bgm_user_pref';

  function getStoredBgmConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(BGM_STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        const tracks = Array.isArray(saved.tracks) && saved.tracks.length > 0
          ? saved.tracks
          : DEFAULT_BGM_CONFIG.tracks.map((t) => ({ ...t }));
        return {
          ...DEFAULT_BGM_CONFIG,
          ...saved,
          volume: typeof saved.volume === 'number' ? Math.max(0, Math.min(1, saved.volume)) : DEFAULT_BGM_CONFIG.volume,
          tracks,
        };
      }
    } catch (_) {}
    return {
      ...DEFAULT_BGM_CONFIG,
      tracks: DEFAULT_BGM_CONFIG.tracks.map((t) => ({ ...t })),
    };
  }

  function createBgmController() {
    let config = getStoredBgmConfig();
    let userPref = {};
    try {
      userPref = JSON.parse(localStorage.getItem(BGM_USER_PREF_KEY) || '{}') || {};
    } catch (_) {
      userPref = {};
    }

    let isPlaying = false;
    let awaitingInteraction = false;
    let audioEl = null;
    let audioCtx = null;
    let masterGain = null;
    let synthTimer = null;
    let synthStep = 0;

    function saveUserPref(patch) {
      userPref = { ...userPref, ...patch };
      try {
        localStorage.setItem(BGM_USER_PREF_KEY, JSON.stringify(userPref));
      } catch (_) {}
    }

    function getCurrentTrack() {
      const id = userPref.trackId || config.activeTrackId;
      return config.tracks.find((t) => t.id === id) || config.tracks[0] || DEFAULT_BGM_CONFIG.tracks[0];
    }

    function getEffectiveVolume() {
      const v = typeof userPref.volume === 'number' ? userPref.volume : config.volume;
      return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.35));
    }

    function getEffectiveLoopMode() {
      const m = userPref.loopMode || config.loopMode || 'single';
      return m === 'playlist' ? 'playlist' : 'single';
    }

    function nextTrackInPlaylist() {
      const tracks = config.tracks || [];
      if (tracks.length <= 1) return getCurrentTrack();
      const current = getCurrentTrack();
      const idx = tracks.findIndex((t) => t.id === current?.id);
      const next = tracks[(idx + 1) % tracks.length];
      saveUserPref({ trackId: next.id, muted: false });
      return next;
    }

    let synthCycleTimer = null;

    function stopEngines() {
      if (synthTimer) {
        clearInterval(synthTimer);
        synthTimer = null;
      }
      if (synthCycleTimer) {
        clearTimeout(synthCycleTimer);
        synthCycleTimer = null;
      }
      if (audioEl) {
        try { audioEl.pause(); } catch (_) {}
      }
      if (masterGain && audioCtx) {
        try {
          masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.12);
        } catch (_) {}
      }
      isPlaying = false;
      updateWidgetUI();
    }

    function playSynthPreset(presetName) {
      const AudioContextCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioContextCtor) return false;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      if (!masterGain) {
        masterGain = audioCtx.createGain();
        masterGain.connect(audioCtx.destination);
      }
      masterGain.gain.setTargetAtTime(getEffectiveVolume() * 0.42, audioCtx.currentTime, 0.25);

      const PRESETS = {
        'crimson-nocturne': {
          stepMs: 920,
          notes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 261.63, 392.0, 440.0, 587.33, 523.25, 440.0],
          bass: [146.83, 146.83, 130.81, 116.54],
          wave: 'sine',
        },
        'guildhall-harp': {
          stepMs: 680,
          notes: [329.63, 392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 392.0],
          bass: [164.81, 196.0, 146.83, 164.81],
          wave: 'triangle',
        },
        'arcane-portal': {
          stepMs: 1150,
          notes: [277.18, 329.63, 415.3, 493.88, 554.37, 493.88, 415.3, 329.63],
          bass: [138.59, 110.0, 123.47, 138.59],
          wave: 'sine',
        },
      };
      const preset = PRESETS[presetName] || PRESETS['crimson-nocturne'];

      const triggerNote = () => {
        if (!audioCtx || !masterGain || !isPlaying) return;
        const now = audioCtx.currentTime;
        const noteFreq = preset.notes[synthStep % preset.notes.length];
        const osc = audioCtx.createOscillator();
        const env = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1450, now);

        osc.type = preset.wave;
        osc.frequency.setValueAtTime(noteFreq, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.28, now + 0.08);
        env.gain.exponentialRampToValueAtTime(0.001, now + (preset.stepMs / 1000) * 1.4);

        osc.connect(filter);
        filter.connect(env);
        env.connect(masterGain);
        osc.start(now);
        osc.stop(now + (preset.stepMs / 1000) * 1.5);

        if (synthStep % 3 === 0) {
          const bassFreq = preset.bass[Math.floor(synthStep / 3) % preset.bass.length];
          const bOsc = audioCtx.createOscillator();
          const bEnv = audioCtx.createGain();
          bOsc.type = 'sine';
          bOsc.frequency.setValueAtTime(bassFreq, now);
          bEnv.gain.setValueAtTime(0.0001, now);
          bEnv.gain.linearRampToValueAtTime(0.22, now + 0.45);
          bEnv.gain.exponentialRampToValueAtTime(0.001, now + 2.6);
          bOsc.connect(bEnv);
          bEnv.connect(masterGain);
          bOsc.start(now);
          bOsc.stop(now + 2.7);
        }
        synthStep += 1;
      };

      isPlaying = true;
      triggerNote();
      synthTimer = setInterval(triggerNote, preset.stepMs);
      return true;
    }

    async function startTrack(track) {
      const target = track || getCurrentTrack();
      if (!target) return false;
      stopEngines();

      const rawUrl = String(target.url || '').trim();
      if (rawUrl.startsWith('synth:') || target.sourceType === 'synth') {
        const presetId = rawUrl.replace(/^synth:/, '') || 'crimson-nocturne';
        const ok = playSynthPreset(presetId);
        awaitingInteraction = false;
        if (ok && getEffectiveLoopMode() === 'playlist' && (config.tracks || []).length > 1) {
          synthCycleTimer = setTimeout(() => {
            if (isPlaying) startTrack(nextTrackInPlaylist());
          }, 90000);
        }
        updateWidgetUI();
        return ok;
      }

      let srcUrl = rawUrl;
      const refId = parseMediaRef(rawUrl);
      if (refId) {
        srcUrl = getMediaDataUrl(refId) || (await fetchSingleMediaDoc(refId));
      }
      if (!srcUrl) {
        const ok = playSynthPreset('crimson-nocturne');
        awaitingInteraction = false;
        updateWidgetUI();
        return ok;
      }

      if (!audioEl) {
        audioEl = new Audio();
        audioEl.preload = 'auto';
        audioEl.addEventListener('ended', () => {
          if (getEffectiveLoopMode() === 'playlist' && (config.tracks || []).length > 1) {
            startTrack(nextTrackInPlaylist());
          } else {
            audioEl.currentTime = 0;
            audioEl.play().catch(() => {});
          }
        });
      }
      audioEl.loop = getEffectiveLoopMode() === 'single' || (config.tracks || []).length <= 1;
      audioEl.src = srcUrl;
      audioEl.volume = getEffectiveVolume();

      try {
        await audioEl.play();
        isPlaying = true;
        awaitingInteraction = false;
        updateWidgetUI();
        return true;
      } catch (_) {
        isPlaying = false;
        awaitingInteraction = true;
        updateWidgetUI();
        return false;
      }
    }

    function setVolume(vol) {
      const cleanVol = Math.max(0, Math.min(1, Number(vol)));
      saveUserPref({ volume: cleanVol });
      if (audioEl) audioEl.volume = cleanVol;
      if (masterGain && audioCtx) {
        masterGain.gain.setTargetAtTime(cleanVol * 0.42, audioCtx.currentTime, 0.1);
      }
      const slider = document.getElementById('bgm-vol-slider');
      if (slider) slider.value = String(Math.round(cleanVol * 100));
    }

    async function togglePlay() {
      if (isPlaying) {
        saveUserPref({ muted: true });
        stopEngines();
      } else {
        saveUserPref({ muted: false });
        await startTrack();
      }
    }

    function selectTrack(trackId) {
      saveUserPref({ trackId, muted: false });
      startTrack();
    }

    function toggleLoopMode() {
      const next = getEffectiveLoopMode() === 'playlist' ? 'single' : 'playlist';
      saveUserPref({ loopMode: next });
      if (audioEl) {
        audioEl.loop = next === 'single' || (config.tracks || []).length <= 1;
      }
      updateWidgetUI();
    }

    function updateWidgetUI() {
      const widget = document.getElementById('bgm-float-widget');
      if (!widget) return;
      if (config.enabled === false) {
        widget.classList.add('hidden');
        return;
      }
      widget.classList.remove('hidden');
      const track = getCurrentTrack();
      const loopMode = getEffectiveLoopMode();
      const titleEl = document.getElementById('bgm-track-title');
      const statusEl = document.getElementById('bgm-status-text');
      const btnEl = document.getElementById('bgm-toggle-btn');
      const selEl = document.getElementById('bgm-track-select');
      const volEl = document.getElementById('bgm-vol-slider');
      const loopBtn = document.getElementById('bgm-loop-btn');

      if (titleEl) titleEl.textContent = track?.title || 'เพลงพื้นหลังร้าน';
      if (statusEl) {
        statusEl.textContent = isPlaying
          ? `♫ เล่นต่อเนื่อง (${loopMode === 'playlist' ? 'วนเพลย์ลิสต์' : 'วนลูปเพลงเดียว'})`
          : (awaitingInteraction ? 'คลิกที่ใดก็ได้หรือกดเล่นเพลง' : '⏸ พักเสียงชั่วคราว');
      }
      if (btnEl) {
        btnEl.textContent = isPlaying ? '⏸' : '▶';
        btnEl.setAttribute('aria-label', isPlaying ? 'หยุดเพลงพื้นหลัง' : 'เล่นเพลงพื้นหลัง');
      }
      if (loopBtn) {
        loopBtn.textContent = loopMode === 'playlist' ? '🔁 วนลูปทั้งเพลย์ลิสต์' : '🔂 วนลูปเพลงนี้ตลอดเวลา';
      }
      widget.classList.toggle('playing', isPlaying);
      if (volEl) volEl.value = String(Math.round(getEffectiveVolume() * 100));
      if (selEl) {
        selEl.innerHTML = (config.tracks || [])
          .map((t) => `<option value="${esc(t.id)}"${track && t.id === track.id ? ' selected' : ''}>${esc(t.title)}</option>`)
          .join('');
      }
    }

    function mountStorefrontWidget() {
      if (global.location.pathname.includes('/admin')) return;
      if (document.getElementById('bgm-float-widget')) {
        updateWidgetUI();
        return;
      }
      const el = document.createElement('div');
      el.id = 'bgm-float-widget';
      el.className = 'bgm-float-widget';
      el.innerHTML = `
        <button type="button" class="bgm-disc-btn" id="bgm-toggle-btn" aria-label="เล่นเพลงพื้นหลัง">▶</button>
        <div class="bgm-info">
          <div class="bgm-title-row">
            <span class="bgm-title" id="bgm-track-title">Crimson Nocturne</span>
            <button type="button" class="bgm-expand-btn" id="bgm-expand-btn" title="เลือกเพลง &amp; ปรับเสียง" aria-label="เลือกเพลงและปรับเสียง">⚙️</button>
          </div>
          <div class="bgm-sub" id="bgm-status-text">กด ▶ เพื่อเปิดเพลงพื้นหลัง</div>
          <div class="bgm-drawer hidden" id="bgm-drawer">
            <select id="bgm-track-select" aria-label="เลือกเพลงพื้นหลัง"></select>
            <div class="bgm-vol-row">
              <span>🔊</span>
              <input type="range" id="bgm-vol-slider" min="0" max="100" value="35" aria-label="ระดับเสียงเพลงพื้นหลัง" />
            </div>
            <button type="button" class="coupon-btn" id="bgm-loop-btn" style="padding:4px 8px;font-size:0.72rem;width:100%;">🔂 วนลูปเพลงนี้ตลอดเวลา</button>
          </div>
        </div>
      `;
      document.body.appendChild(el);

      document.getElementById('bgm-toggle-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePlay();
      });
      document.getElementById('bgm-expand-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('bgm-drawer')?.classList.toggle('hidden');
      });
      document.getElementById('bgm-track-select')?.addEventListener('change', (e) => {
        selectTrack(e.target.value);
      });
      document.getElementById('bgm-vol-slider')?.addEventListener('input', (e) => {
        setVolume(Number(e.target.value) / 100);
      });
      document.getElementById('bgm-loop-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleLoopMode();
      });

      updateWidgetUI();

      // Autoplay unlock on first interaction if enabled and not manually muted
      if (config.enabled !== false && config.autoplayOnInteract !== false && userPref.muted !== true) {
        awaitingInteraction = true;
        updateWidgetUI();
        const unlock = () => {
          document.removeEventListener('pointerdown', unlock, true);
          document.removeEventListener('keydown', unlock, true);
          if (!isPlaying && userPref.muted !== true && config.enabled !== false) {
            startTrack();
          }
        };
        document.addEventListener('pointerdown', unlock, { capture: true, once: true });
        document.addEventListener('keydown', unlock, { capture: true, once: true });
      }
    }

    function applyConfig(nextCfg) {
      if (!nextCfg || typeof nextCfg !== 'object') return;
      const tracks = Array.isArray(nextCfg.tracks) && nextCfg.tracks.length > 0
        ? nextCfg.tracks
        : DEFAULT_BGM_CONFIG.tracks.map((t) => ({ ...t }));
      config = {
        ...DEFAULT_BGM_CONFIG,
        ...nextCfg,
        volume: typeof nextCfg.volume === 'number' ? Math.max(0, Math.min(1, nextCfg.volume)) : DEFAULT_BGM_CONFIG.volume,
        tracks,
      };
      if (config.enabled === false && isPlaying) stopEngines();
      updateWidgetUI();
    }

    return {
      mount: mountStorefrontWidget,
      applyConfig,
      startTrack,
      stop: stopEngines,
      togglePlay,
      toggleLoopMode,
      setVolume,
      selectTrack,
      getState: () => ({ isPlaying, awaitingInteraction, config, loopMode: getEffectiveLoopMode(), currentTrack: getCurrentTrack() }),
    };
  }

  const bgmController = createBgmController();

  // ==================== Auto-Init Global Backgrounds + BGM + Firestore Media Hydration ====================
  async function syncGlobalVisualsAndBgm() {
    applySiteBackgrounds();
    hydrateMediaElements();
    bgmController.mount();

    if (!global.FirebaseStore) return;
    try {
      const [bgDoc, bgmDoc] = await Promise.all([
        global.FirebaseStore.getSettingDoc('backgrounds').catch(() => null),
        global.FirebaseStore.getSettingDoc('bgm').catch(() => null),
      ]);
      if (bgDoc) {
        const cleanBg = { ...DEFAULT_BACKGROUNDS, ...bgDoc };
        delete cleanBg.updatedAt;
        localStorage.setItem('another_tales_backgrounds', JSON.stringify(cleanBg));
        applySiteBackgrounds(cleanBg);
      }
      if (bgmDoc) {
        const cleanBgm = { ...bgmDoc };
        delete cleanBgm.updatedAt;
        localStorage.setItem(BGM_STORAGE_KEY, JSON.stringify(cleanBgm));
        bgmController.applyConfig(cleanBgm);
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      syncGlobalVisualsAndBgm();
    });
  } else {
    syncGlobalVisualsAndBgm();
  }
  global.addEventListener('firebase-store-ready', () => {
    syncGlobalVisualsAndBgm();
    hydrateMediaElements();
  }, { once: true });

  global.AnotherTalesMedia = {
    DEFAULT_BANNER_INTERVAL_MS,
    DEFAULT_BANNER_SLIDES,
    DEFAULT_HOWTO_VIDEOS,
    DEFAULT_BACKGROUNDS,
    DEFAULT_BGM_CONFIG,
    parseVideoSource,
    renderVideoPlayerMarkup,
    getStoredBannerConfig,
    getStoredHowtoVideos,
    getStoredBackgrounds,
    applySiteBackgrounds,
    getStoredBgmConfig,
    bgm: bgmController,
    parseMediaRef,
    resolveMediaUrl,
    hydrateMediaElements,
    compressImageFile,
    uploadMediaToVault,
    uploadAudioToVault,
    deleteMediaFromVault,
    getStoredMediaIndex,
    syncMediaIndexFromFirestore,
    getMediaDataUrl,
    saveMediaToCache,
    fetchSingleMediaDoc,
  };
})(window);

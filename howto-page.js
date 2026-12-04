// Dedicated Page Script for /howto (Video Tutorials & Store Guide)
(function (global) {
  const core = global.AnotherTalesCore;
  const media = global.AnotherTalesMedia;
  const esc = core ? core.escapeHtml : (s) => String(s || '');
  const showToast = core ? core.showToast : () => {};

  let videos = media ? media.getStoredHowtoVideos() : [];
  let selectedCat = 'all';
  const initialVideoParam = new URLSearchParams(global.location.search).get('video') || '';
  let activeVideoId = (videos.find((v) => v.id === initialVideoParam) || videos[0] || {}).id || '';

  function renderActivePlayer() {
    const current = videos.find((v) => v.id === activeVideoId) || videos[0];
    const frameEl = document.getElementById('howto-player-frame');
    const badgeEl = document.getElementById('howto-active-badge');
    const sourceEl = document.getElementById('howto-active-source');
    const titleEl = document.getElementById('howto-active-title');
    const descEl = document.getElementById('howto-active-desc');
    const origLinkEl = document.getElementById('howto-open-original');

    if (!current) {
      if (frameEl) frameEl.innerHTML = '<div class="howto-empty-player">ยังไม่มีวิดีโอวิธีการใช้งานในระบบ</div>';
      if (titleEl) titleEl.textContent = 'ยังไม่มีคลิปวิดีโอแนะนำ';
      if (descEl) descEl.textContent = 'แอดมินสามารถเพิ่มวิดีโอ YouTube, Google Drive หรือ MP4 ได้จากหน้า /admin';
      return;
    }

    activeVideoId = current.id;
    const srcInfo = media ? media.parseVideoSource(current.videoUrl) : { label: 'Video', url: current.videoUrl };
    if (frameEl && media) {
      frameEl.innerHTML = media.renderVideoPlayerMarkup(current.videoUrl, current.title);
    }
    if (badgeEl) badgeEl.textContent = `🎬 ${current.category || 'คู่มือการใช้งาน'}`;
    if (sourceEl) sourceEl.textContent = current.duration ? `${srcInfo.label} • ${current.duration}` : srcInfo.label;
    if (titleEl) titleEl.textContent = current.title || 'วิดีโอวิธีการใช้งาน';
    if (descEl) descEl.textContent = current.description || '';
    if (origLinkEl) origLinkEl.href = srcInfo.url || current.videoUrl || 'https://www.youtube.com/@AnotherTalesporject';
  }

  function renderPlaylist() {
    const tabsEl = document.getElementById('howto-category-tabs');
    const gridEl = document.getElementById('howto-playlist-grid');
    const countEl = document.getElementById('howto-count-label');
    if (!gridEl) return;

    const categories = Array.from(new Set(videos.map((v) => v.category || 'ทั่วไป')));
    if (tabsEl) {
      const allBtn = `<button type="button" class="filter-tab${selectedCat === 'all' ? ' active' : ''}" data-howto-cat="all">ทั้งหมด (${videos.length})</button>`;
      const catBtns = categories
        .map((c) => {
          const cnt = videos.filter((v) => (v.category || 'ทั่วไป') === c).length;
          return `<button type="button" class="filter-tab${selectedCat === c ? ' active' : ''}" data-howto-cat="${esc(c)}">${esc(c)} (${cnt})</button>`;
        })
        .join('');
      tabsEl.innerHTML = allBtn + catBtns;
    }

    const filtered = selectedCat === 'all'
      ? videos
      : videos.filter((v) => (v.category || 'ทั่วไป') === selectedCat);

    if (countEl) countEl.textContent = String(filtered.length);

    if (filtered.length === 0) {
      gridEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>ยังไม่มีวิดีโอในหัวข้อนี้</p></div>';
      return;
    }

    gridEl.innerHTML = filtered
      .map((v) => {
        const srcInfo = media ? media.parseVideoSource(v.videoUrl) : { thumbUrl: 'assets/hero-banner.jpg', label: 'Video' };
        const isCurrent = v.id === activeVideoId;
        return `
          <button type="button" class="howto-video-card${isCurrent ? ' active' : ''}" data-pick-video="${esc(v.id)}">
            <div class="howto-thumb">
              <img src="${esc(srcInfo.thumbUrl || 'assets/hero-banner.jpg')}" alt="${esc(v.title)}" loading="lazy" onerror="this.src='assets/hero-banner.jpg'">
              <span class="howto-play-pill">${isCurrent ? '▶ กำลังเล่น' : '▶ กดเพื่อรับชม'}</span>
            </div>
            <div class="howto-card-body">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span class="badge-gold" style="font-size:0.7rem;padding:2px 8px;">${esc(v.category || 'คู่มือ')}</span>
                <span class="muted" style="font-size:0.74rem;">${esc(v.duration || srcInfo.label)}</span>
              </div>
              <div class="howto-card-title">${esc(v.title)}</div>
              <div class="howto-card-desc">${esc(v.description || '')}</div>
            </div>
          </button>`;
      })
      .join('');
  }

  document.getElementById('howto-category-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-howto-cat]');
    if (!btn) return;
    selectedCat = btn.dataset.howtoCat || 'all';
    renderPlaylist();
  });

  document.getElementById('howto-playlist-grid')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-pick-video]');
    if (!card) return;
    activeVideoId = card.dataset.pickVideo;
    if (global.history && global.history.replaceState) {
      const next = new URL(global.location.href);
      next.searchParams.set('video', activeVideoId);
      global.history.replaceState({}, '', `${next.pathname}${next.search}`);
    }
    renderActivePlayer();
    renderPlaylist();
    document.getElementById('howto-player-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  document.getElementById('howto-copy-link')?.addEventListener('click', async () => {
    const shareUrl = `${global.location.origin}/howto${activeVideoId ? `?video=${encodeURIComponent(activeVideoId)}` : ''}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('คัดลอกลิงก์วิดีโอวิธีการใช้งานเรียบร้อยแล้ว 🔗');
      } else {
        showToast(shareUrl);
      }
    } catch (_) {
      showToast('คัดลอกลิงก์เรียบร้อยแล้ว');
    }
  });

  renderActivePlayer();
  renderPlaylist();

  let synced = false;
  async function syncHowtoFromFirestore() {
    if (synced || !global.FirebaseStore) return;
    synced = true;
    try {
      const doc = await global.FirebaseStore.getSettingDoc('howto');
      if (doc && Array.isArray(doc.items) && doc.items.length > 0) {
        videos = doc.items;
        localStorage.setItem('another_tales_howto_videos', JSON.stringify(videos));
        if (!videos.some((v) => v.id === activeVideoId)) {
          activeVideoId = videos[0]?.id || '';
        }
        renderActivePlayer();
        renderPlaylist();
      }
    } catch (err) {
      console.warn('Firestore howto fallback:', err);
    }
  }
  if (global.FirebaseStore) syncHowtoFromFirestore();
  else {
    global.addEventListener('firebase-store-ready', syncHowtoFromFirestore, { once: true });
    global.addEventListener('load', syncHowtoFromFirestore, { once: true });
  }
})(window);

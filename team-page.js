// Dedicated Page Script for /team (Google Sheets Primary + Creators & Profiles)
(function (global) {
  const core = global.AnotherTalesCore;
  const gridEl = document.getElementById('team-grid');
  const countEl = document.getElementById('team-count-label');

  function render(list) {
    if (!core || !gridEl) return;
    const clean = core.filterTeamCreators(list);
    core.renderTeamCardsGrid(gridEl, countEl, clean);
  }

  let customTeam = null;
  try {
    customTeam = JSON.parse(localStorage.getItem('another_tales_team') || 'null');
  } catch (_) {}
  render(customTeam);

  let teamSynced = false;
  async function syncTeamPrimarySources() {
    if (!core || teamSynced) return;
    teamSynced = true;
    let firestoreItems = null;
    if (global.FirebaseStore) {
      try {
        const doc = await global.FirebaseStore.getSettingDoc('team');
        if (doc && Array.isArray(doc.items)) firestoreItems = doc.items;
      } catch (err) {
        console.warn('Firestore team metadata fallback:', err);
      }
    }
    const res = await core.syncTeamWithGoogleSheetsFirst(firestoreItems);
    if (res && Array.isArray(res.items) && res.items.length > 0) {
      render(res.items);
    }
  }

  syncTeamPrimarySources();
  global.addEventListener('firebase-store-ready', () => {
    teamSynced = false;
    syncTeamPrimarySources();
  }, { once: true });
})(window);

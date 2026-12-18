(function () {
  'use strict';

  
  const SUPABASE_URL = 'https://wqacujdtzvvjbjmohlpb.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxYWN1amR0enZ2amJqbW9obHBiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc2Mjc0ODQsImV4cCI6MjExMzIwMzQ4NH0.wTVmGJ7uP6EHxGgdqW9X4j30cu4Xq3q9fsKwjFWp5Mo';
  const STORAGE_BUCKET = 'foto-kenangan';



  const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

  const DEFAULT_SETTINGS = {
    couple_name: 'Aku & Kamu',
    start_date: new Date().toISOString().slice(0, 10),
    hero_title: 'Setiap Langkah Kecil yang Ingin Selalu Kita Ingat',
    hero_subtitle:
      'Kumpulan foto, cerita singkat, dan tempat-tempat favorit yang kita lewati bersama—isi langsung dari sini kapan saja oleh kamu atau dia.'
  };

  const LOCAL_MEMORIES_KEY = 'jejak_kita_memories_v2';
  const LOCAL_SETTINGS_KEY = 'jejak_kita_settings_v2';

  let albumSettings = Object.assign({}, DEFAULT_SETTINGS);
  let memories = [];
  let currentFiltered = [];
  let activeCategory = 'Semua';
  let searchQuery = '';
  let showFavOnly = false;
  let viewMode = 'timeline';
  let lightboxIndex = 0;

  // Form edit state
  let editingMemoryId = null;
  let pendingPhotoFile = null;
  let pendingPhotoDataUrl = '';
  let pendingDeleteId = null;

  // DOM Elements
  const dbStatusBadge = document.getElementById('db-status-badge');
  const loadingState = document.getElementById('loading-state');
  const memoriesContainer = document.getElementById('memories-container');
  const emptyAlbumState = document.getElementById('empty-album-state');
  const emptyFilterState = document.getElementById('empty-filter-state');
  const controlsBar = document.getElementById('controls-bar');

  const categoryPills = document.getElementById('category-pills');
  const searchInput = document.getElementById('search-input');
  const btnViewTimeline = document.getElementById('btn-view-timeline');
  const btnViewGrid = document.getElementById('btn-view-grid');
  const btnFavOnly = document.getElementById('btn-fav-only');
  const favFilterIcon = document.getElementById('fav-filter-icon');
  const btnResetFilters = document.getElementById('btn-reset-filters');

  const btnOpenAdd = document.getElementById('btn-open-add');
  const btnEmptyAdd = document.getElementById('btn-empty-add');
  const btnOpenSettings = document.getElementById('btn-open-settings');
  const btnEmptySettings = document.getElementById('btn-empty-settings');

  const addModal = document.getElementById('add-modal');
  const addModalTitle = document.getElementById('add-modal-title');
  const btnCloseAdd = document.getElementById('btn-close-add');
  const btnCancelAdd = document.getElementById('btn-cancel-add');
  const addForm = document.getElementById('add-memory-form');
  const btnSubmitMemory = document.getElementById('btn-submit-memory');
  const fPhotoFile = document.getElementById('f-photo-file');
  const fPhotoPreviewWrap = document.getElementById('f-photo-preview-wrap');
  const fPhotoPreview = document.getElementById('f-photo-preview');
  const fPhotoEmptyHint = document.getElementById('f-photo-empty-hint');

  const settingsModal = document.getElementById('settings-modal');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const btnCancelSettings = document.getElementById('btn-cancel-settings');
  const settingsForm = document.getElementById('settings-form');
  const btnSaveSettings = document.getElementById('btn-save-settings');

  const lightboxModal = document.getElementById('lightbox-modal');
  const btnLbClose = document.getElementById('btn-lb-close');
  const btnLbPrev = document.getElementById('btn-lb-prev');
  const btnLbNext = document.getElementById('btn-lb-next');
  const lbMediaWrap = document.getElementById('lb-media-wrap');
  const lbCategory = document.getElementById('lb-category');
  const lbDate = document.getElementById('lb-date');
  const lbTitle = document.getElementById('lb-title');
  const lbLocation = document.getElementById('lb-location');
  const lbAuthor = document.getElementById('lb-author');
  const lbStory = document.getElementById('lb-story');
  const lbCounter = document.getElementById('lb-counter');
  const btnLbFav = document.getElementById('btn-lb-fav');
  const lbFavIcon = document.getElementById('lb-fav-icon');
  const lbFavText = document.getElementById('lb-fav-text');
  const btnLbEdit = document.getElementById('btn-lb-edit');
  const btnLbDelete = document.getElementById('btn-lb-delete');

  const deleteModal = document.getElementById('delete-modal');
  const btnCancelDelete = document.getElementById('btn-cancel-delete');
  const btnConfirmDelete = document.getElementById('btn-confirm-delete');

  const toastWrap = document.getElementById('toast-wrap');

  // Utilities
  function showToast(msg) {
    const el = document.createElement('div');
    el.className = 'fade-up px-4 py-2.5 rounded-full bg-rose-950 text-white text-xs sm:text-sm font-medium shadow-lg';
    el.textContent = msg;
    toastWrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 260);
    }, 2600);
  }

  function loadLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function saveLocal(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (err) {
      showToast('Penyimpanan browser penuh, coba foto yang lebih kecil.');
    }
  }

  function formatIndoDate(isoStr) {
    if (!isoStr) return '';
    const parts = isoStr.split('-');
    if (parts.length !== 3) return isoStr;
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d) || !months[m]) return isoStr;
    return d + ' ' + months[m] + ' ' + y;
  }

  function calcDaysTogether(startIso) {
    const start = new Date(startIso + 'T00:00:00');
    const now = new Date();
    if (isNaN(start.getTime())) return 1;
    const diffMs = now.getTime() - start.getTime();
    return Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
  }

  function compressImageFile(file, maxWidth, quality) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = reject;
        img.onload = function () {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          canvas.toBlob(
            function (blob) {
              resolve({ blob: blob, dataUrl: dataUrl });
            },
            'image/jpeg',
            quality
          );
        };
        img.src = String(ev.target.result);
      };
      reader.readAsDataURL(file);
    });
  }

  // ============================================================
  // DATA LAYER (SUPABASE REST + STORAGE / FALLBACK LOKAL)
  // ============================================================
 function sbHeaders(extra) {
  const headers = { apikey: SUPABASE_ANON_KEY };
  if (SUPABASE_ANON_KEY.startsWith('eyJ')) {
    headers.Authorization = 'Bearer ' + SUPABASE_ANON_KEY;
  }
  return Object.assign(headers, extra || {});
}

  async function uploadPhotoToSupabase(blob) {
    const filename = 'momen_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7) + '.jpg';
    const uploadUrl = SUPABASE_URL + '/storage/v1/object/' + STORAGE_BUCKET + '/' + filename;
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: sbHeaders({ 'Content-Type': 'image/jpeg' }),
      body: blob
    });
    if (!res.ok) {
      throw new Error('Gagal mengunggah foto ke Supabase Storage');
    }
    return SUPABASE_URL + '/storage/v1/object/public/' + STORAGE_BUCKET + '/' + filename;
  }

  async function fetchAllData() {
    if (!USE_SUPABASE) {
      albumSettings = Object.assign({}, DEFAULT_SETTINGS, loadLocal(LOCAL_SETTINGS_KEY, {}));
      memories = loadLocal(LOCAL_MEMORIES_KEY, []);
      updateDbBadge(false);
      renderAll();
      return;
    }

    loadingState.classList.remove('hidden');
    try {
      const [memRes, setRes] = await Promise.all([
        fetch(SUPABASE_URL + '/rest/v1/kenangan?select=*&order=event_date.asc,created_at.asc', {
          headers: sbHeaders()
        }),
        fetch(SUPABASE_URL + '/rest/v1/album_settings?id=eq.1&select=*', {
          headers: sbHeaders()
        })
      ]);

      if (!memRes.ok) throw new Error('Gagal memuat tabel kenangan');
      memories = await memRes.json();

      if (setRes.ok) {
        const rows = await setRes.json();
        if (Array.isArray(rows) && rows.length > 0) {
          albumSettings = Object.assign({}, DEFAULT_SETTINGS, rows[0]);
        }
      }
      updateDbBadge(true);
    } catch (err) {
      showToast('Gagal terhubung ke Supabase, beralih ke mode lokal.');
      albumSettings = Object.assign({}, DEFAULT_SETTINGS, loadLocal(LOCAL_SETTINGS_KEY, {}));
      memories = loadLocal(LOCAL_MEMORIES_KEY, []);
      updateDbBadge(false);
    } finally {
      loadingState.classList.add('hidden');
      renderAll();
    }
  }

  async function saveSettingsData(nextSettings) {
    albumSettings = Object.assign({}, albumSettings, nextSettings);
    if (!USE_SUPABASE) {
      saveLocal(LOCAL_SETTINGS_KEY, albumSettings);
      return;
    }
    const res = await fetch(SUPABASE_URL + '/rest/v1/album_settings?id=eq.1', {
      method: 'PATCH',
      headers: sbHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      }),
      body: JSON.stringify({
        couple_name: albumSettings.couple_name,
        start_date: albumSettings.start_date,
        hero_title: albumSettings.hero_title,
        hero_subtitle: albumSettings.hero_subtitle
      })
    });
    if (!res.ok) throw new Error('Gagal menyimpan pengaturan ke Supabase');
  }

  async function createOrUpdateMemory(payload, existingId) {
    if (!USE_SUPABASE) {
      if (existingId) {
        memories = memories.map(function (m) {
          return String(m.id) === String(existingId) ? Object.assign({}, m, payload) : m;
        });
      } else {
        memories.push(
          Object.assign(
            { id: 'loc-' + Date.now(), is_favorite: false, created_at: new Date().toISOString() },
            payload
          )
        );
      }
      saveLocal(LOCAL_MEMORIES_KEY, memories);
      return;
    }

    if (existingId) {
      const res = await fetch(SUPABASE_URL + '/rest/v1/kenangan?id=eq.' + encodeURIComponent(existingId), {
        method: 'PATCH',
        headers: sbHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Gagal memperbarui kenangan');
      const updated = await res.json();
      if (updated[0]) {
        memories = memories.map(function (m) {
          return String(m.id) === String(existingId) ? updated[0] : m;
        });
      }
    } else {
      const res = await fetch(SUPABASE_URL + '/rest/v1/kenangan', {
        method: 'POST',
        headers: sbHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify(Object.assign({ is_favorite: false }, payload))
      });
      if (!res.ok) throw new Error('Gagal menyimpan kenangan');
      const inserted = await res.json();
      if (inserted[0]) memories.push(inserted[0]);
    }
  }

  async function toggleFavoriteData(memory) {
    const nextVal = !memory.is_favorite;
    memory.is_favorite = nextVal;
    if (!USE_SUPABASE) {
      saveLocal(LOCAL_MEMORIES_KEY, memories);
      return;
    }
    const res = await fetch(SUPABASE_URL + '/rest/v1/kenangan?id=eq.' + encodeURIComponent(memory.id), {
      method: 'PATCH',
      headers: sbHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      }),
      body: JSON.stringify({ is_favorite: nextVal })
    });
    if (!res.ok) {
      memory.is_favorite = !nextVal;
      throw new Error('Gagal mengubah favorit');
    }
  }

  async function deleteMemoryData(id) {
    if (!USE_SUPABASE) {
      memories = memories.filter(function (m) {
        return String(m.id) !== String(id);
      });
      saveLocal(LOCAL_MEMORIES_KEY, memories);
      return;
    }
    const res = await fetch(SUPABASE_URL + '/rest/v1/kenangan?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE',
      headers: sbHeaders()
    });
    if (!res.ok) throw new Error('Gagal menghapus kenangan');
    memories = memories.filter(function (m) {
      return String(m.id) !== String(id);
    });
  }

  // ============================================================
  // RENDER UI
  // ============================================================
  function updateDbBadge(connected) {
    if (connected) {
      dbStatusBadge.className =
        'hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200';
      dbStatusBadge.innerHTML =
        '<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span><span>Database Aktif</span>';
    } else {
      dbStatusBadge.className =
        'hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200';
      dbStatusBadge.innerHTML =
        '<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span><span>Mode Lokal</span>';
    }
  }

  function renderHeaderAndStats() {
    const uniquePlaces = {};
    memories.forEach(function (m) {
      if (m.location) uniquePlaces[m.location.trim().toLowerCase()] = true;
    });

    const days = calcDaysTogether(albumSettings.start_date);
    document.getElementById('nav-couple-name').textContent = 'Jejak ' + albumSettings.couple_name;
    document.getElementById('nav-days-badge').textContent = 'Hari ke-' + days + ' bersama';
    document.getElementById('hero-title').textContent = albumSettings.hero_title;
    document.getElementById('hero-subtitle').textContent = albumSettings.hero_subtitle;

    document.getElementById('stat-days').textContent = String(days);
    document.getElementById('stat-memories').textContent = String(memories.length);
    document.getElementById('stat-places').textContent = String(Object.keys(uniquePlaces).length);
  }

  function createNoPhotoBox(isGrid) {
    const box = document.createElement('div');
    box.className =
      (isGrid ? 'w-full aspect-[4/3]' : 'w-full h-56 sm:h-64') +
      ' rounded-2xl bg-gradient-to-br from-rose-50 to-amber-50/70 border border-rose-100 flex flex-col items-center justify-center p-4 text-center';
    box.innerHTML =
      '<span class="text-3xl mb-1.5" aria-hidden="true">💌</span>' +
      '<span class="text-xs font-medium text-rose-400">Catatan tanpa foto</span>';
    return box;
  }

  function buildPhotoElement(memory, idx, isGrid) {
    const wrap = document.createElement('div');
    wrap.className = 'relative overflow-hidden rounded-2xl cursor-pointer group';

    const src = (memory.photo_url || '').trim();
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = memory.title;
      img.className =
        (isGrid ? 'w-full aspect-[4/3]' : 'w-full h-56 sm:h-64') +
        ' object-cover rounded-2xl transition-transform duration-500 group-hover:scale-105';
      img.onerror = function () {
        wrap.innerHTML = '';
        wrap.appendChild(createNoPhotoBox(isGrid));
      };
      wrap.appendChild(img);
    } else {
      wrap.appendChild(createNoPhotoBox(isGrid));
    }

    wrap.addEventListener('click', function () {
      openLightbox(idx);
    });
    return wrap;
  }

  function renderAll() {
    renderHeaderAndStats();
    memoriesContainer.innerHTML = '';

    const sorted = memories.slice().sort(function (a, b) {
      return (a.event_date || '').localeCompare(b.event_date || '');
    });

    if (sorted.length === 0) {
      controlsBar.classList.add('hidden');
      emptyFilterState.classList.add('hidden');
      emptyAlbumState.classList.remove('hidden');
      return;
    }

    controlsBar.classList.remove('hidden');
    emptyAlbumState.classList.add('hidden');

    const q = searchQuery.trim().toLowerCase();
    currentFiltered = sorted.filter(function (m) {
      if (activeCategory !== 'Semua' && m.category !== activeCategory) return false;
      if (showFavOnly && !m.is_favorite) return false;
      if (q) {
        const hay = (m.title + ' ' + m.location + ' ' + m.story + ' ' + (m.author || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (currentFiltered.length === 0) {
      emptyFilterState.classList.remove('hidden');
      return;
    }
    emptyFilterState.classList.add('hidden');

    if (viewMode === 'timeline') {
      renderTimelineView();
    } else {
      renderGridView();
    }
  }

  function handleToggleFav(memory) {
    toggleFavoriteData(memory)
      .then(function () {
        renderAll();
        if (!lightboxModal.classList.contains('hidden')) renderLightboxContent();
      })
      .catch(function () {
        showToast('Gagal menyimpan favorit.');
      });
  }

  function renderTimelineView() {
    const wrapper = document.createElement('div');
    wrapper.className = 'relative space-y-6 pl-10 sm:pl-12';

    const line = document.createElement('div');
    line.className = 'timeline-line';
    wrapper.appendChild(line);

    currentFiltered.forEach(function (memory, idx) {
      const item = document.createElement('article');
      item.className = 'relative fade-up';

      const dot = document.createElement('span');
      dot.className =
        'absolute -left-10 sm:-left-12 top-6 w-10 h-10 rounded-full bg-rose-100 border-4 border-[#fdf9f6] text-rose-600 flex items-center justify-center text-xs font-bold shadow-xs';
      dot.textContent = String(idx + 1);
      item.appendChild(dot);

      const card = document.createElement('div');
      card.className = 'memory-card rounded-3xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-center';

      const photoCol = document.createElement('div');
      photoCol.className = 'md:col-span-5';
      photoCol.appendChild(buildPhotoElement(memory, idx, false));

      const textCol = document.createElement('div');
      textCol.className = 'md:col-span-7 flex flex-col justify-between h-full';

      textCol.innerHTML =
        '<div>' +
        '  <div class="flex items-center justify-between gap-2 mb-2.5">' +
        '    <div class="flex flex-wrap items-center gap-2">' +
        '      <span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold"></span>' +
        '      <span class="text-xs font-medium text-rose-500"></span>' +
        '    </div>' +
        '    <button type="button" data-fav-btn class="w-8 h-8 rounded-full hover:bg-rose-50 flex items-center justify-center text-base transition cursor-pointer" aria-label="Tandai favorit"></button>' +
        '  </div>' +
        '  <h2 class="font-editorial text-xl font-bold text-rose-950 leading-snug mb-1"></h2>' +
        '  <p class="text-xs font-semibold text-rose-600 mb-3"></p>' +
        '  <p class="text-sm text-rose-900/80 leading-relaxed"></p>' +
        '</div>' +
        '<div class="mt-4 pt-3 border-t border-rose-100 flex items-center justify-between gap-2">' +
        '  <span class="text-[11px] text-rose-400"></span>' +
        '  <button type="button" data-open-detail class="text-xs font-semibold text-rose-600 hover:text-rose-800 transition cursor-pointer">Lihat detail →</button>' +
        '</div>';

      textCol.querySelector('span:nth-child(1)').textContent = memory.category;
      textCol.querySelector('span:nth-child(2)').textContent = formatIndoDate(memory.event_date);
      const favBtn = textCol.querySelector('[data-fav-btn]');
      favBtn.textContent = memory.is_favorite ? '❤️' : '🤍';
      favBtn.addEventListener('click', function () {
        handleToggleFav(memory);
      });

      textCol.querySelector('h2').textContent = memory.title;
      textCol.querySelector('p.text-rose-600').textContent = '📍 ' + memory.location;
      textCol.querySelector('p.text-sm').textContent = memory.story;
      textCol.querySelector('.mt-4 span').textContent = memory.author ? 'Ditulis oleh ' + memory.author : '';
      textCol.querySelector('[data-open-detail]').addEventListener('click', function () {
        openLightbox(idx);
      });

      card.appendChild(photoCol);
      card.appendChild(textCol);
      item.appendChild(card);
      wrapper.appendChild(item);
    });

    memoriesContainer.appendChild(wrapper);
  }

  function renderGridView() {
    const grid = document.createElement('div');
    grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5';

    currentFiltered.forEach(function (memory, idx) {
      const card = document.createElement('article');
      card.className = 'memory-card rounded-3xl p-3.5 pb-4 flex flex-col justify-between fade-up';

      const topPart = document.createElement('div');
      topPart.appendChild(buildPhotoElement(memory, idx, true));

      const meta = document.createElement('div');
      meta.className = 'mt-3 px-1';
      meta.innerHTML =
        '<div class="flex items-center justify-between gap-2 mb-1.5">' +
        '  <span class="text-[11px] font-semibold text-rose-500"></span>' +
        '  <button type="button" data-fav-btn class="text-sm cursor-pointer" aria-label="Tandai favorit"></button>' +
        '</div>' +
        '<h3 class="font-editorial text-base font-bold text-rose-950 leading-snug mb-1"></h3>' +
        '<p class="text-[11px] font-semibold text-rose-600 mb-2"></p>' +
        '<p class="text-xs text-rose-900/75 leading-relaxed line-clamp-3"></p>';

      meta.querySelector('span').textContent = formatIndoDate(memory.event_date) + ' • ' + memory.category;
      const favBtn = meta.querySelector('[data-fav-btn]');
      favBtn.textContent = memory.is_favorite ? '❤️' : '🤍';
      favBtn.addEventListener('click', function () {
        handleToggleFav(memory);
      });
      meta.querySelector('h3').textContent = memory.title;
      meta.querySelector('p.text-rose-600').textContent = '📍 ' + memory.location;
      meta.querySelector('p.text-xs').textContent = memory.story;

      topPart.appendChild(meta);
      card.appendChild(topPart);
      grid.appendChild(card);
    });

    memoriesContainer.appendChild(grid);
  }

  // Lightbox
  function openLightbox(idx) {
    lightboxIndex = idx;
    renderLightboxContent();
    lightboxModal.classList.remove('hidden');
  }

  function closeLightbox() {
    lightboxModal.classList.add('hidden');
  }

  function renderLightboxContent() {
    const memory = currentFiltered[lightboxIndex];
    if (!memory) {
      closeLightbox();
      return;
    }

    lbMediaWrap.innerHTML = '';
    const src = (memory.photo_url || '').trim();
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = memory.title;
      img.className = 'max-h-[48vh] md:max-h-[76vh] max-w-full object-contain rounded-2xl shadow-sm';
      lbMediaWrap.appendChild(img);
    } else {
      lbMediaWrap.appendChild(createNoPhotoBox(false));
    }

    lbCategory.textContent = memory.category;
    lbDate.textContent = formatIndoDate(memory.event_date);
    lbTitle.textContent = memory.title;
    lbLocation.textContent = '📍 ' + memory.location;
    lbAuthor.textContent = memory.author ? 'Ditulis oleh ' + memory.author : '';
    lbStory.textContent = memory.story;
    lbCounter.textContent = (lightboxIndex + 1) + ' / ' + currentFiltered.length;

    lbFavIcon.textContent = memory.is_favorite ? '❤️' : '🤍';
    lbFavText.textContent = memory.is_favorite ? 'Momen Favorit' : 'Favorit';

    const single = currentFiltered.length <= 1;
    btnLbPrev.classList.toggle('hidden', single);
    btnLbNext.classList.toggle('hidden', single);
  }

  // Add / Edit Modal
  function resetPhotoPreview(url) {
    if (url) {
      fPhotoPreview.src = url;
      fPhotoPreviewWrap.classList.remove('hidden');
      fPhotoEmptyHint.classList.add('hidden');
    } else {
      fPhotoPreview.removeAttribute('src');
      fPhotoPreviewWrap.classList.add('hidden');
      fPhotoEmptyHint.classList.remove('hidden');
    }
  }

  function openAddModal(memoryToEdit) {
    addForm.reset();
    pendingPhotoFile = null;
    pendingPhotoDataUrl = '';
    fPhotoFile.value = '';

    if (memoryToEdit) {
      editingMemoryId = memoryToEdit.id;
      addModalTitle.textContent = 'Edit Kenangan';
      btnSubmitMemory.textContent = 'Simpan Perubahan';
      document.getElementById('f-title').value = memoryToEdit.title || '';
      document.getElementById('f-date').value = memoryToEdit.event_date || new Date().toISOString().slice(0, 10);
      document.getElementById('f-category').value = memoryToEdit.category || 'Kencan';
      document.getElementById('f-location').value = memoryToEdit.location || '';
      document.getElementById('f-author').value = memoryToEdit.author || '';
      document.getElementById('f-story').value = memoryToEdit.story || '';
      pendingPhotoDataUrl = memoryToEdit.photo_url || '';
      resetPhotoPreview(pendingPhotoDataUrl);
    } else {
      editingMemoryId = null;
      addModalTitle.textContent = 'Tambah Kenangan Baru';
      btnSubmitMemory.textContent = 'Simpan Kenangan';
      document.getElementById('f-date').value = new Date().toISOString().slice(0, 10);
      resetPhotoPreview('');
    }
    addModal.classList.remove('hidden');
  }

  function closeAddModal() {
    addModal.classList.add('hidden');
  }

  // Settings Modal
  function openSettingsModal() {
    document.getElementById('s-couple-name').value = albumSettings.couple_name || '';
    document.getElementById('s-start-date').value = albumSettings.start_date || new Date().toISOString().slice(0, 10);
    document.getElementById('s-hero-title').value = albumSettings.hero_title || '';
    document.getElementById('s-hero-subtitle').value = albumSettings.hero_subtitle || '';
    settingsModal.classList.remove('hidden');
  }

  function closeSettingsModal() {
    settingsModal.classList.add('hidden');
  }

  // Delete Modal
  function openDeleteModal(id) {
    pendingDeleteId = id;
    deleteModal.classList.remove('hidden');
  }

  function closeDeleteModal() {
    pendingDeleteId = null;
    deleteModal.classList.add('hidden');
  }

  // Event Listeners
  categoryPills.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    activeCategory = btn.getAttribute('data-cat') || 'Semua';
    categoryPills.querySelectorAll('.filter-pill').forEach(function (el) {
      el.classList.remove('active');
    });
    btn.classList.add('active');
    renderAll();
  });

  searchInput.addEventListener('input', function () {
    searchQuery = searchInput.value;
    renderAll();
  });

  btnViewTimeline.addEventListener('click', function () {
    viewMode = 'timeline';
    btnViewTimeline.classList.add('active');
    btnViewGrid.classList.remove('active');
    renderAll();
  });

  btnViewGrid.addEventListener('click', function () {
    viewMode = 'grid';
    btnViewGrid.classList.add('active');
    btnViewTimeline.classList.remove('active');
    renderAll();
  });

  btnFavOnly.addEventListener('click', function () {
    showFavOnly = !showFavOnly;
    btnFavOnly.setAttribute('aria-pressed', String(showFavOnly));
    favFilterIcon.textContent = showFavOnly ? '❤️' : '🤍';
    btnFavOnly.classList.toggle('bg-rose-100', showFavOnly);
    btnFavOnly.classList.toggle('border-rose-400', showFavOnly);
    renderAll();
  });

  btnResetFilters.addEventListener('click', function () {
    activeCategory = 'Semua';
    searchQuery = '';
    showFavOnly = false;
    searchInput.value = '';
    favFilterIcon.textContent = '🤍';
    btnFavOnly.setAttribute('aria-pressed', 'false');
    btnFavOnly.classList.remove('bg-rose-100', 'border-rose-400');
    categoryPills.querySelectorAll('.filter-pill').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-cat') === 'Semua');
    });
    renderAll();
  });

  btnOpenAdd.addEventListener('click', function () { openAddModal(null); });
  btnEmptyAdd.addEventListener('click', function () { openAddModal(null); });
  btnCloseAdd.addEventListener('click', closeAddModal);
  btnCancelAdd.addEventListener('click', closeAddModal);
  addModal.addEventListener('click', function (e) {
    if (e.target === addModal) closeAddModal();
  });

  fPhotoFile.addEventListener('change', function () {
    const file = fPhotoFile.files && fPhotoFile.files[0];
    if (!file) return;
    pendingPhotoFile = file;
    compressImageFile(file, 1200, 0.8)
      .then(function (result) {
        pendingPhotoDataUrl = result.dataUrl;
        pendingPhotoFile = result.blob;
        resetPhotoPreview(result.dataUrl);
      })
      .catch(function () {
        showToast('Gagal membaca file foto.');
      });
  });

  addForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    btnSubmitMemory.disabled = true;
    btnSubmitMemory.textContent = 'Menyimpan...';

    try {
      let finalPhotoUrl = pendingPhotoDataUrl;
      if (USE_SUPABASE && pendingPhotoFile) {
        finalPhotoUrl = await uploadPhotoToSupabase(pendingPhotoFile);
      }

      const payload = {
        title: document.getElementById('f-title').value.trim(),
        event_date: document.getElementById('f-date').value,
        category: document.getElementById('f-category').value,
        location: document.getElementById('f-location').value.trim(),
        author: document.getElementById('f-author').value.trim(),
        story: document.getElementById('f-story').value.trim(),
        photo_url: finalPhotoUrl
      };

      await createOrUpdateMemory(payload, editingMemoryId);
      closeAddModal();
      renderAll();
      showToast(editingMemoryId ? 'Kenangan diperbarui ✨' : 'Kenangan baru tersimpan! 📸');
    } catch (err) {
      showToast('Gagal menyimpan, cek koneksi atau pengaturan Supabase.');
    } finally {
      btnSubmitMemory.disabled = false;
      btnSubmitMemory.textContent = editingMemoryId ? 'Simpan Perubahan' : 'Simpan Kenangan';
    }
  });

  btnOpenSettings.addEventListener('click', openSettingsModal);
  btnEmptySettings.addEventListener('click', openSettingsModal);
  btnCloseSettings.addEventListener('click', closeSettingsModal);
  btnCancelSettings.addEventListener('click', closeSettingsModal);
  settingsModal.addEventListener('click', function (e) {
    if (e.target === settingsModal) closeSettingsModal();
  });

  settingsForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    btnSaveSettings.disabled = true;
    btnSaveSettings.textContent = 'Menyimpan...';
    try {
      await saveSettingsData({
        couple_name: document.getElementById('s-couple-name').value.trim() || DEFAULT_SETTINGS.couple_name,
        start_date: document.getElementById('s-start-date').value || DEFAULT_SETTINGS.start_date,
        hero_title: document.getElementById('s-hero-title').value.trim() || DEFAULT_SETTINGS.hero_title,
        hero_subtitle: document.getElementById('s-hero-subtitle').value.trim() || DEFAULT_SETTINGS.hero_subtitle
      });
      closeSettingsModal();
      renderAll();
      showToast('Pengaturan album tersimpan! ✨');
    } catch (err) {
      showToast('Gagal menyimpan pengaturan.');
    } finally {
      btnSaveSettings.disabled = false;
      btnSaveSettings.textContent = 'Simpan Pengaturan';
    }
  });

  btnLbClose.addEventListener('click', closeLightbox);
  lightboxModal.addEventListener('click', function (e) {
    if (e.target === lightboxModal) closeLightbox();
  });

  btnLbPrev.addEventListener('click', function () {
    if (currentFiltered.length <= 1) return;
    lightboxIndex = (lightboxIndex - 1 + currentFiltered.length) % currentFiltered.length;
    renderLightboxContent();
  });

  btnLbNext.addEventListener('click', function () {
    if (currentFiltered.length <= 1) return;
    lightboxIndex = (lightboxIndex + 1) % currentFiltered.length;
    renderLightboxContent();
  });

  btnLbFav.addEventListener('click', function () {
    const memory = currentFiltered[lightboxIndex];
    if (memory) handleToggleFav(memory);
  });

  btnLbEdit.addEventListener('click', function () {
    const memory = currentFiltered[lightboxIndex];
    if (!memory) return;
    closeLightbox();
    openAddModal(memory);
  });

  btnLbDelete.addEventListener('click', function () {
    const memory = currentFiltered[lightboxIndex];
    if (memory) openDeleteModal(memory.id);
  });

  btnCancelDelete.addEventListener('click', closeDeleteModal);
  deleteModal.addEventListener('click', function (e) {
    if (e.target === deleteModal) closeDeleteModal();
  });

  btnConfirmDelete.addEventListener('click', async function () {
    if (!pendingDeleteId) return;
    btnConfirmDelete.disabled = true;
    btnConfirmDelete.textContent = 'Menghapus...';
    try {
      await deleteMemoryData(pendingDeleteId);
      closeDeleteModal();
      closeLightbox();
      renderAll();
      showToast('Kenangan telah dihapus.');
    } catch (err) {
      showToast('Gagal menghapus kenangan.');
    } finally {
      btnConfirmDelete.disabled = false;
      btnConfirmDelete.textContent = 'Ya, Hapus';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (lightboxModal.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') btnLbPrev.click();
    if (e.key === 'ArrowRight') btnLbNext.click();
  });

  // Init
  fetchAllData();
})();

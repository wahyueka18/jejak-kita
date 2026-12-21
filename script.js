(function () {
  'use strict';

   let useBackend = true;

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
  let lightboxPhotoIndex = 0;

  let activeYear = 'Semua';
  let activeMonth = 'Semua';
  let sortOrder = 'desc'; // 'desc' = Terbaru, 'asc' = Terlama


  // Form edit state (multi-foto)
  let editingMemoryId = null;
  let pendingPhotos = []; // [{ url: string, blob: Blob|null }]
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
  const fPhotoGrid = document.getElementById('f-photo-grid');
  const fPhotoPreviewWrap = document.getElementById('f-photo-preview-wrap');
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
  const lbThumbs = document.getElementById('lb-thumbs');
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
  const btnLbDownload = document.getElementById('btn-lb-download');
  const btnLbEdit = document.getElementById('btn-lb-edit');
  const btnLbDelete = document.getElementById('btn-lb-delete');

  const deleteModal = document.getElementById('delete-modal');
  const btnCancelDelete = document.getElementById('btn-cancel-delete');
  const btnConfirmDelete = document.getElementById('btn-confirm-delete');

  const toastWrap = document.getElementById('toast-wrap');

  const filterYear = document.getElementById('filter-year');
  const filterMonth = document.getElementById('filter-month');
  const btnSortOrder = document.getElementById('btn-sort-order');
  const sortOrderIcon = document.getElementById('sort-order-icon');
  const sortOrderLabel = document.getElementById('sort-order-label');


  // Utilities
  function getMemoryPhotos(memory) {
    if (Array.isArray(memory.photos) && memory.photos.length > 0) {
      return memory.photos.filter(Boolean);
    }
    return memory.photo_url ? [memory.photo_url.trim()] : [];
  }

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
  // DATA LAYER (VERCEL API -> NEON + CLOUDINARY / FALLBACK LOKAL)
  // ============================================================
  async function uploadPhotoToServer(dataUrl) {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: dataUrl })
    });
    if (!res.ok) throw new Error('Gagal mengunggah foto');
    const data = await res.json();
    return data.url;
  }

  async function fetchAllData() {
    loadingState.classList.remove('hidden');
    try {
      const [memRes, setRes] = await Promise.all([
        fetch('/api/kenangan'),
        fetch('/api/settings')
      ]);
      if (!memRes.ok) throw new Error('Gagal memuat kenangan');
      memories = await memRes.json();

      if (setRes.ok) {
        const row = await setRes.json();
        if (row) albumSettings = Object.assign({}, DEFAULT_SETTINGS, row);
      }
      useBackend = true;
      updateDbBadge(true);
    } catch (err) {
      useBackend = false;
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
    if (!useBackend) {
      saveLocal(LOCAL_SETTINGS_KEY, albumSettings);
      return;
    }
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        couple_name: albumSettings.couple_name,
        start_date: albumSettings.start_date,
        hero_title: albumSettings.hero_title,
        hero_subtitle: albumSettings.hero_subtitle
      })
    });
    if (!res.ok) throw new Error('Gagal menyimpan pengaturan');
  }

  async function createOrUpdateMemory(payload, existingId) {
    if (!useBackend) {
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
      const res = await fetch('/api/kenangan?id=' + encodeURIComponent(existingId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Gagal memperbarui kenangan');
      const updated = await res.json();
      if (updated) {
        memories = memories.map(function (m) {
          return String(m.id) === String(existingId) ? updated : m;
        });
      }
    } else {
      const res = await fetch('/api/kenangan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Gagal menyimpan kenangan');
      const inserted = await res.json();
      if (inserted) memories.push(inserted);
    }
  }

  async function toggleFavoriteData(memory) {
    const nextVal = !memory.is_favorite;
    memory.is_favorite = nextVal;
    if (!useBackend) {
      saveLocal(LOCAL_MEMORIES_KEY, memories);
      return;
    }
    const res = await fetch('/api/kenangan?id=' + encodeURIComponent(memory.id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_favorite: nextVal })
    });
    if (!res.ok) {
      memory.is_favorite = !nextVal;
      throw new Error('Gagal mengubah favorit');
    }
  }

  async function deleteMemoryData(id) {
    if (!useBackend) {
      memories = memories.filter(function (m) {
        return String(m.id) !== String(id);
      });
      saveLocal(LOCAL_MEMORIES_KEY, memories);
      return;
    }
    const res = await fetch('/api/kenangan?id=' + encodeURIComponent(id), {
      method: 'DELETE'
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

    const photoList = getMemoryPhotos(memory);
    const src = photoList[0] || '';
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

      if (photoList.length > 1) {
        const badge = document.createElement('span');
        badge.className =
          'absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-rose-950/75 text-white text-[11px] font-semibold shadow-sm';
        badge.textContent = '📸 ' + photoList.length + ' foto';
        wrap.appendChild(badge);
      }
    } else {
      wrap.appendChild(createNoPhotoBox(isGrid));
    }

    wrap.addEventListener('click', function () {
      openLightbox(idx);
    });
    return wrap;
  }

    function populateYearOptions() {
    if (!filterYear) return;
    const years = Array.from(
      new Set(
        memories
          .map(function (m) { return (m.event_date || '').slice(0, 4); })
          .filter(function (y) { return y.length === 4; })
      )
    ).sort().reverse();

    const currentVal = activeYear;
    filterYear.innerHTML = '<option value="Semua">Semua Tahun</option>';
    years.forEach(function (y) {
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = y;
      filterYear.appendChild(opt);
    });
    filterYear.value = years.indexOf(currentVal) !== -1 ? currentVal : 'Semua';
  }

  function renderAll() {
    renderHeaderAndStats();
    populateYearOptions();
    memoriesContainer.innerHTML = '';

      const sorted = memories.slice().sort(function (a, b) {
      const cmp = (a.event_date || '').localeCompare(b.event_date || '');
      if (cmp !== 0) return sortOrder === 'desc' ? -cmp : cmp;
      const timeCmp = (a.created_at || '').localeCompare(b.created_at || '');
      return sortOrder === 'desc' ? -timeCmp : timeCmp;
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

      const dateStr = m.event_date || '';
      if (activeYear !== 'Semua' && dateStr.slice(0, 4) !== activeYear) return false;
      if (activeMonth !== 'Semua' && dateStr.slice(5, 7) !== activeMonth) return false;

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

  // Lightbox (mendukung geser banyak foto dalam 1 momen)
  function openLightbox(idx) {
    lightboxIndex = idx;
    lightboxPhotoIndex = 0;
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

    const photoList = getMemoryPhotos(memory);
    if (lightboxPhotoIndex >= photoList.length) lightboxPhotoIndex = 0;

    lbMediaWrap.innerHTML = '';
    const src = photoList[lightboxPhotoIndex] || '';
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = memory.title;
      img.className = 'max-h-[46vh] md:max-h-[70vh] max-w-full object-contain rounded-2xl shadow-sm';
      lbMediaWrap.appendChild(img);
    } else {
      lbMediaWrap.appendChild(createNoPhotoBox(false));
    }

    if (lbThumbs) {
      lbThumbs.innerHTML = '';
      lbThumbs.classList.toggle('hidden', photoList.length <= 1);
      photoList.forEach(function (url, pIdx) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition cursor-pointer ' +
          (pIdx === lightboxPhotoIndex ? 'border-rose-600 scale-105' : 'border-transparent opacity-60 hover:opacity-100');
        btn.innerHTML = '<img class="w-full h-full object-cover" />';
        btn.querySelector('img').src = url;
        btn.addEventListener('click', function () {
          lightboxPhotoIndex = pIdx;
          renderLightboxContent();
        });
        lbThumbs.appendChild(btn);
      });
    }

    lbCategory.textContent = memory.category;
    lbDate.textContent = formatIndoDate(memory.event_date);
    lbTitle.textContent = memory.title;
    lbLocation.textContent = '📍 ' + memory.location;
    lbAuthor.textContent = memory.author ? 'Ditulis oleh ' + memory.author : '';
    lbStory.textContent = memory.story;
    lbCounter.textContent =
      photoList.length > 1
        ? 'Foto ' + (lightboxPhotoIndex + 1) + '/' + photoList.length + ' • Momen ' + (lightboxIndex + 1) + '/' + currentFiltered.length
        : (lightboxIndex + 1) + ' / ' + currentFiltered.length;

    lbFavIcon.textContent = memory.is_favorite ? '❤️' : '🤍';
    lbFavText.textContent = memory.is_favorite ? 'Momen Favorit' : 'Favorit';

    const hideArrows = photoList.length <= 1 && currentFiltered.length <= 1;
    btnLbPrev.classList.toggle('hidden', hideArrows);
    btnLbNext.classList.toggle('hidden', hideArrows);
    const btnLbDownload = document.getElementById('btn-lb-download');
  }

  // Add / Edit Modal (Multi-Foto)
  function renderPendingPhotoGrid() {
    if (fPhotoPreviewWrap) fPhotoPreviewWrap.classList.add('hidden');
    if (fPhotoEmptyHint) fPhotoEmptyHint.classList.remove('hidden');
    if (!fPhotoGrid) return;

    fPhotoGrid.innerHTML = '';
    fPhotoGrid.classList.toggle('hidden', pendingPhotos.length === 0);

    pendingPhotos.forEach(function (item, idx) {
      const cell = document.createElement('div');
      cell.className = 'relative aspect-square rounded-xl overflow-hidden border border-rose-200 bg-rose-50';
      cell.innerHTML =
        '<img class="w-full h-full object-cover" />' +
        '<button type="button" class="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-950/75 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center cursor-pointer" aria-label="Hapus foto">✕</button>';
      cell.querySelector('img').src = item.url;
      cell.querySelector('button').addEventListener('click', function () {
        pendingPhotos.splice(idx, 1);
        renderPendingPhotoGrid();
      });
      fPhotoGrid.appendChild(cell);
    });
  }

  function openAddModal(memoryToEdit) {
    addForm.reset();
    pendingPhotos = [];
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
      pendingPhotos = getMemoryPhotos(memoryToEdit).map(function (url) {
        return { url: url, blob: null };
      });
    } else {
      editingMemoryId = null;
      addModalTitle.textContent = 'Tambah Kenangan Baru';
      btnSubmitMemory.textContent = 'Simpan Kenangan';
      document.getElementById('f-date').value = new Date().toISOString().slice(0, 10);
    }
    renderPendingPhotoGrid();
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

   if (filterYear) {
    filterYear.addEventListener('change', function () {
      activeYear = filterYear.value;
      renderAll();
    });
  }

  if (filterMonth) {
    filterMonth.addEventListener('change', function () {
      activeMonth = filterMonth.value;
      renderAll();
    });
  }

  if (btnSortOrder) {
    btnSortOrder.addEventListener('click', function () {
      sortOrder = sortOrder === 'desc' ? 'asc' : 'desc';
      if (sortOrderIcon) sortOrderIcon.textContent = sortOrder === 'desc' ? '↓' : '↑';
      if (sortOrderLabel) sortOrderLabel.textContent = sortOrder === 'desc' ? 'Terbaru' : 'Terlama';
      renderAll();
    });
  }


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
    if (filterYear) filterYear.value = 'Semua';
    if (filterMonth) filterMonth.value = 'Semua';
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

  fPhotoFile.addEventListener('change', async function () {
    const files = fPhotoFile.files ? Array.from(fPhotoFile.files) : [];
    if (files.length === 0) return;
    for (let i = 0; i < files.length; i += 1) {
      try {
        const result = await compressImageFile(files[i], 1200, 0.8);
        pendingPhotos.push({ url: result.dataUrl, blob: result.blob });
      } catch (err) {
        showToast('Sebagian file foto gagal dibaca.');
      }
    }
    fPhotoFile.value = '';
    renderPendingPhotoGrid();
  });

  addForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    btnSubmitMemory.disabled = true;
    btnSubmitMemory.textContent = 'Menyimpan...';

    try {
      const finalPhotos = [];
      for (let i = 0; i < pendingPhotos.length; i += 1) {
        const item = pendingPhotos[i];
                if (useBackend && item.blob) {
          finalPhotos.push(await uploadPhotoToServer(item.url));
        } else if (item.url) {
          finalPhotos.push(item.url);
        }

      }

      const payload = {
        title: document.getElementById('f-title').value.trim(),
        event_date: document.getElementById('f-date').value,
        category: document.getElementById('f-category').value,
        location: document.getElementById('f-location').value.trim(),
        author: document.getElementById('f-author').value.trim(),
        story: document.getElementById('f-story').value.trim(),
        photo_url: finalPhotos[0] || '',
        photos: finalPhotos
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
    const memory = currentFiltered[lightboxIndex];
    const photoList = memory ? getMemoryPhotos(memory) : [];
    if (photoList.length > 1 && lightboxPhotoIndex > 0) {
      lightboxPhotoIndex -= 1;
    } else if (currentFiltered.length > 1) {
      lightboxIndex = (lightboxIndex - 1 + currentFiltered.length) % currentFiltered.length;
      const prevPhotos = getMemoryPhotos(currentFiltered[lightboxIndex]);
      lightboxPhotoIndex = Math.max(0, prevPhotos.length - 1);
    } else if (photoList.length > 1) {
      lightboxPhotoIndex = photoList.length - 1;
    }
    renderLightboxContent();
  });

  btnLbNext.addEventListener('click', function () {
    const memory = currentFiltered[lightboxIndex];
    const photoList = memory ? getMemoryPhotos(memory) : [];
    if (photoList.length > 1 && lightboxPhotoIndex < photoList.length - 1) {
      lightboxPhotoIndex += 1;
    } else if (currentFiltered.length > 1) {
      lightboxIndex = (lightboxIndex + 1) % currentFiltered.length;
      lightboxPhotoIndex = 0;
    } else if (photoList.length > 1) {
      lightboxPhotoIndex = 0;
    }
    renderLightboxContent();
  });

  btnLbFav.addEventListener('click', function () {
    const memory = currentFiltered[lightboxIndex];
    if (memory) handleToggleFav(memory);
  });

  if (btnLbDownload) {
  btnLbDownload.addEventListener('click', async function () {
    const memory = currentFiltered[lightboxIndex];
    if (!memory) return;
    const photoList = getMemoryPhotos(memory);
    const url = photoList[lightboxPhotoIndex];
    if (!url) return;

    const safeName = (memory.title || 'kenangan').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = safeName + '-' + (lightboxPhotoIndex + 1) + '.jpg';

    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      showToast('Foto sedang diunduh ⬇️');
    } catch (err) {
      window.open(url, '_blank');
    }
  });
}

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

    // Modal Daftar Lokasi Dikunjungi
  const btnOpenPlaces = document.getElementById('btn-open-places');
  const placesModal = document.getElementById('places-modal');
  const btnClosePlaces = document.getElementById('btn-close-places');
  const placesList = document.getElementById('places-list');

  function openPlacesModal() {
    if (!placesModal || !placesList) return;
    const map = {};
    memories.forEach(function (m) {
      const raw = (m.location || '').trim();
      if (!raw) return;
      const key = raw.toLowerCase();
      if (!map[key]) map[key] = { name: raw, count: 0 };
      map[key].count += 1;
    });

    const items = Object.values(map).sort(function (a, b) {
      return b.count - a.count || a.name.localeCompare(b.name);
    });

    placesList.innerHTML = '';
    if (items.length === 0) {
      placesList.innerHTML = '<p class="text-sm text-rose-400 text-center py-6">Belum ada lokasi yang tercatat.</p>';
    } else {
      items.forEach(function (item) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50/60 hover:bg-rose-100/80 border border-rose-100 text-left transition cursor-pointer';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'text-sm font-semibold text-rose-950 truncate';
        nameSpan.textContent = '📍 ' + item.name;

        const countSpan = document.createElement('span');
        countSpan.className = 'shrink-0 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-bold';
        countSpan.textContent = item.count + 'x';

        btn.appendChild(nameSpan);
        btn.appendChild(countSpan);
        btn.addEventListener('click', function () {
          searchQuery = item.name;
          searchInput.value = item.name;
          placesModal.classList.add('hidden');
          renderAll();
        });
        placesList.appendChild(btn);
      });
    }
    placesModal.classList.remove('hidden');
  }

  if (btnOpenPlaces) btnOpenPlaces.addEventListener('click', openPlacesModal);
  if (btnClosePlaces) btnClosePlaces.addEventListener('click', function () { placesModal.classList.add('hidden'); });
  if (placesModal) {
    placesModal.addEventListener('click', function (e) {
      if (e.target === placesModal) placesModal.classList.add('hidden');
    });
  }

  // Init
  fetchAllData();
})();

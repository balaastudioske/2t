/**
 * 2T Reggae Man — Official East Africa Platform Frontend
 * Handles Hub-and-Spoke routing, multi-currency, 4-language i18n, Web Audio
 * reggae preview player, persistent shopping cart, and REST API submissions.
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    CART: '2t_reggae_cart_v1',
    CURRENCY: '2t_reggae_currency_v1',
    LANGUAGE: '2t_reggae_lang_v1',
    SUBMISSIONS: '2t_reggae_submissions_v1'
  };
  const WHATSAPP_NUMBER = '250788519849';

  const VALID_VIEWS = new Set(['home', 'bio', 'music', 'health', 'fashion', 'tourism', 'support']);

  // -------------------------------------------------------------------------
  // 1. STATE & TRANSLATIONS
  // -------------------------------------------------------------------------
  const state = {
    activeView: 'home',
    currency: loadStorage(STORAGE_KEYS.CURRENCY, 'USD'),
    language: loadStorage(STORAGE_KEYS.LANGUAGE, 'EN'),
    cart: loadJsonStorage(STORAGE_KEYS.CART, []),
    selectedDonationUSD: 25,
    selectedDonationMethod: 'M-Pesa',
    currentTrackIndex: 0,
    isPlaying: false,
    isMuted: false,
    fashionFilter: 'all',
    timelineFilter: 'all',
    activeTourismTitle: '',
    catalog: {
      currencyRates: {
        USD: { rate: 1, symbol: '$', decimals: 0 },
        KES: { rate: 129, symbol: 'KSh ', decimals: 0 },
        RWF: { rate: 1380, symbol: 'FRw ', decimals: 0 },
        UGX: { rate: 3700, symbol: 'USh ', decimals: 0 },
        TZS: { rate: 2650, symbol: 'TSh ', decimals: 0 }
      },
      shippingZones: [],
      milestones: [],
      discography: [],
      fashionProducts: [],
      tourismExperiences: [],
      donationTiers: []
    }
  };

  const translations = {
    EN: {
      taglineShort: 'Music · Care · Travel · Style',
      navHome: 'Home', navBio: 'Bio', navMusic: 'Music', navHealth: 'Healthcare',
      navFashion: 'Fashion Style', navTourism: 'Tourism', navSupport: 'Support',
      heroBadge: 'East Africa — Rwanda • Kenya • Uganda • Tanzania/Zanzibar • Burundi • Congo (DRC)',
      heroHeadline: 'Music. Care. Journeys. Style.',
      heroSub: 'Roots Reggae Artist. Registered Nurse. Cultural Host. Entrepreneur. Bridging conscious reggae music, compassionate nursing care, authentic East African tourism, and 2T Reggae Man fashion across Rwanda, Kenya, Uganda, Tanzania/Zanzibar, Burundi, and Congo (DRC).',
      ctaMusic: 'Explore Music', ctaBook: 'Book Services',
      hubTitle: 'What Brings You Here Today?',
      hubSub: 'Choose your pathway below to explore 2T Reggae Man’s music, Registered Nurse care, curated fashion, East African tours, or community outreach.'
    },
    SW: {
      taglineShort: 'Kuponya Mwili, Roho na Safari',
      navHome: 'Nyumbani', navBio: 'Wasifu', navMusic: 'Muziki', navHealth: 'Afya',
      navFashion: 'Mitindo', navTourism: 'Utalii', navSupport: 'Unga Mkono',
      heroBadge: 'Afrika Mashariki — Rwanda • Kenya • Uganda • Tanzania/Zanzibar • Burundi • Kongo (DRC)',
      heroHeadline: 'Muziki. Huduma. Safari. Mitindo.',
      heroSub: 'Msanii wa Reggae. Muuguzi Aliyesajiliwa. Mwenyeji wa Utalii. Mjasiriamali. Kuunganisha muziki wa reggae, huduma za uuguzi nyumbani, utalii wa kitamaduni, na mitindo ya 2T Reggae Man.',
      ctaMusic: 'Sikiliza Muziki', ctaBook: 'Weka Nafasi',
      hubTitle: 'Ni Nini Kinakuleta Hapa Leo?',
      hubSub: 'Chagua huduma hapa chini ili kugundua muziki wa 2T Reggae Man, huduma za Muuguzi Aliyesajiliwa, mitindo ya mavazi, ziara za Afrika Mashariki, au michango ya kijamii.'
    },
    RW: {
      taglineShort: 'Gukiza Umubiri, Roho n’Urugendo',
      navHome: 'Ahabanza', navBio: 'Amateka', navMusic: 'Umuziki', navHealth: 'Ubuzima',
      navFashion: 'Imyambaro', navTourism: 'Ubukerarugendo', navSupport: 'Gushyigikira',
      heroBadge: 'Afurika y’Iburasirazuba — Rwanda • Kenya • Uganda • Tanzania/Zanzibar • Burundi • Kongo (DRC)',
      heroHeadline: 'Umuziki. Kwita ku bandi. Ingendo. Imideli.',
      heroSub: 'Umuhanzi wa Reggae. Umuforomo w’Umwuga. Uwakira abashyitsi. Rwiyemezamirimo. Guhuza umuziki wa Reggae, ubuvuzi bw’umuforomo mu rugo, ubukerarugendo n’ubucuruzi bw’imyambaro ya 2T Reggae Man.',
      ctaMusic: 'Umva Umuziki', ctaBook: 'Saba Serivisi',
      hubTitle: 'Ni Iki Kigushishikaje Uyu Munsi?',
      hubSub: 'Hitamo serivisi wifuza hasi kugira ngo umenye umuziki wa 2T Reggae Man, ubuvuzi mu rugo, imyambaro n’inkweto, ubukerarugendo, cyangwa gushyigikira ibikorwa by’urukundo.'
    },
    FR: {
      taglineShort: 'Guérir le Corps, l’Âme et le Voyage',
      navHome: 'Accueil', navBio: 'Bio', navMusic: 'Musique', navHealth: 'Santé',
      navFashion: 'Mode', navTourism: 'Tourisme', navSupport: 'Soutenir',
      heroBadge: 'Afrique de l’Est — Rwanda • Kenya • Ouganda • Tanzanie/Zanzibar • Burundi • Congo (RDC)',
      heroHeadline: 'Musique. Soins. Voyages. Style.',
      heroSub: 'Artiste Reggae Roots. Infirmier Diplômé. Hôte Culturel. Entrepreneur. Alliant reggae roots, soins infirmiers à domicile, tourisme culturel et mode 2T Reggae Man au Rwanda, Kenya, Ouganda, Tanzanie/Zanzibar, Burundi et Congo (RDC).',
      ctaMusic: 'Écouter la Musique', ctaBook: 'Réserver',
      hubTitle: 'Qu’est-ce qui vous amène aujourd’hui ?',
      hubSub: 'Choisissez votre parcours ci-dessous pour découvrir la musique de 2T Reggae Man, les soins infirmiers, la mode urbaine, les circuits en Afrique de l’Est ou les actions communautaires.'
    }
  };

  const audioEngine = { progress: 0, onProgress: null, onEnded: null };
  let playerTimer = null;

  // -------------------------------------------------------------------------
  // 2. STORAGE & API HELPERS
  // -------------------------------------------------------------------------
  function loadStorage(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function loadJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateRef(prefix) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `${prefix}-${rand.toString(16).toUpperCase().slice(0, 6)}`;
  }

  function saveSubmission(collection, record) {
    const store = loadJsonStorage(STORAGE_KEYS.SUBMISSIONS, {
      bookings: [],
      healthCallbacks: [],
      orders: [],
      tourismInquiries: [],
      donations: []
    });
    if (!Array.isArray(store[collection])) store[collection] = [];
    store[collection].unshift(record);
    saveStorage(STORAGE_KEYS.SUBMISSIONS, store);
    // Firebase receives the request in production; local storage remains an
    // offline fallback and does not pretend to be a payment processor.
    window.submitSiteLead?.(collection, record).catch(() => {});
  }

  async function apiRequest(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  function setButtonLoading(btn, isLoading, loadingText = 'Submitting...') {
    if (!btn) return;
    if (isLoading) {
      btn.dataset.originalHtml = btn.innerHTML;
      btn.classList.add('btn-loading');
      btn.disabled = true;
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${escapeHtml(loadingText)}</span>`;
    } else {
      btn.classList.remove('btn-loading');
      btn.disabled = false;
      if (btn.dataset.originalHtml) {
        btn.innerHTML = btn.dataset.originalHtml;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. CURRENCY & LANGUAGE ENGINE
  // -------------------------------------------------------------------------
  function formatPrice(usdAmount) {
    const rates = state.catalog.currencyRates;
    const cfg = rates[state.currency] || rates.USD;
    const converted = Math.round(usdAmount * cfg.rate);
    return `${cfg.symbol}${converted.toLocaleString('en-US')}`;
  }

  function setCurrency(newCurrency, silent = false) {
    if (!state.catalog.currencyRates[newCurrency]) return;
    state.currency = newCurrency;
    saveStorage(STORAGE_KEYS.CURRENCY, newCurrency);
    const select = document.getElementById('currency-select');
    if (select && select.value !== newCurrency) select.value = newCurrency;
    document.querySelectorAll('.active-currency-label').forEach(el => {
      el.textContent = newCurrency;
    });
    renderFashion();
    renderTourism();
    renderDonationTiers();
    renderCart();
    updateDonationButton();
    if (!silent) showToast(`Currency switched to ${newCurrency}`);
  }

  function setLanguage(lang, silent = false) {
    const dict = translations[lang] || translations.EN;
    state.language = translations[lang] ? lang : 'EN';
    saveStorage(STORAGE_KEYS.LANGUAGE, state.language);
    const select = document.getElementById('lang-select');
    if (select && select.value !== state.language) select.value = state.language;
    document.documentElement.lang = state.language.toLowerCase();
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    if (!silent) showToast(`Language set to ${state.language}`);
  }

  // -------------------------------------------------------------------------
  // 4. HUB-AND-SPOKE NAVIGATION WITH HASH ROUTING
  // -------------------------------------------------------------------------
  function navigateTo(pillarId, updateHash = true) {
    const targetId = VALID_VIEWS.has(pillarId) ? pillarId : 'home';
    state.activeView = targetId;

    document.querySelectorAll('.pillar-view').forEach(sec => sec.classList.remove('active'));
    const target = document.getElementById(`view-${targetId}`);
    if (target) target.classList.add('active');

    // Update Desktop Nav active states
    document.querySelectorAll('.nav-link').forEach(btn => {
      const isCurrent = btn.getAttribute('data-nav') === targetId;
      btn.className = isCurrent
        ? 'nav-link px-3 py-2 rounded-lg text-sm font-semibold bg-gold-500 text-forest-950 transition-colors'
        : 'nav-link px-3 py-2 rounded-lg text-sm font-medium text-stone-200 hover:text-white hover:bg-white/10 transition-colors';
      btn.setAttribute('aria-current', isCurrent ? 'page' : 'false');
    });

    // Update Mobile Nav active states
    document.querySelectorAll('.mobile-nav-link').forEach(btn => {
      const isCurrent = btn.getAttribute('data-nav-mobile') === targetId;
      btn.classList.toggle('bg-gold-500', isCurrent);
      btn.classList.toggle('text-forest-950', isCurrent);
      btn.classList.toggle('font-bold', isCurrent);
      btn.classList.toggle('bg-white/5', !isCurrent);
    });

    // Contextual Header Tint Shift
    const header = document.getElementById('main-header');
    if (header) {
      header.classList.remove('bg-forest-950/95', 'bg-medteal-900/95', 'bg-stone-950/95');
      if (targetId === 'health') {
        header.classList.add('bg-medteal-900/95');
      } else if (targetId === 'fashion') {
        header.classList.add('bg-stone-950/95');
      } else {
        header.classList.add('bg-forest-950/95');
      }
    }

    if (updateHash && window.location.hash !== `#${targetId}`) {
      history.pushState(null, '', `#${targetId}`);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleMobileMenu(forceState) {
    const menu = document.getElementById('mobile-menu');
    const icon = document.getElementById('mobile-menu-icon');
    const shouldShow = typeof forceState === 'boolean' ? forceState : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !shouldShow);
    icon.className = shouldShow ? 'fa-solid fa-xmark text-base' : 'fa-solid fa-bars text-base';
  }

  // -------------------------------------------------------------------------
  // 5. BIO TIMELINE RENDERING
  // -------------------------------------------------------------------------
  function filterTimeline(cat) {
    state.timelineFilter = cat;
    document.querySelectorAll('.tl-filter').forEach(btn => {
      const active = btn.getAttribute('data-filter') === cat;
      btn.className = active
        ? 'tl-filter active px-3.5 py-1.5 rounded-full text-xs font-semibold bg-forest-900 text-white transition-colors'
        : 'tl-filter px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-stone-300 text-stone-700 hover:bg-stone-100 transition-colors';
    });
    renderTimeline();
  }

  function renderTimeline() {
    const container = document.getElementById('timeline-container');
    if (!container) return;
    const milestones = state.catalog.milestones || [];
    const filtered = state.timelineFilter === 'all'
      ? milestones
      : milestones.filter(m => m.category === state.timelineFilter);

    container.innerHTML = filtered.map(m => `
      <div class="relative bg-white rounded-2xl p-5 border border-stone-200 shadow-sm hover:border-gold-500/70 transition-colors">
        <span class="absolute -left-[33px] sm:-left-[41px] top-6 w-4 h-4 rounded-full bg-gold-500 border-4 border-sand-50"></span>
        <div class="flex flex-wrap items-center gap-2 mb-1">
          <span class="px-2.5 py-0.5 rounded-md bg-forest-900 text-gold-400 text-xs font-bold">${escapeHtml(m.year)}</span>
          <span class="text-[11px] uppercase tracking-wider font-semibold text-stone-400">${m.category === 'health' ? 'Health & Impact' : 'Music & Tours'}</span>
        </div>
        <h3 class="font-serif text-lg font-bold text-forest-950">${escapeHtml(m.title)}</h3>
        <p class="text-sm text-stone-600 mt-1 leading-relaxed">${escapeHtml(m.desc)}</p>
      </div>
    `).join('');
  }

  // -------------------------------------------------------------------------
  // 6. MUSIC DISCOGRAPHY & REAL WEB AUDIO PREVIEW PLAYER
  // -------------------------------------------------------------------------
  function renderDiscography() {
    const grid = document.getElementById('discography-grid');
    if (!grid) return;
    const discography = state.catalog.discography || [];
    grid.innerHTML = discography.map((item, idx) => `
      <div class="bg-white rounded-2xl overflow-hidden border border-stone-200 shadow-sm flex flex-col justify-between hover:shadow-xl hover:border-rasta-gold transition-all group" data-track-card="${idx}">
        <div>
          <div class="relative aspect-[16/10] overflow-hidden bg-rasta-obsidian">
            <img src="${escapeHtml(item.coverImage || '/images/2t-stage-peace-love.jpg')}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>
            <div class="absolute top-3 left-3">
              <span class="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm border border-rasta-gold/40 text-rasta-gold text-[10px] font-bold uppercase tracking-wider">${escapeHtml(item.year)} • ${escapeHtml(item.type)}</span>
            </div>
            <button onclick="playTrack(${idx})" data-track-play-btn="${idx}" class="absolute bottom-3 right-3 w-11 h-11 rounded-full bg-rasta-gold hover:bg-amber-300 text-rasta-obsidian flex items-center justify-center shadow-lg transition-transform active:scale-95" aria-label="Preview ${escapeHtml(item.title)}">
              <i class="fa-solid fa-play ml-0.5 text-sm"></i>
            </button>
            <div class="absolute bottom-3 left-3 right-16">
              <h3 class="font-serif text-lg font-bold text-white leading-snug drop-shadow">${escapeHtml(item.title)}</h3>
            </div>
          </div>
          <div class="rasta-ribbon-thin"></div>
          <div class="p-5 space-y-3">
            <p class="text-xs sm:text-sm text-stone-600 leading-relaxed">${escapeHtml(item.highlight)}</p>
            <div class="flex flex-wrap gap-1.5">
              ${item.tracks.map(t => `<span class="px-2 py-0.5 rounded-md bg-sand-100 text-stone-700 text-[11px] font-medium border border-stone-200/70">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="px-5 py-3 bg-sand-50 border-t border-stone-100 flex items-center justify-between gap-2">
          <button onclick="playTrack(${idx})" class="text-xs font-bold text-rasta-greenDark hover:text-rasta-red flex items-center gap-1.5 transition-colors">
            <i class="fa-brands fa-youtube"></i> Play official release
          </button>
          <div class="flex items-center gap-2">
            ${item.youtubeId ? `<button onclick="playYouTubeVideo('${escapeHtml(item.youtubeId)}', '${escapeHtml(item.title)}')" class="px-2.5 py-1 rounded-lg bg-rasta-red text-white hover:bg-rasta-redDark text-[11px] font-bold transition-colors flex items-center gap-1"><i class="fa-brands fa-youtube"></i> Watch Video</button>` : (item.youtubeUrl ? `<a href="${escapeHtml(item.youtubeUrl)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-rasta-red/10 hover:bg-rasta-red text-rasta-red hover:text-white text-[11px] font-bold transition-colors flex items-center gap-1"><i class="fa-brands fa-youtube"></i> Watch</a>` : '')}
            ${item.streamUrl ? `<a href="${escapeHtml(item.streamUrl)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-rasta-green/10 hover:bg-rasta-green text-rasta-greenDark hover:text-white text-[11px] font-bold transition-colors flex items-center gap-1"><i class="fa-solid fa-music"></i> Stream</a>` : ''}
          </div>
        </div>
      </div>
    `).join('');
    syncDiscographyIcons();
  }

  function renderYouTubeTheater() {
    const tabsEl = document.getElementById('yt-theater-tabs');
    if (!tabsEl) return;
    const videoTracks = (state.catalog.discography || []).filter(d => d.youtubeId && /^[\w-]{11}$/.test(d.youtubeId));
    tabsEl.innerHTML = videoTracks.map((t, i) => `
      <button type="button" onclick="playYouTubeVideo('${escapeHtml(t.youtubeId)}', '${escapeHtml(t.title)}')" data-yt-id="${escapeHtml(t.youtubeId)}" class="yt-tab px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${i === 0 ? 'bg-rasta-gold text-rasta-obsidian' : 'bg-white/10 text-stone-200 hover:bg-white/20'}">
        <i class="fa-solid fa-play text-[10px] mr-1"></i> ${escapeHtml(t.title.split('—')[0].trim())}
      </button>
    `).join('');
  }

  function playYouTubeVideo(youtubeId, title) {
    const iframe = document.getElementById('yt-theater-iframe');
    const titleEl = document.getElementById('yt-theater-title');
    const extEl = document.getElementById('yt-theater-external');
    const theater = document.getElementById('youtube-theater');
    if (iframe) {
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;
    }
    if (titleEl) titleEl.textContent = title;
    if (extEl) extEl.href = `https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}`;
    document.querySelectorAll('.yt-tab').forEach(btn => {
      const active = btn.getAttribute('data-yt-id') === youtubeId;
      btn.className = active
        ? 'yt-tab px-3 py-1.5 rounded-lg text-xs font-bold transition-colors bg-rasta-gold text-rasta-obsidian'
        : 'yt-tab px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors bg-white/10 text-stone-200 hover:bg-white/20';
    });
    if (theater) theater.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function syncDiscographyIcons() {
    document.querySelectorAll('[data-track-play-btn]').forEach(btn => {
      const idx = Number(btn.getAttribute('data-track-play-btn'));
      const isCurrentPlaying = state.currentTrackIndex === idx && state.isPlaying;
      btn.innerHTML = isCurrentPlaying
        ? '<i class="fa-solid fa-pause text-sm"></i>'
        : '<i class="fa-solid fa-play ml-0.5 text-sm"></i>';
    });
  }

  function updatePlayerMeta() {
    const discography = state.catalog.discography || [];
    const track = discography[state.currentTrackIndex];
    if (!track) return;

    const titleEl = document.getElementById('player-title');
    const metaEl = document.getElementById('player-meta');
    const coverEl = document.getElementById('player-cover-img');
    const ytBtn = document.getElementById('player-yt-link');
    const playBtn = document.getElementById('player-play-btn');
    const eq = document.getElementById('player-eq');

    if (titleEl) titleEl.textContent = `${track.title} (${track.tracks[0]})`;
    if (metaEl) metaEl.textContent = `${track.year} • ${track.type} • Official YouTube release`;
    if (coverEl && track.coverImage) coverEl.src = track.coverImage;
    if (ytBtn && track.youtubeUrl) ytBtn.href = track.youtubeUrl;
    if (playBtn) {
      playBtn.innerHTML = state.isPlaying
        ? '<i class="fa-solid fa-pause text-base"></i>'
        : '<i class="fa-solid fa-play text-base ml-0.5"></i>';
    }
    if (eq) {
      eq.classList.toggle('hidden', !state.isPlaying);
      eq.classList.toggle('flex', state.isPlaying);
    }
    syncDiscographyIcons();
  }

  function updatePlayerProgress(seconds, duration) {
    const pct = Math.min(100, (seconds / duration) * 100);
    const bar = document.getElementById('player-progress');
    const timeEl = document.getElementById('player-current-time');
    if (bar) bar.style.width = `${pct}%`;
    const secs = Math.floor(seconds);
    if (timeEl) timeEl.textContent = `0:${secs < 10 ? '0' + secs : secs}`;
  }

  audioEngine.onProgress = (sec, dur) => updatePlayerProgress(sec, dur);
  audioEngine.onEnded = () => nextTrack();

  function playTrack(index) {
    const discography = state.catalog.discography || [];
    if (!discography[index]) return;
    if (state.currentTrackIndex === index && state.isPlaying) {
      togglePlay();
      return;
    }
    state.currentTrackIndex = index;
    if (!discography[index].youtubeId) {
      state.isPlaying = false;
      window.open(discography[index].youtubeUrl || 'https://www.youtube.com/@2t_reggae_man', '_blank', 'noopener');
      updatePlayerMeta();
      return;
    }
    state.isPlaying = true;
    audioEngine.progress = 0;
    clearInterval(playerTimer);
    playerTimer = setInterval(() => {
      audioEngine.progress = Math.min(30, audioEngine.progress + 1);
      updatePlayerProgress(audioEngine.progress, 30);
      if (audioEngine.progress >= 30) { clearInterval(playerTimer); state.isPlaying = false; updatePlayerMeta(); }
    }, 1000);
    playYouTubeVideo(discography[index].youtubeId, discography[index].title);
    updatePlayerProgress(0, 30);
    updatePlayerMeta();
  }

  function togglePlay() {
    const discography = state.catalog.discography || [];
    const track = discography[state.currentTrackIndex];
    if (!track) return;

    if (state.isPlaying) {
      state.isPlaying = false;
      clearInterval(playerTimer);
      document.getElementById('yt-theater-iframe')?.contentWindow?.postMessage('{"event":"command","func":"pauseVideo","args":[]}', '*');
    } else {
      state.isPlaying = true;
      if (!track.youtubeId) { state.isPlaying = false; window.open(track.youtubeUrl || 'https://www.youtube.com/@2t_reggae_man', '_blank', 'noopener'); updatePlayerMeta(); return; }
      playYouTubeVideo(track.youtubeId, track.title);
      clearInterval(playerTimer);
      playerTimer = setInterval(() => { audioEngine.progress = Math.min(30, audioEngine.progress + 1); updatePlayerProgress(audioEngine.progress, 30); }, 1000);
    }
    updatePlayerMeta();
  }

  function nextTrack() {
    const len = (state.catalog.discography || []).length;
    if (!len) return;
    playTrack((state.currentTrackIndex + 1) % len);
  }

  function prevTrack() {
    const len = (state.catalog.discography || []).length;
    if (!len) return;
    playTrack((state.currentTrackIndex - 1 + len) % len);
  }

  function seekTrack(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * 30;
    audioEngine.progress = targetSec;
    updatePlayerProgress(targetSec, 30);
    document.getElementById('yt-theater-iframe')?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [targetSec, true] }), '*');
  }

  function toggleMute() {
    state.isMuted = !state.isMuted;
    document.getElementById('yt-theater-iframe')?.contentWindow?.postMessage(`{"event":"command","func":"${state.isMuted ? 'mute' : 'unMute'}","args":[]}`, '*');
    const btn = document.getElementById('player-mute-btn');
    if (btn) {
      btn.innerHTML = state.isMuted
        ? '<i class="fa-solid fa-volume-xmark text-sm"></i>'
        : '<i class="fa-solid fa-volume-high text-sm"></i>';
      btn.setAttribute('aria-label', state.isMuted ? 'Unmute audio' : 'Mute audio');
    }
  }

  // -------------------------------------------------------------------------
  // 7. LIVE MUSIC BOOKING FORM (API-BACKED)
  // -------------------------------------------------------------------------
  function selectBookingTier(tierName) {
    document.getElementById('booking-tier-input').value = tierName;
    document.querySelectorAll('.booking-tier-card').forEach(card => {
      const active = card.getAttribute('data-tier') === tierName;
      card.className = active
        ? 'booking-tier-card active text-left p-5 rounded-2xl border-2 border-forest-900 bg-forest-50/70 transition-all'
        : 'booking-tier-card text-left p-5 rounded-2xl border-2 border-stone-200 hover:border-forest-700 bg-white transition-all';
    });
  }

  function handleMusicBooking(e) {
    e.preventDefault();
    const form = e.target;
    const payload = {
      id: generateRef('BK'),
      tier: document.getElementById('booking-tier-input').value,
      name: document.getElementById('booking-name').value.trim(),
      contact: document.getElementById('booking-contact').value.trim(),
      location: document.getElementById('booking-location').value,
      eventDate: document.getElementById('booking-date').value,
      audienceSize: document.getElementById('booking-audience').value,
      soundSystem: document.getElementById('booking-sound').value,
      budgetRange: document.getElementById('booking-budget').value,
      status: 'new',
      createdAt: new Date().toISOString()
    };

    if (!payload.name || !payload.contact || !payload.location || !payload.eventDate) {
      showToast('Please complete all required booking fields.', true);
      return;
    }

    saveSubmission('bookings', payload);
    const waText = encodeURIComponent(
      `Hello 2T Reggae Man! Booking Ref ${payload.id}: ${payload.tier} in ${payload.location} on ${payload.eventDate} from ${payload.name}.`
    );
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;

    const summaryEl = document.getElementById('music-booking-summary');
    const waLink = document.getElementById('music-booking-wa');
    summaryEl.innerHTML = `Reference <strong>${escapeHtml(payload.id)}</strong> logged for <strong>${escapeHtml(payload.tier)}</strong> (${escapeHtml(payload.location)}, ${escapeHtml(payload.eventDate)}). Click below to fast-track on WhatsApp or email <strong>booking@2treggaeman.com</strong>.`;
    if (waLink) {
      waLink.href = waUrl;
      waLink.classList.remove('hidden');
    }
    document.getElementById('music-booking-success').classList.remove('hidden');
    form.reset();
    showToast(`Booking ${payload.id} ready!`);
  }

  // -------------------------------------------------------------------------
  // 8. HEALTH CALLBACK FORM
  // -------------------------------------------------------------------------
  function handleHealthCallback(e) {
    e.preventDefault();
    const form = e.target;
    const payload = {
      id: generateRef('HC'),
      fullName: document.getElementById('health-name').value.trim(),
      phone: document.getElementById('health-phone').value.trim(),
      location: document.getElementById('health-location').value,
      category: document.getElementById('health-category').value,
      callbackWindow: document.getElementById('health-window').value,
      consentConfirmed: document.getElementById('health-consent').checked,
      status: 'new',
      createdAt: new Date().toISOString()
    };

    if (!payload.fullName || !payload.phone || !payload.consentConfirmed) {
      showToast('All callback fields and consent confirmation are required.', true);
      return;
    }

    saveSubmission('healthCallbacks', payload);
    document.getElementById('health-callback-ref').textContent = payload.id;
    document.getElementById('health-callback-success').classList.remove('hidden');
    form.reset();
    showToast(`Callback ${payload.id} logged securely`);
  }

  // -------------------------------------------------------------------------
  // 9. FASHION STOREFRONT, PERSISTENT CART & REAL CHECKOUT MODAL
  // -------------------------------------------------------------------------
  function filterFashion(cat) {
    state.fashionFilter = cat;
    document.querySelectorAll('.fashion-filter').forEach(btn => {
      const active = btn.getAttribute('data-filter') === cat;
      btn.className = active
        ? 'fashion-filter active px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-stone-950 text-white transition-colors'
        : 'fashion-filter px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-white border border-stone-300 text-stone-700 hover:bg-stone-200 transition-colors';
    });
    renderFashion();
  }

  function renderFashion() {
    const grid = document.getElementById('fashion-grid');
    if (!grid) return;
    const products = state.catalog.fashionProducts || [];
    const items = state.fashionFilter === 'all'
      ? products
      : products.filter(p => p.category === state.fashionFilter);

    grid.innerHTML = items.map(p => {
      const priceDisplay = formatPrice(p.priceUSD);
      const waMsg = encodeURIComponent(`Hello 2T Style, I would like to confirm size & order: ${p.name} (${priceDisplay}).`);
      return `
        <div class="bg-white rounded-2xl overflow-hidden border border-stone-200/90 shadow-sm flex flex-col justify-between group hover:shadow-xl hover:border-rasta-gold transition-all">
          <div>
            <div class="aspect-[4/3] bg-rasta-obsidian relative overflow-hidden">
              <img src="${escapeHtml(p.image || '/images/shoe-campus-suede.jpg')}" alt="${escapeHtml(p.name)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
              <div class="absolute top-3 left-3 right-3 flex justify-between items-start">
                <span class="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm border border-rasta-gold/40 text-rasta-gold text-[10px] font-bold uppercase tracking-wider">${escapeHtml(p.tag)}</span>
                <span class="px-2 py-0.5 rounded-md bg-black/60 text-[10px] font-semibold text-stone-200">${escapeHtml(p.category)}</span>
              </div>
            </div>
            <div class="p-4 space-y-3">
              <div>
                <h3 class="font-bold text-stone-950 text-sm sm:text-base leading-snug">${escapeHtml(p.name)}</h3>
                <p class="text-lg font-bold text-rasta-greenDark mt-1">${priceDisplay}</p>
              </div>
              <div>
                <label for="size-${escapeHtml(p.id)}" class="block text-[11px] font-semibold text-stone-500 mb-1">Select Size</label>
                <select id="size-${escapeHtml(p.id)}" class="w-full px-3 py-2 rounded-lg border border-stone-300 text-xs bg-sand-50 font-medium">
                  ${p.sizes.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>
          <div class="p-4 pt-0 space-y-2">
            <button onclick="addToCart('${escapeHtml(p.id)}')" class="w-full py-2.5 rounded-xl bg-rasta-obsidian hover:bg-rasta-greenDark text-rasta-gold text-xs font-bold transition-colors flex items-center justify-center gap-1.5">
              <i class="fa-solid fa-bag-shopping"></i> Add to Cart
            </button>
            <a href="https://wa.me/250788519849?text=${waMsg}" target="_blank" rel="noopener" class="w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5">
              <i class="fa-brands fa-whatsapp text-sm"></i> Order / Confirm Size on WhatsApp
            </a>
          </div>
        </div>
      `;
    }).join('');
  }

  function addToCart(productId) {
    const product = (state.catalog.fashionProducts || []).find(p => p.id === productId);
    if (!product) return;
    const sizeEl = document.getElementById(`size-${productId}`);
    const size = sizeEl ? sizeEl.value : product.sizes[0];
    const existing = state.cart.find(item => item.id === productId && item.size === size);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ id: product.id, name: product.name, priceUSD: product.priceUSD, size, qty: 1 });
    }
    saveStorage(STORAGE_KEYS.CART, state.cart);
    renderCart();
    showToast(`Added ${product.name} (${size}) to bag`);
  }

  function updateCartQty(index, delta) {
    if (!state.cart[index]) return;
    state.cart[index].qty += delta;
    if (state.cart[index].qty <= 0) {
      state.cart.splice(index, 1);
    }
    saveStorage(STORAGE_KEYS.CART, state.cart);
    renderCart();
  }

  function getShippingFeeUSD() {
    const zoneSelect = document.getElementById('shipping-zone');
    if (!zoneSelect || state.cart.length === 0) return 0;
    const opt = zoneSelect.options[zoneSelect.selectedIndex];
    return Number(opt ? opt.getAttribute('data-fee') : 0) || 0;
  }

  function renderCart() {
    const totalItems = state.cart.reduce((sum, i) => sum + i.qty, 0);
    const badge = document.getElementById('cart-badge');
    if (badge) {
      badge.textContent = totalItems;
      badge.classList.toggle('hidden', totalItems === 0);
    }
    document.querySelectorAll('.cart-count-inline').forEach(el => {
      el.textContent = totalItems;
    });

    const container = document.getElementById('cart-items-container');
    if (!container) return;

    if (state.cart.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12 text-stone-500">
          <i class="fa-solid fa-bag-shopping text-4xl text-stone-300 mb-3"></i>
          <p class="text-sm font-medium">Your bag is currently empty.</p>
          <button onclick="toggleCart(false); navigateTo('fashion')" class="mt-4 px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold">Browse 2T Style</button>
        </div>
      `;
    } else {
      container.innerHTML = state.cart.map((item, idx) => `
        <div class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-sand-50 border border-stone-200">
          <div>
            <h4 class="text-sm font-bold text-stone-900">${escapeHtml(item.name)}</h4>
            <p class="text-xs text-stone-500">Size: ${escapeHtml(item.size)} • ${formatPrice(item.priceUSD)}</p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="updateCartQty(${idx}, -1)" class="w-7 h-7 rounded-lg bg-white border border-stone-300 text-stone-700 font-bold text-xs hover:bg-stone-100" aria-label="Decrease quantity">-</button>
            <span class="text-xs font-bold w-5 text-center">${item.qty}</span>
            <button onclick="updateCartQty(${idx}, 1)" class="w-7 h-7 rounded-lg bg-white border border-stone-300 text-stone-700 font-bold text-xs hover:bg-stone-100" aria-label="Increase quantity">+</button>
          </div>
        </div>
      `).join('');
    }

    const subtotalUSD = state.cart.reduce((sum, i) => sum + (i.priceUSD * i.qty), 0);
    const shippingFeeUSD = getShippingFeeUSD();

    document.getElementById('cart-subtotal').textContent = formatPrice(subtotalUSD);
    document.getElementById('cart-shipping').textContent = formatPrice(shippingFeeUSD);
    document.getElementById('cart-total').textContent = formatPrice(subtotalUSD + shippingFeeUSD);
  }

  function toggleCart(open) {
    document.getElementById('cart-overlay').classList.toggle('hidden', !open);
  }

  function handleCartCheckout() {
    if (state.cart.length === 0) {
      showToast('Add an item to your bag first', true);
      return;
    }
    const subtotalUSD = state.cart.reduce((sum, i) => sum + (i.priceUSD * i.qty), 0);
    const shippingFeeUSD = getShippingFeeUSD();
    const zone = document.getElementById('shipping-zone');
    const shippingZone = zone.options[zone.selectedIndex]?.text || 'Selected delivery zone';
    const items = state.cart.map(item => `${item.qty}x ${item.name} (${item.size})`).join(', ');
    const text = encodeURIComponent(`Hello 2T Style! I would like to order: ${items}. Estimated total: ${formatPrice(subtotalUSD + shippingFeeUSD)}. Delivery zone: ${shippingZone}. Please confirm stock, delivery and payment details.`);
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${text}`, '_blank', 'noopener');
  }

  function submitCheckoutOrder(e) {
    e.preventDefault();
    const form = e.target;
    const customerName = document.getElementById('checkout-name').value.trim();
    const customerContact = document.getElementById('checkout-contact').value.trim();
    const deliveryAddress = document.getElementById('checkout-address').value.trim();
    const zoneSelect = document.getElementById('shipping-zone');
    const shippingZoneLabel = zoneSelect.options[zoneSelect.selectedIndex]?.text || 'Kigali';
    const gateway = document.getElementById('checkout-gateway').value;

    if (!customerName || !customerContact || !deliveryAddress || state.cart.length === 0) {
      showToast('Please complete all delivery fields.', true);
      return;
    }

    const subtotalUSD = state.cart.reduce((sum, i) => sum + (i.priceUSD * i.qty), 0);
    const shippingFeeUSD = getShippingFeeUSD();
    const totalUSD = subtotalUSD + shippingFeeUSD;
    const displayTotal = formatPrice(totalUSD);
    const refId = generateRef('ORD');

    const record = {
      id: refId,
      customerName,
      customerContact,
      deliveryAddress,
      shippingZone: shippingZoneLabel,
      gateway,
      currency: state.currency,
      items: state.cart.map(i => ({ id: i.id, name: i.name, size: i.size, qty: i.qty, priceUSD: i.priceUSD })),
      subtotalUSD,
      shippingFeeUSD,
      totalUSD,
      displayTotal,
      status: 'new',
      createdAt: new Date().toISOString()
    };

    saveSubmission('orders', record);
    const itemSummary = record.items.map(i => `${i.qty}x ${i.name} (${i.size})`).join(', ');
    const waText = encodeURIComponent(
      `Hello 2T Style! Order ${refId} — ${itemSummary}. Total: ${displayTotal} via ${gateway}. Delivery: ${shippingZoneLabel}, ${deliveryAddress}. Name: ${customerName}.`
    );

    state.cart = [];
    saveStorage(STORAGE_KEYS.CART, state.cart);
    renderCart();

    document.getElementById('receipt-order-id').textContent = refId;
    document.getElementById('receipt-order-total').textContent = displayTotal;
    document.getElementById('receipt-order-gateway').textContent = gateway;
    document.getElementById('receipt-wa-btn').href = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;

    document.getElementById('checkout-form-view').classList.add('hidden');
    document.getElementById('checkout-receipt-view').classList.remove('hidden');
    form.reset();
    showToast(`Order ${refId} confirmed!`);
  }

  // -------------------------------------------------------------------------
  // 10. TOURISM EXPERIENCES & INQUIRY MODAL (API-BACKED)
  // -------------------------------------------------------------------------
  function renderTourism() {
    const grid = document.getElementById('tourism-grid');
    if (!grid) return;
    const experiences = state.catalog.tourismExperiences || [];
    grid.innerHTML = experiences.map(exp => `
      <div class="bg-white rounded-2xl border border-stone-200 shadow-sm flex flex-col justify-between hover:border-rasta-gold hover:shadow-xl transition-all group">
        <div>
          <div class="p-6 pb-0 flex items-center justify-between gap-3"><span class="px-3 py-1 rounded-full bg-rasta-green text-white text-xs font-bold">${escapeHtml(exp.badge)}</span><span class="text-xs text-stone-500">${escapeHtml(exp.duration)}</span></div>
          <div class="p-6 pb-3">
            <h3 class="font-serif text-xl font-bold text-forest-950">${escapeHtml(exp.title)}</h3>
            <p class="text-sm text-stone-600 mt-2 leading-relaxed">${escapeHtml(exp.desc)}</p>
          </div>
        </div>
        <div class="px-6 py-4 bg-sand-50 border-t border-stone-100 flex items-center justify-end gap-4">
          <button onclick="openTourismModal('${escapeHtml(exp.title)}')" class="px-5 py-2.5 rounded-xl bg-rasta-obsidian hover:bg-rasta-greenDark text-rasta-gold text-xs sm:text-sm font-bold transition-colors">
            Inquire / Book
          </button>
        </div>
      </div>
    `).join('');
  }

  function openTourismModal(title) {
    state.activeTourismTitle = title;
    document.getElementById('tourism-modal-title').textContent = title;
    document.getElementById('tourism-form-view').classList.remove('hidden');
    document.getElementById('tourism-success-view').classList.add('hidden');
    document.getElementById('tourism-modal').classList.remove('hidden');
  }

  function handleTourismInquiry(e) {
    e.preventDefault();
    const form = e.target;
    const payload = {
      id: generateRef('TR'),
      experienceTitle: state.activeTourismTitle,
      name: document.getElementById('tourism-name').value.trim(),
      contact: document.getElementById('tourism-contact').value.trim(),
      preferredDate: document.getElementById('tourism-date').value,
      travelers: Number(document.getElementById('tourism-travelers').value) || 2,
      customerNotes: document.getElementById('tourism-notes').value.trim(),
      status: 'new',
      createdAt: new Date().toISOString()
    };

    if (!payload.name || !payload.contact || !payload.preferredDate) {
      showToast('Please complete all required inquiry fields.', true);
      return;
    }

    saveSubmission('tourismInquiries', payload);
    const waText = encodeURIComponent(
      `Hello 2T! Tourism Inquiry ${payload.id}: "${payload.experienceTitle}" for ${payload.travelers} traveler(s) around ${payload.preferredDate}. Name: ${payload.name}.`
    );

    document.getElementById('tourism-ref-code').textContent = payload.id;
    document.getElementById('tourism-wa-btn').href = `https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`;
    document.getElementById('tourism-form-view').classList.add('hidden');
    document.getElementById('tourism-success-view').classList.remove('hidden');
    form.reset();
    showToast(`Tourism inquiry ${payload.id} sent!`);
  }

  // -------------------------------------------------------------------------
  // 11. SUPPORT / DONATION LOGIC (API-BACKED)
  // -------------------------------------------------------------------------
  function renderDonationTiers() {
    const container = document.getElementById('donation-tiers');
    if (!container) return;
    const tiers = state.catalog.donationTiers || [];
    container.innerHTML = tiers.map(tier => {
      const isActive = state.selectedDonationUSD === tier.usd;
      return `
        <button type="button" onclick="selectDonationTier(${tier.usd})" class="text-left p-4 rounded-2xl border-2 transition-all ${isActive ? 'border-amber-600 bg-amber-50/80' : 'border-stone-200 bg-white hover:border-amber-400'}">
          <div class="flex items-center justify-between">
            <span class="text-lg font-bold text-forest-950">${formatPrice(tier.usd)}</span>
            <i class="fa-solid ${isActive ? 'fa-circle-check text-amber-600' : 'fa-circle text-stone-200'}"></i>
          </div>
          <h4 class="font-bold text-sm text-forest-900 mt-1">${escapeHtml(tier.title)}</h4>
          <p class="text-xs text-stone-600 mt-1 leading-snug">${escapeHtml(tier.desc)}</p>
        </button>
      `;
    }).join('');
    updateDonationButton();
  }

  function selectDonationTier(usd) {
    state.selectedDonationUSD = usd;
    document.getElementById('custom-donation-usd').value = '';
    renderDonationTiers();
  }

  function selectCustomDonation(val) {
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      state.selectedDonationUSD = num;
      renderDonationTiers();
    }
  }

  function selectDonationMethod(method) {
    state.selectedDonationMethod = method;
    document.querySelectorAll('.don-method').forEach(btn => {
      const active = btn.getAttribute('data-method') === method;
      btn.className = active
        ? 'don-method active py-3 px-3 rounded-xl border-2 border-forest-900 bg-forest-50 text-xs font-bold text-forest-950'
        : 'don-method py-3 px-3 rounded-xl border-2 border-stone-200 bg-white text-xs font-bold text-stone-700 hover:border-stone-400';
    });
    updateDonationButton();
  }

  function updateDonationButton() {
    const amtEl = document.getElementById('donation-btn-amount');
    const methodEl = document.getElementById('donation-btn-method');
    if (amtEl) amtEl.textContent = formatPrice(state.selectedDonationUSD);
    if (methodEl) methodEl.textContent = state.selectedDonationMethod;
  }

  function handleDonationSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const donorName = document.getElementById('donor-name').value.trim() || 'Friend';
    const donorContact = document.getElementById('donor-contact').value.trim();
    const displayAmount = formatPrice(state.selectedDonationUSD);
    const refId = generateRef('SUP');

    saveSubmission('donations', {
      id: refId,
      donorName,
      donorContact,
      amountUSD: state.selectedDonationUSD,
      currency: state.currency,
      displayAmount,
      paymentMethod: state.selectedDonationMethod,
      status: 'new',
      createdAt: new Date().toISOString()
    });

    document.getElementById('donation-success-msg').innerHTML =
      `Thank you, <strong>${escapeHtml(donorName)}</strong>! Pledge Reference <strong>${escapeHtml(refId)}</strong> for <strong>${escapeHtml(displayAmount)}</strong> via ${escapeHtml(state.selectedDonationMethod)} has been logged. One Love across East Africa.`;
    document.getElementById('donation-success').classList.remove('hidden');
    form.reset();
    showToast(`Thank you for your ${displayAmount} support!`);
  }

  // -------------------------------------------------------------------------
  // 12. MODALS, EPK DOWNLOAD, CLIPBOARD & TOAST UTILITIES
  // -------------------------------------------------------------------------
  function openEpkModal() {
    document.getElementById('epk-modal').classList.remove('hidden');
  }

  function openSizeGuideModal() {
    document.getElementById('size-guide-modal').classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function scrollToAdvertise() {
    if (state.activeView !== 'home') {
      navigateTo('home');
    }
    setTimeout(() => {
      const el = document.getElementById('advertise-here');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }

  function setupScrollHeader() {
    const header = document.getElementById('main-header');
    if (!header) return;
    let lastScrollY = window.scrollY || 0;
    let ticking = false;

    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const currentY = window.scrollY || 0;
        const mobileMenu = document.getElementById('mobile-menu');
        const menuOpen = mobileMenu && !mobileMenu.classList.contains('hidden');

        if (menuOpen || currentY <= 64) {
          header.classList.remove('header-hidden');
        } else if (currentY > lastScrollY && currentY > 90) {
          header.classList.add('header-hidden');
        } else if (currentY < lastScrollY) {
          header.classList.remove('header-hidden');
        }
        lastScrollY = currentY;
        ticking = false;
      });
    }, { passive: true });
  }

  function downloadEpkText() {
    const shortBio = document.getElementById('epk-short-bio').innerText.trim();
    const longBio = document.getElementById('epk-long-bio').innerText.trim();
    const content = [
      '2T REGGAE MAN (PEACE AND LOVE) — ELECTRONIC PRESS KIT (2026)',
      '====================================================================',
      'Real Name (Bio): Felicien Ntakirutimana',
      'Tagline: Music. Care. Journeys. Style.',
      'Mission:',
      '  - Promote Peace and Love through music & art',
      '  - Promote human health physically & psychologically',
      'Region: Rwanda • Kenya • Uganda • Tanzania/Zanzibar • Burundi • Congo (DRC)',
      'Healthcare Role: Registered Nurse (King Faisal Hospital, The Nairobi Hospital, Bdoors Company, E-Tiba)',
      'Collaborations: Nazizi (KE), Jahpillar Indaba (KE), Tsunami Band (UG), Warriors From The East, Sine Jahlove',
      '',
      'SHORT BIO (PROMOTERS / RADIO):',
      shortBio,
      '',
      'FULL PRESS BIO:',
      longBio,
      '',
      'DIRECT CONTACTS:',
      'Booking Email: booking@2treggaeman.com',
      'Direct Email:  ntakirutimanaf@gmail.com',
      'WhatsApp:      +250 788 519 849',
      'Phone:         +250 788 227 700',
      'YouTube:       https://youtube.com/@2t_reggae_man',
      ''
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '2T-Reggae-Man-EPK-2026.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('EPK downloaded (2T-Reggae-Man-EPK-2026.txt)');
  }

  async function copyText(elementId, message) {
    const text = document.getElementById(elementId).innerText;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(message);
        return;
      }
    } catch {
      // Fallback below
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast(message);
    } catch {
      showToast('Press Ctrl+C to copy');
    }
    document.body.removeChild(textarea);
  }

  let toastTimeout;
  function showToast(msg, isError = false) {
    const toast = document.getElementById('toast');
    const icon = document.getElementById('toast-icon');
    document.getElementById('toast-message').textContent = msg;
    if (icon) {
      icon.className = isError
        ? 'fa-solid fa-circle-exclamation text-red-400'
        : 'fa-solid fa-circle-check text-gold-400';
    }
    toast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.add('hidden'), 3600);
  }

  // Close overlays on backdrop click or Escape key
  function setupOverlayAccessibility() {
    ['epk-modal', 'size-guide-modal', 'tourism-modal', 'checkout-modal', 'cart-overlay'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', e => {
        if (e.target === el) el.classList.add('hidden');
      });
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        ['epk-modal', 'size-guide-modal', 'tourism-modal', 'checkout-modal', 'cart-overlay'].forEach(closeModal);
        toggleMobileMenu(false);
      }
    });
  }

  // Expose handlers to HTML inline attributes
  Object.assign(window, {
    navigateTo,
    toggleMobileMenu,
    setCurrency,
    setLanguage,
    filterTimeline,
    playTrack,
    playYouTubeVideo,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTrack,
    toggleMute,
    selectBookingTier,
    handleMusicBooking,
    handleHealthCallback,
    filterFashion,
    addToCart,
    updateCartQty,
    renderCart,
    toggleCart,
    handleCartCheckout,
    submitCheckoutOrder,
    openTourismModal,
    handleTourismInquiry,
    selectDonationTier,
    selectCustomDonation,
    selectDonationMethod,
    handleDonationSubmit,
    openEpkModal,
    openSizeGuideModal,
    closeModal,
    scrollToAdvertise,
    downloadEpkText,
    copyText
  });

  // -------------------------------------------------------------------------
  // 13. INITIALIZATION
  // -------------------------------------------------------------------------
  async function init() {
    setupOverlayAccessibility();
    setupScrollHeader();

    // Load static catalog JSON
    try {
      const catalog = await apiRequest('/data/catalog.json');
      state.catalog = catalog;
    } catch {
      showToast('Could not load catalog data', true);
    }

    // Firestore is the live source in production. The JSON file remains a safe
    // local-development fallback, so the public site never becomes blank.
    const managedContent = await (window.siteDataReady || Promise.resolve(null));
    if (managedContent?.catalog && typeof managedContent.catalog === 'object') {
      state.catalog = { ...state.catalog, ...managedContent.catalog };
    }
    const support = managedContent?.profile?.support;
    if (support) {
      const whatsapp = String(managedContent.profile.whatsapp || WHATSAPP_NUMBER).replace(/\D/g, '');
      const whatsappLink = `https://wa.me/${whatsapp}`;
      const whatsappEl = document.getElementById('support-whatsapp');
      if (whatsappEl) { whatsappEl.href = whatsappLink; whatsappEl.textContent = managedContent.profile.whatsapp || `+${whatsapp}`; }
      const mobileEl = document.getElementById('support-mobile-money');
      if (mobileEl && (support.mtnMoMo || support.safaricom)) mobileEl.textContent = [support.mtnMoMo && `MTN MoMo: ${support.mtnMoMo}`, support.safaricom && `Safaricom: ${support.safaricom}`].filter(Boolean).join(' · ');
      const paypalEl = document.getElementById('support-paypal');
      if (paypalEl && support.paypal) paypalEl.textContent = `PayPal: ${support.paypal}`;
      const confirmEl = document.getElementById('support-confirm');
      if (confirmEl) confirmEl.href = `${whatsappLink}?text=${encodeURIComponent('Hello 2T Reggae Man, I want to support your music. Please confirm the support details.')}`;
    }

    // Set min dates on date inputs to today
    const today = new Date().toISOString().split('T')[0];
    document.querySelectorAll('input[type="date"]').forEach(inp => {
      inp.min = today;
    });

    // Apply saved preferences
    setCurrency(state.currency, true);
    setLanguage(state.language, true);

    // Render all dynamic views
    renderTimeline();
    renderYouTubeTheater();
    renderDiscography();
    updatePlayerMeta();
    renderFashion();
    renderTourism();
    renderDonationTiers();
    renderCart();

    // Respect initial hash or path
    const hashView = window.location.hash.replace('#', '').toLowerCase();
    const pathView = window.location.pathname.replace(/^\//, '').toLowerCase();
    const initialView = VALID_VIEWS.has(hashView) ? hashView : (VALID_VIEWS.has(pathView) ? pathView : 'home');
    navigateTo(initialView, false);

    window.addEventListener('hashchange', () => {
      const v = window.location.hash.replace('#', '').toLowerCase();
      if (VALID_VIEWS.has(v) && v !== state.activeView) {
        navigateTo(v, false);
      }
    });
  }

  window.addEventListener('DOMContentLoaded', init);
})();

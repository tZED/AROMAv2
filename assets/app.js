/* AR AROMA — логика сайта. Данные в data.js, тексты в i18n.js, 3D в bottle3d.js. */
(function () {
  const { CONFIG, PERFUMES, VOL_INFO, PARTS } = window.AR;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const byId = Object.fromEntries(PERFUMES.map((p) => [p.id, p]));
  // localStorage может быть недоступен (приватный режим, запрет cookies) — сайт не должен падать
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* не сохраняем, и ладно */ } }
  };
  // экранирование всего, что вставляется в разметку (названия, описания из data.js)
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // чистим то, что вводит посетитель: без управляющих символов, не длиннее 80 знаков
  const clean = (v) => String(v || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

  // ---------- тема: светлая по умолчанию, тёмная по кнопке ----------
  const THEME_BG = { light: ['#f8f1ec', '#fdf9f6'], dark: ['#1a1216', '#251a20'] };
  let theme = store.get('ar_theme') === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  const syncSwitch = () => { const b = document.getElementById('theme-btn'); if (b) b.setAttribute('aria-checked', theme === 'dark'); };
  syncSwitch();

  // ---------- заставка ----------
  (function intro() {
    const el = document.getElementById('intro'); if (!el) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('gone'); return; }
    document.body.classList.add('is-intro');
    const box = document.getElementById('intro-petals');
    for (let i = 0; i < (innerWidth < 700 ? 14 : 26); i++) {
      const p = document.createElement('span'); p.className = 'petal'; const sz = 9 + Math.random() * 10;
      Object.assign(p.style, { width: sz + 'px', height: sz * .82 + 'px', left: Math.random() * 100 + '%', animationDuration: (5 + Math.random() * 5) + 's', animationDelay: (-Math.random() * 6) + 's' });
      p.style.setProperty('--dx', ((Math.random() - .5) * 160) + 'px'); p.style.setProperty('--o', (.45 + Math.random() * .4).toFixed(2));
      box.appendChild(p);
    }
    let done = false;
    const close = () => {
      if (done) return; done = true;
      el.classList.add('out'); document.body.classList.remove('is-intro');
      // «окно» из центра флакона плавно раскрывает сайт
      const t0 = performance.now(), D = 1200;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / D), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        el.style.setProperty('--h', (-14 + e * 170) + '%');
        if (k < 1) requestAnimationFrame(step); else { el.classList.add('gone'); box.innerHTML = ''; }
      };
      requestAnimationFrame(step);
    };
    el.addEventListener('click', close);
    document.addEventListener('keydown', close, { once: true });
    setTimeout(close, 3200);
  })();

  // ---------- язык ----------
  let lang = ['ru', 'uz'].includes(store.get('ar_lang')) ? store.get('ar_lang') : ((navigator.language || '').toLowerCase().startsWith('uz') ? 'uz' : 'ru');
  const t = (k) => (I18N[lang] && I18N[lang][k] !== undefined ? I18N[lang][k] : I18N.ru[k]);
  function applyLang() {
    document.documentElement.lang = lang;
    $$('[data-i]').forEach((el) => { const v = t(el.dataset.i); if (typeof v === 'string') el.textContent = v; });
    $$('[data-i-ph]').forEach((el) => { el.placeholder = t(el.dataset.iPh); });
    $$('[data-i-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.iAria)); el.title = t(el.dataset.iAria); });
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    renderHeroInfo(); renderGrid(); renderQuiz(); renderFaq(); renderAnatomyCard(); renderOrderVols();
    if (sheetPerfume) fillSheet();
    updateAskLinks(); consultantLinks();
  }
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.lang !== lang) langWave(b.dataset.lang); }));

  // ---------- смена языка волной сакуры: полоса лепестков идёт сверху вниз, тексты меняются там, где она прошла ----------
  let waving = false;
  function applyOne(el) {
    if (el.dataset.i) { const v = t(el.dataset.i); if (typeof v === 'string') el.textContent = v; }
    if (el.dataset.iPh) el.placeholder = t(el.dataset.iPh);
    if (el.dataset.iAria) { el.setAttribute('aria-label', t(el.dataset.iAria)); el.title = t(el.dataset.iAria); }
  }
  function langWave(next) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    lang = next; store.set('ar_lang', lang);
    $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.lang === lang));
    if (reduce || waving) { applyLang(); return; }
    waving = true;
    const vh = innerHeight, D = 1700, BAND = vh * 0.55;
    // полоса с лепестками
    const wave = document.createElement('div'); wave.className = 'wave'; wave.setAttribute('aria-hidden', 'true');
    const band = document.createElement('div'); band.className = 'wave__band'; band.style.height = BAND + 'px';
    const n = innerWidth < 700 ? 46 : 90;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span'); p.className = 'wave__petal';
      const sz = 8 + Math.random() * 14;
      Object.assign(p.style, { width: sz + 'px', height: sz * .82 + 'px', left: (Math.random() * 104 - 2) + '%', top: (15 + Math.random() * 70) + '%',
        animationDuration: (0.9 + Math.random() * 1.2) + 's', animationDelay: (-Math.random()) + 's', opacity: (.55 + Math.random() * .45).toFixed(2) });
      p.style.setProperty('--sx', ((Math.random() - .5) * 60) + 'px');
      band.appendChild(p);
    }
    wave.appendChild(band); document.body.appendChild(wave);
    const anim = band.animate([{ transform: `translateY(${-BAND}px)` }, { transform: `translateY(${vh}px)` }], { duration: D, easing: 'cubic-bezier(.45, .05, .35, 1)', fill: 'forwards' });
    // когда центр полосы проходит элемент — меняем его текст
    const at = (y) => { // y — середина элемента на экране
      if (y < 0) return 0;
      if (y > vh) return D * 0.98;
      // позиция полосы: от -BAND до vh, центр = pos + BAND/2
      const k = (y + BAND / 2) / (vh + BAND);
      return D * Math.min(1, Math.max(0, k));
    };
    const swap = (el, fn) => {
      const r = el.getBoundingClientRect();
      const y = r.height ? r.top + r.height / 2 : (r.top || vh + 1);
      setTimeout(() => {
        fn();
        if (r.bottom > 0 && r.top < vh) { el.classList.remove('lang-in'); void el.offsetWidth; el.classList.add('lang-in'); }
      }, at(y));
    };
    $$('[data-i], [data-i-ph], [data-i-aria]').forEach((el) => {
      if (el.closest('#grid, #quiz-body, #faq, #ana-card, #hero-volinfo, #sheet, #ask')) return;
      swap(el, () => applyOne(el));
    });
    [['#hero-volinfo', renderHeroInfo], ['#grid', () => { renderGrid(); }], ['#quiz-body', renderQuiz], ['#faq', renderFaq], ['#ana-card', renderAnatomyCard], ['#of-vols', renderOrderVols]]
      .forEach(([sel, fn]) => { const el = $(sel); if (el) swap(el, fn); });
    setTimeout(() => {
      document.documentElement.lang = lang;
      if (sheetPerfume) fillSheet();
      updateAskLinks(); consultantLinks();
      $$('#ask [data-i], #sheet [data-i]').forEach(applyOne);
    }, D);
    anim.onfinish = () => { wave.remove(); waving = false; };
  }

  // ---------- деньги, Telegram ----------
  const fmt = (n) => n.toLocaleString('ru-RU').replace(/\u00a0|,/g, ' ') + ' ' + t('sum');
  const consultantFor = (cat) => (cat === 'women' ? 'women' : 'men'); // «для всех» и мужские — Абдулазиз
  function tgUrl(who, text) {
    const c = CONFIG.CONSULTANTS[who] || CONFIG.CONSULTANTS.men;
    const user = /^[A-Za-z0-9_]{5,32}$/.test(c.tg) ? c.tg : CONFIG.CHANNEL;
    return `https://t.me/${user}?text=${encodeURIComponent(String(text).slice(0, 600))}`;
  }
  // запасной путь: копируем текст, если Telegram не подставит его сам
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-msg]');
    if (!a) return;
    const msg = a.dataset.msg;
    if (navigator.clipboard && msg) navigator.clipboard.writeText(msg).then(() => toast(t('toast_copied'))).catch(() => {});
  });
  let toastTimer;
  function toast(text) {
    const el = $('#toast'); el.textContent = text; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3800);
  }
  const consultantLinks = () => {
    $$('[data-tg]').forEach((a) => {
      const msg = `${t('msg_hi')} ${t('msg_help')}`;
      a.href = tgUrl(a.dataset.tg, msg); a.dataset.msg = msg;
    });
  };

  // ---------- 3D ----------
  const B = window.AR3D ? window.AR3D.create({ bg: THEME_BG[theme][0] }) : null;
  document.documentElement.classList.toggle('no-gl', !B);
  const state = {
    hero: { vol: 50, perfume: byId[CONFIG.HERO_PERFUME] || PERFUMES[0] },
    anatomy: { vol: 100, perfume: byId[CONFIG.HERO_PERFUME] || PERFUMES[0] },
    sheet: { vol: 30, perfume: null }
  };
  let mountedMode = null;
  function mountMode(mode) {
    if (!B || mountedMode === mode) return;
    const el = $('#slot-' + mode);
    mountedMode = mode;
    B.mount(el, mode);
    B.setBottle(state[mode].vol, state[mode].perfume, false);
  }
  // холст один: стоит там, что сейчас больше видно
  const vis = { hero: 1, anatomy: 0 };
  if (B) {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { vis[e.target.id.replace('slot-', '')] = e.intersectionRatio; });
      if (sheetOpen) return;
      mountMode(vis.anatomy > vis.hero ? 'anatomy' : 'hero');
    }, { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });
    io.observe($('#slot-hero')); io.observe($('#slot-anatomy'));
    mountMode('hero');
  }
  // цвет ауры под флаконом (и запасной рисунок без 3D)
  function setAura(el, color) { el && el.style.setProperty('--c', color); }

  // ---------- первый экран ----------
  const HERO_SCENTS = ['montabaco', 'bleu', 'jadore', 'br540', 'erbapura', 'aventus'];
  function volButtons(box, current, onPick, extra) {
    box.innerHTML = '';
    const list = CONFIG.VOLUMES.slice();
    list.forEach((v) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = v;
      b.setAttribute('aria-checked', v === current);
      b.innerHTML = `<b>${v}</b><span>${t('ml')}</span>`;
      if (extra) { const p = extra(v); if (p) b.insertAdjacentHTML('beforeend', `<i>${p}</i>`); }
      b.addEventListener('click', () => { $$('button', box).forEach((x) => x.setAttribute('aria-checked', x === b)); onPick(v); });
      box.appendChild(b);
    });
  }
  function renderHeroInfo() {
    const s = state.hero, p = s.perfume, info = VOL_INFO[s.vol][lang];
    volButtons($('#hero-vols'), s.vol, (v) => {
      s.vol = v; renderHeroInfo();
      if (B && mountedMode === 'hero') B.setBottle(v, s.perfume, true);
    });
    const price = p.prices[s.vol] ? fmt(p.prices[s.vol]) : null;
    $('#hero-volinfo').innerHTML =
      `<p class="vol-info__t">${esc(info[0])}</p>
       <p class="vol-info__m"><span>${info[1]}</span><span>${info[2]}</span></p>
       <p class="vol-info__p">${esc(t('hero_price')(p.name, s.vol, price))}</p>`;
    const sc = $('#hero-scents'); sc.innerHTML = '';
    HERO_SCENTS.forEach((id) => {
      const q = byId[id]; if (!q) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'scent'; b.style.setProperty('--c', safeColor(q.color));
      b.setAttribute('aria-label', q.name); b.setAttribute('aria-pressed', q === p); b.title = q.name;
      b.addEventListener('click', () => {
        s.perfume = q; state.anatomy.perfume = q; renderHeroInfo();
        setAura($('.hero .aura'), q.color);
        if (B && mountedMode === 'hero') B.setPerfume(q);
      });
      sc.appendChild(b);
    });
    setAura($('.hero .aura'), p.color);
    setAura($('#slot-hero .slot__fallback'), p.color);
  }
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => {
    setFilter(b.dataset.go);
    $('#catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  // ---------- каталог ----------
  let filter = 'any', query = '';
  const shots = {}; // картинки флаконов из 3D
  function setFilter(f) {
    filter = f;
    $$('.filters [data-f]').forEach((b) => b.setAttribute('aria-selected', b.dataset.f === f));
    renderGrid();
  }
  $$('.filters [data-f]').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.f)));
  $('#search').addEventListener('input', (e) => { query = clean(e.target.value); renderGrid(); });
  const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : '#c7741a');
  const norm = (s) => s.toLowerCase().replace(/[^a-zа-яё0-9]/gi, '');
  function renderGrid() {
    const grid = $('#grid'); grid.innerHTML = '';
    const q = norm(query);
    const list = PERFUMES.filter((p) => (filter === 'any' || p.cat === filter) && (!q || norm(p.name + p.house).includes(q)));
    list.forEach((p) => {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'card'; card.style.setProperty('--c', safeColor(p.color));
      card.dataset.id = p.id;
      const pr = p.prices[10] ? `<span class="card__from">${t('from')} ${fmt(p.prices[10])}</span><span class="card__per">${t('per10')}</span>`
                              : `<span class="card__from card__from--ask">${t('price_ask_short')}</span>`;
      card.innerHTML = `
        <span class="card__img">${shots[p.id] ? `<img src="${shots[p.id]}" alt="" loading="lazy">` : '<span class="mini" aria-hidden="true"></span>'}
          <span class="card__cat card__cat--${p.cat}">${t('cat_' + p.cat)}</span>${p.hit ? `<span class="card__hit">${t('hit')}</span>` : ''}</span>
        <span class="card__body">
          <span class="card__house">${esc(p.house)}</span>
          <span class="card__name">${esc(p.name)}</span>
          <span class="card__words">${esc(p.words[lang])}</span>
          <span class="card__price">${pr}</span>
          <span class="card__more">${t('more')}</span>
        </span>`;
      card.addEventListener('click', () => openSheet(p));
      grid.appendChild(card);
    });
    // поиск без результата: предлагаем заказать именно это
    const box = $('#anyorder');
    if (query && !list.length) {
      box.classList.add('anyorder--hot');
      box.querySelector('.anyorder__t').textContent = t('no_results')(clean(query));
      box.querySelector('button').textContent = t('order_this')(clean(query));
    } else {
      box.classList.remove('anyorder--hot');
      box.querySelector('.anyorder__t').textContent = t('any_t');
      box.querySelector('button').textContent = t('any_btn');
    }
  }
  let shotRun = 0;
  function makeShots() {
    if (!window.AR3D) return;
    const run = ++shotRun;
    window.AR3D.snapshots(PERFUMES, (id, url) => {
      if (run !== shotRun) return;
      shots[id] = url;
      const c = $(`.card[data-id="${id}"] .card__img`);
      if (!c) return;
      const prev = c.querySelector('img, .mini'); const img = new Image(); img.src = url; img.alt = '';
      if (prev) prev.replaceWith(img); else c.prepend(img);
    }, { bg: THEME_BG[theme][1], alive: () => run === shotRun });
  }
  if (window.AR3D) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(makeShots, 300));
  $('#theme-btn').addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    store.set('ar_theme', theme); syncSwitch();
    document.querySelector('meta[name="theme-color"]').content = THEME_BG[theme][0];
    if (B) B.setTheme(THEME_BG[theme][0], theme === 'dark');
    makeShots();
  });
  if (B && theme === 'dark') B.setTheme(THEME_BG.dark[0], true);

  // ---------- карточка аромата ----------
  let sheetOpen = false, sheetPerfume = null, lastFocus = null;
  function openSheet(p) {
    sheetPerfume = p; state.sheet.perfume = p;
    if (!state.sheet.vol) state.sheet.vol = 30;
    fillSheet();
    const sh = $('#sheet'); sh.hidden = false; lastFocus = document.activeElement;
    requestAnimationFrame(() => sh.classList.add('on'));
    document.body.classList.add('lock'); sheetOpen = true;
    setAura($('.aura--sheet'), p.color); setAura($('#slot-sheet .slot__fallback'), p.color);
    if (B) { mountedMode = null; mountMode('sheet'); }
    setTimeout(() => $('.sheet__x', sh).focus({ focusVisible: false, preventScroll: true }), 50);
  }
  function fillSheet() {
    const p = sheetPerfume, s = state.sheet;
    $('#sh-house').textContent = p.house;
    $('#sh-name').textContent = p.name;
    $('#sh-badge').textContent = t('cat_' + p.cat);
    $('#sh-badge').className = 'sheet__badge sheet__badge--' + p.cat;
    $('#sh-words').textContent = p.words[lang];
    const L = t('notes_l');
    $('#sh-notes').innerHTML = p.notes[lang].map((n, i) => `<div class="note"><span>${esc(L[i])}</span><b>${esc(n)}</b></div>`).join('');
    volButtons($('#sh-vols'), s.vol, (v) => { s.vol = v; fillPrice(); if (B && mountedMode === 'sheet') B.setBottle(v, p, true); },
      (v) => (p.prices[v] ? fmt(p.prices[v]).replace(' ' + t('sum'), '') : ''));
    fillPrice();
  }
  function fillPrice() {
    const p = sheetPerfume, v = state.sheet.vol, who = consultantFor(p.cat), info = VOL_INFO[v][lang];
    $('#sh-price').innerHTML = (p.prices[v] ? `<b>${fmt(p.prices[v])}</b>` : `<b class="ask">${t('price_ask')}</b>`) +
      `<span>${v} ${t('ml')} · ${info[1]} · ${info[2]}</span>`;
    const a = $('#sh-buy');
    const msg = `${t('msg_hi')} ${t('msg_want')(`${p.house} ${p.name}`, v)}`;
    a.href = tgUrl(who, msg); a.dataset.msg = msg;
    a.className = 'btn btn--big btn--' + who;
    a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 3.5 2.8 10.7c-1 .4-1 1.6.1 1.9l4.6 1.4 1.8 5.6c.3.8 1.2 1 1.8.4l2.6-2.4 4.7 3.5c.7.5 1.6.1 1.8-.7l3-15.4c.2-1-.8-1.7-1.7-1.3zM9.6 14.3l8.6-7.6-10.5 6.6"/></svg><span>${t(who === 'women' ? 'buy_women' : 'buy_men')}</span>`;
  }
  function closeSheets() {
    $$('.sheet').forEach((sh) => { if (sh.hidden) return; sh.classList.remove('on'); setTimeout(() => { sh.hidden = true; }, 320); });
    document.body.classList.remove('lock');
    if (sheetOpen) {
      sheetOpen = false; sheetPerfume = null;
      if (B) { mountedMode = null; mountMode(vis.anatomy > vis.hero ? 'anatomy' : 'hero'); }
    }
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  $$('[data-close]').forEach((el) => el.addEventListener('click', closeSheets));
  document.addEventListener('keydown', (e) => {
    const open = $$('.sheet').find((x) => !x.hidden);
    if (!open) return;
    if (e.key === 'Escape') { closeSheets(); return; }
    if (e.key !== 'Tab') return;
    const f = $$('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])', open).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---------- «Кому ищете аромат?» ----------
  let askMode = 'any', askPreset = '';
  function openAsk(mode, preset = '') {
    askMode = mode; askPreset = preset;
    const sh = $('#ask'); sh.hidden = false; lastFocus = document.activeElement;
    $('#ask-field').hidden = mode !== 'custom';
    $('#ask-name').value = preset;
    updateAskLinks();
    requestAnimationFrame(() => sh.classList.add('on'));
    document.body.classList.add('lock');
    setTimeout(() => (mode === 'custom' && !preset ? $('#ask-name') : $('.sheet__x', sh)).focus({ focusVisible: false, preventScroll: true }), 60);
  }
  function updateAskLinks() {
    const name = clean($('#ask-name').value);
    const msg = askMode === 'custom' && name ? `${t('msg_hi')} ${t('msg_custom')(name, '')}` : `${t('msg_hi')} ${t('msg_help')}`;
    [['#ask-men', 'men'], ['#ask-women', 'women'], ['#ask-all', 'men']].forEach(([sel, who]) => {
      const a = $(sel); a.href = tgUrl(who, msg); a.dataset.msg = msg;
    });
  }
  $('#ask-name').addEventListener('input', updateAskLinks);
  $$('[data-ask]').forEach((b) => b.addEventListener('click', () => openAsk(b.dataset.ask, b.dataset.ask === 'custom' ? clean(query) : '')));

  // ---------- заказ любого аромата ----------
  let ofVol = null, ofWho = null;
  function renderOrderVols() {
    volButtons($('#of-vols'), ofVol, (v) => { ofVol = v; });
  }
  $$('#of-who button').forEach((b) => b.setAttribute('aria-checked', 'false'));
  $$('#of-who button').forEach((b) => b.addEventListener('click', () => {
    ofWho = b.dataset.v; $$('#of-who button').forEach((x) => x.setAttribute('aria-checked', x === b));
  }));
  $('#order-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = clean($('#of-name').value);
    if (!name) { toast(t('toast_need')); $('#of-name').focus(); return; }
    if (!ofWho) { toast(t('toast_who')); $('#of-who button').focus(); return; }
    const msg = `${t('msg_hi')} ${t('msg_custom')(name, ofVol)}`;
    if (navigator.clipboard) navigator.clipboard.writeText(msg).catch(() => {});
    const w = window.open(tgUrl(ofWho, msg), '_blank', 'noopener,noreferrer');
    if (!w) location.href = tgUrl(ofWho, msg);
  });

  // ---------- подбор аромата ----------
  let qStep = 0, qAns = [];
  function renderQuiz() {
    const body = $('#quiz-body'), Q = t('quiz');
    if (qStep < Q.length) {
      const q = Q[qStep];
      body.innerHTML = `<p class="quiz__step">${t('quiz_step')(qStep + 1, Q.length)}</p>
        <div class="quiz__bar"><i style="width:${(qStep / Q.length) * 100}%"></i></div>
        <h3 class="quiz__q">${q.q}</h3>
        <div class="quiz__a">${q.a.map(([v, l]) => `<button type="button" data-v="${v}">${l}</button>`).join('')}</div>
        ${qStep ? `<button type="button" class="quiz__back">← ${t('quiz_back')}</button>` : ''}`;
      $$('.quiz__a button', body).forEach((b) => b.addEventListener('click', () => { qAns[qStep] = b.dataset.v; qStep++; renderQuiz(); }));
      const back = $('.quiz__back', body); if (back) back.addEventListener('click', () => { qStep--; renderQuiz(); });
      return;
    }
    const [who, mood, when] = qAns;
    const score = (p) => {
      let s = 0;
      if (who === 'men') s += p.cat === 'men' ? 3 : p.cat === 'all' ? 2 : -10;
      else if (who === 'women') s += p.cat === 'women' ? 3 : p.cat === 'all' ? 2 : -10;
      else s += p.cat === 'all' ? 3 : 0;
      if (p.tags.includes(mood)) s += 4;
      if (p.tags.includes(when)) s += 2;
      if (p.prices[10]) s += 0.5; if (p.hit) s += 0.3;
      return s;
    };
    const top = PERFUMES.slice().sort((a, b) => score(b) - score(a)).slice(0, 3);
    const whoC = who === 'women' ? 'women' : 'men';
    const msg = `${t('msg_hi')} ${t('msg_quiz')(top.map((p) => p.name).join(', '))}`;
    body.innerHTML = `<div class="quiz__bar"><i style="width:100%"></i></div><h3 class="quiz__q">${t('quiz_res')}</h3>
      <div class="quiz__res">${top.map((p) => `<button type="button" class="qres" data-id="${esc(p.id)}" style="--c:${safeColor(p.color)}">
        <span class="qres__dot"></span><span><b>${esc(p.name)}</b><small>${esc(p.words[lang])}</small></span><span class="qres__go">›</span></button>`).join('')}</div>
      <a class="btn btn--big btn--${whoC}" href="${esc(tgUrl(whoC, msg))}" data-msg="${esc(msg)}" target="_blank" rel="noopener">${t('quiz_ask')}</a>
      <button type="button" class="quiz__back">↺ ${t('quiz_again')}</button>`;
    $$('.qres', body).forEach((b) => b.addEventListener('click', () => openSheet(byId[b.dataset.id])));
    $('.quiz__back', body).addEventListener('click', () => { qStep = 0; qAns = []; renderQuiz(); });
  }

  // ---------- разборка флакона ----------
  let anaIdx = 0;
  function renderAnatomyCard() {
    const P = PARTS[lang], i = anaIdx;
    $('#ana-card').innerHTML = `<span class="ana__n">${String(i + 1).padStart(2, '0')} / ${String(P.length).padStart(2, '0')}</span>
      <h3>${esc(P[i][0])}</h3><p>${esc(P[i][1])}</p>
      <ol class="ana-list">${P.map((x, k) => `<li class="${k === i ? 'on' : ''}"><b>${k + 1}</b>${esc(x[0])}</li>`).join('')}</ol>`;
    const tags = $('#ana-tags');
    if (tags.children.length !== P.length) tags.innerHTML = P.map((_, k) => `<span class="tag" data-k="${k}">${k + 1}</span>`).join('');
    $$('.tag', tags).forEach((el, k) => { el.textContent = k + 1; el.classList.toggle('on', k === i); el.title = P[k][0]; });
  }
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.create({
      trigger: '#anatomy', start: 'top 65%', end: 'bottom bottom', invalidateOnRefresh: true,
      onUpdate: (st) => {
        const p = st.progress;
        const e = Math.min(1, p / 0.5); // флакон начинает разбираться ещё на подходе к блоку
        if (B) B.setExplode(e);
        const i = Math.min(PARTS.ru.length - 1, Math.max(0, Math.floor(((p - 0.1) / 0.85) * PARTS.ru.length)));
        if (i !== anaIdx) { anaIdx = i; renderAnatomyCard(); }
        $('#anatomy').classList.toggle('open', e > 0.4);
      }
    });
  }
  // пересчитываем точки прокрутки, когда страница меняет высоту (шрифты, картинки)
  if (window.ScrollTrigger) {
    let rt; const re = () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 150); };
    new ResizeObserver(re).observe(document.body);
    window.addEventListener('load', re);
    if (document.fonts) document.fonts.ready.then(re);
  }
  if (B) B.onLabels((pts) => {
    const tags = $$('#ana-tags .tag');
    pts.forEach((p, k) => { if (tags[k]) tags[k].style.transform = `translate(${p.x}px, ${p.y}px)`; });
  });

  // ---------- вопросы ----------
  function renderFaq() {
    $('#faq').innerHTML = t('faq').map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  }

  // ---------- нижняя панель и появление блоков ----------
  const dock = $('#dock');
  const heroWho = $('.who');
  new IntersectionObserver(([e]) => dock.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 }).observe(heroWho);
  const rev = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.h2, .steps__list li, .quiz__card, .order, .person, .anyorder, .faq details').forEach((el) => { el.classList.add('rv'); rev.observe(el); });

  // ---------- сакура: ветка, падающие лепестки, лепестки из кнопок ----------
  (function sakura() {
    const g = $('#blooms');
    if (g) {
      const pts = [[300, 70, 1], [360, 40, 1.1], [240, 100, .9], [210, 220, .8], [360, 170, 1], [120, 150, .85], [220, 18, .7], [440, 30, 1.2], [180, 142, .75], [330, 120, .95], [270, 86, .8], [405, 95, .7]];
      pts.forEach(([x, y, k], i) => {
        const r = 15 * k;
        if (i % 4 === 3) { // бутон
          g.insertAdjacentHTML('beforeend', `<ellipse cx="${x}" cy="${y}" rx="${r * .38}" ry="${r * .55}" fill="url(#bud)" transform="rotate(${i * 37} ${x} ${y})"/>`);
          return;
        }
        let h = '';
        for (let j = 0; j < 5; j++) {
          const a = j * 72 + i * 13;
          h += `<path d="M0 0 C ${r * .55} ${-r * .25}, ${r * .62} ${-r * .95}, ${r * .14} ${-r * 1.12} L0 ${-r * .92} L ${-r * .14} ${-r * 1.12} C ${-r * .62} ${-r * .95}, ${-r * .55} ${-r * .25}, 0 0Z" fill="url(#pet)" transform="translate(${x} ${y}) rotate(${a})"/>`;
        }
        h += `<circle cx="${x}" cy="${y}" r="${r * .26}" fill="#f0b9c6"/>`;
        for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2; h += `<circle cx="${x + Math.cos(a) * r * .4}" cy="${y + Math.sin(a) * r * .4}" r="${r * .07}" fill="#c98a4a"/>`; }
        g.insertAdjacentHTML('beforeend', h);
      });
    }
    const box = $('#petals');
    if (box && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const n = innerWidth < 700 ? 12 : 22;
      for (let i = 0; i < n; i++) {
        const p = document.createElement('span'); p.className = 'petal';
        const sz = 8 + Math.random() * 9;
        Object.assign(p.style, { width: sz + 'px', height: sz * .82 + 'px', left: Math.random() * 100 + '%', animationDuration: (12 + Math.random() * 12) + 's', animationDelay: (-Math.random() * 22) + 's' });
        p.style.setProperty('--dx', ((Math.random() - .5) * 180) + 'px'); p.style.setProperty('--o', (.35 + Math.random() * .4).toFixed(2));
        box.appendChild(p);
      }
    }
    // лёгкий «взрыв» лепестков при нажатии на кнопки заказа
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.btn, .who__btn, .quiz__a button, .vol button');
      if (!b) return;
      const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const n = b.matches('.vol button, .quiz__a button') ? 6 : 12;
      for (let i = 0; i < n; i++) {
        const p = document.createElement('span'); p.className = 'burst-petal';
        p.style.left = cx + 'px'; p.style.top = cy + 'px';
        const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 80;
        p.style.setProperty('--bx', Math.cos(a) * d + 'px'); p.style.setProperty('--by', (Math.sin(a) * d + 40) + 'px'); p.style.setProperty('--br', (Math.random() * 540 - 270) + 'deg');
        document.body.appendChild(p); setTimeout(() => p.remove(), 1400);
      }
    });
  })();

  $('#year').textContent = new Date().getFullYear();
  consultantLinks();
  setFilter('any');
  applyLang();
})();

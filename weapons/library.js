/* Profile bookmarks and progressive filtering of the static weapon directory. */
(() => {
  'use strict';
  const storageKey = 'cm.savedWeapons.v1';
  function readSaved() {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return new Set(Array.isArray(ids) ? ids : []);
    } catch {
      return new Set();
    }
  }

  const save = document.querySelector('[data-save]');
  if (save) {
    const id = save.dataset.save;
    const sync = () => {
      const saved = readSaved().has(id);
      save.textContent = saved ? '★ Saved' : '☆ Save weapon';
      save.setAttribute('aria-pressed', String(saved));
    };
    save.hidden = false;
    save.addEventListener('click', () => {
      const ids = readSaved();
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...ids]));
        sync();
      } catch {
        save.textContent = 'Browser storage unavailable';
      }
    });
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    sync();
    return;
  }

  const search = document.getElementById('wp-library-search');
  if (!search) return;
  const tier = document.getElementById('wp-tier');
  const rank = document.getElementById('wp-rank');
  const toggle = document.getElementById('wp-saved');
  const count = document.getElementById('wp-library-count');
  const empty = document.getElementById('wp-library-noresult');
  const normalize = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const groups = [...document.querySelectorAll('.wp-library-section')].map(section => ({
    section,
    counter: section.querySelector('.wp-section-row > span'),
    cards: [...section.querySelectorAll('.wp-library-card')].map(card => ({
      card, text: normalize(card.dataset.search)
    }))
  }));
  const total = groups.reduce((sum, group) => sum + group.cards.length, 0);
  const params = new URLSearchParams(location.search);
  search.value = params.get('q') || params.get('class') || '';
  tier.value = params.get('tier') || '';
  rank.value = params.get('rank') || '';
  let savedOnly = params.get('saved') === '1';

  const compare = document.createElement('form');
  compare.className = 'wp-saved-pair';
  compare.action = '/compare/';
  const choices = ['left', 'right'].map(side => {
    const select = document.createElement('select');
    select.name = side;
    select.setAttribute('aria-label', 'Saved weapon on the ' + side);
    compare.append(select);
    return select;
  });
  const submit = document.createElement('button');
  submit.textContent = 'Compare saved weapons';
  compare.append(submit);
  const validatePair = () => { submit.disabled = choices[0].value === choices[1].value; };
  compare.addEventListener('change', validatePair);
  count.parentElement.after(compare);

  function updateComparison(matches) {
    compare.hidden = matches.length < 2;
    if (compare.hidden) return;
    for (const [index, select] of choices.entries()) {
      const current = select.value;
      select.replaceChildren(...matches.map(card => new Option(card.querySelector('strong').textContent, card.dataset.id)));
      select.value = matches.some(card => card.dataset.id === current) ? current : matches[index].dataset.id;
    }
    validatePair();
  }

  function refresh() {
    const saved = readSaved();
    const words = search.value.split(/\s+/).map(normalize).filter(Boolean);
    let visible = 0;
    const shortlist = [];
    for (const {section, counter, cards} of groups) {
      let matches = 0;
      for (const {card, text} of cards) {
        const data = card.dataset;
        const bookmarked = saved.has(data.id);
        card.classList.toggle('is-saved', bookmarked);
        card.hidden = (savedOnly && !bookmarked) ||
          (tier.value && data.tier !== tier.value) ||
          (rank.value && (!data.rank || Number(data.rank) > rank.valueAsNumber)) ||
          !words.every(word => text.includes(word));
        if (!card.hidden) matches++;
        if (savedOnly && !card.hidden) shortlist.push(card);
      }
      counter.textContent = matches + (matches === 1 ? ' GUN' : ' GUNS');
      section.hidden = matches === 0;
      visible += matches;
    }
    updateComparison(shortlist);
    toggle.setAttribute('aria-pressed', String(savedOnly));
    count.textContent = visible + ' OF ' + total + ' WEAPONS';
    empty.hidden = visible !== 0;
    empty.textContent = savedOnly && !saved.size
      ? 'Open a weapon profile and choose ☆ Save weapon to keep it here on this browser.'
      : 'No matching weapons. Try clearing a filter.';
    const url = new URL(location.href);
    url.searchParams.delete('class');
    const filters = {q: search.value.trim(), rank: rank.value, tier: tier.value, saved: savedOnly ? '1' : ''};
    for (const [key, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(null, '', url);
  }

  for (const control of [search, tier, rank]) control.addEventListener('input', refresh);
  toggle.addEventListener('click', () => {
    savedOnly = !savedOnly;
    refresh();
  });
  document.getElementById('wp-reset').addEventListener('click', () => {
    search.value = tier.value = rank.value = '';
    savedOnly = false;
    refresh();
    search.focus();
  });
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', refresh);
  refresh();
})();

/* Builds page: search the alternate builds and filter every build by theme. */
(() => {
  'use strict';
  const input = document.getElementById('wp-abuild-search');
  const themeButtons = [...document.querySelectorAll('[data-theme-filter]')];
  if (!input && !themeButtons.length) return;
  const guns = [...document.querySelectorAll('.wp-agun')];
  const cats = [...document.querySelectorAll('.wp-acat')];
  const videoBuilds = [...document.querySelectorAll('.wp-build[data-theme]')];
  const groups = [...document.querySelectorAll('.wp-vgroup')];
  const tiles = [...document.querySelectorAll('.wp-vtile[data-theme]')];
  const count = document.getElementById('wp-abuild-count');
  const none = document.getElementById('wp-abuild-noresult');
  const defaultOpen = new Set(cats.filter(c => c.open));
  const active = new Set();
  const themeOk = themes => !active.size || (themes || '').split(' ').some(t => active.has(t));
  const run = () => {
    const words = (input?.value || '').toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const gun of guns) {
      let any = false;
      for (const build of gun.querySelectorAll('.wp-abuild')) {
        build.hidden = !themeOk(build.dataset.theme);
        if (!build.hidden) any = true;
      }
      const hit = any && words.every(word => gun.dataset.search.includes(word));
      gun.hidden = !hit;
      if (hit) shown++;
    }
    const filtering = words.length > 0 || active.size > 0;
    for (const cat of cats) {
      const visible = cat.querySelectorAll('.wp-agun:not([hidden])').length, has = visible > 0;
      cat.hidden = !has;
      const label = cat.querySelector('.wp-acat-count');
      if (label) label.textContent = visible + (visible === 1 ? ' GUN' : ' GUNS');
      cat.open = filtering ? has : defaultOpen.has(cat);
    }
    for (const card of videoBuilds) card.hidden = !themeOk(card.dataset.theme);
    for (const group of groups) group.hidden = !group.querySelector('.wp-build:not([hidden])');
    for (const tile of tiles) tile.hidden = !themeOk(tile.dataset.theme);
    if (count) count.textContent = shown + (shown === 1 ? ' GUN' : ' GUNS');
    if (none) none.hidden = shown > 0;
  };
  for (const button of themeButtons) {
    button.addEventListener('click', () => {
      const theme = button.dataset.themeFilter;
      if (active.has(theme)) active.delete(theme); else active.add(theme);
      button.setAttribute('aria-pressed', String(active.has(theme)));
      run();
    });
  }
  input?.addEventListener('input', run);
  run();
})();

/* Rank planner: best unlocked guns per class and the next unlocks. */
(() => {
  'use strict';
  const input = document.getElementById('wp-rank-input');
  if (!input) return;
  const slider = document.getElementById('wp-rank-slider');
  const summary = document.getElementById('wp-rank-summary');
  const max = Number(input.max) || 0;
  const PER_CLASS = 5, NEXT = 5, key = 'cm.rank.v1';
  const read = () => {
    const fromUrl = new URLSearchParams(location.search).get('rank');
    let stored = null;
    try { stored = localStorage.getItem(key); } catch {}
    const n = Number(fromUrl ?? stored ?? 0);
    return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), max) : 0;
  };
  const run = rank => {
    input.value = slider.value = rank;
    let unlocked = 0;
    for (const section of document.querySelectorAll('.wp-rank-class')) {
      const cards = [...section.querySelectorAll('.wp-rank-card')];
      const have = cards.filter(c => Number(c.dataset.rank) <= rank);
      unlocked += have.length;
      cards.forEach(c => { c.hidden = !have.slice(0, PER_CLASS).includes(c); });
      section.querySelector('.wp-rank-count').textContent = have.length + ' UNLOCKED';
      section.querySelector('.wp-rank-none').hidden = have.length > 0;
    }
    const next = [...document.querySelectorAll('.wp-rank-next .wp-rank-card')];
    const coming = next.filter(c => Number(c.dataset.rank) > rank).slice(0, NEXT);
    next.forEach(c => { c.hidden = !coming.includes(c); });
    document.getElementById('wp-next-none').hidden = coming.length > 0;
    summary.textContent = unlocked + ' GUNS UNLOCKED';
    try { localStorage.setItem(key, String(rank)); } catch {}
    const url = new URL(location.href);
    url.searchParams.set('rank', rank);
    history.replaceState(null, '', url);
  };
  const clamp = v => Math.min(Math.max(Math.round(Number(v) || 0), 0), max);
  input.addEventListener('input', () => run(clamp(input.value)));
  slider.addEventListener('input', () => run(clamp(slider.value)));
  run(read());
})();

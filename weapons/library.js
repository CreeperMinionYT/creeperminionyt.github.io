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

/* Builds page: filter the community builds by gun, class or attachment. */
(() => {
  'use strict';
  const input = document.getElementById('wp-cbuild-search');
  if (!input) return;
  const cards = [...document.querySelectorAll('.wp-cbuild')];
  const groups = [...document.querySelectorAll('.wp-cbuild-group')];
  const titles = [...document.querySelectorAll('.wp-cbuild-slot-title')];
  const count = document.getElementById('wp-cbuild-count');
  const none = document.getElementById('wp-cbuild-noresult');
  const run = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const card of cards) {
      const hit = words.every(word => card.dataset.search.includes(word));
      card.hidden = !hit;
      if (hit) shown++;
    }
    for (const group of groups) group.hidden = !group.querySelector('.wp-cbuild:not([hidden])');
    for (const title of titles) {
      let next = title.nextElementSibling, any = false;
      while (next && !next.matches('.wp-cbuild-slot-title, .wp-library-noresult')) {
        if (next.matches('.wp-cbuild-group') && !next.hidden) any = true;
        next = next.nextElementSibling;
      }
      title.hidden = !any;
    }
    count.textContent = shown + (shown === 1 ? ' BUILD' : ' BUILDS');
    none.hidden = shown > 0;
  };
  input.addEventListener('input', run);
  run();
})();

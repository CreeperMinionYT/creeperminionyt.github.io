/* CreeperMinion channel videos on gun pages and the Videos page.
   Reads /content/latest-videos.json, which the "Refresh CreeperMinion videos" workflow keeps current.
   A video belongs to a gun when its title names the gun (AK47 Build -> ak47, Automag III -> automagiii). */
(() => {
  'use strict';
  const CHANNEL = 'https://www.youtube.com/@creeper_minion';
  const SUBSCRIBE = CHANNEL + '?sub_confirmation=1';
  const validId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v);
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const compact = s => norm(s).replace(/[^a-z0-9]+/g, '');

  // Every run of 1 to 4 words in the title, joined, so "Automag III" and "AK47" both match their IDs.
  function titleKeys(title) {
    const words = norm(title).split(/[^a-z0-9]+/).filter(Boolean);
    const keys = new Set();
    for (let i = 0; i < words.length; i++) {
      let joined = '';
      for (let n = 0; n < 4 && i + n < words.length; n++) keys.add(joined += words[i + n]);
    }
    return keys;
  }

  function allVideos(data) {
    const out = new Map();
    const add = (v, type) => {
      if (v && validId(v.id) && v.title && !out.has(v.id)) out.set(v.id, {id: v.id, title: String(v.title), published: v.published || '', type});
    };
    (Array.isArray(data?.uploads) ? data.uploads : []).forEach(v => add(v, 'video'));
    if (data?.featured?.type === 'video') add(data.featured, 'video');
    (Array.isArray(data?.shorts) ? data.shorts : []).forEach(v => add(v, 'short'));
    return [...out.values()];
  }

  const link = v => v.type === 'short' ? 'https://www.youtube.com/shorts/' + v.id : 'https://www.youtube.com/watch?v=' + v.id;

  function card(v) {
    const a = document.createElement('a');
    a.className = 'cm-vcard' + (v.type === 'short' ? ' cm-vcard-short' : '');
    a.href = link(v);
    a.dataset.vid = v.id;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = '';
    img.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
    img.onerror = () => img.remove();
    const art = document.createElement('span');
    art.className = 'cm-vcard-art';
    art.append(img);
    const play = document.createElement('span');
    play.className = 'cm-vcard-play';
    play.setAttribute('aria-hidden', 'true');
    play.textContent = '▶';
    art.append(play);
    const text = document.createElement('span');
    text.className = 'cm-vcard-text';
    const kind = document.createElement('small');
    kind.textContent = v.type === 'short' ? 'SHORT' : 'VIDEO';
    const title = document.createElement('strong');
    title.textContent = v.title;
    const cta = document.createElement('em');
    cta.textContent = 'WATCH ON YOUTUBE ↗';
    text.append(kind, title, cta);
    a.append(art, text);
    return a;
  }

  function subscribeCard(message) {
    const box = document.createElement('div');
    box.className = 'cm-subscribe';
    const copy = document.createElement('div');
    const kicker = document.createElement('span');
    kicker.textContent = 'CREEPERMINION ON YOUTUBE';
    const line = document.createElement('strong');
    line.textContent = message;
    copy.append(kicker, line);
    const button = document.createElement('a');
    button.href = SUBSCRIBE;
    button.target = '_blank';
    button.rel = 'noopener noreferrer';
    button.textContent = 'SUBSCRIBE ↗';
    box.append(copy, button);
    return box;
  }

  async function load() {
    try {
      const res = await fetch('/content/latest-videos.json', {cache: 'no-cache'});
      return res.ok ? await res.json() : null;
    } catch { return null; }
  }

  // Gun page: videos whose titles name this gun, then a subscribe prompt.
  async function gunPage(section) {
    const keys = new Set(String(section.dataset.match || '').split(/\s+/).filter(Boolean));
    const name = section.dataset.name || 'this gun';
    const grid = section.querySelector('.cm-vgrid');
    // Videos the page already shows as cards (from the sheet) are not added twice.
    const known = new Set([...grid.querySelectorAll('[data-vid]')].map(a => a.dataset.vid).filter(Boolean));
    const data = await load();
    const matches = allVideos(data).filter(v => !known.has(v.id) && [...titleKeys(v.title)].some(k => keys.has(k))).slice(0, 4);
    if (matches.length || known.size) {
      matches.forEach(v => grid.append(card(v)));
      section.querySelector('h2').textContent = name + ' on the channel';
    } else {
      grid.remove();
      section.querySelector('h2').textContent = 'More ' + name + ' videos are coming';
    }
    section.append(subscribeCard(matches.length || known.size ? 'New builds, tier lists and reviews every week' : 'Subscribe so you see the next ' + name + ' build first'));
    section.hidden = false;
  }

  // Videos page: every upload, newest first, with search and links to the guns each video covers.
  async function videosPage(root) {
    let guns = [];
    try { guns = JSON.parse(document.getElementById('cm-guns')?.textContent || '[]'); } catch {}
    const byKey = new Map();
    guns.forEach(([id, name, ...aliases]) => [id, compact(name), ...aliases].forEach(k => k && !byKey.has(k) && byKey.set(k, [id, name])));
    const data = await load();
    const videos = allVideos(data);
    const grid = root.querySelector('.cm-vgrid');
    const count = root.querySelector('.cm-vcount');
    const search = root.querySelector('input[type=search]');
    const items = videos.map(v => {
      const wrap = document.createElement('div');
      wrap.className = 'cm-vitem';
      wrap.append(card(v));
      const gunsHere = [...new Map([...titleKeys(v.title)].filter(k => byKey.has(k)).map(k => byKey.get(k))).entries()];
      if (gunsHere.length) {
        const chips = document.createElement('span');
        chips.className = 'cm-vguns';
        gunsHere.forEach(([id, gun]) => {
          const chip = document.createElement('a');
          chip.href = '/weapons/' + id + '/';
          chip.textContent = gun;
          chips.append(chip);
        });
        wrap.append(chips);
      }
      wrap.dataset.search = norm(v.title + ' ' + gunsHere.map(g => g[1]).join(' '));
      return wrap;
    });
    items.forEach(el => grid.append(el));
    const render = () => {
      const q = norm(search.value).trim();
      let shown = 0;
      items.forEach(el => { const on = !q || el.dataset.search.includes(q); el.hidden = !on; shown += on; });
      count.textContent = shown + (shown === 1 ? ' VIDEO' : ' VIDEOS');
    };
    search.addEventListener('input', render);
    render();
    if (!videos.length) grid.replaceWith(subscribeCard('Videos will appear here as soon as the channel feed loads'));
  }

  const section = document.getElementById('wp-channel');
  if (section) gunPage(section);
  const page = document.getElementById('cm-videos');
  if (page) videosPage(page);
})();

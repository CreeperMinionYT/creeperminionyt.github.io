/* Shared weapon information for Armory, Statistics, and Pick My Weapon.
   Reads canonical Google Sheet JSON and curated Armory video links. */
(() => {
  'use strict';
  const cleanId = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const pretty = v => v === null || v === undefined || String(v).trim() === '' ? '—' : String(v);
  const tierColors = { S: '#f36b6b', A: '#f6a45f', B: '#f5d55e', C: '#78cd89', D: '#6fb4ee', F: '#b68bf2' };
  const metrics = [
    ['Max damage','max_damage'], ['Min damage','min_damage'],
    ['Headshot','headshot_mult'], ['Range','range'],
    ['Fire rate','fire_rate'], ['Muzzle velocity','muzzle_velocity'],
    ['Magazine','magazine_size'], ['Reload','reload_speed'],
    ['Walk speed','walk_speed']
  ];
  const records = new Map();
  const armory = new Map();
  let loadPromise = null, dialog = null, activeClose = null;
  let activeAnchor = null, activeSync = false, openRequest = 0, previousFocus = null;

  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function safeImage(src) {
    if (typeof src !== 'string') return '';
    const path = src.trim();
    if (/^https:\/\//i.test(path)) return path;
    if (/^\/?assets\/[a-z0-9_./%-]+\.(png|jpg|jpeg|webp|gif)$/i.test(path) && !path.includes('..')) {
      return path.startsWith('/') ? path : '/' + path;
    }
    return '';
  }
  function safeLink(src) {
    try { const url = new URL(src); return url.protocol === 'https:' ? url.href : ''; }
    catch (_) { return ''; }
  }
  function load() {
    if (loadPromise) return loadPromise;
    const getJson = url => fetch(url, { cache:'no-cache' })
      .then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
      .catch(e => { console.warn('Weapon intel: unable to load ' + url, e); return {}; });
    loadPromise = Promise.all([
      getJson('/content/weapon-stats.json'),
      getJson('/weapons.json')
    ]).then(([stats, curated]) => {
      for (const w of stats.weapons || []) records.set(cleanId(w.id || w.weapon), w);
      for (const w of curated.weapons || []) armory.set(cleanId(w.id || w.name), w);
      return { records, armory };
    });
    return loadPromise;
  }
  function updateUrl(id) {
    const u = new URL(location.href);
    if (id) u.searchParams.set('weapon', id);
    else u.searchParams.delete('weapon');
    history.replaceState(null, '', u);
  }
  function release() {
    const callback = activeClose, sync = activeSync;
    activeClose = null; activeSync = false; activeAnchor = null;
    if (sync) updateUrl(null);
    if (callback) callback();
    if (previousFocus && previousFocus.isConnected && typeof previousFocus.focus === 'function') {
      previousFocus.focus({ preventScroll:true });
    }
    previousFocus = null;
  }
  function ensureDialog() {
    if (dialog) return dialog;
    dialog = node('dialog', 'cmwi-dialog');
    dialog.setAttribute('aria-label', 'Weapon information');
    document.body.append(dialog);
    dialog.addEventListener('close', () => { if (!dialog.open) release(); });
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
    document.addEventListener('pointerdown', e => {
      if (dialog.open && dialog.classList.contains('cmwi-floating') && !dialog.contains(e.target)) close();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && dialog.open && dialog.classList.contains('cmwi-floating')) {
        e.preventDefault(); close();
      }
    });
    window.addEventListener('resize', placeFloating);
    return dialog;
  }
  function close() {
    openRequest += 1;
    if (dialog && dialog.open) {
      dialog.close();
      release(); // Synchronous cleanup; native close event is harmless afterward.
    }
  }
  function placeFloating() {
    if (!dialog || !dialog.open || !dialog.classList.contains('cmwi-floating') || !activeAnchor) return;
    const anchor = activeAnchor.getBoundingClientRect();
    const width = dialog.offsetWidth, height = dialog.offsetHeight, gap = 14;
    const leftSpace = anchor.left - 12, rightSpace = window.innerWidth - anchor.right - 12;
    let left = rightSpace >= width + gap ? anchor.right + gap
      : leftSpace >= width + gap ? anchor.left - width - gap
      : rightSpace >= leftSpace ? anchor.right + gap : anchor.left - width - gap;
    left = Math.max(12, Math.min(left, window.innerWidth - width - 12));
    const top = Math.max(12, Math.min(anchor.top, window.innerHeight - height - 12));
    dialog.style.left = left + 'px';
    dialog.style.top = top + 'px';
  }
  function link(label, href, external) {
    const a = node('a', 'cmwi-link', label);
    a.href = href;
    if (external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  }
  function render(record, curated) {
    dialog.replaceChildren();
    const header = node('div', 'cmwi-header');
    const heading = node('div', 'cmwi-heading');
    heading.append(node('small', 'cmwi-eyebrow', 'PHANTOM FORCES / WEAPON INTEL'));
    const name = record?.weapon || curated?.name || 'Unknown weapon';
    const title = node('h2', 'cmwi-name', name);
    title.id = 'cmwi-title';
    heading.append(title);
    const closeButton = node('button', 'cmwi-close', '×');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', 'Close weapon information');
    closeButton.addEventListener('click', close);
    header.append(heading, closeButton);
    dialog.append(header);
    dialog.setAttribute('aria-labelledby', title.id);

    const intro = node('div', 'cmwi-intro');
    const image = safeImage(record?.thumbnail) || safeImage(curated?.image);
    if (image) {
      const art = node('div', 'cmwi-art');
      const img = node('img'); img.src = image; img.alt = name; img.loading = 'lazy';
      img.addEventListener('error', () => art.remove());
      art.append(img); intro.append(art);
    }
    const meta = node('div', 'cmwi-meta');
    const tier = String(record?.rating || '').trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(tierColors, tier)) {
      const badge = node('span', 'cmwi-tier', tier);
      badge.style.backgroundColor = tierColors[tier];
      badge.title = tier + ' tier'; meta.append(badge);
    }
    const details = [
      record?.slot || '', record?.class || curated?.subtitle || '',
      record?.unlock_rank === null || record?.unlock_rank === undefined || String(record.unlock_rank).trim() === ''
        ? '' : 'Rank ' + record.unlock_rank
    ].filter(Boolean).join(' · ');
    if (details) meta.append(node('span', 'cmwi-meta-text', details));
    intro.append(meta); dialog.append(intro);

    if (record) {
      const statSection = node('section', 'cmwi-section');
      statSection.append(node('h3', '', 'WEAPON STATISTICS'));
      const grid = node('div', 'cmwi-stats');
      for (const [label, key] of metrics) {
        if (record[key] === null || record[key] === undefined || String(record[key]).trim() === '') continue;
        const stat = node('div', 'cmwi-stat');
        stat.append(node('small', '', label), node('strong', '', pretty(record[key])));
        grid.append(stat);
      }
      if (grid.childElementCount) { statSection.append(grid); dialog.append(statSection); }
    }

    const notes = record?.notes && String(record.notes).trim();
    if (notes) {
      const section = node('section', 'cmwi-section');
      section.append(node('h3', '', 'NOTES'), node('p', 'cmwi-notes', notes));
      dialog.append(section);
    }

    const videos = Array.isArray(curated?.videos) ? curated.videos.filter(v => safeLink(v.url) && v.title) : [];
    if (videos.length) {
      const section = node('section', 'cmwi-section');
      section.append(node('h3', '', 'CREEPERMINION VIDEOS'));
      const list = node('div', 'cmwi-videos');
      for (const v of videos) {
        const a = link(v.title + ' ↗', safeLink(v.url), true);
        const url = new URL(v.url);
        let id = url.searchParams.get('v');
        if (!id && url.hostname.endsWith('youtu.be')) id = url.pathname.slice(1).split('/')[0];
        if (!id && (url.pathname.startsWith('/shorts/') || url.pathname.startsWith('/live/'))) id = url.pathname.split('/')[2];
        if (id && /^[a-z0-9_-]{11}$/i.test(id)) {
          const img = node('img', 'cmwi-video-thumb');
          img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'; img.alt = ''; img.loading = 'lazy';
          img.addEventListener('error', () => img.remove());
          a.prepend(img);
        }
        list.append(a);
      }
      section.append(list); dialog.append(section);
    }

    const actions = node('div', 'cmwi-actions');
    const id = cleanId(record?.id || curated?.id || name);
    if (record) actions.append(link('WEAPON PROFILE ↗', '/weapons/' + encodeURIComponent(id) + '/', false));
    const onStatisticsPage = location.pathname === '/statistics' || location.pathname.startsWith('/statistics/');
    if (record && !onStatisticsPage) actions.append(link('STATISTICS ↗', '/statistics/?weapon=' + encodeURIComponent(id), false));
    const onComparePage = location.pathname === '/compare' || location.pathname.startsWith('/compare/');
    if (record && !onComparePage) actions.append(link('COMPARE ↗', '/compare/?left=' + encodeURIComponent(id), false));
    if (curated) actions.append(link('FIND IN ARMORY ↗', '/armory/?weapon=' + encodeURIComponent(id), false));
    if (actions.childElementCount) dialog.append(actions);
  }
  async function open(id, options = {}) {
    const request = ++openRequest;
    await load();
    if (request !== openRequest) return false;
    const record = records.get(cleanId(id)) || options.row || null;
    const curated = armory.get(cleanId(id)) || options.armoryItem || null;
    if (!record && !curated) return false;
    if (dialog?.open) close();
    ensureDialog();
    activeClose = typeof options.onClose === 'function' ? options.onClose : null;
    activeSync = Boolean(options.syncUrl);
    activeAnchor = options.mode === 'floating' ? options.anchor : null;
    previousFocus = document.activeElement;
    render(record, curated);
    dialog.classList.toggle('cmwi-floating', Boolean(activeAnchor && window.innerWidth > 700));
    dialog.style.left = ''; dialog.style.top = '';
    if (dialog.classList.contains('cmwi-floating')) {
      dialog.show(); placeFloating();
    } else {
      dialog.showModal();
    }
    if (activeSync) updateUrl(cleanId(id));
    dialog.querySelector('.cmwi-close')?.focus({ preventScroll:true });
    return true;
  }
  window.CMWeaponInfo = Object.freeze({ open, close, load });
})();

/* ================================================================
   ARMORY FX — the room comes alive (see armory-fx.css)
   Reads only files the site already publishes:
     weapons.json               the guns on the wall
     content/weapon-stats.json  stats from Blake's sheet
     content/latest-videos.json latest upload on the channel
   script.js still owns hover, hit detection and the weapon panel.
   ================================================================ */
(() => {
  'use strict';
  const scene = document.getElementById('scene');
  const layer = document.getElementById('weapons-layer');
  const dimmer = document.getElementById('dimmer');
  if (!scene || !layer || !dimmer) return;

  const CHANNEL = 'https://www.youtube.com/@creeper_minion';
  const TIER = { S: '#f36b6b', A: '#f6a45f', B: '#f5d55e', C: '#78cd89', D: '#6fb4ee', F: '#b68bf2' };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const phonePortrait = () => window.matchMedia('(orientation: portrait) and (max-width: 700px)').matches;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const cleanId = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const youtubeId = id => (/^[A-Za-z0-9_-]{11}$/.test(String(id || '')) ? id : null);
  const safePath = s => (typeof s === 'string' && /^\/[A-Za-z0-9_./-]+$/.test(s) && !s.includes('..') ? s : null);

  // ---------- build the layers ----------
  const wall = el('div'); wall.id = 'fx-wall';
  const light = el('div'); light.id = 'fx-light'; light.setAttribute('aria-hidden', 'true');
  const sheen = el('div'); sheen.id = 'fx-sheen'; sheen.setAttribute('aria-hidden', 'true');
  const intro = el('div'); intro.id = 'fx-intro'; intro.setAttribute('aria-hidden', 'true');

  // Neon sign: the channel name, linking to a subscribe prompt.
  const neon = el('a', 'fx-neon');
  neon.href = CHANNEL + '?sub_confirmation=1';
  neon.target = '_blank'; neon.rel = 'noopener noreferrer';
  neon.setAttribute('aria-label', 'Subscribe to CreeperMinion on YouTube');
  neon.append(el('span', '', 'CREEPERMINION'), el('small', '', 'ARMORY'), el('span', 'fx-neon-cta', '▶ SUBSCRIBE ON YOUTUBE'));

  // Door: swings open into the Weapon Library.
  const door = el('a', 'fx-door');
  door.href = '/weapons/';
  door.setAttribute('aria-label', 'Open the door to the Weapon Library');
  const gap = el('span', 'fx-door-gap');
  const leaf = el('span', 'fx-door-leaf');
  const leafImg = el('img'); leafImg.src = 'assets/resources/armory-door.webp'; leafImg.alt = ''; leafImg.draggable = false;
  leafImg.style.cssText = 'display:block;width:100%;height:100%';
  leaf.append(leafImg, el('span', 'fx-door-knob'));
  door.append(gap, leaf);
  const corner = el('img', 'fx-bench-corner'); corner.src = 'assets/resources/armory-bench-corner.webp'; corner.alt = ''; corner.draggable = false;
  const spill = el('div', 'fx-door-spill');
  const sign = el('div', 'fx-door-sign'); sign.setAttribute('aria-hidden', 'true');
  const signCount = el('small', '', 'EVERY GUN');
  sign.append(el('span', '', 'LIBRARY'), signCount);
  door.addEventListener('click', event => {
    event.stopPropagation();
    if (reduced || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    door.classList.add('open');
    setTimeout(() => { window.location.href = door.href; }, 420);
  });

  // Holograms on the two glass panels of the bench.
  function holo(side, label, status) {
    const box = el('div', 'fx-holo ' + side);
    const screen = el('div', 'fx-holo-screen');
    const head = el('div', 'fx-holo-head');
    head.append(el('span', '', label));
    if (status) head.append(el('i', '', status));
    screen.append(head);
    box.append(el('div', 'fx-holo-beam'), screen);
    return { box, screen, head };
  }
  const videoHolo = holo('left', 'LATEST UPLOAD', 'LIVE');
  const dropHolo = holo('right', 'SUPPLY DROP', '');

  wall.append(neon, sign, door, spill, corner, videoHolo.box, dropHolo.box);
  dimmer.before(wall);
  layer.after(light, sheen);
  scene.append(intro);
  // Nothing on the room's own layer should open or close a gun.
  wall.addEventListener('click', event => event.stopPropagation());

  // Phone cards under the gun list.
  const guide = document.getElementById('armory-guide');
  const cards = el('div', 'fx-cards');
  guide?.querySelector('.armory-all')?.before(cards);

  // ---------- data ----------
  const getJson = url => fetch(url, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject(new Error(url + ' ' + r.status))));
  const statsReady = getJson('content/weapon-stats.json').then(d => d.weapons || []).catch(() => []);
  const wallReady = getJson('weapons.json').then(d => d.weapons || []).catch(() => []);
  const videosReady = getJson('content/latest-videos.json').catch(() => null);

  // ---------- latest upload ----------
  videosReady.then(data => {
    const v = data?.uploads?.find(u => youtubeId(u.id)) || (youtubeId(data?.featured?.id) ? data.featured : null);
    const url = v ? 'https://www.youtube.com/watch?v=' + v.id : CHANNEL + '/videos';
    const title = v?.title ? String(v.title) : 'New videos every week';
    const thumb = v ? 'https://i.ytimg.com/vi/' + v.id + '/mqdefault.jpg' : null;
    const make = (cls) => {
      const a = el('a', cls);
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', 'Watch the latest CreeperMinion video: ' + title);
      if (thumb) {
        const img = el('img'); img.src = thumb; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
        a.append(img);
      } else a.append(el('span'));
      return a;
    };
    const body = make('fx-holo-body');
    const text = el('span', 'fx-holo-text');
    text.append(el('span', 'fx-holo-title', title), el('span', 'fx-holo-sub', 'Watch on YouTube ↗'));
    body.append(text);
    videoHolo.screen.append(body);

    const card = make('fx-card');
    const t = el('span');
    t.append(el('small', '', 'LATEST UPLOAD'), el('strong', '', title), el('em', '', 'Watch on YouTube ↗'));
    card.append(t);
    cards.prepend(card);
  });

  // ---------- supply drop: a random gun from the sheet ----------
  statsReady.then(stats => {
    const pool = stats.filter(w => w.id && w.weapon && safePath(w.thumbnail));
    signCount.textContent = stats.length ? stats.length + ' GUNS' : 'EVERY GUN';
    if (!pool.length) { dropHolo.box.remove(); return; }

    const views = [];
    function view(root, kind, rollHome) {
      const card = kind === 'card';
      const body = el('button', card ? 'fx-card-body' : 'fx-holo-body');
      body.type = 'button';
      const img = el('img'); img.alt = ''; img.draggable = false;
      const text = el('span', card ? '' : 'fx-holo-text');
      if (card) text.append(el('small', '', 'SUPPLY DROP'));
      const title = el(card ? 'strong' : 'span', card ? '' : 'fx-holo-title');
      const sub = el(card ? 'em' : 'span', card ? '' : 'fx-holo-sub');
      text.append(title, sub);
      body.append(img, text);
      const roll = el('button', 'fx-roll', '⟳ ROLL');
      roll.type = 'button';
      roll.setAttribute('aria-label', 'Roll a new random gun');
      roll.addEventListener('click', event => { event.stopPropagation(); spin(); });
      let box;
      if (card) {
        box = el('div', 'fx-card gun');
        box.append(body, roll);
        root.append(box);
      } else {
        box = dropHolo.box;
        root.append(body);
        rollHome.append(roll);
      }
      const v = { body, img, title, sub, box, gun: null };
      body.addEventListener('click', event => {
        event.stopPropagation();
        if (v.gun && window.CMWeaponInfo) window.CMWeaponInfo.open(v.gun.id, { mode: 'modal' });
        else if (v.gun) window.location.href = '/weapons/' + encodeURIComponent(cleanId(v.gun.id)) + '/';
      });
      views.push(v);
      return v;
    }
    view(dropHolo.screen, 'holo', dropHolo.head);
    view(cards, 'card');

    function paint(gun, final) {
      for (const v of views) {
        v.gun = gun;
        v.title.replaceChildren();
        const tier = String(gun.rating || '').toUpperCase();
        if (final && TIER[tier]) {
          const badge = el('span', 'fx-tier', tier); badge.style.background = TIER[tier];
          v.title.append(badge);
        }
        v.title.append(document.createTextNode(gun.weapon));
        const rank = gun.unlock_rank === null || gun.unlock_rank === undefined || gun.unlock_rank === '' ? '' : ' · Rank ' + gun.unlock_rank;
        v.sub.textContent = final ? (gun.class || gun.slot || '') + rank : 'Searching the crate…';
        if (final) { v.img.src = safePath(gun.thumbnail); v.body.setAttribute('aria-label', 'Supply drop: ' + gun.weapon + '. Open its stats.'); }
        v.box.classList.toggle('rolling', !final);
      }
    }
    let last = null;
    const pick = () => {
      let g;
      do { g = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && g === last);
      return g;
    };
    let spinning = false;
    function spin() {
      if (spinning) return;
      const final = pick();
      last = final;
      if (reduced) { paint(final, true); return; }
      spinning = true;
      let step = 0;
      const steps = 13;
      const tick = () => {
        if (step >= steps) { paint(final, true); spinning = false; return; }
        paint(pick(), false);
        step++;
        setTimeout(tick, 45 + step * step * 2.6);
      };
      tick();
    }
    const first = pick(); last = first; paint(first, true);
  });

  // ---------- stat tag on hover ----------
  const hud = el('div', 'fx-hud'); hud.setAttribute('aria-hidden', 'true');
  document.body.append(hud);
  let pointer = { x: 0, y: 0 };
  let hudFor = null;
  const BARS = [['DAMAGE', 'max_damage'], ['FIRE RATE', 'fire_rate'], ['RANGE', 'range'], ['VELOCITY', 'muzzle_velocity']];

  Promise.all([statsReady, wallReady]).then(([stats, wallGuns]) => {
    const byId = new Map(stats.map(w => [cleanId(w.id), w]));
    const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : null; };
    // Each stat is ranked against every gun in the same slot (primary or secondary).
    const rank = (gun, key) => {
      const mine = num(gun[key]);
      if (mine === null) return null;
      const peers = stats.filter(w => w.slot === gun.slot).map(w => num(w[key])).filter(n => n !== null);
      if (peers.length < 2) return null;
      return peers.filter(n => n <= mine).length / peers.length;
    };

    function fill(button) {
      const index = Array.prototype.indexOf.call(layer.children, button);
      const wallGun = wallGuns[index];
      const gun = wallGun && byId.get(cleanId(wallGun.id));
      if (!gun) return false;
      hud.replaceChildren();
      hud.append(el('div', 'fx-hud-eyebrow', 'WEAPON INTEL'), el('div', 'fx-hud-name', gun.weapon));
      const meta = el('div', 'fx-hud-meta');
      const tier = String(gun.rating || '').toUpperCase();
      if (TIER[tier]) { const b = el('span', 'fx-tier', tier); b.style.background = TIER[tier]; meta.append(b); }
      const rankText = gun.unlock_rank === null || gun.unlock_rank === undefined || gun.unlock_rank === '' ? '' : ' · Rank ' + gun.unlock_rank;
      meta.append(document.createTextNode((gun.class || '') + rankText));
      hud.append(meta);
      const bars = [];
      for (const [label, key] of BARS) {
        const value = gun[key];
        if (value === null || value === undefined || String(value).trim() === '') continue;
        const row = el('div', 'fx-hud-bar');
        const track = el('div', 'fx-hud-track');
        const fillBar = el('span');
        track.append(fillBar);
        row.append(el('span', '', label), track, el('b', '', String(value)));
        hud.append(row);
        bars.push([fillBar, rank(gun, key)]);
      }
      hud.append(el('div', 'fx-hud-foot', (finePointer ? 'CLICK' : 'TAP') + ' FOR FULL INTEL  ▸'));
      requestAnimationFrame(() => requestAnimationFrame(() => {
        for (const [bar, share] of bars) bar.style.width = share === null ? '0' : Math.max(6, Math.round(share * 100)) + '%';
      }));
      return true;
    }

    const anyDialogOpen = () => Boolean(document.querySelector('.cmwi-dialog[open]')) || !document.getElementById('panel')?.hidden;
    function syncHud() {
      const lit = scene.classList.contains('is-active') ? layer.querySelector('.weapon.lit') : null;
      const show = lit && finePointer && !phonePortrait() && !anyDialogOpen();
      if (!show) { hud.classList.remove('show'); hudFor = null; return; }
      if (hudFor !== lit) { if (!fill(lit)) { hud.classList.remove('show'); return; } hudFor = lit; }
      placeHud();
      hud.classList.add('show');
    }
    new MutationObserver(syncHud).observe(layer, { subtree: true, attributes: true, attributeFilter: ['class'] });
    new MutationObserver(syncHud).observe(scene, { attributes: true, attributeFilter: ['class'] });
    // The weapon panel is a <dialog> added to the page; hide the tag while it is open.
    new MutationObserver(syncHud).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden'] });
  });

  function placeHud() {
    const w = hud.offsetWidth || 250, h = hud.offsetHeight || 170;
    let x = pointer.x + 22, y = pointer.y + 18;
    if (x + w > window.innerWidth - 10) x = pointer.x - w - 22;
    if (y + h > window.innerHeight - 10) y = pointer.y - h - 14;
    hud.style.transform = `translate3d(${Math.max(10, x)}px, ${Math.max(10, y)}px, 0)`;
  }

  // ---------- depth, moving light and shadows ----------
  let target = { x: 0.5, y: 0.42 }, current = { x: 0.5, y: 0.42 };
  let lastMove = 0, frame = 0, running = false;
  function shadows() {
    const r = scene.getBoundingClientRect();
    if (!r.width) return;
    const lx = r.left + current.x * r.width, ly = r.top + current.y * r.height;
    for (const b of layer.children) {
      const g = b.getBoundingClientRect();
      const dx = (g.left + g.width / 2 - lx) / r.width, dy = (g.top + g.height / 2 - ly) / r.height;
      // Light comes from the front and above, so shadows always fall a little down.
      b.style.setProperty('--sx', (dx * 14).toFixed(2));
      b.style.setProperty('--sy', (5 + Math.max(-3, dy * 12)).toFixed(2));
    }
  }
  function loop(now) {
    frame = 0;
    if (document.hidden) { running = false; return; }
    if (finePointer && now - lastMove > 3500) {
      // Idle: let the light drift slowly across the wall.
      const t = now / 1000;
      target = { x: 0.5 + Math.sin(t * 0.23) * 0.28, y: 0.4 + Math.sin(t * 0.37) * 0.09 };
    }
    current.x += (target.x - current.x) * 0.08;
    current.y += (target.y - current.y) * 0.08;
    scene.style.setProperty('--lx', (current.x * 100).toFixed(2) + '%');
    scene.style.setProperty('--ly', (current.y * 100).toFixed(2) + '%');
    if (finePointer) {
      scene.style.setProperty('--px', ((current.x - 0.5) * 2).toFixed(3));
      scene.style.setProperty('--py', ((current.y - 0.5) * 2).toFixed(3));
    }
    shadows();
    frame = requestAnimationFrame(loop);
  }
  function startLoop() { if (!running && !reduced && !phonePortrait()) { running = true; frame = requestAnimationFrame(loop); } }
  if (!reduced) {
    window.addEventListener('pointermove', event => {
      pointer = { x: event.clientX, y: event.clientY };
      if (hud.classList.contains('show')) placeHud();
      if (event.pointerType === 'touch') return;
      const r = scene.getBoundingClientRect();
      if (!r.width) return;
      target = {
        x: Math.min(1, Math.max(0, (event.clientX - r.left) / r.width)),
        y: Math.min(1, Math.max(0, (event.clientY - r.top) / r.height))
      };
      lastMove = performance.now();
      startLoop();
    }, { passive: true });
    document.addEventListener('visibilitychange', startLoop);
    window.addEventListener('resize', startLoop);
    if (finePointer) startLoop(); else shadows();
  } else {
    window.addEventListener('pointermove', event => {
      pointer = { x: event.clientX, y: event.clientY };
      if (hud.classList.contains('show')) placeHud();
    }, { passive: true });
  }

  // ---------- lights on, once per visit ----------
  let firstVisit = true;
  try { firstVisit = !sessionStorage.getItem('cm-armory-lights'); sessionStorage.setItem('cm-armory-lights', '1'); }
  catch { /* Private mode: play every visit. */ }
  const deepLink = new URLSearchParams(window.location.search).has('weapon');
  if (!reduced) {
    if (firstVisit && !deepLink) {
      neon.classList.add('off');
      intro.classList.add('run');
      setTimeout(() => { neon.classList.remove('off'); neon.classList.add('flick'); }, 950);
      setTimeout(() => neon.classList.remove('flick'), 2200);
      setTimeout(() => {
        for (const h of [videoHolo.box, dropHolo.box]) h.classList.add('boot');
      }, 1000);
      setTimeout(() => sheen.classList.add('run'), 1250);
    }
    // A glint runs across the wall now and then.
    setInterval(() => {
      if (document.hidden || scene.classList.contains('is-active')) return;
      sheen.classList.remove('run'); void sheen.offsetWidth; sheen.classList.add('run');
    }, 14000);
  }
})();

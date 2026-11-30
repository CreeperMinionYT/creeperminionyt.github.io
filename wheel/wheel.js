/* CreeperMinion Weapon Roulette — no dependencies, uses the canonical JSON. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const rankInput = $('player-rank');
  const filterGroups = $('filter-groups');
  const feedback = $('roulette-feedback');
  const eligibleCount = $('eligible-count');
  const ticketLabel = $('tickets-label');
  const canvas = $('wheel-canvas');
  const ctx = canvas.getContext('2d');
  const disc = $('wheel-disc');
  const frame = $('wheel-frame');
  const spin = $('spin-button');
  const tierColors = {S:'#ff6871', A:'#ffac5f', B:'#f1d56c', C:'#84d395', D:'#7bc4f3', F:'#b891f5'};
  const colors = ['#8b52b5','#3376a0','#2a9e88','#cf754c','#6b68ad','#b09a45','#267d8b','#ba4c76','#658c52','#a45858','#406fbc','#888fa5'];
  const safeId = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const key = w => `${w.slot}\u0001${w.class}`;
  const unlockAll = $('unlock-all');
  const wheelSize = $('roulette-wheel-size');
  const fairness = $('roulette-fairness');
  const wheelCountCaption = $('wheel-count-caption');
  const instantSpin = $('instant-spin');
  const historyPanel = $('roulette-history');
  const historyList = $('roulette-history-list');
  const historyClear = $('clear-spin-history');
  const HISTORY_KEY = 'cm-wheel-history-v1';
  const HISTORY_LIMIT = 9;
  let openPopupTimer = null;
  let weapons = [], classes = [], selected = new Set(), candidates = [], tickets = [];
  let angle = 0, spinning = false, filterInputs = [], finishTimer = null;
  let selectedWinner = null;
  let historyIds = [];

  function persist() {
    try { localStorage.setItem('cm-wheel-prefs-v1', JSON.stringify({rank: rankInput.value, selected: [...selected], includeAll: unlockAll.checked, size: wheelSize.value, sizePreferenceVersion:2, instant: instantSpin.checked})); } catch (_) { /* private mode */ }
  }
  function stored() {
    try { return JSON.parse(localStorage.getItem('cm-wheel-prefs-v1') || 'null'); } catch (_) { return null; }
  }
  function getRank() {
    const raw = rankInput.value.trim();
    const n = Number(raw);
    return raw !== '' && Number.isSafeInteger(n) && n >= 0 && n <= 9999 ? n : null;
  }
  function knownRank(w) {
    // Never interpret null, blank, or nonnumeric unlock ranks as 0.
    if (w.unlock_rank === null || w.unlock_rank === undefined || String(w.unlock_rank).trim() === '') return null;
    const n = Number(w.unlock_rank);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }
  function chooseSubset(items, count) {
    const pool = [...items];
    // Partial Fisher–Yates shuffle: each gun is equally likely to enter the wheel.
    for (let i = 0; i < Math.min(count, pool.length); i++) {
      const j = i + Math.floor(Math.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }
  function categoryColor(w) {
    const i = classes.findIndex(c => c.key === key(w));
    return colors[(i < 0 ? 0 : i) % colors.length];
  }
  function setMessage(text, isError=false) {
    feedback.textContent = text;
    feedback.classList.toggle('is-error', isError);
  }
  function createFilterUI() {
    filterGroups.replaceChildren(); filterInputs = [];
    const slots = [...new Set(classes.map(c => c.slot))];
    for (const slot of slots) {
      const group = document.createElement('section'); group.className = 'roulette-filter-group';
      const heading = document.createElement('div'); heading.className = 'roulette-filter-heading';
      const title = document.createElement('strong'); title.textContent = slot;
      const controls = document.createElement('div'); controls.className = 'roulette-group-buttons';
      for (const [label, checked] of [['ALL', true], ['NONE', false]]) {
        const button = document.createElement('button'); button.type='button'; button.textContent=label;
        button.addEventListener('click', () => {
          if (spinning) return;
          for (const item of filterInputs.filter(item => item.entry.slot === slot)) {
            item.input.checked=checked;
            if (checked) selected.add(item.entry.key); else selected.delete(item.entry.key);
          }
          updatePool(); persist();
        });
        controls.append(button);
      }
      heading.append(title, controls); group.append(heading);
      for (const entry of classes.filter(c => c.slot === slot)) {
        const label = document.createElement('label'); label.className='roulette-filter-item';
        const input = document.createElement('input'); input.type='checkbox'; input.checked=selected.has(entry.key);
        input.setAttribute('aria-label', `${entry.slot} ${entry.name}`);
        const name = document.createElement('span'); name.textContent=entry.name;
        const number = document.createElement('small'); number.textContent='—';
        input.addEventListener('change', () => {
          if (input.checked) selected.add(entry.key); else selected.delete(entry.key);
          updatePool(); persist();
        });
        label.append(input,name,number); group.append(label);
        filterInputs.push({entry,input,number});
      }
      filterGroups.append(group);
    }
  }
  function updatePool() {
    if (spinning) return;
    const rank = getRank(), all = unlockAll.checked;
    const byRank = all ? weapons : rank === null ? []
      : weapons.filter(w => w.unlock !== null && w.unlock <= rank);
    const classCounts = new Map();
    for (const w of byRank) classCounts.set(key(w), (classCounts.get(key(w)) || 0) + 1);
    for (const item of filterInputs) item.number.textContent = classCounts.get(item.entry.key) || 0;
    candidates = byRank.filter(w => selected.has(key(w)));
    eligibleCount.textContent = !all && rank === null ? '—' : String(candidates.length);

    const limit = wheelSize.value === 'all' ? candidates.length : Number(wheelSize.value);
    tickets = chooseSubset(candidates, Math.min(candidates.length, limit));
    angle = 0;
    disc.style.transition = 'none';
    disc.style.transform = 'rotate(0deg)';
    drawWheel();

    const visible = tickets.length;
    ticketLabel.textContent = visible ? visible + ' GUNS ON WHEEL' : 'NO GUNS';
    wheelCountCaption.textContent = candidates.length
      ? (wheelSize.value === 'all' ? 'Every one of your ' + visible + ' eligible guns is on the wheel.'
        : 'Showing ' + visible + ' of ' + candidates.length + ' eligible guns on the wheel.')
      : 'Select categories and a rank to build your wheel.';
    spin.disabled = !visible;
    if (!all && rank === null) setMessage('Enter a valid player rank, or include all weapons.',true);
    else if (!selected.size) setMessage('Select at least one weapon class.',true);
    else if (!visible) setMessage('No eligible weapons for these filters.',true);
    else setMessage(candidates.length + (all ? ' weapons' : ' unlocked weapons') + ' in your selected classes.');
    fairness.textContent = candidates.length > visible
      ? 'Each spin displays ' + visible + ' random guns · Every eligible gun has equal odds'
      : 'All ' + visible + ' eligible guns are visible on this wheel · Equal odds for every gun';
    if (!selectedWinner) hideResult();
    spin.querySelector('span').textContent = 'SPIN';
    spin.querySelector('small').textContent = 'THE WHEEL';
  }
  function drawWheel() {
    const size = canvas.width, cx = size / 2, cy = size / 2;
    const r = size / 2 - 12, n = tickets.length;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(cx, cy);

    if (!n) {
      const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      fill.addColorStop(0, '#172944');
      fill.addColorStop(.85, '#263b5d');
      fill.addColorStop(1, '#111c30');
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#829fbf'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, r - 25, 0, 2 * Math.PI); ctx.stroke();
      ctx.font = '900 43px Arial';
      ctx.textAlign = 'center'; ctx.fillStyle = '#d0dff1';
      ctx.fillText('CHOOSE YOUR WEAPONS', 0, -r * .32);
      ctx.restore();
      return;
    }

    // Draw one separate option for every eligible gun, including ALL mode.
    const step = 2 * Math.PI / n;
    const crowded = n > 60;
    for (let i = 0; i < n; i++) {
      const w = tickets[i];
      const start = -Math.PI / 2 + i * step;
      const end = start + step;
      const mid = (start + end) / 2;
      const tint = categoryColor(w);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, end);
      ctx.closePath();
      ctx.fillStyle = tint; ctx.fill();
      ctx.fillStyle = i % 2 ? 'rgba(3,8,21,.34)' : 'rgba(4,13,27,.19)';
      ctx.fill();
      ctx.lineWidth = crowded ? 2.0 : n > 32 ? 2.6 : 4;
      ctx.strokeStyle = crowded ? 'rgba(239,247,255,.65)' : 'rgba(232,244,255,.53)';
      ctx.stroke();

      // Outer rim separators make individual options visible on crowded wheels.
      if (crowded) {
        const inner = r * .93;
        ctx.beginPath();
        ctx.moveTo(Math.cos(start) * inner, Math.sin(start) * inner);
        ctx.lineTo(Math.cos(start) * r, Math.sin(start) * r);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = 'rgba(255,255,255,.82)';
        ctx.stroke();
      }

      // Every option has its real gun name. Font scales to fit crowded wheels.
      const nameRadius = crowded ? r * .79 : n > 32 ? r * .70 : r * .62;
      const arcSpace = (2 * Math.PI * nameRadius) / n;
      const fontSize = Math.max(7, Math.min(49, arcSpace * (crowded ? .68 : .64)));
      ctx.save();
      ctx.rotate(mid);
      ctx.translate(nameRadius, 0);
      if (Math.cos(mid) < 0) ctx.rotate(Math.PI);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 ' + fontSize.toFixed(1) + 'px Arial, sans-serif';
      const label = w.weapon;
      const width = ctx.measureText(label).width;
      const space = crowded ? r * .37 : r * .56;
      if (width > space) ctx.scale(space / width, 1);
      ctx.shadowColor = '#050b1c';
      ctx.shadowBlur = crowded ? 1 : 6;
      ctx.lineWidth = crowded ? 1.5 : 6;
      ctx.strokeStyle = 'rgba(0,0,0,.79)';
      ctx.strokeText(label, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, 0, 0);
      ctx.restore();

    }
    const finish = ctx.createRadialGradient(0, 0, r * .33, 0, 0, r);
    finish.addColorStop(0, 'rgba(6,13,30,.65)');
    finish.addColorStop(.55, 'rgba(2,8,19,.05)');
    finish.addColorStop(1, 'rgba(5,10,23,.30)');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.fillStyle = finish; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r - 13, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(240,247,255,.66)';
    ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();
  }
  function loadHistory() {
    try {
      const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(value)
        ? value.filter(id => typeof id === 'string').slice(0, HISTORY_LIMIT)
        : [];
    } catch (_) { return []; }
  }
  function saveHistory() {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyIds)); }
    catch (_) { /* Still usable if storage is unavailable. */ }
  }
  function imageForWeapon(w, parent) {
    const source = w.thumbnail;
    if (typeof source !== 'string' || !(/^https:\/\/|^\/?assets\//i.test(source))) return;
    const img = document.createElement('img');
    img.src = source.startsWith('assets/') ? '/' + source : source;
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', () => img.remove());
    parent.append(img);
  }
  function renderHistory() {
    historyList.replaceChildren();
    const previous = historyIds.slice(1)
      .map(id => weapons.find(w => w.id === id))
      .filter(Boolean);
    historyPanel.hidden = previous.length === 0;
    for (let i = 0; i < previous.length; i++) {
      const w = previous[i];
      const item = document.createElement('li');
      item.className = 'roulette-history-entry';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'roulette-history-button';
      button.setAttribute('aria-label', 'Open details for previous spin: ' + w.weapon);
      const ordinal = document.createElement('span');
      ordinal.className = 'roulette-history-number';
      ordinal.textContent = String(i + 2).padStart(2, '0');
      const art = document.createElement('span');
      art.className = 'roulette-history-art';
      imageForWeapon(w, art);
      const info = document.createElement('span');
      info.className = 'roulette-history-info';
      const name = document.createElement('strong');
      name.textContent = w.weapon;
      const details = document.createElement('small');
      details.textContent = w.class + ' · ' + w.slot;
      info.append(name, details);
      button.append(ordinal, art, info);
      const tier = String(w.rating || '').toUpperCase();
      if (tierColors[tier]) {
        const badge = document.createElement('span');
        badge.className = 'roulette-tier roulette-history-tier';
        badge.style.backgroundColor = tierColors[tier];
        badge.textContent = tier;
        button.append(badge);
      }
      button.addEventListener('click', () => {
        if (spinning) return;
        if (openPopupTimer) { clearTimeout(openPopupTimer); openPopupTimer = null; }
        window.CMWeaponInfo?.open(w.id, {row:w});
      });
      item.append(button);
      historyList.append(item);
    }
  }
  function recordSpin(w) {
    historyIds.unshift(w.id);
    historyIds = historyIds.slice(0, HISTORY_LIMIT);
    saveHistory();
    renderHistory();
  }

  function hideResult(){ selectedWinner=null; $('result-placeholder').hidden=false; $('result-active').hidden=true; }
  function showResult(w, {restore = false, instant = false} = {}) {
    selectedWinner = w;
    $('result-weapon-open').setAttribute('aria-label', 'Open details for ' + w.weapon);
    $('result-placeholder').hidden = true;
    $('result-active').hidden = false;
    $('result-name').textContent = w.weapon;
    const meta = $('result-meta');
    meta.replaceChildren();
    const tier = String(w.rating || '').toUpperCase();
    if (tierColors[tier]) {
      const badge = document.createElement('span');
      badge.className = 'roulette-tier';
      badge.style.backgroundColor = tierColors[tier];
      badge.textContent = tier;
      badge.title = tier + ' tier';
      meta.append(badge);
    }
    const other = document.createElement('span');
    other.textContent = w.class + ' · ' + w.slot + ' · Unlock ' + (w.unlock === null ? 'unknown' : w.unlock);
    meta.append(other);
    $('result-link').href = '/statistics/?weapon=' + encodeURIComponent(w.id);
    $('result-profile-link').href = '/weapons/' + encodeURIComponent(w.id) + '/';
    const art = $('result-art');
    art.replaceChildren();
    imageForWeapon(w, art);
    if (restore) return;
    recordSpin(w);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && !instant) celebrate();
    if (window.CMWeaponInfo) {
      if (openPopupTimer) clearTimeout(openPopupTimer);
      openPopupTimer = setTimeout(() => {
        openPopupTimer = null;
        window.CMWeaponInfo.open(w.id, {row:w});
      }, instant || reduced ? 0 : 1100);
    }
  }
  function celebrate() {
    const box=$('confetti'); box.replaceChildren();
    const rect=frame.getBoundingClientRect();
    const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    const palette=['#bb73ff','#ffda6c','#75e1f3','#ff799a','#86e2ab','#fff'];
    for(let i=0;i<130;i++){
      const piece=document.createElement('span');
      piece.className='roulette-spark';
      const direction=Math.random()*Math.PI*2;
      const reach=180+Math.random()*Math.max(innerWidth,innerHeight)*.7;
      piece.style.left=cx+'px';piece.style.top=cy+'px';
      piece.style.setProperty('--sx',Math.cos(direction)*reach+'px');
      piece.style.setProperty('--sy',(Math.sin(direction)*reach+Math.random()*200)+'px');
      piece.style.setProperty('--turn',(360+Math.random()*800)+'deg');
      piece.style.setProperty('--spark',palette[i%palette.length]);
      piece.style.setProperty('--duration',(1.15+Math.random()*.8)+'s');
      piece.style.animationDelay=Math.random()*.13+'s';
      box.append(piece);
    }
    setTimeout(()=>box.replaceChildren(),2400);
  }
  function setSpinning(value) {
    spinning=value;spin.disabled=value || !tickets.length;
    rankInput.disabled=value || unlockAll.checked;
    unlockAll.disabled=value;
    wheelSize.disabled=value;
    instantSpin.disabled=value;
    historyClear.disabled=value;
    filterInputs.forEach(x=>x.input.disabled=value);
    $('select-all').disabled=value;$('select-none').disabled=value;
    frame.classList.toggle('is-spinning',value);
  }
  function beginSpin() {
    if(spinning||!candidates.length)return;
    if(openPopupTimer){clearTimeout(openPopupTimer);openPopupTimer=null;}
    window.CMWeaponInfo?.close();
    // Draw a fresh random subset. Sampling tickets and then drawing a winner
    // uniformly yields exactly 1 / candidates.length odds for every weapon.
    const limit=wheelSize.value==='all'?candidates.length:Number(wheelSize.value);
    tickets=chooseSubset(candidates,Math.min(candidates.length,limit));
    drawWheel();
    const instant = instantSpin.checked;
    const winningIndex=Math.floor(Math.random()*tickets.length);
    const winningWeapon=tickets[winningIndex];
    setSpinning(true);
    hideResult();
    ticketLabel.textContent=`${tickets.length} GUNS ON WHEEL`;
    setMessage('Spinning…');
    disc.style.transition='none';disc.style.transform=`rotate(${angle}deg)`;
    // Force the reset to paint before the transition starts.
    void disc.offsetWidth;
    const stepDegrees=360/tickets.length;
    const target=(360-((winningIndex+.5)*stepDegrees)%360)%360;
    const extra=(target-(angle%360)+360)%360;
    const finalAngle=angle+360*(7+Math.floor(Math.random()*3))+extra;
    angle=finalAngle;
    let finished=false;
    const finish=()=>{
      if(finished)return;finished=true;
      if(finishTimer){clearTimeout(finishTimer);finishTimer=null;}
      disc.removeEventListener('transitionend',onEnd);
      setSpinning(false);
      showResult(winningWeapon, {instant});
      setMessage(`Selected ${winningWeapon.weapon} from ${candidates.length} eligible weapons.`);
      spin.querySelector('span').textContent='AGAIN';
      spin.querySelector('small').textContent='RE-SPIN';
    };
    const onEnd=e=>{if(e.target===disc&&e.propertyName==='transform')finish();};
    if(instant || matchMedia('(prefers-reduced-motion: reduce)').matches){
      disc.style.transform=`rotate(${angle}deg)`;finish();
    }else{
      disc.addEventListener('transitionend',onEnd);
      disc.style.transition='transform 5300ms cubic-bezier(.1,.74,.1,1)';
      disc.style.transform=`rotate(${angle}deg)`;
      finishTimer=setTimeout(finish,5700);
    }
  }
  $('select-all').addEventListener('click',()=>{if(spinning)return;selected=new Set(classes.map(c=>c.key));filterInputs.forEach(i=>i.input.checked=true);updatePool();persist();});
  $('select-none').addEventListener('click',()=>{if(spinning)return;selected.clear();filterInputs.forEach(i=>i.input.checked=false);updatePool();persist();});
  rankInput.addEventListener('input',()=>{updatePool();persist();});
  unlockAll.addEventListener('change',()=>{rankInput.disabled=unlockAll.checked;updatePool();persist();});
  wheelSize.addEventListener('change',()=>{updatePool();persist();});
  spin.addEventListener('click',beginSpin);
  instantSpin.addEventListener('change', persist);
  historyClear.addEventListener('click', () => {
    if (spinning) return;
    if (openPopupTimer) { clearTimeout(openPopupTimer); openPopupTimer = null; }
    historyIds = [];
    saveHistory();
    renderHistory();
    hideResult();
  });
  $('result-weapon-open').addEventListener('click',()=>{
    if (selectedWinner && !spinning) {
      window.CMWeaponInfo?.open(selectedWinner.id,{row:selectedWinner});
    }
  });

  async function init() {
    try{
      const res=await fetch('/content/weapon-stats.json',{cache:'no-cache'});
      if(!res.ok)throw Error(`HTTP ${res.status}`);
      const data=await res.json();
      if(!Array.isArray(data.weapons))throw Error('Missing weapons array');
      const seen=new Set();
      weapons=data.weapons.map(raw=>{
        const id=safeId(raw.id||raw.weapon);
        const w={id,weapon:String(raw.weapon||'').trim(),slot:String(raw.slot||'').trim(),class:String(raw.class||'').trim(),rating:raw.rating,thumbnail:raw.thumbnail,unlock:knownRank(raw)};
        return w;
      }).filter(w=>{
        if(!w.id||!w.weapon||!w.slot||!w.class||seen.has(w.id))return false;
        seen.add(w.id);return true;
      });
      if(!weapons.length)throw Error('No usable weapon records');
      const seenClasses=new Set();
      classes=[];
      for(const w of weapons){const k=key(w);if(!seenClasses.has(k)){seenClasses.add(k);classes.push({key:k,slot:w.slot,name:w.class});}}
      classes.sort((a,b)=>{
        const order=s=>s.toLowerCase()==='primary'?0:s.toLowerCase()==='secondary'?1:2;
        return order(a.slot)-order(b.slot)||a.slot.localeCompare(b.slot)||a.name.localeCompare(b.name);
      });
      const saved=stored();
      if(saved&&typeof saved.rank==='string')rankInput.value=saved.rank;
      unlockAll.checked=Boolean(saved?.includeAll);
      instantSpin.checked=Boolean(saved?.instant);
      // Migrate older saved wheel-size settings once; ALL becomes the new default.
      // Future user choices persist normally without resetting rank or categories.
      wheelSize.value = saved?.sizePreferenceVersion === 2 && ['20','40','all'].includes(saved.size)
        ? saved.size : 'all';
      rankInput.disabled=unlockAll.checked;
      selected=new Set(saved&&Array.isArray(saved.selected)?saved.selected.filter(k=>seenClasses.has(k)):classes.map(c=>c.key));
      createFilterUI();
      updatePool();
      historyIds = loadHistory().filter(id => weapons.some(w => w.id === id));
      if (historyIds.length) {
        const mostRecent = weapons.find(w => w.id === historyIds[0]);
        if (mostRecent) showResult(mostRecent, {restore: true});
      }
      renderHistory();
    }catch(error){
      console.error('Roulette failed to load:',error);
      eligibleCount.textContent='—';ticketLabel.textContent='DATA UNAVAILABLE';
      setMessage('Could not load the weapon database. Check the published JSON and reload.',true);
      drawWheel();
    }
  }
  init();
})();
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
  let openPopupTimer = null;
  let weapons = [], classes = [], selected = new Set(), candidates = [], tickets = [];
  let angle = 0, spinning = false, filterInputs = [], finishTimer = null;

  function persist() {
    try { localStorage.setItem('cm-wheel-prefs-v1', JSON.stringify({rank: rankInput.value, selected: [...selected], includeAll: unlockAll.checked, size: wheelSize.value})); } catch (_) { /* private mode */ }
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
    for (const item of filterInputs) {
      item.number.textContent = byRank.filter(w => key(w) === item.entry.key).length;
    }
    candidates = byRank.filter(w => selected.has(key(w)));
    eligibleCount.textContent = !all && rank === null ? '—' : String(candidates.length);
    const limit = wheelSize.value === 'all' ? candidates.length : Number(wheelSize.value);
    tickets = chooseSubset(candidates, Math.min(candidates.length, limit));
    angle=0; disc.style.transition='none'; disc.style.transform='rotate(0deg)';
    drawWheel();
    ticketLabel.textContent = tickets.length ? tickets.length + ' WHEEL SLOTS' : 'NO CANDIDATES';
    spin.disabled = !tickets.length;
    if (!all && rank === null) setMessage('Enter a valid player rank, or include all weapons.',true);
    else if (!selected.size) setMessage('Select at least one weapon class.',true);
    else if (!tickets.length) setMessage('No eligible weapons for these filters.',true);
    else setMessage(candidates.length + (all ? ' weapons' : ' unlocked weapons') + ' in your selected categories.');
    fairness.textContent = candidates.length > tickets.length
      ? 'Fresh random ' + tickets.length + '-gun wheel each spin · Equal chance for all ' + candidates.length + ' eligible guns'
      : 'All ' + tickets.length + ' eligible guns on the wheel · Every gun has an equal chance';
    hideResult();
    spin.querySelector('span').textContent='SPIN';
    spin.querySelector('small').textContent='THE WHEEL';
  }
  function drawWheel() {
    const size = canvas.width, cx=size/2, cy=size/2, r=size/2-9, n=tickets.length || 1;
    ctx.clearRect(0,0,size,size);
    ctx.save(); ctx.translate(cx,cy);
    if (!tickets.length) {
      ctx.fillStyle='#233047';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#53607e';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,r-20,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle='#b4c3d7';ctx.font='bold 27px Arial';ctx.textAlign='center';ctx.fillText('CHOOSE YOUR WEAPONS',0,-145);
      ctx.restore(); return;
    }
    const step=Math.PI*2/n;
    for (let i=0;i<n;i++) {
      const w=tickets[i], start=-Math.PI/2+i*step, end=start+step;
      const tint=categoryColor(w);
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,start,end);ctx.closePath();
      ctx.fillStyle=tint;ctx.fill();
      ctx.fillStyle=i%2===0?'#00000031':'#0000005e';ctx.fill();
      ctx.lineWidth=3;ctx.strokeStyle='#d9e6f45b';ctx.stroke();
      // Labels follow the radius, flipping on the left half to remain legible.
      const mid=(start+end)/2;
      ctx.save();ctx.rotate(mid);ctx.translate(r*.63,0);
      // Radial labels are legible even with 24 slices; flip on the left.
      if (Math.cos(mid) < 0) ctx.rotate(Math.PI);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='900 '+(n>130?8:n>90?10:n>60?11:n>40?12:n>28?14:n>18?17:n>12?20:n>7?25:31)+'px Arial';
      const label=w.weapon.length>21 ? w.weapon.slice(0,19)+'…' : w.weapon;
      const textWidth=ctx.measureText(label).width;
      if (textWidth>r*.61) ctx.scale((r*.61)/textWidth,1);
      ctx.shadowColor='#050812';ctx.shadowBlur=n>60?1:4;ctx.lineWidth=n>60?1.4:n>40?2.2:5;ctx.strokeStyle='#0b142bcc';ctx.strokeText(label,0,0);
      ctx.fillStyle='#fbfcff';ctx.fillText(label,0,0);
      ctx.restore();
    }
    const ring=ctx.createRadialGradient(0,0,r*.78,0,0,r);
    ring.addColorStop(0,'#00000000');ring.addColorStop(1,'#091020bf');
    ctx.fillStyle=ring;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#eef3ff8c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,r-14,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  function hideResult(){ $('result-placeholder').hidden=false; $('result-active').hidden=true; }
  function showResult(w) {
    $('result-placeholder').hidden=true; $('result-active').hidden=false;
    $('result-name').textContent=w.weapon;
    const meta=$('result-meta');meta.replaceChildren();
    const tier=String(w.rating||'').toUpperCase();
    if(tierColors[tier]){const el=document.createElement('span');el.className='roulette-tier';el.style.backgroundColor=tierColors[tier];el.textContent=tier;el.title=`${tier} tier`;meta.append(el);}
    const other=document.createElement('span');other.textContent=w.class+' · '+w.slot+' · Unlock '+(w.unlock===null?'unknown':w.unlock);meta.append(other);
    $('result-link').href=`/statistics/?weapon=${encodeURIComponent(w.id)}`;
    const art=$('result-art');art.replaceChildren();
    const source=w.thumbnail;
    if (typeof source === 'string' && (/^https:\/\//i.test(source)||/^\/?assets\//.test(source))) {
      const img=document.createElement('img');img.src=source.startsWith('assets/')?`/${source}`:source;
      img.alt=`${w.weapon} thumbnail`;img.loading='lazy';
      img.addEventListener('error',()=>{img.remove();});art.append(img);
    }
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduced) celebrate();
    if(window.CMWeaponInfo){
      if(openPopupTimer) clearTimeout(openPopupTimer);
      openPopupTimer=setTimeout(()=>{
        openPopupTimer=null;
        window.CMWeaponInfo.open(w.id,{row:w});
      },reduced?0:1100);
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
    tickets=chooseSubset(candidates,Math.min(candidates.length,limit)); drawWheel();
    const winningIndex=Math.floor(Math.random()*tickets.length);
    const winningWeapon=tickets[winningIndex];
    setSpinning(true);hideResult();
    ticketLabel.textContent=`${tickets.length} WHEEL SLOTS`;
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
      setSpinning(false);showResult(winningWeapon);
      setMessage(`Selected ${winningWeapon.weapon} from ${candidates.length} eligible weapons.`);
      spin.querySelector('span').textContent='AGAIN';
      spin.querySelector('small').textContent='RE-SPIN';
    };
    const onEnd=e=>{if(e.target===disc&&e.propertyName==='transform')finish();};
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      disc.style.transform=`rotate(${angle}deg)`;finish();
    }else{
      disc.addEventListener('transitionend',onEnd);
      disc.style.transition='transform 5800ms cubic-bezier(.1,.74,.1,1)';
      disc.style.transform=`rotate(${angle}deg)`;
      finishTimer=setTimeout(finish,6200);
    }
  }
  $('select-all').addEventListener('click',()=>{if(spinning)return;selected=new Set(classes.map(c=>c.key));filterInputs.forEach(i=>i.input.checked=true);updatePool();persist();});
  $('select-none').addEventListener('click',()=>{if(spinning)return;selected.clear();filterInputs.forEach(i=>i.input.checked=false);updatePool();persist();});
  rankInput.addEventListener('input',()=>{updatePool();persist();});
  unlockAll.addEventListener('change',()=>{rankInput.disabled=unlockAll.checked;updatePool();persist();});
  wheelSize.addEventListener('change',()=>{updatePool();persist();});
  spin.addEventListener('click',beginSpin);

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
      wheelSize.value=['20','40','all'].includes(saved?.size)?saved.size:'20';
      rankInput.disabled=unlockAll.checked;
      selected=new Set(saved&&Array.isArray(saved.selected)?saved.selected.filter(k=>seenClasses.has(k)):classes.map(c=>c.key));
      createFilterUI();updatePool();
    }catch(error){
      console.error('Roulette failed to load:',error);
      eligibleCount.textContent='—';ticketLabel.textContent='DATA UNAVAILABLE';
      setMessage('Could not load the weapon database. Check the published JSON and reload.',true);
      drawWheel();
    }
  }
  init();
})();
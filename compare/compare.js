/* CreeperMinion / Compare Weapons
   The published Google Sheet JSON is the ONLY source of weapon statistics.
   This page does not estimate falloff, damage breakpoints, TTK, or DPS. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const SIDES = ['left', 'right'];
  const MAX_RESULTS = 12;
  const GROUPS = [
    {title:'DAMAGE PROFILE', subtitle:'Reported damage and range data', metrics:[
      ['max_damage','Maximum damage','Raw damage','Higher recorded number'],
      ['min_damage','Minimum damage','Raw damage','Higher recorded number'],
      ['headshot_mult','Headshot multiplier','Multiplier','Higher recorded number'],
      ['range','Range','Source range value','Raw range data; no damage-falloff curve']
    ]},
    {title:'FIRE & HANDLING', subtitle:'Cadence, capacity and movement', metrics:[
      ['fire_rate','Fire rate','Source rate','Higher recorded number; modes may differ'],
      ['magazine_size','Magazine capacity','Rounds','Higher recorded number'],
      ['reload_speed','Reload speed','Seconds','Lower recorded time is faster'],
      ['walk_speed','Walk speed','Source speed','Higher recorded number']
    ]},
    {title:'BALLISTICS', subtitle:'Projectile statistics', metrics:[
      ['muzzle_velocity','Muzzle velocity','Source velocity','Higher recorded number']
    ]}
  ];
  const TIERS = new Set(['S','A','B','C','D','F']);
  const state = {weapons:[], byId:new Map(), selected:{left:null,right:null}, open:null, active:-1, matches:[]};
  let suppressFocus = false;

  const el = (tag,cls,text) => {
    const node = document.createElement(tag);
    if(cls) node.className=cls;
    if(text !== undefined) node.textContent=String(text);
    return node;
  };
  const norm = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g,'');
  const printable = value => value===null || value===undefined || String(value).trim()==='' ? '—' : String(value);
  const safeImage = source => {
    if(typeof source!=='string') return null;
    const src=source.trim();
    if(/^https:\/\//i.test(src)) return src;
    if(/^\/?assets\/[a-z0-9%_./-]+\.(?:png|jpe?g|webp|gif)$/i.test(src) && !src.includes('..'))
      return src.startsWith('/') ? src : '/' + src;
    return null;
  };
  const tierNode = value => {
    const grade=String(value||'').trim().toUpperCase();
    return TIERS.has(grade) ? el('span','cmp-tier cmp-tier-'+grade,grade) : el('span','cmp-tier cmp-tier-unknown','?');
  };
  function imageNode(w, cls) {
    const src=safeImage(w?.thumbnail);
    if (!src) return null;
    const img=el('img',cls); img.src=src; img.alt=w.weapon+' weapon render'; img.loading='lazy';
    img.addEventListener('error',()=>img.remove());
    return img;
  }
  function status(message,error=false){
    const node=$('cmp-status');
    node.textContent=message;
    node.classList.toggle('is-error',error);
  }
  function exactId(value){
    return state.byId.get(norm(value)) || state.weapons.find(w=>norm(w.weapon)===norm(value)) || null;
  }
  function updateUrl(){
    const u=new URL(window.location.href);
    for(const side of SIDES){
      if(state.selected[side]) u.searchParams.set(side,state.selected[side].id);
      else u.searchParams.delete(side);
    }
    u.searchParams.delete('a');u.searchParams.delete('b');
    history.replaceState(null,'',u.pathname+u.search+u.hash);
  }
  function fromUrl(){
    const params=new URL(window.location.href).searchParams;
    state.selected.left=exactId(params.get('left')||params.get('a'));
    state.selected.right=exactId(params.get('right')||params.get('b'));
    render();
  }
  function quickStat(title,value){
    const item=el('div','cmp-glance-stat');
    item.append(el('small','',title),el('strong','',printable(value)));
    return item;
  }
  function renderSide(side){
    const w=state.selected[side];
    const empty=$('cmp-empty-'+side), selected=$('cmp-selected-'+side), glance=$('cmp-glance-'+side);
    const input=$('cmp-search-'+side);
    input.value=w?w.weapon:'';
    empty.hidden=Boolean(w);
    selected.hidden=!w;
    glance.hidden=!w;
    if(!w) return;
    $('cmp-name-'+side).textContent=w.weapon;
    $('cmp-class-'+side).textContent=[w.slot,w.class].filter(Boolean).join(' / ').toUpperCase();
    const art=$('cmp-art-'+side), src=safeImage(w.thumbnail);
    art.hidden=!src;
    if(src){
      art.src=src;
      art.alt=w.weapon+' weapon render';
      art.onerror=()=>{art.hidden=true;art.removeAttribute('src');};
    }else{
      art.removeAttribute('src');
    }
    const tags=$('cmp-tags-'+side);
    tags.replaceChildren();
    tags.append(tierNode(w.rating),el('span','cmp-pill', 'UNLOCK '+printable(w.unlock_rank)));
    if(w.notes?.trim()) tags.append(el('span','cmp-pill cmp-pill--muted','CREATOR NOTES'));
    const glanceItems=$('cmp-glance-stats-'+side);
    glanceItems.replaceChildren(
      quickStat('MAX DAMAGE',w.max_damage),
      quickStat('FIRE RATE',w.fire_rate),
      quickStat('RELOAD',w.reload_speed),
      quickStat('MAGAZINE',w.magazine_size)
    );
  }
  function strictNumber(value,key){
    if(value===null || value===undefined || value==='') return null;
    if(typeof value==='number') return Number.isFinite(value) ? value : null;
    if(typeof value!=='string') return null;
    // Do not parse "29 x8" pellet notation, "900B" burst notation, or "200+".
    const match=value.trim().match(/^(\d+(?:\.\d+)?)([sx])?$/i);
    if(!match) return null;
    const suffix=(match[2]||'').toLowerCase();
    if(suffix && !(suffix==='x'&&key==='headshot_mult') && !(suffix==='s'&&key==='reload_speed'))return null;
    const n=Number(match[1]);
    return Number.isFinite(n)?n:null;
  }
  function deltaText(delta,key){
    const digits=key==='reload_speed'||key==='headshot_mult'?2:delta<1?2:delta<10?1:0;
    return delta.toFixed(digits).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
  }
  function metricGroup(group){
    const section=el('section','cmp-stat-group');
    const heading=el('div','cmp-group-heading');
    const headingLeft=el('div');
    headingLeft.append(el('h3','',group.title),el('p','',group.subtitle));
    heading.append(headingLeft,el('span','',String(group.metrics.length).padStart(2,'0')+' STATS'));
    section.append(heading);
    for(const [key,label,unit,hint] of group.metrics) section.append(metricRow(key,label,unit,hint));
    return section;
  }
  function metricRow(key,label,unit,hint){
    const left=state.selected.left,right=state.selected.right;
    const x=strictNumber(left[key],key), y=strictNumber(right[key],key);
    const valid=x!==null && y!==null && x>=0 && y>=0;
    const lower=key==='reload_speed';
    const comparison=valid ? x===y?'tie':(lower?x<y:x>y)?'left':'right' : 'unknown';
    const row=el('div','cmp-metric');
    const top=el('div','cmp-metric-top');
    const valLeft=el('span','cmp-metric-value cmp-metric-value--left',printable(left[key]));
    const middle=el('div','cmp-metric-label');
    const labelNode=el('strong','',label);
    const note=el('small','',hint);
    middle.append(labelNode,note);
    const valRight=el('span','cmp-metric-value cmp-metric-value--right',printable(right[key]));
    top.append(valLeft,middle,valRight);
    row.append(top);
    const bars=el('div','cmp-bars');
    const trackL=el('div','cmp-track cmp-track--left');
    const trackR=el('div','cmp-track cmp-track--right');
    const fillL=el('span','cmp-fill cmp-fill--left');
    const fillR=el('span','cmp-fill cmp-fill--right');
    if(valid){
      let a,b;
      if(lower){
        // Shorter reload time is more favorable; no divide-by-zero.
        const low=Math.min(x,y), hi=Math.max(x,y);
        a=hi===0?100:x===0?100:Math.max(10,low/x*100);
        b=hi===0?100:y===0?100:Math.max(10,low/y*100);
      }else{
        const high=Math.max(x,y);
        a=high===0?0:Math.max(x===0?0:5,x/high*100);
        b=high===0?0:Math.max(y===0?0:5,y/high*100);
      }
      fillL.style.width=a.toFixed(2)+'%';fillR.style.width=b.toFixed(2)+'%';
    }else{
      fillL.style.width='0%';fillR.style.width='0%';
      row.classList.add('cmp-metric--raw');
    }
    trackL.append(fillL);trackR.append(fillR);
    const center=el('span','cmp-metric-center',unit.toUpperCase());
    bars.append(trackL,center,trackR);
    row.append(bars);
    const footer=el('div','cmp-metric-footer');
    if(comparison==='unknown'){
      footer.append(el('span','cmp-metric-neutral','RAW VALUES ONLY — NOT DIRECTLY COMPARABLE'));
    }else if(comparison==='tie'){
      footer.append(el('span','cmp-metric-neutral','MATCHING VALUES'));
    }else{
      const leader=comparison==='left'?'ALPHA':'BRAVO';
      const desc=lower?'LOWER RELOAD TIME':'HIGHER REPORTED VALUE';
      const difference=deltaText(Math.abs(x-y),key);
      const message=leader+' · '+difference+(key==='reload_speed'?'s':key==='headshot_mult'?'x':'')+' '+desc;
      footer.append(el('span','cmp-metric-edge cmp-metric-edge--'+comparison,message));
    }
    row.append(footer);
    return row;
  }
  function renderComparison(){
    const ready=Boolean(state.selected.left&&state.selected.right);
    $('cmp-awaiting').hidden=ready;
    $('cmp-results').hidden=!ready;
    if(!ready)return;
    $('cmp-legend-left').textContent=state.selected.left.weapon;
    $('cmp-legend-right').textContent=state.selected.right.weapon;
    const target=$('cmp-groups');
    target.replaceChildren(...GROUPS.map(metricGroup));
  }
  function render(){
    for(const side of SIDES)renderSide(side);
    renderComparison();
    $('cmp-swap').disabled=!state.selected.left&&!state.selected.right;
    $('cmp-clear').disabled=!state.selected.left&&!state.selected.right;
    $('cmp-share').disabled=!state.selected.left||!state.selected.right;
    if(state.selected.left && state.selected.right)
      status(state.selected.left.weapon+' vs '+state.selected.right.weapon+' — comparison ready.');
    else if(state.selected.left || state.selected.right)
      status('One weapon selected. Choose its opponent to reveal the comparison.');
    else
      status('Database loaded. Search for two weapons to begin.');
  }
  function closePicker(restore=true){
    if(!state.open)return;
    const side=state.open;
    const input=$('cmp-search-'+side);
    const list=$('cmp-options-'+side);
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    if(restore) input.value=state.selected[side]?.weapon||'';
    state.open=null;state.matches=[];state.active=-1;
  }
  function paintActive(){
    if(!state.open)return;
    const side=state.open,list=$('cmp-options-'+side);
    [...list.querySelectorAll('[role="option"]')].forEach((opt,i)=>{
      const current=i===state.active;
      opt.setAttribute('aria-selected',String(current));
      opt.classList.toggle('is-active',current);
      if(current)opt.scrollIntoView({block:'nearest'});
    });
    const input=$('cmp-search-'+side);
    if(state.active>=0)input.setAttribute('aria-activedescendant','cmp-option-'+side+'-'+state.active);
    else input.removeAttribute('aria-activedescendant');
  }
  function searchResults(query){
    const term=query.trim().toLowerCase();
    if(!term)return state.weapons.slice(0,MAX_RESULTS);
    return state.weapons.filter(w=>
      w.weapon.toLowerCase().includes(term) ||
      w.class.toLowerCase().includes(term) ||
      w.slot.toLowerCase().includes(term) ||
      (norm(term) !== '' && w.id.includes(norm(term)))
    ).slice(0,MAX_RESULTS);
  }
  function openPicker(side){
    if(state.open&&state.open!==side)closePicker();
    state.open=side;
    const input=$('cmp-search-'+side),list=$('cmp-options-'+side);
    const query=input.value===state.selected[side]?.weapon ? '' : input.value;
    state.matches=searchResults(query);
    state.active=-1;
    list.replaceChildren();
    for(const [i,w] of state.matches.entries()){
      const button=el('button','cmp-option');
      button.type='button';
      button.id='cmp-option-'+side+'-'+i;
      button.setAttribute('role','option');
      button.setAttribute('aria-selected','false');
      const visual=el('span','cmp-option-art');
      const img=imageNode(w,'');
      if(img)visual.append(img);
      const detail=el('span','cmp-option-text');
      detail.append(el('strong','',w.weapon),el('small','',[w.class,'RANK '+printable(w.unlock_rank)].join(' · ')));
      button.append(visual,detail,tierNode(w.rating));
      button.addEventListener('click',()=>select(side,w));
      list.append(button);
    }
    if(!state.matches.length)list.append(el('div','cmp-option-empty','No matching weapons. Try another search.'));
    const total=state.weapons.length;
    if(state.matches.length===MAX_RESULTS && (!query || state.weapons.filter(w=>w.weapon.toLowerCase().includes(query.toLowerCase())||w.class.toLowerCase().includes(query.toLowerCase())).length>MAX_RESULTS))
      list.append(el('div','cmp-option-footer','KEEP TYPING TO NARROW YOUR SEARCH'));
    list.hidden=false;input.setAttribute('aria-expanded','true');
  }
  function select(side,w){
    closePicker(false);
    state.selected[side]=w;
    render();
    updateUrl();
    const input=$('cmp-search-'+side);
    if(document.activeElement !== input){
      suppressFocus=true;
      input.focus({preventScroll:true});
    }
  }
  function setupPicker(side){
    const input=$('cmp-search-'+side),wrap=$('cmp-picker-'+side);
    input.addEventListener('focus',()=>{
      if(suppressFocus){suppressFocus=false;return;}
      input.select();
      openPicker(side);
    });
    input.addEventListener('input',()=>openPicker(side));
    input.addEventListener('keydown',e=>{
      if(e.key==='Escape' && state.open===side){e.preventDefault();closePicker();return;}
      if(e.key==='Tab'){closePicker();return;}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();
        if(state.open!==side)openPicker(side);
        if(!state.matches.length)return;
        const n=state.matches.length;
        state.active=(state.active+(e.key==='ArrowDown'?1:-1)+n)%n;
        paintActive();
      }else if(e.key==='Enter'){
        if(state.open!==side)return;
        e.preventDefault();
        const chosen=state.matches[state.active>=0?state.active:0];
        if(chosen)select(side,chosen);
      }
    });
  }
  function compareLink(){
    const url=new URL(window.location.href);
    for(const side of SIDES)url.searchParams.set(side,state.selected[side]?.id||'');
    return url.href;
  }
  function setupEvents(){
    for(const side of SIDES){
      setupPicker(side);
      $('cmp-details-'+side).addEventListener('click',()=>{
        const w=state.selected[side];
        if(w)window.CMWeaponInfo?.open(w.id,{row:w});
      });
    }
    document.addEventListener('pointerdown',e=>{
      if(state.open && !$('cmp-picker-'+state.open).contains(e.target))closePicker();
    });
    $('cmp-swap').addEventListener('click',()=>{
      closePicker();
      [state.selected.left,state.selected.right]=[state.selected.right,state.selected.left];
      render();updateUrl();
    });
    $('cmp-clear').addEventListener('click',()=>{
      closePicker();
      state.selected.left=null;state.selected.right=null;
      render();updateUrl();
    });
    $('cmp-share').addEventListener('click',async()=>{
      if(!state.selected.left||!state.selected.right)return;
      try{
        if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(compareLink());
        status('Matchup link copied. Share it with another Phantom Forces player!');
      }catch(err){
        status('Copy unavailable in this browser. The current address bar contains your matchup link.',true);
      }
    });
    window.addEventListener('popstate',()=>{closePicker();fromUrl();});
  }
  async function init(){
    setupEvents();
    try{
      const response=await fetch('/content/weapon-stats.json',{cache:'no-cache'});
      if(!response.ok)throw new Error('Weapon database HTTP '+response.status);
      const data=await response.json();
      if(!Array.isArray(data.weapons))throw new Error('No weapon records in database');
      const seen=new Set();
      state.weapons=data.weapons
        .map(raw=>({...raw,id:norm(raw.id||raw.weapon),weapon:String(raw.weapon||'').trim(),class:String(raw.class||'').trim(),slot:String(raw.slot||'').trim()}))
        .filter(w=>{
          if(!w.id||!w.weapon||seen.has(w.id))return false;
          seen.add(w.id);return true;
        })
        .sort((a,b)=>a.weapon.localeCompare(b.weapon,undefined,{numeric:true,sensitivity:'base'}));
      if(!state.weapons.length)throw new Error('No usable weapon records');
      state.byId=new Map(state.weapons.map(w=>[w.id,w]));
      for(const side of SIDES){
        const input=$('cmp-search-'+side);
        input.disabled=false;
        input.placeholder='Search '+state.weapons.length+' weapons…';
      }
      fromUrl();
    }catch(error){
      console.error('Compare Weapons could not load data',error);
      status('Unable to load weapon data. Please refresh or try again later.',true);
    }
  }
  init();
})();
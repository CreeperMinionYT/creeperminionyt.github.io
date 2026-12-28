/* CreeperMinion: pure static weapon-page generator.
   One source of truth: content/weapon-stats.json.
   Run using scripts/generate_weapon_pages.cjs or the site sync workflow. */
'use strict';
const {details,stats}=require('./weapon_profile_panels.cjs');
const SITE='https://creeperminion.com';
const CORE=['/','/builds/','/armory/','/statistics/','/wheel/','/compare/','/weapons/','/tier-lists/'];
const e=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt=x=>x===null||x===undefined||String(x).trim()===''?'—':String(x);
const slug=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const href=w=>'/weapons/'+w.id+'/';
const safeImg=x=>{
 const s=String(x||'').trim();
 return /^\/?assets\/[a-z0-9_./%-]+\.(png|jpe?g|webp|gif)$/i.test(s)&&!s.includes('..')
   ? s.startsWith('/')?s:'/'+s : '';
};
const safeVideo=x=>{
 const s=String(x||'').trim();
 return /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/|youtu\.be\/)/i.test(s)?s:'';
};
const tiers={S:1,A:1,B:1,C:1,D:1,F:1};
const badge=w=>tiers[String(w.rating||'').toUpperCase()]
 ? '<span class="wp-tier wp-tier-'+e(String(w.rating).toLowerCase())+'">'+e(String(w.rating).toUpperCase())+'</span>':'';
const wrap=(title,desc,path,img,heading,inside,directory=false)=>{
 const url=SITE+path;
 const ld={'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
   {'@type':'ListItem','position':1,'name':'Weapon Library','item':SITE+'/weapons/'}
 ]};
 if(!directory)ld.itemListElement.push({'@type':'ListItem','position':2,'name':heading,'item':url});
 const image=img?'<meta property="og:image" content="'+e(SITE+img)+'">\n':'';
 return '<!doctype html>\n<html lang="en"><head>\n'+
 '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#111a2b">\n'+
 '<title>'+e(title)+'</title><meta name="description" content="'+e(desc)+'">\n'+
 '<link rel="canonical" href="'+e(url)+'"><meta property="og:type" content="website"><meta property="og:site_name" content="CreeperMinion">\n'+
 '<meta property="og:title" content="'+e(title)+'"><meta property="og:description" content="'+e(desc)+'"><meta property="og:url" content="'+e(url)+'">\n'+image+
 '<meta name="twitter:card" content="'+(image?'summary_large_image':'summary')+'">\n'+
 '<script type="application/ld+json">'+JSON.stringify(ld).replace(/</g,'\\u003c')+'</script>\n'+
 '<link rel="stylesheet" href="/sidebar.css"><link rel="stylesheet" href="/weapons/weapons.css">\n'+
 (directory?'':'<link rel="stylesheet" href="/weapons/profile-panels.css">\n')+
 '<script src="/sidebar.js" defer></script>\n'+
 '<script src="/weapons/library.js" defer></script>\n'+
 '</head><body class="wp-page"><div class="wp-shell">'+
 '<header class="wp-top"><a class="wp-brand" href="/">CREEPER<span>MINION</span></a><a class="wp-toplink" href="/statistics/">WEAPON STATISTICS ↗</a></header>\n'+
 '<nav class="wp-crumb" aria-label="Breadcrumb">'+
 (directory?'<span aria-current="page">WEAPON LIBRARY</span>':'<a href="/weapons/">WEAPON LIBRARY</a><span>/</span><span aria-current="page">'+e(heading)+'</span>')+
 '</nav>\n<main>'+inside+'</main>\n'+
 '<footer class="wp-footer"><span>CreeperMinion · Phantom Forces</span><a href="/weapons/">Weapon Library</a>'+
 '<a href="/compare/">Compare Weapons</a><a href="https://www.youtube.com/@creeper_minion" rel="noopener noreferrer" target="_blank">YouTube ↗</a></footer>\n'+
 '</div></body></html>\n';
};
// Similarity uses the game's canonical stats, not unlock rank or tier.
// Relative tolerances are editorial heuristics, not recoil or TTK estimates.
const SIMILARITY_METRICS=[
 ['max_damage',.25,1.3],['min_damage',.30,1.3],['headshot_mult',.30,.8],
 ['range',.40,1.15],['fire_rate',.35,1.35],['muzzle_velocity',.35,.65],
 ['magazine_size',.45,.85],['reload_speed',.35,.7],['walk_speed',.12,.85]
];
// Explicit in-game family groups; no accidental prefix matching.
const WEAPON_FAMILIES=[
 ['ak47','akm','ak74','ak103','ak105','aks74u','rpk','rpk74'],
 ['ak12','ak12m','ak12u','ak12br','ak15','ak19','ak308','rpk12','rpk16','svk12'],
 ['ar36','ar36k','ar36c','iar36'],['m16a1','m16a3','m16a4','m16a2e2acr','m4','m4a1','c7a2','c8a3'],
 ['mk16socom','mk16socomsc','mk16socomcqb','mk17socom','mk17ultralight','mk20ssr'],
 ['fal5000','fal5063para','falo5041','sa58osw','sa58spr','falparashorty'],
 ['uara1','uara3','uara3para','uara3m2','uarhbar'],
 ['famasf1','famasg2','famascommando'],['msbsb','msbsc'],
 ['l85a2','l85a3','l22a2','l86a2lsw'],['m416','m416c','m417a2','m27iar'],
 ['vz806','vz808','vz806br','vz806pps'],['ia2ar','ia2br','ia2smg'],
 ['m14','m21'],['neowulfecr','neowulftcr'],['asval','sr3m','vssvintorez'],
 ['smx9','smx9k','smx9sd','smx10','smx910'],['tar21','x95r','x95smg'],
 ['pkm','pkppecheneg','pkpbychok','aek999'],['aek971','aek973s'],
 ['spearlt','virtus','rattler'],['qbz95','qbz97a','qjb95lsw']
];
// Verified sidegrades can be added here. No external spreadsheet dependency.
const SIMILARITY_OVERRIDES={
 ak47:['ak74','akm'],ak74:['ak47','akm'],akm:['ak47','ak74']
};
const similarityNumber=value=>{
 if(value===null||value===undefined||String(value).trim()==='')return null;
 const match=String(value).replace(/,/g,'').trim().match(/^([+-]?\d+(?:\.\d+)?)(?:\s*(?:x|s))?$/i);
 const n=match?Number(match[1]):NaN;
 return Number.isFinite(n)&&n>0?n:null;
};
const sameFamily=(a,b)=>WEAPON_FAMILIES.some(ids=>ids.includes(a.id)&&ids.includes(b.id));
function similarityDistance(a,b){
 let sum=0,weights=0,matched=0;
 for(const [key,tolerance,weight] of SIMILARITY_METRICS){
  const x=similarityNumber(a[key]),y=similarityNumber(b[key]);
  if(x===null||y===null)continue;
  const delta=Math.min(3,Math.abs(Math.log(x/y))/Math.log(1+tolerance));
  sum+=weight*delta*delta;weights+=weight;matched++;
 }
 if(matched<5)return Infinity;
 const family=sameFamily(a,b);
 // Same class is a modest preference, not a restriction.
 return Math.sqrt(sum/weights)+.12*(SIMILARITY_METRICS.length-matched)+(a.class===b.class?0:.15)-(family?.35:0);
}
function similarWeapons(w,all){
 const candidates=all.filter(x=>x.id!==w.id&&x.slot===w.slot);
 const selected=[];
 const add=x=>{if(x&&!selected.some(y=>y.id===x.id)&&selected.length<4)selected.push(x);};
 for(const id of SIMILARITY_OVERRIDES[w.id]||[])add(candidates.find(x=>x.id===id));
 const ranked=candidates.map(x=>({x,score:similarityDistance(w,x)}))
  .filter(r=>Number.isFinite(r.score)&&(r.score<=1.55||sameFamily(w,r.x)))
  .sort((a,b)=>a.score-b.score||a.x.id.localeCompare(b.x.id));
 for(const r of ranked)add(r.x);
 // Sparse data: prefer known family variants over arbitrary unlock-rank neighbors.
 if(selected.length<4){
  for(const x of candidates.filter(x=>sameFamily(w,x)).sort((a,b)=>a.id.localeCompare(b.id)))add(x);
 }
 return selected;
}

// Supplemental profile fields are sourced exclusively from the canonical JSON.
const FLAGS=require('./country_flags.json');
const valueHTML=v=>txt(v)==='—'?'<span class="wp-empty">—</span>':e(txt(v));
function originHTML(value){
 if(txt(value)==='—')return valueHTML(value);
 return String(value).split(/\s*\/\s*/).map(part=>{
  const name=part.trim(),code=FLAGS[name.toLowerCase()];
  const flag=typeof code==='string'&&/^[a-z]{2}$/.test(code)?'<img class="wp-flag-img" src="/assets/flags/'+code+'.svg" alt="" width="28" height="21" decoding="async">':'';
  return '<span class="wp-origin">'+flag+'<span>'+e(name)+'</span></span>';
 }).join('<span class="wp-origin-divider" aria-hidden="true">/</span>');
}
function overviewSection(w){
 const overview=String(w.description??'').trim();
 if(!overview)return '';
 return '<section class="wp-section wp-overview-section" aria-labelledby="wp-overview"><h2 id="wp-overview">Overview</h2><div class="wp-overview"><p>'+e(overview)+'</p></div></section>';
}

// Competition ranks count strictly better values. Exclude missing and mixed-mode values.
function classRanks(w,all){
 const peers=all.filter(other=>other.slot===w.slot && other.class===w.class);
 const metrics=[
  ['max_damage','Max damage'],['fire_rate','Fire rate'],['magazine_size','Magazine'],
  ['reload_speed','Reload time'],['min_damage','Min damage'],['muzzle_velocity','Velocity']
 ];
 const ranks=[];
 for(const [key,label] of metrics){
  const value=similarityNumber(w[key]);
  if(value===null)continue;
  const values=peers.map(other=>similarityNumber(other[key])).filter(n=>n!==null);
  if(values.length<2 || values.every(n=>n===value))continue;
  const ahead=values.filter(n=>key==='reload_speed'?n<value:n>value).length;
  const tied=values.filter(n=>n===value).length>1;
  const percent=Math.round(100*(values.length-ahead)/values.length);
  ranks.push(`<div><span>${label}</span><strong>${tied?'T‑':''}#${ahead+1} <small>of ${values.length}</small></strong><i style="--standing:${percent}%" aria-hidden="true"></i></div>`);
  if(ranks.length===4)break;
 }
 if(!ranks.length)return '';
 return `<section class="wp-standings"><h2>${e(w.class)} rankings</h2>
  <div class="wp-strip">${ranks.join('')}</div>
  <p>T‑# indicates a tie. Faster reloads rank higher. Only comparable values count.</p></section>`;
}
// content/weapon-videos.json: one video can feature several weapons.
// Unknown weapon IDs stop the build. Entries without a valid URL stay unpublished.
function featuredVideos(source,all){
 const ids=new Set(all.map(w=>w.id)),byWeapon=new Map();
 for(const video of source?.videos||[]){
  for(const id of video.weapons||[])if(!ids.has(id))throw new Error('Unknown weapon ID '+id+' in weapon-videos.json');
  if(!String(video.title||'').trim()||!safeVideo(video.url))continue;
  for(const id of new Set(video.weapons||[]))byWeapon.set(id,[...(byWeapon.get(id)||[]),video]);
 }
 return byWeapon;
}
const BUILD_SLOTS=[['optics','Optics'],['barrel','Barrel'],['underbarrel','Underbarrel'],['other','Other'],['ammo','Ammo']];
const buildSlots=b=>'<dl class="wp-build-slots">'+BUILD_SLOTS.map(([key,label])=>{
 const part=b.slots?.[key];
 if(!part)throw new Error('Build '+b.weapon+' is missing '+key);
 return '<div'+(part==='Default'?' class="wp-build-stock"':'')+'><dt>'+label+'</dt><dd>'+e(part)+'</dd></div>';
}).join('')+'</dl>';
// Stock comparisons use the live database, so they follow later balance changes.
function buildCard(b,w){
 const stock={damage:[w.max_damage,w.min_damage].join(' → '),headshot:w.headshot_mult,torso:w.torso_mult,magazine:w.magazine_size,fire_rate:w.fire_rate};
 const rows=[['damage','Damage'],['headshot','Headshot'],['torso','Torso'],['magazine','Magazine'],['fire_rate','Fire rate']].map(([key,label])=>{
  const now=b.stats[key],before=stock[key];
  const changed=before!=null&&String(before)!==String(now)&&!(b.no_stock_comparison||[]).includes(key);
  return '<div'+(changed?' class="wp-build-changed"':'')+'><dt>'+label+'</dt><dd>'+e(now)+(changed?' <small>stock '+e(before)+'</small>':'')+'</dd></div>';
 }).join('');
 return '<article class="wp-build" id="'+w.id+'"><a class="wp-build-art" href="'+href(w)+'">'+(safeImg(w.thumbnail)?'<img src="'+e(safeImg(w.thumbnail))+'" alt="" loading="lazy">':'')+badge(w)+'</a>'+
 '<div class="wp-build-head"><h2><a href="'+href(w)+'">'+e(w.weapon)+'</a></h2><p>'+e(w.class)+' · Rank '+e(txt(w.unlock_rank))+'</p></div>'+
 buildSlots(b)+'<dl class="wp-build-stats">'+rows+'</dl>'+
 '<p class="wp-build-range">'+e(b.range_note)+'</p></article>';
}
// content/community-builds.json: one loadout per gun from a community sheet, credited on every page.
// Optional slots may be blank; secondaries have no underbarrel and no profile page.
const SHEET_DATE=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');return m?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m[2]-1]+' '+(+m[3])+', '+m[1]:'';};
const communityCredit=c=>'From <a href="'+e(c.source_url)+'" target="_blank" rel="noopener noreferrer">'+e(c.source)+' ↗</a>'+
 (c.updated?.primaries?', updated '+e(SHEET_DATE(c.updated.primaries)):'')+'. Optics are a personal choice and lasers are optional.';
const communitySlots=(slots,keys)=>'<dl class="wp-cbuild-slots">'+keys.filter(([k])=>slots?.[k]).map(([k,label])=>
 '<div'+(slots[k]==='Default'?' class="wp-build-stock"':'')+'><dt>'+label+'</dt><dd>'+e(slots[k])+'</dd></div>').join('')+'</dl>';
const SECONDARY_SLOTS=BUILD_SLOTS.filter(([k])=>k!=='underbarrel');
function communitySection(community,all){
 if(!community)return '';
 const byId=new Map(all.map(w=>[w.id,w]));
 const groups=new Map();
 for(const b of community.primaries||[]){
  const w=byId.get(b.weapon);if(!w)continue;
  if(!groups.has(w.class))groups.set(w.class,[]);
  groups.get(w.class).push([b,w]);
 }
 const order=['Assault Rifle','Battle Rifle','Carbine','PDW','DMR','LMG','Sniper Rifle','Shotgun'];
 const classes=[...groups.keys()].sort((a,b)=>(order.indexOf(a)+99)%99-(order.indexOf(b)+99)%99||a.localeCompare(b));
 const row=(name,link,img,meta,slots,keys,search)=>'<article class="wp-cbuild" data-search="'+e(search.toLowerCase())+'">'+
  '<div class="wp-cbuild-head">'+(img?'<img src="'+e(img)+'" alt="" loading="lazy">':'')+'<div><h4>'+(link?'<a href="'+link+'">'+e(name)+'</a>':e(name))+'</h4><p>'+e(meta)+'</p></div></div>'+
  communitySlots(slots,keys)+'</article>';
 const primary=classes.map(cls=>{
  const items=groups.get(cls).sort((a,b)=>(a[1].unlock_rank??999)-(b[1].unlock_rank??999)||a[1].weapon.localeCompare(b[1].weapon));
  return '<section class="wp-cbuild-group"><h3>'+e(cls)+' <span>'+items.length+'</span></h3><div class="wp-cbuild-list">'+
   items.map(([b,w])=>row(w.weapon,href(w),safeImg(w.thumbnail),'Rank '+txt(w.unlock_rank),b.slots,BUILD_SLOTS,[w.weapon,w.class,w.previous_in_game_names,...Object.values(b.slots)].join(' '))).join('')+'</div></section>';
 }).join('');
 const secGroups=new Map();
 for(const b of community.secondaries||[]){if(!secGroups.has(b.class))secGroups.set(b.class,[]);secGroups.get(b.class).push(b);}
 const secondary=[...secGroups.entries()].map(([cls,items])=>'<section class="wp-cbuild-group"><h3>'+e(cls)+' <span>'+items.length+'</span></h3><div class="wp-cbuild-list">'+
  items.map(b=>row(b.name,'',null,'Secondary · Rank '+txt(b.rank),b.slots,SECONDARY_SLOTS,[b.name,b.class,'secondary',...Object.values(b.slots)].join(' '))).join('')+'</div></section>').join('');
 return '<section class="wp-community" id="community" aria-labelledby="wp-community-title"><div class="wp-section-row"><div><p class="wp-kicker">COMMUNITY SHEET</p>'+
  '<h2 id="wp-community-title">Community builds for every gun</h2></div></div>'+
  '<p class="wp-community-credit">'+communityCredit(community)+'</p>'+
  '<div class="wp-library-tools"><label for="wp-cbuild-search">FIND A BUILD</label>'+
  '<input id="wp-cbuild-search" type="search" placeholder="Gun, class or attachment…" autocomplete="off">'+
  '<span id="wp-cbuild-count" aria-live="polite"></span></div>'+
  '<h2 class="wp-cbuild-slot-title">Primaries</h2>'+primary+
  (secondary?'<h2 class="wp-cbuild-slot-title">Secondaries</h2>'+secondary:'')+
  '<p class="wp-library-noresult" id="wp-cbuild-noresult" hidden>No matching builds. Try another search.</p></section>';
}
function makeBuilds(builds,all,community){
 const cards=builds.map(b=>[b,all.find(w=>w.id===b.weapon)]).sort((a,b)=>(a[1].unlock_rank??999)-(b[1].unlock_rank??999));
 const body='<section class="wp-library-hero wp-build-hero"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / LOADOUTS</p>'+
 '<h1>WEAPON <em>BUILDS</em></h1><p>CreeperMinion\'s low-rank setups with every attachment slot and the in-game stats they give you, then a community build for every gun.</p>'+
 (community?'<p class="wp-build-jump"><a href="#community">Jump to community builds ↓</a></p>':'')+'</section>'+
 '<div class="wp-section-row wp-build-mine"><div><p class="wp-kicker">CREEPERMINION</p><h2>From the videos</h2></div></div>'+
 '<div class="wp-build-grid">'+cards.map(([b,w])=>buildCard(b,w)).join('')+'</div>'+communitySection(community,all);
 return wrap('Phantom Forces Builds: Loadouts for Every Gun | CreeperMinion','Phantom Forces builds with all five attachment slots: CreeperMinion\'s low-rank setups and a community loadout for every primary and secondary.','/builds/','/assets/resources/share-card.jpg','Builds',body,true)
  .replace('<span aria-current="page">WEAPON LIBRARY</span>','<span aria-current="page">BUILDS</span>');
}
function makeProfile(w,all,curated,featured=[],build=null,community=null,communityBuild=null){
 const classText=[w.slot,w.class].filter(Boolean).join(' / ');
 const description=w.weapon+' Phantom Forces '+classText+
  (w.unlock_rank!=null?', unlock rank '+w.unlock_rank:'')+
  (w.rating?', '+w.rating+' tier':'')+
  '. Explore weapon stats, details and related guns at CreeperMinion.';
 const img=safeImg(w.thumbnail);
 const art=img?'<img src="'+e(img)+'" alt="'+e(w.weapon)+' weapon image" loading="eager">':'<span class="wp-image-missing" aria-hidden="true">◇</span>';
 const curatedEntry=(curated||[]).find(v=>slug(v.id||v.name)===w.id);
 const videos=[...featured,...(curatedEntry?.videos||[])].filter((v,i,list)=>v.title&&safeVideo(v.url)&&list.findIndex(x=>x.url===v.url)===i);
 const videosHTML=videos.length?
 '<section class="wp-section" aria-labelledby="wp-videos"><p class="wp-kicker">CREEPERMINION VIDEOS</p>'+
 '<h2 id="wp-videos">See '+e(w.weapon)+' in action</h2><div class="wp-video-grid">'+
 videos.map(v=>'<a class="wp-video" href="'+e(safeVideo(v.url))+'" target="_blank" rel="noopener noreferrer">'+
 '<span aria-hidden="true">▶</span><strong>'+e(v.title)+'</strong><span>WATCH ↗</span></a>').join('')+
 '</div></section>':'';
 const peers=similarWeapons(w,all);
 const related=peers.length?'<section class="wp-section" aria-labelledby="wp-related">'+
 '<div class="wp-section-row"><div><p class="wp-kicker">WEAPON LIBRARY</p><h2 id="wp-related">Similar Weapons</h2></div>'+
 '<a href="/weapons/">ALL WEAPONS ↗</a></div><div class="wp-related">'+
 peers.map(x=>'<a class="wp-related-card" href="'+href(x)+'">'+
 '<span class="wp-related-art">'+(safeImg(x.thumbnail)?'<img loading="lazy" src="'+e(safeImg(x.thumbnail))+'" alt="">':'◇')+'</span>'+
 '<strong>'+e(x.weapon)+'</strong><small>'+e(x.class||'')+'</small>'+badge(x)+'</a>').join('')+
 '</div></section>':'';
 const buildHTML=build?'<section class="wp-section" aria-labelledby="wp-build"><div class="wp-section-row"><div><p class="wp-kicker">CREEPERMINION LOADOUT</p><h2 id="wp-build">'+e(w.weapon)+' build from the videos</h2></div><a href="/builds/#'+w.id+'">STATS & ALL BUILDS ↗</a></div>'+buildSlots(build)+'</section>':'';
 const communityHTML=communityBuild?'<section class="wp-section" aria-labelledby="wp-cbuild"><div class="wp-section-row"><div><p class="wp-kicker">COMMUNITY LOADOUT</p><h2 id="wp-cbuild">Community '+e(w.weapon)+' build</h2></div><a href="/builds/#community">ALL COMMUNITY BUILDS ↗</a></div>'+
  communitySlots(communityBuild.slots,BUILD_SLOTS).replace('wp-cbuild-slots','wp-build-slots')+'<p class="wp-community-credit">'+communityCredit(community)+'</p></section>':'';
 const hero='<section class="wp-hero"><div class="wp-hero-copy"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / WEAPON PROFILE</p>'+
 '<p class="wp-class">'+e(classText.toUpperCase())+'</p><h1>'+e(w.weapon)+'</h1>'+
 '<div class="wp-badges">'+(badge(w)?'<a class="wp-tier-link" aria-label="Find '+e(w.weapon)+' on the tier list" href="/tier-lists/?weapon='+w.id+'">'+badge(w)+'</a>':'')+'<span class="wp-rank">UNLOCK RANK '+e(txt(w.unlock_rank))+'</span></div>'+
 '<p class="wp-description"><button type="button" hidden class="wp-save" data-save="'+e(w.id)+'">☆ Save weapon</button> <a href="/weapons/?saved=1">My saved weapons</a></p>'+
 '<div class="wp-hero-links"><a class="wp-primary-button" href="/compare/?left='+encodeURIComponent(w.id)+'">COMPARE THIS WEAPON ↗</a>'+
 '<a class="wp-secondary-button" href="/statistics/?weapon='+encodeURIComponent(w.id)+'">VIEW IN STATISTICS</a></div></div>'+
 '<div class="wp-hero-image">'+art+'<span>CREEPERMINION / WEAPON INTEL</span></div></section>'+
 classRanks(w,all);
 const content=hero+overviewSection(w)+stats(w)+buildHTML+communityHTML+videosHTML+details(w,originHTML)+
 related+
 '<aside class="wp-cta"><div><p>WHAT SHOULD YOU USE NEXT?</p><strong>Compare guns or let the wheel pick your loadout</strong></div>'+
 '<div class="wp-cta-actions"><a href="/compare/?left='+encodeURIComponent(w.id)+'">COMPARE WEAPONS</a><a href="/wheel/">PICK MY WEAPON ↗</a></div></aside>'+
 '<aside class="wp-youtube"><div><span>MORE PHANTOM FORCES</span><strong>Find builds, reviews and gameplay on CreeperMinion</strong></div>'+
 '<a href="https://www.youtube.com/@creeper_minion" target="_blank" rel="noopener noreferrer">WATCH ON YOUTUBE ↗</a></aside>';
 return wrap(w.weapon+' Phantom Forces Stats, Tier & Unlock | CreeperMinion',description,href(w),img,w.weapon,content);
}
function makeLibrary(all){
 const groups=new Map();
 for(const w of all){
  const title=[w.slot||'Other',w.class||'Other'].join(' / ');
  if(!groups.has(title))groups.set(title,[]);
  groups.get(title).push(w);
 }
 const blocks=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([group,weapons],i)=>
 '<section class="wp-library-section" aria-labelledby="wp-group-'+i+'"><div class="wp-section-row"><div><p class="wp-kicker">WEAPON CATEGORY</p>'+
 '<h2 id="wp-group-'+i+'">'+e(group)+'</h2></div><span>'+weapons.length+' GUNS</span></div>'+
 '<div class="wp-library-grid">'+weapons.map(w=>'<a class="wp-library-card" href="'+href(w)+'" data-id="'+e(w.id)+'" data-tier="'+e(w.rating)+'" data-rank="'+e(w.unlock_rank)+'" data-search="'+e([w.weapon,w.class,w.slot,w.previous_in_game_names,w.weapon_family,w.real_world_designation].join(' ').toLowerCase())+'">'+
 '<span class="wp-library-art">'+(safeImg(w.thumbnail)?'<img src="'+e(safeImg(w.thumbnail))+'" alt="" loading="lazy">':'◇')+'</span>'+
 '<strong>'+e(w.weapon)+'</strong><small>RANK '+e(txt(w.unlock_rank))+'</small>'+badge(w)+'</a>').join('')+'</div></section>').join('');
 const body='<section class="wp-library-hero"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / THE CATALOG</p>'+
 '<h1>WEAPON <em>LIBRARY</em></h1><p>Find every gun in the CreeperMinion database, view its stats or compare it with another.</p>'+
 '<div class="wp-library-counter"><strong>'+all.length+'</strong><span>WEAPONS<br>CATALOGED</span></div></section>'+
 '<div class="wp-library-tools"><label for="wp-library-search">FIND A WEAPON</label>'+
 '<input id="wp-library-search" type="search" placeholder="Weapon, alias, family or class…" autocomplete="off">'+
 '<select id="wp-tier" aria-label="Tier"><option value="">All tiers</option>'+Object.keys(tiers).map(t=>'<option>'+t+'</option>').join('')+'</select>'+
 '<input id="wp-rank" type="number" min="0" placeholder="Max rank" aria-label="Maximum unlock rank">'+
 '<button type="button" id="wp-saved" aria-pressed="false">★ Saved</button>'+
 '<button type="button" id="wp-reset">Reset</button>'+
 '<a class="wp-tier-browse" href="/tier-lists/">Tier Lists ↗</a>'+
 '<span id="wp-library-count" aria-live="polite">'+all.length+' WEAPONS</span></div>'+
 '<div class="wp-library-sections">'+blocks+'</div>'+
 '<p class="wp-library-noresult" id="wp-library-noresult" hidden>No matching weapons. Try another search.</p>'+
 '<aside class="wp-cta"><div><p>CAN’T DECIDE?</p><strong>Explore the complete stats or compare two weapons</strong></div>'+
 '<div class="wp-cta-actions"><a href="/statistics/">STATISTICS</a><a href="/compare/">COMPARE WEAPONS ↗</a></div></aside>';
 return wrap('Phantom Forces Weapon Library — '+all.length+' Guns | CreeperMinion',
  'Browse '+all.length+' Phantom Forces weapon profiles with stats, unlock ranks, tiers, and links to direct comparisons.',
  '/weapons/','/assets/resources/share-card.jpg', 'Weapon Library',body,true);
}
function generateSite(db,curated,videoSource,buildSource,communitySource=null){
 const all=(Array.isArray(db?.weapons)?db.weapons:[]).filter(w=>w&&String(w.weapon||'').trim()&&/^[a-z0-9]+$/.test(w.id||''));
 if(!all.length)throw new Error('No valid weapon records');
 const ids=new Set();
 for(const w of all){if(ids.has(w.id))throw new Error('Duplicate weapon ID '+w.id);ids.add(w.id);}
 const files={'weapons/index.html':makeLibrary(all)};
 const extra=curated&&Array.isArray(curated.weapons)?curated.weapons:[];
 const featured=featuredVideos(videoSource,all),builds=buildSource?.builds||[];
 for(const b of builds)if(!ids.has(b.weapon))throw new Error('Unknown weapon ID '+b.weapon+' in builds.json');
 const community=communitySource&&Array.isArray(communitySource.primaries)?communitySource:null;
 for(const b of community?.primaries||[])if(!ids.has(b.weapon))throw new Error('Unknown weapon ID '+b.weapon+' in community-builds.json');
 files['builds/index.html']=makeBuilds(builds,all,community);
 for(const w of all) files['weapons/'+w.id+'/index.html']=makeProfile(w,all,extra,featured.get(w.id),builds.find(b=>b.weapon===w.id),community,community?.primaries.find(b=>b.weapon===w.id));
 files['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n'+
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  CORE.concat(all.map(href)).map(p=>'  <url><loc>'+SITE+p+'</loc></url>').join('\n')+
  '\n</urlset>\n';
 files['weapons/manifest.json']=JSON.stringify({schema_version:1,weapon_ids:all.map(w=>w.id)},null,2)+'\n';
 return files;
}
module.exports={generateSite,makeProfile,makeLibrary,similarWeapons};

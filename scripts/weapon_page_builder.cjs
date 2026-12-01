/* CreeperMinion: pure static weapon-page generator.
   One source of truth: content/weapon-stats.json.
   Run using scripts/generate_weapon_pages.cjs or the site sync workflow. */
'use strict';
const SITE='https://creeperminion.com';
const CORE=['/','/armory/','/statistics/','/wheel/','/compare/','/weapons/'];
const METRICS=[
  ['max_damage','Maximum damage'],['min_damage','Minimum damage'],
  ['penetration','Penetration'],['range','Range'],
  ['fire_rate','Fire rate'],['muzzle_velocity','Muzzle velocity'],
  ['magazine_size','Magazine size'],['reload_speed','Reload speed'],
  ['walk_speed','Walk speed']
];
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
 '<script src="/sidebar.js" defer></script>\n'+
 (directory?'<script src="/weapons/library.js" defer></script>\n':'')+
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
const FLAGS={'australia':'🇦🇺','austria':'🇦🇹','belgium':'🇧🇪','brazil':'🇧🇷','canada':'🇨🇦','china':'🇨🇳','croatia':'🇭🇷','czech republic':'🇨🇿','czechia':'🇨🇿','finland':'🇫🇮','france':'🇫🇷','germany':'🇩🇪','west germany':'🇩🇪','israel':'🇮🇱','italy':'🇮🇹','japan':'🇯🇵','north korea':'🇰🇵','norway':'🇳🇴','poland':'🇵🇱','russia':'🇷🇺','south africa':'🇿🇦','south korea':'🇰🇷','switzerland':'🇨🇭','turkey':'🇹🇷','united kingdom':'🇬🇧','united states':'🇺🇸','spain':'🇪🇸','sweden':'🇸🇪','netherlands':'🇳🇱','denmark':'🇩🇰','india':'🇮🇳','ukraine':'🇺🇦','taiwan':'🇹🇼','iran':'🇮🇷','pakistan':'🇵🇰','argentina':'🇦🇷','mexico':'🇲🇽','singapore':'🇸🇬','indonesia':'🇮🇩','philippines':'🇵🇭','new zealand':'🇳🇿','portugal':'🇵🇹'};
const valueHTML=v=>txt(v)==='—'?'<span class="wp-empty">—</span>':e(txt(v));
function originHTML(value){
 if(txt(value)==='—')return valueHTML(value);
 // Historic states without exact emoji flags use a neutral flag.
 return String(value).split(/\s*\/\s*/).map(part=>{
  const name=part.trim(),flag=FLAGS[name.toLowerCase()]||'🏳️';
  return '<span class="wp-origin"><span class="wp-flag" aria-hidden="true">'+flag+'</span><span>'+e(name)+'</span></span>';
 }).join('<span class="wp-origin-divider" aria-hidden="true">/</span>');
}
const DETAIL_FIELDS=[['country_of_origin','Country of origin'],['year_introduced','Year introduced'],['fire_modes','Fire modes'],['weapon_family','Weapon family'],['real_world_designation','Real-world designation'],['previous_in_game_names','Previous in-game names']];
function detailSection(w){
 return '<section class="wp-section wp-details-section" aria-labelledby="wp-details"><div class="wp-section-row"><div><p class="wp-kicker">WEAPON INTEL</p><h2 id="wp-details">Weapon Details</h2></div></div><dl class="wp-detail-grid">'+DETAIL_FIELDS.map(([key,label])=>'<div class="wp-detail"><dt>'+e(label)+'</dt><dd>'+(key==='country_of_origin'?originHTML(w[key]):valueHTML(w[key]))+'</dd></div>').join('')+'</dl></section>';
}
function overviewSection(w){
 const overview=String(w.description??'').trim();
 return '<section class="wp-section wp-overview-section" aria-labelledby="wp-overview"><div class="wp-section-row"><div><p class="wp-kicker">WEAPON PROFILE</p><h2 id="wp-overview">Overview</h2></div></div><div class="wp-overview'+(overview?'':' wp-overview-empty')+'"><p>'+e(overview||'A full overview for this weapon is still being written.')+'</p></div></section>';
}
// Fixed scale across weapons; unknown multipliers are never assumed to be 1.00x.
function multiplier(value){
 const raw=String(value??'').trim(),m=raw.match(/^(\d+(?:\.\d+)?|\.\d+)\s*[x×]?$/i),n=m?Number(m[1]):NaN;
 if(!Number.isFinite(n))return {heat:'unknown',value:raw||'—'};
 return {heat:n<1?'low':n===1?'base':n<1.25?'mid':n<1.5?'high':n<2?'very-high':'max',value:n.toFixed(2)+'x'};
}
function damageSection(w){
 const head=multiplier(w.headshot_mult),torso=multiplier(w.torso_mult),limb=multiplier(w.limb_mult);
 const zone=(part,m,shapes)=>'<g class="wp-zone wp-heat-'+m.heat+'" data-zone="'+part+'">'+shapes+'</g>';
 // Original block-character silhouette. Accessible values are in the legend.
 const figure='<svg class="wp-hit-figure" viewBox="0 0 280 290" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="wp-hit-unknown" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#293747"/><path d="M0 0V7" stroke="#526276" stroke-width="2"/></pattern></defs><g class="wp-hit-guides" fill="none"><circle cx="140" cy="145" r="119"/><circle cx="140" cy="145" r="91"/><path d="M140 10V280M10 145H270"/></g><ellipse class="wp-hit-shadow" cx="140" cy="270" rx="82" ry="10"/>'+
 zone('limbs',limb,'<path class="wp-zone-shape" d="M88 166 L139 166 L124 252 L77 259 L66 249 Z"/><path class="wp-zone-shape" d="M141 166 L192 166 L214 249 L203 259 L156 252 Z"/><path class="wp-zone-shape" d="M77 82 L98 90 L82 144 L40 172 L23 140 L65 91 Z"/><path class="wp-zone-shape" d="M203 82 L215 91 L257 140 L240 172 L198 144 L182 90 Z"/><path class="wp-zone-shine" d="M77 89 L88 94 L72 137 L36 160 L29 143 Z M203 89 L192 94 L208 137 L244 160 L251 143 Z M89 180 L103 180 L84 251 L73 247 Z M191 180 L177 180 L196 251 L207 247 Z"/>')+
 zone('torso',torso,'<path class="wp-zone-shape" d="M84 75 L196 75 L192 167 Q191 175 184 178 L96 178 Q89 175 88 167 Z"/><path class="wp-zone-shine" d="M86 77 H194 L184 89 H97 Z M88 80 L101 94 V171 L96 171 Z"/>')+
 zone('head',head,'<rect class="wp-zone-shape" x="100" y="20" width="80" height="61" rx="13"/><path class="wp-zone-shine" d="M113 23 H166 Q176 23 177 33 H103 Q105 25 113 23 Z"/><path class="wp-face" d="M124 48 V53 M156 48 V53 M129 62 Q140 70 151 62"/>')+'</svg>';
 const legend=[['Headshot multiplier',head],['Body multiplier',torso],['Limb multiplier',limb]].map(([label,m])=>'<div class="wp-mult-row"><span class="wp-mult-swatch wp-heat-'+m.heat+'" aria-hidden="true"></span><dt>'+label+'</dt><dd>'+e(m.value)+'</dd></div>').join('');
 return '<section class="wp-section wp-damage-section" aria-labelledby="wp-damage"><div class="wp-section-row"><div><p class="wp-kicker">HIT ZONES</p><h2 id="wp-damage">Damage Profile</h2></div></div><div class="wp-damage-panel"><div class="wp-hit-art">'+figure+'<span class="wp-hit-caption">PHANTOM FORCES / DAMAGE MULTIPLIERS</span></div><div class="wp-mult-copy"><dl class="wp-mult-list">'+legend+'</dl><p class="wp-mult-explainer">Cool blue marks baseline damage; brighter purple marks higher multipliers. Hatched areas have no numeric data yet.</p></div></div></section>';
}

function makeProfile(w,all,curated){
 const classText=[w.slot,w.class].filter(Boolean).join(' / ');
 const description=w.weapon+' Phantom Forces '+classText+
  (w.unlock_rank!=null?', unlock rank '+w.unlock_rank:'')+
  (w.rating?', '+w.rating+' tier':'')+
  '. Explore weapon stats, details and related guns at CreeperMinion.';
 const img=safeImg(w.thumbnail);
 const art=img?'<img src="'+e(img)+'" alt="'+e(w.weapon)+' weapon image" loading="eager">':'<span class="wp-image-missing" aria-hidden="true">◇</span>';
 const facts=[
   ['SLOT',w.slot],['CLASS',w.class],['TIER',w.rating],['UNLOCK',w.unlock_rank]
 ].map(([label,v])=>'<div><span>'+label+'</span><strong>'+e(txt(v))+'</strong></div>').join('');
 const stats=METRICS.map(([key,label])=>'<div class="wp-stat"><dt>'+e(label)+'</dt><dd>'+valueHTML(w[key])+'</dd></div>').join('');
 const curatedEntry=(curated||[]).find(v=>slug(v.id||v.name)===w.id);
 const videos=(curatedEntry?.videos||[]).filter(v=>v.title&&safeVideo(v.url));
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
 const hero='<section class="wp-hero"><div class="wp-hero-copy"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / WEAPON PROFILE</p>'+
 '<p class="wp-class">'+e(classText.toUpperCase())+'</p><h1>'+e(w.weapon)+'</h1>'+
 '<div class="wp-badges">'+badge(w)+'<span class="wp-rank">UNLOCK RANK '+e(txt(w.unlock_rank))+'</span></div>'+
 '<p class="wp-description">Stats, tier and weapon details in one place.</p>'+
 '<div class="wp-hero-links"><a class="wp-primary-button" href="/compare/?left='+encodeURIComponent(w.id)+'">COMPARE THIS WEAPON ↗</a>'+
 '<a class="wp-secondary-button" href="/statistics/?weapon='+encodeURIComponent(w.id)+'">VIEW IN STATISTICS</a></div></div>'+
 '<div class="wp-hero-image">'+art+'<span>CREEPERMINION / WEAPON INTEL</span></div></section>'+
 '<div class="wp-strip">'+facts+'</div>';
 const content=hero+overviewSection(w)+detailSection(w)+damageSection(w)+
 '<section class="wp-section wp-stats-section" aria-labelledby="wp-stats"><div class="wp-section-row"><div>'+
 '<p class="wp-kicker">THE NUMBERS</p><h2 id="wp-stats">'+e(w.weapon)+' stats</h2></div><a href="/statistics/">FULL DATABASE ↗</a></div>'+
 '<dl class="wp-stat-grid">'+stats+'</dl>'+
 '</section>'+
 related+videosHTML+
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
 '<div class="wp-library-grid">'+weapons.map(w=>'<a class="wp-library-card" href="'+href(w)+'" data-search="'+e([w.weapon,w.class,w.slot,w.rating].join(' ').toLowerCase())+'">'+
 '<span class="wp-library-art">'+(safeImg(w.thumbnail)?'<img src="'+e(safeImg(w.thumbnail))+'" alt="" loading="lazy">':'◇')+'</span>'+
 '<strong>'+e(w.weapon)+'</strong><small>RANK '+e(txt(w.unlock_rank))+'</small>'+badge(w)+'</a>').join('')+'</div></section>').join('');
 const body='<section class="wp-library-hero"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / THE CATALOG</p>'+
 '<h1>WEAPON <em>LIBRARY</em></h1><p>Find every gun in the CreeperMinion database, view its stats or compare it with another.</p>'+
 '<div class="wp-library-counter"><strong>'+all.length+'</strong><span>WEAPONS<br>CATALOGED</span></div></section>'+
 '<div class="wp-library-tools"><label for="wp-library-search">FIND A WEAPON</label>'+
 '<input id="wp-library-search" type="search" placeholder="Search guns or classes…" autocomplete="off">'+
 '<span id="wp-library-count" aria-live="polite">'+all.length+' WEAPONS</span></div>'+
 '<div class="wp-library-sections">'+blocks+'</div>'+
 '<p class="wp-library-noresult" id="wp-library-noresult" hidden>No matching weapons. Try another search.</p>'+
 '<aside class="wp-cta"><div><p>CAN’T DECIDE?</p><strong>Explore the complete stats or compare two weapons</strong></div>'+
 '<div class="wp-cta-actions"><a href="/statistics/">STATISTICS</a><a href="/compare/">COMPARE WEAPONS ↗</a></div></aside>';
 return wrap('Phantom Forces Weapon Library — '+all.length+' Guns | CreeperMinion',
  'Browse '+all.length+' Phantom Forces weapon profiles with stats, unlock ranks, tiers, and links to direct comparisons.',
  '/weapons/','', 'Weapon Library',body,true);
}
function generateSite(db,curated){
 const all=(Array.isArray(db?.weapons)?db.weapons:[]).filter(w=>w&&String(w.weapon||'').trim()&&/^[a-z0-9]+$/.test(w.id||''));
 if(!all.length)throw new Error('No valid weapon records');
 const ids=new Set();
 for(const w of all){if(ids.has(w.id))throw new Error('Duplicate weapon ID '+w.id);ids.add(w.id);}
 const files={'weapons/index.html':makeLibrary(all)};
 const extra=curated&&Array.isArray(curated.weapons)?curated.weapons:[];
 for(const w of all) files['weapons/'+w.id+'/index.html']=makeProfile(w,all,extra);
 files['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n'+
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  CORE.concat(all.map(href)).map(p=>'  <url><loc>'+SITE+p+'</loc></url>').join('\n')+
  '\n</urlset>\n';
 files['weapons/manifest.json']=JSON.stringify({schema_version:1,weapon_ids:all.map(w=>w.id)},null,2)+'\n';
 return files;
}
module.exports={generateSite,makeProfile,makeLibrary,similarWeapons};

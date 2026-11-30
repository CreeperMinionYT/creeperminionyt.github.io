/* CreeperMinion: pure static weapon-page generator.
   One source of truth: content/weapon-stats.json.
   Run using scripts/generate_weapon_pages.cjs or the site sync workflow. */
'use strict';
const SITE='https://creeperminion.com';
const CORE=['/','/armory/','/statistics/','/wheel/','/compare/','/weapons/'];
const METRICS=[
  ['max_damage','Maximum damage'],['min_damage','Minimum damage'],
  ['headshot_mult','Headshot multiplier'],['range','Range'],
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
 try{
  const u=new URL(x);
  return u.protocol==='https:'&&['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname)?u.href:'';
 }catch{return '';}
};
const tiers={S:1,A:1,B:1,C:1,D:1,F:1};
const badge=w=>tiers[String(w.rating||'').toUpperCase()]
 ? '<span class="wp-tier wp-tier-'+e(String(w.rating).toLowerCase())+'">'+e(String(w.rating).toUpperCase())+'</span>':'';
const wrap=(title,desc,path,img,heading,inside,directory=false)=>{
 const url=SITE+path;
 const ld={'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
   {'@type':'ListItem','position':1,'name':'Home','item':SITE+'/'},
   {'@type':'ListItem','position':2,'name':'Weapon Library','item':SITE+'/weapons/'}
 ]};
 if(!directory)ld.itemListElement.push({'@type':'ListItem','position':3,'name':heading,'item':url});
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
 '<nav class="wp-crumb" aria-label="Breadcrumb"><a href="/">HOME</a><span>/</span>'+
 (directory?'<span aria-current="page">WEAPON LIBRARY</span>':'<a href="/weapons/">WEAPON LIBRARY</a><span>/</span><span aria-current="page">'+e(heading)+'</span>')+
 '</nav>\n<main>'+inside+'</main>\n'+
 '<footer class="wp-footer"><span>CreeperMinion · Phantom Forces</span><a href="/weapons/">Weapon Library</a>'+
 '<a href="/compare/">Compare Weapons</a><a href="https://www.youtube.com/@creeper_minion" rel="noopener noreferrer" target="_blank">YouTube ↗</a></footer>\n'+
 '</div></body></html>\n';
};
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
 const stats=METRICS.map(([key,label])=>'<div class="wp-stat"><dt>'+e(label)+'</dt><dd>'+e(txt(w[key]))+'</dd></div>').join('');
 let sentence=e(w.weapon)+' is a '+e(classText||'weapon')+' in Phantom Forces.';
 if(w.unlock_rank!=null)sentence+=' Its unlock rank is '+e(w.unlock_rank)+'.';
 if(w.rating)sentence+=' Its CreeperMinion tier is '+e(w.rating)+'.';
 const factual=METRICS.filter(([key])=>w[key]!=null&&String(w[key]).trim()!=='').slice(0,4);
 if(factual.length)sentence+=' Its stats include '+factual.map(([key,label])=>e(label.toLowerCase())+' '+e(txt(w[key]))).join(', ')+'.';
 const notes=String(w.notes||'').trim();
 const notesSection=notes?
 '<section class="wp-section" aria-labelledby="wp-notes"><p class="wp-kicker">CREATOR NOTES</p>'+
 '<h2 id="wp-notes">Weapon notes</h2><div class="wp-notes">'+e(notes)+'</div></section>':'';
 const curatedEntry=(curated||[]).find(v=>slug(v.id||v.name)===w.id);
 const videos=(curatedEntry?.videos||[]).filter(v=>v.title&&safeVideo(v.url));
 const videosHTML=videos.length?
 '<section class="wp-section" aria-labelledby="wp-videos"><p class="wp-kicker">CREEPERMINION VIDEOS</p>'+
 '<h2 id="wp-videos">See '+e(w.weapon)+' in action</h2><div class="wp-video-grid">'+
 videos.map(v=>'<a class="wp-video" href="'+e(safeVideo(v.url))+'" target="_blank" rel="noopener noreferrer">'+
 '<span aria-hidden="true">▶</span><strong>'+e(v.title)+'</strong><span>WATCH ↗</span></a>').join('')+
 '</div></section>':'';
 const peers=all.filter(x=>x.id!==w.id && x.class===w.class && x.slot===w.slot)
  .sort((a,b)=>Math.abs(Number(a.unlock_rank??0)-Number(w.unlock_rank??0))-Math.abs(Number(b.unlock_rank??0)-Number(w.unlock_rank??0))||a.weapon.localeCompare(b.weapon)).slice(0,4);
 const related=peers.length?'<section class="wp-section" aria-labelledby="wp-related">'+
 '<div class="wp-section-row"><div><p class="wp-kicker">MORE FROM THIS CLASS</p><h2 id="wp-related">'+e(w.class||'Related weapons')+'</h2></div>'+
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
 const content=hero+
 '<section class="wp-section wp-stats-section" aria-labelledby="wp-stats"><div class="wp-section-row"><div>'+
 '<p class="wp-kicker">THE NUMBERS</p><h2 id="wp-stats">'+e(w.weapon)+' stats</h2></div><a href="/statistics/">FULL DATABASE ↗</a></div>'+
 '<dl class="wp-stat-grid">'+stats+'</dl>'+
 '<div class="wp-overview"><h3>At a glance</h3><p>'+sentence+'</p></div></section>'+
 notesSection+videosHTML+related+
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
module.exports={generateSite,makeProfile,makeLibrary};

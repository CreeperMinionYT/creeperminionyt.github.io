/* CreeperMinion: pure static weapon-page generator.
   One source of truth: content/weapon-stats.json.
   Run using scripts/generate_weapon_pages.cjs or the site sync workflow. */
'use strict';
const {details,stats}=require('./weapon_profile_panels.cjs');
// Bump when weapons/*.js or weapons/*.css change, so browsers holding an old copy fetch the new one.
const ASSET_V='20261229c';
// Shots to kill a full-health (100 HP) player at the listed max and min damage.
// Only plain numbers are used, so pellet shotguns and unknown multipliers stay out.
const HP=100;
const plainNum=v=>{const t=String(v??'').trim().replace(/x$/i,'');return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)?Number(t):null;};
const shots=(dmg,mult)=>dmg&&mult?Math.max(1,Math.ceil(HP/(dmg*mult)-1e-9)):null;
function shotsToKill(w){
 const max=plainNum(w.max_damage),min=plainNum(w.min_damage);
 if(max==null||min==null)return '';
 const zones=[['Head',plainNum(w.headshot_mult)],['Body',plainNum(w.torso_mult)],['Limb',plainNum(w.limb_mult)]];
 if(!zones.some(([,m])=>m))return '';
 const rows=[['At max damage',max],['At min damage',min]].map(([label,d])=>'<tr><th scope="row">'+label+' <small>'+e(d)+'</small></th>'+
  zones.map(([,m])=>{const n=shots(d,m);return '<td'+(n===1?' class="wp-stk-one"':'')+'>'+(n==null?'<span class="wp-empty">—</span>':n)+'</td>';}).join('')+'</tr>').join('');
 return '<section class="wp-section" aria-labelledby="wp-stk"><div class="wp-section-row"><div><p class="wp-kicker">BREAKPOINTS</p><h2 id="wp-stk">Shots to kill</h2></div><a href="/compare/?left='+encodeURIComponent(w.id)+'">COMPARE ↗</a></div>'+
  '<div class="wp-stk"><table><thead><tr><th scope="col"><span class="wp-sr">Damage</span></th>'+zones.map(([z])=>'<th scope="col">'+z+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>'+
  '<p>Hits needed on a full-health player (100 HP) with stock stats. Attachments and ammo can change these.</p></div></section>';
}

const SITE='https://creeperminion.com';
const CORE=['/','/builds/','/ranks/','/videos/','/armory/','/statistics/','/wheel/','/compare/','/weapons/','/tier-lists/'];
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
// YouTube ID from a watch, Shorts or youtu.be link, for the video's own thumbnail.
const videoId=x=>(String(x||'').match(/(?:[?&]v=|youtu\.be\/|\/shorts\/)([A-Za-z0-9_-]{11})/)||[])[1]||'';
// A video's builds page lives at /builds/<ID from the Videos tab>/.
const videoSlug=v=>/^[a-z0-9][a-z0-9-]{1,79}$/.test(String(v?.id||''))?v.id:'';
// Videos tab Status: Older marks a build from an old script that Blake is still reviewing.
const isOlder=v=>v?.status==='older';
const kindLabel=v=>(isOlder(v)?'OLDER ':'')+(isShort(v)?'SHORT':'VIDEO');
const videoPage=v=>videoSlug(v)?'/builds/'+videoSlug(v)+'/':'';
const isShort=v=>/\/shorts\//.test(String(v?.url||''))||/\bshort\b/i.test(String(v?.kind||''));
const videoThumb=v=>safeImg(v?.thumbnail)||(videoId(v?.url)?'https://i.ytimg.com/vi/'+videoId(v.url)+'/hqdefault.jpg':'');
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
 '<link rel="stylesheet" href="/sidebar.css"><link rel="stylesheet" href="/weapons/weapons.css?v='+ASSET_V+'">\n'+
 (directory?'':'<link rel="stylesheet" href="/weapons/profile-panels.css?v='+ASSET_V+'">\n')+
 '<script src="/sidebar.js" defer></script>\n'+
 '<script src="/weapons/library.js?v='+ASSET_V+'" defer></script>\n'+
 '<script src="/weapons/channel-videos.js?v='+ASSET_V+'" defer></script>\n'+
 (/class="wp-(?:build|abuild|profile-build)[" ]/.test(inside)?'<script src="/weapons/share-card.js?v='+ASSET_V+'" defer></script>\n':'')+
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
// Secondaries list no underbarrel.
const buildSlots=(b,w)=>'<dl class="wp-build-slots">'+(w?.slot==='Secondary'?BUILD_SLOTS.filter(([k])=>k!=='underbarrel'):BUILD_SLOTS).map(([key,label])=>{
 const part=b.slots?.[key];
 if(!part)throw new Error('Build '+b.weapon+' is missing '+key);
 return '<div'+(part==='Default'?' class="wp-build-stock"':'')+'><dt>'+label+'</dt><dd>'+e(part)+'</dd></div>';
}).join('')+'</dl>';
// Stock comparisons use the live database, so they follow later balance changes.
// Compact card for /builds/: gun, themes and a small clickable thumbnail of the video it came from, then the slots.
function buildCard(b,w,v){
 const url=v?(safeVideo(v.url)||CHANNEL_VIDEOS):'',img=v?videoThumb(v):'';
 const thumb=v?'<a class="wp-build-vthumb'+(img?'':' wp-build-vthumb-none')+(isShort(v)?' wp-build-vthumb-short':'')+'" href="'+e(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+e((safeVideo(v.url)?'Watch ':'Find ')+v.title+' on YouTube')+'" title="'+e(v.title)+'">'+
  (img?'<img src="'+e(img)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'<b aria-hidden="true">▶</b></a>':'';
 return '<article class="wp-build" id="'+e(b.anchor||w.id)+'" data-theme="'+e(themesOf(b).join(' '))+'"><a class="wp-build-art" href="'+href(w)+'">'+(safeImg(w.thumbnail)?'<img src="'+e(safeImg(w.thumbnail))+'" alt="" loading="lazy">':'')+badge(w)+'</a>'+
 '<div class="wp-build-head"><div class="wp-build-title">'+(themesOf(b).length?'<div class="wp-theme-row">'+themePills(b)+'</div>':'')+'<h2><a href="'+href(w)+'">'+e(w.weapon)+'</a></h2><p>'+e(w.class)+' · Rank '+e(txt(w.unlock_rank))+'</p></div>'+thumb+'</div>'+
 buildSlots(b,w)+'</article>';
}
// Build themes. A build's theme is a colour-coded tag; content files use the keys.
// A build has one main theme and may add extra theme keys in tags (e.g. a low recoil build that is also suppressed).
const THEMES={'low-recoil':'Low recoil','mobility':'Mobility','ttk':'Time to kill','long-range':'Long range','cqb':'Close quarters',
 'stealth':'Stealth','hipfire':'Hipfire','wallbang':'Wallbang'};
const themesOf=b=>[...new Set([b.theme,...(b.tags||[])].filter(Boolean))];
const themePills=b=>themesOf(b).map(themePill).join('');
const CHANNEL_VIDEOS='https://www.youtube.com/@creeper_minion/videos';
function themePill(t){if(!THEMES[t])throw new Error('Unknown build theme '+t);return '<span class="wp-theme wp-theme-'+t+'">'+e(THEMES[t])+'</span>';}
const SECONDARY_SLOTS=BUILD_SLOTS.filter(([k])=>k!=='underbarrel');
// Compact slot list for alternate builds. Blank slots stay hidden.
const altSlots=(slots,keys)=>'<dl class="wp-abuild-slots">'+keys.filter(([k])=>slots?.[k]).map(([k,label])=>
 '<div'+(slots[k]==='Default'?' class="wp-build-stock"':'')+'><dt>'+label+'</dt><dd>'+e(slots[k])+'</dd></div>').join('')+'</dl>';
// A video build in the all-builds list links to its video's builds page.
const altFrom=v=>v?'<a class="wp-abuild-from" href="'+e((videoPage(v)||'/builds/')+(v.anchor?'#'+v.anchor:''))+'"><small>FROM THE '+kindLabel(v)+'</small> '+e(v.title)+' ↗</a>':'';
const altBuild=(b,keys)=>'<div class="wp-abuild'+(b.from?' wp-abuild-video':'')+'" data-theme="'+e(themesOf(b).join(' '))+'"><div class="wp-theme-row">'+themePills(b)+'</div>'+altSlots(b.slots,keys)+altFrom(b.from)+'</div>';
// content/weapon-videos.json entries with an id can be the source of a build card.
// Without a published URL the card links to the channel's videos instead.
function videoCard(v){
 if(!v)return '';
 const url=safeVideo(v.url)||CHANNEL_VIDEOS,img=videoThumb(v);
 return '<a class="wp-vsource" href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+
  (img?'<img src="'+e(img)+'" alt="" loading="lazy" onerror="this.remove()">':'')+
  '<span><small>FROM THE '+(isShort(v)?'SHORT':'VIDEO')+'</small><strong>'+e(v.title)+'</strong><em>'+(safeVideo(v.url)?'WATCH ON YOUTUBE ↗':'FIND IT ON YOUTUBE ↗')+'</em></span></a>';
}
// /builds/ group header: the video's thumbnail and title, then every build from it.
function videoHeader(v,count){
 const label=count+(count===1?' BUILD':' BUILDS');
 if(!v)return '<div class="wp-vhead wp-vhead-none"><small>MORE CREEPERMINION BUILDS · '+label+'</small></div>';
 const url=safeVideo(v.url)||CHANNEL_VIDEOS,short=isShort(v);
 return '<a class="wp-vhead'+(short?' wp-vhead-short':'')+'" href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+
  '<small>FROM THE '+(short?'SHORT':'VIDEO')+' · '+label+'</small><strong>'+e(v.title)+'</strong><em>'+(safeVideo(v.url)?'WATCH ↗':'FIND IT ↗')+'</em></a>';
}
const ORDER=['Assault Rifle','Battle Rifle','Carbine','PDW','DMR','LMG','Sniper Rifle','Shotgun','Pistol','Machine Pistol','Revolver','Other'];
// Secondary alternate builds are keyed by name; this matches the importer's weapon ID slug.
const nameId=n=>String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
const secondaryFor=(g,all)=>all.find(w=>w.slot==='Secondary'&&w.id===nameId(g.name))||null;
// Primary classes first, then secondary, each in ORDER.
const groupKey=w=>(w.slot||'Other')+' / '+(w.class||'Other');
const byGroup=(a,b)=>{const [sa,ca]=a.split(' / '),[sb,cb]=b.split(' / ');return sa===sb?byOrder(ca,cb):sa.localeCompare(sb);};
const byOrder=(a,b)=>((ORDER.indexOf(a)+99)%99)-((ORDER.indexOf(b)+99)%99)||a.localeCompare(b);
// When a gun has the same parts in more than one video, keep the newest video's build
// (by the Videos tab's Date; undated videos count as oldest, ties go to the later row).
function newestBuilds(builds,videos){
 const list=videos?.videos||[],at=new Map(list.map((v,i)=>[v.id,i])),date=new Map(list.map(v=>[v.id,v.date||'']));
 const key=b=>b.weapon+'|'+JSON.stringify(Object.entries(b.slots||{}).filter(([,v])=>v).sort());
 const rank=b=>[date.get(b.video)||'',at.get(b.video)??-1];
 const newer=(a,b)=>{const [da,ia]=rank(a),[db,ib]=rank(b);return da!==db?da>db:ia>ib;};
 const best=new Map();
 for(const b of builds){const k=key(b),cur=best.get(k);if(!cur||newer(b,cur))best.set(k,b);}
 const keep=new Set(best.values());
 return builds.filter(b=>keep.has(b));
}
// Every gun's builds: video builds first, each linking to its video, then the alternate builds.
function altSection(alt,all,builds=[],videos=null){
 if(!alt&&!builds.length)return '';
 const byId=new Map(all.map(w=>[w.id,w])),groups=new Map(),vids=new Map((videos?.videos||[]).filter(v=>v.id).map(v=>[v.id,v]));
 const fromVideo=new Map();
 for(const b of newestBuilds(builds,videos).sort((a,b)=>(isOlder(vids.get(a.video))?1:0)-(isOlder(vids.get(b.video))?1:0))){const v=b.video?vids.get(b.video):null;if(!fromVideo.has(b.weapon))fromVideo.set(b.weapon,[]);
  fromVideo.get(b.weapon).push({...b,from:v?{...v,anchor:b.anchor||b.weapon}:null});}
 const withVideo=(id,list)=>[...(fromVideo.get(id)||[]),...(list||[])];
 const seen=new Set();
 const add=(kind,g,w)=>{if(!g.builds.length)return;const k=(kind==='p'?'Primary':'Secondary')+' / '+((w&&w.class)||g.class||'Other');if(!groups.has(k))groups.set(k,[]);groups.get(k).push([kind,g,w]);if(w)seen.add(w.id);};
 for(const g of alt?.primaries||[]){const w=byId.get(g.weapon);if(!w)continue;add('p',{...g,builds:withVideo(w.id,g.builds)},w);}
 for(const g of alt?.secondaries||[]){const w=secondaryFor(g,all);add('s',{...g,builds:w?withVideo(w.id,g.builds):(g.builds||[])},w);}
 for(const [id,list] of fromVideo){const w=byId.get(id);if(!w||seen.has(id))continue;add(w.slot==='Secondary'?'s':'p',{weapon:id,name:w.weapon,class:w.class,rank:w.unlock_rank,builds:list},w);}
 const keys=[...groups.keys()].sort(byGroup);
 const card=([kind,g,w])=>{
  const name=w?w.weapon:g.name,rank=w?w.unlock_rank:g.rank,img=w?safeImg(w.thumbnail):'';
  const themes=[...new Set(g.builds.flatMap(themesOf))].join(' ');
  const search=[name,w?.class,g.class,w?.previous_in_game_names,...g.builds.flatMap(b=>[...themesOf(b).map(t=>THEMES[t]),...Object.values(b.slots||{}),b.from?.title])].filter(Boolean).join(' ').toLowerCase();
  return '<article class="wp-agun" data-search="'+e(search)+'" data-themes="'+e(themes)+'"><div class="wp-agun-head">'+(img?'<img src="'+e(img)+'" alt="" loading="lazy">':'')+
   '<div><h4>'+(w?'<a href="'+href(w)+'">'+e(name)+'</a>':e(name))+'</h4><p>Rank '+e(txt(rank))+(g.builds.length>1?' · '+g.builds.length+' builds':'')+'</p></div></div>'+
   g.builds.map(b=>altBuild(b,kind==='p'?BUILD_SLOTS:SECONDARY_SLOTS)).join('')+'</article>';
 };
 const cats=keys.map((k,i)=>{
  const items=groups.get(k).sort((a,b)=>((a[2]?.unlock_rank??a[1].rank??999)-(b[2]?.unlock_rank??b[1].rank??999)));
  return '<details class="wp-acat"><summary><span class="wp-kicker">WEAPON CATEGORY</span><span class="wp-acat-title">'+e(k)+'</span><span class="wp-acat-count">'+items.length+' GUNS</span></summary>'+
   '<div class="wp-agun-grid">'+items.map(card).join('')+'</div></details>';
 }).join('');
 return '<section class="wp-alt" id="alternate" aria-labelledby="wp-alt-title"><div class="wp-section-row"><div><p class="wp-kicker">EVERY GUN</p>'+
  '<h2 id="wp-alt-title">All builds</h2></div></div>'+
  '<p class="wp-alt-intro">Every build for every gun, grouped by class. Builds from the videos come first and link to their video. Optics are a personal choice and lasers are optional.</p>'+
  '<div class="wp-library-tools"><label for="wp-abuild-search">FIND A BUILD</label>'+
  '<input id="wp-abuild-search" type="search" placeholder="Gun, class, attachment or video…" autocomplete="off">'+
  '<span id="wp-abuild-count" aria-live="polite"></span></div>'+
  '<div class="wp-acats">'+cats+'</div>'+
  '<p class="wp-library-noresult" id="wp-abuild-noresult" hidden>No matching builds. Try another search.</p></section>';
}
const themeBar=()=>'<div class="wp-theme-bar" role="group" aria-label="Filter builds by theme"><span>THEMES</span>'+
 Object.entries(THEMES).map(([k,l])=>'<button type="button" class="wp-theme wp-theme-'+k+'" data-theme-filter="'+k+'" aria-pressed="false">'+e(l)+'</button>').join('')+'</div>';
// Builds grouped by their video, in the Videos tab's order; builds with no video come last.
function videoGroups(builds,all,videos){
 const vids=new Map((videos?.videos||[]).filter(v=>v.id).map(v=>[v.id,v]));
 const cards=builds.map(b=>[b,all.find(w=>w.id===b.weapon)]).sort((a,b)=>(a[1].unlock_rank??999)-(b[1].unlock_rank??999));
 const byVideo=new Map();
 for(const c of cards){const k=c[0].video||'';if(!byVideo.has(k))byVideo.set(k,[]);byVideo.get(k).push(c);}
 const order=[...vids.keys()];
 const old=id=>isOlder(vids.get(id))?1:0;
 return [...byVideo.entries()].sort((a,b)=>old(a[0])-old(b[0])||((order.indexOf(a[0])+999)%999)-((order.indexOf(b[0])+999)%999)).map(([id,list])=>({video:vids.get(id)||null,list}));
}
// One tile per video on /builds/: its thumbnail, title and guns, linking to the video's builds page.
function videoTile(g){
 const v=g.video,page=videoPage(v),img=videoThumb(v),gun=g.list[0][1],short=isShort(v);
 const themes=[...new Set(g.list.flatMap(([b])=>themesOf(b)))].join(' ');
 const guns=g.list.map(([,w])=>w.weapon);
 return '<a class="wp-vtile'+(short?' wp-vtile-short':'')+'" href="'+e(page)+'" data-theme="'+e(themes)+'">'+
  // A Short's portrait thumbnail sits whole over a blurred copy of itself.
  '<span class="wp-vtile-art'+(img?(short?' wp-vtile-portrait':''):' wp-vtile-gun')+'">'+(img?(short?'<img class="wp-vtile-blur" src="'+e(img)+'" alt="" loading="lazy">':'')+'<img src="'+e(img)+'" alt="" loading="lazy" onerror="this.remove()">':(safeImg(gun?.thumbnail)?'<img src="'+e(safeImg(gun.thumbnail))+'" alt="" loading="lazy">':''))+
  '<b>'+g.list.length+(g.list.length===1?' BUILD':' BUILDS')+'</b></span>'+
  '<span class="wp-vtile-text"><small>'+kindLabel(v)+'</small><strong>'+e(v.title)+'</strong><em>'+e(guns.slice(0,4).join(' · ')+(guns.length>4?' +'+(guns.length-4):''))+'</em></span></a>';
}
function makeBuilds(builds,all,alt,videos){
 const groups=videoGroups(builds,all,videos);
 const tiles=groups.filter(g=>g.video&&videoPage(g.video)).map(videoTile).join('');
 const loose=groups.filter(g=>!g.video||!videoPage(g.video)).flatMap(g=>g.list);
 const looseHTML=loose.length?'<div class="wp-vgroup"><div class="wp-vhead wp-vhead-none"><small>MORE CREEPERMINION BUILDS · '+loose.length+(loose.length===1?' BUILD':' BUILDS')+'</small></div><div class="wp-build-grid">'+loose.map(([b,w])=>buildCard(b,w,null)).join('')+'</div></div>':'';
 const body='<section class="wp-library-hero wp-build-hero"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / LOADOUTS</p>'+
 '<h1>WEAPON <em>BUILDS</em></h1><p>Pick a video to see every build from it, or search all builds for every gun below. Each build is tagged by what it is good at.</p>'+
 '<p class="wp-build-jump"><a href="#alternate">Search all builds ↓</a></p>'+'</section>'+themeBar()+
 '<section class="wp-library-section" aria-labelledby="wp-vbuilds"><div class="wp-section-row"><div><p class="wp-kicker">CREEPERMINION</p><h2 id="wp-vbuilds">From the videos</h2></div><span>'+builds.length+' BUILDS · '+groups.filter(g=>g.video&&videoPage(g.video)).length+' VIDEOS</span></div>'+
 '<div class="wp-vtile-grid">'+tiles+'</div>'+looseHTML+'</section>'+
 altSection(alt,all,builds,videos);
 return wrap('Phantom Forces Builds: Loadouts for Every Gun | CreeperMinion','Phantom Forces builds with every attachment slot: setups from CreeperMinion videos and themed builds for every primary and secondary.','/builds/','/assets/resources/share-card.jpg','Builds',body,true)
  .replace('<span aria-current="page">WEAPON LIBRARY</span>','<span aria-current="page">BUILDS</span>');
}
// /builds/<video>/: every build from one video, a link Blake can put in the video's description.
function makeVideoBuilds(g,groups){
 const v=g.video,page=videoPage(v),img=videoThumb(v),short=isShort(v),url=safeVideo(v.url)||CHANNEL_VIDEOS;
 const n=g.list.length,guns=g.list.map(([,w])=>w.weapon);
 const others=groups.filter(o=>o!==g&&o.video&&videoPage(o.video)).map(videoTile).join('');
 const body='<section class="wp-vpage-hero'+(short?' wp-vpage-short':'')+'"><a class="wp-vpage-art" href="'+e(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+e((safeVideo(v.url)?'Watch ':'Find ')+v.title+' on YouTube')+'">'+
  (img?(short?'<img class="wp-vtile-blur" src="'+e(img)+'" alt="">':'')+'<img class="wp-vpage-img" src="'+e(img)+'" alt="" onerror="this.remove()">':'')+'<b aria-hidden="true">▶</b></a>'+
  '<div class="wp-vpage-copy"><p class="wp-kicker"><span class="wp-dot"></span> CREEPERMINION '+kindLabel(v)+' · '+n+(n===1?' BUILD':' BUILDS')+'</p>'+
  '<h1>'+e(v.title)+'</h1><p>'+(n===1?'The build':'All '+n+' builds')+' from this '+(short?'Short':'video')+': '+e(guns.join(', '))+'. Tap a gun for its full stats.'+(isOlder(v)?' This is an older '+(short?'Short':'video')+', so some parts may have changed since.':'')+'</p>'+
  '<div class="wp-hero-links"><a class="wp-primary-button" href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+(safeVideo(v.url)?'WATCH ON YOUTUBE ↗':'FIND IT ON YOUTUBE ↗')+'</a>'+
  '<a class="wp-secondary-button" href="https://www.youtube.com/@creeper_minion?sub_confirmation=1" target="_blank" rel="noopener noreferrer">SUBSCRIBE ↗</a></div></div></section>'+
  '<section class="wp-library-section" aria-labelledby="wp-vbuilds"><div class="wp-section-row"><div><p class="wp-kicker">LOADOUTS</p><h2 id="wp-vbuilds">Builds from this '+(short?'Short':'video')+'</h2></div><span>'+n+(n===1?' BUILD':' BUILDS')+'</span></div>'+
  '<div class="wp-vgroup wp-vgroup-page"><div class="wp-build-grid">'+g.list.map(([b,w])=>buildCard(b,w,null)).join('')+'</div></div></section>'+
  '<section class="wp-library-section" aria-labelledby="wp-vmore"><div class="wp-section-row"><div><p class="wp-kicker">KEEP LOOKING</p><h2 id="wp-vmore">More video builds</h2></div><a href="/builds/#alternate">ALL BUILDS FOR EVERY GUN ↗</a></div>'+
  '<div class="wp-vtile-grid">'+others+'</div><p class="wp-build-jump"><a href="/builds/">← All builds</a></p></section>';
 return wrap(v.title+' Builds | CreeperMinion Phantom Forces','Every Phantom Forces build from CreeperMinion\'s '+(short?'Short':'video')+' '+v.title+': '+guns.join(', ')+'.',page,'/assets/resources/share-card.jpg','Builds',body,true)
  .replace('<span aria-current="page">WEAPON LIBRARY</span>','<a href="/builds/">BUILDS</a><span>/</span><span aria-current="page">'+e(v.title.toUpperCase())+'</span>');
}
function makeProfile(w,all,curated,featured=[],build=null,altBuilds=null,video=null){
 const classText=[w.slot,w.class].filter(Boolean).join(' / ');
 const description=w.weapon+' Phantom Forces '+classText+
  (w.unlock_rank!=null?', unlock rank '+w.unlock_rank:'')+
  (w.rating?', '+w.rating+' tier':'')+
  '. Explore weapon stats, details and related guns at CreeperMinion.';
 const img=safeImg(w.thumbnail);
 const art=img?'<img src="'+e(img)+'" alt="'+e(w.weapon)+' weapon image" loading="eager">':'<span class="wp-image-missing" aria-hidden="true">◇</span>';
 const curatedEntry=(curated||[]).find(v=>slug(v.id||v.name)===w.id);
 const videos=[...featured,...(curatedEntry?.videos||[])].filter((v,i,list)=>v.title&&safeVideo(v.url)&&list.findIndex(x=>x.url===v.url)===i);
 // One videos section: the videos tied to this gun as thumbnail cards; channel-videos.js adds
 // any other channel uploads whose titles name the gun, skipping the ones already shown.
 const ytId=u=>(String(u).match(/(?:[?&]v=|youtu\.be\/|\/shorts\/)([A-Za-z0-9_-]{11})/)||[])[1]||'';
 const vcard=v=>{const id=ytId(v.url),short=/\/shorts\//.test(v.url);
  return '<a class="cm-vcard'+(short?' cm-vcard-short':'')+'" data-vid="'+e(id)+'" href="'+e(safeVideo(v.url))+'" target="_blank" rel="noopener noreferrer">'+
  '<span class="cm-vcard-art">'+(id?'<img loading="lazy" alt="" src="https://i.ytimg.com/vi/'+e(id)+'/hqdefault.jpg" onerror="this.remove()">':'')+'<span class="cm-vcard-play" aria-hidden="true">▶</span></span>'+
  '<span class="cm-vcard-text"><small>'+(short?'SHORT':'VIDEO')+'</small><strong>'+e(v.title)+'</strong><em>WATCH ON YOUTUBE ↗</em></span></a>';};
 const peers=similarWeapons(w,all);
 const related=peers.length?'<section class="wp-section" aria-labelledby="wp-related">'+
 '<div class="wp-section-row"><div><p class="wp-kicker">WEAPON LIBRARY</p><h2 id="wp-related">Similar Weapons</h2></div>'+
 '<a href="/weapons/">ALL WEAPONS ↗</a></div><div class="wp-related">'+
 peers.map(x=>'<a class="wp-related-card" href="'+href(x)+'">'+
 '<span class="wp-related-art">'+(safeImg(x.thumbnail)?'<img loading="lazy" src="'+e(safeImg(x.thumbnail))+'" alt="">':'◇')+'</span>'+
 '<strong>'+e(x.weapon)+'</strong><small>'+e(x.class||'')+'</small>'+badge(x)+'</a>').join('')+
 '</div></section>':'';
 // Every build from the videos for this gun, each with the video it came from. A single build object still works.
 const own=(Array.isArray(build)?build:build?[{...build,source:video}]:[]).filter(Boolean);
 // One builds section: the video builds first, each beside the video it came from, then the rest.
 const videoBuilds=own.map(b=>'<div class="wp-profile-build">'+(themesOf(b).length?'<p class="wp-build-theme">'+themePills(b)+'</p>':'')+(b.source?'<div class="wp-profile-split">'+buildSlots(b,w)+'<div class="wp-profile-vsource">'+videoCard(b.source)+'</div></div>':buildSlots(b,w))+'</div>').join('');
 // The other builds look the same, two to a row, so the section reads as one list.
 const otherBuilds=altBuilds&&altBuilds.length?'<div class="wp-profile-others" id="wp-abuilds">'+altBuilds.map(b=>'<div class="wp-profile-build">'+(themesOf(b).length?'<p class="wp-build-theme">'+themePills(b)+'</p>':'')+
  altSlots(b.slots,w.slot==='Secondary'?SECONDARY_SLOTS:BUILD_SLOTS).replace('class="wp-abuild-slots"','class="wp-build-slots"')+'</div>').join('')+'</div>':'';
 const buildCount=own.length+(altBuilds?.length||0);
 const buildHTML=buildCount?'<section class="wp-section wp-builds-all" aria-labelledby="wp-build"><div class="wp-section-row"><div><p class="wp-kicker">LOADOUTS</p><h2 id="wp-build">'+e(w.weapon)+' builds</h2></div><a href="/builds/#alternate">ALL BUILDS ↗</a></div>'+
  videoBuilds+otherBuilds+'</section>':'';
 const altHTML='';
 const hero='<section class="wp-hero"><div class="wp-hero-copy"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / WEAPON PROFILE</p>'+
 '<p class="wp-class">'+e(classText.toUpperCase())+'</p><h1 style="--wp-name-len:'+Math.max(6,...String(w.weapon).split(/\s+/).map(x=>x.length))+'">'+e(w.weapon)+'</h1>'+
 '<div class="wp-badges">'+(badge(w)?'<a class="wp-tier-link" aria-label="Find '+e(w.weapon)+' on the tier list" href="/tier-lists/?weapon='+w.id+'">'+badge(w)+'</a>':'')+'<span class="wp-rank">UNLOCK RANK '+e(txt(w.unlock_rank))+'</span></div>'+
 '<p class="wp-description"><button type="button" hidden class="wp-save" data-save="'+e(w.id)+'">☆ Save weapon</button> <a href="/weapons/?saved=1">My saved weapons</a></p>'+
 '<div class="wp-hero-links"><a class="wp-primary-button" href="/compare/?left='+encodeURIComponent(w.id)+'">COMPARE THIS WEAPON ↗</a>'+
 '<a class="wp-secondary-button" href="/statistics/?weapon='+encodeURIComponent(w.id)+'">VIEW IN STATISTICS</a></div></div>'+
 '<div class="wp-hero-image">'+art+'<span>CREEPERMINION / WEAPON INTEL</span></div></section>'+
 classRanks(w,all);
 // Filled in the browser from the channel feed: videos naming this gun, then a subscribe prompt.
 const matchIds=[w.id,...String(w.previous_in_game_names||'').split(/[;,]/).map(nameId)].filter(Boolean);
 const channelHTML='<section class="wp-section" id="wp-channel"'+(videos.length?'':' hidden')+' data-name="'+e(w.weapon)+'" data-match="'+e([...new Set(matchIds)].join(' '))+'">'+
  '<div class="wp-section-row"><div><p class="wp-kicker">CREEPERMINION VIDEOS</p><h2>'+e(w.weapon)+' on the channel</h2></div><a href="/videos/">ALL VIDEOS ↗</a></div>'+
  '<div class="cm-vgrid">'+videos.map(vcard).join('')+'</div></section>';
 // Who the gun is first (overview, then its details), then how it performs, then how to build it.
 const content=hero+overviewSection(w)+details(w,originHTML)+stats(w)+shotsToKill(w)+buildHTML+altHTML+channelHTML+
 related+
 '<aside class="wp-cta"><div><p>WHAT SHOULD YOU USE NEXT?</p><strong>Compare guns or let the wheel pick your loadout</strong></div>'+
 '<div class="wp-cta-actions"><a href="/compare/?left='+encodeURIComponent(w.id)+'">COMPARE WEAPONS</a><a href="/wheel/">PICK MY WEAPON ↗</a></div></aside>'+
 '<aside class="wp-youtube"><div><span>MORE PHANTOM FORCES</span><strong>Find builds, reviews and gameplay on CreeperMinion</strong></div>'+
 '<a href="https://www.youtube.com/@creeper_minion" target="_blank" rel="noopener noreferrer">WATCH ON YOUTUBE ↗</a></aside>';
 return wrap(w.weapon+' Phantom Forces Stats, Tier & Unlock | CreeperMinion',description,href(w),img,w.weapon,content);
}

// /videos/: every channel upload from content/latest-videos.json, rendered in the browser so it stays
// current between page builds. The gun list lets each video link to the guns its title names.
function makeVideos(all){
 const guns=all.map(w=>[w.id,w.weapon,...String(w.previous_in_game_names||'').split(/[;,]/).map(nameId).filter(Boolean)]);
 const body='<section class="wp-library-hero wp-build-hero"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / VIDEOS</p>'+
  '<h1>CHANNEL <em>VIDEOS</em></h1><p>Every CreeperMinion upload, newest first. Each video links to the guns it covers, so you can jump straight to their stats and builds.</p>'+
  '<div class="wp-hero-links"><a class="wp-primary-button" href="https://www.youtube.com/@creeper_minion?sub_confirmation=1" target="_blank" rel="noopener noreferrer">SUBSCRIBE ON YOUTUBE ↗</a>'+
  '<a class="wp-secondary-button" href="/builds/">SEE THE BUILDS</a></div></section>'+
  '<section class="wp-library-section" id="cm-videos"><div class="wp-library-tools"><label for="cm-video-search">SEARCH VIDEOS</label>'+
  '<input id="cm-video-search" type="search" placeholder="Gun or video name" autocomplete="off"><span class="cm-vcount"></span></div>'+
  '<div class="cm-vgrid cm-vgrid-page"></div></section>'+
  '<script type="application/json" id="cm-guns">'+JSON.stringify(guns).replace(/</g,'\\u003c')+'</script>';
 return wrap('CreeperMinion Phantom Forces Videos: Builds, Tier Lists and Reviews','Every CreeperMinion Phantom Forces video, with links to the stats and builds of each gun it covers.','/videos/','/assets/resources/share-card.jpg','Videos',body,true);
}
// /ranks/: what a player can use at their rank. Static list, filtered by weapons/library.js.
const TIER_ORDER={S:0,A:1,B:2,C:3,D:4,F:5};
function makeRanks(all){
 const classes=[...new Set(all.map(groupKey))].sort(byGroup);
 const maxRank=Math.max(...all.map(w=>Number(w.unlock_rank)||0));
 const card=w=>'<a class="wp-library-card wp-rank-card" href="'+href(w)+'" data-rank="'+e(w.unlock_rank??0)+'" data-tier="'+e(TIER_ORDER[String(w.rating||'').toUpperCase()]??9)+'">'+
  '<span class="wp-library-art">'+(safeImg(w.thumbnail)?'<img src="'+e(safeImg(w.thumbnail))+'" alt="" loading="lazy">':'◇')+'</span>'+
  '<strong>'+e(w.weapon)+'</strong><small>RANK '+e(txt(w.unlock_rank))+'</small>'+badge(w)+'</a>';
 const blocks=classes.map((c,i)=>{
  const list=all.filter(w=>groupKey(w)===c).sort((a,b)=>(TIER_ORDER[String(a.rating||'').toUpperCase()]??9)-(TIER_ORDER[String(b.rating||'').toUpperCase()]??9)||(a.unlock_rank??0)-(b.unlock_rank??0)||a.weapon.localeCompare(b.weapon));
  return '<section class="wp-library-section wp-rank-class" aria-labelledby="wp-rc-'+i+'"><div class="wp-section-row"><div><p class="wp-kicker">BEST UNLOCKED</p><h2 id="wp-rc-'+i+'">'+e(c)+'</h2></div><span class="wp-rank-count"></span></div>'+
   '<div class="wp-library-grid wp-rank-grid">'+list.map(card).join('')+'</div><p class="wp-rank-none" hidden>Nothing unlocked in this class yet.</p></section>';
 }).join('');
 const upcoming=all.slice().sort((a,b)=>(a.unlock_rank??0)-(b.unlock_rank??0)||a.weapon.localeCompare(b.weapon));
 const body='<section class="wp-library-hero wp-build-hero"><p class="wp-kicker"><span class="wp-dot"></span> PHANTOM FORCES / PROGRESSION</p>'+
  '<h1>RANK <em>PLANNER</em></h1><p>Enter your rank to see the best guns you already have in every class, sorted by tier, and what unlocks next.</p></section>'+
  '<div class="wp-library-tools wp-rank-tools"><label for="wp-rank-input">YOUR RANK</label>'+
  '<input id="wp-rank-input" type="number" inputmode="numeric" min="0" max="'+maxRank+'" value="0" aria-describedby="wp-rank-summary">'+
  '<input id="wp-rank-slider" type="range" min="0" max="'+maxRank+'" value="0" aria-label="Your rank">'+
  '<span id="wp-rank-summary" aria-live="polite"></span></div>'+
  '<section class="wp-library-section" aria-labelledby="wp-next"><div class="wp-section-row"><div><p class="wp-kicker">COMING UP</p><h2 id="wp-next">Next unlocks</h2></div></div>'+
  '<div class="wp-library-grid wp-rank-grid wp-rank-next">'+upcoming.map(card).join('')+'</div><p class="wp-rank-none" id="wp-next-none" hidden>You have every gun unlocked.</p></section>'+
  blocks+
  '<aside class="wp-cta"><div><p>FOUND ONE?</p><strong>Check its builds or compare it with a gun you already use</strong></div>'+
  '<div class="wp-cta-actions"><a href="/builds/">BUILDS</a><a href="/compare/">COMPARE WEAPONS ↗</a></div></aside>';
 return wrap('Phantom Forces Rank Planner: Best Guns at Your Rank | CreeperMinion','Enter your Phantom Forces rank to see the best unlocked gun in every class, sorted by tier, and the next guns you will unlock.','/ranks/','/assets/resources/share-card.jpg','Rank Planner',body,true)
  .replace('<span aria-current="page">WEAPON LIBRARY</span>','<span aria-current="page">RANK PLANNER</span>');
}
function makeLibrary(all){
 const groups=new Map();
 for(const w of all){
  const title=[w.slot||'Other',w.class||'Other'].join(' / ');
  if(!groups.has(title))groups.set(title,[]);
  groups.get(title).push(w);
 }
 const blocks=[...groups.entries()].sort(([a],[b])=>byGroup(a,b)).map(([group,weapons],i)=>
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
function generateSite(db,curated,videoSource,buildSource,altSource=null){
 const all=(Array.isArray(db?.weapons)?db.weapons:[]).filter(w=>w&&String(w.weapon||'').trim()&&/^[a-z0-9]+$/.test(w.id||''));
 if(!all.length)throw new Error('No valid weapon records');
 const ids=new Set();
 for(const w of all){if(ids.has(w.id))throw new Error('Duplicate weapon ID '+w.id);ids.add(w.id);}
 const files={'weapons/index.html':makeLibrary(all)};
 const extra=curated&&Array.isArray(curated.weapons)?curated.weapons:[];
 const featured=featuredVideos(videoSource,all);let builds=buildSource?.builds||[];
 for(const b of builds)if(!ids.has(b.weapon))throw new Error('Unknown weapon ID '+b.weapon+' in builds.json');
 const alt=altSource&&Array.isArray(altSource.primaries)?altSource:null;
 for(const g of alt?.primaries||[]){if(!ids.has(g.weapon))throw new Error('Unknown weapon ID '+g.weapon+' in alternate-builds.json');for(const b of g.builds||[]){themePill(b.theme);(b.tags||[]).forEach(themePill);}}
 for(const g of alt?.secondaries||[])for(const b of g.builds||[]){themePill(b.theme);(b.tags||[]).forEach(themePill);}
 const vids=new Map((videoSource?.videos||[]).filter(v=>v.id).map(v=>[v.id,v]));
 for(const b of builds){themesOf(b).forEach(themePill);if(b.video&&!vids.has(b.video))throw new Error('Unknown video '+b.video+' in builds.json');}
 const seenAnchor=new Map();
 builds=builds.map(b=>{const n=(seenAnchor.get(b.weapon)||0)+1;seenAnchor.set(b.weapon,n);return n>1?{...b,anchor:b.weapon+'-'+n}:b;});
 files['builds/index.html']=makeBuilds(builds,all,alt,videoSource);
 const vgroups=videoGroups(builds,all,videoSource),vpages=[];
 for(const g of vgroups){const slug=videoSlug(g.video);if(!slug||!g.video)continue;vpages.push(slug);files['builds/'+slug+'/index.html']=makeVideoBuilds(g,vgroups);}
 files['builds/manifest.json']=JSON.stringify({schema_version:1,video_pages:vpages},null,2)+'\n';
 files['ranks/index.html']=makeRanks(all);
 files['videos/index.html']=makeVideos(all);
 const shown=newestBuilds(builds,videoSource);
 for(const w of all){const mine=shown.filter(b=>b.weapon===w.id).sort((a,b)=>(isOlder(vids.get(a.video))?1:0)-(isOlder(vids.get(b.video))?1:0)),build=mine[0]||null;
  files['weapons/'+w.id+'/index.html']=makeProfile(w,all,extra,featured.get(w.id),mine.map(b=>({...b,source:b.video?vids.get(b.video):null})),(w.slot==='Secondary'?(alt?.secondaries||[]).filter(g=>nameId(g.name)===w.id):(alt?.primaries||[]).filter(g=>g.weapon===w.id)).flatMap(g=>g.builds||[]));}
 files['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n'+
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  CORE.concat(vpages.map(x=>'/builds/'+x+'/'),all.map(href)).map(p=>'  <url><loc>'+SITE+p+'</loc></url>').join('\n')+
  '\n</urlset>\n';
 // A renamed gun keeps its old link: /weapons/<old name>/ forwards to the current page.
 const taken=new Set(all.map(w=>w.id)),moved=[];
 for(const w of all)for(const old of String(w.previous_in_game_names||'').split(/[;,]/).map(nameId)){
  if(!/^[a-z0-9]+$/.test(old)||taken.has(old))continue;
  taken.add(old);moved.push(old);
  const to=href(w);
  files['weapons/'+old+'/index.html']='<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>'+e(w.weapon)+' | CreeperMinion</title>'+
   '<meta name="robots" content="noindex"><link rel="canonical" href="'+SITE+to+'"><meta http-equiv="refresh" content="0; url='+to+'"></head>'+
   '<body><p>'+e(w.weapon)+' has a new name. <a href="'+to+'">Go to the '+e(w.weapon)+' page</a>.</p></body></html>\n';
 }
 files['weapons/manifest.json']=JSON.stringify({schema_version:1,weapon_ids:all.map(w=>w.id),redirect_ids:moved},null,2)+'\n';
 return files;
}
module.exports={generateSite,makeProfile,makeLibrary,similarWeapons};


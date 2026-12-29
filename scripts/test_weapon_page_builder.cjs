'use strict';
const {makeProfile,generateSite}=require('./weapon_page_builder.cjs');
const assert=require('node:assert/strict');
const w={id:'example',weapon:'Example',slot:'Primary',class:'Assault Rifle',unlock_rank:0,rating:'C',thumbnail:'/assets/thumbnails/wiki/example.webp',headshot_mult:'1.40x',torso_mult:1.1,limb_mult:'1.00x',penetration:1.5,country_of_origin:'Germany / United States',year_introduced:1997,fire_modes:'Semi / Auto',weapon_family:'Example family',real_world_designation:'Example <model>',previous_in_game_names:'Former name',description:'Sheet overview <only>',historical_information:'SECRET HISTORY',in_game_notes:'SECRET IN-GAME NOTES',notes:'SECRET LEGACY NOTES'};
const page=makeProfile(w,[w],[]);
for(const expected of ['wp-hero-image','/assets/thumbnails/wiki/example.webp','Overview','Weapon Details','DAMAGE MULTIPLIERS','/assets/flags/de.svg','/assets/flags/us.svg','1997','Semi / Auto','Example family','Example &lt;model&gt;','Former name','Sheet overview &lt;only&gt;','1.40x','1.10x','1.00x','Penetration','1.5','/compare/?left=example','/statistics/?weapon=example','data-zone="head" data-known="true" fill="#ab8fe6"','data-zone="torso" data-known="true" fill="#8f9ed4"','data-zone="limbs" data-known="true" fill="#6286ab"'])assert.ok(page.includes(expected),'Missing '+expected);
for(const forbidden of ['SECRET HISTORY','SECRET IN-GAME NOTES','SECRET LEGACY NOTES','wp-notes','Sheet overview <only>'])assert.ok(!page.includes(forbidden),'Unexpected '+forbidden);
const blank=makeProfile({...w,description:null,country_of_origin:null,year_introduced:null,headshot_mult:null,torso_mult:'',limb_mult:null,penetration:null,fire_modes:null,weapon_family:null,real_world_designation:null,previous_in_game_names:null},[w],[]);
for(const hidden of ['Weapon Details','Penetration','Fire modes'])assert.ok(!blank.includes(hidden),'Blank field shown '+hidden);
for(const expected of ['DAMAGE MULTIPLIERS','data-zone="head" data-known="false"','data-zone="torso" data-known="false"','data-zone="limbs" data-known="false"','—'])assert.ok(blank.includes(expected),'Missing blank state '+expected);
const historic=makeProfile({...w,country_of_origin:'Soviet Union'},[w],[]);
assert.ok(historic.includes('/assets/flags/su.svg')&&!historic.includes('/assets/flags/ru.svg'));
const generated=generateSite({weapons:[w]},{weapons:[]});
assert.ok(generated['weapons/example/index.html']);
assert.ok(generated['sitemap.xml'].includes('/weapons/example/'));

const detailsBlock=page.match(/<section class="wp-section wp-details-section"[\s\S]*?<\/section>/)[0];
const complete=makeProfile({...w,max_damage:30,min_damage:20,range:150,fire_rate:700,muzzle_velocity:2500,reload_speed:'2.00s',walk_speed:14,magazine_size:30},[w],[]);
const statsBlock=complete.match(/<section class="wp-section wp-stats-section"[\s\S]*?<\/section>/)[0];
assert.ok([...detailsBlock.matchAll(/data-field="([^"]+)"/g)].map(x=>x[1]).join(',')==='country_of_origin,year_introduced,previous_in_game_names,weapon_family,real_world_designation');
assert.ok(!detailsBlock.includes('Fire modes')&&statsBlock.includes('data-stat="fire_modes"'));
assert.ok(statsBlock.includes('wp-integrated-stats')&&statsBlock.includes('wp-compact-figure')&&statsBlock.includes('wp-stat-table'));
assert.ok((statsBlock.match(/data-stat="/g)||[]).length===10);
assert.ok(!page.includes('wp-damage-section')&&!page.includes('id="wp-damage"'));
assert.ok(page.includes('/weapons/profile-panels.css'));
assert.ok(!generated['weapons/index.html'].includes('/weapons/profile-panels.css'));

const underHeat=statsBlock.match(/<dl class="wp-under-heat">[\s\S]*?<\/dl>/)[0];
const rightStats=statsBlock.match(/<dl class="wp-stat-table">[\s\S]*?<\/dl>/)[0];
assert.ok([...underHeat.matchAll(/data-stat="([^"]+)"/g)].map(x=>x[1]).join(',')==='fire_modes,magazine_size');
assert.ok((rightStats.match(/data-stat="/g)||[]).length===8);
assert.ok(!rightStats.includes('data-stat="fire_modes"')&&!rightStats.includes('data-stat="magazine_size"'));
assert.ok(statsBlock.indexOf('wp-compact-figure')<statsBlock.indexOf('wp-under-heat'));
assert.ok(makeProfile({...w,country_of_origin:'Yugoslavia'},[w],[]).includes('/assets/flags/yu.svg'));
assert.ok(!makeProfile({...w,country_of_origin:'Unmapped country'},[w],[]).includes('class="wp-flag-img"'));

const ak12=require('../content/weapon-stats.json').weapons.find(weapon=>weapon.id==='ak12');
const damagePage=makeProfile({...ak12,max_damage:33,min_damage:'21',headshot_mult:'1.40x'},[ak12],[]);
assert.ok(damagePage.includes('Headshot · 1.40x · Max damage 46.2 · Min damage 29.4'));
assert.ok(damagePage.includes('Body · 1.00x · Max damage 33 · Min damage 21'));
const partialDamage=makeProfile({...ak12,max_damage:0,min_damage:null,limb_mult:null},[ak12],[]);
assert.ok(partialDamage.includes('Max damage 0 · Min damage unavailable'));
assert.ok(partialDamage.includes('Limb · — · Max damage unavailable · Min damage unavailable'));

assert.ok(!blank.includes('still being written'));
const ranked={...w,max_damage:33,reload_speed:'2.50s',fire_rate:'900B'};
const peers=[ranked,{...w,id:'peer',max_damage:33,reload_speed:'2.30s'}, {...w,id:'other',max_damage:24,reload_speed:'2.90s'}];
const standings=makeProfile(ranked,peers,[]).split('<section class="wp-standings">')[1].split('</section>')[0];
assert.ok(standings.includes('Max damage</span><strong>T‑#1 <small>of 3'));
assert.ok(standings.includes('Reload time</span><strong>#2 <small>of 3'));
assert.ok(!standings.includes('Fire rate'));

const guide=(url,weapons=['example'])=>({videos:[{title:'Guide <video>',url,weapons}]});
const profileWith=source=>generateSite({weapons:[w]},{weapons:[]},source)['weapons/example/index.html'];
assert.ok(profileWith(guide('https://youtu.be/abcdefghijk')).includes('Guide &lt;video&gt;'));
for(const url of ['','https://example.com/watch'])assert.ok(!profileWith(guide(url)).includes('data-vid='));
// A gun's videos show once, as cards in the one channel section.
{
 const page=profileWith(guide('https://www.youtube.com/shorts/abcdefghijk'));
 assert.ok(!page.includes('id="wp-videos"')&&!page.includes('in action'),'No separate videos list');
 assert.equal((page.match(/data-vid="abcdefghijk"/g)||[]).length,1,'The Short shows once');
 assert.match(page,/<section class="wp-section" id="wp-channel" data-name/,'Channel section shows without waiting for the feed');
 assert.ok(page.includes('cm-vcard cm-vcard-short'),'Shorts use the Short card');
}
assert.throws(()=>profileWith(guide('https://youtu.be/abcdefghijk',['typo'])),/Unknown weapon ID typo/);

const build={weapon:'example',slots:{optics:'Dot',barrel:'Default',underbarrel:'Grip',other:'Laser',ammo:'Default'},stats:{damage:'34 → 20',headshot:'1.40x',torso:'1.10x',magazine:30,fire_rate:750},range_note:'Note'};
const withBuild=generateSite({weapons:[{...w,max_damage:30,min_damage:24}]},{weapons:[]},null,{builds:[build]});
assert.ok(withBuild['builds/index.html'].includes('<dd>Dot</dd>')&&!withBuild['builds/index.html'].includes('wp-build-stats'),'Build cards list slots only');
{
 // A gun's video builds and its other builds share one section.
 const page=generateSite({weapons:[{...w,max_damage:30,min_damage:24}]},{weapons:[]},null,{builds:[build]},{schema_version:1,primaries:[{weapon:'example',builds:[{theme:'ttk',slots:{optics:'Holo'}}]}],secondaries:[]})['weapons/example/index.html'];
 assert.equal((page.match(/aria-labelledby="wp-build"/g)||[]).length,1,'One builds section');
 assert.ok(page.includes('<dd>Dot</dd>')&&page.includes('Holo')&&!page.includes('from the videos'),'Video and other builds together');
}
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[{...build,weapon:'typo'}]}),/Unknown weapon ID typo/);
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[{...build,slots:{}}]}),/missing optics/);

const alt={primaries:[{weapon:'example',builds:[{theme:'low-recoil',slots:{optics:null,barrel:'Brake',underbarrel:'Grip',other:'Default',ammo:'AP <rounds>'}},{theme:'ttk',slots:{optics:'Dot',barrel:'Default',underbarrel:'Default',other:'Default',ammo:'Default'}}]}],
 secondaries:[{name:'SIDEARM',class:'Pistol',rank:4,builds:[{theme:'mobility',slots:{optics:'Dot',barrel:'Default',other:'Default',ammo:'Default'}}]}]};
const withAlt=generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},alt);
const aProfile=withAlt['weapons/example/index.html'];
assert.ok(aProfile.includes('id="wp-abuilds"')&&aProfile.includes('AP &lt;rounds&gt;')&&aProfile.includes('wp-theme-low-recoil')&&aProfile.includes('wp-theme-ttk'));
assert.ok(!aProfile.includes('<dt>Optics</dt><dd></dd>'),'Blank alternate slot shown');
assert.ok(withAlt['builds/index.html'].includes('id="alternate"')&&withAlt['builds/index.html'].includes('SIDEARM')&&withAlt['builds/index.html'].includes('Secondary / Pistol'));
assert.ok(!generateSite({weapons:[w]},{weapons:[]})['weapons/example/index.html'].includes('wp-abuild'));
// Secondary records link to their alternate builds by name, accents ignored, and list after primaries.
const sec={...w,id:'skorpionvz61',weapon:'SKORPION VZ.61',slot:'Secondary',class:'Machine Pistol',unlock_rank:87};
const secSite=generateSite({weapons:[w,sec]},{weapons:[]},null,{builds:[]},{primaries:[],secondaries:[{name:'ŠKORPION VZ.61',class:'Machine Pistol',rank:87,builds:[{theme:'mobility',slots:{optics:'Dot',barrel:'Default',other:'Default',ammo:'Default'}}]}]});
assert.ok(secSite['weapons/skorpionvz61/index.html'].includes('id="wp-abuilds"'),'Secondary profile shows its alternate builds');
assert.ok(secSite['builds/index.html'].includes('href="/weapons/skorpionvz61/"'),'Alternate secondary card links to its profile');
const secRanks=secSite['ranks/index.html'];
assert.ok(secRanks.includes('Secondary / Machine Pistol')&&secRanks.indexOf('Primary / Assault Rifle')<secRanks.indexOf('Secondary / Machine Pistol'));
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},{primaries:[{weapon:'typo',builds:[]}]}),/Unknown weapon ID typo in alternate-builds/);
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},{primaries:[{weapon:'example',builds:[{theme:'speed',slots:{}}]}]}),/Unknown build theme speed/);
const tagged=generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},{primaries:[{weapon:'example',builds:[{theme:'low-recoil',tags:['stealth','wallbang'],slots:{ammo:'AP'}}]}]});
assert.ok(tagged['builds/index.html'].includes('data-theme="low-recoil stealth wallbang"')&&tagged['builds/index.html'].includes('wp-theme-stealth')&&tagged['builds/index.html'].includes('data-theme-filter="long-range"'));
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},{primaries:[{weapon:'example',builds:[{theme:'ttk',tags:['speedy'],slots:{}}]}]}),/Unknown build theme speedy/);
const vsrc={videos:[{id:'guide',title:'Guide',url:'',weapons:['example'],thumbnail:'/assets/thumbnails/videos/guide.webp'}]};
const vb=generateSite({weapons:[{...w,max_damage:30,min_damage:24}]},{weapons:[]},vsrc,{builds:[{...build,theme:'ttk',video:'guide'}]});
assert.ok(vb['builds/index.html'].includes('href="/builds/guide/"')&&vb['builds/index.html'].includes('/assets/thumbnails/videos/guide.webp'),'Builds page links each video to its own page');
assert.ok(vb['builds/guide/index.html'].includes('https://www.youtube.com/@creeper_minion/videos')&&vb['builds/guide/index.html'].includes('<h1>Guide</h1>')&&vb['sitemap.xml'].includes('/builds/guide/'),'Video builds page');
assert.deepEqual(JSON.parse(vb['builds/manifest.json']).video_pages,['guide']);
const vb2=generateSite({weapons:[w]},{weapons:[]},{videos:[{...vsrc.videos[0],url:'https://youtu.be/abcdefghijk'}]},{builds:[{...build,video:'guide'}]});
assert.ok(vb2['weapons/example/index.html'].includes('href="https://youtu.be/abcdefghijk"'));
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},vsrc,{builds:[{...build,video:'nope'}]}),/Unknown video nope/);
const longName=makeProfile({...w,weapon:'INTERVENTION'},[w],[]);
assert.ok(longName.includes('--wp-name-len:12'));

const stkPage=makeProfile({...w,max_damage:34,min_damage:25,headshot_mult:'1.50x',torso_mult:'1.00x',limb_mult:'1.00x'},[w],[]);
const stk=stkPage.slice(stkPage.indexOf('id="wp-stk"'));
assert.ok(stk.includes('<td>2</td><td>3</td><td>3</td>')&&stk.includes('<td>3</td><td>4</td><td>4</td>'),'Shots to kill');
assert.ok(!makeProfile({...w,max_damage:'29 x8',min_damage:'6 x8'},[w],[]).includes('id="wp-stk"'),'Pellet shotguns get no shots-to-kill table');
const ranks=generateSite({weapons:[w,{...w,id:'later',weapon:'LATER',unlock_rank:40}]},{weapons:[]})['ranks/index.html'];
assert.ok(ranks.includes('id="wp-rank-input"')&&ranks.includes('data-rank="40"')&&ranks.includes('max="40"'));
assert.ok(generateSite({weapons:[w]},{weapons:[]})['sitemap.xml'].includes('/ranks/'));
// Channel videos: every profile has a placeholder the browser fills, and /videos/ lists uploads.
const chSite=generateSite({weapons:[{...w,previous_in_game_names:'Old Name; OTHER-1'}]},{weapons:[]});
const ch=chSite['weapons/example/index.html'];
assert.ok(ch.includes('id="wp-channel"')&&ch.includes('data-match="example oldname other1"')&&ch.includes('/weapons/channel-videos.js'),'Channel video placeholder');
assert.ok(chSite['videos/index.html'].includes('id="cm-videos"')&&chSite['videos/index.html'].includes('["example","Example","oldname","other1"]'),'Videos page');
assert.ok(chSite['sitemap.xml'].includes('/videos/'));
// Several video builds for one gun, with blank stats from the sheet and a Short as the source.
{
 const slots={optics:'Default',barrel:'Default',underbarrel:'Default',other:'Default',ammo:'Default'};
 const vs={videos:[{id:'gun-short',title:'Example Build',url:'https://www.youtube.com/shorts/AbCdEfGhIj0',weapons:['example']},{id:'long',title:'Long <video>',url:'https://www.youtube.com/watch?v=ZyXwVuTsRq1',weapons:['example']}]};
 const site=generateSite({weapons:[{...w,max_damage:30,min_damage:24,magazine_size:30}]},{weapons:[]},vs,{builds:[{weapon:'example',slots,stats:{},video:'long'},{weapon:'example',slots:{...slots,ammo:'Hollow Point'},stats:{},video:'gun-short'}]});
 const page=site['builds/index.html'],prof=site['weapons/example/index.html'];
 const sp=site['builds/gun-short/index.html'];
 assert.ok(sp.includes('id="example-2"')&&site['builds/long/index.html'].includes('id="example"'),'Second build of a gun gets its own anchor');
 assert.ok(page.indexOf('Example Build')<page.indexOf('Long &lt;video&gt;'),'Video tiles follow the Videos tab order');
 assert.ok(page.includes('https://i.ytimg.com/vi/AbCdEfGhIj0/hqdefault.jpg')&&page.includes('wp-vtile-short')&&sp.includes('CREEPERMINION SHORT · 1 BUILD')&&sp.includes('More video builds')&&sp.includes('href="/builds/long/"'),'Video tiles and their pages');
 assert.ok(!page.includes('undefined'),'No missing values on the page');
 assert.ok(prof.includes('Example builds</h2>')&&prof.includes('Hollow Point')&&(prof.match(/wp-profile-build"/g)||[]).length===2,'Profile lists every video build');
}

// A secondary's video build lists no underbarrel.
{
 const sec={...w,id:'pistol',weapon:'Pistol',slot:'Secondary',class:'Pistol'};
 const site=generateSite({weapons:[sec]},{weapons:[]},{videos:[{id:'pistol-short',title:'P',url:'',weapons:['pistol']}]},{builds:[{weapon:'pistol',slots:{optics:'Dot',barrel:'Default',other:'Default',ammo:'.50 AE'},stats:{},video:'pistol-short'}]});
 assert.ok(site['builds/pistol-short/index.html'].includes('.50 AE')&&!site['builds/pistol-short/index.html'].includes('Underbarrel'),'Secondary build has no underbarrel row');
}

// /builds/ lists video builds in All builds, searchable by video title and linking to the video page.
{
 const site=generateSite({weapons:[w]},{weapons:[]},{videos:[{id:'big-video',title:'Big Video',url:'',weapons:[w.id]}]},{builds:[{weapon:w.id,slots:{optics:'Dot',barrel:'Default',underbarrel:'Grip',other:'Default',ammo:'AP'},stats:{},video:'big-video'}]},{schema_version:1,primaries:[],secondaries:[]});
 const page=site['builds/index.html'];
 assert.ok(page.includes('All builds')&&page.includes('wp-abuild-video'),'Video builds appear in All builds');
 assert.match(page,/data-search="[^"]*big video/,'All builds search covers the video title');
 assert.ok(page.includes('href="/builds/big-video/#'+w.id+'"'),'Video build links to its video page');
}

// The same parts in two videos show once in All builds and on the gun page: the newest video's.
{
 const slots={optics:'Dot',barrel:'Default',underbarrel:'Grip',other:'Default',ammo:'AP'};
 const vids={videos:[{id:'new-video',title:'New Video',url:'',weapons:[w.id],date:'2026-12-23'},{id:'old-short',title:'Old Short',url:'',weapons:[w.id],kind:'short',date:'2026-12-21'}]};
 const site=generateSite({weapons:[w]},{weapons:[]},vids,{builds:[{weapon:w.id,slots,stats:{},video:'new-video'},{weapon:w.id,slots,stats:{},video:'old-short'}]},{schema_version:1,primaries:[],secondaries:[]});
 const page=site['builds/index.html'];
 assert.equal((page.match(/wp-abuild-video/g)||[]).length,1,'Duplicate build shows once');
 assert.ok(page.includes('/builds/new-video/#')&&!page.includes('href="/builds/old-short/#'),'Newest video wins');
 assert.ok(site['builds/old-short/index.html'].includes('wp-build'),'The Short page keeps its build');
 assert.ok(!site['weapons/'+w.id+'/index.html'].includes('Old Short'),'Gun page shows the newest one only');
}
// Share cards: pages with builds load the share script; pages without builds do not.
{
 const slots={optics:'Coyote Sight',barrel:'Default',underbarrel:'Default',other:'Default',ammo:'Default'};
 const site=generateSite({weapons:[w]},{weapons:[]},{videos:[{id:'share-video',title:'Share Video',url:'',weapons:[w.id],date:'2026-12-28'}]},{builds:[{weapon:w.id,slots,stats:{},video:'share-video'}]},{schema_version:1,primaries:[],secondaries:[]});
 for(const f of ['builds/index.html','builds/share-video/index.html','weapons/'+w.id+'/index.html'])assert.ok(site[f].includes('/weapons/share-card.js'),'Share script missing on '+f);
 assert.ok(!site['weapons/index.html'].includes('/weapons/share-card.js'),'Share script loaded without builds');
}

// A renamed gun's old link forwards to its page, unless another gun uses that ID.
{
 const site=generateSite({weapons:[w,{...w,id:'svu',weapon:'SVU',previous_in_game_names:'DRAGUNOV SVU; EXAMPLE'}]},{weapons:[]});
 assert.match(site['weapons/dragunovsvu/index.html'],/url=\/weapons\/svu\//,'Old name forwards');
 assert.ok(!site['weapons/example/index.html'].includes('http-equiv="refresh"'),'No forward over a page');
 assert.ok(JSON.parse(site['weapons/manifest.json']).redirect_ids.includes('dragunovsvu'));
}

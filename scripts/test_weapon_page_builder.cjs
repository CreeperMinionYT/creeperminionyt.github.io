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
for(const url of ['','https://example.com/watch'])assert.ok(!profileWith(guide(url)).includes('id="wp-videos"'));
assert.throws(()=>profileWith(guide('https://youtu.be/abcdefghijk',['typo'])),/Unknown weapon ID typo/);

const build={weapon:'example',slots:{optics:'Dot',barrel:'Default',underbarrel:'Grip',other:'Laser',ammo:'Default'},stats:{damage:'34 → 20',headshot:'1.40x',torso:'1.10x',magazine:30,fire_rate:750},range_note:'Note'};
const withBuild=generateSite({weapons:[{...w,max_damage:30,min_damage:24}]},{weapons:[]},null,{builds:[build]});
assert.ok(withBuild['builds/index.html'].includes('34 → 20 <small>stock 30 → 24</small>'));
assert.ok(withBuild['weapons/example/index.html'].includes('/builds/#example'));
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[{...build,weapon:'typo'}]}),/Unknown weapon ID typo/);
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[{...build,slots:{}}]}),/missing optics/);

const community={source:'Sheet <name>',source_url:'https://docs.google.com/spreadsheets/d/x/edit',updated:{primaries:'2026-11-09'},
 primaries:[{weapon:'example',slots:{optics:null,barrel:'Brake',underbarrel:'Grip',other:'Default',ammo:'AP <rounds>'}}],
 secondaries:[{name:'SIDEARM',class:'Pistol',rank:4,slots:{optics:'Dot',barrel:'Default',other:'Default',ammo:'Default'}}]};
const withCommunity=generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},community);
const cProfile=withCommunity['weapons/example/index.html'];
assert.ok(cProfile.includes('id="wp-cbuild"')&&cProfile.includes('AP &lt;rounds&gt;')&&cProfile.includes('Sheet &lt;name&gt;')&&cProfile.includes('updated Nov 9, 2026'));
assert.ok(!cProfile.includes('<dt>Optics</dt>'),'Blank community slot shown');
assert.ok(withCommunity['builds/index.html'].includes('id="community"')&&withCommunity['builds/index.html'].includes('SIDEARM'));
assert.ok(!generateSite({weapons:[w]},{weapons:[]})['weapons/example/index.html'].includes('wp-cbuild'));
assert.throws(()=>generateSite({weapons:[w]},{weapons:[]},null,{builds:[]},{...community,primaries:[{weapon:'typo',slots:{}}]}),/Unknown weapon ID typo in community-builds/);

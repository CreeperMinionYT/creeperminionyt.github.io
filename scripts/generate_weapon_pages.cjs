#!/usr/bin/env node
'use strict';
// Generates SEO-ready HTML for every weapon in the canonical Google Sheet JSON.
// Also rewrites sitemap.xml. Run after syncing the Sheet or changing curated videos.
const fs=require('node:fs');
const path=require('node:path');
const {generateSite}=require('./weapon_page_builder.cjs');
const ROOT=path.resolve(__dirname,'..');
const read=rel=>JSON.parse(fs.readFileSync(path.join(ROOT,rel),'utf8'));
const check=process.argv.includes('--check');
const data=read('content/weapon-stats.json');
const curated=read('weapons.json');
const videos=read('content/weapon-videos.json');
const pages=generateSite(data,curated,videos,read('content/builds.json'),read('content/alternate-builds.json'));
const prevPath=path.join(ROOT,'weapons','manifest.json');
let oldIds=[];
try{const m=JSON.parse(fs.readFileSync(prevPath,'utf8'));oldIds=[...(m.weapon_ids||[]),...(m.redirect_ids||[])];}catch{}
const manifest=JSON.parse(pages['weapons/manifest.json']);
// Profiles and the forwarding pages for old names both stay.
const current=new Set([...manifest.weapon_ids,...(manifest.redirect_ids||[])]);
let drift=0;
for(const [rel,body] of Object.entries(pages)){
 const target=path.join(ROOT,rel);
 const previous=fs.existsSync(target)?fs.readFileSync(target,'utf8'):null;
 if(previous===body)continue;
 drift++;
 if(!check){
   fs.mkdirSync(path.dirname(target),{recursive:true});
   fs.writeFileSync(target,body,'utf8');
 }
}
// Remove only previously generated, now-removed profile HTML.
// Do not touch custom files the user may have placed inside a directory.
for(const id of oldIds){
 if(current.has(id)||!/^[a-z0-9]+$/.test(id))continue;
 const target=path.join(ROOT,'weapons',id,'index.html');
 if(fs.existsSync(target)){
   drift++;
   if(!check){
     fs.unlinkSync(target);
     try{fs.rmdirSync(path.dirname(target));}catch{} // Leave nonempty folders alone.
   }
 }
}
// Same for video build pages that are no longer in the Videos tab.
let oldPages=[];
try{oldPages=JSON.parse(fs.readFileSync(path.join(ROOT,'builds','manifest.json'),'utf8')).video_pages||[];}catch{}
const currentPages=new Set(JSON.parse(pages['builds/manifest.json']).video_pages);
for(const slug of oldPages){
 if(currentPages.has(slug)||!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug))continue;
 const target=path.join(ROOT,'builds',slug,'index.html');
 if(fs.existsSync(target)){
   drift++;
   if(!check){fs.unlinkSync(target);try{fs.rmdirSync(path.dirname(target));}catch{}}
 }
}
console.log((check?'Checked':'Generated')+' '+manifest.weapon_ids.length+' weapon profiles. Files needing updates: '+drift);
if(check&&drift)process.exitCode=1;

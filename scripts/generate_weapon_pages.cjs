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
try{oldIds=JSON.parse(fs.readFileSync(prevPath,'utf8')).weapon_ids||[];}catch{}
const current=new Set(JSON.parse(pages['weapons/manifest.json']).weapon_ids);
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
console.log((check?'Checked':'Generated')+' '+current.size+' weapon profiles. Files needing updates: '+drift);
if(check&&drift)process.exitCode=1;

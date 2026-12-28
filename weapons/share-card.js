/* CreeperMinion build share cards.
   Adds a Share button to every build on the page and draws a branded 1200x630 image of it
   in the browser (canvas), so no server is needed. The image only uses files from this site. */
(()=>{
'use strict';
const SITE='https://creeperminion.com',HANDLE='@creeper_minion',W=1200,H=630;
const LOGO='/assets/resources/ProfilePic2026.webp';
const THEME_COLORS={'low-recoil':'#5fd6e6','mobility':'#f2bf55','ttk':'#ff7a9a','long-range':'#7fdc8c','cqb':'#ff9d5c',
 'stealth':'#b48cff','hipfire':'#f4f07a','wallbang':'#79a8ff'};
const TIER_COLORS={s:'#f36b6b',a:'#f6a45f',b:'#f5d55e',c:'#78cd89',d:'#6fb4ee',f:'#b68bf2'};
const HEAD='Impact,"Arial Black",Arial,sans-serif',BODY='Arial,Helvetica,sans-serif';
const roots=document.querySelectorAll('.wp-build,.wp-abuild,.wp-profile-build');
if(!roots.length||!window.HTMLCanvasElement)return;

const text=el=>el?el.textContent.replace(/\s+/g,' ').trim():'';
const abs=h=>{try{const u=new URL(h,location.href);return SITE+u.pathname+u.search+u.hash;}catch{return SITE+'/builds/';}};
const page=()=>SITE+location.pathname;

// Everything the card needs, read from the build's own markup.
function readBuild(root){
 const d={slots:[],themes:[],video:'',videoKind:'VIDEO',tier:''};
 root.querySelectorAll('dl>div').forEach(r=>{const k=text(r.querySelector('dt')),v=text(r.querySelector('dd'));if(k&&v)d.slots.push([k,v,r.classList.contains('wp-build-stock')]);});
 root.querySelectorAll('.wp-theme').forEach(t=>{const key=[...t.classList].map(c=>c.replace(/^wp-theme-/,'')).find(c=>THEME_COLORS[c]);d.themes.push([text(t),THEME_COLORS[key]||'#ba8af5']);});
 const hero=document.querySelector('.wp-hero'),gunPage=!!hero&&!root.closest('.wp-agun');
 if(root.classList.contains('wp-build')){
  const a=root.querySelector('h2 a'),thumb=root.querySelector('.wp-build-vthumb'),vpage=document.querySelector('.wp-vpage-hero');
  d.gun=text(root.querySelector('h2'));d.meta=text(root.querySelector('.wp-build-head p'));
  d.img=root.querySelector('.wp-build-art img')?.getAttribute('src')||'';
  d.tier=text(root.querySelector('.wp-tier'));d.gunUrl=a?abs(a.getAttribute('href')):page();
  d.link=page()+'#'+encodeURIComponent(root.id);
  if(thumb){d.video=thumb.getAttribute('title')||'';d.videoKind=thumb.classList.contains('wp-build-vthumb-short')?'SHORT':'VIDEO';}
  else if(vpage){d.video=text(vpage.querySelector('h1'));d.videoKind=vpage.classList.contains('wp-vpage-short')?'SHORT':'VIDEO';}
 }else if(!gunPage){
  const card=root.closest('.wp-agun'),a=card?.querySelector('h4 a'),cat=root.closest('.wp-acat');
  d.gun=text(card?.querySelector('h4'));d.img=card?.querySelector('.wp-agun-head img')?.getAttribute('src')||'';
  const rank=text(card?.querySelector('.wp-agun-head p')).split(' · ')[0];
  d.meta=[text(cat?.querySelector('.wp-acat-title')).split(' / ').pop(),rank].filter(Boolean).join(' · ');
  d.gunUrl=a?abs(a.getAttribute('href')):page();
  const from=root.querySelector('.wp-abuild-from');
  if(from){const k=text(from.querySelector('small'));d.video=text(from).replace(k,'').replace(/↗\s*$/,'').trim();d.videoKind=/SHORT/.test(k)?'SHORT':'VIDEO';d.link=abs(from.getAttribute('href'));}
  else d.link=d.gunUrl+'#wp-abuilds';
 }else{
  d.gun=text(hero.querySelector('h1'));d.img=hero.querySelector('.wp-hero-image img')?.getAttribute('src')||'';
  const cls=text(hero.querySelector('.wp-class')).split(' / ').pop(),rank=text(hero.querySelector('.wp-rank')).replace(/^UNLOCK\s+/i,'');
  const title=t=>t.toLowerCase().replace(/(^|[\s-])\S/g,m=>m.toUpperCase());
  d.meta=[cls&&title(cls),rank&&title(rank)].filter(Boolean).join(' · ');
  d.tier=text(hero.querySelector('.wp-tier'));d.gunUrl=page();
  const src=root.querySelector('.wp-vsource');
  if(src){d.video=text(src.querySelector('strong'));d.videoKind=/SHORT/.test(text(src.querySelector('small')))?'SHORT':'VIDEO';}
  d.link=page()+(root.classList.contains('wp-profile-build')?'#wp-build':'#wp-abuilds');
 }
 return d;
}

const loadImg=src=>new Promise(res=>{if(!src)return res(null);const i=new Image();i.decoding='async';i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src;});
function round(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function clip(c,s,max){if(c.measureText(s).width<=max)return s;while(s.length>1&&c.measureText(s+'…').width>max)s=s.slice(0,-1);return s.trimEnd()+'…';}
function fitFont(c,s,weight,family,size,min,max){do{c.font=weight+' '+size+'px '+family;}while(c.measureText(s).width>max&&--size>min);return size;}

async function draw(d){
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
 const [gun,logo]=await Promise.all([loadImg(d.img),loadImg(LOGO)]);
 // Background in the site's colours: deep navy, a purple glow and faint diagonal lines.
 let g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#0e1b2e');g.addColorStop(1,'#09111d');c.fillStyle=g;c.fillRect(0,0,W,H);
 g=c.createRadialGradient(330,40,20,330,40,620);g.addColorStop(0,'rgba(92,72,150,.55)');g.addColorStop(1,'rgba(92,72,150,0)');c.fillStyle=g;c.fillRect(0,0,W,H);
 c.save();c.globalAlpha=.05;c.strokeStyle='#9bb0c7';c.lineWidth=1;for(let x=-H;x<W;x+=26){c.beginPath();c.moveTo(x,H);c.lineTo(x+H,0);c.stroke();}c.restore();
 // Gun panel.
 const px=40,py=84,pw=520,ph=436;
 round(c,px,py,pw,ph,18);g=c.createRadialGradient(px+pw/2,py+ph*.45,10,px+pw/2,py+ph*.45,pw*.62);
 g.addColorStop(0,'#3a5276');g.addColorStop(.45,'#1d3150');g.addColorStop(1,'#0f1b2d');c.fillStyle=g;c.fill();
 c.lineWidth=2;c.strokeStyle='#536a8a';c.stroke();
 c.save();round(c,px,py,pw,ph,18);c.clip();c.globalAlpha=.1;c.strokeStyle='#75d9e9';
 for(let y=py+24;y<py+ph;y+=24){c.beginPath();c.moveTo(px,y);c.lineTo(px+pw,y);c.stroke();}c.restore();
 if(gun){const s=Math.min((pw-60)/gun.naturalWidth,(ph-120)/gun.naturalHeight);const gw=gun.naturalWidth*s,gh=gun.naturalHeight*s;
  c.save();c.shadowColor='rgba(0,0,0,.65)';c.shadowBlur=26;c.shadowOffsetY=16;c.drawImage(gun,px+(pw-gw)/2,py+(ph-gh)/2-6,gw,gh);c.restore();}
 else{c.fillStyle='#536a8a';c.font='900 120px '+HEAD;c.textAlign='center';c.fillText('◇',px+pw/2,py+ph/2+40);c.textAlign='left';}
 c.fillStyle='rgba(155,176,199,.75)';c.font='800 13px '+BODY;c.letterSpacing='2px';c.fillText('CREEPERMINION / WEAPON INTEL',px+22,py+ph-22);c.letterSpacing='0px';
 if(d.tier){const t=d.tier.toUpperCase(),col=TIER_COLORS[t.toLowerCase()]||'#ba8af5';round(c,px+pw-74,py+20,54,54,12);c.fillStyle=col;c.fill();
  c.fillStyle='#0b1320';c.font='900 34px '+HEAD;c.textAlign='center';c.fillText(t,px+pw-47,py+60);c.textAlign='left';}
 // Kicker.
 c.fillStyle='#65e4c7';c.beginPath();c.arc(48,50,6,0,7);c.fill();
 c.fillStyle='#c89ef8';c.font='900 16px '+BODY;c.letterSpacing='4px';c.fillText('PHANTOM FORCES BUILD',64,56);c.letterSpacing='0px';
 // Build details.
 const x=600,mw=W-x-40;let y=96;
 c.fillStyle='#edf4ff';const fs=fitFont(c,d.gun||'Build','900',HEAD,78,40,mw);c.save();c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=14;c.shadowOffsetY=5;
 c.fillText(clip(c,d.gun||'Build',mw),x,y+fs*.82);c.restore();y+=fs*.82+14;
 if(d.meta){c.fillStyle='#a9bfd6';c.font='700 20px '+BODY;c.fillText(clip(c,d.meta,mw),x,y+20);y+=34;}
 if(d.themes.length){let tx=x;y+=6;c.font='800 14px '+BODY;c.letterSpacing='1px';
  for(const [label,col] of d.themes){const s=label.toUpperCase(),w=c.measureText(s).width+28;if(tx+w>x+mw)break;
   round(c,tx,y,w,30,15);c.fillStyle=col+'22';c.fill();c.lineWidth=1.5;c.strokeStyle=col;c.stroke();c.fillStyle=col;c.fillText(s,tx+14,y+20);tx+=w+8;}
  c.letterSpacing='0px';y+=44;}else y+=8;
 // Attachment slots.
 const rows=d.slots.slice(0,5),rh=Math.max(34,Math.min(48,Math.floor(((d.video?466:524)-y)/Math.max(rows.length,1))));
 round(c,x,y,mw,rh*rows.length,12);c.fillStyle='rgba(23,39,61,.92)';c.fill();c.lineWidth=1.5;c.strokeStyle='#425a75';c.stroke();
 rows.forEach(([k,v,stock],i)=>{const ry=y+i*rh;
  if(i){c.strokeStyle='#2c425b';c.lineWidth=1;c.beginPath();c.moveTo(x+14,ry);c.lineTo(x+mw-14,ry);c.stroke();}
  c.fillStyle='#9ab0c7';c.font='600 18px '+BODY;c.fillText(k,x+18,ry+rh/2+6);const kw=c.measureText(k).width;
  c.fillStyle=stock?'#8fa5bc':'#edf4ff';c.font=(stock?'500':'800')+' 20px '+BODY;c.textAlign='right';c.fillText(clip(c,v,mw-kw-60),x+mw-18,ry+rh/2+7);c.textAlign='left';});
 y+=rh*rows.length+18;
 if(d.video){c.fillStyle='#c4302b';c.beginPath();c.arc(x+15,y+15,15,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.moveTo(x+11,y+8);c.lineTo(x+22,y+15);c.lineTo(x+11,y+22);c.closePath();c.fill();
  c.fillStyle='#9ab0c7';c.font='800 12px '+BODY;c.letterSpacing='2px';c.fillText('FROM THE '+d.videoKind,x+42,y+10);c.letterSpacing='0px';
  c.fillStyle='#d9bcff';c.font='800 20px '+BODY;c.fillText(clip(c,d.video,mw-42),x+42,y+32);}
 // Footer: channel branding and the site address.
 const fy=548;g=c.createLinearGradient(0,fy,0,H);g.addColorStop(0,'rgba(17,26,43,.96)');g.addColorStop(1,'#0b1320');c.fillStyle=g;c.fillRect(0,fy,W,H-fy);
 g=c.createLinearGradient(0,0,W,0);g.addColorStop(0,'#e4a5ff');g.addColorStop(.5,'#7557b0');g.addColorStop(1,'#75d9e9');c.fillStyle=g;c.fillRect(0,fy,W,3);
 let lx=40;if(logo){c.save();c.beginPath();c.arc(lx+26,fy+42,26,0,7);c.clip();c.drawImage(logo,lx,fy+16,52,52);c.restore();c.strokeStyle='#ba8af5';c.lineWidth=2;c.beginPath();c.arc(lx+26,fy+42,27,0,7);c.stroke();lx+=68;}
 c.font='900 30px '+BODY;c.letterSpacing='2px';c.fillStyle='#edf4ff';c.fillText('CREEPER',lx,fy+44);const cw=c.measureText('CREEPER').width;c.fillStyle='#ba8af5';c.fillText('MINION',lx+cw,fy+44);
 const ww=cw+c.measureText('MINION').width;c.letterSpacing='0px';
 c.fillStyle='#9bb0c7';c.font='700 16px '+BODY;c.fillText('YouTube '+HANDLE,lx+ww+20,fy+42);
 c.fillStyle='#75d9e9';c.font='900 24px '+BODY;c.textAlign='right';c.fillText('creeperminion.com',W-40,fy+44);c.textAlign='left';
 return cv;
}

// One dialog for the page, filled for whichever build was shared.
let dlg,current;
const ICON='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M18 16.1c-.8 0-1.5.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-2.9-2.8-2.9z"/></svg>';
function dialog(){
 if(dlg)return dlg;
 dlg=document.createElement('dialog');dlg.className='wp-share';dlg.setAttribute('aria-labelledby','wp-share-title');
 dlg.innerHTML='<div class="wp-share-box"><div class="wp-share-top"><div><p class="wp-kicker">SHARE THIS BUILD</p><h2 id="wp-share-title"></h2></div>'+
  '<button type="button" class="wp-share-x" aria-label="Close">✕</button></div>'+
  '<div class="wp-share-preview"><img alt=""><p class="wp-share-wait">Making the image…</p></div>'+
  '<div class="wp-share-actions"><button type="button" class="wp-share-native" hidden>'+ICON+' Share</button>'+
  '<button type="button" class="wp-share-dl">Download image</button><button type="button" class="wp-share-copy">Copy link</button></div>'+
  '<p class="wp-share-link"><input type="text" readonly aria-label="Link to this build"></p><p class="wp-share-status" aria-live="polite"></p></div>';
 document.body.append(dlg);
 const $=s=>dlg.querySelector(s),status=t=>{$('.wp-share-status').textContent=t;};
 $('.wp-share-x').onclick=()=>dlg.close();
 dlg.addEventListener('click',ev=>{if(ev.target===dlg)dlg.close();});
 dlg.addEventListener('close',()=>{if(current?.url)URL.revokeObjectURL(current.url);current=null;});
 $('.wp-share-dl').onclick=()=>{if(!current?.blob)return;const a=document.createElement('a');a.href=current.url;a.download=current.file;document.body.append(a);a.click();a.remove();status('Image saved.');};
 $('.wp-share-copy').onclick=async()=>{const i=$('.wp-share-link input');
  try{await navigator.clipboard.writeText(i.value);status('Link copied.');}catch{i.focus();i.select();status(document.execCommand&&document.execCommand('copy')?'Link copied.':'Select the link above to copy it.');}};
 $('.wp-share-native').onclick=async()=>{if(!current)return;const data={title:current.title,text:current.text,url:current.link};
  const file=current.blob&&new File([current.blob],current.file,{type:'image/jpeg'});
  if(file&&navigator.canShare?.({files:[file]}))data.files=[file];
  try{await navigator.share(data);status('');}catch(err){if(err?.name!=='AbortError')status('Sharing did not work here. Download the image or copy the link instead.');}};
 return dlg;
}
async function open(root,btn){
 const d=readBuild(root),box=dialog(),$=s=>box.querySelector(s);
 const slug=(d.gun||'build').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 current={title:d.gun+' build | CreeperMinion',text:d.gun+' build for Phantom Forces'+(d.video?' from CreeperMinion\'s '+d.videoKind.toLowerCase()+' "'+d.video+'"':' by CreeperMinion'),
  link:d.link,file:'creeperminion-'+slug+'-build.jpg'};
 const mine=current;
 $('#wp-share-title').textContent=d.gun+' build';$('.wp-share-link input').value=d.link;$('.wp-share-status').textContent='';
 const img=$('.wp-share-preview img');img.removeAttribute('src');img.alt='';$('.wp-share-wait').hidden=false;
 box.querySelectorAll('.wp-share-dl,.wp-share-native').forEach(b=>b.disabled=true);
 $('.wp-share-native').hidden=!navigator.share;
 btn.setAttribute('aria-expanded','true');box.addEventListener('close',()=>{btn.setAttribute('aria-expanded','false');btn.focus();},{once:true});
 if(box.showModal)box.showModal();else box.setAttribute('open','');
 try{
  const cv=await draw(d);const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));
  if(current!==mine)return;
  if(!blob)throw new Error('no image');
  mine.blob=blob;mine.url=URL.createObjectURL(blob);img.src=mine.url;
  img.alt='Share card for the '+d.gun+' build: '+d.slots.map(s=>s[0]+' '+s[1]).join(', ');
  $('.wp-share-wait').hidden=true;box.querySelectorAll('.wp-share-dl,.wp-share-native').forEach(b=>b.disabled=false);
 }catch{if(current===mine){$('.wp-share-wait').textContent='The image could not be made in this browser. You can still copy the link.';$('.wp-share-native').disabled=false;}}
}

// Buttons go where each kind of build already shows its tags.
roots.forEach(root=>{
 const b=document.createElement('button');b.type='button';b.className='wp-share-btn';b.innerHTML=ICON+'<span>Share</span>';
 b.setAttribute('aria-label','Share the '+(readBuild(root).gun||'this')+' build');b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');
 b.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();open(root,b);});
 if(root.classList.contains('wp-build')){const art=root.querySelector('.wp-build-art');b.classList.add('wp-share-btn-float');
  (art||root).after(b);return;}
 let row=root.querySelector('.wp-theme-row')||root.querySelector('.wp-build-theme');
 if(!row){row=document.createElement('div');row.className='wp-theme-row';root.prepend(row);}
 row.classList.add('wp-share-row');row.append(b);
});
})();

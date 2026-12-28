'use strict';
const METRICS=[['max_damage','Maximum damage'],['min_damage','Minimum damage'],['range','Range'],['penetration','Penetration'],['fire_rate','Fire rate'],['muzzle_velocity','Muzzle velocity'],['reload_speed','Reload speed'],['walk_speed','Walk speed']];
const UNDER_HEAT=[['fire_modes','Fire modes'],['magazine_size','Magazine size']];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const value=v=>v==null||String(v).trim()===''?'<span class="wp-empty">—</span>':esc(v);
const filled=v=>v!=null&&String(v).trim()!=='';
const DETAIL_FIELDS=[['country_of_origin','Country of origin'],['year_introduced','Year introduced'],['previous_in_game_names','Previous in-game names'],['weapon_family','Weapon family'],['real_world_designation','Real-world designation']];
function details(w,originHTML){
 const fields=DETAIL_FIELDS.filter(([key])=>filled(w[key]));
 if(!fields.length)return '';
 return '<section class="wp-section wp-details-section" aria-labelledby="wp-details"><div class="wp-section-row"><div><p class="wp-kicker">WEAPON INTEL</p><h2 id="wp-details">Weapon Details</h2></div></div><dl class="wp-fact-table">'+fields.map(([key,label])=>'<div class="wp-fact-cell" data-field="'+key+'"><dt>'+label+'</dt><dd>'+(key==='country_of_origin'?originHTML(w[key]):value(w[key]))+'</dd></div>').join('')+'</dl></section>';
}
function multiplier(raw){
 const text=String(raw??'').trim(),m=text.match(/^(\d+(?:\.\d+)?|\.\d+)\s*[x×]?$/i),n=m?Number(m[1]):NaN;
 if(!Number.isFinite(n))return {color:'#344357',fill:'url(#wp-hit-unknown)',text:text||'—',unknown:true};
 const color=n<1?'#465c78':n===1?'#6286ab':n<1.25?'#8f9ed4':n<1.5?'#ab8fe6':n<2?'#c18bf4':'#e3a1ff';
 return {color,fill:color,text:n.toFixed(2)+'x',unknown:false,number:n};
}
// Unfinished fields stay hidden until the Sheet or supplement has a value.
const statCells=(w,fields)=>fields.filter(([key])=>filled(w[key])).map(([key,label])=>'<div class="wp-stat-cell" data-stat="'+key+'"><dt>'+label+'</dt><dd>'+value(w[key])+'</dd></div>').join('');
function damage(raw,factor){
 const text=String(raw??'').trim();
 if(factor===undefined||!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text))return '—';
 const total=Number(text)*factor;
 return Number.isFinite(total)?total.toFixed(2).replace(/\.?0+$/,''):'—';
}
function multipliers(w){
 const head=multiplier(w.headshot_mult),torso=multiplier(w.torso_mult),limb=multiplier(w.limb_mult);
 const zones=[
  {part:'head',label:'Headshot',mult:head},
  {part:'torso',label:'Body',mult:torso},
  {part:'limbs',label:'Limb',mult:limb}
 ].map(z=>({...z,max:damage(w.max_damage,z.mult.number),min:damage(w.min_damage,z.mult.number)}));
 const zone=(part,m,shapes)=>{
  const {label,max,min}=zones.find(z=>z.part===part);
  const summary=label+' · '+m.text+' · Max damage '+(max==='—'?'unavailable':max)+' · Min damage '+(min==='—'?'unavailable':min);
  return '<g data-zone="'+part+'" data-known="'+!m.unknown+'" fill="'+m.fill+'" stroke="'+(m.unknown?'#78899d':'#b6c9e1')+'" stroke-width="1.5" stroke-linejoin="round"'+(m.unknown?' stroke-dasharray="3 3"':'')+' tabindex="0" role="img" aria-label="'+esc(summary)+'">'+shapes+'</g>';
 };
 const svg='<svg class="wp-compact-figure" width="168" height="174" viewBox="0 0 280 290" role="group" aria-label="Damage by hit zone" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="wp-hit-unknown" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#293747"/><path d="M0 0V8" stroke="#526276" stroke-width="2"/></pattern></defs><g fill="none" stroke="#9fbad4" opacity=".17" stroke-dasharray="3 7"><circle cx="140" cy="145" r="119"/><path d="M140 10V280M10 145H270"/></g><ellipse cx="140" cy="270" rx="82" ry="10" fill="#050b15" opacity=".45"/>'+
 zone('limbs',limb,'<path d="M88 166 L139 166 L124 252 L77 259 L66 249 Z"/><path d="M141 166 L192 166 L214 249 L203 259 L156 252 Z"/><path d="M77 82 L98 90 L82 144 L40 172 L23 140 L65 91 Z"/><path d="M203 82 L215 91 L257 140 L240 172 L198 144 L182 90 Z"/>')+
 zone('torso',torso,'<path d="M84 75 L196 75 L192 167 Q191 175 184 178 L96 178 Q89 175 88 167 Z"/>')+
 zone('head',head,'<rect x="100" y="20" width="80" height="61" rx="13"/>')+
 '<g pointer-events="none" aria-hidden="true"><path d="M113 23 H166 Q176 23 177 33 H103 Q105 25 113 23 Z M86 77 H194 L184 89 H97 Z" fill="#fff" opacity=".12"/><path d="M124 48 V53 M156 48 V53 M129 62 Q140 70 151 62" fill="none" stroke="#d8e8fc" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/></g></svg>';
 const legend=zones.map(({label,mult:m})=>'<div class="wp-compact-mult"><dt><span class="wp-zone-dot'+(m.unknown?' wp-zone-dot-unknown':'')+'" style="background-color:'+m.color+'" aria-hidden="true"></span>'+label+' mult.</dt><dd>'+esc(m.text)+'</dd></div>').join('');
 const cards=zones.map(({part,label,max,min,mult})=>'<div class="wp-hit-card" data-hit-card="'+part+'" style="--hit-color:'+mult.color+'" aria-hidden="true"><div class="wp-hit-heading"><strong>'+label+'</strong><span>'+esc(mult.text)+'</span></div><div class="wp-hit-values"><div><span>Max damage</span><strong>'+max+'</strong></div><div><span>Min damage</span><strong>'+min+'</strong></div></div></div>').join('');
 return '<div class="wp-mult-block"><p class="wp-mult-heading">DAMAGE MULTIPLIERS</p><div class="wp-mult-layout">'+svg+'<dl class="wp-compact-legend">'+legend+'</dl>'+cards+'</div><dl class="wp-under-heat">'+statCells(w,UNDER_HEAT)+'</dl></div>';
}
function stats(w){
 return '<section class="wp-section wp-stats-section" aria-labelledby="wp-stats"><div class="wp-section-row"><div><p class="wp-kicker">THE NUMBERS</p><h2 id="wp-stats">'+esc(w.weapon)+' stats</h2></div><a href="/statistics/">FULL DATABASE ↗</a></div><div class="wp-integrated-stats">'+multipliers(w)+'<dl class="wp-stat-table">'+statCells(w,METRICS)+'</dl></div></section>';
}
module.exports={details,stats};

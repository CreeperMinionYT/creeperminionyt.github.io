/* Client-side search is progressive enhancement.
   Every weapon link is already rendered as crawlable HTML. */
(() => {
  'use strict';
  const search=document.getElementById('wp-library-search');
  const count=document.getElementById('wp-library-count');
  const empty=document.getElementById('wp-library-noresult');
  const cards=[...document.querySelectorAll('.wp-library-card')];
  const groups=[...document.querySelectorAll('.wp-library-section')];
  if(!search||!count)return;
  function refresh(){
    const q=search.value.toLocaleLowerCase().trim();
    const tokens=q.split(/\s+/).filter(Boolean);
    let visible=0;
    for(const card of cards){
      const haystack=card.dataset.search||card.textContent.toLocaleLowerCase();
      const matches=tokens.every(token=>haystack.includes(token));
      card.hidden=!matches;
      if(matches)visible++;
    }
    for(const group of groups){
      group.hidden=![...group.querySelectorAll('.wp-library-card')].some(card=>!card.hidden);
    }
    count.textContent=visible+' OF '+cards.length+' WEAPONS';
    empty.hidden=visible!==0;
  }
  search.addEventListener('input',refresh);
  const params=new URLSearchParams(location.search);
  const query=params.get('q')||params.get('class')||'';
  if(query){search.value=query;refresh();}
})();
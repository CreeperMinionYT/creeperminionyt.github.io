(() => {
  'use strict';
  const colors = {S:'#f36b6b', A:'#f6a45f', B:'#f5d55e', C:'#78cd89', D:'#6fb4ee', F:'#b68bf2'};
  const grades = Object.keys(colors);
  const storageKey = 'cm.tierList.v1';
  const $ = id => document.getElementById(id);
  const normalize = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const published = w => String(w.rating || '').toUpperCase().trim();
  const params = new URLSearchParams(location.search);
  const changes = [];
  let weapons = [];
  let category = '';
  let personal = false;
  let placements = readList();
  let dragging = null;
  let exporting = false;

  function readList() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return new Map(Object.entries(stored).filter(([, grade]) => grades.includes(grade) || grade === '?'));
    } catch {
      return new Map();
    }
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(placements)));
    } catch {
      $('guide').textContent = 'Storage unavailable. Save a PNG before leaving this page.';
    }
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function inClass(w) {
    return !category || w.class === category;
  }

  function visibleRows() {
    const query = normalize($('search').value);
    const max = $('rank').valueAsNumber;
    const rows = new Map([...grades, '?'].map(grade => [grade, []]));
    for (const w of weapons) {
      if (!inClass(w)) continue;
      if (Number.isFinite(max) && (w.unlock_rank == null || w.unlock_rank > max)) continue;
      if (query && ![w.weapon, w.id, w.previous_in_game_names].some(value => normalize(value).includes(query))) continue;
      const grade = personal && placements.has(w.id) ? placements.get(w.id) : published(w);
      rows.get(rows.has(grade) ? grade : '?').push(w);
    }
    if (!rows.get('?').length) rows.delete('?');
    return rows;
  }

  function focusCard(id) {
    const card = $(`weapon-${id}`);
    if (!card) return;
    card.focus({preventScroll:true});
    card.scrollIntoView({block:'nearest'});
  }

  function setGrade(w, grade) {
    const old = placements.get(w.id) || published(w);
    if (grade !== old) {
      changes.push(new Map(placements));
      if (grade === published(w)) placements.delete(w.id);
      else placements.set(w.id, grade);
      persist();
    }
    personal = true;
    render();
    $('status').textContent = grade === '?' ? w.weapon + ' is now unranked.' : w.weapon + ' is in your ' + grade + ' tier.';
    focusCard(w.id);
  }

  function inspect(w) {
    $('name').textContent = w.weapon;
    $('type').textContent = w.class + ' / RANK ' + (w.unlock_rank ?? '—');
    $('render').src = w.thumbnail;
    $('profile').href = '/weapons/' + w.id + '/';
    $('compare').href = '/compare/?left=' + w.id;
    $('stats').replaceChildren();
    for (const [label, value] of [['Published tier',published(w)],['Max damage',w.max_damage],
      ['Fire rate',w.fire_rate],['Magazine',w.magazine_size]]) {
      const cell = element('div');
      cell.append(element('dt',label), element('dd',value ?? '—'));
      $('stats').append(cell);
    }
    $('grades').replaceChildren();
    for (const grade of [...grades, '?']) {
      const button = element('button',grade === '?' ? 'Unrank' : grade);
      button.style.setProperty('--tone', colors[grade] || '#adbed3');
      button.setAttribute('aria-label',grade === '?' ? 'Unrank ' + w.weapon : 'Set ' + w.weapon + ' to ' + grade + ' tier');
      button.setAttribute('aria-pressed', String(grade === (placements.get(w.id) || published(w))));
      button.onclick = () => {
        $('details').close();
        setGrade(w, grade);
      };
      $('grades').append(button);
    }
    $('details').showModal();
  }

  function weaponCard(w) {
    const card = element('button');
    card.id = 'weapon-' + w.id;
    card.className = 'card';
    const image = element('img');
    image.src = w.thumbnail;
    image.alt = '';
    image.draggable = false;
    image.loading = 'lazy';
    image.onerror = () => { image.style.visibility = 'hidden'; };
    card.append(image, element('span',w.weapon));
    card.onclick = () => inspect(w);
    if (personal) {
      const edited = placements.has(w.id) && placements.get(w.id) !== published(w);
      card.classList.toggle('changed',edited);
      if (edited) card.title = 'Published tier ' + published(w);
      card.draggable = true;
      card.ondragstart = event => {
        dragging = w;
        event.dataTransfer.setData('text/plain', w.id);
        event.dataTransfer.effectAllowed = 'move';
      };
      card.ondragend = () => {
        dragging = null;
        document.querySelectorAll('.over').forEach(row => row.classList.remove('over'));
      };
    }
    return card;
  }

  function tierRow(grade, group) {
    const row = element('section');
    row.className = 'tier';
    row.style.setProperty('--tone',colors[grade] || '#afbdca');
    if (grade === 'S' && group.length === 2) row.classList.add('spotlight');
    const label = element('h2');
    label.append(element('span',grade));
    label.setAttribute('aria-label',(grade === '?' ? 'Unrated' : grade + ' tier') + ', ' + group.length + ' weapons');
    label.append(element('small',group.length));
    const cards = element('div');
    cards.className = 'cards';
    cards.append(...group.map(weaponCard));
    row.append(label,cards);
    if (personal && grade !== '?') {
      row.ondragover = event => {
        if (!dragging) return;
        event.preventDefault();
        row.classList.add('over');
      };
      row.ondragleave = event => {
        if (!row.contains(event.relatedTarget)) row.classList.remove('over');
      };
      row.ondrop = event => {
        if (!dragging) return;
        event.preventDefault();
        setGrade(dragging,grade);
        dragging = null;
      };
    }
    return row;
  }

  function render() {
    const rows = visibleRows();
    const total = [...rows.values()].reduce((sum, group) => sum + group.length, 0);
    $('board').replaceChildren();
    $('status').textContent = total ? '' : 'No matching weapons. Clear the filters or choose another class.';
    $('count').textContent = total + (total === 1 ? ' weapon' : ' weapons');
    $('clear').hidden = !$('search').value && !$('rank').value;
    const remaining = rows.get('?')?.length || 0;
    $('download').disabled = exporting || total === remaining;
    if (remaining) $('count').textContent += ' · ' + remaining + ' unranked';
    $('note').textContent = remaining ? 'Unranked weapons are excluded from the PNG.' : 'Weapons within each tier are sorted alphabetically.';
    $('edit').hidden = !personal;
    $('note').hidden = !total;
    $('published').setAttribute('aria-pressed',String(!personal));
    $('personal').setAttribute('aria-pressed',String(personal));
    $('undo').disabled = !changes.length;
    $('reset').disabled = !weapons.some(w => inClass(w) && placements.has(w.id));
    $('reset').textContent = category ? 'Reset class' : 'Reset all';
    for (const tab of $('classes').children) {
      tab.setAttribute('aria-pressed',String(tab.dataset.value === category));
    }
    if (total) {
      for (const [grade, group] of rows) {
        if (personal || group.length) $('board').append(tierRow(grade, group));
      }
    }
  }

  function chooseClass(value) {
    category = value;
    $('search').value = '';
    const url = new URL(location.href);
    url.searchParams.delete('weapon');
    url.searchParams.set('class',value || 'all');
    history.replaceState(null,'',url);
    render();
  }

  function init(data) {
    weapons = data.weapons.filter(w => /^[a-z0-9]+$/.test(w.id) && w.weapon)
      .sort((a,b) => a.weapon.localeCompare(b.weapon,'en',{numeric:true}));
    if (!weapons.length) throw new Error('No weapons found');
    const classes = [...new Set(data.weapons.map(w => w.class).filter(Boolean))];
    const target = weapons.find(w => w.id === params.get('weapon'));
    const requested = params.get('class');
    category = target?.class || (requested === 'all' ? '' : classes.find(c => c === requested) || classes[0] || '');
    for (const name of ['', ...classes]) {
      const tab = element('button',name || 'All weapons');
      tab.dataset.value = name;
      tab.onclick = () => chooseClass(name);
      $('classes').append(tab);
    }
    $('published').onclick = () => { personal = false; render(); };
    $('personal').onclick = () => { personal = true; render(); };
    $('close').onclick = () => $('details').close();
    $('details').onclick = event => {
      if (event.target !== $('details')) return;
      const box = $('details').getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) $('details').close();
    };
    $('search').oninput = $('rank').oninput = render;
    $('clear').onclick = () => {
      $('rank').value = $('search').value = '';
      render();
      $('search').focus();
    };
    $('undo').onclick = () => {
      if (!changes.length) return;
      placements = changes.pop();
      persist();
      render();
      $('status').textContent = 'Last change undone.';
    };
    $('blank').onclick = () => {
      if (!confirm('Move ' + (category || 'all weapons') + ' to Unranked, including hidden weapons?')) return;
      changes.push(new Map(placements));
      for (const w of weapons.filter(inClass)) placements.set(w.id, '?');
      persist();
      render();
      $('status').textContent = 'Choose a weapon in the unranked row to assign its tier.';
    };
    $('reset').onclick = () => {
      if (!confirm('Restore published grades for ' + (category || 'all weapons') + ', including hidden weapons?')) return;
      changes.push(new Map(placements));
      for (const w of weapons.filter(inClass)) placements.delete(w.id);
      persist();
      render();
    };
    $('download').onclick = download;
    window.addEventListener('storage',event => {
      if (event.key && event.key !== storageKey) return;
      placements = readList();
      changes.length = 0;
      render();
    });
    $('search').parentElement.hidden = false;
    render();
    if (target) {
      const card = $('weapon-' + target.id);
      card.classList.add('focused');
      card.scrollIntoView({block:'center'});
      card.focus({preventScroll:true});
      card.addEventListener('blur', () => card.classList.remove('focused'), {once:true});
    }
  }

  async function download() {
    const rows = [...visibleRows()].filter(([grade,group]) => grade !== '?' && group.length);
    const title = (category || 'All weapons') + (personal ? ' · My list' : ' · Published');
    const columns = Math.min(10,Math.max(5,...rows.map(([,group]) => group.length)));
    const canvas = document.createElement('canvas');
    canvas.width = 144 + columns * 156;
    canvas.height = rows.reduce((height,[,group]) => height + Math.ceil(group.length / columns) * 104 + 12, 136);
    const ctx = canvas.getContext('2d');
    const button = $('download');
    exporting = true;
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      ctx.fillStyle = '#0b1320';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#c7a5ff';
      ctx.font = 'bold 16px Arial';
      ctx.fillText('PHANTOM FORCES   /   TIER LISTS',24,34);
      ctx.fillStyle = '#f1f5ff';
      ctx.font = 'bold 32px Arial';
      ctx.fillText(title,24,79,canvas.width-260);
      ctx.textAlign = 'right';
      ctx.font = 'bold 17px Arial';
      ctx.fillText('creeperminion.com',canvas.width-24,77);
      ctx.textAlign = 'center';
      let top = 108;
      for (const [grade,group] of rows) {
        const height = Math.ceil(group.length / columns) * 104;
        ctx.fillStyle = colors[grade] || '#afbdca';
        ctx.fillRect(24,top,88,height-5);
        ctx.fillStyle = '#101723';
        ctx.font = 'italic 900 48px Arial';
        ctx.fillText(grade,68,top + height/2 + 14);
        await Promise.all(group.map(async (w,i) => {
          const x = 120 + (i % columns) * 156;
          const y = top + Math.floor(i / columns) * 104;
          ctx.fillStyle = '#1b2b40';
          ctx.fillRect(x,y,150,99);
          const image = new Image();
          image.crossOrigin = 'anonymous';
          image.src = w.thumbnail;
          try {
            await image.decode();
            const scale = Math.min(136/image.naturalWidth,62/image.naturalHeight);
            const width = image.naturalWidth * scale;
            const height = image.naturalHeight * scale;
            ctx.drawImage(image,x+75-width/2,y+37-height/2,width,height);
          } catch { /* Keep the name legible if artwork is unavailable. */ }
          ctx.fillStyle = '#f1f5ff';
          ctx.font = 'bold 14px Arial';
          ctx.fillText(w.weapon,x+75,y+87,140);
        }));
        top += height + 12;
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
      if (!blob) throw new Error('PNG unavailable');
      const link = element('a');
      link.download = normalize(title) + '-tiers.png';
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      $('status').textContent = 'Could not save this image. Try exporting one class at a time.';
    } finally {
      button.textContent = 'Save PNG';
      exporting = false;
      button.disabled = ![...visibleRows()].some(([grade,group]) => grade !== '?' && group.length);
    }
  }

  fetch('/content/weapon-stats.json',{cache:'no-cache'})
    .then(response => {
      if (!response.ok) throw new Error('Weapon database unavailable');
      return response.json();
    })
    .then(init)
    .catch(() => {
      $('status').textContent = 'Rankings could not load. ';
      const reload = element('button','Retry');
      reload.onclick = () => location.reload();
      $('status').append(reload);
    });
})();

/* A shared daily question, with one locally remembered answer per UTC day. */
(() => {
  'use strict';
  const metrics = [
    ['fire_rate', 'Which fires faster?', ' RPM'],
    ['magazine_size', 'Which holds more rounds?', ' rounds'],
    ['max_damage', 'Which has higher max damage?', ' damage'],
    ['muzzle_velocity', 'Which has higher muzzle velocity?', ' studs/s'],
    ['min_damage', 'Which has higher minimum damage?', ' damage']
  ];
  const byId = id => document.getElementById(id);
  const key = 'cm.daily.v1';
  function matchup(weapons, day) {
    const [stat, question, unit] = metrics[day % metrics.length];
    const pool = weapons.filter(w => /^[a-z0-9]+$/.test(w.id) && w.class &&
      /^\/assets\/thumbnails\/[a-z0-9_./-]+$/i.test(w.thumbnail) && Number.isFinite(w[stat]));
    pool.sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    for (let i = 0; i < pool.length; i++) {
      const left = pool[(day * 37 + i) % pool.length];
      const opponents = pool.filter(w => w.slot === left.slot && w.class === left.class &&
        w.id !== left.id && w[stat] !== left[stat]);
      if (opponents.length) {
        const right = opponents[(day * 17) % opponents.length];
        return {pair: [left, right], stat, question, unit};
      }
    }
  }

  function show(weapons) {
    const day = Math.floor(Date.now() / 86400000);
    const match = matchup(weapons, day);
    if (!match) return;
    const {pair, stat, question, unit} = match;
    const [left, right] = pair;
    const round = [day, stat, left.id, right.id].join('/');
    const winner = left[stat] > right[stat] ? left : right;
    const tray = byId('duel-pair');
    const result = byId('duel-result');
    byId('duel-question').textContent = question;
    byId('duel-class').textContent = left.class;
    byId('duel-compare').href = '/compare/?left=' + left.id + '&right=' + right.id;
    let answered = false;

    function reveal(pick) {
      if (answered) return;
      answered = true;
      for (const [i, weapon] of pair.entries()) {
        const button = tray.children[i];
        button.setAttribute('aria-disabled', 'true');
        button.classList.toggle('winner', weapon === winner);
        button.querySelector('small').textContent = (weapon === winner ? '✓ ' : '') + weapon[stat] + unit;
      }
      result.textContent = (winner === pick ? 'Correct! ' : 'You picked ' + pick.weapon + '. ') +
        winner.weapon + ' wins. New matchup tomorrow.';
    }

    for (const weapon of pair) {
      const button = document.createElement('button');
      button.type = 'button';
      const image = document.createElement('img');
      image.src = weapon.thumbnail;
      image.alt = '';
      const name = document.createElement('strong');
      name.textContent = weapon.weapon;
      const detail = document.createElement('small');
      detail.textContent = 'Rank ' + (weapon.unlock_rank ?? '—');
      button.append(image, name, detail);
      button.addEventListener('click', () => {
        if (answered) return;
        reveal(weapon);
        try { localStorage.setItem(key, JSON.stringify({round, pick: weapon.id})); }
        catch { /* The answer still works with storage disabled. */ }
      });
      tray.append(button);
    }
    try {
      const last = JSON.parse(localStorage.getItem(key));
      const pick = pair.find(w => w.id === last?.pick);
      if (pick && last.round === round) reveal(pick);
    } catch { /* Start unanswered when storage is unavailable. */ }
    byId('daily').hidden = false;
  }

  fetch('/content/weapon-stats.json', {cache: 'no-cache'})
    .then(response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .then(data => show(data.weapons))
    .catch(error => console.warn('Daily matchup unavailable', error));
})();

/* Zentraler Spielzustand und Spiellogik */
(function () {
  const { reactive, watch } = Vue;
  const { BY_ID, TYPES, DISTRIBUTION, CHARACTERS, FIRST_NIGHT, OTHER_NIGHTS, REMINDERS } = BOTC;
  const { t } = I18N;
  const STORAGE_KEY = 'botc-grimoire-v1';

  let uid = Date.now();
  const newId = () => (uid++).toString(36);

  function newPlayer(name) {
    return { id: newId(), name, role: null, thinks: null, formerRole: null, dead: false, ghostVote: true, reminders: [], notes: '', clientId: null };
  }
  const defaultName = n => t('player.default', { n });

  function freshState() {
    return {
      phase: 'setup',                 // 'setup' | 'game'
      players: Array.from({ length: 8 }, (_, i) => newPlayer(defaultName(i + 1))),
      selected: [],                   // im Spiel befindliche Charaktere (Setup)
      drunkAs: null,                  // Dorfbewohner, den der Säufer zu sein glaubt
      bluffs: [],
      turn: { night: true, n: 1 },
      nightDone: {},
      deathsTonight: [],
      nominations: [],
      executedToday: null,
      lastExecuted: null,
      log: [],                        // { turn, k, p } – Schlüssel + Parameter, sprachunabhängig
      winner: null,                   // { team, reason (Schlüssel) }
    };
  }

  // Ältere Spielstände speicherten deutsche Marker-Beschriftungen statt Schlüsseln
  function migrate(data) {
    const byLabel = {};
    Object.entries(REMINDERS).forEach(([k, v]) => { byLabel[v.de] = k; byLabel[v.en] = k; });
    (data.players || []).forEach(p => (p.reminders || []).forEach(r => {
      if (!r.key) { r.key = byLabel[r.label] || r.label; delete r.label; }
    }));
    return data;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign(freshState(), migrate(JSON.parse(raw)));
    } catch (e) { console.warn('Laden fehlgeschlagen', e); }
    return freshState();
  }

  const state = reactive(load());
  const ui = reactive({
    snack: { show: false, text: '', color: 'info' },
    prompt: null,        // { title, text, actions: [{label, color, fn}] }
    pick: null,          // { text, filter(p), onPick(p) } – Spieler im Grimoire antippen
    show: null,          // { title, chars: [], big } – Vollbild für Spieler
    reveal: null,        // { index, visible } – Rollen nacheinander zeigen
    hidden: false,
    spyView: false,
    playerDialog: null,  // Spieler-ID
    charPick: null,      // { title, max, selected, filter(c), onDone(ids) }
    vote: null,          // ID der offenen Nominierung
    invite: false,       // Dialog „Spieler einladen“
  });

  watch(state, () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }, { deep: true });

  // Standardnamen („Spieler 3“ ↔ „Player 3“) beim Sprachwechsel mitübersetzen
  function localizeDefaultNames() {
    const re = /^(?:Spieler|Player) (\d+)$/;
    state.players.forEach(p => { const m = re.exec(p.name); if (m) p.name = defaultName(+m[1]); });
  }
  localizeDefaultNames();
  I18N.onChange(localizeDefaultNames);

  /* ---------- Rückgängig ---------- */
  const history = reactive({ stack: [] });
  function snapshot() {
    history.stack.push(JSON.stringify(state));
    if (history.stack.length > 60) history.stack.shift();
  }
  function act(fn) { snapshot(); return fn(); }
  function undo() {
    const s = history.stack.pop();
    if (!s) return;
    const data = JSON.parse(s);
    Object.keys(state).forEach(k => { if (!(k in data)) delete state[k]; });
    Object.assign(state, data);
    ui.pick = null;
    notify(t('snack.undone'));
  }

  /* ---------- Hilfsfunktionen ---------- */
  function notify(text, color = 'info') { ui.snack = { show: true, text, color }; }
  // Parameter, die mit „@“ beginnen, werden beim Anzeigen übersetzt
  function log(k, p = {}) { state.log.unshift({ turn: { ...state.turn }, k, p, time: Date.now() }); }
  function logText(e) {
    if (e.text) return e.text;  // Einträge aus älteren Versionen
    const p = {};
    Object.entries(e.p || {}).forEach(([k, v]) => {
      if (typeof v !== 'string' || v[0] !== '@') p[k] = v;
      else if (v.startsWith('@rem.')) p[k] = remLabel(v.slice(5));
      else if (v.startsWith('@char:')) {
        const [id, thinks] = v.slice(6).split(':');
        p[k] = BY_ID[id] ? BY_ID[id].name + (thinks && BY_ID[thinks] ? ' (' + BY_ID[thinks].name + ')' : '') : '—';
      }
      else p[k] = t(v.slice(1));
    });
    return t(e.k, p);
  }
  function turnLabel(tn = state.turn) {
    if (typeof tn === 'string') return tn;
    return t(tn.night ? 'phase.night' : 'phase.day', { n: tn.n });
  }
  const remLabel = key => (REMINDERS[key] ? I18N.L(REMINDERS[key]) : key);
  const char = id => (id ? BY_ID[id] : null);
  const player = id => state.players.find(p => p.id === id);
  const typeOf = p => (p && p.role ? BY_ID[p.role].type : null);
  const isEvil = p => !!p && !!p.role && !TYPES[typeOf(p)].good;
  const alive = () => state.players.filter(p => !p.dead);
  const inPlay = id => state.players.some(p => p.role === id);
  const hasReminder = (p, charId, key) => p.reminders.some(r => r.char === charId && (!key || r.key === key));
  const isPoisoned = p => hasReminder(p, 'poisoner', 'poisoned') && state.players.some(q => q.role === 'poisoner' && !q.dead);
  const isDrunk = p => p.role === 'drunk';
  const functional = p => p && !p.dead && !isPoisoned(p) && !isDrunk(p);
  // Charakter, den der Spieler selbst zu sein glaubt
  const shownRole = p => (p.role === 'drunk' && p.thinks ? p.thinks : p.role);
  const displayName = p => {
    if (!p.role) return '—';
    if (p.role === 'drunk') return BY_ID.drunk.name + (p.thinks ? ' (' + BY_ID[p.thinks].name + ')' : '');
    return BY_ID[p.role].name;
  };
  const roleRef = p => (p.role ? '@char:' + p.role + (p.role === 'drunk' && p.thinks ? ':' + p.thinks : '') : '—');
  const charRef = id => (id ? '@char:' + id : '—');
  const seatOf = p => state.players.indexOf(p) + 1;
  const pname = p => (p ? p.name : '—');
  const votesNeeded = () => Math.ceil(alive().length / 2);
  const teamName = team => t('team.' + team);

  function aliveNeighbours(p) {
    const list = state.players, n = list.length, i = list.indexOf(p);
    const res = [];
    for (const dir of [-1, 1]) {
      for (let k = 1; k < n; k++) {
        const q = list[(i + dir * k + n * k) % n];
        if (q === p) break;
        if (!q.dead) { res.push(q); break; }
      }
    }
    return res.length === 2 && res[0] === res[1] ? [res[0]] : res;
  }

  function evilPairs() {
    const list = state.players, n = list.length;
    let c = 0;
    for (let i = 0; i < n; i++) if (isEvil(list[i]) && isEvil(list[(i + 1) % n])) c++;
    return n === 2 ? Math.min(c, 1) : c;
  }

  /* ---------- Erinnerungsmarker ---------- */
  function addReminder(p, charId, key, unique = true) {
    if (unique) state.players.forEach(q => { q.reminders = q.reminders.filter(r => !(r.char === charId && r.key === key)); });
    p.reminders.push({ id: newId(), char: charId, key });
  }
  function removeReminder(p, rid) { p.reminders = p.reminders.filter(r => r.id !== rid); }
  function clearReminders(charId, key) {
    state.players.forEach(q => { q.reminders = q.reminders.filter(r => !(r.char === charId && (!key || r.key === key))); });
  }

  /* ---------- Setup ---------- */
  function distribution(n = state.players.length) {
    const d = DISTRIBUTION[Math.max(5, Math.min(15, n))];
    if (!d) return null;
    const res = { townsfolk: d[0], outsider: d[1], minion: d[2], demon: d[3] };
    if (state.selected.includes('baron')) { res.townsfolk -= 2; res.outsider += 2; }
    return res;
  }
  function selectedCount(type) { return state.selected.filter(id => BY_ID[id].type === type).length; }

  function shuffle(a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }

  function randomSelection() {
    const n = state.players.length;
    const pick = (type, k, exclude = []) => shuffle(CHARACTERS.filter(c => c.type === type && !exclude.includes(c.id)).map(c => c.id)).slice(0, k);
    const base = DISTRIBUTION[n];
    if (!base) return;
    const demon = pick('demon', base[3]);
    const minions = pick('minion', base[2]);
    let [tf, os] = [base[0], base[1]];
    if (minions.includes('baron')) { tf -= 2; os += 2; }
    const outsiders = pick('outsider', os);
    const towns = pick('townsfolk', tf);
    state.selected = [...towns, ...outsiders, ...minions, ...demon];
    state.drunkAs = outsiders.includes('drunk') ? pick('townsfolk', 1, towns)[0] : null;
  }

  function randomBluffs() {
    const used = new Set(state.players.map(shownRole).concat(state.players.map(p => p.role)));
    const free = ty => shuffle(CHARACTERS.filter(c => c.type === ty && !used.has(c.id) && c.id !== 'drunk').map(c => c.id));
    const tf = free('townsfolk'), os = free('outsider');
    const res = tf.slice(0, 2).concat(os.slice(0, 1));
    while (res.length < 3 && tf.length > res.length) res.push(tf[res.length]);
    state.bluffs = res.slice(0, 3);
  }

  function assignRandomly() {
    const roles = shuffle(state.selected);
    state.players.forEach((p, i) => {
      p.role = roles[i] || null;
      p.thinks = p.role === 'drunk' ? state.drunkAs : null;
    });
  }

  function startGame() {
    state.phase = 'game';
    state.turn = { night: true, n: 1 };
    state.nightDone = {};
    state.deathsTonight = [];
    state.nominations = [];
    state.executedToday = null;
    state.lastExecuted = null;
    state.winner = null;
    state.log = [];
    state.players.forEach(p => {
      p.dead = false; p.ghostVote = true; p.reminders = []; p.formerRole = null;
      if (p.role === 'drunk') {
        if (!p.thinks) p.thinks = state.drunkAs;
        p.reminders.push({ id: newId(), char: 'drunk', key: 'isdrunk' });
      } else p.thinks = null;
    });
    if (state.bluffs.length < 3) randomBluffs();
    log('log.started', { n: state.players.length });
  }

  function backToSetup() {
    state.phase = 'setup';
    state.winner = null;
  }

  function newGame(keepPlayers = true) {
    const old = state.players.map(p => ({ name: p.name, clientId: p.clientId || null }));
    Object.assign(state, freshState());
    // Namen und verbundene Handys bleiben erhalten
    if (keepPlayers) state.players = old.map(o => Object.assign(newPlayer(o.name), { clientId: o.clientId }));
  }

  /* ---------- Phasen ---------- */
  function startDay() {
    // Morgengrauen: Marker aufräumen
    clearReminders('monk', 'safe');
    clearReminders('imp', 'dead');
    clearReminders('undertaker', 'diedtoday');
    const died = state.deathsTonight.map(player).filter(Boolean);
    const names = died.map(pname).join(', ');
    if (died.length) log('log.dawnDeaths', { names }); else log('log.dawnNone');
    state.turn = { night: false, n: state.turn.n };
    state.nominations = [];
    state.executedToday = null;
    ui.pick = null;
    notify(died.length ? t('snack.announceDeaths', { names }) : t('snack.announceNone'), died.length ? 'error' : 'success');
  }

  function startNight() {
    // Mayor-Prüfung am Abend
    const mayor = state.players.find(p => p.role === 'mayor');
    if (mayor && functional(mayor) && alive().length === 3 && !state.executedToday && !state.winner) {
      suggestWin('good', 'reason.mayor');
    }
    state.lastExecuted = state.executedToday;
    state.turn = { night: true, n: state.turn.n + 1 };
    state.nightDone = {};
    state.deathsTonight = [];
    // Abenddämmerung: Vergiftung endet
    clearReminders('poisoner', 'poisoned');
    ui.pick = null;
    log('log.dusk');
  }

  /* ---------- Tod & Hinrichtung ----------
   * cause: manual | execution | imp | impSelf | impInstead | slayer */
  function kill(p, cause) {
    if (!p || p.dead) return;
    const aliveBefore = alive().length;
    p.dead = true;
    if (state.turn.night) state.deathsTonight.push(p.id);
    log('log.dies', { name: pname(p), role: roleRef(p), cause: '@cause.' + cause });
    afterDeath(p, aliveBefore, cause);
  }

  function afterDeath(p, aliveBefore, cause) {
    if (p.role === 'imp') {
      const sw = state.players.find(q => q.role === 'scarletwoman' && !q.dead && !isPoisoned(q));
      if (sw && aliveBefore >= 5) {
        becomeImp(sw);
        return;
      }
      // Selbsttötung in der Nacht: ein lebender Scherge wird zum Imp
      if (cause === 'impSelf') {
        const minions = state.players.filter(q => !q.dead && typeOf(q) === 'minion');
        if (minions.length) {
          ui.prompt = {
            title: t('prompt.impSelf.title'),
            text: t('prompt.impSelf.text'),
            actions: minions.map(m => ({ label: pname(m) + ' (' + displayName(m) + ')', color: 'error', fn: () => act(() => becomeImp(m)) })),
          };
          return;
        }
      }
      if (!state.players.some(q => q.role === 'imp' && !q.dead)) suggestWin('good', 'reason.demonDead');
      return;
    }
    checkTwoLeft();
  }

  function becomeImp(p) {
    const from = roleRef(p);
    p.formerRole = p.role;
    p.role = 'imp';
    p.reminders = p.reminders.filter(r => !(r.char === 'poisoner'));
    if (p.formerRole === 'scarletwoman') addReminder(p, 'scarletwoman', 'isdemon');
    log('log.becomesImp', { name: pname(p), from });
    notify(t('snack.nowImp', { name: pname(p) }), 'warning');
  }

  function checkTwoLeft() {
    const demonAlive = state.players.some(q => typeOf(q) === 'demon' && !q.dead);
    if (demonAlive && alive().length <= 2) suggestWin('evil', 'reason.twoLeft');
  }

  function execute(p) {
    if (!p) return;
    const wasSaint = p.role === 'saint' && !isPoisoned(p);
    state.executedToday = p.id;
    kill(p, 'execution');
    if (inPlay('undertaker')) addReminder(p, 'undertaker', 'diedtoday');
    if (wasSaint) suggestWin('evil', 'reason.saint');
  }

  function suggestWin(winner, reason) {
    if (state.winner) return;
    const team = teamName(winner);
    ui.prompt = {
      title: t('prompt.win.title', { team }),
      text: t(reason) + ' ' + t('prompt.win.text'),
      actions: [
        { label: t('btn.continue'), color: 'grey', fn: () => {} },
        { label: t('prompt.win.confirm', { team }), color: winner === 'good' ? 'primary' : 'error', fn: () => act(() => {
          state.winner = { team: winner, reason };
          log('log.gameEnd', { team: '@team.' + winner, reason: '@' + reason });
        }) },
      ],
    };
  }

  /* ---------- Nachtaktionen ---------- */
  const monkProtects = q => hasReminder(q, 'monk', 'safe') && state.players.some(m => m.role === 'monk' && functional(m));

  function impAttack(imp, target) {
    if (target.dead) { log('log.attackDead', { name: pname(target) }); notify(t('snack.alreadyDead')); return; }
    if (target === imp) { kill(target, 'impSelf'); return; }
    const monkSafe = monkProtects(target);
    const soldier = target.role === 'soldier' && functional(target);
    if (monkSafe || soldier) {
      const byId = monkSafe ? 'monk' : 'soldier';
      log('log.protected', { name: pname(target), by: charRef(byId) });
      notify(t('snack.protected', { name: pname(target), by: BY_ID[byId].name }), 'success');
      return;
    }
    if (target.role === 'mayor' && functional(target)) {
      ui.prompt = {
        title: t('prompt.mayor.title'),
        text: t('prompt.mayor.text'),
        actions: [
          { label: t('prompt.mayor.dies'), color: 'error', fn: () => act(() => { addReminder(target, 'imp', 'dead', false); kill(target, 'imp'); }) },
          { label: t('prompt.mayor.other'), color: 'primary', fn: () => {
            ui.pick = { text: t('pick.insteadOfMayor'), onPick: q => act(() => {
              const safe = q.dead || (q.role === 'soldier' && functional(q)) || monkProtects(q);
              if (safe) { log('log.mayorRedirect', { name: pname(q) }); notify(t('snack.nobodyDies')); return; }
              addReminder(q, 'imp', 'dead', false); kill(q, 'impInstead');
            }) };
          } },
        ],
      };
      return;
    }
    addReminder(target, 'imp', 'dead', false);
    kill(target, 'imp');
  }

  /* ---------- Nominierungen ---------- */
  function nominate(nominator, nominee) {
    const nom = { id: newId(), nominator: nominator.id, nominee: nominee.id, voters: [], done: false, count: 0 };
    state.nominations.push(nom);
    log('log.nominates', { a: pname(nominator), b: pname(nominee) });
    if (nominee.role === 'virgin' && !hasReminder(nominee, 'virgin', 'noability')) {
      addReminder(nominee, 'virgin', 'noability');
      const virginWorks = !isPoisoned(nominee) && !nominee.dead;
      const ty = typeOf(nominator);
      if (virginWorks && (ty === 'townsfolk' || nominator.role === 'spy')) {
        const spy = nominator.role === 'spy';
        ui.prompt = {
          title: t('prompt.virgin.title'),
          text: spy ? t('prompt.virgin.spy') : t('prompt.virgin.townsfolk', { name: pname(nominator) }),
          actions: [
            ...(spy ? [{ label: t('prompt.virgin.notCount'), color: 'grey', fn: () => {} }] : []),
            { label: t('prompt.virgin.execute', { name: pname(nominator) }), color: 'error', fn: () => act(() => { nom.done = true; nom.virgin = true; execute(nominator); }) },
          ],
        };
      } else {
        notify(t('snack.virginLoses'));
      }
    }
    return nom;
  }

  function finishVote(nom) {
    nom.done = true;
    nom.count = nom.voters.length;
    nom.voters.forEach(id => { const v = player(id); if (v && v.dead) v.ghostVote = false; });
    log('log.vote', { name: pname(player(nom.nominee)), n: nom.count, need: votesNeeded() });
  }

  // Wer würde aktuell hingerichtet?
  function onTheBlock() {
    const need = votesNeeded();
    let best = null, max = 0, tie = false;
    state.nominations.filter(n => n.done && !n.virgin).forEach(n => {
      if (n.count > max) { max = n.count; best = n; tie = false; }
      else if (n.count === max) tie = true;
    });
    if (!best || max < need || tie) return { nom: null, max, tie: tie && max >= need };
    return { nom: best, max, tie: false };
  }

  function slay(shooter, target) {
    const real = shooter.role === 'slayer' && !hasReminder(shooter, 'slayer', 'noability');
    if (shooter.role === 'slayer') addReminder(shooter, 'slayer', 'noability');
    log('log.slayer', { a: pname(shooter), b: pname(target) });
    if (real && functional(shooter) && !target.dead && target.role === 'imp') {
      kill(target, 'slayer'); notify(t('snack.dies', { name: pname(target) }), 'error'); return;
    }
    if (real && functional(shooter) && !target.dead && target.role === 'recluse') {
      ui.prompt = {
        title: t('prompt.recluse.title'),
        text: t('prompt.recluse.text'),
        actions: [
          { label: t('prompt.recluse.nothing'), color: 'grey', fn: () => notify(t('snack.nothingHappens')) },
          { label: t('prompt.recluse.dies'), color: 'error', fn: () => act(() => kill(target, 'slayer')) },
        ],
      };
      return;
    }
    notify(t('snack.nothingHappens'));
  }

  /* ---------- Nachtschritte ---------- */
  function nightSteps() {
    const first = state.turn.n === 1;
    const order = first ? FIRST_NIGHT : OTHER_NIGHTS;
    const steps = [];
    order.forEach(id => {
      if (id === 'dusk' || id === 'dawn') { steps.push({ key: id, special: id }); return; }
      if (id === 'minioninfo' || id === 'demoninfo') {
        if (state.players.length >= 7) steps.push({ key: id, special: id });
        return;
      }
      state.players.forEach(p => {
        if (p.role === id || (p.role === 'drunk' && p.thinks === id) || (id === 'scarletwoman' && p.formerRole === 'scarletwoman')) {
          steps.push({ key: id + ':' + p.id, charId: id, pid: p.id });
        }
      });
    });
    return steps;
  }

  // Wahrheitsgemäße Info als Hilfe für den Erzähler
  function truthHint(charId, p) {
    const names = list => list.length ? list.map(q => pname(q) + ' (' + displayName(q) + ')').join(', ') : t('hint.nobody');
    const regNote = [];
    if (inPlay('recluse')) regNote.push(t('hint.regRecluse'));
    if (inPlay('spy')) regNote.push(t('hint.regSpy'));
    const extra = regNote.length ? ' · ' + regNote.join(' · ') : '';
    switch (charId) {
      case 'washerwoman': return t('hint.townsfolk', { list: names(state.players.filter(q => typeOf(q) === 'townsfolk' && q !== p)) }) + extra;
      case 'librarian': return t('hint.outsiders', { list: names(state.players.filter(q => typeOf(q) === 'outsider' && q !== p)) }) + extra;
      case 'investigator': return t('hint.minions', { list: names(state.players.filter(q => typeOf(q) === 'minion')) }) + extra;
      case 'chef': return t('hint.chef', { n: evilPairs() }) + extra;
      case 'empath': {
        const nb = aliveNeighbours(p);
        return t('hint.empath', { list: names(nb), n: nb.filter(isEvil).length }) + extra;
      }
      case 'fortuneteller': {
        const rh = state.players.filter(q => hasReminder(q, 'fortuneteller', 'redherring'));
        return t('hint.fortuneteller', {
          demon: names(state.players.filter(q => typeOf(q) === 'demon')),
          rh: rh.length ? rh.map(pname).join(', ') : t('hint.rhNotSet'),
        }) + (inPlay('recluse') ? ' · ' + t('hint.recluseDemon') : '');
      }
      case 'undertaker': {
        const ex = player(state.lastExecuted);
        if (!ex) return t('hint.noExecution');
        return t('hint.undertaker', { name: pname(ex), role: BY_ID[ex.role].name })
          + (ex.role === 'spy' || ex.role === 'recluse' ? ' ' + t('hint.orRegisters') : '');
      }
      case 'ravenkeeper': return state.deathsTonight.includes(p.id) ? t('hint.ravenWake') : t('hint.ravenSleep');
      case 'butler': case 'monk': case 'poisoner': {
        const key = { butler: 'master', monk: 'safe', poisoner: 'poisoned' }[charId];
        const q = state.players.find(x => hasReminder(x, charId, key));
        return q ? remLabel(key) + ': ' + pname(q) : null;
      }
      case 'scarletwoman': return p.formerRole === 'scarletwoman' ? t('hint.swImp') : t('hint.swNot');
      default: return null;
    }
  }

  window.Store = {
    state, ui, history, act, undo, notify, log, logText, turnLabel, remLabel, teamName,
    char, player, typeOf, isEvil, alive, inPlay, hasReminder, isPoisoned, isDrunk, functional, shownRole,
    displayName, seatOf, pname, votesNeeded, aliveNeighbours, evilPairs,
    addReminder, removeReminder, clearReminders, newPlayer, defaultName, roleRef, charRef,
    distribution, selectedCount, randomSelection, randomBluffs, assignRandomly, startGame, backToSetup, newGame, shuffle,
    startDay, startNight, kill, execute, suggestWin, impAttack, nominate, finishVote, onTheBlock, slay,
    nightSteps, truthHint,
  };
})();

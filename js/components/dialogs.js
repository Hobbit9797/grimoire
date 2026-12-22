/* Dialoge, Vollbildanzeige für Spieler und Nachschlage-Panels */
(function () {
  const { BY_ID, TYPES, CHARACTERS, INFO_TOKENS, DISTRIBUTION, REMINDERS } = BOTC;
  const S = Store;
  const { t, L } = I18N;

  /* ---------- Spieler-Dialog ---------- */
  Components.PlayerDialog = {
    data: () => ({ S, TYPES, mode: 'main' }),
    computed: {
      p() { return S.ui.playerDialog ? S.player(S.ui.playerDialog) : null; },
      c() { return this.p && this.p.role ? BY_ID[this.p.role] : null; },
      idx() { return S.state.players.indexOf(this.p); },
      reminderOptions() {
        const ids = new Set();
        S.state.players.forEach(q => { if (q.role) ids.add(q.role); if (q.thinks) ids.add(q.thinks); if (q.formerRole) ids.add(q.formerRole); });
        const out = [];
        CHARACTERS.filter(c => ids.has(c.id)).forEach(c => c.reminders.forEach(k => out.push({ char: c.id, key: k })));
        return out;
      },
      townsfolk() { return CHARACTERS.filter(c => c.type === 'townsfolk').map(c => ({ title: c.name, value: c.id })); },
    },
    watch: { 'S.ui.playerDialog'() { this.mode = 'main'; } },
    methods: {
      close() { S.ui.playerDialog = null; },
      toggleDead() {
        const p = this.p;
        S.act(() => {
          if (p.dead) { p.dead = false; p.ghostVote = true; S.log('log.revived', { name: p.name }); }
          else S.kill(p, 'manual');
        });
      },
      changeRole() {
        const p = this.p;
        S.ui.charPick = {
          title: t('charPick.roleOf', { name: p.name }), max: 1, selected: p.role ? [p.role] : [],
          onDone: ids => S.act(() => {
            const old = p.role; p.role = ids[0] || null;
            if (p.role === 'drunk' && !p.thinks) p.thinks = S.state.drunkAs;
            if (p.role !== 'drunk') p.thinks = null;
            S.log('log.roleChange', { name: p.name, from: S.charRef(old), to: S.charRef(p.role) });
          }),
        };
      },
      addRem(o) { const p = this.p; S.act(() => S.addReminder(p, o.char, o.key, o.key !== 'dead')); this.mode = 'main'; },
      removeRem(r) { const p = this.p; S.act(() => S.removeReminder(p, r.id)); },
      move(d) {
        const a = S.state.players, i = this.idx, j = (i + d + a.length) % a.length;
        S.act(() => { [a[i], a[j]] = [a[j], a[i]]; });
      },
      info(i) { return L(INFO_TOKENS[i]); },
      show() { S.ui.show = { title: L(INFO_TOKENS[3]), chars: [S.shownRole(this.p)] }; },
      showPlayer() { S.ui.show = { title: L(INFO_TOKENS[4]), chars: [this.p.role] }; },
    },
    template: `
      <v-dialog :model-value="!!p" @update:model-value="close" max-width="680" scrollable>
        <v-card v-if="p" rounded="xl">
          <v-card-text>
            <div class="d-flex ga-4 align-start">
              <char-token :char-id="S.shownRole(p)" :size="110" :dead="p.dead" :sub="p.role === 'drunk' ? t('token.drunk') : null" />
              <div class="flex-grow-1">
                <v-text-field v-model="p.name" :label="t('player.name')" variant="outlined" density="compact" hide-details class="mb-2" />
                <div class="text-h6">{{ S.displayName(p) }}</div>
                <div v-if="c" class="text-caption" :style="{ color: TYPES[c.type].color }">{{ L(TYPES[c.type].label) }}<span v-if="p.formerRole"> · {{ t('player.formerly', { role: S.char(p.formerRole).name }) }}</span></div>
                <div v-if="c" class="text-body-2 mt-1">{{ L(c.ability) }}</div>
              </div>
            </div>

            <v-select v-if="p.role === 'drunk'" v-model="p.thinks" :items="townsfolk" :label="t('player.thinks')" variant="outlined" density="compact" class="mt-3" hide-details />

            <div class="action-grid mt-4">
              <v-btn :color="p.dead ? 'success' : 'error'" variant="tonal" size="large" :prepend-icon="p.dead ? 'mdi-heart' : 'mdi-skull'" @click="toggleDead">{{ t(p.dead ? 'player.revive' : 'player.dies') }}</v-btn>
              <v-btn v-if="p.dead" variant="tonal" size="large" :color="p.ghostVote ? 'amber' : 'grey'" prepend-icon="mdi-vote" @click="S.act(() => p.ghostVote = !p.ghostVote)">{{ t(p.ghostVote ? 'player.ghostVoteYes' : 'player.ghostVoteNo') }}</v-btn>
              <v-btn variant="tonal" size="large" prepend-icon="mdi-swap-horizontal" @click="changeRole">{{ t('player.character') }}</v-btn>
              <v-btn variant="tonal" size="large" prepend-icon="mdi-cellphone-text" @click="show">{{ t('quote', { text: info(3) }) }}</v-btn>
              <v-btn variant="tonal" size="large" prepend-icon="mdi-account-eye" @click="showPlayer">{{ t('quote', { text: info(4) }) }}</v-btn>
              <div class="d-flex ga-2">
                <v-btn variant="tonal" size="large" icon="mdi-rotate-left" :title="t('player.seatLeft')" @click="move(-1)" />
                <v-btn variant="tonal" size="large" icon="mdi-rotate-right" :title="t('player.seatRight')" @click="move(1)" />
              </div>
            </div>

            <div class="text-subtitle-2 mt-4 mb-1">{{ t('player.reminders') }}</div>
            <div class="d-flex flex-wrap ga-2 align-center">
              <v-chip v-for="r in p.reminders" :key="r.id" closable size="large" @click:close="removeRem(r)" :prepend-icon="S.char(r.char).icon">{{ S.remLabel(r.key) }}</v-chip>
              <v-btn variant="outlined" prepend-icon="mdi-plus" @click="mode = mode === 'rem' ? 'main' : 'rem'">{{ t('player.addReminder') }}</v-btn>
            </div>
            <div v-if="mode === 'rem'" class="rem-options mt-3">
              <div v-for="o in reminderOptions" :key="o.char + o.key" class="rem-opt" @click="addRem(o)">
                <reminder-token :char-id="o.char" :label="S.remLabel(o.key)" :size="64" />
                <div class="text-caption">{{ S.char(o.char).name }}</div>
              </div>
            </div>

            <v-textarea v-model="p.notes" :label="t('player.notes')" variant="outlined" rows="2" auto-grow class="mt-4" hide-details />
          </v-card-text>
          <v-card-actions><v-spacer /><v-btn variant="flat" color="primary" @click="close">{{ t('btn.done') }}</v-btn></v-card-actions>
        </v-card>
      </v-dialog>`,
  };

  /* ---------- Charakter-Auswahl ---------- */
  Components.CharPickDialog = {
    data: () => ({ S, TYPES, sel: [] }),
    computed: {
      cp() { return S.ui.charPick; },
      groups() {
        const f = this.cp && this.cp.filter;
        return ['townsfolk', 'outsider', 'minion', 'demon'].map(ty => ({ ty, chars: CHARACTERS.filter(c => c.type === ty && (!f || f(c))) })).filter(g => g.chars.length);
      },
    },
    watch: { cp(v) { this.sel = v && v.selected ? v.selected.slice() : []; } },
    methods: {
      tap(id) {
        const i = this.sel.indexOf(id);
        if (i >= 0) this.sel.splice(i, 1);
        else if (this.cp.max === 1) this.sel = [id];
        else if (this.sel.length < this.cp.max) this.sel.push(id);
      },
      done() { const cp = this.cp; S.ui.charPick = null; cp.onDone(this.sel.slice()); },
    },
    template: `
      <v-dialog :model-value="!!cp" @update:model-value="S.ui.charPick = null" max-width="820" scrollable>
        <v-card v-if="cp" rounded="xl">
          <v-card-title class="text-wrap">{{ cp.title }}</v-card-title>
          <v-card-text>
            <div v-for="g in groups" :key="g.ty" class="mb-3">
              <div class="type-head" :style="{ color: TYPES[g.ty].color }">{{ L(TYPES[g.ty].plural) }}</div>
              <div class="char-pick-grid">
                <div v-for="c in g.chars" :key="c.id" class="char-pick" :class="{ on: sel.includes(c.id) }" @click="tap(c.id)">
                  <char-token :char-id="c.id" :size="64" small :selected="sel.includes(c.id)" />
                  <div class="cp-name">{{ c.name }}</div>
                </div>
              </div>
            </div>
          </v-card-text>
          <v-card-actions>
            <v-btn variant="text" @click="S.ui.charPick = null">{{ t('btn.cancel') }}</v-btn>
            <v-spacer />
            <v-btn color="primary" variant="flat" size="large" @click="done">{{ t('btn.apply') }}</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>`,
  };

  /* ---------- Rückfrage ---------- */
  Components.PromptDialog = {
    data: () => ({ S }),
    methods: {
      run(a) { S.ui.prompt = null; a.fn(); },
    },
    template: `
      <v-dialog :model-value="!!S.ui.prompt" persistent max-width="560">
        <v-card v-if="S.ui.prompt" rounded="xl">
          <v-card-title class="text-wrap">{{ S.ui.prompt.title }}</v-card-title>
          <v-card-text class="text-body-1">{{ S.ui.prompt.text }}</v-card-text>
          <v-card-actions class="flex-wrap ga-2 justify-end">
            <v-btn v-for="a in S.ui.prompt.actions" :key="a.label" :color="a.color" variant="flat" size="large" @click="run(a)">{{ a.label }}</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>`,
  };

  /* ---------- Vollbild für Spieler ---------- */
  Components.ShowScreen = {
    data: () => ({ S }),
    computed: {
      sh() { return S.ui.show; },
      rv() { return S.ui.reveal; },
      rvPlayer() { return this.rv ? S.state.players[this.rv.index] : null; },
    },
    methods: {
      close() { S.ui.show = null; },
      revealTap() {
        const rv = this.rv;
        if (!rv.visible) { rv.visible = true; return; }
        rv.visible = false;
        rv.index++;
        if (rv.index >= S.state.players.length) S.ui.reveal = null;
      },
    },
    template: `
      <div v-if="sh" class="show-screen" @click="close">
        <div class="show-title">{{ sh.title }}</div>
        <div v-if="sh.big" class="show-big">{{ sh.big }}</div>
        <div class="show-chars">
          <div v-for="c in sh.chars" :key="c" class="text-center">
            <char-token :char-id="c" :size="sh.chars.length > 1 ? 200 : 300" />
            <div class="show-ability">{{ S.char(c) && L(S.char(c).ability) }}</div>
          </div>
        </div>
        <div class="show-hint">{{ t('show.tapToClose') }}</div>
      </div>
      <div v-if="rv && rvPlayer" class="show-screen reveal" @click="revealTap">
        <template v-if="!rv.visible">
          <v-icon icon="mdi-hand-extended" size="96" />
          <div class="show-title">{{ t('show.handTo') }}</div>
          <div class="show-big small">{{ rvPlayer.name }}</div>
          <div class="show-hint">{{ t('show.tapToSee', { name: rvPlayer.name }) }}</div>
        </template>
        <template v-else>
          <div class="show-title">{{ t('show.youAre', { name: rvPlayer.name }) }}</div>
          <char-token :char-id="S.shownRole(rvPlayer)" :size="300" />
          <div class="show-ability">{{ L(S.char(S.shownRole(rvPlayer)).ability) }}</div>
          <div class="show-hint">{{ t('show.tapToHide', { i: rv.index + 1, n: S.state.players.length }) }}</div>
        </template>
        <v-btn class="reveal-close" icon="mdi-close" variant="text" @click.stop="S.ui.reveal = null" />
      </div>`,
  };

  /* ---------- Infotoken-Menü ---------- */
  Components.InfoMenu = {
    data: () => ({ S, INFO_TOKENS, custom: '', open: false }),
    methods: {
      show(text) { S.ui.show = { title: text, chars: [] }; this.open = false; },
      showWithChar(text) {
        this.open = false;
        S.ui.charPick = { title: t('charPick.withToken', { text }), max: 3, selected: [], onDone: ids => { S.ui.show = { title: text, chars: ids }; } };
      },
    },
    template: `
      <v-menu v-model="open" :close-on-content-click="false" location="bottom end">
        <template #activator="{ props }"><v-btn v-bind="props" icon="mdi-cellphone-text" :title="t('info.title')" /></template>
        <v-card min-width="320" rounded="lg">
          <v-list density="comfortable">
            <v-list-subheader>{{ t('info.title') }}</v-list-subheader>
            <v-list-item v-for="tok in INFO_TOKENS" :key="tok.de" :title="L(tok)" @click="show(L(tok))">
              <template #append><v-btn icon="mdi-cards-outline" size="small" variant="text" :title="t('info.withChar')" @click.stop="showWithChar(L(tok))" /></template>
            </v-list-item>
          </v-list>
          <div class="pa-3 pt-0 d-flex ga-2">
            <v-text-field v-model="custom" density="compact" hide-details :placeholder="t('info.custom')" variant="outlined" @keyup.enter="custom && show(custom)" />
            <v-btn icon="mdi-send" variant="tonal" :disabled="!custom" @click="show(custom)" />
          </div>
        </v-card>
      </v-menu>`,
  };

  /* ---------- Almanach ---------- */
  Components.Almanac = {
    // playerMode: Ansicht für Spieler-Handys – ohne „im Spiel“-Hinweise und Erzähler-Anweisungen
    props: { playerMode: Boolean },
    data: () => ({ S, TYPES, q: '' }),
    computed: {
      list() {
        const inPlay = this.playerMode ? new Set() : new Set(S.state.players.map(p => p.role).concat(S.state.players.map(p => p.thinks)));
        const q = (this.q || '').toLowerCase();
        return CHARACTERS.filter(c => !q || c.name.toLowerCase().includes(q) || L(c.ability).toLowerCase().includes(q))
          .map(c => ({ c, inPlay: inPlay.has(c.id) }))
          .sort((a, b) => (b.inPlay - a.inPlay));
      },
    },
    template: `
      <div>
        <v-text-field v-model="q" prepend-inner-icon="mdi-magnify" :placeholder="t('almanac.search')" density="compact" variant="outlined" hide-details class="mb-2" clearable />
        <v-expansion-panels variant="accordion">
          <v-expansion-panel v-for="e in list" :key="e.c.id">
            <v-expansion-panel-title>
              <div class="d-flex align-center ga-3">
                <char-token :char-id="e.c.id" :size="36" small />
                <div>
                  <div class="step-title">{{ e.c.name }} <v-chip v-if="e.inPlay" size="x-small" color="primary" class="ml-1">{{ t('almanac.inPlay') }}</v-chip></div>
                  <div class="text-caption" :style="{ color: TYPES[e.c.type].color }">{{ L(TYPES[e.c.type].label) }}</div>
                </div>
              </div>
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <p class="font-italic mb-2">{{ L(e.c.ability) }}</p>
              <ul class="notes"><li v-for="n in L(e.c.notes)" :key="n">{{ n }}</li></ul>
              <template v-if="!playerMode">
              <div v-if="e.c.first" class="mt-2"><b>{{ t('almanac.firstNight') }}:</b> {{ L(e.c.first) }}</div>
              <div v-if="e.c.other" class="mt-1"><b>{{ t('almanac.otherNights') }}:</b> {{ L(e.c.other) }}</div>
              <div v-if="e.c.reminders.length" class="mt-1"><b>{{ t('almanac.reminders') }}:</b> {{ e.c.reminders.map(S.remLabel).join(', ') }}</div>
              </template>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </div>`,
  };

  /* ---------- Regel-Kurzreferenz ---------- */
  Components.RulesPanel = {
    data: () => ({ DISTRIBUTION, TYPES, typeKeys: ['townsfolk', 'outsider', 'minion', 'demon'] }),
    computed: {
      sections() { return I18N.L(window.RULES); },
    },
    template: `
      <div class="rules">
        <h3>{{ t('rules.distribution') }}</h3>
        <table class="dist-table">
          <tr><th>{{ t('rules.players') }}</th><th v-for="n in 11" :key="n">{{ n + 4 }}</th></tr>
          <tr v-for="(ty, k) in typeKeys" :key="ty"><td>{{ L(TYPES[ty].plural) }}</td><td v-for="n in 11" :key="n">{{ DISTRIBUTION[n + 4][k] }}</td></tr>
        </table>
        <template v-for="sec in sections" :key="sec.title">
          <h3>{{ sec.title }}</h3>
          <ul><li v-for="item in sec.items" :key="item" v-html="item"></li></ul>
        </template>
      </div>`,
  };

  /* ---------- Protokoll ---------- */
  Components.LogPanel = {
    data: () => ({ S }),
    template: `
      <div>
        <div v-if="!S.state.log.length" class="text-medium-emphasis">{{ t('log.empty') }}</div>
        <div v-for="(e, i) in S.state.log" :key="i" class="log-row">
          <span class="log-t">{{ S.turnLabel(e.turn || e.t) }}</span> {{ S.logText(e) }}
        </div>
      </div>`,
  };
})();

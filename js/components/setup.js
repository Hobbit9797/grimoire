/* Spielaufbau: Spieler, Charakterauswahl, Verteilung */
(function () {
  const { BY_ID, TYPES, CHARACTERS, PRESETS } = BOTC;
  const S = Store;
  const { t, L } = I18N;

  Components.SetupView = {
    data: () => ({ S, TYPES, PRESETS, typeKeys: ['townsfolk', 'outsider', 'minion', 'demon'], drag: null }),
    beforeUnmount() { this.dragEnd(); },
    computed: {
      st() { return S.state; },
      n() { return this.st.players.length; },
      dist() { return S.distribution(); },
      byType() {
        const r = {};
        this.typeKeys.forEach(t => { r[t] = CHARACTERS.filter(c => c.type === t); });
        return r;
      },
      countsOk() { return this.typeKeys.every(t => S.selectedCount(t) === this.dist[t]); },
      townsfolkFree() {
        return CHARACTERS.filter(c => c.type === 'townsfolk' && !this.st.selected.includes(c.id)).map(c => ({ title: c.name, value: c.id }));
      },
      assignedOk() {
        const roles = this.st.players.map(p => p.role);
        return roles.every(Boolean) && new Set(roles).size === roles.length && roles.every(r => this.st.selected.includes(r));
      },
      drunkOk() { return !this.st.selected.includes('drunk') || !!this.st.drunkAs; },
      problems() {
        const out = [];
        if (this.n < 5) out.push(t('setup.pb.min'));
        if (this.n > 15) out.push(t('setup.pb.max'));
        if (this.dist && !this.countsOk) out.push(t('setup.pb.counts'));
        if (!this.drunkOk) out.push(t('setup.pb.drunk'));
        if (!this.assignedOk) out.push(t('setup.pb.assign'));
        return out;
      },
    },
    methods: {
      toggle(id) {
        const sel = this.st.selected;
        const i = sel.indexOf(id);
        if (i >= 0) sel.splice(i, 1); else sel.push(id);
        if (id === 'drunk' && i >= 0) this.st.drunkAs = null;
        if (this.st.drunkAs && sel.includes(this.st.drunkAs)) this.st.drunkAs = null;
        this.st.players.forEach(p => { if (p.role && !sel.includes(p.role)) { p.role = null; p.thinks = null; } });
      },
      countColor(t) {
        const have = S.selectedCount(t), want = this.dist ? this.dist[t] : 0;
        return have === want ? 'success' : have > want ? 'error' : 'warning';
      },
      addPlayer() { if (this.n < 15) this.st.players.push(S.newPlayer(S.defaultName(this.n + 1))); },
      removePlayer(i) { this.st.players.splice(i, 1); },
      /* ---- Drag & Drop der Sitzordnung (Pointer-Events: Maus, Touch, Stift) ---- */
      dragStart(e, p) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        // Am Fenster lauschen: Vue verschiebt die Zeile im DOM, ein Pointer-Capture ginge dabei verloren
        this.drag = { id: p.id, pointer: e.pointerId, y: e.clientY, moved: false };
        window.addEventListener('pointermove', this.dragMove);
        window.addEventListener('pointerup', this.dragEnd);
        window.addEventListener('pointercancel', this.dragEnd);
        this.scrollTimer = setInterval(this.autoScroll, 30);
      },
      dragMove(e) {
        if (!this.drag || e.pointerId !== this.drag.pointer) return;
        e.preventDefault();
        this.drag.y = e.clientY;
        this.reorderAt(e.clientY);
      },
      dragEnd(e) {
        if (!this.drag || (e && e.pointerId !== this.drag.pointer)) return;
        window.removeEventListener('pointermove', this.dragMove);
        window.removeEventListener('pointerup', this.dragEnd);
        window.removeEventListener('pointercancel', this.dragEnd);
        if (this.drag.moved) S.notify(t('snack.seatsChanged'));
        this.drag = null;
        clearInterval(this.scrollTimer);
      },
      listEl() { return this.$refs.list.$el || this.$refs.list; },
      reorderAt(y) {
        const a = this.st.players;
        const from = a.findIndex(q => q.id === this.drag.id);
        const list = this.listEl(), top = list.getBoundingClientRect().top;
        // Zielplatz = Anzahl der anderen Zeilen, deren Mitte über dem Zeiger liegt.
        // offsetTop ignoriert die Verschiebe-Animation, dadurch springt nichts hin und her.
        let to = 0;
        [...list.children].forEach((row, k) => {
          if (k !== from && y > top + row.offsetTop + row.offsetHeight / 2) to++;
        });
        if (to === from) return;
        if (!this.drag.moved) { S.act(() => {}); this.drag.moved = true; }  // Schnappschuss für „Rückgängig“
        const [p] = a.splice(from, 1);
        a.splice(to, 0, p);
      },
      autoScroll() {
        if (!this.drag) return;
        const box = this.listEl().closest('.player-list');
        const scroller = box.scrollHeight > box.clientHeight ? box : this.$el.closest('.setup-scroll');
        if (!scroller) return;
        const r = scroller.getBoundingClientRect(), edge = 60;
        let dy = 0;
        if (this.drag.y < r.top + edge) dy = -Math.ceil((r.top + edge - this.drag.y) / 4);
        else if (this.drag.y > r.bottom - edge) dy = Math.ceil((this.drag.y - (r.bottom - edge)) / 4);
        if (dy) { scroller.scrollTop += dy; this.reorderAt(this.drag.y); }
      },
      roleItems(p) {
        const taken = new Set(this.st.players.filter(q => q !== p).map(q => q.role));
        const ids = this.st.selected.filter(id => !taken.has(id));
        if (p.role && !ids.includes(p.role)) ids.unshift(p.role);  // eigene Rolle immer anzeigbar
        return ids.map(id => ({ title: BY_ID[id].name + ' · ' + L(TYPES[BY_ID[id].type].label), value: id }));
      },
      setRole(p, id) { p.role = id; p.thinks = id === 'drunk' ? this.st.drunkAs : null; },
      applyPreset(pr) {
        this.st.selected = pr.chars.slice();
        this.st.drunkAs = pr.drunkAs || null;
        this.st.players.forEach(p => { p.role = null; p.thinks = null; });
        S.notify(L(pr.hint), 'info');
      },
      random() { S.randomSelection(); this.st.players.forEach(p => { p.role = null; p.thinks = null; }); },
      assign() { S.assignRandomly(); S.notify(t('snack.assigned')); },
      setDrunkAs(v) {
        this.st.drunkAs = v;
        this.st.players.forEach(p => { if (p.role === 'drunk') p.thinks = v; });
      },
      reveal() { S.ui.reveal = { index: 0, visible: false }; },
      start() { S.act(() => S.startGame()); },
    },
    template: `
      <div class="setup-grid">
        <div class="players-col">
        <v-card class="setup-card players-card" rounded="lg">
          <v-card-title class="d-flex align-center">
            <v-icon icon="mdi-account-group" class="mr-2" /> {{ t('setup.players', { n }) }}
            <v-spacer />
            <v-btn variant="tonal" prepend-icon="mdi-qrcode" class="mr-2" @click="S.ui.invite = true">{{ t('net.invite') }}</v-btn>
            <v-btn variant="tonal" prepend-icon="mdi-plus" :disabled="n >= 15" @click="addPlayer">{{ t('setup.addPlayer') }}</v-btn>
          </v-card-title>
          <v-card-subtitle class="text-wrap">{{ t('setup.orderHint1') }} <v-icon icon="mdi-drag" size="16" /> {{ t('setup.orderHint2') }}</v-card-subtitle>
          <v-card-text class="player-list">
            <transition-group name="reorder" tag="div" ref="list" :class="{ dragging: !!drag }">
            <div v-for="(p, i) in st.players" :key="p.id" class="player-row" :class="{ lifted: drag && drag.id === p.id }">
              <div class="drag-handle" :title="t('setup.dragTitle')"
                   @pointerdown="dragStart($event, p)">
                <v-icon icon="mdi-drag" size="28" />
              </div>
              <span class="seat-no big">{{ i + 1 }}</span>
              <v-text-field v-model="p.name" density="compact" hide-details variant="outlined" class="name-field" />
              <v-select :model-value="p.role" @update:model-value="setRole(p, $event)" :items="roleItems(p)" density="compact"
                        hide-details variant="outlined" :placeholder="t('setup.character')" clearable class="role-field" />
              <phone-badge :player="p" />
              <v-btn icon="mdi-delete-outline" variant="text" size="small" color="error" :disabled="n <= 5" @click="removePlayer(i)" />
            </div>
            </transition-group>
          </v-card-text>
        </v-card>
        </div>

        <v-card class="setup-card" rounded="lg">
          <v-card-title class="d-flex align-center flex-wrap ga-2">
            <v-icon icon="mdi-cards" class="mr-1" /> {{ t('setup.characters') }}
            <v-spacer />
            <v-menu>
              <template #activator="{ props }">
                <v-btn v-bind="props" variant="tonal" prepend-icon="mdi-lightbulb-outline" :disabled="n !== 8">{{ t('setup.presets') }}</v-btn>
              </template>
              <v-list>
                <v-list-item v-for="pr in PRESETS" :key="L(pr.name)" :title="L(pr.name)" :subtitle="pr.chars.map(id => BY_ID(id).name).join(', ')" @click="applyPreset(pr)" />
              </v-list>
            </v-menu>
            <v-btn variant="tonal" prepend-icon="mdi-dice-multiple" @click="random">{{ t('setup.random') }}</v-btn>
          </v-card-title>
          <v-card-text>
            <div class="dist-row" v-if="dist">
              <v-chip v-for="ty in typeKeys" :key="ty" :color="countColor(ty)" variant="flat" size="large" class="mr-2 mb-2">
                {{ L(TYPES[ty].plural) }}: {{ S.selectedCount(ty) }} / {{ dist[ty] }}
              </v-chip>
            </div>
            <div v-if="st.selected.includes('baron')" class="text-caption mb-2">{{ t('setup.baron') }}</div>

            <div v-for="ty in typeKeys" :key="ty" class="mb-3">
              <div class="type-head" :style="{ color: TYPES[ty].color }">{{ L(TYPES[ty].plural) }}</div>
              <div class="char-pick-grid">
                <div v-for="c in byType[ty]" :key="c.id" class="char-pick" :class="{ on: st.selected.includes(c.id) }" @click="toggle(c.id)">
                  <char-token :char-id="c.id" :size="64" small :dim="!st.selected.includes(c.id)" />
                  <div class="cp-name">{{ c.name }}</div>
                </div>
              </div>
            </div>

            <v-select v-if="st.selected.includes('drunk')" :model-value="st.drunkAs" @update:model-value="setDrunkAs" :items="townsfolkFree"
                      :label="t('setup.drunkAs')" variant="outlined" density="comfortable" prepend-inner-icon="mdi-glass-mug-variant"
                      :hint="t('setup.drunkHint')" persistent-hint />
          </v-card-text>
        </v-card>

        <v-card class="setup-card setup-actions" rounded="lg">
          <v-card-text>
            <v-alert v-for="pb in problems" :key="pb" type="warning" variant="tonal" density="compact" class="mb-2">{{ pb }}</v-alert>
            <div class="d-flex flex-wrap ga-3">
              <v-btn size="x-large" variant="tonal" prepend-icon="mdi-shuffle-variant" :disabled="!countsOk || !drunkOk || st.selected.length !== n" @click="assign">{{ t('setup.assign') }}</v-btn>
              <v-btn size="x-large" variant="tonal" prepend-icon="mdi-eye" :disabled="!assignedOk" @click="reveal">{{ t('setup.reveal') }}</v-btn>
              <v-spacer />
              <v-btn size="x-large" color="primary" prepend-icon="mdi-moon-waning-crescent" :disabled="!assignedOk || !drunkOk || n < 5" @click="start">{{ t('setup.start') }}</v-btn>
            </div>
          </v-card-text>
        </v-card>
      </div>`,
  };
  // Zugriff im Template
  Components.SetupView.methods.BY_ID = id => BY_ID[id];
})();

/* Nachtablauf nach dem Nachtbogen */
(function () {
  const { BY_ID, SPECIAL_STEPS, TYPES, INFO_TOKENS } = BOTC;
  const S = Store;
  const { t, L } = I18N;

  const NOT_SELF = ['monk', 'butler'];
  const info = i => L(INFO_TOKENS[i]);  // 0 Dämon, 1 Schergen, 2 nicht im Spiel, 3 Du bist, 4 Spieler ist

  Components.NightPanel = {
    data: () => ({ S, SPECIAL_STEPS, open: null }),
    computed: {
      st() { return S.state; },
      steps() { return S.nightSteps(); },
      demon() { return this.st.players.filter(p => S.typeOf(p) === 'demon'); },
      minions() { return this.st.players.filter(p => S.typeOf(p) === 'minion'); },
      deaths() { return this.st.deathsTonight.map(S.player).filter(Boolean); },
      doneCount() { return this.steps.filter(s => this.st.nightDone[s.key]).length; },
    },
    watch: {
      'st.turn.n': { immediate: true, handler() { this.open = this.steps.length ? this.steps[0].key : null; } },
    },
    methods: {
      info,
      p(step) { return S.player(step.pid); },
      c(step) { return BY_ID[step.charId]; },
      instruction(step) {
        const c = this.c(step);
        return L(this.st.turn.n === 1 ? c.first : c.other);
      },
      title(step) { return step.special ? L(SPECIAL_STEPS[step.special].name) : this.c(step).name; },
      inactive(step) {
        if (step.special) return false;
        const p = this.p(step);
        if (step.charId === 'ravenkeeper') return !this.st.deathsTonight.includes(p.id);
        if (step.charId === 'undertaker') return !this.st.lastExecuted || p.dead;
        if (step.charId === 'scarletwoman') return p.formerRole !== 'scarletwoman' || p.dead;
        return p.dead;
      },
      done(step) {
        this.st.nightDone[step.key] = true;
        const i = this.steps.findIndex(s => s.key === step.key);
        const next = this.steps.slice(i + 1).find(s => !this.st.nightDone[s.key]);
        this.open = next ? next.key : null;
      },
      placeReminder(step, key) {
        const owner = this.p(step);
        S.ui.pick = {
          text: t('pick.reminder', { char: BY_ID[step.charId].name, label: S.remLabel(key) }),
          filter: NOT_SELF.includes(step.charId) ? q => q !== owner : null,
          onPick: q => S.act(() => {
            S.addReminder(q, step.charId, key);
            S.log('log.reminder', { char: S.charRef(step.charId), owner: owner.name, label: '@rem.' + key, target: q.name });
          }),
        };
      },
      impPick(step) {
        const imp = this.p(step);
        S.ui.pick = { text: t('pick.impTarget'), onPick: q => S.act(() => S.impAttack(imp, q)) };
      },
      ravenPick() {
        S.ui.pick = { text: t('pick.raven'), onPick: q => this.showChar(info(4), [q.role]) };
      },
      showChar(title, chars) { S.ui.show = { title, chars }; },
      showText(title) { S.ui.show = { title, chars: [] }; },
      pickAndShow(title, suggest) {
        S.ui.charPick = { title: t('charPick.whichToShow'), max: 1, selected: suggest.filter(Boolean).slice(0, 1), onDone: ids => this.showChar(title, ids) };
      },
      markedChar(charId, key) {
        const q = this.st.players.find(x => S.hasReminder(x, charId, key));
        return q ? q.role : null;
      },
      editBluffs() {
        S.ui.charPick = {
          title: t('charPick.bluffs'), max: 3, selected: this.st.bluffs.slice(),
          filter: c => TYPES[c.type].good && !this.st.players.some(p => p.role === c.id || S.shownRole(p) === c.id),
          onDone: ids => S.act(() => { this.st.bluffs = ids; }),
        };
      },
      number(n) { S.ui.show = { title: '', big: String(n), chars: [] }; },
      yesNo(v) { S.ui.show = { title: '', big: t(v ? 'night.yes' : 'night.no'), chars: [] }; },
      dawn() { S.act(() => S.startDay()); },
      resetSteps() { this.st.nightDone = {}; this.open = this.steps[0] && this.steps[0].key; },
    },
    template: `
      <div class="night-panel">
        <div class="d-flex align-center mb-2 px-1">
          <div class="text-subtitle-1">{{ t('night.progress', { done: doneCount, total: steps.length }) }}</div>
          <v-spacer />
          <v-btn size="small" variant="text" prepend-icon="mdi-restart" @click="resetSteps">{{ t('night.reset') }}</v-btn>
        </div>
        <v-expansion-panels v-model="open" variant="accordion">
          <v-expansion-panel v-for="step in steps" :key="step.key" :value="step.key"
              :class="{ 'step-done': st.nightDone[step.key], 'step-inactive': inactive(step) }">
            <v-expansion-panel-title>
              <div class="d-flex align-center ga-3 w-100">
                <v-icon v-if="st.nightDone[step.key]" icon="mdi-check-circle" color="success" />
                <v-icon v-else-if="step.special" :icon="SPECIAL_STEPS[step.special].icon" />
                <char-token v-else :char-id="step.charId" :size="36" small />
                <div class="flex-grow-1">
                  <div class="step-title">{{ title(step) }}</div>
                  <div v-if="!step.special" class="text-caption text-medium-emphasis">
                    {{ p(step).name }}
                    <span v-if="p(step).role === 'drunk'" class="text-amber"> · {{ t('token.drunk') }}</span>
                    <span v-if="S.isPoisoned(p(step))" class="text-green"> · {{ t('night.poisoned') }}</span>
                    <span v-if="p(step).dead" class="text-red"> · {{ t('night.dead') }}</span>
                  </div>
                </div>
                <v-chip v-if="inactive(step)" size="small" variant="outlined">{{ t('night.dontWake') }}</v-chip>
              </div>
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <!-- Sonderschritte -->
              <template v-if="step.special">
                <p class="step-text">{{ L(SPECIAL_STEPS[step.special].text) }}</p>
                <div v-if="step.special === 'minioninfo'" class="mt-2">
                  <div>{{ t('night.demon') }}: <b>{{ demon.map(d => d.name).join(', ') }}</b></div>
                  <div>{{ t('night.minions') }}: <b>{{ minions.map(m => m.name + ' (' + S.displayName(m) + ')').join(', ') }}</b></div>
                  <v-btn class="mt-2" variant="tonal" prepend-icon="mdi-cellphone-text" @click="showText(info(0))">{{ t('quote', { text: info(0) }) }}</v-btn>
                </div>
                <div v-if="step.special === 'demoninfo'" class="mt-2">
                  <div>{{ t('night.minions') }}: <b>{{ minions.map(m => m.name).join(', ') }}</b></div>
                  <div class="d-flex align-center ga-2 my-2">
                    <span>{{ t('night.bluffs') }}:</span>
                    <char-token v-for="b in st.bluffs" :key="b" :char-id="b" :size="56" />
                    <v-btn icon="mdi-pencil" variant="tonal" size="small" @click="editBluffs" />
                  </div>
                  <div class="d-flex flex-wrap ga-2">
                    <v-btn variant="tonal" prepend-icon="mdi-cellphone-text" @click="showText(info(1))">{{ t('quote', { text: info(1) }) }}</v-btn>
                    <v-btn variant="tonal" prepend-icon="mdi-cellphone-text" @click="showChar(info(2), st.bluffs)">{{ t('night.showBluffs') }}</v-btn>
                  </div>
                </div>
                <div v-if="step.special === 'dawn'" class="mt-2">
                  <v-alert :type="deaths.length ? 'error' : 'success'" variant="tonal" density="compact">
                    {{ deaths.length ? t('night.died', { names: deaths.map(d => d.name).join(', ') }) : t('night.nobodyDied') }}
                  </v-alert>
                  <v-btn class="mt-3" block size="x-large" color="amber-darken-2" prepend-icon="mdi-white-balance-sunny" @click="dawn">{{ t('night.startDay') }}</v-btn>
                </div>
              </template>

              <!-- Charakterschritte -->
              <template v-else>
                <p class="step-text">{{ instruction(step) }}</p>
                <v-alert v-if="p(step).role === 'drunk' || S.isPoisoned(p(step))" type="warning" variant="tonal" density="compact" class="my-2">
                  {{ t(p(step).role === 'drunk' ? 'night.isDrunk' : 'night.isPoisoned') }}
                </v-alert>
                <v-alert v-if="!S.ui.spyView && S.truthHint(step.charId, p(step))" type="info" variant="tonal" density="compact" class="my-2" icon="mdi-lightbulb-on-outline">
                  {{ S.truthHint(step.charId, p(step)) }}
                </v-alert>

                <div class="d-flex flex-wrap ga-2 mt-2">
                  <v-btn v-for="key in c(step).actions" :key="key" variant="tonal" prepend-icon="mdi-map-marker-plus" @click="placeReminder(step, key)">
                    {{ t('night.placeReminder', { label: S.remLabel(key) }) }}
                  </v-btn>
                  <v-btn v-if="step.charId === 'imp'" color="error" variant="flat" prepend-icon="mdi-knife" @click="impPick(step)">{{ t('night.chooseVictim') }}</v-btn>
                  <v-btn v-if="step.charId === 'imp' && p(step).formerRole" variant="tonal" prepend-icon="mdi-cellphone-text" @click="showChar(info(3), ['imp'])">{{ t('quote', { text: info(3) }) }} {{ S.char('imp').name }}</v-btn>
                  <v-btn v-if="step.charId === 'scarletwoman' && p(step).formerRole === 'scarletwoman'" variant="tonal" prepend-icon="mdi-cellphone-text" @click="showChar(info(3), ['imp'])">{{ t('quote', { text: info(3) }) }} {{ S.char('imp').name }}</v-btn>
                  <v-btn v-if="step.charId === 'ravenkeeper'" variant="tonal" prepend-icon="mdi-cellphone-text" @click="ravenPick">{{ t('night.ravenPick') }}</v-btn>
                  <v-btn v-if="step.charId === 'undertaker' && st.lastExecuted" variant="tonal" prepend-icon="mdi-cellphone-text"
                         @click="pickAndShow(t('show.executedToday'), [S.player(st.lastExecuted).role])">{{ t('night.showChar') }}</v-btn>
                  <v-btn v-if="step.charId === 'washerwoman'" variant="tonal" prepend-icon="mdi-cellphone-text" @click="pickAndShow(t('show.oneOfThem'), [markedChar('washerwoman','townsfolk')])">{{ t('night.showChar') }}</v-btn>
                  <v-btn v-if="step.charId === 'librarian'" variant="tonal" prepend-icon="mdi-cellphone-text" @click="pickAndShow(t('show.oneOfThem'), [markedChar('librarian','outsider')])">{{ t('night.showChar') }}</v-btn>
                  <v-btn v-if="step.charId === 'investigator'" variant="tonal" prepend-icon="mdi-cellphone-text" @click="pickAndShow(t('show.oneOfThem'), [markedChar('investigator','minion')])">{{ t('night.showChar') }}</v-btn>
                  <template v-if="step.charId === 'chef' || step.charId === 'empath' || step.charId === 'librarian'">
                    <v-btn v-for="k in (step.charId === 'empath' ? [0,1,2] : [0,1,2,3])" :key="k" variant="outlined" @click="number(k)">{{ k }}</v-btn>
                  </template>
                  <template v-if="step.charId === 'fortuneteller'">
                    <v-btn variant="outlined" color="success" @click="yesNo(true)">{{ t('night.yes') }}</v-btn>
                    <v-btn variant="outlined" color="error" @click="yesNo(false)">{{ t('night.no') }}</v-btn>
                  </template>
                </div>
              </template>

              <div class="d-flex mt-3" v-if="step.special !== 'dawn'">
                <v-spacer />
                <v-btn color="primary" variant="flat" append-icon="mdi-chevron-right" @click="done(step)">{{ t('night.done') }}</v-btn>
              </div>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </div>`,
  };
})();
